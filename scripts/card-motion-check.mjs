#!/usr/bin/env node
/** آزمونِ pure-moduleِ Card Builder؛ بدون مرورگر و بدون رندرر. */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'card-motion-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(
  entry,
  [
    `export * from ${JSON.stringify(path.resolve('src/lib/cardMotion.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/cardRecipes.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/loopRecipes.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/cardDirect.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/hitPick.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/spatial.ts'))};`,
    `export { normalizeProject, serializeProject } from ${JSON.stringify(path.resolve('src/lib/timeline.ts'))};`,
    `export { createDemoProject } from ${JSON.stringify(path.resolve('src/data/demo.ts'))};`,
    `export { effectiveCard } from ${JSON.stringify(path.resolve('src/lib/sceneDirector.ts'))};`,
  ].join('\n'),
);
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const model = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const near = (a, b, eps = 0.0001) => Math.abs(a - b) <= eps;

/* ۱. migration و media reference */
const legacy = model.normalizeCardBuilder({
  cards: [
    {
      id: 'old-card',
      name: 'کارت قدیمی',
      closed: { rect: { x: 0, y: 0.4, width: 0.8, height: 0.2 }, rotation: { rotateX: 12, pivot: { x: 0.2, y: 0.3 } } },
      open: { rect: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 } },
      blocks: [
        { id: 'old-block', type: 'text', x: 0.1, y: 0.2, w: 0.8, h: 0.3, text: 'سلام', media: { id: 'media-1', src: 'data:image/png;base64,secret' } },
      ],
    },
  ],
  motions: [
    {
      id: 'old-track', target: 'block', blockId: 'old-block', property: 'transform', start: 1, duration: 2,
      from: { rotateY: -30 }, to: { rotateY: 30 },
    },
  ],
});
add(
  'migration نسخهٔ بدون version را به v1 و rotation قدیمی تبدیل می‌کند',
  legacy.version === 1 && legacy.cards[0].closed.transform.x === 12 && legacy.cards[0].closed.transform.mode === 'euler' && legacy.tracks[0].keys.length === 2,
  JSON.stringify({ version: legacy.version, transform: legacy.cards[0].closed.transform, keys: legacy.tracks[0].keys.length }),
);
add(
  'تصویر فقط mediaId می‌ماند و src/data URL در بلوک ذخیره نمی‌شود',
  legacy.cards[0].blocks[0].mediaId === 'media-1' && !JSON.stringify(legacy.cards[0].blocks[0]).includes('src') && !JSON.stringify(legacy.cards[0].blocks[0]).includes('secret'),
);
const legacyDimensions = model.normalizeCardBuilder({
  cards: [{ closed: { width: 0.5, height: 0.2 }, open: { width: 0.8, height: 0.8 }, blocks: [{ media: 'media-old' }] }],
});
add(
  'migration ابعاد مستقیم state و mediaِ رشته‌ای را حفظ می‌کند',
  legacyDimensions.cards[0].closed.frame.width === 0.5 && legacyDimensions.cards[0].open.frame.height === 0.8 && legacyDimensions.cards[0].blocks[0].mediaId === 'media-old',
);

/* ۲. sampleMotion و easing */
const rectTrack = model.normalizeTrack({
  id: 'rect-track', target: 'card', targetId: 'old-card', property: 'rect', start: 1, duration: 2, easing: 'linear',
  keys: [
    { id: 'a', at: 0, value: { x: 0, y: 0, width: 0.2, height: 0.2 } },
    { id: 'b', at: 1, value: { x: 1, y: 1, width: 0.8, height: 0.8 } },
  ],
});
const before = model.sampleMotion(rectTrack, 0.5);
const middle = model.sampleMotion(rectTrack, 2);
const after = model.sampleMotion(rectTrack, 4);
add(
  'sampleMotion قبل/میانه/بعد از بازه را درست برمی‌گرداند',
  before.width === 0.2 && near(middle.x, 0.5) && near(middle.width, 0.5) && after.x === 1,
  JSON.stringify({ before, middle, after }),
);
const interpolationColorTrack = model.normalizeTrack({ property: 'color', easing: 'linear', keys: [{ at: 0, value: '#000000' }, { at: 1, value: '#ffffff' }] });
add('interpolate رنگ hex در میانه خاکستری می‌شود', model.sampleMotion(interpolationColorTrack, 0.5) === '#808080', String(model.sampleMotion(interpolationColorTrack, 0.5)));
const opacityTrack = model.normalizeTrack({ property: 'opacity', easing: 'linear', keys: [{ at: 0, value: 0 }, { at: 1, value: 1 }] });
add('interpolate opacity در میانه ۰٫۵ است', model.sampleMotion(opacityTrack, 0.5) === 0.5);

/* ۲ب. loop و feather؛ رفتار ترک‌های قدیمی باید ثابت بماند */
const loopBase = {
  id: 'loop-track', target: 'block', targetId: 'loop-block', property: 'scale', start: 1, duration: 2, easing: 'linear',
  keys: [{ id: 'loop-a', at: 0, value: 1 }, { id: 'loop-b', at: 1, value: 2 }],
};
const onceLoopTrack = model.normalizeTrack(loopBase);
add('ترک بدون loop همان رفتار یک‌بار و hold انتهایی را دارد', onceLoopTrack.loop === undefined && model.sampleMotion(onceLoopTrack, 2) === 1.5 && model.sampleMotion(onceLoopTrack, 99) === 2);
const forwardLoop = model.normalizeTrack({ ...loopBase, loop: { mode: 'finite', count: 2, yoyo: false } });
add('loop finite دو پاس forward را تکرار می‌کند و در انتها روی مقدار آخر می‌ایستد', near(model.sampleMotion(forwardLoop, 2), 1.5) && model.sampleMotion(forwardLoop, 3) === 1 && model.sampleMotion(forwardLoop, 4) === 1.5 && model.sampleMotion(forwardLoop, 5) === 2 && model.sampleMotion(forwardLoop, 99) === 2);
const yoyoLoop = model.normalizeTrack({ ...loopBase, loop: { mode: 'infinite', count: 1, yoyo: true } });
add('loop infinite yoyo رشد و جمع‌شدن پیوسته می‌سازد', model.sampleMotion(yoyoLoop, 1) === 1 && model.sampleMotion(yoyoLoop, 2) === 1.5 && model.sampleMotion(yoyoLoop, 3) === 2 && model.sampleMotion(yoyoLoop, 4) === 1.5 && model.sampleMotion(yoyoLoop, 5) === 1 && model.sampleMotion(yoyoLoop, 6) === 1.5);
const finiteYoyo = model.normalizeTrack({ ...loopBase, loop: { mode: 'finite', count: 2, yoyo: true } });
add('finite yoyo پس از پاس برگشتی روی مقدار آغاز می‌ایستد', model.sampleMotion(finiteYoyo, 4) === 1.5 && model.sampleMotion(finiteYoyo, 5) === 1 && model.sampleMotion(finiteYoyo, 99) === 1);
add('موقعیت keyframe در پاس دوم yoyo به همان چرخه نگاشته می‌شود', model.motionKeyPosition(yoyoLoop, 4) === 0.5 && model.motionKeyPosition(yoyoLoop, 5) === 0 && model.upsertTrackKey(yoyoLoop, 4, 1.25).track.keys.some((key) => key.at === 0.5 && key.value === 1.25));
add('timeline footprint تمام پاسهای finite را حساب می‌کند', model.motionTrackEnd(forwardLoop) === 5 && model.motionTrackDuration(yoyoLoop) === 2 && model.motionPassCount(forwardLoop) === 2 && model.motionPassCount(yoyoLoop) === 1);
const resizedLoopEnd = model.resizeMotionTrack(forwardLoop, 'end', 1, 10);
const resizedLoopStart = model.resizeMotionTrack(forwardLoop, 'start', 1, 10);
add('finite loop resize preserves count and the opposite timeline edge',
  near(resizedLoopEnd.duration, 2.5) && model.motionTrackEnd(resizedLoopEnd) === 6 &&
  near(resizedLoopStart.duration, 1.5) && resizedLoopStart.start === 2 && model.motionTrackEnd(resizedLoopStart) === 5 &&
  forwardLoop.duration === 2 && forwardLoop.start === 1);
add('finite loop key positions include the final yoyo endpoint',
  model.motionKeyPosition(finiteYoyo, 5) === 0 && model.motionKeyPosition(finiteYoyo, 99) === 0 &&
  model.motionKeyPosition(forwardLoop, 5) === 1);
add('yoyo key markers use absolute time in forward and reverse passes',
  model.motionKeyTime(finiteYoyo, 0.5, 0) === 2 &&
  model.motionKeyTime(finiteYoyo, 0.5, 1) === 4 &&
  model.motionKeyTime(finiteYoyo, 0, 1) === 5 &&
  model.motionKeyPositionInPass(finiteYoyo, 4, 1) === 0.5 &&
  model.motionKeyPositionInPass(finiteYoyo, 4.5, 1) === 0.25);
add('absolute key time and pass position round-trip without losing yoyo direction',
  [0, 0.25, 0.5, 0.75, 1].every((at) =>
    [0, 1, 2].every((pass) =>
      near(model.motionKeyPositionInPass(finiteYoyo, model.motionKeyTime(finiteYoyo, at, pass), pass), at))));
