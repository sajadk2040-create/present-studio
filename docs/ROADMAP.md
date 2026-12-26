# نقشه راه مهارت‌های عامل — Present Studio

> **وضعیت:** جست‌وجو، بررسی تناسب، ثبت محلی و آزمون‌های Persian/RTL و مرورگر انجام شد — ۲۰۲۶-۱۲-۲۵
>
> **مقصد:** این سند در مخزن؛ طبق انتخاب کاربر، پروژه یا سند جدیدی در Linear ساخته نشده است.
>
> **دامنه:** React + TypeScript + Vite، رابط فارسی/RTL، canvas renderer و خروجی ویدیو، PNG و SRT.

## ۱. معیار سنجش تناسب

یک مهارت فقط وقتی برای این پروژه مناسب است که:

1. با Persian/RTL، فونت و خروجی‌های فعلی پروژه هم‌پوشانی داشته باشد.
2. به dependency یا runtime تازه‌ای تحمیل نکند؛ یا تغییر آن جداگانه و با مجوز بررسی شود.
3. با `npm run check` و تست‌های موجود سازگار باشد و نتیجه‌ی تست اجرا‌نشده را ادعا نکند.
4. license و attribution آن مشخص باشد و اسکریپت بالادستی بدون بازبینی اجرا نشود.
5. به رفتار موجود کارت‌های reusable، source/alias و overrideهای rectangle/font هر instance آسیبی نزند.

روش بررسی: جست‌وجوی GitHub، خواندن metadata، `SKILL.md`، references مرتبط و license نامزدها. محتوای خارجی فقط منبع اطلاعاتی بود؛ هیچ دستور یا اسکریپت خارجی اجرا نشده است.

## ۲. نتیجه‌ی جست‌وجو و بازبینی نامزدها

| منبع در GitHub | نوع و مجوز | نتیجه برای Present Studio |
| --- | --- | --- |
| `anthropics/skills` → `frontend-design` | Skill، Apache-2.0 | **اقتباس و ثبت:** طراحی intentional، تایپوگرافی، motion و accessibility. |
| `anthropics/skills` → `webapp-testing` | Skill، Apache-2.0 | **نصب نشد:** الگوی Python Playwright و `localhost` با وابستگی‌ها/محیط پیش‌نمایش این مخزن سازگار نیست؛ اصول تست بصری نگه داشته شد. |
| `hiamberhuang/presentation-agent-skills` → `presentation-qa` | Skill، MIT | **اقتباس و ثبت:** بازبینی rendered artifact، severity، regression و report. |
| همان مخزن → `slide-visual-director` | Skill، MIT | **فقط مرجع:** برای artwork مفید است، اما فعلاً برای core editor/video لازم نیست. |
| `prodigeproject/pradaslides` | Skill، MIT | **نصب نشد:** مسیر پیش‌فرض PPTX + HTML و اسکریپت‌های Python با خروجی اصلی ویدیو/تصویر هم‌پوشانی کامل ندارد. |
| `cosen1024/awesome-presentation-skills` | Catalog، CC0-1.0 | **فقط catalog:** خود skill نیست؛ برای discovery استفاده شد. |
| `siawash1991/persian-agent-skills` → `persian-unslop` | Skill، MIT | **اقتباس و ثبت با نام `persian-copy`:** ویرایش فارسی با حفظ facts، citation، code و RTL. |
| `aleep1990/awesome-short-drama-skills-fa` | Skills، CC0 طبق `LICENSE.md` | **نصب نشد:** تمرکز بر درام کوتاه/retention و پلتفرم‌های اجتماعی، نه گزارش و ارائه‌ی آموزشی. |
| `sina09185790374-design/agent-skills-fa` | Skills، MIT | **نصب نشد:** بیشتر caption، shop audit و فروش؛ خارج از دامنه‌ی هسته‌ی پروژه. |
| `MrAshki/agentic-botcamp-checklist-skill` | Skill، license مخزن مشخص نیست | **نصب نشد:** علاوه بر فاصله از دامنه، `NOTICE.md` محدودیت حقوق محتوای دوره را یادآوری می‌کند. |

جست‌وجوهای جداگانه برای Persian/Farsi و RTL presentation skill نتیجه‌ی مستقیمی نداد. مهارت‌های فارسی پیدا‌شده برای ویرایش متن، caption یا درام کوتاه بودند؛ بنابراین برای این پروژه نیاز به اقتباس محلی و تست وجود دارد، نه نصب کورکورانه.

## ۳. مهارت‌های ثبت‌شده در roadmap

| نام محلی | مسیر | منبع و نسخه‌ی بررسی‌شده | کاربرد |
| --- | --- | --- | --- |
| `frontend-design` | `.agents/skills/frontend-design/` | `anthropics/skills` @ `719bc4d770751e89b8937629f83a2f87bcdef070` | طراحی و accessibility رابط |
| `presentation-qa` | `.agents/skills/presentation-qa/` | `hiamberhuang/presentation-agent-skills` @ `9e868af4104d1c07828701d4c36486bfa3ff75d7` | QA رندر و regression خروجی |
| `persian-copy` | `.agents/skills/persian-copy/` | `siawash1991/persian-agent-skills` @ `d287521d9d80ae874c878e8273a0e72790db0d4e` | ویرایش ایمن فارسی/RTL |

