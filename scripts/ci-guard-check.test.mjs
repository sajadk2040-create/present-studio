import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  buildProtectionPayload,
  contextsOf,
  collectFromRulesets,
  rulesetAppliesToMain,
  withRequiredCheck,
} from './ci-guard-check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCRIPT = join(ROOT, 'scripts', 'ci-guard-check.mjs');

const runFixture = (data, ...args) => {
  const directory = mkdtempSync(join(tmpdir(), 'present-studio-ci-guard-'));
  const fixture = join(directory, 'fixture.json');
  writeFileSync(fixture, JSON.stringify(data));
  try {
    return spawnSync(
      process.execPath,
      [SCRIPT, `--fixture=${fixture}`, ...args],
      {
        cwd: ROOT,
        encoding: 'utf8',
        env: {
          ...process.env,
          GITHUB_REPOSITORY: 'sajadk2040-create/present-studio',
          GH_TOKEN: 'offline-test-token',
        },
      },
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

test('contextsOf می‌خواند contexts و checks را در پاسخِ branch protection', () => {
  assert.deepEqual(
    contextsOf({ contexts: ['build'], checks: [{ context: 'check' }, { context: 'build' }] }),
    ['build', 'check'],
  );
  assert.deepEqual(
    contextsOf({ required_status_checks: { strict: false, contexts: ['check'] } }),
    ['check'],
  );
});

test('rulesetِ branchِ دیگر، چکِ main را اجباری نمی‌کند', () => {
  const release = {
    id: 2,
    target: 'branch',
    enforcement: 'active',
    conditions: [{
      kind: 'branch',
      matchers: [{ operator: 'starts_with', pattern: 'release/' }],
    }],
    rules: [{
      type: 'required_status_checks',
      parameters: { required_status_checks: [{ context: 'check' }] },
    }],
  };
  assert.equal(rulesetAppliesToMain(release), false);
  assert.equal(collectFromRulesets([release]).seenRuleset, false);

  const main = {
    ...release,
    id: 1,
    conditions: [{
      kind: 'branch',
      matchers: [{ operator: 'starts_with', pattern: 'main' }],
    }],
  };
  assert.equal(rulesetAppliesToMain(main), true);
  assert.deepEqual(collectFromRulesets([main]).contexts, ['check']);
});

test('payloadِ --fix چک را اضافه می‌کند ولی تنظیماتِ موجود را حفظ می‌کند', () => {
  const payload = buildProtectionPayload(
    {
      required_status_checks: { strict: true, contexts: ['build'] },
      enforce_admins: { enabled: true },
      required_pull_request_reviews: {
        required_approving_reviews: 2,
        url: 'https://api.github.com/read-only',
        dismissal_restrictions: { users: ['octocat'], users_url: 'https://api.github.com/read-only' },
      },
      restrictions: { users: ['octocat'], users_url: 'https://api.github.com/read-only' },
      allow_force_pushes: true,
    },
    ['build', 'check'],
  );
  assert.deepEqual(payload.required_status_checks, {
    strict: true,
    contexts: ['build', 'check'],
  });
  assert.deepEqual(payload.enforce_admins, { enabled: true });
  assert.equal(payload.required_pull_request_reviews.required_approving_reviews, 2);
  assert.equal(payload.required_pull_request_reviews.url, undefined);
  assert.deepEqual(payload.required_pull_request_reviews.dismissal_restrictions, {
    users: ['octocat'],
  });
  assert.deepEqual(payload.restrictions, { users: ['octocat'] });
  assert.equal(payload.allow_force_pushes, true);
  const minimal = buildProtectionPayload({}, ['check']);
  assert.equal(Object.hasOwn(minimal, 'allow_fork_syncing'), false);
  assert.deepEqual(minimal.required_status_checks.contexts, ['check']);
});

test('withRequiredCheck چک را یک‌بار اضافه می‌کند', () => {
  const ruleset = {
    rules: [{
      type: 'required_status_checks',
      parameters: { required_status_checks: [{ context: 'build', app_id: 7 }] },
    }],
  };
  const once = withRequiredCheck(ruleset);
  const twice = withRequiredCheck(once);
  assert.deepEqual(once.rules[0].parameters.required_status_checks, [
    { context: 'build', app_id: 7 },
    { context: 'check' },
  ]);
  assert.equal(twice.rules[0].parameters.required_status_checks.length, 2);
});

test('--fix با fixture آفلاین موفق می‌شود', () => {
  const result = runFixture({ protection: { contexts: ['build'] } }, '--fix');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--fix انجام شد/);
  assert.match(result.stdout, /build · check/);
});

test('--fix اگر دروازه از قبل روشن باشد، نوشتن را شبیه‌سازی نمی‌کند', () => {
  const result = runFixture(
    { protection: { contexts: ['check'] }, fix: { status: 403 } },
    '--fix',
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /از قبل روشن است/);
});

test('--fix شکستِ دسترسی را بدون stack و با کدِ ۲ گزارش می‌دهد', () => {
  const result = runFixture(
    { protection: { contexts: [] }, fix: { status: 403, message: 'denied' } },
    '--fix',
  );
  assert.equal(result.status, 2);
  assert.match(result.stdout, /نادانسته/);
  assert.doesNotMatch(result.stderr, /\n\s+at /);
});

test('--fix rulesetِ مربوط به main را در fixture اصلاح می‌کند', () => {
  const result = runFixture({
    rulesets: [{
      id: 9,
      name: 'main guard',
      target: 'branch',
      enforcement: 'active',
      conditions: [{
        kind: 'branch',
        matchers: [{ operator: 'starts_with', pattern: 'main' }],
      }],
      rules: [{
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'build' }] },
      }],
    }],
  }, '--fix');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /منبع: ruleset/);
  assert.match(result.stdout, /build · check/);
});

test('--fix اگر محافظی نباشد، branch protectionِ کمینه را شبیه‌سازی می‌کند', () => {
  const result = runFixture({}, '--fix');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /منبع: branch protection/);
  assert.match(result.stdout, /چک‌های اجباری: check/);
});

test('--strict کدهای خروجِ off و unknown را حفظ می‌کند', () => {
  const off = runFixture({ protection: { contexts: [] } }, '--strict');
  assert.equal(off.status, 1);
  const unknown = runFixture({ unknown: true, status: 403 }, '--strict');
  assert.equal(unknown.status, 2);
});