const normalizedLoop = model.normalizeTrack({ ...loopBase, loop: { mode: 'infinite', count: -4, yoyo: true } });
add('normalization loop را serializable و count را سالم می‌کند', normalizedLoop.loop?.mode === 'infinite' && normalizedLoop.loop.count === 1 && Number.isFinite(normalizedLoop.loop.count) && normalizedLoop.loop.yoyo === true);
const normalizedFeatherBlock = model.normalizeBlock({ kind: 'shape', feather: 2 });
const normalizedFeatherCard = model.normalizeVisualState({ feather: 0.05 });
const featherTrack = model.normalizeTrack({ property: 'feather', easing: 'linear', keys: [{ at: 0, value: 0 }, { at: 1, value: 0.2 }] });
add('feather normalized و قابل interpolation است، نه یک تنظیم مبهم', normalizedFeatherBlock.feather === 0.25 && normalizedFeatherCard.feather === 0.05 && near(model.sampleMotion(featherTrack, 0.5), 0.1));

const loopRecipeCard = model.defaultCard('wide', 'loop recipes');
const pulseBlock = loopRecipeCard.blocks.find((block) => block.kind === 'shape') ?? model.defaultBlock('shape');
const pulseTracks = model.tracksForLoopRecipe('pulse', loopRecipeCard, pulseBlock);
add('recipe Pulse یک scale loop رفت‌وبرگشت editable می‌سازد', pulseTracks.length === 1 && pulseTracks[0].property === 'scale' && pulseTracks[0].loop?.mode === 'infinite' && pulseTracks[0].loop.yoyo === true && pulseTracks[0].keys.length === 2);
const pinCard = model.addBlock(loopRecipeCard, 'icon');
const pinBlock = pinCard.blocks[pinCard.blocks.length - 1];
pinBlock.icon = 'pin';
const pinTracks = model.tracksForLoopRecipe('pin-bounce', pinCard, pinBlock);
add('recipe Pin bounce یک position loop editable می‌سازد', pinTracks.length === 1 && pinTracks[0].property === 'position' && pinTracks[0].loop?.yoyo === true && pinTracks[0].keys[1].value.y < pinTracks[0].keys[0].value.y);

/* ۳. مورف شکل */
const shapeTrack = model.normalizeTrack({
  property: 'shape', easing: 'linear',
  keys: [{ at: 0, value: { kind: 'rect' } }, { at: 1, value: { kind: 'ellipse' } }],
});
const morph = model.sampleMotion(shapeTrack, 0.5);
add('مورف شکل‌های ناسازگار crossfade قابل‌رندر می‌سازد', morph.kind === 'crossfade' && morph.amount === 0.5 && morph.from.kind === 'rect' && morph.to.kind === 'ellipse', JSON.stringify(morph));
const polygonTrack = model.normalizeTrack({
  property: 'shape', easing: 'linear',
  keys: [
    { at: 0, value: { kind: 'polygon', points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: 1 }] } },
    { at: 1, value: { kind: 'polygon', points: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }] } },
  ],
});
const polygon = model.sampleMotion(polygonTrack, 0.5);
add('مورف polygon با نقاط متناظر interpolate می‌شود', polygon.kind === 'polygon' && near(polygon.points[0].x, 0.5) && near(polygon.points[2].y, 1), JSON.stringify(polygon));

const freshShapeBlock = model.defaultBlock('shape', 0);
add('بلوک شکل تازه مستطیل است نه اینکه همیشه دایره ساخته شود', freshShapeBlock.shape.kind === 'rect');
const normalizedCorners = model.normalizeShape({ kind: 'rect', cornerRadii: [0.1, -0.2, 0.3, -0.4] });
add(
  'گردی و چمفر چهار گوشه مستقل در مدل شکل ذخیره می‌شوند',
  JSON.stringify(normalizedCorners.cornerRadii) === JSON.stringify([0.1, -0.2, 0.3, -0.4]),
  JSON.stringify(normalizedCorners),
);
const cornerShapeTrack = model.normalizeTrack({
  property: 'shape', easing: 'linear',
  keys: [
    { at: 0, value: { kind: 'rect', cornerRadii: [0, 0, 0, 0] } },
    { at: 1, value: { kind: 'rect', cornerRadii: [0.2, -0.2, 0.2, -0.2] } },
  ],
});
const cornerShapeMiddle = model.sampleMotion(cornerShapeTrack, 0.5);
add(
  'انیمیشن shape مقادیر گردی و چمفر هر گوشه را interpolate می‌کند',
  cornerShapeMiddle.kind === 'rect' && JSON.stringify(cornerShapeMiddle.cornerRadii) === JSON.stringify([0.1, -0.1, 0.1, -0.1]),
  JSON.stringify(cornerShapeMiddle),
);

/* ۴. حالت بسته به باز روی کارت و بلوک */
const card = model.defaultCard('wide', 'آزمون');
card.id = 'card-test';
card.blocks.forEach((block, index) => { block.id = `block-${index}`; });
const openTrack = model.normalizeTrack({
  id: 'open-track', target: 'card', targetId: card.id, property: 'rect', start: 0, duration: 2, easing: 'linear',
  keys: [{ at: 0, value: card.closed.frame }, { at: 1, value: card.open.frame }],
});
const blockTrack = model.normalizeTrack({
  id: 'block-track', target: 'block', targetId: card.blocks[0].id, property: 'opacity', start: 1, duration: 1, easing: 'linear',
  keys: [{ at: 0, value: 0 }, { at: 1, value: 1 }],
});
const closedSample = model.sampleCard(card, [openTrack, blockTrack], 0);
const midSample = model.sampleCard(card, [openTrack, blockTrack], 1);
const openSample = model.sampleCard(card, [openTrack, blockTrack], 2);
add(
  'sampleCard حالت بسته را قبل از ترک و بازشدن را در پایان اجرا می‌کند',
  near(closedSample.current.frame.height, card.closed.frame.height) && near(midSample.current.frame.height, (card.closed.frame.height + card.open.frame.height) / 2) && near(openSample.current.frame.height, card.open.frame.height),
  JSON.stringify({ closed: closedSample.current.frame, mid: midSample.current.frame, open: openSample.current.frame }),
);
add('ترک بلوک قبل از start حالت پایه را عوض نمی‌کند و در میانه interpolate می‌کند', closedSample.blocks[0].opacity === 1 && near(model.sampleCard(card, [blockTrack], 1.5).blocks[0].opacity, 0.5), String(model.sampleCard(card, [blockTrack], 1.5).blocks[0].opacity));
const editorOpenSample = model.sampleCard(card, [], 0, { baseState: 'open' });
const editorClosedSample = model.sampleCard({ ...card, initial: 'open' }, [], 0, { baseState: 'closed' });
add(
  'editor baseState بدون تغییر initial، همان حالت را برای preview و inspector برمی‌گرداند',
  near(editorOpenSample.current.contentOpacity, card.open.contentOpacity) &&
    near(editorClosedSample.current.contentOpacity, card.closed.contentOpacity) &&
    near(model.sampleCard({ ...card, initial: 'open' }, [], 0).current.contentOpacity, card.open.contentOpacity),
  JSON.stringify({ open: editorOpenSample.current.contentOpacity, closed: editorClosedSample.current.contentOpacity }),
);

/* ۵. شناسه‌های پایدار و عملیات بلوک */
const duplicated = model.duplicateBlock(card, card.blocks[0].id);
add('duplicate بلوک شناسهٔ جدید می‌سازد ولی شناسهٔ اصلی را عوض نمی‌کند', duplicated.blocks[1].id !== card.blocks[0].id && card.blocks[0].id === 'block-0' && duplicated.blocks[0].id === 'block-0');
const moved = model.moveBlock(duplicated, duplicated.blocks[0].id, 1);
add('reorder با شناسه انجام می‌شود نه با indexِ قدیمی', moved.blocks[1].id === 'block-0' && moved.blocks[0].id === duplicated.blocks[1].id);
const deleted = model.deleteBlock(card, card.blocks[0].id);
add('delete فقط بلوک هدف را حذف می‌کند', deleted.blocks.length === card.blocks.length - 1 && !deleted.blocks.some((block) => block.id === 'block-0'));

const placementPixelRatio = (card, rect, aspect) => {
  const frame = model.aspectSize(aspect);
  return (rect.width * card.open.frame.width * frame.width)
    / (rect.height * card.open.frame.height * frame.height);
};
const placementInsideCard = (rect) => rect.x >= 0 && rect.y >= 0
  && rect.x + rect.width <= 1 && rect.y + rect.height <= 1;
