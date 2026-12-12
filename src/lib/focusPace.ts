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
  /**
   * طول صحنه از سرعت ساخته شود (۲٫۰٫۱۸). در این حالت پرده‌ها **ثانیه‌ای**اند:
   * حرکت دقیقاً `طول ÷ (۲۶۰ × سرعت)` ثانیه می‌شود و زوم هم اندازهٔ ثابت خودش
   * را دارد؛ اگر زمان صحنه از جمعِ این‌ها بیشتر باشد (مثلاً نریشن بلند)، وقتِ
   * اضافه به پردهٔ حرکت می‌رود تا نشانگر زودتر نرسد و منتظر نماند.
   */
  autoDuration?: boolean;
}

export interface FocusPace {
  zoomInEnd: number;
  travelEnd: number;
  outSeconds: number;
  travelSeconds: number;
  zoomInSeconds: number;
  /** سهمِ حرکت از زمان صحنه (۰ تا ۱) */
  travelFrac: number;
  /** طول صحنهٔ پیشنهادی برای همین سرعت‌ها (۲٫۰٫۱۸) */
  suggestedDuration: number;
}

/**
 * بازهٔ «سرعت حرکت روی مسیر» (۲٫۰٫۴۲): کاربر گفت «سرعت زیاد است و امکان کم
 * کردنش نیست؛ خواستم با بلندکردن صحنه کندش کنم». کفِ ۰٫۴× هنوز کند نبود، پس
 * کف به ۰٫۲× آمد (خیلی کند، تقریباً قدم‌زدن) و سقف هم برای مسیرهای بلند به
 * ۸× رفت.
 */
export const FOCUS_SPEED_MIN = 0.2;
export const FOCUS_SPEED_MAX = 8;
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
  if (input.autoDuration) return autoPace(input, duration);
  const meters = Math.max(0, Number.isFinite(input.meters) ? input.meters : 0);
  const speed = clamp(input.speed, FOCUS_SPEED_MIN, FOCUS_SPEED_MAX) || 1;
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
    suggestedDuration: Math.round((zoomInSeconds + travelSeconds + outSeconds) * 10) / 10,
  };
}

/**
 * پرده‌بندیِ ثانیه‌محور (۲٫۰٫۱۸): برای «طول صحنه از سرعت ساخته شود».
 *
 * - حرکت: `طول ÷ (۲۶۰ × سرعت)` ثانیه (بین ۰٫۹ و ۱۲۰ ثانیه)
 * - زوم ورودی: `۳٫۴ ÷ سرعت زوم` ثانیه (بین ۱٫۲ و ۸)
 * - زوم اوت: `۲ ÷ √سرعت زوم` ثانیه (بین ۰٫۸ و ۴)
 *
 * سپس هر سه پرده به نسبتِ زمان واقعی صحنه مقیاس می‌شوند، پس اسلایدر سرعت در
 * هر طول صحنه‌ای (از جمله با نریشن بلند) اثر خودش را نگه می‌دارد.
 */
function autoPace(input: FocusPaceInput, duration: number): FocusPace {
  const meters = Math.max(0, Number.isFinite(input.meters) ? input.meters : 0);
  const speed = clamp(input.speed, FOCUS_SPEED_MIN, FOCUS_SPEED_MAX) || 1;
  const zoomSpeed = clamp(input.zoomSpeed, 0.25, 4) || 1;
  const zoomIn = clamp(3.4 / zoomSpeed, 1.2, 8);
  const travel = clamp(meters / (260 * speed), 0.9, 120);
  const out = clamp(2 / Math.sqrt(zoomSpeed), 0.8, 4);
  const total = zoomIn + travel + out;
  /**
   * همیشه **به نسبت** مقیاس می‌شود؛ اگر طول صحنه از جمعِ پیشنهادی کمتر باشد
   * کوتاه می‌شود و اگر بیشتر باشد (نریشن بلند) همه‌ی پرده‌ها به همان نسبت باز
   * می‌شوند. این‌طور برخلاف تقسیمِ «وقتِ اضافه به حرکت»، اسلایدر سرعت در
   * صحنه‌های با نریشن بلند هم اثر خودش را نگه می‌دارد (آزمون‌شده).
   */
  const scale = duration / total;
  const zoomInSeconds = zoomIn * scale;
  const travelSeconds = travel * scale;
  const outSeconds = out * scale;
  const zoomInEnd = zoomInSeconds;
  const travelEnd = Math.min(duration, zoomInEnd + travelSeconds);
  return {
    zoomInEnd,
    travelEnd,
    outSeconds: Math.max(0.3, duration - travelEnd),
    travelSeconds: travelEnd - zoomInEnd,
    zoomInSeconds,
    travelFrac: (travelEnd - zoomInEnd) / duration,
    suggestedDuration: Math.round(total * 10) / 10,
  };
}

