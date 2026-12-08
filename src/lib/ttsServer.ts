/**
 * کلاینت سرور محلی گفتار فارسی (Chatterbox).
 *
 * سرور در `tools/chatterbox/server.py` است و روی رایانه‌ی کاربر اجرا می‌شود؛
 * برنامه فقط متن می‌فرستد و WAV می‌گیرد. خروجی در حافظه کش می‌شود تا در
 * پخش دوباره و گرفتن خروجی، دوباره ساخته نشود.
 */

export interface ServerVoice {
  id: string;
  label: string;
}

export interface ServerHealth {
  ok: boolean;
  ready: boolean;
  kind: string | null;
  device: string | null;
  model: string | null;
  error: string | null;
  voices: ServerVoice[];
}

export interface SpeakOptions {
  voice?: string | null;
  exaggeration?: number;
  temperature?: number;
  cfgWeight?: number;
}

export const DEFAULT_TTS_SERVER = 'http://127.0.0.1:8765';

const cache = new Map<string, Blob>();

export function normalizeServerUrl(url: string | undefined | null): string {
  const value = (url || DEFAULT_TTS_SERVER).trim();
  return value.replace(/\/+$/, '');
}

export function serverStatus(): ServerHealth {
  return {
    ok: false,
    ready: false,
    kind: null,
    device: null,
    model: null,
    error: null,
    voices: [],
  };
}

export async function checkServer(
  url: string,
  timeoutMs = 8000,
): Promise<ServerHealth> {
  const base = normalizeServerUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${base}/health`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as Partial<ServerHealth>;
    return {
      ok: true,
      ready: Boolean(data.ready),
      kind: data.kind ?? null,
      device: data.device ?? null,
      model: data.model ?? null,
      error: data.error ?? null,
      voices: Array.isArray(data.voices) ? data.voices : [],
    };
  } catch (error) {
    const message =
      error instanceof DOMException && error.name === 'AbortError'
        ? 'پاسخی از سرور نیامد (زمان تمام شد).'
        : 'به سرور گفتار وصل نشد. مطمئن شوید server.py در حال اجراست.';
    return { ...serverStatus(), error: message };
  } finally {
    clearTimeout(timer);
  }
}

function cacheKey(base: string, text: string, options: SpeakOptions): string {
  return [
    base,
    text,
    options.voice ?? '',
    options.exaggeration ?? 0.5,
    options.temperature ?? 0.6,
    options.cfgWeight ?? 0.5,
  ].join('|');
}

/** ساخته‌شده در حافظه کش می‌شود */
export async function synthesize(
  url: string,
  text: string,
  options: SpeakOptions = {},
): Promise<Blob> {
  const base = normalizeServerUrl(url);
  const key = cacheKey(base, text, options);
  const hit = cache.get(key);
  if (hit) return hit;

  const response = await fetch(`${base}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      voice: options.voice ?? null,
      exaggeration: options.exaggeration ?? 0.5,
      cfg_weight: options.cfgWeight ?? 0.5,
      temperature: options.temperature ?? 0.6,
    }),
  });
  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      /* پاسخ JSON نبود */
    }
    throw new Error(detail);
  }
  const blob = await response.blob();
  cache.set(key, blob);
  if (cache.size > 80) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return blob;
}

/** پاک‌کردن کش (مثلاً وقتی تنظیمات صدا عوض می‌شود) */
export function clearSpeechCache(): void {
  cache.clear();
}
