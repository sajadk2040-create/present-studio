import { useEffect, useRef, useState } from 'react';
import type { TableData } from '../types';
import { normalizeTable } from '../lib/timeline';
import { normalizeTableData } from '../lib/cardData';
import {
  addTableColumn,
  addTableRow,
  CARD_TABLE_LIMITS,
  pasteTableData,
  removeTableColumn,
  removeTableRow,
  SCENE_TABLE_LIMITS,
  updateTableCell,
  updateTableColumn,
  type TableEditLimits,
} from '../lib/tableEditing';
import { parseTablePaste, pasteSummary } from '../lib/tablePaste';

export interface CanvasTableEditorAnchor {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CanvasTableEditorProps {
  table: TableData;
  onChange: (table: TableData) => void;
  onClose: (reason: 'done' | 'cancel') => void;
  anchor: CanvasTableEditorAnchor;
  initialRow?: number;
  initialColumn?: number;
  initialHeader?: boolean;
  variant?: 'scene' | 'card';
  limits?: TableEditLimits;
  onUndo?: () => void;
  onRedo?: () => void;
}

function copyTable(table: TableData): TableData {
  const candidate = table as TableData & { rowIds?: string[]; cellIds?: string[][] };
  return {
    ...candidate,
    columns: [...candidate.columns],
    rows: candidate.rows.map((row) => [...row]),
    ...(candidate.rowIds ? { rowIds: [...candidate.rowIds] } : {}),
    ...(candidate.cellIds ? { cellIds: candidate.cellIds.map((row) => [...row]) } : {}),
  };
}

function inputKey(row: number, column: number, header = false): string {
  return header ? `header-${column}` : `cell-${row}-${column}`;
}

/**
 * Direct table editing surface used by both the scene Stage and Card Canvas.
 * The canvas remains the source of truth: every keystroke is emitted to the
 * project immediately, while this component keeps a local draft so spaces and
 * a newly-created blank row are not lost between React renders.
 */
export function CanvasTableEditor({
  table,
  onChange,
  onClose,
  anchor,
  initialRow = 0,
  initialColumn = 0,
  initialHeader = false,
  variant = 'scene',
  limits,
  onUndo,
  onRedo,
}: CanvasTableEditorProps) {
  const [draft, setDraft] = useState<TableData>(() => copyTable(table));
  const initial = useRef<TableData>(copyTable(table));
  const emitted = useRef<TableData | null>(null);
  const [focusKey, setFocusKey] = useState(() => inputKey(initialRow, initialColumn, initialHeader));
  const [notice, setNotice] = useState('');
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const resolvedLimits = limits ?? (variant === 'card' ? CARD_TABLE_LIMITS : SCENE_TABLE_LIMITS);
  const minColumns = resolvedLimits.minColumns ?? (variant === 'card' ? 1 : 2);

  // An inspector or an undo operation can replace the model while the editor
  // is open.  Do not overwrite our own just-emitted draft with a stale prop.
  useEffect(() => {
    if (table === emitted.current) return;
    setDraft(copyTable(table));
  }, [table]);

  const emit = (next: TableData) => {
    emitted.current = next;
    setDraft(next);
    onChange(next);
  };

  const finish = (reason: 'done' | 'cancel') => {
    const next = reason === 'cancel'
      ? initial.current
      : variant === 'card'
        ? normalizeTableData(draft)
        : normalizeTable(draft);
    emitted.current = next;
    setDraft(next);
    onChange(next);
    onClose(reason);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  const undoRef = useRef(onUndo);
  undoRef.current = onUndo;
  const redoRef = useRef(onRedo);
  redoRef.current = onRedo;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const input = inputs.current.get(focusKey);
      input?.focus({ preventScroll: true });
      input?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusKey, draft.columns.length, draft.rows.length]);

  const focusInput = (key: string) => setFocusKey(key);
  const allKeys = () => [
    ...draft.columns.map((_, column) => inputKey(0, column, true)),
    ...draft.rows.flatMap((_, row) => draft.columns.map((__, column) => inputKey(row, column))),
  ];

