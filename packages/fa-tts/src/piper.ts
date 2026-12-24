/**
 * موتور گفتار عصبی درون‌مرورگری (Piper/VITS روی ONNX Runtime Web).
 *
 * هیچ سروری لازم نیست: مدل یک‌بار در مرورگر دانلود و در OPFS (فایل‌سیستم
 * خصوصی مبدأ) ذخیره می‌شود و بارهای بعد از همان‌جا خوانده می‌شود. کتابخانه‌ی
 * `@diffusionstudio/vits-web` فقط هنگام نخستین استفاده import می‌شود تا
 * باندل برنامه سنگین نشود.
 *
 * دانلود مدل عمداً این‌جا خودمان انجام می‌شود (نه با `download` کتابخانه) تا
 *  - درصد پیشرفت واقعی داشته باشیم،
 *  - اگر اتصال قطع/قفل شد، به‌جای انتظار بی‌پایان خطای روشن بدهیم،
 *  - بتوانیم از آینه‌ی جایگزین (وقتی huggingface در دسترس نیست) بگیریم.
 */

import {
  cachedVoices,
  forgetModel,
  installModelFetchCache,
  writeModelCache,
} from './modelCache';

export const PIPER_VOICES = ['fa_IR-amir-medium', 'fa_IR-gyro-medium'] as const;
export type PiperVoiceId = (typeof PIPER_VOICES)[number];

/** مسیر هر صدا در مخزن مدل‌ها (نسبت به ریشه) */
const MODEL_PATHS: Record<PiperVoiceId, string> = {
  'fa_IR-amir-medium': 'fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx',
  'fa_IR-gyro-medium': 'fa/fa_IR/gyro/medium/fa_IR-gyro-medium.onnx',
};

/** نشانی رسمی مدل‌ها؛ کلید کش مرورگر هم بر همین اساس ساخته می‌شود */
export const MODEL_BASE = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main';

/** حجم تقریبی هر فایل مدل (برای نمایش پیشرفت پیش از دانلود) */
export const MODEL_SIZE_HINT: Record<PiperVoiceId, number> = {
  'fa_IR-amir-medium': 63_000_000,
  'fa_IR-gyro-medium': 63_000_000,
};

export interface DownloadProgress {
  /** نشانی فایل در حال دانلود */
  url: string;
  loaded: number;
  total: number;
  /** درصد پیشرفت ۰ تا ۱۰۰ (اگر حجم کل معلوم نباشد، صفر) */
  percent: number;
  /** نام فایل در حال دانلود (برای نمایش) */
  file?: string;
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
let threadsPatched = false;

/** آیا محیط برای اجرای مدل در مرورگر مناسب است؟ */
export function supportsInBrowserModel(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof WebAssembly === 'object' &&
    typeof fetch === 'function' &&
    typeof Blob !== 'undefined'
  );
}

export async function loadVits(): Promise<VitsModule> {
  if (cached) return cached;
  const module = (await import('@diffusionstudio/vits-web')) as unknown as VitsModule;
  cached = module;
  /** هر درخواستِ فایلِ مدل اول از کشِ پایدار پاسخ می‌گیرد (۲٫۱٫۸) */
  installModelFetchCache();
  await patchThreads();
  return module;
}

/**
 * کتابخانه تعداد نخ‌های wasm را روی `navigator.hardwareConcurrency` می‌گذارد؛
 * در صفحه‌ای که cross-origin isolated نیست، چندنخی کار نمی‌کند و اجرا شکست
 * می‌خورد. این‌جا اجازه می‌دهیم فقط تک‌نخی اجرا شود.
 */
async function patchThreads(): Promise<void> {
  if (threadsPatched) return;
  threadsPatched = true;
  try {
    const ort = (await import('onnxruntime-web')) as {
      env?: { wasm?: { numThreads?: number } };
    };
    const wasm = ort?.env?.wasm;
    if (!wasm) return;
    let value = 1;
    Object.defineProperty(wasm, 'numThreads', {
      configurable: true,
      get: () => value,
      set: (next: number) => {
        value = Number(next) > 1 ? 1 : Number(next) || 1;
      },
    });
  } catch {
    /* بی‌اثر: اگر نشد، پیش‌فرض کتابخانه استفاده می‌شود */
  }
}

/**
 * ذخیره‌ی فایل مدل در OPFS دقیقاً با همان کلیدی که کتابخانه انتظار دارد
 * (نام فایل در پوشه‌ی `piper`). کتابخانه‌ی vits-web تابع نوشتن را export
 * نمی‌کند، پس همین‌جا خودمان می‌نویسیم تا `predict` بدون شبکه مدل را پیدا کند.
 */
