/**
 * الگوی چیدمان (از ۱٫۹۹٫۵).
 *
 * کاربر می‌تواند چیدمان دستی یک صحنه را «ذخیره» کند و بعد روی صحنه‌ی دیگری از
 * همان نوع اعمال کند. ذخیره در `localStorage` است (مثل بقیه‌ی حالت‌های رابط)
 * و کلیدش نسخه‌دار است تا اگر شکل داده عوض شد، الگوی قدیمی خوانده نشود.
 */
import type { SceneKind } from '../types';
import type { Scene } from '../types';
import { normalizeItemOffset } from './layers';

const KEY = 'present-studio:layout-preset:v1';

export interface LayoutPreset {
  kind: SceneKind;
  offsets: ({ x: number; y: number } | null)[];
  savedAt: number;
}

/** ذخیره‌ی چیدمان فعلی صحنه به‌عنوان الگو */
export function saveLayoutPreset(scene: Scene): LayoutPreset | null {
  const offsets = normalizeItemOffset(scene.itemOffset);
  if (!offsets) return null;
  const preset: LayoutPreset = { kind: scene.kind, offsets, savedAt: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(preset));
  } catch {
    return null;
  }
  return preset;
}

/** خواندن الگوی ذخیره‌شده (خرابی/نبود = null) */
export function loadLayoutPreset(): LayoutPreset | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LayoutPreset>;
    if (!parsed || typeof parsed.kind !== 'string') return null;
    const offsets = normalizeItemOffset(parsed.offsets);
    if (!offsets) return null;
    return {
      kind: parsed.kind as SceneKind,
      offsets,
      savedAt: Number(parsed.savedAt) || 0,
    };
  } catch {
    return null;
  }
}

/** پاک‌کردن الگو */
export function clearLayoutPreset(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* دسترسی به حافظه ممکن نیست */
  }
}

/**
 * اعمال الگو روی یک صحنه: فقط به تعداد آیتم‌های همان صحنه، و اگر نوع صحنه
 * یکی نباشد کاری نمی‌کند تا چیدمان نامربوط روی صحنه ننشیند.
 */
export function applyLayoutPreset(scene: Scene, preset: LayoutPreset): Scene {
  if (scene.kind !== preset.kind) return scene;
  const offsets = preset.offsets.slice(0, Math.max(1, sceneItemCount(scene)));
  return { ...scene, itemOffset: offsets.some((entry) => entry !== null) ? offsets : null };
}

/** تعداد آیتم‌های صحنه بدون وابستگی به لایه‌ها (برای بریدن الگو) */
function sceneItemCount(scene: Scene): number {
  switch (scene.kind) {
    case 'bullets':
      return scene.bullets.length;
    case 'stats':
      return scene.stats.length;
    case 'table':
      return scene.table?.rows?.length ?? 0;
    case 'spatial':
      return scene.spatial?.items?.length ?? 0;
    case 'board':
      return scene.elements?.length ?? 0;
    case 'gallery':
      return scene.gallery?.mediaIds?.length ?? 0;
    default:
      return 0;
  }
}
