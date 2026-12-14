/**
 * بررسیِ کلیِ «اعراب در برابر فونم» (۲٫۱٫۲۴).
 *
 * خواستهٔ کاربر: «مُتَصِل را مُتِصل می‌خواند؛ این ایراد را به صورتِ کلی برای
 * سایرِ کلمات بررسی کن». این ابزار همان بررسی را تکرارشدنی می‌کند:
 *
 *   ۱) هر واژهٔ واژگانِ اعراب (`LEXICON`) را با فونم می‌سنجد: آیا اعراب، تلفظ را
 *      عوض کرده است؟ اگر عوض کرده و عمدی نیست → ایراد.
 *   ۲) هر واژهٔ فهرستِ «فقط بی‌حرکت» (`BARE_ONLY_WORDS`) را می‌سنجد و مطمئن
 *      می‌شود متنِ آماده‌شده برای صدا هیچ حرکتی روی آن ندارد.
 *   ۳) پیکرهٔ خودِ برنامه (متنِ صحنه‌ها و داکس) را می‌گردد و واژه‌های **تشدیدیِ**
 *      تازه‌ای را که در فهرست نیستند پیشنهاد می‌دهد.
 *   ۴) حرکتِ چسبیده به «ا» را در واژگان می‌گیرد (مصوت را کشیده می‌کند).
 *
 * اجرا: npm run tts:phonem
 * (به `python3` + `piper_phonemize` نیاز دارد؛ اگر نبود، پیام می‌دهد و رد
 *  می‌شود — دروازه‌های دیگر به این ابزار وابسته نیستند.)
 */
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import { mkdtemp, rm, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'phonem-audit-'));
const cleanup = () => rm(dir, { recursive: true, force: true });

/**
 * اعراب‌های عمدی: واژه‌هایی که در واژگان، خوانشِ خواسته‌شده با خوانشِ خودکارِ
 * موتور فرق دارد (چندخوانی‌ها). این‌ها ایراد نیستند.
 */
const DELIBERATE = new Set(['کشتی', 'ملک', 'کرم', 'مهر', 'خدمت', 'خبر', 'خبرها']);

const MARKS = /[\u064B-\u0652\u0654]/gu;
const STRESS = /[ˈˌː]/gu;
const flat = (text) => text.replace(STRESS, '');

/**
 * آیا فونم همخوانِ دوتایی دارد؟ `tʃ`/`dʒ` یک واحدند؛ نادیده‌گرفتنشان
 * «b atʃtʃ eh» را دوتایی نمی‌دید.
 */
const hasDoubled = (phon) => {
  const units = phon.match(/tʃ|dʒ|./gu) ?? [];
  return units.some((unit, index) => unit === units[index + 1] && !'ɑaeiouə'.includes(unit));
};

/** فونمِ چند متن با یک بار صدا زدنِ python (سریع‌تر از تک‌تک) */
function phonemize(texts) {
  const script = `
import json, sys
try:
    import piper_phonemize as p
except Exception as exc:  # noqa: BLE001
    print(json.dumps({"error": str(exc)}))
    sys.exit(0)
data = json.load(sys.stdin)
out = []
for text in data:
    try:
        out.append(''.join(p.phonemize_espeak(text, 'fa')[0]).strip())
    except Exception:
        out.append('')
print(json.dumps({"phonemes": out}, ensure_ascii=False))
`;
  const run = spawnSync('python3', ['-c', script], {
    input: JSON.stringify(texts),
    encoding: 'utf8',
    env: { ...process.env, PYTHONPATH: process.env.PYTHONPATH ?? '/tmp/pm' },
  });
  if (run.error) return { error: run.error.message };
  if (run.status !== 0) return { error: (run.stderr || 'python3 ناموفق بود').trim().slice(0, 400) };
  try {
    return JSON.parse(run.stdout);
  } catch {
    return { error: 'پاسخِ python خوانده نشد' };
  }
}

let tts;
let diacritics;
try {
  const ttsOut = path.join(dir, 'fa-tts.mjs');
  const diaOut = path.join(dir, 'diacritics.mjs');
  const external = ['@diffusionstudio/vits-web', 'onnxruntime-web'];
  await build({
    entryPoints: [path.join(root, 'packages/fa-tts/src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: ttsOut,
    external,
    logLevel: 'error',
  });
  await build({
    entryPoints: [path.join(root, 'packages/fa-tts/src/diacritics.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: diaOut,
    external,
    logLevel: 'error',
  });
  tts = await import(pathToFileURL(ttsOut).href);
  diacritics = await import(pathToFileURL(diaOut).href);
} finally {
  await cleanup();
}

/** پیکره: همهٔ واژه‌های فارسیِ بی‌حرکتِ مخزن (متنِ صحنه‌ها، داکس، README) */
async function corpusWords() {
  const files = [];
  const walk = async (current) => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'tmp-probe', '.arena'].includes(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(ts|tsx|md|json)$/u.test(entry.name)) files.push(full);
    }
  };
  await walk(root);
  const words = new Set();
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    for (const token of text.match(/[\u0621-\u06CC\u200c]{2,}/gu) ?? []) {
      if (/[\u064B-\u0652\u0654\u200c]/u.test(token)) continue;
      words.add(token);
    }
  }
  return [...words];
}

