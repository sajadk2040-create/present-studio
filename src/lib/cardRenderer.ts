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
  CardPoint,
  CardRect,
  CardReusableItem,
  CardSceneImageRegion,
  CardSceneTextRange,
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
  normalizeTransform,
  projectCardPoint,
  sampleCard,
  type CardFrameSize,
  type SampledSubpart,
} from './cardMotion';
import {
  chartPlotRect,
  chartSliceGeometry,
  normalizeProgressData,
  normalizeRadioData,
  normalizeToggleData,
  progressRatio,
  radioOptionRect,
  subpartRect,
  tableCellRect,
  tableCellSubpartId,
  tableLayout,
  tableRowRect,
  tableRowSubpartId,
} from './cardData';
import { layoutCardText } from './cardText';
import { coverCrop } from './imageRegion';
import { effectiveCard } from './sceneDirector';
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
  /** Placement of this card instance in the scene's normalized frame. */
  placement?: CardRect;
  /** Outer 3D placement transform, applied after the card's own motion. */
  placementTransform?: CardTransform3D;
  /** Newspaper-style content scrolling, in card-normalized units. */
  scroll?: CardPoint;
  /** Optional range/region metadata for editor overlays; rendering of cues is
   * driven by the shared scene-frame resolver, not by phrase guessing. */
  textRanges?: CardSceneTextRange[];
  imageRegions?: CardSceneImageRegion[];
  /** Editor preview can inspect a base state without changing playback initial. */
  baseState?: 'closed' | 'open';
  /** Resolve project-level reusable placements before drawing. */
  reusableItems?: readonly CardReusableItem[];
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

/**
 * Soften only the alpha edge of a block/card surface. The mask is blurred,
 * while the content itself keeps its original pixels; this is different from
 * a canvas filter that would blur text and images too.
 */
function featherSurface(
  ctx: CanvasRenderingContext2D,
  shape: CardShapeValue,
  width: number,
  height: number,
  radius: number,
  feather: number | undefined,
): void {
  const amount = Math.max(0, Math.min(0.25, feather ?? 0));
  if (amount <= 0 || typeof document === 'undefined') return;
  const mask = surface(width, height);
  if (!mask) return;
  const pixels = amount * Math.min(width, height);
  const scale = mask.canvas.width / Math.max(1, width);
  mask.ctx.save();
  mask.ctx.filter = `blur(${Math.max(0.1, pixels * scale)}px)`;
  paintShape(mask.ctx, shape, width, height, radius, '#ffffff');
  mask.ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask.canvas, 0, 0, mask.canvas.width, mask.canvas.height, 0, 0, width, height);
  ctx.restore();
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
  singleLine = false,
): void {
  if (!value) return;
  ctx.font = `${weight} ${size}px Vazirmatn, Tahoma, sans-serif`;
  const layout = layoutCardText({
    text: value,
    width: Math.max(1, width),
    height,
    fontSize: size,
    weight,
    direction: 'rtl',
    singleLine,
    ellipsis: true,
    measure: (entry) => ctx.measureText(entry).width,
  });
  ctx.fillStyle = color;
  layout.lines.forEach((line) => {
    ctx.direction = line.direction;
    ctx.textAlign = line.direction === 'rtl' ? 'right' : 'left';
    const textX = line.direction === 'rtl' ? x + width : x;
    ctx.fillText(line.text, textX, y + size + line.y);
  });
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
  const crop = coverCrop(sourceWidth, sourceHeight, width, height);
  ctx.drawImage(
    image,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    width,
    height,
  );
}

function subpartState(states: Record<string, SampledSubpart> | undefined, id: string): SampledSubpart {
  return states?.[id] ?? { opacity: 1, progress: 1 };
}

function subpartTransform(state: SampledSubpart): CardTransform3D {
  return state.transform ?? normalizeTransform({});
}

/** Apply the 2D part of a subpart transform to lightweight element drawing. */
function applySubpart2DTransform(
  ctx: CanvasRenderingContext2D,
  state: SampledSubpart,
  cx: number,
  cy: number,
): void {
  const transform = subpartTransform(state);
  const angle = (transform.z ?? 0) * Math.PI / 180;
  if (Math.abs(angle) < 0.0001 && Math.abs(transform.scale - 1) < 0.0001) return;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(transform.scale, transform.scale);
  ctx.translate(-cx, -cy);
}

