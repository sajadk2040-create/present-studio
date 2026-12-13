/**
 * «زومِ روزنامه» چندتوقفی (۲٫۰٫۵۶).
 *
 * خواستهٔ کاربر: «زوم این و اوت مثل روزنامه که به ترتیب اجزا را نشان دهد؛ زوم
 * سپس حرکت به یک جهت و بعد زوم اوت؛ چند مدل زوم؛ سازوکاری برای زوم‌های متنوع».
 *
 * مدل: یک فهرستِ «توقف» (stop). دوربین از یک توقف به توقفِ بعدی **حرکت**
 * می‌کند (همان حرکت به یک جهت)، روی هر توقف کمی می‌ماند و آخرِ کار زوم اوت
 * می‌کند تا صحنه به حالتِ عادی برگردد:
 *
 *   شروع ─► ورود(زوم روی توقف ۱) ─► ماندن ─► حرکت به توقف ۲ ─► … ─► خروج(زوم اوت)
 *
 * با دو توقف و همان میزانِ زوم دقیقاً می‌شود «زوم، حرکت به یک جهت، زوم اوت» و با
 * سه‌چهار توقف می‌شود «به ترتیب اجزا را نشان بده». محاسبهٔ حرکت این‌جاست (نه در
 * رندرر) تا هم رندرر نازک بماند و هم بدونِ بومِ واقعی تست شود.
 */
import type { PunchSettings } from './punch';

export type ZoomShape = 'ellipse' | 'rect' | 'circle';

export interface ZoomStop {
  /** مرکزِ توقف در صحنه (۰ تا ۱) */
  x: number;
  y: number;
  /** بزرگ‌نمایی در همین توقف؛ ۱ = بدونِ زوم */
  zoom: number;
  /** چقدر روی این توقف بماند (ثانیه) */
  hold: number;
  /** چرخشِ محتوا در همین توقف (درجه) — زاویهٔ «دوربین/صحنه» */
  rotate: number;
}

export type ZoomEase = 'inout' | 'linear' | 'out' | 'in';

/** نقطه‌ای که زوم اوت به آن برمی‌گردد (۲٫۰٫۵۹) — «این زوم اوت به کدام نقطه برگردد» */
export interface ZoomExit {
  x: number;
  y: number;
  /** زومِ پایانی؛ ۱ = نمای کاملِ صحنه */
  zoom: number;
}

export interface ZoomFlow {
  stops: ZoomStop[];
  /** از کدام ثانیهٔ صحنه شروع شود */
  start: number;
  /** طولِ ورود (ثانیه) */
  enter: number;
  /** طولِ حرکت بین دو توقف (ثانیه) */
  pan: number;
  /** طولِ خروج/زوم اوت (ثانیه) */
  leave: number;
  /** شکلِ ناحیهٔ تیز: بیضیِ نرم، مستطیلِ دقیق یا دایره (بند ۸: «دقیقاً مستطیل/دایره») */
  shape: ZoomShape;
  /** اندازهٔ ناحیهٔ تیز نسبت به صحنه (۰٫۱ تا ۱) — «محدودهٔ فوکسِ دقیق» */
  focus: { w: number; h: number };
  /** شدتِ بلورِ بیرونِ ناحیه (۰ تا ۱) */
  blur: number;
  /** کادرِ ناحیهٔ فوکس روی تصویر کشیده شود؟ (بند ۸: «دقیقاً مشخص شود») */
  frame: boolean;
  /** شدتِ پردهٔ محوِ بیرونِ ناحیه (۰ تا ۱) — جایگزین اگر بلور نباشد */
  veil: number;
  /** نقطهٔ بازگشتِ زوم اوت (۲٫۰٫۵۹) */
  exit: ZoomExit;
  /** منحنیِ حرکت؛ پیش‌فرض نرمِ ease-in-out */
  ease: ZoomEase;
  /**
   * هایلایتِ زمان‌بندی‌شده در دلِ حرکتِ دوربین (بندِ ۵ کاربر): عبارت در ثانیهٔ
   * `at` (نسبت به شروعِ زوم) ظاهر می‌شود و `duration` ثانیه روشن می‌ماند —
   * دقیقاً همان «دوربین حرکت می‌کند و بخشی از متن هایلایت می‌شود».
   */
  highlight?: { phrase: string; at: number; duration: number } | null;
}

