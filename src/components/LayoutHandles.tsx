import { useRef, useState } from 'react';
import { CheckIcon, LockIcon, MoveIcon, RefreshIcon, UnlockIcon } from './icons';
import {
  LAYOUT_LIMITS,
  isBlockLocked,
  type LayoutBlock,
  type Offset,
  type SceneLayout,
} from '../lib/layout';
import { toFa } from '../lib/timeline';
import type { AspectId } from '../lib/aspect';
import { scenePointToFramePercent } from '../lib/stageDirect';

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
  onToggleLock,
  onClose,
  aspect = 'wide',
}: {
  layout: SceneLayout;
  onChange: (block: LayoutBlock, offset: Offset) => void;
  onReset: () => void;
  onToggleLock?: (block: LayoutBlock) => void;
  onClose: () => void;
  aspect?: AspectId;
}) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const begin = (block: LayoutBlock) => (event: React.PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    // بلوک قفل‌شده با درگ جابه‌جا نمی‌شود (قفل لایه‌ها، از ۱٫۸۸٫۰)
    if (isBlockLocked(layout, block)) return;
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
    // محتوای ۱۶۰۰×۹۰۰ با عرضِ کاملِ قاب رسم می‌شود؛ در wide و vertical/square
    // هر دو محور باید با همین مقیاس یکسان به پیکسل صحنه برگردند.
    const scale = 1600 / drag.rect.width;
    const limit = LAYOUT_LIMITS[drag.block];
    const clamp = (value: number, range: { min: number; max: number }) =>
      Math.max(range.min, Math.min(range.max, value));
    const offset = {
      x: clamp(drag.base.x + (event.clientX - drag.startX) * scale, limit.x),
      y: clamp(drag.base.y + (event.clientY - drag.startY) * scale, limit.y),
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
            <span
              key={block}
              className={`${layout[block].x || layout[block].y ? 'is-moved' : ''}${
                isBlockLocked(layout, block) ? ' is-locked' : ''
              }`}
            >
              {BLOCK_LABEL[block]}: {toFa(Math.round(layout[block].x))}،{' '}
              {toFa(Math.round(layout[block].y))}
              {isBlockLocked(layout, block) ? ' 🔒' : ''}
            </span>
          ))}
        </span>
        <button type="button" className="layout-bar-btn" onClick={onReset} title="بازگشت به چیدمان پیش‌فرض">
          <RefreshIcon size={13} /> بازنشانی
        </button>
        <button
          type="button"
          className="layout-bar-btn is-primary"
          onClick={onClose}
          title="دستگیره‌ها پنهان می‌شوند تا صحنه را تمیز ببینید؛ با کلیدِ نوارِ بالا برمی‌گردند"
        >
          <CheckIcon size={13} /> پنهان‌کردن
        </button>
      </div>

      {(['heading', 'body'] as LayoutBlock[]).map((block) => {
        const anchor = ANCHOR[block];
        const { left, top } = scenePointToFramePercent(
          {
            x: (anchor.left / 100) * 1600 + layout[block].x,
            y: (anchor.top / 100) * 900 + layout[block].y,
          },
          aspect,
        );
        const active = drag?.block === block;
        const locked = isBlockLocked(layout, block);
        return (
          <button
            key={block}
            type="button"
            className={`layout-grip is-${block}${active ? ' is-dragging' : ''}${
              locked ? ' is-locked' : ''
            }`}
            style={{ left: `${left}%`, top: `${top}%` }}
            onPointerDown={begin(block)}
            onDoubleClick={(event) => {
              event.stopPropagation();
              if (locked) return;
              onChange(block, { x: 0, y: 0 });
            }}
            title={
              locked
                ? 'این لایه قفل است؛ برای جابه‌جایی اول قفل را باز کنید'
                : 'بکشید تا جابه‌جا شود؛ دوبار کلیک = بازگشت'
            }
            aria-label={`جابه‌جایی ${BLOCK_LABEL[block]}`}
          >
            <span className="layout-grip-dot" />
            {BLOCK_LABEL[block]}
            {locked ? <LockIcon size={13} /> : null}
            {onToggleLock ? (
              <span
                role="button"
                tabIndex={0}
                className="layout-grip-lock"
                title={locked ? 'بازکردن قفل این لایه' : 'قفل‌کردن این لایه'}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleLock(block);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    onToggleLock(block);
                  }
                }}
              >
                {locked ? <LockIcon size={12} /> : <UnlockIcon size={12} />}
              </span>
            ) : null}
          </button>
        );
      })}

      <span className="layout-hint">
        دوبار کلیک روی دستگیره آن را به جای اول برمی‌گرداند — قفل هر لایه با آیکن
        قفل روی خودش باز و بسته می‌شود
      </span>
    </div>
  );
}
