/** Data-driven card blocks and their stable, addressable subparts. */
import type {
  CardBlock,
  CardChartData,
  CardChartKind,
  CardChartPoint,
  CardProgressData,
  CardRadioData,
  CardRadioOption,
  CardRect,
  CardTableData,
  CardToggleData,
} from '../types';

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value == null ? fallback : String(value);
}

function num(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function uniqueId(value: string, fallback: string, used: Set<string>): string {
  let id = value || fallback;
  let suffix = 2;
  while (used.has(id)) id = `${fallback}-${suffix++}`;
  used.add(id);
  return id;
}

const CHART_KINDS: readonly CardChartKind[] = ['bar', 'line', 'donut', 'pie'];

export function normalizeChartData(value: unknown): CardChartData {
  const raw = record(value);
  const kind = CHART_KINDS.includes(raw.kind as CardChartKind) ? raw.kind as CardChartKind : 'bar';
  const hasPoints = Array.isArray(raw.points) || Array.isArray(raw.data);
  const source = Array.isArray(raw.points) ? raw.points : Array.isArray(raw.data) ? raw.data : [];
  const used = new Set<string>();
  const points: CardChartPoint[] = source.slice(0, 64).map((entry, index) => {
    const point = record(entry);
    return {
      id: uniqueId(str(point.id), `chart-point-${index + 1}`, used),
      label: str(point.label ?? point.name, `نقطه ${index + 1}`),
      value: num(point.value, 0),
      ...(typeof point.color === 'string' ? { color: point.color } : {}),
    };
  });
  const legendPosition = raw.legendPosition;
  return {
    kind,
    points: hasPoints ? points : [
      { id: 'chart-point-1', label: 'داده ۱', value: 4 },
      { id: 'chart-point-2', label: 'داده ۲', value: 7 },
      { id: 'chart-point-3', label: 'داده ۳', value: 5 },
    ],
    ...(typeof raw.unit === 'string' ? { unit: raw.unit } : {}),
    ...(raw.showLegend !== undefined ? { showLegend: bool(raw.showLegend, true) } : {}),
    ...(['right', 'left', 'top', 'bottom', 'none'].includes(String(legendPosition))
      ? { legendPosition: legendPosition as CardChartData['legendPosition'] }
      : {}),
    ...(raw.showLabels !== undefined ? { showLabels: bool(raw.showLabels, false) } : {}),
    ...(raw.showValues !== undefined ? { showValues: bool(raw.showValues, false) } : {}),
    ...(raw.showPercentages !== undefined ? { showPercentages: bool(raw.showPercentages, false) } : {}),
    ...(raw.startAngle !== undefined ? { startAngle: num(raw.startAngle, -90) } : {}),
    ...(raw.clockwise !== undefined ? { clockwise: bool(raw.clockwise, true) } : {}),
    ...(raw.gapAngle !== undefined ? { gapAngle: Math.max(0, num(raw.gapAngle, 0)) } : {}),
    ...(raw.holeRatio !== undefined ? { holeRatio: Math.min(0.9, Math.max(0, num(raw.holeRatio, 0.55))) } : {}),
    ...(typeof raw.centerLabel === 'string' ? { centerLabel: raw.centerLabel } : {}),
  };
}

export function normalizeRadioData(value: unknown): CardRadioData {
  const raw = record(value);
  const hasOptions = Array.isArray(raw.options);
  const source: unknown[] = Array.isArray(raw.options) ? raw.options.slice(0, 32) : [];
  const used = new Set<string>();
  const options: CardRadioOption[] = source.map((entry, index) => {
    const option = record(entry);
    return {
      id: uniqueId(str(option.id), `radio-option-${index + 1}`, used),
      label: str(option.label ?? option.name, `گزینه ${index + 1}`),
      value: str(option.value, str(option.id, `option-${index + 1}`)),
      ...(option.disabled !== undefined ? { disabled: bool(option.disabled) } : {}),
    };
  });
  // An explicitly empty collection is meaningful: it is how a numbered list
  // shrinks to zero without being repopulated by normalization.
  const normalizedOptions = hasOptions ? options : defaultRadioData().options;
  const selectedId = raw.selectedId === null
    ? null
    : typeof raw.selectedId === 'string' && raw.selectedId
      ? raw.selectedId
      : undefined;
  return {
    options: normalizedOptions,
    ...(selectedId !== undefined ? { selectedId } : {}),
    ...(raw.checked !== undefined ? { checked: bool(raw.checked) } : {}),
    ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
    ...(raw.orientation === 'horizontal' || raw.orientation === 'vertical'
      ? { orientation: raw.orientation }
      : {}),
    ...(raw.disabled !== undefined ? { disabled: bool(raw.disabled) } : {}),
  };
}

export function defaultRadioData(): CardRadioData {
  return {
    options: [
      { id: 'radio-option-1', label: 'گزینه ۱', value: 'option-1' },
      { id: 'radio-option-2', label: 'گزینه ۲', value: 'option-2' },
    ],
    selectedId: 'radio-option-1',
    checked: true,
    orientation: 'vertical',
  };
}

export function normalizeToggleData(value: unknown): CardToggleData {
  const raw = record(value);
  return {
    on: bool(raw.on ?? raw.checked, false),
    ...(typeof raw.label === 'string' ? { label: raw.label } : {}),
    ...(raw.disabled !== undefined ? { disabled: bool(raw.disabled) } : {}),
    ...(['small', 'medium', 'large'].includes(String(raw.size))
      ? { size: raw.size as CardToggleData['size'] }
      : {}),
  };
}

export function defaultToggleData(): CardToggleData {
  return { on: false, label: 'فعال', size: 'medium' };
}

export function normalizeProgressData(value: unknown): CardProgressData {
  const raw = record(value);
  const min = num(raw.min, 0);
  const max = num(raw.max, 100);
  return {
    min,
    max,
    value: num(raw.value, min),
    ...(raw.step !== undefined ? { step: Math.max(0.0001, num(raw.step, 1)) } : {}),
    ...(typeof raw.unit === 'string' ? { unit: raw.unit } : {}),
    ...(typeof raw.label === 'string' ? { label: raw.label } : {}),
    ...(raw.showValue !== undefined ? { showValue: bool(raw.showValue, true) } : {}),
    ...(raw.indeterminate !== undefined ? { indeterminate: bool(raw.indeterminate) } : {}),
    ...(raw.direction === 'ltr' || raw.direction === 'rtl' ? { direction: raw.direction } : {}),
  };
}

export function defaultProgressData(): CardProgressData {
  return { min: 0, max: 100, value: 65, unit: '%', label: 'پیشرفت', showValue: true, direction: 'ltr' };
}

/** Normalized value used by both the progress renderer and its subpart geometry. */
export function progressRatio(data: CardProgressData): number {
  if (data.indeterminate) return 0.35;
  if (data.max <= data.min) return 0;
  return Math.min(1, Math.max(0, (data.value - data.min) / (data.max - data.min)));
}

export function radioOptionRect(data: CardRadioData, index: number): CardRect | null {
  if (index < 0 || index >= data.options.length) return null;
  const count = Math.max(1, data.options.length);
  return data.orientation === 'horizontal'
    ? { x: index / count, y: 0, width: 1 / count, height: 1 }
    : { x: 0, y: index / count, width: 1, height: 1 / count };
}

export function togglePartRect(data: CardToggleData, id: string): CardRect | null {
  const scale = data.size === 'small' ? 0.78 : data.size === 'large' ? 1.18 : 1;
  if (id === 'track') return { x: 0, y: 0.5 - 0.2 * scale, width: 0.55 * scale, height: 0.4 * scale };
  if (id === 'thumb') return {
    x: (data.on ? 0.38 : 0.04) * scale,
    y: 0.5 - 0.15 * scale,
    width: 0.17 * scale,
    height: 0.3 * scale,
  };
  if (id === 'label') return { x: 0.62 * scale, y: 0, width: Math.max(0.01, 1 - 0.62 * scale), height: 1 };
  return null;
}

export function progressPartRect(data: CardProgressData, id: string): CardRect | null {
  const ratio = progressRatio(data);
  const rtl = data.direction === 'rtl';
  if (id === 'track') return { x: 0, y: 0.35, width: 1, height: 0.3 };
  if (id === 'fill') return { x: rtl ? 1 - ratio : 0, y: 0.35, width: ratio, height: 0.3 };
  if (id === 'thumb') {
    const center = rtl ? 1 - ratio : ratio;
    return { x: Math.max(0, Math.min(1 - 0.18, center - 0.09)), y: 0.25, width: 0.18, height: 0.5 };
  }
  if (id === 'label') return { x: 0, y: 0, width: 1, height: 0.3 };
  if (id === 'valueLabel') return { x: 0, y: 0.7, width: 1, height: 0.3 };
  return null;
}

export interface ChartSliceGeometry {
  point: CardChartPoint;
  index: number;
  start: number;
  sweep: number;
  fullSweep: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Shared pie/donut arc geometry; angles are radians at render time. */
export function chartSliceGeometry(
  block: CardBlock,
  blockSize?: { width: number; height: number },
): ChartSliceGeometry[] {
  if (block.kind !== 'chart' || !block.chart || (block.chart.kind !== 'pie' && block.chart.kind !== 'donut')) return [];
  const chart = block.chart;
  const plot = chartPlotRect(block);
  const plotPixelWidth = blockSize ? plot.width * Math.max(1, blockSize.width) : null;
  const plotPixelHeight = blockSize ? plot.height * Math.max(1, blockSize.height) : null;
  const radialRadius = plotPixelWidth !== null && plotPixelHeight !== null && blockSize
    ? Math.min(plotPixelWidth, plotPixelHeight) * 0.42
    : null;
  const total = chart.points.reduce((sum, point) => sum + Math.max(0, point.value), 0);
  const direction = chart.clockwise === false ? -1 : 1;
  const startAngle = (chart.startAngle ?? -90) * Math.PI / 180;
  const gap = (chart.gapAngle ?? 0) * Math.PI / 180;
  let cursor = startAngle;
  return chart.points.map((point, index) => {
    const fullSweep = total > 0 ? direction * (Math.max(0, point.value) / total) * Math.PI * 2 : 0;
    const visibleGap = direction * Math.min(gap, Math.abs(fullSweep) * 0.2);
    const start = cursor + visibleGap / 2;
    const sweep = fullSweep - visibleGap;
    cursor += fullSweep;
    return {
      point,
      index,
      start,
      sweep,
      fullSweep,
      cx: (plot.x + plot.width / 2),
      cy: (plot.y + plot.height / 2),
      rx: radialRadius !== null && blockSize ? radialRadius / Math.max(1, blockSize.width) : plot.width * 0.42,
      ry: radialRadius !== null && blockSize ? radialRadius / Math.max(1, blockSize.height) : plot.height * 0.42,
    };
  });
}

export function normalizeTableData(value: unknown): CardTableData {
  const raw = record(value);
  const hasSuppliedRows = Array.isArray(raw.rows);
  const sourceRows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, 64);
  const suppliedColumns = (Array.isArray(raw.columns) ? raw.columns : [])
    .slice(0, 12)
    .map((column, index) => str(column, `ستون ${index + 1}`));
  const columnCount = Math.max(1, suppliedColumns.length, ...sourceRows.map((row) => Array.isArray(row) ? Math.min(12, row.length) : 0));
  const columns = suppliedColumns.length ? suppliedColumns : Array.from({ length: columnCount }, (_, index) => `ستون ${index + 1}`);
  let rows = sourceRows.map((row) => {
    const sourceRow = Array.isArray(row) ? row : [];
    return Array.from({ length: columnCount }, (_, index) => str(sourceRow[index]));
  });
  if (!rows.length && !hasSuppliedRows) {
    rows = [
      Array.from({ length: columns.length }, (_, index) => index === 0 ? 'مثال' : '۱۲'),
      Array.from({ length: columns.length }, (_, index) => index === 0 ? 'مثال' : '۲۴'),
    ];
  }
  const rawRowIds = Array.isArray(raw.rowIds) ? raw.rowIds : [];
  const rawCellRows = Array.isArray(raw.cellIds) ? raw.cellIds : [];
  const usedRows = new Set<string>();
  const rowIds = rows.map((_, index) => {
    const candidate = rawRowIds[index];
    const id = candidate && typeof candidate === 'object'
      ? str(record(candidate).id)
      : str(candidate);
    return uniqueId(id, `table-row-${index + 1}`, usedRows);
  });
  // Row and cell targets share one namespace within a table; otherwise an
  // imported duplicate ID could make a cue ambiguous.
  const usedCells = usedRows;
  const cellIds = rows.map((row, rowIndex) => row.map((_, columnIndex) => {
    const rowIdsForRow = Array.isArray(rawCellRows[rowIndex]) ? rawCellRows[rowIndex] : [];
    const candidate = rowIdsForRow[columnIndex];
    const id = candidate && typeof candidate === 'object'
      ? str(record(candidate).id)
      : str(candidate);
    return uniqueId(id, `table-cell-${rowIndex + 1}-${columnIndex + 1}`, usedCells);
  }));
  return {
    columns: columns.length ? columns : ['عنوان', 'مقدار'],
    rows,
    ...(typeof raw.caption === 'string' ? { caption: raw.caption } : {}),
    ...(typeof raw.emphasizeRow === 'number' ? { emphasizeRow: Math.max(-1, Math.min(rows.length - 1, Math.round(raw.emphasizeRow))) } : {}),
    ...(raw.zebra === false ? { zebra: false } : {}),
    rowIds,
    cellIds,
  };
}

export function defaultChartData(): CardChartData {
  return normalizeChartData({
    kind: 'bar',
    points: [
      { id: 'chart-point-1', label: 'بازدید', value: 4 },
      { id: 'chart-point-2', label: 'ثبت‌نام', value: 7 },
      { id: 'chart-point-3', label: 'فروش', value: 5 },
    ],
  });
}

export function defaultTableData(): CardTableData {
  return normalizeTableData({
    columns: ['بخش', 'وضعیت'],
    rows: [['گزارش', 'آماده'], ['نمودار', 'در حال به‌روزرسانی']],
  });
}

export function chartSubpartId(point: CardChartPoint): string {
  return point.id;
}

export function tableRowSubpartId(table: CardTableData, row: number): string {
  return table.rowIds?.[row] ?? `table-row-${row + 1}`;
}

export function tableCellSubpartId(table: CardTableData, row: number, column: number): string {
  return table.cellIds?.[row]?.[column] ?? `table-cell-${row + 1}-${column + 1}`;
}

/** All stable, addressable subpart ids for a block. */
export function subpartIds(block: CardBlock): string[] {
  if (block.kind === 'chart') return block.chart?.points.map((point) => point.id) ?? [];
  if (block.kind === 'table' && block.table) {
    const table = block.table;
    return [
      ...table.rows.map((_, index) => tableRowSubpartId(table, index)),
      ...table.rows.flatMap((_, rowIndex) => table.rows[rowIndex].map((__, columnIndex) => tableCellSubpartId(table, rowIndex, columnIndex))),
    ];
  }
  if (block.kind === 'radio') {
    const data = block.radio ?? defaultRadioData();
    return [...data.options.map((option) => option.id), 'well', 'dot', 'label'];
  }
  if (block.kind === 'toggle') return ['track', 'thumb', 'label'];
  if (block.kind === 'progress') return ['track', 'fill', 'thumb', 'label', 'valueLabel'];
  return [];
}

/** Whether a subpart ID belongs to this block (IDs may repeat across blocks). */
export function hasSubpart(block: CardBlock, id: string): boolean {
  if (block.kind === 'chart') return Boolean(block.chart?.points.some((point) => point.id === id));
  if (block.kind === 'table' && block.table) {
    const table = block.table;
    return table.rows.some((_, rowIndex) =>
      tableRowSubpartId(table, rowIndex) === id ||
      table.rows[rowIndex].some((_, columnIndex) => tableCellSubpartId(table, rowIndex, columnIndex) === id),
    );
  }
  if (block.kind === 'radio') {
    const data = block.radio ?? defaultRadioData();
    return data.options.some((option) => option.id === id) || ['well', 'dot', 'label'].includes(id);
  }
  if (block.kind === 'toggle') return ['track', 'thumb', 'label'].includes(id);
  if (block.kind === 'progress') return ['track', 'fill', 'thumb', 'label', 'valueLabel'].includes(id);
  return false;
}

/** Shared normalized layout for chart rendering, motion and highlight bounds. */
export function chartPlotRect(_block: CardBlock): CardRect {
  // Keep the layout in normalized units so a highlight has exactly the same
  // geometry at every output aspect ratio.
  return { x: 0.04, y: 0.05, width: 0.935, height: 0.87 };
}

function rectBounds(xs: number[], ys: number[]): CardRect {
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x,
    y,
    width: Math.max(0.01, Math.max(...xs) - x),
    height: Math.max(0.01, Math.max(...ys) - y),
  };
}

