/**
 * «سبک‌های موشن» — سازوکارِ پوششِ سلیقه‌ها (۲٫۵٫۰).
 *
 * خواستهٔ کاربر: «این ویدیوها نمونه هستند؛ مواردی شبیه به این‌ها هم سازوکار کن
 * تا انواع و مختلف و سلیقه‌های مختلف را پوشش بدیم… همچنین از موارد CapCut هم
 * می‌توانی الگو بگیری».
 *
 * جوابِ سازوکاری (نه یک‌بارمصرف): هر نمونه به یک **سبک** وصل است و هر سبک چهار
 * چیز را با خودش می‌آورد که کاربر لازم نباشد دستی بگردد:
 *   ۱. پوستهٔ رنگی (`theme`) — از میانِ همان ۱۸ پوستهٔ برنامه
 *   ۲. رنگِ لهجه (`accent`)
 *   ۳. پکِ تایپوگرافیِ ریتمیک (کلمه‌به‌کلمه / خط‌به‌خط / زیرخط) — اگر سبک بخواهد
 *   ۴. حسِ حرکت (`easing`)
 *
 * سه رنگِ `swatches` فقط برای نمایش در کارتِ پنل است تا کاربر پیش از درج ببیند
 * رنگ‌بندی چه حالی دارد. `ref` می‌گوید این سبک از کدام خانوادهٔ بصریِ همان ۴۱
 * ویدیو آمده (شماره‌ی برگهٔ تامبنیل در `docs/refs/all-41-thumbs.jpg`) و
 * `capcut` می‌گوید از کدام الگوی CapCut برداشته شده — تا هیچ ادعایی بی‌پشتوانه
 * نماند.
 */

import type { ThemeId } from '../types';
import type { ThemeGroup } from './themes';
import type { TypeStyle } from './typography';

/** سلیقه = همان گروه‌بندیِ پوسته‌ها (تیره / روشن / پاستیلی / لوکس) */
export type MotionTaste = ThemeGroup;

export const MOTION_TASTES: MotionTaste[] = ['dark', 'light', 'pastel', 'luxe'];

export const MOTION_TASTE_LABELS: Record<MotionTaste, string> = {
  dark: 'تیره و دراماتیک',
  light: 'روشن و تمیز',
  pastel: 'پاستیلی و نرم',
  luxe: 'لوکس و کلاسیک',
};

export interface MotionStyleKit {
  id: string;
  /** نام فارسی که روی کارت دیده می‌شود */
  name: string;
  /** یک جمله: چه حسی می‌دهد و کجا به کار می‌آید */
  pitch: string;
  taste: MotionTaste;
  theme: ThemeId;
  accent: string;
  /** سه رنگِ نمایشی: زمینه، لهجه، مکمل */
  swatches: [string, string, string];
  /** پکِ تایپوگرافیِ ریتمیک؛ `null` = یک‌جا و آرام */
  type: TypeStyle | null;
  easing: 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';
  /** خانوادهٔ بصری در برگهٔ ۴۱ تامبنیل */
  ref: string;
  /** الگوی CapCut که همین سبک از آن برداشته شده (اگر باشد) */
  capcut?: string;
}

