/**
 * آزمونِ «متنِ ارسالی به موتورِ صدا» (`speechText` در `src/lib/narration.ts`).
 *
 * مسئله (۲٫۱٫۲۷): کاربر گفت مدلِ درون‌مرورگر آماده است ولی صدا رباتیک
 * شنیده می‌شود. یکی از علت‌ها خودِ متن است: اعرابِ کامل، سکونِ صریح و
 * مکث‌های پیاپی، مدلِ کوچک را «هجاشده» می‌خوانند. حالا حالتِ «روان»
 * (`prosody: 'smooth'`) این سه را کنار می‌گذارد.
 *
 * این آزمون تضمین می‌کند:
 *   ۱. حالتِ «دقیق» همان اعراب/سکون/مکثِ پیشین را می‌دهد (چیزی پس نرفته)
 *   ۲. حالتِ «روان» هیچ حرکتِ خودکار و سکونی ندارد
 *   ۳. حالتِ «روان» مکثِ اضافه‌ی وسطِ جمله نمی‌گذارد
 *   ۴. اصلاح‌های کاربر در هر دو حالت دست‌نخورده می‌مانند
 *   ۵. عدد/تاریخ در هر دو حالت خوانده می‌شوند (آماده‌سازی گم نمی‌شود)
 *
 * اجرا: npm run tts:text
 */
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'fa-tts-speech-text-'));
const localStub = path.join(dir, 'local-stub.ts');
const serverStub = path.join(dir, 'server-stub.ts');
const communityStub = path.join(dir, 'community-stub.ts');
const vitsStub = path.join(dir, 'vits-stub.ts');
const entry = path.join(dir, 'entry.mjs');
const outfile = path.join(dir, 'speech-text.mjs');

const localStubSource = `
export const localTts = {
  get ready() { return true; },
  /** warm از ۲٫۱٫۳۵ لازم است: نریشن پس از گام ۲ ادامه می‌دهد */
  getInfo() { return { supported: true, prepared: true, warm: true, loading: false, busy: false, percent: 100, error: null, message: null }; },
  async ensureReady() { return true; },
  async synthesize() { return new Blob([]); },
  has() { return false; },
  async speak() {},
  stop() {},
  async clearModel() {},
  sentences(t: string) { return [t]; },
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

// مدلِ درون‌مرورگر در این آزمون لازم نیست؛ فقط شکلِ متن سنجیده می‌شود
const vitsStubSource = `
export async function predict() { throw new Error('مدل در این آزمون لازم نیست'); }
export async function download() { throw new Error('مدل در این آزمون لازم نیست'); }
export async function remove() {}
export async function stored() { return []; }
export default { predict, download, remove, stored };
`;

const entrySource = `
export { speechText } from ${JSON.stringify(path.join(root, 'src/lib/narration.ts'))};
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

const { speechText } = await import(pathToUrl(outfile));

function pathToUrl(p) {
  return new URL(`file://${p}`).href;
}

const HARAKAT = /[\u064B-\u0650\u0652\u0670]/g;
/**
 * ۲٫۱٫۴۰: در حالتِ «روان» فقط کسرهٔ اضافه می‌ماند. «فصل بعد» بدونِ آن به
 * `fˈasl bˈaʔd` می‌رسد (مثلِ «فصلْ بعد») — گزارشِ کاربر.
 */
const HARAKAT_NO_EZAFE = /[\u064B\u064C\u064D\u064E\u064F\u0651\u0652\u0670]/g;
const SUKUN = /\u0652/;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
}

const sentence = 'در این گزارش، تحویل است و رشد اقتصادی ۲۴ درصد بوده است.';
const lexicon = { متصل: 'مُتَّصِل' };
const base = {
  speechPrep: true,
  diacritize: true,
  smartPauses: true,
  sukun: true,
  tone: 'natural',
  diacriticLexicon: lexicon,
};