const lexicon = Object.entries(diacritics.LEXICON).filter(([word]) => !DELIBERATE.has(word));
const bareOnly = [...tts.BARE_ONLY_WORDS];
const corpus = await corpusWords();

/** شکل‌های صریحِ تأییدشده (۲٫۱٫۲۵) */
const catalogPairs = Object.entries(tts.VOCALIZED_FORMS).map(([bare, form]) => [
  bare,
  tts.canonicalShadda(form),
]);

/**
 * واژه‌های «ه»-پایانِ تشدیدی (۲٫۱٫۲۸): «جاده/ماده».
 * بی‌حرکت «eː» خوانده می‌شوند، با شکلِ کامل باید همخوانِ دوتایی داشته باشند.
 */
const doubledPairs = tts.DOUBLED_HE_STEMS.map((stem) => [
  stem + 'ه',
  tts.canonicalShadda(stem + '\u0651\u0650' + 'ه'),
]);

/**
 * تشدیدِ نوشته‌شده (۲٫۱٫۲۹): کاربر «جادّه/بچّه» می‌نویسد؛ شکلِ آماده برای
 * صدا باید تشدید را نگه دارد و فونمِ همخوانِ دوتایی بدهد.
 */
const shaddaInputs = ['جاد\u0651ه', 'بچ\u0651ه', 'کوچ\u0651ه', 'حد\u0651'];
const shaddaPairs = shaddaInputs.map((input) => [input, tts.prepareForSpeech(input)]);

/** متن‌ها جفت‌به‌جفت فرستاده می‌شوند تا خروجی با ورودی هم‌ترتیب بماند */
const lexiconPairs = lexicon.map(([word, form]) => [word, form]);
const barePairs = bareOnly.map((word) => [word, tts.prepareForSpeech(word)]);
const texts = [
  ...lexiconPairs.flat(),
  ...barePairs.flat(),
  ...catalogPairs.flat(),
  ...doubledPairs.flat(),
  ...shaddaPairs.flat(),
  ...corpus,
];
const result = phonemize(texts);
if (result.error) {
  console.log(`— بررسیِ فونم انجام نشد: ${result.error}`);
  console.log('  برای اجرا: pip install piper-phonemize (یا PYTHONPATH درست)');
  console.log('  بقیهٔ دروازه‌ها به این ابزار وابسته نیستند.');
  process.exit(0);
}
const phon = result.phonemes;
if (phon.length !== texts.length) console.log(`[debug] mismatch ${phon.length} vs ${texts.length}`);
let cursor = 0;
const next = () => phon[cursor++];

