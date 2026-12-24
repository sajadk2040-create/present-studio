/**
 * recipeهای Card Builder از روی کیت‌های FX موجود.
 *
 * خروجی این فایل ترک‌های عادی Card Motion است؛ پس کاربر بعد از درج می‌تواند
 * هر keyframe را جدا ویرایش کند. هیچ ویدیو/فایلی به کد تبدیل نمی‌شود.
 */
import type { BuilderCard, CardBlock, CardMotionTrack, CardShapeValue, CardTransform3D } from '../types';
import type { FxKit, FxKitLayer } from './fxKits';
import { cardId, clone, normalizeTrack, normalizeTransform } from './cardMotion';

function targetFor(card: BuilderCard, block?: CardBlock): { target: 'card' | 'block'; targetId: string; rect: { x: number; y: number; width: number; height: number }; transform: CardTransform3D; opacity: number; color: string; radius: number; shape: CardShapeValue } {
  if (block) {
    return {
      target: 'block',
      targetId: block.id,
      rect: block.rect,
      transform: block.transform,
      opacity: block.opacity,
      color: block.color,
      radius: block.radius,
      shape: block.shape,
    };
  }
  return {
    target: 'card',
    targetId: card.id,
    rect: card.open.frame,
    transform: card.open.transform,
    opacity: card.open.opacity,
    color: card.open.color,
    radius: card.open.radius,
    shape: card.open.shape,
  };
}

function makeTrack(
  card: BuilderCard,
  block: CardBlock | undefined,
  layer: FxKitLayer,
  property: CardMotionTrack['property'],
  from: unknown,
  to: unknown,
): CardMotionTrack {
  return normalizeTrack({
    id: cardId('track'),
    target: block ? 'block' : 'card',
    targetId: block?.id ?? card.id,
    property,
    start: layer.start ?? 0,
    duration: layer.duration ?? 0.6,
    easing: layer.easing ?? (layer.kind === 'fade' ? 'easeOut' : 'easeInOut'),
    keys: [
      { id: cardId('key'), at: 0, value: from },
      { id: cardId('key'), at: 1, value: to },
    ],
  });
}

function offsetFor(dir: FxKitLayer['dir'], amount: number): { x: number; y: number } {
  switch (dir) {
    case 'up':
      return { x: 0, y: -amount };
    case 'down':
      return { x: 0, y: amount };
    case 'start':
      return { x: amount, y: 0 };
    case 'end':
      return { x: -amount, y: 0 };
    default:
      return { x: 0, y: amount * 0.5 };
  }
}

/**
 * تبدیل لایه‌های یک کیت به ترک‌های editable. لایه‌های blur/highlight که خاصیت
 * مستقل در مدل کارت ندارند به opacity/colorِ نزدیک نقشه می‌شوند تا کیت کامل
 * حس خودش را بدهد، بدون اینکه دادهٔ مبهم ذخیره شود.
 */
export function tracksFromFxKit(kit: FxKit, card: BuilderCard, block?: CardBlock): CardMotionTrack[] {
  const target = targetFor(card, block);
  const tracks: CardMotionTrack[] = [];
  for (const layer of kit.layers) {
    const amount = Math.max(0.05, Math.min(1, layer.amount ?? 0.5));
    const modeOut = layer.mode === 'out';
    const fromOpacity = modeOut ? target.opacity : Math.max(0, target.opacity * (1 - amount));
    const toOpacity = modeOut ? Math.max(0, target.opacity * (1 - amount)) : target.opacity;
    switch (layer.kind) {
      case 'fade':
      case 'blur':
        tracks.push(makeTrack(card, block, layer, 'opacity', fromOpacity, toOpacity));
        break;
      case 'zoom':
      case 'pop':
      case 'kenburns': {
        const fromScale = modeOut ? target.transform.scale : target.transform.scale * (1 - 0.28 * amount);
        const toScale = modeOut ? target.transform.scale * (1 - 0.28 * amount) : target.transform.scale;
        tracks.push(
          makeTrack(card, block, layer, 'scale', fromScale, toScale),
        );
        break;
      }
      case 'slide': {
        const offset = offsetFor(layer.dir, 0.12 * amount);
        const base = { x: target.rect.x, y: target.rect.y };
        const moved = { x: base.x + offset.x, y: base.y + offset.y };
        tracks.push(
          makeTrack(
            card,
            block,
            layer,
            'position',
            modeOut ? base : moved,
            modeOut ? moved : base,
          ),
        );
        break;
      }
      case 'rotate': {
        const angle = (layer.dir === 'up' ? -1 : 1) * 32 * amount;
        const rotated = normalizeTransform({
          ...target.transform,
          mode: 'axis',
          axis: 'y',
          angle,
          perspective: target.transform.perspective || 1.2,
        });
        tracks.push(
          makeTrack(
            card,
            block,
            layer,
            'transform',
            modeOut ? target.transform : rotated,
            modeOut ? rotated : target.transform,
          ),
        );
        break;
      }
      case 'unfold': {
        const closedHeight = Math.max(0.025, target.rect.height * (1 - amount));
        const closed = { ...target.rect, y: target.rect.y + (target.rect.height - closedHeight) / 2, height: closedHeight };
        tracks.push(
          makeTrack(
            card,
            block,
            layer,
            'rect',
            modeOut ? target.rect : closed,
            modeOut ? closed : target.rect,
          ),
        );
        break;
      }
      case 'highlight': {
        const color = layer.color || '#38e8c8';
        tracks.push(
          makeTrack(
            card,
            block,
            layer,
            'color',
            modeOut ? target.color : color,
            modeOut ? color : target.color,
          ),
        );
        break;
      }
      default:
        break;
    }
  }
  // اگر کیت فقط لایه‌های غیرقابل‌نقشه داشت، یک ورود نرم می‌سازیم تا دکمه بی‌اثر نباشد.
  if (!tracks.length) {
    tracks.push(
      makeTrack(card, block, { kind: 'fade', mode: 'in', start: 0, duration: 0.6, amount: 0.8 }, 'opacity', 0, target.opacity),
    );
  }
  return tracks.map((track) => ({ ...track, targetId: track.target === 'card' ? card.id : track.targetId }));
}

