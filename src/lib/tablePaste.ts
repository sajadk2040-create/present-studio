/**
 * چسباندن و رونوشت جدول — از ۱٫۷۲٫۰.
 *
 * وقتی از اکسل/گوگل‌شیت کپی می‌کنید، متن با تب (\t) و خط جدید می‌آید؛ همین
 * متن اگر در یک خانه‌ی جدول چسبانده شود باید کل شبکه را پر کند، نه اینکه
 * همه‌چیز در یک خانه‌ی چندخطی بریزد. این فایل فقط تبدیل متن است و هیچ‌چیز از
 * مرورگر نمی‌خواهد، تا قابل آزمون باشد.
 */
import type { TableData } from '../types';
import { normalizeTable } from './timeline';
import { pasteTableData, SCENE_TABLE_LIMITS, type TableEditLimits } from './tableEditing';

export const MAX_PASTE_COLUMNS = SCENE_TABLE_LIMITS.maxColumns;
export const MAX_PASTE_ROWS = SCENE_TABLE_LIMITS.maxRows;
const MAX_CELL = 80;

const cleanCell = (value: string): string => {
  let text = value.replace(/\u00a0/g, ' ').trim();
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1).replace(/""/g, '"').trim();
  }
  return text.replace(/\s+/g, ' ').slice(0, MAX_CELL);
};

/** جداکننده‌ی متن چسبانده‌شده: تب، وگرنه ویرگول/نقطه‌ویرگول یکدست */
export function pasteDelimiter(text: string): '\t' | ',' | ';' | null {
  const lines = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);
  if (!lines.length) return null;
  if (lines.some((line) => line.includes('\t'))) return '\t';
  for (const delimiter of [',', ';'] as const) {
    const counts = lines.map((line) => line.split(delimiter).length - 1);
    if (counts[0] > 0 && counts.every((count) => count === counts[0])) return delimiter;
  }
  return null;
}

/**
 * متن را به شبکه تبدیل می‌کند. سطرهای خالی انتهایی حذف می‌شوند و اگر ستون‌ها
 * ناهم‌اندازه باشند، به اندازه‌ی بزرگ‌ترین سطر پر می‌شوند.
 */
export function parseTablePaste(text: string, limits?: TableEditLimits): string[][] {
  const resolved = {
    maxColumns: Math.max(1, Math.floor(limits?.maxColumns ?? MAX_PASTE_COLUMNS)),
    maxRows: Math.max(0, Math.floor(limits?.maxRows ?? MAX_PASTE_ROWS)),
  };
  const raw = String(text ?? '').replace(/\r\n?/g, '\n');
  if (!raw.trim()) return [];
  const delimiter = pasteDelimiter(raw);
  const lines = raw.split('\n');
  // آخرین خط خالی (اثر کپی از اکسل) نگه داشته نمی‌شود
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const grid = lines
    .map((line) =>
      (delimiter ? line.split(delimiter) : [line]).map(cleanCell),
    )
    .slice(0, resolved.maxRows);
  const width = Math.min(
    resolved.maxColumns,
    grid.reduce((max, row) => Math.max(max, row.length), 0),
  );
  if (!width) return [];
  return grid.map((row) => {
    const cells = row.slice(0, width);
    while (cells.length < width) cells.push('');
    return cells;
  });
}

/**
 * شبکه‌ی چسبانده‌شده را از خانه‌ی (atRow, atColumn) در جدول می‌نشاند و
 * ستون‌ها/ردیف‌های لازم را اضافه می‌کند. سقف ۶ ستون و ۱۲ ردیف رعایت می‌شود؛
 * بیرون از سقف نادیده گرفته می‌شود نه اینکه جدول را خراب کند.
 */
export function applyTablePaste(
  table: TableData,
  grid: string[][],
  atRow = 0,
  atColumn = 0,
): TableData {
  const base = normalizeTable(table);
  if (!grid.length) return base;
  return normalizeTable(pasteTableData(base, grid, atRow, atColumn, SCENE_TABLE_LIMITS));
}

/** جدول به متن تب‌دار (برای رونوشت و چسباندن در اکسل) */
export function tableToTsv(table: TableData, includeHeader = true): string {
  const value = normalizeTable(table);
  const lines: string[] = [];
  if (includeHeader) lines.push(value.columns.join('\t'));
  value.rows.forEach((row) => lines.push(row.join('\t')));
  return lines.join('\n');
}

/** خلاصه‌ی کوتاه برای پیام «چند خانه چسبانده شد» */
export function pasteSummary(grid: string[][]): string {
  const rows = grid.length;
  const columns = grid[0]?.length ?? 0;
  return `${rows} ردیف و ${columns} ستون`;
}
