#!/usr/bin/env node
/**
 * آزمونِ «کیتِ حرکت» (۲٫۷٫۰).
 *
 * مدلِ ورود/بازشدن/بسته‌شدن/خروج را بی‌نیاز از مرورگر می‌سنجد: عددهایی که
 * رندرر اجرا می‌کند همین‌جا محاسبه و بررسی می‌شوند. اگر روزی کسی فرمول را عوض
 * کند و «کارتِ بسته» دیگر بسته نباشد، همین آزمون قرمز می‌شود.
 *
 * اجرا: npm run kit:check
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'anim-kit-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(
  entry,
  [
    `export * from ${JSON.stringify(path.resolve('src/lib/animKit.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/fxStack.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/fxKits.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/fxParts.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/selectionContext.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/partStyle.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/layerTargets.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/layers.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/stageDirect.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/mediaStyle.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/lookClip.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/fxTrack.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/keyframes.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/lookKits.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/kitBundle.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/projectStyle.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/projectTheme.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/textPick.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/hitPick.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/fxAuto.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/contrast.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/shellTheme.ts'))};`,
    `export { THEMES, THEME_GROUPS, themeAccents, themeSpec, glassStyleFor } from ${JSON.stringify(path.resolve('src/lib/themes.ts'))};`,
    `export { cardThemePalette } from ${JSON.stringify(path.resolve('src/lib/cardMotion.ts'))};`,
  ].join('\n'),
);
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const kit = await import(pathToFileURL(outfile).href);
const fx = kit;
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const near = (a, b, eps = 0.06) => Math.abs(a - b) <= eps;

/* ---------- ۱. ورود ---------- */
const slide = { enter: { fx: 'slide', dir: 'start', duration: 0.6, delay: 0 } };
const start = kit.kitPoseAt(slide, 0, 0, 6);
const mid = kit.kitPoseAt(slide, 0.3, 0, 6);
const done = kit.kitPoseAt(slide, 0.7, 0, 6);
add(
  'ورودِ «از پهلو» از جهتِ درست می‌آید و جا می‌نشیند',
  start.dx > 200 && mid.dx > 0 && mid.dx < start.dx && near(done.dx, 0) && near(start.alpha, 0) && near(done.alpha, 1),
  `dx: ${Math.round(start.dx)} → ${Math.round(mid.dx)} → ${Math.round(done.dx)}`,
);

const flipped = kit.kitPoseAt({ enter: { fx: 'flip', dir: 'down', duration: 0.5, delay: 0 } }, 0.1, 0, 6);
add('ورودِ «کارتی» با بُرشِ عمودی شروع می‌شود', flipped.squash < 0.6, `squash=${flipped.squash.toFixed(2)}`);

/* ---------- ۲. بازشدن ---------- */
const drawer = {
  enter: { fx: 'rise', dir: 'down', duration: 0.4, delay: 0 },
  open: { mode: 'unfold', duration: 0.6, delay: 0.1 },
};
const closed = kit.kitPoseAt(drawer, 0.45, 0, 6);
const opened = kit.kitPoseAt(drawer, 1.4, 0, 6);
add(
  'آیتمِ بسته، بسته است و بعد باز می‌شود',
  closed.squash < 0.25 && near(opened.squash, 1) && closed.reveal < 0.25 && near(opened.reveal, 1),
  `squash: ${closed.squash.toFixed(2)} → ${opened.squash.toFixed(2)}`,
);

const growStart = kit.kitPoseAt({ open: { mode: 'grow', duration: 0.5, delay: 0 } }, 0.05, 0, 6);
const growDone = kit.kitPoseAt({ open: { mode: 'grow', duration: 0.5, delay: 0 } }, 1.2, 0, 6);
add(
  'بازشدنِ «بزرگ‌شدن» روی اسکیل اثر می‌گذارد',
  growStart.scale < 0.6 && near(growDone.scale, 1),
  `scale: ${growStart.scale.toFixed(2)} → ${growDone.scale.toFixed(2)}`,
);

/* ---------- ۳. بسته‌شدن ---------- */
const withClose = { open: { mode: 'unfold', duration: 0.4, delay: 0 }, close: { mode: 'unfold', duration: 0.5, delay: 0.3 } };
const openNow = kit.kitPoseAt(withClose, 2, 0, 6);
const closing = kit.kitPoseAt(withClose, 5.6, 0, 6);
add(
  'بسته‌شدن پیش از پایانِ نمایش اجرا می‌شود',
  near(openNow.squash, 1) && closing.squash < 0.3,
  `squash: ${openNow.squash.toFixed(2)} → ${closing.squash.toFixed(2)}`,
);

/* ---------- ۴. خروج ---------- */
const withExit = { exit: { fx: 'fade', dir: 'end', duration: 0.5, delay: 0.2 } };
const beforeExit = kit.kitPoseAt(withExit, 4, 0, 6);
const afterExit = kit.kitPoseAt(withExit, 6, 0, 6);
add(
  'خروج در پایانِ نمایش اجرا می‌شود',
  near(beforeExit.alpha, 1) && afterExit.alpha < 0.08,
  `alpha: ${beforeExit.alpha.toFixed(2)} → ${afterExit.alpha.toFixed(2)}`,
);

/* ---------- ۵. بی‌کیت = خنثی ---------- */
const none = kit.kitPoseAt(null, 1, 0, 6);
add(
  'بدونِ کیت هیچ عددی عوض نمی‌شود',
  none.alpha === 1 && none.dx === 0 && none.scale === 1 && none.squash === 1 && !none.active,
);

/* ---------- ۶. نرمال‌سازی ---------- */
const junk = kit.normalizeItemKit([{ enter: { fx: 'nope' } }, 'x', null]);
add('کیتِ نامعتبر پاک می‌شود', junk === null);
const fixed = kit.normalizeItemKit([
  { enter: { fx: 'pop', dir: 'zigzag', duration: 99, delay: -4 }, open: { mode: 'off' } },
]);
add(
  'مقدارهای بیرون از بازه به بازهٔ مجاز برمی‌گردند',
  fixed && fixed[0].enter.dir === 'down' && fixed[0].enter.duration <= 2 && fixed[0].enter.delay === 0 && !fixed[0].open,
  fixed ? `dir=${fixed[0].enter.dir} · duration=${fixed[0].enter.duration}` : 'null',
);

const grown = kit.withItemKit({ itemKit: null }, 2, { enter: { fx: 'fade', dir: 'down', duration: 0.4, delay: 0 } }, 3);
add(
  'آرایهٔ کیت هم‌اندازهٔ آیتم‌ها می‌ماند',
  Array.isArray(grown.itemKit) && grown.itemKit.length === 3 && grown.itemKit[2] && !grown.itemKit[0],
  `${grown.itemKit?.length ?? 0} خانه`,
);
const cleared = kit.withItemKit(grown, 2, null, 3);
add('پاک‌کردنِ کیت، آرایه را خالی می‌کند', cleared.itemKit === null);

add(
  'خلاصهٔ کیت برای پنل خواناست',
  kit.kitSummary(drawer).includes('ورود') && kit.kitSummary(drawer).includes('باز') && kit.kitSummary(null).includes('بدون'),
  kit.kitSummary(drawer),
);

/* ---------- ۷. پشتهٔ افکت (۲٫۸٫۰) ---------- */
const fadeIn = { ...kit.DEFAULT_FX_LAYER, id: 'a', order: 0, kind: 'fade', mode: 'in', start: 0, duration: 1, amount: 1 };
const zoomIn = { ...kit.DEFAULT_FX_LAYER, id: 'b', order: 1, kind: 'zoom', mode: 'in', start: 0, duration: 1, amount: 1 };
const blurOut = { ...kit.DEFAULT_FX_LAYER, id: 'c', order: 2, kind: 'blur', mode: 'out', start: 2, duration: 1, amount: 1 };

add(
  'افکتِ «محوِ ورود» از صفر شروع می‌شود و کامل می‌شود',
  fx.composeFx([fadeIn], 0).alpha < 0.01 && near(fx.composeFx([fadeIn], 1).alpha, 1),
  `alpha: ${fx.composeFx([fadeIn], 0).alpha.toFixed(2)} → ${fx.composeFx([fadeIn], 1).alpha.toFixed(2)}`,
);

const stacked = fx.composeFx([fadeIn, zoomIn], 0.5);
add(
  'چند افکت روی هم سوار می‌شوند (هر تعداد)',
  stacked.alpha < 1 && stacked.scale < 1 && stacked.alpha > 0.4,
  `alpha=${stacked.alpha.toFixed(2)} · scale=${stacked.scale.toFixed(2)}`,
);

add(
  'افکتِ «بلورِ خروج» در پایان شدید می‌شود',
  fx.composeFx([blurOut], 0.5).blur < 0.5 && fx.composeFx([blurOut], 3).blur > 8,
  `blur: ${fx.composeFx([blurOut], 0.5).blur.toFixed(1)} → ${fx.composeFx([blurOut], 3).blur.toFixed(1)}px`,
);

const kb = [ { ...kit.DEFAULT_FX_LAYER, id: 'k', order: 0, kind: 'kenburns', mode: 'in', start: 0, duration: 4, amount: 0.8 } ];
add(
  'زومِ آرام (کن‌برنز) در کلِ مدت یکنواخت بزرگ می‌شود',
  near(fx.composeFx(kb, 0, 6).scale, 1) && fx.composeFx(kb, 6, 6).scale > 1.09,
  `scale: ${fx.composeFx(kb, 0, 6).scale.toFixed(2)} → ${fx.composeFx(kb, 6, 6).scale.toFixed(2)}`,
);

const order = fx.normalizeFxMap({
  'item:0': [
    { id: 'x', kind: 'fade', order: 5, start: 0, duration: 1, amount: 1, mode: 'in', dir: 'down', easing: 'smooth' },
    { id: 'y', kind: 'zoom', order: 1, start: 0, duration: 1, amount: 1, mode: 'in', dir: 'down', easing: 'smooth' },
  ],
});
add(
  'ترتیبِ افکت‌ها در ذخیره و بازخوانی حفظ می‌شود',
  order && order['item:0'][0].id === 'y' && order['item:0'][1].id === 'x',
  order ? order['item:0'].map((layer) => `${layer.id}:${layer.order}`).join(' · ') : 'null',
);

add(
  'افکتِ نامعتبر دور ریخته می‌شود',
  fx.normalizeFxMap({ 'scene': [{ kind: 'nope' }, null] }) === null &&
    fx.normalizeFxMap({ 'scene': [{ id: 'z', kind: 'blur', duration: 99, amount: 5 }] })['scene'][0].duration <= 6,
);

const scene0 = { fx: null };
const added = fx.withFxLayer(scene0, 'item:1', { ...fadeIn, id: 'q', order: 0 });
const moved = fx.moveFxLayer(fx.withFxLayer(added, 'item:1', { ...zoomIn, id: 'r', order: 1 }), 'item:1', 'r', -1);
const removed = fx.removeFxLayer(moved, 'item:1', 'q');
add(
  'افزودن، جابه‌جایی و حذفِ افکت روی همان قسمت کار می‌کند',
  added.fx['item:1'].length === 1 && moved.fx['item:1'][0].id === 'r' && removed.fx['item:1'].length === 1 && !removed.fx['item:0'],
  `${moved.fx['item:1'].map((layer) => layer.id).join(',')}`,
);

add(
  'خلاصهٔ پشته برای پنل خواناست',
  fx.fxSummary([fadeIn, zoomIn]).includes('محو') && fx.fxSummary([]).includes('بدون'),
  fx.fxSummary([fadeIn, zoomIn]),
);

/* ---------- ۸. هایلایت در پشته (۲٫۹٫۰) ---------- */
const hl = {
  ...kit.DEFAULT_FX_LAYER,
  id: 'h',
  order: 0,
  kind: 'highlight',
  mode: 'in',
  start: 0.2,
  duration: 0.6,
  amount: 0.5,
  dir: 'end',
  radius: 99,
  color: '#ffcc00',
};
const hlBefore = fx.composeFx([hl], 0.1);
const hlMid = fx.composeFx([hl], 0.5);
const hlDone = fx.composeFx([hl], 1);
add(
  'لایهٔ هایلایت پیش از شروع خالی است و بعد کشیده می‌شود',
  hlBefore.band && hlBefore.band.progress < 0.02 && hlMid.band.progress > 0.2 && hlDone.band.progress > 0.95,
  `progress: ${hlBefore.band.progress.toFixed(2)} → ${hlMid.band.progress.toFixed(2)} → ${hlDone.band.progress.toFixed(2)}`,
);
add(
  'رنگ و گردیِ نوار از خودِ لایه می‌آید و گردی سقف دارد',
  hlDone.band.color === '#ffcc00' && hlDone.band.radius <= 30 && hlDone.band.dir === 'end',
  `${hlDone.band.color} · radius=${hlDone.band.radius} · dir=${hlDone.band.dir}`,
);
add(
  'ارتفاعِ نوار جدا از شدت است و پیش‌فرض دقیقاً هم‌قدِ متن (۱)',
  near(hlDone.band.height, 1) && near(fx.composeFx([hl], 1).band.height, 1),
  `height=${hlDone.band.height.toFixed(2)}`,
);

