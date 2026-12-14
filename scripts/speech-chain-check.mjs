/**
 * آزمونِ «مسیرِ واقعیِ صدا» (۲٫۱٫۳۸).
 *
 * گزارشِ کاربر: «مُتْتَصِل را همچنان مُتْتِصِل می‌خواند و کریدور را کِریدور».
 * سنجش‌های پیشین فقط فونمِ واژه را می‌دیدند، نه **متنی که واقعاً به مدل
 * می‌رسد**. ایراد همان‌جا بود: برنامه متن را آماده می‌کرد («کریدور شرق») و
 * موتورِ صدا (`fa-tts`) آن را یک‌بار دیگر با پیش‌فرض‌های خودش آماده می‌کرد؛
 * نتیجه «کریدورِ شَرق» بود و espeak آن را `kˌoridˈore ʃˈarq` می‌خواند —
 * همان «کِریدور» که کاربر می‌شنید.
 *
 * این آزمون زنجیرهٔ کامل را می‌سنجد، نه یک حلقه را:
 *
 *   صحنه → `modelSpeechText` (همان متنی که پنل نشان می‌دهد و به مدل می‌رود)
 *        → `sentenceForModel` (بدونِ آماده‌سازیِ دوباره)
 *        → فونمِ `piper_phonemize.wasm` (همان موتورِ مرورگر)
 *
 * اجرا: npm run tts:chain
 */
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'fa-tts-chain-'));
const localStub = path.join(dir, 'local-stub.ts');
const serverStub = path.join(dir, 'server-stub.ts');
const communityStub = path.join(dir, 'community-stub.ts');
const vitsStub = path.join(dir, 'vits-stub.ts');
const entry = path.join(dir, 'entry.mjs');
const outfile = path.join(dir, 'chain.mjs');

const localStubSource = `
export const localTts = {
  get ready() { return true; },
  getInfo() { return { supported: true, prepared: true, warm: true, loading: false, busy: false, percent: 100, error: null, message: null }; },
  async ensureReady() { return true; },
  async synthesize() { return new Blob([]); },
  has() { return false; },
  async speak() {},
  stop() {},
  async clearModel() {},
  sentences(t) { return [t]; },
  async prepare() {},
};
export const DEFAULT_LOCAL_VOICE = 'fa_IR-gyro-medium';
export const LOCAL_TTS_VOICES = [];
`;

const serverStubSource = `
export const speechCache = new Map();
export function hasSpeechCache() { return false; }
export async function synthesize() { throw new Error('سرور در این آزمون لازم نیست'); }
export async function speakServer() { throw new Error('سرور در این آزمون لازم نیست'); }
export async function serverHealth() { return null; }
`;

const communityStubSource = `
export function communityLexicon() { return {}; }
export function cachedCommunityVersion() { return 0; }
`;

const vitsStubSource = `
export async function predict() { throw new Error('مدل در این آزمون لازم نیست'); }
export async function download() { throw new Error('مدل در این آزمون لازم نیست'); }
export async function remove() {}
export async function stored() { return []; }
export default { predict, download, remove, stored };
`;

const entrySource = `
export { modelSpeechText, speechText } from ${JSON.stringify(path.join(root, 'src/lib/narration.ts'))};
export { sentenceForModel } from 'fa-tts';
`;

await writeFile(localStub, localStubSource, 'utf8');
await writeFile(serverStub, serverStubSource, 'utf8');
await writeFile(communityStub, communityStubSource, 'utf8');
await writeFile(vitsStub, vitsStubSource, 'utf8');
await writeFile(entry, entrySource, 'utf8');

await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  logLevel: 'silent',
  alias: { 'fa-tts': path.join(root, 'packages/fa-tts/src/index.ts') },
  plugins: [
    {
      name: 'stubs',
      setup(b) {
        b.onResolve({ filter: /(^|\/)localTts$/ }, () => ({ path: localStub }));
        b.onResolve({ filter: /(^|\/)ttsServer$/ }, () => ({ path: serverStub }));
        b.onResolve({ filter: /(^|\/)communityLexicon$/ }, () => ({ path: communityStub }));
        b.onResolve({ filter: /^@diffusionstudio\/vits-web$/ }, () => ({ path: vitsStub }));
      },
    },
  ],
});

