/**
 * نسبت تصویر خروجی (از ۱٫۶۵٫۰).
 *
 * صحنه‌ها همیشه در فضای طراحی ۱۶۰۰×۹۰۰ (۱۶:۹) ساخته می‌شوند. برای خروجی
 * ۹:۱۶ و ۱:۱ همان ترکیب با **عرض کامل قاب** رسم می‌شود، پسزمینه و نوارهای
 * پایین (زیرنویس، نوار پیشرفت) تا لبه‌های قاب کشیده می‌شوند و بالای قاب جای
 * نشان برند و شماره‌ی صحنه است. به این ترتیب هیچ پروژه‌ای دوباره‌چیده نمی‌شود
 * و خروجی عمودی همان ترکیبِ خوانا را با فضای عمودی بیشتر می‌دهد.
 */

export type AspectId = 'wide' | 'vertical' | 'square';

export interface AspectDef {
  id: AspectId;
  /** برچسب فارسی برای دکمه‌ها */
  label: string;
  /** توضیح کوتاه */
  note: string;
  /** نسبت عرض به ارتفاع */
  ratio: number;
  /** ضرب نسبت برای CSS (مثلاً 0.5625) */
  cssRatio: string;
}

export const ASPECTS: AspectDef[] = [
  {
    id: 'wide',
    label: '۱۶:۹ افقی',
    note: 'یوتیوب، تلویزیون و نمایش روی لپ‌تاپ',
    ratio: 16 / 9,
    cssRatio: '16 / 9',
  },
  {
    id: 'vertical',
    label: '۹:۱۶ عمودی',
    note: 'استوری، ریلز و شورتس (تلفن در دست)',
    ratio: 9 / 16,
    cssRatio: '9 / 16',
  },
  {
    id: 'square',
    label: '۱:۱ مربع',
    note: 'پست اینستاگرام و لینکدین',
    ratio: 1,
    cssRatio: '1 / 1',
  },
];

export const DEFAULT_ASPECT: AspectId = 'wide';

export function normalizeAspect(value: unknown): AspectId {
  return ASPECTS.some((item) => item.id === value) ? (value as AspectId) : DEFAULT_ASPECT;
}

export function aspectDef(id: AspectId | undefined): AspectDef {
  return ASPECTS.find((item) => item.id === normalizeAspect(id)) ?? ASPECTS[0];
}

/**
 * اندازه‌ی خروجی از «ضلع کوچک» (۷۲۰، ۱۰۸۰، ۱۴۴۰، ۲۱۶۰).
 * افقی: ضلع کوچک = ارتفاع؛ عمودی: عرض؛ مربع: هر دو.
 * همه‌ی اندازه‌ها زوج‌اند تا کدک‌های ویدیو راحت‌تر قبول کنند.
 */
export function sizeFor(aspect: AspectId, shortSide: number): { width: number; height: number } {
  const short = Math.max(240, Math.round(shortSide));
  const even = (value: number) => Math.round(value / 2) * 2;
  switch (normalizeAspect(aspect)) {
    case 'vertical':
      return { width: even(short), height: even(short * (16 / 9)) };
    case 'square':
      return { width: even(short), height: even(short) };
    case 'wide':
    default:
      return { width: even(short * (16 / 9)), height: even(short) };
  }
}

/** کیفیت‌های پیشنهادی؛ مقدار هر گزینه «ضلع کوچک» است */
export const QUALITIES: Array<{ label: string; short: number }> = [
  { label: 'HD', short: 720 },
  { label: 'Full HD', short: 1080 },
  { label: '2K', short: 1440 },
  { label: '4K', short: 2160 },
];

/** چیدمان قاب: باند محتوا، نوارهای چسبیده به لبه‌ها و مقیاس پس‌زمینه‌ی تمام‌قد */
export interface FrameLayout {
  /** مقیاس محتوای ۱۶۰۰×۹۰۰ نسبت به بوم */
  k: number;
  /** جای باند محتوا روی بوم */
  x: number;
  y: number;
  bandWidth: number;
  bandHeight: number;
  /** قاب از باند بزرگ‌تر است (عمودی/مربع) */
  fullBleed: boolean;
  /** مقیاس و جای پس‌زمینه‌ی تمام‌قد (cover) */
  coverK: number;
  coverX: number;
  coverY: number;
  /** لنگر نوارهای پایین (زیرنویس و نوار پیشرفت) */
  bottomY: number;
  /** لنگر نوارهای بالا (برند و شماره‌ی صحنه) */
  topY: number;
}

/**
 * چیدمان قاب برای یک بوم مشخص. برای ۱۶:۹ خروجی مثل قبل است (باند در مرکز،
 * بدون کشیدگی)؛ برای عمودی/مربع محتوا با عرض کامل در وسط و نوارها روی لبه‌ها.
 */
export function frameLayout(canvasWidth: number, canvasHeight: number, aspect: AspectId): FrameLayout {
  const cw = Math.max(1, canvasWidth);
  const ch = Math.max(1, canvasHeight);
  const k = Math.min(cw / 1600, ch / 900);
  const bandWidth = 1600 * k;
  const bandHeight = 900 * k;
  const x = (cw - bandWidth) / 2;
  const y = (ch - bandHeight) / 2;
  const fullBleed = normalizeAspect(aspect) !== 'wide';
  const coverK = Math.max(cw / 1600, ch / 900);
  return {
    k,
    x,
    y,
    bandWidth,
    bandHeight,
    fullBleed,
    coverK,
    coverX: (cw - 1600 * coverK) / 2,
    coverY: (ch - 900 * coverK) / 2,
    bottomY: fullBleed ? ch - bandHeight : y,
    topY: fullBleed ? 0 : y,
  };
}