export const ZOOM_ZOOM_MIN = 1.1;
export const ZOOM_ZOOM_MAX = 2.8;
export const ZOOM_STOPS_MAX = 4;
export const ZOOM_TIME_MAX = 30;

export const DEFAULT_ZOOM_STOP: ZoomStop = { x: 0.5, y: 0.42, zoom: 1.6, hold: 1.6, rotate: 0 };

export const DEFAULT_ZOOM_FLOW: ZoomFlow = {
  stops: [{ ...DEFAULT_ZOOM_STOP }],
  start: 0.6,
  enter: 0.7,
  pan: 1.1,
  leave: 0.7,
  shape: 'ellipse',
  focus: { w: 0.68, h: 0.84 },
  frame: false,
  blur: 0.5,
  veil: 0.35,
  exit: { x: 0.5, y: 0.5, zoom: 1 },
  ease: 'inout',
  highlight: null,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const num = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return clamp(parsed, min, max);
};

/** یک توقفِ معتبر با مقادیرِ پیش‌فرض */
export function normalizeStop(value?: Partial<ZoomStop> | null): ZoomStop {
  return {
    x: num(value?.x, DEFAULT_ZOOM_STOP.x, 0, 1),
    y: num(value?.y, DEFAULT_ZOOM_STOP.y, 0, 1),
    zoom: num(value?.zoom, DEFAULT_ZOOM_STOP.zoom, ZOOM_ZOOM_MIN, ZOOM_ZOOM_MAX),
    hold: num(value?.hold, DEFAULT_ZOOM_STOP.hold, 0, ZOOM_TIME_MAX),
    rotate: num(value?.rotate, 0, -12, 12),
  };
}

/** چیدمانِ چندتوقفی؛ `null` یعنی روی این صحنه زومی نیست */
export function normalizeZoomFlow(value?: Partial<ZoomFlow> | null): ZoomFlow | null {
  if (!value) return null;
  const stops = Array.isArray(value.stops)
    ? value.stops.slice(0, ZOOM_STOPS_MAX).map((stop) => normalizeStop(stop))
    : [];
  if (!stops.length) return null;
  return {
    stops,
    start: num(value.start, DEFAULT_ZOOM_FLOW.start, 0, ZOOM_TIME_MAX),
    enter: num(value.enter, DEFAULT_ZOOM_FLOW.enter, 0.1, 6),
    pan: num(value.pan, DEFAULT_ZOOM_FLOW.pan, 0.1, 8),
    leave: num(value.leave, DEFAULT_ZOOM_FLOW.leave, 0.1, 6),
    shape:
      value.shape === 'rect' ? 'rect' : value.shape === 'circle' ? 'circle' : 'ellipse',
    focus: {
      w: num(value.focus?.w, DEFAULT_ZOOM_FLOW.focus.w, 0.1, 1),
      h: num(value.focus?.h, DEFAULT_ZOOM_FLOW.focus.h, 0.1, 1),
    },
    frame: value.frame === true,
    blur: num(value.blur, DEFAULT_ZOOM_FLOW.blur, 0, 1),
    veil: num(value.veil, DEFAULT_ZOOM_FLOW.veil, 0, 1),
    exit: {
      x: num(value.exit?.x, DEFAULT_ZOOM_FLOW.exit.x, 0, 1),
      y: num(value.exit?.y, DEFAULT_ZOOM_FLOW.exit.y, 0, 1),
      zoom: num(value.exit?.zoom, DEFAULT_ZOOM_FLOW.exit.zoom, 1, ZOOM_ZOOM_MAX),
    },
    ease:
      value.ease === 'linear' || value.ease === 'out' || value.ease === 'in'
        ? value.ease
        : 'inout',
    highlight: (() => {
      const phrase = (value.highlight?.phrase ?? '').trim();
      if (!phrase) return null;
      return {
        phrase,
        at: num(value.highlight?.at, 0.6, 0, ZOOM_TIME_MAX),
        duration: num(value.highlight?.duration, 1.4, 0.2, ZOOM_TIME_MAX),
      };
    })(),
  };
}

