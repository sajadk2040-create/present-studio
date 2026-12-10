/**
 * رسم کاور روی یک فریم آماده — از ۱٫۷۰٫۰.
 *
 * این تابع فقط «پرده و متن» را می‌کشد؛ فریم پس‌زمینه از خود رندرر می‌آید.
 * ورودی‌اش فقط اعداد و تنظیم‌هاست تا هم در مرورگر و هم در آزمون (canvas
 * بدون مرورگر) یک نتیجه بدهد.
 */
import type { Project } from '../types';
import { buildPalette } from './themes';
import { coverText, type CoverStyle } from './cover';
import { FONT_FAMILY } from './renderer';

const font = (size: number, weight: number | string = 400) =>
  `${weight} ${Math.round(size)}px ${FONT_FAMILY}`;

const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = Number.parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(value)) return `rgba(255,255,255,${alpha})`;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r},${g},${b},${alpha})`;
};

/** شکستن متن به خطوط جا شده در عرض داده‌شده */
export function wrapCoverText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = next;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  return lines;
}

export interface CoverFrame {
  width: number;
  height: number;
}

/**
 * پرده‌ی تیره و متن کاور.
 * `ctx` باید از قبل فریم صحنه رویش کشیده شده باشد.
 */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  project: Project,
  style: CoverStyle,
  { width, height }: CoverFrame,
  now: Date = new Date(),
): void {
  const pal = buildPalette(project.theme, project.accent || undefined);
  const accent = project.accent || pal.accent;
  const ink = pal.dark ? '#f2f7fc' : '#0b1420';
  const inkDim = pal.dark ? 'rgba(226,238,250,0.78)' : 'rgba(11,20,32,0.72)';
  const inkFaint = pal.dark ? 'rgba(226,238,250,0.55)' : 'rgba(11,20,32,0.5)';
  const text = coverText(project, style, now);
  const k = Math.min(width / 1600, height / 900);
  const pad = 96 * k;
  const scrim = Math.max(0, Math.min(1, style.scrim));

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  /* ---------- پرده ---------- */
  if (scrim > 0.01) {
    ctx.fillStyle = hexToRgba('#04080e', scrim * 0.34);
    ctx.fillRect(0, 0, width, height);

    if (style.layout === 'center') {
      const radial = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.1,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.62,
      );
      radial.addColorStop(0, hexToRgba('#04080e', scrim * 0.55));
      radial.addColorStop(1, hexToRgba('#04080e', 0));
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
      // نوار افقی پشت متن تا عنوان روی نقشه‌ی شلوغ هم خوانا بماند
      const band = ctx.createLinearGradient(0, height * 0.3, 0, height * 0.72);
      band.addColorStop(0, hexToRgba('#04080e', 0));
      band.addColorStop(0.32, hexToRgba('#04080e', Math.min(0.92, scrim * 0.95)));
      band.addColorStop(0.68, hexToRgba('#04080e', Math.min(0.92, scrim * 0.95)));
      band.addColorStop(1, hexToRgba('#04080e', 0));
      ctx.fillStyle = band;
      ctx.fillRect(0, height * 0.3, width, height * 0.42);
    } else {
      const vertical = ctx.createLinearGradient(0, height, 0, height * (1 - 0.62));
      vertical.addColorStop(0, hexToRgba('#04080e', scrim * 0.92));
      vertical.addColorStop(0.55, hexToRgba('#04080e', scrim * 0.6));
      vertical.addColorStop(1, hexToRgba('#04080e', 0));
      ctx.fillStyle = vertical;
      ctx.fillRect(0, 0, width, height);
    }
  }

  /* ---------- برند بالا-راست ---------- */
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  if (text.brand) {
    ctx.font = font(22 * k, 700);
    ctx.fillStyle = inkFaint;
    ctx.fillText(text.brand, width - pad, pad);
    const brandWidth = ctx.measureText(text.brand).width;
    ctx.beginPath();
    ctx.arc(width - pad - brandWidth - 12 * k, pad - 7 * k, 4.5 * k, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
  }

  /* ---------- چیدمان متن ---------- */
  const panelWidth = width - pad * 2;
  const isPanel = style.layout === 'panel';
  const cardWidth = isPanel ? Math.min(panelWidth, width * 0.66) : panelWidth;
  const textMax = cardWidth - (isPanel ? 64 * k : 0);
  const titleSize = (isPanel ? 62 : 76) * k;
  const subtitleSize = (isPanel ? 27 : 31) * k;

  ctx.font = font(titleSize, 800);
  const titleLines = wrapCoverText(ctx, text.title, textMax, isPanel ? 2 : 3);
  ctx.font = font(subtitleSize, 400);
  const subtitleLines = wrapCoverText(ctx, text.subtitle, textMax, 2);

  const lineHeight = (size: number) => size * 1.32;
  const kickerSize = 23 * k;
  const metaSize = 22 * k;
  const blockHeight =
    (text.kicker ? kickerSize * 2.1 : 0) +
    titleLines.length * lineHeight(titleSize) +
    (subtitleLines.length ? 14 * k + subtitleLines.length * lineHeight(subtitleSize) : 0) +
    (text.date ? 18 * k + metaSize * 1.6 : 0) +
    26 * k;

  let cursorY: number;
  let anchorX: number;
  let cardTop = 0;
  let cardHeight = 0;

  if (style.layout === 'center') {
    cursorY = Math.max(pad + 40 * k, (height - blockHeight) / 2);
    anchorX = width / 2;
    ctx.textAlign = 'center';
  } else {
    cursorY = height - pad - blockHeight + 26 * k;
    anchorX = isPanel ? width - pad - 32 * k : width - pad;
    if (isPanel) {
      cardTop = cursorY - 30 * k;
      cardHeight = blockHeight + 8 * k;
      const x = width - pad - cardWidth;
      const radius = 18 * k;
      ctx.beginPath();
      ctx.roundRect(x, cardTop, cardWidth, cardHeight, radius);
      ctx.fillStyle = pal.dark ? 'rgba(6,12,19,0.78)' : 'rgba(255,255,255,0.86)';
      ctx.fill();
      ctx.lineWidth = 1.2 * k;
      ctx.strokeStyle = hexToRgba(accent, 0.35);
      ctx.stroke();
    }
  }

  const drawLines = (lines: string[], size: number, color: string, weight: number | string) => {
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    for (const line of lines) {
      ctx.fillText(line, anchorX, cursorY + size * 0.82);
      cursorY += lineHeight(size);
    }
  };

  if (text.kicker) {
    ctx.font = font(kickerSize, 700);
    ctx.fillStyle = accent;
    if (style.layout === 'center') {
      ctx.fillText(text.kicker, anchorX, cursorY + kickerSize * 0.9);
    } else {
      ctx.fillText(text.kicker, anchorX, cursorY + kickerSize * 0.9);
    }
    cursorY += kickerSize * 1.55;
    // خط لهجه زیر کیکر
    const barWidth = 64 * k;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(
      style.layout === 'center' ? anchorX - barWidth / 2 : anchorX - barWidth,
      cursorY + 2 * k,
      barWidth,
      4 * k,
      2 * k,
    );
    ctx.fill();
    cursorY += 16 * k;
  }

  drawLines(titleLines, titleSize, ink, 800);

  if (subtitleLines.length) {
    cursorY += 6 * k;
    drawLines(subtitleLines, subtitleSize, inkDim, 400);
  }

  if (text.date) {
    ctx.font = font(metaSize, 500);
    ctx.fillStyle = inkFaint;
    ctx.fillText(text.date, anchorX, cursorY + metaSize * 1.5);
  }

  ctx.restore();
}
