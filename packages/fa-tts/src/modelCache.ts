/**
 * کشِ پایدارِ مدل‌های گفتار (۲٫۱٫۸).
 *
 * خواستهٔ کاربر: «چندین مرتبه مدل گرو را دانلود کردم اما با هر بار پخشِ مجدد
 * این کار لازم است؛ اگر یک‌بار دانلود شده دیگر نباید دوباره دانلود شود».
 *
 * کتابخانهٔ `@diffusionstudio/vits-web` خودش مدل را فقط در OPFS می‌نویسد و
 * تنها وقتی از آن می‌خواند که نشانی، همان نشانی رسمی huggingface باشد. در
 * عمل اما چند جای مختلف می‌تواند بشکند: مرورگری که OPFS ندارد (یا در حالت
 * ناشناس/آی‌فریم محدود است)، نوشتنِ نیمه‌کاره، یا پاک‌شدنِ OPFS. برای همین
 * همان فایل‌ها در «سه لایه» نگه داشته می‌شوند:
 *
 *  ۱) OPFS (همان جایی که کتابخانه انتظار دارد)
 *  ۲) Cache Storage — پایدارتر از حافظهٔ معمولی و در همهٔ مرورگرهای امروزی
 *  ۳) IndexedDB — پشتیبانِ آخر، چون Cache Storage در برخی حالت‌ها خالی می‌شود
 *
 * و از همه مهم‌تر: یک «رهگیرِ fetch» روی رفت‌وآمدِ مدل می‌نشیند. هر بار
 * کتابخانه بخواهد فایل مدل را بگیرد، اول از کش خوانده می‌شود؛ اگر نبود، از
 * شبکه گرفته و برای همیشه ذخیره می‌شود. نتیجه: دانلود فقط یک‌بار.
 */

/**
 * نگاشتِ نشانیِ دارایی‌های اجرایی (هستهٔ ONNX و فونمایزر) به نسخهٔ محلی
 * (۲٫۱٫۳۲). کتابخانه این‌ها را از CDN می‌گیرد؛ اگر شبکه ببندد، مدل دانلود
 * می‌شود ولی هیچ جمله‌ای ساخته نمی‌شود. برنامه با این قلاب همان نشانی‌ها را
 * به فایل‌های کنارِ خودش می‌فرستد.
 */
let assetResolver: ((url: string) => string | null) | null = null;

/** تعیینِ نگاشت‌کنندهٔ دارایی‌های اجرایی (یک‌بار، در آغازِ برنامه) */
export function setAssetResolver(resolver: (url: string) => string | null): void {
  assetResolver = resolver;
}

/** نشانیِ مؤثر برای یک درخواست؛ اگر نگاشت نبود، همان نشانیِ اصلی */
export function resolveAssetUrl(url: string): string {
  if (!assetResolver || !url) return url;
  try {
    return assetResolver(url) ?? url;
  } catch {
    return url;
  }
}

/** نام کش مرورگر؛ با تغییرِ نگارش می‌شود کش‌های قدیمی را رها کرد */
export const MODEL_CACHE_NAME = 'fa-tts-models-v2';
const DB_NAME = 'fa-tts-models';
const DB_VERSION = 1;
const DB_STORE = 'files';

/** آیا این نشانی، فایلِ مدلِ گفتار است؟ (وزن‌ها یا تنظیماتش) */
export function isModelUrl(url: string): boolean {
  return /\.onnx(?:\.json)?(?:\?.*)?$/i.test(url) && /piper|vits|fa_IR/i.test(url);
}

/** کلیدِ یکدستِ کش: نامِ فایل، مستقل از آینه بودنِ نشانی */
export function modelCacheKey(url: string): string {
  const clean = url.split('?')[0].split('#')[0];
  return clean.split('/').at(-1) ?? clean;
}