/** Normalized rectangle of one chart point, including its visible sector. */
export function chartPointRect(
  block: CardBlock,
  index: number,
  blockSize?: { width: number; height: number },
): CardRect | null {
  if (block.kind !== 'chart' || !block.chart) return null;
  const points = block.chart.points;
  if (index < 0 || index >= points.length) return null;
  const plot = chartPlotRect(block);
  const count = Math.max(1, points.length);
  const max = Math.max(1, ...points.map((point) => Math.abs(point.value)));
  const point = points[index];
  if (block.chart.kind === 'bar') {
    const slot = plot.width / count;
    const height = Math.max(0.01, plot.height * (Math.abs(point.value) / max));
    return {
      x: plot.x + index * slot + slot * 0.14,
      y: plot.y + plot.height - height,
      width: slot * 0.72,
      height,
    };
  }
  if (block.chart.kind === 'line') {
    const x = count === 1 ? plot.x + plot.width / 2 : plot.x + (index / (count - 1)) * plot.width;
    const y = plot.y + plot.height - (Math.abs(point.value) / max) * plot.height;
    return { x: x - 0.055, y: y - 0.055, width: 0.11, height: 0.11 };
  }

  const geometry = chartSliceGeometry(block, blockSize).find((entry) => entry.index === index);
  if (!geometry) return null;
  const { start, sweep, cx, cy, rx, ry } = geometry;
  const xs: number[] = [];
  const ys: number[] = [];
  if (block.chart.kind === 'pie') {
    xs.push(cx);
    ys.push(cy);
  }
  const samples = Math.max(8, Math.ceil(Math.abs(sweep) / (Math.PI / 12)));
  const holeRatio = block.chart.holeRatio ?? 0.55;
  for (let sample = 0; sample <= samples; sample += 1) {
    const angle = start + sweep * (sample / samples);
    xs.push(cx + Math.cos(angle) * rx);
    ys.push(cy + Math.sin(angle) * ry);
    if (block.chart.kind === 'donut') {
      xs.push(cx + Math.cos(angle) * rx * holeRatio);
      ys.push(cy + Math.sin(angle) * ry * holeRatio);
    }
  }
  return xs.length ? rectBounds(xs, ys) : { x: cx - 0.01, y: cy - 0.01, width: 0.02, height: 0.02 };
}

