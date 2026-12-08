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
  /**
   * لایه‌ی برچسب (نام معابر/خیابان‌ها) که روی کاشی پایه کشیده می‌شود؛ برای
   * خوانا ماندن نام‌ها جدا از کاشی پایه گرفته می‌شود.
   */
  overlay?: (z: number, x: number, y: number) => string;
  /** کاشی پایه خودش تیره است (بازرنگ‌کردن سبک‌تر لازم است) */
  darkBase?: boolean;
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
    label: 'تیره‌ی آزاد (CARTO Dark Matter)',
    attribution: '© OpenStreetMap · © CARTO',
    maxZoom: 20,
    darkBase: true,
    // پایه بدون نوشته؛ نام معابر لایه‌ی جدا دارد
    url: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/dark_nolabels/${z}/${x}/${y}.png`,
    // نام معابر با وضوح دوبرابر (۲x) تا در خروجی هم تیز بماند
    overlay: (z, x, y) =>
      `https://${'abc'[(x + y) % 3]}.basemaps.cartocdn.com/dark_only_labels/${z}/${x}/${y}@2x.png`,
  },
  {
    name: 'carto-light',
    label: 'روشن‌ آزاد (CARTO Positron)',
    attribution: '© OpenStreetMap · © CARTO',
    maxZoom: 20,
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

// نسخه‌ی کلید عوض شد تا ترجیح‌های قدیمی (مثلاً CARTO) پاک شوند و پیش‌فرض
// تازه «نمای خیابانی Esri» اعمال شود
const PREFERRED_KEY = 'present-studio:tiles:preferred:v2';
let preferredName: string | null = null;

try {
  if (typeof localStorage !== 'undefined') preferredName = localStorage.getItem(PREFERRED_KEY);
} catch {
  /* بی‌اثر */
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

const BLOCKED_KEY = 'present-studio:tiles:blocked:v2';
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
  const allowed = result.filter((index) => !blockedNames.includes(TILE_SOURCES[index].name));
  return allowed.length ? allowed : result;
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
  // پیش‌فرض تیره → CARTO Dark Matter: کلید/ثبت‌نام نمی‌خواهد، CORS دارد و
  // برخلاف Esri در شبکه‌های ایران هم معمولاً باز است. بعد Esri و OSM می‌آیند.
  // تم روشن → CARTO Positron (همان دلایل) و بعد Esri/OSM.
  const first = orderedIndexes([
    dark ? 'carto-dark' : 'carto-light',
    dark ? 'esri-dark' : 'esri',
    'esri',
    'osm',
    'custom',
  ]);
  return first[0] ?? 0;
}

/** ترتیب منابعی که لایه‌ی برچسب (نام معابر) دارند؛ اگر اولی مسدود بود، بعدی */
function overlayOrder(dark: boolean): number[] {
  return tileSourceOrder(dark).filter((index) => {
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
    dark ? 'carto-dark' : 'carto-light',
    dark ? 'esri-dark' : 'esri',
    'esri',
    'carto-light',
    'custom',
    'osm',
    'esri-satellite',
    'wikimedia',
  ]);
}

/** آیا کاشی پایه‌ی منبع فعال خودش تیره است؟ (بازرنگ سبک‌تر) */
export function activeSourceIsDarkBase(dark = true): boolean {
  const index = defaultTileIndex(dark);
  return Boolean(TILE_SOURCES[index]?.darkBase);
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
            resolve({ index, name: source.name, label: source.label, ok, ms: Date.now() - started });
          };
          try {
            image.referrerPolicy = 'no-referrer';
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
      return;
    }
    const image = new Image();
    // فقط در مرورگر لازم است؛ در محیط تست بدون DOM باعث می‌شود تصویر لود نشود
    if (typeof window !== 'undefined' && mode === 'cors') image.crossOrigin = 'anonymous';
    // بسیاری از سرورهای کاشی درخواست‌های دارای Referer سایت‌های ناشناس را با
    // 403 رد می‌کنند؛ فرستادن بدون Referer امن‌ترین حالت است.
    try {
      image.referrerPolicy = 'no-referrer';
    } catch {
      /* مرورگر قدیمی */
    }
    image.onload = () => {
      entry.image = image;
      entry.sourceIndex = index;
      this.emit();
    };
    image.onerror = () => {
      if (step + 1 < order.length) {
        this.request(entry, key, order, step + 1, z, x, y, mode);
      } else {
        // ورودی ناموفق می‌ماند تا هر فریم درخواست تکراری فرستاده نشود
        entry.failed = true;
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
      image.referrerPolicy = 'no-referrer';
    } catch {
      /* بی‌اثر */
    }
    image.onload = () => {
      entry.image = image;
      entry.sourceIndex = index;
      this.emit();
    };
    image.onerror = () => {
      if (step + 1 < order.length) {
        entry.step = step + 1;
        this.requestLabel(entry, order, step + 1, z, x, y, mode);
      } else {
        entry.failed = true;
      }
    };
    image.src = source.overlay(z, x, y);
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
   * strong: پایه‌ی روشن (OSM/Positron) با هم‌رنگ‌کردن کامل + تیره‌کردن.
   */
  mode?: 'duotone' | 'soft' | 'strong';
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
  } = {},
): Promise<{ done: number; loaded: number; failed: number; total: number }> {
  const { dark = true, mode = 'cors', onProgress, timeoutMs = 40000 } = options;
  const total = requests.length;
  if (typeof Image === 'undefined' || !total) {
    return { done: 0, loaded: 0, failed: 0, total };
  }
  const index = defaultTileIndex(dark);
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
