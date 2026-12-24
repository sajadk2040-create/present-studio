/**
 * ویرایشگر جدول صحنه — از ۱٫۷۱٫۰.
 *
 * ستون‌ها و ردیف‌ها با دکمه‌های افزودن/حذف و خانه‌های متنی ویرایش می‌شوند.
 * همه‌ی تغییرها از `normalizeTable` رد می‌شوند تا هرگز جدول ناهم‌اندازه در
 * پروژه ذخیره نشود.
 */
import { useState } from 'react';
import { normalizeTable, toFa } from '../lib/timeline';
import { applyTablePaste, parseTablePaste, pasteSummary, tableToTsv } from '../lib/tablePaste';
import type { TableData } from '../types';
import { CloseIcon, PlusIcon } from './icons';
import { Field, Select, TextInput, Toggle } from './primitives';

const MAX_COLUMNS = 6;
const MAX_ROWS = 12;

interface TableEditorProps {
  table: TableData;
  onChange: (table: TableData) => void;
}

export function TableEditor({ table, onChange }: TableEditorProps) {
  const value = normalizeTable(table);
  const [notice, setNotice] = useState('');
  const patch = (partial: Partial<TableData>) => onChange(normalizeTable({ ...value, ...partial }));

  /** چسباندن از اکسل/شیت: از همان خانه‌ای که کلیک شده، شبکه پر می‌شود */
  const pasteFromClipboard = (text: string, rowIndex = 0, columnIndex = 0) => {
    const grid = parseTablePaste(text);
    if (!grid.length) return false;
    onChange(applyTablePaste(value, grid, rowIndex, columnIndex));
    setNotice(`${pasteSummary(grid)} از حافظه چسبانده شد.`);
    window.setTimeout(() => setNotice(''), 2600);
    return true;
  };

  const copyTable = () => {
    void navigator.clipboard?.writeText(tableToTsv(value)).then(
      () => {
        setNotice('جدول به‌صورت متن تب‌دار رونوشت شد؛ در اکسل هم می‌چسبد.');
        window.setTimeout(() => setNotice(''), 2600);
      },
      () => {
        setNotice('رونوشت ممکن نشد؛ مرورگر اجازه‌ی دسترسی به حافظه را نداد.');
        window.setTimeout(() => setNotice(''), 3200);
      },
    );
  };

  const setCell = (rowIndex: number, columnIndex: number, text: string) => {
    const rows = value.rows.map((row, index) =>
      index === rowIndex ? row.map((cell, col) => (col === columnIndex ? text : cell)) : row,
    );
    patch({ rows });
  };

  const setColumn = (columnIndex: number, text: string) => {
    patch({ columns: value.columns.map((column, index) => (index === columnIndex ? text : column)) });
  };

  const addColumn = () => {
    if (value.columns.length >= MAX_COLUMNS) return;
    patch({
      columns: [...value.columns, `ستون ${toFa(value.columns.length + 1)}`],
      rows: value.rows.map((row) => [...row, '']),
    });
  };

  const removeColumn = (columnIndex: number) => {
    if (value.columns.length <= 2) return;
    patch({
      columns: value.columns.filter((_, index) => index !== columnIndex),
      rows: value.rows.map((row) => row.filter((_, index) => index !== columnIndex)),
    });
  };

  const addRow = () => {
    if (value.rows.length >= MAX_ROWS) return;
    patch({ rows: [...value.rows, value.columns.map(() => '')] });
  };

  const removeRow = (rowIndex: number) => {
    patch({
      rows: value.rows.filter((_, index) => index !== rowIndex),
      emphasizeRow: null,
    });
  };

  return (
    <div className="table-editor">
      <div className="table-editor-head">
        <span>جدول</span>
        <span className="notes-field-hint">
          {toFa(value.columns.length)} ستون · {toFa(value.rows.length)} ردیف
        </span>
      </div>
      <div className="table-editor-tools">
        <button
          type="button"
          className="chip-btn"
          onClick={() => {
            void navigator.clipboard?.readText().then(
              (text) => {
                if (!pasteFromClipboard(text)) setNotice('متنی در حافظه نبود.');
                window.setTimeout(() => setNotice(''), 2400);
              },
              () => setNotice('مرورگر اجازه‌ی خواندن حافظه را نداد؛ Ctrl+V بزنید.'),
            );
          }}
          title="خواندن متن تب‌دار از حافظه و پر کردن جدول از خانه‌ی اول"
        >
          چسباندن از حافظه
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={copyTable}
          title="ستون‌ها و ردیف‌ها را با تب کپی می‌کند تا در اکسل/شیت بچسبد"
        >
          رونوشت جدول
        </button>
        <span className="table-editor-hint">
          از اکسل یا گوگل‌شیت بریزید: خانه‌ی وسط را انتخاب کنید و Ctrl+V بزنید
        </span>
      </div>
      {notice ? <p className="table-editor-notice">{notice}</p> : null}

      <div className="table-editor-columns">
        {value.columns.map((column, columnIndex) => (
          <div className="table-editor-column" key={`col-${columnIndex}`}>
            <TextInput
              value={column}
              placeholder={`ستون ${toFa(columnIndex + 1)}`}
              onChange={(event) => setColumn(columnIndex, event.target.value)}
              onPaste={(event) => {
                const text = event.clipboardData?.getData('text/plain') ?? '';
                if (!/[\t\n]/.test(text)) return;
                if (pasteFromClipboard(text, 0, columnIndex)) event.preventDefault();
              }}
            />
            <button
              type="button"
              className="icon-btn table-editor-remove"
              onClick={() => removeColumn(columnIndex)}
              disabled={value.columns.length <= 2}
              aria-label={`حذف ستون ${toFa(columnIndex + 1)}`}
              title="حذف ستون"
            >
              <CloseIcon size={13} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="chip-btn"
          onClick={addColumn}
          disabled={value.columns.length >= MAX_COLUMNS}
          title={`حداکثر ${toFa(MAX_COLUMNS)} ستون`}
        >
          <PlusIcon size={12} /> ستون
        </button>
      </div>

      <div className="table-editor-rows">
        {value.rows.map((row, rowIndex) => (
          <div
            className={`table-editor-row${value.emphasizeRow === rowIndex ? ' is-emphasized' : ''}`}
            key={`row-${rowIndex}`}
          >
            <span className="table-editor-index">{toFa(rowIndex + 1)}</span>
            {row.map((cell, columnIndex) => (
              <TextInput
                key={`cell-${rowIndex}-${columnIndex}`}
                value={cell}
                placeholder="…"
                onChange={(event) => setCell(rowIndex, columnIndex, event.target.value)}
                onPaste={(event) => {
                  const text = event.clipboardData?.getData('text/plain') ?? '';
                  if (!/[\t\n]/.test(text)) return;
                  if (pasteFromClipboard(text, rowIndex, columnIndex)) event.preventDefault();
                }}
              />
            ))}
            <button
              type="button"
              className="icon-btn table-editor-remove"
              onClick={() => removeRow(rowIndex)}
              aria-label={`حذف ردیف ${toFa(rowIndex + 1)}`}
              title="حذف ردیف"
            >
              <CloseIcon size={13} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="chip-btn"
          onClick={addRow}
          disabled={value.rows.length >= MAX_ROWS}
          title={`حداکثر ${toFa(MAX_ROWS)} ردیف`}
        >
          <PlusIcon size={12} /> ردیف
        </button>
      </div>

      <Field label="یادداشت زیر جدول" hint="منبع، واحد یا توضیح کوتاه">
        <TextInput
          value={value.caption ?? ''}
          placeholder="منبع: سامانه‌ی عملیات"
          onChange={(event) => patch({ caption: event.target.value })}
        />
      </Field>

      <div className="field-grid">
        <Field label="ردیف برجسته">
          <Select
            value={value.emphasizeRow === undefined ? 'none' : String(value.emphasizeRow)}
            onChange={(event) =>
              patch({ emphasizeRow: event.target.value === 'none' ? null : Number(event.target.value) })
            }
          >
            <option value="none">هیچ‌کدام</option>
            {value.rows.map((_, index) => (
              <option key={`emph-${index}`} value={index}>
                ردیف {toFa(index + 1)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="table-editor-toggle">
          <Toggle
            label="ردیف‌های یک‌درمیان"
            checked={value.zebra !== false}
            onChange={(zebra) => patch({ zebra })}
          />
        </div>
      </div>
    </div>
  );
}
