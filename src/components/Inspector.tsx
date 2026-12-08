import type {
  BulletsScene,
  MapScene,
  Project,
  QuoteScene,
  Scene,
  StatsScene,
  TitleScene,
  TravelMode,
} from '../types';
import { CITIES } from '../data/cities';
import {
  autoDuration,
  estimateSpeechSeconds,
  faNumber,
  mapFacts,
  parseFaNumber,
  toFa,
} from '../lib/timeline';
import {
  Field,
  Segmented,
  Select,
  Slider,
  TextArea,
  TextInput,
  Toggle,
  KindIcon,
  KIND_LABEL,
} from './primitives';
import { PlusIcon, TrashIcon, VolumeIcon } from './icons';

interface InspectorProps {
  scene: Scene;
  project: Project;
  onChange: (scene: Scene) => void;
  onPreviewNarration: (text: string) => void;
}

const MODE_OPTIONS: Array<{ value: TravelMode; label: string }> = [
  { value: 'road', label: 'جاده‌ای' },
  { value: 'rail', label: 'ریلی' },
  { value: 'air', label: 'هوایی' },
];

export function Inspector({
  scene,
  project,
  onChange,
  onPreviewNarration,
}: InspectorProps) {
  const patch = (partial: Partial<Scene>) => onChange({ ...scene, ...partial } as Scene);
  const speechSeconds = estimateSpeechSeconds(scene.narration, project.narration.rate);

  return (
    <div className="panel-section inspector">
      <div className="inspector-head">
        <span className={`scene-kind kind-${scene.kind}`}>
          <KindIcon kind={scene.kind} size={15} />
        </span>
        <div>
          <div className="inspector-kind">{KIND_LABEL[scene.kind]}</div>
          <div className="inspector-title">{scene.title || 'بدون عنوان'}</div>
        </div>
      </div>

      <Field label="عنوان صحنه">
        <TextInput
          value={scene.title}
          onChange={(event) => patch({ title: event.target.value })}
          placeholder="عنوان اصلی"
        />
      </Field>
      <Field label="زیرعنوان">
        <TextInput
          value={scene.subtitle}
          onChange={(event) => patch({ subtitle: event.target.value })}
          placeholder="توضیح کوتاه"
        />
      </Field>

      {scene.kind === 'title' ? (
        <Field label="پیش‌عنوان" hint="متن کوچک بالای عنوان">
          <TextInput
            value={(scene as TitleScene).kicker}
            onChange={(event) => patch({ kicker: event.target.value } as Partial<Scene>)}
          />
        </Field>
      ) : null}

      {scene.kind === 'map' ? (
        <MapFields
          scene={scene}
          onPatch={(mapPatch) =>
            onChange({ ...scene, map: { ...scene.map, ...mapPatch } } as MapScene)
          }
        />
      ) : null}

      {scene.kind === 'bullets' ? (
        <BulletsFields
          scene={scene}
          onChange={(bullets) => onChange({ ...scene, bullets } as BulletsScene)}
        />
      ) : null}

      {scene.kind === 'stats' ? (
        <StatsFields
          scene={scene}
          onChange={(stats) => onChange({ ...scene, stats } as StatsScene)}
        />
      ) : null}

      {scene.kind === 'quote' ? (
        <>
          <Field label="متن نقل‌قول">
            <TextArea
              rows={3}
              value={(scene as QuoteScene).quote}
              onChange={(event) =>
                onChange({ ...scene, quote: event.target.value } as QuoteScene)
              }
            />
          </Field>
          <Field label="گوینده">
            <TextInput
              value={(scene as QuoteScene).author}
              onChange={(event) =>
                onChange({ ...scene, author: event.target.value } as QuoteScene)
              }
            />
          </Field>
        </>
      ) : null}

      <div className="divider" />

      <div className="field-label">
        <span>نریشن صحنه</span>
        <button
          type="button"
          className="link-btn"
          onClick={() => onPreviewNarration(scene.narration)}
          disabled={!scene.narration.trim()}
        >
          <VolumeIcon size={13} /> خواندن نمونه
        </button>
      </div>
      <TextArea
        className="narration-input"
        rows={5}
        dir="rtl"
        value={scene.narration}
        placeholder="متنی که هنگام نمایش این صحنه خوانده می‌شود…"
        onChange={(event) => patch({ narration: event.target.value })}
      />
      <div className="hint-row">
        <span>{toFa(scene.narration.length)} نویسه</span>
        <span>≈ {toFa(Math.round(speechSeconds))} ثانیه گفتار</span>
      </div>

      <Toggle
        label="مدت صحنه از روی نریشن"
        hint="با تغییر متن، زمان‌بندی خودکار به‌روز می‌شود"
        checked={scene.autoDuration}
        onChange={(checked) => {
          if (checked) {
            patch({
              autoDuration: true,
              duration: autoDuration(scene.narration, project.narration.rate),
            });
          } else {
            patch({ autoDuration: false });
          }
        }}
      />

      <Slider
        label="مدت نمایش"
        value={scene.duration}
        min={2}
        max={40}
        step={0.5}
        format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
        onChange={(value) => patch({ duration: value, autoDuration: false })}
      />

      {scene.autoDuration ? (
        <button
          type="button"
          className="soft-btn"
          onClick={() =>
            patch({ duration: autoDuration(scene.narration, project.narration.rate) })
          }
        >
          به‌روزرسانی مدت از روی نریشن
        </button>
      ) : null}
    </div>
  );
}

