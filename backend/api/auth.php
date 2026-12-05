<?php
/* ARNO API — auth
   POST {pin}            → {token, exp}
   GET  (Bearer token)   → verify
*/
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

if (arno_method() === 'POST') {
    $pin = arno_digit_norm(arno_str('pin', 12));
    if ($pin === '') arno_fail(400, 'missing_pin', 'کد ورود ارسال نشده است.');
    if (!hash_equals(arno_current_pin(), $pin)) {
        arno_fail(401, 'bad_pin', 'کد ورود نادرست است.');
    }
    $t = arno_issue_token();
    arno_ok(array('exp' => $t['exp']), array('token' => $t['token']));
}

/* GET → verify token */
if (!arno_authed()) arno_fail(401, 'unauthorized', 'توکن نامعتبر یا منقضی شده است.');
arno_ok(array('valid' => true, 'exp' => null, 'driver' => arno_driver()));
