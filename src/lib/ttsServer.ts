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
  /** توضیح کوتاه لحن/کاربرد صدا */
  detail?: string | null;
  /** شدت احساس پیشنهادی این صدا */
  exaggeration?: number | null;
  /** نمونه‌ی مرجع صدا در سرور آماده است */
  ready?: boolean;
}

export interface ServerHealth {
  ok: boolean;
  ready: boolean;
  kind: string | null;
  device: string | null;
  model: string | null;
  error: string | null;
  voices: ServerVoice[];
  /** آدرسی که واقعاً پاسخ داد (ممکن است با آدرس واردشده فرق کند) */
  resolvedUrl?: string | null;
  /** هشدارهای محیطی، مثلاً باز بودن برنامه روی https */
  note?: string | null;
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

/**
 * نسخه‌های جایگزین آدرس:
 *  ۱) پروکسی هم‌مبدأ (`/tts-server`) — در پیش‌نمایش چت که مرورگر به ۱۲۷٫۰٫۰٫۱
 *     رایانه‌ی کاربر دسترسی ندارد، و در حالت توسعه که vite پروکسی می‌کند.
 *  ۲) آدرس خودِ تنظیمات، ۳) swap بین localhost و 127.0.0.1.
 */
function candidateUrls(url: string): string[] {
  const base = normalizeServerUrl(url);
  const urls: string[] = [];
  if (typeof window !== 'undefined' && window.location?.origin) {
    urls.push(`${window.location.origin}/tts-server`);
  }
  urls.push(base);
  try {
    const parsed = new URL(base);
    const alt = new URL(base);
    alt.hostname = parsed.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    urls.push(alt.toString().replace(/\/+$/, ''));
  } catch {
    /* آدرس نامعتبر */
  }
  return [...new Set(urls)];
}

function environmentNote(base: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const target = new URL(base);
    if (window.location.protocol === 'https:' && target.protocol === 'http:') {
      return 'برنامه روی https باز است و مرورگر ممکن است درخواست به سرور محلی http را مسدود کند. اگر وصل نشد، برنامه را محلی (http://localhost:5173) باز کنید یا سرور را با گواهی/https اجرا کنید.';
    }
  } catch {
    return null;
  }
  return null;
}

async function probe(base: string, timeoutMs: number): Promise<ServerHealth> {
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
      resolvedUrl: base,
      note: environmentNote(base),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServer(
  url: string,
  timeoutMs = 8000,
): Promise<ServerHealth> {
  const candidates = candidateUrls(url);
  let lastError = 'سرور پاسخ نداد.';
  for (const base of candidates) {
    try {
      return await probe(base, timeoutMs);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        lastError = 'پاسخی از سرور نیامد (زمان تمام شد).';
      } else if (error instanceof Error && error.message.startsWith('HTTP')) {
        lastError = `سرور پاسخ داد ولی خطا برگرداند (${error.message}).`;
      } else {
        lastError =
          'به سرور وصل نشد: یا اجرا نشده، یا پورت/آدرس فرق دارد، یا مرورگر درخواست را مسدود کرده است.';
      }
    }
  }
  return {
    ...serverStatus(),
    error: lastError,
    resolvedUrl: null,
    note: environmentNote(normalizeServerUrl(url)),
  };
}

/**
 * همه‌ی نمونه‌صداهای کاتالوگ مدل را در سرور آماده می‌کند
 * (`GET /voices?download=1`). فایل‌ها یک‌بار دانلود و کنار سرور ذخیره می‌شوند.
 */
export async function prepareVoices(
  url: string,
  timeoutMs = 120_000,
): Promise<{ voices: ServerVoice[]; error: string | null }> {
  const candidates = candidateUrls(url);
  let lastError = 'سرور پاسخ نداد.';
  for (const base of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${base}/voices?download=1`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (!response.ok) {
        lastError = `سرور خطا برگرداند (HTTP ${response.status}).`;
        continue;
      }
      const data = (await response.json()) as { voices?: ServerVoice[] };
      return { voices: data.voices ?? [], error: null };
    } catch (error) {
      clearTimeout(timer);
      lastError =
        error instanceof DOMException && error.name === 'AbortError'
          ? 'آماده‌سازی صداها زمان‌بر شد؛ چند لحظه بعد دوباره بزنید.'
          : 'آماده‌سازی صداها ممکن نشد (سرور یا اینترنت سرور).';
    }
  }
  return { voices: [], error: lastError };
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

/** آیا این جمله از قبل ساخته و کش شده است؟ (برای پیش‌ساخت صدا) */
export function hasSpeechCache(url: string, text: string, options: SpeakOptions = {}): boolean {
  return cache.has(cacheKey(normalizeServerUrl(url), text, options));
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

  const payload = JSON.stringify({
    text,
    voice: options.voice ?? null,
    exaggeration: options.exaggeration ?? 0.5,
    cfg_weight: options.cfgWeight ?? 0.5,
    temperature: options.temperature ?? 0.6,
  });
  // اولین آدرسی که پاسخ HTTP بدهد استفاده می‌شود (پروکسی هم‌مبدأ اول است)
  let response: Response | null = null;
  let lastNetworkError: unknown = null;
  for (const candidate of candidateUrls(base)) {
    try {
      response = await fetch(`${candidate}/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      break;
    } catch (error) {
      lastNetworkError = error;
    }
  }
  if (!response) {
    throw new Error(
      lastNetworkError instanceof Error ? lastNetworkError.message : 'سرور گفتار در دسترس نیست.',
    );
  }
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
  if (cache.size > 400) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return blob;
}

/** پاک‌کردن کش (مثلاً وقتی تنظیمات صدا عوض می‌شود) */
export function clearSpeechCache(): void {
  cache.clear();
}
