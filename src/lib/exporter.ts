import type { Project, SceneSpan } from '../types';
import { STAGE_H, STAGE_W, StageRenderer, type ProvinceData } from './renderer';
import { splitSentences } from './timeline';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function pickVideoMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

export interface RecordOptions {
  project: Project;
  spans: SceneSpan[];
  provinces: ProvinceData | null;
  width: number;
  height: number;
  fps?: number;
  onProgress?: (ratio: number, seconds: number) => void;
  cancelled: () => boolean;
}

/**
 * ضبط ویدیوی ارائه از بوم رندر (بدون صدا).
 *
 * صدا از Web Speech API قابل ضبط در MediaStream نیست؛ بنابراین ویدیو بی‌صدا
 * ساخته می‌شود و برای نریشن، فایل زیرنویس SRT جداگانه خروجی می‌گیرید.
 */
export async function recordPresentation(options: RecordOptions): Promise<Blob> {
  const { project, spans, provinces, width, height, fps = 30 } = options;
  const total = spans.length ? spans[spans.length - 1].end : 0;
  if (!total) return Promise.reject(new Error('ارائه خالی است'));

  const mime = pickVideoMime();
  if (!mime) return Promise.reject(new Error('مرورگر شما از ضبط ویدیو پشتیبانی نمی‌کند.'));

  const canvas = document.createElement('canvas');
  const renderer = new StageRenderer(canvas, provinces);
  renderer.resize(width, height, 1);
  // تصاویر کتابخانه پیش از ضبط بارگذاری می‌شوند تا در فریم اول هم دیده شوند
  await renderer.preloadMedia(project);
  renderer.draw(project, spans, 0);

  const stream = canvas.captureStream(fps);
  const bitrate = Math.round(width * height * (fps / 30) * 0.22);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: Math.min(24_000_000, Math.max(2_000_000, bitrate)),
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };

  return new Promise<Blob>((resolve, reject) => {
    let frame = 0;
    let finished = false;
    let start = 0;

    const cleanup = () => {
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((track) => track.stop());
    };

    const fail = (error: unknown) => {
      if (finished) return;
      finished = true;
      cleanup();
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        /* بی‌اثر */
      }
      reject(error instanceof Error ? error : new Error('ضبط ویدیو ناموفق بود'));
    };

    recorder.onerror = () => fail(new Error('خطای ضبط ویدیو'));
    recorder.onstop = () => {
      cleanup();
      if (finished && !chunks.length) return;
      resolve(new Blob(chunks, { type: mime.split(';')[0] }));
    };

    recorder.start(250);

    const tick = (now: number) => {
      if (!start) start = now;
      if (options.cancelled()) {
        finished = true;
        cleanup();
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          /* بی‌اثر */
        }
        resolve(new Blob(chunks, { type: mime.split(';')[0] }));
        return;
      }
      const elapsed = Math.min(total, (now - start) / 1000);
      renderer.draw(project, spans, elapsed);
      options.onProgress?.(elapsed / total, elapsed);
      if (elapsed >= total) {
        // یک فریم پایانی برای اطمینان از ثبت آخرین صحنه
        renderer.draw(project, spans, total);
        window.setTimeout(() => {
          try {
            if (recorder.state !== 'inactive') recorder.stop();
          } catch (error) {
            fail(error);
          }
        }, 300);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });
}

export async function snapshotFrame(
  project: Project,
  spans: SceneSpan[],
  provinces: ProvinceData | null,
  time: number,
  width = 1920,
): Promise<Blob> {
  const height = Math.round((width * STAGE_H) / STAGE_W);
  const canvas = document.createElement('canvas');
  const renderer = new StageRenderer(canvas, provinces);
  renderer.resize(width, height, 1);
  await renderer.preloadMedia(project);
  renderer.draw(project, spans, time);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('ساخت تصویر ناموفق بود'));
    }, 'image/png');
  });
}

function srtTime(seconds: number): string {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const milli = ms % 1000;
  const pad = (v: number, n = 2) => String(v).padStart(n, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(milli, 3)}`;
}

/** زیرنویس SRT بر اساس زمان‌بندی تخمینی جمله‌های نریشن */
export function buildSrt(spans: SceneSpan[]): string {
  const cues: string[] = [];
  let index = 1;
  for (const span of spans) {
    const sentences = splitSentences(span.scene.narration);
    if (!sentences.length) continue;
    const chars = sentences.reduce((sum, s) => sum + s.length, 0) || 1;
    const usable = Math.max(1, span.duration - 0.9);
    let cursor = span.start + 0.4;
    for (const sentence of sentences) {
      const duration = Math.max(0.8, (sentence.length / chars) * usable);
      cues.push(
        `${index}\n${srtTime(cursor)} --> ${srtTime(cursor + duration)}\n${sentence}\n`,
      );
      index += 1;
      cursor += duration;
    }
  }
  return cues.join('\n');
}
