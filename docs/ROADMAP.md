# نقشه راه Present Studio

## نقشه راه اجرایی Design Surface — بازبینی منسجم

> این بخش وضعیت واقعی کد، Linear و PR را ثبت می‌کند. بخش «نقشه راه مهارت‌های عامل» در ادامهٔ همین سند، سابقهٔ بررسی مهارت‌ها و مجوزها را حفظ می‌کند.

### ۱. مبنا و تصمیم‌های جاری

- مبنا: تاریخچهٔ مخزن از PR #1 تا PR #9، سند `PRODUCT_SPEC`، README، پروژهٔ Linear `Design Surface — نقشه راه طراحی` و issueهای SAJ-5/SAJ-6/SAJ-7.
- هدف کاربر: یک Design Surface یکپارچه برای صحنه و کارت؛ جابه‌جایی، تغییر اندازه، چرخش، تراز و توزیع، ویرایش inline متن، undo/redo و کار بدون بازکردن اجباری menu یا inspector.
- پایداری چیدمان: باز شدن editor/inspector و تغییر نسبت تصویر نباید stage، canvas، grid یا scroll را جابه‌جا کند؛ معیار مشخص `1440×1000` است.
- مدل و خروجی: تغییر مستقیم باید روی همان مدل ذخیره‌شده و خروجی اثر کند؛ source/alias و overrideهای reusable card حفظ شوند.
- تصمیم کاری پیشنهادشده توسط عامل برای ادامه: چندانتخابی کارت فقط روی **block** باشد و با `Shift+click` افزوده/حذف شود؛ align/distribute از مقادیر نمونهٔ همان playhead استفاده کند و همهٔ تغییرات در یک transaction تاریخچه ثبت شود. این تصمیم و نتایج اعتبارسنجی فاز ۲ با انتخاب صریح کاربر در این جلسه پذیرفته شد.
- هندسهٔ پیاده‌شده: hit-testing چرخانده در مختصات model باقی می‌ماند؛ تبدیل مختصات صحنه فقط برای boxهای قابل‌دیدن اعمال می‌شود و چرخش هنگام بازکردن inline editor دقیقاً یک‌بار معکوس می‌شود. pointer-up/pointer-leave و suppressionِ click پس از handle drag نیز در probe واقعی بررسی شد.
- محدودیت موجود: تبدیل خودکار `mp4` به کد انجام نمی‌شود؛ inspector به‌صورت overlay باقی می‌ماند تا stage تغییر اندازه ندهد.

### ۲. وضعیت فازها

| فاز | issue | وضعیت فعلی | معیار خروج |
| --- | --- | --- | --- |
| ۱ — پایه و چیدمان | SAJ-6 | **Done در Linear؛ کد و آزمون‌های قبلی سبز، اما PR #9 هنوز باز است** | layout مستقل، resize پنل با min/max/reset/persistence، DirectEditController و عدم پرش stage |
| ۲ — طراحی مستقیم و inline | SAJ-5 | **Done / پذیرش صریح کاربر؛ منتشرشده در PR #9** | انتخاب، move/resize/rotate، گروه و تراز/توزیع برای صحنه و کارت، inline متن، undo/redo، نسبت‌های افقی/عمودی/مربع و persistence |
| ۳ — جدول مستقیم روی بوم | SAJ-7 | **In Progress / پیاده‌سازی و targeted validation انجام شد؛ منتظر پذیرش نهایی کاربر** | ویرایش content و عنوان ستون، افزودن/حذف row/column، Tab/Shift+Tab، Enter/Esc، paste، undo/redo و یکسان‌شدن scene/card/export |

### ۳. کارهای انجام‌شده و ثبت‌شده

