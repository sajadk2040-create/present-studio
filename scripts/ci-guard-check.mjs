#!/usr/bin/env node
/**
 * آیا دروازهٔ «سبز نشده، مرج نشود» واقعاً روشن است؟ (۲٫۴۶٫۰)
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
 * با `--fix`، اگر وضعیت معلوم و خاموش باشد، چکِ `check` به تنظیمات موجود
 * اضافه می‌شود. سایر محافظ‌های branch را پاک یا غیرفعال نمی‌کند. اگر دروازه
 * از قبل روشن باشد، هیچ درخواستی برای نوشتن نمی‌فرستد. برای تغییر واقعی،
 * توکن باید دسترسیِ Administration داشته باشد؛ CI هرگز `--fix` را اجرا نمی‌کند.
 *
 * اجرا:
 *   npm run ci:guard                # با توکنِ gh یا GITHUB_TOKEN
 *   npm run ci:guard -- --summary   # یک خط، مناسبِ لاگِ CI
 *   npm run ci:guard -- --strict
 *   npm run ci:guard -- --fix       # اصلاحِ دروازه با توکنِ صاحبِ مخزن
 *   npm run ci:guard -- --fixture=path.json   # آزمونِ آفلاین با پاسخِ ساختگی
 *   npm run ci:guard -- --fix --fixture=path.json
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (...names) => names.some((name) => args.includes(name));
const value = (name) => {
  const hit = args.find((arg) => arg.startsWith(`${name}=`));
  if (hit) return hit.slice(name.length + 1);
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const STRICT = flag('--strict');
const SUMMARY = flag('--summary');
const FIX = flag('--fix');
const FIXTURE = value('--fixture');

const API = 'https://api.github.com';
const BRANCH = 'main';
const REQUIRED_CONTEXT = 'check';

/** owner/repo از محیطِ CI یا از remoteِ git */
const slug = () => {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const hit = /github\.com[:/]([^/]+)\/([^/]+)/.exec(remote);
    if (hit) return `${hit[1]}/${hit[2].replace(/\.git$/, '')}`;
  } catch {
    /* بیرون از مخزن */
  }
  return null;
};

let cachedToken;
let tokenLoaded = false;

/** توکن: محیط، وگرنه `gh auth token` */
const token = () => {
  if (tokenLoaded) return cachedToken;
  tokenLoaded = true;
  if (process.env.GH_TOKEN) {
    cachedToken = process.env.GH_TOKEN;
    return cachedToken;
  }
  if (process.env.GITHUB_TOKEN) {
    cachedToken = process.env.GITHUB_TOKEN;
    return cachedToken;
  }
  try {
    cachedToken = execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    cachedToken = null;
  }
  return cachedToken || null;
};

const parseBody = (text) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * fallback برای محیط‌هایی که fetch مستقیم گواهیِ واسط را رد می‌کند.
 * gh api از همان احرازِ gh/GH_TOKEN استفاده می‌کند و توکن را در argv نمی‌گذارد.
 */
const ghRequest = (repo, path, method, body) => {
  const ghArgs = ['api'];
  if (method !== 'GET') ghArgs.push('-X', method);
  ghArgs.push(`/repos/${repo}${path}`);
  if (body !== undefined) ghArgs.push('--input', '-');
  const auth = token();
  try {
    const result = spawnSync('gh', ghArgs, {
      input: body === undefined ? undefined : JSON.stringify(body),
      encoding: 'utf8',
      env: { ...process.env, GH_PROMPT_DISABLED: '1', ...(auth ? { GH_TOKEN: auth } : {}) },
    });
    if (result.error) return null;
    const data = parseBody(result.stdout);
    if (result.status !== 0) {
      const status = Number(/HTTP\s+(\d{3})/.exec(result.stderr ?? '')?.[1] ?? 0);
      return {
        status,
        body: data,
        error: result.stderr?.trim().split('\n')[0] || 'gh api failed',
      };
    }
    return { status: 200, body: data };
  } catch (error) {
    return null;
  }
};

