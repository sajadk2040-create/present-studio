/**
 * کاشی‌های نقشه‌ی خیابانی (رستر) با کش تصویر.
 *
 * نکته‌ی مهم: بیشتر سرورهای کاشی (مثلاً `tile.openstreetmap.org`) هدر
 * `Access-Control-Allow-Origin` نمی‌فرستند؛ اگر تصویر را با `crossOrigin`
 * بخواهیم، مرورگر آن را دور می‌زند و نقشه خالی می‌ماند. پس دو حالت داریم:
 *
 *  - `plain` (بدون crossOrigin): برای بوم انتخاب‌گر نقطه که هرگز خروجی گرفته
 *    نمی‌شود؛ آلوده‌شدن بوم در این حالت بی‌اهمیت است و همه‌ی منابع کار می‌کنند.
 *  - `cors` (با crossOrigin): فقط برای بوم اصلی که باید سالم بماند تا خروجی
 *    ویدیو/تصویر ممکن باشد؛ اول منابعی امتحان می‌شوند که CORS دارند (CARTO، Esri).
 */

import { getStoredTile, isTileStoreAvailable, putStoredTile } from './tileStore';

export interface TileSource {
  name: string;
  label: string;
  attribution: string;
  maxZoom: number;
  url: (z: number, x: number, y: number) => string;
  /**
   * لایه‌ی برچسب (نام معابر/خیابان‌ها) که روی کاشی پایه کشیده می‌شود؛ برای
   * خوانا ماندن نام‌ها جدا از کاشی پایه گرفته می‌شود.
   */
  overlay?: (z: number, x: number, y: number) => string;
  /** کاشی پایه خودش تیره است (بازرنگ‌کردن سبک‌تر لازم است) */
  darkBase?: boolean;
  /** این سرویس بدون کلید/توکن واترمارک یا خطا می‌دهد (مثل CARTO از ۲۰۲۶) */
  requiresKey?: boolean;
  /**
   * سیاست Referer برای این سرویس. بعضی سرورها (ویکی‌مدیا) بدون Referer خطای
   * ۴۰۳ می‌دهند و بعضی دیگر با Referer ناشناس؛ پیش‌فرض «بدون Referer» است.
   */
  referrer?: 'no-referrer' | 'origin';
}

export const TILE_SOURCES: TileSource[] = [
  {
    name: 'osm',
    label: 'آزاد (OpenStreetMap)',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  },
  {
    name: 'osm-de',
    label: 'آزاد (OpenStreetMap آلمان — آینه)',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    url: (z, x, y) => `https://tile.openstreetmap.de/${z}/${x}/${y}.png`,
  },
  {
    name: 'osm-hot',
    label: 'آزاد (HOT / OSM فرانسه — آینه)',
    attribution: '© OpenStreetMap contributors · HOT',
    maxZoom: 19,
    url: (z, x, y) => `https://${'ab'[(x + y) % 2]}.tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`,
  },
  {
    name: 'carto-dark',
    label: 'تیره (CARTO — کلید می‌خواهد)',
    attribution: '© OpenStreetMap · © CARTO',
    maxZoom: 20,
    darkBase: true,
    // از سپتامبر ۲۰۲۶ کارتو بدون کلید واترمارک «API KEY REQUIRED» می‌گذارد
    requiresKey: true,
    url: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/dark_nolabels/${z}/${x}/${y}.png`,
    overlay: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/dark_only_labels/${z}/${x}/${y}@2x.png`,
  },
  {
    name: 'carto-light',
    label: 'روشن (CARTO — کلید می‌خواهد)',
    attribution: '© OpenStreetMap · © CARTO',
    maxZoom: 20,
    requiresKey: true,
    url: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/light_nolabels/${z}/${x}/${y}.png`,
    overlay: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/light_only_labels/${z}/${x}/${y}@2x.png`,
  },
  {
    name: 'esri',
    label: 'خیابانی (Esri)',
    attribution: '© Esri · OpenStreetMap',
    maxZoom: 19,
    url: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
  },
  {
    name: 'esri-dark',
    label: 'تیره‌ی خوانا (Esri)',
    attribution: '© Esri · OpenStreetMap · HERE',
    maxZoom: 19,
    darkBase: true,
    url: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${z}/${y}/${x}`,
    // لایه‌ی مرجع: نام معابر و خیابان‌ها با وضوح کامل
    overlay: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/${z}/${y}/${x}`,
  },
  {
    name: 'esri-satellite',
    label: 'ماهواره‌ای (Esri)',
    attribution: '© Esri · Maxar · Earthstar Geographics',
    maxZoom: 19,
    url: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  },
  {
    name: 'wikimedia',
    label: 'روشن (Wikimedia)',
    attribution: '© OpenStreetMap · Wikimedia',
    maxZoom: 19,
    // ویکی‌مدیا بدون Referer درخواست را ۴۰۳ می‌کند
    referrer: 'origin',
    url: (z, x, y) => `https://maps.wikimedia.org/osm-intl/${z}/${x}/${y}.png`,
  },
];

