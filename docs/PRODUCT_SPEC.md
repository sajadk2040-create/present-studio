# MotionCanvas Studio / Present Studio
## سند اجرایی محصول و معماری

> **نسخه:** ۰٫۱ — برای تأیید محصول و معماری  
> **تاریخ:** ۲۰۲۶-۱۲-۲۶  
> **پایه:** ریپؤ فعلی `present-studio` و شاخهٔ کاری فعلی  
> **نام:** «MotionCanvas Studio» نام کاری طرح است؛ نام فعلی ریپو «Present Studio» است و این سند تغییر نام را انجام نمی‌دهد.

---

## ۱. تصمیم‌های تأییدشده

این سه انتخاب در جلسهٔ فعلی تأیید شده‌اند و مبنای سند هستند:

| محور | تصمیم تأییدشده | نتیجهٔ عملی |
| --- | --- | --- |
| پلتفرم | **فقط وب برای نسخهٔ اول** | دسکتاپ در این نسخه تعهد نیست و بعداً جداگانه ارزیابی می‌شود. |
| دامنه | **دامنهٔ جامع با MVP مرحله‌ای** | چشم‌انداز جامع حفظ می‌شود، ولی ابتدا هستهٔ طراحی، موشن و استفادهٔ مجدد ساخته می‌شود. |
| سیستم موشن | **متعادل و مرحله‌ای** | Preset ساده، کنترل حرفه‌ای و Advanced Timeline اختیاری؛ نیازی به نسخهٔ ابتدایی After Effects نیست. |

### اصل اجرایی

این سند برای **بازنویسی کامل پروژه** نیست. هدف آن حفظ هستهٔ کارآمد موجود و اضافه کردن قابلیت‌ها به‌صورت مرحله‌ای و سازگار است.

---

## ۲. چشم‌انداز محصول

Present Studio/MotionCanvas Studio باید محیطی یکپارچه برای ساخت محتوای بصری فارسی باشد؛ نه صرفاً یک اسلایدساز و نه صرفاً یک ادیتور ویدئو.

کاربر باید بتواند:

1. یک صحنه یا طراحی بسازد بدون نیاز به دانش تخصصی.
2. متن، تصویر، شکل و کامپوننت را روی یک Canvas مشترک طراحی کند.
3. همان آبجکت را در چند صحنه یا ترکیب‌بندی استفاده کند.
4. برای آن حرکت ساده یا حرفه‌ای تعریف کند.
5. نتیجه را به‌صورت تصویر، ویدئو، سند یا فایل قابل ویرایش خروجی بگیرد.

### سه موتور محصولی

- **Design Engine:** آزادی طراحی، متن/تصویر/شکل، لایه‌ها و چیدمان.
- **Motion Engine:** Preset، کنترل زمان و keyframe با امکان ورود حرفه‌ای.
- **Composition Engine:** ترکیب صحنه، اسلاید، رسانه، صدا و خروجی.

### غیرهدف‌های نسخهٔ اول

- رقابت با تمام قابلیت‌های Figma یا After Effects از روز اول.
- ساخت پنج نرم‌افزار جداگانه.
- وعدهٔ اینکه همهٔ افکت‌ها در PPTX قابل ویرایش خواهند بود.
- تعهد به دسکتاپ، PostgreSQL، Object Storage یا سرویس ابری قبل از نیاز واقعی.
- اضافه کردن AI یا پردازش سنگین بدون تعریف نیاز، حریم خصوصی و مسیر اجرا.

---

## ۳. وضعیت فعلی و قیود سازگاری

بررسی ریپو نشان می‌دهد هستهٔ موجود ارزش حفظ دارد:

| بخش | وضعیت فعلی |
| --- | --- |
| رابط | React 18 + TypeScript + Vite |
| پروژه | `Project` با نسخهٔ ۲؛ شامل صحنه‌ها، رسانه، نریشن و `cardBuilder` |
| Card Builder | نسخهٔ ۱؛ کارت‌ها، بلوک‌ها، ترک‌های موشن و `reusableItems` |
| رندر | renderer اختصاصی در `src/lib/renderer.ts` و رندر کارت در `src/lib/cardRenderer.ts` |
| موشن کارت | sampling و keyframe در `src/lib/cardMotion.ts` |
| ذخیره‌سازی فعلی | `localStorage` با کلید `present-studio:project:v2` و autosave با تأخیر حدود ۶۰۰ میلی‌ثانیه |
| خروجی موجود | WebM، PNG، SRT و JSON پروژه؛ همچنین قاب/کاور |
| زبان و آزمون | Persian/RTL و تست‌های مرورگر و مدل موجود در ریپو |

