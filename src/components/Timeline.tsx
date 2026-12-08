import { useCallback, useRef } from 'react';
import type { SceneSpan } from '../types';
import { formatClock, toFa } from '../lib/timeline';
import { KIND_LABEL, KindIcon } from './primitives';

interface TimelineProps {
  spans: SceneSpan[];
  selectedIndex: number;
  time: number;
  total: number;
  onSelect: (index: number) => void;
  onSeek: (time: number) => void;
}

export function Timeline({
  spans,
  selectedIndex,
  time,
  total,
  onSelect,
  onSeek,
}: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const seekFromEvent = useCallback(
    (clientX: number) => {
      const element = trackRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const ratio = 1 - (clientX - rect.left) / rect.width;
      onSeek(Math.min(total, Math.max(0, ratio * total)));
    },
    [onSeek, total],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    try {
      (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
    } catch {
      /* برخی مرورگرها/محیط‌ها از pointer capture پشتیبانی نمی‌کنند */
    }
    seekFromEvent(event.clientX);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    seekFromEvent(event.clientX);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    try {
      (event.currentTarget as HTMLDivElement).releasePointerCapture(event.pointerId);
    } catch {
      /* بی‌اثر */
    }
  };

  const ratio = total > 0 ? Math.min(1, time / total) : 0;

  return (
    <div className="timeline">
      <div className="timeline-head">
        <span className="timeline-title">نوار زمان</span>
        <span className="timeline-meta" dir="ltr">
          {formatClock(time)} / {formatClock(total)}
        </span>
      </div>
      <div
        className="timeline-track"
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="timeline-blocks">
          {spans.map((span, index) => (
            <button
              key={span.scene.id}
              type="button"
              className={`timeline-block kind-${span.scene.kind}${
                index === selectedIndex ? ' is-selected' : ''
              }${time >= span.start && time < span.end ? ' is-active' : ''}`}
              style={{ flexGrow: span.duration }}
              onPointerDown={(event) => {
                event.stopPropagation();
                onSelect(index);
                onSeek(span.start + 0.02);
              }}
              title={`${span.scene.title} — ${toFa(span.duration.toFixed(1))} ثانیه`}
            >
              <span className="timeline-block-icon">
                <KindIcon kind={span.scene.kind} size={13} />
              </span>
              <span className="timeline-block-text">
                <span className="timeline-block-title">{span.scene.title || KIND_LABEL[span.scene.kind]}</span>
                <span className="timeline-block-time">
                  {toFa(span.duration.toFixed(1))}s
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="timeline-playhead" style={{ right: `${ratio * 100}%` }}>
          <span className="timeline-playhead-handle" />
        </div>
      </div>
    </div>
  );
}
