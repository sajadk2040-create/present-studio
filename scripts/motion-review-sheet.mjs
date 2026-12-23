#!/usr/bin/env node
/**
 * ساختِ «برگهٔ بازبینیِ نمونه‌های موشن‌گرافیک» (۲٫۳٫۲).
 *
 * یک فایلِ مارک‌داون از خودِ `motionLibrary.ts` می‌سازد تا کاربر بتواند ۱۶ نمونه
 * را روی گوشی/مرورگر، کنارِ ویدیوی مرجعش، تیک بزند و نتیجه را در یک پیام بفرستد.
 * منبعِ حقیقت همان کتابخانه است، پس برگه هیچ‌وقت از کد جدا نمی‌شود.
 *
 * اجرا: npm run motion:sheet
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = 'docs/motion-review.md';

const REF_SHEETS = [
  ['docs/refs/all-41-thumbs.jpg', 'تامبنیلِ همهٔ ۴۱ ویدیو'],
  ['docs/refs/group-a-06-20-21-23.jpg', 'گروه A: ۰۶، ۲۰، ۲۱، ۲۳'],
  ['docs/refs/group-b-25-26-29-37.jpg', 'گروه B: ۲۵، ۲۶، ۲۹، ۳۷'],
  ['docs/refs/group-c-09-31-02-12.jpg', 'گروه C: ۰۹، ۳۱، ۰۲، ۱۲'],
  ['docs/refs/group-d-32-35-30-08.jpg', 'گروه D: ۳۲، ۳۵، ۳۰، ۰۸'],
  ['docs/refs/group-e-03-10-16-37.jpg', 'گروه E: ۰۳، ۱۰، ۱۶، ۳۷'],
  ['docs/refs/group-f-19-24-39-13.jpg', 'گروه F: ۱۹، ۲۴، ۳۹، ۱۳'],
];

const dir = await mkdtemp(path.join(tmpdir(), 'motion-sheet-'));
const outfile = path.join(dir, 'bundle.mjs');
const entry = path.join(dir, 'entry.ts');
await writeFile(
  entry,
  [
    `export * from ${JSON.stringify(path.resolve('src/lib/presets.ts'))};`,
    `export * from ${JSON.stringify(path.resolve('src/lib/motionLibrary.ts'))};`,
  ].join('\n'),
);
await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const { MOTION_EXAMPLES } = await import(pathToFileURL(outfile).href);
await rm(dir, { recursive: true, force: true });

const CONF = { confirmed: 'قطعی', likely: 'احتمالی' };
const shapeLabel = { vert: '۹:۱۶', square: '۱:۱', wide: '۱۶:۹' };

const rows = MOTION_EXAMPLES.map((example, index) => {
  const num = String(index + 1).padStart(2, '0');
  const conf = example.pin ? CONF[example.match] ?? 'قطعی' : 'بی‌پین';
  const pin = example.pin ? `[${example.pin.replace('https://pin.it/', '')}](${example.pin})` : '—';
  return `| ${num} | ${example.name} | \`${example.video}\` | ${pin} | ${conf} | ${shapeLabel[example.shape]} |`;
}).join('\n');

const checklist = MOTION_EXAMPLES.map((example, index) => {
  const num = String(index + 1).padStart(2, '0');
  return [
    `### ${num}. ${example.name}`,
    '',
    `- ویدیو: \`${example.video}\``,
    `- پین: ${example.pin ? example.pin : '— (تأیید نشده)'}`,
    `- قطعیت: ${example.pin ? CONF[example.match] ?? 'قطعی' : 'بی‌پین'}`,
    `- ظاهر (آنچه من دیدم): ${example.look}`,
    `- امکانات ساخت: ${example.capabilities.join(' · ')}`,
    '',
    '- [ ] ظاهر در پنل به ویدیو می‌خورد',
    '- [ ] نگاشت به پین درست است',
    '- [ ] کاربرد/امکانات ساخت کامل است',
    '',
  ].join('\n');
}).join('\n');

const md = `# برگهٔ بازبینیِ نمونه‌های موشن‌گرافیک

این برگه از خودِ \`src/lib/motionLibrary.ts\` ساخته می‌شود (\`npm run motion:sheet\`)، پس
همیشه با کد یکی است. برای بازبینی لازم نیست برنامه‌نویس باشی؛ سه راه داری:

**۱) در خودِ برنامه (سریع‌ترین):** پیش‌نمایش را باز کن → «قالب‌های آماده» → دستهٔ
«موشن‌گرافیک». ۱۶ کارت هست؛ هر کارت نامِ ویدیوی مرجع، «ظاهر»، «کاربرد»، چیپ‌های
«امکانات ساخت» و «لازم است» را نشان می‌دهد. روی کارت بزن تا صحنه‌ها درج شوند، بعد
پخش کن و با همان ویدیو مقایسه کن.

**۲) برگه‌های فریم (شاهدِ چشمیِ من):** در \`docs/refs/\` — هر برگ، چهار ویدیو با چهار
فریم. همان چیزی است که من دیدم:

${REF_SHEETS.map(([file, label]) => `- ${label}: \`${file}\``).join('\n')}

**۳) ویدیوهای اصلی:** در پوشهٔ خودت (\`C:\\Users\\user\\Downloads\\ref\`) یا در برنچِ
\`refs-videos\` روی گیت‌هاب، پوشهٔ \`refs/\` (فایل‌های mp4 در مرورگر پخش می‌شوند).

---

## فهرستِ کوتاه

| # | نمونه | ویدیو | پین | قطعیت | نسبت |
|---|---|---|---|---|---|
${rows}

---

## چه چیزی را تیک بزن

برای هر نمونه سه چیز را نگاه کن:

1. **ظاهر**: پس‌زمینه، رنگ، تایپ و ترکیب‌بندی همان است که در ویدیو می‌بینی؟
2. **نگاشت**: این ویدیو واقعاً همان پینی است که در ستونِ «پین» نوشته شده؟
3. **امکانات ساخت**: چیزهایی که فهرست شده، همان چیزهایی است که برای ساختنش لازم است؟

## چطور جواب بده

لازم نیست جمله بنویسی؛ همین کوتاه کافی است:

\`\`\`
۰۱ ✔ ۰۲ ✔ ۰۳ ✖ (این ۳۱ است نه ۰۲) ۰۴ ✔ …
احتمالی‌ها: ۱۲ ✖ ۱۳ ✔ ۱۴ ✔ ۱۵ ✖
\`\`\`

بعد من همان‌ها را درست می‌کنم، برچسبِ «احتمالی» را برمی‌دارم یا جابه‌جا می‌کنم، و
دوباره با آزمون‌ها کامیت می‌کنم.

---

## جزئیاتِ هر نمونه

${checklist}
`;

await writeFile(OUT, md, 'utf8');
console.log(`نوشته شد: ${OUT} — ${MOTION_EXAMPLES.length} نمونه`);
