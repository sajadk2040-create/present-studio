/**
 * حالت‌های خواندن (Reading modes)
 *
 * هر حالت مجموعه‌ای از تنظیم‌های متنی و صوتی است که «چطور خوانده شود» را
 * تعیین می‌کند: لحن، سرعت، شدت مکث، تأکید و فاصله‌ی بین جمله‌ها.
 *
 * نکته‌ی مهم: Piper/VITS با این دو مدل فارسی، احساس واقعی (شادی/غم) تولید
 * نمی‌کند؛ این حالت‌ها با تغییر متن، مکث، سرعت و تأکید «شبیه‌سازی» می‌شوند.
 */

export type ReadingModeId =
  | 'anchor' // گویندگی رسمی/خبری
  | 'conversation' // مکالمه‌ی طبیعی
  | 'audiobook' // کتاب‌خوانی و روایت
  | 'navigation' // راهنمای مسیریابی
  | 'teaching'; // آموزشی و توضیحی

export type EmphasisStyle = 'normal' | 'strong' | 'soft';

export interface ReadingMode {
  id: ReadingModeId;
  label: string;
  /** توضیح کوتاه برای رابط کاربری */
  hint: string;
  /** لحن متن (نرمال‌سازی ساخت‌های کتابی) */
  tone: 'natural' | 'spoken' | 'formal';
  /** ضریب سرعت نسبت به سرعت پایه (۱ = بدون تغییر) */
  rateScale: number;
  /** ضریب شدت مکث‌گذاری (۰ = خاموش) */
  pauseScale: number;
  /** سبک تأکید پیشنهادی */
  emphasis: EmphasisStyle;
  /** فاصله‌ی اضافه بین جمله‌ها (میلی‌ثانیه) — در خواندن و خروجی ویدیو */
  sentenceGapMs: number;
  /** اصلاح ساختار جمله (نقطه‌گذاری و شکستن جمله‌های دنباله‌دار) */
  repairSentences: boolean;
}

export const READING_MODES: ReadingMode[] = [
  {
    id: 'anchor',
    label: 'گویندگی رسمی',
    hint: 'شمرده و واضح، مکث کامل بین جمله‌ها، مناسب خبر و گزارش',
    tone: 'formal',
    rateScale: 0.95,
    pauseScale: 1.25,
    emphasis: 'strong',
    sentenceGapMs: 320,
    repairSentences: true,
  },
  {
    id: 'conversation',
    label: 'مکالمه طبیعی',
    hint: 'سرعت روزمره، مکث کوتاه، جمله‌بندی روان',
    tone: 'spoken',
    rateScale: 1.08,
    pauseScale: 0.8,
    emphasis: 'normal',
    sentenceGapMs: 140,
    repairSentences: true,
  },
  {
    id: 'audiobook',
    label: 'کتاب‌خوانی و روایت',
    hint: 'آرام‌تر، مکث در پایان پاراگراف، تأکید ملایم',
    tone: 'natural',
    rateScale: 0.88,
    pauseScale: 1.4,
    emphasis: 'soft',
    sentenceGapMs: 420,
    repairSentences: true,
  },
  {
    id: 'navigation',
    label: 'راهنمای مسیریابی',
    hint: 'سریع و کوتاه، مکث مشخص بین دستورها، تأکید روی جهت‌ها',
    tone: 'natural',
    rateScale: 1.12,
    pauseScale: 1.1,
    emphasis: 'strong',
    sentenceGapMs: 260,
    repairSentences: true,
  },
  {
    id: 'teaching',
    label: 'آموزشی و توضیحی',
    hint: 'تلفظ واضح اصطلاحات و اعداد، مکث برای فهم بهتر',
    tone: 'natural',
    rateScale: 0.92,
    pauseScale: 1.3,
    emphasis: 'normal',
    sentenceGapMs: 300,
    repairSentences: true,
  },
];

export const DEFAULT_READING_MODE: ReadingModeId = 'anchor';

export function getReadingMode(id: ReadingModeId | undefined): ReadingMode {
  return READING_MODES.find((mode) => mode.id === id) ?? READING_MODES[0];
}

export const EMPHASIS_LABELS: Record<EmphasisStyle, string> = {
  normal: 'عادی',
  strong: 'تأکید بیشتر',
  soft: 'آرام و ملایم',
};
