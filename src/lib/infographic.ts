/**
 * اینفوگرافیک‌های ریتمیک (از ۱٫۵۹٫۰).
 *
 * همان نمودارهای قبلی (میله‌ای/خطی/دونات) دست‌نخورده می‌مانند؛ این فایل
 * انواع تازه (پای، سهمی، people، مسیر) و ابزارهای مشترکشان را می‌سازد:
 * رنگ‌های هامونی از رنگ لهجه، شمارش صعودی اعداد، سهم درصدی و نقطه‌های آدمک.
 */

export type ChartKind = 'bar' | 'line' | 'donut' | 'pie' | 'share' | 'people' | 'route';

export const CHART_KINDS: ChartKind[] = ['bar', 'line', 'donut', 'pie', 'share', 'people', 'route'];

export const CHART_KIND_LABELS: Record<ChartKind, string> = {
  bar: 'میله‌ای',
  line: 'خطی',
  donut: 'دونات',
  pie: 'پای',
  share: 'سهمی (درصدی)',
  people: 'people (تصویری)',
  route: 'مسیر (route)',
};

export type Trend = 'up' | 'down' | 'flat';

export const TRENDS: Trend[] = ['up', 'down', 'flat'];

export const TREND_LABELS: Record<Trend, string> = {
  up: 'صعودی',
  down: 'نزولی',
  flat: 'ثابت',
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** نوع نمودار ناشناخته (پروژه‌های قدیمی یا فایل دست‌کاری‌شده) → میله‌ای */
export function normalizeChartKind(value: unknown): ChartKind {
  return CHART_KINDS.includes(value as ChartKind) ? (value as ChartKind) : 'bar';
}

export function normalizeTrend(value: unknown): Trend | null {
  return TRENDS.includes(value as Trend) ? (value as Trend) : null;
}

/* ---------------- رنگ‌های هامونی ---------------- */

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  const source = clean ? clean[1] : '38e8c8';
  const r = parseInt(source.slice(0, 2), 16) / 255;
  const g = parseInt(source.slice(2, 4), 16) / 255;
  const b = parseInt(source.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (hp < 1) rgb = [c, x, 0];
  else if (hp < 2) rgb = [x, c, 0];
  else if (hp < 3) rgb = [0, c, x];
  else if (hp < 4) rgb = [0, x, c];
  else if (hp < 5) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round((v + m) * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

/** فاصله‌ی زاویه‌ی رنگ هر سهم؛ اولی خود رنگ لهجه است */
const HUE_STEPS = [0, 28, -28, 56, -56, 84, -84, 112];
/** روشنایی هر پله کمی بالا/پایین می‌رود تا سهم‌های هم‌خانواده از هم جدا شوند */
const LIGHT_STEPS = [0, -0.03, 0.04, 0.07, -0.06, 0.1, -0.09, 0.13];

/**
 * رنگ سهم شماره‌ی `index` از یک پالت هامونی: از رنگ لهجه شروع می‌شود و
 * زاویه‌ی رنگ را پله‌پله می‌چرخاند تا سهم‌ها از هم جدا باشند ولی هم‌خانواده.
 */
export function harmonicColor(index: number, accent: string): string {
  const { h, s, l } = hexToHsl(accent);
  const slot = ((index % HUE_STEPS.length) + HUE_STEPS.length) % HUE_STEPS.length;
  return hslToHex(
    h + HUE_STEPS[slot],
    Math.max(0.42, Math.min(0.95, s)),
    Math.max(0.36, Math.min(0.74, l + LIGHT_STEPS[slot])),
  );
}

/* ---------------- اعداد ---------------- */

/** ایزینگ خروجی نرم؛ شمارش عدد با سرعت زیاد شروع می‌شود و آرام می‌نشیند */
export function easeOutCubic(progress: number): number {
  const p = clamp01(progress);
  return 1 - Math.pow(1 - p, 3);
}

/**
 * عدد در حال شمارش: در آغاز صفر و در پایان دقیقاً خودِ مقدار است.
 * `delay` اجازه می‌دهد هر عددی کمی دیرتر شروع کند.
 */
export function countUp(value: number, progress: number, delay = 0, span = 1): number {
  if (!Number.isFinite(value)) return 0;
  const local = (progress - delay) / Math.max(0.05, span);
  return Math.round(value * easeOutCubic(local));
}

/** سهم درصدی هر مقدار؛ جمعِ درصدها همیشه دقیقاً ۱۰۰ است */
export function sharePercentages(values: number[]): number[] {
  const clean = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const total = clean.reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    if (!clean.length) return [];
    // سهم‌های مساوی: همان بخش تقسیم صحیح با باقی‌مانده، تا جمع دقیقاً ۱۰۰ بماند
    return sharePercentages(clean.map(() => 1));
  }
  const raw = clean.map((value) => (value / total) * 100);
  const floored = raw.map((value) => Math.floor(value));
  let rest = 100 - floored.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);
  const result = [...floored];
  let cursor = 0;
  while (rest > 0 && order.length) {
    result[order[cursor % order.length].index] += 1;
    rest -= 1;
    cursor += 1;
  }
  return result;
}

/** چند آدمک از `total` آدمک پر می‌شود (برای اینفوگرافیک people) */
export function peopleDots(
  value: number,
  total: number,
  options: { perDot?: number; progress?: number } = {},
): { filled: number; total: number } {
  const count = Math.max(1, Math.min(24, Math.round(total)));
  const scaled = options.perDot && options.perDot > 0 ? value / options.perDot : value;
  const progress = clamp01(options.progress ?? 1);
  const filled = Math.max(0, Math.min(count, Math.round(scaled * progress)));
  return { filled, total: count };
}

/**
 * جای نقطه‌ی متحرک روی مسیر: از راست به چپ (چون رابط راست‌به‌چپ است)
 * و با ایزینگ نرم، تا حرکت مثل «طی‌شدن مسیر» دیده شود.
 */
export function routeProgress(progress: number, delay = 0.12, span = 0.7): number {
  return easeOutCubic((clamp01(progress) - delay) / Math.max(0.1, span));
}

/** نقاط ایستگاه‌های مسیر روی محور افقی از راست به چپ */
export function routeStops(count: number, right: number, width: number): number[] {
  const total = Math.max(1, Math.round(count));
  if (total === 1) return [right - width / 2];
  return Array.from({ length: total }, (_, index) => right - (width * index) / (total - 1));
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** عدد را با رقم‌های فارسی می‌نویسد (بدون وابستگی به لایه‌ی رابط) */
export function faDigits(value: number): string {
  return String(Math.round(value)).replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);
}

/** برچسب درصد برای سهم‌ها (همیشه با رقم و علامت فارسی) */
export function percentLabel(percent: number): string {
  return `${faDigits(percent)}٪`;
}
