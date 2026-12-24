/**
 * «پشتهٔ افکت» (۲٫۸٫۰) — به هر قسمت هر تعداد افکت با ترتیبِ دلخواه.
 *
 * خواستهٔ کاربر: «برای استفاده از انیمیشنِ ورود و خروج، هایلایت، زومِ روزنامه‌ای،
 * محو و بلور و زومِ سینمایی و غیره برای هر قسمت بتونیم به هر تعداد اضافه کنیم و
 * ترتیبِ نمایش را تعیین کنیم؛ کارت‌ها صرفاً به همان مثال محدود نباشند».
 *
 * مدل: روی هر صحنه یک نقشهٔ ساده هست — کلید = «قسمت»، مقدار = فهرستِ افکت‌ها:
 *
 *   scene.fx = {
 *     'scene':  [ { kind:'fade',  mode:'in', start:0,   duration:0.6, … } ],
 *     'item:0': [ { kind:'blur',  mode:'out', start:2.4, duration:0.8, … },
 *                 { kind:'zoom',  mode:'in',  start:0,   duration:0.5, … } ],
 *   }
 *
 * هر افکت سه چیز دارد: **نوع**، **زمان** (شروع + مدت نسبت به همان قسمت) و
 * **شدت**. `order` ترتیبِ اعمال را می‌گوید و چون همه ضربی/جمعی‌اند، نتیجهٔ
 * نهایی به ترتیب وابسته نیست — ولی ترتیب برای کاربر معنا دارد (کدام اول شروع
 * شود) و در فهرست همان‌طور نشان داده می‌شود. افکت‌ها روی هم سوار می‌شوند:
 * محو + بلور + زوم با هم = یک نتیجهٔ واحد که رندرر می‌کشد.
 *
 * خروجی (`FxPose`) همان چیزی است که رندرر لازم دارد: `alpha`، `blur`، `dx`،
 * `dy`، `scale`، `squash`، `rotate`. این ماژول هیچ وابستگی‌ای به رندرر ندارد،
 * پس آزمونِ `kit:check` هم دقیقاً همین عددها را می‌سنجد.
 */
import type { FxEasing, FxKind, FxLayer, KitDir } from '../types';

export const FX_KINDS: readonly FxKind[] = [
  'fade',
  'blur',
  'zoom',
  'slide',
  'rotate',
  'unfold',
  'pop',
  'kenburns',
  'highlight',
];

export const FX_KIND_LABELS: Record<FxKind, string> = {
  fade: 'محو',
  blur: 'بلور',
  zoom: 'زوم',
  slide: 'جابه‌جایی',
  rotate: 'چرخش',
  unfold: 'بازشدنِ کشویی',
  pop: 'پاپ',
  kenburns: 'زومِ آرامِ سینمایی (کن‌برنز)',
  highlight: 'هایلایت (نوارِ رنگی پشتِ متن)',
};

export const FX_MODE_LABELS: Record<'in' | 'out', string> = {
  in: 'ورود (از حالتِ غیرفعال به عادی)',
  out: 'خروج (از عادی به غیرفعال)',
};

export const FX_EASINGS: readonly FxEasing[] = ['linear', 'smooth', 'snappy', 'dramatic', 'gentle'];

export const FX_EASING_LABELS: Record<FxEasing, string> = {
  linear: 'یکنواخت',
  smooth: 'نرم',
  snappy: 'سریع و کوبشی',
  dramatic: 'دراماتیک',
  gentle: 'ملایم',
};

export const FX_LIMITS = {
  start: { min: 0, max: 30, step: 0.05 },
  duration: { min: 0.15, max: 6, step: 0.05 },
  amount: { min: 0.05, max: 1, step: 0.05 },
  /** ارتفاعِ نوارِ هایلایت نسبت به ارتفاعِ متن (۲٫۱۱٫۰) */
  height: { min: 0.4, max: 2, step: 0.05 },
  /** شفافیتِ رنگِ نوار (۲٫۱۱٫۰) */
  opacity: { min: 0.05, max: 1, step: 0.05 },
  /** گردیِ گوشهٔ کادرِ نوار (۲٫۱۱٫۰) */
  radius: { min: 0, max: 30, step: 1 },
} as const;
/** شفافیتِ پیش‌فرضِ نوارِ هایلایت (پیش از ۲٫۱۱٫۰ ثابت بود) */
export const FX_BAND_OPACITY = 0.26;

