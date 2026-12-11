import { useEffect } from 'react';
import type { Scene } from '../types';
import { ItemFields } from './SceneLayerRows';
import {
  isItemLocked,
  sceneItemStart,
  withItemLock,
  withLayerOffset,
  withLayerStart,
  type SceneLayer,
} from '../lib/layers';
import { toFa } from '../lib/timeline';
import { CloseIcon } from './icons';

/** کادر آیتم در مختصات صحنه (۱۶۰۰×۹۰۰) */
export interface ItemBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageItemEditorProps {
  scene: Scene;
  layer: SceneLayer;
  duration: number;
  /** کادر آیتم روی بوم؛ اگر نباشد، کارت در گوشه‌ی پایین می‌نشیند */
  box: ItemBox | null;
  onChange: (scene: Scene) => void;
  onClose: () => void;
}

/**
 * ویرایشگرِ روی خود بوم (از ۲٫۰٫۰).
 *
 * کلیک روی یک آیتم، این کارت را کنار همان آیتم باز می‌کند: متن/عدد همان آیتم
 * و زمان ورودش، بدون رفتن به تب تنظیمات. جای کارت از کادر واقعیِ همان آیتم
 * می‌آید (`hitBoxes` رندرر) و اگر آیتم پایین کادر باشد، کارت بالای آن می‌نشیند
 * تا از قاب بیرون نزند.
 */
export function StageItemEditor({
  scene,
  layer,
  duration,
  box,
  onChange,
  onClose,
}: StageItemEditorProps) {
  const start = sceneItemStart(scene, layer.index);
  const locked = isItemLocked(scene, layer.index);

  // Esc کارت را می‌بندد تا با میان‌برهای دیگر قاطی نشود
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const below = !box || box.y + box.h < 560;
  const style: React.CSSProperties = box
    ? {
        left: `${Math.min(88, Math.max(12, ((box.x + box.w / 2) / 1600) * 100))}%`,
        top: `${below ? ((box.y + box.h) / 900) * 100 : (box.y / 900) * 100}%`,
        transform: below ? 'translate(-50%, 10px)' : 'translate(-50%, calc(-100% - 10px))',
      }
    : { left: '12px', bottom: '12px' };

  const setStart = (value: number) => {
    const next = Math.round(Math.max(0, Math.min(duration, value)) * 10) / 10;
    onChange(withLayerStart(scene, layer, next));
  };

  return (
    <div
      className="stage-item-editor"
      style={style}
      dir="rtl"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      role="dialog"
      aria-label={`ویرایش ${layer.label}`}
    >
      <header className="stage-item-editor-head">
        <span className="stage-item-editor-dot" aria-hidden="true" />
        <strong>{layer.label}</strong>
        <button
          type="button"
          className="stage-item-editor-close"
          onClick={onClose}
          aria-label="بستن ویرایشگر آیتم"
        >
          <CloseIcon size={13} />
        </button>
      </header>

      <ItemFields scene={scene} index={layer.index} onChange={onChange} />

      {layer.editable ? (
        <div className="stage-item-editor-row">
          <label className="stage-item-editor-time">
            <span>ورود</span>
            <input
              type="range"
              min={0}
              max={Math.max(0.5, duration)}
              step={0.1}
              value={Number(start.toFixed(1))}
              onChange={(event) => setStart(Number(event.target.value))}
            />
            <em>{toFa(start.toFixed(1))}s</em>
          </label>
          <button
            type="button"
            className="link-btn"
            onClick={() => onChange(withLayerStart(scene, layer, null))}
            title="زمان ورود این آیتم به حالت خودکار برمی‌گردد"
          >
            خودکار
          </button>
        </div>
      ) : (
        <p className="stage-item-editor-hint">
          این صحنه با ریتم و پیشرفت خودش جلو می‌رود؛ زمان دستی روی آن اثر ندارد.
        </p>
      )}
      <div className="stage-item-editor-row">
        <button
          type="button"
          className={`link-btn${locked ? ' is-on' : ''}`}
          onClick={() => onChange(withItemLock(scene, layer.index, !locked))}
          title="آیتم قفل روی بوم کشیده نمی‌شود"
        >
          {locked ? 'بازکردن قفل' : 'قفل آیتم'}
        </button>
        <button
          type="button"
          className="link-btn"
          onClick={() => onChange(withLayerOffset(scene, layer, null))}
          title="جابه‌جایی دستی این آیتم روی بوم پاک می‌شود"
        >
          جای خودکار
        </button>
      </div>
      <p className="stage-item-editor-hint">
        متن و زمان همین‌جا؛ برای جابه‌جایی، خودِ آیتم را روی بوم بکش.
      </p>
    </div>
  );
}