const placementCard = model.defaultCard('wide', 'placement');
const placementSourceShape = placementCard.blocks.find((block) => block.kind === 'shape');
const placementShape = model.addBlock(placementCard, 'shape').blocks.at(-1);
add('بلوک تازه نسبت authored خود را حفظ می‌کند و داخل کارت می‌ماند', near(
  placementPixelRatio(placementCard, placementShape.rect, 'wide'),
  placementPixelRatio(placementCard, placementSourceShape.rect, 'wide'),
) && placementInsideCard(placementShape.rect));
const verticalCard = model.defaultCard('vertical');
const verticalSourceIcon = model.defaultBlock('icon');
const verticalPlacement = model.addBlock(verticalCard, 'icon').blocks.at(-1);
add('آیکون در کارت عمودی هم نسبت پیکسلی authored را حفظ می‌کند', near(
  placementPixelRatio(verticalCard, verticalPlacement.rect, 'vertical'),
  placementPixelRatio(verticalCard, verticalSourceIcon.rect, 'vertical'),
) && placementInsideCard(verticalPlacement.rect));
const preserveSizeCard = model.defaultCard('wide', 'preserve-size');
const preserveSizeAuthored = model.defaultBlock('progress');
const preserveSizeAdded = model.addBlock(
  preserveSizeCard,
  'progress',
  undefined,
  model.aspectSize('wide'),
  { preserveSize: true },
).blocks.at(-1);
add('ورود عادی بلوک ابعاد authored را کوچک نمی‌کند', near(
  preserveSizeAdded.rect.width,
  preserveSizeAuthored.rect.width,
) && near(preserveSizeAdded.rect.height, preserveSizeAuthored.rect.height) && preserveSizeAdded.opacity === 1);
add('حالت طراحی کارت پیش‌فرض آیتم‌های محو ندارد و حالت پخش دست‌نخورده می‌ماند', preserveSizeCard.blocks.every((block) => block.opacity === 1) && preserveSizeCard.initial === 'closed');
const placementOverlap = (a, b) => {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height;
};
let repeatedRadioCard = model.defaultCard('wide', 'repeated-radio');
for (let index = 0; index < 2; index += 1) {
  repeatedRadioCard = model.addBlock(
    repeatedRadioCard,
    'radio',
    undefined,
    model.aspectSize('wide'),
    { preserveSize: true },
  );
}
const repeatedRadios = repeatedRadioCard.blocks.filter((block) => block.kind === 'radio');
const radioAuthored = model.defaultBlock('radio');
add('دو رادیو پیش‌فرض با ابعاد حفظ‌شده و بدون هم‌پوشانی درج می‌شوند', repeatedRadios.length === 2 && repeatedRadios.every((block) => near(block.rect.width, radioAuthored.rect.width) && near(block.rect.height, radioAuthored.rect.height)) && placementOverlap(repeatedRadios[0].rect, repeatedRadios[1].rect) === 0);
const crowdedPreserveResults = ['wide', 'vertical', 'square'].map((aspect) => {
  let chartCard = model.defaultCard(aspect, `repeated-chart-${aspect}`);
  let radioCard = model.defaultCard(aspect, `third-radio-${aspect}`);
  const chartStart = chartCard.blocks.length;
  const radioStart = radioCard.blocks.length;
  for (let index = 0; index < 3; index += 1) {
    chartCard = model.addBlock(chartCard, 'chart', undefined, model.aspectSize(aspect), { preserveSize: true });
    radioCard = model.addBlock(radioCard, 'radio', undefined, model.aspectSize(aspect), { preserveSize: true });
  }
  const charts = chartCard.blocks.filter((block) => block.kind === 'chart');
  const radios = radioCard.blocks.filter((block) => block.kind === 'radio');
  const noNewOverlap = (card, start) => card.blocks.slice(start).every((block, index) =>
    card.blocks.slice(0, start + index).every((other) => placementOverlap(block.rect, other.rect) === 0));
  return {
    aspect,
    charts: charts.length === 3 && noNewOverlap(chartCard, chartStart),
    radios: radios.length === 3 && noNewOverlap(radioCard, radioStart),
  };
});
add('درج پی‌درپی نمودار با preserveSize از هم‌پوشانی جلوگیری می‌کند', crowdedPreserveResults.every((result) => result.charts), JSON.stringify(crowdedPreserveResults));
add('درج سومین رادیو با preserveSize از هم‌پوشانی جلوگیری می‌کند', crowdedPreserveResults.every((result) => result.radios), JSON.stringify(crowdedPreserveResults));
const placementKinds = ['text', 'shape', 'chart', 'radio', 'toggle', 'progress', 'table', 'image', 'icon', 'title'];
for (const aspect of ['wide', 'vertical', 'square']) {
  let crowdedCard = model.defaultCard(aspect, `crowded ${aspect}`);
  const originalCount = crowdedCard.blocks.length;
  for (const kind of placementKinds) crowdedCard = model.addBlock(crowdedCard, kind);
  const overlaps = [];
  for (let index = originalCount; index < crowdedCard.blocks.length; index += 1) {
    for (let previous = 0; previous < index; previous += 1) {
      if (placementOverlap(crowdedCard.blocks[index].rect, crowdedCard.blocks[previous].rect) > 0.00000001) {
        overlaps.push([index, previous]);
      }
    }
  }
  add(`درج پی‌درپی بلوک‌های بزرگ در کارت ${aspect} هم‌پوشانی تازه نمی‌سازد`, overlaps.length === 0, JSON.stringify(overlaps));
}

/* ۶. template و retarget ترک */
const template = model.saveTemplate(card, [openTrack, blockTrack], 'قالب آزمون');
const instance = model.instantiateTemplate(template, 'vertical');
add('apply template کارت و targetId ترک را جدید می‌کند', instance.card.id !== card.id && instance.tracks.every((track) => track.target !== 'card' || track.targetId === instance.card.id) && instance.card.open.frame.aspect === 'vertical');
add('template شامل recipeهای editable است', instance.tracks.length === 2 && instance.tracks.every((track) => track.keys.length >= 2));
const secondInstance = model.instantiateTemplate(template, 'square');
add(
  'apply template شناسهٔ بلوک و targetId را هم مستقل می‌کند',
  secondInstance.card.blocks.every((block) => !card.blocks.some((original) => original.id === block.id)) &&
    secondInstance.tracks.every((track) => track.target !== 'block' || secondInstance.card.blocks.some((block) => block.id === track.targetId)),
);
const customTemplate = model.saveTemplate(card, [], 'قالب دلخواه', { width: 1080, height: 1350 });
const customInstance = model.instantiateTemplate(customTemplate, 'custom');
add(
  'قالب custom ابعاد قاب را با خود حمل می‌کند',
  customInstance.customAspect?.width === 1080 && customInstance.customAspect?.height === 1350 && customInstance.card.open.frame.aspect === 'custom',
);
const customWithoutDimensions = model.normalizeCardBuilder({
  cards: [{ id: 'custom-card', open: { frame: { aspect: 'custom' } }, closed: { frame: { aspect: 'custom' } } }],
});
const customSavedWithoutDimensions = model.saveTemplate(
  customWithoutDimensions.cards[0],
  [],
  'قالب بدون ابعاد صریح',
  customWithoutDimensions.customAspect,
);
const customImported = model.normalizeCardTemplate(customSavedWithoutDimensions);
const customImportInstance = model.instantiateTemplate(customImported, 'custom');
add(
  'custom حتی بدون ابعاد صریح هم ابعاد معتبر می‌سازد و در قالب/import حفظ می‌کند',
  customWithoutDimensions.customAspect?.width === 1200 &&
    customWithoutDimensions.customAspect?.height === 900 &&
    customImported.customAspect?.width === 1200 &&
    customImportInstance.customAspect?.height === 900 &&
    customImportInstance.card.open.frame.aspect === 'custom',
);

/* ۷. recipe از FX kit */
const kit = { id: 'test-kit', name: 'تست', note: '', tags: ['enter'], layers: [{ kind: 'rotate', mode: 'in', start: 0.2, duration: 0.8, amount: 0.5, dir: 'up' }, { kind: 'fade', mode: 'in', start: 0, duration: 0.5, amount: 0.8 }] };
const recipe = model.tracksFromFxKit(kit, card);
add('کیت FX به ترک‌های editable با start/duration تبدیل می‌شود', recipe.length === 2 && recipe.some((track) => track.property === 'transform' && track.start === 0.2 && track.duration === 0.8) && recipe.every((track) => track.keys.length === 2));
const flipRecipe = model.tracksForCardRecipe('card-flip', card);
const morphRecipe = model.tracksForCardRecipe('color-morph', card);
add(
  'recipeهای آماده ترک‌های editable می‌سازند',
  model.CARD_RECIPES.length === 4 && flipRecipe.some((track) => track.property === 'transform') && morphRecipe.some((track) => track.property === 'shape') && morphRecipe.some((track) => track.property === 'color') && [...flipRecipe, ...morphRecipe].every((track) => track.keys.length === 2),
);