/** حداکثر بلورِ ممکن (پیکسل روی بومِ ۱۶۰۰×۹۰۰) */
export const FX_BLUR_MAX = 18;
/** مقدارِ جابه‌جایی در شدتِ ۱ */
export const FX_SLIDE_MAX = 320;

export const DEFAULT_FX_LAYER: Omit<FxLayer, 'id' | 'order'> = {
  kind: 'fade',
  start: 0,
  duration: 0.6,
  amount: 0.8,
  mode: 'in',
  dir: 'down',
  easing: 'smooth',
  color: '',
  /** ۱ = هم‌قدِ متن (۲٫۱۱٫۰) */
  height: 1,
  opacity: FX_BAND_OPACITY,
  radius: 12,
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const num = (value: unknown, min: number, max: number, fallback: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

export function isFxKind(value: unknown): value is FxKind {
  return FX_KINDS.includes(value as FxKind);
}
export function isFxEasing(value: unknown): value is FxEasing {
  return FX_EASINGS.includes(value as FxEasing);
}

const EASINGS: Record<FxEasing, (t: number) => number> = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  snappy: (t) => 1 - Math.pow(1 - t, 3),
  dramatic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  gentle: (t) => 0.5 - Math.cos(Math.PI * t) / 2,
};

export function easeFx(value: number, easing: FxEasing): number {
  return (EASINGS[easing] ?? EASINGS.smooth)(clamp01(value));
}

/** شناسهٔ یکتای افکت (بدونِ وابستگی به crypto برای آزمونِ Node) */
let fxSeed = 0;
export function newFxId(): string {
  fxSeed += 1;
  return `fx-${Date.now().toString(36)}-${fxSeed}`;
}

export function normalizeFxLayer(raw: unknown, order = 0): FxLayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<FxLayer>;
  if (!isFxKind(input.kind)) return null;
  return {
    id: typeof input.id === 'string' && input.id ? input.id : newFxId(),
    kind: input.kind,
    order: Number.isFinite(Number(input.order)) ? Number(input.order) : order,
    start: num(input.start, FX_LIMITS.start.min, FX_LIMITS.start.max, 0),
    duration: num(input.duration, FX_LIMITS.duration.min, FX_LIMITS.duration.max, 0.6),
    amount: num(input.amount, FX_LIMITS.amount.min, FX_LIMITS.amount.max, 0.8),
    mode: input.mode === 'out' ? 'out' : 'in',
    dir: (['start', 'end', 'up', 'down'] as KitDir[]).includes(input.dir as KitDir)
      ? (input.dir as KitDir)
      : 'down',
    easing: isFxEasing(input.easing) ? input.easing : 'smooth',
    color: typeof input.color === 'string' ? input.color : '',
    radius: num(input.radius, 0, 30, 12),
    height: num(input.height, FX_LIMITS.height.min, FX_LIMITS.height.max, 1),
    opacity: num(input.opacity, FX_LIMITS.opacity.min, FX_LIMITS.opacity.max, FX_BAND_OPACITY),
  };
}

/** نقشهٔ افکت‌ها را سالم می‌کند (فایلِ دستی/قدیمی نمی‌شکند) */
export function normalizeFxMap(input: unknown): Record<string, FxLayer[]> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const out: Record<string, FxLayer[]> = {};
  for (const [target, value] of Object.entries(input as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const layers = value
      .map((entry, index) => normalizeFxLayer(entry, index))
      .filter((entry): entry is FxLayer => entry !== null)
      .sort((a, b) => a.order - b.order)
      .map((entry, index) => ({ ...entry, order: index }));
    if (layers.length) out[target] = layers;
  }
  return Object.keys(out).length ? out : null;
}

/* ---------------- عملیاتِ فهرست ---------------- */

