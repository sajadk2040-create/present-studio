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
import {
  bundleCoversTile,
  bundleMaxZoom,
  bundleTileUrl,
  isTileBaked,
  loadTileBundle,
  tileBundleState,
} from './tileBundle';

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
  /**
   * سرویس CORS می‌دهد (Esri/CARTO/بسته‌ی محلی). برای این‌ها حتی در پیش‌نمایش هم
   * با `crossOrigin` درخواست می‌دهیم تا بوم «آلوده» نشود و بتوانیم محتوای کاشی
   * را بخوانیم (تشخیص تصویرِ «Map data not yet available»).
   */
  corsSafe?: boolean;
  /**
   * سرویس به‌جای خطا (۴۰۴) تصویرِ «داده‌ی نقشه موجود نیست» برمی‌گرداند (Esri در
   * زوم‌های بالاتر از پوشش). چنین کاشی‌ای باید رد شود، نه این‌که روی اسلاید بیفتد.
   */
  mayShowNoData?: boolean;
}

export const TILE_SOURCES: TileSource[] = [
  {
    name: 'osm',
    label: 'آزاد (OpenStreetMap اصلی — ممکن است بلاک شود)',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    // tile.openstreetmap.org درخواست بی‌Referer را با «osm.wiki/block» بلاک می‌کند
    referrer: 'origin',
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  },
  {
    name: 'osm-de',
    label: 'آزاد (OpenStreetMap آلمان — آینه، پیشنهادی)',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    referrer: 'origin',
    url: (z, x, y) => `https://tile.openstreetmap.de/${z}/${x}/${y}.png`,
  },
  {
    name: 'osm-hot',
    label: 'آزاد (HOT / OSM فرانسه — آینه)',
    attribution: '© OpenStreetMap contributors · HOT',
    maxZoom: 19,
    referrer: 'origin',
    url: (z, x, y) => `https://${'ab'[(x + y) % 2]}.tile.openstreetmap.fr/hot/${z}/${x}/${y}.png`,
  },
  {
    name: 'carto-dark',
    label: 'تیره (CARTO — کلید می‌خواهد)',
    attribution: '© OpenStreetMap · © CARTO',
    maxZoom: 20,
    darkBase: true,
    corsSafe: true,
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
    corsSafe: true,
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
    // Esri بالاتر از این زوم در ایران اغلب تصویرِ «Map data not yet available»
    // می‌دهد؛ از زوم ۱۸ به بعد منبع بعدی (OSM) بهتر است.
    maxZoom: 17,
    corsSafe: true,
    mayShowNoData: true,
    url: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
  },
  {
    name: 'esri-dark',
    label: 'تیره‌ی خوانا (Esri)',
    attribution: '© Esri · OpenStreetMap · HERE',
    // پوشش واقعیِ این لایه تا زوم ۱۶ است؛ بالاتر از آن کاشیِ «داده موجود نیست».
    maxZoom: 16,
    darkBase: true,
    corsSafe: true,
    mayShowNoData: true,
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
    maxZoom: 18,
    corsSafe: true,
    mayShowNoData: true,
    url: (z, x, y) =>
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  },
];

export const BUILTIN_TILE_SOURCES = TILE_SOURCES;

/* ------------------------ بسته‌ی محلی کاشی‌ها (GitHub) ------------------------ */

export const BUNDLE_SOURCE_NAME = 'bundle';

/**
 * منبع «بسته‌ی محلی» را در ابتدای فهرست می‌گذارد؛ فقط وقتی فهرست
 * `public/tiles/index.json` موجود باشد (خروجی اسکریپت بیلد کاشی‌ها).
 */
export function installBundleSource(): boolean {
  const manifest = tileBundleState().manifest;
  if (!manifest) return false;
  const existing = TILE_SOURCES.findIndex((item) => item.name === BUNDLE_SOURCE_NAME);
  if (existing >= 0) TILE_SOURCES.splice(existing, 1);
  TILE_SOURCES.unshift({
    name: BUNDLE_SOURCE_NAME,
    label: `بسته‌ی محلی — ${manifest.cities.length} شهر (بدون اینترنت)`,
    attribution: manifest.attribution,
    maxZoom: manifest.maxZoom,
    corsSafe: true,
    url: (z, x, y) => bundleTileUrl(z, x, y),
  });
  return true;
}

// بارگذاری بی‌صدا در استارتاپ برنامه
if (typeof window !== 'undefined') {
  void loadTileBundle().then((manifest) => {
    if (manifest) {
      installBundleSource();
      // منبع فعلی را دوباره ارزیابی می‌کنیم تا نقشه از بسته‌ی محلی شروع شود
      try {
        window.dispatchEvent(new CustomEvent('present-studio:tile-bundle', { detail: manifest }));
      } catch {
        /* بی‌اثر */
      }
    }
  });
}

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

