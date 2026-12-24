/**
 * «انتخابِ لایه در تایم‌لاین ⇒ پرش به لحظه‌ای که محتوایش دیده می‌شود» (۲٫۱۵٫۰).
 *
 * ایرادِ کاربر: «چون ساختار تایم‌لاین است، ممکن است آیتمی در آن زمان در حال
 * نمایش نباشد؛ با انتخابِ لایه‌اش از تایم‌لاین، خطِ زمان به ابتدای محتوای آن
 * لایه پرش کند، تنظیماتش نمایش داده شود و همان چیز روی صحنه انتخاب شود».
 *
 * سازوکار: دو چیزِ ساده، هر دو بدونِ مرورگر و قابلِ آزمون:
 *
 *   1) `layerIdToTarget` — شناسهٔ لایه (`item-2`، `overlay-3`، `caption`…) را به
 *      همان کلیدِ پشتهٔ افکت/تنظیمات تبدیل می‌کند (`item:2`، `overlay:3`…).
 *   2) `revealForLayer` — زمانِ درست برای پرش: شروعِ همان لایه + کمی جلوتر تا
 *      انیمیشنِ ورود تمام شود و محتوا واقعاً روی بوم دیده شود.
 *
 * رندرر همان لحظه را می‌کشد؛ پس «انتخاب» و «آنچه روی بوم دیده می‌شود» یکی است.
 */
import type { Scene } from '../types';
import { sceneLayers, type SceneLayer } from './layers';

/** چقدر بعد از شروعِ لایه برویم تا ورودش کامل شده باشد (ثانیه) */
export const LAYER_REVEAL_PAD = 0.2;

/** شناسهٔ لایه در تایم‌لاین/فهرست → کلیدِ قسمت */
export function layerIdToTarget(layerId: string | null | undefined): string | null {
  if (!layerId) return null;
  if (layerId === 'heading' || layerId === 'subtitle' || layerId === 'caption') return layerId;
  if (layerId === 'media') return 'media';
  if (layerId === 'stage') return 'scene';
  const item = /^item-(\d+)$/.exec(layerId);
  if (item) return `item:${Number(item[1])}`;
  if (layerId.startsWith('overlay-')) return `overlay:${layerId.slice('overlay-'.length)}`;
  return null;
}

/** زمانِ پرش برای یک لایه: شروعش + کمی جلوتر، داخلِ بازهٔ صحنه */
export function revealTimeFor(
  scene: Scene,
  layer: SceneLayer,
  start: number,
): number {
  const duration = Math.max(0.2, Number(scene.duration) || 0);
  const raw = Math.max(0, start) + LAYER_REVEAL_PAD;
  return Math.round(Math.min(Math.max(0.05, duration - 0.05), raw) * 100) / 100;
}

export interface LayerReveal {
  /** کلیدِ همان لایه برای پنل/افکت */
  key: string | null;
  /** ثانیه از ابتدای همین صحنه */
  time: number;
  label: string;
}

/** همهٔ اطلاعاتِ یک کلیک روی لایه: چه چیزی انتخاب شود و کجای زمان برویم */
export function revealForLayer(scene: Scene, layerId: string): LayerReveal | null {
  const layer = sceneLayers(scene).find((entry) => entry.id === layerId);
  if (!layer) return null;
  return {
    key: layerIdToTarget(layer.id),
    time: revealTimeFor(scene, layer, layer.start),
    label: layer.label,
  };
}

/**
 * عکسِ `layerIdToTarget` (۲٫۲۲٫۰): کلیدِ قسمت → زمانِ شروعِ همان لایه در صحنه.
 *
 * برای «scrub» لازم است: نوارِ محورِ انیمیشن‌ها زمانش را نسبت به شروعِ همان
 * قسمت حساب می‌کند، پس برای رسیدن به لحظهٔ درست روی خطِ زمانِ کلِ صحنه باید
 * شروعِ لایه را بدانیم (کارتِ سوم ممکن است ثانیهٔ ۳ ظاهر شود).
 */
export function targetStartTime(scene: Scene, target: string | null | undefined): number {
  if (!target) return 0;
  if (target === 'scene') return 0;
  const layer = sceneLayers(scene).find((entry) => layerIdToTarget(entry.id) === target);
  return layer ? Math.max(0, layer.start) : 0;
}
