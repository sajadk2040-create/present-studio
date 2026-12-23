#!/usr/bin/env node
/**
 * آزمونِ کتابخانه‌ی «نمونه‌های موشن‌گرافیک» (۲٫۲٫۰؛ بازنویسیِ ۲٫۳٫۰).
 *
 * ۱۶ نمونه حالا از **ویدیوهای مرجع** ساخته شده‌اند (برنچِ refs-videos، ۴۱ فایل).
 * این اسکریپت بی‌نیاز از مرورگر می‌سنجد که:
 *   - ۱۶ نمونه با شناسه و ویدیوی یکتا هست، نامِ ویدیوها با الگویِ `NN_…` می‌خواند،
 *   - هر نمونه «ظاهر»، «کاربرد»، دستِ‌کم دو «امکانِ ساخت» و «لازم است» دارد،
 *   - `make()` واقعاً صحنه می‌سازد: نوعِ معتبر، شناسهٔ یکتا، عنوان و نریشنِ
 *     غیرخالی، مدتِ ۳ تا ۲۰ ثانیه، هم‌خوانیِ آیکون با صحنهٔ اول،
 *   - پین‌های تأییدشده فقط از میانِ همان ۱۶ لینکِ کاربرند و تکراری نیستند،
 *   - هر نمونه‌ای که «شمارشِ اعداد» وعده می‌دهد، واقعاً عددِ شمرده‌شده دارد،
 *   - برگه‌های مرجعِ فریم‌ها در `docs/refs/` موجودند.
 *
 * اجرا: npm run motion:check
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const KINDS = [
  'title', 'map', 'focus', 'highlight', 'gallery', 'chart', 'bullets', 'stats',
  'quote', 'social', 'trail', 'report', 'table', 'newspaper', 'clip', 'spatial', 'org',
];

/** همان ۱۶ لینکی که کاربر داد */
const GIVEN_PINS = [
  'https://pin.it/6JO2idDN2',
  'https://pin.it/6TC6vuBKz',
  'https://pin.it/39djKIYfq',
  'https://pin.it/5Xod9Xozo',
  'https://pin.it/1qkyGlP5K',
  'https://pin.it/4CkFpz72k',
  'https://pin.it/2prUQRV8O',
  'https://pin.it/4Ug9Y56AZ',
  'https://pin.it/5smASg7xD',
  'https://pin.it/7tuLh58m1',
  'https://pin.it/3bttXM0I9',
  'https://pin.it/3evZP37ai',
  'https://pin.it/rBLGrJOWv',
  'https://pin.it/1f9tgOtw6',
  'https://pin.it/6hPVapTLm',
  'https://pin.it/34EsP4bS2',
];

const REF_SHEETS = [
  'docs/refs/all-41-thumbs.jpg',
  'docs/refs/group-a-06-20-21-23.jpg',
  'docs/refs/group-b-25-26-29-37.jpg',
  'docs/refs/group-c-09-31-02-12.jpg',
  'docs/refs/group-d-32-35-30-08.jpg',
  'docs/refs/group-e-03-10-16-37.jpg',
  'docs/refs/group-f-19-24-39-13.jpg',
];

/**
 * Node نمی‌تواند `.ts` را مستقیم بخواند؛ با esbuild هر دو ماژول را در یک فایلِ
 * موقت می‌بندیم و همان را import می‌کنیم (همان کاری که `tts:check` می‌کند).
 */
const dir = await mkdtemp(path.join(tmpdir(), 'motion-check-'));
const outfile = path.join(dir, 'bundle.mjs');
const entry = path.join(dir, 'entry.ts');
await writeFile(
  entry,
  [
    `export * from ${JSON.stringify(path.resolve('src/lib/presets.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/motionLibrary.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/motionStyles.ts'))};`,
  ].join('\n'),
);
await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
const mod = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const {
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_CATEGORY_LABELS,
  searchPresets,
  MOTION_EXAMPLES,
  STYLE_KITS,
  MOTION_TASTES,
  MOTION_TASTE_LABELS,
} = mod;

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });

const motionPresets = PRESETS.filter((preset) => preset.category === 'motion');

/* ---------- ۱. دسته و شمار ---------- */
add(
  'دستهٔ «موشن‌گرافیک» در گالری هست',
  PRESET_CATEGORIES.includes('motion') && Boolean(PRESET_CATEGORY_LABELS.motion),
  PRESET_CATEGORIES.join('، '),
);
add('بیست‌وچهار نمونه در پنل هست', motionPresets.length === 24, `${motionPresets.length} نمونه`);
add('بیست‌وچهار رکورد در کتابخانه هست', MOTION_EXAMPLES.length === 24, `${MOTION_EXAMPLES.length} رکورد`);

