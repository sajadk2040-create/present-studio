/**
 * «کدام تنظیمات به کدام صحنه مربوط است» (۲٫۰٫۹).
 *
 * ایراد کاربر: در پنلِ صحنه، تنظیماتی هم نشان داده می‌شد که در آن صحنه هیچ
 * جایگاهی نداشتند — مثلاً در «زوم روی محله» گزینه‌ی زومِ کارت‌ها، ترتیب اجرای
 * اجزا و انیمیشن ورود/خروج بود، در حالی که آن صحنه فقط یک دوربین است.
 *
 * این فایل یک جدول ساده و صریح است: برای هر نوع صحنه، «چه چیزهایی روی آن
 * اثر دارند». پنل فقط همان‌ها را می‌سازد تا کاربر گم نشود و تنظیمِ بی‌اثر
 * ذخیره نکند. اگر روزی صحنه‌ی تازه‌ای اضافه شد، فقط همین‌جا یک ردیف اضافه
 * می‌شود.
 */

import type { SceneKind } from '../types';

export interface SceneCaps {
  /** انیمیشن ورود و خروج (حرکت روی اجزا هنگام ورود/خروج صحنه) */
  enterExit: boolean;
  /** ترتیب اجرای اجزا (کدام جزء اول بیاید) */
  choreo: boolean;
  /** اسکرول/حرکت سینمایی محتوا */
  scroll: boolean;
  /** زوم کارت‌ها و نمایش کارت‌به‌کارت */
  cards: boolean;
  /** فوکس (محو کردن اطراف) */
  spotlight: boolean;
  /** افکت متن (ماشین‌تحریر) */
  textEffect: boolean;
  /** هایلایت عبارت با نشانگر رنگی */
  marker: boolean;
  /** توضیح یک‌خطی برای بالای پنل */
  note: string;
}

/** صحنه‌های دوربین‌محور: محتوای کارتی/متنی ندارند و حرکت را دوربین می‌سازد */
const CAMERA_KINDS: SceneKind[] = ['map', 'focus'];

/** صحنه‌هایی که کارت (یا فهرست کارتی) دارند */
const CARD_KINDS: SceneKind[] = [
  'bullets',
  'stats',
  'gallery',
  'chart',
  'social',
  'trail',
  'table',
  'spatial',
  'org',
  'report',
  'board',
];

/** صحنه‌هایی که متنِ قابلِ تایپ دارند */
const TEXT_KINDS: SceneKind[] = ['title', 'bullets', 'stats', 'quote'];

/** صحنه‌هایی که عبارت هایلایت در آن‌ها معنا دارد */
const MARKER_KINDS: SceneKind[] = ['title', 'quote', 'bullets', 'stats', 'highlight'];

/** صحنه‌هایی با چند جزء مستقل (برای «ترتیب اجرای اجزا») */
const CHOREO_KINDS: SceneKind[] = [
  'bullets',
  'stats',
  'gallery',
  'chart',
  'social',
  'trail',
  'table',
  'spatial',
  'org',
  'report',
  'board',
  'clip',
  'newspaper',
];

const NOTES: Partial<Record<SceneKind, string>> = {
  map: 'صحنه‌ی نقشه: حرکت و زوم را دوربین می‌سازد؛ تنظیمات کارت، فوکس و ورود/خروج روی آن اثری ندارد.',
  focus: 'صحنه‌ی دوربین: از نمای شهر تا سطح خیابان زوم می‌کند؛ کارت و ترتیب اجرا ندارد.',
  quote: 'نقل‌قول: متن و گوینده؛ حرکت ورود/خروج و هایلایت دارد، کارت ندارد.',
  title: 'صحنه‌ی عنوان: تیتر و پیش‌عنوان؛ بدون کارت و بدون ترتیب اجزا.',
  clip: 'کلیپ: ویدیو + عنوان؛ تنظیمات کارت روی آن اثری ندارد.',
  newspaper: 'روزنامه: چیدمان اختصاصی خودش را دارد؛ کارت و ترتیب اجرا ندارد.',
};

/**
 * توانایی‌های یک نوع صحنه. پیش‌فرض برای صحنه‌های کارتی است؛ هر چه خلافش
 * ثابت شود، همان‌جا خاموش می‌شود.
 */
export function sceneCaps(kind: SceneKind): SceneCaps {
  const camera = CAMERA_KINDS.includes(kind);
  const cards = CARD_KINDS.includes(kind);
  const caps: SceneCaps = {
    enterExit: !camera,
    choreo: !camera && CHOREO_KINDS.includes(kind),
    scroll: !camera,
    cards,
    spotlight: !camera,
    textEffect: TEXT_KINDS.includes(kind),
    marker: MARKER_KINDS.includes(kind),
    note: NOTES[kind] ?? '',
  };
  return caps;
}

/** آیا این صحنه اصلاً تنظیمات محتوایی (کارت/متن) دارد؟ */
export function hasContentSettings(kind: SceneKind): boolean {
  const caps = sceneCaps(kind);
  return caps.cards || caps.textEffect || caps.marker || caps.choreo;
}
