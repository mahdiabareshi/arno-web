<?php
/* ============================================================
   ARNO Backend — HTTP helpers (JSON, CORS, input, errors)
   Pure PHP · no dependencies · PHP 7.4+
   ============================================================ */

if (!defined('ARNO_BACKEND')) { http_response_code(403); exit('Forbidden'); }

/* ---------- CORS + security headers ---------- */
function arno_http_headers() {
    global $CFG;
    if (!empty($CFG['allow_cors'])) {
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Max-Age: 86400');
    }
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    /* preflight */
    if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/* ---------- JSON output ---------- */
function arno_json($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function arno_ok($data = null, $extra = array()) {
    $out = array('ok' => true);
    if ($data !== null) $out['data'] = $data;
    foreach ($extra as $k => $v) $out[$k] = $v;
    arno_json($out);
}

function arno_fail($code, $error, $message = '') {
    arno_json(array(
        'ok' => false,
        'error' => $error,
        'message' => $message !== '' ? $message : $error,
    ), $code);
}

/* ---------- Input parsing (JSON body, form body, query) ---------- */
function arno_input_raw() {
    static $parsed = null;
    if ($parsed !== null) return $parsed;
    $parsed = array();
    $ct = isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '';
    if (stripos($ct, 'application/json') !== false || stripos($ct, 'text/json') !== false) {
        $raw = file_get_contents('php://input');
        if ($raw) {
            $j = json_decode($raw, true);
            if (is_array($j)) $parsed = $j;
        }
    }
    if (!$parsed && !empty($_POST)) $parsed = $_POST;
    if (!$parsed && !empty($_GET))  $parsed = $_GET;
    return $parsed;
}

function arno_in($key, $default = null) {
    $src = arno_input_raw();
    if (array_key_exists($key, $src)) return $src[$key];
    if (array_key_exists($key, $_REQUEST)) return $_REQUEST[$key];
    return $default;
}

/* ---------- Small validators / normalizers ---------- */
function arno_str($key, $max = 255, $default = '') {
    $v = arno_in($key, $default);
    if (is_array($v)) return $default;
    $v = trim((string)$v);
    if (function_exists('mb_substr')) $v = mb_substr($v, 0, $max, 'UTF-8');
    else $v = substr($v, 0, $max);
    return $v;
}

function arno_digit_norm($s) {
    return str_replace(
        array('۰','۱','۲','۳','۴','۵','۶','۷','۸','۹','٠','١','٢','٣','٤','٥','٦','٧','٨','٩'),
        array('0','1','2','3','4','5','6','7','8','9','0','1','2','3','4','5','6','7','8','9'),
        (string)$s
    );
}

function arno_ip() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '';
    if (filter_var($ip, FILTER_VALIDATE_IP)) return $ip;
    return '0.0.0.0';
}

function arno_ua() {
    $ua = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
    return substr($ua, 0, 255);
}

function arno_method() {
    return isset($_SERVER['REQUEST_METHOD']) ? strtoupper($_SERVER['REQUEST_METHOD']) : 'GET';
}

/* URL of this backend, e.g. https://site.com/backend — used for uploads URLs */
function arno_base_url() {
    global $CFG;
    if (!empty($CFG['site_url'])) return rtrim($CFG['site_url'], '/');
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443)
        || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
    $host = isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : 'localhost';
    $dir  = str_replace('/api', '', rtrim(dirname(isset($_SERVER['SCRIPT_NAME']) ? $_SERVER['SCRIPT_NAME'] : '/api/x.php'), '/'));
    return ($https ? 'https' : 'http') . '://' . $host . $dir;
}

/* URL of the site root (parent of /backend) — used for <base href> in view.php */
function arno_site_url() {
    global $CFG;
    if (!empty($CFG['site_url'])) return rtrim($CFG['site_url'], '/');
    $b = arno_base_url();
    return preg_replace('#/backend$#', '', $b);
}
