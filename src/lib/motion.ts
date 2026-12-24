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
   * دالی زوم (از ۱٫۷۴٫۰): در طول هر صحنه، محتوا بزرگ می‌شود و پس‌زمینه
   * کوچک می‌شود — همان حس چرخش دوربین («ورتigo») در سینما. ۰ = خاموش.
   */
  dolly?: number;
  /**
   * پارالاکس زوم (از ۱٫۷۴٫۰): پس‌زمینه سریع‌تر و بیشتر از محتوا جابه‌جا و
   * بزرگ می‌شود تا عمق صحنه حس شود. ۰ = خاموش.
   */
  parallax?: number;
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
  /**
   * بازشدن کشویی کارت‌ها (از ۱٫۹۳٫۰): کارت بسته با فقط عنوانش وارد می‌شود،
   * بعد مثل کشو باز می‌شود؛ در خروج اول جمع و بعد از یک سمت بیرون می‌رود.
   * ۰ = رفتار قدیمی (کارت یک‌جا کامل می‌آید).
   */
  drawer: number;
  /**
   * ریتم دوربین روی کارت‌ها و موردها (از ۱٫۹۳٫۰): دوربین مثل تیترهای روزنامه
   * روی هر کارت زوم می‌کند، می‌ایستد، عقب می‌آید و سراغ بعدی می‌رود.
   * ۰ = بدون حرکت دوربین مگر این‌که خود صحنه تنظیم کرده باشد.
   */
  rhythm: number;
}

export const DEFAULT_MOTION: MotionSettings = {
  easing: 'smooth',
  radius: 1,
  cardZoom: 0,
  drawer: 1,
  rhythm: 1,
  dolly: 0,
  parallax: 0,
};

export const DOLLY_MAX = 1;
export const PARALLAX_MAX = 1;
export const DEPTH_MIN = 0;
export const DEPTH_MAX = 1;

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
  return {
    easing,
    radius,
    cardZoom,
    drawer: normalizeDepth(value?.drawer ?? DEFAULT_MOTION.drawer),
    rhythm: normalizeDepth(value?.rhythm ?? DEFAULT_MOTION.rhythm),
    dolly: normalizeDepth(value?.dolly),
    parallax: normalizeDepth(value?.parallax),
  };
}

/** شدت دالی/پارالاکس را در بازه‌ی ۰ تا ۱ نگه می‌دارد */
export function normalizeDepth(value?: number | null): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(DEPTH_MAX, Math.max(DEPTH_MIN, parsed));
}

export interface DepthMotion {
  /** ضریب بزرگ‌نمایی محتوا */
  content: number;
  /** ضریب بزرگ‌نمایی پس‌زمینه */
  background: number;
  /** جابه‌جایی عمودی پس‌زمینه (پیکسل صحنه) */
  backgroundY: number;
}

/**
 * دالی زوم و پارالاکس زوم را به یک ترانسفورم حساب‌شده تبدیل می‌کند.
 *
 * - دالی: محتوا به جلو می‌آید و پس‌زمینه عقب می‌رود (قاب باریک‌تر می‌شود).
 * - پارالاکس: پس‌زمینه سریع‌تر بزرگ می‌شود و کمی پایین می‌آید تا لایه‌ی
 *   دورتر حس شود.
 * `cue` پیشرفت صحنه (۰ تا ۱، از قبل نرم‌شده) است. با شدت ۰ خروجی خنثی
 * (۱، ۱، ۰) است تا خروجی پروژه‌های قدیمی بیت‌به‌بیت همان بماند.
 */
export function depthMotion(
  settings: Pick<MotionSettings, 'dolly' | 'parallax'> | null | undefined,
  cue: number,
): DepthMotion {
  const p = clamp01(cue);
  const dolly = normalizeDepth(settings?.dolly) * p;
  const parallax = normalizeDepth(settings?.parallax) * p;
  if (dolly === 0 && parallax === 0) return { content: 1, background: 1, backgroundY: 0 };
  return {
    content: (1 + dolly * 0.18) * (1 + parallax * 0.05),
    background: (1 - dolly * 0.12) * (1 + parallax * 0.3),
    backgroundY: parallax * 26,
  };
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
  /**
   * «محو» چطور اعمال شود: `dim` تیره‌کردن نرم (رفتار تا ۱٫۹۳)، `blur` بلور
   * کردن بقیه‌ی صحنه تا ناحیه‌ی فوکس کاملاً شارپ و پرتوجه بماند.
   */
  mode?: 'dim' | 'blur';
  /** `auto`: ناحیه‌ی فوکس دنبال عنصر فعال همان صحنه می‌رود (کارت/ردیف/ویجت) */
  follow?: 'fixed' | 'auto';
  /** کل پس‌زمینه بلور شود و هیچ ناحیه‌ی شارپی نماند */
  full?: boolean;
}