### قیود غیرقابل چشم‌پوشی

1. پروژه‌های موجود و JSON نسخهٔ ۲ باید بدون تخریب بارگذاری شوند.
2. `source`/`alias` و overrideهای محلی کارت‌های reusable باید حفظ شوند.
3. تغییر منبع باید روی نمونه‌های وابسته اثر بگذارد؛ override محلی نباید ناگهان از بین برود.
4. Persian/RTL، شکل‌دهی حروف، اعداد و ترکیب فارسی/انگلیسی جزو پذیرش هسته است، نه کار پایانی.
5. Konva و Remotion فعلاً dependency نیستند. اضافه کردن آن‌ها نیازمند ارزیابی جداگانه است.
6. این سند هیچ تغییر منبعی اعمال نمی‌کند و تغییرات uncommitted موجود ریپو را بازنویسی نمی‌کند.

---

## ۴. مدل سند یکپارچه — هدف، نه بازنویسی اجباری

تمام محیط‌های Design، Motion، Presentation و Export باید از یک Document Model بخوانند. مدل هدف می‌تواند به‌تدریج با adapter از مدل فعلی ساخته شود.

```text
Project
├── Assets
│   ├── Images / Videos / Audio / Fonts
│   └── Components
├── DesignSystem
│   ├── Colors / Typography / Variables / Styles
├── Scenes
│   ├── Objects / Groups / Layouts
│   └── Animations
├── Slides                 # در صورت فعال‌شدن Presentation
├── Motion
│   ├── Tracks / Keyframes / Transitions / Presets
└── ExportSettings
```

### نمونهٔ منطقی آبجکت

```json
{
  "id": "object_001",
  "type": "text",
  "name": "Main Title",
  "transform": {
    "x": 400,
    "y": 200,
    "width": 600,
    "height": 100,
    "rotation": 0,
    "scaleX": 1,
    "scaleY": 1
  },
  "style": {
    "fontSize": 64,
    "opacity": 1,
    "fill": "#FFFFFF"
  },
  "componentRef": null,
  "motionRefs": ["track_001"]
}
```

### قوانین مدل

- `id` پایدار است و با جابه‌جایی، duplicate یا reorder نباید تغییر کند.
- واحد مختصات و مرجع آن در هر آبجکت صریح است؛ normalized و pixel با هم قاطی نمی‌شوند.
- `time` در مدل موشن بر حسب ثانیه است. `fps` فقط برای نمونه‌برداری/خروجی استفاده می‌شود.
- instance می‌تواند override محلی داشته باشد؛ تغییر منبع باید طبق قانون dependency به‌روزرسانی شود.
- مدل هدف با adapter فعلی سازگار می‌ماند تا JSON قدیمی معتبر بماند.

---

## ۵. معماری رندر و موشن

```text
Document Model
      ↓
Motion Evaluator
      ↓
Renderer Adapters
  ├── Design Renderer
  ├── Motion Preview Renderer
  ├── Presentation Renderer
  └── Export Renderer
      ↓
UI / Preview / Output
```

### تصمیم فناوری

- **شروع:** renderer اختصاصی فعلی حفظ می‌شود؛ UI و مدل باید از آن جدا باشند.
- **Konva:** فقط در صورتی ارزیابی می‌شود که برای hit-testing، transform یا تعامل پیچیده لازم باشد. هیچ بازنویسی اجباری ندارد.
- **SVG:** برای مسیرهای vector و قابلیت‌های برداری در مرحلهٔ مربوطه.
- **WebGL/PixiJS:** فقط برای افکت یا حجم رندر سنگین و بعد از سنجش نیاز.
- **Remotion یا renderer اختصاصی:** برای خروجی ویدئویی حرفه‌ای/سرور در مرحلهٔ export؛ جایگزین Canvas تعاملی نیست.
- **Web Workers:** برای پردازش سنگین، بعد از تعریف job و محدودیت منابع.

### موتور موشن

موتور باید مستقل از renderer باشد و:

1. زمان فعلی را دریافت کند.
2. ترک و keyframeهای مرتبط را پیدا کند.
3. مقدار خاصیت را با easing محاسبه کند.
4. loop، parent/child و مسیر را در صورت فعال‌بودن پشتیبانی کند.
5. مقدار را به renderer بدهد.

