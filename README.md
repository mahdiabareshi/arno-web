# وب‌سایت گروه مهندسین آرنو — ARNO Website (v4.9)

سایت دوزبانه (فارسی / English) گروه مهندسین آرنو — معماری، اجرا، توسعه و آموزش.
استاتیک و بدون بک‌اند؛ انیمیشن‌ها با GSAP + ScrollTrigger + Lenis.

## اجرا / تست
- **نسخه آنلاین:** `https://mahdiabareshi.github.io/arno-web/`
- یا فایل `index.html` را مستقیم در مرورگر باز کنید (ریدایرکت خودکار بر اساس زبان مرورگر).

## ساختار
```
index.html          ← انتخاب خودکار زبان
fa/  en/            ← ۴۱ صفحه در هر زبان (کل سایت ۸۳ فایل HTML)
assets/css/site.css + admin.css
assets/js/site.js   + admin.js
assets/js/vendor/   ← gsap, ScrollTrigger, lenis
```

## پنل مدیریت
- **ورود مخفی:** ۴ ضربه‌ی سریع و پشت‌سرهم روی لوگوی ARNO در بالای سایت → صفحه‌ی کد → کد پیش‌فرض: **۱۲۳۴**
- بخش‌ها: داشبورد، محتوای سایت، مدیریت ۸۲ صفحه، مقالات، پروژه‌ها، پیام‌های فرم تماس، ظاهر و تم، تنظیمات
- **ساخت مقاله / پروژه جدید:** فرم کامل مطابق ساختار واقعی صفحات + منوی سئو (عنوان/توضیح متا، کلمات کلیدی و هشتگ‌ها، تصویر OG، slug، زبان) + پیش‌نمایش زنده + دانلود فایل HTML آماده‌ی انتشار + ذخیره پیش‌نویس
- **ناوبری موبایل:** نوار شناور پایین صفحه (خدمات، درباره آرنو، خانه، پروژه‌ها، مقالات) + منوی کشویی خدمات؛ منوی همبرگری فقط آکادمی، تماس، مشارکت و توسعه را نگه می‌دارد
- تغییرات پنل در `localStorage` مرورگر ذخیره می‌شود.

## نسخه‌ها
v4.9 — بهبودهای موبایل (منوی همبرگری جدید با تم سایت، پدینگ صفحه، رفع باکس مقالات، پرفورمنس عکس‌ها، لودینگ سریع‌تر) و پاک‌سازی متن‌های نسخه نمایشی
v4.8 — پنل ادمین (ساخت مقاله/پروژه با سئو)، نوار ناوبری موبایل، رفع اسکرول پنل (Lenis)
v4.7 — پنل ادمین (۴ ضربه روی لوگو)، بهبود alt تصاویر
v4.4–v4.6 — اصلاحات آکادمی، مقالات، تماس، منوی فارسی

## v5.0 — PHP Backend (`/backend`)
Pure-PHP backend for cPanel shared hosting (no Composer, no packages): contact-form
inbox, PIN auth with HMAC tokens, articles/projects published to MySQL and served
live via `backend/view.php`, image uploads, admin-settings sync, dashboard stats,
rate limiting and HTML sanitization. Frontend auto-detects the backend and falls
back to the previous offline behavior when unreachable. Setup: `backend/README-FA.md`.
