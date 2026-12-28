/**
 * Operations shared by the scene and reusable-card table editors.
 *
 * `TableData` and `CardTableData` intentionally remain different stored
 * models.  These helpers only change their common shape and preserve optional
 * stable row/cell IDs when a card table is edited.  Keeping the operations
 * here makes canvas, inspector and paste behavior use the same rules.
 */
import type { CardTableData, TableData } from '../types';

export interface TableEditLimits {
  minColumns?: number;
  maxColumns?: number;
  maxRows?: number;
}

export const SCENE_TABLE_LIMITS: Required<TableEditLimits> = {
  minColumns: 2,
  maxColumns: 6,
  maxRows: 12,
};

export const CARD_TABLE_LIMITS: Required<TableEditLimits> = {
  minColumns: 1,
  maxColumns: 12,
  maxRows: 64,
};

type TableWithIds = TableData & Partial<Pick<CardTableData, 'rowIds' | 'cellIds'>>;

function limitsWith(value: TableEditLimits | undefined, fallback: Required<TableEditLimits>): Required<TableEditLimits> {
  return {
    minColumns: Math.max(1, Math.floor(value?.minColumns ?? fallback.minColumns)),
    maxColumns: Math.max(1, Math.floor(value?.maxColumns ?? fallback.maxColumns)),
    maxRows: Math.max(0, Math.floor(value?.maxRows ?? fallback.maxRows)),
  };
}

function hasStableIds(table: TableData): table is TableWithIds {
  const candidate = table as TableWithIds;
  return Array.isArray(candidate.rowIds) || Array.isArray(candidate.cellIds);
}

function usedIds(table: TableData): Set<string> {
  const candidate = table as TableWithIds;
  const ids = new Set<string>(candidate.rowIds ?? []);
  candidate.cellIds?.forEach((row) => row.forEach((id) => ids.add(id)));
  return ids;
}

function uniqueId(table: TableData, base: string, used: Set<string>): string {
  let id = base;
  let suffix = 2;
  while (used.has(id)) id = `${base}-${suffix++}`;
  used.add(id);
  return id;
}

function copyTable<T extends TableData>(table: T, patch: Partial<TableWithIds>): T {
  return { ...table, ...patch } as T;
}

function rectangularRows(table: TableData): string[][] {
  return table.rows.map((row) => Array.from(
    { length: table.columns.length },
    (_, column) => row[column] ?? '',
  ));
}

/** Change one cell without regenerating any stable IDs. */
export function updateTableCell<T extends TableData>(
  table: T,
  row: number,
  column: number,
  value: string,
): T {
  if (!Number.isInteger(row) || !Number.isInteger(column)) return table;
  if (row < 0 || row >= table.rows.length || column < 0 || column >= table.columns.length) return table;
  const rows = table.rows.map((entry, rowIndex) =>
    rowIndex === row
      ? entry.map((cell, columnIndex) => columnIndex === column ? value : cell)
      : [...entry],
  );
  return copyTable(table, { rows });
}

/** Change a column heading without touching row/cell identity. */
export function updateTableColumn<T extends TableData>(
  table: T,
  column: number,
  value: string,
): T {
  if (!Number.isInteger(column) || column < 0 || column >= table.columns.length) return table;
  return copyTable(table, {
    columns: table.columns.map((entry, index) => index === column ? value : entry),
  });
}

/** Append a blank row, including fresh stable IDs for card tables. */
export function addTableRow<T extends TableData>(
  table: T,
  limits?: TableEditLimits,
): T {
  const resolved = limitsWith(limits, SCENE_TABLE_LIMITS);
  if (table.rows.length >= resolved.maxRows) return table;
  const rows = [...rectangularRows(table), Array.from({ length: table.columns.length }, () => '')];
  if (!hasStableIds(table)) return copyTable(table, { rows });
  const candidate = table as TableWithIds;
  const used = usedIds(table);
  const rowId = uniqueId(table, `table-row-${table.rows.length + 1}`, used);
  const cellIds = candidate.cellIds?.map((row) => [...row]) ?? table.rows.map(() => []);
  while (cellIds.length < table.rows.length) cellIds.push([]);
  cellIds.push(Array.from({ length: table.columns.length }, (_, column) =>
    uniqueId(table, `table-cell-${table.rows.length + 1}-${column + 1}`, used),
  ));
  return copyTable(table, {
    rows,
    rowIds: [...(candidate.rowIds ?? table.rows.map((_, index) => `table-row-${index + 1}`)), rowId],
    cellIds,
  });
}

