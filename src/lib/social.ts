/**
 * پک سوشال مدیا (از ۱٫۶۰٫۰).
 *
 * یک صحنه‌ی «کارت شبکه‌ی اجتماعی»: پست، استوری یا کارت نقل‌قول با آواتار،
 * تصویر، کپشن و هشتگ‌ها. داده فارسی است و همه‌ی فیلدها با نرمال‌سازی امن
 * می‌شوند تا پروژه‌های دست‌کاری‌شده هم کرش نکنند.
 */

export type SocialLayout = 'post' | 'story' | 'card';

export const SOCIAL_LAYOUTS: SocialLayout[] = ['post', 'story', 'card'];

export const SOCIAL_LAYOUT_LABELS: Record<SocialLayout, string> = {
  post: 'پست (تصویر + کپشن)',
  story: 'استوری (قائم)',
  card: 'کارت نقل‌قول',
};

export type SocialPlatform = 'instagram' | 'x' | 'linkedin' | 'telegram';

export const SOCIAL_PLATFORMS: SocialPlatform[] = ['instagram', 'x', 'linkedin', 'telegram'];

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: 'اینستاگرام',
  x: 'ایکس (توییتر)',
  linkedin: 'لینکدین',
  telegram: 'تلگرام',
};

export interface SocialData {
  layout: SocialLayout;
  platform: SocialPlatform;
  author: string;
  handle: string;
  avatarId: string | null;
  imageId: string | null;
  caption: string;
  hashtags: string[];
  likes: string;
  comments: string;
  shares: string;
  verified: boolean;
}

export const DEFAULT_SOCIAL: SocialData = {
  layout: 'post',
  platform: 'instagram',
  author: 'پریزنتیشن استودیو',
  handle: '@present.studio',
  avatarId: null,
  imageId: null,
  caption: 'شبکه‌ی لجستیک ایران در یک نگاه: از بندر تا انبار، همه‌چیز روی یک تصویر.',
  hashtags: ['#لجستیک', '#ایران', '#گزارش'],
  likes: '۱۲٬۴۰۰',
  comments: '۳۸۶',
  shares: '۹۴',
  verified: true,
};

/**
 * هشتگ‌ها را از متن آزاد می‌سازد: فاصله یا ویرگول جداکننده است، علامت # اضافه
 * می‌شود، تکراری‌ها حذف می‌شوند و حداکثر ۸ هشتگ می‌ماند.
 */
export function parseHashtags(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(' ') : String(value ?? '');
  const seen = new Set<string>();
  const result: string[] = [];
  raw
    .split(/[\s,،؛;]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part) => {
      const tag = `#${part.replace(/^#+/, '')}`.trim();
      if (tag.length < 2) return;
      const key = tag.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      if (result.length < 8) result.push(tag);
    });
  return result;
}

/** شماره‌ی تعامل (لایک/کامنت/بازنشر) — رقم‌ها فارسی می‌مانند */
export function normalizeCount(value: unknown, fallback = '۰'): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat('fa-IR').format(Math.max(0, Math.round(value)));
  }
  const text = String(value ?? '').trim();
  return text || fallback;
}

/**
 * یک متن کپشن را به تکه‌های «متن» و «هشتگ» می‌شکند تا هشتگ‌ها با رنگ لهجه
 * نوشته شوند، بدون تغییر بقیه‌ی متن.
 */
export function splitCaption(
  caption: string,
  hashtags: string[] = [],
): Array<{ text: string; tag: boolean }> {
  const known = new Set(hashtags.map((tag) => tag.toLowerCase()));
  const parts: Array<{ text: string; tag: boolean }> = [];
  String(caption ?? '')
    .split(/(\s+)/)
    .forEach((chunk) => {
      if (!chunk) return;
      if (/^\s+$/.test(chunk)) {
        if (parts.length) parts[parts.length - 1].text += chunk;
        else parts.push({ text: chunk, tag: false });
        return;
      }
      const isTag = chunk.startsWith('#') || known.has(chunk.toLowerCase());
      parts.push({ text: chunk, tag: isTag });
    });
  return parts;
}

/** اولین حرف نام برای آواتار بدون تصویر (فارسی هم درست بریده می‌شود) */
export function avatarInitial(author: string): string {
  const clean = String(author ?? '').trim();
  if (!clean) return '؟';
  return Array.from(clean)[0] ?? '؟';
}

/** نرمال‌سازی کامل داده‌ی سوشال؛ خروجی همیشه یک شیء سالم است */
export function normalizeSocial(value?: Partial<SocialData> | null): SocialData {
  const layout = SOCIAL_LAYOUTS.includes(value?.layout as SocialLayout)
    ? (value?.layout as SocialLayout)
    : DEFAULT_SOCIAL.layout;
  const platform = SOCIAL_PLATFORMS.includes(value?.platform as SocialPlatform)
    ? (value?.platform as SocialPlatform)
    : DEFAULT_SOCIAL.platform;
  const handleRaw = String(value?.handle ?? DEFAULT_SOCIAL.handle).trim();
  return {
    layout,
    platform,
    author: String(value?.author ?? DEFAULT_SOCIAL.author).slice(0, 60) || DEFAULT_SOCIAL.author,
    handle: handleRaw
      ? handleRaw.startsWith('@')
        ? handleRaw.slice(0, 40)
        : `@${handleRaw.slice(0, 39)}`
      : DEFAULT_SOCIAL.handle,
    avatarId: typeof value?.avatarId === 'string' ? value.avatarId : null,
    imageId: typeof value?.imageId === 'string' ? value.imageId : null,
    caption: String(value?.caption ?? DEFAULT_SOCIAL.caption).slice(0, 600),
    hashtags: Array.isArray(value?.hashtags)
      ? parseHashtags(value?.hashtags)
      : parseHashtags(DEFAULT_SOCIAL.hashtags),
    likes: normalizeCount(value?.likes, DEFAULT_SOCIAL.likes),
    comments: normalizeCount(value?.comments, DEFAULT_SOCIAL.comments),
    shares: normalizeCount(value?.shares, DEFAULT_SOCIAL.shares),
    verified: value?.verified !== false,
  };
}
