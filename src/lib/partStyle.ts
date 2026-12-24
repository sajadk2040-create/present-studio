/**
 * استایلِ هر «قسمتِ متنی» (۲٫۱۴٫۰).
 *
 * خواستهٔ کاربر: «اگر یک متن را انتخاب کردیم سایز و رنگ و انیمیشن و غیره باشد».
 * تا ۲٫۱۳٫۰ انتخاب، متن و افکت را می‌داد ولی اندازه/رنگ/وزن در خودِ رندرر ثابت
 * بود (۴۴ برای عنوان، ۲۸ برای ردیف، ۱۸ برای برچسبِ کارت…).
 *
 * مدل: یک نقشهٔ کوچک روی صحنه، با همان کلیدهای پشتهٔ افکت:
 *
 *   scene.partStyle = {
 *     'heading':        { scale: 1.2, color: '#ffd166', weight: 800 },
 *     'item:0:title':   { scale: 0.9, color: '#9be7d8' },
 *   }
 *
 * `scale` ضریبِ اندازه نسبت به اندازهٔ پیش‌فرضِ همان نقطه است (۰٫۶ تا ۱٫۸)، پس
 * با هر نوع صحنه و هر اندازهٔ پایه جور است و لازم نیست عددِ مطلق بدانیم.
 * رندرر فقط همین را می‌خواند؛ پنل هم از همین ماژول می‌نویسد، پس یک منبعِ حقیقت.
 */
import type { PartStyle } from '../types';
import { SCENE_TEXT_PARTS } from './fxParts';

export const PART_STYLE_LIMITS = {
  scale: { min: 0.6, max: 1.8, step: 0.05 },
  weight: { min: 400, max: 800, step: 100 },
} as const;

/** وزن‌های مجاز (همان‌هایی که فونتِ پروژه دارد) */
export const PART_WEIGHTS = [400, 500, 600, 700, 800] as const;

/**
 * کدام قسمت‌ها استایلِ مستقل دارند؟ عنوان، زیرعنوان و متنِ عنوانِ کارت/ردیف —
 * همان سه نقطه‌ای که رندرر با اندازهٔ مشخص می‌کشد.
 */
export function isStyleablePart(key: string): boolean {
  if ((SCENE_TEXT_PARTS as readonly string[]).includes(key)) return true;
  /** کادرِ زیرنویس هم اندازه/رنگ/وزنِ مستقل دارد (۲٫۱۵٫۰) */
  if (key === 'caption') return true;
  return /^item:\d+:title$/.test(key);
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** یک استایلِ خام را سالم می‌کند؛ اگر چیزی برای گفتن نماند `null` */
export function normalizePartStyle(raw: unknown): PartStyle | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as PartStyle;
  const out: PartStyle = {};
  const scale = Number(input.scale);
  if (Number.isFinite(scale)) {
    out.scale = Number(
      clamp(scale, PART_STYLE_LIMITS.scale.min, PART_STYLE_LIMITS.scale.max).toFixed(3),
    );
  }
  const weight = Number(input.weight);
  if (Number.isFinite(weight) && weight >= 100) {
    out.weight = clamp(Math.round(weight / 100) * 100, 400, 800);
  }
  if (typeof input.color === 'string' && input.color.trim()) out.color = input.color.trim().slice(0, 24);
  return Object.keys(out).length ? out : null;
}

/** نقشهٔ کامل را سالم می‌کند؛ کلیدِ نامعتبر دور ریخته می‌شود */
export function normalizePartStyleMap(input: unknown): Record<string, PartStyle> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out: Record<string, PartStyle> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!isStyleablePart(key)) continue;
    const style = normalizePartStyle(value);
    if (style) out[key] = style;
  }
  return Object.keys(out).length ? out : null;
}

/** استایلِ یک قسمت؛ خالی یعنی «همان پیش‌فرضِ رندرر» */
export function partStyleOf(
  map: Record<string, PartStyle> | null | undefined,
  key: string,
): PartStyle {
  return (map && map[key]) || {};
}

export function withPartStyle<T extends { partStyle?: Record<string, PartStyle> | null }>(
  scene: T,
  key: string,
  patch: PartStyle | null,
): T {
  const map: Record<string, PartStyle> = { ...(scene.partStyle ?? {}) };
  if (!patch) {
    delete map[key];
  } else {
    const merged = normalizePartStyle({ ...(map[key] ?? {}), ...patch });
    if (merged) map[key] = merged;
    else delete map[key];
  }
  return { ...scene, partStyle: Object.keys(map).length ? map : null };
}

/** خلاصهٔ فارسی برای پنل: «۱۲۰٪ · #ffd166 · ۸۰۰» */
export function describePartStyle(style: PartStyle): string {
  const parts: string[] = [];
  if (style.scale && Math.abs(style.scale - 1) > 0.001) parts.push(`${Math.round(style.scale * 100)}٪`);
  if (style.color) parts.push(style.color);
  if (style.weight) parts.push(String(style.weight));
  return parts.join(' · ');
}

/** آیا این صحنه به‌کلی استایلِ قسمتی دارد؟ (برای پنل و آزمون) */
export function sceneHasPartStyle(scene: { partStyle?: Record<string, PartStyle> | null }): boolean {
  return Boolean(scene.partStyle && Object.keys(scene.partStyle).length);
}

export type { PartStyle };

/**
 * استایل روی چند قسمت با هم (۲٫۱۷٫۰). کلیدهایی که استایل‌پذیر نیستند نادیده
 * گرفته می‌شوند تا انتخابِ چندگانه‌ای که یک المانِ غیرمتنی هم دارد نشکند.
 */
export function withPartStyleMany<T extends { partStyle?: Record<string, PartStyle> | null }>(
  scene: T,
  keys: readonly string[],
  patch: Partial<PartStyle> | null,
): T {
  return keys
    .filter((key) => isStyleablePart(key))
    .reduce<T>((next, key) => withPartStyle(next, key, patch), scene);
}
