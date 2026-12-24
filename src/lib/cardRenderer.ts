/**
 * رندررِ Card Builder روی Canvas 2D.
 *
 * کارت و هر بلوک ابتدا در یک سطح محلی رسم می‌شوند و بعد با همان هندسهٔ
 * `projectCardPoint` به قاب منتقل می‌شوند. برای پرسپکتیو از مش کوچک استفاده
 * می‌کنیم؛ affine-only برای چرخشِ تخت کافی نیست و متن/تصویر را اعوجاج می‌دهد.
 * این فایل فقط رسم می‌کند؛ زمان و مقدارها از `cardMotion` می‌آیند.
 */
import type {
  BuilderCard,
  CardBlock,
  CardBuilderData,
  CardCornerRadii,
  CardFrame,
  CardMotionTrack,
  CardShapeSpec,
  CardShapeValue,
  CardTransform3D,
  MediaItem,
  Project,
  ThemeId,
} from '../types';
import {
  aspectSize,
  clamp,
  clamp01,
  mediaForBlock,
  projectCardPoint,
  sampleCard,
  tracksForCard,
  type CardFrameSize,
} from './cardMotion';
import { buildPalette, hexToRgba, type ThemePalette } from './themes';

export interface CardRenderOptions {
  accent?: string;
  theme?: ThemeId | string;
  background?: boolean;
  selectedBlockId?: string | null;
  guides?: boolean;
  /** رندرر پروژه می‌تواند کشِ تصویر خودش را بدهد. */
  imageFor?: (item: MediaItem) => HTMLImageElement | null;
  onImageLoad?: () => void;
}

interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
}

const imageCache = new Map<
  string,
  { image: HTMLImageElement | null; failed: boolean; loading: boolean }
>();

function cachedImage(item: MediaItem, onInvalidate?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(item.src);
  if (existing?.image) return existing.image;
  if (existing?.failed || existing?.loading || typeof Image === 'undefined') return null;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  const record = { image: null as HTMLImageElement | null, failed: false, loading: true };
  imageCache.set(item.src, record);
  image.onload = () => {
    record.image = image;
    record.loading = false;
    onInvalidate?.();
  };
  image.onerror = () => {
    record.failed = true;
    record.loading = false;
  };
  image.src = item.src;
  return null;
}

function surface(width: number, height: number): Surface | null {
  if (typeof document === 'undefined') return null;
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  // سطوح خیلی بزرگ برای هر فریم گران‌اند؛ نسبت را در سقف ۱۸۰۰ پیکسل نگه می‌داریم.
  const scale = Math.min(2, 1800 / Math.max(w, h, 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx, width: w, height: h };
}

/**
 * مسیر مستطیل با چهار گوشهٔ مستقل. مقدار مثبت quadratic round و مقدار
 * منفی خطِ chamfer می‌سازد؛ عددِ واحد برای سازگاری با پروژه‌های قدیمی است.
 */
function cornerPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number | readonly number[],
): void {
  const limit = Math.max(0, Math.min(width, height) / 2);
  const values = typeof radius === 'number' ? [radius, radius, radius, radius] : radius;
  const [nw, ne, se, sw] = [0, 1, 2, 3].map((index) =>
    Math.max(-limit, Math.min(limit, values[index] ?? 0)),
  ) as CardCornerRadii;
  ctx.beginPath();
  ctx.moveTo(x + nw, y);
  ctx.lineTo(x + width - ne, y);
  if (ne > 0) ctx.quadraticCurveTo(x + width, y, x + width, y + ne);
  else if (ne < 0) ctx.lineTo(x + width, y - ne);
  else ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + height - se);
  if (se > 0) ctx.quadraticCurveTo(x + width, y + height, x + width - se, y + height);
  else if (se < 0) ctx.lineTo(x + width - se, y + height);
  else ctx.lineTo(x + width, y + height);
  ctx.lineTo(x + sw, y + height);
  if (sw > 0) ctx.quadraticCurveTo(x, y + height, x, y + height - sw);
  else if (sw < 0) ctx.lineTo(x, y + height + sw);
  else ctx.lineTo(x, y + height);
  ctx.lineTo(x, y + nw);
  if (nw > 0) ctx.quadraticCurveTo(x, y, x + nw, y);
  else if (nw < 0) ctx.lineTo(x + nw, y);
  else ctx.lineTo(x, y);
  ctx.closePath();
}

