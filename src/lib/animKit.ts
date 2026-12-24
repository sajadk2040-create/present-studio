/**
 * «کیتِ حرکت» — سازوکارِ یکسانِ ورود/بازشدن/بسته‌شدن/خروج برای هر آیتمِ صحنه
 * (۲٫۷٫۰).
 *
 * خواستهٔ کاربر: «هدفم ساختنِ چند قالب نیست؛ ساختِ یک toolkit است… کارت با حالتِ
 * بسته وارد شود، کشویی باز شود، بعد کشویی بسته شود و با انیمیشن خارج شود؛ ترتیبِ
 * نمایش هم قابلِ تعیین باشد».
 *
 * پیش از این، «ورود/خروجِ هر آیتم» و «باز/بسته‌شدنِ کشویی» دو جای جدا بودند:
 * اولی برای همهٔ صحنه‌ها (`itemAnim`/`itemExit`) و دومی فقط برای کارت‌های شاخص
 * (`StatItem.choreo`). این ماژول دومی را **به همهٔ آیتم‌ها** می‌آورد و جهتِ حرکت
 * را هم اضافه می‌کند.
 *
 * مدلِ زمانی (همه نسبت به شروعِ خودِ آیتم و پایانِ نمایشش):
 *
 *   from ──► [ enter: delay + duration ]
 *         ──► [ open: delay + duration ]      (اگر تعریف شده باشد)
 *         ──►  باز می‌ماند
 *         ──► [ close: duration + delay ]     (پیش از پایان)
 *   end   ──► [ exit: duration ]              (اگر تعریف شده باشد)
 *
 * خروجی همان چهار عددی است که رندرر می‌فهمد: `alpha`، `dx`، `dy`، `scale` و
 * `squash`. یعنی این کیت روی هر جایی که «افکتِ آیتم» اجرا می‌شود می‌نشیند،
 * بدونِ تغییرِ ساختارِ رسمِ صحنه‌ها.
 */
import type {
  TitleHighlight,
  ItemKit,
  KitDir,
  KitEnterFx,
  KitEnterStep,
  KitExitFx,
  KitExitStep,
  KitRevealMode,
  KitRevealStep,
} from '../types';

export const KIT_ENTER_FX: readonly KitEnterFx[] = ['fade', 'slide', 'rise', 'pop', 'zoom', 'flip'];
export const KIT_EXIT_FX: readonly KitExitFx[] = ['fade', 'slide', 'shrink', 'drop'];
export const KIT_DIRS: readonly KitDir[] = ['start', 'end', 'up', 'down', 'center'];
export const KIT_REVEAL_MODES: readonly KitRevealMode[] = ['off', 'unfold', 'grow'];

export const KIT_ENTER_LABELS: Record<KitEnterFx, string> = {
  fade: 'محو',
  slide: 'از پهلو',
  rise: 'از پایین/بالا',
  pop: 'پاپ (کوچک، بعد جا)',
  zoom: 'بزرگ‌شدن',
  flip: 'بازشدن مثلِ کارت',
};

export const KIT_EXIT_LABELS: Record<KitExitFx, string> = {
  fade: 'محو',
  slide: 'رفتن به پهلو',
  shrink: 'کوچک‌شدن',
  drop: 'افتادن به پایین',
};

export const KIT_DIR_LABELS: Record<KitDir, string> = {
  start: 'از شروعِ سطر',
  end: 'از پایانِ سطر',
  up: 'از بالا',
  down: 'از پایین',
  center: 'از وسط',
};

export const KIT_REVEAL_LABELS: Record<KitRevealMode, string> = {
  off: 'بدونِ بازشدن',
  unfold: 'کشوییِ عمودی',
  grow: 'بزرگ‌شدن از مرکز',
};

export const KIT_LIMITS = {
  duration: { min: 0.15, max: 2, step: 0.05 },
  delay: { min: 0, max: 2, step: 0.05 },
} as const;

export const DEFAULT_KIT_ENTER: KitEnterStep = { fx: 'rise', dir: 'down', duration: 0.5, delay: 0 };
export const DEFAULT_KIT_OPEN: KitRevealStep = { mode: 'unfold', duration: 0.55, delay: 0.1 };
export const DEFAULT_KIT_CLOSE: KitRevealStep = { mode: 'unfold', duration: 0.5, delay: 0.35 };
export const DEFAULT_KIT_EXIT: KitExitStep = { fx: 'slide', dir: 'end', duration: 0.45, delay: 0 };