const BLOCKED_KEY = 'present-studio:tiles:blocked:v4';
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

/**
 * منابعی که بدون کلید کار می‌کنند (۲٫۰٫۱۱).
 *
 * ایراد کاربر: در پنجره‌ی انتخاب نقطه بعضی منابع واترمارک «API KEY REQUIRED»
 * می‌گذاشتند و کاربر باید دستی منبع را عوض می‌کرد. سازوکار: فهرستِ چرخش و
 * انتخابِ خودکار فقط از همین نمایه‌ها می‌گذرد؛ منبعِ کلیددار فقط وقتی می‌آید
 * که خود کاربر آگاهانه انتخابش کرده باشد.
 */
export function usableSourceIndexes(): number[] {
  const all = TILE_SOURCES.map((_, index) => index);
  const usable = all.filter(
    (index) =>
      !TILE_SOURCES[index].requiresKey && !blockedNames.includes(TILE_SOURCES[index].name),
  );
  return usable.length ? usable : all;
}

/** منبع بی‌کلیدِ بعدی/قبلی؛ اگر منبع فعلی در فهرست نبود، اولین منبع بی‌کلید */
export function nextUsableSourceIndex(current: number, step = 1): number {
  const list = usableSourceIndexes();
  if (!list.length) return current;
  const at = list.indexOf(current);
  if (at < 0) return list[0];
  const offset = ((at + step) % list.length + list.length) % list.length;
  return list[offset];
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
    BUNDLE_SOURCE_NAME,
    'osm-de',
    'osm-hot',
    'osm',
    dark ? 'esri-dark' : 'esri',
    'esri',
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

/* --------------------------- ظاهر نقشه (سه حالت) -------------------------- */

export type MapLook = 'raw' | 'filter' | 'duotone';

const LOOK_KEY = 'present-studio:tiles:look';

/** فیلتر آماده‌ی تیره‌سازی (حالت «هم‌رنگ تم») */
export const THEME_TILE_FILTER =
  'grayscale(1) invert(1) brightness(1.16) contrast(0.86)';

const LOOKS: MapLook[] = ['raw', 'filter', 'duotone'];
let lookPref: MapLook | null = null;

/** ظاهر انتخاب‌شده برای کاشی‌های نقشه؛ پیش‌فرض «خام» (رنگ خودِ سرویس) */
export function mapLook(): MapLook {
  if (lookPref === null) {
    let stored: string | null = null;
    try {
      stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(LOOK_KEY);
    } catch {
      stored = null;
    }
    lookPref = LOOKS.find((item) => item === stored) ?? 'raw';
  }
  return lookPref;
}

export function setMapLook(value: MapLook): void {
  lookPref = value;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LOOK_KEY, value);
  } catch {
    /* اختیاری */
  }
}

/**
 * آیا این منبع کاشیِ روشن است؟ فقط این‌ها بازرنگ/فیلتر می‌شوند؛ منبع تیره‌ی
 * خودش، ماهواره‌ای و منبع سفارشی دست‌نخورده می‌مانند.
 */
export function sourceNeedsDarkFilter(index: number): boolean {
  const source = TILE_SOURCES[index];
  if (!source) return false;
  if (source.darkBase) return false;
  return source.name !== 'esri-satellite' && source.name !== 'custom';
}

export function activeSourceNeedsDarkFilter(dark = true): boolean {
  return sourceNeedsDarkFilter(defaultTileIndex(dark));
}

/**
 * «دوتُنی تیره»: بازرنگ پیکسلی که نقشه‌ی روشن را به همان زبان نقشه‌ی کریدور
 * می‌برد — زمینه‌ی تیره، معابر روشن، نام خیابان‌ها روشن و آب/پارک تیره.
 * اگر خواندن پیکسل ممکن نباشد (بوم آلوده/مرورگر قدیمی) تصویر اصلی برمی‌گردد.
 */
const duotoneCache = new WeakMap<HTMLImageElement, HTMLCanvasElement | null>();

export function duotoneTile(image: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  const cached = duotoneCache.get(image);
  if (cached !== undefined) return cached ?? image;
  if (typeof document === 'undefined') return image;
  try {
    const width = image.naturalWidth || 256;
    const height = image.naturalHeight || 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      duotoneCache.set(image, null);
      return image;
    }
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      let tr: number;
      let tg: number;
      let tb: number;
      if (l <= 90) {
        // متن و خطوط تیره‌ی نقشه → نوشته‌ی روشن
        tr = 232; tg = 240; tb = 248;
      } else if (b > r + 12 && b > g + 6) {
        // آب → آبی خیلی تیره
        tr = 17; tg = 40; tb = 56;
      } else if (g > r + 10 && g > b + 10) {
        // پارک و فضای سبز → سبز تیره
        tr = 18; tg = 38; tb = 26;
      } else if (l >= 246) {
        // معابر و سطوح سفید → خاکستری روشن
        tr = 62; tg = 74; tb = 88;
      } else if (sat > 0.18 && l > 150) {
        // معابر اصلی زرد/نارنجی → خاکستری گرمِ روشن‌تر
        tr = 88; tg = 92; tb = 96;
      } else if (l >= 170) {
        // زمینه (زمین) → تیره‌ی خنثی
        tr = 13; tg = 21; tb = 30;
      } else {
        // حاشیه‌ها و سایه‌ها
        tr = 38; tg = 47; tb = 58;
      }
      data[i] = tr;
      data[i + 1] = tg;
      data[i + 2] = tb;
    }
    ctx.putImageData(pixels, 0, 0);
    duotoneCache.set(image, canvas);
    return canvas;
  } catch {
    duotoneCache.set(image, null);
    return image;
  }
}

