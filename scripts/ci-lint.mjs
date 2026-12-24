#!/usr/bin/env node
/**
 * بازرسیِ workflowهای گیت‌هاب (از ۲٫۴۴٫۰).
 *
 * ۲٫۴۳٫۱ نشان داد این‌جا هم یک ایرادِ «فقط با چشم دیده می‌شود» داریم: اکشن‌ها
 * می‌توانند در یک فایل v5 و در فایلِ دیگر v4 بمانند و هیچ دروازه‌ای نگیردشان.
 * این اسکریپت فقط فایل‌های YAML را می‌خواند (بدونِ شبکه، بدونِ اکشن) و می‌سنجد:
 *
 *  ۱. هر `uses:` باید نسخهٔ قفل‌شده داشته باشد (`@v5` یا SHA) — نه `@main`
 *  ۲. یک اکشن نباید در دو فایل دو نسخهٔ متفاوت داشته باشد
 *  ۳. نسخه‌ها از حدِ کمینهٔ شناخته‌شده پایین‌تر نباشند (اکشن‌های روی Node 20)
 *  ۴. `node-version` همهٔ فایل‌ها یکی باشد و از `engines` در package.json کمتر نباشد
 *  ۵. اکشنِ محلی (`./…`) واقعاً وجود داشته باشد
 *
 * اجرا: npm run ci:lint
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WF_DIR = '.github/workflows';

/** کمینهٔ نسخهٔ هر اکشن؛ پایین‌ترش هشدارِ منسوخ‌شدن (Node 20) می‌دهد. */
const MIN_MAJOR = {
  'actions/checkout': 5,
  'actions/setup-node': 5,
  'actions/cache': 4,
  'actions/upload-artifact': 4,
  'actions/download-artifact': 4,
  'softprops/action-gh-release': 2,
};

const problems = [];
const notes = [];

/** نسخهٔ اکشن: v5 / v5.0.1 با major برمی‌گردد، SHA هم قبول است. */
const parseRef = (ref) => {
  const tag = /^v(\d+)(?:\.\d+){0,2}$/.exec(ref);
  if (tag) return { kind: 'major', major: Number(tag[1]) };
  if (/^[0-9a-f]{40}$/.test(ref)) return { kind: 'sha' };
  return { kind: 'floating' };
};

const files = readdirSync(WF_DIR)
  .filter((name) => /\.ya?ml$/.test(name))
  .sort();

/** اکشن → مجموعهٔ نسخه‌ها (برای بررسیِ هم‌نسخگی میانِ فایل‌ها) */
const seen = new Map();
/** نسخهٔ نودِ هر فایل */
const nodeVersions = new Map();
let usesCount = 0;

for (const name of files) {
  const path = join(WF_DIR, name);
  const lines = readFileSync(path, 'utf8').split('\n');
  const text = lines.join('\n');
  let hasNodeVersion = false;

  lines.forEach((line, index) => {
    const at = `${name}:${index + 1}`;

    const uses = /^\s*-?\s*uses:\s*['"]?([^'"\s#]+)/.exec(line);
    if (uses) {
      const ref = uses[1];
      usesCount += 1;

      // اکشنِ محلی: فایل باید سرِ جایش باشد
      if (ref.startsWith('./')) {
        const base = ref.slice(2);
        if (!existsSync(join(base, 'action.yml')) && !existsSync(join(base, 'action.yaml'))) {
          problems.push(`${at} اکشنِ محلی پیدا نشد: ${ref}`);
        }
        return;
      }

      const parts = /^([\w.-]+)\/([\w.-]+)(\/[\w./-]+)?@(.+)$/.exec(ref);
      if (!parts) {
        problems.push(`${at} قالبِ uses نامعتبر است: ${ref}`);
        return;
      }
      const action = `${parts[1]}/${parts[2]}`;
      const version = parseRef(parts[4]);

      if (version.kind === 'floating') {
        problems.push(`${at} نسخهٔ ${action} شناور است (@${parts[4]}) — @v5 یا SHA بگذار`);
        return;
      }
      if (version.kind === 'major') {
        const min = MIN_MAJOR[action];
        if (min !== undefined && version.major < min) {
          problems.push(
            `${at} ${action}@v${version.major} منسوخ است — دستِ‌کم @v${min} لازم است`,
          );
        }
        const bucket = seen.get(action) ?? new Set();
        bucket.add(`v${version.major}`);
        seen.set(action, bucket);
      }
    }

    const nodeVersion = /^\s*node-version:\s*['"]?([^'"\s#]+)/.exec(line);
    if (nodeVersion) {
      hasNodeVersion = true;
      nodeVersions.set(name, nodeVersion[1]);
    }
  });

  // یادداشت‌های نرم — جلوی merge را نمی‌گیرند
  if (hasNodeVersion && !/cache:\s*npm/.test(text)) {
    notes.push(`${name}: setup-node کشِ npm را روشن نکرده (کندتر، ولی درست)`);
  }
  if (!/^permissions:/m.test(text)) {
    notes.push(`${name}: بلوکِ permissions ندارد (پیش‌فرضِ گیت‌هاب بازتر است)`);
  }
  if (!/timeout-minutes:/.test(text)) {
    notes.push(`${name}: timeout-minutes ندارد (اجرای گیرکرده بی‌پایان می‌مانَد)`);
  }
}

/** ۲. هم‌نسخگی میانِ فایل‌ها */
for (const [action, versions] of seen) {
  if (versions.size > 1) {
    problems.push(
      `${action} در فایل‌های مختلف نسخه‌های ناهم‌سان دارد: ${[...versions].sort().join(' / ')}`,
    );
  }
}

/** ۴. node-version: یکسان میانِ فایل‌ها و نه کمتر از engines */
const nodeList = [...new Set(nodeVersions.values())];
if (nodeList.length > 1) {
  problems.push(`node-version در فایل‌ها یکسان نیست: ${nodeList.join(' / ')}`);
}
const engines = JSON.parse(readFileSync('package.json', 'utf8')).engines?.node ?? '';
const enginesMajor = Number(/(\d+)/.exec(engines)?.[1] ?? 0);
for (const value of nodeList) {
  const major = Number(/(\d+)/.exec(value)?.[1] ?? 0);
  if (!major) {
    problems.push(`node-version نامعتبر: ${value}`);
  } else if (major < enginesMajor) {
    problems.push(`node-version=${value} از engines («${engines}») پایین‌تر است`);
  }
}

const summary = [...seen.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([action, versions]) => `${action}@${[...versions].join('|')}`);

console.log(`workflowها: ${files.length} فایل — ${usesCount} اکشن`);
if (summary.length) console.log(`اکشن‌ها: ${summary.join(' · ')}`);
console.log(
  `node-version: ${nodeList.length ? nodeList.join(' / ') : '—'} (engines: ${engines || '—'})`,
);
for (const note of notes.slice(0, 6)) console.log(`• ${note}`);
if (problems.length) {
  for (const problem of problems) console.log(`✗ ${problem}`);
  console.log(`\n${problems.length} ایراد در workflowها.`);
  process.exitCode = 1;
} else {
  console.log(`✓ ${files.length} workflow هم‌نسخه و بدونِ اکشنِ منسوخ.`);
}