سرعت playback نباید با refresh rate نمایشگر عوض شود. Frame rate خروجی می‌تواند ۲۴/۳۰/۶۰ باشد، اما مقدار زمان بر حسب ثانیه باقی می‌ماند.

---

## ۶. تجربهٔ کاربری و ساختار محیط

### اصول رابط

- پیش‌فرض تیره، خلوت و حرفه‌ای؛ RTL کامل.
- ابزارهای پرکاربرد همیشه در دسترس.
- تنظیمات پیشرفته پشت Advanced یا section جمع‌شونده.
- پنل راست بر اساس انتخاب تغییر کند، نه اینکه همهٔ تنظیمات دائم نمایش داده شود.
- تغییر mode فقط UI را تغییر می‌دهد؛ سند و آبجکت‌ها را تغییر نمی‌دهد.

### سه mode

| Mode | رفتار |
| --- | --- |
| Design | تمرکز روی Canvas؛ timeline کوچک یا مخفی |
| Motion | timeline و کنترل‌های موشن باز |
| Presentation | تمرکز روی ترتیب اسلاید/صحنه و transitions |

### چیدمان پیشنهادی

- نوار بالا: پروژه، ذخیره، Undo/Redo، Preview، Export.
- نوار ابزار: انتخاب، متن، شکل، رسانه و component.
- پنل چپ: صفحات/لایه‌ها/assets.
- مرکز: Canvas.
- پنل راست: properties مربوط به انتخاب فعلی.
- پایین: timeline و playback در Motion mode.

### تعامل ضروری

- انتخاب تک و چندگانه، move، resize، rotate، duplicate، delete، lock/hide.
- context menu کوتاه و مرتبط با انتخاب.
- smart guides و snap در مرحلهٔ طراحی.
- میانبرهای استاندارد و keyboard-accessible controls.
- contextual toolbar نزدیک انتخاب برای کارهای تکراری.

---

## ۷. محدودهٔ MVP و مراحل بعدی

### MVP — هستهٔ قابل استفاده

- Canvas و انتخاب/جابه‌جایی/تغییر اندازه/چرخش آبجکت.
- متن و تصویر و شکل‌های پایه.
- لایه‌ها، zoom/pan، duplicate و حذف.
- Undo/Redo با grouping یک drag به یک command.
- ذخیره محلی، بازیابی پس از crash و JSON versioned.
- Card Builder با بلوک‌های موجود و reusable items.
- Motion Presets و کنترل duration/delay/easing/loop.
- keyframe برای خاصیت‌های پشتیبانی‌شدهٔ مدل فعلی.
- ترکیب صحنه‌ها و خروجی‌های موجود WebM/PNG/SRT/JSON.
- Persian/RTL و accessibility اساسی.

### مراحل بعد — نه در MVP

- Vector node editing، Boolean operations و متن به path.
- Auto Layout پیشرفته، variants، nested components و Design Tokens سراسری.
- Motion Path، Parenting، Expressions و Graph Editor کامل.
- Dynamic Collage و Split Screen پیشرفته.
- Master Slides، Slide Transitions و PPTX.
- MP4/GIF/SVG/PDF و render queue پیشرفته.
- Smart Layout، Motion Assistant، Auto Presentation، Template Generator و Music Sync.
- دسکتاپ، cloud sync و backend.

---

## ۸. Components، Assets و Design Tokens

### هدف

یک component یک‌بار تعریف شود و در چند پروژه/صحنه استفاده شود. کاربر بتواند variant، متن، رنگ و override محلی را بدون دست‌کاری ساختار تغییر دهد.

### انواع هدف

- Main Component و Instance.
- Component Set و Variants.
- Nested Components.
- Component Properties و Overrides.

### کتابخانهٔ Asset

Shapes، Typography، Images، Components، Styles، Motion Presets، Icons، Templates و Audio؛ با دسته‌بندی، جست‌وجو، برچسب و favorite.

### Design Tokens

رنگ، فونت، اندازه، spacing، radius، shadow، opacity، duration و easing می‌توانند token باشند. تغییر token باید طبق rule به اجزای وابسته اثر بگذارد.

### invariant فعلی

قبل از تعمیم این مدل، رفتار `reusableItems` کارت‌ها باید حفظ شود:

