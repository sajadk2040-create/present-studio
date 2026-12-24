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
      (globalThis as any).__STUB_BUSY = true;
      if (mode === 'readfail') {
        /** دانلود درست است؛ استنتاج همیشه خطا می‌دهد */
        (globalThis as any).__STUB_BUSY = false;
        return true;
      }
      if (mode === 'partial') {
        /** بایت‌ها آمدند ولی ذخیره‌سازی خطا داد: کتابخانه false می‌گوید */
        options.onWarning?.('فایل مدل در حافظهٔ مرورگر ذخیره نشد (QuotaExceededError)');
        (globalThis as any).__STUB_AFTER_PREPARE = true;
        return false;
      }
      if (mode === 'quota') {
        options.onWarning?.('فایل مدل در حافظهٔ مرورگر ذخیره نشد (QuotaExceededError)');
        return false;
      }
      if (mode === 'download' || mode === 'voice') {
        options.onProgress?.({ url: 'u', loaded: 31_000_000, total: 63_000_000, percent: 49 });
        await new Promise((r) => setTimeout(r, 20));
        options.onProgress?.({ url: 'u', loaded: 63_000_000, total: 63_000_000, percent: 100 });
        await new Promise((r) => setTimeout(r, 20));
        (globalThis as any).__STUB_BUSY = false;
        return true;
      }
      (globalThis as any).__STUB_BUSY = false;
      return false;
    },
    async synthesize() {
      /** اگر هنوز دانلود تمام نشده، یعنی دو کار هم‌زمان شده — همان «تداخل» */
      if ((globalThis as any).__STUB_BUSY) (globalThis as any).__STUB_OVERLAP = true;
      /** دو استنتاجِ هم‌زمان هم نباید رخ دهد (یک جلسه/یک موتور) */
      if ((globalThis as any).__STUB_SYNTH_BUSY) (globalThis as any).__STUB_SYNTH_OVERLAP = true;
      if (mode === 'readfail') {
        throw new Error('RuntimeError: failed to create session');
      }
      /** «گام ۲ · ۹۰٪ — در این‌جا ماند» (۲٫۱٫۳۵): موتور بی‌پاسخ می‌ماند */
      if (mode === 'hang') {
        return new Promise<ArrayBuffer>(() => {});
      }
      (globalThis as any).__STUB_SYNTH_BUSY = true;
      await new Promise((r) => setTimeout(r, 15));
      (globalThis as any).__STUB_SYNTH_BUSY = false;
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
  const mode = (globalThis as any).__STUB_MODE ?? 'download';
  const after = (globalThis as any).__STUB_AFTER_PREPARE === true;
  return new Promise((resolve) =>
    setTimeout(
      () =>
        resolve(
          (mode === 'partial' && after) || mode === 'hang' || mode === 'assetfail'
            ? ['fa_IR-gyro-medium']
            : [],
        ),
      120,
    ),
  );
}

