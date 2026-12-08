import { useEffect, useRef } from 'react';
import { PlayIcon, WarningIcon } from './icons';

interface StageProps {
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  loading: boolean;
  error: string | null;
  playing: boolean;
  atStart: boolean;
  onToggle: () => void;
  present: boolean;
}

export function Stage({
  canvasRef,
  loading,
  error,
  playing,
  atStart,
  onToggle,
  present,
}: StageProps) {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const onFullscreen = () => {
      element.classList.toggle(
        'is-fullscreen',
        document.fullscreenElement === element,
      );
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  return (
    <div
      className={`stage-frame${present ? ' is-present' : ''}`}
      ref={frameRef}
      id="stage-frame"
      onClick={onToggle}
      role="presentation"
    >
      <canvas ref={canvasRef as React.RefObject<HTMLCanvasElement>} className="stage-canvas" />
      {loading ? (
        <div className="stage-overlay">
          <span className="spinner" />
          <p>در حال آماده‌سازی نقشه…</p>
        </div>
      ) : null}
      {error ? (
        <div className="stage-overlay stage-error">
          <WarningIcon size={26} />
          <p>{error}</p>
        </div>
      ) : null}
      {!loading && !error && !playing && atStart ? (
        <div className="stage-hint">
          <span className="stage-hint-play">
            <PlayIcon size={22} />
          </span>
          <span>برای پخش کلیک کنید</span>
        </div>
      ) : null}
    </div>
  );
}