export async function storeModelFile(url: string, blob: Blob): Promise<void> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage?.getDirectory) {
    throw new Error('مرورگر فایل‌سیستم اختصاصی (OPFS) ندارد؛ مدل ذخیره نمی‌شود.');
  }
  const root = await storage.getDirectory();
  const directory = await root.getDirectoryHandle('piper', { create: true });
  const name = url.split('/').at(-1) ?? 'model';
  const handle = await directory.getFileHandle(name, { create: true });
  const writer = await handle.createWritable();
  await writer.write(blob);
  await writer.close();
}

/** فهرست صداهایی که مدلشان قبلاً در همین مرورگر ذخیره شده است. */
export async function storedVoices(): Promise<string[]> {
  if (!supportsInBrowserModel()) return [];
  /**
   * دو منبع: OPFS (که خودِ کتابخانه می‌بیند) و کشِ پایدارِ ما (Cache Storage و
   * IndexedDB). اگر یکی از آن‌ها مدل را داشته باشد، دانلود لازم نیست.
   */
  const fromArchive = await cachedVoices();
  try {
    const vits = await loadVits();
    const fromOpfs = await vits.stored();
    return [...new Set([...fromOpfs, ...fromArchive])];
  } catch {
    return fromArchive;
  }
}

export async function removeVoice(voiceId: PiperVoiceId): Promise<void> {
  /** همهٔ لایه‌ها پاک می‌شوند تا دانلودِ بعدی از صفر نباشد/نمانَد */
  await forgetModel([modelFileUrl(voiceId, ''), modelFileUrl(voiceId, '.json')]);
  const vits = await loadVits();
  await vits.remove(voiceId);
}

export interface DownloadOptions {
  /** ریشه‌ی جایگزین برای دانلود مدل (آینه)؛ پیش‌فرض مخزن رسمی */
  baseUrl?: string;
  /** اگر این مدت هیچ بایتی نرسید، دانلود لغو می‌شود (میلی‌ثانیه) */
  stallTimeoutMs?: number;
  onProgress?: (progress: DownloadProgress) => void;
}

/** نشانی رسمی یک فایل مدل؛ کلید کش OPFS هم بر همین اساس است */
export function modelFileUrl(voiceId: PiperVoiceId, extension: '' | '.json' = ''): string {
  return `${MODEL_BASE}/${MODEL_PATHS[voiceId]}${extension}`;
}

/**
 * یک فایل را با گزارش پیشرفت می‌گیرد و در OPFS با کلید رسمی ذخیره می‌کند؛
 * سپس `predict` بدون شبکه از همان‌جا می‌خواند. اگر `baseUrl` داده شود
 * (آینه)، دانلود از آن انجام می‌شود ولی کلید کش همان نشانی رسمی می‌ماند.
 */
/** سقفِ زمانیِ نوشتنِ فایلِ مدل در لایه‌های ذخیره‌سازی */
const WRITE_TIMEOUT_MS = 15_000;

