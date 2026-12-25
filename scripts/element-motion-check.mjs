#!/usr/bin/env node
/** Pure checks for collection transitions, direct edits and progress animation. */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'element-motion-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(entry, [
  `export * from ${JSON.stringify(path.resolve('src/lib/cardMotion.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/cardDirect.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/elementMotion.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/elementRecipes.ts'))};`,
].join('\n'));
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const model = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const near = (a, b) => Math.abs(a - b) < 0.0001;
const ids = (block) => block.radio?.options.map((option) => option.id) ?? block.chart?.points.map((point) => point.id) ?? [];

const radio = model.defaultBlock('radio', 0);
radio.radio = {
  ...radio.radio,
  options: [
    { id: 'a', label: 'A', value: 'a' },
    { id: 'b', label: 'B', value: 'b' },
  ],
  selectedId: 'a',
};
const added = {
  ...radio,
  radio: { ...radio.radio, options: [...radio.radio.options, { id: 'c', label: 'C', value: 'c' }] },
};
const withEnter = model.withCollectionTransitions(radio, added, 1, 0.5);
add('collection enter retains stable id and does not mutate source', ids(withEnter).join(',') === 'a,b,c' && ids(radio).join(',') === 'a,b' && withEnter.collectionTransitions.length === 1);
const enterBefore = model.sampleCollectionBlocks([withEnter], 0).blocks[0];
const enterMiddle = model.sampleCollectionBlocks([withEnter], 1.25);
const enterAfter = model.sampleCollectionBlocks([withEnter], 2).blocks[0];
add('enter is hidden before start and visible after easing', !ids(enterBefore).includes('c') && ids(enterAfter).includes('c') && near(enterMiddle.subparts[radio.id].c.opacity, 0.75), JSON.stringify(enterMiddle.subparts));

const removed = model.withCollectionTransitions(radio, { ...radio, radio: { ...radio.radio, options: [radio.radio.options[0]] } }, 1, 0.5);
const removedBefore = model.sampleCollectionBlocks([removed], 0).blocks[0];
const removedMiddle = model.sampleCollectionBlocks([removed], 1.25);
const removedAfter = model.sampleCollectionBlocks([removed], 2).blocks[0];
add('exit reconstructs item before exit and removes it afterward', ids(removedBefore).includes('b') && !ids(removedAfter).includes('b') && near(removedMiddle.subparts[radio.id].b.opacity, 0.75), JSON.stringify(removedMiddle.subparts));
const collisionExisting = { ...withEnter.collectionTransitions[0], id: 'collection-enter-c-1000-1' };
const collisionNext = model.withCollectionTransitions(
  { ...radio, collectionTransitions: [collisionExisting] },
  added,
  1,
  0.5,
);
add('collection transition IDs stay unique across reusable and scene history',
  collisionNext.collectionTransitions.length === 2 &&
  new Set(collisionNext.collectionTransitions.map((entry) => entry.id)).size === 2 &&
  collisionNext.collectionTransitions[1].id !== collisionExisting.id);
add('empty collection stays empty through normalization', model.normalizeBlock({ ...radio, radio: { ...radio.radio, options: [] } }).radio.options.length === 0);

const toggle = model.defaultBlock('toggle', 0);
toggle.toggle = { ...toggle.toggle, on: false };
const toggleCard = { ...model.defaultCard('wide', 'direct'), blocks: [toggle] };
const toggled = model.applyElementDirectEdit(toggleCard, { kind: 'toggle', blockId: toggle.id });
add('direct toggle flips only the target card copy', toggled.blocks[0].toggle.on === true && toggleCard.blocks[0].toggle.on === false);
const radioCard = { ...toggleCard, blocks: [radio] };
const selected = model.applyElementDirectEdit(radioCard, { kind: 'radio-select', blockId: radio.id, optionId: 'b' });
add('direct radio selection uses stable option id', selected.blocks[0].radio.selectedId === 'b' && radio.radio.selectedId === 'a');
add('progress pointer ratio respects domain and direction', model.progressValueAtRatio({ min: 20, max: 200, value: 80, direction: 'rtl' }, 0.25) === 155);

const progress = model.defaultBlock('progress', 0);
progress.progress = { min: 20, max: 200, value: 200, step: 10 };
const progressCard = { ...model.defaultCard('wide', 'progress'), blocks: [progress] };
const increase = model.newProgressValueTrack(progress, 80, 200, 2, 2);
const before = model.sampleCard(progressCard, [increase], 0).blocks[0].progress.value;
const middle = model.sampleCard(progressCard, [increase], 3).blocks[0].progress.value;
const after = model.sampleCard(progressCard, [increase], 4).blocks[0].progress.value;
add('progress increase samples actual values with easeInOut', before === 80 && near(middle, 140) && after === 200, JSON.stringify({ before, middle, after }));
const decrease = model.newProgressValueTrack(progress, 200, 20, 0, 2);
const decreaseMiddle = model.sampleCard(progressCard, [decrease], 1).blocks[0].progress.value;
add('progress decrease also uses the same easing model', near(decreaseMiddle, 110), String(decreaseMiddle));