/**
 * یک کاشی را با ظاهر انتخاب‌شده رسم می‌کند؛ هم بوم ارائه و هم انتخاب‌گر نقطه از
 * همین تابع استفاده می‌کنند تا ظاهر در هر دو جا یکی باشد.
 */
export function drawMapTile(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  look: MapLook,
): void {
  if (look === 'filter') {
    ctx.save();
    ctx.filter = THEME_TILE_FILTER;
    ctx.drawImage(image, x, y, size, size);
    ctx.restore();
    return;
  }
  if (look === 'duotone') {
    ctx.drawImage(duotoneTile(image), x, y, size, size);
    return;
  }
  ctx.drawImage(image, x, y, size, size);
}

/** ترتیب منابع برای انتخاب‌گر نقطه و بوم ارائه، یکسان و مشترک */
export function tileSourceOrder(dark = true): number[] {
  return orderedIndexes([
    // انتخاب صریح کاربر همیشه اول است؛ بعد بسته‌ی محلی، بعد آینه‌ها، بعد بقیه
    preferredName ?? '',
    BUNDLE_SOURCE_NAME,
    'osm-de',
    'osm-hot',
    'osm',
    dark ? 'esri-dark' : 'esri',
    'esri',
    'custom',
    dark ? 'carto-dark' : 'carto-light',
    'esri-satellite',
  ]);
}

/**
 * آیا منبع فعال خودش لایه‌ی نام معابر دارد؟ اگر پایه نوشته‌هایش را داخل خودش
 * دارد (OSM)، کشیدن لایه‌ی برچسب اضافه باعث می‌شود نام‌ها دوبار روی هم بیفتند.
 */
export function activeSourceHasOverlay(dark = true): boolean {
  const index = defaultTileIndex(dark);
  return Boolean(TILE_SOURCES[index]?.overlay);
}

/** آیا کاشی پایه‌ی منبع فعال خودش تیره است؟ (یا تیره‌ی روشن) */
export function activeSourceIsDarkBase(dark = true): boolean {
  const index = defaultTileIndex(dark);
  return Boolean(TILE_SOURCES[index]?.darkBase);
}

/** برچسب منبعی که در حال استفاده است (برای نمایش در هر دو جا) */
export function activeSourceLabel(dark = true): string {
  const index = defaultTileIndex(dark);
  return TILE_SOURCES[index]?.label ?? '—';
}

/** بیشترین زوم کاشی که منبع فعال پشتیبانی می‌کند */
export function activeSourceMaxZoom(dark = true): number {
  const index = defaultTileIndex(dark);
  const active = TILE_SOURCES[index];
  // بسته‌ی محلی فقط تا زوم مشخصی کاشی دارد؛ ولی درخواست‌ها را به بیشینه‌ی
  // منابع آزاد می‌بریم تا اگر شبکه باز بود، زوم عمیق‌تر از شبکه بیاید و اگر
  // نبود، حلقه‌ی افتادن زوم (tileZoomDrop) به کاشی‌های محلی برگردد.
  if (active?.name === BUNDLE_SOURCE_NAME) {
    const free = TILE_SOURCES.filter((source) => !source.requiresKey);
    return Math.max(active.maxZoom, ...free.map((source) => source.maxZoom));
  }
  return active?.maxZoom ?? 19;
}

/** نام فنی منبع فعال (برای مسدودکردن خودکار منبعی که ۴۰۳ می‌دهد) */
export function activeSourceName(dark = true): string {
  const index = defaultTileIndex(dark);
  return TILE_SOURCES[index]?.name ?? '';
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

/* --------------------- تشخیص کاشیِ «داده‌ی نقشه موجود نیست» --------------------- */

/** یک بوم کمکی ۳۲×۳۲ برای نمونه‌برداری از کاشی (بدون افزودن به DOM) */
function scratchCanvas(width: number, height: number): HTMLCanvasElement | null {
  try {
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      return canvas;
    }
    const factory = (globalThis as { __scratchCanvas?: (w: number, h: number) => HTMLCanvasElement })
      .__scratchCanvas;
    if (typeof factory === 'function') {
      const canvas = factory(width, height);
      canvas.width = width;
      canvas.height = height;
      return canvas;
    }
  } catch {
    /* بی‌اثر */
  }
  return null;
}