/** پاسخِ API: کد وضعیت و پیامِ خطا هم برمی‌گردد؛ توکن هرگز در خروجی نمی‌آید. */
const request = async (path, { method = 'GET', body } = {}) => {
  const repo = slug();
  if (!repo) return { status: 0, body: null, error: 'repository not found' };
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'present-studio-ci-guard',
    'x-github-api-version': '2022-11-28',
  };
  const auth = token();
  if (auth) headers.authorization = `Bearer ${auth}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  let response;
  try {
    response = await fetch(`${API}/repos/${repo}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    // شبکهٔ بسته یا گواهیِ واسط: fallback با gh api؛ اگر نبود، نادانسته می‌ماند.
    const fallback = ghRequest(repo, path, method, body);
    if (fallback) return fallback;
    return { status: 0, body: null, error: error?.cause?.code ?? error?.message ?? 'fetch failed' };
  }
  const text = await response.text();
  const data = parseBody(text);
  if (!response.ok) {
    return {
      status: response.status,
      body: data,
      error: typeof data === 'object' && data !== null ? data.message : undefined,
    };
  }
  return { status: response.status, body: data };
};

const get = (path) => request(path);
const put = (path, body) => request(path, { method: 'PUT', body });

const contextName = (item) => (typeof item === 'string' ? item : item?.context);
const uniqueContexts = (items) => [
  ...new Set(items.map(contextName).filter((item) => typeof item === 'string' && item)),
];

/**
 * از چند شکلِ پاسخِ API نامِ چک‌های اجباری را درمی‌آورد:
 * - ruleset: parameters.required_status_checks: [{context}]
 * - branch protection: required_status_checks.contexts یا .checks
 * - required_status_checks endpoint: contexts یا checks
 */
const contextsOf = (parameters) => {
  if (!parameters) return [];
  if (Array.isArray(parameters)) return uniqueContexts(parameters);
  const values = [];
  const nested = parameters.required_status_checks;
  if (Array.isArray(nested)) values.push(...nested);
  else if (nested && typeof nested === 'object') values.push(...contextsOf(nested));
  if (Array.isArray(parameters.contexts)) values.push(...parameters.contexts);
  if (Array.isArray(parameters.checks)) values.push(...parameters.checks);
  return uniqueContexts(values);
};

/** matcherهای branch در ruleset؛ main فقط با ruleهای مربوط به خودش سنجیده می‌شود. */
const branchMatches = (matcher, branch = BRANCH) => {
  const pattern = matcher?.pattern;
  if (!pattern) return false;
  if (matcher.operator === 'starts_with') return branch.startsWith(pattern);
  if (matcher.operator === 'ends_with') return branch.endsWith(pattern);
  if (matcher.operator === 'includes') return branch.includes(pattern);
  if (matcher.operator === 'matches') {
    try {
      return new RegExp(pattern).test(branch);
    } catch {
      return false;
    }
  }
  if (matcher.operator === 'glob') {
    const source = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    try {
      return new RegExp(`^${source}$`).test(branch);
    } catch {
      return false;
    }
  }
  return branch === pattern;
};

const rulesetAppliesToMain = (ruleset) => {
  if (ruleset?.target !== 'branch') return false;
  const conditions = Array.isArray(ruleset.conditions) ? ruleset.conditions : [];
  const branchConditions = conditions.filter((condition) => condition?.kind === 'branch');
  if (!branchConditions.length) return true;
  return branchConditions.some((condition) => {
    const matchers = Array.isArray(condition.matchers) ? condition.matchers : [];
    return matchers.length ? matchers.some((matcher) => branchMatches(matcher)) : true;
  });
};

