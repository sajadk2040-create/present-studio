/**
 * زیربنای برداری نقشه (بدون هیچ کاشی و بدون اینترنت).
 *
 * همان زبان بصریِ نقشه‌ی کریدور: زمینه‌ی خنثیِ هم‌رنگ تم، خطوط محو، بدون
 * گرادیان و بدون رنگ بیگانه. برای زوم محله و مسیر دو نقطه‌ی شهری همان چیزی را
 * می‌کشد که کاشی می‌کشید — ولی بلوک‌ها از یک شبکه‌ی پایدار مشتق می‌شوند تا
 * با حرکت دوربین نلرزند و هیچ درخواست شبکه‌ای در کار نباشد.
 */

import type { Camera } from './geo';

/** فقط فیلدهایی از پالت که این لایه لازم دارد (سازگار با Palette رندرر) */
export interface BasemapPalette {
  ink: string;
  inkDim: string;
  inkFaint: string;
  accent: string;
  dark: boolean;
}

/** یک کادر پیکسلی که نام‌ها نباید داخلش بیایند (کارت مسیر، عنوان، زیرنویس) */
export interface LabelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface VectorBasemapOptions {
  camera: Camera;
  pal: BasemapPalette;
  width: number;
  height: number;
  /** نسبت «واحد جهانی → پیکسل» (همان cameraScale) */
  scale: number;
  alpha?: number;
  /** رنگ تأکید؛ اگر بیاید، فقط برای یک لایه‌ی بسیار محو استفاده می‌شود */
  accent?: string;
  /** نواحی‌ای که نام رویشان نمی‌نشیند (۲٫۰٫۱) */
  avoid?: LabelRect[];
}

const M_PER_WORLD = 40075016.686;

/** اندازه‌ی بلوک‌های شهری (متر) که با زوم هم‌اندازه می‌مانند */
export const BLOCK_LADDER = [
  30, 45, 65, 90, 125, 170, 230, 320, 440, 600, 820, 1100, 1500, 2100, 2900, 4000,
  5500, 7500, 10000, 14000,
];

