/**
 * آزمونِ «پخش با صدای رباتیک شروع نشود» (`src/lib/narration.ts`).
 *
 * باگِ گزارش‌شده: نریشن با صدای رباتیکِ مرورگر خوانده می‌شد و آماده‌سازیِ مدل
 * پیش از پخش انجام نمی‌شد. علتش این بود که `prepare()` وقتی مدل آماده نبود
 * کار را رها می‌کرد («مدل آماده نیست») و مسیرِ پخش هم به گفتارِ مرورگر
 * می‌افتاد. حالا پیش‌ساخت منتظرِ `localTts.ensureReady()` می‌ماند.
 *
 * این آزمون با جانشین‌های ساختگی (`localTts` و سرور) همان مسیر را می‌سنجد:
 *   - پیش‌ساخت با مدلِ «آماده‌نشده» شروع می‌شود ولی رها نمی‌کند
 *   - `ensureReady` صدا زده می‌شود و بعد جمله‌ها ساخته می‌شوند
 *   - پیامِ پایانی «مدل آماده نیست» نیست
 *
 * اجرا: npm run tts:narration
 */
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'fa-tts-narration-'));
const localStub = path.join(dir, 'local-stub.ts');
const serverStub = path.join(dir, 'server-stub.ts');
const ttsStub = path.join(dir, 'tts-stub.ts');
const entry = path.join(dir, 'entry.mjs');
const outfile = path.join(dir, 'narration.mjs');

const localStubSource = `
const calls: string[] = [];
(globalThis as any).__LOCAL_CALLS = calls;
let prepared = false;

export const localTts = {
  get ready() {
    return prepared;
  },
  getInfo() {
    /** warm از ۲٫۱٫۳۵ لازم است: نریشن فقط پس از گام ۲ ادامه می‌دهد */
    const fail = (globalThis as any).__WARM_FAIL === true;
    return {
      supported: true,
      prepared,
      warm: prepared && !fail,
      loading: false,
      busy: false,
      percent: 0,
      error: null,
      message: fail ? 'بارگذاری در مرحلهٔ هستهٔ ONNX بیش از ۹۰ ثانیه بی‌پاسخ ماند؛ F5.' : null,
    };
  },
  async ensureReady() {
    calls.push('ensureReady');
    await new Promise((r) => setTimeout(r, 40));
    prepared = true;
    return true;
  },
  async synthesize(text: string) {
    calls.push('synthesize:' + text);
    prepared = true;
    return new Blob([new Uint8Array(8)], { type: 'audio/wav' });
  },
  has() {
    return false;
  },
  async speak() {},
  stop() {},
  async clearModel() {},
  sentences(text: string) {
    return [text];
  },
};
`;

const serverStubSource = `
export async function synthesize(): Promise<Blob> {
  throw new Error('سرور در آزمون نیست');
}
export function hasSpeechCache() {
  return false;
}
`;

const ttsStubSource = `
export const COMMUNITY_PRONUNCIATION: Record<string, string> = {
  'پرترددترین': 'پُر تَرَد دُد تَرینْ',
};
export const LEGACY_PRONUNCIATION_FORMS: string[] = ['پُر تَر دُد تَرینْ'];
export const COMMUNITY_PRONUNCIATION_VERSION = '2026-12-08.2';
export function bareLetters(text: string) {
  return text.replace(/[\u0640\u064B-\u065F\u0670\u200c\u200d\u2060]/gu, '').replace(/\s+/gu, '');
}
export function isLegacyReshaping(word: string, form: string) {
  const letters = bareLetters(form);
  if (!letters) return true;
  if (letters === bareLetters(word)) return true;
  return LEGACY_PRONUNCIATION_FORMS.some((legacy: string) => bareLetters(legacy) === letters);
}
export function hasDiacritics(text: string) {
  return /[\u064B-\u0652]/.test(text);
}
export function stripDiacritics(text: string) {
  return text.replace(/[\u064B-\u0652]/gu, '');
}
export function applyLexiconWords(text: string) {
  return text;
}
export function diacritize(text: string) {
  return text;
}
export function getReadingMode() {
  return 'normal';
}
export function prepareForSpeech(text: string) {
  return text;
}
`;

