export {};

declare global {
  interface Window {
    /** آخرین آدرس کاشی که برای آزمایش دسترسی استفاده شد */
    __lastTileProbe?: string;
  }
}
