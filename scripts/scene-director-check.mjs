#!/usr/bin/env node
/** Pure model checks for Scene Director, shared text ranges and data subparts. */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'scene-director-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(entry, [
  `export * from ${JSON.stringify(path.resolve('src/lib/sceneDirector.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/cardMotion.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/cardText.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/cardData.ts'))};`,
  `export * from ${JSON.stringify(path.resolve('src/lib/imageRegion.ts'))};`,
  `export { normalizeProject } from ${JSON.stringify(path.resolve('src/lib/timeline.ts'))};`,
  `export { createDemoProject } from ${JSON.stringify(path.resolve('src/data/demo.ts'))};`,
  `export { cardForScene } from ${JSON.stringify(path.resolve('src/lib/cardRenderer.ts'))};`,
].join('\n'));
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const model = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });
const near = (a, b, eps = 0.0001) => Math.abs(a - b) <= eps;
const measure = (value) => [...value].length * 10;

/* Stable data and subpart motion. */
const chart = model.normalizeChartData({ kind: 'bar', points: [{ label: 'A', value: 2 }, { label: 'B', value: 4 }] });
const table = model.normalizeTableData({ columns: ['A', 'B'], rows: [['1', '2'], ['3', '4']] });
add('chart and table subpart IDs are stable and human-readable', chart.points[0].id === 'chart-point-1' && table.rowIds[1] === 'table-row-2' && table.cellIds[1][0] === 'table-cell-2-1', JSON.stringify({ chart, table }));
const dataCard = model.defaultCard('wide', 'data');
dataCard.id = 'data-card';
dataCard.blocks = [
  model.normalizeBlock({ id: 'chart-block', kind: 'chart', chart }),
  model.normalizeBlock({ id: 'table-block', kind: 'table', table }),
];
const subpartTrack = model.normalizeTrack({
  id: 'point-track', target: 'subpart', targetId: 'chart-block', subpartId: 'chart-point-2', property: 'progress', start: 1, duration: 2, easing: 'linear',
  keys: [{ at: 0, value: 0 }, { at: 1, value: 1 }],
});
const subpartSample = model.sampleCard(dataCard, [subpartTrack], 2);
add('subpart tracks sample progress without changing legacy block targets', near(subpartSample.subparts['chart-block']['chart-point-2'].progress, 0.5) && subpartSample.blocks[0].opacity === 1, JSON.stringify(subpartSample.subparts));
const beforeSubpartSample = model.sampleCard(dataCard, [subpartTrack], 0);
add('subpart reveal tracks stay hidden before their start', beforeSubpartSample.subparts['chart-block']['chart-point-2'].progress === 0, JSON.stringify(beforeSubpartSample.subparts));

/* Shared text layout and stable offsets. */
const source = 'سلام دنیا\nدومین خط متن';
const layout = model.layoutCardText({ text: source, width: 90, height: 100, fontSize: 20, direction: 'rtl', measure });
const ranges = [{ id: 'range-1', blockId: 'text-block', start: 5, end: 10 }];
const fragments = model.rangeFragments(layout, source, ranges, measure);
add('RTL multiline layout preserves original range offsets', layout.lines.length >= 2 && fragments.every((fragment) => fragment.start >= 5 && fragment.end <= 10) && fragments.length > 0, JSON.stringify({ lines: layout.lines, fragments }));
const remapped = model.remapTextRanges(ranges, source, `مقدمه ${source}`);
add('text range remapping keeps an anchor/offset stable after an edit', remapped[0].start >= 5 && remapped[0].end <= `مقدمه ${source}`.length, JSON.stringify(remapped));

/* Cue scheduler: full sequential timing and independent absolute overlap. */
const cue = (id, timing, at) => ({ id, instanceId: 'i1', blockId: 'text-block', timing, ...(at == null ? {} : { at }), reveal: 0.5, hold: 1, out: 0.5, gap: 0.5, camera: 'target', focus: 'none' });
const scheduled = model.scheduleHighlightCues([cue('a', 'afterPrevious'), cue('b', 'afterPrevious'), cue('absolute', 'absolute', 1)]);
add('sequential cues chain by reveal+hold+out+gap', near(scheduled[0].start, 0) && near(scheduled[1].start, 2.5) && near(scheduled[1].end, 5), JSON.stringify(scheduled));
add('absolute cues overlap without moving the sequential cursor', near(scheduled[2].start, 1) && near(scheduled[1].start, 2.5), JSON.stringify(scheduled[2]));

