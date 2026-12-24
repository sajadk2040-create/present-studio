/**
 * Geometry shared by the Stage's direct selection handles.
 *
 * The renderer scales an item about its centre.  To resize from a handle while
 * keeping the opposite edge fixed, first scale about the centre and then apply
 * the small centre compensation returned here.  Keeping this pure makes the
 * same rule usable by pointer code and regression tests.
 */
export interface StageDirectBox {
  x: number;
  y: number;
  w: number;
  h: number;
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
