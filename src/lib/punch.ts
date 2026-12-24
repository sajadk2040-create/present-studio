/**
 * «زومِ روزنامه» (۲٫۰٫۵۴).
 *
 * خواستهٔ کاربر: «قابلیتِ جذابِ فایلِ ارسالی زوم روی صحنه مثل همان زومِ روزنامه
 * است، با ترتیبِ زومِ ورود و خروج، و اینکه بقیهٔ صحنه محو/بلور شود».
 * این ماژول فقط زمان‌بندیِ همان حرکت را می‌دهد: از کدام ثانیه شروع شود، چقدر
 * ورود و چقدر خروج داشته باشد و داخلِ «نگه‌داشتن» چقدر زوم بماند. رندرر همین
 * عدد را روی بوم اعمال می‌کند و پنلِ تنظیمات هم دقیقاً همین را نشان می‌دهد، پس
 * عددِ پنل و تصویر هیچ‌وقت دو تا نمی‌شوند.
 */

export interface PunchSettings {
  /** مرکزِ ناحیه در صحنه (۰ تا ۱) */
  x: number;
  y: number;
  /** بزرگ‌نماییِ نهایی؛ ۱ = بدون زوم */
  zoom: number;
  /** از کدام ثانیهٔ صحنه شروع شود */
  start: number;
  /** طولِ ورود (ثانیه) */
  enter: number;
  /** مدتِ ماندن روی ناحیه (ثانیه) */
  hold: number;
  /** طولِ خروج (ثانیه) */
  leave: number;
  /** شدتِ محو‌شدنِ اطراف (۰ تا ۱) */
  veil: number;
  /**
   * شدتِ **بلورِ واقعیِ** اطراف (۰ تا ۱) — ۲٫۰٫۵۵.
   *
   * با همین عدد، بیرونِ ناحیهٔ زوم مثل «فوکسِ بلور» تار می‌شود. صفر یعنی فقط
   * همان پردهٔ نرمِ محو؛ اگر بومِ کمکی در دسترس نباشد (محیطی بدون canvas دوم)
   * رندرر خودش به همان پرده برمی‌گردد.
   */
  blur: number;
}

export const PUNCH_ZOOM_MIN = 1.15;
export const PUNCH_ZOOM_MAX = 2.6;
export const PUNCH_TIME_MAX = 30;

export const DEFAULT_PUNCH: PunchSettings = {
  x: 0.5,
  y: 0.42,
  zoom: 1.6,
  start: 0.6,
  enter: 0.7,
  hold: 2.2,
  leave: 0.7,
  veil: 0.35,
  blur: 0.5,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const num = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return clamp(parsed, min, max);
};

/** پر کردنِ تنظیم‌های ناقص؛ `null` یعنی روی این صحنه زومی نیست */
export function normalizePunch(value?: Partial<PunchSettings> | null): PunchSettings | null {
  if (!value) return null;
  return {
    x: num(value.x, DEFAULT_PUNCH.x, 0, 1),
    y: num(value.y, DEFAULT_PUNCH.y, 0, 1),
    zoom: num(value.zoom, DEFAULT_PUNCH.zoom, PUNCH_ZOOM_MIN, PUNCH_ZOOM_MAX),
    start: num(value.start, DEFAULT_PUNCH.start, 0, PUNCH_TIME_MAX),
    enter: num(value.enter, DEFAULT_PUNCH.enter, 0.1, 6),
    hold: num(value.hold, DEFAULT_PUNCH.hold, 0, PUNCH_TIME_MAX),
    leave: num(value.leave, DEFAULT_PUNCH.leave, 0.1, 6),
    veil: num(value.veil, DEFAULT_PUNCH.veil, 0, 1),
    blur: num(value.blur, 0, 0, 1),
  };
}

export interface PunchState {
  /** ۰ = بی‌زوم، ۱ = کامل روی ناحیه */
  amount: number;
  /** ضریبِ بزرگ‌نماییِ همین لحظه */
  scale: number;
  /** شدتِ محو‌شدنِ اطراف */
  veil: number;
  phase: 'off' | 'in' | 'hold' | 'out';
  x: number;
  y: number;
}

/** مجموعِ زمانِ زوم: شروع + ورود + نگه‌داشتن + خروج */
export function punchWindow(punch: PunchSettings): { start: number; end: number } {
  return {
    start: punch.start,
    end: punch.start + punch.enter + punch.hold + punch.leave,
  };
}

const smooth = (value: number) => {
  const k = clamp(value, 0, 1);
  return k * k * (3 - 2 * k);
};

/** حالتِ زوم در یک ثانیهٔ صحنه؛ بیرونِ پنجره، حالتِ خنثی می‌دهد */
export function punchAt(punch: PunchSettings, local: number): PunchState {
  const neutral: PunchState = { amount: 0, scale: 1, veil: 0, phase: 'off', x: punch.x, y: punch.y };
  const window = punchWindow(punch);
  if (local <= window.start || local >= window.end) return neutral;

  const enterEnd = punch.start + punch.enter;
  const holdEnd = enterEnd + punch.hold;
  let amount = 1;
  let phase: PunchState['phase'] = 'hold';
  if (local < enterEnd) {
    amount = smooth((local - punch.start) / Math.max(0.01, punch.enter));
    phase = 'in';
  } else if (local > holdEnd) {
    amount = 1 - smooth((local - holdEnd) / Math.max(0.01, punch.leave));
    phase = 'out';
  }
  return {
    amount,
    scale: 1 + (punch.zoom - 1) * amount,
    veil: punch.veil * amount,
    phase,
    x: punch.x,
    y: punch.y,
  };
}

/** برچسبِ کوتاهِ فاز برای نمایش در پنل (فارسی) */
export const PUNCH_PHASE_LABEL: Record<PunchState['phase'], string> = {
  off: 'بی‌زوم',
  in: 'ورود',
  hold: 'نگه‌داشتن',
  out: 'خروج',
};
