/**
 * فهرستِ خالصِ افکت‌های ورود/خروج (۲٫۰٫۵۳).
 *
 * چرا یک فایلِ جدا؟ چون هم `layers.ts` (برای اعتبارسنجیِ افکتِ هر آیتم) و هم
 * `overlays.ts` (برای ساختِ کاتالوگِ برچسب‌دار) به همین فهرست نیاز دارند و
 * اگر یکی از آن دو، دیگری را ایمپورت کند حلقهٔ ایمپورت می‌سازیم
 * (`overlays → layers → overlays`). این فایل فقط به `types` وابسته است.
 */
import type { OverlayAnim, OverlayExit } from '../types';

export const ENTER_EFFECTS: readonly OverlayAnim[] = [
  'fade',
  'slide',
  'rise',
  'pop',
  'zoom',
  'flip',
];

export const EXIT_EFFECTS: readonly OverlayExit[] = ['fade', 'slide', 'shrink', 'drop'];

export const isEnterEffect = (value: unknown): value is OverlayAnim =>
  ENTER_EFFECTS.includes(value as OverlayAnim);

export const isExitEffect = (value: unknown): value is OverlayExit =>
  EXIT_EFFECTS.includes(value as OverlayExit);
