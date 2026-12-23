#!/usr/bin/env node
/**
 * آزمونِ «کیتِ حرکت» (۲٫۷٫۰).
 *
 * مدلِ ورود/بازشدن/بسته‌شدن/خروج را بی‌نیاز از مرورگر می‌سنجد: عددهایی که
 * رندرر اجرا می‌کند همین‌جا محاسبه و بررسی می‌شوند. اگر روزی کسی فرمول را عوض
 * کند و «کارتِ بسته» دیگر بسته نباشد، همین آزمون قرمز می‌شود.
 *
 * اجرا: npm run kit:check
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'anim-kit-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(entry, `export * from ${JSON.stringify(path.resolve('src/lib/animKit.ts'))};`);
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const kit = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const near = (a, b, eps = 0.06) => Math.abs(a - b) <= eps;

/* ---------- ۱. ورود ---------- */
const slide = { enter: { fx: 'slide', dir: 'start', duration: 0.6, delay: 0 } };
const start = kit.kitPoseAt(slide, 0, 0, 6);
const mid = kit.kitPoseAt(slide, 0.3, 0, 6);
const done = kit.kitPoseAt(slide, 0.7, 0, 6);
add(
  'ورودِ «از پهلو» از جهتِ درست می‌آید و جا می‌نشیند',
  start.dx > 200 && mid.dx > 0 && mid.dx < start.dx && near(done.dx, 0) && near(start.alpha, 0) && near(done.alpha, 1),
  `dx: ${Math.round(start.dx)} → ${Math.round(mid.dx)} → ${Math.round(done.dx)}`,
);

const flipped = kit.kitPoseAt({ enter: { fx: 'flip', dir: 'down', duration: 0.5, delay: 0 } }, 0.1, 0, 6);
add('ورودِ «کارتی» با بُرشِ عمودی شروع می‌شود', flipped.squash < 0.6, `squash=${flipped.squash.toFixed(2)}`);

/* ---------- ۲. بازشدن ---------- */
const drawer = {
  enter: { fx: 'rise', dir: 'down', duration: 0.4, delay: 0 },
  open: { mode: 'unfold', duration: 0.6, delay: 0.1 },
};
const closed = kit.kitPoseAt(drawer, 0.45, 0, 6);
const opened = kit.kitPoseAt(drawer, 1.4, 0, 6);
add(
  'آیتمِ بسته، بسته است و بعد باز می‌شود',
  closed.squash < 0.25 && near(opened.squash, 1) && closed.reveal < 0.25 && near(opened.reveal, 1),
  `squash: ${closed.squash.toFixed(2)} → ${opened.squash.toFixed(2)}`,
);

const growStart = kit.kitPoseAt({ open: { mode: 'grow', duration: 0.5, delay: 0 } }, 0.05, 0, 6);
const growDone = kit.kitPoseAt({ open: { mode: 'grow', duration: 0.5, delay: 0 } }, 1.2, 0, 6);
add(
  'بازشدنِ «بزرگ‌شدن» روی اسکیل اثر می‌گذارد',
  growStart.scale < 0.6 && near(growDone.scale, 1),
  `scale: ${growStart.scale.toFixed(2)} → ${growDone.scale.toFixed(2)}`,
);

/* ---------- ۳. بسته‌شدن ---------- */
const withClose = { open: { mode: 'unfold', duration: 0.4, delay: 0 }, close: { mode: 'unfold', duration: 0.5, delay: 0.3 } };
const openNow = kit.kitPoseAt(withClose, 2, 0, 6);
const closing = kit.kitPoseAt(withClose, 5.6, 0, 6);
add(
  'بسته‌شدن پیش از پایانِ نمایش اجرا می‌شود',
  near(openNow.squash, 1) && closing.squash < 0.3,
  `squash: ${openNow.squash.toFixed(2)} → ${closing.squash.toFixed(2)}`,
);

/* ---------- ۴. خروج ---------- */
const withExit = { exit: { fx: 'fade', dir: 'end', duration: 0.5, delay: 0.2 } };
const beforeExit = kit.kitPoseAt(withExit, 4, 0, 6);
const afterExit = kit.kitPoseAt(withExit, 6, 0, 6);
add(
  'خروج در پایانِ نمایش اجرا می‌شود',
  near(beforeExit.alpha, 1) && afterExit.alpha < 0.08,
  `alpha: ${beforeExit.alpha.toFixed(2)} → ${afterExit.alpha.toFixed(2)}`,
);

/* ---------- ۵. بی‌کیت = خنثی ---------- */
const none = kit.kitPoseAt(null, 1, 0, 6);
add(
  'بدونِ کیت هیچ عددی عوض نمی‌شود',
  none.alpha === 1 && none.dx === 0 && none.scale === 1 && none.squash === 1 && !none.active,
);

/* ---------- ۶. نرمال‌سازی ---------- */
const junk = kit.normalizeItemKit([{ enter: { fx: 'nope' } }, 'x', null]);
add('کیتِ نامعتبر پاک می‌شود', junk === null);
const fixed = kit.normalizeItemKit([
  { enter: { fx: 'pop', dir: 'zigzag', duration: 99, delay: -4 }, open: { mode: 'off' } },
]);
add(
  'مقدارهای بیرون از بازه به بازهٔ مجاز برمی‌گردند',
  fixed && fixed[0].enter.dir === 'down' && fixed[0].enter.duration <= 2 && fixed[0].enter.delay === 0 && !fixed[0].open,
  fixed ? `dir=${fixed[0].enter.dir} · duration=${fixed[0].enter.duration}` : 'null',
);

const grown = kit.withItemKit({ itemKit: null }, 2, { enter: { fx: 'fade', dir: 'down', duration: 0.4, delay: 0 } }, 3);
add(
  'آرایهٔ کیت هم‌اندازهٔ آیتم‌ها می‌ماند',
  Array.isArray(grown.itemKit) && grown.itemKit.length === 3 && grown.itemKit[2] && !grown.itemKit[0],
  `${grown.itemKit?.length ?? 0} خانه`,
);
const cleared = kit.withItemKit(grown, 2, null, 3);
add('پاک‌کردنِ کیت، آرایه را خالی می‌کند', cleared.itemKit === null);

add(
  'خلاصهٔ کیت برای پنل خواناست',
  kit.kitSummary(drawer).includes('ورود') && kit.kitSummary(drawer).includes('باز') && kit.kitSummary(null).includes('بدون'),
  kit.kitSummary(drawer),
);

const failed = checks.filter((check) => !check.ok);
for (const check of checks) {
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? `\n    ← ${check.detail}` : ''}`);
}
console.log(`\n${checks.length - failed.length}/${checks.length} بررسیِ کیتِ حرکت سبز`);
if (failed.length) process.exitCode = 1;
