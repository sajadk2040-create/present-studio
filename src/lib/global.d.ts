export {};


declare global {
  interface Window {
    /** آخرین آدرس کاشی که برای آزمایش دسترسی استفاده شد */
    __lastTileProbe?: string;
    /** نتیجه‌ی آزمایش همه‌ی منابع کاشی */
    __tileProbeResults?: Array<{ index: number; name: string; label: string; ok: boolean; ms: number }>;
  }
}