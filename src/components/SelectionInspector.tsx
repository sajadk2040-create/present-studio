/**
 * «تنظیماتِ همین انتخاب» (۲٫۱۳٫۰).
 *
 * خواستهٔ کاربر: «کلِ محیط مثلِ canvas باشد؛ هر چیزی را انتخاب کنیم و تنظیماتِ
 * همان باز شود… تنظیماتِ شلوغ نشان داده نشود».
 *
 * وقتی چیزی روی بوم انتخاب است، جای فهرستِ بلندِ پنل، همین کارت می‌آید: فقط
 * دسته‌هایی که برای همان انتخاب معنا دارند (متن، انیمیشن/افکت، جا و اندازه) و
 * یک دکمهٔ «همهٔ تنظیماتِ صحنه» برای برگشتن به پنلِ کامل. هیچ تنظیماتی حذف
 * نشده؛ فقط تا وقتی چیزی انتخاب است، پنهان می‌ماند.
 */
import { useMemo, useState } from 'react';
import { Field, Select, Slider, TextArea, TextInput } from './primitives';
import { FxStackEditor } from './FxStackEditor';
import { ITEM_OFFSET_LIMITS, MOVABLE_ITEM_KINDS, itemScaleOf, layerOffset, withItemScale, withLayerOffset, withOverlayPatch } from '../lib/layers';
import { normalizeSpatial } from '../lib/spatial';
import { textTargetAt } from '../lib/textFields';
import {
  SELECTION_GROUP_LABELS,
  textKeyFor,
  type SelectionContext,
  type SelectionGroup,
} from '../lib/selectionContext';
import { fxTargetLabel } from '../lib/fxParts';
import {
  PART_WEIGHTS,
  isStyleablePart,
  partStyleOf,
  withPartStyle,
} from '../lib/partStyle';
import { MEDIA_STYLE_LIMITS, mediaFrameStyle, withMediaStyle } from '../lib/mediaStyle';
import { LookClipBar } from './LookClipBar';
import type { LookPasteMode, LookSnapshot } from '../lib/lookClip';
import { fxLayersFor, fxSummary } from '../lib/fxStack';
import type { FxLayer } from '../types';
import type { Keyframe } from '../lib/keyframes';
import type { LookKit } from '../lib/lookKits';
import type { ProjectStyle } from '../lib/projectStyle';
import { toFa } from '../lib/timeline';
import type { Scene } from '../types';

