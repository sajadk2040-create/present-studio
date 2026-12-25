/** Turn versioned ElementPackage motion metadata into editable card tracks. */
import type {
  BuilderCard,
  CardBlock,
  CardMotionProperty,
  CardMotionTrack,
  CardRect,
  CardTransform3D,
} from '../types';
import {
  CARD_MOTION_PROPERTIES,
  cardId,
  clone,
  normalizeTrack,
  normalizeTransform,
} from './cardMotion';
import { normalizeToggleData, subpartIds, subpartRect } from './cardData';
import { elementPackageForBlock } from './elementPackages';

interface RecipeTarget {
  id?: string;
  rect: CardRect;
  color: string;
  opacity: number;
  transform: CardTransform3D;
}

function targetFor(block: CardBlock, id?: string): RecipeTarget {
  const point = block.kind === 'chart' && id
    ? block.chart?.points.find((entry) => entry.id === id)
    : undefined;
  return {
    id,
    rect: clone(id ? subpartRect(block, id) ?? block.rect : block.rect),
    color: point?.color ?? block.color,
    // Subpart surfaces have their own neutral transform/opacity in the
    // renderer; a block transform must not be applied twice.
    opacity: id ? 1 : block.opacity,
    transform: id ? normalizeTransform({}) : clone(block.transform),
  };
}

function makeTrack(
  card: BuilderCard,
  block: CardBlock,
  target: RecipeTarget,
  property: CardMotionProperty,
  from: unknown,
  to: unknown,
  start: number,
  duration: number,
  loop?: CardMotionTrack['loop'],
): CardMotionTrack {
  return normalizeTrack({
    id: cardId('track'),
    target: target.id ? 'subpart' : 'block',
    targetId: block.id,
    ...(target.id ? { subpartId: target.id } : {}),
    property,
    start,
    duration,
    easing: 'easeInOut',
    keys: [
      { id: cardId('key'), at: 0, value: from },
      { id: cardId('key'), at: 1, value: to },
    ],
    ...(loop ? { loop } : {}),
  });
}

function scaledTransform(transform: CardTransform3D, scale: number): CardTransform3D {
  return normalizeTransform({ ...transform, scale: Math.max(0.05, Math.min(8, transform.scale * scale)) });
}

function collapsedRect(rect: CardRect): CardRect {
  const height = Math.max(0.01, rect.height * 0.55);
  return { ...rect, y: rect.y + (rect.height - height) / 2, height };
}

function alternateColor(color: string): string {
  return color.toLowerCase() === '#4f8ef7' ? '#ffffff' : '#4f8ef7';
}

interface MotionPair {
  from: unknown;
  to: unknown;
  loop?: CardMotionTrack['loop'];
}

const SUBPART_RECIPE_PROPERTIES = new Set<CardMotionProperty>([
  'opacity',
  'contentOpacity',
  'progress',
  'color',
  'transform',
  'scale',
  'rect',
  'position',
]);

