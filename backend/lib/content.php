<?php
/* ARNO Backend — shared content API (articles / projects) */
if (!defined('ARNO_BACKEND')) { http_response_code(403); exit('Forbidden'); }

function arno_view_url($kind, $slug, $lang) {
    return arno_base_url() . '/view.php?kind=' . rawurlencode($kind) . '&slug=' . rawurlencode($slug) . '&lang=' . rawurlencode($lang);
}

function arno_slug_ok($s) {
    return (bool)preg_match('/^[a-z0-9][a-z0-9\-]{0,150}$/', $s);
}

function arno_slugify($title, $kind) {
    $s = strtolower(trim((string)$title));
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    $s = trim($s, '-');
    if (!arno_slug_ok($s)) $s = $kind . '-' . date('ymd') . '-' . substr(bin2hex(random_bytes(3)), 0, 5);
    return substr($s, 0, 150);
}

function arno_content_list($kind) {
    $pdo = arno_db();
    $authed = arno_authed();

    /* single by slug */
    $slug = arno_str('slug', 160);
    if ($slug !== '') {
        $lang = arno_str('lang', 2);
        $sql = 'SELECT * FROM arno_content WHERE kind = ? AND slug = ?';
        $params = array($kind, $slug);
        if (preg_match('/^(fa|en)$/', $lang)) { $sql .= ' AND lang = ?'; $params[] = $lang; }
        $st = $pdo->prepare($sql . ' LIMIT 1');
        $st->execute($params);
        $row = $st->fetch();
        if (!$row) arno_fail(404, 'not_found', 'محتوایی با این نشانی پیدا نشد.');
        if ($row['status'] !== 'published' && !$authed) arno_fail(404, 'not_found', 'این محتوا منتشر نشده است.');
        $row['id'] = (int)$row['id'];
        $row['views'] = (int)$row['views'];
        $row['view_url'] = arno_view_url($kind, $row['slug'], $row['lang']);
        return arno_ok($row);
    }

    $lang = arno_str('lang', 2);
    $limit = min(200, max(1, (int)arno_in('limit', 60)));
    $offset = max(0, (int)arno_in('offset', 0));
    $status = arno_str('status', 20);

    $where = array('kind = ?');
    $params = array($kind);
    if (!$authed) { $where[] = "status = 'published'"; }
    elseif ($status !== '' && preg_match('/^(published|draft)$/', $status)) { $where[] = 'status = ?'; $params[] = $status; }
    if (preg_match('/^(fa|en)$/', $lang)) { $where[] = 'lang = ?'; $params[] = $lang; }

    $sql = 'SELECT id, kind, slug, lang, title, excerpt, cover, status, views, created_at, updated_at
            FROM arno_content WHERE ' . implode(' AND ', $where) .
           ' ORDER BY created_at DESC, id DESC LIMIT ' . $limit . ' OFFSET ' . $offset;
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $rows = $st->fetchAll();
    foreach ($rows as &$r) {
        $r['id'] = (int)$r['id'];
        $r['views'] = (int)$r['views'];
        $r['view_url'] = arno_view_url($kind, $r['slug'], $r['lang']);
    }
    unset($r);
    arno_ok($rows, array('count' => count($rows)));
}

function arno_content_create($kind) {
    arno_require_auth();
    $pdo = arno_db();

    $lang = arno_str('lang', 2);
    $lang = preg_match('/^(fa|en)$/', $lang) ? $lang : 'fa';
    $title = arno_clean_text(arno_str('title', 220), 220);
    if (mb_strlen($title) < 2) arno_fail(422, 'invalid_title', 'عنوان لازم است.');

    $slug = arno_str('slug', 160);
    $slug = $slug !== '' ? strtolower($slug) : arno_slugify($title, $kind);
    if (!arno_slug_ok($slug)) arno_fail(422, 'invalid_slug', 'نشانی (slug) فقط حروف انگلیسی کوچک، عدد و خط تیره.');

    $excerpt = arno_clean_text(arno_str('excerpt', 500), 500);
    $cover   = arno_str('cover', 500);
    $status  = arno_str('status', 20) === 'draft' ? 'draft' : 'published';
    $html    = arno_in('html', '');
    $html    = arno_clean_html(is_string($html) ? $html : '');

    $st = $pdo->prepare('SELECT id FROM arno_content WHERE kind = ? AND slug = ? AND lang = ? LIMIT 1');
    $st->execute(array($kind, $slug, $lang));
    if ($st->fetch()) arno_fail(409, 'slug_exists', 'این نشانی قبلاً استفاده شده است. slug دیگری انتخاب کنید.');

    $st = $pdo->prepare('INSERT INTO arno_content (kind, slug, lang, title, excerpt, cover, html, status, views, created_at, updated_at)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)');
    $st->execute(array($kind, $slug, $lang, $title, $excerpt, $cover, $html, $status, arno_now(), arno_now()));
    $id = (int)$pdo->lastInsertId();
    arno_ok(array('id' => $id, 'slug' => $slug, 'lang' => $lang, 'status' => $status,
                  'view_url' => arno_view_url($kind, $slug, $lang)));
}

