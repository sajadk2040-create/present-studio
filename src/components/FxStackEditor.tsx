/**
 * ویرایشگرِ «پشتهٔ افکت» (۲٫۸٫۰) + «کتابخانهٔ کیت» (۲٫۱۰٫۰).
 *
 * خواستهٔ کاربر: «برای هر قسمت بتونیم به هر تعداد [افکت] اضافه کنیم و ترتیبِ
 * نمایش را تعیین کنیم؛ فقط به کارت‌ها محدود نباشند» و بعد «toolkit باشد، نه چند
 * قالب؛ قابلِ کپی بین صحنه‌ها».
 *
 * هر «قسمت» (کلِ صحنه، یا هر کارت/ردیف/ستون/ویجت، یا هر المانِ رویدادی) یک
 * پشتهٔ افکت دارد: هر تعداد لایه، هر کدام با نوع، زمان و شدتِ خودش، و با
 * فلش‌ها ترتیبشان عوض می‌شود. کیت‌ها بالای همین فهرست‌اند: یک کلیک «افزودن به
 * پشته» یا «جایگزینیِ پشته»، و پشتهٔ هر قسمت را می‌شود با یک نام ذخیره کرد تا
 * در صحنه‌های دیگر همان کیت را درج کرد.
 */
import { useMemo, useState } from 'react';
import { Field, Select, Slider } from './primitives';
import { sceneLayers } from '../lib/layers';
import {
  DEFAULT_FX_LAYER,
  FX_EASINGS,
  FX_EASING_LABELS,
  FX_KINDS,
  FX_KIND_LABELS,
  FX_LIMITS,
  FX_MODE_LABELS,
  fxLayersFor,
  fxSummary,
  normalizeFxLayer,
  moveFxLayer,
  newFxId,
  removeFxLayer,
  updateFxLayer,
  withFxLayer,
} from '../lib/fxStack';
import {
  BUILTIN_FX_KITS,
  FX_KIT_TAGS,
  FX_KIT_TAG_LABELS,
  FX_KIT_TAG_NOTES,
  applyKitToTarget,
  applyKitToTargets,
  countByTag,
  filterFxKits,
  kitLayers,
  makeUserKit,
  readUserKits,
  writeUserKits,
  type FxKit,
  type FxKitApply,
  type FxKitTag,
} from '../lib/fxKits';
import {
  SCENE_TEXT_PARTS,
  SCENE_TEXT_PART_LABELS,
  fxTargetLabel,
  itemKey,
  itemTitleKey,
  stageTargetFromSelection,
  supportsItemTitleText,
} from '../lib/fxParts';
import { sceneHasImage } from '../lib/mediaStyle';
import { describeLook } from '../lib/lookClip';
import type { LookKit } from '../lib/lookKits';
import type { ProjectStyle } from '../lib/projectStyle';
import { buildBundle, bundleFileName, mergeByName, parseBundle } from '../lib/kitBundle';
import { FxLayerTrack } from './FxLayerTrack';
import { FxStackTimeline } from './FxStackTimeline';
import { fxTrackSpan } from '../lib/fxTrack';
import { autoScheduleFx, describeAutoSchedule, type AutoMode } from '../lib/fxAuto';
import {
  describeKeyframe,
  pairCompleteness,
  pairKeyframes,
  type Keyframe,
} from '../lib/keyframes';
import { KIT_DIRS, KIT_DIR_LABELS } from '../lib/animKit';
import { OVERLAY_LABEL } from '../lib/overlays';
import { toFa } from '../lib/timeline';
import type { FxKind, FxLayer, Scene } from '../types';