export const STYLE_KITS: MotionStyleKit[] = [
  {
    id: 'neon-night',
    name: 'نئونِ شبانه',
    pitch: 'تیترِ درشت روی شب، با کلمه‌هایی که یکی‌یکی روشن می‌شوند؛ برای ریلزِ آموزشی و معرفیِ اپ.',
    taste: 'dark',
    theme: 'midnight',
    accent: '#b78bff',
    swatches: ['#0a0716', '#b78bff', '#38e8c8'],
    type: { reveal: 'words', spring: 0.6, stagger: 0.18, guide: 'none' },
    easing: 'snappy',
    ref: 'برگهٔ ۱۰ و ۳۶ (جست‌وجوی بنفشِ نئون، پنلِ تیره)',
    capcut: 'تیترِ درخشانِ کلمه‌به‌کلمه',
  },
  {
    id: 'gold-noir',
    name: 'طلا روی سیاه',
    pitch: 'کمان‌های طلایی، محوِ آرام و عددهای درصدی؛ برای برندِ لوکس، املاک و رویداد.',
    taste: 'dark',
    theme: 'abyss',
    accent: '#e8c37a',
    swatches: ['#0a0908', '#e8c37a', '#f4efe6'],
    type: null,
    easing: 'dramatic',
    ref: 'برگهٔ ۰۴، ۰۵ و ۱۷ (کمانِ طلایی روی سیاه، تایپِ سینمایی)',
    capcut: 'فیدِ سینمایی با حلقهٔ درصد',
  },
  {
    id: 'cinema-mono',
    name: 'سینماییِ سیاه‌وسفید',
    pitch: 'سیاهِ خالص، سفیدِ درشت و برشِ سریع؛ برای شورتِ آموزشی و «ترند» گفتن.',
    taste: 'dark',
    theme: 'graphite',
    accent: '#ffffff',
    swatches: ['#0b0b0f', '#ffffff', '#8b8b96'],
    type: { reveal: 'lines', spring: 0.15, stagger: 0.1, guide: 'none' },
    easing: 'snappy',
    ref: 'برگهٔ ۰۱، ۰۷، ۳۲ و ۳۹ (نوارِ نور روی تاریکی، بافتِ ابریشمی)',
    capcut: 'برشِ سریع روی سیاه + زومِ کوبشی',
  },
  {
    id: 'swiss-paper',
    name: 'سوئیسِ کاغذی',
    pitch: 'کاغذِ روشن، حروفِ ریزِ دقیق و یک عددِ درشت؛ برای گزارش، جدولِ مقایسه و قالبِ ادیت.',
    taste: 'light',
    theme: 'paper',
    accent: '#111111',
    swatches: ['#fbfaf7', '#111111', '#2f6df6'],
    type: { reveal: 'lines', spring: 0.1, stagger: 0.07, guide: 'underline' },
    easing: 'gentle',
    ref: 'برگهٔ ۰۹، ۲۱، ۲۳ و ۲۵ (Calendar Kit، «Cut the extras»، Glasser)',
    capcut: 'تایپوگرافیِ چپ‌چینِ مینیمال',
  },
  {
    id: 'corporate-sky',
    name: 'آبیِ شرکتی',
    pitch: 'آبیِ تمیز، نمودار و چند قدمِ شماره‌دار؛ برای معرفیِ خدمات، استخدام و گزارشِ سه‌ماهه.',
    taste: 'light',
    theme: 'sky',
    accent: '#2563eb',
    swatches: ['#eff5ff', '#2563eb', '#0f2547'],
    type: null,
    easing: 'smooth',
    ref: 'برگهٔ ۱۳، ۲۲ و ۳۷ (صفحه‌های ایزومتریک، «INDUSTRIES HIRING»، کارتِ Projects)',
    capcut: 'اسلایدِ شرکتی با ورودِ پله‌ای',
  },
  {
    id: 'pop-candy',
    name: 'پاپِ رنگی',
    pitch: 'رنگ‌های شیرین، کارت‌های چسبان و استیکرِ کج؛ برای فروش، تخفیف و شبکه‌های اجتماعی.',
    taste: 'pastel',
    theme: 'peach',
    accent: '#ff4d8d',
    swatches: ['#fff1f6', '#ff4d8d', '#7c5cff'],
    type: { reveal: 'words', spring: 0.7, stagger: 0.09, guide: 'none' },
    easing: 'snappy',
    ref: 'برگهٔ ۰۶، ۲۸ و ۳۸ (کلاژِ رنگارنگِ سوشال، داشبوردِ آبی)',
    capcut: 'استیکرِ پاپ + کالاوتِ چسبان',
  },
  {
    id: 'eco-emerald',
    name: 'سبزِ اکو',
    pitch: 'سبزِ آرام، سه ستون و عددهای واقعی؛ برای پایداری، کشاورزی و گزارشِ اثر.',
    taste: 'light',
    theme: 'mint',
    accent: '#12a06b',
    swatches: ['#f1fbf6', '#12a06b', '#0b3d2e'],
    type: null,
    easing: 'gentle',
    ref: 'برگهٔ ۱۵ و ۱۸ (اسلایدشوی طبیعت، نقطهٔ سبزِ درخشان)',
    capcut: 'ورودِ نرمِ کارت‌ها',
  },
  {
    id: 'luxe-champagne',
    name: 'شامپاینیِ لوکس',
    pitch: 'کرم و طلایی با قابِ دوتایی؛ برای منو، قیمت، دعوت‌نامه و ویدیوی برندِ شخصی.',
    taste: 'luxe',
    theme: 'champagne',
    accent: '#c9a227',
    swatches: ['#f7f1e3', '#c9a227', '#1d1a14'],
    type: null,
    easing: 'dramatic',
    ref: 'برگهٔ ۲۹ و ۳۴ (محصولِ کرمِ movo، لوگوی قایقِ بادبانی)',
    capcut: 'قابِ لوکس + محوِ آهسته',
  },
  {
    id: 'royal-navy',
    name: 'سرمه‌ایِ سلطنتی',
    pitch: 'سرمهٔ عمیق با خطِ طلاییِ نازک؛ برای تیزرِ افتتاحیه، دعوتِ رسمی و معرفیِ سالن.',
    taste: 'luxe',
    theme: 'navy',
    accent: '#d8b25a',
    swatches: ['#0d1b33', '#d8b25a', '#f2ede2'],
    type: { reveal: 'lines', spring: 0.2, stagger: 0.1, guide: 'underline' },
    easing: 'dramatic',
    ref: 'برگهٔ ۲۴ و ۳۴ (قابِ برند، لوگوی تک روی زمینهٔ نرم)',
    capcut: 'تیزرِ افتتاحیه با ورودِ خط‌به‌خط',
  },
  {
    id: 'vapor-pastel',
    name: 'پاستیلِ رؤیایی',
    pitch: 'بنفشِ محو، گرادیانِ نرم و کارت‌های شناور؛ برای اپ، فناوری و ویدیوی «حالِ خوب».',
    taste: 'pastel',
    theme: 'lilac',
    accent: '#8f7bff',
    swatches: ['#f4f0ff', '#8f7bff', '#ffd6e8'],
    type: { reveal: 'words', spring: 0.6, stagger: 0.14, guide: 'none' },
    easing: 'gentle',
    ref: 'برگهٔ ۳۴ و ۴۱ (لوگو روی گرادیانِ نرم، ابرِ سفید)',
    capcut: 'کارتِ شیشه‌ایِ شناور',
  },
  {
    id: 'retro-paper',
    name: 'کلاژِ کاغذی',
    pitch: 'کاغذِ کرم، متنِ روزنامه‌ای و کلمهٔ هایلایت‌شده؛ برای محتوای فکری و روایتِ برند.',
    taste: 'light',
    theme: 'sand',
    accent: '#c2410c',
    swatches: ['#f7f0e4', '#c2410c', '#2a1c10'],
    type: null,
    easing: 'smooth',
    ref: 'برگهٔ ۱۶ و ۱۹ (تیترِ روزنامه، کلاژِ وینتیج)',
    capcut: 'هایلایتِ کلمه با کادر',
  },
];

