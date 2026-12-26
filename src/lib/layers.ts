/**
 * لایه‌های صحنه (از ۱٫۹۹٫۰): هر صحنه مثل یک «اسلاید» رفتار می‌کند و هر چیزی که
 * روی آن می‌نشیند یک ردیف در تایم‌لاین همان صحنه دارد.
 *
 * پیش از این، زمان ورود کارت‌ها فقط از دو عدد کلی می‌آمد («تأخیر شروع» و
 * «فاصله‌ی بین‌شان») و برای جابه‌جا کردن تنها یک کارت باید به پنل تنظیمات
 * می‌رفتیم. حالا هر آیتم می‌تواند زمان شروع خودش را داشته باشد:
 * `scene.itemTiming[i]` — عدد = ثانیه از شروع صحنه، `null`/نبودن = همان
 * چیدمان خودکار قبلی.
 *
 * این فایل تنها منبع حقیقت است: هم پنل لایه‌ها و هم رندرر از همین توابع
 * استفاده می‌کنند، پس عددی که در نوار زمان می‌بینی دقیقاً همان چیزی است که
 * رندر می‌شود.
 */
import type { OverlayAnim, OverlayExit, OverlayItem, Scene } from '../types';
import { choreoDelay } from './anim';
import { isEnterEffect, isExitEffect } from './itemFx';
import { normalizeSpatial } from './spatial';
import { moveBullet } from './bulletCollections';

/** لایه‌ی قابل نمایش در تایم‌لاین صحنه */
export type LayerKind = 'map' | 'heading' | 'subtitle' | 'caption' | 'media' | 'item' | 'overlay';

export interface SceneLayer {
  /** شناسه‌ی پایدار برای React و برای نگه‌داشتن انتخاب */
  id: string;
  kind: LayerKind;
  /** جای لایه در فهرست همان نوع (۰-پایه) */
  index: number;
  /** برچسب کوتاه برای نوار زمان */
  label: string;
  /** زمان شروع (ثانیه از آغاز صحنه) */
  start: number;
  /** آیا کاربر می‌تواند زمانش را مستقیم روی نوار بکشد؟ */
  editable: boolean;
  /**
   * ردیفِ اول چه چیزی را نشان می‌دهد (۲٫۰٫۵۴):
   *  • `mapWindow` — پنجرهٔ نمایشِ نقشه (فقط صحنه‌های نقشه/زوم)
   *  • `scene` — خودِ صحنه؛ کشیدنِ نوارش زمانِ صحنه را کم/زیاد می‌کند
   */
  scope?: 'scene' | 'mapWindow';
  /** توضیح کوتاه: چرا قابل ویرایش نیست (برای tooltip) */
  hint?: string;
}

/**
 * بازه‌ی جابه‌جایی هر آیتم در پیکسل صحنه. پهن‌تر از بلوک «بدنه» است چون
 * جابه‌جایی یک کارت تا آن‌سوی صحنه هم معنا دارد.
 */
export const ITEM_OFFSET_LIMITS = { x: 780, y: { min: -280, max: 280 } } as const;

/** جابه‌جایی دستی یک آیتم (۰٬۰ یعنی جای خودکار) */
export function layerOffset(scene: Scene, index: number): { x: number; y: number } {
  const entry = scene.itemOffset?.[index];
  if (!entry || !Number.isFinite(entry.x) || !Number.isFinite(entry.y)) return { x: 0, y: 0 };
  return { x: entry.x, y: entry.y };
}

/** بزرگیِ یک آیتم روی صحنه (۲٫۱۳٫۰) — همان عددی که رندرر می‌خواند */
export function itemScaleOf(scene: Scene, index: number): number {
  const raw = scene.itemScale?.[index];
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 1;
  return Math.min(3, Math.max(0.3, value));
}

/** زاویهٔ چرخش هر آیتم، بر حسب درجه و حول مرکز همان آیتم. */
export function itemRotationOf(scene: Scene, index: number): number {
  const value = Number(scene.itemRotation?.[index]);
  return Number.isFinite(value) ? Math.min(180, Math.max(-180, value)) : 0;
}

/** نوشتنِ چرخش بدون از بین بردنِ مقادیر دیگر آیتم‌ها. */
export function withItemRotation(scene: Scene, index: number, rotation: number): Scene {
  const count = Math.max(index + 1, itemCount(scene), 1);
  const list: (number | null)[] = Array.from({ length: count }, (_, cursor) => {
    const value = Number(scene.itemRotation?.[cursor]);
    return Number.isFinite(value) && Math.abs(value) > 0.001
      ? Math.min(180, Math.max(-180, value))
      : null;
  });
  const tidy = Math.min(180, Math.max(-180, rotation));
  list[index] = Math.abs(tidy) < 0.001 ? null : Number(tidy.toFixed(2));
  return {
    ...scene,
    itemRotation: list.some((entry) => entry !== null) ? list : null,
  } as Scene;
}

/** نوشتنِ بزرگیِ یک آیتم؛ ۱ یعنی برگشتن به اندازهٔ عادی */
export function withItemScale(scene: Scene, index: number, scale: number): Scene {
  const count = Math.max(index + 1, itemCount(scene), 1);
  const list: (number | null)[] = Array.from({ length: count }, (_, i) => {
    const value = Number(scene.itemScale?.[i]);
    return Number.isFinite(value) && value > 0 ? Math.min(3, Math.max(0.3, value)) : null;
  });
  const tidy = Math.min(3, Math.max(0.3, scale));
  list[index] = Math.abs(tidy - 1) < 0.001 ? null : Number(tidy.toFixed(3));
  return { ...scene, itemScale: list.some((entry) => entry !== null) ? list : null };
}

/** ثبت/پاک‌کردن جابه‌جایی دستی یک آیتم با شناسهٔ عددی‌اش. */
export function withItemOffset(
  scene: Scene,
  itemIndex: number,
  offset: { x: number; y: number } | null,
): Scene {
  const count = Math.max(itemIndex + 1, itemCount(scene), 1);
  const list: ({ x: number; y: number } | null)[] = Array.from({ length: count }, (_, index) => {
    const entry = scene.itemOffset?.[index];
    return entry && Number.isFinite(entry.x) && Number.isFinite(entry.y) ? entry : null;
  });
  list[itemIndex] = offset
    ? {
        x: Math.round(Math.min(ITEM_OFFSET_LIMITS.x, Math.max(-ITEM_OFFSET_LIMITS.x, offset.x))),
        y: Math.round(
          Math.min(ITEM_OFFSET_LIMITS.y.max, Math.max(ITEM_OFFSET_LIMITS.y.min, offset.y)),
        ),
      }
    : null;
  return {
    ...scene,
    itemOffset: list.some((entry) => entry !== null) ? list : null,
  } as Scene;
}