/* ۸. هندسهٔ سه‌بعدی و pivot */
const rotated = model.rotateAroundAxis({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 90);
add('چرخش ۹۰ درجه حول Y جهتِ درست را می‌دهد', near(rotated.x, 0) && near(rotated.y, 0) && near(rotated.z, -1), JSON.stringify(rotated));
const pivot = { x: 20, y: 30, z: 4 };
const pivotRotated = model.rotateAroundAxis(pivot, pivot, { x: 1, y: 2, z: 3 }, 47);
add('نقطهٔ چرخش خودش ثابت می‌ماند', near(pivotRotated.x, pivot.x) && near(pivotRotated.y, pivot.y) && near(pivotRotated.z, pivot.z), JSON.stringify(pivotRotated));
const transform = model.normalizeTransform({ mode: 'axis', axis: 'y', angle: 35, pivot: { x: 0.5, y: 0.5, z: 0 }, perspective: 1.2 });
const projected = model.projectCardRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.6 }, transform, { width: 1600, height: 900 });
add('projectCardRect چهار گوشهٔ projected برمی‌گرداند', projected.length === 4 && projected.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.scale)), JSON.stringify(projected));
const flat = model.projectCardRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.6 }, model.normalizeTransform({}), { width: 1600, height: 900 });
add('ترانسفورم خنثی هندسهٔ تخت را حفظ می‌کند', near(flat[0].x, 160) && near(flat[0].y, 90) && near(flat[2].x, 1440) && near(flat[2].y, 630), JSON.stringify(flat));

/* ۹. نرمال‌سازی امن و idempotence */
const unsafe = model.normalizeCardBuilder({ cards: [{ id: 'unsafe', blocks: [{ id: 'same' }, { id: 'same' }] }], tracks: [{ property: 'opacity', keys: [] }] });
add('normalizer IDs تکراری و keys خالی را امن می‌کند', unsafe.cards[0].blocks[0].id !== unsafe.cards[0].blocks[1].id && unsafe.tracks[0].keys.length === 2 && unsafe.cards[0].blocks.every((block) => block.opacity >= 0 && block.opacity <= 1));
const reusableIdCollisions = model.normalizeCardBuilder({
  cards: [], tracks: [],
  reusableItems: ['dup', 'dup', 'dup-3', 'dup'].map((id) => ({
    id, name: id, savedAt: 0, definition: { id, kind: 'text', text: id },
  })),
});
add('شناسهٔ reusable در برخورد suffixهای از پیش موجود هم یکتا و terminate می‌شود', new Set(reusableIdCollisions.reusableItems?.map((item) => item.id)).size === 4);
const roundTrip = model.normalizeCardBuilder(legacy);
add('normalize بعد از migration پایدار است', JSON.stringify(roundTrip) === JSON.stringify(legacy));
const multiCard = model.normalizeCardBuilder({
  cards: [
    { id: 'first', blocks: [{ id: 'shared' }] },
    { id: 'second', blocks: [{ id: 'shared' }] },
  ],
  tracks: [{ id: 'shared-track', target: 'block', targetId: 'shared', property: 'opacity', keys: [{ at: 0, value: 0 }, { at: 1, value: 1 }] }],
});
add(
  'شناسهٔ بلوک در پروژهٔ چندکارتی یکتا می‌ماند و ترک فقط به مالک اول می‌رسد',
  multiCard.cards[0].blocks[0].id === 'shared' && multiCard.cards[1].blocks[0].id !== 'shared' && model.tracksForCard(multiCard, 'second').length === 0,
);
const legacyMultiCard = model.normalizeCardBuilder({
  cards: [{ id: 'first' }, { id: 'second' }],
  tracks: [{ id: 'ambiguous-legacy', target: 'card', targetId: '', property: 'opacity', keys: [{ at: 0, value: 0 }, { at: 1, value: 1 }] }],
});
const afterLegacyRemoval = model.removeCard(legacyMultiCard, 'first');
add(
  'حذف کارت از پروژهٔ چندکارتی ترکِ targetId خالی را به کارتِ باقی‌مانده نشت نمی‌دهد',
  afterLegacyRemoval.tracks.length === 0 && model.tracksForCard(afterLegacyRemoval, 'second').length === 0,
);
const aspectSizes = [model.aspectSize('vertical'), model.aspectSize('square'), model.aspectSize('wide')];
add(
  'سه نسبت آماده ابعاد متفاوت دارند',
  aspectSizes[0].width === 900 && aspectSizes[0].height === 1600 && aspectSizes[1].width === 1200 && aspectSizes[1].height === 1200 && aspectSizes[2].width === 1600 && aspectSizes[2].height === 900,
);

/* ۱۰. persistence از طریق normalizeProject */
const fallback = model.createDemoProject();
const sceneWithCard = { ...fallback.scenes[0], id: 'scene-with-card', cardBuilderId: 'old-card' };
const persisted = model.normalizeProject(
  { ...fallback, scenes: [sceneWithCard], cardBuilder: legacy, cardTemplates: [template] },
  fallback,
);
add(
  'normalizeProject cardBuilder/cardTemplates و cardBuilderId صحنه را حفظ می‌کند',
  persisted.cardBuilder?.version === 1 && persisted.cardBuilder.cards[0].id === 'old-card' && persisted.cardTemplates?.[0].id === template.id && persisted.scenes[0].cardBuilderId === 'old-card',
  JSON.stringify({ builder: persisted.cardBuilder?.version, scene: persisted.scenes[0].cardBuilderId, templates: persisted.cardTemplates?.length }),
);

/* ۱۱. direct canvas geometry and base/keyframe editing */
const directCard = model.defaultCard('wide', 'direct canvas');
directCard.id = 'direct-card';
directCard.initial = 'open';
const directSample = model.sampleCard(directCard, [], 0);
const directFrame = model.aspectSize('wide');
const directCardQuad = model.cardTargetQuad(directSample, { kind: 'card', id: directCard.id }, directFrame);
const directBlock = directSample.blocks.find((block) => block.kind === 'text');
const directBlockQuad = directBlock ? model.cardTargetQuad(directSample, { kind: 'block', id: directBlock.id }, directFrame) : null;
add(
  'direct geometry keeps card and block quads in logical frame coordinates',
  directCardQuad?.length === 4 && directBlockQuad?.length === 4 &&
    [...(directCardQuad ?? []), ...(directBlockQuad ?? [])].every((point) => Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 0 && point.x <= directFrame.width && point.y >= 0 && point.y <= directFrame.height),
  JSON.stringify({ card: directCardQuad, block: directBlockQuad }),
);
const directPick = model.pickCardTarget(directSample, directFrame, { x: 880, y: 450 });
add(
  'direct hit testing picks the text block under the pointer',
  directPick?.kind === 'block' && directPick.id === directBlock?.id,
  JSON.stringify(directPick),
);
const directResized = model.resizeCardRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, 'se', 0.1, 0.05);
const directWest = model.resizeCardRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, 'w', -0.05, 0);
add(
  'direct resize keeps the opposite edge fixed',
  near(directResized.x, 0.1) && near(directResized.y, 0.1) && near(directResized.width, 0.9) && near(directResized.height, 0.85) && near(directWest.x, 0.05) && near(directWest.width, 0.85),
  JSON.stringify({ directResized, directWest }),
);
const cornerQuad = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
const cornerInward = model.cornerRadiusFromDrag(0, { x: 10, y: 10 }, { x: 30, y: 30 }, cornerQuad, 'nw');
const cornerOutward = model.cornerRadiusFromDrag(0, { x: 10, y: 10 }, { x: -10, y: -10 }, cornerQuad, 'nw');
add(
  'drag به داخل گوشه گردی و به خارج چمفر می‌سازد',
  cornerInward > 0 && cornerOutward < 0,
  JSON.stringify({ cornerInward, cornerOutward }),
);
const cornerEdited = model.withCornerRadius(model.withCornerRadius({ kind: 'rect' }, 0.04, 'nw', 0.3), 0.04, 'se', -0.2);
add(
  'هر دستهٔ گوشه فقط همان گوشه را عوض می‌کند',
  cornerEdited.kind === 'rect' && JSON.stringify(cornerEdited.cornerRadii) === JSON.stringify([0.3, 0.04, -0.2, 0.04]),
  JSON.stringify(cornerEdited),
);
const uniformCorners = model.withUniformCornerRadii(cornerEdited, 0.1);
add(
  'گردی یکنواخت overrideهای گوشه را یکسان می‌کند',
  uniformCorners.kind === 'rect' && JSON.stringify(uniformCorners.cornerRadii) === JSON.stringify([0.1, 0.1, 0.1, 0.1]),
  JSON.stringify(uniformCorners),
);
const cornerHandle = model.cornerHandlePoint(cornerQuad, 'nw', 20);
add(
  'دستهٔ دایره‌ای گوشه داخل چهار گوش و جدا از دستگیرهٔ resize است',
  cornerHandle.x > 0 && cornerHandle.y > 0 && cornerHandle.x < 50 && cornerHandle.y < 50,
  JSON.stringify(cornerHandle),
);
const directBase = model.applyDirectValue({
  card: directCard,
  tracks: [],
  target: { kind: 'card', id: directCard.id },
  property: 'rect',
  value: { ...directCard.open.frame, width: 0.9 },
  state: 'open',
  time: 0,
});
add(
  'direct base edit preserves card ID and the other visual state',
  directBase.card.id === directCard.id && near(directBase.card.open.frame.width, 0.9) && near(directBase.card.closed.frame.width, directCard.closed.frame.width),
);
const directTrack = model.normalizeTrack({
  id: 'direct-track', target: 'card', targetId: directCard.id, property: 'rect', start: 1, duration: 2, easing: 'linear',
  keys: [{ id: 'a', at: 0, value: directCard.open.frame }, { id: 'b', at: 1, value: directCard.closed.frame }],
});
const directKey = model.applyDirectValue({
  card: directCard,
  tracks: [directTrack],
  target: { kind: 'card', id: directCard.id },
  property: 'rect',
  value: { ...directCard.open.frame, width: 0.95 },
  state: 'open',
  time: 2,
  keyId: 'direct-key',
});
const directKeyValue = directKey.tracks[0].keys.find((key) => key.id === 'direct-key');
add(
  'direct edit inside a track writes a reusable keyframe without changing base',
  directKey.tracks[0].keys.length === 3 && directKeyValue && near(directKeyValue.value.width, 0.95) && near(directKey.card.open.frame.width, directCard.open.frame.width),
  JSON.stringify(directKey.tracks[0].keys),
);
const directKeyAgain = model.upsertTrackKey(directKey.tracks[0], 2.5, { ...directCard.open.frame, width: 0.96 }, 'direct-key', 0);
add('reusing a keyframe ID during a drag does not duplicate keys', directKeyAgain.track.keys.length === 3 && near(directKeyAgain.track.keys.find((key) => key.id === 'direct-key')?.value.width, 0.96));

