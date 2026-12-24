/**
 * قالب‌های آماده (از ۱٫۶۳٫۰).
 *
 * هر قالب یک یا چند صحنه‌ی کامل و آماده‌ی نمایش می‌سازد: عنوان، نریشن، مدت و
 * تنظیمات همان نوع صحنه. قالب‌ها هیچ چیزی را در پروژه‌ی موجود دست نمی‌زنند؛
 * فقط صحنه‌ی تازه بعد از صحنه‌ی انتخاب‌شده درج می‌کنند. محتوای همه‌ی
 * قالب‌ها نمونه‌ی واقعی است تا کاربر فقط جای اعداد را عوض کند.
 */

import { DEFAULT_SCENE_TEMPLATES, newId } from './timeline';
import { MOTION_EXAMPLES, type MotionShape } from './motionLibrary';
import { styleKit, type MotionTaste } from './motionStyles';
import type { AspectId } from './aspect';
import { dayToJdate, jdateToDay, todayJalali } from './report';
import { defaultNewspaper } from './newspaper';
import { DEFAULT_SPATIAL, normalizeSpatial } from './spatial';
import { widgetDemo } from './widgets';
import type {
  ThemeId,
  BoardScene,
  BulletsScene,
  ChartScene,
  FocusScene,
  HighlightScene,
  MapScene,
  NewspaperScene,
  SpatialScene,
  QuoteScene,
  ReportScene,
  Scene,
  SceneKind,
  SocialScene,
  StatsScene,
  TitleScene,
  TrailScene,
  WidgetKind,
} from '../types';

export type PresetCategory = 'report' | 'route' | 'product' | 'training' | 'social' | 'motion';

export const PRESET_CATEGORIES: PresetCategory[] = ['motion', 'report', 'route', 'product', 'training', 'social'];

export const PRESET_CATEGORY_LABELS: Record<PresetCategory, string> = {
  motion: 'موشن‌گرافیک',
  report: 'گزارش عملکرد',
  route: 'مسیر و سفر',
  product: 'محصول و فروش',
  training: 'آموزش',
  social: 'شبکه‌های اجتماعی',
};

export interface Preset {
  id: string;
  name: string;
  description: string;
  category: PresetCategory;
  /** نوع صحنه‌ی اصلی (برای آیکون و برچسب) */
  kind: SceneKind;
  /** چند صحنه می‌سازد */
  count: number;
  build: () => Scene[];
  /**
   * نمونه‌های موشن‌گرافیک (۲٫۲٫۰): سه چیزِ خواسته‌شده‌ی کاربر کنارِ هم —
   * «ظاهر»، «کاربرد» و «امکانات ساخت» — به‌علاوه‌ی مقصدِ پخش پیشنهادی.
   * قالب‌های قدیمی این فیلدها را ندارند و کارتشان مثل قبل می‌ماند.
   */
  aspect?: AspectId;
  look?: string;
  usage?: string;
  capabilities?: string[];
  needs?: string[];
  /** حسِ حرکتِ پیشنهادیِ نمونه (روی `project.motion.easing` می‌نشیند) */
  easing?: 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';
  /** لینکِ مرجع (پینِ Pinterest)؛ نبودنش = نسبت به پین تأیید نشده */
  source?: string;
  sourceTitle?: string;
  /** نامِ فایلِ ویدیوی مرجع در برنچِ refs-videos (۲٫۳٫۰) */
  video?: string;
  /** قطعیتِ نگاشتِ ویدیو به پین (۲٫۳٫۱) */
  match?: 'confirmed' | 'likely';
  /**
   * سبکِ پیشنهادی (۲٫۵٫۰): با یک کلیک، پوسته، رنگِ لهجه و حسِ حرکت با هم
   * می‌نشینند تا کاربر برای هر سلیقه یک نمونهٔ آماده داشته باشد.
   */
  theme?: ThemeId;
  accent?: string;
  taste?: MotionTaste;
  styleName?: string;
  /** سه رنگِ نمایشیِ سبک برای نوارِ رنگِ کارت */
  swatches?: string[];
  /** منبع باز نشد؛ دکمه‌ی درجِ کارت خاموش است */
  unavailable?: boolean;
}

