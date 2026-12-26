/**
 * Stable collections for legacy numbered-list (bullets) scenes.
 *
 * `bullets` deliberately remains a string array for backwards compatibility.
 * `bulletIds` and the serializable transition history live beside it.  All
 * operations return a new scene; rendering samples the history without
 * changing the reusable/current project model.
 */
import type {
  BulletCollectionItem,
  BulletCollectionTransition,
  BulletsScene,
  CardMotionEasing,
} from '../types';

export const BULLET_COLLECTION_DURATION = 0.45;

const EASINGS = new Set<CardMotionEasing>([
  'linear',
  'easeIn',
  'easeOut',
  'easeInOut',
  'smooth',
  'gentle',
  'snappy',
  'dramatic',
]);

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value == null ? fallback : String(value);
}

function number(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The same cubic easing family used by the card motion sampler. */
export function bulletCollectionEase(easing: CardMotionEasing | undefined, value: number): number {
  const t = clamp(Number.isFinite(value) ? value : 0, 0, 1);
  switch (easing ?? 'easeInOut') {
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
      return clamp(eased, 0, 1);
    }
    default:
      return t * t * (3 - 2 * t);
  }
}

/** Normalize IDs without changing valid IDs on subsequent reads/saves. */
export function normalizeBulletIds(bullets: unknown, input?: unknown): string[] {
  const source = Array.isArray(bullets) ? bullets : [];
  const supplied = Array.isArray(input) ? input : [];
  const used = new Set<string>();
  return source.map((_, index) => {
    const candidate = text(supplied[index]).trim() || `bullet-${index + 1}`;
    let id = candidate;
    let suffix = 2;
    while (used.has(id)) id = `${candidate}-${suffix++}`;
    used.add(id);
    return id;
  });
}

function optionalIds(input: unknown): string[] | undefined {
  if (!Array.isArray(input)) return undefined;
  return input.map((entry) => text(entry).trim()).filter(Boolean);
}

/** Validate and cap history so a long editing session cannot grow without bound. */
export function normalizeBulletTransitions(input: unknown): BulletCollectionTransition[] {
  if (!Array.isArray(input)) return [];
  const used = new Set<string>();
  const result: BulletCollectionTransition[] = [];
  input.slice(-256).forEach((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
    const raw = record(entry);
    const item = record(raw.item);
    const itemId = text(item.id ?? raw.itemId).trim() || `bullet-${index + 1}`;
    let id = text(raw.id).trim() || `bullet-transition-${index + 1}`;
    let suffix = 2;
    while (used.has(id)) id = `${text(raw.id).trim() || `bullet-transition-${index + 1}`}-${suffix++}`;
    used.add(id);
    const easing = text(raw.easing) as CardMotionEasing;
    result.push({
      id,
      operationId: text(raw.operationId).trim() || `bullet-operation-${index + 1}`,
      order: Math.max(0, Math.floor(number(raw.order, index))),
      action: raw.action === 'exit' ? 'exit' : 'enter',
      item: { id: itemId, text: text(item.text ?? raw.text) },
      index: Math.max(0, Math.floor(number(raw.index, 0))),
      start: Math.max(0, number(raw.start, 0)),
      duration: Math.max(0.01, number(raw.duration, BULLET_COLLECTION_DURATION)),
      ...(EASINGS.has(easing) ? { easing } : {}),
      ...(optionalIds(raw.beforeIds) !== undefined
        ? { beforeIds: optionalIds(raw.beforeIds) }
        : {}),
      ...(optionalIds(raw.afterIds) !== undefined
        ? { afterIds: optionalIds(raw.afterIds) }
        : {}),
    });
  });
  return result;
}