- PR #1 تا #8: زیرساخت CI و guardها، منتشرکردن خطای fa-tts، Card Builder و motion editor، propagation تم و migration رنگ، دستگیره‌های شکل/گوشه، و تثبیت floating settings.
- PR #9: تثبیت layout و اضافهٔ `WorkspaceLayout`، `useWorkspaceLayout` و `DirectEditController` با commitهای `de53538` و `1c83064`.
- فاز ۱: resize پنل با drag/reset/persistence و command shared برای move/resize/rotate/corner/edit-text؛ گزارش قبلی Browser QA `80/80` و check/build سبز بوده است.
- فاز ۲ — پیاده‌سازی و ثبت در PR #9: `useProjectHistory` با transaction و حد ۸۰ entry، مدل `itemRotation`، مقیاس/چرخش spatial، دستگیرهٔ rotate، حرکت کیبورد، کنترل‌های history/aspect، multi-selection و align/distribute روی sampled card blocks.
- پذیرش فاز ۲ با انتخاب صریح کاربر ثبت شد؛ SAJ-5 به `Done` و SAJ-7 به `In Progress` در Linear منتقل شد. PR #9 همچنان باز است.
- هندسه و interact: rotated hit-testing و selection overlay، inverse drag basis برای spatial، suppressionِ click پس از resize/rotate و حذف handles از item قفل در probeها بررسی شد.
- اعتبارسنجی نهایی: `npm run check` exit 0 و `card:check` نتیجهٔ `110/110`؛ Browser QA `80/80` در `/tmp/browser-qa-phase2-final/report.json`؛ `npm run build` exit 0؛ CI مربوط به PR #9 نیز `pass` شد.
- probeهای واقعی Chromium: card multi-select/group/inline/history/aspect/reload؛ spatial rotated hit/drag/lock/history/reload؛ scene inline/resize/rotate/history/reload. این نتایج acceptance کاربر را جایگزین نمی‌کند.
- regression pointer-leave برای resize/rotate دستگیره: drag با خروج از stage هنوز یک undo entry می‌سازد؛ `/tmp/scene-resize-leave-probe.mjs` و `/tmp/scene-rotate-leave-probe.mjs` سبز هستند.
- فاز ۳ — جدول مستقیم روی بوم: `CanvasTableEditor` برای scene و reusable card، عملیات مشترک `tableEditing`، ویرایش سرستون/خانه، افزودن و حذف row/column، Tab/Shift+Tab، Enter/Esc، paste، undo/redo و persistence. `TableData` و `CardTableData` جدا می‌مانند و row/cell IDs کارت حفظ می‌شوند؛ ویرایش instance منبع reusable را تغییر نمی‌دهد.
- اعتبارسنجی فاز ۳: `npm run table:check`، `npm run check` و `npm run build` سبز؛ probeهای واقعی Chromium برای scene/card editing، keyboard، paste، undo/redo، reload، rotated/scaled geometry و reusable override سبز. `snapshotFrame` نیز edited header/cell را در خروجی واقعی می‌سازد.
- ردیف‌های مخفی: renderer intentionally فقط هشت ردیف اول را رسم و باقی را می‌شمرد؛ همهٔ ردیف‌ها در model، inspector و canvas editor باقی می‌مانند و خروجی از همان renderer استفاده می‌کند. این محدودیت طراحی مستند است، نه حذف داده.
- محدودیت نریشن: model محلی آفلاین با `Failed to fetch` متوقف شد؛ mocked browser speech فقط transport را ثابت می‌کند و real audio یا full pause/resume تأیید نشده است.

### ۴. باقی‌مانده و ترتیب اجرا

1. **پذیرش نهایی فاز ۳:** working tree و نتایج validation را با کاربر مرور کنید؛ بعد از پذیرش صریح، SAJ-7 را Done و PR #9 را برای merge آماده کنید.
2. **نریشن، جدا از Design Surface:** در صورت نیاز، model شبکهٔ واقعی یا voice واقعی مرورگر و audio pause/resume را جداگانه آزمون کنید؛ نتیجهٔ offline/mocked را به عنوان audio pass ثبت نکنید.

### ۵. invariants و پذیرش

- هر drag چندین update می‌شود، ولی یک undo entry می‌سازد؛ cancel نباید تاریخچهٔ اضافه بسازد.
- مقدار align/distribute باید از همان مقدار نمونهٔ نمایش‌داده‌شده در playhead فعلی باشد، نه base یا keyframe نامرتبط.
- هیچ تغییر ناخواسته در geometry، opacity، timing یا alias/override نباید رخ دهد.
- نتیجهٔ تست اجرا‌نشده ادعا نمی‌شود. فاز ۲ با پذیرش صریح کاربر Done است؛ فاز ۳ از نظر فنی و targeted browser QA اعتبارسنجی شده، اما تا پذیرش نهایی کاربر در Linear Done نمی‌شود. نریشن همچنان جدا و تأییدنشده است.

---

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
