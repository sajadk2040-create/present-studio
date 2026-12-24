/**
 * بسته‌ی محلی کاشی‌های نقشه (بدون وابستگی به سرویس بیرونی).
 *
 * ایده: برای هر شهر، کاشی‌های خیابانی در بیلد (یا در GitHub Actions) گرفته و
 * داخل خود مخزن ذخیره می‌شوند (`public/tiles/<z>/<x>/<y>.png`). برنامه اول از
 * همین فایل‌های محلی نقشه را می‌سازد؛ اگر کاشی‌ای در بسته نبود، مثل قبل از
 * منابع آنلاین استفاده می‌شود. این‌طور پخش نقشه به شبکه وابسته نیست.
 *
 * فهرست بسته: `public/tiles/index.json` (خروجی `scripts/build-city-tiles.mjs`).
 */

export interface BundleCity {
  slug: string;
  name: string;
  lat: number;
  lon: number;
}

export interface BundleCoverage {
  city?: string;
  z: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface TileBundleManifest {
  version: number;
  generatedAt: string;
  source: string;
  attribution: string;
  minZoom: number;
  maxZoom: number;
  tileCount: number;
  cities: BundleCity[];
  coverage: BundleCoverage[];
}

export interface TileBundleState {
  /** فهرست بسته بارگذاری شد */
  loaded: boolean;
  /** آدرس ریشه‌ی فایل‌های محلی (مثلاً `./tiles/`) */
  base: string;
  manifest: TileBundleManifest | null;
}

const state: TileBundleState = { loaded: false, base: './tiles/', manifest: null };

/**
 * بیشترین زومِ کاشی‌های محلی (۰ = بسته بارگذاری نشده). از ۲٫۰٫۳ رندرر از
 * همین عدد استفاده می‌کند تا روی شهرهای بسته، از همان فریم اول نقشه‌ی
 * واقعی دیده شود، نه شبکه‌ی خالی و بعد افتادن زوم.
 */
export function bundleMaxZoom(): number {
  return state.manifest?.maxZoom ?? 0;
}

export function tileBundleState(): TileBundleState {
  return state;
}

/** آیا کاشی مشخصی در بسته‌ی محلی موجود است؟ */
export function isTileBaked(z: number, x: number, y: number): boolean {
  const manifest = state.manifest;
  if (!manifest) return false;
  // زوم عمیق‌تر از بسته را از بسته نمی‌دهیم (کاشی زوم دیگر را نمی‌توان جای
  // کاشی زوم بالاتر گذاشت)، تا درخت زوم پایین بیاید یا از شبکه گرفته شود.
  if (z < manifest.minZoom || z > manifest.maxZoom) return false;
  return manifest.coverage.some(
    (rect) =>
      rect.z === z &&
      x >= rect.minX &&
      x <= rect.maxX &&
      y >= rect.minY &&
      y <= rect.maxY,
  );
}

/**
 * آیا این ناحیه در بسته پوشش دارد (حتی اگر همین زوم ساخته نشده باشد)؟
 *
 * برای زوم‌های عمیق‌تر از بسته است: کاشی را تا `maxZoom` بسته پایین می‌آوریم و
 * همان والد را می‌پرسیم. رندرر با همین تابع تصمیم می‌گیرد که به‌جای رفتن به
 * شبکه (و دیدن تصویر «Map data not yet available») کاشیِ والدِ محلی را
 * بزرگ‌نمایی کند.
 */
export function bundleCoversTile(z: number, x: number, y: number): boolean {
  const manifest = state.manifest;
  if (!manifest) return false;
  const level = Math.min(z, manifest.maxZoom);
  if (level < manifest.minZoom) return false;
  const factor = Math.pow(2, Math.max(0, z - level));
  return isTileBaked(level, Math.floor(x / factor), Math.floor(y / factor));
}

/** نشانی فایل محلی یک کاشی */
export function bundleTileUrl(z: number, x: number, y: number): string {
  return `${state.base}${z}/${x}/${y}.png`;
}

/** آیا این مختصات هندسی داخل یکی از شهرهای بسته است؟ */
export function cityForPoint(lat: number, lon: number): BundleCity | null {
  const manifest = state.manifest;
  if (!manifest) return null;
  // تقریب: هر شهر با شعاع ~۰٫۱۵ درجه (حدود ۱۵ کیلومتر)
  let best: BundleCity | null = null;
  let bestDistance = Infinity;
  for (const city of manifest.cities) {
    const distance = Math.hypot(city.lat - lat, city.lon - lon);
    if (distance < 0.15 && distance < bestDistance) {
      best = city;
      bestDistance = distance;
    }
  }
  return best;
}

let loading: Promise<TileBundleManifest | null> | null = null;

/**
 * فهرست بسته را می‌خواند. اگر فایلی نبود (یعنی بسته ساخته نشده)، بی‌صدا
 * `null` برمی‌گردد و برنامه مثل قبل از منابع آنلاین استفاده می‌کند.
 */
export function loadTileBundle(base = './tiles/'): Promise<TileBundleManifest | null> {
  if (loading) return loading;
  state.base = base.endsWith('/') ? base : `${base}/`;
  loading = (async () => {
    try {
      if (typeof fetch !== 'function') return null;
      const response = await fetch(`${state.base}index.json`, { cache: 'no-cache' });
      if (!response.ok) return null;
      const manifest = (await response.json()) as TileBundleManifest;
      if (!manifest || !Array.isArray(manifest.coverage) || !manifest.coverage.length) return null;
      state.manifest = manifest;
      state.loaded = true;
      return manifest;
    } catch {
      return null;
    }
  })();
  return loading;
}