/** Remove a row and keep the emphasized-row index meaningful. */
export function removeTableRow<T extends TableData>(table: T, row: number): T {
  if (!Number.isInteger(row) || row < 0 || row >= table.rows.length) return table;
  const candidate = table as TableWithIds;
  const emphasizeRow = typeof table.emphasizeRow === 'number'
    ? row === table.emphasizeRow
      ? null
      : row < table.emphasizeRow
        ? table.emphasizeRow - 1
        : table.emphasizeRow
    : table.emphasizeRow;
  return copyTable(table, {
    rows: table.rows.filter((_, index) => index !== row),
    ...(hasStableIds(table) ? {
      rowIds: candidate.rowIds?.filter((_, index) => index !== row),
      cellIds: candidate.cellIds?.filter((_, index) => index !== row),
    } : {}),
    emphasizeRow,
  });
}

/** Append a blank column and extend every row and its stable cell IDs. */
export function addTableColumn<T extends TableData>(
  table: T,
  limits?: TableEditLimits,
): T {
  const resolved = limitsWith(limits, SCENE_TABLE_LIMITS);
  if (table.columns.length >= resolved.maxColumns) return table;
  const column = table.columns.length;
  const columns = [...table.columns, `ستون ${column + 1}`];
  const rows = rectangularRows(table).map((row) => [...row, '']);
  if (!hasStableIds(table)) return copyTable(table, { columns, rows });
  const candidate = table as TableWithIds;
  const used = usedIds(table);
  const cellIds = (candidate.cellIds ?? table.rows.map(() => [])).map((row, rowIndex) => [
    ...row,
    uniqueId(table, `table-cell-${rowIndex + 1}-${column + 1}`, used),
  ]);
  return copyTable(table, { columns, rows, cellIds });
}

/** Remove a column and its cells from every row. */
export function removeTableColumn<T extends TableData>(
  table: T,
  column: number,
  limits?: TableEditLimits,
): T {
  const resolved = limitsWith(limits, SCENE_TABLE_LIMITS);
  if (!Number.isInteger(column) || column < 0 || column >= table.columns.length) return table;
  if (table.columns.length <= resolved.minColumns) return table;
  const candidate = table as TableWithIds;
  return copyTable(table, {
    columns: table.columns.filter((_, index) => index !== column),
    rows: table.rows.map((row) => row.filter((_, index) => index !== column)),
    ...(hasStableIds(table) ? {
      cellIds: candidate.cellIds?.map((row) => row.filter((_, index) => index !== column)),
    } : {}),
  });
}

/**
 * Paste a parsed grid starting at a cell.  Missing rows/columns are created
 * through the same operations as the buttons, so IDs and rectangular rows are
 * preserved instead of being lost by a plain array conversion.
 */
export function pasteTableData<T extends TableData>(
  table: T,
  grid: readonly (readonly string[])[],
  atRow = 0,
  atColumn = 0,
  limits?: TableEditLimits,
): T {
  if (!grid.length || !grid[0]?.length) return table;
  const resolved = limitsWith(limits, SCENE_TABLE_LIMITS);
  const startRow = Math.max(0, Math.min(resolved.maxRows - 1, Math.floor(atRow)));
  const startColumn = Math.max(0, Math.min(resolved.maxColumns - 1, Math.floor(atColumn)));
  let next = table;
  const wantedRows = Math.min(resolved.maxRows, startRow + grid.length);
  while (next.rows.length < wantedRows) {
    const before = next;
    next = addTableRow(next, resolved);
    if (next === before) break;
  }
  const wantedColumns = Math.min(resolved.maxColumns, startColumn + grid[0].length);
  while (next.columns.length < wantedColumns) {
    const before = next;
    next = addTableColumn(next, resolved);
    if (next === before) break;
  }
  grid.forEach((sourceRow, rowOffset) => {
    const row = startRow + rowOffset;
    if (row >= next.rows.length) return;
    sourceRow.forEach((value, columnOffset) => {
      const column = startColumn + columnOffset;
      if (column >= next.columns.length) return;
      next = updateTableCell(next, row, column, value);
    });
  });
  return next;
}

/** A small pure helper for tests and inspectors that need a blank row shape. */
export function blankTableRow(table: TableData): string[] {
  return Array.from({ length: table.columns.length }, () => '');
}
