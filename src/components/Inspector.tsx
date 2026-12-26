import { useMemo, useRef, useState } from 'react';
import { RefreshIcon, StopIcon } from './icons';
import { swapEndpoints, withCityChoice } from '../lib/mapEdit';
import {
  CHOREO_LABELS,
  CHOREO_STEP_MAX,
  CHOREO_STEP_MIN,
  DEFAULT_ANIM,
  DEFAULT_CHOREO,
  SCENE_ANIMS,
  SCENE_ANIM_LABELS,
  animActive,
  normalizeAnim,
  normalizeChoreo,
  type ChoreoPart,
} from '../lib/anim';
import { DiacriticBar } from './DiacriticBar';
import { EmojiBar } from './EmojiBar';
import { TableEditor } from './TableEditor';
import { focusPace, planStops } from '../lib/focusPace';
import { useFocusLegsSnapshot } from '../hooks/useFocusLegsSnapshot';
import { travelDuration } from '../lib/focusRouteTimeline';
import { NewspaperEditor } from './NewspaperEditor';
import { ClipEditor } from './ClipEditor';
import { SpatialEditor } from './SpatialEditor';
import { OrgEditor } from './OrgEditor';
import { explainHomographs, stripDiacritics } from 'fa-tts';
import {
  autoDiacriticsEnabled,
  ezafeModeFor,
  readingPlan,
  speechText,
} from '../lib/narration';
import type {
  BulletsScene,
  ChartScene,
  FocusScene,
  FocusSceneData,
  GalleryScene,
  GlyphName,
  HighlightScene,
  MapCallout,
  MapScene,
  MediaItem,
  Project,
  QuoteScene,
  ReportScene,
  Scene,
  SocialScene,
  StatsScene,
  StopExitAnim,
  TableScene,
  NewspaperScene,
  ClipScene,
  SpatialScene,
  TrailScene,
  TitleScene,
  TravelMode,
  LayoutState,
  OrgScene,
  StatFlow,
  StatItem,
  StatPart,
  StatPartFx,
} from '../types';
import { LAYOUT_PRESETS, cellRects, makeCell, stateFromPreset } from '../lib/layoutGrid';
import { fileToMedia } from '../lib/media';
import { GLYPH_OPTIONS } from '../lib/glyphs';
import {
  PART_EASINGS,
  PART_EFFECTS,
  type PartEffectId,
} from '../lib/cardParts';
import { saveCardPreset } from '../lib/cardPresets';
import {
  addBullet,
  bulletIdsOf,
  editBulletById,
  moveBullet,
  removeBullet,
} from '../lib/bulletCollections';
import {
  DEFAULT_STAT_FLOW,
  PART_DELAY_MAX,
  PART_DURATION_MAX,
  PART_DURATION_MIN,
  STAT_PART_LABEL,
  STAT_PART_NOTE,
  STAT_PART_ORDER,
  hasStatParts,
  normalizePartFx,
  normalizeStatFlow,
  sampleParts,
} from '../lib/cardParts';
import {
  CARD_CHOREO_LIMITS,
  CARD_ENTER_OPTIONS,
  CARD_EXIT_OPTIONS,
  cardChoreo,
  withCardChoreo,
  type CardChoreo,
  type CardEnterMode,
  type CardExitMode,
} from '../lib/cardChoreo';
import {
  DEFAULT_REGION,
  DEFAULT_REGION_STYLE,
  REGION_MODES,
  REGION_MODE_LABELS,
  normalizeRegion,
  normalizeRegionStyle,
  regionFromPoints,
  type RegionMode,
} from '../lib/region';
import {
  DEFAULT_MARKER,
  MARKER_STYLES,
  MARKER_STYLE_LABELS,
  normalizeMarker,
  type MarkerStyle,
} from '../lib/marker';
import {
  SOCIAL_LAYOUTS,
  SOCIAL_LAYOUT_LABELS,
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_LABELS,
  normalizeSocial,
  parseHashtags,
  type SocialPlatform,
} from '../lib/social';
import {
  DEFAULT_TRAIL,
  beatCount,
  normalizeTrail,
  samplePath,
  type TrailData,
  type TrailMode,
} from '../lib/trail';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS,
  JALALI_WEEKDAYS_LONG,
  REPORT_MODE_HINTS,
  betweenJDate,
  compareJDate,
  formatJDate,
  jalaliWeekday,
  monthGrid,
  nextMonth,
  normalizeReport,
  prevMonth,
  rangeDays,
  reportProgress,
  sameJDate,
  todayJalali,
  type JDate,
  type ReportData,
  type ReportMode,
} from '../lib/report';
import {
  CHART_KINDS,
  CHART_KIND_LABELS,
  TRENDS,
  TREND_LABELS,
  type ChartKind,
  type Trend,
} from '../lib/infographic';
import {
  DEFAULT_TYPE_STYLE,
  TYPE_GUIDES,
  TYPE_GUIDE_LABELS,
  TYPE_REVEALS,
  TYPE_REVEAL_LABELS,
  normalizeTypeStyle,
  type TypeGuide,
  type TypeReveal,
} from '../lib/typography';
import {
  DEFAULT_CARD_TOUR,
  DEFAULT_FOCUS,
  normalizeCardTour,
  normalizeFocus,
  normalizeMotion,
  sceneCardTour,
} from '../lib/motion';
import { locatePhrase, splitHighlight } from '../lib/renderer';
import { useRouteSnapshot } from '../hooks/useRouteSnapshot';
import { usePointRouteSnapshot } from '../hooks/usePointRouteSnapshot';
import { MAP_PRESETS, activeMapPreset } from '../lib/mapPresets';
import { routing, routeProviderLabel } from '../lib/routing';
import { CityPicker } from './CityPicker';
import { ImageIcon, MapIcon, SparkIcon, TargetIcon } from './icons';
import {
  FOCUS_ZOOM_MAX,
  FOCUS_ZOOM_MIN,
  STOP_EXIT_HINTS,
  STOP_EXIT_LABELS,
  autoDuration,
  estimateSpeechSeconds,
  faNumber,
  focusFrameMeters,
  mapFacts,
  parseFaNumber,
  stopAnimWindows,
  stopExitMode,
  stopHoldForAnim,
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
  IconButton,
} from './primitives';
import { MotionKitEditor } from './MotionKitEditor';
import { FxStackEditor } from './FxStackEditor';
import { DEFAULT_TITLE_HIGHLIGHT, HIGHLIGHT_DIR_LABELS, HIGHLIGHT_LIMITS } from '../lib/animKit';
import { sceneCaps } from '../lib/sceneCaps';
import {
  DEFAULT_ZOOM_FLOW,
  ZOOM_EASE_LABEL,
  ZOOM_PRESETS,
  ZOOM_STOPS_MAX,
  ZOOM_TIME_MAX,
  ZOOM_ZOOM_MAX,
  ZOOM_ZOOM_MIN,
  ZOOM_PHASE_LABEL,
  normalizeZoomFlow,
  zoomFlowAt,
  zoomFlowRows,
  zoomFlowWindow,
  zoomPresetById,
  type ZoomFlow,
  type ZoomRow,
} from '../lib/zoomFlow';
import {
  CheckIcon,
  DownIcon,
  PlusIcon,
  SaveIcon,
  SwapIcon,
  TrashIcon,
  UpIcon,
  VolumeIcon,
} from './icons';

/** پیش‌نمایش زنده‌ی هایلایت: کدام بخش‌های متن صحنه با عبارت فعلی رنگ می‌گیرند */
export function HighlightPreview({ scene, color }: { scene: Scene; color: string }) {
  const phrase = (scene.highlightPhrase ?? '').trim();
  if (!phrase) return null;
  const entries: Array<{ label: string; value: string }> = [
    { label: 'عنوان', value: scene.title ?? '' },
    { label: 'زیرعنوان', value: scene.subtitle ?? '' },
  ];
  if (scene.kind === 'bullets') {
    scene.bullets.forEach((bullet, index) =>
      entries.push({ label: `مورد ${toFa(index + 1)}`, value: bullet }),
    );
  }
  if (scene.kind === 'quote') entries.push({ label: 'نقل‌قول', value: scene.quote ?? '' });
  if (scene.kind === 'map') {
    (scene.map.callouts ?? []).forEach((callout, index) =>
      entries.push({ label: `کارت ${toFa(index + 1)}`, value: callout.text ?? '' }),
    );
  }
  const hits = entries.filter((entry) => entry.value && locatePhrase(entry.value, phrase));
  return (
    <div className="hl-preview" style={{ ['--hl-color' as any]: color }}>
      {hits.length ? (
        hits.slice(0, 6).map((entry, index) => (
          <p className="hl-preview-line" key={`${entry.label}-${index}`}>
            <span className="hl-preview-label">{entry.label}</span>
            <span className="hl-preview-text">
              {splitHighlight(entry.value, phrase).map((part, partIndex) =>
                part.hl ? (
                  <mark key={partIndex}>{part.text}</mark>
                ) : (
                  <span key={partIndex}>{part.text}</span>
                ),
              )}
            </span>
          </p>
        ))
      ) : (
        <p className="hl-preview-warn">
          این عبارت در هیچ‌کدام از متن‌های این صحنه پیدا نشد؛ چیزی هایلایت نمی‌شود.
        </p>
      )}
    </div>
  );
}

interface InspectorProps {
  scene: Scene;
  project: Project;
  onChange: (scene: Scene) => void;
  onPreviewNarration: (text: string) => void;
  onUpdateMedia: (items: MediaItem[]) => void;
  onPick: (mode: 'map' | 'focus') => void;
  /** ذخیره‌ی تلفظ اصلاح‌شده‌ی یک واژه در واژگان (الگوی دائمی) */
  onSavePronunciation?: (word: string, form: string) => void;
  /** وضعیت پخش نریشن (برای دکمه‌ی توقف) */
  narration?: { speaking: boolean; paused: boolean };
  /** توقف خواندن جاری */
  onStopNarration?: () => void;
  /** پیش‌نمایش توقف؛ `enter` انیمیشن ورود را پخش می‌کند (۲٫۰٫۲۱/۲۵) */
  onPreviewStop?: (
    kind: 'waypoint' | 'stop',
    index: number,
    mode?: 'center' | 'enter' | 'exit',
  ) => void;
  /** ثانیهٔ خطِ زمان داخلِ همین صحنه؛ المانِ تازه از همین‌جا درج می‌شود (۲٫۰٫۵۱) */
  sceneTime?: number;
  /** ثانیهٔ توقف‌های زمان‌بندی‌شدهٔ صحنهٔ جاری، از خودِ رندرر (۲٫۰٫۲۱٫۱) */
  stopMoments?: {
    waypoint: Array<number | null>;
    stop: Array<number | null>;
    duration: number;
  } | null;
  /** شناسهٔ لایه‌های انتخاب‌شده روی بوم (۲٫۱۱٫۰) — پشتهٔ افکت با آن هدف می‌گیرد */
  stageSelection?: string[];
}

/** ثانیه با رقم فارسی و ممیز فارسی — «۶٫۶» */
function faSeconds(value: number): string {
  return toFa(Math.max(0, value).toFixed(1)).replace('.', '٫');
}

const MODE_OPTIONS: Array<{ value: TravelMode; label: string }> = [
  { value: 'road', label: 'جاده‌ای' },
  { value: 'rail', label: 'ریلی' },
  { value: 'air', label: 'هوایی' },
];

const FOLLOW_OPTIONS: Array<{ value: 'overview' | 'route' | 'marker'; label: string }> = [
  { value: 'overview', label: 'کل مسیر' },
  { value: 'route', label: 'دنبال مسیر' },
  { value: 'marker', label: 'نزدیک نشانگر' },
];

const ROUTE_LINE_OPTIONS: Array<{ value: 'glow' | 'solid' | 'dashed'; label: string }> = [
  { value: 'glow', label: 'درخشان' },
  { value: 'solid', label: 'ساده' },
  { value: 'dashed', label: 'خط‌چین' },
];

const BASEMAP_OPTIONS: Array<{ value: 'vector' | 'tiles'; label: string }> = [
  { value: 'tiles', label: 'نقشه‌ی واقعی' },
  { value: 'vector', label: 'شماتیک آفلاین' },
];

const SHOT_OPTIONS: Array<{ value: 'aerial' | 'ahead' | 'behind' | 'side'; label: string }> = [
  { value: 'aerial', label: 'از بالا' },
  { value: 'ahead', label: 'کمی جلوتر' },
  { value: 'behind', label: 'از پشت خط' },
  { value: 'side', label: 'از کنار' },
];

const CALLOUT_EFFECTS: Array<{ value: 'fade' | 'slide' | 'pop'; label: string }> = [
  { value: 'slide', label: 'سُر خوردن' },
  { value: 'fade', label: 'محو شدن' },
  { value: 'pop', label: 'بزرگ شدن' },
];

const ROUTE_MODE_OPTIONS: Array<{ value: 'real' | 'arc'; label: string }> = [
  { value: 'real', label: 'جاده‌ی واقعی' },
  { value: 'arc', label: 'قوس شماتیک' },
];

const TONE_LABEL: Record<'natural' | 'spoken' | 'formal', string> = {
  natural: 'طبیعی',
  spoken: 'گفتاری',
  formal: 'رسمی',
};

/**
 * «نوارِ دوربین» (۲٫۰٫۵۹) — بندِ ۴ کاربر:
 * «این زوم دوربین با سایر انیمیشن‌های المان‌های همان صحنه به‌صورتِ نوار زیرِ هم
 * باشند که هم ترتیبِ نمایش و مدتِ زمانشان را بتوانیم تغییر بدیم».
 *
 * هر فازِ چیدمان یک ردیف است (زوم این ← ماندن ← حرکت ← … ← زوم اوت) با نوارِ
 * هم‌مقیاس و ورودیِ مدت؛ ترتیبِ توقف‌ها هم با ▲▼ عوض می‌شود.
 */
function ZoomCameraRows({
  flow,
  onChange,
}: {
  flow: ZoomFlow;
  onChange: (next: ZoomFlow) => void;
}) {
  const rows = zoomFlowRows(flow);
  const total = Math.max(0.1, rows.reduce((sum, row) => sum + Math.max(0, row.duration), 0));

  const setDuration = (row: ZoomRow, value: number) => {
    const safe = Math.max(0.05, Math.round(value * 10) / 10);
    if (row.kind === 'in') return onChange({ ...flow, enter: safe });
    if (row.kind === 'out') return onChange({ ...flow, leave: safe });
    if (row.kind === 'pan') return onChange({ ...flow, pan: safe });
    return onChange({
      ...flow,
      stops: flow.stops.map((stop, index) =>
        index === row.stop ? { ...stop, hold: Math.max(0, Math.round(value * 10) / 10) } : stop,
      ),
    });
  };

  const moveStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= flow.stops.length) return;
    const stops = flow.stops.slice();
    const [moved] = stops.splice(index, 1);
    stops.splice(target, 0, moved);
    onChange({ ...flow, stops });
  };

  return (
    <div className="cam-rows" dir="rtl">
      {rows.map((row) => (
        <div key={row.id} className={`cam-row is-${row.kind}`}>
          <span className="cam-row-name">{row.label}</span>
          {row.kind === 'hold' && flow.stops.length > 1 ? (
            <span className="cam-row-arrows">
              <button
                type="button"
                className="cam-arrow"
                onClick={() => moveStop(row.stop, -1)}
                disabled={row.stop === 0}
                title="این توقف زودتر اجرا شود"
              >
                ▲
              </button>
              <button
                type="button"
                className="cam-arrow"
                onClick={() => moveStop(row.stop, 1)}
                disabled={row.stop === flow.stops.length - 1}
                title="این توقف دیرتر اجرا شود"
              >
                ▼
              </button>
            </span>
          ) : null}
          <span className="cam-row-track" aria-hidden="true">
            <span
              className="cam-row-bar"
              style={{
                right: `${(row.at / total) * 100}%`,
                width: `${Math.max(3, (Math.max(0, row.duration) / total) * 100)}%`,
              }}
            />
          </span>
          <input
            className="cam-row-input"
            type="number"
            min={0}
            max={ZOOM_TIME_MAX}
            step={0.1}
            value={Math.round(row.duration * 10) / 10}
            onChange={(event) => setDuration(row, Number(event.target.value))}
            aria-label={`مدتِ ${row.label} (ثانیه)`}
          />
        </div>
      ))}
      <p className="field-hint">
        طولِ کلِ حرکت: {toFa(total.toFixed(1)).replace('.', '٫')} ثانیه — عددِ هر ردیف مدتِ
        همان بخش است؛ ترتیبِ توقف‌ها با ▲▼ عوض می‌شود.
      </p>
    </div>
  );
}

