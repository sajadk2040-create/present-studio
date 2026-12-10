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
  /**
   * شدت زوم کارت‌ها (۰ تا ۱٫۵). ۰ = کارت‌ها بدون زوم ظاهر می‌شوند
   * (رفتار پروژه‌های قدیمی)، ۱ = زوم کامل و آشکار.
   */
  cardZoom: number;
}

export const DEFAULT_MOTION: MotionSettings = { easing: 'smooth', radius: 1, cardZoom: 0 };

export const CARD_ZOOM_MIN = 0;
export const CARD_ZOOM_MAX = 1.5;

export const RADIUS_MIN = 0;
export const RADIUS_MAX = 2;

/** پر کردن تنظیم‌های ناقص/قدیمی با پیش‌فرض‌ها */
export function normalizeMotion(value?: Partial<MotionSettings> | null): MotionSettings {
  const easing = EASING_ORDER.includes((value?.easing ?? '') as EasingName)
    ? (value!.easing as EasingName)
    : DEFAULT_MOTION.easing;
  const raw = Number(value?.radius);
  const radius = Number.isFinite(raw) ? Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, raw)) : DEFAULT_MOTION.radius;
  const cardZoom = normalizeCardZoom(value?.cardZoom);
  return { easing, radius, cardZoom };
}

/**
 * اندازه‌ی گوشه‌ی یک شکل پس از اعمال ضریب پروژه.
 * برای گوشه‌ی «کاملاً گرد» (نصف ارتفاع) هم سقف طبیعی همان نصف ارتفاع است.
 */
export function scaledRadius(base: number, radius: number, width: number, height: number): number {
  const value = base * (Number.isFinite(radius) ? radius : 1);
  return Math.max(0, Math.min(value, width / 2, height / 2));
}

/* ------------------------------ فوکس و اسکرول ------------------------------ */

/** ناحیه‌ی روشن (فوکس)؛ همه‌ی اعداد نسبت به اندازه‌ی صحنه‌اند (۰ تا ۱) */
export interface SceneFocus {
  x: number;
  y: number;
  /** شعاع ناحیه‌ی روشن */
  radius: number;
  /** شدت محو شدن اطراف */
  strength: number;
}

export const DEFAULT_FOCUS: SceneFocus = { x: 0.5, y: 0.46, radius: 0.3, strength: 0.62 };

export function normalizeFocus(value?: Partial<SceneFocus> | null): SceneFocus | null {
  if (!value) return null;
  const num = (input: unknown, fallback: number, min: number, max: number): number => {
    const parsed = Number(input);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
  };
  return {
    x: num(value.x, DEFAULT_FOCUS.x, 0, 1),
    y: num(value.y, DEFAULT_FOCUS.y, 0, 1),
    radius: num(value.radius, DEFAULT_FOCUS.radius, 0.05, 1),
    strength: num(value.strength, DEFAULT_FOCUS.strength, 0, 1),
  };
}

/** شدت اسکرول سینمایی؛ ۰ یعنی محتوا ثابت می‌ماند */
export function normalizeScroll(value?: number | null): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(1, Math.max(0, parsed));
}

/**
 * جابه‌جایی آرام محتوای صحنه در طول زمان (اسکرول سینمایی).
 * `progress` باید از ۰ تا ۱ و از قبل با منحنی حرکت نرم شده باشد.
 */
export function cinematicDrift(intensity: number, progress: number): { dy: number; scale: number } {
  const amount = normalizeScroll(intensity);
  const p = clamp01(progress);
  return {
    dy: -amount * 46 * p,
    scale: 1 + amount * 0.032 * p,
  };
}

/* ------------------------------- زوم کارت‌ها ------------------------------- */

/** شدت زوم کارت‌ها را در بازه‌ی مجاز نگه می‌دارد */
export function normalizeCardZoom(value?: number | null): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_MOTION.cardZoom;
  return Math.min(CARD_ZOOM_MAX, Math.max(CARD_ZOOM_MIN, parsed));
}

/**
 * شدت زوم برای یک صحنه: مقدار خود صحنه مقدم است، وگرنه پیش‌فرض پروژه.
 * صفر یعنی «بدون زوم»، پس اگر صحنه صفر بدهد پروژه جای آن را نمی‌گیرد.
 */
export function effectiveCardZoom(
  sceneValue: number | null | undefined,
  projectValue?: number | null,
): number {
  if (typeof sceneValue === 'number' && Number.isFinite(sceneValue)) return normalizeCardZoom(sceneValue);
  return normalizeCardZoom(projectValue);
}

/**
 * مقیاس یک کارت در لحظه‌ی ورود/خروج.
 * `enter` پیشرفت ورود (۰ = تازه شروع، ۱ = جا افتاده) و `exit` پیشرفت
 * خروج است؛ هر دو باید از قبل با منحنی حرکت نرم شده باشند.
 * با شدت ۰ همیشه ۱ برمی‌گردد تا ظاهر پروژه‌های قدیمی دست‌نخورده بماند.
 */
export function cardZoomScale(amount: number, enter: number, exit = 0): number {
  const strength = normalizeCardZoom(amount);
  if (strength <= 0.001) return 1;
  const enterProgress = clamp01(enter);
  const exitProgress = clamp01(exit);
  const growIn = 1 - 0.2 * strength * (1 - enterProgress);
  const shrinkOut = 1 - 0.12 * strength * exitProgress;
  const scale = growIn * shrinkOut;
  return Math.max(0.55, Math.min(1.25, scale));
}
