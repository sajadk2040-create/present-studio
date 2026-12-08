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
import { useRouteSnapshot } from '../hooks/useRouteSnapshot';
import { routing, routeProviderLabel } from '../lib/routing';
import { CityPicker } from './CityPicker';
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
  Slider,
  TextArea,
  TextInput,
  Toggle,
  KindIcon,
  KIND_LABEL,
} from './primitives';
import { PlusIcon, SwapIcon, TrashIcon, VolumeIcon } from './icons';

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

const ROUTE_MODE_OPTIONS: Array<{ value: 'real' | 'arc'; label: string }> = [
  { value: 'real', label: 'جاده‌ی واقعی' },
  { value: 'arc', label: 'قوس شماتیک' },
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
  const snapshot = useRouteSnapshot(scene.map.from, scene.map.to, scene.map.mode);
  const routeMode = scene.map.routeMode ?? 'real';
  const usesRoads = scene.map.mode !== 'air' && routeMode === 'real';
  const realKm = usesRoads ? snapshot.geometry?.km : undefined;
  const facts = mapFacts(scene, realKm);
  const kmLabel = !realKm ? 'مسافت هوایی' : scene.map.mode === 'rail' ? 'مسافت مسیر' : 'مسافت جاده';

  const note = (() => {
    if (scene.map.mode === 'air') return { tone: 'muted', text: 'مسیر هوایی: خط مستقیم روی نقشه' };
    if (routeMode === 'arc') return { tone: 'muted', text: 'حالت شماتیک: مسیر با قوس نرم رسم می‌شود' };
    if (snapshot.status === 'ready') {
      return { tone: 'ok', text: routeProviderLabel(snapshot.geometry) };
    }
    if (snapshot.status === 'loading') {
      return { tone: 'loading', text: 'در حال دریافت مسیر واقعی از OpenStreetMap…' };
    }
    if (snapshot.status === 'error') {
      return {
        tone: 'warn',
        text: `${snapshot.error ?? 'سرویس مسیریابی در دسترس نیست'} — مسیر تقریبی رسم می‌شود.`,
      };
    }
    return { tone: 'muted', text: 'مسیر واقعی هنوز دریافت نشده است' };
  })();

  return (
    <>
      <div className="field">
        <span className="field-label">
          مبدأ
          <span className="field-hint">جست‌وجو با نام یا استان</span>
        </span>
        <CityPicker value={scene.map.from} onChange={(from) => onPatch({ from })} />
      </div>

      <button
        type="button"
        className="soft-btn swap-row"
        onClick={() => onPatch({ from: scene.map.to, to: scene.map.from })}
      >
        <SwapIcon size={15} />
        جابه‌جایی مبدأ و مقصد
      </button>

      <div className="field">
        <span className="field-label">مقصد</span>
        <CityPicker value={scene.map.to} onChange={(to) => onPatch({ to })} />
      </div>

      <div className="facts-strip">
        <div>
          <span>{kmLabel}</span>
          <strong>{faNumber(Math.round(facts.km))} کیلومتر</strong>
        </div>
        <div>
          <span>زمان تقریبی</span>
          <strong>{facts.time}</strong>
        </div>
      </div>

      <div className={`route-note tone-${note.tone}`}>
        <span className="route-note-dot" />
        <span className="route-note-text">{note.text}</span>
        {scene.map.mode !== 'air' && routeMode === 'real' ? (
          <button
            type="button"
            className="link-btn"
            onClick={() => routing.refresh(scene.map.from, scene.map.to, scene.map.mode)}
          >
            به‌روزرسانی
          </button>
        ) : null}
      </div>

      <Field label="شیوه‌ی سفر">
        <Segmented
          options={MODE_OPTIONS}
          value={scene.map.mode}
          onChange={(mode) => onPatch({ mode })}
        />
      </Field>

      {scene.map.mode !== 'air' ? (
        <Field label="هندسه‌ی مسیر">
          <Segmented
            options={ROUTE_MODE_OPTIONS}
            value={routeMode}
            onChange={(value) => onPatch({ routeMode: value })}
          />
        </Field>
      ) : null}

      {scene.map.mode === 'air' || routeMode === 'arc' ? (
        <Slider
          label="انحنای مسیر"
          value={scene.map.arc}
          min={0}
          max={0.35}
          step={0.01}
          format={(value) => `${toFa(Math.round(value * 100))}٪`}
          onChange={(arc) => onPatch({ arc })}
        />
      ) : null}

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
