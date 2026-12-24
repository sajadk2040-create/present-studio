/**
 * پیش‌نمایشِ زندهٔ سبکِ پروژه پیش از اعمال (۲٫۳۳٫۰).
 *
 * خواستهٔ کاربر: پیش از زدنِ «اعمال»، ببیند ظاهر چطور عوض می‌شود. پیش‌تر کلیک
 * روی سبک بی‌درنگ روی کلِ پروژه می‌نشست و تنها راهِ برگشت، اعمالِ دوبارهٔ سبکِ
 * قبلی بود.
 *
 * راه‌حل: همان رندررِ اصلی روی یک بومِ کوچک، با **همین پروژه** و همان
 * صحنه‌ها؛ فقط لایهٔ ظاهر (`applyProjectStyle`) روی نسخهٔ موقت می‌نشیند. تا
 * «اعمال کن» زده نشود، `project` دست نمی‌خورد. دکمهٔ «نگه دار: قبل» هم اجازه
 * می‌دهد همان لحظه با ظاهرِ فعلی مقایسه شود.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CloseIcon } from './icons';
import { StageRenderer } from '../lib/renderer';
import { sceneSpans, totalDuration, toFa } from '../lib/timeline';
import { aspectDef, normalizeAspect } from '../lib/aspect';
import { applyProjectStyle, describeProjectStyle, type ProjectStyle } from '../lib/projectStyle';
import { themeSpec } from '../lib/themes';
import type { Project } from '../types';

/** فاصلهٔ زمانیِ شروعِ پیش‌نمایش از ابتدای صحنهٔ انتخابی */
export const STYLE_PREVIEW_LEAD = 0.45;

interface StylePreviewProps {
  style: ProjectStyle;
  /** پروژهٔ فعلی؛ دست‌نخورده می‌ماند */
  project: Project;
  /** ثانیهٔ شروعِ پیش‌نمایش (معمولاً ابتدای صحنهٔ انتخابی) */
  startTime?: number;
  onClose: () => void;
  onApply: () => void;
}

export function StylePreview({ style, project, startTime = 0, onClose, onApply }: StylePreviewProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<StageRenderer | null>(null);
  const timeRef = useRef(startTime);
  const playingRef = useRef(true);
  const compareRef = useRef(false);
  const [playing, setPlaying] = useState(true);
  const [compare, setCompare] = useState(false);
  const [time, setTime] = useState(startTime);
  const [size, setSize] = useState({ w: 0, h: 0 });

  /** نسخهٔ موقت: همان پروژه با ظاهرِ سبک — هیچ‌چیز ذخیره نمی‌شود */
  const previewProject = useMemo(() => applyProjectStyle(project, style), [project, style]);
  const aspect = normalizeAspect(previewProject.aspect);
  const ratio = aspectDef(aspect).ratio;
  const spans = useMemo(() => sceneSpans(previewProject), [previewProject]);
  const total = useMemo(() => Math.max(0.5, totalDuration(spans)), [spans]);

  const sceneIndex = useMemo(() => {
    const index = spans.findIndex((span) => time >= span.start && time < span.end);
    return index < 0 ? Math.max(0, spans.length - 1) : index;
  }, [spans, time]);

  /* اندازهٔ بوم: از عرضِ کادر و سقفِ ارتفاع، مثلِ پیش‌نمایشِ قالب‌ها */
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const maxH = Math.max(240, Math.min(window.innerHeight * 0.54, 520));
      const width = Math.max(200, Math.min(box.clientWidth || 720, Math.round(maxH * ratio)));
      setSize({ w: width, h: Math.round(width / ratio) });
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(box);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ratio]);

  /* حلقهٔ پخش */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.w) return;
    let renderer = rendererRef.current;
    if (!renderer) {
      try {
        renderer = new StageRenderer(canvas, null, { tileMode: 'plain' });
      } catch {
        return;
      }
      rendererRef.current = renderer;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.resize(size.w, size.h, dpr);
    renderer.setAspect(aspect);

    let raf = 0;
    let last = performance.now();
    let lastSync = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        timeRef.current = (timeRef.current + dt) % total;
      }
      try {
        renderer?.draw(compareRef.current ? project : previewProject, spans, timeRef.current);
      } catch {
        /* خطای یک فریم نباید پیش‌نمایش را ببندد */
      }
      if (now - lastSync > 130) {
        lastSync = now;
        setTime(timeRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [previewProject, project, spans, total, size, aspect]);

  /* Esc = بستن، فاصله = توقف/پخش */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === ' ') {
        event.preventDefault();
        playingRef.current = !playingRef.current;
        setPlaying(playingRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggle = () => {
    playingRef.current = !playingRef.current;
    setPlaying(playingRef.current);
  };

  const holdCompare = (on: boolean) => {
    compareRef.current = on;
    setCompare(on);
  };

  const tone = themeSpec(style.theme);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-preview"
        role="dialog"
        aria-modal="true"
        aria-label={`پیش‌نمایشِ سبکِ ${style.name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>پیش‌نمایش — {style.name}</h2>
            <p>
              ظاهرِ سبک روی همین پروژه، پیش از اعمال. متن، صحنه‌ها و رسانه دست نمی‌خورند؛
              تا «اعمال کن» را نزنی هیچ‌چیز ذخیره نمی‌شود.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body preset-preview-body">
          <div className="preset-preview-frame" ref={boxRef}>
            <canvas
              ref={canvasRef}
              className="preset-preview-canvas"
              style={size.w ? { width: `${size.w}px`, height: `${size.h}px` } : undefined}
              aria-hidden="true"
            />
            {compare ? <span className="style-preview-flag">قبل</span> : null}
          </div>

          <div className="preset-preview-bar">
            <button type="button" className="preset-preview-play" onClick={toggle}>
              {playing ? 'توقف' : 'پخش'}
            </button>
            <input
              className="preset-preview-range"
              type="range"
              min={0}
              max={Math.round(total * 10) / 10}
              step={0.1}
              value={Math.min(time, total)}
              onChange={(event) => {
                const value = Number(event.target.value);
                timeRef.current = value;
                setTime(value);
              }}
              aria-label="جابه‌جایی در پیش‌نمایش"
            />
            <span className="preset-preview-time">
              صحنهٔ {toFa(sceneIndex + 1)} از {toFa(spans.length)} · {toFa(Math.round(time))} از{' '}
              {toFa(Math.round(total))} ثانیه
            </span>
          </div>

          <div className="preset-preview-meta">
            <span
              className="preset-badge preset-badge-style"
              style={{ borderColor: style.accent, color: style.accent }}
            >
              {tone.label}
            </span>
            <span className="preset-badge preset-badge-soft">{aspectDef(aspect).label}</span>
            <span className="preset-preview-usage">{describeProjectStyle(style)}</span>
          </div>

          <div className="preset-preview-actions">
            <button
              type="button"
              className="preset-preview-insert"
              onClick={onApply}
              title="همین حالا روی کلِ پروژه اعمال می‌شود"
            >
              اعمال کن
            </button>
            <button
              type="button"
              className="preset-preview-cancel"
              onPointerDown={() => holdCompare(true)}
              onPointerUp={() => holdCompare(false)}
              onPointerLeave={() => holdCompare(false)}
              onPointerCancel={() => holdCompare(false)}
              title="تا نگه داری، ظاهرِ فعلیِ پروژه را می‌بینی"
            >
              نگه دار: قبل
            </button>
            <button type="button" className="preset-preview-cancel" onClick={onClose}>
              بستن
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