/** هش پایدارِ دو‌متغیره؛ هر بلوک همیشه همان شکل را دارد */
export function blockHash(i: number, j: number, salt = 0): number {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * شریان‌های اصلی: فاصله‌ی نامنظم (میانگین یک در پنج خانه، ولی بین ۳ تا ۱۲).
 *
 * قبلاً هر پنجمین خط «شریان» بود و همین ریتم دقیق، بافت نقشه را در زوم‌های
 * میانی تکراری نشان می‌داد. حالا شریان‌ها با هش پایدار انتخاب می‌شوند؛
 * هرگز دو شریان پشت‌سرهم نمی‌آید تا شبکه شلوغ نشود.
 */
export function isArterialStreet(index: number): boolean {
  const i = Math.trunc(index);
  const hit = (value: number) => blockHash(value, 0, 31) <= 0.2;
  return hit(i) && !hit(i - 1) && !hit(i - 2);
}

/** خانه‌ی شبکه‌ی «محله‌های بزرگ» برای بزرگراه/میدان/کمربند سبز */
export const MAJOR_GRID = 16;

/** ضریب پهنای خیابان‌ها؛ محله‌ی تُنُک خیابان پهن‌تر و محله‌ی متراکم باریک‌تر دارد */
export function streetScale(index: number, axisSalt: number): number {
  const district = Math.floor(Math.trunc(index) / 6);
  return 0.72 + blockHash(district, axisSalt, 51) * 0.78;
}

/** عرض جغرافیایی از y مرکاتور (۰..۱) */
export function latFromWorldY(y: number): number {
  const n = Math.PI * (1 - 2 * y);
  return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
}

/** متر بر پیکسل در عرض جغرافیایی داده‌شده */
export function metersPerPixel(scale: number, lat: number): number {
  const cos = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  return M_PER_WORLD * cos / scale;
}

/**
 * اندازه‌ی بلوک بر حسب متر، طوری که هر خانه روی صفحه حدود ۳۴ پیکسل شود.
 *
 * قبلاً دو حلقه‌ی اصلاحی اندازه را جابه‌جا می‌کردند و در زوم‌های دور (که متر بر
 * پیکسل بزرگ می‌شود) خانه‌ها به یک پیکسل می‌رسیدند و صدها هزار خانه رسم
 * می‌شد. حالا برای هر زوم یک اندازه انتخاب می‌شود و بالای آخرین پله هم اندازه
 * پیوسته (گرد‌شده) ادامه پیدا می‌کند تا خانه‌ها هرگز از ~۳۴ پیکسل کوچک‌تر نشوند.
 */
export function blockMetersFor(mpp: number): number {
  const desired = mpp * 34;
  const hit = BLOCK_LADDER.find((value) => value >= desired);
  if (hit) return hit;
  const step = Math.pow(10, Math.floor(Math.log10(desired)));
  return Math.ceil(desired / step) * step;
}

interface FabricColors {
  bg: string;
  block: string;
  building: string;
  park: string;
  trees: string;
  localRoad: string;
  arterial: string;
  arterialLine: string;
  plaza: string;
}

function fabricColors(dark: boolean, accent?: string): FabricColors {
  if (dark) {
    return {
      bg: '#0b1016',
      block: 'rgba(255,255,255,0.05)',
      building: 'rgba(255,255,255,0.075)',
      park: 'rgba(64,150,120,0.14)',
      trees: 'rgba(96,196,150,0.2)',
      localRoad: 'rgba(233,242,251,0.1)',
      arterial: 'rgba(233,242,251,0.17)',
      arterialLine: 'rgba(233,242,251,0.24)',
      plaza: accent ? hexAlpha(accent, 0.12) : 'rgba(233,242,251,0.1)',
    };
  }
  return {
    bg: '#e6eaee',
    block: '#f7f9fb',
    building: 'rgba(28,38,52,0.06)',
    park: 'rgba(122,172,140,0.34)',
    trees: 'rgba(70,130,96,0.28)',
    localRoad: 'rgba(255,255,255,0.85)',
    arterial: '#ffffff',
    arterialLine: 'rgba(28,38,52,0.14)',
    plaza: accent ? hexAlpha(accent, 0.16) : '#ffffff',
  };
}

/**
 * نام‌های معابر برای زوم محله (از ۱٫۹۳٫۰).
 *
 * در زوم محله، ساختمان‌ها کم‌اهمیت‌اند و آنچه نقشه را خواندنی می‌کند نام
 * خیابان و کوچه است. نام‌ها از این استخر با هشِ پایدارِ همان خط شبکه انتخاب
 * می‌شوند، پس با حرکت دوربین عوض نمی‌شوند و خیابان همیشه یک نام دارد.
 */
const STREET_NAMES = [
  'ولیعصر', 'انقلاب', 'شریعتی', 'میرداماد', 'کریم‌خان', 'بهشتی', 'مطهری',
  'کارگر', 'آزادی', 'ستارخان', 'پاسداران', 'دماوند', 'جمهوری', 'حافظ',
  'سعدی', 'فردوسی', 'پیروزی', 'نواب', 'اسکندری', 'امام خمینی', 'توحید',
  'شهید بهشتی', 'گاندی', 'ونک', 'جردن', 'الهیه', 'نیاوران', 'تجریش',
  'پیروزان', 'یوسف‌آباد', 'کشاورز', 'وصال', 'قدس', 'سپاه', 'باهنر',
  'شهید رجایی', 'اشرفی اصفهانی', 'آیت‌الله کاشانی', 'شهرآرا', 'بلوار ارم',
];

const ALLEY_NAMES = [
  'بهار', 'یاس', 'نیلوفر', 'شبنم', 'مهتاب', 'کوثر', 'لاله', 'سرو',
  'نرگس', 'شقایق', 'سنبل', 'ارغوان', 'پونه', 'بید', 'چنار', 'اقاقیا',
];

/** نام پایدار یک معبر: «خیابان …» برای شریان و «کوچه‌ی …» برای معبر محلی */
export function streetName(index: number, axisSalt: number, arterial: boolean): string {
  const pool = arterial ? STREET_NAMES : ALLEY_NAMES;
  const pick = pool[Math.floor(blockHash(index, axisSalt, 71) * pool.length) % pool.length];
  return arterial ? `خیابان ${pick}` : `کوچه‌ی ${pick}`;
}

/**
 * ورود/خروج نرم یک لایه بر اساس یک عدد (از ۱٫۹۸٫۰): بالاتر از `from` صفر،
 * پایین‌تر از `to` یک، و بین این دو یک شیب نرم. برای نام معابر لازم بود تا در
 * زوم، برچسب‌ها یک‌باره ظاهر/ناپدید نشوند.
 */
function labelRamp(value: number, from: number, to: number): number {
  if (!(from > to)) return value <= to ? 1 : 0;
  const t = Math.min(1, Math.max(0, (from - value) / (from - to)));
  return t * t * (3 - 2 * t);
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = String(hex).replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * زیربنای برداری را روی بوم می‌کشد. افقی‌ها/عمودی‌های بلوک‌ها از یک شبکه‌ی
 * جهانی می‌آیند، پس با پن/زوم دوربین تکان نمی‌خورند.
 */
export function drawVectorBasemap(
  ctx: CanvasRenderingContext2D,
  options: VectorBasemapOptions,
): { blockMeters: number; cellPx: number; cells: number } {
  const { camera, pal, width, height, scale } = options;
  const alpha = options.alpha ?? 1;
  const accent = options.accent ?? pal.accent;
  const colors = fabricColors(pal.dark, accent);
  const lat = latFromWorldY(camera.y);
  const cos = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const mpp = metersPerPixel(scale, lat);

  // اندازه‌ی خانه طوری انتخاب می‌شود که هر بلوک حدود ۳۴ پیکسل باشد؛ در هر
  // زوم همین اندازه‌ی پایدار می‌ماند تا شبکه با زوم نلرزد و شلوغ نشود.
  const blockMeters = blockMetersFor(mpp);
  const cellPx = blockMeters / mpp;
  /**
   * زوم محله (از ۱٫۹۳٫۰): در این زوم ساختمان‌ها کم‌اهمیت‌تر و معابر و نامشان
   * مهم‌ترند. آستانه بر حسب «اندازه‌ی بلوک» است، پس به زوم دوربین گره خورده
   * و در زوم‌های شهر/کشور هیچ چیزی عوض نمی‌شود.
   */
  const neighborhood = blockMeters <= 170;
  const deepNeighborhood = blockMeters <= 125;
  const structureAlpha = neighborhood ? 0.5 : 1;
  const streetBoost = neighborhood ? 1.45 : 1;
  /**
   * نام معابر (از ۱٫۹۸٫۰): پیش‌تر فقط در زوم خیلی نزدیک (بلوک ≤ ۱۷۰ متر) و با
   * قلم ۱۲ پیکسلیِ مقیاس صحنه می‌آمد — روی پیش‌نمایش موبایل عملاً خوانده
   * نمی‌شد. حالا نام شریان‌ها از زوم شهرک و نام کوچه‌ها از زوم محله با ورود
   * نرم (به‌جای قطع و وصلِ ناگهانی) می‌آید و قلم در مقیاس همان صحنه بزرگ است.
   */
  const cellW = blockMeters / (M_PER_WORLD * cos);

  const sx = (wx: number) => (wx - camera.x) * scale + width / 2;
  const sy = (wy: number) => (wy - camera.y) * scale + height / 2;
  const left = camera.x - (width / 2) / scale;
  const top = camera.y - (height / 2) / scale;

  const i0 = Math.floor(left / cellW) - 1;
  const j0 = Math.floor(top / cellW) - 1;
  const i1 = i0 + Math.ceil(width / cellPx) + 3;
  const j1 = j0 + Math.ceil(height / cellPx) + 3;

  // پهنای خیابان‌ها «به‌ازای هر خط شبکه» تعریف می‌شود (نه هر خانه) تا خیابان
  // پیوسته باشد و لبه‌ی دندانه‌دار نگیرد.
  const isArterial = isArterialStreet;
  const halfStreet = (index: number, salt: number) => {
    const base = 2.4 + blockHash(index, 0, salt) * 2.2;
    const width = isArterial(index) ? base + 4.2 : base;
    return (width * streetScale(index, salt)) / 2;
  };
  const vHalf = (i: number) => halfStreet(i, 21);
  const hHalf = (j: number) => halfStreet(j, 22);
  // جابه‌جایی ملایم محور هر خیابان: عرض بلوک‌ها یکسان نمی‌ماند و شبکه
  // «کاغذ شطرنجی» دیده نمی‌شود (خیابان‌ها همچنان صاف می‌مانند).
  const jitterAxis = (index: number) => (blockHash(index, 0, 61) - 0.5) * cellPx * 0.22;
  const gx = (i: number) => sx(i * cellW) + jitterAxis(i);
  const gy = (j: number) => sy(j * cellW) + jitterAxis(j);

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = 'miter';
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, width, height);

  let cells = 0;

  // ته‌رنگ محله‌ها: هر خوشه‌ی ۸×۸ کمی متفاوت است تا نقشه تخت نباشد
  for (let si = Math.floor(i0 / 8); si <= Math.floor(i1 / 8); si += 1) {
    for (let sj = Math.floor(j0 / 8); sj <= Math.floor(j1 / 8); sj += 1) {
      const tone = blockHash(si, sj, 11);
      if (tone < 0.55) continue;
      ctx.fillStyle = pal.dark
        ? `rgba(255,255,255,${(0.004 + tone * 0.010).toFixed(3)})`
        : `rgba(28,38,52,${(0.003 + tone * 0.007).toFixed(3)})`;
      ctx.fillRect(gx(si * 8), gy(sj * 8), 8 * cellPx + 0.5, 8 * cellPx + 0.5);
    }
  }

  // بلوک‌ها (با ریزبخش و کوچه) و پارک‌ها
  for (let i = i0; i <= i1; i += 1) {
    for (let j = j0; j <= j1; j += 1) {
      // کمی ناهم‌ترازی در لبه‌ها تا شبکه خشک و «کاشی‌کاشی» دیده نشود
      const jx = (blockHash(i, j, 12) - 0.5) * 3;
      const jy = (blockHash(i, j, 13) - 0.5) * 3;
      const x0 = gx(i) + vHalf(i) + jx;
      const x1 = gx(i + 1) - vHalf(i + 1) - jx;
      const y0 = gy(j) + hHalf(j) + jy;
      const y1 = gy(j + 1) - hHalf(j + 1) - jy;
      if (x1 < -4 || y1 < -4 || x0 > width + 4 || y0 > height + 4) continue;
      cells += 1;
      const w = x1 - x0;
      const h = y1 - y0;
      if (w <= 2 || h <= 2) continue;
      const r1 = blockHash(i, j, 1);

      if (r1 < 0.045) {
        // پارک محله‌ای، با چند درخت
        ctx.fillStyle = colors.park;
        roundRect(ctx, x0, y0, w, h, Math.min(5, Math.min(w, h) * 0.22));
        ctx.fill();
        if (Math.min(w, h) > 26) {
          ctx.fillStyle = colors.trees;
          const count = 3 + Math.floor(blockHash(i, j, 8) * 3);
          for (let k = 0; k < count; k += 1) {
            const tx = x0 + w * (0.15 + blockHash(i * 3 + k, j, 9) * 0.7);
            const ty = y0 + h * (0.15 + blockHash(i, j * 3 + k, 10) * 0.7);
            ctx.beginPath();
            ctx.arc(tx, ty, Math.max(1.2, Math.min(w, h) * 0.055), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        continue;
      }

      // ریزبخش: بعضی خانه‌ها به دو یا چهار بلوک شکسته می‌شوند
      const split = blockHash(i, j, 2);
      const lane = Math.max(2, Math.min(4, cellPx * 0.05));
      const parts: number[][] = [];
      if (split > 0.42 && w > 26) {
        parts.push([x0, y0, (w - lane) / 2, h]);
        parts.push([x0 + (w + lane) / 2, y0, (w - lane) / 2, h]);
        if (split > 0.78 && h > 46) {
          const hh = (h - lane) / 2;
          parts.length = 0;
          for (const half of [x0, x0 + (w + lane) / 2]) {
            parts.push([half, y0, (w - lane) / 2, hh]);
            parts.push([half, y0 + (hh + lane), (w - lane) / 2, hh]);
          }
        }
      } else {
        parts.push([x0, y0, w, h]);
      }

      for (const [bx, by, bw, bh] of parts) {
        ctx.fillStyle = colors.block;
        roundRect(ctx, bx, by, bw, bh, Math.min(3, Math.min(bw, bh) * 0.1));
        ctx.fill();
        // بافت داخلی: پشت‌بام‌های ریز با اندازه و فاصله‌ی نامنظم
        // تراکم بافت هم محلّه‌به‌محلّه فرق می‌کند: یک محله پُر ساختمان، یکی بازتر
        const districtDensity = 0.7 + blockHash(Math.floor(i / 6), Math.floor(j / 6), 53) * 0.3;
        if (Math.min(bw, bh) > 12 && blockHash(i, j, 3) < districtDensity) {
          const pad = Math.min(bw, bh) * 0.1;
          // بلوک بزرگ‌تر، ریزبخش بیشتری می‌گیرد تا بافت درشت و خالی نشود
          const cols = Math.max(1, Math.min(6, Math.round((bw - pad * 2) / 11)));
          const rows = Math.max(1, Math.min(6, Math.round((bh - pad * 2) / 11)));
          const gw = (bw - pad * 2) / cols;
          const gh = (bh - pad * 2) / rows;
          ctx.save();
          ctx.globalAlpha *= structureAlpha;
          ctx.fillStyle = colors.building;
          for (let cx = 0; cx < cols; cx += 1) {
            for (let cy = 0; cy < rows; cy += 1) {
              const jitter = blockHash(i * 11 + cx, j * 7 + cy, 4);
              if (jitter < 0.16) continue;
              const ww = gw * (0.55 + jitter * 0.4);
              const hh = gh * (0.55 + blockHash(j * 11 + cy, i * 7 + cx, 5) * 0.4);
              ctx.fillRect(
                bx + pad + cx * gw + (gw - ww) * 0.5,
                by + pad + cy * gh + (gh - hh) * 0.5,
                ww,
                hh,
              );
            }
          }
          ctx.restore();
        }
      }
    }
  }

  // خیابان‌ها: خیابان محلی نازک و کم‌رنگ، شریان پهن‌تر با یک خط میانی
  ctx.lineCap = 'butt';
  const streetAlpha = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, streetAlpha * streetBoost);
  // شریان‌ها کمی قوس برمی‌دارند و بعضی‌شان بلوار پهن‌اند؛ خیابان محلی صاف و نازک.
  const streetPath = (vertical: boolean, at: number, index: number) => {
    const bend = (blockHash(index, 0, 62) - 0.5) * cellPx * 0.55;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(at, 0);
      ctx.bezierCurveTo(at + bend, height * 0.33, at - bend, height * 0.66, at, height);
    } else {
      ctx.moveTo(0, at);
      ctx.bezierCurveTo(width * 0.33, at + bend, width * 0.66, at - bend, width, at);
    }
  };
  for (let i = i0; i <= i1; i += 1) {
    const x = gx(i);
    if (x < -8 || x > width + 8) continue;
    const arterial = isArterial(i);
    const boulevard = arterial && blockHash(i, 0, 63) < 0.28;
    ctx.strokeStyle = arterial ? colors.arterial : colors.localRoad;
    ctx.lineWidth = (arterial ? (boulevard ? 7.4 : 4.2) : 1.8) * streetScale(i, 21);
    streetPath(true, x, i);
    ctx.stroke();
    if (arterial) {
      ctx.strokeStyle = colors.arterialLine;
      ctx.lineWidth = 1;
      streetPath(true, x, i);
      ctx.stroke();
    }
  }
  for (let j = j0; j <= j1; j += 1) {
    const y = gy(j);
    if (y < -8 || y > height + 8) continue;
    const arterial = isArterial(j);
    const boulevard = arterial && blockHash(j, 0, 64) < 0.28;
    ctx.strokeStyle = arterial ? colors.arterial : colors.localRoad;
    ctx.lineWidth = (arterial ? (boulevard ? 7.4 : 4.2) : 1.8) * streetScale(j, 22);
    streetPath(false, y, j);
    ctx.stroke();
    if (arterial) {
      ctx.strokeStyle = colors.arterialLine;
      ctx.lineWidth = 1;
      streetPath(false, y, j);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = streetAlpha;

  /**
   * نام معابر (از ۱٫۹۸٫۰): لایه‌ی مستقل شد تا روی «کاشی» هم کشیده شود؛ پیش‌تر
   * فقط داخل زیربنای برداری بود و روی نقشه‌ی کاشی هیچ نامی دیده نمی‌شد.
   * از ۲٫۰٫۱ بعد از همه‌ی شکل‌ها کشیده می‌شود تا میدان و کمربند روی نام نیفتد.
   */

  // عناصر شاخص (بزرگراه مورب، میدان، کمربند سبز) روی شبکه‌ی بزرگ‌ترِ ۱۶خانه‌ای.
  // قبلاً روی خوشه‌ی ۸خانه‌ای بود و در زوم میانی هر ۸ خانه تکرار می‌شد.
  for (let si = Math.floor(i0 / MAJOR_GRID); si <= Math.floor(i1 / MAJOR_GRID); si += 1) {
    for (let sj = Math.floor(j0 / MAJOR_GRID); sj <= Math.floor(j1 / MAJOR_GRID); sj += 1) {
      const kind = blockHash(si, sj, 7);
      const span = MAJOR_GRID * cellPx;
      const x0 = sx(si * MAJOR_GRID * cellW);
      const y0 = sy(sj * MAJOR_GRID * cellW);
      if (kind < 0.3) {
        // بزرگراه مورب با جهت، ضخامت و جای متغیر؛ کمی از محله بیرون می‌زند
        // تا در محله‌ی کنار به هم وصل شود و «خط پیوسته» دیده شود.
        const flip = blockHash(si, sj, 41) < 0.45;
        // امتداد زیاد تا بزرگراه محله‌ی کنار را هم بگیرد و «خط سرگردان» نباشد
        const stretch = 0.5 + blockHash(si, sj, 42) * 0.35;
        const thickness = 3 + blockHash(si, sj, 43) * 3.4;
        const from = { x: x0 - span * stretch, y: flip ? y0 + span : y0 };
        const to = {
          x: x0 + span * (1 + stretch),
          y: flip ? y0 - span * stretch : y0 + span * (1 + stretch),
        };
        ctx.strokeStyle = colors.arterial;
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        // خط میانی نازک، مثل بقیه‌ی شریان‌ها (نه نوار تیره‌ی وسط)
        ctx.strokeStyle = colors.arterialLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else if (kind > 0.955) {
        // میدان/فلکه در جای نامنظم محله، نه همیشه مرکز
        const cx = x0 + span * (0.18 + blockHash(si, sj, 44) * 0.64);
        const cy = y0 + span * (0.18 + blockHash(si, sj, 45) * 0.64);
        const radius = Math.max(9, span * (0.02 + blockHash(si, sj, 46) * 0.03));
        ctx.fillStyle = colors.plaza;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = colors.arterial;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        const spokes = 4 + Math.floor(blockHash(si, sj, 47) * 4);
        for (let a = 0; a < spokes; a += 1) {
          const angle = (a / spokes) * Math.PI * 2 + blockHash(si, sj, 48) * 0.4;
          ctx.beginPath();
          // شعاع‌ها کوتاه‌اند تا میدان مثل «ستاره» روی نقشه ننشیند
          ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
          ctx.lineTo(cx + Math.cos(angle) * radius * 2.4, cy + Math.sin(angle) * radius * 2.4);
          ctx.stroke();
        }
      } else if (kind > 0.9) {
        // کمربند سبز: نوار پارک پهن که از محله می‌گذرد
        const vertical = blockHash(si, sj, 49) < 0.5;
        const thickness = span * (0.06 + blockHash(si, sj, 50) * 0.07);
        ctx.fillStyle = colors.park;
        if (vertical) {
          ctx.fillRect(x0 + span * blockHash(si, sj, 52) * 0.7, y0, thickness, span);
        } else {
          ctx.fillRect(x0, y0 + span * blockHash(si, sj, 52) * 0.7, span, thickness);
        }
      }
    }
  }

  // فلکه‌های محلی (زوم نزدیک): بدون این، نام «میدان» روی بوم شکلی نداشت
  for (const spot of planPlazas({ camera, width, height, scale })) {
    if (!spot.local) continue;
    ctx.fillStyle = colors.plaza;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.arterial;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // نام‌ها آخر از همه: معابر، بعد محله و میدان (۲٫۰٫۱)
  drawStreetLabels(ctx, { camera, pal, width, height, scale, alpha, accent, avoid: options.avoid });
  drawPlaceLabels(ctx, { camera, pal, width, height, scale, alpha, accent, avoid: options.avoid });

  ctx.restore();
  return { blockMeters, cellPx, cells };
}

/**
 * لایه‌ی نام معابر (از ۱٫۹۸٫۰).
 *
 * چرا جدا شد: نام‌ها فقط داخل زیربنای برداری رسم می‌شدند؛ اگر صحنه روی «کاشی»
 * بود (که در زوم محله پیش‌فرض نمونه‌ها است) هیچ نامی دیده نمی‌شد. حالا همین
 * تابع بعد از هر دو زیربنا صدا زده می‌شود.
 *
 * آستانه بر اساس «متر بر پیکسل» است، نه اندازه‌ی بلوک؛ پس نام شریان‌ها از زوم
 * شهرک و نام کوچه‌ها از زوم محله با ورود نرم می‌آید و در حین زوم یک‌باره
 * ظاهر/ناپدید نمی‌شود.
 */
/** یک نامِ آمادهٔ نقشه‌گذاری (خروجی برنامه‌ریزِ نام معابر) */
export interface StreetLabelSpot {
  x: number;
  y: number;
  text: string;
  vertical: boolean;
  arterial: boolean;
  /** شدت ورود لایه (۰ تا ۱)؛ در زوم کم برای محو شدن نرم */
  strength: number;
  size: number;
}

export interface StreetLabelPlan {
  spots: StreetLabelSpot[];
  /** نام شریان‌ها وارد لایه شده است؟ */
  arterialVisible: boolean;
  /** نام کوچه‌ها وارد لایه شده است؟ */
  alleyVisible: boolean;
}

/**
 * برنامه‌ی نام معابر، بدون هیچ رسمی (از ۱٫۹۹٫۱۵).
 *
 * دو ایراد واقعی که این بازنویسی حل می‌کند:
 *  ۱) تا پیش از این، نام شریان‌ها و کوچه‌ها در یک گذر انتخاب می‌شدند و چون
 *     کوچه‌ها عددی چند برابر شریان‌ها هستند، فاصله‌ی ۳۰۰پیکسلیِ شریان‌ها
 *     همیشه با یک کوچه‌ی نزدیک پر می‌شد؛ نتیجه: هیچ «خیابان …»ی روی نقشه
 *     دیده نمی‌شد. الان اول شریان‌ها جا می‌گیرند، بعد کوچه‌ها فاصله‌ی خالی
 *     را پر می‌کنند.
 *  ۲) فاصله‌ها ثابت بودند؛ روی پنجره‌ی کوچک انتخاب نقطه (۸۸۰ پیکسل) فقط یک
 *     نام جا می‌شد. حالا آستانه‌ها با عرض کادر هم‌مقیاس می‌شوند.
 */
export function planStreetLabels(options: {
  camera: Camera;
  width: number;
  height: number;
  scale: number;
  avoid?: LabelRect[];
}): StreetLabelPlan {
  const { camera, width, height, scale } = options;
  const avoid = options.avoid ?? [];
  const lat = latFromWorldY(camera.y);
  const cos = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const mpp = metersPerPixel(scale, lat);
  const arterialNames = labelRamp(mpp, 14, 6);
  const alleyNames = labelRamp(mpp, 5, 2.4);
  const spots: StreetLabelSpot[] = [];
  if (arterialNames <= 0.015 || !(width > 0) || !(height > 0)) {
    return { spots, arterialVisible: false, alleyVisible: false };
  }

  const blockMeters = blockMetersFor(mpp);
  const cellPx = blockMeters / mpp;
  const cellW = blockMeters / (M_PER_WORLD * cos);
  const sx = (wx: number) => (wx - camera.x) * scale + width / 2;
  const sy = (wy: number) => (wy - camera.y) * scale + height / 2;
  const left = camera.x - (width / 2) / scale;
  const top = camera.y - (height / 2) / scale;
  const i0 = Math.floor(left / cellW) - 1;
  const j0 = Math.floor(top / cellW) - 1;
  const i1 = i0 + Math.ceil(width / cellPx) + 3;
  const j1 = j0 + Math.ceil(height / cellPx) + 3;
  const jitterAxis = (index: number) => (blockHash(index, 0, 61) - 0.5) * cellPx * 0.22;
  const gx = (i: number) => sx(i * cellW) + jitterAxis(i);
  const gy = (j: number) => sy(j * cellW) + jitterAxis(j);

  // فاصله‌ها با عرض کادر هم‌مقیاس می‌شوند تا در پنجره‌ی کوچک هم چند نام بیاید
  const arterialGap = Math.max(120, Math.min(300, width * 0.34));
  const alleyGap = Math.max(96, Math.min(205, width * 0.22));
  const placed: Array<{ x: number; y: number; arterial: boolean }> = [];
  const tooClose = (x: number, y: number, min: number, arterial: boolean) =>
    placed.some((spot) => {
      // نام شریان فقط با شریان‌های دیگر فاصله می‌گیرد؛ کوچه‌ها بعداً جا می‌گیرند
      if (arterial && !spot.arterial) return false;
      return Math.abs(spot.x - x) < min && Math.abs(spot.y - y) < min * 0.55;
    });

  const place = (vertical: boolean, index: number, arterial: boolean): void => {
    const strength = arterial ? arterialNames : alleyNames;
    if (strength <= 0.015) return;
    // معبر محلی همه‌جا نام نمی‌گیرد؛ فقط بخشی از آن‌ها تا نقشه شلوغ نشود
    if (!arterial && blockHash(index, 0, 72) > 0.5) return;
    // نام‌های عمودی هم بیش از نیمی از معبرها نمی‌گیرند
    if (vertical && blockHash(index, 0, 74) > 0.62) return;
    const along = 0.14 + blockHash(index, 0, 73) * 0.72;
    const at = vertical ? gx(index) : gy(index);
    const x = vertical ? at : width * along;
    const y = vertical ? height * along : at;
    const size = arterial ? 19 : 16;
    if (x < size * 4 || x > width - size * 4 || y < 34 || y > height - 30) return;
    // روی کارت مسیر/عنوان/زیرنویس نام نگذار (۲٫۰٫۱)
    if (avoid.some((rect) => x > rect.x - 12 && x < rect.x + rect.w + 12 && y > rect.y - 10 && y < rect.y + rect.h + 10)) return;
    if (tooClose(x, y, arterial ? arterialGap : alleyGap, arterial)) return;
    placed.push({ x, y, arterial });
    spots.push({
      x,
      y,
      text: streetName(index, vertical ? 21 : 22, arterial),
      vertical,
      arterial,
      strength,
      size,
    });
  };

  // ۱) شریان‌ها اول؛ تا فاصله‌شان را کوچه‌های ریز نگیرند
  for (let i = i0; i <= i1; i += 1) if (isArterialStreet(i)) place(true, i, true);
  for (let j = j0; j <= j1; j += 1) if (isArterialStreet(j)) place(false, j, true);
  // ۲) بعد کوچه‌ها در فضای خالی
  for (let i = i0; i <= i1; i += 1) if (!isArterialStreet(i)) place(true, i, false);
  for (let j = j0; j <= j1; j += 1) if (!isArterialStreet(j)) place(false, j, false);

  return {
    spots,
    arterialVisible: spots.some((spot) => spot.arterial),
    alleyVisible: spots.some((spot) => !spot.arterial),
  };
}

export function drawStreetLabels(
  ctx: CanvasRenderingContext2D,
  options: VectorBasemapOptions,
): void {
  const { camera, pal, width, height, scale } = options;
  const alpha = options.alpha ?? 1;
  if (alpha <= 0.02) return;
  const plan = planStreetLabels({ camera, width, height, scale, avoid: options.avoid });
  if (!plan.spots.length) return;
  const accent = options.accent ?? pal.accent;
  const colors = fabricColors(pal.dark, accent);
  const baseAlpha = Math.min(1, ctx.globalAlpha || 1);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  plan.spots.forEach((spot) => {
    ctx.save();
    if (spot.vertical) {
      ctx.translate(spot.x, spot.y);
      ctx.rotate(-Math.PI / 2);
    } else {
      // نام بالای خط می‌نشیند تا روی آسفالت نیفتد
      ctx.translate(spot.x, spot.y - spot.size * 0.78);
    }
    ctx.font = `700 ${spot.size}px Vazirmatn, Tahoma, sans-serif`;
    // هاله‌ی نرم، مثل نام‌گذاری نقشه‌های مرجع؛ متن همیشه خوانا می‌ماند
    ctx.strokeStyle = colors.bg;
    ctx.lineWidth = spot.size * 0.42;
    ctx.globalAlpha = baseAlpha * spot.strength;
    ctx.strokeText(spot.text, 0, 0);
    // روی نقشه‌ی تیره، سفیدِ نزدیک به کامل و روی نقشه‌ی روشن، سرمه‌ای تیره
    ctx.fillStyle = pal.dark ? pal.ink : '#16202c';
    ctx.globalAlpha = baseAlpha * spot.strength * (spot.arterial ? 1 : 0.9);
    ctx.fillText(spot.text, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

/* ---------------------------------------------------------------------------
 * نام مکان‌ها در زوم محله (از ۲٫۰٫۱)
 *
 * ایراد واقعی: روی بوم فقط نام معابر می‌آمد؛ میدان و محله رسم می‌شدند ولی
 * هیچ نامی نداشتند، و در زومِ عمیق کاربر هیچ برچسبی نمی‌دید. این لایه نام
 * محله (خوشه‌ی ۸خانه‌ای) و میدان (همان میدانی که واقعاً کشیده شده) را با
 * همان هش پایدار می‌سازد؛ پس نام‌ها با حرکت دوربین عوض نمی‌شوند و هر نام
 * دقیقاً روی همان شکلی می‌نشیند که دیده می‌شود.
 * ------------------------------------------------------------------------- */

const NEIGHBORHOOD_NAMES = [
  'ونک', 'جردن', 'نیاوران', 'تجریش', 'یوسف‌آباد', 'امیرآباد', 'گیشا', 'پونک',
  'سعادت‌آباد', 'شهرک غرب', 'الهیه', 'زعفرانیه', 'دربند', 'قیطریه', 'دروس',
  'نارمک', 'تهران‌پارس', 'افسریه', 'شهرزیبا', 'اکباتان', 'چیتگر', 'جنت‌آباد',
  'کن', 'مولوی', 'سرچشمه', 'بازار', 'خانی‌آباد', 'هفت‌تیر', 'ستارخان', 'پیروزی',
  'گلستان', 'باهنر', 'شهرک قدس', 'کوی فراز', 'کوی نصر', 'پاسداران', 'حکیمیه',
  'شهرک شهید', 'مسعودیه', 'دولت‌آباد', 'شهرک ولیعصر', 'کوی دانشگاه',
];

const SQUARE_NAMES = [
  'آزادی', 'انقلاب', 'ولیعصر', 'فردوسی', 'راه‌آهن', 'توحید', 'صادقیه',
  'آرژانتین', 'صنعت', 'شهدا', 'معلم', 'کاج', 'رسالت', 'خراسان', 'نیروی هوایی',
  'سپاه', 'بهار', 'لاله', 'گلها', 'پیروزی', 'جمهوری', 'حسن‌آباد', 'امام حسین',
  'آیت‌الله سعیدی', 'شهدای صادقیه', 'نوبنیاد', 'اختیاریه', 'شریعتی', 'قلهک',
];

const pickName = (index: number, salt: number, pool: string[]): string =>
  pool[Math.floor(blockHash(index, salt, 91) * pool.length) % pool.length];

interface GridFrame {
  mpp: number;
  blockMeters: number;
  cellPx: number;
  cellW: number;
  gx: (i: number) => number;
  gy: (j: number) => number;
  i0: number;
  i1: number;
  j0: number;
  j1: number;
  sx: (wx: number) => number;
  sy: (wy: number) => number;
}

function gridFrame(
  camera: Camera,
  width: number,
  height: number,
  scale: number,
): GridFrame {
  const lat = latFromWorldY(camera.y);
  const cos = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const mpp = metersPerPixel(scale, lat);
  const blockMeters = blockMetersFor(mpp);
  const cellPx = blockMeters / mpp;
  const cellW = blockMeters / (M_PER_WORLD * cos);
  const sx = (wx: number) => (wx - camera.x) * scale + width / 2;
  const sy = (wy: number) => (wy - camera.y) * scale + height / 2;
  const left = camera.x - width / 2 / scale;
  const top = camera.y - height / 2 / scale;
  const i0 = Math.floor(left / cellW) - 1;
  const j0 = Math.floor(top / cellW) - 1;
  const jitterAxis = (index: number) => (blockHash(index, 0, 61) - 0.5) * cellPx * 0.22;
  const gx = (i: number) => sx(i * cellW) + jitterAxis(i);
  const gy = (j: number) => sy(j * cellW) + jitterAxis(j);
  return {
    mpp,
    blockMeters,
    cellPx,
    cellW,
    gx,
    gy,
    sx,
    sy,
    i0,
    j0,
    i1: i0 + Math.ceil(width / cellPx) + 3,
    j1: j0 + Math.ceil(height / cellPx) + 3,
  };
}

export interface PlazaSpot {
  x: number;
  y: number;
  radius: number;
  name: string;
  /** میدان کوچک محلی که فقط در زوم عمیق کشیده می‌شود */
  local: boolean;
}

/**
 * میدان‌های روی بوم (همان‌هایی که `drawVectorBasemap` می‌کشد) به‌همراه نامشان.
 * در زوم شهر، میدان‌ها روی شبکه‌ی ۱۶خانه‌ای و کم‌تعدادند؛ در زوم محله چند
 * فلکه‌ی محلی هم اضافه می‌شود تا نام «میدان» هم دیده شود.
 */
export function planPlazas(options: {
  camera: Camera;
  width: number;
  height: number;
  scale: number;
}): PlazaSpot[] {
  const { camera, width, height, scale } = options;
  const frame = gridFrame(camera, width, height, scale);
  const { cellPx, i0, i1, j0, j1, sx, sy } = frame;
  const spots: PlazaSpot[] = [];

  for (let si = Math.floor(i0 / MAJOR_GRID); si <= Math.floor(i1 / MAJOR_GRID); si += 1) {
    for (let sj = Math.floor(j0 / MAJOR_GRID); sj <= Math.floor(j1 / MAJOR_GRID); sj += 1) {
      if (blockHash(si, sj, 7) <= 0.955) continue;
      const span = MAJOR_GRID * cellPx;
      const x0 = sx(si * MAJOR_GRID * frame.cellW);
      const y0 = sy(sj * MAJOR_GRID * frame.cellW);
      spots.push({
        x: x0 + span * (0.18 + blockHash(si, sj, 44) * 0.64),
        y: y0 + span * (0.18 + blockHash(si, sj, 45) * 0.64),
        radius: Math.max(9, span * (0.02 + blockHash(si, sj, 46) * 0.03)),
        name: pickName(si * 31 + sj, 44, SQUARE_NAMES),
        local: false,
      });
    }
  }

  // فلکه‌های محلی: فقط در زوم محله، تا نام «میدان» در نمای نزدیک هم باشد
  if (frame.mpp <= 5.5) {
    for (let ci = Math.floor(i0 / 8); ci <= Math.floor(i1 / 8); ci += 1) {
      for (let cj = Math.floor(j0 / 8); cj <= Math.floor(j1 / 8); cj += 1) {
        if (blockHash(ci, cj, 81) <= 0.62) continue;
        const span = 8 * cellPx;
        const x0 = sx(ci * 8 * frame.cellW);
        const y0 = sy(cj * 8 * frame.cellW);
        const x = x0 + span * (0.2 + blockHash(ci, cj, 82) * 0.6);
        const y = y0 + span * (0.2 + blockHash(ci, cj, 83) * 0.6);
        const radius = Math.max(7, span * (0.028 + blockHash(ci, cj, 84) * 0.02));
        const clash = spots.some((spot) => Math.hypot(spot.x - x, spot.y - y) < spot.radius * 3.2);
        if (clash) continue;
        spots.push({
          x,
          y,
          radius,
          name: pickName(ci * 37 + cj, 82, SQUARE_NAMES),
          local: true,
        });
      }
    }
  }

  return spots.filter(
    (spot) => spot.x > -80 && spot.x < width + 80 && spot.y > -80 && spot.y < height + 80,
  );
}

export interface PlaceLabelSpot {
  x: number;
  y: number;
  text: string;
  kind: 'neighborhood' | 'square';
  size: number;
  strength: number;
}

/**
 * برنامه‌ی نام محله/میدان، بدون رسم.
 * پله‌های ورود بر اساس «متر بر پیکسل» است: اول محله‌ها (نمای شهرک)، بعد
 * میدان‌ها (نمای محله) — هم‌راستا با همان چیزی که واقعاً روی بوم کشیده می‌شود.
 */
export function planPlaceLabels(options: {
  camera: Camera;
  width: number;
  height: number;
  scale: number;
  avoid?: LabelRect[];
}): PlaceLabelSpot[] {
  const { camera, width, height, scale } = options;
  const avoid = options.avoid ?? [];
  const blocked = (x: number, y: number) =>
    avoid.some(
      (rect) => x > rect.x - 14 && x < rect.x + rect.w + 14 && y > rect.y - 12 && y < rect.y + rect.h + 12,
    );
  const frame = gridFrame(camera, width, height, scale);
  const neighborhood = labelRamp(frame.mpp, 26, 13);
  const square = labelRamp(frame.mpp, 22, 11);
  if (neighborhood <= 0.015 && square <= 0.015) return [];

  const spots: PlaceLabelSpot[] = [];
  const used = new Set<string>();
  const boxes: Array<{ x: number; y: number }> = [];
  const far = (x: number, y: number, gap: number) =>
    boxes.every((box) => Math.hypot(box.x - x, box.y - y) > gap);

  if (neighborhood > 0.015) {
    for (let ci = Math.floor(frame.i0 / 8); ci <= Math.floor(frame.i1 / 8); ci += 1) {
      for (let cj = Math.floor(frame.j0 / 8); cj <= Math.floor(frame.j1 / 8); cj += 1) {
        const name = pickName(ci * 53 + cj, 33, NEIGHBORHOOD_NAMES);
        if (used.has(name)) continue;
        const x = frame.gx(ci * 8 + 4);
        const y = frame.gy(cj * 8 + 4);
        if (x < 90 || x > width - 90 || y < 70 || y > height - 90) continue;
        if (blocked(x, y)) continue;
        if (!far(x, y, Math.max(210, width * 0.24))) continue;
        used.add(name);
        boxes.push({ x, y });
        spots.push({ x, y, text: `محله‌ی ${name}`, kind: 'neighborhood', size: 17, strength: neighborhood });
      }
    }
  }

  if (square > 0.015) {
    for (const plaza of planPlazas(options)) {
      if (used.has(plaza.name)) continue;
      if (plaza.x < 80 || plaza.x > width - 80 || plaza.y < 60 || plaza.y > height - 80) continue;
      const y = plaza.y - plaza.radius - 12;
      if (blocked(plaza.x, y)) continue;
      if (!far(plaza.x, y, plaza.local ? 120 : 220)) continue;
      used.add(plaza.name);
      boxes.push({ x: plaza.x, y });
      spots.push({
        x: plaza.x,
        y,
        text: `میدان ${plaza.name}`,
        kind: 'square',
        size: plaza.local ? 15 : 17,
        strength: square,
      });
    }
  }

  return spots;
}

export function drawPlaceLabels(
  ctx: CanvasRenderingContext2D,
  options: VectorBasemapOptions,
): void {
  const { camera, pal, width, height, scale } = options;
  if (width <= 0 || height <= 0) return;
  const alpha = options.alpha ?? 1;
  if (alpha <= 0.02) return;
  const spots = planPlaceLabels({ camera, width, height, scale, avoid: options.avoid });
  if (!spots.length) return;
  const accent = options.accent ?? pal.accent;
  const colors = fabricColors(pal.dark, accent);
  const base = Math.min(1, ctx.globalAlpha || 1);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  spots.forEach((spot) => {
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.font = `600 ${spot.size}px Vazirmatn, Tahoma, sans-serif`;
    ctx.strokeStyle = colors.bg;
    ctx.lineWidth = spot.size * 0.46;
    ctx.globalAlpha = base * alpha * spot.strength * 0.9;
    ctx.strokeText(spot.text, 0, 0);
    ctx.fillStyle = pal.dark ? pal.inkDim : '#243447';
    ctx.globalAlpha = base * alpha * spot.strength;
    ctx.fillText(spot.text, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}