/** انتظارِ محدود؛ اگر تمام شد، خطا را از ادامهٔ کار جدا می‌کند */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise.catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchAndStore(
  voiceId: PiperVoiceId,
  extension: '' | '.json',
  options: DownloadOptions,
): Promise<void> {
  const canonical = modelFileUrl(voiceId, extension);
  const remoteBase = (options.baseUrl ?? MODEL_BASE).replace(/\/+$/, '');
  const remote = `${remoteBase}/${MODEL_PATHS[voiceId]}${extension}`;
  const fileName = canonical.split('/').at(-1) ?? canonical;
  const stallMs = options.stallTimeoutMs ?? 25_000;

  const controller = new AbortController();
  let stallTimer: ReturnType<typeof setTimeout> | null = null;
  const armStall = () => {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = setTimeout(() => controller.abort(), stallMs);
  };
  armStall();

  try {
    const response = await fetch(remote, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) {
      throw new Error(`دریافت مدل ناموفق بود (HTTP ${response.status})`);
    }
    const total = Number(response.headers.get('Content-Length') ?? 0) || 0;
    const chunks: BlobPart[] = [];
    let loaded = 0;

    const report = (url: string) => {
      options.onProgress?.({
        url,
        loaded,
        total,
        percent: total > 0 ? Math.min(100, Math.round((loaded * 100) / total)) : 0,
        file: fileName,
      });
    };

    if (response.body) {
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loaded += value.byteLength;
          armStall();
          report(remote);
        }
      }
    } else {
      const blob = await response.blob();
      chunks.push(blob);
      loaded = blob.size;
      report(remote);
    }
    if (stallTimer) clearTimeout(stallTimer);

    const blob = new Blob(chunks);
    // وزن‌های مدل چند مگابایت‌اند؛ فایل چند کیلوبایتی یعنی دانلود ناقص/خطا
    const minimum = extension === '.json' ? 8 : 1_000_000;
    if (blob.size < minimum) {
      throw new Error('فایل مدل ناقص دانلود شد؛ دوباره تلاش کنید.');
    }
    /**
     * اول «۱۰۰٪» اعلام می‌شود، بعد ذخیره‌سازی. نوشتنِ ۶۰ مگابایتی در
     * OPFS/Cache/IndexedDB می‌تواند کند یا معلق بماند؛ اگر پیش از اعلامِ
     * پایان منتظرش بمانیم، نوارِ «آماده‌سازی مدل» روی ۱۰۰٪ گیر می‌کند.
     * سقفِ زمانی هم دارد تا هرگز بی‌پایان نشود.
     */
    options.onProgress?.({
      url: remote,
      loaded: blob.size,
      total: blob.size,
      percent: 100,
      file: fileName,
    });
    /**
     * دو لایهٔ ذخیره‌سازی مستقل‌اند: OPFS (که کتابخانه می‌خواند) و کشِ پایدار
     * (Cache/IndexedDB که رهگیرِ fetch از آن سرو می‌کند). اگر یکی موفق شود،
     * مدل در دسترس است؛ فقط وقتی **هر دو** شکست بخورند خطا می‌دهیم.
     *
     * پیش‌تر `Promise.all` بود و شکستِ یکی (مثلاً سهمیهٔ IndexedDB) کلِّ
     * دانلود را «ناموفق» اعلام می‌کرد، درحالی‌که فایل‌ها سرِ جایشان بودند —
     * همان «دانلود شد ولی مدل آماده نشد» (۲٫۱٫۳۱).
     */
    const writes = await withTimeout(
      Promise.allSettled([storeModelFile(canonical, blob), writeModelCache(canonical, blob)]),
      WRITE_TIMEOUT_MS,
    );
    const kept = writes?.some((result) => result.status === 'fulfilled') ?? false;
    if (writes && !kept) {
      const reason = writes.find((result) => result.status === 'rejected') as
        | PromiseRejectedResult
        | undefined;
      const detail = reason?.reason instanceof Error ? reason.reason.message : '';
      throw new Error(
        `فایل مدل در حافظهٔ مرورگر ذخیره نشد${detail ? ` (${detail})` : ''}؛ فضای ذخیره‌سازی را آزاد کن و «تلاش دوباره» را بزن.`,
      );
    }
  } catch (error) {
    if (stallTimer) clearTimeout(stallTimer);
    if ((error as Error)?.name === 'AbortError') {
      throw new Error(
        `دانلود مدل در ${Math.round(stallMs / 1000)} ثانیه پیشرفتی نداشت؛ اتصال به ${new URL(remote).host} بسته یا بسیار کند است.`,
      );
    }
    throw error;
  }
}

/** مدل را از پیش دانلود و در مرورگر ذخیره می‌کند. */
export async function downloadVoice(
  voiceId: PiperVoiceId,
  onProgress?: (progress: DownloadProgress) => void,
  options: Omit<DownloadOptions, 'onProgress'> = {},
): Promise<void> {
  await loadVits();
  const settings: DownloadOptions = { ...options, onProgress };
  // فایل کوچک تنظیمات اول، بعد وزن‌های مدل (که پیشرفت اصلی را دارد)
  await fetchAndStore(voiceId, '.json', settings);
  await fetchAndStore(voiceId, '', settings);
}

/** یک جمله را به WAV تبدیل می‌کند. */
/** آیا فایل‌های این صدا از قبل در کشِ پایدار هستند؟ */
export async function voiceInArchive(voiceId: PiperVoiceId): Promise<boolean> {
  return (await cachedVoices()).includes(voiceId);
}

export async function synthesizeWithModel(
  text: string,
  voiceId: PiperVoiceId,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<ArrayBuffer> {
  const vits = await loadVits();
  const blob = await vits.predict({ text, voiceId }, (progress) => {
    const total = progress.total || 0;
    onProgress?.({
      url: progress.url,
      loaded: progress.loaded,
      total,
      percent: total > 0 ? Math.min(100, Math.round((progress.loaded * 100) / total)) : 0,
    });
  });
  return blob.arrayBuffer();
}
