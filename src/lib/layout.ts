/**
 * چیدمان دستی صحنه (از ۱٫۶۴٫۰).
 *
 * سرصفحه (عنوان و زیرعنوان) و بدنه‌ی محتوا می‌توانند با درگ روی پیش‌نمایش
 * جابه‌جا شوند. جابه‌جایی با واحد پیکسلِ صحنه‌ی ۱۶۰۰×۹۰۰ ذخیره می‌شود تا در
 * خروجی ۴K، ۹:۱۶ و ۱:۱ هم همان نسبت را بدهد. صحنه‌های نقشه و زوم محله
 * دوربین‌محور هستند و جابه‌جایی دستی نمی‌گیرند.
 */

import type { SceneKind } from '../types';

export interface Offset {
  x: number;
  y: number;
}

export interface SceneLayout {
  heading: Offset;
  body: Offset;
  /**
   * جابه‌جاییِ مستقلِ زیرعنوان (۲٫۱٫۶): تا حالا زیرعنوان همیشه ۳۸ پیکسل زیرِ
   * عنوان می‌نشست و با آن جابه‌جا می‌شد. خواستهٔ کاربر: «عناوین و زیر عناوین
   * روی صفحه قابل انتخاب و جابجایی نیستند» — پس زیرعنوان بلوکِ مستقل خودش را
   * دارد و صفر یعنی همان جای قبلی (نسبت به عنوان).
   */
  subtitle?: Offset;
  /**
   * بلوک‌های قفل‌شده (از ۱٫۸۸٫۰). بلوک قفل با درگ جابه‌جا نمی‌شود تا
   * چیدمانِ تنظیم‌شده با یک کشیدنِ اشتباهی به هم نریزد. اگر هیچ بلوکی قفل
   * نباشد این کلید اصلاً ذخیره نمی‌شود.
   */
  locked?: LayoutBlock[];
}

export type LayoutBlock = 'heading' | 'body';

/** صحنه‌های دوربین‌محور که چیدمان دستی ندارند */
const LOCKED_KINDS: SceneKind[] = ['map', 'focus'];

export function supportsLayout(kind: SceneKind): boolean {
  return !LOCKED_KINDS.includes(kind);
}

export interface LayoutRange {
  min: number;
  max: number;
}

/**
 * بازه‌ی جابه‌جایی هر بلوک در پیکسل صحنه.
 *
 * سرصفحه در فارسی از گوشه‌ی بالا-راست شروع می‌شود؛ پس اجازه داریم آن را تا
 * وسط صحنه به چپ ببریم ولی فقط کمی به راست (وگرنه از کادر بیرون می‌افتد).
 */
export const LAYOUT_LIMITS: Record<LayoutBlock | 'subtitle', { x: LayoutRange; y: LayoutRange }> = {
  heading: { x: { min: -700, max: 40 }, y: { min: -120, max: 320 } },
  subtitle: { x: { min: -700, max: 40 }, y: { min: -200, max: 520 } },
  body: { x: { min: -260, max: 260 }, y: { min: -220, max: 180 } },
};

export const NO_LAYOUT: SceneLayout = { heading: { x: 0, y: 0 }, body: { x: 0, y: 0 } };

export const LAYOUT_BLOCKS: LayoutBlock[] = ['heading', 'body'];

/** فهرست بلوک‌های قفل‌شده: فقط مقادیر شناخته‌شده، بدون تکرار */
export function normalizeLocked(value: unknown): LayoutBlock[] {
  if (!Array.isArray(value)) return [];
  const out: LayoutBlock[] = [];
  for (const item of value) {
    if (item !== 'heading' && item !== 'body') continue;
    if (!out.includes(item)) out.push(item);
  }
  return LAYOUT_BLOCKS.filter((block) => out.includes(block));
}

const axis = (value: unknown, range: LayoutRange): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(Math.min(range.max, Math.max(range.min, parsed)));
};