const num = (value: unknown, min: number, max: number, fallback: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** نرم‌سازیِ ease-out مکعبی — همان حسی که بقیهٔ برنامه دارد */
const ease = (value: number): number => 1 - Math.pow(1 - clamp01(value), 3);

export function isKitEnterFx(value: unknown): value is KitEnterFx {
  return KIT_ENTER_FX.includes(value as KitEnterFx);
}
export function isKitExitFx(value: unknown): value is KitExitFx {
  return KIT_EXIT_FX.includes(value as KitExitFx);
}
export function isKitDir(value: unknown): value is KitDir {
  return KIT_DIRS.includes(value as KitDir);
}
export function isKitRevealMode(value: unknown): value is KitRevealMode {
  return KIT_REVEAL_MODES.includes(value as KitRevealMode);
}

function normalizeEnter(raw: unknown): KitEnterStep | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<KitEnterStep>;
  if (!isKitEnterFx(input.fx)) return null;
  return {
    fx: input.fx,
    dir: isKitDir(input.dir) ? input.dir : DEFAULT_KIT_ENTER.dir,
    duration: num(input.duration, KIT_LIMITS.duration.min, KIT_LIMITS.duration.max, DEFAULT_KIT_ENTER.duration),
    delay: num(input.delay, KIT_LIMITS.delay.min, KIT_LIMITS.delay.max, 0),
  };
}

function normalizeExit(raw: unknown): KitExitStep | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<KitExitStep>;
  if (!isKitExitFx(input.fx)) return null;
  return {
    fx: input.fx,
    dir: isKitDir(input.dir) ? input.dir : DEFAULT_KIT_EXIT.dir,
    duration: num(input.duration, KIT_LIMITS.duration.min, KIT_LIMITS.duration.max, DEFAULT_KIT_EXIT.duration),
    delay: num(input.delay, KIT_LIMITS.delay.min, KIT_LIMITS.delay.max, 0),
  };
}

function normalizeReveal(raw: unknown): KitRevealStep | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<KitRevealStep>;
  const mode = isKitRevealMode(input.mode) ? input.mode : 'unfold';
  if (mode === 'off') return null;
  return {
    mode,
    duration: num(input.duration, KIT_LIMITS.duration.min, KIT_LIMITS.duration.max, DEFAULT_KIT_OPEN.duration),
    delay: num(input.delay, KIT_LIMITS.delay.min, KIT_LIMITS.delay.max, 0),
  };
}

/** یک کیتِ خام را سالم می‌کند؛ اگر هیچ مرحله‌ای نداشت `null` */
export function normalizeItemKitEntry(raw: unknown): ItemKit | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<ItemKit>;
  const kit: ItemKit = {
    enter: normalizeEnter(input.enter),
    open: normalizeReveal(input.open),
    close: normalizeReveal(input.close),
    exit: normalizeExit(input.exit),
  };
  return kit.enter || kit.open || kit.close || kit.exit ? kit : null;
}

/** آرایهٔ کیت‌ها را سالم می‌کند (فایلِ دستی/قدیمی نمی‌شکند) */
export function normalizeItemKit(input: unknown): (ItemKit | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = input.map((entry) => normalizeItemKitEntry(entry));
  return out.some((entry) => entry !== null) ? out : null;
}

export function itemKitAt(scene: { itemKit?: (ItemKit | null)[] | null }, index: number): ItemKit | null {
  return scene.itemKit?.[index] ?? null;
}

/** ثبت/پاک‌کردنِ کیتِ یک آیتم (آرایه هم‌اندازه‌ی آیتم‌ها می‌ماند) */
export function withItemKit<T extends { itemKit?: (ItemKit | null)[] | null }>(
  scene: T,
  index: number,
  kit: ItemKit | null,
  count: number,
): T {
  const size = Math.max(index + 1, count, 1);
  const list: (ItemKit | null)[] = Array.from({ length: size }, (_, cursor) => scene.itemKit?.[cursor] ?? null);
  list[index] = kit && (kit.enter || kit.open || kit.close || kit.exit) ? kit : null;
  return { ...scene, itemKit: list.some((entry) => entry !== null) ? list : null };
}