export const BUILTIN_TILE_SOURCES = TILE_SOURCES;

export type TileMode = 'cors' | 'plain';

/* ------------------------------- منبع سفارشی ------------------------------- */

const CUSTOM_KEY = 'present-studio:tiles:custom';
let customTemplate: string | null = null;

function applyCustom(): void {
  const existing = TILE_SOURCES.findIndex((item) => item.name === 'custom');
  if (!customTemplate) {
    if (existing >= 0) TILE_SOURCES.splice(existing, 1);
    return;
  }
  const source: TileSource = {
    name: 'custom',
    label: 'سفارشی',
    attribution: 'منبع سفارشی کاشی',
    maxZoom: 19,
    url: (z, x, y) =>
      customTemplate!
        .replace('{z}', String(z))
        .replace('{x}', String(x))
        .replace('{y}', String(y)),
  };
  if (existing >= 0) TILE_SOURCES.splice(existing, 1);
  TILE_SOURCES.unshift(source);
}

try {
  if (typeof localStorage !== 'undefined') {
    customTemplate = localStorage.getItem(CUSTOM_KEY);
    applyCustom();
  }
} catch {
  /* دسترسی به حافظه نداریم */
}

/** تعیین قالب کاشی سفارشی؛ مثال: https://host/{z}/{x}/{y}.png */
export function setCustomTileTemplate(template: string | null): void {
  const clean = (template ?? '').trim();
  customTemplate =
    clean && clean.includes('{z}') && clean.includes('{x}') && clean.includes('{y}')
      ? clean
      : null;
  try {
    if (typeof localStorage !== 'undefined') {
      if (customTemplate) localStorage.setItem(CUSTOM_KEY, customTemplate);
      else localStorage.removeItem(CUSTOM_KEY);
    }
  } catch {
    /* بی‌اثر */
  }
  applyCustom();
}

export function getCustomTileTemplate(): string | null {
  return customTemplate;
}

/* --------------------------- منبع سالمِ انتخاب‌شده --------------------------- */

// نسخه‌ی کلید عوض شد تا ترجیح‌های قدیمی (مثلاً CARTO بدون کلید) پاک شوند و
// پیش‌فرض تازه «Esri Dark بی‌کلید» اعمال شود
const PREFERRED_KEY = 'present-studio:tiles:preferred:v3';
let preferredName: string | null = null;

try {
  if (typeof localStorage !== 'undefined') preferredName = localStorage.getItem(PREFERRED_KEY);
} catch {
  /* بی‌اثر */
}

// منبع ذخیره‌شده‌ای که امروز بدون کلید کار نمی‌کند (CARTO) نادیده گرفته می‌شود
if (preferredName) {
  const saved = TILE_SOURCES.find((item) => item.name === preferredName);
  if (saved?.requiresKey) preferredName = null;
}

/**
 * منبعی که در این شبکه جواب داده را ذخیره می‌کند تا دفعه‌ی بعد نقشه از همان
 * شروع شود (و درخواست‌های ۴۰۳ تکراری فرستاده نشود).
 */
export function setPreferredSource(name: string | null): void {
  preferredName = name && TILE_SOURCES.some((item) => item.name === name) ? name : null;
  try {
    if (typeof localStorage !== 'undefined') {
      if (preferredName) localStorage.setItem(PREFERRED_KEY, preferredName);
      else localStorage.removeItem(PREFERRED_KEY);
    }
  } catch {
    /* بی‌اثر */
  }
}

export function getPreferredSource(): string | null {
  return preferredName;
}

function indexOfSource(name: string | null): number {
  if (!name) return -1;
  return TILE_SOURCES.findIndex((item) => item.name === name);
}

/* --------------------- منابع مسدود (نتیجه‌ی آزمایش دسترسی) --------------------- */

const BLOCKED_KEY = 'present-studio:tiles:blocked:v3';
let blockedNames: string[] = [];

try {
  if (typeof localStorage !== 'undefined') {
    blockedNames = JSON.parse(localStorage.getItem(BLOCKED_KEY) ?? '[]');
    if (!Array.isArray(blockedNames)) blockedNames = [];
  }
} catch {
  blockedNames = [];
}

/**
 * منابعی که در شبکه‌ی فعلی جواب نمی‌دهند را ثبت می‌کند تا در پخش هم درخواست
 * تکراری (خطای ۴۰۳ در کنسول) فرستاده نشود. اگر همه مسدود باشند، لیست نادیده
 * گرفته می‌شود تا نقشه هیچ‌وقت کاملاً بی‌کاشی نماند.
 */