export function fxLayersFor(scene: { fx?: Record<string, FxLayer[]> | null }, target: string): FxLayer[] {
  return scene.fx?.[target] ?? [];
}

function writeTarget(
  scene: { fx?: Record<string, FxLayer[]> | null },
  target: string,
  layers: FxLayer[],
): Record<string, FxLayer[]> | null {
  const map: Record<string, FxLayer[]> = { ...(scene.fx ?? {}) };
  const tidy = layers.map((layer, index) => ({ ...layer, order: index }));
  if (tidy.length) map[target] = tidy;
  else delete map[target];
  return Object.keys(map).length ? map : null;
}

export function withFxLayer<T extends { fx?: Record<string, FxLayer[]> | null }>(
  scene: T,
  target: string,
  layer: FxLayer,
): T {
  const layers = fxLayersFor(scene, target);
  return { ...scene, fx: writeTarget(scene, target, [...layers, layer]) };
}

export function updateFxLayer<T extends { fx?: Record<string, FxLayer[]> | null }>(
  scene: T,
  target: string,
  id: string,
  patch: Partial<FxLayer>,
): T {
  const layers = fxLayersFor(scene, target).map((layer) =>
    layer.id === id ? { ...layer, ...patch } : layer,
  );
  return { ...scene, fx: writeTarget(scene, target, layers) };
}

export function removeFxLayer<T extends { fx?: Record<string, FxLayer[]> | null }>(
  scene: T,
  target: string,
  id: string,
): T {
  return {
    ...scene,
    fx: writeTarget(
      scene,
      target,
      fxLayersFor(scene, target).filter((layer) => layer.id !== id),
    ),
  };
}

/** جابه‌جاییِ یک افکت در فهرست (ترتیبِ نمایش) */
export function moveFxLayer<T extends { fx?: Record<string, FxLayer[]> | null }>(
  scene: T,
  target: string,
  id: string,
  delta: -1 | 1,
): T {
  const layers = [...fxLayersFor(scene, target)];
  const index = layers.findIndex((layer) => layer.id === id);
  const targetIndex = index + delta;
  if (index < 0 || targetIndex < 0 || targetIndex >= layers.length) return scene;
  const [item] = layers.splice(index, 1);
  layers.splice(targetIndex, 0, item);
  return { ...scene, fx: writeTarget(scene, target, layers) };
}

/* ---------------- محاسبهٔ حالت ---------------- */

/** نوارِ هایلایتی که رندرر پشتِ متن می‌کشد */
export interface FxBand {
  color: string;
  /** گردیِ گوشهٔ کادرِ نوار (پیکسل) */
  radius: number;
  /**
   * ارتفاعِ نوار نسبت به ارتفاعِ متن (۲٫۱۱٫۰). پیش‌فرض ۱ = دقیقاً هم‌قدِ متن؛
   * پیش از این «thickness» بود و از شدت ساخته می‌شد، که کاربر گفت غلط است.
   */
  height: number;
  /** شفافیتِ رنگِ نوار (۲٫۱۱٫۰) */
  opacity: number;
  /** ۰ تا ۱ — چقدر از نوار کشیده شده */
  progress: number;
  /** جهتِ کشیده‌شدن */
  dir: KitDir;
}

export interface FxPose {
  alpha: number;
  blur: number;
  dx: number;
  dy: number;
  scale: number;
  squash: number;
  rotate: number;
  /** اگر لایهٔ هایلایت داشته باشیم */
  band: FxBand | null;
}

export const NEUTRAL_FX: FxPose = {
  alpha: 1,
  blur: 0,
  dx: 0,
  dy: 0,
  scale: 1,
  squash: 1,
  rotate: 0,
  band: null,
};

function dirVector(dir: KitDir): { x: number; y: number } {
  switch (dir) {
    case 'start':
      return { x: 1, y: 0 };
    case 'end':
      return { x: -1, y: 0 };
    case 'up':
      return { x: 0, y: -1 };
    case 'down':
    default:
      return { x: 0, y: 1 };
  }
}

