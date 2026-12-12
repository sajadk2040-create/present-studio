import { useMemo, useRef } from 'react';
import type { FocusScene, Scene } from '../types';
import { KIND_LABEL } from './primitives';
import { LayerEditor } from './SceneLayerRows';
import {
  ITEM_DURATION_MIN,
  layerDurationAt,
  layerVisibleSeconds,
  sceneItemStart,
  sceneLayers,
  withLayerDuration,
  withLayerStart,
  type SceneLayer,
} from '../lib/layers';
import { toFa } from '../lib/timeline';
import { RefreshIcon } from './icons';

/**
 * زمان‌بندیِ المان‌های درونِ صحنه (۲٫۰٫۴۷).
 *
 * خواستهٔ کاربر: «آیتم‌های درونِ صحنه را زمان‌بندی کنیم — کادرها، کالوت‌ها و
 * بقیه هرکدام یک بستهٔ جدا با تنظیماتِ خودشان (اندازه، جا، مدتِ نمایش، رنگ و…)
 * باشند و در تایم‌لاین ترتیبِ نمایش‌شان را تعیین کنیم: کدام اول، کدام بعد یا
 * هم‌زمان».
 *
 * هر ردیف = یک المانِ قابل نمایش با «بازهٔ زمانی» کامل (شروع + مدت). نوارِ هر
 * ردیف را می‌شود جابه‌جا کرد (شروع) و از لبهٔ پایانش کشید (مدت)؛ دو دکمهٔ
 * ترتیب، جای همان المان با همسایه را عوض می‌کند (بدونِ دست‌خوردنِ ترتیب متن)،
 * و «هم‌زمان» شروعش را با ردیفِ قبلی یکی می‌کند.
 */
export interface SceneScheduleProps {
  scene: Scene;
  sceneStart: number;
  duration: number;
  time: number;
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  bpm?: number;
}

const round = (value: number) => Math.round(value * 10) / 10;