const today = () => todayJalali();
const daysAgo = (days: number) => dayToJdate(jdateToDay(today()) - days);
const daysAhead = (days: number) => dayToJdate(jdateToDay(today()) + days);

/** صحنه‌ی تازه از قالب پیش‌فرض همان نوع، با بازنویسی دلخواه */
function make<T extends Scene>(kind: SceneKind, patch: Partial<T>): T {
  const base = DEFAULT_SCENE_TEMPLATES[kind]() as T;
  return { ...base, ...patch } as T;
}

/* ---------------- گزارش عملکرد ---------------- */

const weeklyReport = (): Scene[] => [
  make<ReportScene>('report', {
    title: 'گزارش هفتگی عملیات',
    subtitle: 'آنچه انجام شد و آنچه مانده',
    narration: 'در این هفته چهار کار بسته شد و دو کار به هفته‌ی بعد رسید.',
    duration: 8,
    report: {
      mode: 'done',
      start: daysAgo(6),
      end: today(),
      showPercent: true,
      items: [
        { text: 'تخلیه و بارگیری ۱۸ کامیون', done: true, owner: 'عملیات' },
        { text: 'بازرسی کیفی محموله‌ها', done: true, owner: 'کیفیت' },
        { text: 'تسویه با دو شرکت حمل', done: true, owner: 'مالی' },
        { text: 'ارسال گزارش به مدیریت', done: true, owner: 'دفتر' },
        { text: 'هماهنگی بار برگشتی', done: false, owner: 'عملیات' },
        { text: 'بازبینی قرارداد انبار', done: false, owner: 'بازرگانی' },
      ],
    },
  }),
];

const projectProgress = (): Scene[] => [
  make<ReportScene>('report', {
    title: 'پیشرفت پروژه',
    subtitle: 'زمان‌بندی مرحله‌ها تا پایان فصل',
    narration: 'شش مرحله داریم؛ چهار مرحله بسته شده و دو مرحله در جریان است.',
    duration: 9,
    report: {
      mode: 'gantt',
      start: daysAgo(45),
      end: daysAhead(45),
      showPercent: true,
      items: [
        { text: 'تحلیل نیاز و برآورد', done: true, owner: 'برنامه‌ریزی' },
        { text: 'طراحی و تأیید نقشه', done: true, owner: 'فنی' },
        { text: 'خرید تجهیزات', done: true, owner: 'تدارکات' },
        { text: 'نصب و راه‌اندازی', done: true, owner: 'اجرا' },
        { text: 'آزمون پذیرش', done: false, owner: 'کیفیت' },
        { text: 'آموزش کاربران', done: false, owner: 'آموزش' },
      ],
    },
  }),
];