export function setBlockedSources(names: string[]): void {
  blockedNames = [...new Set(names.filter((name) => indexOfSource(name) >= 0))];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BLOCKED_KEY, JSON.stringify(blockedNames));
    }
  } catch {
    /* بی‌اثر */
  }
}

export function getBlockedSources(): string[] {
  return [...blockedNames];
}

/** نمایه‌ی منابعي که فعلاً امتحان می‌شوند (به ترتیب اولویت) */
function orderedIndexes(priority: string[]): number[] {
  const seen = new Set<number>();
  const push = (name: string | null) => {
    const index = indexOfSource(name);
    if (index >= 0 && !seen.has(index)) {
      seen.add(index);
      result.push(index);
    }
  };
  const result: number[] = [];
  priority.forEach(push);
  TILE_SOURCES.forEach((source) => push(source.name));
  // منابعی که بدون کلید واترمارک/خطا می‌دهند (مثل CARTO از ۲۰۲۶) خودکار
  // استفاده نمی‌شوند مگر اینکه کاربر خودش آن‌ها را انتخاب کرده باشد.
  const usable = result.filter(
    (index) =>
      !blockedNames.includes(TILE_SOURCES[index].name) &&
      (!TILE_SOURCES[index].requiresKey || TILE_SOURCES[index].name === preferredName),
  );
  return usable.length ? usable : result;
}

/** منبع پیش‌فرض (اگر قالب سفارشی تنظیم شده باشد، همان اول می‌آید) */
export function defaultTileSource(): TileSource {
  return TILE_SOURCES[0];
}

/**
 * نمایه‌ی منبع پیشنهادی برای شروع: منبعی که قبلاً جواب داده، بعد منبع سفارشی،
 * وگرنه Esri (که در بیشتر شبکه‌ها باز است).
 */
export function defaultTileIndex(dark = true): number {
  const remembered = indexOfSource(preferredName);
  if (remembered >= 0 && !blockedNames.includes(preferredName!)) return remembered;
  // پیش‌فرض‌ها فقط از منابع «بی‌کلید» انتخاب می‌شوند:
  //  تم تیره  → Esri Dark Gray (پایه‌ی تیره + لایه‌ی نام معابر، بدون کلید)
  //  تم روشن  → Esri Street Map
  // اگر Esri در شبکه‌ای مسدود باشد، نقشه به OpenStreetMap می‌افتد و همان‌جا با
  // «حالت شب» تیره و خوانا می‌شود (بدون کلید و بدون واترمارک).
  const first = orderedIndexes([
    dark ? 'esri-dark' : 'esri',
    'osm',
    'osm-de',
    'osm-hot',
    'esri',
    'wikimedia',
    'custom',
  ]);
  return first[0] ?? 0;
}

/** ترتیب منابعی که لایه‌ی برچسب (نام معابر) دارند؛ اگر اولی مسدود بود، بعدی */
function overlayOrder(dark: boolean): number[] {
  const active = defaultTileIndex(dark);
  const rest = tileSourceOrder(dark);
  const order = TILE_SOURCES[active]?.overlay ? [active, ...rest] : rest;
  return order.filter((index) => {
    const source = TILE_SOURCES[index];
    return Boolean(source?.overlay) && !blockedNames.includes(source.name);
  });
}

/** اولین منبعی که لایه‌ی برچسب دارد (برای نام معابر) */
function firstSourceWithOverlay(dark: boolean): TileSource | null {
  const index = overlayOrder(dark)[0];
  return index === undefined ? null : TILE_SOURCES[index];
}

/**
 * نام منبعی که واقعاً برای کاشی پایه استفاده می‌شود؛ برای نمایش در پانوشت
 * («منبع: …») و عیب‌یابی کاربر.
 */
export function activeSourceAttribution(dark = true): string {
  const index = defaultTileIndex(dark);
  return TILE_SOURCES[index]?.attribution ?? '';
}

/** ترتیب منابع برای انتخاب‌گر نقطه و بوم ارائه، یکسان و مشترک */
export function tileSourceOrder(dark = true): number[] {
  return orderedIndexes([
    preferredName ?? '',
    dark ? 'esri-dark' : 'esri',
    'osm',
    'osm-de',
    'osm-hot',
    'esri',
    'custom',
    dark ? 'carto-dark' : 'carto-light',
    'esri-satellite',
    'wikimedia',
  ]);
}

/** آیا کاشی پایه‌ی منبع فعال خودش تیره است؟ (بازرنگ سبک‌تر) */
export function activeSourceIsDarkBase(dark = true): boolean {
  const index = defaultTileIndex(dark);
  return Boolean(TILE_SOURCES[index]?.darkBase);
}

/**
 * آیا منبع فعال خودش لایه‌ی نام معابر دارد؟ اگر پایه نوشته‌هایش را داخل خودش
 * دارد (OSM)، کشیدن لایه‌ی برچسب اضافه باعث می‌شود نام‌ها دوبار روی هم بیفتند.
 */
