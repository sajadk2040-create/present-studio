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
