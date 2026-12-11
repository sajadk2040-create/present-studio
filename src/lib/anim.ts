/**
 * انیمیشن‌های آماده‌ی ورود/خروج هر صحنه (از ۱٫۸۶٫۰).
 *
 * هر صحنه می‌تواند یکی از این حرکت‌های آماده را برای ورود و یکی برای خروج
 * انتخاب کند؛ همان حرکت روی همه‌ی اجزای صحنه (کارت‌ها، متن، تصویر) یک‌جا
 * اعمال می‌شود تا خواندن آسان بماند. شدت حرکت هم قابل تنظیم است.
 *
 * این فایل خالص است تا هم رندرر و هم پنل از یک منبع بخوانند و بشود بدون
 * مرورگر تستش کرد.
 */

export const SCENE_ANIMS = [
  'none',
  'fade',
  'up',
  'down',
  'left',
  'right',
  'zoom',
  'spin',
  // حرکات سینمایی تازه (۱٫۹۷٫۰): تنوع بیشتر برای تصاویر و صحنه‌ها
  'punch',
  'swing',
  'drift',
  'tilt',
  'rise',
] as const;

export type SceneAnim = (typeof SCENE_ANIMS)[number];

export const SCENE_ANIM_LABELS: Record<SceneAnim, string> = {
  none: 'بدون حرکت',
  fade: 'محو',
  up: 'از پایین',
  down: 'از بالا',
  left: 'از چپ',
  right: 'از راست',
  zoom: 'بزرگ‌شدن',
  spin: 'چرخش ملایم',
  punch: 'کوبش (از بزرگ به جا)',
  swing: 'تاب خوردن',
  drift: 'لغزش مورب',
  tilt: 'کج شدن سه‌بعدی',
  rise: 'برخاستن با زوم',
};

export interface SceneAnimSettings {
  enter: SceneAnim;
  exit: SceneAnim;
  /** شدت ۰ تا ۱ */
  strength: number;
}

export const DEFAULT_ANIM: SceneAnimSettings = { enter: 'none', exit: 'none', strength: 0.7 };

export function normalizeSceneAnim(value: unknown): SceneAnim {
  return typeof value === 'string' && (SCENE_ANIMS as readonly string[]).includes(value)
    ? (value as SceneAnim)
    : 'none';
}

export function normalizeAnim(input: unknown): SceneAnimSettings {
  const raw = (input ?? {}) as Partial<SceneAnimSettings>;
  const strength = Number(raw.strength);
  return {
    enter: normalizeSceneAnim(raw.enter),
    exit: normalizeSceneAnim(raw.exit),
    strength: Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : DEFAULT_ANIM.strength,
  };
}

export function animActive(settings: SceneAnimSettings): boolean {
  return settings.enter !== 'none' || settings.exit !== 'none';
}

export interface AnimOffset {
  dx: number;
  dy: number;
  scale: number;
  rotate: number;
  alpha: number;
}

export const SETTLED: AnimOffset = { dx: 0, dy: 0, scale: 1, rotate: 0, alpha: 1 };

const easeInOut = (value: number) =>
  value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;

/**
 * حالت یک حرکت در پیشرفت `progress` (۰ = شروعِ حرکت، ۱ = نشسته).
 * خروجی همان تبدیلی است که رندرر روی بوم اعمال می‌کند.
 */
export function animOffset(preset: SceneAnim, progress: number, strength: number): AnimOffset {
  if (preset === 'none') return SETTLED;
  const t = easeInOut(Math.min(1, Math.max(0, progress)));
  const rest = 1 - t;
  const s = Math.min(1, Math.max(0, strength));
  const alpha = preset === 'fade' ? t : 0.18 + 0.82 * t;
  switch (preset) {
    case 'up':
      return { dx: 0, dy: rest * 70 * s, scale: 1, rotate: 0, alpha };
    case 'down':
      return { dx: 0, dy: -rest * 70 * s, scale: 1, rotate: 0, alpha };
    case 'left':
      return { dx: rest * 90 * s, dy: 0, scale: 1, rotate: 0, alpha };
    case 'right':
      return { dx: -rest * 90 * s, dy: 0, scale: 1, rotate: 0, alpha };
    case 'zoom':
      return { dx: 0, dy: 0, scale: 1 - rest * 0.16 * s, rotate: 0, alpha };
    case 'spin':
      return {
        dx: 0,
        dy: 0,
        scale: 1 - rest * 0.08 * s,
        rotate: rest * 0.07 * s,
        alpha,
      };
    case 'punch':
      // از بزرگ به جا می‌آید؛ حس «کوبیده‌شدن» تیتر
      return { dx: 0, dy: 0, scale: 1 + rest * 0.22 * s, rotate: 0, alpha };
    case 'swing':
      return {
        dx: -rest * 64 * s,
        dy: rest * 12 * s,
        scale: 1 - rest * 0.03 * s,
        rotate: -rest * 0.09 * s,
        alpha,
      };
    case 'drift':
      return {
        dx: rest * 74 * s,
        dy: rest * 52 * s,
        scale: 1 - rest * 0.04 * s,
        rotate: 0,
        alpha,
      };
    case 'tilt':
      return {
        dx: 0,
        dy: rest * 30 * s,
        scale: 1 - rest * 0.08 * s,
        rotate: rest * 0.035 * s,
        alpha,
      };
    case 'rise':
      return {
        dx: 0,
        dy: rest * 96 * s,
        scale: 1 - rest * 0.1 * s,
        rotate: 0,
        alpha,
      };
    case 'fade':
    default:
      return { dx: 0, dy: 0, scale: 1, rotate: 0, alpha };
  }
}

