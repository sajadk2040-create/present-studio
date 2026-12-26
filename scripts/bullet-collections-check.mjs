#!/usr/bin/env node
/** Pure checks for stable legacy numbered-list collections and scrubbing. */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'bullet-collections-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(entry, [
  `export * from ${JSON.stringify(path.resolve('src/lib/bulletCollections.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/layers.ts'))};`,
  `export { normalizeProject } from ${JSON.stringify(path.resolve('src/lib/timeline.ts'))};`,
  `export { createDemoProject } from ${JSON.stringify(path.resolve('src/data/demo.ts'))};`,
].join('\n'));
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const model = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const near = (a, b) => Math.abs(a - b) < 0.0001;
const ids = (scene) => scene.bulletIds ?? [];
const rowIds = (sample) => sample.rows.map((row) => row.id);
const row = (sample, id) => sample.rows.find((entry) => entry.id === id);
const scene = (bullets = ['A', 'B']) => ({
  id: 'scene-bullets',
  kind: 'bullets',
  title: '',
  subtitle: '',
  narration: '',
  duration: 12,
  autoDuration: false,
  bullets,
  itemTiming: bullets.map((_, index) => index * 0.4),
  itemOffset: bullets.map((_, index) => index === 0 ? { x: 10, y: 20 } : null),
  itemScale: bullets.map((_, index) => index === 1 ? 1.2 : null),
  itemLock: bullets.length > 1 ? [1] : [],
  fx: { 'item:0': [{ kind: 'fade', mode: 'in', amount: 0.5 }] },
  partStyle: { 'item:1:title': { color: '#123456' } },
});

const legacy = scene();
const normalized = model.normalizeBulletScene(legacy);
add('legacy strings gain deterministic stable IDs without mutating source',
  ids(normalized).join(',') === 'bullet-1,bullet-2' && legacy.bulletIds === undefined &&
  ids(model.normalizeBulletScene(normalized)).join(',') === ids(normalized).join(','));

const inserted = model.withBulletCollection(
  normalized,
  ['C', 'A', 'B'],
  ['bullet-3', 'bullet-1', 'bullet-2'],
  2,
  0.5,
);
add('insert records one serializable operation and preserves the source',
  inserted.bulletTransitions.length === 1 && normalized.bulletTransitions === undefined &&
  inserted.bulletTransitions[0].beforeIds.join(',') === 'bullet-1,bullet-2' &&
  inserted.bulletTransitions[0].afterIds.join(',') === 'bullet-3,bullet-1,bullet-2');
const beforeInsert = model.sampleBulletCollection(inserted, 1);
const middleInsert = model.sampleBulletCollection(inserted, 2.25);
const afterInsert = model.sampleBulletCollection(inserted, 3);
add('enter is hidden before start, interpolates, and reflows surviving rows',
  !rowIds(beforeInsert).includes('bullet-3') &&
  near(row(middleInsert, 'bullet-3')?.amount, 0.5) &&
  near(row(middleInsert, 'bullet-1')?.slot, 0.5) &&
  near(row(middleInsert, 'bullet-2')?.slot, 1.5) &&
  rowIds(afterInsert).join(',') === 'bullet-3,bullet-1,bullet-2');

const removed = model.removeBullet(inserted, 2, 4);
add('remove keeps the other stable IDs and records an exit',
  ids(removed).join(',') === 'bullet-3,bullet-1' &&
  removed.bulletTransitions.length === 2 &&
  removed.bulletTransitions.at(-1).action === 'exit');
const beforeRemove = model.sampleBulletCollection(removed, 3.5);
const middleRemove = model.sampleBulletCollection(removed, 4.225);
const afterRemove = model.sampleBulletCollection(removed, 5);
add('exit is reconstructable before/during/after and disappears after easing',
  rowIds(beforeRemove).includes('bullet-2') &&
  near(row(middleRemove, 'bullet-2')?.amount, 0.5) &&
  !rowIds(afterRemove).includes('bullet-2'),
  JSON.stringify({ before: beforeRemove, middle: middleRemove, after: afterRemove }));