/** شناسهٔ صدایی که فایلش در کش است (یا null) */
export function voiceFromKey(key: string): string | null {
  const match = /^(fa_[A-Z]{2}-[A-Za-z0-9_]+-(?:x_low|low|medium|high))\.onnx$/.exec(key);
  return match ? match[1] : null;
}

type CacheLike = {
  match: (request: unknown) => Promise<Response | undefined>;
  put: (request: unknown, response: Response) => Promise<void>;
  keys?: () => Promise<unknown[]>;
  delete?: (request: unknown) => Promise<boolean>;
};

function cacheStorage(): { open: (name: string) => Promise<CacheLike> } | null {
  const api = (globalThis as unknown as {
    caches?: { open: (name: string) => Promise<CacheLike> };
  }).caches;
  return api && typeof api.open === 'function' ? api : null;
}

/* ------------------------------------------------------------------ *
 * IndexedDB (پشتیبان)
 * ------------------------------------------------------------------ */

function idb(): Promise<IDBDatabase | null> {
  const api = (globalThis as unknown as { indexedDB?: IDBFactory }).indexedDB;
  if (!api) return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = api.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

async function idbGet(key: string): Promise<Blob | null> {
  const db = await idb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const request = tx.objectStore(DB_STORE).get(key);
      request.onsuccess = () => {
        const value = request.result as unknown;
        resolve(value instanceof Blob ? value : null);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, blob: Blob): Promise<void> {
  const db = await idb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await idb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbKeys(): Promise<string[]> {
  const db = await idb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const request = tx.objectStore(DB_STORE).getAllKeys();
      request.onsuccess = () => resolve((request.result as IDBValidKey[]).map(String));
      request.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/* ------------------------------------------------------------------ *
 * خواندن/نوشتنِ کش
 * ------------------------------------------------------------------ */

/** فایل مدل از کش (اول Cache Storage، بعد IndexedDB) */
export async function readModelCache(url: string): Promise<Blob | null> {
  const key = modelCacheKey(url);
  const api = cacheStorage();
  if (api) {
    try {
      const cache = await api.open(MODEL_CACHE_NAME);
      const hit = await cache.match(key);
      if (hit) {
        const blob = await hit.blob();
        if (blob.size > 0) return blob;
      }
    } catch {
      /* بی‌اثر: سراغ لایهٔ بعد می‌رویم */
    }
  }
  const stored = await idbGet(key);
  if (stored && stored.size > 0) {
    /** اگر IndexedDB داشت و Cache Storage نه، کش مرورگر را هم پر می‌کنیم */
    if (api) void writeModelCache(url, stored);
    return stored;
  }
  return null;
}

/** ذخیره در هر سه لایه (هر کدام که ممکن بود) */
export async function writeModelCache(url: string, blob: Blob): Promise<void> {
  const key = modelCacheKey(url);
  const api = cacheStorage();
  if (api) {
    try {
      const cache = await api.open(MODEL_CACHE_NAME);
      await cache.put(key, new Response(blob));
    } catch {
      /* بی‌اثر */
    }
  }
  await idbPut(key, blob);
}

async function deleteModelCache(url: string): Promise<void> {
  const key = modelCacheKey(url);
  const api = cacheStorage();
  if (api) {
    try {
      const cache = await api.open(MODEL_CACHE_NAME);
      await cache.delete?.(key);
    } catch {
      /* بی‌اثر */
    }
  }
  await idbDelete(key);
}

/** صدای‌هایی که وزنِ مدلشان در کش هست (بدونِ نیاز به شبکه) */
export async function cachedVoices(): Promise<string[]> {
  const keys = new Set<string>();
  const api = cacheStorage();
  if (api) {
    try {
      const cache = await api.open(MODEL_CACHE_NAME);
      const list = (await cache.keys?.()) ?? ([] as unknown[]);
      list.forEach((entry) => {
        const raw = typeof entry === 'string' ? entry : String((entry as { url?: string }).url ?? '');
        keys.add(modelCacheKey(raw));
      });
    } catch {
      /* بی‌اثر */
    }
  }
  (await idbKeys()).forEach((key) => keys.add(key));
  const voices = new Set<string>();
  keys.forEach((key) => {
    const voice = voiceFromKey(key);
    if (voice) voices.add(voice);
  });
  return [...voices];
}

/** حذف کاملِ یک مدل از همهٔ لایه‌ها */
export async function forgetModel(files: string[]): Promise<void> {
  for (const url of files) await deleteModelCache(url);
}

/* ------------------------------------------------------------------ *
 * رهگیرِ fetch
 * ------------------------------------------------------------------ */

/**
 * هر درخواستِ فایل مدل، اول از کش پاسخ می‌گیرد. اگر نبود، از شبکه گرفته و
 * همان لحظه ذخیره می‌شود (بدونِ اینکه بدنهٔ پاسخِ اصلی دست بخورد، چون
 * لایهٔ دانلودِ ما پیشرفت را از همان بدنه می‌خواند).
 */
export function installModelFetchCache(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { fetch: typeof fetch; __faTtsFetchPatched?: boolean };
  if (typeof w.fetch !== 'function' || w.__faTtsFetchPatched) return;
  w.__faTtsFetchPatched = true;
  const original = w.fetch.bind(window);
  w.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : typeof input === 'object' && input && 'url' in input
            ? String((input as Request).url)
            : '';
    /**
     * اول دارایی‌های اجرایی: `ort-wasm*.wasm` و `piper_phonemize.*` از CDN
     * می‌آمدند و اگر شبکه بسته باشد اجرا شکست می‌خورد (۲٫۱٫۳۲).
     */
    const localAsset = resolveAssetUrl(url);
    if (localAsset !== url) return original(localAsset, init);
    if (!url || !isModelUrl(url)) return original(input as RequestInfo, init);
    const cached = await readModelCache(url);
    if (cached) {
      return new Response(cached, {
        status: 200,
        headers: {
          'Content-Type': url.endsWith('.json') ? 'application/json' : 'application/octet-stream',
          'Content-Length': String(cached.size),
          'X-FaTts-Cache': 'hit',
        },
      });
    }
    const response = await original(input as RequestInfo, init);
    if (response.ok) {
      /** بدنهٔ اصلی دست‌نخورده برمی‌گردد؛ یک نسخه برای کش برداشته می‌شود */
      try {
        const copy = response.clone();
        copy
          .blob()
          .then((blob) => writeModelCache(url, blob))
          .catch(() => undefined);
      } catch {
        /* بی‌اثر */
      }
    }
    return response;
  };

  /**
   * فایل‌های `.data`/`.wasm` فونمایزر گاهی با XMLHttpRequest گرفته می‌شوند
   * (emscripten بسته به بیلد). این‌جا هم همان نگاشت اعمال می‌شود (۲٫۱٫۳۲).
   */
  const xhr = (window as unknown as { XMLHttpRequest?: typeof XMLHttpRequest }).XMLHttpRequest;
  const proto = xhr?.prototype as
    | (XMLHttpRequest & { __faTtsPatched?: boolean })
    | undefined;
  if (proto && !proto.__faTtsPatched) {
    proto.__faTtsPatched = true;
    const originalOpen = proto.open;
    proto.open = function patchedOpen(
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      const raw = typeof url === 'string' ? url : url.href;
      const local = resolveAssetUrl(raw);
      return (originalOpen as unknown as (...args: unknown[]) => void).call(
        this,
        method,
        local,
        ...rest,
      );
    } as typeof proto.open;
  }
}

/** درخواستِ ماندگاریِ حافظه؛ یک‌بار و بی‌صدا */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    const storage = (navigator as unknown as { storage?: StorageManager }).storage;
    if (!storage?.persist) return false;
    if (storage.persisted && (await storage.persisted())) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}

/** آیا فایلِ مدل در کش هست؟ */
export async function hasModelFile(url: string): Promise<boolean> {
  try {
    return Boolean(await readModelCache(url));
  } catch {
    return false;
  }
}
