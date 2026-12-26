/**
 * Geometry shared by the Stage's direct selection handles.
 *
 * The renderer scales an item about its centre.  To resize from a handle while
 * keeping the opposite edge fixed, first scale about the centre and then apply
 * the small centre compensation returned here.  Keeping this pure makes the
 * same rule usable by pointer code and regression tests.
 */
import { aspectDef, frameLayout, type AspectId } from './aspect';

export interface StageDirectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageFramePercentBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * تبدیلِ جعبهٔ منطقیِ ۱۶۰۰×۹۰۰ به درصدِ همان قابِ Stage.
 *
 * در نسبت‌های عمودی و مربع، محتوای ۱۶:۹ با عرضِ کامل و در مرکزِ قاب رسم
 * می‌شود؛ بنابراین `top` و `height` نباید نسبت به کلِ ارتفاعِ قاب حساب شوند.
 * همین تابع برای کادر انتخاب و نشانگر ویرایشگر متن یک منبعِ حقیقت است.
 */
export function sceneBoxToFramePercent(
  box: StageDirectBox,
  aspect: AspectId = 'wide',
): StageFramePercentBox {
  const def = aspectDef(aspect);
  const frameWidth = 1600;
  const frameHeight = frameWidth / def.ratio;
  const frame = frameLayout(frameWidth, frameHeight, aspect);
  return {
    left: ((frame.x + box.x * frame.k) / frameWidth) * 100,
    top: ((frame.y + box.y * frame.k) / frameHeight) * 100,
    width: ((box.w * frame.k) / frameWidth) * 100,
    height: ((box.h * frame.k) / frameHeight) * 100,
  };
}

/** نقطهٔ منطقی به درصدِ قاب؛ برای دستگیره‌های چیدمان. */
export function scenePointToFramePercent(
  point: { x: number; y: number },
  aspect: AspectId = 'wide',
): { left: number; top: number } {
  const box = sceneBoxToFramePercent({ x: point.x, y: point.y, w: 0, h: 0 }, aspect);
  return { left: box.left, top: box.top };
}

export type StageDirectHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/** Centre shift needed to keep the edge opposite the dragged handle fixed. */
export function fixedEdgeResizeOffset(
  box: StageDirectBox,
  handle: StageDirectHandle,
  ratio: number,
): { x: number; y: number } {
  const scale = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  const x = handle.includes('e')
    ? ((scale - 1) * box.w) / 2
    : handle.includes('w')
      ? ((1 - scale) * box.w) / 2
      : 0;
  const y = handle.includes('s')
    ? ((scale - 1) * box.h) / 2
    : handle.includes('n')
      ? ((1 - scale) * box.h) / 2
      : 0;
  return { x, y };
}

/** The rendered box after centre scaling plus the fixed-edge compensation. */
export function resizeStageBox(
  box: StageDirectBox,
  handle: StageDirectHandle,
  ratio: number,
): StageDirectBox {
  const scale = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  const offset = fixedEdgeResizeOffset(box, handle, scale);
  return {
    x: box.x + ((1 - scale) * box.w) / 2 + offset.x,
    y: box.y + ((1 - scale) * box.h) / 2 + offset.y,
    w: box.w * scale,
    h: box.h * scale,
  };
}