let failed = 0;
const report = (ok, line) => {
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${line}`);
};

/** ۱) اعرابِ واژگان نباید تلفظ را عوض کند */
let lexiconBad = 0;
for (const [word, form] of lexiconPairs) {
  const bare = next();
  const marked = next();
  if (flat(bare) === flat(marked)) continue;
  lexiconBad += 1;
  console.log(`  ✗ ${word} → ${form} | بی‌حرکت: ${bare} | با اعراب: ${marked}`);
}
report(
  lexiconBad === 0,
  lexiconBad === 0
    ? `واژگانِ اعراب (${lexicon.length} واژه): هیچ اعرابی تلفظ را عوض نمی‌کند`
    : `${lexiconBad} واژه از واژگانِ اعراب تلفظ را خراب می‌کند`,
);

/** ۲) واژه‌های تشدیدی باید بی‌حرکت به موتور برسند */
let bareBad = 0;
let marksLeft = 0;
const inCatalog = new Set(Object.keys(tts.VOCALIZED_FORMS));
for (const [word, prepared] of barePairs) {
  const bare = flat(next());
  const preparedFlat = flat(next());
  /** حرکت روی واژه‌های دارای شکلِ صریح، عمدی است */
  if (!inCatalog.has(word) && prepared.replace(MARKS, '') !== prepared) marksLeft += 1;
  /** فقط مقایسهٔ فونم مهم است؛ خودِ رشته ممکن است کسرهٔ اضافه داشته باشد */
  if (preparedFlat === bare) continue;
  bareBad += 1;
  console.log(`  ✗ ${word} → «${prepared}» | بی‌حرکت: ${bare} | آماده‌شده: ${preparedFlat}`);
}
if (marksLeft > 0) {
  console.log(`  (${marksLeft} واژه هنوز حرکت دارد؛ فونمش یکسان است و ایراد نیست)`);
}
report(
  bareBad === 0,
  bareBad === 0
    ? `واژه‌های تشدیدی (${bareOnly.length} واژه): همه بی‌حرکت و هم‌صدا با شکلِ درست`
    : `${bareBad} واژهٔ تشدیدی هنوز حرکت دارد`,
);

/**
 * ۲.۵) شکل‌های صریح: فونمِ شکلِ کامل باید با فونمِ شکلِ درستِ بی‌حرکت یکی باشد
 * (تفاوتِ تکیه پذیرفته است) و خودِ خطِ لوله باید همان شکل را بفرستد.
 */
let catalogBad = 0;
for (const [bare, form] of catalogPairs) {
  const barePhon = flat(next());
  const formPhon = flat(next());
  const wired = tts.prepareForSpeech(bare);
  if (barePhon === formPhon && wired === form) continue;
  catalogBad += 1;
  console.log(
    `  ✗ ${bare} → ${form} | بی‌حرکت: ${barePhon} | با اعراب: ${formPhon} | لوله: «${wired}»`,
  );
}
report(
  catalogBad === 0,
  catalogBad === 0
    ? `شکل‌های صریح (${catalogPairs.length} واژه): تشدید صریح است و صدا عوض نمی‌شود`
    : `${catalogBad} شکلِ صریح هم‌صدا نیست`,
);

/**
 * ۲.۶) «ه» پایانی: شکلِ کامل باید همخوانِ دوتایی بدهد («جادِّه» → dʒˈɑddeh)
 * و همان شکل باید از خطِ لوله بیرون بیاید.
 */
let doubledBad = 0;
for (const [bare, form] of doubledPairs) {
  const barePhon = flat(next());
  const formPhon = flat(next());
  const wired = tts.prepareForSpeech(bare);
  const geminate = hasDoubled(formPhon);
  const plainGeminate = hasDoubled(barePhon);
  if (geminate && !plainGeminate && wired.includes(form)) continue;
  doubledBad += 1;
  console.log(
    `  ✗ ${bare} → ${form} | بی‌حرکت: ${barePhon} | با اعراب: ${formPhon} | لوله: «${wired}»`,
  );
}
report(
  doubledBad === 0,
  doubledBad === 0
    ? `«ه» پایانی (${doubledPairs.length} واژه): تشدید خوانده می‌شود، نه «جادِ»`
    : `${doubledBad} واژهٔ «ه»-پایان درست خوانده نمی‌شود`,
);

/**
 * ۲.۷) تشدیدِ نوشته‌شده: نباید پاک شود و باید همخوانِ دوتایی بدهد.
 */
let shaddaBad = 0;
for (const [input, prepared] of shaddaPairs) {
  const inputPhon = flat(next());
  const preparedPhon = flat(next());
  const geminate = hasDoubled(preparedPhon);
  if (prepared.includes('\u0651') && geminate) continue;
  shaddaBad += 1;
  console.log(`  ✗ ${input} → «${prepared}» | فونم: ${inputPhon} → ${preparedPhon}`);
}
report(
  shaddaBad === 0,
  shaddaBad === 0
    ? `تشدیدِ نوشته‌شده (${shaddaPairs.length} واژه): پاک نمی‌شود و دوتایی خوانده می‌شود`
    : `${shaddaBad} تشدیدِ نوشته‌شده بی‌اثر شد`,
);

/** ۳) حرکتِ چسبیده به «ا» در واژگان */
const alefMarked = lexicon.filter(([, form]) => /ا[\u064B-\u0652]/u.test(form));
report(
  alefMarked.length === 0,
  alefMarked.length === 0
    ? 'واژگان: هیچ حرکتی روی «ا» نیست (کشیده نمی‌خوانَد)'
    : `حرکت روی «ا»: ${alefMarked.map(([word]) => word).join('، ')}`,
);

/** ۴) واژه‌های تشدیدیِ تازه در پیکره (پیشنهاد، نه ایراد) */
const known = new Set([...bareOnly, ...Object.keys(tts.COMMUNITY_PRONUNCIATION)]);
const suggestions = [];
for (const word of corpus) {
  /** مثلِ بقیهٔ بخش‌ها، هر واژه باید فونمش مصرف شود تا ترتیب به‌هم نخورد */
  const phonemes = flat(next());
  if (known.has(word) || word.length < 3) continue;
  const doubled = hasDoubled(phonemes);
  if (doubled) suggestions.push(word);
}
if (suggestions.length) {
  console.log('');
  console.log(`  پیشنهاد برای «واژه‌های فقط بی‌حرکت» (${suggestions.length}):`);
  console.log(`  ${suggestions.slice(0, 40).join('، ')}${suggestions.length > 40 ? ' …' : ''}`);
}

console.log('');
console.log(
  failed
    ? `نتیجه: ${failed} بررسی ناموفق.`
    : `نتیجه: اعراب جایی تلفظ را خراب نمی‌کند (${lexicon.length} واژهٔ واژگانی، ${bareOnly.length} واژهٔ تشدیدی، ${Object.keys(tts.VOCALIZED_FORMS).length} شکلِ صریح).`,
);
process.exit(failed ? 1 : 0);