const ids = motionPresets.map((preset) => preset.id);
add('شناسه‌ی نمونه‌ها یکتاست', new Set(ids).size === ids.length, `${new Set(ids).size}/${ids.length}`);

/* ---------- ۲. منبعِ بصری: ویدیو یا ارجاعِ سبک ---------- */
const videos = MOTION_EXAMPLES.map((example) => example.video).filter(Boolean);
const videoFormat = videos.filter((name) => !/^\d{2}_.+\.(mp4|mov|m4v|webm)$/i.test(name));
add(
  'هر ویدیوی مرجع نامِ استاندارد دارد',
  videoFormat.length === 0,
  videoFormat.join(' · ') || `${videos.length} ویدیو`,
);
add(
  'ویدیوهای مرجع تکراری نیستند',
  new Set(videos).size === videos.length,
  `${new Set(videos).size}/${videos.length}`,
);

/** نمونه‌های سبک‌محور ویدیو ندارند، پس باید ارجاعِ بصریِ صریح داشته باشند */
const styleOnly = MOTION_EXAMPLES.filter((example) => !example.video);
const noRef = styleOnly.filter((example) => !example.ref?.trim());
add(
  'هر نمونهٔ بی‌ویدیو ارجاعِ بصری (برگهٔ فریم) دارد',
  noRef.length === 0,
  noRef.map((example) => example.id).join(' · ') || `${styleOnly.length} نمونهٔ سبک‌محور`,
);

const videoMismatch = motionPresets.filter((preset) => {
  const example = MOTION_EXAMPLES.find((item) => `motion-${item.id}` === preset.id);
  return (example?.video || undefined) !== preset.video;
});
add('نامِ ویدیو به کارتِ پنل هم می‌رسد', videoMismatch.length === 0, videoMismatch.map((p) => p.name).join(' · ') || 'کامل');

/* ---------- ۳. سه‌گانهٔ ظاهر/کاربرد/امکانات ---------- */
const thin = motionPresets.filter(
  (preset) => !preset.look?.trim() || !preset.usage?.trim() || (preset.capabilities ?? []).length < 2,
);
add(
  'هر نمونه ظاهر، کاربرد و دستِ‌کم دو «امکانِ ساخت» دارد',
  thin.length === 0,
  thin.map((preset) => preset.name).join(' · ') || 'کامل',
);

const noNeeds = motionPresets.filter((preset) => !(preset.needs ?? []).length);
add('هر نمونه می‌گوید چه چیزی از کاربر لازم است', noNeeds.length === 0, noNeeds.map((p) => p.name).join(' · ') || 'کامل');

const noAspect = motionPresets.filter((preset) => !preset.aspect);
add('هر نمونه نسبتِ تصویرِ مقصدش را می‌داند', noAspect.length === 0, noAspect.map((p) => p.name).join(' · ') || 'کامل');

const badEasing = motionPresets.filter(
  (preset) => !['smooth', 'gentle', 'snappy', 'dramatic', 'linear'].includes(preset.easing),
);
add('حسِ حرکتِ هر نمونه معتبر است', badEasing.length === 0, badEasing.map((p) => p.name).join(' · ') || 'کامل');

/* ---------- ۴. ساختِ واقعیِ صحنه‌ها ---------- */
const buildProblems = [];
let sceneTotal = 0;
const seenIds = new Set();
for (const preset of motionPresets) {
  const scenes = preset.build();
  sceneTotal += scenes.length;
  if (!scenes.length) buildProblems.push(`${preset.name}: صحنه ندارد`);
  if (scenes.length !== preset.count) buildProblems.push(`${preset.name}: count=${preset.count} ولی ${scenes.length} صحنه`);
  for (const scene of scenes) {
    if (!KINDS.includes(scene.kind)) buildProblems.push(`${preset.name}: نوعِ ناشناخته ${scene.kind}`);
    if (seenIds.has(scene.id)) buildProblems.push(`${preset.name}: شناسهٔ تکراری ${scene.id}`);
    seenIds.add(scene.id);
    if (!scene.title?.trim()) buildProblems.push(`${preset.name}: بی‌عنوان`);
    if (!scene.narration?.trim()) buildProblems.push(`${preset.name}: بی‌نریشن`);
    if (!(scene.duration >= 3 && scene.duration <= 20)) {
      buildProblems.push(`${preset.name}: مدتِ ${scene.duration} ثانیه بیرون از بازهٔ ۳ تا ۲۰`);
    }
  }
  const first = scenes[0];
  if (first && preset.kind !== first.kind) {
    buildProblems.push(`${preset.name}: آیکون ${preset.kind} با صحنهٔ اول ${first.kind} نمی‌خواند`);
  }
}
add(
  'هر نمونه صحنه‌ی معتبر می‌سازد (نوع، شناسه، عنوان، نریشن، مدت)',
  buildProblems.length === 0,
  buildProblems.slice(0, 4).join(' · ') || `${sceneTotal} صحنه`,
);
add(
  'شناسهٔ همهٔ صحنه‌های ساخته‌شده یکتاست',
  new Set(seenIds).size === sceneTotal,
  `${new Set(seenIds).size}/${sceneTotal}`,
);

