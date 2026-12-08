# داده‌ی مرز استان‌های ایران

فایل `iran-provinces.json` نسخه‌ی سبک‌شده (ساده‌سازی هندسی) از مرزهای سطح یک ایران است.

- **منبع:** Natural Earth — `ne_10m_admin_1_states_provinces` (مقیاس ۱:۱۰ میلیون)
- **مجوز:** مالکیت عمومی (Public Domain) — <https://www.naturalearthdata.com/about/terms-of-use/>
- **ساخت:** `npm run map:build` (اسکریپت `scripts/build-map.mjs`)

ویژگی‌های هر عارضه:

| کلید | توضیح |
| --- | --- |
| `id` | شناسه‌ی استان در Natural Earth (`adm1_code`) |
| `name` | نام فارسی استان |
| `cx`, `cy` | مرکز تقریبی استان (طول/عرض جغرافیایی) |

هندسه به‌صورت `MultiPolygon` در WGS84 ذخیره شده و جزیره‌های کوچک حذف شده‌اند.
برای بازسازی از داده‌ی کامل، مسیر فایل Natural Earth را در متغیر `NE_GEOJSON` بدهید.
