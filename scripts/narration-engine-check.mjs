/**
 * آزمونِ «موتورِ نریشن پیش‌فرض = مدل درون‌مرورگر» و «صدا = گرو».
 *
 * خواستهٔ کاربر: «صدای رباتیک است؛ مدلِ پیش‌فرض را همیشه مدل درون‌مرورگر و گرو
 * بگذار». پروژه‌های ذخیره‌شده‌ی قدیمی موتورشان «مرورگر» (همان صدای رباتیک) بود
 * و صدا هم «امیر». این آزمون مهاجرتِ یک‌باره را می‌سنجد:
 *   - پروژه‌ی ذخیره‌شده با engine=browser به local منتقل می‌شود
 *   - نریشن روشن می‌شود و مهاجرت تکرار نمی‌شود (پرچم)
 *   - انتخابِ صریحِ «سرور» دست‌نخورده می‌ماند
 *
 * اجرا: npm run tts:engine
 */
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dir = await mkdtemp(path.join(tmpdir(), 'fa-tts-engine-'));
const entry = path.join(dir, 'entry.mjs');
const outfile = path.join(dir, 'engine.mjs');

const entrySource = `
const memory = new Map();
globalThis.window = {
  setTimeout,
  clearTimeout,
  localStorage: {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, String(v)),
    removeItem: (k) => void memory.delete(k),
  },
};
globalThis.localStorage = globalThis.window.localStorage;
try {
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
} catch {
  /* فقط‌خواندنی */
}

const KEY = 'present-studio:project:v2';
const fallback = {
  title: 'نمونه',
  theme: 'light',
  aspect: '16:9',
  scenes: [{ id: 'a', kind: 'title', title: 'الف', narration: '', duration: 5 }],
  narration: {
    enabled: true,
    engine: 'local',
    voiceURI: '',
    rate: 1,
    pitch: 1,
    volume: 1,
    serverUrl: '',
    readMode: 'natural',
  },
};

const { loadStoredProject } = await import('./timeline');

let failed = 0;
const check = (ok, label) => {
  if (!ok) failed += 1;
  console.log((ok ? '✓ ' : '✗ ') + label);
};

/** ۱) پروژه‌ای که روی «مرورگر» (صدای رباتیک) ذخیره شده است */
memory.set(
  KEY,
  JSON.stringify({
    title: 'پروژه‌ی آزمون',
    scenes: [{ id: 's1', kind: 'title', title: 'یک', narration: 'متن آزمون', duration: 5 }],
    narration: { enabled: false, engine: 'browser' },
  }),
);
const first = loadStoredProject(fallback).project;
check(first.narration.engine === 'local', 'موتورِ ذخیره‌شده از browser به local منتقل شد');
check(first.narration.enabled === true, 'نریشن روشن شد');

/** ۲) مهاجرت یک‌بار است: انتخابِ بعدیِ کاربر برنمی‌گردد */
memory.set(KEY, JSON.stringify({ ...first, narration: { ...first.narration, engine: 'browser' } }));
const second = loadStoredProject(fallback).project;
check(second.narration.engine === 'browser', 'مهاجرت تکرار نمی‌شود (انتخابِ بعدیِ کاربر می‌ماند)');

/** ۳) کسرهٔ اضافه: پیش‌فرضِ قدیمی «فقط واژگان» به «هوشمند» منتقل می‌شود */
memory.delete('present-studio:narration-ezafe:v214');
memory.set(
  KEY,
  JSON.stringify({
    title: 'پروژه‌ی کسره',
    scenes: [{ id: 's1', kind: 'title', title: 'یک', narration: 'زمان تحویل', duration: 5 }],
    narration: { enabled: true, engine: 'local', ezafeMode: 'lexicon' },
  }),
);
const ezafeProject = loadStoredProject(fallback).project;
check(ezafeProject.narration.ezafeMode === 'smart', 'کسرهٔ اضافه از «فقط واژگان» به «هوشمند» منتقل شد');
memory.set(KEY, JSON.stringify({ ...ezafeProject, narration: { ...ezafeProject.narration, ezafeMode: 'lexicon' } }));
check(
  loadStoredProject(fallback).project.narration.ezafeMode === 'lexicon',
  'مهاجرتِ کسره هم یک‌بار است (انتخابِ بعدیِ کاربر می‌ماند)',
);

/** ۴) انتخابِ صریحِ سرور دست‌نخورده می‌ماند */
memory.delete('present-studio:narration-engine:v211');
memory.set(KEY, JSON.stringify({ ...first, narration: { ...first.narration, engine: 'server' } }));
const third = loadStoredProject(fallback).project;
check(third.narration.engine === 'server', 'انتخابِ صریحِ «سرور» دست‌نخورده ماند');

console.log(failed ? failed + ' بررسی شکست خورد.' : 'همه‌ی بررسی‌ها درست است.');
process.exit(failed ? 1 : 0);
`;

let failed = 0;
try {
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
        name: 'timeline',
        setup(builder) {
          builder.onResolve({ filter: /^\.\/timeline$/ }, () => ({
            path: path.join(root, 'src/lib/timeline.ts'),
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
console.log(failed ? 'نتیجه: مهاجرتِ موتورِ نریشن سالم نیست.' : 'نتیجه: پیش‌فرضِ نریشن «مدل درون‌مرورگر» است.');
process.exit(failed ? 1 : 0);
