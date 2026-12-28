/**
 * هندسه و اعمالِ ویرایشِ مستقیمِ Card Builder.
 *
 * این فایل مثل `cardMotion` به DOM وابسته نیست. رندررِ بوم فقط مختصاتِ
 * projected را می‌دهد؛ همین توابع تشخیص کلیک، دستگیرهٔ تغییرِ اندازه و
 * نوشتنِ مقدار روی base/keyframe را انجام می‌دهند. بنابراین رفتارِ ویرایشِ
 * مستقیم با مدلِ ذخیره‌شده و خروجی یکی است.
 */
import type {
  BuilderCard,
  CardBlock,
  CardCornerRadii,
  CardMotionProperty,
  CardMotionTrack,
  CardMotionValue,
  CardRect,
  CardShapeValue,
  CardTransform3D,
  CardVec3,
  CardVisualState,
  CardProgressData,
} from '../types';
import {
  cardId,
  clamp,
  clamp01,
  clone,
  motionKeyPosition,
  normalizeRect,
  normalizeTransform,
  normalizeTrack,
  normalizeVisualState,
  projectCardPoint,
  projectCardRect,
  uniformCornerRadii,
  withUniformCornerRadii,
  updateBlock,
  updateCard,
  type CardFrameSize,
  type SampledCard,
} from './cardMotion';
import {
  normalizeProgressData,
  normalizeRadioData,
  normalizeToggleData,
  subpartIds,
  subpartRect,
} from './cardData';

export type CardEditTarget = { kind: 'card' | 'block'; id: string };
export type CardHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export type CardCornerHandle = 'nw' | 'ne' | 'se' | 'sw';
export type CardDirectMode = 'move' | 'resize' | 'rotate' | 'corner';

export interface CardQuadPoint {
  x: number;
  y: number;
}

export interface CardQuadBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DirectEditResult {
  card: BuilderCard;
  tracks: CardMotionTrack[];
  keyId?: string;
}

const HANDLES: readonly CardHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
export const CARD_CORNER_HANDLES: readonly CardCornerHandle[] = ['nw', 'ne', 'se', 'sw'];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRectValue(value: CardMotionValue): value is CardRect {
  return isObject(value) && typeof value.width === 'number' && typeof value.height === 'number';
}

function isPointValue(value: CardMotionValue): value is { x: number; y: number } {
  return isObject(value) && typeof value.x === 'number' && typeof value.y === 'number' && !('width' in value);
}

function isTransformValue(value: CardMotionValue): value is CardTransform3D {
  return isObject(value) && 'perspective' in value && 'pivot' in value;
}

function isShapeValue(value: CardMotionValue): value is CardShapeValue {
  return isObject(value) && typeof value.kind === 'string';
}

function numeric(value: CardMotionValue): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** چهار گوشِ projectedِ کارت یا بلوک در مختصاتِ logical frame. */
export function cardTargetQuad(
  sampled: SampledCard,
  target: CardEditTarget,
  frame: CardFrameSize,
): CardQuadPoint[] | null {
  const current = sampled.current;
  if (target.kind === 'card') {
    if (target.id !== sampled.id) return null;
    return projectCardRect(
      {
        x: current.frame.x,
        y: current.frame.y,
        width: current.frame.width,
        height: current.frame.height,
      },
      current.transform,
      frame,
    );
  }
  const block = sampled.blocks.find((entry) => entry.id === target.id);
  if (!block) return null;
  const cardWidth = Math.max(1, current.frame.width * frame.width);
  const cardHeight = Math.max(1, current.frame.height * frame.height);
  // بلوک ابتدا در سطحِ خودِ کارت projected می‌شود؛ سپس همان تبدیلِ کارت
  // روی چهار گوشش اعمال می‌شود تا با `renderCardFrame` کاملاً هم‌راستا باشد.
  const localQuad = projectCardRect(block.rect, block.transform, {
    width: cardWidth,
    height: cardHeight,
  });
  // `projectCardPoint` expects the rect in normalized frame units, while
  // `point` is relative to the card surface in pixels. Passing a pixel rect
  // here would multiply the origin/width by the frame size a second time.
  // The block's projected z is already rasterized into that surface; the
  // card transform sees a flat point with z=0.
  const cardRect = {
    x: current.frame.x,
    y: current.frame.y,
    width: current.frame.width,
    height: current.frame.height,
  };
  return localQuad.map((point) => projectCardPoint({ x: point.x, y: point.y, z: 0 }, cardRect, current.transform, frame));
}