/** Project a subpart center with the same rect/transform used by its surface. */
function projectedSubpartCenter(
  state: SampledSubpart,
  fallback: CardRect,
  width: number,
  height: number,
): { x: number; y: number; scale: number } {
  const rect = state.rect ?? fallback;
  const projected = projectCardPoint(
    { x: (rect.width * width) / 2, y: (rect.height * height) / 2, z: 0 },
    rect,
    subpartTransform(state),
    { width, height },
  );
  return { x: projected.x, y: projected.y, scale: projected.scale };
}

/**
 * Render one subpart into its fallback rectangle, then let the ordinary
 * projected-surface path scale/move/rotate it. This keeps 3D transforms and
 * highlight projection on exactly the same code path as card/block motion.
 * The callback draws in fallback-local pixel coordinates.
 */
function drawSubpartSurface(
  ctx: CanvasRenderingContext2D,
  state: SampledSubpart,
  fallback: CardRect,
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D, surfaceWidth: number, surfaceHeight: number) => void,
): void {
  const fallbackWidth = Math.max(1, fallback.width * width);
  const fallbackHeight = Math.max(1, fallback.height * height);
  const result = surface(fallbackWidth, fallbackHeight);
  if (!result) return;
  draw(result.ctx, fallbackWidth, fallbackHeight);
  drawTransformedSurface(
    ctx,
    result,
    state.rect ?? fallback,
    subpartTransform(state),
    { width, height },
    state.opacity,
  );
}

function drawRadioBlock(
  ctx: CanvasRenderingContext2D,
  block: CardBlock,
  width: number,
  height: number,
  palette: ThemePalette,
  states: Record<string, SampledSubpart> | undefined,
): void {
  const data = normalizeRadioData(block.radio);
  if (!data.options.length) return;
  ctx.save();
  // Radio options inherit the card surface instead of painting a second
  // panel; otherwise a light card gets an unrelated gray rectangle.
  data.options.forEach((option, index) => {
    const fallback = radioOptionRect(data, index);
    if (!fallback) return;
    const state = subpartState(states, option.id);
    const wellState = subpartState(states, 'well');
    const dotState = subpartState(states, 'dot');
    const labelState = subpartState(states, 'label');
    const selected = data.selectedId !== undefined
      ? option.id === data.selectedId
      : data.options.length === 1 && (data.checked ?? false);
    const disabled = data.disabled || option.disabled;
    drawSubpartSurface(ctx, state, fallback, width, height, (surfaceCtx, surfaceWidth, surfaceHeight) => {
      const radius = Math.max(3, Math.min(surfaceWidth, surfaceHeight) * 0.22);
      const cx = radius + 4;
      const cy = surfaceHeight / 2;
      surfaceCtx.save();
      surfaceCtx.globalAlpha *= state.progress * (disabled ? 0.45 : 1);
      surfaceCtx.save();
      surfaceCtx.globalAlpha *= wellState.opacity * wellState.progress;
      applySubpart2DTransform(surfaceCtx, wellState, cx, cy);
      surfaceCtx.strokeStyle = hexToRgba(palette.ink, 0.42);
      surfaceCtx.lineWidth = Math.max(1.2, radius * 0.12);
      surfaceCtx.beginPath(); surfaceCtx.arc(cx, cy, radius, 0, Math.PI * 2); surfaceCtx.stroke();
      surfaceCtx.restore();
      if (selected) {
        surfaceCtx.save();
        // The well/label belong to the option; the check recipe owns only the
        // stable `dot` subpart.  Keep those animations independent.
        surfaceCtx.globalAlpha *= dotState.opacity * dotState.progress;
        const dotOffsetX = dotState.rect ? (dotState.rect.x - fallback.x) * width : 0;
        const dotOffsetY = dotState.rect ? (dotState.rect.y - fallback.y) * height : 0;
        const dotCx = cx + dotOffsetX;
        const dotCy = cy + dotOffsetY;
        surfaceCtx.fillStyle = dotState.color ?? state.color ?? block.color ?? palette.accent;
        applySubpart2DTransform(surfaceCtx, dotState, dotCx, dotCy);
        surfaceCtx.beginPath(); surfaceCtx.arc(dotCx, dotCy, Math.max(0.1, radius * 0.48), 0, Math.PI * 2); surfaceCtx.fill();
        surfaceCtx.restore();
      }
      if (surfaceWidth > radius * 3) {
        surfaceCtx.save();
        surfaceCtx.globalAlpha *= labelState.opacity * labelState.progress;
        const labelCx = radius * 2 + 10 + Math.max(0, surfaceWidth - radius * 2 - 14) / 2;
        applySubpart2DTransform(surfaceCtx, labelState, labelCx, cy);
        // Radio labels are drawn in a preview surface that is later scaled
        // with the card.  A fixed 15px cap makes them unreadable in a compact
        // block, so let the option height determine the type size instead.
        drawSingleLine(surfaceCtx, option.label, radius * 2 + 10, cy + radius * 0.35, surfaceWidth - radius * 2 - 14, Math.max(9, Math.min(30, surfaceHeight * 0.34)), 500, labelState.color ?? palette.ink, 'left');
        surfaceCtx.restore();
      }
      surfaceCtx.restore();
    });
  });
  ctx.restore();
}

