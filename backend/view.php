<?php
/* ============================================================
   ARNO Backend — view.php : public page renderer
   صفحه‌ی مقاله/پروژه‌ای که از پنل مدیریت روی سرور منتشر شده است.
   آدرس:  /backend/view.php?kind=article&slug=xxx&lang=fa
   HTML کاملِ تولیدشده توسط سازنده‌ی پنل از دیتابیس خوانده و با یک
   تگ <base> درست، سرو می‌شود (لینک‌ها و تصاویر نسبت به fa/ یا en/).
   ============================================================ */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/content.php';

$kind = arno_str('kind', 20) === 'project' ? 'project' : 'article';
$slug = arno_str('slug', 160);

if (!arno_slug_ok($slug)) {
    http_response_code(404);
    echo '<!doctype html><meta charset="utf-8"><title>404 — ARNO</title><p style="font-family:sans-serif;text-align:center;padding:40px">صفحه پیدا نشد. <a href="/fa/index.html">بازگشت به خانه</a></p>';
    exit;
}

$pdo = arno_db();
$lang = arno_str('lang', 2);
$sql = 'SELECT * FROM arno_content WHERE kind = ? AND slug = ?';
$params = array($kind, $slug);
if (preg_match('/^(fa|en)$/', $lang)) { $sql .= ' AND lang = ?'; $params[] = $lang; }
$st = $pdo->prepare($sql . ' LIMIT 1');
$st->execute($params);
$row = $st->fetch();

$isAuthed = arno_authed();
if (!$row || ($row['status'] !== 'published' && !$isAuthed)) {
    http_response_code(404);
    echo '<!doctype html><meta charset="utf-8"><title>404 — ARNO</title><p style="font-family:sans-serif;text-align:center;padding:40px">این صفحه منتشر نشده یا پیدا نشد. <a href="/fa/index.html">بازگشت به خانه</a></p>';
    exit;
}

/* شمارش بازدید */
try {
    $st = $pdo->prepare('UPDATE arno_content SET views = views + 1 WHERE id = ?');
    $st->execute(array($row['id']));
} catch (Exception $e) { /* نه بحرانی */ }

$html = (string)$row['html'];
$baseHref = arno_site_url() . '/' . $row['lang'] . '/';
$inject = '<base href="' . htmlspecialchars($baseHref, ENT_QUOTES) . '">';
if (stripos($html, '<head>') !== false) {
    $html = preg_replace('/<head>/i', '<head>' . $inject, $html, 1);
} else {
    $html = $inject . $html;
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
echo $html;
