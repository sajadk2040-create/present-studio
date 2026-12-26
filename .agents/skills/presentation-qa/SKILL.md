---
name: presentation-qa
description: "برای بازبینی rendered scenes، frames، video، image و subtitles در Present Studio؛ clipping، overlap، font، RTL، opacity و export استفاده کن."
license: MIT
source: https://github.com/hiamberhuang/presentation-agent-skills/tree/9e868af4104d1c07828701d4c36486bfa3ff75d7/skills/presentation-qa
---

# Presentation QA — Present Studio

این فایل راهنمای محلی و اقتباس‌شده از `presentation-qa` است. هدف، بازبینی خروجی رندرشده است، نه فقط بررسی source code. هیچ اسکریپت بالادستی اجرا نمی‌شود.

## Scope first

قبل از تغییر، فرمت خروجی، تعداد صحنه‌ها، ابعاد، فونت‌ها، دارایی‌ها، انیمیشن‌ها و اینکه فقط گزارش می‌خواهید یا رفع هم مجاز است را مشخص کن. درخواست بازبینی به‌تنهایی اجازه‌ی rewrite، انتشار یا تغییر پروژه نمی‌دهد.

## Workflow

1. **Inventory:** صحنه‌ها، ابعاد و aspect ratioها، فونت‌ها، تصاویر/ویدیوها، زیرنویس و خروجی‌های مورد انتظار را فهرست کن. نسخه‌ی اصلی را حفظ کن.
2. **Render and inspect:** هر صحنه را در اندازه‌ی native و در صورت امکان contact sheet بررسی کن. مقایسه‌ی قبل/بعد باید در شرایط یکسان باشد.
3. **Audit:** purpose و storyline؛ evidence و اعداد؛ hierarchy؛ clipping، overlap و off-canvas؛ wrapping و typography؛ contrast و crop؛ RTL/bidi؛ opacity؛ assets؛ narration/subtitle sync و خطای export.
4. **Separate findings from fixes:** برای هر مورد محل، severity، مشکل قابل مشاهده، دلیل اهمیت و evidence بده. automated overlap فقط candidate است و باید visually تایید شود.
5. **Regression:** بعد از رفع مجاز، همان خروجی و صحنه‌های مجاور را دوباره بررسی کن. `npm run check` و تست‌های مرتبط مانند `card:check` و `scene-director:check` را فقط وقتی واقعا اجرا شده‌اند گزارش کن.

## Project browser harness

برای regression کارت‌های reusable و رندر native، `npm run browser:check` را با `BASE_URL` و `CHROMIUM_EXECUTABLE_PATH` اجرا کن؛ دستور کامل و مسیر artifacts در README است. این آزمون اختیاری و خارج از CI آفلاین است. screenshots/frames و `report.json` را بازبینی کن و خطاهای محلی را از محدودیت شبکه‌ی دارایی‌های خارجی جدا گزارش بده.

## Severity and delivery

- **P0:** خروجی خراب/گمشده، محتوای غیرقابل خواندن، export شکسته یا اطلاعات حساس/ادعای نادرست.
- **P1:** storyline، chart logic، asset یا layout major failure.
- **P2:** overlap، clipping، contrast، wrapping یا inconsistency قابل مشاهده.
- **P3:** polish که فهم را مختل نمی‌کند.

گزارش را با `READY`، `READY WITH MINOR FIXES` یا `NOT READY` شروع کن و محدودیت‌های بازبینی را صراحتاً بنویس.

## Project invariants

منبع/alias کارت‌های reusable و overrideهای rectangle/font هر instance را حفظ کن. تغییر در QA نباید به‌صورت پنهان geometry، opacity یا زمان‌بندی را عوض کند.
