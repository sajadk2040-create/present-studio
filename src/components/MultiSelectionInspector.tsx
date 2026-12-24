/**
 * «تنظیماتِ انتخابِ چندگانه» (۲٫۱۷٫۰).
 *
 * خواستهٔ کاربر: «Shift+کلیک روی چند کارت و اعمالِ یک افکت/استایل روی همه».
 * روی بوم و در فهرستِ لایه‌ها Shift+کلیک از قبل چند انتخاب می‌سازد؛ این‌جا
 * همان انتخاب‌ها به یک پنل تبدیل می‌شوند:
 *
 *   چند کلید (`item:0`، `item:2`، `heading`) → یک بار اسلایدر → همه با هم
 *
 * فقط دسته‌هایی می‌آید که برای همهٔ موردها معنا دارند (اشتراکِ گروه‌ها)، تا
 * هیچ اسلایدری بی‌اثر نماند. متنِ هر کارت این‌جا عوض نمی‌شود (چون چند متن است)؛
 * فقط ظاهر و افکت که روی همه می‌نشیند.
 */
import { useState } from 'react';
import { Field, Select, Slider } from './primitives';
import {
  SELECTION_GROUP_LABELS,
  type SelectionContext,
  type SelectionGroup,
} from '../lib/selectionContext';
import { PART_WEIGHTS, isStyleablePart, partStyleOf, withPartStyleMany } from '../lib/partStyle';
import { MEDIA_STYLE_LIMITS, mediaFrameStyle, withMediaStyle } from '../lib/mediaStyle';
import {
  BUILTIN_FX_KITS,
  applyKitToTargets,
  clearFxTargets,
  type FxKitApply,
} from '../lib/fxKits';
import { fxLayersFor } from '../lib/fxStack';
import { toFa } from '../lib/timeline';
import { LookClipBar } from './LookClipBar';
import type { LookPasteMode, LookSnapshot } from '../lib/lookClip';
import type { Scene } from '../types';

