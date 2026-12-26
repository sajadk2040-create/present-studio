/**
 * مدل و موتورِ Card Builder.
 *
 * این ماژول عمداً بدون DOM و بدون رندرر است: همان `sampleMotion` را ویرایشگر،
 * پیش‌نمایش و رندرر خروجی صدا می‌کنند. هندسه‌ها normalized هستند (۰ تا ۱
 * نسبت به قاب/کارت)، بنابراین یک قالب بین ۱۶:۹، ۱:۱ و ۹:۱۶ بدون کپیِ تصویر
 * جابه‌جا می‌شود. زاویه‌ها درجه و `depth`/`pivot.z` نسبت به ضلع کوچک‌تر قاب
 * هستند.
 */
import type {
  BuilderCard,
  CardAspect,
  CardBlock,
  CardBlockKind,
  CardBlockOverride,
  CardBuilderData,
  CardCornerRadii,
  CardCollectionTransition,
  CardMotionEasing,
  CardMotionKeyframe,
  CardMotionLoop,
  CardMotionLoopMode,
  CardMotionProperty,
  CardMotionTrack,
  CardMotionValue,
  CardPoint,
  CardRect,
  CardReusableItem,
  CardShapeKind,
  CardShapeSpec,
  CardShapeValue,
  CardTemplate,
  CardTransform3D,
  CardTransformOverride,
  CardVec3,
  CardVisualState,
  GlyphName,
  MediaItem,
} from '../types';
import {
  accentHarmony,
  buildPalette,
  luminance,
  mixHex,
  readableOn,
} from './themes';
import {
  defaultChartData,
  defaultProgressData,
  defaultRadioData,
  defaultTableData,
  defaultToggleData,
  hasSubpart,
  normalizeChartData,
  normalizeProgressData,
  normalizeRadioData,
  normalizeTableData,
  normalizeToggleData,
  subpartRect,
} from './cardData';
import { sampleCollectionBlocks } from './elementMotion';

export const CARD_BUILDER_VERSION = 1 as const;
export const CARD_ASPECTS: readonly CardAspect[] = ['wide', 'vertical', 'square', 'custom'];
export const CARD_BLOCK_KINDS: readonly CardBlockKind[] = ['icon', 'title', 'text', 'image', 'shape', 'chart', 'table', 'radio', 'toggle', 'progress'];
export const CARD_SHAPE_KINDS: readonly CardShapeKind[] = [
  'rect',
  'ellipse',
  'line',
  'triangle',
  'polygon',
];
export const CARD_MOTION_PROPERTIES: readonly CardMotionProperty[] = [
  'rect',
  'position',
  'color',
  'opacity',
  'contentOpacity',
  'feather',
  'radius',
  'shape',
  'transform',
  'scale',
  'z',
  'progress',
];
export const CARD_MOTION_EASINGS: readonly CardMotionEasing[] = [
  'linear',
  'easeIn',
  'easeOut',
  'easeInOut',
  'smooth',
  'gentle',
  'snappy',
  'dramatic',
];
export const CARD_GLYPHS: readonly GlyphName[] = [
  'truck',
  'box',
  'clock',
  'pin',
  'chart',
  'check',
  'star',
  'globe',
  'bolt',
  'users',
];

