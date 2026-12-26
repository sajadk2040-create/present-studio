/**
 * Pure Scene Director model.
 *
 * The resolver is deliberately independent of Canvas and React.  Editor
 * preview, the main StageRenderer, scrubbing and export all call the same
 * `resolveSceneFrame`; time is always scene-local seconds.  Coordinates in the
 * result are logical scene pixels, while stored layout values remain normalized.
 */
import type {
  BaseScene,
  BuilderCard,
  CardBlock,
  CardMotionEasing,
  CardMotionTrack,
  CardPoint,
  CardRect,
  CardFrame,
  CardSceneBeat,
  CardSceneHighlightCue,
  CardSceneImageRegion,
  CardSceneInstance,
  CardSceneScroll,
  CardSceneTextRange,
  CardTransform3D,
  MediaItem,
  Project,
} from '../types';
import {
  clamp,
  clamp01,
  clone,
  motionEase,
  normalizeCollectionTransitions,
  normalizePoint,
  normalizeRect,
  normalizeTrack,
  normalizeTransform,
  projectCardPoint,
  projectCardRect,
  resolveCardBlock,
  sampleCard,
  tracksForCard,
  type SampledCard,
  type SampledSubpart,
} from './cardMotion';
import {
  hasSubpart,
  normalizeChartData,
  normalizeTableData,
  subpartIds,
  subpartRect,
  tableCellSubpartId,
  tableRowRect,
  tableRowSubpartId,
} from './cardData';
import { layoutCardText, rangeFragments, type CardTextLayout } from './cardText';
import { imageRegionRect } from './imageRegion';
import {
  elementPackageForBlock,
  normalizeElementConfigPatch,
  resolveElementPackagePlacement,
  type ElementConfigPatch,
} from './elementPackages';
import { buildPalette } from './themes';

export type SceneDirectorMeasure = (text: string, font: string) => number;

export interface SceneDirectorResolveOptions {
  project: Project;
  scene: BaseScene;
  /** Scene-local time, not project-global time. */
  time: number;
  frame: { width: number; height: number };
  measure?: SceneDirectorMeasure;
  imageSizeFor?: (item: MediaItem) => { width: number; height: number } | null;
}

export interface ResolvedCardInstance {
  instance: CardSceneInstance;
  card: BuilderCard;
  tracks: CardMotionTrack[];
  sampled: SampledCard;
  localTime: number;
  placement: CardRect;
  transform?: CardTransform3D;
  scroll: CardPoint;
  visible: boolean;
  opacity: number;
  /** Projected card outline and axis-aligned bounds in scene coordinates. */
  quad: CardPoint[];
  bounds: CardRect;
  blockBounds: Record<string, CardRect>;
  blockQuads: Record<string, CardPoint[]>;
  subpartBounds: Record<string, CardRect>;
  subpartQuads: Record<string, CardPoint[]>;
}

export interface ResolvedHighlight {
  cue: CardSceneHighlightCue;
  instanceId: string;
  blockId: string;
  rangeId?: string;
  regionId?: string;
  subpartId?: string;
  start: number;
  end: number;
  phase: 'reveal' | 'hold' | 'out' | 'gap';
  progress: number;
  opacity: number;
  rect: CardRect;
  /** Exact projected outlines; multiple entries are used for multiline ranges. */
  quads?: CardPoint[][];
  camera: 'card' | 'target' | 'none';
  focus: 'none' | 'dim' | 'blur';
  focusScope: 'block' | 'card' | 'scene';
  /** Beat that owns this cue; global cues have no beatId. */
  beatId?: string;
}

export interface ResolvedCamera {
  /** Center in logical scene pixels. */
  cx: number;
  cy: number;
  zoom: number;
  rotation: number;
  beatId?: string;
  target?: CardRect;
}

export interface ResolvedFocus {
  mode: 'dim' | 'blur';
  rect: CardRect;
  /** Exact transformed focus outline when the target has one quad. */
  quad?: CardPoint[];
  strength: number;
  scope: 'block' | 'card' | 'scene';
}

export interface ResolvedSceneFrame {
  time: number;
  camera: ResolvedCamera;
  cards: ResolvedCardInstance[];
  highlights: ResolvedHighlight[];
  focus: ResolvedFocus | null;
  activeBeatId?: string;
  warnings: string[];
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value == null ? fallback : String(value);
}

function number(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
}

function id(value: unknown, fallback: string): string {
  return text(value, fallback) || fallback;
}

function partialRect(value: unknown): Partial<CardRect> | undefined {
  const raw = object(value);
  const result: Partial<CardRect> = {};
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    if (Number.isFinite(Number(raw[key]))) result[key] = Number(raw[key]);
  }
  return Object.keys(result).length ? result : undefined;
}

function normalizeRange(value: unknown, index: number): CardSceneTextRange {
  const raw = object(value);
  const start = number(raw.start, 0, 0, Number.MAX_SAFE_INTEGER);
  const end = number(raw.end, start, start, Number.MAX_SAFE_INTEGER);
  return {
    id: id(raw.id, `text-range-${index + 1}`),
    blockId: text(raw.blockId),
    start,
    end,
    ...(typeof raw.anchor === 'string' ? { anchor: raw.anchor } : {}),
  };
}

function normalizeRegion(value: unknown, index: number): CardSceneImageRegion {
  const raw = object(value);
  return {
    id: id(raw.id, `image-region-${index + 1}`),
    blockId: text(raw.blockId),
    rect: normalizeRect(raw.rect ?? raw, { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }),
  };
}

function normalizeScroll(value: unknown): CardSceneScroll | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = object(value);
  return {
    from: raw.from ? normalizePoint(raw.from) : undefined,
    to: normalizePoint(raw.to ?? raw.toPoint, { x: 0, y: -0.2 }),
    start: raw.start == null ? undefined : number(raw.start, 0, 0, 3600),
    duration: number(raw.duration, 1, 0.01, 3600),
    ...(typeof raw.easing === 'string' ? { easing: raw.easing as CardMotionEasing } : {}),
  };
}

