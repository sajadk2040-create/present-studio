/**
 * کتابخانه‌ی «نمونه‌های موشن‌گرافیک» (۲٫۲٫۰).
 *
 * درخواست کاربر: «این لینک‌ها نمونه‌های موشن‌گرافیک هستند؛ هرکدام را همراه با
 * امکانات ساخت و ظاهر و کاربردش در پنل نمونه‌ها بگذار و امکانات برنامه را
 * برای ساختِ راحتِ همین موارد ارتقا بده».
 *
 * شانزده پینِ Pinterest داده شد. میزبانِ Pinterest از این سندباکس تصویر/ویدیو
 * نمی‌دهد (۴۰۳ و CAPTCHA برای صفحه، و دسترسیِ مستقیم به `i.pinimg.com` بسته
 * است)؛ اما **عنوان و توضیح و کلیدواژه‌های** هر پین خوانده شد و هر نمونه از
 * همان‌ها ساخته شده است. برای همین هر نمونه سه چیز را کنارِ هم نگه می‌دارد تا
 * جای حدس و گمان معلوم باشد:
 *
 * - `look`  → ظاهر (ترکیب‌بندی، رنگ، ریتم) بر اساسِ توضیحِ همان پین،
 * - `usage` → کاربرد (کجا و برای چه کسی پخش می‌شود)،
 * - `capabilities` → امکاناتِ ساخت؛ هر آیتم نامِ واقعیِ قابلیتی است که همین
 *   صحنه در برنامه استفاده می‌کند (نه فهرستِ آرزو).
 *
 * یک پین (`5smASg7xD`) به `pinterest.com/ideas` می‌رسد و محتوایی ندارد؛ در
 * فهرست می‌ماند با `status: 'unreachable'` تا گم نشود و کاربر دوباره بفرستد.
 */

import { DEFAULT_SCENE_TEMPLATES } from './timeline';
import type { SceneAnim, ChoreoOrder } from './anim';
import type {
  BulletsScene,
  StatItem,
  ChartScene,
  OrgScene,
  QuoteScene,
  ReportScene,
  Scene,
  SceneKind,
  SocialScene,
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
  /** لینکِ کوتاهِ Pinterest که کاربر داد */
  pin: string;
  /** عنوانی که از خودِ پین خوانده شد (دست‌نخورده) */
  pinTitle: string;
  /** ظاهر: ترکیب‌بندی، رنگ و ریتم */
  look: string;
  /** کاربرد: کجا پخش می‌شود و چه کاری می‌کند */
  usage: string;
  /** امکانات ساخت — هر آیتم قابلیتی واقعی از همین برنامه */
  capabilities: string[];
  /** چه چیزی از کاربر لازم است */
  needs: string[];
  shape: MotionShape;
  /** پیشنهادِ حس حرکتِ پروژه (`project.motion.easing`) */
  easing: 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';
  /** لینکی که باز نشد؛ نمونه‌اش ساخته نشده */
  status?: 'unreachable';
  note?: string;
  make: () => Scene[];
}

/** صحنه‌ی تازه از قالب پیش‌فرضِ همان نوع */
function make<T extends Scene>(kind: SceneKind, patch: Partial<T>): T {
  const base = DEFAULT_SCENE_TEMPLATES[kind]() as T;
  return { ...base, ...patch } as T;
}

/** ریتمِ پله‌ای: عنوان، بعد کارت‌ها، آخر المان‌ها */
const beat = (step: number): ChoreoOrder => ({ order: ['heading', 'items', 'media', 'overlays'], step });

/**
 * عددی که شمرده می‌شود (۲٫۲٫۰).
 *
 * نمونه‌های شمارنده (`Rekha Motion`) بدونِ این تنظیم فقط عددِ ثابت نشان
 * می‌دادند؛ `parts.value.emphasis = 'count'` همان بالا آمدنِ عدد از صفر است
 * که رندر `animateStatValue` اجرا می‌کند.
 */
function counting(stat: StatItem): StatItem {
  return {
    ...stat,
    parts: {
      ...(stat.parts ?? {}),
      value: { enter: 'fade', delay: 0.12, duration: 0.55, emphasis: 'count' },
    },
  };
}

/** حرکتِ ورودِ پیش‌فرضِ نمونه‌ها؛ هر نمونه می‌تواند عوضش کند */
function motion<T extends Scene>(scene: T, enter: SceneAnim = 'up', step = 0.32): T {
  return { ...scene, enter, exit: 'fade', animStrength: 0.75, choreo: beat(step) };
}

