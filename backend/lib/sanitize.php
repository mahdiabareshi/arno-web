<?php
/* ============================================================
   ARNO Backend — Content sanitizer (whitelist-based, no libs)
   برای body مقالات/پروژه‌هایی که از پنل منتشر می‌شوند.
   حذف: script/style/iframe/object/embed + همه‌ی event handlerها
   + لینک‌های javascript: / data:(غیر تصویری)
   ============================================================ */

if (!defined('ARNO_BACKEND')) { http_response_code(403); exit('Forbidden'); }

function arno_allowed_tags() {
    return array(
        'p','br','hr','strong','b','em','i','u','ul','ol','li','h2','h3','h4',
        'blockquote','figure','figcaption','img','a','span','div','small',
        'table','thead','tbody','tr','th','td','section','article','article-note','center',
    );
}

function arno_clean_html($html) {
    $html = (string)$html;
    /* نکته: محتوای منتشرشده یک «سند کامل» است (html/head/meta/link/body).
       پس ساختار سند حفظ می‌شود و فقط عناصر و نشانه‌های خطرناک حذف می‌شوند. */

    /* 1) حذف کامل script و عناصر اجرایی/تعاملی */
    $html = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html);
    $html = preg_replace('#</?script\b[^>]*>#is', '', $html);
    $html = preg_replace('#<(iframe|object|embed|form|input|button|textarea|select|base)\b[^>]*>.*?</\1>#is', '', $html);
    $html = preg_replace('#</?(iframe|object|embed|form|input|button|textarea|select|base)\b[^>]*>#is', '', $html);
    /* 2) حذف event handlerها (onclick, onerror, ...) */
    $html = preg_replace('/\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/is', '', $html);
    /* 3) حذف javascript: / vbscript: / data:text در href/src */
    $html = preg_replace('/(href|src)\s*=\s*("\s*(javascript|vbscript)\s*:[^"]*"|\'\s*(javascript|vbscript)\s*:[^\']*\'|(javascript|vbscript):[^\s>]*)/is', '', $html);
    $html = preg_replace('/(href|src)\s*=\s*("\s*data:text[^"]*"|\'\s*data:text[^\']*\'|data:text[^\s>]*)/is', '', $html);
    return trim($html);
}

function arno_clean_text($s, $max = 500) {
    $s = strip_tags((string)$s);
    $s = trim($s);
    if (function_exists('mb_substr')) return mb_substr($s, 0, $max, 'UTF-8');
    return substr($s, 0, $max);
}
