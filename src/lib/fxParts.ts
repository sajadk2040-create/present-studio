/**
 * «قسمت‌های قابلِ انتخاب» برای پشتهٔ افکت (۲٫۱۱٫۰).
 *
 * ایرادِ کاربر: «هایلایت متن را نمی‌توانم انتخاب کنم» و «هر چیزی که روی صحنه
 * قرار دارد قابلِ انتخاب باشد تا این افکت‌ها رویش اعمال شود». تا ۲٫۱۰٫۰ کلیدها
 * فقط `scene`، `item:N` و `overlay:<id>` بودند؛ یعنی نوارِ هایلایت همیشه پشتِ
 * کلِ کادرِ کارت می‌نشست، نه پشتِ خودِ متن.
 *
 * این‌جا کلیدها یک لایه دقیق‌تر می‌شوند و هر کدام یک «قسمت» است:
 *
 *   scene          کلِ صحنه (کادرِ سرصفحه)
 *   heading        متنِ عنوانِ صحنه
 *   subtitle       متنِ زیرعنوانِ صحنه
 *   item:N         کارت/ردیف/ستونِ N (کادرش)
 *   item:N:title   متنِ عنوانِ همان کارت (برای هایلایتِ دقیقِ متن)
 *   overlay:<id>   المانِ رویدادی (کالاوت، حلقه، چت، تایمر…)
 *
 * همین فایل تنها منبعِ حقیقتِ این کلیدهاست: پنل آن را فهرست می‌کند، رندرر با
 * همان کلیدها نوار را می‌کشد و انتخابِ روی بوم با `stageTargetFromSelection`
 * به همین کلیدها ترجمه می‌شود. بدونِ مرورگر هم قابلِ آزمون است.
 */

export const SCENE_TEXT_PARTS = ['heading', 'subtitle'] as const;
export type SceneTextPart = (typeof SCENE_TEXT_PARTS)[number];

export const SCENE_TEXT_PART_LABELS: Record<SceneTextPart, string> = {
  heading: 'متنِ عنوان',
  subtitle: 'متنِ زیرعنوان',
};

/** کادرِ زیرنویس (۲٫۱۵٫۰): متنش از نریشن می‌آید، ولی استایل و افکتِ خودش را دارد */
export const CAPTION_PART = 'caption';

/** تصویر/رسانهٔ صحنه (۲٫۱۶٫۰) — تنظیماتش در `mediaStyle` است */
export const MEDIA_PART = 'media';

/**
 * کدام صحنه‌ها «متنِ عنوانِ آیتم» را جدا می‌کشند؟ فهرست (ردیف‌ها)، کارت‌های
 * شاخص/کشویی (۲٫۱۱٫۰) و ردیف‌های جدول (۲٫۱۲٫۰ — خانهٔ اولِ هر ردیف). بقیهٔ
 * انواع هنوز کادرِ خودِ آیتم را دارند تا گزینهٔ بی‌اثر در فهرست نیاید.
 */
export function supportsItemTitleText(kind: string): boolean {
  return kind === 'bullets' || kind === 'stats' || kind === 'table';
}

/** کلیدِ متنِ عنوانِ یک آیتم (کارت/ردیف/ستون) */
export function itemTitleKey(index: number): string {
  return `item:${index}:title`;
}

/** کلیدِ کادرِ یک آیتم */
export function itemKey(index: number): string {
  return `item:${index}`;
}

/** کلیدِ یک المانِ رویدادی */
export function overlayKey(id: string): string {
  return `overlay:${id}`;
}

const ITEM_RE = /^item:(\d+)$/;
const ITEM_TITLE_RE = /^item:(\d+):title$/;

/** آیا این کلید به متنِ یک آیتم اشاره می‌کند؟ (رندرر همین را می‌پرسد) */
export function isItemTitleKey(key: string): boolean {
  return ITEM_TITLE_RE.test(key);
}

/** برچسبِ فارسیِ هر کلید، برای فهرستِ پنل و پیام‌ها */
export function fxTargetLabel(key: string): string {
  if (key === 'scene') return 'کلِ صحنه';
  if (key === CAPTION_PART) return 'کادرِ زیرنویس';
  if (key === MEDIA_PART) return 'تصویرِ صحنه';
  if (key === 'heading') return 'متنِ عنوان';
  if (key === 'subtitle') return 'متنِ زیرعنوان';
  const item = ITEM_RE.exec(key);
  if (item) return `کارتِ ${Number(item[1]) + 1}`;
  const title = ITEM_TITLE_RE.exec(key);
  if (title) return `عنوانِ کارتِ ${Number(title[1]) + 1}`;
  if (key.startsWith('overlay:')) return 'المانِ رویدادی';
  return key;
}

/**
 * شناسه‌ی انتخابِ روی بوم (`renderer.hitTest`) را به کلیدِ قسمت تبدیل می‌کند.
 * `item-3` (لایهٔ کارت) → `item:3`؛ عنوان/زیرعنوان همان می‌مانند؛ بقیه null.
 */
export function stageTargetFromSelection(id: string | null | undefined): string | null {
  if (!id) return null;
  if (id === 'scene' || id === 'heading' || id === 'subtitle') return id;
  const item = /^item-(\d+)$/.exec(id);
  if (item) return itemKey(Number(item[1]));
  if (id.startsWith('overlay:')) return id;
  return null;
}

/**
 * گروهِ نمایشیِ هر کلید در پنل. «متن‌ها» از ۲٫۱۱٫۰ اضافه شد تا کاربر ببیند
 * هایلایت روی متن هم می‌نشیند، نه فقط پشتِ کادرِ کارت.
 */
export type FxTargetGroup = 'scene' | 'text' | 'item' | 'overlay' | 'media';

export function fxTargetGroup(key: string): FxTargetGroup {
  if (key === 'scene') return 'scene';
  if (key === CAPTION_PART) return 'text';
  if (key === MEDIA_PART) return 'media';
  if (key === 'heading' || key === 'subtitle' || isItemTitleKey(key)) return 'text';
  if (key.startsWith('overlay:')) return 'overlay';
  return 'item';
}
