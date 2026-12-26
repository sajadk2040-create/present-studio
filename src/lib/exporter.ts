import { stripDiacritics } from 'fa-tts';
import type { Project, SceneSpan } from '../types';
import { STAGE_H, STAGE_W, StageRenderer, type ProvinceData } from './renderer';
import { normalizeAspect, sizeFor } from './aspect';
import { drawCover } from './coverRenderer';
import { clampCoverTime, coverFrameProject, type CoverStyle } from './cover';
import { spanIndexAt, splitSentences } from './timeline';
import { synthesize } from './ttsServer';
import { modelSpeechText } from './narration';
import { localTts } from './localTts';
import { audioWindow, normalizeAudioTrack } from './clip';
import { applyStemToBuffer } from './stem';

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
  /**
   * بزرگ‌نمایی لایه‌ی خواندنی (متن، کارت‌ها، زیرنویس) نسبت به پیش‌نمایش.
   * اگر داده نشود، برای خروجی‌های بزرگ‌تر از Full HD خودکار ۱٫۰۷ می‌شود.
   */
  uiScale?: number;
  onProgress?: (ratio: number, seconds: number) => void;
  cancelled: () => boolean;
}

/** مقیاس پیشنهادی لایه‌ی خواندنی برای یک ارتفاع خروجی */
export function autoUiScale(height: number): number {
  if (!Number.isFinite(height)) return 1;
  if (height >= 2000) return 1.1;
  if (height >= 1400) return 1.07;
  return 1;
}