function arno_content_update($kind) {
    arno_require_auth();
    $pdo = arno_db();

    $id = (int)arno_in('id', 0);
    $slug = arno_str('slug', 160);
    if ($id <= 0 && $slug === '') arno_fail(422, 'missing_target', 'id یا slug لازم است.');

    $row = null;
    if ($id > 0) {
        $st = $pdo->prepare('SELECT * FROM arno_content WHERE kind = ? AND id = ? LIMIT 1');
        $st->execute(array($kind, $id));
        $row = $st->fetch();
    } else {
        $st = $pdo->prepare('SELECT * FROM arno_content WHERE kind = ? AND slug = ? LIMIT 1');
        $st->execute(array($kind, $slug));
        $row = $st->fetch();
    }
    if (!$row) arno_fail(404, 'not_found', 'محتوا پیدا نشد.');

    $fields = array(); $params = array();
    $map = array(
        'title'   => function ($v) { return arno_clean_text((string)$v, 220); },
        'excerpt' => function ($v) { return arno_clean_text((string)$v, 500); },
        'cover'   => function ($v) { return trim((string)$v); },
        'status'  => function ($v) { return $v === 'draft' ? 'draft' : 'published'; },
        'lang'    => function ($v) { return preg_match('/^(fa|en)$/', (string)$v) ? $v : 'fa'; },
        'html'    => function ($v) { return arno_clean_html((string)$v); },
        'slug'    => function ($v) { return strtolower(trim((string)$v)); },
    );
    foreach ($map as $k => $fn) {
        $raw = arno_in($k, null);
        if ($raw === null) continue;
        if ($k === 'slug' && !arno_slug_ok($fn($raw))) arno_fail(422, 'invalid_slug', 'slug نامعتبر.');
        $fields[] = "$k = ?";
        $params[] = $fn($raw);
    }
    if (!count($fields)) arno_fail(422, 'nothing_to_update', 'فیلدی برای به‌روزرسانی ارسال نشده.');

    $params[] = $row['id'];
    $st = $pdo->prepare('UPDATE arno_content SET ' . implode(', ', $fields) . ' WHERE id = ?');
    $st->execute($params);
    arno_ok(array('id' => (int)$row['id'], 'view_url' => arno_view_url($kind, $row['slug'], $row['lang'])));
}

function arno_content_delete($kind) {
    arno_require_auth();
    $pdo = arno_db();
    $id = (int)arno_in('id', 0);
    $slug = arno_str('slug', 160);
    if ($id <= 0 && $slug === '') arno_fail(422, 'missing_target', 'id یا slug لازم است.');
    if ($id > 0) {
        $st = $pdo->prepare('DELETE FROM arno_content WHERE kind = ? AND id = ?');
        $st->execute(array($kind, $id));
    } else {
        $st = $pdo->prepare('DELETE FROM arno_content WHERE kind = ? AND slug = ?');
        $st->execute(array($kind, $slug));
    }
    arno_ok(array('deleted' => $id > 0 ? $id : $slug));
}

function arno_content_view_count($kind) {
    $pdo = arno_db();
    $slug = arno_str('slug', 160);
    if ($slug === '') return;
    $st = $pdo->prepare('UPDATE arno_content SET views = views + 1 WHERE kind = ? AND slug = ?');
    $st->execute(array($kind, $slug));
}
