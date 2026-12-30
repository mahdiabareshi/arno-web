-- ============================================================
-- ARNO Website v5.0 — MySQL Schema (phpMyAdmin import)
-- ------------------------------------------------------------
-- نحوه‌ی import:
--   ۱) در cPanel وارد phpMyAdmin شوید
--   ۲) از ستون چپ، دیتابیسی که ساخته‌اید را انتخاب کنید
--   ۳) تب Import → این فایل را انتخاب → Go
-- نکته: اگر backend/config.php دارای auto_install=true باشد، جداول
-- به‌صورت خودکار هم ساخته می‌شوند؛ import این فایل اجباری نیست اما
-- مطمئن‌ترین راه است.
-- ============================================================

CREATE TABLE IF NOT EXISTS arno_content (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS arno_messages (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS arno_settings (
  skey VARCHAR(80) NOT NULL PRIMARY KEY,
  svalue LONGTEXT,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS arno_media (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  file VARCHAR(190) NOT NULL,
  orig VARCHAR(190) DEFAULT '',
  mime VARCHAR(60) DEFAULT '',
  size INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- v4.26: امتیاز ستاره‌ای مقاله‌ها — یک رأی برای هر بازدیدکننده به‌ازای هر مقاله
CREATE TABLE IF NOT EXISTS arno_article_ratings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL,
  lang ENUM('fa','en') NOT NULL DEFAULT 'fa',
  stars TINYINT UNSIGNED NOT NULL,
  ip VARCHAR(45) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rating (slug, lang, ip),
  KEY idx_rating_slug (slug, lang)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
