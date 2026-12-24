import BAKED from '../data/routes.json';
import { CITY_MAP } from '../data/cities';
import type { TravelMode } from '../types';

/** منبع هندسه‌ی مسیر */
export type RouteProvider = 'baked' | 'osrm' | 'fossgis' | 'custom' | 'cache';

export interface RouteGeometry {
  /** جفت‌های [طول جغرافیایی، عرض جغرافیایی] روی جاده‌ی واقعی */
  points: Array<[number, number]>;
  km: number;
  durationSec?: number;
  provider: RouteProvider;
}

export type RouteStatus = 'idle' | 'loading' | 'ready' | 'error';

/** نقطه‌ی جغرافیایی آزاد (برای مسیرهای درون‌شهری) */
export interface GeoEndpoint {
  lat: number;
  lon: number;
}

export interface RoutingSnapshot {
  status: RouteStatus;
  geometry: RouteGeometry | null;
  error?: string;
}

interface Entry extends RoutingSnapshot {
  at: number;
  /** اگر کاربر درخواست تازه داده باشد، از کش رد می‌شویم */
  forced?: boolean;
}

type BakedRoute = { km: number; durationSec?: number; points: Array<[number, number]> };

const STORAGE_KEY = 'present-studio:routing:v1';
const MAX_CACHED_ROUTES = 60;
const PROVIDER_TIMEOUT_MS = 9000;
/** پس از خطا، تا این مدت دوباره تلاش نمی‌کنیم (جلوگیری از بمباران درخواست) */
const ERROR_COOLDOWN_MS = 90000;

const PROVIDERS: Array<{ name: RouteProvider; base: string }> = [
  {
    name: 'osrm',
    base: 'https://router.project-osrm.org/route/v1/driving',
  },
  {
    name: 'fossgis',
    base: 'https://routing.openstreetmap.de/routed-car/route/v1/driving',
  },
];

const BAKED_ROUTES = BAKED as unknown as Record<string, BakedRoute>;

/* --------------------- سرور مسیریابی سفارشی (اختیاری) --------------------- */

const CUSTOM_KEY = 'present-studio:routing:custom';
let customBase: string | null = null;

try {
  if (typeof localStorage !== 'undefined') customBase = localStorage.getItem(CUSTOM_KEY);
} catch {
  /* بی‌اثر */
}

/**
 * اگر شبکه‌ی کاربر OSRM عمومی را مسدود کرده باشد، می‌تواند آدرس یک سرور OSRM
 * در دسترس (محلی یا آینه) بدهد. قالب: https://host/route/v1/driving
 */
export function setCustomRoutingBase(url: string | null): void {
  const clean = (url ?? '').trim().replace(/\/+$/, '');
  customBase =
    clean && /^https?:\/\//.test(clean) && clean.includes('/route/v1/') ? clean : null;
  try {
    if (typeof localStorage !== 'undefined') {
      if (customBase) localStorage.setItem(CUSTOM_KEY, customBase);
      else localStorage.removeItem(CUSTOM_KEY);
    }
  } catch {
    /* بی‌اثر */
  }
}

export function getCustomRoutingBase(): string | null {
  return customBase;
}

function providers(): Array<{ name: RouteProvider; base: string }> {
  const list = [...PROVIDERS];
  if (customBase) list.unshift({ name: 'custom', base: customBase });
  return list;
}

const pairKey = (from: string, to: string) => `${from}|${to}`;

const round5 = (value: number) => Math.round(value * 1e5) / 1e5;

/** کلید کش برای مسیر بین دو نقطه‌ی آزاد */
export function pointRoutingKey(a: GeoEndpoint, b: GeoEndpoint, mode: TravelMode): string {
  return `${mode}:pt:${round5(a.lat)},${round5(a.lon)}:${round5(b.lat)},${round5(b.lon)}`;
}

/** کلید کش برای یک سفر در یک شیوه‌ی مشخص */
export function routingKey(from: string, to: string, mode: TravelMode): string {
  return `${mode}:${from}:${to}`;
}

