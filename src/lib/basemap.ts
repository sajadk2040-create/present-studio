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
}

const M_PER_WORLD = 40075016.686;

/** اندازه‌ی بلوک‌های شهری (متر) که با زوم هم‌اندازه می‌مانند */
export const BLOCK_LADDER = [
  30, 45, 65, 90, 125, 170, 230, 320, 440, 600, 820, 1100, 1500, 2100, 2900, 4000,
];

/** هش پایدارِ دو‌متغیره؛ هر بلوک همیشه همان شکل را دارد */
export function blockHash(i: number, j: number, salt = 0): number {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(salt | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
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

/** اندازه‌ی بلوک بر حسب متر، طوری که روی صفحه حدود ۵۰ تا ۱۲۰ پیکسل باشد */
export function blockMetersFor(mpp: number): number {
  const target = mpp * 42;
  for (const value of BLOCK_LADDER) if (value >= target) return value;
  return BLOCK_LADDER[BLOCK_LADDER.length - 1];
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

  // اندازه‌ی خانه طوری انتخاب می‌شود که بلوک‌ها ریز دیده شوند و تعدادشان از حد نگذرد
  let blockMeters = blockMetersFor(mpp);
  let cellPx = blockMeters / mpp;
  let guard = 0;
  while ((width / cellPx) * (height / cellPx) > 1500 && guard < BLOCK_LADDER.length) {
    const idx = Math.max(0, BLOCK_LADDER.indexOf(blockMeters));
    blockMeters = BLOCK_LADDER[Math.min(BLOCK_LADDER.length - 1, idx + 1)];
    cellPx = blockMeters / mpp;
    guard += 1;
  }
  while (cellPx < 34 && guard < BLOCK_LADDER.length) {
    const idx = Math.max(0, BLOCK_LADDER.indexOf(blockMeters));
    if (idx === 0) break;
    blockMeters = BLOCK_LADDER[idx - 1];
    cellPx = blockMeters / mpp;
    guard += 1;
  }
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
  const isArterial = (index: number) => ((index % 5) + 5) % 5 === 0;
  const halfStreet = (index: number, salt: number) => {
    const base = 2.4 + blockHash(index, 0, salt) * 2.2;
    return (isArterial(index) ? base + 4.2 : base) / 2;
  };
  const vHalf = (i: number) => halfStreet(i, 21);
  const hHalf = (j: number) => halfStreet(j, 22);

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
      ctx.fillRect(sx(si * 8 * cellW), sy(sj * 8 * cellW), 8 * cellPx + 0.5, 8 * cellPx + 0.5);
    }
  }

  // بلوک‌ها (با ریزبخش و کوچه) و پارک‌ها
  for (let i = i0; i <= i1; i += 1) {
    for (let j = j0; j <= j1; j += 1) {
      // کمی ناهم‌ترازی در لبه‌ها تا شبکه خشک و «کاشی‌کاشی» دیده نشود
      const jx = (blockHash(i, j, 12) - 0.5) * 3;
      const jy = (blockHash(i, j, 13) - 0.5) * 3;
      const x0 = sx(i * cellW) + vHalf(i) + jx;
      const x1 = sx((i + 1) * cellW) - vHalf(i + 1) - jx;
      const y0 = sy(j * cellW) + hHalf(j) + jy;
      const y1 = sy((j + 1) * cellW) - hHalf(j + 1) - jy;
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
        if (Math.min(bw, bh) > 14 && blockHash(i, j, 3) < 0.82) {
          const pad = Math.min(bw, bh) * 0.1;
          const cols = Math.max(1, Math.min(4, Math.round((bw - pad * 2) / 13)));
          const rows = Math.max(1, Math.min(4, Math.round((bh - pad * 2) / 13)));
          const gw = (bw - pad * 2) / cols;
          const gh = (bh - pad * 2) / rows;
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
        }
      }
    }
  }

  // خیابان‌ها: خیابان محلی نازک و کم‌رنگ، شریان پهن‌تر با یک خط میانی
  ctx.lineCap = 'butt';
  for (let i = i0; i <= i1; i += 1) {
    const x = sx(i * cellW);
    if (x < -6 || x > width + 6) continue;
    const arterial = isArterial(i);
    ctx.strokeStyle = arterial ? colors.arterial : colors.localRoad;
    ctx.lineWidth = arterial ? 4.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
    if (arterial) {
      ctx.strokeStyle = colors.arterialLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  }
  for (let j = j0; j <= j1; j += 1) {
    const y = sy(j * cellW);
    if (y < -6 || y > height + 6) continue;
    const arterial = isArterial(j);
    ctx.strokeStyle = arterial ? colors.arterial : colors.localRoad;
    ctx.lineWidth = arterial ? 4.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    if (arterial) {
      ctx.strokeStyle = colors.arterialLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  // بزرگراه مورب و میدان در بعضی خوشه‌ها — پایدار و کم‌تعداد
  for (let si = Math.floor(i0 / 8); si <= Math.floor(i1 / 8); si += 1) {
    for (let sj = Math.floor(j0 / 8); sj <= Math.floor(j1 / 8); sj += 1) {
      const kind = blockHash(si, sj, 7);
      const x0 = sx(si * 8 * cellW);
      const y0 = sy(sj * 8 * cellW);
      const span = 8 * cellPx;
      if (kind < 0.14) {
        ctx.strokeStyle = colors.arterialLine;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + span);
        ctx.lineTo(x0 + span, y0);
        ctx.stroke();
        ctx.strokeStyle = colors.bg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + span);
        ctx.lineTo(x0 + span, y0);
        ctx.stroke();
      } else if (kind > 0.96) {
        const cx = x0 + span * 0.5;
        const cy = y0 + span * 0.5;
        const radius = Math.max(10, span * 0.09);
        ctx.fillStyle = colors.plaza;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = colors.arterial;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        for (let a = 0; a < 6; a += 1) {
          const angle = (a / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
          ctx.lineTo(cx + Math.cos(angle) * span * 0.5, cy + Math.sin(angle) * span * 0.5);
          ctx.stroke();
        }
      }
    }
  }

  ctx.restore();
  return { blockMeters, cellPx, cells };
}
