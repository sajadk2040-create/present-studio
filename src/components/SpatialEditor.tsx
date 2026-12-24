/**
 * ویرایشگر صحنه‌ی سه‌بعدی — از ۱٫۷۶٫۰، بازنویسی ۱٫۷۸٫۰.
 *
 * آیتم‌ها می‌توانند کارت عددی، عکس، نمودار کوچک یا متن بزرگ باشند (همه روی
 * همان صفحه‌ی کج سه‌بعدی). ترتیب نمایش با دکمه‌های بالا/پایین عوض می‌شود،
 * عمق هر آیتم جدا تنظیم می‌شود و شماره‌گذاری (شروع و دو‌رقمی) هم دست کاربر
 * است. تنظیمات صحنه: بازشدگی، عمق، زاویه‌ی صفحه، زوم اولیه/پایانی، جهت حرکت
 * (زوم اوت یا زوم این)، فاصله‌ی ورود، محو آیتم‌های غیرفعال و چرخش آرام.
 */
import { toFa } from '../lib/timeline';
import {
  SPATIAL_ITEM_KINDS,
  SPATIAL_ITEM_KIND_LABELS,
  SPATIAL_LIMITS,
  normalizeSpatial,
  spatialTiming,
  type SpatialData,
  type SpatialItem,
  type SpatialItemKind,
} from '../lib/spatial';
import type { MediaItem } from '../types';
import { CloseIcon, PlusIcon } from './icons';
import { Field, Select, Slider, TextInput, Toggle } from './primitives';

interface SpatialEditorProps {
  data: SpatialData;
  duration: number;
  media: MediaItem[];
  onChange: (data: SpatialData) => void;
}

const newItem = (index: number, kind: SpatialItemKind): SpatialItem => ({
  id: `sp-${Date.now().toString(36)}-${index}`,
  title: kind === 'text' ? 'یک جمله‌ی کوتاه' : 'آیتم تازه',
  value: kind === 'card' ? '۰' : undefined,
  note: '',
  kind,
  rows:
    kind === 'chart'
      ? [
          { label: 'بخش اول', value: 60 },
          { label: 'بخش دوم', value: 35 },
        ]
      : undefined,
});