/**
 * آیا این تصویر همان کاشیِ «Map data not yet available» است؟
 *
 * ایراد گزارش‌شده (۲٫۰٫۷): بعد از انتخاب نقطه، در نمای خیابانی روی اسلاید
 * نوشته‌ی «map data not yet available» دیده می‌شد. این متن از سرویسِ Esri
 * می‌آید: بالاتر از پوششِ لایه، به‌جای خطا یک تصویرِ کرم‌رنگِ کم‌جزئیات با همان
 * جمله برمی‌گرداند و `onload` هم موفق است، پس کدِ ما آن را «کاشیِ سالم» حساب
 * می‌کرد و روی نقشه می‌کشید.
 *
 * تشخیص: تصویر را به ۳۲×۳۲ کوچک می‌کنیم؛ کاشیِ واقعیِ شهر/ماهواره ده‌ها رنگ
 * دارد و این تصویر فقط دو-سه رنگِ کرم/خاکستری. اگر خواندنِ پیکسل‌ها ممکن نبود
 * (بومِ آلوده) قضاوت نمی‌کنیم و تصویر را نگه می‌داریم.
 */
export function looksLikeNoDataTile(image: HTMLImageElement): boolean {
  if (!image.naturalWidth && !image.width) return false;
  const canvas = scratchCanvas(64, 64);
  if (!canvas) return false;
  let data: Uint8ClampedArray | null = null;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.clearRect(0, 0, 64, 64);
    ctx.drawImage(image, 0, 0, 64, 64);
    data = ctx.getImageData(0, 0, 64, 64).data;
  } catch {
    return false;
  }
  if (!data) return false;
  /**
   * امضای تصویرِ «داده موجود نیست» (اندازه‌گیری‌شده روی کاشی‌های واقعیِ بسته):
   *  - یک رنگِ غالبِ روشن با سهمِ ≥۹۰٪ (کاشیِ واقعیِ شهر در بدترین حالت ۸۰٪)
   *  - رنگ‌های یکتا کم (≤۱۴ سبد؛ کاشیِ واقعی ۱۹ تا ۳۶ سبد)
   * نقشه‌ی واقعیِ بیابان/دریا هم کم‌رنگ است، ولی یا سهمِ غالبش پایین است یا
   * رنگش سرد/تیره؛ و اگر هم رد شود، فقط کاشیِ والد نشان داده می‌شود — همان تصویر.
   */
  const histogram = new Map<number, number>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    const bucket = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    histogram.set(bucket, (histogram.get(bucket) ?? 0) + 1);
  }
  let total = 0;
  let dominantBucket = -1;
  let dominantCount = 0;
  histogram.forEach((count, bucket) => {
    total += count;
    if (count > dominantCount) {
      dominantCount = count;
      dominantBucket = bucket;
    }
  });
  if (!total || dominantBucket < 0) return false;
  if (dominantCount / total < 0.9) return false;
  if (histogram.size > 14) return false;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    const bucket = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    if (bucket !== dominantBucket) continue;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n += 1;
  }
  if (!n) return false;
  r /= n;
  g /= n;
  b /= n;
  // زمینه‌ی کرم/خاکستریِ روشن (آبیِ دریا/سبزِ زمین رد می‌شود)
  return Math.min(r, g, b) > 190 && Math.max(r, g, b) - Math.min(r, g, b) < 45;
}

/* ---------------------------------- کش ---------------------------------- */

type Entry = {
  image: HTMLImageElement | null;
  failed: boolean;
  sourceIndex: number;
  /** مرحله‌ی فعلی در زنجیره‌ی منابع (برای لایه‌ی برچسب) */
  step?: number;
  /** چند بار برای این کاشی تلاش شده (تلاش دوباره با تأخیر) */
  attempts?: number;
};

/** حداکثر درخواست کاشی هم‌زمان؛ جلوگیری از سیل درخواست و خطای ۴۰۳ سرور */
const MAX_IN_FLIGHT = 12;
/** اگر پاسخ کاشی در این مدت نیامد، درخواست شکست‌خورده حساب می‌شود */
const TILE_TIMEOUT = 4000;
/** فاصله‌ی تلاش دوباره برای کاشی‌ای که خطا داد */
const RETRY_DELAY = 3500;
const MAX_ATTEMPTS = 3;
/** چند خطای پیاپی یک منبع، یعنی «این منبع در دسترس نیست» */
const SOURCE_FAILURE_LIMIT = 5;

/** شمارنده‌ی خطاهای پیاپی هر منبع (با هر موفقیت صفر می‌شود) */
const sourceFailures = new Map<string, number>();

