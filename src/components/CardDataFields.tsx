import type {
  CardBlock,
  CardChartData,
  CardChartKind,
  CardChartLegendPosition,
  CardProgressData,
  CardRadioData,
  CardTableData,
  CardToggleData,
} from '../types';
import { cardId } from '../lib/cardMotion';
import {
  defaultProgressData,
  defaultRadioData,
  defaultToggleData,
  normalizeChartData,
  normalizeProgressData,
  normalizeRadioData,
  normalizeTableData,
  normalizeToggleData,
} from '../lib/cardData';
import { Field, Select, TextInput } from './primitives';
import { PlusIcon, TrashIcon } from './icons';

function SmallNumber({ value, onChange, label, step = 0.1, min, max }: { value: number; onChange: (value: number) => void; label: string; step?: number; min?: number; max?: number }) {
  return <TextInput aria-label={label} type="number" step={step} min={min} max={max} dir="ltr" value={value} onChange={(event) => { const next = Number(event.target.value); if (Number.isFinite(next)) onChange(next); }} />;
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="card-data-check"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /> {label}</label>;
}

/** Editable data stays in the block model; point/row/cell IDs are not regenerated on value edits. */
export function CardDataFields({ block, onChange }: { block: CardBlock; onChange: (patch: Partial<CardBlock>) => void }) {
  if (block.kind === 'radio') {
    const radio = normalizeRadioData(block.radio ?? defaultRadioData());
    const patch = (next: CardRadioData) => onChange({ radio: next });
    const updateOption = (index: number, patchValue: Partial<CardRadioData['options'][number]>) => patch({
      ...radio,
      options: radio.options.map((entry, entryIndex) => entryIndex === index ? { ...entry, ...patchValue } : entry),
    });
    return (
      <div className="card-data-fields">
        <Field label="نام گروه"><TextInput value={radio.name ?? ''} onChange={(event) => patch({ ...radio, name: event.target.value })} /></Field>
        {radio.options.map((option, index) => (
          <div className="card-data-point" key={option.id} dir="ltr">
            <span title={option.id}>{option.id}</span>
            <TextInput aria-label={`radio label ${index + 1}`} value={option.label} onChange={(event) => updateOption(index, { label: event.target.value })} />
            <TextInput aria-label={`radio value ${index + 1}`} value={option.value} onChange={(event) => updateOption(index, { value: event.target.value })} />
            <CheckField label="غیرفعال" checked={option.disabled ?? false} onChange={(disabled) => updateOption(index, { disabled })} />
            <button type="button" className="icon-btn icon-btn-danger" aria-label={`حذف گزینه ${index + 1}`} onClick={() => patch({
              ...radio,
              options: radio.options.filter((_, optionIndex) => optionIndex !== index),
              ...(radio.selectedId === option.id ? { selectedId: null } : {}),
            })}><TrashIcon size={12} /></button>
          </div>
        ))}
        <button type="button" className="soft-btn" onClick={() => patch({ ...radio, options: [...radio.options, { id: cardId('radio-option'), label: `گزینه ${radio.options.length + 1}`, value: `option-${radio.options.length + 1}` }] })}><PlusIcon size={12} /> گزینه</button>
        <Field label="گزینه انتخاب‌شده">
          <Select value={radio.selectedId ?? ''} onChange={(event) => patch({ ...radio, selectedId: event.target.value || null })} aria-label="گزینه انتخاب‌شده رادیو">
            <option value="">هیچکدام</option>
            {radio.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </Select>
        </Field>
        <CheckField label="انتخاب‌شده (برای radio تک)" checked={radio.checked ?? false} onChange={(checked) => patch({ ...radio, checked })} />
        <Field label="جهت گزینه‌ها">
          <Select value={radio.orientation ?? 'vertical'} onChange={(event) => patch({ ...radio, orientation: event.target.value as CardRadioData['orientation'] })} aria-label="جهت گزینه‌های رادیو">
            <option value="vertical">عمودی</option><option value="horizontal">افقی</option>
          </Select>
        </Field>
        <CheckField label="غیرفعال" checked={radio.disabled ?? false} onChange={(disabled) => patch({ ...radio, disabled })} />
      </div>
    );
  }

  if (block.kind === 'toggle') {
    const toggle = normalizeToggleData(block.toggle ?? defaultToggleData());
    const patch = (next: CardToggleData) => onChange({ toggle: next });
    return (
      <div className="card-data-fields">
        <CheckField label="روشن" checked={toggle.on} onChange={(on) => patch({ ...toggle, on })} />
        <Field label="برچسب"><TextInput value={toggle.label ?? ''} onChange={(event) => patch({ ...toggle, label: event.target.value })} /></Field>
        <Field label="اندازه">
          <Select value={toggle.size ?? 'medium'} onChange={(event) => patch({ ...toggle, size: event.target.value as CardToggleData['size'] })} aria-label="اندازه سوئیچ">
            <option value="small">کوچک</option><option value="medium">متوسط</option><option value="large">بزرگ</option>
          </Select>
        </Field>
        <CheckField label="غیرفعال" checked={toggle.disabled ?? false} onChange={(disabled) => patch({ ...toggle, disabled })} />
      </div>
    );
  }

  if (block.kind === 'progress') {
    const progress = normalizeProgressData(block.progress ?? defaultProgressData());
    const patch = (next: CardProgressData) => onChange({ progress: next });
    return (
      <div className="card-data-fields">
        <div className="card-builder-grid">
          <Field label="حداقل"><SmallNumber label="حداقل progress" value={progress.min} onChange={(min) => patch({ ...progress, min })} /></Field>
          <Field label="حداکثر"><SmallNumber label="حداکثر progress" value={progress.max} onChange={(max) => patch({ ...progress, max })} /></Field>
          <Field label="مقدار"><SmallNumber label="مقدار progress" value={progress.value} onChange={(value) => patch({ ...progress, value })} /></Field>
          <Field label="قدم ویرایش"><SmallNumber label="قدم progress" min={0.0001} step={0.1} value={progress.step ?? 1} onChange={(step) => patch({ ...progress, step: Math.max(0.0001, step) })} /></Field>
        </div>
        <Field label="برچسب"><TextInput value={progress.label ?? ''} onChange={(event) => patch({ ...progress, label: event.target.value })} /></Field>
        <Field label="واحد"><TextInput value={progress.unit ?? ''} onChange={(event) => patch({ ...progress, unit: event.target.value })} /></Field>
        <CheckField label="نمایش مقدار" checked={progress.showValue ?? true} onChange={(showValue) => patch({ ...progress, showValue })} />
        <CheckField label="حالت نامشخص" checked={progress.indeterminate ?? false} onChange={(indeterminate) => patch({ ...progress, indeterminate })} />
        <Field label="جهت پرشدن">
          <Select value={progress.direction ?? 'ltr'} onChange={(event) => patch({ ...progress, direction: event.target.value as CardProgressData['direction'] })} aria-label="جهت progress">
            <option value="ltr">چپ به راست</option><option value="rtl">راست به چپ</option>
          </Select>
        </Field>
      </div>
    );
  }

  if (block.kind === 'chart') {
    const chart: CardChartData = normalizeChartData(block.chart ?? { kind: 'bar', points: [] });
    const patch = (next: CardChartData) => onChange({ chart: next });
    const patchChart = (patchValue: Partial<CardChartData>) => {
      const nextKind = patchValue.kind ?? chart.kind;
      const wasRadial = chart.kind === 'pie' || chart.kind === 'donut';
      const willBeRadial = nextKind === 'pie' || nextKind === 'donut';
      const radialDefaults = !wasRadial && willBeRadial ? {
        showLegend: true,
        legendPosition: 'right' as const,
        startAngle: -90,
        clockwise: true,
        gapAngle: 0,
        ...(nextKind === 'donut' ? { holeRatio: 0.55 } : {}),
      } : {};
      patch({ ...chart, ...radialDefaults, ...patchValue });
    };
    const isRadial = chart.kind === 'pie' || chart.kind === 'donut';
    return (
      <div className="card-data-fields">
        <Field label="نوع نمودار">
          <Select value={chart.kind} onChange={(event) => patchChart({ kind: event.target.value as CardChartKind })} aria-label="نوع نمودار کارت">
            <option value="bar">بار</option><option value="line">خط</option><option value="donut">دونات</option><option value="pie">پای</option>
          </Select>
        </Field>
        <Field label="واحد"><TextInput value={chart.unit ?? ''} onChange={(event) => patchChart({ unit: event.target.value })} /></Field>
        {chart.points.map((point, index) => (
          <div className="card-data-point" key={point.id} dir="ltr">
            <span title={point.id}>{point.id}</span>
            <TextInput aria-label={`label ${index + 1}`} value={point.label} onChange={(event) => patchChart({ points: chart.points.map((entry, i) => i === index ? { ...entry, label: event.target.value } : entry) })} />
            <SmallNumber label={`value ${index + 1}`} value={point.value} onChange={(value) => patchChart({ points: chart.points.map((entry, i) => i === index ? { ...entry, value } : entry) })} />
            <input aria-label={`color ${index + 1}`} type="color" value={/^#[0-9a-f]{6}$/i.test(point.color ?? '') ? point.color : '#4f8ef7'} onChange={(event) => patchChart({ points: chart.points.map((entry, i) => i === index ? { ...entry, color: event.target.value } : entry) })} />
            <button type="button" className="icon-btn icon-btn-danger" aria-label={`حذف نقطه ${index + 1}`} onClick={() => patchChart({ points: chart.points.filter((_, i) => i !== index) })}><TrashIcon size={12} /></button>
          </div>
        ))}
        <button type="button" className="soft-btn" onClick={() => patchChart({ points: [...chart.points, { id: cardId('chart-point'), label: `داده ${chart.points.length + 1}`, value: 1 }] })}><PlusIcon size={12} /> نقطه داده</button>
        {isRadial ? (
          <details className="card-data-advanced">
            <summary>تنظیمات پای / دونات</summary>
            <CheckField label="نمایش راهنما" checked={chart.showLegend ?? true} onChange={(showLegend) => patchChart({ showLegend })} />
            <Field label="جای راهنما">
              <Select value={chart.legendPosition ?? 'right'} onChange={(event) => patchChart({ legendPosition: event.target.value as CardChartLegendPosition })} aria-label="جای راهنمای نمودار">
                <option value="right">راست</option><option value="left">چپ</option><option value="top">بالا</option><option value="bottom">پایین</option><option value="none">بدون راهنما</option>
              </Select>
            </Field>
            <CheckField label="نمایش برچسب‌ها" checked={chart.showLabels ?? false} onChange={(showLabels) => patchChart({ showLabels })} />
            <CheckField label="نمایش مقادیر" checked={chart.showValues ?? false} onChange={(showValues) => patchChart({ showValues })} />
            <CheckField label="نمایش درصدها" checked={chart.showPercentages ?? false} onChange={(showPercentages) => patchChart({ showPercentages })} />
            <div className="card-builder-grid">
              <Field label="زاویه شروع"><SmallNumber label="زاویه شروع" value={chart.startAngle ?? -90} onChange={(startAngle) => patchChart({ startAngle })} /></Field>
              <Field label="فاصله بخش‌ها"><SmallNumber label="فاصله بخش‌ها" value={chart.gapAngle ?? 0} onChange={(gapAngle) => patchChart({ gapAngle })} /></Field>
              {chart.kind === 'donut' ? <Field label="نسبت حفره"><SmallNumber label="نسبت حفره" step={0.05} value={chart.holeRatio ?? 0.55} onChange={(holeRatio) => patchChart({ holeRatio })} /></Field> : null}
            </div>
            <CheckField label="ساعت‌گرد" checked={chart.clockwise ?? true} onChange={(clockwise) => patchChart({ clockwise })} />
            <Field label="برچسب مرکز"><TextInput value={chart.centerLabel ?? ''} onChange={(event) => patchChart({ centerLabel: event.target.value })} /></Field>
          </details>
        ) : null}
      </div>
    );
  }

  if (block.kind === 'table') {
    const table: CardTableData = block.table ? normalizeTableData(block.table) : { columns: [], rows: [] };
    const patch = (next: CardTableData) => onChange({ table: next });
    const updateCell = (row: number, column: number, value: string) => patch({
      ...table,
      rows: table.rows.map((entry, r) => r === row ? entry.map((cell, c) => c === column ? value : cell) : entry),
    });
    return (
      <div className="card-data-fields">
        <Field label="caption"><TextInput value={table.caption ?? ''} onChange={(event) => patch({ ...table, caption: event.target.value })} /></Field>
        <label className="card-data-check"><input type="checkbox" checked={table.zebra !== false} onChange={(event) => patch({ ...table, zebra: event.target.checked })} /> ردیف‌های شطرنجی</label>
        <Field label="ستون‌ها (با ویرگول جدا کنید)"><TextInput value={table.columns.join('، ')} onChange={(event) => {
          const columns = event.target.value.split(/[,،]/).map((entry) => entry.trim());
          patch({ ...table, columns, rows: table.rows.map((row) => Array.from({ length: columns.length }, (_, index) => row[index] ?? '')), cellIds: table.rows.map((_, rowIndex) => Array.from({ length: columns.length }, (_, index) => table.cellIds?.[rowIndex]?.[index] ?? `table-cell-${rowIndex + 1}-${index + 1}`)) });
        }} /></Field>
        <div className="card-data-table" dir="rtl">
          {table.rows.map((row, rowIndex) => (
            <div className="card-data-table-row" key={table.rowIds?.[rowIndex] ?? rowIndex}>
              <span title={table.rowIds?.[rowIndex]}>{table.rowIds?.[rowIndex] ?? `row ${rowIndex + 1}`}</span>
              {row.map((cell, columnIndex) => <TextInput key={table.cellIds?.[rowIndex]?.[columnIndex] ?? columnIndex} aria-label={`row ${rowIndex + 1} column ${columnIndex + 1}`} value={cell} onChange={(event) => updateCell(rowIndex, columnIndex, event.target.value)} />)}
              <button type="button" className="icon-btn icon-btn-danger" aria-label={`حذف ردیف ${rowIndex + 1}`} onClick={() => patch({ ...table, rows: table.rows.filter((_, index) => index !== rowIndex), rowIds: table.rowIds?.filter((_, index) => index !== rowIndex), cellIds: table.cellIds?.filter((_, index) => index !== rowIndex) })}><TrashIcon size={12} /></button>
            </div>
          ))}
        </div>
        <div className="card-data-actions">
          <button type="button" className="soft-btn" onClick={() => patch({ ...table, rows: [...table.rows, Array.from({ length: table.columns.length }, () => '')], rowIds: [...(table.rowIds ?? []), cardId('table-row')], cellIds: [...(table.cellIds ?? []), Array.from({ length: table.columns.length }, () => cardId('table-cell'))] })}><PlusIcon size={12} /> ردیف</button>
          <button type="button" className="soft-btn" onClick={() => {
            const columns = [...table.columns, `ستون ${table.columns.length + 1}`];
            patch({ ...table, columns, rows: table.rows.map((row) => [...row, '']), cellIds: table.rows.map((row, index) => [...(table.cellIds?.[index] ?? []), cardId('table-cell')]) });
          }}><PlusIcon size={12} /> ستون</button>
        </div>
      </div>
    );
  }

  return null;
}