export function SpatialEditor({ data, duration, media, onChange }: SpatialEditorProps) {
  const value = normalizeSpatial(data);
  const patch = (partial: Partial<SpatialData>) => onChange(normalizeSpatial({ ...value, ...partial }));
  const timing = spatialTiming(value, duration);
  const images = media.filter((item) => item.kind !== 'video');

  const setItem = (index: number, partial: Partial<SpatialItem>) => {
    patch({ items: value.items.map((item, i) => (i === index ? { ...item, ...partial } : item)) });
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= value.items.length) return;
    const items = value.items.slice();
    const [moved] = items.splice(index, 1);
    items.splice(target, 0, moved);
    patch({ items });
  };

  const remove = (index: number) => patch({ items: value.items.filter((_, i) => i !== index) });

  return (
    <div className="spatial-editor">
      <div className="spatial-editor-head">
        <span>آیتم‌های سه‌بعدی</span>
        <span className="notes-field-hint">
          {toFa(value.items.length)} آیتم · ورود تا {toFa(Math.round(timing.end * 10) / 10)} ثانیه
        </span>
      </div>

      <div className="spatial-items">
        {value.items.map((item, index) => {
          const kind: SpatialItemKind = item.kind ?? 'card';
          return (
            <div className={`spatial-item spatial-item-${kind}`} key={item.id}>
              <div className="spatial-item-head">
                <span className="spatial-item-index">{toFa(index + 1)}</span>
                <Select
                  value={kind}
                  onChange={(event) =>
                    setItem(index, {
                      kind: event.target.value as SpatialItemKind,
                      ...(event.target.value === 'chart' && !item.rows
                        ? { rows: [{ label: 'بخش اول', value: 60 }] }
                        : {}),
                    })
                  }
                >
                  {SPATIAL_ITEM_KINDS.map((entry) => (
                    <option key={entry} value={entry}>
                      {SPATIAL_ITEM_KIND_LABELS[entry]}
                    </option>
                  ))}
                </Select>
                <div className="spatial-item-moves">
                  <button
                    type="button"
                    className="icon-btn"
                    title="یک پله بالاتر (زودتر وارد می‌شود)"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="یک پله پایین‌تر (دیرتر وارد می‌شود)"
                    disabled={index === value.items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="حذف آیتم"
                    disabled={value.items.length <= 1}
                    onClick={() => remove(index)}
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              </div>

              <TextInput
                value={item.title}
                maxLength={SPATIAL_LIMITS.titleChars}
                placeholder={kind === 'text' ? 'متن بزرگ' : 'عنوان آیتم'}
                onChange={(event) => setItem(index, { title: event.target.value })}
              />

              {kind === 'card' ? (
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
              ) : null}

              {kind === 'image' ? (
                <>
                  <Field
                    label="عکس این آیتم"
                    hint={
                      images.length
                        ? 'از تصویرهای کتابخانه'
                        : 'کتابخانه عکس خالی است؛ اول یک تصویر اضافه کنید'
                    }
                  >
                    <Select
                      value={item.mediaId ?? ''}
                      onChange={(event) => setItem(index, { mediaId: event.target.value || undefined })}
                    >
                      <option value="">— بدون عکس —</option>
                      {images.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <TextInput
                    value={item.note ?? ''}
                    maxLength={SPATIAL_LIMITS.noteChars}
                    placeholder="زیرنویس عکس (اختیاری)"
                    onChange={(event) => setItem(index, { note: event.target.value })}
                  />
                </>
              ) : null}

              {kind === 'chart' ? (
                <div className="spatial-rows">
                  {(item.rows ?? []).map((row, rowIndex) => (
                    <div className="spatial-row" key={`${item.id}-row-${rowIndex}`}>
                      <TextInput
                        value={row.label}
                        maxLength={18}
                        placeholder="برچسب"
                        onChange={(event) =>
                          setItem(index, {
                            rows: (item.rows ?? []).map((entry, i) =>
                              i === rowIndex ? { ...entry, label: event.target.value } : entry,
                            ),
                          })
                        }
                      />
                      <TextInput
                        value={toFa(row.value)}
                        inputMode="numeric"
                        placeholder="عدد"
                        onChange={(event) => {
                          const digits = event.target.value.replace(/[۰-۹]/g, (digit) =>
                            String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)),
                          );
                          const number = Math.max(0, Math.min(1_000_000, Number(digits.replace(/[^0-9]/g, '')) || 0));
                          setItem(index, {
                            rows: (item.rows ?? []).map((entry, i) =>
                              i === rowIndex ? { ...entry, value: number } : entry,
                            ),
                          });
                        }}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        title="حذف ردیف"
                        onClick={() =>
                          setItem(index, { rows: (item.rows ?? []).filter((_, i) => i !== rowIndex) })
                        }
                      >
                        <CloseIcon size={11} />
                      </button>
                    </div>
                  ))}
                  {(item.rows ?? []).length < 3 ? (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() =>
                        setItem(index, {
                          rows: [...(item.rows ?? []), { label: 'ردیف تازه', value: 30 }],
                        })
                      }
                    >
                      <PlusIcon size={11} /> ردیف
                    </button>
                  ) : null}
                </div>
              ) : null}

              {kind === 'text' ? (
                <>
                  <TextInput
                    value={item.value ?? ''}
                    maxLength={SPATIAL_LIMITS.valueChars}
                    placeholder="برچسب بالای متن (اختیاری)"
                    onChange={(event) => setItem(index, { value: event.target.value })}
                  />
                  <TextInput
                    value={item.note ?? ''}
                    maxLength={SPATIAL_LIMITS.noteChars}
                    placeholder="توضیح زیر متن (اختیاری)"
                    onChange={(event) => setItem(index, { note: event.target.value })}
                  />
                </>
              ) : null}

              <details className="spatial-item-place">
                <summary>
                  <span>مکان در فضا</span>
                  <span className="spatial-place-values" dir="ltr">
                    x {toFa(Math.round((item.x ?? 0) * 100))} · y {toFa(Math.round((item.y ?? 0) * 100))} · z{' '}
                    {toFa(Math.round((item.z ?? 0) * 100))}
                  </span>
                </summary>
                {/*
                  از ۱٫۹۸٫۰: هر آیتم با سه محور در فضای سه‌بعدی جابه‌جا می‌شود؛
                  x افقی، y عمودی و z جلو/عقب. ۰ یعنی همان جای چیدمان.
                */}
                <Slider
                  label="جابه‌جایی افقی (x)"
                  value={Math.round((item.x ?? 0) * 100)}
                  min={-100}
                  max={100}
                  step={5}
                  format={(v) => (v === 0 ? 'وسط' : v > 0 ? `${toFa(v)}٪ راست` : `${toFa(-v)}٪ چپ`)}
                  onChange={(v) => setItem(index, { x: v / 100 })}
                />
                <Slider
                  label="جابه‌جایی عمودی (y)"
                  value={Math.round((item.y ?? 0) * 100)}
                  min={-100}
                  max={100}
                  step={5}
                  format={(v) => (v === 0 ? 'وسط' : v > 0 ? `${toFa(v)}٪ پایین` : `${toFa(-v)}٪ بالا`)}
                  onChange={(v) => setItem(index, { y: v / 100 })}
                />
                <Slider
                  label="عمق (z)"
                  value={Math.round((item.z ?? 0) * 100)}
                  min={-100}
                  max={100}
                  step={5}
                  format={(v) => (v === 0 ? 'هم‌سطح' : v > 0 ? `${toFa(v)}٪ جلو` : `${toFa(-v)}٪ عقب`)}
                  onChange={(v) => setItem(index, { z: v / 100 })}
                />
              </details>
            </div>
          );
        })}
        {value.items.length < SPATIAL_LIMITS.items ? (
          <button
            type="button"
            className="chip-btn"
            onClick={() => patch({ items: [...value.items, newItem(value.items.length, 'card')] })}
          >
            <PlusIcon size={12} /> آیتم تازه
          </button>
        ) : null}
      </div>

      <div className="spatial-editor-head">
        <span>فضای سه‌بعدی</span>
        <span className="notes-field-hint">
          {value.reverse ? 'زوم این (از دور به نزدیک)' : 'زوم اوت (از نزدیک به دور)'}
        </span>
      </div>
      <Field
        label="چیدمان آیتم‌ها"
        hint="شبکه‌ای = آیتم‌ها کنار هم؛ استک = روی هم با فاصله‌ی عمق، آیتم فعال جلوی دسته"
      >
        <div className="segmented">
          <button
            type="button"
            className={(value.layout ?? 'grid') === 'grid' ? 'is-active' : ''}
            onClick={() => patch({ layout: 'grid' })}
          >
            شبکه‌ای
          </button>
          <button
            type="button"
            className={value.layout === 'stack' ? 'is-active' : ''}
            onClick={() => patch({ layout: 'stack' })}
          >
            استک
          </button>
        </div>
      </Field>
      {/*
        از ۱٫۹۸٫۰: پنل به دو بخش تقسیم شد. چهار تنظیم پایه (زوم، ترتیب ورود،
        محو بقیه و مرکز‌کردن) بالاست و بقیه زیر «تنظیمات پیشرفته» جمع شده‌اند؛
        قبلاً ۱۸ اسلایدر پشت سر هم بود و کاربر گم می‌شد.
      */}
      <Slider
        label="بزرگ‌نمایی آیتم فعال"
        value={Math.round(value.zoomStart * 100)}
        min={Math.round(SPATIAL_LIMITS.zoomStartMin * 100)}
        max={Math.round(SPATIAL_LIMITS.zoomStartMax * 100)}
        step={2}
        format={(v) => `${toFa(Math.round(v))}٪`}
        hint="آیتمی که نوبتش است با این بزرگ‌نمایی وسط قاب می‌آید؛ بیشتر = پوشش بخش بزرگ‌تری از صفحه"
        onChange={(v) => patch({ zoomStart: v / 100 })}
      />
      <Slider
        label="فاصله‌ی ورود آیتم‌ها"
        value={Math.round(value.stagger * 100)}
        min={Math.round(SPATIAL_LIMITS.staggerMin * 100)}
        max={Math.round(SPATIAL_LIMITS.staggerMax * 100)}
        step={5}
        format={(v) => `${toFa((v / 100).toFixed(2))} ثانیه`}
        hint="هر آیتم چند ثانیه بعد از قبلی وارد شود؛ همین، ترتیب نمایش را می‌سازد"
        onChange={(v) => patch({ stagger: v / 100 })}
      />
      <Slider
        label="وضوح آیتم‌های غیرفعال"
        value={Math.round(value.focusDim * 100)}
        min={Math.round(SPATIAL_LIMITS.focusMin * 100)}
        max={Math.round(SPATIAL_LIMITS.focusMax * 100)}
        step={2}
        format={(v) => `${toFa(Math.round(v))}٪`}
        hint="کمتر = آیتم‌های دیگر محو‌تر و بلورتر تا آیتم فعال کاملاً خوانا بماند"
        onChange={(v) => patch({ focusDim: v / 100 })}
      />
      <Toggle
        label="مرکز کردن آیتم فعال"
        checked={value.layout === 'stack' ? value.centerFocus !== false : value.centerFocus === true}
        onChange={(centerFocus) => patch({ centerFocus })}
        hint="دوربین همان آیتمی را که خوانده می‌شود وسط قاب نگه می‌دارد"
      />

      <details className="spatial-advanced">
        <summary>تنظیمات پیشرفته (زاویه، عمق، شماره‌ها…)</summary>
        {value.layout === 'stack' ? (
          <>
            <Slider
              label="فاصله‌ی لایه‌های استک"
              value={Math.round(value.stackGap ?? 150)}
              min={SPATIAL_LIMITS.stackGapMin}
              max={SPATIAL_LIMITS.stackGapMax}
              step={10}
              format={(v) => `${toFa(Math.round(v))} واحد عمق`}
              hint="هر لایه چقدر عقب‌تر بنشیند؛ بیشتر = دسته‌ی عمیق‌تر"
              onChange={(v) => patch({ stackGap: v })}
            />
            <Slider
              label="بادبزنی استک"
              value={Math.round((value.stackFan ?? 0.35) * 100)}
              min={0}
              max={100}
              step={5}
              format={(v) => (v === 0 ? 'کاملاً روی هم' : `${toFa(Math.round(v))}٪`)}
              hint="۰ یعنی همه‌ی لایه‌ها دقیقاً روی هم؛ بیشتر = لبه‌ها بیرون می‌زنند"
              onChange={(v) => patch({ stackFan: v / 100 })}
            />
          </>
        ) : null}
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
          hint={
            value.layout === 'stack'
              ? 'در حالت استک عمق از «فاصله‌ی لایه‌ها» می‌آید؛ این مقدار فقط روی چیدمان شبکه‌ای اثر دارد'
              : 'آیتم‌ها در چند لایه‌ی جلو/عقب می‌نشینند؛ ۰ یعنی همه روی یک صفحه'
          }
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
          label="زوم پایانی (نمای کلی)"
          value={Math.round(value.zoomEnd * 100)}
          min={Math.round(SPATIAL_LIMITS.zoomEndMin * 100)}
          max={Math.round(SPATIAL_LIMITS.zoomEndMax * 100)}
          step={2}
          format={(v) => `${toFa(Math.round(v))}٪`}
          hint="بعد از ورود همه‌ی آیتم‌ها دوربین تا این اندازه عقب می‌آید تا کل فضا دیده شود"
          onChange={(v) => patch({ zoomEnd: v / 100 })}
        />
        <Field label="جهت حرکت دوربین" hint="هر دو حالت قابل تنظیم است؛ فقط جای زوم اولیه و پایانی عوض می‌شود">
          <div className="segmented">
            <button
              type="button"
              className={value.reverse ? '' : 'is-active'}
              onClick={() => patch({ reverse: false })}
            >
              زوم اوت
            </button>
            <button
              type="button"
              className={value.reverse ? 'is-active' : ''}
              onClick={() => patch({ reverse: true })}
            >
              زوم این
            </button>
          </div>
        </Field>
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
          hint="شماره از مرکز صحنه به گوشه‌ی هر آیتم پرواز می‌کند"
          onChange={(numbers) => patch({ numbers })}
        />
        {value.numbers ? (
          <>
            <Slider
              label="شماره‌گذاری از"
              value={value.numberStart}
              min={0}
              max={9}
              step={1}
              format={(v) => toFa(v)}
              onChange={(v) => patch({ numberStart: v })}
            />
            <Toggle
              label="شماره‌های دو‌رقمی (۰۱، ۰۲…)"
              checked={value.numberPad}
              onChange={(numberPad) => patch({ numberPad })}
            />
          </>
        ) : null}
      </details>
    </div>
  );
}
