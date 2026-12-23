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
import { defaultNewspaper } from './newspaper';
import { DEFAULT_CLIP } from './clip';
import { makeOrgNode } from './org';
import { DEFAULT_SPATIAL, normalizeSpatial } from './spatial';
import { normalizeTypeStyle } from './typography';
import type { TypeStyle } from './typography';
import { STYLE_OF_EXAMPLE } from './motionStyles';
import type { SceneAnim, ChoreoOrder } from './anim';
import type {
  BulletsScene,
  ChartScene,
  ClipScene,
  HighlightScene,
  OrgScene,
  SpatialScene,
  TableScene,
  QuoteScene,
  ReportScene,
  NewspaperScene,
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
  /**
   * فایلِ مرجع در برنچِ refs-videos؛ `''` = این نمونه از یک **سبک** آمده و
   * ویدیوی مشخصی ندارد (ارجاعش در `ref` است).
   */
  video: string;
  /** ارجاعِ بصری برای نمونه‌های سبک‌محور (برگهٔ تامبنیل + توصیفِ کوتاه) */
  ref?: string;
  /** شناسهٔ سبک در `src/lib/motionStyles.ts` (پوسته، لهجه، تایپ، حسِ حرکت) */
  style: string;
  /** پینِ Pinterest؛ `null` = نسبتِ این ویدیو به آن پین تأیید نشده */
  pin: string | null;
  /** عنوانِ خوانده‌شده از پین (اگر pin پر است) */
  pinTitle?: string;
  /**
   * قطعیتِ نگاشتِ ویدیو به پین (۲٫۳٫۱):
   * `confirmed` = خودِ محتوای ویدیو گواه است (متن/لوگو/عدد)،
   * `likely` = از موضوع و سبک، حدسِ قوی؛ باید کاربر تأیید کند.
   */
  match?: 'confirmed' | 'likely';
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
/* ۱۳ — تمرینِ مصاحبه (چت)                                              */
/* ------------------------------------------------------------------ */

const interviewChat = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'ده هزار نفر تمرین کردند',
      subtitle: 'مصاحبه، بدونِ استرس',
      narration: 'بیش از ده هزار نفر این تمرین را رفته‌اند؛ نوبتِ توست.',
      duration: 6,
      stats: [
        counting({ label: 'تمرین‌کننده', value: '۱۰٬۰۰۰', hint: 'نفر', icon: 'users', trend: 'up', delta: '۲۰٪' }),
        counting({ label: 'مصاحبهٔ آزاد', value: '۳', hint: 'در هفته', icon: 'bolt', trend: 'flat', delta: '۰' }),
        counting({ label: 'بازخورد', value: '۲', hint: 'دقیقه‌ای', icon: 'check', trend: 'up', delta: '۱۰۰٪' }),
      ],
    }),
    'up',
    0.3,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه قدمِ تمرین',
      subtitle: 'همان چیزی که در صفحه می‌بینی',
      narration: 'یک سؤال، یک جواب، یک بازخورد.',
      duration: 7,
      bullets: ['سؤال می‌آید: «از خودت بگو»', 'جوابت را می‌گویی', 'بازخورد و نوبتِ بعدی'],
    }),
    'up',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۴ — دورهٔ شش‌ماهه (CTA)                                             */
/* ------------------------------------------------------------------ */

