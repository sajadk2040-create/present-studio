import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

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
  plugins: [react()],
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