export function SceneSchedule({
  scene,
  sceneStart,
  duration,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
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

  const items = layers.filter((layer) => layer.kind === 'item');

  /**
   * بسته‌های «کارت/کالاوت» صحنهٔ نقشه (۲٫۰٫۴۷): هر توقفِ مسیر (= یک کارت یا
   * کالاوت با تنظیماتِ مستقلِ خودش) یک ردیف می‌گیرد تا ترتیبش روی مسیر و
   * مدتِ نمایشش از همین‌جا تنظیم شود. جای هر ردیف روی محورِ صحنه، نسبتِ همان
   * توقف روی مسیر است (۰ = مبدأ، ۱ = مقصد) و طولش مدتِ توقف.
   */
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
        at: (index + 1) / Math.max(1, (focus.waypoints ?? []).length + (focus.routeStops?.length ? 1 : 0)),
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

  /** مدتِ نمایشِ یک بستهٔ توقف (ثانیه) */
  const setStopHold = (row: { type: 'waypoint' | 'stop'; index: number }, hold: number) => {
    const value = Math.max(0, Math.min(60, Math.round(hold * 10) / 10));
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

  /**
   * جابه‌جاییِ ترتیبِ یک توقف: نقطه‌های مسیر با جابه‌جایی در فهرست، و توقف‌های
   * نسبی با عوض‌کردنِ نسبتِ جایشان روی مسیر.
   */
  const moveStop = (row: { type: 'waypoint' | 'stop'; index: number }, direction: -1 | 1) => {
    patchFocus((data) => {
      if (row.type === 'waypoint') {
        const list = [...(data.waypoints ?? [])];
        const target = row.index + direction;
        if (target < 0 || target >= list.length) return;
        [list[row.index], list[target]] = [list[target], list[row.index]];
        data.waypoints = list;
        return;
      }
      const list = [...(data.routeStops ?? [])].sort((a, b) => a.at - b.at);
      const from = list.findIndex((entry) => Math.abs(entry.at - (data.routeStops ?? [])[row.index].at) < 1e-6);
      const target = from + direction;
      if (from < 0 || target < 0 || target >= list.length) return;
      const a = list[from].at;
      const b = list[target].at;
      list[from] = { ...list[from], at: b };
      list[target] = { ...list[target], at: a };
      data.routeStops = list;
    });
  };

  /** شروعِ نمایشِ هر المان на خطِ زمانِ صحنه */
  const startOf = (layer: SceneLayer) =>
    layer.kind === 'item' ? sceneItemStart(scene, layer.index) : layer.start;

  /** مدتِ نمایشِ هر المان؛ برای غیرآیتم‌ها تا پایانِ صحنه */
  const visibleOf = (layer: SceneLayer) =>
    layer.kind === 'item'
      ? layerVisibleSeconds(scene, layer.index, startOf(layer), duration)
      : Math.max(0.2, duration - startOf(layer));

  const applyStart = (layer: SceneLayer, next: number) => {
    if (layer.kind !== 'item') return;
    const start = Math.min(duration, Math.max(0, round(next)));
    onChange(withLayerStart(scene, layer, start));
  };

  const applyDuration = (layer: SceneLayer, next: number) => {
    if (layer.kind !== 'item') return;
    const visible = Math.max(ITEM_DURATION_MIN, round(next));
    onChange(withLayerDuration(scene, layer.index, visible));
  };

  const beginDrag = (event: React.PointerEvent<HTMLElement>, layer: SceneLayer, mode: 'move' | 'end') => {
    if (layer.kind !== 'item') return;
    event.preventDefault();
    event.stopPropagation();
    /* عرضِ ناحیهٔ نوار = کلِ مدتِ صحنه، پس یک مقیاسِ زمانیِ درست می‌دهد */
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
    if (!state) return;
    // محورِ زمان راست‌به‌چپ است
    const delta = -(event.clientX - state.x) / state.pxPerSecond;
    if (state.mode === 'move') applyStart(state.layer, state.start + delta);
    else applyDuration(state.layer, state.visible + delta);
  };

  const endDrag = () => {
    drag.current = null;
  };

  /** جابه‌جاییِ ترتیب: زمانِ شروعِ این المان با همسایه عوض می‌شود */
  const swapWith = (layer: SceneLayer, direction: -1 | 1) => {
    const position = items.findIndex((entry) => entry.id === layer.id);
    const other = items[position + direction];
    if (!other) return;
    const myStart = startOf(layer);
    const otherStart = startOf(other);
    let next = withLayerStart(scene, layer, otherStart);
    next = withLayerStart(next, other, myStart);
    onChange(next);
  };

  /** این المان هم‌زمان با المانِ قبلی بیاید */
  const makeSimultaneous = (layer: SceneLayer) => {
    const position = items.findIndex((entry) => entry.id === layer.id);
    const previous = items[position - 1];
    if (!previous) return;
    onChange(withLayerStart(scene, layer, startOf(previous)));
  };

  /**
   * «پشت‌سرهم»: هر المان درست وقتی شروع می‌شود که نمایشِ قبلی تمام شده باشد —
   * همین چیزی که کاربر «کدام اول، کدام بعد» می‌خواست.
   */
  const sequenceAll = () => {
    if (!items.length) return;
    /**
     * «پشت‌سرهم» یعنی هر المان بعد از تمام‌شدنِ نمایشِ قبلی؛ پس زمانِ باقی‌ماندهٔ
     * صحنه به‌طورِ مساوی بین همان‌قدر المان‌هایی که مانده‌اند تقسیم می‌شود و
     * هر کدام همان سهم را روی صفحه می‌ماند. (اگر مدت‌های دستی وجود داشته باشد
     * همان‌ها اولویت دارند.)
     */
    const head = Math.min(2, Math.max(0, 0.2));
    let cursor = head;
    let next = scene;
    items.forEach((layer, position) => {
      const remaining = Math.max(0, duration - cursor);
      const share = Math.max(ITEM_DURATION_MIN, remaining / Math.max(1, items.length - position));
      const manual = layerDurationAt(next, layer.index);
      const visible = Math.min(share, manual ?? share);
      next = withLayerStart(next, layer, round(cursor));
      next = withLayerDuration(next, layer.index, round(Math.max(ITEM_DURATION_MIN, visible)));
      cursor += Math.max(ITEM_DURATION_MIN, visible);
    });
    onChange(next);
  };

  const simultaneouslyAll = () => {
    let next = scene;
    for (const layer of items) next = withLayerStart(next, layer, 0);
    onChange(next);
  };

  const resetAll = () => {
    let next = scene;
    for (const layer of items) {
      next = withLayerStart(next, layer, null);
      next = withLayerDuration(next, layer.index, null);
    }
    onChange(next);
  };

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
          زمان‌بندیِ اجزای صحنه
          <span className="schedule-sub">
            {scene.title?.trim() || KIND_LABEL[scene.kind] || 'صحنه'} ·{' '}
            {toFa(duration.toFixed(1)).replace('.', '٫')} ثانیه
          </span>
        </strong>
        <button
          type="button"
          className="ghost-button schedule-action"
          onClick={sequenceAll}
          disabled={!items.length}
          title="هر المان درست بعد از پایانِ نمایشِ قبلی وارد می‌شود (یکی‌یکی)"
        >
          پشتِ سرِ هم
        </button>
        <button
          type="button"
          className="ghost-button schedule-action"
          onClick={simultaneouslyAll}
          disabled={!items.length}
          title="همهٔ المان‌ها از ابتدای صحنه با هم می‌آیند"
        >
          همه هم‌زمان
        </button>
        <button
          type="button"
          className="ghost-button schedule-action"
          onClick={resetAll}
          disabled={!items.length}
          title="زمان و مدتِ همه به چیدمانِ خودکارِ صحنه برمی‌گردد"
        >
          <RefreshIcon size={12} /> خودکار
        </button>
      </div>

      <div className="schedule-track" aria-hidden="true">
        <span className="schedule-cursor" style={{ right: `${duration > 0 ? (local / duration) * 100 : 0}%` }} />
      </div>

      <div className="schedule-rows" role="list">
        {layers.map((layer) => {
          const start = startOf(layer);
          const visible = visibleOf(layer);
          const right = duration > 0 ? Math.min(100, (start / duration) * 100) : 0;
          const width = duration > 0 ? Math.max(1.5, Math.min(100 - right, (visible / duration) * 100)) : 0;
          const custom = layer.kind === 'item' && layerDurationAt(scene, layer.index) !== null;
          const active = activeId === layer.id;
          return (
            <div
              key={layer.id}
              role="listitem"
              className={`schedule-row${active ? ' is-selected' : ''}${layer.kind !== 'item' ? ' is-fixed' : ''}`}
              onPointerDown={() => onSelectLayers([layer.id])}
            >
              <div className="schedule-row-head">
                <span className="schedule-row-name">{layer.label}</span>
                <span className={`schedule-row-badge${custom ? ' is-custom' : ''}`}>
                  {layer.kind !== 'item' ? 'ثابت' : custom ? 'مدت دستی' : 'خودکار'}
                </span>
                {layer.kind === 'item' ? (
                  <>
                    <button
                      type="button"
                      className="schedule-step"
                      onClick={() => swapWith(layer, -1)}
                      title="زودتر از المانِ قبلی بیاید"
                      aria-label="زودتر"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className="schedule-step"
                      onClick={() => swapWith(layer, 1)}
                      title="دیرتر از المانِ بعدی بیاید"
                      aria-label="دیرتر"
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      className="schedule-step"
                      onClick={() => makeSimultaneous(layer)}
                      title="هم‌زمان با المانِ قبلی"
                      aria-label="هم‌زمان با قبلی"
                    >
                      ≡
                    </button>
                  </>
                ) : null}
                <span className="schedule-row-time">
                  {toFa(start.toFixed(1)).replace('.', '٫')}s ·{' '}
                  {toFa(visible.toFixed(1)).replace('.', '٫')}s
                </span>
              </div>
              <div className="schedule-bar-area">
                <div
                  className="schedule-bar"
                  style={{ right: `${right}%`, width: `${width}%` }}
                  onPointerDown={(event) => beginDrag(event, layer, 'move')}
                  title={
                    layer.kind === 'item'
                      ? `از ثانیهٔ ${toFa(start.toFixed(1))} تا ${toFa((start + visible).toFixed(1))} — برای جابه‌جایی بکش`
                      : 'این المان زمانِ خودکار دارد و فقط نمایش داده می‌شود'
                  }
                >
                  <span className="schedule-bar-label">{layer.label}</span>
                  {layer.kind === 'item' ? (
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
      </div>

      {stopRows.length ? (
        <div className="schedule-stops">
          <span className="schedule-sub">
            کارت‌ها و کالاوت‌های مسیر ({toFa(stopRows.length)}) — ترتیب و مدتِ ایستادن
          </span>
          {stopRows.map((row) => (
            <div key={row.id} className="schedule-row">
              <div className="schedule-row-head">
                <span className="schedule-row-name">{row.label}</span>
                <button
                  type="button"
                  className="schedule-step"
                  onClick={() => moveStop(row, -1)}
                  title="زودتر روی مسیر"
                  aria-label="زودتر"
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="schedule-step"
                  onClick={() => moveStop(row, 1)}
                  title="دیرتر روی مسیر"
                  aria-label="دیرتر"
                >
                  ▼
                </button>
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
          <p className="field-hint">
            اندازه، رنگ و انیمیشنِ همین کارت‌ها در پنلِ «مکان و مسیر» → کارت‌های توقف تنظیم
            می‌شود؛ این‌جا ترتیب و مدتِ ایستادنشان را بچین.
          </p>
        </div>
      ) : null}

      {selected ? (
        <LayerEditor scene={scene} layer={selected} duration={duration} onChange={onChange} />
      ) : (
        <p className="scene-layers-empty">
          یک ردیف را انتخاب کن تا تنظیماتِ همان المان — شروع، مدتِ نمایش، جا روی صحنه،
          اندازه و محتوا — همین‌جا باز شود.
        </p>
      )}
    </div>
  );
}
