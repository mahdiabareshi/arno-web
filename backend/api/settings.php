<?php
/* ARNO API — admin settings sync (Bearer token) */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

arno_require_auth();
$pdo = arno_db();
$method = arno_method();

if ($method === 'GET') {
    $st = $pdo->prepare('SELECT skey, svalue FROM arno_settings');
    $st->execute();
    $rows = $st->fetchAll();
    $data = array();
    foreach ($rows as $r) {
        $j = json_decode($r['svalue'], true);
        $data[$r['skey']] = ($j === null && $r['svalue'] !== 'null') ? $r['svalue'] : $j;
    }
    arno_ok($data);
}

if ($method === 'PUT' || $method === 'POST') {
    $singleKey = arno_str('key', 80);
    if ($singleKey !== '') {
        $pairs = array($singleKey => arno_in('value'));
    } else {
        $data = arno_in('data');
        if (!is_array($data) || !count($data)) arno_fail(422, 'invalid_data', 'data (آرایه) لازم است.');
        $pairs = $data;
    }
    $count = 0;
    foreach ($pairs as $k => $v) {
        $k = substr(trim((string)$k), 0, 80);
        if ($k === '') continue;
        $json = json_encode($v, JSON_UNESCAPED_UNICODE);
        if (arno_driver() === 'sqlite') {
            $st = $pdo->prepare('INSERT INTO arno_settings (skey, svalue, updated_at) VALUES (?, ?, ?)
                                 ON CONFLICT(skey) DO UPDATE SET svalue = excluded.svalue, updated_at = excluded.updated_at');
            $st->execute(array($k, $json, arno_now()));
        } else {
            $st = $pdo->prepare('INSERT INTO arno_settings (skey, svalue, updated_at) VALUES (?, ?, ?)
                                 ON DUPLICATE KEY UPDATE svalue = VALUES(svalue)');
            $st->execute(array($k, $json, arno_now()));
        }
        $count++;
    }
    arno_ok(array('saved' => $count));
}

arno_fail(405, 'method_not_allowed', 'متد مجاز نیست.');