const tallBand = { ...hl, height: 1.6, opacity: 0.55, radius: 0 };
const tallPose = fx.composeFx([tallBand], 1).band;
add(
  'ارتفاع، شفافیت و گردیِ گوشه از خودِ لایه می‌آید (نه عددِ ثابت)',
  near(tallPose.height, 1.6) && near(tallPose.opacity, 0.55) && tallPose.radius === 0,
  `height=${tallPose.height.toFixed(2)} · opacity=${tallPose.opacity.toFixed(2)} · radius=${tallPose.radius}`,
);

const clampedBand = fx.normalizeFxLayer({ kind: 'highlight', height: 9, opacity: 0, radius: 99 });
add(
  'ارتفاع/شفافیت/گردی در بازهٔ مجاز نگه داشته می‌شوند',
  near(clampedBand.height, 2) && near(clampedBand.opacity, 0.05) && clampedBand.radius === 30,
  `height=${clampedBand.height} · opacity=${clampedBand.opacity} · radius=${clampedBand.radius}`,
);
add(
  'افکتِ بی‌هایلایت نوار نمی‌سازد',
  fx.composeFx([fadeIn], 1).band === null,
);

/* ---------- ۹. کلیدِ قسمت‌ها ---------- */
const multi = fx.normalizeFxMap({
  scene: [{ id: 's', kind: 'fade', mode: 'in', start: 0, duration: 1, amount: 1, dir: 'down', easing: 'smooth' }],
  'item:0': [{ id: 'i', kind: 'zoom', mode: 'in', start: 0, duration: 1, amount: 1, dir: 'down', easing: 'smooth' }],
  'overlay:ovl-1': [{ id: 'o', kind: 'blur', mode: 'out', start: 1, duration: 1, amount: 1, dir: 'down', easing: 'smooth' }],
});
add(
  'پشته برای صحنه، آیتم و المانِ رویدادی جدا نگه داشته می‌شود',
  multi && Object.keys(multi).length === 3 && multi['overlay:ovl-1'][0].kind === 'blur',
  multi ? Object.keys(multi).join(' · ') : 'null',
);

/* ---------- ۱۰. کتابخانهٔ کیت (۲٫۱۰٫۰) ---------- */
const kits = kit.BUILTIN_FX_KITS;
add(
  'کتابخانهٔ کیت دست‌کم ۱۰ ابزارِ آماده دارد و همهٔ لایه‌هایش معتبرند',
  kits.length >= 10 &&
    kits.every(
      (entry) => entry.layers.length > 0 && entry.layers.every((layer) => kit.isFxKind(layer.kind)),
    ),
  `${kits.length} کیت · ${kits.reduce((sum, entry) => sum + entry.layers.length, 0)} لایه`,
);

const enterKits = kit.filterFxKits(kits, 'enter');
const highlightKits = kit.filterFxKits(kits, 'highlight');
const zoomSearch = kit.filterFxKits(kits, null, 'زوم');
add(
  'صافیِ برچسب و جست‌وجو فقط ابزارهای مرتبط را نگه می‌دارد',
  enterKits.length >= 3 &&
    enterKits.every((entry) => entry.tags.includes('enter')) &&
    highlightKits.length >= 2 &&
    zoomSearch.length >= 2,
  `ورود=${enterKits.length} · هایلایت=${highlightKits.length} · «زوم»=${zoomSearch.length}`,
);

const kitStack = kit.kitLayers(kits[0]);
const kitStackAgain = kit.kitLayers(kits[0]);
add(
  'هر درج شناسهٔ تازه می‌سازد، پس دو درج دو پشتهٔ مستقل است',
  kitStack.length === kits[0].layers.length &&
    kitStack.every((layer, index) => layer.id !== kitStackAgain[index].id) &&
    new Set(kitStack.map((layer) => layer.id)).size === kitStack.length,
  `${kitStack.length} لایه · ${kitStack.map((layer) => layer.id).join(',')}`,
);

const kitScene = { fx: { 'item:0': [{ ...fadeIn, id: 'old', order: 0 }] } };
const appended = kit.applyKitToTarget(kitScene, 'item:0', kits[3]);
const replaced = kit.applyKitToTarget(kitScene, 'item:0', kits[3], 'replace');
const untouched = kit.applyKitToTarget(kitScene, 'item:1', kits[3]);
add(
  'درجِ کیت هم «افزودن» دارد هم «جایگزینی»، و بقیهٔ قسمت‌ها دست‌نخورده می‌مانند',
  appended.fx['item:0'].length === 1 + kits[3].layers.length &&
    appended.fx['item:0'][0].id === 'old' &&
    replaced.fx['item:0'].length === kits[3].layers.length &&
    replaced.fx['item:0'][0].id !== 'old' &&
    untouched.fx['item:0'].length === 1 &&
    untouched.fx['item:1'].length === kits[3].layers.length,
  `افزودن=${appended.fx['item:0'].length} · جایگزینی=${replaced.fx['item:0'].length}`,
);

const spreadScene = kit.applyKitToTargets({ fx: null }, ['item:0', 'item:1', 'item:2'], kits[0]);
add(
  'یک کیت روی چند قسمتِ صحنه با هم می‌نشیند (درجِ گروهی)',
  Object.keys(spreadScene.fx).length === 3 &&
    ['item:0', 'item:1', 'item:2'].every((key) => spreadScene.fx[key].length === kits[0].layers.length) &&
    spreadScene.fx['item:0'][0].id !== spreadScene.fx['item:1'][0].id,
  `${Object.keys(spreadScene.fx).join(' · ')}`,
);

const mine = kit.makeUserKit('کیتِ من', kitStack, 'ساخته‌شده از پشتهٔ همین قسمت');
const myTags = kit.guessTags(kitStack);
add(
  'پشتهٔ هر قسمت با یک نام به کیتِ کتابخانه تبدیل می‌شود و برچسبِ خودکار می‌گیرد',
  mine !== null &&
    mine.name === 'کیتِ من' &&
    mine.layers.length === kitStack.length &&
    mine.layers.every((layer) => !('id' in layer) && !('order' in layer)) &&
    myTags.includes('enter') &&
    myTags.includes('zoom'),
  mine ? `${mine.name} · ${myTags.join(',')}` : 'null',
);

const kept = kit.normalizeUserKits([
  mine,
  { id: mine.id, name: 'تکراری', layers: mine.layers },
  { name: 'بی‌لایه', layers: [] },
  { name: '', layers: mine.layers },
  'x',
  { name: 'خراب', layers: [{ kind: 'nope' }] },
]);
add(
  'کیت‌های ذخیره‌شده سالم‌سازی می‌شوند: تکراری، بی‌لایه و نامعتبر حذف',
  kept.length === 1 && kept[0].id === mine.id && kit.makeUserKit('', kitStack) === null,
  `${kept.length} کیتِ سالم`,
);

/* ---------- ۱۱. قسمت‌های متنیِ قابلِ انتخاب (۲٫۱۱٫۰) ---------- */
add(
  'هایلایت روی «متنِ عنوان» و «متنِ زیرعنوان» جدا نگه داشته می‌شود',
  fx.fxPoseFor({ fx: { heading: [hl] } }, 'heading', 1).band !== null &&
    fx.fxPoseFor({ fx: { heading: [hl] } }, 'subtitle', 1).band === null,
  'heading ✓ · subtitle خالی',
);

const titleKey = kit.itemTitleKey(2);
add(
  'کلیدِ متنِ عنوانِ هر کارت ساخته و خوانده می‌شود',
  titleKey === 'item:2:title' && kit.isItemTitleKey(titleKey) && !kit.isItemTitleKey('item:2'),
  titleKey,
);

add(
  'انتخابِ روی بوم به کلیدِ قسمت ترجمه می‌شود (کارت، عنوان، زیرعنوان)',
  kit.stageTargetFromSelection('item-3') === 'item:3' &&
    kit.stageTargetFromSelection('heading') === 'heading' &&
    kit.stageTargetFromSelection('subtitle') === 'subtitle' &&
    kit.stageTargetFromSelection('scene') === 'scene' &&
    kit.stageTargetFromSelection('چیزِ-ناشناس') === null &&
    kit.stageTargetFromSelection(null) === null,
  'item-3 → item:3',
);

add(
  'برچسبِ قسمت‌ها و گروهِ متن با کلیدها هم‌خوان است',
  kit.fxTargetLabel('heading') === 'متنِ عنوان' &&
    kit.fxTargetLabel('item:0:title').includes('عنوانِ') &&
    kit.fxTargetGroup('subtitle') === 'text' &&
    kit.fxTargetGroup('item:1:title') === 'text' &&
    kit.fxTargetGroup('item:1') === 'item' &&
    kit.fxTargetGroup('overlay:o1') === 'overlay' &&
    kit.fxTargetGroup('scene') === 'scene',
  `${kit.fxTargetLabel('item:0:title')} · ${kit.fxTargetGroup('item:0:title')}`,
);

add(
  'متن‌های داخلِ آیتم فقط در صحنه‌هایی که واقعاً چنین متنی دارند پیشنهاد می‌شوند',
  kit.supportsItemTitleText('bullets') &&
    kit.supportsItemTitleText('stats') &&
    kit.supportsItemTitleText('table') &&
    !kit.supportsItemTitleText('chart'),
  'bullets ✓ · stats ✓ · table ✓ · chart ✗',
);

/* ---------- ۱۲. ردیفِ جدول (۲٫۱۲٫۰) ---------- */
const tableScene = {
  fx: {
    'item:2': [hl],
    'item:2:title': [hl],
  },
};
add(
  'ردیفِ جدول هم نوارِ کادری دارد هم نوارِ متنِ خانهٔ اول، و بقیهٔ ردیف‌ها خالی‌اند',
  fx.fxPoseFor(tableScene, 'item:2', 1).band !== null &&
    fx.fxPoseFor(tableScene, 'item:2:title', 1).band !== null &&
    fx.fxPoseFor(tableScene, 'item:3', 1).band === null &&
    kit.fxTargetLabel('item:2:title') === 'عنوانِ کارتِ 3',
  'item:2 ✓ · item:2:title ✓ · item:3 خالی',
);

/* ---------- ۱۳. تنظیماتِ همین انتخاب (۲٫۱۳٫۰) ---------- */
const bulletScene = {
  id: 'sc1',
  kind: 'bullets',
  duration: 6,
  title: 'عنوانِ صحنه',
  subtitle: 'زیرعنوان',
  accent: '#38e8c8',
  bullets: [
    { text: 'موردِ اول' },
    { text: 'موردِ دوم' },
  ],
};

const headingCtx = kit.selectionContext(bulletScene, ['heading']);
add(
  'انتخابِ عنوان، پنلِ متن + افکت را باز می‌کند (و نه چیزِ دیگر)',
  headingCtx &&
    headingCtx.kind === 'text' &&
    headingCtx.key === 'heading' &&
    headingCtx.groups.includes('text') &&
    headingCtx.groups.includes('fx') &&
    !headingCtx.groups.includes('layout') &&
    headingCtx.textTargetId === 'heading',
  headingCtx ? `${headingCtx.label} · ${headingCtx.groups.join('+')}` : 'null',
);

const itemCtx = kit.selectionContext(bulletScene, ['item-1']);
add(
  'انتخابِ کارت، تبِ «متن/افکت/جا و اندازه» را با کلیدِ همان کارت می‌دهد',
  itemCtx &&
    itemCtx.kind === 'item' &&
    itemCtx.key === 'item:1' &&
    itemCtx.itemIndex === 1 &&
    itemCtx.groups.join('+') === 'text+fx+layout' &&
    kit.textKeyFor(itemCtx, bulletScene) === 'item:1:title',
  itemCtx ? `${itemCtx.key} · ${itemCtx.groups.join('+')}` : 'null',
);

add(
  'بی‌انتخابی و شناسهٔ ناشناس، پنلِ کاملِ صحنه را برمی‌گرداند (null)',
  kit.selectionContext(bulletScene, []) === null &&
    kit.selectionContext(bulletScene, ['چیزِ-ناشناس']) === null,
  'null',
);

add(
  'انتخابِ المانِ رویدادی، دستهٔ متن ندارد ولی افکت و جا دارد',
  (() => {
    const withOverlay = {
      ...bulletScene,
      overlays: [{ id: 'ov1', kind: 'callout', title: 'کالاوت', x: 0.3, y: 0.4 }],
    };
    const ctx = kit.selectionContext(withOverlay, ['overlay:ov1']);
    return ctx && ctx.kind === 'overlay' && ctx.groups.join('+') === 'fx+layout';
  })(),
  'fx+layout',
);