export function styleKit(id: string | undefined): MotionStyleKit {
  return STYLE_KITS.find((kit) => kit.id === id) ?? STYLE_KITS[0];
}

export const STYLE_KIT_IDS = STYLE_KITS.map((kit) => kit.id);

/**
 * سبکِ ۱۶ نمونهٔ ویدیویی (۲٫۲٫۰ تا ۲٫۳٫۱). هر نمونه با آنچه در فریم‌هایش دیده
 * شد به نزدیک‌ترین سبک وصل می‌شود؛ نمونه‌های تازه خودشان فیلدِ `style` دارند.
 */
export const STYLE_OF_EXAMPLE: Record<string, string> = {
  'mg-crm-six-weeks': 'corporate-sky',
  'mg-seo-intent': 'swiss-paper',
  'mg-world-money': 'cinema-mono',
  'mg-typo-poster': 'retro-paper',
  'mg-nobody-wants': 'swiss-paper',
  'mg-data-endpoints': 'swiss-paper',
  'mg-digital-agency': 'pop-candy',
  'mg-counter-wave': 'retro-paper',
  'mg-live-dashboard': 'corporate-sky',
  'mg-hex-infographic': 'corporate-sky',
  'mg-minimal-calendar': 'swiss-paper',
  'mg-trend-montage': 'cinema-mono',
  'mg-interview-chat': 'vapor-pastel',
  'mg-course-cta': 'corporate-sky',
  'mg-portfolio-chips': 'pop-candy',
  'mg-newspaper-kinetic': 'retro-paper',
};
