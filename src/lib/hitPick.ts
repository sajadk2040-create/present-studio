/**
 * «کدام عنصر زیرِ اشاره‌گر است؟»
 *
 * ناحیه‌ها به ترتیب رسم ثبت می‌شوند؛ آخرین ناحیه‌ای که نقطه در آن باشد،
 * همان چیزی است که روی بقیه دیده می‌شود. این قانون برای انتخاب، شروع
 * drag، منوی context و دوبارکلیک یکسان است تا دو مسیر روی یک نقطه دو شیء
 * متفاوت انتخاب نکنند.
 *
 * `point` می‌تواند یک نقطهٔ واحد یا تابعی باشد که برای هر ناحیه، نقطه را در
 * فضای رسمِ همان ناحیه برگرداند (مدل، بدنه یا صحنه). `skip` برای مسیر ویرایش
 * متن است تا ناحیهٔ `media` کنار برود و کارت/متن زیرش پیدا شود.
 */
export interface HitBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  ratio?: number;
}

export interface HitPoint {
  x: number;
  y: number;
}

/** آخرین ناحیهٔ ثبت‌شده‌ای که نقطه داخلش است؛ بدون ناحیه `null`. */
export function pickHit(
  hits: readonly HitBox[],
  point: HitPoint | ((hit: HitBox) => HitPoint),
  skip?: string,
): HitBox | null {
  for (let index = hits.length - 1; index >= 0; index -= 1) {
    const hit = hits[index];
    if (skip && hit.id === skip) continue;
    const current = typeof point === 'function' ? point(hit) : point;
    if (
      current.x < hit.x ||
      current.x > hit.x + hit.w ||
      current.y < hit.y ||
      current.y > hit.y + hit.h
    ) {
      continue;
    }
    return { ...hit };
  }
  return null;
}

/**
 * کادرِ ناحیه را با همان تبدیلِ بومِ صحنه جابه‌جا می‌کند (۲٫۳۴٫۰).
 *
 * کارت‌های نمودار با `scaleAbout(cx, cy, scale)` حولِ **مرکزِ پنل** بزرگ
 * می‌شوند، نه حولِ مرکزِ خودِ ناحیه. اگر ناحیه با ضریب حولِ مرکزِ خودش بزرگ
 * شود، ردیف‌های دور از مرکز با جای دیده‌شده فرق می‌کنند (تا چند ده پیکسل).
 * این تابع همان تبدیل را روی کادر تکرار می‌کند: p' = pivot + (p − pivot) · s.
 */
export function scaleBoxAbout(
  box: { x: number; y: number; w: number; h: number },
  scale: number,
  pivot: HitPoint,
): { x: number; y: number; w: number; h: number } {
  if (!(scale > 0)) return { ...box };
  const tx = (value: number) => pivot.x + (value - pivot.x) * scale;
  const ty = (value: number) => pivot.y + (value - pivot.y) * scale;
  const x1 = tx(box.x);
  const y1 = ty(box.y);
  const x2 = tx(box.x + box.w);
  const y2 = ty(box.y + box.h);
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}