export const DEFAULT_FOCUS: SceneFocus = {
  x: 0.5,
  y: 0.46,
  radius: 0.3,
  strength: 0.62,
  mode: 'blur',
  follow: 'fixed',
};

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
    // از ۱٫۹۴٫۰: «محو» حالت بلور هم دارد و می‌تواند دنبال عنصر فعال برود
    // پیش‌فرض از ۱٫۹۴٫۰ «بلور» است: «محو» یعنی تار شدن اطراف، نه تیره‌شدن
    mode: value.mode === 'dim' ? 'dim' : 'blur',
    follow: value.follow === 'auto' ? 'auto' : 'fixed',
    full: Boolean(value.full),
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

/* ---------------------------- کشوی کارت‌ها ---------------------------- */

/**
 * وضعیت «کشو»ی یک کارت/مورد در لحظه‌ی داده‌شده (از ۱٫۹۳٫۰).
 *
 * - `open` ۰ = بسته (فقط عنوان دیده می‌شود)، ۱ = کاملاً باز.
 * - `exit` ۰ = سر جای خودش، ۱ = کاملاً از صحنه بیرون رفته.
 * - `side` جهت خروج: ۱ = راست، -۱ = چپ (برای این‌که همه از یک سمت نروند).
 *
 * ترتیب خروج عمدی است: اول کشو در نیمه‌ی اول پنجره‌ی خروج جمع می‌شود، بعد
 * کارت در نیمه‌ی دوم به پهلو می‌رود — همان چیزی که در خواسته‌ی «کشو» آمده.
 */
export interface DrawerPose {
  open: number;
  exit: number;
  side: 1 | -1;
}

export interface DrawerTiming {
  /** لحظه‌ی شروع باز شدن */
  start: number;
  /** مدت باز شدن */
  openDur?: number;
  /** لحظه‌ی شروع خروج */
  exitStart?: number;
  /** مدت خروج (شامل جمع شدن و رفتن) */
  exitDur?: number;
  side?: 1 | -1;
  /** شدت (۰ = خاموش، خروجی همیشه‌ی رفتار قدیمی) */
  amount?: number;
}

export function drawerPose(local: number, timing: DrawerTiming, easing: EasingName = 'smooth'): DrawerPose {
  const amount = normalizeDepth(timing.amount ?? 1);
  const side: 1 | -1 = timing.side === -1 ? -1 : 1;
  if (amount <= 0.001) return { open: 1, exit: 0, side };
  const curve = EASINGS[easing] ?? EASINGS.smooth;
  const openDur = Math.max(0.12, timing.openDur ?? 0.6);
  const opened = curve(clamp01((local - timing.start) / openDur));
  let open = opened;
  let exit = 0;
  if (timing.exitStart !== undefined && timing.exitDur && timing.exitDur > 0) {
    const t = clamp01((local - timing.exitStart) / timing.exitDur);
    // ۰ تا ۰٫۴۵: جمع شدن کشو، ۰٫۴۵ تا ۱: رفتن به پهلو
    const closing = curve(clamp01(t / 0.45));
    open = Math.min(open, 1 - closing);
    exit = curve(clamp01((t - 0.45) / 0.55));
  }
  const mix = (value: number) => value * amount;
  return { open: mix(open) + (1 - amount), exit: mix(exit), side };
}

/**
 * پیشرفت پله‌ای (ریتمیک) برای نوارهای پیشرفت و نمودارها (از ۱٫۹۳٫۰):
 * مقدار در پله‌های منظم جلو می‌رود و هر پله با ease-in-out پر می‌شود،
 * نه یک‌باره و خطی.
 */
export function steppedProgress(
  raw: number,
  steps = 4,
  easing: EasingName = 'smooth',
): number {
  const value = clamp01(raw);
  const count = Math.max(1, Math.round(steps));
  const curve = EASINGS[easing] ?? EASINGS.smooth;
  const scaled = value * count;
  const index = Math.min(count - 1, Math.floor(scaled));
  return clamp01((index + curve(clamp01(scaled - index))) / count);
}

/* --------------------------- دوربین روی کارت‌ها --------------------------- */

/**
 * حرکت دوربین روی کارت‌ها: روی هر کارت زوم می‌کند، عقب می‌آید و بعد سراغ
 * کارت بعدی می‌رود. شدت زوم و مدت توقف روی هر کارت قابل تنظیم است.
 */
export interface CardTourSettings {
  /** بزرگ‌نمایی روی کارت؛ ۱ یعنی بدون زوم */
  zoom: number;
  /** چند ثانیه روی هر کارت بماند */
  hold: number;
}

export const DEFAULT_CARD_TOUR: CardTourSettings = { zoom: 1.45, hold: 0.6 };
export const CARD_TOUR_ZOOM_MIN = 1.05;
export const CARD_TOUR_ZOOM_MAX = 2.2;
export const CARD_TOUR_HOLD_MIN = 0.15;
export const CARD_TOUR_HOLD_MAX = 3;

