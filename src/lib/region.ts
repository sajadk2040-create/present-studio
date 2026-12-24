/**
 * ناحیه‌ی انتخاب‌شده روی تصویر یا صفحه‌ی PDF.
 *
 * کاربر روی تصویر یک مستطیل می‌کشد (مثلاً یک جدول، امضا یا پاراگراف مهم در
 * صفحه‌ی اسکن‌شده) و همان ناحیه در صحنه با کادر رنگی/نورافکن/زیرخط برجسته
 * می‌شود. مختصات نسبی است (۰ تا ۱ نسبت به خود تصویر) تا با هر اندازه‌ی نمایش
 * درست بماند.
 */
import { markerOrderDelay } from './marker';

export type RegionMode = 'box' | 'spotlight' | 'underline';

export const REGION_MODES: RegionMode[] = ['box', 'spotlight', 'underline'];

export const REGION_MODE_LABELS: Record<RegionMode, string> = {
  box: 'کادر رنگی',
  spotlight: 'نورافکن (اطراف تیره)',
  underline: 'زیرخط ضخیم',
};

export interface RegionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RegionStyle {
  mode: RegionMode;
  color: string;
  opacity: number;
  /** گردی گوشه به پیکسل (در مقیاس صحنه) */
  radius: number;
  /** نوبت نمایش ۱ تا ۴ */
  order: number;
}

export const DEFAULT_REGION_STYLE: RegionStyle = {
  mode: 'box',
  /** رنگ خالی = «از لهجه‌ی پوسته» (از ۱٫۹۷٫۰) */
  color: '',
  opacity: 0.9,
  radius: 14,
  order: 1,
};

/** ناحیه‌ی پیش‌فرض: وسط تصویر، به‌اندازه‌ی یک‌سوم */
export const DEFAULT_REGION: RegionRect = { x: 0.33, y: 0.3, w: 0.34, h: 0.34 };

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const clamp = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

/**
 * ناحیه را در محدوده‌ی تصویر نگه می‌دارد: عرض/ارتفاع دست‌کم ۴٪ و حداکثر تا
 * لبه‌ی تصویر، تا مستطیل هیچ‌وقت بیرون نزند.
 */
export function normalizeRegion(value?: Partial<RegionRect> | null): RegionRect | null {
  if (!value) return null;
  const w = clamp(value.w, DEFAULT_REGION.w, 0.04, 1);
  const h = clamp(value.h, DEFAULT_REGION.h, 0.04, 1);
  const x = clamp(value.x, DEFAULT_REGION.x, 0, Math.max(0, 1 - w));
  const y = clamp(value.y, DEFAULT_REGION.y, 0, Math.max(0, 1 - h));
  return { x, y, w, h };
}

export function normalizeRegionStyle(
  value?: Partial<RegionStyle> | null,
): RegionStyle | null {
  if (!value) return null;
  const mode = REGION_MODES.includes(value.mode as RegionMode)
    ? (value.mode as RegionMode)
    : DEFAULT_REGION_STYLE.mode;
  const color = typeof value.color === 'string' && HEX.test(value.color.trim())
    ? value.color.trim()
    : DEFAULT_REGION_STYLE.color;
  return {
    mode,
    color,
    opacity: clamp(value.opacity, DEFAULT_REGION_STYLE.opacity, 0, 1),
    radius: clamp(value.radius, DEFAULT_REGION_STYLE.radius, 0, 60),
    order: Math.round(clamp(value.order, DEFAULT_REGION_STYLE.order, 1, 4)),
  };
}

/** تأخیر شروع ناحیه بر اساس نوبت نمایش */
export function regionDelay(order: number): number {
  return markerOrderDelay(order);
}

/** یک ناحیه‌ی چهارضلعی با کشیدن ماوس (مختصات پیکسلی ظرف) */
export function regionFromPoints(
  start: { x: number; y: number },
  end: { x: number; y: number },
  container: { width: number; height: number },
): RegionRect {
  const width = Math.max(1, container.width);
  const height = Math.max(1, container.height);
  const x1 = Math.min(start.x, end.x) / width;
  const x2 = Math.max(start.x, end.x) / width;
  const y1 = Math.min(start.y, end.y) / height;
  const y2 = Math.max(start.y, end.y) / height;
  return normalizeRegion({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 })!;
}

export interface RegionBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * تبدیل ناحیه‌ی نسبی تصویر به کادر روی صحنه.
 *
 * `source` همان برش تصویری است که واقعاً رسم شده (پیکسل تصویر) و `frame`
 * جای کادر تصویر روی صحنه؛ پس اگر تصویر با کن‌برنز کمی جابه‌جا شده باشد،
 * کادر هم با همان محتوا حرکت می‌کند.
 */
export function regionToFrame(
  region: RegionRect,
  source: { sx: number; sy: number; sw: number; sh: number },
  frame: { x: number; y: number; w: number; h: number },
  image: { width: number; height: number },
  offset: { x: number; y: number } = { x: 0, y: 0 },
): RegionBox {
  const sw = Math.max(1e-6, source.sw);
  const sh = Math.max(1e-6, source.sh);
  const left = frame.x + ((region.x * image.width - source.sx) / sw) * frame.w;
  const top = frame.y + ((region.y * image.height - source.sy) / sh) * frame.h;
  const width = (region.w * image.width / sw) * frame.w;
  const height = (region.h * image.height / sh) * frame.h;
  return {
    x: left + offset.x,
    y: top + offset.y,
    w: Math.max(2, width),
    h: Math.max(2, height),
  };
}

/**
 * شفافیت نهایی ناحیه. در حالت نورافکن همین عدد شدت تیره‌شدن اطراف را هم
 * تعیین می‌کند؛ پس صفر یعنی ناحیه‌ای دیده نمی‌شود (نه یک دامنه‌ی نیمه‌تیره).
 */
export function regionOpacity(style: RegionStyle): number {
  return Math.min(1, Math.max(0, style.opacity));
}
