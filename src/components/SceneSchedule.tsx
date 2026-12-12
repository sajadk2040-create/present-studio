import { useMemo, useRef } from 'react';
import type { FocusScene, Scene } from '../types';
import { KIND_LABEL } from './primitives';
import { LayerEditor } from './SceneLayerRows';
import {
  ITEM_DURATION_MIN,
  layerCustomDuration,
  layerHasCustomTiming,
  layerStart,
  layerVisible,
  sceneLayers,
  withLayerDuration,
  withLayerStart,
  type SceneLayer,
} from '../lib/layers';
import { toFa } from '../lib/timeline';
import { RefreshIcon } from './icons';

/**
 * نوارِ زمانِ «همین صحنه» (۲٫۰٫۴۸).
 *
 * خواستهٔ کاربر: «نوار تایم‌لاین را برای هر صحنه مجزا کن و هر المانِ صحنه را در
 * یک ردیف بگذار، و خودم به‌صورتِ افقی بتوانم محلِ ظاهر شدنش روی صحنه را تنظیم
 * کنم». هم‌چنین دکمه‌های «پشتِ سرِ هم / همه هم‌زمان» حذف شدند: ترتیب دستِ
 * کاربر است، نه دکمه.
 *
 * محورِ افقی = زمانِ همین صحنه (۰ سمتِ راست، پایان سمتِ چپ). هر ردیف یک المان
 * است؛ نوارش را می‌کشی تا زمانِ ورودش جابه‌جا شود و لبهٔ پایانش را می‌کشی تا
 * مدتِ نمایشش عوض شود. خط‌کش با اعدادِ ثانیه، تنها جایی است که زمانِ پخش را
 * جابه‌جا می‌کند (تا اسکرول، پخش را نبرد).
 */
export interface SceneScheduleProps {
  scene: Scene;
  sceneStart: number;
  duration: number;
  time: number;
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  onSeek: (time: number) => void;
  /** بزرگ‌نماییِ محور (۱ = اندازهٔ کامل) — از اسلایدرِ نوارِ زمان می‌آید */
  zoom?: number;
}

const round = (value: number) => Math.round(value * 10) / 10;

/** گامِ مناسب برای اعدادِ خط‌کش، بر اساسِ مدتِ صحنه */
function rulerStep(duration: number): number {
  if (duration <= 4) return 0.5;
  if (duration <= 10) return 1;
  if (duration <= 24) return 2;
  if (duration <= 60) return 5;
  if (duration <= 180) return 15;
  return 30;
}

