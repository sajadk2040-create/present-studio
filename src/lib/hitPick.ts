/**
 * «کدام عنصر زیرِ اشاره‌گر است؟» (۲٫۳۲٫۰)
 *
 * تا ۲٫۳۱٫۰ رندرر ناحیه‌ها را از آخر به اول می‌گشت و **اولین** ناحیه‌ای که
 * نقطه در آن بود برنده می‌شد؛ برای عنوان/زیرعنوان هم مختصاتِ خامِ صحنه به کار
 * می‌رفت در حالی که بقیه در فضای مدل سنجیده می‌شدند. نتیجه: با کمی زوم، ناحیهٔ
 * بزرگِ عنوان روی کارت‌های دیگر می‌افتاد و کلیک، «موردِ دیگر» را باز می‌کرد.
 *
 * این تابع تصمیم را یک‌جا و آزمون‌پذیر می‌کند:
 *  ۱) همهٔ نقطه‌ها در **یک** فضا (مدل) سنجیده می‌شوند.
 *  ۲) وقتی چند ناحیه روی هم افتاد، **کوچک‌ترین** برنده است — خاص‌ترین ناحیه.
 *  ۳) `skip` برای مسیرِ «ویرایشِ متن» است تا ناحیهٔ تصویر کنار برود.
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

/**
 * کوچک‌ترین ناحیه‌ای که نقطه داخلش است؛ اگر هیچ ناحیه‌ای نبود `null`
 * (یعنی کلیک روی جای خالی هیچ‌چیز را باز نمی‌کند).
 */
export function pickHit(
  hits: readonly HitBox[],
  point: HitPoint,
  skip?: string,
): HitBox | null {
  let best: HitBox | null = null;
  let bestArea = Infinity;
  for (const hit of hits) {
    if (skip && hit.id === skip) continue;
    if (
      point.x < hit.x ||
      point.x > hit.x + hit.w ||
      point.y < hit.y ||
      point.y > hit.y + hit.h
    ) {
      continue;
    }
    const area = Math.max(1, hit.w) * Math.max(1, hit.h);
    /** `<=` تا در ناحیه‌های هم‌اندازه، دیرتر ثبت‌شده (رویِ تصویر) برنده شود */
    if (area <= bestArea) {
      best = hit;
      bestArea = area;
    }
  }
  return best ? { ...best } : null;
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
