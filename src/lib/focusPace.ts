/**
 * ضربانِ صحنهٔ «زوم روی محله» (۲٫۰٫۱۷).
 *
 * ایراد کاربر: «سرعت زوم و سرعت مسیر خیلی سریع است و اصلاً سرعت مسیر انتخابی
 * تاثیری در نمایش ندارد.»
 *
 * ریشه: پیش‌تر مدتِ حرکت `meters / 250 / speed` بود و بعد بین ۱٫۱ ثانیه و
 * ۶۰٪ صحنه محدود می‌شد. برای مسیرهای معمول (بیش از ~۱٫۵ کیلومتر در صحنهٔ
 * ۱۰ ثانیه‌ای) **همهٔ** ضریب‌های سرعت به همان سقف می‌خوردند؛ یعنی اسلایدر در
 * عمل هیچ کاری نمی‌کرد. زوم هم فقط ۲۲٪ صحنه بود (۲٫۲ ثانیه برای پرش از نمای
 * شهر به سطح خیابان) و تند دیده می‌شد.
 *
 * حالا:
 * - سهمِ حرکت از **جای اسلایدر** و **نسبتِ طول مسیر به زمان صحنه** با هم ساخته
 *   می‌شود؛ نگاشت طوری است که کل بازهٔ ۰٫۴× تا ۳٫۰× اثر داشته باشد (بدون
 *   چسبیدن به سقف).
 * - سهمِ زوم هم قابل تنظیم است (`zoomSpeed`) و پیش‌فرض از ۲۲٪ به ۳۴٪ زمان
 *   صحنه رسیده، یعنی زوم آرام‌تر.
 */

export interface FocusPaceInput {
  /** مدت صحنه به ثانیه */
  duration: number;
  /** طول مسیر به متر (۰ = نامعلوم؛ از فاصلهٔ دو نقطه تخمین زده می‌شود) */
  meters: number;
  /** ضریب سرعت حرکت روی مسیر: ۰٫۲۵ تا ۴ (اسلایدر: ۰٫۴ تا ۳) */
  speed: number;
  /** ضریب سرعت زوم: ۰٫۵ (آرام‌تر) تا ۲ (تندتر) */
  zoomSpeed: number;
}

export interface FocusPace {
  zoomInEnd: number;
  travelEnd: number;
  outSeconds: number;
  travelSeconds: number;
  zoomInSeconds: number;
  /** سهمِ حرکت از زمان صحنه (۰ تا ۱) */
  travelFrac: number;
}

export const FOCUS_SPEED_MIN = 0.4;
export const FOCUS_SPEED_MAX = 3;
export const FOCUS_ZOOM_MIN = 0.5;
export const FOCUS_ZOOM_MAX = 2;

const clamp = (value: number, min = 0, max = 1) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

/**
 * تقسیم زمان صحنه به سه پرده: زوم روی مبدأ، حرکت روی مسیر، زوم اوت.
 * خروجی خالص است (بدون وابستگی به بوم) تا آزمون‌پذیر باشد.
 */
export function focusPace(input: FocusPaceInput): FocusPace {
  const duration = Math.max(0.5, Number.isFinite(input.duration) ? input.duration : 6);
  const meters = Math.max(0, Number.isFinite(input.meters) ? input.meters : 0);
  const speed = clamp(input.speed, 0.25, 4) || 1;
  const zoomSpeed = clamp(input.zoomSpeed, 0.25, 4) || 1;

  // ۰ = کندترین جای اسلایدر (۰٫۴×)، ۱ = تندترین (۳٫۰×)
  const norm = clamp((speed - FOCUS_SPEED_MIN) / (FOCUS_SPEED_MAX - FOCUS_SPEED_MIN));
  // مسیر بلندتر در همان صحنه، سهم بیشتری از زمان می‌خواهد
  const lengthFactor = clamp(meters / 260 / duration);

  /**
   * سهمِ حرکت: در کندترین حالت ۶۶٪ صحنه و در تندترین ۱۰٪؛ مسیر بلندتر سهم
   * بیشتری می‌گیرد. چون فرمول مستقیماً از جای اسلایدر ساخته می‌شود، هیچ
   * ضریبی به سقف نمی‌چسبد (برخلاف فرمول قبلی).
   */
  const travelFrac = clamp(
    0.1 + 0.56 * (1 - norm) * (0.45 + 0.55 * lengthFactor),
    0.1,
    0.66,
  );

  /**
   * زومِ ورودی: پیش‌فرض ۳۴٪ صحنه (آرام‌تر از ۲۲٪ نسخهٔ پیش)، با اسلایدر
   * «سرعت زوم» بین ۰٫۵× و ۲× و دست‌کم ۲۶٪ برای اینکه زوم تند نشود.
   */
  const wantedZoomIn = clamp(0.34 / zoomSpeed, 0.12, 0.7);
  const zoomInFrac = Math.min(Math.max(0.26, wantedZoomIn), Math.max(0.12, 0.92 - travelFrac));

  const zoomInSeconds = duration * zoomInFrac;
  const travelSeconds = duration * travelFrac;
  const travelEnd = Math.min(duration * 0.94, zoomInSeconds + travelSeconds);
  const outSeconds = Math.max(0.35, duration - travelEnd);
  return {
    zoomInEnd: zoomInSeconds,
    travelEnd,
    outSeconds,
    travelSeconds: travelEnd - zoomInSeconds,
    zoomInSeconds,
    travelFrac,
  };
}
