/**
 * پریست‌های خروجی شبکه‌های اجتماعی (از ۱٫۷۴٫۰).
 *
 * هر پریست فقط دو چیز را تعیین می‌کند: نسبت تصویر و ضلع کوچک خروجی — همان
 * دو ورودی‌ای که خروجی ویدیو/تصویر در پروژه دارد. به‌علاوه یک یادداشت کوتاه
 * از محدودیت واقعی هر شبکه (طول ویدیو، جای امن متن) تا کاربر بداند چه
 * انتظاری داشته باشد.
 */

import type { AspectId } from './aspect';
import { normalizeAspect, sizeFor } from './aspect';

export interface SocialExportPreset {
  id: string;
  /** نام شبکه/جای انتشار */
  name: string;
  aspect: AspectId;
  /** ضلع کوچک خروجی (همان عدد کیفیت) */
  short: number;
  /** یادداشت کوتاه درباره‌ی همان مقصد */
  note: string;
  /** سقف معمول طول ویدیو در آن مقصد (ثانیه)؛ ۰ = محدودیت عملی ندارد */
  maxSeconds: number;
}

export const SOCIAL_EXPORTS: SocialExportPreset[] = [
  {
    id: 'youtube',
    name: 'یوتیوب',
    aspect: 'wide',
    short: 1080,
    note: 'افقی و تمام‌صفحه؛ مناسب گزارش کامل',
    maxSeconds: 0,
  },
  {
    id: 'reels',
    name: 'ریلز اینستاگرام',
    aspect: 'vertical',
    short: 1080,
    note: 'قائم ۹:۱۶؛ متن مهم را از لبه‌ی پایین دور نگه دارید',
    maxSeconds: 90,
  },
  {
    id: 'story',
    name: 'استوری',
    aspect: 'vertical',
    short: 1080,
    note: 'قائم؛ بالای قاب نوار نام کاربری و پایین آن دکمه دارد',
    maxSeconds: 60,
  },
  {
    id: 'shorts',
    name: 'شورتس یوتیوب',
    aspect: 'vertical',
    short: 1080,
    note: 'قائم؛ زیرنویس بزرگ‌تر خوانده می‌شود',
    maxSeconds: 60,
  },
  {
    id: 'tiktok',
    name: 'تیک‌تاک',
    aspect: 'vertical',
    short: 1080,
    note: 'قائم؛ کپشن و آیکون‌ها روی لبه‌ی چپ می‌نشینند',
    maxSeconds: 180,
  },
  {
    id: 'square',
    name: 'پست مربع',
    aspect: 'square',
    short: 1080,
    note: 'مربع ۱:۱ برای اینستاگرام و لینکدین',
    maxSeconds: 60,
  },
  {
    id: 'linkedin',
    name: 'لینکدین',
    aspect: 'wide',
    short: 720,
    note: 'افقی؛ حجم کم و پخش روان در فید',
    maxSeconds: 600,
  },
  {
    id: 'x',
    name: 'ایکس',
    aspect: 'wide',
    short: 720,
    note: 'افقی؛ سقف معمول دو دقیقه و بیست ثانیه',
    maxSeconds: 140,
  },
];

export const DEFAULT_SOCIAL_EXPORT = 'reels';

export function socialPreset(id: string): SocialExportPreset | null {
  return SOCIAL_EXPORTS.find((preset) => preset.id === id) ?? null;
}

/** پریستی که با نسبت و کیفیت فعلی جور است (برای روشن‌کردن دکمه) */
export function matchSocialPreset(aspect: AspectId, short: number): SocialExportPreset | null {
  const id = normalizeAspect(aspect);
  return (
    SOCIAL_EXPORTS.find((preset) => preset.aspect === id && preset.short === short) ?? null
  );
}

/** اندازه‌ی خروجی پریست، مثل «۱۰۸۰×۱۹۲۰» */
export function socialSizeLabel(preset: SocialExportPreset): string {
  const size = sizeFor(preset.aspect, preset.short);
  return `${size.width}×${size.height}`;
}

/**
 * یادداشت وضعیت: اگر مدت ارائه از سقف آن مقصد بیشتر است، هشدار می‌دهد.
 * خروجی فارسی و آماده‌ی نمایش در پنل است.
 */
export function socialAdvice(preset: SocialExportPreset, totalSeconds: number): string {
  if (!preset.maxSeconds) return preset.note;
  const over = Math.round(totalSeconds - preset.maxSeconds);
  if (over > 0) {
    return `${preset.note} · ارائه ${Math.round(totalSeconds)} ثانیه است و ${over} ثانیه از سقف معمول این مقصد بیشتر؛ خروجی تکه‌تکه یا کوتاه‌تر شود بهتر است.`;
  }
  return preset.note;
}