export function normalizeSceneLayout(
  value?: Partial<SceneLayout> | null,
  kind?: SceneKind,
): SceneLayout {
  if (kind && !supportsLayout(kind)) return { heading: { x: 0, y: 0 }, body: { x: 0, y: 0 } };
  const locked = normalizeLocked(value?.locked);
  return {
    heading: {
      x: axis(value?.heading?.x, LAYOUT_LIMITS.heading.x),
      y: axis(value?.heading?.y, LAYOUT_LIMITS.heading.y),
    },
    body: {
      x: axis(value?.body?.x, LAYOUT_LIMITS.body.x),
      y: axis(value?.body?.y, LAYOUT_LIMITS.body.y),
    },
    ...(value?.subtitle &&
    (axis(value.subtitle.x, LAYOUT_LIMITS.subtitle.x) !== 0 ||
      axis(value.subtitle.y, LAYOUT_LIMITS.subtitle.y) !== 0)
      ? {
          subtitle: {
            x: axis(value.subtitle.x, LAYOUT_LIMITS.subtitle.x),
            y: axis(value.subtitle.y, LAYOUT_LIMITS.subtitle.y),
          },
        }
      : {}),
    ...(locked.length ? { locked } : {}),
  };
}

export function isBlockLocked(layout: SceneLayout | null | undefined, block: LayoutBlock): boolean {
  return normalizeLocked(layout?.locked).includes(block);
}

/** قفل/بازکردن یک بلوک؛ بقیه‌ی چیدمان دست نمی‌خورد */
export function toggleBlockLock(
  layout: SceneLayout | null | undefined,
  block: LayoutBlock,
  kind?: SceneKind,
): SceneLayout {
  const base = normalizeSceneLayout(layout, kind);
  const locked = normalizeLocked(base.locked);
  const next = locked.includes(block)
    ? locked.filter((item) => item !== block)
    : [...locked, block];
  return normalizeSceneLayout({ ...base, locked: next }, kind);
}

/** آیا چیدمان چیزی برای ذخیره دارد؟ (جابه‌جایی یا قفل) */
export function hasLocks(layout?: SceneLayout | null): boolean {
  return normalizeLocked(layout?.locked).length > 0;
}

export function hasLayout(layout?: SceneLayout | null): boolean {
  if (!layout) return false;
  return (
    layout.heading.x !== 0 ||
    layout.heading.y !== 0 ||
    layout.body.x !== 0 ||
    layout.body.y !== 0 ||
    Boolean(layout.subtitle && (layout.subtitle.x !== 0 || layout.subtitle.y !== 0))
  );
}

/** چیدمان تازه با جابه‌جایی یک بلوک (مبدأ = چیدمان لحظه‌ی شروع درگ) */
export function moveBlock(
  base: SceneLayout,
  block: LayoutBlock,
  offset: Offset,
  kind?: SceneKind,
): SceneLayout {
  return normalizeSceneLayout(
    { ...base, [block]: { x: offset.x, y: offset.y } },
    kind,
  );
}

/**
 * جابه‌جاییِ مستقلِ زیرعنوان (۲٫۱٫۶)؛ `null` یعنی برگشتن به جای پیش‌فرض
 * (همان ۳۸ پیکسل زیرِ عنوان).
 */
export function moveSubtitle(
  base: SceneLayout | null | undefined,
  offset: Offset | null,
  kind?: SceneKind,
): SceneLayout {
  const current = normalizeSceneLayout(base, kind);
  const next = { ...current };
  if (offset && (offset.x !== 0 || offset.y !== 0)) {
    next.subtitle = { x: Math.round(offset.x), y: Math.round(offset.y) };
  } else {
    delete next.subtitle;
  }
  return normalizeSceneLayout(next, kind);
}

/** جابه‌جاییِ هر بلوکِ متنیِ سرصفحه، با همان بازه‌های مجاز (۲٫۱٫۶) */
export function withHeaderOffset(
  base: SceneLayout | null | undefined,
  block: 'heading' | 'subtitle',
  offset: Offset,
  kind?: SceneKind,
): SceneLayout {
  if (block === 'subtitle') return moveSubtitle(base, offset, kind);
  return moveBlock(normalizeSceneLayout(base, kind), 'heading', offset, kind);
}
