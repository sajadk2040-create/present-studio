import { useEffect, useState } from 'react';
import { routing, type GeoEndpoint } from '../lib/routing';
import type { FocusScene } from '../types';

export interface FocusLegsSnapshot {
  /** طول کل مسیر به کیلومتر (مجموع قطعه‌های واقعی، و خط مستقیم برای بقیه) */
  km: number;
  /** همهٔ قطعه‌ها از مسیریابی واقعی آمده‌اند */
  real: boolean;
  /** هنوز دست‌کم یک قطعه در حال گرفتن است */
  loading: boolean;
  /** طول هر قطعه به کیلومتر، به ترتیب نقطه‌ها (۲٫۰٫۲۱) */
  legsKm: number[];
  status: 'idle' | 'loading' | 'ready' | 'partial' | 'error';
}

const distanceKm = (a: GeoEndpoint, b: GeoEndpoint): number => {
  const dLat = (a.lat - b.lat) * 111_320;
  const dLon =
    (a.lon - b.lon) *
    111_320 *
    Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot(dLat, dLon) / 1000;
};

/**
 * وضعیت مسیر چند‌قطعه‌ای صحنهٔ محله (۲٫۰٫۱۹).
 *
 * مبدأ + نقطه‌های مسیر به ترتیب؛ برای هر قطعه مسیر واقعی گرفته می‌شود (همان
 * سرویس مسیریابی صحنه‌های نقشه) و طول کل به پنل می‌آید تا «سهم حرکت» و «طول
 * صحنه» با طول واقعی حساب شود. قطعه‌ای که آماده نشود با خط مستقیم تخمین زده
 * می‌شود تا پنل قفل نکند.
 */
export function useFocusLegsSnapshot(scene: FocusScene): FocusLegsSnapshot {
  const legs = (() => {
    const start = scene.focus.target;
    const waypoints = (scene.focus.waypoints ?? []).filter((item) => item && item.point);
    const points = waypoints.length
      ? waypoints.map((item) => item.point)
      : scene.focus.toPoint
        ? [scene.focus.toPoint]
        : [];
    if (!start || !points.length) return [] as Array<[GeoEndpoint, GeoEndpoint]>;
    const list: Array<[GeoEndpoint, GeoEndpoint]> = [];
    let cursor: GeoEndpoint = start;
    for (const point of points) {
      list.push([cursor, point]);
      cursor = point;
    }
    return list;
  })();

  const key = legs
    .map(([a, b]) => `${a.lat.toFixed(5)},${a.lon.toFixed(5)}>${b.lat.toFixed(5)},${b.lon.toFixed(5)}`)
    .join('|');

  const [snapshot, setSnapshot] = useState<FocusLegsSnapshot>({
    km: 0,
    real: false,
    loading: false,
    status: 'idle',
    legsKm: [],
  });

  useEffect(() => {
    if (!legs.length) {
      setSnapshot({ km: 0, real: false, loading: false, status: 'idle', legsKm: [] });
      return;
    }
    const compute = () => {
      const legsKm: number[] = [];
      let km = 0;
      let real = true;
      let loading = false;
      let error = false;
      for (const [a, b] of legs) {
        const leg = routing.getPoints(a, b, 'road');
        if (leg.geometry) {
          km += leg.geometry.km;
          legsKm.push(leg.geometry.km);
        } else {
          const fallback = distanceKm(a, b);
          km += fallback;
          legsKm.push(fallback);
          real = false;
          if (leg.status === 'error') error = true;
          else loading = true;
        }
      }
      const total = km * (scene.focus.routeRoundTrip ? 2 : 1);
      setSnapshot({
        km: total,
        real,
        loading,
        status: real ? 'ready' : error && !loading ? 'error' : 'partial',
        legsKm,
      });
    };
    compute();
    legs.forEach(([a, b]) => routing.ensurePoints(a, b, 'road'));
    return routing.subscribe(compute);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scene.focus.routeRoundTrip]);

  return snapshot;
}
