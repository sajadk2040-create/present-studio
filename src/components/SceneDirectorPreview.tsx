import { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, Scene } from '../types';
import { StageRenderer } from '../lib/renderer';
import { sceneSpans } from '../lib/timeline';
import { PauseIcon, PlayIcon } from './icons';

/** A real StageRenderer preview, not a second approximation of the director. */
export function SceneDirectorPreview({
  project,
  scene,
  initialTime = 0,
  onTimeChange,
}: {
  project: Project;
  scene: Scene;
  initialTime?: number;
  onTimeChange?: (time: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<StageRenderer | null>(null);
  const [time, setTime] = useState(initialTime);
  const [playing, setPlaying] = useState(false);
  const spans = useMemo(() => sceneSpans(project), [project]);
  const span = spans.find((entry) => entry.scene.id === scene.id);
  const duration = Math.max(0.1, span?.duration ?? scene.duration);

  // The Director panel uses this same scene-local clock for collection edits.
  // Notify on scrub and playback alike, not only on the range input event.
  useEffect(() => {
    onTimeChange?.(time);
  }, [time, onTimeChange]);

  const previewSize = project.aspect === 'vertical'
    ? { width: 360, height: 640 }
    : project.aspect === 'square'
      ? { width: 480, height: 480 }
      : { width: 640, height: 360 };

  useEffect(() => {
    if (time > duration) setTime(0);
  }, [duration, time]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      const delta = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      setTime((current) => {
        const next = current + delta;
        if (next >= duration) {
          window.setTimeout(() => setPlaying(false), 0);
          return 0;
        }
        return next;
      });
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [duration, playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !span) return;
    if (!rendererRef.current) {
      try {
        rendererRef.current = new StageRenderer(canvas, null, { tileMode: 'plain' });
      } catch {
        return;
      }
    }
    const renderer = rendererRef.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.resize(previewSize.width, previewSize.height, dpr);
    renderer.setAspect(project.aspect ?? 'wide');
    try {
      renderer.draw(project, spans, span.start + Math.min(time, duration));
    } catch {
      // A single malformed media frame should not unmount the editor.
    }
  }, [duration, project, span, spans, time]);

  if (!span) return null;
  return (
    <div className="scene-director-preview">
      <div className="scene-director-preview-head">
        <strong>پیش‌نمایش صحنه (همان موتور export)</strong>
        <button type="button" className="icon-btn" aria-label={playing ? 'توقف پیش‌نمایش director' : 'پخش پیش‌نمایش director'} onClick={() => setPlaying((value) => !value)}>
          {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="scene-director-preview-canvas"
        style={{ aspectRatio: project.aspect === 'vertical' ? '9 / 16' : project.aspect === 'square' ? '1 / 1' : '16 / 9' }}
        aria-label="پیش‌نمایش Scene Director"
      />
      <input
        className="range"
        type="range"
        min={0}
        max={duration}
        step={0.05}
        value={Math.min(time, duration)}
        onChange={(event) => { setPlaying(false); setTime(Number(event.target.value)); }}
        aria-label="scrub Scene Director"
      />
      <span className="field-hint" dir="ltr">{time.toFixed(2)} / {duration.toFixed(2)} s</span>
    </div>
  );
}