export function normalizeCardInstances(value: unknown): CardSceneInstance[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  return value.slice(0, 128).map((entry, index) => {
    const raw = object(entry);
    let instanceId = id(raw.id, `card-instance-${index + 1}`);
    while (used.has(instanceId)) instanceId = `${instanceId}-${used.size + 1}`;
    used.add(instanceId);
    const overrides = object(raw.overrides);
    const blockOverrides = object(overrides.blocks);
    const blocks: NonNullable<CardSceneInstance['overrides']>['blocks'] = {};
    Object.entries(blockOverrides).forEach(([blockId, value]) => {
      const block = object(value);
      const patch: NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string] = {};
      if (typeof block.text === 'string') patch.text = block.text;
      const rect = partialRect(block.rect);
      if (rect) patch.rect = rect;
      if (typeof block.color === 'string') patch.color = block.color;
      if (Number.isFinite(Number(block.opacity))) patch.opacity = number(block.opacity, 1, 0, 1);
      if (Number.isFinite(Number(block.feather))) patch.feather = number(block.feather, 0, 0, 0.25);
      if (block.transform) patch.transform = normalizeTransform(block.transform);
      if (Array.isArray(block.collectionTransitions)) {
        // The target block kind is known only in effectiveCard; keep the raw
        // array here and normalize it with that kind during resolution.
        patch.collectionTransitions = clone(block.collectionTransitions) as NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string]['collectionTransitions'];
      }
      if (block.chart) {
        const chart = object(block.chart);
        const radialKind = chart.kind === 'pie' || chart.kind === 'donut' ? chart.kind : undefined;
        patch.chart = radialKind || !chart.kind
          ? clone(block.chart) as NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string]['chart']
          : normalizeChartData(block.chart);
      }
      if (block.table) patch.table = normalizeTableData(block.table);
      if (block.radio) patch.radio = normalizeElementConfigPatch('radio', block.radio) as NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string]['radio'];
      if (block.toggle) patch.toggle = normalizeElementConfigPatch('toggle', block.toggle) as NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string]['toggle'];
      if (block.progress) patch.progress = normalizeElementConfigPatch('progress', block.progress) as NonNullable<NonNullable<CardSceneInstance['overrides']>['blocks']>[string]['progress'];
      if (Object.keys(patch).length) blocks[blockId] = patch;
    });
    const cardFrames = object(overrides.cardFrames);
    const motion = object(raw.motion);
    const visibility = object(raw.visibility);
    const tracks = Array.isArray(motion.tracks) ? motion.tracks.map((track, trackIndex) => normalizeTrack(track, trackIndex)) : undefined;
    return {
      id: instanceId,
      cardId: text(raw.cardId ?? raw.cardBuilderId),
      rect: normalizeRect(raw.rect ?? raw, {
        x: 0.06 + (index % 2) * 0.48,
        y: 0.08 + Math.floor(index / 2) * 0.46,
        width: 0.42,
        height: 0.4,
      }),
      ...(Number.isFinite(Number(raw.z)) ? { z: number(raw.z, 0, -20, 20) } : {}),
      ...(raw.transform ? { transform: normalizeTransform(raw.transform) } : {}),
      ...(raw.visibility && typeof raw.visibility === 'object' ? {
        visibility: {
          ...(visibility.start == null ? {} : { start: number(visibility.start, 0, 0, 3600) }),
          ...(visibility.end == null ? {} : { end: number(visibility.end, 0, 0, 3600) }),
        },
      } : {}),
      ...(Object.keys(blocks).length || Object.keys(cardFrames).length ? {
        overrides: {
          ...(Object.keys(blocks).length ? { blocks } : {}),
          ...(cardFrames.open || cardFrames.closed ? {
            cardFrames: {
              ...(cardFrames.open ? { open: object(cardFrames.open) as Partial<CardFrame> } : {}),
              ...(cardFrames.closed ? { closed: object(cardFrames.closed) as Partial<CardFrame> } : {}),
            },
          } : {}),
        },
      } : {}),
      ...(Array.isArray(raw.textRanges) ? { textRanges: raw.textRanges.map(normalizeRange) } : {}),
      ...(Array.isArray(raw.imageRegions) ? { imageRegions: raw.imageRegions.map(normalizeRegion) } : {}),
      ...(Object.keys(motion).length ? {
        motion: {
          ...(motion.clock === 'scene' || motion.clock === 'instance' || motion.clock === 'beat' ? { clock: motion.clock } : {}),
          ...(motion.start == null ? {} : { start: number(motion.start, 0, 0, 3600) }),
          ...(tracks ? { tracks } : {}),
          ...(motion.scroll ? { scroll: normalizeScroll(motion.scroll) } : {}),
        },
      } : {}),
    };
  });
}

