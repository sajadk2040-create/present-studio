import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Scene } from '../types';
import {
  clearLayerOffsets,
  clearLayerTiming,
  hasCustomOffset,
  customStart,
  hasCustomTiming,
  isItemLocked,
  withItemLock,
  ITEM_TIMING_MAX,
  layerOffset,
  MOVABLE_ITEM_KINDS,
  sceneItemStart,
  sceneLayers,
  withLayerOffset,
  withLayerStart,
  type SceneLayer,
} from '../lib/layers';
import type { LayoutPreset, Project } from '../types';
import { LayoutPresetGallery } from './LayoutPresetGallery';
import { normalizeSpatial, SPATIAL_ITEM_MOVE } from '../lib/spatial';
import { toFa } from '../lib/timeline';
import { RefreshIcon } from './icons';

interface SceneLayersProps {
  scene: Scene;
  /** کل پروژه؛ فقط برای پیش‌نمایش بندانگشتی الگوها */
  project?: Project;
  /** زمان شروع صحنه روی خط زمان کل پروژه */
  sceneStart: number;
  duration: number;
  /** زمان پخش کل پروژه */
  time: number;
  /** لایه‌های انتخاب‌شده (آخری، لایه‌ی فعال ویرایشگر است) */
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  onSeek: (time: number) => void;
  /** ضرب پروژه؛ زمان‌بندی قاب‌های گالری از آن می‌آید */
  bpm?: number;
  /** هم‌ترازکردن آیتم‌های انتخاب‌شده */
  onAlign?: (mode: 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY') => void;
  /** فاصله‌ی برابر بین آیتم‌های انتخاب‌شده */
  onDistribute?: (axis: 'x' | 'y') => void;
  /** الگوهای چیدمانِ همین نوع صحنه (۱٫۹۹٫۶) */
  presets?: LayoutPreset[];
  /** ذخیره‌ی چیدمان فعلی با نام؛ شناسه‌ی الگوی ذخیره‌شده را برمی‌گرداند */
  onSavePreset?: (name: string, lock: boolean, applyAll: boolean) => string | null;
  /** اعمال الگو؛ `lock` یعنی موقعیت آیتم‌ها هم بعد از اعمال قفل شود */
  onApplyPreset?: (id: string, lock?: boolean) => void;
  /** همان الگو روی همه‌ی صحنه‌های هم‌نوع پروژه (۱٫۹۹٫۷) */
  onApplyPresetToAll?: (id: string, lock?: boolean) => void;
  onDeletePreset?: (id: string) => void;
  /** تغییر نام الگو با دوبار کلیک روی نام (۱٫۹۹٫۹) */
  onRenamePreset?: (id: string, name: string) => void;
  /** جابه‌جایی الگو در فهرست دلخواه */
  onMovePreset?: (id: string, direction: 'up' | 'down') => void;
  /** پیش‌نمایش زنده روی بوم با هاور روی کارت گالری */
  onPreviewPreset?: (id: string | null) => void;
  /** برداشتن چیدمان آماده به فهرست الگوهای کاربر (۱٫۹۹٫۱۱) */
  onAdoptPreset?: (id: string, lock?: boolean) => void;
  /** بازگشت همه‌ی صحنه‌های هم‌نوع به چیدمان خودکار */
  onResetSameKind?: () => void;
  /** برون‌بری/درون‌بری الگوها به فایل (۱٫۹۹٫۱۲) */
  onExportPresets?: () => void;
  onImportPresets?: () => void;
  /** پاک‌کردن همه‌ی الگوهای این نوع صحنه (۱٫۹۹٫۱۳) */
  onClearPresets?: () => void;
  /** الگوی پیش‌فرض این نوع صحنه و تعیینش (۱٫۹۹٫۱۴) */
  defaultPresetId?: string | null;
  onSetDefaultPreset?: (id: string) => void;
  /** نام الگویی که همین حالا روی بوم پیش‌نمایش می‌شود */
  previewPresetName?: string | null;
}

/**
 * تایم‌لاین لایه‌های صحنه (از ۱٫۹۹٫۰).
 *
 * هر صحنه مثل یک اسلاید است: عنوان، رسانه و هر آیتمی که روی آن می‌نشیند یک
 * ردیف جدا دارد. ردیف آیتم‌ها را می‌شود مستقیم کشید تا زمان ورودش عوض شود و
 * با انتخاب هر ردیف، تنظیم‌های همان آیتم همین‌جا باز می‌شود — بدون رفتن به
 * پنل تنظیمات.
 */
export function SceneLayers({
  scene,
  project,
  sceneStart,
  duration,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
  onSeek,
  bpm,
  onAlign,
  onDistribute,
  presets,
  onSavePreset,
  onApplyPreset,
  onApplyPresetToAll,
  onDeletePreset,
  onRenamePreset,
  onMovePreset,
  onPreviewPreset,
  onAdoptPreset,
  onResetSameKind,
  onExportPresets,
  onImportPresets,
  onClearPresets,
  defaultPresetId,
  onSetDefaultPreset,
  previewPresetName,
}: SceneLayersProps) {
  const layers = useMemo(() => sceneLayers(scene, { bpm }), [scene, bpm]);
  const [open, setOpen] = useState(true);
  const [presetId, setPresetId] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetLock, setPresetLock] = useState(false);
  const [presetAll, setPresetAll] = useState(false);
  /** قفل موقعیت آیتم‌ها بعد از اعمال (۱٫۹۹٫۱۰) */
  const [lockAfterApply, setLockAfterApply] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const trackRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const drag = useRef<{
    id: string;
    start: number;
    x: number;
    width: number;
    moved: boolean;
  } | null>(null);

