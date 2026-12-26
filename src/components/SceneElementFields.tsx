import type { ReactNode } from 'react';
import type {
  CardBlock,
  CardChartData,
  CardChartPoint,
  CardRadioData,
  CardRadioOption,
} from '../types';
import { cardId } from '../lib/cardMotion';
import { withCollectionTransitions } from '../lib/elementMotion';
import {
  canOverrideElementField,
  elementConfigFieldError,
  elementConfigForBlock,
  elementConfigWarnings,
  elementPackageForBlock,
  type ElementConfigField,
  type ElementPackage,
} from '../lib/elementPackages';
import { Field, Select, TextInput } from './primitives';
import { PlusIcon, TrashIcon } from './icons';

/**
 * Scene-only element form. It is intentionally driven by the package schema,
 * so each element keeps its own fields and override permissions.
 */
export function SceneElementFields({
  block,
  at = 0,
  onChange,
}: {
  block: CardBlock;
  at?: number;
  onChange: (patch: Partial<CardBlock>) => void;
}) {
  const pkg: ElementPackage | undefined = elementPackageForBlock(block);
  const config = elementConfigForBlock(block);
  if (!pkg || !config) return null;
  const values = config as unknown as Record<string, unknown>;
  const property = block.kind === 'chart' ? 'chart' : block.kind;
  const update = (next: Record<string, unknown>) => {
    const nextBlock = { ...block, [property]: next } as CardBlock;
    const transitioned = withCollectionTransitions(block, nextBlock, at);
    const patch = { [property]: next } as unknown as Partial<CardBlock>;
    // Keep only a real collection diff in the patch.  The parent removes
    // reusable history before storing this as a scene-local override.
    if (transitioned !== nextBlock) patch.collectionTransitions = transitioned.collectionTransitions;
    onChange(patch);
  };
  const updateField = (field: ElementConfigField, value: unknown) => update({ ...values, [field.id]: value });
  const enabled = (field: ElementConfigField) => canOverrideElementField(pkg.id, field.id, 'scene');

  const renderCollection = (field: ElementConfigField): ReactNode => {
    const allowed = enabled(field);
    const radio = block.kind === 'radio' ? config as CardRadioData : null;
    const chart = block.kind === 'chart' ? config as CardChartData : null;
    const items: Array<CardRadioOption | CardChartPoint> = radio?.options ?? chart?.points ?? [];
    const updateItems = (next: Array<CardRadioOption | CardChartPoint>) => update({ ...values, [field.id]: next });
    const updateItem = (id: string, patch: Record<string, unknown>) => updateItems(items.map((item) => item.id === id ? { ...item, ...patch } : item));
    const addItem = () => {
      if (radio) {
        updateItems([...items, { id: cardId('radio-option'), label: `گزینه ${items.length + 1}`, value: `option-${items.length + 1}` }]);
      } else {
        updateItems([...items, { id: cardId('chart-point'), label: `داده ${items.length + 1}`, value: 1 }]);
      }
    };
    const removeItem = (id: string) => {
      const next = { ...values, [field.id]: items.filter((item) => item.id !== id) };
      if (radio && radio.selectedId === id) next.selectedId = null;
      update(next);
    };
    return (
      <Field key={field.id} label={`${field.label}${allowed ? '' : ' · قفل شده'}`}>
        <div className="card-data-fields">
          {items.map((item, index) => (
            <div className="card-data-point" key={item.id} dir="ltr">
              <span title={item.id}>{item.id}</span>
              <TextInput aria-label={`${field.label} ${index + 1}`} disabled={!allowed} value={item.label} onChange={(event) => updateItem(item.id, { label: event.target.value })} />
              {radio ? (
                <TextInput aria-label={`value ${index + 1}`} disabled={!allowed} value={item.value} onChange={(event) => updateItem(item.id, { value: event.target.value })} />
              ) : (
                <>
                  <TextInput aria-label={`value ${index + 1}`} disabled={!allowed} type="number" dir="ltr" value={(item as CardChartPoint).value} onChange={(event) => updateItem(item.id, { value: Number(event.target.value) })} />
                  <input aria-label={`color ${index + 1}`} disabled={!allowed} type="color" value={/^#[0-9a-f]{6}$/i.test((item as CardChartPoint).color ?? '') ? (item as CardChartPoint).color : '#4f8ef7'} onChange={(event) => updateItem(item.id, { color: event.target.value })} />
                </>
              )}
              <button type="button" className="icon-btn icon-btn-danger" disabled={!allowed} aria-label={`حذف ${item.id}`} onClick={() => removeItem(item.id)}><TrashIcon size={12} /></button>
            </div>
          ))}
          <button type="button" className="soft-btn" disabled={!allowed} onClick={addItem}><PlusIcon size={12} /> افزودن به {field.label}</button>
        </div>
      </Field>
    );
  };

  const renderScalar = (field: ElementConfigField): ReactNode => {
    const allowed = enabled(field);
    const value = Object.prototype.hasOwnProperty.call(values, field.id)
      ? values[field.id]
      : field.defaultValue;
    let control: ReactNode;
    if (field.type === 'boolean') {
      control = <label className="card-data-check"><input type="checkbox" disabled={!allowed} checked={value === true} onChange={(event) => updateField(field, event.target.checked)} /> {field.label}</label>;
    } else if (field.type === 'select') {
      control = <Select aria-label={field.label} disabled={!allowed} value={String(value ?? '')} onChange={(event) => updateField(field, event.target.value)}>{field.options?.map((option) => <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}</Select>;
    } else if (field.type === 'number') {
      control = <TextInput aria-label={field.label} disabled={!allowed} type="number" dir="ltr" min={field.min} max={field.max} step={field.step} value={Number(value ?? 0)} onChange={(event) => { const next = Number(event.target.value); if (Number.isFinite(next)) updateField(field, next); }} />;
    } else if (field.type === 'color') {
      control = <TextInput aria-label={field.label} disabled={!allowed} dir="ltr" value={String(value ?? '')} onChange={(event) => updateField(field, event.target.value)} />;
    } else {
      control = <TextInput aria-label={field.label} disabled={!allowed} value={String(value ?? '')} onChange={(event) => updateField(field, event.target.value)} />;
    }
    const error = elementConfigFieldError(pkg.id, field.id, value);
    const errorLabel = error === 'out-of-range'
      ? 'مقدار از بازهٔ مجاز خارج است.'
      : error === 'required'
        ? 'این فیلد لازم است.'
        : error
          ? 'نوع یا مقدار این فیلد معتبر نیست.'
          : null;
    return <Field key={field.id} label={`${field.label}${allowed ? '' : ' · قفل شده'}`}>{control}{errorLabel ? <span className="field-hint" role="alert">{errorLabel}</span> : null}</Field>;
  };

  const renderField = (field: ElementConfigField): ReactNode => field.type === 'collection' ? renderCollection(field) : renderScalar(field);
  const basic = pkg.config.filter((field) => !field.advanced);
  const advanced = pkg.config.filter((field) => field.advanced);
  const warnings = elementConfigWarnings(pkg.id, config);
  const warningLabels: Record<string, string> = {
    'progress-domain': 'حداقل و حداکثر progress معتبر نیست.',
    'progress-value': 'مقدار progress بیرون از دامنه است.',
    'radio-selection': 'گزینه انتخاب‌شده در لیست وجود ندارد.',
    'pie-negative': 'مقدار بخش pie نمی‌تواند منفی باشد.',
    'pie-empty': 'pie خالی است یا مجموع مقادیر صفر است.',
  };
  return (
    <div className="card-data-fields" aria-label={`تنظیمات صحنه ${pkg.name}`}>
      {basic.map(renderField)}
      {advanced.length ? <details className="card-data-advanced"><summary>تنظیمات پیشرفته {pkg.name}</summary>{advanced.map(renderField)}</details> : null}
      {warnings.length ? <div className="scene-director-warning" role="alert">{warnings.map((warning) => <p key={warning}>{warningLabels[warning] ?? warning}</p>)}</div> : null}
    </div>
  );
}