  const paste = (event: React.ClipboardEvent<HTMLInputElement>, row: number, column: number, header: boolean) => {
    const text = event.clipboardData.getData('text/plain');
    const grid = parseTablePaste(text, resolvedLimits);
    if (!grid.length) return;
    if (grid.length === 1 && grid[0].length === 1 && !/[\t\n]/.test(text)) return;
    event.preventDefault();
    const next = pasteTableData(draft, grid, header ? 0 : row, column, resolvedLimits);
    emit(next);
    setNotice(`${pasteSummary(grid)} از اکسل/گوگل‌شیت چسبانده شد.`);
    window.setTimeout(() => setNotice(''), 2400);
  };

  const addRow = () => {
    const next = addTableRow(draft, resolvedLimits);
    if (next === draft) return;
    emit(next);
    setFocusKey(inputKey(next.rows.length - 1, 0));
  };
  const removeRow = (row: number) => {
    const next = removeTableRow(draft, row);
    if (next === draft) return;
    emit(next);
    const targetRow = Math.min(row, next.rows.length - 1);
    setFocusKey(targetRow >= 0 ? inputKey(targetRow, 0) : inputKey(0, 0, true));
  };
  const addColumn = () => {
    const next = addTableColumn(draft, resolvedLimits);
    if (next === draft) return;
    emit(next);
    setFocusKey(inputKey(0, next.columns.length - 1, true));
  };
  const removeColumn = (column: number) => {
    const next = removeTableColumn(draft, column, resolvedLimits);
    if (next === draft) return;
    emit(next);
    setFocusKey(inputKey(0, Math.min(column, next.columns.length - 1), true));
  };

  const width = Math.min(94, Math.max(variant === 'card' ? 48 : 44, anchor.width));
  const left = Math.min(99 - width, Math.max(1, anchor.left - (width - anchor.width) / 2));
  const top = Math.min(76, Math.max(1, anchor.top));
  const gridTemplateColumns = `28px 28px repeat(${Math.max(1, draft.columns.length)}, minmax(64px, 1fr))`;