export interface KitPose {
  alpha: number;
  dx: number;
  dy: number;
  scale: number;
  squash: number;
  /** ۰ = کاملاً بسته، ۱ = کاملاً باز */
  reveal: number;
  /** آیا کیت در این لحظه چیزی را عوض می‌کند؟ */
  active: boolean;
}

const NEUTRAL: KitPose = { alpha: 1, dx: 0, dy: 0, scale: 1, squash: 1, reveal: 1, active: false };

/** جابه‌جاییِ افقی/عمودی بر اساسِ جهت */
function dirOffset(dir: KitDir, amount: number): { dx: number; dy: number } {
  switch (dir) {
    case 'start':
      return { dx: amount, dy: 0 };
    case 'end':
      return { dx: -amount, dy: 0 };
    case 'up':
      return { dx: 0, dy: -amount };
    case 'center':
      return { dx: 0, dy: 0 };
    case 'down':
    default:
      return { dx: 0, dy: amount };
  }
}

/**
 * حالتِ یک آیتم در لحظهٔ `local` از صحنه.
 *
 * @param from  ثانیهٔ شروعِ همین آیتم
 * @param end   ثانیهٔ پایانِ نمایشِ همین آیتم (شروع + مدتِ نمایش)
 */
export function kitPoseAt(
  kit: ItemKit | null | undefined,
  local: number,
  from: number,
  end: number,
): KitPose {
  if (!kit) return NEUTRAL;
  const elapsed = local - from;
  let alpha = 1;
  let dx = 0;
  let dy = 0;
  let scale = 1;
  let squash = 1;
  let active = false;

  const enterDur = kit.enter ? kit.enter.duration : 0;

  /* ---------- ۱) ورود ---------- */
  if (kit.enter) {
    active = true;
    const p = ease((elapsed - kit.enter.delay) / Math.max(0.05, kit.enter.duration));
    const fade = clamp01(p);
    switch (kit.enter.fx) {
      case 'fade':
        alpha *= fade;
        break;
      case 'slide': {
        const move = dirOffset(kit.enter.dir, (1 - p) * 260);
        dx += move.dx;
        dy += move.dy;
        alpha *= fade;
        break;
      }
      case 'rise': {
        const move = dirOffset(kit.enter.dir, (1 - p) * 46);
        dx += move.dx;
        dy += move.dy;
        alpha *= fade;
        break;
      }
      case 'pop':
        scale *= 0.78 + 0.22 * p;
        alpha *= fade;
        break;
      case 'zoom':
        scale *= 0.9 + 0.1 * p;
        alpha *= fade;
        break;
      case 'flip':
        squash *= 0.06 + 0.94 * p;
        alpha *= Math.min(1, 0.35 + 0.65 * fade);
        break;
      default:
        alpha *= fade;
    }
  }

  /* ---------- ۲) بازشدن ---------- */
  let reveal = 1;
  if (kit.open) {
    active = true;
    const openStart = kit.enter ? kit.enter.delay + enterDur : 0;
    const p = ease((elapsed - openStart - kit.open.delay) / Math.max(0.05, kit.open.duration));
    reveal = Math.min(reveal, clamp01(p));
  }

  /* ---------- ۳) بسته‌شدن (پیش از پایانِ نمایش) ---------- */
  if (kit.close) {
    active = true;
    const closeEnd = Math.max(from + 0.2, end - kit.close.delay);
    const closeStart = closeEnd - Math.max(0.05, kit.close.duration);
    const p = ease((local - closeStart) / Math.max(0.05, kit.close.duration));
    reveal = Math.min(reveal, 1 - clamp01(p));
  }

  if (kit.open || kit.close) {
    const mode = kit.close?.mode ?? kit.open?.mode ?? 'unfold';
    if (mode === 'grow') {
      scale *= 0.12 + 0.88 * reveal;
    } else {
      squash *= 0.04 + 0.96 * reveal;
    }
    /* در حالتِ بسته، کارت مثلِ یک نوارِ باریک دیده می‌شود، نه نامرئی */
    alpha *= 0.5 + 0.5 * reveal;
  }

  /* ---------- ۴) خروج ---------- */
  if (kit.exit) {
    active = true;
    /* خروج باید پیش از پایانِ نمایش تمام شود، نه بعد از آن */
    const exitStart = Math.max(from, end - kit.exit.delay - kit.exit.duration);
    const p = ease((local - exitStart) / Math.max(0.05, kit.exit.duration));
    const out = clamp01(p);
    switch (kit.exit.fx) {
      case 'fade':
        alpha *= 1 - out;
        break;
      case 'slide': {
        const move = dirOffset(kit.exit.dir, out * 260);
        dx += move.dx;
        dy += move.dy;
        alpha *= 1 - 0.35 * out;
        break;
      }
      case 'shrink':
        scale *= 1 - 0.6 * out;
        alpha *= 1 - out;
        break;
      case 'drop':
        dy += out * 120;
        alpha *= 1 - out;
        break;
      default:
        alpha *= 1 - out;
    }
  }

  return {
    alpha: Math.max(0, Math.min(1, alpha)),
    dx,
    dy,
    scale: Math.max(0.02, scale),
    squash: Math.max(0.02, squash),
    reveal: clamp01(reveal),
    active,
  };
}

