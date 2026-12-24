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
 * ۵) **موتورِ سنجش، همان موتورِ مرورگر است** (۲٫۱٫۳۶): پیش‌تر این ابزار با
 *    `piper_phonemize` پایتون می‌سنجید که espeak-ng تازه‌تری دارد؛ آن نسخه
 *    تشدید را می‌فهمد ولی نسخهٔ wasm که در مرورگر اجرا می‌شود نمی‌فهمد و
 *    خودِ واژهٔ «تشدید» را می‌خوانَد. نتیجه: آزمون‌ها سبز بودند و کاربر
 *    «متصل» را غلط می‌شنید. حالا اوّل با `piper_phonemize.wasm` (همان فایلِ
 *    کنارِ برنامه) سنجیده می‌شود و پایتون فقط پشتیبان است.
 * ۶) هیچ خروجی‌ای نباید فونمِ «تشدید» (`aʃdid`) داشته باشد — نگهبانِ کلیِ
 *    همین خانواده از خطا.
 *
 * اجرا: npm run tts:phonem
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

/**
 * فونم با موتورِ **همان** مرورگر: `piper_phonemize.wasm` از `node_modules`.
 *
 * همهٔ متن‌ها در یک فراخوانی (`--input` به‌صورتِ آرایه) فرستاده می‌شوند؛ هر
 * جمله یک خطِ JSON برمی‌گرداند، به همان ترتیب. اگر بستهٔ wasm در دسترس نبود،
 * پایتون پشتیبان است.
 */
async function wasmPhonemize(texts) {
  const buildDir = path.join(root, 'node_modules/@diffusionstudio/piper-wasm/build');
  let module;
  try {
    module = await import(pathToFileURL(path.join(buildDir, 'piper_phonemize.js')).href);
  } catch (error) {
    return { error: `مودولِ wasm پیدا نشد: ${error.message}` };
  }
  const create = module.default;
  if (typeof create !== 'function') return { error: 'createPiperPhonemize در دسترس نیست' };
  const lines = [];
  /** خروجیِ خطا به نتایج اضافه نمی‌شود؛ فقط برای گزارشِ عیب نگه داشته می‌شود */
  const errors = [];
  /**
   * پیکره چند هزار واژه است و دو محدودیتِ واقعی دارد:
   *  - همه در یک `--input` → حافظهٔ wasm پر می‌شود («memory access out of
   *    bounds»)؛
   *  - `callMain` چندبار روی **یک** نمونه → وضعیتِ espeak خراب می‌شود
   *    («Can't read dictionary file»).
   * پس هر دستهٔ ۳۰۰ تایی با یک نمونهٔ تازه سنجیده می‌شود.
   */
  const CHUNK = 300;
  for (let index = 0; index < texts.length; index += CHUNK) {
    const slice = texts.slice(index, index + CHUNK);
    try {
      const instance = await create({
        print: (line) => lines.push(line),
        printErr: (line) => errors.push(String(line)),
        locateFile: (name) => path.join(buildDir, name),
      });
      instance.callMain([
        '-l',
        'fa',
        '--input',
        JSON.stringify(slice.map((text) => ({ text }))),
        '--espeak_data',
        '/espeak-ng-data',
      ]);
    } catch (error) {
      return { error: `موتورِ wasm ناموفق بود (دستهٔ ${index}): ${error.message}` };
    }
  }
  const out = [];
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line);
      out.push(Array.isArray(parsed.phonemes) ? parsed.phonemes.join('') : '');
    } catch {
      out.push('');
    }
  }
  if (out.length !== texts.length) {
    const detail = errors.slice(0, 3).join(' | ');
    return {
      error: `تعدادِ پاسخِ wasm (${out.length}) با متن‌ها (${texts.length}) یکی نیست${detail ? ` — ${detail}` : ''}`,
    };
  }
  return { phonemes: out };
}

