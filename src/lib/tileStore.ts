/**
 * انبار دائمی کاشی‌های نقشه در IndexedDB.
 *
 * هدف: «برش و ذخیره‌ی نقشه». یک‌بار که کاشی‌ها (با هر منبعی که در شبکه‌ی شما
 * باز است) گرفته شوند، همین‌جا ذخیره می‌شوند و از آن به بعد نقشه **بدون هیچ
 * درخواست شبکه‌ای** رسم می‌شود: هنگام پخش، هنگام خروجی ویدیو و حتی وقتی
 * اینترنت قطع است یا سرور کاشی ۴۰۳ می‌دهد.
 *
 * کلید ذخیره فقط «z/x/y» است (نه نام منبع) تا اگر روزی منبع عوض شد، کاشی‌های
 * ذخیره‌شده همچنان استفاده شوند.
 */

const DB_NAME = 'present-studio-tiles';
const DB_VERSION = 1;
const STORE = 'tiles';

export interface StoredTileMeta {
  key: string;
  source: string;
  z: number;
  x: number;
  y: number;
  label: boolean;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function isTileStoreAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase | null> {
  if (!isTileStoreAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tileKey(z: number, x: number, y: number, label = false): string {
  return `${label ? 'l' : 't'}/${z}/${x}/${y}`;
}

type Record_ = { blob: Blob; meta: StoredTileMeta };

export async function getStoredTile(
  z: number,
  x: number,
  y: number,
  label = false,
): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(tileKey(z, x, y, label));
      request.onsuccess = () => {
        const record = request.result as Record_ | undefined;
        resolve(record?.blob ?? null);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putStoredTile(
  z: number,
  x: number,
  y: number,
  blob: Blob,
  source: string,
  label = false,
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const meta: StoredTileMeta = {
        key: tileKey(z, x, y, label),
        source,
        z,
        x,
        y,
        label,
        savedAt: Date.now(),
      };
      tx.objectStore(STORE).put({ blob, meta } as Record_, meta.key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** تعداد کاشی‌های ذخیره‌شده و حجم تقریبی آن‌ها */
export async function storedTileStats(): Promise<{ count: number; bytes: number }> {
  const db = await openDb();
  if (!db) return { count: 0, bytes: 0 };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const request = store.openCursor();
      let count = 0;
      let bytes = 0;
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) {
          resolve({ count, bytes });
          return;
        }
        const record = cursor.value as Record_;
        count += 1;
        bytes += record?.blob?.size ?? 0;
        cursor.continue();
      };
      request.onerror = () => resolve({ count: 0, bytes: 0 });
    } catch {
      resolve({ count: 0, bytes: 0 });
    }
  });
}

export async function clearStoredTiles(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
