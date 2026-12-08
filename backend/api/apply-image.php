<?php
/* ARNO API — apply an uploaded media file to a site asset path (admin only).
   POST JSON: { "target": "assets/images/xxx.webp", "media_id": 12 }
   - validates the target is a real site image asset (no traversal)
   - keeps the original in assets/images/_backup/ (first time only)
   - converts JPEG/PNG/GIF to WebP via GD when the target is .webp
   - returns the cache-busted URL so the browser refreshes instantly */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

arno_require_auth();
global $CFG;
$pdo = arno_db();

if (arno_method() !== 'POST') arno_fail(405, 'method_not_allowed', 'فقط POST.');

$target = trim((string)arno_in('target'));
$mediaId = (int)arno_in('media_id');

if ($target === '' || $mediaId <= 0) arno_fail(422, 'bad_input', 'target و media_id الزامی است.');

/* نرمال‌سازی مسیر و جلوگیری قطعی از directory traversal */
$target = str_replace('\\', '/', $target);
$target = preg_replace('#^(\.\./)+#', '', $target);
$target = ltrim($target, '/');
if (!preg_match('#^assets/images/[A-Za-z0-9._\-]+\.(webp|jpg|jpeg|png)$#', $target)) {
    arno_fail(422, 'bad_target', 'مسیر تصویر مجاز نیست — فقط فایل‌های داخل assets/images/');
}
if (strpos($target, '..') !== false) arno_fail(422, 'bad_target', 'مسیر نامعتبر.');

$root = dirname(__DIR__, 2);                 /* project root (parent of backend/) */
$destAbs = $root . '/' . $target;
$destDir = dirname($destAbs);
if (!is_dir($destDir)) arno_fail(500, 'no_dir', 'پوشه‌ی مقصد پیدا نشد.');
if (!is_writable($destDir)) arno_fail(500, 'not_writable', 'دسترسی نوشتن به پوشه‌ی تصاویر وجود ندارد — دسترسی فایل (perms) را بررسی کنید.');

/* media row */
$st = $pdo->prepare('SELECT * FROM arno_media WHERE id = ?');
$st->execute(array($mediaId));
$row = $st->fetch();
if (!$row) arno_fail(404, 'media_not_found', 'فایل انتخاب‌شده در کتابخانه پیدا نشد.');

$srcAbs = rtrim($CFG['upload_dir'], '/') . '/' . $row['file'];
if (!is_file($srcAbs)) arno_fail(404, 'media_file_missing', 'فایل آپلودشده روی دیسک پیدا نشد.');

$destExt = strtolower(pathinfo($destAbs, PATHINFO_EXTENSION));
$srcMime = (string)$row['mime'];

/* backup اصلی — فقط بار اول برای هر فایل */
$backupDir = $root . '/assets/images/_backup';
if (is_file($destAbs) && !is_dir($backupDir)) { @mkdir($backupDir, 0755, true); }
$backupRel = null;
if (is_file($destAbs) && is_dir($backupDir) && is_writable($backupDir)) {
    $backupName = basename($destAbs);
    if (!is_file($backupDir . '/' . $backupName)) {
        if (@copy($destAbs, $backupDir . '/' . $backupName)) {
            $backupRel = 'assets/images/_backup/' . $backupName;
        }
    } else {
        $backupRel = 'assets/images/_backup/' . $backupName;
    }
}

$mimeToExt = array('image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif');
$srcExt = isset($mimeToExt[$srcMime]) ? $mimeToExt[$srcMime] : strtolower(pathinfo($srcAbs, PATHINFO_EXTENSION));

$done = false;
if ($srcExt === $destExt) {
    $done = @copy($srcAbs, $destAbs);
} elseif (function_exists('imagecreatetruecolor') && $destExt === 'webp' && function_exists('imagewebp')) {
    $info = @getimagesize($srcAbs);
    if (!$info) arno_fail(422, 'bad_image', 'فایل تصویر قابل خواندن نیست.');
    switch ($srcMime) {
        case 'image/jpeg': $im = @imagecreatefromjpeg($srcAbs); break;
        case 'image/png':  $im = @imagecreatefrompng($srcAbs); break;
        case 'image/gif':  $im = @imagecreatefromgif($srcAbs); break;
        default: $im = false;
    }
    if (!$im) arno_fail(422, 'decode_failed', 'تبدیل تصویر ناموفق بود.');
    if (imageistruecolor($im) === false) {
        $tc = imagecreatetruecolor(imagesx($im), imagesy($im));
        imagecopy($tc, $im, 0, 0, 0, 0, imagesx($im), imagesy($im));
        imagedestroy($im);
        $im = $tc;
    }
    imagepalettetotruecolor($im);
    imagealphablending($im, true);
    imagesavealpha($im, true);
    $done = imagewebp($im, $destAbs, 88);
    imagedestroy($im);
} else {
    arno_fail(422, 'convert_unavailable', 'سرور نمی‌تواند این فرمت را به WebP تبدیل کند (GD/WebP فعال نیست). فایل را با فرمت مقصد آپلود کنید.');
}
if (!$done) arno_fail(500, 'write_failed', 'نوشتن فایل تصویر ناموفق بود.');
@chmod($destAbs, 0644);

$base = arno_site_url();   /* assetها در ریشه‌ی سایت‌اند، نه داخل backend */
arno_ok(array(
    'target'  => $target,
    'url'     => $base . '/' . $target . '?v=' . time(),
    'backup'  => $backupRel,
    'size'    => (int)@filesize($destAbs),
));
