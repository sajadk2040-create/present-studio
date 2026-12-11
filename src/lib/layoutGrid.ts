/**
 * چیدمان آزاد تصویر/ویدیو در یک صحنه (از ۱٫۸۰٫۰).
 *
 * به‌جای چند قالب ثابت، یک شبکه‌ی دلخواه داریم: هر سلول می‌تواند چند ستون یا
 * چند ردیف را بگیرد. برای همین «سه عمودی»، «واید بالا + مربع پایین»، «شش
 * مربع» و هر ترکیب دیگری فقط داده است، نه کد تازه.
 *
 * دو حالت A و B داریم: صحنه با چیدمان A شروع می‌شود و در لحظه‌ی `morphAt`
 * با یک محوشدگی نرم به چیدمان B می‌رود (مثلاً از سه عمودی به واید+مربع).
 */
import type { LayoutCell, LayoutState } from '../types';

export const GRID_LIMITS = {
  cols: 4,
  rows: 4,
  cells: 12,
  maxSpan: 4,
};

export interface LayoutPreset {
  id: string;
  name: string;
  hint: string;
  a: { cols: number; rows: number; layout: Array<[number, number, number, number]> };
  b?: { cols: number; rows: number; layout: Array<[number, number, number, number]> };
}

/** [col, row, colSpan, rowSpan] — ستون ۰ سمت راست است (راست‌به‌چپ) */
export const LAYOUT_PRESETS: LayoutPreset[] = [
  {
    id: 'three-vertical',
    name: 'سه عمودی',
    hint: 'سه قاب باریک کنار هم در یک ردیف',
    a: { cols: 3, rows: 1, layout: [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1]] },
    b: { cols: 2, rows: 2, layout: [[0, 0, 2, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
  },
  {
    id: 'wide-square',
    name: 'واید بالا + مربع پایین',
    hint: 'یک قاب پهن روی دو مربع',
    a: { cols: 2, rows: 2, layout: [[0, 0, 2, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
    b: { cols: 3, rows: 2, layout: [[0, 0, 1, 2], [1, 0, 1, 2], [2, 0, 1, 2]] },
  },
  {
    id: 'six-squares',
    name: 'شش مربع',
    hint: 'شبکه‌ی سه در دو',
    a: { cols: 3, rows: 2, layout: [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1], [2, 1, 1, 1]] },
    b: { cols: 2, rows: 2, layout: [[0, 0, 1, 1], [1, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
  },
  {
    id: 'hero-three',
    name: 'هیرو + سه',
    hint: 'یک قاب بزرگ سمت راست و سه قاب کوچک سمت چپ',
    a: { cols: 3, rows: 2, layout: [[0, 0, 2, 2], [2, 0, 1, 1], [2, 1, 1, 1]] },
    b: { cols: 2, rows: 2, layout: [[0, 0, 2, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
  },
  {
    id: 'four-squares',
    name: 'چهار مربع',
    hint: 'شبکه‌ی دو در دو',
    a: { cols: 2, rows: 2, layout: [[0, 0, 1, 1], [1, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
    b: { cols: 1, rows: 2, layout: [[0, 0, 1, 1], [0, 1, 1, 1]] },
  },
  {
    id: 'strip-two',
    name: 'نوار بالا + دو قاب',
    hint: 'یک نوار باریک بالا و دو قاب بزرگ پایین',
    a: { cols: 2, rows: 3, layout: [[0, 0, 2, 1], [0, 1, 1, 2], [1, 1, 1, 2]] },
  },
];

const clampInt = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export function makeCell(
  layout: Array<[number, number, number, number]>,
  index: number,
  mediaId: string | null = null,
): LayoutCell {
  const [col, row, colSpan, rowSpan] = layout[index % Math.max(1, layout.length)];
  return {
    id: `cell-${Date.now().toString(36)}-${index}`,
    mediaId,
    col,
    row,
    colSpan,
    rowSpan,
    caption: '',
  };
}

export function normalizeLayoutState(input: unknown): LayoutState {
  const raw = (input ?? {}) as Partial<LayoutState>;
  const cols = clampInt(raw.cols, 3, 1, GRID_LIMITS.cols);
  const rows = clampInt(raw.rows, 2, 1, GRID_LIMITS.rows);
  const cells = Array.isArray(raw.cells) ? raw.cells : [];
  const normalized: LayoutCell[] = cells
    .slice(0, GRID_LIMITS.cells)
    .map((cell, index) => ({
      id: String(cell?.id ?? `cell-${index}`),
      mediaId: cell?.mediaId ? String(cell.mediaId) : null,
      col: clampInt(cell?.col, 0, 0, cols - 1),
      row: clampInt(cell?.row, 0, 0, rows - 1),
      colSpan: clampInt(cell?.colSpan, 1, 1, GRID_LIMITS.maxSpan),
      rowSpan: clampInt(cell?.rowSpan, 1, 1, GRID_LIMITS.maxSpan),
      caption: String(cell?.caption ?? '').slice(0, 60),
    }))
    .map((cell) => ({
      ...cell,
      // سلولی که از لبه بیرون بزند، به داخل شبکه بریده می‌شود
      colSpan: Math.min(cell.colSpan, cols - cell.col),
      rowSpan: Math.min(cell.rowSpan, rows - cell.row),
    }));
  return { cols, rows, cells: normalized };
}

/** ساخت حالت چیدمان از یک قالب آماده */
export function stateFromPreset(
  preset: LayoutPreset['a'],
  mediaIds: Array<string | null> = [],
): LayoutState {
  return {
    cols: preset.cols,
    rows: preset.rows,
    cells: preset.layout.map((rect, index) => makeCell([rect], 0, mediaIds[index] ?? null)),
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * تبدیل شبکه به مستطیل‌های پیکسلی. ستون ۰ سمت راست است؛ پس محاسبه‌ی x از
 * سمت راست انجام می‌شود تا ترتیب خواندن فارسی حفظ شود.
 */
export function cellRects(
  state: LayoutState,
  area: Rect,
  gap = 18,
): Array<Rect & { cell: LayoutCell; index: number }> {
  const cols = Math.max(1, state.cols);
  const rows = Math.max(1, state.rows);
  const cellW = (area.w - gap * (cols - 1)) / cols;
  const cellH = (area.h - gap * (rows - 1)) / rows;
  return state.cells.map((cell, index) => {
    const width = cellW * cell.colSpan + gap * (cell.colSpan - 1);
    const height = cellH * cell.rowSpan + gap * (cell.rowSpan - 1);
    const x = area.x + area.w - width - cell.col * (cellW + gap);
    const y = area.y + cell.row * (cellH + gap);
    return { x, y, w: width, h: height, cell, index };
  });
}

/** نسبت قاب (عرض/ارتفاع) — برای انتخاب حالت برش تصویر */
export function rectAspect(rect: Rect): number {
  return rect.h > 0 ? rect.w / rect.h : 1;
}
