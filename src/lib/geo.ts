import type { City, MapScene, Scene } from '../types';

export interface Pt {
  x: number;
  y: number;
}

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface Camera {
  x: number;
  y: number;
  z: number;
}

export interface Route {
  pts: Pt[];
  cum: number[];
  length: number;
  km: number;
  bbox: BBox;
  start: Pt;
  end: Pt;
}

const D2R = Math.PI / 180;

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function smoothstep(t: number): number {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

/**
 * پروفایلِ سرعتِ ذوزنقه‌ای (۲٫۰٫۸–۲٫۰٫۹).
 *
 * برای زوم استفاده می‌شود: ۳۰٪ اول شتابِ نرم، ۴۰٪ میانی با سرعت ثابت، ۳۰٪ آخر
 * ترمز. نتیجه: زوم «یکنواخت» دیده می‌شود، نه آرام-بعد-پرش.
 */
export function uniformRamp(t: number, ramp = 0.3): number {
  const f = clamp(t);
  const r = clamp(ramp, 0.01, 0.49);
  const flat = 1 - r;
  if (f <= 0) return 0;
  if (f >= 1) return 1;
  if (f <= r) return (f * f) / (2 * r * flat);
  if (f >= 1 - r) return 1 - ((1 - f) * (1 - f)) / (2 * r * flat);
  return (r / 2 + (f - r)) / flat;
}

export function easeInOutSine(t: number): number {
  const x = clamp(t);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

/** تصویر مرکاتور: خروجی در بازه‌ی ۰..۱ */
export function project(lng: number, lat: number): Pt {
  const x = (lng + 180) / 360;
  const s = Math.sin(clamp(lat, -85, 85) * D2R);
  const y = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  return { x, y };
}

export function projectCity(city: City): Pt {
  return project(city.lon, city.lat);
}

export function haversineKm(a: City, b: City): number {
  const R = 6371;
  const dLat = (b.lat - a.lat) * D2R;
  const dLon = (b.lon - a.lon) * D2R;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function bearingDeg(a: City, b: City): number {
  const y = Math.sin((b.lon - a.lon) * D2R) * Math.cos(b.lat * D2R);
  const x =
    Math.cos(a.lat * D2R) * Math.sin(b.lat * D2R) -
    Math.sin(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.cos((b.lon - a.lon) * D2R);
  return (Math.atan2(y, x) / D2R + 360) % 360;
}

/** درون‌یابی دایره‌ی عظیمه بین دو شهر */
export function greatCircle(a: City, b: City, t: number): { lng: number; lat: number } {
  const lat1 = a.lat * D2R;
  const lon1 = a.lon * D2R;
  const lat2 = b.lat * D2R;
  const lon2 = b.lon * D2R;
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2,
      ),
    );
  if (d < 1e-9) return { lng: a.lon, lat: a.lat };
  const f = clamp(t);
  const A = Math.sin((1 - f) * d) / Math.sin(d);
  const B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
  const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
  const z = A * Math.sin(lat1) + B * Math.sin(lat2);
  return {
    lat: Math.atan2(z, Math.sqrt(x * x + y * y)) / D2R,
    lng: Math.atan2(y, x) / D2R,
  };
}

export function bboxOf(points: Pt[]): BBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  return { minX, minY, maxX, maxY };
}

export function expandBBox(box: BBox, ratio: number): BBox {
  const w = (box.maxX - box.minX) * ratio;
  const h = (box.maxY - box.minY) * ratio;
  return {
    minX: box.minX - w,
    minY: box.minY - h,
    maxX: box.maxX + w,
    maxY: box.maxY + h,
  };
}

/**
 * ساخت مسیر با قوس نرم (حالت شماتیک).
 * نقاط با فاصله‌ی یکنواخت بازنمونه‌برداری می‌شوند تا سرعت حرکت نشانگر ثابت بماند.
 */
export function buildRoute(from: City, to: City, arc: number, samples = 180): Route {
  const raw: Pt[] = [];
  const start = projectCity(from);
  const end = projectCity(to);

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const chord = Math.hypot(dx, dy) || 1e-9;
  // بردار عمود بر وتر
  const nx = -dy / chord;
  const ny = dx / chord;
  const bulge = chord * clamp(arc, 0, 0.5);

  for (let i = 0; i < samples; i += 1) {
    const t = i / (samples - 1);
    const geo = greatCircle(from, to, t);
    const p = project(geo.lng, geo.lat);
    const offset = Math.sin(Math.PI * t) * bulge;
    raw.push({ x: p.x + nx * offset, y: p.y + ny * offset });
  }

  return buildRouteFromWorld(raw, haversineKm(from, to), samples);
}

/**
 * ساخت مسیر از یک چندخط واقعی (مثلاً هندسه‌ی OSRM روی جاده‌های واقعی).
 * نقاط با فاصله‌ی یکنواخت بازنمونه‌برداری می‌شوند تا نشانگر با سرعت ثابت حرکت کند.
 */
export function buildRouteFromWorld(raw: Pt[], km: number, samples = 180): Route {
  if (raw.length < 2) {
    throw new Error('مسیر حداقل به دو نقطه نیاز دارد');
  }
  const eased: Pt[] = [];
  // حذف نقاط تکراری که طول پاره‌خط صفر تولید می‌کنند
  for (const point of raw) {
    const prev = eased[eased.length - 1];
    if (!prev || Math.hypot(point.x - prev.x, point.y - prev.y) > 1e-9) eased.push(point);
  }
  if (eased.length < 2) eased.push({ x: eased[0].x + 1e-6, y: eased[0].y });

  // بازنمونه‌برداری با طول یکنواخت
  const cumRaw: number[] = [0];
  for (let i = 1; i < eased.length; i += 1) {
    cumRaw.push(
      cumRaw[i - 1] + Math.hypot(eased[i].x - eased[i - 1].x, eased[i].y - eased[i - 1].y),
    );
  }
  const total = cumRaw[cumRaw.length - 1] || 1e-9;
  const target = Math.max(24, Math.min(samples, 260));
  const pts: Pt[] = [];
  let j = 0;
  for (let i = 0; i < target; i += 1) {
    const dist = (i / (target - 1)) * total;
    while (j < cumRaw.length - 2 && cumRaw[j + 1] < dist) j += 1;
    const segLen = cumRaw[j + 1] - cumRaw[j] || 1e-9;
    const f = clamp((dist - cumRaw[j]) / segLen);
    pts.push({
      x: lerp(eased[j].x, eased[j + 1].x, f),
      y: lerp(eased[j].y, eased[j + 1].y, f),
    });
  }

  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }

  let bbox = expandBBox(bboxOf(pts), 0.06);
  // کف اندازه‌ی قاب: برای مسیرهای کوتاه (خیابانی/محله‌ای) نباید قاب به اندازه‌ی
  // کشور باز شود؛ کف بر اساس طول خود مسیر تعیین می‌شود (حدود ۲ کیلومتر).
  const minSpan = Math.max(total * 0.25, 0.00005);
  if (bbox.maxX - bbox.minX < minSpan) {
    const cx = (bbox.minX + bbox.maxX) / 2;
    bbox = { ...bbox, minX: cx - minSpan / 2, maxX: cx + minSpan / 2 };
  }
  if (bbox.maxY - bbox.minY < minSpan) {
    const cy = (bbox.minY + bbox.maxY) / 2;
    bbox = { ...bbox, minY: cy - minSpan / 2, maxY: cy + minSpan / 2 };
  }

  return {
    pts,
    cum,
    length: cum[cum.length - 1] || 1e-9,
    km: km > 0 ? km : total * 40075 * Math.cos(32 * D2R),
    bbox,
    start: pts[0],
    end: pts[pts.length - 1],
  };
}