function pixelCornerRadii(
  shape: CardShapeSpec,
  radius: number,
  width: number,
  height: number,
): number | CardCornerRadii {
  if (!shape.cornerRadii) return radius;
  const size = Math.min(width, height);
  return shape.cornerRadii.map((value) => value * size) as CardCornerRadii;
}

function polygonPath(ctx: CanvasRenderingContext2D, points: Array<{ x: number; y: number }>, width: number, height: number): void {
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = point.x * width;
    const y = point.y * height;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function shapePoints(shape: CardShapeSpec): Array<{ x: number; y: number }> {
  if (shape.points?.length) return shape.points;
  if (shape.kind === 'triangle') return [{ x: 0.5, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  if (shape.kind === 'polygon') {
    return Array.from({ length: 6 }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / 6;
      return { x: 0.5 + Math.cos(angle) * 0.5, y: 0.5 + Math.sin(angle) * 0.5 };
    });
  }
  return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
}

function traceShape(
  ctx: CanvasRenderingContext2D,
  shape: CardShapeSpec,
  width: number,
  height: number,
  radius: number,
): void {
  switch (shape.kind) {
    case 'ellipse':
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2, Math.max(0.1, width / 2), Math.max(0.1, height / 2), 0, 0, Math.PI * 2);
      break;
    case 'line':
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      break;
    case 'triangle':
    case 'polygon':
      polygonPath(ctx, shapePoints(shape), width, height);
      break;
    case 'rect':
    default:
      cornerPath(ctx, 0, 0, width, height, pixelCornerRadii(shape, radius, width, height));
      break;
  }
}

function paintShape(
  ctx: CanvasRenderingContext2D,
  shape: CardShapeValue,
  width: number,
  height: number,
  radius: number,
  color: string,
  alpha = 1,
): void {
  if (shape.kind === 'crossfade') {
    ctx.save();
    ctx.globalAlpha *= alpha * (1 - clamp01(shape.amount));
    paintShape(ctx, shape.from, width, height, radius, color);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= alpha * clamp01(shape.amount);
    paintShape(ctx, shape.to, width, height, radius, color);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  traceShape(ctx, shape, width, height, radius);
  if (shape.kind === 'line') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, Math.min(width, height) * 0.035);
    ctx.lineCap = 'round';
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function clipShape(ctx: CanvasRenderingContext2D, shape: CardShapeValue, width: number, height: number, radius: number): void {
  const spec = shape.kind === 'crossfade'
    ? shape.amount < 0.5 ? shape.from : shape.to
    : shape;
  // یک خط باز مسیرِ clip نیست؛ برای محتوای داخلِ چنین شکلی از کادرِ
  // مستطیلی استفاده می‌کنیم تا متن/تصویر به‌طور کامل ناپدید نشود.
  if (spec.kind === 'line') cornerPath(ctx, 0, 0, width, height, pixelCornerRadii(spec, radius, width, height));
  else traceShape(ctx, spec, width, height, radius);
  ctx.clip();
}

function fitText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number, startSize: number, weight: number): number {
  let size = startSize;
  ctx.font = `${weight} ${size}px Vazirmatn, Tahoma, sans-serif`;
  while (size > 8 && ctx.measureText(value).width > maxWidth) {
    size -= 1;
    ctx.font = `${weight} ${size}px Vazirmatn, Tahoma, sans-serif`;
  }
  return size;
}

function drawSingleLine(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  weight: number,
  color: string,
  align: CanvasTextAlign = 'right',
): void {
  if (!value) return;
  const fontSize = fitText(ctx, value, maxWidth, size, weight);
  ctx.font = `${weight} ${fontSize}px Vazirmatn, Tahoma, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.direction = 'rtl';
  ctx.fillText(value, x, y);
}

function drawParagraph(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  size: number,
  weight: number,
  color: string,
): void {
  if (!value) return;
  const lineHeight = Math.max(12, size * 1.45);
  const maxLines = Math.max(1, Math.floor(height / lineHeight));
  const words = value.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  ctx.font = `${weight} ${size}px Vazirmatn, Tahoma, sans-serif`;
  ctx.direction = 'rtl';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else line = candidate;
  }
  if (lines.length < maxLines && line) lines.push(line);
  const visible = lines.slice(0, maxLines);
  if (words.join(' ').length > visible.join(' ').length && visible.length) {
    let last = visible[visible.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
    visible[visible.length - 1] = `${last}…`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  visible.forEach((entry, index) => ctx.fillText(entry, x + width, y + size + index * lineHeight));
}

function drawGlyph(ctx: CanvasRenderingContext2D, block: CardBlock, width: number, height: number): void {
  const symbols: Record<string, string> = {
    truck: '➜',
    box: '▣',
    clock: '◷',
    pin: '●',
    chart: '▥',
    check: '✓',
    star: '★',
    globe: '◎',
    bolt: 'ϟ',
    users: '♟',
  };
  const size = Math.min(width, height) * 0.72;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  ctx.font = `700 ${size}px Vazirmatn, Tahoma, sans-serif`;
  ctx.fillStyle = block.color;
  ctx.fillText(symbols[block.icon ?? 'star'] ?? '★', width / 2, height / 2);
  ctx.restore();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
): void {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) return;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  ctx.drawImage(
    image,
    (sourceWidth - cropWidth) / 2,
    (sourceHeight - cropHeight) / 2,
    cropWidth,
    cropHeight,
    0,
    0,
    width,
    height,
  );
}

function drawBlockContent(
  ctx: CanvasRenderingContext2D,
  block: CardBlock,
  width: number,
  height: number,
  cardHeight: number,
  media: readonly MediaItem[],
  options: CardRenderOptions,
  palette: ThemePalette,
): void {
  const radius = block.radius * Math.min(width, height);
  if (block.kind === 'shape') {
    paintShape(ctx, block.shape, width, height, radius, block.color);
    return;
  }
  if (block.kind === 'image') {
    ctx.save();
    clipShape(ctx, block.shape, width, height, radius);
    const item = mediaForBlock(media, block);
    const image = item
      ? options.imageFor
        ? options.imageFor(item)
        : cachedImage(item, options.onImageLoad)
      : null;
    if (image?.width) drawImageCover(ctx, image, width, height);
    else {
      ctx.fillStyle = hexToRgba(palette.accent, 0.16);
      ctx.fillRect(0, 0, width, height);
      drawSingleLine(ctx, 'تصویر را انتخاب کنید', width / 2, height / 2, width - 12, Math.max(12, height * 0.08), 600, palette.inkDim, 'center');
    }
    ctx.restore();
    traceShape(ctx, block.shape.kind === 'crossfade' ? block.shape.to : block.shape, width, height, radius);
    ctx.strokeStyle = hexToRgba(palette.accent, 0.65);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return;
  }
  if (block.kind === 'icon') {
    drawGlyph(ctx, block, width, height);
    return;
  }
  const size = Math.max(10, (block.fontSize ?? 0.065) * cardHeight);
  if (block.kind === 'title') {
    drawSingleLine(ctx, block.text ?? '', width - 2, height * 0.72, width - 4, size, block.weight ?? 700, block.color);
  } else {
    drawParagraph(ctx, block.text ?? '', 2, 0, width - 4, height, size, block.weight ?? 500, block.color);
  }
}

function makeBlockSurface(
  block: CardBlock,
  cardWidth: number,
  cardHeight: number,
  media: readonly MediaItem[],
  options: CardRenderOptions,
  palette: ThemePalette,
): Surface | null {
  const width = Math.max(1, block.rect.width * cardWidth);
  const height = Math.max(1, block.rect.height * cardHeight);
  const result = surface(width, height);
  if (!result) return null;
  drawBlockContent(result.ctx, block, width, height, cardHeight, media, options, palette);
  return result;
}

function isNeutralTransform(transform: CardTransform3D): boolean {
  return (
    transform.mode === 'euler' &&
    Math.abs(transform.x) < 0.001 &&
    Math.abs(transform.y) < 0.001 &&
    Math.abs(transform.z) < 0.001 &&
    Math.abs(transform.angle) < 0.001 &&
    Math.abs(transform.depth) < 0.001 &&
    Math.abs(transform.scale - 1) < 0.001 &&
    (transform.perspective === 0 || Math.abs(transform.pivot.z) < 0.001)
  );
}

function quadIsAffine(quad: Array<{ x: number; y: number }>): boolean {
  const [a, b, c, d] = quad;
  return (
    Math.abs(a.x + c.x - b.x - d.x) < 0.75 &&
    Math.abs(a.y + c.y - b.y - d.y) < 0.75
  );
}

/**
 * رسم یک سطح با تبدیل سه‌بعدی. در حالت affine از یک drawImage استفاده می‌شود؛
 * در پرسپکتیو واقعی، مش ۸×۸ همان سطح را روی چهارگوش projected می‌کشد.
 */
function drawTransformedSurface(
  ctx: CanvasRenderingContext2D,
  source: Surface,
  rect: { x: number; y: number; width: number; height: number },
  transform: CardTransform3D,
  frame: CardFrameSize,
  alpha: number,
): void {
  if (alpha <= 0.001) return;
  const width = rect.width * frame.width;
  const height = rect.height * frame.height;
  if (width <= 0 || height <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (isNeutralTransform(transform)) {
    ctx.drawImage(source.canvas, 0, 0, source.canvas.width, source.canvas.height, rect.x * frame.width, rect.y * frame.height, width, height);
    ctx.restore();
    return;
  }
  const quad = [
    projectCardPoint({ x: 0, y: 0 }, rect, transform, frame),
    projectCardPoint({ x: width, y: 0 }, rect, transform, frame),
    projectCardPoint({ x: width, y: height }, rect, transform, frame),
    projectCardPoint({ x: 0, y: height }, rect, transform, frame),
  ];
  if (quadIsAffine(quad)) {
    const [a, b, c, d] = quad;
    ctx.transform(
      (b.x - a.x) / width,
      (b.y - a.y) / width,
      (d.x - a.x) / height,
      (d.y - a.y) / height,
      a.x,
      a.y,
    );
    ctx.drawImage(source.canvas, 0, 0, source.canvas.width, source.canvas.height, 0, 0, width, height);
    ctx.restore();
    return;
  }
  // clipِ بیرونی از درزهای مش جلوگیری می‌کند؛ هر سلول فقط تقریب محلیِ
  // پرسپکتیو است و با کوچک‌شدن سلول خطای آن کمتر می‌شود.
  ctx.beginPath();
  quad.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
  ctx.closePath();
  ctx.clip();
  const columns = 8;
  const rows = 8;
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x0 = column * cellWidth;
      const y0 = row * cellHeight;
      const x1 = x0 + cellWidth;
      const y1 = y0 + cellHeight;
      const p00 = projectCardPoint({ x: x0, y: y0 }, rect, transform, frame);
      const p10 = projectCardPoint({ x: x1, y: y0 }, rect, transform, frame);
      const p01 = projectCardPoint({ x: x0, y: y1 }, rect, transform, frame);
      const sx = (x0 / width) * source.canvas.width;
      const sy = (y0 / height) * source.canvas.height;
      const sw = (cellWidth / width) * source.canvas.width;
      const sh = (cellHeight / height) * source.canvas.height;
      ctx.save();
      ctx.transform(
        (p10.x - p00.x) / cellWidth,
        (p10.y - p00.y) / cellWidth,
        (p01.x - p00.x) / cellHeight,
        (p01.y - p00.y) / cellHeight,
        p00.x,
        p00.y,
      );
      // کمی هم‌پوشانی برای جلوگیری از خطِ روشن بین سلول‌ها.
      ctx.drawImage(source.canvas, sx, sy, sw, sh, 0, 0, cellWidth + 0.35, cellHeight + 0.35);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** رسمِ پس‌زمینهٔ مستقل برای پیش‌نمایش Builder. */
function drawBackground(ctx: CanvasRenderingContext2D, frame: CardFrameSize, palette: ThemePalette): void {
  const gradient = ctx.createLinearGradient(0, 0, frame.width, frame.height);
  gradient.addColorStop(0, palette.bgFrom);
  gradient.addColorStop(1, palette.bgTo);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, frame.width, frame.height);
  const glow = ctx.createRadialGradient(frame.width * 0.75, frame.height * 0.2, 10, frame.width * 0.75, frame.height * 0.2, Math.max(frame.width, frame.height) * 0.8);
  glow.addColorStop(0, hexToRgba(palette.accent, 0.16));
  glow.addColorStop(1, hexToRgba(palette.accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, frame.width, frame.height);
  ctx.fillStyle = palette.grid;
  const gap = Math.max(32, Math.round(Math.min(frame.width, frame.height) / 24));
  for (let x = gap; x < frame.width; x += gap) {
    for (let y = gap; y < frame.height; y += gap) ctx.fillRect(x, y, 1.5, 1.5);
  }
}

/**
 * فریمِ کاملِ یک کارت در زمان داده‌شده. `frame` منطقی است (مثلاً ۱۶۰۰×۹۰۰)،
 * نه اندازهٔ فیزیکی canvas؛ DPR بیرون از این تابع اعمال می‌شود.
 */
export function renderCardFrame(
  ctx: CanvasRenderingContext2D,
  card: BuilderCard,
  tracks: readonly CardMotionTrack[],
  media: readonly MediaItem[],
  time: number,
  frame: CardFrameSize,
  options: CardRenderOptions = {},
): void {
  const palette = buildPalette(options.theme, options.accent);
  const sampled = sampleCard(card, tracks, time);
  ctx.save();
  if (options.background !== false) drawBackground(ctx, frame, palette);
  const current = sampled.current;
  if (current.opacity <= 0.001) {
    ctx.restore();
    return;
  }
  const rect = {
    x: current.frame.x * frame.width,
    y: current.frame.y * frame.height,
    width: current.frame.width * frame.width,
    height: current.frame.height * frame.height,
  };
  const cardSurface = surface(rect.width, rect.height);
  if (!cardSurface) {
    ctx.restore();
    return;
  }
  const cardCtx = cardSurface.ctx;
  const cardWidth = rect.width;
  const cardHeight = rect.height;
  const radius = current.radius * Math.min(cardWidth, cardHeight);
  // بدنه؛ opacity کلی کارت هنگام انتقال سطح اعمال می‌شود.
  paintShape(cardCtx, current.shape, cardWidth, cardHeight, radius, current.color);
  cardCtx.save();
  clipShape(cardCtx, current.shape, cardWidth, cardHeight, radius);
  cardCtx.globalAlpha *= current.contentOpacity;
  const orderedBlocks = [...sampled.blocks];
  // ترتیب آرایه = ترتیبِ زِندگی؛ بلوک‌های بعدی روی قبلی‌ها می‌نشینند.
  for (const block of orderedBlocks) {
    const blockSurface = makeBlockSurface(block, cardWidth, cardHeight, media, options, palette);
    if (!blockSurface) continue;
    drawTransformedSurface(
      cardCtx,
      blockSurface,
      block.rect,
      block.transform,
      { width: cardWidth, height: cardHeight },
      block.opacity,
    );
    if (options.guides && options.selectedBlockId === block.id) {
      cardCtx.save();
      cardCtx.globalAlpha = 0.9;
      cardCtx.setLineDash([8, 6]);
      cardCtx.strokeStyle = palette.accent;
      cardCtx.lineWidth = 2;
      cardCtx.strokeRect(block.rect.x * cardWidth, block.rect.y * cardHeight, block.rect.width * cardWidth, block.rect.height * cardHeight);
      cardCtx.restore();
    }
  }
  cardCtx.restore();
  // قابِ بدنه، برای خوانایی روی تصویر و شکل‌های مورف.
  cardCtx.save();
  traceShape(cardCtx, current.shape.kind === 'crossfade' ? current.shape.to : current.shape, cardWidth, cardHeight, radius);
  cardCtx.strokeStyle = hexToRgba(palette.accent, 0.55);
  cardCtx.lineWidth = 2;
  cardCtx.stroke();
  cardCtx.restore();

  // سایهٔapprox روی قاب projected؛ خودِ سطح با همان تبدیل رسم می‌شود.
  const normalizedRect = {
    x: current.frame.x,
    y: current.frame.y,
    width: current.frame.width,
    height: current.frame.height,
  };
  drawTransformedSurface(ctx, cardSurface, normalizedRect, current.transform, frame, current.opacity);
  ctx.restore();
}

/** کمکی برای callerهای React: ابعاد منطقیِ همان نسبت. */
export function cardFrameSize(
  aspect: CardFrame['aspect'],
  custom?: { width: number; height: number },
): CardFrameSize {
  return aspectSize(aspect, custom);
}

/** دادهٔ پروژه برای رندررِ صحنه؛ اگر کارت به صحنه وصل نباشد null برمی‌گرداند. */
export function cardForScene(project: Project, sceneId: string): { card: BuilderCard; tracks: CardMotionTrack[]; data: CardBuilderData } | null {
  const scene = project.scenes.find((entry) => entry.id === sceneId);
  const id = scene?.cardBuilderId;
  if (!id || !project.cardBuilder) return null;
  const card = project.cardBuilder.cards.find((entry) => entry.id === id);
  if (!card) return null;
  const tracks = tracksForCard(project.cardBuilder, id);
  return { card, tracks, data: project.cardBuilder };
}
