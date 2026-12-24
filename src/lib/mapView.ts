/**
 * ریاضیات مشترک «نمای نقشه» (از ۱٫۹۹٫۱۵).
 *
 * سه جا نقشه را می‌کشیم و هر سه باید یک جور زوم و جابه‌جایی داشته باشند:
 *  - پنجره‌ی انتخاب نقطه (برداری و کاشی)
 *  - بوم ارائه (کاشی خیابانی و برداری)
 *  - حرکات لمسی/چرخ ماوس روی همان بوم
 *
 * پیش‌تر هر کدام ضریب مقیاس خودش را داشت و نتیجه این بود که زوم همیشه به
 * مرکز کادر می‌خورد، نه به نقطه‌ای که انگشت یا نشانگر روی آن است؛ همین
 * «زوم جای دیگر» را می‌ساخت. این فایل یک قاعده می‌دهد: **هر زوم، نقطه‌ی زیر
 * انگشت/نشانگر را ثابت نگه می‌دارد** و هر جابه‌جایی، به همان مقیاس فعلی.
 */

export interface MapCamera {
  x: number;
  y: number;
  z: number;
}

export interface MapPoint {
  x: number;
  y: number;
}

export const MIN_MAP_ZOOM = 3;
export const MAX_MAP_ZOOM = 19.6;

/** مقیاس «واحد جهانی → پیکسل» در زوم داده‌شده */
export type ScaleOfZoom = (zoom: number) => number;

/** مقیاس استاندارد کاشی: هر کاشی ۲۵۶ پیکسل */
export const tileScaleOfZoom: ScaleOfZoom = (zoom) => 256 * Math.pow(2, zoom);

/**
 * مقیاس بوم ارائه؛ عرض کوچک‌تر کادر مبنا ست (۱۶۰۰×۹۰۰ ⇒ ۹۰۰).
 * همان تعریف `cameraScale` رندرر، تا زوم لمسی بوم با زوم دسکتاپ یکی باشد.
 */
export function stageScaleOfZoom(height: number): ScaleOfZoom {
  return (zoom) => Math.pow(2, zoom) * Math.max(120, height);
}

/** مختصات جهانی زیر یک نقطه از کادر */
export function worldAt(
  camera: MapCamera,
  sx: number,
  sy: number,
  width: number,
  height: number,
  scale: number,
): MapPoint {
  const safe = scale > 0 ? scale : 1;
  return {
    x: camera.x + (sx - width / 2) / safe,
    y: camera.y + (sy - height / 2) / safe,
  };
}

/** مختصات پیکسلی یک نقطه‌ی جهانی */
export function screenAt(
  camera: MapCamera,
  wx: number,
  wy: number,
  width: number,
  height: number,
  scale: number,
): MapPoint {
  return {
    x: (wx - camera.x) * scale + width / 2,
    y: (wy - camera.y) * scale + height / 2,
  };
}

export interface ZoomAnchor {
  sx: number;
  sy: number;
  width: number;
  height: number;
}

/**
 * زوم لنگر‌دار: نقطه‌ی جهانیِ زیر `(sx, sy)` بعد از زوم هم دقیقاً زیر همان
 * پیکسل می‌ماند. `deltaZoom` می‌تواند اعشاری باشد (پینچ دو انگشتی).
 */
export function zoomCameraAt(
  camera: MapCamera,
  anchor: ZoomAnchor,
  deltaZoom: number,
  scaleOf: ScaleOfZoom = tileScaleOfZoom,
  minZoom = MIN_MAP_ZOOM,
  maxZoom = MAX_MAP_ZOOM,
): MapCamera {
  const { sx, sy, width, height } = anchor;
  const before = worldAt(camera, sx, sy, width, height, scaleOf(camera.z));
  const zoom = Math.min(maxZoom, Math.max(minZoom, camera.z + deltaZoom));
  if (!Number.isFinite(zoom) || zoom === camera.z) return camera;
  const after = scaleOf(zoom);
  return {
    x: before.x - (sx - width / 2) / (after > 0 ? after : 1),
    y: before.y - (sy - height / 2) / (after > 0 ? after : 1),
    z: zoom,
  };
}

/** جابه‌جایی دوربین با پیکسل؛ مثبت‌بودن `dx` یعنی نقشه به راست می‌رود */
export function panCamera(
  camera: MapCamera,
  dxPx: number,
  dyPx: number,
  scaleOf: ScaleOfZoom = tileScaleOfZoom,
): MapCamera {
  const scale = scaleOf(camera.z);
  const safe = scale > 0 ? scale : 1;
  return {
    x: camera.x - dxPx / safe,
    y: camera.y - dyPx / safe,
    z: camera.z,
  };
}

/** فاصله و وسط دو انگشت (برای پینچ) */
export function pinchMetrics(a: MapPoint, b: MapPoint): { distance: number; mid: MapPoint } {
  return {
    distance: Math.hypot(a.x - b.x, a.y - b.y),
    mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  };
}

/**
 * تغییر زوم از نسبت فاصله‌ی دو انگشت. حد پایین فاصله گذاشته می‌شود تا دو
 * انگشتِ روی هم، زوم بی‌نهایت نسازد.
 */
export function pinchZoomDelta(previousDistance: number, nextDistance: number): number {
  if (!(previousDistance > 8) || !(nextDistance > 8)) return 0;
  const delta = Math.log2(nextDistance / previousDistance);
  if (!Number.isFinite(delta)) return 0;
  return Math.max(-1.2, Math.min(1.2, delta));
}

/** فاصله‌ی دو نقطه در صفحه (برای آستانه‌ی کلیک بعد از ژست) */
export function screenDistance(a: MapPoint, b: MapPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