const courseCta = (): Scene[] => [
  motion(
    make<OrgScene>('org', {
      title: 'چهار دلیل برای این دوره',
      subtitle: 'دورهٔ شش‌ماههٔ داده',
      narration: 'چهار دلیل روی چهار برگه: شغل، آینده، بازارِ جهانی و حقوق.',
      duration: 9,
      org: {
        nodes: [
          { id: 'c1', title: 'شغلِ پرتقاضا', detail: 'بازارِ کار', mediaId: null, parentId: null },
          { id: 'c2', title: 'آینده با AI', detail: 'مهارتِ روز', mediaId: null, parentId: 'c1' },
          { id: 'c3', title: 'فرصتِ جهانی', detail: 'دورکاری', mediaId: null, parentId: 'c1' },
          { id: 'c4', title: 'حقوقِ جذاب', detail: 'بازگشتِ سرمایه', mediaId: null, parentId: 'c1' },
        ],
        direction: 'vertical',
        links: true,
        beat: 0.5,
        boxW: 0.5,
        boxH: 0.12,
        manual: false,
        exit: true,
      },
    }),
    'up',
    0.3,
  ),
  motion(
    make<TitleScene>('title', {
      title: 'همین حالا تماس بگیر',
      subtitle: 'ظرفیتِ هر دوره محدود است',
      kicker: 'قدمِ بعدی',
      narration: 'قابِ آخر: یک دعوتِ روشن، بدونِ حاشیه.',
      duration: 4,
    }),
    'punch',
    0.26,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۵ — نمونه‌کارِ فول‌استک                                              */
/* ------------------------------------------------------------------ */

const portfolioChips = (): Scene[] => [
  motion(
    make<BulletsScene>('bullets', {
      title: 'از فول‌استک تا ایجنت',
      subtitle: 'چهار نوع محصول',
      narration: 'چهار چیزی که می‌سازیم: پلتفرم، اپ، افزونه و ایجنت.',
      duration: 8,
      bullets: ['پلتفرمِ B2B SaaS', 'اپ موبایل', 'افزونهٔ کروم', 'ایجنتِ هوشِ مصنوعی'],
    }),
    'up',
    0.32,
  ),
  motion(
    make<SocialScene>('social', {
      title: 'قابِ نمونه‌کار',
      subtitle: 'کارتِ امنیت + داشبورد',
      narration: 'نمونه‌کار، بعد لوگو.',
      duration: 6,
      social: {
        layout: 'card',
        platform: 'linkedin',
        author: 'Somion Studio',
        handle: 'somion.studio',
        avatarId: null,
        imageId: null,
        caption: 'چهار محصول، یک تیم.',
        hashtags: ['saas', 'fullstack'],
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
/* ۱۶ — تایپوگرافیِ روزنامه‌ای                                            */
/* ------------------------------------------------------------------ */

const newspaperKinetic = (): Scene[] => [
  motion(
    make<NewspaperScene>('newspaper', {
      title: 'دانش، پایهٔ آینده',
      subtitle: 'تیترِ روزنامه‌ای با هایلایت',
      narration: 'تیترِ روزنامه‌ای، کلماتِ هایلایت‌شده و یک نتیجهٔ روشن.',
      duration: 8,
      newspaper: {
        ...defaultNewspaper(),
        kicker: 'تیترِ اول',
        dateline: 'پرونده‌ی آموزش · آذر ۱۴۰۴',
        lead:
          'در بازارِ سختِ امروز، شرکت‌های بزرگ راه‌های تازه‌ای برای ماندن پیدا کرده‌اند؛ ' +
          'ولی درسِ مشترکِ همه یک چیز است: تمرینِ منظم، پایهٔ دانش را می‌سازد.',
        caption: 'کلاسِ تمرین؛ عکسِ آرشیو.',
      },
    }),
    'fade',
    0.3,
  ),
  motion(
    make<StatsScene>('stats', {
      title: 'نتیجه، در سه عدد',
      subtitle: 'همان پیام، این بار با داده',
      narration: 'سه عدد که پیام را می‌بندد.',
      duration: 6,
      stats: [
        counting({ label: 'دانش‌آموز', value: '۲۴۰۰', hint: 'نفر', icon: 'users', trend: 'up', delta: '۱۵٪' }),
        counting({ label: 'قبولی', value: '۹۲', hint: 'درصد', icon: 'check', trend: 'up', delta: '۶٪' }),
        counting({ label: 'رشدِ بازار', value: '۴٫۸', hint: 'درصد', icon: 'chart', trend: 'up', delta: '۱٪' }),
      ],
    }),
    'up',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */


/* ================================================================== */
/* بخشِ ۲٫۵٫۰ — «سبک‌ها»: نمونه‌هایی برای سلیقه‌های مختلف               */
/*                                                                    */
/* خواستهٔ کاربر: «انواع و مختلف و سلیقه‌های مختلف را پوشش بدیم… از     */
/* CapCut هم الگو بگیر». هر نمونهٔ زیر یک سبک دارد (پوسته + رنگ لهجه +  */
/* تایپ) و از خانواده‌های بصریِ همان ۴۱ ویدیو آمده است.               */
/* ================================================================== */

/** پکِ تایپوگرافیِ ریتمیک روی همین صحنه (کلمه‌به‌کلمه، خط‌به‌خط، زیرخط) */
function typed<T extends Scene>(scene: T, style: TypeStyle): T {
  return { ...scene, typeStyle: normalizeTypeStyle(style) };
}

/* --- ۱۷. نئونِ شبانه: تیترِ کلمه‌به‌کلمه + جملهٔ پایانی --------------- */
const neonWords = (): Scene[] => [
  typed(
    motion(
      make<TitleScene>('title', {
        title: 'یک ایده، سه کلمه',
        subtitle: 'بیشتر از این، کسی نمی‌خوانَد',
        kicker: 'شورتِ آموزشی',
        narration: 'یک ایده را در سه کلمه بگو؛ بیشتر از این، کسی نمی‌خواند.',
        duration: 5,
      }),
      'punch',
      0.2,
    ),
    { reveal: 'words', spring: 0.6, stagger: 0.2, guide: 'none' },
  ),
  motion(
    make<QuoteScene>('quote', {
      quote: 'سه ثانیهٔ اول، تمامِ ویدیو است.',
      author: 'قاعدهٔ شورت',
      narration: 'سه ثانیهٔ اول، تمامِ ویدیو است.',
      duration: 6,
    }),
    'fade',
    0.42,
  ),
];

/* --- ۱۸. طلا روی سیاه: تیترِ سینمایی + حلقهٔ درصدِ شمارشی ------------ */
const goldArc = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'یک برند، یک کمان',
      subtitle: 'از سکوت تا شناخته‌شدن',
      kicker: 'ویرایشِ لوکس',
      narration: 'برند از سکوت شروع می‌شود و با یک نشانه شناخته می‌شود.',
      duration: 6,
    }),
    'fade',
    0.5,
  ),
  motion(
    make<ChartScene>('chart', {
      title: 'سهمِ بازار در دو سال',
      subtitle: 'حلقهٔ درصد با شمارشِ صعودی',
      narration: 'سهمِ ما از بازار در دو سال به چهل‌و‌دو درصد رسید.',
      duration: 7,
      chart: {
        chartType: 'donut',
        unit: '٪',
        showValues: true,
        rhythm: true,
        items: [
          { label: 'سهمِ ما', value: '۴۲', icon: 'chart', trend: 'up', delta: '۱۲٪' },
          { label: 'رقیبِ اول', value: '۳۱', icon: 'chart', trend: 'down', delta: '۴٪' },
          { label: 'بقیه', value: '۲۷', icon: 'globe' },
        ],
      },
    }),
    'zoom',
    0.38,
  ),
];

/* --- ۱۹. سوئیسِ کاغذی: فهرستِ تایپ‌شونده + جدولِ مقایسه ------------- */
const swissIndex = (): Scene[] => [
  typed(
    {
      ...motion(
        make<BulletsScene>('bullets', {
          title: 'سه چیزِ کم، سه چیزِ زیاد',
          subtitle: 'قاعدهٔ حذف',
          bullets: ['یک پیام، نه پنج پیام', 'یک عدد، نه ده عدد', 'یک رنگ، نه هفت رنگ'],
          narration: 'قاعده ساده است: یک پیام، یک عدد، یک رنگ.',
          duration: 7,
        }),
        'left',
        0.3,
      ),
      textEffect: 'typewriter',
    },
    { reveal: 'lines', spring: 0.1, stagger: 0.08, guide: 'underline' },
  ),
  motion(
    make<TableScene>('table', {
      title: 'پیش و پسِ حذف',
      subtitle: 'همان محتوا، دو روایت',
      narration: 'با حذفِ نیمی از متن، زمانِ خواندن نصف شد و یادآوری بالا رفت.',
      duration: 8,
      table: {
        columns: ['شاخص', 'قبل', 'بعد'],
        rows: [
          ['زمانِ خواندن', '۵۴ ثانیه', '۲۶ ثانیه'],
          ['نرخِ تمام‌دیدن', '۳۸٪', '۷۱٪'],
          ['یادآوریِ پیام', '۲۲٪', '۴۹٪'],
        ],
        caption: 'نمونهٔ داخلی · مخاطب: ۱٬۲۰۰ نفر',
        emphasizeRow: 1,
        zebra: false,
      },
    }),
    'up',
    0.34,
  ),
];

/* --- ۲۰. آبیِ شرکتی: نمودار + سه قدمِ شماره‌دار ---------------------- */
const skySteps = (): Scene[] => {
  const root = makeOrgNode('درخواست', null);
  const one = makeOrgNode('بررسی', root.id, { detail: '۱ روز' });
  const two = makeOrgNode('تأیید', root.id, { detail: '۲ روز' });
  const three = makeOrgNode('تحویل', root.id, { detail: '۳ روز' });
  return [
    motion(
      make<ChartScene>('chart', {
        title: 'سه خدمت، سه سهم',
        subtitle: 'سهمِ هر خدمت از درآمد',
        narration: 'سه خدمت، سه سهمِ روشن از درآمد.',
        duration: 7,
        chart: {
          chartType: 'bar',
          unit: '٪',
          showValues: true,
          rhythm: true,
          items: [
            { label: 'پشتیبانی', value: '۴۶', icon: 'users', trend: 'up', delta: '۶٪' },
            { label: 'استقرار', value: '۳۴', icon: 'bolt', trend: 'up', delta: '۳٪' },
            { label: 'آموزش', value: '۲۰', icon: 'star', trend: 'flat' },
          ],
        },
      }),
      'right',
      0.3,
    ),
    motion(
      make<OrgScene>('org', {
        title: 'از درخواست تا تحویل',
        subtitle: 'شش روز، سه قدم',
        narration: 'هر درخواست در شش روز از سه قدم می‌گذرد.',
        duration: 8,
        org: {
          nodes: [root, one, two, three],
          direction: 'horizontal',
          links: true,
          beat: 1.2,
          boxW: 0.2,
          boxH: 0.22,
          manual: false,
          exit: false,
        },
      }),
      'up',
      0.42,
    ),
  ];
};

/* --- ۲۱. پاپِ رنگی: کارت‌های رنگی + استیکر + قابِ سوشال -------------- */
const candySticker = (): Scene[] => [
  {
    ...motion(
      make<StatsScene>('stats', {
        title: 'سه عددِ شیرین',
        subtitle: 'فروشِ آخر هفته',
        narration: 'سه عدد که آخر هفته را ساخت: سی درصد تخفیف، دو هزار سفارش، نود درصد رضایت.',
        duration: 7,
        stats: [
          {
            label: 'تخفیف',
            value: '۳۰٪',
            hint: 'تا پایانِ جمعه',
            icon: 'star',
            tint: 'rgba(255,77,141,0.16)',
            trend: 'up',
            delta: '۵٪',
          },
          {
            label: 'سفارش',
            value: '۲٬۱۰۰',
            hint: 'در دو روز',
            icon: 'box',
            tint: 'rgba(124,92,255,0.16)',
            trend: 'up',
            delta: '۱۸٪',
          },
          {
            label: 'رضایت',
            value: '۹۴٪',
            hint: 'نظرسنجیِ خرید',
            icon: 'check',
            tint: 'rgba(255,196,61,0.18)',
          },
        ],
      }),
      'zoom',
      0.24,
    ),
    overlays: [
      {
        id: 'ovl-candy-sticker',
        kind: 'callout',
        title: 'فقط تا جمعه',
        value: '۳۰٪',
        body: 'کدِ POP30',
        x: 0.82,
        y: 0.24,
        side: 'end',
        scale: 1.05,
        rotate: -7,
        anim: 'pop',
      },
    ],
  },
  motion(
    make<SocialScene>('social', {
      title: 'همین را پست کن',
      subtitle: '',
      narration: 'همین کارت را با همان سه عدد پست کن.',
      duration: 7,
      social: {
        layout: 'story',
        platform: 'instagram',
        author: 'فروشگاهِ پاپ',
        handle: '@pop.shop',
        avatarId: null,
        imageId: null,
        caption: 'سه روز، سه عدد، یک کدِ تخفیف.',
        hashtags: ['#تخفیف', '#پاپ', '#آخر_هفته'],
        likes: '۳٬۴۰۰',
        comments: '۲۱۰',
        shares: '۵۶۰',
        verified: true,
      },
    }),
    'zoom',
    0.3,
  ),
];

/* --- ۲۲. سبزِ اکو: سه ستون + عددهای شمارشی ------------------------- */
const ecoPillars = (): Scene[] => {
  const root = makeOrgNode('اثرِ ما', null);
  const water = makeOrgNode('آب', root.id, { detail: '۴۲٪ کمتر' });
  const waste = makeOrgNode('پسماند', root.id, { detail: '۳۱٪ کمتر' });
  const carbon = makeOrgNode('کربن', root.id, { detail: '۱۸٪ کمتر' });
  return [
    motion(
      make<OrgScene>('org', {
        title: 'سه ستونِ اثر',
        subtitle: 'اندازه‌گیری‌شده، نه ادعاشده',
        narration: 'اثرِ ما سه ستون دارد و هر سه اندازه‌گیری می‌شود.',
        duration: 8,
        org: {
          nodes: [root, water, waste, carbon],
          direction: 'vertical',
          links: true,
          beat: 1.3,
          boxW: 0.22,
          boxH: 0.22,
          manual: false,
          exit: false,
        },
      }),
      'up',
      0.32,
    ),
    motion(
      make<StatsScene>('stats', {
        title: 'نتیجه در یک سال',
        subtitle: 'نسبت به پارسال',
        narration: 'در یک سال، چهل‌و‌دو درصد آب کمتر و سی‌و‌یک درصد پسماند کمتر.',
        duration: 7,
        stats: [
          { label: 'آب', value: '۴۲٪', hint: 'کمتر', icon: 'globe', parts: { value: { enter: 'fade', delay: 0.1, duration: 0.6, emphasis: 'count' } } },
          { label: 'پسماند', value: '۳۱٪', hint: 'کمتر', icon: 'box', parts: { value: { enter: 'fade', delay: 0.15, duration: 0.6, emphasis: 'count' } } },
          { label: 'کربن', value: '۱۸٪', hint: 'کمتر', icon: 'bolt', parts: { value: { enter: 'fade', delay: 0.2, duration: 0.6, emphasis: 'count' } } },
        ],
      }),
      'fade',
      0.4,
    ),
  ];
};

/* --- ۲۳. شامپاینیِ لوکس: منوی قیمت + جملهٔ پایانی -------------------- */
const luxeMenu = (): Scene[] => [
  motion(
    make<TableScene>('table', {
      title: 'منوی پاییز',
      subtitle: 'سه تجربه، یک میز',
      narration: 'منوی پاییز سه تجربه دارد؛ قیمت‌ها برای هر نفر است.',
      duration: 8,
      table: {
        columns: ['تجربه', 'شامل', 'قیمت'],
        rows: [
          ['کوتاه', 'سه دوره · ۴۵ دقیقه', '۹۸۰ هزار'],
          ['کامل', 'پنج دوره · ۹۰ دقیقه', '۱٫۴ میلیون'],
          ['خصوصی', 'هفت دوره · میزِ جدا', '۲٫۶ میلیون'],
        ],
        caption: 'قیمت‌ها برای هر نفر · رزرو از دو روز قبل',
        emphasizeRow: 1,
        zebra: true,
      },
    }),
    'fade',
    0.44,
  ),
  motion(
    make<QuoteScene>('quote', {
      quote: 'آهسته آمدن، بخشی از تجربه است.',
      author: 'سرآشپز',
      narration: 'آهسته آمدن، بخشی از تجربه است.',
      duration: 6,
    }),
    'fade',
    0.5,
  ),
];

/* --- ۲۴. پاستیلِ رؤیایی: کارت‌های شناورِ سه‌بعدی + قابِ پایانی ------- */
const pastelDepth = (): Scene[] => [
  motion(
    make<SpatialScene>('spatial', {
      title: 'سه چیز، یک قاب',
      subtitle: 'کارت‌های شناور با عمقِ واقعی',
      narration: 'سه کارت در فضا شناورند و یکی‌یکی جلو می‌آیند.',
      duration: 9,
      spatial: normalizeSpatial({
        ...DEFAULT_SPATIAL,
        items: DEFAULT_SPATIAL.items.slice(0, 3).map((item, index) => ({
          ...item,
          title: ['امنیت', 'سرعت', 'سادگی'][index] ?? item.title,
          value: ['۹۹٫۹٪', '۰٫۸ ثانیه', '۲ کلیک'][index] ?? item.value,
          note: ['بدون قطعی', 'میانگینِ پاسخ', 'تا اولین نتیجه'][index] ?? item.note,
          kind: 'card' as const,
        })),
      }),
    }),
    'zoom',
    0.34,
  ),
  motion(
    make<TitleScene>('title', {
      title: 'نرم، روشن، بی‌سر‌و‌صدا',
      subtitle: 'همان اپ، حسِ تازه',
      kicker: 'نسخهٔ ۳',
      narration: 'همان اپ، با حسِ تازه.',
      duration: 5,
    }),
    'rise',
    0.4,
  ),
];

/* --- ۲۵. کلاژِ کاغذی: جمله با کلمهٔ هایلایت + سه یادداشت ------------- */
const retroNote = (): Scene[] => [
  motion(
    make<HighlightScene>('highlight', {
      title: 'یک جمله، یک کلمهٔ کلیدی',
      subtitle: 'روشِ کاغذی',
      narration: 'در هر جمله یک کلمه را هایلایت کن؛ همان می‌ماند.',
      duration: 8,
      highlight: {
        text: 'مخاطب جمله را فراموش می‌کند، اما کلمهٔ هایلایت‌شده را به یاد می‌آورد.',
        phrase: 'کلمهٔ هایلایت‌شده',
        mediaId: null,
        motion: 'zoom-in',
        tilt: 0.16,
        intensity: 0.8,
      },
    }),
    'fade',
    0.4,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه یادداشتِ حاشیه',
      subtitle: '',
      bullets: ['جمله را کوتاه کن', 'یک کلمه را برجسته کن', 'بقیه را محو کن'],
      narration: 'جمله را کوتاه کن، یک کلمه را برجسته کن، بقیه را محو کن.',
      duration: 7,
    }),
    'up',
    0.32,
  ),
];

/* --- ۲۶. کپشنِ کلمه‌به‌کلمه (الگوی CapCut) -------------------------- */
const karaokeCaption = (): Scene[] => [
  motion(
    make<ClipScene>('clip', {
      title: 'روی ویدیو، زیرنویسِ زنده',
      subtitle: 'هر کلمه سرِ وقتش روشن می‌شود',
      narration: 'زیرنویسِ کلمه‌به‌کلمه روی ویدیوی خودت.',
      duration: 12,
      clip: {
        ...DEFAULT_CLIP,
        speaker: 'خودت',
        source: 'ویدیوی پشت‌صحنه',
        karaoke: true,
        cues: [
          { text: 'ما از یک میز شروع کردیم', start: 0, end: 2.4 },
          { text: 'و به یک تیم رسیدیم', start: 2.4, end: 4.8 },
          { text: 'هر هفته، یک قدمِ کوچک', start: 4.8, end: 7.2 },
          { text: 'همین شد روشِ کارِ ما', start: 7.2, end: 9.6 },
        ],
      },
    }),
    'fade',
    0.36,
  ),
  typed(
    motion(
      make<TitleScene>('title', {
        title: 'زیرنویس را روشن کن',
        subtitle: 'بی‌صدا هم فهمیده می‌شود',
        kicker: 'الگوی CapCut',
        narration: 'زیرنویس را روشن کن تا بی‌صدا هم فهمیده شود.',
        duration: 5,
      }),
      'punch',
      0.22,
    ),
    { reveal: 'words', spring: 0.55, stagger: 0.16, guide: 'none' },
  ),
];

/* --- ۲۷. سرمه‌ایِ سلطنتی: تیترِ افتتاح + سه بندِ خط‌به‌خط ------------ */
const royalTeaser = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'شبِ افتتاح',
      subtitle: 'درِ سالن، ساعتِ هشت',
      kicker: 'دعوتِ رسمی',
      narration: 'شبِ افتتاح، ساعتِ هشت، درِ سالن.',
      duration: 6,
    }),
    'fade',
    0.5,
  ),
  typed(
    motion(
      make<BulletsScene>('bullets', {
        title: 'سه چیز که می‌بینی',
        subtitle: '',
        bullets: ['نورِ خطی روی دیوار', 'میزِ بلندِ پذیرایی', 'ده دقیقه گفت‌وگو'],
        narration: 'نورِ خطی، میزِ بلند، و ده دقیقه گفت‌وگو.',
        duration: 7,
      }),
      'up',
      0.34,
    ),
    { reveal: 'lines', spring: 0.2, stagger: 0.12, guide: 'underline' },
  ),
];

