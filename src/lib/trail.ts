/**
 * لاین‌گرافی و موشن‌گرافی (از ۱٫۶۱٫۰).
 *
 * کاربر روی پیش‌نمایش صحنه چند نقطه می‌گذارد و خط با یکی از چهار شکل
 * (صاف، شکسته، آزاد، قوسی) رسم می‌شود. خط با گذشت زمان «کشیده» می‌شود،
 * نقطه‌ی نوک حرکت می‌کند و ضرب‌های ریتم روی خط پالس می‌زنند. اگر دو تصویر یا
 * بیشتر انتخاب شود، قاب‌ها کنار هم می‌نشینند و خط از قابی به قاب بعد می‌رود
 * (مالتی‌اسکرین + اسلایدشو).
 */

export type TrailMode = 'smooth' | 'elbow' | 'free' | 'arc';

export const TRAIL_MODES: TrailMode[] = ['smooth', 'elbow', 'free', 'arc'];

export const TRAIL_MODE_LABELS: Record<TrailMode, string> = {
  smooth: 'صاف و نرم',
  elbow: 'شکسته (زاویه‌دار)',
  free: 'آزاد (همان مسیر دست)',
  arc: 'قوسی',
};

export interface TrailPoint {
  x: number;
  y: number;
}

export interface TrailData {
  mode: TrailMode;
  points: TrailPoint[];
  width: number;
  color: string | null;
  glow: boolean;
  speed: number;
  tip: boolean;
  /** تعداد ضرب‌های ریتم؛ صفر = خودکار از مدت صحنه */
  beats: number;
  /** هم‌گام با نریشن (اگر صدایی ساخته شده باشد) */
  voiceSync: boolean;
  /** برچسب هر ایستگاه (اختیاری) */
  labels: string[];
  /** تصویرهای مالتی‌اسکرین؛ با دو تصویر یا بیشتر، حالت قاب‌ها فعال می‌شود */
  images: string[];
}

export const DEFAULT_TRAIL_POINTS: TrailPoint[] = [
  { x: 0.8, y: 0.72 },
  { x: 0.62, y: 0.42 },
  { x: 0.44, y: 0.6 },
  { x: 0.24, y: 0.3 },
];

export const DEFAULT_TRAIL: TrailData = {
  mode: 'smooth',
  points: DEFAULT_TRAIL_POINTS,
  width: 6,
  color: null,
  glow: true,
  speed: 1,
  tip: true,
  beats: 0,
  voiceSync: false,
  labels: [],
  images: [],
};

const clamp = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** نقطه‌ی نرمال (۰ تا ۱) با دقت کافی — برای جلوگیری از فایل‌های چاق */
const roundPoint = (point: TrailPoint): TrailPoint => ({
  x: Math.round(clamp01(Number(point?.x) || 0) * 1000) / 1000,
  y: Math.round(clamp01(Number(point?.y) || 0) * 1000) / 1000,
});

export function normalizeTrail(value?: Partial<TrailData> | null): TrailData {
  const mode = TRAIL_MODES.includes(value?.mode as TrailMode)
    ? (value?.mode as TrailMode)
    : DEFAULT_TRAIL.mode;
  const points = Array.isArray(value?.points)
    ? value.points
        .filter((point) => point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)))
        .slice(0, 24)
        .map(roundPoint)
    : DEFAULT_TRAIL.points;
  return {
    mode,
    points: points.length >= 2 ? points : DEFAULT_TRAIL.points,
    width: clamp(value?.width, DEFAULT_TRAIL.width, 1.5, 14),
    color: typeof value?.color === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.color)
      ? value.color
      : null,
    glow: value?.glow !== false,
    speed: clamp(value?.speed, DEFAULT_TRAIL.speed, 0.3, 2.5),
    tip: value?.tip !== false,
    beats: Math.round(clamp(value?.beats, DEFAULT_TRAIL.beats, 0, 16)),
    voiceSync: value?.voiceSync === true,
    labels: Array.isArray(value?.labels)
      ? value.labels.slice(0, 24).map((label) => String(label ?? '').slice(0, 40))
      : [],
    images: Array.isArray(value?.images)
      ? value.images.filter((id): id is string => typeof id === 'string').slice(0, 4)
      : [],
  };
}

/* ---------------- هندسه ---------------- */

