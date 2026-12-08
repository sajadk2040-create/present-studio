import type { MediaItem } from '../types';

const MAX_SIDE = 1800;
const QUALITY = 0.82;

export function newMediaId(): string {
  return `m-${Math.random().toString(36).slice(2, 8)}`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تصویر قابل خواندن نیست'));
    image.src = src;
  });
}

/**
 * تبدیل فایل تصویری به آیتم کتابخانه‌ی پروژه.
 * تصویرهای بزرگ برای جا شدن در فضاهای ذخیره‌سازی مرورگر کوچک می‌شوند.
 */
export async function fileToMedia(file: File): Promise<MediaItem> {
  const name = file.name.replace(/\.[^.]+$/, '') || 'تصویر';
  const dataUrl = await readAsDataUrl(file);
  if (typeof document === 'undefined') return { id: newMediaId(), name, src: dataUrl };
  try {
    const image = await loadImage(dataUrl);
    const longest = Math.max(image.width, image.height);
    const scale = Math.min(1, MAX_SIDE / longest);
    if (scale >= 1 && dataUrl.length < 520_000) {
      return { id: newMediaId(), name, src: dataUrl };
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { id: newMediaId(), name, src: dataUrl };
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { id: newMediaId(), name, src: canvas.toDataURL('image/jpeg', QUALITY) };
  } catch {
    return { id: newMediaId(), name, src: dataUrl };
  }
}