export function normalizeCardCues(value: unknown, used = new Set<string>()): CardSceneHighlightCue[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 256).map((entry, index) => {
    const raw = object(entry);
    let cueId = id(raw.id, `highlight-cue-${index + 1}`);
    while (used.has(cueId)) cueId = `${cueId}-${used.size + 1}`;
    used.add(cueId);
    const style = object(raw.style);
    return {
      id: cueId,
      instanceId: text(raw.instanceId),
      blockId: text(raw.blockId),
      ...(typeof raw.rangeId === 'string' ? { rangeId: raw.rangeId } : {}),
      ...(typeof raw.regionId === 'string' ? { regionId: raw.regionId } : {}),
      ...(typeof raw.subpartId === 'string' ? { subpartId: raw.subpartId } : {}),
      timing: raw.timing === 'absolute' ? 'absolute' : 'afterPrevious',
      ...(raw.at == null ? {} : { at: number(raw.at, 0, 0, 3600) }),
      reveal: number(raw.reveal, 0.25, 0, 3600),
      hold: number(raw.hold, 0.8, 0, 3600),
      ...(raw.out == null ? {} : { out: number(raw.out, 0.2, 0, 3600) }),
      ...(raw.gap == null ? {} : { gap: number(raw.gap, 0.1, 0, 3600) }),
      ...(style && Object.keys(style).length ? { style: {
        ...(typeof style.color === 'string' ? { color: style.color } : {}),
        ...(style.opacity == null ? {} : { opacity: number(style.opacity, 0.35, 0, 1) }),
        ...(style.radius == null ? {} : { radius: number(style.radius, 4, 0, 100) }),
        ...(style.thickness == null ? {} : { thickness: number(style.thickness, 2, 0, 100) }),
        ...(typeof style.style === 'string' ? { style: style.style as NonNullable<CardSceneHighlightCue['style']>['style'] } : {}),
      } } : {}),
      camera: raw.camera === 'target' || raw.camera === 'none' ? raw.camera : 'card',
      focus: raw.focus === 'dim' || raw.focus === 'blur' ? raw.focus : 'none',
      focusScope: raw.focusScope === 'card' || raw.focusScope === 'scene' ? raw.focusScope : 'block',
    };
  });
}

export function normalizeCardBeats(value: unknown, usedCueIds?: Set<string>): CardSceneBeat[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  const usedCues = usedCueIds ?? new Set<string>();
  return value.slice(0, 128).map((entry, index) => {
    const raw = object(entry);
    let beatId = id(raw.id, `card-beat-${index + 1}`);
    while (used.has(beatId)) beatId = `${beatId}-${used.size + 1}`;
    used.add(beatId);
    const instanceId = text(raw.instanceId);
    const cues = Array.isArray(raw.cues)
      ? normalizeCardCues(raw.cues, usedCues).map((cue) => ({ ...cue, instanceId: cue.instanceId || instanceId }))
      : undefined;
    return {
      id: beatId,
      instanceId,
      start: number(raw.start, index * 4, 0, 3600),
      enter: number(raw.enter, 0.7, 0, 3600),
      hold: number(raw.hold, 2.5, 0, 3600),
      leave: number(raw.leave, 0.6, 0, 3600),
      zoom: number(raw.zoom, 1.35, 0.1, 8),
      ...(raw.rotate == null ? {} : { rotate: number(raw.rotate, 0, -180, 180) }),
      transition: (raw.transition === 'pan' || raw.transition === 'cut' ? raw.transition : 'out-in') as CardSceneBeat['transition'],
      contentClock: (raw.contentClock === 'scene' || raw.contentClock === 'beat' ? raw.contentClock : 'hold') as CardSceneBeat['contentClock'],
      ...(raw.contentDelay == null ? {} : { contentDelay: number(raw.contentDelay, 0, 0, 3600) }),
      ...(raw.scroll ? { scroll: normalizeScroll(raw.scroll) } : {}),
      ...(cues ? { cues } : {}),
    };
  }).sort((a, b) => a.start - b.start);
}

export function normalizeCardDirector(scene: BaseScene): Pick<BaseScene, 'cardInstances' | 'cardBeats' | 'cardCues'> {
  const cardCues = Array.isArray(scene.cardCues) ? normalizeCardCues(scene.cardCues) : undefined;
  const usedCueIds = new Set(cardCues?.map((cue) => cue.id) ?? []);
  const cardBeats = Array.isArray(scene.cardBeats) ? normalizeCardBeats(scene.cardBeats, usedCueIds) : undefined;
  return {
    ...(Array.isArray(scene.cardInstances) ? { cardInstances: normalizeCardInstances(scene.cardInstances) } : {}),
    ...(cardBeats ? { cardBeats } : {}),
    ...(cardCues ? { cardCues } : {}),
  };
}

export function hasCardDirector(scene: BaseScene): boolean {
  return Boolean(scene.cardInstances?.length);
}

export interface ScheduledCue {
  cue: CardSceneHighlightCue;
  /** Set by resolveSceneFrame for beat-owned cues. */
  beat?: CardSceneBeat;
  start: number;
  end: number;
  revealEnd: number;
  holdEnd: number;
  outEnd: number;
}

function cueDuration(cue: CardSceneHighlightCue): number {
  return cue.reveal + cue.hold + (cue.out ?? 0) + (cue.gap ?? 0);
}

/** Schedule sequential cues by their full timing; absolute cues never alter the cursor. */
export function scheduleHighlightCues(
  cues: readonly CardSceneHighlightCue[],
  base = 0,
): ScheduledCue[] {
  let cursor = base;
  return cues.map((cue) => {
    const start = cue.timing === 'absolute' ? cue.at ?? base : cursor;
    const revealEnd = start + cue.reveal;
    const holdEnd = revealEnd + cue.hold;
    const outEnd = holdEnd + (cue.out ?? 0);
    const end = start + cueDuration(cue);
    if (cue.timing !== 'absolute') cursor = end;
    return { cue, start, end, revealEnd, holdEnd, outEnd };
  });
}

function cueState(scheduled: ScheduledCue, time: number): { phase: ResolvedHighlight['phase']; progress: number; opacity: number } | null {
  const { cue, start, revealEnd, holdEnd, outEnd, end } = scheduled;
  if (time < start || time >= end) return null;
  if (time < revealEnd) {
    const progress = cue.reveal <= 0 ? 1 : clamp01((time - start) / cue.reveal);
    return { phase: 'reveal', progress, opacity: progress };
  }
  if (time < holdEnd) return { phase: 'hold', progress: 1, opacity: 1 };
  if (time < outEnd) {
    const duration = cue.out ?? 0;
    const progress = duration <= 0 ? 1 : 1 - clamp01((time - holdEnd) / duration);
    return { phase: 'out', progress, opacity: progress };
  }
  return { phase: 'gap', progress: 1, opacity: 0 };
}