/* ۷. پالتِ پوسته در ساخت و بازرنگِ کارت */
const lightPalette = model.cardThemePalette('sand', '#a9743a');
const darkPalette = model.cardThemePalette('midnight', '#38e8c8');
const lightCard = model.defaultCard('wide', 'کارت روشن', lightPalette);
const lightText = lightCard.blocks.find((block) => block.kind === 'text');
add(
  'کارت تازه بدنه، متن و شکل را از پالتِ پوسته می‌گیرد نه رنگ ثابت',
  lightCard.open.color === lightPalette.surface &&
    lightCard.closed.color === lightPalette.closedSurface &&
    lightText?.color === lightPalette.ink &&
    lightCard.blocks.find((block) => block.kind === 'shape')?.color === lightPalette.accent &&
    lightCard.open.color !== '#172554',
  JSON.stringify({ open: lightCard.open.color, text: lightText?.color, palette: lightPalette }),
);
const lightWithText = model.addBlock(lightCard, 'text', lightPalette);
add(
  'بلوک متن تازه هم با پالتِ فعال ساخته می‌شود',
  lightWithText.blocks.at(-1)?.color === lightPalette.ink,
  lightWithText.blocks.at(-1)?.color,
);

const colorCard = model.defaultCard('wide', 'کارت رنگی', darkPalette);
const colorTrack = model.normalizeTrack({
  id: 'color-track', target: 'block', targetId: colorCard.blocks[1].id, property: 'color', start: 1, duration: 2, easing: 'linear',
  keys: [
    { id: 'color-a', at: 0, value: '#ffffff' },
    { id: 'color-b', at: 1, value: '#38e8c8' },
  ],
});
const recolored = model.recolorCard(colorCard, [colorTrack], lightPalette);
add(
  'بازرنگ کارت و keyframeهای رنگ فقط رنگ را عوض می‌کنند',
  recolored.card.open.color === lightPalette.surface &&
    recolored.card.blocks[1].color === lightPalette.ink &&
    recolored.tracks[0].keys[0].value === lightPalette.ink &&
    recolored.tracks[0].keys[1].value !== '#38e8c8' &&
    recolored.tracks[0].keys[0].id === 'color-a' &&
    recolored.tracks[0].keys[1].at === 1 &&
    recolored.tracks[0].start === colorTrack.start &&
    JSON.stringify(recolored.card.blocks[0].rect) === JSON.stringify(colorCard.blocks[0].rect) &&
    recolored.card.blocks[1].text === colorCard.blocks[1].text,
  JSON.stringify(recolored.tracks[0].keys),
);

const colorTemplate = model.saveTemplate(colorCard, [colorTrack], 'قالب رنگ');
const themedInstance = model.instantiateTemplate(colorTemplate, 'vertical', lightPalette);
add(
  'اعمال قالب با پالتِ پروژه رنگ و keyframeهای آن را هم به‌روز می‌کند',
  themedInstance.card.open.color === lightPalette.surface &&
    themedInstance.card.open.frame.aspect === 'vertical' &&
    themedInstance.tracks[0].keys[0].value === lightPalette.ink &&
    themedInstance.tracks[0].keys[0].id === 'color-a',
  JSON.stringify({ card: themedInstance.card.open.color, keys: themedInstance.tracks[0].keys }),
);

const recoloredBuilder = model.recolorCardBuilder(
  model.normalizeCardBuilder({ cards: [colorCard, lightCard], tracks: [colorTrack] }),
  lightPalette,
);
add(
  'بازرنگ کل Card Builder همهٔ کارت‌ها و ترک‌ها را با همان پالت می‌کند',
  recoloredBuilder.cards.every((entry) => entry.open.color === lightPalette.surface) &&
    recoloredBuilder.tracks[0].keys[0].value === lightPalette.ink &&
    recoloredBuilder.tracks.length === 1,
);

/* ۸. migrationِ کارت‌های ذخیره‌شده با رنگِ پیش‌فرضِ نسخهٔ قدیمی */
const legacyThemeCard = {
  id: 'legacy-theme-card', name: 'کارت ذخیره‌شده', initial: 'closed',
  open: { color: '#172554', frame: { x: 0.1, y: 0.12, width: 0.8, height: 0.76, aspect: 'wide' }, radius: 0.04 },
  closed: { color: '#0f172a', frame: { x: 0.1, y: 0.3936, width: 0.8, height: 0.18, aspect: 'wide' }, contentOpacity: 0.2, radius: 0.04 },
  blocks: [
    { id: 'legacy-title', kind: 'title', color: '#ffffff', text: 'عنوان ذخیره‌شده', rect: { x: 0.25, y: 0.09, width: 0.67, height: 0.15 } },
    { id: 'legacy-text', kind: 'text', color: '#ffffff', text: 'متن ذخیره‌شده', rect: { x: 0.07, y: 0.34, width: 0.86, height: 0.42 } },
    { id: 'legacy-shape', kind: 'shape', color: '#38e8c8', rect: { x: 0.07, y: 0.08, width: 0.3, height: 0.3 } },
  ],
};
const customThemeCard = {
  ...legacyThemeCard,
  id: 'custom-theme-card', name: 'کارت سفارشی',
  open: { ...legacyThemeCard.open, color: '#102030' },
  closed: { ...legacyThemeCard.closed, color: '#203040' },
  blocks: legacyThemeCard.blocks.map((block) => ({ ...block, id: `custom-${block.id}`, color: '#abcdef' })),
};
const legacyColorTrack = {
  id: 'legacy-color-track', target: 'block', targetId: 'legacy-text', property: 'color', start: 2, duration: 3, easing: 'linear',
  keys: [
    { id: 'legacy-color-a', at: 0, value: '#ffffff' },
    { id: 'legacy-color-b', at: 1, value: '#38e8c8' },
  ],
};
const legacyRectTrack = {
  id: 'legacy-rect-track', target: 'card', targetId: 'legacy-theme-card', property: 'rect', start: 4, duration: 5, easing: 'linear',
  keys: [{ id: 'legacy-rect-a', at: 0, value: legacyThemeCard.closed.frame }, { id: 'legacy-rect-b', at: 1, value: legacyThemeCard.open.frame }],
};
const customColorTrack = {
  id: 'custom-color-track', target: 'block', targetId: 'custom-legacy-text', property: 'color', start: 7, duration: 2, easing: 'linear',
  keys: [{ id: 'custom-color-a', at: 0, value: '#abcdef' }, { id: 'custom-color-b', at: 1, value: '#123456' }],
};
const migratedThemeProject = model.normalizeProject(
  {
    ...fallback,
    theme: 'sand', accent: '#a9743a',
    cardBuilder: { version: 1, cards: [legacyThemeCard, customThemeCard], tracks: [legacyColorTrack, legacyRectTrack, customColorTrack] },
    cardTemplates: [{ id: 'legacy-theme-template', name: 'قالب ذخیره‌شده', savedAt: 1, card: legacyThemeCard, tracks: [legacyColorTrack] }],
  },
  fallback,
);
const migratedPalette = model.cardThemePalette('sand', '#a9743a');
const migratedLegacy = migratedThemeProject.cardBuilder.cards.find((entry) => entry.id === 'legacy-theme-card');
const migratedCustom = migratedThemeProject.cardBuilder.cards.find((entry) => entry.id === 'custom-theme-card');
add(
  'بارگذاری پروژه رنگِ پیش‌فرضِ کارت قدیمی و بلوک‌های متن/شکل را با پالت فعال بازرنگ می‌کند',
  migratedLegacy?.open.color === migratedPalette.surface &&
    migratedLegacy?.closed.color === migratedPalette.closedSurface &&
    migratedLegacy?.blocks.find((block) => block.kind === 'text')?.color === migratedPalette.ink &&
    migratedLegacy?.blocks.find((block) => block.kind === 'shape')?.color === migratedPalette.accent,
  JSON.stringify({ open: migratedLegacy?.open.color, text: migratedLegacy?.blocks[1].color, palette: migratedPalette }),
);
add(
  'migration کارت سفارشی و رنگ keyframeهای آن را دست‌نخورده نگه می‌دارد',
  migratedCustom?.open.color === '#102030' && migratedCustom?.closed.color === '#203040' &&
    migratedCustom?.blocks.every((block) => block.color === '#abcdef') &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'custom-color-track')?.keys[0].value === '#abcdef',
);
add(
  'migration شناسه، محتوا، هندسه و زمان‌بندی ترک‌ها و keyframeها را حفظ می‌کند',
  migratedLegacy?.id === 'legacy-theme-card' &&
    migratedLegacy?.blocks[1].text === 'متن ذخیره‌شده' &&
    JSON.stringify(migratedLegacy?.blocks[1].rect) === JSON.stringify(legacyThemeCard.blocks[1].rect) &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'legacy-color-track')?.start === 2 &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'legacy-color-track')?.duration === 3 &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'legacy-color-track')?.keys[0].id === 'legacy-color-a' &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'legacy-color-track')?.keys[1].at === 1 &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'legacy-rect-track')?.keys[1].value.width === 0.8 &&
    migratedThemeProject.cardBuilder.tracks.find((track) => track.id === 'legacy-color-track')?.keys[0].value === migratedPalette.ink &&
    migratedThemeProject.cardTemplates?.[0].card.open.color === migratedPalette.surface,
);
const migratedAgain = model.normalizeProject(migratedThemeProject, fallback);
add(
  'migration در بارگذاری مجدد پایدار و تکرارشونده است',
  migratedAgain.cardBuilder.cards.find((entry) => entry.id === 'legacy-theme-card')?.open.color === migratedPalette.surface &&
    migratedAgain.cardBuilder.cards.find((entry) => entry.id === 'custom-theme-card')?.open.color === '#102030',
);