export function SceneSchedule({
  scene,
  sceneStart,
  duration,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
  onSeek,
  zoom = 1,
}: SceneScheduleProps) {
  const layers = useMemo(() => sceneLayers(scene), [scene]);
  const local = Math.max(0, Math.min(duration, time - sceneStart));
  const activeId = selectedLayers[selectedLayers.length - 1] ?? null;
  const selected = layers.find((layer) => layer.id === activeId) ?? null;
  const drag = useRef<{
    layer: SceneLayer;
    mode: 'move' | 'end';
    x: number;
    pxPerSecond: number;
    start: number;
    visible: number;
  } | null>(null);
  const seekDrag = useRef<{ x: number; moved: boolean } | null>(null);
  const rulerRef = useRef<HTMLDivElement>(null);

  /** لایه‌هایی که زمانشان با کشیدنِ نوار عوض می‌شود (نقشه، المان‌ها و آیتم‌ها) */
  const movable = layers.filter((layer) => layer.editable);

  const focus = scene.kind === 'focus' ? (scene as FocusScene).focus : null;
  const stopRows = useMemo(() => {
    if (!focus) return [] as Array<{
      id: string;
      label: string;
      at: number;
      hold: number;
      type: 'waypoint' | 'stop';
      index: number;
    }>;
    const list: Array<{
      id: string;
      label: string;
      at: number;
      hold: number;
      type: 'waypoint' | 'stop';
      index: number;
    }> = [];
    (focus.waypoints ?? []).forEach((waypoint, index) => {
      list.push({
        id: `wp-${index}`,
        label: waypoint.label?.trim() || `ایست ${toFa(index + 2)}`,
        at: (index + 1) / Math.max(1, focus.waypoints?.length ?? 1),
        hold: Number(waypoint.hold ?? 0) || 0,
        type: 'waypoint',
        index,
      });
    });
    (focus.routeStops ?? []).forEach((stop, index) => {
      list.push({
        id: `st-${index}`,
        label: stop.label?.trim() || `توقف ${toFa(index + 1)}`,
        at: Math.max(0, Math.min(1, Number(stop.at) || 0)),
        hold: Number(stop.hold ?? 0) || 0,
        type: 'stop',
        index,
      });
    });
    return list.sort((a, b) => a.at - b.at);
  }, [focus]);

  const patchFocus = (mutate: (data: NonNullable<typeof focus>) => void) => {
    if (scene.kind !== 'focus') return;
    const data = { ...(scene as FocusScene).focus };
    mutate(data);
    onChange({ ...(scene as FocusScene), focus: data });
  };

  const setStopHold = (row: { type: 'waypoint' | 'stop'; index: number }, hold: number) => {
    const value = Math.max(0, Math.min(60, round(hold)));
    patchFocus((data) => {
      if (row.type === 'waypoint') {
        const list = [...(data.waypoints ?? [])];
        list[row.index] = { ...list[row.index], hold: value };
        data.waypoints = list;
      } else {
        const list = [...(data.routeStops ?? [])];
        list[row.index] = { ...list[row.index], at: list[row.index].at, hold: value };
        data.routeStops = list;
      }
    });
  };

  const startOf = (layer: SceneLayer) => layerStart(scene, layer, duration);

  const visibleOf = (layer: SceneLayer) => layerVisible(scene, layer, duration);

  const applyStart = (layer: SceneLayer, next: number) => {
    if (!layer.editable) return;
    const start = Math.min(duration, Math.max(0, round(next)));
    onChange(withLayerStart(scene, layer, start, duration));
  };

  const applyDuration = (layer: SceneLayer, next: number) => {
    if (!layer.editable) return;
    onChange(
      withLayerDuration(scene, layer, Math.max(ITEM_DURATION_MIN, round(next)), duration),
    );
  };

  const beginDrag = (
    event: React.PointerEvent<HTMLElement>,
    layer: SceneLayer,
    mode: 'move' | 'end',
  ) => {
    if (!layer.editable) return;
    event.preventDefault();
    event.stopPropagation();
    const area = (event.currentTarget as HTMLElement).closest('.schedule-bar-area') as HTMLElement | null;
    const width = area?.getBoundingClientRect().width || 1;
    drag.current = {
      layer,
      mode,
      x: event.clientX,
      pxPerSecond: Math.max(1, width) / Math.max(0.5, duration),
      start: startOf(layer),
      visible: visibleOf(layer),
    };
    if (activeId !== layer.id) onSelectLayers([layer.id]);
  };

  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (state) {
      const delta = -(event.clientX - state.x) / state.pxPerSecond;
      if (state.mode === 'move') applyStart(state.layer, state.start + delta);
      else applyDuration(state.layer, state.visible + delta);
      return;
    }
    const seek = seekDrag.current;
    if (!seek) return;
    if (Math.abs(event.clientX - seek.x) > 2) seek.moved = true;
    if (seek.moved) seekTo(event.clientX);
  };

  const endDrag = () => {
    drag.current = null;
    seekDrag.current = null;
  };

  /** جابه‌جاییِ زمانِ پخش از روی خط‌کش (تنها راهِ seek در این نوار) */
  const seekTo = (clientX: number) => {
    const ruler = rulerRef.current;
    if (!ruler || duration <= 0) return;
    const rect = ruler.getBoundingClientRect();
    const ratio = 1 - (clientX - rect.left) / Math.max(1, rect.width);
    onSeek(sceneStart + Math.min(duration, Math.max(0, ratio * duration)));
  };

  const ticks = useMemo(() => {
    const step = rulerStep(duration);
    const list: number[] = [];
    for (let value = 0; value <= duration + 1e-6; value += step) {
      list.push(Math.round(value * 100) / 100);
    }
    return list;
  }, [duration]);

  const resetAll = () => {
    let next = scene;
    for (const layer of movable) {
      next = withLayerStart(next, layer, null, duration);
      next = withLayerDuration(next, layer, null, duration);
    }
    onChange(next);
  };

  const ratio = duration > 0 ? local / duration : 0;

  return (
    <div
      className="scene-schedule"
      dir="rtl"
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="schedule-head">
        <strong className="schedule-title">
          خطِ زمانِ اجزا
          <span className="schedule-sub">
            {scene.title?.trim() || KIND_LABEL[scene.kind] || 'صحنه'} ·{' '}
            {toFa(duration.toFixed(1)).replace('.', '٫')} ثانیه
          </span>
        </strong>
        <span className="schedule-hint">
          ردیفِ اول خودِ نقشه است؛ هر المانی که اضافه کنی ردیفِ خودش را می‌گیرد — نوارش را
          افقی بکش تا زمانِ نمایشش در صحنه جلو/عقب برود
        </span>
        <button
          type="button"
          className="ghost-button schedule-action"
          onClick={resetAll}
          disabled={!movable.length}
          title="زمان و مدتِ همهٔ المان‌ها به چیدمانِ خودکار برمی‌گردد"
        >
          <RefreshIcon size={12} /> بازنشانی
        </button>
      </div>

      <div className={`schedule-scroll${zoom > 1 ? ' is-zoomed' : ''}`}>
        <div className="schedule-canvas" style={{ width: `${Math.max(1, zoom) * 100}%` }}>
          {/* خط‌کش: اعداد سمتِ راست (شروعِ صحنه) و تنها جای جابه‌جاییِ پخش */}
          <div
            className="schedule-ruler"
            ref={rulerRef}
            role="slider"
            tabIndex={0}
            aria-label="جای زمانِ پخش در این صحنه"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(local)}
            title="کشیدن روی اعداد، زمانِ پخش را جابه‌جا می‌کند"
            onPointerDown={(event) => {
              event.preventDefault();
              seekDrag.current = { x: event.clientX, moved: false };
              seekTo(event.clientX);
            }}
          >
            {ticks.map((tick) => (
              <span
                key={`tick-${tick}`}
                className="schedule-tick"
                style={{ right: `${duration > 0 ? (tick / duration) * 100 : 0}%` }}
              >
                {toFa(tick % 1 === 0 ? String(Math.round(tick)) : tick.toFixed(1)).replace('.', '٫')}
              </span>
            ))}
            <span className="schedule-playhead" style={{ right: `${ratio * 100}%` }} />
          </div>

          <div className="schedule-rows" role="list">
            {layers.map((layer) => {
              const start = startOf(layer);
              const visible = visibleOf(layer);
              const right = duration > 0 ? Math.min(100, (start / duration) * 100) : 0;
              const width =
                duration > 0 ? Math.max(1.5, Math.min(100 - right, (visible / duration) * 100)) : 0;
              const custom = layerHasCustomTiming(scene, layer);
              const active = activeId === layer.id;
              const fixed = !layer.editable;
              return (
                <div
                  key={layer.id}
                  role="listitem"
                  className={`schedule-row kind-${layer.kind}${active ? ' is-selected' : ''}${
                    fixed ? ' is-fixed' : ''
                  }`}
                  /* انتخاب فقط با «زدن» (click)، نه با شروعِ لمس — تا اسکرولِ
                     انگشتی یک ردیف را انتخاب نکند (۲٫۰٫۴۸) */
                  onClick={() => onSelectLayers([layer.id])}
                >
                  <div className="schedule-row-head">
                    <span className="schedule-row-time" title="شروع و مدتِ نمایش">
                      {toFa(start.toFixed(1)).replace('.', '٫')}s ·{' '}
                      {toFa(visible.toFixed(1)).replace('.', '٫')}s
                    </span>
                    <span className="schedule-row-name">{layer.label}</span>
                    <span className={`schedule-row-badge${custom ? ' is-custom' : ''}`}>
                      {fixed ? 'ثابت' : custom ? 'دستی' : 'خودکار'}
                    </span>
                  </div>
                  <div className="schedule-bar-area">
                    <div
                      className={`schedule-bar kind-${layer.kind}${fixed ? ' is-fixed' : ''}`}
                      style={{ right: `${right}%`, width: `${width}%` }}
                      onPointerDown={(event) => beginDrag(event, layer, 'move')}
                      title={
                        layer.editable
                          ? `از ثانیهٔ ${toFa(start.toFixed(1))} تا ${toFa(
                              (start + visible).toFixed(1),
                            )} — برای جابه‌جایی بکش`
                          : 'این المان زمانِ خودکار دارد و فقط نمایش داده می‌شود'
                      }
                    >
                      <span className="schedule-bar-label">{layer.label}</span>
                      {layer.editable ? (
                        <span
                          className="schedule-bar-handle is-end"
                          onPointerDown={(event) => beginDrag(event, layer, 'end')}
                          title="کشیدنِ لبه: مدتِ نمایش"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}

            {stopRows.map((row) => (
              <div key={row.id} className="schedule-row is-stop">
                <div className="schedule-row-head">
                  <label className="schedule-hold">
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step={0.5}
                      value={row.hold}
                      onChange={(event) => setStopHold(row, Number(event.target.value))}
                      aria-label="مدتِ ایستادن"
                    />
                    <span>ثانیه</span>
                  </label>
                  <span className="schedule-row-name">{row.label}</span>
                  <span className="schedule-row-badge">کارت/کالاوت</span>
                  <span className="schedule-row-time">{toFa(Math.round(row.at * 100))}٪ مسیر</span>
                </div>
                <div className="schedule-bar-area">
                  <div
                    className="schedule-bar is-fixed"
                    style={{
                      right: `${Math.min(100, row.at * 100)}%`,
                      width: `${Math.max(2, Math.min(100, (row.hold / Math.max(1, duration)) * 100))}%`,
                    }}
                    title="جای این کارت روی مسیر؛ اندازه/رنگ/انیمیشنش در پنلِ «مکان و مسیر» است"
                  >
                    <span className="schedule-bar-label">{row.label}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {selected ? (
        <LayerEditor scene={scene} layer={selected} duration={duration} onChange={onChange} />
      ) : (
        <p className="scene-layers-empty">
          روی یکی از نوارها بزن تا تنظیماتِ همان المان — شروع، مدتِ نمایش، جا روی صحنه،
          اندازه و محتوا — پایین باز شود.
        </p>
      )}
    </div>
  );
}
