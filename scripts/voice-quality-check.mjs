/**
 * آزمونِ «تشخیصِ صدای رباتیک» (۲٫۱٫۲۶).
 *
 * خواستهٔ کاربر: «همچنان با صدای رباتیک است». رباتیک‌بودن از مسیرِ صدا می‌آید،
 * نه از اعراب؛ این آزمون مطمئن می‌شود برنامه همان مسیر را درست تشخیص می‌دهد و
 * برای هر حالت، کارِ درست را پیشنهاد می‌کند.
 *
 * اجرا: npm run tts:quality
 */
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'voice-quality-'));
const outfile = path.join(dir, 'voiceDiagnosis.mjs');

let voice;
try {
  await build({
    entryPoints: [path.join(root, 'src/lib/voiceDiagnosis.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile,
    logLevel: 'error',
  });
  voice = await import(pathToFileURL(outfile).href);
} finally {
  await rm(dir, { recursive: true, force: true });
}

let failed = 0;
const report = (ok, line) => {
  if (!ok) failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${line}`);
};

const base = {
  engine: 'local',
  localSupported: true,
  localPrepared: true,
  localBusy: false,
  localError: null,
  lastSpokenWith: 'model',
  voiceLabel: 'گرو (پیش‌فرض)',
};

const cases = [
  {
    name: 'موتورِ مرورگر = رباتیک',
    input: { ...base, engine: 'browser' },
    level: 'robotic',
    fix: 'use-local',
  },
  {
    name: 'مدل آماده نیست = رباتیک (پخش با گفتار مرورگر)',
    input: { ...base, localPrepared: false },
    level: 'robotic',
    fix: 'prepare-model',
  },
  {
    name: 'مدل آماده ولی پخشِ قبلی با مرورگر = رباتیک',
    input: { ...base, lastSpokenWith: 'browser' },
    level: 'robotic',
    fix: 'retry-play',
  },
  {
    name: 'مدل در حال دانلود = منتظر بمان',
    input: { ...base, localPrepared: false, localBusy: true },
    level: 'medium',
    fix: null,
  },
  {
    name: 'مدل آماده + متنِ روان = طبیعی',
    input: { ...base, prosody: 'smooth' },
    level: 'natural',
    fix: 'use-server',
  },
  {
    name: 'مدل آماده ولی متنِ اعراب‌دار = کمی رباتیک',
    input: { ...base, prosody: 'precise' },
    level: 'medium',
    fix: 'smooth-voice',
  },
  {
    name: 'مدل آماده بدونِ انتخابِ صریح = کارِ بعدی «خوانشِ روان»',
    input: base,
    level: 'medium',
    fix: 'smooth-voice',
  },
  {
    name: 'فایل‌ها هستند ولی خواندن کار نمی‌کند = پاک‌کردن و آماده‌سازی از نو',
    input: { ...base, readFailed: true },
    level: 'robotic',
    fix: 'reset-model',
  },
  {
    name: 'مرورگر بدونِ پشتیبانی = سرور',
    input: { ...base, localSupported: false },
    level: 'robotic',
    fix: 'use-server',
  },
  {
    name: 'سرورِ eSpeak = رباتیک',
    input: { ...base, engine: 'server', serverUrl: 'http://localhost:8765', serverKind: 'espeak' },
    level: 'robotic',
    fix: 'use-local',
  },
  {
    name: 'سرورِ عصبی = طبیعی‌ترین',
    input: { ...base, engine: 'server', serverUrl: 'http://localhost:8765', serverKind: 'edge' },
    level: 'natural',
    fix: null,
  },
];

for (const item of cases) {
  const result = voice.diagnoseVoice(item.input);
  const fixOk = item.fix === null ? result.fixes.length === 0 : result.fixes.some((f) => f.id === item.fix);
  const ok = result.level === item.level && fixOk && result.title.trim().length > 0 && result.detail.trim().length > 0;
  report(ok, ok ? `${item.name} → ${result.level}` : `${item.name} → ${result.level} / ${JSON.stringify(result.fixes)}`);
}

/** رباتیک باید همیشه دست‌کم یک راهِ بیرون نشان دهد */
const robotic = cases.filter((item) => item.level === 'robotic');
const stuck = robotic.filter((item) => voice.diagnoseVoice(item.input).fixes.length === 0);
report(stuck.length === 0, stuck.length === 0 ? 'هر حالتِ رباتیک دست‌کم یک راهِ حل دارد' : `${stuck.length} حالتِ رباتیک بی‌راه‌حل است`);

const total = cases.length + 1;
console.log('');
console.log(failed ? `نتیجه: ${failed} بررسی ناموفق.` : `نتیجه: تشخیصِ صدا در هر ${total} حالت درست است.`);
process.exit(failed ? 1 : 0);
