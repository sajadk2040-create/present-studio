#!/usr/bin/env node
/** Pure regression checks for the shared scene/card direct-table model. */
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'table-editing-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(entry, [
  `export * from ${JSON.stringify(path.resolve('src/lib/tableEditing.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/tablePaste.ts'))};`,
  `export { normalizeTable } from ${JSON.stringify(path.resolve('src/lib/timeline.ts'))};`,
  `export { normalizeTableData } from ${JSON.stringify(path.resolve('src/lib/cardData.ts'))};`,
].join('\n'));
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const model = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const scene = model.normalizeTable({
  columns: ['A', 'B'],
  rows: [['one', '1']],
  emphasizeRow: 0,
});
const withBlankRow = model.addTableRow(scene, model.SCENE_TABLE_LIMITS);
assert.equal(withBlankRow.rows.length, 2, 'add row creates a real blank row');
assert.deepEqual(withBlankRow.rows[1], ['', '']);
assert.equal(model.normalizeTable(withBlankRow).rows.length, 2, 'blank row survives normalization/reload');
assert.equal(model.normalizeTable({ columns: ['A', 'B'], rows: [['', '']] }).rows.length, 1);
assert.equal(
  Object.hasOwn(model.normalizeTable({ columns: ['A', 'B'], rows: [['one', '1']], emphasizeRow: null }), 'emphasizeRow'),
  false,
  'null clears emphasis instead of becoming row zero',
);

const edited = model.updateTableCell(withBlankRow, 0, 0, 'edited');
assert.equal(edited.rows[0][0], 'edited');
assert.equal(scene.rows[0][0], 'one', 'updates are immutable');
assert.equal(model.updateTableColumn(edited, 1, 'B2').columns[1], 'B2');

const card = model.normalizeTableData({
  columns: ['A', 'B'],
  rows: [['one', '1'], ['two', '2']],
  rowIds: ['row-a', 'row-b'],
  cellIds: [['a1', 'b1'], ['a2', 'b2']],
  emphasizeRow: 1,
});
const cardRow = model.addTableRow(card, model.CARD_TABLE_LIMITS);
assert.equal(cardRow.rows.length, 3);
assert.equal(cardRow.rowIds.length, 3);
assert.equal(cardRow.cellIds.length, 3);
assert.deepEqual(cardRow.rowIds.slice(0, 2), ['row-a', 'row-b'], 'existing row IDs are stable');
assert.equal(new Set(cardRow.rowIds.flatMap((id, index) => [id, ...cardRow.cellIds[index]])).size, 9, 'row/cell IDs share a unique namespace');

const pasted = model.pasteTableData(card, [['x', 'y'], ['z', 'w']], 1, 1, model.CARD_TABLE_LIMITS);
assert.equal(pasted.columns.length, 3, 'paste adds the required column');
assert.equal(pasted.rows.length, 3, 'paste adds the required row');
assert.deepEqual(pasted.rows[1], ['two', 'x', 'y']);
assert.deepEqual(pasted.rows[2], ['', 'z', 'w']);
assert.deepEqual(pasted.rowIds.slice(0, 2), ['row-a', 'row-b']);
assert.deepEqual(pasted.cellIds[0].slice(0, 2), ['a1', 'b1']);
assert.equal(new Set(pasted.rowIds.flatMap((id, index) => [id, ...pasted.cellIds[index]])).size, 12);

const removed = model.removeTableRow({ ...pasted, emphasizeRow: 2 }, 1);
assert.equal(removed.emphasizeRow, 1, 'emphasized row follows its stable row');
assert.deepEqual(removed.rowIds, ['row-a', pasted.rowIds[2]]);
const withoutColumn = model.removeTableColumn(pasted, 1, model.CARD_TABLE_LIMITS);
assert.equal(withoutColumn.columns.length, 2);
assert.ok(withoutColumn.rows.every((row) => row.length === 2));
assert.ok(withoutColumn.cellIds.every((row) => row.length === 2));

let limited = card;
for (let index = 0; index < 20; index += 1) limited = model.addTableColumn(limited, model.CARD_TABLE_LIMITS);
assert.equal(limited.columns.length, model.CARD_TABLE_LIMITS.maxColumns);
assert.ok(limited.rows.every((row) => row.length === limited.columns.length));
assert.deepEqual(model.parseTablePaste('a\tb\nc\td', { maxColumns: 1, maxRows: 1 }), [['a']]);
assert.equal(model.tableToTsv(scene), 'A\tB\none\t1');
assert.equal(model.normalizeTableData({ columns: ['A'], rows: [] }).rows.length, 0, 'explicit empty card table stays empty');

console.log('table editing checks: passed');