/** ثبت/پاک‌کردن جابه‌جایی دستی یک آیتم */
export function withLayerOffset(
  scene: Scene,
  layer: SceneLayer,
  offset: { x: number; y: number } | null,
): Scene {
  if (layer.kind !== 'item') return scene;
  return withItemOffset(scene, layer.index, offset);
}

/** نرمال‌سازی جابه‌جایی آیتم‌ها هنگام بازخوانی پروژه */
export function normalizeItemOffset(input: unknown): ({ x: number; y: number } | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = input.map((entry) => {
    if (!entry || typeof entry !== 'object') return null;
    const raw = entry as { x?: unknown; y?: unknown };
    const x = Number(raw.x);
    const y = Number(raw.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
      x: Math.round(Math.min(ITEM_OFFSET_LIMITS.x, Math.max(-ITEM_OFFSET_LIMITS.x, x))),
      y: Math.round(
        Math.min(ITEM_OFFSET_LIMITS.y.max, Math.max(ITEM_OFFSET_LIMITS.y.min, y)),
      ),
    };
  });
  return out.some((entry) => entry !== null) ? out : null;
}

export const ITEM_TIMING_MAX = 600;
export const ITEM_TIMING_MIN = 0;
/** کوتاه‌ترین مدتِ نمایشِ یک آیتم (ثانیه) — ۲٫۰٫۴۷ */
export const ITEM_DURATION_MIN = 0.3;

/* ======================================================================
 * زمان‌بندیِ بخش‌های ثابتِ صحنه (۲٫۱٫۴)
 *
 * خواستهٔ کاربر: «عنوان و زیر عنوان و هر آنچه در صحنه هست در یک ردیف تایم‌لاین
 * بیاید و قابل جابجایی، زمان‌بندی و تغییر باشد». تا حالا ردیفِ عنوان و رسانه
 * فقط نمایشی بود. حالا هر کدام بستهٔ زمانیِ خودش را دارد و در
 * `scene.layerTiming` ذخیره می‌شود؛ رندرر هم همان بازه را اجرا می‌کند.
 * ====================================================================== */

/** شناسهٔ بخش‌های ثابتِ صحنه که در تایم‌لاین ردیف دارند */
export const PART_LAYER_IDS = ['heading', 'subtitle', 'media'] as const;
export type PartLayerId = (typeof PART_LAYER_IDS)[number];

/** زمانِ خودکارِ هر بخش، همان چیزی که رندرر از «ترتیب اجرا» می‌گیرد */
export function partLayerAutoStart(scene: Scene, id: PartLayerId): number {
  if (id === 'heading') return choreoDelay(scene.choreo, 'heading');
  if (id === 'subtitle') return choreoDelay(scene.choreo, 'heading') + 0.18;
  return choreoDelay(scene.choreo, 'media');
}

/** رکوردِ زمان دستیِ یک بخش (یا `null`) */
export function layerTimingEntry(
  scene: Scene,
  id: string,
): { start: number | null; duration: number | null } | null {
  const entry = scene.layerTiming?.[id];
  if (!entry) return null;
  const start = typeof entry.start === 'number' && Number.isFinite(entry.start) ? entry.start : null;
  const duration =
    typeof entry.duration === 'number' && Number.isFinite(entry.duration) ? entry.duration : null;
  if (start === null && duration === null) return null;
  return { start, duration };
}

/** نوشتنِ زمان یک بخش؛ `null` یعنی همان مقدار خودکار */
function writeLayerTiming(
  scene: Scene,
  id: PartLayerId,
  patch: { start?: number | null; duration?: number | null },
): Scene {
  const current = scene.layerTiming?.[id] ?? {};
  const nextEntry = {
    start: patch.start !== undefined ? patch.start : (current.start ?? null),
    duration: patch.duration !== undefined ? patch.duration : (current.duration ?? null),
  };
  const start =
    nextEntry.start === null || nextEntry.start === undefined
      ? null
      : Math.round(Math.min(ITEM_TIMING_MAX, Math.max(0, nextEntry.start)) * 100) / 100;
  const duration =
    nextEntry.duration === null || nextEntry.duration === undefined
      ? null
      : Math.round(
          Math.min(ITEM_TIMING_MAX, Math.max(ITEM_DURATION_MIN, nextEntry.duration)) * 100,
        ) / 100;
  const map: Record<string, { start: number | null; duration: number | null }> = {};
  Object.entries(scene.layerTiming ?? {}).forEach(([key, value]) => {
    if (!value) return;
    const writeStart = typeof value.start === 'number' && Number.isFinite(value.start) ? value.start : null;
    const writeDuration =
      typeof value.duration === 'number' && Number.isFinite(value.duration) ? value.duration : null;
    if (writeStart === null && writeDuration === null) return;
    map[key] = { start: writeStart, duration: writeDuration };
  });
  if (start === null && duration === null) delete map[id];
  else map[id] = { start, duration };
  return {
    ...scene,
    layerTiming: Object.keys(map).length ? map : null,
  } as Scene;
}

/** نرمال‌سازیِ زمان‌بندیِ بخش‌ها هنگام بازخوانی پروژه */
export function normalizeLayerTiming(
  input: unknown,
): Record<string, { start: number | null; duration: number | null }> | null {
  if (!input || typeof input !== 'object') return null;
  const out: Record<string, { start: number | null; duration: number | null }> = {};
  Object.entries(input as Record<string, unknown>).forEach(([key, raw]) => {
    if (!(PART_LAYER_IDS as readonly string[]).includes(key)) return;
    if (!raw || typeof raw !== 'object') return;
    const entry = raw as { start?: unknown; duration?: unknown };
    const start = Number(entry.start);
    const duration = Number(entry.duration);
    const nextStart =
      entry.start === null || entry.start === undefined || !Number.isFinite(start)
        ? null
        : Math.round(Math.min(ITEM_TIMING_MAX, Math.max(0, start)) * 100) / 100;
    const nextDuration =
      entry.duration === null || entry.duration === undefined || !Number.isFinite(duration)
        ? null
        : Math.round(
            Math.min(ITEM_TIMING_MAX, Math.max(ITEM_DURATION_MIN, duration)) * 100,
          ) / 100;
    if (nextStart === null && nextDuration === null) return;
    out[key] = { start: nextStart, duration: nextDuration };
  });
  return Object.keys(out).length ? out : null;
}

