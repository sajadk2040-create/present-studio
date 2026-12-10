/**
 * ویرایشگر صحنه‌ی سه‌بعدی — از ۱٫۷۶٫۰.
 *
 * آیتم‌ها (عنوان، عدد، توضیح) و تنظیمات فضای سه‌بعدی: بازشدگی، عمق، زاویه‌ی
 * صفحه، زوم اولیه/پایانی، برعکس‌شدن حرکت، فاصله‌ی ورود آیتم‌ها، شدت محو شدن
 * آیتم‌های غیرفعال، شماره‌ها و چرخش آرام.
 */
import { toFa } from '../lib/timeline';
import {
  SPATIAL_LIMITS,
  normalizeSpatial,
  spatialTiming,
  type SpatialData,
} from '../lib/spatial';
import { CloseIcon, PlusIcon } from './icons';
import { Field, Slider, TextInput, Toggle } from './primitives';

interface SpatialEditorProps {
  data: SpatialData;
  duration: number;
  onChange: (data: SpatialData) => void;
}

export function SpatialEditor({ data, duration, onChange }: SpatialEditorProps) {
  const value = normalizeSpatial(data);
  const patch = (partial: Partial<SpatialData>) => onChange(normalizeSpatial({ ...value, ...partial }));
  const timing = spatialTiming(value, duration);

  const setItem = (index: number, partial: Partial<{ title: string; value: string; note: string }>) => {
    patch({
      items: value.items.map((item, i) => (i === index ? { ...item, ...partial } : item)),
    });
  };

  return (
    <div className="spatial-editor">
      <div className="spatial-editor-head">
        <span>آیتم‌های سه‌بعدی</span>
        <span className="notes-field-hint">
          {toFa(value.items.length)} آیتم · ورود تا {toFa(Math.round(timing.end * 10) / 10)} ثانیه
        </span>
      </div>

      <div className="spatial-items">
        {value.items.map((item, index) => (
          <div className="spatial-item" key={item.id}>
            <div className="spatial-item-head">
              <strong>{toFa(index + 1)}</strong>
              <TextInput
                value={item.title}
                maxLength={SPATIAL_LIMITS.titleChars}
                placeholder="عنوان آیتم"
                onChange={(event) => setItem(index, { title: event.target.value })}
              />
              <button
                type="button"
                className="icon-btn"
                title="حذف آیتم"
                disabled={value.items.length <= 1}
                onClick={() => patch({ items: value.items.filter((_, i) => i !== index) })}
              >
                <CloseIcon size={12} />
              </button>
            </div>
            <div className="spatial-item-row">
              <TextInput
                value={item.value ?? ''}
                maxLength={SPATIAL_LIMITS.valueChars}
                placeholder="عدد / برچسب"
                onChange={(event) => setItem(index, { value: event.target.value })}
              />
              <TextInput
                value={item.note ?? ''}
                maxLength={SPATIAL_LIMITS.noteChars}
                placeholder="توضیح کوتاه"
                onChange={(event) => setItem(index, { note: event.target.value })}
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          className="chip-btn"
          disabled={value.items.length >= SPATIAL_LIMITS.items}
          onClick={() =>
            patch({
              items: [
                ...value.items,
                { id: `sp-${value.items.length + 1}-${value.items.length}`, title: 'آیتم تازه', value: '۰', note: '' },
              ],
            })
          }
        >
          <PlusIcon size={12} /> آیتم
        </button>
      </div>

      <div className="spatial-editor-head">
        <span>فضای سه‌بعدی</span>
        <span className="notes-field-hint">
          {value.reverse ? 'حرکت برعکس (از دور به نزدیک)' : 'زوم اوت (از نزدیک به دور)'}
        </span>
      </div>
      <Slider
        label="بازشدگی چیدمان"
        value={Math.round(value.spread * 100)}
        min={Math.round(SPATIAL_LIMITS.spreadMin * 100)}
        max={Math.round(SPATIAL_LIMITS.spreadMax * 100)}
        step={2}
        format={(v) => `${toFa(Math.round(v))}٪`}
        onChange={(v) => patch({ spread: v / 100 })}
      />
      <Slider
        label="عمق لایه‌ها"
        value={Math.round(value.depth * 100)}
        min={0}
        max={100}
        step={2}
        format={(v) => (v ? `${toFa(Math.round(v))}٪` : 'هم‌صفحه')}
        hint="آیتم‌ها در چند لایه‌ی جلو/عقب می‌نشینند؛ ۰ یعنی همه روی یک صفحه"
        onChange={(v) => patch({ depth: v / 100 })}
      />
      <Slider
        label="زاویه‌ی صفحه (افقی)"
        value={Math.round(((value.tiltX + 0.6) / 1.2) * 100)}
        min={0}
        max={100}
        step={1}
        format={(v) => `${toFa(Math.round((((v / 100) * 1.2 - 0.6) * 180) / Math.PI))}°`}
        onChange={(v) => patch({ tiltX: (v / 100) * 1.2 - 0.6 })}
      />
      <Slider
        label="زاویه‌ی صفحه (عمودی)"
        value={Math.round(((value.tiltY + 0.6) / 1.2) * 100)}
        min={0}
        max={100}
        step={1}
        format={(v) => `${toFa(Math.round((((v / 100) * 1.2 - 0.6) * 180) / Math.PI))}°`}
        onChange={(v) => patch({ tiltY: (v / 100) * 1.2 - 0.6 })}
      />
      <Slider
        label="زوم اولیه (نزدیک)"
        value={Math.round(value.zoomStart * 100)}
        min={Math.round(SPATIAL_LIMITS.zoomStartMin * 100)}
        max={Math.round(SPATIAL_LIMITS.zoomStartMax * 100)}
        step={2}
        format={(v) => `${toFa(Math.round(v))}٪`}
        onChange={(v) => patch({ zoomStart: v / 100 })}
      />
      <Slider
        label="زوم پایانی (دور)"
        value={Math.round(value.zoomEnd * 100)}
        min={Math.round(SPATIAL_LIMITS.zoomEndMin * 100)}
        max={Math.round(SPATIAL_LIMITS.zoomEndMax * 100)}
        step={2}
        format={(v) => `${toFa(Math.round(v))}٪`}
        onChange={(v) => patch({ zoomEnd: v / 100 })}
      />
      <Toggle
        label="حرکت برعکس (زوم به داخل)"
        checked={value.reverse}
        hint="به‌جای عقب‌رفتن دوربین، از نمای دور شروع می‌شود و به آیتم تازه نزدیک می‌شود"
        onChange={(reverse) => patch({ reverse })}
      />
      <Slider
        label="فاصله‌ی ورود آیتم‌ها"
        value={Math.round(value.stagger * 100)}
        min={Math.round(SPATIAL_LIMITS.staggerMin * 100)}
        max={Math.round(SPATIAL_LIMITS.staggerMax * 100)}
        step={5}
        format={(v) => `${toFa((v / 100).toFixed(2))} ثانیه`}
        onChange={(v) => patch({ stagger: v / 100 })}
      />
      <Slider
        label="محو شدن آیتم‌های غیرفعال"
        value={Math.round(value.focusDim * 100)}
        min={Math.round(SPATIAL_LIMITS.focusMin * 100)}
        max={Math.round(SPATIAL_LIMITS.focusMax * 100)}
        step={2}
        format={(v) => `${toFa(Math.round(v))}٪`}
        hint="کمتر = آیتم‌های قبلی محو‌تر تا فوکوس روی آیتم تازه بماند"
        onChange={(v) => patch({ focusDim: v / 100 })}
      />
      <Slider
        label="چرخش آرام صحنه"
        value={Math.round(value.drift * 100)}
        min={0}
        max={100}
        step={5}
        format={(v) => (v ? `${toFa(Math.round(v))}٪` : 'بی‌حرکت')}
        onChange={(v) => patch({ drift: v / 100 })}
      />
      <Toggle
        label="شماره‌ی آیتم‌ها"
        checked={value.numbers}
        hint="شماره از مرکز صحنه به گوشه‌ی هر کارت پرواز می‌کند"
        onChange={(numbers) => patch({ numbers })}
      />
    </div>
  );
}