/* ------------------------------------------------------------------ */
/* ۰۱ — پوسترِ اینفوگرافیک                                              */
/* ------------------------------------------------------------------ */

const infographicPoster = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'سه عددی که ماه را ساخت',
      subtitle: 'اینفوگرافیکِ تک‌قابی',
      narration: 'سه عدد؛ هر کدام یک اتفاق در ماه گذشته.',
      duration: 7,
      stats: [
        counting({ label: 'سفارش', value: '۴۸۰۰', hint: 'در ماه', icon: 'box', trend: 'up', delta: '۲۴٪' }),
        counting({ label: 'تحویل به‌موقع', value: '۹۶', hint: 'درصد', icon: 'clock', trend: 'up', delta: '۵٪' }),
        counting({ label: 'رضایت', value: '۴٫۸', hint: 'از ۵', icon: 'star', trend: 'flat', delta: '۰' }),
      ],
    }),
    'punch',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۲ — «کسب‌وکار با دانش»                                              */
/* ------------------------------------------------------------------ */

const knowledgeFlow = (): Scene[] => {
  const root = make<OrgScene>('org', {
    title: 'دانش، موتورِ کسب‌وکار',
    subtitle: 'از منبع تا مشتری',
    narration: 'دانش در تیم جمع می‌شود، در فرایند می‌نشیند و به مشتری می‌رسد.',
    duration: 9,
    org: {
      nodes: [
        { id: 'k1', title: 'دانشِ تیم', detail: 'تجربه و آموزش', mediaId: null, parentId: null },
        { id: 'k2', title: 'فرایند روشن', detail: 'چک‌لیست و سند', mediaId: null, parentId: 'k1' },
        { id: 'k3', title: 'تصمیمِ درست', detail: 'کمتر اشتباه', mediaId: null, parentId: 'k2' },
        { id: 'k4', title: 'مشتریِ راضی', detail: 'بازگشت و معرفی', mediaId: null, parentId: 'k3' },
      ],
      direction: 'vertical',
      links: true,
      beat: 0.45,
      boxW: 0.5,
      boxH: 0.12,
      manual: false,
      exit: true,
    },
  });
  return [motion(root, 'down', 0.35)];
};

/* ------------------------------------------------------------------ */
/* ۰۳ — شمارنده‌های ریتمیک (Rekha Motion)                               */
/* ------------------------------------------------------------------ */