/**
 * ضریبِ نمایشِ یک بخش در ثانیهٔ `localTime`.
 * بدونِ تنظیمِ دستی همیشه ۱ است (رفتار نسخه‌های قبل)؛ با تنظیم، ورودِ نرم
 * (۰٫۳۵ ثانیه) و محوِ پایانی (۰٫۴۵ ثانیه) دارد تا پرش دیده نشود.
 */
export function partLayerAlpha(scene: Scene, id: PartLayerId, localTime: number): number {
  const entry = layerTimingEntry(scene, id);
  if (!entry) return 1;
  const start = entry.start ?? partLayerAutoStart(scene, id);
  const end =
    entry.duration !== null ? start + entry.duration : Math.max(start + ITEM_DURATION_MIN, scene.duration);
  if (localTime < start || localTime > end) return 0;
  const fadeIn = start <= 0.01 ? 1 : Math.min(1, (localTime - start) / 0.35);
  const remaining = end - localTime;
  const fadeOut = remaining >= Math.max(0.45, (end - start) * 0.2) ? 1 : Math.min(1, remaining / 0.45);
  return Math.max(0, Math.min(1, fadeIn * fadeOut));
}

/** نرمال‌سازی آرایهٔ مدتِ نمایشِ آیتم‌ها */
export function normalizeItemDuration(input: unknown): (number | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = input.map((entry) => {
    const value = Number(entry);
    if (entry === null || entry === undefined || !Number.isFinite(value)) return null;
    return Math.round(Math.min(ITEM_TIMING_MAX, Math.max(ITEM_DURATION_MIN, value)) * 100) / 100;
  });
  return out.some((entry) => entry !== null) ? out : null;
}

/**
 * مدتِ نمایشِ آیتم (۲٫۰٫۴۷): `null` یعنی تا پایانِ صحنه؛ وگرنه از شروعِ همان
 * آیتم به اندازهٔ همین عدد روی صفحه می‌ماند و بعد محو می‌شود.
 */
