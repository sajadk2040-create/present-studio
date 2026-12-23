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

const { PRESETS, PRESET_CATEGORIES, PRESET_CATEGORY_LABELS, searchPresets, MOTION_EXAMPLES } = mod;

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });

const motionPresets = PRESETS.filter((preset) => preset.category === 'motion');

/* ---------- ۱. دسته و شمار ---------- */
add(
  'دستهٔ «موشن‌گرافیک» در گالری هست',
  PRESET_CATEGORIES.includes('motion') && Boolean(PRESET_CATEGORY_LABELS.motion),
  PRESET_CATEGORIES.join('، '),
);
add('شانزده نمونه در پنل هست', motionPresets.length === 16, `${motionPresets.length} نمونه`);
add('شانزده رکورد در کتابخانه هست', MOTION_EXAMPLES.length === 16, `${MOTION_EXAMPLES.length} رکورد`);

const ids = motionPresets.map((preset) => preset.id);
add('شناسه‌ی نمونه‌ها یکتاست', new Set(ids).size === ids.length, `${new Set(ids).size}/${ids.length}`);

/* ---------- ۲. ویدیوی مرجع ---------- */
const videos = MOTION_EXAMPLES.map((example) => example.video);
const videoFormat = videos.filter((name) => !/^\d{2}_.+\.(mp4|mov|m4v|webm)$/i.test(name));
add(
  'هر نمونه یک ویدیوی مرجع با نامِ استاندارد دارد',
  videoFormat.length === 0,
  videoFormat.join(' · ') || `${videos.length} ویدیو`,
);
add(
  'ویدیوهای مرجع تکراری نیستند',
  new Set(videos).size === videos.length,
  `${new Set(videos).size}/${videos.length}`,
);

const noVideoInPreset = motionPresets.filter((preset) => !preset.video);
add('نامِ ویدیو به کارتِ پنل هم می‌رسد', noVideoInPreset.length === 0, noVideoInPreset.map((p) => p.name).join(' · ') || 'کامل');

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
