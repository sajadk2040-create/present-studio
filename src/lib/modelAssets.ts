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
