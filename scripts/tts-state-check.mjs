/**
 * آزمونِ ماشینِ وضعیتِ مدلِ گفتار (`src/lib/localTts.ts`).
 *
 * باگِ گزارش‌شده: «پیامِ آماده‌سازی مدل گفتار روی ۱۰۰ درصد می‌ماند». علت این بود
 * که کتابخانه هنگامِ استنتاج هم پیشرفتِ «دانلود» گزارش می‌دهد و همان رویدادها
 * `busy` را دوباره true می‌کردند و هیچ‌کس false نمی‌کرد. این آزمون با یک
 * جانشینِ ساختگی (`fa-tts` تقلبی) همان دو حالت را می‌سنجد:
 *   - دانلودِ موفق → در پایان busy=false، prepared=true، percent=100
 *   - استنتاجِ موفق → چیپِ آماده‌سازی باز نمی‌شود
 *   - دانلودِ ناموفق → busy=false و پیامِ خطا (برای «تلاش دوباره»)
 *
 * اجرا: npm run tts:state
 */
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'fa-tts-state-'));
const stubPath = path.join(dir, 'fa-tts-stub.ts');
const outfile = path.join(dir, 'state.mjs');

const stub = `
export const MODEL_BASE = 'https://example.test/models';
export const MODEL_SIZE_HINT: Record<string, number> = {
  'fa_IR-gyro-medium': 63_000_000,
  'fa_IR-amir-medium': 63_000_000,
};
type Progress = { url: string; loaded: number; total: number; percent: number; file?: string };
type Opts = { voiceId?: string; onProgress?: (p: Progress) => void; onWarning?: (m: string) => void };

export function createFaTts(options: Opts = {}) {
  const mode = (globalThis as any).__STUB_MODE ?? 'download';
  return {
    async prepare() {
      (globalThis as any).__STUB_PREPARES = ((globalThis as any).__STUB_PREPARES ?? 0) + 1;
      if (mode === 'download' || mode === 'voice') {
        options.onProgress?.({ url: 'u', loaded: 31_000_000, total: 63_000_000, percent: 49 });
        await new Promise((r) => setTimeout(r, 20));
        options.onProgress?.({ url: 'u', loaded: 63_000_000, total: 63_000_000, percent: 100 });
        await new Promise((r) => setTimeout(r, 20));
        return true;
      }
      return false;
    },
    async synthesize() {
      /* کتابخانه در استنتاج هم پیشرفت گزارش می‌کرد */
      options.onProgress?.({ url: 'u', loaded: 63_000_000, total: 63_000_000, percent: 100 });
      return new ArrayBuffer(8);
    },
    has: () => false,
    async speak() {},
    stop() {},
    async clearModel() {},
  };
}

/** «مدل ذخیره است؟» عمداً دیر پاسخ می‌دهد تا مسابقهٔ نتیجهٔ کهنه آزموده شود */
export function storedVoices(): Promise<string[]> {
  return new Promise((resolve) => setTimeout(() => resolve([]), 120));
}

export function supportsInBrowserModel() {
  return true;
}

export function splitSentences(text: string) {
  return [text];
}
`;

const entry = `
/* محیطِ مرورگرِ کوچک */
const memory = new Map<string, string>();
const win: any = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, String(v)),
    removeItem: (k: string) => void memory.delete(k),
  },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
  clearTimeout: (id: any) => clearTimeout(id),
};
(globalThis as any).window = win;
try {
  Object.defineProperty(globalThis, 'navigator', {
    value: { storage: undefined },
    configurable: true,
    writable: true,
  });
} catch {
  /* در بعضی نسخه‌های node فقظ‌خواندنی است؛ بی‌اهمیت است */
}
(globalThis as any).__STUB_MODE = process.env.MODE ?? 'download';
/** پیش‌مقدارِ حافظه: صدای قدیمیِ «امیر» باید به «گرو» منتقل شود */
if (process.env.SEED_VOICE) memory.set(process.env.SEED_VOICE, process.env.SEED_VOICE_VALUE ?? '');

const { localTts } = await import('./src/lib/localTts');

const states: any[] = [];
localTts.subscribe((s: any) => states.push({ ...s }));
let failed = 0;
const check = (ok: boolean, label: string) => {
  if (!ok) failed += 1;
  console.log(\`\${ok ? '✓' : '✗'} \${label}\`);
};

/**
 * دو caller هم‌زمان (چیپ و دکمهٔ پخش) باید یک نتیجه بگیرند و دانلود فقط
 * یک‌بار شروع شود؛ همین‌جا مسابقهٔ قبلی هم آزموده می‌شود.
 */
const [ready, readyAgain] = await Promise.all([localTts.ensureReady(), localTts.ensureReady()]);
const prepares = (globalThis as any).__STUB_PREPARES ?? 0;
const after = states.at(-1);
check(ready === readyAgain, 'دو caller هم‌زمان یک نتیجه می‌گیرند');
check(prepares <= 1, \`دانلود فقط یک‌بار شروع شد (\${prepares})\`);

if (process.env.MODE === 'download') {
  check(ready === true, 'ensureReady → true');
  check(after.busy === false, 'busy=false در پایانِ آماده‌سازی');
  check(after.prepared === true, 'prepared=true');
  check(after.percent === 100, 'percent=100');
  await new Promise((r) => setTimeout(r, 600));
  check(states.at(-1).busy === false, 'وضعیت روی ۱۰۰٪ گیر نمی‌کند');
  await localTts.synthesize('سلام');
  check(states.at(-1).busy === false, 'استنتاج چیپِ آماده‌سازی را باز نمی‌کند');
} else if (process.env.MODE === 'voice') {
  check(localTts.getInfo().voiceId === 'fa_IR-gyro-medium', 'صدای ذخیره‌شده از «امیر» به «گرو» منتقل شد');
  check(ready === true, 'آماده‌سازی با صدای گرو انجام شد');
} else {
  check(ready === false, 'ensureReady → false وقتی دانلود ناموفق است');
  check(after.busy === false, 'busy=false بعد از خطا');
  check(Boolean(after.error), 'پیامِ خطا برای «تلاش دوباره» هست');
}

console.log(failed ? \`\${failed} بررسی شکست خورد.\` : 'همه‌ی بررسی‌ها درست است.');
process.exit(failed ? 1 : 0);
`;

let failed = 0;
try {
  await writeFile(stubPath, stub, 'utf8');
  await build({
    stdin: { contents: entry, resolveDir: root, loader: 'ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    alias: { 'fa-tts': stubPath },
    logLevel: 'error',
  });

  const scenarios = [
    { mode: 'download', env: {} },
    { mode: 'fail', env: {} },
    {
      mode: 'voice',
      env: { SEED_VOICE: 'present-studio.local-tts', SEED_VOICE_VALUE: 'fa_IR-amir-medium' },
    },
  ];

  for (const scenario of scenarios) {
    console.log(`— حالت «${scenario.mode}»`);
    const code = await new Promise((resolve) => {
      const child = spawn(process.execPath, [outfile], {
        env: { ...process.env, ...scenario.env, MODE: scenario.mode },
        stdio: 'inherit',
      });
      child.on('exit', (value) => resolve(value ?? 1));
    });
    if (code !== 0) failed += 1;
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log('');
console.log(failed ? `نتیجه: ${failed} حالت شکست خورد.` : 'نتیجه: ماشینِ وضعیتِ مدل سالم است.');
process.exit(failed ? 1 : 0);