  const activeId = selectedLayers[selectedLayers.length - 1] ?? null;
  const selected = layers.find((layer) => layer.id === activeId) ?? null;
  const selectedSet = useMemo(() => new Set(selectedLayers), [selectedLayers]);
  const pickedItems = layers.filter((layer) => layer.kind === 'item' && selectedSet.has(layer.id));
  const local = Math.max(0, Math.min(duration, time - sceneStart));
  const safeDur = Math.max(0.4, duration);

  useEffect(() => {
    if (!selectedLayers.length) return;
    const alive = selectedLayers.filter((id) => layers.some((layer) => layer.id === id));
    if (alive.length !== selectedLayers.length) onSelectLayers(alive);
  }, [layers, selectedLayers, onSelectLayers]);

  // اگر الگوی انتخاب‌شده از فهرست حذف شد یا نوع صحنه عوض شد، انتخاب پاک شود
  const pickedPreset = presets?.find((entry) => entry.id === presetId) ?? null;
  useEffect(() => {
    if (presetId && !presets?.some((entry) => entry.id === presetId)) setPresetId('');
  }, [presetId, presets]);

  const beginDrag = useCallback(
    (event: React.PointerEvent<HTMLElement>, layer: SceneLayer) => {
      if (!layer.editable) return;
      const track = trackRefs.current[layer.id];
      if (!track) return;
      event.preventDefault();
      event.stopPropagation();
      const width = track.getBoundingClientRect().width || 1;
      drag.current = { id: layer.id, start: layer.start, x: event.clientX, width, moved: false };
      if (!selectedSet.has(layer.id)) onSelectLayers([layer.id]);
      try {
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture در همه‌ی مرورگرها لازم نیست */
      }
    },
    [],
  );

