import { useEffect, useState } from 'react';
import { routing, type GeoEndpoint, type RoutingSnapshot } from '../lib/routing';
import type { TravelMode } from '../types';

/**
 * وضعیت مسیر واقعی بین دو نقطه‌ی آزاد (۲٫۰٫۱۴).
 *
 * صحنه‌ی «زوم روی محله» با دو نقطه، مسیرش را از همان سرویس مسیریابی می‌گیرد
 * که صحنه‌های نقشه؛ این قلاب همان وضعیت را به پنل می‌آورد تا کاربر بداند خطِ
 * روی نقشه واقعاً روی خیابان‌هاست یا (بدون شبکه) خط مستقیم است.
 */
export function usePointRouteSnapshot(
  from: GeoEndpoint | null,
  to: GeoEndpoint | null,
  mode: TravelMode = 'road',
): RoutingSnapshot {
  const [snapshot, setSnapshot] = useState<RoutingSnapshot>(() =>
    from && to ? routing.getPoints(from, to, mode) : { status: 'idle', geometry: null },
  );

  useEffect(() => {
    if (!from || !to) {
      setSnapshot({ status: 'idle', geometry: null });
      return;
    }
    const sync = () => setSnapshot(routing.getPoints(from, to, mode));
    sync();
    routing.ensurePoints(from, to, mode);
    return routing.subscribe(sync);
  }, [from?.lat, from?.lon, to?.lat, to?.lon, mode, from, to]);

  return snapshot;
}