/** Values are deliberately explicit so no recipe silently becomes a no-op. */
function motionPair(
  recipeId: string,
  property: CardMotionProperty,
  block: CardBlock,
  target: RecipeTarget,
): MotionPair {
  const entering = recipeId === 'enter' || recipeId === 'slice-enter' || recipeId === 'check' || recipeId === 'toggle' || recipeId === 'value-change';
  const exiting = recipeId === 'exit' || recipeId === 'slice-exit' || recipeId === 'uncheck';
  const pressed = recipeId === 'press';
  const indeterminate = recipeId === 'indeterminate';
  const base = target.transform;
  const baseScale = base.scale;
  const baseOpacity = target.opacity;
  const basePoint = { x: target.rect.x, y: target.rect.y };

  if (indeterminate && property === 'position') {
    const direction = block.kind === 'progress' && block.progress?.direction === 'rtl' ? -1 : 1;
    return {
      from: basePoint,
      to: { x: basePoint.x + direction * 0.08, y: basePoint.y },
      loop: { mode: 'infinite', count: 1, yoyo: true },
    };
  }
  if (indeterminate && property === 'opacity') {
    return { from: baseOpacity, to: baseOpacity * 0.45, loop: { mode: 'infinite', count: 1, yoyo: true } };
  }

  switch (property) {
    case 'opacity':
    case 'contentOpacity':
      if (pressed) return { from: baseOpacity, to: baseOpacity * 0.72 };
      return entering
        ? { from: 0, to: baseOpacity }
        : { from: baseOpacity, to: 0 };
    case 'progress':
      return entering ? { from: 0, to: 1 } : { from: 1, to: 0 };
    case 'position': {
      if (recipeId === 'toggle' && target.id === 'thumb' && block.kind === 'toggle') {
        const toggle = normalizeToggleData(block.toggle);
        const alternate = subpartRect(
          { ...block, toggle: { ...toggle, on: !toggle.on } },
          'thumb',
        );
        if (alternate) return { from: basePoint, to: { x: alternate.x, y: alternate.y } };
      }
      const offset = { x: basePoint.x, y: basePoint.y + 0.04 };
      return entering ? { from: offset, to: basePoint } : { from: basePoint, to: offset };
    }
    case 'scale':
      if (pressed) return { from: baseScale, to: Math.max(0.05, baseScale * 0.94) };
      return entering
        ? { from: baseScale * 0.85, to: baseScale }
        : { from: baseScale, to: baseScale * 0.85 };
    case 'transform': {
      if (pressed) return { from: base, to: scaledTransform(base, 0.94) };
      const scaled = scaledTransform(base, 0.92);
      return entering ? { from: scaled, to: base } : { from: base, to: scaled };
    }
    case 'rect': {
      const collapsed = collapsedRect(target.rect);
      return entering ? { from: collapsed, to: target.rect } : { from: target.rect, to: collapsed };
    }
    case 'color': {
      const accent = alternateColor(target.color);
      return entering ? { from: accent, to: target.color } : { from: target.color, to: accent };
    }
    case 'z':
      return entering
        ? { from: base.depth - 0.5, to: base.depth }
        : { from: base.depth, to: base.depth - 0.5 };
    case 'feather':
      return entering ? { from: 0.12, to: block.feather ?? 0 } : { from: block.feather ?? 0, to: 0.12 };
    case 'radius':
      return entering ? { from: 0, to: block.radius } : { from: block.radius, to: 0 };
    case 'shape':
      return entering ? { from: { kind: 'rect' }, to: block.shape } : { from: block.shape, to: { kind: 'rect' } };
    default:
      return { from: basePoint, to: basePoint };
  }
}

function durationFor(recipeId: string): number {
  if (recipeId === 'press') return 0.25;
  if (recipeId === 'toggle') return 0.35;
  if (recipeId === 'indeterminate') return 0.8;
  return 0.6;
}

export function elementRecipeTracks(
  card: BuilderCard,
  block: CardBlock,
  recipeId: string,
): CardMotionTrack[] {
  if (!card.blocks.some((entry) => entry.id === block.id)) return [];
  const pkg = elementPackageForBlock(block);
  const recipe = pkg?.motion.find((entry) => entry.id === recipeId);
  if (!pkg || !recipe) return [];
  const collectionIds = block.kind === 'radio'
    ? block.radio?.options.map((option) => option.id) ?? []
    : block.kind === 'chart'
      ? block.chart?.points.map((point) => point.id) ?? []
      : [];
  let targetIds: Array<string | undefined>;
  if (recipe.target === 'element') {
    targetIds = [undefined];
  } else if (recipe.target === 'part') {
    const requested = recipe.partId && subpartIds(block).includes(recipe.partId) ? recipe.partId : undefined;
    const part = pkg.parts.find((entry) => entry.id === recipe.partId);
    // `slice`/`option` are collection part definitions, not literal subpart
    // IDs.  Target every stable collection item rather than only the first.
    targetIds = requested
      ? [requested]
      : part?.collection || collectionIds.length
        ? collectionIds
        : [];
  } else {
    targetIds = collectionIds;
  }
  const properties = recipe.properties.filter((property): property is CardMotionProperty =>
    CARD_MOTION_PROPERTIES.includes(property as CardMotionProperty) &&
    (property !== 'progress' || block.kind === 'progress' || Boolean(recipe.target === 'collection' || recipe.target === 'part')),
  );
  if (!properties.length) return [];
  const duration = durationFor(recipe.id);
  return targetIds.flatMap((targetId, targetIndex) => {
    const target = targetFor(block, targetId);
    return properties.flatMap((property) => {
      if (targetId !== undefined && !SUBPART_RECIPE_PROPERTIES.has(property)) return [];
      if (targetId === undefined && property === 'progress' && block.kind !== 'progress') return [];
      const pair = motionPair(recipe.id, property, block, target);
      return [makeTrack(
        card,
        block,
        target,
        property,
        pair.from,
        pair.to,
        targetIndex * 0.06,
        duration,
        pair.loop,
      )];
    });
  });
}