/**
 * حالت کامل صحنه در یک لحظه: ورود و خروج با هم جمع می‌شوند.
 * `enterSpan`/`exitSpan` طول همان حرکت‌ها به ثانیه است.
 */
export function sceneAnimState(
  settings: SceneAnimSettings,
  local: number,
  duration: number,
  enterSpan = 0.65,
  exitSpan = 0.5,
): AnimOffset {
  if (!animActive(settings)) return SETTLED;
  const enter = animOffset(settings.enter, local / Math.max(0.01, enterSpan), settings.strength);
  const exiting = Math.max(0, local - (duration - exitSpan));
  const exitProgress = Math.min(1, exiting / Math.max(0.01, exitSpan));
  if (exitProgress <= 0 || settings.exit === 'none') {
    return enter;
  }
  const out = animOffset(settings.exit, 1 - exitProgress, settings.strength);
  return {
    dx: enter.dx + out.dx,
    dy: enter.dy + out.dy,
    scale: enter.scale * out.scale,
    rotate: enter.rotate + out.rotate,
    alpha: enter.alpha * out.alpha,
  };
}

/* ---------------- ترتیب اجرای انیمیشن‌ها (۱٫۹۷٫۰) ---------------- */

/**
 * ترتیب ظاهر شدن اجزای صحنه.
 *
 * تا پیش از این همه‌چیز با هم می‌آمد (عنوان، تصویر، کارت‌ها، المان‌ها). حالا
 * می‌شود گفت کدام اول بیاید: مثلاً «تصویر → عنوان → کارت‌ها». هر جزء یک
 * «نوبت» می‌گیرد و نوبت‌ها با `step` ثانیه از هم فاصله دارند. اگر صحنه این
 * فیلد را نداشته باشد (`null`)، رفتار دقیقاً مثل نسخه‌های قبل می‌ماند.
 */
export const CHOREO_PARTS = ['heading', 'media', 'items', 'overlays'] as const;

export type ChoreoPart = (typeof CHOREO_PARTS)[number];

export const CHOREO_LABELS: Record<ChoreoPart, string> = {
  heading: 'عنوان و زیرعنوان',
  media: 'تصویر و رسانه',
  items: 'کارت‌ها و موردها',
  overlays: 'المان‌های رویدادی',
};

export const CHOREO_HINTS: Record<ChoreoPart, string> = {
  heading: 'تیتر و نوار لهجه‌ی بالای صحنه',
  media: 'عکس، آلبوم و ویدیوی صحنه',
  items: 'کارت آمار، فهرست، جدول و نمودار',
  overlays: 'کالاوت، حلقه، گفتگو، تایمر و آدمک',
};

export interface ChoreoOrder {
  order: ChoreoPart[];
  /** فاصله‌ی نوبت‌ها به ثانیه */
  step: number;
}

export const DEFAULT_CHOREO: ChoreoOrder = {
  order: ['heading', 'media', 'items', 'overlays'],
  step: 0.35,
};

export const CHOREO_STEP_MIN = 0;
export const CHOREO_STEP_MAX = 1.2;

/** نرمال‌سازی ترتیب: جزءهای ناشناخته و تکراری می‌افتند و جزءهای جامانده آخر می‌آیند */
export function normalizeChoreo(input: unknown): ChoreoOrder | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Partial<ChoreoOrder>;
  const list = Array.isArray(raw.order) ? raw.order : [];
  const picked: ChoreoPart[] = [];
  list.forEach((entry) => {
    if (typeof entry !== 'string') return;
    if (!(CHOREO_PARTS as readonly string[]).includes(entry)) return;
    const part = entry as ChoreoPart;
    if (!picked.includes(part)) picked.push(part);
  });
  if (!picked.length) return null;
  CHOREO_PARTS.forEach((part) => {
    if (!picked.includes(part)) picked.push(part);
  });
  const step = Number(raw.step);
  return {
    order: picked,
    step: Number.isFinite(step) ? Math.min(CHOREO_STEP_MAX, Math.max(CHOREO_STEP_MIN, step)) : DEFAULT_CHOREO.step,
  };
}

/** جای جزء در ترتیب؛ -۱ یعنی ترتیب سفارشی وجود ندارد */
export function choreoSlot(order: ChoreoOrder | null | undefined, part: ChoreoPart): number {
  if (!order) return -1;
  return order.order.indexOf(part);
}

/** تأخیر شروع هر جزء به ثانیه (۰ برای جزءهایی که در ترتیب نیستند) */
export function choreoDelay(order: ChoreoOrder | null | undefined, part: ChoreoPart): number {
  const slot = choreoSlot(order, part);
  if (slot <= 0) return 0;
  return slot * Math.max(0, order ? order.step : 0);
}

/**
 * درجه‌ی ظاهر شدن یک جزء در لحظه‌ی `local`؛ بدون ترتیب سفارشی همیشه ۱ است تا
 * رندر صحنه‌های قدیمی بایت‌به‌بایت همان بماند.
 */
export function choreoGate(
  order: ChoreoOrder | null | undefined,
  part: ChoreoPart,
  local: number,
  span = 0.45,
): number {
  if (!order) return 1;
  const delay = choreoDelay(order, part);
  const t = (local - delay) / Math.max(0.01, span);
  return Math.min(1, Math.max(0, t));
}
