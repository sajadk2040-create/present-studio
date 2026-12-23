/**
 * ویرایشگرِ «پشتهٔ افکت» (۲٫۸٫۰).
 *
 * خواستهٔ کاربر: «برای هر قسمت بتونیم به هر تعداد [افکت] اضافه کنیم و ترتیبِ
 * نمایش را تعیین کنیم؛ فقط به کارت‌ها محدود نباشند».
 *
 * هر «قسمت» (کلِ صحنه، یا هر کارت/ردیف/ستون/ویجت) یک پشتهٔ افکت دارد: هر
 * تعداد لایه، هر کدام با نوع، زمان و شدتِ خودش، و با فلش‌ها ترتیبشان عوض
 * می‌شود. افزودن/حذف/جابه‌جایی همان لحظه روی بوم اثر می‌گذارد، چون رندرر از
 * همین `scene.fx` می‌خواند.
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
  moveFxLayer,
  newFxId,
  removeFxLayer,
  updateFxLayer,
  withFxLayer,
} from '../lib/fxStack';
import { KIT_DIRS, KIT_DIR_LABELS } from '../lib/animKit';
import { OVERLAY_LABEL } from '../lib/overlays';
import { toFa } from '../lib/timeline';
import type { FxKind, Scene } from '../types';

/** پشته‌های آماده — یک کلیک، چند لایهٔ هم‌زمان */
const FX_PRESETS: Array<{ id: string; label: string; note: string; layers: Array<Partial<typeof DEFAULT_FX_LAYER> & { kind: FxKind }> }> = [
  {
    id: 'soft-in',
    label: 'ورودِ ملایم',
    note: 'محو + زومِ کوچک از پایین',
    layers: [
      { kind: 'fade', mode: 'in', start: 0, duration: 0.6, amount: 0.9, dir: 'down' },
      { kind: 'zoom', mode: 'in', start: 0, duration: 0.8, amount: 0.4 },
      { kind: 'slide', mode: 'in', start: 0, duration: 0.7, amount: 0.25, dir: 'down' },
    ],
  },
  {
    id: 'cinematic-out',
    label: 'خروجِ سینمایی',
    note: 'بلور + محو + زومِ آرام در پایان',
    layers: [
      { kind: 'blur', mode: 'out', start: 1.6, duration: 1, amount: 0.7 },
      { kind: 'fade', mode: 'out', start: 1.8, duration: 0.9, amount: 0.8 },
      { kind: 'zoom', mode: 'out', start: 1.6, duration: 1.2, amount: 0.3 },
    ],
  },
  {
    id: 'kenburns',
    label: 'زومِ آرام (کن‌برنز)',
    note: 'در کلِ مدت، بی‌صدا بزرگ می‌شود',
    layers: [{ kind: 'kenburns', mode: 'in', start: 0, duration: 4, amount: 0.8 }],
  },
  {
    id: 'highlight',
    label: 'هایلایتِ ماژیکی',
    note: 'نوارِ رنگی پشتِ عنوان، با جهت و رنگ',
    layers: [{ kind: 'highlight', mode: 'in', start: 0.25, duration: 0.7, amount: 0.8, dir: 'end', radius: 12 }],
  },
  {
    id: 'punch',
    label: 'کوبش + بازشدن',
    note: 'کارتی باز می‌شود و پاپ می‌کند',
    layers: [
      { kind: 'unfold', mode: 'in', start: 0, duration: 0.5, amount: 1 },
      { kind: 'pop', mode: 'in', start: 0.1, duration: 0.5, amount: 0.8 },
    ],
  },
];

export function FxStackEditor({
  scene,
  onPatch,
}: {
  scene: Scene;
  onPatch: (patch: Partial<Scene>) => void;
}) {
  const items = useMemo(
    () => sceneLayers(scene).filter((layer) => layer.kind === 'item'),
    [scene],
  );
  const [target, setTarget] = useState('scene');
  const [open, setOpen] = useState<string | null>(null);
  const layers = fxLayersFor(scene, target);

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

  const addPreset = (presetLayers: Array<Partial<typeof DEFAULT_FX_LAYER> & { kind: FxKind }>) => {
    let next = scene;
    presetLayers.forEach((partial) => {
      const layer = { ...DEFAULT_FX_LAYER, ...partial, id: newFxId(), order: fxLayersFor(next, target).length };
      next = { ...next, fx: withFxLayer(next, target, layer).fx };
    });
    onPatch({ fx: next.fx });
  };

  return (
    <div className="motion-kit">
      <div className="card-look-head">
        <span className="field-label">پشتهٔ افکت</span>
        <span className="field-hint">{fxSummary(layers)}</span>
      </div>

      <Field label="روی کدام قسمت؟" hint="کلِ صحنه، هر آیتم، یا هر المانِ رویدادی (کالاوت، حلقه، چت…)">
        <Select value={target} onChange={(event) => setTarget(event.target.value)}>
          <option value="scene">کلِ صحنه</option>
          {items.map((item, index) => (
            <option key={item.id} value={`item:${index}`}>
              {item.label}
              {fxLayersFor(scene, `item:${index}`).length ? ' • افکت دارد' : ''}
            </option>
          ))}
          {(scene.overlays ?? []).map((overlay) => (
            <option key={overlay.id} value={`overlay:${overlay.id}`}>
              المان: {overlay.title || OVERLAY_LABEL[overlay.kind]}
              {fxLayersFor(scene, `overlay:${overlay.id}`).length ? ' • افکت دارد' : ''}
            </option>
          ))}
        </Select>
      </Field>

      <div className="motion-kit-presets">
        {FX_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="motion-kit-preset"
            title={preset.note}
            onClick={() => addPreset(preset.layers)}
          >
            + {preset.label}
          </button>
        ))}
        <button type="button" className="motion-kit-preset is-add" onClick={() => addLayer()}>
          + افکتِ خالی
        </button>
      </div>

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
                      <Slider
                        label="گردیِ نوار"
                        value={Math.round(layer.radius ?? 12)}
                        min={6}
                        max={30}
                        step={1}
                        format={(value) => `${toFa(Math.round(value))} پیکسل`}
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
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="field-hint">
          هنوز افکتی روی این قسمت نیست. یکی از قالب‌های بالا را بزن یا «افکتِ خالی» را
          اضافه کن؛ هر تعداد افکت می‌توانی روی هم بگذاری.
        </p>
      )}
    </div>
  );
}