const quarterPack = (): Scene[] => [
  make<TitleScene>('title', {
    title: 'گزارش سه‌ماهه',
    subtitle: 'عملکرد، عددها و کارهای انجام‌شده',
    kicker: 'گزارش دوره‌ای',
    narration: 'سه ماه گذشته را در سه پرده مرور می‌کنیم.',
    duration: 5,
  }),
  make<StatsScene>('stats', {
    title: 'سه عدد کلیدی',
    subtitle: 'مقایسه با دوره‌ی قبل',
    narration: 'حجم بار هجده درصد رشد کرد، زمان تحویل کوتاه‌تر شد و رضایت بالا رفت.',
    duration: 8,
    stats: [
      { label: 'تن بار جابه‌جاشده', value: '۱۲٫۴', hint: 'هزار تن در سه ماه', icon: 'box', trend: 'up', delta: '۱۸٪' },
      { label: 'میانگین زمان تحویل', value: '۲٫۶', hint: 'روز برای هر محموله', icon: 'clock', trend: 'down', delta: '۰٫۴ روز' },
      { label: 'رضایت مشتری', value: '۹۲', hint: 'درصد از ۱۰۰', icon: 'star', trend: 'up', delta: '۵٪' },
    ],
  }),
  make<ChartScene>('chart', {
    title: 'سهم استان‌ها',
    subtitle: 'پنج استان پرترافیک',
    narration: 'بیشترین حجم بار از هرمزگان و تهران بوده است.',
    duration: 8,
    chart: {
      chartType: 'bar',
      unit: '٪',
      showValues: true,
      rhythm: true,
      items: [
        { label: 'هرمزگان', value: '۲۸', trend: 'up', delta: '۴٪' },
        { label: 'تهران', value: '۲۴', trend: 'up', delta: '۲٪' },
        { label: 'اصفهان', value: '۱۸', trend: 'flat', delta: '۰٪' },
        { label: 'خوزستان', value: '۱۶', trend: 'down', delta: '۱٪' },
        { label: 'خراسان رضوی', value: '۱۴', trend: 'up', delta: '۳٪' },
      ],
    },
  }),
  make<ReportScene>('report', {
    title: 'کارهای انجام‌شده',
    subtitle: 'فهرست بسته‌شده‌های این دوره',
    narration: 'چهار کار بزرگ دوره بسته شد.',
    duration: 7,
    report: {
      mode: 'done',
      start: daysAgo(80),
      end: today(),
      showPercent: true,
      items: [
        { text: 'نوسازی ناوگان سبک', done: true, owner: 'عملیات' },
        { text: 'راه‌اندازی سامانه‌ی رهگیری', done: true, owner: 'IT' },
        { text: 'قرارداد جدید انبار مرکزی', done: true, owner: 'بازرگانی' },
        { text: 'آموزش رانندگان زنجیره‌ی سرد', done: true, owner: 'آموزش' },
      ],
    },
  }),
];

/* ---------------- مسیر و سفر ---------------- */

const corridor = (): Scene[] => [
  make<MapScene>('map', {
    title: 'کریدور بندر تا پایتخت',
    subtitle: 'از بندرعباس به تهران در ۱۴ ساعت',
    narration: 'محموله از بندرعباس حرکت می‌کند و پس از گذر از اصفهان به تهران می‌رسد.',
    duration: 10,
    map: {
      ...(DEFAULT_SCENE_TEMPLATES.map().map),
      from: 'bandarabbas',
      to: 'tehran',
      mode: 'road',
      routeMode: 'real',
      follow: 'overview',
      arc: 0.08,
      callouts: [
        {
          id: newId('stop'),
          at: 0,
          title: 'بندرعباس',
          text: 'تخلیه و بارگیری در اسکله‌ی کانتینری',
          icon: 'box',
          showIndex: true,
          effect: 'pop',
          hold: 4,
        },
        {
          id: newId('stop'),
          at: 0.55,
          title: 'اصفهان',
          text: 'توقف کوتاه برای بازرسی و سوخت',
          icon: 'check',
          showIndex: true,
          effect: 'slide',
          hold: 4,
        },
        {
          id: newId('stop'),
          at: 1,
          title: 'تهران',
          text: 'تحویل به انبار مرکزی',
          icon: 'truck',
          showIndex: true,
          effect: 'pop',
        },
      ],
    },
  }),
];

const neighborhood = (): Scene[] => [
  make<FocusScene>('focus', {
    title: 'انبار محله',
    subtitle: 'از نمای شهر تا در انبار',
    narration: 'کمی نزدیک‌تر می‌شویم؛ انبار در حاشیه‌ی شرقی شهر قرار دارد.',
    duration: 8,
    focus: {
      ...(DEFAULT_SCENE_TEMPLATES.focus().focus),
      cityId: 'tehran',
      areaLabel: 'شرق تهران',
      targetLabel: 'انبار مرکزی',
      zoom: 0.62,
      showArea: true,
    },
  }),
];

const handmadePath = (): Scene[] => [
  make<TrailScene>('trail', {
    title: 'مسیر دست‌ساز محموله',
    subtitle: 'از بندر تا بازار مقصد',
    narration: 'خط روی صحنه کشیده می‌شود و ایستگاه‌ها یکی‌یکی روشن می‌شوند.',
    duration: 8,
    trail: {
      ...(DEFAULT_SCENE_TEMPLATES.trail().trail),
      mode: 'smooth',
      width: 6,
      points: [
        { x: 0.86, y: 0.74 },
        { x: 0.68, y: 0.46 },
        { x: 0.46, y: 0.6 },
        { x: 0.22, y: 0.32 },
      ],
      labels: ['بندرعباس', 'انبار میانی', 'جاده‌ی ترانزیت', 'بازار مقصد'],
    },
  }),
];

