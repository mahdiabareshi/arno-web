<?php
/* ============================================================
   ARNO Backend — Bootstrap (single include for all API files)
   Usage: define('ARNO_BACKEND', 1); require __DIR__.'/../lib/bootstrap.php';
   ============================================================ */

if (!defined('ARNO_BACKEND')) { http_response_code(403); exit('Forbidden'); }

require_once __DIR__ . '/../config.php';   /* $CFG */
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/sanitize.php';

arno_http_headers();