/**
 * ضبط ویدیوی ارائه از بوم رندر.
 *
 * صدای Web Speech API قابل ضبط نیست، ولی اگر منبع صدا «سرور Chatterbox» باشد
 * نریشن هر صحنه پیش از ضبط ساخته و در همان زمان‌بندی روی ویدیو میکس می‌شود؛
 * پس ویدیوی خروجی صدا دارد. در حالت مرورگر، ویدیو بی‌صدا ساخته می‌شود و
 * فایل SRT جداگانه برای صداگذاری همراه آن است.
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
  renderer.setAspect(normalizeAspect(project.aspect));
  renderer.setUiScale(options.uiScale ?? autoUiScale(height));
  // تصاویر کتابخانه پیش از ضبط بارگذاری می‌شوند تا در فریم اول هم دیده شوند
  await renderer.preloadMedia(project);
  renderer.draw(project, spans, 0);

  const stream = canvas.captureStream(fps);

  const scheduleRef: { current: (() => void) | null } = { current: null };
  /**
   * مبدأ زمانی صدا در ضبط: برای هم‌گام‌کردن زیرنویس با صدای میکس‌شده.
   * اگر صدایی ساخته نشود، `null` می‌ماند و زیرنویس مثل قبل زمانی تخمینی می‌شود.
   */
  let audioOrigin: { startAt: number; buffers: Array<AudioBuffer | null> } | null = null;

  // نریشن سرور (Chatterbox): ساخت همه‌ی قطعه‌ها و میکس در استریم ضبط
  let audioCtx: AudioContext | null = null;
  let audioBuffers: Array<AudioBuffer | null> = [];
  let audioGain = 1;
  // صداگذاری: سرور Chatterbox یا مدل عصبی درون مرورگر (بدون سرور)
  const audioEngine = project.narration.engine;
  const canRecordAudio =
    project.narration.enabled && (audioEngine === 'server' || audioEngine === 'local');

  /**
   * صدای خود کلیپ‌ها (از ۱٫۷۸٫۰): تا پیش از این، ویدیوی خروجی فقط نریشن
   * داشت و صدای ویدیوی صحنه‌ی «کلیپ» شنیده نمی‌شد. حالا بایت‌های همان فایل
   * ویدیو خوانده و با آفست خودِ کلیپ در استریم ضبط میکس می‌شود.
   */
  type ClipAudio = { start: number; offset: number; duration: number; buffer: AudioBuffer; gain: number };
  const clipSources: Array<{
    span: SceneSpan;
    src: string;
    offset: number;
    /** ثانیه‌ی شروع روی خط زمان (با تأخیر لاین صدا) */
    start: number;
    length: number;
    gain: number;
    stem: ReturnType<typeof normalizeAudioTrack>['stem'];
  }> = [];
  spans.forEach((span) => {
    if (span.scene.kind !== 'clip') return;
    const clip = span.scene.clip;
    const track = normalizeAudioTrack(clip.audioTrack);
    // صدای جدا‌شده هم پخش می‌شود؛ فقط پنجره‌اش از لاین صدا می‌آید
    if ((!clip.audio && !track.detached) || !clip.mediaId) return;
    const media = (project.media ?? []).find((item) => item.id === clip.mediaId);
    if (!media || media.kind !== 'video') return;
    const window = audioWindow(clip, span.end - span.start);
    if (window.duration <= 0) return;
    clipSources.push({
      span,
      src: media.src,
      offset: Math.max(0, clip.offset ?? 0) + window.offset,
      start: span.start + window.start,
      length: window.duration,
      gain: window.gain,
      stem: track.stem,
    });
  });

  if (canRecordAudio || clipSources.length) {
    try {
      const Ctor: typeof AudioContext | undefined =
        typeof AudioContext !== 'undefined' ? AudioContext : undefined;
      if (Ctor) {
        audioCtx = new Ctor();
        await audioCtx.resume();
        audioGain = Math.min(1, Math.max(0, project.narration.volume));
        const buildBuffer = async (span: SceneSpan): Promise<AudioBuffer | null> => {
          /**
           * همان متنی که پخش به موتور می‌دهد (۲٫۱٫۳۸): متنِ دستی دست‌نخورده،
           * بقیه با همان آماده‌سازیِ پنل — پس خروجیِ ویدیو هم مثلِ پخش خوانده
           * می‌شود («کریدور شرق»، نه «کریدورِ شَرق»).
           */
          const text = modelSpeechText(span.scene, project.narration).trim();
          if (!text) return null;
          try {
            const blob =
              audioEngine === 'local'
                ? await localTts.synthesize(text)
                : await synthesize(project.narration.serverUrl, text, {
                    voice: project.narration.serverVoice,
                    exaggeration: project.narration.exaggeration,
                    temperature: project.narration.temperature,
                  });
            const data = await blob.arrayBuffer();
            return await audioCtx!.decodeAudioData(data);
          } catch {
            return null;
          }
        };
        if (audioEngine === 'local') {
          // مدل درون‌مرورگر تک‌نخی است؛ قطعه‌ها پشت سر هم ساخته می‌شوند
          const built: Array<AudioBuffer | null> = [];
          for (const span of spans) built.push(await buildBuffer(span));
          audioBuffers = built;
        } else {
          audioBuffers = await Promise.all(spans.map(buildBuffer));
        }
        // صدای کلیپ‌ها را هم پیش از ضبط رمزگشایی می‌کنیم
        const clipAudio: ClipAudio[] = [];
        for (const source of clipSources) {
          try {
            const response = await fetch(source.src);
            const data = await response.arrayBuffer();
            const decoded = await audioCtx.decodeAudioData(data);
            // کارائوکه/جداسازی روی خود صدا، پیش از میکس
            const buffer = applyStemToBuffer(audioCtx, decoded, source.stem);
            clipAudio.push({
              start: source.start,
              offset: source.offset,
              duration: source.length,
              buffer,
              gain: source.gain,
            });
          } catch {
            /* این فایل صدا ندارد یا مرورگر نتوانست بخواند؛ بقیه میکس می‌شوند */
          }
        }

        if (audioBuffers.some(Boolean) || clipAudio.length) {
          const destination = audioCtx.createMediaStreamDestination();
          stream.addTrack(destination.stream.getAudioTracks()[0]);
          const schedule = () => {
            if (!audioCtx) return;
            const ctx = audioCtx;
            const master = ctx.createGain();
            master.gain.value = audioGain;
            master.connect(destination);
            // ضبط و صدا باید از یک مبدا زمانی شروع شوند. تاخیر ثابتِ ۲۰۰
            // میلی‌ثانیه‌ای باعث می‌شد نریشن پس از تصویر شروع شود.
            const startAt = ctx.currentTime;
            if (audioBuffers.some(Boolean)) {
              audioOrigin = { startAt, buffers: audioBuffers };
            }
            spans.forEach((span, index) => {
              const buffer = audioBuffers[index];
              if (!buffer) return;
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(master);
              source.start(startAt + span.start);
            });
            // صدای ویدیوی کلیپ: از آفست تعیین‌شده تا پایان همان صحنه
            clipAudio.forEach((entry) => {
              if (entry.offset >= entry.buffer.duration) return;
              const source = ctx.createBufferSource();
              const gain = ctx.createGain();
              gain.gain.value = entry.gain;
              source.buffer = entry.buffer;
              source.connect(gain);
              gain.connect(master);
              const available = entry.buffer.duration - entry.offset;
              source.start(startAt + entry.start, entry.offset, Math.min(entry.duration, available));
            });
          };
          scheduleRef.current = schedule;
        } else {
          await audioCtx.close().catch(() => undefined);
          audioCtx = null;
        }
      }
    } catch {
      if (audioCtx) await audioCtx.close().catch(() => undefined);
      audioCtx = null;
    }
  }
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
    if (scheduleRef.current) {
      try {
        scheduleRef.current();
      } catch {
        /* صدا میکس نشد؛ ویدیو بی‌صدا ذخیره می‌شود */
      }
    }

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
      // جای واقعیِ خواندن را از فایل صوتیِ همان صحنه می‌گیریم (نه تخمین زمانی)،
      // تا کلمه‌ی روشن در ویدیوی خروجی همان کلمه‌ای باشد که شنیده می‌شود.
      if (audioOrigin && audioCtx) {
        const index = spanIndexAt(spans, Math.min(elapsed, total - 0.001));
        const buffer = audioOrigin.buffers[index];
        if (buffer && buffer.duration > 0.05) {
          const played = audioCtx.currentTime - (audioOrigin.startAt + spans[index].start);
          renderer.setSpeechCursor(played / buffer.duration);
        } else {
          renderer.setSpeechCursor(null);
        }
      } else {
        renderer.setSpeechCursor(null);
      }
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
  uiScale?: number,
  size?: { width: number; height: number },
): Promise<Blob> {
  // اندازه‌ی تصویر از نسبت پروژه می‌آید؛ اگر داده نشود، ۱۶:۹ مثل قبل
  const aspect = normalizeAspect(project.aspect);
  const target = size ?? {
    width,
    height: Math.round((width * STAGE_H) / STAGE_W),
  };
  const canvas = document.createElement('canvas');
  const renderer = new StageRenderer(canvas, provinces);
  renderer.resize(target.width, target.height, 1);
  renderer.setAspect(aspect);
  renderer.setUiScale(uiScale ?? autoUiScale(target.height));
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
    // صحنه‌ای که نریشنش خاموش است زیرنویس هم ندارد (۲٫۰٫۵۷)
    const sentences = span.scene.narrationOff ? [] : splitSentences(span.scene.narration);
    if (!sentences.length) continue;
    const chars = sentences.reduce((sum, s) => sum + s.length, 0) || 1;
    const usable = Math.max(1, span.duration - 0.9);
    let cursor = span.start + 0.4;
    for (const sentence of sentences) {
      const duration = Math.max(0.8, (sentence.length / chars) * usable);
      cues.push(
        `${index}\n${srtTime(cursor)} --> ${srtTime(cursor + duration)}\n${stripDiacritics(sentence)}\n`,
      );
      index += 1;
      cursor += duration;
    }
  }
  return cues.join('\n');
}