export function MultiSelectionInspector({
  scene,
  context,
  onChange,
  onShowAll,
  look = null,
  onCopyLook,
  onPasteLook,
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
}) {
  const keys = context.keys ?? [];
  const groups = context.groups;
  const [group, setGroup] = useState<SelectionGroup>(groups[0]);
  const [mode, setMode] = useState<FxKitApply>('append');
  const active = groups.includes(group) ? group : groups[0];
  const styleKeys = (context.styleKeys ?? keys).filter((key) => isStyleablePart(key));
  const hasMedia = keys.includes('media');

  /** مقدارِ مشترکِ یک فیلد بین همهٔ کلیدها؛ اگر یکی نبود، پیش‌فرض */
  const sharedScale = (() => {
    const values = styleKeys.map((key) => partStyleOf(scene.partStyle, key).scale ?? 1);
    return values.length && values.every((value) => Math.abs(value - values[0]) < 0.001)
      ? values[0]
      : 1;
  })();
  const sharedWeight = (() => {
    const values = styleKeys.map((key) => partStyleOf(scene.partStyle, key).weight ?? 0);
    return values.length && values.every((value) => value === values[0]) ? values[0] : 0;
  })();
  const sharedColor = (() => {
    const values = styleKeys.map((key) => partStyleOf(scene.partStyle, key).color ?? '');
    return values.length && values.every((value) => value === values[0]) ? values[0] : '';
  })();
  const frame = mediaFrameStyle(scene.mediaStyle);
  const totalFx = keys.reduce((sum, key) => sum + fxLayersFor(scene, key).length, 0);

  return (
    <div className="sel-insp">
      <div className="sel-insp-head">
        <div>
          <span className="sel-insp-kicker">چند مورد با هم</span>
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
          canCopy={false}
          onCopy={() => onCopyLook?.()}
          onPaste={onPasteLook}
        />
      ) : null}

      <div className="sel-insp-split" aria-label="موردهای انتخاب‌شده">
        {(context.labels ?? []).map((label, index) => (
          <span key={`${label}-${index}`} className="sel-insp-chip is-active">
            {label}
          </span>
        ))}
      </div>

      <div className="sel-insp-tabs" role="tablist" aria-label="دستهٔ تنظیماتِ انتخابِ چندگانه">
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
        <div className="sel-insp-body">
          <div className="sel-insp-style-head">
            <span className="field-label">
              ظاهرِ {toFa(styleKeys.length)} متن، با هم
            </span>
            <button
              type="button"
              className="sel-insp-reset"
              onClick={() => onChange(withPartStyleMany(scene, styleKeys, null))}
              title="اندازه، رنگ و وزنِ همهٔ این متن‌ها به پیش‌فرض برمی‌گردد"
            >
              پیش‌فرض
            </button>
          </div>
          <Slider
            label="اندازه"
            value={Math.round(sharedScale * 100)}
            min={60}
            max={180}
            step={5}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) =>
              onChange(withPartStyleMany(scene, styleKeys, { scale: value / 100 }))
            }
          />
          <Field label="رنگِ متن" hint="خالی = رنگِ پیش‌فرضِ هر قسمت">
            <div className="sel-insp-color">
              <input
                className="input"
                type="color"
                value={sharedColor || scene.accent || '#38e8c8'}
                onChange={(event) =>
                  onChange(
                    withPartStyleMany(scene, styleKeys, { color: event.target.value }),
                  )
                }
              />
              <span className="field-hint">{sharedColor || 'پیش‌فرض'}</span>
            </div>
          </Field>
          <Field label="وزنِ قلم">
            <Select
              value={sharedWeight ? String(sharedWeight) : ''}
              onChange={(event) => {
                const value = event.target.value;
                onChange(
                  withPartStyleMany(scene, styleKeys, {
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
          <p className="field-hint">
            متنِ هر مورد جدا ویرایش می‌شود (روی همان مورد تکی کلیک کن)؛ این‌جا ظاهرِ
            مشترکشان را می‌گیری.
          </p>
        </div>
      ) : null}

      {active === 'image' && hasMedia ? (
        <div className="sel-insp-body">
          <Slider
            label="گردیِ گوشه"
            value={frame.radius}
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
            value={frame.blur}
            min={MEDIA_STYLE_LIMITS.blur.min}
            max={MEDIA_STYLE_LIMITS.blur.max}
            step={MEDIA_STYLE_LIMITS.blur.step}
            format={(value) => `${toFa(value.toFixed(1)).replace('.', '٫')} پیکسل`}
            onChange={(value) => onChange(withMediaStyle(scene, { blur: value }))}
          />
          <Slider
            label="تیرگیِ روی تصویر"
            value={Math.round(frame.dim * 100)}
            min={Math.round(MEDIA_STYLE_LIMITS.dim.min * 100)}
            max={Math.round(MEDIA_STYLE_LIMITS.dim.max * 100)}
            step={Math.round(MEDIA_STYLE_LIMITS.dim.step * 100)}
            format={(value) => `${toFa(Math.round(value))}٪`}
            onChange={(value) => onChange(withMediaStyle(scene, { dim: value / 100 }))}
          />
          <p className="field-hint">
            تصویر تنظیمِ جدا ندارد؛ همین سه عدد روی همهٔ قاب‌های همین صحنه می‌نشیند.
          </p>
        </div>
      ) : null}

      {active === 'fx' ? (
        <div className="sel-insp-body">
          <div className="sel-insp-style-head">
            <span className="field-label">
              روی {toFa(keys.length)} قسمت با هم
            </span>
            <button
              type="button"
              className="sel-insp-reset"
              onClick={() => onChange(clearFxTargets(scene, keys))}
              title="همهٔ افکت‌های این موردها پاک می‌شود"
            >
              پاک‌کردنِ افکت‌ها
            </button>
          </div>
          <Field label="چطور بنشیند">
            <Select value={mode} onChange={(event) => setMode(event.target.value as FxKitApply)}>
              <option value="append">افزودن به افکت‌های فعلی</option>
              <option value="replace">جایگزینیِ افکت‌های فعلی</option>
            </Select>
          </Field>
          <div className="sel-insp-split">
            {BUILTIN_FX_KITS.map((kit) => (
              <button
                key={kit.id}
                type="button"
                className="sel-insp-chip"
                title={kit.note || `${toFa(kit.layers.length)} لایهٔ افکت`}
                onClick={() => onChange(applyKitToTargets(scene, keys, kit, mode))}
              >
                {kit.name}
              </button>
            ))}
          </div>
          <p className="field-hint">
            {totalFx
              ? `الان ${toFa(totalFx)} افکت روی این موردها نشسته است.`
              : 'هنوز افکتی روی این موردها نیست؛ یکی را انتخاب کن.'}
          </p>
        </div>
      ) : null}

      {active === 'layout' ? (
        <p className="field-hint">
          جابه‌جایی و اندازه با کشیدن روی بوم انجام می‌شود؛ برای دقیق‌کردن، یک مورد را
          تنها انتخاب کن.
        </p>
      ) : null}
    </div>
  );
}