const readded = model.addBullet(removed, 'D', 6);
add('re-adding never reuses an ID which exists only in history',
  ids(readded).at(-1) !== 'bullet-2' && readded.bulletTransitions.length === 3);

const moved = model.moveBullet(normalized, 0, 1);
add('reorder follows stable IDs and remaps index-based metadata',
  ids(moved).join(',') === 'bullet-2,bullet-1' &&
  moved.bullets.join(',') === 'B,A' &&
  moved.itemTiming[0] === normalized.itemTiming[1] &&
  moved.itemTiming[1] === normalized.itemTiming[0] &&
  moved.itemOffset[0] === null && moved.itemOffset[1]?.x === 10 &&
  moved.itemScale[0] === 1.2 && moved.itemScale[1] === null &&
  moved.itemLock.join(',') === '0' &&
  Boolean(moved.fx['item:1']) && !moved.fx['item:0'] &&
  Boolean(moved.partStyle['item:0:title']) && !moved.partStyle['item:1:title'] &&
  ids(normalized).join(',') === 'bullet-1,bullet-2');
const dragged = model.reorderSceneItems(normalized, 0, 1);
add('canvas drag uses the same stable-ID reorder path',
  ids(dragged).join(',') === ids(moved).join(',') && dragged.bullets.join(',') === 'B,A');
const three = {
  ...model.normalizeBulletScene(scene(['A', 'B', 'C'])),
  itemOffset: [null, { x: 5, y: 6 }, null],
};
const nonadjacent = model.moveBullet(three, 0, 2);
const draggedNonadjacent = model.reorderSceneItems(three, 0, 2);
add('nonadjacent drag moves rather than swaps and keeps metadata on stable IDs',
  nonadjacent.bullets.join(',') === 'B,C,A' && ids(nonadjacent).join(',') === 'bullet-2,bullet-3,bullet-1' &&
  draggedNonadjacent.bullets.join(',') === 'B,C,A' && ids(draggedNonadjacent).join(',') === ids(nonadjacent).join(',') &&
  draggedNonadjacent.itemOffset[0]?.x === 5 && draggedNonadjacent.itemOffset[1] === null && draggedNonadjacent.itemOffset[2] === null &&
  three.bullets.join(',') === 'A,B,C');

const emptied = model.removeBullet(model.removeBullet(normalized, 0, 1), 0, 2);
add('empty collection stays empty and can grow again',
  emptied.bullets.length === 0 && ids(emptied).length === 0 &&
  model.sampleBulletCollection(emptied, 20).rows.length === 0 &&
  model.addBullet(emptied, 'new', 3).bullets.join(',') === 'new');

const textEdited = model.editBullet(normalized, 0, 'changed');
add('text editing keeps IDs and does not create collection transitions',
  textEdited.bullets[0] === 'changed' && ids(textEdited).join(',') === ids(normalized).join(',') &&
  textEdited.bulletTransitions === undefined);
const editedByStableId = model.editBulletById(moved, 'bullet-1', 'edited after reorder');
add('stable-ID text editing still targets the same item after reorder',
  editedByStableId.bullets.join(',') === 'B,edited after reorder' &&
  ids(editedByStableId).join(',') === ids(moved).join(',') &&
  editedByStableId.bulletTransitions === undefined);

const fallback = model.createDemoProject();
const persisted = model.normalizeProject({ ...fallback, scenes: [removed] }, fallback);
const persistedScene = persisted.scenes[0];
const persistedAgain = model.normalizeProject(JSON.parse(JSON.stringify(persisted)), fallback).scenes[0];
add('bullet IDs and transition history survive project JSON round-trip',
  persistedScene.kind === 'bullets' && ids(persistedScene).join(',') === ids(removed).join(',') &&
  persistedScene.bulletTransitions.length === removed.bulletTransitions.length &&
  ids(persistedAgain).join(',') === ids(removed).join(',') &&
  persistedAgain.bulletTransitions.length === removed.bulletTransitions.length);

let failed = 0;
for (const check of checks) {
  if (!check.ok) failed += 1;
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail && !check.ok ? ` — ${check.detail}` : ''}`);
}
console.log(`\n${checks.length - failed}/${checks.length} Bullet Collections check(s) passed.`);
if (failed) process.exitCode = 1;