/* ---------------- کاور / تصویر شاخص (از ۱٫۷۰٫۰) ---------------- */

/** اندازه‌ی قاب کاور؛ ۱۰۸۰ در ضلع کوچک */
export function coverSize(style: CoverStyle): { width: number; height: number } {
  return sizeFor(normalizeAspect(style.aspect), 1080);
}

/**
 * یک فریم واقعی از صحنه را در بوم داده‌شده می‌کشد و بعد پرده و متن کاور را
 * رویش می‌گذارد. همان بوم در مودال پیش‌نمایش هم استفاده می‌شود.
 */
export async function drawCoverInto(
  canvas: HTMLCanvasElement,
  project: Project,
  spans: SceneSpan[],
  provinces: ProvinceData | null,
  style: CoverStyle,
  now: Date = new Date(),
): Promise<void> {
  const target = coverSize(style);
  canvas.width = target.width;
  canvas.height = target.height;
  const renderer = new StageRenderer(canvas, provinces);
  renderer.resize(target.width, target.height, 1);
  renderer.setAspect(normalizeAspect(style.aspect));
  renderer.setUiScale(autoUiScale(target.height));
  // فریم کاور بدون زیرنویس/واترمارک/نوار پیشرفت گرفته می‌شود
  const frameProject = coverFrameProject(project);
  await renderer.preloadMedia(frameProject);
  const total = spans.length ? spans[spans.length - 1].end : 0;
  renderer.draw(frameProject, spans, clampCoverTime(style.time, total));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawCover(ctx, project, style, target, now);
}

/** ساخت تصویر کاور به‌صورت Blob برای دانلود */
export async function renderCover(
  project: Project,
  spans: SceneSpan[],
  provinces: ProvinceData | null,
  style: CoverStyle,
  now: Date = new Date(),
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await drawCoverInto(canvas, project, spans, provinces, style, now);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('ساخت کاور ناموفق بود'));
      },
      style.format === 'jpeg' ? 'image/jpeg' : 'image/png',
      0.94,
    );
  });
}
