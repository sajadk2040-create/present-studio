/**
 * دارایی‌های اجراییِ مدل گفتار، از دامنهٔ خودِ برنامه (۲٫۱٫۳۲).
 *
 * گزارش کاربر: «فایل‌های مدل در مرورگر هستند ولی خواندن با آن‌ها کار نکرد».
 * علتش خودِ مدل نبود: کتابخانه برای اجرای مدل، `onnxruntime-web` را از
 * `cdnjs.cloudflare.com` و فونمایزرِ `piper_phonemize` را از
 * `cdn.jsdelivr.net` می‌گیرد. اگر شبکه یکی از این دو را ببندد، هر جمله خطا
 * می‌دهد و برنامه به گفتارِ رباتیکِ مرورگر می‌افتد — همان چیزی که از ابتدا
 * شنیده می‌شد.
 *
 * این ماژول همان دو نشانی را به فایل‌های محلی (`/model-assets/…`) نگاشت
 * می‌کند. فایل‌ها با `npm run tts:assets` (و خودکار پیش از dev/build) از
 * `node_modules` کپی می‌شوند؛ اگر نبودند، همان نشانیِ اصلی دست‌نخورده می‌ماند.
 */

/** نام‌هایی که `scripts/sync-model-assets.mjs` کنارِ برنامه می‌گذارد */
export const RUNTIME_ASSET_FILES = [
  'ort-wasm-simd.wasm',
  'ort-wasm-simd-threaded.wasm',
  'piper_phonemize.wasm',
  'piper_phonemize.data',
] as const;

/** میزبان‌هایی که کتابخانه از آن‌ها داراییِ اجرایی می‌گیرد */
const RUNTIME_HOSTS = /^https?:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//i;

/** برچسبِ فارسیِ هر دارایی؛ پیام‌های خطا باید بگویند کدام فایل نیامد (۲٫۱٫۳۵) */
export const RUNTIME_ASSET_LABELS: Record<string, string> = {
  'ort-wasm-simd.wasm': 'هستهٔ ONNX',
  'ort-wasm-simd-threaded.wasm': 'هستهٔ ONNX (چندنخی)',
  'piper_phonemize.wasm': 'فونمایزر',
  'piper_phonemize.data': 'دادهٔ فونمایزر',
};

/** نشانیِ محلیِ یک دارایی در همین برنامه */
export function runtimeAssetUrl(name: string, base = '/'): string {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  const relative = `${prefix}model-assets/${name}`;
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      return new URL(relative, document.baseURI).href;
    } catch {
      return relative;
    }
  }
  return relative;
}

export interface AssetProgress {
  /** نامِ فایل (همان کلیدِ `RUNTIME_ASSET_FILES`) */
  file: string;
  /** برچسبِ فارسی برای نمایش */
  label: string;
  index: number;
  count: number;
  /** درصدِ کلِ چهار فایل (۰ تا ۱۰۰) */
  percent: number;
}

export interface WarmAssetOptions {
  base?: string;
  /** اگر این مدت هیچ بایتی نرسید، همان فایل رها و خطا می‌شود (میلی‌ثانیه) */
  stallMs?: number;
  onProgress?: (progress: AssetProgress) => void;
}

/**
 * دارایی‌های اجرایی را از دامنهٔ خودِ برنامه پیش‌بارگذاری می‌کند (۲٫۱٫۳۵).
 *
 * گزارش کاربر: «گام ۲ · بارگذاری موتور گفتار · ۹۰٪ — در این‌جا ماند». یعنی
 * بارگذاریِ موتور بی‌پاسخ می‌ماند و هیچ نشانه‌ای نبود که کدام تکه گیر کرده.
 * کتابخانه فایل‌ها را خودش (از مسیرِ نگاشت‌شده) می‌گیرد ولی هر خطای آن‌جا در
 * یک Promise بی‌پایان گم می‌شود؛ این‌جا همان چهار فایل پیش از موتور گرفته
 * می‌شوند تا (۱) درصدِ واقعی از بایت‌ها داشته باشیم و (۲) اگر فایلی نبود یا
 * شبکه قفل شد، پیام نامِ همان فایل و علتش را بگوید.
 *
 * در محیطِ بدونِ مرورگر (آزمون‌ها) بی‌اثر است.
 */