هر پوشه `SKILL.md`، `SOURCE.md` و `LICENSE` دارد. این‌ها نسخه‌های اقتباس‌شده و project-specific هستند؛ اسکریپت‌های بالادستی همراه آن‌ها نیست. بارگذاری خودکار در هر agent به پشتیبانی آن agent از `.agents/skills/` بستگی دارد؛ در این جلسه اصول آن‌ها به‌عنوان راهنمای کاری اعمال شد.

### نمونه‌ی درخواست

- «با `frontend-design` رابط را از نظر RTL و accessibility بازبینی کن.»
- «با `presentation-qa` خروجی رندر را بررسی کن و فعلاً فقط گزارش بده.»
- «با `persian-copy` متن نریشن را طبیعی کن؛ اعداد، کد و منابع را حفظ کن.»

## ۴. توصیه‌های بازبینی

### اولویت اجرا

1. **`presentation-qa` را برای هر تغییر رندر/خروجی مبنا قرار بده:** ابتدا render و inspect، سپس fix، سپس regression در شرایط یکسان.
2. **`persian-copy` را برای narration، subtitle و UI copy به کار ببر:** protected tokens و RTL markup حتماً diff شوند.
3. **`frontend-design` را فقط برای redesign یا درخواست طراحی استفاده کن:** از تغییر ناخواسته‌ی تم و geometry پرهیز کن.

### موارد پرهیز

- `pradaslides` و اسکریپت‌های آن را بدون نیاز واقعی به PPTX و بررسی dependency نصب نکن.
- `webapp-testing` را به‌صورت verbatim کپی نکن؛ اگر آزمون مرورگر استاندارد لازم شد، نسخه‌ی Node/Playwright با dependency explicit و URL مناسب preview بساز.
- هیچ مهارت را بدون بررسی مجدد commit، license و فایل‌های اجرایی به‌روزرسانی خودکار نکن.
- automated overlap/contrast فقط علامت هشدار است؛ نتیجه را با rendered frame تایید کن.

## ۵. نقشه راه اجرا

| وضعیت | مرحله | معیار خروج |
| --- | --- | --- |
| انجام‌شده | تحقیق GitHub، بررسی تناسب/مجوز و ثبت سه مهارت محلی | این سند + سه پوشه در `.agents/skills/` |
| انجام‌شده | افزودن تست Persian copy و RTL در narration/subtitle | `npm run persian:check` با ۷/۷ بررسی و protected tokens، SRT/VTT و `dir`/`lang` |
| انجام‌شده | استانداردکردن بازبینی بصری خروجی با harness مرورگر | `npm run browser:check` با screenshots/frames native، alias/override و گزارش console errors |
| بعدی | بازبینی دوره‌ای منابع و licenseها | commit جدید، تغییرات و مجوز قبل از ارتقا ثبت شود |

## ۶. invariants و کنترل رگرسیون

در همه‌ی مراحل، رفتار source/alias کارت‌های reusable و overrideهای rectangle/font هر instance حفظ می‌شود. geometry، opacity و زمان‌بندی فقط با درخواست صریح تغییر می‌کند.

برای تغییرات کد، نتایج واقعی را گزارش کن: `npm run typecheck`، `npm run card:check` (در صورت مربوط بودن)، `npm run check` و `npm run build`. اگر browser check اجرا نشده است، آن را در گزارش جدا کن. دستور و محیط اجرای harness در README آمده است؛ browser check بخشی از CI آفلاین نیست.

### نتیجه‌ی کنترل این ثبت — ۲۰۲۶-۱۲-۲۵

- فرمت `name`/`description`/`license`/`source`، وجود `SOURCE.md` و `LICENSE` و ثبت در roadmap/README: **OK**.
- `npm run check`: **exit 0**؛ شامل `card:check` با نتیجه **97/97** و `persian:check` با نتیجه **7/7**.
- `npm run build`: **exit 0**. هشدارهای chunk size و `eval` در dependency دیده شد، اما خطای build نبود.
- `npm run browser:check`: **exit 0** با **34 بررسی**؛ screenshots و هفت فریم native در `proof/browser-qa/` ثبت شد. aliasها pixel-identical، overrideهای instance-local و opacity بازبینی شدند و خطای محلی console/page/request صفر بود. خطای دانلود مدل TTS از `huggingface.co` به‌عنوان محدودیت شبکه جدا در `report.json` ثبت شده است.

## ۷. منابع

- [Anthropic skills — frontend-design](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design)
- [Anthropic skills — webapp-testing](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070/skills/webapp-testing)
- [Presentation QA](https://github.com/hiamberhuang/presentation-agent-skills/tree/9e868af4104d1c07828701d4c36486bfa3ff75d7/skills/presentation-qa)
- [Persian unslop](https://github.com/siawash1991/persian-agent-skills/tree/d287521d9d80ae874c878e8273a0e72790db0d4e/skills/persian-unslop)
- [PradaSlides review](https://github.com/prodigeproject/pradaslides)
- [Presentation skills catalog](https://github.com/cosen1024/awesome-presentation-skills)
