<?php
/* ARNO API — dashboard stats (Bearer token) */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

arno_require_auth();
$pdo = arno_db();

$one = function ($sql) use ($pdo) {
    $st = $pdo->prepare($sql);
    $st->execute();
    $r = $st->fetch();
    return $r ? (int)array_values($r)[0] : 0;
};

$bytes = 0;
try {
    $st = $pdo->prepare('SELECT COALESCE(SUM(size),0) s FROM arno_media');
    $st->execute();
    $r = $st->fetch();
    $bytes = $r ? (int)$r['s'] : 0;
} catch (Exception $e) { $bytes = 0; }

arno_ok(array(
    'messages' => array(
        'total'   => $one('SELECT COUNT(*) FROM arno_messages'),
        'new'     => $one("SELECT COUNT(*) FROM arno_messages WHERE status = 'new'"),
    ),
    'articles' => array(
        'published' => $one("SELECT COUNT(*) FROM arno_content WHERE kind='article' AND status='published'"),
        'draft'     => $one("SELECT COUNT(*) FROM arno_content WHERE kind='article' AND status='draft'"),
    ),
    'projects' => array(
        'published' => $one("SELECT COUNT(*) FROM arno_content WHERE kind='project' AND status='published'"),
        'draft'     => $one("SELECT COUNT(*) FROM arno_content WHERE kind='project' AND status='draft'"),
    ),
    'media' => array(
        'count' => $one('SELECT COUNT(*) FROM arno_media'),
        'bytes' => $bytes,
    ),
    'driver' => arno_driver(),
    'php'    => PHP_VERSION,
));