- source/alias معتبر و بدون چرخه.
- override rectangle/font هر instance محلی.
- detach و reset override بدون از دست رفتن ظاهر فعلی.
- insertion با ID تازه و بدون تخریب منبع.

---

## ۹. موشن متعادل

### سطح ۱ — ساده

Presetهایی مثل Fade، Slide، Zoom، Bounce، Rotate و Blur. کاربر فقط یک preset انتخاب می‌کند.

### سطح ۲ — کنترل حرفه‌ای

Duration، delay، direction، intensity، speed، repeat و پایان انیمیشن. «Motion Feel» می‌تواند مجموعه‌ای از easing و timing باشد، نه یک کلید جادویی بدون editable result.

### سطح ۳ — پیشرفته

Advanced Timeline، keyframe، Bezier/Graph Editor، path، parenting و expressions فقط وقتی نیاز باشد.

### ساختار Track

```text
Scene
├── Background
├── Logo
│   ├── Position
│   ├── Scale
│   ├── Opacity
│   └── Rotation
├── Title
└── Music
```

Trackها جمع‌شونده باشند. keyframe، clip، duration، loop، playhead، zoom timeline و snap باید قابل تست باشند.

---

## ۱۰. Scene و Slide

این دو مفهوم نباید یکی شوند:

- **Scene:** بخش زمان‌دار یک ویدئو/موشن.
- **Slide:** صفحهٔ ارائه؛ می‌تواند چند scene یا مرحلهٔ متحرک داشته باشد.

در نسخهٔ فعلی، صحنه‌ها مبنای timeline ویدئویی هستند. مدل Slide و Master Slide بعداً با adapter اضافه می‌شوند و نباید با تغییر نام صرف، رفتار موجود را خراب کنند.

### خروجی ارائه

- **Editable:** متن و شکل‌های ساده تا حد ممکن واقعی و editable.
- **Visual Fidelity:** صحنه‌های پیچیده به تصویر یا ویدئو؛ ظاهر حفظ می‌شود.

هیچ وعده‌ای دربارهٔ editable بودن همهٔ افکت‌های اختصاصی داده نمی‌شود.

---

## ۱۱. رسانه، کلاژ و صدا

- Drag & Drop تصویر/ویدئو و Asset Library.
- Crop، Fit/Fill، mask و filters در مرحلهٔ مربوطه.
- Split Screen، Grid Layout و Dynamic Collage بعد از تثبیت هسته.
- playback هم‌زمان یا مستقل پنل‌ها و sync با موسیقی در مراحل بعد.
- Web Audio API برای پخش/میکس؛ نریشن و ضبط فعلی باید بدون regression حفظ شوند.

---

## ۱۲. خروجی و ذخیره‌سازی

### خروجی‌های هدف

PNG، JPG، WebP، SVG، PDF، PPTX، GIF، MP4، WebM، JSON و ZIP؛ هر کدام در مرحله‌ای که واقعاً پشتیبانی می‌شوند.

### خروجی فعلی که باید حفظ شود

WebM، PNG، SRT و JSON پروژه. هر فرمت جدید نیازمند test visual/audio و گزارش محدودیت است.

### تنظیمات خروجی

کیفیت، رزولوشن، FPS، بازهٔ زمانی، Scene/Slide، شفافیت پس‌زمینه، خروجی فریم‌ها، خروجی گروهی و صدا/بدون صدا.

### ذخیره‌سازی

- محلی فوری و autosave با delay کوتاه.
- نسخه‌بندی سند و validation هنگام import.
- بازیابی پس از crash.
- Assetها جدا از JSON و با reference پایدار.
- IndexedDB برای حجم بزرگ‌تر در صورت نیاز.
- cloud sync، PostgreSQL و Object Storage فقط پس از تعریف backend و حریم خصوصی.

---

## ۱۳. پیش‌نیاز تثبیت قبل از توسعهٔ گسترده

سه باگ تأییدشده در audit فعلی باید جزو phase 0 باشند:

| باگ | علت | معیار خروج |
| --- | --- | --- |
| `radio`، `toggle` و `progress` در Card Builder با موس جابه‌جا نمی‌شوند | branch تعامل ویجت قبل از `beginCanvasDrag('move')` return می‌کند | drag کلی بلوک کار می‌کند و click/toggle/progress value نیز سالم می‌ماند |
| کارت‌های board و overlay روی Canvas انتخاب/جابه‌جا نمی‌شوند یا لایهٔ زیرین را انتخاب می‌کنند | نبود hit registration و مسیر layout یکپارچه | click روی visible object همان object را انتخاب می‌کند و drag تغییر ذخیره‌شده دارد |
| کنترل layout برای برخی انواع اثر بصری ندارد | `itemOffset` نوشته می‌شود ولی همهٔ rendererها آن را نمی‌خوانند | برای هر نوع movable، state و rendered frame با هم تغییر می‌کنند؛ برای fixed types توضیح راه جایگزین وجود دارد |

تست‌های regression این موارد باید قبل از توسعهٔ قابلیت‌های جدید اجرا شوند.

---

## ۱۴. نقشهٔ راه مرحله‌ای

| مرحله | دامنه | معیار خروج |
| --- | --- | --- |
| 0. تثبیت هسته | رفع باگ‌های interaction/layout و regression | matrix مرورگر و unit tests سبز |
| 1. Design Core تحت وب | Canvas، object tools، layers، persistence، Undo/Redo | کاربر می‌تواند یک طرح را بسازد و بازیابی کند |
| 2. Design System | components، assets، tokens و Auto Layout پایه | instance و override با test حفظ می‌شود |
| 3. Motion Engine | presets، controls، keyframes و easing | sampling و playback مستقل از FPS درست است |
| 4. Scene / Video | چندصحنه، media، collage و transitions | خروجی ویدئو و صدا regression ندارد |
| 5. Presentation | Slide، Master Slide، PDF/PPTX | editable و visual fidelity جدا گزارش می‌شود |
| 6. Export Professional | فرمت‌های بیشتر، render queue و پردازش پس‌زمینه | کیفیت و محدودیت هر فرمت مستند است |
| 7. Smart / Platform | AI، music sync، cloud و ارزیابی دسکتاپ | فقط بعد از تأیید جداگانه و تعریف security/license |

این جدول تخمین زمان یا هزینه نیست.

---

## ۱۵. برنامهٔ تست و معیار پذیرش

### Unit

- normalization و migration پروژه‌های قدیمی.
- motion sampling، easing، loop و time boundaries.
- component source/alias/override و cycle prevention.
- hit-testing و coordinate transforms.

### Integration

- انتخاب ↔ inspector ↔ timeline ↔ renderer.
- drag، resize، rotate، duplicate، reorder و undo/redo.
- autosave، reload، JSON export/import و crash recovery.

### Browser / Visual

- تمام بلوک‌های Card Builder: drag، click، double-click و inspector.
- board، gallery، overlay و heading/subtitle.
- Persian/RTL و mixed Persian/English text.
- screenshot/frame comparison برای export و animation.

### Export

- رزولوشن، FPS، duration، transparency و audio.
- گزارش صریح محدودیت editable/rasterized در PPTX.

### تعریف Done

هیچ قابلیت بدون test مربوط و نتیجهٔ واقعی اعلام «انجام‌شده» نمی‌شود. اگر browser check یا build اجرا نشده باشد، باید جدا و صادقانه گزارش شود.

---

## ۱۶. تصمیم‌های باز که قبل از implementation باید تأیید شوند

1. نام نهایی محصول: Present Studio یا MotionCanvas Studio.
2. فرمت‌های خروجی دقیقا در MVP.
3. نیاز به backend/cloud در آینده و سیاست حریم خصوصی.
4. میزان پشتیبانی از vector advanced و PPTX editable.
5. فناوری renderer در صورت نیاز به Konva/WebGL/Remotion.
6. مجوز دارایی‌های Figma، فونت‌ها و iconهای واردشده؛ مجوز Element Plus به‌طور خودکار مجوز همان فایل Figma نیست.

---

## ۱۷. جمع‌بندی اجرایی

جهت تأییدشده، یک محصول **وب‌محور، جامع-but-staged و با موشن متعادل** است. ابتدا باید هستهٔ یکپارچه و قابل اعتماد ساخته شود: یک سند، یک مدل آبجکت، یک موتور موشن و rendererهای قابل تعویض.

اولویت فوری، توسعهٔ قابلیت‌های جدید نیست؛ بلکه تثبیت انتخاب، جابه‌جایی، ویرایش، ذخیره‌سازی و regressionهای موجود است. پس از آن، components، motion پیشرفته و composition به‌صورت مرحله‌ای اضافه می‌شوند.
