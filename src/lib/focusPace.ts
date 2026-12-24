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
  /** ضریب سرعت زوم: ۰٫۲ (آرام‌ترین) تا ۳ (تندترین) — ۲٫۰٫۴۴ */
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
  /** سرعتِ واقعیِ حرکت با همین طولِ صحنه (متر بر ثانیه — ۲٫۰٫۴۳) */
  targetSpeed: number;
}

/**
 * بازهٔ «سرعت حرکت روی مسیر» (۲٫۰٫۴۲/۴۳): کاربر گفت «سرعت زیاد است و امکان کم
 * کردنش نیست؛ خواستم با بلندکردن صحنه کندش کنم». با ضریبِ سرعتِ مرجعِ ۹۰
 * متر بر ثانیه، ۰٫۲× یعنی ۱۸ متر بر ثانیه (کند و آرام) و ۸× یعنی ۷۲۰ متر بر
 * ثانیه (عبورِ سریعِ مسیرهای بلند).
 */
export const FOCUS_SPEED_MIN = 0.2;
export const FOCUS_SPEED_MAX = 8;
/**
 * بازهٔ «سرعت زوم» (۲٫۰٫۴۴): کاربر گفت «سرعتِ زوم خیلی زیاد شد و با کم‌کردنِ
 * سرعت هم همچنان زیاد است». پیش‌تر کمینه ۰٫۵× بود (یعنی فقط دو برابر کندتر) و
 * سقفِ ۴۰٪ زمانِ صحنه هم هر زومِ کندتر از ~۴ ثانیه را می‌بُرید. حالا تا ۰٫۲×
 * کند می‌شود و سقفِ پردهٔ زوم ۶۵٪ زمانِ صحنه است.
 */
export const FOCUS_ZOOM_SPEED_MIN = 0.2;
export const FOCUS_ZOOM_SPEED_MAX = 3;
/** مدتِ پایهٔ زوم روی مبدأ در ۱× (ثانیه) — ۲٫۰٫۴۴ از ۳٫۴ به ۶ رفت */
export const FOCUS_BASE_ZOOM = 6;

const clamp = (value: number, min = 0, max = 1) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

/**
 * تقسیم زمان صحنه به سه پرده: زوم روی مبدأ، حرکت روی مسیر، زوم اوت.
 * خروجی خالص است (بدون وابستگی به بوم) تا آزمون‌پذیر باشد.
 */
/**
 * سرعتِ مرجعِ حرکت (۲٫۰٫۴۳): ۱× یعنی ۹۰ متر بر ثانیه (۳۲۴ کیلومتر بر ساعت).
 *
 * پیش‌تر «سرعت» فقط یک ضریبِ بی‌معنا بود که سهمِ زمانِ حرکت را بین ۱۰٪ و ۶۶٪
 * تکان می‌داد؛ نتیجه این بود که مسیرِ دو کیلومتری در یک صحنهٔ ۱۰ ثانیه‌ای در
 * ~۷ ثانیه طی می‌شد (حدود ۳۰۰ متر بر ثانیه) و کاربر می‌گفت «سرعت زیاد است و
 * راهِ کم‌کردنش نیست». حالا زمانِ حرکت از **طولِ واقعیِ مسیر ÷ سرعت** می‌آید.
 */
export const FOCUS_BASE_SPEED = 90;

/**
 * تقسیم زمان صحنه به سه پرده: زوم روی مبدأ، حرکت روی مسیر، زوم اوت.
 *
 * قاعدهٔ تازه (۲٫۰٫۴۳): سه پرده با **ثانیه** حساب می‌شوند (زوم ۳٫۴/سرعت‌زوم،
 * حرکت = متر ÷ سرعت، اوت = ۲/√سرعت‌زوم) و بعد همه به نسبتِ طولِ واقعیِ صحنه
 * مقیاس می‌شوند. یعنی:
 * - اگر صحنه را بلندتر کنی، همان مسیر زمانِ بیشتری می‌گیرد و **کندتر** دیده
 *   می‌شود (همان چیزی که کاربر می‌خواست).
 * - اگر اسلایدرِ سرعت را کم کنی، طولِ صحنهٔ پیشنهادی بلندتر می‌شود
 *   (`suggestedDuration`) و پنل همان را روی صحنه می‌گذارد.
 *
 * خروجی خالص است (بدون وابستگی به بوم) تا آزمون‌پذیر باشد.
 */