/* ---------------- محصول و فروش ---------------- */

const launch = (): Scene[] => [
  make<TitleScene>('title', {
    title: 'رونمایی نسخه‌ی تازه',
    subtitle: 'سریع‌تر، سبک‌تر، آماده‌ی گزارش',
    kicker: 'محصول',
    narration: 'نسخه‌ی تازه با سه تغییر مهم آمده است.',
    duration: 5,
  }),
];

const market = (): Scene[] => [
  make<ChartScene>('chart', {
    title: 'سهم بازار',
    subtitle: 'ما در برابر سه رقیب',
    narration: 'سهم ما امسال به سی و دو درصد رسیده است.',
    duration: 8,
    chart: {
      chartType: 'pie',
      unit: '٪',
      showValues: true,
      rhythm: true,
      items: [
        { label: 'ما', value: '۳۲', trend: 'up', delta: '۵٪' },
        { label: 'رقیب اول', value: '۲۸', trend: 'flat', delta: '۰٪' },
        { label: 'رقیب دوم', value: '۲۲', trend: 'down', delta: '۲٪' },
        { label: 'بقیه', value: '۱۸', trend: 'flat', delta: '۰٪' },
      ],
    },
  }),
];

const kpis = (): Scene[] => [
  make<StatsScene>('stats', {
    title: 'سه شاخص فروش',
    subtitle: 'این ماه در یک نگاه',
    narration: 'فروش رشد کرد، حاشیه‌ی سود بهتر شد و نرخ بازگشت پایین آمد.',
    duration: 8,
    stats: [
      { label: 'فروش ماه', value: '۴٫۲', hint: 'میلیارد تومان', icon: 'chart', trend: 'up', delta: '۱۲٪' },
      { label: 'حاشیه‌ی سود', value: '۲۳', hint: 'درصد', icon: 'star', trend: 'up', delta: '۳٪' },
      { label: 'نرخ بازگشت کالا', value: '۱٫۸', hint: 'درصد سفارش‌ها', icon: 'check', trend: 'down', delta: '۰٫۵٪' },
    ],
  }),
];

const testimonial = (): Scene[] => [
  make<QuoteScene>('quote', {
    title: 'نظر مشتری',
    subtitle: 'بازخورد کارخانه‌ی مقصد',
    narration: 'مشتری می‌گوید محموله‌ها سر وقت رسیده‌اند.',
    duration: 6,
    quote: 'برای نخستین بار در سه سال گذشته، همه‌ی محموله‌های ماه سر وقت رسیدند.',
    author: 'مدیر زنجیره‌ی تأمین، کارخانه‌ی البرز',
  }),
];

/* ---------------- آموزش ---------------- */

const fivePoints = (): Scene[] => [
  make<BulletsScene>('bullets', {
    title: 'پنج نکته‌ی کلیدی',
    subtitle: 'خلاصه‌ی جلسه‌ی امروز',
    narration: 'پنج نکته را مرور می‌کنیم؛ از ثبت درخواست تا تحویل کالا.',
    duration: 9,
    bullets: [
      'درخواست حمل را پیش از ساعت ۱۴ ثبت کنید',
      'شماره‌ی بارنامه را روی هر بسته بچسبانید',
      'بارهای یخچالی جدا بارگیری می‌شوند',
      'تأیید کیفی پیش از بستن در کامیون',
      'گزارش روزانه را در سامانه ثبت کنید',
    ],
  }),
];

const caseStudy = (): Scene[] => [
  make<HighlightScene>('highlight', {
    title: 'بررسی یک نمونه',
    subtitle: 'جایی که کار گره خورد',
    narration: 'در این گزارش، واژه‌ی تأخیر گمرکی نقطه‌ی اصلی مشکل بود.',
    duration: 8,
    highlight: {
      ...(DEFAULT_SCENE_TEMPLATES.highlight().highlight),
      text: 'بازبینی دو هفته‌ی گذشته نشان داد که تأخیر گمرکی بیشترین اثر را روی زمان تحویل داشته است.',
      phrase: 'تأخیر گمرکی',
      mediaId: null,
      motion: 'zoom-in',
      intensity: 0.6,
    },
  }),
];

