/**
 * ویرایش امن تنظیمات نقشه‌ی صحنه (از ۲٫۰٫۱).
 *
 * ایراد واقعی: وقتی مبدأ/مقصد از فهرست شهرها عوض می‌شد، نقطه‌ی دستیِ قبلی
 * (`fromPoint`/`toPoint`) در فایل می‌ماند و رندرر دوربین را روی همان نقطه‌ی
 * قدیمی می‌بست؛ نتیجه این بود که فهرست «شیراز» را نشان می‌داد و نقشه همان
 * محدوده‌ی قبلی (مثلاً تهران) را می‌کشید. حالا عوض‌کردن شهر، نقطه‌ی همان سر
 * را پاک می‌کند، برچسبش را برمی‌دارد و اگر نقطه‌ها کامل نمانند حالت خیابانی
 * خاموش می‌شود.
 */
import { CITY_MAP } from '../data/cities';
import type { MapScene } from '../types';

export type MapSettings = MapScene['map'];
export type MapPoint = { lat: number; lon: number };

/** آیا این mapPoints کامل است؟ */
export function hasBothPoints(map: MapSettings): boolean {
  return Boolean(map.fromPoint && map.toPoint);
}

/**
 * عوض‌کردن مبدأ/مقصد از فهرست شهرها.
 * `patch.from` یعنی مبدأ و `patch.to` یعنی مقصد؛ هر کدام که بیاید، نقطه و
 * برچسبِ دستیِ همان سر پاک می‌شود.
 */
export function withCityChoice(
  map: MapSettings,
  patch: { from?: string; to?: string },
): MapSettings {
  const next: MapSettings = { ...map };
  if (pickCityId(patch.from)) {
    next.from = patch.from as string;
    next.fromPoint = null;
    next.fromLabel = '';
  }
  if (pickCityId(patch.to)) {
    next.to = patch.to as string;
    next.toPoint = null;
    next.toLabel = '';
  }
  return settleStreet(next);
}

/** جابه‌جایی مبدأ و مقصد (شهرها، نقطه‌ها و برچسب‌ها با هم) */
export function swapEndpoints(map: MapSettings): MapSettings {
  return {
    ...map,
    from: map.to,
    to: map.from,
    fromPoint: map.toPoint ?? null,
    toPoint: map.fromPoint ?? null,
    fromLabel: map.toLabel ?? '',
    toLabel: map.fromLabel ?? '',
  };
}

/** پاک‌کردن نقطه‌ی دستی یک سر؛ اگر نقطه‌ها کامل نمانند، حالت خیابانی خاموش می‌شود */
export function clearEndpointPoint(map: MapSettings, end: 'from' | 'to'): MapSettings {
  const next: MapSettings = { ...map };
  if (end === 'from') {
    next.fromPoint = null;
    next.fromLabel = '';
  } else {
    next.toPoint = null;
    next.toLabel = '';
  }
  return settleStreet(next);
}

/**
 * حالت خیابانی/دنبال‌کردن نشانگر تنها وقتی معنا دارد که هر دو نقطه باشند.
 * اگر یکی پاک شد، به نمای مسیر برمی‌گردیم تا دوربین جای قدیمی نماند.
 */
export function settleStreet(map: MapSettings): MapSettings {
  if (map.street && !hasBothPoints(map)) {
    return { ...map, street: false, follow: 'route' };
  }
  return map;
}

/**
 * حداکثر فاصله‌ی مجازِ نقطه‌ی دستی از مرکز شهرِ انتخاب‌شده (کیلومتر).
 * بالاتر از این حد، نقطه مال همان شهر نیست (مثلاً از صحنه‌ی قبلی جامانده) و
 * باید رها شود؛ وگرنه دوربین نقشه روی همان محدوده‌ی قدیمی می‌ماند.
 */
const POINT_CITY_MAX_KM = 120;

const EARTH_KM = 6371.0088;

function distanceKm(a: MapPoint, b: MapPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * نقطه‌ی دستی باید به شهرِ همان سر تعلق داشته باشد.
 * هنگام بارگذاری/نرمال‌سازی، نقطه‌ی ناسازگار (که فایل‌های قدیمی یا لغو/تکرار
 * می‌توانند جا بگذارند) حذف می‌شود تا نمای صحنه با شهرِ نوشته‌شده بخواند.
 */
export function sanitizeCityPoints(map: MapSettings): MapSettings {
  const from = CITY_MAP[map.from];
  const to = CITY_MAP[map.to];
  const next: MapSettings = { ...map };
  if (next.fromPoint && from && distanceKm(next.fromPoint, from) > POINT_CITY_MAX_KM) {
    next.fromPoint = null;
    next.fromLabel = '';
  }
  if (next.toPoint && to && distanceKm(next.toPoint, to) > POINT_CITY_MAX_KM) {
    next.toPoint = null;
    next.toLabel = '';
  }
  return next.fromPoint === map.fromPoint && next.toPoint === map.toPoint
    ? map
    : settleStreet(next);
}

function pickCityId(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}
