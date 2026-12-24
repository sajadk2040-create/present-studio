import { useMemo } from 'react';
import type { Scene } from '../types';
import { KIND_LABEL } from './primitives';
import { SceneLayerRows } from './SceneLayerRows';
import {
  clearLayerOffsets,
  clearLayerTiming,
  hasCustomOffset,
  hasCustomTiming,
  sceneLayers,
} from '../lib/layers';
import { toFa } from '../lib/timeline';
import { RefreshIcon } from './icons';

export interface SceneTimelineProps {
  scene: Scene;
  sceneStart: number;
  duration: number;
  time: number;
  selectedLayers: string[];
  onSelectLayers: (ids: string[]) => void;
  onChange: (scene: Scene) => void;
  onSeek: (time: number) => void;
  bpm?: number;
  /** فقط‌خواندنی (۲٫۰٫۴۶): ردیف‌ها نمایش داده می‌شوند، زمان‌بندی عوض نمی‌شود */
  readOnly?: boolean;
}

/**
 * تایم‌لاینِ همین صحنه (از ۲٫۰٫۰): یک ردیف برای هر چیزی که روی همین صحنه
 * نشسته است — عنوان، رسانه، هر آیتم و هر المان رویدادی. این بخش در نوار زمان
 * پایین برنامه، در حالت «آیتم‌های این صحنه» نشان داده می‌شود تا تنظیم زمان و
 * محتوای هر آیتم همان‌جا انجام شود، بدون رفتن به تب‌های تنظیمات.
 */
export function SceneTimeline({
  scene,
  sceneStart,
  duration,
  time,
  selectedLayers,
  onSelectLayers,
  onChange,
  onSeek,
  bpm,
  readOnly = false,
}: SceneTimelineProps) {
  const layers = useMemo(() => sceneLayers(scene, { bpm }), [scene, bpm]);
  const local = Math.max(0, Math.min(duration, time - sceneStart));
  const itemCount = layers.filter((layer) => layer.kind === 'item').length;
  const editable = layers.filter((layer) => layer.editable).length;

  // خط‌کش ثانیه‌ها؛ برای صحنه‌ی کوتاه هر ۰٫۵ ثانیه و برای بلند هر ۵ ثانیه
  const step = duration <= 6 ? 0.5 : duration <= 20 ? 1 : duration <= 60 ? 5 : 10;
  const ticks: number[] = [];
  for (let value = 0; value <= duration + 1e-6; value += step) {
    ticks.push(Math.round(value * 100) / 100);
  }

  return (
    <div className="scene-timeline" dir="rtl">
      <div className="scene-timeline-head">
        <strong className="scene-timeline-title">
          {scene.title?.trim() || KIND_LABEL[scene.kind] || 'صحنه'}
        </strong>
        <span className="scene-timeline-meta">
          {toFa(itemCount)} آیتم · {toFa(editable)} قابل زمان‌بندی ·{' '}
          {toFa(local.toFixed(1))} / {toFa(duration.toFixed(1))} ثانیه
        </span>
        {!readOnly && hasCustomTiming(scene) ? (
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
        ) : null}
        {!readOnly && hasCustomOffset(scene) ? (
          <button
            type="button"
            className="link-btn"
            onClick={() => onChange(clearLayerOffsets(scene))}
            title="همه‌ی آیتم‌های جابه‌جاشده‌ی این صحنه به جای خودکار برمی‌گردند"
          >
            <RefreshIcon size={12} /> جای خودکار همه
          </button>
        ) : null}
      </div>

      <div className="scene-timeline-ruler" aria-hidden="true">
        {ticks.map((tick) => (
          <span
            key={tick}
            className={`scene-timeline-tick${tick === 0 ? ' is-start' : ''}`}
            style={{ right: `${duration > 0 ? (tick / duration) * 100 : 0}%` }}
          >
            {toFa(tick % 1 === 0 ? String(tick) : tick.toFixed(1))}s
          </span>
        ))}
        <span
          className="scene-timeline-playhead"
          style={{ right: `${duration > 0 ? (local / duration) * 100 : 0}%` }}
        />
      </div>

      <SceneLayerRows
        scene={scene}
        duration={duration}
        sceneStart={sceneStart}
        time={time}
        selectedLayers={selectedLayers}
        onSelectLayers={onSelectLayers}
        onChange={onChange}
        onSeek={onSeek}
        bpm={bpm}
        readOnly={readOnly}
        showEditor={!readOnly}
        emptyHint={
          readOnly
            ? 'ردیف‌ها فقط نمایش‌اند؛ برای تنظیم دقیقِ آیتم‌ها، تبِ «لایه‌ها» در پنل را باز کن.'
            : 'روی یک ردیف بزن (یا آیتم را روی صحنه کلیک کن) تا زمان و متن همان آیتم باز شود.'
        }
      />
    </div>
  );
}