function catmullRom(p0: TrailPoint, p1: TrailPoint, p2: TrailPoint, p3: TrailPoint, t: number): TrailPoint {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/**
 * مسیر را به یک خط شکسته‌ی چگال تبدیل می‌کند تا بتوانیم هر درصدی از آن را
 * رسم کنیم. مختصات ورودی نرمال است و خروجی هم نرمال می‌ماند.
 */
export function samplePath(points: TrailPoint[], mode: TrailMode, steps = 24): TrailPoint[] {
  if (!Array.isArray(points) || points.length < 2) return [];
  const out: TrailPoint[] = [];
  const push = (point: TrailPoint) => {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - point.x) < 1e-6 && Math.abs(last.y - point.y) < 1e-6) return;
    out.push(point);
  };
  if (mode === 'elbow') {
    push(points[0]);
    for (let i = 1; i < points.length; i += 1) {
      const from = points[i - 1];
      const to = points[i];
      // اول افقی، بعد عمودی — گوشه‌های تیز و خوانا
      push({ x: to.x, y: from.y });
      push(to);
    }
    return out;
  }
  if (mode === 'arc') {
    push(points[0]);
    for (let i = 1; i < points.length; i += 1) {
      const from = points[i - 1];
      const to = points[i];
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const dx = tox(from, to);
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const u = 1 - t;
        push({
          x: u * u * from.x + 2 * u * t * (mx - dx * 0.08) + t * t * to.x,
          y: u * u * from.y + 2 * u * t * (my - dx * 0.16) + t * t * to.y,
        });
      }
    }
    return out;
  }
  if (mode === 'free') {
    points.forEach(push);
    return out;
  }
  // صاف: Catmull-Rom با نقطه‌های تکراری در دو سر تا خط از لبه‌ها نپرد
  push(points[0]);
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? points[i + 1];
    for (let s = 1; s <= steps; s += 1) push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  return out;
}

/** فاصله‌ی دو نقطه — برای طول قوس */
function tox(from: TrailPoint, to: TrailPoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

export function trailLength(points: TrailPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += tox(points[i - 1], points[i]);
  return total;
}

/** بخش رسم‌شده‌ی مسیر تا درصد مشخصی از طول قوس */
export function trailSlice(points: TrailPoint[], progress: number): TrailPoint[] {
  if (!points.length) return [];
  const target = trailLength(points) * clamp01(progress);
  if (target <= 0) return [points[0]];
  const out: TrailPoint[] = [points[0]];
  let covered = 0;
  for (let i = 1; i < points.length; i += 1) {
    const segment = tox(points[i - 1], points[i]);
    if (covered + segment <= target) {
      out.push(points[i]);
      covered += segment;
      continue;
    }
    const ratio = segment > 0 ? (target - covered) / segment : 0;
    out.push({
      x: points[i - 1].x + (points[i].x - points[i - 1].x) * ratio,
      y: points[i - 1].y + (points[i].y - points[i - 1].y) * ratio,
    });
    break;
  }
  return out;
}

/** پیشرفت رسم خط در طول صحنه (۰ تا ۱) با سرعت قابل تنظیم */
export function trailProgress(local: number, duration: number, speed = 1): number {
  const span = Math.max(0.5, (duration * 0.72) / Math.max(0.3, speed));
  return clamp01((local - 0.2) / span);
}

/** جای نسبی هر ایستگاه روی مسیر (برای روشن‌شدن برچسب‌ها) */
export function stationProgress(samples: TrailPoint[], points: TrailPoint[]): number[] {
  if (!samples.length || !points.length) return points.map(() => 0);
  const cumulative = [0];
  for (let i = 1; i < samples.length; i += 1) {
    cumulative.push(cumulative[i - 1] + tox(samples[i - 1], samples[i]));
  }
  const total = cumulative[cumulative.length - 1];
  if (total <= 0) return points.map(() => 0);
  // نزدیک‌ترین نمونه به هر نقطه‌ی کنترل؛ برای مسیرهای نرم، نقطه‌های کنترل روی خط نیستند
  return points.map((point) => {
    let best = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    samples.forEach((sample, index) => {
      const distance = tox(sample, point);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return clamp01(cumulative[best] / total);
  });
}

/**
 * تعداد و فاصله‌ی ضرب‌های ریتم. `beats = 0` یعنی خودکار: یک ضرب برای هر
 * نیم‌ثانیه. با هم‌گامی صوتی، مدت نریشن مبنا می‌شود.
 */
export function beatCount(beats: number, duration: number, voiceSeconds: number, voiceSync: boolean): number {
  if (beats > 0) return Math.min(16, Math.round(beats));
  const span = voiceSync && voiceSeconds > 0 ? voiceSeconds : Math.max(1, duration);
  return Math.max(2, Math.min(16, Math.round(span / 0.5)));
}

/** پالس ضرب: با نزدیک شدن خط به ضرب، بزرگ می‌شود و محو می‌شود */
export function beatPulse(progress: number, beatAt: number, window = 0.12): number {
  const delta = progress - beatAt;
  if (delta < 0 || delta > window * 2.4) return 0;
  return Math.sin((delta / (window * 2.4)) * Math.PI);
}