const alphaSample = {
  current: { opacity: 0.5, contentOpacity: 0.4 },
  blocks: [{ id: 'alpha-block', opacity: 0.5 }],
  subparts: { 'alpha-block': { 'alpha-part': { opacity: 0.25 } } },
};
add(
  'شفافیت مؤثر کارت، محتوا، بلوک و زیربخش به‌صورت ضربی و جدا از فوکوس محاسبه می‌شود',
  near(model.effectiveCardContentOpacity(alphaSample), 0.2) &&
    near(model.effectiveCardBlockOpacity(alphaSample, 'alpha-block'), 0.1) &&
    near(model.effectiveCardBlockOpacity(alphaSample, 'alpha-block', 'alpha-part'), 0.025),
);

/* ۹. reusable source definitions و instance overrides */
const reusableSource = model.normalizeBlock({
  id: 'source-definition', kind: 'text', text: 'Source', color: '#112233', opacity: 0.8,
  rect: { x: 0.1, y: 0.2, width: 0.5, height: 0.3 },
});
const reusableItem = model.createReusableItem(reusableSource, 'Shared text');
const reusablePlacement = (id, overrides = {}) => model.normalizeBlock({
  ...reusableSource, id, sourceId: reusableItem.id, overrides,
});
const reusableFirst = model.defaultCard('wide', 'first');
reusableFirst.id = 'reusable-first';
reusableFirst.blocks = [reusablePlacement('instance-a')];
const reusableSecond = model.defaultCard('wide', 'second');
reusableSecond.id = 'reusable-second';
reusableSecond.blocks = [reusablePlacement('instance-b', { opacity: 0.4, rect: { x: 0.3 } })];
let reusableData = model.normalizeCardBuilder({
  cards: [reusableFirst, reusableSecond], reusableItems: [reusableItem],
});
add(
  'reusable item با شناسهٔ پایدار resolve می‌شود و overrideها فقط فیلدهای محلی را می‌گیرند',
  reusableData.reusableItems?.[0].id === reusableItem.id &&
    reusableData.cards[0].blocks[0].sourceId === reusableItem.id &&
    reusableData.cards[0].blocks[0].text === 'Source' &&
    reusableData.cards[1].blocks[0].opacity === 0.4 &&
    reusableData.cards[1].blocks[0].rect.x === 0.3 &&
    reusableData.cards[1].blocks[0].rect.y === 0.2 &&
    reusableData.cards[1].blocks[0].overrides?.rect?.y === undefined,
  JSON.stringify(reusableData.cards.map((entry) => entry.blocks[0])),
);
const reusablePlacementCard = model.defaultCard('wide', 'reusable placement');
reusablePlacementCard.blocks = [reusablePlacement('existing-placement')];
const insertedReusablePlacement = model.insertReusableItem(reusablePlacementCard, reusableItem, [reusableItem]);
const insertedReusableRoundTrip = model.normalizeCardBuilder({
  cards: [insertedReusablePlacement.card], reusableItems: [reusableItem],
});
add('درج مرجع جای بلوک را محلی جابه‌جا می‌کند ولی تعریف منبع را عوض نمی‌کند',
  insertedReusablePlacement.block.sourceId === reusableItem.id
    && JSON.stringify(insertedReusablePlacement.block.rect) !== JSON.stringify(reusableItem.definition.rect)
    && JSON.stringify(insertedReusableRoundTrip.cards[0].blocks[1].rect) === JSON.stringify(insertedReusablePlacement.block.rect)
    && JSON.stringify(reusableItem.definition.rect) === JSON.stringify(reusableSource.rect),
);
const insertedOpenSample = model.sampleCard(insertedReusablePlacement.card, [], 0, { baseState: 'open' });
const insertedClosedSample = model.sampleCard(insertedReusablePlacement.card, [], 0, { baseState: 'closed' });
add('درج مرجع شفافیت منبع و شفافیت محتوا را در حالت‌های باز و بسته حفظ می‌کند',
  near(model.effectiveCardBlockOpacity(insertedOpenSample, insertedReusablePlacement.block.id), reusableSource.opacity)
    && near(
      model.effectiveCardBlockOpacity(insertedClosedSample, insertedReusablePlacement.block.id),
      reusableSource.opacity * insertedReusablePlacement.card.closed.contentOpacity,
    ),
);
const framedShape = model.normalizeBlock({ ...placementSourceShape, id: 'framed-shape' });
const widePlacementFrame = model.aspectSize('wide');
const framedItem = model.createReusableItem(framedShape, 'Framed shape', {
  width: placementCard.open.frame.width * widePlacementFrame.width,
  height: placementCard.open.frame.height * widePlacementFrame.height,
});
const framedTarget = model.defaultCard('vertical', 'framed target');
framedTarget.blocks = [];
const framedInsertion = model.insertReusableItem(framedTarget, framedItem, [framedItem]);
const framedRoundTrip = model.normalizeCardBuilder({
  cards: [framedInsertion.card], reusableItems: [framedItem],
});
add('sourceFrame نسبت پیکسلی منبع را در کارت عمودی حفظ و در JSON نگه می‌دارد',
  near(
    placementPixelRatio(framedTarget, framedInsertion.block.rect, 'vertical'),
    placementPixelRatio(placementCard, framedShape.rect, 'wide'),
  )
    && JSON.stringify(framedRoundTrip.reusableItems[0].sourceFrame) === JSON.stringify(framedItem.sourceFrame)
    && JSON.stringify(framedRoundTrip.cards[0].blocks[0].rect) === JSON.stringify(framedInsertion.block.rect),
);
const largeReusableSource = model.normalizeBlock({
  id: 'large-reusable-source', kind: 'text', text: 'Large reusable text',
  rect: { x: 0.05, y: 0.05, width: 0.9, height: 0.8 }, fontSize: 0.09,
});
const largeReusableItem = model.createReusableItem(largeReusableSource, 'Large reusable');
for (const aspect of ['wide', 'vertical', 'square']) {
  let largeCard = model.defaultCard(aspect, `large reusable ${aspect}`);
  largeCard.blocks = [];
  for (let index = 0; index < 5; index += 1) {
    largeCard = model.insertReusableItem(largeCard, largeReusableItem, [largeReusableItem]).card;
  }
  const overlaps = [];
  for (let index = 0; index < largeCard.blocks.length; index += 1) {
    for (let previous = 0; previous < index; previous += 1) {
      if (placementOverlap(largeCard.blocks[index].rect, largeCard.blocks[previous].rect) > 0.00000001) {
        overlaps.push([index, previous]);
      }
    }
  }
  const largeRoundTrip = model.normalizeCardBuilder({
    cards: [largeCard], reusableItems: [largeReusableItem],
  });
  add(`درج پی‌درپی منبع بزرگ در ${aspect} هم هندسهٔ محلی و هم عدم هم‌پوشانی را حفظ می‌کند`,
    overlaps.length === 0
      && JSON.stringify(largeReusableItem.definition.rect) === JSON.stringify(largeReusableSource.rect)
      && JSON.stringify(largeRoundTrip.cards[0].blocks.map((block) => block.rect))
        === JSON.stringify(largeCard.blocks.map((block) => block.rect)),
    JSON.stringify(overlaps),
  );
}
const reusableSample = model.sampleCard(
  { ...reusableFirst, blocks: [reusablePlacement('raw-instance')] },
  [], 0, { reusableItems: [reusableItem] },
);
add('sampleCard با reusableItems قبل از موشن، تعریف منبع را resolve می‌کند', reusableSample.blocks[0].text === 'Source' && reusableSample.blocks[0].sourceId === reusableItem.id);
reusableData = model.updateReusableItem(reusableData, reusableItem.id, {
  definition: { text: 'Updated', color: '#445566' },
});
add(
  'ویرایش منبع روی نمونه‌های بدون override اثر می‌گذارد و override محلی را حفظ می‌کند',
  reusableData.cards[0].blocks[0].text === 'Updated' &&
    reusableData.cards[0].blocks[0].color === '#445566' &&
    reusableData.cards[1].blocks[0].text === 'Updated' &&
    reusableData.cards[1].blocks[0].opacity === 0.4,
);
const reusableLocal = model.updateBlock(reusableData.cards[0], 'instance-a', { text: 'Local' });
const reusableWithLocal = model.normalizeCardBuilder({
  ...reusableData,
  cards: [reusableLocal, reusableData.cards[1]],
});
add(
  'ویرایش instance override را می‌سازد بدون اینکه تعریف منبع یا نمونهٔ دیگر تغییر کند',
  reusableWithLocal.cards[0].blocks[0].text === 'Local' &&
    reusableWithLocal.cards[0].blocks[0].overrides?.text === 'Local' &&
    reusableWithLocal.reusableItems[0].definition.text === 'Updated' &&
    reusableWithLocal.cards[1].blocks[0].text === 'Updated',
);
const reusableReset = model.resetBlockOverrides(reusableWithLocal.cards[0], 'instance-a', reusableWithLocal.reusableItems);
add('بازنشانی overrideها مقدار منبع را برمی‌گرداند', reusableReset.blocks[0].text === 'Updated' && reusableReset.blocks[0].overrides === undefined);
const reusableRoundTrip = model.normalizeProject({ ...fallback, cardBuilder: reusableWithLocal }, fallback);
add(
  'normalizeProject reusableItems و sourceId را در JSON پروژه حفظ می‌کند',
  reusableRoundTrip.cardBuilder?.reusableItems?.[0]?.id === reusableItem.id &&
    reusableRoundTrip.cardBuilder.cards[0].blocks[0].sourceId === reusableItem.id &&
    reusableRoundTrip.cardBuilder.cards[0].blocks[0].overrides?.text === 'Local',
);
const compactReusableJson = JSON.parse(model.serializeProject({ ...fallback, cardBuilder: reusableWithLocal }));
const compactPlacement = compactReusableJson.cardBuilder.cards[0].blocks[0];
add(
  'JSON پروژه مرجع را بدون کپیِ snapshot ذخیره می‌کند و override محلی را نگه می‌دارد',
  compactPlacement.sourceId === reusableItem.id && compactPlacement.text === undefined &&
    compactPlacement.rect === undefined && compactPlacement.overrides?.text === 'Local' &&
    compactReusableJson.cardBuilder.reusableItems[0].definition.text === 'Updated',
  JSON.stringify(compactPlacement),
);
const compactRoundTrip = model.normalizeCardBuilder(compactReusableJson.cardBuilder);
const compactSourceUpdate = model.updateReusableItem(compactRoundTrip, reusableItem.id, {
  definition: { text: 'After JSON' },
});
add(
  'بارگذاری JSON فشرده همان ارجاع را resolve می‌کند و منبع جدید روی نمونهٔ بدون override اثر می‌گذارد',
  compactRoundTrip.cards[0].blocks[0].text === 'Local' &&
    compactRoundTrip.cards[1].blocks[0].text === 'Updated' &&
    compactSourceUpdate.cards[0].blocks[0].text === 'Local' &&
    compactSourceUpdate.cards[1].blocks[0].text === 'After JSON',
);
const reusableScene = model.effectiveCard(
  { ...fallback, cardBuilder: reusableWithLocal },
  {
    id: 'scene-reusable-instance', cardId: 'reusable-first',
    rect: { x: 0, y: 0, width: 1, height: 1 },
    overrides: { blocks: { 'instance-a': { text: 'Scene', opacity: 0.25 } } },
  },
);
add('Scene Director override صحنه را روی نمونهٔ resolve‌شده اعمال می‌کند', reusableScene?.card.blocks[0].text === 'Scene' && reusableScene.card.blocks[0].opacity === 0.25 && reusableScene.card.blocks[0].sourceId === reusableItem.id);