export interface StopPlanInput {
  duration: number;
  zoomInEnd: number;
  /** زمان حرکتِ خالص از `focusPace` */
  travelSeconds: number;
  /** توقف‌های خواسته‌شده (نسبت روی مسیر + ثانیه) */
  holds: ReadonlyArray<{ at: number; hold: number }>;
}

export interface StopPlan {
  movingSeconds: number;
  /** توقف‌ها با مدتِ نهایی (ممکن است در صحنهٔ کوتاه فشرده شوند) */
  holds: Array<{ at: number; hold: number }>;
  travelEnd: number;
  outSeconds: number;
  /** ثانیهٔ شروع هر توقف از ابتدای صحنه — برای پیش‌نمایش در پنل */
  starts: number[];
}

/**
 * چیدنِ توقف‌ها در بودجهٔ زمانی صحنه (۲٫۰٫۲۱).
 *
 * ایراد کاربر: «نقاط توقف همچنان کار نمی‌کند.» یک علت این بود که در صحنهٔ
 * کوتاه، وقتِ کم همهٔ پرده‌ها را با هم فشرده می‌کرد و توقف محو می‌شد. حالا اول
 * از **زمان حرکت** کم می‌شود (تا ۶۵٪) و توقف‌ها دست‌کم ۳۵٪ مدت خود را نگه
 * می‌دارند. پنل و رندرر هر دو از همین تابع استفاده می‌کنند، پس عددی که کاربر
 * می‌بیند همان چیزی است که پخش می‌شود.
 */
export function planStops(input: StopPlanInput): StopPlan {
  const duration = Math.max(0.5, Number.isFinite(input.duration) ? input.duration : 6);
  const zoomInEnd = Math.max(0, input.zoomInEnd);
  const holds = input.holds
    .filter((hold) => Number.isFinite(hold.at) && Number.isFinite(hold.hold) && hold.hold > 0.02)
    .map((hold) => ({ at: clamp(hold.at, 0, 1), hold: Math.max(0, hold.hold) }))
    .sort((a, b) => a.at - b.at);
  const holdsTotal = holds.reduce((sum, hold) => sum + hold.hold, 0);
  const available = Math.max(0.8, duration * 0.96 - zoomInEnd);
  let movingSeconds = Math.max(0.1, input.travelSeconds);
  let holdScale = 1;
  let planned = movingSeconds + holdsTotal;
  if (planned > available) {
    const cut = Math.min(planned - available, movingSeconds * 0.65);
    movingSeconds -= cut;
    planned -= cut;
    if (planned > available && holdsTotal > 0.01) {
      holdScale = Math.max(0.35, (available - movingSeconds) / holdsTotal);
    }
  }
  const scaled = holds.map((hold) => ({ at: hold.at, hold: hold.hold * holdScale }));
  const travelEnd = Math.min(
    duration * 0.96,
    zoomInEnd + movingSeconds + scaled.reduce((sum, hold) => sum + hold.hold, 0),
  );
  const starts: number[] = [];
  let cursor = zoomInEnd;
  let previous = 0;
  for (const hold of scaled) {
    cursor += movingSeconds * Math.max(0, hold.at - previous);
    starts.push(cursor);
    cursor += hold.hold;
    previous = hold.at;
  }
  return {
    movingSeconds,
    holds: scaled,
    travelEnd,
    outSeconds: Math.max(0.35, duration - travelEnd),
    starts,
  };
}