const collectFromRulesets = (rulesets) => {
  const list = Array.isArray(rulesets) ? rulesets : [];
  const applicable = list.filter(rulesetAppliesToMain);
  const contexts = new Set();
  for (const ruleset of applicable) {
    // evaluate/disabled rule هنوز اجباری نیست؛ seenRuleset برای گزارشِ off کافی است.
    if (ruleset.enforcement === 'disabled' || ruleset.enforcement === 'evaluate') continue;
    for (const rule of ruleset.rules ?? []) {
      if (rule.type !== 'required_status_checks') continue;
      for (const context of contextsOf(rule.parameters)) contexts.add(context);
    }
  }
  return { seenRuleset: applicable.length > 0, contexts: [...contexts], rulesets: applicable };
};

const resultFromRulesets = (fromRulesets) => {
  if (!fromRulesets.seenRuleset) {
    return { state: 'off', source: '—', contexts: [], empty: true, rulesets: [] };
  }
  return {
    state: fromRulesets.contexts.includes(REQUIRED_CONTEXT) ? 'ok' : 'off',
    source: 'ruleset',
    contexts: fromRulesets.contexts,
    rulesets: fromRulesets.rulesets,
  };
};

/** پاسخِ ساختگی برای آزمونِ آفلاین — همان شکلِ API */
const readFixture = (path) => JSON.parse(readFileSync(path, 'utf8'));

const inspectFixture = (data) => {
  if (data.unknown) {
    return {
      state: 'unknown',
      source: '—',
      contexts: [],
      status: data.status ?? 403,
      error: data.error ?? 'fixture unknown',
    };
  }
  if (data.protection) {
    const contexts = contextsOf(data.protection);
    return {
      state: contexts.includes(REQUIRED_CONTEXT) ? 'ok' : 'off',
      source: 'branch protection',
      contexts,
      protection: data.protection,
    };
  }
  return resultFromRulesets(collectFromRulesets(data.rulesets ?? []));
};