const railRoute = (): Scene[] => [
  make<MapScene>('map', {
    title: 'مسیر ریلی بار',
    subtitle: 'از تهران به مشهد در یک شب',
    narration: 'بار ریلی شبانه حرکت می‌کند و صبح به مشهد می‌رسد.',
    duration: 9,
    map: {
      ...(DEFAULT_SCENE_TEMPLATES.map().map),
      from: 'tehran',
      to: 'mashhad',
      mode: 'rail',
      routeMode: 'real',
      follow: 'overview',
      arc: 0.05,
      callouts: [
        { id: newId('stop'), at: 0, title: 'تهران', text: 'بارگیری در پایانه‌ی ریلی', icon: 'box', showIndex: true },
        { id: newId('stop'), at: 1, title: 'مشهد', text: 'تخلیه و تحویل بار', icon: 'check', showIndex: true },
      ],
    },
  }),
];

/* ---------------- شبکه‌های اجتماعی ---------------- */

const instagram = (): Scene[] => [
  make<SocialScene>('social', {
    title: 'اعلان شبکه‌های اجتماعی',
    subtitle: 'یک پست، سه پیام',
    narration: 'این پست برای رونمایی نسخه‌ی تازه منتشر می‌شود.',
    duration: 7,
    social: {
      ...(DEFAULT_SCENE_TEMPLATES.social().social),
      layout: 'post',
      platform: 'instagram',
      author: 'پریزنتیشن استودیو',
      handle: 'present.studio',
      verified: true,
      caption: 'نسخه‌ی تازه با ابزار رسم مسیر و کارت گزارش آماده است. #گزارش #فارسی',
      hashtags: ['#گزارش', '#فارسی'],
      likes: '۲٫۴ هزار',
      comments: '۱۸۶',
      shares: '۹۴',
    },
  }),
];

/** صفحه‌ی روزنامه با دوربین سینمایی (از ۱٫۷۳٫۰) */
const newspaperPage = (): Scene[] => {
  const base = defaultNewspaper();
  const scene = make<NewspaperScene>('newspaper', {
    title: 'کریدور شرق رکورد زد',
    subtitle: 'گزارش ویژه از حمل‌ونقل جاده‌ای',
    narration: 'در هفته‌ی نخست آذر، حجم محموله‌ی کریدور شرق بیست‌ویک درصد رشد کرد.',
    duration: 18,
    newspaper: {
      ...base,
      kicker: 'پرونده‌ی ویژه',
      dateline: 'آذر ۱۴۰۴ · شماره ۲۱۴',
      caption: 'پایانه‌ی بندرعباس؛ صبح روز نخست آذر.',
      chartTitle: 'حجم محموله به تفکیک مبادی',
      shots: base.shots.map((shot, index) =>
        index === 1 ? { ...shot, highlight: 'کمتر از دو روز' } : { ...shot },
      ),
    },
  });
  return [scene];
};

/** صحنه‌ی سه‌بعدی با ورود آیتم‌به‌آیتم و زوم اوت (از ۱٫۷۶٫۰) */
const spatialBoard = (): Scene[] => {
  const scene = make<SpatialScene>('spatial', {
    title: 'شبکه‌ی لجستیک در یک نگاه',
    subtitle: 'پنج عددی که کل مسیر را نشان می‌دهد',
    narration: 'پنج عدد کلیدی شبکه‌ی لجستیک را با هم ببینیم.',
    duration: 13,
    spatial: normalizeSpatial({
      ...DEFAULT_SPATIAL,
      items: [
        { id: 's1', title: 'ورود کالا', value: '۱۲٬۴۰۰', note: 'تن در هفته' },
        { id: 's2', title: 'انبار مرکزی', value: '۹', note: 'پایانه‌ی فعال' },
        { id: 's3', title: 'زمان تحویل', value: '۱٫۸', note: 'روز به‌طور میانگین' },
        { id: 's4', title: 'پوشش مسیر', value: '۳۸', note: 'شهر در شبکه' },
        { id: 's5', title: 'دقت بارنامه', value: '۹۷٪', note: 'بدون مغایرت' },
        { id: 's6', title: 'رشد سالانه', value: '۲۱٪', note: 'نسبت به پارسال' },
      ],
      spread: 1.05,
      depth: 0.8,
      zoomStart: 1.6,
      zoomEnd: 0.74,
    }),
  });
  return [scene];
};

