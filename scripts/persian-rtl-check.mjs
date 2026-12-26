/**
 * آزمون Persian copy و RTL برای narration/subtitle؛ بدون مرورگر و dependency تازه.
 *
 * این آزمون protected spans را در مسیرهای واقعی پروژه می‌سنجد:
 * - متن دستی narration از modelSpeechText بدون preprocessing عبور کند؛
 * - splitSentences توکن‌های لاتین، URL، ZWNJ و RLM را جابه‌جا نکند؛
 * - parseSubtitle متن SRT/VTT را حفظ کند؛
 * - stripDiacritics فقط اعراب را حذف کند؛
 * - captionDisplayText/stripEmoji/captionWordColors متن و تراز واژه‌ها را حفظ کنند.
 *
 * اجرا: npm run persian:check
 */
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'present-persian-rtl-'));
const localStub = path.join(dir, 'local-stub.ts');
const serverStub = path.join(dir, 'server-stub.ts');
const communityStub = path.join(dir, 'community-stub.ts');
const vitsStub = path.join(dir, 'vits-stub.ts');
const entry = path.join(dir, 'entry.mjs');
const outfile = path.join(dir, 'persian-rtl.mjs');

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

// transcribe.ts also imports these two server helpers at module scope.
const serverStubSource = `
export const speechCache = new Map();
export const DEFAULT_TTS_SERVER = 'http://127.0.0.1:8765';
export function normalizeServerUrl(url) { return String(url || DEFAULT_TTS_SERVER).replace(/\\/+$/, ''); }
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
export { modelSpeechText } from ${JSON.stringify(path.join(root, 'src/lib/narration.ts'))};
export { splitSentences } from ${JSON.stringify(path.join(root, 'src/lib/timeline.ts'))};
export { parseSubtitle } from ${JSON.stringify(path.join(root, 'src/lib/transcribe.ts'))};
export { captionDisplayText, captionWordColors, DEFAULT_CAPTION_STYLE, stripEmoji } from ${JSON.stringify(path.join(root, 'src/lib/caption.ts'))};
export { stripDiacritics } from 'fa-tts';
`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
}

try {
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

  const model = await import(pathToFileURL(outfile).href);
  const { modelSpeechText, splitSentences, parseSubtitle, captionDisplayText, captionWordColors, DEFAULT_CAPTION_STYLE, stripEmoji, stripDiacritics } = model;
  const settings = {
    enabled: true,
    engine: 'local',
    voiceURI: '',
    rate: 1,
    pitch: 1,
    volume: 1,
    serverUrl: '',
    readMode: 'normal',
    speechPrep: true,
    diacritize: true,
    smartPauses: true,
    sukun: true,
    tone: 'natural',
    diacriticLexicon: {},
  };

  // A manual narration override is the protected-text boundary: no automatic
  // preprocessing may rewrite markup, URLs, Latin tokens, numbers or bidi marks.
  const override = 'متن می‌رود\u200f با API v2.0 و https://example.com/a?x=1&y=2؛ dir="rtl" lang="fa" ۱۴۰۴/۰۹/۱۷.';
  const narration = modelSpeechText({ narration: 'متن اصلی', speechOverride: override }, settings);
  check('نریشن دستی protected spans را byte-for-byte حفظ می‌کند', narration === override, JSON.stringify({ narration, override }));

  const sentenceInput = 'API v2.0 و https://example.com/a را بخوانید. متن می‌رود\u200f dir="rtl" و ۱۴۰۴/۰۹/۱۷ ثبت شد؟';
  const sentences = splitSentences(sentenceInput);
  check(
    'تقسیم narration توکن‌ها و جهت‌متن را حفظ می‌کند',
    sentences.length === 2 &&
      sentences[0].includes('API v2.0') &&
      sentences[0].includes('https://example.com/a') &&
      sentences[1].includes('می‌رود\u200f') &&
      sentences[1].includes('dir="rtl"') &&
      sentences[1].includes('۱۴۰۴/۰۹/۱۷'),
    JSON.stringify(sentences),
  );

  const subtitleText = 'متن می‌رود\u200f dir="rtl" lang="fa" با API v2.0 و https://example.com/a?x=1&y=2 و ۱۴۰۴/۰۹/۱۷.';
  const srt = `1\n00:00:01,000 --> 00:00:03,000\n${subtitleText}\n\n2\n00:00:03,000 --> 00:00:05,000\nجمله‌ی دوم می‌رود.\n`;
  const cues = parseSubtitle(srt);
  check(
    'تجزیه SRT متن فارسی/RTL و protected tokens را حفظ می‌کند',
    cues.length === 2 && cues[0].text === subtitleText && cues[1].text === 'جمله‌ی دوم می‌رود.',
    JSON.stringify(cues),
  );

  const vttCues = parseSubtitle(`WEBVTT\n\n00:00.000 --> 00:02.000\n${subtitleText}\n`);
  check(
    'تجزیه VTT هم همان متن محافظت‌شده را حفظ می‌کند',
    vttCues.length === 1 && vttCues[0].text === subtitleText,
    JSON.stringify(vttCues),
  );

  const displayInput = 'مَتن می‌رود\u200f با API v2.0 و ۱۴۰۴/۰۹/۱۷.';
  const display = stripDiacritics(displayInput);
  check(
    'حذف اعراب برای نمایش زیرنویس فقط حرکات را حذف می‌کند',
    display === 'متن می‌رود\u200f با API v2.0 و ۱۴۰۴/۰۹/۱۷.',
    JSON.stringify({ display, displayInput }),
  );

  const caption = 'متن می‌رود\u200f با API v2.0 و ۲۴٪.';
  const captionStyle = {
    ...DEFAULT_CAPTION_STYLE,
    colorize: true,
    keywords: [
      { word: 'می‌رود', color: '#38e8c8' },
      { word: 'API', color: '#4aa8ff' },
    ],
  };
  const words = [...caption.matchAll(/\S+/g)].map((match) => match[0]);
  const colors = captionWordColors(caption, captionStyle);
  const persianIndex = words.indexOf('می‌رود\u200f');
  const latinIndex = words.indexOf('API');
  check(
    'caption بدون autoEmoji متن را جابه‌جا نمی‌کند',
    captionDisplayText(caption, { ...captionStyle, autoEmoji: false }) === caption &&
      stripEmoji(`📈 ${caption}`) === caption,
    JSON.stringify({ caption, stripped: stripEmoji(`📈 ${caption}`) }),
  );
  check(
    'رنگ caption با ZWNJ و توکن لاتین هم‌تراز واژه‌ها می‌ماند',
    colors.length === words.length &&
      persianIndex >= 0 && latinIndex >= 0 &&
      colors[persianIndex] === '#38e8c8' && colors[latinIndex] === '#4aa8ff',
    JSON.stringify({ words, colors, persianIndex, latinIndex }),
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}

const failed = results.filter((result) => !result.ok);
for (const result of results) {
  console.log(`${result.ok ? '✓' : '✗'} ${result.name}${result.ok ? '' : `\n    ← ${result.detail}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} بررسی Persian/RTL سبز`);
process.exit(failed.length ? 1 : 0);
