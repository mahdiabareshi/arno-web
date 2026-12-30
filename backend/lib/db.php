<?php
/* ============================================================
   ARNO Backend — Database layer (PDO: MySQL / SQLite)
   Auto-installs schema on first run when auto_install=true.
   ============================================================ */

if (!defined('ARNO_BACKEND')) { http_response_code(403); exit('Forbidden'); }

function arno_driver() {
    global $CFG;
    $d = isset($CFG['driver']) ? strtolower($CFG['driver']) : 'mysql';
    return $d === 'sqlite' ? 'sqlite' : 'mysql';
}

function arno_db() {
    global $CFG;
    static $pdo = null, $ready = false;
    if ($pdo instanceof PDO) return $pdo;

    if (arno_driver() === 'sqlite') {
        $path = isset($CFG['sqlite']['path']) ? $CFG['sqlite']['path'] : __DIR__ . '/../data/arno.sqlite';
        $dir = dirname($path);
        if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
        $pdo = new PDO('sqlite:' . $path);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('PRAGMA journal_mode = WAL');
        $pdo->exec('PRAGMA busy_timeout = 5000');
        arno_ensure_schema($pdo);
        $ready = true;
        return $pdo;
    }

    $m = $CFG['mysql'];
    $dsn = 'mysql:host=' . $m['host'] . ';port=' . (int)$m['port'] . ';dbname=' . $m['dbname'] . ';charset=' . (isset($m['charset']) ? $m['charset'] : 'utf8mb4');
    try {
        $pdo = new PDO($dsn, $m['user'], $m['pass'], array(
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ));
    } catch (PDOException $e) {
        arno_fail(500, 'db_connect_failed',
            'اتصال به MySQL ناموفق بود. اطلاعات backend/config.php را بررسی کنید. (' . $e->getMessage() . ')');
    }
    arno_ensure_schema($pdo);
    $ready = true;
    return $pdo;
}

function arno_ensure_schema(PDO $pdo) {
    global $CFG;
    if (empty($CFG['auto_install'])) return;

    if (arno_driver() === 'sqlite') {
        $has = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='arno_content'")->fetch();
        if (!$has) {
            $pdo->exec("CREATE TABLE IF NOT EXISTS arno_content (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kind TEXT NOT NULL,
                slug TEXT NOT NULL,
                lang TEXT NOT NULL DEFAULT 'fa',
                title TEXT NOT NULL,
                excerpt TEXT DEFAULT '',
                cover TEXT DEFAULT '',
                html MEDIUMTEXT,
                status TEXT NOT NULL DEFAULT 'draft',
                views INTEGER DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )");
            $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_content ON arno_content (kind, slug, lang)');
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_content_list ON arno_content (kind, lang, status)');
            $pdo->exec("CREATE TABLE IF NOT EXISTS arno_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                type TEXT DEFAULT '',
                message TEXT,
                lang TEXT DEFAULT 'fa',
                page TEXT DEFAULT '',
                ip TEXT DEFAULT '',
                ua TEXT DEFAULT '',
                status TEXT DEFAULT 'new',
                created_at TEXT NOT NULL
            )");
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_msg_created ON arno_messages (created_at)');
            $pdo->exec('CREATE INDEX IF NOT EXISTS idx_msg_ip ON arno_messages (ip)');
            $pdo->exec("CREATE TABLE IF NOT EXISTS arno_settings (
                skey TEXT PRIMARY KEY,
                svalue TEXT,
                updated_at TEXT
            )");
            $pdo->exec("CREATE TABLE IF NOT EXISTS arno_media (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                file TEXT NOT NULL,
                orig TEXT DEFAULT '',
                mime TEXT DEFAULT '',
                size INTEGER DEFAULT 0,
                created_at TEXT
            )");
            arno_ensure_ratings($pdo);
        }
        return;
    }

    /* MySQL */
    $has = $pdo->query("SHOW TABLES LIKE 'arno_content'")->fetch();
    if ($has) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS arno_content (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        kind ENUM('article','project') NOT NULL,
        slug VARCHAR(190) NOT NULL,
        lang ENUM('fa','en') NOT NULL DEFAULT 'fa',
        title VARCHAR(220) NOT NULL,
        excerpt VARCHAR(500) DEFAULT '',
        cover VARCHAR(500) DEFAULT '',
        html LONGTEXT,
        status ENUM('published','draft') NOT NULL DEFAULT 'draft',
        views INT UNSIGNED NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_content (kind, slug, lang),
        KEY idx_content_list (kind, lang, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS arno_messages (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        phone VARCHAR(40) NOT NULL,
        type VARCHAR(120) DEFAULT '',
        message TEXT,
        lang ENUM('fa','en') DEFAULT 'fa',
        page VARCHAR(60) DEFAULT '',
        ip VARCHAR(45) DEFAULT '',
        ua VARCHAR(255) DEFAULT '',
        status ENUM('new','read','replied') NOT NULL DEFAULT 'new',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY idx_msg_status (status),
        KEY idx_msg_created (created_at),
        KEY idx_msg_ip (ip)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS arno_settings (
        skey VARCHAR(80) NOT NULL PRIMARY KEY,
        svalue LONGTEXT,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS arno_media (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        file VARCHAR(190) NOT NULL,
        orig VARCHAR(190) DEFAULT '',
        mime VARCHAR(60) DEFAULT '',
        size INT UNSIGNED NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    arno_ensure_ratings($pdo);
}

/* article star ratings — one row per (slug, lang, visitor ip);
   called by api/ratings.php and safe to call from anywhere */
function arno_ensure_ratings(PDO $pdo) {
    if (arno_driver() === 'sqlite') {
        $has = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='arno_article_ratings'")->fetch();
        if ($has) return;
        $pdo->exec("CREATE TABLE IF NOT EXISTS arno_article_ratings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL,
            lang TEXT NOT NULL DEFAULT 'fa',
            stars INTEGER NOT NULL,
            ip TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )");
        $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_rating ON arno_article_ratings (slug, lang, ip)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_rating_slug ON arno_article_ratings (slug, lang)');
        return;
    }
    $has = $pdo->query("SHOW TABLES LIKE 'arno_article_ratings'")->fetch();
    if ($has) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS arno_article_ratings (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(190) NOT NULL,
        lang ENUM('fa','en') NOT NULL DEFAULT 'fa',
        stars TINYINT UNSIGNED NOT NULL,
        ip VARCHAR(45) DEFAULT '',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_rating (slug, lang, ip),
        KEY idx_rating_slug (slug, lang)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

/* now() in DB-compatible format */
function arno_now() {
    if (arno_driver() === 'sqlite') return gmdate('Y-m-d H:i:s');
    return date('Y-m-d H:i:s');
}

/* rate limit: count rows in last N minutes (works for every table) */
function arno_rate_count($table, $minutes) {
    $pdo = arno_db();
    if (arno_driver() === 'sqlite') {
        $sql = "SELECT COUNT(*) c FROM {$table} WHERE ip = ? AND created_at > datetime('now', ?)";
        $st = $pdo->prepare($sql);
        $st->execute(array(arno_ip(), '-' . (int)$minutes . ' minutes'));
    } else {
        $sql = "SELECT COUNT(*) c FROM {$table} WHERE ip = ? AND created_at > (NOW() - INTERVAL ? MINUTE)";
        $st = $pdo->prepare($sql);
        $st->execute(array(arno_ip(), (int)$minutes));
    }
    $r = $st->fetch();
    return $r ? (int)$r['c'] : 0;
}