/** تایپوگرافی عنوان + جمله‌ی پایانی (از ۱٫۷۷٫۰) */
const typeStory = (): Scene[] => {
  const title = make<TitleScene>('title', {
    title: 'هر محموله، یک وعده',
    subtitle: 'سه سال، سه برابر ظرفیت',
    kicker: 'گزارش سالانه',
    narration: 'هر محموله یک وعده است؛ سه سال است که ظرفیت را سه برابر کرده‌ایم.',
    duration: 7,
    typeStyle: { reveal: 'words', spring: 1.25, stagger: 0.14, guide: 'underline' },
  });
  const quote = make<QuoteScene>('quote', {
    title: 'جمع‌بندی',
    quote: 'سرعت واقعی، نه در جاده، در تصمیم‌های بین راه سنجیده می‌شود.',
    author: 'مدیر عملیات',
    narration: 'سرعت واقعی در تصمیم‌های بین راه سنجیده می‌شود.',
    duration: 6,
    typeStyle: { reveal: 'lines', spring: 1.1, stagger: 0.18, guide: 'none' },
  });
  return [title, quote];
};

/** اسلایدشوی سینمایی چهار صحنه‌ای (از ۱٫۷۷٫۰) */
const cinemaReel = (): Scene[] => {
  const opener = make<TitleScene>('title', {
    title: 'یک سال در چهار دقیقه',
    subtitle: 'آنچه در ۱۴۰۳ ساختیم',
    kicker: 'مرور سال',
    narration: 'یک سال کاری را در چهار صحنه مرور می‌کنیم.',
    duration: 6,
  });
  const numbers = make<StatsScene>('stats', {
    title: 'سال در سه عدد',
    subtitle: 'رشد نسبت به سال قبل',
    narration: 'سه عدد، کل سال را خلاصه می‌کند.',
    duration: 8,
    stats: [
      { label: 'محموله', value: '۱۴۸٬۰۰۰', hint: '۳۲٪ رشد' },
      { label: 'مسیر فعال', value: '۳۸', hint: 'شهر' },
      { label: 'به‌موقع', value: '۹۶٪', hint: 'تحویل' },
    ],
  });
  const word = make<HighlightScene>('highlight', {
    title: 'آنچه یاد گرفتیم',
    highlight: {
      text: 'هر مسیر تازه، یک قرارداد تازه با مشتری است؛ نه فقط یک خط روی نقشه.',
      phrase: 'قرارداد تازه با مشتری',
      mediaId: null,
      motion: 'zoom-in',
      tilt: 0.2,
      intensity: 0.75,
    },
    narration: 'هر مسیر تازه یک قرارداد تازه با مشتری است.',
    duration: 8,
  });
  const close = make<QuoteScene>('quote', {
    title: 'ادامه دارد',
    quote: 'سال بعد، همین شبکه، دو برابر.',
    author: 'تیم عملیات',
    narration: 'سال بعد، همین شبکه، دو برابر.',
    duration: 5,
    typeStyle: { reveal: 'lines', spring: 1.15, stagger: 0.16, guide: 'none' },
  });
  return [opener, numbers, word, close];
};

/**
 * داشبورد کارت‌ها (۱٫۹۴٫۰): یک تخته با شش کارت و «محو = بلور» — هر کارت در
 * نوبت خودش تیز می‌شود و بقیه تار می‌مانند؛ همان الگوی نمونه‌های داشبوردی.
 */