/* Two-card resolver and revisit clock. */
const textBlock = model.normalizeBlock({ id: 'text-block', kind: 'text', text: source, rect: { x: 0.1, y: 0.1, width: 0.8, height: 0.5 } });
const cardA = model.defaultCard('wide', 'A');
cardA.id = 'card-a'; cardA.initial = 'open'; cardA.blocks = [textBlock];
const cardB = model.defaultCard('wide', 'B');
cardB.id = 'card-b'; cardB.initial = 'open'; cardB.blocks = [{ ...textBlock, id: 'text-b', text: 'دومین کارت' }];
const instanceA = { id: 'i1', cardId: 'card-a', rect: { x: 0.05, y: 0.05, width: 0.4, height: 0.4 }, textRanges: ranges };
const instanceB = { id: 'i2', cardId: 'card-b', rect: { x: 0.55, y: 0.05, width: 0.4, height: 0.4 } };
const beatA = { id: 'beat-a', instanceId: 'i1', start: 0, enter: 1, hold: 3, leave: 1, zoom: 2, cues: [cue('a', 'afterPrevious'), cue('b', 'afterPrevious')] };
const beatB = { id: 'beat-b', instanceId: 'i2', start: 5, enter: 1, hold: 2, leave: 1, zoom: 1.5, cues: [] };
const beatA2 = { id: 'beat-a2', instanceId: 'i1', start: 9, enter: 0.5, hold: 1, leave: 0.5, zoom: 1.8, cues: [] };
const scene = { id: 'scene-director', kind: 'newspaper', duration: 12, cardInstances: [instanceA, instanceB], cardBeats: [beatA, beatB, beatA2] };
const project = { cardBuilder: { version: 1, cards: [cardA, cardB], tracks: [] }, media: [] };
const resolve = (time) => model.resolveSceneFrame({ project, scene, time, frame: { width: 1600, height: 900 }, measure: (value) => measure(value) });
const firstVisit = resolve(2);
const secondVisit = resolve(10);
add('resolver returns camera, cards and highlights from one frame result', firstVisit.camera.zoom > 1 && firstVisit.cards.length === 2 && firstVisit.highlights.length > 0 && firstVisit.highlights.every((highlight) => Number.isFinite(highlight.rect.x)), JSON.stringify({ camera: firstVisit.camera, highlights: firstVisit.highlights }));
add('content clock resets for every visit instead of continuing the old beat', firstVisit.cards.find((card) => card.instance.id === 'i1').localTime === 1 && secondVisit.cards.find((card) => card.instance.id === 'i1').localTime === 0.5, JSON.stringify({ first: firstVisit.cards[0].localTime, second: secondVisit.cards[0].localTime }));
add('editor collection inserts use the same content clock as the sampler',
  model.cardInstanceContentTime(instanceA, [beatA], 2).localTime === 1 &&
  model.cardInstanceContentTime(instanceA, [beatA], 2).beat?.id === 'beat-a');
const lateBeatFrame = model.resolveSceneFrame({ project, scene: { ...scene, cardBeats: [{ ...beatA, start: 5 }] }, time: 2, frame: { width: 1600, height: 900 }, measure: (value) => measure(value) });
add('beat-owned content waits before the first zoom', lateBeatFrame.cards.find((card) => card.instance.id === 'i1').localTime === 0, JSON.stringify(lateBeatFrame.cards.find((card) => card.instance.id === 'i1').localTime));
const scrub = resolve(4);
add('scrubbing selects the later sequential highlight deterministically', scrub.highlights.some((highlight) => highlight.cue.id === 'b') && !scrub.highlights.some((highlight) => highlight.cue.id === 'a'), JSON.stringify(scrub.highlights.map((highlight) => highlight.cue.id)));

/* Projection keeps block origins single-applied in nested card frames. */
const projectedCard = firstVisit.cards.find((card) => card.instance.id === 'i1');
const projectedBlock = projectedCard?.blockBounds['text-block'];
add('nested card and block projections preserve neutral geometry', Boolean(
  projectedBlock &&
  near(projectedBlock.x, 195.2) &&
  near(projectedBlock.y, 115.56) &&
  near(projectedBlock.width, 409.6) &&
  near(projectedBlock.height, 136.8),
), JSON.stringify(projectedBlock));