const chain = await import(pathToFileURL(outfile).href);
const { modelSpeechText, speechText, sentenceForModel } = chain;

/** فونم با همان موتورِ مرورگر (`piper_phonemize.wasm` در `node_modules`) */
const buildDir = path.join(root, 'node_modules/@diffusionstudio/piper-wasm/build');
async function phonemize(texts) {
  const module = await import(pathToFileURL(path.join(buildDir, 'piper_phonemize.js')).href);
  const create = module.default;
  if (typeof create !== 'function') throw new Error('createPiperPhonemize در دسترس نیست');
  const lines = [];
  const instance = await create({
    print: (line) => lines.push(line),
    printErr: () => {},
    locateFile: (name) => path.join(buildDir, name),
  });
  instance.callMain([
    '-l',
    'fa',
    '--input',
    JSON.stringify(texts.map((text) => ({ text }))),
    '--espeak_data',
    '/espeak-ng-data',
  ]);
  const out = lines.map((line) => {
    try {
      const parsed = JSON.parse(line);
      return Array.isArray(parsed.phonemes) ? parsed.phonemes.join('') : '';
    } catch {
      return '';
    }
  });
  if (out.length !== texts.length) {
    throw new Error(`تعدادِ پاسخِ wasm (${out.length}) با متن‌ها (${texts.length}) یکی نیست`);
  }
  return out;
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
}

/* ------------------------------------------------------------------ *
 * ۱) آماده‌سازیِ دوباره ممنوع
 * ------------------------------------------------------------------ */
let preparedCalls = 0;
const preparedSpy = (text) => {
  preparedCalls += 1;
  return `«${text.trim()}»`;
};
const raw = sentenceForModel('  کریدور شرق  ', false, preparedSpy);
const ready = sentenceForModel('  کریدور شرق  ', true, preparedSpy);
check('متنِ خام آماده می‌شود', raw === '«کریدور شرق»' && preparedCalls === 1, raw);
check('متنِ آماده دست‌نخورده می‌‌رسد', ready === 'کریدور شرق', ready);
check('متنِ آماده، آماده‌ساز را صدا نمی‌زند', preparedCalls === 1, `فراخوانی‌ها: ${preparedCalls}`);

/* ------------------------------------------------------------------ *
 * ۲) متنِ پنل = متنِ مدل
 * ------------------------------------------------------------------ */
const smooth = { engine: 'local', speechPrep: true, smartPauses: true, sukun: true, tone: 'natural' };
const tourScene = {
  narration: 'کریدور شرق، تهران را به مشهد وصل می‌کند.',
  title: 'کریدور شرق',
};
const panelText = speechText(tourScene.narration, smooth);
const modelText = modelSpeechText(tourScene, smooth);
check('متنِ مدل همان متنِ پنل است', modelText === panelText, `پنل: ${panelText}\n    مدل: ${modelText}`);
/**
 * ۲٫۱٫۴۰: در «روان» کسرهٔ اضافه می‌ماند (کاربر: «فصلِ بعد را فصلْ بعد خواند»)،
 * ولی هیچ حرکتِ دیگری نه.
 */
check(
  'در حالتِ روان، «کریدور» کسرهٔ اضافه می‌گیرد و حرکتِ دیگری ندارد',
  /کریدور\u0650/u.test(modelText) && !/[\u064B\u064C\u064D\u064E\u064F\u0652]/u.test(modelText),
  modelText,
);

const ezafeCase = modelSpeechText({ narration: 'قبل از فصل بعد، برنامه را بنویس' }, smooth);
const [ezafePhon] = await phonemize([ezafeCase]);
check(
  '«فصل بعد» با کسرهٔ اضافه خوانده می‌شود',
  ezafePhon.includes('fˈasle bˈaʔd') && !ezafePhon.includes('fˈasl bˈaʔd'),
  `${ezafeCase} → ${ezafePhon}`,
);

const overrideText = modelSpeechText({ narration: 'متنِ اصلی', speechOverride: 'متنِ دستیِ قفل‌شده' }, smooth);
check('متنِ دستیِ صدا دست‌نخورده می‌ماند', overrideText === 'متنِ دستیِ قفل‌شده', overrideText);