/** Normalize only the bullet-owned fields; all other scene fields stay untouched. */
export function normalizeBulletScene(scene: BulletsScene): BulletsScene {
  const bullets = Array.isArray(scene.bullets)
    ? scene.bullets.map((entry) => text(entry))
    : [];
  const bulletIds = normalizeBulletIds(bullets, scene.bulletIds);
  const bulletTransitions = normalizeBulletTransitions(scene.bulletTransitions);
  return {
    ...scene,
    bullets,
    bulletIds,
    bulletTransitions: bulletTransitions.length ? bulletTransitions : undefined,
  };
}

export function bulletIdsOf(scene: BulletsScene): string[] {
  return normalizeBulletIds(scene.bullets, scene.bulletIds);
}

export function bulletItems(scene: BulletsScene): BulletCollectionItem[] {
  const ids = bulletIdsOf(scene);
  return (Array.isArray(scene.bullets) ? scene.bullets : []).map((entry, index) => ({
    id: ids[index] ?? `bullet-${index + 1}`,
    text: text(entry),
  }));
}

/** A deterministic ID which also avoids IDs present only in history. */
export function nextBulletId(scene: BulletsScene): string {
  const used = new Set<string>([
    ...bulletIdsOf(scene),
    ...(scene.bulletTransitions ?? []).map((entry) => entry.item.id),
  ]);
  let highest = 0;
  for (const id of used) {
    const match = /^bullet-(\d+)$/.exec(id);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  let candidate = '';
  do {
    highest += 1;
    candidate = `bullet-${highest}`;
  } while (used.has(candidate));
  return candidate;
}

function remapList<T>(
  list: readonly (T | null)[] | null | undefined,
  beforeIds: readonly string[],
  afterIds: readonly string[],
): (T | null)[] | null | undefined {
  if (list === null || list === undefined) return list;
  const oldIndexes = new Map(beforeIds.map((id, index) => [id, index]));
  return afterIds.map((id) => {
    const oldIndex = oldIndexes.get(id);
    return oldIndex === undefined ? null : list[oldIndex] ?? null;
  });
}

function remapKeyed<T>(
  map: Record<string, T> | null | undefined,
  beforeIds: readonly string[],
  afterIds: readonly string[],
): Record<string, T> | null | undefined {
  if (!map) return map;
  const result: Record<string, T> = {};
  for (const [key, value] of Object.entries(map)) {
    const match = /^item:(\d+)(?::.*)?$/.exec(key);
    if (!match) {
      result[key] = value;
      continue;
    }
    const oldIndex = Number(match[1]);
    const id = beforeIds[oldIndex];
    const newIndex = id === undefined ? -1 : afterIds.indexOf(id);
    if (newIndex >= 0) result[key.replace(/^item:\d+/, `item:${newIndex}`)] = value;
  }
  return result;
}

/** Keep index-based legacy metadata attached to the same stable item ID. */
function remapBulletScene(
  scene: BulletsScene,
  beforeIds: readonly string[],
  afterIds: readonly string[],
  bullets: readonly string[],
): BulletsScene {
  const next: BulletsScene = {
    ...scene,
    bullets: [...bullets],
    bulletIds: [...afterIds],
  };
  if (scene.itemTiming !== undefined) next.itemTiming = remapList(scene.itemTiming, beforeIds, afterIds);
  if (scene.itemDuration !== undefined) next.itemDuration = remapList(scene.itemDuration, beforeIds, afterIds);
  if (scene.itemOffset !== undefined) next.itemOffset = remapList(scene.itemOffset, beforeIds, afterIds);
  if (scene.itemScale !== undefined) next.itemScale = remapList(scene.itemScale, beforeIds, afterIds);
  if (scene.itemAnim !== undefined) next.itemAnim = remapList(scene.itemAnim, beforeIds, afterIds);
  if (scene.itemExit !== undefined) next.itemExit = remapList(scene.itemExit, beforeIds, afterIds);
  if (scene.itemKit !== undefined) next.itemKit = remapList(scene.itemKit, beforeIds, afterIds);
  if (scene.fx !== undefined) next.fx = remapKeyed(scene.fx, beforeIds, afterIds);
  if (scene.partStyle !== undefined) next.partStyle = remapKeyed(scene.partStyle, beforeIds, afterIds);
  if (scene.itemLock !== undefined) {
    const locked = scene.itemLock === null
      ? null
      : scene.itemLock
          .map((oldIndex) => {
            const id = beforeIds[oldIndex];
            return id === undefined ? -1 : afterIds.indexOf(id);
          })
          .filter((index) => index >= 0);
    next.itemLock = locked && locked.length ? locked : null;
  }
  return next;
}

/**
 * Replace a collection by stable IDs and record only actual add/remove diffs.
 * Text edits and reorders do not create fake enter/exit animations.
 */
export function withBulletCollection(
  scene: BulletsScene,
  nextBullets: readonly string[],
  nextIds: readonly string[],
  at = 0,
  duration = BULLET_COLLECTION_DURATION,
): BulletsScene {
  const previous = normalizeBulletScene(scene);
  const beforeItems = bulletItems(previous);
  const bullets = nextBullets.map((entry) => text(entry));
  const afterIds = normalizeBulletIds(bullets, nextIds);
  const afterItems = bullets.map((entry, index) => ({ id: afterIds[index], text: entry }));
  const beforeById = new Map(beforeItems.map((item) => [item.id, item]));
  const afterById = new Map(afterItems.map((item) => [item.id, item]));
  const added = afterItems.filter((item) => !beforeById.has(item.id));
  const removed = beforeItems.filter((item) => !afterById.has(item.id));
  const next = remapBulletScene(previous, beforeItems.map((item) => item.id), afterIds, bullets);
  if (!added.length && !removed.length) return next;

  const existing = previous.bulletTransitions ?? [];
  const order = existing.reduce((highest, entry) => Math.max(highest, entry.order ?? 0), 0) + 1;
  const operationId = `bullet-operation-${order}`;
  const start = Math.max(0, number(at, 0));
  const transitionDuration = Math.max(0.01, number(duration, BULLET_COLLECTION_DURATION));
  const records: BulletCollectionTransition[] = [
    ...added.map((item, index) => ({
      id: `bullet-enter-${item.id}-${order}-${index}`,
      operationId,
      order,
      action: 'enter' as const,
      item,
      index: afterItems.findIndex((entry) => entry.id === item.id),
      start,
      duration: transitionDuration,
      easing: 'easeInOut' as const,
      beforeIds: beforeItems.map((entry) => entry.id),
      afterIds: [...afterIds],
    })),
    ...removed.map((item, index) => ({
      id: `bullet-exit-${item.id}-${order}-${index}`,
      operationId,
      order,
      action: 'exit' as const,
      item,
      index: beforeItems.findIndex((entry) => entry.id === item.id),
      start,
      duration: transitionDuration,
      easing: 'easeInOut' as const,
      beforeIds: beforeItems.map((entry) => entry.id),
      afterIds: [...afterIds],
    })),
  ];
  return {
    ...next,
    bulletTransitions: [...existing, ...records].slice(-256),
  };
}

export function addBullet(scene: BulletsScene, value: string, at = 0, id?: string): BulletsScene {
  const previous = normalizeBulletScene(scene);
  const ids = bulletIdsOf(previous);
  const used = new Set([
    ...ids,
    ...(previous.bulletTransitions ?? []).map((entry) => entry.item.id),
  ]);
  const itemId = id && !used.has(id) ? id : nextBulletId(previous);
  return withBulletCollection(
    previous,
    [...previous.bullets, text(value)],
    [...ids, itemId],
    at,
  );
}

export function removeBullet(scene: BulletsScene, index: number, at = 0): BulletsScene {
  const previous = normalizeBulletScene(scene);
  const ids = bulletIdsOf(previous);
  if (!Number.isInteger(index) || index < 0 || index >= previous.bullets.length) return previous;
  return withBulletCollection(
    previous,
    previous.bullets.filter((_, itemIndex) => itemIndex !== index),
    ids.filter((_, itemIndex) => itemIndex !== index),
    at,
  );
}

/** Reorder without inventing enter/exit history; metadata follows the ID. */
export function moveBullet(scene: BulletsScene, from: number, to: number): BulletsScene {
  const previous = normalizeBulletScene(scene);
  const ids = bulletIdsOf(previous);
  if (
    !Number.isInteger(from) || !Number.isInteger(to) || from === to ||
    from < 0 || to < 0 || from >= ids.length || to >= ids.length
  ) return previous;
  const bullets = [...previous.bullets];
  const nextIds = [...ids];
  const [pickedBullet] = bullets.splice(from, 1);
  bullets.splice(to, 0, pickedBullet);
  const [pickedId] = nextIds.splice(from, 1);
  nextIds.splice(to, 0, pickedId);
  return remapBulletScene(previous, ids, nextIds, bullets);
}

export function editBulletById(scene: BulletsScene, id: string, value: string): BulletsScene {
  const previous = normalizeBulletScene(scene);
  const index = bulletIdsOf(previous).indexOf(id);
  if (index < 0) return previous;
  const bullets = [...previous.bullets];
  bullets[index] = text(value);
  return withBulletCollection(previous, bullets, bulletIdsOf(previous));
}

/** Legacy index-based callers are adapted at the boundary, not in the model. */
export function editBullet(scene: BulletsScene, index: number, value: string): BulletsScene {
  const previous = normalizeBulletScene(scene);
  if (!Number.isInteger(index) || index < 0 || index >= previous.bullets.length) return previous;
  return editBulletById(previous, bulletIdsOf(previous)[index], value);
}

interface BulletOperation {
  id: string;
  order: number;
  start: number;
  duration: number;
  easing?: CardMotionEasing;
  beforeIds?: string[];
  afterIds?: string[];
  records: BulletCollectionTransition[];
}

function operationsOf(transitions: readonly BulletCollectionTransition[], currentIds: readonly string[]): BulletOperation[] {
  const groups = new Map<string, BulletOperation>();
  transitions.forEach((entry, index) => {
    const id = entry.operationId || `bullet-operation-${index}`;
    let group = groups.get(id);
    if (!group) {
      group = {
        id,
        order: entry.order ?? index,
        start: entry.start,
        duration: entry.duration,
        easing: entry.easing,
        beforeIds: entry.beforeIds ? [...entry.beforeIds] : undefined,
        afterIds: entry.afterIds ? [...entry.afterIds] : undefined,
        records: [],
      };
      groups.set(id, group);
    }
    group.records.push(entry);
    group.start = Math.min(group.start, entry.start);
    group.duration = Math.max(group.duration, entry.duration);
    if (!group.beforeIds && entry.beforeIds) group.beforeIds = [...entry.beforeIds];
    if (!group.afterIds && entry.afterIds) group.afterIds = [...entry.afterIds];
  });
  return [...groups.values()]
    .map((group) => ({
      ...group,
      // Older/hand-written records may not have snapshots.  They still get
      // correct visibility; current order is the safest fallback for layout.
      beforeIds: group.beforeIds ?? [...currentIds],
      afterIds: group.afterIds ?? [...currentIds],
    }))
    .sort((a, b) => a.start - b.start || a.order - b.order);
}

export interface BulletCollectionRow extends BulletCollectionItem {
  /** Index in the current scene for metadata/hit testing, or historical index. */
  sourceIndex: number;
  /** Fractional visual row position; surviving rows reflow during a transition. */
  slot: number;
  /** Collection enter/exit amount, independent of the ordinary item entrance. */
  amount: number;
  /** The transition currently being interpolated, if any. */
  action: 'enter' | 'exit' | null;
  /** Whether this ID belongs to the current (final) collection. */
  current: boolean;
  /** Start of the latest entered pass, used by typewriter/highlight timing. */
  enterStart?: number;
}

export interface BulletCollectionSample {
  rows: BulletCollectionRow[];
}

/**
 * Reconstruct visible rows at any scene-local time.  Visibility is replayed
 * per stable ID, while before/after snapshots drive collection reflow.
 */
export function sampleBulletCollection(scene: BulletsScene, time: number): BulletCollectionSample {
  const current = normalizeBulletScene(scene);
  const currentItems = bulletItems(current);
  const currentIds = currentItems.map((item) => item.id);
  const transitions = current.bulletTransitions ?? [];
  const operations = operationsOf(transitions, currentIds);
  const initialOrder = operations[0]?.beforeIds ?? currentIds;
  const at = Math.max(0, number(time, 0));

  let order = [...initialOrder];
  let fromOrder = [...order];
  let toOrder = [...order];
  let orderProgress = 1;
  let activeOperation = false;
  for (const operation of operations) {
    if (at < operation.start) break;
    const end = operation.start + Math.max(0.001, operation.duration);
    if (at < end) {
      fromOrder = [...order];
      toOrder = [...(operation.afterIds ?? order)];
      orderProgress = bulletCollectionEase(operation.easing, (at - operation.start) / Math.max(0.001, operation.duration));
      activeOperation = true;
      break;
    }
    order = [...(operation.afterIds ?? order)];
    fromOrder = [...order];
    toOrder = [...order];
    orderProgress = 1;
  }

  const ids = new Set<string>([
    ...currentIds,
    ...transitions.map((entry) => entry.item.id),
    ...operations.flatMap((operation) => [...(operation.beforeIds ?? []), ...(operation.afterIds ?? [])]),
  ]);
  const rows: BulletCollectionRow[] = [];
  for (const id of ids) {
    const currentIndex = currentIds.indexOf(id);
    const currentItem = currentIndex >= 0 ? currentItems[currentIndex] : null;
    const records = transitions
      .filter((entry) => entry.item.id === id)
      .sort((a, b) => a.start - b.start || (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
    let amount = records.length ? (records[0].action === 'exit' ? 1 : 0) : currentItem ? 1 : 0;
    let action: 'enter' | 'exit' | null = null;
    for (const entry of records) {
      if (at < entry.start) break;
      const end = entry.start + Math.max(0.001, entry.duration);
      const target = entry.action === 'enter' ? 1 : 0;
      if (at < end) {
        const from = amount;
        const raw = clamp((at - entry.start) / Math.max(0.001, entry.duration), 0, 1);
        amount = from + (target - from) * bulletCollectionEase(entry.easing, raw);
        action = entry.action;
        break;
      }
      amount = target;
      action = null;
    }
    if (amount <= 0.001) continue;
    const latestRecord = [...records].reverse().find((entry) => at >= entry.start) ?? records[0];
    const item = currentItem ?? latestRecord?.item;
    if (!item) continue;
    const enters = records.filter((entry) => entry.action === 'enter' && entry.start <= at);
    const enterStart = enters.length ? enters[enters.length - 1].start : undefined;
    const sourceIndex = currentIndex >= 0 ? currentIndex : latestRecord?.index ?? currentIds.length;
    const fromIndex = fromOrder.indexOf(id);
    const toIndex = toOrder.indexOf(id);
    let slot = toIndex >= 0 ? toIndex : sourceIndex;
    if (activeOperation) {
      if (fromIndex >= 0 && toIndex >= 0) slot = fromIndex + (toIndex - fromIndex) * orderProgress;
      else if (fromIndex >= 0) slot = fromIndex;
      else if (toIndex >= 0) slot = toIndex;
    }
    rows.push({
      id,
      text: item.text,
      sourceIndex,
      slot: Math.max(0, Number.isFinite(slot) ? slot : sourceIndex),
      amount: clamp(amount, 0, 1),
      action,
      current: currentIndex >= 0,
      ...(enterStart !== undefined ? { enterStart } : {}),
    });
  }
  rows.sort((a, b) => a.slot - b.slot || Number(a.current) - Number(b.current) || a.id.localeCompare(b.id));
  return { rows };
}