const entrySource = `
const memory = new Map();
const win = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  speechSynthesis: { getVoices: () => [], cancel() {}, speak() {}, pause() {}, resume() {} },
  localStorage: {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, String(v)),
    removeItem: (k) => void memory.delete(k),
  },
};
globalThis.window = win;
try {
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
} catch {
  /* فقط‌خواندنی */
}

const { narrator, ezafeModeFor } = await import('./narration');

const settings = {
  enabled: true,
  engine: 'local',
  voiceURI: '',
  rate: 1,
  pitch: 1,
  volume: 1,
  serverUrl: '',
  readMode: 'normal',
};

let failed = 0;
const check = (ok, label) => {
  if (!ok) failed += 1;
  console.log((ok ? '✓ ' : '✗ ') + label);
};

const result = await narrator.prepare(
  ['سلام دنیا. این یک آزمون است.', 'جمله‌ی دوم برای سنجش.'],
  settings,
  { engine: 'local' },
);
const message = narrator.getInfo().prepareMessage ?? '';
const calls = globalThis.__LOCAL_CALLS ?? [];

check(ezafeModeFor({ engine: 'local' }) === 'smart', 'پیش‌فرضِ کسره برای مدل درون‌مرورگر «هوشمند» است');
check(ezafeModeFor({ engine: 'server' }) === 'smart', 'سرور هم «هوشمند» است');
check(ezafeModeFor({ engine: 'browser' }) === 'lexicon', 'گفتارِ مرورگر «فقط واژگان» می‌ماند');
check(ezafeModeFor({ engine: 'local', ezafeMode: 'off' }) === 'off', 'انتخابِ صریحِ کاربر («حذف همه») می‌ماند');
check(calls.includes('ensureReady'), 'پیش از ساخت صدا، ensureReady صدا زده شد');
check(result.done > 0, 'پیش‌ساخت جمله‌ها را ساخت (' + result.done + '/' + result.total + ')');
check(!message.includes('آماده نیست'), 'پیام «مدل آماده نیست» برنگشت');
check(message.includes('آماده است'), 'پیامِ پایان «همه‌ی نریشن آماده است» است');
check(
  calls.some((entry) => String(entry).startsWith('synthesize:')),
  'صدا با مدل ساخته شد (نه با گفتارِ مرورگر)',
);

/**
 * گام ۲ اگر شکست بخورد، نریشن نباید جمله‌به‌جمله همان خطا را تکرار کند
 * (۲٫۱٫۳۵): یک پیامِ علت‌دار و توقف.
 */
globalThis.__WARM_FAIL = true;
const stopped = await narrator.prepare(['جمله‌ی تازه برای آزمون.'], settings, { engine: 'local' });
const stoppedMessage = narrator.getInfo().prepareMessage ?? '';
check(stopped.total === 0, 'پس از شکستِ گام ۲ جمله‌ای ساخته نمی‌شود');
check(stoppedMessage.includes('بی‌پاسخ'), 'پیامِ شکستِ گام ۲ در نریشن دیده می‌شود');

console.log(failed ? failed + ' بررسی شکست خورد.' : 'همه‌ی بررسی‌ها درست است.');
process.exit(failed ? 1 : 0);
`;

let failed = 0;
try {
  await writeFile(localStub, localStubSource, 'utf8');
  await writeFile(serverStub, serverStubSource, 'utf8');
  await writeFile(ttsStub, ttsStubSource, 'utf8');
  await writeFile(entry, entrySource, 'utf8');

  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'error',
    plugins: [
      {
        name: 'stubs',
        setup(builder) {
          /** ماژول‌های نسبیِ narration.ts را به جانشین‌ها می‌بندیم */
          builder.onResolve({ filter: /^(\.\/(localTts|ttsServer)|fa-tts)$/ }, (args) => {
            const map = {
              './localTts': localStub,
              './ttsServer': serverStub,
              'fa-tts': ttsStub,
            };
            const target = map[args.path];
            return target ? { path: target } : null;
          });
          builder.onResolve({ filter: /^\.\/narration$/ }, () => ({
            path: path.join(root, 'src/lib/narration.ts'),
          }));
        },
      },
    ],
  });

  const code = await new Promise((resolve) => {
    const child = spawn(process.execPath, [outfile], { stdio: 'inherit' });
    child.on('exit', (value) => resolve(value ?? 1));
  });
  if (code !== 0) failed += 1;
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log('');
console.log(failed ? 'نتیجه: مسیرِ آماده‌سازیِ نریشن سالم نیست.' : 'نتیجه: نریشن پیش از پخش منتظرِ مدل می‌ماند.');
process.exit(failed ? 1 : 0);