/**
 * حالتِ نهاییِ یک پشته در لحظهٔ `local` (نسبت به شروعِ همان قسمت).
 *
 * `end` پایانِ نمایشِ قسمت است؛ افکت‌های `out` هرچه به پایان نزدیک‌تر شویم
 * شدیدتر می‌شوند و افکت‌های `in` جلوی چشم ساخته می‌شوند.
 */
export function composeFx(layers: readonly FxLayer[], local: number, end = 0): FxPose {
  const pose: FxPose = { ...NEUTRAL_FX };
  for (const layer of layers) {
    const span = Math.max(0.05, layer.duration);
    const raw = (local - layer.start) / span;
    const p = easeFx(clamp01(raw), layer.easing);
    const amount = clamp01(layer.amount);
    switch (layer.kind) {
      case 'fade':
        /* «in»: از (۱−شدت) شروع می‌شود و به ۱ می‌رسد؛ «out» برعکس */
        pose.alpha *= layer.mode === 'in' ? 1 - amount * (1 - p) : 1 - amount * p;
        break;
      case 'blur':
        pose.blur = Math.max(pose.blur, amount * FX_BLUR_MAX * (layer.mode === 'in' ? 1 - p : p));
        break;
      case 'zoom': {
        const scale = layer.mode === 'in' ? 1 - amount * 0.35 * (1 - p) : 1 + amount * 0.35 * p;
        pose.scale *= scale;
        break;
      }
      case 'slide': {
        const vector = dirVector(layer.dir);
        const move = amount * FX_SLIDE_MAX * (layer.mode === 'in' ? 1 - p : p);
        pose.dx += vector.x * move;
        pose.dy += vector.y * move;
        break;
      }
      case 'rotate': {
        const angle = amount * 0.35 * (layer.mode === 'in' ? 1 - p : p);
        pose.rotate += layer.dir === 'start' || layer.dir === 'down' ? angle : -angle;
        break;
      }
      case 'unfold':
        pose.squash *= layer.mode === 'in' ? 0.04 + 0.96 * p : 1 - 0.96 * p;
        break;
      case 'pop': {
        const overshoot = Math.sin(Math.PI * Math.min(1, p)) * 0.08 * amount;
        const base = layer.mode === 'in' ? 0.86 + 0.14 * p : 1 - 0.14 * p;
        pose.scale *= base + overshoot;
        break;
      }
      case 'highlight': {
        const progress = layer.mode === 'in' ? p : 1 - p;
        pose.band = {
          color: layer.color?.trim() || '',
          radius: Math.min(30, Math.max(0, layer.radius ?? 12)),
          height: Math.min(
            FX_LIMITS.height.max,
            Math.max(FX_LIMITS.height.min, layer.height ?? 1),
          ),
          opacity: Math.min(
            FX_LIMITS.opacity.max,
            Math.max(FX_LIMITS.opacity.min, layer.opacity ?? FX_BAND_OPACITY),
          ),
          progress: clamp01(progress),
          dir: layer.dir,
        };
        break;
      }
      case 'kenburns': {
        /* زومِ آرامِ سینمایی: در کلِ مدتِ نمایش، بی‌صدا بزرگ می‌شود */
        const total = Math.max(span, end > 0 ? end : span);
        const progress = clamp01(local / total);
        pose.scale *= 1 + amount * 0.14 * progress;
        break;
      }
      default:
        break;
    }
  }
  return pose;
}

/** افکت‌های یک قسمت را به‌صورتِ آماده برای رندرر می‌دهد */
export function fxPoseFor(
  scene: { fx?: Record<string, FxLayer[]> | null },
  target: string,
  local: number,
  end = 0,
): FxPose {
  const layers = fxLayersFor(scene, target);
  if (!layers.length) return NEUTRAL_FX;
  return composeFx(layers, local, end);
}

/** خلاصهٔ کوتاهِ یک پشته برای پنل */
export function fxSummary(layers: readonly FxLayer[]): string {
  if (!layers.length) return 'بدونِ افکت';
  return layers
    .map((layer) => `${FX_KIND_LABELS[layer.kind]} ${layer.mode === 'in' ? 'ورود' : 'خروج'}`)
    .join(' ← ');
}