  const moveDrag = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const state = drag.current;
      if (!state) return;
      const layer = layers.find((entry) => entry.id === state.id);
      if (!layer) return;
      // در چیدمان راست‌به‌چپ، کشیدن به چپ یعنی دیرتر
      const delta = ((state.x - event.clientX) / state.width) * safeDur;
      if (Math.abs(event.clientX - state.x) > 2) state.moved = true;
      const next = Math.round(Math.min(ITEM_TIMING_MAX, Math.max(0, state.start + delta)) * 10) / 10;
      const patch = withLayerStart(scene, layer, next);
      if (patch !== scene) onChange(patch);
    },
    [layers, onChange, safeDur, scene],
  );

  const endDrag = useCallback(() => {
    drag.current = null;
  }, []);

  return (
    <section className={`scene-layers${open ? ' is-open' : ''}`} aria-label="لایه‌های صحنه">
      <header className="scene-layers-head">
        <button
          type="button"
          className="scene-layers-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          <span className={`scene-layers-caret${open ? ' is-open' : ''}`} aria-hidden="true">
            ▾
          </span>
          <span className="scene-layers-title">لایه‌های این صحنه</span>
          <span className="scene-layers-count">{toFa(layers.length)} لایه</span>
        </button>
        <div className="scene-layers-actions">
          {pickedItems.length > 1 ? (
            <>
              <span className="scene-layers-count">{toFa(pickedItems.length)} لایه انتخاب شده</span>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  let next = scene;
                  pickedItems.forEach((layer) => {
                    next = withLayerOffset(next, layer, null);
                  });
                  onChange(next);
                }}
                title="جای دستی آیتم‌های انتخاب‌شده پاک می‌شود"
              >
                <RefreshIcon size={12} /> جای خودکار انتخاب‌شده‌ها
              </button>
              {onAlign
                ? ([
                    ['right', 'راست'],
                    ['centerX', 'وسط افقی'],
                    ['left', 'چپ'],
                    ['top', 'بالا'],
                    ['centerY', 'وسط عمودی'],
                    ['bottom', 'پایین'],
                  ] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className="chip-btn"
                      onClick={() => onAlign(mode)}
                      title={`همه‌ی آیتم‌های انتخاب‌شده هم‌تراز «${label}» می‌شوند`}
                    >
                      {label}
                    </button>
                  ))
                : null}
              {onDistribute && pickedItems.length > 2
                ? ([
                    ['x', 'فاصله‌ی افقی'],
                    ['y', 'فاصله‌ی عمودی'],
                  ] as const).map(([axis, label]) => (
                    <button
                      key={axis}
                      type="button"
                      className="chip-btn"
                      onClick={() => onDistribute(axis)}
                      title="دو سر ثابت می‌مانند و فاصله‌ی بین کارت‌ها یکسان می‌شود"
                    >
                      {label}
                    </button>
                  ))
                : null}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  const allLocked = pickedItems.every((layer) => isItemLocked(scene, layer.index));
                  let next = scene;
                  pickedItems.forEach((layer) => {
                    next = withItemLock(next, layer.index, !allLocked);
                  });
                  onChange(next);
                }}
              >
                {pickedItems.every((layer) => isItemLocked(scene, layer.index))
                  ? 'بازکردن قفل'
                  : 'قفل‌کردن'}
              </button>
            </>
          ) : null}
          {onSavePreset ? (
            <div className="scene-presets">
              {presets && presets.length ? (
                <select
                  className="scene-presets-pick"
                  value={presetId}
                  onChange={(event) => setPresetId(event.target.value)}
                  title="الگوهای چیدمانِ همین نوع صحنه"
                  aria-label="الگوی چیدمان"
                >
                  <option value="">الگوی چیدمان…</option>
                  {presets.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {pickedPreset && onApplyPreset ? (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onApplyPreset(pickedPreset.id, lockAfterApply)}
                  title="این چیدمان روی صحنه‌ی فعلی اعمال می‌شود"
                >
                  <RefreshIcon size={12} /> اعمال
                </button>
              ) : null}
              {pickedPreset && onApplyPresetToAll ? (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onApplyPresetToAll(pickedPreset.id, lockAfterApply)}
                  title="این چیدمان روی همه‌ی صحنه‌های هم‌نوع این ارائه اعمال می‌شود"
                >
                  روی همه‌ی هم‌نوع‌ها
                </button>
              ) : null}
              {pickedPreset && onDeletePreset && !pickedPreset.builtin ? (
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => onDeletePreset(pickedPreset.id)}
                  title="این الگو از فهرست حذف می‌شود"
                >
                  حذف الگو
                </button>
              ) : null}
              <button
                type="button"
                className="link-btn"
                onClick={() => setSaveOpen((value) => !value)}
                title="چیدمان دستی این صحنه با یک نام ذخیره می‌شود تا روی صحنه‌ی هم‌نوع اعمال شود"
              >
                {saveOpen ? 'بستن' : 'ذخیره‌ی چیدمان'}
              </button>
              {presets && presets.length ? (
                <>
                  <button
                    type="button"
                    className={`link-btn${galleryOpen ? ' is-on' : ''}`}
                    onClick={() => setGalleryOpen((value) => !value)}
                    aria-expanded={galleryOpen}
                    title="همه‌ی الگوها با پیش‌نمایش چیدمان"
                  >
                    گالری الگوها
                  </button>
                  <label className="scene-presets-lock">
                    <input
                      type="checkbox"
                      checked={lockAfterApply}
                      onChange={(event) => setLockAfterApply(event.target.checked)}
                    />
                    <span>قفل بعد از اعمال</span>
                  </label>
                </>
              ) : null}
            </div>
          ) : null}
          {hasCustomOffset(scene) ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => onChange(clearLayerOffsets(scene))}
              title="همه‌ی آیتم‌های جابه‌جاشده‌ی این صحنه به جای خودکار برمی‌گردند"
            >
              <RefreshIcon size={12} /> جای خودکار همه
            </button>
          ) : null}
          {hasCustomTiming(scene) ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                onChange(clearLayerTiming(scene));
                onSelectLayers([]);
              }}
              title="همه‌ی زمان‌های دستی این صحنه پاک می‌شود و چیدمان خودکار برمی‌گردد"
            >
              <RefreshIcon size={12} /> زمان خودکار همه
            </button>
          ) : (
            <span className="scene-layers-hint">روی نوار هر آیتم بکش تا زمان ورودش عوض شود</span>
          )}
        </div>
        {previewPresetName ? (
          <span className="scene-presets-preview">
            پیش‌نمایش روی بوم: «{previewPresetName}» — برای ماندن، «اعمال» را بزن
          </span>
        ) : null}
        {saveOpen && onSavePreset ? (
          <div className="scene-presets-form">
            <input
              value={presetName}
              placeholder={hasCustomOffset(scene) ? 'نام الگو (خالی = شماره‌ی خودکار)' : 'اول یک آیتم را روی بوم جابه‌جا کن'}
              onChange={(event) => setPresetName(event.target.value)}
              disabled={!hasCustomOffset(scene)}
              aria-label="نام الگوی چیدمان"
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                const id = onSavePreset(presetName, presetLock, presetAll);
                if (id) {
                  setPresetId(id);
                  setPresetName('');
                  setSaveOpen(false);
                }
              }}
            />
            <label className="scene-presets-lock">
              <input
                type="checkbox"
                checked={presetLock}
                onChange={(event) => setPresetLock(event.target.checked)}
              />
              <span>قفل موقعیت آیتم‌ها</span>
            </label>
            <label className="scene-presets-lock">
              <input
                type="checkbox"
                checked={presetAll}
                onChange={(event) => setPresetAll(event.target.checked)}
              />
              <span>روی همه‌ی هم‌نوع‌ها هم اعمال شود</span>
            </label>
            <button
              type="button"
              className="chip-btn"
              disabled={!hasCustomOffset(scene)}
              onClick={() => {
                const id = onSavePreset(presetName, presetLock, presetAll);
                if (id) {
                  setPresetId(id);
                  setPresetName('');
                  setSaveOpen(false);
                }
              }}
            >
              ذخیره
            </button>
            <span className="scene-layers-hint">
              این الگو فقط در صحنه‌های همین نوع در فهرست می‌آید.
            </span>
          </div>
        ) : null}
      </header>

      {open ? (
        <div
          className="scene-layers-body"
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {galleryOpen && project && presets && presets.length ? (
            <div className="scene-layers-gallery">
              <LayoutPresetGallery
                scene={scene}
                project={project}
                presets={presets}
                selectedId={presetId}
                onSelect={setPresetId}
                onApply={(id) => onApplyPreset?.(id, lockAfterApply)}
                onApplyToAll={(id) => onApplyPresetToAll?.(id, lockAfterApply)}
                onDelete={(id) => {
                  onDeletePreset?.(id);
                  setPresetId('');
                }}
              />
            </div>
          ) : null}
          <div className="scene-layers-rows">
            {layers.map((layer) => {
              const percent = Math.max(0, Math.min(100, (layer.start / safeDur) * 100));
              const width = Math.max(2, 100 - percent);
              const active = selectedSet.has(layer.id);
              const playing = local >= layer.start && local < layer.start + 1.2;
              return (
                <div
                  key={layer.id}
                  className={`scene-layer-row${active ? ' is-selected' : ''}${
                    layer.editable ? '' : ' is-locked'
                  }`}
                >
                  <button
                    type="button"
                    className="scene-layer-name"
                    onClick={(event) => {
                      if (event.shiftKey) {
                        onSelectLayers(
                          selectedSet.has(layer.id)
                            ? selectedLayers.filter((id) => id !== layer.id)
                            : [...selectedLayers, layer.id],
                        );
                        return;
                      }
                      onSelectLayers([layer.id]);
                      onSeek(sceneStart + layer.start + 0.02);
                    }}
                    title={layer.hint}
                  >
                    <span className={`scene-layer-dot kind-${layer.kind}`} aria-hidden="true" />
                    {layer.kind === 'item' && isItemLocked(scene, layer.index) ? (
                      <span className="scene-layer-lock" title="قفل است؛ با کشیدن جابه‌جا نمی‌شود">
                        🔒
                      </span>
                    ) : null}
                    <span className="scene-layer-label">{layer.label}</span>
                  </button>
                  <div
                    className="scene-layer-track"
                    ref={(element) => {
                      trackRefs.current[layer.id] = element;
                    }}
                  >
                    <span className="scene-layer-now" style={{ right: `${(local / safeDur) * 100}%` }} />
                    <div
                      className={`scene-layer-bar kind-${layer.kind}${active ? ' is-selected' : ''}${
                        playing ? ' is-playing' : ''
                      }`}
                      style={{ right: `${percent}%`, width: `${width}%` }}
                      onPointerDown={(event) => beginDrag(event, layer)}
                      role="presentation"
                    >
                      <span className="scene-layer-bar-cap" />
                      <span className="scene-layer-bar-text">{toFa(layer.start.toFixed(1))}s</span>
                      {layer.editable ? (
                        <span
                          className="scene-layer-knob"
                          onPointerDown={(event) => beginDrag(event, layer)}
                          title="بکش تا زمان ورود عوض شود"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {selected ? (
            <LayerEditor
              scene={scene}
              layer={selected}
              duration={duration}
              onChange={onChange}
            />
          ) : (
            <p className="scene-layers-empty">
              یک ردیف را انتخاب کن تا تنظیم‌های همان آیتم همین‌جا باز شود — بدون رفتن به پنل.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}

/** ویرایشگر درجا برای لایه‌ی انتخاب‌شده */
function LayerEditor({
  scene,
  layer,
  duration,
  onChange,
}: {
  scene: Scene;
  layer: SceneLayer;
  duration: number;
  onChange: (scene: Scene) => void;
}) {
  const custom = customStart(scene, layer.index);
  const startValue = layer.kind === 'item' ? sceneItemStart(scene, layer.index) : layer.start;

  const setStart = (value: number) => {
    const next = withLayerStart(scene, layer, Math.round(Math.max(0, Math.min(duration, value)) * 10) / 10);
    onChange(next);
  };

  if (layer.kind !== 'item') {
    return (
      <div className="layer-editor is-readonly">
        <div className="layer-editor-head">
          <strong>{layer.label}</strong>
          <span className="layer-editor-badge">فقط نمایش</span>
        </div>
        <p className="field-hint">{layer.hint}</p>
      </div>
    );
  }

  return (
    <div className="layer-editor">
      <div className="layer-editor-head">
        <strong>{layer.label}</strong>
        <span className={`layer-editor-badge${custom !== null ? ' is-custom' : ''}`}>
          {custom !== null ? 'زمان دستی' : 'خودکار'}
        </span>
        <button type="button" className="link-btn" onClick={() => onChange(withLayerStart(scene, layer, null))}>
          زمان خودکار
        </button>
        <button type="button" className="link-btn" onClick={() => onChange(withLayerStart(scene, layer, 0))}>
          ۰
        </button>
        {MOVABLE_ITEM_KINDS.has(scene.kind) ? (
          <button
            type="button"
            className="link-btn"
            onClick={() => onChange(withLayerOffset(scene, layer, null))}
            title="جابه‌جایی دستی این آیتم روی صحنه پاک می‌شود"
          >
            جای خودکار
          </button>
        ) : null}
        {layer.kind === 'item' ? (
          <button
            type="button"
            className={`link-btn${isItemLocked(scene, layer.index) ? ' is-on' : ''}`}
            onClick={() => onChange(withItemLock(scene, layer.index, !isItemLocked(scene, layer.index)))}
            title="آیتم قفل روی بوم کشیده نمی‌شود (زمانش از نوار همچنان قابل تغییر است)"
          >
            {isItemLocked(scene, layer.index) ? 'بازکردن قفل' : 'قفل آیتم'}
          </button>
        ) : null}
      </div>

      <div className="layer-editor-grid">
        {MOVABLE_ITEM_KINDS.has(scene.kind) ? (
          <span className="layer-editor-note">
            جای روی صحنه: {toFa(layerOffset(scene, layer.index).x)} /{' '}
            {toFa(layerOffset(scene, layer.index).y)} پیکسل — روی بوم بگیر و بکش.
          </span>
        ) : null}
        <label className="layer-editor-field">
          <span>شروع (ثانیه)</span>
          <input
            type="number"
            min={0}
            max={duration}
            step={0.1}
            value={Number(startValue.toFixed(1))}
            onChange={(event) => setStart(Number(event.target.value))}
          />
        </label>
        <span className="layer-editor-note">
          تا پایان صحنه ({toFa(Math.max(0, duration - startValue).toFixed(1))}s) روی صفحه می‌ماند
        </span>
      </div>

      <ItemFields scene={scene} index={layer.index} onChange={onChange} />
    </div>
  );
}

/** فیلدهای محتوای همان آیتم، بسته به نوع صحنه */
function ItemFields({
  scene,
  index,
  onChange,
}: {
  scene: Scene;
  index: number;
  onChange: (scene: Scene) => void;
}) {
  if (scene.kind === 'bullets') {
    return (
      <label className="layer-editor-field is-wide">
        <span>متن سطر</span>
        <textarea
          rows={2}
          value={scene.bullets[index] ?? ''}
          onChange={(event) => {
            const bullets = scene.bullets.slice();
            bullets[index] = event.target.value;
            onChange({ ...scene, bullets });
          }}
        />
      </label>
    );
  }
  if (scene.kind === 'stats') {
    const stat = scene.stats[index];
    if (!stat) return null;
    return (
      <div className="layer-editor-grid">
        <label className="layer-editor-field">
          <span>عنوان کارت</span>
          <input
            value={stat.label}
            onChange={(event) => {
              const stats = scene.stats.slice();
              stats[index] = { ...stat, label: event.target.value };
              onChange({ ...scene, stats });
            }}
          />
        </label>
        <label className="layer-editor-field">
          <span>عدد</span>
          <input
            value={stat.value}
            onChange={(event) => {
              const stats = scene.stats.slice();
              stats[index] = { ...stat, value: event.target.value };
              onChange({ ...scene, stats });
            }}
          />
        </label>
      </div>
    );
  }
  if (scene.kind === 'table') {
    const row = scene.table.rows[index];
    if (!row) return null;
    return (
      <label className="layer-editor-field is-wide">
        <span>ستون اول ردیف</span>
        <input
          value={row[0] ?? ''}
          onChange={(event) => {
            const rows = scene.table.rows.map((entry) => entry.slice());
            rows[index][0] = event.target.value;
            onChange({ ...scene, table: { ...scene.table, rows } });
          }}
        />
      </label>
    );
  }
  if (scene.kind === 'spatial') {
    const data = normalizeSpatial(scene.spatial);
    const item = data.items[index];
    if (!item) return null;
    const patch = (next: Partial<typeof item>) => {
      const items = data.items.map((entry, cursor) =>
        cursor === index ? { ...entry, ...next } : entry,
      );
      onChange({ ...scene, spatial: { ...data, items } });
    };
    const coord = (axis: 'x' | 'y' | 'z') => (
      <label className="layer-editor-field" key={axis}>
        <span>{axis === 'x' ? 'افقی (x)' : axis === 'y' ? 'عمودی (y)' : 'عمق (z)'}</span>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.02}
          value={item[axis] ?? 0}
          onChange={(event) => patch({ [axis]: Number(event.target.value) } as Partial<typeof item>)}
        />
        <em>{toFa(Number(item[axis] ?? 0).toFixed(2))}</em>
      </label>
    );
    return (
      <div className="layer-editor-grid is-spatial">
        <label className="layer-editor-field is-wide">
          <span>عنوان آیتم</span>
          <input value={item.title} onChange={(event) => patch({ title: event.target.value })} />
        </label>
        <label className="layer-editor-field">
          <span>عدد / برچسب</span>
          <input
            value={item.value ?? ''}
            onChange={(event) => patch({ value: event.target.value })}
          />
        </label>
        {coord('x')}
        {coord('y')}
        {coord('z')}
        <span className="layer-editor-note">
          جابه‌جایی روی خود صحنه هم کار می‌کند: آیتم را روی بوم کلیک و بکش.
          مقیاس: {toFa(String(SPATIAL_ITEM_MOVE.x))} / {toFa(String(SPATIAL_ITEM_MOVE.y))} /{' '}
          {toFa(String(SPATIAL_ITEM_MOVE.z))}
        </span>
      </div>
    );
  }
  if (scene.kind === 'board') {
    const widget = scene.elements[index];
    if (!widget) return null;
    return (
      <label className="layer-editor-field is-wide">
        <span>عنوان ویجت</span>
        <input
          value={widget.title}
          onChange={(event) => {
            const elements = scene.elements.slice();
            elements[index] = { ...widget, title: event.target.value };
            onChange({ ...scene, elements });
          }}
        />
      </label>
    );
  }
  return null;
}
