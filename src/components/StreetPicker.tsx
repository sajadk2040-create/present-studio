import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { clearStoredTiles, exportTilePack, importTilePack } from '../lib/tileStore';
import { fitCamera, project } from '../lib/geo';
import { drawCityNameChips, drawVectorBasemap } from '../lib/basemap';
import {
  defaultTileIndex,
  getCustomTileTemplate,
  drawMapTile,
  mapLook,
  setMapLook,
  sourceNeedsDarkFilter,
  type MapLook,
  probeSources,
  setBlockedSources,
  setCustomTileTemplate,
  setPreferredSource,
  TILE_SOURCES,
  nextUsableSourceIndex,
  activeSourceHasOverlay,
  tileCache,
  type SourceProbe,
} from '../lib/tiles';
import iranGeo from '../../public/data/iran-provinces.json';
import { CITIES, CITY_MAP } from '../data/cities';
import { mapSurfaceTint } from '../lib/renderer';
import { buildPalette } from '../lib/themes';
import {
  panCamera,
  pinchMetrics,
  pinchZoomDelta,
  tileScaleOfZoom,
  worldAt,
  zoomCameraAt,
} from '../lib/mapView';
import type { ThemeId } from '../lib/themes';
import { getCustomRoutingBase, routing, setCustomRoutingBase } from '../lib/routing';
import { nextSlotAfterFill, placeInSlot, resolveClickSlot, slotAfterClear } from '../lib/pickerSlots';
import { toFa } from '../lib/timeline';
import { APP_VERSION } from '../lib/version';
import { CityPicker } from './CityPicker';
import { CloseIcon, MinusIcon, PlusIcon, TargetIcon, WarningIcon } from './icons';

export interface PickedPoint {
  lat: number;
  lon: number;
  label: string;
  /** اگر نقطه به یک شهر چسبیده باشد (حالت «دو شهر») شناسه‌ی شهر */
  cityId?: string;
}

/** حالت‌های یک پنجره‌ی نقشه: دو شهر / دو نقطه در شهر / زوم محله */
export type PickerMode = 'cities' | 'points';

interface StreetPickerProps {
  open: boolean;
  title: string;
  hint: string;
  /** مرکز شروع نقشه */
  initial: { lat: number; lon: number };
  /** حداکثر تعداد نقطه (۱ برای محدوده/مکان، ۲ برای مبدأ و مقصد) */
  /** چند نقطه می‌توان انتخاب کرد (۲٫۰٫۱۹: صحنهٔ محله تا ۸ نقطه) */
  maxPoints: number;
  /**
   * کمترین تعداد نقطه برای فعال شدن دکمه‌ی ثبت (۲٫۰٫۱۳). صحنه‌ی «زوم روی
   * محله» مکان هدف را لازم دارد ولی نقطهٔ پایانِ مسیر اختیاری است؛ صحنه‌ی
   * نقشه هر دو نقطه را می‌خواهد.
   */
  minPoints?: number;
  /** اجازه‌ی حالت «دو شهر» (فقط برای صحنه‌ی نقشه؛ صحنه‌ی محله فقط نقطه می‌گیرد) */
  allowCityMode?: boolean;
  initialLabels: string[];
  /**
   * نقطه‌های فعلیِ صحنه (۲٫۰٫۱۱). پیش‌تر پنجره همیشه خالی باز می‌شد و برای
   * اصلاحِ مقصد باید هر دو نقطه از نو زده می‌شد؛ حالا مبدأ و مقصدِ صحنه از
   * قبل پر هستند و هر اسلات را می‌توان جدا جای‌گذاری کرد.
   */
  initialPoints?: PickedPoint[];
  /** جنس زیربنا: برداری درون‌برنامه‌ای (پیش‌فرض) یا کاشی خیابانی */
  basemap?: 'vector' | 'tiles';
  /** خبر دادن تغییر زیربنا به بالادست تا پخش و انتخاب‌گر یکی بمانند */
  onBasemapChange?: (mode: 'vector' | 'tiles') => void;
  /** تم پروژه؛ نقشه و کاشی‌ها با همین تم هماهنگ می‌شوند */
  theme?: ThemeId;
  accent?: string;
  onClose: () => void;
  onApply: (points: PickedPoint[], mode: PickerMode) => void;
  /** حالت اولیه‌ی پنجره: دو شهر یا دو نقطه */
  initialMode?: PickerMode;
  onModeChange?: (mode: PickerMode) => void;
  /** ذخیره‌ی کاشی‌های همه‌ی صحنه‌های نقشه برای استفاده‌ی آفلاین (از نوار بالای برنامه) */
  onSaveOffline?: () => void;
}

const MIN_ZOOM = 4;
const MAX_ZOOM = 18;

/** حلقه‌های مرز استان‌ها در فضای جهان؛ یک‌بار ساخته می‌شود */
let borderCache: Array<Array<[number, number]>> | null = null;
function provinceBorders(): Array<Array<[number, number]>> {
  if (borderCache) return borderCache;
  const rings: Array<Array<[number, number]>> = [];
  const features = (iranGeo as unknown as {
    features?: Array<{ geometry?: { coordinates?: number[][][][] } }>;
  }).features ?? [];
  for (const feature of features) {
    for (const polygon of feature.geometry?.coordinates ?? []) {
      for (const ring of polygon) {
        if (ring.length < 4) continue;
        rings.push(
          ring.map((coord) => {
            const point = project(coord[0], coord[1]);
            return [point.x, point.y] as [number, number];
          }),
        );
      }
    }
  }
  borderCache = rings;
  return rings;
}