/** ساخت مسیر از جفت‌های [طول جغرافیایی، عرض جغرافیایی] */
export function buildRouteFromLngLat(points: Array<[number, number]>, km: number): Route {
  return buildRouteFromWorld(
    points.map(([lng, lat]) => project(lng, lat)),
    km,
    Math.max(48, points.length * 6),
  );
}

export interface RoutePoint {
  point: Pt;
  angle: number;
}

/** نقطه و زاویه‌ی مماس در درصد پیشرفت مسیر */
export function pointAtProgress(route: Route, progress: number): RoutePoint {
  const p = clamp(progress);
  const target = p * route.length;
  let lo = 0;
  let hi = route.cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (route.cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const seg = route.cum[hi] - route.cum[lo] || 1e-9;
  const f = clamp((target - route.cum[lo]) / seg);
  const a = route.pts[lo];
  const b = route.pts[hi];
  const point = { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return { point, angle };
}

/** بخش طی‌شده‌ی مسیر */
export function partialPath(route: Route, progress: number): Pt[] {
  const p = clamp(progress);
  if (p <= 0) return [];
  const target = p * route.length;
  const out: Pt[] = [];
  for (let i = 0; i < route.pts.length; i += 1) {
    if (route.cum[i] > target) break;
    out.push(route.pts[i]);
  }
  const last = pointAtProgress(route, p);
  if (!out.length) out.push(route.start);
  const tail = out[out.length - 1];
  if (Math.hypot(tail.x - last.point.x, tail.y - last.point.y) > 1e-9) out.push(last.point);
  return out;
}

export interface Inset {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function fitCamera(
  box: BBox,
  width: number,
  height: number,
  marginPx = 170,
  maxZoom = 8.2,
  inset?: Inset,
): Camera {
  const w = Math.max(box.maxX - box.minX, 1e-6);
  const h = Math.max(box.maxY - box.minY, 1e-6);
  const left = inset ? inset.left : marginPx;
  const right = inset ? inset.right : marginPx;
  const top = inset ? inset.top : marginPx;
  const bottom = inset ? inset.bottom : marginPx;
  const usableW = Math.max(width - left - right, 120);
  const usableH = Math.max(height - top - bottom, 120);
  const scale = Math.min(usableW / w, usableH / h);
  const z = Math.min(Math.log2(scale / Math.min(width, height)), maxZoom);

  // مرکز قاب را داخل ناحیه‌ی آزاد (نه لزوماً وسط بوم) قرار بده
  const freeCenterX = left + usableW / 2;
  const freeCenterY = top + usableH / 2;
  const centerX = (box.minX + box.maxX) / 2;
  const centerY = (box.minY + box.maxY) / 2;

  return {
    x: centerX - (freeCenterX - width / 2) / scale,
    y: centerY - (freeCenterY - height / 2) / scale,
    z,
  };
}

export function cameraScale(camera: Camera, width: number, height: number): number {
  return Math.pow(2, camera.z) * Math.min(width, height);
}

export function mixCamera(a: Camera, b: Camera, t: number): Camera {
  const f = smoothstep(t);
  return {
    x: lerp(a.x, b.x, f),
    y: lerp(a.y, b.y, f),
    z: lerp(a.z, b.z, f),
  };
}

export interface SceneCamera {
  camera: Camera;
  progress: number;
  focus: Pt;
}

const MOVE_START = 0.22;
const MOVE_END = 0.84;

/**
 * درصد پیشرفت نشانگر روی مسیر در زمان `u` (۰ تا ۱ از صحنه).
 * `speed` بازه‌ی حرکت را کوتاه/بلند می‌کند: ۲ = دو برابر تندتر، ۰٫۵ = آرام‌تر.
 */
export function routeProgressAt(u: number, speed = 1): number {
  const factor = clamp(speed, 0.25, 4);
  const span = clamp((MOVE_END - MOVE_START) / factor, 0.05, 0.98);
  return easeInOutSine(clamp((u - MOVE_START) / span));
}

/**
 * دوربین تحلیلی صحنه‌ی نقشه.
 * چون مقدار از روی زمان محاسبه می‌شود (و نه با انباشت فریم‌به‌فریم)،
 * پرش تصویر در جابه‌جایی نوار زمان یا افت فریم رخ نمی‌دهد.
 */
export function cameraForMapScene(
  scene: MapScene,
  route: Route,
  localTime: number,
  width: number,
  height: number,
  maxZoom = 8.2,
): SceneCamera {
  const u = clamp(scene.duration > 0 ? localTime / scene.duration : 0);
  const progress = routeProgressAt(u, scene.map.speed ?? 1);
  // تنظیم دستی زوم: مستقیم روی سطح زوم جمع می‌شود (مثبت = نزدیک‌تر)
  const bias = scene.map.zoomBias || 0;
  const follow = scene.map.follow ?? 'route';
  const marker = pointAtProgress(route, progress);

  // ناحیه‌ی آزاد: کارت اطلاعات سمت راست و نوار زیرنویس پایین را خالی می‌گذاریم
  const inset: Inset = { left: 150, right: 460, top: 190, bottom: 170 };
  // در حالت «دنبال‌کردن نشانگر» نقطه‌ی جاری دقیقاً وسط کادر می‌نشیند تا
  // حرکت مسیر کاملاً دیده شود (کارت اطلاعات روی نقشه می‌افتد).
  const markerInset: Inset = { left: 0, right: 0, top: 0, bottom: 0 };

  // سقف زوم: دستی می‌تواند از سقف خودکار هم جلوتر برود
  const ceiling = Math.min(19, maxZoom + Math.max(0, bias) + 1.4);

  // نمای کامل مسیر؛ کف و سقف زوم را تعیین می‌کند
  const fullFit = fitCamera(route.bbox, width, height, 0, maxZoom, inset);

  // ۱) نمای کامل ثابت
  if (follow === 'overview') {
    return {
      camera: { x: fullFit.x, y: fullFit.y, z: clamp(fullFit.z + bias, 1.5, ceiling) },
      progress,
      focus: marker.point,
    };
  }

  // ۲) قاب «مسیر باقی‌مانده» تا مقصد (پیش‌فرض)
  const target = progress * route.length;
  const back = route.length * 0.06;
  const remaining: Pt[] = [];
  for (let i = 0; i < route.pts.length; i += 1) {
    if (route.cum[i] >= target - back) remaining.push(route.pts[i]);
  }
  if (!remaining.length) remaining.push(route.end);

  const raw = bboxOf(remaining);
  const cx = (raw.minX + raw.maxX) / 2;
  const cy = (raw.minY + raw.maxY) / 2;
  // کف قاب «مسیر باقی‌مانده»: برای مسیرهای خیابانی نباید ۱۰۰+ کیلومتر باز شود
  const spanFloor = route.length > 0.0015 ? 0.0032 : Math.max(route.length * 0.1, 0.000012);
  const minSpan = Math.max(route.length * 0.32, spanFloor);
  const halfW = Math.max((raw.maxX - raw.minX) / 2, minSpan / 2) * 1.16;
  const halfH = Math.max((raw.maxY - raw.minY) / 2, minSpan / 2) * 1.16;
  let box: BBox = {
    minX: cx - halfW,
    maxX: cx + halfW,
    minY: cy - halfH,
    maxY: cy + halfH,
  };

  // ۳) دوربین چسبیده به نشانگر: پنجره‌ی کوچک اطراف نقطه‌ی جاری
  if (follow === 'marker') {
    // پنجره‌ی نزدیک نشانگر: برای مسیر خیابانی حدود ۴۰۰ متر عرض، تا نام
    // معابر و خیابان‌ها واضح خوانده شود.
    const streetSpan = Math.min(
      Math.max(route.length * 0.12, 1.1e-5),
      route.length > 0.0015 ? 1.2e-5 : 6e-5,
    );
    /**
     * مسیر سه‌پرده‌ایِ دو نقطه (۲٫۰٫۹):
     *   ۱) زوم روی نقطه‌ی اول: از نمای شهر تا سطح خیابان (۰ تا ۲۲٪)
     *   ۲) سفر روی مسیر تا نقطه‌ی دوم (۲۲ تا ۸۴٪ — همان بازه‌ی حرکت نشانگر)
     *   ۳) زوم اوت: بازگشت به نمای کل مسیر (۸۴ تا ۹۸٪)
     * اندازه‌ی کادر در فضای لگاریتمی و با سرعت ذوزنقه‌ای عوض می‌شود تا زوم
     * یکنواخت باشد؛ مرکز دوربین هم بین مرکز مسیر و نشانگر جابه‌جا می‌شود.
     */
    const routeW = Math.max(route.bbox.maxX - route.bbox.minX, 1e-9);
    const routeH = Math.max(route.bbox.maxY - route.bbox.minY, 1e-9);
    const wideSpan = Math.min(
      Math.max(routeW * 1.7, routeH * 1.7, streetSpan * 9),
      0.0016,
    );
    const zoomIn = uniformRamp(clamp((u - 0.02) / Math.max(0.02, MOVE_START - 0.02)));
    const zoomOut = uniformRamp(clamp((u - MOVE_END) / Math.max(0.02, 0.98 - MOVE_END)));
    const near = clamp(zoomIn - zoomOut);
    const span = streetSpan * Math.pow(Math.max(1, wideSpan / streetSpan), 1 - near);
    const routeCx = (route.bbox.minX + route.bbox.maxX) / 2;
    const routeCy = (route.bbox.minY + route.bbox.maxY) / 2;
    const cx = routeCx + (marker.point.x - routeCx) * near;
    const cy = routeCy + (marker.point.y - routeCy) * near;
    box = {
      minX: cx - span / 2,
      maxX: cx + span / 2,
      minY: cy - span / 2,
      maxY: cy + span / 2,
    };
  }

  const capBonus = route.length < 0.0015 ? 1.9 : 0.85;
  const cap = Math.min(fullFit.z + capBonus + Math.max(0, bias), ceiling);
  // در حالت نشانگر، قاب بدون حاشیه بسته می‌شود تا نشانگر مرکز بماند
  const framed = fitCamera(
    box,
    width,
    height,
    0,
    cap,
    follow === 'marker' ? markerInset : inset,
  );
  // در آغاز صحنه کمی عقب‌تر می‌ایستیم تا مسیر کامل دیده شود
  const intro = follow === 'marker' ? 0 : (1 - smoothstep(u / 0.16)) * 0.12;

  // ۴) نمای دوربین: جابه‌جایی نسبت به نشانگر (جلو/عقب/کنار)
  const shot = scene.map.shot ?? 'aerial';
  const strength = clamp(scene.map.shotStrength ?? 0.5, 0, 1);
  let camX = framed.x;
  let camY = framed.y;
  if (shot !== 'aerial' && strength > 0 && route.pts.length > 1) {
    // جهت مسیر در نقطه‌ی جاری
    const aheadPoint = pointAtProgress(route, Math.min(0.999, progress + 0.01)).point;
    let dx = aheadPoint.x - marker.point.x;
    let dy = aheadPoint.y - marker.point.y;
    const len = Math.hypot(dx, dy) || 1e-9;
    dx /= len;
    dy /= len;
    // اندازه‌ی قاب فعلی، تا جابه‌جایی در هر زوم متناسب بماند
    const span = Math.max(0.00002, (route.bbox.maxX - route.bbox.minX) || route.length * 0.2);
    const offset = span * 0.28 * strength;
    if (shot === 'ahead') {
      camX += dx * offset;
      camY += dy * offset;
    } else if (shot === 'behind') {
      camX -= dx * offset;
      camY -= dy * offset;
    } else {
      // کنار مسیر: عمود بر جهت حرکت
      camX += -dy * offset;
      camY += dx * offset;
    }
  }

  return {
    camera: {
      x: camX,
      y: camY,
      z: clamp(framed.z + bias - intro, 1.5, ceiling),
    },
    progress,
    focus: marker.point,
  };
}

/** دوربین ثابت برای پس‌زمینه‌ی تزئینی (کل ایران) */
export function iranBackdropCamera(
  iranBox: BBox,
  width: number,
  height: number,
): Camera {
  return fitCamera(iranBox, width, height, 260, 6);
}

export function pointInPolygon(point: Pt, ring: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;
    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function scaleBarKm(camera: Camera, width: number, height: number): number {
  const worldPerPx = 1 / cameraScale(camera, width, height);
  const centerLat = 32;
  const kmPerWorldX = 40075 * Math.cos(centerLat * D2R);
  const km = worldPerPx * 150 * kmPerWorldX;
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000];
  let best = steps[0];
  for (const step of steps) {
    if (step <= km) best = step;
  }
  return best;
}

/**
 * کلید کش مسیر و هایلایت استان‌ها.
 * از ۲٫۰٫۱ نقطه‌های دستی هم در کلید می‌آیند: دو صحنه‌ی درون‌شهری با مبدأ و
 * مقصد یکی ولی نقطه‌های متفاوت، پیش‌تر کلید یکسان می‌گرفتند و هندسه/هایلایت
 * صحنه‌ی قبلی روی صحنه‌ی بعدی می‌نشست.
 */
export function routeCacheKey(scene: Scene): string {
  if (scene.kind !== 'map') return scene.id;
  const base = `${scene.map.from}->${scene.map.to}@${scene.map.arc.toFixed(3)}`;
  const from = scene.map.fromPoint;
  const to = scene.map.toPoint;
  if (!from && !to) return base;
  const pt = (p?: { lat: number; lon: number } | null) =>
    p ? `${p.lat.toFixed(5)},${p.lon.toFixed(5)}` : '-';
  return `${base}#${pt(from)}:${pt(to)}`;
}