export async function voiceInArchive() {
  const after = (globalThis as any).__STUB_AFTER_PREPARE === true;
  return ((globalThis as any).__STUB_MODE ?? 'download') === 'partial' && after;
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
  setInterval: (fn: () => void, ms?: number) => setInterval(fn, ms),
  clearInterval: (id: any) => clearInterval(id),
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
/**
 * محیطِ مرورگرِ کوچکِ تازه برای «فایلِ موتور نیامد» (۲٫۱٫۳۵): چهار فایلِ
 * موتور از دامنهٔ برنامه گرفته می‌شوند و فایلِ آخر ۴۰۴ می‌دهد.
 */
if (process.env.MODE === 'assetfail') {
  (globalThis as any).document = { baseURI: 'https://app.test/studio/' };
  (globalThis as any).fetch = async (url: any) => {
    const href = String(url);
    if (href.endsWith('piper_phonemize.data')) {
      return new Response('missing', { status: 404 });
    }
    return new Response(new Uint8Array(2048), {
      status: 200,
      headers: { 'Content-Length': '2048' },
    });
  };
}
/** پیش‌مقدارِ حافظه: صدای قدیمیِ «امیر» باید به «گرو» منتقل شود */
if (process.env.SEED_VOICE) memory.set(process.env.SEED_VOICE, process.env.SEED_VOICE_VALUE ?? '');

const { localTts } = await import('./src/lib/localTts');

/** سقفِ زمانیِ کوتاه تا آزمونِ «بی‌پاسخ ماندن» چند ثانیه طول نکشد */
if (process.env.MODE === 'hang') localTts.setEngineDeadline(Number(process.env.DEADLINE_MS ?? 1200));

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
  check(after.warm === true, 'موتور پس از ensureReady بارگذاری شده است');
  check(after.loading === false, 'وضعیتِ «بارگذاری» بسته می‌شود');
  check(states.some((s: any) => s.loading === true), 'گامِ بارگذاری در وضعیت دیده می‌شود');
  check(after.loadPercent === 100, 'نوارِ بارگذاری در پایان ۱۰۰٪ است');
  await localTts.synthesize('سلام');
  check(states.at(-1).busy === false, 'استنتاج چیپِ آماده‌سازی را باز نمی‌کند');

  /**
   * تداخلِ گزارش‌شده: دکمهٔ «آماده‌سازی» (دانلود) و پخش (استنتاج) هم‌زمان.
   * استنتاج باید تا پایانِ دانلود صبر کند و در پنل شمرده شود.
   */
  (globalThis as any).__STUB_OVERLAP = false;
  const download = localTts.prepare();
  const speak = localTts.synthesize('جمله‌ی آزمایشی');
  await Promise.all([download, speak]);
  check((globalThis as any).__STUB_OVERLAP !== true, 'ساخت صدا با آماده‌سازی هم‌زمان نشد');
  check(states.some((s: any) => s.queued > 0), 'صفِ انتظار در وضعیت دیده می‌شود');
  check(localTts.getInfo().queued === 0, 'صف پس از پایان خالی می‌شود');
  /** دو استنتاجِ هم‌زمان (پخش + پیش‌ساخت) پشتِ صف می‌روند */
  (globalThis as any).__STUB_SYNTH_OVERLAP = false;
  await Promise.all([localTts.synthesize('یک'), localTts.synthesize('دو'), localTts.synthesize('سه')]);
  check((globalThis as any).__STUB_SYNTH_OVERLAP !== true, 'دو ساختِ صدا هم‌زمان روی موتور اجرا نمی‌شوند');
  check(localTts.getInfo().queued === 0, 'صفِ استنتاج پس از پایان خالی می‌شود');

  /** دو دکمهٔ آماده‌سازی با هم = یک دانلود */
  const before = (globalThis as any).__STUB_PREPARES ?? 0;
  await Promise.all([localTts.prepare(), localTts.prepare()]);
  check(((globalThis as any).__STUB_PREPARES ?? 0) - before <= 1, 'دو «آماده‌سازی» هم‌زمان = یک دانلود');
} else if (process.env.MODE === 'readfail') {
  /**
   * «مدل هست ولی خواندن کار نکرد» (۲٫۱٫۳۲): این‌جا مدل نباید «آماده‌نشده»
   * اعلام شود و نباید پاک شود؛ فقط پرچمِ خواندن و دلیلش می‌آید.
   */
  check(ready === true, 'آماده‌سازی موفق است (فایل‌ها سالم‌اند)');
  check(after.prepared === true, 'prepared=true می‌ماند');
  check(after.readFailed === true, 'پرچمِ «خواندن کار نکرد» روشن است');
  check(!after.error, 'خطای «آماده نشد» ساخته نمی‌شود');
  check(String(after.message ?? '').includes('session'), 'دلیلِ واقعیِ خطا در پیام است');
  check(
    states.some((s: any) => s.loading === true && s.loadPercent > 0 && s.loadPercent < 100),
    'نوارِ بارگذاری در میانه هم حرکت می‌کند',
  );
} else if (process.env.MODE === 'hang') {
  /**
   * گزارشِ کاربر: «گام ۲ · بارگذاری موتور گفتار · ۹۰٪ — در این‌جا ماند» (۲٫۱٫۳۵).
   * موتور هیچ‌وقت پاسخ نمی‌دهد؛ بارگذاری باید با پیامِ علت‌دار بسته شود، نه
   * اینکه تا ابد روی ۹۰٪ بماند.
   */
  check(
    states.some((s: any) => s.loading === true && s.loadStage === 'engine'),
    'مرحلهٔ «هستهٔ ONNX و فونمایزر» در وضعیت دیده می‌شود',
  );
  check(
    states.some((s: any) => s.loading && s.loadPercent > 50 && s.loadPercent < 100),
    'نوار در مرحلهٔ هسته هم بالا می‌رود',
  );
  check(after.loading === false, 'بارگذاری در پایان بسته می‌شود (روی ۹۰٪ نمی‌ماند)');
  check(after.warm === false, 'موتور «آماده» اعلام نمی‌شود');
  check(after.readFailed === true, 'شکستِ گام ۲ در وضعیت روشن است');
  check(String(after.message ?? '').includes('بی‌پاسخ ماند'), 'پیامِ سقفِ زمانی می‌آید');
  check(String(after.message ?? '').includes('هستهٔ ONNX'), 'نامِ مرحله در پیام است');
  check(after.loadSeconds > 0, 'ثانیه‌های سپری‌شده در وضعیت هست');
  const failedSpeak = await localTts.synthesize('سلام').then(
    () => 'ok',
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  check(failedSpeak !== 'ok', 'ساختِ صدا پس از شکست بی‌پاسخ نمی‌ماند');
  check(String(failedSpeak).includes('بی‌پاسخ ماند'), 'خطای ساختِ صدا علت را می‌گوید');
} else if (process.env.MODE === 'assetfail') {
  /**
   * فایلِ «دادهٔ فونمایزر» ۴۰۴ می‌دهد: پیام باید نامِ همان فایل و کدِ HTTP را
   * بگوید (۲٫۱٫۳۵)، نه اینکه بارگذاری بی‌صدا بماند.
   */
  check(
    states.some((s: any) => s.loading === true && s.loadStage === 'assets'),
    'مرحلهٔ «فایل‌های موتور» در وضعیت دیده می‌شود',
  );
  check(
    states.some((s: any) => s.loading && s.loadPercent > 2 && s.loadPercent < 50),
    'نوارِ گامِ فایل‌ها از بایت‌های واقعی بالا می‌رود',
  );
  check(String(after.message ?? '').includes('دادهٔ فونمایزر'), 'نامِ فایلِ نیامده در پیام است');
  check(String(after.message ?? '').includes('404'), 'کدِ HTTP در پیام است');
  check(after.loading === false, 'حالتِ بارگذاری بسته می‌شود');
  check(after.readFailed === true, 'شکست برای «تلاشِ دوباره» علامت می‌خورد');
  const assetSpeak = await localTts.synthesize('سلام').then(
    () => 'ok',
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  check(assetSpeak !== 'ok', 'ساختِ صدا با فایلِ ناقص اجرا نمی‌شود');
} else if (process.env.MODE === 'partial') {
  /**
   * «پس از دانلود پیامِ آماده نشد» (۲٫۱٫۳۱): بایت‌ها آمده‌اند ولی پاسخِ
   * کتابخانه منفی است. حکم باید بر پایهٔ شاهد باشد، نه آن پاسخ.
   */
  check(ready === true, 'دانلودِ انجام‌شده اما پاسخِ منفی = آماده');
  check(after.prepared === true, 'prepared=true با شاهدِ فایل‌ها');
  check(!after.error, 'بدونِ پیامِ «مدل آماده نشد»');
  check(after.percent === 100, 'درصد روی ۱۰۰ می‌ماند');
} else if (process.env.MODE === 'quota') {
  check(ready === false, 'خطای واقعی = آماده‌نشدن');
  check(
    String(after.error ?? '').includes('Quota'),
    'دلیلِ واقعی در پیام می‌آید (نه جملهٔ کلی)',
  );
  check(after.busy === false, 'busy=false در پایان');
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
    { mode: 'partial', env: {} },
    { mode: 'readfail', env: {} },
    { mode: 'quota', env: {} },
    { mode: 'hang', env: { DEADLINE_MS: '1200' } },
    { mode: 'assetfail', env: {} },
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
