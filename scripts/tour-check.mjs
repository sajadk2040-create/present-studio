#!/usr/bin/env node
/**
 * بررسی پروژه‌ی نمایشی «تور امکانات» (از ۱٫۹۰٫۰).
 *
 * فایل `docs/demo-panel-tour.json` را می‌خواند و بی‌نیاز از مرورگر می‌گوید
 * کدام قابلیت در آن هست و کدام جا افتاده است. با این کار «تور» خودش آزمون
 * پذیرش هم دارد: اگر روزی فیلدی از نرمال‌سازی حذف شود، همین اسکریپت قرمز
 * می‌شود.
 *
 * اجرا: npm run tour:check
 */
import { readFileSync } from 'node:fs';

const FILE = 'docs/demo-panel-tour.json';
const KINDS = [
  'title', 'map', 'focus', 'highlight', 'gallery', 'chart', 'bullets', 'stats',
  'quote', 'social', 'trail', 'report', 'table', 'newspaper', 'clip', 'spatial', 'org',
];

const project = JSON.parse(readFileSync(FILE, 'utf8'));
// همان تور در گالری قالب‌ها از public خوانده می‌شود؛ دو نسخه نباید از هم جدا شوند.
const PUBLIC_FILE = 'public/tour-17.json';
const publicCopy = JSON.parse(readFileSync(PUBLIC_FILE, 'utf8'));
const scenes = Array.isArray(project.scenes) ? project.scenes : [];
const kinds = scenes.map((scene) => scene.kind);
const missing = KINDS.filter((kind) => !kinds.includes(kind));

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });

add('همه‌ی ۱۷ نوع صحنه هست', missing.length === 0, missing.length ? `نبود: ${missing.join('، ')}` : '');
add('ترتیب صحنه‌ها یکتاست', new Set(scenes.map((scene) => scene.id)).size === scenes.length);
add('نشانگرها ذخیره شده‌اند', (project.markers ?? []).length >= 3, `${(project.markers ?? []).length} نشانگر`);
add(
  'ناحیه‌ی تکرار معتبر است',
  Boolean(project.loop) && project.loop.end > project.loop.start,
  project.loop ? `${project.loop.start} تا ${project.loop.end}` : 'ندارد',
);
add('شبکه‌ی ضرب روشن است', Boolean(project.beats?.enabled));
add('زیرنویس رنگی و ایموجی', Boolean(project.caption?.colorize) && Boolean(project.caption?.autoEmoji));

const animated = scenes.filter((scene) => scene.enter || scene.exit);
add('انیمیشن ورود/خروج صحنه', animated.length >= 1, animated.map((scene) => `${scene.kind}:${scene.enter ?? '-'}/${scene.exit ?? '-'}`).join('، '));

const locked = scenes.filter((scene) => Array.isArray(scene.layout?.locked) && scene.layout.locked.length);
add('قفل لایه‌ی چیدمان', locked.length >= 1, locked.map((scene) => `${scene.kind}:${scene.layout.locked.join('+')}`).join('، '));

const clip = scenes.find((scene) => scene.kind === 'clip');
add('کلیپ با جمله‌های زمان‌دار', Boolean(clip?.clip?.cues?.length), `${clip?.clip?.cues?.length ?? 0} جمله`);
add('هایلایت کلمه‌به‌کلمه', Boolean(clip?.clip?.karaoke));

const spatial = scenes.find((scene) => scene.kind === 'spatial');
add('فضای سه‌بعدی در حالت استک', spatial?.spatial?.layout === 'stack', `آیتم‌ها: ${spatial?.spatial?.items?.length ?? 0}`);
add('فاصله‌ی لایه‌های استک تنظیم شده', Number(spatial?.spatial?.stackGap) > 0, String(spatial?.spatial?.stackGap ?? '-'));

const gallery = scenes.find((scene) => scene.kind === 'gallery');
add('گالری تصویر دارد', (gallery?.gallery?.mediaIds ?? []).length >= 2, `${gallery?.gallery?.mediaIds?.length ?? 0} قاب`);

const media = Array.isArray(project.media) ? project.media : [];
add('کتابخانه‌ی رسانه پر است', media.length >= 2, `${media.length} فایل`);
add(
  'همه‌ی تصاویر به کتابخانه وصل‌اند',
  scenes.every((scene) => {
    const ids = [
      ...(scene.gallery?.mediaIds ?? []),
      scene.social?.imageId,
      scene.newspaper?.imageId,
      ...(scene.trail?.images ?? []),
      ...(scene.spatial?.items ?? []).map((item) => item.mediaId),
    ].filter(Boolean);
    return ids.every((id) => media.some((item) => item.id === id));
  }),
);

// تایم‌لاین لایه‌ها (۱٫۹۹٫۰): حداقل یک صحنه باید زمان دستی آیتم داشته باشد
const timed = scenes.filter(
  (scene) => Array.isArray(scene.itemTiming) && scene.itemTiming.some((entry) => typeof entry === 'number'),
);
add(
  'زمان دستی آیتم‌ها در تور ثبت شده',
  timed.length >= 1,
  timed.map((scene) => `${scene.kind}:${JSON.stringify(scene.itemTiming)}`).join('، '),
);

add(
  'نسخه‌ی public با فایل مرجع یکی است',
  JSON.stringify(publicCopy) === JSON.stringify(project),
  PUBLIC_FILE,
);

const failed = checks.filter((check) => !check.ok);
for (const check of checks) {
  console.log(`${check.ok ? '✓' : '✗'} ${check.name}${check.detail ? ` — ${check.detail}` : ''}`);
}
console.log(`\nصحنه‌ها: ${scenes.length} · انواع: ${new Set(kinds).size}/${KINDS.length} · بررسی‌ها: ${checks.length - failed.length}/${checks.length}`);
if (failed.length) {
  console.log('نتیجه: تور ناقص است.');
  process.exitCode = 1;
} else {
  console.log('نتیجه: تور همه‌ی قابلیت‌های اصلی را پوشش می‌دهد.');
}