const DEFAULT_RECT: CardRect = { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
const DEFAULT_FRAME: CardRect = { x: 0.08, y: 0.08, width: 0.84, height: 0.84 };
/** وقتی کاربر نسبت دلخواه را انتخاب می‌کند ولی هنوز عددی وارد نکرده است. */
export const DEFAULT_CUSTOM_ASPECT = { width: 1200, height: 900 };

/**
 * پالتِ مخصوصِ کارت‌ها. بدنه از رنگِ زمینهٔ همان پوسته ساخته می‌شود، نه از
 * رنگِ ثابت navy؛ مرکب هم برای خوانایی روی همین سطح سنجیده می‌شود.
 */
export interface CardThemePalette {
  surface: string;
  closedSurface: string;
  ink: string;
  accent: string;
  harmony: string[];
}

export function cardThemePalette(theme?: string, accent?: string): CardThemePalette {
  const palette = buildPalette(theme, accent);
  const surface = mixHex(palette.bgTo, palette.ink, palette.dark ? 0.14 : 0.06);
  const closedSurface = mixHex(surface, palette.bgFrom, palette.dark ? 0.3 : 0.12);
  return {
    surface,
    closedSurface,
    ink: readableOn(surface, palette.ink, 4.5),
    accent: palette.accent,
    harmony: accentHarmony(palette.accent, 6).map((color) => readableOn(palette.bgTo, color, 3)),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function number(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return clamp(parsed, min, max);
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value == null ? fallback : String(value);
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

let idCounter = 0;

/** شناسهٔ جدید؛ برای پروژه‌های تازه، نه برای نرمال‌سازی دادهٔ قدیمی. */
export function cardId(prefix = 'card'): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

export function normalizePoint(value: unknown, fallback: CardPoint = { x: 0, y: 0 }): CardPoint {
  const raw = object(value);
  return {
    x: number(raw.x, fallback.x, -4, 4),
    y: number(raw.y, fallback.y, -4, 4),
  };
}

export function normalizeVec3(value: unknown, fallback: CardVec3 = { x: 0, y: 1, z: 0 }): CardVec3 {
  const raw = object(value);
  return {
    x: number(raw.x, fallback.x, -100, 100),
    y: number(raw.y, fallback.y, -100, 100),
    z: number(raw.z, fallback.z, -100, 100),
  };
}

export function normalizeRect(value: unknown, fallback: CardRect = DEFAULT_RECT): CardRect {
  const raw = object(value);
  // نسخه‌های آزمایشی اولیه گاهی x/y/w/h را به‌جای width/height ذخیره کردند.
  const width = raw.width ?? raw.w;
  const height = raw.height ?? raw.h;
  return {
    x: number(raw.x, fallback.x, -4, 4),
    y: number(raw.y, fallback.y, -4, 4),
    width: number(width, fallback.width, 0.01, 4),
    height: number(height, fallback.height, 0.01, 4),
  };
}

export function normalizeTransform(
  value: unknown,
  fallback: Partial<CardTransform3D> = {},
): CardTransform3D {
  const raw = object(value);
  const base = fallback;
  const legacyRotation = object(raw.rotation);
  const pick = (...values: unknown[]): unknown =>
    values.find((entry) => entry !== undefined && entry !== null);
  const modeValue = pick(raw.mode, raw.rotationMode, legacyRotation.mode, legacyRotation.rotationMode, base.mode);
  const mode = modeValue === 'axis' ? 'axis' : 'euler';
  const axisValue = pick(raw.axis, legacyRotation.axis, base.axis);
  const axis = ['x', 'y', 'z', 'custom'].includes(text(axisValue))
    ? (text(axisValue) as CardTransform3D['axis'])
    : 'y';
  let axisVector = normalizeVec3(
    pick(raw.axisVector, legacyRotation.axisVector, base.axisVector),
    (base.axisVector as CardVec3 | undefined) ?? { x: 0, y: 1, z: 0 },
  );
  if (axis !== 'custom') {
    axisVector = axis === 'x' ? { x: 1, y: 0, z: 0 } : axis === 'z' ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
  } else {
    const length = Math.hypot(axisVector.x, axisVector.y, axisVector.z) || 1;
    axisVector = { x: axisVector.x / length, y: axisVector.y / length, z: axisVector.z / length };
  }
  const defaultPivot: CardVec3 = { x: 0.5, y: 0.5, z: 0 };
  return {
    mode,
    x: number(pick(raw.x, raw.rotateX, legacyRotation.x, legacyRotation.rotateX, base.x), base.x ?? 0, -720, 720),
    y: number(pick(raw.y, raw.rotateY, legacyRotation.y, legacyRotation.rotateY, base.y), base.y ?? 0, -720, 720),
    z: number(pick(raw.z, raw.rotateZ, legacyRotation.z, legacyRotation.rotateZ, base.z), base.z ?? 0, -720, 720),
    axis,
    angle: number(pick(raw.angle, legacyRotation.angle, base.angle), base.angle ?? 0, -720, 720),
    axisVector,
    pivot: normalizeVec3(pick(raw.pivot, legacyRotation.pivot, base.pivot), (base.pivot as CardVec3 | undefined) ?? defaultPivot),
    perspective: number(pick(raw.perspective, legacyRotation.perspective, base.perspective), base.perspective ?? 1.2, 0, 20),
    depth: number(pick(raw.depth, raw.zOffset, legacyRotation.depth, legacyRotation.zOffset, base.depth), base.depth ?? 0, -20, 20),
    scale: number(pick(raw.scale, legacyRotation.scale, base.scale), base.scale ?? 1, 0.05, 8),
  };
}

export function defaultTransform(): CardTransform3D {
  return normalizeTransform({});
}

/** چهار مقدار گوشه را با محدودهٔ signedِ گردی/چمفر سالم‌سازی می‌کند. */
export function normalizeCornerRadii(
  value: unknown,
  fallback?: CardCornerRadii,
): CardCornerRadii | undefined {
  if (!Array.isArray(value) || value.length !== 4) {
    return fallback ? [...fallback] : undefined;
  }
  return value.map((entry, index) =>
    number(entry, fallback?.[index] ?? 0, -0.5, 0.5),
  ) as CardCornerRadii;
}

/** radiusِ موجود پروژه‌ها را به چهار گوشهٔ یکسان تبدیل می‌کند. */
export function uniformCornerRadii(radius: number): CardCornerRadii {
  const value = number(radius, 0, 0, 0.5);
  return [value, value, value, value];
}

/**
 * اگر radius یکنواخت تغییر کند، overrideهای گوشه را هم یکسان می‌کند تا
 * اسلایدر «گردی یکنواخت» دوباره اثرگذار باشد.
 */
export function withUniformCornerRadii(shape: CardShapeValue, radius: number): CardShapeValue {
  const corners = uniformCornerRadii(radius);
  const update = (spec: CardShapeSpec): CardShapeSpec =>
    spec.cornerRadii ? { ...spec, cornerRadii: [...corners] } : spec;
  if (shape.kind === 'crossfade') {
    return { ...shape, from: update(shape.from), to: update(shape.to) };
  }
  return update(shape);
}

export function normalizeShape(value: unknown, fallback?: CardShapeSpec): CardShapeSpec {
  const raw = object(value);
  const kind = CARD_SHAPE_KINDS.includes(text(raw.kind) as CardShapeKind)
    ? (text(raw.kind) as CardShapeKind)
    : fallback?.kind ?? 'rect';
  const points = Array.isArray(raw.points)
    ? raw.points.slice(0, 64).map((point) => normalizePoint(point))
    : fallback?.points
      ? clone(fallback.points)
      : undefined;
  const cornerRadii = normalizeCornerRadii(raw.cornerRadii, fallback?.cornerRadii);
  return {
    kind,
    ...(points?.length ? { points } : {}),
    ...(cornerRadii ? { cornerRadii } : {}),
  };
}

export function normalizeShapeValue(
  value: unknown,
  fallback?: CardShapeValue,
): CardShapeValue {
  const raw = object(value);
  if (raw.kind === 'crossfade') {
    return {
      kind: 'crossfade',
      from: normalizeShape(raw.from, fallback?.kind === 'crossfade' ? fallback.from : fallback),
      to: normalizeShape(raw.to, fallback?.kind === 'crossfade' ? fallback.to : fallback),
      amount: number(raw.amount, 0.5, 0, 1),
    };
  }
  return normalizeShape(value, fallback?.kind === 'crossfade' ? fallback.from : fallback);
}

export function normalizeVisualState(value: unknown, fallback?: Partial<CardVisualState>): CardVisualState {
  const raw = object(value);
  const base = fallback ?? {};
  const rawFrame = object(raw.frame);
  const rawRect = object(raw.rect);
  const aspectValue = text(rawFrame.aspect ?? rawRect.aspect ?? raw.aspect);
  // در نسخه‌های آزمایشی، width/height مستقیماً روی state بودند؛ همین
  // شکل را هم بدون از دست رفتن مقدارها به frame تبدیل می‌کنیم.
  const frame = normalizeRect(raw.frame ?? raw.rect ?? raw, {
    x: base.frame?.x ?? DEFAULT_FRAME.x,
    y: base.frame?.y ?? DEFAULT_FRAME.y,
    width: base.frame?.width ?? DEFAULT_FRAME.width,
    height: base.frame?.height ?? DEFAULT_FRAME.height,
  });
  const legacyTransform: Record<string, unknown> = {};
  for (const key of ['rotateX', 'rotateY', 'rotateZ', 'rotationMode', 'axis', 'axisVector', 'angle', 'pivot', 'perspective', 'zOffset', 'depth', 'scale']) {
    if (raw[key] !== undefined) legacyTransform[key] = raw[key];
  }
  const hasTransform = raw.transform != null || raw.rotation != null;
  const transform = normalizeTransform(
    hasTransform ? object(raw.transform ?? raw.rotation) : legacyTransform,
    base.transform,
  );
  return {
    frame: { ...frame, aspect: (CARD_ASPECTS.includes(aspectValue as CardAspect) ? aspectValue : base.frame?.aspect ?? 'wide') as CardAspect },
    color: text(raw.color, base.color ?? '#1f2937'),
    opacity: number(raw.opacity, base.opacity ?? 1, 0, 1),
    contentOpacity: number(raw.contentOpacity ?? raw.contentAlpha, base.contentOpacity ?? 1, 0, 1),
    feather: number(raw.feather, base.feather ?? 0, 0, 0.25),
    radius: number(raw.radius, base.radius ?? 0.04, 0, 0.5),
    shape: normalizeShapeValue(raw.shape, base.shape ?? { kind: 'rect' }),
    transform,
  };
}

const BLOCK_LABELS: Record<CardBlockKind, string> = {
  icon: 'آیکون',
  title: 'عنوان',
  text: 'متن',
  image: 'تصویر',
  shape: 'شکل',
  chart: 'نمودار داده',
  table: 'جدول داده',
  radio: 'دکمه رادیویی',
  toggle: 'سوئیچ',
  progress: 'نوار پیشرفت',
};

export function blockLabel(kind: CardBlockKind): string {
  return BLOCK_LABELS[kind];
}

export function normalizeCollectionTransitions(
  value: unknown,
  kind: CardBlockKind,
  chartKind: unknown,
): CardCollectionTransition[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const used = new Set<string>();
  const result: CardCollectionTransition[] = [];
  value.slice(0, 256).forEach((entry, index) => {
    const raw = object(entry);
    const action = raw.action === 'exit' ? 'exit' : raw.action === 'enter' ? 'enter' : null;
    if (!action || (kind !== 'radio' && kind !== 'chart')) return;
    const rawItem = object(raw.item);
    const item = kind === 'radio'
      ? normalizeRadioData({ options: [rawItem] }).options[0]
      : normalizeChartData({ kind: chartKind, points: [rawItem] }).points[0];
    if (!item) return;
    const id = uniqueId(text(raw.id, `collection-${index + 1}`) || `collection-${index + 1}`, used);
    const easing = CARD_MOTION_EASINGS.includes(text(raw.easing) as CardMotionEasing)
      ? text(raw.easing) as CardMotionEasing
      : undefined;
    result.push({
      id,
      action,
      item,
      index: Math.round(number(raw.index, index, 0, 128)),
      start: number(raw.start, 0, 0, 3600),
      duration: number(raw.duration, 0.45, 0.01, 3600),
      ...(easing ? { easing } : {}),
    });
  });
  return result.length ? result : undefined;
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** Allocate a deterministic unique ID without the suffix-collision loop that
 * can happen when an imported project already contains names like `a-3`. */
function uniqueId(base: string, seen: Set<string>): string {
  let id = base;
  let suffix = 2;
  while (seen.has(id)) id = `${base}-${suffix++}`;
  seen.add(id);
  return id;
}

/** Keep only fields present in an override.  Normalizers are still used for
 * validation, but their defaults must not accidentally become overrides. */
function normalizePartialData<T extends object>(
  value: unknown,
  normalize: (input: unknown) => T,
  keys: readonly (keyof T)[],
): Partial<T> | undefined {
  const raw = object(value);
  if (!Object.keys(raw).length) return undefined;
  const normalized = normalize(value) as unknown as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of keys) {
    if (hasOwn(raw, key as string) && normalized[key as string] !== undefined) {
      result[key as string] = clone(normalized[key as string]);
    }
  }
  return Object.keys(result).length ? result as Partial<T> : undefined;
}

/** Partial geometry is important: an instance may move one edge without
 * freezing the other three edges to the source definition. */
function normalizeRectOverride(value: unknown): Partial<CardRect> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = object(value);
  const next: Partial<CardRect> = {};
  if (raw.x !== undefined) next.x = number(raw.x, 0, -4, 4);
  if (raw.y !== undefined) next.y = number(raw.y, 0, -4, 4);
  const width = raw.width ?? raw.w;
  const height = raw.height ?? raw.h;
  if (width !== undefined) next.width = number(width, 0.01, 0.01, 4);
  if (height !== undefined) next.height = number(height, 0.01, 0.01, 4);
  return Object.keys(next).length ? next : undefined;
}

/** Normalize a transform patch without turning omitted fields into defaults.
 * The resolver supplies the source transform as the fallback later. */
function normalizeTransformOverride(value: unknown): CardTransformOverride | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = object(value);
  const legacy = object(raw.rotation);
  const normalized = normalizeTransform(value);
  const normalizedRecord = normalized as unknown as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  const aliases: Record<string, readonly string[]> = {
    mode: ['mode', 'rotationMode'],
    x: ['x', 'rotateX'],
    y: ['y', 'rotateY'],
    z: ['z', 'rotateZ'],
    axis: ['axis'],
    angle: ['angle'],
    axisVector: ['axisVector'],
    pivot: ['pivot'],
    perspective: ['perspective'],
    depth: ['depth', 'zOffset'],
    scale: ['scale'],
  };
  for (const [key, names] of Object.entries(aliases)) {
    const supplied = names.some((name) => hasOwn(raw, name) || hasOwn(legacy, name));
    if (!supplied) continue;
    if (key === 'axisVector' || key === 'pivot') {
      const vector = object(raw[key] ?? legacy[key]);
      const normalizedVector = normalizedRecord[key] as CardVec3;
      const patch: Partial<CardVec3> = {};
      for (const axis of ['x', 'y', 'z'] as const) {
        if (hasOwn(vector, axis)) patch[axis] = normalizedVector[axis];
      }
      next[key] = patch;
    } else {
      next[key] = clone(normalizedRecord[key]);
    }
  }
  return Object.keys(next).length ? next as CardTransformOverride : undefined;
}

/** Normalize only explicitly supplied override fields.  Missing fields must
 * remain inherited from the reusable definition rather than becoming defaults. */
export function normalizeBlockOverrides(
  value: unknown,
  kind: CardBlockKind,
  chartKind?: unknown,
): CardBlockOverride | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = object(value);
  const next: CardBlockOverride = {};
  const rect = normalizeRectOverride(raw.rect);
  if (rect) next.rect = rect;
  if (hasOwn(raw, 'color')) next.color = text(raw.color);
  if (hasOwn(raw, 'opacity')) next.opacity = number(raw.opacity, 1, 0, 1);
  if (hasOwn(raw, 'feather')) next.feather = number(raw.feather, 0, 0, 0.25);
  if (hasOwn(raw, 'radius')) next.radius = number(raw.radius, 0.04, 0, 0.5);
  if (hasOwn(raw, 'shape')) next.shape = normalizeShapeValue(raw.shape);
  if (hasOwn(raw, 'transform')) {
    const transform = normalizeTransformOverride(raw.transform);
    if (transform) next.transform = transform;
  }
  if (hasOwn(raw, 'text')) next.text = text(raw.text);
  if (hasOwn(raw, 'mediaId')) next.mediaId = raw.mediaId == null ? null : text(raw.mediaId) || null;
  if (hasOwn(raw, 'icon')) {
    const icon = text(raw.icon) as GlyphName;
    if (CARD_GLYPHS.includes(icon)) next.icon = icon;
  }
  if (hasOwn(raw, 'fontSize')) next.fontSize = number(raw.fontSize, 0.065, 0.015, 1);
  if (hasOwn(raw, 'weight')) next.weight = Math.round(number(raw.weight, 500, 100, 900));
  if (hasOwn(raw, 'chart')) {
    const chart = normalizePartialData(raw.chart, normalizeChartData, [
      'kind', 'points', 'unit', 'showLegend', 'legendPosition', 'showLabels',
      'showValues', 'showPercentages', 'startAngle', 'clockwise', 'gapAngle',
      'holeRatio', 'centerLabel',
    ] as const);
    if (chart) next.chart = chart;
  }
  if (hasOwn(raw, 'table')) {
    const table = normalizePartialData(raw.table, normalizeTableData, [
      'columns', 'rows', 'caption', 'emphasizeRow', 'zebra', 'rowIds', 'cellIds',
    ] as const);
    if (table) next.table = table;
  }
  if (hasOwn(raw, 'radio')) {
    const radio = normalizePartialData(raw.radio, normalizeRadioData, [
      'options', 'selectedId', 'checked', 'name', 'orientation', 'disabled',
    ] as const);
    if (radio) next.radio = radio;
  }
  if (hasOwn(raw, 'toggle')) {
    const toggle = normalizePartialData(raw.toggle, normalizeToggleData, [
      'on', 'label', 'disabled', 'size',
    ] as const);
    if (toggle) next.toggle = toggle;
  }
  if (hasOwn(raw, 'progress')) {
    const progress = normalizePartialData(raw.progress, normalizeProgressData, [
      'min', 'max', 'value', 'step', 'unit', 'label', 'showValue', 'indeterminate', 'direction',
    ] as const);
    if (progress) next.progress = progress;
  }
  if (hasOwn(raw, 'collectionTransitions')) {
    // An explicit empty array is a useful instance override: it clears the
    // source history instead of being confused with an absent override.
    if (Array.isArray(raw.collectionTransitions) && raw.collectionTransitions.length === 0) {
      next.collectionTransitions = [];
    } else {
      const transitions = normalizeCollectionTransitions(
        raw.collectionTransitions,
        kind,
        chartKind ?? object(raw.chart).kind,
      );
      if (transitions) next.collectionTransitions = transitions;
    }
  }
  return Object.keys(next).length ? next : undefined;
}

/** Remove placement metadata when a block becomes a canonical definition or
 * an independent template snapshot. */
export function detachBlockReference(block: CardBlock): CardBlock {
  const { sourceId: _sourceId, overrides: _overrides, ...inline } = block;
  return normalizeBlock(inline, 0);
}

function normalizeSourceFrame(value: unknown): { width: number; height: number } | undefined {
  const raw = object(value);
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return undefined;
  return { width, height };
}

export function normalizeReusableItem(value: unknown, index = 0): CardReusableItem | null {
  const raw = object(value);
  const definitionValue = raw.definition ?? raw.block ?? raw.body ?? (raw.kind ? raw : undefined);
  if (!definitionValue || typeof definitionValue !== 'object' || Array.isArray(definitionValue)) return null;
  // A definition may itself be an alias of another reusable item.  Preserve
  // that edge so the resolver can diagnose cycles instead of recursing forever.
  const definition = normalizeBlock(definitionValue, index);
  const id = text(raw.id, `reusable-item-${index + 1}`) || `reusable-item-${index + 1}`;
  definition.id = id;
  const sourceFrame = normalizeSourceFrame(raw.sourceFrame);
  return {
    id,
    name: text(raw.name, definition.text || blockLabel(definition.kind)),
    definition,
    savedAt: number(raw.savedAt, 0, 0, Number.MAX_SAFE_INTEGER),
    ...(sourceFrame ? { sourceFrame } : {}),
  };
}

export function normalizeReusableItems(input: unknown): CardReusableItem[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: CardReusableItem[] = [];
  input.slice(0, 128).forEach((entry, index) => {
    const item = normalizeReusableItem(entry, index);
    if (!item) return;
    const id = uniqueId(item.id, seen);
    result.push({ ...item, id, definition: { ...item.definition, id } });
  });
  return result;
}

const BLOCK_DATA_KEYS = ['chart', 'table', 'radio', 'toggle', 'progress'] as const;

function mergeBlockOverride(
  source: CardBlock,
  overrides: CardBlockOverride,
  id: string,
  sourceId: string,
): CardBlock {
  const sourceRecord = source as unknown as Record<string, unknown>;
  const overrideRecord = overrides as unknown as Record<string, unknown>;
  const merged: Record<string, unknown> = {
    ...sourceRecord,
    ...overrideRecord,
    id,
    kind: source.kind,
    rect: { ...source.rect, ...overrides.rect },
    transform: overrides.transform
      ? normalizeTransform(overrides.transform, source.transform)
      : source.transform,
    shape: overrides.shape ? normalizeShapeValue(overrides.shape, source.shape) : source.shape,
    sourceId,
    overrides,
  };
  // Data packages use partial patches just like scene instances.  Arrays are
  // complete values; plain config objects inherit unspecified source fields.
  for (const key of BLOCK_DATA_KEYS) {
    const patch = overrideRecord[key];
    if (patch === undefined) continue;
    const base = sourceRecord[key];
    merged[key] = base && typeof base === 'object' && !Array.isArray(base)
      && patch && typeof patch === 'object' && !Array.isArray(patch)
      ? { ...(base as Record<string, unknown>), ...(patch as Record<string, unknown>) }
      : clone(patch);
  }
  return normalizeBlock(merged, 0);
}

/** Keep a safe, fully normalized fallback even when imported JSON contains a
 * reference-only block whose target is missing or cyclic. */
function fallbackCardBlock(block: CardBlock): CardBlock {
  const normalized = normalizeBlock(block, 0);
  if (!block.sourceId || !block.overrides) return normalized;
  return mergeBlockOverride(
    detachBlockReference(normalized),
    block.overrides,
    block.id,
    block.sourceId,
  );
}

/** Resolve one placement without mutating either the source or the placement.
 * The block's own id and source metadata are retained for selection/tracks.
 * `ancestors` is internal recursion protection for imported alias cycles. */
export function resolveCardBlock(
  block: CardBlock,
  reusableItems: readonly CardReusableItem[] = [],
  ancestors: readonly string[] = [],
): CardBlock {
  const sourceId = block.sourceId;
  if (!sourceId) return block;
  // A missing source keeps its last effective snapshot as a safe fallback.
  // A cycle does the same, while reusableItemProblems reports the bad edge.
  if (ancestors.includes(sourceId)) return fallbackCardBlock(block);
  const item = reusableItems.find((entry) => entry.id === sourceId);
  if (!item) return fallbackCardBlock(block);
  const resolvedSource = resolveCardBlock(
    { ...item.definition, id: block.id },
    reusableItems,
    [...ancestors, sourceId],
  );
  const source = detachBlockReference(resolvedSource);
  return mergeBlockOverride(source, block.overrides ?? {}, block.id, sourceId);
}

/** Resolve all placements in a project while retaining source/override data. */
export function resolveCardBuilder(data: CardBuilderData): CardBuilderData {
  if (!data.reusableItems?.length) return data;
  return {
    ...data,
    cards: data.cards.map((card) => ({
      ...card,
      blocks: card.blocks.map((block) => resolveCardBlock(block, data.reusableItems ?? [])),
    })),
  };
}

/** Whether an alias chain reaches a concrete definition without a missing
 * edge or a cycle.  Compact persistence is only safe for those references;
 * broken references keep their inline fallback snapshot instead. */
function reusableDefinitionIsConcrete(
  items: readonly CardReusableItem[],
  itemId: string,
  ancestors: readonly string[] = [],
): boolean {
  if (ancestors.includes(itemId)) return false;
  const item = items.find((entry) => entry.id === itemId);
  if (!item) return false;
  const sourceId = item.definition.sourceId;
  return !sourceId || reusableDefinitionIsConcrete(items, sourceId, [...ancestors, itemId]);
}

function compactBlockReference(block: CardBlock): CardBlock {
  // Runtime cards remain fully normalized for all existing editor/renderer
  // call sites.  This compact representation is used only at the JSON/storage
  // boundary; normalizeCardBuilder expands it again on import.
  return {
    id: block.id,
    kind: block.kind,
    sourceId: block.sourceId,
    ...(block.overrides && Object.keys(block.overrides).length
      ? { overrides: clone(block.overrides) }
      : {}),
  } as CardBlock;
}

/** Persist reusable placements as references, not duplicate block snapshots.
 * The in-memory model keeps effective values for backwards compatibility and
 * safe fallback; exported/imported JSON stores the canonical definition once.
 * Missing or cyclic alias chains are deliberately left inline so their last
 * visible fallback is not lost. */
export function compactCardBuilder(data: CardBuilderData): CardBuilderData {
  const items = data.reusableItems ?? [];
  if (!items.length) return data;
  const canCompact = (sourceId: string | undefined): sourceId is string =>
    Boolean(sourceId && reusableDefinitionIsConcrete(items, sourceId));
  const compactBlock = (block: CardBlock): CardBlock =>
    block.sourceId && canCompact(block.sourceId)
      ? compactBlockReference(block)
      : block;
  const reusableItems = items.map((item) =>
    item.definition.sourceId && canCompact(item.definition.sourceId)
      ? {
          ...item,
          definition: compactBlockReference({ ...item.definition, id: item.id }),
        }
      : item,
  );
  return {
    ...data,
    cards: data.cards.map((card) => ({
      ...card,
      blocks: card.blocks.map(compactBlock),
    })),
    reusableItems,
  } as CardBuilderData;
}

/** Human-readable validation for broken references and alias cycles.  The
 * renderer remains total: it uses the last inline snapshot and never loops. */
export function reusableItemProblems(data: CardBuilderData): string[] {
  const items = data.reusableItems ?? [];
  const byId = new Map(items.map((item) => [item.id, item]));
  const messages = new Set<string>();
  const add = (message: string) => messages.add(message);
  for (const card of data.cards) {
    for (const block of card.blocks) {
      if (block.sourceId && !byId.has(block.sourceId)) {
        add(`ارجاع «${block.sourceId}» در بلوک ${block.id} در کتابخانه پیدا نشد.`);
      }
    }
  }
  const visit = (itemId: string, path: readonly string[]) => {
    const cycleStart = path.indexOf(itemId);
    if (cycleStart >= 0) {
      const cycle = [...path.slice(cycleStart), itemId].join(' → ');
      add(`چرخهٔ ارجاع در کتابخانه: ${cycle}`);
      return;
    }
    const item = byId.get(itemId);
    const next = item?.definition.sourceId;
    if (!next) return;
    if (!byId.has(next)) {
      add(`تعریف «${itemId}» به مرجع گمشدهٔ «${next}» اشاره دارد.`);
      return;
    }
    visit(next, [...path, itemId]);
  };
  items.forEach((item) => visit(item.id, []));
  return [...messages].slice(0, 32);
}

export function createReusableItem(
  block: CardBlock,
  name?: string,
  sourceFrame?: { width: number; height: number },
): CardReusableItem {
  const id = cardId('reusable-item');
  const definition = detachBlockReference(block);
  definition.id = id;
  const normalizedSourceFrame = normalizeSourceFrame(sourceFrame);
  return {
    id,
    name: name?.trim() || blockLabel(block.kind),
    definition,
    savedAt: Date.now(),
    ...(normalizedSourceFrame ? { sourceFrame: normalizedSourceFrame } : {}),
  };
}

/** Capture only the differences that must remain local when an existing
 * inline block is linked to a different reusable definition. */
export function blockOverridesFromDefinition(
  block: CardBlock,
  definition: CardBlock,
): CardBlockOverride {
  const next: Record<string, unknown> = {};
  const actual = block as unknown as Record<string, unknown>;
  const expected = definition as unknown as Record<string, unknown>;
  for (const key of [
    'color', 'opacity', 'feather', 'radius', 'shape', 'transform', 'text',
    'mediaId', 'icon', 'fontSize', 'weight', 'chart', 'table', 'radio',
    'toggle', 'progress', 'collectionTransitions',
  ] as const) {
    if (JSON.stringify(actual[key]) !== JSON.stringify(expected[key])) next[key] = clone(actual[key]);
  }
  const rect: Record<string, unknown> = {};
  for (const field of ['x', 'y', 'width', 'height'] as const) {
    if (block.rect[field] !== definition.rect[field]) rect[field] = block.rect[field];
  }
  if (Object.keys(rect).length) next.rect = rect;
  return normalizeBlockOverrides(next, definition.kind, definition.chart?.kind) ?? {};
}

export function linkBlockToReusableItem(
  block: CardBlock,
  item: CardReusableItem,
  reusableItems: readonly CardReusableItem[] = [],
): CardBlock {
  const definition = reusableItems.length
    ? resolveCardBlock(item.definition, reusableItems)
    : item.definition;
  return normalizeBlock({
    ...block,
    sourceId: item.id,
    overrides: blockOverridesFromDefinition(block, definition),
  }, 0);
}

export function insertReusableItem(
  card: BuilderCard,
  item: CardReusableItem,
  reusableItems: readonly CardReusableItem[] = [],
  frame?: { width: number; height: number },
): { card: BuilderCard; block: CardBlock } {
  const definition = reusableItems.length
    ? resolveCardBlock(item.definition, reusableItems)
    : item.definition;
  const inserted = normalizeBlock({
    ...definition,
    id: cardId('block'),
    sourceId: item.id,
    overrides: {},
  }, card.blocks.length);
  const withInserted = { ...card, blocks: [...card.blocks, inserted] };
  // Placement geometry belongs to this instance, never to the shared source.
  // updateBlock writes only the changed rect fields into overrides.rect.
  const placedCard = updateBlock(
    withInserted,
    inserted.id,
    blockPlacementPatch(inserted, blockPlacement(card, inserted, frame, item.sourceFrame)),
  );
  const block = placedCard.blocks[placedCard.blocks.length - 1];
  return { card: placedCard, block };
}

export function updateReusableItem(
  data: CardBuilderData,
  itemId: string,
  patch: { name?: string; definition?: Partial<CardBlock> },
): CardBuilderData {
  const reusableItems = (data.reusableItems ?? []).map((item) => {
    if (item.id !== itemId) return item;
    const definition = patch.definition
      ? (() => {
          // Reuse the same local-override rules for an alias definition as for
          // a card placement.  Diff against the resolved alias, not its raw
          // fallback snapshot, while retaining the alias edge itself.
          const sourceEdge = item.definition.sourceId;
          const resolvedDefinition = sourceEdge
            ? resolveCardBlock(item.definition, data.reusableItems ?? [])
            : item.definition;
          const synthetic = normalizeCard({ blocks: [resolvedDefinition] }, 0);
          const updated = updateBlock(synthetic, resolvedDefinition.id, patch.definition!).blocks[0] ?? resolvedDefinition;
          return normalizeBlock({
            ...updated,
            id: item.id,
            sourceId: sourceEdge,
          }, 0);
        })()
      : item.definition;
    return {
      ...item,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      definition: { ...definition, id: item.id },
    };
  });
  return resolveCardBuilder({ ...data, reusableItems });
}

/** Follow a reusable alias chain without recursing through a cycle. */
function reusableReferenceReaches(
  items: readonly CardReusableItem[],
  sourceId: string,
  targetId: string,
  ancestors: readonly string[] = [],
): boolean {
  if (sourceId === targetId) return true;
  if (ancestors.includes(sourceId)) return false;
  const item = items.find((entry) => entry.id === sourceId);
  const next = item?.definition.sourceId;
  return next
    ? reusableReferenceReaches(items, next, targetId, [...ancestors, sourceId])
    : false;
}

export function reusableAliasCreatesCycle(
  items: readonly CardReusableItem[],
  itemId: string,
  targetId: string,
): boolean {
  return reusableReferenceReaches(items, targetId, itemId);
}

/** Turn an alias into an independent snapshot while preserving its current
 * effective appearance. */
export function detachReusableItemAlias(
  item: CardReusableItem,
  reusableItems: readonly CardReusableItem[],
): CardReusableItem {
  if (!item.definition.sourceId) return item;
  const resolved = resolveCardBlock(item.definition, reusableItems);
  return {
    ...item,
    definition: { ...detachBlockReference(resolved), id: item.id },
  };
}

/** Create a reusable-to-reusable alias.  The current appearance is retained
 * through overrides; a cycle or a kind change is rejected rather than making
 * the renderer ambiguous. */
export function aliasReusableItem(
  item: CardReusableItem,
  target: CardReusableItem,
  reusableItems: readonly CardReusableItem[],
): CardReusableItem | null {
  if (item.id === target.id || !reusableItems.some((entry) => entry.id === item.id)
    || !reusableItems.some((entry) => entry.id === target.id)
    || reusableAliasCreatesCycle(reusableItems, item.id, target.id)) return null;
  const current = resolveCardBlock(item.definition, reusableItems);
  const targetDefinition = resolveCardBlock(target.definition, reusableItems);
  if (current.kind !== targetDefinition.kind) return null;
  const linked = linkBlockToReusableItem(current, target, reusableItems);
  const sourceFrame = target.sourceFrame ?? item.sourceFrame;
  return {
    ...item,
    ...(sourceFrame ? { sourceFrame } : {}),
    definition: { ...linked, id: item.id },
  };
}

export function removeReusableItem(data: CardBuilderData, itemId: string): CardBuilderData {
  const items = data.reusableItems ?? [];
  // Deleting a source also detaches dependent aliases and every placement
  // that transitively used it.  Otherwise the confirmation would leave a
  // new broken reference behind instead of preserving the visible item.
  const affected = new Set(
    items.filter((item) => reusableReferenceReaches(items, item.id, itemId)).map((item) => item.id),
  );
  const reusableItems = items
    .filter((item) => item.id !== itemId)
    .map((item) => affected.has(item.id)
      ? detachReusableItemAlias(item, items)
      : item);
  const cards = data.cards.map((card) => ({
    ...card,
    blocks: card.blocks.map((block) => {
      if (!block.sourceId || !reusableReferenceReaches(items, block.sourceId, itemId)) return block;
      return detachBlockReference(resolveCardBlock(block, items));
    }),
  }));
  return resolveCardBuilder({ ...data, cards, reusableItems });
}

export function resetBlockOverrides(
  card: BuilderCard,
  blockId: string,
  reusableItems: readonly CardReusableItem[] = [],
): BuilderCard {
  return {
    ...card,
    blocks: card.blocks.map((block) => block.id === blockId && block.sourceId
      ? normalizeBlock(resolveCardBlock({ ...block, overrides: undefined }, reusableItems), 0)
      : block),
  };
}

export function normalizeBlock(value: unknown, index = 0): CardBlock {
  const raw = object(value);
  const kind = CARD_BLOCK_KINDS.includes(text(raw.kind ?? raw.type) as CardBlockKind)
    ? (text(raw.kind ?? raw.type) as CardBlockKind)
    : 'shape';
  const rect = normalizeRect(raw.rect ?? raw, {
    x: 0.06 + (index % 2) * 0.04,
    y: 0.08 + index * 0.12,
    width: kind === 'title' ? 0.86 : 0.76,
    height: kind === 'title' ? 0.14 : 0.3,
  });
  const rawMedia = object(raw.media);
  const rawMediaId = raw.mediaId !== undefined
    ? raw.mediaId
    : raw.imageId !== undefined
      ? raw.imageId
      : typeof raw.media === 'string' ? raw.media : rawMedia.id;
  const mediaId = text(rawMediaId);
  const icon = CARD_GLYPHS.includes(text(raw.icon) as GlyphName) ? (text(raw.icon) as GlyphName) : 'star';
  const blockId = text(raw.id, `block-${index + 1}`) || `block-${index + 1}`;
  const sourceId = text(raw.sourceId ?? raw.reusableItemId ?? raw.componentId ?? raw.definitionId) || undefined;
  const overrides = normalizeBlockOverrides(raw.overrides, kind, object(raw.chart).kind);
  const collectionTransitions = normalizeCollectionTransitions(raw.collectionTransitions, kind, object(raw.chart).kind);
  return {
    id: blockId,
    kind,
    rect,
    color: text(raw.color, '#ffffff'),
    opacity: number(raw.opacity, 1, 0, 1),
    feather: number(raw.feather, 0, 0, 0.25),
    radius: number(raw.radius, 0.04, 0, 0.5),
    shape: normalizeShapeValue(raw.shape, { kind: 'rect' }),
    transform: normalizeTransform(raw.transform ?? raw.rotation),
    text: text(raw.text ?? raw.content, kind === 'title' ? 'عنوان کارت' : ''),
    mediaId: mediaId || null,
    icon,
    fontSize: number(raw.fontSize, kind === 'title' ? 0.1 : 0.065, 0.015, 1),
    weight: Math.round(number(raw.weight, kind === 'title' ? 700 : 500, 100, 900)),
    ...(kind === 'chart' ? { chart: normalizeChartData(raw.chart ?? raw.data) } : {}),
    ...(kind === 'table' ? { table: normalizeTableData(raw.table ?? raw.data) } : {}),
    ...(kind === 'radio' ? { radio: normalizeRadioData(raw.radio ?? raw.data ?? defaultRadioData()) } : {}),
    ...(kind === 'toggle' ? { toggle: normalizeToggleData(raw.toggle ?? raw.data ?? defaultToggleData()) } : {}),
    ...(kind === 'progress' ? { progress: normalizeProgressData(raw.progress ?? raw.data ?? defaultProgressData()) } : {}),
    ...(collectionTransitions ? { collectionTransitions } : {}),
    ...(sourceId ? { sourceId } : {}),
    ...(overrides ? { overrides } : {}),
  };
}

export function defaultBlock(
  kind: CardBlockKind,
  index = 0,
  palette: CardThemePalette = cardThemePalette(),
): CardBlock {
  const positions: Record<CardBlockKind, CardRect> = {
    icon: { x: 0.06, y: 0.08, width: 0.14, height: 0.18 },
    title: { x: 0.25, y: 0.09, width: 0.67, height: 0.15 },
    text: { x: 0.07, y: 0.34, width: 0.86, height: 0.18 },
    image: { x: 0.07, y: 0.08, width: 0.86, height: 0.58 },
    shape: { x: 0.07, y: 0.08, width: 0.3, height: 0.3 },
    // Charts are inserted into the free lower band of the default card.
    // The previous full-card 0.86 × 0.72 box covered the title and body copy
    // when preserve-size insertion was used; keep the authored box compact
    // while leaving the pie/donut drawing geometry independent of placement.
    chart: { x: 0.07, y: 0.54, width: 0.86, height: 0.42 },
    table: { x: 0.07, y: 0.08, width: 0.86, height: 0.72 },
    radio: { x: 0.07, y: 0.08, width: 0.42, height: 0.26 },
    toggle: { x: 0.07, y: 0.08, width: 0.86, height: 0.2 },
    progress: { x: 0.07, y: 0.08, width: 0.86, height: 0.24 },
  };
  return normalizeBlock(
    {
      id: cardId('block'),
      kind,
      rect: positions[kind],
      ...(kind === 'chart' ? { chart: defaultChartData() } : {}),
      ...(kind === 'table' ? { table: defaultTableData() } : {}),
      ...(kind === 'radio' ? { radio: defaultRadioData() } : {}),
      ...(kind === 'toggle' ? { toggle: defaultToggleData() } : {}),
      ...(kind === 'progress' ? { progress: defaultProgressData() } : {}),
      text: kind === 'title' ? 'عنوان کارت' : kind === 'text' ? 'توضیح کوتاه و editable' : '',
      icon: 'star',
      color: kind === 'title' || kind === 'text' ? palette.ink : palette.accent,
      shape: { kind: 'rect' },
    },
    index,
  );
}

const BLOCK_PLACEMENT_MARGIN = 0.02;

function clampPlacementRect(rect: CardRect, margin = BLOCK_PLACEMENT_MARGIN): CardRect {
  const maxWidth = 1 - margin * 2;
  const maxHeight = 1 - margin * 2;
  // If an imported block is larger than the card, scale both axes together.
  // Clamping width and height independently would deform the reusable item.
  const fit = Math.min(1, maxWidth / Math.max(0.01, rect.width), maxHeight / Math.max(0.01, rect.height));
  const width = Math.max(0.01, rect.width * fit);
  const height = Math.max(0.01, rect.height * fit);
  return {
    x: clamp(rect.x, margin, Math.max(margin, 1 - margin - width)),
    y: clamp(rect.y, margin, Math.max(margin, 1 - margin - height)),
    width,
    height,
  };
}

interface BlockPlacement {
  rect: CardRect;
  /** Uniform scale relative to the adapted rectangle. */
  scale: number;
  /** Font scale, including adaptation from the source card's pixel frame. */
  fontScale: number;
}

/**
 * Choose a deterministic slot for a newly inserted block.  A crowded card may
 * need a smaller copy, but both axes always use the same scale.  Collision
 * distances are measured in card pixels so wide and vertical cards use the
 * same geometric rules.
 */
function blockPlacement(
  card: BuilderCard,
  block: CardBlock,
  frame?: { width: number; height: number },
  sourceFrame?: { width: number; height: number },
  options: { preserveSize?: boolean } = {},
): BlockPlacement {
  const logical = frame ?? aspectSize(card.open.frame.aspect);
  const cardWidth = Math.max(1, card.open.frame.width * Math.max(1, logical.width));
  const cardHeight = Math.max(1, card.open.frame.height * Math.max(1, logical.height));
  const cardRatio = cardWidth / cardHeight;
  const sourceWidth = Math.max(1, sourceFrame?.width ?? cardWidth);
  const sourceHeight = Math.max(1, sourceFrame?.height ?? cardHeight);
  const sourceFit = sourceFrame
    ? Math.min(cardWidth / sourceWidth, cardHeight / sourceHeight)
    : 1;
  // Preserve-size insertion may use the full card bounds.  This often leaves
  // a real free slot without shrinking the block; reusable packing retains
  // the original safe margin.
  const placementMargin = options.preserveSize ? 0 : BLOCK_PLACEMENT_MARGIN;
  const authored = {
    x: block.rect.x,
    y: block.rect.y,
    width: block.rect.width * sourceWidth * sourceFit / cardWidth,
    height: block.rect.height * sourceHeight * sourceFit / cardHeight,
  };
  const base = clampPlacementRect(authored, placementMargin);
  const fitScale = Math.min(
    1,
    base.width / Math.max(0.01, authored.width),
    base.height / Math.max(0.01, authored.height),
  );
  const baseFontScale = (sourceFrame ? sourceHeight * sourceFit / cardHeight : 1) * fitScale;
  const directions = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [-1, -1], [1, -1], [-1, 1],
  ];
  let fallback: BlockPlacement | null = null;
  let fallbackScore = Number.POSITIVE_INFINITY;

  // Reusable placements keep the historical packed fallback: a crowded card
  // may need a uniformly smaller copy.  preserveSize first restricts this
  // pass to the authored dimensions; addBlock retries with the regular packed
  // pass only when that exact-size result would overlap another block.
  const factors = options.preserveSize
    ? [1]
    : [1, 0.85, 0.7, 0.58, 0.46, 0.36, 0.28, 0.22, 0.18, 0.16, 0.14, 0.12, 0.1, 0.08];
  for (const factor of factors) {
    const width = Math.max(0.01, base.width * factor);
    const height = Math.max(0.01, base.height * factor);
    const centered = {
      x: base.x + (base.width - width) / 2,
      y: base.y + (base.height - height) / 2,
    };
    const candidates: CardRect[] = [];
    const seen = new Set<string>();
    const addCandidate = (x: number, y: number) => {
      const candidate = clampPlacementRect({ x, y, width, height }, placementMargin);
      const key = `${candidate.x.toFixed(5)}:${candidate.y.toFixed(5)}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push(candidate);
      }
    };
    addCandidate(centered.x, centered.y);
    for (let ring = 1; ring <= 8; ring += 1) {
      for (const [dx, dy] of directions) {
        addCandidate(centered.x + dx * ring * 0.04, centered.y + dy * ring * 0.04);
      }
    }
    // Existing edges are useful candidates for a side-by-side free slot.
    for (const other of card.blocks) {
      addCandidate(other.rect.x + other.rect.width + 0.02, centered.y);
      addCandidate(other.rect.x - width - 0.02, centered.y);
      addCandidate(centered.x, other.rect.y + other.rect.height + 0.02);
      addCandidate(centered.x, other.rect.y - height - 0.02);
    }
    // A coarse grid covers gaps that do not touch an existing edge.
    for (let x = placementMargin; x <= 1 - placementMargin - width + 0.0001; x += 0.08) {
      for (let y = placementMargin; y <= 1 - placementMargin - height + 0.0001; y += 0.08) {
        addCandidate(x, y);
      }
    }

    let bestAtScale: CardRect = candidates[0];
    let bestAtScaleScore = Number.POSITIVE_INFINITY;
    let bestFreeAtScale: CardRect | null = null;
    let bestFreeDistance = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      let overlap = 0;
      for (const other of card.blocks) {
        const intersectionWidth = Math.max(0,
          Math.min(candidate.x + candidate.width, other.rect.x + other.rect.width)
          - Math.max(candidate.x, other.rect.x)) * cardWidth;
        const intersectionHeight = Math.max(0,
          Math.min(candidate.y + candidate.height, other.rect.y + other.rect.height)
          - Math.max(candidate.y, other.rect.y)) * cardHeight;
        overlap += intersectionWidth * intersectionHeight;
      }
      const area = Math.max(0.0001, candidate.width * cardWidth * candidate.height * cardHeight);
      const overlapRatio = overlap / area;
      const distance = Math.hypot((candidate.x - centered.x) * cardRatio, candidate.y - centered.y);
      const score = overlapRatio + distance * 0.001;
      if (score < bestAtScaleScore) {
        bestAtScale = candidate;
        bestAtScaleScore = score;
      }
      // A free slot always wins over a nearer but overlapping slot, even when
      // the overlap is only a tiny numerical sliver.
      if (overlapRatio <= 0.000001 && distance < bestFreeDistance) {
        bestFreeAtScale = candidate;
        bestFreeDistance = distance;
      }
    }
    const scale = fitScale * factor;
    const fontScale = baseFontScale * factor;
    if (bestFreeAtScale) {
      return { rect: bestFreeAtScale, scale, fontScale };
    }
    const fallbackCandidateScore = bestAtScaleScore + (1 - factor) * 0.0005;
    if (fallbackCandidateScore < fallbackScore) {
      fallback = { rect: bestAtScale, scale, fontScale };
      fallbackScore = fallbackCandidateScore;
    }
  }
  return fallback ?? { rect: base, scale: fitScale, fontScale: baseFontScale };
}

export function blockPlacementRect(
  card: BuilderCard,
  block: CardBlock,
  frame?: { width: number; height: number },
  sourceFrame?: { width: number; height: number },
): CardRect {
  return blockPlacement(card, block, frame, sourceFrame).rect;
}

function blockPlacementPatch(block: CardBlock, placement: BlockPlacement): Partial<CardBlock> {
  const patch: Partial<CardBlock> = { rect: placement.rect };
  if ((block.kind === 'title' || block.kind === 'text') && placement.fontScale < 0.999) {
    // Text is laid out in card pixels, so scale its font with the local box.
    patch.fontSize = clamp((block.fontSize ?? 0.065) * placement.fontScale, 0.015, 1);
  }
  return patch;
}

export function normalizeCard(value: unknown, index = 0): BuilderCard {
  const raw = object(value);
  const initial = raw.initial === 'open' || raw.initialState === 'open' ? 'open' : 'closed';
  const openFallback = normalizeVisualState(raw.open, {
    frame: { ...DEFAULT_FRAME, aspect: raw.aspect === 'vertical' ? 'vertical' : raw.aspect === 'square' ? 'square' : 'wide' },
    color: '#1f2937',
  });
  const closedFallback = normalizeVisualState(raw.closed, {
    ...openFallback,
    frame: { ...openFallback.frame, y: 0.4, height: 0.18 },
    contentOpacity: 0.25,
  });
  const open = normalizeVisualState(raw.open ?? raw.openState, openFallback);
  const closed = normalizeVisualState(raw.closed ?? raw.closedState, closedFallback);
  // aspect خصوصیتِ خودِ کارت است، نه دو قاب جدا؛ width/height و جای هر
  // حالت هنوز مستقل editable می‌مانند.
  closed.frame.aspect = open.frame.aspect;
  const blocks = Array.isArray(raw.blocks)
    ? raw.blocks.slice(0, 128).map((block, blockIndex) => normalizeBlock(block, blockIndex))
    : [];
  // شناسه‌های تکراری باعث هدف‌گرفتنِ اشتباه ترک می‌شوند؛ اولین مورد نگه می‌ماند.
  const seen = new Set<string>();
  const uniqueBlocks = blocks.map((block) => ({
    ...block,
    id: uniqueId(block.id, seen),
  }));
  return {
    id: text(raw.id, `card-${index + 1}`) || `card-${index + 1}`,
    templateId: text(raw.templateId) || undefined,
    name: text(raw.name, `کارت ${index + 1}`),
    initial,
    closed,
    open,
    blocks: uniqueBlocks,
  };
}

export function defaultCard(
  aspect: CardAspect = 'wide',
  name = 'کارت تازه',
  palette: CardThemePalette = cardThemePalette(),
): BuilderCard {
  const frame: CardRect = aspect === 'vertical'
    ? { x: 0.1, y: 0.08, width: 0.8, height: 0.84 }
    : aspect === 'square'
      ? { x: 0.1, y: 0.1, width: 0.8, height: 0.8 }
      : { x: 0.1, y: 0.12, width: 0.8, height: 0.76 };
  const open = normalizeVisualState({
    frame: { ...frame, aspect },
    color: palette.surface,
    radius: 0.04,
  });
  const closed = normalizeVisualState({
    frame: { ...frame, y: frame.y + frame.height * 0.36, height: Math.min(frame.height, 0.18) },
    color: palette.closedSurface,
    contentOpacity: 0.2,
    radius: 0.04,
  }, open);
  const card: BuilderCard = {
    id: cardId('card'),
    name,
    initial: 'closed',
    closed,
    open,
    blocks: [defaultBlock('title', 0, palette), defaultBlock('text', 1, palette), defaultBlock('shape', 2, palette)],
  };
  // Design-time items stay fully opaque.  The intentional closed-state fade
  // belongs to playback (`closed.contentOpacity`), not to the default shape
  // or to a newly added block.
  return card;
}

export function normalizeMotionValue(property: CardMotionProperty, value: unknown): CardMotionValue {
  switch (property) {
    case 'rect':
      return normalizeRect(value);
    case 'position':
      return normalizePoint(value);
    case 'color':
      return text(value, '#ffffff');
    case 'opacity':
    case 'contentOpacity':
      return number(value, 1, 0, 1);
    case 'feather':
      return number(value, 0, 0, 0.25);
    case 'radius':
      return number(value, 0, 0, 0.5);
    case 'shape':
      return normalizeShapeValue(value);
    case 'transform':
      return normalizeTransform(value);
    case 'scale':
      return number(value, 1, 0.05, 8);
    case 'z':
      return number(value, 0, -20, 20);
    case 'progress':
      // Subpart reveal values are clamped when sampled. Block-level progress
      // tracks instead store values in the progress element's own min/max domain.
      return number(value, 0);
    default:
      return typeof value === 'number' ? value : text(value);
  }
}

export function normalizeKeyframe(value: unknown, index = 0, property: CardMotionProperty = 'rect'): CardMotionKeyframe {
  const raw = object(value);
  const easing = CARD_MOTION_EASINGS.includes(text(raw.easing) as CardMotionEasing)
    ? (text(raw.easing) as CardMotionEasing)
    : undefined;
  return {
    id: text(raw.id, `key-${index + 1}`) || `key-${index + 1}`,
    at: number(raw.at ?? raw.time, index === 0 ? 0 : 1, 0, 1),
    value: normalizeMotionValue(property, raw.value ?? raw.to ?? raw.from),
    easing,
  };
}

/** Normalize repeat metadata without ever putting Infinity in project JSON. */
export function normalizeMotionLoop(value: unknown): CardMotionLoop | undefined {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = object(value);
  const mode: CardMotionLoopMode = raw.mode === 'finite' || raw.mode === 'infinite'
    ? raw.mode
    : 'once';
  return {
    mode,
    count: Math.round(number(raw.count ?? raw.iterations, mode === 'finite' ? 2 : 1, 1, 1000)),
    yoyo: raw.yoyo === true || raw.direction === 'pingpong',
  };
}

export function normalizeTrack(value: unknown, index = 0): CardMotionTrack {
  const raw = object(value);
  const property = CARD_MOTION_PROPERTIES.includes(text(raw.property) as CardMotionProperty)
    ? (text(raw.property) as CardMotionProperty)
    : 'rect';
  const target = raw.target === 'subpart' || raw.targetType === 'subpart'
    ? 'subpart'
    : raw.target === 'block' || raw.targetType === 'block'
      ? 'block'
      : 'card';
  const rawKeys = Array.isArray(raw.keys)
    ? raw.keys
    : Array.isArray(raw.keyframes)
      ? raw.keyframes
      : [
          { id: `key-${index + 1}-a`, at: 0, value: raw.from ?? raw.startValue },
          { id: `key-${index + 1}-b`, at: 1, value: raw.to ?? raw.endValue },
        ];
  const keys = (rawKeys.length
    ? rawKeys.map((key, keyIndex) => normalizeKeyframe(key, keyIndex, property))
    : [
        normalizeKeyframe({ id: `key-${index + 1}-a`, at: 0, value: raw.from }, 0, property),
        normalizeKeyframe({ id: `key-${index + 1}-b`, at: 1, value: raw.to ?? raw.from }, 1, property),
      ])
  keys.sort((a, b) => a.at - b.at);
  const seenKeys = new Set<string>();
  const uniqueKeys = keys.map((key) => ({
    ...key,
    id: uniqueId(key.id, seenKeys),
  }));
  const easing = CARD_MOTION_EASINGS.includes(text(raw.easing) as CardMotionEasing)
    ? (text(raw.easing) as CardMotionEasing)
    : 'easeInOut';
  const loop = normalizeMotionLoop(raw.loop);
  return {
    id: text(raw.id, `track-${index + 1}`) || `track-${index + 1}`,
    target,
    targetId: text(raw.targetId ?? raw.cardId ?? raw.blockId),
    ...(target === 'subpart' ? { subpartId: text(raw.subpartId ?? raw.partId ?? raw.targetSubpartId) } : {}),
    property,
    start: number(raw.start ?? raw.delay ?? raw.startTime ?? raw.time, 0, 0, 3600),
    duration: number(raw.duration ?? raw.length, 1, 0.01, 3600),
    easing,
    keys: uniqueKeys,
    ...(loop && loop.mode !== 'once' ? { loop } : {}),
  };
}

export function normalizeCustomAspect(value: unknown): { width: number; height: number } | undefined {
  const raw = object(value);
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return undefined;
  return { width: clamp(width, 240, 7680), height: clamp(height, 240, 7680) };
}

/**
 * مهاجرت و نرمال‌سازی JSON. نسخهٔ ۱ قطعی است؛ ورودی‌های بدون version و
 * ساختارهای آزمایشی `rotation`/`keyframes` به همان مدل تبدیل می‌شوند.
 */
export function normalizeCardBuilder(input: unknown): CardBuilderData {
  const outer = object(input);
  const raw = object(outer.builder ?? outer.data ?? outer.cardBuilder ?? input);
  const cards = Array.isArray(raw.cards)
    ? raw.cards.slice(0, 128).map((card, index) => normalizeCard(card, index))
    : [];
  const reusableItems = normalizeReusableItems(raw.reusableItems ?? raw.library ?? []);
  const rawTracks = Array.isArray(raw.tracks)
    ? raw.tracks
    : Array.isArray(raw.motions)
      ? raw.motions
      : [];
  const seenTracks = new Set<string>();
  const tracks = rawTracks.slice(0, 512).map((track, index) => {
    const normalized = normalizeTrack(track, index);
    const id = uniqueId(normalized.id, seenTracks);
    return { ...normalized, id };
  });
  // شناسه‌ها در محدودهٔ پروژه هم یکتا می‌شوند. در دادهٔ نامعتبر با idِ
  // تکراری، مالکِ اول نگه داشته می‌شود و ترکِ مبهم به کارت/بلوک دیگری
  // نسبت داده نمی‌شود.
  const usedCardIds = new Set<string>();
  const usedBlockIds = new Set<string>();
  const uniqueCards = cards.map((card) => {
    const id = uniqueId(card.id, usedCardIds);
    const blocks = card.blocks.map((block) => ({
      ...block,
      id: uniqueId(block.id, usedBlockIds),
    }));
    return { ...card, id, blocks };
  });
  const resolvedCards = uniqueCards.map((card) => ({
    ...card,
    blocks: card.blocks.map((block) => resolveCardBlock(block, reusableItems)),
  }));
  const hasCustomCard = resolvedCards.some(
    (card) => card.open.frame.aspect === 'custom' || card.closed.frame.aspect === 'custom',
  );
  const customAspect =
    normalizeCustomAspect(raw.customAspect) ?? (hasCustomCard ? clone(DEFAULT_CUSTOM_ASPECT) : undefined);
  return {
    version: CARD_BUILDER_VERSION,
    cards: resolvedCards,
    tracks,
    ...(reusableItems.length ? { reusableItems } : {}),
    customAspect,
  };
}

export function normalizeCardTemplate(value: unknown, index = 0): CardTemplate | null {
  const raw = object(value);
  if (!raw.card && !raw.blocks) return null;
  const cardSource = raw.card ?? raw;
  const card = normalizeCard(cardSource, index);
  card.blocks = card.blocks.map((block) => detachBlockReference(block));
  const tracks = Array.isArray(raw.tracks)
    ? raw.tracks.map((track, trackIndex) => normalizeTrack(track, trackIndex))
    : [];
  const customAspect =
    normalizeCustomAspect(raw.customAspect ?? object(cardSource).customAspect) ??
    (card.open.frame.aspect === 'custom' || card.closed.frame.aspect === 'custom'
      ? clone(DEFAULT_CUSTOM_ASPECT)
      : undefined);
  return {
    id: text(raw.id, `template-${index + 1}`) || `template-${index + 1}`,
    name: text(raw.name, card.name),
    savedAt: number(raw.savedAt, 0, 0, Number.MAX_SAFE_INTEGER),
    card: { ...card, templateId: text(raw.id, `template-${index + 1}`) },
    tracks,
    customAspect,
  };
}

export function normalizeCardTemplates(input: unknown): CardTemplate[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  return input
    .slice(0, 128)
    .map((template, index) => normalizeCardTemplate(template, index))
    .filter((template): template is CardTemplate => Boolean(template))
    .map((template) => {
      const id = uniqueId(template.id, seen);
      return { ...template, id, card: { ...template.card, templateId: id } };
    });
}

/* ------------------------------ easing و نمونه‌برداری ------------------------------ */

export function motionEase(name: CardMotionEasing | undefined, value: number): number {
  const t = clamp01(value);
  switch (name ?? 'easeInOut') {
    case 'linear':
      return t;
    case 'easeIn':
      return t * t * t;
    case 'easeOut':
      return 1 - Math.pow(1 - t, 3);
    case 'easeInOut':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'smooth':
      return t * t * (3 - 2 * t);
    case 'gentle':
      return -(Math.cos(Math.PI * t) - 1) / 2;
    case 'snappy':
      return 1 - Math.pow(1 - t, 5);
    case 'dramatic': {
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      return clamp01(eased);
    }
    default:
      return t * t * (3 - 2 * t);
  }
}

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(value: string): Rgba | null {
  const clean = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(clean);
  if (hex) {
    let digits = hex[1];
    if (digits.length === 3) digits = digits.split('').map((part) => part + part).join('');
    if (digits.length === 6) digits += 'ff';
    const n = Number.parseInt(digits, 16);
    return { r: (n >> 24) & 255, g: (n >> 16) & 255, b: (n >> 8) & 255, a: (n & 255) / 255 };
  }
  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i.exec(clean);
  if (rgb) {
    return {
      r: clamp(Number(rgb[1]), 0, 255),
      g: clamp(Number(rgb[2]), 0, 255),
      b: clamp(Number(rgb[3]), 0, 255),
      a: clamp(rgb[4] == null ? 1 : Number(rgb[4]) > 1 ? Number(rgb[4]) / 100 : Number(rgb[4]), 0, 1),
    };
  }
  return null;
}

export function mixColor(from: string, to: string, amount: number): string {
  const a = parseColor(from);
  const b = parseColor(to);
  if (!a || !b) return amount < 0.5 ? from : to;
  const t = clamp01(amount);
  const channel = (x: number, y: number) => Math.round(x + (y - x) * t);
  const alpha = a.a + (b.a - a.a) * t;
  return alpha >= 0.999
    ? `#${[channel(a.r, b.r), channel(a.g, b.g), channel(a.b, b.b)]
        .map((part) => part.toString(16).padStart(2, '0'))
        .join('')}`
    : `rgba(${channel(a.r, b.r)},${channel(a.g, b.g)},${channel(a.b, b.b)},${alpha.toFixed(3)})`;
}

function isRect(value: CardMotionValue): value is CardRect {
  return typeof value === 'object' && value !== null && 'width' in value && 'height' in value;
}

function isTransform(value: CardMotionValue): value is CardTransform3D {
  return typeof value === 'object' && value !== null && 'perspective' in value && 'pivot' in value;
}

function isShape(value: CardMotionValue): value is CardShapeValue {
  return typeof value === 'object' && value !== null && 'kind' in value;
}

function interpolateRect(a: CardRect, b: CardRect, t: number): CardRect {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    width: a.width + (b.width - a.width) * t,
    height: a.height + (b.height - a.height) * t,
  };
}

function interpolatePoint(a: CardPoint, b: CardPoint, t: number): CardPoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function interpolateVec(a: CardVec3, b: CardVec3, t: number): CardVec3 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

function interpolateTransform(a: CardTransform3D, b: CardTransform3D, t: number): CardTransform3D {
  const left = normalizeTransform(a);
  const right = normalizeTransform(b);
  const axisVector = interpolateVec(left.axisVector, right.axisVector, t);
  const length = Math.hypot(axisVector.x, axisVector.y, axisVector.z) || 1;
  return {
    ...left,
    mode: t < 0.5 ? left.mode : right.mode,
    x: left.x + (right.x - left.x) * t,
    y: left.y + (right.y - left.y) * t,
    z: left.z + (right.z - left.z) * t,
    axis: t < 0.5 ? left.axis : right.axis,
    angle: left.angle + (right.angle - left.angle) * t,
    axisVector: { x: axisVector.x / length, y: axisVector.y / length, z: axisVector.z / length },
    pivot: interpolateVec(left.pivot, right.pivot, t),
    perspective: left.perspective + (right.perspective - left.perspective) * t,
    depth: left.depth + (right.depth - left.depth) * t,
    scale: left.scale + (right.scale - left.scale) * t,
  };
}

function interpolateShape(a: CardShapeValue, b: CardShapeValue, t: number): CardShapeValue {
  if (a.kind === 'crossfade') a = a.amount < 0.5 ? a.from : a.to;
  if (b.kind === 'crossfade') b = b.amount < 0.5 ? b.from : b.to;
  if (a.kind !== b.kind) return { kind: 'crossfade', from: a, to: b, amount: t };
  const ap = a.points ?? [];
  const bp = b.points ?? [];
  const ac = a.cornerRadii;
  const bc = b.cornerRadii;
  const cornerRadii = ac || bc
    ? (ac ?? bc)!.map((value, index) =>
        value + ((bc ?? ac)![index] - value) * t,
      ) as CardCornerRadii
    : undefined;
  const withCorners = (shape: CardShapeSpec, points?: CardPoint[]): CardShapeSpec => ({
    ...shape,
    ...(points ? { points } : {}),
    ...(cornerRadii ? { cornerRadii } : {}),
  });
  if (!ap.length && !bp.length) return withCorners(a);
  const count = Math.max(ap.length, bp.length);
  if (count < 3) return withCorners(t < 0.5 ? a : b);
  const sample = (points: CardPoint[], index: number): CardPoint => {
    if (!points.length) return { x: 0.5, y: 0.5 };
    const position = (index / count) * points.length;
    const base = Math.floor(position) % points.length;
    const next = (base + 1) % points.length;
    return interpolatePoint(points[base], points[next], position - Math.floor(position));
  };
  return withCorners(
    { kind: a.kind },
    Array.from({ length: count }, (_, index) =>
      interpolatePoint(sample(ap, index), sample(bp, index), t),
    ),
  );
}

/** میان‌یابیِ نوع‌محور؛ شکل‌های ناسازگار با crossfade جابه‌جا می‌شوند. */
export function interpolateMotionValue(
  property: CardMotionProperty,
  from: CardMotionValue,
  to: CardMotionValue,
  amount: number,
): CardMotionValue {
  const t = clamp01(amount);
  switch (property) {
    case 'rect':
      return isRect(from) && isRect(to) ? interpolateRect(from, to, t) : t < 0.5 ? from : to;
    case 'position':
      return typeof from === 'object' && from && 'x' in from && typeof to === 'object' && to && 'x' in to
        ? interpolatePoint(from as CardPoint, to as CardPoint, t)
        : t < 0.5
          ? from
          : to;
    case 'color':
      return typeof from === 'string' && typeof to === 'string' ? mixColor(from, to, t) : t < 0.5 ? from : to;
    case 'opacity':
    case 'contentOpacity':
    case 'feather':
    case 'progress':
    case 'radius':
    case 'scale':
    case 'z':
      return typeof from === 'number' && typeof to === 'number' ? from + (to - from) * t : t < 0.5 ? from : to;
    case 'shape':
      return isShape(from) && isShape(to) ? interpolateShape(from, to, t) : t < 0.5 ? from : to;
    case 'transform':
      return isTransform(from) && isTransform(to) ? interpolateTransform(from, to, t) : t < 0.5 ? from : to;
    default:
      return t < 0.5 ? from : to;
  }
}

/** Sample the keyframes at a normalized position inside one pass. */
function sampleMotionPass(track: CardMotionTrack, local: number): CardMotionValue | null {
  if (!track.keys.length) return null;
  const keys = [...track.keys].sort((a, b) => a.at - b.at);
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (local <= first.at) return clone(first.value);
  if (local >= last.at) return clone(last.value);
  for (let index = 0; index < keys.length - 1; index += 1) {
    const a = keys[index];
    const b = keys[index + 1];
    if (local < a.at || local > b.at) continue;
    const span = Math.max(0.000001, b.at - a.at);
    const amount = motionEase(a.easing ?? track.easing, (local - a.at) / span);
    return interpolateMotionValue(track.property, a.value, b.value, amount);
  }
  return clone(last.value);
}

/**
 * نمونه‌برداریِ قطعیِ یک ترک در ثانیهٔ صحنه. قبل از شروع مقدار نخست و بعد از
 * پایان مقدار آخر نگه داشته می‌شود. loop فقط زمانی فعال است که در JSON ذخیره
 * شده باشد؛ بنابراین ترک‌های قدیمی بدون تغییر رفتار می‌کنند.
 *
 * `count` در finite به معنی تعداد passهای کامل است. در yoyo پاس دوم به عقب
 * پخش می‌شود؛ یعنی یک pass رشد و پاس بعدی جمع‌شدن است.
 */
export function sampleMotion(track: CardMotionTrack, time: number): CardMotionValue | null {
  if (!track.keys.length) return null;
  const loop = track.loop;
  const duration = Math.max(0.000001, track.duration);
  if (!loop || loop.mode === 'once') {
    const local = track.duration > 0 ? (time - track.start) / track.duration : time >= track.start ? 1 : 0;
    return sampleMotionPass(track, local);
  }
  if (time < track.start) return sampleMotionPass(track, 0);
  const elapsed = Math.max(0, time - track.start);
  if (loop.mode === 'finite') {
    const count = Math.max(1, Math.round(loop.count));
    const total = duration * count;
    if (elapsed >= total) {
      const lastPassIsReverse = loop.yoyo && count % 2 === 0;
      return sampleMotionPass(track, lastPassIsReverse ? 0 : 1);
    }
  }
  const pass = Math.floor(elapsed / duration);
  const within = elapsed - pass * duration;
  const reverse = loop.yoyo && pass % 2 === 1;
  const local = reverse ? 1 - within / duration : within / duration;
  return sampleMotionPass(track, local);
}

/** Number of visible passes represented by the editable track. */
export function motionPassCount(track: CardMotionTrack): number {
  return track.loop?.mode === 'finite' ? Math.max(1, Math.round(track.loop.count)) : 1;
}

/** Total timeline footprint; infinite loops still need one visible pass. */
export function motionTrackDuration(track: CardMotionTrack): number {
  return track.duration * motionPassCount(track);
}

export function motionTrackEnd(track: CardMotionTrack): number {
  return track.start + motionTrackDuration(track);
}

/**
 * Return the pass-local playhead for an absolute time.  On a yoyo reverse
 * pass the stored key position runs from 1 to 0, just as sampleMotion does.
 */
export function motionKeyPositionInPass(
  track: CardMotionTrack,
  time: number,
  pass = 0,
): number {
  const duration = Math.max(0.000001, track.duration);
  const passIndex = Math.max(0, Math.floor(pass));
  const within = clamp01((time - track.start - passIndex * duration) / duration);
  const reverse = track.loop?.yoyo === true && passIndex % 2 === 1;
  return reverse ? 1 - within : within;
}

/** Absolute timeline time of a stored keyframe in one repeated pass. */
export function motionKeyTime(
  track: CardMotionTrack,
  keyPosition: number,
  pass = 0,
): number {
  const passIndex = Math.max(0, Math.floor(pass));
  const at = clamp01(keyPosition);
  const reverse = track.loop?.yoyo === true && passIndex % 2 === 1;
  return track.start + (passIndex + (reverse ? 1 - at : at)) * track.duration;
}

/**
 * Resize one edge in timeline seconds without losing finite-loop passes.
 * The stored `duration` remains the duration of a single pass.
 */
export function resizeMotionTrack(
  track: CardMotionTrack,
  edge: 'start' | 'end',
  delta: number,
  timelineDuration: number,
): CardMotionTrack {
  const passes = motionPassCount(track);
  const minimum = 0.01 * passes;
  const oldEnd = motionTrackEnd(track);
  if (edge === 'start') {
    const maxStart = Math.max(0, oldEnd - minimum);
    const start = clamp(track.start + delta, 0, maxStart);
    return { ...track, start, duration: Math.max(0.01, (oldEnd - start) / passes) };
  }
  const lower = track.start + minimum;
  const upper = Math.max(lower, timelineDuration);
  const end = clamp(oldEnd + delta, lower, upper);
  return { ...track, duration: Math.max(0.01, (end - track.start) / passes) };
}

/** Map an absolute playhead time to the keyframe position in one loop pass. */
export function motionKeyPosition(track: CardMotionTrack, time: number): number {
  const duration = Math.max(0.000001, track.duration);
  const elapsed = Math.max(0, time - track.start);
  const loop = track.loop;
  if (!loop || loop.mode === 'once') return clamp((time - track.start) / duration, 0, 1);
  if (loop.mode === 'finite') {
    const count = Math.max(1, Math.round(loop.count));
    if (elapsed >= duration * count) return loop.yoyo && count % 2 === 0 ? 0 : 1;
  }
  const pass = Math.floor(elapsed / duration);
  return motionKeyPositionInPass(track, time, pass);
}

/* ------------------------------ حالت کارت در زمان ------------------------------ */

export interface SampledSubpart {
  opacity: number;
  progress: number;
  color?: string;
  transform?: CardTransform3D;
  rect?: CardRect;
}

export interface SampledCard extends BuilderCard {
  current: CardVisualState;
  /** blockId → subpartId؛ شناسهٔ subpart می‌تواند در دو بلوک تکرار شود. */
  subparts: Record<string, Record<string, SampledSubpart>>;
}

/** Alpha applied to card content, excluding the card body itself. */
export function effectiveCardContentOpacity(sampled: Pick<SampledCard, 'current'>): number {
  return sampled.current.opacity * sampled.current.contentOpacity;
}

/** Alpha of a block (or one of its subparts) after all parent alphas. */
export function effectiveCardBlockOpacity(
  sampled: SampledCard,
  blockId: string,
  subpartId?: string,
): number | null {
  const block = sampled.blocks.find((entry) => entry.id === blockId);
  if (!block) return null;
  const subpartAlpha = subpartId ? sampled.subparts[blockId]?.[subpartId]?.opacity ?? 1 : 1;
  return effectiveCardContentOpacity(sampled) * block.opacity * subpartAlpha;
}

/** Pixel size of a block inside the current card frame. */
function blockPixelSize(
  block: CardBlock,
  current: CardVisualState,
  frame?: { width: number; height: number },
): { width: number; height: number } {
  const logical = frame ?? aspectSize(current.frame.aspect);
  const cardWidth = Math.max(1, current.frame.width * logical.width);
  const cardHeight = Math.max(1, current.frame.height * logical.height);
  return {
    width: Math.max(1, block.rect.width * cardWidth),
    height: Math.max(1, block.rect.height * cardHeight),
  };
}

/** Editor-only base-state selection; playback keeps the card's initial state. */
export interface CardSampleOptions {
  baseState?: 'closed' | 'open';
  /** Project-level definitions used to resolve placements before sampling. */
  reusableItems?: readonly CardReusableItem[];
  /** Logical output frame; radial chart geometry needs its aspect ratio. */
  frame?: { width: number; height: number };
}

function applyCardValue(current: CardVisualState, property: CardMotionProperty, value: CardMotionValue): CardVisualState {
  const next = { ...current, frame: { ...current.frame }, transform: { ...current.transform, pivot: { ...current.transform.pivot }, axisVector: { ...current.transform.axisVector } } };
  switch (property) {
    case 'rect':
      if (isRect(value)) next.frame = { ...next.frame, ...value };
      break;
    case 'position':
      if (typeof value === 'object' && value && 'x' in value) {
        const point = value as CardPoint;
        next.frame = { ...next.frame, x: point.x, y: point.y };
      }
      break;
    case 'color':
      if (typeof value === 'string') next.color = value;
      break;
    case 'opacity':
      if (typeof value === 'number') next.opacity = clamp01(value);
      break;
    case 'contentOpacity':
      if (typeof value === 'number') next.contentOpacity = clamp01(value);
      break;
    case 'feather':
      if (typeof value === 'number') next.feather = clamp(value, 0, 0.25);
      break;
    case 'radius': {
      if (typeof value === 'number') {
        next.radius = clamp(value, 0, 0.5);
        next.shape = withUniformCornerRadii(next.shape, next.radius);
      }
      break;
    }
    case 'shape':
      if (isShape(value)) next.shape = value;
      break;
    case 'transform':
      if (isTransform(value)) next.transform = normalizeTransform(value);
      break;
    case 'scale':
      if (typeof value === 'number') next.transform.scale = clamp(value, 0.05, 8);
      break;
    case 'z':
      if (typeof value === 'number') next.transform.depth = clamp(value, -20, 20);
      break;
    default:
      break;
  }
  return next;
}

function applyBlockValue(block: CardBlock, property: CardMotionProperty, value: CardMotionValue): CardBlock {
  const next = { ...block, rect: { ...block.rect }, transform: { ...block.transform, pivot: { ...block.transform.pivot }, axisVector: { ...block.transform.axisVector } } };
  switch (property) {
    case 'rect':
      if (isRect(value)) next.rect = { ...next.rect, ...value };
      break;
    case 'position':
      if (typeof value === 'object' && value && 'x' in value) {
        const point = value as CardPoint;
        next.rect = { ...next.rect, x: point.x, y: point.y };
      }
      break;
    case 'color':
      if (typeof value === 'string') next.color = value;
      break;
    case 'opacity':
    case 'contentOpacity':
      if (typeof value === 'number') next.opacity = clamp01(value);
      break;
    case 'feather':
      if (typeof value === 'number') next.feather = clamp(value, 0, 0.25);
      break;
    case 'radius': {
      if (typeof value === 'number') {
        next.radius = clamp(value, 0, 0.5);
        next.shape = withUniformCornerRadii(next.shape, next.radius);
      }
      break;
    }
    case 'shape':
      if (isShape(value)) next.shape = value;
      break;
    case 'transform':
      if (isTransform(value)) next.transform = normalizeTransform(value);
      break;
    case 'scale':
      if (typeof value === 'number') next.transform.scale = clamp(value, 0.05, 8);
      break;
    case 'z':
      if (typeof value === 'number') next.transform.depth = clamp(value, -20, 20);
      break;
    case 'progress':
      if (block.kind === 'progress' && typeof value === 'number') {
        const data = normalizeProgressData(block.progress);
        next.progress = {
          ...data,
          value: data.max > data.min ? clamp(value, data.min, data.max) : value,
        };
      }
      break;
    default:
      break;
  }
  return next;
}

function applySubpartValue(
  current: SampledSubpart,
  property: CardMotionProperty,
  value: CardMotionValue,
  baseRect?: CardRect,
): SampledSubpart {
  const next = { ...current };
  switch (property) {
    case 'opacity':
    case 'contentOpacity':
      if (typeof value === 'number') next.opacity = clamp01(value);
      break;
    case 'progress':
      if (typeof value === 'number') next.progress = clamp01(value);
      break;
    case 'color':
      if (typeof value === 'string') next.color = value;
      break;
    case 'transform':
      if (isTransform(value)) next.transform = normalizeTransform(value);
      break;
    case 'scale':
      if (typeof value === 'number') {
        next.transform = normalizeTransform({ ...(next.transform ?? {}), scale: clamp(value, 0.05, 8) });
      }
      break;
    case 'rect':
      if (isRect(value)) next.rect = { ...next.rect, ...value };
      break;
    case 'position':
      if (typeof value === 'object' && value && 'x' in value && 'y' in value) {
        const point = value as CardPoint;
        // Position moves a subpart; it must not turn an unknown rect into a
        // zero-sized rectangle.  The caller supplies the stable geometry.
        const rect = next.rect ?? baseRect ?? { x: 0, y: 0, width: 0, height: 0 };
        next.rect = { ...rect, x: point.x, y: point.y };
      }
      break;
    default:
      break;
  }
  return next;
}

/**
 * همهٔ ترک‌های کارت را در یک زمان اعمال می‌کند. ترک‌هایی که هنوز شروع نشده‌اند
 * حالت پایه را تغییر نمی‌دهند؛ ترکِ فعال بعدی روی همان خاصیت سوار می‌شود.
 * برای هر بازدید، time محلی همان beat به sampleCard داده می‌شود؛ بنابراین
 * ترتیب انیمیشن و subpartها با scrub/export یکی می‌ماند.
 */
export function sampleCard(
  card: BuilderCard,
  tracks: readonly CardMotionTrack[],
  time: number,
  options: CardSampleOptions = {},
): SampledCard {
  if (options.reusableItems) {
    card = {
      ...card,
      blocks: card.blocks.map((block) => resolveCardBlock(block, options.reusableItems)),
    };
  }
  // The editor can inspect either base state without changing the playback
  // initial state.  Export and Scene Director omit this option and therefore
  // retain the existing initial-state behavior.
  const baseState = options.baseState ?? card.initial;
  const base = baseState === 'open' ? card.open : card.closed;
  let current = normalizeVisualState(base);
  const collection = sampleCollectionBlocks(card.blocks, time, motionEase);
  const blocks = collection.blocks;
  const subparts: SampledCard['subparts'] = collection.subparts;
  const ordered = tracks
    .map((track, index) => ({ track, index }))
    .sort((a, b) => a.track.start - b.track.start || a.index - b.index);
  // Subpart reveal tracks need their first keyframe as the base before the
  // track starts (a progress track created as 0 → 1 must start hidden).
  // Card/block tracks deliberately retain their legacy "before start = base"
  // behavior, so this initialization is restricted to target === 'subpart'.
  const subpartInitial = new Map<string, {
    blockIndex: number;
    subpartId: string;
    property: CardMotionProperty;
    value: CardMotionValue;
  }>();
  for (const { track } of ordered) {
    if (track.target !== 'subpart' || !track.subpartId) continue;
    const key = JSON.stringify([track.targetId, track.subpartId, track.property]);
    if (subpartInitial.has(key)) continue;
    const blockIndex = blocks.findIndex((block) => block.id === track.targetId);
    if (blockIndex < 0 || !hasSubpart(blocks[blockIndex], track.subpartId)) continue;
    const value = sampleMotion(track, time);
    if (value != null) subpartInitial.set(key, { blockIndex, subpartId: track.subpartId, property: track.property, value });
    // Keep the geometry available when the first position key is applied below.
  }
  for (const initial of subpartInitial.values()) {
    const block = blocks[initial.blockIndex];
    const previous = subparts[block.id]?.[initial.subpartId] ?? { opacity: 1, progress: 1 };
    subparts[block.id] = {
      ...(subparts[block.id] ?? {}),
      [initial.subpartId]: applySubpartValue(
        previous,
        initial.property,
        initial.value,
        subpartRect(
          block,
          initial.subpartId,
          options.frame ? blockPixelSize(block, current, options.frame) : undefined,
        ) ?? undefined,
      ),
    };
  }
  // A block-level progress track is data animation, not a legacy visual
  // track. Hold its first value before the track starts so delayed scene
  // instances do not flash the final value.
  const blockProgressInitial = new Map<string, CardMotionValue>();
  for (const { track } of ordered) {
    if (track.target !== 'block' || track.property !== 'progress' || blockProgressInitial.has(track.targetId)) continue;
    const block = blocks.find((entry) => entry.id === track.targetId);
    if (!block || block.kind !== 'progress') continue;
    const value = sampleMotion(track, time);
    if (value != null) blockProgressInitial.set(track.targetId, value);
  }
  for (const [targetId, value] of blockProgressInitial) {
    const index = blocks.findIndex((entry) => entry.id === targetId);
    if (index >= 0) blocks[index] = applyBlockValue(blocks[index], 'progress', value);
  }
  for (const { track } of ordered) {
    if (time < track.start) continue;
    const value = sampleMotion(track, time);
    if (value == null) continue;
    if (track.target === 'card') {
      if (track.targetId && track.targetId !== card.id) continue;
      current = applyCardValue(current, track.property, value);
      continue;
    }
    const index = blocks.findIndex((block) => block.id === track.targetId);
    if (index < 0) continue;
    if (track.target === 'subpart') {
      const subpartId = track.subpartId;
      if (!subpartId) continue;
      const block = blocks[index];
      if (!hasSubpart(block, subpartId)) continue;
      const previous = subparts[block.id]?.[subpartId] ?? { opacity: 1, progress: 1 };
      subparts[block.id] = {
        ...(subparts[block.id] ?? {}),
        [subpartId]: applySubpartValue(
          previous,
          track.property,
          value,
          subpartRect(
            block,
            subpartId,
            options.frame ? blockPixelSize(block, current, options.frame) : undefined,
          ) ?? undefined,
        ),
      };
      continue;
    }
    blocks[index] = applyBlockValue(blocks[index], track.property, value);
  }
  return { ...card, current, blocks, subparts };
}

/* ------------------------------ عملیات ویرایش و قالب ------------------------------ */

function rectsOverlap(a: CardRect, b: CardRect): boolean {
  const width = Math.max(0,
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0,
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height > 0;
}

export function addBlock(
  card: BuilderCard,
  kind: CardBlockKind,
  palette: CardThemePalette = cardThemePalette(),
  frame?: { width: number; height: number },
  options: { preserveSize?: boolean } = {},
): BuilderCard {
  const block = defaultBlock(kind, card.blocks.length, palette);
  let placement = blockPlacement(card, block, frame, undefined, options);
  if (
    options.preserveSize &&
    card.blocks.some((other) => rectsOverlap(placement.rect, other.rect))
  ) {
    // Keep the authored size whenever a free slot exists.  If it does not,
    // use the established uniform packing pass instead of stacking a large
    // chart or radio on top of existing content.
    placement = blockPlacement(card, block, frame, undefined, {});
  }
  const placed = normalizeBlock({
    ...block,
    ...blockPlacementPatch(block, placement),
  }, card.blocks.length);
  return { ...card, blocks: [...card.blocks, placed] };
}

export function duplicateBlock(card: BuilderCard, blockId: string): BuilderCard {
  const index = card.blocks.findIndex((block) => block.id === blockId);
  if (index < 0) return card;
  const copy = clone(card.blocks[index]);
  copy.id = cardId('block');
  copy.rect = { ...copy.rect, x: clamp(copy.rect.x + 0.03, -1, 3), y: clamp(copy.rect.y + 0.03, -1, 3) };
  const blocks = [...card.blocks];
  blocks.splice(index + 1, 0, copy);
  return { ...card, blocks };
}

export function deleteBlock(card: BuilderCard, blockId: string): BuilderCard {
  return { ...card, blocks: card.blocks.filter((block) => block.id !== blockId) };
}

/** جابه‌جایی با شناسه، نه با index؛ بنابراین ترک‌ها همچنان هدف درست دارند. */
export function moveBlock(card: BuilderCard, blockId: string, direction: -1 | 1): BuilderCard {
  const from = card.blocks.findIndex((block) => block.id === blockId);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= card.blocks.length) return card;
  const blocks = [...card.blocks];
  const [block] = blocks.splice(from, 1);
  blocks.splice(to, 0, block);
  return { ...card, blocks };
}

export function reorderBlock(card: BuilderCard, blockId: string, to: number): BuilderCard {
  const from = card.blocks.findIndex((block) => block.id === blockId);
  if (from < 0) return card;
  const blocks = [...card.blocks];
  const [block] = blocks.splice(from, 1);
  blocks.splice(Math.round(clamp(to, 0, blocks.length)), 0, block);
  return { ...card, blocks };
}

/** Normalize a partial block edit against the current block.  In particular,
 * a partial rect/transform/data patch must not reset its omitted siblings to
 * defaults; reusable overrides keep their own partial representation below. */
function normalizedBlockPatch(
  block: CardBlock,
  patch: Partial<CardBlock>,
  index: number,
): Record<string, unknown> {
  const blockRecord = block as unknown as Record<string, unknown>;
  const patchRecord = patch as unknown as Record<string, unknown>;
  const input: Record<string, unknown> = { ...blockRecord, ...patchRecord };
  if (patch.rect) input.rect = normalizeRect({ ...block.rect, ...patch.rect }, block.rect);
  if (patch.transform) input.transform = normalizeTransform(patch.transform, block.transform);
  if (patch.shape) input.shape = normalizeShapeValue(patch.shape, block.shape);
  for (const key of BLOCK_DATA_KEYS) {
    const value = patchRecord[key];
    const base = blockRecord[key];
    if (value === undefined || value == null) continue;
    if (base && value && typeof base === 'object' && typeof value === 'object'
      && !Array.isArray(base) && !Array.isArray(value)) {
      input[key] = { ...(base as Record<string, unknown>), ...(value as Record<string, unknown>) };
    }
  }
  const normalized = normalizeBlock(input, index) as unknown as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(patchRecord)) {
    if (key === 'id' || key === 'sourceId' || key === 'overrides' || patchRecord[key] === undefined) continue;
    result[key] = clone(normalized[key]);
  }
  return result;
}

export function updateBlock(card: BuilderCard, blockId: string, patch: Partial<CardBlock>): BuilderCard {
  return {
    ...card,
    blocks: card.blocks.map((block, index) => {
      if (block.id !== blockId) return block;
      // Changing the element kind is an explicit detach, not a hidden change
      // to the shared definition.  All ordinary inspector edits stay local.
      if (block.sourceId && patch.kind && patch.kind !== block.kind) {
        return normalizeBlock({
          ...block,
          ...patch,
          id: block.id,
          sourceId: undefined,
          overrides: undefined,
        }, index);
      }
      const metadataEdit = 'sourceId' in patch || 'overrides' in patch;
      const normalizedPatch = normalizedBlockPatch(block, patch, index);
      if (!block.sourceId || metadataEdit) {
        const directPatch = { ...normalizedPatch };
        if ('sourceId' in patch) directPatch.sourceId = patch.sourceId;
        if ('overrides' in patch) directPatch.overrides = patch.overrides;
        const patchRecord = patch as unknown as Record<string, unknown>;
        if (Object.values(patchRecord).some((value) => value === undefined)) {
          // Preserve the legacy meaning of an explicitly undefined optional
          // field (for example mediaId: undefined clears the image).
          const undefinedNormalized = normalizeBlock({ ...block, ...patch }, index) as unknown as Record<string, unknown>;
          for (const key of Object.keys(patchRecord)) {
            if (patchRecord[key] === undefined && key !== 'id' && key !== 'sourceId' && key !== 'overrides') {
              directPatch[key] = undefinedNormalized[key];
            }
          }
        }
        return normalizeBlock({ ...block, ...directPatch, id: block.id }, index);
      }
      const overrides: Record<string, unknown> = clone(block.overrides ?? {}) as Record<string, unknown>;
      const localPatch = normalizedPatch;
      const blockRecord = block as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(patch)) {
        if (key === 'id' || key === 'sourceId' || key === 'overrides' || key === 'kind') continue;
        if (value === undefined) {
          delete overrides[key];
          delete localPatch[key];
          continue;
        }
        if (key === 'rect' && value && typeof value === 'object' && !Array.isArray(value)) {
          // Inspectors send a complete rect.  Store only fields whose value
          // actually changed, while retaining existing overrides on fields
          // that the inspector did not touch.
          const previous = object(overrides.rect);
          const next = { ...previous };
          const incoming = value as Record<string, unknown>;
          for (const field of ['x', 'y', 'width', 'height'] as const) {
            if (!hasOwn(incoming, field)) continue;
            const current = blockRecord.rect as Record<string, unknown>;
            if (incoming[field] !== current[field]) next[field] = clone(incoming[field]);
            else if (!hasOwn(previous, field)) delete next[field];
          }
          if (Object.keys(next).length) overrides.rect = next;
          else delete overrides.rect;
          continue;
        }
        const unchanged = JSON.stringify(value) === JSON.stringify(blockRecord[key]);
        if (!unchanged) overrides[key] = clone(value);
        else if (!hasOwn(overrides, key)) delete overrides[key];
        // If an override already exists and the incoming value equals the
        // effective value, it was not an edit; keep that override intact.
      }
      const normalizedOverrides = normalizeBlockOverrides(overrides, block.kind, block.chart?.kind);
      return normalizeBlock({
        ...block,
        ...localPatch,
        id: block.id,
        overrides: normalizedOverrides,
      }, index);
    }),
  };
}

export function updateCard(card: BuilderCard, patch: Partial<BuilderCard>): BuilderCard {
  return normalizeCard({ ...card, ...patch, id: card.id }, 0);
}

export function adaptCardToAspect(card: BuilderCard, aspect: CardAspect): BuilderCard {
  const next = clone(card);
  next.closed.frame.aspect = aspect;
  next.open.frame.aspect = aspect;
  return next;
}

function neutralOrDarkColor(value: string): boolean {
  const clean = value.replace('#', '').trim();
  if (!/^[0-9a-f]{3}$/i.test(clean) && !/^[0-9a-f]{6}$/i.test(clean)) return true;
  const full = clean.length === 3 ? clean.split('').map((part) => part + part).join('') : clean;
  const numberValue = Number.parseInt(full, 16);
  const rgb = [(numberValue >> 16) & 255, (numberValue >> 8) & 255, numberValue & 255];
  return Math.max(...rgb) - Math.min(...rgb) < 28 || luminance(value) < 0.28;
}

function recolorTextColor(value: string, palette: CardThemePalette): string {
  return neutralOrDarkColor(value)
    ? palette.ink
    : readableOn(palette.surface, palette.accent, 3);
}

function recolorSurfaceColor(value: string, palette: CardThemePalette): string {
  // رنگِ انیمیشن بدنه هم در همان خانوادهٔ سطحِ پوسته می‌ماند؛ روشناییِ
  // keyframeها حفظ می‌شود تا انیمیشن رنگ از بین نرود.
  return mixHex(palette.closedSurface, palette.surface, clamp01(luminance(value)));
}

function recolorTrack(
  track: CardMotionTrack,
  card: BuilderCard | undefined,
  palette: CardThemePalette,
): CardMotionTrack {
  if (track.property !== 'color') return clone(track);
  const block = track.target === 'block' || track.target === 'subpart'
    ? card?.blocks.find((entry) => entry.id === track.targetId)
    : undefined;
  const recolor = (value: string): string => {
    if (track.target === 'card') return recolorSurfaceColor(value, palette);
    if (!block || block.kind === 'title' || block.kind === 'text') {
      return recolorTextColor(value, palette);
    }
    return palette.accent;
  };
  return {
    ...clone(track),
    keys: track.keys.map((key) => ({
      ...key,
      value: typeof key.value === 'string' ? recolor(key.value) : key.value,
    })),
  };
}

/** بازرنگِ کارت بدون تغییر شناسه، هندسه، محتوا یا زمان‌بندی. */
export function recolorCard(
  card: BuilderCard,
  tracks: readonly CardMotionTrack[],
  palette: CardThemePalette,
): { card: BuilderCard; tracks: CardMotionTrack[] } {
  const next = clone(card);
  next.open = { ...next.open, color: palette.surface };
  next.closed = { ...next.closed, color: palette.closedSurface };
  next.blocks = next.blocks.map((block) => ({
    ...block,
    color: block.kind === 'title' || block.kind === 'text' ? palette.ink : palette.accent,
  }));
  return {
    card: next,
    tracks: tracks.map((track) => recolorTrack(track, next, palette)),
  };
}

/** همهٔ کارت‌ها و ترک‌های یک پروژهٔ Card Builder با یک پالت. */
export function recolorCardBuilder(
  data: CardBuilderData,
  palette: CardThemePalette,
): CardBuilderData {
  const cards = data.cards.map((card) => recolorCard(card, [], palette).card);
  const tracks = data.tracks.map((track) => {
    const card = track.target === 'card'
      ? cards.find((entry) => entry.id === track.targetId)
      : cards.find((entry) => entry.blocks.some((block) => block.id === track.targetId));
    return recolorTrack(track, card, palette);
  });
  const reusableItems = data.reusableItems?.map((item) => ({
    ...item,
    definition: {
      ...item.definition,
      color: item.definition.kind === 'title' || item.definition.kind === 'text' ? palette.ink : palette.accent,
    },
  }));
  return resolveCardBuilder({
    ...data,
    cards,
    tracks,
    ...(reusableItems ? { reusableItems } : {}),
  });
}

export function instantiateTemplate(
  template: CardTemplate,
  aspect?: CardAspect,
  palette?: CardThemePalette,
): { card: BuilderCard; tracks: CardMotionTrack[]; customAspect?: { width: number; height: number } } {
  const selectedAspect = aspect ?? template.card.open.frame.aspect;
  const card = adaptCardToAspect(clone(template.card), selectedAspect);
  card.id = cardId('card');
  card.templateId = template.id;
  card.name = template.name;
  // شناسهٔ بلوک هم در هر نمونه یکتا می‌شود تا ترک‌های یک نمونه
  // روی نمونهٔ دیگر با همان بلوک‌های کپی‌شده اثر نگذارند.
  const blockIds = new Map<string, string>();
  card.blocks = card.blocks.map((block) => {
    const id = cardId('block');
    blockIds.set(block.id, id);
    const inline = detachBlockReference(block);
    inline.id = id;
    return inline;
  });
  const tracks = clone(template.tracks).map((track) => ({
    ...track,
    id: cardId('track'),
    targetId: track.target === 'card' ? card.id : blockIds.get(track.targetId) ?? track.targetId,
  }));
  const recolored = palette ? recolorCard(card, tracks, palette) : { card, tracks };
  return {
    card: recolored.card,
    tracks: recolored.tracks,
    customAspect:
      selectedAspect === 'custom'
        ? clone(template.customAspect ?? DEFAULT_CUSTOM_ASPECT)
        : undefined,
  };
}

export function saveTemplate(
  card: BuilderCard,
  tracks: readonly CardMotionTrack[],
  name = card.name,
  customAspect?: { width: number; height: number },
): CardTemplate {
  const savedCard = clone(card);
  savedCard.name = name;
  // Templates are self-contained snapshots, like before reusable items were
  // introduced.  They must not retain a reference to a project library that
  // is not stored in the template itself.
  savedCard.blocks = savedCard.blocks.map((block) => detachBlockReference(block));
  const id = cardId('template');
  savedCard.templateId = id;
  const savedCustomAspect =
    normalizeCustomAspect(customAspect) ??
    (savedCard.open.frame.aspect === 'custom' || savedCard.closed.frame.aspect === 'custom'
      ? clone(DEFAULT_CUSTOM_ASPECT)
      : undefined);
  return {
    id,
    name,
    savedAt: Date.now(),
    card: savedCard,
    tracks: clone(tracks).map((track) => ({ ...track, targetId: track.target === 'card' ? savedCard.id : track.targetId })),
    customAspect: savedCustomAspect,
  };
}

export function builderWithCard(data: CardBuilderData, card: BuilderCard, tracks: readonly CardMotionTrack[] = []): CardBuilderData {
  const next = normalizeCardBuilder(data);
  const index = next.cards.findIndex((entry) => entry.id === card.id);
  const previous = index >= 0 ? next.cards[index] : null;
  const cards = [...next.cards];
  if (index >= 0) cards[index] = card;
  else cards.push(card);
  const oldCardTracks = previous
    ? tracksForCard(next, previous.id)
    : [];
  const oldTrackIds = new Set(oldCardTracks.map((track) => track.id));
  // هم ترک‌های خودِ کارت و هم ترک‌های بلوک‌های نسخهٔ قبلی را جایگزین می‌کنیم؛
  // ترک‌های کارت‌های دیگر دست‌نخورده می‌مانند.
  const retained = next.tracks.filter((track) => !oldTrackIds.has(track.id));
  return { ...next, cards, tracks: [...retained, ...clone(tracks)] };
}

export function removeCard(data: CardBuilderData, cardIdValue: string): CardBuilderData {
  const next = normalizeCardBuilder(data);
  const cards = next.cards.filter((card) => card.id !== cardIdValue);
  const cardIds = new Set(cards.map((card) => card.id));
  const blockIds = new Set(cards.flatMap((card) => card.blocks.map((block) => block.id)));
  const removed = cards.length !== next.cards.length;
  // فقط داده‌ای که از ابتدا تک‌کارتی بوده می‌تواند targetId خالیِ legacy داشته
  // باشد؛ بعد از حذف یکی از چند کارت، آن ترک مبهم به کارتِ باقی‌مانده نشت نکند.
  const legacySingleCardTrack = !removed && next.cards.length === 1;
  return {
    ...next,
    cards,
    // علاوه بر ترک‌های کارت حذف‌شده، ترکِ orphan شده هم پاک می‌شود تا پس از
    // کاهش تعداد کارت‌ها، targetId خالی به کارتِ دیگری نشت نکند.
    tracks: next.tracks.filter((track) =>
      track.target === 'card'
        ? track.targetId ? cardIds.has(track.targetId) : legacySingleCardTrack
        : blockIds.has(track.targetId),
    ),
  };
}

export function tracksForCard(data: CardBuilderData, cardIdValue: string): CardMotionTrack[] {
  const card = data.cards.find((entry) => entry.id === cardIdValue);
  if (!card) return [];
  const blockIds = new Set(card.blocks.map((block) => block.id));
  // targetId خالی فقط در پروژهٔ تک‌کارتی برای سازگاری با JSON آزمایشیِ قدیمی
  // پذیرفته می‌شود؛ در پروژهٔ چندکارتی به کارت دیگر نشت نمی‌کند.
  const legacySingleCardTrack = data.cards.length === 1;
  return data.tracks.filter(
    (track) =>
      (track.target === 'card' && (track.targetId === cardIdValue || (legacySingleCardTrack && !track.targetId))) ||
      ((track.target === 'block' || track.target === 'subpart') && blockIds.has(track.targetId)),
  );
}


export function newTrack(
  card: BuilderCard,
  block?: CardBlock,
  property: CardMotionProperty = 'rect',
  subpartId?: string,
  frame?: { width: number; height: number },
): CardMotionTrack {
  const target = subpartId && block ? 'subpart' : block ? 'block' : 'card';
  const targetId = block?.id ?? card.id;
  if (subpartId && block) {
    // Keep the legacy normalized geometry for callers that do not provide a
    // output frame; the editor and renderer pass it for radial charts.
    const blockSize = frame ? blockPixelSize(block, card.open, frame) : undefined;
    const initial: CardMotionValue = property === 'progress'
      ? 0
      : property === 'opacity' || property === 'contentOpacity'
        ? 0
        : property === 'color'
          ? block.color
          : property === 'transform'
            ? clone(block.transform)
            : property === 'rect'
              ? clone(subpartRect(block, subpartId, blockSize) ?? block.rect)
              : property === 'position'
                ? (() => { const rect = subpartRect(block, subpartId, blockSize) ?? block.rect; return { x: rect.x, y: rect.y }; })()
                : property === 'scale'
                  ? block.transform.scale
                  : property === 'z'
                    ? block.transform.depth
                  : property === 'feather'
                    ? 0
                    : property === 'radius'
                      ? block.radius
                      : clone(block.shape);
    const final: CardMotionValue = property === 'progress' || property === 'opacity' || property === 'contentOpacity' ? 1 : initial;
    return normalizeTrack({
      id: cardId('track'), target, targetId, subpartId, property, start: 0, duration: 1, easing: 'easeInOut',
      keys: [
        { id: cardId('key'), at: 0, value: initial },
        { id: cardId('key'), at: 1, value: final },
      ],
    });
  }
  let from: CardMotionValue;
  let to: CardMotionValue;
  if (!block) {
    // ترکِ تازه حالت فعلی را به حالت مقابل می‌برد: پیش‌فرض بسته → باز،
    // و اگر شروع روی «باز» باشد، باز → بسته. recipeهای اختصاصی مقادیر
    // صریح closed/open خود را دارند.
    const opening = card.initial !== 'open';
    const fromState = opening ? card.closed : card.open;
    const toState = opening ? card.open : card.closed;
    from = property === 'rect'
      ? clone(fromState.frame)
      : property === 'transform'
        ? clone(fromState.transform)
        : property === 'color'
          ? fromState.color
          : property === 'opacity'
            ? fromState.opacity
            : property === 'contentOpacity'
              ? fromState.contentOpacity
              : property === 'feather'
                ? fromState.feather ?? 0
                : property === 'radius'
                  ? fromState.radius
                  : property === 'shape'
                  ? clone(fromState.shape)
                  : property === 'position'
                    ? { x: fromState.frame.x, y: fromState.frame.y }
                    : property === 'scale'
                      ? fromState.transform.scale
                      : fromState.transform.depth;
    to = property === 'rect'
      ? clone(toState.frame)
      : property === 'transform'
        ? clone(toState.transform)
        : property === 'color'
          ? toState.color
          : property === 'opacity'
            ? toState.opacity
            : property === 'contentOpacity'
              ? toState.contentOpacity
              : property === 'feather'
                ? toState.feather ?? 0
                : property === 'radius'
                  ? toState.radius
                  : property === 'shape'
                  ? clone(toState.shape)
                  : property === 'position'
                    ? { x: toState.frame.x, y: toState.frame.y }
                    : property === 'scale'
                      ? toState.transform.scale
                      : toState.transform.depth;
  } else {
    from = property === 'progress' && block.kind === 'progress'
      ? normalizeProgressData(block.progress).min
      : property === 'rect'
      ? clone(block.rect)
      : property === 'transform'
        ? clone(block.transform)
        : property === 'color'
          ? block.color
          : property === 'opacity' || property === 'contentOpacity'
            ? 0
            : property === 'feather'
              ? 0
              : property === 'radius'
                ? block.radius
                : property === 'shape'
                  ? clone(block.shape)
                  : property === 'position'
                    ? { x: block.rect.x, y: block.rect.y }
                    : property === 'scale'
                      ? block.transform.scale
                      : block.transform.depth;
    to = property === 'progress' && block.kind === 'progress'
      ? normalizeProgressData(block.progress).value
      : property === 'rect'
      ? clone(block.rect)
      : property === 'transform'
        ? clone(block.transform)
        : property === 'color'
          ? block.color
          : property === 'opacity' || property === 'contentOpacity'
            ? block.opacity
            : property === 'feather'
              ? block.feather ?? 0
              : property === 'radius'
                ? block.radius
                : property === 'shape'
                  ? clone(block.shape)
                  : property === 'position'
                    ? { x: block.rect.x, y: block.rect.y }
                    : property === 'scale'
                      ? block.transform.scale
                      : block.transform.depth;
  }
  return normalizeTrack({
    id: cardId('track'),
    target,
    targetId,
    property,
    start: 0,
    duration: 1,
    easing: 'easeInOut',
    keys: [
      { id: cardId('key'), at: 0, value: from },
      { id: cardId('key'), at: 1, value: to },
    ],
  });
}

/** Create an editable, ease-in-out progress value track in the element domain. */
export function newProgressValueTrack(
  block: CardBlock,
  fromValue: number,
  toValue: number,
  start = 0,
  duration = 1.2,
): CardMotionTrack {
  const data = normalizeProgressData(block.progress);
  const from = data.max > data.min ? clamp(fromValue, data.min, data.max) : fromValue;
  const to = data.max > data.min ? clamp(toValue, data.min, data.max) : toValue;
  return normalizeTrack({
    id: cardId('track'),
    target: 'block',
    targetId: block.id,
    property: 'progress',
    start,
    duration: Math.max(0.01, duration),
    easing: 'easeInOut',
    keys: [
      { id: cardId('key'), at: 0, value: from },
      { id: cardId('key'), at: 1, value: to },
    ],
  });
}

/* ------------------------------ هندسهٔ سه‌بعدی ------------------------------ */

export interface CardFrameSize {
  width: number;
  height: number;
}

export function aspectSize(aspect: CardAspect, custom?: { width: number; height: number }): CardFrameSize {
  if (aspect === 'vertical') return { width: 900, height: 1600 };
  if (aspect === 'square') return { width: 1200, height: 1200 };
  if (aspect === 'custom') {
    return normalizeCustomAspect(custom) ?? { width: 1200, height: 900 };
  }
  return { width: 1600, height: 900 };
}

export function rotateAroundAxis(point: CardVec3, pivot: CardVec3, axis: CardVec3, degrees: number): CardVec3 {
  const length = Math.hypot(axis.x, axis.y, axis.z) || 1;
  const unit = { x: axis.x / length, y: axis.y / length, z: axis.z / length };
  const p = { x: point.x - pivot.x, y: point.y - pivot.y, z: point.z - pivot.z };
  const angle = (degrees * Math.PI) / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dot = unit.x * p.x + unit.y * p.y + unit.z * p.z;
  const cross = {
    x: unit.y * p.z - unit.z * p.y,
    y: unit.z * p.x - unit.x * p.z,
    z: unit.x * p.y - unit.y * p.x,
  };
  return {
    x: pivot.x + p.x * c + cross.x * s + unit.x * dot * (1 - c),
    y: pivot.y + p.y * c + cross.y * s + unit.y * dot * (1 - c),
    z: pivot.z + p.z * c + cross.z * s + unit.z * dot * (1 - c),
  };
}

export interface ProjectedCardPoint extends CardVec3 {
  scale: number;
}

/**
 * نقطهٔ محلی کارت (پیکسل نسبت به گوشهٔ بالا-چپ) را با pivot/axis/perspective
 * به مختصات قاب می‌برد. `shortSide` برای normalized z/depth استفاده می‌شود.
 */
export function projectCardPoint(
  point: CardPoint & { z?: number },
  rect: CardRect,
  transform: CardTransform3D,
  frame: CardFrameSize,
): ProjectedCardPoint {
  const width = Math.max(1, rect.width * frame.width);
  const height = Math.max(1, rect.height * frame.height);
  const shortSide = Math.max(1, Math.min(frame.width, frame.height));
  const originX = rect.x * frame.width;
  const originY = rect.y * frame.height;
  const pivot = {
    x: transform.pivot.x * width,
    y: transform.pivot.y * height,
    z: transform.pivot.z * shortSide,
  };
  let local = {
    x: point.x - pivot.x,
    y: point.y - pivot.y,
    z: (point.z ?? 0) - pivot.z,
  };
  local = {
    x: local.x * transform.scale,
    y: local.y * transform.scale,
    z: local.z * transform.scale,
  };
  let rotated: CardVec3;
  if (transform.mode === 'axis') {
    rotated = rotateAroundAxis(local, { x: 0, y: 0, z: 0 }, transform.axisVector, transform.angle);
  } else {
    rotated = rotateAroundAxis(local, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, transform.x);
    rotated = rotateAroundAxis(rotated, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, transform.y);
    rotated = rotateAroundAxis(rotated, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, transform.z);
  }
  rotated.z += transform.depth * shortSide;
  const focal = transform.perspective > 0 ? transform.perspective * shortSide : Number.POSITIVE_INFINITY;
  const denominator = Number.isFinite(focal) ? Math.max(shortSide * 0.05, focal + rotated.z) : focal;
  const perspectiveScale = Number.isFinite(focal) ? focal / denominator : 1;
  return {
    x: originX + pivot.x + rotated.x * perspectiveScale,
    y: originY + pivot.y + rotated.y * perspectiveScale,
    z: rotated.z,
    scale: perspectiveScale,
  };
}

export function projectCardRect(
  rect: CardRect,
  transform: CardTransform3D,
  frame: CardFrameSize,
): Array<ProjectedCardPoint> {
  const width = rect.width * frame.width;
  const height = rect.height * frame.height;
  return [
    projectCardPoint({ x: 0, y: 0 }, rect, transform, frame),
    projectCardPoint({ x: width, y: 0 }, rect, transform, frame),
    projectCardPoint({ x: width, y: height }, rect, transform, frame),
    projectCardPoint({ x: 0, y: height }, rect, transform, frame),
  ];
}

/** ماتریس affine برای حالت بدون پرسپکتیو/شبکهٔ بافتی. */
export function affineForQuad(quad: Array<{ x: number; y: number }>, width: number, height: number): [number, number, number, number, number, number] {
  const [a, b, , d] = quad;
  return [
    (b.x - a.x) / Math.max(1, width),
    (b.y - a.y) / Math.max(1, width),
    (d.x - a.x) / Math.max(1, height),
    (d.y - a.y) / Math.max(1, height),
    a.x,
    a.y,
  ];
}

/** MediaItem فقط برای انتخاب تصویر در UI؛ مدل کارت src را نمی‌پذیرد. */
export function mediaForBlock(media: readonly MediaItem[], block: CardBlock): MediaItem | null {
  return media.find((item) => item.id === block.mediaId && item.kind !== 'video') ?? null;
}

/** خلاصهٔ قابل‌نمایش برای لیست ترک‌ها. */
export function trackLabel(track: CardMotionTrack): string {
  const property: Record<CardMotionProperty, string> = {
    rect: 'اندازه/جای کارت',
    position: 'جابه‌جایی',
    color: 'رنگ',
    opacity: 'شفافیت',
    contentOpacity: 'شفافیت محتوا',
    feather: 'نرم‌کردن لبه',
    radius: 'گردی یکنواخت',
    shape: 'شکل / گوشه‌ها',
    transform: 'چرخش سه‌بعدی',
    scale: 'مقیاس',
    z: 'عمق',
    progress: 'پیشرفت نمایش',
  };
  return `${track.target === 'card' ? 'کارت' : track.target === 'subpart' ? 'زیربخش' : 'بلوک'} · ${property[track.property]}`;
}