export function activeSourceHasOverlay(dark = true): boolean {
  const index = defaultTileIndex(dark);
  return Boolean(TILE_SOURCES[index]?.overlay);
}

/** برچسب منبعی که در حال استفاده است (برای نمایش در هر دو جا) */
export function activeSourceLabel(): string {
  const index = defaultTileIndex();
  return TILE_SOURCES[index]?.label ?? '—';
}

export interface SourceProbe {
  index: number;
  name: string;
  label: string;
  ok: boolean;
  ms: number;
  /** بدون کلید، تصویر واترمارک «API KEY REQUIRED» می‌آید (CARTO) */
  requiresKey: boolean;
}

/**
 * همه‌ی منابع کاشی را با تصویر ساده آزمایش می‌کند (همان روشی که خود نقشه
 * استفاده می‌کند، پس نتیجه‌اش قابل اعتماد است).
 */
export function probeSources(timeoutMs = 9000): Promise<SourceProbe[]> {
  const ImageCtor = typeof Image !== 'undefined' ? Image : null;
  const targets = TILE_SOURCES.map((source, index) => ({ source, index }));
  if (!ImageCtor) {
    return Promise.resolve(
      targets.map(({ source, index }) => ({
        index,
        name: source.name,
        label: source.label,
        ok: false,
        ms: 0,
        requiresKey: Boolean(source.requiresKey),
      })),
    );
  }
  return Promise.all(
    targets.map(
      ({ source, index }) =>
        new Promise<SourceProbe>((resolve) => {
          const started = Date.now();
          const image = new ImageCtor();
          let settled = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            resolve({
              index,
              name: source.name,
              label: source.label,
              ok,
              ms: Date.now() - started,
              requiresKey: Boolean(source.requiresKey),
            });
          };
          try {
            image.referrerPolicy = source.referrer ?? 'no-referrer';
          } catch {
            /* بی‌اثر */
          }
          const timer = setTimeout(() => finish(false), timeoutMs);
          image.onload = () => {
            clearTimeout(timer);
            finish(true);
          };
          image.onerror = () => {
            clearTimeout(timer);
            finish(false);
          };
          // کاشی نمونه‌ی تهران در زوم ۶
          image.src = source.url(6, 39, 25);
        }),
    ),
  );
}

/**
 * ترتیب منابع برای بوم اصلی: اول منابعی که CORS دارند تا بوم آلوده نشود و
 * خروجی ویدیو/تصویر سالم بماند.
 */
function stageOrder(dark = true): number[] {
  return tileSourceOrder(dark);
}

/* ---------------------------------- کش ---------------------------------- */

type Entry = {
  image: HTMLImageElement | null;
  failed: boolean;
  sourceIndex: number;
  /** مرحله‌ی فعلی در زنجیره‌ی منابع (برای لایه‌ی برچسب) */
  step?: number;
};

class TileCache {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();
  /** وقتی روشن باشد، هر کاشی که از شبکه می‌رسد در IndexedDB ذخیره می‌شود */
  private persist = false;
  /** آدرس‌های blob ساخته‌شده تا آزاد نشوند */
  private blobUrls = new Set<string>();

  /**
   * ذخیره‌ی دائمی کاشی‌ها را روشن/خاموش می‌کند. با روشن‌بودن، نقشه یک‌بار از
   * شبکه گرفته و برای همیشه (بدون اینترنت) در مرورگر می‌ماند.
   */
  setPersist(value: boolean): void {
    this.persist = value;
  }

  isPersisting(): boolean {
    return this.persist;
  }

  /** برای بوم اصلی (خروجی‌محور): اول منابع دارای CORS */
  getStage(z: number, x: number, y: number, dark = true): HTMLImageElement | null {
    return this.load(z, x, y, stageOrder(dark), 'cors');
  }

  /**
   * برای بوم پیش‌نمایش روی صفحه: بدون crossOrigin، چون این بوم هرگز خروجی
   * گرفته نمی‌شود؛ در نتیجه حتی منابعی که CORS ندارند (OpenStreetMap) هم
   * کار می‌کنند و نقشه همیشه دیده می‌شود.
   */
  getStagePreview(z: number, x: number, y: number, dark = true): HTMLImageElement | null {
    return this.load(z, x, y, stageOrder(dark), 'plain');
  }

  /** سازگاری عقب‌رو */
  get(source: TileSource, z: number, x: number, y: number): HTMLImageElement | null {
    const index = TILE_SOURCES.indexOf(source);
    return this.getFrom(index, z, x, y, 'cors');
  }

  /** از یک منبع مشخص به بعد (برای انتخاب دستی منبع در انتخاب‌گر) */
  getFrom(
    startIndex: number,
    z: number,
    x: number,
    y: number,
    mode: TileMode = 'cors',
  ): HTMLImageElement | null {
    const index = Math.max(0, Math.min(TILE_SOURCES.length - 1, startIndex));
    const order = [index, ...tileSourceOrder().filter((i) => i !== index)];
    return this.load(z, x, y, order, mode);
  }

