/**
 * «پک هایلایت» متن: نشانگر رنگی که **زیر متن** کشیده می‌شود (مثل ماژیک روی
 * کاغذ) با تنظیم رنگ، شفافیت، گردی گوشه، ضخامت و نوبت نمایش.
 *
 * چند سبک دارد تا هایلایت در گزارش‌های مختلف یک‌شکل نباشد:
 * - band: نوار ماژیکی پشت واژه‌ها
 * - box: جعبه‌ی تمیز و کم‌گرد پشت واژه‌ها
 * - underline: خط ضخیم زیر واژه‌ها
 * - outline: کادر دور واژه‌ها (بدون پر کردن)
 * - brush: نوار ماژیکی با کمی کجی، شبیه دست‌نویس
 */

export type MarkerStyle = 'band' | 'box' | 'underline' | 'outline' | 'brush';

export const MARKER_STYLES: MarkerStyle[] = ['band', 'box', 'underline', 'outline', 'brush'];

export const MARKER_STYLE_LABELS: Record<MarkerStyle, string> = {
  band: 'نوار ماژیکی',
  box: 'جعبه‌ی رنگی',
  underline: 'زیرخط ضخیم',
  outline: 'کادر دور متن',
  brush: 'برس دست‌نویس',
};

export interface MarkerSettings {
  style: MarkerStyle;
  /** رنگِ نشانگر (hex) */
  color: string;
  /** شفافیت نشانگر؛ ۰ تا ۱ */
  opacity: number;
  /** گردی گوشه‌ی نشانگر به پیکسل */
  radius: number;
  /** ضخامت نسبت به ارتفاع متن؛ ۰٫۵ تا ۱٫۶ */
  thickness: number;
  /** نوبت نمایش (۱ تا ۴): هر نوبت با تأخیر بیشتری ظاهر می‌شود */
  order: number;
}

export const DEFAULT_MARKER: MarkerSettings = {
  style: 'band',
  color: '#38e8c8',
  opacity: 0.32,
  radius: 8,
  thickness: 1,
  order: 1,
};

export const MARKER_OPACITY_MAX = 1;
export const MARKER_RADIUS_MIN = 0;
export const MARKER_RADIUS_MAX = 28;
export const MARKER_THICKNESS_MIN = 0.5;
export const MARKER_THICKNESS_MAX = 1.6;
export const MARKER_ORDER_MAX = 4;

/** هر نوبت چند ثانیه دیرتر ظاهر شود */
export const MARKER_ORDER_STEP = 0.55;

const clampNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** رنگ نامعتبر به رنگ پیش‌فرض برمی‌گردد تا پروژه‌ی خراب باعث خطا نشود */
export function normalizeMarkerColor(value: unknown, fallback = DEFAULT_MARKER.color): string {
  const text = typeof value === 'string' ? value.trim() : '';
  return HEX.test(text) ? text : fallback;
}

/** پر کردن تنظیم‌های ناقص/قدیمی؛ `null` یعنی نشانگری رسم نشود */
export function normalizeMarker(value?: Partial<MarkerSettings> | null): MarkerSettings | null {
  if (!value) return null;
  const style = MARKER_STYLES.includes(value.style as MarkerStyle)
    ? (value.style as MarkerStyle)
    : DEFAULT_MARKER.style;
  return {
    style,
    color: normalizeMarkerColor(value.color),
    opacity: clampNumber(value.opacity, DEFAULT_MARKER.opacity, 0, MARKER_OPACITY_MAX),
    radius: clampNumber(value.radius, DEFAULT_MARKER.radius, MARKER_RADIUS_MIN, MARKER_RADIUS_MAX),
    thickness: clampNumber(
      value.thickness,
      DEFAULT_MARKER.thickness,
      MARKER_THICKNESS_MIN,
      MARKER_THICKNESS_MAX,
    ),
    order: Math.round(clampNumber(value.order, DEFAULT_MARKER.order, 1, MARKER_ORDER_MAX)),
  };
}

/** تأخیر شروع نشانگر بر اساس نوبت نمایش (نوبت ۱ = بدون تأخیر) */
export function markerOrderDelay(order: number): number {
  const slot = Math.round(clampNumber(order, 1, 1, MARKER_ORDER_MAX));
  return Math.max(0, slot - 1) * MARKER_ORDER_STEP;
}

export interface MarkerBand {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * کادر نوار نشانگر برای یک بازه‌ی متنی.
 * نوار از کمی بالاتر از خط متن شروع می‌شود تا مثل ماژیک، روی خط پایه بنشیند.
 */
export function markerBand(
  left: number,
  right: number,
  baselineTop: number,
  size: number,
  thickness: number,
): MarkerBand {
  const ratio = clampNumber(thickness, 1, MARKER_THICKNESS_MIN, MARKER_THICKNESS_MAX);
  const height = size * 0.84 * ratio;
  const x = Math.min(left, right);
  const w = Math.abs(right - left);
  // نوار از کمی زیر بالای متن شروع می‌شود و تا نزدیک خط پایه می‌آید
  const y = baselineTop + size * 0.14 - (height - size * 0.84) / 2;
  return { x, y, w, h: height };
}

/**
 * پیشرفت رسم نشانگر در یک بازه (۰ تا ۱) با احترام به نوبت نمایش.
 * برای هایلایتی که در نوبت دوم است، تا رسیدن زمانش صفر می‌ماند.
 */
export function markerReveal(progress: number, delay = 0, span = 0.45): number {
  const p = Number.isFinite(progress) ? progress : 0;
  const wait = Math.max(0, Number.isFinite(delay) ? delay : 0);
  const length = Math.max(0.05, span);
  const start = wait / Math.max(0.05, wait + length);
  const value = (p - start) / Math.max(0.0001, 1 - start);
  return Math.min(1, Math.max(0, value));
}

/** شفافیت نهایی نشانگر برای سبک‌های مختلف */
export function markerFillOpacity(style: MarkerStyle, opacity: number): number {
  const base = clampNumber(opacity, DEFAULT_MARKER.opacity, 0, 1);
  if (style === 'outline') return Math.min(1, base * 1.4);
  if (style === 'underline') return Math.min(1, base * 1.6);
  return base;
}

/** سبک‌های پرکننده که باید پشت متن رسم شوند */
export function markerFills(style: MarkerStyle): boolean {
  return style === 'band' || style === 'box' || style === 'brush';
}