/* Table cells use the same normalized layout in renderer and resolver. */
const geometryCard = model.defaultCard('wide', 'geometry');
geometryCard.id = 'geometry-card';
geometryCard.initial = 'open';
geometryCard.blocks = [model.normalizeBlock({ id: 'table-block', kind: 'table', table, rect: { x: 0.1, y: 0.1, width: 0.8, height: 0.6 } })];
const geometryScene = {
  id: 'geometry-scene', kind: 'newspaper', duration: 2,
  cardInstances: [{ id: 'geometry-instance', cardId: 'geometry-card', rect: { x: 0, y: 0, width: 1, height: 1 } }],
  cardBeats: [],
};
const geometryProject = { cardBuilder: { version: 1, cards: [geometryCard], tracks: [] }, media: [] };
const geometryFrame = model.resolveSceneFrame({ project: geometryProject, scene: geometryScene, time: 0, frame: { width: 1600, height: 900 } });
const geometryResolved = geometryFrame.cards[0];
const geometryCurrent = geometryResolved.sampled.current;
const geometryBlock = geometryResolved.sampled.blocks[0];
const geometryCell = model.tableCellRect(table, 1, 0);
const cardPixelWidth = geometryCurrent.frame.width * 1600;
const cardPixelHeight = geometryCurrent.frame.height * 900;
const blockPixelWidth = geometryBlock.rect.width * cardPixelWidth;
const blockPixelHeight = geometryBlock.rect.height * cardPixelHeight;
const expectedCell = {
  x: geometryCurrent.frame.x * 1600 + geometryBlock.rect.x * cardPixelWidth + geometryCell.x * blockPixelWidth,
  y: geometryCurrent.frame.y * 900 + geometryBlock.rect.y * cardPixelHeight + geometryCell.y * blockPixelHeight,
  width: geometryCell.width * blockPixelWidth,
  height: geometryCell.height * blockPixelHeight,
};
const actualCell = geometryResolved.subpartBounds['table-block/table-cell-2-1'];
add('table cell highlights use shared nested neutral geometry', Boolean(
  actualCell && near(actualCell.x, expectedCell.x) && near(actualCell.y, expectedCell.y) &&
  near(actualCell.width, expectedCell.width) && near(actualCell.height, expectedCell.height),
), JSON.stringify({ expectedCell, actualCell }));

const neutralTransform = model.normalizeTransform({ perspective: 0 });
const rotatedCellTransform = { ...neutralTransform, z: 90, scale: 2 };
const cellTransformTrack = model.normalizeTrack({
  id: 'cell-transform', target: 'subpart', targetId: 'table-block', subpartId: 'table-cell-2-1', property: 'transform', start: 0, duration: 1, easing: 'linear',
  keys: [{ at: 0, value: neutralTransform }, { at: 1, value: rotatedCellTransform }],
});
const transformedFrame = model.resolveSceneFrame({
  project: { ...geometryProject, cardBuilder: { ...geometryProject.cardBuilder, tracks: [cellTransformTrack] } },
  scene: geometryScene, time: 1, frame: { width: 1600, height: 900 },
});
const transformedCell = transformedFrame.cards[0].subpartBounds['table-block/table-cell-2-1'];
const centerOf = (rect) => rect ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : null;
const neutralCenter = centerOf(actualCell);
const transformedCenter = centerOf(transformedCell);
add('subpart rotation and scale keep their pivot aligned with highlights', Boolean(
  neutralCenter && transformedCenter && near(neutralCenter.x, transformedCenter.x, 0.01) && near(neutralCenter.y, transformedCenter.y, 0.01),
), JSON.stringify({ neutralCenter, transformedCenter }));

const rotatedCueScene = {
  ...geometryScene,
  cardInstances: [{
    ...geometryScene.cardInstances[0],
    transform: model.normalizeTransform({ z: 45, perspective: 0 }),
  }],
  cardCues: [{
    id: 'rotated-cue', instanceId: 'geometry-instance', blockId: 'table-block', timing: 'absolute', at: 0,
    reveal: 0, hold: 1, out: 0, gap: 0, camera: 'none', focus: 'dim', focusScope: 'block',
  }],
};
const rotatedFrame = model.resolveSceneFrame({ project: geometryProject, scene: rotatedCueScene, time: 0, frame: { width: 1600, height: 900 } });
const rotatedHighlight = rotatedFrame.highlights[0];
const rotatedQuad = rotatedHighlight?.quads?.[0];
add('rotated cues preserve exact highlight and focus quads', Boolean(
  rotatedQuad?.length === 4 && rotatedFrame.focus?.quad?.length === 4 &&
  rotatedQuad.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)) &&
  rotatedQuad.some((point) => !near(point.x, rotatedHighlight.rect.x) && !near(point.x, rotatedHighlight.rect.x + rotatedHighlight.rect.width)),
), JSON.stringify({ rect: rotatedHighlight?.rect, quad: rotatedQuad, focus: rotatedFrame.focus }));

