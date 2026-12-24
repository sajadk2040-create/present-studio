import { useEffect, useState } from 'react';
import { routing, type RoutingSnapshot } from '../lib/routing';
import type { TravelMode } from '../types';

/** وضعیت مسیر واقعی بین دو شهر؛ با رسیدن هندسه‌ی تازه خودکار به‌روز می‌شود */
export function useRouteSnapshot(from: string, to: string, mode: TravelMode): RoutingSnapshot {
  const [snapshot, setSnapshot] = useState<RoutingSnapshot>(() => routing.get(from, to, mode));

  useEffect(() => {
    const sync = () => setSnapshot(routing.get(from, to, mode));
    sync();
    routing.ensure(from, to, mode);
    const unsubscribe = routing.subscribe(sync);
    return unsubscribe;
  }, [from, to, mode]);

  return snapshot;
}
