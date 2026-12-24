/**
 * خطِ زمانِ توقف‌های مسیر درون‌محله‌ای (۲٫۰٫۱۹).
 *
 * ایراد کاربر: «در انتخاب نقطه توقف چرا توقف نمی‌کند و تصویر یا کارت تنظیم‌شده
 * را نمایش نمی‌دهد و بعد به نقاط بعد برود؟ این رفتار در عمل بی‌فایده است.»
 *
 * پیش‌تر توقف‌ها فقط یک نقطه و برچسب روی خط بودند و نشانگر بدون توقف از آن‌ها
 * می‌گذشت. این ماژول تصمیم را از رندر جدا می‌کند: با داشتن فهرست توقف‌ها
 * (نسبت جای آن‌ها روی مسیر + مدت توقف)، از زمانِ سپری‌شدهٔ پردهٔ حرکت، هم
 * «نسبتِ پیشرفت روی مسیر» و هم «الان روی کدام توقف ایستاده‌ایم» را می‌دهد.
 */

export interface RouteHold {
  /** نسبت جای توقف روی مسیر، ۰ تا ۱ */
  at: number;
  /** ثانیه‌ای که دوربین همان‌جا می‌ایستد */
  hold: number;
}

export interface HoldState {
  /** نسبت پیشرفت روی مسیر (۰ تا ۱) */
  fraction: number;
  /** توقفِ فعال (اگر ایستاده‌ایم) */
  holding: RouteHold | null;
  /** پیشرفت داخل همان توقف، ۰ تا ۱ (برای محو شدن نرم کارت) */
  holdProgress: number;
}

/** مجموع زمان پردهٔ حرکت: زمانِ راه‌رفتن + مجموع توقف‌ها */
export function travelDuration(holds: readonly RouteHold[], movingSeconds: number): number {
  const moving = Math.max(0.1, movingSeconds);
  return holds.reduce((sum, hold) => sum + Math.max(0, hold.hold), moving);
}

/**
 * وضعیت مسیر در `elapsed` ثانیه از شروع پردهٔ حرکت.
 *
 * زمانِ راه‌رفتن به نسبت **طول** بین توقف‌ها پخش می‌شود (مسیر بر اساس طول قوس
 * بازنمونه‌برداری شده است، پس نسبتِ طول = نسبتِ فاصله روی مسیر).
 */
export function routeHoldState(
  holds: readonly RouteHold[],
  movingSeconds: number,
  elapsed: number,
): HoldState {
  const moving = Math.max(0.1, movingSeconds);
  const marks = holds
    .filter((hold) => Number.isFinite(hold.at) && Number.isFinite(hold.hold))
    .map((hold) => ({ at: Math.min(0.999, Math.max(0.001, hold.at)), hold: Math.max(0, hold.hold) }))
    .filter((hold) => hold.hold > 0.02)
    .sort((a, b) => a.at - b.at);
  /** توقف‌های خیلی نزدیک به هم (کمتر از ۰٫۵٪ مسیر) یکی می‌شوند */
  const merged: RouteHold[] = [];
  for (const hold of marks) {
    const last = merged[merged.length - 1];
    if (last && hold.at - last.at < 0.005) last.hold += hold.hold;
    else merged.push({ ...hold });
  }

  const t = Math.max(0, elapsed);
  let previous = 0;
  let cursor = 0;
  for (const hold of merged) {
    const gap = hold.at - previous;
    const walk = moving * gap;
    if (t < cursor + walk) {
      return {
        fraction: previous + gap * (walk > 0 ? (t - cursor) / walk : 1),
        holding: null,
        holdProgress: 0,
      };
    }
    cursor += walk;
    if (t < cursor + hold.hold) {
      return {
        fraction: hold.at,
        holding: hold,
        holdProgress: (t - cursor) / hold.hold,
      };
    }
    cursor += hold.hold;
    previous = hold.at;
  }
  const restGap = 1 - previous;
  const restWalk = moving * restGap;
  if (t < cursor + restWalk) {
    return {
      fraction: previous + restGap * (restWalk > 0 ? (t - cursor) / restWalk : 1),
      holding: null,
      holdProgress: 0,
    };
  }
  return { fraction: 1, holding: null, holdProgress: 0 };
}

/** توقف‌های یک صحنه را از نقطه‌های مسیر و توقف‌های نسبی می‌سازد */
export function sceneHolds(
  waypointMarks: ReadonlyArray<{ at: number; hold: number }>,
  stops: ReadonlyArray<{ at: number; hold: number }>,
): RouteHold[] {
  const list: RouteHold[] = [];
  for (const item of waypointMarks) if (item.hold > 0.02) list.push({ at: item.at, hold: item.hold });
  for (const item of stops) if (item.hold > 0.02) list.push({ at: item.at, hold: item.hold });
  return list.sort((a, b) => a.at - b.at);
}
