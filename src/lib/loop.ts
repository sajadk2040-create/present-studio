/**
 * ناحیه‌ی تکرار A/B روی نوار زمان (از ۱٫۸۴٫۰).
 *
 * برای تنظیم دقیق ریتم و متن، یک بازه انتخاب می‌شود و پخش مدام همان بازه را
 * تکرار می‌کند. این فایل خالص است تا منطق پرش بدون مرورگر هم تست شود.
 */

export interface LoopRegion {
  /** ثانیه‌ی شروع (A) */
  start: number;
  /** ثانیه‌ی پایان (B) */
  end: number;
}

export const MIN_LOOP = 0.4;

/** ساخت ناحیه‌ی معتبر از دو نقطه؛ اگر بازه بی‌معنا باشد null برمی‌گردد */
export function normalizeLoop(
  start: number | null | undefined,
  end: number | null | undefined,
  total = Number.POSITIVE_INFINITY,
): LoopRegion | null {
  if (start === null || start === undefined || end === null || end === undefined) return null;
  const rawA = Number(start);
  const rawB = Number(end);
  if (!Number.isFinite(rawA) || !Number.isFinite(rawB)) return null;
  const a = Math.max(0, Math.min(rawA, total));
  const b = Math.max(0, Math.min(rawB, total));
  // بازه‌ی برعکس یا خیلی کوتاه معنا ندارد؛ به‌جای حدس‌زدن رد می‌شود
  if (b - a < MIN_LOOP - 1e-9) return null;
  return { start: Math.round(a * 100) / 100, end: Math.round(b * 100) / 100 };
}

/**
 * اگر زمان از پایان بازه گذشته باشد، زمان تازه (شروع بازه) را برمی‌گرداند؛
 * وگرنه null. برای استفاده در حلقه‌ی پخش.
 */
export function wrapLoop(time: number, loop: LoopRegion | null): number | null {
  if (!loop) return null;
  if (time < loop.end) return null;
  return loop.start;
}

/** آیا این لحظه داخل بازه است؟ (برای روشن‌کردن نشانگر) */
export function inLoop(time: number, loop: LoopRegion | null): boolean {
  if (!loop) return false;
  return time >= loop.start && time <= loop.end;
}