class TileCache {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();
  /** صف درخواست‌ها: بیش از MAX_IN_FLIGHT درخواست هم‌زمان فرستاده نمی‌شود */
  private inFlight = 0;
  /** سقفِ هم‌زمانی؛ دروازهٔ آماده‌سازی موقتاً بالا می‌بردش (۲٫۰٫۳۶) */
  private maxInFlight = MAX_IN_FLIGHT;
  private queue: Array<() => void> = [];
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

  /**
   * نگاه به کش، بدون ساختنِ درخواست (۲٫۰٫۹).
   *
   * رندرر پیش از انتخاب سطح زوم باید بداند «چند کاشیِ این سطح آماده است»؛ اگر
   * برای این شمارش از getStagePreview استفاده می‌کرد، هر فریم صدها خانه‌ی تازه
   * در کش می‌ساخت و کشِ کاشی‌های لودشده را بیرون می‌انداخت (نتیجه: نقشه هیچ‌وقت
   * پر نمی‌شد). این تابع فقط می‌خواند.
   */
  peek(z: number, x: number, y: number, dark: boolean, mode: TileMode): HTMLImageElement | null {
    const zz = Math.max(1, Math.min(19, Math.round(z)));
    const max = Math.pow(2, zz);
    const wrapValue = (value: number) => ((Math.round(value) % max) + max) % max;
    const order = stageOrder(dark);
    const key = `${mode}/${order[0]}/${zz}/${wrapValue(x)}/${wrapValue(y)}`;
    return this.entries.get(key)?.image ?? null;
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
    rawZ: number,
    rawX: number,
    rawY: number,
    order: number[],
    mode: TileMode,
  ): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    /**
     * کاشی همیشه کلید صحیح دارد (۲٫۰٫۶).
     * زوم دوربین می‌تواند کسری باشد (۱۲٫۵، ۱۳٫۵…)؛ هر فراخوانی که همان عدد
     * را مستقیم می‌داد، کلید کش و نشانی فایل را اعشاری می‌کرد
     * (`tiles/12.5/…`) و `isTileBaked` هم نمی‌شناختش — نتیجه: در هر زومِ
     * «نیم‌دار» کاشی نمی‌آمد و معابری دیده نمی‌شد. اینجا همه‌چیز به کاشیِ
     * صحیح بسته می‌شود.
     */
    const z = Math.max(1, Math.min(19, Math.round(rawZ)));
    const max = Math.pow(2, z);
    const wrap = (value: number) => ((Math.round(value) % max) + max) % max;
    const x = wrap(rawX);
    const y = wrap(rawY);
    const key = `${mode}/${order[0]}/${z}/${x}/${y}`;
    const found = this.entries.get(key);
    if (found) return found.image;

    const entry: Entry = { image: null, failed: false, sourceIndex: order[0] };
    this.entries.set(key, entry);
    // اول انبار دائمی مرورگر (اگر کاشی قبلاً ذخیره شده باشد، بدون شبکه رسم می‌شود)
    this.fromStore(entry, key, order, z, x, y, mode);

