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

export interface TileSource {
  name: string;
  label: string;
  attribution: string;
  maxZoom: number;
  url: (z: number, x: number, y: number) => string;
}

export const TILE_SOURCES: TileSource[] = [
  {
    name: 'osm',
    label: 'روشن (OpenStreetMap)',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  },
  {
    name: 'carto-dark',
    label: 'تیره (CARTO)',
    attribution: '© OpenStreetMap · © CARTO',
    maxZoom: 19,
    url: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`,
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
    name: 'wikimedia',
    label: 'روشن (Wikimedia)',
    attribution: '© OpenStreetMap · Wikimedia',
    maxZoom: 19,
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

/** منبع پیش‌فرض (اگر قالب سفارشی تنظیم شده باشد، همان اول می‌آید) */
export function defaultTileSource(): TileSource {
  return TILE_SOURCES[0];
}

/**
 * ترتیب منابع برای بوم اصلی: اول منابعی که CORS دارند تا بوم آلوده نشود و
 * خروجی ویدیو/تصویر سالم بماند.
 */
function stageOrder(): number[] {
  const custom = TILE_SOURCES.findIndex((item) => item.name === 'custom');
  const carto = TILE_SOURCES.findIndex((item) => item.name === 'carto-dark');
  const esri = TILE_SOURCES.findIndex((item) => item.name === 'esri');
  const wikimedia = TILE_SOURCES.findIndex((item) => item.name === 'wikimedia');
  const osm = TILE_SOURCES.findIndex((item) => item.name === 'osm');
  const order = [custom, carto, esri, wikimedia, osm].filter((index) => index >= 0);
  return order.length ? order : [0];
}

/* ---------------------------------- کش ---------------------------------- */

type Entry = {
  image: HTMLImageElement | null;
  failed: boolean;
  sourceIndex: number;
};

class TileCache {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();

  /** برای بوم اصلی (خروجی‌محور): اول منابع دارای CORS */
  getStage(z: number, x: number, y: number): HTMLImageElement | null {
    return this.load(z, x, y, stageOrder(), 'cors');
  }

  /**
   * برای بوم پیش‌نمایش روی صفحه: بدون crossOrigin، چون این بوم هرگز خروجی
   * گرفته نمی‌شود؛ در نتیجه حتی منابعی که CORS ندارند (OpenStreetMap) هم
   * کار می‌کنند و نقشه همیشه دیده می‌شود.
   */
  getStagePreview(z: number, x: number, y: number): HTMLImageElement | null {
    return this.load(z, x, y, stageOrder(), 'plain');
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
    const order = [index];
    for (let i = 0; i < TILE_SOURCES.length; i += 1) {
      if (i !== index) order.push(i);
    }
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
    this.request(entry, key, order, 0, z, x, y, mode);

    if (this.entries.size > 450) {
      const firstKey = this.entries.keys().next().value;
      if (firstKey) this.entries.delete(firstKey);
    }
    return null;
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
      this.entries.delete(key);
      return;
    }
    const image = new Image();
    // فقط در مرورگر لازم است؛ در محیط تست بدون DOM باعث می‌شود تصویر لود نشود
    if (typeof window !== 'undefined' && mode === 'cors') image.crossOrigin = 'anonymous';
    image.onload = () => {
      entry.image = image;
      entry.sourceIndex = index;
      this.emit();
    };
    image.onerror = () => {
      if (step + 1 < order.length) {
        this.request(entry, key, order, step + 1, z, x, y, mode);
      } else {
        entry.failed = true;
        this.entries.delete(key);
      }
    };
    image.src = source.url(z, x, y);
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

/** سطح زوم کاشی مناسب برای مقیاس دوربین (پیکسل صفحه به ازای هر واحد جهان) */
export function tileZoomForScale(scale: number, maxZoom = 19): number {
  if (!Number.isFinite(scale) || scale <= 0) return 3;
  const zoom = Math.round(Math.log2(scale / 256));
  return Math.max(2, Math.min(maxZoom, zoom));
}