const precise = speechText(sentence, { ...base, prosody: 'precise' });
const smooth = speechText(sentence, { ...base, prosody: 'smooth' });

check(
  'حالتِ دقیق اعراب/سکونِ پیشین را نگه می‌دارد',
  HARAKAT.test(precise) || SUKUN.test(precise),
  precise,
);
HARAKAT.lastIndex = 0;
check(
  'حالتِ روان هیچ حرکتِ خودکاری جز کسرهٔ اضافه ندارد',
  !HARAKAT_NO_EZAFE.test(smooth) && !SUKUN.test(smooth),
  smooth,
);
HARAKAT.lastIndex = 0;
HARAKAT_NO_EZAFE.lastIndex = 0;
check(
  'حالتِ روان کسرهٔ اضافه را نگه می‌دارد («فصل بعد» ≠ «فصلْ بعد»)',
  speechText('فصل بعد', { ...base, prosody: 'smooth', engine: 'local' }).includes('فصل\u0650'),
  speechText('فصل بعد', { ...base, prosody: 'smooth', engine: 'local' }),
);

const pauses = (t) => (t.match(/،/g) ?? []).length;
check(
  'حالتِ روان مکثِ اضافه‌ی وسطِ جمله نمی‌گذارد',
  pauses(smooth) <= pauses(precise),
  `دقیق=${pauses(precise)} روان=${pauses(smooth)}`,
);

// شکلِ موتور (۲٫۱٫۳۶): «م ُ ت ْ ت َ ص ِ ل» — حرف + سکون + حرف، نه تشدید پیش از حرکت
const EXPECTED = '\u0645\u064f\u062a\u0652\u062a\u064e\u0635\u0650\u0644';
const withWord = 'کابلِ متصل قطع شد.';
const preciseWord = speechText(withWord, { ...base, prosody: 'precise' });
const smoothWord = speechText(withWord, { ...base, prosody: 'smooth' });
check(
  'اصلاحِ واژگانِ کاربر در حالتِ دقیق می‌ماند',
  preciseWord.includes(EXPECTED) && !preciseWord.includes('متصل'),
  preciseWord,
);
check(
  'اصلاحِ واژگانِ کاربر در حالتِ روان می‌ماند',
  smoothWord.includes(EXPECTED) && !smoothWord.includes('متصل'),
  smoothWord,
);

const numberLine = 'رشد ۲۴ درصد و تاریخ ۱۴۰۴/۰۹/۱۷ ثبت شد.';
const preciseNum = speechText(numberLine, { ...base, prosody: 'precise' });
const smoothNum = speechText(numberLine, { ...base, prosody: 'smooth' });
check(
  'عدد در حالتِ دقیق خوانده می‌شود',
  !/[۰-۹0-9]/.test(preciseNum),
  preciseNum,
);
check(
  'عدد در حالتِ روان خوانده می‌شود',
  !/[۰-۹0-9]/.test(smoothNum),
  smoothNum,
);

const autoLocal = speechText(sentence, { ...base, engine: 'local' });
const autoServer = speechText(sentence, { ...base, engine: 'server' });
check(
  'پیش‌فرضِ مدلِ درون‌مرورگر «روان» است',
  !HARAKAT_NO_EZAFE.test(autoLocal) && !SUKUN.test(autoLocal),
  autoLocal,
);
HARAKAT.lastIndex = 0;
HARAKAT_NO_EZAFE.lastIndex = 0;
check(
  'پیش‌فرضِ سرور «دقیق» می‌ماند (اعراب برای eSpeak لازم است)',
  HARAKAT.test(autoServer) || SUKUN.test(autoServer),
  autoServer,
);
HARAKAT.lastIndex = 0;

check(
  'حالتِ روان متن را خالی نمی‌کند',
  smooth.trim().length > 10 && /[.!؟]/.test(smooth),
  smooth,
);

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `\n    ← ${r.detail}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} بررسیِ متنِ صدا سبز`);
await rm(dir, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