export function quadBounds(quad: readonly CardQuadPoint[]): CardQuadBounds {
  if (!quad.length) return { x: 0, y: 0, width: 0, height: 0 };
  const xs = quad.map((point) => point.x);
  const ys = quad.map((point) => point.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** ray-casting؛ برای چهار گوشِ چرخیده هم درست کار می‌کند. */
export function pointInQuad(point: CardQuadPoint, quad: readonly CardQuadPoint[]): boolean {
  if (quad.length < 3) return false;
  let inside = false;
  for (let index = 0, previous = quad.length - 1; index < quad.length; previous = index, index += 1) {
    const a = quad[index];
    const b = quad[previous];
    const crosses = a.y > point.y !== b.y > point.y;
    if (crosses && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** انتخابِ.topmost بلوک؛ اگر روی بلوک نباشد، بدنهٔ کارت انتخاب می‌شود. */
export function pickCardTarget(
  sampled: SampledCard,
  frame: CardFrameSize,
  point: CardQuadPoint,
): CardEditTarget | null {
  const cardTarget = { kind: 'card', id: sampled.id } as const;
  const cardQuad = cardTargetQuad(sampled, cardTarget, frame);
  if (!cardQuad || !pointInQuad(point, cardQuad)) return null;
  for (let index = sampled.blocks.length - 1; index >= 0; index -= 1) {
    const block = sampled.blocks[index];
    const target = { kind: 'block', id: block.id } as const;
    const quad = cardTargetQuad(sampled, target, frame);
    if (quad && pointInQuad(point, quad)) return target;
  }
  return cardTarget;
}

export interface CardSubpartTarget {
  blockId: string;
  subpartId: string;
}

/** Project a block-local subpart through block and card transforms. */
export function subpartTargetQuad(
  sampled: SampledCard,
  target: CardSubpartTarget,
  frame: CardFrameSize,
): CardQuadPoint[] | null {
  const block = sampled.blocks.find((entry) => entry.id === target.blockId);
  if (!block) return null;
  const state = sampled.subparts[block.id]?.[target.subpartId];
  const current = sampled.current;
  const cardWidth = Math.max(1, current.frame.width * frame.width);
  const cardHeight = Math.max(1, current.frame.height * frame.height);
  const blockWidth = Math.max(1, block.rect.width * cardWidth);
  const blockHeight = Math.max(1, block.rect.height * cardHeight);
  const rect = state?.rect ?? subpartRect(block, target.subpartId, { width: blockWidth, height: blockHeight });
  if (!rect) return null;
  const localQuad = projectCardRect(
    rect,
    state?.transform ?? normalizeTransform({}),
    { width: blockWidth, height: blockHeight },
  );
  const blockQuad = localQuad.map((point) => projectCardPoint(
    { x: point.x, y: point.y, z: 0 },
    block.rect,
    block.transform,
    { width: cardWidth, height: cardHeight },
  ));
  return blockQuad.map((point) => projectCardPoint(
    { x: point.x, y: point.y, z: 0 },
    current.frame,
    current.transform,
    frame,
  ));
}

/** Pick the smallest/most specific element part before its generic container. */
export function pickCardSubpartTarget(
  sampled: SampledCard,
  frame: CardFrameSize,
  point: CardQuadPoint,
): CardSubpartTarget | null {
  for (let blockIndex = sampled.blocks.length - 1; blockIndex >= 0; blockIndex -= 1) {
    const block = sampled.blocks[blockIndex];
    const blockQuad = cardTargetQuad(sampled, { kind: 'block', id: block.id }, frame);
    if (!blockQuad || !pointInQuad(point, blockQuad)) continue;
    const ids = subpartIds(block);
    const collectionIds = block.kind === 'radio'
      ? block.radio?.options.map((option) => option.id) ?? []
      : block.kind === 'chart'
        ? block.chart?.points.map((point) => point.id) ?? []
        : [];
    const genericIds = ids.filter((id) => !collectionIds.includes(id)).sort((a, b) => {
      const priority = (id: string) => id === 'thumb' || id === 'dot' || id === 'fill' ? 0 : id === 'track' || id === 'well' || id === 'label' ? 2 : 1;
      return priority(a) - priority(b);
    });
    for (const subpartId of [...collectionIds, ...genericIds]) {
      const quad = subpartTargetQuad(sampled, { blockId: block.id, subpartId }, frame);
      if (quad && pointInQuad(point, quad)) return { blockId: block.id, subpartId };
    }
  }
  return null;
}

export type CardElementDirectEdit =
  | { kind: 'radio-select'; blockId: string; optionId: string }
  | { kind: 'toggle'; blockId: string }
  | { kind: 'progress-set'; blockId: string; value: number };

/** Convert a normalized pointer position on a progress track to its data value. */
export function progressValueAtRatio(data: CardProgressData, ratio: number): number {
  if (data.max <= data.min) return data.value;
  const directionRatio = data.direction === 'rtl' ? 1 - clamp01(ratio) : clamp01(ratio);
  const raw = data.min + directionRatio * (data.max - data.min);
  const step = data.step && data.step > 0 ? data.step : 0;
  const stepped = step ? data.min + Math.round((raw - data.min) / step) * step : raw;
  return Number(clamp(stepped, data.min, data.max).toFixed(6));
}

/** Pure, non-mutating widget interaction used by canvas double-click. */
export function applyElementDirectEdit(card: BuilderCard, edit: CardElementDirectEdit): BuilderCard {
  const block = card.blocks.find((entry) => entry.id === edit.blockId);
  if (!block) return card;
  if (edit.kind === 'radio-select' && block.kind === 'radio') {
    const radio = normalizeRadioData(block.radio);
    const option = radio.options.find((entry) => entry.id === edit.optionId);
    if (!option || option.disabled || radio.disabled) return card;
    return updateBlock(card, block.id, { radio: { ...radio, selectedId: option.id, checked: true } });
  }
  if (edit.kind === 'toggle' && block.kind === 'toggle') {
    const data = normalizeToggleData(block.toggle);
    if (data.disabled) return card;
    return updateBlock(card, block.id, { toggle: { ...data, on: !data.on } });
  }
  if (edit.kind === 'progress-set' && block.kind === 'progress') {
    const data = normalizeProgressData(block.progress);
    if (data.max <= data.min) return card;
    return updateBlock(card, block.id, { progress: { ...data, value: clamp(edit.value, data.min, data.max) } });
  }
  return card;
}

/** تغییرِ اندازه با ثابت ماندنِ لبهٔ مقابل؛ مقادیر normalized هستند. */
export function resizeCardRect(
  rect: CardRect,
  handle: CardHandle,
  dx: number,
  dy: number,
): CardRect {
  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.width;
  let bottom = rect.y + rect.height;
  if (handle.includes('w')) left += dx;
  if (handle.includes('e')) right += dx;
  if (handle.includes('n')) top += dy;
  if (handle.includes('s')) bottom += dy;
  const min = 0.01;
  if (right - left < min) {
    if (handle.includes('w')) left = right - min;
    else right = left + min;
  }
  if (bottom - top < min) {
    if (handle.includes('n')) top = bottom - min;
    else bottom = top + min;
  }
  return normalizeRect(
    { x: left, y: top, width: right - left, height: bottom - top },
    rect,
  );
}

export function handlesForSelection(): readonly CardHandle[] {
  return HANDLES;
}

/** نقطهٔ هر دستگیرهٔ resize روی چهار گوش projected. */
export function cardHandlePoint(
  quad: readonly CardQuadPoint[],
  handle: CardHandle,
): CardQuadPoint {
  if (quad.length < 4) return { x: 0, y: 0 };
  if (handle === 'nw') return quad[0];
  if (handle === 'ne') return quad[1];
  if (handle === 'se') return quad[2];
  if (handle === 'sw') return quad[3];
  const edge = handle === 'n'
    ? [quad[0], quad[1]]
    : handle === 'e'
      ? [quad[1], quad[2]]
      : handle === 's'
        ? [quad[2], quad[3]]
        : [quad[3], quad[0]];
  return { x: (edge[0].x + edge[1].x) / 2, y: (edge[0].y + edge[1].y) / 2 };
}

/**
 * دستهٔ دایره‌ای گوشه کمی داخل چهار گوش قرار می‌گیرد تا با دستهٔ مربعی
 * resize همان نقطه تداخل نکند. offset در مختصات logical frame است.
 */
export function cornerHandlePoint(
  quad: readonly CardQuadPoint[],
  handle: CardCornerHandle,
  offset = 18,
): CardQuadPoint {
  if (quad.length < 4) return { x: 0, y: 0 };
  const corner = cardHandlePoint(quad, handle);
  const center = quad.reduce(
    (sum, point) => ({ x: sum.x + point.x / quad.length, y: sum.y + point.y / quad.length }),
    { x: 0, y: 0 },
  );
  const dx = center.x - corner.x;
  const dy = center.y - corner.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.001) return corner;
  const inset = Math.min(Math.max(0, offset), distance * 0.35);
  return { x: corner.x + (dx / distance) * inset, y: corner.y + (dy / distance) * inset };
}

/**
 * projectionِ drag روی جهتِ درونِ همان گوشه. مثبت = گردی و منفی = چمفر.
 * این تابع pure است و برای آزمون‌های هندسی هم قابل استفاده است.
 */
export function cornerRadiusFromDrag(
  startRadius: number,
  start: CardQuadPoint,
  current: CardQuadPoint,
  quad: readonly CardQuadPoint[],
  handle: CardCornerHandle,
): number {
  if (quad.length < 4) return clamp(startRadius, -0.5, 0.5);
  const corner = cardHandlePoint(quad, handle);
  const center = quad.reduce(
    (sum, point) => ({ x: sum.x + point.x / quad.length, y: sum.y + point.y / quad.length }),
    { x: 0, y: 0 },
  );
  const dx = center.x - corner.x;
  const dy = center.y - corner.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return clamp(startRadius, -0.5, 0.5);
  const inwardX = dx / length;
  const inwardY = dy / length;
  const inwardDistance = (current.x - start.x) * inwardX + (current.y - start.y) * inwardY;
  const bounds = quadBounds(quad);
  const size = Math.max(1, Math.min(bounds.width, bounds.height));
  return clamp(startRadius + inwardDistance / size, -0.5, 0.5);
}

/** مقدارِ همان گوشه؛ اگر override نباشد از radius یکنواخت می‌آید. */
export function cornerRadiusAt(
  shape: CardShapeValue,
  radius: number,
  handle: CardCornerHandle,
): number {
  const spec = shape.kind === 'crossfade' ? shape.to : shape;
  const index = CARD_CORNER_HANDLES.indexOf(handle);
  return spec.cornerRadii?.[index] ?? uniformCornerRadii(radius)[index];
}

/** فقط همان گوشه را عوض می‌کند و points/kind و سه گوشهٔ دیگر را حفظ می‌کند. */
export function withCornerRadius(
  shape: CardShapeValue,
  radius: number,
  handle: CardCornerHandle,
  value: number,
): CardShapeValue {
  const spec = shape.kind === 'crossfade' ? shape.to : shape;
  const corners: CardCornerRadii = spec.cornerRadii ? [...spec.cornerRadii] : uniformCornerRadii(radius);
  const index = CARD_CORNER_HANDLES.indexOf(handle);
  corners[index] = clamp(value, -0.5, 0.5);
  return { ...spec, cornerRadii: corners };
}

/** نقطهٔ دستهٔ چرخش؛ بیرون از لبهٔ بالای چهار گوش و عمود بر آن. */
export function rotateHandlePoint(quad: readonly CardQuadPoint[], offset = 34): CardQuadPoint {
  if (quad.length < 2) return { x: 0, y: -offset };
  const a = quad[0];
  const b = quad[1];
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return {
    x: (a.x + b.x) / 2 + ((b.y - a.y) / length) * offset,
    y: (a.y + b.y) / 2 - ((b.x - a.x) / length) * offset,
  };
}

/** چرخشِ صفحه با دستهٔ روی بوم؛ بقیهٔ پارامترهای 3D حفظ می‌شوند. */
export function rotateCardTransform(transform: CardTransform3D, degrees: number): CardTransform3D {
  if (transform.mode === 'axis') {
    return normalizeTransform(
      {
        ...transform,
        axis: 'custom',
        axisVector: { x: 0, y: 0, z: 1 } satisfies CardVec3,
        angle: transform.angle + degrees,
      },
      transform,
    );
  }
  return normalizeTransform({ ...transform, mode: 'euler', z: transform.z + degrees }, transform);
}

/** مقدارِ sampledِ هدف؛ مبنای درگ روی همان چیزی است که کاربر می‌بیند. */
export function valueAtTarget(
  sampled: SampledCard,
  target: CardEditTarget,
  property: CardMotionProperty,
): CardMotionValue | null {
  if (target.kind === 'card') {
    const current = sampled.current;
    switch (property) {
      case 'rect':
        return clone(current.frame);
      case 'position':
        return { x: current.frame.x, y: current.frame.y };
      case 'color':
        return current.color;
      case 'opacity':
        return current.opacity;
      case 'contentOpacity':
        return current.contentOpacity;
      case 'feather':
        return current.feather ?? 0;
      case 'radius':
        return current.radius;
      case 'shape':
        return clone(current.shape);
      case 'transform':
        return clone(current.transform);
      case 'scale':
        return current.transform.scale;
      case 'z':
        return current.transform.depth;
      default:
        return null;
    }
  }
  const block = sampled.blocks.find((entry) => entry.id === target.id);
  if (!block) return null;
  switch (property) {
    case 'rect':
      return clone(block.rect);
    case 'position':
      return { x: block.rect.x, y: block.rect.y };
    case 'color':
      return block.color;
    case 'opacity':
    case 'contentOpacity':
      return block.opacity;
    case 'feather':
      return block.feather ?? 0;
    case 'radius':
      return block.radius;
    case 'shape':
      return clone(block.shape);
    case 'transform':
      return clone(block.transform);
    case 'scale':
      return block.transform.scale;
    case 'z':
      return block.transform.depth;
    case 'progress':
      return block.kind === 'progress' ? normalizeProgressData(block.progress).value : null;
    default:
      return null;
  }
}

function latestTrack(
  tracks: readonly CardMotionTrack[],
  target: CardEditTarget,
  properties: readonly CardMotionProperty[],
  time: number,
): CardMotionTrack | undefined {
  return tracks
    .filter(
      (track) =>
        track.target === target.kind &&
        track.targetId === target.id &&
        properties.includes(track.property) &&
        time >= track.start,
    )
    .sort((a, b) => b.start - a.start)[0];
}

/** property مناسب برای درگ؛ اگر ترکِ فعال باشد همان keyframe ویرایش می‌شود. */
export function directPropertyFor(
  target: CardEditTarget,
  tracks: readonly CardMotionTrack[],
  time: number,
  mode: CardDirectMode,
): CardMotionProperty {
  if (mode === 'resize') return 'rect';
  if (mode === 'rotate') return 'transform';
  if (mode === 'corner') return 'shape';
  const track = latestTrack(tracks, target, ['position', 'rect'], time);
  return track?.property ?? 'position';
}

/**
 * نوشتنِ یک مقدار روی نزدیک‌ترین keyframe یا ساختِ keyframe در زمانِ فعلی.
 * `keyId` در طولِ یک درگ ثابت می‌ماند تا هر pointermove یک keyframe تازه نسازد.
 */
export function upsertTrackKey(
  track: CardMotionTrack,
  time: number,
  value: CardMotionValue,
  keyId?: string,
  index = 0,
): { track: CardMotionTrack; keyId: string } {
  const at = motionKeyPosition(track, time);
  const keys = track.keys.map((key) => ({ ...key, value: clone(key.value) }));
  let id = keyId;
  let keyIndex = id ? keys.findIndex((key) => key.id === id) : -1;
  if (keyIndex < 0 && !id) {
    let distance = Number.POSITIVE_INFINITY;
    keys.forEach((key, cursor) => {
      const nextDistance = Math.abs(key.at - at);
      if (nextDistance < distance) {
        distance = nextDistance;
        keyIndex = cursor;
        id = key.id;
      }
    });
    // بین دو keyframe، یک کلیدِ میانی می‌سازیم تا مقدارِ لحظهٔ درگ دقیق باشد.
    if (distance > 0.08) {
      keyIndex = -1;
      id = undefined;
    }
  }
  if (keyIndex < 0 && id) {
    const atIndex = keys.findIndex((key) => Math.abs(key.at - at) < 0.0001);
    if (atIndex >= 0) {
      keyIndex = atIndex;
      id = keys[atIndex].id;
    }
  }
  if (keyIndex >= 0 && id) {
    keys[keyIndex] = { ...keys[keyIndex], at, value: clone(value) };
  } else {
    if (!id) id = cardId('key');
    keys.push({ id, at, value: clone(value) });
  }
  keys.sort((a, b) => a.at - b.at);
  const next = normalizeTrack({ ...track, keys }, index);
  return { track: next, keyId: next.keys.find((key) => key.id === id)?.id ?? id ?? '' };
}

function patchVisualState(
  state: CardVisualState,
  property: CardMotionProperty,
  value: CardMotionValue,
): CardVisualState {
  const next: CardVisualState = {
    ...state,
    frame: { ...state.frame },
    transform: {
      ...state.transform,
      pivot: { ...state.transform.pivot },
      axisVector: { ...state.transform.axisVector },
    },
  };
  switch (property) {
    case 'rect':
      if (isRectValue(value)) next.frame = { ...next.frame, ...normalizeRect(value, next.frame) };
      break;
    case 'position':
      if (isPointValue(value)) next.frame = { ...next.frame, x: value.x, y: value.y };
      break;
    case 'color':
      if (typeof value === 'string') next.color = value;
      break;
    case 'opacity':
      if (numeric(value) !== null) next.opacity = clamp(numeric(value) ?? 0, 0, 1);
      break;
    case 'contentOpacity':
      if (numeric(value) !== null) next.contentOpacity = clamp(numeric(value) ?? 0, 0, 1);
      break;
    case 'feather':
      if (numeric(value) !== null) next.feather = clamp(numeric(value) ?? 0, 0, 0.25);
      break;
    case 'radius':
      if (numeric(value) !== null) {
        next.radius = clamp(numeric(value) ?? 0, 0, 0.5);
        next.shape = withUniformCornerRadii(next.shape, next.radius);
      }
      break;
    case 'shape':
      if (isShapeValue(value)) next.shape = clone(value);
      break;
    case 'transform':
      if (isTransformValue(value)) next.transform = normalizeTransform(value, next.transform);
      break;
    case 'scale':
      if (numeric(value) !== null) next.transform.scale = clamp(numeric(value) ?? 1, 0.05, 8);
      break;
    case 'z':
      if (numeric(value) !== null) next.transform.depth = clamp(numeric(value) ?? 0, -20, 20);
      break;
    default:
      break;
  }
  return normalizeVisualState(next, state);
}

function patchBlock(
  card: BuilderCard,
  block: CardBlock,
  property: CardMotionProperty,
  value: CardMotionValue,
): BuilderCard {
  const patch: Partial<CardBlock> = {};
  switch (property) {
    case 'rect':
      if (isRectValue(value)) patch.rect = normalizeRect(value, block.rect);
      break;
    case 'position':
      if (isPointValue(value)) patch.rect = { ...block.rect, x: value.x, y: value.y };
      break;
    case 'color':
      if (typeof value === 'string') patch.color = value;
      break;
    case 'opacity':
    case 'contentOpacity':
      if (numeric(value) !== null) patch.opacity = clamp(numeric(value) ?? 0, 0, 1);
      break;
    case 'feather':
      if (numeric(value) !== null) patch.feather = clamp(numeric(value) ?? 0, 0, 0.25);
      break;
    case 'radius':
      if (numeric(value) !== null) {
        const radius = clamp(numeric(value) ?? 0, 0, 0.5);
        patch.radius = radius;
        patch.shape = withUniformCornerRadii(block.shape, radius);
      }
      break;
    case 'shape':
      if (isShapeValue(value)) patch.shape = clone(value);
      break;
    case 'transform':
      if (isTransformValue(value)) patch.transform = normalizeTransform(value, block.transform);
      break;
    case 'scale':
      if (numeric(value) !== null) patch.transform = { ...block.transform, scale: clamp(numeric(value) ?? 1, 0.05, 8) };
      break;
    case 'z':
      if (numeric(value) !== null) patch.transform = { ...block.transform, depth: clamp(numeric(value) ?? 0, -20, 20) };
      break;
    case 'progress':
      if (block.kind === 'progress' && numeric(value) !== null) {
        const data = normalizeProgressData(block.progress);
        patch.progress = {
          ...data,
          value: data.max > data.min ? clamp(numeric(value) ?? data.value, data.min, data.max) : numeric(value) ?? data.value,
        };
      }
      break;
    default:
      break;
  }
  return updateBlock(card, block.id, patch);
}

/**
 * اعمالِ مقدارِ مستقیم روی base یا track. اگر ترکِ مربوطه شروع شده باشد،
 * مقدار روی keyframe نوشته می‌شود؛ در غیر این صورت روی حالت بسته/باز یا بلوک.
 */
export function applyDirectValue({
  card,
  tracks,
  target,
  property,
  value,
  state,
  time,
  keyId,
}: {
  card: BuilderCard;
  tracks: readonly CardMotionTrack[];
  target: CardEditTarget;
  property: CardMotionProperty;
  value: CardMotionValue;
  state: 'closed' | 'open';
  time: number;
  keyId?: string;
}): DirectEditResult {
  const track = latestTrack(tracks, target, [property], time);
  if (track) {
    const index = tracks.findIndex((entry) => entry.id === track.id);
    const updated = upsertTrackKey(track, time, value, keyId, Math.max(0, index));
    return {
      card: clone(card),
      tracks: tracks.map((entry) => (entry.id === track.id ? updated.track : entry)),
      keyId: updated.keyId,
    };
  }
  if (target.kind === 'block') {
    const block = card.blocks.find((entry) => entry.id === target.id);
    if (!block) return { card, tracks: [...tracks] };
    return { card: patchBlock(card, block, property, value), tracks: [...tracks] };
  }
  if (target.id !== card.id) return { card, tracks: [...tracks] };
  const current = card[state];
  const next = patchVisualState(current, property, value);
  return {
    card: updateCard(card, state === 'closed' ? { closed: next } : { open: next }),
    tracks: [...tracks],
  };
}

export type CardAlignMode = 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY';

export interface CardBlockDelta {
  id: string;
  /** جابه‌جایی در همان واحدِ normalizedِ rectِ sampled (نه base card). */
  dx: number;
  dy: number;
}

function sampledBlockRects(sampled: SampledCard, blockIds: readonly string[]) {
  const ids = new Set(blockIds);
  return sampled.blocks
    .map((block, index) => ({ block, index }))
    .filter((entry) => ids.has(entry.block.id))
    .map((entry) => ({ block: entry.block, index: entry.index, rect: entry.block.rect }));
}

/**
 * ترازِ بلوک‌های انتخابی روی همان rectی که sampleCard در playhead فعلی برمی‌گرداند.
 * خروجی delta است تا editor با `applyDirectValue` همان keyframe/current value را
 * به‌روز کند؛ تغییر مستقیم base rect برای یک بلاک انیمیشنی کافی نیست.
 */
export function alignSampledCardBlocks(
  sampled: SampledCard,
  blockIds: readonly string[],
  mode: CardAlignMode,
): CardBlockDelta[] {
  const entries = sampledBlockRects(sampled, blockIds);
  if (entries.length < 2) return [];
  const horizontal = mode === 'right' || mode === 'left' || mode === 'centerX';
  const target = horizontal
    ? mode === 'right'
      ? Math.max(...entries.map((entry) => entry.rect.x + entry.rect.width))
      : mode === 'left'
        ? Math.min(...entries.map((entry) => entry.rect.x))
        : entries.reduce((sum, entry) => sum + entry.rect.x + entry.rect.width / 2, 0) / entries.length
    : mode === 'bottom'
      ? Math.max(...entries.map((entry) => entry.rect.y + entry.rect.height))
      : mode === 'top'
        ? Math.min(...entries.map((entry) => entry.rect.y))
        : entries.reduce((sum, entry) => sum + entry.rect.y + entry.rect.height / 2, 0) / entries.length;
  return entries
    .map((entry) => {
      const current = horizontal
        ? mode === 'centerX'
          ? entry.rect.x + entry.rect.width / 2
          : mode === 'right'
            ? entry.rect.x + entry.rect.width
            : entry.rect.x
        : mode === 'centerY'
          ? entry.rect.y + entry.rect.height / 2
          : mode === 'bottom'
            ? entry.rect.y + entry.rect.height
            : entry.rect.y;
      const delta = target - current;
      return horizontal
        ? { id: entry.block.id, dx: delta, dy: 0 }
        : { id: entry.block.id, dx: 0, dy: delta };
    })
    .filter((delta) => Math.abs(delta.dx) > 0.000001 || Math.abs(delta.dy) > 0.000001);
}

/** Equalize gaps from sampled rects while keeping the first and last blocks fixed. */
export function distributeSampledCardBlocks(
  sampled: SampledCard,
  blockIds: readonly string[],
  axis: 'x' | 'y',
): CardBlockDelta[] {
  const entries = sampledBlockRects(sampled, blockIds).sort((a, b) =>
    axis === 'x' ? a.rect.x - b.rect.x : a.rect.y - b.rect.y,
  );
  if (entries.length < 3) return [];
  const start = (rect: CardRect) => axis === 'x' ? rect.x : rect.y;
  const size = (rect: CardRect) => axis === 'x' ? rect.width : rect.height;
  const first = entries[0];
  const last = entries[entries.length - 1];
  const span = start(last.rect) + size(last.rect) - start(first.rect);
  const totalSize = entries.reduce((sum, entry) => sum + size(entry.rect), 0);
  const gap = (span - totalSize) / (entries.length - 1);
  const center = (rect: CardRect) => start(rect) + size(rect) / 2;
  const positions = new Map<string, number>();
  if (gap < -0.0001) {
    const from = center(first.rect);
    const step = (center(last.rect) - from) / (entries.length - 1);
    entries.forEach((entry, index) => {
      if (index === 0 || index === entries.length - 1) return;
      positions.set(entry.block.id, from + step * index - center(entry.rect));
    });
  } else {
    let cursor = start(first.rect) + size(first.rect) + gap;
    entries.forEach((entry, index) => {
      if (index === 0 || index === entries.length - 1) return;
      positions.set(entry.block.id, cursor - start(entry.rect));
      cursor += size(entry.rect) + gap;
    });
  }
  return entries
    .map((entry) => {
      const delta = positions.get(entry.block.id) ?? 0;
      return axis === 'x'
        ? { id: entry.block.id, dx: delta, dy: 0 }
        : { id: entry.block.id, dx: 0, dy: delta };
    })
    .filter((delta) => Math.abs(delta.dx) > 0.000001 || Math.abs(delta.dy) > 0.000001);
}
