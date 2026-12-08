/**
 * کاشی‌های نقشه‌ی خیابانی (رستر) با کش تصویر.
 *
 * برای نمایش مسیرهای درون‌شهری و محله‌ای لازم است؛ در سطح کشور از مرزهای
 * برداری خودمان استفاده می‌کنیم و فقط از یک حد زوم به بعد کاشی‌ها را می‌کشیم.
 * اگر شبکه یا تصاویر در دسترس نباشند، هیچ خطایی رخ نمی‌دهد و همان پس‌زمینه‌ی
 * تیره‌ی برنامه نمایش داده می‌شود.
 */

export interface TileSource {
  name: string;
  label: string;
  attribution: string;
  maxZoom: number;
  url: (z: number, x: number, y: number) => string;
}

/**
 * ترتیب منابع مهم است: OSM پایدارترین گزینه است و اول امتحان می‌شود؛
 * اگر در دسترس نبود، کاشی‌های تیره‌ی CARTO جای آن را می‌گیرند.
 */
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

const CUSTOM_KEY = 'present-studio:tiles:custom';

let customTemplate: string | null = null;
try {
  if (typeof localStorage !== 'undefined') {
    customTemplate = localStorage.getItem(CUSTOM_KEY);
    if (customTemplate) applyCustom();
  }
} catch {
  /* دسترسی به حافظه نداریم */
}

function applyCustom(): void {
  if (!customTemplate) return;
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
  const existing = TILE_SOURCES.findIndex((item) => item.name === 'custom');
  if (existing >= 0) TILE_SOURCES.splice(existing, 1);
  TILE_SOURCES.unshift(source);
}

/** تعیین قالب کاشی سفارشی؛ مثال: https://host/{z}/{x}/{y}.png */
export function setCustomTileTemplate(template: string | null): void {
  const clean = (template ?? '').trim();
  const valid = clean && clean.includes('{z}') && clean.includes('{x}') && clean.includes('{y}');
  customTemplate = valid ? clean : null;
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

type Entry = {
  image: HTMLImageElement | null;
  failed: boolean;
  sourceIndex: number;
  /** اگر درخواست CORS رد شود، بار دوم بدون crossOrigin امتحان می‌شود */
  attempt: number;
};

class TileCache {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();

  /** تصویر آماده را برمی‌گرداند و در صورت نبود، بارگذاری را شروع می‌کند */
  get(source: TileSource, z: number, x: number, y: number): HTMLImageElement | null {
    return this.getFrom(TILE_SOURCES.indexOf(source), z, x, y);
  }

  /** همان کار get ولی با شماره‌ی منبع؛ برای انتخاب دستی منبع نقشه */
  getFrom(startIndex: number, z: number, x: number, y: number): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const index = Math.max(0, Math.min(TILE_SOURCES.length - 1, startIndex));
    const key = `${index}/${z}/${x}/${y}`;
    const found = this.entries.get(key);
    if (found) return found.image;
    const entry: Entry = { image: null, failed: false, sourceIndex: index, attempt: 0 };
    this.entries.set(key, entry);
    this.request(entry, key, index, z, x, y);
    if (this.entries.size > 400) {
      // کش را کوچک نگه می‌داریم
      const firstKey = this.entries.keys().next().value;
      if (firstKey) this.entries.delete(firstKey);
    }
    return null;
  }

  /**
   * تلاش برای دریافت یک کاشی.
   *
   * ترتیب تلاش‌ها: همان منبع با CORS → همان منبع بدون CORS (بعضی سرورها هدر
   * CORS نمی‌فرستند و با crossOrigin تصویر رد می‌شود) → منبع بعدی.
   */
  private request(
    entry: Entry,
    key: string,
    index: number,
    z: number,
    x: number,
    y: number,
    attempt = 0,
  ): void {
    const source = TILE_SOURCES[index];
    if (!source) {
      entry.failed = true;
      this.entries.delete(key);
      return;
    }
    const image = new Image();
    // فقط در مرورگر لازم است؛ در محیط تست بدون DOM باعث می‌شود تصویر لود نشود
    if (typeof window !== 'undefined' && attempt === 0) image.crossOrigin = 'anonymous';
    image.onload = () => {
      entry.image = image;
      entry.sourceIndex = index;
      this.emit();
    };
    image.onerror = () => {
      if (attempt === 0 && typeof window !== 'undefined') {
        // شاید سرور هدر CORS ندارد؛ بدون crossOrigin دوباره تلاش کن
        this.request(entry, key, index, z, x, y, 1);
        return;
      }
      if (index + 1 < TILE_SOURCES.length) {
        entry.sourceIndex = index + 1;
        this.request(entry, key, index + 1, z, x, y, 0);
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

  stats(): { loaded: number; failed: number; pending: number } {
    let loaded = 0;
    let failed = 0;
    let pending = 0;
    this.entries.forEach((entry) => {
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
