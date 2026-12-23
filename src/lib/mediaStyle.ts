/**
 * ظاهرِ تصویر/رسانه (۲٫۱۶٫۰).
 *
 * خواستهٔ کاربر: «اگر تصویر انتخاب کردیم تنظیماتِ تصویر باز شود». مدل ساده و
 * سراسریِ همان صحنه است:
 *
 *   scene.mediaStyle = { radius: 22, blur: 0, dim: 0.15 }
 *
 * چرا سراسری و نه برای هر قاب؟ چون هر نوع صحنه تصویر را جای خودش می‌کشد
 * (گالری چند قاب، تصویرِ شاخص یک قاب، رسانهٔ شبکهٔ اجتماعی…). یک استایلِ
 * یکتا برای همهٔ قاب‌های همان صحنه، هم قابلِ فهم است و هم با یک نگاه روی
 * نتیجه دیده می‌شود؛ جزئیاتِ هر قاب بعداً می‌تواند کلیدِ خودش را بگیرد.
 *
 * رندرر این عددها را در جاهایی می‌خواند که قابِ تصویر کشیده می‌شود؛ پنل هم از
 * همین ماژول می‌نویسد. بدونِ مرورگر، پس `npm run kit:check` هم آن را می‌سنجد.
 */
import type { MediaStyle } from '../types';

export const MEDIA_STYLE_LIMITS = {
  radius: { min: 0, max: 40, step: 1 },
  blur: { min: 0, max: 12, step: 0.5 },
  dim: { min: 0, max: 0.7, step: 0.05 },
} as const;

/** گردیِ گوشه‌ای که پیش از ۲٫۱۶٫۰ همه‌جا ثابت بود */
export const DEFAULT_MEDIA_RADIUS = 22;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function normalizeMediaStyle(raw: unknown): MediaStyle | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as MediaStyle;
  const out: MediaStyle = {};
  const radius = Number(input.radius);
  if (Number.isFinite(radius)) {
    out.radius = Math.round(
      clamp(radius, MEDIA_STYLE_LIMITS.radius.min, MEDIA_STYLE_LIMITS.radius.max),
    );
  }
  const blur = Number(input.blur);
  if (Number.isFinite(blur)) {
    out.blur = Number(
      clamp(blur, MEDIA_STYLE_LIMITS.blur.min, MEDIA_STYLE_LIMITS.blur.max).toFixed(2),
    );
  }
  const dim = Number(input.dim);
  if (Number.isFinite(dim)) {
    out.dim = Number(
      clamp(dim, MEDIA_STYLE_LIMITS.dim.min, MEDIA_STYLE_LIMITS.dim.max).toFixed(2),
    );
  }
  return Object.keys(out).length ? out : null;
}

/** عددهای آمادهٔ رندرر: هر مقدارِ نبوده، پیش‌فرضِ قبلیِ خودش را می‌گیرد */
export function mediaFrameStyle(raw: unknown): { radius: number; blur: number; dim: number } {
  const style = normalizeMediaStyle(raw) ?? {};
  return {
    radius: style.radius ?? DEFAULT_MEDIA_RADIUS,
    blur: style.blur ?? 0,
    dim: style.dim ?? 0,
  };
}

export function withMediaStyle<T extends { mediaStyle?: MediaStyle | null }>(
  scene: T,
  patch: MediaStyle | null,
): T {
  if (!patch) return { ...scene, mediaStyle: null };
  const merged = normalizeMediaStyle({ ...(scene.mediaStyle ?? {}), ...patch });
  return { ...scene, mediaStyle: merged };
}

/** آیا این صحنه اصلاً تصویری روی بوم دارد؟ (برای فهرستِ هدف‌ها) */
export function sceneHasImage(scene: {
  kind: string;
  gallery?: { mediaIds?: string[] } | null;
  highlight?: { mediaId?: string | null } | null;
  social?: { imageId?: string | null } | null;
  clip?: { mediaId?: string | null } | null;
  overlays?: readonly unknown[] | null;
}): boolean {
  if ((scene.gallery?.mediaIds ?? []).length) return true;
  if (scene.highlight?.mediaId) return true;
  if (scene.social?.imageId) return true;
  if (scene.clip?.mediaId) return true;
  const overlays = (scene.overlays ?? []) as Array<{
    mediaId?: string | null;
    mediaIds?: string[];
  }>;
  return overlays.some(
    (overlay) => Boolean(overlay.mediaId) || Boolean(overlay.mediaIds?.length),
  );
}