/* Normalization keeps the new scene fields through save/load. */
const demo = model.createDemoProject();
const normalized = model.normalizeProject({ ...demo, scenes: [{ ...demo.scenes[0], ...scene }] }, demo);
add('project normalization preserves director instances, beats and cues', normalized.scenes.some((entry) => entry.cardInstances?.length === 2 && entry.cardBeats?.length === 3), JSON.stringify(normalized.scenes[0].cardInstances));
const frameInstance = model.normalizeCardInstances([{
  id: 'frame-instance', cardId: 'card-a',
  overrides: { cardFrames: { open: { x: 0.2, width: 0.5 }, closed: { y: 0.7 } } },
}])[0];
const frameEffective = model.effectiveCard(project, frameInstance).card;
add('card frame overrides merge into open/closed frame without losing dimensions',
  near(frameEffective.open.frame.x, 0.2) && near(frameEffective.open.frame.width, 0.5) &&
  near(frameEffective.open.frame.height, cardA.open.frame.height) && near(frameEffective.closed.frame.y, 0.7) &&
  cardA.open.frame.x !== 0.2,
  JSON.stringify({ open: frameEffective.open.frame, closed: frameEffective.closed.frame }));

/* Cover-crop aware source regions. */
const region = model.imageRegionRect({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }, { width: 2000, height: 1000 }, { width: 500, height: 500 });
add('manual image regions account for centered cover cropping', region.width > 0 && region.height > 0 && Number.isFinite(region.x), JSON.stringify(region));

/* Element overrides survive normalization and stay instance-local. */
const elementRadio = model.defaultBlock('radio', 0);
elementRadio.id = 'element-radio';
elementRadio.radio = { ...elementRadio.radio, selectedId: 'radio-option-1' };
const elementProgress = model.defaultBlock('progress', 1);
elementProgress.id = 'element-progress';
const elementPie = model.normalizeBlock({ id: 'element-pie', kind: 'chart', chart: { kind: 'pie', points: [{ id: 'slice-a', label: 'A', value: 2 }] } });
const elementCard = model.defaultCard('wide', 'elements');
elementCard.id = 'element-card';
elementCard.initial = 'open';
elementCard.blocks = [elementRadio, elementProgress, elementPie];
const elementProject = { cardBuilder: { version: 1, cards: [elementCard], tracks: [] }, media: [], theme: 'midnight', accent: '#4f8ef7' };
const rawElementInstance = {
  id: 'element-instance', cardId: 'element-card', rect: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
  overrides: { blocks: {
    'element-radio': { radio: { selectedId: 'radio-option-2' } },
    'element-progress': { progress: { value: 40 } },
    'element-pie': {
      chart: { showLegend: false },
      feather: 0.08,
      collectionTransitions: [{ id: 'slice-enter', action: 'enter', item: { id: 'slice-b', label: 'B', value: 3 }, index: 1, start: 0, duration: 0.4 }],
    },
  } },
};
const normalizedElementInstance = model.normalizeCardInstances([rawElementInstance])[0];
const effectiveElement = model.effectiveCard(elementProject, normalizedElementInstance).card;
add('scene element overrides survive normalization and resolve independently', effectiveElement.blocks[0].radio.selectedId === 'radio-option-2' && effectiveElement.blocks[1].progress.value === 40 && effectiveElement.blocks[2].chart.showLegend === false && effectiveElement.blocks[2].chart.points[0].id === 'slice-a' && effectiveElement.blocks[2].feather === 0.08 && effectiveElement.blocks[2].collectionTransitions?.[0]?.id === 'slice-enter', JSON.stringify(effectiveElement.blocks));
add('scene element overrides do not mutate reusable card', elementRadio.radio.selectedId === 'radio-option-1' && elementProgress.progress.value === 65 && elementPie.chart.showLegend === undefined && elementPie.feather === 0 && !elementPie.collectionTransitions, JSON.stringify(elementCard.blocks));
const legacyElementProject = { ...elementProject, scenes: [{ id: 'legacy-elements', kind: 'newspaper', cardBuilderId: 'element-card' }] };
const legacyElementBuilder = model.cardForScene(legacyElementProject, 'legacy-elements');
add('legacy single-card path uses package defaults without mutating reusable data',
  legacyElementBuilder?.card.blocks[2].chart.showLegend === true &&
  legacyElementBuilder.card.blocks[1].progress.value === 65 &&
  elementPie.chart.showLegend === undefined,
  JSON.stringify(legacyElementBuilder?.card.blocks[2].chart));

