/**
 * کتابخانه‌ی «نمونه‌های موشن‌گرافیک» (۲٫۲٫۰؛ بازنویسی بر پایه‌ی ویدیوها — ۲٫۳٫۰).
 *
 * تاریخچه: ۱۶ پینِ Pinterest داده شد. Pinterest تصویر نمی‌داد، پس نمونه‌ها از
 * روی عنوانِ پین‌ها ساخته شدند. بعد کاربر ۴۱ ویدیوی همان نمونه‌ها را فرستاد؛
 * هر ویدیو باز شد، ۴ تا ۶ فریم گرفته و **دیده** شد، و هر نمونه از نو بر پایه‌ی
 * همان چیزی که در ویدیو هست نوشته شد. برگه‌های مرجعِ فریم‌ها در
 * `docs/refs/` است (تامبنیلِ همه + چهار برگِ گروهی).
 *
 * هر نمونه چهار چیز را کنارِ هم نگه می‌دارد:
 *   - `look`  → ظاهرِ دیده‌شده (پس‌زمینه، رنگ، تایپ، ترکیب‌بندی، ریتم)
 *   - `usage` → کاربرد (کجا پخش می‌شود و چه کاری می‌کند)
 *   - `capabilities` → امکاناتِ ساخت؛ هر آیتم نامِ قابلیتی است که همین صحنه
 *     در برنامه استفاده می‌کند (نه فهرستِ آرزو)
 *   - `video` → فایلِ مرجع در برنچِ `refs-videos` (نامِ فایلِ اصلی)
 *
 * `pin` فقط جایی پر است که از محتوای ویدیو با اطمینان به همان پین رسیدیم
 * (مثلاً «a CRM in 6 weeks» یا «vmo»/«movo» یا نقشه‌ی پولِ جهان). بقیه
 * `pin: null` دارند تا ادعای بی‌پشتوانه ساخته نشود.
 */

import { DEFAULT_SCENE_TEMPLATES } from './timeline';
import type { SceneAnim, ChoreoOrder } from './anim';
import type {
  BulletsScene,
  ChartScene,
  OrgScene,
  QuoteScene,
  ReportScene,
  Scene,
  SceneKind,
  SocialScene,
  StatItem,
  StatsScene,
  TitleScene,
} from '../types';

export type MotionShape = 'vert' | 'square' | 'wide';

export const MOTION_SHAPE_LABELS: Record<MotionShape, string> = {
  vert: '۹:۱۶ عمودی',
  square: '۱:۱ مربع',
  wide: '۱۶:۹ افقی',
};

export interface MotionExample {
  id: string;
  /** نام فارسیِ نمونه در پنل */
  name: string;
  /** فایلِ مرجع در برنچِ refs-videos */
  video: string;
  /** پینِ Pinterest؛ `null` = نسبتِ این ویدیو به آن پین تأیید نشده */
  pin: string | null;
  /** عنوانِ خوانده‌شده از پین (اگر pin پر است) */
  pinTitle?: string;
  /** ظاهر: چیزی که در فریم‌های ویدیو دیده شد */
  look: string;
  /** کاربرد */
  usage: string;
  /** امکانات ساخت — هر آیتم قابلیتی واقعی از همین برنامه */
  capabilities: string[];
  /** چه چیزی از کاربر لازم است */
  needs: string[];
  shape: MotionShape;
  /** پیشنهادِ حس حرکت (`project.motion.easing`) */
  easing: 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';
  make: () => Scene[];
}

/** صحنه‌ی تازه از قالب پیش‌فرضِ همان نوع */
function make<T extends Scene>(kind: SceneKind, patch: Partial<T>): T {
  const base = DEFAULT_SCENE_TEMPLATES[kind]() as T;
  return { ...base, ...patch } as T;
}

/** ریتمِ پله‌ای: عنوان، بعد کارت‌ها، آخر المان‌ها */
const beat = (step: number): ChoreoOrder => ({ order: ['heading', 'items', 'media', 'overlays'], step });

/** حرکتِ ورودِ پیش‌فرضِ نمونه‌ها */
function motion<T extends Scene>(scene: T, enter: SceneAnim = 'up', step = 0.32): T {
  return { ...scene, enter, exit: 'fade', animStrength: 0.75, choreo: beat(step) };
}

/** عددی که از صفر بالا می‌آید */
function counting(stat: StatItem): StatItem {
  return {
    ...stat,
    parts: {
      ...(stat.parts ?? {}),
      value: { enter: 'fade', delay: 0.12, duration: 0.55, emphasis: 'count' },
    },
  };
}

/* ------------------------------------------------------------------ */
/* ۰۱ — «ما یک CRM در ۶ هفته تحویل دادیم»                              */
/* ------------------------------------------------------------------ */

