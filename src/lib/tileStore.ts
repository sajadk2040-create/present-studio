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

/* ------------------------- بسته‌ی نقشه (فایل) ------------------------- */

/**
 * بسته‌ی نقشه: یک فایل JSON با کاشی‌های ذخیره‌شده (به‌صورت base64).
 *
 * کاربرد: نقشه را یک‌بار در مرورگری که اینترنت دارد باز می‌کنی، «دانلود بسته»
 * را می‌زنی، و همان فایل را در هر جای دیگری (مثلاً پیش‌نمایش بدون اینترنت)
 * بارگذاری می‌کنی تا نقشه‌ی خیابانی همان‌جا هم بیاید.
 */
export interface TilePack {
  app: 'present-studio';
  version: 1;
  createdAt: string;
  tiles: Array<{
    z: number;
    x: number;
    y: number;
    label: boolean;
    source: string;
    /** PNG به‌صورت base64 (بدون پیشوند data:) */
    data: string;
  }>;
}

const PACK_APP = 'present-studio';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(text: string): ArrayBuffer {
  const binary = atob(text);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return buffer;
}

function allStoredRecords(): Promise<Array<{ meta: StoredTileMeta; blob: Blob }>> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve([]);
          return;
        }
        try {
          const tx = db.transaction(STORE, 'readonly');
          const request = tx.objectStore(STORE).openCursor();
          const records: Array<{ meta: StoredTileMeta; blob: Blob }> = [];
          request.onsuccess = () => {
            const cursor = request.result;
            if (!cursor) {
              resolve(records);
              return;
            }
            const value = cursor.value as Record_;
            if (value?.blob && value.meta) records.push({ meta: value.meta, blob: value.blob });
            cursor.continue();
          };
          request.onerror = () => resolve(records);
        } catch {
          resolve([]);
        }
      }),
  );
}

/** ساخت فایل بسته از کاشی‌های ذخیره‌شده */
export async function exportTilePack(): Promise<Blob | null> {
  const records = await allStoredRecords();
  if (!records.length) return null;
  const tiles: TilePack['tiles'] = [];
  for (const record of records) {
    const buffer = new Uint8Array(await record.blob.arrayBuffer());
    tiles.push({
      z: record.meta.z,
      x: record.meta.x,
      y: record.meta.y,
      label: Boolean(record.meta.label),
      source: record.meta.source,
      data: bytesToBase64(buffer),
    });
  }
  const pack: TilePack = {
    app: PACK_APP,
    version: 1,
    createdAt: new Date().toISOString(),
    tiles,
  };
  return new Blob([JSON.stringify(pack)], { type: 'application/json' });
}

/** بارگذاری بسته‌ی نقشه از فایل؛ تعداد کاشی‌های واردشده برمی‌گردد */
export async function importTilePack(file: Blob): Promise<number> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<TilePack>;
  if (parsed?.app !== PACK_APP || !Array.isArray(parsed.tiles)) {
    throw new Error('این فایل بسته‌ی نقشه‌ی این برنامه نیست.');
  }
  let imported = 0;
  for (const tile of parsed.tiles) {
    try {
      const bytes = base64ToBytes(tile.data);
      const blob = new Blob([bytes], { type: 'image/png' });
      await putStoredTile(tile.z, tile.x, tile.y, blob, tile.source ?? 'pack', Boolean(tile.label));
      imported += 1;
    } catch {
      /* کاشی خراب نادیده گرفته می‌شود */
    }
  }
  return imported;
}