/* ---------- ۴٫۱ ادعای «شمارش» ---------- */
const claimsCount = motionPresets.filter((preset) => (preset.capabilities ?? []).join(' ').includes('شمارش'));
const countingPresets = claimsCount.filter((preset) =>
  preset.build().some((scene) => {
    if (scene.kind === 'stats') {
      return scene.stats.some(
        (stat) => stat.parts?.value?.emphasis === 'count' || stat.parts?.value?.emphasis === 'countDown',
      );
    }
    if (scene.kind === 'chart') return Boolean(scene.chart.rhythm);
    return false;
  }),
);
add(
  'هر نمونه‌ای که «شمارش» را وعده می‌دهد، عددِ شمرده‌شده دارد',
  claimsCount.length > 0 && countingPresets.length === claimsCount.length,
  `${countingPresets.length}/${claimsCount.length}`,
);

/* ---------- ۵. پین‌ها و قطعیتِ نگاشت ---------- */
const withPin = MOTION_EXAMPLES.filter((example) => example.pin);
const confirmed = withPin.filter((example) => example.match === 'confirmed');
const likely = withPin.filter((example) => example.match === 'likely');
const strayPins = withPin.filter((example) => !GIVEN_PINS.includes(example.pin));
const dupPins = withPin.filter((example, index) => withPin.findIndex((other) => other.pin === example.pin) !== index);