const chartSource = model.normalizeBlock({
  id: 'chart-source', kind: 'chart',
  chart: { kind: 'bar', points: [{ id: 'point-a', label: 'A', value: 2 }], showLegend: true },
});
const chartItem = model.createReusableItem(chartSource, 'Chart');
const chartData = model.normalizeCardBuilder({
  cards: [{
    ...model.defaultCard('wide'), id: 'chart-card',
    blocks: [model.normalizeBlock({ ...chartSource, id: 'chart-instance', sourceId: chartItem.id, overrides: { chart: { showLegend: false } } })],
  }],
  reusableItems: [chartItem],
});
add(
  'override جزئی دادهٔ chart نقاط منبع را حفظ می‌کند',
  chartData.cards[0].blocks[0].chart?.points.length === 1 &&
    chartData.cards[0].blocks[0].chart.showLegend === false &&
    chartData.cards[0].blocks[0].overrides?.chart?.showLegend === false &&
    chartData.cards[0].blocks[0].overrides?.chart?.points === undefined,
  JSON.stringify(chartData.cards[0].blocks[0]),
);
const aliasBaseItem = reusableWithLocal.reusableItems[0];
const aliasItem = {
  id: 'alias-source', name: 'Alias', savedAt: 0,
  definition: model.normalizeBlock({ id: 'alias-source', kind: 'text', sourceId: aliasBaseItem.id, text: 'Alias fallback' }),
};
const aliasData = model.normalizeCardBuilder({
  cards: [{ ...model.defaultCard('wide'), id: 'alias-card', blocks: [model.normalizeBlock({
    ...reusableSource, id: 'alias-instance', sourceId: aliasItem.id, overrides: { opacity: 0.35 },
  })] }],
  reusableItems: [aliasBaseItem, aliasItem],
});
const aliasCompact = model.compactCardBuilder(aliasData);
const aliasRoundTrip = model.normalizeCardBuilder(JSON.parse(JSON.stringify(aliasCompact)));
const aliasReset = model.resetBlockOverrides(aliasRoundTrip.cards[0], 'alias-instance', aliasRoundTrip.reusableItems);
const aliasEdited = model.updateReusableItem(aliasRoundTrip, aliasItem.id, { definition: { text: 'Alias local' } });
add(
  'alias سلسله‌مراتبی در JSON فشرده می‌ماند، reset و ویرایش تعریف محلی را درست انجام می‌دهد',
  aliasCompact.cards[0].blocks[0].text === undefined &&
    aliasCompact.reusableItems[1].definition.sourceId === reusableItem.id &&
    aliasRoundTrip.cards[0].blocks[0].text === 'Updated' &&
    aliasReset.blocks[0].text === 'Updated' && aliasReset.blocks[0].opacity === 0.8 &&
    aliasEdited.reusableItems[1].definition.sourceId === reusableItem.id &&
    aliasEdited.reusableItems[1].definition.overrides?.text === 'Alias local' &&
    aliasEdited.cards[0].blocks[0].text === 'Alias local',
);
const aliasTarget = model.createReusableItem(model.normalizeBlock({
  ...reusableSource, id: 'alias-target', text: 'Target', color: '#223344',
}), 'Target');
const createdAlias = model.aliasReusableItem(aliasBaseItem, aliasTarget, [aliasBaseItem, aliasTarget]);
add(
  'ساخت alias ظاهر فعلی را حفظ می‌کند و چرخهٔ جدید را رد می‌کند',
  createdAlias?.definition.sourceId === aliasTarget.id &&
    model.resolveCardBlock(createdAlias.definition, [aliasBaseItem, aliasTarget, createdAlias]).text === 'Updated' &&
    model.aliasReusableItem(aliasTarget, createdAlias, [aliasTarget, createdAlias]) === null,
);
const removedSource = model.removeReusableItem(aliasRoundTrip, aliasBaseItem.id);
add(
  'حذف منبع وابستهٔ alias و نمونه‌ها را به snapshot ظاهر فعلی detach می‌کند',
  removedSource.reusableItems[0].definition.sourceId === undefined &&
    removedSource.cards[0].blocks[0].sourceId === undefined &&
    removedSource.cards[0].blocks[0].text === 'Updated' &&
    removedSource.cards[0].blocks[0].opacity === 0.35 &&
    !model.reusableItemProblems(removedSource).some((message) => message.includes(aliasBaseItem.id)),
);
const transformSource = model.createReusableItem(model.normalizeBlock({
  id: 'transform-source', kind: 'text', text: 'Transform',
  transform: { x: 10, y: 20, pivot: { x: 0.2, y: 0.3, z: 0.4 } },
}), 'Transform');
const transformData = model.normalizeCardBuilder({
  cards: [{ ...model.defaultCard('wide'), blocks: [model.normalizeBlock({
    ...transformSource.definition, id: 'transform-instance', sourceId: transformSource.id,
    overrides: { transform: { x: 99 } },
  })] }],
  reusableItems: [transformSource],
});
add(
  'override جزئی transform فیلدهای منبع را به پیش‌فرض تبدیل نمی‌کند',
  transformData.cards[0].blocks[0].transform.x === 99 &&
    transformData.cards[0].blocks[0].transform.y === 20 &&
    transformData.cards[0].blocks[0].transform.pivot.x === 0.2 &&
    transformData.cards[0].blocks[0].overrides?.transform?.y === undefined,
);
const missingData = model.normalizeCardBuilder({
  cards: [{ ...model.defaultCard('wide'), blocks: [model.normalizeBlock({ ...reusableSource, id: 'missing-instance', sourceId: 'missing-source' })] }],
  reusableItems: [],
});
add('ارجاع گمشده fallback امن می‌ماند و validation گزارش می‌دهد', missingData.cards[0].blocks[0].sourceId === 'missing-source' && model.reusableItemProblems(missingData).some((message) => message.includes('missing-source')));
const referenceOnlyFallback = model.resolveCardBlock({
  id: 'reference-only', kind: 'text', sourceId: 'not-in-library', overrides: { opacity: 0.4 },
}, []);
add('reference-only با منبع گمشده هم geometry و override محلی امن می‌ماند', referenceOnlyFallback.opacity === 0.4 && referenceOnlyFallback.rect.width > 0 && referenceOnlyFallback.overrides?.opacity === 0.4);
const cycleItems = [
  { id: 'cycle-a', name: 'A', savedAt: 0, definition: model.normalizeBlock({ id: 'cycle-a', kind: 'text', sourceId: 'cycle-b', text: 'A' }) },
  { id: 'cycle-b', name: 'B', savedAt: 0, definition: model.normalizeBlock({ id: 'cycle-b', kind: 'text', sourceId: 'cycle-a', text: 'B' }) },
];
const cycleData = model.normalizeCardBuilder({
  cards: [{ ...model.defaultCard('wide'), blocks: [model.normalizeBlock({ ...reusableSource, id: 'cycle-instance', sourceId: 'cycle-a' })] }],
  reusableItems: cycleItems,
});
add('چرخهٔ ارجاع بدون recursion بی‌نهایت حل می‌شود و گزارش می‌دهد', Number.isFinite(cycleData.cards[0].blocks[0].opacity) && model.reusableItemProblems(cycleData).some((message) => message.includes('چرخه')));