  private load(
    z: number,
    x: number,
    y: number,
    order: number[],
    mode: TileMode,
  ): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const key = `${mode}/${order[0]}/${z}/${x}/${y}`;
    const found = this.entries.get(key);
    if (found) return found.image;

    const entry: Entry = { image: null, failed: false, sourceIndex: order[0] };
    this.entries.set(key, entry);
    // اول انبار دائمی مرورگر (اگر کاشی قبلاً ذخیره شده باشد، بدون شبکه رسم می‌شود)
    this.fromStore(entry, key, order, z, x, y, mode);

    if (this.entries.size > 450) {
      const firstKey = this.entries.keys().next().value;
      if (firstKey) this.entries.delete(firstKey);
    }
    return null;
  }

  /** تلاش برای خواندن کاشی از انبار دائمی؛ اگر نبود، از شبکه گرفته می‌شود */
  private fromStore(
    entry: Entry,
    key: string,
    order: number[],
    z: number,
    x: number,
    y: number,
    mode: TileMode,
  ): void {
    if (
      !isTileStoreAvailable() ||
      typeof Image === 'undefined' ||
      typeof URL === 'undefined' ||
      !URL.createObjectURL
    ) {
      this.request(entry, key, order, 0, z, x, y, mode);
      return;
    }
    getStoredTile(z, x, y)
      .then((blob) => {
        if (!blob) {
          this.request(entry, key, order, 0, z, x, y, mode);
          return;
        }
        const url = URL.createObjectURL(blob);
        this.blobUrls.add(url);
        const image = new Image();
        if (mode === 'cors') image.crossOrigin = 'anonymous';
        image.onload = () => {
          entry.image = image;
          this.emit();
        };
        image.onerror = () => {
          URL.revokeObjectURL(url);
          this.blobUrls.delete(url);
          this.request(entry, key, order, 0, z, x, y, mode);
        };
        image.src = url;
      })
      .catch(() => this.request(entry, key, order, 0, z, x, y, mode));
  }

  /** ذخیره‌ی کاشی در انبار دائمی (اگر روشن باشد و دسترسی CORS اجازه بدهد) */
  private persistTile(
    image: HTMLImageElement,
    url: string,
    z: number,
    x: number,
    y: number,
    label: boolean,
    sourceName: string,
  ): void {
    if (!this.persist || typeof document === 'undefined') return;
    const save = async () => {
      try {
        let blob: Blob | null = null;
        try {
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth || 256;
          canvas.height = image.naturalHeight || 256;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(image, 0, 0);
            blob = await new Promise<Blob | null>((resolve) => {
              try {
                canvas.toBlob((result) => resolve(result), 'image/png');
              } catch {
                resolve(null);
              }
            });
          }
        } catch {
          blob = null;
        }
        if (!blob || !blob.size) {
          const response = await fetch(url, {
            mode: 'cors',
            referrerPolicy: 'no-referrer',
            credentials: 'omit',
          });
          if (!response.ok) return;
          blob = await response.blob();
        }
        if (blob && blob.size) await putStoredTile(z, x, y, blob, sourceName, label);
      } catch {
        /* ذخیره‌سازی اختیاری است؛ خطا نادیده گرفته می‌شود */
      }
    };
    void save();
  }

  private request(
    entry: Entry,
    key: string,
    order: number[],
    step: number,
    z: number,
    x: number,
    y: number,
    mode: TileMode,
  ): void {
    const index = order[step];
    const source = TILE_SOURCES[index];
    if (!source) {
      entry.failed = true;
      return;
    }
    const image = new Image();
    // فقط در مرورگر لازم است؛ در محیط تست بدون DOM باعث می‌شود تصویر لود نشود
    if (typeof window !== 'undefined' && mode === 'cors') image.crossOrigin = 'anonymous';
    // بسیاری از سرورهای کاشی درخواست‌های دارای Referer سایت‌های ناشناس را با
    // 403 رد می‌کنند؛ فرستادن بدون Referer امن‌ترین حالت است.
    try {
      image.referrerPolicy = source.referrer ?? 'no-referrer';
    } catch {
      /* مرورگر قدیمی */
    }
    const sourceUrl = source.url(z, x, y);
    image.onload = () => {
      entry.image = image;
      entry.sourceIndex = index;
      this.emit();
      this.persistTile(image, sourceUrl, z, x, y, false, source.name);
    };
    image.onerror = () => {
      if (step + 1 < order.length) {
        this.request(entry, key, order, step + 1, z, x, y, mode);
      } else {
        // ورودی ناموفق می‌ماند تا هر فریم درخواست تکراری فرستاده نشود
        entry.failed = true;
      }
    };
    image.src = sourceUrl;
  }

  onLoad(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  /** پاک‌کردن کاشی‌های ناموفق تا «تلاش دوباره» واقعاً درخواست تازه بفرستد */
  resetFailed(): void {
    const keys: string[] = [];
    this.entries.forEach((entry, key) => {
      if (!entry.image) keys.push(key);
    });
    keys.forEach((key) => this.entries.delete(key));
    this.emit();
  }

  /**
   * لایه‌ی برچسب (نام معابر) برای همان کاشی؛ جدا از پایه کش می‌شود تا همیشه
   * با وضوح کامل و بدون بازرنگ‌شدن روی نقشه بیفتد.
   */
  getLabels(
    z: number,
    x: number,
    y: number,
    dark = true,
    mode: TileMode = 'plain',
  ): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const order = overlayOrder(dark);
    if (!order.length) return null;
    const key = `label/${mode}/${dark ? 'dark' : 'light'}/${z}/${x}/${y}`;
    const found = this.entries.get(key);
    if (found) return found.image;
    const entry: Entry = {
      image: null,
      failed: false,
      sourceIndex: order[0],
      step: 0,
    };
    this.entries.set(key, entry);
    this.requestLabel(entry, order, 0, z, x, y, mode);
    return null;
  }

  /** درخواست لایه‌ی برچسب؛ اگر منبع خطا داد، منبع برچسب بعدی امتحان می‌شود */
  private requestLabel(
    entry: Entry,
    order: number[],
    step: number,
    z: number,
    x: number,
    y: number,
    mode: TileMode,
  ): void {
    const index = order[step];
    const source = TILE_SOURCES[index];
    if (!source?.overlay) {
      entry.failed = true;
      return;
    }
    const image = new Image();
    if (typeof window !== 'undefined' && mode === 'cors') {
      image.crossOrigin = 'anonymous';
    }
    try {
      image.referrerPolicy = source.referrer ?? 'no-referrer';
    } catch {
      /* بی‌اثر */
    }
    const overlayUrl = source.overlay(z, x, y);
    image.onload = () => {
      entry.image = image;
      entry.sourceIndex = index;
      this.emit();
      this.persistTile(image, overlayUrl, z, x, y, true, source.name);
    };
    image.onerror = () => {
      if (step + 1 < order.length) {
        entry.step = step + 1;
        this.requestLabel(entry, order, step + 1, z, x, y, mode);
      } else {
        entry.failed = true;
      }
    };
    image.src = overlayUrl;
  }

  /** وضعیت یک کاشی مشخص در کش */
  status(
    z: number,
    x: number,
    y: number,
    mode: TileMode = 'cors',
    index = 0,
  ): 'pending' | 'failed' | 'ready' {
    const key = `${mode}/${index}/${z}/${x}/${y}`;
    const entry = this.entries.get(key);
    if (!entry) return 'pending';
    if (entry.image) return 'ready';
    return entry.failed ? 'failed' : 'pending';
  }

  stats(mode?: TileMode): { loaded: number; failed: number; pending: number } {
    let loaded = 0;
    let failed = 0;
    let pending = 0;
    this.entries.forEach((entry, key) => {
      if (mode && !key.startsWith(`${mode}/`)) return;
      if (entry.image) loaded += 1;
      else if (entry.failed) failed += 1;
      else pending += 1;
    });
    return { loaded, failed, pending };
  }
}