/* ---------- ۱۴. استایلِ هر قسمتِ متنی (۲٫۱۴٫۰) ---------- */
add(
  'فقط قسمت‌های متنی استایل می‌گیرند (عنوان، زیرعنوان، متنِ کارت)',
  kit.isStyleablePart('heading') &&
    kit.isStyleablePart('subtitle') &&
    kit.isStyleablePart('item:0:title') &&
    !kit.isStyleablePart('item:0') &&
    !kit.isStyleablePart('overlay:o1') &&
    !kit.isStyleablePart('scene'),
  'heading ✓ · item:0:title ✓ · item:0 ✗',
);

const wild = kit.normalizePartStyle({ scale: 9, color: '#ff0000', weight: 950 });
const tiny = kit.normalizePartStyle({ scale: 0.1, weight: 410 });
add(
  'اندازه و وزنِ قلم در بازهٔ مجاز جمع می‌شوند (نه هر عددی)',
  near(wild.scale, 1.8) &&
    near(tiny.scale, 0.6) &&
    wild.weight === 800 &&
    tiny.weight === 400 &&
    wild.color === '#ff0000',
  `scale=${wild.scale} / ${tiny.scale} · weight=${wild.weight} / ${tiny.weight}`,
);

add(
  'استایلِ خالی یا بی‌محتوا ذخیره نمی‌شود',
  kit.normalizePartStyle({}) === null &&
    kit.normalizePartStyle({ color: '   ' }) === null &&
    kit.normalizePartStyle('x') === null &&
    kit.normalizePartStyleMap({ 'heading': {}, 'چیزِ-نامعتبر': { scale: 1.2 } }) === null,
  'null',
);

const styled = kit.withPartStyle({ partStyle: null }, 'heading', { scale: 1.2 });
const mergedStyle = kit.withPartStyle(styled, 'heading', { color: '#ffd166' });
const styleCleared = kit.withPartStyle(mergedStyle, 'heading', null);
add(
  'نوشتن/ادغام/پاک‌کردنِ استایلِ یک قسمت، بقیهٔ نقشه را دست نمی‌زند',
  near(mergedStyle.partStyle.heading.scale, 1.2) &&
    mergedStyle.partStyle.heading.color === '#ffd166' &&
    styleCleared.partStyle === null,
  JSON.stringify(mergedStyle.partStyle),
);

const twoStyled = kit.withPartStyle(
  kit.withPartStyle({ partStyle: null }, 'heading', { scale: 1.1 }),
  'item:1:title',
  { color: '#9be7d8' },
);
const trimmed = kit.withPartStyle(twoStyled, 'heading', null);
add(
  'با پاک‌کردنِ یک قسمت، استایلِ قسمتِ دیگر می‌ماند',
  Object.keys(twoStyled.partStyle).length === 2 &&
    Object.keys(trimmed.partStyle).length === 1 &&
    trimmed.partStyle['item:1:title'].color === '#9be7d8' &&
    Object.keys(kit.partStyleOf(trimmed.partStyle, 'heading')).length === 0,
  Object.keys(trimmed.partStyle).join(' · '),
);

/* ---------- ۱۵. زیرنویس + پرشِ زمان از تایم‌لاین (۲٫۱۵٫۰) ---------- */
const narrated = {
  ...bulletScene,
  narration: 'جملهٔ اول. جملهٔ دوم!',
};
const layerIds = kit.sceneLayers(narrated).map((layer) => layer.id);
add(
  'کادرِ زیرنویس ردیفِ خودش را در تایم‌لاین دارد (و بی‌نریشن ندارد)',
  layerIds.includes('caption') &&
    !kit.sceneLayers({ ...narrated, narration: '' }).some((layer) => layer.id === 'caption'),
  layerIds.join(' · '),
);

const captionCtx = kit.selectionContext(narrated, ['caption']);
add(
  'انتخابِ زیرنویس، تنظیماتِ متن + افکتِ خودش را باز می‌کند',
  captionCtx &&
    captionCtx.kind === 'text' &&
    captionCtx.key === 'caption' &&
    captionCtx.groups.join('+') === 'text+fx' &&
    kit.isStyleablePart('caption') &&
    fx.fxPoseFor({ fx: { caption: [hl] } }, 'caption', 1).band !== null,
  captionCtx ? captionCtx.detail : 'null',
);

add(
  'شناسهٔ لایه‌های تایم‌لاین به کلیدِ قسمت ترجمه می‌شوند',
  kit.layerIdToTarget('item-2') === 'item:2' &&
    kit.layerIdToTarget('overlay-3') === 'overlay:3' &&
    kit.layerIdToTarget('caption') === 'caption' &&
    kit.layerIdToTarget('heading') === 'heading' &&
    kit.layerIdToTarget('stage') === 'scene' &&
    kit.layerIdToTarget('media') === 'media',
  'item-2 → item:2 · overlay-3 → overlay:3',
);

const itemOneStart = kit.sceneLayers(narrated).find((layer) => layer.id === 'item-1')?.start ?? 0;
const reveal = kit.revealForLayer(narrated, 'item-1');
const captionReveal = kit.revealForLayer(narrated, 'caption');
const late = kit.revealForLayer({ ...narrated, duration: 1 }, 'item-1');
add(
  'کلیکِ لایه، زمانِ پرش را می‌دهد: شروعِ همان لایه + کمی جلوتر (و هرگز بیرونِ صحنه)',
  reveal &&
    reveal.key === 'item:1' &&
    near(reveal.time, Math.min(5.95, itemOneStart + 0.2)) &&
    captionReveal &&
    captionReveal.key === 'caption' &&
    late &&
    late.time <= 0.95 &&
    kit.revealForLayer(narrated, 'چیزِ-ناشناس') === null,
  reveal ? `${reveal.key} → ${reveal.time}s · caption → ${captionReveal.time}s` : 'null',
);

add(
  'انتخابِ شناسهٔ لایهٔ المان هم تنظیماتِ درست را می‌دهد',
  (() => {
    const withOverlay = {
      ...narrated,
      overlays: [{ id: '7', kind: 'callout', title: 'کالاوت', x: 0.2, y: 0.3 }],
    };
    const ctx = kit.selectionContext(withOverlay, ['overlay-7']);
    return Boolean(ctx && ctx.kind === 'overlay' && ctx.key === 'overlay:7');
  })(),
  'overlay-7 → overlay:7',
);

/* ---------- ۱۶. ظاهرِ تصویر (۲٫۱۶٫۰) ---------- */
const mediaDirty = kit.normalizeMediaStyle({ radius: 99, blur: -3, dim: 4 });
add(
  'گردی/محو/تیرگیِ تصویر در بازهٔ مجاز جمع می‌شوند',
  mediaDirty.radius === 40 && mediaDirty.blur === 0 && mediaDirty.dim === 0.7,
  JSON.stringify(mediaDirty),
);

const mediaDefault = kit.mediaFrameStyle(null);
add(
  'بی‌تنظیم، تصویر همان ظاهرِ قبلی را می‌گیرد (گردی ۲۲، بی‌محو، بی‌تیرگی)',
  mediaDefault.radius === 22 && mediaDefault.blur === 0 && mediaDefault.dim === 0,
  JSON.stringify(mediaDefault),
);

const styledMedia = kit.withMediaStyle({ mediaStyle: null }, { radius: 6 });
const mergedMedia = kit.withMediaStyle(styledMedia, { dim: 0.2 });
add(
  'نوشتن و ادغامِ ظاهرِ تصویر روی خودِ صحنه می‌نشیند و پاک‌شدنش null می‌دهد',
  styledMedia.mediaStyle.radius === 6 &&
    mergedMedia.mediaStyle.radius === 6 &&
    near(mergedMedia.mediaStyle.dim, 0.2) &&
    kit.withMediaStyle(mergedMedia, null).mediaStyle === null,
  JSON.stringify(mergedMedia.mediaStyle),
);

add(
  '«تصویر انتخاب شد» فقط در صحنه‌هایی که تصویر دارند پیشنهاد می‌شود',
  kit.sceneHasImage({ kind: 'gallery', gallery: { mediaIds: ['a'] } }) &&
    kit.sceneHasImage({ kind: 'highlight', highlight: { mediaId: 'a' } }) &&
    !kit.sceneHasImage({ kind: 'bullets', bullets: [] }) &&
    kit.layerIdToTarget('media') === 'media',
  'gallery ✓ · highlight ✓ · bullets ✗',
);

const mediaCtx = kit.selectionContext(
  { ...narrated, kind: 'highlight', highlight: { mediaId: 'a' } },
  ['media'],
);
add(
  'انتخابِ تصویر، تبِ «تصویر» و افکت را باز می‌کند (نه متن/چیدمان)',
  mediaCtx && mediaCtx.kind === 'media' && mediaCtx.groups.join('+') === 'image+fx',
  mediaCtx ? mediaCtx.groups.join('+') : 'null',
);

/* ---------- ۱۷. انتخابِ چندگانه (۲٫۱۷٫۰) ---------- */
const multiCtx = kit.selectionContext(narrated, ['item-0', 'item-1']);
add(
  'Shift+کلیک روی دو کارت، یک پنلِ «چند مورد» می‌سازد با هر دو کلید',
  multiCtx &&
    multiCtx.kind === 'multi' &&
    multiCtx.key === kit.MULTI_SELECTION_KEY &&
    multiCtx.keys.join(' · ') === 'item:0 · item:1' &&
    multiCtx.labels.length === 2,
  multiCtx ? multiCtx.keys.join(' · ') : 'null',
);

add(
  'استایلِ چندگانه روی متنِ هر مورد می‌نشیند، نه روی کلِ کارت',
  multiCtx && multiCtx.styleKeys.join(' · ') === 'item:0:title · item:1:title',
  multiCtx ? multiCtx.styleKeys.join(' · ') : 'null',
);

const manyStyled = kit.withPartStyleMany(narrated, multiCtx.styleKeys, { scale: 1.3 });
add(
  'یک اسلایدر، همهٔ متن‌های انتخاب‌شده را با هم عوض می‌کند',
  kit.partStyleOf(manyStyled.partStyle, 'item:0:title').scale === 1.3 &&
    kit.partStyleOf(manyStyled.partStyle, 'item:1:title').scale === 1.3 &&
    kit.withPartStyleMany(manyStyled, multiCtx.styleKeys, null).partStyle === null,
  'scale=1.3 روی هر دو · پاک‌کردن = null',
);

const mixed = kit.selectionContext(
  { ...narrated, overlays: [{ id: '1', kind: 'callout', title: 'کالاوت', x: 0.2, y: 0.3 }] },
  ['heading', 'overlay-1'],
);
add(
  'گروه‌های مشترک فقط می‌مانند (متن + المان = فقط افکت، نه متن/چیدمان)',
  mixed && mixed.kind === 'multi' && mixed.groups.join('+') === 'fx',
  mixed ? mixed.groups.join('+') : 'null',
);

const withOverlays = {
  ...narrated,
  overlays: [{ id: '1', kind: 'callout', title: 'کالاوت', x: 0.2, y: 0.3 }],
};
const beforeFx = kit.applyKitToTargets(withOverlays, ['item:0', 'item:1'], kit.BUILTIN_FX_KITS[0], 'append');
add(
  'یک کیت روی چند قسمت با هم می‌نشیند و با هم پاک می‌شود',
  kit.fxLayersFor(beforeFx, 'item:0').length > 0 &&
    kit.fxLayersFor(beforeFx, 'item:1').length > 0 &&
    kit.clearFxTargets(beforeFx, ['item:0', 'item:1']).fx == null,
  `${kit.BUILTIN_FX_KITS[0].name} → item:0 + item:1`,
);

add(
  'انتخابِ سه‌تایی هم بی‌خطا جمع می‌شود و تک‌تایی همان پنلِ تک است',
  (() => {
    const three = kit.selectionContext(narrated, ['heading', 'subtitle', 'item-0']);
    const one = kit.selectionContext(narrated, ['heading']);
    return (
      three &&
      three.keys.length === 3 &&
      one &&
      one.kind === 'text'
    );
  })(),
  '۳ کلید · تک‌تایی = text',
);

/* ---------- ۱۸. کپی/چسباندنِ ظاهر (۲٫۱۸٫۰) ---------- */
const lookSource = kit.withPartStyle(
  kit.applyKitToTargets(narrated, ['item:0'], kit.BUILTIN_FX_KITS[0], 'append'),
  'item:0:title',
  { scale: 1.25, color: '#ffd166', weight: 800 },
);
const look = kit.captureLook(lookSource, 'item:0', 'item:0:title', 'کارتِ ۱');
add(
  'کپیِ ظاهر، استایل و افکت‌ها را با هم برمی‌دارد',
  look &&
    look.partStyle.scale === 1.25 &&
    look.partStyle.color === '#ffd166' &&
    look.fx.length === kit.fxLayersFor(lookSource, 'item:0').length,
  kit.describeLook(look),
);

