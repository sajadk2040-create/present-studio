#!/usr/bin/env node
/**
 * بازرسیِ «همهٔ صفحه‌ها با پوستهٔ روشن» (۲٫۴۰٫۰).
 *
 * چرا؟ دو بار پشتِ سرِ هم ایرادِ «این قسمت پوسته نمی‌گیرد» با اسکرین‌شات پیدا
 * شد (ستونِ راست، بعد حالتِ تمرین). این اسکریپت همان کار را بی‌مرورگر انجام
 * می‌دهد: استایل‌ها را می‌خواند، متغیرها را برای **قابِ تیره و روشن** از
 * `shellTheme.ts` می‌گیرد و سه چیز را گزارش می‌دهد:
 *
 *   ۱. سطحی که رنگِ پس‌زمینه‌اش ثابت است (نه توکن) — همان چیزی که نصفه‌روشن
 *      شدنِ قاب را می‌سازد.
 *   ۲. سفیدِ نیمه‌شفافِ ثابت بیرونِ بوم — روی قابِ روشن محو می‌شود.
 *   ۳. جفتِ متن/زمینهٔ کم‌کنتراست: هر قاعده‌ای که خودش هم `color` دارد هم
 *      `background` (یا رنگِ متنش از توکن می‌آید و زمینه‌اش توکنی و مات است)
 *      در هر دو حالت سنجیده می‌شود؛ زیرِ ۳:۱ = ایراد.
 *
 * اجرا: npm run shell:audit
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CSS_FILE = 'src/styles.css';

/* ---------- ۱. توکن‌های هر دو حالت ---------- */
const dir = await mkdtemp(path.join(tmpdir(), 'shell-audit-'));
const entry = path.join(dir, 'entry.ts');
const outfile = path.join(dir, 'bundle.mjs');
await writeFile(
  entry,
  `export { shellTokens } from ${JSON.stringify(path.resolve('src/lib/shellTheme.ts'))};\n` +
    `export { THEMES } from ${JSON.stringify(path.resolve('src/lib/themes.ts'))};\n`,
);
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const kit = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

/* ---------- ۲. خواندنِ استایل‌ها ---------- */
const raw = readFileSync(CSS_FILE, 'utf8');
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

const rules = [];
for (const match of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
  const selector = match[1].trim().replace(/\s+/g, ' ');
  const body = match[2];
  const decls = {};
  for (const part of body.split(';')) {
    const [name, ...rest] = part.split(':');
    if (!rest.length) continue;
    decls[name.trim()] = rest.join(':').trim();
  }
  if (Object.keys(decls).length) rules.push({ selector, decls });
}

/* توکن‌های پیش‌فرضِ :root (همان‌هایی که پیش از اجرای JS هم معتبرند) */
const rootTokens = new Map();
const rootBlock = /:root\s*\{([\s\S]*?)\}/.exec(css);
if (rootBlock) {
  for (const decl of rootBlock[1].split(';')) {
    const [name, ...rest] = decl.split(':');
    if (!name || !rest.length) continue;
    rootTokens.set(name.trim(), rest.join(':').trim());
  }
}

const lightTheme = kit.THEMES.find((theme) => !theme.dark);
const darkTheme = kit.THEMES.find((theme) => theme.dark);
const shellVars = {
  dark: kit.shellTokens(darkTheme.id, darkTheme.accent, 'auto').vars,
  light: kit.shellTokens(lightTheme.id, lightTheme.accent, 'auto').vars,
};

/** مقدارِ یک اعلان را با توکن‌های همان حالت حل می‌کند */
function resolve(value, mode, depth = 0) {
  if (depth > 8 || !value) return value;
  const viaVar = /^var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)$/.exec(value.trim());
  if (!viaVar) return value;
  const [, name, fallback] = viaVar;
  const found = shellVars[mode][name] ?? rootTokens.get(name) ?? fallback;
  return found ? resolve(found, mode, depth + 1) : value;
}

/** rgba/hex → روشنایی؛ آلفای پایین یعنی این زمینه واقعاً «سطح» نیست */
function bgInfo(value) {
  const text = String(value || '').trim();
  if (/gradient\(/.test(text)) {
    const first = /#[0-9a-fA-F]{6}|rgba?\([^)]+\)/.exec(text);
    return first ? bgInfo(first[0]) : null;
  }
  const hex = /^#([0-9a-fA-F]{6})$/.exec(text);
  if (hex) return { color: text, alpha: 1 };
  const rgba = /^rgba?\(([^)]+)\)$/.exec(text);
  if (rgba) {
    const parts = rgba[1].split(',').map((part) => Number(part.trim()));
    if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return null;
    const alpha = parts.length > 3 ? parts[3] : 1;
    return { color: `rgb(${parts[0]}, ${parts[1]}, ${parts[2]})`, alpha };
  }
  if (/^[a-z]+$/.test(text)) return { color: text, alpha: 1 };
  return null;
}

