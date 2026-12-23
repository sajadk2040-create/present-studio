/**
 * «دوبار کلیک روی کدام متن؟» (۲٫۳۱٫۰).
 *
 * ایرادِ کاربر: «با دوبار کلیک روی هر متن، تنها متنِ بالای عنوان باز شد».
 * دلیلش این بود که بعضی صحنه‌ها (مثلِ صحنهٔ عنوان) متنِ بزرگشان را با کدِ
 * مخصوصِ خودشان می‌کشند و ناحیهٔ کلیک ثبت نمی‌کنند؛ آن‌وقت `pickAt` خالی
 * برمی‌گشت و ویرایشگر به «متن‌های صحنه» می‌افتاد که اولین فیلدش «متنِ بالای
 * عنوان» است.
 *
 * این فایل همان تصمیم را (بدونِ مرورگر، پس آزمون‌پذیر) به یک تابع تبدیل
 * می‌کند: اگر روی بوم چیزی پیدا نشد، از **انتخابِ فعلی** و بعد از **جای کلیک**
 * حدس می‌زند کدام متن را باید باز کند؛ هیچ‌وقت بی‌دلیل به فیلدهای صحنه نمی‌افتد.
 */
export interface TextPick {
  id: string;
  ratio: number;
}

/** حداکثر فاصلهٔ عمودی که «بالای صحنه» حساب می‌شود (پیکسلِ بومِ ۱۶۰۰×۹۰۰) */
export const HEADER_PICK_Y = 300;

/** شناسه‌های لایه‌ای که خودشان متنِ قابلِ ویرایش دارند */
const TEXT_LAYER = /^(heading|subtitle|item-\d+)$/;

export function resolveTextHit(
  scene: { title?: string; subtitle?: string },
  pick: TextPick | null,
  clickY: number | null,
  selectedIds: readonly string[] = [],
): TextPick | null {
  if (pick && pick.id) return { id: pick.id, ratio: pick.ratio };

  /** ۱) همان لایه‌ای که کاربر قبلش انتخاب کرده بود */
  const selected = [...selectedIds].reverse().find((id) => TEXT_LAYER.test(id));
  if (selected) return { id: selected, ratio: 0.5 };

  const y = clickY ?? HEADER_PICK_Y;

  /** ۲) بالای قاب: عنوان */
  if (scene.title?.trim() && y <= HEADER_PICK_Y) return { id: 'heading', ratio: 0.5 };

  /** ۳) کمی پایین‌تر: زیرعنوان (اگر داشته باشد) */
  if (scene.subtitle?.trim() && y <= HEADER_PICK_Y + 90) {
    return { id: 'subtitle', ratio: 0.5 };
  }

  return null;
}