export function SelectionInspector({
  scene,
  context,
  onChange,
  onShowAll,
  look = null,
  onCopyLook,
  onPasteLook,
  onPreviewFx,
  onScrubFx,
  keyframes = {},
  keyframeBaseline = {},
  onCaptureFrames,
  chosenFrameSide = {},
  onKeepFrames,
  lookKits = [],
  onSaveLookKit,
  onApplyLookKit,
  onDeleteLookKit,
  onImportLookKits,
  projectStyles = [],
  onImportProjectStyles,
  onNotify,
  bpm = null,
}: {
  scene: Scene;
  context: SelectionContext;
  onChange: (scene: Scene) => void;
  /** برگشت به پنلِ کاملِ صحنه */
  onShowAll: () => void;
  /** کلیپ‌بوردِ «ظاهر» (۲٫۱۸٫۰) */
  look?: LookSnapshot | null;
  onCopyLook?: () => void;
  onPasteLook?: (mode: LookPasteMode) => void;
  /** پیش‌نمایشِ انیمیشن‌ها روی بوم (۲٫۱۹٫۰) */
  onPreviewFx?: (layers: FxLayer[], target: string) => void;
  /** خطِ زمانِ نمای هم‌زمان (۲٫۲۲٫۰) */
  onScrubFx?: (target: string, seconds: number) => void;
  /** فریم‌های کلیدیِ هر هدف (۲٫۲۳٫۰) */
  keyframes?: Record<string, Keyframe[]>;
  /** فریم‌های «قبل» برای مقایسه (۲٫۲۴٫۰) */
  keyframeBaseline?: Record<string, Keyframe[]>;
  onCaptureFrames?: (target: string, slot?: 'before' | 'after') => void;
  /** کدام طرف برای هر هدف انتخاب/نگه داشته شده (۲٫۲۵٫۰) */
  chosenFrameSide?: Record<string, 'before' | 'after'>;
  onKeepFrames?: (target: string, side: 'before' | 'after') => void;
  /** کیت‌های ظاهر (۲٫۲۶٫۰) */
  lookKits?: LookKit[];
  onSaveLookKit?: (target: string, name: string) => void;
  onApplyLookKit?: (target: string, kit: LookKit) => void;
  onDeleteLookKit?: (id: string) => void;
  onImportLookKits?: (kits: LookKit[]) => void;
  /** سبک‌های پروژه برای خروجی/ورود (۲٫۲۹٫۰) */
  projectStyles?: ProjectStyle[];
  onImportProjectStyles?: (styles: ProjectStyle[]) => void;
  onNotify?: (message: string) => void;
  /** ضربِ موسیقی برای چیدمانِ خودکارِ انیمیشن‌ها (۲٫۳۵٫۰) */
  bpm?: number | null;
}) {
  const groups = context.groups;
  const [group, setGroup] = useState<SelectionGroup>(groups[0]);
  const [fxTarget, setFxTarget] = useState(context.key);
  /**
   * پنلِ انیمیشن‌ها بسته شروع می‌شود (۲٫۱۹٫۰): خواستهٔ کاربر «برای جلوگیری از
   * شلوغیِ پنل، انیمیشن‌ها با زدنِ + باز شود». بالای دکمه، خلاصهٔ همین مورد
   * (چند انیمیشن، چه چیزی) و دکمهٔ «پیش‌نمایشِ همه» هست، پس لازم نیست باز باشد
   * تا بدانی چه داری.
   */
  const [fxOpen, setFxOpen] = useState(false);
  const active = groups.includes(group) ? group : groups[0];
  const textTarget = useMemo(
    () => (context.textTargetId ? textTargetAt(scene, context.textTargetId) : null),
    [scene, context.textTargetId],
  );
  const textKey = textKeyFor(context, scene);
  /** کلیدِ استایل: همان «متنِ» همین انتخاب (کارت → متنِ عنوانش) */
  const styleKey = textKey ?? context.key;
  const hasTextStyle = isStyleablePart(styleKey);
  const textStyle = partStyleOf(scene.partStyle, styleKey);
  const patch = (partial: Partial<Scene>) => onChange({ ...scene, ...partial } as Scene);
  /** انیمیشن‌های همین هدف (۲٫۱۹٫۰) — برای خلاصهٔ بالای دکمهٔ + */
  const fxLayers = fxLayersFor(scene, fxTarget);
  const index = context.itemIndex;
  const overlayIndex = context.kind === 'overlay'
    ? (scene.overlays ?? []).findIndex((entry) => `overlay:${entry.id}` === context.key)
    : -1;
  const overlay = overlayIndex >= 0 ? scene.overlays?.[overlayIndex] : null;
  const spatialItem = scene.kind === 'spatial' && index !== null
    ? normalizeSpatial(scene.spatial).items[index]
    : null;
  const freeItemLayout = index !== null && MOVABLE_ITEM_KINDS.has(scene.kind);
  const patchSpatialItem = (axis: 'x' | 'y' | 'z', value: number) => {
    if (scene.kind !== 'spatial' || index === null) return;
    const data = normalizeSpatial(scene.spatial);
    const items = data.items.map((item, cursor) =>
      cursor === index ? { ...item, [axis]: value } : item,
    );
    onChange({ ...scene, spatial: { ...data, items } });
  };

  /** فیلدهای ظاهرِ متن — هم برای متن‌های صحنه، هم برای کادرِ زیرنویس */
  const styleControls = hasTextStyle ? (
        <div className="sel-insp-style">
          <div className="sel-insp-style-head">
            <span className="field-label">ظاهرِ همین متن</span>
            <button
              type="button"
              className="sel-insp-reset"
              onClick={() => onChange(withPartStyle(scene, styleKey, null))}
              title="اندازه، رنگ و وزن به پیش‌فرضِ همین قسمت برمی‌گردد"
            >
              پیش‌فرض
            </button>
          </div>
          <Slider
            label="اندازه"
            value={Math.round((textStyle.scale ?? 1) * 100)}
            min={60}
            max={180}
            step={5}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) =>
              onChange(withPartStyle(scene, styleKey, { scale: value / 100 }))
            }
          />
          <Field label="رنگِ متن" hint="خالی = رنگِ پیش‌فرضِ همین قسمت">
            <div className="sel-insp-color">
              <input
                className="input"
                type="color"
                value={textStyle.color || scene.accent || '#38e8c8'}
                onChange={(event) =>
                  onChange(withPartStyle(scene, styleKey, { color: event.target.value }))
                }
              />
              <span className="field-hint">
                {textStyle.color ? textStyle.color : 'پیش‌فرض'}
              </span>
            </div>
          </Field>
          <Field label="وزنِ قلم">
            <Select
              value={textStyle.weight ? String(textStyle.weight) : ''}
              onChange={(event) => {
                const value = event.target.value;
                onChange(
                  withPartStyle(scene, styleKey, {
                    weight: value ? Number(value) : undefined,
                  }),
                );
              }}
            >
              <option value="">پیش‌فرض</option>
              {PART_WEIGHTS.map((weight) => (
                <option key={weight} value={weight}>
                  {toFa(weight)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
  ) : null;

  return (
    <div className="sel-insp">
      <div className="sel-insp-head">
        <div>
          <span className="sel-insp-kicker">انتخاب‌شده روی بوم</span>
          <strong className="sel-insp-title">{context.label}</strong>
          <span className="field-hint">{context.detail}</span>
        </div>
        <button type="button" className="sel-insp-all" onClick={onShowAll}>
          همهٔ تنظیماتِ صحنه
        </button>
      </div>

      {onPasteLook ? (
        <LookClipBar
          look={look}
          canCopy
          onCopy={() => onCopyLook?.()}
          onPaste={onPasteLook}
        />
      ) : null}

      <div className="sel-insp-tabs" role="tablist" aria-label="دستهٔ تنظیماتِ انتخاب">
        {groups.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={active === item}
            className={`sel-insp-tab${active === item ? ' is-active' : ''}`}
            onClick={() => setGroup(item)}
          >
            {SELECTION_GROUP_LABELS[item]}
          </button>
        ))}
      </div>

      {active === 'text' ? (
        context.key === 'caption' ? (
          <div className="sel-insp-body">
            <Field
              label="متنِ زیرنویس (نریشنِ همین صحنه)"
              hint="زیرنویس جمله‌به‌جمله از همین متن ساخته می‌شود"
            >
              <TextArea
                rows={4}
                value={scene.narration ?? ''}
                onChange={(event) => patch({ narration: event.target.value })}
              />
            </Field>
            {styleControls}
            <p className="field-hint">
              اندازه/رنگ/وزنِ همین کادر و هایلایتش را از بالا بگیر؛ کلِ تنظیماتِ
              زیرنویسِ پروژه (رنگِ واژه‌ها، ایموجی) در تبِ «همهٔ تنظیماتِ صحنه» است.
            </p>
          </div>
        ) : textTarget && textTarget.fields.length ? (
          <div className="sel-insp-body">
            {textTarget.fields.map((field) => (
              <Field
                key={field.key}
                label={field.label}
                hint={field.key === textTarget.focusKey ? 'همان خطی که روی بوم انتخاب کردی' : undefined}
              >
                {field.multiline ? (
                  <TextArea
                    rows={2}
                    value={field.value}
                    placeholder={field.placeholder}
                    onChange={(event) => onChange(field.apply(scene, event.target.value))}
                  />
                ) : (
                  <TextInput
                    value={field.value}
                    placeholder={field.placeholder}
                    onChange={(event) => onChange(field.apply(scene, event.target.value))}
                  />
                )}
              </Field>
            ))}
            {styleControls}
            <p className="field-hint">
              متن همین‌جا عوض می‌شود؛ حرکت، هایلایت و ترتیبش در تبِ «
              {SELECTION_GROUP_LABELS.fx}» است.
            </p>
          </div>
        ) : (
          <p className="field-hint">این انتخاب متنی برای ویرایش ندارد.</p>
        )
      ) : null}

      {active === 'fx' ? (
        <div className="sel-insp-body">
          {textKey && textKey !== context.key ? (
            <div className="sel-insp-split">
              <button
                type="button"
                className={`sel-insp-chip${fxTarget === context.key ? ' is-active' : ''}`}
                onClick={() => setFxTarget(context.key)}
              >
                کادرِ {fxTargetLabel(context.key)}
              </button>
              <button
                type="button"
                className={`sel-insp-chip${fxTarget === textKey ? ' is-active' : ''}`}
                onClick={() => setFxTarget(textKey)}
                title="هایلایت دقیقاً پشتِ حروفِ همین متن می‌نشیند"
              >
                {fxTargetLabel(textKey)}
              </button>
            </div>
          ) : null}
          {/*
            شلوغیِ پنل (۲٫۱۹٫۰): فقط خلاصه + دو دکمه. فهرستِ لایه‌ها و کیت‌ها با
            «+ انیمیشن» باز می‌شود و همان‌جا هم می‌شود پیش‌نمایشش کرد.
          */}
          <div className="sel-insp-style-head">
            <span className="field-label">انیمیشن‌های {fxTargetLabel(fxTarget)}</span>
            <span className="field-hint">{fxSummary(fxLayers)}</span>
          </div>
          <div className="sel-insp-split">
            <button
              type="button"
              className="sel-insp-chip"
              disabled={!fxLayers.length || !onPreviewFx}
              onClick={() => onPreviewFx?.(fxLayers, fxTarget)}
              title="همهٔ انیمیشن‌های همین مورد، پشتِ سرِ هم، روی بوم"
            >
              ▶ پیش‌نمایشِ همه
            </button>
            <button
              type="button"
              className={`sel-insp-chip${fxOpen ? ' is-active' : ''}`}
              onClick={() => setFxOpen((value) => !value)}
              aria-expanded={fxOpen}
            >
              {fxOpen ? 'بستن' : fxLayers.length ? `+ انیمیشن (${toFa(fxLayers.length)})` : '+ انیمیشن'}
            </button>
          </div>
          {fxOpen ? (
            <FxStackEditor
              key={fxTarget}
              scene={scene}
              onPatch={patch}
              initialTarget={fxTarget}
              stageSelection={[]}
              lockTarget
              onPreview={onPreviewFx}
              onScrub={onScrubFx}
              frames={keyframes[fxTarget] ?? []}
              baselineFrames={keyframeBaseline[fxTarget] ?? []}
              onCaptureFrames={onCaptureFrames}
              chosenSide={chosenFrameSide[fxTarget] ?? null}
              onKeepSide={onKeepFrames}
              lookKits={lookKits}
              onSaveLookKit={onSaveLookKit}
              onApplyLookKit={onApplyLookKit}
              onDeleteLookKit={onDeleteLookKit}
              onImportLookKits={onImportLookKits}
              projectStyles={projectStyles}
              onImportProjectStyles={onImportProjectStyles}
              bpm={bpm}
              onNotify={onNotify}
            />
          ) : (
            <p className="field-hint">
              {fxLayers.length
                ? 'برای دیدن، مرتب‌کردن یا پیش‌نمایشِ تک‌تکِ انیمیشن‌ها، «+ انیمیشن» را بزن.'
                : 'این مورد هنوز انیمیشن ندارد؛ با «+ انیمیشن» از کتابخانه یکی انتخاب کن — قبل از انتخاب هم می‌شود پیش‌نمایشش کرد.'}
            </p>
          )}
        </div>
      ) : null}

      {active === 'image' ? (
        <div className="sel-insp-body">
          {(() => {
            const style = mediaFrameStyle(scene.mediaStyle);
            return (
              <>
                <div className="sel-insp-style-head">
                  <span className="field-label">ظاهرِ قاب‌های تصویر</span>
                  <button
                    type="button"
                    className="sel-insp-reset"
                    onClick={() => onChange(withMediaStyle(scene, null))}
                    title="گردی، محو و تیرگی به پیش‌فرضِ خودشان برمی‌گردند"
                  >
                    پیش‌فرض
                  </button>
                </div>
                <Slider
                  label="گردیِ گوشه"
                  value={style.radius}
                  min={MEDIA_STYLE_LIMITS.radius.min}
                  max={MEDIA_STYLE_LIMITS.radius.max}
                  step={MEDIA_STYLE_LIMITS.radius.step}
                  format={(value) =>
                    Math.round(value) === 0 ? 'تیز' : `${toFa(Math.round(value))} پیکسل`
                  }
                  onChange={(value) => onChange(withMediaStyle(scene, { radius: value }))}
                />
                <Slider
                  label="محو"
                  value={style.blur}
                  min={MEDIA_STYLE_LIMITS.blur.min}
                  max={MEDIA_STYLE_LIMITS.blur.max}
                  step={MEDIA_STYLE_LIMITS.blur.step}
                  format={(value) => `${toFa(value.toFixed(1)).replace('.', '٫')} پیکسل`}
                  onChange={(value) => onChange(withMediaStyle(scene, { blur: value }))}
                />
                <Slider
                  label="تیرگیِ روی تصویر"
                  value={Math.round(style.dim * 100)}
                  min={Math.round(MEDIA_STYLE_LIMITS.dim.min * 100)}
                  max={Math.round(MEDIA_STYLE_LIMITS.dim.max * 100)}
                  step={Math.round(MEDIA_STYLE_LIMITS.dim.step * 100)}
                  format={(value) => `${toFa(Math.round(value))}٪`}
                  onChange={(value) => onChange(withMediaStyle(scene, { dim: value / 100 }))}
                />
                <p className="field-hint">
                  این سه عدد روی همهٔ قاب‌های همین صحنه می‌نشیند (گالری، تصویرِ شاخص و
                  رسانهٔ شبکهٔ اجتماعی). افکتِ ورود/خروجش در تبِ «
                  {SELECTION_GROUP_LABELS.fx}» است.
                </p>
              </>
            );
          })()}
        </div>
      ) : null}

      {active === 'layout' ? (
        <div className="sel-insp-body">
          {overlayIndex >= 0 && overlay ? (
            <>
              <Slider
                label="جای افقی"
                value={Math.round((overlay.x ?? 0.5) * 100)}
                min={0}
                max={100}
                step={1}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onChange(withOverlayPatch(scene, overlayIndex, { x: value / 100 }))}
              />
              <Slider
                label="جای عمودی"
                value={Math.round((overlay.y ?? 0.46) * 100)}
                min={0}
                max={100}
                step={1}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onChange(withOverlayPatch(scene, overlayIndex, { y: value / 100 }))}
              />
              <Slider
                label="بزرگیِ المان"
                value={Math.round((overlay.scale ?? 1) * 100)}
                min={40}
                max={240}
                step={5}
                format={(value) => `${toFa((value / 100).toFixed(2)).replace('.', '٫')}×`}
                onChange={(value) => onChange(withOverlayPatch(scene, overlayIndex, { scale: value / 100 }))}
              />
            </>
          ) : index !== null && spatialItem ? (
            <>
              <Slider
                label="جابه‌جایی افقی (x)"
                value={Math.round((spatialItem.x ?? 0) * 100)}
                min={-100}
                max={100}
                step={2}
                format={(value) => value === 0 ? 'وسط' : `${toFa(Math.abs(value))}٪ ${value > 0 ? 'راست' : 'چپ'}`}
                onChange={(value) => patchSpatialItem('x', value / 100)}
              />
              <Slider
                label="جابه‌جایی عمودی (y)"
                value={Math.round((spatialItem.y ?? 0) * 100)}
                min={-100}
                max={100}
                step={2}
                format={(value) => value === 0 ? 'وسط' : `${toFa(Math.abs(value))}٪ ${value > 0 ? 'پایین' : 'بالا'}`}
                onChange={(value) => patchSpatialItem('y', value / 100)}
              />
              <Slider
                label="عمق (z)"
                value={Math.round((spatialItem.z ?? 0) * 100)}
                min={-100}
                max={100}
                step={2}
                format={(value) => value === 0 ? 'هم‌سطح' : `${toFa(Math.abs(value))}٪ ${value > 0 ? 'جلو' : 'عقب'}`}
                onChange={(value) => patchSpatialItem('z', value / 100)}
              />
              <button
                type="button"
                className="sel-insp-reset"
                onClick={() => {
                  if (scene.kind !== 'spatial' || index === null) return;
                  const data = normalizeSpatial(scene.spatial);
                  const items = data.items.map((item, cursor) =>
                    cursor === index ? { ...item, x: 0, y: 0, z: 0 } : item,
                  );
                  onChange({ ...scene, spatial: { ...data, items } });
                }}
              >
                برگرداندن به چیدمان خودکار
              </button>
            </>
          ) : index !== null && freeItemLayout ? (
            <>
              <Slider
                label="جابه‌جایی افقی"
                value={Math.round(layerOffset(scene, index).x)}
                min={-ITEM_OFFSET_LIMITS.x}
                max={ITEM_OFFSET_LIMITS.x}
                step={2}
                format={(value) => `${toFa(Math.round(value))} پیکسل`}
                onChange={(value) => patch({ itemOffset: offsetOf(scene, index, value, 'x') })}
              />
              <Slider
                label="جابه‌جایی عمودی"
                value={Math.round(layerOffset(scene, index).y)}
                min={ITEM_OFFSET_LIMITS.y.min}
                max={ITEM_OFFSET_LIMITS.y.max}
                step={2}
                format={(value) => `${toFa(Math.round(value))} پیکسل`}
                onChange={(value) => patch({ itemOffset: offsetOf(scene, index, value, 'y') })}
              />
              <Slider
                label="بزرگیِ کارت"
                value={Math.round(itemScaleOf(scene, index) * 100)}
                min={60}
                max={180}
                step={2}
                format={(value) => `${toFa(Math.round(value))}٪`}
                onChange={(value) => onChange(withItemScale(scene, index, value / 100))}
              />
              <button
                type="button"
                className="sel-insp-reset"
                onClick={() =>
                  onChange(
                    withLayerOffset(
                      scene,
                      { id: `item-${index}`, kind: 'item', index, label: '', start: 0, editable: true },
                      null,
                    ),
                  )
                }
              >
                برگرداندن به جای خودکار
              </button>
            </>
          ) : index !== null ? (
            <p className="field-hint">
              جابه‌جایی مستقل این آیتم ثابت است. برای جابه‌جایی کل محتوا از «همهٔ تنظیماتِ صحنه»
              → چیدمانِ صحنه → بدنه استفاده کن؛ ردیف‌های داخل نمودار، جدول یا گالری آزادانه جدا نمی‌شوند.
            </p>
          ) : (
            <p className="field-hint">
              جای سرصفحه از «همهٔ تنظیماتِ صحنه» → چیدمانِ صحنه تنظیم می‌شود. برای کارت‌ها و
              المان‌ها همین تب جابه‌جایی و بزرگی را می‌دهد.
            </p>
          )}
        </div>
      ) : null}

      <p className="field-hint sel-insp-foot">
        هر چیزِ دیگری روی بوم را کلیک کنی، همین کارت برای همان باز می‌شود.
      </p>
    </div>
  );
}

/** جابه‌جاییِ یک محور را روی همان آیتم می‌نویسد و محورِ دیگر را نگه می‌دارد */
function offsetOf(scene: Scene, index: number, value: number, axis: 'x' | 'y'): Scene['itemOffset'] {
  const current = layerOffset(scene, index);
  const next = axis === 'x' ? { x: value, y: current.y } : { x: current.x, y: value };
  const layer = { id: `item-${index}`, kind: 'item' as const, index, label: '', start: 0, editable: true };
  return withLayerOffset(scene, layer, next).itemOffset;
}
