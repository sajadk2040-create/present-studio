import { useCallback, useMemo, useRef } from 'react';
import type { Scene } from '../types';
import {
  ITEM_DURATION_MIN,
  ITEM_TIMING_MAX,
  MOVABLE_ITEM_KINDS,
  isItemLocked,
  layerDurationAt,
  layerOffset,
  sceneItemStart,
  sceneLayers,
  withItemLock,
  withLayerDuration,
  withLayerOffset,
  withLayerStart,
  customStart,
  type SceneLayer,
} from '../lib/layers';
import { normalizeSpatial, SPATIAL_ITEM_MOVE } from '../lib/spatial';
import { toFa } from '../lib/timeline';

/**
 * ردیف‌های تایم‌لاینِ «یک صحنه» (از ۲٫۰٫۰).
 *
 * این بخش از پنل لایه‌ها جدا شد تا هم پنل و هم نوار زمان بتوانند همان ردیف‌ها
 * را نشان دهند: یک ردیف برای هر آیتمِ روی صحنه، مثل پاورپوینت. کشیدن نوار هر
 * ردیف زمان ورودش را عوض می‌کند و انتخاب هر ردیف، ویرایشگر محتوای همان آیتم
 * را باز می‌کند — بدون رفتن به تب تنظیمات.
 */
export interface SceneLayerRowsProps {
  scene: Scene;
  /** مدت کل صحنه (ثانیه) */
  duration: number;
  /** زمان شروع صحنه روی خط زمان کل پروژه */
  sceneStart: number;
  /** زمان پخش کل پروژه */
  time: number;
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  onSeek: (time: number) => void;
  bpm?: number;
  /** ویرایشگر محتوای ردیف انتخاب‌شده زیر فهرست بیاید؟ */
  showEditor?: boolean;
  /** متن راهنما وقتی هیچ ردیفی انتخاب نشده است */
  emptyHint?: string;
  /**
   * فقط‌خواندنی (۲٫۰٫۴۶): ردیف‌ها فقط نمایش داده می‌شوند و کشیدنِ آیتم‌ها
   * زمان‌بندی را عوض نمی‌کند. خواستهٔ کاربر: «آیتم‌های هر صحنه فقط نمایش داده
   * شود و بتوان طولِ کلِ آن صحنه را تغییر داد».
   */
  readOnly?: boolean;
}

/** درصدِ جای نوار هر ردیف روی خط زمان این صحنه */
export function layerRowMetrics(start: number, duration: number): { percent: number; width: number } {
  const safe = Math.max(0.4, duration);
  const percent = Math.max(0, Math.min(100, (start / safe) * 100));
  return { percent, width: Math.max(2, 100 - percent) };
}

export function SceneLayerRows({
  scene,
  duration,
  sceneStart,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
  onSeek,
  bpm,
  showEditor = true,
  emptyHint = 'یک ردیف را انتخاب کن تا تنظیم‌های همان آیتم همین‌جا باز شود — بدون رفتن به پنل.',
  readOnly = false,
}: SceneLayerRowsProps) {
  const layers = useMemo(() => sceneLayers(scene, { bpm }), [scene, bpm]);
  const selectedSet = useMemo(() => new Set(selectedLayers), [selectedLayers]);
  const trackRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const drag = useRef<{
    id: string;
    start: number;
    x: number;
    width: number;
    moved: boolean;
  } | null>(null);
  const local = Math.max(0, Math.min(duration, time - sceneStart));
  const safeDur = Math.max(0.4, duration);
  const activeId = selectedLayers[selectedLayers.length - 1] ?? null;
  const selected = layers.find((layer) => layer.id === activeId) ?? null;

  const beginDrag = useCallback(
    (event: React.PointerEvent<HTMLElement>, layer: SceneLayer) => {
      if (readOnly || !layer.editable) return;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSet, onSelectLayers, readOnly],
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
    <div
      className="scene-layers-body"
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
          <div className="scene-layers-rows">
            {layers.map((layer) => {
              const { percent, width } = layerRowMetrics(layer.start, safeDur);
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
            <LayerEditor scene={scene} layer={selected} duration={duration} onChange={onChange} />
          ) : (
            <p className="scene-layers-empty">{emptyHint}</p>
          )}
    </div>
  );
}

/** ویرایشگر درجا برای لایه‌ی انتخاب‌شده */
export function LayerEditor({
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
        {/*
          مدتِ نمایش (۲٫۰٫۴۷): هر المان «بستهٔ زمانی» خودش را دارد — کی می‌آید و
          چقدر می‌ماند. خالی = تا پایانِ صحنه.
        */}
        <label className="layer-editor-field">
          <span>مدتِ نمایش (ثانیه)</span>
          <input
            type="number"
            min={ITEM_DURATION_MIN}
            max={Math.max(ITEM_DURATION_MIN, duration - startValue)}
            step={0.1}
            placeholder="تا پایان صحنه"
            value={layerDurationAt(scene, layer.index) ?? ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '') {
                onChange(withLayerDuration(scene, layer.index, null));
                return;
              }
              const value = Number(raw);
              if (!Number.isFinite(value)) return;
              onChange(withLayerDuration(scene, layer.index, value));
            }}
          />
        </label>
        <span className="layer-editor-note">
          {layerDurationAt(scene, layer.index) === null
            ? `تا پایان صحنه (${toFa(Math.max(0, duration - startValue).toFixed(1))}s) روی صفحه می‌ماند`
            : `بعد از ${toFa((layerDurationAt(scene, layer.index) ?? 0).toFixed(1))}s نرم محو می‌شود`}
        </span>
      </div>

      <ItemFields scene={scene} index={layer.index} onChange={onChange} />
    </div>
  );
}

/** فیلدهای محتوای همان آیتم، بسته به نوع صحنه */
export function ItemFields({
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