export function effectiveCard(project: Project, instance: CardSceneInstance): { card: BuilderCard; tracks: CardMotionTrack[] } | null {
  const data = project.cardBuilder;
  const source = data?.cards.find((card) => card.id === instance.cardId);
  if (!source) return null;
  const card = clone(source);
  card.blocks = card.blocks.map((block) => resolveCardBlock(block, data?.reusableItems ?? []));
  const overrides = instance.overrides;
  const withFrameOverride = (
    state: BuilderCard['open'],
    patch: Partial<CardFrame> | undefined,
  ): BuilderCard['open'] => {
    if (!patch) return state;
    const frame = normalizeRect({ ...state.frame, ...patch }, state.frame);
    return {
      ...state,
      frame: { ...frame, aspect: patch.aspect ?? state.frame.aspect },
    };
  };
  card.open = withFrameOverride(card.open, overrides?.cardFrames?.open);
  card.closed = withFrameOverride(card.closed, overrides?.cardFrames?.closed);
  const themeTokens = buildPalette(project.theme, project.accent) as unknown as ElementConfigPatch;
  // Resolve packages even when an instance has no explicit overrides.  Theme
  // tokens are the lowest layer for every placement, not only overridden ones.
  card.blocks = card.blocks.map((block) => {
    const patch = overrides?.blocks?.[block.id];
    const sceneTransitions = patch?.collectionTransitions
      ? normalizeCollectionTransitions(patch.collectionTransitions, block.kind, block.chart?.kind)
      : undefined;
    const collectionTransitions = sceneTransitions
      ? normalizeCollectionTransitions(
          [...(block.collectionTransitions ?? []), ...sceneTransitions],
          block.kind,
          block.chart?.kind,
        )
      : block.collectionTransitions;
    const next: CardBlock = {
      ...block,
      ...(patch?.text != null ? { text: patch.text } : {}),
      ...(patch?.rect ? { rect: { ...block.rect, ...patch.rect } } : {}),
      ...(patch?.color !== undefined ? { color: patch.color } : {}),
      ...(patch?.opacity !== undefined ? { opacity: patch.opacity } : {}),
      ...(patch?.feather !== undefined ? { feather: patch.feather } : {}),
      ...(patch?.transform ? { transform: normalizeTransform(patch.transform) } : {}),
      ...(collectionTransitions ? { collectionTransitions } : {}),
      ...(patch?.table ? { table: normalizeTableData(patch.table) } : {}),
    };
    const elementPackage = elementPackageForBlock(next);
    if (elementPackage) {
      const packageId = elementPackage.id;
      const cardConfig = next.kind === 'chart'
        ? next.chart
        : next.kind === 'radio'
          ? next.radio
          : next.kind === 'toggle'
            ? next.toggle
            : next.progress;
      const sceneConfig = patch?.chart ?? patch?.radio ?? patch?.toggle ?? patch?.progress;
      const resolved = resolveElementPackagePlacement(packageId, {
        theme: themeTokens,
        card: cardConfig as ElementConfigPatch | undefined,
        scene: sceneConfig as ElementConfigPatch | undefined,
      });
      if (next.kind === 'chart') return { ...next, chart: resolved.config as NonNullable<CardBlock['chart']> };
      if (next.kind === 'radio') return { ...next, radio: resolved.config as NonNullable<CardBlock['radio']> };
      if (next.kind === 'toggle') return { ...next, toggle: resolved.config as NonNullable<CardBlock['toggle']> };
      return { ...next, progress: resolved.config as NonNullable<CardBlock['progress']> };
    }
    return {
      ...next,
      ...(patch?.chart ? { chart: normalizeChartData({ ...(block.chart ?? {}), ...patch.chart }) } : {}),
    };
  });
  const globalTracks = data ? tracksForCard(data, source.id) : [];
  const localTracks = instance.motion?.tracks ?? [];
  const byId = new Map<string, CardMotionTrack>();
  [...globalTracks, ...localTracks].forEach((track) => byId.set(track.id, track));
  return { card, tracks: [...byId.values()] };
}

function beatEnd(beat: CardSceneBeat): number {
  return beat.start + beat.enter + beat.hold + beat.leave;
}

function activeBeatAt(beats: readonly CardSceneBeat[], time: number): CardSceneBeat | undefined {
  return [...beats].reverse().find((beat) => time >= beat.start && time < beatEnd(beat));
}

function contentTime(
  instance: CardSceneInstance,
  beats: readonly CardSceneBeat[],
  time: number,
): { localTime: number; beat?: CardSceneBeat } {
  const ownBeats = beats.filter((beat) => beat.instanceId === instance.id).sort((a, b) => a.start - b.start);
  const active = activeBeatAt(ownBeats, time);
  const beat = active ?? [...ownBeats].reverse().find((entry) => entry.start <= time);
  const clock = instance.motion?.clock ?? beat?.contentClock ?? 'hold';
  if (clock === 'scene') return { localTime: time, beat: active };
  if (clock === 'instance') return { localTime: Math.max(0, time - (instance.motion?.start ?? 0)), beat: active };
  if (ownBeats.length && time < ownBeats[0].start) return { localTime: 0, beat: active };
  const base = beat ? beat.start + (clock === 'hold' ? beat.enter + (beat.contentDelay ?? 0) : 0) : 0;
  const localTime = Math.max(0, time - base);
  if (!active && beat) return { localTime: Math.min(localTime, beatEnd(beat) - beat.start), beat: active };
  return { localTime, beat: active };
}

