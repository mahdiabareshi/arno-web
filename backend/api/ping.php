<?php
/* ARNO API — ping: health check (public) */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

$db = false;
$err = '';
try {
    $pdo = arno_db();
    $pdo->query('SELECT 1');
    $db = true;
} catch (Exception $e) {
    $err = $e->getMessage();
}

arno_ok(array(
    'db'     => $db,
    'driver' => arno_driver(),
    'php'    => PHP_VERSION,
    'time'   => gmdate('c'),
    'version' => '5.0.0',
), array('name' => 'ARNO API'));
