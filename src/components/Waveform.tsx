import { useEffect, useRef, useState } from 'react';

/**
 * شکل موج صدا روی نوار زمان (از ۱٫۸۵٫۰).
 *
 * فایل صوتی یک بار در مرورگر خوانده می‌شود، به چند صد «قله» خلاصه می‌شود و
 * در حافظه می‌ماند؛ بعد هر بار فقط همان قله‌ها برای بازه‌ی دلخواه کشیده
 * می‌شوند. اگر مرورگر کدک را نشناسد یا فایل در دسترس نباشد، خط صاف می‌ماند
 * و چیزی نمی‌شکند.
 */

interface Peaks {
  values: Float32Array;
  duration: number;
}

const CACHE_LIMIT = 12;
const cache = new Map<string, Peaks | null>();
let audioContext: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor: typeof AudioContext | undefined =
    typeof AudioContext !== 'undefined' ? AudioContext : undefined;
  if (!Ctor) return null;
  if (!audioContext) audioContext = new Ctor();
  return audioContext;
}

/**
 * خلاصه‌کردن کانال‌های صدا به «قله» در هر خانه. خالص و قابل تست، بدون
 * نیاز به AudioContext.
 */
export function peaksFromChannels(
  channels: ArrayLike<number>[],
  buckets = 600,
): Float32Array {
  const values = new Float32Array(Math.max(1, buckets));
  const length = channels.reduce((max, channel) => Math.max(max, channel.length), 0);
  if (!length) return values;
  const step = Math.max(1, Math.floor(length / values.length));
  for (let bucket = 0; bucket < values.length; bucket += 1) {
    const start = bucket * step;
    const end = Math.min(length, start + step);
    let peak = 0;
    for (const data of channels.slice(0, 2)) {
      for (let i = start; i < end; i += 1) {
        const value = Math.abs(data[i] ?? 0);
        if (value > peak) peak = value;
      }
    }
    values[bucket] = peak;
  }
  return values;
}

function peaksFromBuffer(buffer: AudioBuffer, buckets = 600): Peaks {
  const channels: Float32Array[] = [];
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    channels.push(buffer.getChannelData(channel));
  }
  return { values: peaksFromChannels(channels, buckets), duration: buffer.duration };
}

async function loadPeaks(src: string): Promise<Peaks | null> {
  if (cache.has(src)) return cache.get(src) ?? null;
  const ctx = context();
  if (!ctx) return null;
  try {
    const response = await fetch(src);
    const data = await response.arrayBuffer();
    const buffer = await ctx.decodeAudioData(data);
    const peaks = peaksFromBuffer(buffer);
    if (cache.size >= CACHE_LIMIT) {
      const first = cache.keys().next().value;
      if (first) cache.delete(first);
    }
    cache.set(src, peaks);
    return peaks;
  } catch {
    cache.set(src, null);
    return null;
  }
}

export function Waveform({
  src,
  from,
  to,
  className,
  height = 16,
}: {
  src: string;
  /** ثانیه‌ی شروع داخل فایل */
  from: number;
  /** ثانیه‌ی پایان داخل فایل */
  to: number;
  className?: string;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [peaks, setPeaks] = useState<Peaks | null>(() => cache.get(src) ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) return;
    let alive = true;
    void loadPeaks(src).then((loaded) => {
      if (!alive) return;
      setPeaks(loaded);
      if (!loaded) setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const width = canvas.clientWidth || 1;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!peaks || peaks.values.length === 0) return;
    const accent = getComputedStyle(canvas).getPropertyValue('--accent').trim() || '#5eead4';
    const start = Math.max(0, Math.min(from, peaks.duration));
    const end = Math.max(start + 0.01, Math.min(to, peaks.duration));
    const span = end - start;
    const bars = Math.min(peaks.values.length, Math.max(8, Math.round(width / 2)));
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.85;
    for (let bar = 0; bar < bars; bar += 1) {
      const ratio = bar / bars;
      const at = start + span * ratio;
      const index = Math.min(
        peaks.values.length - 1,
        Math.max(0, Math.round((at / Math.max(0.001, peaks.duration)) * peaks.values.length)),
      );
      const peak = peaks.values[index];
      const barHeight = Math.max(1, peak * (height - 2));
      const x = width - (bar + 1) * (width / bars);
      ctx.fillRect(x, (height - barHeight) / 2, Math.max(1, width / bars - 1), barHeight);
    }
  }, [peaks, from, to, height]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ height, width: '100%', display: 'block' }}
      aria-hidden="true"
      data-failed={failed ? 'true' : undefined}
    />
  );
}