const dashboardBoard = (): Scene[] => {
  const base = DEFAULT_SCENE_TEMPLATES.board();
  return [
    {
      ...base,
      title: 'داشبورد فروش',
      subtitle: 'یک کارت تیز، بقیه بلور؛ دوربین روی هر کارت می‌ایستد',
      narration:
        'درآمد امروز شانزده و سی دقیقه بود. دو پرداخت در جریان است و هدف ماهانه هشتاد و نه درصد محقق شده.',
      duration: 12,
      itemStart: 0.35,
      itemStagger: 0.14,
      elements: ['bars', 'progress', 'kpi', 'donut', 'line', 'gauge'].map((kind) =>
        widgetDemo(kind as WidgetKind),
      ),
      spotlight: {
        x: 0.5,
        y: 0.5,
        radius: 0.28,
        strength: 0.85,
        mode: 'blur',
        follow: 'auto',
      },
    } as BoardScene,
  ];
};

/* ---------------- موشن‌گرافیک (۲٫۲٫۰) ---------------- */

/**
 * هر نمونه‌ی Pinterest یک قالب است. «امکانات ساخت» چیزی است که خودِ صحنه
 * استفاده می‌کند، پس کاربر می‌تواند همان را در پنل عوض کند؛ نسبتِ تصویر هم
 * خودکار روی مقصدِ همان نمونه می‌نشیند (عمودی/مربع).
 */
const SHAPE_ASPECT: Record<MotionShape, AspectId> = {
  vert: 'vertical',
  square: 'square',
  wide: 'wide',
};

const motionPresets: Preset[] = MOTION_EXAMPLES.map((example) => {
  const scenes = example.make();
  /** سبکِ همین نمونه: پوسته، لهجه، سلیقه و پکِ تایپ (۲٫۵٫۰) */
  const kit = styleKit(example.style);
  return {
    id: `motion-${example.id}`,
    name: example.name,
    description: example.look,
    category: 'motion' as PresetCategory,
    kind: scenes[0]?.kind ?? 'title',
    count: scenes.length,
    build: example.make,
    aspect: SHAPE_ASPECT[example.shape],
    look: example.look,
    usage: example.usage,
    capabilities: example.capabilities,
    needs: example.needs,
    easing: example.easing,
    source: example.pin ?? undefined,
    sourceTitle: example.pinTitle,
    video: example.video || undefined,
    match: example.match,
    theme: kit.theme,
    accent: kit.accent,
    taste: kit.taste,
    styleName: kit.name,
    swatches: kit.swatches,
  };
});

