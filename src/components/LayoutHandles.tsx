import { useRef, useState } from 'react';
import { CheckIcon, MoveIcon, RefreshIcon } from './icons';
import { LAYOUT_LIMITS, type LayoutBlock, type Offset, type SceneLayout } from '../lib/layout';
import { toFa } from '../lib/timeline';

const BLOCK_LABEL: Record<LayoutBlock, string> = {
  heading: 'عنوان',
  body: 'محتوا',
};

/** نقطه‌ی لنگر هر بلوک روی صحنه‌ی ۱۶۰۰×۹۰۰ (درصد) */
const ANCHOR: Record<LayoutBlock, { left: number; top: number }> = {
  heading: { left: 84, top: 14 },
  body: { left: 50, top: 58 },
};

type DragState = {
  block: LayoutBlock;
  startX: number;
  startY: number;
  base: Offset;
  rect: { width: number; height: number };
};

/**
 * دستگیره‌های جابه‌جایی روی پیش‌نمایش. هر بلوک یک دستگیره دارد که با کشیدن
 * جابه‌جا می‌شود؛ لمس هم پشتیبانی می‌شود. جابه‌جایی به پیکسل صحنه تبدیل
 * می‌شود تا در هر ابعاد خروجی همان نسبت بماند.
 */
export function LayoutHandles({
  layout,
  onChange,
  onReset,
  onClose,
}: {
  layout: SceneLayout;
  onChange: (block: LayoutBlock, offset: Offset) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const begin = (block: LayoutBlock) => (event: React.PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      block,
      startX: event.clientX,
      startY: event.clientY,
      base: { ...layout[block] },
      rect: { width: rect.width, height: rect.height },
    });
  };

  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const scaleX = 1600 / drag.rect.width;
    const scaleY = 900 / drag.rect.height;
    const limit = LAYOUT_LIMITS[drag.block];
    const clamp = (value: number, range: { min: number; max: number }) =>
      Math.max(range.min, Math.min(range.max, value));
    const offset = {
      x: clamp(drag.base.x + (event.clientX - drag.startX) * scaleX, limit.x),
      y: clamp(drag.base.y + (event.clientY - drag.startY) * scaleY, limit.y),
    };
    onChange(drag.block, offset);
  };

  const end = () => setDrag(null);

  return (
    <div
      className="layout-layer"
      ref={layerRef}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="layout-bar">
        <span className="layout-bar-title">
          <MoveIcon size={14} /> دستگیره‌ها را بکشید
        </span>
        <span className="layout-bar-values">
          {(['heading', 'body'] as LayoutBlock[]).map((block) => (
            <span key={block} className={layout[block].x || layout[block].y ? 'is-moved' : ''}>
              {BLOCK_LABEL[block]}: {toFa(Math.round(layout[block].x))}، {toFa(Math.round(layout[block].y))}
            </span>
          ))}
        </span>
        <button type="button" className="layout-bar-btn" onClick={onReset} title="بازگشت به چیدمان پیش‌فرض">
          <RefreshIcon size={13} /> بازنشانی
        </button>
        <button type="button" className="layout-bar-btn is-primary" onClick={onClose}>
          <CheckIcon size={13} /> پایان
        </button>
      </div>

      {(['heading', 'body'] as LayoutBlock[]).map((block) => {
        const anchor = ANCHOR[block];
        const left = anchor.left + (layout[block].x / 1600) * 100;
        const top = anchor.top + (layout[block].y / 900) * 100;
        const active = drag?.block === block;
        return (
          <button
            key={block}
            type="button"
            className={`layout-grip is-${block}${active ? ' is-dragging' : ''}`}
            style={{ left: `${left}%`, top: `${top}%` }}
            onPointerDown={begin(block)}
            onDoubleClick={(event) => {
              event.stopPropagation();
              onChange(block, { x: 0, y: 0 });
            }}
            title="بکشید تا جابه‌جا شود؛ دوبار کلیک = بازگشت"
            aria-label={`جابه‌جایی ${BLOCK_LABEL[block]}`}
          >
            <span className="layout-grip-dot" />
            {BLOCK_LABEL[block]}
          </button>
        );
      })}

      <span className="layout-hint">
        دوبار کلیک روی دستگیره آن را به جای اول برمی‌گرداند — صحنه‌های نقشه و زوم، چیدمان دستی ندارند
      </span>
    </div>
  );
}
