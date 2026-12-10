/**
 * ویرایشگر صحنه‌ی روزنامه — از ۱٫۷۳٫۰.
 *
 * صفحه‌ی روزنامه (کیکر، تاریخ، تیتر، لید، تصویر، نمودار، شاخص‌ها، جدول) و
 * مجموعه‌ی نماهای دوربین ویرایش می‌شوند: ترتیب نماها، ناحیه‌ی هر نما،
 * بزرگ‌نمایی، طول ورود و مدت نگه‌داشتن، و اینکه در همان نما هایلایت یا
 * شمارنده یا رشد نمودار یا باز شدن جدول اجرا شود یا نه.
 */
import { toFa } from '../lib/timeline';
import {
  DEFAULT_NEWSPAPER_SHOTS,
  LIMITS,
  NEWSPAPER_REGIONS,
  NEWSPAPER_REGION_LABELS,
  newspaperPhases,
  normalizeNewspaper,
  type NewspaperData,
  type NewspaperRegion,
  type NewspaperShot,
} from '../lib/newspaper';
import type { MediaItem } from '../types';
import { CloseIcon, MoveIcon, PlusIcon } from './icons';
import { Field, Select, Slider, TextArea, TextInput, Toggle } from './primitives';
import { TableEditor } from './TableEditor';

interface NewspaperEditorProps {
  data: NewspaperData;
  media: MediaItem[];
  /** مدت صحنه برای نمایش زمان‌بندی واقعی نماها */
  duration: number;
  onChange: (data: NewspaperData) => void;
}