const pasted = kit.applyLook(narrated, { keys: ['item:1'], styleKeys: ['item:1:title'] }, look, 'replace');
add(
  'ظاهرِ کپی‌شده روی موردِ دیگر می‌نشیند (نه روی منبع)',
  kit.partStyleOf(pasted.partStyle, 'item:1:title').scale === 1.25 &&
    kit.fxLayersFor(pasted, 'item:1').length === look.fx.length &&
    kit.partStyleOf(pasted.partStyle, 'item:0:title').scale === undefined,
  'item:1:title ← ۱٫۲۵',
);

const many = kit.applyLook(
  kit.applyKitToTargets(narrated, ['item:2'], kit.BUILTIN_FX_KITS[0], 'append'),
  { keys: ['item:0', 'item:1', 'item:2'], styleKeys: ['item:0:title', 'item:1:title'] },
  look,
  'replace',
);
add(
  'چسباندن روی چند مورد: افکت‌ها جایگزین و استایل روی هر دو متن',
  kit.fxLayersFor(many, 'item:2').length === look.fx.length &&
    kit.fxLayersFor(many, 'item:0').length === look.fx.length &&
    kit.partStyleOf(many.partStyle, 'item:0:title').weight === 800 &&
    kit.partStyleOf(many.partStyle, 'item:1:title').weight === 800,
  '۳ مورد · جایگزینی',
);

const appendedLook = kit.applyLook(
  kit.applyKitToTargets(narrated, ['item:0'], kit.BUILTIN_FX_KITS[0], 'append'),
  { keys: ['item:0'] },
  look,
  'append',
);
add(
  '«افزودن» روی افکت‌های قبلی اضافه می‌کند و «همان ظاهر» جایگزین',
  kit.fxLayersFor(appendedLook, 'item:0').length > look.fx.length,
  `${kit.fxLayersFor(appendedLook, 'item:0').length} لایه پس از افزودن`,
);

const mediaLook = kit.captureLook(
  { ...narrated, mediaStyle: { radius: 4, blur: 3, dim: 0.3 } },
  'media',
  null,
  'تصویر',
);
const mediaPasted = kit.applyLook(narrated, { keys: ['media'], media: true }, mediaLook, 'replace');
add(
  'قابِ تصویر هم کپی می‌شود، ولی فقط روی هدفِ تصویر',
  mediaPasted.mediaStyle.radius === 4 &&
    kit.applyLook(narrated, { keys: ['item:0'] }, mediaLook, 'replace').mediaStyle == null,
  'گردی ۴ · blur ۳',
);

add(
  'کلیپ‌بوردِ خالی/خراب پنل را نمی‌شکند',
  kit.lookIsEmpty(kit.normalizeLookClip(null)) &&
    kit.normalizeLookClip({ v: 2, fx: [] }) === null &&
    kit.describeLook(null) === 'چیزی کپی نشده',
  'null · نسخهٔ ناشناس → null',
);

/* ---------- ۱۹. پیش‌نمایشِ تک‌انیمیشن (۲٫۱۹٫۰) ---------- */
const previewStack = kit.applyKitToTargets(
  kit.applyKitToTargets(narrated, ['item:0'], kit.BUILTIN_FX_KITS[0], 'append'),
  ['item:0'],
  kit.BUILTIN_FX_KITS[1],
  'append',
);
const stackAll = kit.fxLayersFor(previewStack, 'item:0');
const onlyFirst = stackAll.filter((layer) => layer.id === stackAll[0]?.id);
const probe = Math.max(...stackAll.map((layer) => layer.start)) + 0.12;
const poseAll = kit.composeFx(stackAll, probe);
const poseOne = kit.composeFx(onlyFirst, probe);
add(
  'پیش‌نمایشِ یک انیمیشن فقط همان لایه را می‌خواند (نه کلِ پشته)',
  stackAll.length > 1 &&
    onlyFirst.length === 1 &&
    JSON.stringify(poseAll) !== JSON.stringify(poseOne),
  `کل ${stackAll.length} لایه vs تک لایه · t=${probe.toFixed(2)}`,
);

const kitAsLayers = kit
  .kitLayers(kit.BUILTIN_FX_KITS[0])
  .map((layer, index) => kit.normalizeFxLayer({ ...layer, id: `preview-${index}` }, index))
  .filter(Boolean);
add(
  'کیت پیش از درج هم قابلِ پیش‌نمایش است (لایه‌هایش معتبر می‌شوند)',
  kitAsLayers.length === kit.BUILTIN_FX_KITS[0].layers.length &&
    kitAsLayers.every((layer) => typeof layer.id === 'string'),
  `${kit.BUILTIN_FX_KITS[0].name} → ${kitAsLayers.length} لایه`,
);

add(
  'شدت/زمانِ پیش‌نمایش از خودِ لایه می‌آید (تک‌لایه = همان انیمیشنِ واقعی)',
  (() => {
    const layer = stackAll[0];
    const pose = kit.composeFx([layer], layer.start + layer.duration / 2);
    return Number.isFinite(pose.alpha) && layer.duration > 0;
  })(),
  'α متناهی',
);

/* ---------- ۲۰. تایم‌لاینِ کوچکِ هر انیمیشن (۲٫۲۰٫۰) ---------- */
const trackSpan = kit.fxTrackSpan(
  [
    { start: 0, duration: 0.6 },
    { start: 2.4, duration: 0.8 },
  ],
  6,
);
add(
  'محورِ نوار به بلندترین انیمیشن/مدتِ صحنه کشیده می‌شود (نه کوتاه‌تر)',
  trackSpan >= 3.2,
  `span=${trackSpan}s`,
);

const m1 = kit.fxTrackMetrics({ start: 1.2, duration: 0.6 }, 6);
add(
  'جای نوار با درصدِ درست روی محور می‌نشیند',
  Math.abs(m1.left - 20) < 0.01 && Math.abs(m1.width - 10) < 0.01,
  `left=${m1.left.toFixed(1)}% width=${m1.width.toFixed(1)}%`,
);

add(
  'کشیدنِ بدنه شروع را جابه‌جا می‌کند، ولی از انتهای محور بیرون نمی‌زند',
  kit.dragFxStart({ start: 0, duration: 1 }, 0.5, 6) === 3 &&
    kit.dragFxStart({ start: 5.5, duration: 0.6 }, 0.5, 6) <= 5.4 &&
    kit.dragFxStart({ start: 0.3, duration: 0.6 }, -0.5, 6) === 0,
  '۰٫۵→۳ · سقف ۵٫۴ · کف ۰',
);

add(
  'کشیدنِ لبهٔ راست مدت را عوض می‌کند و به کف/سقفِ رسمی می‌رسد',
  kit.dragFxDuration({ start: 0, duration: 0.6 }, 0.1, 6) === 1.2 &&
    kit.dragFxDuration({ start: 0, duration: 0.2 }, -0.5, 6) === 0.15 &&
    kit.dragFxDuration({ start: 5.5, duration: 0.3 }, 0.5, 6) <= 0.6,
  'کف ۰٫۱۵ · سقف = فضای باقی‌مانده',
);

add(
  'همهٔ عددهای نوار روی گامِ ۰٫۰۵ گرد می‌شوند (هم‌خوان با پنل)',
  [kit.dragFxStart({ start: 0, duration: 1 }, 0.123, 6), kit.dragFxDuration({ start: 0, duration: 1 }, 0.077, 6)].every(
    (value) => Math.abs(value * 20 - Math.round(value * 20)) < 1e-6,
  ) && kit.fxTrackLabel({ start: 1.2, duration: 0.6 }) === 'از ۱٫۲ · ۰٫۶ ثانیه',
  kit.fxTrackLabel({ start: 1.2, duration: 0.6 }),
);

/* ---------- ۲۱. نمای هم‌زمانِ انیمیشن‌ها (۲٫۲۱٫۰) ---------- */
add(
  'هم‌پوشانیِ انیمیشن‌ها شمرده می‌شود (چیزی که در تک‌نواری دیده نمی‌شد)',
  kit.fxOverlapCount([
    { start: 0, duration: 1 },
    { start: 0.5, duration: 1 },
  ]) === 1 &&
    kit.fxOverlapCount([
      { start: 0, duration: 0.5 },
      { start: 1, duration: 0.5 },
    ]) === 0 &&
    kit.fxOverlapCount([
      { start: 0, duration: 1 },
      { start: 0.5, duration: 1 },
      { start: 0.8, duration: 0.4 },
    ]) === 3,
  '۲ لایه = ۱ · بی‌هم‌پوشانی = ۰ · ۳ لایه = ۳',
);

add(
  'نشانه‌های محور (۰، میانه، انتها) با گامِ رسمی گرد می‌شوند',
  kit.fxTimelineTicks(6).join(' · ') === '0 · 3 · 6' &&
    kit.fxTimelineTicks(0.2).join(' · ') === '0 · 0.3 · 0.6',
  kit.fxTimelineTicks(6).join(' · '),
);

add(
  'نوارهای نمای هم‌زمان همان ریاضیِ نوارِ تک‌نواری را دارند (یک منبعِ حقیقت)',
  (() => {
    const span = kit.fxTrackSpan(
      [
        { start: 0, duration: 0.6 },
        { start: 1.5, duration: 0.9 },
      ],
      4,
    );
    const a = kit.fxTrackMetrics({ start: 0, duration: 0.6 }, span);
    const b = kit.fxTrackMetrics({ start: 1.5, duration: 0.9 }, span);
    return a.left === 0 && b.left > a.left && b.width > a.width && span >= 4;
  })(),
  'ستونِ دوم جلوتر و بلندتر',
);

/* ---------- ۲۲. خطِ زمانِ نمای هم‌زمان (۲٫۲۲٫۰) ---------- */
const itemOneLayer = kit.sceneLayers(narrated).find((layer) => layer.id === 'item-1');
add(
  'کلیدِ قسمت → زمانِ شروعِ همان لایه (برای scrub دقیق)',
  kit.targetStartTime(narrated, 'scene') === 0 &&
    near(kit.targetStartTime(narrated, 'item:1'), itemOneLayer?.start ?? -1) &&
    near(kit.targetStartTime(narrated, 'caption'), 0.5),
  `item:1 → ${kit.targetStartTime(narrated, 'item:1')}s · caption → ${kit.targetStartTime(narrated, 'caption')}s`,
);

add(
  'قسمتِ ناشناس زمانِ صفر می‌دهد (scrub نمی‌شکند)',
  kit.targetStartTime(narrated, 'item:99') === 0 && kit.targetStartTime(narrated, null) === 0,
  'item:99 → ۰',
);

add(
  'زمانِ scrub با نسبتِ محور جمع می‌شود و از span بیرون نمی‌زند',
  (() => {
    const span = kit.fxTrackSpan(kit.fxLayersFor(narrated, 'item:1'), narrated.duration);
    const at = (ratio) => Math.min(span, Math.max(0, ratio * span));
    return near(at(0.5), span / 2) && at(-1) === 0 && at(2) === span;
  })(),
  'نسبت ۰٫۵ = میانه',
);

/* ---------- ۲۳. فریم‌های کلیدی (۲٫۲۳٫۰) ---------- */
add(
  'سه فریمِ پیشنهادی = شروع، میانه، انتهای محور',
  kit.keyframeTimes(6).join(' · ') === '0 · 3 · 6',
  kit.keyframeTimes(6).join(' · '),
);

add(
  'محورِ کوتاه، فریمِ تکراری نشان نمی‌دهد',
  (() => {
    const times = kit.keyframeTimes(0.3);
    return times.length < 4 && new Set(times).size === times.length;
  })(),
  kit.keyframeTimes(0.3).join(' · '),
);

add(
  'لحظهٔ شروعِ هر انیمیشن هم می‌تواند فریم بگیرد (بی‌تکرار و مرتب)',
  kit.keyframeTimesForLayers([
    { start: 1.2, duration: 0.6 },
    { start: 0, duration: 0.4 },
    { start: 1.2, duration: 0.3 },
  ]).join(' · ') === '0 · 1.2' && kit.keyframeTimesForLayers([]).join(' · ') === '0',
  '0 · 1.2',
);

add(
  'برچسبِ فریم با ثانیهٔ گردشده و رقمِ فارسی نوشته می‌شود',
  kit.describeKeyframe(1.2) === '۱٫۲ ثانیه' && kit.faSeconds(0.6) === '۰٫۶',
  kit.describeKeyframe(1.2),
);

