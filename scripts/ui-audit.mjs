#!/usr/bin/env node
/**
 * بازرسی یکدستی رابط (از ۱٫۸۹٫۰).
 *
 * فقط CSS را می‌خواند و بیرون از مرورگر اجرا می‌شود:
 *  - اندازه‌ی متن‌ها باید عدد صحیح و روی مقیاس باشد (۹٫۵/۱۰٫۵/۱۱٫۵ ممنوع)
 *  - شعاع گوشه‌ها روی مقیاس باشد
 *  - کلاس‌هایی که :hover دارند، حالت :disabled هم داشته باشند
 *  - رنگ سرخود (هگز) بیرون از :root فقط گزارش می‌شود
 *
 * اجرا: npm run ui:audit
 */
import { readFileSync } from 'node:fs';

const CSS_PATH = 'src/styles.css';
const FONT_SCALE = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32];
const RADIUS_SCALE = ['4px', '6px', '8px', '10px', '12px', '14px', '16px', '18px', '99px', '999px', '50%'];

const raw = readFileSync(CSS_PATH, 'utf8');
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

/** بلوک‌های قاعده: انتخابگر + بدنه */
const rules = [];
const re = /([^{}@]+)\{([^{}]*)\}/g;
let match;
while ((match = re.exec(css)) !== null) {
  rules.push({ selector: match[1].trim(), body: match[2] });
}

/** توکن‌های :root را می‌خوانیم تا var(--fs-sm) هم به اندازه‌ی واقعی برگردد */
const tokens = new Map();
const rootBlock = /:root\s*\{([\s\S]*?)\}/.exec(css);
if (rootBlock) {
  for (const decl of rootBlock[1].split(';')) {
    const [name, ...rest] = decl.split(':');
    if (!name || !rest.length) continue;
    tokens.set(name.trim(), rest.join(':').trim());
  }
}
const resolve = (value) => {
  const viaVar = /^var\((--[\w-]+)\)$/.exec(value.trim());
  return viaVar && tokens.has(viaVar[1]) ? tokens.get(viaVar[1]) : value.trim();
};

const problems = [];
const notes = [];
const seen = new Map();

for (const rule of rules) {
  for (const decl of rule.body.split(';')) {
    const [propRaw, ...rest] = decl.split(':');
    if (!rest.length) continue;
    const prop = propRaw.trim();
    const value = rest.join(':').trim();
    if (!prop || !value) continue;

    if (prop === 'font-size') {
      const px = /^(\d+(?:\.\d+)?)px$/.exec(resolve(value));
      if (px) {
        const size = Number(px[1]);
        if (!Number.isInteger(size) || !FONT_SCALE.includes(size)) {
          problems.push(`اندازه‌ی متن خارج از مقیاس: ${value} — ${rule.selector}`);
        }
        seen.set(`font-${size}`, (seen.get(`font-${size}`) ?? 0) + 1);
      }
    }

    if (prop === 'border-radius') {
      const parts = resolve(value).split(/\s+/).filter(Boolean);
      for (const part of parts) {
        if (/^0$|^inherit$|^var\(/.test(part)) continue;
        if (!RADIUS_SCALE.includes(part)) {
          problems.push(`شعاع گوشه خارج از مقیاس: ${part} — ${rule.selector}`);
        }
      }
    }

    if (/^#[0-9a-fA-F]{3,8}$/.test(value) && !/^:root/.test(rule.selector)) {
      notes.push(`رنگ سرخود ${value} در ${rule.selector}`);
    }
  }
}

/** هر کلاسی که hover دارد باید disabled هم داشته باشد */
const hoverClasses = new Set();
const disabledClasses = new Set();
for (const rule of rules) {
  const targets = rule.selector.split(',').map((part) => part.trim());
  for (const target of targets) {
    const cls = /\.([a-zA-Z][\w-]*)/.exec(target);
    if (!cls) continue;
    if (/:hover\b/.test(target)) hoverClasses.add(cls[1]);
    if (/:disabled\b/.test(target)) disabledClasses.add(cls[1]);
  }
}
for (const cls of [...hoverClasses].sort()) {
  if (!disabledClasses.has(cls)) notes.push(`.${cls} حالت :hover دارد ولی :disabled ندارد`);
}

const fontSizes = [...seen.keys()]
  .filter((key) => key.startsWith('font-'))
  .map((key) => Number(key.slice(5)))
  .sort((a, b) => a - b);

console.log(`فایل: ${CSS_PATH} — ${rules.length} قاعده`);
console.log(`اندازه‌های متن: ${fontSizes.map((size) => `${size}px`).join('، ')} (${fontSizes.length})`);
console.log(`یادداشت‌ها: ${notes.length}`);
for (const note of notes.slice(0, 12)) console.log(`  · ${note}`);
if (notes.length > 12) console.log(`  · … و ${notes.length - 12} مورد دیگر`);
console.log(`ایرادها: ${problems.length}`);
for (const problem of problems.slice(0, 20)) console.log(`  ✗ ${problem}`);
if (problems.length > 20) console.log(`  ✗ … و ${problems.length - 20} مورد دیگر`);

if (problems.length) {
  console.log('\nنتیجه: ایراد ساختاری دارد (اندازه‌ها باید روی مقیاس باشند).');
  process.exitCode = 1;
} else {
  console.log('\nنتیجه: همه‌ی اندازه‌ها روی مقیاس‌اند.');
}