/**
 * سازگاری با نسخهٔ قبل (۲٫۰٫۵۴/۵۵): زومِ تک‌توقفیِ `punch` به یک چیدمانِ
 * یک‌توقفی تبدیل می‌شود تا پروژه‌های قبلی همان‌طور که بودند دیده شوند.
 */
export function zoomFlowFromPunch(punch: PunchSettings): ZoomFlow {
  return {
    stops: [{ x: punch.x, y: punch.y, zoom: punch.zoom, hold: punch.hold, rotate: 0 }],
    start: punch.start,
    enter: punch.enter,
    pan: 1,
    leave: punch.leave,
    shape: 'ellipse',
    focus: { ...DEFAULT_ZOOM_FLOW.focus },
    frame: false,
    blur: punch.blur ?? 0,
    veil: punch.veil,
    exit: { x: punch.x, y: punch.y, zoom: 1 },
    ease: 'inout',
    highlight: null,
  };
}

export interface ZoomState {
  /** ۰ = بی‌زوم، ۱ = کامل روی یک توقف */
  amount: number;
  scale: number;
  x: number;
  y: number;
  /** زاویهٔ محتوا (درجه) */
  rotate: number;
  veil: number;
  phase: 'off' | 'in' | 'hold' | 'pan' | 'out';
  /** شمارهٔ توقفی که دوربین به آن رسیده (۰-پایه) */
  index: number;
}

const smooth = (value: number) => {
  const k = clamp(value, 0, 1);
  return k * k * (3 - 2 * k);
};

/**
 * منحنیِ حرکتِ دوربین (۲٫۰٫۵۹): خواستهٔ کاربر «این زوم این و اوت و حرکت به
 * صورتِ ease in out باشد و این تنظیم هم قابلِ تنظیم باشد».
 */
export const ZOOM_EASE_LABEL: Record<ZoomEase, string> = {
  inout: 'نرم (Ease In Out)',
  linear: 'خطی',
  out: 'تند شروع، نرم پایان',
  in: 'نرم شروع، تند پایان',
};

