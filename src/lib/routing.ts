import BAKED from '../data/routes.json';
import { CITY_MAP } from '../data/cities';
import type { TravelMode } from '../types';

/** منبع هندسه‌ی مسیر */
export type RouteProvider = 'baked' | 'osrm' | 'fossgis' | 'cache';

export interface RouteGeometry {
  /** جفت‌های [طول جغرافیایی، عرض جغرافیایی] روی جاده‌ی واقعی */
  points: Array<[number, number]>;
  km: number;
  durationSec?: number;
  provider: RouteProvider;
}

export type RouteStatus = 'idle' | 'loading' | 'ready' | 'error';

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

const pairKey = (from: string, to: string) => `${from}|${to}`;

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

  private cached(from: string, to: string, mode: TravelMode): RouteGeometry | null {
    const direct = this.stored()[routingKey(from, to, mode)];
    if (direct) return this.restore(direct);
    const reverse = this.stored()[routingKey(to, from, mode)];
    if (reverse) return reverseGeometry(this.restore(reverse));
    return null;
  }

  /** وضعیت فعلی بدون شروع درخواست؛ برای رندر هر فریم سبک است */
  get(from: string, to: string, mode: TravelMode): RoutingSnapshot {
    if (mode === 'air') return { status: 'ready', geometry: null };
    const key = routingKey(from, to, mode);
    const entry = this.entries.get(key);
    if (entry) return { status: entry.status, geometry: entry.geometry, error: entry.error };
    const ready = this.baked(from, to, mode) ?? this.cached(from, to, mode);
    if (ready) {
      this.entries.set(key, { status: 'ready', geometry: ready, at: Date.now() });
      return { status: 'ready', geometry: ready };
    }
    return { status: 'idle', geometry: null };
  }

  /** اگر مسیر آماده نیست، گرفتن آن را شروع می‌کند */
  ensure(from: string, to: string, mode: TravelMode): void {
    if (mode === 'air') return;
    if (!CITY_MAP[from] || !CITY_MAP[to] || from === to) return;
    const key = routingKey(from, to, mode);
    const entry = this.entries.get(key);
    if (entry && (entry.status === 'ready' || entry.status === 'loading')) return;
    const ready = this.baked(from, to, mode) ?? this.cached(from, to, mode);
    if (ready) {
      this.entries.set(key, { status: 'ready', geometry: ready, at: Date.now() });
      return;
    }
    void this.fetchRoute(from, to, mode, false);
  }

  /** گرفتن دوباره از شبکه و نادیده‌گرفتن کش */
  refresh(from: string, to: string, mode: TravelMode): void {
    if (mode === 'air' || from === to) return;
    const key = routingKey(from, to, mode);
    this.entries.set(key, { status: 'loading', geometry: null, at: Date.now(), forced: true });
    this.emit();
    void this.fetchRoute(from, to, mode, true);
  }

  /**
   * پیش از خروجی گرفتن، منتظر می‌ماند هندسه‌ی همه‌ی مسیرهای نقشه برسد
   * (حداکثر تا مهلت مشخص) تا فریم‌ها با مسیر واقعی ساخته شوند.
   */
  async preload(
    scenes: Array<{ from: string; to: string; mode: TravelMode }>,
    timeoutMs = 10000,
  ): Promise<void> {
    const targets = scenes.filter((item) => item.mode !== 'air' && item.from !== item.to);
    targets.forEach((item) => this.ensure(item.from, item.to, item.mode));
    const waiting = () =>
      targets.some(
        (item) => this.entries.get(routingKey(item.from, item.to, item.mode))?.status === 'loading',
      );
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

  /** پاک‌کردن کش ذخیره‌شده (هندسه‌های آماده دست نمی‌خورند) */
  clearCache(): void {
    this.storage = {};
    writeStorage({});
    for (const [key, entry] of this.entries) {
      if (entry.geometry?.provider === 'cache') this.entries.delete(key);
    }
    this.emit();
  }

  private async fetchRoute(
    from: string,
    to: string,
    mode: TravelMode,
    force: boolean,
  ): Promise<void> {
    const key = routingKey(from, to, mode);
    const a = CITY_MAP[from];
    const b = CITY_MAP[to];
    if (!a || !b) return;
    this.entries.set(key, { status: 'loading', geometry: null, at: Date.now() });
    this.emit();

    const query = `${a.lon},${a.lat};${b.lon},${b.lat}`;
    let lastError = 'اتصال به سرویس مسیریابی برقرار نشد';

    for (const provider of PROVIDERS) {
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
    this.emit();
  }
}

export const routing = new RoutingService();

const PROVIDER_LABEL: Record<RouteProvider, string> = {
  baked: 'جاده‌های واقعی (همراه برنامه)',
  osrm: 'جاده‌های واقعی OSM',
  fossgis: 'جاده‌های واقعی OSM',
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
  cache: 'کش',
};

/** برچسب بسیار کوتاه برای نشان روی صحنه */
export function routeProviderShort(geometry: RouteGeometry | null): string {
  return geometry ? PROVIDER_SHORT[geometry.provider] : '';
}
