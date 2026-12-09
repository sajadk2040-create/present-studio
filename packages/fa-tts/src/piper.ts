/**
 * موتور گفتار عصبی درون‌مرورگری (Piper/VITS روی ONNX Runtime Web).
 *
 * هیچ سروری لازم نیست: مدل یک‌بار در مرورگر دانلود و در OPFS (فایل‌سیستم
 * خصوصی مبدأ) ذخیره می‌شود و بارهای بعد از همان‌جا خوانده می‌شود. کتابخانه‌ی
 * `@diffusionstudio/vits-web` فقط هنگام نخستین استفاده import می‌شود تا
 * باندل برنامه سنگین نشود.
 */

export const PIPER_VOICES = ['fa_IR-amir-medium', 'fa_IR-gyro-medium'] as const;
export type PiperVoiceId = (typeof PIPER_VOICES)[number];

export interface DownloadProgress {
  /** نشانی فایل در حال دانلود */
  url: string;
  loaded: number;
  total: number;
  /** درصد پیشرفت ۰ تا ۱۰۰ (اگر حجم کل معلوم نباشد، صفر) */
  percent: number;
}

type VitsModule = {
  predict: (
    config: { text: string; voiceId: string },
    callback?: (progress: DownloadProgress) => void,
  ) => Promise<Blob>;
  download: (voiceId: string, callback?: (progress: DownloadProgress) => void) => Promise<void>;
  stored: () => Promise<string[]>;
  remove: (voiceId: string) => Promise<void>;
};

let cached: VitsModule | null = null;

/** آیا محیط برای اجرای مدل در مرورگر مناسب است؟ */
export function supportsInBrowserModel(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof WebAssembly === 'object' &&
    typeof Worker !== 'undefined' &&
    typeof Blob !== 'undefined'
  );
}

export async function loadVits(): Promise<VitsModule> {
  if (cached) return cached;
  const module = (await import('@diffusionstudio/vits-web')) as unknown as VitsModule;
  cached = module;
  return module;
}

/** فهرست صداهایی که مدلشان قبلاً در همین مرورگر ذخیره شده است. */
export async function storedVoices(): Promise<string[]> {
  if (!supportsInBrowserModel()) return [];
  try {
    const vits = await loadVits();
    return await vits.stored();
  } catch {
    return [];
  }
}

export async function removeVoice(voiceId: PiperVoiceId): Promise<void> {
  const vits = await loadVits();
  await vits.remove(voiceId);
}

/** مدل را از پیش دانلود می‌کند تا نخستین خواندن معطل نماند. */
export async function downloadVoice(
  voiceId: PiperVoiceId,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<void> {
  const vits = await loadVits();
  let last: DownloadProgress | null = null;
  await vits.download(voiceId, (progress) => {
    last = progress;
    onProgress?.(progress);
  });
  if (last && onProgress) {
    const final = last as DownloadProgress;
    onProgress({ ...final, loaded: final.total, percent: 100 });
  }
}

/** یک جمله را به WAV تبدیل می‌کند. */
export async function synthesizeWithModel(
  text: string,
  voiceId: PiperVoiceId,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<ArrayBuffer> {
  const vits = await loadVits();
  const blob = await vits.predict({ text, voiceId }, onProgress);
  return blob.arrayBuffer();
}