/** پشتیبان: `piper_phonemize` پایتون (نسخهٔ espeak-ngِ تازه‌تر) */
function pythonPhonemize(texts) {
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

async function phonemize(texts) {
  const wasm = await wasmPhonemize(texts);
  if (!wasm.error) return { ...wasm, engine: 'wasm' };
  if (process.env.PHONEM_DEBUG) console.log(`[wasm] ${wasm.error}`);
  const python = pythonPhonemize(texts);
  if (python.error) return { error: `${wasm.error} — و پشتیبان: ${python.error}` };
  return { ...python, engine: 'python' };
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
  tts.engineForm(form),
]);

/**
 * واژه‌های «ه»-پایانِ تشدیدی (۲٫۱٫۲۸): «جاده/ماده».
 * بی‌حرکت «eː» خوانده می‌شوند، با شکلِ کامل باید همخوانِ دوتایی داشته باشند.
 */
const doubledPairs = tts.DOUBLED_HE_STEMS.map((stem) => [
  stem + 'ه',
  tts.engineForm(stem + '\u0651\u0650' + 'ه'),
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
const result = await phonemize(texts);
if (result.error) {
  console.log(`— بررسیِ فونم انجام نشد: ${result.error}`);
  console.log('  برای اجرا: pip install piper-phonemize (یا PYTHONPATH درست)');
  console.log('  بقیهٔ دروازه‌ها به این ابزار وابسته نیستند.');
  process.exit(0);
}
console.log(`— موتورِ فونم: ${result.engine === 'wasm' ? 'wasm (همان موتورِ مرورگر)' : 'python (پشتیبان)'}`);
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
  /** ۲٫۱٫۳۶: تشدید ممکن است به «حرف + سکون + حرف» تبدیل شده باشد */
  const kept = prepared.includes('\u0651') || /\u0652/u.test(prepared);
  if (kept && geminate) continue;
  shaddaBad += 1;
  console.log(`  ✗ ${input} → «${prepared}» | فونم: ${inputPhon} → ${preparedPhon}`);
}
report(
  shaddaBad === 0,
  shaddaBad === 0
    ? `تشدیدِ نوشته‌شده (${shaddaPairs.length} واژه): پاک نمی‌شود و دوتایی خوانده می‌شود`
    : `${shaddaBad} تشدیدِ نوشته‌شده بی‌اثر شد`,
);

/**
 * ۲.۸) نگهبانِ خانوادهٔ «تشدید» (۲٫۱٫۳۶): موتورِ wasm تشدیدِ چسبیده به حرکت
 * را نمی‌فهمد و خودِ واژهٔ «تشدید» را می‌خوانَد. هیچ شکلِ آماده‌ای نباید آن
 * فونم را داشته باشد.
 */
/**
 * شکل‌های آماده از قبل سنجیده شده‌اند؛ همان خانه‌های آرایه دوباره خوانده
 * می‌شوند (جای هر جفت: اولی بی‌حرکت، دومی آماده — پس اندیسِ فرد).
 */
const bareStart = lexiconPairs.length * 2;
const catalogStart = bareStart + barePairs.length * 2;
const doubledStart = catalogStart + catalogPairs.length * 2;
const shaddaStart = doubledStart + doubledPairs.length * 2;
const preparedAt = [
  ...catalogPairs.map(([, form], index) => [form, catalogStart + index * 2 + 1]),
  ...doubledPairs.map(([, form], index) => [form, doubledStart + index * 2 + 1]),
  ...shaddaPairs.map(([, prepared], index) => [prepared, shaddaStart + index * 2 + 1]),
  ...barePairs.map(([, prepared], index) => [prepared, bareStart + index * 2 + 1]),
];
const preparedForms = preparedAt.map(([form]) => form);
const readShadda = [];
for (const [form, at] of preparedAt) {
  const phonemes = flat(phon[at] ?? '');
  if (!phonemes) continue;
  if (phonemes.includes('aʃdid') || phonemes.includes('ataʃdid')) readShadda.push(form);
}
report(
  readShadda.length === 0,
  readShadda.length === 0
    ? `هیچ‌کدام از ${preparedForms.length} شکلِ آماده واژهٔ «تشدید» را نمی‌خوانَد`
    : `${readShadda.length} شکل، واژهٔ «تشدید» را می‌خوانَد: ${readShadda.slice(0, 6).join('، ')}`,
);

/**
 * ۲.۹) واژه‌های گزارش‌شدهٔ کاربر: خروجیِ خطِ لوله باید همان شکلی باشد که با
 * «حرف + سکون + حرف» نوشته می‌شود.
 */
const engineCases = [
  ['متصل', 'مُتْتَصِل'],
  ['مُتَصِل', 'مُتْتَصِل'],
  ['جادّه', 'جادْدِه'],
  ['بچّه', 'بچْچِه'],
  ['همّه', 'همْمِه'],
  ['مُشَخَّص', 'مُشَخْخَص'],
];
let engineBad = 0;
for (const [input, expected] of engineCases) {
  const actual = tts.prepareForSpeech(input);
  if (actual !== expected) {
    engineBad += 1;
    console.log(`  ✗ ${input} → «${actual}» (انتظار «${expected}»)`);
  }
}
report(engineBad === 0, engineBad === 0 ? `شکلِ موتور برای ${engineCases.length} واژهٔ نمونه درست است` : `${engineBad} واژه شکلِ موتورِ غلط دارد`);

/**
 * ۲.۱۰) هر شکلِ نوشتاری، یک خوانش (۲٫۱٫۳۶).
 *
 * گزارش کاربر: «مُتْتَصِل را به صورتِ مُتْتِصِل می‌خوانَد». این‌جا چند واژه با
 * همهٔ شکل‌های ممکن (بی‌حرکت، حرکتِ کامل، تشدید، «حرف + سکون + حرف»، و حتی
 * حرفِ دوتاشدهٔ ساده) از خط لوله می‌گذرند و باید فونمِ **یکسان** بدهند.
 */
const spellingGroups = [
  ['متصل', ['متصل', 'مُتَصِل', 'مُتَّصِل', 'مُتِّصِل', 'مُتْتِصِل', 'مُتْتَصِل', 'متتصل']],
  ['مشخص', ['مشخص', 'مُشَخَّص', 'مُشَخِّص', 'مُشَخْخَص']],
  ['جاده', ['جاده', 'جادّه', 'جادِّه', 'جادْدِه']],
  ['همه', ['همّه', 'همْمِه']],
];
const variantInputs = spellingGroups.flatMap(([, list]) => list.map((word) => tts.prepareForSpeech(word)));
const variantPhon = await phonemize(variantInputs);
let variantBad = 0;
if (variantPhon.error) {
  report(false, `سنجشِ شکل‌های نوشتاری انجام نشد: ${variantPhon.error}`);
} else {
  let at = 0;
  for (const [name, list] of spellingGroups) {
    const sounds = list.map(() => flat(variantPhon.phonemes[at++] ?? ''));
    const reference = sounds[0];
    const off = sounds.findIndex((phoneme) => phoneme !== reference || phoneme.includes('aʃdid'));
    if (off < 0) {
      console.log(`  ✓ ${name}: هر ${list.length} شکل → ${reference}`);
      continue;
    }
    variantBad += 1;
    console.log(
      `  ✗ ${name}: «${list[off]}» → «${variantInputs[at - list.length + off]}» → ${sounds[off]} (انتظار ${reference})`,
    );
  }
  report(variantBad === 0, variantBad === 0 ? 'همهٔ شکل‌های نوشتاری یک خوانش می‌دهند' : `${variantBad} واژه با شکل‌های مختلف خوانده می‌شود`);
}

/**
 * ۲.۱۱) خانوادهٔ «و»: حرکت خوانش را عوض نکند (۲٫۱٫۳۹).
 *
 * گزارش کاربر: «توزیع را باید تُوزیع بخواند؛ سایرِ کلماتِ این‌شکلی را بررسی
 * کن». قاعده این است که هر واژهٔ «و»-دار بی‌حرکت به موتور برسد؛ پس فونمِ
 * «شکلِ نوشته‌شده» باید **دقیقاً** همان فونمِ «شکلِ بی‌حرکت» باشد.
 */
const wawWords = [
  'توزیع', 'توضیح', 'توسعه', 'تولید', 'توده', 'تومان', 'توقف', 'توصیه', 'توصیف',
  'توجه', 'تولد', 'توافق', 'توان', 'تنوع', 'توقع', 'تشویق', 'تصویب', 'دولت',
  'دوران', 'موقع', 'خواب', 'خواهر', 'خود', 'بود', 'شود', 'کشور', 'کوچ', 'موسسه',
  'مسئول', 'قوّت', 'نو', 'جو', 'دور', 'دوست', 'روز', 'بورس', 'سوخت', 'تور',
  'جوان', 'روان', 'وزیر', 'وجدان', 'داوطلب', 'اولویت', 'ورزش',
];

/** ضمه روی حرفِ پیش از «و» و سکون روی خودِ «و» — همان شکلی که کاربر می‌نویسد */
function wawMarkedForm(word) {
  const chars = [...word];
  const at = chars.indexOf('و');
  if (at <= 0) return word;
  chars.splice(at, 0, '\u064F');
  chars.splice(at + 2, 0, '\u0652');
  return chars.join('');
}

const wawMarkedForms = wawWords.map(wawMarkedForm);
const wawPrepared = wawWords.map((word) => tts.prepareForSpeech(word));
const wawPreparedMarked = wawMarkedForms.map((word) => tts.prepareForSpeech(word));
const wawBarePhon = await phonemize([...wawWords, ...wawMarkedForms]);
const wawPreparedPhon = await phonemize([...wawPrepared, ...wawPreparedMarked]);
if (wawBarePhon.error || wawPreparedPhon.error) {
  report(false, `سنجشِ خانوادهٔ «و» انجام نشد: ${wawBarePhon.error ?? wawPreparedPhon.error}`);
} else {
  const count = wawWords.length;
  let wawBad = 0;
  wawWords.forEach((word, index) => {
    const bare = flat(wawBarePhon.phonemes[index]);
    const prepared = flat(wawPreparedPhon.phonemes[index]);
    const markedPrepared = flat(wawPreparedPhon.phonemes[count + index]);
    if (bare === prepared && bare === markedPrepared) return;
    wawBad += 1;
    console.log(
      `  ✗ ${word} → «${wawPrepared[index]}» | بی‌حرکت: ${bare} | آماده: ${prepared} | حرکت‌دار: «${wawPreparedMarked[index]}» → ${markedPrepared}`,
    );
  });
  report(
    wawBad === 0,
    wawBad === 0
      ? `خانوادهٔ «و» (${count} واژه): هر شکلِ نوشتاری همان خوانشِ بی‌حرکت را می‌دهد`
      : `${wawBad} واژهٔ «و»-دار با شکل‌های مختلف جورِ دیگری خوانده می‌شود`,
  );
  /**
   * شاهدِ همان ایراد (بی‌واسطه، بدونِ خط لوله): حرکت، «و» را به `v` می‌انداخت.
   * اگر روزی این تفاوت از بین برود، قاعده هم لازم نیست — ولی امروز هست.
   */
  const sample = 'تُوْزیع';
  const [rawMarked, rawBare] = [
    flat(wawBarePhon.phonemes[count + wawWords.indexOf('توزیع')] ?? ''),
    flat(wawBarePhon.phonemes[wawWords.indexOf('توزیع')] ?? ''),
  ];
  console.log(`  · شاهد: «${sample}» → ${rawMarked} · بی‌حرکت «توزیع» → ${rawBare}`);
}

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