export async function warmRuntimeAssets(options: WarmAssetOptions = {}): Promise<void> {
  if (typeof document === 'undefined' || typeof fetch !== 'function') return;
  const stallMs = options.stallMs ?? 20_000;
  const count = RUNTIME_ASSET_FILES.length;
  for (let index = 0; index < count; index += 1) {
    const file = RUNTIME_ASSET_FILES[index];
    const label = RUNTIME_ASSET_LABELS[file] ?? file;
    const url = runtimeAssetUrl(file, options.base ?? '/');
    await fetchAsset(url, label, stallMs, (fraction) => {
      options.onProgress?.({
        file,
        label,
        index,
        count,
        percent: Math.min(100, Math.round(((index + fraction) / count) * 100)),
      });
    });
    options.onProgress?.({ file, label, index, count, percent: Math.round(((index + 1) / count) * 100) });
  }
}

/** گرفتنِ یک فایل با نمایشِ سهمِ همان فایل و سقفِ زمانیِ بی‌پیشرفتی */
async function fetchAsset(
  url: string,
  label: string,
  stallMs: number,
  onFraction: (fraction: number) => void,
): Promise<void> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const arm = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), stallMs);
  };
  arm();
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) {
      throw new Error(
        `فایلِ «${label}» از دامنهٔ خودِ برنامه نیامد (HTTP ${response.status}) — ${url}`,
      );
    }
    const total = Number(response.headers.get('Content-Length') ?? 0) || 0;
    if (!response.body) {
      const blob = await response.blob();
      onFraction(1);
      if (blob.size === 0) throw new Error(`فایلِ «${label}» خالی آمد — ${url}`);
      return;
    }
    const reader = response.body.getReader();
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        loaded += value.byteLength;
        arm();
        onFraction(total > 0 ? Math.min(0.99, loaded / total) : 0.5);
      }
    }
    if (loaded === 0) throw new Error(`فایلِ «${label}» خالی آمد — ${url}`);
    onFraction(1);
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') {
      throw new Error(
        `فایلِ «${label}» در ${Math.round(stallMs / 1000)} ثانیه پیشرفتی نداشت — ${url}`,
      );
    }
    if (error instanceof Error && error.message.startsWith('فایلِ')) throw error;
    const detail = error instanceof Error ? error.message : String(error ?? '');
    throw new Error(`فایلِ «${label}» گرفته نشد${detail ? ` (${detail})` : ''} — ${url}`);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * نشانیِ محلی برای یک داراییِ اجرایی؛ اگر مربوط به ما نباشد `null`.
 *
 * فقط دو میزبانِ بالا و فقط نام‌های شناخته‌شده بازنویسی می‌شوند تا هیچ
 * درخواستِ دیگری دست‌کاری نشود.
 */
export function localRuntimeAsset(url: string, base = '/'): string | null {
  if (!url || !RUNTIME_HOSTS.test(url)) return null;
  const name = url.split('?')[0].split('#')[0].split('/').pop() ?? '';
  if (!(RUNTIME_ASSET_FILES as readonly string[]).includes(name)) return null;
  const prefix = base.endsWith('/') ? base : `${base}/`;
  const relative = `${prefix}model-assets/${name}`;
  /**
   * `base` معمولاً نسبی است (`./`)؛ نشانی نسبت به سند حل می‌شود تا در مسیرهای
   * تودرتو یا خروجیِ نسبی هم درست باشد.
   */
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      return new URL(relative, document.baseURI).href;
    } catch {
      return relative;
    }
  }
  return relative;
}
