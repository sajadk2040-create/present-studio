/**
 * Serializable collection enter/exit transitions for reusable elements.
 *
 * The current block contains the final collection. Transition history lets
 * sampleCard reconstruct earlier frames without mutating that reusable card.
 */
import type {
  CardBlock,
  CardChartPoint,
  CardCollectionItem,
  CardCollectionTransition,
  CardMotionEasing,
  CardRadioOption,
} from '../types';

export interface CollectionSampleState {
  opacity: number;
  progress: number;
}

export interface CollectionSampleResult {
  blocks: CardBlock[];
  subparts: Record<string, Record<string, CollectionSampleState>>;
}

export type CollectionEase = (easing: CardMotionEasing | undefined, value: number) => number;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const defaultEase: CollectionEase = (easing, value) => {
  const t = clamp01(value);
  if (easing === 'linear') return t;
  if (easing === 'easeIn') return t * t;
  if (easing === 'easeOut') return 1 - (1 - t) * (1 - t);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

export function collectionItems(block: CardBlock): CardCollectionItem[] {
  if (block.kind === 'radio') return block.radio?.options ?? [];
  if (block.kind === 'chart') return block.chart?.points ?? [];
  return [];
}

function withCollectionItems(block: CardBlock, items: CardCollectionItem[]): CardBlock {
  if (block.kind === 'radio') {
    return {
      ...block,
      radio: {
        ...(block.radio ?? { options: [] }),
        options: items as CardRadioOption[],
      },
    };
  }
  if (block.kind === 'chart') {
    return {
      ...block,
      chart: {
        ...(block.chart ?? { kind: 'bar', points: [] }),
        points: items as CardChartPoint[],
      },
    };
  }
  return block;
}

function transitionId(
  action: 'enter' | 'exit',
  itemId: string,
  at: number,
  index: number,
  used: Set<string>,
): string {
  const base = `collection-${action}-${itemId}-${Math.round(at * 1000)}-${index}`;
  let id = base;
  let suffix = 2;
  while (used.has(id)) id = `${base}-${suffix++}`;
  used.add(id);
  return id;
}

/**
 * Diff two collections by stable id and append serializable enter/exit
 * records. Existing records remain so backward scrubbing still works.
 */
export function withCollectionTransitions(
  previous: CardBlock,
  next: CardBlock,
  at: number,
  duration = 0.45,
): CardBlock {
  if (previous.kind !== next.kind || (next.kind !== 'radio' && next.kind !== 'chart')) return next;
  const before = collectionItems(previous);
  const after = collectionItems(next);
  const beforeIds = new Set(before.map((item) => item.id));
  const afterIds = new Set(after.map((item) => item.id));
  const added = after.filter((item) => !beforeIds.has(item.id));
  const removed = before.filter((item) => !afterIds.has(item.id));
  if (!added.length && !removed.length) return next;
  const existing = next.collectionTransitions ?? previous.collectionTransitions ?? [];
  const usedTransitionIds = new Set(existing.map((entry) => entry.id));
  const records: CardCollectionTransition[] = [
    ...added.map((item, index) => ({
      id: transitionId('enter', item.id, at, existing.length + index, usedTransitionIds),
      action: 'enter' as const,
      item,
      index: after.findIndex((entry) => entry.id === item.id),
      start: Math.max(0, at),
      duration: Math.max(0.01, duration),
      easing: 'easeOut' as const,
    })),
    ...removed.map((item, index) => ({
      id: transitionId('exit', item.id, at, existing.length + added.length + index, usedTransitionIds),
      action: 'exit' as const,
      item,
      index: before.findIndex((entry) => entry.id === item.id),
      start: Math.max(0, at),
      duration: Math.max(0.01, duration),
      easing: 'easeIn' as const,
    })),
  ];
  return {
    ...next,
    collectionTransitions: [...existing, ...records].slice(-256),
  };
}

interface EvaluatedItem {
  visible: boolean;
  amount: number;
}

function evaluateTransition(
  records: readonly CardCollectionTransition[],
  time: number,
  ease: CollectionEase,
): EvaluatedItem {
  if (!records.length) return { visible: true, amount: 1 };
  let cursorVisible = records[0].action === 'exit';
  let amount = cursorVisible ? 1 : 0;
  for (const record of records) {
    const end = record.start + Math.max(0.001, record.duration);
    if (time < record.start) {
      return { visible: cursorVisible, amount: cursorVisible ? 1 : 0 };
    }
    const targetVisible = record.action === 'enter';
    if (time < end) {
      const raw = clamp01((time - record.start) / Math.max(0.001, record.duration));
      const eased = ease(record.easing, raw);
      const from = cursorVisible ? 1 : 0;
      const to = targetVisible ? 1 : 0;
      amount = from + (to - from) * eased;
      return { visible: amount > 0.001, amount };
    }
    cursorVisible = targetVisible;
    amount = targetVisible ? 1 : 0;
  }
  return { visible: cursorVisible, amount };
}

/**
 * Reconstruct the collection at `time`, including items which existed before
 * an exit or have not entered yet. The returned states are consumed by the
 * ordinary subpart renderer and highlight geometry.
 */
export function sampleCollectionBlocks(
  blocks: readonly CardBlock[],
  time: number,
  ease: CollectionEase = defaultEase,
): CollectionSampleResult {
  const subparts: CollectionSampleResult['subparts'] = {};
  const sampledBlocks = blocks.map((block) => {
    if ((block.kind !== 'radio' && block.kind !== 'chart') || !block.collectionTransitions?.length) {
      return { ...block };
    }
    const current = collectionItems(block);
    const currentIndex = new Map(current.map((item, index) => [item.id, index]));
    const recordsById = new Map<string, CardCollectionTransition[]>();
    for (const record of block.collectionTransitions) {
      const records = recordsById.get(record.item.id) ?? [];
      records.push(record);
      recordsById.set(record.item.id, records);
    }
    for (const records of recordsById.values()) {
      records.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
    }
    const ids = new Set<string>([...current.map((item) => item.id), ...recordsById.keys()]);
    const visible: Array<{ item: CardCollectionItem; index: number; amount: number; transitional: boolean }> = [];
    for (const id of ids) {
      const records = recordsById.get(id) ?? [];
      const currentItem = current.find((item) => item.id === id);
      const item = currentItem ?? records[records.length - 1]?.item;
      if (!item) continue;
      const evaluated = evaluateTransition(records, time, ease);
      if (!evaluated.visible) continue;
      const index = currentIndex.get(id) ?? records[0]?.index ?? current.length;
      visible.push({ item, index, amount: evaluated.amount, transitional: records.length > 0 });
      if (records.length) {
        subparts[block.id] = {
          ...(subparts[block.id] ?? {}),
          [id]: { opacity: evaluated.amount, progress: evaluated.amount },
        };
      }
    }
    visible.sort((a, b) => a.index - b.index || a.item.id.localeCompare(b.item.id));
    return withCollectionItems(block, visible.map((entry) => entry.item));
  });
  return { blocks: sampledBlocks, subparts };
}