const crmSixWeeks = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'یک CRM در ۶ هفته',
      subtitle: 'ساختِ واقعیِ یک تیمِ کوچک',
      kicker: 'تحویل شد',
      narration: 'ما یک CRM را در شش هفته ساختیم؛ نه در شش ماه.',
      duration: 5,
    }),
    'punch',
    0.3,
  ),
  motion(
    make<ReportScene>('report', {
      title: 'تصمیم ۱: اضافه‌ها را حذف کن',
      subtitle: 'فقط ضروری‌های فازِ اول',
      narration: 'شش هفته، چهار مرحله؛ هر مرحله یک تصمیم.',
      duration: 9,
      report: {
        mode: 'gantt',
        start: { y: 1403, m: 7, d: 1 },
        end: { y: 1403, m: 8, d: 15 },
        showPercent: true,
        items: [
          { text: 'شناختِ فرایندِ فروش', done: true, owner: 'فروش' },
          { text: 'پاک‌سازیِ داده‌ی مشتری', done: true, owner: 'داده' },
          { text: 'راه‌اندازیِ سامانه', done: true, owner: 'فنی' },
          { text: 'مهاجرتِ تیم', done: true, owner: 'آموزش' },
          { text: 'آزمونِ پذیرش', done: false, owner: 'کیفیت' },
          { text: 'گزارشِ مدیریتی', done: false, owner: 'دفتر' },
        ],
      },
    }),
    'up',
    0.28,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۲ — از قصدِ جست‌وجو تا محتوای اجتماعی                                */
/* ------------------------------------------------------------------ */

const seoIntentFunnel = (): Scene[] => [
  motion(
    make<OrgScene>('org', {
      title: 'داده‌ی جست‌وجو را به محتوا برگردان',
      subtitle: 'پنج قدم، یک قیف',
      narration: 'قصدِ جست‌وجو، بعد ساختِ محتوا، بعد توزیع، دیده‌شدن و داده.',
      duration: 10,
      org: {
        nodes: [
          { id: 's1', title: 'قصدِ جست‌وجو', detail: 'چه می‌خواهد', mediaId: null, parentId: null },
          { id: 's2', title: 'ساختِ محتوا', detail: 'پاسخِ همان قصد', mediaId: null, parentId: 's1' },
          { id: 's3', title: 'توزیعِ اجتماعی', detail: 'همان پاسخ، جای دیگر', mediaId: null, parentId: 's2' },
          { id: 's4', title: 'دیده‌شدن در جست‌وجو', detail: 'رتبه و کلیک', mediaId: null, parentId: 's3' },
          { id: 's5', title: 'داده‌ی عملکرد', detail: 'برگشت به قدمِ اول', mediaId: null, parentId: 's4' },
        ],
        direction: 'vertical',
        links: true,
        beat: 0.5,
        boxW: 0.52,
        boxH: 0.1,
        manual: false,
        exit: true,
      },
    }),
    'down',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۳ — نقشه‌ی پولِ جهان                                                */
/* ------------------------------------------------------------------ */

const worldMoneyMap = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'پولِ جهان، روی نقشه',
      subtitle: 'بیشترش پولِ نقد نیست',
      narration: 'سه عدد که اندازه‌ی ثروتِ جهان را نشان می‌دهد.',
      duration: 7,
      stats: [
        counting({ label: 'پولِ نقد', value: '۸', hint: 'تریلیون دلار', icon: 'globe', trend: 'flat', delta: '۰' }),
        counting({ label: 'سپرده و سرمایه', value: '۱۲۰', hint: 'تریلیون دلار', icon: 'chart', trend: 'up', delta: '۶٪' }),
        counting({ label: 'ثروتِ خانوارها', value: '۴۵۰', hint: 'تریلیون دلار', icon: 'users', trend: 'up', delta: '۴٪' }),
      ],
    }),
    'zoom',
    0.3,
  ),
  motion(
    make<ChartScene>('chart', {
      title: 'سهمِ هر قاره',
      subtitle: 'همان عدد، تقسیم‌شده',
      narration: 'بیشترین ثروت در آمریکا و آسیا نشسته است.',
      duration: 7,
      chart: {
        chartType: 'bar',
        unit: 'تریلیون',
        items: [
          { label: 'آمریکا', value: '۱۶۰' },
          { label: 'آسیا', value: '۱۴۰' },
          { label: 'اروپا', value: '۱۰۰' },
          { label: 'بقیه', value: '۵۰' },
        ],
        showValues: true,
        rhythm: true,
      },
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۴ — پوسترِ تایپوگرافیکِ «movо»                                      */
/* ------------------------------------------------------------------ */

const typoPoster = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'حرکت، بدونِ نرم‌افزارِ سنگین',
      subtitle: 'یک قاب، یک جملهٔ درشت',
      kicker: 'movo',
      narration: 'تیترِ درشت، shapes هندسی و یک شیء سه‌بعدی؛ همان ترکیبِ پوستر.',
      duration: 6,
    }),
    'punch',
    0.3,
  ),
  motion(
    make<QuoteScene>('quote', {
      title: 'کلمه، خودش تصویر است',
      subtitle: 'تیتر به‌جای عکس',
      narration: 'وقتی تایپوگرافی درشت باشد، لازم نیست عکس بگذاری.',
      duration: 6,
      quote: 'تیترِ درشت، تصویر را از کار می‌اندازد.',
      author: 'قاعدهٔ پوسترِ موشن',
    }),
    'rise',
    0.32,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۵ — «کسی ابزارِ دیگری نمی‌خواهد»                                     */
/* ------------------------------------------------------------------ */

const nobodyWants = (): Scene[] => [
  motion(
    make<BulletsScene>('bullets', {
      title: 'کسی ابزارِ دیگری نمی‌خواهد',
      subtitle: 'دو جمله که تبلیغ را می‌سازد',
      narration: 'کسی ابزارِ دیگر نمی‌خواهد و نه داشبوردِ دیگر؛ تجربه‌ای می‌خواهد که کار را راحت کند.',
      duration: 8,
      bullets: ['نه یک ابزارِ دیگر', 'نه یک داشبوردِ دیگر', 'یک تجربه که کار را ساده می‌کند'],
    }),
    'up',
    0.34,
  ),
  motion(
    make<QuoteScene>('quote', {
      title: 'وعده‌ی اصلی',
      subtitle: 'جملهٔ هایلایت‌شده',
      narration: 'جمله‌ای که با هایلایت روی کلمه‌ی آخر می‌نشیند.',
      duration: 5,
      quote: 'تجربه‌ای که زندگی را واقعاً راحت‌تر می‌کند.',
      author: 'InsiderForce',
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۶ — داده‌ی آماده، برای استخدام                                    */
/* ------------------------------------------------------------------ */

const dataEndpoints = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'داده، پیش از آنکه لازمش داشته باشی',
      subtitle: 'Glasser شکاف را می‌بندد',
      narration: 'بیش از هزار و نهصد منبعِ داده و چهل و چند پلتفرم، یک‌جا.',
      duration: 7,
      stats: [
        counting({ label: 'منبعِ داده', value: '۱۹۰۰', hint: 'endpoint', icon: 'globe', trend: 'up', delta: '۱۲٪' }),
        counting({ label: 'پلتفرم', value: '۴۰', hint: 'شبکه و ابزار', icon: 'bolt', trend: 'up', delta: '۸٪' }),
        counting({ label: 'کارِ دستی', value: '۰', hint: 'ساعت در هفته', icon: 'check', trend: 'down', delta: '۱۰۰٪' }),
      ],
    }),
    'zoom',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۷ — آژانسِ دیجیتال                                                  */
/* ------------------------------------------------------------------ */

const digitalAgency = (): Scene[] => [
  motion(
    make<BulletsScene>('bullets', {
      title: 'سوشال، وب و برند',
      subtitle: 'یک آژانس، سه خروجی',
      narration: 'محتوای شبکه‌های اجتماعی، سایت و برند؛ پشتِ سرِ هم.',
      duration: 8,
      bullets: ['کمپین و محتوای شبکه‌های اجتماعی', 'سایت و فروشگاه', 'هویتِ بصری و لوگو'],
    }),
    'left',
    0.34,
  ),
  motion(
    make<SocialScene>('social', {
      title: 'کارتِ پایانی',
      subtitle: 'لوگو و یک جمله',
      narration: 'قابِ آخر: لوگو، یک جمله، و دعوت به تماس.',
      duration: 5,
      social: {
        layout: 'card',
        platform: 'instagram',
        author: 'Knovatek',
        handle: 'knovatek',
        avatarId: null,
        imageId: null,
        caption: 'وب و سوشال، یک‌جا.',
        hashtags: ['web', 'social'],
        likes: '۰',
        comments: '۰',
        shares: '۰',
        verified: false,
      },
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۸ — شمارنده + موجِ صدا                                              */
/* ------------------------------------------------------------------ */

const counterWave = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'ده هزار تماسِ خروجی',
      subtitle: 'چند تای آن واقعاً تبدیل شد؟',
      narration: 'ده هزار تماس گرفتیم؛ نُه تا از ده‌تا...',
      duration: 7,
      stats: [
        counting({ label: 'تماسِ خروجی', value: '۱۰٬۰۰۰', hint: 'در ماه', icon: 'users', trend: 'flat', delta: '۰' }),
        counting({ label: 'تبدیل‌شده', value: '۹', hint: 'از هر ۱۰', icon: 'check', trend: 'up', delta: '۹۰٪' }),
        counting({ label: 'پاسخِ انسانی', value: '۳', hint: 'از هر ۱۰', icon: 'bolt', trend: 'down', delta: '۳۰٪' }),
      ],
    }),
    'punch',
    0.28,
  ),
  motion(
    make<ChartScene>('chart', {
      title: 'نُه از ده',
      subtitle: 'همان موجِ صدا، این بار عدد',
      narration: 'موجِ صدا بالا و پایین می‌رود و عدد می‌ماند.',
      duration: 6,
      chart: {
        chartType: 'line',
        unit: 'درصد',
        items: [
          { label: 'تماس', value: '۱۰' },
          { label: 'گفت‌وگو', value: '۶' },
          { label: 'تبدیل', value: '۹' },
        ],
        showValues: true,
        rhythm: true,
      },
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۹ — داشبوردِ زنده                                                   */
/* ------------------------------------------------------------------ */

const liveDashboard = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'داشبورد، زنده',
      subtitle: 'سه کارت، یک نگاه',
      narration: 'کارت‌ها یکی‌یکی می‌آیند و عددها بالا می‌روند.',
      duration: 7,
      stats: [
        counting({ label: 'سفارش فعال', value: '$60,500', hint: 'این ماه', icon: 'chart', trend: 'up', delta: '۱۲٪' }),
        counting({ label: 'درآمد', value: '$7,403', hint: 'امروز', icon: 'bolt', trend: 'up', delta: '۸٪' }),
        counting({ label: 'درصدِ رشد', value: '۸۹', hint: 'درصد', icon: 'star', trend: 'up', delta: '۵٪' }),
      ],
    }),
    'up',
    0.26,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۰ — اینفوگرافیکِ شش‌ضلعی                                             */
/* ------------------------------------------------------------------ */

const hexInfographic = (): Scene[] => [
  motion(
    make<OrgScene>('org', {
      title: 'مخاطبِ تو، هر روز کوچک‌تر می‌شود',
      subtitle: 'سه هزینهٔ پنهان',
      narration: 'سرنخ‌ها، شتاب و فرصت‌ها را از دست می‌دهی.',
      duration: 9,
      org: {
        nodes: [
          { id: 'h1', title: 'از دست دادنِ سرنخ', detail: 'لید‌های بی‌پاسخ', mediaId: null, parentId: null },
          { id: 'h2', title: 'از دست دادنِ شتاب', detail: 'تصمیمِ دیر', mediaId: null, parentId: null },
          { id: 'h3', title: 'از دست دادنِ فرصت', detail: 'رقیب جلو می‌زند', mediaId: null, parentId: null },
        ],
        direction: 'vertical',
        links: false,
        beat: 0.55,
        boxW: 0.46,
        boxH: 0.13,
        manual: false,
        exit: true,
      },
    }),
    'zoom',
    0.3,
  ),
  motion(
    make<QuoteScene>('quote', {
      title: 'و در پایان، یک کلمه',
      subtitle: 'حرفِ آخرِ ویدیو',
      narration: 'و در پایان، همه‌ی این‌ها یعنی اهرم.',
      duration: 5,
      quote: 'این، اهرم است.',
      author: 'جمع‌بندی',
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۱ — تقویمِ مینیمال                                                  */
/* ------------------------------------------------------------------ */

const minimalCalendar = (): Scene[] => [
  motion(
    make<ReportScene>('report', {
      title: 'تقویم، از سالِ صفر تا ۹۹۹۹',
      subtitle: 'انتخابِ بازه با یک کشیدن',
      narration: 'یک تقویمِ کوچک، یک بازه، یک انتخاب.',
      duration: 8,
      report: {
        mode: 'range',
        start: { y: 1403, m: 1, d: 1 },
        end: { y: 1403, m: 12, d: 29 },
        showPercent: false,
        items: [
          { text: 'انتخابِ بازه با کشیدنِ ماوس', done: true, owner: 'تقویم' },
          { text: 'پرش به هر سال', done: true, owner: 'تقویم' },
          { text: 'صرفه‌جویی در زمانِ تدوین', done: true, owner: 'تدوین' },
        ],
      },
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۲ — مونتاژِ ترندها                                                  */
/* ------------------------------------------------------------------ */

const trendMontage = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'موشنِ درست بساز',
      subtitle: 'سه قاعده‌ای که تازه به نظر می‌رسد',
      kicker: 'مونتاژ',
      narration: 'تیترِ درشت، عددِ بزرگ، مکثِ کوتاه.',
      duration: 5,
    }),
    'punch',
    0.28,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه ترند',
      subtitle: 'آنچه در ۱۴۰۴ دیده شد',
      narration: 'تایپوگرافیِ درشت، عددِ بزرگ و بافتِ کاغذی.',
      duration: 7,
      bullets: ['تایپوگرافیِ درشت به‌جای عکس', 'عددِ بزرگ با شمارشِ آرام', 'بافتِ کاغذی و رنگِ کم‌اشباع'],
    }),
    'left',
    0.32,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۳ — صرفه‌جوییِ زمان با AI                                          */
/* ------------------------------------------------------------------ */

const aiTimeSaver = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'گزارشِ کمپین، با AI',
      subtitle: 'تا ۸۰٪ زمانِ کمتر',
      narration: 'گزارشِ دستی می‌رفت؛ حالا تا هشتاد درصد زمان کم شده.',
      duration: 7,
      stats: [
        counting({ label: 'زمانِ صرفه‌جویی', value: '۸۰', hint: 'درصد', icon: 'bolt', trend: 'up', delta: '۸۰٪' }),
        counting({ label: 'گزارش در هفته', value: '۵', hint: 'به‌جای ۲', icon: 'chart', trend: 'up', delta: '۱۵۰٪' }),
        counting({ label: 'خطای دستی', value: '۰', hint: 'در گزارش', icon: 'check', trend: 'down', delta: '۱۰۰٪' }),
      ],
    }),
    'up',
    0.3,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'چطور؟',
      subtitle: 'سه قدم',
      narration: 'داده را وصل کن، پرسش را بپرس، گزارش را بگیر.',
      duration: 7,
      bullets: ['داده‌ی کمپین را وصل کن', 'سؤال را به زبانِ خودت بپرس', 'گزارشِ آماده را بردار'],
    }),
    'up',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۴ — تایپوگرافیِ تکرارشونده                                           */
/* ------------------------------------------------------------------ */

const kineticLoop = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'بگذار تکرار کنند',
      subtitle: 'یک جمله، ده بار، با وزنِ متفاوت',
      kicker: 'لوپ',
      narration: 'یک جمله که ده بار تکرار می‌شود و هر بار درشت‌تر.',
      duration: 6,
    }),
    'punch',
    0.26,
  ),
  motion(
    make<QuoteScene>('quote', {
      title: 'جملهٔ لوپ',
      subtitle: 'برای حفظ‌شدن',
      narration: 'جمله‌ای کوتاه که تکرارش خسته‌کننده نشود.',
      duration: 5,
      quote: 'بگذار خودشان تکرار کنند.',
      author: 'قاعدهٔ لوپ',
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۵ — جست‌وجوی صوتی                                                    */
/* ------------------------------------------------------------------ */

const voiceSearch = (): Scene[] => [
  motion(
    make<BulletsScene>('bullets', {
      title: 'جست‌وجو، حالا با حرف زدن',
      subtitle: 'سه چیزی که عوض می‌شود',
      narration: 'کوتاه بپرس، دقیق جواب بگیر، سریع برو.',
      duration: 8,
      bullets: ['پرسشِ کوتاه، نه کلیدواژه', 'پاسخِ یک‌خطی، نه فهرستِ لینک', 'یک لمس تا انجامِ کار'],
    }),
    'up',
    0.32,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۶ — اسلایدهای شماره‌دار                                              */
/* ------------------------------------------------------------------ */

const sectionSlides = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'بخشِ اول',
      subtitle: 'زمینه و مسئله',
      kicker: '۰۱',
      narration: 'شروعِ بخشِ اول.',
      duration: 4,
    }),
    'fade',
    0.24,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'بخشِ دوم',
      subtitle: 'آنچه ساختیم',
      narration: 'سه چیزی که ساختیم.',
      duration: 6,
      bullets: ['یک تصمیمِ روشن', 'یک تیمِ کوچک', 'یک خروجیِ قابلِ نمایش'],
    }),
    'fade',
    0.26,
  ),
];

/* ------------------------------------------------------------------ */

export const MOTION_EXAMPLES: MotionExample[] = [
  {
    id: 'mg-crm-six-weeks',
    name: 'CRM در ۶ هفته',
    video: '23_VID_20261215_000452_324.mp4',
    pin: 'https://pin.it/34EsP4bS2',
    pinTitle: 'The reason we delivered this CRM in 6 weeks might surprise you.',
    look:
      'پس‌زمینه‌ی سفید و کرم، تیترِ سیاهِ درشت با یک سطرِ ایتالیکِ آبی بالای آن («ما یک CRM در ۶ هفته تحویل دادیم»)، مدلِ گوشی با اسکرین‌شات، و بعد کارت‌های کاغذی با ضربدرِ قرمز روی گزینه‌های حذف‌شده. ریتم آرام و اطمینان‌بخش؛ هر پرده یک تصمیم.',
    usage: 'کیس‌استادیِ محصول، ویدیوی فروشِ B2B، اسلایدِ «چطور ساختیم» در ارائه‌ی پروژه.',
    capabilities: [
      'صحنه‌ی «عنوان» با kicker برای سطرِ ایتالیک',
      'صحنه‌ی «گزارش» با چیدمانِ گانت (مرحله‌ها و درصد)',
      'ورودِ «کوبش» برای تیتر و پله‌ای برای مراحل',
      'مدتِ کوتاهِ ۵ ثانیه برای پرده‌ی اول',
    ],
    needs: ['نامِ محصول', 'چهار تا شش مرحله با وضعیت'],
    shape: 'vert',
    easing: 'gentle',
    make: crmSixWeeks,
  },
  {
    id: 'mg-seo-intent',
    name: 'از قصدِ جست‌وجو تا محتوا',
    video: '29_VID_20261215_000808_236.mp4',
    pin: 'https://pin.it/4CkFpz72k',
    pinTitle: 'SEO is no longer just about ranking webpages. It is cross-platform and content-driven!',
    look:
      'پس‌زمینه‌ی خاکستریِ روشن با بافتِ نقطه‌چین؛ آیکون‌های شیشه‌ای سه‌بعدیِ اینستاگرام، تیک‌تاک و یوتیوب که در فضا شناورند؛ بعد قیفِ پنج‌پله‌ای (قصدِ جست‌وجو → ساختِ محتوا → توزیع → دیده‌شدن → داده) که پله‌پله از بالا می‌آید.',
    usage: 'آموزشِ تیمِ محتوا، تبلیغِ آژانسِ سئو، ویدیوی B2Bِ کوتاه.',
    capabilities: [
      'صحنه‌ی «سازمانی/فلوچارت» با پنج گرهِ زنجیره‌ای',
      'ورودِ «از بالا» برای حسِ قیف',
      'گامِ ۰٫۵ ثانیه بین گره‌ها',
      'خروجِ گروهی در پایان',
    ],
    needs: ['پنج مرحله', 'یک خط توضیح برای هر مرحله'],
    shape: 'vert',
    easing: 'smooth',
    make: seoIntentFunnel,
  },
  {
    id: 'mg-world-money',
    name: 'نقشه‌ی پولِ جهان',
    video: '02_2_5411199794100082853.mp4',
    pin: 'https://pin.it/rBLGrJOWv',
    pinTitle: "The World's Money Will Surprise You",
    look:
      'پس‌زمینه‌ی سرمه‌ایِ تیره با نقشه‌ی نقطه‌ایِ جهان؛ برچسب‌های کوچکِ مبلغ (۳۷۹٫۴B، ۶۶٫۶B) که کنارِ هر منطقه روشن می‌شوند و بعد شبکه‌ای از نقشه‌های منطقه‌ای. عددها با نور و حرکتِ آرام می‌آیند، نه با پرش.',
    usage: 'ویدیوی آموزشیِ اقتصادی، محتوای وایرال، توضیحِ داده با حسِ «جهانی».',
    capabilities: [
      'صحنه‌ی «شاخص‌ها» با شمارشِ صعودیِ اعدادِ بزرگ',
      'آیکونِ «کره» و «چارت» روی کارت‌ها',
      'نمودارِ ستونیِ ریتمیک برای تقسیمِ منطقه‌ای',
      'ورودِ «بزرگ‌شدن» برای حسِ نقشه',
    ],
    needs: ['سه عدد با واحد', 'چهار نسبتِ منطقه‌ای'],
    shape: 'vert',
    easing: 'smooth',
    make: worldMoneyMap,
  },
  {
    id: 'mg-typo-poster',
    name: 'پوسترِ تایپوگرافیک',
    video: '31_VID_20261215_001038_856.mp4',
    pin: 'https://pin.it/7tuLh58m1',
    pinTitle: 'MOVO by Rico® Supply — Online Motion Graphics Editor',
    look:
      'کرمِ روشن با لوگوی کوچکِ «movo» در گوشه؛ حروفِ درشتِ سفید و قرمز در قاب‌های هندسی (مربعِ آبی، لوزیِ قرمز)، یک شیء سه‌بعدی (گلدان، ساعت، دستکشِ بوکس) که وسطِ قاب می‌چرخد و سایه‌ی تیز دارد. کنتراستِ بالا، تایپِ سیاه‌سنگینِ لاتین.',
    usage: 'تبلیغِ ابزار، کارتِ معرفیِ قابلیت، پوسترِ موشن برای شبکه‌های اجتماعی.',
    capabilities: [
      'صحنه‌ی «عنوان» با kicker و تیترِ درشت',
      'صحنه‌ی «نقل‌قول» برای جملهٔ کوتاه و درشت',
      'ورودِ «کوبش» و «برخاستن با زوم»',
      'دو پرده، هر کدام یک پیام',
    ],
    needs: ['یک تیترِ دو-سه کلمه‌ای', 'یک شیء یا عکسِ شاخص (اختیاری)'],
    shape: 'vert',
    easing: 'dramatic',
    make: typoPoster,
  },
  {
    id: 'mg-nobody-wants',
    name: 'کسی ابزارِ دیگری نمی‌خواهد',
    video: '21_VID_20261215_000139_494.mp4',
    pin: 'https://pin.it/6TC6vuBKz',
    pinTitle: 'Power Your Business With Knowledge! 👑 (InsiderForce)',
    look:
      'شروع با شبکه‌ای از عکس‌های محصول که تار می‌شوند؛ بعد کارتِ سفیدِ شناور روی پس‌زمینه‌ی سفید با دو خطِ ضربدرخورده («نه ابزارِ دیگر»، «نه داشبوردِ دیگر»)؛ و آخر یک جمله با هایلایتِ آبی روی کلمهٔ کلیدی. تایپِ سیاه روی سفید، بدونِ رنگِ اضافه.',
    usage: 'تبلیغِ نرم‌افزارِ B2B، ویدیوی «چرا ما»، لندینگ‌پیجِ کوتاه.',
    capabilities: [
      'صحنه‌ی «بولت‌ها» با سه خطِ کوتاه',
      'صحنه‌ی «نقل‌قول» برای جملهٔ هایلایت',
      'ورودِ پله‌ای ۰٫۳۴ ثانیه',
      'حرکتِ محوِ نرم برای جمله',
    ],
    needs: ['دو «نه» و یک «بله»', 'جملهٔ وعده'],
    shape: 'vert',
    easing: 'gentle',
    make: nobodyWants,
  },
  {
    id: 'mg-data-endpoints',
    name: 'داده پیش از نیاز',
    video: '25_VID_20261215_000610_589.mp4',
    pin: null,
    look:
      'پس‌زمینه‌ی سفیدِ مایل به خاکستری، تایپِ ترکیبی: ایتالیکِ نازک برای کلمهٔ کلیدی و سیاهِ سنگین برای تیتر («Glasser شکاف را می‌بندد»)؛ کارتِ سفیدِ کوچک با آیکون و متنِ ریز؛ نقشهٔ جهان با چهره‌ی سیاه؛ عددهای درشت (۱۹۰۰، ۴۰) و نامِ سایت با رنگِ محو در پایین.',
    usage: 'تبلیغِ API و داده، ویدیوی معرفیِ پلتفرم، اسلایدِ «چرا ما».',
    capabilities: [
      'صحنه‌ی «شاخص‌ها» با سه عدد و شمارش',
      'آیکون‌های «کره»، «بولت» و «تیک»',
      'ورودِ «بزرگ‌شدن»',
      'سه کارتِ هم‌اندازه با فاصله‌ی یکنواخت',
    ],
    needs: ['سه عددِ کلیدی', 'نامِ محصول و یک جمله'],
    shape: 'vert',
    easing: 'gentle',
    make: dataEndpoints,
  },
  {
    id: 'mg-digital-agency',
    name: 'آژانسِ دیجیتال',
    video: '30_VID_20261215_001446_530.mp4',
    pin: 'https://pin.it/5Xod9Xozo',
    pinTitle: 'SaaS Product digital marketing agency in Hyderabad | iBrandLabs',
    look:
      'کلاژِ روشن و شلوغ: اینستاگرام و آیکون‌های شبکه‌های اجتماعی شناور، نمودارِ آبی، کارتِ پروفایل، بعد iMac و آیفون با سایتِ نمونه و در آخر لوگوی رنگی («KNOVATEK») روی پس‌زمینه‌ی آبیِ کم‌رنگ. پرانرژی و سریع.',
    usage: 'تبلیغِ آژانس، ویدیوی معرفیِ خدمات، پستِ اینستاگرام.',
    capabilities: [
      'صحنه‌ی «بولت‌ها» برای سه خدمت',
      'صحنه‌ی «شبکه‌ی اجتماعی» با چیدمانِ کارت برای قابِ پایانی',
      'ورودِ «از چپ» و پله‌ای',
      'کپشن و هشتگ برای قابِ آخر',
    ],
    needs: ['سه خدمت', 'نام و لوگوی برند'],
    shape: 'vert',
    easing: 'snappy',
    make: digitalAgency,
  },
  {
    id: 'mg-counter-wave',
    name: 'شمارنده و موجِ صدا',
    video: '26_VID_20261215_000638_417.mp4',
    pin: 'https://pin.it/39djKIYfq',
    pinTitle: 'Rekha Motion | Counters animation ui, Stats animation, Content video',
    look:
      'کرمِ روشن، تیترِ سیاهِ درشت و یک موجِ صدا با میله‌های نارنجی که با حرف بالا و پایین می‌رود؛ عددِ «۱۰٬۰۰۰» در یک کارتِ سفید با ردیفِ تماس‌ها (پاسخ داده، قطع، خرید) و درصدِ تبدیل. ریتم: عدد → موج → جملهٔ کوتاه.',
    usage: 'تبلیغِ هوشِ مصنوعیِ صوتی، گزارشِ تماس، ویدیوی متریک‌محور.',
    capabilities: [
      'شمارشِ صعودیِ عددها (parts.value.emphasis)',
      'نمودارِ خطیِ ریتمیک برای همان موج',
      'ورودِ «کوبش» برای عددِ بزرگ',
      'دو پرده: عدد، بعد نمودار',
    ],
    needs: ['سه عدد با واحد', 'یک نسبتِ کلیدی'],
    shape: 'vert',
    easing: 'snappy',
    make: counterWave,
  },
  {
    id: 'mg-live-dashboard',
    name: 'داشبوردِ زنده',
    video: '06_Professional_UI_Infographic_Dashboard_Animations_with_Data_Charts.mp4',
    pin: 'https://pin.it/1f9tgOtw6',
    pinTitle: 'Investment ads [Video]',
    look:
      'پس‌زمینه‌ی سفید با کارت‌های رابطِ کاربری: نمودارِ ستونیِ آبی-سرمه‌ای، دوناتِ ۸۹٪، کارت‌های مالی ($60,500 / $7,403) و نمودارِ خطی؛ بعد کارتِ «Pending Approval» که با پنل‌های کشویی جابه‌جا می‌شود. تمیز، شرکتی و دقیق.',
    usage: 'معرفیِ پنلِ SaaS، گزارشِ مالی، ویدیوی محصول برای لینکدین.',
    capabilities: [
      'صحنه‌ی «شاخص‌ها» با سه کارتِ داده',
      'شمارشِ صعودی با واحدِ دلاری',
      'ورودِ پله‌ای ۰٫۲۶ برای حسِ بارگذاریِ پنل',
      'فلشِ روند روی هر کارت',
    ],
    needs: ['سه شاخص با واحد', 'یکی-دو عددِ روند'],
    shape: 'vert',
    easing: 'smooth',
    make: liveDashboard,
  },
  {
    id: 'mg-hex-infographic',
    name: 'اینفوگرافیکِ شش‌ضلعی',
    video: '20_VID_20261214_232733_054.mp4',
    pin: 'https://pin.it/6JO2idDN2',
    pinTitle: 'Creative infographic posters | Informational poster with text',
    look:
      'سفیدِ خالی با قابِ نازک؛ اول «مخاطبِ تو» با سه آیکونِ آدم، بعد سه شش‌ضلعیِ آبی که با خط به برچسب‌ها وصل‌اند («از دست دادنِ سرنخ/شتاب/فرصت»)، بعد قرص‌های رنگی (قرمز/سفید) با کلماتِ کوتاه، و آخر یک جمله‌ی درشت با دایره‌ی نارنجی دورِ کلمهٔ آخر.',
    usage: 'اینفوگرافیکِ تک‌قابی، پستِ آموزشی، جمع‌بندیِ گزارش.',
    capabilities: [
      'صحنه‌ی «سازمانی» با سه گرهِ بی‌اتصال (شش‌ضلعی‌ها)',
      'ثبتِ ۰٫۵۵ ثانیه بین گره‌ها',
      'صحنه‌ی «نقل‌قول» برای جملهٔ آخر',
      'حرکتِ «بزرگ‌شدن» برای گره‌ها',
    ],
    needs: ['سه هزینه/فایده', 'یک کلمه‌ی کلیدیِ پایانی'],
    shape: 'square',
    easing: 'gentle',
    make: hexInfographic,
  },
  {
    id: 'mg-minimal-calendar',
    name: 'تقویمِ مینیمال',
    video: '09_VID_20261205_023338_425.mp4',
    pin: 'https://pin.it/3bttXM0I9',
    pinTitle: 'Download After Effects Project Files Built for Video Editors',
    look:
      'سفیدِ مطلق با حروفِ ریز؛ یک تقویمِ کوچک (۲۰۱۹) در گوشه، چند عددِ آبیِ انتخاب‌شده، و جمله‌های کوتاهِ توضیح در سه ستون. تقریباً بدونِ حرکت؛ همه‌چیز روی خوانایی و فضای خالی سوار است.',
    usage: 'تبلیغِ قالبِ تدوین، آموزشِ ابزار، ویدیوی «قابلیتِ تازه».',
    capabilities: [
      'صحنه‌ی «گزارش» با چیدمانِ بازه‌ی زمانی',
      'سه ردیفِ کوتاه با تیک',
      'حرکتِ محوِ آرام، بدونِ پرش',
      'مدتِ ۸ ثانیه برای خواندنِ راحت',
    ],
    needs: ['بازه‌ی زمانی', 'دو-سه قابلیتِ کوتاه'],
    shape: 'wide',
    easing: 'gentle',
    make: minimalCalendar,
  },
  {
    id: 'mg-trend-montage',
    name: 'مونتاژِ ترندها',
    video: '12_VID_20261205_023924_461.mp4',
    pin: 'https://pin.it/3evZP37ai',
    pinTitle: 'Motion design trends | Motion graphics gif, Motion graphics tutorial, App',
    look:
      'پس‌زمینه‌ی سیاه؛ تیترِ سفیدِ درشت («موشنِ درست بساز») که با برشِ سریع عوض می‌شود، بعد عددِ خیلی درشتِ سفید با کسریِ کوچک زیرش و کارتِ «Black Friday». برش‌های کوتاه، کنتراستِ حداکثری، بدونِ تصویرِ واقعی.',
    usage: 'شورتِ آموزشی، معرفیِ ترند، تبلیغِ فصلی (بلک‌فرایدی).',
    capabilities: [
      'صحنه‌ی «عنوان» سیاه با تیترِ سفید',
      'صحنه‌ی «بولت‌ها» با سه ترند',
      'حرکتِ «کوبش» و «از چپ»',
      'دو پرده‌ی کوتاه، برشِ سریع',
    ],
    needs: ['یک تیترِ سه‌کلمه‌ای', 'سه ترند'],
    shape: 'vert',
    easing: 'snappy',
    make: trendMontage,
  },
  {
    id: 'mg-ai-time-saver',
    name: 'صرفه‌جوییِ زمان با AI',
    video: '35_VID_20261215_001903_649.mp4',
    pin: null,
    look:
      'سفیدِ روشن با خطِ نقطه‌چین؛ تصویرهای ایزومتریکِ سه‌بعدی (میز، گوشی، نمودار) که روی صفحه شناورند؛ تیترِ سیاه با یک عبارتِ **هایلایتِ زردِ ماژیکی** («تا ۸۰٪ زمان کمتر») و پنلِ کوچکِ داده با دکمه‌های Contact/Message/Email. حسِ «مدرکِ داخلی».',
    usage: 'کیس‌استادیِ AI، ویدیوی بهره‌وری، اسلایدِ نتایجِ پروژه.',
    capabilities: [
      'صحنه‌ی «شاخص‌ها» با شمارشِ درصد',
      'صحنه‌ی «بولت‌ها» برای سه قدم',
      'ورودِ «از پایین» با ریتمِ ۰٫۳',
      'مدتِ ۱۴ ثانیه در دو پرده',
    ],
    needs: ['یک عددِ نتیجه', 'سه قدمِ روش'],
    shape: 'vert',
    easing: 'smooth',
    make: aiTimeSaver,
  },
  {
    id: 'mg-kinetic-loop',
    name: 'تایپوگرافیِ لوپ',
    video: '32_VID_20261215_001220_906.mp4',
    pin: null,
    look:
      'رابطِ روشنِ گوشی (یادداشت با تیترِ «ایده»)، بعد جمله‌ی «بگذار تکرار کنند» که چند بار و هر بار درشت‌تر و پررنگ‌تر تکرار می‌شود؛ برشِ خیلی سریع بین قاب‌ها، تایپِ سیاهِ سنگین روی سفید.',
    usage: 'قلابِ کوتاه، ویدیوی برند، محتوای «یک جمله» در ریلز.',
    capabilities: [
      'صحنه‌ی «عنوان» با تیترِ کوتاه و kicker',
      'صحنه‌ی «نقل‌قول» برای جملهٔ لوپ',
      'حرکتِ «کوبش» برای تکرار',
      'مدتِ کوتاهِ ۵–۶ ثانیه در هر پرده',
    ],
    needs: ['یک جملهٔ کوتاهِ تکراری', 'یک تصویرِ رابط (اختیاری)'],
    shape: 'vert',
    easing: 'dramatic',
    make: kineticLoop,
  },
  {
    id: 'mg-voice-search',
    name: 'جست‌وجوی صوتی',
    video: '10_VID_20261205_023727_896.mp4',
    pin: null,
    look:
      'پس‌زمینه‌ی تیره با رابطِ جست‌وجو؛ قرص‌های سفیدِ کوتاه («جست‌وجو» و پیشنهادها) که یکی‌یکی می‌آیند، حلقه/نوارِ صدا و آیکونِ میکروفن؛ تایپِ سفید روی تیره و تأکیدِ روشن.',
    usage: 'معرفیِ دستیارِ صوتی، ویدیوی قابلیتِ اپ، تبلیغِ جست‌وجو.',
    capabilities: [
      'صحنه‌ی «بولت‌ها» با سه خطِ کوتاه',
      'ورودِ «از پایین» با ریتمِ ۰٫۳۲',
      'مدتِ ۸ ثانیه',
      'تیترِ دو‌بخشی',
    ],
    needs: ['سه قابلیتِ کوتاه', 'یک جملهٔ تیتر'],
    shape: 'vert',
    easing: 'smooth',
    make: voiceSearch,
  },
  {
    id: 'mg-section-slides',
    name: 'اسلایدهای شماره‌دار',
    video: '08_VID_20261205_023215_188.mp4',
    pin: null,
    look:
      'آبیِ یکدستِ روشن با شماره‌ی درشتِ سفید وسطِ قاب (۰۱، ۰۲، ۰۳، ۰۴) و یک خطِ نازک؛ هر اسلاید یک شماره، بدونِ تصویر. ساده‌ترین شکلِ جداکننده‌ی بخش‌ها.',
    usage: 'جداکننده‌ی بخش در ارائه، اسلایدِ «فصلِ بعد»، ویدیوی آموزشیِ بلند.',
    capabilities: [
      'صحنه‌ی «عنوان» با kickerِ شماره',
      'حرکتِ محوِ آرام',
      'مدتِ کوتاهِ ۴ ثانیه برای هر بخش',
      'ترکیبِ دو صحنه: جداکننده + محتوا',
    ],
    needs: ['شماره و نامِ بخش', 'دو-سه خطِ محتوا'],
    shape: 'wide',
    easing: 'gentle',
    make: sectionSlides,
  },
];

/** نمونه‌هایی که ویدیوی مرجعشان با اطمینان به یک پین رسیده است */
export const PIN_CONFIRMED_EXAMPLES = MOTION_EXAMPLES.filter((item) => item.pin);

export function findMotionExample(id: string): MotionExample | undefined {
  return MOTION_EXAMPLES.find((item) => item.id === id);
}