/** Expose the exact content clock used by the frame sampler for editor inserts. */
export function cardInstanceContentTime(
  instance: CardSceneInstance,
  beats: readonly CardSceneBeat[],
  time: number,
): { localTime: number; beat?: CardSceneBeat } {
  return contentTime(instance, beats, time);
}

function scrollAt(
  instance: CardSceneInstance,
  beat: CardSceneBeat | undefined,
  time: number,
): CardPoint {
  const scroll = beat?.scroll ?? instance.motion?.scroll;
  if (!scroll) return { x: 0, y: 0 };
  const start = beat ? beat.start + beat.enter + (beat.contentDelay ?? 0) : 0;
  const progress = clamp01((time - start - (scroll.start ?? 0)) / Math.max(0.001, scroll.duration));
  const eased = motionEase(scroll.easing, progress);
  const from = scroll.from ?? { x: 0, y: 0 };
  return { x: from.x + (scroll.to.x - from.x) * eased, y: from.y + (scroll.to.y - from.y) * eased };
}

function boundsOf(points: Array<{ x: number; y: number }>): CardRect {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(0, Math.max(...xs) - x), height: Math.max(0, Math.max(...ys) - y) };
}

function expandRect(rect: CardRect, amount: number): CardRect {
  return { x: rect.x - amount, y: rect.y - amount, width: rect.width + amount * 2, height: rect.height + amount * 2 };
}

function unionRects(rects: CardRect[]): CardRect | null {
  if (!rects.length) return null;
  return boundsOf(rects.flatMap((rect) => [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ]));
}

function mixRect(from: CardRect, to: CardRect, amount: number): CardRect {
  const t = clamp01(amount);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    width: from.width + (to.width - from.width) * t,
    height: from.height + (to.height - from.height) * t,
  };
}

function approximateMeasure(value: string, font: string): number {
  const size = Number(font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 16);
  let units = 0;
  for (const char of value) units += /[\u0590-\u08ff]/.test(char) ? 0.53 : /[\s]/.test(char) ? 0.28 : 0.56;
  return units * size;
}

