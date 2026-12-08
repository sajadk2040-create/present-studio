import type {
  BulletsScene,
  MapScene,
  Project,
  QuoteScene,
  Scene,
  SceneSpan,
  StatsScene,
  TitleScene,
  TravelMode,
} from '../types';
import {
  type BBox,
  type Camera,
  type Pt,
  type Route,
  buildRoute,
  cameraForMapScene,
  cameraScale,
  clamp,
  fitCamera,
  mixCamera,
  partialPath,
  pointAtProgress,
  pointInPolygon,
  project,
  projectCity,
  buildRouteFromLngLat,
  routeCacheKey,
  smoothstep,
} from './geo';
import { CITIES, CITY_MAP } from '../data/cities';
import { routing, routeProviderShort, type RoutingSnapshot } from '../lib/routing';
import type { City } from '../types';
import {
  faNumber,
  formatClock,
  mapFacts,
  parseFaNumber,
  toFa,
} from './timeline';

export const STAGE_W = 1600;
export const STAGE_H = 900;

interface Province {
  name: string;
  rings: Pt[][];
  bbox: BBox;
}

interface ProvinceData {
  provinces: Province[];
  bbox: BBox;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Palette {
  bgFrom: string;
  bgTo: string;
  ink: string;
  inkDim: string;
  inkFaint: string;
  panel: string;
  panelStrong: string;
  border: string;
  mapFill: string;
  mapFillActive: string;
  mapStroke: string;
  mapStrokeActive: string;
  grid: string;
  accent: string;
  accentSoft: string;
  shadow: string;
  dark: boolean;
}

const FONT_FAMILY = 'Vazirmatn, "Vazirmatn FD", "Segoe UI", sans-serif';

function font(size: number, weight: number | string = 400): string {
  return `${weight} ${size}px ${FONT_FAMILY}`;
}

function themePalette(project: Project, accent: string): Palette {
  if (project.theme === 'sand') {
    return {
      bgFrom: '#f7f3ea',
      bgTo: '#e9e0d1',
      ink: '#1b2532',
      inkDim: 'rgba(27,37,50,0.66)',
      inkFaint: 'rgba(27,37,50,0.38)',
      panel: 'rgba(255,255,255,0.76)',
      panelStrong: 'rgba(255,255,255,0.92)',
      border: 'rgba(27,37,50,0.12)',
      mapFill: 'rgba(255,255,255,0.72)',
      mapFillActive: hexToRgba(accent, 0.12),
      mapStroke: 'rgba(27,37,50,0.16)',
      mapStrokeActive: hexToRgba(accent, 0.5),
      grid: 'rgba(27,37,50,0.05)',
      accent,
      accentSoft: hexToRgba(accent, 0.16),
      shadow: 'rgba(27,37,50,0.16)',
      dark: false,
    };
  }
  if (project.theme === 'graphite') {
    return {
      bgFrom: '#0b0b0f',
      bgTo: '#17171f',
      ink: '#f4f4f8',
      inkDim: 'rgba(244,244,248,0.7)',
      inkFaint: 'rgba(244,244,248,0.4)',
      panel: 'rgba(255,255,255,0.05)',
      panelStrong: 'rgba(16,16,22,0.86)',
      border: 'rgba(255,255,255,0.1)',
      mapFill: 'rgba(255,255,255,0.055)',
      mapFillActive: hexToRgba(accent, 0.07),
      mapStroke: 'rgba(255,255,255,0.16)',
      mapStrokeActive: hexToRgba(accent, 0.4),
      grid: 'rgba(255,255,255,0.045)',
      accent,
      accentSoft: hexToRgba(accent, 0.16),
      shadow: 'rgba(0,0,0,0.5)',
      dark: true,
    };
  }
  return {
    bgFrom: '#05080f',
    bgTo: '#0a1424',
    ink: '#eef6ff',
    inkDim: 'rgba(222,238,255,0.72)',
    inkFaint: 'rgba(190,214,240,0.4)',
    panel: 'rgba(148,196,255,0.07)',
    panelStrong: 'rgba(7,14,26,0.82)',
    border: 'rgba(148,196,255,0.16)',
    mapFill: 'rgba(112,166,224,0.10)',
    mapFillActive: hexToRgba(accent, 0.07),
    mapStroke: 'rgba(130,180,235,0.20)',
    mapStrokeActive: hexToRgba(accent, 0.38),
    grid: 'rgba(120,170,230,0.055)',
    accent,
    accentSoft: hexToRgba(accent, 0.15),
    shadow: 'rgba(0,0,0,0.55)',
    dark: true,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = String(hex).replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

interface TextOptions {
  size?: number;
  weight?: number | string;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  maxWidth?: number;
  rtl?: boolean;
  letterSpacing?: number;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  options: TextOptions = {},
): number {
  const {
    size = 24,
    weight = 400,
    color = '#fff',
    align = 'right',
    baseline = 'alphabetic',
    maxWidth,
    rtl = true,
  } = options;
  ctx.save();
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  let text = value;
  if (maxWidth) {
    let measured = ctx.measureText(text).width;
    if (measured > maxWidth) {
      const ratio = maxWidth / measured;
      if (ratio < 0.62) {
        // کوچک‌کردن فونت پیش از کوتاه‌کردن متن
        const newSize = Math.max(size * 0.72, size * ratio);
        ctx.font = font(newSize, weight);
        measured = ctx.measureText(text).width;
      }
      if (measured > maxWidth) {
        let sliced = text;
        while (sliced.length > 4 && ctx.measureText(`${sliced}…`).width > maxWidth) {
          sliced = sliced.slice(0, -1);
        }
        text = `${sliced}…`;
      }
    }
  }
  ctx.fillText(text, x, y);
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  size: number,
  weight: number | string = 400,
): string[] {
  ctx.save();
  ctx.font = font(size, weight);
  const words = String(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  ctx.restore();
  return lines;
}

function drawParagraph(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  options: TextOptions & { lineHeight?: number; maxLines?: number } = {},
): number {
  const size = options.size ?? 24;
  const weight = options.weight ?? 400;
  const lineHeight = options.lineHeight ?? size * 1.65;
  let lines = wrapText(ctx, value, maxWidth, size, weight);
  if (options.maxLines && lines.length > options.maxLines) {
    lines = lines.slice(0, options.maxLines);
    lines[lines.length - 1] = `${lines[lines.length - 1]}…`;
  }
  let cursor = y;
  for (const line of lines) {
    drawText(ctx, line, x, cursor, { ...options, size, weight, baseline: 'top' });
    cursor += lineHeight;
  }
  return cursor - y;
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  border: string,
  radius = height / 2,
): void {
  ctx.save();
  rr(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function rectsOverlap(a: Rect, b: Rect, gap = 8): boolean {
  return !(
    a.x + a.w + gap < b.x ||
    b.x + b.w + gap < a.x ||
    a.y + a.h + gap < b.y ||
    b.y + b.h + gap < a.y
  );
}

/** جای‌گذاری هوشمند برچسب تا روی کارت مسیر یا نوار زیرنویس نیفتد */
function placeLabel(
  anchor: Pt,
  width: number,
  height: number,
  reserved: Rect[],
  safeTop: number,
  safeBottom: number,
): { x: number; y: number } {
  const candidates: Array<{ x: number; y: number }> = [
    { x: anchor.x - width / 2, y: anchor.y + 22 },
    { x: anchor.x - width / 2, y: anchor.y - 22 - height },
  ];
  for (const distance of [26, 90, 160, 240, 330]) {
    candidates.push(
      { x: anchor.x - distance - width, y: anchor.y - height / 2 },
      { x: anchor.x + distance, y: anchor.y - height / 2 },
    );
  }
  for (const distance of [100, 190, 280]) {
    candidates.push(
      { x: anchor.x - width / 2, y: anchor.y + distance },
      { x: anchor.x - width / 2, y: anchor.y - distance - height },
    );
  }

  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const clamped = {
      x: Math.min(Math.max(candidate.x, 24), STAGE_W - width - 24),
      y: Math.min(Math.max(candidate.y, safeTop), safeBottom - height),
    };
    const rect: Rect = { x: clamped.x, y: clamped.y, w: width, h: height };
    let score = 0;
    for (const zone of reserved) {
      if (rectsOverlap(rect, zone)) {
        const overlapW =
          Math.min(rect.x + rect.w, zone.x + zone.w) - Math.max(rect.x, zone.x);
        const overlapH =
          Math.min(rect.y + rect.h, zone.y + zone.h) - Math.max(rect.y, zone.y);
        score += (Math.max(0, overlapW) * Math.max(0, overlapH) + 400) * 1000;
      }
    }
    // فاصله‌ی زیاد از نشانگر را کمی جریمه کن
    score += Math.hypot(clamped.x + width / 2 - anchor.x, clamped.y + height / 2 - anchor.y);
    if (score < bestScore) {
      bestScore = score;
      best = clamped;
    }
  }
  return best;
}

const MODE_GLYPH: Record<TravelMode, string> = {
  road: 'جاده‌ای',
  rail: 'ریلی',
  air: 'هوایی',
};

function drawModeIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mode: TravelMode,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (mode === 'rail') {
    ctx.beginPath();
    ctx.moveTo(-1, -11);
    ctx.lineTo(-1, 11);
    ctx.moveTo(5, -11);
    ctx.lineTo(5, 11);
    ctx.stroke();
    for (let i = -8; i <= 8; i += 5) {
      ctx.beginPath();
      ctx.moveTo(-4, i);
      ctx.lineTo(8, i);
      ctx.stroke();
    }
  } else if (mode === 'air') {
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(0, -6);
    ctx.lineTo(6, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-2, -12);
    ctx.lineTo(-2, 12);
    ctx.moveTo(6, -12);
    ctx.lineTo(6, 12);
    ctx.stroke();
    for (let i = -8; i <= 8; i += 8) {
      ctx.beginPath();
      ctx.moveTo(-2, i);
      ctx.lineTo(6, i);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export async function loadProvinces(): Promise<ProvinceData> {
  const response = await fetch('data/iran-provinces.json');
  if (!response.ok) throw new Error('بارگذاری داده‌ی نقشه ناموفق بود');
  const geojson = await response.json();
  const provinces: Province[] = [];
  let bbox: BBox = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };

  for (const feature of geojson.features ?? []) {
    const rings: Pt[][] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const polygons = feature.geometry?.coordinates ?? [];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        const projected = ring.map(([lng, lat]: [number, number]) => project(lng, lat));
        if (projected.length > 3) rings.push(projected);
        for (const point of projected) {
          if (point.x < minX) minX = point.x;
          if (point.y < minY) minY = point.y;
          if (point.x > maxX) maxX = point.x;
          if (point.y > maxY) maxY = point.y;
        }
      }
    }
    if (!rings.length) continue;
    provinces.push({
      name: feature.properties?.name ?? '',
      rings,
      bbox: { minX, minY, maxX, maxY },
    });
    bbox = {
      minX: Math.min(bbox.minX, minX),
      minY: Math.min(bbox.minY, minY),
      maxX: Math.max(bbox.maxX, maxX),
      maxY: Math.max(bbox.maxY, maxY),
    };
  }

  return { provinces, bbox };
}

export class StageRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private provinces: ProvinceData | null;
  private routes = new Map<string, Route>();
  private highlights = new Map<string, Set<string>>();
  private revision = 0;

  constructor(canvas: HTMLCanvasElement, provinces: ProvinceData | null = null) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D در دسترس نیست');
    this.canvas = canvas;
    this.ctx = ctx;
    this.provinces = provinces;
  }

  setProvinces(provinces: ProvinceData): void {
    this.provinces = provinces;
  }

  resize(cssWidth: number, cssHeight: number, dpr = 1): void {
    const width = Math.max(320, Math.round(cssWidth * dpr));
    const height = Math.max(180, Math.round(cssHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.revision += 1;
  }

  getRevision(): number {
    return this.revision;
  }

  /** باطل‌کردن کش تصویر (مثلاً وقتی هندسه‌ی مسیر تازه رسیده است) */
  invalidate(): void {
    this.revision += 1;
  }

  /** هندسه‌ی مسیر: جاده‌ی واقعی اگر آماده باشد، وگرنه قوس شماتیک */
  private resolveRoute(scene: MapScene): { route: Route; snapshot: RoutingSnapshot } {
    const snapshot = routing.get(scene.map.from, scene.map.to, scene.map.mode);
    const geometry = scene.map.routeMode === 'arc' ? null : snapshot.geometry;
    const token = geometry
      ? `${geometry.provider}:${geometry.points.length}:${geometry.km.toFixed(1)}`
      : `arc:${scene.map.arc.toFixed(3)}`;
    const key = `${routeCacheKey(scene)}|${scene.map.mode}|${token}`;
    const cached = this.routes.get(key);
    if (cached) return { route: cached, snapshot };

    let route: Route;
    if (geometry) {
      route = buildRouteFromLngLat(geometry.points, geometry.km);
    } else {
      const from = CITY_MAP[scene.map.from] ?? CITIES[0];
      const to = CITY_MAP[scene.map.to] ?? CITIES[1];
      route = buildRoute(from, to, scene.map.arc);
    }
    if (this.routes.size > 48) this.routes.clear();
    this.routes.set(key, route);
    return { route, snapshot };
  }

  /** استان‌های مبدأ و مقصد؛ یک بار برای هر مسیر حساب می‌شود */
  private highlightedProvinces(scene: MapScene, route: Route): Set<string> {
    const key = routeCacheKey(scene);
    const cached = this.highlights.get(key);
    if (cached) return cached;
    const result = new Set<string>();
    if (this.provinces) {
      for (const province of this.provinces.provinces) {
        for (const ring of province.rings) {
          if (pointInPolygon(route.start, ring) || pointInPolygon(route.end, ring)) {
            result.add(province.name);
            break;
          }
        }
      }
    }
    this.highlights.set(key, result);
    return result;
  }

  /** رندر کامل صحنه در زمان مشخص (خروجی: بوم 1600×900 منطقی) */
  draw(project: Project, spans: SceneSpan[], time: number): void {
    const ctx = this.ctx;
    // اگر نسبت بوم ۱۶:۹ نباشد (مثلاً تمام‌صفحه روی نمایشگر ۱۶:۱۰)،
    // صحنه با حفظ نسبت در مرکز بوم قرار می‌گیرد و کشیده نمی‌شود.
    const k = Math.min(
      this.canvas.width / STAGE_W,
      this.canvas.height / STAGE_H,
    );
    const offsetX = (this.canvas.width - STAGE_W * k) / 2;
    const offsetY = (this.canvas.height - STAGE_H * k) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04070c';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, offsetX, offsetY);
    ctx.textBaseline = 'alphabetic';

    const accent = project.accent || '#38e8c8';
    const pal = themePalette(project, accent);

    this.drawBackground(pal, project);

    if (!spans.length) return;

    const total = spans[spans.length - 1].end;
    const t = clamp(time, 0, total);
    let index = 0;
    for (let i = 0; i < spans.length; i += 1) {
      if (t < spans[i].end || i === spans.length - 1) {
        index = i;
        break;
      }
    }
    const span = spans[index];
    const local = clamp(t - span.start, 0, span.duration);
    const fadeIn = smoothstep(local / 0.32);
    const fadeOut = smoothstep((span.duration - local) / 0.3);
    const alpha = Math.min(fadeIn, fadeOut);
    const sceneAccent = span.scene.accent || accent;

    ctx.save();
    switch (span.scene.kind) {
      case 'map':
        this.drawMapScene(
          span.scene,
          local,
          alpha,
          pal,
          sceneAccent,
          spans[index + 1],
        );
        break;
      case 'title':
        this.drawTitleScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'bullets':
        this.drawBulletsScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'stats':
        this.drawStatsScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'quote':
        this.drawQuoteScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      default:
        break;
    }
    ctx.restore();

    this.drawChrome(project, spans, index, t, pal, sceneAccent);
    if (project.narration.captions) {
      this.drawCaptions(project, span.scene, local, pal, sceneAccent);
    }
    this.drawVignette(pal);
    if (project.showProgress) {
      this.drawProgress(spans, index, local, pal, sceneAccent);
    }
  }

  private drawBackground(pal: Palette, project: Project): void {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, STAGE_W, STAGE_H);
    grad.addColorStop(0, pal.bgFrom);
    grad.addColorStop(1, pal.bgTo);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    const glow = ctx.createRadialGradient(1180, 210, 40, 1180, 210, 900);
    const accent = project.accent || '#38e8c8';
    glow.addColorStop(0, hexToRgba(accent, pal.dark ? 0.14 : 0.12));
    glow.addColorStop(0.55, hexToRgba(accent, 0.03));
    glow.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.fillStyle = pal.grid;
    for (let x = 40; x < STAGE_W; x += 56) {
      for (let y = 40; y < STAGE_H; y += 56) {
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }
  }

  private drawVignette(pal: Palette): void {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(
      STAGE_W * 0.5,
      STAGE_H * 0.48,
      STAGE_H * 0.25,
      STAGE_W * 0.5,
      STAGE_H * 0.5,
      STAGE_H * 0.92,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, pal.dark ? 'rgba(0,0,0,0.45)' : 'rgba(80,70,55,0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  private projectToScreen(point: Pt, camera: Camera): Pt {
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    return {
      x: (point.x - camera.x) * scale + STAGE_W / 2,
      y: (point.y - camera.y) * scale + STAGE_H / 2,
    };
  }

  private drawMapBackdrop(
    pal: Palette,
    alpha: number,
    shiftPx = 0,
  ): void {
    if (!this.provinces || alpha <= 0.001) return;
    const ctx = this.ctx;
    const base = fitCamera(this.provinces.bbox, STAGE_W, STAGE_H, 180, 5.4);
    const scale = cameraScale(base, STAGE_W, STAGE_H);
    const camera = { ...base, x: base.x - shiftPx / scale };
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    for (const province of this.provinces.provinces) {
      for (const ring of province.rings) {
        ring.forEach((point, i) => {
          const x = (point.x - camera.x) * scale + STAGE_W / 2;
          const y = (point.y - camera.y) * scale + STAGE_H / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
    }
    ctx.fillStyle = pal.mapFill;
    ctx.fill();
    ctx.strokeStyle = pal.mapStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawGraticule(camera: Camera, pal: Palette): void {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    ctx.save();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let lng = 30; lng <= 75; lng += 2) {
      const p = project(lng, 32);
      const x = (p.x - camera.x) * scale + STAGE_W / 2;
      if (x < -20 || x > STAGE_W + 20) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, STAGE_H);
      ctx.stroke();
    }
    for (let lat = 20; lat <= 45; lat += 2) {
      const p = project(52, lat);
      const y = (p.y - camera.y) * scale + STAGE_H / 2;
      if (y < -20 || y > STAGE_H + 20) continue;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(STAGE_W, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawProvinces(
    camera: Camera,
    pal: Palette,
    highlight: Set<string>,
    alpha: number,
    showFills: boolean,
  ): void {
    if (!this.provinces) return;
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineJoin = 'round';

    if (showFills) {
      ctx.beginPath();
      for (const province of this.provinces.provinces) {
        for (const ring of province.rings) {
          ring.forEach((point, i) => {
            const x = (point.x - camera.x) * scale + STAGE_W / 2;
            const y = (point.y - camera.y) * scale + STAGE_H / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.closePath();
        }
      }
      ctx.fillStyle = pal.mapFill;
      ctx.fill();
    }

    for (const province of this.provinces.provinces) {
      const active = highlight.has(province.name);
      ctx.beginPath();
      for (const ring of province.rings) {
        ring.forEach((point, i) => {
          const x = (point.x - camera.x) * scale + STAGE_W / 2;
          const y = (point.y - camera.y) * scale + STAGE_H / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
      if (active) {
        ctx.fillStyle = pal.mapFillActive;
        ctx.fill();
      }
      ctx.strokeStyle = active ? pal.mapStrokeActive : pal.mapStroke;
      ctx.lineWidth = active ? 1.5 : 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCityLabels(
    camera: Camera,
    pal: Palette,
    exclude: Set<string>,
    alpha: number,
    avoid: Pt[] = [],
  ): void {
    if (camera.z < 4.6) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const showTier2 = camera.z >= 6.15;
    const seenNames = new Set<string>();
    const list: City[] = CITIES.filter((city) => {
      if (city.tier !== 1 && !(showTier2 && city.tier === 2)) return false;
      if (seenNames.has(city.name)) return false; // شهرهای هم‌نام در زوم کم تکرار نشوند
      seenNames.add(city.name);
      return true;
    }).sort((a, b) => (a.tier ?? 2) - (b.tier ?? 2));

    const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];
    const avoidScreen = avoid.map((point) => this.projectToScreen(point, camera));

    for (const city of list) {
      if (exclude.has(city.id)) continue;
      const screen = this.projectToScreen(projectCity(city), camera);
      if (
        screen.x < 40 ||
        screen.x > STAGE_W - 40 ||
        screen.y < 135 ||
        screen.y > STAGE_H - 210
      ) {
        continue;
      }
      // پشت کارت مسیر، عنوان صحنه یا نوار زیرنویس دیده نشود
      if (screen.x > STAGE_W - 520 && screen.y < 520) continue;
      if (screen.x > STAGE_W - 780 && screen.y < 235) continue;
      if (screen.x < 210 && screen.y < 140) continue;
      // نزدیک برچسب مبدأ/مقصد نرویم
      if (
        avoidScreen.some(
          (point) => Math.hypot(point.x - screen.x, point.y - screen.y) < 118,
        )
      ) {
        continue;
      }

      const width = Math.min(128, city.name.length * 8.6 + 10);
      const box = { x: screen.x - width / 2 - 3, y: screen.y - 27, w: width + 6, h: 22 };
      const overlaps = boxes.some(
        (b) =>
          b.x < box.x + box.w &&
          box.x < b.x + b.w &&
          b.y < box.y + box.h &&
          box.y < b.y + b.h,
      );
      if (overlaps) continue;
      boxes.push(box);

      ctx.beginPath();
      ctx.arc(screen.x, screen.y, city.tier === 1 ? 2.8 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = city.tier === 1 ? pal.inkDim : pal.inkFaint;
      ctx.fill();
      drawText(ctx, city.name, screen.x, screen.y - 9, {
        size: city.tier === 1 ? 15 : 13.5,
        weight: city.tier === 1 ? 500 : 400,
        color: city.tier === 1 ? pal.inkDim : pal.inkFaint,
        align: 'center',
        baseline: 'bottom',
        maxWidth: 128,
      });
    }
    ctx.restore();
  }

  private drawRoute(
    route: Route,
    camera: Camera,
    progress: number,
    pal: Palette,
    alpha: number,
    showFull: boolean,
  ): void {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    const toScreen = (p: Pt) => ({
      x: (p.x - camera.x) * scale + STAGE_W / 2,
      y: (p.y - camera.y) * scale + STAGE_H / 2,
    });

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (showFull) {
      ctx.beginPath();
      route.pts.forEach((point, i) => {
        const s = toScreen(point);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.strokeStyle = hexToRgba(pal.accent, 0.36);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const traveled = partialPath(route, progress);
    if (traveled.length > 1) {
      ctx.beginPath();
      traveled.forEach((point, i) => {
        const s = toScreen(point);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      // هاله‌ی نرم زیر خط
      ctx.strokeStyle = hexToRgba(pal.accent, 0.28);
      ctx.lineWidth = 9;
      ctx.shadowColor = hexToRgba(pal.accent, 0.55);
      ctx.shadowBlur = 22;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const start = toScreen(traveled[0]);
      const end = toScreen(traveled[traveled.length - 1]);
      const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
      grad.addColorStop(0, hexToRgba(pal.accent, 0.35));
      grad.addColorStop(1, pal.accent);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.6;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMarker(
    route: Route,
    camera: Camera,
    progress: number,
    pal: Palette,
    alpha: number,
    local: number,
  ): void {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    const toScreen = (p: Pt) => ({
      x: (p.x - camera.x) * scale + STAGE_W / 2,
      y: (p.y - camera.y) * scale + STAGE_H / 2,
    });

    const head = pointAtProgress(route, progress);
    const pos = toScreen(head.point);
    // زاویه‌ی واقعی از دو نقطه‌ی مسیر
    const ahead = pointAtProgress(route, clamp(progress + 0.004));
    const behind = pointAtProgress(route, clamp(progress - 0.004));
    const tangent = Math.atan2(
      (ahead.point.y - behind.point.y) * scale,
      (ahead.point.x - behind.point.x) * scale,
    );
    ctx.save();
    ctx.globalAlpha *= alpha;

    // دنباله‌ی نورانی
    const trailCount = 16;
    for (let i = 0; i < trailCount; i += 1) {
      const p = clamp(progress - i * 0.006);
      if (p <= 0) break;
      const point = pointAtProgress(route, p).point;
      const s = toScreen(point);
      const fade = 1 - i / trailCount;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5.4 * fade, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(pal.accent, 0.3 * fade * fade);
      ctx.fill();
    }

    // هاله
    const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 48);
    glow.addColorStop(0, hexToRgba(pal.accent, 0.55));
    glow.addColorStop(0.45, hexToRgba(pal.accent, 0.18));
    glow.addColorStop(1, hexToRgba(pal.accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 48, 0, Math.PI * 2);
    ctx.fill();

    // حلقه‌ی نبض‌دار
    const pulse = (Math.sin(local * 3.2) + 1) / 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 15 + pulse * 9, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(pal.accent, 0.4 * (1 - pulse));
    ctx.lineWidth = 2;
    ctx.stroke();

    // نشانگر جهت‌دار
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(tangent);
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.restore();

    // هسته
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 6.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = pal.accent;
    ctx.stroke();

    ctx.restore();
  }

  private drawEndpoint(
    point: Pt,
    camera: Camera,
    label: string,
    caption: string,
    pal: Palette,
    alpha: number,
    kind: 'origin' | 'destination',
    arrived: boolean,
    local: number,
    reserved: Rect[] = [],
    hideLabel = false,
  ): void {
    const ctx = this.ctx;
    const s = this.projectToScreen(point, camera);
    const color = kind === 'origin' ? pal.ink : pal.accent;
    const onScreen =
      s.x > -40 && s.x < STAGE_W + 40 && s.y > 80 && s.y < STAGE_H - 40;

    ctx.save();
    ctx.globalAlpha *= alpha;

    if (kind === 'origin') {
      const pulse = (Math.sin(local * 2.4) + 1) / 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(pal.accent, 0.8);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 18 + pulse * 7, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(pal.accent, 0.3 * (1 - pulse));
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    } else {
      if (arrived) {
        const spread = clamp((local - 0.1) * 1.4, 0, 1);
        ctx.beginPath();
        ctx.arc(s.x, s.y, 14 + spread * 40, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(pal.accent, 0.45 * (1 - spread));
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    if (hideLabel || !onScreen) {
      ctx.restore();
      return;
    }

    // برچسب
    ctx.font = font(17, 700);
    const titleWidth = ctx.measureText(label).width;
    ctx.font = font(13, 500);
    const captionWidth = ctx.measureText(caption).width;
    const boxWidth = Math.max(titleWidth, captionWidth) + 36;
    const boxHeight = 54;
    const position = placeLabel(s, boxWidth, boxHeight, reserved, 110, STAGE_H - 30);
    const boxX = position.x;
    const boxY = position.y;

    // خط راهنما
    const centerX = boxX + boxWidth / 2;
    const centerY = boxY + boxHeight / 2;
    if (Math.hypot(centerX - s.x, centerY - s.y) > boxHeight * 0.8) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(centerX, centerY);
      ctx.strokeStyle = hexToRgba(pal.accent, 0.32);
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawPill(ctx, boxX, boxY, boxWidth, boxHeight, pal.panelStrong, pal.border, 12);
    drawText(ctx, label, boxX + boxWidth - 18, boxY + 21, {
      size: 17,
      weight: 700,
      color: pal.ink,
      baseline: 'middle',
    });
    drawText(ctx, caption, boxX + boxWidth - 18, boxY + 40, {
      size: 13,
      weight: 500,
      color: kind === 'origin' ? pal.inkDim : pal.accent,
      baseline: 'middle',
    });
    ctx.restore();
  }

  private drawScaleBar(camera: Camera, pal: Palette, alpha: number): void {
    const ctx = this.ctx;
    const box = this.projectToScreen(project(52, 31.8), camera);
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    const kmPerWorld = 40075 * Math.cos(32 * (Math.PI / 180));
    const pxPerKm = scale / kmPerWorld;
    const candidates = [10, 20, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000];
    let best = candidates[0];
    for (const c of candidates) {
      if (c * pxPerKm < 190) best = c;
    }
    const width = best * pxPerKm;

    ctx.save();
    ctx.globalAlpha *= alpha;
    const x = 96;
    const y = STAGE_H - 58;
    ctx.strokeStyle = pal.inkDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 6);
    ctx.moveTo(x + width, y - 6);
    ctx.lineTo(x + width, y + 6);
    ctx.stroke();
    drawText(ctx, `${faNumber(best)} کیلومتر`, x + width / 2, y - 12, {
      size: 14,
      weight: 600,
      color: pal.inkDim,
      align: 'center',
      baseline: 'bottom',
    });

    // عقربه‌ی شمال
    ctx.translate(x + width + 44, y - 4);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(6, 8);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fillStyle = pal.inkDim;
    ctx.fill();
    drawText(ctx, 'N', 0, -20, {
      size: 12,
      weight: 700,
      color: pal.inkFaint,
      align: 'center',
      baseline: 'bottom',
      rtl: false,
    });
    ctx.restore();
    void box;
  }

  private drawSceneHeading(
    scene: Scene,
    pal: Palette,
    alpha: number,
    options: { align?: 'right' | 'center'; x?: number; y?: number; maxWidth?: number } = {},
  ): void {
    const ctx = this.ctx;
    const align = options.align ?? 'right';
    const x = options.x ?? STAGE_W - 104;
    const y = options.y ?? 150;
    const maxWidth = options.maxWidth ?? 780;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const textAlign: CanvasTextAlign = align === 'center' ? 'center' : 'right';
    ctx.textAlign = textAlign;

    const barWidth = 54;
    const barX = align === 'center' ? x - barWidth / 2 : x - barWidth;
    ctx.fillStyle = pal.accent;
    rr(ctx, barX, y - 48, barWidth, 4, 2);
    ctx.fill();

    drawText(ctx, scene.title, x, y, {
      size: 44,
      weight: 800,
      color: pal.ink,
      align: textAlign,
      maxWidth,
    });
    if (scene.subtitle) {
      drawText(ctx, scene.subtitle, x, y + 38, {
        size: 21,
        weight: 400,
        color: pal.inkDim,
        align: textAlign,
        maxWidth,
      });
    }
    ctx.restore();
  }

  private drawMapScene(
    scene: MapScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
    nextSpan: SceneSpan | undefined,
  ): void {
    const ctx = this.ctx;
    const resolved = this.resolveRoute(scene);
    const route = resolved.route;
    const snapshot = resolved.snapshot;
    const from = CITY_MAP[scene.map.from] ?? CITIES[0];
    const to = CITY_MAP[scene.map.to] ?? CITIES.find((city) => city.id !== from.id) ?? from;
    const composed = cameraForMapScene(scene, route, local, STAGE_W, STAGE_H);
    let camera = composed.camera;
    const progress = composed.progress;

    // پیوستگی دوربین با صحنه‌ی بعدی (بدون پرش تصویر)
    if (
      nextSpan &&
      nextSpan.scene.kind === 'map' &&
      local > scene.duration - 0.65
    ) {
      const nextRoute = this.resolveRoute(nextSpan.scene).route;
      const nextCam = cameraForMapScene(nextSpan.scene, nextRoute, 0, STAGE_W, STAGE_H);
      const blend = clamp((local - (scene.duration - 0.65)) / 0.65);
      camera = mixCamera(camera, nextCam.camera, blend);
    }

    const scenePal: Palette = { ...pal, accent };

    this.drawGraticule(camera, scenePal);
    const highlight = scene.map.showProvinces
      ? this.highlightedProvinces(scene, route)
      : new Set<string>();
    this.drawProvinces(camera, scenePal, highlight, alpha, true);
    const fromPoint = projectCity(from);
    const toPoint = projectCity(to);
    this.drawCityLabels(
      camera,
      scenePal,
      new Set([scene.map.from, scene.map.to]),
      alpha,
      [fromPoint, toPoint],
    );
    this.drawRoute(route, camera, progress, scenePal, alpha, scene.map.showFullRoute);
    const reserved: Rect[] = [
      { x: STAGE_W - 530, y: 236, w: 430, h: 232 },
      { x: 200, y: STAGE_H - 220, w: 1200, h: 200 },
      { x: 60, y: STAGE_H - 110, w: 300, h: 90 },
    ];

    // اگر مبدأ از کادر بیرون رفته، برچسبش را نمایش نده
    const fromScreen = this.projectToScreen(fromPoint, camera);
    const fromVisible =
      fromScreen.x > 30 &&
      fromScreen.x < STAGE_W - 30 &&
      fromScreen.y > 100 &&
      fromScreen.y < STAGE_H - 40;

    this.drawEndpoint(
      fromPoint,
      camera,
      from.name,
      'مبدأ',
      scenePal,
      alpha,
      'origin',
      false,
      local,
      reserved,
      !fromVisible,
    );
    const arrived = progress > 0.985;
    this.drawEndpoint(
      toPoint,
      camera,
      to.name,
      arrived ? 'رسیدیم' : 'مقصد',
      scenePal,
      alpha,
      'destination',
      arrived,
      local,
      reserved,
    );
    this.drawMarker(route, camera, progress, scenePal, alpha, local);
    this.drawScaleBar(camera, scenePal, alpha);

    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: 620 });

    // کارت اطلاعات مسیر
    const facts = mapFacts(scene, route.km);
    const panelX = STAGE_W - 486;
    const panelY = 248;
    const panelW = 382;
    const panelH = 212;
    ctx.save();
    ctx.globalAlpha *= alpha;
    drawPill(
      ctx,
      panelX,
      panelY,
      panelW,
      panelH,
      pal.panelStrong,
      pal.border,
      18,
    );
    const innerRight = panelX + panelW - 26;
    drawText(ctx, 'مسیر عملیاتی', innerRight, panelY + 34, {
      size: 14,
      weight: 700,
      color: pal.accent,
    });
    drawText(ctx, `${facts.fromName} → ${facts.toName}`, innerRight, panelY + 64, {
      size: 20,
      weight: 700,
      color: pal.ink,
      maxWidth: panelW - 52,
    });

    // خط سیر پیشرفت
    const barY = panelY + 82;
    const barW = panelW - 52;
    rr(ctx, innerRight - barW, barY, barW, 5, 3);
    ctx.fillStyle = hexToRgba(pal.ink, 0.12);
    ctx.fill();
    const filled = Math.max(6, barW * progress);
    rr(ctx, innerRight - filled, barY, filled, 5, 3);
    ctx.fillStyle = pal.accent;
    ctx.fill();

    // درصد پیشرفت، کنار نوار
    drawText(ctx, `${toFa(Math.round(progress * 100))}٪`, innerRight - barW, barY - 10, {
      size: 12,
      weight: 600,
      color: pal.accent,
      align: 'left',
      rtl: false,
    });

    const rowY = panelY + 122;
    const columns: Array<{ label: string; value: string }> = [
      { label: 'مسافت', value: `${faNumber(facts.km)} کیلومتر` },
      { label: 'پیموده‌شده', value: `${faNumber(facts.km * progress)} کیلومتر` },
      { label: 'زمان تقریبی', value: facts.time },
    ];
    columns.forEach((column, i) => {
      const rowOffset = rowY + i * 27;
      drawText(ctx, column.label, innerRight, rowOffset, {
        size: 13.5,
        weight: 500,
        color: pal.inkFaint,
      });
      drawText(ctx, column.value, panelX + 26, rowOffset, {
        size: 14.5,
        weight: 600,
        color: pal.ink,
        align: 'left',
      });
    });

    // آیکن نوع سفر
    drawModeIcon(ctx, panelX + 40, panelY + 36, scene.map.mode, pal.accent);
    drawText(ctx, MODE_GLYPH[scene.map.mode], panelX + 62, panelY + 40, {
      size: 12.5,
      weight: 600,
      color: pal.inkDim,
      align: 'left',
    });

    // منبع هندسه‌ی مسیر: جاده‌ی واقعی، ریل تقریبی یا شماتیک
    const schematic = scene.map.routeMode === 'arc';
    const hasGeometry = !schematic && snapshot.status === 'ready' && !!snapshot.geometry;
    let badge: string;
    let real = false;
    if (scene.map.mode === 'air') {
      badge = 'مسیر هوایی · خط مستقیم';
    } else if (schematic) {
      badge = 'مسیر شماتیک (قوس)';
    } else if (hasGeometry) {
      real = true;
      const source = routeProviderShort(snapshot.geometry);
      badge =
        scene.map.mode === 'rail'
          ? `مسیر ریلی تقریبی · روی شبکه‌ی راه (${source})`
          : `مسیر واقعی جاده · ${source}`;
    } else if (snapshot.status === 'loading') {
      badge = 'در حال دریافت مسیر واقعی…';
    } else if (snapshot.status === 'error') {
      badge = 'مسیر تقریبی · بدون اتصال به سرویس مسیریابی';
    } else {
      badge = 'مسیر تقریبی';
    }
    ctx.font = '600 12.5px Vazirmatn, system-ui, sans-serif';
    const textWidth = ctx.measureText(badge).width;
    const badgeW = Math.min(panelW, textWidth + 30);
    const badgeH = 26;
    const badgeX = panelX + panelW - badgeW;
    const badgeY = panelY + panelH + 16;
    drawPill(ctx, badgeX, badgeY, badgeW, badgeH, pal.panel, pal.border, 13);
    drawText(ctx, badge, badgeX + badgeW - 15, badgeY + 18, {
      size: 12.5,
      weight: 600,
      color: real ? pal.accent : pal.inkFaint,
      align: 'right',
      maxWidth: badgeW - 30,
    });
    ctx.restore();
  }

  private drawTitleScene(
    project: Project,
    scene: TitleScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.2 - local * 0.003, -250);

    const drift = Math.sin(local * 0.35) * 14;
    const x = STAGE_W - 150 + drift * 0.2;
    const baseY = 420;

    const shape = ctx.createRadialGradient(x - 420, baseY - 120, 30, x - 420, baseY - 120, 620);
    shape.addColorStop(0, hexToRgba(accent, 0.16));
    shape.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = shape;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.save();
    ctx.globalAlpha *= alpha;

    const kicker = scene.kicker || project.subtitle;
    let cursor = baseY - 150;
    if (kicker) {
      drawText(ctx, kicker, x, cursor, {
        size: 19,
        weight: 700,
        color: accent,
        maxWidth: 640,
      });
      cursor += 52;
    }

    drawText(ctx, scene.title, x, cursor + 24, {
      size: 82,
      weight: 800,
      color: pal.ink,
      maxWidth: 1120,
    });
    cursor += 100;

    if (scene.subtitle) {
      drawText(ctx, scene.subtitle, x, cursor + 42, {
        size: 30,
        weight: 400,
        color: pal.inkDim,
        maxWidth: 1000,
      });
      cursor += 78;
    }

    // خط تزئینی کشیده‌شونده
    const lineWidth = 220 * smoothstep(local / 1.1);
    rr(ctx, x - lineWidth, cursor + 26, lineWidth, 4, 2);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.restore();
  }

  private drawBulletsScene(
    scene: BulletsScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 190 });

    ctx.save();
    ctx.globalAlpha *= alpha;
    const startY = 300;
    const rowGap = 96;
    scene.bullets.forEach((bullet, index) => {
      const appear = smoothstep((local - 0.45 - index * 0.32) / 0.5);
      if (appear <= 0.001) return;
      const y = startY + index * rowGap;
      const slide = (1 - appear) * 26;

      drawPill(
        ctx,
        STAGE_W - 118 - 56,
        y - 4 - slide,
        56,
        56,
        hexToRgba(accent, 0.14),
        hexToRgba(accent, 0.3),
        16,
      );
      drawText(ctx, toFa(index + 1), STAGE_W - 118 - 28, y + 24 - slide, {
        size: 22,
        weight: 700,
        color: accent,
        align: 'center',
      });
      drawParagraph(ctx, bullet, STAGE_W - 198, y + 4 - slide, 940, {
        size: 28,
        weight: 500,
        color: pal.ink,
        lineHeight: 42,
        maxLines: 2,
      });
      ctx.beginPath();
      ctx.moveTo(STAGE_W - 140, y + 58 - slide);
      ctx.lineTo(STAGE_W - 130, y + 58 - slide);
      ctx.strokeStyle = hexToRgba(pal.ink, 0.14);
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawStatsScene(
    scene: StatsScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 186 });

    const columns = Math.min(4, Math.max(1, scene.stats.length));
    const gap = 24;
    const totalW = 1250;
    const cardW = (totalW - gap * (columns - 1)) / columns;
    const cardH = 260;
    const startX = STAGE_W - 104 - totalW;
    const y = 330;

    ctx.save();
    ctx.globalAlpha *= alpha;
    scene.stats.forEach((stat, index) => {
      const appear = smoothstep((local - 0.4 - index * 0.18) / 0.55);
      const x = startX + index * (cardW + gap);
      const lift = (1 - appear) * 24;

      drawPill(
        ctx,
        x,
        y + lift,
        cardW,
        cardH,
        pal.panel,
        pal.border,
        22,
      );
      // نوار بالای کارت
      const barW = cardW * 0.42 * appear;
      rr(ctx, x + cardW - 30 - barW, y + 26 + lift, barW, 4, 2);
      ctx.fillStyle = accent;
      ctx.fill();

      drawText(ctx, stat.label, x + cardW - 30, y + 78 + lift, {
        size: 18,
        weight: 600,
        color: pal.inkDim,
        maxWidth: cardW - 60,
      });

      const target = parseFaNumber(stat.value);
      const animated = animateStatValue(stat.value, target, appear);
      drawText(ctx, animated, x + cardW - 30, y + 168 + lift, {
        size: 62,
        weight: 800,
        color: pal.ink,
        maxWidth: cardW - 54,
      });
      if (stat.hint) {
        drawText(ctx, stat.hint, x + cardW - 30, y + 218 + lift, {
          size: 15,
          weight: 500,
          color: accent,
          maxWidth: cardW - 60,
        });
      }
    });
    ctx.restore();
  }

  private drawQuoteScene(
    scene: QuoteScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);

    const appear = smoothstep(local / 0.9);
    ctx.save();
    ctx.globalAlpha *= alpha;

    const x = STAGE_W - 160;
    const y = 330;
    drawText(ctx, '”', x + 40, y - 80, {
      size: 150,
      weight: 800,
      color: hexToRgba(accent, 0.35),
      align: 'right',
      rtl: false,
    });

    const quote = scene.quote || scene.title;
    const lineCount = drawParagraph(ctx, quote, x, y, 1220, {
      size: 50,
      weight: 700,
      color: pal.ink,
      lineHeight: 82,
      maxLines: 4,
    });
    const lineHeight = Math.max(0, lineCount);

    rr(ctx, x - 140 * appear, y + lineHeight + 34, 140 * appear, 4, 2);
    ctx.fillStyle = accent;
    ctx.fill();

    if (scene.author) {
      drawText(ctx, scene.author, x, y + lineHeight + 84, {
        size: 24,
        weight: 600,
        color: pal.inkDim,
        maxWidth: 800,
      });
    }
    ctx.restore();
  }

  private drawChrome(
    project: Project,
    spans: SceneSpan[],
    index: number,
    time: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.92;

    drawText(ctx, project.brand, STAGE_W - 104, 74, {
      size: 16,
      weight: 700,
      color: pal.ink,
      align: 'right',
    });
    drawText(ctx, project.title, STAGE_W - 104, 98, {
      size: 13,
      weight: 500,
      color: pal.inkFaint,
      align: 'right',
      maxWidth: 460,
    });

    const total = spans.length;
    drawText(ctx, `${toFa(index + 1)} / ${toFa(total)}`, 104, 74, {
      size: 15,
      weight: 600,
      color: pal.inkDim,
      align: 'left',
      rtl: false,
    });
    drawText(ctx, formatClock(time), 104, 98, {
      size: 13,
      weight: 500,
      color: pal.inkFaint,
      align: 'left',
      rtl: false,
    });
    // نقطه‌ی زنده
    ctx.beginPath();
    ctx.arc(72, 70, 4, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    if (project.watermark) {
      drawText(ctx, 'ساخته‌شده با پریزنتیشن استودیو', 104, STAGE_H - 24, {
        size: 11,
        weight: 500,
        color: pal.inkFaint,
        align: 'left',
      });
    }
    ctx.restore();
  }

  private drawCaptions(
    project: Project,
    scene: Scene,
    local: number,
    pal: Palette,
    accent: string,
  ): void {
    const sentences = scene.narration
      ? scene.narration
          .split(/(?<=[.!؟?])\s+|\n+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (!sentences.length) return;

    const totalChars = sentences.reduce((sum, s) => sum + s.length, 0) || 1;
    const sceneTime = clamp(local - 0.45, 0, Math.max(0.001, scene.duration - 0.75));
    const sceneShare = sceneTime / Math.max(0.001, scene.duration - 0.95);
    const target = clamp(sceneShare) * totalChars;

    let acc = 0;
    let current = sentences[0];
    for (const sentence of sentences) {
      acc += sentence.length;
      if (target <= acc) {
        current = sentence;
        break;
      }
      current = sentence;
    }

    const appear = smoothstep((local - 0.5) / 0.4) * smoothstep((scene.duration - local) / 0.4);
    if (appear <= 0.01) return;

    const ctx = this.ctx;
    const width = 1160;
    const x = (STAGE_W - width) / 2;
    const lines = wrapText(ctx, current, width - 92, 25, 500);
    const shown = lines.slice(0, 2);
    const height = 34 + shown.length * 38;
    const bottom = STAGE_H - 116;

    ctx.save();
    ctx.globalAlpha *= appear;
    drawPill(
      ctx,
      x,
      bottom - height,
      width,
      height,
      pal.panelStrong,
      pal.border,
      16,
    );
    ctx.fillStyle = accent;
    rr(ctx, x + width - 6, bottom - height + 16, 3, height - 32, 2);
    ctx.fill();

    let cursor = bottom - height + 22;
    for (const line of shown) {
      drawText(ctx, line, x + width - 40, cursor, {
        size: 21,
        weight: 500,
        color: pal.ink,
        align: 'right',
        baseline: 'top',
      });
      cursor += 32;
    }
    ctx.restore();
    void project;
  }

  private drawProgress(
    spans: SceneSpan[],
    index: number,
    local: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const total = Math.max(0.001, spans[spans.length - 1].end);
    const elapsed = spans[index].start + local;
    const ratio = clamp(elapsed / total);
    ctx.save();
    ctx.fillStyle = hexToRgba(pal.ink, 0.1);
    ctx.fillRect(0, STAGE_H - 4, STAGE_W, 4);
    const grad = ctx.createLinearGradient(0, 0, STAGE_W, 0);
    grad.addColorStop(0, hexToRgba(accent, 0.3));
    grad.addColorStop(1, accent);
    ctx.fillStyle = grad;
    ctx.fillRect(STAGE_W * (1 - ratio), STAGE_H - 4, STAGE_W * ratio, 4);
    ctx.restore();
  }
}

function animateStatValue(raw: string, target: number, appear: number): string {
  if (!Number.isFinite(target) || target === 0) return raw;
  const eased = smoothstep(appear);
  const suffix = raw.replace(/[۰-۹0-9٬.,٫]/g, '').trim();
  const decimals = (raw.match(/٫|\.(?=\d)/g) ?? []).length ? 1 : 0;
  const value = target * eased;
  const rounded =
    decimals > 0 ? value.toFixed(1).replace('.', '٫') : Math.round(value).toString();
  const grouped = rounded.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return `${toFa(grouped)}${suffix ? ` ${suffix}` : ''}`;
}

export type { ProvinceData };