add(
  'پین‌ها فقط از میانِ همان ۱۶ لینک‌اند و تکراری نیستند',
  strayPins.length === 0 && dupPins.length === 0,
  [
    strayPins.length ? `ناشناخته: ${strayPins.map((e) => e.pin).join(', ')}` : '',
    dupPins.length ? `تکراری: ${dupPins.map((e) => e.pin).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ') || `${withPin.length} پین، ${MOTION_EXAMPLES.length - withPin.length} بی‌پین`,
);

add(
  'هر پین یا «قطعی» است یا «احتمالی» — نه بی‌برچسب',
  withPin.every((example) => example.match === 'confirmed' || example.match === 'likely'),
  `${confirmed.length} قطعی، ${likely.length} احتمالی`,
);

const noPinTitle = withPin.filter((example) => !example.pinTitle?.trim());
add('هر پین عنوانِ خوانده‌شده هم دارد', noPinTitle.length === 0, noPinTitle.map((e) => e.id).join(' · ') || 'کامل');

const unrepresented = GIVEN_PINS.filter((pin) => !withPin.some((example) => example.pin === pin));
add(
  'تنها پینِ بی‌نمونه، همان لینکِ بازنشده است',
  unrepresented.length === 1 && unrepresented[0] === 'https://pin.it/5smASg7xD',
  unrepresented.join(', ') || 'هیچ',
);

/* ---------- ۶. برگه‌های مرجع ---------- */
const missingSheets = REF_SHEETS.filter((file) => !existsSync(file));
add('برگه‌های مرجعِ فریم‌ها در docs/refs هست', missingSheets.length === 0, missingSheets.join(' · ') || `${REF_SHEETS.length} برگه`);

/* ---------- ۷. جست‌وجو ---------- */
const byCapability = searchPresets(motionPresets, 'شمارش');
add('جست‌وجو در «امکانات ساخت» هم می‌گردد', byCapability.length > 0, `${byCapability.length} نتیجه برای «شمارش»`);
const byUsage = searchPresets(motionPresets, 'کیس‌استادی');
add('جست‌وجو در «کاربرد» هم می‌گردد', byUsage.length > 0, `${byUsage.length} نتیجه برای «کیس‌استادی»`);

/* ---------- ۸. سبک‌ها و سلیقه‌ها (۲٫۵٫۰) ---------- */
const kitIds = STYLE_KITS.map((kit) => kit.id);
const unknownStyle = MOTION_EXAMPLES.filter((example) => !kitIds.includes(example.style));
add(
  'هر نمونه به یک سبکِ شناخته‌شده وصل است',
  unknownStyle.length === 0,
  unknownStyle.map((example) => `${example.id}:${example.style}`).join(' · ') || `${kitIds.length} سبک`,
);

const unusedKits = kitIds.filter((id) => !MOTION_EXAMPLES.some((example) => example.style === id));
add('هر سبک دستِ‌کم یک نمونه دارد', unusedKits.length === 0, unusedKits.join(' · ') || 'کامل');

const TAKE = ['dark', 'light', 'pastel', 'luxe'];
const badTaste = STYLE_KITS.filter((kit) => !TAKE.includes(kit.taste));
add(
  'سلیقهٔ هر سبک از چهار گروهِ پوسته است',
  badTaste.length === 0,
  TAKE.map((taste) => `${MOTION_TASTE_LABELS[taste]}: ${MOTION_EXAMPLES.filter((example) => STYLE_KITS.find((kit) => kit.id === example.style)?.taste === taste).length}`).join(' · '),
);

const thinTaste = TAKE.filter(
  (taste) =>
    MOTION_EXAMPLES.filter((example) => STYLE_KITS.find((kit) => kit.id === example.style)?.taste === taste).length < 2,
);
add(
  'هر سلیقه دستِ‌کم دو نمونه دارد (پوششِ سلیقه‌ها)',
  thinTaste.length === 0 && MOTION_TASTES.length === TAKE.length,
  thinTaste.length ? thinTaste.join(' · ') : TAKE.join(' · '),
);

const badHex = STYLE_KITS.filter((kit) => !/^#[0-9a-f]{6}$/i.test(kit.accent));
const badSwatch = STYLE_KITS.filter((kit) => kit.swatches.length !== 3 || kit.swatches.some((c) => !/^#[0-9a-f]{6}$/i.test(c)));
add(
  'رنگِ لهجه و سه رنگِ نمایشیِ هر سبک معتبر است',
  badHex.length === 0 && badSwatch.length === 0,
  [...badHex, ...badSwatch].map((kit) => kit.id).join(' · ') || `${STYLE_KITS.length} سبک`,
);

const noStyleOnCard = motionPresets.filter((preset) => !preset.styleName || !preset.theme || !preset.accent || !preset.taste || (preset.swatches ?? []).length !== 3);
add(
  'هر کارتِ پنل سبک، پوسته، لهجه و نوارِ رنگ را با خودش دارد',
  noStyleOnCard.length === 0,
  noStyleOnCard.map((p) => p.name).join(' · ') || 'کامل',
);

const badType = MOTION_EXAMPLES.flatMap((example) =>
  example
    .make()
    .filter((scene) => scene.typeStyle)
    .filter(
      (scene) =>
        !['none', 'words', 'lines'].includes(scene.typeStyle.reveal) ||
        !['none', 'underline'].includes(scene.typeStyle.guide),
    )
    .map((scene) => `${example.id}:${scene.kind}`),
);
add('پکِ تایپوگرافیِ نمونه‌ها مقدارِ معتبر دارد', badType.length === 0, badType.join(' · ') || 'کامل');

const typedScenes = MOTION_EXAMPLES.flatMap((example) =>
  example.make().filter((scene) => scene.typeStyle && scene.typeStyle.reveal !== 'none'),
);
add(
  'الگوی «ورودِ کلمه‌به‌کلمه» دستِ‌کم در چند نمونه هست',
  typedScenes.length >= 3,
  `${typedScenes.length} صحنه`,
);

const withThemeInApp = motionPresets.filter((preset) => preset.theme && preset.accent);
add(
  'سبک با یک کلیک پوسته و رنگِ لهجه را ست می‌کند',
  withThemeInApp.length === motionPresets.length,
  `${withThemeInApp.length}/${motionPresets.length}`,
);

/* ---------- گزارش ---------- */
const failed = checks.filter((check) => !check.ok);
for (const check of checks) {
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? `\n    ← ${check.detail}` : ''}`);
}
console.log(
  `\n${checks.length - failed.length}/${checks.length} بررسیِ کتابخانهٔ موشن‌گرافیک سبز — ` +
    `${motionPresets.length} نمونه، ${sceneTotal} صحنه، ${withPin.length} پین (${confirmed.length} قطعی، ${likely.length} احتمالی)`,
);
if (failed.length) process.exitCode = 1;
