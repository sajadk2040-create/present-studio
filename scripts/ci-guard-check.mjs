#!/usr/bin/env node
/**
 * آیا دروازهٔ «سبز نشده، مرج نشود» واقعاً روشن است؟ (۲٫۴۵٫۰)
 *
 * ۲٫۴۳٫۰ فقط چهار قدم را نوشت و ۲٫۴۴٫۰ قواعدِ فایل‌ها را سنجید؛ ولی هیچ‌کدام
 * نمی‌گفتند خودِ محافظِ شاخه `main` تنظیم شده یا نه. این اسکریپت همان را از
 * APIِ گیت‌هاب می‌پرسد و سه حالت را جدا می‌کند:
 *
 *   ok      — چکِ `check` برای `main` اجباری است؛ دکمهٔ مرج تا سبز نشدن قفل است
 *   off     — محافظ هست ولی `check` در فهرستِ اجباری‌ها نیست (یا اصلاً نیست)
 *   unknown — توکن دسترسیِ «Administration» ندارد (403/404)؛ کارِ صاحبِ مخزن است
 *
 * حالتِ unknown عمداً خطا نیست: توکنِ خودکارِ گیت‌هاب و توکنِ برنامه‌ها این
 * دسترسی را ندارند، پس در CI فقط گزارش می‌دهد. با `--strict` هم فقط حالتِ
 * `off` خطا (۱) و `unknown` کدِ ۲ می‌دهد.
 *
 * اجرا:
 *   npm run ci:guard                # با توکنِ gh یا GITHUB_TOKEN
 *   npm run ci:guard -- --summary   # یک خط، مناسبِ لاگِ CI
 *   npm run ci:guard -- --strict
 *   npm run ci:guard -- --fixture=path.json   # آزمونِ آفلاین با پاسخِ ساختگی
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (...names) => names.some((name) => args.includes(name));
const value = (name) => {
  const hit = args.find((arg) => arg.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : undefined;
};

const STRICT = flag('--strict');
const SUMMARY = flag('--summary');
const FIXTURE = value('--fixture');

const API = 'https://api.github.com';

/** owner/repo از محیطِ CI یا از remoteِ git */
const slug = () => {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const hit = /github\.com[:/]([^/]+)\/([^/.]+)/.exec(remote);
    if (hit) return `${hit[1]}/${hit[2]}`;
  } catch {
    /* بیرون از مخزن */
  }
  return null;
};

/** توکن: محیط، وگرنه `gh auth token` */
const token = () => {
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};

/** پاسخِ API: کد وضعیت هم برمی‌گردد تا ۴۰۳ با «هیچ‌چیز تنظیم نشده» قاطی نشود */
const get = async (path) => {
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'present-studio-ci-guard',
    'x-github-api-version': '2022-11-28',
  };
  const auth = token();
  if (auth) headers.authorization = `Bearer ${auth}`;
  let response;
  try {
    response = await fetch(`${API}/repos/${slug()}${path}`, { headers });
  } catch (error) {
    // شبکهٔ بسته یا گواهیِ واسط: «نادانسته» بهتر از سقوط با stack است
    return { status: 0, body: null, error: error?.cause?.code ?? error?.message ?? 'fetch failed' };
  }
  if (!response.ok) return { status: response.status, body: null };
  return { status: response.status, body: await response.json() };
};

/** از پارامترهای rule، نامِ چک‌های اجباری را درمی‌آورد */
const contextsOf = (parameters) => {
  const list = parameters?.required_status_checks ?? [];
  return list.map((item) => (typeof item === 'string' ? item : item?.context)).filter(Boolean);
};

const collectFromRulesets = (rulesets) => {
  let seenRuleset = false;
  const contexts = new Set();
  for (const ruleset of rulesets) {
    if (ruleset.target !== 'branch') continue;
    seenRuleset = true;
    for (const rule of ruleset.rules ?? []) {
      if (rule.type !== 'required_status_checks') continue;
      for (const context of contextsOf(rule.parameters)) contexts.add(context);
    }
  }
  return { seenRuleset, contexts: [...contexts] };
};

/** پاسخِ ساختگی برای آزمونِ آفلاین — همان شکلِ API */
const readFixture = (path) => {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  return data;
};