export function FxStackEditor({
  scene,
  onPatch,
  stageSelection = [],
  initialTarget,
  onPreview,
  onScrub,
  frames = [],
  baselineFrames = [],
  onCaptureFrames,
  chosenSide = null,
  onKeepSide,
  lookKits = [],
  onSaveLookKit,
  onApplyLookKit,
  onDeleteLookKit,
  onImportLookKits,
  projectStyles = [],
  onImportProjectStyles,
  onNotify,
  lockTarget = false,
  bpm = null,
}: {
  scene: Scene;
  onPatch: (patch: Partial<Scene>) => void;
  /** لایه‌های انتخاب‌شده روی بوم؛ یک کلیک، هدفِ پشته را همان می‌کند (۲٫۱۱٫۰) */
  stageSelection?: string[];
  /** هدفِ اولیه — پنلِ «تنظیماتِ انتخاب» با همین باز می‌شود (۲٫۱۳٫۰) */
  initialTarget?: string;
  /**
   * پیش‌نمایش روی بوم (۲٫۱۹٫۰). پنل فقط فهرستِ لایه‌ها را می‌دهد و App همان
   * چند لایه را با زمان‌بندیِ خودش پخش می‌کند؛ پس پیش‌نمایش دقیقاً همان رندرِ
   * واقعی است، نه یک انیمیشنِ تقلیدی.
   */
  onPreview?: (layers: FxLayer[], target: string) => void;
  /** «کِی روی بوم چه می‌بینی» — جابه‌جاییِ خطِ زمان روی محورِ هم‌زمان (۲٫۲۲٫۰) */
  onScrub?: (target: string, seconds: number) => void;
  /** فریم‌های کلیدیِ همین هدف (۲٫۲۳٫۰) */
  frames?: Keyframe[];
  /** فریم‌های «قبل» برای مقایسهٔ کنارِ هم (۲٫۲۴٫۰) */
  baselineFrames?: Keyframe[];
  onCaptureFrames?: (target: string, slot?: 'before' | 'after') => void;
  /** طرفی که کاربر «نگه داشت» (۲٫۲۵٫۰) */
  chosenSide?: 'before' | 'after' | null;
  onKeepSide?: (target: string, side: 'before' | 'after') => void;
  /** کیت‌های ظاهر: حالتِ نام‌دار (افکت + استایل + قاب) — ۲٫۲۶٫۰ */
  lookKits?: LookKit[];
  onSaveLookKit?: (target: string, name: string) => void;
  onApplyLookKit?: (target: string, kit: LookKit) => void;
  onDeleteLookKit?: (id: string) => void;
  /** ورودِ کیت‌های ظاهر از فایل (۲٫۲۷٫۰) */
  onImportLookKits?: (kits: LookKit[]) => void;
  /** سبک‌های پروژه، برای رفتن در همان فایلِ خروجی (۲٫۲۹٫۰) */
  projectStyles?: ProjectStyle[];
  onImportProjectStyles?: (styles: ProjectStyle[]) => void;
  /** پیامِ کوتاه (از همان مسیرِ toastِ برنامه) */
  onNotify?: (message: string) => void;
  /** در پنلِ انتخاب، فقط همین مورد هدف است؛ فهرستِ بلندِ هدف‌ها پنهان می‌شود */
  lockTarget?: boolean;
  /** ضربِ موسیقی برای «چیدمانِ روی ضرب» (۲٫۳۵٫۰) */
  bpm?: number | null;
}) {
  const items = useMemo(
    () => sceneLayers(scene).filter((layer) => layer.kind === 'item'),
    [scene],
  );
  const [target, setTarget] = useState(initialTarget ?? 'scene');
  const [open, setOpen] = useState<string | null>(null);
  const [tag, setTag] = useState<FxKitTag | null>(null);
  const [kitMode, setKitMode] = useState<FxKitApply>('append');
  const [kitName, setKitName] = useState('');
  const [userKits, setUserKits] = useState<FxKit[]>(() => readUserKits());
  const [savedName, setSavedName] = useState('');
  /** نمای هم‌زمانِ همهٔ نوارها روی یک محور (۲٫۲۱٫۰) */
  const [timelineOpen, setTimelineOpen] = useState(false);
  /** نامِ کیتِ ظاهر که در حالِ ساخته‌شدن است (۲٫۲۶٫۰) */
  const [lookKitName, setLookKitName] = useState('');
  /** ردیفِ «چیدمانِ خودکار» فقط بعد از زدنِ دکمه باز می‌شود (۲٫۳۵٫۰) */
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoMode, setAutoMode] = useState<AutoMode>('even');
  /** آخرین کیتی که درج شد؛ دکمهٔ «روی بقیهٔ آیتم‌ها» همین را پخش می‌کند */
  const [activeKit, setActiveKit] = useState<FxKit>(BUILTIN_FX_KITS[0]);
  const layers = fxLayersFor(scene, target);
  /** طولِ محورِ نوارهای کوچک: کلِ پشته، ولی نه کمتر از مدتِ صحنه */
  const trackSpan = fxTrackSpan(layers, scene.duration);

  const library = useMemo(() => [...BUILTIN_FX_KITS, ...userKits], [userKits]);
  const tagCounts = useMemo(() => countByTag(library), [library]);
  const visibleKits = useMemo(() => filterFxKits(library, tag), [library, tag]);
  const itemTargets = useMemo(() => items.map((_, index) => `item:${index}`), [items]);
  /** انتخابِ روی بوم → همان کلیدِ قسمت (کارت ۲، متنِ عنوان، …) */
  const pickedTarget = stageTargetFromSelection(stageSelection[stageSelection.length - 1]);
  const titleTextTargets = supportsItemTitleText(scene.kind);
  const bulkTargets = useMemo(
    () => itemTargets.filter((item) => item !== target),
    [itemTargets, target],
  );

  /** مقایسهٔ «قبل/بعد» (۲٫۲۴٫۰) */
  const pairs = pairKeyframes(baselineFrames, frames);
  const completeness = pairCompleteness(pairs);

  const seconds = (value: number) => `${toFa(value.toFixed(2)).replace('.', '٫')} ثانیه`;

  const addLayer = (partial?: Partial<typeof DEFAULT_FX_LAYER> & { kind?: FxKind }) => {
    const layer = {
      ...DEFAULT_FX_LAYER,
      ...(partial ?? {}),
      id: newFxId(),
      order: layers.length,
    };
    onPatch({ fx: withFxLayer(scene, target, layer).fx });
    setOpen(layer.id);
  };

  /** درجِ کیت روی قسمتِ انتخاب‌شده (افزودن یا جایگزینی) */
  const insertKit = (kit: FxKit, targets?: string[]) => {
    const next = targets?.length
      ? applyKitToTargets(scene, targets, kit, kitMode)
      : applyKitToTarget(scene, target, kit, kitMode);
    onPatch({ fx: next.fx });
    setActiveKit(kit);
    setOpen(null);
  };

  /** لایه‌های یک کیت به‌شکلِ آمادهٔ پیش‌نمایش (با شناسه و ترتیب) */
  const kitPreviewLayers = (kit: FxKit): FxLayer[] =>
    kitLayers(kit)
      .map((layer, index) => normalizeFxLayer({ ...layer, id: newFxId() }, index))
      .filter((layer): layer is FxLayer => layer !== null);

  const saveKit = () => {
    const kit = makeUserKit(kitName, layers);
    if (!kit) return;
    const next = [kit, ...userKits].slice(0, 40);
    setUserKits(next);
    writeUserKits(next);
    setKitName('');
    setSavedName(kit.name);
  };

  const deleteKit = (id: string) => {
    const next = userKits.filter((kit) => kit.id !== id);
    setUserKits(next);
    writeUserKits(next);
  };

  /** ⭳ خروجی: هر دو کتابخانه در یک فایلِ JSON */
  const exportLibraries = () => {
    const bundle = buildBundle(userKits, lookKits, Date.now(), projectStyles);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = bundleFileName();
    anchor.click();
    URL.revokeObjectURL(url);
    onNotify?.(
      `${toFa(bundle.fxKits.length + bundle.lookKits.length)} کیت و ${toFa(bundle.projectStyles?.length ?? 0)} سبک در «${anchor.download}» ذخیره شد.`,
    );
  };

  /** ⭱ ورود: ادغام با کتابخانهٔ فعلی؛ هم‌نام‌ها رد می‌شوند */
  const importLibraries = async (file: File) => {
    try {
      const parsed = parseBundle(JSON.parse(await file.text()));
      if (!parsed) {
        onNotify?.('این فایل مالِ کتابخانهٔ این برنامه نیست.');
        return;
      }
      const fxMerge = mergeByName(userKits, parsed.fxKits);
      if (fxMerge.added) {
        const next = fxMerge.items.slice(0, 40);
        setUserKits(next);
        writeUserKits(next);
      }
      const lookMerge = mergeByName(lookKits, parsed.lookKits);
      if (lookMerge.added && onImportLookKits) onImportLookKits(lookMerge.items.slice(0, 40));
      const styleMerge = mergeByName(projectStyles, parsed.projectStyles);
      if (styleMerge.added && onImportProjectStyles) {
        onImportProjectStyles(styleMerge.items.slice(0, 24));
      }
      const added =
        fxMerge.added + (onImportLookKits ? lookMerge.added : 0) + styleMerge.added;
      const skipped = fxMerge.skipped + lookMerge.skipped + styleMerge.skipped;
      onNotify?.(
        added
          ? `${toFa(added)} کیت اضافه شد${skipped ? ` · ${toFa(skipped)} هم‌نام رد شد` : ''}.`
          : `کیتِ تازه‌ای نبود${skipped ? ` (${toFa(skipped)} هم‌نام)` : ''}.`,
      );
    } catch {
      onNotify?.('فایل خوانده نشد؛ همان فایلِ JSONِ خروجی را انتخاب کن.');
    }
  };

  return (
    <div className="motion-kit">
      <div className="card-look-head">
        <span className="field-label">
          {lockTarget ? `انیمیشن‌های ${fxTargetLabel(target)}` : 'پشتهٔ افکت'}
        </span>
        <span className="field-hint">{fxSummary(layers)}</span>
        {onPreview ? (
          <button
            type="button"
            className="sel-insp-chip"
            disabled={!layers.length}
            onClick={() => onPreview(layers, target)}
            title="همهٔ انیمیشن‌های همین مورد، پشتِ سرِ هم، روی بوم"
          >
            ▶ پیش‌نمایشِ همه
          </button>
        ) : null}
        {onCaptureFrames ? (
          <>
            <button
              type="button"
              className={`sel-insp-chip${baselineFrames.length ? ' is-active' : ''}`}
              onClick={() => onCaptureFrames(target, 'before')}
              title="وضعیتِ فعلی را به‌عنوان «قبل» ثبت کن، بعد تغییر بده و «بعد» را بگیر"
            >
              ◻ ثبتِ قبل
            </button>
            <button
              type="button"
              className="sel-insp-chip"
              onClick={() => onCaptureFrames(target, 'after')}
              title="سه لحظهٔ محور (شروع/میانه/انتها) به‌صورت تصویرِ همان فریم"
            >
              ◻ گرفتنِ بعد
            </button>
          </>
        ) : null}
        <button
          type="button"
          className={`sel-insp-chip${timelineOpen ? ' is-active' : ''}`}
          disabled={!layers.length}
          aria-expanded={timelineOpen}
          onClick={() => setTimelineOpen((value) => !value)}
          title="همهٔ انیمیشن‌های این قسمت روی یک محور، برای دیدنِ هم‌پوشانی و ترتیب"
        >
          نمای هم‌زمان
        </button>
        <button
          type="button"
          className={`sel-insp-chip${autoOpen ? ' is-active' : ''}`}
          disabled={layers.length < 2}
          aria-expanded={autoOpen}
          onClick={() => setAutoOpen((value) => !value)}
          title={
            layers.length < 2
              ? 'برای چیدن، حداقل دو انیمیشن لازم است'
              : 'شروعِ لایه‌ها را روی طولِ کلیپ پخش کن — دستی عدد گذاشتن لازم نیست'
          }
        >
          ⏱ چیدمانِ خودکار
        </button>
      </div>

      {autoOpen && layers.length ? (
        <div className="fx-auto" role="group" aria-label="چیدمانِ خودکارِ انیمیشن‌ها">
          <span className="field-hint">پخش روی طولِ کلیپ:</span>
          <button
            type="button"
            className={`fx-kit-mode-btn${autoMode === 'even' ? ' is-active' : ''}`}
            aria-pressed={autoMode === 'even'}
            onClick={() => setAutoMode('even')}
            title="لایه‌ها یکنواخت روی کلِ کلیپ پخش می‌شوند"
          >
            هموار
          </button>
          <button
            type="button"
            className={`fx-kit-mode-btn${autoMode === 'beat' ? ' is-active' : ''}`}
            aria-pressed={autoMode === 'beat'}
            disabled={!bpm}
            onClick={() => setAutoMode('beat')}
            title={
              bpm
                ? `شروع‌ها روی ضربِ ${toFa(Math.round(bpm))} ضرب در دقیقه می‌نشینند`
                : 'ضربِ موسیقی روشن نیست؛ از تایم‌لاین ← ریتم روشنش کن'
            }
          >
            روی ضرب
          </button>
          <button
            type="button"
            className="sel-insp-chip is-active"
            onClick={() => {
              const result = autoScheduleFx(layers, {
                sceneDuration: scene.duration,
                mode: autoMode,
                bpm,
              });
              if (!result.layers.length) return;
              onPatch({ fx: { ...(scene.fx ?? {}), [target]: result.layers } });
              onNotify?.(describeAutoSchedule(result, (value) => toFa(value)));
              setAutoOpen(false);
            }}
            title="همین حالا اعمال می‌شود؛ با Ctrl+Z برمی‌گردد"
          >
            بچین
          </button>
        </div>
      ) : null}

      {baselineFrames.length && frames.length ? (
        <div className="fx-compare" aria-label="مقایسهٔ قبل و بعد">
          <div className="card-look-head">
            <span className="field-label">
              قبل / بعد
              {chosenSide ? (
                <span className="fx-compare-chosen">
                  {' '}
                  ✔ {chosenSide === 'before' ? 'قبل' : 'بعد'} نگه داشته شد
                </span>
              ) : null}
            </span>
            <span className="field-hint">
              {completeness.both
                ? `${toFa(completeness.both)} لحظه در هر دو طرف`
                : `${toFa(completeness.oneSided)} لحظه فقط در یک طرف`}
            </span>
          </div>
          {onKeepSide ? (
            <div className="sel-insp-split">
              <button
                type="button"
                className={`sel-insp-chip${chosenSide === 'before' ? ' is-active' : ''}`}
                onClick={() => onKeepSide(target, 'before')}
                title="پشتهٔ افکت، استایلِ متن‌ها و قابِ تصویر به همان وضعیتِ «قبل» برمی‌گردند"
              >
                نگه‌داشتنِ قبل
              </button>
              <button
                type="button"
                className={`sel-insp-chip${chosenSide === 'after' ? ' is-active' : ''}`}
                onClick={() => onKeepSide(target, 'after')}
                title="وضعیتِ «بعد» به‌عنوان نسخهٔ نهایی تثبیت می‌شود"
              >
                نگه‌داشتنِ بعد
              </button>
            </div>
          ) : null}
          <div className="fx-compare-rows">
            {pairs.map((pair) => (
              <div key={pair.time} className="fx-compare-row">
                <div className="fx-compare-side">
                  <img
                    className="fx-frame-img"
                    src={pair.before ?? ''}
                    alt={pair.before ? `قبل، ${describeKeyframe(pair.time)}` : 'قبل ندارد'}
                  />
                  <span className="fx-frame-time">قبل · {describeKeyframe(pair.time)}</span>
                </div>
                <div className="fx-compare-side">
                  <img
                    className="fx-frame-img"
                    src={pair.after ?? ''}
                    alt={pair.after ? `بعد، ${describeKeyframe(pair.time)}` : 'بعد ندارد'}
                  />
                  <span className="fx-frame-time">بعد · {describeKeyframe(pair.time)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : frames.length ? (
        <div className="fx-frame-grid" aria-label="فریم‌های کلیدی">
          {frames.map((frame) => (
            <figure key={frame.time} className="fx-frame">
              <img className="fx-frame-img" src={frame.image} alt={describeKeyframe(frame.time)} />
              <figcaption className="fx-frame-time">{describeKeyframe(frame.time)}</figcaption>
            </figure>
          ))}
        </div>
      ) : null}

      {onSaveLookKit ? (
        <div className="fx-look-kits">
          <div className="card-look-head">
            <span className="field-label">کیت‌های ظاهر</span>
            <span className="field-hint">
              {toFa(lookKits.length)} کیت — افکت + استایل + قاب، با یک نام
            </span>
          </div>
          <div className="fx-kit-save">
            <input
              className="input"
              type="text"
              placeholder="نامِ کیتِ ظاهر… مثلاً «کارتِ طلایی»"
              value={lookKitName}
              maxLength={40}
              onChange={(event) => setLookKitName(event.target.value)}
            />
            <button
              type="button"
              className="fx-kit-save-btn"
              disabled={!lookKitName.trim()}
              onClick={() => {
                onSaveLookKit(target, lookKitName);
                setLookKitName('');
              }}
              title="حالتِ فعلیِ همین قسمت — افکت‌ها، اندازه/رنگ/وزن و قابِ تصویر — ذخیره می‌شود"
            >
              ذخیرهٔ این حالت
            </button>
          </div>
          {lookKits.length ? (
            <div className="sel-insp-split">
              {lookKits.map((kit) => (
                <span key={kit.id} className="fx-look-kit">
                  <button
                    type="button"
                    className="sel-insp-chip"
                    title={describeLook(kit.look)}
                    onClick={() => onApplyLookKit?.(target, kit)}
                  >
                    {kit.name}
                  </button>
                  {onDeleteLookKit ? (
                    <button
                      type="button"
                      className="fx-kit-del-inline"
                      onClick={() => onDeleteLookKit(kit.id)}
                      aria-label={`حذفِ کیتِ ظاهرِ ${kit.name}`}
                      title="حذف از کتابخانه"
                    >
                      ✕
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          ) : (
            <p className="field-hint">
              هر ظاهری که پسندیدی، همین‌جا نام‌دار کن تا در صحنه‌های دیگر هم با یک
              کلیک درج شود.
            </p>
          )}
        </div>
      ) : null}

      {timelineOpen && layers.length ? (
        <FxStackTimeline
          layers={layers}
          span={trackSpan}
          onChange={(id, patch) =>
            onPatch({ fx: updateFxLayer(scene, target, id, patch).fx })
          }
          onPreview={onPreview ? (subset) => onPreview(subset, target) : undefined}
          onScrub={onScrub ? (seconds) => onScrub(target, seconds) : undefined}
        />
      ) : null}

      {!lockTarget ? (
      <Field label="روی کدام قسمت؟" hint="کلِ صحنه، هر آیتم، یا هر المانِ رویدادی (کالاوت، حلقه، چت…)">
        <Select value={target} onChange={(event) => setTarget(event.target.value)}>
          <optgroup label="صحنه">
            <option value="scene">کلِ صحنه</option>
          </optgroup>
          <optgroup label="متن‌های صحنه (هایلایت دقیقاً روی متن)">
            {SCENE_TEXT_PARTS.filter(
              (part) =>
                (part === 'heading' && Boolean(scene.title?.trim())) ||
                (part === 'subtitle' && Boolean(scene.subtitle?.trim())),
            ).map((part) => (
              <option key={part} value={part}>
                {SCENE_TEXT_PART_LABELS[part]}
                {fxLayersFor(scene, part).length ? ' • افکت دارد' : ''}
              </option>
            ))}
            {/* کادرِ زیرنویس (۲٫۱۵٫۰) */}
            {!scene.narrationOff && (scene.narration ?? '').trim() ? (
              <option value="caption">
                {fxTargetLabel('caption')}
                {fxLayersFor(scene, 'caption').length ? ' • افکت دارد' : ''}
              </option>
            ) : null}
          </optgroup>
          {sceneHasImage(scene) ? (
            <optgroup label="تصویر">
              <option value="media">
                {fxTargetLabel('media')}
                {fxLayersFor(scene, 'media').length ? ' • افکت دارد' : ''}
              </option>
            </optgroup>
          ) : null}
          <optgroup label="کارت‌ها / ردیف‌ها">
            {items.map((item, index) => (
              <option key={item.id} value={itemKey(index)}>
                {item.label}
                {fxLayersFor(scene, itemKey(index)).length ? ' • افکت دارد' : ''}
              </option>
            ))}
            {titleTextTargets
              ? items.map((item, index) => (
                  <option key={`${item.id}-title`} value={itemTitleKey(index)}>
                    ↳ متنِ {item.label}
                    {fxLayersFor(scene, itemTitleKey(index)).length ? ' • افکت دارد' : ''}
                  </option>
                ))
              : null}
          </optgroup>
          {(scene.overlays ?? []).length ? (
            <optgroup label="المان‌های رویدادی">
              {(scene.overlays ?? []).map((overlay) => (
                <option key={overlay.id} value={`overlay:${overlay.id}`}>
                  {overlay.title || OVERLAY_LABEL[overlay.kind]}
                  {fxLayersFor(scene, `overlay:${overlay.id}`).length ? ' • افکت دارد' : ''}
                </option>
              ))}
            </optgroup>
          ) : null}
        </Select>
      </Field>
      ) : null}

      {!lockTarget && pickedTarget ? (
        <button
          type="button"
          className="fx-pick"
          disabled={pickedTarget === target}
          onClick={() => setTarget(pickedTarget)}
          title="همان چیزی که روی بوم کلیک کرده‌ای؛ با یک کلیک هدفِ پشته می‌شود"
        >
          {pickedTarget === target
            ? `هدفِ فعلی: ${fxTargetLabel(pickedTarget)}`
            : `انتخاب‌شده روی بوم: ${fxTargetLabel(pickedTarget)} — این را هدف کن`}
        </button>
      ) : !lockTarget ? (
        <p className="field-hint">
          روی بوم هر چیزی را که کلیک کنی (عنوان، زیرعنوان، کارت) این‌جا می‌آید و با یک
          کلیک هدفِ پشته می‌شود.
        </p>
      ) : null}

      {/*
        یک گام دقیق‌تر (۲٫۱۲٫۰): همان کارتی که روی بوم انتخاب شده، «متنش» هم هدف
        شود — تا هایلایت پشتِ حروف بنشیند، نه پشتِ کلِ کادر.
      */}
      {!lockTarget && pickedTarget && /^item:\d+$/.test(pickedTarget) && titleTextTargets ? (
        <button
          type="button"
          className="fx-pick"
          disabled={target === itemTitleKey(Number(pickedTarget.slice(5)))}
          onClick={() => setTarget(itemTitleKey(Number(pickedTarget.slice(5))))}
          title="همین کارت، ولی فقط متنِ عنوانش — هایلایت دقیقاً پشتِ حروف می‌نشیند"
        >
          {target === itemTitleKey(Number(pickedTarget.slice(5)))
            ? `هدفِ فعلی: متنِ ${fxTargetLabel(pickedTarget)}`
            : `همین کارت، ولی متنش را هدف کن (${fxTargetLabel(itemTitleKey(Number(pickedTarget.slice(5))))})`}
        </button>
      ) : null}

      {/* ---------- کتابخانهٔ کیت‌ها (۲٫۱۰٫۰) ---------- */}
      <div className="fx-kit-head">
        <span className="field-label">کیت‌ها</span>
        <span className="field-hint">
          {toFa(visibleKits.length)} از {toFa(library.length)} — روی هر قسمتی درج می‌شوند
        </span>
      </div>

      <div className="preset-cats fx-kit-filters">
        <button
          type="button"
          className={`preset-cat${tag === null ? ' is-active' : ''}`}
          onClick={() => setTag(null)}
        >
          همه
          <span className="preset-cat-count">{toFa(library.length)}</span>
        </button>
        {FX_KIT_TAGS.map((item) => (
          <button
            key={item}
            type="button"
            className={`preset-cat${tag === item ? ' is-active' : ''}`}
            title={FX_KIT_TAG_NOTES[item]}
            onClick={() => setTag(tag === item ? null : item)}
          >
            {FX_KIT_TAG_LABELS[item]}
            <span className="preset-cat-count">{toFa(tagCounts[item])}</span>
          </button>
        ))}
      </div>

      <div className="fx-kit-mode" role="group" aria-label="نحوهٔ درجِ کیت">
        <span className="field-hint">درج:</span>
        <button
          type="button"
          className={`fx-kit-mode-btn${kitMode === 'append' ? ' is-active' : ''}`}
          onClick={() => setKitMode('append')}
          aria-pressed={kitMode === 'append'}
          title="لایه‌های کیت به پشتهٔ فعلی اضافه می‌شوند"
        >
          افزودن به پشته
        </button>
        <button
          type="button"
          className={`fx-kit-mode-btn${kitMode === 'replace' ? ' is-active' : ''}`}
          onClick={() => setKitMode('replace')}
          aria-pressed={kitMode === 'replace'}
          title="پشتهٔ فعلیِ این قسمت با کیت عوض می‌شود"
        >
          جایگزینیِ پشته
        </button>
      </div>

      <div className="fx-kit-grid">
        {visibleKits.map((kit) => (
          <div key={kit.id} className="fx-kit-wrap">
            <button
              type="button"
              className="fx-kit"
              title={`${kit.note}\n${kit.layers.map((layer) => FX_KIND_LABELS[layer.kind]).join(' ← ')}`}
              onClick={() => insertKit(kit)}
            >
              <span className="fx-kit-name">{kit.name}</span>
              <span className="fx-kit-note">{kit.note}</span>
              <span className="fx-kit-chips">
                {kit.tags.map((item) => (
                  <span key={item} className="fx-kit-chip">
                    {FX_KIT_TAG_LABELS[item]}
                  </span>
                ))}
                <span className="fx-kit-chip fx-kit-chip-count">
                  {toFa(kit.layers.length)} لایه
                </span>
              </span>
            </button>
            {onPreview ? (
              <button
                type="button"
                className="fx-kit-preview"
                onClick={() => onPreview(kitPreviewLayers(kit), target)}
                aria-label={`پیش‌نمایشِ کیتِ ${kit.name}`}
                title="بدونِ درج: همین کیت یک‌بار روی موردِ انتخاب‌شده اجرا می‌شود"
              >
                ▶
              </button>
            ) : null}
            {userKits.some((mine) => mine.id === kit.id) ? (
              <button
                type="button"
                className="fx-kit-del"
                onClick={() => deleteKit(kit.id)}
                aria-label={`حذفِ کیتِ ${kit.name}`}
                title="حذفِ این کیت از کتابخانه"
              >
                ✕
              </button>
            ) : null}
          </div>
        ))}
        <button type="button" className="motion-kit-preset is-add" onClick={() => addLayer()}>
          + افکتِ خالی
        </button>
      </div>

      <div className="fx-kit-tools">
        <button
          type="button"
          className="sel-insp-chip"
          onClick={exportLibraries}
          title="کیت‌های افکت و کیت‌های ظاهر در یک فایلِ JSON — برای نسخهٔ دیگر/دستگاهِ دیگر"
        >
          ⭳ خروجیِ کتابخانه
        </button>
        <label className="sel-insp-chip fx-kit-import" title="فایلِ JSONِ خروجیِ همین برنامه را انتخاب کن">
          ⭱ ورودِ کتابخانه
          <input
            className="fx-kit-import-input"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void importLibraries(file);
            }}
          />
        </label>
      </div>

      <div className="fx-kit-save">
        <input
          className="input"
          type="text"
          placeholder="نامِ کیتِ من…"
          value={kitName}
          maxLength={40}
          onChange={(event) => {
            setKitName(event.target.value);
            setSavedName('');
          }}
        />
        <button
          type="button"
          className="fx-kit-save-btn"
          disabled={!layers.length || !kitName.trim()}
          onClick={saveKit}
          title="پشتهٔ همین قسمت با همین نام ذخیره می‌شود و در صحنه‌های دیگر هم دیده می‌شود"
        >
          {savedName ? 'ذخیره شد ✔' : 'ذخیرهٔ این پشته'}
        </button>
      </div>

      {!layers.length ? (
        <p className="field-hint">
          این قسمت هنوز پشته‌ای ندارد؛ اول یک کیت را درج کن یا یک افکتِ خالی اضافه کن.
        </p>
      ) : null}

      {bulkTargets.length ? (
        <button
          type="button"
          className="fx-kit-all"
          onClick={() => insertKit(activeKit, bulkTargets)}
          title="کیتِ آخر با همین حالتِ درج، روی بقیهٔ آیتم‌های این صحنه هم می‌نشیند"
        >
          «{activeKit.name}» روی {toFa(bulkTargets.length)} آیتمِ دیگرِ این صحنه
        </button>
      ) : null}

      {/* ---------- لایه‌های همین قسمت ---------- */}
      {layers.length ? (
        <div className="fx-layers">
          {layers.map((layer, index) => (
            <div key={layer.id} className={`fx-layer${open === layer.id ? ' is-open' : ''}`}>
              <div className="fx-layer-head">
                <span className="fx-layer-order">{toFa(index + 1)}</span>
                <button
                  type="button"
                  className="fx-layer-title"
                  onClick={() => setOpen(open === layer.id ? null : layer.id)}
                >
                  {FX_KIND_LABELS[layer.kind]} · {layer.mode === 'in' ? 'ورود' : 'خروج'}
                </button>
                {onPreview ? (
                  <button
                    type="button"
                    className="fx-layer-act fx-layer-play"
                    onClick={() => onPreview([layer], target)}
                    aria-label={`پیش‌نمایشِ ${FX_KIND_LABELS[layer.kind]}`}
                    title="فقط همین انیمیشن، روی بوم"
                  >
                    ▶
                  </button>
                ) : null}
                <button
                  type="button"
                  className="fx-layer-act"
                  disabled={index === 0}
                  onClick={() => onPatch({ fx: moveFxLayer(scene, target, layer.id, -1).fx })}
                  aria-label="بالا"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="fx-layer-act"
                  disabled={index === layers.length - 1}
                  onClick={() => onPatch({ fx: moveFxLayer(scene, target, layer.id, 1).fx })}
                  aria-label="پایین"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="fx-layer-act is-remove"
                  onClick={() => onPatch({ fx: removeFxLayer(scene, target, layer.id).fx })}
                  aria-label="حذف"
                >
                  ✕
                </button>
              </div>

              {/*
                نوارِ کوچکِ همان انیمیشن (۲٫۲۰٫۰): شروع و مدت با کشیدن، بدونِ
                خواندنِ عدد؛ کلیک روی نوار همان انیمیشن را پیش‌نمایش می‌کند.
              */}
              <FxLayerTrack
                layer={layer}
                span={trackSpan}
                label={FX_KIND_LABELS[layer.kind]}
                onPreview={onPreview ? () => onPreview([layer], target) : undefined}
                onChange={(patch) =>
                  onPatch({ fx: updateFxLayer(scene, target, layer.id, patch).fx })
                }
              />

              {open === layer.id ? (
                <div className="motion-kit-grid">
                  <Field label="نوع">
                    <Select
                      value={layer.kind}
                      onChange={(event) =>
                        onPatch({
                          fx: updateFxLayer(scene, target, layer.id, {
                            kind: event.target.value as FxKind,
                          }).fx,
                        })
                      }
                    >
                      {FX_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {FX_KIND_LABELS[kind]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="جهت">
                    <Select
                      value={layer.mode}
                      onChange={(event) =>
                        onPatch({
                          fx: updateFxLayer(scene, target, layer.id, {
                            mode: event.target.value === 'out' ? 'out' : 'in',
                          }).fx,
                        })
                      }
                    >
                      {(['in', 'out'] as const).map((mode) => (
                        <option key={mode} value={mode}>
                          {FX_MODE_LABELS[mode]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {layer.kind === 'highlight' ? (
                    <>
                      <Field label="رنگِ نوار" hint="خالی = لهجهٔ صحنه">
                        <input
                          className="input"
                          type="color"
                          value={layer.color || scene.accent || '#38e8c8'}
                          onChange={(event) =>
                            onPatch({
                              fx: updateFxLayer(scene, target, layer.id, { color: event.target.value }).fx,
                            })
                          }
                        />
                      </Field>
                      {/*
                        ارتفاع و شفافیت (۲٫۱۱٫۰): پیش‌تر ضخامت از «شدت» ساخته
                        می‌شد و شفافیت ثابت بود؛ حالا هر دو فیلدِ خودشان را دارند.
                      */}
                      <Slider
                        label="ارتفاعِ نوار"
                        value={Math.round((layer.height ?? 1) * 100)}
                        min={Math.round(FX_LIMITS.height.min * 100)}
                        max={Math.round(FX_LIMITS.height.max * 100)}
                        step={Math.round(FX_LIMITS.height.step * 100)}
                        format={(value) => `${toFa(Math.round(value))}٪ قدِ متن`}
                        onChange={(value) =>
                          onPatch({
                            fx: updateFxLayer(scene, target, layer.id, { height: value / 100 }).fx,
                          })
                        }
                      />
                      <Slider
                        label="شفافیتِ رنگ"
                        value={Math.round((layer.opacity ?? 0.26) * 100)}
                        min={Math.round(FX_LIMITS.opacity.min * 100)}
                        max={Math.round(FX_LIMITS.opacity.max * 100)}
                        step={Math.round(FX_LIMITS.opacity.step * 100)}
                        format={(value) => `${toFa(Math.round(value))}٪`}
                        onChange={(value) =>
                          onPatch({
                            fx: updateFxLayer(scene, target, layer.id, { opacity: value / 100 }).fx,
                          })
                        }
                      />
                      <Slider
                        label="گردیِ گوشه"
                        value={Math.round(layer.radius ?? 12)}
                        min={0}
                        max={30}
                        step={1}
                        format={(value) =>
                          Math.round(value) === 0 ? 'تیز' : `${toFa(Math.round(value))} پیکسل`
                        }
                        onChange={(value) =>
                          onPatch({
                            fx: updateFxLayer(scene, target, layer.id, { radius: Math.round(value) }).fx,
                          })
                        }
                      />
                    </>
                  ) : null}
                  {layer.kind === 'slide' || layer.kind === 'rotate' || layer.kind === 'highlight' ? (
                    <Field label="سمت">
                      <Select
                        value={layer.dir}
                        onChange={(event) =>
                          onPatch({
                            fx: updateFxLayer(scene, target, layer.id, {
                              dir: event.target.value as typeof layer.dir,
                            }).fx,
                          })
                        }
                      >
                        {KIT_DIRS.map((dir) => (
                          <option key={dir} value={dir}>
                            {KIT_DIR_LABELS[dir]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : null}
                  <Field label="نرمیِ حرکت">
                    <Select
                      value={layer.easing}
                      onChange={(event) =>
                        onPatch({
                          fx: updateFxLayer(scene, target, layer.id, {
                            easing: event.target.value as typeof layer.easing,
                          }).fx,
                        })
                      }
                    >
                      {FX_EASINGS.map((easing) => (
                        <option key={easing} value={easing}>
                          {FX_EASING_LABELS[easing]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Slider
                    label="شروع"
                    value={Math.round(layer.start * 100)}
                    min={FX_LIMITS.start.min * 100}
                    max={FX_LIMITS.start.max * 100}
                    step={FX_LIMITS.start.step * 100}
                    format={(value) => seconds(value / 100)}
                    onChange={(value) =>
                      onPatch({ fx: updateFxLayer(scene, target, layer.id, { start: value / 100 }).fx })
                    }
                  />
                  <Slider
                    label="مدت"
                    value={Math.round(layer.duration * 100)}
                    min={FX_LIMITS.duration.min * 100}
                    max={FX_LIMITS.duration.max * 100}
                    step={FX_LIMITS.duration.step * 100}
                    format={(value) => seconds(value / 100)}
                    onChange={(value) =>
                      onPatch({ fx: updateFxLayer(scene, target, layer.id, { duration: value / 100 }).fx })
                    }
                  />
                  {layer.kind === 'highlight' ? null : (
                    <Slider
                      label="شدت"
                      value={Math.round(layer.amount * 100)}
                      min={FX_LIMITS.amount.min * 100}
                      max={FX_LIMITS.amount.max * 100}
                      step={FX_LIMITS.amount.step * 100}
                      format={(value) => `${toFa(Math.round(value))}٪`}
                      onChange={(value) =>
                        onPatch({ fx: updateFxLayer(scene, target, layer.id, { amount: value / 100 }).fx })
                      }
                    />
                  )}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
