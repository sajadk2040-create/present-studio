import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/**
 * بسته‌ی مستقل `fa-tts`: خروجی ESM برای باندلرها و UMD برای تگ ساده‌ی
 * `<script src=".../fa-tts.umd.cjs">` (با نام سراسری `FaTts`).
 */
export default defineConfig({
  root: __dirname,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'FaTts',
      formats: ['es', 'umd'],
      fileName: (format) => (format === 'es' ? 'fa-tts.js' : 'fa-tts.umd.cjs'),
    },
    rollupOptions: {
      // بسته بدون هیچ وابستگی بیرونی ساخته می‌شود تا با یک تگ script هم
      // کار کند؛ مدل و فایل‌های wasm در زمان اجرا از CDN دانلود می‌شوند.
      output: { inlineDynamicImports: true },
    },
  },
});
