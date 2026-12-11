# ARNO — Article Images Mapping (v4.17)

هر ۲۰ مقاله دقیقاً یک تصویر اختصاصی دارد. همان فایل، هم روی کارت مقاله
(فهرست مقالات) و هم داخل صفحه جزئیات همان مقاله (hero + تصویر اصلی) استفاده می‌شود.

- ابعاد استاندارد تصاویر مقالات: **406 × 240 px** (نسبت ~16:9.4، `object-fit: cover`)
- مسیر Asset: `assets/images/article-NN.webp`
- mapping بر اساس **موضوع واقعی مقاله** انجام شده است، نه صرفاً شماره فایل.

## تغییر v4.17 — تصاویر از نظر بصری کاملاً متمایز

در نسخه‌های قبلی اگرچه ۲۰ فایل از نظر بایت یکتا بودند، اما ۱۵ تصویر از یک
کیت منبع مشترک («کلاه ایمنی + میز نقشه + کارگاه در غروب») با تغییرات جزئی
بودند و در نگاه بازدیدکننده «۳-۴ عکس تکراری» دیده می‌شدند — نقض قوانین
prompt.txt مشتری (قانون ۸ و نکته مهم: تصاویر نباید تکراری باشند و باید با
موضوع مقاله مرتبط باشند).

در v4.17 تعداد **۱۷ تصویر** با صحنه‌های کاملاً متمایز و متناسب با موضوع هر
مقاله بازتولید شد (استایل مشترک طبق prompt.txt: عکاسی معماری سینمایی،
فوتورئال، تیره/ذغالی با نور طلایی گرم، بدون متن و واترمارک). **۳ تصویر** که
از قبل متمایز و منطبق بر موضوع بودند حفظ شدند: slot 11 (نمای سبز)،
slot 18 (ویلا)، slot 19 (ناظر کارگاه).

| Slot (filename) | Source (v4.17) | Article (slug) | موضوع | صحنه تصویر |
|---|---|---|---|---|
| article-01.webp | generated-v4.17 | article-buildability.html | ساخت‌پذیری | ماکت سفید + نقشه‌های فنی روی میز با چراغ طلایی |
| article-02.webp | generated-v4.17 | article-site-feasibility.html | امکان‌سنجی زمین | نمای هوایی زمین خالی با گمانه‌ها در غروب |
| article-03.webp | generated-v4.17 | article-partnership-due-diligence.html | مشارکت در ساخت | دست‌دادن دو طرف پشت میز با ماکت (سایلنت) |
| article-04.webp | generated-v4.17 | article-management-contract.html | مدیریت پیمان | میز شیشه‌ای با پوشه‌ها رو به کارگاه شبانه |
| article-05.webp | generated-v4.17 | article-site-qc.html | کنترل کیفیت کارگاه | چک‌لیست + چراغ‌قوه بازرسی سطح بتنی |
| article-06.webp | generated-v4.17 | article-rebar-control.html | کنترل میلگرد | کلوزآپ میلگرد و بست‌ها |
| article-07.webp | generated-v4.17 | article-concrete-readiness.html | آمادگی بتن‌ریزی | بوست پمپ بتن روی قالب‌بندی آماده |
| article-08.webp | generated-v4.17 | article-roof-control.html | کنترل اجرای سقف | زیر سقف با شمع‌ها و عبور تأسیسات |
| article-09.webp | generated-v4.17 | article-mep-coordination.html | هماهنگی تأسیسات | سقف کوبیده با داکت/لوله/سینی کابل |
| article-10.webp | generated-v4.17 | article-renovation-before-demolition.html | بازسازی پیش از تخریب | فضای قدیمی قبل از تخریب با نور غبارآلود |
| article-11.webp | kept (17-article.webp) | article-facade-buildability.html | طراحی نما | نمای سبز ساختمان |
| article-12.webp | generated-v4.17 | article-plan-efficiency.html | کارایی پلان | نقشه پلان + دست معمار (نمای بالا) |
| article-13.webp | generated-v4.17 | article-bms-value.html | هوشمندسازی BMS | اتاق کنترل با نمایشگرهای کهربایی |
| article-14.webp | generated-v4.17 | article-survey-control.html | نقشه‌برداری | استیشن کلی نقشه‌برداری در غروب |
| article-15.webp | generated-v4.17 | article-permit-path.html | مجوزها | پوشه‌های مصوب + ماکت روی میز مرمر |
| article-16.webp | generated-v4.17 | article-lean-lookahead.html | Lean Construction | تابلو برنامه‌ریزی هفتگی با کارت‌های رنگی |
| article-17.webp | generated-v4.17 | article-handover.html | تحویل پروژه | کلید برنجی + سند تحویل + ماکت خانه |
| article-18.webp | kept (04-article.webp) | article-award-ready.html | فرهنگ طراحی | ویلا در گرگ‌ومیش طلایی |
| article-19.webp | kept (06-article.webp) | article-supervision-role.html | نظارت پروژه | ناظر با لپ‌تاپ در کارگاه |
| article-20.webp | generated-v4.17 | article-delivery-model.html | مدل اجرای پروژه | سه ماکت کالبدی روی میز مشکی |

## Cache-busting (v4.17)

- همه ارجاع‌های `article-NN.webp` در HTML (fa/en، ۴۳ فایل، ۱۶۱ ارجاع) و
  `site.js` / `admin.js` با پارامتر نسخه `?v=417` آدرس‌دهی شده‌اند تا
  کش مرورگر/CDN هرگز نسخه قدیمی را نشان ندهد.
- **بعد از هر جایگزینی فایل تصویر با همین نام، مقدار `?v=417` را به
  `?v=418` و… bump کنید** (یک find-and-replace ساده در fa/ و en/ و
  `assets/js/site.js` و `assets/js/admin.js`).
- نسخه‌های قبلی Assetها در گیت (تاریخچه v4.14–v4.16) نگهداری می‌شود.

نکات نگهداری:
- جایگزینی تصویر یک مقاله = فقط جایگزین کردن فایل Asset با همین نام + bump پارامتر نسخه.
- کارت‌ها و صفحه جزئیات هر دو از `assets/images/article-NN.webp` استفاده می‌کنند؛ تفکیک تصویر کارت و جزئیات وجود ندارد.
- ابعاد دقیق ۴۰۶×۲۴۰ حفظ شود؛ کشیده یا distort نشود.