export interface CardTableLayout {
  headerHeight: number;
  rowHeight: number;
  bodyY: number;
  bodyHeight: number;
  captionY: number;
}

/** Shared normalized table metrics; renderer and resolver must not diverge. */
export function tableLayout(table: CardTableData): CardTableLayout {
  const headerHeight = 0.16;
  const captionHeight = table.caption ? 0.06 : 0.01;
  const bodyY = headerHeight;
  const bodyHeight = Math.max(0.01, 1 - headerHeight - captionHeight - 0.01);
  return {
    headerHeight,
    rowHeight: bodyHeight / Math.max(1, table.rows.length),
    bodyY,
    bodyHeight,
    captionY: 1 - captionHeight,
  };
}

export function tableRowRect(table: CardTableData, row: number): CardRect | null {
  if (row < 0 || row >= table.rows.length) return null;
  const layout = tableLayout(table);
  return { x: 0, y: layout.bodyY + row * layout.rowHeight, width: 1, height: layout.rowHeight };
}

export function tableCellRect(table: CardTableData, row: number, column: number): CardRect | null {
  if (row < 0 || row >= table.rows.length || column < 0 || column >= table.columns.length) return null;
  const rowRect = tableRowRect(table, row);
  if (!rowRect) return null;
  const width = 1 / Math.max(1, table.columns.length);
  return { x: column * width, y: rowRect.y, width, height: rowRect.height };
}