function round(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

function normalizeBaked(route: BakedRoute, provider: RouteProvider): RouteGeometry {
  return {
    points: route.points.map(([lng, lat]) => [round(lng), round(lat)]),
    km: route.km,
    durationSec: route.durationSec,
    provider,
  };
}

function reverseGeometry(geometry: RouteGeometry): RouteGeometry {
  return { ...geometry, points: [...geometry.points].reverse() };
}

interface StoredRoute {
  p: Array<[number, number]>;
  k: number;
  d?: number;
  t: number;
}

type StoredMap = Record<string, StoredRoute>;

function readStorage(): StoredMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorage(map: StoredMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // حافظه پر است یا دسترسی نداریم؛ کش حافظه‌ای کافی است
  }
}

/**
 * سرویس مسیریابی: هندسه‌ی واقعی جاده را از OSRM (OpenStreetMap) می‌گیرد،
 * در حافظه و localStorage کش می‌کند و برای کریدورهای پرکاربرد هندسه‌ی آماده دارد.
 * در نبود شبکه، مسیر شماتیک (قوس) جایگزین می‌شود.
 */
class RoutingService {
  private entries = new Map<string, Entry>();
  /** اگر همه‌ی سرورها شکست بخورند، مدتی تلاش شبکه‌ای نمی‌کنیم (کنسول آرام می‌ماند) */
  private offlineUntil = 0;
  private listeners = new Set<() => void>();
  private storage: StoredMap | null = null;

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // یک شنونده‌ی خراب نباید بقیه را متوقف کند
      }
    }
  }

  private stored(): StoredMap {
    if (!this.storage) this.storage = readStorage();
    return this.storage;
  }

  private restore(entry: StoredRoute): RouteGeometry {
    return {
      points: entry.p.map(([lng, lat]) => [lng, lat] as [number, number]),
      km: entry.k,
      durationSec: entry.d,
      provider: 'cache',
    };
  }

  private persist(key: string, geometry: RouteGeometry): void {
    const map = this.stored();
    map[key] = {
      p: geometry.points.map(([lng, lat]) => [round(lng), round(lat)]),
      k: Math.round(geometry.km * 10) / 10,
      d: geometry.durationSec ? Math.round(geometry.durationSec) : undefined,
      t: Date.now(),
    };
    const keys = Object.keys(map);
    if (keys.length > MAX_CACHED_ROUTES) {
      keys
        .sort((a, b) => (map[a].t ?? 0) - (map[b].t ?? 0))
        .slice(0, keys.length - MAX_CACHED_ROUTES)
        .forEach((old) => {
          delete map[old];
        });
    }
    writeStorage(map);
  }

  /** هندسه‌ی آماده (بدون شبکه) از داده‌های همراه برنامه */
  private baked(from: string, to: string, mode: TravelMode): RouteGeometry | null {
    if (mode === 'air') return null;
    const direct = BAKED_ROUTES[pairKey(from, to)];
    if (direct) return normalizeBaked(direct, 'baked');
    const reverse = BAKED_ROUTES[pairKey(to, from)];
    if (reverse) return reverseGeometry(normalizeBaked(reverse, 'baked'));
    return null;
  }

  private cachedByKey(key: string, reverseKey: string): RouteGeometry | null {
    const direct = this.stored()[key];
    if (direct) return this.restore(direct);
    // مسیرها معمولاً دوطرفه‌اند؛ نسخه‌ی برگشتی را هم می‌پذیریم
    const reverse = this.stored()[reverseKey];
    return reverse ? reverseGeometry(this.restore(reverse)) : null;
  }

  /** وضعیت فعلی بدون شروع درخواست؛ برای رندر هر فریم سبک است */
  get(from: string, to: string, mode: TravelMode): RoutingSnapshot {
    if (mode === 'air') return { status: 'ready', geometry: null };
    const a = CITY_MAP[from];
    const b = CITY_MAP[to];
    if (!a || !b) return { status: 'idle', geometry: null };
    return this.peek(
      routingKey(from, to, mode),
      routingKey(to, from, mode),
      () => this.baked(from, to, mode),
    );
  }

  /** همان get، ولی با مختصات آزاد (نقشه‌ی خیابانی) */
  getPoints(a: GeoEndpoint, b: GeoEndpoint, mode: TravelMode): RoutingSnapshot {
    if (mode === 'air') return { status: 'ready', geometry: null };
    return this.peek(pointRoutingKey(a, b, mode), pointRoutingKey(b, a, mode), () => null);
  }

  private peek(
    key: string,
    reverseKey: string,
    baked: () => RouteGeometry | null,
  ): RoutingSnapshot {
    const entry = this.entries.get(key);
    if (entry) return { status: entry.status, geometry: entry.geometry, error: entry.error };
    const ready = baked() ?? this.cachedByKey(key, reverseKey);
    if (ready) {
      this.entries.set(key, { status: 'ready', geometry: ready, at: Date.now() });
      return { status: 'ready', geometry: ready };
    }
    return { status: 'idle', geometry: null };
  }

  /** اگر مسیر آماده نیست، گرفتن آن را شروع می‌کند */
  ensure(from: string, to: string, mode: TravelMode): void {
    if (mode === 'air') return;
    if (Date.now() < this.offlineUntil) return;
    const a = CITY_MAP[from];
    const b = CITY_MAP[to];
    if (!a || !b || from === to) return;
    const key = routingKey(from, to, mode);
    const entry = this.entries.get(key);
    if (entry && (entry.status === 'ready' || entry.status === 'loading')) return;
    if (entry && entry.status === 'error' && Date.now() - entry.at < ERROR_COOLDOWN_MS) return;
    const ready =
      this.baked(from, to, mode) ?? this.cachedByKey(key, routingKey(to, from, mode));
    if (ready) {
      this.entries.set(key, { status: 'ready', geometry: ready, at: Date.now() });
      return;
    }
    void this.fetchRoute(key, a, b, mode, false);
  }

  /** همان ensure، برای دو نقطه‌ی آزاد */
  ensurePoints(a: GeoEndpoint, b: GeoEndpoint, mode: TravelMode): void {
    if (mode === 'air') return;
    if (Date.now() < this.offlineUntil) return;
    const key = pointRoutingKey(a, b, mode);
    const entry = this.entries.get(key);
    if (entry && (entry.status === 'ready' || entry.status === 'loading')) return;
    if (entry && entry.status === 'error' && Date.now() - entry.at < ERROR_COOLDOWN_MS) return;
    const ready = this.cachedByKey(key, pointRoutingKey(b, a, mode));
    if (ready) {
      this.entries.set(key, { status: 'ready', geometry: ready, at: Date.now() });
      return;
    }
    void this.fetchRoute(key, a, b, mode, false);
  }

  /** گرفتن دوباره از شبکه و نادیده‌گرفتن کش */
  refresh(from: string, to: string, mode: TravelMode): void {
    if (mode === 'air' || from === to) return;
    const a = CITY_MAP[from];
    const b = CITY_MAP[to];
    if (!a || !b) return;
    const key = routingKey(from, to, mode);
    this.entries.set(key, { status: 'loading', geometry: null, at: Date.now(), forced: true });
    this.emit();
    void this.fetchRoute(key, a, b, mode, true);
  }

  /** گرفتن دوباره‌ی مسیر دو نقطه‌ی آزاد از شبکه، با نادیده‌گرفتن کش (۲٫۰٫۱۴) */
  refreshPoints(a: GeoEndpoint, b: GeoEndpoint, mode: TravelMode): void {
    const key = pointRoutingKey(a, b, mode);
    this.entries.set(key, { status: 'loading', geometry: null, at: Date.now(), forced: true });
    this.emit();
    void this.fetchRoute(key, a, b, mode, true);
  }

  /** پاک‌کردن خطاها تا پس از تغییر سرور مسیریابی، دوباره تلاش شود */
  clearFailures(): void {
    for (const [key, entry] of [...this.entries.entries()]) {
      if (entry.status === 'error') this.entries.delete(key);
    }
    this.emit();
  }

  /**
   * پیش از خروجی گرفتن، منتظر می‌ماند هندسه‌ی همه‌ی مسیرهای نقشه برسد
   * (حداکثر تا مهلت مشخص) تا فریم‌ها با مسیر واقعی ساخته شوند.
   */
  async preload(
    scenes: Array<{
      from: string;
      to: string;
      mode: TravelMode;
      fromPoint?: GeoEndpoint | null;
      toPoint?: GeoEndpoint | null;
    }>,
    timeoutMs = 10000,
  ): Promise<void> {
    const targets = scenes.filter((item) => item.mode !== 'air' && item.from !== item.to);
    const pending = new Set<string>();
    targets.forEach((item) => {
      if (item.fromPoint && item.toPoint) {
        const key = pointRoutingKey(item.fromPoint, item.toPoint, item.mode);
        this.ensurePoints(item.fromPoint, item.toPoint, item.mode);
        pending.add(key);
      } else {
        const key = routingKey(item.from, item.to, item.mode);
        this.ensure(item.from, item.to, item.mode);
        pending.add(key);
      }
    });
    const waiting = () =>
      [...pending].some((key) => this.entries.get(key)?.status === 'loading');
    if (!waiting()) return;

    await new Promise<void>((resolve) => {
      let timer = 0;
      const finish = () => {
        window.clearTimeout(timer);
        this.listeners.delete(check);
        resolve();
      };
      const check = () => {
        if (!waiting()) finish();
      };
      timer = window.setTimeout(finish, timeoutMs);
      this.listeners.add(check);
    });
  }

  private async fetchRoute(
    key: string,
    a: GeoEndpoint,
    b: GeoEndpoint,
    mode: TravelMode,
    force: boolean,
  ): Promise<void> {
    this.entries.set(key, { status: 'loading', geometry: null, at: Date.now() });
    this.emit();

    const query = `${a.lon},${a.lat};${b.lon},${b.lat}`;
    let lastError = 'اتصال به سرویس مسیریابی برقرار نشد';

    for (const provider of providers()) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
      try {
        const response = await fetch(
          `${provider.base}/${query}?overview=simplified&geometries=geojson&alternatives=false&steps=false`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error(`پاسخ ${response.status}`);
        const data = (await response.json()) as {
          code?: string;
          routes?: Array<{
            distance?: number;
            duration?: number;
            geometry?: { coordinates?: Array<[number, number]> };
          }>;
        };
        const route = data.routes?.[0];
        const coordinates = route?.geometry?.coordinates ?? [];
        if (data.code !== 'Ok' || !route || coordinates.length < 2) {
          throw new Error('پاسخ مسیریابی نامعتبر بود');
        }
        const geometry: RouteGeometry = {
          points: coordinates.map(([lng, lat]) => [round(lng), round(lat)]),
          km: (route.distance ?? 0) / 1000,
          durationSec: route.duration,
          provider: provider.name,
        };
        this.entries.set(key, { status: 'ready', geometry, at: Date.now() });
        if (force || geometry.provider !== 'baked') this.persist(key, geometry);
        this.emit();
        return;
      } catch (error) {
        lastError =
          error instanceof Error && error.name === 'AbortError'
            ? 'سرویس مسیریابی پاسخ نداد'
            : 'سرویس مسیریابی در دسترس نیست';
      } finally {
        clearTimeout(timer);
      }
    }

    this.entries.set(key, {
      status: 'error',
      geometry: null,
      error: lastError,
      at: Date.now(),
    });
    // همه‌ی سرورها جواب ندادند: ده دقیقه درخواست تکراری نمی‌فرستیم
    this.offlineUntil = Date.now() + 10 * 60 * 1000;
    this.emit();
  }
}

export const routing = new RoutingService();

const PROVIDER_LABEL: Record<RouteProvider, string> = {
  baked: 'جاده‌های واقعی (همراه برنامه)',
  osrm: 'جاده‌های واقعی OSM',
  fossgis: 'جاده‌های واقعی OSM',
  custom: 'جاده‌های واقعی (سرور سفارشی)',
  cache: 'جاده‌های واقعی (کش)',
};

/** برچسب کوتاه فارسی برای منبع مسیر */
export function routeProviderLabel(geometry: RouteGeometry | null): string {
  return geometry ? PROVIDER_LABEL[geometry.provider] : 'مسیر شماتیک';
}

const PROVIDER_SHORT: Record<RouteProvider, string> = {
  baked: 'همراه برنامه',
  osrm: 'OpenStreetMap',
  fossgis: 'OpenStreetMap',
  custom: 'سرور سفارشی',
  cache: 'کش',
};

/** برچسب بسیار کوتاه برای نشان روی صحنه */
export function routeProviderShort(geometry: RouteGeometry | null): string {
  return geometry ? PROVIDER_SHORT[geometry.provider] : '';
}
