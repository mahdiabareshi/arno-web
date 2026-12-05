<?php
/* ARNO API — projects (GET public list/single · POST/PUT/DELETE with token) */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';
require_once __DIR__ . '/../lib/content.php';

$kind = 'project';
$method = arno_method();

if ($method === 'GET')    arno_content_list($kind);
if ($method === 'POST')   arno_content_create($kind);
if ($method === 'PUT')    arno_content_update($kind);
if ($method === 'DELETE') arno_content_delete($kind);

arno_fail(405, 'method_not_allowed', 'متد مجاز نیست.');