  return (
    <div
      className={`canvas-table-editor canvas-table-editor-${variant}`}
      data-testid="canvas-table-editor"
      role="dialog"
      aria-label="ویرایش مستقیم جدول روی بوم"
      style={{ left: `${left}%`, top: `${top}%`, width: `${width}%` }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onPointerCancel={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          finishRef.current('cancel');
          return;
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
          event.preventDefault();
          event.stopPropagation();
          finishRef.current('done');
          if (event.shiftKey) redoRef.current?.();
          else undoRef.current?.();
          return;
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
          event.preventDefault();
          event.stopPropagation();
          finishRef.current('done');
          redoRef.current?.();
          return;
        }
        if (event.key === 'Enter' && target.matches('input[data-table-input]')) {
          event.preventDefault();
          event.stopPropagation();
          finishRef.current('done');
          return;
        }
        if (event.key === 'Tab' && target.matches('input[data-table-input]')) {
          event.preventDefault();
          event.stopPropagation();
          const keys = allKeys();
          const current = keys.indexOf((target as HTMLInputElement).dataset.tableKey ?? '');
          if (current < 0 || !keys.length) return;
          const next = (current + (event.shiftKey ? -1 : 1) + keys.length) % keys.length;
          setFocusKey(keys[next]);
        }
      }}
    >
      <header className="canvas-table-editor-head">
        <strong>ویرایش جدول روی بوم</strong>
        <span>{draft.columns.length} ستون · {draft.rows.length} ردیف</span>
        <button type="button" className="canvas-table-editor-close" aria-label="بستن ویرایشگر جدول" onClick={() => finish('done')}>✕</button>
      </header>
      <div className="canvas-table-editor-scroll">
        <div className="canvas-table-editor-grid" role="grid" aria-label="خانه‌ها و سرستون‌های جدول" style={{ gridTemplateColumns }}>
          <div className="canvas-table-editor-corner" aria-hidden="true" />
          <div className="canvas-table-editor-corner" aria-hidden="true" />
          {draft.columns.map((column, columnIndex) => (
            <div className="canvas-table-editor-header-cell" role="columnheader" key={`header-${columnIndex}`}>
              <input
                ref={(node) => { if (node) inputs.current.set(inputKey(0, columnIndex, true), node); else inputs.current.delete(inputKey(0, columnIndex, true)); }}
                data-table-input="true"
                data-table-key={inputKey(0, columnIndex, true)}
                data-testid={`canvas-table-header-${columnIndex}`}
                aria-label={`سرستون ${columnIndex + 1}`}
                value={column}
                placeholder={`ستون ${columnIndex + 1}`}
                dir="auto"
                onFocus={() => focusInput(inputKey(0, columnIndex, true))}
                onChange={(event) => emit(updateTableColumn(draft, columnIndex, event.target.value))}
                onPaste={(event) => paste(event, 0, columnIndex, true)}
              />
              <button
                type="button"
                className="canvas-table-editor-remove canvas-table-editor-column-handle"
                aria-label={`حذف ستون ${columnIndex + 1}`}
                data-testid={`canvas-table-remove-column-${columnIndex}`}
                disabled={draft.columns.length <= minColumns}
                title="حذف ستون"
                onClick={() => removeColumn(columnIndex)}
              >×</button>
            </div>
          ))}
          {draft.rows.map((row, rowIndex) => (
            <div className="canvas-table-editor-row" role="row" key={`row-${rowIndex}`} style={{ gridColumn: '1 / -1', gridTemplateColumns }}>
              <span className="canvas-table-editor-index">{rowIndex + 1}</span>
              <button
                type="button"
                className="canvas-table-editor-remove canvas-table-editor-row-handle"
                aria-label={`حذف ردیف ${rowIndex + 1}`}
                data-testid={`canvas-table-remove-row-${rowIndex}`}
                title="حذف ردیف"
                onClick={() => removeRow(rowIndex)}
              >×</button>
              {row.map((cell, columnIndex) => (
                <input
                  key={`cell-${rowIndex}-${columnIndex}`}
                  ref={(node) => { if (node) inputs.current.set(inputKey(rowIndex, columnIndex), node); else inputs.current.delete(inputKey(rowIndex, columnIndex)); }}
                  data-table-input="true"
                  data-table-key={inputKey(rowIndex, columnIndex)}
                  data-testid={`canvas-table-cell-${rowIndex}-${columnIndex}`}
                  aria-label={`ردیف ${rowIndex + 1} ستون ${columnIndex + 1}`}
                  value={cell}
                  placeholder="…"
                  dir="auto"
                  onFocus={() => focusInput(inputKey(rowIndex, columnIndex))}
                  onChange={(event) => emit(updateTableCell(draft, rowIndex, columnIndex, event.target.value))}
                  onPaste={(event) => paste(event, rowIndex, columnIndex, false)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="canvas-table-editor-tools">
        <button type="button" className="soft-btn" data-testid="canvas-table-add-row" onClick={addRow} disabled={draft.rows.length >= (resolvedLimits.maxRows ?? 12)}>+ ردیف</button>
        <button type="button" className="soft-btn" data-testid="canvas-table-add-column" onClick={addColumn} disabled={draft.columns.length >= (resolvedLimits.maxColumns ?? 6)}>+ ستون</button>
        <input
          className="canvas-table-editor-caption"
          aria-label="یادداشت زیر جدول"
          data-testid="canvas-table-caption"
          value={draft.caption ?? ''}
          placeholder="یادداشت زیر جدول (اختیاری)"
          dir="auto"
          onChange={(event) => emit({ ...draft, caption: event.target.value })}
        />
      </div>
      {notice ? <p className="canvas-table-editor-notice" role="status">{notice}</p> : null}
      <footer className="canvas-table-editor-note">Tab/Shift+Tab جابه‌جایی · Enter ذخیره · Esc لغو · Ctrl+V از اکسل/شیت</footer>
    </div>
  );
}
