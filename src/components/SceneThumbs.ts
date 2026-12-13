import { useEffect, useMemo, useRef, useState } from 'react';
import type { Project, SceneSpan } from '../types';
import { StageRenderer, type ProvinceData } from '../lib/renderer';
import { normalizeAspect } from '../lib/aspect';

/**
 * تامبنیلِ زنده‌ی هر صحنه برای فهرستِ صحنه‌ها (۲٫۰٫۵۹).
 *
 * خواستهٔ کاربر: «اگر مثلِ پاورپوینت این قسمت تامبنیلِ همان صحنه باشد بهتره».
 * یک رندررِ کوچک و مشترک می‌سازیم و صحنه‌ها را یکی‌یکی روی یک بومِ ۳۲۰×۱۸۰
 * می‌کشیم و خروجی را به‌صورتِ dataURL نگه می‌داریم؛ بوم و رندرر فقط یک‌بار
 * ساخته می‌شوند تا فهرستِ ۱۷ صحنه‌ای کند نشود. اگر رندر ممکن نبود (محیطِ
 * بدونِ canvas یا خطای نقشه) خروجی خالی می‌ماند و فهرست همان پیش‌نمایشِ شماتیک
 * را نشان می‌دهد.
 */
export function useSceneThumbs(
  project: Project,
  spans: SceneSpan[],
  provinces: ProvinceData | null,
): Record<string, string> {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const rendererRef = useRef<StageRenderer | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  /** با هر تغییرِ محتوا/چیدمان، تامبنیل‌ها از نو ساخته می‌شوند (با debounce) */
  const signature = useMemo(
    () =>
      JSON.stringify({
        aspect: project.aspect,
        theme: project.theme,
        accent: project.accent,
        scenes: project.scenes.map((scene) => [
          scene.id,
          scene.kind,
          scene.title,
          scene.subtitle,
          scene.layout,
          scene.overlays?.length ?? 0,
        ]),
      }),
    [project.aspect, project.theme, project.accent, project.scenes],
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }
        const canvas = canvasRef.current;
        if (!rendererRef.current) {
          rendererRef.current = new StageRenderer(canvas, provinces);
        }
        const renderer = rendererRef.current;
        renderer.resize(320, 180, 1);
        renderer.setAspect(normalizeAspect(project.aspect));
        const next: Record<string, string> = {};
        spans.forEach((span) => {
          if (cancelled) return;
          // کمی جلوتر از شروع تا انیمیشنِ ورود تمام شده باشد
          const local = Math.min(span.duration - 0.05, Math.max(0.9, span.duration * 0.45));
          try {
            renderer.draw(project, spans, span.start + local);
            const url = canvas.toDataURL('image/jpeg', 0.62);
            if (url && url.length > 32) next[span.scene.id] = url;
          } catch {
            /* این صحنه رندر نشد؛ شماتیک نشان داده می‌شود */
          }
        });
        if (!cancelled) setThumbs(next);
      } catch {
        /* کلِ تامبنیل در دسترس نیست */
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, spans]);

  return thumbs;
}
