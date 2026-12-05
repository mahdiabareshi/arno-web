<?php
/* ARNO API — contact form (public POST + rate limit + honeypot) */
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

if (arno_method() !== 'POST') arno_fail(405, 'method_not_allowed', 'فقط POST.');

/* honeypot: ربات‌ها این فیلد مخفی را پر می‌کنند — بی‌سروصدا موفق جواب بده */
$hp = arno_in('website', '');
if (is_string($hp) && trim($hp) !== '') arno_ok(array('id' => 0, 'storage' => 'server'));

$name  = arno_clean_text(arno_str('name', 120), 120);
$phone = arno_digit_norm(arno_str('phone', 40));
$type  = arno_clean_text(arno_str('type', 120), 120);
$msg   = arno_clean_text(arno_str('message', 5000), 5000);
$lang  = arno_str('lang', 2) === 'en' ? 'en' : 'fa';
$page  = arno_str('page', 60);

if (mb_strlen($name) < 2) arno_fail(422, 'invalid_name', 'نام و نام خانوادگی را کامل وارد کنید.');
if (!preg_match('/^\+?[0-9][0-9\s\-()]{6,19}$/', $phone)) {
    arno_fail(422, 'invalid_phone', 'شماره تماس معتبر نیست.');
}

global $CFG;
$rl = isset($CFG['rate_limit']) ? $CFG['rate_limit'] : array('window_minutes' => 10, 'max' => 5);
$cnt = arno_rate_count('arno_messages', (int)$rl['window_minutes']);
if ($cnt >= (int)$rl['max']) {
    arno_fail(429, 'rate_limited', 'تعداد ارسال‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.');
}

$pdo = arno_db();
$st = $pdo->prepare('INSERT INTO arno_messages (name, phone, type, message, lang, page, ip, ua, status, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, "new", ?)');
$st->execute(array(
    $name, $phone, $type, $msg, $lang,
    $page !== '' ? $page : 'contact.html',
    arno_ip(), arno_ua(), arno_now(),
));
$id = arno_driver() === 'sqlite' ? (int)$pdo->lastInsertId() : (int)$pdo->lastInsertId();

arno_ok(array('id' => $id, 'storage' => 'server'));