/* ---------- ۲۴. مقایسهٔ قبل/بعد (۲٫۲۴٫۰) ---------- */
const beforeFrames = [
  { time: 0, image: 'a0' },
  { time: 3, image: 'a3' },
];
const afterFrames = [
  { time: 0, image: 'b0' },
  { time: 3, image: 'b3' },
  { time: 6, image: 'b6' },
];
const pairs = kit.pairKeyframes(beforeFrames, afterFrames);
add(
  'لحظه‌های دو مجموعه در یک فهرستِ مرتب و بی‌تکرار جمع می‌شوند',
  pairs.length === 3 && pairs.map((pair) => pair.time).join(' · ') === '0 · 3 · 6',
  pairs.map((pair) => pair.time).join(' · '),
);

add(
  'هر لحظه عکسِ «قبل» و «بعد» خودش را دارد (نه جابه‌جا)',
  pairs[0].before === 'a0' &&
    pairs[0].after === 'b0' &&
    pairs[2].before === undefined &&
    pairs[2].after === 'b6',
  '0 → a0/b0 · 6 → —/b6',
);

add(
  'خلاصهٔ مقایسه می‌گوید چند لحظه دوطرفه و چند تا یک‌طرفه است',
  kit.pairCompleteness(pairs).both === 2 && kit.pairCompleteness(pairs).oneSided === 1,
  '۲ دوطرفه · ۱ یک‌طرفه',
);

add(
  'مقایسهٔ خالی/یک‌طرفه هم بی‌خطا جمع می‌شود',
  kit.pairKeyframes([], []).length === 0 &&
    kit.pairKeyframes([], afterFrames).every((pair) => pair.before === undefined),
  'تهی → ۰ ردیف',
);

/* ---------- ۲۵. نگه‌داشتنِ حالتِ برنده (۲٫۲۵٫۰) ---------- */
const lookScene = kit.applyKitToTarget(
  kit.withPartStyle(narrated, 'heading', { scale: 1.4, color: '#ffd166' }),
  'item:0',
  kit.BUILTIN_FX_KITS[0],
  'replace',
);
const sceneLook = kit.captureSceneLook(lookScene);
const changed = kit.applyKitToTarget(
  kit.withPartStyle(lookScene, 'heading', { scale: 0.8 }),
  'item:0',
  kit.BUILTIN_FX_KITS[1],
  'replace',
);
add(
  'عکسِ فوریِ صحنه، افکت و استایل و قابِ تصویر را با هم نگه می‌دارد',
  sceneLook.fx &&
    Boolean(sceneLook.fx['item:0']) &&
    sceneLook.partStyle.heading.scale === 1.4 &&
    kit.captureSceneLook({ ...lookScene, mediaStyle: { radius: 8 } }).mediaStyle.radius === 8,
  'افکت + استایل + قاب',
);

const restored = kit.applySceneLook(changed, sceneLook);
add(
  '«نگه‌داشتنِ قبل» دقیقاً همان حالت را برمی‌گرداند (نه تقریبی)',
  kit.partStyleOf(restored.partStyle, 'heading').scale === 1.4 &&
    kit.partStyleOf(restored.partStyle, 'heading').color === '#ffd166' &&
    kit.fxLayersFor(restored, 'item:0').length === kit.fxLayersFor(lookScene, 'item:0').length &&
    JSON.stringify(kit.fxLayersFor(restored, 'item:0')) ===
      JSON.stringify(kit.fxLayersFor(lookScene, 'item:0')),
  'استایل ۱٫۴ · افکت همان پشته',
);

add(
  'برگرداندنِ حالت، بقیهٔ صحنه را دست نمی‌زند (متن/نریشن/مدت)',
  restored.narration === changed.narration &&
    restored.title === changed.title &&
    restored.duration === changed.duration,
  'نریشن/عنوان/مدت ثابت',
);

add(
  'حالتِ خالی هم بی‌خطا برمی‌گردد (پاک‌کردنِ افکت‌ها)',
  (() => {
    const cleared = kit.applySceneLook(lookScene, { fx: null, partStyle: null, mediaStyle: null });
    return cleared.fx == null && cleared.partStyle == null && cleared.mediaStyle == null;
  })(),
  'fx/partStyle/mediaStyle = null',
);

/* ---------- ۲۶. کیتِ ظاهر (۲٫۲۶٫۰) ---------- */
const goldKit = kit.makeLookKit('کارتِ طلایی', look, 1000);
add(
  'از یک حالت، کیتِ ظاهرِ نام‌دار ساخته می‌شود (با شناسه و زمان)',
  goldKit && goldKit.name === 'کارتِ طلایی' && goldKit.look.partStyle.scale === 1.25 && goldKit.at === 1000,
  goldKit ? `${goldKit.name} · ${kit.describeLook(goldKit.look)}` : 'null',
);

add(
  'کیتِ بی‌نام یا خالی ساخته نمی‌شود',
  kit.makeLookKit('   ', look) === null && kit.makeLookKit('خالی', kit.captureLook(narrated, 'heading', 'heading')) === null,
  'نامِ خالی → null · ظاهرِ خالی → null',
);

const kitList = kit.upsertLookKit(kit.upsertLookKit([], goldKit), { ...goldKit, id: 'look-2', at: 2000 });
const replacedKit = kit.upsertLookKit(kitList, { ...goldKit, id: 'look-3', at: 3000 });
add(
  'کیتِ هم‌نام جایگزین می‌شود (فهرست پر از تکرار نمی‌شود)',
  kitList.length === 1 && replacedKit.length === 1 && replacedKit[0].at === 3000,
  '۱ کیت پس از دو ذخیره با همان نام',
);

add(
  'حذف و سالم‌سازیِ کتابخانه درست کار می‌کند',
  kit.removeLookKit(replacedKit, 'look-3').length === 0 &&
    kit.normalizeLookKits([{ name: 'الف', look, at: 5 }, { name: '', look }, { bad: true }]).length === 1 &&
    kit.normalizeLookKits('خراب').length === 0,
  'حذف → ۰ · نامعتبر‌ها دور ریخته می‌شوند',
);

add(
  'کلیدِ استایلِ هر هدف درست انتخاب می‌شود (کارت ← متنش)',
  kit.styleKeyForTarget({ kind: 'bullets' }, 'item:2') === 'item:2:title' &&
    kit.styleKeyForTarget({ kind: 'heading' }, 'caption') === 'caption' &&
    kit.styleKeyForTarget({ kind: 'bullets' }, 'scene') === null &&
    kit.styleKeyForTarget({ kind: 'spatial' }, 'item:1') === null,
  'item:2 → item:2:title · caption → caption',
);

/* ---------- ۲۷. خروجی/ورودِ کتابخانه (۲٫۲۷٫۰) ---------- */
const bundle = kit.buildBundle([kit.BUILTIN_FX_KITS[0]], [goldKit], 1234);
add(
  'خروجی، هر دو کتابخانه را در یک ساختارِ نام‌دار می‌گذارد',
  bundle.format === kit.KIT_BUNDLE_FORMAT &&
    bundle.v === 1 &&
    bundle.exportedAt === 1234 &&
    bundle.fxKits.length === 1 &&
    bundle.lookKits.length === 1,
  `${bundle.fxKits.length} کیتِ افکت · ${bundle.lookKits.length} کیتِ ظاهر`,
);

const parsedBundle = kit.parseBundle(JSON.parse(JSON.stringify(bundle)));
add(
  'همان فایل دوباره خوانده می‌شود (دورِ کاملِ خروجی→ورود)',
  parsedBundle &&
    parsedBundle.fxKits.length === 1 &&
    parsedBundle.lookKits[0].name === 'کارتِ طلایی',
  'دورِ کامل سالم',
);

add(
  'فایلِ ناشناس/خراب برنامه را نمی‌شکند',
  kit.parseBundle(null) === null &&
    kit.parseBundle({ format: 'x', v: 1 }) === null &&
    kit.parseBundle({ format: kit.KIT_BUNDLE_FORMAT, v: 99 }) === null &&
    kit.parseBundle('خراب') === null,
  'نسخهٔ ناشناس/فرمتِ دیگر → null',
);

const mergeA = kit.mergeByName([{ name: 'الف' }], [{ name: 'الف' }, { name: 'ب' }, { name: '  ب  ' }]);
add(
  'ادغام، هم‌نام‌ها را رد می‌کند و تازه‌ها را بالا می‌آورد',
  mergeA.added === 1 && mergeA.skipped === 2 && mergeA.items.length === 2 && mergeA.items[0].name === 'ب',
  `${mergeA.added} اضافه · ${mergeA.skipped} رد شد`,
);

add(
  'نامِ فایلِ خروجی تاریخ‌دار است',
  kit.bundleFileName(new Date('2026-12-08T10:00:00Z')) === 'present-studio-kits-2026-12-08.json',
  kit.bundleFileName(new Date('2026-12-08T10:00:00Z')),
);

/* ---------- ۲۸. سبکِ پروژه (۲٫۲۸٫۰) ---------- */
const styleProject = {
  ...kit.captureSceneLook ? {} : {},
  version: 2,
  title: 'پروژهٔ آزمون',
  subtitle: 'زیرعنوان',
  brand: 'برند',
  accent: '#ffd166',
  theme: 'plum',
  showProgress: true,
  watermark: true,
  scenes: [],
  narration: {},
  motion: { easing: 'snappy', radius: 1.4, cardZoom: 0.5 },
};
const projectStyle = kit.captureProjectStyle(styleProject, 'شبانهٔ برند', 50);
add(
  'سبکِ پروژه، ظاهرِ سراسری را با هم می‌گیرد',
  projectStyle &&
    projectStyle.theme === 'plum' &&
    projectStyle.accent === '#ffd166' &&
    projectStyle.watermark &&
    projectStyle.showProgress &&
    projectStyle.motion.easing === 'snappy',
  projectStyle ? kit.describeProjectStyle(projectStyle) : 'null',
);

const otherProject = {
  ...styleProject,
  theme: 'forest',
  accent: '#123456',
  watermark: false,
  showProgress: false,
  motion: { easing: 'linear', radius: 0.5 },
};
const styledProject = kit.applyProjectStyle(otherProject, projectStyle);
add(
  'اعمالِ سبک، ظاهر را عوض می‌کند و محتوا را نه',
  styledProject.theme === 'plum' &&
    styledProject.accent === '#ffd166' &&
    styledProject.watermark &&
    styledProject.motion.easing === 'snappy' &&
    styledProject.title === otherProject.title &&
    styledProject.brand === otherProject.brand &&
    Array.isArray(styledProject.scenes),
  'پوسته/رنگ/حرکت عوض · عنوان/برند/محتوا ثابت',
);

add(
  'سبکِ بی‌نام یا با پوستهٔ ناشناس سالم‌سازی می‌شود',
  kit.captureProjectStyle(styleProject, '  ') === null &&
    kit.normalizeProjectStyle({ name: 'x', theme: 'ناموجود', accent: 'نه‌رنگ' }).theme === 'midnight' &&
    kit.normalizeProjectStyle({ name: 'x', theme: 'plum', accent: '#FFD166' }).accent === '#ffd166',
  'پوستهٔ ناشناس → شبانه · رنگِ هگز یکدست',
);

const styleList = kit.upsertProjectStyle(kit.upsertProjectStyle([], projectStyle), {
  ...projectStyle,
  id: 'style-2',
  at: 60,
});
add(
  'سبکِ هم‌نام جایگزین و حذف‌پذیر است',
  styleList.length === 1 &&
    kit.removeProjectStyle(styleList, 'style-2').length === 0 &&
    kit.normalizeProjectStyles('خراب').length === 0,
  '۱ سبک پس از دو ذخیره',
);