const countersReel = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'سه شمارنده، یک نفس',
      subtitle: 'اعداد از صفر بالا می‌آیند',
      narration: 'سه عدد؛ یکی‌یکی بالا می‌آیند و همان‌جا می‌ایستند.',
      duration: 6,
      stats: [
        counting({ label: 'کاربر فعال', value: '۱۲٬۴۰۰', hint: 'نفر', icon: 'users', trend: 'up', delta: '۱۸٪' }),
        counting({ label: 'زمانِ پاسخ', value: '۰٫۴', hint: 'ثانیه', icon: 'bolt', trend: 'down', delta: '۳۰٪' }),
        counting({ label: 'پروژه', value: '۳۲۰', hint: 'در جریان', icon: 'chart', trend: 'up', delta: '۹٪' }),
      ],
      statFlow: { order: 'forward', gap: 0.25 },
    }),
    'none',
    0.28,
  ),
  motion(
    make<ChartScene>('chart', {
      title: 'و بعد، روند',
      subtitle: 'همان اعداد در قالبِ نمودار',
      narration: 'رشدِ سه ماه، پله‌پله.',
      duration: 7,
      chart: {
        chartType: 'line',
        unit: 'هزار',
        items: [
          { label: 'فروردین', value: '۱۲', icon: null as never },
          { label: 'اردیبهشت', value: '۱۹', icon: null as never },
          { label: 'خرداد', value: '۲۸', icon: null as never },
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
/* ۰۴ — معرفی سرویس SaaS                                               */
/* ------------------------------------------------------------------ */

const saasService = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'اتاقِ کنترلِ کسب‌وکارِ شما',
      subtitle: 'یک پنل، همه‌ی تیم‌ها',
      kicker: 'نرم‌افزارِ ابری',
      narration: 'فروش، پشتیبانی و گزارش‌ها در یک پنل.',
      duration: 5,
    }),
    'zoom',
    0.3,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه چیزی که عوض می‌شود',
      subtitle: 'بعد از دو هفته‌ی استفاده',
      narration: 'گزارش دستی کم می‌شود، پاسخ سریع‌تر می‌شود و تصمیم روی داده می‌نشیند.',
      duration: 8,
      bullets: [
        'گزارشِ هفتگی خودکار، بدونِ اکسل',
        'پاسخ به مشتری از یک صندوقِ مشترک',
        'هشدارِ زودهنگام روی عددهای مهم',
      ],
    }),
    'up',
    0.34,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۵ — تبلیغِ خلاقِ SaaS با CTA                                        */
/* ------------------------------------------------------------------ */

const saasCta = (): Scene[] => [
  motion(
    make<SocialScene>('social', {
      title: 'استوریِ دعوت',
      subtitle: 'پایانِ تبلیغ، جایی برای کلیک',
      narration: 'پیام کوتاه، یک دکمه، تمام.',
      duration: 6,
      social: {
        layout: 'story',
        platform: 'instagram',
        author: 'تیمِ محصول',
        handle: 'panel.studio',
        avatarId: null,
        imageId: null,
        caption: 'دموی ۱۵ دقیقه‌ای؛ بدونِ نصب، بدونِ کارت.',
        hashtags: ['دمو', 'نرم‌افزار'],
        likes: '۱٬۲۰۰',
        comments: '۴۸',
        shares: '۹۰',
        verified: true,
      },
    }),
    'rise',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۶ — سئوِ چندکاناله                                                  */
/* ------------------------------------------------------------------ */

const seoCrossChannel = (): Scene[] => [
  motion(
    make<BulletsScene>('bullets', {
      title: 'سئو فقط رتبه در گوگل نیست',
      subtitle: 'سه کانال، یک قصدِ جست‌وجو',
      narration: 'همان کسی که در گوگل می‌گردد، در یوتیوب و اینستاگرام هم می‌گردد.',
      duration: 8,
      bullets: [
        'گوگل: صفحه‌ی مرجع و سرعت',
        'یوتیوب: پاسخِ تصویری به همان سؤال',
        'شبکه‌های اجتماعی: قطعه‌ی کوتاهِ همان پاسخ',
      ],
    }),
    'left',
    0.36,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۷ — «کلیک به گفت‌وگو»                                               */
/* ------------------------------------------------------------------ */

const clickToTalk = (): Scene[] => [
  motion(
    make<QuoteScene>('quote', {
      title: 'کلیک، آخرِ راه نیست',
      subtitle: 'گفت‌وگویی که شروع می‌شود',
      narration: 'هر کلیک می‌تواند آغازِ یک گفت‌وگو باشد، اگر جایش باز باشد.',
      duration: 6,
      quote: 'هر کلیک یک سؤال است؛ جایی بگذار که جوابش را بدهد.',
      author: 'گزارشِ تجربه‌ی کاربر',
    }),
    'fade',
    0.3,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه جای گفت‌وگو',
      subtitle: 'بدونِ تماسِ تلفنی',
      narration: 'چتِ درون‌صفحه، فرمِ کوتاه و پیامِ پیگیری.',
      duration: 7,
      bullets: ['چتِ درون‌صفحه روی صفحه‌ی قیمت', 'فرمِ سه‌فیلدی، نه ده‌فیلدی', 'پیامِ پیگیری در ۲۴ ساعت'],
    }),
    'up',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۸ — «Let’s Connect»                                                 */
/* ------------------------------------------------------------------ */

const letsConnect = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'بزن بریم',
      subtitle: 'یک پیام، یک قدمِ بعدی',
      kicker: 'پایانِ ویدیو',
      narration: 'آخرِ هر ویدیو باید یک در باشد، نه یک دیوار.',
      duration: 5,
    }),
    'punch',
    0.28,
  ),
];

/* ------------------------------------------------------------------ */
/* ۰۹ — کنتراستِ «فروش» در برابرِ «حل‌کردن»                             */
/* ------------------------------------------------------------------ */

const solveNotSell = (): Scene[] => [
  motion(
    make<QuoteScene>('quote', {
      title: 'فروش نیست؛ حلِ مسئله است',
      subtitle: 'پنج ثانیه‌ای که پیام را می‌نشاند',
      narration: 'مشتری وقتی می‌خرد که مسئله‌اش را ببینی.',
      duration: 6,
      quote: 'مردم راه‌حل می‌خرند، نه محصول.',
      author: 'قاعده‌ی بازاریابی',
    }),
    'up',
    0.3,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه سؤالِ درست',
      subtitle: 'پیش از نوشتنِ متنِ تبلیغ',
      narration: 'درد چیست، هزینه‌ی نبودنش چیست و اولین قدم چیست.',
      duration: 8,
      bullets: ['دردِ امروزِ مشتری چیست؟', 'اگر حل نشود، چه از دست می‌دهد؟', 'اولین قدمِ کوچک چیست؟'],
    }),
    'up',
    0.34,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۰ — پولِ جهان (اعدادِ نجومی)                                        */
/* ------------------------------------------------------------------ */

const worldMoney = (): Scene[] => [
  motion(
    make<StatsScene>('stats', {
      title: 'پولِ جهان، به عدد',
      subtitle: 'بیشترِ آن پولِ نقد نیست',
      narration: 'بیشترِ ثروتِ جهان عدد است، نه اسکناس.',
      duration: 7,
      stats: [
        counting({ label: 'پولِ نقد', value: '۸', hint: 'تریلیون دلار', icon: 'globe', trend: 'flat', delta: '۰' }),
        counting({ label: 'سپرده و سرمایه', value: '۱۲۰', hint: 'تریلیون دلار', icon: 'chart', trend: 'up', delta: '۶٪' }),
        counting({ label: 'ثروتِ خانوارها', value: '۴۵۰', hint: 'تریلیون دلار', icon: 'users', trend: 'up', delta: '۴٪' }),
      ],
    }),
    'punch',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۱ — تبلیغِ سرمایه‌گذاری                                             */
/* ------------------------------------------------------------------ */

const investmentAd = (): Scene[] => [
  motion(
    make<ChartScene>('chart', {
      title: 'پرتفویِ متعادل',
      subtitle: 'بازده در برابرِ ریسک',
      narration: 'سهمِ دارایی‌ها را جابه‌جا می‌کنیم تا نوسان کم شود.',
      duration: 8,
      chart: {
        chartType: 'donut',
        unit: 'درصد',
        items: [
          { label: 'سهام', value: '۵۰' },
          { label: 'اوراق', value: '۳۰' },
          { label: 'طلا', value: '۱۵' },
          { label: 'نقد', value: '۵' },
        ],
        showValues: true,
        rhythm: true,
      },
    }),
    'zoom',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۲ — شش هفته تا CRM (تقویم/گانت)                                     */
/* ------------------------------------------------------------------ */

const sixWeekCrm = (): Scene[] => [
  motion(
    make<ReportScene>('report', {
      title: 'شش هفته تا CRM',
      subtitle: 'چه چیزی کجا تمام شد',
      narration: 'شش هفته؛ چهار مرحله بسته شد و دو مرحله در جریان است.',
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
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۳ — معرفیِ تیم (تیم‌ریویل)                                           */
/* ------------------------------------------------------------------ */

const teamReveal = (): Scene[] => [
  motion(
    make<OrgScene>('org', {
      title: 'تیمِ پشتِ محصول',
      subtitle: 'پنج نقش، یک خطِ تحویل',
      narration: 'محصول را پنج نقش جلو می‌برند؛ از طراحی تا پشتیبانی.',
      duration: 8,
      org: {
        nodes: [
          { id: 'p1', title: 'محصول', detail: 'تصمیم و اولویت', mediaId: null, parentId: null },
          { id: 'p2', title: 'طراحی', detail: 'تجربه‌ی کاربر', mediaId: null, parentId: 'p1' },
          { id: 'p3', title: 'مهندسی', detail: 'ساخت و انتشار', mediaId: null, parentId: 'p1' },
          { id: 'p4', title: 'کیفیت', detail: 'آزمون و پذیرش', mediaId: null, parentId: 'p3' },
          { id: 'p5', title: 'پشتیبانی', detail: 'گوشِ مشتری', mediaId: null, parentId: 'p1' },
        ],
        direction: 'horizontal',
        links: true,
        beat: 0.4,
        boxW: 0.3,
        boxH: 0.16,
        manual: false,
        exit: true,
      },
    }),
    'up',
    0.32,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۴ — ترندهای موشن                                                    */
/* ------------------------------------------------------------------ */

const motionTrends = (): Scene[] => [
  motion(
    make<BulletsScene>('bullets', {
      title: 'سه ترندِ موشنِ امسال',
      subtitle: 'چه چیزی تازه به نظر می‌رسد',
      narration: 'تایپوگرافیِ درشت، حرکتِ کشیده و بافتِ کاغذی.',
      duration: 8,
      bullets: [
        'تایپوگرافیِ درشت که جای عکس می‌نشیند',
        'حرکتِ کشیده با مکثِ کوتاه، نه پرشِ سریع',
        'بافتِ کاغذی و رنگِ کم‌اشباع روی متن',
      ],
    }),
    'left',
    0.34,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۵ — نمایشِ خودِ ابزار (MOVO)                                         */
/* ------------------------------------------------------------------ */

const toolShowcase = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'در همین پنل بساز',
      subtitle: 'بدونِ نرم‌افزارِ جداگانه',
      kicker: 'ابزارِ موشن',
      narration: 'همان چیزی که دیدی، با همین پنل ساخته می‌شود.',
      duration: 5,
    }),
    'rise',
    0.3,
  ),
  motion(
    make<BulletsScene>('bullets', {
      title: 'چهار قدمِ ساخت',
      subtitle: 'از متن تا خروجیِ عمودی',
      narration: 'متن، صحنه، صدا، خروجی.',
      duration: 7,
      bullets: ['متن را در صحنه بنویس', 'قالب را از نمونه‌ها بردار', 'صدا را بساز', 'خروجیِ ۹:۱۶ بگیر'],
    }),
    'up',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */
/* ۱۶ — لینکی که باز نشد                                                */
/* ------------------------------------------------------------------ */

const unreachable = (): Scene[] => [
  motion(
    make<TitleScene>('title', {
      title: 'این نمونه هنوز ساخته نشده',
      subtitle: 'لینکِ پین به صفحه‌ی ایده‌ها می‌رسد',
      kicker: 'نیاز به لینکِ درست',
      narration: 'این لینک محتوایی ندارد؛ لینکِ درست را بفرست تا نمونه‌اش ساخته شود.',
      duration: 4,
    }),
    'fade',
    0.3,
  ),
];

/* ------------------------------------------------------------------ */

export const MOTION_EXAMPLES: MotionExample[] = [
  {
    id: 'mg-infographic-poster',
    name: 'پوسترِ اینفوگرافیک',
    pin: 'https://pin.it/6JO2idDN2',
    pinTitle: 'Creative infographic posters | Informational poster with text, Instagram feed planner, Text graphics',
    look: 'قابِ عمودی، سه عددِ درشت در یک ردیف، برچسبِ کوتاه زیرِ هر عدد و یک جمله‌ی جمع‌بندی؛ پس‌زمینه‌ی آرام و یک رنگِ تأکید.',
    usage: 'پست و استوریِ اینستاگرام، اسلایدِ جمع‌بندیِ گزارش، پوسترِ معرفیِ سرویس.',
    capabilities: [
      'صحنه‌ی «شاخص‌ها» با سه کارتِ هم‌اندازه',
      'شمارشِ صعودیِ اعداد (count-up)',
      'ورودِ پله‌ای کارت‌ها با ریتمِ ۰٫۳ ثانیه',
      'حرکتِ ورودِ «کوبش» برای عددها',
    ],
    needs: ['سه عدد با برچسب', 'یک جمله‌ی جمع‌بندی'],
    shape: 'square',
    easing: 'snappy',
    make: infographicPoster,
  },
  {
    id: 'mg-knowledge-flow',
    name: 'از دانش تا مشتری',
    pin: 'https://pin.it/6TC6vuBKz',
    pinTitle: 'Power Your Business With Knowledge! 👑',
    look: 'چهار کارتِ عمودی روی هم، هر کارت به کارتِ بعدی وصل است و یک‌یکی از بالا می‌آید؛ کارتِ آخر رنگِ تأکید دارد.',
    usage: 'ویدیوی توضیحیِ کوتاه، معرفیِ فرایندِ داخلی، کلاسِ آموزشیِ سازمانی.',
    capabilities: ['صحنه‌ی «سازمانی/فلوچارت» با اتصالِ خودکار', 'ورودِ پله‌ای ردیف‌ها با فاصله‌ی ۰٫۴۵', 'حرکتِ ورودِ «از بالا»', 'خروجِ نرمِ کارت‌ها در پایان'],
    needs: ['سه تا پنج مرحله', 'نامِ هر مرحله'],
    shape: 'vert',
    easing: 'smooth',
    make: knowledgeFlow,
  },
  {
    id: 'mg-counters',
    name: 'شمارنده‌های ریتمیک',
    pin: 'https://pin.it/39djKIYfq',
    pinTitle: 'Rekha Motion | Counters animation ui, Stats animation, Content video',
    look: 'سه عددِ بزرگ که از صفر بالا می‌آیند، هر کدام با یک مکثِ کوتاه؛ بعد همان اعداد به نمودارِ خطی تبدیل می‌شوند.',
    usage: 'ریلزِ معرفیِ متریک، گزارشِ ماهانه، تبلیغِ اپلیکیشن.',
    capabilities: ['شمارشِ صعودی/نزولیِ عددها', 'چیدمانِ ترتیبیِ کارت‌ها (statFlow)', 'نمودارِ خطیِ ریتمیک با شمارشِ نقطه‌ها', 'دو صحنه‌ی پشتِ‌سرِهم با حرکتِ متفاوت'],
    needs: ['سه عدد با واحد', 'روندِ سه دوره برای نمودار'],
    shape: 'vert',
    easing: 'snappy',
    make: countersReel,
  },
  {
    id: 'mg-saas-service',
    name: 'معرفیِ سرویسِ ابری',
    pin: 'https://pin.it/5Xod9Xozo',
    pinTitle: 'SaaS Product digital marketing agency in Hyderabad | iBrandLabs',
    look: 'تیترِ درشتِ سفید روی پس‌زمینه‌ی تیره با یک کلمه‌ی رنگی، بعد سه بولت که یکی‌یکی می‌آیند.',
    usage: 'ویدیوی معرفیِ محصولِ SaaS، صفحه‌ی فرود، تبلیغِ لینکدین.',
    capabilities: ['صحنه‌ی «عنوان» با kicker', 'حرکتِ ورودِ «بزرگ‌شدن»', 'صحنه‌ی «بولت‌ها» با ورودِ پله‌ای', 'مدتِ کوتاهِ ۵ ثانیه‌ای برای قلابِ اول'],
    needs: ['نامِ محصول', 'سه فایده‌ی کوتاه'],
    shape: 'vert',
    easing: 'smooth',
    make: saasService,
  },
  {
    id: 'mg-saas-cta',
    name: 'استوریِ دعوت (CTA)',
    pin: 'https://pin.it/1qkyGlP5K',
    pinTitle: 'SaaS Product digital marketing agency in Hyderabad | iBrandLabs',
    look: 'کارتِ استوری با کپشنِ کوتاه، هشتگِ رنگی و ردیفِ تعامل؛ پیام در دو خط و یک قدمِ بعدی.',
    usage: 'پایانِ هر تبلیغ، استوریِ دعوت به دمو، کمپینِ ریتارگتینگ.',
    capabilities: ['صحنه‌ی «شبکه‌ی اجتماعی» با چیدمانِ استوری', 'هشتگ و ردیفِ تعامل', 'حرکتِ ورودِ «برخاستن با زوم»', 'کپشنِ کوتاهِ خوانا در قابِ عمودی'],
    needs: ['یک جمله‌ی دعوت', 'نامِ کاربری و دو هشتگ'],
    shape: 'vert',
    easing: 'smooth',
    make: saasCta,
  },
  {
    id: 'mg-seo-channels',
    name: 'سئوِ چندکاناله',
    pin: 'https://pin.it/4CkFpz72k',
    pinTitle: 'SEO is no longer just about ranking webpages. It is cross-platform and content-driven!',
    look: 'سه خطِ فهرست که از راست وارد می‌شوند، هر خط یک کانال؛ پس‌زمینه‌ی تیره با خطِ نازکِ تأکید.',
    usage: 'تبلیغِ آژانسِ دیجیتال، آموزشِ تیمِ محتوا، ویدیوی B2B.',
    capabilities: ['صحنه‌ی «بولت‌ها» با ورودِ «از چپ»', 'ریتمِ ۰٫۳۶ برای سه خط', 'تیترِ دو‌بخشی (عنوان + زیرعنوان)', 'مدتِ ۸ ثانیه برای خواندنِ راحت'],
    needs: ['سه کانال', 'یک جمله برای هر کانال'],
    shape: 'vert',
    easing: 'smooth',
    make: seoCrossChannel,
  },
  {
    id: 'mg-click-to-talk',
    name: 'کلیک تا گفت‌وگو',
    pin: 'https://pin.it/2prUQRV8O',
    pinTitle: 'Turn clicks into conversations that matter.',
    look: 'یک نقل‌قولِ درشتِ وسطِ قاب با فاصله‌ی زیاد، بعد سه راهِ گفت‌وگو که زیرش می‌نشیند.',
    usage: 'بهینه‌سازیِ نرخِ تبدیل، تبلیغِ چتِ آنلاین، ویدیوی تجربه‌ی مشتری.',
    capabilities: ['صحنه‌ی «نقل‌قول» با نویسنده', 'ترکیبِ نقل‌قول + بولت در دو صحنه', 'حرکتِ محوِ نرم برای نقل‌قول', 'ورودِ پله‌ای برای راه‌ها'],
    needs: ['یک جمله‌ی کوتاه', 'سه راهِ تماس'],
    shape: 'square',
    easing: 'gentle',
    make: clickToTalk,
  },
  {
    id: 'mg-lets-connect',
    name: 'پایانِ باز (Let’s Connect)',
    pin: 'https://pin.it/4Ug9Y56AZ',
    pinTitle: 'Let’s Connect.',
    look: 'تیترِ بسیار درشت، دو کلمه، وسطِ قاب؛ تنها حرکت، یک کوبشِ کوتاه و ماندن.',
    usage: 'کارتِ پایانیِ ویدیو، اسلایدِ بستنِ ارائه، امضای برند.',
    capabilities: ['صحنه‌ی «عنوان» با kicker', 'حرکتِ ورودِ «کوبش»', 'مدتِ کوتاهِ ۵ ثانیه', 'تیترِ دو کلمه‌ایِ درشت'],
    needs: ['دو کلمه‌ی پایانی', 'یک زیرعنوانِ کوتاه'],
    shape: 'vert',
    easing: 'dramatic',
    make: letsConnect,
  },
  {
    id: 'mg-unreachable',
    name: 'لینکِ نهم باز نشد',
    pin: 'https://pin.it/5smASg7xD',
    pinTitle: 'Explore the best of Pinterest (به pinterest.com/ideas رسید)',
    look: 'این لینک به صفحه‌ی «ایده‌ها»ی Pinterest می‌رسد، نه به یک پین؛ پس ظاهری برای ساختن ندارد.',
    usage: 'جای خالیِ نگه‌داشته‌شده؛ با رسیدنِ لینکِ درست، نمونه‌اش ساخته می‌شود.',
    capabilities: ['—'],
    needs: ['لینکِ درستِ همان پین (یا اسکرین‌شات)'],
    shape: 'vert',
    easing: 'smooth',
    status: 'unreachable',
    note: 'این آدرس به pinterest.com/ideas ریدایرکت می‌شود و پینِ مشخصی ندارد.',
    make: unreachable,
  },
  {
    id: 'mg-tool-showcase',
    name: 'نمایشِ خودِ ابزار',
    pin: 'https://pin.it/7tuLh58m1',
    pinTitle: 'MOVO by Rico® Supply — Online Motion Graphics Editor',
    look: 'تیترِ کوتاه، بعد چهار قدمِ شماره‌دار که پشتِ هم می‌آیند؛ حسِ «دموی محصول».',
    usage: 'ویدیوی معرفیِ ابزار، آنبوردینگ، صفحه‌ی قابلیت‌ها.',
    capabilities: ['صحنه‌ی «عنوان» + «بولت‌ها» در یک قالب', 'حرکتِ ورودِ «برخاستن با زوم»', 'چهار قدمِ کوتاه با ورودِ پله‌ای', 'مدتِ کلِ ۱۲ ثانیه در دو صحنه'],
    needs: ['نامِ ابزار', 'چهار قدمِ کار'],
    shape: 'vert',
    easing: 'smooth',
    make: toolShowcase,
  },
  {
    id: 'mg-team-reveal',
    name: 'معرفیِ تیم',
    pin: 'https://pin.it/3bttXM0I9',
    pinTitle: 'Download After Effects Project Files Built for Video Editors',
    look: 'کارت‌های افقیِ کنارِ هم، هر کارت یک نقش، خطِ اتصال بینشان و ورودِ پله‌ای از پایین.',
    usage: 'ویدیوی «درباره‌ی ما»، معرفیِ تیمِ پروژه، اینتروِ شرکت.',
    capabilities: ['صحنه‌ی «سازمانی» با چیدمانِ افقی', 'کارتِ نقش + توضیحِ یک‌خطی', 'ورودِ پله‌ای با فاصله‌ی ۰٫۴', 'خروجِ گروهی در پایان'],
    needs: ['سه تا پنج نقش', 'یک خط توضیح برای هر نقش'],
    shape: 'wide',
    easing: 'smooth',
    make: teamReveal,
  },
  {
    id: 'mg-trends',
    name: 'سه ترندِ موشن',
    pin: 'https://pin.it/3evZP37ai',
    pinTitle: 'Motion design trends | Motion graphics gif, Motion graphics tutorial, App',
    look: 'سه خطِ کوتاهِ تایپوگرافیک، فاصله‌ی زیاد، بدونِ تصویر؛ وزنِ متن کارِ تصویر را می‌کند.',
    usage: 'محتوای آموزشیِ طراحی، ویدیوی مرجع، پستِ شبکه‌های اجتماعی.',
    capabilities: ['صحنه‌ی «بولت‌ها» فقط با تایپوگرافی', 'ورودِ «از چپ» برای حسِ لیست', 'ریتمِ ۰٫۳۴', 'بدونِ رسانه — سبک و سریع'],
    needs: ['سه ترند', 'یک جمله برای هر ترند'],
    shape: 'square',
    easing: 'snappy',
    make: motionTrends,
  },
  {
    id: 'mg-world-money',
    name: 'عددهای نجومی',
    pin: 'https://pin.it/rBLGrJOWv',
    pinTitle: "The World's Money Will Surprise You",
    look: 'سه عددِ خیلی بزرگ با واحدِ کوچک زیرشان؛ تضادِ «پولِ نقد» و «ثروت» با یک رنگِ تأکید.',
    usage: 'ویدیوی آموزشیِ اقتصادی، محتوای وایرال، توضیحِ داده.',
    capabilities: ['صحنه‌ی «شاخص‌ها» با واحدِ زیرِ عدد', 'شمارشِ صعودیِ اعدادِ بزرگ', 'حرکتِ «کوبش» برای تأکید', 'فلشِ روند برای نسبت‌ها'],
    needs: ['سه عدد', 'واحدِ هر عدد'],
    shape: 'vert',
    easing: 'snappy',
    make: worldMoney,
  },
  {
    id: 'mg-investment-ad',
    name: 'تبلیغِ سرمایه‌گذاری',
    pin: 'https://pin.it/1f9tgOtw6',
    pinTitle: 'Investment ads [Video]',
    look: 'دوناتِ چندبخشی که بخش‌ها یکی‌یکی پر می‌شوند، درصدها کنارِ هر برش.',
    usage: 'تبلیغِ صندوق و بورس، گزارشِ پرتفوی، اسلایدِ ترکیبِ درآمد.',
    capabilities: ['نمودارِ دونات با درصد', 'ریتمِ پر شدنِ بخش‌ها', 'حرکتِ ورودِ «بزرگ‌شدن»', 'واحدِ درصدی روی نمودار'],
    needs: ['چهار سهم', 'درصدِ هر سهم'],
    shape: 'vert',
    easing: 'smooth',
    make: investmentAd,
  },
  {
    id: 'mg-six-week-crm',
    name: 'شش هفته تا CRM',
    pin: 'https://pin.it/34EsP4bS2',
    pinTitle: 'The reason we delivered this CRM in 6 weeks might surprise you.',
    look: 'نوارِ زمانیِ افقی با شش ردیف؛ ردیف‌های بسته پررنگ و در جریان کم‌رنگ، با درصدِ پیشرفت.',
    usage: 'گزارشِ پروژه، کیس‌استادی، ویدیوی فروشِ سازمانی.',
    capabilities: ['صحنه‌ی «گزارش» با چیدمانِ گانت', 'تاریخِ شمسی و درصدِ پیشرفت', 'ورودِ پله‌ای ردیف‌ها', 'تفکیکِ انجام‌شده/باقی‌مانده'],
    needs: ['بازه‌ی زمانی', 'شش مرحله با وضعیت'],
    shape: 'wide',
    easing: 'smooth',
    make: sixWeekCrm,
  },
  {
    id: 'mg-solve-not-sell',
    name: 'حلِ مسئله، نه فروش',
    pin: 'https://pin.it/6hPVapTLm',
    pinTitle: "Marketing isn't about selling. It's about solving",
    look: 'نقل‌قولِ کوتاهِ وسطِ قاب، بعد سه سؤالِ تیز که زیرِ هم می‌آیند.',
    usage: 'محتوای فکریِ برند، کاروسلِ آموزشی، ویدیوی وبینار.',
    capabilities: ['صحنه‌ی «نقل‌قول» با نویسنده', 'صحنه‌ی «بولت‌ها» با سه سؤال', 'حرکتِ ورودِ «از پایین»', 'مدتِ ۶ + ۸ ثانیه برای دو پرده'],
    needs: ['یک جمله‌ی مرجع', 'سه سؤال'],
    shape: 'square',
    easing: 'gentle',
    make: solveNotSell,
  },
];

/** نمونه‌های قابلِ ساخت (لینکِ‌باز‌نشده کنار گذاشته می‌شود) */
export const BUILDABLE_MOTION_EXAMPLES = MOTION_EXAMPLES.filter((item) => item.status !== 'unreachable');

export function findMotionExample(id: string): MotionExample | undefined {
  return MOTION_EXAMPLES.find((item) => item.id === id);
}