/* ------------------------------------------------------------------ */
/* recipeهای کوتاه و editable برای ساخت موشن‌های متنوع                   */
/* ------------------------------------------------------------------ */

export type CardRecipeId = 'open-from-closed' | 'card-flip' | '3d-entrance' | 'color-morph';

export interface CardRecipeDefinition {
  id: CardRecipeId;
  name: string;
  note: string;
  /** وقتی recipe روی کل کارت درج می‌شود، نقطهٔ شروع پیشنهادی. */
  initial: 'closed' | 'open';
}

/**
 * این لیست نقطهٔ شروع است، نه تبدیل خودکار ویدیو. هر ترکِ حاصل همان مدل
 * CardMotionTrack است و کاربر می‌تواند start/duration/keyframeها را عوض کند.
 */
export const CARD_RECIPES: readonly CardRecipeDefinition[] = [
  {
    id: 'open-from-closed',
    name: 'بازشدن از حالت بسته',
    note: 'اندازه، جای کارت و شفافیت محتوا با easeInOut باز می‌شوند.',
    initial: 'closed',
  },
  {
    id: 'card-flip',
    name: 'چرخش کارت',
    note: 'یک چرخش ۱۸۰ درجه حول Y با پرسپکتیو و نقطهٔ چرخش editable.',
    initial: 'closed',
  },
  {
    id: '3d-entrance',
    name: 'ورود سه‌بعدی',
    note: 'ورود با زاویهٔ X/Y، عمق، مقیاس و محوِ نرم.',
    initial: 'open',
  },
  {
    id: 'color-morph',
    name: 'رنگ و مورف',
    note: 'رنگ، شکل و گردی گوشه با keyframeهای مستقل تغییر می‌کنند.',
    initial: 'closed',
  },
];

export interface CardRecipeOptions {
  start?: number;
  duration?: number;
  easing?: CardMotionTrack['easing'];
}

function recipeTrack(
  card: BuilderCard,
  block: CardBlock | undefined,
  property: CardMotionTrack['property'],
  from: unknown,
  to: unknown,
  start: number,
  duration: number,
  easing: CardMotionTrack['easing'],
): CardMotionTrack {
  return normalizeTrack({
    id: cardId('track'),
    target: block ? 'block' : 'card',
    targetId: block?.id ?? card.id,
    property,
    start,
    duration,
    easing,
    keys: [
      { id: cardId('key'), at: 0, value: from },
      { id: cardId('key'), at: 1, value: to },
    ],
  });
}

/**
 * recipe را به ترک‌های واقعی تبدیل می‌کند. مقدارها از حالت‌های ذخیره‌شدهٔ
 * همان کارت/بلوک گرفته می‌شوند، بنابراین پس از apply هنوز editable هستند.
 */