/* ---------- انتشار پوسته روی صحنه، کارت و قالب ---------- */
const propagationCard = {
  id: 'propagation-card', name: 'کارت ثابت', initial: 'closed',
  open: { color: '#172554', frame: { aspect: 'wide' } },
  closed: { color: '#0f172a', frame: { aspect: 'wide' } },
  blocks: [{ id: 'propagation-text', kind: 'text', color: '#ffffff', text: 'متن ثابت', rect: { x: 0.1, y: 0.2, width: 0.8, height: 0.4 } }],
};
const propagationProject = {
  ...styleProject,
  scenes: [{
    id: 'propagation-scene', kind: 'bullets', title: 'عنوان ثابت', bullets: ['متن ثابت'],
    accent: '#123456', highlightColor: '#123456',
    partStyle: { heading: { color: '#123456', scale: 1.25 } },
    fx: { heading: [{ id: 'propagation-fx', kind: 'highlight', color: '#123456' }] },
    marker: { style: 'band', color: '#123456' },
  }],
  cardBuilder: {
    version: 1, cards: [propagationCard],
    tracks: [{
      id: 'propagation-track', target: 'block', targetId: 'propagation-text', property: 'color', start: 1, duration: 2, easing: 'linear',
      keys: [{ id: 'propagation-key', at: 0, value: '#ffffff' }, { id: 'propagation-key-2', at: 1, value: '#38e8c8' }],
    }],
  },
  cardTemplates: [{ id: 'propagation-template', name: 'قالب ثابت', savedAt: 1, card: propagationCard, tracks: [] }],
  caption: { colorize: true, underline: false, numberColor: '#123456', quoteColor: null, keywords: [{ word: 'سلام', color: '#123456' }], autoEmoji: false },
};
const propagatedProject = kit.applyProjectTheme(propagationProject, 'office', '#1d4ed8');
const officePalette = kit.cardThemePalette('office', '#1d4ed8');
const propagatedScene = propagatedProject.scenes[0];
add(
  'انتخاب پوسته همهٔ رنگ‌های صحنه، کارت، قالب و زیرنویس را بازرنگ می‌کند',
  propagatedProject.theme === 'office' &&
    propagatedProject.accent === '#1d4ed8' &&
    kit.applyProjectTheme(propagationProject, 'office').accent === '#1d4ed8' &&
    propagatedScene.accent === '#1d4ed8' &&
    propagatedScene.partStyle.heading.color === officePalette.ink &&
    propagatedScene.fx.heading[0].color === officePalette.accent &&
    propagatedScene.marker.color === officePalette.accent &&
    propagatedProject.cardBuilder.cards[0].open.color === officePalette.surface &&
    propagatedProject.cardBuilder.cards[0].blocks[0].color === officePalette.ink &&
    propagatedProject.cardTemplates[0].card.open.color === officePalette.surface &&
    propagatedProject.caption.numberColor !== '#123456',
  JSON.stringify({ accent: propagatedProject.accent, sceneAccent: propagatedScene.accent, card: propagatedProject.cardBuilder.cards[0].open.color }),
);
add(
  'انتشار پوسته محتوا، هندسه و keyframeهای غیررنگی را حفظ می‌کند',
  propagatedScene.title === 'عنوان ثابت' &&
    propagatedScene.bullets[0] === 'متن ثابت' &&
    propagatedScene.partStyle.heading.scale === 1.25 &&
    propagatedProject.cardBuilder.cards[0].blocks[0].text === 'متن ثابت' &&
    JSON.stringify(propagatedProject.cardBuilder.cards[0].blocks[0].rect) === JSON.stringify(propagationCard.blocks[0].rect) &&
    propagatedProject.cardBuilder.tracks[0].keys[0].id === 'propagation-key' &&
    propagatedProject.cardBuilder.tracks[0].keys[1].at === 1 &&
    propagatedProject.cardBuilder.tracks[0].start === 1,
);

const forestStyle = kit.captureProjectStyle({ ...propagationProject, theme: 'forest', accent: '#4ade80' }, 'سبک جنگل', 99);
const styledPropagation = kit.applyProjectStyle(propagationProject, forestStyle);
add(
  'اعمالِ سبکِ پروژه همان انتشار پوسته را روی همهٔ لایه‌ها انجام می‌دهد',
  styledPropagation.theme === 'forest' &&
    styledPropagation.accent === '#4ade80' &&
    styledPropagation.scenes[0].accent === '#4ade80' &&
    styledPropagation.cardBuilder.cards[0].open.color !== '#172554' &&
    styledPropagation.scenes[0].title === 'عنوان ثابت' &&
    styledPropagation.cardBuilder.tracks[0].keys[0].id === 'propagation-key',
);

/* ---------- ۲۹. سبکِ کامل: سبک + کیت‌های همراهش + فایلِ واحد (۲٫۲۹٫۰) ---------- */
const fullStyle = kit.captureProjectStyle(styleProject, 'کامل', 70, [goldKit]);
add(
  'سبکِ کامل، کیت‌های ظاهرِ همراه را با خودش می‌برد',
  fullStyle && fullStyle.lookKits?.length === 1 && fullStyle.lookKits[0].name === 'کارتِ طلایی',
  fullStyle ? `${fullStyle.name} · ${kit.describeProjectStyle(fullStyle)}` : 'null',
);

add(
  'اعمالِ سبکِ کامل فقط ظاهر را عوض می‌کند (کیت‌ها جدا ادغام می‌شوند)',
  (() => {
    const project = kit.applyProjectStyle(otherProject, fullStyle);
    const merge = kit.mergeByName([{ name: 'کارتِ طلایی' }], fullStyle.lookKits ?? []);
    return project.theme === 'plum' && merge.added === 0 && merge.skipped === 1;
  })(),
  'هم‌نامِ کیت حفظ می‌شود',
);

const fullBundle = kit.buildBundle(
  [kit.BUILTIN_FX_KITS[0]],
  [goldKit],
  1234,
  [fullStyle],
);
add(
  'فایلِ خروجی هر سه کتابخانه را دارد (کیت افکت + کیت ظاهر + سبک)',
  fullBundle.projectStyles?.length === 1 &&
    fullBundle.projectStyles[0].lookKits?.length === 1,
  `${fullBundle.fxKits.length} / ${fullBundle.lookKits.length} / ${fullBundle.projectStyles?.length}`,
);

const reimported = kit.parseBundle(JSON.parse(JSON.stringify(fullBundle)));
add(
  'دورِ کاملِ فایل، سبکِ کامل را هم سالم برمی‌گرداند',
  reimported &&
    reimported.projectStyles.length === 1 &&
    reimported.projectStyles[0].lookKits?.[0].name === 'کارتِ طلایی',
  'سبک + کیتِ همراه',
);

add(
  'فایلِ قدیمی (بدونِ سبک‌ها) هم خوانده می‌شود',
  (() => {
    const oldFile = { format: kit.KIT_BUNDLE_FORMAT, v: 1, exportedAt: 1, fxKits: [], lookKits: [] };
    const parsed = kit.parseBundle(oldFile);
    return parsed !== null && parsed.projectStyles.length === 0;
  })(),
  'نسخهٔ قبلی → بدونِ خطا',
);

/* ---------- ۳۰. انتخابِ کیت‌های همراهِ سبک (۲٫۳۰٫۰) ---------- */
const secondKit = kit.makeLookKit('کارتِ ساده', look, 1200);
add(
  'سبک فقط کیت‌های تیک‌خورده را با خودش می‌برد',
  (() => {
    const only = kit.captureProjectStyle(styleProject, 'تک‌کیت', 80, [goldKit]);
    const both = kit.captureProjectStyle(styleProject, 'دوکیت', 81, [goldKit, secondKit]);
    return only.lookKits.length === 1 && both.lookKits.length === 2;
  })(),
  '۱ و ۲ کیت',
);

add(
  'سبکِ بی‌کیت، فیلدِ همراهان ندارد (خروجیِ تمیز)',
  kit.captureProjectStyle(styleProject, 'بدونِ کیت', 82, []).lookKits === undefined &&
    kit.normalizeProjectStyle({ name: 'x', theme: 'plum', lookKits: [] }).lookKits === undefined,
  'lookKits = undefined',
);

add(
  'انتخابِ کیت با فیلترِ شناسه انجام می‌شود (همان چیزی که پنل می‌فرستد)',
  (() => {
    const all = [goldKit, secondKit];
    const picked = all.filter((entry) => ['look-2'].includes(entry.id) || entry.id === secondKit.id);
    const style = kit.captureProjectStyle(styleProject, 'فیلتر', 83, picked);
    return style.lookKits.length === 1 && style.lookKits[0].name === secondKit.name;
  })(),
  'فقط کارتِ ساده',
);

add(
  'سبکِ همراه‌دار در فایل و در سالم‌سازی هم می‌ماند',
  (() => {
    const style = kit.captureProjectStyle(styleProject, 'همراه', 84, [goldKit]);
    const roundTrip = kit.normalizeProjectStyles([JSON.parse(JSON.stringify(style))]);
    return roundTrip[0].lookKits?.[0].name === 'کارتِ طلایی';
  })(),
  'دورِ کاملِ سبک',
);

