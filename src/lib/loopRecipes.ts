/** Small, editable loop recipes for the two most common ordinary-user motions. */
import type { BuilderCard, CardBlock, CardMotionTrack } from '../types';
import { cardId, normalizeTrack } from './cardMotion';

export type LoopRecipeId = 'pulse' | 'pin-bounce';

export interface LoopRecipeDefinition {
  id: LoopRecipeId;
  name: string;
  note: string;
}

export const LOOP_RECIPES: readonly LoopRecipeDefinition[] = [
  {
    id: 'pulse',
    name: 'Pulse · دایره',
    note: 'دایره به آرامی بزرگ و سپس کوچک می‌شود و این چرخه ادامه دارد.',
  },
  {
    id: 'pin-bounce',
    name: 'Pin bounce · پین',
    note: 'پین نقشه چند پیکسل بالا و پایین می‌پرد و مکان را نشان می‌دهد.',
  },
];

export function tracksForLoopRecipe(
  id: LoopRecipeId,
  card: BuilderCard,
  block: CardBlock,
  options: { start?: number; duration?: number } = {},
): CardMotionTrack[] {
  if (!card.blocks.some((entry) => entry.id === block.id)) return [];
  const start = Math.max(0, options.start ?? 0);
  const duration = Math.max(0.01, options.duration ?? (id === 'pulse' ? 1.2 : 0.65));
  const property = id === 'pulse' ? 'scale' : 'position';
  const from = property === 'scale'
    ? block.transform.scale
    : { x: block.rect.x, y: block.rect.y };
  const to = property === 'scale'
    ? Math.min(8, block.transform.scale * 1.25)
    : { x: block.rect.x, y: Math.max(-4, block.rect.y - 0.045) };
  return [normalizeTrack({
    id: cardId('track'),
    target: 'block',
    targetId: block.id,
    property,
    start,
    duration,
    easing: 'easeInOut',
    loop: { mode: 'infinite', count: 1, yoyo: true },
    keys: [
      { id: cardId('key'), at: 0, value: from },
      { id: cardId('key'), at: 1, value: to },
    ],
  })];
}
