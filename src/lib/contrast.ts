/**
 * «رنگِ خوانا روی هر زمینه‌ای» (۲٫۳۶٫۰).
 *
 * ایرادِ کاربر: «با انتخابِ پوسته‌های روشن، نقشه کریدور تقریباً پیدا نیست» و
 * «هارمونیِ رنگ درست انجام نمی‌شود».
 *
 * ریشه: رنگِ لهجه در پوسته‌های روشن، پاستیلی و روشن است (نعناییِ کمرنگ،
 * زردِ لیمویی…). خطِ مسیر و هاله‌اش هم همان رنگِ لهجه‌اند، پس روی نقشهٔ
 * روشن تقریباً محو می‌شوند. وصله‌های قبلی («اگر نقشه روشن است، خطِ سفید
 * بکش») برعکس عمل می‌کردند: سفید روی سفید.
 *
 * راهکار: یک تابعِ کوچکِ WCAG که رنگ را با **همان فامیلی** تیره/روشن می‌کند
 * تا نسبتِ تضاد به حدِ خوانایی برسد. هیچ‌جا رنگِ تازه‌ی سرخود ساخته نمی‌شود؛
 * فقط روشناییِ همان رنگ جابه‌جا می‌شود. بدونِ مرورگر، پس آزمون‌پذیر است.
 */
export interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** #rgb / #rrggbb / #rrggbbaa / rgb() / rgba() → عددِ ۰..۲۵۵ */
export function parseColor(value: string): Rgb | null {
  const text = String(value || '').trim().toLowerCase();
  if (!text) return null;
  if (text.startsWith('#')) {
    const hex = text.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: 1,
      };
    }
    if (hex.length === 6 || hex.length === 8) {
      const alpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: Number.isFinite(alpha) ? alpha : 1,
      };
    }
    return null;
  }
  const match = /^rgba?\(([^)]+)\)$/.exec(text);
  if (!match) return null;
  const parts = match[1].split(',').map((part) => Number(part.trim()));
  if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return null;
  return {
    r: Math.min(255, Math.max(0, parts[0])),
    g: Math.min(255, Math.max(0, parts[1])),
    b: Math.min(255, Math.max(0, parts[2])),
    a: parts.length > 3 ? Math.min(1, Math.max(0, parts[3])) : 1,
  };
}

const channel = (value: number) => {
  const srgb = value / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
};

/** روشناییِ نسبیِ WCAG (۰ = سیاه، ۱ = سفید) */
export function luminance(color: string): number {
  const rgb = parseColor(color);
  if (!rgb) return 0;
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/** نسبتِ تضادِ WCAG بینِ دو رنگ (۱ تا ۲۱) */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/** آیا این رنگ روشن است؟ (آستانهٔ ۰٫۵۵ برای رنگ‌های رابط، نه متنِ خالص) */
export function isLightColor(color: string): boolean {
  return luminance(color) > 0.55;
}

const toHex = (rgb: Rgb): string => {
  const part = (value: number) =>
    Math.min(255, Math.max(0, Math.round(value))).toString(16).padStart(2, '0');
  return `#${part(rgb.r)}${part(rgb.g)}${part(rgb.b)}`;
};

/** آمیزهٔ دو رنگ؛ `t=0` یعنی a و `t=1` یعنی b */
export function mixColor(a: string, b: string, t: number): string {
  const from = parseColor(a);
  const to = parseColor(b);
  if (!from || !to) return a;
  const k = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  return toHex({
    r: from.r + (to.r - from.r) * k,
    g: from.g + (to.g - from.g) * k,
    b: from.b + (to.b - from.b) * k,
    a: 1,
  });
}

/** جهتِ اصلاح: به سمتِ سیاه یا سفید، هرکدام که به هدف نزدیک‌تر است */
const toward = (color: string, target: 'dark' | 'light'): string =>
  mixColor(color, target === 'dark' ? '#000000' : '#ffffff', 1);

/**
 * رنگ را با **همان فامیلی** روشن/تیره می‌کند تا تضاد با `background` به
 * `minRatio` برسد. اگر خودش کافی باشد، همان رنگ برمی‌گردد.
 *
 * `attached` رنگِ «قرینه» است: روی زمینهٔ روشن به سمتِ تیره می‌رود و برعکس؛
 * پس هیچ‌وقت رنگِ لهجه با زمینه یکی نمی‌شود.
 */
export function ensureContrast(color: string, background: string, minRatio = 3): string {
  const start = parseColor(color);
  const bg = parseColor(background);
  if (!start || !bg) return color;
  const flat = toHex({ ...start, a: 1 });
  if (contrastRatio(flat, toHex({ ...bg, a: 1 })) >= minRatio) return flat;
  const bgLight = isLightColor(toHex({ ...bg, a: 1 }));
  const direction: 'dark' | 'light' = bgLight ? 'dark' : 'light';
  const target = toward(flat, direction);
  let best = flat;
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixColor(flat, target, step / 20);
    if (contrastRatio(candidate, toHex({ ...bg, a: 1 })) >= minRatio) return candidate;
    best = candidate;
  }
  return best;
}

/** روی این زمینه، متنِ تیره بخوانیم یا روشن؟ (برای نوشتهٔ روی چیپ و نقشه) */
export function readableInk(background: string): string {
  return contrastRatio('#05070c', background) >= contrastRatio('#ffffff', background)
    ? '#05070c'
    : '#ffffff';
}

/**
 * «کاور» (غلافِ دورِ خط) بر اساسِ زمینه: روی نقشهٔ روشن تیره، روی تیره روشن.
 * شدتِ کم، چون این غلاف زیرِ خطِ اصلی می‌نشیند.
 */
export function casingFor(background: string, alpha = 0.62): string {
  const ink = readableInk(background);
  const rgb = parseColor(ink);
  if (!rgb) return 'rgba(0,0,0,0.5)';
  return `rgba(${Math.round(rgb.r)},${Math.round(rgb.g)},${Math.round(rgb.b)},${alpha})`;
}
