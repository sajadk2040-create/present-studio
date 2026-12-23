/**
 * «فریم‌های کلیدی» (۲٫۲۳٫۰).
 *
 * خواستهٔ کاربر: «از محور، دو سه لحظه علامت بزن و کنارِ هر کدام یک تصویرِ
 * بندانگشتی از همان فریم ببین — تا سلیقه با چشم مقایسه شود، نه با حدس».
 *
 * این فایل فقط انتخابِ لحظه‌هاست (بدونِ مرورگر، پس آزمون‌پذیر). عکس‌برداری را
 * رندرر انجام می‌دهد (`StageRenderer.capture`) و نتیجه این‌جا فقط توصیف می‌شود.
 */
import type { FxLayer } from '../types';
import { snapFx } from './fxTrack';

export interface Keyframe {
  /** ثانیه از شروعِ همین قسمت */
  time: number;
  /** تصویرِ کوچکِ همان فریم (data URL) */
  image: string;
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function faSeconds(time: number): string {
  const text = String(snapFx(Math.max(0, time))).replace('.', '٫');
  return text.replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);
}

/**
 * سه لحظهٔ پیشنهادی روی محور: شروع، میانه، انتها.
 *
 * اگر محور کوتاه باشد (کمتر از سه گامِ ۰٫۰۵) لحظه‌های تکراری حذف می‌شوند تا
 * سه عکسِ یکسان نشان داده نشود.
 */
export function keyframeTimes(span: number, count = 3): number[] {
  const safe = Math.max(0.3, snapFx(span));
  const wanted = Math.max(2, Math.floor(count));
  /** برای «۳ فریم» دو بازه لازم است: شروع، میانه، انتها */
  const gaps = Math.max(1, wanted - 1);
  const raw = Array.from({ length: wanted }, (_, index) => snapFx((safe * index) / gaps));
  return [...new Set(raw.map((value) => Math.min(safe, Math.max(0, value))))];
}

/** لحظه‌هایی که واقعاً انیمیشنی دارند (برای پیشنهادِ دقیق‌تر) */
export function keyframeTimesForLayers(layers: readonly Pick<FxLayer, 'start' | 'duration'>[]): number[] {
  if (!layers.length) return [0];
  const starts = [...new Set(layers.map((layer) => snapFx(layer.start || 0)))].sort((a, b) => a - b);
  return starts.slice(0, 4);
}

/** خلاصهٔ فارسی برای برچسبِ تصویر: «۰٫۶ ثانیه» */
export function describeKeyframe(time: number): string {
  return `${faSeconds(time)} ثانیه`;
}

/**
 * «قبل/بعد» (۲٫۲۴٫۰): دو مجموعهٔ فریم کنارِ هم.
 *
 * لحظه‌ها از اجتماعِ دو مجموعه گرفته می‌شوند (مرتب و بی‌تکرار)؛ اگر بعد از تغییر،
 * محور بلندتر/کوتاه‌تر شده باشد، فریمِ یک طرف خالی می‌ماند و همان‌جا نوشته
 * می‌شود «در دسترس نیست» — به‌جای اینکه مقایسه به‌هم بریزد.
 */
export interface KeyframePair {
  time: number;
  before?: string;
  after?: string;
}

export function pairKeyframes(
  before: readonly Keyframe[],
  after: readonly Keyframe[],
): KeyframePair[] {
  const times = [...new Set([...before, ...after].map((frame) => snapFx(frame.time)))].sort(
    (a, b) => a - b,
  );
  const find = (frames: readonly Keyframe[], time: number) =>
    frames.find((frame) => Math.abs(snapFx(frame.time) - time) < 0.001);
  return times.map((time) => ({
    time,
    before: find(before, time)?.image,
    after: find(after, time)?.image,
  }));
}

/** چند لحظه در هر دو طرف عکس دارند (برای خلاصهٔ مقایسه) */
export function pairCompleteness(pairs: readonly KeyframePair[]): {
  both: number;
  oneSided: number;
} {
  const both = pairs.filter((pair) => pair.before && pair.after).length;
  return { both, oneSided: pairs.length - both };
}
