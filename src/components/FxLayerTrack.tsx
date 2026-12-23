/**
 * نوارِ باریکِ تایم‌لاینِ یک انیمیشن (۲٫۲۰٫۰).
 *
 * یک نوارِ افقی با نقطهٔ شروع (بدنه) و مدت (دستهٔ راست). کشیدنِ بدنه شروع را
 * جابه‌جا می‌کند و کشیدنِ دستهٔ راست مدت را. اعدادِ نهایی از `lib/fxTrack`
 * می‌آیند تا گِردکردن و سقف‌ها همه‌جا یکی باشد. کلیک (بدونِ کشیدن) همین
 * انیمیشن را پیش‌نمایش می‌کند.
 */
import { useRef } from 'react';
import {
  dragFxDuration,
  dragFxStart,
  fxTrackLabel,
  fxTrackMetrics,
} from '../lib/fxTrack';
import type { FxLayer } from '../types';

export function FxLayerTrack({
  layer,
  span,
  onChange,
  onPreview,
  label,
}: {
  layer: FxLayer;
  /** طولِ محور (ثانیه) */
  span: number;
  onChange: (patch: { start?: number; duration?: number }) => void;
  onPreview?: () => void;
  /** نامِ کوتاهِ انیمیشن برای screen-reader */
  label: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ mode: 'move' | 'resize'; x: number; moved: boolean } | null>(null);
  const metrics = fxTrackMetrics(layer, span);

  const ratioOf = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return (clientX - rect.left) / rect.width;
  };

  const startDrag = (event: React.PointerEvent<HTMLElement>, mode: 'move' | 'resize') => {
    event.preventDefault();
    event.stopPropagation();
    drag.current = { mode, x: event.clientX, moved: false };
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      /* لازم نیست در همهٔ مرورگرها */
    }
  };

  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    if (!state.moved && Math.abs(dx) < 3) return;
    state.moved = true;
    const deltaRatio = dx / (trackRef.current?.getBoundingClientRect().width || 1);
    if (state.mode === 'move') onChange({ start: dragFxStart(layer, deltaRatio, span) });
    else onChange({ duration: dragFxDuration(layer, deltaRatio, span) });
  };

  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    const state = drag.current;
    drag.current = null;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      /* نه */
    }
    /** کلیکِ بدونِ کشیدن = پیش‌نمایشِ همین انیمیشن */
    if (state && !state.moved) onPreview?.();
  };

  return (
    <div className="fx-track-wrap">
      <div
        ref={trackRef}
        className="fx-track"
        role="slider"
        tabIndex={0}
        aria-label={`زمانِ ${label}`}
        aria-valuemin={0}
        aria-valuemax={metrics.span}
        aria-valuenow={metrics.start}
        aria-valuetext={fxTrackLabel(layer)}
        title="بدنه را بکش تا شروع عوض شود · لبهٔ راست = مدت · کلیک = پیش‌نمایش"
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') onChange({ start: dragFxStart(layer, -0.02, span) });
          if (event.key === 'ArrowRight') onChange({ start: dragFxStart(layer, 0.02, span) });
        }}
      >
        <div
          className="fx-track-bar"
          style={{ left: `${metrics.left}%`, width: `${metrics.width}%` }}
          onPointerDown={(event) => startDrag(event, 'move')}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span
            className="fx-track-handle"
            onPointerDown={(event) => startDrag(event, 'resize')}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            aria-hidden="true"
          />
        </div>
      </div>
      <span className="fx-track-label">{fxTrackLabel(layer)}</span>
    </div>
  );
}