/** خواندن مختصات از متن ساده یا لینک نقشه (گوگل‌مپ، OSM، نشان و…) */
export function parseCoordinates(input: string): { lat: number; lon: number } | null {
  const text = String(input)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/،/g, ',')
    .replace(/٫/g, '.');
  const numeric = '(-?\\d+(?:\\.\\d+)?)';

  // OpenStreetMap: #map=17/29.6116/52.5311
  let match = text.match(new RegExp(`#map=[\\d.]+\\/${numeric}\\/${numeric}`));
  if (match) {
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }

  // گوگل‌مپ: @29.6116,52.5311,17z و ?q=29.6116,52.5311
  match = text.match(new RegExp(`@${numeric},${numeric}`));
  if (match) {
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }
  match = text.match(new RegExp(`[?&](?:q|query|ll|center|destination)=${numeric},\\s*${numeric}`));
  if (match) {
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }

  // متن ساده: «29.6116, 52.5311» یا «29.6116 52.5311»
  const numbers = text.match(/-?\d+(?:\.\d+)?/g);
  if (!numbers || numbers.length < 2) return null;
  let lat = Number(numbers[0]);
  let lon = Number(numbers[1]);
  if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) {
    [lat, lon] = [lon, lat];
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

function unproject(x: number, y: number): { lat: number; lon: number } {
  const lon = x * 360 - 180;
  const n = Math.PI * (1 - 2 * y);
  const lat = (Math.atan(Math.sinh(n)) * 180) / Math.PI;
  return { lat, lon };
}

/** نقشه‌ی خیابانی تعاملی برای انتخاب مبدأ/مقصد یا نقطه‌ی هدف با کلیک */
export function StreetPicker({
  open,
  title,
  hint,
  initial,
  maxPoints,
  minPoints = maxPoints,
  allowCityMode = true,
  initialLabels,
  initialPoints = [],
  theme = 'midnight',
  accent = '#38e8c8',
  basemap = 'tiles',
  onBasemapChange,
  initialMode = 'points',
  onModeChange,
  onClose,
  onApply,
  onSaveOffline,
}: StreetPickerProps) {
  const surface = mapSurfaceTint(theme, accent);
  /** پالت هم‌رنگ تم برای زیربنای برداری؛ پیش‌تر مرکب روشنِ ثابت بود و روی
   * تم روشن، نام معابر سفید روی زمینه‌ی سفید می‌افتاد و دیده نمی‌شد (۱٫۹۹٫۱۵) */
  const palette = buildPalette(theme, accent);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 880, h: 520 });
  const [center, setCenter] = useState(() => {
    const point = project(initial.lon, initial.lat);
    return { x: point.x, y: point.y };
  });
  const [zoom, setZoom] = useState(maxPoints >= 2 ? 15 : 14);
  /**
   * نمای فعلی نقشه در یک ref (از ۱٫۹۹٫۱۵): هندلر `pointerup` پیش‌تر `center`
   * را از بستهٔ رندر می‌خواند؛ اگر کاربر نقشه را می‌کشید و همان‌جا کلیک می‌کرد،
   * نقطه‌ی ثبت‌شده به‌اندازه‌ی جابه‌جاییِ کشیدن خطا می‌گرفت («نقطه جای دیگری
   * ثبت می‌شود»). حالا همه‌ی هندلرها از همین ref می‌خوانند.
   */
  const viewRef = useRef({ center, zoom });
  const setView = useCallback(
    (next: { center?: { x: number; y: number }; zoom?: number }) => {
      const merged = {
        center: next.center ?? viewRef.current.center,
        zoom: next.zoom ?? viewRef.current.zoom,
      };
      viewRef.current = merged;
      setCenter(merged.center);
      setZoom(merged.zoom);
    },
    [],
  );
  const [points, setPoints] = useState<PickedPoint[]>([]);
  /**
   * اسلاتِ فعال (۲٫۰٫۱۱): کلیک بعدی روی نقشه همین نقطه را می‌نشاند — مبدأ یا
   * مقصد. پیش‌تر کلیک‌ها پشتِ سر هم به آرایه اضافه می‌شدند و وقتی هر دو پر
   * بود، کلیک تازه اولی را حذف می‌کرد؛ یعنی «نقطه‌ی دوم» عملاً قابل انتخاب
   * نبود. حالا هر اسلات مستقل است.
   */
  const [activeSlot, setActiveSlot] = useState(0);
  /** کاربر اسلات را دستی انتخاب کرده؟ (فقط آن‌وقت اسلاتِ پر هم قابل بازنویسی است) */
  const slotPinned = useRef(false);
  const [labels, setLabels] = useState<string[]>(
    initialMode === 'cities'
      ? ['شهر مبدأ', 'شهر مقصد']
      : initialLabels.length
        ? initialLabels
        : ['مبدأ', 'مقصد'],
  );
  const [cityId, setCityId] = useState(() => {
    // شهر پیش‌فرض انتخاب‌گر باید با مرکز نقشه یکی باشد (نه همیشه شیراز)
    const target = project(initial.lon, initial.lat);
    let best = CITIES[0];
    let bestDistance = Infinity;
    CITIES.forEach((city) => {
      const point = project(city.lon, city.lat);
      const distance = Math.hypot(point.x - target.x, point.y - target.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = city;
      }
    });
    return best.id;
  });
  const [tick, setTick] = useState(0);
  /** «دو شهر» یا «دو نقطه» — هر دو در همین پنجره، بدون انتخاب‌گر جدا */
  const [mode, setMode] = useState<PickerMode>(initialMode);
  const cityMode = maxPoints === 2 && mode === 'cities';
  /** منبع کاشی؛ اگر یکی در دسترس نبود کاربر می‌تواند دیگری را انتخاب کند */
  const [sourceIndex, setSourceIndex] = useState(() => defaultTileIndex());
  const [status, setStatus] = useState<{ loaded: number; failed: number; pending: number }>({
    loaded: 0,
    failed: 0,
    pending: 0,
  });
  const [drawError, setDrawError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [probe, setProbe] = useState<string | null>(null);
  const [packInfo, setPackInfo] = useState<string | null>(null);
  const [probes, setProbes] = useState<SourceProbe[]>([]);
  const [probeUrl, setProbeUrl] = useState<string | null>(null);
  const autoProbed = useRef(false);
  const [template, setTemplate] = useState(() => getCustomTileTemplate() ?? '');
  const [routeUrl, setRouteUrl] = useState(() => getCustomRoutingBase() ?? '');
  const [routeNote, setRouteNote] = useState<string | null>(null);

  const centerGeo = unproject(center.x, center.y);
  const nearestCity = (() => {
    let best: { id: string; name: string; distance: number } | null = null;
    for (const city of CITIES) {
      const distance = (city.lat - centerGeo.lat) ** 2 + (city.lon - centerGeo.lon) ** 2;
      if (!best || distance < best.distance) best = { id: city.id, name: city.name, distance };
    }
    return best ? { id: best.id, name: best.name, distance: Math.sqrt(best.distance) } : null;
  })();

  /**
   * جلسه‌ی پنجره (۲٫۰٫۱۲): پرکردنِ اولیه فقط یک‌بار در هر باز شدن انجام می‌شود.
   * اگر افکت به هر دلیلی (تغییر والد، ری‌مانت، تغییر مرکز شروع) دوباره اجرا
   * شود، نقطه‌های کاربر پاک نشوند؛ پیش‌تر همین پاک شدن باعث می‌شد کلیک دوم
   * «مبدأ» را جابه‌جا کند.
   */
  const sessionRef = useRef(false);
  /**
   * دو نقطه‌ی تقریباً یکی (۲٫۰٫۱۲): اگر فاصله کمتر از ۲۵ متر باشد، مسیر
   * معنا ندارد و پیش‌تر هم بی‌صدا ثبت می‌شد؛ حالا دکمه‌ی ثبت غیرفعال است و
   * دلیلش نوشته می‌شود.
   */
  const pointsDistance = (() => {
    if (points.length < 2) return null;
    const [a, b] = points;
    const dy = (a.lat - b.lat) * 111_320;
    const dx = (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
    return Math.hypot(dx, dy);
  })();
  const tooClose = pointsDistance !== null && pointsDistance < 25;

  useEffect(() => {
    if (!open) {
      sessionRef.current = false;
      return;
    }
    if (sessionRef.current) return;
    sessionRef.current = true;
    const point = project(initial.lon, initial.lat);
    /**
     * ویرایشِ صحنه‌ای که دو نقطه دارد: دوربین طوری باز شود که هر دو نقطه در
     * کادر باشند (۲٫۰٫۱۱)؛ پیش‌تر همیشه روی مبدأ با زوم ۱۵ باز می‌شد و مقصد
     * بیرونِ کادر می‌افتاد و کاربر فکر می‌کرد مقصد اصلاً انتخاب نشده است.
     */
    const seeds = initialPoints.slice(0, maxPoints).map((item) => project(item.lon, item.lat));
    if (seeds.length >= 2) {
      const box = {
        minX: Math.min(...seeds.map((item) => item.x)),
        maxX: Math.max(...seeds.map((item) => item.x)),
        minY: Math.min(...seeds.map((item) => item.y)),
        maxY: Math.max(...seeds.map((item) => item.y)),
      };
      const fitted = fitCamera(box, size.w, size.h, 80, 16);
      viewRef.current = { center: { x: fitted.x, y: fitted.y }, zoom: fitted.z };
      setCenter({ x: fitted.x, y: fitted.y });
      setZoom(fitted.z);
    } else {
      const startZoom = maxPoints >= 2 ? 15 : 14;
      viewRef.current = { center: { x: point.x, y: point.y }, zoom: startZoom };
      setCenter({ x: point.x, y: point.y });
      setZoom(startZoom);
    }
    // نزدیک‌ترین شهر به مرکز شروع
    let nearest = CITIES[0];
    let nearestDistance = Infinity;
    CITIES.forEach((city) => {
      const cityPoint = project(city.lon, city.lat);
      const distance = Math.hypot(cityPoint.x - point.x, cityPoint.y - point.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = city;
      }
    });
    setCityId(nearest.id);
    /**
     * حالتِ پنجره باید هر بار از بالادست بیاید (۲٫۰٫۱۱). پیش‌تر فقط یک‌بار
     * در mount اولیه خوانده می‌شد؛ اگر یک‌بار «دو شهر» انتخاب شده بود، پنجره
     * برای صحنه‌ی درون‌شهری هم در همان حالت می‌ماند و هر کلیک به نزدیک‌ترین
     * شهر می‌چسبید — یعنی نقطه‌ی دوم قابل انتخاب نبود.
     */
    setMode(initialMode);
    const seeded = initialPoints
      .slice(0, maxPoints)
      .map((point, index) => ({
        ...point,
        label: (point.label ?? '').trim() || initialLabels[index] || (index === 0 ? 'مبدأ' : 'مقصد'),
      }));
    setPoints(seeded);
    setActiveSlot(seeded.length >= maxPoints ? maxPoints - 1 : seeded.length);
    setLabels((current) => (current.length ? current : initialLabels));
    // منبعی که بدون کلید واترمارک می‌گذارد (CARTO) نباید در این پنجره بماند
    if (TILE_SOURCES[sourceIndex]?.requiresKey) {
      setSourceIndex(nextUsableSourceIndex(sourceIndex, 1));
    }
    setTick((value) => value + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial.lat, initial.lon, maxPoints]);

  useEffect(() => tileCache.onLoad(() => setTick((value) => value + 1)), []);

  useEffect(() => {
    if (!open) return;
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 200) {
        setSize({ w: Math.round(rect.width), h: Math.max(320, Math.round(rect.width * 0.56)) });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setDrawError('مرورگر از رسم نقشه پشتیبانی نمی‌کند.');
      return;
    }
    try {
    const dpr = Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = surface.bg;
    ctx.fillRect(0, 0, size.w, size.h);

    const scale = 256 * Math.pow(2, zoom);
    /**
     * زومِ کاشی باید عدد صحیح باشد (۲٫۰٫۶).
     * زومِ پنجره با چرخ ماوس/دو انگشت کسری می‌شود (۱۲٫۵، ۱۳٫۵…)؛ پیش‌تر همان
     * عدد خام به شبکه‌ی کاشی می‌رفت، ایندکس‌ها اعشاری می‌شدند (`tiles/12.5/…`)
     * و هیچ کاشی‌ای نمی‌آمد. حالا کاشیِ صحیح خواسته می‌شود و با اختلاف زوم
     * بزرگ/کوچک می‌شود؛ پس در هر زومِ نیم‌دار هم معابر دیده می‌شود.
     */
    const tileZoom = Math.max(2, Math.min(18, Math.round(zoom)));
    const tilePx = 256 * Math.pow(2, zoom - tileZoom);
    const tiles = Math.pow(2, tileZoom);
    const worldPerPx = 1 / scale;
    const left = center.x - (size.w / 2) * worldPerPx;
    const top = center.y - (size.h / 2) * worldPerPx;
    const right = center.x + (size.w / 2) * worldPerPx;
    const bottom = center.y + (size.h / 2) * worldPerPx;
    const x0 = Math.floor(left * tiles) - 1;
    const x1 = Math.floor(right * tiles) + 1;
    const y0 = Math.max(0, Math.floor(top * tiles) - 1);
    const y1 = Math.min(tiles - 1, Math.floor(bottom * tiles) + 1);

    const vectorBase = basemap !== 'tiles';

    if (vectorBase) {
      // زیربنای برداری: همان زبانِ نقشه‌ی کریدور، بدون هیچ درخواست کاشی
      drawVectorBasemap(ctx, {
        camera: { x: center.x, y: center.y, z: zoom },
        pal: {
          ink: surface.dark ? palette.ink : '#16202c',
          inkDim: surface.dark ? palette.inkDim : 'rgba(22,32,44,0.7)',
          inkFaint: surface.dark ? palette.inkFaint : 'rgba(22,32,44,0.5)',
          accent,
          dark: surface.dark,
        },
        width: size.w,
        height: size.h,
        scale,
        accent,
        cityId: nearestCity?.id,
      });
      ctx.globalAlpha = 1;
    } else {
      // همان سه ظاهرِ بوم ارائه: خام / هم‌رنگ تم / دوتُنی تیره
      const look: MapLook =
        surface.dark && sourceNeedsDarkFilter(sourceIndex) ? mapLook() : 'raw';

      // بلوک‌های شهری زیر کاشی‌ها؛ اگر کاشی نرسد، نقشه خالی به نظر نمی‌رسد
      const gap = 96;
      ctx.fillStyle = 'rgba(255,255,255,0.028)';
      const offX = ((center.x * scale) % gap + gap) % gap;
      const offY = ((center.y * scale) % gap + gap) % gap;
      for (let gx = -offX; gx < size.w; gx += gap) {
        for (let gy = -offY; gy < size.h; gy += gap) {
          ctx.fillRect(gx + 5, gy + 5, gap - 10, gap - 10);
        }
      }

      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = ((tx % tiles) + tiles) % tiles;
        for (let ty = y0; ty <= y1; ty += 1) {
          // مختصات جهانی کاشی = tx / tiles (نه tx / scale)؛ با مقیاس به پیکسل تبدیل می‌شود
          const sx = (tx / tiles - center.x) * scale + size.w / 2;
          const sy = (ty / tiles - center.y) * scale + size.h / 2;
          /**
           * افتادن به کاشی زوم بالاتر (۲٫۰٫۳): بسته‌ی محلی تا زوم ۱۶ کاشی
           * دارد؛ پیش‌تر در زوم نزدیک خانه‌ها خالی می‌ماند و فقط شبکه (که
           * ممکن است بسته باشد) جواب می‌داد. حالا کاشی والد بزرگ‌شده کشیده
           * می‌شود تا نقشه‌ی واقعی دیده شود.
           */
          for (let step = 0; step <= 3; step += 1) {
            const level = tileZoom - step;
            if (level < 2) break;
            const factor = Math.pow(2, step);
            const parentX = Math.floor(tx / factor);
            const parentY = Math.floor(ty / factor);
            const image = tileCache.getFrom(
              sourceIndex,
              level,
              Math.floor(wrapped / factor),
              parentY,
              'plain',
            );
            if (!image) continue;
            /**
             * جای کاشیِ والد (۲٫۰٫۱۰). ایراد کاربر: از زوم ۱۷٫۵ به بعد کاشی‌ها
             * «درهم» می‌شدند. علت: والد با اندازه‌ی بزرگ‌شده ولی در گوشه‌ی
             * کاشیِ فرزند کشیده می‌شد، پس برای هر خانه یک نسخه با جابه‌جاییِ
             * اشتباه روی هم می‌افتاد. حالا والد در گوشه‌ی خودش می‌نشیند
             * (`parentX / pTiles`) و اندازه‌اش هم همان بزرگ‌نمایی است.
             */
            const pTiles = tiles / factor;
            const psx = (parentX / pTiles - center.x) * scale + size.w / 2;
            const psy = (parentY / pTiles - center.y) * scale + size.h / 2;
            drawMapTile(ctx, image, psx, psy, tilePx * factor + 0.8, look);
            break;
          }
        }
      }

      ctx.globalAlpha = 1;
      /**
       * نام محله/خیابان در نمای شهر (۲٫۰٫۳): کاشیِ OSM در زوم شهر نام معبر
       * ندارد؛ همان لایهٔ بومِ ارائه در پنجره هم می‌آید تا انتخاب نقطه کور نباشد.
       */
      drawCityNameChips(ctx, {
        camera: { x: center.x, y: center.y, z: zoom },
        pal: {
          ink: surface.dark ? palette.ink : '#16202c',
          inkDim: surface.dark ? palette.inkDim : 'rgba(22,32,44,0.7)',
          inkFaint: surface.dark ? palette.inkFaint : 'rgba(22,32,44,0.5)',
          accent,
          dark: surface.dark,
        },
        width: size.w,
        height: size.h,
        scale,
        accent,
        cityId: nearestCity?.id,
        lightBase: look === 'raw',
      });
      /**
       * لایه‌ی نامِ جدای نقشه — فقط برای منبعی که لایه‌ی برچسب دارد (esri).
       * روی OSM و بسته‌ی محلی، نام‌ها خودشان داخل کاشی‌اند و نامِ ساختگی
       * نمی‌نویسیم (۲٫۰٫۳).
       */
      if (activeSourceHasOverlay(surface.dark)) {
        for (let tx = x0; tx <= x1; tx += 1) {
          const wrapped = ((tx % tiles) + tiles) % tiles;
          for (let ty = y0; ty <= y1; ty += 1) {
            const label = tileCache.getLabels(tileZoom, wrapped, ty, surface.dark, 'plain');
            if (!label) continue;
            const lx = (tx / tiles - center.x) * scale + size.w / 2;
            const ly = (ty / tiles - center.y) * scale + size.h / 2;
            drawMapTile(ctx, label, lx, ly, tilePx + 0.8, look);
          }
        }
      }
    }

    // در حالت «دو شهر» همه‌ی شهرها به‌عنوان مقصد ممکن دیده می‌شوند
    if (cityMode) {
      ctx.font = '500 12px Vazirmatn, system-ui, sans-serif';
      ctx.textAlign = 'center';
      CITIES.forEach((city) => {
        const world = project(city.lon, city.lat);
        const x = (world.x - center.x) * scale + size.w / 2;
        const y = (world.y - center.y) * scale + size.h / 2;
        if (x < -60 || y < -30 || x > size.w + 60 || y > size.h + 30) return;
        const chosen = points.some((point) => point.cityId === city.id);
        ctx.beginPath();
        ctx.arc(x, y, chosen ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = chosen ? accent : 'rgba(233,242,251,0.55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(4,7,12,0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.shadowColor = 'rgba(3,6,11,0.9)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = chosen ? '#ffffff' : 'rgba(233,242,251,0.78)';
        ctx.fillText(city.name, x, y - 10);
        ctx.shadowBlur = 0;
      });
      ctx.textAlign = 'right';
    }

    // مرز استان‌ها در زوم‌های پایین؛ مرجع جغرافیایی آفلاین
    if (zoom <= 11) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(56,232,200,0.28)';
      ctx.fillStyle = 'rgba(56,232,200,0.05)';
      provinceBorders().forEach((ring) => {
        ctx.beginPath();
        ring.forEach(([wx, wy], index) => {
          const x = (wx - center.x) * scale + size.w / 2;
          const y = (wy - center.y) * scale + size.h / 2;
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    }

    // شبکه‌ی خیابانی شماتیک (وقتی هیچ کاشی‌ای بارگذاری نشده)
    const stats = tileCache.stats('plain');
    if (!vectorBase && !stats.loaded) {
      // شهرهای اطراف به‌عنوان مرجع مکانی
      ctx.font = '500 11px Vazirmatn, system-ui, sans-serif';
      ctx.textAlign = 'center';
      CITIES.forEach((city) => {
        const world = project(city.lon, city.lat);
        const x = (world.x - center.x) * scale + size.w / 2;
        const y = (world.y - center.y) * scale + size.h / 2;
        if (x < -60 || y < -30 || x > size.w + 60 || y > size.h + 30) return;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,232,200,0.75)';
        ctx.fill();
        ctx.shadowColor = 'rgba(3,6,11,0.9)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = 'rgba(233,242,251,0.75)';
        ctx.fillText(city.name, x, y - 8);
        ctx.shadowBlur = 0;
      });
      ctx.textAlign = 'right';
      ctx.lineCap = 'round';
      const spacing = 116;
      for (let x = ((center.x * scale) % spacing + spacing) % spacing; x < size.w; x += spacing) {
        ctx.strokeStyle = 'rgba(233,242,251,0.16)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x, size.h + 10);
        ctx.stroke();
      }
      for (let y = ((center.y * scale) % spacing + spacing) % spacing; y < size.h; y += spacing) {
        ctx.strokeStyle = 'rgba(233,242,251,0.13)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-10, y);
        ctx.lineTo(size.w + 10, y);
        ctx.stroke();
      }
    }
    if (!vectorBase && (stats.loaded !== status.loaded || stats.failed !== status.failed)) {
      setStatus(stats);
    }
    // اگر چند کاشی پشت‌سرهم خطا داد، یک‌بار خودکار دسترسی را می‌سنجیم
    if (!vectorBase && !stats.loaded && stats.failed >= 3 && !autoProbed.current) {
      autoProbed.current = true;
      void testTiles();
      window.setTimeout(() => void testTiles(), 0);
    }

    const toScreen = (point: PickedPoint) => {
      const world = project(point.lon, point.lat);
      return {
        x: (world.x - center.x) * scale + size.w / 2,
        y: (world.y - center.y) * scale + size.h / 2,
      };
    };

    /**
     * خطِ راهنما بین مبدأ و مقصد (۲٫۰٫۱۱): کاربر بی‌درنگ می‌بیند مسیر از کدام
     * نقطه به کدام می‌رود؛ پیش‌تر دو نشانگر بی‌ربط به هم دیده می‌شد.
     */
    if (points.length >= 2) {
      // خط راهنما از میان همهٔ نقطه‌ها به ترتیب (۲٫۰٫۱۹)
      ctx.save();
      ctx.setLineDash([9, 7]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,159,67,0.75)';
      ctx.beginPath();
      points.forEach((point, index) => {
        const screenPoint = toScreen(point);
        if (index === 0) ctx.moveTo(screenPoint.x, screenPoint.y);
        else ctx.lineTo(screenPoint.x, screenPoint.y);
      });
      ctx.stroke();
      ctx.restore();
      points.slice(1).forEach((point) => {
        const b = toScreen(point);
        const prevIndex = points.indexOf(point) - 1;
        const a = toScreen(points[Math.max(0, prevIndex)]);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const tip = 16;
        ctx.save();
        ctx.fillStyle = 'rgba(255,159,67,0.9)';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - Math.cos(angle - 0.42) * tip, b.y - Math.sin(angle - 0.42) * tip);
        ctx.lineTo(b.x - Math.cos(angle + 0.42) * tip, b.y - Math.sin(angle + 0.42) * tip);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    points.forEach((point, index) => {
      const screen = toScreen(point);
      // حلقهٔ خط‌چین دورِ اسلاتِ فعال: کلیک بعدی همین نقطه را جابه‌جا می‌کند
      if (index === activeSlot && maxPoints >= 2) {
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = index === 0 ? 'rgba(56,232,200,0.95)' : 'rgba(255,159,67,0.95)';
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, 19, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 26, 0, Math.PI * 2);
      ctx.fillStyle = index === 0 ? 'rgba(56,232,200,0.18)' : 'rgba(255,159,67,0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = index === 0 ? '#38e8c8' : '#ff9f43';
      ctx.fill();
      ctx.strokeStyle = '#04070c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '600 13px Vazirmatn, system-ui, sans-serif';
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      // سایه‌ی تیره تا برچسب روی نقشه‌ی روشن هم خوانا بماند
      ctx.shadowColor = 'rgba(3,6,11,0.9)';
      ctx.shadowBlur = 5;
      ctx.fillStyle = '#e9f2fb';
      // شماره‌ی اسلات در برچسب (۲٫۰٫۱۲) تا معلوم باشد کدام نقطه مبدأ است و
      // کدام مقصد
      ctx.fillText(`${toFa(index + 1)} · ${point.label}`, screen.x - 18, screen.y - 14);
      ctx.shadowBlur = 0;
      ctx.restore();
    });

    ctx.font = '500 11px Vazirmatn, system-ui, sans-serif';
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.shadowColor = 'rgba(3,6,11,0.85)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = 'rgba(233,242,251,0.6)';
    ctx.fillText(
      vectorBase ? 'نقشه‌ی برداری داخلی — بدون اینترنت' : TILE_SOURCES[sourceIndex]?.attribution ?? '',
      size.w - 12,
      size.h - 12,
    );
    ctx.shadowBlur = 0;
    } catch (error) {
      setDrawError(error instanceof Error ? error.message : 'رسم نقشه ناموفق بود.');
    }
  }, [
    center,
    points,
    size,
    zoom,
    sourceIndex,
    status.loaded,
    status.failed,
    surface.bg,
    surface.tintAlpha,
    palette.ink,
    palette.inkDim,
    palette.inkFaint,
    basemap,
    cityMode,
    points,
    activeSlot,
    accent,
  ]);

  useEffect(() => {
    if (open) draw();
  }, [open, draw, tick]);

  /** تبدیل مختصات مرورگر به مختصات بوم؛ اختلاف CSS/DPR هم لحاظ می‌شود */
  const toCanvasPoint = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left) * (size.w / rect.width),
        y: (clientY - rect.top) * (size.h / rect.height),
      };
    },
    [size.w, size.h],
  );

  /** مختصات جغرافیایی زیر اشاره‌گر، برای نشانگر هدف و خواندن عددی */
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  // چرخ ماوس: زوم لنگر‌دار روی همان نقطه‌ای که نشانگر است (نه مرکز کادر)
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const sx = (event.clientX - rect.left) * (size.w / rect.width);
      const sy = (event.clientY - rect.top) * (size.h / rect.height);
      const camera = {
        x: viewRef.current.center.x,
        y: viewRef.current.center.y,
        z: viewRef.current.zoom,
      };
      const next = zoomCameraAt(
        camera,
        { sx, sy, width: size.w, height: size.h },
        event.deltaY > 0 ? -0.5 : 0.5,
        tileScaleOfZoom,
        MIN_ZOOM,
        MAX_ZOOM,
      );
      if (next === camera) return;
      setView({ center: { x: next.x, y: next.y }, zoom: next.z });
      setCursor({ x: sx, y: sy });
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [open, setView, size.w, size.h]);

  /**
   * ژست نقشه (از ۱٫۹۹٫۱۵): یک انگشت = جابه‌جایی، دو انگشت = زوم لنگر‌دار روی
   * وسطِ همان دو انگشت + جابه‌جایی با حرکت وسطِ آن‌ها. پیش‌تر پینچ وجود نداشت
   * و انگشت دوم یک کشیدنِ تازه راه می‌انداخت.
   */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{
    mode: 'pan' | 'pinch';
    cam: { x: number; y: number; z: number };
    start: { x: number; y: number };
    lastMid: { x: number; y: number };
    lastDist: number;
    moved: boolean;
  } | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = toCanvasPoint(event.clientX, event.clientY);
    pointers.current.set(event.pointerId, point);
    (event.target as HTMLCanvasElement).setPointerCapture?.(event.pointerId);
    setCursor(point);
    const camera = {
      x: viewRef.current.center.x,
      y: viewRef.current.center.y,
      z: viewRef.current.zoom,
    };
    if (pointers.current.size === 1) {
      gestureRef.current = {
        mode: 'pan',
        cam: camera,
        start: point,
        lastMid: point,
        lastDist: 0,
        moved: false,
      };
      return;
    }
    const [a, b] = [...pointers.current.values()];
    const { distance, mid } = pinchMetrics(a, b);
    gestureRef.current = {
      mode: 'pinch',
      cam: camera,
      start: mid,
      lastMid: mid,
      lastDist: distance,
      moved: true,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = toCanvasPoint(event.clientX, event.clientY);
    const active = pointers.current.has(event.pointerId);
    if (active) pointers.current.set(event.pointerId, point);
    const gesture = gestureRef.current;
    const current = viewRef.current;
    const camera = { x: current.center.x, y: current.center.y, z: current.zoom };

    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const { distance, mid } = pinchMetrics(a, b);
      if (!gesture || gesture.mode !== 'pinch') {
        gestureRef.current = {
          mode: 'pinch',
          cam: camera,
          start: mid,
          lastMid: mid,
          lastDist: distance,
          moved: true,
        };
        return;
      }
      gesture.moved = true;
      let next = camera;
      const dz = pinchZoomDelta(gesture.lastDist, distance);
      if (dz) {
        next = zoomCameraAt(
          next,
          { sx: mid.x, sy: mid.y, width: size.w, height: size.h },
          dz,
          tileScaleOfZoom,
          MIN_ZOOM,
          MAX_ZOOM,
        );
      }
      const dx = mid.x - gesture.lastMid.x;
      const dy = mid.y - gesture.lastMid.y;
      if (dx || dy) next = panCamera(next, dx, dy, tileScaleOfZoom);
      gesture.lastDist = distance;
      gesture.lastMid = mid;
      setView({ center: { x: next.x, y: next.y }, zoom: next.z });
      setCursor(mid);
      return;
    }

    if (!active) {
      setCursor(point);
      return;
    }
    if (!gesture) return;
    const dx = point.x - gesture.start.x;
    const dy = point.y - gesture.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) gesture.moved = true;
    // از دوربینِ آغاز ژست حساب می‌شود تا خطای گرد‌شدن جمع نشود
    const next = panCamera(gesture.cam, dx, dy, tileScaleOfZoom);
    setView({ center: { x: next.x, y: next.y }, zoom: next.z });
    setCursor(point);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = toCanvasPoint(event.clientX, event.clientY);
    pointers.current.delete(event.pointerId);
    const gesture = gestureRef.current;
    const wasGesture = Boolean(gesture && (gesture.mode === 'pinch' || gesture.moved));
    if (pointers.current.size === 0) {
      gestureRef.current = null;
    } else if (pointers.current.size === 1) {
      // انگشت باقی‌مانده ادامه می‌دهد؛ ژست تازه از همین نقطه
      const [rest] = [...pointers.current.values()];
      const current = viewRef.current;
      gestureRef.current = {
        mode: 'pan',
        cam: { x: current.center.x, y: current.center.y, z: current.zoom },
        start: rest,
        lastMid: rest,
        lastDist: 0,
        moved: wasGesture,
      };
    }
    // پایان پینچ/کشیدن، کلیک حساب نمی‌شود
    if (wasGesture) return;
    // در نمای نزدیک، حالت از «دو شهر» به «دو نقطه» می‌رود تا نتیجه هم مسیر
    // درون‌شهری ثبت شود (۲٫۰٫۱۱)
    if (cityMode && viewRef.current.zoom > 11) setMode('points');
    const current = viewRef.current;
    const camera = { x: current.center.x, y: current.center.y, z: current.zoom };
    const scale = tileScaleOfZoom(camera.z);
    const world = worldAt(camera, point.x, point.y, size.w, size.h, scale);
    const geo = unproject(world.x, world.y);
    // در حالت «دو شهر» کلیک به نزدیک‌ترین شهر می‌چسبد
    let city: (typeof CITIES)[number] | null = null;
    /**
     * چسبیدن به شهر فقط در نمای شهر (زوم ≤ ۱۱) معنا دارد (۲٫۰٫۱۱)؛ در زوم
     * خیابان، کاربر دقیقاً همان نقطه را می‌خواهد، نه مرکزِ شهر.
     */
    if (cityMode && camera.z <= 11) {
      let bestDistance = Infinity;
      // حلقه‌ی ساده (نه forEach): تحلیل جریانِ تایپ مقدار را دنبال می‌کند
      for (const item of CITIES) {
        const cityPoint = project(item.lon, item.lat);
        const distance = Math.hypot(cityPoint.x - world.x, cityPoint.y - world.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          city = item;
        }
      }
    }
    const slot = resolveClickSlot(points.length, activeSlot, maxPoints, slotPinned.current);
    const label = city?.name ?? labels[slot] ?? `نقطه ${slot + 1}`;
    const entry: PickedPoint = {
      lat: city?.lat ?? geo.lat,
      lon: city?.lon ?? geo.lon,
      label,
      ...(city ? { cityId: city.id } : {}),
    };
    setPoints((current2) => placeInSlot(current2, slot, entry, maxPoints));
    // پس از پرکردنِ اسلاتِ خالی، خودکار به اسلاتِ خالیِ بعد می‌رویم تا کلیک
    // بعدی مقصد را بگذارد؛ اگر هر دو پر بودند، همان اسلات فعال می‌ماند.
    setActiveSlot(() => nextSlotAfterFill(points.length, slot, maxPoints));
    slotPinned.current = false;
  };

  /**
   * همه‌ی منابع کاشی را با تصویر ساده آزمایش می‌کند (همان روشی که خود نقشه
   * استفاده می‌کند). منبعی که جواب بدهد خودکار انتخاب می‌شود؛ این کار وقتی
   * لازم است که شبکه، بعضی دامنه‌ها را با ۴۰۳ ببندد.
   */
  const testTiles = async () => {
    setProbe('در حال آزمایش همه‌ی منابع نقشه…');
    const sample = TILE_SOURCES[sourceIndex] ?? TILE_SOURCES[0];
    setProbeUrl(sample.url(6, 39, 25));
    if (typeof window !== 'undefined') window.__lastTileProbe = sample.url(6, 39, 25);
    const results = await probeSources();
    setProbes(results);
    if (typeof window !== 'undefined') window.__tileProbeResults = results;
    setBlockedSources(results.filter((item) => !item.ok).map((item) => item.name));
    // منابع کلیددار (CARTO) حتی وقتی «خطای HTTP» نمی‌دهند نباید خودکار انتخاب
    // شوند؛ بدون کلید، تصویرشان واترمارک «API KEY REQUIRED» است.
    const working = results.filter((item) => item.ok && !item.requiresKey);
    if (working.length) {
      const best = working[0];
      setSourceIndex(best.index);
      setPreferredSource(best.name);
      setProbeUrl(TILE_SOURCES[best.index]?.url(6, 39, 25) ?? null);
      tileCache.resetFailed();
      setTick((value) => value + 1);
      setProbe(`منبع «${best.label}» جواب داد و انتخاب شد.`);
    } else {
      setProbe(
        'هیچ‌یک از منابع کاشی جواب نداد؛ شبکه یا فیلتر، این دامنه‌ها را بسته است. ' +
          'در همین پنجره «منبع کاشی سفارشی» را با هر آدرسی که برایت باز است پر کن، یا روی ' +
          'شبکه‌ی دیگری «ذخیره‌ی نقشه برای آفلاین» را بزن تا نقشه در مرورگر بماند.',
      );
    }
  };

  /** بسته‌بندی کاشی‌ها در یک فایل و بارگذاری دوباره‌ی آن در محیط بدون اینترنت */
  const packInputRef = useRef<HTMLInputElement | null>(null);
  const downloadPack = async () => {
    const blob = await exportTilePack();
    if (!blob) {
      setPackInfo('هیچ کاشی ذخیره‌شده‌ای نیست؛ اول «ذخیره‌ی نقشه» را بزن (یا نقشه را باز کن).');
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'map-pack.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    setPackInfo('بسته‌ی نقشه ساخته شد؛ همان فایل را در محیط بدون اینترنت بارگذاری کن.');
  };

  const loadPack = async (file: File) => {
    try {
      const count = await importTilePack(file);
      setPackInfo(`${toFa(count)} کاشی از بسته اضافه شد.`);
      tileCache.resetFailed();
      setTick((value) => value + 1);
    } catch (error) {
      setPackInfo(error instanceof Error ? error.message : 'فایل بسته معتبر نیست.');
    }
  };

  const addManualPoint = () => {
    const parsed = parseCoordinates(manual);
    if (!parsed) {
      setManual('');
      return;
    }
    const { lat, lon } = parsed;
    const slot = resolveClickSlot(points.length, activeSlot, maxPoints, slotPinned.current);
    const entry: PickedPoint = { lat, lon, label: labels[slot] ?? `نقطه ${slot + 1}` };
    setPoints((current) => placeInSlot(current, slot, entry, maxPoints));
    setActiveSlot(() => nextSlotAfterFill(points.length, slot, maxPoints));
    const world = project(lon, lat);
    setView({ center: { x: world.x, y: world.y } });
    setManual('');
    setTick((value) => value + 1);
  };

  /**
   * جابه‌جایی بین حالت‌های همین پنجره: «دو شهر» برای مسیر بین‌شهری و «دو نقطه»
   * برای مسیر درون‌شهری؛ هر دو با یک نقشه و همین کنترل‌ها.
   */
  const switchMode = (next: PickerMode) => {
    setMode(next);
    onModeChange?.(next);
    setPoints([]);
    setActiveSlot(0);
    slotPinned.current = false;
    if (next === 'cities') {
      setLabels(['شهر مبدأ', 'شهر مقصد']);
      const center2500 = project(54, 32.4);
      setView({ center: { x: center2500.x, y: center2500.y }, zoom: 5 });
    } else {
      setLabels(initialLabels.length ? initialLabels : ['مبدأ', 'مقصد']);
      // در حالت «دو نقطه» نمای خیابانِ نزدیک‌ترین شهر، وگرنه کاربر در نمای
      // شهر باید کلیک کند و نقطه‌ی دقیق نمی‌گیرد (۲٫۰٫۱۱)
      const city = CITY_MAP[cityId];
      if (city && viewRef.current.zoom < 13) {
        const point = project(city.lon, city.lat);
        setView({ center: { x: point.x, y: point.y }, zoom: 14 });
      }
    }
    setTick((value) => value + 1);
  };

  const jumpToCity = (id: string) => {
    setCityId(id);
    const city = CITY_MAP[id];
    if (!city) return;
    const point = project(city.lon, city.lat);
    setView({ center: { x: point.x, y: point.y }, zoom: maxPoints === 2 ? 14 : 13 });
  };

  if (!open) return null;

  const modal = (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal picker-modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            <p>{hint}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body picker-body">
          <div className="picker-toolbar">
            {/* نسخه‌ی پنجره: برای تشخیص این‌که کد تازه بارگذاری شده یا نه */}
            <span className="picker-version" title="نسخه‌ی برنامه">
              v{toFa(APP_VERSION)}
            </span>
            <div className="picker-city">
              <TargetIcon size={15} />
              <CityPicker value={cityId} onChange={jumpToCity} placeholder="پرش به شهر" />
            </div>
            <div className="picker-zoom">
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  setView({ zoom: Math.max(MIN_ZOOM, viewRef.current.zoom - 1) })
                }
                aria-label="کوچک‌نمایی"
              >
                <MinusIcon size={16} />
              </button>
              <span className="picker-zoom-value">z{toFa(zoom)}</span>
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  setView({ zoom: Math.min(MAX_ZOOM, viewRef.current.zoom + 1) })
                }
                aria-label="بزرگ‌نمایی"
              >
                <PlusIcon size={16} />
              </button>
            </div>
            {maxPoints === 2 && allowCityMode ? (
              <>
                <button
                  type="button"
                  className={`chip-btn${cityMode ? ' is-active' : ''}`}
                  onClick={() => switchMode('cities')}
                  title="مسیر بین دو شهر؛ کلیک روی نقشه به نزدیک‌ترین شهر می‌چسبد"
                >
                  حالت: دو شهر
                </button>
                <button
                  type="button"
                  className={`chip-btn${cityMode ? '' : ' is-active'}`}
                  onClick={() => switchMode('points')}
                  title="مسیر درون‌شهری؛ دو نقطه‌ی آزاد روی نقشه"
                >
                  حالت: دو نقطه
                </button>
              </>
            ) : (
              <span className="chip-btn is-active" title="انتخاب محل دقیق در محله">
                حالت: زوم محله
              </span>
            )}
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                setPoints([]);
                setActiveSlot(0);
                slotPinned.current = false;
              }}
              disabled={!points.length}
            >
              پاک‌کردن نقطه‌ها
            </button>
            <button
              type="button"
              className={`chip-btn${basemap !== 'tiles' ? ' is-active' : ''}`}
              onClick={() => onBasemapChange?.('vector')}
              title="بافتِ ساختگی و هم‌رنگ تم؛ نقشه‌ی واقعی نیست و فقط برای آفلاین است"
            >
              زیربنا: شماتیک
            </button>
            <button
              type="button"
              className={`chip-btn${basemap === 'tiles' ? ' is-active' : ''}`}
              onClick={() => onBasemapChange?.('tiles')}
              title="نقشه‌ی واقعی OpenStreetMap (از بسته‌ی محلی یا شبکه)"
            >
              زیربنا: نقشه‌ی واقعی
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                // منبع انتخاب‌شده در همین‌جا برای پخش هم ذخیره می‌شود تا نقشه‌ی
                // ارائه و نقشه‌ی انتخاب نقطه همیشه یکی باشند
                // فقط منابعِ بی‌کلید (۲٫۰٫۱۱): پیش‌تر چرخه به CARTO هم می‌رسید
                // و کاربر واترمارک «API KEY REQUIRED» می‌دید و باید دستی
                // منبع را عوض می‌کرد.
                const next = nextUsableSourceIndex(sourceIndex, 1);
                setSourceIndex(next);
                setPreferredSource(TILE_SOURCES[next]?.name ?? null);
                tileCache.resetFailed();
                setTick((value) => value + 1);
              }}
              title="منبع نقشه برای پخش هم همین می‌شود؛ منابعی که بدون کلید واترمارک می‌گذارند در این چرخه نمی‌آیند"
            >
              منبع نقشه: {TILE_SOURCES[sourceIndex]?.label ?? '—'}
            </button>
            {basemap === 'tiles' && TILE_SOURCES[sourceIndex]?.requiresKey ? (
              <span className="picker-key-warn">
                این منبع از ۲۰۲۶ بدون کلید، واترمارک «API KEY REQUIRED» می‌گذارد؛ منبع
                بی‌کلید را انتخاب کنید.
              </span>
            ) : null}
            {/* همیشه دیده می‌شود: وضعیت کاشی‌ها، آزمایش دسترسی و تلاش دوباره */}
            <span
              className="picker-diag-count"
              style={basemap === 'tiles' ? { display: 'none' } : undefined}
            >
              نقشه‌ی برداری داخلی — بدون اینترنت و هم‌رنگ برنامه؛ نام معابر شماتیک است.
              برای انتخاب دقیق روی خیابان واقعی، «زیربنا: کاشی» را بزنید.
            </span>
            <div
              className="picker-diag"
              style={basemap === 'tiles' ? undefined : { display: 'none' }}
            >
              <span className="picker-diag-count">
                {status.loaded > 0
                  ? `${toFa(status.loaded)} کاشی بارگذاری شد`
                  : status.pending > 0
                    ? 'در حال دریافت کاشی…'
                    : 'کاشی نرسید'}
              </span>
              <span className="picker-look-label">ظاهر نقشه:</span>
              {([
                ['raw', 'خام (رنگ خود سرویس)'],
                ['filter', 'هم‌رنگ تم'],
                ['duotone', 'دوتُنی تیره'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`chip-btn${mapLook() === value ? ' is-active' : ''}`}
                  onClick={() => {
                    setMapLook(value);
                    setTick((tick) => tick + 1);
                  }}
                  title={
                    value === 'raw'
                      ? 'نقشه با همان رنگ سرویس، بدون هیچ بازرنگ'
                      : value === 'filter'
                        ? 'تیره‌سازی با فیلتر آماده (ممکن است روی آب/پارک ته‌رنگ بدهد)'
                        : 'بازرنگ پیکسلی: زمینه‌ی تیره، معابر و نام‌ها روشن، شبیه نقشه‌ی کریدور'
                  }
                >
                  {label}
                </button>
              ))}
              <button type="button" className="chip-btn" onClick={testTiles}>
                آزمایش دسترسی
              </button>
              {onSaveOffline ? (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={onSaveOffline}
                  title="کاشی‌های نقشه را برای همیشه در مرورگر ذخیره می‌کند"
                >
                  ذخیره‌ی نقشه برای آفلاین
                </button>
              ) : null}
              <button
                type="button"
                className="chip-btn"
                onClick={() => void downloadPack()}
                title="کاشی‌های ذخیره‌شده را در یک فایل می‌ریزد تا در محیط بدون اینترنت بارگذاری شود"
              >
                دانلود بسته‌ی نقشه
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => packInputRef.current?.click()}
                title="فایل بسته‌ی نقشه را از مرورگرِ دارای اینترنت بیاور"
              >
                بارگذاری بسته‌ی نقشه
              </button>
              <input
                ref={packInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void loadPack(file);
                }}
              />
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  tileCache.resetFailed();
                  setStatus({ loaded: 0, failed: 0, pending: 0 });
                  setTick((value) => value + 1);
                }}
              >
                تلاش دوباره
              </button>
              <button
                type="button"
                className="chip-btn"
                title="کاشی‌های ذخیره‌شده در مرورگر را پاک می‌کند؛ اگر بسته‌ی قبلی خراب یا ۴۰۳ بود، نقشه از شبکه تازه می‌آید"
                onClick={() => {
                  void (async () => {
                    await clearStoredTiles();
                    tileCache.resetFailed();
                    setStatus({ loaded: 0, failed: 0, pending: 0 });
                    setTick((value) => value + 1);
                  })();
                }}
              >
                پاک‌کردن کاشی‌های ذخیره‌شده
              </button>
            </div>
          </div>

          {maxPoints >= 2 ? (
            /**
             * دو اسلاتِ مستقل (۲٫۰٫۱۱): مبدأ و مقصد. کلیک روی هر کارت آن را
             * «فعال» می‌کند و کلیک بعدی روی نقشه همان نقطه را می‌نشاند؛ یعنی
             * مقصد هم بدون پاک‌کردنِ مبدأ قابل انتخاب و اصلاح است.
             */
            <div className="picker-slots">
              {Array.from({ length: maxPoints }).map((_, index) => {
                const point = points[index];
                return (
                  <div
                    key={index}
                    className={`picker-slot ${index === 0 ? 'is-start' : 'is-end'}${
                      activeSlot === index ? ' is-active' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="picker-slot-main"
                      onClick={() => {
                        setActiveSlot(index);
                        slotPinned.current = true;
                        if (point) {
                          const world = project(point.lon, point.lat);
                          setView({ center: { x: world.x, y: world.y } });
                        }
                        setTick((value) => value + 1);
                      }}
                      title={point ? 'کلیک: این نقطه فعال شود و نقشه رویش بیاید' : 'کلیک: این نقطه را روی نقشه بگذارم'}
                    >
                      <span className="picker-slot-num">{toFa(index + 1)}</span>
                      <span className="picker-slot-text">
                        <b>
                          {labels[index] ||
                            (index === 0 ? 'مبدأ' : `نقطهٔ ${toFa(index + 1)}`)}
                        </b>
                        <i>
                          {point
                            ? point.label || `${point.lat.toFixed(5)}، ${point.lon.toFixed(5)}`
                            : 'روی نقشه کلیک کنید'}
                        </i>
                      </span>
                    </button>
                    {point ? (
                      <button
                        type="button"
                        className="picker-slot-clear"
                        onClick={() => {
                          setPoints((current) => current.filter((_, item) => item !== index));
                          setActiveSlot(() => slotAfterClear(points.length, maxPoints));
                          setTick((value) => value + 1);
                        }}
                        aria-label="پاک‌کردن این نقطه"
                        title="پاک‌کردن این نقطه"
                      >
                        ×
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="picker-canvas-wrap" ref={wrapRef}>
            <canvas
              ref={canvasRef}
              className="picker-canvas"
              style={{ width: size.w, height: size.h, touchAction: 'none' }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={(event) => {
                pointers.current.delete(event.pointerId);
                gestureRef.current = null;
              }}
              onPointerLeave={() => {
                if (!pointers.current.size) setCursor(null);
              }}
            />
            {cursor ? (
              <div
                className="picker-crosshair"
                style={{ left: cursor.x, top: cursor.y }}
                aria-hidden="true"
              >
                <span className="picker-crosshair-dot" />
                <span className="picker-crosshair-coord">
                  {unproject(
                    viewRef.current.center.x +
                      (cursor.x - size.w / 2) / tileScaleOfZoom(viewRef.current.zoom),
                    viewRef.current.center.y +
                      (cursor.y - size.h / 2) / tileScaleOfZoom(viewRef.current.zoom),
                  ).lat.toFixed(5)}
                  {'، '}
                  {unproject(
                    viewRef.current.center.x +
                      (cursor.x - size.w / 2) / tileScaleOfZoom(viewRef.current.zoom),
                    viewRef.current.center.y +
                      (cursor.y - size.h / 2) / tileScaleOfZoom(viewRef.current.zoom),
                  ).lon.toFixed(5)}
                </span>
              </div>
            ) : null}
            <div className="picker-badge">
              {maxPoints === 1
                ? points.length
                  ? 'مکان ثبت شد · کلیک روی نقشه آن را جابه‌جا می‌کند'
                  : `کلیک کنید: ${labels[0] || 'مکان'}`
                : points.length === 0
                  ? `کلیک ۱ از ${toFa(maxPoints)}: ${labels[0] || 'مبدأ'}`
                  : points.length < maxPoints
                    ? `کلیک ${toFa(points.length + 1)} از ${toFa(maxPoints)}: ${
                        labels[points.length] || `نقطهٔ ${toFa(points.length + 1)}`
                      } — ${toFa(points.length)} نقطه ثبت شد`
                    : tooClose
                      ? 'دو نقطه تقریباً یکی هستند؛ نقطه‌ی دوم را جای دیگری بگذارید'
                      : `${toFa(points.length)} نقطه ثبت شد${pointsDistance ? ` · ${toFa(Math.round(pointsDistance))} متر` : ''}`}
              {status.loaded === 0 ? (
                <span className="picker-badge-sub">
                  {nearestCity
                    ? `نزدیک ${nearestCity.name} · ${unproject(center.x, center.y).lat.toFixed(4)}، ${unproject(center.x, center.y).lon.toFixed(4)}`
                    : ''}
                </span>
              ) : null}
            </div>
            {status.loaded === 0 ? (
              <div className="picker-status">
                {status.failed > 0 ? (
                  <>
                    <WarningIcon size={14} />
                    <span>
                      کاشی‌های نقشه بارگذاری نشد؛ اینترنت را بررسی کنید یا منبع نقشه را عوض کنید.
                    </span>
                  </>
                ) : (
                  <>
                    <span className="spinner" />
                    <span>در حال بارگذاری نقشه…</span>
                  </>
                )}
              </div>
            ) : null}
            {packInfo ? (
              <div className="picker-status">
                <span>{packInfo}</span>
                <button type="button" className="link-btn" onClick={() => setPackInfo(null)}>
                  بستن
                </button>
              </div>
            ) : null}
            {probe ? (
              <div className="picker-status is-probe is-column">
                <div className="picker-probe-line">
                  <span>{probe}</span>
                  {probeUrl ? (
                    <a className="link-btn" href={probeUrl} target="_blank" rel="noreferrer">
                      باز کردن کاشی در تب جدید
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setProbe(null);
                      setProbes([]);
                    }}
                  >
                    بستن
                  </button>
                </div>
                {probes.length ? (
                  <>
                    {/**
                     * منابعِ کلیددار از این فهرست بیرون می‌مانند (۲٫۰٫۱۱):
                     * کاربر نمی‌خواهد وسط انتخاب نقطه، پیام «کلید می‌خواهد»
                     * ببیند؛ این منابع خودکار هم انتخاب نمی‌شوند.
                     */}
                    <ul className="picker-probe-list">
                      {probes
                        .filter((item) => !item.requiresKey)
                        .map((item) => (
                          <li key={item.name} className={item.ok ? 'is-ok' : 'is-fail'}>
                            <span>{item.label}</span>
                            <b>{item.ok ? 'رسید ✓' : 'نرسید ✕'}</b>
                            {item.ok ? <i>{toFa(item.ms)} م‌ث</i> : null}
                          </li>
                        ))}
                    </ul>
                    {probes.some((item) => item.requiresKey) ? (
                      <span className="picker-adv-note">
                        {toFa(probes.filter((item) => item.requiresKey).length)} منبعِ کلیددار
                        (CARTO) در این فهرست نیامده است؛ بدون کلید، واترمارک می‌گذارد.
                      </span>
                    ) : null}
                  </>
                ) : null}
              </div>
            ) : null}
            {drawError ? (
              <div className="picker-status is-error">
                <WarningIcon size={14} />
                <span>خطا در رسم نقشه: {drawError}</span>
              </div>
            ) : null}
          </div>

          <details className="picker-advanced">
            <summary>منبع کاشی سفارشی (اگر هیچ‌کدام از منابع بالا باز نشد)</summary>
            <p>
              آدرس یک سرور کاشی را با جای‌نگهدارهای <code dir="ltr">{'{z}'}</code>،{' '}
              <code dir="ltr">{'{x}'}</code> و <code dir="ltr">{'{y}'}</code> وارد کنید؛ مثلاً{' '}
              <code dir="ltr">https://tile.example.com/{'{z}'}/{'{x}'}/{'{y}'}.png</code>. یک
              سرور محلی یا آینه‌ی داخلی هم قابل استفاده است.
            </p>
            <div className="picker-manual-row">
              <input
                className="input"
                dir="ltr"
                placeholder="https://tile.example.com/{z}/{x}/{y}.png"
                value={template}
                onChange={(event) => setTemplate(event.target.value)}
              />
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  setCustomTileTemplate(template);
                  tileCache.resetFailed();
                  setSourceIndex(0);
                  setTick((value) => value + 1);
                  setProbe('منبع سفارشی ذخیره شد؛ نقشه از نو بارگذاری می‌شود.');
                }}
              >
                ذخیره و بارگذاری
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setCustomTileTemplate(null);
                  setTemplate('');
                  tileCache.resetFailed();
                  setSourceIndex(0);
                  setTick((value) => value + 1);
                }}
              >
                حذف
              </button>
            </div>
            <div className="picker-adv-block">
              <p>
                <strong>سرور مسیریابی (OSRM)</strong> — اگر مسیر خیابانی به‌جای خیابان‌ها خط
                راست رسم می‌شود، یعنی سرویس مسیریابی در دسترس نیست. آدرس یک سرور در دسترس را
                با قالب زیر وارد کنید: <code dir="ltr">https://host/route/v1/driving</code>
              </p>
              <div className="picker-manual-row">
                <input
                  className="input"
                  dir="ltr"
                  placeholder="https://host/route/v1/driving"
                  value={routeUrl}
                  onChange={(event) => setRouteUrl(event.target.value)}
                />
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setCustomRoutingBase(routeUrl);
                    routing.clearFailures();
                    window.dispatchEvent(new Event('present-studio:routing'));
                    setRouteNote(
                      getCustomRoutingBase()
                        ? 'ذخیره شد؛ مسیرها دوباره از همین سرور گرفته می‌شوند.'
                        : 'آدرس معتبر نیست؛ باید با https:// شروع شود و «/route/v1/» داشته باشد.',
                    );
                  }}
                >
                  ذخیره
                </button>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setCustomRoutingBase(null);
                    setRouteUrl('');
                    routing.clearFailures();
                    window.dispatchEvent(new Event('present-studio:routing'));
                    setRouteNote('سرور سفارشی حذف شد؛ سرورهای عمومی استفاده می‌شوند.');
                  }}
                >
                  حذف
                </button>
              </div>
              {routeNote ? <span className="picker-adv-note">{routeNote}</span> : null}
            </div>
          </details>

          <div className="picker-labels">
            {Array.from({ length: maxPoints }).map((_, index) => (
              <label className="mini-field" key={index}>
                <span>{index === 0 ? 'برچسب اول' : 'برچسب دوم'}</span>
                <input
                  className="input"
                  value={labels[index] ?? ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    setLabels((current) => {
                      const next = [...current];
                      next[index] = value;
                      return next;
                    });
                    setPoints((current) =>
                      current.map((point, pointIndex) =>
                        pointIndex === index ? { ...point, label: value } : point,
                      ),
                    );
                  }}
                />
              </label>
            ))}
            <label className="mini-field picker-manual">
              <span>یا مختصات را وارد کنید (عرض، طول)</span>
              <div className="picker-manual-row">
                <input
                  className="input"
                  dir="ltr"
                  placeholder="29.61160, 52.53110"
                  value={manual}
                  onChange={(event) => setManual(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addManualPoint();
                    }
                  }}
                />
                <button
                  type="button"
                  className="chip-btn"
                  onClick={addManualPoint}
                  disabled={!manual.trim()}
                >
                  افزودن نقطه
                </button>
              </div>
            </label>
            <div className="picker-coords">
              {points.map((point, index) => (
                <span key={index} dir="ltr">
                  {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="soft-btn" onClick={onClose}>
            انصراف
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={points.length < minPoints || tooClose}
            onClick={() =>
              onApply(
                points.map((point, index) => ({
                  ...point,
                  label: (labels[index] ?? point.label).trim(),
                })),
                cityMode ? 'cities' : 'points',
              )
            }
          >
            {tooClose
              ? 'دو نقطه خیلی نزدیک‌اند'
              : maxPoints === 1
                ? 'ثبت مکان'
                : points.length < 2
                  ? 'ثبت همین یک نقطه'
                  : cityMode
                    ? 'ثبت دو شهر'
                    : 'ثبت نقطه‌ها'}
          </button>
        </footer>
      </div>
    </div>
  );

  // مودال در body رندر می‌شود تا در هیچ چیدمانی پنهان یا بریده نشود
  if (typeof document === 'undefined') return modal;
  return createPortal(modal, document.body);
}
