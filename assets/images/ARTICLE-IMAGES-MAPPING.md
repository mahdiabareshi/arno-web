# ARNO — Article Images Mapping (v4.14)

هر ۲۰ مقاله دقیقاً یک تصویر اختصاصی دارد. همان فایل، هم روی کارت مقاله
(فهرست مقالات + ردیف‌های صفحه اصلی) و هم داخل صفحه جزئیات همان مقاله
(hero + تصویر اصلی) استفاده می‌شود — چون هر دو به یک Asset مشترک اشاره می‌کنند.

- ابعاد استاندارد تصاویر مقالات: **406 × 240 px** (نسبت ~16:9.4، `object-fit: cover`)
- مسیر Asset: `assets/images/article-NN.webp`
- mapping بر اساس **موضوع واقعی مقاله** انجام شده است، نه صرفاً شماره فایل.

| Slot (filename) | Source image | Article (slug) | موضوع |
|---|---|---|---|
| article-01.webp | 01-article.webp | article-buildability.html | ساخت‌پذیری |
| article-02.webp | 02-article.webp | article-site-feasibility.html | امکان‌سنجی زمین |
| article-03.webp | 03-article.webp | article-partnership-due-diligence.html | مشارکت در ساخت |
| article-04.webp | 11-article.webp | article-management-contract.html | مدیریت پیمان |
| article-05.webp | 05-article.webp | article-site-qc.html | کنترل کیفیت کارگاه |
| article-06.webp | 18-article.webp | article-rebar-control.html | کنترل میلگرد |
| article-07.webp | 07-article.webp | article-concrete-readiness.html | آمادگی بتن‌ریزی |
| article-08.webp | 08-article.webp | article-roof-control.html | کنترل اجرای سقف |
| article-09.webp | 09-article.webp | article-mep-coordination.html | هماهنگی تأسیسات |
| article-10.webp | 10-article.webp | article-renovation-before-demolition.html | بازسازی پیش از تخریب |
| article-11.webp | 17-article.webp | article-facade-buildability.html | طراحی نما |
| article-12.webp | 12-article.webp | article-plan-efficiency.html | کارایی پلان |
| article-13.webp | 13-article.webp | article-bms-value.html | هوشمندسازی BMS |
| article-14.webp | 14-article.webp | article-survey-control.html | نقشه‌برداری |
| article-15.webp | 15-article.webp | article-permit-path.html | مجوزها |
| article-16.webp | 16-article.webp | article-lean-lookahead.html | Lean Construction |
| article-17.webp | 19-article.webp | article-handover.html | تحویل پروژه |
| article-18.webp | 04-article.webp | article-award-ready.html | فرهنگ طراحی |
| article-19.webp | 06-article.webp | article-supervision-role.html | نظارت پروژه |
| article-20.webp | 20-article.webp | article-delivery-model.html | مدل اجرای پروژه |

نکات نگهداری:
- جایگزینی تصویر یک مقاله = فقط جایگزین کردن فایل Asset با همین نام؛ هیچ تغییری در HTML لازم نیست.
- کارت‌ها و صفحه جزئیات هر دو از `assets/images/article-NN.webp` استفاده می‌کنند؛ تفکیک تصویر کارت و جزئیات وجود ندارد.
- اگر نسخه باکیفیت‌تر (ابعاد بزرگ‌تر، مثلاً 1200px+) از همین تصاویر تهیه شد، کافی است فایل هم‌نام جایگزین شود.