const offText = modelSpeechText({ narration: 'متن', narrationOff: true }, smooth);
check('صحنهٔ بی‌صدا متنی به مدل نمی‌دهد', offText === '', JSON.stringify(offText));

/* ------------------------------------------------------------------ *
 * ۳) فونمِ همان متنی که واقعاً به مدل می‌رسد
 * ------------------------------------------------------------------ */
const cases = [
  { text: 'کریدور شرق، تهران را به مشهد وصل می‌کند.', expect: 'kˌoridˈore ʃˈarq', forbid: 'ʃˈarqe' },
  { text: 'کریدور ریلی', expect: 'kˌoridˈore', forbid: 'kˌoridˈoree' },
  { text: 'دستگاه‌ها مُتْتَصِل هستند', expect: 'mottˈasel', forbid: 'mˌotataʃdˈidsel' },
  { text: 'مُتْتَصِل', expect: 'mottˈasel', forbid: 'mˌotataʃdˈidsel' },
];
const modelTexts = cases.map((item) =>
  modelSpeechText({ narration: item.text }, smooth).trim(),
);
const phonemes = await phonemize(modelTexts);
cases.forEach((item, index) => {
  const phon = phonemes[index];
  check(
    `«${item.text}» → ${item.expect}`,
    phon.includes(item.expect) && !phon.includes(item.forbid),
    `${modelTexts[index]} → ${phon}`,
  );
});

/* ------------------------------------------------------------------ *
 * ۴) شاهدِ همان ایراد: آماده‌سازیِ دوباره «کِریدور» می‌سازد
 * ------------------------------------------------------------------ */
const rePrepared = speechText(modelText, { ...smooth, prosody: 'precise' });
const [rePreparedPhon] = await phonemize([rePrepared]);
check(
  'شاهد: آماده‌سازیِ دوباره «کریدور» را به «کِریدور» تبدیل می‌کرد',
  rePreparedPhon.includes('kˌoridˈore'),
  `${rePrepared} → ${rePreparedPhon}`,
);

/* ------------------------------------------------------------------ *
 * ۵) پیکرهٔ خودِ برنامه: هیچ فونمِ «تشدید» و هیچ بندِ اضافه‌ای نباشد
 * ------------------------------------------------------------------ */
const project = JSON.parse(await readFile(path.join(root, 'public/tour-17.json'), 'utf8'));
const narrations = [];
const walk = (node) => {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach(walk);
  if (typeof node.narration === 'string' && node.narration.trim()) narrations.push(node.narration);
  Object.values(node).forEach(walk);
};
walk(project);

const corpusTexts = narrations.map((narration) => modelSpeechText({ narration }, smooth).trim());
const corpusPhonemes = await phonemize(corpusTexts);
check('پیکرهٔ برنامه جمله دارد', corpusTexts.length > 10, `جمله‌ها: ${corpusTexts.length}`);
check(
  'هیچ جمله‌ای فونمِ «تشدید» ندارد',
  !corpusPhonemes.some((phon) => phon.includes('aʃdid')),
  corpusPhonemes.filter((phon) => phon.includes('aʃdid')).slice(0, 2).join(' | '),
);
/**
 * ۲٫۱٫۴۰: در «روان» تنها حرکتی که می‌ماند کسرهٔ اضافه است — نه فتحه/ضمه/
 * سکونِ خودکار. این را روی خودِ متنِ مدل می‌سنجیم (فونم فقط پیامد را نشان
 * می‌دهد و «هایِ» مشروع هم `jˈee` می‌دهد).
 */
check(
  'متنِ مدل در حالتِ روان فقط کسرهٔ اضافه دارد (نه سکون، نه فتحهٔ خودکار)',
  corpusTexts.every((text) => !/[\u064B\u064C\u064D\u064E\u064F\u0652]/u.test(text)),
  corpusTexts.filter((text) => /[\u064B\u064C\u064D\u064E\u064F\u0652]/u.test(text)).slice(0, 2).join(' | '),
);

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `\n    ← ${r.detail}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} بررسیِ زنجیرهٔ صدا سبز`);
await rm(dir, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
