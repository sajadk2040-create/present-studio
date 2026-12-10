/**
 * پک تایپوگرافی ریتمیک: ورود کلمه‌به‌کلمه، کشش/فنر و خط‌گرافی.
 *
 * عنوان‌ها و نقل‌قول‌ها با این تنظیمات «تایپ» می‌شوند: هر واژه با کمی تأخیر از
 * واحد قبلی می‌آید، با فنر کمی بزرگ می‌شود و می‌نشیند، و در پایان یک خط
 * زیر عنوان کشیده می‌شود. پیش‌فرض `null` است، یعنی هیچ‌کدام از این‌ها اعمال
 * نمی‌شود و پروژه‌های قدیمی همان تصویر قبل را می‌دهند.
 */

export type TypeReveal = 'none' | 'words' | 'lines';
export type TypeGuide = 'none' | 'underline';

export const TYPE_REVEALS: TypeReveal[] = ['none', 'words', 'lines'];

export const TYPE_REVEAL_LABELS: Record<TypeReveal, string> = {
  none: 'یک‌جا',
  words: 'کلمه‌به‌کلمه',
  lines: 'خط‌به‌خط',
};

export const TYPE_GUIDES: TypeGuide[] = ['none', 'underline'];

export const TYPE_GUIDE_LABELS: Record<TypeGuide, string> = {
  none: 'بدون خط',
  underline: 'زیرخط کشیده‌شونده',
};

export interface TypeStyle {
  reveal: TypeReveal;
  /** کشش فنر: ۰ خشک، ۰٫۵ متعادل، ۱ فنری */
  spring: number;
  /** فاصله‌ی زمانی هر واحد با واحد بعدی (ثانیه) */
  stagger: number;
  guide: TypeGuide;
}

export const DEFAULT_TYPE_STYLE: TypeStyle = {
  reveal: 'words',
  spring: 0.4,
  stagger: 0.12,
  guide: 'underline',
};

const clamp = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

/** تنظیمات تایپوگرافی را سالم می‌کند؛ `null` یعنی «دست نزن» */
export function normalizeTypeStyle(value?: Partial<TypeStyle> | null): TypeStyle | null {
  if (!value) return null;
  const reveal = TYPE_REVEALS.includes(value.reveal as TypeReveal)
    ? (value.reveal as TypeReveal)
    : DEFAULT_TYPE_STYLE.reveal;
  const guide = TYPE_GUIDES.includes(value.guide as TypeGuide)
    ? (value.guide as TypeGuide)
    : DEFAULT_TYPE_STYLE.guide;
  return {
    reveal,
    spring: clamp(value.spring, DEFAULT_TYPE_STYLE.spring, 0, 1),
    stagger: clamp(value.stagger, DEFAULT_TYPE_STYLE.stagger, 0.02, 0.5),
    guide,
  };
}

/** زمان شروع واحد شماره‌ی `index` (ثانیه از ابتدای صحنه) */
export function unitStart(index: number, style: TypeStyle, base = 0.16): number {
  return base + Math.max(0, index) * style.stagger;
}

/**
 * پیشرفت واحد: ۰ = نیامده، ۱ = نشسته. مدت هر واحد با فاصله‌ی واحدها جمع
 * نمی‌شود تا با stagger بزرگ متن بی‌جهت کند نشود.
 */
export function unitProgress(local: number, index: number, style: TypeStyle, base = 0.16): number {
  const duration = Math.max(0.3, Math.min(0.6, style.stagger * 3.2));
  const start = unitStart(index, style, base);
  const value = (local - start) / duration;
  return Math.min(1, Math.max(0, value));
}

/**
 * ایزینگ «برگشت فنری» (back-out): از صفر تا یک، با کمی رد شدن از یک و
 * برگشت. `spring` صفر یعنی ایزینگ نرم معمولی.
 */
export function backOut(progress: number, spring: number): number {
  const p = Math.min(1, Math.max(0, progress));
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const s = Math.min(1, Math.max(0, spring)) * 1.4;
  if (s < 0.001) return 1 - Math.pow(1 - p, 3);
  const q = p - 1;
  return 1 + (s + 1) * q * q * q + s * q * q;
}

/** مقیاس هر واحد (کمی کوچک می‌آید و با فنر می‌نشیند) */
export function unitScale(progress: number, spring: number): number {
  return 0.9 + 0.1 * backOut(progress, spring);
}

/** جابه‌جایی عمودی هر واحد (پیکسل) — با نشستن واحد صفر می‌شود */
export function unitLift(progress: number, spring: number, distance = 26): number {
  return (1 - backOut(progress, spring)) * distance;
}

/** شفافیت هر واحد؛ کمی تندتر از نشستن کامل می‌رسد تا متن زودتر خوانا شود */
export function unitAlpha(progress: number, spring: number): number {
  return Math.min(1, Math.max(0, backOut(progress, spring) * 1.7));
}

/** پیشرفت کشیده‌شدن خط زیر عنوان، پس از نشستن آخرین واحد */
export function guideProgress(local: number, units: number, style: TypeStyle, base = 0.16): number {
  const last = unitStart(Math.max(0, units - 1), style, base);
  const value = (local - last - 0.12) / 0.55;
  return Math.min(1, Math.max(0, value));
}