function drawToggleBlock(
  ctx: CanvasRenderingContext2D,
  block: CardBlock,
  width: number,
  height: number,
  palette: ThemePalette,
  states: Record<string, SampledSubpart> | undefined,
): void {
  const data = normalizeToggleData(block.toggle);
  const trackState = subpartState(states, 'track');
  const thumbState = subpartState(states, 'thumb');
  const labelState = subpartState(states, 'label');
  const trackFallback = subpartRect(block, 'track') ?? { x: 0, y: 0.3, width: 0.55, height: 0.4 };
  const thumbFallback = subpartRect(block, 'thumb') ?? { x: data.on ? 0.38 : 0.04, y: 0.35, width: 0.17, height: 0.3 };
  const labelFallback = subpartRect(block, 'label') ?? { x: 0.62, y: 0, width: 0.38, height: 1 };
  const trackRect = trackState.rect ?? trackFallback;
  const thumbRect = thumbState.rect ?? thumbFallback;
  const labelRect = labelState.rect ?? labelFallback;
  const x = trackRect.x * width;
  const y = trackRect.y * height;
  const trackWidth = Math.max(1, trackRect.width * width);
  const trackHeight = Math.max(2, trackRect.height * height);
  const thumbX = thumbRect.x * width;
  const thumbY = thumbRect.y * height;
  const thumbWidth = Math.max(2, thumbRect.width * width);
  const thumbHeight = Math.max(2, thumbRect.height * height);
  const trackCx = x + trackWidth / 2;
  const trackCy = y + trackHeight / 2;
  const thumbCx = thumbX + thumbWidth / 2;
  const thumbCy = thumbY + thumbHeight / 2;
  ctx.save();
  ctx.globalAlpha *= trackState.opacity * trackState.progress * (data.disabled ? 0.45 : 1);
  ctx.fillStyle = trackState.color ?? hexToRgba(data.on ? palette.accent : palette.ink, data.on ? 0.72 : 0.16);
  applySubpart2DTransform(ctx, trackState, trackCx, trackCy);
  cornerPath(ctx, x, y, trackWidth, trackHeight, trackHeight / 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= thumbState.opacity * thumbState.progress * (data.disabled ? 0.45 : 1);
  ctx.fillStyle = thumbState.color ?? palette.panel;
  applySubpart2DTransform(ctx, thumbState, thumbCx, thumbCy);
  ctx.beginPath();
  ctx.ellipse(thumbCx, thumbCy, Math.max(0.1, thumbWidth / 2), Math.max(0.1, thumbHeight / 2), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (data.label) {
    ctx.save();
    ctx.globalAlpha *= labelState.opacity * labelState.progress;
    const labelCx = (labelRect.x + labelRect.width / 2) * width;
    const labelCy = (labelRect.y + labelRect.height / 2) * height;
    applySubpart2DTransform(ctx, labelState, labelCx, labelCy);
    drawSingleLine(ctx, data.label, (labelRect.x + labelRect.width) * width, labelCy + 4, Math.max(10, labelRect.width * width), Math.max(10, Math.min(16, height * 0.28)), 500, labelState.color ?? palette.ink, 'left');
    ctx.restore();
  }
}

function drawProgressBlock(
  ctx: CanvasRenderingContext2D,
  block: CardBlock,
  width: number,
  height: number,
  palette: ThemePalette,
  states: Record<string, SampledSubpart> | undefined,
): void {
  const data = normalizeProgressData(block.progress);
  const ratio = progressRatio(data);
  const trackState = subpartState(states, 'track');
  const fillState = subpartState(states, 'fill');
  const thumbState = subpartState(states, 'thumb');
  const labelState = subpartState(states, 'label');
  const valueState = subpartState(states, 'valueLabel');
  const trackFallback = subpartRect(block, 'track') ?? { x: 0, y: 0.35, width: 1, height: 0.3 };
  const trackRect = trackState.rect ?? trackFallback;
  const trackX = trackRect.x * width;
  const trackY = trackRect.y * height;
  const trackWidth = Math.max(1, trackRect.width * width);
  const trackHeight = Math.max(2, trackRect.height * height);
  const rtl = data.direction === 'rtl';
  const fillFallback = subpartRect(block, 'fill') ?? {
    x: rtl ? 1 - ratio : 0,
    y: 0.35,
    width: ratio,
    height: 0.3,
  };
  const fillRect = fillState.rect ?? fillFallback;
  const fillY = fillRect.y * height;
  const fillHeight = Math.max(2, fillRect.height * height);
  const fullFillWidth = Math.max(0, fillRect.width * width);
  const fillWidth = fullFillWidth * fillState.progress;
  // A position track moves the fill's own rect.  Without one, the shared
  // geometry keeps LTR/RTL anchoring and the progress reveal in sync.
  const fillX = rtl ? fillRect.x * width + fullFillWidth - fillWidth : fillRect.x * width;
  const thumbCenter = rtl ? fillX : fillX + fillWidth;
  const thumbFallback = { x: (thumbCenter / Math.max(1, width)) - 0.09, y: 0.25, width: 0.18, height: 0.5 };
  const thumbRect = thumbState.rect ?? thumbFallback;
  // The old 18% × 50% fallback became a large ellipse on a wide progress
  // block.  Keep its normalized center for motion/hit testing, but draw a
  // small pixel-circle whose size follows the track rather than the block's
  // aspect ratio.
  const thumbDiameter = Math.max(6, Math.min(trackHeight * 1.25, trackWidth * 0.08));
  const thumbRadius = thumbDiameter / 2;
  const rawThumbCx = (thumbRect.x + thumbRect.width / 2) * width;
  const rawThumbCy = (thumbRect.y + thumbRect.height / 2) * height;
  const thumbCx = thumbState.rect
    ? rawThumbCx
    : clamp(rawThumbCx, Math.min(thumbRadius, width / 2), Math.max(width - thumbRadius, width / 2));
  const thumbCy = rawThumbCy;
  const labelRect = labelState.rect ?? subpartRect(block, 'label') ?? { x: 0, y: 0, width: 1, height: 0.3 };
  const valueRect = valueState.rect ?? subpartRect(block, 'valueLabel') ?? { x: 0, y: 0.7, width: 1, height: 0.3 };
  const trackCx = trackX + trackWidth / 2;
  const trackCy = trackY + trackHeight / 2;
  ctx.save();
  ctx.globalAlpha *= trackState.opacity;
  ctx.fillStyle = trackState.color ?? hexToRgba(palette.ink, 0.13);
  applySubpart2DTransform(ctx, trackState, trackCx, trackCy);
  cornerPath(ctx, trackX, trackY, trackWidth, trackHeight, trackHeight / 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= fillState.opacity;
  ctx.fillStyle = fillState.color ?? block.color ?? palette.accent;
  applySubpart2DTransform(ctx, fillState, fillX + fillWidth / 2, fillY + fillHeight / 2);
  if (fillWidth > 0.1) {
    cornerPath(ctx, fillX, fillY, fillWidth, fillHeight, fillHeight / 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= thumbState.opacity * thumbState.progress;
  ctx.fillStyle = thumbState.color ?? block.color ?? palette.accent;
  // Keep the knob border dark in both shells; a white ring reads as a stray
  // selection handle rather than part of the progress bar.
  ctx.strokeStyle = palette.dark ? palette.panelStrong : palette.ink;
  ctx.lineWidth = Math.max(1, thumbDiameter * 0.06);
  applySubpart2DTransform(ctx, thumbState, thumbCx, thumbCy);
  ctx.beginPath();
  ctx.arc(thumbCx, thumbCy, thumbRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (data.label) {
    ctx.save();
    ctx.globalAlpha *= labelState.opacity * labelState.progress;
    const labelCx = (labelRect.x + labelRect.width / 2) * width;
    const labelCy = (labelRect.y + labelRect.height / 2) * height;
    applySubpart2DTransform(ctx, labelState, labelCx, labelCy);
    drawSingleLine(ctx, data.label, (labelRect.x + labelRect.width) * width, (labelRect.y + labelRect.height) * height, Math.max(10, labelRect.width * width), Math.max(10, Math.min(16, height * 0.2)), 600, labelState.color ?? palette.ink, 'left');
    ctx.restore();
  }
  if (data.showValue ?? true) {
    const value = data.indeterminate ? '—' : `${Number(data.value.toFixed(2))}${data.unit ?? ''}`;
    ctx.save();
    ctx.globalAlpha *= valueState.opacity * valueState.progress;
    const valueCx = (valueRect.x + valueRect.width / 2) * width;
    const valueCy = (valueRect.y + valueRect.height / 2) * height;
    applySubpart2DTransform(ctx, valueState, valueCx, valueCy);
    drawSingleLine(ctx, value, (valueRect.x + valueRect.width) * width, (valueRect.y + valueRect.height) * height, Math.max(10, valueRect.width * width), Math.max(9, Math.min(14, height * 0.18)), 500, valueState.color ?? palette.inkDim, 'right');
    ctx.restore();
  }
}

function drawChartBlock(
  ctx: CanvasRenderingContext2D,
  block: CardBlock,
  width: number,
  height: number,
  palette: ThemePalette,
  states: Record<string, SampledSubpart> | undefined,
): void {
  const chart = block.chart;
  if (!chart?.points.length) return;
  const points = chart.points;
  const plot = chartPlotRect(block);
  const plotX = plot.x * width;
  const plotY = plot.y * height;
  const plotWidth = Math.max(1, plot.width * width);
  const plotHeight = Math.max(1, plot.height * height);
  ctx.save();
  // Keep charts transparent so the card theme remains the background.
  ctx.strokeStyle = hexToRgba(palette.ink, 0.12);
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i += 1) {
    const y = plotY + (plotHeight * i) / 3;
    ctx.beginPath(); ctx.moveTo(plotX, y); ctx.lineTo(plotX + plotWidth, y); ctx.stroke();
  }
  if (chart.kind === 'bar') {
    points.forEach((point) => {
      const state = subpartState(states, point.id);
      const fallback = subpartRect(block, point.id, { width, height });
      if (!fallback) return;
      drawSubpartSurface(ctx, state, fallback, width, height, (surfaceCtx, surfaceWidth, surfaceHeight) => {
        const barHeight = surfaceHeight * state.progress;
        surfaceCtx.fillStyle = state.color ?? point.color ?? palette.accent;
        surfaceCtx.fillRect(0, surfaceHeight - barHeight, surfaceWidth, Math.max(0.1, barHeight));
      });
      if (state.progress > 0.001 && state.opacity > 0.001) {
        const center = projectedSubpartCenter(state, fallback, width, height);
        ctx.save();
        ctx.globalAlpha *= state.opacity * state.progress;
        drawSingleLine(ctx, point.label, center.x, Math.min(height - 6, center.y + fallback.height * height * 0.5 + 14), Math.max(20, (state.rect ?? fallback).width * width * 1.25), Math.max(9, Math.min(14, height * 0.035)), 500, palette.inkDim, 'center');
        ctx.restore();
      }
    });
  } else if (chart.kind === 'line') {
    const coords = points.map((point) => {
      const state = subpartState(states, point.id);
      const fallback = subpartRect(block, point.id, { width, height }) ?? { x: 0, y: 0, width: 0.11, height: 0.11 };
      return { point, state, fallback, center: projectedSubpartCenter(state, fallback, width, height) };
    });
    ctx.save();
    ctx.lineWidth = Math.max(2, height * 0.012);
    coords.forEach((entry, index) => {
      if (!index) return;
      const previous = coords[index - 1];
      const alpha = Math.min(previous.state.opacity, entry.state.opacity) * Math.min(previous.state.progress, entry.state.progress);
      if (alpha <= 0.001) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.strokeStyle = entry.state.color ?? entry.point.color ?? palette.accent;
      ctx.beginPath(); ctx.moveTo(previous.center.x, previous.center.y); ctx.lineTo(entry.center.x, entry.center.y); ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
    coords.forEach((entry) => {
      const { point, state, fallback, center } = entry;
      drawSubpartSurface(ctx, state, fallback, width, height, (surfaceCtx, surfaceWidth, surfaceHeight) => {
        const radius = Math.max(2, Math.min(surfaceWidth, surfaceHeight) * 0.32) * state.progress;
        surfaceCtx.fillStyle = state.color ?? point.color ?? palette.accent;
        surfaceCtx.beginPath();
        surfaceCtx.arc(surfaceWidth / 2, surfaceHeight / 2, radius, 0, Math.PI * 2);
        surfaceCtx.fill();
      });
      if (state.progress > 0.001 && state.opacity > 0.001) {
        ctx.save();
        ctx.globalAlpha *= state.opacity * state.progress;
        drawSingleLine(ctx, point.label, center.x, Math.min(height - 6, center.y + 22), 70, Math.max(9, Math.min(14, height * 0.035)), 500, palette.inkDim, 'center');
        ctx.restore();
      }
    });
  } else {
    const slices = chartSliceGeometry(block, { width, height });
    const total = points.reduce((sum, point) => sum + Math.max(0, point.value), 0);
    const cx = (slices[0]?.cx ?? plot.x + plot.width / 2) * width;
    const cy = (slices[0]?.cy ?? plot.y + plot.height / 2) * height;
    const rx = (slices[0]?.rx ?? plot.width * 0.42) * width;
    const ry = (slices[0]?.ry ?? plot.height * 0.42) * height;
    const holeRatio = chart.holeRatio ?? 0.55;
    if (total <= 0) {
      drawSingleLine(ctx, 'داده خالی', cx, cy, Math.max(20, rx), Math.max(10, Math.min(16, height * 0.04)), 500, palette.inkDim, 'center');
    }
    slices.forEach((slice, index) => {
      const { point, start, sweep } = slice;
      const state = subpartState(states, point.id);
      const fallback = subpartRect(block, point.id, { width, height });
      const visibleSweep = sweep * state.progress;
      if (fallback && Math.abs(visibleSweep) > 0.0001 && state.opacity > 0.001) {
        drawSubpartSurface(ctx, state, fallback, width, height, (surfaceCtx) => {
          surfaceCtx.save();
          surfaceCtx.translate(-fallback.x * width, -fallback.y * height);
          surfaceCtx.fillStyle = state.color ?? point.color ?? (index % 2 === 0 ? palette.accent : palette.accentSoft);
          surfaceCtx.beginPath();
          const end = start + visibleSweep;
          const reverse = visibleSweep < 0;
          if (chart.kind === 'donut') {
            surfaceCtx.ellipse(cx, cy, rx, ry, 0, start, end, reverse);
            surfaceCtx.ellipse(cx, cy, rx * holeRatio, ry * holeRatio, 0, end, start, !reverse);
          } else {
            surfaceCtx.moveTo(cx, cy);
            surfaceCtx.ellipse(cx, cy, rx, ry, 0, start, end, reverse);
          }
          surfaceCtx.closePath();
          surfaceCtx.fill();
          surfaceCtx.restore();
        });
      }
      if (chart.showLabels || chart.showValues || chart.showPercentages) {
        const middle = start + sweep / 2;
        const labelX = cx + Math.cos(middle) * rx * 1.08;
        const labelY = cy + Math.sin(middle) * ry * 1.08;
        const valueLabel = chart.showValues ? String(point.value) : '';
        const percentLabel = chart.showPercentages && total > 0 ? `${Math.round((Math.max(0, point.value) / total) * 100)}%` : '';
        const label = [chart.showLabels ? point.label : '', valueLabel, percentLabel].filter(Boolean).join(' · ');
        if (label) {
          ctx.save();
          ctx.globalAlpha *= state.opacity * state.progress;
          drawSingleLine(ctx, label, labelX, labelY, Math.max(30, rx * 0.7), Math.max(9, Math.min(13, height * 0.032)), 500, palette.inkDim, 'center');
          ctx.restore();
        }
      }
    });
    if (chart.centerLabel) drawSingleLine(ctx, chart.centerLabel, cx, cy + 4, rx, Math.max(10, Math.min(16, height * 0.04)), 600, palette.ink, 'center');
    if (chart.showLegend === true && chart.legendPosition !== 'none') {
      const position = chart.legendPosition ?? 'right';
      const legendWidth = Math.min(130, width * 0.3);
      const legendX = position === 'left' ? 8 : width - legendWidth - 8;
      const legendY = position === 'top' ? 18 : position === 'bottom' ? height - points.length * 18 - 8 : 18;
      points.forEach((point, index) => {
        const rowY = legendY + index * 18;
        if (rowY > height - 4) return;
        const state = subpartState(states, point.id);
        ctx.save();
        ctx.globalAlpha *= state.opacity;
        ctx.fillStyle = state.color ?? point.color ?? (index % 2 === 0 ? palette.accent : palette.accentSoft);
        ctx.fillRect(legendX, rowY - 8, 8, 8);
        drawSingleLine(ctx, point.label, legendX + 13, rowY, Math.max(10, legendWidth - 13), 10, 500, palette.inkDim, 'left');
        ctx.restore();
      });
    }
  }
  ctx.restore();
}

function drawTableBlock(
  ctx: CanvasRenderingContext2D,
  block: CardBlock,
  width: number,
  height: number,
  palette: ThemePalette,
  states: Record<string, SampledSubpart> | undefined,
): void {
  const table = block.table;
  if (!table) return;
  const columns = Math.max(1, table.columns.length);
  const metrics = tableLayout(table);
  const headerHeight = metrics.headerHeight * height;
  const columnWidth = width / columns;
  ctx.save();
  // The table header may use the accent, but the table body must not add an
  // unrelated opaque panel over the card.
  ctx.fillStyle = hexToRgba(palette.accent, 0.14);
  ctx.fillRect(0, 0, width, headerHeight);
  table.columns.forEach((column, index) => {
    drawSingleLine(ctx, column, index * columnWidth + columnWidth / 2, headerHeight * 0.68, columnWidth - 8, Math.max(10, Math.min(16, headerHeight * 0.42)), 700, palette.ink, 'center');
  });
  table.rows.forEach((row, rowIndex) => {
    const rowId = tableRowSubpartId(table, rowIndex);
    const rowState = subpartState(states, rowId);
    const rowFallback = tableRowRect(table, rowIndex);
    if (!rowFallback) return;
    const rowWidth = Math.max(1, rowFallback.width * width);
    const rowHeight = Math.max(1, rowFallback.height * height);
    const rowSurface = surface(rowWidth, rowHeight);
    if (!rowSurface) return;
    const rowCtx = rowSurface.ctx;
    rowCtx.save();
    rowCtx.globalAlpha *= rowState.progress;
    if (table.zebra !== false && rowIndex % 2 === 0) {
      rowCtx.fillStyle = hexToRgba(palette.ink, 0.035);
      rowCtx.fillRect(0, 0, rowWidth, rowHeight);
    }
    rowCtx.strokeStyle = hexToRgba(palette.ink, 0.1);
    rowCtx.beginPath(); rowCtx.moveTo(0, rowHeight); rowCtx.lineTo(rowWidth, rowHeight); rowCtx.stroke();
    const toRowRect = (rect: CardRect): CardRect => ({
      x: (rect.x - rowFallback.x) / rowFallback.width,
      y: (rect.y - rowFallback.y) / rowFallback.height,
      width: rect.width / rowFallback.width,
      height: rect.height / rowFallback.height,
    });
    row.forEach((cell, columnIndex) => {
      const cellId = tableCellSubpartId(table, rowIndex, columnIndex);
      const cellState = subpartState(states, cellId);
      const cellFallback = tableCellRect(table, rowIndex, columnIndex);
      if (!cellFallback) return;
      const fallback = toRowRect(cellFallback);
      const rowCellState = cellState.rect ? { ...cellState, rect: toRowRect(cellState.rect) } : cellState;
      drawSubpartSurface(rowCtx, rowCellState, fallback, rowWidth, rowHeight, (surfaceCtx, surfaceWidth, surfaceHeight) => {
        surfaceCtx.globalAlpha *= cellState.progress;
        drawSingleLine(surfaceCtx, cell, surfaceWidth / 2, surfaceHeight * 0.65, Math.max(8, surfaceWidth - 8), Math.max(10, Math.min(16, surfaceHeight * 0.38)), 500, cellState.color ?? rowState.color ?? palette.ink, 'center');
      });
    });
    rowCtx.restore();
    drawTransformedSurface(
      ctx,
      rowSurface,
      rowState.rect ?? rowFallback,
      subpartTransform(rowState),
      { width, height },
      rowState.opacity,
    );
  });
  if (table.caption) drawSingleLine(ctx, table.caption, width / 2, height - 5, width - 12, 11, 500, palette.inkDim, 'center');
  ctx.restore();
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
  states?: Record<string, SampledSubpart>,
): void {
  const radius = block.radius * Math.min(width, height);
  if (block.kind === 'shape') {
    paintShape(ctx, block.shape, width, height, radius, block.color);
    return;
  }
  if (block.kind === 'radio') {
    drawRadioBlock(ctx, block, width, height, palette, states);
    return;
  }
  if (block.kind === 'toggle') {
    drawToggleBlock(ctx, block, width, height, palette, states);
    return;
  }
  if (block.kind === 'progress') {
    drawProgressBlock(ctx, block, width, height, palette, states);
    return;
  }
  if (block.kind === 'chart') {
    drawChartBlock(ctx, block, width, height, palette, states);
    return;
  }
  if (block.kind === 'table') {
    drawTableBlock(ctx, block, width, height, palette, states);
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
    drawParagraph(ctx, block.text ?? '', 2, 0, width - 4, height, size, block.weight ?? 700, block.color, true);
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
  states?: Record<string, SampledSubpart>,
): Surface | null {
  const width = Math.max(1, block.rect.width * cardWidth);
  const height = Math.max(1, block.rect.height * cardHeight);
  const result = surface(width, height);
  if (!result) return null;
  drawBlockContent(result.ctx, block, width, height, cardHeight, media, options, palette, states);
  featherSurface(result.ctx, block.shape, width, height, block.radius * Math.min(width, height), block.feather);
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
  outer?: { transform: CardTransform3D; frame: CardFrameSize },
): void {
  if (alpha <= 0.001) return;
  const width = rect.width * frame.width;
  const height = rect.height * frame.height;
  if (width <= 0 || height <= 0) return;
  const project = (
    point: { x: number; y: number; z?: number },
    targetRect: CardRect,
    targetTransform: CardTransform3D,
    targetFrame: CardFrameSize,
  ) => {
    const projected = projectCardPoint(point, targetRect, targetTransform, targetFrame);
    if (!outer) return projected;
    return projectCardPoint(
      { x: projected.x, y: projected.y, z: 0 },
      { x: 0, y: 0, width: 1, height: 1 },
      outer.transform,
      outer.frame,
    );
  };
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (isNeutralTransform(transform) && (!outer || isNeutralTransform(outer.transform))) {
    ctx.drawImage(source.canvas, 0, 0, source.canvas.width, source.canvas.height, rect.x * frame.width, rect.y * frame.height, width, height);
    ctx.restore();
    return;
  }
  const quad = [
    project({ x: 0, y: 0 }, rect, transform, frame),
    project({ x: width, y: 0 }, rect, transform, frame),
    project({ x: width, y: height }, rect, transform, frame),
    project({ x: 0, y: height }, rect, transform, frame),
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
      const p00 = project({ x: x0, y: y0 }, rect, transform, frame);
      const p10 = project({ x: x1, y: y0 }, rect, transform, frame);
      const p01 = project({ x: x0, y: y1 }, rect, transform, frame);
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
  const placement = options.placement;
  const renderFrame: CardFrameSize = placement
    ? { width: Math.max(1, frame.width * placement.width), height: Math.max(1, frame.height * placement.height) }
    : frame;
  const sampled = sampleCard(card, tracks, time, {
    baseState: options.baseState,
    reusableItems: options.reusableItems,
    frame: renderFrame,
  });
  ctx.save();
  if (placement) ctx.translate(placement.x * frame.width, placement.y * frame.height);
  if (options.background !== false) drawBackground(ctx, renderFrame, palette);
  const current = sampled.current;
  if (current.opacity <= 0.001) {
    ctx.restore();
    return;
  }
  const rect = {
    x: current.frame.x * renderFrame.width,
    y: current.frame.y * renderFrame.height,
    width: current.frame.width * renderFrame.width,
    height: current.frame.height * renderFrame.height,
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
    const blockSurface = makeBlockSurface(block, cardWidth, cardHeight, media, options, palette, sampled.subparts[block.id]);
    if (!blockSurface) continue;
    if (options.scroll && (options.scroll.x !== 0 || options.scroll.y !== 0)) {
      // Content scrolling is clipped by the card surface and does not alter
      // the block's own transform or its stable layout coordinates.
      cardCtx.save();
      cardCtx.translate(options.scroll.x * cardWidth, options.scroll.y * cardHeight);
    }
    drawTransformedSurface(
      cardCtx,
      blockSurface,
      block.rect,
      block.transform,
      { width: cardWidth, height: cardHeight },
      block.opacity,
    );
    if (options.scroll && (options.scroll.x !== 0 || options.scroll.y !== 0)) cardCtx.restore();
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
  featherSurface(cardCtx, current.shape, cardWidth, cardHeight, radius, current.feather);

  // سایهٔapprox روی قاب projected؛ خودِ سطح با همان تبدیل رسم می‌شود.
  const normalizedRect = {
    x: current.frame.x,
    y: current.frame.y,
    width: current.frame.width,
    height: current.frame.height,
  };
  drawTransformedSurface(
    ctx,
    cardSurface,
    normalizedRect,
    current.transform,
    renderFrame,
    current.opacity,
    options.placementTransform ? { transform: options.placementTransform, frame: renderFrame } : undefined,
  );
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
  // The legacy single-card path must use the same package/theme resolution as
  // Scene Director.  This synthetic placement has no scene overrides, so it
  // changes only the layered config, never the reusable card or its tracks.
  const effective = effectiveCard(project, {
    id: `legacy-card-${scene.id}`,
    cardId: id,
    rect: { x: 0, y: 0, width: 1, height: 1 },
  });
  if (!effective) return null;
  return { card: effective.card, tracks: effective.tracks, data: project.cardBuilder };
}