function eased(t: number, ease: ZoomEase): number {
  const k = clamp(t, 0, 1);
  if (ease === 'linear') return k;
  if (ease === 'out') return 1 - (1 - k) * (1 - k);
  if (ease === 'in') return k * k;
  return k * k * (3 - 2 * k);
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/**
 * طولِ کلِ چیدمان: ورود + همهٔ توقف‌ها + حرکت بین‌شان + خروج.
 * (زمان‌بندی در پنل هم همین را نشان می‌دهد.)
 */
export function zoomFlowSpan(flow: ZoomFlow): number {
  const holds = flow.stops.reduce((sum, stop) => sum + Math.max(0, stop.hold), 0);
  return flow.enter + holds + Math.max(0, flow.stops.length - 1) * flow.pan + flow.leave;
}

export function zoomFlowWindow(flow: ZoomFlow): { start: number; end: number } {
  return { start: flow.start, end: flow.start + zoomFlowSpan(flow) };
}

/**
 * حالتِ دوربین در یک ثانیهٔ صحنه.
 *
 * • «بی‌زوم» بیرونِ پنجره (حتی یک پیکسل هم تغییر نمی‌کند).
 * • `in` از حالتِ عادی تا توقفِ اول.
 * • `hold` ماندن روی همان توقف.
 * • `pan` حرکت به توقفِ بعد: مرکز، بزرگ‌نمایی و چرخش همه با هم نرم عوض می‌شوند.
 * • `out` زوم اوت تا حالتِ عادی.
 */
export function zoomFlowAt(flow: ZoomFlow | null | undefined, local: number): ZoomState {
  const first = flow?.stops[0];
  const off: ZoomState = {
    amount: 0,
    scale: 1,
    x: first?.x ?? 0.5,
    y: first?.y ?? 0.5,
    rotate: 0,
    veil: 0,
    phase: 'off',
    index: 0,
  };
  if (!flow || !first) return off;
  const window = zoomFlowWindow(flow);
  if (local <= window.start || local >= window.end) return off;

  let cursor = flow.start;
  // ورود
  if (local < cursor + flow.enter) {
    const t = eased((local - cursor) / Math.max(0.01, flow.enter), flow.ease);
    return {
      amount: t,
      scale: lerp(1, first.zoom, t),
      x: first.x,
      y: first.y,
      rotate: lerp(0, first.rotate, t),
      veil: flow.veil * t,
      phase: 'in',
      index: 0,
    };
  }
  cursor += flow.enter;
  // توقف‌ها و حرکت بین‌شان
  for (let index = 0; index < flow.stops.length; index += 1) {
    const stop = flow.stops[index];
    const hold = Math.max(0, stop.hold);
    if (local < cursor + hold) {
      return {
        amount: 1,
        scale: stop.zoom,
        x: stop.x,
        y: stop.y,
        rotate: stop.rotate,
        veil: flow.veil,
        phase: 'hold',
        index,
      };
    }
    cursor += hold;
    if (index >= flow.stops.length - 1) break;
    // حرکت به توقفِ بعد (مرکز، بزرگ‌نمایی و چرخش با هم)
    if (local < cursor + flow.pan) {
      const next = flow.stops[index + 1];
      const t = eased((local - cursor) / Math.max(0.01, flow.pan), flow.ease);
      return {
        amount: 1,
        scale: lerp(stop.zoom, next.zoom, t),
        x: lerp(stop.x, next.x, t),
        y: lerp(stop.y, next.y, t),
        rotate: lerp(stop.rotate, next.rotate, t),
        veil: flow.veil,
        phase: 'pan',
        index,
      };
    }
    cursor += flow.pan;
  }
  // خروج/زوم اوت از آخرین توقف تا نقطهٔ بازگشت (۲٫۰٫۵۹)
  const last = flow.stops[flow.stops.length - 1];
  const exit = flow.exit ?? { x: last.x, y: last.y, zoom: 1 };
  const t = eased((local - cursor) / Math.max(0.01, flow.leave), flow.ease);
  return {
    amount: 1 - t,
    scale: lerp(last.zoom, exit.zoom, t),
    x: lerp(last.x, exit.x, t),
    y: lerp(last.y, exit.y, t),
    rotate: lerp(last.rotate, 0, t),
    veil: flow.veil * (1 - t),
    phase: 'out',
    index: flow.stops.length - 1,
  };
}

/** چند «مدلِ زوم» آماده که کاربر با یک کلیک می‌گیرد */
export interface ZoomPreset {
  id: string;
  label: string;
  note: string;
  /**
   * توقف‌های آماده؛ `duration` برای چیدنِ زمان‌ها و `itemCount` برای مدلِ
   * «به ترتیبِ اجزا» (بند ۱ کاربر: زوم مثل روزنامه که جزءبه‌جزء نشان بدهد).
   */
  build: (duration: number, itemCount?: number) => ZoomFlow;
}

const fit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const ZOOM_PRESETS: ZoomPreset[] = [
  {
    id: 'items',
    label: 'به ترتیبِ اجزا',
    note: 'روی هر موردِ صحنه یکی‌یکی زوم می‌کند (مثل خواندنِ روزنامه)',
    build: (duration, itemCount = 3) => {
      // موارد از بالا به پایین چیده می‌شوند؛ دوربین همان ریتم را دنبال می‌کند.
      const count = Math.min(ZOOM_STOPS_MAX, Math.max(2, itemCount || 3));
      const top = 0.28;
      const bottom = 0.72;
      const step = count > 1 ? (bottom - top) / (count - 1) : 0;
      return {
        ...DEFAULT_ZOOM_FLOW,
        stops: Array.from({ length: count }, (_, index) => ({
          x: 0.5,
          y: top + step * index,
          zoom: 1.6,
          hold: 1.3,
          rotate: 0,
        })),
        start: fit(duration * 0.1, 0.3, 3),
        enter: 0.6,
        pan: 0.95,
        leave: 0.7,
      };
    },
  },
  {
    id: 'journal',
    label: 'روزنامه‌ای',
    note: 'زوم، حرکت به یک جهت، زوم اوت',
    build: (duration) => ({
      ...DEFAULT_ZOOM_FLOW,
      stops: [
        { x: 0.34, y: 0.42, zoom: 1.55, hold: 1.4, rotate: 0 },
        { x: 0.66, y: 0.42, zoom: 1.55, hold: 1.4, rotate: 0 },
      ],
      start: fit(duration * 0.12, 0.3, 4),
      enter: 0.7,
      pan: 1.1,
      leave: 0.8,
    }),
  },
  {
    id: 'tour',
    label: 'سه توقف',
    note: 'به ترتیب سه جزء را نشان می‌دهد',
    build: (duration) => ({
      ...DEFAULT_ZOOM_FLOW,
      stops: [
        { x: 0.72, y: 0.34, zoom: 1.5, hold: 1.2, rotate: 0 },
        { x: 0.5, y: 0.5, zoom: 1.65, hold: 1.2, rotate: 0 },
        { x: 0.3, y: 0.62, zoom: 1.5, hold: 1.2, rotate: 0 },
      ],
      start: fit(duration * 0.1, 0.3, 3),
      enter: 0.65,
      pan: 1.15,
      leave: 0.8,
    }),
  },
  {
    id: 'punch',
    label: 'پانچِ سریع',
    note: 'زومِ ناگهانی روی یک نقطه',
    build: (duration) => ({
      ...DEFAULT_ZOOM_FLOW,
      stops: [{ x: 0.5, y: 0.44, zoom: 1.95, hold: 1.2, rotate: 0 }],
      start: fit(duration * 0.2, 0.3, 3),
      enter: 0.32,
      pan: 0.9,
      leave: 0.42,
    }),
  },
  {
    id: 'pan-h',
    label: 'حرکتِ افقی',
    note: 'زومِ ثابت و سفرِ افقی روی صحنه',
    build: () => ({
      ...DEFAULT_ZOOM_FLOW,
      stops: [
        { x: 0.24, y: 0.45, zoom: 1.7, hold: 1.6, rotate: 0 },
        { x: 0.76, y: 0.45, zoom: 1.7, hold: 1.6, rotate: 0 },
      ],
      enter: 0.6,
      pan: 1.6,
      leave: 0.7,
    }),
  },
  {
    id: 'pan-v',
    label: 'حرکتِ عمودی',
    note: 'از بالا به پایین با زوم',
    build: () => ({
      ...DEFAULT_ZOOM_FLOW,
      stops: [
        { x: 0.5, y: 0.24, zoom: 1.6, hold: 1.3, rotate: 0 },
        { x: 0.5, y: 0.7, zoom: 1.85, hold: 1.3, rotate: 0 },
      ],
      enter: 0.6,
      pan: 1.4,
      leave: 0.7,
    }),
  },
  {
    id: 'tilt',
    label: 'کج و نزدیک',
    note: 'زوم با چرخشِ ملایمِ دوربین',
    build: () => ({
      ...DEFAULT_ZOOM_FLOW,
      stops: [{ x: 0.56, y: 0.46, zoom: 1.7, hold: 2, rotate: -4 }],
      enter: 0.9,
      pan: 1,
      leave: 1,
    }),
  },
];

export function zoomPresetById(id: string): ZoomPreset | null {
  return ZOOM_PRESETS.find((preset) => preset.id === id) ?? null;
}

/** برچسبِ کوتاهِ فاز برای نمایش در پنل */
export const ZOOM_PHASE_LABEL: Record<ZoomState['phase'], string> = {
  off: 'بی‌زوم',
  in: 'ورود',
  hold: 'ماندن روی توقف',
  pan: 'حرکت به توقفِ بعد',
  out: 'زوم اوت',
};

/* ------------------------------------------------------------------ *
 * نوارِ دوربین: ردیف‌های پشتِ‌سرِهمِ همان چیدمان (بندِ ۴ کاربر)
 * ------------------------------------------------------------------ */

export interface ZoomRow {
  id: string;
  /** 'in' = زوم این، 'hold' = ماندن روی توقف، 'pan' = حرکت، 'out' = زوم اوت */
  kind: 'in' | 'hold' | 'pan' | 'out';
  label: string;
  /** ثانیه */
  duration: number;
  /** شمارهٔ توقفِ متناظر (برای ویرایش/جابه‌جایی) */
  stop: number;
  /** مکانِ ردیف روی نوار (ثانیه، از شروعِ زوم) */
  at: number;
}

/**
 * فازهای چیدمان به‌ترتیبِ اجرا، برای نمایش به‌صورتِ نوارهای زیرِ هم در پنل.
 * طولِ کلِ نوار = `zoomFlowSpan`.
 */
export function zoomFlowRows(flow: ZoomFlow): ZoomRow[] {
  const rows: ZoomRow[] = [];
  let cursor = 0;
  rows.push({ id: 'in', kind: 'in', label: 'زوم این', duration: flow.enter, stop: 0, at: cursor });
  cursor += flow.enter;
  flow.stops.forEach((stop, index) => {
    rows.push({
      id: `hold-${index}`,
      kind: 'hold',
      label: `ماندن روی توقف ${index + 1}`,
      duration: Math.max(0, stop.hold),
      stop: index,
      at: cursor,
    });
    cursor += Math.max(0, stop.hold);
    if (index < flow.stops.length - 1) {
      rows.push({
        id: `pan-${index}`,
        kind: 'pan',
        label: `حرکت به توقف ${index + 2}`,
        duration: flow.pan,
        stop: index,
        at: cursor,
      });
      cursor += flow.pan;
    }
  });
  rows.push({
    id: 'out',
    kind: 'out',
    label: 'زوم اوت',
    duration: flow.leave,
    stop: flow.stops.length - 1,
    at: cursor,
  });
  return rows;
}

/**
 * وضعیتِ هایلایتِ زمان‌بندی‌شده در ثانیهٔ محلیِ صحنه (بندِ ۵ کاربر).
 * `null` = همین الان هایلایتی از این چیدمان نیست؛ در آن حالت متنِ خودِ صحنه
 * (sweepِ هم‌گام با نریشن) مثلِ قبل کار می‌کند.
 */
export function zoomHighlightAt(
  flow: ZoomFlow | null | undefined,
  local: number,
): { phrase: string; progress: number } | null {
  const cue = flow?.highlight;
  if (!flow || !cue) return null;
  const from = flow.start + cue.at;
  const to = from + Math.max(0.2, cue.duration);
  if (local < from) return null;
  if (local >= to) {
    // بعد از پنجره، تا پایانِ خودِ زوم روشن می‌ماند و بعد آزاد می‌شود
    return local <= zoomFlowWindow(flow).end ? { phrase: cue.phrase, progress: 1 } : null;
  }
  return { phrase: cue.phrase, progress: eased((local - from) / Math.max(0.2, cue.duration), flow.ease) };
}
