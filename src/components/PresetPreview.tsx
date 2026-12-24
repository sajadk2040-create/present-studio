/**
 * پیش‌نمایشِ زندهٔ قالب‌ها پیش از درج (۲٫۶٫۰).
 *
 * خواستهٔ کاربر: «این نمونه‌ها را به صورتِ پیش‌نمایش باشد تا کاربر قبل از درج
 * نمونه را ببیند».
 *
 * راه‌حل: همان رندررِ اصلی برنامه روی یک بومِ کوچک، با همان صحنه‌هایی که کارت
 * می‌سازد. یعنی چیزی که می‌بینی دقیقاً همان چیزی است که درج می‌شود — نه یک
 * تصویرِ تزئینی. پوسته، رنگِ لهجه و نسبتِ تصویرِ همان سبک هم روی پیش‌نمایش
 * می‌نشیند تا کاربر پیش از درج ببیند رنگ‌بندی چه حالی دارد.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CloseIcon } from './icons';
import { StageRenderer } from '../lib/renderer';
import { sceneSpans, totalDuration, toFa } from '../lib/timeline';
import { aspectDef, normalizeAspect } from '../lib/aspect';
import { applyProjectTheme } from '../lib/projectTheme';
import type { Preset } from '../lib/presets';
import type { Project } from '../types';

interface PresetPreviewProps {
  preset: Preset;
  /** پروژهٔ فعلی؛ فقط به‌عنوانِ پایه (برند، متن‌ها، تنظیمات) استفاده می‌شود */
  base: Project;
  onClose: () => void;
  onInsert: () => void;
}

export function PresetPreview({ preset, base, onClose, onInsert }: PresetPreviewProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<StageRenderer | null>(null);
  const timeRef = useRef(0);
  const playingRef = useRef(true);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const aspect = normalizeAspect(preset.aspect ?? base.aspect);
  const ratio = aspectDef(aspect).ratio;

  /** پروژهٔ موقتِ پیش‌نمایش: همان صحنه‌های قالب + پوسته و لهجهٔ همان سبک */
  const project = useMemo<Project>(() => {
    const next: Project = {
      ...base,
      scenes: preset.build(),
      aspect,
      ...(preset.theme ? { theme: preset.theme } : {}),
      ...(preset.accent ? { accent: preset.accent } : {}),
      narration: { ...base.narration, enabled: false, captions: false },
      beats: undefined,
      markers: [],
      watermark: false,
    };
    return preset.theme || preset.accent
      ? applyProjectTheme(next, next.theme, preset.accent)
      : next;
  }, [base, preset, aspect]);

  const spans = useMemo(() => sceneSpans(project), [project]);
  const total = useMemo(() => Math.max(0.5, totalDuration(spans)), [spans]);
  const sceneIndex = useMemo(() => {
    const index = spans.findIndex((span) => time >= span.start && time < span.end);
    return index < 0 ? Math.max(0, spans.length - 1) : index;
  }, [spans, time]);

  /*
   * اندازهٔ بوم (۲٫۷٫۰): هم عرضِ کادر و هم **سقفِ ارتفاع** را می‌شمارد.
   * ایرادِ کاربر: «اندازهٔ تصویر خیلی بزرگ‌تر از محتواست». دلیلش این بود که
   * ارتفاع فقط از عرض می‌آمد، پس قالبِ ۹:۱۶ تا ۱۵۰۰ پیکسل قد می‌کشید و پنجره
   * را می‌ترکاند. حالا از هر دو سو محدود می‌شود و بوم وسط‌چین می‌نشیند.
   */
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const maxH = Math.max(240, Math.min(window.innerHeight * 0.56, 560));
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

  /* حلقهٔ پخش: هر فریم با رندررِ اصلی کشیده می‌شود */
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
        renderer?.draw(project, spans, timeRef.current);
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
  }, [project, spans, total, size, aspect]);

  /* Esc = بستن */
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

  const scrub = (value: number) => {
    timeRef.current = value;
    setTime(value);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-preview"
        role="dialog"
        aria-modal="true"
        aria-label={`پیش‌نمایشِ ${preset.name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>پیش‌نمایش — {preset.name}</h2>
            <p>
              همان صحنه‌هایی که درج می‌شوند، با پوسته و رنگِ همین سبک. هیچ چیزی در پروژه
              عوض نمی‌شود تا «درج کن» را نزنی.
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
              onChange={(event) => scrub(Number(event.target.value))}
              aria-label="جابه‌جایی در پیش‌نمایش"
            />
            <span className="preset-preview-time">
              صحنهٔ {toFa(sceneIndex + 1)} از {toFa(spans.length)} · {toFa(Math.round(time))} از{' '}
              {toFa(Math.round(total))} ثانیه
            </span>
          </div>

          <div className="preset-preview-meta">
            {preset.styleName ? (
              <span className="preset-badge preset-badge-style">{preset.styleName}</span>
            ) : null}
            {preset.aspect ? (
              <span className="preset-badge preset-badge-soft">{aspectDef(aspect).label}</span>
            ) : null}
            <span className="preset-preview-usage">{preset.usage}</span>
          </div>

          <ul className="preset-preview-caps">
            {(preset.capabilities ?? []).slice(0, 4).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <div className="preset-preview-actions">
            <button type="button" className="preset-preview-insert" onClick={onInsert}>
              درج کن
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
