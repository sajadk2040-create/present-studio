#!/usr/bin/env node
/**
 * آزمونِ کتابخانه‌ی «نمونه‌های موشن‌گرافیک» (۲٫۲٫۰).
 *
 * ۱۶ پینِ Pinterest به ۱۶ قالب در پنل «نمونه‌ها» تبدیل شده‌اند. این اسکریپت
 * بی‌نیاز از مرورگر می‌سنجد که:
 *   - هر ۱۶ لینکِ کاربر دقیقاً یک نمونه دارد (و لینکی گم/اضافه نشده)،
 *   - هر نمونه «ظاهر»، «کاربرد»، «امکانات ساخت» و «لازم است» دارد،
 *   - `make()` واقعاً صحنه می‌سازد: شناسه‌ی یکتا، نوعِ معتبر، مدتِ معقول،
 *     عنوان و نریشنِ غیرخالی،
 *   - همان نمونه‌ها در `PRESETS` با دستهٔ «موشن‌گرافیک» و نسبتِ تصویر هستند،
 *   - لینکِ بازنشده با پرچمِ `unavailable` در فهرست می‌ماند (گم نمی‌شود).
 *
 * اجرا: npm run motion:check
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const KINDS = [
  'title', 'map', 'focus', 'highlight', 'gallery', 'chart', 'bullets', 'stats',
  'quote', 'social', 'trail', 'report', 'table', 'newspaper', 'clip', 'spatial', 'org',
];

/** همان ۱۶ لینکی که کاربر داد (به همین ترتیب) */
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

/**
 * Node نمی‌تواند `.ts` را مستقیم بخواند؛ با esbuild هر دو ماژول را در یک
 * فایلِ موقت می‌بندیم و همان را import می‌کنیم (همان کاری که `tts:check` می‌کند).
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

/* ---------- ۱. فهرستِ لینک‌ها ---------- */
add(
  'دستهٔ «موشن‌گرافیک» در گالری هست',
  PRESET_CATEGORIES.includes('motion') && Boolean(PRESET_CATEGORY_LABELS.motion),
  `${PRESET_CATEGORIES.join('، ')}`,
);

add(
  'شانزده نمونه در پنل هست',
  motionPresets.length === 16,
  `${motionPresets.length} نمونه`,
);

const pins = motionPresets.map((preset) => preset.source);
const missingPins = GIVEN_PINS.filter((pin) => !pins.includes(pin));
const extraPins = pins.filter((pin) => !GIVEN_PINS.includes(pin));
add(
  'هر ۱۶ لینکِ کاربر یک نمونه دارد',
  missingPins.length === 0 && extraPins.length === 0,
  [missingPins.length ? `گم: ${missingPins.join(', ')}` : '', extraPins.length ? `اضافه: ${extraPins.join(', ')}` : '']
    .filter(Boolean)
    .join(' · ') || 'همه‌ی لینک‌ها پوشش داده شد',
);

const ids = motionPresets.map((preset) => preset.id);
add('شناسه‌ی نمونه‌ها یکتاست', new Set(ids).size === ids.length, `${new Set(ids).size}/${ids.length}`);

/* ---------- ۲. سه‌گانهٔ ظاهر/کاربرد/امکانات ---------- */
const thin = motionPresets.filter((preset) => {
  if (preset.unavailable) return !preset.look?.trim() || !preset.usage?.trim();
  return !preset.look?.trim() || !preset.usage?.trim() || (preset.capabilities ?? []).length < 2;
});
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

/* ---------- ۳. ساختِ واقعیِ صحنه‌ها ---------- */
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

/* ---------- ۳٫۱ ادعای «شمارش» باید در صحنه هم باشد ---------- */
const claimsCount = motionPresets.filter((preset) => (preset.capabilities ?? []).join(' ').includes('شمارش'));
const countingPresets = claimsCount.filter((preset) =>
  preset.build().some((scene) => {
    if (scene.kind === 'stats') {
      return scene.stats.some((stat) => stat.parts?.value?.emphasis === 'count' || stat.parts?.value?.emphasis === 'countDown');
    }
    if (scene.kind === 'chart') return Boolean(scene.chart.rhythm);
    return false;
  }),
);
add(
  'هر نمونه‌ای که «شمارشِ اعداد» را وعده می‌دهد، واقعاً عدد شمرده‌شده دارد',
  claimsCount.length > 0 && countingPresets.length === claimsCount.length,
  `${countingPresets.length}/${claimsCount.length} — ${claimsCount
    .filter((preset) => !countingPresets.includes(preset))
    .map((preset) => preset.name)
    .join(' · ') || 'کامل'}`,
);

/* ---------- ۴. لینکِ بازنشده ---------- */
const unreachable = motionPresets.filter((preset) => preset.unavailable);
add(
  'لینکِ بازنشده با پرچمِ «باز نشد» در فهرست می‌ماند',
  unreachable.length === 1 && unreachable[0].source === 'https://pin.it/5smASg7xD',
  unreachable.map((p) => `${p.name} ← ${p.source}`).join(' · ') || 'هیچ',
);

/* ---------- ۵. جست‌وجو ---------- */
const byCapability = searchPresets(motionPresets, 'شمارش');
add(
  'جست‌وجو در «امکانات ساخت» هم می‌گردد',
  byCapability.length > 0,
  `${byCapability.length} نتیجه برای «شمارش»`,
);
const byUsage = searchPresets(motionPresets, 'استوری');
add('جست‌وجو در «کاربرد» هم می‌گردد', byUsage.length > 0, `${byUsage.length} نتیجه برای «استوری»`);

/* ---------- گزارش ---------- */
const failed = checks.filter((check) => !check.ok);
for (const check of checks) {
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? `\n    ← ${check.detail}` : ''}`);
}
console.log(
  `\n${checks.length - failed.length}/${checks.length} بررسیِ کتابخانهٔ موشن‌گرافیک سبز — ` +
    `${motionPresets.length} نمونه، ${sceneTotal} صحنه، ${MOTION_EXAMPLES.length} رکورد`,
);
if (failed.length) process.exitCode = 1;