export function Inspector({
  scene,
  project,
  onChange,
  onPreviewNarration,
  onUpdateMedia,
  onPick,
  onSavePronunciation,
  narration,
  onStopNarration,
  onPreviewStop,
  stopMoments,
  sceneTime,
  stageSelection = [],
}: InspectorProps) {
  const patch = (partial: Partial<Scene>) => onChange({ ...scene, ...partial } as Scene);
  /**
   * المان‌های اضافه‌شده (۲٫۰٫۴۹): شمارش از همان نرمال‌سازیِ خودِ برنامه تا
   * کارتِ خالی/خراب باعث نمایشِ پنلِ بی‌مورد نشود.
   */
  const speechSeconds = estimateSpeechSeconds(scene.narration, project.narration.rate);
  const narrationRef = useRef<HTMLTextAreaElement | null>(null);
  const [manualTip, setManualTip] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  /** متن انتخاب‌شده در کادر نریشن (اگر چیزی انتخاب نشده باشد، خالی) */
  const selectedText = scene.narration.slice(selection.start, selection.end).trim();
  const speaking = Boolean(narration?.speaking);
  const [fixWord, setFixWord] = useState('');
  const [fixForm, setFixForm] = useState('');
  const [showPrepared, setShowPrepared] = useState(true);
  const [copied, setCopied] = useState(false);

  /** رفع ابهام‌های انجام‌شده با بافت جمله (برای شفافیت) */
  const homographs = useMemo(
    () => (scene.narration.trim() ? explainHomographs(scene.narration) : []),
    [scene.narration],
  );

  /** تنظیم فوکس با مقادیر معتبر (برای کشیدن اسلایدرها) */
  const focus = normalizeFocus(scene.spotlight) ?? DEFAULT_FOCUS;
  /** حس حرکت پروژه؛ پیش‌فرض زوم کارت‌ها از این‌جا می‌آید */
  const motion = normalizeMotion(project.motion ?? null);
  /** دوربین روی کارت‌ها (فقط صحنه‌هایی که کارت دارند) */
  const tour = normalizeCardTour(scene.cardTour);
  /** پک هایلایت: نشانگر رنگی پشت عبارت */
  const marker = normalizeMarker(scene.marker);
  /** «زومِ روزنامهٔ» چندتوقفیِ همین صحنه (۲٫۰٫۵۶) */
  const flow = normalizeZoomFlow(scene.zoomFlow);
  /**
   * کدام تنظیمات به این صحنه مربوط است (۲٫۰٫۹): صحنه‌ی نقشه/زوم فقط دوربین
   * است و کارت و ترتیب اجرا ندارد؛ پنل همان‌ها را نشان می‌دهد.
   */
  const caps = sceneCaps(scene.kind);

  /** همان متنی که واقعاً به موتور صدا فرستاده می‌شود (دستی یا خودکار) */
  const prepared = useMemo(() => {
    const override = (scene.speechOverride ?? '').trim();
    if (override) return override;
    return scene.narration.trim() ? speechText(scene.narration, project.narration) : '';
  }, [scene.narration, scene.speechOverride, project.narration]);
  const speechLocked = Boolean((scene.speechOverride ?? '').trim());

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

      {caps.note ? <p className="field-hint">{caps.note}</p> : null}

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

      {/*
        بخشِ «جای عنوان و محتوا» از تنظیمات حذف شد (۲٫۰٫۵۶). خواستهٔ کاربر:
        «عملاً کاری انجام نمی‌دهد؛ از تنظیماتِ صحنه حذفش کن و اگر می‌شود با
        کلیک و جابه‌جا کردن روی خودِ صحنه انجام شود». حالا دستگیره‌های جابه‌جایی
        روی پیش‌نمایش همیشه حاضرند (هر وقت پخش نباشد) و همین‌جا تنظیم نمی‌شوند.
      */}

      {caps.enterExit ? (
        <>
      <div className="divider" />
      <div className="panel-title small">
        <SparkIcon size={15} /> انیمیشن ورود و خروج
      </div>
      {(() => {
        const anim = normalizeAnim({
          enter: scene.enter ?? 'none',
          exit: scene.exit ?? 'none',
          strength: scene.animStrength ?? DEFAULT_ANIM.strength,
        });
        return (
          <>
            <p className="field-hint">
              یک حرکت آماده روی همه‌ی اجزای همین صحنه (کارت‌ها، متن، تصویر) با هم.
            </p>
            <Field label="ورود">
              <Select
                value={anim.enter}
                onChange={(event) =>
                  patch({ enter: event.target.value as (typeof SCENE_ANIMS)[number] })
                }
              >
                {SCENE_ANIMS.map((value) => (
                  <option key={value} value={value}>
                    {SCENE_ANIM_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="خروج">
              <Select
                value={anim.exit}
                onChange={(event) =>
                  patch({ exit: event.target.value as (typeof SCENE_ANIMS)[number] })
                }
              >
                {SCENE_ANIMS.map((value) => (
                  <option key={value} value={value}>
                    {SCENE_ANIM_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            {animActive(anim) ? (
              <Slider
                label="شدت حرکت"
                value={Math.round(anim.strength * 100)}
                min={0}
                max={100}
                step={5}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => patch({ animStrength: value / 100 })}
                hint="در ۰٪ حرکت به محو ساده تبدیل می‌شود"
              />
            ) : null}
          </>
        );
      })()}
        </>
      ) : null}

      {/*
        «کیتِ حرکت» (۲٫۷٫۰): ورود، بازشدن، بسته‌شدن و خروجِ هر آیتم — همان
        toolkit‌ای که کاربر خواست، برای هر آیتمِ این صحنه و نه فقط کارت‌های شاخص.
      */}
      <div className="divider" />
      <div className="panel-title small">
        <SparkIcon size={15} /> کیتِ حرکتِ هر آیتم
      </div>
      <MotionKitEditor scene={scene} onPatch={patch} />
      <div className="panel-title small">
        <SparkIcon size={15} /> پشتهٔ افکت (هر تعداد، با ترتیب)
      </div>
      <FxStackEditor scene={scene} onPatch={patch} stageSelection={stageSelection} />

      {caps.choreo ? (
        <>
      <div className="divider" />
      <div className="panel-title small">
        <SparkIcon size={15} /> ترتیب اجرای اجزا
      </div>
      {(() => {
        const choreo = normalizeChoreo(scene.choreo);
        const move = (index: number, dir: -1 | 1) => {
          if (!choreo) return;
          const target = index + dir;
          if (target < 0 || target >= choreo.order.length) return;
          const order = [...choreo.order];
          const temp = order[index];
          order[index] = order[target];
          order[target] = temp;
          patch({ choreo: { ...choreo, order } });
        };
        return (
          <>
            <p className="field-hint">
              کدام جزء اول بیاید: عنوان، تصویر، کارت‌ها یا المان‌ها. هر جزء به‌ترتیب
              نوبتش ظاهر می‌شود؛ با فلش‌ها ترتیب را عوض کنید.
            </p>
            <Toggle
              label="ترتیب سفارشی"
              checked={Boolean(choreo)}
              onChange={(on) => patch({ choreo: on ? { ...DEFAULT_CHOREO } : null })}
            />
            {choreo ? (
              <>
                <div className="board-list">
                  {choreo.order.map((part, index) => (
                    <div className="board-row" key={part}>
                      <div className="board-row-head">
                        <span className="board-row-name">
                          {toFa(index + 1)}. {CHOREO_LABELS[part as ChoreoPart]}
                        </span>
                        <div className="board-row-actions">
                          <IconButton
                            label="بالا"
                            onClick={() => move(index, -1)}
                            disabled={index === 0}
                          >
                            <UpIcon size={14} />
                          </IconButton>
                          <IconButton
                            label="پایین"
                            onClick={() => move(index, 1)}
                            disabled={index === choreo.order.length - 1}
                          >
                            <DownIcon size={14} />
                          </IconButton>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <Slider
                  label="فاصله‌ی نوبت‌ها"
                  value={Math.round(choreo.step * 100) / 100}
                  min={CHOREO_STEP_MIN}
                  max={CHOREO_STEP_MAX}
                  step={0.05}
                  format={(value) => `${toFa(value.toFixed(2)).replace('.', '٫')} ثانیه`}
                  hint="هر جزء یک نوبت بعد از قبلی وارد می‌شود"
                  onChange={(value) => patch({ choreo: { ...choreo, step: value } })}
                />
              </>
            ) : null}
          </>
        );
      })()}
        </>
      ) : null}

      <div className="divider" />
      <div className="panel-title small">
        <SparkIcon size={15} /> حرکت سینمایی
      </div>
      {caps.scroll ? (
        <Slider
          label="اسکرول سینمایی"
          value={Math.round((scene.scroll ?? 0) * 100)}
          min={0}
          max={100}
          step={5}
          format={(value) => `${toFa(Math.round(value))}٪`}
          hint="محتوا در طول صحنه آرام به بالا می‌رود و کمی بزرگ می‌شود"
          onChange={(value) => patch({ scroll: value / 100 })}
        />
      ) : null}
      {caps.cards ? (
      <Slider
        label="زوم کارت‌ها"
        value={Math.round((scene.cardZoom ?? motion.cardZoom) * 100)}
        min={0}
        max={150}
        step={5}
        format={(value) => `${toFa(Math.round(value))}٪`}
        hint={`کارت‌ها هنگام ورود باز و در پایان صحنه جمع می‌شوند (پیش‌فرض پروژه: ${toFa(
          Math.round(motion.cardZoom * 100),
        )}٪)`}
        onChange={(value) => patch({ cardZoom: value / 100 })}
      />
      ) : null}
      {caps.cards ? (() => {
        /**
         * تنظیمِ مؤثرِ دوربین (۲٫۰٫۶۳): خاموش = null، خودکار = مقدارِ ریتمِ
         * پروژه، دستی = خودِ شیء. اسلایدرها همیشه همین مقدارِ مؤثر را نشان
         * می‌دهند تا در حالتِ خودکار هم قابلِ دیدن و تغییر باشند.
         */
        const autoTour = sceneCardTour(undefined, motion.rhythm) ?? { ...DEFAULT_CARD_TOUR };
        const effectiveTour = sceneCardTour(scene.cardTour, motion.rhythm);
        const shownTour = effectiveTour ?? autoTour;
        return (
        <>
          {/*
            دوربینِ کارت‌به‌کارت (۲٫۰٫۶۳).

            خواستهٔ کاربر: «پس از نمایش، روی هر کارت زوم اتفاق می‌افتد که
            تنظیماتی برای فعال/غیرفعال‌کردنش و رفتارش نیست». حالا `null` یعنی
            خاموشِ قطعی (ریتمِ پروژه هم روشنش نمی‌کند)، نبودِ مقدار یعنی خودکار و
            شیء یعنی تنظیمِ دستیِ همان صحنه.
          */}
          <Toggle
            label="دوربینِ کارت‌به‌کارت (زوم روی هر کارت)"
            hint="روشن: دوربین روی هر کارت زوم می‌کند و برمی‌گردد؛ خاموش: کارت‌ها همگی با هم و بدون زوم دیده می‌شوند"
            checked={scene.cardTour !== null}
            onChange={(on) => patch({ cardTour: on ? { ...shownTour } : null })}
          />
          {effectiveTour ? (
            <>
              <Slider
                label="بزرگ‌نمایی هر کارت"
                value={Math.round(shownTour.zoom * 100)}
                min={105}
                max={220}
                step={5}
                format={(value) => `${toFa(Math.round(value))}٪`}
                hint="روی هر کارت زوم می‌کند، عقب می‌آید و سراغ کارت بعدی می‌رود"
                onChange={(value) =>
                  patch({ cardTour: { ...shownTour, zoom: value / 100 } })
                }
              />
              <Slider
                label="توقف روی هر کارت"
                value={Math.round(shownTour.hold * 10) / 10}
                min={0.2}
                max={2.5}
                step={0.1}
                format={(value) => `${toFa(value.toFixed(1)).replace('.', '٫')} ثانیه`}
                onChange={(value) => patch({ cardTour: { ...shownTour, hold: value } })}
              />
            </>
          ) : (
            <p className="field-hint">
              خاموش است؛ هیچ زوم یا بزرگ‌شدنی روی کارت‌ها اجرا نمی‌شود — نه
              دوربین، نه زومِ ورود/خروج و نه پرشِ فوکس (۲٫۰٫۶۴).
            </p>
          )}
        </>
        );
      })() : null}
      {caps.spotlight ? (
        <>
      <Toggle
        label="فوکس (محو کردن اطراف)"
        checked={Boolean(scene.spotlight)}
        onChange={(on) =>
          patch({
            // پیش‌فرض تازه (۱٫۹۴٫۰): «محو» بلور است، نه تیره‌کردن
            spotlight: on ? { ...DEFAULT_FOCUS, strength: 0.85 } : null,
          })
        }
      />
      {scene.spotlight ? (
        <>
          <Field label="نوع محو" hint="بلور: بقیه‌ی صحنه تار می‌شود و ناحیه‌ی فوکس شارپ می‌ماند">
            <Segmented
              value={focus.mode === 'blur' ? 'blur' : 'dim'}
              options={[
                { value: 'dim' as const, label: 'تیره' },
                { value: 'blur' as const, label: 'بلور' },
              ]}
              onChange={(value) => patch({ spotlight: { ...focus, mode: value } })}
            />
          </Field>
          <Toggle
            label="دنبال عنصر فعال"
            checked={focus.follow === 'auto'}
            onChange={(on) =>
              patch({ spotlight: { ...focus, follow: on ? 'auto' : 'fixed' } })
            }
          />
          {focus.follow === 'auto' ? null : (
            <>
          <Slider
            label="جای افقی فوکس"
            value={Math.round(focus.x * 100)}
            min={0}
            max={100}
            step={1}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) => patch({ spotlight: { ...focus, x: value / 100 } })}
          />
          <Slider
            label="جای عمودی فوکس"
            value={Math.round(focus.y * 100)}
            min={0}
            max={100}
            step={1}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) => patch({ spotlight: { ...focus, y: value / 100 } })}
          />
            </>
          )}
          <Slider
            label="شعاع ناحیه‌ی روشن"
            value={Math.round(focus.radius * 100)}
            min={8}
            max={70}
            step={1}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) => patch({ spotlight: { ...focus, radius: value / 100 } })}
          />
          <Slider
            label="شدت محو (بلور/تیره)"
            value={Math.round(focus.strength * 100)}
            min={0}
            max={100}
            step={5}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) => patch({ spotlight: { ...focus, strength: value / 100 } })}
          />
        </>
      ) : null}
        </>
      ) : null}
      {caps.textEffect ? (
        <>
      <div className="divider" />

      <Field
        label="افکت متن صحنه"
        hint="ماشین‌تحریر: سرفصل و موردها حرف‌به‌حرف ظاهر می‌شوند"
      >
        <Select
          value={scene.textEffect ?? 'none'}
          onChange={(event) =>
            patch({ textEffect: event.target.value as 'none' | 'typewriter' })
          }
        >
          <option value="none">بدون افکت</option>
          <option value="typewriter">ماشین‌تحریر</option>
        </Select>
      </Field>
        </>
      ) : null}
      {caps.marker ? (
        <>
      <Field
        label="عبارت هایلایت"
        hint="عبارتی از عنوان/زیرعنوان/موردها که هم‌زمان با گزارش رنگ می‌گیرد"
      >
        <TextInput
          value={scene.highlightPhrase ?? ''}
          onChange={(event) => patch({ highlightPhrase: event.target.value })}
          placeholder="مثلاً «بازرسی محموله»"
        />
      </Field>
      {scene.highlightPhrase?.trim() ? (
        <>
          <label className="callout-color">
            رنگ هایلایت
            <input
              type="color"
              value={scene.highlightColor ?? project.accent}
              onChange={(event) => patch({ highlightColor: event.target.value })}
            />
          </label>
          <HighlightPreview scene={scene} color={scene.highlightColor ?? project.accent} />
          <Toggle
            label="نشانگر رنگی پشت عبارت"
            checked={Boolean(scene.marker)}
            onChange={(on) =>
              patch({
                marker: on
                  ? { ...DEFAULT_MARKER, color: scene.highlightColor ?? project.accent }
                  : null,
              })
            }
          />
          {scene.marker && marker ? (
            <>
              <Field
                label="سبک نشانگر"
                hint="نوار ماژیکی رنگ را زیر متن می‌گذارد و خوانایی را کم نمی‌کند"
              >
                <Select
                  value={marker.style}
                  onChange={(event) =>
                    patch({ marker: { ...marker, style: event.target.value as MarkerStyle } })
                  }
                >
                  {MARKER_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {MARKER_STYLE_LABELS[style]}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="callout-color">
                رنگ نشانگر
                <input
                  type="color"
                  value={marker.color || project.accent}
                  onChange={(event) => patch({ marker: { ...marker, color: event.target.value } })}
                />
              </label>
              <Slider
                label="شفافیت نشانگر"
                value={Math.round(marker.opacity * 100)}
                min={0}
                max={100}
                step={2}
                format={(value) => `${toFa(Math.round(value))}٪`}
                hint="کمتر = رنگ ملایم‌تر پشت متن، بیشتر = نزدیک به ماژیک پررنگ"
                onChange={(value) => patch({ marker: { ...marker, opacity: value / 100 } })}
              />
              <Slider
                label="گردی گوشه‌ی نشانگر"
                value={Math.round(marker.radius)}
                min={0}
                max={28}
                step={1}
                format={(value) => `${toFa(Math.round(value))} px`}
                onChange={(value) => patch({ marker: { ...marker, radius: value } })}
              />
              <Slider
                label="ضخامت نشانگر"
                value={Math.round(marker.thickness * 100)}
                min={50}
                max={160}
                step={2}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) =>
                  patch({ marker: { ...marker, thickness: value / 100 } })
                }
              />
              <Slider
                label="نوبت نمایش نشانگر"
                value={marker.order}
                min={1}
                max={4}
                step={1}
                format={(value) => `نوبت ${toFa(Math.round(value))}`}
                hint="هر نوبت با تأخیر بیشتری ظاهر می‌شود؛ به ترتیب بیان گزارش"
                onChange={(value) => patch({ marker: { ...marker, order: Math.round(value) } })}
              />
            </>
          ) : null}
        </>
      ) : null}
        </>
      ) : null}

      {/*
        «زومِ روزنامهٔ» چندتوقفی (۲٫۰٫۵۶).

        خواستهٔ کاربر: «زوم این و اوت مثل روزنامه که به ترتیب اجزا را نشان دهد؛
        زوم سپس حرکت به یک جهت و بعد زوم اوت؛ چند مدل زوم؛ سازوکاری برای زوم‌های
        متنوع». هر توقف یک ناحیه است؛ دوربین بین توقف‌ها حرکت می‌کند و آخر کار
        زوم اوت می‌کند. مدل‌های آماده (پانچ، سفرِ سه‌توقفی، حرکت افقی/عمودی، کج)
        با یک کلیک همین فهرست را پر می‌کنند.
      */}
      {caps.marker ? (
        <>
          <div className="divider" />
          <div className="panel-title small">
            <SparkIcon size={15} /> زومِ روزنامه (چند توقفی)
          </div>
          <Field label="مدلِ آمادهٔ زوم" hint="با انتخابِ هر مدل، توقف‌ها و زمان‌بندی همان مدل می‌شود">
            <Select
              value=""
              onChange={(event) => {
                const preset = zoomPresetById(event.target.value);
                if (!preset) return;
                patch({
                  zoomFlow: preset.build(
                    scene.duration,
                    'items' in scene && Array.isArray(scene.items) ? scene.items.length : 3,
                  ),
                });
              }}
            >
              <option value="">انتخاب یک مدل…</option>
              {ZOOM_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label} — {preset.note}
                </option>
              ))}
            </Select>
          </Field>
          <Toggle
            label="زوم روی صحنه (با ترتیبِ ورود و خروج)"
            checked={Boolean(flow)}
            onChange={(on) => patch({ zoomFlow: on ? { ...DEFAULT_ZOOM_FLOW } : null })}
          />
          {flow ? (
            <>
              {flow.stops.map((stop, index) => (
                <div className="zoom-stop" key={`stop-${index}`}>
                  <div className="zoom-stop-head">
                    <strong>توقفِ {toFa(index + 1)}</strong>
                    <span className="zoom-stop-hint">
                      {flow.stops.length > 1
                        ? index === 0
                          ? 'شروع'
                          : index === flow.stops.length - 1
                            ? 'پایان'
                            : 'میانی'
                        : 'تنها توقف'}
                    </span>
                    {flow.stops.length > 1 ? (
                      <button
                        type="button"
                        className="link-btn is-stop"
                        onClick={() =>
                          patch({
                            zoomFlow: {
                              ...flow,
                              stops: flow.stops.filter((_, cursor) => cursor !== index),
                            },
                          })
                        }
                        title="این توقف حذف شود"
                      >
                        حذف
                      </button>
                    ) : null}
                  </div>
                  <Slider
                    label="مرکزِ افقی"
                    value={Math.round(stop.x * 100)}
                    min={0}
                    max={100}
                    step={1}
                    format={(value) => `${toFa(Math.round(value))}٪`}
                    onChange={(value) =>
                      patch({
                        zoomFlow: {
                          ...flow,
                          stops: flow.stops.map((entry, cursor) =>
                            cursor === index ? { ...entry, x: value / 100 } : entry,
                          ),
                        },
                      })
                    }
                  />
                  <Slider
                    label="مرکزِ عمودی"
                    value={Math.round(stop.y * 100)}
                    min={0}
                    max={100}
                    step={1}
                    format={(value) => `${toFa(Math.round(value))}٪`}
                    onChange={(value) =>
                      patch({
                        zoomFlow: {
                          ...flow,
                          stops: flow.stops.map((entry, cursor) =>
                            cursor === index ? { ...entry, y: value / 100 } : entry,
                          ),
                        },
                      })
                    }
                  />
                  <Slider
                    label="زومِ این توقف"
                    value={Math.round(stop.zoom * 100)}
                    min={Math.round(ZOOM_ZOOM_MIN * 100)}
                    max={Math.round(ZOOM_ZOOM_MAX * 100)}
                    step={5}
                    format={(value) => `${toFa((value / 100).toFixed(2)).replace('.', '٫')}×`}
                    onChange={(value) =>
                      patch({
                        zoomFlow: {
                          ...flow,
                          stops: flow.stops.map((entry, cursor) =>
                            cursor === index ? { ...entry, zoom: value / 100 } : entry,
                          ),
                        },
                      })
                    }
                  />
                  <Slider
                    label="ماندن روی این توقف"
                    value={stop.hold}
                    min={0}
                    max={ZOOM_TIME_MAX}
                    step={0.1}
                    format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                    onChange={(value) =>
                      patch({
                        zoomFlow: {
                          ...flow,
                          stops: flow.stops.map((entry, cursor) =>
                            cursor === index ? { ...entry, hold: value } : entry,
                          ),
                        },
                      })
                    }
                  />
                  <Slider
                    label="زاویهٔ دوربین (چرخش)"
                    value={stop.rotate}
                    min={-6}
                    max={6}
                    step={0.5}
                    format={(value) => `${toFa(value.toFixed(1))}°`}
                    hint="صفر = افقی؛ مثبت و منفی صحنه را ملایم می‌چرخاند"
                    onChange={(value) =>
                      patch({
                        zoomFlow: {
                          ...flow,
                          stops: flow.stops.map((entry, cursor) =>
                            cursor === index ? { ...entry, rotate: value } : entry,
                          ),
                        },
                      })
                    }
                  />
                </div>
              ))}
              <button
                type="button"
                className="soft-btn"
                disabled={flow.stops.length >= ZOOM_STOPS_MAX}
                onClick={() =>
                  patch({
                    zoomFlow: {
                      ...flow,
                      stops: [...flow.stops, { ...flow.stops[flow.stops.length - 1] }],
                    },
                  })
                }
                title="یک توقفِ تازه (کپیِ آخری) تا دوربین بعد از آن به این ناحیه حرکت کند"
              >
                + توقفِ تازه (تا {toFa(ZOOM_STOPS_MAX)} توقف)
              </button>
              <Slider
                label="شروعِ زوم"
                value={flow.start}
                min={0}
                max={Math.max(0.5, scene.duration)}
                step={0.1}
                format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                onChange={(value) => patch({ zoomFlow: { ...flow, start: value } })}
              />
              <Slider
                label="طولِ ورود"
                value={flow.enter}
                min={0.1}
                max={3}
                step={0.1}
                format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                onChange={(value) => patch({ zoomFlow: { ...flow, enter: value } })}
              />
              <Slider
                label="طولِ حرکت بین توقف‌ها"
                value={flow.pan}
                min={0.1}
                max={4}
                step={0.1}
                format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                onChange={(value) => patch({ zoomFlow: { ...flow, pan: value } })}
              />
              <Slider
                label="طولِ خروج (زوم اوت)"
                value={flow.leave}
                min={0.1}
                max={3}
                step={0.1}
                format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                onChange={(value) => patch({ zoomFlow: { ...flow, leave: value } })}
              />
              <Field
                label="شکلِ ناحیهٔ فوکس"
                hint="مستطیل = کادرِ دقیق، دایره = محدودهٔ گرد؛ اندازه‌اش را پایین تنظیم کنید"
              >
                <Segmented
                  options={[
                    { value: 'ellipse', label: 'بیضیِ نرم' },
                    { value: 'rect', label: 'مستطیل' },
                    { value: 'circle', label: 'دایره' },
                  ]}
                  value={flow.shape}
                  onChange={(shape) => patch({ zoomFlow: { ...flow, shape } })}
                />
              </Field>
              <Slider
                label="پهنای ناحیهٔ فوکس"
                value={Math.round(flow.focus.w * 100)}
                min={10}
                max={100}
                step={2}
                format={(value) => `${toFa(Math.round(value))}٪ صحنه`}
                hint="همین محدوده با حرکتِ دوربین روی صحنه جابه‌جا می‌شود"
                onChange={(value) =>
                  patch({ zoomFlow: { ...flow, focus: { ...flow.focus, w: value / 100 } } })
                }
              />
              <Slider
                label="بلندی ناحیهٔ فوکس"
                value={Math.round(flow.focus.h * 100)}
                min={10}
                max={100}
                step={2}
                format={(value) => `${toFa(Math.round(value))}٪ صحنه`}
                onChange={(value) =>
                  patch({ zoomFlow: { ...flow, focus: { ...flow.focus, h: value / 100 } } })
                }
              />
              <Field
                label="نقطهٔ بازگشتِ زوم اوت"
                hint="زوم اوت روی همین نقطه تمام می‌شود (نه لزوماً جای شروع)"
              >
                <div className="zoom-exit-grid">
                  <label className="mini-field">
                    <span>افقی</span>
                    <input
                      className="cam-row-input"
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(flow.exit.x * 100)}
                      onChange={(event) =>
                        patch({
                          zoomFlow: {
                            ...flow,
                            exit: { ...flow.exit, x: Number(event.target.value) / 100 },
                          },
                        })
                      }
                      aria-label="نقطهٔ بازگشت، افقی (درصد)"
                    />
                  </label>
                  <label className="mini-field">
                    <span>عمودی</span>
                    <input
                      className="cam-row-input"
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(flow.exit.y * 100)}
                      onChange={(event) =>
                        patch({
                          zoomFlow: {
                            ...flow,
                            exit: { ...flow.exit, y: Number(event.target.value) / 100 },
                          },
                        })
                      }
                      aria-label="نقطهٔ بازگشت، عمودی (درصد)"
                    />
                  </label>
                  <label className="mini-field">
                    <span>زوم پایانی</span>
                    <input
                      className="cam-row-input"
                      type="number"
                      min={100}
                      max={Math.round(ZOOM_ZOOM_MAX * 100)}
                      step={5}
                      value={Math.round(flow.exit.zoom * 100)}
                      onChange={(event) =>
                        patch({
                          zoomFlow: {
                            ...flow,
                            exit: { ...flow.exit, zoom: Number(event.target.value) / 100 },
                          },
                        })
                      }
                      aria-label="زومِ پایانیِ زوم اوت (درصد)"
                    />
                  </label>
                </div>
              </Field>
              <Field label="منحنیِ حرکت" hint="سرعتِ زوم این، حرکت و زوم اوت">
                <Segmented
                  options={[
                    { value: 'inout', label: 'نرم' },
                    { value: 'linear', label: 'خطی' },
                    { value: 'out', label: 'تند→نرم' },
                    { value: 'in', label: 'نرم→تند' },
                  ]}
                  value={flow.ease}
                  onChange={(ease) => patch({ zoomFlow: { ...flow, ease } })}
                />
              </Field>
              <Field
                label="هایلایتِ هم‌زمان با حرکتِ دوربین"
                hint="عبارتی که وسطِ حرکت روشن می‌شود؛ خالی = هایلایتِ معمولِ صحنه"
              >
                <TextInput
                  value={flow.highlight?.phrase ?? ''}
                  onChange={(event) => {
                    const phrase = event.target.value;
                    patch({
                      zoomFlow: {
                        ...flow,
                        highlight: phrase.trim()
                          ? {
                              phrase,
                              at: flow.highlight?.at ?? 0.6,
                              duration: flow.highlight?.duration ?? 1.4,
                            }
                          : null,
                      },
                    });
                  }}
                  placeholder="مثلاً «بازرسی محموله»"
                />
              </Field>
              {flow.highlight ? (
                <>
                  <Slider
                    label="شروعِ هایلایت (از شروعِ زوم)"
                    value={flow.highlight.at}
                    min={0}
                    max={Math.max(1, zoomFlowWindow(flow).end - flow.start)}
                    step={0.1}
                    format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                    onChange={(value) =>
                      patch({
                        zoomFlow: { ...flow, highlight: { ...flow.highlight!, at: value } },
                      })
                    }
                  />
                  <Slider
                    label="طولِ روشن‌ماندنِ هایلایت"
                    value={flow.highlight.duration}
                    min={0.2}
                    max={6}
                    step={0.1}
                    format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                    onChange={(value) =>
                      patch({
                        zoomFlow: { ...flow, highlight: { ...flow.highlight!, duration: value } },
                      })
                    }
                  />
                </>
              ) : null}
              <Field
                label="نوارِ دوربین"
                hint="زوم این، ماندن، حرکت و زوم اوت — پشتِ سرِ هم، با مدتِ قابلِ تنظیم"
              >
                <ZoomCameraRows flow={flow} onChange={(next) => patch({ zoomFlow: next })} />
              </Field>
              <Toggle
                label="کادرِ ناحیهٔ فوکس دیده شود"
                hint="خطِ نقطه‌چینِ لهجه‌ای دورِ همان مستطیل/دایره که با دوربین می‌گردد"
                checked={flow.frame}
                onChange={(frame) => patch({ zoomFlow: { ...flow, frame } })}
              />
              <Slider
                label="بلورِ اطراف"
                value={Math.round(flow.blur * 100)}
                min={0}
                max={100}
                step={5}
                format={(value) => `${toFa(Math.round(value))}٪`}
                hint="بقیهٔ صحنه تار می‌شود و فقط ناحیهٔ توقف تیز می‌ماند؛ ۰ = خاموش"
                onChange={(value) => patch({ zoomFlow: { ...flow, blur: value / 100 } })}
              />
              <Slider
                label="محو‌شدنِ اطراف"
                value={Math.round(flow.veil * 100)}
                min={0}
                max={85}
                step={5}
                format={(value) => `${toFa(Math.round(value))}٪`}
                hint="پردهٔ نرم؛ اگر بلور خاموش یا در دسترس نباشد همین کار می‌کند"
                onChange={(value) => patch({ zoomFlow: { ...flow, veil: value / 100 } })}
              />
              <p className="field-hint">
                ترتیب: از ثانیهٔ {toFa(flow.start.toFixed(1))} ورود، روی هر توقف به اندازهٔ
                خودش ماندن، {toFa(flow.pan.toFixed(1))} ثانیه حرکت بین هر دو توقف و در پایان{' '}
                {toFa(flow.leave.toFixed(1))} ثانیه زوم اوت؛ کلِ زوم تا ثانیهٔ{' '}
                {toFa(zoomFlowWindow(flow).end.toFixed(1))} تمام است. الان روی خطِ زمان:{' '}
                {ZOOM_PHASE_LABEL[zoomFlowAt(flow, sceneTime ?? 0).phase]}
              </p>
            </>
          ) : null}
        </>
      ) : null}
      {scene.kind === 'bullets' || scene.kind === 'stats' ? (
        <>
          <Slider
            label="انتظار پیش از نخستین مورد"
            value={scene.itemStart ?? (scene.kind === 'stats' ? 0.4 : 0.45)}
            min={0}
            max={3}
            step={0.05}
            format={(value) => `${toFa(value.toFixed(2))} ثانیه`}
            onChange={(itemStart) => patch({ itemStart })}
          />
          <Slider
            label="فاصله‌ی موردها"
            value={scene.itemStagger ?? (scene.kind === 'stats' ? 0.18 : 0.32)}
            min={0.05}
            max={1.5}
            step={0.05}
            format={(value) => `${toFa(value.toFixed(2))} ثانیه`}
            onChange={(itemStagger) => patch({ itemStagger })}
          />
        </>
      ) : null}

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
          media={project.media ?? []}
          onPatch={(mapPatch) =>
            onChange({ ...scene, map: { ...scene.map, ...mapPatch } } as MapScene)
          }
          onPick={() => onPick('map')}
        />
      ) : null}

      {scene.kind === 'focus' ? (
        <FocusFields
          scene={scene}
          project={project}
          onUpdate={(next) => onChange(next)}
          onPreviewStop={onPreviewStop}
          stopMoments={stopMoments}
          onPick={() => onPick('focus')}
        />
      ) : null}

      {scene.kind === 'highlight' ? (
        <HighlightFields
          scene={scene}
          project={project}
          onPatch={(patch) =>
            onChange({ ...scene, highlight: { ...scene.highlight, ...patch } } as HighlightScene)
          }
          onUpdateMedia={onUpdateMedia}
        />
      ) : null}

      {scene.kind === 'gallery' ? (
        <GalleryFields
          scene={scene}
          project={project}
          onPatch={(patch) =>
            onChange({ ...scene, gallery: { ...scene.gallery, ...patch } } as GalleryScene)
          }
          onUpdateMedia={onUpdateMedia}
        />
      ) : null}

      {scene.kind === 'chart' ? (
        <ChartFields
          scene={scene}
          onPatch={(patch) => onChange({ ...scene, chart: { ...scene.chart, ...patch } } as ChartScene)}
        />
      ) : null}

      {scene.kind === 'bullets' ? (
        <BulletsFields
          scene={scene}
          at={sceneTime ?? 0}
          onChange={(next) => onChange(next)}
        />
      ) : null}

      {scene.kind === 'stats' ? (
        <>
          <StatsFields
            scene={scene}
            onChange={(stats) => onChange({ ...scene, stats } as StatsScene)}
          />
          {/*
            ترتیبِ نمایشِ قسمت‌های کارت‌ها (۲٫۱٫۰): «معکوس» همان زنجیره را
            برعکس می‌چیند — آخرین قسمت اول می‌آید و `gap` فاصله می‌اندازد.
          */}
          {scene.stats.some((item) => Boolean(item.parts)) ? (
            <>
              <Toggle
                label="ترتیبِ معکوسِ قسمت‌ها"
                hint="مراحلِ داخلِ هر کارت برعکس اجرا می‌شوند (مثلاً اول عدد، آخر عنوان)"
                checked={(normalizeStatFlow(scene.statFlow) ?? DEFAULT_STAT_FLOW).order === 'reverse'}
                onChange={(on) =>
                  onChange({
                    ...scene,
                    statFlow: {
                      order: on ? 'reverse' : 'forward',
                      gap: (normalizeStatFlow(scene.statFlow) ?? DEFAULT_STAT_FLOW).gap,
                    },
                  } as StatsScene)
                }
              />
              <Slider
                label="فاصلهٔ مراحلِ معکوس"
                value={Math.round((normalizeStatFlow(scene.statFlow) ?? DEFAULT_STAT_FLOW).gap * 100)}
                min={0}
                max={60}
                step={2}
                format={(value) => `${toFa(Math.round(value))} صدمِ ثانیه`}
                hint="بیشتر = بینِ قسمت‌ها در ترتیبِ معکوس مکث بیشتری می‌افتد"
                onChange={(value) =>
                  onChange({
                    ...scene,
                    statFlow: {
                      order: (normalizeStatFlow(scene.statFlow) ?? DEFAULT_STAT_FLOW).order,
                      gap: value / 100,
                    },
                  } as StatsScene)
                }
              />
            </>
          ) : null}
        </>
      ) : null}

      {scene.kind === 'social' ? (
        <SocialFields
          scene={scene}
          project={project}
          onUpdateMedia={onUpdateMedia}
          onPatch={(patch) =>
            onChange({ ...scene, social: { ...scene.social, ...patch } } as SocialScene)
          }
        />
      ) : null}

      {scene.kind === 'trail' ? (
        <TrailFields
          scene={scene}
          project={project}
          speechSeconds={speechSeconds}
          onUpdateMedia={onUpdateMedia}
          onPatch={(trailPatch) =>
            onChange({ ...scene, trail: { ...scene.trail, ...trailPatch } } as TrailScene)
          }
        />
      ) : null}

      {scene.kind === 'table' ? (
        <TableEditor
          table={(scene as TableScene).table}
          onChange={(table) => onChange({ ...scene, table } as TableScene)}
        />
      ) : null}

      {scene.kind === 'spatial' ? (
        <SpatialEditor
          data={(scene as SpatialScene).spatial}
          duration={scene.duration}
          media={project.media ?? []}
          onChange={(spatial) => onChange({ ...scene, spatial } as SpatialScene)}
        />
      ) : null}

      {scene.kind === 'org' ? (
        <OrgEditor
          data={(scene as OrgScene).org}
          media={project.media ?? []}
          onChange={(org) => onChange({ ...scene, org } as OrgScene)}
        />
      ) : null}

      {scene.kind === 'clip' ? (
        <ClipEditor
          data={(scene as ClipScene).clip}
          media={project.media ?? []}
          duration={scene.duration}
          serverUrl={project.narration.serverUrl}
          onChange={(clip) => onChange({ ...scene, clip } as ClipScene)}
          onUpdateMedia={onUpdateMedia}
        />
      ) : null}

      {scene.kind === 'newspaper' ? (
        <NewspaperEditor
          data={(scene as NewspaperScene).newspaper}
          media={project.media ?? []}
          duration={scene.duration}
          onChange={(newspaper) => onChange({ ...scene, newspaper } as NewspaperScene)}
        />
      ) : null}

      {scene.kind === 'report' ? (
        <ReportFields
          scene={scene}
          onPatch={(reportPatch) =>
            onChange({ ...scene, report: { ...scene.report, ...reportPatch } } as ReportScene)
          }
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

      {scene.kind === 'title' || scene.kind === 'quote' ? (
        <TypeFields scene={scene} onPatch={(typePatch) => patch(typePatch)} />
      ) : null}

      {/*
        تنظیماتِ المان‌ها از پنلِ «تنظیماتِ صحنه» برداشته شد (۲٫۰٫۵۶).
        خواستهٔ کاربر: «در تنظیماتِ صحنه، قسمتِ المان‌های اضافه‌شده جایگاهی
        ندارد». حالا هر المان تنظیماتش را از ردیفِ خودش روی نوارِ زمان می‌گیرد
        (کارتِ «تنظیماتِ …» زیرِ همان نوار) و از تبِ «المان‌ها» اضافه می‌شود —
        همان‌جا که زمانش هم معلوم است.
      */}

      <div className="divider" />

      {/*
        نریشن/یادداشت گوینده و ابزارهای تلفظ جمع شد (۲٫۰٫۵۶). خواستهٔ کاربر:
        «در پنجرهٔ تنظیمات، تنظیماتِ نریشن، یادداشت گوینده و سایر مواردی که در
        این صحنه لازم نیست» نباید پنل را شلوغ کند. حالا یک عنوانِ جمع‌شونده
        است، پیش‌فرض بسته، ولی متن و زمانش (مدت نمایش) بیرون و در دسترس می‌ماند.
      */}
      {/*
        نریشنِ صحنه: کلیدِ روشن/خاموش (۲٫۰٫۵۷).

        خواستهٔ کاربر: «در تنظیماتِ نریشن صحنه دکمهٔ روشن و خاموش باشد و در صورت
        روشن‌شدن تنظیماتِ دیگر مثل مدتِ نمایش و متنِ صحنه و سایر جزئیات ظاهر
        گردد». تا وقتی خاموش است فقط همین کلید دیده می‌شود؛ با روشن‌شدن، متن،
        ابزارِ تلفظ، نریشنِ آماده و مدتِ نمایش می‌آید. متن پاک نمی‌شود؛ فقط
        خواندن/زیرنویس/تخمینِ مدت از آن متوقف می‌شود.
      */}
      <Toggle
        label="نریشن این صحنه"
        hint={
          scene.narrationOff
            ? 'خاموش: این صحنه بی‌صدا و بی‌زیرنویس پخش می‌شود؛ متنش محفوظ می‌ماند'
            : 'روشن: متن، مدتِ نمایش و جزئیاتِ نریشن همین پایین است'
        }
        checked={!scene.narrationOff}
        onChange={(on) => patch({ narrationOff: on ? undefined : true })}
      />

      {!scene.narrationOff ? (
      <details className="panel-fold" open>
        <summary>
          <span>متن و جزئیاتِ نریشن</span>
          <span className="panel-fold-hint">{toFa(scene.narration.length)} نویسه</span>
        </summary>
      <div className="field-label">
        <span>نریشن صحنه</span>
        {speaking ? (
          <button type="button" className="link-btn is-stop" onClick={onStopNarration}>
            <StopIcon size={13} /> توقف خواندن
          </button>
        ) : (
          <button
            type="button"
            className="link-btn"
            onClick={() => onPreviewNarration(selectedText || scene.narration)}
            disabled={!(selectedText || scene.narration.trim())}
            title={selectedText ? 'فقط متن انتخاب‌شده خوانده می‌شود' : 'کل متن صحنه خوانده می‌شود'}
          >
            <VolumeIcon size={13} /> {selectedText ? 'خواندن انتخاب' : 'خواندن همین صحنه'}
          </button>
        )}
      </div>
      <TextArea
        ref={narrationRef}
        className="narration-input"
        rows={5}
        dir="rtl"
        value={scene.narration}
        placeholder="متنی که هنگام نمایش این صحنه خوانده می‌شود…"
        onChange={(event) => patch({ narration: event.target.value })}
        onSelect={(event) => {
          const el = event.currentTarget;
          setSelection({ start: el.selectionStart ?? 0, end: el.selectionEnd ?? 0 });
        }}
        onKeyUp={(event) => {
          const el = event.currentTarget;
          setSelection({ start: el.selectionStart ?? 0, end: el.selectionEnd ?? 0 });
        }}
        onBlur={() => setSelection({ start: 0, end: 0 })}
      />
      <DiacriticBar
        value={scene.narration}
        onChange={(narration) => patch({ narration })}
        inputRef={narrationRef}
        lexicon={project.narration.diacriticLexicon}
        ezafe={ezafeModeFor(project.narration) === 'smart'}
        sukun={project.narration.sukun !== false}
        hasSelection={Boolean(selectedText)}
        onTip={setManualTip}
      />
      <EmojiBar
        value={scene.narration}
        onChange={(narration) => patch({ narration })}
        inputRef={narrationRef}
        onTip={setManualTip}
      />
      <div className="hint-row">
        <span>{toFa(scene.narration.length)} نویسه</span>
        {selectedText ? (
          <span className="selection-hint">
            {toFa(selectedText.length)} نویسه انتخاب شده — «خواندن انتخاب» یا اعراب‌گذاری روی همین بخش
          </span>
        ) : null}
        <span>≈ {toFa(Math.round(speechSeconds))} ثانیه گفتار</span>
      </div>
      {manualTip ? (
        <div className="diacritic-tip" role="status">
          {manualTip}
        </div>
      ) : null}
      <div className="notes-field">
        <div className="notes-field-head">
          <span>یادداشت گوینده</span>
          <span className="notes-field-hint">فقط در حالت تمرین دیده می‌شود · {toFa((scene.notes ?? '').length)} نویسه</span>
        </div>
        <TextArea
          className="notes-input"
          rows={3}
          dir="rtl"
          value={scene.notes ?? ''}
          placeholder="برای خودتان: روی چه چیزی تأکید کنید، چه عددی را بگویید، کجا مکث کنید…"
          onChange={(event) => patch({ notes: event.target.value })}
        />
      </div>
      {prepared && (prepared !== scene.narration || speechLocked) ? (
        <div className={`prepared-box${speechLocked ? ' is-locked' : ''}`}>
          <button
            type="button"
            className="link-btn"
            onClick={() => setShowPrepared((value) => !value)}
          >
            {showPrepared
              ? 'بستن متن آماده‌شده'
              : speechLocked
                ? 'متن دستیِ صدا (قفل‌شده)'
                : 'متن آماده‌شده برای صدا (خودکار)'}
          </button>
          {showPrepared ? (
            <>
              <div className="prepared-meta">
                حالت: {readingPlan(project.narration).mode.label} · اضافه:{' '}
                {ezafeModeFor(project.narration) === 'smart'
                  ? 'هوشمند'
                  : ezafeModeFor(project.narration) === 'lexicon'
                    ? 'فقط واژگان'
                    : 'خاموش'}{' '}
                · لحن: {TONE_LABEL[readingPlan(project.narration).tone]} · اعراب:{' '}
                {autoDiacriticsEnabled(project.narration) ? 'روشن' : 'خاموش'}
              </div>
              {homographs.length ? (
                <div className="homograph-note" dir="rtl" title="رفع ابهام با واژه‌های اطراف">
                  رفع ابهام:{' '}
                  {homographs
                    .slice(0, 3)
                    .map((item) => `${item.word} → ${item.chosen} (${item.context})`)
                    .join(' · ')}
                  {homographs.length > 3 ? ` و ${toFa(homographs.length - 3)} مورد دیگر` : ''}
                </div>
              ) : null}
              <div className="prepared-text" dir="rtl">
                {prepared.split(/(\s+)/).map((piece, index) =>
                  /^\s+$/.test(piece) || !piece ? (
                    <span key={index}>{piece}</span>
                  ) : (
                    <button
                      key={index}
                      type="button"
                      className="word-chip"
                      title="کلیک کنید تا تلفظ درست این واژه را ثبت کنید"
                      onClick={() => {
                        const bare = stripDiacritics(piece).replace(/[،.!؟:؛…«»()]/g, '');
                        setFixWord(bare);
                        setFixForm(piece);
                        setManualTip('تلفظ درست را بنویسید و «ذخیره تلفظ» را بزنید.');
                      }}
                    >
                      {piece}
                    </button>
                  ),
                )}
              </div>
              <div className="prepared-lock-row">
                <span className="prepared-lock-note">
                  {speechLocked
                    ? 'این متن دستی است؛ پیش‌پردازش خودکار دیگر رویش اعمال نمی‌شود.'
                    : 'اگر این متن را ویرایش کنید، به‌عنوان متن نهایی صدا ذخیره می‌شود و دیگر خودکار عوض نمی‌شود.'}
                </span>
                {speechLocked ? (
                  <button
                    type="button"
                    className="soft-btn"
                    onClick={() => patch({ speechOverride: null })}
                  >
                    بازگشت به پیش‌پردازش خودکار
                  </button>
                ) : (
                  <button
                    type="button"
                    className="soft-btn"
                    onClick={() => patch({ speechOverride: prepared })}
                  >
                    قفل این متن برای صدا
                  </button>
                )}
              </div>
              <TextArea
                className="prepared-input"
                rows={3}
                dir="rtl"
                value={prepared}
                placeholder="متن نهایی صدا…"
                onChange={(event) => patch({ speechOverride: event.target.value })}
              />
              {fixWord ? (
                <div className="fix-word-row" dir="rtl">
                  <span className="fix-word-label">تلفظ «{fixWord}»</span>
                  <TextInput
                    value={fixForm}
                    dir="rtl"
                    onChange={(event) => setFixForm(event.target.value)}
                    placeholder="مثال: پُر تَرَد دُد"
                  />
                  <button
                    type="button"
                    className="soft-btn"
                    disabled={!fixForm.trim()}
                    onClick={() => {
                      onSavePronunciation?.(fixWord, fixForm.trim());
                      setManualTip(`تلفظ «${fixWord}» ذخیره شد؛ در همه‌ی صحنه‌ها اعمال می‌شود.`);
                      setFixWord('');
                      setFixForm('');
                    }}
                  >
                    ذخیره تلفظ
                  </button>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setFixWord('');
                      setFixForm('');
                    }}
                  >
                    انصراف
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  void navigator.clipboard?.writeText(prepared).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1600);
                  });
                }}
              >
                {copied ? 'رونوشت شد ✓' : 'رونوشت متن آماده‌شده'}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      </details>
      ) : null}

      {!scene.narrationOff ? (
      <>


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
        min={0.8}
        /* بی‌سقف (۲٫۰٫۴۴): محور با طولِ فعلیِ صحنه باز می‌شود */
        max={Math.max(40, Math.ceil(scene.duration * 1.2))}
        step={0.5}
        format={(value) => `${toFa(value.toFixed(1)).replace('.', '٫')} ثانیه`}
        hint="بلندترکردنِ صحنه، حرکتِ مسیر را کندتر می‌کند (بدونِ سقف)"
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
      </>
      ) : null}
    </div>
  );
}