export const tileCache = new TileCache();

/* ----------------------- هم‌رنگ‌کردن کاشی با تم (دیوتون) ----------------------- */

const tintedCache = new Map<string, HTMLCanvasElement>();

export interface StyledTileOptions {
  /**
   * duotone: پایه‌ی تیره‌ی بی‌نوشته (CARTO Dark / Esri Dark) → تیرگی‌ها به رنگ
   * پس‌زمینه‌ی تم و روشنایی‌ها (معابر) به رنگ تأکیدی نگاشت می‌شوند؛ نتیجه همان
   * «نقشه‌ی ایران» است: زمینه‌ی تقریباً مشکی + خیابان‌های فیروزه‌ای.
   * soft: فقط کمی هم‌رنگ‌کردن (وقتی نمی‌توان پیکسل‌ها را خواند).
   * strong: پایه‌ی روشن با هم‌رنگ‌کردن کامل + تیره‌کردن.
   * night: پایه‌ی روشن (OSM) در تم تیره → «حالت شب» قاعده‌محور: زمین تیره،
   *   خیابان‌های سفید فیروزه‌ای، نوشته‌های تیره براق/سفید (خوانا)، آب و پارک تیره.
   */
  mode?: 'duotone' | 'soft' | 'strong' | 'night';
  /** رنگ پس‌زمینه‌ی تم؛ تیرگی‌های نقشه به این رنگ نگاشت می‌شوند */
  bg?: string;
}

