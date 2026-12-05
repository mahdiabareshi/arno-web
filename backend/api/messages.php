<?php
/* ARNO API — messages (admin inbox) — Bearer token required */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

arno_require_auth();
$pdo = arno_db();

$method = arno_method();

if ($method === 'GET') {
    $limit = min(500, max(1, (int)arno_in('limit', 200)));
    $status = arno_str('status', 20);
    if ($status !== '' && preg_match('/^(new|read|replied)$/', $status)) {
        $st = $pdo->prepare('SELECT * FROM arno_messages WHERE status = ? ORDER BY id DESC LIMIT ' . $limit);
        $st->execute(array($status));
    } else {
        $st = $pdo->prepare('SELECT * FROM arno_messages ORDER BY id DESC LIMIT ' . $limit);
        $st->execute();
    }
    $rows = $st->fetchAll();
    foreach ($rows as &$r) { $r['id'] = (int)$r['id']; }
    unset($r);
    arno_ok($rows);
}

if ($method === 'POST') {
    $id = (int)arno_in('id', 0);
    $status = arno_str('status', 20);
    if ($id <= 0 || !preg_match('/^(new|read|replied)$/', $status)) {
        arno_fail(422, 'invalid_input', 'id و status معتبر لازم است.');
    }
    $st = $pdo->prepare('UPDATE arno_messages SET status = ? WHERE id = ?');
    $st->execute(array($status, $id));
    arno_ok(array('id' => $id, 'status' => $status));
}

if ($method === 'DELETE') {
    if (arno_in('all') === '1' || arno_in('all') === 1) {
        $pdo->exec('DELETE FROM arno_messages');
        arno_ok(array('deleted' => 'all'));
    }
    $id = (int)arno_in('id', 0);
    if ($id <= 0) arno_fail(422, 'invalid_id', 'id لازم است.');
    $st = $pdo->prepare('DELETE FROM arno_messages WHERE id = ?');
    $st->execute(array($id));
    arno_ok(array('deleted' => $id));
}

arno_fail(405, 'method_not_allowed', 'متد مجاز نیست.');