export function layerDurationAt(scene: Scene, index: number): number | null {
  const list = scene.itemDuration;
  if (!list || index < 0 || index >= list.length) return null;
  const value = list[index];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** مدتِ نهاییِ نمایشِ آیتم با احتسابِ پایانِ صحنه */
export function layerVisibleSeconds(
  scene: Scene,
  index: number,
  start: number,
  sceneDuration: number,
): number {
  const custom = layerDurationAt(scene, index);
  if (custom === null) return Math.max(0, sceneDuration - start);
  return Math.max(ITEM_DURATION_MIN, Math.min(custom, Math.max(0, sceneDuration - start)));
}

/** ثبت/پاک‌کردنِ مدتِ نمایشِ آیتم */
export function withLayerDurationAt(scene: Scene, index: number, duration: number | null): Scene {
  const count = Math.max(index + 1, itemCount(scene), 1);
  const list: (number | null)[] = Array.from({ length: count }, (_, position) => {
    const entry = scene.itemDuration?.[position];
    return typeof entry === 'number' && Number.isFinite(entry) ? entry : null;
  });
  list[index] =
    duration === null
      ? null
      : Math.round(
          Math.min(ITEM_TIMING_MAX, Math.max(ITEM_DURATION_MIN, duration)) * 100,
        ) / 100;
  return {
    ...scene,
    itemDuration: list.some((entry) => entry !== null) ? list : null,
  } as Scene;
}

/** نرمال‌سازی آرایه‌ی زمان آیتم‌ها؛ ورودی نامعتبر حذف می‌شود */
export function normalizeItemTiming(input: unknown): (number | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = input.map((entry) => {
    const value = Number(entry);
    if (entry === null || entry === undefined || !Number.isFinite(value)) return null;
    return Math.round(Math.min(ITEM_TIMING_MAX, Math.max(ITEM_TIMING_MIN, value)) * 100) / 100;
  });
  return out.some((entry) => entry !== null) ? out : null;
}

/** زمان شروع آیتم `index`، با احترام به تنظیم دستی */
export function layerStartAt(
  scene: Scene,
  index: number,
  auto: number,
): number {
  const list = scene.itemTiming;
  if (!list || index < 0 || index >= list.length) return auto;
  const value = list[index];
  return typeof value === 'number' && Number.isFinite(value) ? value : auto;
}

/** مقدار خام دستی (یا null) برای یک آیتم */
export function customStart(scene: Scene, index: number): number | null {
  const list = scene.itemTiming;
  if (!list) return null;
  const value = list[index];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * زمان شروع خودکار آیتم‌ها برای هر نوع صحنه — همان فرمول‌هایی که رندرر
 * استفاده می‌کند (پیش‌فرض‌ها، سقف‌ها و تأخیر «ترتیب اجرا»).
 */
export interface LayerOptions {
  /** ضرب پروژه برای زمان‌بندی قاب‌های گالری */
  bpm?: number;
}

export function autoItemStart(scene: Scene, index: number, options?: LayerOptions): number {
  const timing = autoTiming(scene, options);
  return timing.base + Math.max(0, index) * timing.stagger;
}

export function autoTiming(scene: Scene, options?: LayerOptions): { base: number; stagger: number } {
  const itemsDelay = choreoDelay(scene.choreo, 'items');
  const overlayDelay = choreoDelay(scene.choreo, 'overlays');
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  switch (scene.kind) {
    case 'bullets':
      return {
        base: clamp(scene.itemStart ?? 0.45, 0, 4) + itemsDelay,
        stagger: clamp(scene.itemStagger ?? 0.32, 0.05, 2),
      };
    case 'stats':
    case 'report':
      return {
        base: clamp(scene.itemStart ?? 0.4, 0, 4) + itemsDelay,
        stagger: clamp(scene.itemStagger ?? 0.18, 0.05, 2),
      };
    case 'table':
      return {
        base: clamp(scene.itemStart ?? 0.3, 0, 3),
        stagger: clamp(scene.itemStagger ?? 0.16, 0.03, 0.6),
      };
    case 'board':
      return {
        base: clamp(scene.itemStart ?? 0.35, 0, 4) + itemsDelay,
        stagger: clamp(scene.itemStagger ?? 0.16, 0.05, 1),
      };
    case 'spatial':
      return spatialTimingStart(scene);
    case 'gallery': {
      const gallery = scene.gallery;
      const beat = Math.max(0.1, Number(gallery?.beat) || 0.6);
      const free = gallery?.free;
      if (free) {
        const bpm = Math.min(200, Math.max(40, options?.bpm ?? 96));
        const pulse = Math.min(2, Math.max(0, free.pulse ?? 0.35));
        return { base: 0, stagger: pulse * (60 / bpm) };
      }
      return { base: 0, stagger: beat * 0.35 };
    }
    default:
      return { base: clamp(scene.itemStart ?? 0.35, 0, 4), stagger: 0.3 };
  }
}

/** زمان‌بندی آیتم‌های صحنه‌ی سه‌بعدی (هم‌خوان با spatialTiming) */
function spatialTimingStart(scene: Scene): { base: number; stagger: number } {
  if (scene.kind !== 'spatial') return { base: 0.35, stagger: 0.3 };
  const data = normalizeSpatial(scene.spatial);
  const count = Math.max(1, data.items.length);
  const start = 0.35;
  const enter = 0.6;
  const room = Math.max(0.6, scene.duration - start - enter - 0.4);
  const stagger = count > 1 ? Math.min(data.stagger, room / (count - 1)) : data.stagger;
  return { base: start, stagger };
}

/** زمان شروع نهایی آیتم i در صحنه (تنظیم دستی یا خودکار) */
export function sceneItemStart(scene: Scene, index: number, options?: LayerOptions): number {
  return layerStartAt(scene, index, autoItemStart(scene, index, options));
}

/**
 * فقط این نوع صحنه‌ها زمان ورود تک‌تک آیتم‌ها را مستقیم می‌خوانند. بقیه
 * (نمودار، چارت سازمانی، شبکه‌ی اجتماعی) با ریتم/پیشرفت صحنه جلو می‌روند و
 * ردیف‌هایشان در نوار زمان فقط نمایشی است.
 */
/**
 * آیتم‌هایی که می‌شود جایشان را روی صحنه کشید. ردیف جدول داخل کارت جدول
 * چیده می‌شود و جابه‌جایی آزاد قاب را می‌شکند، پس عمداً این‌جا نیست.
 */
export const MOVABLE_ITEM_KINDS = new Set<Scene['kind']>(['bullets', 'stats', 'board']);

const EDITABLE_ITEM_KINDS = new Set<Scene['kind']>([
  'bullets',
  'stats',
  'table',
  'spatial',
  'board',
  'gallery',
]);

/** عنوان کوتاه و خوانا برای یک آیتم روی نوار زمان */
function clip(text: string, max = 34): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function itemLabels(scene: Scene): string[] {
  switch (scene.kind) {
    case 'bullets':
      return scene.bullets.map((bullet) => clip(bullet));
    case 'stats':
      return scene.stats.map((stat) => clip(stat.label || stat.value));
    case 'report':
      return (scene.report?.items ?? []).map((item) => clip(item.text));
    case 'table':
      return (scene.table?.rows ?? []).map((row, index) => clip(row[0] || `ردیف ${index + 1}`));
    case 'spatial':
      return normalizeSpatial(scene.spatial).items.map((item) =>
        clip(item.title || item.value || ''),
      );
    case 'board':
      return (scene.elements ?? []).map((widget) => clip(widget.title || widget.kind));
    case 'gallery':
      return (scene.gallery?.mediaIds ?? []).map((_, index) => `قاب ${index + 1}`);
    case 'chart':
      return (scene.chart?.items ?? []).map((item) => clip(item.label));
    case 'org':
      return (scene.org?.nodes ?? []).map((node) => clip(node.title));
    case 'social':
      return [clip(scene.social?.handle || 'کارت شبکه‌ی اجتماعی')];
    default:
      return [];
  }
}

/**
 * جابه‌جاییِ یک آیتم به جای index دیگر (۲٫۱٫۴).
 *
 * خواستهٔ کاربر: «با درگ انجام بشه» — کارت را روی بوم بگیر و روی کارتِ دیگر
 * رها کن تا ترتیبِ نمایششان عوض شود. چون جابه‌جاییِ دستیِ همان کارت هم ثبت
 * شده است، آفستِ دو جای درگیر پاک می‌شود تا هر دو سرِ جای تازه بنشینند.
 */
export function reorderSceneItems(scene: Scene, from: number, to: number): Scene {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) return scene;
  const move = <T,>(list: T[]): T[] => {
    if (from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
    const next = [...list];
    const [picked] = next.splice(from, 1);
    next.splice(to, 0, picked);
    return next;
  };
  const clearOffsets = (target: Scene): Scene => {
    if (!target.itemOffset) return target;
    const list = [...target.itemOffset];
    if (from < list.length) list[from] = null;
    if (to < list.length) list[to] = null;
    return { ...target, itemOffset: list.some((entry) => entry !== null) ? list : null } as Scene;
  };
  switch (scene.kind) {
    case 'bullets': {
      if (from < 0 || to < 0 || from >= scene.bullets.length || to >= scene.bullets.length) return scene;
      // Clear the two dragged items before the stable-ID remap.  Clearing
      // afterward by index would erase unrelated items' offsets.
      const cleared = scene.itemOffset
        ? {
            ...scene,
            itemOffset: scene.itemOffset.map((entry, index) => index === from || index === to ? null : entry),
          }
        : scene;
      return moveBullet(cleared, from, to);
    }
    case 'stats':
      return clearOffsets({ ...scene, stats: move(scene.stats) } as Scene);
    case 'report':
      return {
        ...scene,
        report: { ...scene.report, items: move(scene.report?.items ?? []) },
      } as Scene;
    case 'table':
      return {
        ...scene,
        table: { ...scene.table, rows: move(scene.table?.rows ?? []) },
      } as Scene;
    case 'spatial': {
      const spatial = normalizeSpatial(scene.spatial);
      return clearOffsets({
        ...scene,
        spatial: { ...spatial, items: move(spatial.items) },
      } as Scene);
    }
    case 'board':
      return clearOffsets({ ...scene, elements: move(scene.elements ?? []) } as Scene);
    case 'gallery':
      return {
        ...scene,
        gallery: { ...scene.gallery, mediaIds: move(scene.gallery?.mediaIds ?? []) },
      } as Scene;
    case 'chart':
      return {
        ...scene,
        chart: { ...scene.chart, items: move(scene.chart?.items ?? []) },
      } as Scene;
    case 'org':
      return {
        ...scene,
        org: { ...scene.org, nodes: move(scene.org?.nodes ?? []) },
      } as Scene;
    default:
      return scene;
  }
}

/** آیتم‌های این صحنه چند تا هستند؟ */
export function itemCount(scene: Scene): number {
  return itemLabels(scene).length;
}

/* ======================================================================
 * پنجرهٔ «کلِ نقشه» (۲٫۰٫۴۹)
 *
 * خواستهٔ کاربر: «کل نقشه و نقاط و توقف و هرچه در نقشه انجام دادیم بعنوان یک
 * آیتم در نظر گرفته شود و در لاینِ اول بتوانم با جلو و عقب بردنش زمانِ نمایش
 * در صحنه را تنظیم کنم». پس نقشه هم یک «آیتم» با شروع و مدت است، نه پس‌زمینهٔ
 * ثابت: بیرونِ پنجره چیزی از نقشه/مسیر/توقف دیده نمی‌شود و کلِ انیمیشنِ دوربین
 * داخل همان بازه می‌گذرد.
 * ====================================================================== */
export const MAP_WINDOW_MIN = 0.6;

/** پنجرهٔ نقشه؛ خالی = کل صحنه */
export function sceneWindow(
  scene: Scene,
  sceneDuration?: number,
): { start: number; duration: number } {
  const total = Math.max(0.3, Number(sceneDuration ?? scene.duration) || 0.3);
  const raw = scene.mapWindow;
  if (!raw || !Number.isFinite(raw.start) || !Number.isFinite(raw.duration)) {
    return { start: 0, duration: total };
  }
  const start = Math.min(Math.max(0, total - MAP_WINDOW_MIN), Math.max(0, raw.start));
  const duration = Math.min(
    Math.max(MAP_WINDOW_MIN, raw.duration),
    Math.max(MAP_WINDOW_MIN, total - start),
  );
  return { start, duration };
}

/** ثبت/تغییر پنجرهٔ نقشه؛ `{start: 0, duration: total}` یعنی «کل صحنه» و پاک می‌شود */
export function withSceneWindow(
  scene: Scene,
  patch: { start?: number; duration?: number },
  sceneDuration?: number,
): Scene {
  const total = Math.max(0.3, Number(sceneDuration ?? scene.duration) || 0.3);
  const current = sceneWindow(scene, total);
  const start = Math.min(
    Math.max(0, total - MAP_WINDOW_MIN),
    Math.max(0, Number(patch.start ?? current.start) || 0),
  );
  const duration = Math.min(
    Math.max(MAP_WINDOW_MIN, total - start),
    Math.max(MAP_WINDOW_MIN, Number(patch.duration ?? current.duration) || MAP_WINDOW_MIN),
  );
  const plain = start <= 0.01 && duration >= total - 0.02;
  return {
    ...scene,
    mapWindow: plain
      ? null
      : {
          start: Math.round(start * 100) / 100,
          duration: Math.round(duration * 100) / 100,
        },
  } as Scene;
}

/* ======================================================================
 * زمانِ خودِ صحنه از روی ردیفِ اول (۲٫۰٫۵۴)
 * ====================================================================== */

/** کوتاه‌ترین و بلندترین زمانِ صحنه (ثانیه) */
export const SCENE_DURATION_MIN = 1;
export const SCENE_DURATION_MAX = 600;

/**
 * زمانِ صحنه را مستقیم تنظیم می‌کند (کشیدنِ نوارِ ردیف یا فیلدِ عددی).
 * `autoDuration` خاموش می‌شود، وگرنه با هر بازمحاسبهٔ نریشن مقدارِ کاربر
 * دوباره به عددِ خودکار برمی‌گشت — همان الگویی که در ایرادهای قبلی هم دیده شد.
 */
export function withSceneDurationValue(scene: Scene, duration: number): Scene {
  const value = Math.round(
    Math.min(SCENE_DURATION_MAX, Math.max(SCENE_DURATION_MIN, duration)) * 10,
  ) / 10;
  return { ...scene, duration: value, autoDuration: false } as Scene;
}

/** برگشتِ زمانِ صحنه به «هم‌اندازهٔ نریشن» */
export function withSceneAutoDuration(scene: Scene): Scene {
  return { ...scene, autoDuration: true } as Scene;
}

/** آیا زمان‌بندیِ نقشه دستی است؟ */
export function hasCustomWindow(scene: Scene): boolean {
  return Boolean(scene.mapWindow);
}

/* ======================================================================
 * زمان‌بندیِ المان‌های رویدادی (۲٫۰٫۴۹)
 *
 * هر المان (کالاوت، حلقه، چت، تایمر، آدمک) مثل یک آیتم، شروع و مدتِ خودش را
 * دارد و روی نوارِ زمان با کشیدنِ افقی جابه‌جا می‌شود.
 * ====================================================================== */
export function overlayAutoStart(scene: Scene, index: number): number {
  const base = choreoDelay(scene.choreo, 'overlays') + (scene.itemStart ?? 0.35);
  const stagger = Math.max(0.15, Math.min(1.2, scene.itemStagger ?? 0.4));
  return base + Math.max(0, index) * stagger;
}

/** زمانِ ورودِ المان: دستی (`item.start`) یا خودکار */
export function overlayStart(scene: Scene, index: number): number {
  const item = scene.overlays?.[index] as OverlayItem | undefined;
  const manual = item?.start;
  if (typeof manual === 'number' && Number.isFinite(manual)) {
    return Math.max(0, manual);
  }
  return overlayAutoStart(scene, index);
}

/** مدتِ نمایشِ المان؛ `null` = تا پایانِ صحنه */
export function overlayDurationAt(scene: Scene, index: number): number | null {
  const item = scene.overlays?.[index] as OverlayItem | undefined;
  const value = item?.duration;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0.1, value) : null;
}

/** مدتِ نمایشِ المان با احتسابِ پایانِ صحنه */
export function overlayVisibleSeconds(
  scene: Scene,
  index: number,
  start: number,
  sceneDuration: number,
): number {
  const custom = overlayDurationAt(scene, index);
  const room = Math.max(0.2, sceneDuration - start);
  if (custom === null) return room;
  return Math.max(0.2, Math.min(custom, room));
}

/** ثبتِ تغییرِ یک المان (متن، جا، اندازه، انیمیشن، زمان…) */
export function withOverlayPatch(
  scene: Scene,
  index: number,
  patch: Partial<OverlayItem>,
): Scene {
  const list = [...(scene.overlays ?? [])];
  const item = list[index];
  if (!item) return scene;
  list[index] = { ...item, ...patch };
  return { ...scene, overlays: list } as Scene;
}

/** زمانِ دستیِ یک المان؛ `null` = برگشت به چیدمان خودکار */
export function withOverlayStart(scene: Scene, index: number, start: number | null): Scene {
  return withOverlayPatch(scene, index, {
    start:
      start === null
        ? null
        : Math.round(Math.min(ITEM_TIMING_MAX, Math.max(ITEM_TIMING_MIN, start)) * 100) / 100,
  });
}

/** مدتِ نمایشِ یک المان؛ `null` = تا پایانِ صحنه */
export function withOverlayDuration(scene: Scene, index: number, duration: number | null): Scene {
  return withOverlayPatch(scene, index, {
    duration:
      duration === null
        ? null
        : Math.round(
            Math.min(ITEM_TIMING_MAX, Math.max(ITEM_DURATION_MIN, duration)) * 100,
          ) / 100,
  });
}

/**
 * شروعِ هر لایه — تنها منبعِ حقیقت برای نوار زمان، ویرایشگرِ لایه و رندرر.
 * `sceneDuration` را می‌دهیم چون دامنهٔ صحنه گاهی از spans می‌آید (گرد‌شده).
 */
export function layerStart(scene: Scene, layer: SceneLayer, sceneDuration?: number): number {
  switch (layer.kind) {
    case 'item':
      return sceneItemStart(scene, layer.index);
    case 'map':
      return layer.scope === 'scene' ? 0 : sceneWindow(scene, sceneDuration).start;
    case 'overlay':
      return overlayStart(scene, layer.index);
    case 'heading':
    case 'subtitle':
    case 'media': {
      /**
       * بخش‌های ثابتِ صحنه هم زمان دستی دارند (۲٫۱٫۴): ردیفِ عنوان/زیرعنوان/
       * رسانه در تایم‌لاین کشیدنی است و همان عدد، همان چیزی است که رندرر
       * اجرا می‌کند.
       */
      const entry = layerTimingEntry(scene, layer.id);
      return entry?.start ?? layer.start;
    }
    default:
      return layer.start;
  }
}

/** آیا زمانِ این لایه دستی است؟ */
export function layerHasCustomTiming(scene: Scene, layer: SceneLayer): boolean {
  if (layer.kind === 'item') return customStart(scene, layer.index) !== null;
  if (layer.kind === 'overlay') {
    const item = scene.overlays?.[layer.index] as OverlayItem | undefined;
    return typeof item?.start === 'number';
  }
  if (layer.kind === 'map') {
    return layer.scope === 'scene' ? !scene.autoDuration : hasCustomWindow(scene);
  }
  if (layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media') {
    const entry = layerTimingEntry(scene, layer.id);
    return entry !== null && entry.start !== null;
  }
  return false;
}

/** مدتِ نمایشِ لایه؛ `null` = تا پایانِ صحنه */
export function layerCustomDuration(scene: Scene, layer: SceneLayer): number | null {
  if (layer.kind === 'item') return layerDurationAt(scene, layer.index);
  if (layer.kind === 'overlay') return overlayDurationAt(scene, layer.index);
  if (layer.kind === 'map') {
    /** مدتِ خودِ صحنه «دستی» نیست؛ خودش همان مدتِ صحنه است */
    if (layer.scope === 'scene') return null;
    return scene.mapWindow ? sceneWindow(scene).duration : null;
  }
  if (layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media') {
    return layerTimingEntry(scene, layer.id)?.duration ?? null;
  }
  return null;
}

/** مدتِ نهاییِ نمایشِ لایه با احتسابِ پایانِ صحنه */
export function layerVisible(
  scene: Scene,
  layer: SceneLayer,
  sceneDuration: number,
): number {
  const start = layerStart(scene, layer, sceneDuration);
  if (layer.kind === 'map') {
    if (layer.scope === 'scene') return Math.max(0.2, sceneDuration);
    return Math.max(0.2, sceneWindow(scene, sceneDuration).duration);
  }
  if (layer.kind === 'overlay') {
    return overlayVisibleSeconds(scene, layer.index, start, sceneDuration);
  }
  if (layer.kind === 'item') {
    return layerVisibleSeconds(scene, layer.index, start, sceneDuration);
  }
  if (layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media') {
    const custom = layerTimingEntry(scene, layer.id)?.duration ?? null;
    if (custom === null) return Math.max(0.2, sceneDuration - start);
    return Math.max(0.2, Math.min(custom, Math.max(0.2, sceneDuration - start)));
  }
  return Math.max(0.2, sceneDuration - start);
}

/**
 * فهرست لایه‌های یک صحنه، به همان ترتیبی که روی صحنه دیده می‌شوند.
 * برای صحنه‌های نقشه‌ای، ردیفِ اول «کل نقشه» است (خواستهٔ ۲٫۰٫۴۹)؛ بعد
 * المان‌های اضافه‌شده (کالاوت، نمودار، هر چیز دیگر) و در آخر عنوان/رسانه.
 */
export function sceneLayers(scene: Scene, options?: LayerOptions): SceneLayer[] {
  const layers: SceneLayer[] = [];
  /**
   * ردیفِ اولِ همیشگی (۲٫۰٫۴۹): خودِ صحنه. در صحنه‌های نقشه‌ای این ردیف «کل
   * نقشه با نقاط و توقف‌ها» است و جابه‌جایی‌اش پنجرهٔ نمایشِ نقشه را عوض
   * می‌کند؛ در بقیهٔ صحنه‌ها فقط برای انتخاب است.
   */
  const isMapScene = scene.kind === 'map' || scene.kind === 'focus';
  const win = sceneWindow(scene);
  layers.push({
    id: 'stage',
    kind: 'map',
    index: 0,
    label: isMapScene ? 'کلِ نقشه (مسیر و توقف‌ها)' : `کلِ صحنه · ${scene.title?.trim() || ''}`.trim(),
    start: isMapScene ? win.start : 0,
    /**
     * ردیفِ اول حالا در **همهٔ** صحنه‌ها قابلِ کشیدن است (۲٫۰٫۵۴). ایرادِ
     * کاربر: «در ردیفِ اول کل صحنه اضافه شده که نمی‌توان آن را جابه‌جا کرد و با
     * کلیک روی آن تنظیماتش باز نمی‌شود، اما المان‌های ردیف‌های بعد این
     * قابلیت را دارند». در صحنهٔ نقشه‌ای، کشیدن طولِ پنجرهٔ نقشه را عوض می‌کند و
     * در بقیهٔ صحنه‌ها زمانِ خودِ صحنه را کم/زیاد می‌کند.
     */
    editable: true,
    scope: isMapScene ? 'mapWindow' : 'scene',
    hint: isMapScene
      ? 'این یک آیتم است: با کشیدنِ افقی، زمانِ نمایشِ نقشه در صحنه را جابه‌جا کن و با لبهٔ پایان، مدت را.'
      : 'نوارِ این ردیف خودِ صحنه است: افقی بکش تا زمانِ صحنه کم/زیاد شود.',
  });
  const mediaStart = choreoDelay(scene.choreo, 'media');
  if (hasMedia(scene)) {
    layers.push({
      id: 'media',
      kind: 'media',
      index: 0,
      label: 'رسانه / تصویر',
      start: mediaStart,
      editable: false,
      hint: 'زمان تصویر از «ترتیب اجرای اجزا» می‌آید.',
    });
  }
  /**
   * المان‌های اضافه‌شده (کالاوت، نمودار، هر چیز دیگر) در ردیف‌های بعدی و
   * **قابل کشیدن** هستند — خواستهٔ ۲٫۰٫۴۹: «ردیف دوم تایم‌لاین قرار گیرد و
   * بتوانم با جلو و عقب بردنش زمان نمایش در صحنه را تنظیم کنم».
   */
  (scene.overlays ?? []).forEach((overlay, index) => {
    layers.push({
      id: `overlay-${overlay.id ?? index}`,
      kind: 'overlay',
      index,
      label: overlay.title?.trim() || 'المان رویدادی',
      start: overlayStart(scene, index),
      editable: true,
      hint: 'روی نوار بکش تا زمانِ ورودش عوض شود؛ لبهٔ پایان = مدتِ نمایش.',
    });
  });
  const labels = itemLabels(scene);
  const editable = EDITABLE_ITEM_KINDS.has(scene.kind);
  labels.forEach((label, index) => {
    layers.push({
      id: `item-${index}`,
      kind: 'item',
      index,
      label: label || `آیتم ${index + 1}`,
      start: sceneItemStart(scene, index, options),
      editable,
      hint: editable
        ? 'روی نوار بکش تا زمان ورودش عوض شود.'
        : 'این صحنه با ریتم/پیشرفت خودش جلو می‌رود؛ ردیف فقط برای انتخاب است.',
    });
  });
  /**
   * عنوانِ صحنه در صحنه‌های نقشه‌ای ردیفِ جدا نمی‌گیرد (۲٫۰٫۵۰): خواستهٔ کاربر
   * «کل نقشه و تنظیماتش در یک ردیف باشد و نقاطِ مبدأ/مقصد و توقف‌ها در
   * تایم‌لاین نیایند». پس برای نقشه/زوم محله فقط یک ردیف (خودِ نقشه) و بعد
   * المان‌های اضافه‌شده می‌ماند.
   */
  if (!isMapScene) {
    /**
     * عنوان و زیرعنوان هر کدام ردیفِ خودشان را دارند و کشیدنی‌اند (۲٫۱٫۴) —
     * خواستهٔ کاربر: «عنوان و زیر عنوان و هر آنچه در صحنه هست در یک ردیف
     * تایم‌لاین بیاید و قابل جابجایی، زمان‌بندی و تغییر باشد».
     */
    const headingStart = choreoDelay(scene.choreo, 'heading');
    layers.push({
      id: 'heading',
      kind: 'heading',
      index: 0,
      label: scene.title?.trim() || 'عنوان صحنه',
      start: layerTimingEntry(scene, 'heading')?.start ?? headingStart,
      editable: true,
      hint: 'روی نوار بکش تا زمانِ آمدنِ عنوان عوض شود؛ لبهٔ پایان = مدتِ نمایش.',
    });
    if (scene.subtitle?.trim()) {
      layers.push({
        id: 'subtitle',
        kind: 'subtitle',
        index: 0,
        label: scene.subtitle.trim(),
        start: layerTimingEntry(scene, 'subtitle')?.start ?? headingStart + 0.18,
        editable: true,
        hint: 'زیرعنوان زمانِ خودش را دارد؛ روی نوار بکش یا از کارتِ همین ردیف تنظیم کن.',
      });
    }
  }
  /**
   * کادرِ زیرنویس (۲٫۱۵٫۰) — خواستهٔ کاربر: «کادر متن زیرنویس نیز قابل انتخاب
   * باشد». زیرنویس با نریشنِ همان صحنه جلو می‌رود، پس ردیفش کشیدنی نیست؛ فقط
   * انتخاب و پرش به لحظهٔ نمایشش را می‌دهد و تنظیماتش (متن/استایل/افکت) در پنل.
   */
  if (!scene.narrationOff && (scene.narration ?? '').trim()) {
    layers.push({
      id: 'caption',
      kind: 'caption',
      index: 0,
      label: 'کادرِ زیرنویس',
      start: 0.5,
      editable: false,
      hint: 'زیرنویس با نریشنِ صحنه جلو می‌رود؛ کلیک = پرش به همان لحظه و باز شدن تنظیماتش.',
    });
  }
  return layers;
}

function hasMedia(scene: Scene): boolean {
  switch (scene.kind) {
    case 'gallery':
      return (scene.gallery?.mediaIds ?? []).length > 0;
    case 'highlight':
      return Boolean(scene.highlight?.mediaId);
    case 'social':
      return Boolean(scene.social?.imageId);
    case 'clip':
      return Boolean(scene.clip?.mediaId);
    default:
      return false;
  }
}

/** ثبت زمان دستی برای یک آیتم؛ `null` یعنی برگشتن به چیدمان خودکار */
export function withLayerStart(
  scene: Scene,
  layer: SceneLayer,
  start: number | null,
  sceneDuration?: number,
): Scene {
  /**
   * سه نوع لایه زمانِ آزاد دارند (۲٫۰٫۴۹): آیتم‌های معمولی، المان‌های اضافه‌شده
   * و خودِ نقشه. بقیه (عنوان/رسانه) از ترتیب اجرا می‌آیند.
   */
  if (layer.kind === 'overlay') return withOverlayStart(scene, layer.index, start);
  /** زیرنویس زمانِ مستقل ندارد؛ با نریشن جلو می‌رود (۲٫۱۵٫۰) */
  if (layer.kind === 'caption') return scene;
  if (layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media') {
    return writeLayerTiming(scene, layer.id as PartLayerId, { start });
  }
  if (layer.kind === 'map') {
    if (start === null) return { ...scene, mapWindow: null } as Scene;
    return withSceneWindow(scene, { start }, sceneDuration);
  }
  if (layer.kind !== 'item') return scene;
  const count = Math.max(layer.index + 1, itemCount(scene), 1);
  const list: (number | null)[] = Array.from({ length: count }, (_, index) => {
    const existing = scene.itemTiming?.[index];
    return typeof existing === 'number' ? existing : null;
  });
  list[layer.index] =
    start === null ? null : Math.round(Math.min(ITEM_TIMING_MAX, Math.max(ITEM_TIMING_MIN, start)) * 100) / 100;
  const next = { ...scene, itemTiming: list.some((entry) => entry !== null) ? list : null };
  return next as Scene;
}

/**
 * مدتِ نمایشِ یک لایه از راهِ نوار زمان (۲٫۰٫۴۹): برای آیتم‌ها آرایهٔ
 * `itemDuration`، برای المان‌ها خودِ المان و برای نقشه پنجرهٔ نقشه.
 */
export function withLayerDuration(
  scene: Scene,
  layer: SceneLayer,
  duration: number | null,
  sceneDuration?: number,
): Scene {
  if (layer.kind === 'overlay') return withOverlayDuration(scene, layer.index, duration);
  if (layer.kind === 'caption') return scene;
  if (layer.kind === 'heading' || layer.kind === 'subtitle' || layer.kind === 'media') {
    return writeLayerTiming(scene, layer.id as PartLayerId, { duration });
  }
  if (layer.kind === 'map') {
    if (duration === null) return { ...scene, mapWindow: null } as Scene;
    return withSceneWindow(scene, { duration }, sceneDuration);
  }
  return withLayerDurationAt(scene, layer.index, duration);
}

/* ======================================================================
 * افکتِ ورود/خروجِ هر آیتم (۲٫۰٫۵۳)
 *
 * خواستهٔ کاربر: «همین کاتالوگِ ورود/خروج برای کارت‌های خودِ صحنه هم جداگانه
 * تنظیم شود». دو آرایه هم‌تراز با `itemTiming`/`itemDuration`: هر خانه افکتِ
 * همان آیتم است و `null` یعنی همان رفتارِ خودکارِ قبلی، تا پروژه‌های قدیمی
 * عیناً مثل قبل دیده شوند.
 * ====================================================================== */

/** افکتِ ورودِ آیتم؛ `null` = رفتارِ خودکار */
export function itemEnterAt(scene: Scene, index: number): OverlayAnim | null {
  const value = scene.itemAnim?.[index];
  return isEnterEffect(value) ? value : null;
}

/** افکتِ خروجِ آیتم؛ `null` = محوِ سادهٔ پایانِ مدت */
export function itemExitAt(scene: Scene, index: number): OverlayExit | null {
  const value = scene.itemExit?.[index];
  return isExitEffect(value) ? value : null;
}

/** ثبت/پاک‌کردنِ افکتِ یک آیتم (هم‌تراز با تعدادِ آیتم‌های صحنه) */
export function withItemFx(
  scene: Scene,
  index: number,
  patch: { enter?: OverlayAnim | null; exit?: OverlayExit | null },
): Scene {
  const count = Math.max(index + 1, itemCount(scene), 1);
  const list = <T,>(source: readonly (T | null)[] | null | undefined): (T | null)[] =>
    Array.from({ length: count }, (_, cursor) => source?.[cursor] ?? null);
  const next = { ...scene } as Scene;
  if ('enter' in patch) {
    const anim = list<OverlayAnim>(scene.itemAnim);
    anim[index] = isEnterEffect(patch.enter) ? patch.enter : null;
    next.itemAnim = anim.some((entry) => entry !== null) ? anim : null;
  }
  if ('exit' in patch) {
    const exit = list<OverlayExit>(scene.itemExit);
    exit[index] = isExitEffect(patch.exit) ? patch.exit : null;
    next.itemExit = exit.some((entry) => entry !== null) ? exit : null;
  }
  return next;
}

/** نرمال‌سازیِ آرایهٔ افکتِ ورود (فایلِ پروژهٔ دستی/قدیمی نشکند) */
export function normalizeItemAnim(input: unknown): (OverlayAnim | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = input.map((entry) => (isEnterEffect(entry) ? entry : null));
  return out.some((entry) => entry !== null) ? out : null;
}

/** نرمال‌سازیِ آرایهٔ افکتِ خروج */
export function normalizeItemExit(input: unknown): (OverlayExit | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = input.map((entry) => (isExitEffect(entry) ? entry : null));
  return out.some((entry) => entry !== null) ? out : null;
}

/** نرمال‌سازی فهرست آیتم‌های قفل‌شده */
export function normalizeItemLock(input: unknown, count = Infinity): number[] | null {
  if (!Array.isArray(input)) return null;
  const out: number[] = [];
  input.forEach((entry) => {
    const value = Number(entry);
    if (!Number.isInteger(value) || value < 0 || value >= count) return;
    if (!out.includes(value)) out.push(value);
  });
  return out.length ? out.sort((a, b) => a - b) : null;
}

/** آیا این آیتم روی بوم قفل است؟ */
export function isItemLocked(scene: Scene, index: number): boolean {
  return Boolean(scene.itemLock?.includes(index));
}

/** قفل/بازکردن یک آیتم */
export function withItemLock(scene: Scene, index: number, locked: boolean): Scene {
  const current = (scene.itemLock ?? []).filter((entry) => entry !== index);
  const next = locked ? [...current, index] : current;
  return { ...scene, itemLock: next.length ? next.sort((a, b) => a - b) : null } as Scene;
}

/**
 * قفل‌کردن موقعیت همه‌ی آیتم‌هایی که جابه‌جایی دستی دارند (از ۱٫۹۹٫۶).
 * قفل فقط مکانی است؛ زمان ورود از نوار لایه‌ها همچنان آزاد می‌ماند.
 */
export function lockCustomOffsets(scene: Scene): Scene {
  const offsets = normalizeItemOffset(scene.itemOffset);
  if (!offsets) return scene;
  const moved = offsets
    .map((entry, index) =>
      entry && (Math.abs(entry.x) > 0.5 || Math.abs(entry.y) > 0.5) ? index : -1,
    )
    .filter((index) => index >= 0);
  if (!moved.length) return scene;
  const merged = [...new Set([...(scene.itemLock ?? []), ...moved])].sort((a, b) => a - b);
  return { ...scene, itemLock: merged } as Scene;
}

/** آیا این صحنه جابه‌جایی دستی دارد؟ */
export function hasCustomOffset(scene: Scene): boolean {
  return Boolean(
    scene.itemOffset?.some(
      (entry) => entry && (Math.abs(entry.x) > 0.5 || Math.abs(entry.y) > 0.5),
    ),
  );
}

/** پاک‌کردن همه‌ی جابه‌جایی‌های دستی این صحنه */
export function clearLayerOffsets(scene: Scene): Scene {
  return { ...scene, itemOffset: null } as Scene;
}

/** پاک‌کردن همه‌ی زمان‌های دستی این صحنه */
export function clearLayerTiming(scene: Scene): Scene {
  return { ...scene, itemTiming: null } as Scene;
}

/** آیا این صحنه زمان دستی دارد؟ */
export function hasCustomTiming(scene: Scene): boolean {
  return Boolean(scene.itemTiming?.some((entry) => typeof entry === 'number'));
}