    if (this.entries.size > 1200) {
      // اول کاشی‌های بی‌تصویر (ناموفق/در صف) بیرون می‌روند تا تصویرهای لودشده
      // با شمارشِ آمادگیِ سطوح از کش بیرون نیفتند (۲٫۰٫۹).
      for (const [entryKey, entryValue] of this.entries) {
        if (!entryValue.image) {
          this.entries.delete(entryKey);
          break;
        }
      }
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
  ): Promise<boolean> {
    if (!this.persist || typeof document === 'undefined') return Promise.resolve(false);
    const save = async (): Promise<boolean> => {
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
          if (!url) return false;
          const response = await fetch(url, {
            mode: 'cors',
            referrerPolicy: 'no-referrer',
            credentials: 'omit',
          });
          if (!response.ok) return false;
          blob = await response.blob();
        }
        if (!blob || !blob.size) return false;
        await putStoredTile(z, x, y, blob, sourceName, label);
        return true;
      } catch {
        /* ذخیره‌سازی اختیاری است؛ خطا نادیده گرفته می‌شود */
        return false;
      }
    };
    return save();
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
    // بسته‌ی محلی فقط کاشی‌های ساخته‌شده را دارد؛ بقیه مستقیم از منبع بعدی
    // گرفته می‌شوند (بدون این‌که بسته را «خطادار» حساب کنیم).
    if (source.name === BUNDLE_SOURCE_NAME && !isTileBaked(z, x, y)) {
      /**
       * اگر این ناحیه در بسته هست ولی برای این زومِ عمیق کاشی ساخته نشده،
       * هرگز به شبکه نمی‌رویم: رندرر حلقه‌ی «افتادن زوم» را دارد و کاشیِ
       * والدِ محلی را بزرگ‌نمایی می‌کند. پیش‌تر همین‌جا سراغ Esri می‌رفتیم و
       * کاشیِ «Map data not yet available» روی اسلاید می‌نشست (۲٫۰٫۷).
       */
      if (bundleCoversTile(z, x, y)) {
        entry.failed = true;
        return;
      }
      if (step + 1 < order.length) {
        this.request(entry, key, order, step + 1, z, x, y, mode);
      } else {
        entry.failed = true;
      }
      return;
    }
    // سرویس بالاتر از سقفِ زومش کاشی ندارد (Esri در زوم‌های بالای پوشش، تصویرِ
    // «Map data not yet available» می‌دهد)؛ مستقیم منبع بعدی.
    if (z > source.maxZoom) {
      if (step + 1 < order.length) {
        this.request(entry, key, order, step + 1, z, x, y, mode);
      } else {
        entry.failed = true;
      }
      return;
    }
    const start = () => {
      const image = new Image();
      //  - حالت `cors` همیشه با crossOrigin (بومِ خروجی باید سالم بماند)
      //  - حالت `plain` فقط برای منابعی که CORS می‌دهند (Esri/CARTO/بسته)؛ این‌طور
      //    می‌توانیم محتوای کاشی را بخوانیم و تصویرِ «داده موجود نیست» را رد کنیم.
      if (typeof window !== 'undefined' && (mode === 'cors' || source.corsSafe)) {
        image.crossOrigin = 'anonymous';
      }
      // بسیاری از سرورهای کاشی درخواست‌های دارای Referer سایت‌های ناشناس را با
      // 403 رد می‌کنند؛ فرستادن بدون Referer امن‌ترین حالت است.
      try {
        image.referrerPolicy = source.referrer ?? 'no-referrer';
      } catch {
        /* مرورگر قدیمی */
      }
      const sourceUrl = source.url(z, x, y);
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        this.release();
      };
      // محافظ: درخواستی که معلق بماند کل صف را قفل می‌کند و نقشه خالی می‌ماند
      let timer: ReturnType<typeof setTimeout> | null = null;
      if (typeof setTimeout === 'function') {
        timer = setTimeout(() => {
          if (settled) return;
          image.onload = null;
          image.onerror = null;
          try {
            image.src = '';
          } catch {
            /* بی‌اثر */
          }
          done();
          this.fail(entry, key, order, step, z, x, y, mode);
        }, TILE_TIMEOUT);
      }
      const clear = () => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
      };
      image.onload = () => {
        clear();
        done();
        sourceFailures.set(source.name, 0);
        // سرور OSM وقتی درخواست را بلاک کند، یک تصویرِ صفحه‌ی خطای بزرگ‌تر از
        // کاشی (متن «osm.wiki/block») برمی‌گرداند که با onload هم بارگذاری
        // می‌شود. اندازه‌ی غیر‌کاشی را خطا حساب می‌کنیم تا هرگز روی اسلاید نیاید.
        const width = image.naturalWidth || 0;
        const badShape = Boolean(width) && width !== 256 && source.name.startsWith('osm');
        /**
         * تصویرِ «Map data not yet available» هم با onload می‌آید؛ اگر با متن
         * ۲۵۶×۲۵۶ به دست آمد آن را کاشی نمی‌شناسیم (۲٫۰٫۷).
         */
        const noData = !badShape && Boolean(source.mayShowNoData) && looksLikeNoDataTile(image);
        if (badShape || noData) {
          image.onerror = null;
          if (step + 1 < order.length) {
            this.request(entry, key, order, step + 1, z, x, y, mode);
          } else {
            entry.failed = true;
          }
          return;
        }
        entry.image = image;
        entry.sourceIndex = index;
        this.emit();
        void this.persistTile(image, sourceUrl, z, x, y, false, source.name);
      };
      image.onerror = () => {
        clear();
        done();
        this.fail(entry, key, order, step, z, x, y, mode);
      };
      image.src = sourceUrl;
    };
    this.enqueue(start, source.name === BUNDLE_SOURCE_NAME);
  }

  /** مسیر شکست: منبع بعدی، و اگر نبود تلاش دوباره با تأخیر */
  private fail(
    entry: Entry,
    key: string,
    order: number[],
    step: number,
    z: number,
    x: number,
    y: number,
    mode: TileMode,
  ): void {
    // قطع‌کننده‌ی مدار: اگر یک منبع چند بار پیاپی خطا بدهد (۴۰۳/بی‌پاسخ)،
    // همان‌جا کنار گذاشته می‌شود تا بقیه‌ی کاشی‌ها معطلِ آن نمانند.
    const name = TILE_SOURCES[order[step]]?.name;
    if (name) {
      const count = (sourceFailures.get(name) ?? 0) + 1;
      sourceFailures.set(name, count);
      if (count >= SOURCE_FAILURE_LIMIT && !blockedNames.includes(name)) {
        const nextBlocked = [...blockedNames, name];
        if (nextBlocked.length < TILE_SOURCES.length) {
          setBlockedSources(nextBlocked);
          sourceFailures.clear();
          this.resetFailed();
        }
      }
    }
    if (step + 1 < order.length) {
      this.request(entry, key, order, step + 1, z, x, y, mode);
      return;
    }
    // ۴۰۳/قطعی موقتی است (محدودیت نرخ سرور)؛ دوباره با تأخیر تلاش می‌کنیم تا
    // نقشه در میانه‌ی پخش خالی نماند.
    entry.attempts = (entry.attempts ?? 1) + 1;
    if (entry.attempts <= MAX_ATTEMPTS && typeof setTimeout === 'function') {
      setTimeout(() => {
        if (entry.image) return;
        this.request(entry, key, order, 0, z, x, y, mode);
      }, RETRY_DELAY);
      return;
    }
    entry.failed = true;
  }

  /**
   * درخواست‌ها را در صف می‌گذارد تا سیل درخواست، خطای ۴۰۳ نسازد.
   * `priority` برای کاشیِ محلی است: در زومِ خیابانی، کاشی‌های بسته‌ی محلی
   * فوری‌اند و نباید پشتِ درخواست‌های شبکه‌ایِ کند بمانند (۲٫۰٫۸).
   */
  private enqueue(task: () => void, priority = false): void {
    if (priority) this.queue.unshift(task);
    else this.queue.push(task);
    this.pump();
  }

  /**
   * سقفِ هم‌زمانیِ صف را عوض می‌کند (۲٫۰٫۳۶).
   *
   * پیش از پخش، صدها کاشی باید بیاید؛ با سقفِ ۱۲ تایی، دروازه روی اینترنتِ
   * معمولی دقیقه‌ای می‌شد. سرورهای کاشی HTTP/2 هستند و چند ده جریانِ
   * هم‌زمان را می‌کشند، پس دروازه سقف را موقتاً بالا می‌برد و برمی‌گرداند.
   */
  setConcurrency(value: number): void {
    this.maxInFlight = Math.max(4, Math.min(48, Math.round(value)));
    this.pump();
  }

  getConcurrency(): number {
    return this.maxInFlight;
  }

  private pump(): void {
    while (this.inFlight < this.maxInFlight && this.queue.length) {
      const task = this.queue.shift();
      if (!task) break;
      this.inFlight += 1;
      task();
    }
  }

  private release(): void {
    this.inFlight = Math.max(0, this.inFlight - 1);
    this.pump();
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
      /**
       * فقط کاشیِ «شکست‌خورده» پاک می‌شود، نه کاشیِ «در صف».
       * پیش‌تر هر خانه‌ی بی‌تصویر پاک می‌شد؛ در شبکه‌ی کند، درخواست‌های
       * در جریان هم پاک می‌شدند و پاسخشان به خانه‌ی جداشده می‌رسید — نتیجه:
       * چرخه‌ی بی‌پایانِ درخواست و نقشه‌ی نیمه‌کاره (۲٫۰٫۹).
       */
      if (!entry.image && entry.failed) keys.push(key);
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
    // همان بستن به کاشیِ صحیح (زوم کسری نباید کلید اعشاری بسازد)
    const lz = Math.max(1, Math.min(19, Math.round(z)));
    const lmax = Math.pow(2, lz);
    const wrapValue = (value: number) => ((Math.round(value) % lmax) + lmax) % lmax;
    z = lz;
    x = wrapValue(x);
    y = wrapValue(y);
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
    if (!source?.overlay || z > source.maxZoom) {
      // سرویس بالاتر از پوششش لایه‌ی برچسب هم ندارد؛ منبع بعدی
      const next = order[step + 1];
      if (next !== undefined && TILE_SOURCES[next]?.overlay) {
        entry.step = step + 1;
        this.requestLabel(entry, order, step + 1, z, x, y, mode);
      } else {
        entry.failed = true;
      }
      return;
    }
    const image = new Image();
    if (typeof window !== 'undefined' && (mode === 'cors' || source.corsSafe)) {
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
      void this.persistTile(image, overlayUrl, z, x, y, true, source.name);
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

  /**
   * ذخیره‌ی دائمی کاشی‌هایی که همین حالا در حافظه‌اند (از ۲٫۰٫۱).
   *
   * ایراد واقعی: دکمه‌ی «ذخیره‌ی نقشه برای آفلاین» فقط منتظر لود تازه‌ی
   * کاشی‌ها می‌ماند؛ ولی هنگام پیش‌نمایش، کاشی‌ها از قبل در کش حافظه‌اند،
   * پس هرگز `persistTile` صدا زده نمی‌شد و انبار دائمی خالی می‌ماند (پیام
   * «ذخیره شد» با صفر کاشی). حالا همین تابع تصویرهای کش‌شده را می‌نویسد و
   * اگر تصویری در حافظه نبود، خودش از منبع می‌گیرد و ذخیره می‌کند.
   */
  async persistCached(
    requests: TileRequest[],
    dark = true,
    mode: TileMode = 'plain',
  ): Promise<{ stored: number; missing: number }> {
    if (typeof document === 'undefined') return { stored: 0, missing: requests.length };
    const index = stageOrder(dark)[0] ?? 0;
    const source = TILE_SOURCES[index];
    const wasPersisting = this.persist;
    this.persist = true;
    let stored = 0;
    let missing = 0;
    await Promise.all(
      requests.map(async (tile) => {
        const entry = this.entries.get(`${mode}/${index}/${tile.z}/${tile.x}/${tile.y}`);
        const name = TILE_SOURCES[entry?.sourceIndex ?? index]?.name ?? source?.name ?? '';
        const url = entry?.image?.src || source?.url(tile.z, tile.x, tile.y) || '';
        if (entry?.image) {
          const ok = await this.persistTile(entry.image, url, tile.z, tile.x, tile.y, false, name);
          if (ok) stored += 1;
          else missing += 1;
          return;
        }
        // تصویر در حافظه نیست: خود کاشی را بگیر و همان‌جا ذخیره کن
        if (!url) {
          missing += 1;
          return;
        }
        try {
          const response = await fetch(url, {
            mode: 'cors',
            referrerPolicy: 'no-referrer',
            credentials: 'omit',
          });
          if (!response.ok) {
            missing += 1;
            return;
          }
          const blob = await response.blob();
          if (!blob.size) {
            missing += 1;
            return;
          }
          await putStoredTile(tile.z, tile.x, tile.y, blob, name, false);
          stored += 1;
        } catch {
          missing += 1;
        }
      }),
    );
    this.persist = wasPersisting;
    return { stored, missing };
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

export interface TileRequest {
  z: number;
  x: number;
  y: number;
}

/**
 * چند کاشی از این فهرست از قبل در کش آماده است (۲٫۰٫۳۶).
 *
 * برای «دروازهٔ آماده‌سازی» پیش از پخش: تا وقتی این عدد به طولِ فهرست نرسیده،
 * پخش شروع نمی‌شود و نوارِ پیشرفت نشان داده می‌شود.
 */
export function countReadyTiles(
  requests: TileRequest[],
  options: { dark?: boolean; mode?: TileMode } = {},
): number {
  const { dark = true, mode = 'plain' } = options;
  const index = tileSourceOrder(dark)[0] ?? 0;
  let ready = 0;
  for (const tile of requests) {
    if (tileCache.status(tile.z, tile.x, tile.y, mode, index) === 'ready') ready += 1;
  }
  return ready;
}

/**
 * پیش‌بارگذاری کاشی‌های لازم برای یک صحنه، پیش از پخش./**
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
  /**
   * کلید کش باید همان کلیدی باشد که بوم ارائه می‌خواند (از ۱٫۹۹٫۱۵).
   * پیش‌تر پیش‌بارگذاری با `defaultTileIndex` شروع می‌شد و رندرر با
   * `tileSourceOrder(dark)[0]`؛ اگر این دو یکی نبودند، کاشی پیش‌بارگذاری‌شده
   * زیر کلید دیگری می‌نشست و در پخش دوباره از شبکه خواسته می‌شد — همان
   * «کاشی‌ها در زمان پخش لود نمی‌شوند».
   */
  const index = tileSourceOrder(dark)[0] ?? 0;
  const previousPersist = tileCache.isPersisting();
  if (persist) tileCache.setPersist(true);
  /** صفِ پهن‌تر تا دروازهٔ پیش از پخش پشتِ سقفِ ۱۲تایی نماند (۲٫۰٫۳۶) */
  const previousConcurrency = tileCache.getConcurrency();
  tileCache.setConcurrency(Math.max(previousConcurrency, 24));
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
            // همان مسیر کشی که بوم ارائه استفاده می‌کند
            if (mode === 'plain') tileCache.getStagePreview(tile.z, tile.x, tile.y, dark);
            else tileCache.getStage(tile.z, tile.x, tile.y, dark);
            // لایه‌ی نام معابر هم از قبل کش شود
            tileCache.getLabels(tile.z, tile.x, tile.y, dark, mode);
            setTimeout(poll, 120);
          };
          poll();
        }),
    ),
  );

  if (persist) tileCache.setPersist(previousPersist);
  tileCache.setConcurrency(previousConcurrency);
  return { done, total, loaded, failed };
}


/** سطح زوم کاشی مناسب برای مقیاس دوربین (پیکسل صفحه به ازای هر واحد جهان) */
export function tileZoomForScale(scale: number, maxZoom = 19): number {
  if (!Number.isFinite(scale) || scale <= 0) return 3;
  const zoom = Math.round(Math.log2(scale / 256));
  return Math.max(2, Math.min(maxZoom, zoom));
}