/** خلاصهٔ یک‌خطی برای نمایش در پنل و تولتیپ */
export function kitSummary(kit: ItemKit | null | undefined): string {
  if (!kit) return 'بدونِ کیت (رفتارِ پیش‌فرض)';
  const parts: string[] = [];
  if (kit.enter) parts.push(`ورود: ${KIT_ENTER_LABELS[kit.enter.fx]}`);
  if (kit.open) parts.push(`باز: ${KIT_REVEAL_LABELS[kit.open.mode]}`);
  if (kit.close) parts.push(`بسته: ${KIT_REVEAL_LABELS[kit.close.mode]}`);
  if (kit.exit) parts.push(`خروج: ${KIT_EXIT_LABELS[kit.exit.fx]}`);
  return parts.join(' · ');
}

/* ------------------------------------------------------------------ */
/* هایلایتِ عنوانِ کارت (۲٫۷٫۰)                                        */
/* ------------------------------------------------------------------ */

export const DEFAULT_TITLE_HIGHLIGHT: TitleHighlight = {
  color: '',
  radius: 14,
  thickness: 1,
  dir: 'end',
  delay: 0.35,
  duration: 0.7,
};

export const HIGHLIGHT_LIMITS = {
  radius: { min: 6, max: 30, step: 1 },
  thickness: { min: 0.6, max: 1.6, step: 0.05 },
  delay: { min: 0, max: 2, step: 0.05 },
  duration: { min: 0.2, max: 2, step: 0.05 },
} as const;

export const HIGHLIGHT_DIR_LABELS: Record<TitleHighlight['dir'], string> = {
  end: 'از انتهای سطر',
  start: 'از ابتدای سطر',
  center: 'از وسط به دو طرف',
};

/** پیشرفتِ کشیده‌شدنِ نوار در لحظهٔ `elapsed` از ورودِ کارت */
export function titleHighlightProgress(highlight: TitleHighlight | null | undefined, elapsed: number): number {
  if (!highlight) return 0;
  const start = Math.max(0, highlight.delay);
  const span = Math.max(0.2, highlight.duration);
  const raw = (elapsed - start) / span;
  return raw <= 0 ? 0 : raw >= 1 ? 1 : raw * raw * (3 - 2 * raw);
}

/** مستطیلِ نوارِ هایلایت بر اساسِ جهت (۰، ۰ = گوشهٔ شروعِ کادر) */
export function titleHighlightBand(
  highlight: TitleHighlight,
  progress: number,
  width: number,
  height: number,
): { x: number; y: number; w: number; h: number; radius: number } {
  const p = Math.min(1, Math.max(0, progress));
  const w = Math.max(0, width * (highlight.dir === 'center' ? p * 2 : p));
  const x = highlight.dir === 'end' ? width - w : highlight.dir === 'center' ? (width - w) / 2 : 0;
  const h = height * highlight.thickness;
  return { x, y: (height - h) / 2, w, h, radius: Math.min(highlight.radius, Math.max(2, h / 2)) };
}