export const MOTION_EXAMPLES: MotionExample[] = [
  {
    id: 'mg-crm-six-weeks',
    style: 'corporate-sky',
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
    match: 'confirmed',
    make: crmSixWeeks,
  },
  {
    id: 'mg-seo-intent',
    style: 'swiss-paper',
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
    match: 'confirmed',
    make: seoIntentFunnel,
  },
  {
    id: 'mg-world-money',
    style: 'cinema-mono',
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
    match: 'confirmed',
    make: worldMoneyMap,
  },
  {
    id: 'mg-typo-poster',
    style: 'retro-paper',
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
    match: 'confirmed',
    make: typoPoster,
  },
  {
    id: 'mg-nobody-wants',
    style: 'swiss-paper',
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
    match: 'confirmed',
    make: nobodyWants,
  },
  {
    id: 'mg-data-endpoints',
    style: 'swiss-paper',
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
    style: 'pop-candy',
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
    match: 'confirmed',
    make: digitalAgency,
  },
  {
    id: 'mg-counter-wave',
    style: 'retro-paper',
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
    match: 'confirmed',
    make: counterWave,
  },
  {
    id: 'mg-live-dashboard',
    style: 'corporate-sky',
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
    match: 'confirmed',
    make: liveDashboard,
  },
  {
    id: 'mg-hex-infographic',
    style: 'corporate-sky',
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
    match: 'confirmed',
    make: hexInfographic,
  },
  {
    id: 'mg-minimal-calendar',
    style: 'swiss-paper',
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
    match: 'confirmed',
    make: minimalCalendar,
  },
  {
    id: 'mg-trend-montage',
    style: 'cinema-mono',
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
    match: 'confirmed',
    make: trendMontage,
  },
  {
    id: 'mg-interview-chat',
    style: 'vapor-pastel',
    name: 'تمرینِ مصاحبه با چت',
    video: '39_VID_20261215_005846_420.mp4',
    pin: 'https://pin.it/2prUQRV8O',
    pinTitle: 'Turn clicks into conversations that matter.',
    match: 'confirmed',
    look:
      'گرادیانِ روشنِ سفید تا آبی-سبزِ محو؛ حباب‌های چتِ گرد که یکی‌یکی می‌آیند («از خودت بگو»، «من اپ‌های فول‌استک با جاوا می‌سازم»)، قرص‌های رنگیِ وضعیت (سبزِ «انجام شد»، بنفشِ «رایگان»)، نقطه‌های رنگیِ محو در پس‌زمینه و عددِ درشتِ «۱۰٬۰۰۰+» با جملهٔ «نوبتِ توست».',
    usage: 'تبلیغِ اپِ آموزشی، ویدیوی «چطور کار می‌کند»، محتوای جذب برای مصاحبهٔ شغلی.',
    capabilities: [
      'صحنه‌ی «شاخص‌ها» با شمارشِ صعودیِ عددِ کاربران',
      'صحنه‌ی «بولت‌ها» برای سه قدمِ گفت‌وگو',
      'ورودِ پله‌ای ۰٫۳ ثانیه',
      'مدتِ کوتاهِ ۶ + ۷ ثانیه برای دو پرده',
    ],
    needs: ['عددِ کاربران', 'سه قدمِ گفت‌وگو'],
    shape: 'vert',
    easing: 'smooth',
    make: interviewChat,
  },
  {
    id: 'mg-course-cta',
    style: 'corporate-sky',
    name: 'دوره، چهار دلیل و یک CTA',
    video: '24_VID_20261215_000603_977.mp4',
    pin: 'https://pin.it/4Ug9Y56AZ',
    pinTitle: 'Let’s Connect.',
    match: 'confirmed',
    look:
      'آبی-سفیدِ شیشه‌ای با کارت‌های نیمه‌شفاف؛ «با یک دورهٔ شش‌ماهه در داده»، بعد «صنایعی که استخدام می‌کنند» با یک خطِ بنفشِ عمودی، چهار برگهٔ یادداشتِ رنگی با شماره‌های ۰۱ تا ۰۴ و در آخر «همین حالا تماس بگیر» با تایپِ بنفشِ درشت.',
    usage: 'تبلیغِ دوره و بوت‌کمپ، صفحه‌ی ثبت‌نام، ویدیوی پایانِ وبینار.',
    capabilities: [
      'صحنه‌ی «سازمانی» با چهار گرهِ شماره‌دار',
      'صحنه‌ی «عنوان» برای قابِ CTA',
      'ورودِ «از پایین» و «کوبش»',
      'گامِ ۰٫۵ بین برگه‌ها',
    ],
    needs: ['نامِ دوره', 'چهار دلیلِ کوتاه', 'جملهٔ دعوت'],
    shape: 'vert',
    easing: 'smooth',
    make: courseCta,
  },
  {
    id: 'mg-portfolio-chips',
    style: 'pop-candy',
    name: 'نمونه‌کارِ فول‌استک',
    video: '37_VID_20261215_005835_240.mp4',
    pin: 'https://pin.it/1qkyGlP5K',
    pinTitle: 'SaaS Product digital marketing agency in Hyderabad | iBrandLabs',
    match: 'confirmed',
    look:
      'سفیدِ تمیز با کارتِ امنیتِ سرخ و کپشنِ ریز، بعد چیپ‌های رنگی با کادرِ نازک («پلتفرم‌های B2B SaaS»، «اپ موبایل»، «افزونهٔ کروم»، «ایجنت‌های AI») و سطرِ «از فول‌استک»؛ بعد داشبوردِ تیره روی گرادیانِ رنگی و شبکه‌ی نمونه‌کار با لوگوی «Somion».',
    usage: 'معرفیِ استودیو یا آژانس، ویدیوی نمونه‌کار، پستِ لینکدین.',
    capabilities: [
      'صحنه‌ی «بولت‌ها» با چهار چیپِ کوتاه',
      'صحنه‌ی «شبکه‌ی اجتماعی» به‌عنوان قابِ نمونه‌کار',
      'ورودِ پله‌ای و محوِ نرم',
      'کپشن و هشتگ روی قابِ آخر',
    ],
    needs: ['چهار نوع محصول', 'نامِ استودیو'],
    shape: 'wide',
    easing: 'smooth',
    make: portfolioChips,
  },
  {
    id: 'mg-newspaper-kinetic',
    style: 'retro-paper',
    name: 'تیترِ روزنامه‌ای',
    video: '16_VID_20261205_024845_274.mp4',
    pin: 'https://pin.it/6hPVapTLm',
    pinTitle: "Marketing isn't about selling. It's about solving",
    match: 'confirmed',
    look:
      'کاغذِ کرمِ روزنامه‌ای با تیترِ سریف و ستون‌های متن؛ کلمه‌های کلیدی داخلِ کادرِ مشکیِ برجسته می‌نشینند و متن صفحه‌به‌صفحه عوض می‌شود؛ بعد تصویرِ داده‌ایِ آبی با سکه‌های طلایی و در آخر جملهٔ درشتِ «تمرینِ منظم، پایهٔ دانش را می‌سازد».',
    usage: 'محتوای فکریِ برند، ویدیوی آموزشی، اسلایدِ «چرا این کار».',
    capabilities: [
      'صحنه‌ی «روزنامه» با تیتر و ستون‌های متن',
      'صحنه‌ی «شاخص‌ها» برای بستنِ پیام با داده',
      'حرکتِ محوِ سینمایی روی صفحه‌ی روزنامه',
      'شمارشِ صعودی روی سه عددِ پایانی',
    ],
    needs: ['یک تیترِ خبری', 'سه عددِ نتیجه'],
    shape: 'vert',
    easing: 'dramatic',
    make: newspaperKinetic,
  },
  /* ---------- ۲٫۵٫۰: نمونه‌های «سبک» ---------- */
  {
    id: 'mg-neon-words',
    name: 'نئونِ کلمه‌به‌کلمه',
    video: '',
    ref: 'برگهٔ ۱۰ و ۳۶ — جست‌وجوی بنفشِ نئون، پنلِ تیره',
    style: 'neon-night',
    pin: null,
    look:
      'شبِ بنفش با هالهٔ نئون؛ تیترِ درشت وسطِ قاب و کلمه‌ها یکی‌یکی با کششِ فنری روشن می‌شوند؛ بعد یک جملهٔ کوتاهِ سفید که آرام می‌نشیند. بدونِ تصویرِ واقعی، همه‌چیز تایپ و نور است.',
    usage: 'شورتِ آموزشی، معرفیِ اپ، قلابِ سه‌ثانیه‌ای اینستاگرام.',
    capabilities: [
      'ورودِ کلمه‌به‌کلمه با کششِ فنر (پکِ تایپوگرافی)',
      'ورودِ «کوبش» و محوِ پایانی',
      'پوستهٔ شبانه با لهجهٔ بنفشِ نئون',
      'دو پرده: تیترِ کوتاه، بعد جملهٔ ماندگار',
    ],
    needs: ['یک تیترِ سه‌کلمه‌ای', 'یک جملهٔ پایانی'],
    shape: 'vert',
    easing: 'snappy',
    make: neonWords,
  },
  {
    id: 'mg-gold-arc',
    name: 'طلا روی سیاه',
    video: '',
    ref: 'برگهٔ ۰۴، ۰۵ و ۱۷ — کمانِ طلایی روی سیاه، تایپِ سینمایی',
    style: 'gold-noir',
    pin: null,
    look:
      'سیاهِ عمیق با کمانِ نازکِ طلایی؛ تیترِ سریف‌مانند با فاصلهٔ زیاد، محوِ آهسته، بعد یک حلقهٔ درصد که از صفر بالا می‌آید. کنتراستِ کم، حسِ گران و آرام.',
    usage: 'برندِ لوکس، املاک، دعوت‌نامهٔ رویداد، ویدیوی سالانه.',
    capabilities: [
      'نمودارِ حلقه (دونات) با شمارشِ صعودی',
      'فلشِ روند و درصدِ تغییر روی هر سهم',
      'ورودِ «بزرگ‌شدن» و محوِ سینمایی',
      'پوستهٔ «هاویه» با لهجهٔ طلایی',
    ],
    needs: ['نامِ برند', 'یک نسبتِ کلیدی و رقیب'],
    shape: 'vert',
    easing: 'dramatic',
    make: goldArc,
  },
  {
    id: 'mg-swiss-index',
    name: 'سوئیسِ کاغذی',
    video: '',
    ref: 'برگهٔ ۰۹، ۲۱، ۲۳ و ۲۵ — Calendar Kit، «Cut the extras»، Glasser',
    style: 'swiss-paper',
    pin: null,
    look:
      'کاغذِ روشن، حروفِ ریزِ دقیق و فضای خالیِ زیاد؛ فهرستِ سه‌خطی با تایپِ ماشینی و زیرخطِ کشیده، بعد جدولی سه‌ستونه با یک ردیفِ برجسته. هیچ سایه و رنگی جز یک آبیِ کم.',
    usage: 'گزارشِ داخلی، اسلایدِ «قبل و بعد»، ویدیوی قالبِ ادیت.',
    capabilities: [
      'افکتِ تایپ (ماشین‌نویسی) روی فهرست',
      'پکِ تایپوگرافی با زیرخطِ کشیده',
      'جدولِ مقایسه با ردیفِ برجسته',
      'پوستهٔ «کاغذ» با تایپِ سیاه',
    ],
    needs: ['سه قاعدهٔ کوتاه', 'سه شاخصِ قبل و بعد'],
    shape: 'wide',
    easing: 'gentle',
    make: swissIndex,
  },
  {
    id: 'mg-sky-steps',
    name: 'آبیِ شرکتی',
    video: '',
    ref: 'برگهٔ ۱۳، ۲۲ و ۳۷ — صفحه‌های ایزومتریک، «INDUSTRIES HIRING»، کارتِ Projects',
    style: 'corporate-sky',
    pin: null,
    look:
      'آبیِ تمیز و روشن؛ نمودارِ ستونی با عددهایی که بالا می‌آیند و فلشِ روند، بعد چارتِ افقیِ سه قدم (درخواست → بررسی → تحویل) با فاصلهٔ مساوی. مرتب، قابلِ اعتماد، بدونِ شلوغی.',
    usage: 'معرفیِ خدمات، صفحهٔ استخدام، گزارشِ سه‌ماهه، ویدیوی فروشِ B2B.',
    capabilities: [
      'نمودارِ ستونی با ریتمِ شمارش',
      'چارتِ سازمانیِ افقی برای فرایندِ سه‌مرحله‌ای',
      'ورودِ «از راست» و پله‌ای',
      'پوستهٔ «آسمان» با لهجهٔ آبیِ شرکتی',
    ],
    needs: ['سه خدمت با سهم', 'سه قدمِ فرایند با مدت'],
    shape: 'wide',
    easing: 'smooth',
    make: skySteps,
  },
  {
    id: 'mg-candy-sticker',
    name: 'پاپ و استیکر',
    video: '',
    ref: 'برگهٔ ۰۶، ۲۸ و ۳۸ — کلاژِ رنگارنگِ سوشال، داشبوردِ آبی',
    style: 'pop-candy',
    pin: null,
    look:
      'پس‌زمینهٔ صورتیِ روشن؛ سه کارتِ رنگی با تینتِ جدا (صورتی، بنفش، زرد) که با «پاپ» می‌آیند، یک استیکرِ کجِ «فقط تا جمعه» گوشهٔ قاب، و در پردهٔ دوم قابِ استوریِ اینستاگرام با کپشن و هشتگ.',
    usage: 'فروش و تخفیف، کمپینِ آخر هفته، پستِ فروشگاهِ اینستاگرامی.',
    capabilities: [
      'کارتِ شاخص با رنگِ اختصاصیِ هر کارت (tint)',
      'کالاوتِ استیکری با ورودِ «پاپ» و چرخش',
      'قابِ استوریِ شبکهٔ اجتماعی با هشتگ',
      'پوستهٔ «هلویی» با لهجهٔ صورتی',
    ],
    needs: ['سه عددِ کمپین', 'کدِ تخفیف و تاریخِ پایان'],
    shape: 'vert',
    easing: 'snappy',
    make: candySticker,
  },
  {
    id: 'mg-eco-pillars',
    name: 'سبزِ اکو',
    video: '',
    ref: 'برگهٔ ۱۵ و ۱۸ — اسلایدشوی طبیعت، نقطهٔ سبزِ درخشان',
    style: 'eco-emerald',
    pin: null,
    look:
      'سبزِ نعناییِ آرام روی سفید؛ یک گرهِ مرکزی و سه ستون (آب، پسماند، کربن) که پله‌ای می‌آیند، بعد سه کارتِ عددی که از صفر بالا می‌روند. لحنِ گزارشِ سالانه، نه تبلیغ.',
    usage: 'گزارشِ پایداری، کشاورزی و صنعتِ سبز، ویدیوی «اثرِ ما».',
    capabilities: [
      'چارتِ سازمانیِ عمودی برای سه ستونِ اثر',
      'شمارشِ صعودی روی سه شاخص',
      'ورودِ نرم و بی‌پرش',
      'پوستهٔ «نعنایی» با لهجهٔ سبز',
    ],
    needs: ['سه محورِ اثر', 'سه عددِ کاهش'],
    shape: 'wide',
    easing: 'gentle',
    make: ecoPillars,
  },
  {
    id: 'mg-luxe-menu',
    name: 'منوی شامپاینی',
    video: '',
    ref: 'برگهٔ ۲۹ و ۳۴ — محصولِ کرمِ movo، لوگوی قایقِ بادبانی',
    style: 'luxe-champagne',
    pin: null,
    look:
      'کرمِ گرم و طلاییِ مات؛ جدولِ سه‌ردیفیِ منو با ردیفِ میانیِ برجسته و یادداشتِ ریزِ پایین، قابِ دوتاییِ نازک دورِ محتوا، بعد یک جملهٔ کوتاهِ سریف با محوِ آهسته.',
    usage: 'منو و قیمت، رستوران و کافه، دعوت‌نامه، ویدیوی برندِ شخصی.',
    capabilities: [
      'جدولِ قیمت با ردیفِ برجسته و ردیف‌های یک‌درمیان',
      'قابِ دوتاییِ لوکس (بافتِ پوسته)',
      'محوِ سینمایی و ورودِ آهسته',
      'پوستهٔ «شامپاین» با لهجهٔ طلایی',
    ],
    needs: ['سه پلن با قیمت', 'یک جملهٔ امضا'],
    shape: 'square',
    easing: 'dramatic',
    make: luxeMenu,
  },
  {
    id: 'mg-pastel-depth',
    name: 'پاستیلِ سه‌بعدی',
    video: '',
    ref: 'برگهٔ ۳۴ و ۴۱ — لوگو روی گرادیانِ نرم، ابرِ سفید',
    style: 'vapor-pastel',
    pin: null,
    look:
      'بنفشِ محو و گرادیانِ نرم؛ سه کارتِ شناور در فضای سه‌بعدی که دوربین عقب می‌رود و هر کارت جلو می‌آید، بعد تیترِ کوتاهِ وسط‌چین. سبک، جوان و بی‌سر‌و‌صدا.',
    usage: 'معرفیِ نسخهٔ تازهٔ اپ، فناوری، ویدیوی «حالِ خوب».',
    capabilities: [
      'تختهٔ سه‌بعدی با کارت‌های شناور و زومِ دوربین',
      'ورودِ «برخاستن» برای قابِ پایانی',
      'پوستهٔ «یاسی» با لهجهٔ بنفشِ پاستیلی',
      'کارت‌های هم‌اندازه با فاصلهٔ یکنواخت',
    ],
    needs: ['سه ویژگیِ کوتاه', 'یک جملهٔ نسخه'],
    shape: 'square',
    easing: 'gentle',
    make: pastelDepth,
  },
  {
    id: 'mg-retro-note',
    name: 'کلاژِ کاغذی',
    video: '',
    ref: 'برگهٔ ۱۶ و ۱۹ — تیترِ روزنامه، کلاژِ وینتیج',
    style: 'retro-paper',
    pin: null,
    look:
      'کاغذِ کرم با بافتِ گرم؛ یک جملهٔ بلند که فقط کلمهٔ کلیدی‌اش با کادرِ نارنجی برجسته و کمی زوم می‌شود، بعد سه یادداشتِ کوتاه با ورودِ پله‌ای. حسِ دفترِ یادداشت، نه اسلاید.',
    usage: 'محتوای فکریِ برند، روایتِ بنیان‌گذار، ویدیوی آموزشیِ آرام.',
    capabilities: [
      'صحنهٔ «برجسته‌سازی» با زوم روی یک عبارت',
      'کادرِ نارنجیِ خودکار دورِ عبارت',
      'سه یادداشتِ کوتاه با ورودِ پله‌ای',
      'پوستهٔ «شنی» با لهجهٔ نارنجیِ سوخته',
    ],
    needs: ['یک جملهٔ کوتاه', 'سه یادداشتِ حاشیه'],
    shape: 'vert',
    easing: 'smooth',
    make: retroNote,
  },
  {
    id: 'mg-karaoke-caption',
    name: 'کپشنِ کلمه‌به‌کلمه',
    video: '',
    ref: 'الگوی CapCut — زیرنویسِ هم‌گام روی ویدیو (بدونِ ویدیوی مرجع)',
    style: 'cinema-mono',
    pin: null,
    look:
      'قابِ ویدیو با زیرنویسِ پایین؛ هر جمله سرِ وقتش می‌آید و کلمه‌ها یکی‌یکی روشن می‌شوند (کارائوکه). پردهٔ دوم: تیترِ درشتِ سفید روی سیاه با ورودِ کوبشی. ساده، پرکنتراست، بی‌تزئین.',
    usage: 'پادکست و مصاحبه، ویدیوی بی‌صدا، محتوای روزانهٔ ریلز.',
    capabilities: [
      'صحنهٔ «کلیپ» با زمان‌بندیِ جمله‌ها (cues)',
      'هایلایتِ کلمه‌به‌کلمه هم‌گام با صدا (کارائوکه)',
      'ورودِ کوبشی و تیترِ سیاه‌وسفید',
      'پوستهٔ «گرافیتی» با لهجهٔ سفید',
    ],
    needs: ['فایلِ ویدیو (خودت می‌گذاری)', 'متنِ گفتار با زمان'],
    shape: 'vert',
    easing: 'snappy',
    make: karaokeCaption,
  },
  {
    id: 'mg-royal-teaser',
    name: 'سرمه‌ایِ سلطنتی',
    video: '',
    ref: 'برگهٔ ۲۴ و ۳۴ — قابِ برند و لوگوی تک روی زمینهٔ نرم',
    style: 'royal-navy',
    pin: null,
    look:
      'سرمهٔ عمیق با یک خطِ طلاییِ نازک؛ تیترِ کوتاهِ وسط‌چین با فاصلهٔ حروفِ زیاد و محوِ آهسته، بعد سه بند که خط‌به‌خط می‌آیند و زیرشان خطِ نازک کشیده می‌شود. آرام، رسمی، بدونِ عدد.',
    usage: 'تیزرِ افتتاحیه، دعوت‌نامهٔ رسمی، معرفیِ سالن و رویداد.',
    capabilities: [
      'ورودِ خط‌به‌خط با زیرخطِ کشیده (پکِ تایپوگرافی)',
      'محوِ سینمایی و ورودِ «از پایین»',
      'پوستهٔ «سرمه‌ای» با لهجهٔ طلاییِ مات',
      'دو پردهٔ کوتاه، بدونِ شلوغی',
    ],
    needs: ['نامِ رویداد و زمان', 'سه بندِ کوتاه'],
    shape: 'wide',
    easing: 'dramatic',
    make: royalTeaser,
  },
];

/** نمونه‌هایی که ویدیوی مرجعشان با اطمینان به یک پین رسیده است */
export const PIN_CONFIRMED_EXAMPLES = MOTION_EXAMPLES.filter((item) => item.pin);

export function findMotionExample(id: string): MotionExample | undefined {
  return MOTION_EXAMPLES.find((item) => item.id === id);
}
