/**
 * پایه‌ی حرکت و فرم صحنه.
 *
 * همه‌ی انیمیشن‌های پروژه (ورود کارت‌ها، ظاهر شدن موردهای فهرست، محو شدن
 * صحنه، حرکت دوربین و…) از همین توابع استفاده می‌کنند تا حس حرکت در کل
 * ارائه یک‌دست باشد. کاربر یک «حس حرکت» انتخاب می‌کند، نه ده عدد جدا برای
 * هر صحنه.
 */

export type EasingName = 'smooth' | 'gentle' | 'snappy' | 'dramatic' | 'linear';

const clamp01 = (value: number): number => (value <= 0 ? 0 : value >= 1 ? 1 : value);

const cubicInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const sineInOut = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

const outQuint = (t: number): number => 1 - Math.pow(1 - t, 5);

/**
 * همان easeInOutCubic با شروع آرام‌تر و میانه‌ی سریع‌تر؛ حس «سینمایی» می‌دهد
 * بدون آن‌که از ۱ رد شود (پس برای شفافیت و مقیاس هر دو بی‌خطر است).
 */
const cinematic = (t: number): number => {
  const eased = cubicInOut(t);
  return eased <= 0 ? 0 : eased >= 1 ? 1 : eased;
};

export const EASINGS: Record<EasingName, (t: number) => number> = {
  /** نرم و پیش‌فرض (همان smoothstep قبلی) */
  smooth: (t) => t * t * (3 - 2 * t),
  /** آرام و بی‌ضربه، مناسب روایت آرام */
  gentle: sineInOut,
  /** تند و قاطع؛ برای گزارش‌های خبری */
  snappy: outQuint,
  /** سینمایی: شروع کشیده، میانه‌ی پرانرژی و فرود نرم */
  dramatic: cinematic,
  /** بدون میان‌یابی (حرکت خطی) */
  linear: (t) => t,
};

export const EASING_LABELS: Record<EasingName, string> = {
  smooth: 'نرم (پیش‌فرض)',
  gentle: 'آرام و بی‌ضربه',
  snappy: 'تند و قاطع',
  dramatic: 'سینمایی',
  linear: 'خطی',
};

export const EASING_ORDER: EasingName[] = ['smooth', 'gentle', 'snappy', 'dramatic', 'linear'];

/** میان‌یابی زمان‌بندی‌شده؛ خروجی همیشه بین ۰ و ۱ است */
export function ease(name: EasingName | undefined, t: number): number {
  const fn = EASINGS[(name ?? 'smooth') as EasingName] ?? EASINGS.smooth;
  return clamp01(fn(clamp01(t)));
}

export interface MotionSettings {
  /** حس حرکت کل ارائه */
  easing: EasingName;
  /**
   * ضریب گوشه‌های گرد (۰ تا ۲).
   * ۰ = گوشه‌ی تیز، ۱ = اندازه‌ی پیش‌فرض، ۲ = خیلی گرد.
   */
  radius: number;
}

export const DEFAULT_MOTION: MotionSettings = { easing: 'smooth', radius: 1 };

export const RADIUS_MIN = 0;
export const RADIUS_MAX = 2;

/** پر کردن تنظیم‌های ناقص/قدیمی با پیش‌فرض‌ها */
export function normalizeMotion(value?: Partial<MotionSettings> | null): MotionSettings {
  const easing = EASING_ORDER.includes((value?.easing ?? '') as EasingName)
    ? (value!.easing as EasingName)
    : DEFAULT_MOTION.easing;
  const raw = Number(value?.radius);
  const radius = Number.isFinite(raw) ? Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, raw)) : DEFAULT_MOTION.radius;
  return { easing, radius };
}

/**
 * اندازه‌ی گوشه‌ی یک شکل پس از اعمال ضریب پروژه.
 * برای گوشه‌ی «کاملاً گرد» (نصف ارتفاع) هم سقف طبیعی همان نصف ارتفاع است.
 */
export function scaledRadius(base: number, radius: number, width: number, height: number): number {
  const value = base * (Number.isFinite(radius) ? radius : 1);
  return Math.max(0, Math.min(value, width / 2, height / 2));
}