/* ---------- ۳۷. یکدستیِ پوستهٔ قاب (۲٫۳۷٫۰) ---------- */
const shellCss = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const cssRules = [...shellCss.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((match) => ({
  selector: match[1].trim(),
  body: match[2],
}));
/**
 * سطح‌هایی که «قابِ برنامه»‌اند: نوارِ بالا، ستون‌ها، تایم‌لاین، منوها،
 * کارت‌های پنل و ورودی‌ها. اگر یکی از این‌ها رنگِ تیرهٔ ثابت داشته باشد،
 * پوستهٔ روشن فقط نصفه روشن می‌شود — همان ایرادِ گزارش‌شده.
 */
const CHROME_SELECTORS = [
  '.topbar', '.sidebar', '.tabs', '.timeline', '.transport', '.scene-layers',
  '.modal', '.toast', '.scene-menu', '.city-menu', '.panel-handle',
  '.fx-kit', '.fx-layer', '.sel-insp-style', '.preset-search', '.preset-card-rename',
  '.motion-kit-grid', '.import-textarea', '.import-select', '.presenter-window',
  /* حالتِ تمرین (۲٫۳۹٫۰): کلِ صفحهٔ تمرین هم باید با پوسته عوض شود */
  '.presenter', '.presenter-main', '.presenter-clock', '.presenter-bar',
  '.presenter-next', '.presenter-upcoming', '.presenter-btn', '.presenter-side',
  '.presenter-notes', '.presenter-counter',
];

/** سطح‌هایی که عمداً تیره/روی بوم می‌مانند و رنگِ ثابت‌شان درست است */
const STAGE_SURFACES = ['.stage-', '.picker-', '.media-thumb', '.preset-thumb', '.scene-thumb', '.kind-thumb', '.cover-', '.element-preview', '.preset-preview-frame', '.style-preview-flag'];

add(
  'هیچ سطحِ قاب رنگِ ثابت ندارد (همه از توکن می‌آیند)',
  (() => {
    const guilty = [];
    for (const rule of cssRules) {
      const selector = rule.selector.replace(/\s+/g, ' ');
      const parts = selector.split(',').map((one) => one.trim());
      /** شبه‌عنصرها (دستگیرهٔ کشیدن و…) عمداً سفیدِ یکدست‌اند */
      if (selector.includes('::')) continue;
      const isChrome = CHROME_SELECTORS.some((part) => parts.some((one) => one.startsWith(part)));
      if (!isChrome) continue;
      for (const decl of rule.body.split(';')) {
        const [propRaw, ...rest] = decl.split(':');
        if (!rest.length) continue;
        if (propRaw.trim() !== 'background') continue;
        const value = rest.join(':').trim();
        if (value.includes('var(--') || value === 'transparent' || value === 'none') continue;
        guilty.push(`${selector} → ${value}`);
      }
    }
    return guilty.length === 0;
  })(),
  'نوار/ستون/منو/ورودی/تمرین',
);

add(
  'بیرونِ بوم، هیچ «سطحِ سفیدِ نیمه‌شفاف» نمانده (روی قابِ روشن محو می‌شد)',
  (() => {
    const guilty = [];
    for (const rule of cssRules) {
      const selector = rule.selector.replace(/\s+/g, ' ');
      const parts = selector.split(',').map((one) => one.trim());
      if (parts.some((one) => STAGE_SURFACES.some((part) => one.startsWith(part)))) continue;
      for (const decl of rule.body.split(';')) {
        const [propRaw, ...rest] = decl.split(':');
        if (!rest.length) continue;
        if (propRaw.trim() !== 'background') continue;
        const value = rest.join(':').trim();
        /** مقدارِ پشتیبانِ داخل var(...) اشکالی ندارد؛ فقط رنگِ خالص مهم است */
        if (value.includes('var(--')) continue;
        if (/rgba\(255, 255, 255, 0\.0[0-9]+\)/.test(value)) guilty.push(`${selector} → ${value}`);
      }
    }
    return guilty.length === 0;
  })(),
  'همه با var(--surface-*)',
);

add(
  'همهٔ توکن‌های قاب که CSS می‌خواهد، در هر دو حالت تعریف شده‌اند',
  (() => {
    const used = [...new Set([...shellCss.matchAll(/var\((--(?:chrome|field|surface|scrim|glow|stage-mat)[\w-]*)/g)].map((m) => m[1]))];
    const darkTheme = kit.THEMES.find((theme) => theme.dark);
    const lightTheme = kit.THEMES.find((theme) => !theme.dark);
    const a = kit.shellTokens(darkTheme.id, darkTheme.accent, 'auto').vars;
    const b = kit.shellTokens(lightTheme.id, lightTheme.accent, 'auto').vars;
    const missing = used.filter((name) => !a[name] || !b[name]);
    return used.length > 0 && missing.length === 0;
  })(),
  'تیره و روشن',
);

add(
  'همهٔ سایه‌های لهجهٔ قاب از لهجهٔ پروژه می‌آیند (نه نعناییِ ثابت)',
  (() => {
    const used = [...new Set([...shellCss.matchAll(/var\((--accent-a\d\d)/g)].map((m) => m[1]))];
    const blue = kit.shellTokens('office', '#4aa8ff', 'auto').vars;
    const missing = used.filter((name) => !blue[name]);
    /** رنگ باید عوض شود، نه فقط نامش */
    const dark = kit.shellTokens('midnight', '#38e8c8', 'auto').vars;
    return (
      used.length > 20 &&
      missing.length === 0 &&
      blue['--accent-a35'] !== dark['--accent-a35']
    );
  })(),
  'همهٔ α‌ها از لهجه',
);

add(
  'قابِ روشن واقعاً روشن است (نه فقط متنِ روشن)',
  (() => {
    const lightTheme = kit.THEMES.find((theme) => !theme.dark);
    const vars = kit.shellTokens(lightTheme.id, lightTheme.accent, 'auto').vars;
    return (
      kit.luminance(vars['--panel']) > 0.85 &&
      kit.luminance(vars['--bg']) > 0.8 &&
      kit.luminance(vars['--chrome-solid']) > 0.85 &&
      kit.luminance(vars['--text']) < 0.15
    );
  })(),
  'panel/bg/chrome روشن، متن تیره',
);

/* ---------- ۳۸. چیدمانِ خودکارِ همهٔ صحنه‌ها (۲٫۳۸٫۰) ---------- */
const multiLayer = (order) => ({
  id: `multi-${order}`,
  kind: 'fade',
  order,
  start: 0,
  duration: 0.6,
  amount: 0.8,
  mode: 'in',
  dir: 'up',
  easing: 'smooth',
});
const multiSceneProject = {
  title: 'چند صحنه',
  subtitle: '',
  brand: '',
  theme: 'midnight',
  accent: '#38e8c8',
  scenes: [
    { id: 's1', kind: 'title', duration: 4, fx: { scene: [multiLayer(0), multiLayer(1), multiLayer(2)] } },
    { id: 's2', kind: 'bullets', duration: 8, fx: { 'item:0': [multiLayer(0), multiLayer(1)] } },
    { id: 's3', kind: 'quote', duration: 6 },
    { id: 's4', kind: 'stats', duration: 3, fx: { scene: [] } },
  ],
  media: [],
  markers: [],
};

add(
  'هر صحنه با طولِ خودش چیده می‌شود (نه با طولِ صحنهٔ اول)',
  (() => {
    const out = kit.autoScheduleProject(multiSceneProject, { mode: 'even' });
    const first = out.project.scenes[0].fx.scene;
    const second = out.project.scenes[1].fx['item:0'];
    return (
      out.scenes === 2 &&
      out.layers === 5 &&
      first[1].start < second[1].start &&
      second[1].start <= 8 * kit.AUTO_FILL + 0.051
    );
  })(),
  '۴ ثانیه و ۸ ثانیه',
);

add(
  'صحنهٔ بی‌انیمیشن و پشتهٔ خالی دست نمی‌خورند',
  (() => {
    const out = kit.autoScheduleProject(multiSceneProject, { mode: 'even' });
    return (
      out.project.scenes[2].fx === undefined &&
      JSON.stringify(out.project.scenes[3].fx) === JSON.stringify({ scene: [] })
    );
  })(),
  'صحنهٔ ۳ و ۴',
);

add(
  'بدونِ bpm همه‌جا «هموار» می‌شود و بقیهٔ پروژه دست‌نخورده می‌ماند',
  (() => {
    const out = kit.autoScheduleProject(multiSceneProject, { mode: 'beat', bpm: null });
    return (
      out.mode === 'even' &&
      out.project.title === multiSceneProject.title &&
      out.project.scenes.length === multiSceneProject.scenes.length
    );
  })(),
  'حالتِ even · عنوان و تعدادِ صحنه',
);

add(
  'روی ضرب، گامِ همهٔ صحنه‌ها از همان bpm می‌آید',
  (() => {
    const out = kit.autoScheduleProject(multiSceneProject, { mode: 'beat', bpm: 120 });
    const starts = out.project.scenes[0].fx.scene.map((layer) => layer.start);
    return out.mode === 'beat' && near(starts[1] - starts[0], 0.5);
  })(),
  'گام ۰٫۵',
);

add(
  'پروژهٔ بی‌انیمیشن: همان پروژه برمی‌گردد و پیامِ «چیزی نیست»',
  (() => {
    const empty = { ...multiSceneProject, scenes: [{ id: 'x', kind: 'title', duration: 5 }] };
    const out = kit.autoScheduleProject(empty, { mode: 'even' });
    return out.scenes === 0 && out.layers === 0 && out.project === empty;
  })(),
  'بدونِ تغییر',
);

/* ---------- ۳۶. تضادِ رنگ و پوستهٔ رابط (۲٫۳۶٫۰) ---------- */
add(
  'همهٔ پوسته‌ها: متن روی زمینه حداقل ۷:۱ (AAA برای متنِ بزرگ)',
  (() => {
    const weak = kit.THEMES.filter((theme) => kit.contrastRatio(theme.ink, theme.bg[0]) < 7);
    return weak.length === 0;
  })(),
  `${kit.THEMES.length} پوسته`,
);

add(
  'همهٔ لهجه‌های پیشنهادی روی زمینهٔ خودشان حداقل ۳:۱',
  (() => {
    const weak = [];
    for (const theme of kit.THEMES) {
      for (const accent of kit.themeAccents(theme.id)) {
        if (kit.contrastRatio(accent, theme.bg[0]) < 3 - 0.001) weak.push(`${theme.id}:${accent}`);
      }
    }
    return weak.length === 0;
  })(),
  'هیچ لهجهٔ محوی پیشنهاد نمی‌شود',
);

add(
  'لهجهٔ نعناییِ روشن روی نقشهٔ روشن تا حدِ خوانایی تیره می‌شود',
  (() => {
    const fixed = kit.ensureContrast('#7fffd4', '#eef2f6', 3.6);
    return kit.contrastRatio(fixed, '#eef2f6') >= 3.6 - 0.001;
  })(),
  'نسبت ≥ ۳٫۶',
);

add(
  'لهجهٔ تیره روی نقشهٔ تیره روشن می‌شود (برعکسش هم کار می‌کند)',
  (() => {
    const fixed = kit.ensureContrast('#1c2b3a', '#0b1016', 3);
    return kit.contrastRatio(fixed, '#0b1016') >= 3 - 0.001;
  })(),
  'نسبت ≥ ۳',
);

add(
  'غلافِ خط روی زمینهٔ روشن تیره است و روی تیره روشن',
  (() => {
    const light = kit.casingFor('#f2f5fa', 0.6);
    const dark = kit.casingFor('#0b1016', 0.6);
    return kit.luminance(light) < 0.2 && kit.luminance(dark) > 0.6;
  })(),
  'کاورِ متضاد',
);

add(
  'پوستهٔ رابط: روشن‌ها قابِ روشن و تیره‌ها قابِ تیره می‌گیرند',
  (() => {
    const lightTheme = kit.THEMES.find((theme) => !theme.dark);
    const darkTheme = kit.THEMES.find((theme) => theme.dark);
    const a = kit.shellTokens(lightTheme.id, lightTheme.accent, 'auto');
    const b = kit.shellTokens(darkTheme.id, darkTheme.accent, 'auto');
    return a.dark === false && b.dark === true;
  })(),
  'خودکار با پوسته',
);

add(
  'متنِ رابط روی هر دو قاب خواناست (≥ ۴٫۵)',
  (() => {
    return kit.THEMES.every((theme) => {
      const tokens = kit.shellTokens(theme.id, theme.accent, 'auto');
      return kit.contrastRatio(tokens.vars['--text'], tokens.vars['--bg']) >= 4.5;
    });
  })(),
  'هر دو حالت',
);

add(
  'لهجهٔ رابط روی هر دو قاب حداقل ۳:۱ می‌ماند',
  (() => {
    return kit.THEMES.every((theme) => {
      const tokens = kit.shellTokens(theme.id, theme.accent, 'auto');
      return kit.contrastRatio(tokens.vars['--accent'], tokens.vars['--panel']) >= 3 - 0.001;
    });
  })(),
  'دکمه‌ها و برچسب‌ها',
);

add(
  'هشدار و خطا روی هر دو قاب خواناست (≥ ۴٫۵)',
  (() => {
    return kit.THEMES.every((theme) => {
      const vars = kit.shellTokens(theme.id, theme.accent, 'auto').vars;
      return (
        kit.contrastRatio(vars['--warn'], vars['--panel']) >= 4.5 - 0.001 &&
        kit.contrastRatio(vars['--danger'], vars['--panel']) >= 4.5 - 0.001
      );
    });
  })(),
  'کهربایی و سرخ',
);

add(
  'حالتِ دستیِ «همیشه تیره/روشن» بر پوسته مقدم است',
  kit.shellIsDark('paper', 'dark') === true && kit.shellIsDark('midnight', 'light') === false,
  'paper+dark · midnight+light',
);

/* ---------- ۳۵. چیدمانِ خودکارِ پشته (۲٫۳۵٫۰) ---------- */
const autoLayer = (order) => ({
  id: `auto-${order}`,
  kind: 'fade',
  order,
  start: 0,
  duration: 0.6,
  amount: 0.8,
  mode: 'in',
  dir: 'up',
  easing: 'smooth',
});
const autoStack = [autoLayer(0), autoLayer(1), autoLayer(2), autoLayer(3)];

add(
  'چیدمانِ هموار: شروع‌ها یکنواخت روی طولِ کلیپ پخش می‌شوند',
  (() => {
    const out = kit.autoScheduleFx(autoStack, { sceneDuration: 4, mode: 'even' });
    const starts = out.layers.map((layer) => layer.start);
    return (
      starts.length === 4 &&
      starts.every((value, index) => index === 0 || value > starts[index - 1]) &&
      out.lastStart <= 4 * kit.AUTO_FILL + 0.051 &&
      out.mode === 'even'
    );
  })(),
  '۴ لایه، صعودی و داخلِ ۸۵٪ کلیپ',
);

add(
  'چیدمانِ روی ضرب: گامِ ضرب با bpm می‌خواند (۱۲۰ → ۰٫۵ ثانیه)',
  (() => {
    const out = kit.autoScheduleFx(autoStack.slice(0, 3), {
      sceneDuration: 4,
      mode: 'beat',
      bpm: 120,
    });
    return out.mode === 'beat' && near(out.step, 0.5) && near(out.layers[1].start, 0.5);
  })(),
  'گام ۰٫۵',
);

add(
  'بدونِ bpm، «روی ضرب» بی‌صدا به «هموار» برمی‌گردد (نه پشتهٔ خراب)',
  (() => {
    const out = kit.autoScheduleFx(autoStack, { sceneDuration: 6, mode: 'beat', bpm: 0 });
    return out.mode === 'even' && out.layers.length === 4;
  })(),
  'حالتِ even',
);

add(
  'اگر ضرب‌ها جا نشوند، گام جمع می‌شود تا همه داخلِ کلیپ بمانند',
  (() => {
    const many = Array.from({ length: 8 }, (_, index) => autoLayer(index));
    const out = kit.autoScheduleFx(many, { sceneDuration: 2, mode: 'beat', bpm: 60 });
    return out.mode === 'even' && out.lastStart <= 2 + 0.051;
  })(),
  '۸ لایه در ۲ ثانیه',
);

add(
  'چیدمان فقط start/duration را عوض می‌کند؛ نوع، شدت، جهت و ترتیب می‌مانند',
  (() => {
    const out = kit.autoScheduleFx(autoStack, { sceneDuration: 4, mode: 'even' });
    return out.layers.every((layer, index) => {
      const before = autoStack[index];
      return (
        layer.id === before.id &&
        layer.kind === before.kind &&
        layer.order === before.order &&
        layer.easing === before.easing &&
        layer.amount === before.amount &&
        layer.dir === before.dir
      );
    });
  })(),
  'فقط زمان‌ها',
);

add(
  'مدتِ هر لایه از انتهای کلیپ رد نمی‌شود',
  (() => {
    const out = kit.autoScheduleFx(
      [{ ...autoLayer(0), start: 0, duration: 4 }, { ...autoLayer(1), duration: 4 }],
      { sceneDuration: 3, mode: 'even' },
    );
    return out.layers.every((layer) => layer.start + layer.duration <= 3 + 0.001);
  })(),
  'پایان ≤ طولِ کلیپ',
);

/* ---------- ۳۴. ناحیهٔ کلیکِ نمودار با زومِ پنل (۲٫۳۴٫۰) ---------- */
add(
  'ناحیهٔ نمودار حولِ مرکزِ پنل بزرگ می‌شود، نه حولِ مرکزِ خودش',
  (() => {
    const pivot = { x: 800, y: 460 };
    const row = { x: 100, y: 300, w: 400, h: 60 };
    const scaled = kit.scaleBoxAbout(row, 0.9, pivot);
    const expectedX = pivot.x + (row.x - pivot.x) * 0.9;
    return (
      Math.abs(scaled.x - expectedX) < 0.001 &&
      Math.abs(scaled.y - (pivot.y + (row.y - pivot.y) * 0.9)) < 0.001
    );
  })(),
  'p’ = pivot + (p − pivot) × s',
);

add(
  'با زومِ ۰٫۹، کلیک روی جای دیده‌شده همان ردیف را می‌دهد (نه همسایه را)',
  (() => {
    const pivot = { x: 800, y: 460 };
    const rows = [
      { id: 'item-0', x: 100, y: 280, w: 500, h: 60 },
      { id: 'item-1', x: 100, y: 346, w: 500, h: 60 },
      { id: 'item-2', x: 100, y: 412, w: 500, h: 60 },
    ].map((box) => ({ ...box, ...kit.scaleBoxAbout(box, 0.9, pivot) }));
    const seen = (index) => ({
      x: pivot.x + (rows[index].x + rows[index].w / 2 - pivot.x) * 0.9,
      y: pivot.y + (rows[index].y + rows[index].h / 2 - pivot.y) * 0.9,
    });
    return rows.every((row, index) => kit.pickHit(rows, seen(index))?.id === row.id);
  })(),
  'سه ردیف، هر سه درست',
);

add(
  'بدونِ زوم (s=۱) ناحیه‌ها تغییر نمی‌کنند',
  (() => {
    const box = { x: 12, y: 34, w: 56, h: 78 };
    const same = kit.scaleBoxAbout(box, 1, { x: 0, y: 0 });
    return ['x', 'y', 'w', 'h'].every((key) => Math.abs(same[key] - box[key]) < 0.001);
  })(),
  'همان کادر',
);

/* ---------- ۳۳. پیش‌نمایشِ سبک پیش از اعمال (۲٫۳۳٫۰) ---------- */
add(
  'پیش‌نمایش فقط لایهٔ ظاهر را عوض می‌کند، نه محتوا',
  (() => {
    const style = kit.captureProjectStyle(styleProject, 'پیش‌نمایش', 85, []);
    const shown = kit.applyProjectStyle(styleProject, style);
    const appearance = ['theme', 'accent', 'aspect', 'watermark', 'showProgress', 'caption', 'motion'];
    const changed = Object.keys({ ...styleProject, ...shown }).filter(
      (key) => JSON.stringify(styleProject[key]) !== JSON.stringify(shown[key]),
    );
    return changed.every((key) => appearance.includes(key));
  })(),
  'فقط theme/accent/aspect/watermark/showProgress/caption/motion',
);

add(
  'متن، صحنه‌ها و رسانه در پیش‌نمایش دست‌نخورده می‌مانند',
  (() => {
    const style = kit.captureProjectStyle(styleProject, 'بی‌آسیب', 86, []);
    const shown = kit.applyProjectStyle(styleProject, style);
    return (
      JSON.stringify(shown.scenes) === JSON.stringify(styleProject.scenes) &&
      JSON.stringify(shown.media) === JSON.stringify(styleProject.media) &&
      shown.title === styleProject.title &&
      shown.subtitle === styleProject.subtitle
    );
  })(),
  'صحنه/رسانه/عنوان یکسان',
);

add(
  'اعمالِ سبک روی پروژهٔ اصلی همان نتیجهٔ پیش‌نمایش است (تصمیم یک‌جاست)',
  (() => {
    const style = kit.captureProjectStyle(styleProject, 'یک‌جا', 87, []);
    const shown = kit.applyProjectStyle(styleProject, style);
    const applied = kit.applyProjectStyle(styleProject, kit.normalizeProjectStyle(style));
    return JSON.stringify(shown) === JSON.stringify(applied);
  })(),
  'پیش‌نمایش = اعمال',
);

/* ---------- ۳۱. دوبار کلیک روی متنِ درست (۲٫۳۱٫۰) ---------- */
const titleSceneLike = { title: 'عنوانِ بزرگ', subtitle: 'زیرعنوان' };
add(
  'اگر ناحیهٔ کلیک پیدا شد، همان باز می‌شود (نه چیزِ دیگر)',
  (() => {
    const hit = kit.resolveTextHit(titleSceneLike, { id: 'item-2', ratio: 0.3 }, 900, ['heading']);
    return hit.id === 'item-2' && hit.ratio === 0.3;
  })(),
  'item-2 · ratio 0.3',
);

add(
  'بی‌ناحیهٔ کلیک دیگر هیچ حدسی نمی‌زند (نه انتخابِ قبلی، نه ارتفاعِ کلیک)',
  kit.resolveTextHit(titleSceneLike, null, 900, ['item-1']) === null &&
    kit.resolveTextHit(titleSceneLike, null, 120, ['heading']) === null,
  'انتخابِ قبلی و y=120 هم → null',
);

add(
  'جایِ خالی هیچ متنی باز نمی‌کند (علتِ «مواردِ دیگر باز می‌شوند»)',
  kit.resolveTextHit(titleSceneLike, null, 700, []) === null &&
    kit.resolveTextHit({ title: '', subtitle: '' }, null, 120, []) === null &&
    kit.resolveTextHit(titleSceneLike, null, null, []) === null,
  'y=700 · بی‌عنوان · y=null → null',
);

/* ---------- ۳۲. لایهٔ رویی و فضای مختصاتی ناحیه‌ها ---------- */
const boxHits = [
  { id: 'heading', x: 200, y: 60, w: 1120, h: 96 },
  { id: 'item-0', x: 180, y: 120, w: 500, h: 220 },
  { id: 'item-1', x: 760, y: 120, w: 500, h: 220 },
];

add(
  'روی هم‌پوشانیِ عنوان و کارت: کارت برنده است، نه ناحیهٔ بزرگِ عنوان',
  kit.pickHit(boxHits, { x: 400, y: 200 })?.id === 'item-0' &&
    kit.pickHit(boxHits, { x: 900, y: 200 })?.id === 'item-1',
  'کارتِ چپ و کارتِ راست',
);

add(
  'بالای کارت‌ها (بدونِ هم‌پوشانی) عنوان برنده است',
  kit.pickHit(boxHits, { x: 700, y: 80 })?.id === 'heading',
  'y=80 → heading',
);

add(
  'روی هم‌پوشانی، آخرین ناحیهٔ ثبت‌شده برنده است نه کوچک‌ترین',
  kit.pickHit(
    [
      { id: 'item-0', x: 100, y: 100, w: 200, h: 100 },
      { id: 'overlay-ov', x: 0, y: 0, w: 1600, h: 900 },
    ],
    { x: 150, y: 150 },
  )?.id === 'overlay-ov',
  'لایهٔ رویی بزرگ، حتی با ناحیهٔ بزرگ‌تر',
);

add(
  'هر ناحیه با تبدیلِ مختصاتِ خودش سنجیده می‌شود',
  kit.pickHit(
    [
      { id: 'item-0', x: 100, y: 100, w: 100, h: 100 },
      { id: 'overlay-ov', x: 400, y: 400, w: 100, h: 100 },
    ],
    (hit) => hit.id === 'item-0' ? { x: 150, y: 150 } : { x: 450, y: 450 },
  )?.id === 'overlay-ov',
  'دو فضای مختصاتی متفاوت',
);

add(
  'کلیک روی جای خالی هیچ عنصری را برنمی‌گرداند',
  kit.pickHit(boxHits, { x: 20, y: 800 }) === null,
  'گوشهٔ خالی → null',
);

add(
  'در ویرایشِ متن، ناحیهٔ تصویر کنار می‌رود تا کارت یا متن زیرش پیدا شود',
  kit.pickHit(
    [
      { id: 'item-0', x: 100, y: 100, w: 300, h: 300 },
      { id: 'media', x: 100, y: 100, w: 300, h: 300 },
    ],
    { x: 200, y: 200 },
  )?.id === 'media' &&
    kit.pickHit(
      [
        { id: 'item-0', x: 100, y: 100, w: 300, h: 300 },
        { id: 'media', x: 100, y: 100, w: 300, h: 300 },
      ],
      { x: 200, y: 200 },
      'media',
    )?.id === 'item-0',
  'کلیکِ ساده → media · ویرایشِ متن → item-0',
);

/* ---------- ۳۳. هندسهٔ مستقیم Stage ---------- */
const directBox = { x: 100, y: 200, w: 400, h: 200 };
const eastBox = kit.resizeStageBox(directBox, 'e', 1.25);
const westBox = kit.resizeStageBox(directBox, 'w', 1.25);
const southEastBox = kit.resizeStageBox(directBox, 'se', 1.25);
add(
  'resizeٔ مستقیم Stage لبهٔ مقابل را ثابت نگه می‌دارد',
  near(eastBox.x, 100) && near(eastBox.w, 500) &&
    near(westBox.x + westBox.w, 500) && near(westBox.w, 500) &&
    near(southEastBox.x, 100) && near(southEastBox.y, 200) &&
    near(southEastBox.w, 500) && near(southEastBox.h, 250),
  `east.x=${eastBox.x} · west.right=${westBox.x + westBox.w} · se=${southEastBox.x},${southEastBox.y}`,
);
add(
  'resizeٔ مستقیم لبهٔ افقی مرکز را ثابت نگه می‌دارد',
  (() => {
    const north = kit.resizeStageBox(directBox, 'n', 0.8);
    return near(north.x + north.w / 2, 300) && near(north.y + north.h, 400);
  })(),
  'north center.x=300 · bottom=400',
);
add(
  'resizeٔ مستقیم هر هشت دستگیره لبهٔ مقابل را ثابت نگه می‌دارد',
  (['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']).every((handle) => {
    const resized = kit.resizeStageBox(directBox, handle, 1.25);
    const horizontal = handle.includes('e')
      ? near(resized.x, directBox.x)
      : handle.includes('w')
        ? near(resized.x + resized.w, directBox.x + directBox.w)
        : true;
    const vertical = handle.includes('s')
      ? near(resized.y, directBox.y)
      : handle.includes('n')
        ? near(resized.y + resized.h, directBox.y + directBox.h)
        : true;
    return horizontal && vertical;
  }),
);
const scaledBox = kit.resizeStageBox(directBox, 'se', 1.25);
const resizedScaledBox = kit.resizeStageBox(scaledBox, 'e', 1.2);
add(
  'resize با scale و offset قبلی نیز لبهٔ مخالف را ثابت نگه می‌دارد',
  near(resizedScaledBox.x, scaledBox.x) &&
    near(resizedScaledBox.x + resizedScaledBox.w, scaledBox.x + scaledBox.w * 1.2),
  JSON.stringify({ scaledBox, resizedScaledBox }),
);
const frameSource = { x: 104, y: 244, w: 1392, h: 430 };
const wideFrameBox = kit.sceneBoxToFramePercent(frameSource, 'wide');
const verticalFrameBox = kit.sceneBoxToFramePercent(frameSource, 'vertical');
const squareFrameBox = kit.sceneBoxToFramePercent(frameSource, 'square');
add(
  'نگاشت wideِ کادر انتخاب همان درصدِ قبلی می‌ماند',
  near(wideFrameBox.left, 6.5) && near(wideFrameBox.top, (244 / 900) * 100) &&
    near(wideFrameBox.width, 87) && near(wideFrameBox.height, (430 / 900) * 100),
  JSON.stringify(wideFrameBox),
);
add(
  'نگاشت vertical و square کادر انتخاب داخل باندِ محتوای ۱۶:۹ می‌نشیند',
  (() => {
    const verticalHeight = 1600 / (9 / 16);
    const verticalY = (verticalHeight - 900) / 2;
    const expectedVerticalTop = ((verticalY + 244) / verticalHeight) * 100;
    const expectedVerticalHeight = (430 / verticalHeight) * 100;
    return near(verticalFrameBox.left, 6.5) && near(verticalFrameBox.width, 87) &&
      near(verticalFrameBox.top, expectedVerticalTop) && near(verticalFrameBox.height, expectedVerticalHeight) &&
      near(squareFrameBox.top, ((350 + 244) / 1600) * 100) &&
      near(squareFrameBox.height, (430 / 1600) * 100);
  })(),
  JSON.stringify({ verticalFrameBox, squareFrameBox }),
);

const offsetScene = kit.withItemOffset(
  { kind: 'bullets', bullets: ['a', 'b'], itemOffset: [{ x: 10, y: 20 }, null] },
  0,
  { x: 30, y: 40 },
);
add(
  'withItemOffset فقط جابه‌جایی همان آیتم را عوض می‌کند',
  offsetScene.itemOffset?.[0]?.x === 30 && offsetScene.itemOffset?.[0]?.y === 40 &&
    offsetScene.bullets?.[1] === 'b',
  JSON.stringify(offsetScene.itemOffset),
);

const failed = checks.filter((check) => !check.ok);
for (const check of checks) {
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? `\n    ← ${check.detail}` : ''}`);
}
console.log(`\n${checks.length - failed.length}/${checks.length} بررسیِ کیتِ حرکت سبز`);
if (failed.length) process.exitCode = 1;