export function NewspaperEditor({ data, media, duration, onChange }: NewspaperEditorProps) {
  const value = normalizeNewspaper(data);
  const patch = (partial: Partial<NewspaperData>) => onChange(normalizeNewspaper({ ...value, ...partial }));

  const patchShot = (index: number, partial: Partial<NewspaperShot>) => {
    patch({ shots: value.shots.map((shot, i) => (i === index ? { ...shot, ...partial } : shot)) });
  };

  const moveShot = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.shots.length) return;
    const shots = [...value.shots];
    const [item] = shots.splice(index, 1);
    shots.splice(target, 0, item);
    patch({ shots });
  };

  const removeShot = (index: number) => {
    if (value.shots.length <= 1) return;
    patch({ shots: value.shots.filter((_, i) => i !== index) });
  };

  const addShot = () => {
    if (value.shots.length >= LIMITS.shots) return;
    const template = DEFAULT_NEWSPAPER_SHOTS[value.shots.length % DEFAULT_NEWSPAPER_SHOTS.length];
    patch({
      shots: [
        ...value.shots,
        { ...template, id: `shot-${value.shots.length + 1}-${value.shots.length}` },
      ],
    });
  };

  const { phases, scale } = newspaperPhases(value.shots, duration);
  const total = phases.length ? phases[phases.length - 1].end : 0;

  const setChartPoint = (index: number, partial: { label?: string; value?: number }) => {
    patch({
      chart: value.chart.map((point, i) => (i === index ? { ...point, ...partial } : point)),
    });
  };

  const setStat = (index: number, partial: { label?: string; value?: string; hint?: string }) => {
    patch({
      stats: value.stats.map((stat, i) => (i === index ? { ...stat, ...partial } : stat)),
    });
  };

  return (
    <div className="news-editor">
      <div className="news-editor-head">
        <span>صفحه‌ی روزنامه</span>
        <span className="notes-field-hint">
          {toFa(value.shots.length)} نما · {toFa(Math.round(total * 10) / 10)} از {toFa(duration)} ثانیه
        </span>
      </div>

      <Field label="کیکر بالای صفحه" hint="مثل «پرونده‌ی ویژه» یا «گزارش اقتصادی»">
        <TextInput
          value={value.kicker}
          maxLength={40}
          onChange={(event) => patch({ kicker: event.target.value })}
        />
      </Field>
      <Field label="تاریخ / شماره" hint="در گوشه‌ی چپ سرصفحه چاپ می‌شود">
        <TextInput
          value={value.dateline}
          maxLength={40}
          placeholder="آذر ۱۴۰۴ · شماره ۲۱۴"
          onChange={(event) => patch({ dateline: event.target.value })}
        />
      </Field>
      <Field label="لید صفحه" hint={`تا ${toFa(LIMITS.leadChars)} نویسه؛ ۳ تا ۴ خط در صفحه جا می‌شود`}>
        <TextArea
          rows={4}
          value={value.lead}
          maxLength={LIMITS.leadChars}
          onChange={(event) => patch({ lead: event.target.value })}
        />
      </Field>

      <Field label="تصویر اصلی صفحه">
        <Select
          value={value.imageId ?? ''}
          onChange={(event) => patch({ imageId: event.target.value || null })}
        >
          <option value="">بدون تصویر</option>
          {media.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="زیرنویس تصویر">
        <TextInput
          value={value.caption}
          maxLength={LIMITS.captionChars}
          placeholder="پایانه‌ی بندرعباس؛ صبح روز نخست آذر."
          onChange={(event) => patch({ caption: event.target.value })}
        />
      </Field>

      <Field label="عنوان نمودار">
        <TextInput
          value={value.chartTitle}
          maxLength={48}
          placeholder="حجم محموله به تفکیک مبادی"
          onChange={(event) => patch({ chartTitle: event.target.value })}
        />
      </Field>
      <div className="news-list">
        {value.chart.map((point, index) => (
          <div className="news-row" key={`chart-${index}`}>
            <TextInput
              value={point.label}
              placeholder={`میله ${toFa(index + 1)}`}
              maxLength={24}
              onChange={(event) => setChartPoint(index, { label: event.target.value })}
            />
            <TextInput
              inputMode="numeric"
              value={String(point.value)}
              onChange={(event) => {
                const next = Number(event.target.value.replace(/[^0-9]/g, ''));
                setChartPoint(index, { value: Number.isFinite(next) ? next : 0 });
              }}
            />
            <button
              type="button"
              className="icon-btn"
              title="حذف میله"
              disabled={value.chart.length <= 2}
              onClick={() => patch({ chart: value.chart.filter((_, i) => i !== index) })}
            >
              <CloseIcon size={13} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="chip-btn"
          disabled={value.chart.length >= LIMITS.chartPoints}
          onClick={() => patch({ chart: [...value.chart, { label: 'مقصد تازه', value: 20 }] })}
        >
          <PlusIcon size={12} /> میله
        </button>
      </div>

      <div className="news-list">
        {value.stats.map((stat, index) => (
          <div className="news-row news-row-stats" key={`stat-${index}`}>
            <TextInput
              value={stat.label}
              placeholder="برچسب"
              maxLength={24}
              onChange={(event) => setStat(index, { label: event.target.value })}
            />
            <TextInput
              value={stat.value}
              placeholder="عدد"
              maxLength={12}
              onChange={(event) => setStat(index, { value: event.target.value })}
            />
            <TextInput
              value={stat.hint ?? ''}
              placeholder="واحد"
              maxLength={16}
              onChange={(event) => setStat(index, { hint: event.target.value })}
            />
          </div>
        ))}
      </div>

      <TableEditor
        table={value.table}
        onChange={(table) => patch({ table })}
      />

      <div className="news-editor-head">
        <span>نماهای دوربین</span>
        <span className="notes-field-hint">
          {scale < 0.999
            ? `${toFa(Math.round(scale * 100))}٪ فشرده تا در مدت صحنه جا شود`
            : 'همه‌ی نماها در مدت صحنه جا می‌شوند'}
        </span>
      </div>

      {value.shots.map((shot, index) => (
        <div className="news-shot" key={shot.id}>
          <div className="news-shot-head">
            <strong>نمای {toFa(index + 1)}</strong>
            <span>
              {NEWSPAPER_REGION_LABELS[shot.region]} · از {toFa(Math.round((phases[index]?.start ?? 0) * 10) / 10)} تا{' '}
              {toFa(Math.round((phases[index]?.end ?? 0) * 10) / 10)} ثانیه
            </span>
            <div className="news-shot-actions">
              <button
                type="button"
                className="icon-btn"
                title="جابه‌جایی به بالا"
                disabled={index === 0}
                onClick={() => moveShot(index, -1)}
              >
                <MoveIcon size={12} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="جابه‌جایی به پایین"
                disabled={index === value.shots.length - 1}
                onClick={() => moveShot(index, 1)}
              >
                <MoveIcon size={12} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="حذف نما"
                disabled={value.shots.length <= 1}
                onClick={() => removeShot(index)}
              >
                <CloseIcon size={12} />
              </button>
            </div>
          </div>
          <Field label="ناحیه‌ی زوم">
            <Select
              value={shot.region}
              onChange={(event) => patchShot(index, { region: event.target.value as NewspaperRegion })}
            >
              {NEWSPAPER_REGIONS.map((region) => (
                <option key={region} value={region}>
                  {NEWSPAPER_REGION_LABELS[region]}
                </option>
              ))}
            </Select>
          </Field>
          <Slider
            label="بزرگ‌نمایی"
            value={shot.zoom}
            min={LIMITS.zoomMin}
            max={LIMITS.zoomMax}
            step={0.05}
            format={(v) => `${toFa(v.toFixed(2))}×`}
            onChange={(zoom) => patchShot(index, { zoom })}
          />
          <Slider
            label="طول ورود دوربین"
            value={shot.ease}
            min={LIMITS.easeMin}
            max={LIMITS.easeMax}
            step={0.05}
            format={(v) => `${toFa(v.toFixed(2))} ثانیه`}
            onChange={(ease) => patchShot(index, { ease })}
          />
          <Slider
            label="مدت نگه‌داشتن"
            value={shot.hold}
            min={LIMITS.holdMin}
            max={LIMITS.holdMax}
            step={0.1}
            format={(v) => `${toFa(v.toFixed(1))} ثانیه`}
            onChange={(hold) => patchShot(index, { hold })}
          />
          <Field label="عبارت هایلایت در این نما" hint="خالی = بدون هایلایت؛ فقط در نمای لید اثر دارد">
            <TextInput
              value={shot.highlight ?? ''}
              maxLength={80}
              placeholder="کمتر از دو روز"
              onChange={(event) => patchShot(index, { highlight: event.target.value })}
            />
          </Field>
          <div className="news-shot-toggles">
            <Toggle
              label="شمارنده‌ها"
              checked={Boolean(shot.count)}
              onChange={(count) => patchShot(index, { count })}
            />
            <Toggle
              label="رشد نمودار"
              checked={Boolean(shot.grow)}
              onChange={(grow) => patchShot(index, { grow })}
            />
            <Toggle
              label="باز شدن جدول"
              checked={Boolean(shot.reveal)}
              onChange={(reveal) => patchShot(index, { reveal })}
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        className="chip-btn"
        disabled={value.shots.length >= LIMITS.shots}
        onClick={addShot}
      >
        <PlusIcon size={12} /> نمای تازه
      </button>
    </div>
  );
}
