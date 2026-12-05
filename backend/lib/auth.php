<?php
/* ============================================================
   ARNO Backend — Auth (PIN login → HMAC stateless token)
   Token = base64url(payload).hmac_sha256(payload, secret)
   ============================================================ */

if (!defined('ARNO_BACKEND')) { http_response_code(403); exit('Forbidden'); }

function arno_secret() {
    global $CFG;
    return isset($CFG['secret']) ? $CFG['secret'] : 'arno-default-secret';
}

function arno_b64url($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function arno_b64url_dec($s) {
    $pad = strlen($s) % 4;
    if ($pad) $s .= str_repeat('=', 4 - $pad);
    return base64_decode(strtr($s, '-_', '+/'));
}

/* PIN: از جدول تنظیمات (اگر از پنل تغییر کرده) وگرنه از config.php */
function arno_current_pin() {
    try {
        $pdo = arno_db();
        $st = $pdo->prepare("SELECT svalue FROM arno_settings WHERE skey = 'admin_pin' LIMIT 1");
        $st->execute();
        $r = $st->fetch();
        if ($r && !empty($r['svalue'])) {
            /* مقدار به‌صورت JSON ذخیره می‌شود */
            $dec = json_decode($r['svalue'], true);
            $pin = ($dec === null) ? $r['svalue'] : (is_scalar($dec) ? (string)$dec : '');
            if ($pin !== '') return $pin;
        }
    } catch (Exception $e) { /* fallthrough */ }
    global $CFG;
    return isset($CFG['admin_pin']) ? (string)$CFG['admin_pin'] : '1234';
}

function arno_issue_token() {
    $exp = time() + 86400; /* 24 ساعت */
    $payload = arno_b64url(json_encode(array('exp' => $exp, 'iat' => time())));
    $sig = hash_hmac('sha256', $payload, arno_secret());
    return array('token' => $payload . '.' . $sig, 'exp' => $exp);
}

function arno_verify_token($token) {
    if (!is_string($token) || strpos($token, '.') === false) return false;
    list($payload, $sig) = array_pad(explode('.', $token, 2), 2, '');
    $expected = hash_hmac('sha256', $payload, arno_secret());
    if (!hash_equals($expected, $sig)) return false;
    $data = json_decode(arno_b64url_dec($payload), true);
    if (!is_array($data) || !isset($data['exp']) || (int)$data['exp'] < time()) return false;
    return true;
}

function arno_bearer() {
    $h = '';
    if (isset($_SERVER['HTTP_AUTHORIZATION'])) $h = $_SERVER['HTTP_AUTHORIZATION'];
    elseif (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) $h = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    elseif (function_exists('apache_request_headers')) {
        $ah = apache_request_headers();
        if (isset($ah['Authorization'])) $h = $ah['Authorization'];
        if (isset($ah['authorization'])) $h = $ah['authorization'];
    }
    if (preg_match('/Bearer\s+(\S+)/i', $h, $m)) return $m[1];
    /* fallback: ?token= برای هاست‌هایی که هدر Authorization را حذف می‌کنند */
    $t = arno_in('token', '');
    return $t ? (string)$t : '';
}

function arno_authed() {
    return arno_verify_token(arno_bearer());
}

function arno_require_auth() {
    if (arno_authed()) return;
    arno_fail(401, 'unauthorized', 'دسترسی نیاز به ورود دارد. کد پنل را وارد کنید.');
}
