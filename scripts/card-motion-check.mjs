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
    `export { normalizeProject } from ${JSON.stringify(path.resolve('src/lib/timeline.ts'))};`,
    `export { createDemoProject } from ${JSON.stringify(path.resolve('src/data/demo.ts'))};`,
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
const colorTrack = model.normalizeTrack({ property: 'color', easing: 'linear', keys: [{ at: 0, value: '#000000' }, { at: 1, value: '#ffffff' }] });
add('interpolate رنگ hex در میانه خاکستری می‌شود', model.sampleMotion(colorTrack, 0.5) === '#808080', String(model.sampleMotion(colorTrack, 0.5)));
const opacityTrack = model.normalizeTrack({ property: 'opacity', easing: 'linear', keys: [{ at: 0, value: 0 }, { at: 1, value: 1 }] });
add('interpolate opacity در میانه ۰٫۵ است', model.sampleMotion(opacityTrack, 0.5) === 0.5);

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

/* ۵. شناسه‌های پایدار و عملیات بلوک */
const duplicated = model.duplicateBlock(card, card.blocks[0].id);
add('duplicate بلوک شناسهٔ جدید می‌سازد ولی شناسهٔ اصلی را عوض نمی‌کند', duplicated.blocks[1].id !== card.blocks[0].id && card.blocks[0].id === 'block-0' && duplicated.blocks[0].id === 'block-0');
const moved = model.moveBlock(duplicated, duplicated.blocks[0].id, 1);
add('reorder با شناسه انجام می‌شود نه با indexِ قدیمی', moved.blocks[1].id === 'block-0' && moved.blocks[0].id === duplicated.blocks[1].id);
const deleted = model.deleteBlock(card, card.blocks[0].id);
add('delete فقط بلوک هدف را حذف می‌کند', deleted.blocks.length === card.blocks.length - 1 && !deleted.blocks.some((block) => block.id === 'block-0'));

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

const failed = checks.filter((check) => !check.ok);
for (const check of checks) console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? `\n    ← ${check.detail}` : ''}`);
console.log(`\n${checks.length - failed.length}/${checks.length} بررسیِ Card Motion سبز`);
if (failed.length) process.exitCode = 1;