export const PRESETS: Preset[] = [
  {
    id: 'dashboard-board',
    name: 'داشبورد کارت‌ها',
    description: 'شش کارت (میله‌ای، نوار، عدد کلیدی، دونات، خطی، گیج) با فوکس بلور روی کارت فعال',
    category: 'report',
    kind: 'board',
    count: 1,
    build: dashboardBoard,
  },
  {
    id: 'spatial-board',
    name: 'تخته‌ی سه‌بعدی',
    description: 'شش آیتم که یکی‌یکی وارد می‌شوند، دوربین عقب می‌رود و آیتم تازه فوکوس می‌گیرد',
    category: 'report',
    kind: 'spatial',
    count: 1,
    build: spatialBoard,
  },
  {
    id: 'type-story',
    name: 'تایپوگرافی و جمله',
    description: 'عنوان کلمه‌به‌کلمه با خط زیر، بعد یک جمله‌ی پایانی خط‌به‌خط',
    category: 'training',
    kind: 'title',
    count: 2,
    build: typeStory,
  },
  {
    id: 'cinema-reel',
    name: 'اسلایدشوی سینمایی',
    description: 'چهار صحنه پشت سر هم: افتتاحیه، سه عدد، جمله‌ی کلیدی و پایان',
    category: 'report',
    kind: 'title',
    count: 4,
    build: cinemaReel,
  },
  {
    id: 'newspaper-page',
    name: 'صفحه‌ی روزنامه',
    description: 'تیتر، لید، تصویر، نمودار، شاخص و جدول با دوربین سینمایی روی هر بخش',
    category: 'report',
    kind: 'newspaper',
    count: 1,
    build: newspaperPage,
  },
  {
    id: 'weekly-report',
    name: 'گزارش هفتگی',
    description: 'کارت کارها با بازه‌ی یک هفته، تیک و درصد پیشرفت',
    category: 'report',
    kind: 'report',
    count: 1,
    build: weeklyReport,
  },
  {
    id: 'project-progress',
    name: 'پیشرفت پروژه',
    description: 'زمان‌بندی مرحله‌ای با نشان امروز و درصد پیشرفت',
    category: 'report',
    kind: 'report',
    count: 1,
    build: projectProgress,
  },
  {
    id: 'quarter-pack',
    name: 'بسته‌ی گزارش سه‌ماهه',
    description: 'چهار صحنه: عنوان، سه عدد کلیدی، سهم استان‌ها و کارهای انجام‌شده',
    category: 'report',
    kind: 'title',
    count: 4,
    build: quarterPack,
  },
  {
    id: 'corridor',
    name: 'کریدور بندر تا پایتخت',
    description: 'مسیر واقعی جاده با سه کارت توقف و آیکون',
    category: 'route',
    kind: 'map',
    count: 1,
    build: corridor,
  },
  {
    id: 'neighborhood',
    name: 'زوم روی محله',
    description: 'از نمای شهر تا یک مکان دقیق، با برچسب محله',
    category: 'route',
    kind: 'focus',
    count: 1,
    build: neighborhood,
  },
  {
    id: 'handmade-path',
    name: 'مسیر دست‌ساز',
    description: 'خط پیش‌رونده روی مسیر دلخواه با چهار ایستگاه',
    category: 'route',
    kind: 'trail',
    count: 1,
    build: handmadePath,
  },
  {
    id: 'launch',
    name: 'رونمایی محصول',
    description: 'صحنه‌ی عنوان با پیش‌عنوان و نریشن کوتاه',
    category: 'product',
    kind: 'title',
    count: 1,
    build: launch,
  },
  {
    id: 'market-share',
    name: 'سهم بازار',
    description: 'نمودار پای با چهار سهم و اعداد صعودی',
    category: 'product',
    kind: 'chart',
    count: 1,
    build: market,
  },
  {
    id: 'sales-kpis',
    name: 'سه شاخص فروش',
    description: 'سه کارت شاخص با روند و آیکون متحرک',
    category: 'product',
    kind: 'stats',
    count: 1,
    build: kpis,
  },
  {
    id: 'testimonial',
    name: 'نظر مشتری',
    description: 'کارت نقل‌قول با نام گوینده',
    category: 'product',
    kind: 'quote',
    count: 1,
    build: testimonial,
  },
  {
    id: 'five-points',
    name: 'پنج نکته‌ی جلسه',
    description: 'فهرست پنج‌موردی با ورود پله‌ای',
    category: 'training',
    kind: 'bullets',
    count: 1,
    build: fivePoints,
  },
  {
    id: 'case-study',
    name: 'بررسی یک نمونه',
    description: 'هایلایت عبارت کلیدی روی متن گزارش',
    category: 'training',
    kind: 'highlight',
    count: 1,
    build: caseStudy,
  },
  {
    id: 'rail-route',
    name: 'مسیر ریلی بار',
    description: 'مسیر جاده‌آهن تهران تا مشهد با دو کارت مبدأ و مقصد',
    category: 'route',
    kind: 'map',
    count: 1,
    build: railRoute,
  },
  ...motionPresets,
  {
    id: 'instagram-post',
    name: 'پست اینستاگرام',
    description: 'کارت پست با کپشن، هشتگ رنگی و ردیف تعامل',
    category: 'social',
    kind: 'social',
    count: 1,
    build: instagram,
  },
];

/** جست‌وجو در نام و توضیح قالب‌ها */
export function searchPresets(presets: Preset[], query: string): Preset[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return presets;
  return presets.filter(
    (preset) =>
      preset.name.toLowerCase().includes(needle) ||
      preset.description.toLowerCase().includes(needle) ||
      PRESET_CATEGORY_LABELS[preset.category].includes(needle) ||
      /** ۲٫۲٫۰: جست‌وجو در «کاربرد» و «امکانات ساخت» هم می‌گردد */
      (preset.usage ?? '').toLowerCase().includes(needle) ||
      (preset.capabilities ?? []).some((item) => item.toLowerCase().includes(needle)) ||
      (preset.needs ?? []).some((item) => item.toLowerCase().includes(needle)),
  );
}
