import { fileURLToPath } from 'node:url';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * دارایی‌های اجراییِ مدل گفتار، از دامنهٔ خودِ برنامه (۲٫۱٫۳۲).
 *
 * کتابخانهٔ `@diffusionstudio/vits-web` هستهٔ ONNX را از
 * `cdnjs.cloudflare.com` و فونمایزرِ `piper_phonemize` را از
 * `cdn.jsdelivr.net` می‌گیرد. اگر شبکه یکی را ببندد، مدل دانلود می‌شود ولی
 * هیچ جمله‌ای ساخته نمی‌شود («فایل‌ها هستند ولی خواندن کار نمی‌کند»).
 *
 * این افزونه همان فایل‌ها را از `node_modules` سرو می‌کند: در حالتِ توسعه با
 * میان‌افزارِ سرور و در بیلد با کپی به `dist/model-assets`. برنامه هم همان
 * نشانی‌ها را به `/model-assets/…` نگاشت می‌کند (`src/lib/modelAssets.ts`).
 */
const MODEL_ASSET_SOURCES: Record<string, string> = {
  'ort-wasm-simd.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd.wasm',
  'ort-wasm-simd-threaded.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'piper_phonemize.wasm': 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.wasm',
  'piper_phonemize.data': 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.data',
};

function modelAssets(): Plugin {
  const rootDir = fileURLToPath(new URL('.', import.meta.url));
  return {
    name: 'fa-tts-model-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = /^\/model-assets\/([^?#]+)/.exec(req.url ?? '');
        const name = match ? decodeURIComponent(match[1]) : '';
        const source = name ? MODEL_ASSET_SOURCES[name] : undefined;
        if (!source) {
          next();
          return;
        }
        const file = path.join(rootDir, source);
        /**
         * `application/wasm` لازم است (۲٫۱٫۳۵): فونمایزر با
         * `WebAssembly.instantiateStreaming` بالا می‌آید و اگر نوعِ محتوا
         * `application/octet-stream` باشد، مرورگر آن را رد می‌کند و در بدترین
         * حالت بارگذاری بی‌پاسخ می‌ماند — همان «گام ۲ · ۹۰٪».
         */
        const type = name.endsWith('.wasm')
          ? 'application/wasm'
          : 'application/octet-stream';
        stat(file)
          .then((info) => {
            res.setHeader('Content-Type', type);
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            /** بارگذارِ emscripten برای فایلِ `.data` درخواستِ بازه‌ای می‌فرستد */
            const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
            if (range) {
              const start = range[1] ? Number(range[1]) : 0;
              const end = range[2]
                ? Math.min(Number(range[2]), Math.max(0, info.size - 1))
                : Math.max(0, info.size - 1);
              if (!Number.isFinite(start) || start > end || start >= info.size) {
                res.statusCode = 416;
                res.setHeader('Content-Range', `bytes */${info.size}`);
                res.end();
                return;
              }
              res.statusCode = 206;
              res.setHeader('Content-Range', `bytes ${start}-${end}/${info.size}`);
              res.setHeader('Content-Length', String(end - start + 1));
              createReadStream(file, { start, end }).pipe(res);
              return;
            }
            res.setHeader('Content-Length', String(info.size));
            createReadStream(file).pipe(res);
          })
          .catch(() => next());
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = /^\/model-assets\/([^?#]+)/.exec(req.url ?? '');
        const name = match ? decodeURIComponent(match[1]) : '';
        const source = name ? MODEL_ASSET_SOURCES[name] : undefined;
        if (!source) {
          next();
          return;
        }
        const file = path.join(rootDir, source);
        stat(file)
          .then((info) => {
            res.setHeader(
              'Content-Type',
              name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
            );
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
            if (range) {
              const start = range[1] ? Number(range[1]) : 0;
              const end = range[2]
                ? Math.min(Number(range[2]), Math.max(0, info.size - 1))
                : Math.max(0, info.size - 1);
              if (!Number.isFinite(start) || start > end || start >= info.size) {
                res.statusCode = 416;
                res.setHeader('Content-Range', `bytes */${info.size}`);
                res.end();
                return;
              }
              res.statusCode = 206;
              res.setHeader('Content-Range', `bytes ${start}-${end}/${info.size}`);
              res.setHeader('Content-Length', String(end - start + 1));
              createReadStream(file, { start, end }).pipe(res);
              return;
            }
            res.setHeader('Content-Length', String(info.size));
            createReadStream(file).pipe(res);
          })
          .catch(() => next());
      });
    },
    async closeBundle() {
      const target = path.join(rootDir, 'dist', 'model-assets');
      await mkdir(target, { recursive: true });
      for (const [name, source] of Object.entries(MODEL_ASSET_SOURCES)) {
        await copyFile(path.join(rootDir, source), path.join(target, name)).catch(() => undefined);
      }
    },
  };
}

/**
 * سرور گفتار محلی (`tools/chatterbox/server.py`، پورت ۸۷۶۵) از داخل پیش‌نمایش
 * چت قابل دسترسی نیست، چون ۱۲۷٫۰٫۰٫۱ در مرورگر کاربر به رایانه‌ی خودش اشاره
 * می‌کند. این پروکسی همان مسیر را هم‌مبدأ می‌کند تا «خواندن متن» در پیش‌نمایش
 * هم صدا بدهد.
 */
const ttsProxy = {
  '/tts-server': {
    target: 'http://127.0.0.1:8765',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/tts-server/, ''),
  },
};

export default defineConfig({
  base: './',
  plugins: [react(), modelAssets()],
  resolve: {
    alias: {
      // کتابخانه‌ی مستقل گفتار فارسی (packages/fa-tts) بدون انتشار در npm
      'fa-tts': fileURLToPath(new URL('./packages/fa-tts/src/index.ts', import.meta.url)),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    // پورت پیش‌نمایش ثابت ۵۱۷۳ است؛ اگر اشغال بود خطا بدهد، نه اینکه بی‌صدا
    // به پورت دیگری برود (پیش‌نمایش چت به همین پورت وصل است).
    strictPort: true,
    // پیش‌نمایش Arena روی دامنه‌ی دیگری سرو می‌شود
    allowedHosts: true,
    proxy: ttsProxy,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: ttsProxy,
  },
});