/* ۹. Design Surface: sampled align/distribute و rotated hit-testing */
const alignBase = model.defaultCard('wide', 'align');
alignBase.id = 'align-card';
alignBase.blocks = [
  model.normalizeBlock({ id: 'align-a', kind: 'text', text: 'A', rect: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 } }),
  model.normalizeBlock({ id: 'align-b', kind: 'text', text: 'B', rect: { x: 0.4, y: 0.4, width: 0.2, height: 0.1 } }),
];
const alignTrack = model.normalizeTrack({
  id: 'align-track', target: 'block', targetId: 'align-b', property: 'rect', start: 0, duration: 2, easing: 'linear',
  keys: [
    { at: 0, value: { x: 0.4, y: 0.4, width: 0.2, height: 0.1 } },
    { at: 1, value: { x: 0.8, y: 0.4, width: 0.2, height: 0.1 } },
  ],
});
const alignSampled = model.sampleCard(alignBase, [alignTrack], 1, { baseState: 'open' });
const alignDeltas = model.alignSampledCardBlocks(alignSampled, ['align-a', 'align-b'], 'left');
add(
  'align کارت از sampled rect در playhead فعلی استفاده می‌کند نه base rect',
  alignDeltas.length === 1 && alignDeltas[0].id === 'align-b' && near(alignDeltas[0].dx, -0.5),
  JSON.stringify({ sampledB: alignSampled.blocks.find((block) => block.id === 'align-b')?.rect, deltas: alignDeltas }),
);
const alignWrite = model.applyDirectValue({
  card: alignBase,
  tracks: [alignTrack],
  target: { kind: 'block', id: 'align-b' },
  property: 'rect',
  value: { x: 0.1, y: 0.4, width: 0.2, height: 0.1 },
  state: 'open',
  time: 1,
});
add(
  'نوشتن تراز روی track فعال همان keyframe فعلی را می‌سازد و base را عوض نمی‌کند',
  alignBase.blocks.find((block) => block.id === 'align-b')?.rect.x === 0.4 &&
    alignWrite.tracks.find((track) => track.id === 'align-track')?.keys.some((key) => near(key.at, 0.5) && near(key.value.x, 0.1)),
);
const distributeBase = model.defaultCard('wide', 'distribute');
distributeBase.id = 'distribute-card';
distributeBase.blocks = [
  model.normalizeBlock({ id: 'dist-a', kind: 'text', text: 'A', rect: { x: 0.1, y: 0.1, width: 0.2, height: 0.1 } }),
  model.normalizeBlock({ id: 'dist-b', kind: 'text', text: 'B', rect: { x: 0.4, y: 0.4, width: 0.2, height: 0.1 } }),
  model.normalizeBlock({ id: 'dist-c', kind: 'text', text: 'C', rect: { x: 0.9, y: 0.7, width: 0.2, height: 0.1 } }),
];
const distributeSampled = model.sampleCard(distributeBase, [], 0, { baseState: 'open' });
const distributeDeltas = model.distributeSampledCardBlocks(distributeSampled, ['dist-a', 'dist-b', 'dist-c'], 'x');
add(
  'distribute کارت دو سر را ثابت نگه می‌دارد و فقط فاصلهٔ میانی را برابر می‌کند',
  distributeDeltas.length === 1 && distributeDeltas[0].id === 'dist-b' && near(distributeDeltas[0].dx, 0.1),
  JSON.stringify(distributeDeltas),
);
const rotatedHit = { id: 'rotated', x: 0, y: 0, w: 100, h: 50, rotation: 90 };
add(
  'hit-testing چرخانده نقطهٔ داخل چهارگوش چرخانده را انتخاب می‌کند',
  Boolean(model.pickHit([rotatedHit], { x: 50, y: 70 })) && !model.pickHit([rotatedHit], { x: 90, y: 70 }),
);

const spatialData = model.normalizeSpatial({
  layout: 'stack',
  stackFan: 0,
  centerFocus: false,
  items: [
    { id: 'sp-a', title: 'A', x: -0.5, y: 0 },
    { id: 'sp-b', title: 'B', x: 0, y: 0 },
    { id: 'sp-c', title: 'C', x: 0.5, y: 0 },
  ],
});
const spatialAligned = model.alignSpatialItems(spatialData, [0, 1, 2], 'left');
add(
  'align spatial روی مدل x/y لبه‌ها را هم‌تراز می‌کند و y را عوض نمی‌کند',
  spatialAligned.items.every((item) => near(item.x, -0.5) && near(item.y, 0)),
  JSON.stringify(spatialAligned.items.map((item) => ({ id: item.id, x: item.x, y: item.y }))),
);
const spatialSpread = model.normalizeSpatial({
  layout: 'stack',
  stackFan: 0,
  centerFocus: false,
  items: [
    { id: 'sp-a', title: 'A', x: -1, y: 0 },
    { id: 'sp-b', title: 'B', x: 0.2, y: 0 },
    { id: 'sp-c', title: 'C', x: 1, y: 0 },
  ],
});
const spatialDistributed = model.distributeSpatialItems(spatialSpread, [0, 1, 2], 'x');
add(
  'distribute spatial دو سر را ثابت نگه می‌دارد و فاصلهٔ میانی را برابر می‌کند',
  near(spatialDistributed.items[0].x, -1) && near(spatialDistributed.items[2].x, 1) && near(spatialDistributed.items[1].x, 0),
  JSON.stringify(spatialDistributed.items.map((item) => ({ id: item.id, x: item.x }))),
);
const spatialGrid = model.normalizeSpatial({
  layout: 'grid', spread: 1, depth: 0, centerFocus: false,
  items: [
    { id: 'sp-a', title: 'A', x: 0.6, y: 0 },
    { id: 'sp-b', title: 'B', x: -0.6, y: 0 },
    { id: 'sp-c', title: 'C', x: 0, y: 0 },
  ],
});
const spatialGridAligned = model.alignSpatialItems(spatialGrid, [0, 1, 2], 'left');
const spatialGridWorlds = model.spatialPositions(spatialGridAligned.items, spatialGridAligned);
add(
  'align spatial base grid را هم در نظر می‌گیرد، نه فقط offsetهای x/y',
  spatialGridWorlds.every((world) => near(world.x, spatialGridWorlds[0].x)),
  JSON.stringify(spatialGridWorlds.map((world) => Number(world.x.toFixed(3)))),
);
const spatialNullScale = model.normalizeSpatial({
  items: [{ id: 'sp-null-scale', title: 'Null scale', scale: null }],
});
add(
  'scale null در spatial به اندازهٔ پیش‌فرض برمی‌گردد نه کوچک‌ترین مقدار',
  spatialNullScale.items[0]?.scale === undefined,
);

const failed = checks.filter((check) => !check.ok);
for (const check of checks) console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? `\n    ← ${check.detail}` : ''}`);
console.log(`\n${checks.length - failed.length}/${checks.length} بررسیِ Card Motion سبز`);
if (failed.length) process.exitCode = 1;
