import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    // پورت پیش‌نمایش ثابت ۵۱۷۳ است؛ اگر اشغال بود خطا بدهد، نه اینکه بی‌صدا
    // به پورت دیگری برود (پیش‌نمایش چت به همین پورت وصل است).
    strictPort: true,
    // پیش‌نمایش Arena روی دامنه‌ی دیگری سرو می‌شود
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