function parseHex(value: string): [number, number, number] {
  const text = value.trim().replace('#', '');
  if (text.length === 3) {
    return [
      parseInt(text[0] + text[0], 16),
      parseInt(text[1] + text[1], 16),
      parseInt(text[2] + text[2], 16),
    ];
  }
  const num = parseInt(text.slice(0, 6), 16);
  if (Number.isNaN(num)) return [12, 18, 26];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** کم‌کردن روشنایی پس‌زمینه‌ی تم تا نقشه به سیاهی بزند */
function deepen([r, g, b]: [number, number, number], amount = 0.55): [number, number, number] {
  const k = 1 - amount;
  return [Math.round(r * k), Math.round(g * k), Math.round(b * k)];
}

/**
 * کاشی را به سبک نقشه‌ی ایران بازرنگ می‌کند: پس‌زمینه‌ی تیره، معابر با رنگ تأکیدی
 * (فیروزه‌ای). نام معابر لایه‌ی جداگانه‌ای دارد و این‌جا بازرنگ نمی‌شود، پس
 * خوانایی نوشته‌ها دست‌نخورده می‌ماند. نتیجه برای هر کاشی یک‌بار ساخته و کش
 * می‌شود تا هنگام پخش هزینه‌ی اضافه نداشته باشد.
 */
export function styledTile(
  image: HTMLImageElement,
  accent: string,
  key: string,
  options: StyledTileOptions | boolean = {},
): CanvasImageSource {
  if (typeof document === 'undefined') return image;
  const opts: StyledTileOptions =
    typeof options === 'boolean' ? { mode: options ? 'soft' : 'strong' } : options;
  const mode = opts.mode ?? 'strong';
  const cacheKey = `${mode}|${opts.bg ?? ''}|${key}`;
  const cached = tintedCache.get(cacheKey);
  if (cached) return cached;
  try {
    const width = image.naturalWidth || image.width || 256;
    const height = image.naturalHeight || image.height || 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return image;
    ctx.drawImage(image, 0, 0, width, height);

    if (mode === 'soft') {
      // کاشی پایه از قبل تیره و خوانا است؛ فقط کمی رنگ‌مایه می‌دهیم
      ctx.globalCompositeOperation = 'color';
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    } else if (mode === 'night') {
      // حالت شب روی کاشی روشن: قاعده بر اساس روشنایی و اشباع رنگ
      const base = deepen(parseHex(opts.bg ?? '#111a26'), 0.62);
      const road = parseHex(accent);
      let painted = false;
      try {
        const frame = ctx.getImageData(0, 0, width, height);
        const data = frame.data;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b) / 255;
          const min = Math.min(r, g, b) / 255;
          const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const sat = max > 0 ? (max - min) / max : 0;
          let outR: number;
          let outG: number;
          let outB: number;
          if (sat > 0.2 && lum > 0.12 && lum < 0.94) {
            // آب، پارک، کاربری زمین: تیره با رگه‌ای از همان رنگ
            outR = base[0] + (r - base[0]) * 0.16;
            outG = base[1] + (g - base[1]) * 0.16;
            outB = base[2] + (b - base[2]) * 0.16;
          } else if (lum > 0.95) {
            // خیابان (سفید) → رنگ تأکیدی روشن
            outR = road[0] + (255 - road[0]) * 0.2;
            outG = road[1] + (255 - road[1]) * 0.2;
            outB = road[2] + (255 - road[2]) * 0.2;
          } else if (lum > 0.8) {
            // زمین/بلوک روشن → پس‌زمینه‌ی تیره
            outR = base[0];
            outG = base[1];
            outB = base[2];
          } else if (lum > 0.45) {
            // حاشیه‌ی خیابان‌ها → بین زمینه و تأکیدی
            const t = (0.8 - lum) / 0.35;
            outR = base[0] + (road[0] - base[0]) * (0.35 + 0.35 * t);
            outG = base[1] + (road[1] - base[1]) * (0.35 + 0.35 * t);
            outB = base[2] + (road[2] - base[2]) * (0.35 + 0.35 * t);
          } else {
            // نوشته‌ها و خطوط تیره → روشن و خوانا
            const k = Math.max(0, Math.min(1, (0.45 - lum) / 0.35));
            outR = 210 + 45 * k;
            outG = 240 + 15 * k;
            outB = 236 + 19 * k;
          }
          data[i] = outR;
          data[i + 1] = outG;
          data[i + 2] = outB;
        }
        ctx.putImageData(frame, 0, 0);
        painted = true;
      } catch {
        painted = false;
      }
      if (!painted) {
        // بوم آلوده: نزدیک‌ترین حالت ترکیبی
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = opts.bg ?? '#111a26';
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    } else if (mode === 'duotone') {
      const tone = parseHex(accent);
      const base = deepen(parseHex(opts.bg ?? '#111a26'), 0.6);
      let painted = false;
      try {
        // نگاشت پیکسل‌به‌پیکسل: روشنایی → بین رنگ تم و رنگ تأکیدی
        const frame = ctx.getImageData(0, 0, width, height);
        const data = frame.data;
        // پنجره‌ی روشنایی: زیر «lo» تیرگی (زمین) و بالای «hi» معابر اصلی
        const lo = 0.075;
        const hi = 0.32;
        for (let i = 0; i < data.length; i += 4) {
          const luminance =
            (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          let t = (luminance - lo) / (hi - lo);
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          // منحنی ملایم: خطوط فرعی هم دیده شوند ولی معابر اصلی درخشان بمانند
          t = Math.pow(t, 0.9);
          const glow = 0.16 * t * t * t;
          data[i] = base[0] + (tone[0] - base[0]) * t + (255 - tone[0]) * glow;
          data[i + 1] = base[1] + (tone[1] - base[1]) * t + (255 - tone[1]) * glow;
          data[i + 2] = base[2] + (tone[2] - base[2]) * t + (255 - tone[2]) * glow;
        }
        ctx.putImageData(frame, 0, 0);
        painted = true;
      } catch {
        // بوم آلوده (حالت plain) → روش ترکیبی بدون خواندن پیکسل
        painted = false;
      }
      if (!painted) {
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = opts.bg ?? '#111a26';
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    } else {
      // ۱) رنگ‌مایه‌ی تأکیدی با حفظ روشنایی کاشی
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, width, height);
      // ۲) تیره‌کردن برای هم‌خوانی با پس‌زمینه‌ی تیره‌ی برنامه
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#2b4256';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (tintedCache.size > 900) tintedCache.clear();
    tintedCache.set(cacheKey, canvas);
    return canvas;
  } catch {
    return image;
  }
}

export interface TileRequest {
  z: number;
  x: number;
  y: number;
}

/**
 * پیش‌بارگذاری کاشی‌های لازم برای یک صحنه، پیش از پخش.
 *
 * با اینترنت کند، اگر کاشی‌ها هنگام پخش درخواست شوند نقشه تکه‌تکه و با تأخیر
 * ظاهر می‌شود؛ اینجا همه‌ی کاشی‌های مسیر دوربین از قبل گرفته و در همان کشی که
 * رسم استفاده می‌کند نگه داشته می‌شوند، پس پخش با نقشه‌ی کامل شروع می‌شود.
 */
export async function preloadTiles(
  requests: TileRequest[],
  options: {
    dark?: boolean;
    mode?: TileMode;
    onProgress?: (done: number, total: number) => void;
    timeoutMs?: number;
    /** کاشی‌های گرفته‌شده در انبار دائمی مرورگر ذخیره شوند (برای آفلاین) */
    persist?: boolean;
  } = {},
): Promise<{ done: number; loaded: number; failed: number; total: number }> {
  const { dark = true, mode = 'cors', onProgress, timeoutMs = 40000, persist = false } = options;
  const total = requests.length;
  if (typeof Image === 'undefined' || !total) {
    return { done: 0, loaded: 0, failed: 0, total };
  }
  const index = defaultTileIndex(dark);
  const previousPersist = tileCache.isPersisting();
  if (persist) tileCache.setPersist(true);
  let done = 0;
  let loaded = 0;
  let failed = 0;
  const settle = (ok: boolean) => {
    done += 1;
    if (ok) loaded += 1;
    else failed += 1;
    onProgress?.(done, total);
  };

  await Promise.all(
    requests.map(
      (tile) =>
        new Promise<void>((resolve) => {
          const started = Date.now();
          const poll = () => {
            const status = tileCache.status(tile.z, tile.x, tile.y, mode, index);
            if (status === 'ready') {
              settle(true);
              resolve();
              return;
            }
            if (status === 'failed' || Date.now() - started > timeoutMs) {
              settle(false);
              resolve();
              return;
            }
            tileCache.getFrom(index, tile.z, tile.x, tile.y, mode);
            // لایه‌ی نام معابر هم از قبل کش شود
            tileCache.getLabels(tile.z, tile.x, tile.y, dark, mode);
            setTimeout(poll, 120);
          };
          poll();
        }),
    ),
  );

  if (persist) tileCache.setPersist(previousPersist);
  return { done, total, loaded, failed };
}

/** پاک‌کردن کش کاشی‌های هم‌رنگ (مثلاً وقتی رنگ تأکیدی عوض شود) */
export function clearStyledTiles(): void {
  tintedCache.clear();
}

/** سطح زوم کاشی مناسب برای مقیاس دوربین (پیکسل صفحه به ازای هر واحد جهان) */
export function tileZoomForScale(scale: number, maxZoom = 19): number {
  if (!Number.isFinite(scale) || scale <= 0) return 3;
  const zoom = Math.round(Math.log2(scale / 256));
  return Math.max(2, Math.min(maxZoom, zoom));
}