function MapFields({
  scene,
  onPatch,
  onPick,
  media,
}: {
  scene: MapScene;
  onPatch: (patch: Partial<MapScene['map']>) => void;
  onPick: () => void;
  media: MediaItem[];
}) {
  const snapshot = useRouteSnapshot(scene.map.from, scene.map.to, scene.map.mode);
  const routeMode = scene.map.routeMode ?? 'real';
  const presetId = activeMapPreset(scene.map);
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
        text: `${snapshot.error ?? 'سرویس مسیریابی در دسترس نیست'} — خط تقریبی رسم می‌شود. اگر شبکه‌ی شما مسیریابی OSM را می‌بندد، در پنجره‌ی نقشه → «سرور مسیریابی» آدرس یک سرور در دسترس را بدهید.`,
      };
    }
    return {
      tone: 'muted',
      text: 'در انتظار مسیر واقعی از OSM؛ تا رسیدن آن، خط تقریبی نمایش داده می‌شود',
    };
  })();

  const custom = Boolean(scene.map.fromPoint && scene.map.toPoint);

  return (
    <>
      <div className="route-pick-card">
        <div className="route-pick-head">
          <TargetIcon size={16} />
          <span>نقشه: شهرها، محله یا دو نقطه — یک پنجره</span>
        </div>
        <p>
          {custom
            ? `${scene.map.fromLabel || 'مبدأ'} ← ${scene.map.toLabel || 'مقصد'}`
            : 'در یک پنجره می‌توانید دو شهر را انتخاب کنید یا دو نقطه‌ی دقیق در شهر بگذارید؛ نقشه برداری است و به اینترنت نیاز ندارد. برای مسیر درون‌شهری، کارت «۱ مبدأ» یا «۲ مقصد» را انتخاب کنید و روی نقشه کلیک کنید — هر نقطه جدا قابل تعیین و اصلاح است.'}
        </p>
        <div className="route-pick-actions">
          <button type="button" className="soft-btn" onClick={onPick}>
            <TargetIcon size={14} /> {custom ? 'ویرایش روی نقشه' : 'انتخاب شهر یا نقطه روی نقشه'}
          </button>
          {custom ? (
            <button
              type="button"
              className="link-btn"
              onClick={() =>
                onPatch({ fromPoint: null, toPoint: null, fromLabel: '', toLabel: '', street: false, follow: 'route' })
              }
            >
              حذف نقطه‌ها
            </button>
          ) : null}
        </div>
      </div>

      <div className="field">
        <span className="field-label">
          مبدأ
          <span className="field-hint">شهر مرجع</span>
        </span>
        <CityPicker
          value={scene.map.from}
          onChange={(from) => onPatch(withCityChoice(scene.map, { from }))}
        />
      </div>

      <button
        type="button"
        className="soft-btn swap-row"
        onClick={() => onPatch(swapEndpoints(scene.map))}
      >
        <SwapIcon size={15} />
        جابه‌جایی مبدأ و مقصد
      </button>

      <div className="field">
        <span className="field-label">مقصد</span>
        <CityPicker
          value={scene.map.to}
          onChange={(to) => onPatch(withCityChoice(scene.map, { to }))}
        />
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

      <Toggle
        label="زیربنای خیابانی در زوم نزدیک"
        checked={Boolean(scene.map.street) || custom}
        onChange={(street) => onPatch({ street })}
        hint={custom ? 'برای نقطه‌های انتخابی همیشه روشن است' : 'در زوم نزدیک، بلوک‌ها و خیابان‌ها کشیده می‌شوند'}
      />

      {Boolean(scene.map.street) || custom ? (
        <Field
          label="جنس زیربنا"
          hint="«نقشه‌ی واقعی» کاشی OpenStreetMap را می‌آورد (از بسته‌ی محلی، بدون اینترنت هم تا زوم ۱۶)؛ «شماتیک آفلاین» بافتِ ساختگیِ برنامه است و نقشه‌ی واقعی نیست."
        >
          <Segmented
            options={BASEMAP_OPTIONS}
            value={scene.map.basemap ?? 'tiles'}
            onChange={(basemap) => onPatch({ basemap })}
          />
        </Field>
      ) : null}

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

      <Field label="دنبال‌کردن مسیر" hint="دوربین چطور مسیر را همراهی کند">
        <Segmented
          options={FOLLOW_OPTIONS}
          value={scene.map.follow ?? 'route'}
          onChange={(follow) => onPatch({ follow })}
        />
      </Field>

      <Slider
        label="سرعت حرکت روی مسیر"
        value={scene.map.speed ?? 1}
        min={0.25}
        max={4}
        step={0.05}
        format={(value) => (Math.abs(value - 1) < 0.01 ? 'عادی' : `${toFa(value.toFixed(2))}×`)}
        onChange={(speed) => onPatch({ speed })}
      />

      <Slider
        label="زوم دستی دوربین"
        value={scene.map.zoomBias}
        min={-1.5}
        max={3}
        step={0.05}
        format={(value) => {
          if (value === 0) return 'خودکار';
          const magnitude = Math.abs(value).toFixed(2);
          return value > 0
            ? `+${toFa(magnitude)} (نزدیک‌تر)`
            : `-${toFa(magnitude)} (دورتر)`;
        }}
        onChange={(zoomBias) => onPatch({ zoomBias })}
      />
      {Math.abs(scene.map.zoomBias) > 0.01 ? (
        <button type="button" className="link-btn" onClick={() => onPatch({ zoomBias: 0 })}>
          بازگشت به زوم خودکار
        </button>
      ) : null}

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

      <div className="divider" />
      <Field label="نمای دوربین" hint="دوربین نسبت به خط پیشرو کجا بایستد">
        <Segmented
          options={SHOT_OPTIONS}
          value={scene.map.shot ?? 'aerial'}
          onChange={(shot) => onPatch({ shot })}
        />
      </Field>
      {(scene.map.shot ?? 'aerial') !== 'aerial' ? (
        <Slider
          label="شدت جابه‌جایی دوربین"
          value={scene.map.shotStrength ?? 0.5}
          min={0}
          max={1}
          step={0.05}
          format={(value) => `${toFa(Math.round(value * 100))}٪`}
          onChange={(shotStrength) => onPatch({ shotStrength })}
        />
      ) : null}

      <div className="field">
        <span className="field-label">
          قالب آماده‌ی نقشه
          <span className="field-hint">
            {presetId
              ? MAP_PRESETS.find((preset) => preset.id === presetId)?.label
              : 'دلخواه'}
          </span>
        </span>
        <div className="preset-row">
          {MAP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-btn${presetId === preset.id ? ' is-active' : ''}`}
              title={preset.hint}
              onClick={() => onPatch(preset.patch)}
            >
              <svg width="34" height="10" viewBox="0 0 34 10" aria-hidden>
                <line
                  x1="2"
                  y1="5"
                  x2="32"
                  y2="5"
                  stroke="currentColor"
                  strokeWidth={Math.max(1, (preset.patch.routeWidth ?? 1) * 1.7)}
                  strokeDasharray={preset.patch.routeLine === 'dashed' ? '5 3' : undefined}
                  strokeLinecap="round"
                />
              </svg>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      <Field label="سبک خط مسیر" hint="درخشان: هاله‌ی نرم؛ ساده: خط یک‌دست؛ خط‌چین: مسیر پیش‌رو">
        <Segmented
          options={ROUTE_LINE_OPTIONS}
          value={scene.map.routeLine ?? 'glow'}
          onChange={(routeLine) =>
            onPatch({ routeLine: routeLine as 'glow' | 'solid' | 'dashed' })
          }
        />
      </Field>
      <Slider
        label="ضخامت خط مسیر"
        value={scene.map.routeWidth ?? 1}
        min={0.6}
        max={2}
        step={0.1}
        format={(value) => `${toFa(value.toFixed(1))}×`}
        onChange={(routeWidth) => onPatch({ routeWidth })}
      />
      <Toggle
        label="پیکان جهت حرکت"
        checked={Boolean(scene.map.routeArrow)}
        onChange={(routeArrow) => onPatch({ routeArrow })}
        hint="روی نوک خط طی‌شده، جهت پیشروی را نشان می‌دهد"
      />

      <Field
        label="توقف‌های مسیر و توضیح"
        hint="روی مسیر کارت توضیح (با تصویر اختیاری) باز می‌شود؛ زمان، رنگ و گردی گوشه قابل تنظیم است"
      >
        <CalloutEditor
          callouts={scene.map.callouts ?? []}
          duration={scene.duration}
          media={media}
          onChange={(callouts) => onPatch({ callouts })}
        />
      </Field>
    </>
  );
}

/** ویرایشگر توقف‌های مسیر (callout) */
function CalloutEditor({
  callouts,
  duration,
  media,
  onChange,
}: {
  callouts: MapCallout[];
  duration: number;
  media: MediaItem[];
  onChange: (callouts: MapCallout[]) => void;
}) {
  const update = (id: string, patch: Partial<MapCallout>) =>
    onChange(callouts.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const remove = (id: string) => onChange(callouts.filter((item) => item.id !== id));
  const add = () =>
    onChange([
      ...callouts,
      {
        id: `c${Date.now().toString(36)}`,
        at: 0.5,
        title: 'توقف',
        text: '',
        radius: 14,
        effect: 'slide',
        hold: 3.6,
      },
    ]);
  return (
    <div className="callout-editor">
      {callouts.map((callout, index) => (
        <div className="callout-card" key={callout.id}>
          <div className="callout-head">
            <span>توقف {toFa(index + 1)}</span>
            <button type="button" className="link-btn" onClick={() => remove(callout.id)}>
              حذف
            </button>
          </div>
          <Slider
            label="جای توقف روی مسیر"
            value={callout.at}
            min={0}
            max={1}
            step={0.01}
            format={(value) => `${toFa(Math.round(value * 100))}٪`}
            onChange={(at) => update(callout.id, { at })}
          />
          <TextInput
            dir="rtl"
            placeholder="عنوان توقف"
            value={callout.title ?? ''}
            onChange={(event) => update(callout.id, { title: event.target.value })}
          />
          <TextArea
            rows={2}
            dir="rtl"
            placeholder="توضیح کوتاه (متن کارت)"
            value={callout.text ?? ''}
            onChange={(event) => update(callout.id, { text: event.target.value })}
          />
          {(() => {
            const frames =
              callout.mediaIds ?? (callout.mediaId ? [callout.mediaId] : []);
            return (
              <>
                <div className="callout-frames">
                  {frames.length ? (
                    frames.map((id, frameIdx) => (
                      <span className="callout-frame-chip" key={`${id}-${frameIdx}`}>
                        {media.find((item) => item.id === id)?.name ?? 'تصویر'}
                        <button
                          type="button"
                          className="callout-frame-x"
                          aria-label="حذف فریم"
                          onClick={() =>
                            update(callout.id, {
                              mediaIds: frames.filter((_, k) => k !== frameIdx),
                              mediaId: null,
                            })
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="callout-frames-empty">بدون تصویر</span>
                  )}
                </div>
                <Select
                  value=""
                  onChange={(event) => {
                    const id = event.target.value;
                    if (!id) return;
                    update(callout.id, {
                      mediaIds: [...frames, id],
                      mediaId: null,
                      frameSeconds: callout.frameSeconds ?? 1.6,
                    });
                  }}
                >
                  <option value="">افزودن فریم تصویر…</option>
                  {media.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
                {frames.length > 1 ? (
                  <Slider
                    label="فاصله‌ی فریم‌ها"
                    value={callout.frameSeconds ?? 1.6}
                    min={0.6}
                    max={4}
                    step={0.1}
                    format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
                    onChange={(frameSeconds) => update(callout.id, { frameSeconds })}
                  />
                ) : null}
              </>
            );
          })()}

          <div className="callout-row">
            <Select
              value={callout.textEffect ?? 'none'}
              onChange={(event) =>
                update(callout.id, {
                  textEffect: event.target.value as MapCallout['textEffect'],
                })
              }
            >
              <option value="none">متن: بی‌افکت</option>
              <option value="typewriter">متن: ماشین‌تحریر</option>
            </Select>
          </div>
          <TextInput
            dir="rtl"
            placeholder="عبارتی که هایلایت شود (اختیاری)"
            value={callout.highlight ?? ''}
            onChange={(event) => update(callout.id, { highlight: event.target.value })}
          />

          <div className="callout-row">
            <Select
              value={callout.icon ?? ''}
              onChange={(event) =>
                update(callout.id, {
                  icon: (event.target.value || undefined) as MapCallout['icon'],
                })
              }
            >
              <option value="">آیکون: بدون آیکون</option>
              {GLYPH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  آیکون: {option.label}
                </option>
              ))}
            </Select>
            <Select
              value={callout.layout ?? 'auto'}
              onChange={(event) =>
                update(callout.id, { layout: event.target.value as MapCallout['layout'] })
              }
            >
              <option value="auto">چیدمان: خودکار</option>
              <option value="stack">چیدمان: یک‌ستونی</option>
              <option value="two">چیدمان: دوستونی</option>
            </Select>
          </div>
          <label className="callout-check">
            <input
              type="checkbox"
              checked={Boolean(callout.showIndex)}
              onChange={(event) => update(callout.id, { showIndex: event.target.checked })}
            />
            شماره‌ی توقف روی کارت
          </label>

          <div className="callout-row">
            <label className="callout-color">
              رنگ
              <input
                type="color"
                value={callout.color ?? '#4fd1c5'}
                onChange={(event) => update(callout.id, { color: event.target.value })}
              />
            </label>
            <label className="callout-color">
              گردی گوشه
              <input
                type="range"
                min={0}
                max={28}
                value={callout.radius ?? 14}
                onChange={(event) => update(callout.id, { radius: Number(event.target.value) })}
              />
            </label>
            <Select
              value={callout.effect ?? 'slide'}
              onChange={(event) =>
                update(callout.id, { effect: event.target.value as MapCallout['effect'] })
              }
            >
              {CALLOUT_EFFECTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <Slider
            label="مدت نمایش"
            value={callout.hold ?? 3.6}
            min={1.2}
            max={Math.max(2, Math.min(12, duration))}
            step={0.1}
            format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
            onChange={(hold) => update(callout.id, { hold })}
          />
        </div>
      ))}
      <button type="button" className="soft-btn" onClick={add}>
        <PlusIcon size={14} /> افزودن توقف
      </button>
    </div>
  );
}

function BulletsFields({
  scene,
  at,
  onChange,
}: {
  scene: BulletsScene;
  at: number;
  onChange: (scene: BulletsScene) => void;
}) {
  const ids = bulletIdsOf(scene);
  return (
    <div className="list-editor">
      <span className="field-label">موردهای فهرست</span>
      <span className="field-hint">
        افزودن و حذف در خطِ زمان با ورود و خروج نرم انجام می‌شود؛ جابه‌جایی هم همان مورد را حفظ می‌کند.
      </span>
      {scene.bullets.map((bullet, index) => (
        <div className="list-row" key={ids[index] ?? `bullet-${index + 1}`}>
          <span className="list-index">{toFa(index + 1)}</span>
          <TextInput
            value={bullet}
            onChange={(event) => {
              const id = ids[index];
              if (id) onChange(editBulletById(scene, id, event.target.value));
            }}
          />
          <button
            type="button"
            className="icon-btn"
            disabled={index === 0}
            onClick={() => onChange(moveBullet(scene, index, index - 1))}
            title="یک پله بالاتر"
          >
            <UpIcon size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            disabled={index === scene.bullets.length - 1}
            onClick={() => onChange(moveBullet(scene, index, index + 1))}
            title="یک پله پایین‌تر"
          >
            <DownIcon size={14} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-danger"
            onClick={() => onChange(removeBullet(scene, index, at))}
            title="حذف با انیمیشن خروج"
          >
            <TrashIcon size={14} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="soft-btn"
        onClick={() => onChange(addBullet(scene, 'مورد جدید', at))}
      >
        <PlusIcon size={14} /> افزودن مورد
      </button>
    </div>
  );
}

/**
 * انیمیشنِ قسمت‌های یک کارت (۲٫۱٫۰).
 *
 * خواستهٔ کاربر: «هر کارت عنوان، آیکون، مقدار و توضیح دارد؛ انیمیشن هر قسمت
 * جدا تنظیم شود، زمان‌بندی داشته باشد و ترتیب معکوس هم ممکن باشد». هر قسمت یک
 * ردیفِ جمع‌شو است: افکت، تأخیر و مدت؛ «ترتیبِ نمونه» همان زنجیرهٔ
 * بسته ← باز ← هایلایت ← شمارش را می‌نویسد.
 */
function StatPartsEditor({
  item,
  onChange,
}: {
  item: StatItem;
  onChange: (next: StatItem) => void;
}) {
  const [openPart, setOpenPart] = useState<StatPart | null>(null);
  const enabled = Boolean(item.parts && Object.keys(item.parts).length);
  const fxOf = (part: StatPart) => normalizePartFx(part, item.parts?.[part]);
  const patchPart = (part: StatPart, patch: Partial<StatPartFx>) => {
    const next: Record<string, StatPartFx> = { ...(item.parts ?? {}) } as Record<string, StatPartFx>;
    next[part] = { ...fxOf(part), ...patch };
    onChange({ ...item, parts: next as StatItem['parts'] });
  };
  const effectLabel = (value: string) =>
    PART_EFFECTS.find((entry) => entry.value === value)?.label ?? value;
  /** ترتیبِ فعلیِ قسمت‌ها؛ با فلش‌های هر ردیف عوض می‌شود (۲٫۱٫۳) */
  const orderedParts = [...STAT_PART_ORDER].sort(
    (a, b) => (fxOf(a).order ?? 1) - (fxOf(b).order ?? 1),
  );
  /**
   * جابه‌جاییِ یک پله در ترتیب: هم `order` و هم `delay` دو قسمت با هم عوض
   * می‌شوند تا زمان‌بندیِ واقعی هم همان ترتیبِ تازه را اجرا کند.
   */
  const movePart = (part: StatPart, direction: -1 | 1) => {
    const index = orderedParts.indexOf(part);
    const target = index + direction;
    if (target < 0 || target >= orderedParts.length) return;
    const other = orderedParts[target];
    const a = fxOf(part);
    const b = fxOf(other);
    const next: Record<string, StatPartFx> = { ...(item.parts ?? {}) } as Record<string, StatPartFx>;
    next[part] = { ...a, order: b.order ?? target + 1, delay: b.delay };
    next[other] = { ...b, order: a.order ?? index + 1, delay: a.delay };
    onChange({ ...item, parts: next as StatItem['parts'] });
  };

  return (
    <div className="card-parts">
      <div className="card-parts-head">
        <span className="field-label">قسمت‌های کارت</span>
        <button
          type="button"
          className={`soft-btn${enabled ? ' is-quiet' : ''}`}
          onClick={() => onChange({ ...item, parts: enabled ? undefined : sampleParts() })}
        >
          {enabled ? 'حذفِ انیمیشنِ قسمت‌ها' : 'افزودن انیمیشنِ قسمت‌ها'}
        </button>
      </div>
      {enabled ? (
        <>
          <span className="field-hint">
            هر قسمت افکت، تأخیر و مدتِ خودش را دارد؛ همه با ease-in-out پروژه.
          </span>
          {orderedParts.map((part) => {
            const fx = fxOf(part);
            const open = openPart === part;
            const effectValue =
              fx.emphasis === 'countDown'
                ? 'countDown'
                : fx.emphasis === 'count'
                  ? 'countUp'
                  : fx.enter;
            const orderIndex = orderedParts.indexOf(part);
            return (
              <div className={`part-row${open ? ' is-open' : ''}`} key={part}>
                <div className="part-row-line">
                  <span className="part-row-order" aria-hidden="true">
                    {toFa(orderIndex + 1)}
                  </span>
                  <button
                    type="button"
                    className="part-row-head"
                    onClick={() => setOpenPart(open ? null : part)}
                    aria-expanded={open}
                  >
                    <span className="part-row-name">{STAT_PART_LABEL[part]}</span>
                    <span className="part-row-meta">
                      {effectLabel(effectValue)} · {toFa(fx.delay.toFixed(2)).replace('.', '٫')}s
                      {fx.emphasis === 'highlight' ? ' · هایلایت' : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-ghost"
                    aria-label="یک پله بالاتر"
                    title="یک پله بالاتر در ترتیب"
                    disabled={orderIndex === 0}
                    onClick={() => movePart(part, -1)}
                  >
                    <UpIcon size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-ghost"
                    aria-label="یک پله پایین‌تر"
                    title="یک پله پایین‌تر در ترتیب"
                    disabled={orderIndex === orderedParts.length - 1}
                    onClick={() => movePart(part, 1)}
                  >
                    <DownIcon size={12} />
                  </button>
                </div>
                {open ? (
                  <div className="part-row-body">
                    <span className="field-hint">{STAT_PART_NOTE[part]}</span>
                    {/*
                      کادرِ انیمیشنِ کامل (۲٫۱٫۳): همهٔ افکت‌ها به‌علاوهٔ «شمارشِ
                      افزایشی» و «شمارشِ کاهشی» برای عدد — خواستهٔ کاربر:
                      «عددی که افزایشی/کاهشی نشان داده می‌شود از منوی انیمیشن
                      قابلِ انتخاب نیست».
                    */}
                    <Select
                      value={effectValue}
                      onChange={(event) => {
                        const value = event.target.value as PartEffectId;
                        if (value === 'countUp' || value === 'countDown') {
                          patchPart(part, { emphasis: value === 'countUp' ? 'count' : 'countDown' });
                          return;
                        }
                        patchPart(part, {
                          enter: value,
                          emphasis:
                            fx.emphasis === 'count' || fx.emphasis === 'countDown'
                              ? 'none'
                              : fx.emphasis,
                        });
                      }}
                    >
                      {PART_EFFECTS.filter(
                        (option) =>
                          part === 'value' ||
                          (option.value !== 'countUp' && option.value !== 'countDown'),
                      ).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label} — {option.note}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={fx.easing ?? ''}
                      onChange={(event) =>
                        patchPart(part, {
                          easing:
                            (event.target.value || undefined) as StatPartFx['easing'],
                        })
                      }
                    >
                      <option value="">easing پروژه (ease-in-out)</option>
                      {PART_EASINGS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                    <Slider
                      label="تأخیر از ورودِ کارت"
                      value={Math.round(fx.delay * 100)}
                      min={0}
                      max={PART_DELAY_MAX * 100}
                      step={5}
                      format={(value) => `${toFa((Math.round(value) / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
                      onChange={(value) => patchPart(part, { delay: value / 100 })}
                    />
                    <Slider
                      label="مدتِ افکت"
                      value={Math.round(fx.duration * 100)}
                      min={PART_DURATION_MIN * 100}
                      max={PART_DURATION_MAX * 100}
                      step={5}
                      format={(value) => `${toFa((Math.round(value) / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
                      onChange={(value) => patchPart(part, { duration: value / 100 })}
                    />
                    {part === 'title' ? (
                      <Toggle
                        label="هایلایتِ عنوان"
                        hint="نوارِ رنگی بعد از ورود، پشتِ عنوان کشیده می‌شود"
                        checked={fx.emphasis === 'highlight'}
                        onChange={(on) =>
                          patchPart(part, { emphasis: on ? 'highlight' : 'none' })
                        }
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      ) : (
        <span className="field-hint">
          بدونِ تنظیم، کارت یک‌جا وارد می‌شود. با «افزودن» مراحلِ نمونه ساخته
          می‌شود: عنوان، آیکون، مقدار و توضیح به‌ترتیب.
        </span>
      )}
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
  /** پیامِ کوتاهِ «ذخیره شد» بدونِ بازکردنِ پنجره */
  const [saved, setSaved] = useState<number | null>(null);
  const savedHint = () => {
    setSaved(Date.now());
    window.setTimeout(() => setSaved(null), 2400);
  };
  return (
    <div className="list-editor">
      <span className="field-label">شاخص‌ها</span>
      <span className="field-hint">
        ترتیبِ نمایش با درگ روی بوم: کارت را بگیر و روی کارتِ دیگر رها کن.
      </span>
      {scene.stats.map((stat, index) => {
        /**
         * تغییرِ «ورود/نمایش/خروج» همین کارت (۲٫۱٫۵). با اولین تغییر،
         * انیمیشنِ قسمت‌ها هم روشن می‌شود تا محتوای کارت به ترتیب بیاید و
         * ترتیبِ برعکسِ خروج هم دیده شود.
         */
        const applyChoreo = (patch: Partial<CardChoreo>) => {
          let next = withCardChoreo(stat, patch);
          if (!hasStatParts(next)) next = { ...next, parts: sampleParts() };
          const list = [...scene.stats];
          list[index] = next;
          onChange(list);
        };
        return (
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
          <Select
            value={stat.icon ?? ''}
            onChange={(event) => {
              const next = [...scene.stats];
              next[index] = {
                ...stat,
                icon: (event.target.value || undefined) as GlyphName | undefined,
              };
              onChange(next);
            }}
          >
            <option value="">بدون آیکون</option>
            {GLYPH_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                آیکون {option.label}
              </option>
            ))}
          </Select>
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
              className="icon-btn"
              disabled={index === 0}
              onClick={() => onChange(moveItem(scene.stats, index, index - 1))}
              title="یک پله بالاتر"
            >
              <UpIcon size={14} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={index === scene.stats.length - 1}
              onClick={() => onChange(moveItem(scene.stats, index, index + 1))}
              title="یک پله پایین‌تر"
            >
              <DownIcon size={14} />
            </button>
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
          {/*
            گروهِ «خودِ کارت» (۲٫۱٫۳): تا حالا فقط اجزای داخلیِ کارت تنظیم
            می‌شد؛ خواستهٔ کاربر: «تنظیماتِ خودِ کارت (اینکه چطور نمایش داده
            شود) نیست». رنگِ بدنه، گردیِ گوشه، سایهٔ نرم و اندازه اینجاست و
            از «قسمت‌های کارت» جدا است.
          */}
          <div className="card-look">
            <div className="card-look-head">
              <span className="field-label">خودِ کارت</span>
              <span className="field-hint">ظاهرِ کادر، جدا از انیمیشنِ اجزا</span>
            </div>
            <div className="trail-color-row">
              <label className="callout-color">
                رنگِ بدنه
                <input
                  type="color"
                  aria-label="رنگِ بدنهٔ کارت"
                  value={stat.tint ?? '#ffffff'}
                  onChange={(event) => {
                    const next = [...scene.stats];
                    next[index] = { ...stat, tint: event.target.value };
                    onChange(next);
                  }}
                />
              </label>
              {stat.tint ? (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    const next = [...scene.stats];
                    next[index] = { ...stat, tint: undefined };
                    onChange(next);
                  }}
                >
                  رنگِ پیش‌فرضِ تم
                </button>
              ) : (
                <span className="field-hint">هم‌رنگ پنلِ تم</span>
              )}
            </div>
            <Slider
              label="گردیِ گوشه"
              value={Math.round(stat.radius ?? 22)}
              min={8}
              max={40}
              step={1}
              format={(value) => `${toFa(Math.round(value))} پیکسل`}
              onChange={(value) => {
                const next = [...scene.stats];
                next[index] = { ...stat, radius: Math.round(value) };
                onChange(next);
              }}
            />
            <Toggle
              label="سایهٔ نرم زیرِ کارت"
              hint="کارت را کمی از پس‌زمینه جدا می‌کند"
              checked={Boolean(stat.shadow)}
              onChange={(on) => {
                const next = [...scene.stats];
                next[index] = { ...stat, shadow: on };
                onChange(next);
              }}
            />
            {/*
              هایلایتِ عنوانِ کارت (۲٫۷٫۰): رنگ، ضخامت، گردی، جهت و زمان‌بندی.
              خواستهٔ کاربر: «هایلایت‌ها هم قابلِ تنظیم باشند؛ از کدام جهت، چه
              رنگی، گردیِ گوشه‌ها چقدر».
            */}
            <Toggle
              label="نوارِ هایلایتِ عنوان"
              hint="پشتِ عنوانِ همین کارت، نوارِ رنگی کشیده می‌شود"
              checked={Boolean(stat.titleHighlight)}
              onChange={(on) => {
                const next = [...scene.stats];
                next[index] = {
                  ...stat,
                  titleHighlight: on ? { ...DEFAULT_TITLE_HIGHLIGHT } : null,
                };
                onChange(next);
              }}
            />
            {stat.titleHighlight ? (
              <>
                <Field label="جهتِ نوار">
                  <Select
                    value={stat.titleHighlight.dir}
                    onChange={(event) => {
                      const next = [...scene.stats];
                      next[index] = {
                        ...stat,
                        titleHighlight: {
                          ...stat.titleHighlight!,
                          dir: event.target.value as 'start' | 'end' | 'center',
                        },
                      };
                      onChange(next);
                    }}
                  >
                    {(['end', 'start', 'center'] as const).map((dir) => (
                      <option key={dir} value={dir}>
                        {HIGHLIGHT_DIR_LABELS[dir]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="رنگِ نوار" hint="خالی = رنگِ لهجهٔ صحنه">
                  <input
                    className="input"
                    type="color"
                    value={stat.titleHighlight.color || scene.accent || '#38e8c8'}
                    onChange={(event) => {
                      const next = [...scene.stats];
                      next[index] = {
                        ...stat,
                        titleHighlight: { ...stat.titleHighlight!, color: event.target.value },
                      };
                      onChange(next);
                    }}
                  />
                </Field>
                <Slider
                  label="گردیِ گوشهٔ نوار"
                  value={Math.round(stat.titleHighlight.radius)}
                  min={HIGHLIGHT_LIMITS.radius.min}
                  max={HIGHLIGHT_LIMITS.radius.max}
                  step={HIGHLIGHT_LIMITS.radius.step}
                  format={(value) => `${toFa(Math.round(value))} پیکسل`}
                  onChange={(value) => {
                    const next = [...scene.stats];
                    next[index] = {
                      ...stat,
                      titleHighlight: { ...stat.titleHighlight!, radius: Math.round(value) },
                    };
                    onChange(next);
                  }}
                />
                <Slider
                  label="ضخامتِ نوار"
                  value={Math.round(stat.titleHighlight.thickness * 100)}
                  min={HIGHLIGHT_LIMITS.thickness.min * 100}
                  max={HIGHLIGHT_LIMITS.thickness.max * 100}
                  step={HIGHLIGHT_LIMITS.thickness.step * 100}
                  format={(value) => `${toFa(Math.round(value))}٪`}
                  onChange={(value) => {
                    const next = [...scene.stats];
                    next[index] = {
                      ...stat,
                      titleHighlight: { ...stat.titleHighlight!, thickness: value / 100 },
                    };
                    onChange(next);
                  }}
                />
                <Slider
                  label="مکث قبل از نوار"
                  value={Math.round(stat.titleHighlight.delay * 100)}
                  min={HIGHLIGHT_LIMITS.delay.min * 100}
                  max={HIGHLIGHT_LIMITS.delay.max * 100}
                  step={HIGHLIGHT_LIMITS.delay.step * 100}
                  format={(value) => `${toFa((value / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
                  onChange={(value) => {
                    const next = [...scene.stats];
                    next[index] = {
                      ...stat,
                      titleHighlight: { ...stat.titleHighlight!, delay: value / 100 },
                    };
                    onChange(next);
                  }}
                />
                <Slider
                  label="مدتِ کشیده‌شدن"
                  value={Math.round(stat.titleHighlight.duration * 100)}
                  min={HIGHLIGHT_LIMITS.duration.min * 100}
                  max={HIGHLIGHT_LIMITS.duration.max * 100}
                  step={HIGHLIGHT_LIMITS.duration.step * 100}
                  format={(value) => `${toFa((value / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
                  onChange={(value) => {
                    const next = [...scene.stats];
                    next[index] = {
                      ...stat,
                      titleHighlight: { ...stat.titleHighlight!, duration: value / 100 },
                    };
                    onChange(next);
                  }}
                />
              </>
            ) : null}
            <Slider
              label="اندازهٔ همین کارت"
              value={Math.round((stat.scale ?? 1) * 100)}
              min={60}
              max={200}
              step={1}
              format={(value) => `${toFa(Math.round(value))}٪`}
              hint="دستگیره‌های دورِ کارت روی بوم هم همین اندازه را عوض می‌کنند"
              onChange={(value) => {
                const next = [...scene.stats];
                next[index] = { ...stat, scale: value / 100 };
                onChange(next);
              }}
            />
          </div>
          {/*
            «ورود، نمایش و خروجِ همین کارت» (۲٫۱٫۵). خواستهٔ کاربر: «برای هر کارت
            نحوه ورود و نمایش و خروج قابل تنظیم باشه؛ کارت با حالت جمع وارد شود،
            کشویی باز شود، داخلش به ترتیب نمایش داده شود و خروج هم معکوسِ همان».
          */}
          <div className="card-look card-choreo">
            <div className="card-look-head">
              <span className="field-label">ورود، نمایش و خروج</span>
              <span className="field-hint">فقط همین کارت</span>
            </div>
            <Select
              value={cardChoreo(stat).enter}
              onChange={(event) =>
                applyChoreo({ enter: event.target.value as CardEnterMode })
              }
            >
              {CARD_ENTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} — {option.note}
                </option>
              ))}
            </Select>
            <Slider
              label="مکث قبل از بازشدن"
              value={Math.round(cardChoreo(stat).openDelay * 100)}
              min={CARD_CHOREO_LIMITS.openDelay.min * 100}
              max={CARD_CHOREO_LIMITS.openDelay.max * 100}
              step={5}
              format={(value) => `${toFa((Math.round(value) / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
              onChange={(value) => applyChoreo({ openDelay: value / 100 })}
            />
            <Slider
              label="مدتِ بازشدنِ کشویی"
              value={Math.round(cardChoreo(stat).openDuration * 100)}
              min={CARD_CHOREO_LIMITS.openDuration.min * 100}
              max={CARD_CHOREO_LIMITS.openDuration.max * 100}
              step={5}
              format={(value) => `${toFa((Math.round(value) / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
              onChange={(value) => applyChoreo({ openDuration: value / 100 })}
            />
            <Select
              value={cardChoreo(stat).exit}
              onChange={(event) => applyChoreo({ exit: event.target.value as CardExitMode })}
            >
              {CARD_EXIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} — {option.note}
                </option>
              ))}
            </Select>
            <Slider
              label="مدتِ خروج"
              value={Math.round(cardChoreo(stat).exitDuration * 100)}
              min={CARD_CHOREO_LIMITS.exitDuration.min * 100}
              max={CARD_CHOREO_LIMITS.exitDuration.max * 100}
              step={5}
              format={(value) => `${toFa((Math.round(value) / 100).toFixed(2)).replace('.', '٫')} ثانیه`}
              onChange={(value) => applyChoreo({ exitDuration: value / 100 })}
            />
            <span className="field-hint">
              ترتیبِ نمایش و خروجِ محتوای کارت همان «قسمت‌های کارت» است؛ خروج برعکسِ
              ورود اجرا می‌شود.
            </span>
            {hasStatParts(stat) ? null : (
              <span className="field-hint">
                با اولین تغییر، انیمیشنِ قسمت‌ها هم روشن می‌شود تا محتوا به ترتیب بیاید.
              </span>
            )}
          </div>
          <StatPartsEditor
            item={stat}
            onChange={(next) => {
              const list = [...scene.stats];
              list[index] = next;
              onChange(list);
            }}
          />
          {/*
            ذخیرهٔ همین کارت به‌عنوان الگو (۲٫۱٫۱) تا در پنلِ «المان‌ها» چندبار
            قابلِ استفاده باشد — با همان انیمیشنِ قسمت‌ها و اندازه‌اش.
          */}
          <button
            type="button"
            className="soft-btn"
            onClick={() => {
              saveCardPreset(stat);
              savedHint();
            }}
          >
            <SaveIcon size={14} /> ذخیره به‌عنوان الگو
          </button>
        </div>
        );
      })}
      <button
        type="button"
        className="soft-btn"
        onClick={() =>
          onChange([...scene.stats, { label: 'شاخص جدید', value: '۰', hint: '', icon: 'chart' }])
        }
      >
        <PlusIcon size={14} /> افزودن شاخص
      </button>
      {saved ? (
        <span className="field-hint" role="status">
          الگوی کارت ذخیره شد؛ در تبِ «المان‌ها» بخشِ «الگوهای کارت» پیدایش می‌کنی.
        </span>
      ) : null}
    </div>
  );
}

/** جابه‌جایی یک مورد در فهرست (ترتیب نمایش روی اسلاید) */
function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/* ---------------- کتابخانه‌ی تصاویر ---------------- */

function useUpload(
  project: Project,
  onUpdateMedia: (items: MediaItem[]) => void,
  onAdded?: (ids: string[]) => void,
) {
  const [busy, setBusy] = useState(false);

  const upload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const items: MediaItem[] = [];
      for (const file of Array.from(files).slice(0, 10)) {
        if (!file.type.startsWith('image/')) continue;
        items.push(await fileToMedia(file));
      }
      if (items.length) {
        onUpdateMedia([...(project.media ?? []), ...items]);
        onAdded?.(items.map((item) => item.id));
      }
    } catch {
      /* فایل نامعتبر نادیده گرفته می‌شود */
    } finally {
      setBusy(false);
    }
  };

  return { busy, upload };
}

function UploadButton({
  onFiles,
  label = 'افزودن تصویر',
  busy,
}: {
  onFiles: (files: FileList | null) => void;
  label?: string;
  busy?: boolean;
}) {
  return (
    <label className="soft-btn upload-btn">
      <ImageIcon size={15} />
      {busy ? 'در حال افزودن…' : label}
      <input
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          void onFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </label>
  );
}

function MediaStrip({
  project,
  selected,
  onToggle,
  onRemove,
}: {
  project: Project;
  selected: string[];
  onToggle: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const media = project.media ?? [];
  if (!media.length) {
    return <p className="field-hint">هنوز تصویری اضافه نشده است؛ از دکمه‌ی بالا استفاده کنید.</p>;
  }
  return (
    <div className="media-strip">
      {media.map((item) => {
        const index = selected.indexOf(item.id);
        return (
          <div
            key={item.id}
            className={`media-thumb${index >= 0 ? ' is-selected' : ''}`}
            title={item.name}
          >
            <button type="button" onClick={() => onToggle(item.id)}>
              <img src={item.src} alt={item.name} />
              {index >= 0 ? <span className="media-order">{toFa(index + 1)}</span> : null}
            </button>
            {onRemove ? (
              <button
                type="button"
                className="media-remove"
                onClick={() => onRemove(item.id)}
                aria-label="حذف تصویر"
              >
                <TrashIcon size={12} />
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- زوم روی محله ---------------- */

/**
 * رنگ‌های پیشنهادی مسیر درون‌محله‌ای (۲٫۰٫۱۵). سبزِ تأکیدِ پروژه روی نقشه‌ی
 * روشن و شلوغ OSM گم می‌شد؛ این فهرست رنگ‌هایی است که روی نقشه‌ی خیابانی
 * خوانا می‌مانند. مقدار خالی = رنگ تأکید پروژه.
 */
const ROUTE_COLORS = [
  { value: '', label: 'خودکار (رنگ تأکید پروژه)' },
  { value: '#0a84ff', label: 'آبی' },
  { value: '#e0393e', label: 'قرمز' },
  { value: '#ff8f1f', label: 'نارنجی' },
  { value: '#7b3fe4', label: 'بنفش' },
  { value: '#111827', label: 'مشکی' },
  { value: '#ffffff', label: 'سفید' },
];

/**
 * قالب‌های آمادهٔ نقشهٔ کریدور (۲٫۰٫۱۶): هر قالب چند تنظیم مرتبط را با هم
 * می‌گذارد تا کاربر لازم نباشد تک‌تک فیلدها را برای یک نمای خوب جابه‌جا کند.
 */
const ROUTE_PRESETS: Array<{
  id: string;
  label: string;
  hint: string;
  patch: Partial<FocusSceneData>;
}> = [
  {
    id: 'street',
    label: 'کریدور خیابانی',
    hint: 'زوم خیابان، خط ضخیم آبی روی جادهٔ واقعی، پیکان جهت روشن',
    patch: {
      routeGeometry: 'real',
      routeView: 'street',
      routeWidth: 1.6,
      routeColor: '#0a84ff',
      routeArrow: true,
      zoom: 0.8,
    },
  },
  {
    id: 'neighborhood',
    label: 'نمای محله',
    hint: 'قاب بازترِ محله، خط نازک با رنگ تأکید پروژه',
    patch: {
      routeGeometry: 'real',
      routeView: 'neighborhood',
      routeWidth: 1,
      routeColor: '',
      routeArrow: true,
      zoom: 0.6,
    },
  },
  {
    id: 'schematic',
    label: 'قوس شماتیک',
    hint: 'مسیر ساده و خوانا بدون وابستگی به مسیریابی (کل مسیر در کادر)',
    patch: {
      routeGeometry: 'arc',
      routeView: 'wide',
      routeWidth: 1.2,
      routeColor: '#ff8f1f',
      routeArrow: true,
      routeSpeed: 1,
    },
  },
];

/** نام مکان هدف برای متن‌های مسیر درون‌محله‌ای */
function targetLabelFor(scene: FocusScene): string {
  return scene.focus.targetLabel || 'مکان هدف';
}

export function FocusFields({
  scene,
  project,
  onUpdate,
  onPick,
  onPreviewStop,
  stopMoments,
}: {
  scene: FocusScene;
  project: Project;
  /**
   * نوشتنِ کلِ صحنه (۲٫۰٫۴۹).
   *
   * ایرادِ ریشه‌ای: پیش‌تر تغییرِ سرعت/زوم با `onPatch` روی `focus` نوشته
   * می‌شد و بلافاصله `onScene` صحنه را از همان پراپِ کهنه بازمی‌ساخت؛ یعنی
   * مقدارِ اسلایدر پاک می‌شد و «هیچ چیز عوض نمی‌شد». حالا هر تغییر یک‌جا و از
   * روی همین صحنه ساخته و یک‌بار نوشته می‌شود.
   */
  onUpdate: (next: FocusScene) => void;
  onPick: () => void;
  /**
   * پیش‌نمایش یک توقف (۲٫۰٫۲۱/۲۵): `center` = فریمِ کاملِ نمایش،
   * `enter` = پخش از کمی قبل از ایستادن تا انیمیشن ورود دیده شود.
   */
  onPreviewStop?: (
    kind: 'waypoint' | 'stop',
    index: number,
    mode?: 'center' | 'enter' | 'exit',
  ) => void;
  /** ثانیهٔ زمان‌بندی‌شدهٔ هر توقف (از رندرر) */
  stopMoments?: {
    waypoint: Array<number | null>;
    stop: Array<number | null>;
    duration: number;
  } | null;
}) {
  /** صحنهٔ تازه با یک وصله روی `focus` — بدون نوشتن (برای ترکیب با تغییرهای دیگر) */
  const withFocus = (patch: Partial<FocusSceneData>): FocusScene =>
    ({ ...scene, focus: { ...scene.focus, ...patch } } as FocusScene);
  /** نوشتنِ یک وصله روی `focus` */
  const onPatch = (patch: Partial<FocusSceneData>) => onUpdate(withFocus(patch));

  /**
   * باز/بستهٔ کارتِ هر توقف (۲٫۰٫۴۲): پیش‌تر همهٔ کارت‌ها با همهٔ فیلدهایشان باز
   * بودند و بخشِ «نقاط توقف» ده‌ها کنترلِ پشت‌سرهم داشت. حالا هر کارت پیش‌فرض
   * بسته است (فقط سرِ کارت: نام، زمان و حذف) و با کلیک روی سرش باز می‌شود.
   */
  const [openStopCards, setOpenStopCards] = useState<Record<string, boolean>>({});
  const stopCardOpen = (key: string) => openStopCards[key] === true;
  const toggleStopCard = (key: string) =>
    setOpenStopCards((prev) => ({ ...prev, [key]: !prev[key] }));
  const stopHeadClick = (key: string) => (event: React.MouseEvent<HTMLDivElement>) => {
    const element = event.target as HTMLElement;
    // کلیک روی کادرها و دکمه‌ها نباید کارت را باز/بسته کند
    if (element.closest('input, button, select, textarea, a')) return;
    toggleStopCard(key);
  };
  const target = scene.focus.target;
  /**
   * وضعیت مسیر واقعی بین هدف و نقطهٔ پایان (۲٫۰٫۱۴): پیش‌تر فقط یک قوس
   * شماتیک کشیده می‌شد و کاربر فکر می‌کرد مسیر حرکتی «خیابانی» است.
   */
  const pointRoute = usePointRouteSnapshot(target ?? null, scene.focus.toPoint ?? null, 'road');
  /**
   * طول مسیر برای پرده‌بندی (۲٫۰٫۱۸): هندسهٔ واقعی، و اگر نرسیده باشد فاصلهٔ
   * دو نقطه. با همین عدد، سهم/مدتِ حرکت و «طول صحنهٔ پیشنهادی» حساب می‌شود.
   */
  const legsSnapshot = useFocusLegsSnapshot(scene);
  const paceMeters = legsSnapshot.km > 0
    ? legsSnapshot.km * 1000
    : (() => {
        const to = scene.focus.toPoint;
        if (!target || !to) return 0;
        return Math.hypot(
          (target.lat - to.lat) * 111_320,
          (target.lon - to.lon) * 111_320 * Math.cos((target.lat * Math.PI) / 180),
        );
      })();
  /** مجموع توقف‌ها روی مسیر (نقطه‌های توقف‌دار + توقف‌های نسبی) */
  const holdsTotal = travelDuration(
    [
      ...(scene.focus.waypoints ?? []).map((item) => ({ at: 0.5, hold: Number(item.hold ?? 0) })),
      ...(scene.focus.routeStops ?? []).map((item) => ({ at: item.at, hold: Number(item.hold ?? 1.2) })),
    ],
    0,
  ) - 0.1;
  const paceNow = focusPace({
    duration: scene.duration,
    meters: paceMeters,
    speed: scene.focus.routeSpeed ?? 1,
    zoomSpeed: scene.focus.zoomSpeed ?? 1,
    autoDuration: scene.focus.paceDuration === true,
  });
  /**
   * شمارش توقف‌ها (۲٫۰٫۲۱): فقط برای خلاصهٔ پنل و روشن‌کردن دکمهٔ پیش‌نمایش.
   * عددِ ثانیه‌ای که روی بوم اجرا می‌شود را رندرر می‌دهد
   * (`focusStopMoment`)، تا پنل و پخش هیچ‌وقت دو عدد متفاوت نگویند.
   */
  const activeStops: Array<{ kind: 'waypoint' | 'stop'; index: number; hold: number }> = [];
  (scene.focus.waypoints ?? []).forEach((waypoint, index) => {
    const hold = Number(waypoint.hold ?? 0);
    if (hold > 0.02) activeStops.push({ kind: 'waypoint', index, hold });
  });
  (scene.focus.routeStops ?? []).forEach((stop, index) => {
    const hold = Number(stop.hold ?? 2);
    if (hold > 0.02) activeStops.push({ kind: 'stop', index, hold });
  });
  const scheduledHold = activeStops.reduce((sum, stop) => sum + stop.hold, 0);
  const hasStop = (kind: 'waypoint' | 'stop', index: number) =>
    activeStops.some((stop) => stop.kind === kind && stop.index === index);
  const previewStop = (
    kind: 'waypoint' | 'stop',
    index: number,
    mode: 'center' | 'enter' | 'exit' = 'center',
  ) => {
    onPreviewStop?.(kind, index, mode);
  };
  /** برچسبِ زمانِ توقف برای کارت پنل — «ایست در ۸٫۳ ثانیه از ۱۴» */
  const stopTimeLabel = (kind: 'waypoint' | 'stop', index: number): string | null => {
    const moment = stopMoments?.[kind]?.[index];
    if (moment === null || moment === undefined) return null;
    return `ایست در ${faSeconds(moment)} ثانیه`;
  };
  /**
   * با روشن‌بودن «طول صحنه از سرعت»، هر تغییر سرعت طول صحنه را هم به‌روز
   * می‌کند؛ نریشن اما کوتاه نمی‌شود (حداقل به اندازهٔ نریشن می‌ماند).
   */
  const applySpeed = (patch: Partial<FocusSceneData>) => {
    /**
     * همیشه یک‌جا نوشته می‌شود (۲٫۰٫۴۹): خودِ ضریب + طولِ صحنه در یک شیء.
     * قبلاً دو نوشتنِ پشتِ‌سرهم بود و دومی مقدارِ اولی را پاک می‌کرد؛ نتیجه
     * این بود که اسلایدرِ «سرعت حرکت» و «سرعت زوم» هیچ اثری نمی‌گذاشت.
     */
    const nextFocus = { ...scene.focus, ...patch };
    let next = { ...scene, focus: nextFocus } as FocusScene;
    /**
     * از ۲٫۰٫۴۳ پیش‌فرض این است که طولِ صحنه با سرعت هماهنگ شود: کاربر می‌گفت
     * «سرعت زیاد است و راهِ کم‌کردنش نیست»؛ حالا سرعت را کم می‌کند و صحنه
     * خودش بلندتر می‌شود تا همان مسیر آرام‌تر طی شود. با خاموش‌کردنِ کلید،
     * طولِ دستی دست‌نخورده می‌ماند.
     */
    if (scene.focus.paceDuration !== false) {
      const speed = patch.routeSpeed ?? nextFocus.routeSpeed ?? 1;
      const zoomSpeed = patch.zoomSpeed ?? nextFocus.zoomSpeed ?? 1;
      const suggested = focusPace({
        duration: scene.duration,
        meters: paceMeters,
        speed,
        zoomSpeed,
        autoDuration: true,
      }).suggestedDuration;
      const narration = autoDuration(scene.narration, project.narration.rate);
      next = {
        ...next,
        /* بی‌سقف (۲٫۰٫۴۴): طولِ صحنه محدودیت ندارد */
        duration: Math.round(Math.max(suggested + holdsTotal, narration) * 10) / 10,
        autoDuration: false,
      };
    }
    onUpdate(next);
  };
  /**
   * جا باز کردن برای توقف‌های بلند (۲٫۰٫۲۸): تا وقتی سقفِ مدت توقف ۶ ثانیه
   * بود لازم نبود، ولی با توقف‌های ۱۰–۲۰ ثانیه‌ای، صحنه باید به‌قدری بلند
   * شود که توقف‌ها فشرده و کوتاه نشوند (`planStops` مازاد را مقیاس می‌کند).
   * فقط بلندتر می‌کند، هرگز کوتاه نمی‌کند.
   */
  const makeRoomForHolds = (
    base: FocusScene,
    waypoints: Array<{ hold?: number }>,
    stops: Array<{ at?: number; hold?: number }>,
  ): FocusScene => {
    const holds = travelDuration(
      [
        ...waypoints.map((item) => ({ at: 0.5, hold: Number(item.hold ?? 0) })),
        ...stops.map((item) => ({ at: item.at ?? 0.5, hold: Number(item.hold ?? 2) })),
      ],
      0,
    ) - 0.1;
    const suggested = focusPace({
      duration: scene.duration,
      meters: paceMeters,
      speed: scene.focus.routeSpeed ?? 1,
      zoomSpeed: scene.focus.zoomSpeed ?? 1,
      autoDuration: true,
    }).suggestedDuration;
    const narration = autoDuration(scene.narration, project.narration.rate);
    const holdList = [
      ...waypoints
        .map((item) => Number(item.hold ?? 0))
        .filter((value) => value > 0.02)
        .map((value) => ({ at: 0.5, hold: value })),
      ...stops
        .map((item) => Number(item.hold ?? 2))
        .filter((value) => value > 0.02)
        .map((value, index) => ({ at: Math.min(0.99, 0.3 + index * 0.2), hold: value })),
    ];
    let need = Math.round(Math.max(suggested + holds, narration) * 10) / 10;
    /**
     * چند گام اصلاح: با بلندشدنِ صحنه، سهمِ زوم و حرکت هم کمی بزرگ می‌شود؛
     * پس یک‌جا حساب‌کردن کافی نیست و تا جا شدنِ توقف‌ها چند بار تصحیح می‌کنیم.
     */
    for (let step = 0; step < 8; step += 1) {
      const tryPace = focusPace({
        duration: need,
        meters: paceMeters,
        speed: scene.focus.routeSpeed ?? 1,
        zoomSpeed: scene.focus.zoomSpeed ?? 1,
        autoDuration: true,
      });
      const plan = planStops({
        duration: need,
        zoomInEnd: Math.min(tryPace.zoomInEnd, Math.max(0.2, need * 0.4)),
        travelSeconds: tryPace.travelSeconds,
        holds: holdList,
      });
      const planned = plan.holds.reduce((sum, item) => sum + item.hold, 0);
      if (planned >= holds * 0.98) break;
      need = Math.round((need + (holds - planned) * 1.7) * 10) / 10;
    }
    if (need > base.duration + 0.05) {
      return { ...base, duration: need, autoDuration: false };
    }
    return base;
  };

  const setPaceDuration = (value: boolean) => {
    let next = withFocus({ paceDuration: value });
    if (value) {
      const suggested = focusPace({
        duration: scene.duration,
        meters: paceMeters,
        speed: scene.focus.routeSpeed ?? 1,
        zoomSpeed: scene.focus.zoomSpeed ?? 1,
        autoDuration: true,
      }).suggestedDuration;
      const narration = autoDuration(scene.narration, project.narration.rate);
      next = {
        ...next,
        /* بی‌سقف (۲٫۰٫۴۴): طولِ صحنه محدودیت ندارد */
        duration: Math.round(Math.max(suggested + holdsTotal, narration) * 10) / 10,
        autoDuration: false,
      };
    }
    onUpdate(next);
  };
  return (
    <>
      {/* سرتیترهای گروه‌بندی (۲٫۰٫۴۱): اول تنظیمات کلی، بعد مکان و مسیر، و
          در آخر نقاط توقف — ایراد کاربر «اول تنظیمات کلی باشد بعد نقاط توقف». */}
      <div className="panel-title small">
        <MapIcon size={15} /> تنظیمات کلی
      </div>
      <Field label="شهر مرجع">
        <CityPicker
          value={scene.focus.cityId}
          // نقطه‌ی هدف به شهر قبلی چسبیده بود؛ با عوض‌کردن شهر باید رها شود (۲٫۰٫۱)
          onChange={(cityId) => onPatch({ cityId, target: null })}
        />
      </Field>
      <Field label="نام محله یا محدوده">
        <TextInput
          value={scene.focus.areaLabel}
          onChange={(event) => onPatch({ areaLabel: event.target.value })}
          placeholder="مثلاً محله‌ی تحویلی"
        />
      </Field>
      <Field label="نام مکان هدف">
        <TextInput
          value={scene.focus.targetLabel}
          onChange={(event) => onPatch({ targetLabel: event.target.value })}
          placeholder="مثلاً مدرسه‌ی نمونه"
        />
      </Field>

      <Slider
        label="نزدیک‌نمایی"
        value={scene.focus.zoom}
        min={FOCUS_ZOOM_MIN}
        max={FOCUS_ZOOM_MAX}
        step={0.01}
        format={(value) => `${toFa(Math.round(value * 100))}٪`}
        onChange={(zoom) => onPatch({ zoom })}
        hint={`عرضِ کادرِ پایانی حدودِ ${toFa(focusFrameMeters(scene.focus.zoom))} متر؛ از ۱۰۰٪ به بعد هم نزدیک‌تر می‌شود`}
      />
      <Toggle
        label="نمایش حلقه‌ی محدوده"
        checked={scene.focus.showArea}
        onChange={(showArea) => onPatch({ showArea })}
      />
      <Toggle
        label="زیربنای خیابانی"
        checked={scene.focus.street}
        onChange={(street) => onPatch({ street })}
        hint="بلوک‌ها و خیابان‌های محله در زوم نزدیک"
      />
      {scene.focus.street ? (
        <Field label="جنس زیربنا" hint="برداری بدون اینترنت یا کاشی خیابانی">
          <Segmented
            options={BASEMAP_OPTIONS}
            value={scene.focus.basemap ?? 'tiles'}
            onChange={(basemap) => onPatch({ basemap })}
          />
        </Field>
      ) : null}

      <div className="divider" />
      <div className="panel-title small">
        <TargetIcon size={15} /> مکان و مسیر
      </div>
      <div className="route-pick-card">
        <div className="route-pick-head">
          <TargetIcon size={16} />
          <span>مکان دقیق روی نقشه</span>
        </div>
        <p>
          {target
            ? `${target.lat.toFixed(5)}, ${target.lon.toFixed(5)}`
            : `بدون نقطه‌ی دقیق؛ مرکز ${scene.focus.cityId} استفاده می‌شود.`}
        </p>
        <div className="route-pick-actions">
          <button type="button" className="soft-btn" onClick={onPick}>
            <TargetIcon size={14} /> {target ? 'جابه‌جایی مکان' : 'انتخاب مکان روی نقشه'}
          </button>
          {target ? (
            <button type="button" className="link-btn" onClick={() => onPatch({ target: null })}>
              حذف نقطه
            </button>
          ) : null}
        </div>
      </div>

      {/**
       * مسیر درون‌محله‌ای (۲٫۰٫۱۳): نقطهٔ دوم اختیاری؛ دوربین از مکان هدف تا
       * آن نقطه می‌رود و در پایان زوم اوت می‌کند.
       */}
      {target ? (
        <div className="route-pick-card">
          <div className="route-pick-head">
            <TargetIcon size={16} />
            <span>مسیر درون‌محله‌ای (اختیاری)</span>
          </div>
          <p>
            {scene.focus.toPoint
              ? `${targetLabelFor(scene)} ← ${scene.focus.toLabel || 'نقطهٔ پایان'} · ${
                  pointRoute.geometry
                    ? `${toFa(Math.round(pointRoute.geometry.km * 1000))} متر مسیر`
                    : 'خط مستقیم'
                } · ${toFa(
                  Math.round(
                    Math.hypot(
                      (target.lat - scene.focus.toPoint.lat) * 111_320,
                      (target.lon - scene.focus.toPoint.lon) *
                        111_320 *
                        Math.cos((target.lat * Math.PI) / 180),
                    ),
                  ),
                )} متر`
              : 'نقطهٔ دومی بگذار تا دوربین از مکان هدف تا آن نقطه حرکت کند و در پایان زوم اوت کند.'}
          </p>
          <div className="route-pick-actions">
            <button type="button" className="soft-btn" onClick={onPick}>
              <TargetIcon size={14} />
              {scene.focus.toPoint ? 'ویرایش هر دو نقطه' : 'انتخاب نقطهٔ پایان'}
            </button>
            {scene.focus.toPoint ? (
              <button
                type="button"
                className="link-btn"
                onClick={() => onPatch({ toPoint: null, toLabel: '' })}
              >
                حذف نقطهٔ پایان
              </button>
            ) : null}
          </div>
          {scene.focus.toPoint ? (
            <>
              <p className="route-note-text">
                {pointRoute.status === 'loading'
                  ? 'در حال گرفتن مسیر واقعی از OpenStreetMap…'
                  : pointRoute.geometry
                    ? 'مسیر حرکتی روی خیابان‌های واقعی است.'
                    : pointRoute.status === 'error'
                      ? 'سرویس مسیریابی در دسترس نیست؛ خط مستقیم رسم می‌شود.'
                      : 'در انتظار مسیر واقعی…'}
              </p>
              {/**
               * سرعت و رنگ مسیر (۲٫۰٫۱۵): مدتِ پردهٔ حرکت با طول واقعی مسیر
               * نرمال می‌شود؛ این اسلایدر همان سرعت را کم/زیاد می‌کند.
               */}
              <div className="route-color-row">
                <span className="field-label">قالب آمادهٔ نقشه</span>
                <div className="route-preset-row">
                  {ROUTE_PRESETS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="chip-btn"
                      title={item.hint}
                      onClick={() => onPatch(item.patch)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <Field
                label="هندسهٔ مسیر"
                hint="«جادهٔ واقعی» از سرویس مسیریابی OSM می‌آید (پیچ‌وخم خیابان‌ها)؛ «قوس شماتیک» فقط برای پیش‌نمایش آفلاین است."
              >
                <Segmented
                  options={[
                    { value: 'real', label: 'جادهٔ واقعی' },
                    { value: 'arc', label: 'قوس شماتیک' },
                  ]}
                  value={scene.focus.routeGeometry ?? 'real'}
                  onChange={(value) =>
                    onPatch({ routeGeometry: value as 'real' | 'arc' })
                  }
                />
              </Field>
              <Field label="نمای دوربین در حرکت">
                <Segmented
                  options={[
                    { value: 'street', label: 'خیابان' },
                    { value: 'neighborhood', label: 'محله' },
                    { value: 'wide', label: 'کل مسیر' },
                  ]}
                  value={scene.focus.routeView ?? 'street'}
                  onChange={(value) =>
                    onPatch({ routeView: value as 'street' | 'neighborhood' | 'wide' })
                  }
                />
              </Field>
              <Slider
                label="ضخامت خط مسیر"
                value={Math.round((scene.focus.routeWidth ?? 1) * 10)}
                min={6}
                max={20}
                step={1}
                format={(value) => `${toFa((value / 10).toFixed(1))}×`}
                onChange={(value) => onPatch({ routeWidth: value / 10 })}
              />
              <Toggle
                label="پیکان جهت حرکت"
                checked={scene.focus.routeArrow !== false}
                onChange={(routeArrow) => onPatch({ routeArrow })}
              />
              <Toggle
                label="مسیر رفت‌وبرگشت"
                checked={Boolean(scene.focus.routeRoundTrip)}
                onChange={(routeRoundTrip) => onPatch({ routeRoundTrip })}
                hint="به مبدأ برمی‌گردد؛ زمان حرکت خودکار دو برابر می‌شود"
              />

              <Slider
                label="سرعت حرکت روی مسیر"
                value={Math.round((scene.focus.routeSpeed ?? 1) * 10)}
                min={2}
                max={80}
                step={1}
                format={(value) => `${toFa((value / 10).toFixed(1))}×`}
                hint={`حرکت ${toFa(paceNow.travelSeconds.toFixed(1))} ثانیه${
                  paceMeters > 0 && paceNow.targetSpeed > 0
                    ? ` · ${toFa(paceNow.targetSpeed)} متر بر ثانیه`
                    : ''
                } · با کم‌کردنِ سرعت، طولِ صحنه بلندتر می‌شود تا همان مسیر آرام‌تر طی شود (۰٫۲× کندترین، ۸× تندترین)`}
                onChange={(value) => applySpeed({ routeSpeed: value / 10 })}
              />
              <Slider
                label="سرعت زوم"
                value={Math.round((scene.focus.zoomSpeed ?? 1) * 10)}
                min={2}
                max={30}
                step={1}
                format={(value) => `${toFa((value / 10).toFixed(1))}×`}
                hint={`زوم روی مبدأ ${toFa(paceNow.zoomInSeconds.toFixed(1))} ثانیه — هرچه کمتر، آرام‌تر (۰٫۲× کندترین)`}
                onChange={(value) => applySpeed({ zoomSpeed: value / 10 })}
              />
              <Toggle
                label="طول صحنه با سرعت هماهنگ شود"
                checked={scene.focus.paceDuration !== false}
                onChange={setPaceDuration}
                hint={`طولِ لازم برای این سرعت: ${toFa(paceNow.suggestedDuration.toFixed(1))} ثانیه — با تغییرِ سرعت، زمانِ صحنه خودکار تنظیم می‌شود (نریشن کوتاه نمی‌شود)`}
              />
              <button
                  type="button"
                  className="soft-btn"
                  onClick={() => setPaceDuration(true)}
                  title="طولِ صحنه را همان‌قدر می‌کند که این مسیر با این سرعت و این توقف‌ها طی شود"
                >
                  <RefreshIcon size={13} /> طولِ صحنه = {toFa(paceNow.suggestedDuration.toFixed(1))}{' '}
                  ثانیه برای این سرعت
                </button>
              <div className="route-color-row">
                <span className="field-label">رنگ مسیر</span>
                <div className="route-color-chips">
                  {ROUTE_COLORS.map((item) => {
                    const chosen = (scene.focus.routeColor ?? '') === item.value;
                    return (
                      <button
                        key={item.value || 'auto'}
                        type="button"
                        className={`route-color-chip${chosen ? ' is-active' : ''}`}
                        style={item.value ? { background: item.value } : undefined}
                        onClick={() => onPatch({ routeColor: item.value })}
                        title={item.label}
                        aria-label={item.label}
                      >
                        {item.value ? '' : 'خودکار'}
                      </button>
                    );
                  })}
                  <label className="callout-color route-color-custom">
                    رنگ دلخواه
                    <input
                      type="color"
                      value={scene.focus.routeColor || project.accent}
                      onChange={(event) => onPatch({ routeColor: event.target.value })}
                    />
                  </label>
                </div>
              </div>

              <div className="panel-sub-head">
                <StopIcon size={14} /> نقاط توقف
              </div>
              {/**
               * نقطه‌های مسیر + توقف‌ها (۲٫۰٫۲۱): هر نقطه یک کارت باز دارد —
               * نام، کلید «توقف روی این نقطه»، نوع نمایش (کارت/کالاوت/تصویر)،
               * متن، تصویر، سمت و مدت توقف. پیش‌تر فیلدها در یک ردیفِ تنگ
               * می‌افتادند و عملاً دیده نمی‌شدند («تنظیماتش نمی‌آید»).
               */}
              <div className="stop-section-head">
                <span className="field-label">
                  نقطه‌های مسیر ({toFa((scene.focus.waypoints ?? []).length)})
                </span>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    /**
                     * نقطهٔ تازه (۲٫۰٫۲۱): قبلاً روی مبدأ می‌افتاد و با نقطهٔ
                     * اول یکی می‌شد (فاصلهٔ ۰ متر). حالا ~۱۵۰ متر بعدِ آخرین
                     * نقطه می‌نشیند تا روی مسیر دیده شود و قابل جابه‌جایی باشد.
                     */
                    const list = scene.focus.waypoints ?? [];
                    const base = list[list.length - 1]?.point ?? target ?? { lat: 29.61, lon: 52.52 };
                    const hasPrevious = list.length > 0;
                    onPatch({
                      waypoints: [
                        ...list,
                        {
                          id: `wp-${Date.now().toString(36)}`,
                          label: `نقطهٔ ${toFa(list.length + 2)}`,
                          point: {
                            lat: base.lat + (hasPrevious ? 0.0009 : 0.0016),
                            lon: base.lon + (hasPrevious ? 0.0011 : 0.0011),
                          },
                          hold: 2.5,
                          card: '',
                          mediaId: null,
                          mode: 'card' as const,
                          side: 'auto' as const,
                          size: 1,
                          anim: 'reveal' as const,
                        },
                      ],
                    });
                  }}
                >
                  + افزودن نقطه
                </button>
              </div>
              <p className="route-note-text">
                {toFa(legsSnapshot.km.toFixed(2))} کیلومتر مسیر
                {legsSnapshot.real ? ' روی خیابان‌های واقعی' : ' — بخشی خط مستقیم'}. مسیر از
                نقطهٔ اول به دوم، سوم و … می‌رود؛ روی نقطه‌ای که «توقف» دارد می‌ایستد و نمایش
                انتخابی را نشان می‌دهد.
              </p>
              <div className={`stop-plan-summary${activeStops.length ? ' is-on' : ''}`}>
                {activeStops.length
                  ? `${toFa(activeStops.length)} توقف فعال · مجموع ${toFa(
                      scheduledHold.toFixed(1),
                    )} ثانیه ایستادن · ${(() => {
                      if (!stopMoments) return 'زمان‌بندی در حال محاسبه…';
                      const first =
                        stopMoments.waypoint.find((value) => value !== null) ??
                        stopMoments.stop.find((value) => value !== null) ??
                        null;
                      return first === null
                        ? 'زمان‌بندی نشد — نقطهٔ مسیر یا مسیر خوانده نشد'
                        : `اولین ایست در ثانیهٔ ${faSeconds(first)} از ${toFa(
                            scene.duration.toFixed(0),
                          )}`;
                    })()}`
                  : 'هنوز توقفی فعال نیست — کلید «توقف روی این نقطه» را روشن کن یا «+ افزودن توقف» بزن.'}
              </div>
              {(scene.focus.waypoints ?? []).map((waypoint, index) => {
                const patchPoint = (patch: Partial<typeof waypoint>) => {
                  const next = [...(scene.focus.waypoints ?? [])];
                  next[index] = { ...next[index], ...patch };
                  const base = withFocus({ waypoints: next });
                  /**
                   * یک‌جا نوشتن (۲٫۰٫۴۹): مقدارِ توقف و طولِ صحنه با هم می‌روند؛
                   * پیش‌تر نوشتنِ دوم مقدارِ اول را پاک می‌کرد و «توقف» ذخیره
                   * نمی‌شد.
                   */
                  onUpdate(
                    patch.hold !== undefined
                      ? makeRoomForHolds(base, next, scene.focus.routeStops ?? [])
                      : base,
                  );
                };
                const move = (delta: number) => {
                  const list = [...(scene.focus.waypoints ?? [])];
                  const to = index + delta;
                  if (to < 0 || to >= list.length) return;
                  [list[index], list[to]] = [list[to], list[index]];
                  onPatch({ waypoints: list });
                };
                const hold = Number(waypoint.hold ?? 0);
                return (
                  <div className={`stop-card${hold > 0 ? ' is-stopped' : ''}`} key={waypoint.id ?? index}>
                    <div
                      className="stop-card-head"
                      onClick={stopHeadClick(`wp:${waypoint.id ?? index}`)}
                    >
                      <button
                        type="button"
                        className={`stop-card-caret${stopCardOpen(`wp:${waypoint.id ?? index}`) ? ' is-open' : ''}`}
                        aria-expanded={stopCardOpen(`wp:${waypoint.id ?? index}`)}
                        onClick={() => toggleStopCard(`wp:${waypoint.id ?? index}`)}
                        title={
                          stopCardOpen(`wp:${waypoint.id ?? index}`)
                            ? 'بستن تنظیمات این نقطه'
                            : 'باز کردن تنظیمات این نقطه'
                        }
                      >
                        {stopCardOpen(`wp:${waypoint.id ?? index}`) ? '▾' : '▸'}
                      </button>
                      <span className="route-waypoint-num">{toFa(index + 2)}</span>
                      <input
                        className="input"
                        value={waypoint.label}
                        placeholder={`نقطهٔ ${toFa(index + 2)}`}
                        onChange={(event) => patchPoint({ label: event.target.value })}
                      />
                      {stopTimeLabel('waypoint', index) ? (
                        <span className="stop-time-badge">{stopTimeLabel('waypoint', index)}</span>
                      ) : null}
                      <button type="button" className="link-btn" onClick={() => move(-1)} title="بالا">
                        ▲
                      </button>
                      <button type="button" className="link-btn" onClick={() => move(1)} title="پایین">
                        ▼
                      </button>
                      <button
                        type="button"
                        className="link-btn is-danger"
                        onClick={() => {
                          const list = (scene.focus.waypoints ?? []).filter((_, item) => item !== index);
                          onPatch({
                            waypoints: list,
                            toPoint: list[0] ? { ...list[0].point } : null,
                            toLabel: list[0]?.label ?? '',
                          });
                        }}
                      >
                        حذف
                      </button>
                    </div>
                    {stopCardOpen(`wp:${waypoint.id ?? index}`) ? null : (
                      <p className="stop-card-summary">
                        {hold > 0
                          ? `توقف ${toFa(hold.toFixed(1)).replace('.', '٫')} ثانیه · ${
                              (waypoint.mode ?? 'card') === 'callout'
                                ? 'کالاوت'
                                : (waypoint.mode ?? 'card') === 'image'
                                  ? 'تصویر'
                                  : 'کارت'
                            }${stopTimeLabel('waypoint', index) ? ` · ${stopTimeLabel('waypoint', index)}` : ''}`
                          : 'بدون توقف — عبور از این نقطه'}
                        {' '}· برای ویرایش، سرِ کارت را بزن
                      </p>
                    )}
                    {stopCardOpen(`wp:${waypoint.id ?? index}`) ? (
                      <>
                    <Toggle
                      label={hold > 0 ? `توقف روی این نقطه (${toFa(hold.toFixed(1))} ثانیه)` : 'بدون توقف — عبور از این نقطه'}
                      checked={hold > 0}
                      onChange={(value) => patchPoint({ hold: value ? 2.5 : 0 })}
                    />
                    {hold > 0 ? (
                      <>
                        <div className="stop-card-label">نوع نمایش روی این نقطه</div>
                        <Segmented
                          options={[
                            { value: 'card', label: 'کارت' },
                            { value: 'callout', label: 'کالاوت' },
                            { value: 'image', label: 'تصویر' },
                          ]}
                          value={waypoint.mode ?? 'card'}
                          onChange={(value) =>
                            patchPoint({ mode: value as 'card' | 'callout' | 'image' })
                          }
                        />
                        <textarea
                          className="input stop-card-text"
                          rows={2}
                          value={waypoint.card ?? ''}
                          placeholder={
                            (waypoint.mode ?? 'card') === 'callout'
                              ? 'متن کالاوت — مثلاً: اینجا توقف می‌کنیم؛ نانوایی محله'
                              : (waypoint.mode ?? 'card') === 'image'
                                ? 'متن زیر تصویر — مثلاً: نمای مغازه در سال ۱۴۰۳'
                                : 'متن کارت — توضیح کوتاه این نقطه'
                          }
                          onChange={(event) => patchPoint({ card: event.target.value })}
                        />
                        <div className="stop-card-row">
                          <Select
                            value={waypoint.mediaId ?? ''}
                            onChange={(event) => patchPoint({ mediaId: event.target.value || null })}
                          >
                            <option value="">بدون تصویر</option>
                            {(project.media ?? []).map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                          </Select>
                          <Select
                            value={waypoint.side ?? 'auto'}
                            onChange={(event) =>
                              patchPoint({ side: event.target.value as 'auto' | 'left' | 'right' })
                            }
                          >
                            <option value="auto">سمت: خودکار</option>
                            <option value="left">سمت: چپ</option>
                            <option value="right">سمت: راست</option>
                          </Select>
                        </div>
                        <label className="stop-card-duration">
                          <span className="field-label">مدت توقف</span>
                          <input
                            className="range"
                            type="range"
                            min={0.5}
                            max={20}
                            step={0.5}
                            value={hold}
                            onChange={(event) => patchPoint({ hold: Number(event.target.value) })}
                          />
                          <span className="stop-seconds">
                            <input
                              className="stop-seconds-input"
                              type="number"
                              inputMode="decimal"
                              min={0.5}
                              max={60}
                              step={0.5}
                              value={hold}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (!Number.isFinite(value)) return;
                                patchPoint({ hold: Math.min(60, Math.max(0, value)) });
                              }}
                            />
                            <span>ثانیه</span>
                          </span>
                        </label>
                        <div className="stop-quick">
                          {[1, 2, 3, 5, 8].map((value) => (
                            <button
                              key={value}
                              type="button"
                              className={`chip-btn${Math.abs(hold - value) < 0.05 ? ' is-on' : ''}`}
                              onClick={() => patchPoint({ hold: value })}
                            >
                              {toFa(value)} ثانیه
                            </button>
                          ))}
                        </div>
                        <label className="stop-card-duration">
                          <span className="field-label">انیمیشن ورود</span>
                          <input
                            className="range"
                            type="range"
                            min={0.4}
                            max={6}
                            step={0.1}
                            value={Number(waypoint.animIn ?? 2.2)}
                            onChange={(event) => patchPoint({ animIn: Number(event.target.value) })}
                          />
                          <span className="stop-seconds">
                            <input
                              className="stop-seconds-input"
                              type="number"
                              inputMode="decimal"
                              min={0.4}
                              max={8}
                              step={0.1}
                              value={Number(waypoint.animIn ?? 2.2)}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (!Number.isFinite(value)) return;
                                patchPoint({ animIn: Math.min(8, Math.max(0.4, value)) });
                              }}
                            />
                            <span>ثانیه</span>
                          </span>
                        </label>
                        <div className="stop-card-duration stop-exit-mode">
                          <span className="field-label">حالتِ خروج</span>
                          <Select
                            value={stopExitMode(waypoint.animOutMode)}
                            onChange={(event) =>
                              patchPoint({
                                animOutMode: event.target.value as StopExitAnim,
                              })
                            }
                          >
                            {(Object.keys(STOP_EXIT_LABELS) as StopExitAnim[]).map((key) => (
                              <option key={key} value={key}>
                                {STOP_EXIT_LABELS[key]}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <p className="field-hint stop-exit-hint">
                          {STOP_EXIT_HINTS[stopExitMode(waypoint.animOutMode)]}
                        </p>
                        {hold > 0.02 ? (
                          <p className="field-hint stop-window-hint">
                            {(() => {
                              const real = stopHoldForAnim(
                                hold,
                                waypoint.animIn,
                                waypoint.animOut,
                                waypoint.animSpeed,
                                waypoint.animOutSpeed,
                              );
                              const w = stopAnimWindows(
                                real,
                                waypoint.animIn,
                                waypoint.animOut,
                                waypoint.animSpeed,
                                waypoint.animOutSpeed,
                              );
                              const split = `ورود ${faSeconds(w.enter)} · کامل ${faSeconds(
                                w.full,
                              )} · خروج ${faSeconds(w.exit)}`;
                              return real > hold + 0.05
                                ? `ایست ${faSeconds(hold)} → ${faSeconds(real)} ثانیه تا انیمیشن جا شود: ${split}`
                                : `از ${faSeconds(w.total)} ثانیه: ${split}`;
                            })()}
                          </p>
                        ) : null}
                        <label className="stop-card-duration">
                          <span className="field-label">مدتِ خروج</span>
                          <input
                            className="range"
                            type="range"
                            min={0.2}
                            max={2}
                            step={0.1}
                            disabled={stopExitMode(waypoint.animOutMode) === 'cut'}
                            value={Number(waypoint.animOut ?? 1.2)}
                            onChange={(event) => patchPoint({ animOut: Number(event.target.value) })}
                          />
                          <span className="stop-seconds">
                            <input
                              className="stop-seconds-input"
                              type="number"
                              inputMode="decimal"
                              min={0.2}
                              max={4}
                              step={0.1}
                              disabled={stopExitMode(waypoint.animOutMode) === 'cut'}
                              value={Number(waypoint.animOut ?? 1.2)}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (!Number.isFinite(value)) return;
                                patchPoint({ animOut: Math.min(4, Math.max(0.15, value)) });
                              }}
                            />
                            <span>ثانیه</span>
                          </span>
                        </label>
                        <label className="stop-card-duration">
                          <span className="field-label">سرعتِ انیمیشن</span>
                          <input
                            className="range"
                            type="range"
                            min={40}
                            max={250}
                            step={5}
                            value={Math.round(Number(waypoint.animSpeed ?? 1) * 100)}
                            onChange={(event) => patchPoint({ animSpeed: Number(event.target.value) / 100 })}
                          />
                          <b>{toFa(Math.round(Number(waypoint.animSpeed ?? 1) * 100))}٪</b>
                        </label>
                        <label className="stop-card-duration">
                          <span className="field-label">سرعتِ خروج</span>
                          <input
                            className="range"
                            type="range"
                            min={40}
                            max={250}
                            step={5}
                            disabled={stopExitMode(waypoint.animOutMode) === 'cut'}
                            value={Math.round(Number(waypoint.animOutSpeed ?? 1) * 100)}
                            onChange={(event) =>
                              patchPoint({ animOutSpeed: Number(event.target.value) / 100 })
                            }
                          />
                          <b>{toFa(Math.round(Number(waypoint.animOutSpeed ?? 1) * 100))}٪</b>
                        </label>
                        <label className="stop-card-duration">
                          <span className="field-label">اندازهٔ نمایش</span>
                          <input
                            className="range"
                            type="range"
                            min={60}
                            max={160}
                            step={5}
                            value={Math.round((Number(waypoint.size ?? 1) || 1) * 100)}
                            onChange={(event) =>
                              patchPoint({ size: Number(event.target.value) / 100 })
                            }
                          />
                          <b>{toFa(Math.round((Number(waypoint.size ?? 1) || 1) * 100))}٪</b>
                        </label>
                        <Select
                          value={waypoint.anim ?? 'reveal'}
                          onChange={(event) =>
                            patchPoint({
                              anim: event.target.value as
                                | 'reveal'
                                | 'fade'
                                | 'rise'
                                | 'pop'
                                | 'slide'
                                | 'zoom',
                            })
                          }
                        >
                          <option value="reveal">انیمیشن: پرده‌ای (خط ← کادر ← متن)</option>
                          <option value="reveal">انیمیشن: پرده‌ای (خط ← کادر ← متن)</option>
                      <option value="fade">انیمیشن: محوِ نرم</option>
                          <option value="rise">انیمیشن: بالا آمدن</option>
                          <option value="pop">انیمیشن: پرشِ کوچک</option>
                          <option value="slide">انیمیشن: سُر خوردن از نقطه</option>
                          <option value="zoom">انیمیشن: زوم از بزرگ</option>
                        </Select>
                        <label className="stop-card-duration">
                          <span className="field-label">جای کادر: افقی</span>
                          <input
                            className="range"
                            type="range"
                            min={-40}
                            max={40}
                            step={2}
                            value={Math.round(Number(waypoint.offsetX ?? 0) * 100)}
                            onChange={(event) =>
                              patchPoint({ offsetX: Number(event.target.value) / 100 })
                            }
                          />
                          <b>{toFa(Math.round(Number(waypoint.offsetX ?? 0) * 100))}٪</b>
                        </label>
                        <label className="stop-card-duration">
                          <span className="field-label">جای کادر: عمودی</span>
                          <input
                            className="range"
                            type="range"
                            min={-40}
                            max={40}
                            step={2}
                            value={Math.round(Number(waypoint.offsetY ?? 0) * 100)}
                            onChange={(event) =>
                              patchPoint({ offsetY: Number(event.target.value) / 100 })
                            }
                          />
                          <b>{toFa(Math.round(Number(waypoint.offsetY ?? 0) * 100))}٪</b>
                        </label>
                        <div className="stop-actions">
                          <button
                            type="button"
                            className="chip-btn"
                            onClick={() => patchPoint({ offsetX: 0, offsetY: 0 })}
                          >
                            ↺ جای خودکار کادر
                          </button>
                          {hasStop('waypoint', index) ? (
                            <button
                              type="button"
                              className="chip-btn stop-preview-btn"
                              onClick={() => previewStop('waypoint', index, 'enter')}
                            >
                              ▶ پخش ورودِ انیمیشن
                            </button>
                          ) : null}
                          {hasStop('waypoint', index) ? (
                            <button
                              type="button"
                              className="chip-btn"
                              onClick={() => previewStop('waypoint', index, 'exit')}
                            >
                              ▶ پخش خروجِ انیمیشن
                            </button>
                          ) : null}
                          {hasStop('waypoint', index) ? (
                            <button
                              type="button"
                              className="chip-btn"
                              onClick={() => previewStop('waypoint', index)}
                            >
                              فریمِ کاملِ نمایش
                            </button>
                          ) : null}
                        </div>
                      </>
                    ) : null}
                      </>
                    ) : null}
                  </div>
                );
              })}

              <div className="stop-section-head">
                <span className="field-label">توقف‌های روی مسیر (نسبت طول)</span>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() =>
                    onPatch({
                      routeStops: [
                        ...(scene.focus.routeStops ?? []),
                        {
                          at: 0.5,
                          label: `توقف ${(scene.focus.routeStops ?? []).length + 1}`,
                          mediaId: null,
                          hold: 2,
                          card: '',
                          mode: 'card' as const,
                          side: 'auto' as const,
                          size: 1,
                          anim: 'reveal' as const,
                        },
                      ],
                    })
                  }
                >
                  + افزودن توقف
                </button>
              </div>
              {(scene.focus.routeStops ?? []).map((stop, index) => {
                const patchStop = (patch: Partial<typeof stop>) => {
                  const next = [...(scene.focus.routeStops ?? [])];
                  next[index] = { ...next[index], ...patch };
                  const base = withFocus({ routeStops: next });
                  onUpdate(
                    patch.hold !== undefined
                      ? makeRoomForHolds(base, scene.focus.waypoints ?? [], next)
                      : base,
                  );
                };
                return (
                  <div className="stop-card" key={index}>
                    <div
                      className="stop-card-head"
                      onClick={stopHeadClick(`stop:${index}`)}
                    >
                      <button
                        type="button"
                        className={`stop-card-caret${stopCardOpen(`stop:${index}`) ? ' is-open' : ''}`}
                        aria-expanded={stopCardOpen(`stop:${index}`)}
                        onClick={() => toggleStopCard(`stop:${index}`)}
                        title={
                          stopCardOpen(`stop:${index}`)
                            ? 'بستن تنظیمات این توقف'
                            : 'باز کردن تنظیمات این توقف'
                        }
                      >
                        {stopCardOpen(`stop:${index}`) ? '▾' : '▸'}
                      </button>
                      <span className="route-waypoint-num">{toFa(index + 1)}</span>
                      <input
                        className="input"
                        value={stop.label}
                        placeholder="نام توقف"
                        onChange={(event) => patchStop({ label: event.target.value })}
                      />
                      {stopTimeLabel('stop', index) ? (
                        <span className="stop-time-badge">{stopTimeLabel('stop', index)}</span>
                      ) : null}
                      <button
                        type="button"
                        className="link-btn is-danger"
                        onClick={() =>
                          onPatch({
                            routeStops: (scene.focus.routeStops ?? []).filter((_, item) => item !== index),
                          })
                        }
                      >
                        حذف
                      </button>
                    </div>
                    {stopCardOpen(`stop:${index}`) ? null : (
                      <p className="stop-card-summary">
                        {`جای ${toFa(Math.round(stop.at * 100))}٪ مسیر · ${toFa(
                          Number(stop.hold ?? 2).toFixed(1),
                        ).replace('.', '٫')} ثانیه`}
                        {stopTimeLabel('stop', index) ? ` · ${stopTimeLabel('stop', index)}` : ''}
                        {' '}· برای ویرایش، سرِ کارت را بزن
                      </p>
                    )}
                    {stopCardOpen(`stop:${index}`) ? (
                      <>
                    <label className="stop-card-duration">
                      <span className="field-label">جای توقف روی مسیر</span>
                      <input
                        className="range"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(stop.at * 100)}
                        onChange={(event) => patchStop({ at: Number(event.target.value) / 100 })}
                      />
                      <b>{toFa(Math.round(stop.at * 100))}٪</b>
                    </label>
                    <label className="stop-card-duration">
                      <span className="field-label">مدت توقف</span>
                      <input
                        className="range"
                        type="range"
                        min={0.5}
                        max={20}
                        step={0.5}
                        value={Number(stop.hold ?? 2)}
                        onChange={(event) => patchStop({ hold: Number(event.target.value) })}
                      />
                      <span className="stop-seconds">
                        <input
                          className="stop-seconds-input"
                          type="number"
                          inputMode="decimal"
                          min={0.5}
                          max={60}
                          step={0.5}
                          value={Number(stop.hold ?? 2)}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            if (!Number.isFinite(value)) return;
                            patchStop({ hold: Math.min(60, Math.max(0, value)) });
                          }}
                        />
                        <span>ثانیه</span>
                      </span>
                    </label>
                        <label className="stop-card-duration">
                          <span className="field-label">انیمیشن ورود</span>
                          <input
                            className="range"
                            type="range"
                            min={0.4}
                            max={6}
                            step={0.1}
                            value={Number(stop.animIn ?? 2.2)}
                            onChange={(event) => patchStop({ animIn: Number(event.target.value) })}
                          />
                          <span className="stop-seconds">
                            <input
                              className="stop-seconds-input"
                              type="number"
                              inputMode="decimal"
                              min={0.4}
                              max={8}
                              step={0.1}
                              value={Number(stop.animIn ?? 2.2)}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (!Number.isFinite(value)) return;
                                patchStop({ animIn: Math.min(8, Math.max(0.4, value)) });
                              }}
                            />
                            <span>ثانیه</span>
                          </span>
                        </label>
                        <div className="stop-card-duration stop-exit-mode">
                          <span className="field-label">حالتِ خروج</span>
                          <Select
                            value={stopExitMode(stop.animOutMode)}
                            onChange={(event) =>
                              patchStop({
                                animOutMode: event.target.value as StopExitAnim,
                              })
                            }
                          >
                            {(Object.keys(STOP_EXIT_LABELS) as StopExitAnim[]).map((key) => (
                              <option key={key} value={key}>
                                {STOP_EXIT_LABELS[key]}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <p className="field-hint stop-exit-hint">
                          {STOP_EXIT_HINTS[stopExitMode(stop.animOutMode)]}
                        </p>
                        {Number(stop.hold ?? 2) > 0.02 ? (
                          <p className="field-hint stop-window-hint">
                            {(() => {
                              const holdValue = Number(stop.hold ?? 2);
                              const real = stopHoldForAnim(
                                holdValue,
                                stop.animIn,
                                stop.animOut,
                                stop.animSpeed,
                                stop.animOutSpeed,
                              );
                              const w = stopAnimWindows(
                                real,
                                stop.animIn,
                                stop.animOut,
                                stop.animSpeed,
                                stop.animOutSpeed,
                              );
                              const split = `ورود ${faSeconds(w.enter)} · کامل ${faSeconds(
                                w.full,
                              )} · خروج ${faSeconds(w.exit)}`;
                              return real > holdValue + 0.05
                                ? `ایست ${faSeconds(holdValue)} → ${faSeconds(
                                    real,
                                  )} ثانیه تا انیمیشن جا شود: ${split}`
                                : `از ${faSeconds(w.total)} ثانیه: ${split}`;
                            })()}
                          </p>
                        ) : null}
                        <label className="stop-card-duration">
                          <span className="field-label">مدتِ خروج</span>
                          <input
                            className="range"
                            type="range"
                            min={0.2}
                            max={2}
                            step={0.1}
                            disabled={stopExitMode(stop.animOutMode) === 'cut'}
                            value={Number(stop.animOut ?? 1.2)}
                            onChange={(event) => patchStop({ animOut: Number(event.target.value) })}
                          />
                          <span className="stop-seconds">
                            <input
                              className="stop-seconds-input"
                              type="number"
                              inputMode="decimal"
                              min={0.2}
                              max={4}
                              step={0.1}
                              disabled={stopExitMode(stop.animOutMode) === 'cut'}
                              value={Number(stop.animOut ?? 1.2)}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                if (!Number.isFinite(value)) return;
                                patchStop({ animOut: Math.min(4, Math.max(0.15, value)) });
                              }}
                            />
                            <span>ثانیه</span>
                          </span>
                        </label>
                        <label className="stop-card-duration">
                          <span className="field-label">سرعتِ انیمیشن</span>
                          <input
                            className="range"
                            type="range"
                            min={40}
                            max={250}
                            step={5}
                            value={Math.round(Number(stop.animSpeed ?? 1) * 100)}
                            onChange={(event) => patchStop({ animSpeed: Number(event.target.value) / 100 })}
                          />
                          <b>{toFa(Math.round(Number(stop.animSpeed ?? 1) * 100))}٪</b>
                        </label>
                        <label className="stop-card-duration">
                          <span className="field-label">سرعتِ خروج</span>
                          <input
                            className="range"
                            type="range"
                            min={40}
                            max={250}
                            step={5}
                            disabled={stopExitMode(stop.animOutMode) === 'cut'}
                            value={Math.round(Number(stop.animOutSpeed ?? 1) * 100)}
                            onChange={(event) =>
                              patchStop({ animOutSpeed: Number(event.target.value) / 100 })
                            }
                          />
                          <b>{toFa(Math.round(Number(stop.animOutSpeed ?? 1) * 100))}٪</b>
                        </label>
                    <div className="stop-card-label">نوع نمایش</div>
                    <Segmented
                      options={[
                        { value: 'card', label: 'کارت' },
                        { value: 'callout', label: 'کالاوت' },
                        { value: 'image', label: 'تصویر' },
                      ]}
                      value={stop.mode ?? 'card'}
                      onChange={(value) => patchStop({ mode: value as 'card' | 'callout' | 'image' })}
                    />
                    <textarea
                      className="input stop-card-text"
                      rows={2}
                      value={stop.card ?? ''}
                      placeholder="متن کالاوت/کارت این توقف"
                      onChange={(event) => patchStop({ card: event.target.value })}
                    />
                    <div className="stop-card-row">
                      <Select
                        value={stop.mediaId ?? ''}
                        onChange={(event) => patchStop({ mediaId: event.target.value || null })}
                      >
                        <option value="">بدون تصویر</option>
                        {(project.media ?? []).map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <label className="stop-card-duration">
                      <span className="field-label">جای کادر: افقی</span>
                      <input
                        className="range"
                        type="range"
                        min={-40}
                        max={40}
                        step={2}
                        value={Math.round(Number(stop.offsetX ?? 0) * 100)}
                        onChange={(event) => patchStop({ offsetX: Number(event.target.value) / 100 })}
                      />
                      <b>{toFa(Math.round(Number(stop.offsetX ?? 0) * 100))}٪</b>
                    </label>
                    <label className="stop-card-duration">
                      <span className="field-label">جای کادر: عمودی</span>
                      <input
                        className="range"
                        type="range"
                        min={-40}
                        max={40}
                        step={2}
                        value={Math.round(Number(stop.offsetY ?? 0) * 100)}
                        onChange={(event) => patchStop({ offsetY: Number(event.target.value) / 100 })}
                      />
                      <b>{toFa(Math.round(Number(stop.offsetY ?? 0) * 100))}٪</b>
                    </label>
                    <div className="stop-actions">
                      <button
                        type="button"
                        className="chip-btn"
                        onClick={() => patchStop({ offsetX: 0, offsetY: 0 })}
                      >
                        ↺ جای خودکار کادر
                      </button>
                      <button
                        type="button"
                        className="chip-btn"
                        disabled={!hasStop('stop', index)}
                        onClick={() => previewStop('stop', index, 'enter')}
                      >
                        ▶ پخش ورودِ انیمیشن
                      </button>
                      <button
                        type="button"
                        className="chip-btn"
                        disabled={!hasStop('stop', index)}
                        onClick={() => previewStop('stop', index, 'exit')}
                      >
                        ▶ پخش خروجِ انیمیشن
                      </button>
                      <button
                        type="button"
                        className="chip-btn"
                        disabled={!hasStop('stop', index)}
                        onClick={() => previewStop('stop', index)}
                      >
                        فریمِ کامل
                      </button>
                    </div>
                    <label className="stop-card-duration">
                      <span className="field-label">اندازهٔ نمایش</span>
                      <input
                        className="range"
                        type="range"
                        min={60}
                        max={160}
                        step={5}
                        value={Math.round((Number(stop.size ?? 1) || 1) * 100)}
                        onChange={(event) => patchStop({ size: Number(event.target.value) / 100 })}
                      />
                      <b>{toFa(Math.round((Number(stop.size ?? 1) || 1) * 100))}٪</b>
                    </label>
                    <Select
                      value={stop.anim ?? 'reveal'}
                      onChange={(event) =>
                        patchStop({
                          anim: event.target.value as
                            | 'reveal'
                            | 'fade'
                            | 'rise'
                            | 'pop'
                            | 'slide'
                            | 'zoom',
                        })
                      }
                    >
                      <option value="fade">انیمیشن: محوِ نرم</option>
                      <option value="rise">انیمیشن: بالا آمدن</option>
                      <option value="pop">انیمیشن: پرشِ کوچک</option>
                      <option value="slide">انیمیشن: سُر خوردن از نقطه</option>
                      <option value="zoom">انیمیشن: زوم از بزرگ</option>
                    </Select>
                      </>
                    ) : null}
                  </div>
                );
              })}
            </>
          ) : null}
        </div>
      ) : null}

    </>
  );
}

/* ---------------- هایلایت ---------------- */

const HIGHLIGHT_MOTIONS: Array<{ value: HighlightScene['highlight']['motion']; label: string }> = [
  { value: 'zoom-in', label: 'زوم ورود' },
  { value: 'zoom-out', label: 'زوم خروج' },
  { value: 'pan-left', label: 'اسکرول چپ' },
  { value: 'pan-right', label: 'اسکرول راست' },
  { value: 'push', label: 'کوبش' },
  { value: 'orbit', label: 'چرخش نرم' },
];

/**
 * انتخاب مستطیلی روی تصویر با کشیدن ماوس/انگشت.
 * پس‌از انتخاب، همان ناحیه با رنگ و سبک دلخواه در صحنه برجسته می‌شود.
 */
function RegionPicker({
  src,
  region,
  color,
  onChange,
}: {
  src: string;
  region: { x: number; y: number; w: number; h: number } | null;
  color: string;
  onChange: (region: { x: number; y: number; w: number; h: number }) => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [band, setBand] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const pointAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: ((event.clientX - rect.left) / rect.width) * rect.width,
      y: ((event.clientY - rect.top) / rect.height) * rect.height,
    };
  };

  const container = () => {
    const rect = boxRef.current?.getBoundingClientRect();
    return { width: rect?.width ?? 1, height: rect?.height ?? 1 };
  };

  const shown = band ?? region;

  return (
    <div
      className="region-picker"
      ref={boxRef}
      role="group"
      aria-label="انتخاب ناحیه روی تصویر"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = pointAt(event);
        setDragStart(start);
        setBand({ x: start.x, y: start.y, w: 1, h: 1 });
      }}
      onPointerMove={(event) => {
        if (!dragStart) return;
        const current = pointAt(event);
        const { width, height } = container();
        setBand(regionFromPoints(dragStart, current, { width, height }));
      }}
      onPointerUp={() => {
        if (band) onChange({ x: band.x, y: band.y, w: band.w, h: band.h });
        setDragStart(null);
        setBand(null);
      }}
      onPointerCancel={() => {
        setDragStart(null);
        setBand(null);
      }}
    >
      <img src={src} alt="تصویر انتخاب ناحیه" draggable={false} />
      {shown ? (
        <span
          className="region-band"
          style={{
            left: `${shown.x * 100}%`,
            top: `${shown.y * 100}%`,
            width: `${shown.w * 100}%`,
            height: `${shown.h * 100}%`,
            borderColor: color,
            background: `${color}22`,
          }}
        />
      ) : null}
      <span className="region-hint">با کشیدن روی تصویر، ناحیه را انتخاب کنید</span>
    </div>
  );
}

/**
 * پک تایپوگرافی ریتمیک: ورود کلمه‌به‌کلمه، کشش فنر و خط زیر عنوان.
 * پیش‌فرض خاموش است تا طرح‌های قدیمی همان‌طور بمانند.
 */
function TypeFields({
  scene,
  onPatch,
}: {
  scene: Scene;
  onPatch: (patch: Partial<Scene>) => void;
}) {
  const style = normalizeTypeStyle(scene.typeStyle);
  return (
    <>
      <div className="divider" />
      <div className="field-label">
        <span>پک تایپوگرافی</span>
      </div>
      <Toggle
        label="ورود ریتمیک عنوان"
        checked={Boolean(style)}
        onChange={(on) => onPatch({ typeStyle: on ? { ...DEFAULT_TYPE_STYLE } : null })}
      />
      {style ? (
        <>
          <Field label="واحد ورود" hint="کلمه‌به‌کلمه، یا یک خط در هر نوبت">
            <Select
              value={style.reveal}
              onChange={(event) =>
                onPatch({ typeStyle: { ...style, reveal: event.target.value as TypeReveal } })
              }
            >
              {TYPE_REVEALS.map((reveal) => (
                <option key={reveal} value={reveal}>
                  {TYPE_REVEAL_LABELS[reveal]}
                </option>
              ))}
            </Select>
          </Field>
          <Slider
            label="کشش فنر"
            value={Math.round(style.spring * 100)}
            min={0}
            max={100}
            step={5}
            format={(value) => `${toFa(Math.round(value))}٪`}
            hint="۰ خشک و ساده، بیشتر = واژه‌ها کمی بزرگ می‌شوند و می‌نشینند"
            onChange={(value) => onPatch({ typeStyle: { ...style, spring: value / 100 } })}
          />
          <Slider
            label="فاصله‌ی واحدها"
            value={Math.round(style.stagger * 100) / 100}
            min={0.02}
            max={0.4}
            step={0.01}
            format={(value) => `${toFa(value.toFixed(2)).replace('.', '٫')} ثانیه`}
            hint="هر واژه این‌قدر بعد از واژه‌ی قبلی می‌آید"
            onChange={(value) => onPatch({ typeStyle: { ...style, stagger: value } })}
          />
          <Field label="خط‌گرافی" hint="خط زیر عنوان که پس از نشستن واژه‌ها کشیده می‌شود">
            <Select
              value={style.guide}
              onChange={(event) =>
                onPatch({ typeStyle: { ...style, guide: event.target.value as TypeGuide } })
              }
            >
              {TYPE_GUIDES.map((guide) => (
                <option key={guide} value={guide}>
                  {TYPE_GUIDE_LABELS[guide]}
                </option>
              ))}
            </Select>
          </Field>
        </>
      ) : null}
      <div className="divider" />
    </>
  );
}

function HighlightFields({
  scene,
  project,
  onPatch,
  onUpdateMedia,
}: {
  scene: HighlightScene;
  project: Project;
  onPatch: (patch: Partial<HighlightScene['highlight']>) => void;
  onUpdateMedia: (items: MediaItem[]) => void;
}) {
  const { busy, upload } = useUpload(project, onUpdateMedia);
  const current = (project.media ?? []).find((item) => item.id === scene.highlight.mediaId);
  const regionRect = normalizeRegion(scene.highlight.region);
  const regionStyle = normalizeRegionStyle(scene.highlight.regionStyle);

  return (
    <>
      <Field label="متن اصلی">
        <TextArea
          rows={4}
          value={scene.highlight.text}
          onChange={(event) => onPatch({ text: event.target.value })}
        />
      </Field>
      <Field label="عبارت هایلایت" hint="دقیقاً همان‌جای متن را بنویسید">
        <TextInput
          value={scene.highlight.phrase}
          onChange={(event) => onPatch({ phrase: event.target.value })}
          placeholder="مثلاً کمتر از دو روز"
        />
      </Field>

      <div className="field">
        <span className="field-label">تصویر همراه</span>
        <Select
          value={scene.highlight.mediaId ?? ''}
          onChange={(event) => onPatch({ mediaId: event.target.value || null })}
        >
          <option value="">بدون تصویر</option>
          {(project.media ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="media-actions">
        <UploadButton busy={busy} onFiles={upload} label="افزودن تصویر" />
        {current ? (
          <button
            type="button"
            className="link-btn danger"
            onClick={() => {
              onUpdateMedia((project.media ?? []).filter((item) => item.id !== current.id));
              onPatch({ mediaId: null });
            }}
          >
            حذف این تصویر
          </button>
        ) : null}
      </div>

      <Field label="حرکت تصویر">
        <Segmented
          options={HIGHLIGHT_MOTIONS}
          value={scene.highlight.motion}
          onChange={(motion) => onPatch({ motion })}
        />
      </Field>
      <Slider
        label="زاویه‌ی دوربین"
        value={scene.highlight.tilt}
        min={-1}
        max={1}
        step={0.02}
        format={(value) => (value === 0 ? 'مستقیم' : value > 0 ? 'کجی به راست' : 'کجی به چپ')}
        onChange={(tilt) => onPatch({ tilt })}
      />
      <Slider
        label="شدت جلوه‌ها"
        value={scene.highlight.intensity}
        min={0}
        max={1}
        step={0.05}
        format={(value) => `${toFa(Math.round(value * 100))}٪`}
        onChange={(intensity) => onPatch({ intensity })}
      />

      {current ? (
        <>
          <div className="divider" />
          <div className="panel-title small">
            <SparkIcon size={15} /> ناحیه‌ی هایلایت روی تصویر
          </div>
          <Toggle
            label="کادرکشی روی تصویر"
            hint="روی تصویر بکشید تا همان مستطیل در صحنه برجسته شود"
            checked={Boolean(scene.highlight.region)}
            onChange={(on) =>
              onPatch({
                region: on ? { ...DEFAULT_REGION } : null,
                regionStyle: on
                  ? (regionStyle ?? { ...DEFAULT_REGION_STYLE, color: scene.accent || project.accent })
                  : null,
              })
            }
          />
          {scene.highlight.region && regionRect ? (
            <>
              <RegionPicker
                src={current.src}
                region={regionRect}
                color={regionStyle?.color || project.accent}
                onChange={(next) => onPatch({ region: next })}
              />
              <Field label="نمایش ناحیه" hint="کادر رنگی، نورافکن یا زیرخط">
                <Segmented
                  options={REGION_MODES.map((mode) => ({
                    value: mode,
                    label: REGION_MODE_LABELS[mode],
                  }))}
                  value={(regionStyle?.mode ?? 'box') as RegionMode}
                  onChange={(mode) => onPatch({ regionStyle: { ...(regionStyle ?? DEFAULT_REGION_STYLE), mode } })}
                />
              </Field>
              <label className="callout-color">
                رنگ ناحیه
                <input
                  type="color"
                  value={regionStyle?.color || project.accent}
                  onChange={(event) =>
                    onPatch({
                      regionStyle: { ...(regionStyle ?? DEFAULT_REGION_STYLE), color: event.target.value },
                    })
                  }
                />
              </label>
              <Slider
                label="شفافیت ناحیه"
                value={Math.round((regionStyle?.opacity ?? DEFAULT_REGION_STYLE.opacity) * 100)}
                min={0}
                max={100}
                step={5}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) =>
                  onPatch({ regionStyle: { ...(regionStyle ?? DEFAULT_REGION_STYLE), opacity: value / 100 } })
                }
              />
              <Slider
                label="گردی گوشه‌ی ناحیه"
                value={Math.round(regionStyle?.radius ?? DEFAULT_REGION_STYLE.radius)}
                min={0}
                max={60}
                step={1}
                format={(value) => `${toFa(Math.round(value))} px`}
                onChange={(value) =>
                  onPatch({ regionStyle: { ...(regionStyle ?? DEFAULT_REGION_STYLE), radius: value } })
                }
              />
              <Slider
                label="نوبت نمایش ناحیه"
                value={regionStyle?.order ?? 1}
                min={1}
                max={4}
                step={1}
                format={(value) => `نوبت ${toFa(Math.round(value))}`}
                onChange={(value) =>
                  onPatch({ regionStyle: { ...(regionStyle ?? DEFAULT_REGION_STYLE), order: Math.round(value) } })
                }
              />
              <Slider
                label="جای افقی ناحیه"
                value={Math.round(regionRect.x * 100)}
                min={0}
                max={100}
                step={1}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onPatch({ region: { ...regionRect, x: value / 100 } })}
              />
              <Slider
                label="جای عمودی ناحیه"
                value={Math.round(regionRect.y * 100)}
                min={0}
                max={100}
                step={1}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onPatch({ region: { ...regionRect, y: value / 100 } })}
              />
              <Slider
                label="پهنای ناحیه"
                value={Math.round(regionRect.w * 100)}
                min={4}
                max={100}
                step={1}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onPatch({ region: { ...regionRect, w: value / 100 } })}
              />
              <Slider
                label="ارتفاع ناحیه"
                value={Math.round(regionRect.h * 100)}
                min={4}
                max={100}
                step={1}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onPatch({ region: { ...regionRect, h: value / 100 } })}
              />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}

/* ---------------- آلبوم ---------------- */

const GALLERY_LAYOUTS: Array<{ value: GalleryScene['gallery']['layout']; label: string }> = [
  { value: 'split', label: 'دوتایی' },
  { value: 'grid', label: 'شبکه' },
  { value: 'filmstrip', label: 'فیلم‌استریپ' },
  { value: 'hero', label: 'قاب بزرگ' },
];

const GALLERY_MOTIONS: Array<{ value: GalleryScene['gallery']['motion']; label: string }> = [
  { value: 'kenburns', label: 'کن‌برنز' },
  { value: 'pan', label: 'اسکرول' },
  { value: 'parallax', label: 'پارالاکس' },
  { value: 'tilt', label: 'کج‌شدن' },
  { value: 'punch', label: 'کوبش' },
  { value: 'still', label: 'ثابت' },
];

function FreeLayoutFieldsInner({
  scene,
  project,
  onPatch,
}: {
  scene: GalleryScene;
  project: Project;
  onPatch: (patch: Partial<GalleryScene['gallery']>) => void;
}) {
  const free = scene.gallery.free ?? null;
  const media = project.media ?? [];
  const [editing, setEditing] = useState<'a' | 'b'>('a');
  const [cellId, setCellId] = useState<string | null>(null);
  const state: LayoutState | null = free ? (editing === 'b' && free.b ? free.b : free.a) : null;
  const cell = state?.cells.find((entry) => entry.id === cellId) ?? state?.cells[0] ?? null;
  const activeCell = state?.cells.find((entry) => entry.id === cellId) ?? null;

  const patchFree = (patch: Partial<NonNullable<GalleryScene['gallery']['free']>>) => {
    if (!free) return;
    onPatch({ free: { ...free, ...patch } });
  };
  const patchState = (next: LayoutState) => {
    if (!free) return;
    if (editing === 'b') patchFree({ b: next });
    else patchFree({ a: next });
  };
  const patchCell = (id: string, patch: Partial<LayoutState['cells'][number]>) => {
    if (!state) return;
    patchState({
      ...state,
      cells: state.cells.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    });
  };

  return (
    <div className="free-layout">
      <div className="free-head">
        <div>
          <strong>چیدمان آزاد</strong>
          <p className="field-hint">
            هر تعداد قاب با هر شکل؛ عکس و ویدیو در یک صحنه، و تبدیل نرم به چیدمان دوم.
          </p>
        </div>
        <Toggle
          label="فعال"
          checked={Boolean(free)}
          onChange={(value) => {
            if (!value) {
              onPatch({ free: null });
              return;
            }
            const preset = LAYOUT_PRESETS[0];
            const ids = scene.gallery.mediaIds;
            onPatch({
              free: {
                a: stateFromPreset(preset.a, ids),
                b: preset.b ? stateFromPreset(preset.b, ids) : null,
                morphAt: 0.5,
                pulse: 0.35,
                bpm: 100,
                showCaptions: false,
                captionStyle: 'plain',
              },
            });
            setEditing('a');
            setCellId(null);
          }}
        />
      </div>

      {free && state ? (
        <>
          <div className="field">
            <span className="field-label">
              قالب آماده
              <span className="field-hint">قالب را روی همین حالت می‌نشاند</span>
            </span>
            <div className="layout-chips">
              {LAYOUT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="layout-chip"
                  title={preset.hint}
                  onClick={() => {
                    const ids = (state.cells.map((entry) => entry.mediaId) as Array<string | null>).filter(
                      (id): id is string => Boolean(id),
                    );
                    const next = stateFromPreset(preset.a, ids);
                    patchState(next);
                    setCellId(next.cells[0]?.id ?? null);
                  }}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <Field label="کدام حالت را ویرایش می‌کنم">
            <Segmented
              options={[
                { value: 'a', label: 'حالت اول' },
                { value: 'b', label: `حالت دوم${free.b ? '' : ' (خالی)'}` },
              ]}
              value={editing}
              onChange={(value) => {
                setEditing(value);
                setCellId(null);
                if (value === 'b' && !free.b) {
                  patchFree({ b: { cols: 2, rows: 2, cells: [] } });
                }
              }}
            />
          </Field>

          <Slider
            label="ستون‌ها"
            value={state.cols}
            min={1}
            max={4}
            step={1}
            format={(value) => toFa(value)}
            onChange={(cols) => patchState({ ...state, cols })}
          />
          <Slider
            label="ردیف‌ها"
            value={state.rows}
            min={1}
            max={4}
            step={1}
            format={(value) => toFa(value)}
            onChange={(rows) => patchState({ ...state, rows })}
          />

          <div
            className="layout-grid"
            style={{
              gridTemplateColumns: `repeat(${state.cols}, 1fr)`,
              gridTemplateRows: `repeat(${state.rows}, 1fr)`,
            }}
          >
            {state.cells.map((entry, index) => {
              const item = media.find((m) => m.id === entry.mediaId) ?? null;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`layout-cell${activeCell?.id === entry.id ? ' is-active' : ''}`}
                  style={{
                    gridColumn: `${entry.col + 1} / span ${entry.colSpan}`,
                    gridRow: `${entry.row + 1} / span ${entry.rowSpan}`,
                  }}
                  onClick={() => setCellId(entry.id)}
                  title={item?.name ?? 'قاب خالی'}
                >
                  {item ? <img src={item.src} alt={item.name} /> : <span>{toFa(index + 1)}</span>}
                </button>
              );
            })}
          </div>

          <div className="free-actions">
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                if (state.cells.length >= 12) return;
                const next = makeCell([[0, 0, 1, 1]], 0, media[state.cells.length]?.id ?? null);
                patchState({ ...state, cells: [...state.cells, next] });
                setCellId(next.id);
              }}
            >
              افزودن قاب
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={!activeCell}
              onClick={() => {
                if (!activeCell) return;
                patchState({ ...state, cells: state.cells.filter((e) => e.id !== activeCell.id) });
                setCellId(null);
              }}
            >
              حذف قاب انتخابی
            </button>
          </div>

          {cell ? (
            <div className="cell-inspector">
              <span className="field-label">قاب انتخاب‌شده</span>
              <Select
                value={cell.mediaId ?? ''}
                onChange={(event) =>
                  patchCell(cell.id, { mediaId: event.target.value ? event.target.value : null })
                }
              >
                <option value="">— بدون رسانه —</option>
                {media.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.kind === 'video' ? '🎬 ' : ''}
                    {item.name}
                  </option>
                ))}
              </Select>
              <div className="cell-spans">
                <label>
                  عرض
                  <Select
                    value={String(cell.colSpan)}
                    onChange={(event) => patchCell(cell.id, { colSpan: Number(event.target.value) })}
                  >
                    {[1, 2, 3, 4].map((value) => (
                      <option key={value} value={value}>
                        {toFa(value)}
                      </option>
                    ))}
                  </Select>
                </label>
                <label>
                  ارتفاع
                  <Select
                    value={String(cell.rowSpan)}
                    onChange={(event) => patchCell(cell.id, { rowSpan: Number(event.target.value) })}
                  >
                    {[1, 2, 3, 4].map((value) => (
                      <option key={value} value={value}>
                        {toFa(value)}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>
              <TextInput
                value={cell.caption}
                placeholder="زیرنویس این قاب (اختیاری)"
                onChange={(event) => patchCell(cell.id, { caption: event.target.value })}
              />
            </div>
          ) : null}

          <Slider
            label="ضربان ظهور قاب‌ها"
            value={free.pulse}
            min={0}
            max={1.5}
            step={0.05}
            format={(value) => `${toFa(value.toFixed(2))} ضرب`}
            onChange={(pulse) => patchFree({ pulse })}
            hint="هر قاب به‌اندازه‌ی این مقدار روی ضرب‌های آهنگ ظاهر می‌شود"
          />
          <div className="field">
            <span className="field-label">
              تمپو
              <span className="field-hint">
                {toFa(project.beats?.bpm ?? free.bpm)} ضرب در دقیقه — از تایم‌لاین ← ریتم
              </span>
            </span>
          </div>
          <Slider
            label="زمان تبدیل به حالت دوم"
            value={free.morphAt}
            min={0.1}
            max={0.9}
            step={0.05}
            format={(value) => `${toFa(Math.round(value * 100))}٪`}
            onChange={(morphAt) => patchFree({ morphAt })}
            hint="وسط صحنه، قاب‌ها نرم به چیدمان دوم تبدیل می‌شوند"
          />
          <Field label="زیرنویس قاب‌ها">
            <Toggle
              label="نمایش"
              checked={free.showCaptions}
              onChange={(showCaptions) => patchFree({ showCaptions })}
            />
          </Field>
          {free.showCaptions ? (
            <Field label="شکل زیرنویس">
              <Segmented
                options={[
                  { value: 'plain', label: 'ساده' },
                  { value: 'bar', label: 'نوار' },
                  { value: 'chip', label: 'چیپ' },
                ]}
                value={free.captionStyle}
                onChange={(captionStyle) => patchFree({ captionStyle })}
              />
            </Field>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function GalleryFields({
  scene,
  project,
  onPatch,
  onUpdateMedia,
}: {
  scene: GalleryScene;
  project: Project;
  onPatch: (patch: Partial<GalleryScene['gallery']>) => void;
  onUpdateMedia: (items: MediaItem[]) => void;
}) {
  const selected = scene.gallery.mediaIds;
  const { busy, upload } = useUpload(project, onUpdateMedia, (ids) =>
    onPatch({ mediaIds: [...selected, ...ids] }),
  );

  return (
    <>
      <div className="field">
        <span className="field-label">
          تصاویر آلبوم
          <span className="field-hint">{toFa(selected.length)} تصویر انتخاب شده</span>
        </span>
        <MediaStrip
          project={project}
          selected={selected}
          onToggle={(id) =>
            onPatch({
              mediaIds: selected.includes(id)
                ? selected.filter((entry) => entry !== id)
                : [...selected, id],
            })
          }
        />
      </div>
      <UploadButton busy={busy} onFiles={upload} label="افزودن تصویر به کتابخانه" />

      <Field label="چیدمان">
        <Segmented
          options={GALLERY_LAYOUTS}
          value={scene.gallery.layout}
          onChange={(layout) => onPatch({ layout })}
        />
      </Field>
      <Field label="حرکت تصاویر">
        <Segmented
          options={GALLERY_MOTIONS}
          value={scene.gallery.motion}
          onChange={(motion) => onPatch({ motion })}
        />
      </Field>
      <Slider
        label="ریتم (ثانیه برای هر تصویر)"
        value={scene.gallery.beat}
        min={0.8}
        max={5}
        step={0.1}
        format={(value) => `${toFa(value.toFixed(1))} ثانیه`}
        onChange={(beat) => onPatch({ beat })}
        hint="با ریتم نریشن هماهنگ کنید"
      />
      <FreeLayoutFieldsInner scene={scene} project={project} onPatch={onPatch} />
    </>
  );
}

/* ---------------- کارت شبکه‌ی اجتماعی ---------------- */

function SocialFields({
  scene,
  project,
  onPatch,
  onUpdateMedia,
}: {
  scene: SocialScene;
  project: Project;
  onPatch: (patch: Partial<SocialScene['social']>) => void;
  onUpdateMedia: (media: MediaItem[]) => void;
}) {
  const { busy, upload } = useUpload(project, onUpdateMedia);
  const data = normalizeSocial(scene.social);
  const media = project.media ?? [];
  return (
    <>
      <Field label="چیدمان" hint="پست مربعی، استوری قائم یا کارت نقل‌قول">
        <Segmented
          options={SOCIAL_LAYOUTS.map((value) => ({
            value,
            label: SOCIAL_LAYOUT_LABELS[value],
          }))}
          value={data.layout}
          onChange={(layout) => onPatch({ layout })}
        />
      </Field>
      <div className="field-grid">
        <Field label="شبکه">
          <Select
            value={data.platform}
            onChange={(event) => onPatch({ platform: event.target.value as SocialPlatform })}
          >
            {SOCIAL_PLATFORMS.map((platform) => (
              <option key={platform} value={platform}>
                {SOCIAL_PLATFORM_LABELS[platform]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="نام حساب">
          <TextInput
            value={data.author}
            onChange={(event) => onPatch({ author: event.target.value })}
          />
        </Field>
      </div>
      <div className="field-grid">
        <Field label="هندل" hint="با یا بدون @">
          <TextInput
            value={data.handle}
            onChange={(event) => onPatch({ handle: event.target.value })}
          />
        </Field>
        <Field label="تیک تأیید">
          <Toggle
            label=""
            checked={data.verified}
            onChange={(verified) => onPatch({ verified })}
          />
        </Field>
      </div>

      <Field label="کپشن" hint="هشتگ‌ها داخل متن هم با رنگ لهجه نوشته می‌شوند">
        <TextArea
          rows={3}
          value={data.caption}
          onChange={(event) => onPatch({ caption: event.target.value })}
        />
      </Field>
      <Field label="هشتگ‌ها" hint="با فاصله یا ویرگول جدا کنید؛ # خودکار اضافه می‌شود">
        <TextInput
          value={data.hashtags.join(' ')}
          onChange={(event) => onPatch({ hashtags: parseHashtags(event.target.value) })}
          placeholder="#لجستیک #ایران"
        />
      </Field>

      <div className="field-grid">
        <Field label="تصویر پست">
          <Select
            value={data.imageId ?? ''}
            onChange={(event) => onPatch({ imageId: event.target.value || null })}
          >
            <option value="">بدون تصویر</option>
            {media.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="آواتار">
          <Select
            value={data.avatarId ?? ''}
            onChange={(event) => onPatch({ avatarId: event.target.value || null })}
          >
            <option value="">حرف اول نام</option>
            {media.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="media-actions">
        <UploadButton busy={busy} onFiles={upload} label="افزودن تصویر" />
      </div>

      <div className="field-grid">
        <Field label="لایک">
          <TextInput
            value={data.likes}
            onChange={(event) => onPatch({ likes: event.target.value })}
          />
        </Field>
        <Field label="کامنت">
          <TextInput
            value={data.comments}
            onChange={(event) => onPatch({ comments: event.target.value })}
          />
        </Field>
        <Field label="بازنشر">
          <TextInput
            value={data.shares}
            onChange={(event) => onPatch({ shares: event.target.value })}
          />
        </Field>
      </div>
    </>
  );
}

/* ---------------- نمودار ---------------- */

function ChartFields({
  scene,
  onPatch,
}: {
  scene: ChartScene;
  onPatch: (patch: Partial<ChartScene['chart']>) => void;
}) {
  return (
    <>
      <Field label="نوع نمودار" hint="پای، سهمی، people و route برای گزارش‌های تصویری">
        <Select
          value={scene.chart.chartType}
          onChange={(event) => onPatch({ chartType: event.target.value as ChartKind })}
        >
          {CHART_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {CHART_KIND_LABELS[kind]}
            </option>
          ))}
        </Select>
      </Field>
      <Toggle
        label="ریتم: عدد صعودی و فلش روند"
        checked={scene.chart.rhythm === true}
        onChange={(rhythm) => onPatch({ rhythm })}
      />
      <div className="field-grid">
        <Field label="یکا">
          <TextInput
            value={scene.chart.unit}
            onChange={(event) => onPatch({ unit: event.target.value })}
            placeholder="٪ یا تن"
          />
        </Field>
        <Field label="نمایش مقدارها">
          <Toggle
            label=""
            checked={scene.chart.showValues}
            onChange={(showValues) => onPatch({ showValues })}
          />
        </Field>
      </div>

      <div className="list-editor">
        <span className="field-label">داده‌ها</span>
        {scene.chart.items.map((item, index) => (
          <div className="stat-row" key={index}>
            <div className="stat-row-grid">
              <Field label="برچسب">
                <TextInput
                  value={item.label}
                  onChange={(event) => {
                    const next = [...scene.chart.items];
                    next[index] = { ...item, label: event.target.value };
                    onPatch({ items: next });
                  }}
                />
              </Field>
              <Field label="مقدار">
                <TextInput
                  value={item.value}
                  onChange={(event) => {
                    const next = [...scene.chart.items];
                    next[index] = { ...item, value: event.target.value };
                    onPatch({ items: next });
                  }}
                />
              </Field>
              <Field label="روند">
                <Select
                  value={item.trend ?? ''}
                  onChange={(event) => {
                    const next = [...scene.chart.items];
                    next[index] = {
                      ...item,
                      trend: (event.target.value || null) as Trend | null,
                    };
                    onPatch({ items: next });
                  }}
                >
                  <option value="">بدون روند</option>
                  {TRENDS.map((trend) => (
                    <option key={trend} value={trend}>
                      {TREND_LABELS[trend]}
                    </option>
                  ))}
                </Select>
              </Field>
              {item.trend ? (
                <Field label="عدد تغییر">
                  <TextInput
                    value={item.delta ?? ''}
                    placeholder="مثلاً ۱۲٪"
                    onChange={(event) => {
                      const next = [...scene.chart.items];
                      next[index] = { ...item, delta: event.target.value };
                      onPatch({ items: next });
                    }}
                  />
                </Field>
              ) : null}
            </div>
            <div className="stat-row-bottom">
              <span className="field-hint">عدد شناسایی‌شده: {faNumber(parseFaNumber(item.value))}</span>
              <button
                type="button"
                className="icon-btn icon-btn-danger"
                onClick={() => onPatch({ items: scene.chart.items.filter((_, i) => i !== index) })}
                title="حذف"
              >
                <TrashIcon size={14} />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="soft-btn"
          onClick={() => onPatch({ items: [...scene.chart.items, { label: 'مورد جدید', value: '۱۰' }] })}
        >
          <PlusIcon size={14} /> افزودن داده
        </button>
      </div>
    </>
  );
}
/* ---------------- لاین‌گرافی: ابزار رسم مسیر آزاد ---------------- */

const TRAIL_MAX_POINTS = 24;
const TRAIL_MAX_IMAGES = 4;

type PadEvent = { clientX: number; clientY: number };

/** کوتاه برای سگمنت چهارگزینه‌ای */
const TRAIL_MODE_OPTIONS: Array<{ value: TrailMode; label: string }> = [
  { value: 'smooth', label: 'صاف' },
  { value: 'arc', label: 'منحنی' },
  { value: 'elbow', label: 'شکسته' },
  { value: 'free', label: 'آزاد' },
];

const TRAIL_MODE_HINTS: Record<TrailMode, string> = {
  smooth: 'گوشه‌ها با منحنی نرم صاف می‌شوند؛ مناسب مسیرهای دستی',
  arc: 'هر دو نقطه با یک قوس ملایم به هم وصل می‌شوند',
  elbow: 'خط افقی و عمودی می‌رود؛ گوشه‌های تیز و خوانا',
  free: 'همان مسیر دست شما؛ بدون هیچ صاف‌سازی',
};

/**
 * بوم کوچک رسم مسیر: کلیک روی فضای خالی نقطه‌ی تازه اضافه می‌کند،
 * هر نقطه را می‌توان کشید و با دوبار کلیک حذف کرد. مختصات نرمال (۰ تا ۱)
 * ذخیره می‌شود تا با هر نسبت تصویری جور باشد.
 */
function TrailEditor({
  data,
  accent,
  onChange,
}: {
  data: TrailData;
  accent: string;
  onChange: (patch: Partial<TrailData>) => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const color = data.color ?? accent;
  const W = 160;
  const H = 90;
  const samples = useMemo(
    () => samplePath(data.points, data.mode, data.mode === 'free' ? 1 : 16),
    [data.points, data.mode],
  );

  const readPoint = (event: PadEvent) => {
    const box = padRef.current?.getBoundingClientRect();
    if (!box || !box.width || !box.height) return null;
    const round = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;
    return {
      x: round((event.clientX - box.left) / box.width),
      y: round((event.clientY - box.top) / box.height),
    };
  };

  const addPoint = (event: PadEvent) => {
    if (data.points.length >= TRAIL_MAX_POINTS) return;
    const point = readPoint(event);
    if (!point) return;
    onChange({ points: [...data.points, point] });
  };

  const movePoint = (event: PadEvent) => {
    if (drag === null) return;
    const point = readPoint(event);
    if (!point) return;
    onChange({
      points: data.points.map((entry, index) => (index === drag ? point : entry)),
    });
  };

  const removePoint = (index: number) => {
    if (data.points.length <= 2) return;
    setDrag(null);
    onChange({
      points: data.points.filter((_, cursor) => cursor !== index),
      labels: data.labels.filter((_, cursor) => cursor !== index),
    });
  };

  return (
    <div className="trail-editor">
      <div
        className={`trail-pad${drag !== null ? ' is-dragging' : ''}`}
        ref={padRef}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          addPoint(event);
        }}
        onPointerMove={movePoint}
        onPointerUp={() => setDrag(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="trail-pad-svg">
          <defs>
            <pattern id="trail-grid" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M16 0H0V16" fill="none" stroke="rgba(148,196,255,0.1)" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="url(#trail-grid)" />
          {samples.length > 1 ? (
            <polyline
              points={samples.map((point) => `${point.x * W},${point.y * H}`).join(' ')}
              fill="none"
              stroke={color}
              strokeOpacity={0.42}
              strokeWidth={1.6}
              strokeDasharray="3 2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {data.points.map((point, index) => {
            const cx = point.x * W;
            const cy = point.y * H;
            const active = drag === index;
            return (
              <g key={`${index}-${data.points.length}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={active ? 8.4 : 7.2}
                  fill={color}
                  fillOpacity={active ? 0.34 : 0.18}
                  pointerEvents="none"
                />
                <text
                  x={cx}
                  y={Math.max(6, cy - 8.6)}
                  textAnchor="middle"
                  fontSize={5}
                  fill={color}
                  fillOpacity={0.85}
                  pointerEvents="none"
                >
                  {toFa(index + 1)}
                </text>
                <circle
                  cx={cx}
                  cy={cy}
                  r={7.5}
                  fill="transparent"
                  style={{ cursor: active ? 'grabbing' : 'grab' }}
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    event.stopPropagation();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDrag(index);
                  }}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    setDrag(null);
                  }}
                  onDoubleClick={() => removePoint(index)}
                />
                <circle cx={cx} cy={cy} r={3.6} fill={color} stroke="#06090f" strokeWidth={1} pointerEvents="none" />
              </g>
            );
          })}
        </svg>
        <span className="trail-pad-badge">{toFa(data.points.length)} نقطه</span>
      </div>
      <p className="trail-hint">
        روی بوم کلیک کنید تا نقطه اضافه شود، نقطه‌ها را بکشید و با دوبار کلیک حذف کنید.
      </p>
      <div className="trail-toolbar">
        <button
          type="button"
          className="soft-btn"
          onClick={() =>
            onChange({ points: [...data.points].reverse(), labels: [...data.labels].reverse() })
          }
        >
          <SwapIcon size={13} /> برعکس کردن مسیر
        </button>
        <button
          type="button"
          className="soft-btn"
          onClick={() => onChange({ points: DEFAULT_TRAIL.points.map((point) => ({ ...point })), labels: [] })}
        >
          مسیر پیش‌فرض
        </button>
        <button
          type="button"
          className="soft-btn"
          disabled={data.points.length <= 2}
          onClick={() =>
            onChange({
              points: data.points.slice(0, -1),
              labels: data.labels.slice(0, -1),
            })
          }
        >
          حذف آخرین نقطه
        </button>
      </div>
    </div>
  );
}

function TrailFields({
  scene,
  project,
  speechSeconds,
  onPatch,
  onUpdateMedia,
}: {
  scene: TrailScene;
  project: Project;
  speechSeconds: number;
  onPatch: (patch: Partial<TrailData>) => void;
  onUpdateMedia: (media: MediaItem[]) => void;
}) {
  const data = normalizeTrail(scene.trail);
  const { busy, upload } = useUpload(project, onUpdateMedia, (ids) =>
    onPatch({ images: [...data.images, ...ids].slice(0, TRAIL_MAX_IMAGES) }),
  );
  const media = project.media ?? [];
  const autoBeats = beatCount(0, scene.duration, speechSeconds, data.voiceSync);
  const activeBeats = data.beats > 0 ? data.beats : autoBeats;
  const multi = data.images.length >= 2;

  return (
    <>
      <Field label="شکل خط" hint={TRAIL_MODE_HINTS[data.mode]}>
        <Segmented options={TRAIL_MODE_OPTIONS} value={data.mode} onChange={(mode) => onPatch({ mode })} />
      </Field>

      <TrailEditor data={data} accent={project.accent} onChange={onPatch} />

      <Slider
        label="ضخامت خط"
        value={data.width}
        min={1.5}
        max={14}
        step={0.5}
        format={(value) => `${toFa(value.toFixed(1))} px`}
        onChange={(width) => onPatch({ width })}
      />
      <Slider
        label="سرعت کشیده شدن"
        value={data.speed}
        min={0.3}
        max={2.5}
        step={0.1}
        hint="بیشتر یعنی خط زودتر در طول صحنه کشیده می‌شود"
        format={(value) => `×${toFa(value.toFixed(1))}`}
        onChange={(speed) => onPatch({ speed })}
      />

      <div className="trail-color-row">
        <label className="callout-color">
          رنگ خط
          <input
            type="color"
            value={data.color ?? project.accent}
            onChange={(event) => onPatch({ color: event.target.value })}
          />
        </label>
        {data.color ? (
          <button type="button" className="link-btn" onClick={() => onPatch({ color: null })}>
            رنگ لهجه‌ی پروژه
          </button>
        ) : (
          <span className="field-hint">هم‌رنگ لهجه‌ی پروژه</span>
        )}
      </div>

      <Toggle label="سایه‌ی درخشان پشت خط" checked={data.glow} onChange={(glow) => onPatch({ glow })} />
      <Toggle
        label="نقطه‌ی نوک متحرک"
        checked={data.tip}
        onChange={(tip) => onPatch({ tip })}
      />

      <Slider
        label="ضرب‌های ریتم روی مسیر"
        value={data.beats}
        min={0}
        max={16}
        step={1}
        format={(value) => (value === 0 ? `خودکار (${toFa(autoBeats)})` : `${toFa(Math.round(value))} ضرب`)}
        hint="صفر یعنی خودکار از مدت صحنه؛ با هم‌گامی صوتی از مدت نریشن حساب می‌شود"
        onChange={(beats) => onPatch({ beats: Math.round(beats) })}
      />
      <Toggle
        label="هم‌گام با نریشن صحنه"
        checked={data.voiceSync}
        onChange={(voiceSync) => onPatch({ voiceSync })}
      />

      <div className="divider" />

      <div className="panel-title small">
        <SparkIcon size={15} /> مالتی‌اسکرین و اسلایدشو
      </div>
      <div className="field">
        <span className="field-label">
          تصویرهای مسیر
          <span className="field-hint">
            {multi
              ? `${toFa(data.images.length)} قاب؛ خط از قابی به قاب بعد می‌رود`
              : 'با دو تصویر یا بیشتر، قاب‌ها کنار هم می‌نشینند'}
          </span>
        </span>
        <MediaStrip
          project={project}
          selected={data.images}
          onToggle={(id) =>
            onPatch({
              images: data.images.includes(id)
                ? data.images.filter((entry) => entry !== id)
                : [...data.images, id].slice(0, TRAIL_MAX_IMAGES),
            })
          }
        />
        {media.length ? (
          <span className="field-hint">{toFa(media.length)} تصویر در کتابخانه — حداکثر {toFa(TRAIL_MAX_IMAGES)} قاب</span>
        ) : null}
      </div>
      <UploadButton busy={busy} onFiles={upload} label="افزودن تصویر به کتابخانه" />

      <div className="list-editor">
        <span className="field-label">
          برچسب ایستگاه‌ها
          <span className="field-hint">
            {multi ? 'در حالت مالتی‌اسکرین برچسب‌ها پنهان می‌شوند' : 'با رسیدن خط، چیپ بالای نقطه ظاهر می‌شود'}
          </span>
        </span>
        {data.points.map((_, index) => (
          <Field label={`ایستگاه ${toFa(index + 1)}`} key={index}>
            <TextInput
              value={data.labels[index] ?? ''}
              placeholder={index === 0 ? 'نقطه‌ی شروع' : index === data.points.length - 1 ? 'نقطه‌ی پایان' : 'نام ایستگاه'}
              onChange={(event) => {
                const labels = [...data.labels];
                while (labels.length < data.points.length) labels.push('');
                labels[index] = event.target.value;
                onPatch({ labels });
              }}
            />
          </Field>
        ))}
      </div>

      <p className="trail-hint">
        {multi
          ? 'چیدمان مالتی‌اسکرین خودکار است؛ ترتیب قاب‌ها همان ترتیب انتخاب تصویرهاست (راست به چپ).'
          : `خط در ${toFa(Math.max(1, Math.round(scene.duration * 0.72)))} ثانیه از صحنه کشیده می‌شود و ${toFa(activeBeats)} ضرب روی آن پالس می‌زند.`}
      </p>
    </>
  );
}
/* ---------------- کارها و تقویم ---------------- */

const REPORT_MODE_OPTIONS: Array<{ value: ReportMode; label: string }> = [
  { value: 'range', label: 'بازه' },
  { value: 'done', label: 'انجام‌شده' },
  { value: 'todo', label: 'باقی‌مانده' },
  { value: 'gantt', label: 'زمان‌بندی' },
];

/**
 * انتخاب‌گر بازه با تقویم شمسی: یک ماه در هر نما، کلیک روی روز «از» و «تا» را
 * ست می‌کند و بازه بین‌شان رنگی می‌شود. بعد از انتخاب «از»، ورودی خودکار روی
 * «تا» می‌رود تا با دو کلیک بازه کامل شود.
 */
function JalaliRangePicker({
  start,
  end,
  onChange,
}: {
  start: JDate;
  end: JDate;
  onChange: (range: { start: JDate; end: JDate }) => void;
}) {
  const [view, setView] = useState({ y: start.y, m: start.m });
  const [active, setActive] = useState<'start' | 'end'>('start');
  const today = useMemo(() => todayJalali(), []);

  const pick = (day: JDate) => {
    if (active === 'start') {
      const nextStart = day;
      const nextEnd = compareJDate(day, end) > 0 ? day : end;
      onChange({ start: nextStart, end: nextEnd });
      setActive('end');
      return;
    }
    const nextEnd = day;
    const nextStart = compareJDate(day, start) < 0 ? day : start;
    onChange({ start: nextStart, end: nextEnd });
    setActive('start');
  };

  const step = (delta: 1 | -1) => {
    const next = delta === 1 ? nextMonth(view.y, view.m) : prevMonth(view.y, view.m);
    setView({ y: next.y, m: next.m });
  };

  return (
    <div className="jrange">
      <div className="jrange-fields">
        <button
          type="button"
          className={`jrange-field${active === 'start' ? ' is-active' : ''}`}
          onClick={() => setActive('start')}
        >
          <span className="jrange-field-label">از</span>
          <span className="jrange-field-value">{formatJDate(start)}</span>
        </button>
        <span className="jrange-dash">—</span>
        <button
          type="button"
          className={`jrange-field${active === 'end' ? ' is-active' : ''}`}
          onClick={() => setActive('end')}
        >
          <span className="jrange-field-label">تا</span>
          <span className="jrange-field-value">{formatJDate(end)}</span>
        </button>
      </div>
      <div className="jrange-head">
        <button type="button" className="jrange-nav" onClick={() => step(-1)} aria-label="ماه قبل">
          ›
        </button>
        <span className="jrange-title">{`${JALALI_MONTHS[view.m - 1]} ${toFa(view.y)}`}</span>
        <button type="button" className="jrange-nav" onClick={() => step(1)} aria-label="ماه بعد">
          ‹
        </button>
      </div>
      <div className="jrange-grid">
        {JALALI_WEEKDAYS.map((label) => (
          <span className="jrange-weekday" key={label}>
            {label}
          </span>
        ))}
        {monthGrid(view.y, view.m).map((cell, index) => {
          if (!cell) return <span className="jrange-day is-empty" key={`empty-${index}`} />;
          const isStart = sameJDate(cell, start);
          const isEnd = sameJDate(cell, end);
          const inRange = betweenJDate(cell, start, end);
          const classes = [
            'jrange-day',
            inRange ? 'is-in-range' : '',
            isStart || isEnd ? 'is-edge' : '',
            isStart ? 'is-start' : '',
            sameJDate(cell, today) ? 'is-today' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button type="button" className={classes} key={`${cell.y}-${cell.m}-${cell.d}`} onClick={() => pick(cell)}>
              {toFa(cell.d)}
            </button>
          );
        })}
      </div>
      <div className="jrange-foot">
        <span>
          {toFa(rangeDays(start, end))} روز — {JALALI_WEEKDAYS_LONG[jalaliWeekday(start)]} تا{' '}
          {JALALI_WEEKDAYS_LONG[jalaliWeekday(end)]}
        </span>
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            const day = todayJalali();
            onChange({ start: day, end: day });
            setView({ y: day.y, m: day.m });
          }}
        >
          امروز
        </button>
      </div>
    </div>
  );
}

function ReportFields({
  scene,
  onPatch,
}: {
  scene: ReportScene;
  onPatch: (patch: Partial<ReportData>) => void;
}) {
  const data = normalizeReport(scene.report);
  const progress = reportProgress(data);
  const needsCalendar = data.mode === 'range' || data.mode === 'gantt';

  return (
    <>
      <Field label="نوع کارت" hint={REPORT_MODE_HINTS[data.mode]}>
        <Segmented
          options={REPORT_MODE_OPTIONS}
          value={data.mode}
          onChange={(mode) => onPatch({ mode })}
        />
      </Field>

      {needsCalendar ? (
        <JalaliRangePicker
          start={data.start}
          end={data.end}
          onChange={({ start, end }) => onPatch({ start, end })}
        />
      ) : (
        <p className="jrange-summary">
          بازه‌ی گزارش: <strong>{formatJDate(data.start)}</strong> تا <strong>{formatJDate(data.end)}</strong>
          {' — '}
          <button
            type="button"
            className="link-btn"
            onClick={() => onPatch({ mode: 'range' })}
          >
            ویرایش بازه
          </button>
        </p>
      )}

      <Toggle
        label="نمایش درصد و نوار پیشرفت"
        checked={data.showPercent}
        onChange={(showPercent) => onPatch({ showPercent })}
      />

      <div className="list-editor">
        <span className="field-label">
          کارها
          <span className="field-hint">
            {toFa(progress.done)} از {toFa(progress.total)} انجام شد ({toFa(progress.percent)}٪)
          </span>
        </span>
        {data.items.map((item, index) => (
          <div className="report-row" key={index}>
            <button
              type="button"
              className={`report-check${item.done ? ' is-done' : ''}`}
              onClick={() =>
                onPatch({
                  items: data.items.map((entry, cursor) =>
                    cursor === index ? { ...entry, done: !entry.done } : entry,
                  ),
                })
              }
              title={item.done ? 'برگرداندن به کارهای باقی‌مانده' : 'علامت‌زدن به‌عنوان انجام‌شده'}
            >
              {item.done ? <CheckIcon size={13} /> : null}
            </button>
            <div className="report-row-fields">
              <TextInput
                value={item.text}
                placeholder="متن کار"
                onChange={(event) =>
                  onPatch({
                    items: data.items.map((entry, cursor) =>
                      cursor === index ? { ...entry, text: event.target.value } : entry,
                    ),
                  })
                }
              />
              <TextInput
                value={item.owner}
                placeholder="مسئول"
                onChange={(event) =>
                  onPatch({
                    items: data.items.map((entry, cursor) =>
                      cursor === index ? { ...entry, owner: event.target.value } : entry,
                    ),
                  })
                }
              />
            </div>
            <button
              type="button"
              className="icon-btn icon-btn-danger"
              title="حذف کار"
              onClick={() =>
                onPatch({ items: data.items.filter((_, cursor) => cursor !== index) })
              }
            >
              <TrashIcon size={14} />
            </button>
          </div>
        ))}
        <div className="report-actions">
          <button
            type="button"
            className="soft-btn"
            onClick={() =>
              onPatch({
                items: [
                  ...data.items,
                  { text: `کار ${toFa(data.items.length + 1)}`, done: false, owner: '' },
                ].slice(0, 8),
              })
            }
          >
            <PlusIcon size={14} /> افزودن کار
          </button>
          <button
            type="button"
            className="soft-btn"
            onClick={() =>
              onPatch({ items: data.items.map((entry) => ({ ...entry, done: true })) })
            }
          >
            <CheckIcon size={14} /> همه انجام شد
          </button>
          <button
            type="button"
            className="soft-btn"
            onClick={() =>
              onPatch({ items: data.items.map((entry) => ({ ...entry, done: false })) })
            }
          >
            همه باقی‌مانده
          </button>
        </div>
      </div>

      <p className="trail-hint">
        {data.mode === 'gantt'
          ? 'زمان‌بندی خودکار است: هر کار به ترتیب فهرست یک سهم از بازه می‌گیرد؛ انجام‌شده‌ها پر و باقی‌مانده‌ها خط‌چین رسم می‌شوند.'
          : data.mode === 'range'
            ? 'روزهای بازه یکی‌یکی روشن می‌شوند؛ روز جاری با حلقه و سر و ته بازه با دایره‌ی توپر مشخص است.'
            : 'ردیف‌ها با فاصله‌ی مساوی وارد می‌شوند؛ تیک، خط‌خوردگی و شمارنده هم‌گام با ریتم صحنه‌اند.'}
      </p>
    </>
  );
}