/** Normalized block-local geometry used by both camera following and highlights. */
export function subpartRect(
  block: CardBlock,
  id: string,
  blockSize?: { width: number; height: number },
): CardRect | null {
  if (block.kind === 'chart' && block.chart) {
    const index = block.chart.points.findIndex((point) => point.id === id);
    return index < 0 ? null : chartPointRect(block, index, blockSize);
  }
  if (block.kind === 'table' && block.table) {
    const table = block.table;
    const row = table.rows.findIndex((_, index) => tableRowSubpartId(table, index) === id);
    if (row >= 0) return tableRowRect(table, row);
    for (let r = 0; r < table.rows.length; r += 1) {
      const column = table.rows[r].findIndex((_, index) => tableCellSubpartId(table, r, index) === id);
      if (column >= 0) return tableCellRect(table, r, column);
    }
  }
  if (block.kind === 'radio') {
    const data = block.radio ?? defaultRadioData();
    const index = data.options.findIndex((option) => option.id === id);
    if (index >= 0) return radioOptionRect(data, index);
    if (id === 'dot') {
      const selectedIndex = data.selectedId ? data.options.findIndex((option) => option.id === data.selectedId) : 0;
      return radioOptionRect(data, selectedIndex >= 0 ? selectedIndex : 0) ?? { x: 0, y: 0, width: 1, height: 1 };
    }
    if (id === 'well' || id === 'label') return { x: 0, y: 0, width: 1, height: 1 };
  }
  if (block.kind === 'toggle') return togglePartRect(block.toggle ?? defaultToggleData(), id);
  if (block.kind === 'progress') return progressPartRect(block.progress ?? defaultProgressData(), id);
  return null;
}