/**
 * تنظیمِ نهاییِ «دوربینِ کارت‌به‌کارت» یک صحنه (۲٫۰٫۶۳).
 *
 * خواستهٔ کاربر: «در صحنهٔ کارت‌ها پس از نمایش روی هر کارت زوم اتفاق می‌افتد که
 * تنظیماتی برای فعال/غیرفعال‌کردنش و رفتارش نیست». پیش‌تر نبودِ مقدار با
 * «خودکار بر اساس ریتمِ پروژه» یکی بود و راهی برای خاموش‌کردنش نبود.
 *
 *  • `null`      → خاموش (کاربر خودش خاموش کرده؛ ریتمِ پروژه هم آن را روشن نمی‌کند)
 *  • `undefined` → خودکار (همان رفتارِ پروژه‌های قدیمی: از ریتمِ پروژه)
 *  • شیء         → مقدارِ دستیِ همان صحنه
 */
export function sceneCardTour(
  sceneValue: Partial<CardTourSettings> | null | undefined,
  rhythm: number,
  /** وزنِ زوم در حالتِ خودکار؛ فهرست ۰٫۳ و کارت‌های آماری ۰٫۳۸ */
  weight = 0.3,
): CardTourSettings | null {
  if (sceneValue === null) return null;
  if (sceneValue) return normalizeCardTour(sceneValue);
  if (!(Number(rhythm) > 0.01)) return null;
  return normalizeCardTour({ zoom: 1 + weight * Number(rhythm), hold: 0.5 });
}

export function normalizeCardTour(
  value?: Partial<CardTourSettings> | null,
): CardTourSettings | null {
  if (!value) return null;
  const zoom = Number(value.zoom);
  const hold = Number(value.hold);
  return {
    zoom: Number.isFinite(zoom)
      ? Math.min(CARD_TOUR_ZOOM_MAX, Math.max(CARD_TOUR_ZOOM_MIN, zoom))
      : DEFAULT_CARD_TOUR.zoom,
    hold: Number.isFinite(hold)
      ? Math.min(CARD_TOUR_HOLD_MAX, Math.max(CARD_TOUR_HOLD_MIN, hold))
      : DEFAULT_CARD_TOUR.hold,
  };
}

/** نرم‌سازی داخلی؛ خروجی همیشه بین ۰ و ۱ است */
const smooth = (t: number): number => {
  const p = clamp01(t);
  return p * p * (3 - 2 * p);
};

export interface TourCamera {
  /** نقطه‌ی روی صحنه که به مرکز کادر می‌آید */
  x: number;
  y: number;
  /** بزرگ‌نمایی دوربین؛ ۱ یعنی نمای کامل */
  scale: number;
  /** شماره‌ی کارتی که دوربین رویش است (۰-پایه) */
  index: number;
}

/**
 * موقعیت دوربین در لحظه‌ی `local` از صحنه.
 *
 * زمان صحنه بین کارت‌ها مساوی تقسیم می‌شود؛ در هر سهم، دوربین اول روی کارت
 * زوم می‌کند، کمی می‌ماند و بعد کامل عقب می‌آید تا کارت بعدی دیده شود.
 * با `null` برمی‌گردد اگر تنظیمی نباشد یا کارتی وجود نداشته باشد.
 */
export function cardTourCamera(
  anchors: Array<{ x: number; y: number }>,
  local: number,
  duration: number,
  tour?: Partial<CardTourSettings> | null,
): TourCamera | null {
  const settings = normalizeCardTour(tour ?? null);
  if (!settings || !anchors.length || !(duration > 0)) return null;
  const slot = duration / anchors.length;
  const clamped = Math.min(Math.max(0, local), duration - 0.0001);
  const index = Math.min(anchors.length - 1, Math.max(0, Math.floor(clamped / slot)));
  const anchor = anchors[index];
  const inside = clamped - index * slot;
  // ورود و خروج نرم؛ اگر سهم کوتاه باشد جمع‌وجور می‌شوند تا همیشه توقف بماند
  const inTime = Math.min(0.45, slot * 0.3);
  const outTime = Math.min(0.4, slot * 0.26);
  const hold = Math.min(settings.hold, Math.max(0.1, slot - inTime - outTime));
  const holdStart = (slot - hold) / 2;
  const holdEnd = holdStart + hold;

  let scale: number;
  if (inside < holdStart) {
    scale = 1 + (settings.zoom - 1) * smooth(inside / Math.max(0.0001, holdStart));
  } else if (inside > holdEnd) {
    const rest = slot - holdEnd;
    scale = settings.zoom - (settings.zoom - 1) * smooth((inside - holdEnd) / Math.max(0.0001, rest));
  } else {
    scale = settings.zoom;
  }
  return { x: anchor.x, y: anchor.y, scale: Math.max(1, scale), index };
}
