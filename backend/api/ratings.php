<?php
/* ARNO API — article ratings (public GET aggregate · public POST vote)
   ------------------------------------------------------------
   GET  ?slug=&lang=  → single aggregate {votes, sum, avg}
   GET  (no slug)     → all aggregates for admin panel
   POST {slug, lang, stars, website:''} → record/replace one vote per visitor
*/
define('ARNO_BACKEND', 1);
require_once __DIR__ . '/../lib/bootstrap.php';

$method = arno_method();
$pdo = arno_db();

/* make sure the table exists even if auto-install missed it */
arno_ensure_ratings($pdo);

if ($method === 'GET') {
    $slug = preg_replace('/[^a-z0-9\-]/', '', strtolower(arno_str('slug', 190)));
    $lang = arno_str('lang', 2) === 'en' ? 'en' : 'fa';
    if ($slug !== '') {
        $st = $pdo->prepare('SELECT COUNT(*) AS votes, COALESCE(SUM(stars),0) AS sum FROM arno_article_ratings WHERE slug = ? AND lang = ?');
        $st->execute(array($slug, $lang));
        $r = $st->fetch();
        $votes = (int)$r['votes']; $sum = (int)$r['sum'];
        arno_ok(array(
            'slug' => $slug, 'lang' => $lang,
            'votes' => $votes, 'sum' => $sum,
            'avg' => $votes ? round($sum / $votes, 2) : 0,
        ));
    }
    /* full list for admin */
    $rows = $pdo->query('SELECT slug, lang, COUNT(*) AS votes, COALESCE(SUM(stars),0) AS sum, MAX(updated_at) AS last_at
                         FROM arno_article_ratings GROUP BY slug, lang ORDER BY votes DESC, slug')->fetchAll();
    $out = array();
    foreach ($rows as $r) {
        $v = (int)$r['votes'];
        $out[] = array(
            'slug' => $r['slug'], 'lang' => $r['lang'],
            'votes' => $v, 'sum' => (int)$r['sum'],
            'avg' => $v ? round(((int)$r['sum']) / $v, 2) : 0,
            'last' => $r['last_at'],
        );
    }
    arno_ok(array('items' => $out));
}

if ($method === 'POST') {
    /* honeypot */
    $hp = arno_in('website', '');
    if (is_string($hp) && trim($hp) !== '') arno_ok(array('recorded' => true));

    $slug = preg_replace('/[^a-z0-9\-]/', '', strtolower(arno_str('slug', 190)));
    $lang = arno_str('lang', 2) === 'en' ? 'en' : 'fa';
    $stars = (int)arno_digit_norm(arno_str('stars', 2));

    if (strlen($slug) < 3) arno_fail(422, 'invalid_slug', 'شناسه مقاله معتبر نیست.');
    if ($stars < 1 || $stars > 5) arno_fail(422, 'invalid_stars', 'امتیاز باید بین ۱ تا ۵ ستاره باشد.');

    global $CFG;
    $rl = isset($CFG['rate_limit']) ? $CFG['rate_limit'] : array('window_minutes' => 10, 'max' => 5);
    $cnt = arno_rate_count('arno_article_ratings', 10);
    if ($cnt >= 6) arno_fail(429, 'rate_limited', 'تعداد امتیازها بیش از حد مجاز است. کمی بعد تلاش کنید.');

    $ip = arno_ip();
    /* one vote per visitor per article — a second submit replaces the first */
    if (arno_driver() === 'mysql') {
        $st = $pdo->prepare('INSERT INTO arno_article_ratings (slug, lang, stars, ip, created_at)
                             VALUES (?, ?, ?, ?, ?)
                             ON DUPLICATE KEY UPDATE stars = VALUES(stars), created_at = VALUES(created_at)');
        $st->execute(array($slug, $lang, $stars, $ip, arno_now()));
    } else {
        $st = $pdo->prepare('INSERT INTO arno_article_ratings (slug, lang, stars, ip, created_at)
                             VALUES (?, ?, ?, ?, ?)
                             ON CONFLICT(slug, lang, ip) DO UPDATE SET stars = excluded.stars, created_at = excluded.created_at');
        $st->execute(array($slug, $lang, $stars, $ip, arno_now()));
    }

    $st = $pdo->prepare('SELECT COUNT(*) AS votes, COALESCE(SUM(stars),0) AS sum FROM arno_article_ratings WHERE slug = ? AND lang = ?');
    $st->execute(array($slug, $lang));
    $r = $st->fetch();
    $votes = (int)$r['votes']; $sum = (int)$r['sum'];
    arno_ok(array(
        'recorded' => true, 'slug' => $slug, 'lang' => $lang, 'stars' => $stars,
        'votes' => $votes, 'sum' => $sum, 'avg' => $votes ? round($sum / $votes, 2) : 0,
    ));
}

arno_fail(405, 'method_not_allowed', 'متد مجاز نیست.');