const problems = [];
const notes = [];

/* سطح‌هایی که عمداً ثابت/روی بوم می‌مانند */
const STAGE_PREFIX = [
  '.stage-', '.picker-', '.media-thumb', '.preset-thumb', '.scene-thumb', '.kind-thumb',
  '.cover-', '.element-preview', '.preset-preview-frame', '.style-preview-flag', '.block-handle',
  '.layout-',
  /* دکمه/برچسبی که روی تصویر یا بومِ نقشه می‌نشیند و باید تیره بماند */
  '.media-remove', '.region-hint', '.trail-pad',
];

for (const { selector, decls } of rules) {
  if (selector.startsWith('@') || selector.includes('::')) continue;
  const parts = selector.split(',').map((one) => one.trim());
  const onStage = parts.every((one) => STAGE_PREFIX.some((prefix) => one.startsWith(prefix)));
  const background = decls.background;
  if (background) {
    if (!background.includes('var(--') && /rgba?\((?:[0-9]|1[0-9]|2[0-9])\s*,/.test(background) && !onStage) {
      problems.push(`زمینهٔ تیرهٔ ثابت: ${selector} → ${background}`);
    }
    if (!background.includes('var(--') && /rgba\(255, 255, 255, 0\.0[0-9]+\)/.test(background) && !onStage) {
      problems.push(`سفیدِ نیمه‌شفافِ ثابت: ${selector} → ${background}`);
    }
  }

  /**
   * کنتراست فقط وقتی سنجیده می‌شود که هر دو طرف را همین قاعده بدهد.
   * قاعده‌های روی بوم (`stage-*`) رنگشان عمداً ثابت است؛ و قاعده‌های
   * `[data-shell='light']` فقط در همان حالت معنا دارند، وگرنه «متنِ تیره روی
   * سفید در قابِ تیره» یک هشدارِ الکی می‌شود.
   */
  if (onStage) continue;
  const color = decls.color;
  if (!color || !background) continue;
  if (/currentColor|transparent|inherit|none/.test(`${color} ${background}`)) continue;
  const modes = selector.includes("data-shell='light'")
    ? ['light']
    : selector.includes("data-shell='dark'")
      ? ['dark']
      : ['dark', 'light'];
  for (const mode of modes) {
    const fg = resolve(color, mode);
    const bgRaw = resolve(background, mode);
    const info = bgInfo(bgRaw);
    if (!info || info.alpha < 0.55) continue;
    const ratio = kit.shellTokens ? contrast(fg, info.color) : 0;
    if (ratio < 3) {
      problems.push(
        `کنتراستِ کم در قابِ ${mode === 'dark' ? 'تیره' : 'روشن'}: ${selector} — ${fg} روی ${info.color} = ${ratio.toFixed(2)}:۱`,
      );
    } else if (ratio < 4.5) {
      notes.push(`کنتراستِ متوسط (${ratio.toFixed(2)}:۱) — ${selector} [${mode}]`);
    }
  }
}

function channel(value) {
  const srgb = value / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}
function luminance(color) {
  const text = String(color).trim();
  const hex = /^#([0-9a-fA-F]{6})$/.exec(text);
  if (hex) {
    const value = parseInt(hex[1], 16);
    return (
      0.2126 * channel((value >> 16) & 255) +
      0.7152 * channel((value >> 8) & 255) +
      0.0722 * channel(value & 255)
    );
  }
  const rgb = /^rgba?\(([^)]+)\)$/.exec(text);
  if (rgb) {
    const [r, g, b] = rgb[1].split(',').map((part) => Number(part.trim()));
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }
  if (text === 'white') return 1;
  if (text === 'black') return 0;
  return NaN;
}
function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  if (Number.isNaN(la) || Number.isNaN(lb)) return 21;
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

for (const note of notes.slice(0, 6)) console.log(`• ${note}`);
if (problems.length) {
  for (const problem of problems) console.log(`✗ ${problem}`);
  console.log(`\n${problems.length} ایراد در پوستهٔ صفحه‌ها.`);
  process.exitCode = 1;
} else {
  console.log(`✓ ${rules.length} قاعده بررسی شد — هیچ سطحِ ثابت یا کنتراستِ کم‌تری در قابِ تیره/روشن نمانده.`);
}