const inspect = async () => {
  if (FIXTURE) return inspectFixture(readFixture(FIXTURE));

  const protection = await get(`/branches/${BRANCH}/protection/required_status_checks`);
  if (protection.status === 200) {
    const contexts = contextsOf(protection.body);
    return {
      state: contexts.includes(REQUIRED_CONTEXT) ? 'ok' : 'off',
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
      let detailDenied = false;
      for (const item of Array.isArray(rulesets.body) ? rulesets.body : []) {
        if (!item?.id) continue;
        const one = await get(`/rulesets/${item.id}`);
        if (one.status === 200) detailed.push({ ...item, ...one.body });
        else if (one.status === 403 || one.status === 404) detailDenied = true;
      }
      const fromRulesets = collectFromRulesets(detailed);
      if (fromRulesets.seenRuleset) return resultFromRulesets(fromRulesets);
      // 404 یعنی branch protection وجود ندارد؛ اگر ruleset هم در دسترس بود، off قطعی است.
      if (protection.status === 404 && !detailDenied) return resultFromRulesets(fromRulesets);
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

const pickFields = (object, fields) => {
  const result = {};
  for (const field of fields) {
    if (Object.hasOwn(object ?? {}, field)) result[field] = object[field];
  }
  return result;
};

const writableActors = (value) => {
  if (!value || typeof value !== 'object') return value;
  return pickFields(value, ['users', 'teams', 'apps']);
};

const writableReviews = (value) => {
  if (!value || typeof value !== 'object') return value ?? null;
  const result = pickFields(value, [
    'dismiss_stale_reviews_on_push',
    'require_code_owner_review',
    'required_approving_reviews',
    'dismiss_stale_reviews',
    'require_code_owner_reviews',
    'required_approving_review_count',
    'require_last_push_approval',
  ]);
  for (const key of ['dismissal_restrictions', 'bypass_pull_request_allowances']) {
    if (Object.hasOwn(value, key)) result[key] = writableActors(value[key]);
  }
  return result;
};

const writableAdmins = (value) => {
  if (value && typeof value === 'object') return pickFields(value, ['enabled']);
  return value ?? false;
};

/**
 * payloadِ PUT branch protection؛ تنظیماتِ موجود را حفظ می‌کند و فقط
 * required_status_checks را با checkِ تازه کامل می‌کند.
 */
const buildProtectionPayload = (existing = {}, contexts = []) => {
  const status = existing?.required_status_checks && typeof existing.required_status_checks === 'object'
    ? existing.required_status_checks
    : {};
  const payload = {
    required_status_checks: {
      strict: status.strict ?? false,
      contexts: uniqueContexts(contexts),
    },
    enforce_admins: writableAdmins(existing?.enforce_admins),
    required_pull_request_reviews: writableReviews(existing?.required_pull_request_reviews),
    restrictions: writableActors(existing?.restrictions) ?? null,
  };
  // فیلدهای اختیاری را فقط وقتی می‌فرستیم که از قبل تنظیم شده‌اند؛ این‌گونه
  // هم حفظ می‌شوند و هم فیلدِ ناشناخته برای APIِ قدیمی فرستاده نمی‌شود.
  for (const key of [
    'required_linear_history',
    'allow_force_pushes',
    'allow_deletions',
    'block_creations',
    'required_conversation_resolution',
    'lock_branch',
    'allow_fork_syncing',
  ]) {
    if (Object.hasOwn(existing ?? {}, key)) payload[key] = existing[key];
  }
  return payload;
};

/** ruleset را بدون تغییر دادنِ ruleهای دیگر، check را به آن اضافه می‌کند. */
const withRequiredCheck = (ruleset) => {
  const rules = [...(ruleset.rules ?? [])];
  const index = rules.findIndex((rule) => rule.type === 'required_status_checks');
  if (index < 0) {
    rules.push({
      type: 'required_status_checks',
      parameters: {
        required_status_checks: [{ context: REQUIRED_CONTEXT }],
        strict_required_status_checks_policy: false,
      },
    });
    return { ...ruleset, rules };
  }
  const rule = rules[index];
  const existingItems = Array.isArray(rule.parameters?.required_status_checks)
    ? rule.parameters.required_status_checks
    : contextsOf(rule.parameters).map((context) => ({ context }));
  const items = existingItems.map((item) => (typeof item === 'string' ? { context: item } : item));
  if (!items.some((item) => item?.context === REQUIRED_CONTEXT)) {
    items.push({ context: REQUIRED_CONTEXT });
  }
  rules[index] = {
    ...rule,
    parameters: { ...rule.parameters, required_status_checks: items },
  };
  return { ...ruleset, rules };
};

const fixError = (result, response, fallback) => ({
  ...result,
  state: response.status === 0 || response.status === 403 || response.status === 404 || response.status >= 500
    ? 'unknown'
    : 'off',
  status: response.status,
  error: response.error,
  fixed: false,
  fixError: response.error || fallback,
});

const fixRuleset = async (result) => {
  const target = (result.rulesets ?? []).find(
    (ruleset) => ruleset?.id
      && (ruleset.enforcement === 'active' || !ruleset.enforcement)
      && (ruleset.rules ?? []).some((rule) => rule.type === 'required_status_checks'),
  );
  if (!target) return null;
  const updated = withRequiredCheck(target);
  const payload = {
    name: target.name,
    target: target.target,
    enforcement: target.enforcement ?? 'active',
    conditions: target.conditions ?? [],
    rules: updated.rules,
    ...(target.bypass_actors === undefined ? {} : { bypass_actors: target.bypass_actors }),
  };
  const response = await put(`/rulesets/${target.id}`, payload);
  if (response.status >= 200 && response.status < 300) {
    return {
      state: 'ok',
      source: 'ruleset',
      contexts: uniqueContexts([...result.contexts, REQUIRED_CONTEXT]),
      fixed: true,
      fixSource: 'ruleset',
    };
  }
  return fixError(result, response, 'اصلاحِ ruleset با API ناموفق بود.');
};

const fixBranchProtection = async (result) => {
  const current = await get(`/branches/${BRANCH}/protection`);
  if (current.status !== 200 && current.status !== 404) {
    return fixError(result, current, 'برای اصلاح، ابتدا باید branch protection خوانا باشد.');
  }
  const existing = current.status === 200 && current.body ? current.body : {};
  const contexts = uniqueContexts([...contextsOf(existing), REQUIRED_CONTEXT]);
  const response = await put(
    `/branches/${BRANCH}/protection`,
    buildProtectionPayload(existing, contexts),
  );
  if (response.status >= 200 && response.status < 300) {
    return {
      state: 'ok',
      source: 'branch protection',
      contexts,
      fixed: true,
      fixSource: 'branch protection',
    };
  }
  return fixError(result, response, 'اصلاحِ branch protection با API ناموفق بود.');
};

/** در fixture، --fix هم آفلاین و قابلِ آزمون است؛ fix.status برای شبیه‌سازیِ شکست. */
const fixFixture = (result) => {
  const data = readFixture(FIXTURE);
  if (result.state === 'unknown' && !data.fix) {
    return {
      ...result,
      fixed: false,
      fixError: 'وضعیتِ نادانسته با fixtureِ بدونِ نتیجهٔ --fix قابلِ اصلاح نیست.',
    };
  }
  const status = data.fix?.status;
  if (status && (status < 200 || status >= 300)) {
    return fixError(result, {
      status,
      error: data.fix.error ?? data.fix.message ?? 'fixture fix failed',
    }, 'اصلاحِ ساختگی ناموفق بود.');
  }
  if (result.source === 'ruleset') {
    const target = (data.rulesets ?? []).find(
      (ruleset) => ruleset?.id
        && rulesetAppliesToMain(ruleset)
        && (ruleset.rules ?? []).some((rule) => rule.type === 'required_status_checks'),
    );
    if (target) {
      const updated = withRequiredCheck(target);
      return {
        state: 'ok',
        source: 'ruleset',
        contexts: uniqueContexts([...result.contexts, REQUIRED_CONTEXT]),
        fixed: true,
        fixSource: 'ruleset',
        ruleset: updated,
      };
    }
  }
  if (data.protection) {
    const contexts = uniqueContexts([...contextsOf(data.protection), REQUIRED_CONTEXT]);
    return {
      state: 'ok',
      source: 'branch protection',
      contexts,
      fixed: true,
      fixSource: 'branch protection',
      protection: { ...data.protection, contexts },
    };
  }
  return {
    state: 'ok',
    source: 'branch protection',
    contexts: [REQUIRED_CONTEXT],
    fixed: true,
    fixSource: 'branch protection',
  };
};

const applyFix = async (result) => {
  if (result.state === 'ok') return { ...result, fixed: false, unchanged: true };
  if (FIXTURE) return fixFixture(result);
  if (result.state === 'unknown') {
    return {
      ...result,
      fixed: false,
      fixError: 'وضعیتِ فعلی نادانسته است؛ برای --fix توکنِ صاحبِ مخزن با دسترسی Administration لازم است.',
    };
  }
  if (result.source === 'ruleset') {
    const fixed = await fixRuleset(result);
    if (fixed) return fixed;
  }
  return fixBranchProtection(result);
};

const exitCodeFor = (result) => {
  if (result.state === 'ok') return 0;
  if (result.state === 'unknown') return STRICT || FIX ? 2 : 0;
  return STRICT || FIX ? 1 : 0;
};

const summaryFor = (result) => {
  if (result.state === 'ok') {
    return result.fixed
      ? `✓ دروازهٔ main با --fix اصلاح شد: چکِ «check» اجباری است (${result.source})`
      : `✓ دروازهٔ main: چکِ «check» اجباری است (${result.source})`;
  }
  if (result.state === 'off') {
    return FIX
      ? '✗ دروازهٔ main با --fix اصلاح نشد — docs/ci-guard.md'
      : '• دروازهٔ main روشن نیست — docs/ci-guard.md';
  }
  return FIX
    ? '• --fix انجام نشد: وضعیتِ دروازه نادانسته/دسترسی Administration لازم است'
    : '• وضعیتِ دروازه نادانسته (توکن دسترسیِ Administration ندارد)';
};

const main = async () => {
  const repo = slug();
  if (!repo) {
    console.log('• مخزن پیدا نشد (نه GITHUB_REPOSITORY نه remote) — بررسی نشد.');
    process.exitCode = 0;
    return;
  }

  let result;
  try {
    result = await inspect();
    if (FIX) result = await applyFix(result);
  } catch (error) {
    result = {
      state: 'unknown',
      source: '—',
      contexts: [],
      error: error?.message ?? 'unknown error',
    };
  }

  if (SUMMARY) {
    console.log(summaryFor(result));
    process.exitCode = exitCodeFor(result);
    return;
  }

  console.log(`مخزن: ${repo} · شاخه: ${BRANCH}`);

  if (result.state === 'ok') {
    console.log(`منبع: ${result.source}`);
    console.log(`چک‌های اجباری: ${result.contexts.join(' · ') || '—'}`);
    if (result.fixed) {
      console.log('\n✓ --fix انجام شد: چکِ «check» به تنظیماتِ دروازه اضافه شد.');
    } else if (FIX) {
      console.log('\n✓ دروازه از قبل روشن است؛ --fix هیچ تغییری نداد.');
    } else {
      console.log('\n✓ دروازه روشن است: تا سبز نشدنِ «check»، دکمهٔ مرج باز نمی‌شود.');
    }
    process.exitCode = 0;
    return;
  }

  if (result.state === 'off') {
    console.log(`منبع: ${result.source}`);
    console.log(`چک‌های اجباری: ${result.contexts.join(' · ') || '—'}`);
    if (FIX) {
      console.log('\n• --fix انجام نشد: دروازه هنوز روشن نیست.');
      if (result.fixError) console.log(`  ${result.fixError}`);
      console.log('  با توکنِ صاحبِ مخزن و دسترسیِ Administration دوباره اجرا کن.');
    } else {
      console.log('\n• دروازه روشن نیست: «check» در فهرستِ اجباری‌های main نیست.');
      console.log('  چهار قدم: docs/ci-guard.md → Settings → Branches → Add rule → Require status checks.');
    }
    process.exitCode = exitCodeFor(result);
    return;
  }

  const reason = result.status
    ? `API کدِ ${result.status} داد`
    : `شبکه در دسترس نیست (${result.error ?? 'fetch failed'})`;
  console.log(`\n• نادانسته — ${reason}.`);
  console.log('  توکنِ خودکارِ گیت‌هاب و توکنِ برنامه‌ها دسترسیِ «Administration» ندارند،');
  console.log('  پس این بررسی فقط با توکنِ خودِ صاحبِ مخزن جواب می‌دهد:');
  console.log('    GH_TOKEN=$(gh auth token) npm run ci:guard');
  if (FIX) {
    console.log('  --fix هم بدونِ آن دسترسی تغییر واقعی نمی‌دهد؛ هیچ تنظیمی تغییر نکرد.');
  } else {
    console.log('  تنظیمِ خودِ دروازه هم کارِ دستیِ صاحبِ مخزن است: docs/ci-guard.md.');
  }
  process.exitCode = exitCodeFor(result);
};

const isMain = process.argv[1]
  && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) await main();

export {
  buildProtectionPayload,
  contextsOf,
  collectFromRulesets,
  exitCodeFor,
  inspectFixture,
  rulesetAppliesToMain,
  withRequiredCheck,
};