export function focusPace(input: FocusPaceInput): FocusPace {
  const duration = Math.max(0.5, Number.isFinite(input.duration) ? input.duration : 6);
  const meters = Math.max(0, Number.isFinite(input.meters) ? input.meters : 0);
  const speed = clamp(input.speed, FOCUS_SPEED_MIN, FOCUS_SPEED_MAX) || 1;
  const zoomSpeed = clamp(input.zoomSpeed, FOCUS_ZOOM_SPEED_MIN, FOCUS_ZOOM_SPEED_MAX) || 1;

  /**
   * زوم و اوت (۲٫۰٫۴۴): ۱× یعنی ۶ ثانیه برای پرش از نمای شهر به سطحِ خیابان —
   * پیش‌تر ۳٫۴ ثانیه بود و «خیلی تند» حس می‌شد. کم‌کردنِ ضریب تا ۰٫۲× زوم را
   * تا ۳۰ ثانیه آرام می‌کند (سقفِ ۹۰ ثانیه فقط برای ضریب‌های بسیار کند است).
   */
  const zoomIn = clamp(FOCUS_BASE_ZOOM / zoomSpeed, 1.5, 90);
  const out = clamp(3 / Math.sqrt(zoomSpeed), 1, 12);

  if (meters <= 0) {
    // طولِ مسیر نامعلوم (نقطهٔ دوم انتخاب نشده): همان تقسیمِ نسبیِ ساده
    const zoomInSeconds = duration * 0.34;
    const travelSeconds = duration * 0.4;
    const travelEnd = Math.min(duration * 0.94, zoomInSeconds + travelSeconds);
    return {
      zoomInEnd: zoomInSeconds,
      travelEnd,
      outSeconds: Math.max(0.3, duration - travelEnd),
      travelSeconds: travelEnd - zoomInSeconds,
      zoomInSeconds,
      travelFrac: (travelEnd - zoomInSeconds) / duration,
      suggestedDuration: Math.round(duration * 10) / 10,
      targetSpeed: 0,
    };
  }

  const travel = clamp(meters / (FOCUS_BASE_SPEED * speed), 0.4, 240);
  const total = zoomIn + travel + out;

  /**
   * طولِ صحنه دستِ کاربر است؛ سه پرده به همان نسبت باز/بسته می‌شوند. پس
   * بلندکردنِ صحنه = کندترشدنِ حرکت (و کوتاه‌کردنش = تندتر).
   */
  const scale = duration / total;
  const zoomInSeconds = zoomIn * scale;
  const travelSeconds = travel * scale;
  const travelEnd = Math.min(duration, zoomInSeconds + travelSeconds);
  const outSeconds = Math.max(0.3, duration - travelEnd);
  /** سرعتِ واقعیِ حرکت با همین طولِ صحنه (متر بر ثانیه) */
  const achieved = travelSeconds > 0.05 ? meters / travelSeconds : 0;
  return {
    zoomInEnd: zoomInSeconds,
    travelEnd,
    outSeconds,
    travelSeconds: travelEnd - zoomInSeconds,
    zoomInSeconds,
    travelFrac: (travelEnd - zoomInSeconds) / duration,
    suggestedDuration: Math.round(total * 10) / 10,
    targetSpeed: Math.round(achieved),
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
  let scaled = holds.map((hold) => ({ at: hold.at, hold: hold.hold * holdScale }));
  /**
   * فشرده‌سازیِ نهایی (۲٫۰٫۴۵): اگر با کم‌کردنِ زمانِ حرکت و مقیاسِ توقف‌ها هم
   * مجموع از پنجرهٔ صحنه بیشتر بماند، همه با یک نسبت جمع می‌شوند تا نشانگر
   * دقیقاً در پایانِ پردهٔ حرکت به انتهای مسیر برسد. پیش‌تر `travelEnd` به
   * `duration × ۰٫۹۶` بریده می‌شد ولی زمان‌بندی توقف‌ها کوچک نمی‌شد؛ یعنی
   * نشانگر وسطِ راه بود که ناگهان به مقصد می‌پرید — همان «پرش» در مسیر.
   */
  const holdsNow = scaled.reduce((sum, hold) => sum + hold.hold, 0);
  const availableNow = Math.max(0.5, duration * 0.96 - zoomInEnd);
  if (movingSeconds + holdsNow > availableNow) {
    const k = availableNow / Math.max(0.001, movingSeconds + holdsNow);
    movingSeconds = Math.max(0.1, movingSeconds * k);
    scaled = scaled.map((hold) => ({ at: hold.at, hold: hold.hold * k }));
  }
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