function MapFields({
  scene,
  onPatch,
}: {
  scene: MapScene;
  onPatch: (patch: Partial<MapScene['map']>) => void;
}) {
  const facts = mapFacts(scene);
  const provinces = Array.from(new Set(CITIES.map((city) => city.province))).sort((a, b) =>
    a.localeCompare(b, 'fa'),
  );

  return (
    <>
      <div className="field-grid">
        <Field label="مبدأ">
          <Select
            value={scene.map.from}
            onChange={(event) => onPatch({ from: event.target.value })}
          >
            {provinces.map((province) => (
              <optgroup key={province} label={province}>
                {CITIES.filter((city) => city.province === province).map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="مقصد">
          <Select
            value={scene.map.to}
            onChange={(event) => onPatch({ to: event.target.value })}
          >
            {provinces.map((province) => (
              <optgroup key={province} label={province}>
                {CITIES.filter((city) => city.province === province).map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
      </div>

      <div className="facts-strip">
        <div>
          <span>مسافت</span>
          <strong>{faNumber(facts.km)} کیلومتر</strong>
        </div>
        <div>
          <span>زمان تقریبی</span>
          <strong>{facts.time}</strong>
        </div>
      </div>

      <Field label="شیوه‌ی سفر">
        <Segmented
          options={MODE_OPTIONS}
          value={scene.map.mode}
          onChange={(mode) => onPatch({ mode })}
        />
      </Field>

      <Slider
        label="انحنای مسیر"
        value={scene.map.arc}
        min={0}
        max={0.35}
        step={0.01}
        format={(value) => `${toFa(Math.round(value * 100))}٪`}
        onChange={(arc) => onPatch({ arc })}
      />
      <Slider
        label="زوم دوربین"
        value={scene.map.zoomBias}
        min={-0.5}
        max={0.9}
        step={0.05}
        format={(value) => (value === 0 ? 'خودکار' : `${value > 0 ? '+' : ''}${toFa(value.toFixed(2))}`)}
        onChange={(zoomBias) => onPatch({ zoomBias })}
      />

      <Toggle
        label="نمایش مرز استان‌ها"
        checked={scene.map.showProvinces}
        onChange={(showProvinces) => onPatch({ showProvinces })}
      />
      <Toggle
        label="نمایش کل مسیر (خط راهنما)"
        checked={scene.map.showFullRoute}
        onChange={(showFullRoute) => onPatch({ showFullRoute })}
      />
    </>
  );
}

function BulletsFields({
  scene,
  onChange,
}: {
  scene: BulletsScene;
  onChange: (bullets: string[]) => void;
}) {
  return (
    <div className="list-editor">
      <span className="field-label">موردهای فهرست</span>
      {scene.bullets.map((bullet, index) => (
        <div className="list-row" key={index}>
          <span className="list-index">{toFa(index + 1)}</span>
          <TextInput
            value={bullet}
            onChange={(event) => {
              const next = [...scene.bullets];
              next[index] = event.target.value;
              onChange(next);
            }}
          />
          <button
            type="button"
            className="icon-btn icon-btn-danger"
            onClick={() => onChange(scene.bullets.filter((_, i) => i !== index))}
            title="حذف"
          >
            <TrashIcon size={14} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="soft-btn"
        onClick={() => onChange([...scene.bullets, 'مورد جدید'])}
      >
        <PlusIcon size={14} /> افزودن مورد
      </button>
    </div>
  );
}

function StatsFields({
  scene,
  onChange,
}: {
  scene: StatsScene;
  onChange: (stats: StatsScene['stats']) => void;
}) {
  return (
    <div className="list-editor">
      <span className="field-label">شاخص‌ها</span>
      {scene.stats.map((stat, index) => (
        <div className="stat-row" key={index}>
          <div className="stat-row-grid">
            <Field label="مقدار">
              <TextInput
                value={stat.value}
                onChange={(event) => {
                  const next = [...scene.stats];
                  next[index] = { ...stat, value: event.target.value };
                  onChange(next);
                }}
              />
            </Field>
            <Field label="برچسب">
              <TextInput
                value={stat.label}
                onChange={(event) => {
                  const next = [...scene.stats];
                  next[index] = { ...stat, label: event.target.value };
                  onChange(next);
                }}
              />
            </Field>
          </div>
          <div className="stat-row-bottom">
            <TextInput
              placeholder="توضیح اختیاری (مثلاً ۱۲٪ رشد)"
              value={stat.hint ?? ''}
              onChange={(event) => {
                const next = [...scene.stats];
                next[index] = { ...stat, hint: event.target.value };
                onChange(next);
              }}
            />
            <button
              type="button"
              className="icon-btn icon-btn-danger"
              onClick={() => onChange(scene.stats.filter((_, i) => i !== index))}
              title="حذف"
            >
              <TrashIcon size={14} />
            </button>
          </div>
          <span className="field-hint">
            عدد شناسایی‌شده: {faNumber(parseFaNumber(stat.value))}
          </span>
        </div>
      ))}
      <button
        type="button"
        className="soft-btn"
        onClick={() =>
          onChange([...scene.stats, { label: 'شاخص جدید', value: '۰', hint: '' }])
        }
      >
        <PlusIcon size={14} /> افزودن شاخص
      </button>
    </div>
  );
}
