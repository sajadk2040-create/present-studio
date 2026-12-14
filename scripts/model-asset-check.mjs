/**
 * آزمونِ «دارایی‌های اجراییِ مدل از دامنهٔ خودِ برنامه» (۲٫۱٫۳۲).
 *
 * گزارش کاربر: «فایل‌های مدل در مرورگر هستند ولی خواندن با آن‌ها کار نکرد».
 * ریشه: کتابخانه هستهٔ ONNX و فونمایزر را از cdnjs/jsdelivr می‌گرفت. این آزمون
 * سه چیز را می‌سنجد:
 *   ۱) اسکریپتِ همگام‌سازی همهٔ فایل‌ها را از node_modules کنارِ برنامه می‌گذارد
 *   ۲) نگاشتِ نشانی فقط همان دو میزبان و همان نام‌ها را عوض می‌کند
 *   ۳) همین نگاشت در رهگیرِ fetch کتابخانه اعمال می‌شود (بدونِ شبکه)
 *
 * اجرا: npm run tts:assets:check
 */
import { access, stat } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');

/**
 * همان فهرستی که افزونهٔ ویت سرو می‌کند؛ عمداً از `vite.config.ts` خوانده
 * نمی‌شود (فایلِ TS است) و این‌جا آینه می‌شود تا اختلافش دیده شود.
 */
const SOURCES = {
  'ort-wasm-simd.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd.wasm',
  'ort-wasm-simd-threaded.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'piper_phonemize.wasm': 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.wasm',
  'piper_phonemize.data': 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.data',
};

let failed = 0;
const check = (ok, label) => {
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${label}`);
};

const dir = await mkdtemp(path.join(tmpdir(), 'model-assets-'));
try {
  await build({
    entryPoints: [path.join(root, 'src/lib/modelAssets.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: path.join(dir, 'assets.mjs'),
    logLevel: 'error',
  });
  const mod = await import(pathToFileURL(path.join(dir, 'assets.mjs')).href);

  /** ۱) فایل‌های مبدأ در node_modules هست و فهرستِ برنامه با آن‌ها یکی است */
  check(
    Object.keys(SOURCES).sort().join(',') === [...mod.RUNTIME_ASSET_FILES].sort().join(','),
    'فهرستِ دارایی‌های برنامه و افزونهٔ ویت یکی است',
  );
  for (const [name, source] of Object.entries(SOURCES)) {
    let size = 0;
    try {
      await access(path.join(root, source));
      size = (await stat(path.join(root, source))).size;
    } catch {
      size = 0;
    }
    check(size > 100_000, `${name} در node_modules هست (${Math.round(size / 1048576)} مگابایت)`);
  }

  /** ۲) نگاشتِ نشانی */
  const cdn = 'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm-simd.wasm';
  const jsdelivr =
    'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data';
  check(
    mod.localRuntimeAsset(cdn) === '/model-assets/ort-wasm-simd.wasm',
    'هستهٔ ONNX به فایلِ محلی نگاشت می‌شود',
  );
  check(
    mod.localRuntimeAsset(jsdelivr) === '/model-assets/piper_phonemize.data',
    'فایلِ فونمایزر به فایلِ محلی نگاشت می‌شود',
  );
  check(
    mod.localRuntimeAsset(
      'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm.wasm',
    ) === null,
    'فایلِ ناشناختهٔ CDN دست‌کاری نمی‌شود (به CDN برمی‌گردد)',
  );
  check(
    mod.localRuntimeAsset('https://huggingface.co/diffusionstudio/piper-voices/resolve/main/x.onnx') ===
      null,
    'نشانیِ مدل (huggingface) دست‌کاری نمی‌شود',
  );
  check(
    mod.localRuntimeAsset('/model-assets/ort-wasm-simd.wasm') === null,
    'نشانیِ نسبیِ خودِ برنامه دست‌کاری نمی‌شود',
  );
  check(
    mod.localRuntimeAsset(cdn, '/app/') === '/app/model-assets/ort-wasm-simd.wasm',
    'مسیرِ پایهٔ برنامه رعایت می‌شود',
  );

  /** ۲-ب) پیش‌بارگذاری و برچسب‌ها (۲٫۱٫۳۵) */
  check(
    mod.runtimeAssetUrl('piper_phonemize.data') === '/model-assets/piper_phonemize.data',
    'نشانیِ محلیِ دارایی بدونِ سند هم درست ساخته می‌شود',
  );
  check(
    [...mod.RUNTIME_ASSET_FILES].every((name) => typeof mod.RUNTIME_ASSET_LABELS[name] === 'string'),
    'هر چهار دارایی برچسبِ فارسی دارند (پیامِ خطا نامِ فایل را می‌گوید)',
  );
  let quiet = true;
  try {
    await mod.warmRuntimeAssets();
  } catch {
    quiet = false;
  }
  check(quiet, 'پیش‌بارگذاری در محیطِ بدونِ مرورگر بی‌خطر است');

  const viteConfig = await readFile(path.join(root, 'vite.config.ts'), 'utf8');
  check(
    viteConfig.includes("'application/wasm'"),
    'سرورِ توسعه فایلِ wasm را با نوعِ درست (application/wasm) سرو می‌کند',
  );
  check(
    viteConfig.includes('Accept-Ranges') && viteConfig.includes('Content-Range'),
    'سرورِ توسعه درخواستِ بازه‌ای (Range) را پاسخ می‌دهد',
  );

  /** ۳) رهگیرِ fetch کتابخانه از همین نگاشت استفاده می‌کند */
  const cacheOut = path.join(dir, 'modelCache.mjs');
  await build({
    entryPoints: [path.join(root, 'packages/fa-tts/src/modelCache.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: cacheOut,
    logLevel: 'error',
  });
  const cache = await import(pathToFileURL(cacheOut).href);

  const requested = [];
  const win = {
    fetch: async (url) => {
      requested.push(String(url));
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    },
  };
  win.window = win;
  globalThis.window = win;
  cache.setAssetResolver((url) => mod.localRuntimeAsset(url));
  cache.installModelFetchCache();
  await win.fetch(cdn);
  check(
    requested.at(-1) === '/model-assets/ort-wasm-simd.wasm',
    'fetchِ کتابخانه به فایلِ محلی می‌رود',
  );
  await win.fetch('https://example.test/other.bin');
  check(requested.at(-1) === 'https://example.test/other.bin', 'درخواستِ دیگر دست‌نخورده می‌ماند');
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(
  failed ? `\nنتیجه: ${failed} بررسی ناموفق.` : '\nنتیجه: دارایی‌های مدل محلی و نگاشتشان سالم است.',
);
process.exit(failed ? 1 : 0);
