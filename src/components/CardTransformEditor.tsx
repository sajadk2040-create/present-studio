import type { CardTransform3D } from '../types';
import { normalizeTransform } from '../lib/cardMotion';
import { toFa } from '../lib/timeline';
import { Field, Segmented, Select, Slider, TextInput } from './primitives';

const PIVOTS: Array<{ value: string; label: string; x: number; y: number }> = [
  { value: 'center', label: 'مرکز', x: 0.5, y: 0.5 },
  { value: 'top-left', label: 'گوشهٔ بالا-چپ', x: 0, y: 0 },
  { value: 'top-right', label: 'گوشهٔ بالا-راست', x: 1, y: 0 },
  { value: 'bottom-left', label: 'گوشهٔ پایین-چپ', x: 0, y: 1 },
  { value: 'bottom-right', label: 'گوشهٔ پایین-راست', x: 1, y: 1 },
  { value: 'custom', label: 'مختصات دلخواه', x: 0.5, y: 0.5 },
];

function pivotName(value: CardTransform3D): string {
  const found = PIVOTS.find((pivot) => pivot.value !== 'custom' && Math.abs(pivot.x - value.pivot.x) < 0.001 && Math.abs(pivot.y - value.pivot.y) < 0.001);
  return found?.value ?? 'custom';
}

/** کنترل مشترک چرخشِ کارت و همهٔ بلوک‌ها. */
export function CardTransformEditor({
  value,
  onChange,
  compact = false,
}: {
  value: CardTransform3D;
  onChange: (value: CardTransform3D) => void;
  compact?: boolean;
}) {
  const transform = normalizeTransform(value);
  const patch = (next: Partial<CardTransform3D>) => onChange(normalizeTransform({ ...transform, ...next }));
  const pivot = pivotName(transform);
  return (
    <div className={`card-transform-editor${compact ? ' is-compact' : ''}`}>
      <div className="card-transform-head">
        <span className="field-label">چرخش سه‌بعدی</span>
        <button type="button" className="link-btn" onClick={() => onChange(normalizeTransform({}))}>
          بدون چرخش
        </button>
      </div>
      <Field label="روش چرخش">
        <Segmented
          options={[
            { value: 'euler', label: 'سه محور' },
            { value: 'axis', label: 'یک محور' },
          ]}
          value={transform.mode}
          onChange={(mode) => patch({ mode })}
        />
      </Field>

      {transform.mode === 'euler' ? (
        <div className="card-transform-grid">
          <Slider label="محور X" value={transform.x} min={-180} max={180} step={1} onChange={(x) => patch({ x })} format={(v) => `${toFa(v)}°`} />
          <Slider label="محور Y" value={transform.y} min={-180} max={180} step={1} onChange={(y) => patch({ y })} format={(v) => `${toFa(v)}°`} />
          <Slider label="محور Z" value={transform.z} min={-180} max={180} step={1} onChange={(z) => patch({ z })} format={(v) => `${toFa(v)}°`} />
        </div>
      ) : (
        <div className="card-transform-grid">
          <Field label="محور چرخش">
            <Select value={transform.axis} onChange={(event) => patch({ axis: event.target.value as CardTransform3D['axis'] })}>
              <option value="x">X · افقی</option>
              <option value="y">Y · عمودی</option>
              <option value="z">Z · عمق</option>
              <option value="custom">بردار دلخواه</option>
            </Select>
          </Field>
          <Slider label="زاویه" value={transform.angle} min={-180} max={180} step={1} onChange={(angle) => patch({ angle })} format={(v) => `${toFa(v)}°`} />
          {transform.axis === 'custom' ? (
            <div className="card-vector-inputs" dir="ltr">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <TextInput
                  key={axis}
                  type="number"
                  step="0.1"
                  value={transform.axisVector[axis]}
                  aria-label={`بردار محور ${axis.toUpperCase()}`}
                  onChange={(event) => {
                    const axisVector = { ...transform.axisVector, [axis]: Number(event.target.value) || 0 };
                    patch({ axisVector });
                  }}
                />
              ))}
            </div>
          ) : null}
        </div>
      )}

      <div className="card-transform-grid">
        <Field label="نقطهٔ چرخش" hint="نسبت به کادر هدف">
          <Select
            value={pivot}
            onChange={(event) => {
              const selected = PIVOTS.find((entry) => entry.value === event.target.value) ?? PIVOTS[0];
              patch({ pivot: { ...transform.pivot, x: selected.x, y: selected.y } });
            }}
          >
            {PIVOTS.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </Select>
        </Field>
        <div className="card-pivot-inputs" dir="ltr">
          {(['x', 'y', 'z'] as const).map((axis) => (
            <label key={axis}>
              <span>{axis.toUpperCase()}</span>
              <TextInput
                type="number"
                step="0.05"
                min={axis === 'z' ? -2 : -1}
                max={axis === 'z' ? 2 : 2}
                value={transform.pivot[axis]}
                onChange={(event) => patch({ pivot: { ...transform.pivot, [axis]: Number(event.target.value) || 0 } })}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="card-transform-grid">
        <Slider label="پرسپکتیو" value={transform.perspective} min={0} max={5} step={0.05} onChange={(perspective) => patch({ perspective })} format={(v) => (v === 0 ? 'بدون پرسپکتیو' : v.toFixed(2))} hint="صفر = بدون پرسپکتیو" />
        <Slider label="عمق" value={transform.depth} min={-2} max={2} step={0.05} onChange={(depth) => patch({ depth })} format={(v) => v.toFixed(2)} />
        <Slider label="مقیاس" value={transform.scale} min={0.1} max={3} step={0.05} onChange={(scale) => patch({ scale })} format={(v) => `${v.toFixed(2)}×`} />
      </div>
    </div>
  );
}