export function tracksForCardRecipe(
  id: CardRecipeId,
  card: BuilderCard,
  block?: CardBlock,
  options: CardRecipeOptions = {},
): CardMotionTrack[] {
  const target = targetFor(card, block);
  const openRect = target.rect;
  const closedRect = block
    ? {
        ...openRect,
        y: openRect.y + openRect.height * 0.3,
        height: Math.max(0.025, openRect.height * 0.4),
      }
    : card.closed.frame;
  const openTransform = target.transform;
  const openOpacity = target.opacity;
  const openColor = target.color;
  const openShape = target.shape;
  const openRadius = target.radius;
  const alternativeColor = (color: string) => color.toLowerCase() === '#38e8c8' ? '#ffffff' : '#38e8c8';
  const closedColor = block || card.closed.color.toLowerCase() === openColor.toLowerCase()
    ? alternativeColor(openColor)
    : card.closed.color;
  const closedShape: CardShapeValue = block
    ? openShape.kind === 'rect' ? { kind: 'ellipse' } : { kind: 'rect' }
    : card.closed.shape.kind === card.open.shape.kind
      ? { kind: card.open.shape.kind === 'rect' ? 'ellipse' : 'rect' }
      : card.closed.shape;
  const closedRadius = block
    ? openRadius === 0 ? 0.2 : 0
    : card.closed.radius === card.open.radius ? 0 : card.closed.radius;
  const tracks: CardMotionTrack[] = [];
  const add = (
    property: CardMotionTrack['property'],
    from: unknown,
    to: unknown,
    offset = 0,
    duration = 0.8,
  ) => {
    tracks.push(
      recipeTrack(
        card,
        block,
        property,
        from,
        to,
        Math.max(0, (options.start ?? 0) + offset),
        options.duration ?? duration,
        options.easing ?? 'easeInOut',
      ),
    );
  };

  if (id === 'open-from-closed') {
    add('rect', closedRect, openRect, 0, 0.8);
    add('opacity', block ? openOpacity : card.closed.opacity, openOpacity, 0, 0.8);
    if (!block) add('contentOpacity', card.closed.contentOpacity, card.open.contentOpacity, 0.15, 0.65);
    return tracks;
  }

  if (id === 'card-flip') {
    const flipped = openTransform.mode === 'axis'
      ? normalizeTransform({ ...openTransform, angle: openTransform.angle - 180 })
      : normalizeTransform({ ...openTransform, mode: 'euler', y: openTransform.y - 180 });
    add('rect', closedRect, openRect, 0, 0.9);
    add('transform', flipped, openTransform, 0, 1.1);
    add('opacity', Math.max(0, openOpacity * 0.35), openOpacity, 0, 1.1);
    if (!block) add('contentOpacity', card.closed.contentOpacity, card.open.contentOpacity, 0.1, 0.8);
    return tracks;
  }

  if (id === '3d-entrance') {
    const entrance = openTransform.mode === 'axis'
      ? normalizeTransform({ ...openTransform, angle: openTransform.angle - 55, depth: openTransform.depth - 0.35, scale: Math.max(0.05, openTransform.scale * 0.72) })
      : normalizeTransform({ ...openTransform, mode: 'euler', x: openTransform.x - 55, y: openTransform.y + 35, depth: openTransform.depth - 0.35, scale: Math.max(0.05, openTransform.scale * 0.72) });
    add('transform', entrance, openTransform, 0, 1);
    add('opacity', Math.max(0, openOpacity * 0.15), openOpacity, 0, 0.7);
    add('position', { x: openRect.x, y: openRect.y + 0.06 }, { x: openRect.x, y: openRect.y }, 0, 0.9);
    return tracks;
  }

  // color-morph: برای بلوک هم یک تغییر قابل‌دیدن می‌سازد، نه دو مقدار یکسان.
  add('rect', closedRect, openRect, 0, 0.8);
  add('color', closedColor, openColor, 0, 1);
  add('shape', closedShape, openShape, 0.1, 1);
  add('radius', closedRadius, openRadius, 0, 0.8);
  if (!block) add('contentOpacity', card.closed.contentOpacity, card.open.contentOpacity, 0.1, 0.7);
  return tracks;
}

/** انتخاب recipeِ پیشنهادی از همان metadata کتابخانهٔ موشن، بدون خواندن ویدیو. */
export function recipeForMotionExample(
  example: { name: string; style: string; capabilities: readonly string[] },
): CardRecipeId {
  const description = `${example.name} ${example.style} ${example.capabilities.join(' ')}`;
  if (/چرخش|flip|tilt/i.test(description)) return 'card-flip';
  if (/سه‌بعدی|کوبش|پاپ|zoom|ورود/i.test(description)) return '3d-entrance';
  if (/مورف|شکل|رنگ|highlight/i.test(description)) return 'color-morph';
  return 'open-from-closed';
}

/** نمونهٔ موشن فقط نسبت و easing را پیشنهاد می‌دهد؛ recipeِ مستقل می‌سازد. */
export function exampleRecipe(aspect: 'vert' | 'square' | 'wide'): 'vertical' | 'square' | 'wide' {
  return aspect === 'vert' ? 'vertical' : aspect === 'square' ? 'square' : 'wide';
}

export function cloneRecipeTracks(tracks: readonly CardMotionTrack[]): CardMotionTrack[] {
  return clone([...tracks]);
}