const elementDonut = model.normalizeBlock({ id: 'element-donut', kind: 'chart', chart: { kind: 'donut', points: [{ id: 'donut-a', label: 'A', value: 2 }], holeRatio: 0.55 } });
const donutCard = model.defaultCard('wide', 'donut overrides');
donutCard.id = 'donut-card';
donutCard.blocks = [elementDonut];
const donutProject = { cardBuilder: { version: 1, cards: [donutCard], tracks: [] }, media: [], theme: 'midnight', accent: '#4f8ef7' };
const donutInstance = model.normalizeCardInstances([{ id: 'donut-instance', cardId: 'donut-card', overrides: { blocks: { 'element-donut': { chart: { holeRatio: 0.72, showLegend: false } } } } }])[0];
const effectiveDonut = model.effectiveCard(donutProject, donutInstance).card.blocks[0];
add('donut scene patch keeps donut kind and holeRatio during normalization',
  effectiveDonut.chart.kind === 'donut' && near(effectiveDonut.chart.holeRatio, 0.72) && effectiveDonut.chart.showLegend === false && elementDonut.chart.holeRatio === 0.55,
  JSON.stringify(effectiveDonut.chart));

const baseTransition = { id: 'base-exit', action: 'exit', item: { id: 'slice-old', label: 'Old', value: 1 }, index: 0, start: 0, duration: 0.4 };
const cardWithBaseTransition = { ...elementCard, blocks: [{ ...elementPie, collectionTransitions: [baseTransition] }] };
const transitionProject = { cardBuilder: { version: 1, cards: [cardWithBaseTransition], tracks: [] }, media: [] };
const transitionInstance = model.normalizeCardInstances([{ id: 'transition-instance', cardId: 'element-card', overrides: { blocks: { 'element-pie': { collectionTransitions: [{ id: 'scene-enter', action: 'enter', item: { id: 'slice-b', label: 'B', value: 3 }, index: 1, start: 1, duration: 0.4 }] } } } }])[0];
const effectiveTransitions = model.effectiveCard(transitionProject, transitionInstance).card.blocks[0].collectionTransitions;
add('scene collection history augments reusable history without mutating it',
  effectiveTransitions?.some((entry) => entry.id === 'base-exit') && effectiveTransitions?.some((entry) => entry.id === 'scene-enter') && elementPie.collectionTransitions === undefined,
  JSON.stringify(effectiveTransitions));

/* Instance-local loop tracks use the same sampler without mutating the reusable card. */
const loopCard = model.defaultCard('wide', 'loop instance');
loopCard.id = 'loop-card';
loopCard.initial = 'open';
loopCard.blocks = [model.normalizeBlock({ id: 'loop-shape', kind: 'shape', shape: { kind: 'ellipse' } })];
const loopProject = { cardBuilder: { version: 1, cards: [loopCard], tracks: [] }, media: [] };
const localLoopTrack = {
  id: 'instance-loop', target: 'block', targetId: 'loop-shape', property: 'scale', start: 0, duration: 1, easing: 'linear',
  loop: { mode: 'infinite', count: 1, yoyo: true },
  keys: [{ id: 'instance-loop-a', at: 0, value: 1 }, { id: 'instance-loop-b', at: 1, value: 2 }],
};
const loopInstance = model.normalizeCardInstances([{ id: 'loop-instance', cardId: 'loop-card', rect: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, motion: { tracks: [localLoopTrack] } }])[0];
const effectiveLoop = model.effectiveCard(loopProject, loopInstance);
const loopSample = model.sampleCard(effectiveLoop.card, effectiveLoop.tracks, 1.5);
add('instance loop survives normalization and samples yoyo without changing reusable tracks', loopInstance.motion.tracks[0].loop?.mode === 'infinite' && effectiveLoop.tracks[0].loop?.yoyo === true && near(loopSample.blocks[0].transform.scale, 1.5) && loopCard.blocks[0].transform.scale === 1 && loopProject.cardBuilder.tracks.length === 0, JSON.stringify({ track: effectiveLoop.tracks[0], scale: loopSample.blocks[0].transform.scale }));
const otherLoopInstance = model.normalizeCardInstances([{ id: 'other-loop-instance', cardId: 'loop-card', rect: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 } }])[0];
const otherEffective = model.effectiveCard(loopProject, otherLoopInstance);
add('loop on one scene instance does not leak into another instance', otherEffective.tracks.length === 0 && model.sampleCard(otherEffective.card, otherEffective.tracks, 1.5).blocks[0].transform.scale === 1);

let failed = 0;
for (const check of checks) {
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.ok || !check.detail ? '' : `\n  ${check.detail}`}`);
  if (!check.ok) failed += 1;
}
if (failed) {
  console.error(`\n${failed} Scene Director check(s) failed.`);
  process.exit(1);
}
console.log(`\n${checks.length} Scene Director checks passed.`);