const inspect = async () => {
  if (FIXTURE) {
    const data = readFixture(FIXTURE);
    if (data.protection) {
      return {
        state: data.protection.contexts?.includes('check') ? 'ok' : 'off',
        source: 'branch protection',
        contexts: data.protection.contexts ?? [],
      };
    }
    const fromRulesets = collectFromRulesets(data.rulesets ?? []);
    if (!fromRulesets.seenRuleset) return { state: 'off', source: '—', contexts: [], empty: true };
    return {
      state: fromRulesets.contexts.includes('check') ? 'ok' : 'off',
      source: 'ruleset',
      contexts: fromRulesets.contexts,
    };
  }

  const protection = await get('/branches/main/protection/required_status_checks');
  if (protection.status === 200) {
    const contexts = contextsOf(protection.body);
    return {
      state: contexts.includes('check') ? 'ok' : 'off',
      source: 'branch protection',
      contexts,
    };
  }

  const denied = protection.status === 403 || protection.status === 404;
  if (denied) {
    // ممکن است به‌جای protection از ruleset استفاده شده باشد؛ آن هم ۴۰۳ می‌دهد
    const rulesets = await get('/rulesets');
    if (rulesets.status === 200) {
      const detailed = [];
      for (const item of rulesets.body) {
        const one = await get(`/rulesets/${item.id}`);
        if (one.status === 200) detailed.push(one.body);
      }
      const fromRulesets = collectFromRulesets(detailed);
      if (fromRulesets.seenRuleset) {
        return {
          state: fromRulesets.contexts.includes('check') ? 'ok' : 'off',
          source: 'ruleset',
          contexts: fromRulesets.contexts,
        };
      }
    }
    return {
      state: 'unknown',
      source: '—',
      contexts: [],
      status: protection.status,
      error: protection.error,
    };
  }

  return {
    state: 'unknown',
    source: '—',
    contexts: [],
    status: protection.status,
    error: protection.error,
  };
};

const main = async () => {
  const repo = slug();
  if (!repo) {
    console.log('• مخزن پیدا نشد (نه GITHUB_REPOSITORY نه remote) — بررسی نشد.');
    process.exitCode = 0;
    return;
  }

  const result = await inspect();

  if (SUMMARY) {
    const line = {
      ok: `✓ دروازهٔ main: چکِ «check» اجباری است (${result.source})`,
      off: `• دروازهٔ main روشن نیست — docs/ci-guard.md`,
      unknown: '• وضعیتِ دروازه نادانسته (توکن دسترسیِ Administration ندارد)',
    }[result.state];
    console.log(line);
    process.exitCode = result.state === 'off' && STRICT ? 1 : 0;
    return;
  }

  console.log(`مخزن: ${repo} · شاخه: main`);

  if (result.state === 'ok') {
    console.log(`منبع: ${result.source}`);
    console.log(`چک‌های اجباری: ${result.contexts.join(' · ') || '—'}`);
    console.log('\n✓ دروازه روشن است: تا سبز نشدنِ «check»، دکمهٔ مرج باز نمی‌شود.');
    return;
  }

  if (result.state === 'off') {
    console.log(`منبع: ${result.source}`);
    console.log(`چک‌های اجباری: ${result.contexts.join(' · ') || '—'}`);
    console.log('\n• دروازه روشن نیست: «check» در فهرستِ اجباری‌های main نیست.');
    console.log('  چهار قدم: docs/ci-guard.md → Settings → Branches → Add rule → Require status checks.');
    process.exitCode = STRICT ? 1 : 0;
    return;
  }

  const reason = result.status
    ? `API کدِ ${result.status} داد`
    : `شبکه در دسترس نیست (${result.error ?? 'fetch failed'})`;
  console.log(`\n• نادانسته — ${reason}.`);
  console.log('  توکنِ خودکارِ گیت‌هاب و توکنِ برنامه‌ها دسترسیِ «Administration» ندارند،');
  console.log('  پس این بررسی فقط با توکنِ خودِ صاحبِ مخزن جواب می‌دهد:');
  console.log('    GH_TOKEN=$(gh auth token) npm run ci:guard');
  console.log('  تنظیمِ خودِ دروازه هم کارِ دستیِ صاحبِ مخزن است: docs/ci-guard.md.');
  process.exitCode = STRICT ? 2 : 0;
};

await main();
