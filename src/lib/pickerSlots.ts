/**
 * اسلات‌های مبدأ/مقصد در پنجره‌ی انتخاب نقطه (۲٫۰٫۱۱).
 *
 * ایراد کاربر: «در مسیر محله‌ای تنها نقطه‌ی مبدأ قابل انتخاب است و انتخاب
 * نقطه‌ی دوم ممکن نیست.» ریشه در منطقِ افزودنِ نقطه بود: هر کلیک یک عضو تازه
 * به آرایه اضافه می‌کرد و با پر شدنِ آرایه، قدیمی‌ترین (مبدأ) حذف می‌شد. این
 * ماژول همان تصمیم را از UI جدا می‌کند تا مستقل آزمون‌پذیر باشد:
 *
 *  - `placeInSlot` مقدار را روی همان اسلاتی می‌نشاند که کاربر فعال کرده؛
 *  - `nextSlotAfterFill` پس از پرکردنِ یک اسلاتِ خالی، اسلاتِ خالیِ بعدی را
 *    فعال می‌کند (کلیک اول مبدأ، کلیک دوم مقصد)؛
 *  - `slotAfterClear` بعد از پاک‌کردن یک نقطه، اسلاتِ خالی را فعال می‌کند.
 */

/** مقدار را در اسلات می‌گذارد (جایگزینیِ همان اسلات، نه ساختنِ نقطه‌ی تازه) */
export function placeInSlot<T>(list: readonly T[], slot: number, value: T, max: number): T[] {
  const limit = Math.max(1, max);
  const index = Math.min(Math.max(0, slot), limit - 1);
  const next = list.slice(0, limit);
  if (index < next.length) next[index] = value;
  else next.push(value);
  return next;
}

/** اسلاتی که بعد از این کلیک فعال می‌ماند */
export function nextSlotAfterFill(filled: number, slot: number, max: number): number {
  const limit = Math.max(1, max);
  const current = Math.min(Math.max(0, slot), limit - 1);
  // اگر این اسلات پیش از کلیک خالی بود و اسلات بعدی هست، به آن برو
  if (filled <= current && current + 1 < limit) return current + 1;
  return current;
}

/** اسلاتِ فعال بعد از پاک‌کردن یکی از نقطه‌ها (آرایه فشرده می‌شود) */
export function slotAfterClear(filled: number, max: number): number {
  const limit = Math.max(1, max);
  return Math.min(Math.max(0, filled - 1), limit - 1);
}

/**
 * اسلاتی که یک کلیکِ نقشه باید پر کند (۲٫۰٫۱۲).
 *
 * قاعده‌ی سختگیرانه: اگر هنوز اسلاتِ خالی هست و کاربر اسلاتِ پر را «پین»
 * نکرده، کلیک روی **اولین اسلاتِ خالی** می‌نشیند. یعنی کلیک دوم هرگز مبدأ را
 * جابه‌جا نمی‌کند — حتی اگر `activeSlot` به هر دلیلی (رندرِ دیرتر، ری‌مانت)
 * هنوز صفر مانده باشد. اگر کاربر عمداً کارت «۱ مبدأ» را زده باشد، همان اسلات
 * پین می‌شود و اولویت دارد.
 */
export function resolveClickSlot(
  filled: number,
  activeSlot: number,
  max: number,
  pinned = false,
): number {
  const limit = Math.max(1, max);
  const active = Math.min(Math.max(0, activeSlot), limit - 1);
  if (pinned) return active;
  if (filled < limit) return Math.min(Math.max(0, filled), limit - 1);
  return active;
}
