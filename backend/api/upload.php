<?php
/* ARNO API — upload image (Bearer token) / list media */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

arno_require_auth();
global $CFG;
$pdo = arno_db();

$method = arno_method();

if ($method === 'GET') {
    $st = $pdo->prepare('SELECT * FROM arno_media ORDER BY id DESC LIMIT 200');
    $st->execute();
    $rows = $st->fetchAll();
    $base = arno_base_url();
    $out = array();
    foreach ($rows as $r) {
        $out[] = array(
            'id' => (int)$r['id'],
            'file' => $r['file'],
            'orig' => $r['orig'],
            'size' => (int)$r['size'],
            'url'  => $base . '/uploads/' . $r['file'],
            'date' => isset($r['created_at']) ? $r['created_at'] : '',
        );
    }
    arno_ok($out, array('count' => count($out)));
}

if ($method !== 'POST') arno_fail(405, 'method_not_allowed', 'فقط POST یا GET.');

if (empty($_FILES['file'])) arno_fail(422, 'no_file', 'فایلی ارسال نشده (فیلد file).');
$f = $_FILES['file'];
if (!empty($f['error'])) arno_fail(422, 'upload_error', 'خطای آپلود (کد ' . (int)$f['error'] . ' — احتمالاً حجم بیش از حد مجاز PHP).');
if (!is_uploaded_file($f['tmp_name']) && arno_driver() !== 'sqlite') {
    arno_fail(422, 'not_uploaded', 'فایل معتبر نیست.');
}

$maxBytes = (int)(isset($CFG['upload_max_mb']) ? $CFG['upload_max_mb'] : 4) * 1024 * 1024;
if ((int)$f['size'] > $maxBytes) {
    arno_fail(413, 'too_large', 'حجم فایل بیش از ' . (int)$CFG['upload_max_mb'] . ' مگابایت است.');
}

/* mime واقعی را بررسی کن، نه پسوند را */
$mime = '';
if (function_exists('finfo_open')) {
    $fi = finfo_open(FILEINFO_MIME_TYPE);
    $mime = finfo_file($fi, $f['tmp_name']);
    finfo_close($fi);
} elseif (function_exists('mime_content_type')) {
    $mime = mime_content_type($f['tmp_name']);
}
$allowed = array(
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
);
if (!isset($allowed[$mime])) {
    arno_fail(415, 'unsupported_type', 'فقط تصویر JPEG / PNG / WebP / GIF مجاز است. (تشخیص سرور: ' . $mime . ')');
}

$relDir = date('Y') . '/' . date('m');
$dir = rtrim($CFG['upload_dir'], '/') . '/' . $relDir;
if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
if (!is_dir($dir)) arno_fail(500, 'mkdir_failed', 'ساخت پوشه‌ی uploads ناموفق بود — دسترسی فایل را بررسی کنید.');

$name = 'img_' . date('ymd') . '_' . bin2hex(random_bytes(4)) . '.' . $allowed[$mime];
$target = $dir . '/' . $name;
$ok = @move_uploaded_file($f['tmp_name'], $target);
if (!$ok) { $ok = @rename($f['tmp_name'], $target); }
if (!$ok) arno_fail(500, 'move_failed', 'ذخیره‌ی فایل در پوشه‌ی uploads ناموفق بود.');

@chmod($target, 0644);

$file = $relDir . '/' . $name;
$st = $pdo->prepare('INSERT INTO arno_media (file, orig, mime, size, created_at) VALUES (?, ?, ?, ?, ?)');
$st->execute(array($file, (string)$f['name'], $mime, (int)$f['size'], arno_now()));
$newId = (int)$pdo->lastInsertId();

$base = arno_base_url();
arno_ok(array(
    'id' => $newId,
    'file' => $file,
    'url'  => $base . '/uploads/' . $file,
    'mime' => $mime,
    'size' => (int)$f['size'],
));
