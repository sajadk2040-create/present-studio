/**
 * حالت تمرین / پرزنتر — از ۱٫۶۹٫۰.
 *
 * موقع ارائه، گوینده به چیزی جز این نیاز ندارد: چندمین صحنه است، چقدر از
 * صحنه مانده، کل ارائه چقدر دیگر طول می‌کشد، یادداشت خودش، و صحنه‌ی بعد.
 * همه‌ی محاسبه‌ها اینجا و بدون network است تا هم روی صفحه‌ی دوم بی‌دردسر
 * باشد و هم قابل آزمون.
 */
import type { Project, Scene, SceneSpan } from '../types';
import { toFa } from './timeline';

export interface PresenterState {
  /** شماره‌ی صحنه‌ی جاری (۰-پایه) */
  index: number;
  /** تعداد صحنه‌ها */
  count: number;
  scene: Scene;
  next: Scene | null;
  /** ثانیه‌ی شروع/پایان این صحنه در کل ارائه */
  start: number;
  end: number;
  /** ثانیه‌ی سپری‌شده از این صحنه (۰..duration) */
  sceneElapsed: number;
  /** ثانیه‌ی مانده از این صحنه */
  sceneRemaining: number;
  /** پیشرفت صحنه (۰..۱) */
  sceneProgress: number;
  /** ثانیه‌ی سپری‌شده و مانده‌ی کل ارائه */
  elapsed: number;
  remaining: number;
  total: number;
  /** پیشرفت کل (۰..۱) */
  progress: number;
  /** یادداشت گوینده‌ی همین صحنه (خالی اگر نباشد) */
  notes: string;
  /** یادداشت صحنه‌ی بعد، برای آماده‌شدن */
  nextNotes: string;
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** «۰۱:۲۳» یا «۱:۰۲:۰۳»؛ همیشه با ارقام فارسی */
export function presenterClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  const body = `${pad(minutes)}:${pad(rest)}`;
  return toFa(hours ? `${hours}:${body}` : body);
}

/** «۳ از ۱۰» برای شمارنده‌ی صحنه */
export function presenterCounter(index: number, count: number): string {
  return `${toFa(Math.max(0, index) + 1)} از ${toFa(Math.max(0, count))}`;
}

/** کدام صحنه در این لحظه پخش می‌شود (بازه‌ی نیم‌باز [start, end)) */
export function sceneIndexAt(spans: SceneSpan[], time: number): number {
  if (!spans.length) return -1;
  const t = Number.isFinite(time) ? time : 0;
  for (let index = 0; index < spans.length; index += 1) {
    if (t < spans[index].end || index === spans.length - 1) return index;
  }
  return spans.length - 1;
}

/**
 * وضعیت پنل تمرین در این لحظه. اگر پروژه صحنه نداشته باشد `null` می‌دهد تا
 * فراخوان راحت بتواند پنل را نبندد.
 */
export function presenterState(
  project: Project,
  spans: SceneSpan[],
  time: number,
): PresenterState | null {
  const index = sceneIndexAt(spans, time);
  if (index < 0 || !spans[index]) return null;
  const span = spans[index];
  const start = span.start;
  const end = span.end;
  const duration = Math.max(0.001, end - start);
  const total = spans[spans.length - 1].end;
  const t = clamp(Number.isFinite(time) ? time : 0, 0, total);
  const next = spans[index + 1]?.scene ?? null;
  return {
    index,
    count: spans.length,
    scene: span.scene,
    next,
    start,
    end,
    sceneElapsed: clamp(t - start, 0, duration),
    sceneRemaining: clamp(end - t, 0, duration),
    sceneProgress: clamp((t - start) / duration),
    elapsed: t,
    remaining: Math.max(0, total - t),
    total,
    progress: total > 0 ? clamp(t / total) : 0,
    notes: (span.scene.notes ?? '').trim(),
    nextNotes: (next?.notes ?? '').trim(),
  };
}

/** صحنه‌هایی که تا پایان ارائه می‌آیند (برای فهرست نشانه‌ها)، حداکثر `limit` */
export function upcomingScenes(
  spans: SceneSpan[],
  time: number,
  limit = 3,
): Array<{ index: number; scene: Scene; at: number }> {
  const current = sceneIndexAt(spans, time);
  if (current < 0) return [];
  return spans
    .slice(current + 1, current + 1 + Math.max(0, limit))
    .map((span, offset) => ({ index: current + 1 + offset, scene: span.scene, at: span.start }));
}

/**
 * اگر یادداشت گوینده خالی باشد، پنل تمرین خالی نمی‌ماند: خلاصه‌ی صحنه
 * (زیرعنوان یا اولین مورد فهرست) را نشان می‌دهد.
 */
export function presenterFallbackLine(scene: Scene): string {
  const subtitle = (scene.subtitle ?? '').trim();
  if (subtitle) return subtitle;
  const title = (scene.title ?? '').trim();
  return title || 'یادداشتی برای این صحنه ثبت نشده است.';
}
