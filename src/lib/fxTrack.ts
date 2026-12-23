/**
 * تایم‌لاینِ کوچکِ هر انیمیشن (۲٫۲۰٫۰).
 *
 * خواستهٔ کاربر: «زیرِ هر لایه یک نوارِ باریک با نقطهٔ شروع/مدت که با کشیدن
 * عوض شود، تا کِی شروع می‌شود بدونِ خواندنِ عدد دیده شود».
 *
 * این فایل فقط ریاضیِ نوار است — بدونِ React و بدونِ مرورگر — تا همان اعدادی
 * که نوار می‌کشد، `kit:check` هم بسنجد:
 *
 *   span       = بیشترین زمانِ لازم برای نمایشِ همهٔ لایه‌ها (ثانیه)
 *   left/width = درصدِ جای نوار روی محور
 *   drag…      = تبدیلِ حرکتِ موس به start/duration با گِردکردن به ۰٫۰۵ ثانیه
 */
import type { FxLayer } from '../types';
import { FX_LIMITS } from './fxStack';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** گِردکردن به گامِ رسمی (۰٫۰۵) تا عددهای نوار و پنل یکی باشند */
export const snapFx = (value: number) => Number((Math.round(value / 0.05) * 0.05).toFixed(2));

/**
 * طولِ محور: مدتِ صحنه، ولی اگر انیمیشنی از آن جلوتر می‌رود تا انتهای همان
 * انیمیشن کشیده می‌شود (تا هیچ نواری بیرونِ محور نیفتد).
 */
export function fxTrackSpan(
  layers: readonly Pick<FxLayer, 'start' | 'duration'>[],
  sceneDuration = 0,
): number {
  const last = layers.reduce(
    (max, layer) => Math.max(max, (layer.start || 0) + (layer.duration || 0)),
    0,
  );
  return Math.max(0.6, snapFx(Math.max(sceneDuration, last, 1)));
}

export interface FxTrackMetrics {
  /** درصدِ شروعِ نوار روی محور */
  left: number;
  /** درصدِ پهنای نوار (کمینه ۲٪ تا همیشه دیده شود) */
  width: number;
  start: number;
  duration: number;
  span: number;
}

export function fxTrackMetrics(
  layer: Pick<FxLayer, 'start' | 'duration'>,
  span: number,
): FxTrackMetrics {
  const safeSpan = Math.max(0.1, span);
  const start = clamp(layer.start || 0, 0, safeSpan);
  const duration = clamp(layer.duration || 0, FX_LIMITS.duration.min, safeSpan);
  const left = (start / safeSpan) * 100;
  const width = Math.max(2, (Math.min(duration, safeSpan - start) / safeSpan) * 100);
  return {
    left: clamp(left, 0, 100),
    width: clamp(width, 0, 100 - clamp(left, 0, 100)),
    start,
    duration,
    span: safeSpan,
  };
}

/**
 * کشیدنِ بدنهٔ نوار = جابه‌جاییِ شروع؛ کشیدنِ دستهٔ راست = تغییرِ مدت.
 * `deltaRatio` حرکتِ افقی تقسیم بر پهنای محور است (۰٫۱ = ده‌درصدِ محور).
 */
export function dragFxStart(
  layer: Pick<FxLayer, 'start' | 'duration'>,
  deltaRatio: number,
  span: number,
): number {
  const safeSpan = Math.max(0.1, span);
  const maxStart = Math.max(0, safeSpan - Math.max(FX_LIMITS.duration.min, layer.duration || 0));
  return clamp(
    snapFx((layer.start || 0) + deltaRatio * safeSpan),
    0,
    Math.min(FX_LIMITS.start.max, maxStart),
  );
}

export function dragFxDuration(
  layer: Pick<FxLayer, 'start' | 'duration'>,
  deltaRatio: number,
  span: number,
): number {
  const safeSpan = Math.max(0.1, span);
  const room = Math.max(FX_LIMITS.duration.min, safeSpan - (layer.start || 0));
  return clamp(
    snapFx((layer.duration || 0) + deltaRatio * safeSpan),
    FX_LIMITS.duration.min,
    Math.min(FX_LIMITS.duration.max, room),
  );
}

/** خلاصهٔ کوتاهِ فارسی برای زیرِ نوار: «از ۱٫۲ · ۰٫۶ ثانیه» */
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const faDigits = (value: string) => value.replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);

export function fxTrackLabel(layer: Pick<FxLayer, 'start' | 'duration'>): string {
  const fmt = (value: number) => faDigits(String(snapFx(value))).replace('.', '٫');
  return `از ${fmt(layer.start || 0)} · ${fmt(layer.duration || 0)} ثانیه`;
}

/**
 * نمای هم‌زمان (۲٫۲۱٫۰): چند نوار روی یک محور.
 *
 * `fxOverlapCount` می‌گوید چند جفت انیمیشن روی هم می‌افتند — همان چیزی که در
 * نمای تک‌نواری دیده نمی‌شد و کاربر با چشم باید کشفش می‌کرد.
 */
export function fxOverlapCount(
  layers: readonly Pick<FxLayer, 'start' | 'duration'>[],
): number {
  let pairs = 0;
  for (let i = 0; i < layers.length; i += 1) {
    const a = layers[i];
    const aEnd = (a.start || 0) + (a.duration || 0);
    for (let j = i + 1; j < layers.length; j += 1) {
      const b = layers[j];
      const bEnd = (b.start || 0) + (b.duration || 0);
      if (Math.min(aEnd, bEnd) - Math.max(a.start || 0, b.start || 0) > 0.001) pairs += 1;
    }
  }
  return pairs;
}

/** سه نشانهٔ محور: ابتدا، میانه و انتها — همه گِردشده تا با عددهای نوار یکی باشند */
export function fxTimelineTicks(span: number): [number, number, number] {
  const safe = Math.max(0.6, snapFx(span));
  return [0, snapFx(safe / 2), safe];
}