/** Resolve all visual state for one scene-local frame. */
export function resolveSceneFrame(options: SceneDirectorResolveOptions): ResolvedSceneFrame {
  const { project, scene, frame } = options;
  const time = Math.max(0, options.time);
  const instances = scene.cardInstances ?? [];
  const beats = [...(scene.cardBeats ?? [])].sort((a, b) => a.start - b.start);
  const warnings: string[] = [];
  const measure: SceneDirectorMeasure = options.measure ?? approximateMeasure;
  const cards: ResolvedCardInstance[] = [];
  const byInstance = new Map<string, ResolvedCardInstance>();
  const layouts = new Map<string, { block: CardBlock; layout: CardTextLayout; source: string; cardWidth: number; cardHeight: number }>();

  const outerPoint = (instance: CardSceneInstance, point: { x: number; y: number; z?: number }): { x: number; y: number; z: number; scale: number } => {
    const renderFrame = { width: Math.max(1, frame.width * instance.rect.width), height: Math.max(1, frame.height * instance.rect.height) };
    const projected = instance.transform
      ? projectCardPoint({ x: point.x, y: point.y, z: 0 }, { x: 0, y: 0, width: 1, height: 1 }, instance.transform, renderFrame)
      : { x: point.x, y: point.y, z: point.z ?? 0, scale: 1 };
    return {
      x: projected.x + instance.rect.x * frame.width,
      y: projected.y + instance.rect.y * frame.height,
      z: projected.z,
      scale: projected.scale,
    };
  };

  const cardPoint = (resolved: ResolvedCardInstance, point: { x: number; y: number; z?: number }): { x: number; y: number; z: number; scale: number } => {
    const current = resolved.sampled.current;
    const renderFrame = { width: Math.max(1, frame.width * resolved.instance.rect.width), height: Math.max(1, frame.height * resolved.instance.rect.height) };
    const projected = projectCardPoint(
      { x: point.x, y: point.y, z: point.z },
      current.frame,
      current.transform,
      renderFrame,
    );
    return outerPoint(resolved.instance, projected);
  };

  const blockLocalQuad = (
    resolved: ResolvedCardInstance,
    block: CardBlock,
    rect: CardRect,
    subpart?: SampledSubpart,
    parent?: { rect: CardRect; state?: SampledSubpart },
  ): CardPoint[] => {
    const current = resolved.sampled.current;
    const renderFrame = { width: Math.max(1, frame.width * resolved.instance.rect.width), height: Math.max(1, frame.height * resolved.instance.rect.height) };
    const cardWidth = Math.max(1, current.frame.width * renderFrame.width);
    const cardHeight = Math.max(1, current.frame.height * renderFrame.height);
    const blockWidth = Math.max(1, block.rect.width * cardWidth);
    const blockHeight = Math.max(1, block.rect.height * cardHeight);
    let surfacePoints: Array<{ x: number; y: number }>;
    if (parent) {
      // A table cell is rendered into its row's fallback surface first. Map
      // the desired cell rect into that surface, project the cell transform,
      // then project the row surface into the block just like the renderer.
      const toParent = (value: CardRect): CardRect => ({
        x: (value.x - parent.rect.x) / Math.max(0.0001, parent.rect.width),
        y: (value.y - parent.rect.y) / Math.max(0.0001, parent.rect.height),
        width: value.width / Math.max(0.0001, parent.rect.width),
        height: value.height / Math.max(0.0001, parent.rect.height),
      });
      const cellPoints = projectCardRect(
        toParent(rect),
        subpart?.transform ?? normalizeTransform({}),
        { width: Math.max(1, parent.rect.width * blockWidth), height: Math.max(1, parent.rect.height * blockHeight) },
      );
      const parentRect = parent.state?.rect ?? parent.rect;
      const scaleX = parentRect.width / Math.max(0.0001, parent.rect.width);
      const scaleY = parentRect.height / Math.max(0.0001, parent.rect.height);
      surfacePoints = cellPoints.map((point) => projectCardPoint(
        { x: point.x * scaleX, y: point.y * scaleY, z: 0 },
        parentRect,
        parent.state?.transform ?? normalizeTransform({}),
        { width: blockWidth, height: blockHeight },
      ));
    } else if (subpart) {
      // projectCardRect uses the target rect's local surface, exactly as
      // drawSubpartSurface/drawTransformedSurface do in the renderer.
      surfacePoints = projectCardRect(rect, subpart.transform ?? normalizeTransform({}), { width: blockWidth, height: blockHeight });
    } else {
      // Ordinary text/image/block bounds are local to the block surface;
      // the block origin is added only by the following block projection.
      const local = {
        x: rect.x * blockWidth,
        y: rect.y * blockHeight,
        width: rect.width * blockWidth,
        height: rect.height * blockHeight,
      };
      surfacePoints = [
        { x: local.x, y: local.y },
        { x: local.x + local.width, y: local.y },
        { x: local.x + local.width, y: local.y + local.height },
        { x: local.x, y: local.y + local.height },
      ];
    }
    const cardPoints = surfacePoints.map((point) => projectCardPoint(
      point,
      block.rect,
      block.transform,
      { width: cardWidth, height: cardHeight },
    ));
    return cardPoints.map((point) => {
      const projected = cardPoint(resolved, {
        x: point.x + resolved.scroll.x * cardWidth,
        y: point.y + resolved.scroll.y * cardHeight,
        z: 0,
      });
      return { x: projected.x, y: projected.y };
    });
  };
  for (const instance of instances) {
    const effective = effectiveCard(project, instance);
    if (!effective) {
      warnings.push(`کارت ${instance.cardId || '(خالی)'} در instance ${instance.id} پیدا نشد.`);
      continue;
    }
    const { localTime, beat } = contentTime(instance, beats, time);
    const renderFrame = { width: Math.max(1, frame.width * instance.rect.width), height: Math.max(1, frame.height * instance.rect.height) };
    const sampled = sampleCard(effective.card, effective.tracks, localTime, { frame: renderFrame });
    const scroll = scrollAt(instance, beat, time);
    const current = sampled.current;
    const cardPoints = projectCardRect(current.frame, current.transform, renderFrame).map((point) => outerPoint(instance, point));
    const cardQuad = cardPoints.map((point) => ({ x: point.x, y: point.y }));
    const visibility = instance.visibility;
    const visible = (!visibility?.start || time >= visibility.start) && (!visibility?.end || time <= visibility.end) && current.opacity > 0.001;
    const resolved: ResolvedCardInstance = {
      instance,
      card: effective.card,
      tracks: effective.tracks,
      sampled,
      localTime,
      placement: instance.rect,
      ...(instance.transform ? { transform: instance.transform } : {}),
      scroll,
      visible,
      opacity: current.opacity,
      quad: cardQuad,
      bounds: boundsOf(cardQuad),
      blockBounds: {},
      blockQuads: {},
      subpartBounds: {},
      subpartQuads: {},
    };
    for (const block of sampled.blocks) {
      const blockWidth = Math.max(1, block.rect.width * current.frame.width * renderFrame.width);
      const blockHeight = Math.max(1, block.rect.height * current.frame.height * renderFrame.height);
      const blockQuad = blockLocalQuad(resolved, block, { x: 0, y: 0, width: 1, height: 1 });
      resolved.blockQuads[block.id] = blockQuad;
      resolved.blockBounds[block.id] = boundsOf(blockQuad);
      const ids = subpartIds(block);
      if (ids.length) {
        for (const subpartId of ids) {
          const state = resolved.sampled.subparts[block.id]?.[subpartId];
          const rect = state?.rect ?? subpartRect(block, subpartId, { width: blockWidth, height: blockHeight });
          let parent: { rect: CardRect; state?: SampledSubpart } | undefined;
          const table = block.kind === 'table' ? block.table : undefined;
          if (table) {
            for (let rowIndex = 0; rowIndex < table.rows.length; rowIndex += 1) {
              const rowId = tableRowSubpartId(table, rowIndex);
              if (rowId === subpartId) break;
              const columnIndex = table.rows[rowIndex].findIndex((_, column) => tableCellSubpartId(table, rowIndex, column) === subpartId);
              if (columnIndex >= 0) {
                const rowRect = tableRowRect(table, rowIndex);
                if (rowRect) parent = { rect: rowRect, state: resolved.sampled.subparts[block.id]?.[rowId] };
                break;
              }
            }
          }
          if (rect) {
            const key = `${block.id}/${subpartId}`;
            const quad = blockLocalQuad(resolved, block, rect, state, parent);
            resolved.subpartQuads[key] = quad;
            resolved.subpartBounds[key] = boundsOf(quad);
          }
        }
      }
      if (block.kind === 'title' || block.kind === 'text') {
        const source = block.text ?? '';
        const font = `${block.weight ?? 500} ${Math.max(10, (block.fontSize ?? 0.065) * current.frame.height * renderFrame.height)}px Vazirmatn, Tahoma, sans-serif`;
        const layout = layoutCardText({
          text: source,
          width: blockWidth - 4,
          height: blockHeight,
          fontSize: Math.max(10, (block.fontSize ?? 0.065) * current.frame.height * renderFrame.height),
          weight: block.weight ?? 500,
          direction: 'rtl',
          singleLine: block.kind === 'title',
          ellipsis: true,
          measure: (value) => measure(value, font),
        });
        layouts.set(`${instance.id}/${block.id}`, { block, layout, source, cardWidth: current.frame.width * renderFrame.width, cardHeight: current.frame.height * renderFrame.height });
      }
    }
    cards.push(resolved);
    byInstance.set(instance.id, resolved);
  }

  const scheduled: ScheduledCue[] = [
    ...scheduleHighlightCues(scene.cardCues ?? [], 0),
    ...beats.flatMap((beat) => scheduleHighlightCues(beat.cues ?? [], beat.start + beat.enter).map((entry) => ({ ...entry, beat }))),
  ];
  const highlightCandidates: ResolvedHighlight[] = [];
  const CAMERA_TAIL = 0.8;
  for (const entry of scheduled) {
    const state = cueState(entry, time);
    // Future cues do not move the camera early. A short outgoing tail lets
    // the camera ease back to the preceding target without a snap.
    if (!state && (time < entry.start || time > entry.end + CAMERA_TAIL)) continue;
    const visualState: Pick<ResolvedHighlight, 'phase' | 'progress' | 'opacity'> = state ?? { phase: 'gap', progress: 0, opacity: 0 };
    const resolved = byInstance.get(entry.cue.instanceId);
    if (!resolved) {
      warnings.push(`cue ${entry.cue.id}: instance ${entry.cue.instanceId || '(خالی)'} پیدا نشد.`);
      continue;
    }
    const block = resolved.sampled.blocks.find((entryBlock) => entryBlock.id === entry.cue.blockId);
    if (!block) {
      warnings.push(`cue ${entry.cue.id}: بلوک ${entry.cue.blockId || '(خالی)'} پیدا نشد.`);
      continue;
    }
    let rect: CardRect | null = null;
    let quads: CardPoint[][] | undefined;
    if (entry.cue.rangeId) {
      const range = resolved.instance.textRanges?.find((entryRange) => entryRange.id === entry.cue.rangeId && entryRange.blockId === block.id);
      const layout = layouts.get(`${resolved.instance.id}/${block.id}`);
      if (range && layout) {
        const fragments = rangeFragments(layout.layout, layout.source, [range], (value) => {
          const font = `${block.weight ?? 500} ${Math.max(10, (block.fontSize ?? 0.065) * layout.cardHeight)}px Vazirmatn, Tahoma, sans-serif`;
          return measure(value, font);
        });
        const blockPixelWidth = Math.max(1, block.rect.width * layout.cardWidth);
        const blockPixelHeight = Math.max(1, block.rect.height * layout.cardHeight);
        const fragmentQuads = fragments.map((fragment) => blockLocalQuad(resolved, block, {
          x: (fragment.x + 2) / blockPixelWidth,
          y: fragment.y / blockPixelHeight,
          width: fragment.width / blockPixelWidth,
          height: fragment.height / blockPixelHeight,
        }));
        rect = unionRects(fragmentQuads.map((quad) => boundsOf(quad)));
        quads = fragmentQuads;
      } else warnings.push(`cue ${entry.cue.id}: range ${entry.cue.rangeId} پیدا نشد.`);
    } else if (entry.cue.regionId) {
      const region = resolved.instance.imageRegions?.find((entryRegion) => entryRegion.id === entry.cue.regionId && entryRegion.blockId === block.id);
      const media = project.media?.find((item) => item.id === block.mediaId);
      const size = media ? options.imageSizeFor?.(media) : null;
      if (region && block.kind === 'image' && size) {
        const current = resolved.sampled.current;
        const renderFrame = { width: frame.width * resolved.instance.rect.width, height: frame.height * resolved.instance.rect.height };
        const blockPixelWidth = block.rect.width * current.frame.width * renderFrame.width;
        const blockPixelHeight = block.rect.height * current.frame.height * renderFrame.height;
        const pixel = imageRegionRect(region.rect, size, { width: blockPixelWidth, height: blockPixelHeight });
        const quad = blockLocalQuad(resolved, block, {
          x: pixel.x / blockPixelWidth,
          y: pixel.y / blockPixelHeight,
          width: pixel.width / blockPixelWidth,
          height: pixel.height / blockPixelHeight,
        });
        rect = boundsOf(quad);
        quads = [quad];
      } else warnings.push(`cue ${entry.cue.id}: region یا ابعاد تصویر پیدا نشد.`);
    } else if (entry.cue.subpartId && hasSubpart(block, entry.cue.subpartId)) {
      const key = `${block.id}/${entry.cue.subpartId}`;
      rect = resolved.subpartBounds[key] ?? null;
      const quad = resolved.subpartQuads[key];
      if (quad) quads = [quad];
    } else {
      rect = resolved.blockBounds[block.id] ?? null;
      const quad = resolved.blockQuads[block.id];
      if (quad) quads = [quad];
    }
    if (!rect) {
      warnings.push(`cue ${entry.cue.id}: bounds target پیدا نشد.`);
      continue;
    }
    highlightCandidates.push({
      cue: entry.cue,
      instanceId: resolved.instance.id,
      blockId: block.id,
      ...(entry.cue.rangeId ? { rangeId: entry.cue.rangeId } : {}),
      ...(entry.cue.regionId ? { regionId: entry.cue.regionId } : {}),
      ...(entry.cue.subpartId ? { subpartId: entry.cue.subpartId } : {}),
      start: entry.start,
      end: entry.end,
      ...visualState,
      rect: expandRect(rect, 4),
      ...(quads?.length ? { quads } : {}),
      camera: entry.cue.camera ?? 'card',
      focus: entry.cue.focus ?? 'none',
      focusScope: entry.cue.focusScope ?? 'block',
      ...(entry.beat ? { beatId: entry.beat.id } : {}),
    });
  }
  const highlights = highlightCandidates.filter((highlight) => highlight.opacity > 0.001);

  const activeBeat = activeBeatAt(beats, time);
  const beatIndex = activeBeat ? beats.indexOf(activeBeat) : -1;
  const targetForBeat = (beat: CardSceneBeat): { rect: CardRect; camera: ResolvedCamera } => {
    const resolved = byInstance.get(beat.instanceId);
    const cardRect = resolved?.bounds ?? { x: 0, y: 0, width: frame.width, height: frame.height };
    const cameraCues = highlightCandidates
      .filter((highlight) =>
        highlight.instanceId === beat.instanceId &&
        (!highlight.beatId || highlight.beatId === beat.id) &&
        highlight.camera !== 'none')
      .sort((a, b) => a.start - b.start);
    const rectFor = (highlight: ResolvedHighlight): CardRect => highlight.camera === 'target' ? highlight.rect : cardRect;
    let currentIndex = -1;
    for (let index = 0; index < cameraCues.length; index += 1) {
      const cue = cameraCues[index];
      if (time >= cue.start && time <= cue.end + CAMERA_TAIL) currentIndex = index;
    }
    let source = cardRect;
    if (currentIndex >= 0) {
      const current = cameraCues[currentIndex];
      const currentRect = rectFor(current);
      const previous = cameraCues[currentIndex - 1];
      const outgoing = time > current.end;
      let previousRect = previous ? rectFor(previous) : cardRect;
      // On exit, return to an actually active predecessor, or to the card;
      // do not resurrect an already finished overlapping cue.
      if (outgoing && (!previous || previous.end <= time)) previousRect = cardRect;
      const duration = clamp(outgoing ? current.cue.out ?? 0.25 : current.cue.reveal, 0.12, 0.8);
      const raw = outgoing
        ? clamp01((time - current.end) / duration)
        : clamp01((time - current.start) / duration);
      const blend = motionEase('easeInOut', raw);
      source = outgoing
        ? mixRect(currentRect, previousRect, blend)
        : mixRect(previousRect, currentRect, blend);
    }
    return {
      rect: source,
      camera: {
        cx: source.x + source.width / 2,
        cy: source.y + source.height / 2,
        zoom: beat.zoom,
        rotation: beat.rotate ?? 0,
        beatId: beat.id,
        target: source,
      },
    };
  };
  const wide: ResolvedCamera = { cx: frame.width / 2, cy: frame.height / 2, zoom: 1, rotation: 0 };
  let camera = wide;
  if (activeBeat) {
    const current = targetForBeat(activeBeat);
    const local = time - activeBeat.start;
    if (local < activeBeat.enter && activeBeat.enter > 0) {
      const previousBeat = beatIndex > 0 ? beats[beatIndex - 1] : undefined;
      // A pan finishes at the next card during the previous leave phase;
      // out/in finishes at the wide shot. Starting the next enter from the
      // old card would otherwise cause a visible jump at the beat boundary.
      const previous = previousBeat
        ? previousBeat.transition === 'pan'
          ? targetForBeat(activeBeat).camera
          : wide
        : wide;
      const progress = motionEase('easeInOut', local / activeBeat.enter);
      camera = activeBeat.transition === 'cut' ? current.camera : {
        cx: previous.cx + (current.camera.cx - previous.cx) * progress,
        cy: previous.cy + (current.camera.cy - previous.cy) * progress,
        zoom: previous.zoom + (current.camera.zoom - previous.zoom) * progress,
        rotation: previous.rotation + (current.camera.rotation - previous.rotation) * progress,
        beatId: activeBeat.id,
        target: current.rect,
      };
    } else if (local < activeBeat.enter + activeBeat.hold) {
      camera = current.camera;
    } else {
      const progress = activeBeat.leave > 0 ? motionEase('easeInOut', clamp01((local - activeBeat.enter - activeBeat.hold) / activeBeat.leave)) : 1;
      const next = beats[beatIndex + 1];
      const destination = activeBeat.transition === 'pan' && next ? targetForBeat(next).camera : wide;
      camera = activeBeat.transition === 'cut' && progress < 1 ? current.camera : {
        cx: current.camera.cx + (destination.cx - current.camera.cx) * progress,
        cy: current.camera.cy + (destination.cy - current.camera.cy) * progress,
        zoom: current.camera.zoom + (destination.zoom - current.camera.zoom) * progress,
        rotation: current.camera.rotation + (destination.rotation - current.camera.rotation) * progress,
        beatId: activeBeat.id,
        target: current.rect,
      };
    }
  }

  const focusCue = [...highlights]
    .sort((a, b) => a.start - b.start)
    .reverse()
    .find((highlight) => highlight.focus !== 'none');
  const focusInstance = focusCue ? byInstance.get(focusCue.instanceId) : undefined;
  const focusQuad = focusCue
    ? focusCue.focusScope === 'card'
      ? focusInstance?.quad
      : focusCue.focusScope === 'block' && focusCue.quads?.length === 1
        ? focusCue.quads[0]
        : undefined
    : undefined;
  const focus = focusCue ? {
    mode: focusCue.focus as 'dim' | 'blur',
    rect: focusCue.focusScope === 'card'
      ? focusInstance?.bounds ?? focusCue.rect
      : focusCue.focusScope === 'scene'
        ? { x: 0, y: 0, width: frame.width, height: frame.height }
        : focusCue.rect,
    ...(focusQuad ? { quad: focusQuad } : {}),
    strength: 0.65 * focusCue.opacity,
    scope: focusCue.focusScope,
  } : null;

  for (const entry of scheduled) {
    if (entry.end > scene.duration + 0.001) warnings.push(`cue ${entry.cue.id} از duration صحنه سرریز می‌کند (${entry.end.toFixed(2)}s > ${scene.duration}s).`);
  }
  return {
    time,
    camera,
    cards,
    highlights,
    focus,
    ...(activeBeat ? { activeBeatId: activeBeat.id } : {}),
    warnings,
  };
}