/* Element package recipes produce real, editable subpart motion. */
const checkTracks = model.elementRecipeTracks(radioCard, radio, 'check');
const checkOpacity = checkTracks.find((track) => track.property === 'opacity');
const checkSample = model.sampleCard(radioCard, checkTracks, 0.3);
add('radio check recipe targets dot and samples a real opacity reveal',
  checkTracks.length === 3 && checkOpacity?.target === 'subpart' && checkOpacity.subpartId === 'dot' &&
  checkOpacity.keys[0].value === 0 && checkOpacity.keys[1].value === 1 &&
  near(checkSample.subparts[radio.id]?.dot?.opacity, 0.5), JSON.stringify(checkTracks));

const recipeToggle = model.defaultBlock('toggle', 0);
recipeToggle.id = 'recipe-toggle';
recipeToggle.toggle = { on: false, label: 'Toggle', size: 'medium' };
const recipeToggleCard = { ...model.defaultCard('wide', 'recipe toggle'), blocks: [recipeToggle] };
const toggleTracks = model.elementRecipeTracks(recipeToggleCard, recipeToggle, 'toggle');
const thumbPosition = toggleTracks.find((track) => track.property === 'position');
add('toggle recipe moves thumb between its two real geometry positions',
  thumbPosition?.target === 'subpart' && thumbPosition.subpartId === 'thumb' &&
  thumbPosition.keys[0].value.x !== thumbPosition.keys[1].value.x,
  JSON.stringify(thumbPosition));
const toggledSample = model.sampleCard(recipeToggleCard, toggleTracks, 0.175);
const toggledThumb = toggledSample.subparts[recipeToggle.id]?.thumb;
add('position sampling preserves the thumb rectangle instead of zeroing it',
  toggledThumb?.rect && toggledThumb.rect.width > 0 && toggledThumb.rect.height > 0 &&
  toggledThumb.rect.x > thumbPosition.keys[0].value.x && toggledThumb.rect.x < thumbPosition.keys[1].value.x,
  JSON.stringify(toggledThumb));

const valueTracks = model.elementRecipeTracks(progressCard, progress, 'value-change');
const fillProgress = valueTracks.find((track) => track.property === 'progress');
const valueSample = model.sampleCard(progressCard, valueTracks, 0.3);
add('progress package recipe reveals fill with editable progress keys',
  fillProgress?.target === 'subpart' && fillProgress.subpartId === 'fill' &&
  fillProgress.keys[0].value === 0 && fillProgress.keys[1].value === 1 &&
  near(valueSample.subparts[progress.id]?.fill?.progress, 0.5), JSON.stringify(valueTracks));
const indeterminateTracks = model.elementRecipeTracks(progressCard, progress, 'indeterminate');
add('indeterminate recipe is an editable infinite yoyo loop',
  indeterminateTracks.length === 2 && indeterminateTracks.every((track) => track.loop?.mode === 'infinite' && track.loop.yoyo));

const recipePie = model.defaultBlock('chart', 0);
recipePie.id = 'recipe-pie';
recipePie.chart = {
  ...recipePie.chart,
  kind: 'pie',
  points: [
    { id: 'slice-a', label: 'A', value: 2 },
    { id: 'slice-b', label: 'B', value: 3 },
  ],
};
const recipePieCard = { ...model.defaultCard('wide', 'recipe pie'), blocks: [recipePie] };
const sliceTracks = model.elementRecipeTracks(recipePieCard, recipePie, 'slice-enter');
add('slice recipe targets every stable point instead of only the first',
  sliceTracks.length === 6 && new Set(sliceTracks.map((track) => track.subpartId)).size === 2 &&
  sliceTracks.every((track) => track.target === 'subpart'), JSON.stringify(sliceTracks.map((track) => track.subpartId)));
const emptyRecipeRadio = { ...radio, radio: { ...radio.radio, options: [] } };
add('empty collection recipe is rejected without tracks',
  model.elementRecipeTracks(radioCard, emptyRecipeRadio, 'enter').length === 0);
const radioEnterTracks = model.elementRecipeTracks(radioCard, radio, 'enter');
const radioEnterSample = model.sampleCard(radioCard, radioEnterTracks, 0.3);
add('radio collection recipe keeps option geometry and editable transforms',
  radioEnterTracks.length === 6 && radioEnterTracks.every((track) => track.target === 'subpart') &&
  radio.radio.options.every((option) => {
    const state = radioEnterSample.subparts[radio.id]?.[option.id];
    return state?.rect && state.rect.width > 0 && state.rect.height > 0 && state.transform;
  }),
  JSON.stringify(radioEnterSample.subparts));

let failed = 0;
for (const check of checks) {
  if (!check.ok) failed += 1;
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail && !check.ok ? ` — ${check.detail}` : ''}`);
}
console.log(`\n${checks.length - failed}/${checks.length} Element Motion check(s) passed.`);
if (failed) process.exitCode = 1;
