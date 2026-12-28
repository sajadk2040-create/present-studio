import { stripDiacritics } from 'fa-tts';
import iranGeo from '../../public/data/iran-provinces.json';
import type {
  BulletsScene,
  ChartScene,
  FocusScene,
  GalleryScene,
  GlyphName,
  HighlightScene,
  MapScene,
  MediaItem,
  Project,
  QuoteScene,
  Scene,
  ReportScene,
  BoardScene,
  Widget,
  OverlayItem,
  OverlayKind,
  SocialScene,
  TrailScene,
  SceneSpan,
  StatItem,
  StatsScene,
  TableScene,
  NewspaperScene,
  ClipScene,
  SpatialScene,
  TitleScene,
  TravelMode,
  LayoutCell,
  LayoutState,
  FxLayer,
  OrgScene,
} from '../types';
import { orgBoxes, orgDepths, scaleRect, type OrgBox } from './org';
import {
  type BBox,
  type Camera,
  type Inset,
  type Pt,
  type Route,
  lerp,
  buildRoute,
  cameraForMapScene,
  cameraScale,
  clamp,
  fitCamera,
  mixCamera,
  partialPath,
  pointAtProgress,
  pointInPolygon,
  project,
  projectCity,
  buildRouteFromLngLat,
  routeCacheKey,
  smoothstep,
  expandBBox,
} from './geo';
import { drawCityNameChips, drawStreetLabels, drawVectorBasemap } from './basemap';
import {
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  panCamera,
  zoomCameraAt,
  type MapCamera,
} from './mapView';
import {
  OVERLAY_ENTER_SECONDS,
  OVERLAY_EXIT_SECONDS,
  overlayEnterPose,
  overlayExitPose,
  type OverlayPose,
} from './overlays';
import { normalizePunch } from './punch';
import { cardChoreo, hasCardChoreo, partExitFactor } from './cardChoreo';
import { cardForScene, renderCardFrame } from './cardRenderer';
import { sampleBulletCollection } from './bulletCollections';
import {
  hasCardDirector,
  resolveSceneFrame,
  type ResolvedSceneFrame,
} from './sceneDirector';
import { aspectSize } from './cardMotion';
import { STAT_PART_ORDER } from './cardParts';
import {
  normalizeZoomFlow,
  zoomFlowAt,
  zoomFlowFromPunch,
  zoomHighlightAt,
  type ZoomFlow,
  type ZoomState,
} from './zoomFlow';
import { itemKitAt, kitPoseAt, titleHighlightBand, titleHighlightProgress } from './animKit';
import { composeFx, fxPoseFor, NEUTRAL_FX, type FxBand, type FxPose } from './fxStack';
import { itemTitleKey } from './fxParts';
import { partStyleOf } from './partStyle';
import { mediaFrameStyle } from './mediaStyle';
import { hitLocalPoint, pickHit, scaleBoxAbout, type HitBox } from './hitPick';
import { casingFor, ensureContrast, isLightColor, readableInk } from './contrast';
import {
  itemEnterAt,
  itemExitAt,
  itemRotationOf,
  layerDurationAt,
  layerOffset,
  layerStartAt,
  overlayStart,
  overlayVisibleSeconds,
  partLayerAlpha,
  sceneItemStart,
  sceneWindow,
} from './layers';
import {
  buildPalette,
  glassStyleFor,
  type GlassStyle,
  accentHarmony,
  hexToRgba,
  mixHex,
  readableOn,
  themeSpec,
  type ThemePalette,
} from './themes';
import {
  normalizeRegion,
  normalizeRegionStyle,
  regionDelay,
  regionOpacity,
  regionToFrame,
  type RegionStyle,
} from './region';
import {
  countUp,
  harmonicColor,
  normalizeChartKind,
  peopleDots,
  percentLabel,
  routeProgress,
  routeStops,
  sharePercentages,
} from './infographic';
import {
  beatCount,
  beatPulse,
  normalizeTrail,
  samplePath,
  trailLength,
  trailSlice,
  stationProgress,
  trailProgress,
} from './trail';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS,
  betweenJDate,
  formatJDate,
  formatJDateLong,
  jdateToDay,
  monthGrid,
  nextMonth,
  normalizeReport,
  rangeDays,
  reportProgress,
  sameJDate,
  scheduleItem,
  todayJalali,
  type ReportData,
} from './report';
import { normalizeSceneLayout } from './layout';
import { cellRects, normalizeLayoutState } from './layoutGrid';
import { normalizeBpm } from './beats';
import { normalizeOrg } from './org';
import { activeWordIndex, wordsForCue, wordProgress } from './karaoke';
import { DEFAULT_ANIM, animActive, choreoDelay, choreoGate, normalizeAnim, sceneAnimState } from './anim';
import { frameLayout, normalizeAspect, type AspectId } from './aspect';
import {
  captionDisplayText,
  captionWordColors,
  normalizeCaptionStyle,
} from './caption';
import {
  beatAt,
  beatPhaseForStarts,
  effectiveBpm,
  normalizeBeats,
} from './beats';
import {
  type SocialData,
  SOCIAL_PLATFORM_LABELS,
  avatarInitial,
  normalizeSocial,
  splitCaption,
} from './social';
import {
  type TypeStyle,
  backOut,
  guideProgress,
  normalizeTypeStyle,
  unitAlpha,
  unitLift,
  unitProgress,
  unitScale,
} from './typography';
import {
  handLoopPoints,
  markerBand,
  markerFillOpacity,
  markerFills,
  markerOrderDelay,
  normalizeMarker,
  type MarkerSettings,
} from './marker';
import {
  SPATIAL_FOCAL,
  SPATIAL_LIMITS,
  SPATIAL_CARD_SIZE,
  badgeFlight,
  itemAppear,
  normalizeSpatial,
  SPATIAL_ITEM_MOVE,
  spatialCard,
  spatialFocus,
  spatialNumber,
  spatialPositions,
  spatialProject,
  spatialRotate,
  spatialTiming,
  spatialZoom,
} from './spatial';
import {
  activeCueIndex,
  clipLength,
  cueProgress,
  normalizeClip,
} from './clip';
import {
  NEWSPAPER_REGION_RECTS,
  newspaperPhases,
  newspaperView,
  normalizeNewspaper,
} from './newspaper';
import {
  allPartFx,
  countFromFactor,
  countProgress,
  hasStatParts,
  highlightProgress,
  partPose,
  partSchedule,
} from './cardParts';
import {
  cardTourCamera,
  cardZoomScale,
  sceneCardTour,
  drawerPose,
  steppedProgress,
  cinematicDrift,
  depthMotion,
  ease,
  effectiveCardZoom,
  normalizeFocus,
  normalizeMotion,
  normalizeScroll,
  scaledRadius,
  type MotionSettings,
} from './motion';

import {
  activeSourceAttribution,
  activeSourceHasOverlay,
  activeSourceLabel,
  activeSourceMaxZoom,
  activeSourceName,
  drawMapTile,
  getBlockedSources,
  setBlockedSources,
  activeSourceIsDarkBase,
  tileCache,
  tileZoomForScale,
  type TileMode,
} from './tiles';
import { bundleCoversTile, bundleMaxZoom, isTileBaked } from './tileBundle';
import { CITIES, CITY_MAP } from '../data/cities';
import { routing, routeProviderShort, type RoutingSnapshot } from '../lib/routing';
import { focusPace, planStops } from '../lib/focusPace';
import { routeHoldState, sceneHolds } from '../lib/focusRouteTimeline';
import {
  stopAnim,
  stopAnimIn,
  stopAnimOut,
  stopAnimSpeed,
  stopAnimOutSpeed,
  stopAnimWindows,
  stopExitMode,
  stopHoldForAnim,
  stopOffset,
  stopSize,
} from '../lib/timeline';
import type { City, StopAnim, StopExitAnim } from '../types';
import {
  clampFocusZoom,
  estimateSpeechSeconds,
  faNumber,
  focusEndSpan,
  formatClock,
  mapFacts,
  normalizeTable,
  parseFaNumber,
  toFa,
} from './timeline';

/** برای سازگاری با کدهای قبلی که این تابع را از رندرر می‌گرفتند */
export { hexToRgba };

export const STAGE_W = 1600;
export const STAGE_H = 900;

/** Geometry exposed to the React direct-table editor. */
export interface TableEditorBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TableEditorCell extends TableEditorBox {
  row: number;
  column: number;
  header: boolean;
}

/**
 * نواحی‌ای که برچسب نقشه نباید رویشان بنشیند (کارت مسیر، عنوان صحنه،
 * نوار زیرنویس و نشانگر فصل). از ۲٫۰٫۱ به لایه‌ی نام‌ها داده می‌شود تا نام
 * محله/خیابان زیر کارت نیفتد.
 */
const MAP_LABEL_ZONES = [
  { x: STAGE_W - 560, y: 216, w: 520, h: 274 },
  { x: 0, y: STAGE_H - 232, w: STAGE_W, h: 232 },
  { x: 0, y: 0, w: 300, h: 152 },
  { x: STAGE_W - 620, y: 0, w: 620, h: 208 },
];

/**
 * هش پایدارِ یک شهر (۰ تا ۱). برای پله‌بندی برچسب‌ها لازم است: شهرهای متوسط
 * به دو گروه تقسیم می‌شوند تا با زوم بیشتر نام‌های تازه اضافه شوند، ولی
 * گروه‌بندی بین اجراها و دستگاه‌ها ثابت بماند.
 */
function cityHash(city: City): number {
  let h = 0;
  for (let i = 0; i < city.id.length; i += 1) h = (Math.imul(h, 31) + city.id.charCodeAt(i)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** دوربین صفحه‌ی سه‌بعدی (برای قفل‌کردن هنگام کشیدن کارت) */
export interface SpatialCamera {
  tiltX: number;
  tiltY: number;
  zoom: number;
  panX: number;
  panY: number;
  centerY: number;
}

interface Province {
  name: string;
  rings: Pt[][];
  bbox: BBox;
}

interface ProvinceData {
  provinces: Province[];
  bbox: BBox;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Palette = ThemePalette;

/** رنگ سطح نقشه برای هماهنگی کاشی‌ها با تم پروژه (انتخاب‌گر نقطه هم از این استفاده می‌کند) */
export function mapSurfaceTint(
  theme: Project['theme'],
  accent: string,
): { bg: string; dark: boolean; tintAlpha: number } {
  const pal = buildPalette(theme, accent);
  // سطحِ زیر کاشی‌ها تقریباً خنثی است (نه رنگ تم) تا وقتی کاشی نمی‌رسد هم کادر
  // نقشه کرم/قهوه‌ای دیده نشود؛ فقط رگه‌ی ملایمی از پوسته دارد.
  return {
    bg: pal.mapBase,
    dark: pal.dark,
    tintAlpha: 0,
  };
}

/**
 * مسیر جایگزین وقتی هندسه‌ی واقعی جاده در دسترس نیست.
 * «جاده‌ی واقعی» نباید قوس تزئینی بکشد؛ در آن حالت خط تقریبی بین دو نقطه رسم
 * می‌شود. قوس فقط در حالت شماتیک یا سفر هوایی استفاده می‌شود.
 */
export function fallbackRouteFor(
  from: City,
  to: City,
  routeMode: 'real' | 'arc' | undefined,
  mode: TravelMode,
  arc: number,
): Route {
  // قوس فقط وقتی کاربر «قوس شماتیک» را انتخاب کرده باشد؛ سفر هوایی هم مسیر
  // خودش را دارد ولی شکل قوس تزئینی نمی‌گیرد
  if (routeMode === 'arc') return buildRoute(from, to, arc);
  return buildRouteFromLngLat(
    [
      [from.lon, from.lat],
      [to.lon, to.lat],
    ],
    0,
  );
}

/**
 * قلم‌ها: وزیرمتن برای فارسی و بعد از آن قلم‌های ایموجی سیستم. مرورگر برای
 * ایموجی خودش جایگزین می‌کند، ولی نام‌بردن صریح باعث می‌شود در خروجی و
 * محیط‌های بدون قلم پیش‌فرض هم همان شکل درست انتخاب شود.
 */
export const FONT_FAMILY =
  'Vazirmatn, "Vazirmatn FD", "Segoe UI", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Noto Emoji", sans-serif';


function font(size: number, weight: number | string = 400): string {
  return `${weight} ${size}px ${FONT_FAMILY}`;
}


/**
 * ضریب گوشه‌های گرد پروژه. پیش از هر رسم از `draw()` ست می‌شود تا همه‌ی
 * شکل‌های گرد (کارت‌ها، پنل‌ها، نوار زیرنویس، خط زیر هایلایت و…) یک‌جا
 * با تنظیم کاربر هم‌اندازه شوند.
 */
let cornerScale = 1;

export function setCornerScale(scale: number): void {
  cornerScale = Number.isFinite(scale) ? Math.min(2, Math.max(0, scale)) : 1;
}

export function getCornerScale(): number {
  return cornerScale;
}

/** مسیر مستطیل گرد را به مسیر فعلی اضافه می‌کند (بدون شروع مسیر تازه) */
function rrPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = scaledRadius(r, cornerScale, w, h);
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

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  rrPath(ctx, x, y, w, h, r);
}

function traceQuad(ctx: CanvasRenderingContext2D, points: readonly { x: number; y: number }[]): void {
  if (!points.length) return;
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
}

function revealQuad(points: readonly { x: number; y: number }[], progress: number): { x: number; y: number }[] {
  if (points.length !== 4) return [...points];
  const t = clamp(progress, 0, 1);
  const mix = (a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const [nw, ne, se, sw] = points;
  return [nw, mix(nw, ne), mix(sw, se), sw];
}

/** گزینه‌های سرصفحه (۲٫۱٫۶): `dx/dy` جابه‌جاییِ اعمال‌شده است تا ناحیهٔ
 * کلیک هم در همان دستگاهِ مختصاتِ صحنه ثبت شود */
interface HeadingOptions {
  align?: 'right' | 'center';
  x?: number;
  y?: number;
  maxWidth?: number;
  dx?: number;
  dy?: number;
}

interface TextOptions {
  size?: number;
  weight?: number | string;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  maxWidth?: number;
  rtl?: boolean;
  letterSpacing?: number;
  /** سایه‌ی ملایم پشت متن (برای خوانایی روی نقشه‌ی روشن) */
  shadow?: string;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  options: TextOptions = {},
): number {
  const {
    size = 24,
    weight = 400,
    color = '#fff',
    align = 'right',
    baseline = 'alphabetic',
    maxWidth,
    rtl = true,
    shadow,
  } = options;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = shadow;
    ctx.shadowBlur = Math.max(10, size * 0.45);
    ctx.shadowOffsetY = 2;
  }
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  let text = value;
  if (maxWidth) {
    let measured = ctx.measureText(text).width;
    if (measured > maxWidth) {
      const ratio = maxWidth / measured;
      if (ratio < 0.62) {
        // کوچک‌کردن فونت پیش از کوتاه‌کردن متن
        const newSize = Math.max(size * 0.72, size * ratio);
        ctx.font = font(newSize, weight);
        measured = ctx.measureText(text).width;
      }
      if (measured > maxWidth) {
        let sliced = text;
        while (sliced.length > 4 && ctx.measureText(`${sliced}…`).width > maxWidth) {
          sliced = sliced.slice(0, -1);
        }
        text = `${sliced}…`;
      }
    }
  }
  ctx.fillText(text, x, y);
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  size: number,
  weight: number | string = 400,
): string[] {
  ctx.save();
  ctx.font = font(size, weight);
  const words = String(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  ctx.restore();
  return lines;
}

function drawParagraph(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  options: TextOptions & { lineHeight?: number; maxLines?: number } = {},
): number {
  const size = options.size ?? 24;
  const weight = options.weight ?? 400;
  const lineHeight = options.lineHeight ?? size * 1.65;
  let lines = wrapText(ctx, value, maxWidth, size, weight);
  if (options.maxLines && lines.length > options.maxLines) {
    lines = lines.slice(0, options.maxLines);
    lines[lines.length - 1] = `${lines[lines.length - 1]}…`;
  }
  let cursor = y;
  for (const line of lines) {
    drawText(ctx, line, x, cursor, { ...options, size, weight, baseline: 'top' });
    cursor += lineHeight;
  }
  return cursor - y;
}


/**
 * یافتن عبارت در متن با تحمل تفاوت‌های رایج فارسی:
 * نیم‌فاصله در برابر فاصله، اعراب، «ي/ك» عربی و فاصله‌های تکراری.
 * خروجی، بازه‌ی عبارت در متن اصلی است تا هایلایت دقیقاً روی همان حروف بنشیند.
 */
export function locatePhrase(
  value: string,
  phrase: string,
): { start: number; end: number } | null {
  const needle = phrase.trim();
  if (!needle) return null;
  const exact = value.indexOf(needle);
  if (exact >= 0) return { start: exact, end: exact + needle.length };

  // حروفی که در تطبیق نادیده گرفته می‌شوند: نیم‌فاصله، اعراب، کشیده، و فاصله
  const fold = (ch: string): string => {
    if (ch === '\u200c' || ch === '\u200f' || ch === '\u200e') return '';
    if (ch >= '\u064B' && ch <= '\u0652') return '';
    if (ch === '\u0640') return '';
    if (ch === '\u00a0' || /\s/.test(ch)) return '';
    if (ch === 'ي') return 'ی';
    if (ch === 'ك') return 'ک';
    return ch;
  };

  // متن ساده‌شده به‌همراه نقشه‌ی بازگشت به حروف متن اصلی
  const flatChars: string[] = [];
  const origin: number[] = [];
  for (let i = 0; i < value.length; i += 1) {
    for (const ch of fold(value[i])) {
      flatChars.push(ch);
      origin.push(i);
    }
  }
  const target = [...needle].map(fold).join('');
  if (!target) return null;
  const flat = flatChars.join('');
  const at = flat.indexOf(target);
  if (at < 0) return null;
  const start = origin[at];
  const end = origin[Math.min(origin.length - 1, at + target.length - 1)] + 1;
  if (start === undefined || end === undefined) return null;
  return { start, end };
}

/**
 * تقسیم متن به بخش‌های هایلایت/عادی؛ برای پیش‌نمایش در پنل و هر جایی که
 * نیاز به نمایش «کدام بخش رنگ می‌گیرد» هست.
 */
export function splitHighlight(
  value: string,
  phrase: string,
): Array<{ text: string; hl: boolean }> {
  const parts: Array<{ text: string; hl: boolean }> = [];
  let rest = String(value ?? '');
  let guard = 0;
  while (rest && guard < 50) {
    guard += 1;
    const spot = locatePhrase(rest, phrase);
    if (!spot) break;
    if (spot.start > 0) parts.push({ text: rest.slice(0, spot.start), hl: false });
    parts.push({ text: rest.slice(spot.start, spot.end), hl: true });
    rest = rest.slice(spot.end);
  }
  if (rest) parts.push({ text: rest, hl: false });
  return parts.length ? parts : [{ text: String(value ?? ''), hl: false }];
}

/** چیدمان واژه‌به‌واژه با پشتیبانی از هایلایت عبارت */
interface RichToken {
  text: string;
  hl: boolean;
  w: number;
  /** رنگ ثابت واژه (زیرنویس رنگی)؛ اگر نباشد رنگ عمومی/لهجه استفاده می‌شود */
  color?: string | null;
}

interface RichLine {
  tokens: RichToken[];
  width: number;
}

function layoutRichText(
  ctx: CanvasRenderingContext2D,
  text: string,
  phrase: string,
  maxWidth: number,
  size: number,
  weight: number,
  /** رنگ هر واژه (زیرنویس رنگی)؛ خروجی هم‌طول واژه‌هاست */
  colorOf?: (word: string, index: number) => string | null,
): RichLine[] {
  ctx.save();
  ctx.font = font(size, weight);
  const spaceWidth = ctx.measureText(' ').width;
  const normWord = (word: string) =>
    [...word]
      .filter((ch) => !(ch >= '\u064B' && ch <= '\u0652') && ch !== '\u200c')
      .map((ch) => (ch === 'ي' ? 'ی' : ch === 'ك' ? 'ک' : ch))
      .join('');
  const wordMatches = [...String(text).matchAll(/\S+/g)];
  const words = wordMatches.map((match) => match[0]);
  const phraseWords = phrase.trim().split(/\s+/).filter(Boolean);
  const flags = words.map(() => false);
  if (phraseWords.length) {
    for (let i = 0; i + phraseWords.length <= words.length; i += 1) {
      let match = true;
      for (let j = 0; j < phraseWords.length; j += 1) {
        if (normWord(words[i + j]) !== normWord(phraseWords[j])) {
          match = false;
          break;
        }
      }
      if (match) {
        for (let j = 0; j < phraseWords.length; j += 1) flags[i + j] = true;
        i += phraseWords.length - 1;
      }
    }
  }
  // اگر تطبیق واژه‌به‌واژه جواب نداد (مثلاً «محموله‌ها» در برابر «محموله ها»)،
  // همان بازه‌ی متنیِ locatePhrase را روی واژه‌ها می‌نشانیم.
  if (phraseWords.length && !flags.some(Boolean)) {
    const spot = locatePhrase(text, phrase);
    if (spot) {
      words.forEach((_, index) => {
        const start = wordMatches[index]?.index ?? 0;
        const end = start + words[index].length;
        if (start < spot.end && end > spot.start) flags[index] = true;
      });
    }
  }

  const lines: RichLine[] = [];
  let tokens: RichToken[] = [];
  let width = 0;
  words.forEach((word, index) => {
    const wordWidth = ctx.measureText(word).width;
    if (tokens.length && width + spaceWidth + wordWidth > maxWidth) {
      lines.push({ tokens, width });
      tokens = [];
      width = 0;
    }
    if (tokens.length) width += spaceWidth;
    tokens.push({
      text: word,
      hl: flags[index],
      w: wordWidth,
      color: colorOf ? colorOf(word, index) : null,
    });
    width += wordWidth;
  });
  if (tokens.length) lines.push({ tokens, width });
  ctx.restore();
  return lines;
}

/** برش تصویر به نسبت کادر (cover) */
function coverRect(
  image: HTMLImageElement,
  boxW: number,
  boxH: number,
  zoom: number,
  driftX: number,
  driftY: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const imageRatio = image.width / image.height;
  const boxRatio = boxW / boxH;
  let sw = image.width;
  let sh = image.height;
  if (imageRatio > boxRatio) sw = image.height * boxRatio;
  else sh = image.width / boxRatio;
  const scale = Math.max(0.2, 1 / Math.max(0.2, zoom));
  const w = sw * scale;
  const h = sh * scale;
  const freeX = image.width - w;
  const freeY = image.height - h;
  const sx = Math.min(freeX, Math.max(0, (freeX / 2) * (1 + driftX)));
  const sy = Math.min(freeY, Math.max(0, (freeY / 2) * (1 + driftY)));
  return { sx, sy, sw: w, sh: h };
}

/**
 * رنگ نشانگر: اگر رنگ ذخیره‌شده خالی باشد (یعنی «از پوسته») لهجه‌ی صحنه
 * می‌نشیند؛ رنگ دستی کاربر دست‌نخورده می‌ماند. (۱٫۹۷٫۰)
 */
function markerColorOf(marker: MarkerSettings | null, accent: string): MarkerSettings | null {
  if (!marker) return null;
  return marker.color ? marker : { ...marker, color: accent };
}

/**
 * رسم نشانگر («پک هایلایت») روی یک بازه. همیشه پیش از متن صدا زده می‌شود تا
 * رنگ زیر واژه‌ها بنشیند و خوانایی متن کم نشود.
 * `reveal` جهت پر شدن را می‌سازد؛ در متن راست‌به‌چپ از سمت راست پر می‌شود.
 */
function drawMarkerShape(
  ctx: CanvasRenderingContext2D,
  left: number,
  right: number,
  top: number,
  size: number,
  marker: MarkerSettings,
  reveal = 1,
): void {
  const amount = Math.min(1, Math.max(0, reveal));
  if (amount <= 0.001) return;
  // کمی بیرون‌زدگی در دو سر، مثل ماژیکی که از کنار واژه شروع می‌شود
  const pad = size * 0.1;
  const band = markerBand(left - pad, right + pad, top, size, marker.thickness);
  const width = band.w * amount;
  if (width <= 0.5) return;
  const x = band.x + band.w - width; // از راست به چپ پر می‌شود
  const opacity = markerFillOpacity(marker.style, marker.opacity);
  const color = hexToRgba(marker.color, opacity);
  const radius = Math.min(marker.radius, Math.min(width, band.h) / 2);

  ctx.save();
  if (marker.style === 'underline') {
    const line = Math.max(3, size * 0.1);
    // خط زیر خط پایه (نه روی متن)
    rr(ctx, x, top + size * 1.04, width, line, line / 2);
    ctx.fillStyle = color;
    ctx.fill();
  } else if (marker.style === 'outline') {
    rr(ctx, x + 1, band.y, Math.max(2, width - 2), band.h, radius);
    ctx.strokeStyle = hexToRgba(marker.color, opacity);
    ctx.lineWidth = Math.max(1.5, size * 0.055);
    ctx.stroke();
  } else if (marker.style === 'hand') {
    // خط دستی: حلقه‌ی خودکاری دور عبارت، مثل حاشیه‌نویسی روی روزنامه
    const pad = size * 0.22;
    const points = handLoopPoints(
      left - pad,
      right + pad,
      top,
      size,
      // هندسه‌ی کامل؛ بریدن به‌عهده‌ی پیشرفت همین‌جاست تا خط یک‌بار کشیده شود
      1,
      marker.thickness,
    );
    if (points.length < 3) return;
    // خط به‌اندازه‌ی پیشرفت صحنه کشیده می‌شود، نه یک‌جا
    const drawn = points.slice(0, Math.max(2, Math.ceil(points.length * Math.min(1, Math.max(0.02, amount)))));
    if (drawn.length < 2) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hexToRgba(marker.color, Math.min(1, opacity * 1.2));
    ctx.lineWidth = Math.max(1.6, size * 0.062 * Math.max(0.7, marker.thickness));
    ctx.beginPath();
    drawn.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    // خط دوم نازک‌تر با کمی جابه‌جایی، حس چندبار کشیدن خودکار را می‌دهد
    if (amount > 0.55) {
      ctx.strokeStyle = hexToRgba(marker.color, Math.min(1, opacity * 0.55));
      ctx.lineWidth = Math.max(1, size * 0.035);
      ctx.beginPath();
      drawn.forEach((point, index) => {
        const x = point.x + Math.sin(index * 1.3) * size * 0.03;
        const y = point.y - size * 0.035 + Math.cos(index * 1.1) * size * 0.03;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  } else if (marker.style === 'brush') {
    // برس: نوار کمی کج با لبه‌های گرد، شبیه ماژیک دستی
    ctx.translate(x + width / 2, band.y + band.h / 2);
    ctx.rotate(-0.018);
    rr(ctx, -width / 2, -band.h / 2, width, band.h, Math.min(radius, band.h * 0.45));
    ctx.fillStyle = color;
    ctx.fill();
    // لبه‌ی روشن‌تر پایین، حس جوهر را بیشتر می‌کند
    rr(ctx, -width / 2 + 2, band.h * 0.22, width - 4, band.h * 0.14, band.h * 0.07);
    ctx.fillStyle = hexToRgba(marker.color, opacity * 0.5);
    ctx.fill();
  } else {
    // band و box
    rr(ctx, x, band.y, width, band.h, marker.style === 'box' ? Math.min(radius, 6) : radius);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

/**
 * رسم پاراگرافِ واژه‌به‌واژه با هایلایت عبارت: کلمات عادی با رنگ متن و کلمات
 * عبارت با رنگ تأکید، به‌همراه خط زیرِ پرشونده که با پیشرفت گزارش پر می‌شود.
 * چیدمان راست‌به‌چپ است و از لبه‌ی راست شروع می‌شود.
 */
function drawRichParagraph(
  ctx: CanvasRenderingContext2D,
  lines: RichLine[],
  x: number,
  y: number,
  options: {
    size: number;
    weight?: number;
    color: string;
    accent: string;
    lineHeight: number;
    /** نسبت پر شدن خط زیرِ عبارت در هر خط (۰ تا ۱) */
    sweep?: number;
    maxLines?: number;
    alpha?: number;
    /** نشانگر رنگی پشت عبارت هایلایت */
    marker?: MarkerSettings | null;
    /** پیشرفت رسم نشانگر (۰ تا ۱)؛ پیش‌فرض همان sweep */
    markerReveal?: number;
    /**
     * خط زیرِ واژه‌ی در حال خواندن (پیش‌فرض روشن). زیرنویس از ۱٫۹۲٫۰ فقط
     * با تغییر رنگ پیش می‌رود، بدون زیرخط.
     */
    underline?: boolean;
  },
): number {
  const size = options.size;
  const weight = options.weight ?? 500;
  const lineHeight = options.lineHeight;
  const color = options.color;
  const accent = options.accent;
  const sweep = clamp(options.sweep ?? 1);
  const alpha = options.alpha ?? 1;
  const marker = options.marker ?? null;
  const reveal = clamp(options.markerReveal ?? sweep);
  if (!lines.length) return 0;
  const visible = options.maxLines ? lines.slice(0, options.maxLines) : lines;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = font(size, weight);
  const spaceWidth = ctx.measureText(' ').width;
  let cursorY = y;
  visible.forEach((line, index) => {
    let cursor = x;
    let hlRight = x;
    let hlLeft = x;
    let hasHl = false;
    /**
     * واژه‌های هایلایت با وزن بیشتری رسم می‌شوند، پس عرضشان با عرض اندازه‌گیری-
     * شده در چیدمان یکی نیست؛ این‌جا با همان قلمِ رسم اندازه می‌گیریم تا نوار
     * دقیقاً زیر خود واژه‌ها بیفتد.
     */
    const advanceOf = (token: { text: string; hl: boolean; w: number }): number => {
      if (!token.hl) return token.w;
      ctx.font = font(size, Math.min(900, Number(weight) + 200));
      return ctx.measureText(token.text).width;
    };
    const hlIndexes = line.tokens
      .map((token, i) => (token.hl ? i : -1))
      .filter((i) => i >= 0);
    if (hlIndexes.length) {
      let probe = x;
      for (const token of line.tokens) {
        const advance = advanceOf(token);
        if (token.hl) {
          if (!hasHl) {
            hlRight = probe;
            hasHl = true;
          }
          hlLeft = probe - advance;
        }
        probe -= advance + spaceWidth;
      }
      if (marker && markerFills(marker.style)) {
        drawMarkerShape(ctx, hlLeft, hlRight, cursorY, size, marker, reveal);
      }
    }
    for (const token of line.tokens) {
      const advance = advanceOf(token);
      const tokenRight = cursor;
      const tokenLeft = cursor - advance;
      drawText(ctx, token.text, tokenRight, cursorY, {
        size,
        weight: token.hl ? Math.min(900, Number(weight) + 200) : weight,
        color: token.hl ? accent : token.color ?? color,
        align: 'right',
        baseline: 'top',
        rtl: true,
      });
      cursor = tokenLeft - spaceWidth;
    }
    if (hasHl) {
      const width = Math.max(0, hlRight - hlLeft);
      if (
        marker &&
        (marker.style === 'underline' || marker.style === 'outline' || marker.style === 'hand')
      ) {
        // زیرخط/کادر نشانگر، بعد از متن رسم می‌شود تا روی واژه‌ها بیاید
        drawMarkerShape(ctx, hlLeft, hlRight, cursorY, size, marker, reveal);
      } else if (!marker && options.underline !== false) {
        ctx.fillStyle = hexToRgba(accent, 0.55);
        ctx.fillRect(hlLeft, cursorY + size * 1.12, width * sweep, 2);
      }
    }
    // سه‌نقطه برای خط‌های بریده‌شده
    if (options.maxLines && index === visible.length - 1 && lines.length > visible.length) {
      drawText(ctx, '…', cursor - spaceWidth, cursorY, {
        size,
        weight,
        color,
        align: 'right',
        baseline: 'top',
        rtl: true,
      });
    }
    cursorY += lineHeight;
  });
  ctx.restore();
  return cursorY - y;
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  border: string,
  radius = height / 2,
): void {
  ctx.save();
  rr(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * کارت شیشه‌ای تازه‌ی نمودارها (از ۱٫۷۷٫۰): سایه‌ی نرم دو‌لایه، بدنه‌ی
 * گرادیانی، خط موی بالای کارت با رنگ لهجه و شبکه‌ی نقطه‌ای بسیار کم‌رنگ.
 * عمداً شبیه کارت‌های تختِ بقیه‌ی اپ‌ها نیست: کارت یک «تخته‌ی شیشه‌ای» است که
 * روی زمینِ صحنه شنا می‌کند.
 */
function drawGlassPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  pal: Palette,
  accent: string,
  glass: GlassStyle,
): void {
  const radius = glass.radius;
  // سایه‌ی محیطی نرم
  ctx.save();
  ctx.shadowColor = 'rgba(2,6,12,0.55)';
  ctx.shadowBlur = 64;
  ctx.shadowOffsetY = 24;
  rr(ctx, x, y, width, height, radius);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.restore();

  // هاله‌ی لهجه‌ای پشت کارت
  ctx.save();
  ctx.shadowColor = hexToRgba(accent, glass.glow);
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 6;
  rr(ctx, x, y, width, height, radius);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.restore();

  // بدنه‌ی گرادیانی؛ روی پوسته‌های روشن، بالا سفید و پایین رگه‌ی مرکب است
  const body = ctx.createLinearGradient(x, y, x, y + height);
  const topColor = pal.dark ? hexToRgba(pal.ink, glass.bodyFrom) : `rgba(255,255,255,${glass.bodyFrom})`;
  body.addColorStop(0, topColor);
  body.addColorStop(0.45, 'rgba(0,0,0,0)');
  body.addColorStop(1, pal.dark ? `rgba(0,0,0,${glass.bodyTo})` : hexToRgba(pal.ink, glass.bodyTo));
  rr(ctx, x, y, width, height, radius);
  ctx.fillStyle = body;
  ctx.fill();

  // بافت پوسته: نقطه، خط‌کش کاغذی، دانه‌ی شبنمی یا قاب لوکس
  ctx.save();
  rr(ctx, x, y, width, height, radius);
  ctx.clip();
  if (glass.texture === 'dots') {
    ctx.fillStyle = hexToRgba(pal.ink, glass.textureAlpha);
    const step = glass.textureStep;
    for (let dotX = x + step; dotX < x + width; dotX += step) {
      for (let dotY = y + step; dotY < y + height; dotY += step) {
        ctx.beginPath();
        ctx.arc(dotX, dotY, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (glass.texture === 'lines') {
    ctx.strokeStyle = hexToRgba(pal.ink, glass.textureAlpha);
    ctx.lineWidth = 1;
    for (let lineY = y + glass.textureStep; lineY < y + height; lineY += glass.textureStep) {
      ctx.beginPath();
      ctx.moveTo(x, lineY);
      ctx.lineTo(x + width, lineY);
      ctx.stroke();
    }
  } else if (glass.texture === 'grain') {
    ctx.strokeStyle = hexToRgba(pal.ink, glass.textureAlpha);
    ctx.lineWidth = 1;
    const step = glass.textureStep;
    for (let grainX = x + step; grainX < x + width + height; grainX += step) {
      // رگه‌های مورب کوتاه، مثل بافت کاغذ پاستیلی
      const offset = (grainX - x) % (height + step);
      ctx.beginPath();
      ctx.moveTo(grainX, y + offset * 0.5);
      ctx.lineTo(grainX - step * 0.6, y + offset * 0.5 + step * 0.6);
      ctx.stroke();
    }
  }
  // درخشش نرم گوشه‌ی بالا-راست (همه‌ی پوسته‌ها)
  const bloom = ctx.createRadialGradient(x + width * 0.82, y + 10, 0, x + width * 0.82, y + 10, width * 0.55);
  bloom.addColorStop(0, hexToRgba(accent, pal.dark ? 0.1 : 0.07));
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(x, y, width, height);
  ctx.restore();

  // خط موی بالای کارت با رنگ لهجه
  const sheen = ctx.createLinearGradient(x, y, x + width, y);
  sheen.addColorStop(0, hexToRgba(accent, 0));
  sheen.addColorStop(0.35, hexToRgba(accent, glass.hairline));
  sheen.addColorStop(1, hexToRgba(accent, 0));
  rr(ctx, x + 18, y + 0.5, width - 36, 1.6, 0.8);
  ctx.fillStyle = sheen;
  ctx.fill();

  // قاب نازک (و قاب داخلی دوم در پوسته‌ی لوکس)
  rr(ctx, x, y, width, height, radius);
  ctx.strokeStyle = pal.dark ? hexToRgba(pal.ink, 0.1) : hexToRgba(pal.ink, 0.14);
  ctx.lineWidth = 1;
  ctx.stroke();
  if (glass.doubleFrame) {
    rr(ctx, x + 7, y + 7, width - 14, height - 14, Math.max(4, radius - 6));
    ctx.strokeStyle = hexToRgba(accent, 0.28);
    ctx.lineWidth = 1;
    ctx.stroke();
    // گوشه‌های برجسته
    const corner = 22;
    ctx.strokeStyle = hexToRgba(accent, 0.55);
    ctx.lineWidth = 1.6;
    [
      [x + 7, y + 7, 1, 1],
      [x + width - 7, y + 7, -1, 1],
      [x + 7, y + height - 7, 1, -1],
      [x + width - 7, y + height - 7, -1, -1],
    ].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + corner * 0.2 * dx, cy);
      ctx.lineTo(cx + corner * dx, cy);
      ctx.moveTo(cx, cy + corner * 0.2 * dy);
      ctx.lineTo(cx, cy + corner * dy);
      ctx.stroke();
    });
  }
}

/** قرص کوچک عدد/برچسب: پس‌زمینه‌ی گرد + متن، برای جایگزینی متنِ لخت */
function drawValueChip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  pal: Palette,
  accent: string,
  options: { align?: 'left' | 'right' | 'center'; size?: number; strong?: boolean } = {},
): number {
  const size = options.size ?? 14;
  ctx.save();
  ctx.font = `700 ${size}px Vazirmatn, system-ui, sans-serif`;
  const width = Math.min(190, ctx.measureText(text).width + size * 1.5);
  const height = size * 2;
  const align = options.align ?? 'right';
  const left = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
  rr(ctx, left, y - height + size * 0.75, width, height, height / 2);
  ctx.fillStyle = options.strong ? hexToRgba(accent, 0.16) : hexToRgba(pal.ink, 0.07);
  ctx.fill();
  ctx.strokeStyle = options.strong ? hexToRgba(accent, 0.4) : hexToRgba(pal.ink, 0.08);
  ctx.lineWidth = 1;
  ctx.stroke();
  drawText(ctx, text, left + width / 2, y + size * 0.2, {
    size,
    weight: 700,
    color: options.strong ? accent : pal.ink,
    align: 'center',
    maxWidth: width - 8,
  });
  ctx.restore();
  return width;
}

function rectsOverlap(a: Rect, b: Rect, gap = 8): boolean {
  return !(
    a.x + a.w + gap < b.x ||
    b.x + b.w + gap < a.x ||
    a.y + a.h + gap < b.y ||
    b.y + b.h + gap < a.y
  );
}

/** جای‌گذاری هوشمند برچسب تا روی کارت مسیر یا نوار زیرنویس نیفتد */
function placeLabel(
  anchor: Pt,
  width: number,
  height: number,
  reserved: Rect[],
  safeTop: number,
  safeBottom: number,
): { x: number; y: number } {
  const candidates: Array<{ x: number; y: number }> = [
    { x: anchor.x - width / 2, y: anchor.y + 22 },
    { x: anchor.x - width / 2, y: anchor.y - 22 - height },
  ];
  for (const distance of [26, 90, 160, 240, 330]) {
    candidates.push(
      { x: anchor.x - distance - width, y: anchor.y - height / 2 },
      { x: anchor.x + distance, y: anchor.y - height / 2 },
    );
  }
  for (const distance of [100, 190, 280]) {
    candidates.push(
      { x: anchor.x - width / 2, y: anchor.y + distance },
      { x: anchor.x - width / 2, y: anchor.y - distance - height },
    );
  }

  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const clamped = {
      x: Math.min(Math.max(candidate.x, 24), STAGE_W - width - 24),
      y: Math.min(Math.max(candidate.y, safeTop), safeBottom - height),
    };
    const rect: Rect = { x: clamped.x, y: clamped.y, w: width, h: height };
    let score = 0;
    for (const zone of reserved) {
      if (rectsOverlap(rect, zone)) {
        const overlapW =
          Math.min(rect.x + rect.w, zone.x + zone.w) - Math.max(rect.x, zone.x);
        const overlapH =
          Math.min(rect.y + rect.h, zone.y + zone.h) - Math.max(rect.y, zone.y);
        score += (Math.max(0, overlapW) * Math.max(0, overlapH) + 400) * 1000;
      }
    }
    // فاصله‌ی زیاد از نشانگر را کمی جریمه کن
    score += Math.hypot(clamped.x + width / 2 - anchor.x, clamped.y + height / 2 - anchor.y);
    if (score < bestScore) {
      bestScore = score;
      best = clamped;
    }
  }
  return best;
}

const MODE_GLYPH: Record<TravelMode, string> = {
  road: 'جاده‌ای',
  rail: 'ریلی',
  air: 'هوایی',
};

function drawModeIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mode: TravelMode,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (mode === 'rail') {
    ctx.beginPath();
    ctx.moveTo(-1, -11);
    ctx.lineTo(-1, 11);
    ctx.moveTo(5, -11);
    ctx.lineTo(5, 11);
    ctx.stroke();
    for (let i = -8; i <= 8; i += 5) {
      ctx.beginPath();
      ctx.moveTo(-4, i);
      ctx.lineTo(8, i);
      ctx.stroke();
    }
  } else if (mode === 'air') {
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(0, -6);
    ctx.lineTo(6, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-2, -12);
    ctx.lineTo(-2, 12);
    ctx.moveTo(6, -12);
    ctx.lineTo(6, 12);
    ctx.stroke();
    for (let i = -8; i <= 8; i += 8) {
      ctx.beginPath();
      ctx.moveTo(-2, i);
      ctx.lineTo(6, i);
      ctx.stroke();
    }
  }
  ctx.restore();
}

interface GeoJSONLike {
  features?: Array<{
    properties?: { name?: string } | null;
    geometry?: { coordinates?: number[][][][] } | null;
  }>;
}

/**
 * داده‌ی مرز استان‌ها همراه بسته‌ی برنامه می‌آید (import مستقیم JSON) تا نقشه
 * به مسیر اجرا، مسیر پیش‌نمایش یا دسترسی شبکه وابسته نباشد.
 */
export function loadProvinces(): Promise<ProvinceData> {
  try {
    return Promise.resolve(buildProvinces(iranGeo as unknown as GeoJSONLike));
  } catch (error) {
    return Promise.reject(error);
  }
}

function buildProvinces(geojson: GeoJSONLike): ProvinceData {
  const provinces: Province[] = [];
  let bbox: BBox = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };

  for (const feature of geojson.features ?? []) {
    const rings: Pt[][] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const polygons = feature.geometry?.coordinates ?? [];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        const projected = ring.map((coord: number[]) => project(coord[0], coord[1]));
        if (projected.length > 3) rings.push(projected);
        for (const point of projected) {
          if (point.x < minX) minX = point.x;
          if (point.y < minY) minY = point.y;
          if (point.x > maxX) maxX = point.x;
          if (point.y > maxY) maxY = point.y;
        }
      }
    }
    if (!rings.length) continue;
    provinces.push({
      name: feature.properties?.name ?? '',
      rings,
      bbox: { minX, minY, maxX, maxY },
    });
    bbox = {
      minX: Math.min(bbox.minX, minX),
      minY: Math.min(bbox.minY, minY),
      maxX: Math.max(bbox.maxX, maxX),
      maxY: Math.max(bbox.maxY, maxY),
    };
  }

  if (!provinces.length) throw new Error('داده‌ی نقشه خالی است');
  return { provinces, bbox };
}

export class StageRenderer {
  /** آیا نقشه‌ی خیابانی فعلی روشن است؟ (برای انتخاب رنگ متن روی نقشه) */
  private mapIsLight = false;

  /**
   * مرکبِ نوشته روی نقشه (از ۲٫۰٫۳).
   * پیش‌فرضِ نقشه‌ی واقعی، کاشیِ روشنِ OpenStreetMap است؛ نوشته‌ی سفید/کرمِ
   * تمِ تیره روی آن خوانده نمی‌شد. هر جا متن روی خودِ نقشه می‌نشیند (عنوان
   * صحنه، نوار بالا، نام شهر)، از این تابع رنگ می‌گیرد تا روی کاشیِ روشن تیره
   * و روی نقشه‌ی تیره/شماتیک روشن بماند.
   */
  private mapInk(pal: Palette, tone: 'strong' | 'dim' | 'faint' = 'strong'): string {
    if (!this.mapIsLight) {
      return tone === 'strong' ? pal.ink : tone === 'dim' ? pal.inkDim : pal.inkFaint;
    }
    return tone === 'strong'
      ? '#0b1220'
      : tone === 'dim'
        ? 'rgba(11,18,32,0.82)'
        : 'rgba(11,18,32,0.6)';
  }
  /** زمان محلی صحنه‌ی در حال رسم (برای افکت متن) */
  private localTime = 0;
  /** شدت زوم کارت‌های همین صحنه و پیشرفت خروج آن‌ها در همین فریم */
  private cardZoomAmount = 0;
  private cardExit = 0;
  /** طول تخمینی نریشن صحنه‌ی جاری؛ برای هم‌گام‌کردن هایلایت با گزارش */
  private speechSeconds = 0;
  /**
   * نسبت واقعی متنِ خوانده‌شده (۰ تا ۱) که از خود صدا می‌آید.
   * وقتی پخش صدا در جریان است، زیرنویس به‌جای تخمین زمانی از همین عدد
   * استفاده می‌کند تا کلمه‌ی روشن دقیقاً همان کلمه‌ای باشد که شنیده می‌شود.
   */
  private speechRatio: number | null = null;
  /**
   * بزرگ‌نمایی لایه‌ی خواندنی (متن‌ها، کارت‌ها و نوار زیرنویس) برای خروجی‌های
   * بزرگ مثل ۴K: عدد ۱ یعنی هم‌اندازه‌ی پیش‌نمایش. فقط همین لایه‌ها بزرگ
   * می‌شوند، نه نقشه؛ هر بلوک از گوشه‌ی خودش (نه از مرکز صفحه) رشد می‌کند تا
   * چیزی از کادر بیرون نزند.
   */
  private uiScale = 1;
  /** نسبت تصویر خروجی (۱۶:۹ پیش‌فرض) */
  private aspect: AspectId = 'wide';
  /**
   * نقطه‌ی اشاره‌گر روی صحنه (مختصات ۱۶۰۰×۹۰۰) برای حالت‌های هاور.
   * خالی = هیچ چیزی زیر انگشت نیست؛ در این حالت خروجی بیت‌به‌بیت نسخه‌های
   * قبل است.
   */
  private hoverPoint: { x: number; y: number } | null = null;
  /** زمان داخل صحنه برای حس عمق (دالی/پارالاکس) و طول همان صحنه */
  private depthClock = 0;
  private depthSpan = 1;
  /**
   * اندازه‌ی نوار زیرنویس. در قاب‌های عمودی، زیرنویس روی فضای خالی پایین
   * قاب می‌نشیند؛ پس درشت‌تر و پهن‌تر می‌شود تا روی گوشی خوانا باشد.
   */
  private captionBox = { width: 1160, size: 21, lineHeight: 32, maxLines: 2 };
  /**
   * ظاهرِ تصویرِ همین صحنه (۲٫۱۶٫۰). یک‌بار در هر فریم از `scene.mediaStyle`
   * پر می‌شود و همهٔ جاهایی که قابِ تصویر کشیده می‌شود از همین می‌خوانند
   * (گالری، تصویرِ شاخص، رسانهٔ شبکهٔ اجتماعی و کلیپ) — بدونِ تکرارِ منطق.
   */
  private mediaFrame = { radius: 22, blur: 0, dim: 0 };

  /** پیش‌نمایشِ یک/چند انیمیشن روی بوم؛ `null` یعنی برگشتن به حالتِ عادی */
  setFxPreview(preview: { target: string; layers: FxLayer[] } | null): void {
    this.fxPreview = preview && preview.layers.length ? preview : null;
  }

  /**
   * همان `fxPoseFor`، ولی اگر پیش‌نمایشی برای همین هدف فعال باشد، پشتهٔ
   * پیش‌نمایش را می‌خواند. همهٔ جای‌های رندرر از همین رد می‌شوند، پس «پیش‌نمایشِ
   * تک‌انیمیشن» دقیقاً همان مسیرِ رندرِ واقعی را طی می‌کند.
   */
  private fxPose(
    scene: { fx?: Record<string, FxLayer[]> | null },
    target: string,
    local: number,
    end = 0,
  ): FxPose {
    const preview = this.fxPreview;
    if (preview && preview.target === target) {
      return composeFx(preview.layers, local, end);
    }
    return fxPoseFor(scene, target, local, end);
  }
  /**
   * «پیش‌نمایشِ یک انیمیشن» (۲٫۱۹٫۰): وقتی پنل می‌خواهد فقط یک لایه — یا فقط
   * همان چیزی که هنوز اضافه نشده — را نشان دهد، پشتهٔ افکتِ همین هدف با این
   * فهرست جایگزین می‌شود. `null` = همان پشتهٔ واقعیِ صحنه.
   */
  private fxPreview: { target: string; layers: FxLayer[] } | null = null;
  /** حس حرکت و گوشه‌های گرد این پروژه (از تنظیمات پروژه) */
  private motion: MotionSettings = normalizeMotion(null);
  /** شخصیت کارت شیشه‌ای همین پوسته (از ۱٫۷۸٫۰) */
  private glass: GlassStyle = glassStyleFor(undefined);
  /** اگر کل بدنه‌ی صحنه از قبل مقیاس گرفته، لایه‌های تودرتو دوباره مقیاس نگیرند */
  private uiScaleDepth = 0;
  /** چند فریم پشت‌سرهم هیچ کاشی‌ای نرسیده (برای کنار گذاشتن منبع خطادار) */
  private emptyTileFrames = 0;
  /** اگر کاشی‌های این زوم نیامدند، یک پله پایین‌تر درخواست می‌شود */
  private tileZoomDrop = 0;
  /**
   * سطحِ کاشیِ «پایدار» (۲٫۰٫۴۵).
   *
   * ایراد کاربر: «نقشه در طول مسیر در برخی نقاط پرش دارد». ریشه: انتخابِ سطح
   * هر فریم از صفر انجام می‌شد و آستانهٔ ۷۰٪ آمادگی، حینِ حرکتِ دوربین بالا و
   * پایین می‌رفت — نقشه یک فریم سطحِ تیز و فریمِ بعد سطحِ بزرگ‌شدهٔ والد را
   * می‌کشید (و اگر هیچ سطحی به ۷۰٪ نمی‌رسید، برای یک فریم هیچ کاشی‌ای کشیده
   * نمی‌شد و بافتِ شماتیک بیرون می‌زد). نتیجه: «پرش» در بعضی نقطه‌های مسیر.
   * حالا سطحِ فعلی با هیسترزیس نگه داشته می‌شود و هیچ فریمی خالی نمی‌ماند.
   */
  private tileStickyZ: number | null = null;
  private tileStickyAt = 0;
  /** شناسهٔ صحنهٔ نقشهٔ جاری — با تغییرِ صحنه، سطحِ کاشیِ پایدار صفر می‌شود */
  private lastFocusSceneId = '';
  /** چارچوبِ جاری — برای حافظهٔ یک‌فریمیِ هندسهٔ مسیر */
  private frameId = 0;
  private routeCacheKey = '';
  private routeCacheValue:
    | {
        points: Pt[];
        cumulative: number[];
        total: number;
        real: boolean;
        km: number;
        marks: number[];
      }
    | null = null;
  /** فریم‌های پیاپیِ بدون کاشی؛ برای افتادن خودکار به بافت برداری (۲٫۰٫۳) */
  private tileMissFrames = 0;
  /**
   * نمای موقتِ کاربر روی نقشه (از ۱٫۹۹٫۱۵): زوم دو انگشتی و چرخ ماوس روی بوم
   * ارائه. جابه‌جایی/زوم فقط روی همین دوربینِ نقشه اثر می‌گذارد و در فایل پروژه
   * ذخیره نمی‌شود؛ با تغییر صحنه صفر می‌شود.
   */
  private mapView = { sceneId: '', dx: 0, dy: 0, dz: 0 };
  /** دوربین پایه‌ی نقشه در آخرین فریم، برای لنگر انداختن زوم روی انگشت */
  private mapBaseCamera: MapCamera | null = null;
  /** آیا فریم جاری یک صحنه‌ی نقشه است؟ (ژست فقط روی نقشه فعال می‌شود) */
  private mapActive = false;

  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  /**
   * ناحیه‌ی فوکس عنصر فعال صحنه (مختصات استیج). صحنه‌های کارت‌دار آن را
   * می‌گذارند تا فوکس با `follow: 'auto'` روی همان کارت بنشیند.
   */
  private focusSpot: { x: number; y: number; rx: number; ry: number } | null = null;
  /** وضعیتِ «زومِ روزنامه» در همین فریم (۲٫۰٫۵۴/۵۶) */
  private zoomState: ZoomState | null = null;
  /** چیدمانِ زومِ فعالِ همین فریم (برای شکلِ ناحیه و شدتِ بلور) */
  private zoomFlow: ZoomFlow | null = null;
  /** هایلایتِ زمان‌بندی‌شدهٔ دلِ حرکتِ دوربین (۲٫۰٫۵۹) */
  private zoomHighlight: { phrase: string; progress: number } | null = null;
  /** آخرین نتیجهٔ pure Scene Director؛ برای editor/scrub/export یکسان. */
  private directorFrame: ResolvedSceneFrame | null = null;
  /** بوم‌های کمکی بلور؛ یک‌بار ساخته و بین فریم‌ها بازاستفاده می‌شوند */
  private blurScratch: HTMLCanvasElement[] = [];
  private provinces: ProvinceData | null;
  private routes = new Map<string, Route>();
  private highlights = new Map<string, Set<string>>();
  private images = new Map<string, { img: HTMLImageElement | null; failed: boolean }>();
  /**
   * کلیپ‌های ویدیویی صحنه‌ی «کلیپ» (از ۱٫۷۵٫۰). یک عنصر ویدیو برای هر منبع
   * نگه داشته می‌شود تا هر فریم از همان عنصر کشیده شود؛ جابه‌جایی زمان فقط
   * وقتی انجام می‌شود که اختلاف از نیم‌ثانیه بیشتر شود.
   */
  private videos = new Map<string, HTMLVideoElement>();
  /** آخرین منبع ویدیوی کشیده‌شده، برای هم‌گام‌سازی پخش */
  private clipState: { key: string; time: number } = { key: '', time: 0 };
  private cellState: { key: string; time: number } = { key: '', time: 0 };
  private revision = 0;
  /**
   * حالت کاشی: `plain` فقط برای بوم پیش‌نمایش روی صفحه (بدون crossOrigin، هیچ
   * محدودیت CORS)؛ `cors` برای بوم خروجی (ضبط ویدیو/تصویر) تا بوم آلوده نشود و
   * `toBlob`/`captureStream` کار کند.
   */
  private tileMode: TileMode;

  constructor(
    canvas: HTMLCanvasElement,
    provinces: ProvinceData | null = null,
    options: { tileMode?: TileMode } = {},
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D در دسترس نیست');
    this.canvas = canvas;
    this.ctx = ctx;
    this.provinces = provinces;
    this.tileMode = options.tileMode ?? 'cors';
    // با رسیدن هر کاشی نقشه، تصویر دوباره کشیده می‌شود
    tileCache.onLoad(() => {
      this.revision += 1;
    });
    this.trackState(ctx);
  }

  /**
   * عمق save/restore بوم (از ۱٫۹۷٫۱). اگر یک شاخه‌ی رسم، save را بی‌restore
   * رها کند — مثلاً به‌خاطر یک return زودهنگام یا خطای وسط رسم یک عکس — آن
   * کلیپ/ترانسفورم به فریم بعد و حتی صحنه‌های بعدی نشت می‌کرد و تصویر و ارائه
   * را خراب می‌کرد. با شمردن عمق، در آغاز هر فریم stateهای جامانده بسته می‌شوند
   * تا رندر هر لحظه تماماً مستقل از تاریخچه‌ی قبل/بعد باشد.
   */
  private stateDepth = 0;
  private countedCtx: CanvasRenderingContext2D | null = null;

  private trackState(ctx: CanvasRenderingContext2D): void {
    if (this.countedCtx === ctx) return;
    const rawSave = ctx.save.bind(ctx);
    const rawRestore = ctx.restore.bind(ctx);
    ctx.save = () => {
      this.stateDepth += 1;
      rawSave();
    };
    ctx.restore = () => {
      if (this.stateDepth > 0) this.stateDepth -= 1;
      rawRestore();
    };
    this.countedCtx = ctx;
  }

  /** بستن saveهای جامانده‌ی فریم قبلی (۱٫۹۷٫۱) */
  private drainState(): void {
    let guard = 0;
    while (this.stateDepth > 0 && guard < 128) {
      this.ctx.restore();
      guard += 1;
    }
    this.stateDepth = 0;
  }

  /**
   * کاشی‌هایی که برای پخش همه‌ی صحنه‌های نقشه لازم است (برای پیش‌بارگذاری).
   * برای هر صحنه چند لحظه نمونه‌برداری می‌شود تا مسیر حرکت دوربین هم پوشش
   * داده شود و در زمان پخش، نقشه تکه‌تکه ظاهر نشود.
   */
  mapTileRequests(
    project: Project,
    spans: SceneSpan[],
    samples = 7,
    dark = true,
  ): Array<{ z: number; x: number; y: number }> {
    const collected = new Map<string, { z: number; x: number; y: number }>();
    const bundleZoom = bundleMaxZoom();
    const maxZoom = bundleZoom ? Math.min(activeSourceMaxZoom(dark), bundleZoom + 1) : activeSourceMaxZoom(dark);
    /** کاشی‌های یک سطحِ مشخص در کادرِ این دوربین */
    const collectLevel = (camera: Camera, scale: number, z: number): void => {
      const tiles = Math.pow(2, z);
      const tileWorld = 1 / tiles;
      const worldPerPx = 1 / scale;
      const x0 = Math.floor((camera.x - (STAGE_W / 2) * worldPerPx) / tileWorld) - 1;
      const x1 = Math.floor((camera.x + (STAGE_W / 2) * worldPerPx) / tileWorld) + 1;
      const y0 = Math.max(0, Math.floor((camera.y - (STAGE_H / 2) * worldPerPx) / tileWorld) - 1);
      const y1 = Math.min(tiles - 1, Math.floor((camera.y + (STAGE_H / 2) * worldPerPx) / tileWorld) + 1);
      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = ((tx % tiles) + tiles) % tiles;
        for (let ty = y0; ty <= y1; ty += 1) {
          /**
           * کاشی‌ای که بستهٔ محلی پوشش می‌دهد ولی برای این زوم ساخته نشده را
           * رندرر هرگز نمی‌کشد (همان‌جا سطح را یک پله پایین می‌آورد)؛ پس
           * خواستنش فقط دروازهٔ آماده‌سازی را کند می‌کند (۲٫۰٫۳۶).
           */
          if (
            bundleZoom &&
            !isTileBaked(z, wrapped, ty) &&
            bundleCoversTile(z, wrapped, ty)
          ) {
            continue;
          }
          collected.set(`${z}/${wrapped}/${ty}`, { z, x: wrapped, y: ty });
        }
      }
    };
    /**
     * کاشی‌های لازمِ یک دوربین (۲٫۰٫۳۶).
     *
     * دو تغییر نسبت به قبل، هر دو برای این‌که «دروازهٔ آماده‌سازی» دقیقاً همان
     * چیزی را بگیرد که رندرر می‌کشد:
     *  ۱) نمای کشور/استان (مقیاسِ کم) کاشی نمی‌کشد؛ قبلاً همان‌جا هم کاشی
     *     خواسته می‌شد و صدها درخواست بی‌مصرف وارد صف می‌شد.
     *  ۲) رندرر سطحِ هدف و **تا پنج پله پایین‌تر** را می‌کشد (اگر سطحِ هدف
     *     به ۷۰٪ آماده نباشد، والد را بزرگ می‌کند)؛ پس سطحِ هدف و دو پله
     *     پایین‌ترش هم گرفته می‌شوند تا هیچ فریمی «شماتیک» نماند.
     */
    const collect = (camera: Camera): void => {
      const scale = cameraScale(camera, STAGE_W, STAGE_H);
      /** آستانهٔ نقشهٔ نزدیک، همان آستانهٔ رندرر (detailZoom) */
      if (scale <= 260000) return;
      const z = tileZoomForScale(scale, maxZoom);
      collectLevel(camera, scale, z);
      collectLevel(camera, scale, z - 1);
      collectLevel(camera, scale, z - 2);
    };
    for (const span of spans) {
      const scene = span.scene;
      /**
       * صحنه‌ی «زوم روی محله» هم از نمای شهر به سطح خیابان می‌رود و در طول زوم
       * چند سطح کاشی می‌خواهد؛ پیش از ۲٫۰٫۸ این صحنه‌ها پیش‌بارگذاری نمی‌شدند و
       * در پخش، وسطِ زومِ تند کاشی نمی‌رسید و «جزئیات گم» می‌شد.
       */
      if (scene.kind === 'focus') {
        // فقط وقتی خودِ صحنه کاشی می‌کشد (خیابانی + زیربنای کاشی)
        if ((scene.focus.basemap ?? 'tiles') !== 'tiles') continue;
        for (let i = 0; i < samples; i += 1) {
          const t = (i / Math.max(1, samples - 1)) * Math.max(0.001, scene.duration - 0.01);
          collect(this.focusCameraAt(scene, t).camera);
        }
        continue;
      }
      if (scene.kind !== 'map') continue;
      /**
       * دیگر شرطِ `street` لازم نیست (۲٫۰٫۳۶): با پیش‌فرضِ «کاشی»، هر صحنهٔ
       * نقشه‌ای که دوربینش به سطحِ خیابان برسد کاشی می‌کشد — همان‌جا هم باید
       * از قبل گرفته شود. `collect` خودش نماهای دور (مقیاسِ کم) را رد می‌کند.
       */
      const route = this.resolveRoute(scene).route;
      const sceneMaxZoom = scene.map.fromPoint || scene.map.street ? 18.2 : 8.2;
      for (let i = 0; i < samples; i += 1) {
        const t = (i / Math.max(1, samples - 1)) * Math.max(0.001, scene.duration - 0.01);
        collect(cameraForMapScene(scene, route, t, STAGE_W, STAGE_H, sceneMaxZoom).camera);
      }
    }
    return [...collected.values()];
  }

  /** تصویر کتابخانه‌ی پروژه؛ در صورت نبود، بارگذاری شروع می‌شود */
  /**
   * کشیدن تصویر با «پوشش» کادر (بدون کشیدگی) — ۲٫۰٫۲۰.
   * تصویر توقف و کارت باید نسبت درست داشته باشند، نه فشرده.
   */
  private drawImageCover(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const sourceW = image.naturalWidth || image.width || w;
    const sourceH = image.naturalHeight || image.height || h;
    if (!sourceW || !sourceH) return;
    const scale = Math.max(w / sourceW, h / sourceH);
    const cropW = w / scale;
    const cropH = h / scale;
    const sx = (sourceW - cropW) / 2;
    const sy = (sourceH - cropH) / 2;
    ctx.drawImage(image, sx, sy, cropW, cropH, x, y, w, h);
  }

  private mediaImage(project: Project, mediaId: string | null): HTMLImageElement | null {
    if (!mediaId) return null;
    const item = (project.media ?? []).find((entry) => entry.id === mediaId);
    return item ? this.imageFor(item) : null;
  }

  /** بارگذاری همه‌ی تصاویر کتابخانه پیش از رندر (برای خروجی گرفتن) */
  async preloadMedia(project: Project): Promise<void> {
    if (typeof Image === 'undefined') return;
    const items = project.media ?? [];
    await Promise.all(
      items.map(
        (item) =>
          new Promise<void>((resolve) => {
            const existing = this.images.get(item.src);
            if (existing?.img) {
              resolve();
              return;
            }
            const record = existing ?? { img: null, failed: false };
            this.images.set(item.src, record);
            const image = new Image();
            if (typeof window !== 'undefined') image.crossOrigin = 'anonymous';
            let settled = false;
            const done = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            image.onload = () => {
              record.img = image;
              this.revision += 1;
              done();
            };
            image.onerror = () => {
              record.failed = true;
              done();
            };
            image.src = item.src;
            setTimeout(done, 4000);
          }),
      ),
    );
  }

  private imageFor(item: MediaItem): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const found = this.images.get(item.src);
    if (found) return found.img;
    const record: { img: HTMLImageElement | null; failed: boolean } = {
      img: null,
      failed: false,
    };
    this.images.set(item.src, record);
    const image = new Image();
    // فقط در مرورگر لازم است؛ در محیط تست بدون DOM باعث می‌شود تصویر لود نشود
    if (typeof window !== 'undefined') image.crossOrigin = 'anonymous';
    image.onload = () => {
      record.img = image;
      this.revision += 1;
    };
    image.onerror = () => {
      record.failed = true;
    };
    image.src = item.src;
    return null;
  }

  setProvinces(provinces: ProvinceData): void {
    this.provinces = provinces;
  }

  /**
   * وصل‌کردن همین رندرر به canvas تازه‌ای که React پس از mount ساخته است.
   * با ساخت رندرر جدید، listenerهای tileCache و کش‌های تصویر از دست می‌رفتند؛
   * این روش فقط context و مرجع canvas را جابه‌جا می‌کند.
   */
  attachCanvas(canvas: HTMLCanvasElement): void {
    if (this.canvas === canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D در دسترس نیست');
    this.drainState();
    this.canvas = canvas;
    this.ctx = ctx;
    this.stateDepth = 0;
    this.countedCtx = null;
    this.trackState(ctx);
    this.revision += 1;
  }

  resize(cssWidth: number, cssHeight: number, dpr = 1): void {
    const width = Math.max(320, Math.round(cssWidth * dpr));
    const height = Math.max(180, Math.round(cssHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.revision += 1;
  }

  getRevision(): number {
    return this.revision;
  }

  /**
   * هم‌گام‌سازی زیرنویس با صدای در حال پخش.
   *
   * `ratio` نسبت متنِ خوانده‌شده تا این لحظه است (۰ ابتدای نریشن، ۱ انتها) یا
   * `null` وقتی صدایی در جریان نیست؛ در حالت `null` زیرنویس مثل قبل از
   * زمان‌بندی تخمینی استفاده می‌کند.
   */
  setSpeechCursor(ratio: number | null): void {
    this.speechRatio = ratio === null || !Number.isFinite(ratio) ? null : clamp(ratio);
  }

  /**
   * بزرگ‌نمایی لایه‌ی خواندنی برای خروجی‌های ۲K/۴K.
   * مقدار بین ۱ تا ۱٫۲۵ پذیرفته می‌شود؛ ۱ یعنی هیچ تغییری (پیش‌فرض پخش).
   */
  setUiScale(scale: number): void {
    this.uiScale = Number.isFinite(scale) ? Math.min(1.25, Math.max(1, scale)) : 1;
  }

  getUiScale(): number {
    return this.uiScale;
  }

  /**
   * نسبت تصویر خروجی. برای ۹:۱۶ و ۱:۱ محتوا با عرض کامل در وسط قاب می‌نشیند و
   * پس‌زمینه/نوارها تا لبه‌ها کشیده می‌شوند (قاب تمام‌قد).
   */
  setAspect(aspect: AspectId): void {
    const next = normalizeAspect(aspect);
    if (next === this.aspect) return;
    this.aspect = next;
    this.revision += 1;
  }

  getAspect(): AspectId {
    return this.aspect;
  }

  /**
   * مختصات اشاره‌گر مرورگر را به مختصات صحنه (۱۶۰۰×۹۰۰) تبدیل می‌کند؛
   * حاشیه‌ی قاب‌های عمودی و مربع هم حساب می‌شود تا هاور دقیق بماند.
   */
  /** ناحیه‌های کلیک‌پذیر آیتم‌های همین فریم (۱٫۹۹٫۰) */
  private hits: HitBox[] = [];
  /** آخرین هندسهٔ جدول صحنه برای قرارگرفتن ویرایشگر درجای React. */
  private tableEditBox: TableEditorBox | null = null;
  private tableEditCells: TableEditorCell[] = [];
  /**
   * نگاشت مختصات مدل به صفحه برای صحنه‌هایی که دوربین روی محتوا زوم می‌کند
   * (فهرست و آمار). خالی = بدون زوم (۱٫۹۹٫۲).
   */
  private contentMap: { scale: number; px: number; py: number; ox: number; oy: number } | null = null;
  /**
   * جابه‌جاییِ بدنهٔ صحنه در آخرین فریم. hit boxها در مختصات مدل ثبت می‌شوند،
   * ولی بدنه قبل از دوربینِ محتوا روی canvas کشیده می‌شود؛ این offset باید در
   * هر دو جهت hit-testing و کادرِ انتخاب حساب شود.
   */
  private layoutBody: { x: number; y: number } = { x: 0, y: 0 };

  /** مختصات صفحه را به مختصات مدل (قبل از جابه‌جایی بدنه و زوم دوربین) برمی‌گرداند */
  private toModel(point: { x: number; y: number }): { x: number; y: number } {
    const shifted = {
      x: point.x - this.layoutBody.x,
      y: point.y - this.layoutBody.y,
    };
    const map = this.contentMap;
    if (!map || Math.abs(map.scale - 1) < 1e-4) return shifted;
    return {
      x: map.ox + (shifted.x - map.px) / map.scale,
      y: map.oy + (shifted.y - map.py) / map.scale,
    };
  }

  /** معکوس نگاشت مدل→صفحه (برای تست، کادر انتخاب و راهنما) */
  modelToScenePoint(point: { x: number; y: number }): { x: number; y: number } {
    const map = this.contentMap;
    const cameraPoint = !map || Math.abs(map.scale - 1) < 1e-4
      ? point
      : {
          x: map.px + (point.x - map.ox) * map.scale,
          y: map.py + (point.y - map.oy) * map.scale,
        };
    return {
      x: cameraPoint.x + this.layoutBody.x,
      y: cameraPoint.y + this.layoutBody.y,
    };
  }

  /** عنوان/زیرعنوان قبل از دوربینِ محتوا رسم می‌شوند؛ فقط offset بدنه را برمی‌گردانند. */
  private bodyFreeScenePoint(point: { x: number; y: number }): { x: number; y: number } {
    return { x: point.x - this.layoutBody.x, y: point.y - this.layoutBody.y };
  }

  /** نقطهٔ مقایسه برای هر ناحیه؛ overlay و caption بعد از transformِ بدنه رسم شده‌اند. */
  private hitPointFor(
    hit: HitBox,
    scene: { x: number; y: number },
    model: { x: number; y: number },
  ): { x: number; y: number } {
    if (hit.id.startsWith('overlay-') || hit.id === 'caption') return scene;
    if (hit.id === 'heading' || hit.id === 'subtitle') return this.bodyFreeScenePoint(scene);
    return model;
  }

  /** همان ناحیه در مختصات صحنه؛ برای کادر انتخاب، marquee و ویرایشگر متن. */
  private sceneHitBox(hit: HitBox): HitBox {
    if (hit.id.startsWith('overlay-') || hit.id === 'caption') return { ...hit };
    if (hit.id === 'heading' || hit.id === 'subtitle') {
      return {
        ...hit,
        x: hit.x + this.layoutBody.x,
        y: hit.y + this.layoutBody.y,
      };
    }
    const rotation = Number(hit.rotation ?? 0);
    if (Number.isFinite(rotation) && Math.abs(rotation) > 0.001) {
      const center = { x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 };
      const sceneCenter = this.modelToScenePoint(center);
      const sceneUnit = this.modelToScenePoint({ x: center.x + 1, y: center.y });
      const scale = Math.max(0.0001, Math.hypot(sceneUnit.x - sceneCenter.x, sceneUnit.y - sceneCenter.y));
      return {
        ...hit,
        x: sceneCenter.x - (hit.w * scale) / 2,
        y: sceneCenter.y - (hit.h * scale) / 2,
        w: hit.w * scale,
        h: hit.h * scale,
      };
    }
    const corners = [
      { x: hit.x, y: hit.y },
      { x: hit.x + hit.w, y: hit.y },
      { x: hit.x + hit.w, y: hit.y + hit.h },
      { x: hit.x, y: hit.y + hit.h },
    ].map((point) => this.modelToScenePoint(point));
    const left = Math.min(...corners.map((point) => point.x));
    const right = Math.max(...corners.map((point) => point.x));
    const top = Math.min(...corners.map((point) => point.y));
    const bottom = Math.max(...corners.map((point) => point.y));
    return { ...hit, x: left, y: top, w: right - left, h: bottom - top };
  }

  /** بزرگ‌نمایی دوربین محتوا در آخرین فریم (۱ = بدون زوم) */
  contentScale(): number {
    return this.contentMap?.scale ?? 1;
  }

  /** نقطه‌ی اشاره‌گر در مختصات مدل صحنه (برای هاور و انتخاب) */
  pointerToItem(clientX: number, clientY: number): { x: number; y: number } | null {
    const point = this.pointerToScene(clientX, clientY);
    return point ? this.toModel(point) : null;
  }

  /** کادرِ کاملِ جدول در مختصاتِ قابِ Stage؛ برای لنگرِ ویرایشگر درجای React. */
  tableEditorBox(): TableEditorBox | null {
    if (!this.tableEditBox) return null;
    const box = this.sceneHitBox({ id: 'item-0', ...this.tableEditBox });
    return { x: box.x, y: box.y, w: box.w, h: box.h };
  }

  /**
   * خانه یا سرستونِ زیر اشاره‌گر. بر خلاف hitهای عمومی، این ناحیه‌ها انتخابِ
   * لایه را عوض نمی‌کنند؛ فقط هدفِ ویرایشِ مستقیم جدول را مشخص می‌کنند.
   */
  tableCellAt(clientX: number, clientY: number): TableEditorCell | null {
    const scene = this.pointerToScene(clientX, clientY);
    if (!scene) return null;
    const model = this.toModel(scene);
    for (let index = this.tableEditCells.length - 1; index >= 0; index -= 1) {
      const cell = this.tableEditCells[index];
      if (
        model.x < cell.x || model.x > cell.x + cell.w ||
        model.y < cell.y || model.y > cell.y + cell.h
      ) continue;
      const box = this.sceneHitBox({ id: 'item-0', x: cell.x, y: cell.y, w: cell.w, h: cell.h });
      return {
        row: cell.row,
        column: cell.column,
        header: cell.header,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
      };
    }
    return null;
  }

  /** دوربین و بردارهای صفحه‌ی هر آیتم سه‌بعدی در آخرین فریم (۱٫۹۹٫۱) */
  private lastSpatialCamera: SpatialCamera | null = null;
  private lastSpatialFocus = 0;
  private spatialBasis: Array<{ ex: { x: number; y: number }; ey: { x: number; y: number } }> = [];
  private spatialDrag: {
    index: number;
    /** فقط وقتی دوربین قفل می‌شود که کارت کشیده‌شده همان کارت فوکوس نباشد */
    freeze: boolean;
    camera: SpatialCamera;
    basis: { ex: { x: number; y: number }; ey: { x: number; y: number } };
    startPoint: { x: number; y: number };
    startX: number;
    startY: number;
  } | null = null;

  /**
   * شروع کشیدن یک کارت سه‌بعدی روی بوم. دوربین همان لحظه قفل می‌شود تا کارت
   * دقیقاً زیر اشاره‌گر بماند (وگرنه لنگر «آیتم فعال وسط قاب» حرکت را خنثی
   * می‌کند).
   */
  beginSpatialDrag(
    hitId: string,
    point: { x: number; y: number },
    itemX: number,
    itemY: number,
  ): boolean {
    const match = /^item-(\d+)$/.exec(hitId);
    if (!match || !this.lastSpatialCamera) return false;
    const index = Number(match[1]);
    const basis = this.spatialBasis[index];
    if (!basis) return false;
    this.spatialDrag = {
      index,
      // اگر همین کارت فوکوس است، دوربین را قفل نمی‌کنیم؛ وگرنه هنگام رها
      // کردن، صحنه یک‌دفعه می‌پرد.
      freeze: index !== this.lastSpatialFocus,
      camera: this.lastSpatialCamera,
      basis,
      startPoint: { x: point.x, y: point.y },
      startX: itemX,
      startY: itemY,
    };
    this.revision += 1;
    return true;
  }

  /** کشیدن سطر فهرست / کارت آمار برای جابه‌جایی روی صحنه (۱٫۹۹٫۲) */
  private offsetDrag: {
    index: number;
    modelStart: { x: number; y: number };
    startOffset: { x: number; y: number };
    /** جعبه‌ی آیتم در لحظه‌ی شروع کشیدن (مختصات مدل) */
    box: { x: number; y: number; w: number; h: number } | null;
  } | null = null;
  /** خطوط راهنمای چسبیدن در طول جابه‌جایی (۱٫۹۹٫۳) */
  private guides: Array<{ axis: 'x' | 'y'; position: number }> = [];

  beginOffsetDrag(
    hitId: string,
    point: { x: number; y: number },
    offset: { x: number; y: number },
  ): boolean {
    const match = /^item-(\d+)$/.exec(hitId);
    if (!match) return false;
    const box = this.hits.find((hit) => hit.id === hitId) ?? null;
    this.offsetDrag = {
      index: Number(match[1]),
      modelStart: this.toModel(point),
      startOffset: { x: offset.x, y: offset.y },
      box: box ? { x: box.x, y: box.y, w: box.w, h: box.h } : null,
    };
    this.guides = [];
    this.revision += 1;
    return true;
  }

  dragOffsetTo(point: { x: number; y: number }): { index: number; x: number; y: number } | null {
    const drag = this.offsetDrag;
    if (!drag) return null;
    const model = this.toModel(point);
    let x = drag.startOffset.x + (model.x - drag.modelStart.x);
    let y = drag.startOffset.y + (model.y - drag.modelStart.y);
    this.guides = [];
    if (!drag.box) return { index: drag.index, x, y };

    /**
     * چسبیدن به خطوط راهنما (۱٫۹۹٫۳): لبه‌های چپ/راست، مرکز و بالا/پایین
     * کارت‌های دیگر، به‌علاوه‌ی مرکز و حاشیه‌های خود صحنه. اگر تا ۷ پیکسل
     * به یکی نزدیک باشد، دقیقاً رویش می‌نشیند و خط راهنما کشیده می‌شود.
     */
    const box = drag.box;
    const left = box.x + x - drag.startOffset.x;
    const top = box.y + y - drag.startOffset.y;
    const right = left + box.w;
    const bottom = top + box.h;
    const cx = left + box.w / 2;
    const cy = top + box.h / 2;
    const SNAP = 7;
    const others = this.hits.filter(
      (hit) => hit.id !== `item-${drag.index}` && hit.id.startsWith('item-'),
    );
    const xTargets: number[] = [96, STAGE_W / 2, STAGE_W - 96];
    const yTargets: number[] = [236, STAGE_H / 2, 664];
    others.forEach((hit) => {
      xTargets.push(hit.x, hit.x + hit.w / 2, hit.x + hit.w);
      yTargets.push(hit.y, hit.y + hit.h / 2, hit.y + hit.h);
    });
    const snapAxis = (
      anchors: Array<{ value: number; edge: number }>,
      targets: number[],
      axis: 'x' | 'y',
    ): number => {
      const best = { delta: 0, position: 0, found: false };
      anchors.forEach((anchor) => {
        targets.forEach((target) => {
          const delta = target - anchor.value;
          if (Math.abs(delta) > SNAP) return;
          if (!best.found || Math.abs(delta) < Math.abs(best.delta)) {
            best.delta = delta;
            best.position = target;
            best.found = true;
          }
        });
      });
      if (!best.found) return 0;
      this.guides.push({ axis, position: best.position });
      return best.delta;
    };
    const dx = snapAxis(
      [
        { value: left, edge: 0 },
        { value: cx, edge: 1 },
        { value: right, edge: 2 },
      ],
      xTargets,
      'x',
    );
    const dy = snapAxis(
      [
        { value: top, edge: 0 },
        { value: cy, edge: 1 },
        { value: bottom, edge: 2 },
      ],
      yTargets,
      'y',
    );
    x += dx;
    y += dy;
    return { index: drag.index, x, y };
  }

  endOffsetDrag(): void {
    this.offsetDrag = null;
    this.guides = [];
    this.revision += 1;
  }

  /**
   * اختلاف لازم برای هم‌ترازکردن چند آیتم (۱٫۹۹٫۴). ورودی شماره‌ی آیتم‌ها و
   * خروجی جابه‌جایی هر کدام است؛ صفر یعنی همین‌جا درست است.
   */
  alignDeltas(
    indices: number[],
    mode: 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY',
  ): Array<{ index: number; dx: number; dy: number }> {
    const boxes = indices
      .map((index) => {
        const hit = this.hits.find((entry) => entry.id === `item-${index}`);
        return hit ? { index, box: hit } : null;
      })
      .filter((entry) => entry !== null)
      .map((entry) => ({ index: entry.index, box: entry.box }))
      .map(({ index, box }) => ({
        index,
        left: box.x,
        right: box.x + box.w,
        top: box.y,
        bottom: box.y + box.h,
        cx: box.x + box.w / 2,
        cy: box.y + box.h / 2,
      }));
    if (boxes.length < 2) return [];
    if (mode === 'right') {
      const target = Math.max(...boxes.map((box) => box.right));
      return boxes.map((box) => ({ index: box.index, dx: target - box.right, dy: 0 }));
    }
    if (mode === 'left') {
      const target = Math.min(...boxes.map((box) => box.left));
      return boxes.map((box) => ({ index: box.index, dx: target - box.left, dy: 0 }));
    }
    if (mode === 'centerX') {
      const target = boxes.reduce((sum, box) => sum + box.cx, 0) / boxes.length;
      return boxes.map((box) => ({ index: box.index, dx: target - box.cx, dy: 0 }));
    }
    if (mode === 'top') {
      const target = Math.min(...boxes.map((box) => box.top));
      return boxes.map((box) => ({ index: box.index, dx: 0, dy: target - box.top }));
    }
    if (mode === 'bottom') {
      const target = Math.max(...boxes.map((box) => box.bottom));
      return boxes.map((box) => ({ index: box.index, dx: 0, dy: target - box.bottom }));
    }
    const target = boxes.reduce((sum, box) => sum + box.cy, 0) / boxes.length;
    return boxes.map((box) => ({ index: box.index, dx: 0, dy: target - box.cy }));
  }

  /**
   * فاصله‌ی برابر بین آیتم‌های انتخاب‌شده (۱٫۹۹٫۵). دو سر ثابت می‌مانند و
   * فاصله‌ی بین کارت‌ها یکسان می‌شود؛ خروجی جابه‌جایی هر آیتم است.
   */
  distributeDeltas(
    indices: number[],
    axis: 'x' | 'y',
  ): Array<{ index: number; dx: number; dy: number }> {
    const boxes = indices
      .map((index) => {
        const hit = this.hits.find((entry) => entry.id === `item-${index}`);
        return hit ? { index, box: hit } : null;
      })
      .filter((entry) => entry !== null)
      .map((entry) => ({ index: entry.index, box: entry.box }))
      .sort((a, b) => (axis === 'x' ? a.box.x - b.box.x : a.box.y - b.box.y));
    if (boxes.length < 3) return [];
    const size = (box: { w: number; h: number }) => (axis === 'x' ? box.w : box.h);
    const start = (box: { x: number; y: number }) => (axis === 'x' ? box.x : box.y);
    const first = boxes[0];
    const last = boxes[boxes.length - 1];
    const span = start(last.box) + size(last.box) - start(first.box);
    const totalSize = boxes.reduce((sum, entry) => sum + size(entry.box), 0);
    const gap = (span - totalSize) / (boxes.length - 1);
    // اگر کارت‌ها روی هم افتاده‌اند (فاصله‌ی منفی)، مرکزها را یکنواخت می‌کنیم
    if (gap < -0.5) {
      const centerOf = (box: { x: number; y: number; w: number; h: number }) =>
        axis === 'x' ? box.x + box.w / 2 : box.y + box.h / 2;
      const from = centerOf(first.box);
      const to = centerOf(last.box);
      const step = (to - from) / (boxes.length - 1);
      return boxes.map((entry, position) => {
        if (position === 0 || position === boxes.length - 1) {
          return { index: entry.index, dx: 0, dy: 0 };
        }
        const delta = from + step * position - centerOf(entry.box);
        return axis === 'x'
          ? { index: entry.index, dx: delta, dy: 0 }
          : { index: entry.index, dx: 0, dy: delta };
      });
    }
    let cursor = start(first.box) + size(first.box) + gap;
    return boxes.map((entry, position) => {
      if (position === 0 || position === boxes.length - 1) {
        return { index: entry.index, dx: 0, dy: 0 };
      }
      const delta = cursor - start(entry.box);
      cursor += size(entry.box) + gap;
      return axis === 'x'
        ? { index: entry.index, dx: delta, dy: 0 }
        : { index: entry.index, dx: 0, dy: delta };
    });
  }

  /** خطوط راهنمای فعال (برای تست) */
  activeGuides(): Array<{ axis: 'x' | 'y'; position: number }> {
    return this.guides.map((guide) => ({ ...guide }));
  }

  /** آیا کارتی که کشیده می‌شود همان کارت فوکوس (وسط‌قاب) است؟ */
  dragTargetsFocus(): boolean {
    return Boolean(this.spatialDrag && this.spatialDrag.index === this.lastSpatialFocus);
  }

  /** جابه‌جایی کارت در حال کشیدن؛ خروجی مختصات تازه‌ی x/y آیتم است */
  dragSpatialTo(point: { x: number; y: number }): { index: number; x: number; y: number } | null {
    const drag = this.spatialDrag;
    if (!drag) return null;
    const dx = point.x - drag.startPoint.x;
    const dy = point.y - drag.startPoint.y;
    const { ex, ey } = drag.basis;
    const det = ex.x * ey.y - ex.y * ey.x;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-6) return null;
    // بردار صفحه هر ۱ واحدِ فضای سه‌بعدی است؛ پس جابه‌جایی جهانی درمی‌آید
    const worldX = (dx * ey.y - dy * ey.x) / det;
    const worldY = (ex.x * dy - ex.y * dx) / det;
    const clampAxis = (value: number) => Math.min(1, Math.max(-1, value));
    return {
      index: drag.index,
      x: clampAxis(drag.startX + worldX / SPATIAL_ITEM_MOVE.x),
      y: clampAxis(drag.startY + worldY / SPATIAL_ITEM_MOVE.y),
    };
  }

  endSpatialDrag(): void {
    if (!this.spatialDrag) return;
    this.spatialDrag = null;
    this.revision += 1;
  }

  /** ثبت ناحیه‌ی یک آیتم برای انتخاب با کلیک روی صحنه */
  private markHit(id: string, x: number, y: number, w: number, h: number, rotation = 0): void {
    if (!(w > 0) || !(h > 0)) return;
    this.hits.push({ id, x, y, w, h, ...(rotation ? { rotation } : {}) });
  }

  /**
   * ثبتِ ناحیه با احتسابِ بزرگیِ المان (۲٫۱٫۴).
   *
   * ایرادِ کاربر: «با بزرگ کردن المان، دستگیره‌های تنظیم بزرگ نمی‌شود».
   * کارت با ضریبِ اندازه حولِ مرکزش بزرگ می‌شد ولی ناحیهٔ کلیک/کادرِ انتخاب
   * همان اندازهٔ قبل می‌ماند. این‌جا همان ضریب روی کادر هم اعمال می‌شود تا
   * دستگیره‌ها دقیقاً دورِ خودِ المان بنشینند.
   */
  private markScaledHit(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    scale: number,
    rotation = 0,
  ): void {
    if (!(scale > 0) || Math.abs(scale - 1) < 0.001) {
      this.markHit(id, x, y, w, h, rotation);
      return;
    }
    const cx = x + w / 2;
    const cy = y + h / 2;
    const sw = w * scale;
    const sh = h * scale;
    this.markHit(id, cx - sw / 2, cy - sh / 2, sw, sh, rotation);
  }

  /**
   * ناحیهٔ کلیک با بزرگ‌نمایی **حولِ یک نقطهٔ دلخواه** (۲٫۳۴٫۰).
   *
   * صحنه‌ها با `scaleAbout` حولِ مرکزِ پنل بزرگ می‌شوند، نه حولِ مرکزِ خودِ
   * ناحیه؛ اگر همان ضریب حولِ مرکزِ ناحیه اعمال شود، ردیف‌های دور از مرکز با
   * جای واقعی‌شان فرق می‌کنند. این تابع همان تبدیلِ بوم را روی کادر تکرار
   * می‌کند: p' = pivot + (p - pivot) * scale.
   */
  private scaledAboutHit(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    scale: number,
    pivotX: number,
    pivotY: number,
  ): HitBox {
    const box = scaleBoxAbout({ x, y, w, h }, scale, { x: pivotX, y: pivotY });
    return { id, ...box };
  }

  /**
   * ثبتِ ناحیه با ضریبِ زوم حولِ مرکزِ پنل (برای کارت‌های نمودار که با
   * `scaleAbout` بزرگ می‌شوند). کوتاه‌نویسیِ `scaledAboutHit` + `markHit`.
   */
  private markPanelHit(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    scale: number,
    pivotX: number,
    pivotY: number,
  ): void {
    if (!(w > 0) || !(h > 0)) return;
    if (!(scale > 0) || Math.abs(scale - 1) < 0.001) {
      this.markHit(id, x, y, w, h);
      return;
    }
    this.hits.push(this.scaledAboutHit(id, x, y, w, h, scale, pivotX, pivotY));
  }

  /**
   * همان تصمیمِ hit-testing برای انتخاب، drag و ویرایش. آخرین ناحیهٔ ثبت‌شده
   * روی بقیه رسم شده است؛ هر ناحیه هم با فضای رسمِ خودش سنجیده می‌شود.
   */
  private pickHitAt(
    clientX: number,
    clientY: number,
    exclude?: string | null,
  ): { hit: HitBox; point: { x: number; y: number } } | null {
    const scene = this.pointerToScene(clientX, clientY);
    if (!scene) return null;
    const model = this.toModel(scene);
    const hit = pickHit(
      this.hits,
      (entry) => this.hitPointFor(entry, scene, model),
      exclude ?? undefined,
    );
    if (!hit) return null;
    return { hit, point: this.hitPointFor(hit, scene, model) };
  }

  /**
   * شناسهٔ المانی که نقطهٔ صفحه داخلش است، به‌جز یک شناسه (۲٫۱٫۴):
   * برای «انداختنِ کارت روی کارت» و عوض‌کردنِ ترتیب نمایش استفاده می‌شود.
   */
  hitBoxAt(clientX: number, clientY: number, exclude?: string | null): string | null {
    return this.pickHitAt(clientX, clientY, exclude)?.hit.id ?? null;
  }

  /** آیتم زیر اشاره‌گر؛ همان لایه‌ای که روی بقیه رسم شده است. */
  hitTest(clientX: number, clientY: number): string | null {
    return this.pickHitAt(clientX, clientY)?.hit.id ?? null;
  }

  /**
   * ناحیهٔ زیرِ اشاره‌گر به‌همراهِ جای عمودیِ کلیک داخلِ آن.
   *
   * `ratio` = ۰ بالای کادر، ۱ پایینِ آن و از همان نقطه‌ای حساب می‌شود که
   * `hitTest` با آن مقایسه کرده است. بنابراین انتخاب و دوبارکلیک همیشه روی
   * یک شیء واحد تصمیم می‌گیرند و با زوم/چیدمان بدنه هم‌خوان می‌مانند.
   *
   * `skip` برای مسیر «ویرایشِ متن» است: ناحیهٔ `media` کنار می‌رود تا کارت یا
   * متنِ زیرِ تصویر پیدا شود.
   */
  pickAt(
    clientX: number,
    clientY: number,
    skip?: string,
  ): { id: string; x: number; y: number; w: number; h: number; ratio: number } | null {
    const found = this.pickHitAt(clientX, clientY, skip);
    if (!found) return null;
    const { hit, point } = found;
    const localPoint = hitLocalPoint(hit, point);
    const ratio = clamp((localPoint.y - hit.y) / Math.max(1, hit.h), 0, 1);
    return { ...this.sceneHitBox(hit), ratio };
  }

  /** همه‌ی ناحیه‌های کلیک آخرین فریم در مختصات صحنه (برای کادر انتخاب و marquee) */
  hitBoxes(): Array<{ id: string; x: number; y: number; w: number; h: number; rotation?: number }> {
    return this.hits.map((hit) => this.sceneHitBox(hit));
  }

  /** مرکز ناحیه‌ی کلیک یک آیتم در آخرین فریم (برای تست و راهنما) */
  hitCenter(id: string): { x: number; y: number } | null {
    for (let i = this.hits.length - 1; i >= 0; i -= 1) {
      const hit = this.hits[i];
      if (hit.id === id) {
        const box = this.sceneHitBox(hit);
        return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      }
    }
    return null;
  }

  /** معکوسِ pointerToScene؛ برای بازکردن editor روی مرکز همین آیتم. */
  sceneToClient(point: { x: number; y: number }): { x: number; y: number } | null {
    const element = this.canvas as unknown as HTMLElement;
    if (!element || typeof element.getBoundingClientRect !== 'function') return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const frame = frameLayout(this.canvas.width, this.canvas.height, this.aspect);
    const px = frame.x + point.x * (frame.k || 1);
    const py = frame.y + point.y * (frame.k || 1);
    return {
      x: rect.left + (px / this.canvas.width) * rect.width,
      y: rect.top + (py / this.canvas.height) * rect.height,
    };
  }

  pointerToScene(clientX: number, clientY: number): { x: number; y: number } | null {
    const element = this.canvas as unknown as HTMLElement;
    if (!element || typeof element.getBoundingClientRect !== 'function') return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const px = ((clientX - rect.left) / rect.width) * this.canvas.width;
    const py = ((clientY - rect.top) / rect.height) * this.canvas.height;
    const frame = frameLayout(this.canvas.width, this.canvas.height, this.aspect);
    const k = frame.k || 1;
    return { x: (px - frame.x) / k, y: (py - frame.y) / k };
  }

  /** نقطه‌ی هاور را می‌گذارد؛ فقط وقتی واقعاً جابه‌جا شود فریم دوباره کشیده می‌شود */
  setHover(point: { x: number; y: number } | null): void {
    const current = this.hoverPoint;
    const same =
      (!current && !point) ||
      Boolean(
        current &&
          point &&
          Math.abs(current.x - point.x) < 0.75 &&
          Math.abs(current.y - point.y) < 0.75,
      );
    if (same) return;
    this.hoverPoint = point;
    this.revision += 1;
  }

  /** آیا اشاره‌گر داخل این ناحیه است؟ */
  private hovering(x: number, y: number, w: number, h: number): boolean {
    const p = this.hoverPoint;
    if (!p) return false;
    return p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  }

  /**
   * هاورِ یک المانِ بزرگ‌شده (۲٫۱٫۴): همان کادرِ کلیک، نه اندازهٔ پیش از
   * بزرگ‌نمایی — وگرنه لبه‌های کارتِ بزرگ‌شده هاور نمی‌شد.
   */
  private hoveringScaled(x: number, y: number, w: number, h: number, scale: number): boolean {
    if (!(scale > 0) || Math.abs(scale - 1) < 0.001) return this.hovering(x, y, w, h);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const sw = w * scale;
    const sh = h * scale;
    return this.hovering(cx - sw / 2, cy - sh / 2, sw, sh);
  }

  /**
   * بیشترین زومی که یک بلوک محتوا را (با حاشیه‌ی امن) داخل کادر نگه می‌دارد
   * (۱٫۹۷٫۱). برای دوربین‌هایی که روی کل یک ستون/بلوک می‌نشینند، نه روی یک
   * کارت کوچک، تا متن از لبه‌ی صحنه بیرون نزند.
   */
  private fitCameraZoom(
    zoom: number,
    box: { left: number; right: number; top: number; bottom: number },
    pivotX: number,
    pivotY: number,
    margin = 26,
  ): number {
    // فاصله‌ی هر لبه‌ی جعبه از محورِ زوم، سقف بزرگ‌نمایی را تعیین می‌کند تا لبه
    // دقیقاً روی حاشیه‌ی امن بنشیند (نه بیرون‌تر).
    const left = pivotX > box.left ? (pivotX - margin) / (pivotX - box.left) : Infinity;
    const right = box.right > pivotX ? (STAGE_W - margin - pivotX) / (box.right - pivotX) : Infinity;
    const top = box.bottom > pivotY ? (pivotY - margin) / Math.max(1, pivotY - box.top) : Infinity;
    const bottom = box.bottom > pivotY ? (STAGE_H - margin - pivotY) / Math.max(1, box.bottom - pivotY) : Infinity;
    const fit = Math.min(left, right, top, bottom);
    return Math.max(1, Math.min(zoom, fit));
  }

  /**
   * حس حرکت پروژه. همه‌ی انیمیشن‌های صحنه از همین تابع رد می‌شوند تا با یک
   * انتخاب («نرم»، «تند»، «سینمایی»…) کل ارائه یک‌دست حرکت کند.
   */
  private easeInOut(t: number): number {
    const value = clamp(t);
    return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
  }

  /**
   * پروفایلِ «سرعت یکنواخت» برای زوم (۲٫۰٫۸).
   *
   * ایراد کاربر: در نمایش، زوم اول آرام بود و بعد یک‌باره تند می‌شد و جزئیات
   * گم می‌شد. علت اصلی، درون‌یابیِ خطیِ *اندازه‌ی کادر* بود (پایین توضیح داده
   * شده)؛ ولی حتی با درون‌یابیِ لگاریتمی، منحنیِ ease-in-out سرعت را در میانه
   * تا ۱٫۶ برابر میانگین بالا می‌برد. این‌جا سرعت عمداً به شکل ذوزنقه است:
   * ۳۰٪ اول شتابِ نرم، ۴۰٪ میانی با سرعت *ثابت*، ۳۰٪ آخر ترمزِ نرم.
   */
  /**
   * محوِ پایانِ مدتِ نمایشِ یک آیتم (۲٫۰٫۴۷).
   *
   * هر المانِ صحنه حالا «بستهٔ زمانی» دارد: از `itemTiming` شروع می‌شود و با
   * `itemDuration` بعد از همان مدت محو می‌شود (پیش‌فرض: تا پایانِ صحنه).
   */
  private itemDurationFade(scene: Scene, index: number, start: number, local: number): number {
    const custom = layerDurationAt(scene, index);
    if (custom === null) return 1;
    return clamp((start + custom - local) / 0.35);
  }

  private uniformRamp(t: number, ramp = 0.3): number {
    const f = clamp(t);
    const r = clamp(ramp, 0.01, 0.49);
    const flat = 1 - r;
    if (f <= 0) return 0;
    if (f >= 1) return 1;
    if (f <= r) return (f * f) / (2 * r * flat);
    if (f >= 1 - r) return 1 - ((1 - f) * (1 - f)) / (2 * r * flat);
    return (r / 2 + (f - r)) / flat;
  }

  private ease(t: number): number {
    return ease(this.motion.easing, t);
  }

  /**
   * پیشرفت ریتمیک (از ۱٫۹۳٫۰): بین حرکت پیوسته‌ی قدیمی و حرکت پله‌ای با
   * ease، به اندازه‌ی اسلایدر «ریتم دوربین» ترکیب می‌شود. با ۰٪ خروجی نسخه‌ی
   * قبل عیناً برمی‌گردد.
   */
  private rhythmProgress(value: number, steps = 4): number {
    const amount = this.motion.rhythm;
    if (amount <= 0.001) return value;
    const stepped = steppedProgress(value, steps, this.motion.easing);
    return value + (stepped - value) * amount;
  }

  /** اجرای یک بلوک رسم با بزرگ‌نمایی لایه‌ی خواندنی، حول نقطه‌ی لنگر */
  private withUiScale(pivotX: number, pivotY: number, draw: () => void): void {
    const scale = this.uiScale;
    if (scale === 1 || this.uiScaleDepth > 0) {
      draw();
      return;
    }
    const ctx = this.ctx;
    this.uiScaleDepth += 1;
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.scale(scale, scale);
    ctx.translate(-pivotX, -pivotY);
    draw();
    ctx.restore();
    this.uiScaleDepth -= 1;
  }

  /** باطل‌کردن کش تصویر (مثلاً وقتی هندسه‌ی مسیر تازه رسیده است) */
  invalidate(): void {
    this.revision += 1;
  }

  /** پاک‌کردن زوم/جابه‌جایی موقت نقشه (از ۱٫۹۹٫۱۵) */
  resetMapView(): void {
    this.mapView = { sceneId: this.mapView.sceneId, dx: 0, dy: 0, dz: 0 };
    this.revision += 1;
  }

  /** آیا نمای نقشه با ژست کاربر جابه‌جا شده است؟ */
  hasMapView(): boolean {
    return Boolean(this.mapView.dx || this.mapView.dy || this.mapView.dz);
  }

  /**
   * زوم روی نقطه‌ی داده‌شده (مختصات استیج). نقطه‌ی زیر انگشت/نشانگر ثابت
   * می‌ماند؛ پیش‌تر هر زوم به مرکز کادر می‌خورد و کاربر حس می‌کرد «جای دیگری
   * زوم شد».
   */
  mapZoomAt(sx: number, sy: number, deltaZoom: number): boolean {
    const base = this.mapBaseCamera;
    if (!this.mapActive || !base || !Number.isFinite(deltaZoom) || !deltaZoom) return false;
    const current = {
      x: base.x + this.mapView.dx,
      y: base.y + this.mapView.dy,
      z: base.z + this.mapView.dz,
    };
    const scaleOf = (zoom: number) =>
      cameraScale({ x: current.x, y: current.y, z: zoom }, STAGE_W, STAGE_H);
    const next = zoomCameraAt(
      current,
      { sx, sy, width: STAGE_W, height: STAGE_H },
      deltaZoom,
      scaleOf,
      MIN_MAP_ZOOM,
      MAX_MAP_ZOOM,
    );
    if (next === current) return false;
    this.mapView = {
      sceneId: this.mapView.sceneId,
      dx: next.x - base.x,
      dy: next.y - base.y,
      dz: clamp(next.z - base.z, -8, 4),
    };
    this.revision += 1;
    return true;
  }

  /** جابه‌جایی نقشه با پیکسلِ استیج (کشیدن دو انگشتی) */
  mapPanBy(dxPx: number, dyPx: number): boolean {
    const base = this.mapBaseCamera;
    if (!this.mapActive || !base || (!dxPx && !dyPx)) return false;
    const current = {
      x: base.x + this.mapView.dx,
      y: base.y + this.mapView.dy,
      z: base.z + this.mapView.dz,
    };
    const next = panCamera(current, dxPx, dyPx, (zoom) =>
      cameraScale({ x: current.x, y: current.y, z: zoom }, STAGE_W, STAGE_H),
    );
    this.mapView = {
      sceneId: this.mapView.sceneId,
      dx: next.x - base.x,
      dy: next.y - base.y,
      dz: this.mapView.dz,
    };
    this.revision += 1;
    return true;
  }

  /** هندسه‌ی مسیر: جاده‌ی واقعی اگر آماده باشد، وگرنه قوس شماتیک */
  private resolveRoute(scene: MapScene): { route: Route; snapshot: RoutingSnapshot } {
    const fromPt = scene.map.fromPoint ?? null;
    const toPt = scene.map.toPoint ?? null;
    const custom = Boolean(fromPt && toPt);
    const snapshot = custom
      ? routing.getPoints(fromPt!, toPt!, scene.map.mode)
      : routing.get(scene.map.from, scene.map.to, scene.map.mode);
    const geometry = scene.map.routeMode === 'arc' ? null : snapshot.geometry;
    const token = geometry
      ? `${geometry.provider}:${geometry.points.length}:${geometry.km.toFixed(1)}`
      : custom
        ? `pt:${fromPt!.lat.toFixed(5)},${fromPt!.lon.toFixed(5)}:${toPt!.lat.toFixed(5)},${toPt!.lon.toFixed(5)}`
        : `arc:${scene.map.arc.toFixed(3)}`;
    const key = `${routeCacheKey(scene)}|${scene.map.mode}|${token}`;
    const cached = this.routes.get(key);
    if (cached) return { route: cached, snapshot };

    let route: Route;
    if (geometry) {
      route = buildRouteFromLngLat(geometry.points, geometry.km);
    } else if (custom) {
      route = buildRouteFromLngLat(
        [
          [fromPt!.lon, fromPt!.lat],
          [toPt!.lon, toPt!.lat],
        ],
        0,
      );
    } else {
      const from = CITY_MAP[scene.map.from] ?? CITIES[0];
      const to = CITY_MAP[scene.map.to] ?? CITIES[1];
      route = fallbackRouteFor(from, to, scene.map.routeMode, scene.map.mode, scene.map.arc);
    }
    if (this.routes.size > 48) this.routes.clear();
    this.routes.set(key, route);
    return { route, snapshot };
  }

  /** استان‌های مبدأ و مقصد؛ یک بار برای هر مسیر حساب می‌شود */
  private highlightedProvinces(scene: MapScene, route: Route): Set<string> {
    const key = routeCacheKey(scene);
    const cached = this.highlights.get(key);
    if (cached) return cached;
    const result = new Set<string>();
    if (this.provinces) {
      for (const province of this.provinces.provinces) {
        for (const ring of province.rings) {
          if (pointInPolygon(route.start, ring) || pointInPolygon(route.end, ring)) {
            result.add(province.name);
            break;
          }
        }
      }
    }
    this.highlights.set(key, result);
    return result;
  }

  /** رندر کامل صحنه در زمان مشخص (خروجی: بوم 1600×900 منطقی) */
  /**
   * عکسِ یک لحظهٔ دلخواه (۲٫۲۳٫۰).
   *
   * همان مسیرِ رندرِ واقعی روی همین بوم اجرا می‌شود و بعد یک تصویرِ کوچکِ JPEG
   * برمی‌گردد؛ پس «فریمِ کلیدی» چیزی جز همان فریمی نیست که در ویدیو دیده
   * می‌شود. بعد از عکس‌برداری، فراخوان باید همان لحظهٔ فعلی را دوباره بکشد.
   */
  capture(project: Project, spans: SceneSpan[], time: number): string | null {
    try {
      this.draw(project, spans, time);
      const canvas = this.ctx.canvas as HTMLCanvasElement;
      return canvas.toDataURL('image/jpeg', 0.6);
    } catch {
      return null;
    }
  }

  draw(project: Project, spans: SceneSpan[], time: number): void {
    this.frameId += 1;
    this.routeCacheKey = '';
    this.routeCacheValue = null;
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    // قاب: برای ۱۶:۹ همان باند وسط بوم است (رفتار همه‌ی نسخه‌های قبل)؛ برای
    // ۹:۱۶ و ۱:۱ محتوا با عرض کامل می‌آید و پس‌زمینه/نوارها تا لبه می‌روند.
    const frame = frameLayout(cw, ch, this.aspect);
    const k = frame.k;
    const offsetX = frame.x;
    const offsetY = frame.y;
    // پیش از هر چیز، stateهای جامانده‌ی فریم قبل بسته می‌شوند تا کلیپ یا
    // مقیاسِ نیمه‌کاره به این فریم نشت نکند (۱٫۹۷٫۱)
    this.drainState();
    // ناحیه‌های کلیک‌پذیر آیتم‌ها برای انتخاب روی صحنه (۱٫۹۹٫۰)
    this.hits.length = 0;
    this.tableEditBox = null;
    this.tableEditCells = [];
    this.spatialBasis = [];
    this.contentMap = null;
    this.layoutBody = { x: 0, y: 0 };
    this.zoomState = null;
    this.zoomFlow = null;
    this.zoomHighlight = null;
    this.directorFrame = null;
    this.focusSpot = null;
    this.mapActive = false;
    /**
     * پرچم «نقشه‌ی روشن» فقط مالِ صحنه‌های نقشه است (۲٫۰٫۳)؛ اگر پاک نشود،
     * مرکبِ تیره‌ی لازم برای کاشیِ روشن به صحنهٔ بعدی (اسلاید تیره) هم می‌رسد
     * و نوشته‌ها ناخوانا می‌شوند.
     */
    this.mapIsLight = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04070c';
    ctx.fillRect(0, 0, cw, ch);

    // صحنه و زمان محلی پیش از هر رنگی حساب می‌شود؛ هم پس‌زمینه (دالی/پارالاکس)
    // و هم محتوا به همین زمان نیاز دارند.
    if (!spans.length) return;

    const total = spans[spans.length - 1].end;
    const t = clamp(time, 0, total);
    let index = 0;
    for (let i = 0; i < spans.length; i += 1) {
      if (t < spans[i].end || i === spans.length - 1) {
        index = i;
        break;
      }
    }
    const span = spans[index];
    const local = clamp(t - span.start, 0, span.duration);
    this.localTime = local;
    this.depthClock = local;
    this.depthSpan = Math.max(0.8, span.duration);
    this.speechSeconds =
      !span.scene.narrationOff && span.scene.narration.trim()
        ? estimateSpeechSeconds(span.scene.narration, project.narration.rate)
        : 0;

    this.captionBox =
      this.aspect === 'vertical'
        ? { width: 1400, size: 40, lineHeight: 56, maxLines: 4 }
        : this.aspect === 'square'
          ? { width: 1300, size: 30, lineHeight: 42, maxLines: 3 }
          : { width: 1160, size: 21, lineHeight: 32, maxLines: 2 };

    const accent = project.accent || themeSpec(project.theme).accent;
    const pal = buildPalette(project.theme, accent);
    // حس حرکت و گردی گوشه‌ها یک‌بار برای کل این فریم ست می‌شود
    this.motion = normalizeMotion(project.motion ?? null);
    this.glass = glassStyleFor(project.theme);
    setCornerScale(this.motion.radius);

    /*
     * دالی زوم و پارالاکس زوم (از ۱٫۷۴٫۰): اول وضعیت عمق را حساب می‌کنیم،
     * چون پس‌زمینه و محتوا دو ترانسفورم متفاوت می‌گیرند. با شدت ۰ هر دو
     * ضریب ۱ می‌شوند و دقیقاً همان تصویر نسخه‌های قبل می‌ماند.
     */
    const depthCue = this.ease(
      Math.min(
        1,
        Math.max(0, this.depthClock / Math.max(0.8, this.depthSpan)),
      ),
    );
    const depth = depthMotion(this.motion, Math.max(0, Math.min(1, depthCue)));
    const bgDepth = (transform: () => void) => {
      ctx.save();
      transform();
      if (depth.background !== 1 || depth.backgroundY !== 0) {
        ctx.translate(STAGE_W / 2, STAGE_H / 2);
        ctx.scale(depth.background, depth.background);
        ctx.translate(-STAGE_W / 2, -STAGE_H / 2 + depth.backgroundY);
      }
      this.drawBackground(pal, project);
      ctx.restore();
    };

    if (frame.fullBleed) {
      // پس‌زمینه‌ی تمام‌قد: با نگه‌داشتن نسبت بوم را می‌پوشاند (cover). باند
      // محتوا پس‌زمینه‌ی جدا نمی‌کشد تا لبه‌ی باند به‌شکل درز دیده نشود.
      bgDepth(() => ctx.setTransform(frame.coverK, 0, 0, frame.coverK, frame.coverX, frame.coverY));
    } else {
      bgDepth(() => ctx.setTransform(k, 0, 0, k, offsetX, offsetY));
    }
    ctx.setTransform(k, 0, 0, k, offsetX, offsetY);
    ctx.textBaseline = 'alphabetic';

    const fadeIn = this.ease(local / 0.32);
    const fadeOut = this.ease((span.duration - local) / 0.3);
    const alpha = Math.min(fadeIn, fadeOut);
    const sceneAccent = span.scene.accent || accent;

    // اسکرول سینمایی: محتوا آرام به بالا می‌رود و کمی بزرگ می‌شود
    const directorActive = hasCardDirector(span.scene);
    const scroll = directorActive || span.scene.kind === 'map' ? 0 : normalizeScroll(span.scene.scroll);
    // زوم کارت‌ها: شدت از صحنه یا پروژه؛ خروج در انتهای صحنه نرم جمع می‌شود
    this.cardZoomAmount = effectiveCardZoom(span.scene.cardZoom, this.motion.cardZoom);
    this.cardExit = this.ease(clamp((local - (span.duration - 0.55)) / 0.55));
    const drift =
      scroll > 0
        ? cinematicDrift(scroll, this.ease(span.duration > 0 ? local / span.duration : 0))
        : { dy: 0, scale: 1 };

    ctx.save();
    const contentScale = drift.scale * depth.content;
    if (drift.dy !== 0 || contentScale !== 1) {
      ctx.translate(STAGE_W / 2, STAGE_H / 2);
      ctx.scale(contentScale, contentScale);
      ctx.translate(-STAGE_W / 2, -STAGE_H / 2 + drift.dy);
    }
    /**
     * «زومِ روزنامه» (۲٫۰٫۵۴): کلِ محتوای صحنه حولِ یک ناحیه بزرگ می‌شود —
     * ورود، نگه‌داشتن و خروجش از `punchAt` می‌آید (همان عددی که پنل نشان
     * می‌دهد). بی‌زوم ⇒ هیچ تبدیلی اعمال نمی‌شود و تصویر عیناً قبلی می‌ماند.
     */
    const legacyPunch = normalizePunch(span.scene.punch);
    const flow = directorActive
      ? null
      : normalizeZoomFlow(span.scene.zoomFlow) ?? (legacyPunch ? zoomFlowFromPunch(legacyPunch) : null);
    this.zoomFlow = flow;
    this.zoomState = flow ? zoomFlowAt(flow, local) : null;
    // هایلایتِ هم‌زمان با حرکتِ دوربین (بندِ ۵ کاربر)
    this.zoomHighlight = flow ? zoomHighlightAt(flow, local) : null;
    if (this.zoomState && this.zoomState.amount > 0.001) {
      const px = this.zoomState.x * STAGE_W;
      const py = this.zoomState.y * STAGE_H;
      ctx.translate(px, py);
      // زاویهٔ دوربین/صحنه (۲٫۰٫۵۶): چرخشِ ملایمِ محتوا حولِ همان ناحیه
      if (Math.abs(this.zoomState.rotate) > 0.01) {
        ctx.rotate((this.zoomState.rotate * Math.PI) / 180);
      }
      ctx.scale(this.zoomState.scale, this.zoomState.scale);
      ctx.translate(-px, -py);
    }
    /**
     * صحنه‌های متنی (عنوان و فهرست) بدنه‌ی خودشان هم بزرگ‌تر می‌شوند؛ چون متن
     * این صحنه‌ها به لبه‌ی راست چسبیده و پایینشان از نوار زیرنویس فاصله دارد.
     * صحنه‌ی نقشه (نقشه نباید بزرگ شود) و نقل‌قول (متن بلند و نزدیک زیرنویس)
     * از این قاعده بیرون‌اند.
     */
    const scaleBody =
      this.uiScale > 1 &&
      (span.scene.kind === 'title' || span.scene.kind === 'bullets');
    if (scaleBody) {
      const px = STAGE_W - 104;
      const py = 200;
      this.uiScaleDepth += 1;
      ctx.translate(px, py);
      ctx.scale(this.uiScale, this.uiScale);
      ctx.translate(-px, -py);
    }
    // چیدمان دستی: بدنه‌ی محتوا (همه‌ی رسم صحنه) جابه‌جا می‌شود؛ سرصفحه
    // بعدتر با اختلاف خودش برمی‌گردد تا هر بلوک مستقل بماند.
    const layout = normalizeSceneLayout(span.scene.layout, span.scene.kind);
    this.layoutBody = { x: layout.body.x, y: layout.body.y };
    const bodyShift = Boolean(layout.body.x || layout.body.y);
    if (bodyShift) {
      ctx.save();
      ctx.translate(layout.body.x, layout.body.y);
    }
    /**
     * انیمیشن آماده‌ی ورود/خروج (از ۱٫۸۶٫۰): یک حرکت واحد روی همه‌ی اجزای
     * صحنه. اگر خاموش باشد هیچ تبدیلی اعمال نمی‌شود تا خروجی پروژه‌های قدیمی
     * بیت‌به‌بیت همان قبل بماند.
     */
    const animSettings = normalizeAnim({
      enter: span.scene.enter ?? 'none',
      exit: span.scene.exit ?? 'none',
      strength: span.scene.animStrength ?? DEFAULT_ANIM.strength,
    });
    const animOn = animActive(animSettings);
    if (animOn) {
      const state = sceneAnimState(animSettings, local, span.duration);
      ctx.save();
      ctx.globalAlpha *= state.alpha;
      if (state.dx !== 0 || state.dy !== 0 || state.scale !== 1 || state.rotate !== 0) {
        ctx.translate(STAGE_W / 2 + state.dx, STAGE_H / 2 + state.dy);
        ctx.rotate(state.rotate);
        ctx.scale(state.scale, state.scale);
        ctx.translate(-STAGE_W / 2, -STAGE_H / 2);
      }
    }
    /**
     * پشتهٔ افکتِ «کلِ صحنه» (۲٫۸٫۰): هر تعداد افکت با ترتیبِ دلخواه روی همان
     * صحنه — محو، بلور، زوم، چرخش، کن‌برنز… . اگر هیچ افکتی تعریف نشده باشد
     * هیچ تبدیلی اعمال نمی‌شود، پس خروجیِ پروژه‌های قدیمی همان می‌ماند.
     */
    const sceneFx = this.fxPose(span.scene, 'scene', local, span.duration);
    /** ظاهرِ تصویر/رسانهٔ همین صحنه/پنجره (۲٫۱۶٫۰) */
    this.mediaFrame = mediaFrameStyle(span.scene.mediaStyle);
    const sceneFxTransform =
      sceneFx.dx !== 0 || sceneFx.dy !== 0 || Math.abs(sceneFx.scale - 1) > 0.001 || sceneFx.rotate !== 0;
    const sceneFxOn = sceneFx.alpha < 0.999 || sceneFx.blur > 0.05 || sceneFxTransform;
    if (sceneFxOn) {
      ctx.save();
      ctx.globalAlpha *= sceneFx.alpha;
      if (sceneFx.blur > 0.05) ctx.filter = `blur(${sceneFx.blur.toFixed(2)}px)`;
      if (sceneFxTransform) {
        ctx.translate(STAGE_W / 2 + sceneFx.dx, STAGE_H / 2 + sceneFx.dy);
        ctx.rotate(sceneFx.rotate);
        ctx.scale(sceneFx.scale, sceneFx.scale);
        ctx.translate(-STAGE_W / 2, -STAGE_H / 2);
      }
    }

    /* نوارِ هایلایتِ صحنه (۲٫۹٫۰) — پشتِ سرصفحه، پیش از رسمِ محتوا */
    if (sceneFx.band) {
      this.drawFxBand(
        sceneFx.band,
        { x: STAGE_W - 104 - 760, y: 96, w: 760, h: 64 },
        sceneAccent,
      );
    }

    const director = directorActive
      ? resolveSceneFrame({
          project,
          scene: span.scene,
          time: local,
          frame: { width: STAGE_W, height: STAGE_H },
          measure: (value, font) => {
            ctx.save();
            ctx.font = font;
            const width = ctx.measureText(value).width;
            ctx.restore();
            return width;
          },
          imageSizeFor: (item) => {
            const image = this.imageFor(item);
            return image ? { width: image.naturalWidth || image.width, height: image.naturalHeight || image.height } : null;
          },
        })
      : null;
    this.directorFrame = director;
    if (director) {
      // Director is an opt-in scene mode. Do not draw the legacy scene and
      // its single card underneath the new multi-card composition.
      this.drawCardDirector(project, span.scene, local, alpha, pal, director);
    } else {
      switch (span.scene.kind) {
      case 'map': {
        /*
         * پنجرهٔ نقشه (۲٫۰٫۴۹): کاربر گفت «کل نقشه و نقاط و توقف بعنوان یک آیتم
         * در خطِ اول باشد و بتوانم زمانِ نمایشش را جلو و عقب ببرم». پس کلِ
         * محتوای نقشه داخلِ همین پنجره رسم می‌شود و انیمیشنِ دوربین با مدتِ
         * خودِ پنجره حساب می‌شود (نه با مدتِ کلِ صحنه).
         */
        const slice = this.mapWindowSlice(span.scene, span.duration, local);
        if (!slice) break;
        this.drawMapScene(
          slice.scene,
          slice.local,
          alpha * slice.alpha,
          pal,
          sceneAccent,
          spans[index + 1],
          project,
        );
        break;
      }
      case 'title':
        this.drawTitleScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'focus': {
        const slice = this.mapWindowSlice(span.scene, span.duration, local);
        if (!slice) break;
        this.drawFocusScene(slice.scene, slice.local, alpha * slice.alpha, pal, sceneAccent, project);
        break;
      }
      case 'highlight':
        this.drawHighlightScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'gallery':
        this.drawGalleryScene(project, span.scene, local, alpha, pal, sceneAccent, span.duration);
        break;
      case 'chart':
        this.drawChartScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'bullets':
        this.drawBulletsScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'stats':
        this.drawStatsScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'quote':
        this.drawQuoteScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'social':
        this.drawSocialScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'trail':
        this.drawTrailScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'report':
        this.drawReportScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'table':
        this.drawTableScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'newspaper':
        this.drawNewspaperScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'clip':
        this.drawClipScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'spatial':
        this.drawSpatialScene(project, span.scene, local, alpha, pal, sceneAccent);
        break;
      case 'org':
        this.drawOrgScene(project, span.scene, local, span.duration, alpha, pal, sceneAccent);
        break;
      case 'board':
        this.drawBoardScene(span.scene, local, alpha, pal, sceneAccent);
        break;
      default:
        break;
      }
    }
    if (sceneFxOn) ctx.restore();
    if (animOn) ctx.restore();
    if (bodyShift) ctx.restore();
    if (scaleBody) this.uiScaleDepth -= 1;
    ctx.restore();

    /**
     * اطرافِ ناحیهٔ زوم (۲٫۰٫۵۴/۲٫۰٫۵۵): اول **بلورِ واقعی** با همان موتورِ
     * «فوکس» (`blurOutside`) — فقط ناحیهٔ زوم تیز می‌ماند؛ اگر بومِ کمکی در
     * دسترس نباشد یا شدتِ بلور صفر باشد، پردهٔ محوِ نرم می‌آید.
     * پیش از نوارها تا اطلاعاتِ بالای قاب تیز بماند.
     */
    if (this.zoomState && this.zoomState.amount > 0.02) {
      const state = this.zoomState;
      const shape = this.zoomFlow?.shape ?? 'ellipse';
      const blurStrength = clamp((this.zoomFlow?.blur ?? 0) * state.amount);
      /**
       * ناحیهٔ تیز (بندِ ۸ کاربر: «ناحیهٔ فوکس دقیقاً با مستطیل یا دایره مشخص
       * شود»): اندازه‌اش از پنل می‌آید و شکلش مستطیلِ گرد، بیضی یا دایره است.
       */
      const focusW = this.zoomFlow?.focus.w ?? 0.68;
      const focusH = this.zoomFlow?.focus.h ?? 0.84;
      const box = { rx: (STAGE_W * focusW) / 2, ry: (STAGE_H * focusH) / 2 };
      if (shape === 'circle') box.rx = box.ry;
      const blurred =
        blurStrength > 0.02 &&
        this.blurOutside({
          cx: state.x * STAGE_W,
          cy: state.y * STAGE_H,
          rx: box.rx,
          ry: box.ry,
          strength: blurStrength,
          shape: shape === 'rect' ? 'rect' : 'ellipse',
        });
      if (!blurred && state.veil > 0.005) this.drawPunchVeil(state, pal);
      /**
       * کادرِ «ناحیهٔ فوکس» (۲٫۰٫۵۶ — بند ۸): وقتی کاربر بخواهد، همین مستطیل/
       * دایره با خطِ نازکِ لهجه‌ای روی تصویر کشیده می‌شود تا معلوم باشد کدام
       * محدوده دارد با دوربین حرکت می‌کند.
       */
      if (this.zoomFlow?.frame) {
        const cx = state.x * STAGE_W;
        const cy = state.y * STAGE_H;
        ctx.save();
        ctx.globalAlpha = clamp(0.18 + 0.5 * state.amount);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 4;
        ctx.setLineDash([26, 16]);
        if (shape === 'rect') {
          rr(ctx, cx - box.rx, cy - box.ry, box.rx * 2, box.ry * 2, 26);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(cx, cy, box.rx, box.ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // Director owns camera/focus when it is active; legacy spotlight remains
    // the fallback for scenes without card instances.
    if (!director) this.drawFocusDim(span.scene, pal, alpha, local, span.duration);
    // المان‌های رویدادی بعد از فوکس می‌آیند تا روی پس‌زمینه‌ی بلور هم تیز بمانند
    this.drawOverlays(span.scene, local, alpha, pal, sceneAccent);

    /** Card Builder: همان مدل و sampleMotion را روی کلِ خروجی می‌کشد. */
    const builder = director ? null : cardForScene(project, span.scene.id);
    if (builder) {
      // نسبتِ خودِ کارت مبنای قاب است؛ اگر با نسبت پروژه فرق داشته باشد،
      // به‌جای کشیدگی، با preserveAspectRatio در مرکز قاب می‌نشیند.
      const cardAspect = (builder.card.initial === 'open' ? builder.card.open : builder.card.closed).frame.aspect;
      const logical = aspectSize(cardAspect, project.cardBuilder?.customAspect);
      const cardScale = Math.min(cw / logical.width, ch / logical.height);
      const cardX = (cw - logical.width * cardScale) / 2;
      const cardY = (ch - logical.height * cardScale) / 2;
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.setTransform(cardScale, 0, 0, cardScale, cardX, cardY);
      renderCardFrame(ctx, builder.card, builder.tracks, project.media ?? [], local, logical, {
        background: false,
        accent: sceneAccent,
        theme: project.theme,
        imageFor: (item) => this.imageFor(item),
      });
      ctx.restore();
    }

    // نوارهای بالای قاب (برند و شماره‌ی صحنه) — در قاب تمام‌قد به لبه‌ی بالا
    ctx.setTransform(k, 0, 0, k, offsetX, frame.topY);
    this.drawChromeTop(project, spans, index, t, pal, sceneAccent);

    // نوارهای پایین قاب (امضای برند، زیرنویس، نوار پیشرفت) — در قاب تمام‌قد
    // به لبه‌ی پایین می‌چسبند تا مثل ریلز خوانده شوند.
    ctx.setTransform(k, 0, 0, k, offsetX, frame.bottomY);
    this.drawChromeBottom(project, pal);
    if (project.narration.captions) {
      this.drawCaptions(project, span.scene, local, pal, sceneAccent);
    }

    // صحنه‌ی نقشه: وینیت سبک‌تر، وگرنه نام معابر گوشه‌ها محو می‌شود
    // صحنه‌های نقشه (مسیر/زوم) هیچ وینیتی نمی‌گیرند؛ هر پرده‌ای روی نقشه
    // می‌تواند نام معابر را محو کند.
    if (span.scene.kind !== 'map' && span.scene.kind !== 'focus') {
      if (frame.fullBleed) {
        ctx.setTransform(frame.coverK, 0, 0, frame.coverK, frame.coverX, frame.coverY);
      } else {
        ctx.setTransform(k, 0, 0, k, offsetX, frame.topY);
      }
      this.drawVignette(pal);
    }

    if (project.showProgress) {
      ctx.setTransform(k, 0, 0, k, offsetX, frame.bottomY);
      this.drawProgress(spans, index, local, pal, sceneAccent);
    }

    // خطوط راهنمای چسبیدن، بالای همه‌ی لایه‌ها (۱٫۹۹٫۳)
    if (this.guides.length) {
      ctx.setTransform(k, 0, 0, k, offsetX, offsetY);
      this.drawGuides(sceneAccent);
    }

    // نشانگر ضرب: یک ردیف نقطه که با موسیقی می‌تپد (اختیاری)
    const beats = normalizeBeats(project.beats);
    if (beats.enabled && beats.indicator) {
      ctx.setTransform(k, 0, 0, k, offsetX, frame.bottomY);
      this.drawBeatIndicator(spans, t, beats, pal, sceneAccent);
    }
  }

  /** خطوط راهنمای تراز در طول کشیدن آیتم‌ها (۱٫۹۹٫۳) */
  private drawGuides(accent: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = hexToRgba(accent, 0.75);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 7]);
    this.guides.forEach((guide) => {
      ctx.beginPath();
      if (guide.axis === 'x') {
        ctx.moveTo(guide.position, 214);
        ctx.lineTo(guide.position, 700);
      } else {
        ctx.moveTo(80, guide.position);
        ctx.lineTo(STAGE_W - 80, guide.position);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * نشانگر ضرب روی صحنه: ردیف نقطه‌ها به تعداد ضرب‌های هر میزان؛ ضرب جاری
   * بزرگ‌تر و پررنگ‌تر است و در طول ضرب کوچک می‌شود (پالس).
   */
  private drawBeatIndicator(
    spans: SceneSpan[],
    time: number,
    beats: ReturnType<typeof normalizeBeats>,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const durations = spans.map((span) => span.duration);
    const starts = spans.map((span) => span.start);
    const bpm = effectiveBpm(beats, durations);
    const phase = beatPhaseForStarts(starts, beats, bpm);
    const info = beatAt(time, bpm, beats.beatsPerBar, phase);
    const count = Math.max(1, Math.round(beats.beatsPerBar));
    const gap = 22;
    const baseX = 104 + 8;
    const y = STAGE_H - 52;
    const pulse = 1 - info.progress;

    ctx.save();
    for (let i = 0; i < count; i += 1) {
      const active = i === info.beatInBar - 1;
      const radius = 4 + (active ? 2.4 * pulse : 0);
      const x = baseX + i * gap;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = active
        ? accent
        : hexToRgba(pal.ink, i === 0 ? 0.42 : 0.22);
      ctx.fill();
      if (active) {
        ctx.beginPath();
        ctx.arc(x, y, radius + 4 + 4 * (1 - pulse), 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(accent, 0.18 + 0.3 * pulse);
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * مقیاس زوم کارت‌ها در لحظه‌ی ورود؛ خروج نرم انتهای صحنه هم روی آن اثر دارد.
   * اگر زوم خاموش باشد عدد ۱ برمی‌گردد و هیچ تبدیلی اعمال نمی‌شود.
   */
  private cardScale(enter: number, still = false): number {
    if (still || this.cardZoomAmount <= 0.001) return 1;
    return cardZoomScale(this.cardZoomAmount, enter, this.cardExit);
  }

  /**
   * «کارت‌ها بی‌حرکت» (۲٫۰٫۶۴): با خاموش‌بودنِ کلیدِ «دوربینِ کارت‌به‌کارت»
   * (`cardTour === null`) هیچ اسکیلِ کارتی اجرا نمی‌شود — نه زومِ ورود، نه
   * جمع‌شدنِ خروج، نه بزرگ‌شدنِ کارتِ فعال و نه پرشِ بلورِ فوکس روی کارت‌ها.
   * ایرادِ کاربر: با خاموش‌بودنِ کلید باز هم روی هر کارت زوم این/اوت می‌شد.
   */
  private cardsStill(scene: Scene): boolean {
    return sceneCardTour(scene.cardTour, this.motion.rhythm) === null;
  }

  /** بزرگ/کوچک کردن یک کارت حول مرکز خودش (save/restore با فراخواننده) */
  private scaleAbout(cx: number, cy: number, scale: number): void {
    if (Math.abs(scale - 1) < 0.0005) return;
    const ctx = this.ctx;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }

  /** چرخش حول مرکزِ همان آیتم؛ زاویه در مدل درجه است. */
  private rotateAbout(cx: number, cy: number, degrees: number): void {
    if (!Number.isFinite(degrees) || Math.abs(degrees) < 0.001) return;
    const ctx = this.ctx;
    ctx.translate(cx, cy);
    ctx.rotate((degrees * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  /**
   * پردهٔ محوِ اطرافِ ناحیهٔ زوم (۲٫۰٫۵۴).
   *
   * چرا گرادیانِ شعاعی و نه بلورِ واقعی؟ بلورِ تمام‌قاب هر فریم یک بومِ کمکی و
   * کپیِ کامل می‌خواهد (همان کاری که `blurOutside` برای فوکس می‌کند) و روی
   * گوشی‌ها پخش را می‌لرزاند. گرادیان همان حسِ «بقیه محو شد» را با هزینهٔ صفر
   * می‌دهد و اگر کاربر بلورِ کامل بخواهد، «فوکسِ صحنه» با حالتِ بلور همان را
   * دارد.
   */
  private drawPunchVeil(
    state: { x: number; y: number; amount: number; veil: number },
    pal: Palette,
  ): void {
    const ctx = this.ctx;
    const cx = state.x * STAGE_W;
    const cy = state.y * STAGE_H;
    const outer = Math.max(STAGE_W, STAGE_H) * (0.92 - 0.22 * state.amount);
    const grad = ctx.createRadialGradient(cx, cy, outer * 0.3, cx, cy, outer);
    grad.addColorStop(0, 'rgba(4, 7, 12, 0)');
    grad.addColorStop(1, hexToRgba(pal.bgTo, Math.min(0.85, state.veil)));
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.restore();
  }

  /** مقیاسِ جدا در محورِ افقی/عمودی حول یک مرکز (برای افکتِ «چرخش») */
  private scaleAboutXY(cx: number, cy: number, sx: number, sy: number): void {
    if (Math.abs(sx - 1) < 0.0005 && Math.abs(sy - 1) < 0.0005) return;
    const ctx = this.ctx;
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.translate(-cx, -cy);
  }

  /**
   * افکتِ کاتالوگ برای یک آیتمِ صحنه (۲٫۰٫۵۳).
   *
   * خواستهٔ کاربر: «همین کاتالوگِ ورود/خروج برای کارت‌های خودِ صحنه هم جداگانه
   * تنظیم شود». اگر برای آن آیتم افکتی انتخاب نشده باشد `active: false` و حالتِ
   * خنثی برمی‌گردد، پس ظاهرِ پروژه‌های قدیمی عیناً حفظ می‌شود.
   */
  /**
   * نوارِ هایلایت (۲٫۹٫۰): نوارِ رنگی که پشتِ متن کشیده می‌شود — با رنگ،
   * گردیِ گوشه، ضخامت و جهتِ خودش، به اندازهٔ پیشرفتِ همان لایه.
   */
  private drawFxBand(band: FxBand, rect: { x: number; y: number; w: number; h: number }, accent: string): void {
    if (band.progress <= 0.01 || rect.w <= 0) return;
    const ctx = this.ctx;
    /**
     * ارتفاع (۲٫۱۱٫۰): `rect` از خودِ متن گرفته می‌شود و `band.height` فقط نسبت
     * به آن است — ۱ یعنی دقیقاً هم‌قدِ متن، نه یک کادرِ ثابتِ ۷۲ پیکسلی.
     */
    const h = rect.h * band.height;
    const y = rect.y + (rect.h - h) / 2;
    const w = rect.w * Math.min(1, band.progress);
    const x =
      band.dir === 'start'
        ? rect.x
        : band.dir === 'center'
          ? rect.x + (rect.w - w) / 2
          : rect.x + rect.w - w;
    rr(ctx, x, y, w, h, Math.min(band.radius, Math.max(0, h / 2)));
    ctx.fillStyle = hexToRgba(band.color || accent, band.opacity);
    ctx.fill();
  }

  /**
   * اندازهٔ متنی که `drawText` واقعاً می‌کشد (۲٫۱۱٫۰).
   * همان منطقِ کوچک‌کردنِ فونت در `drawText`/`markTextHit` را تکرار می‌کند تا
   * نوارِ هایلایت دقیقاً هم‌عرض و هم‌قدِ همان متن باشد، نه یک کادرِ حدسی.
   */
  private measureTextBlock(
    value: string,
    size: number,
    weight: number | string,
    maxWidth?: number,
  ): { width: number; size: number; lineHeight: number } {
    const ctx = this.ctx;
    ctx.save();
    ctx.direction = 'rtl';
    let fontSize = size;
    ctx.font = font(fontSize, weight);
    let width = ctx.measureText(value).width;
    if (maxWidth && width > maxWidth) {
      const ratio = maxWidth / width;
      if (ratio < 0.62) {
        fontSize = Math.max(size * 0.72, size * ratio);
        ctx.font = font(fontSize, weight);
        width = ctx.measureText(value).width;
      }
      width = Math.min(width, maxWidth);
    }
    ctx.restore();
    return { width, size: fontSize, lineHeight: fontSize * 1.32 };
  }

  /** نوارِ هایلایتِ یک متنِ یک‌خطی، هم‌قدِ همان متن */
  private drawTextBand(
    band: FxBand,
    spec: {
      value: string;
      x: number;
      y: number;
      size: number;
      weight?: number | string;
      align?: CanvasTextAlign;
      maxWidth?: number;
      baseline?: 'alphabetic' | 'top';
      dx?: number;
      dy?: number;
    },
    accent: string,
  ): void {
    if (!spec.value || !spec.value.trim()) return;
    const measured = this.measureTextBlock(spec.value, spec.size, spec.weight ?? 400, spec.maxWidth);
    const padX = Math.max(6, measured.size * 0.2);
    const w = Math.max(28, measured.width) + padX * 2;
    const h = measured.lineHeight;
    const align = spec.align ?? 'right';
    const left =
      align === 'center' ? spec.x - w / 2 : align === 'left' ? spec.x - padX : spec.x - w + padX;
    const top =
      spec.baseline === 'top' ? spec.y - (h - measured.size) / 2 : spec.y - measured.size * 0.84;
    this.drawFxBand(
      band,
      { x: left + (spec.dx ?? 0), y: top + (spec.dy ?? 0), w, h },
      accent,
    );
  }

  /** نوارِ هایلایتِ یک پاراگراف (چندخطی) — عرضِ بلندترین خط، ارتفاعِ همهٔ خط‌ها */
  private drawParagraphBand(
    band: FxBand,
    spec: {
      value: string;
      x: number;
      y: number;
      size: number;
      weight?: number | string;
      maxWidth: number;
      lineHeight: number;
      maxLines?: number;
    },
    accent: string,
  ): void {
    if (!spec.value || !spec.value.trim()) return;
    const ctx = this.ctx;
    let lines = wrapText(ctx, spec.value, spec.maxWidth, spec.size, spec.weight ?? 400);
    if (spec.maxLines && lines.length > spec.maxLines) lines = lines.slice(0, spec.maxLines);
    const measured = this.measureTextBlock(lines.join(' '), spec.size, spec.weight ?? 400, spec.maxWidth);
    const widest = lines.reduce((max, line) => {
      const width = this.measureTextBlock(line, spec.size, spec.weight ?? 400).width;
      return Math.max(max, width);
    }, 0);
    const padX = Math.max(6, measured.size * 0.2);
    const w = Math.max(28, Math.min(spec.maxWidth, widest)) + padX * 2;
    const h = Math.max(1, lines.length) * spec.lineHeight;
    this.drawFxBand(band, { x: spec.x - w + padX, y: spec.y - padX * 0.4, w, h }, accent);
  }

  /** پایانِ نمایشِ یک آیتم: شروع + مدتِ نمایشش، وگرنه پایانِ صحنه */
  private itemEndAt(scene: Scene, index: number, from: number): number {
    const raw = scene.itemDuration?.[index];
    const duration = Number(raw);
    const end = Number.isFinite(duration) && duration > 0 ? from + duration : scene.duration;
    return Math.max(from + 0.15, end);
  }

  /** کیت/افکتِ یک آیتم در لحظهٔ `local` (۲٫۷٫۰) */
  private itemFxAt(
    scene: Scene,
    index: number,
    appear: number,
    fade: number,
    local: number,
  ): OverlayPose & { active: boolean; hasEnter: boolean; hasExit: boolean; blur: number; band: FxBand | null } {
    const from = sceneItemStart(scene, index);
    return this.itemFxPose(scene, index, appear, fade, local, from, this.itemEndAt(scene, index, from));
  }

  private itemFxPose(
    scene: Scene,
    index: number,
    appear: number,
    fade: number,
    local = 0,
    from = 0,
    end = 0,
  ): OverlayPose & { active: boolean; hasEnter: boolean; hasExit: boolean; blur: number; band: FxBand | null } {
    const enter = itemEnterAt(scene, index);
    const exit = itemExitAt(scene, index);
    /**
     * کیتِ حرکت (۲٫۷٫۰): اگر برای این آیتم کیت تعریف شده باشد، همان حکم می‌کند
     * و افکتِ قدیمی (`itemAnim`/`itemExit`) کنار می‌رود تا دو انیمیشن روی هم
     * نیفتند. اگر کیت نباشد، رفتارِ همهٔ نسخه‌های قبل دقیقاً همان می‌ماند.
     */
    const kit = itemKitAt(scene, index);
    const neutral: OverlayPose = { alpha: 1, dx: 0, dy: 0, scale: 1, squash: 1 };
    /** پشتهٔ افکتِ همین آیتم (۲٫۸٫۰) — روی کیت یا افکتِ قدیمی سوار می‌شود */
    const stackPose = this.fxPose(scene, `item:${index}`, local, Math.max(from + 0.1, end || scene.duration || local));
    const stackOn =
      stackPose.alpha < 0.999 ||
      stackPose.blur > 0.05 ||
      stackPose.dx !== 0 ||
      stackPose.dy !== 0 ||
      Math.abs(stackPose.scale - 1) > 0.001 ||
      Math.abs(stackPose.squash - 1) > 0.001 ||
      /**
       * ۲٫۱۱٫۰ — ایرادِ کاربر: «هایلایت متن را نمی‌توانم انتخاب کنم». پشته‌ای که
       * فقط هایلایت داشت هیچ حرکت/محوی نداشت، پس این شرط غلط می‌شد و نوار
       * اصلاً کشیده نمی‌شد. حالا وجودِ نوار خودش دلیلِ روشن‌بودنِ پشته است.
       */
      stackPose.band !== null;
    const mergeStack = (pose: OverlayPose) =>
      stackOn
        ? {
            alpha: pose.alpha * stackPose.alpha,
            dx: pose.dx + stackPose.dx,
            dy: pose.dy + stackPose.dy,
            scale: pose.scale * stackPose.scale,
            squash: pose.squash * stackPose.squash,
            blur: stackPose.blur,
            band: stackPose.band,
          }
        : { ...pose, blur: 0, band: null };
    if (kit) {
      const pose = kitPoseAt(kit, local, from, Math.max(from + 0.1, end || scene.duration || local));
      const merged = mergeStack({
        alpha: pose.alpha,
        dx: pose.dx,
        dy: pose.dy,
        scale: pose.scale,
        squash: pose.squash,
      });
      return {
        ...merged,
        active: true,
        hasEnter: Boolean(kit.enter),
        hasExit: Boolean(kit.exit),
      };
    }
    if (!enter && !exit) {
      if (stackOn) {
        return { ...mergeStack(neutral), active: true, hasEnter: false, hasExit: false };
      }
      return { ...neutral, blur: 0, band: null, active: false, hasEnter: false, hasExit: false };
    }
    const t = clamp(appear, 0, 1);
    const out = clamp(1 - fade, 0, 1);
    const a = enter ? overlayEnterPose(enter, t, true) : neutral;
    const b = exit ? overlayExitPose(exit, out, true) : neutral;
    return {
      ...mergeStack({
        alpha: a.alpha * b.alpha,
        dx: a.dx + b.dx,
        dy: a.dy + b.dy,
        scale: a.scale * b.scale,
        squash: a.squash * b.squash,
      }),
      active: true,
      hasEnter: Boolean(enter),
      hasExit: Boolean(exit),
    };
  }

  private drawBackground(pal: Palette, project: Project): void {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, STAGE_W, STAGE_H);
    grad.addColorStop(0, pal.bgFrom);
    grad.addColorStop(1, pal.bgTo);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    const glow = ctx.createRadialGradient(1180, 210, 40, 1180, 210, 900);
    const accent = project.accent || themeSpec(project.theme).accent;
    glow.addColorStop(0, hexToRgba(accent, pal.dark ? 0.14 : 0.12));
    glow.addColorStop(0.55, hexToRgba(accent, 0.03));
    glow.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.fillStyle = pal.grid;
    for (let x = 40; x < STAGE_W; x += 56) {
      for (let y = 40; y < STAGE_H; y += 56) {
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }
  }

  private drawVignette(pal: Palette, strength = 0.45): void {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(
      STAGE_W * 0.5,
      STAGE_H * 0.48,
      STAGE_H * 0.25,
      STAGE_W * 0.5,
      STAGE_H * 0.5,
      STAGE_H * 0.92,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(
      1,
      // هرگز قهوه‌ای/رنگی نباشد؛ روی تم روشن هم ونیت خنثی و کم‌رنگ است.
      pal.dark ? `rgba(0,0,0,${strength})` : 'rgba(0,0,0,0.07)',
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  private projectToScreen(point: Pt, camera: Camera): Pt {
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    return {
      x: (point.x - camera.x) * scale + STAGE_W / 2,
      y: (point.y - camera.y) * scale + STAGE_H / 2,
    };
  }

  private drawMapBackdrop(
    pal: Palette,
    alpha: number,
    shiftPx = 0,
  ): void {
    if (!this.provinces || alpha <= 0.001) return;
    const ctx = this.ctx;
    const base = fitCamera(this.provinces.bbox, STAGE_W, STAGE_H, 180, 5.4);
    const scale = cameraScale(base, STAGE_W, STAGE_H);
    const camera = { ...base, x: base.x - shiftPx / scale };
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    for (const province of this.provinces.provinces) {
      for (const ring of province.rings) {
        ring.forEach((point, i) => {
          const x = (point.x - camera.x) * scale + STAGE_W / 2;
          const y = (point.y - camera.y) * scale + STAGE_H / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
    }
    ctx.fillStyle = pal.mapFill;
    ctx.fill();
    ctx.strokeStyle = pal.mapStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawGraticule(camera: Camera, pal: Palette): void {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    ctx.save();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let lng = 30; lng <= 75; lng += 2) {
      const p = project(lng, 32);
      const x = (p.x - camera.x) * scale + STAGE_W / 2;
      if (x < -20 || x > STAGE_W + 20) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, STAGE_H);
      ctx.stroke();
    }
    for (let lat = 20; lat <= 45; lat += 2) {
      const p = project(52, lat);
      const y = (p.y - camera.y) * scale + STAGE_H / 2;
      if (y < -20 || y > STAGE_H + 20) continue;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(STAGE_W, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawProvinces(
    camera: Camera,
    pal: Palette,
    highlight: Set<string>,
    alpha: number,
    showFills: boolean,
  ): void {
    if (!this.provinces) return;
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineJoin = 'round';

    if (showFills) {
      ctx.beginPath();
      for (const province of this.provinces.provinces) {
        for (const ring of province.rings) {
          ring.forEach((point, i) => {
            const x = (point.x - camera.x) * scale + STAGE_W / 2;
            const y = (point.y - camera.y) * scale + STAGE_H / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.closePath();
        }
      }
      ctx.fillStyle = pal.mapFill;
      ctx.fill();
    }

    for (const province of this.provinces.provinces) {
      const active = highlight.has(province.name);
      ctx.beginPath();
      for (const ring of province.rings) {
        ring.forEach((point, i) => {
          const x = (point.x - camera.x) * scale + STAGE_W / 2;
          const y = (point.y - camera.y) * scale + STAGE_H / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
      if (active) {
        ctx.fillStyle = pal.mapFillActive;
        ctx.fill();
      }
      ctx.strokeStyle = active ? pal.mapStrokeActive : pal.mapStroke;
      ctx.lineWidth = active ? 1.5 : 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * شهری که نام معابر/محله از استخر آن می‌آید (از ۲٫۰٫۲).
   * نزدیک‌ترین شهر به مرکز دوربین؛ اگر خیلی دور بود، شهرِ صحنه.
   */
  private cityAtCamera(camera: Camera, fallbackId: string): string {
    let bestId = fallbackId;
    let bestDist = Infinity;
    for (const city of CITIES) {
      const point = projectCity(city);
      const distance = Math.hypot(point.x - camera.x, point.y - camera.y);
      if (distance < bestDist) {
        bestDist = distance;
        bestId = city.id;
      }
    }
    return bestId;
  }

  /**
   * نام شهرِ جاری روی نقشه (از ۲٫۰٫۲).
   * روی بافتِ برداری، هر شهر شکلِ مشابهی دارد؛ بی این نوشته کاربر نمی‌فهمد
   * واقعاً کجاست و نام‌های خیابان را هم به شهر اشتباه نسبت می‌دهد.
   */
  private drawCityAnchor(
    cityId: string,
    camera: Camera,
    pal: Palette,
    alpha: number,
    avoidPoints: Pt[],
  ): void {
    const city = CITY_MAP[cityId];
    if (!city) return;
    const center = this.projectToScreen(projectCity(city), camera);
    const markers = avoidPoints.map((point) => this.projectToScreen(point, camera));
    const fits = (x: number, y: number) => {
      if (x < 130 || x > STAGE_W - 130 || y < 60 || y > STAGE_H - 70) return false;
      if (
        MAP_LABEL_ZONES.some(
          (rect) =>
            x > rect.x - 24 && x < rect.x + rect.w + 24 && y > rect.y - 24 && y < rect.y + rect.h + 24,
        )
      ) {
        return false;
      }
      return markers.every((marker) => Math.hypot(marker.x - x, marker.y - y) > 120);
    };
    // نزدیک نشانگر مبدأ/مقصد، نام شهر جابه‌جا می‌شود (نه حذف)
    const candidates: Array<[number, number]> = [
      [center.x, center.y - 34],
      [center.x, center.y + 96],
      [center.x + 240, center.y + 60],
      [center.x - 240, center.y + 60],
      [center.x, center.y - 150],
    ];
    const spot = candidates.find(([x, y]) => fits(x, y));
    const ctx = this.ctx;
    ctx.save();
    if (spot) {
      ctx.globalAlpha *= alpha * 0.5;
      drawText(ctx, city.name, spot[0], spot[1], {
        size: 30,
        weight: 600,
        color: this.mapInk(pal, 'dim'),
        align: 'center',
        baseline: 'bottom',
        maxWidth: 320,
      });
      ctx.restore();
      return;
    }
    /**
     * مرکز شهر بیرون کادر است (مثلاً وقتی روی دو نقطه‌ی ۵ کیلومتری زوم
     * کرده‌ایم). در این حالت نام شهر به‌صورت نشانِ گوشه‌ی بوم می‌آید تا
     * کاربر بداند کدام شهر را می‌بیند.
     */
    ctx.globalAlpha *= alpha * 0.85;
    const badge =
      city.province && city.province !== city.name
        ? `${city.name} · ${city.province}`
        : city.name;
    drawText(ctx, badge, 64, 150, {
      size: 17,
      weight: 500,
      color: this.mapInk(pal, 'dim'),
      align: 'left',
      baseline: 'bottom',
      maxWidth: 260,
    });
    ctx.restore();
  }

  private drawCityLabels(
    camera: Camera,
    pal: Palette,
    exclude: Set<string>,
    alpha: number,
    avoid: Pt[] = [],
  ): void {
    /**
     * سلسله‌مراتب نام‌ها (از ۲٫۰٫۱).
     *
     * ایراد واقعی: تا پیش از این نام هیچ شهری زیر z=۴٫۶ نمی‌آمد (نمای کشور
     * کاملاً بی‌نام بود) و شهرهای متوسط هم فقط از z=۶٫۱۵ به بعد می‌آمدند؛
     * یعنی روی زوم میانی هم هیچ برچسبی نبود. حالا سه پله‌ی روشن است:
     * z≥۳ شهرهای بزرگ، z≥۴٫۴ بخشی از شهرهای متوسط و z≥۵٫۹ بقیه‌ی شهرهای
     * کوچک‌تر. ورود هر پله نرم است تا با زوم یک‌باره ظاهر نشود.
     */
    if (camera.z < 3) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const tier1Strength = Math.min(1, (camera.z - 3) / 0.6);
    const tier2aStrength = Math.min(1, Math.max(0, (camera.z - 4.4) / 0.7));
    const tier2bStrength = Math.min(1, Math.max(0, (camera.z - 5.9) / 0.8));
    const seenNames = new Set<string>();
    const list: Array<City & { strength: number }> = [];
    for (const city of CITIES) {
      // شهرهای متوسط/کوچک با هش پایدار به دو پله تقسیم می‌شوند تا با زوم
      // بیشتر، نام‌های تازه (و نه همه با هم) اضافه شوند.
      const band = city.tier === 2 && cityHash(city) > 0.45 ? 2 : 3;
      const strength =
        city.tier === 1 ? tier1Strength : band === 2 ? tier2aStrength : tier2bStrength;
      if (strength <= 0.02 || seenNames.has(city.name)) continue;
      seenNames.add(city.name); // شهرهای هم‌نام در زوم کم تکرار نشوند
      list.push({ ...city, strength });
    }
    list.sort((a, b) => (a.tier ?? 2) - (b.tier ?? 2));

    const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];
    const avoidScreen = avoid.map((point) => this.projectToScreen(point, camera));

    for (const city of list) {
      if (exclude.has(city.id)) continue;
      const screen = this.projectToScreen(projectCity(city), camera);
      if (
        screen.x < 40 ||
        screen.x > STAGE_W - 40 ||
        screen.y < 135 ||
        screen.y > STAGE_H - 210
      ) {
        continue;
      }
      // پشت کارت مسیر، عنوان صحنه یا نوار زیرنویس دیده نشود
      if (screen.x > STAGE_W - 520 && screen.y < 520) continue;
      if (screen.x > STAGE_W - 780 && screen.y < 235) continue;
      if (screen.x < 210 && screen.y < 140) continue;
      // نزدیک برچسب مبدأ/مقصد نرویم
      if (
        avoidScreen.some(
          (point) => Math.hypot(point.x - screen.x, point.y - screen.y) < 118,
        )
      ) {
        continue;
      }

      const width = Math.min(128, city.name.length * 8.6 + 10);
      const box = { x: screen.x - width / 2 - 3, y: screen.y - 27, w: width + 6, h: 22 };
      const overlaps = boxes.some(
        (b) =>
          b.x < box.x + box.w &&
          box.x < b.x + b.w &&
          b.y < box.y + box.h &&
          box.y < b.y + b.h,
      );
      if (overlaps) continue;
      boxes.push(box);

      ctx.save();
      ctx.globalAlpha *= city.strength;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, city.tier === 1 ? 2.8 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = city.tier === 1 ? pal.inkDim : pal.inkFaint;
      ctx.fill();
      drawText(ctx, city.name, screen.x, screen.y - 9, {
        size: city.tier === 1 ? 15 : 13.5,
        weight: city.tier === 1 ? 500 : 400,
        color: city.tier === 1 ? pal.inkDim : pal.inkFaint,
        align: 'center',
        baseline: 'bottom',
        maxWidth: 128,
      });
      ctx.restore();
    }
    ctx.restore();
  }

  private drawRoute(
    route: Route,
    camera: Camera,
    progress: number,
    pal: Palette,
    alpha: number,
    showFull: boolean,
    style: { line?: 'glow' | 'solid' | 'dashed'; width?: number; arrow?: boolean } = {},
  ): void {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    const toScreen = (p: Pt) => ({
      x: (p.x - camera.x) * scale + STAGE_W / 2,
      y: (p.y - camera.y) * scale + STAGE_H / 2,
    });

    /**
     * رنگِ خوانا روی همین زمینه (۲٫۳۶٫۰): لهجهٔ پوسته‌های روشن روی نقشهٔ روشن
     * محو می‌شد. این‌جا همان لهجه با همان فامیلی تیره‌تر می‌شود تا نسبتِ تضاد
     * به حدِ خوانایی برسد؛ روی نقشهٔ تیره هم برعکسش.
     */
    const base = pal.mapBase || (pal.dark ? '#0b1016' : '#f2f4f7');
    const routeInk = ensureContrast(pal.accent, base, this.mapIsLight ? 3.6 : 3);
    const routeCase = casingFor(base, this.mapIsLight ? 0.66 : 0.55);
    const routeInner = readableInk(routeInk);

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (showFull) {
      ctx.beginPath();
      route.pts.forEach((point, i) => {
        const s = toScreen(point);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      // خطِ مقصد (بخشِ نرفته) با همان رنگِ خوانا، کم‌رنگ‌تر
      ctx.strokeStyle = hexToRgba(routeInk, this.mapIsLight ? 0.6 : 0.36);
      ctx.lineWidth = this.mapIsLight ? 2.6 : 2;
      ctx.setLineDash([6, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const traveled = partialPath(route, progress);
    if (traveled.length > 1) {
      ctx.beginPath();
      traveled.forEach((point, i) => {
        const s = toScreen(point);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      // غلافِ دورِ خط، از جنسِ زمینه (روی روشن تیره، روی تیره روشن) تا خط در
      // حرکت هم روی هر بافتِ نقشه خوانا بماند.
      ctx.strokeStyle = routeCase;
      ctx.lineWidth = this.mapIsLight ? 13 : 11;
      ctx.stroke();

      const lineStyle = style.line ?? 'glow';
      const widthScale = Math.min(2, Math.max(0.6, style.width ?? 1));

      if (lineStyle === 'glow') {
        // هاله‌ی نرم زیر خط
        ctx.strokeStyle = hexToRgba(routeInk, 0.3);
        ctx.lineWidth = 9 * widthScale;
        ctx.shadowColor = hexToRgba(routeInk, 0.55);
        ctx.shadowBlur = 22 * widthScale;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      const start = toScreen(traveled[0]);
      const end = toScreen(traveled[traveled.length - 1]);
      if (lineStyle === 'dashed') ctx.setLineDash([14 * widthScale, 10 * widthScale]);
      if (lineStyle === 'solid') {
        ctx.strokeStyle = routeInk;
        ctx.lineWidth = (this.mapIsLight ? 4.6 : 3.6) * widthScale;
        ctx.stroke();
      } else {
        const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
        // روی نقشه‌ی روشن خط پررنگ‌تر و تیره‌تر می‌شود تا در حرکت گم نشود
        grad.addColorStop(0, hexToRgba(routeInk, this.mapIsLight ? 0.8 : 0.35));
        grad.addColorStop(1, routeInk);
        ctx.strokeStyle = grad;
        ctx.lineWidth = (this.mapIsLight ? 4.6 : 3.6) * widthScale;
        ctx.stroke();
        if (lineStyle === 'dashed') ctx.setLineDash([]);
      }

      if (lineStyle !== 'solid') {
        /**
         * رگهٔ روشنِ داخل خط (۲٫۳۶٫۰): پیش‌تر روی نقشهٔ روشن هم سفید بود —
         * سفید روی سفید. حالا رنگش از خودِ خط گرفته می‌شود.
         */
        ctx.strokeStyle = hexToRgba(routeInner, this.mapIsLight ? 0.8 : 0.5);
        ctx.lineWidth = (this.mapIsLight ? 1.6 : 1) * widthScale;
        ctx.stroke();
      }

      // پیکان جهت حرکت، روی نوک خط طی‌شده
      if (style.arrow && traveled.length > 1) {
        const tail = toScreen(traveled[traveled.length - 2]);
        const angle = Math.atan2(end.y - tail.y, end.x - tail.x);
        const size = 15 * widthScale;
        ctx.save();
        ctx.setLineDash([]);
        // کمی عقب‌تر از نشانگر تا زیر آن پنهان نشود
        const back = 16 * widthScale;
        ctx.translate(end.x - Math.cos(angle) * back, end.y - Math.sin(angle) * back);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(size, 0);
        ctx.lineTo(-size * 0.6, size * 0.55);
        ctx.lineTo(-size * 0.6, -size * 0.55);
        ctx.closePath();
        ctx.fillStyle = pal.accent;
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawMarker(
    route: Route,
    camera: Camera,
    progress: number,
    pal: Palette,
    alpha: number,
    local: number,
  ): void {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    const toScreen = (p: Pt) => ({
      x: (p.x - camera.x) * scale + STAGE_W / 2,
      y: (p.y - camera.y) * scale + STAGE_H / 2,
    });

    const head = pointAtProgress(route, progress);
    const pos = toScreen(head.point);
    // زاویه‌ی واقعی از دو نقطه‌ی مسیر
    const ahead = pointAtProgress(route, clamp(progress + 0.004));
    const behind = pointAtProgress(route, clamp(progress - 0.004));
    const tangent = Math.atan2(
      (ahead.point.y - behind.point.y) * scale,
      (ahead.point.x - behind.point.x) * scale,
    );
    ctx.save();
    ctx.globalAlpha *= alpha;

    // دنباله‌ی نورانی
    const trailCount = 16;
    for (let i = 0; i < trailCount; i += 1) {
      const p = clamp(progress - i * 0.006);
      if (p <= 0) break;
      const point = pointAtProgress(route, p).point;
      const s = toScreen(point);
      const fade = 1 - i / trailCount;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5.4 * fade, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(pal.accent, 0.3 * fade * fade);
      ctx.fill();
    }

    // هاله
    const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 48);
    glow.addColorStop(0, hexToRgba(pal.accent, 0.55));
    glow.addColorStop(0.45, hexToRgba(pal.accent, 0.18));
    glow.addColorStop(1, hexToRgba(pal.accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 48, 0, Math.PI * 2);
    ctx.fill();

    // حلقه‌ی نبض‌دار
    const pulse = (Math.sin(local * 3.2) + 1) / 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 15 + pulse * 9, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(pal.accent, 0.4 * (1 - pulse));
    ctx.lineWidth = 2;
    ctx.stroke();

    // نشانگر جهت‌دار
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(tangent);
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.restore();

    // هسته
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 6.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = pal.accent;
    ctx.stroke();

    ctx.restore();
  }

  private drawEndpoint(
    point: Pt,
    camera: Camera,
    label: string,
    caption: string,
    pal: Palette,
    alpha: number,
    kind: 'origin' | 'destination',
    arrived: boolean,
    local: number,
    reserved: Rect[] = [],
    hideLabel = false,
  ): void {
    const ctx = this.ctx;
    const s = this.projectToScreen(point, camera);
    const color = kind === 'origin' ? pal.ink : pal.accent;
    const onScreen =
      s.x > -40 && s.x < STAGE_W + 40 && s.y > 80 && s.y < STAGE_H - 40;

    ctx.save();
    ctx.globalAlpha *= alpha;

    if (kind === 'origin') {
      const pulse = (Math.sin(local * 2.4) + 1) / 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(pal.accent, 0.8);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 18 + pulse * 7, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(pal.accent, 0.3 * (1 - pulse));
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    } else {
      if (arrived) {
        const spread = clamp((local - 0.1) * 1.4, 0, 1);
        ctx.beginPath();
        ctx.arc(s.x, s.y, 14 + spread * 40, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(pal.accent, 0.45 * (1 - spread));
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    if (hideLabel || !onScreen) {
      ctx.restore();
      return;
    }

    // برچسب
    ctx.font = font(17, 700);
    const titleWidth = ctx.measureText(label).width;
    ctx.font = font(13, 500);
    const captionWidth = ctx.measureText(caption).width;
    const boxWidth = Math.max(titleWidth, captionWidth) + 36;
    const boxHeight = 54;
    const position = placeLabel(s, boxWidth, boxHeight, reserved, 110, STAGE_H - 30);
    const boxX = position.x;
    const boxY = position.y;

    // خط راهنما
    const centerX = boxX + boxWidth / 2;
    const centerY = boxY + boxHeight / 2;
    if (Math.hypot(centerX - s.x, centerY - s.y) > boxHeight * 0.8) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(centerX, centerY);
      ctx.strokeStyle = hexToRgba(pal.accent, 0.32);
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawPill(ctx, boxX, boxY, boxWidth, boxHeight, pal.panelStrong, pal.border, 12);
    drawText(ctx, label, boxX + boxWidth - 18, boxY + 21, {
      size: 17,
      weight: 700,
      color: pal.ink,
      baseline: 'middle',
    });
    drawText(ctx, caption, boxX + boxWidth - 18, boxY + 40, {
      size: 13,
      weight: 500,
      color: kind === 'origin' ? pal.inkDim : pal.accent,
      baseline: 'middle',
    });
    ctx.restore();
  }

  private drawScaleBar(camera: Camera, pal: Palette, alpha: number): void {
    const ctx = this.ctx;
    const box = this.projectToScreen(project(52, 31.8), camera);
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    const kmPerWorld = 40075 * Math.cos(32 * (Math.PI / 180));
    const pxPerKm = scale / kmPerWorld;
    // در نمای خیابانی مقیاس باید متری باشد، نه ده‌ها کیلومتر
    const candidates = [
      0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000,
    ];
    let best = candidates[0];
    for (const c of candidates) {
      if (c * pxPerKm < 190) best = c;
    }
    const width = best * pxPerKm;

    ctx.save();
    ctx.globalAlpha *= alpha;
    const x = 96;
    const y = STAGE_H - 58;
    ctx.strokeStyle = pal.inkDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 6);
    ctx.moveTo(x + width, y - 6);
    ctx.lineTo(x + width, y + 6);
    ctx.stroke();
    const label = best < 1 ? `${faNumber(Math.round(best * 1000))} متر` : `${faNumber(best)} کیلومتر`;
    drawText(ctx, label, x + width / 2, y - 12, {
      size: 14,
      weight: 600,
      color: pal.inkDim,
      align: 'center',
      baseline: 'bottom',
    });

    // عقربه‌ی شمال
    ctx.translate(x + width + 44, y - 4);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(6, 8);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fillStyle = pal.inkDim;
    ctx.fill();
    drawText(ctx, 'N', 0, -20, {
      size: 12,
      weight: 700,
      color: pal.inkFaint,
      align: 'center',
      baseline: 'bottom',
      rtl: false,
    });
    ctx.restore();
    void box;
  }

  /**
   * متن با هایلایت: عبارت مشخص با رنگ تأکید و یک خط زیرِ پرشونده هم‌زمان با
   * گزارش برجسته می‌شود. اگر متن از عرض مجاز بزرگ‌تر باشد، برای پرهیز از
   * ناهم‌ترازی، هایلایت انجام نمی‌شود و متن عادی می‌ماند.
   */
  private drawTextHighlighted(
    value: string,
    x: number,
    y: number,
    options: TextOptions,
    phrase: string | undefined,
    accent: string,
    sweep: number,
  ): void {
    const ctx = this.ctx;
    const found = phrase ? locatePhrase(value, phrase) : null;
    if (!found) {
      drawText(ctx, value, x, y, options);
      return;
    }
    const index = found.start;
    const marker = value.slice(found.start, found.end);
    const size = options.size ?? 24;
    const weight = options.weight ?? 400;
    const align = options.align ?? 'right';
    ctx.save();
    ctx.font = font(size, weight);
    ctx.direction = 'rtl';
    const total = ctx.measureText(value).width;
    const maxWidth = options.maxWidth ?? 0;
    if (maxWidth && total > maxWidth) {
      ctx.restore();
      drawText(ctx, value, x, y, options);
      return;
    }
    const beforeW = ctx.measureText(value.slice(0, index)).width;
    const phraseW = ctx.measureText(marker).width;
    ctx.restore();

    // متن بدنه
    drawText(ctx, value, x, y, options);
    // عبارت: همان فونت، رنگ تأکید
    const phraseRight = align === 'right' ? x - beforeW : x + total / 2 - beforeW;
    drawText(ctx, marker, phraseRight, y, { ...options, color: accent });
    ctx.save();
    ctx.fillStyle = hexToRgba(accent, 0.55);
    const filled = Math.max(0, Math.min(1, sweep)) * phraseW;
    ctx.fillRect(phraseRight - filled, y + Math.max(3, size * 0.16), filled, 2);
    ctx.restore();
  }

  private drawSceneHeading(
    scene: Scene,
    pal: Palette,
    alpha: number,
    options: HeadingOptions = {},
  ): void {
    const x = options.x ?? STAGE_W - 104;
    const y = options.y ?? 150;
    // سرصفحه هم جابه‌جایی مستقل خودش را دارد؛ بدنه‌ی صحنه از قبل جابه‌جا شده
    const layout = normalizeSceneLayout(scene.layout, scene.kind);
    const dx = layout.heading.x - layout.body.x;
    const dy = layout.heading.y - layout.body.y;
    const shift = Boolean(dx || dy);
    if (shift) {
      this.ctx.save();
      this.ctx.translate(dx, dy);
    }
    // برای خروجی‌های بزرگ، سرصفحه از گوشه‌ی بالا-راست خودش بزرگ‌تر می‌شود
    this.withUiScale(x, y - 56, () =>
      this.drawSceneHeadingBlock(scene, pal, alpha, { ...options, dx, dy }),
    );
    if (shift) this.ctx.restore();
  }

  private drawSceneHeadingBlock(
    scene: Scene,
    pal: Palette,
    alpha: number,
    options: HeadingOptions = {},
  ): void {
    const ctx = this.ctx;
    const align = options.align ?? 'right';
    const x = options.x ?? STAGE_W - 104;
    const y = options.y ?? 150;
    const maxWidth = options.maxWidth ?? 780;
    /**
     * ترتیب اجرا (۱٫۹۷٫۰) × زمان‌بندیِ دستیِ همین بخش (۲٫۱٫۴): عنوان و
     * زیرعنوان هر کدام پنجرهٔ خودشان را دارند و مستقل محو/ظاهر می‌شوند،
     * دقیقاً همان اعدادی که در تایم‌لاینِ صحنه دیده می‌شود.
     */
    const headingGate = choreoGate(scene.choreo, 'heading', this.localTime);
    const headingPart = partLayerAlpha(scene, 'heading', this.localTime);
    const subtitlePart = partLayerAlpha(scene, 'subtitle', this.localTime);
    const titleAlpha = headingGate * headingPart;
    const subtitleAlpha = headingGate * subtitlePart;
    if (titleAlpha <= 0.001 && (subtitleAlpha <= 0.001 || !scene.subtitle)) return;
    const textAlign: CanvasTextAlign = align === 'center' ? 'center' : 'right';

    const barWidth = 54;
    const barX = align === 'center' ? x - barWidth / 2 : x - barWidth;

    const lightMap = this.mapIsLight;
    // افکت ماشین‌تحریر: سرفصل و زیرعنوان در ابتدای صحنه حرف‌به‌حرف می‌آیند
    const typeIn =
      scene.textEffect === 'typewriter'
        ? clamp((this.localTime - 0.12) / 0.85)
        : 1;
    const shownTitle =
      typeIn < 1 ? scene.title.slice(0, Math.max(1, Math.round(scene.title.length * typeIn))) : scene.title;
    const subTypeIn =
      scene.textEffect === 'typewriter' ? clamp((this.localTime - 0.3) / 0.8) : 1;
    const shownSubtitle =
      subTypeIn < 1 && scene.subtitle
        ? scene.subtitle.slice(0, Math.max(1, Math.round(scene.subtitle.length * subTypeIn)))
        : scene.subtitle;
    // هایلایت هم‌زمان با گزارش: تا پایان نریشن تخمینی، خط زیرِ عبارت پر می‌شود
    const speechSpan = this.speechSeconds > 0 ? Math.max(1, this.speechSeconds) : 1.6;
    const sweep = this.highlightSweep(clamp((this.localTime - 0.2) / speechSpan));
    const highlight = this.highlightPhrase(scene) || undefined;
    const highlightColor = scene.highlightColor?.trim() || pal.accent;

    if (titleAlpha > 0.001) {
      ctx.save();
      ctx.globalAlpha *= alpha * titleAlpha;
      ctx.textAlign = textAlign;
      /**
       * نوارِ هایلایتِ «متنِ عنوان» (۲٫۱۱٫۰): کادر از اندازهٔ خودِ متن می‌آید،
       * پس نوار دقیقاً هم‌قدِ حروف است و با هر طولی از عنوان جور می‌شود.
       */
      /** استایلِ مستقلِ همین عنوان (۲٫۱۴٫۰) */
      const headingStyle = partStyleOf(scene.partStyle, 'heading');
      const headingSize = Math.round(44 * (headingStyle.scale ?? 1));
      const headingWeight = headingStyle.weight ?? 800;
      const headingColor = headingStyle.color || (lightMap ? '#0b1220' : pal.ink);
      const headingBand = this.fxPose(scene, 'heading', this.localTime).band;
      if (headingBand) {
        this.drawTextBand(
          headingBand,
          {
            value: shownTitle,
            x,
            y,
            size: headingSize,
            weight: headingWeight,
            align: textAlign,
            maxWidth,
            dx: options.dx ?? 0,
            dy: options.dy ?? 0,
          },
          pal.accent,
        );
      }
      ctx.fillStyle = pal.accent;
      rr(ctx, barX, y - 48, barWidth, 4, 2);
      ctx.fill();
      this.drawTextHighlighted(
        shownTitle,
        x,
        y,
        {
          size: headingSize,
          weight: headingWeight,
          color: headingColor,
          align: textAlign,
          maxWidth,
          shadow: pal.dark && !lightMap ? 'rgba(2,5,9,0.75)' : undefined,
        },
        typeIn >= 1 ? highlight : undefined,
        highlightColor,
        sweep,
      );
      ctx.restore();
      /** ناحیهٔ کلیکِ عنوان (۲٫۱٫۶): با همین کادر انتخاب و کشیده می‌شود */
      this.markTextHit(
        'heading',
        shownTitle,
        x,
        y,
        headingSize,
        headingWeight,
        textAlign,
        maxWidth,
        options.dx ?? 0,
        options.dy ?? 0,
      );
    }
    if (scene.subtitle && subtitleAlpha > 0.001) {
      /**
       * زیرعنوان بلوکِ مستقل است (۲٫۱٫۶): جابه‌جاییِ خودش روی جابه‌جاییِ
       * عنوان سوار می‌شود، پس پروژه‌های قدیمی همان جای قبلی را می‌گیرند.
       */
      const layout = normalizeSceneLayout(scene.layout, scene.kind);
      const subDX = (layout.subtitle?.x ?? 0) - layout.heading.x;
      const subDY = (layout.subtitle?.y ?? 0) - layout.heading.y;
      ctx.save();
      if (subDX || subDY) ctx.translate(subDX, subDY);
      ctx.globalAlpha *= alpha * subtitleAlpha;
      ctx.textAlign = textAlign;
      /** استایلِ مستقلِ زیرعنوان (۲٫۱۴٫۰) */
      const subtitleStyle = partStyleOf(scene.partStyle, 'subtitle');
      const subtitleSize = Math.round(21 * (subtitleStyle.scale ?? 1));
      const subtitleWeight = subtitleStyle.weight ?? 400;
      const subtitleColor =
        subtitleStyle.color || (lightMap ? 'rgba(11,18,32,0.78)' : pal.inkDim);
      const subtitleBand = this.fxPose(scene, 'subtitle', this.localTime).band;
      if (subtitleBand) {
        this.drawTextBand(
          subtitleBand,
          {
            value: shownSubtitle,
            x,
            y: y + 38,
            size: subtitleSize,
            weight: subtitleWeight,
            align: textAlign,
            maxWidth,
            dx: options.dx ?? 0,
            dy: options.dy ?? 0,
          },
          pal.accent,
        );
      }
      this.drawTextHighlighted(
        shownSubtitle,
        x,
        y + 38,
        {
          size: subtitleSize,
          weight: subtitleWeight,
          color: subtitleColor,
          align: textAlign,
          maxWidth,
          shadow: pal.dark && !lightMap ? 'rgba(2,5,9,0.8)' : undefined,
        },
        subTypeIn >= 1 ? highlight : undefined,
        highlightColor,
        sweep,
      );
      ctx.restore();
      this.markTextHit(
        'subtitle',
        shownSubtitle,
        x,
        y + 38,
        subtitleSize,
        subtitleWeight,
        textAlign,
        maxWidth,
        (options.dx ?? 0) + subDX,
        (options.dy ?? 0) + subDY,
      );
    }
  }

  /**
   * ثبتِ ناحیهٔ کلیکِ یک متنِ سرصفحه (۲٫۱٫۶).
   *
   * ایرادِ کاربر: «عناوین و زیر عناوین روی صفحه قابل انتخاب و جابجایی
   * نیستند». تا حالا رندرر فقط ناحیهٔ کارت‌ها را ثبت می‌کرد؛ حالا عنوان و
   * زیرعنوان هم ناحیهٔ کلیک دارند (با همان اندازه‌ای که واقعاً کشیده می‌شوند)
   * تا با کلیک انتخاب و با کشیدن جابه‌جا شوند.
   */
  private markTextHit(
    id: 'heading' | 'subtitle' | 'kicker' | `item-${number}`,
    value: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    align: CanvasTextAlign,
    maxWidth: number | undefined,
    dx: number,
    dy: number,
  ): void {
    if (!value || !value.trim()) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.direction = 'rtl';
    let fontSize = size;
    ctx.font = font(fontSize, weight);
    let width = ctx.measureText(value).width;
    if (maxWidth && width > maxWidth) {
      const ratio = maxWidth / width;
      if (ratio < 0.62) {
        fontSize = Math.max(size * 0.72, size * ratio);
        ctx.font = font(fontSize, weight);
        width = ctx.measureText(value).width;
      }
      width = Math.min(width, maxWidth);
    }
    ctx.restore();
    const w = Math.max(36, width);
    const h = Math.max(20, fontSize * 1.35);
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    this.markHit(id, Math.round(left + dx), Math.round(y - h * 0.8 + dy), Math.round(w), Math.round(h));
  }

  /**
   * توقف‌های مسیر (callout): کارت توضیح روی نقطه‌ی مشخصی از مسیر، با
   * انیمیشن ورود/خروج، رنگ و گردی گوشه‌ی قابل تنظیم و تصویر اختیاری.
   */
  private drawCallouts(
    scene: MapScene,
    route: Route,
    local: number,
    pal: Palette,
    alpha: number,
    project: Project,
    reserved: Rect[],
  ): void {
    const list = scene.map.callouts ?? [];
    if (!list.length) return;
    const ctx = this.ctx;
    // شماره‌ی هر توقف بر اساس ترتیب واقعی روی مسیر (نه ترتیب فهرست پنل)
    const ordered = [...list].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
    const camera = cameraForMapScene(
      scene,
      route,
      local,
      STAGE_W,
      STAGE_H,
      scene.map.fromPoint || scene.map.street ? 18.2 : 8.2,
    ).camera;

    for (const callout of list) {
      const at = Math.min(1, Math.max(0, callout.at ?? 0));
      const startTime = at * Math.max(0.001, scene.duration);
      const hold = Math.max(1.2, callout.hold ?? 3.6);
      const appear = 0.45;
      const elapsed = local - startTime;
      // کارت از لحظه‌ی رسیدن به توقف تا `hold` ثانیه دیده می‌شود
      if (elapsed < -0.15 || elapsed > hold + 0.35) continue;

      const tIn = Math.min(1, Math.max(0, (elapsed + 0.15) / appear));
      const tOut = Math.min(1, Math.max(0, (elapsed - (hold - 0.35)) / 0.4));
      const visibility = Math.min(1, tIn) * (1 - tOut);
      if (visibility <= 0.01) continue;

      const effect = callout.effect ?? 'slide';
      const eased = effect === 'fade' ? visibility : this.ease(visibility);
      const scale = effect === 'pop' ? 0.86 + 0.14 * eased : 1;
      const slide = effect === 'slide' ? (1 - eased) * 18 : 0;

      const anchorPoint = pointAtProgress(route, at).point;
      const scaleCam = cameraScale(camera, STAGE_W, STAGE_H);
      const axRaw = (anchorPoint.x - camera.x) * scaleCam + STAGE_W / 2;
      const ayRaw = (anchorPoint.y - camera.y) * scaleCam + STAGE_H / 2;
      // با دوربینِ چسبیده به نشانگر، نقطه‌ی توقف پس از عبور از کادر بیرون می‌رود.
      // کارت نباید بیرون‌کادر گم شود؛ نقطه تا لبه‌ی کادر کشیده می‌شود تا خط
      // راهنما به «سمت توقف» اشاره کند و کارت همیشه کامل دیده شود.
      const ax = clamp(axRaw, 120, STAGE_W - 120);
      const ay = clamp(ayRaw, 176, STAGE_H - 210);

      const radius = Math.max(2, Math.min(28, callout.radius ?? 14));
      const accent = callout.color?.trim() || pal.accent;
      const title = (callout.title ?? '').trim();
      // اسلایدشو: اگر چند تصویر داده شده باشد، هر frameSeconds یک فریم عوض می‌شود
      const frameIds = (callout.mediaIds?.length
        ? callout.mediaIds
        : callout.mediaId
          ? [callout.mediaId]
          : []
      ).filter(Boolean) as string[];
      const frames = frameIds
        .map((id) => this.mediaImage(project, id))
        .filter((item): item is HTMLImageElement => Boolean(item));
      const frameSeconds = Math.max(0.5, callout.frameSeconds ?? 1.6);
      const frameIndex = frames.length
        ? Math.floor(Math.max(0, elapsed) / frameSeconds) % frames.length
        : 0;
      const image = frames[frameIndex] ?? null;
      const thumb = image ? 92 : 0;
      const icon = callout.icon;
      // آیکون فقط وقتی می‌آید که تصویری برای کارت انتخاب نشده باشد
      const iconBox = !image && icon ? 42 : 0;
      const leadW = image ? thumb : iconBox ? iconBox + 14 : 0;
      const padX = 18;
      const padY = 16;
      ctx.save();
      ctx.globalAlpha *= alpha * eased;
      // افکت متن: ماشین‌تحریر — متن به‌ترتیب حروف ظاهر می‌شود
      const rawBody = callout.text ?? '';
      const typeIn = Math.min(1, Math.max(0, (elapsed + 0.15) / Math.max(1, hold * 0.65)));
      const body =
        callout.textEffect === 'typewriter'
          ? rawBody.slice(0, Math.round(rawBody.length * typeIn))
          : rawBody;
      // چیدمان متن: در حالت «خودکار» متن بلند دو ستونی می‌شود تا کارت کوتاه بماند
      const layoutMode = callout.layout ?? 'auto';
      const twoCols =
        layoutMode === 'two' ||
        (layoutMode === 'auto' && !image && rawBody.trim().length > 120);
      const colGap = 22;
      const cardW = Math.min(twoCols ? 560 : 430, 250 + leadW + (twoCols ? 140 : 0));
      const textW = twoCols
        ? Math.max(110, (cardW - padX * 2 - leadW - colGap) / 2)
        : cardW - padX * 2 - leadW;
      const lines = body ? wrapText(ctx, body, textW, 15, 500) : [];
      const perColumn = twoCols ? Math.ceil(lines.length / 2) : lines.length;
      const columns: string[][] = twoCols
        ? [lines.slice(0, perColumn), lines.slice(perColumn)]
        : [lines];
      const bodyRows = columns.reduce((most, column) => Math.max(most, column.length), 0);
      const showIndex = Boolean(callout.showIndex);
      const stopNumber =
        Math.max(0, ordered.findIndex((item) => item.id === callout.id)) + 1;
      const headerH = title ? 30 : 0;
      const cardH = Math.max(74, padY * 2 + headerH + bodyRows * 21);

      // جای کارت: چند نامزد (راست/چپ، بالا/پایین، و یک پله بالاتر) بررسی می‌شود
      // و اولین جای بی‌تداخل با کارت‌های قبلی و نواحی رزروشده انتخاب می‌شود؛
      // وگرنه کم‌ترین هم‌پوشانی. این‌طور دو توقف نزدیک، روی هم نمی‌افتند.
      const gapX = 34;
      const gapY = 26;
      const candidates: Array<{ x: number; y: number }> = [
        { x: ax + gapX, y: ay - cardH - gapY },
        { x: ax - gapX - cardW, y: ay - cardH - gapY },
        { x: ax + gapX, y: ay + gapY },
        { x: ax - gapX - cardW, y: ay + gapY },
        { x: ax + gapX, y: ay - cardH * 2 - gapY * 2 },
        { x: ax - gapX - cardW, y: ay - cardH * 2 - gapY * 2 },
        { x: ax - cardW / 2, y: ay - cardH - gapY * 2 },
      ];
      // اگر نقطه‌ی توقف واقعاً بیرون کادر است (دوربین چسبیده به نشانگر)، کارت
      // در «جایگاه داستان» سمت چپ یا پایین می‌نشیند و خط راهنما به لبه اشاره می‌کند.
      const offFrame = Math.abs(axRaw - ax) > 1 || Math.abs(ayRaw - ay) > 1;
      if (offFrame) {
        candidates.unshift(
          { x: 60, y: STAGE_H / 2 - cardH / 2 },
          { x: 60, y: 200 },
          { x: STAGE_W / 2 - cardW / 2, y: 210 },
          { x: 60, y: STAGE_H - 300 - cardH },
        );
      }
      const overlapArea = (a: Rect, b: Rect) => {
        const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        return w > 0 && h > 0 ? w * h : 0;
      };
      // نواحی‌ای که کارت هرگز نباید زیرشان برود (پنل اطلاعات، عنوان، نوار زیرنویس)
      // وزن چندبرابر دارند؛ برچسب شهر/مبدأ وزن ۱ دارد و در بدترین حالت قربانی می‌شود.
      const hardZones: Rect[] = [
        { x: STAGE_W - 530, y: 236, w: 430, h: 240 },
        { x: STAGE_W - 700, y: 40, w: 660, h: 182 },
        { x: 40, y: 40, w: 240, h: 96 },
        { x: 0, y: STAGE_H - 224, w: STAGE_W, h: 224 },
        { x: 40, y: STAGE_H - 130, w: 340, h: 104 },
      ];
      let cx = ax + gapX;
      let cy = ay - cardH - gapY;
      let bestOverlap = Number.POSITIVE_INFINITY;
      for (const candidate of candidates) {
        const tryX = Math.max(40, Math.min(candidate.x, STAGE_W - 40 - cardW));
        const tryY = Math.max(196, Math.min(candidate.y, STAGE_H - 28 - cardH));
        const box = { x: tryX, y: tryY, w: cardW, h: cardH };
        const soft = reserved.reduce((sum, rect) => sum + overlapArea(box, rect), 0);
        const hard = hardZones.reduce((sum, rect) => sum + overlapArea(box, rect), 0);
        const overlap = soft + hard * 8;
        if (overlap < bestOverlap) {
          bestOverlap = overlap;
          cx = tryX;
          cy = tryY;
        }
        if (overlap === 0) break;
      }
      // افکت سُر خوردن فقط جابه‌جایی نهایی را کمی پایین‌تر می‌برد
      if (effect === 'slide') {
        cy = Math.max(196, Math.min(cy - slide, STAGE_H - 28 - cardH));
      }

      // خط اتصال از نقطه تا کارت
      ctx.strokeStyle = accent;
      ctx.globalAlpha *= 1;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const linkX = cx + (ax > cx + cardW / 2 ? cardW : 0);
      ctx.moveTo(ax, ay);
      ctx.lineTo(linkX, cy + cardH / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.fillStyle = accent;
      ctx.arc(ax, ay, 5, 0, Math.PI * 2);
      ctx.fill();

      // بدنه‌ی کارت
      // لنگر بزرگ‌نمایی: گوشه‌ی بالا-راست کارت؛ این‌طور کارت به چپ و پایین
      // رشد می‌کند و نقطه‌ی اتصال خط راهنما جابه‌جا نمی‌شود.
      const cardScale = scale * this.uiScale;
      ctx.save();
      ctx.translate(cx + cardW, cy);
      ctx.scale(cardScale, cardScale);
      ctx.translate(-(cx + cardW), -cy);
      // سایه‌ی نرم زیر کارت تا روی زمینه‌ی روشن هم از نقشه جدا دیده شود
      ctx.save();
      ctx.shadowColor = pal.shadow;
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 9;
      drawPill(ctx, cx, cy, cardW, cardH, pal.panelStrong, accent, radius);
      ctx.restore();
      // یک لایه‌ی نیمه‌مات روی بدنه تا برچسب شهر از زیر کارت سایه نزند
      rr(ctx, cx + 1, cy + 1, cardW - 2, cardH - 2, Math.max(2, radius - 1));
      ctx.fillStyle = hexToRgba(pal.dark ? pal.bgTo : '#ffffff', 0.5);
      ctx.fill();
      // نوار رنگی کنار کارت
      ctx.fillStyle = accent;
      rr(ctx, cx + cardW - 5, cy + 10, 4, cardH - 20, 2);
      ctx.fill();

      const textRight = cx + cardW - padX - (image ? thumb + 12 : 0);
      let cursor = cy + padY + 18;
      if (title) {
        drawText(ctx, title, textRight, cursor, {
          size: 17,
          weight: 700,
          color: accent,
          maxWidth: textW,
          align: 'right',
        });
        cursor += 26;
      }
      const phrase = (callout.highlight ?? '').trim();
      // هایلایت هم‌زمان با گزارش: با پیشرفت نمایش، خط زیر عبارت پر می‌شود
      const sweep = Math.min(1, Math.max(0, (elapsed - 0.2) / Math.max(1.2, hold * 0.55)));
      const drawBodyLine = (line: string, x: number, y: number) => {
        drawText(ctx, line, x, y, {
          size: 15,
          weight: 500,
          color: pal.ink,
          maxWidth: textW,
          align: 'right',
        });
        const spot = phrase ? locatePhrase(line, phrase) : null;
        if (!phrase || !spot) return;
        const before = line.slice(0, spot.start);
        const exact = line.slice(spot.start, spot.end);
        // اندازه‌گیری با همان فونت بدنه (نه فونت باقی‌مانده‌ی قبلی)
        ctx.save();
        ctx.font = font(15, 500);
        ctx.direction = 'rtl';
        const beforeW = ctx.measureText(before).width;
        const phraseW = ctx.measureText(exact).width;
        ctx.restore();
        // همان وزن متن بدنه تا هایلایت روی کلمات دیگر نیفتد؛ تأکید با رنگ
        drawText(ctx, exact, x - beforeW, y, {
          size: 15,
          weight: 500,
          color: accent,
          align: 'right',
        });
        ctx.fillStyle = hexToRgba(accent, 0.5);
        ctx.fillRect(x - beforeW - phraseW * sweep, y + 4, phraseW * sweep, 2);
      };
      // ستون اول (راست در چیدمان راست‌به‌چپ) و سپس ستون دوم در دوستونی
      columns.forEach((column, columnIndex) => {
        const columnX = columnIndex === 0 ? textRight : textRight - textW - colGap;
        column.forEach((line, lineIndex) => drawBodyLine(line, columnX, cursor + lineIndex * 21));
      });
      // آیکون گوشه‌ی کارت (اگر تصویری انتخاب نشده باشد)
      if (iconBox) {
        const iconX = cx + padX;
        const iconY = cy + padY;
        rr(ctx, iconX, iconY, iconBox, iconBox, Math.min(12, radius));
        ctx.fillStyle = hexToRgba(accent, pal.dark ? 0.18 : 0.12);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(accent, 0.28);
        ctx.lineWidth = 1;
        rr(ctx, iconX, iconY, iconBox, iconBox, Math.min(12, radius));
        ctx.stroke();
        this.drawGlyph(icon, iconX + iconBox / 2, iconY + iconBox / 2, iconBox * 0.52, accent, 1);
      }
      if (image) {
        const ix = cx + padX;
        const iy = cy + padY;
        const iw = thumb;
        const ih = Math.min(cardH - padY * 2, Math.round((image.height / Math.max(1, image.width)) * iw));
        ctx.save();
        rr(ctx, ix, iy, iw, ih, Math.min(10, radius));
        ctx.clip();
        ctx.drawImage(image, ix, iy, iw, ih);
        ctx.restore();
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 1;
        rr(ctx, ix, iy, iw, ih, Math.min(10, radius));
        ctx.stroke();
        // نشانگر فریم‌های اسلایدشو
        if (frames.length > 1) {
          const dotY = iy + ih - 9;
          const gap = 9;
          const startX = ix + iw / 2 - ((frames.length - 1) * gap) / 2;
          for (let f = 0; f < frames.length; f += 1) {
            ctx.beginPath();
            ctx.arc(startX + f * gap, dotY, f === frameIndex ? 2.6 : 1.8, 0, Math.PI * 2);
            ctx.fillStyle = f === frameIndex ? accent : hexToRgba(pal.ink, 0.45);
            ctx.fill();
          }
        }
      }
      // شماره‌ی توقف: نشانِ گرد روی گوشه‌ی بالای چپ کارت (روی متن نمی‌افتد)
      if (showIndex) {
        const badgeR = 12;
        const badgeX = cx + 18;
        const badgeY = cy + 3;
        ctx.beginPath();
        ctx.arc(badgeX, badgeY, badgeR, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.strokeStyle = pal.panelStrong;
        ctx.lineWidth = 2;
        ctx.stroke();
        drawText(ctx, toFa(stopNumber), badgeX, badgeY + 1, {
          size: 13,
          weight: 700,
          color: readableOn(accent, '#ffffff', 3),
          align: 'center',
          baseline: 'middle',
          rtl: false,
        });
      }
      ctx.restore();
      ctx.restore();
      reserved.push({ x: cx, y: cy, w: cardW, h: cardH });
    }
  }

  private drawMapScene(
    scene: MapScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
    nextSpan: SceneSpan | undefined,
    projectData: Project,
  ): void {
    const ctx = this.ctx;
    this.mapActive = true;
    const resolved = this.resolveRoute(scene);
    const route = resolved.route;
    const snapshot = resolved.snapshot;
    const from = CITY_MAP[scene.map.from] ?? CITIES[0];
    const to = CITY_MAP[scene.map.to] ?? CITIES.find((city) => city.id !== from.id) ?? from;
    const fromPoint = scene.map.fromPoint
      ? project(scene.map.fromPoint.lon, scene.map.fromPoint.lat)
      : projectCity(from);
    const toPoint = scene.map.toPoint
      ? project(scene.map.toPoint.lon, scene.map.toPoint.lat)
      : projectCity(to);
    const fromName = scene.map.fromLabel?.trim() || from.name;
    const toName = scene.map.toLabel?.trim() || to.name;
    const streetMode = Boolean(
      scene.map.street || (scene.map.fromPoint && scene.map.toPoint),
    );
    const composed = cameraForMapScene(
      scene,
      route,
      local,
      STAGE_W,
      STAGE_H,
      scene.map.fromPoint || scene.map.street ? 18.2 : 8.2,
    );
    let camera = composed.camera;
    const progress = composed.progress;

    // پیوستگی دوربین با صحنه‌ی بعدی (بدون پرش تصویر)
    if (
      nextSpan &&
      nextSpan.scene.kind === 'map' &&
      local > scene.duration - 0.65
    ) {
      const nextRoute = this.resolveRoute(nextSpan.scene).route;
      const nextCustom = Boolean(nextSpan.scene.map.fromPoint || nextSpan.scene.map.street);
      const nextCam = cameraForMapScene(
        nextSpan.scene,
        nextRoute,
        0,
        STAGE_W,
        STAGE_H,
        nextCustom ? 18.2 : 8.2,
      );
      const blend = clamp((local - (scene.duration - 0.65)) / 0.65);
      camera = mixCamera(camera, nextCam.camera, blend);
    }

    // نمای موقت کاربر (زوم دو انگشتی/چرخ ماوس): با تغییر صحنه پاک می‌شود
    if (this.mapView.sceneId !== scene.id) {
      this.mapView = { sceneId: scene.id, dx: 0, dy: 0, dz: 0 };
    }
    this.mapBaseCamera = camera;
    if (this.mapView.dx || this.mapView.dy || this.mapView.dz) {
      camera = {
        x: camera.x + this.mapView.dx,
        y: camera.y + this.mapView.dy,
        z: clamp(camera.z + this.mapView.dz, 1.2, 21),
      };
    }

    const scenePal: Palette = { ...pal, accent };

    const streetScale = cameraScale(camera, STAGE_W, STAGE_H);
    // نام معابر/محله/میدان از استخر همان شهری می‌آید که دوربین رویش است
    const cityHere = this.cityAtCamera(camera, scene.map.from);
    /**
     * نشانگرهای روی بوم؛ هیچ نامی رویشان نمی‌نشیند: مبدأ/مقصد و نشانگرِ
     * متحرکِ مسیر (که در حالت «دنبال‌کردن نشانگر» وسط کادر است).
     */
    const markerSpots = [fromPoint, toPoint, pointAtProgress(route, progress).point].map(
      (point) => {
        const screen = this.projectToScreen(point, camera);
        return { x: screen.x, y: screen.y, r: 84 };
      },
    );
    const basemapMode = scene.map.basemap ?? 'tiles';
    /**
     * زیربنای نزدیک (از ۲٫۰٫۱): ملاک، «مقیاس فعلی دوربین» است، نه فقط
     * پرچم `street` صحنه. پیش‌تر اگر صحنه حالت خیابانی نداشت، کاربر با
     * زوم/پینچ روی نقشه وارد محدوده‌ای می‌شد که هیچ زیربنا و هیچ نامی نداشت
     * (کشورِ خالی). حالا هر جا مقیاس به سطح خیابان رسید، همان بافت و نام‌ها
     * کشیده می‌شود.
     */
    const detailZoom = streetScale > 260000;
    /** نقشه‌ی برداری شماتیک روی بوم است (نه نقشه‌ی واقعی) */
    let basemapFallback = basemapMode === 'vector';
    if (detailZoom) {
      if (basemapMode === 'tiles') {
        /**
         * بافتِ شماتیک **زیر** کاشی‌ها (۲٫۰٫۴). بسته‌ی محلی همه‌ی شهر را
         * پوشش نمی‌دهد؛ پیش‌تر جاهای بی‌کاشی یک کادرِ تیره با شبکه‌ی محو
         * می‌شد و نقشه «سوراخ» داشت. حالا آن جاها بافتِ شماتیک با نام‌هایش
         * را نشان می‌دهد و کاشی‌ها رویش می‌نشینند.
         */
        drawVectorBasemap(ctx, {
          camera,
          pal: scenePal,
          width: STAGE_W,
          height: STAGE_H,
          scale: streetScale,
          alpha,
          accent,
          avoid: MAP_LABEL_ZONES,
          cityId: cityHere,
          avoidPoints: markerSpots,
        });
        const tileDrawn = this.drawStreetBase(camera, scenePal, alpha, true);
        /**
         * روی کاشیِ واقعی هیچ نامِ ساختگی نمی‌نویسیم (۲٫۰٫۳).
         * ایراد واقعی: نام‌های تولیدی (که برای بافتِ برداری ساخته شده بودند)
         * روی عکسِ واقعی خیابان‌ها می‌نشستند و خیابان را به نام غلط می‌خواندند.
         * نام‌ها روی کاشی، همان نام‌های خودِ نقشه است.
         *
         * اگر هم هیچ کاشی‌ای نرسید (اینترنت بسته و شهر در بسته‌ی محلی نبود)،
         * خودکار به بافتِ برداری می‌افتیم تا نقشه خالی نماند؛ آن بافت با نشانِ
         * «شماتیک» مشخص می‌شود.
         */
        if (tileDrawn === 0 && this.tileMissFrames > 40) {
          // هیچ کاشی‌ای نرسید: همان بافتِ زیرین نقشه است، فقط برچسب می‌خورد
          basemapFallback = true;
        }
      } else {
        drawVectorBasemap(ctx, {
          camera,
          pal: scenePal,
          width: STAGE_W,
          height: STAGE_H,
          scale: streetScale,
          alpha,
          accent,
          avoid: MAP_LABEL_ZONES,
          cityId: cityHere,
          avoidPoints: markerSpots,
        });
      }
      /**
       * نام محله/میدان/خیابان در نمای شهر (۲٫۰٫۳).
       * کاشیِ OSM تا زوم ۱۳ نام معبر ندارد و بافتِ شماتیک هم از این نما
       * بی‌نام بود؛ پس کاربر فقط نام شهرها را می‌دید. این لایه همان بازه را
       * با نام‌های بومیِ همان شهر پر می‌کند (پایدار، با هاله‌ی خوانا).
       */
      drawCityNameChips(ctx, {
        camera,
        pal: scenePal,
        width: STAGE_W,
        height: STAGE_H,
        scale: streetScale,
        alpha,
        accent,
        /**
         * کادرهای پرهیز، دقیقاً همان چیزهایی که روی بوم نوشته دارند: کارت
         * مسیر، سرصفحه، نوار بالا-چپ و (اگر باشد) نوار زیرنویس. اگر همان
         * `MAP_LABEL_ZONES` کامل داده شود، نوار پایینِ ۲۳۲پیکسلی تمام عرض
         * را می‌بندد و در قاب ۱۶:۹ فقط یکی-دو نام جا می‌شد (۲٫۰٫۴).
         */
        avoid: [
          { x: STAGE_W - 560, y: 216, w: 520, h: 274 },
          { x: STAGE_W - 620, y: 0, w: 620, h: 208 },
          { x: 0, y: 0, w: 330, h: 200 },
          ...(scene.subtitle ? [{ x: 0, y: STAGE_H - 150, w: STAGE_W, h: 150 }] : []),
        ],
        cityId: cityHere,
        avoidPoints: markerSpots,
        lightBase: basemapMode === 'tiles' && !basemapFallback ? this.mapIsLight : false,
      });
      this.drawCityAnchor(cityHere, camera, scenePal, alpha, [fromPoint, toPoint]);
      if (basemapFallback) {
        // صادقانه: این بافت ساخته شده است و نقشه‌ی واقعی نیست (۲٫۰٫۳)
        ctx.save();
        ctx.globalAlpha *= alpha * 0.75;
        drawText(ctx, `شماتیک آفلاین — کاشیِ «${activeSourceLabel(pal.dark)}» نرسید؛ نقشه‌ی واقعی نیست`, 64, 176, {
          size: 12.5,
          weight: 400,
          color: scenePal.inkFaint,
          align: 'left',
          baseline: 'bottom',
          maxWidth: 300,
        });
        ctx.restore();
      }
      // در نمای نزدیک هم نام شهرهای اطراف می‌آید (۲٫۰٫۱): روی بافت خیابان
      // فقط نام معابر/محله کافی نیست و بی‌نام می‌شود که «کجا» را نشان نمی‌دهد.
      /**
       * شهرِ خودِ صحنه هم برچسب می‌گیرد (۲٫۰٫۲). قبلاً مبدأ/مقصد از فهرست
       * بیرون گذاشته می‌شدند و روی نمای نزدیک هیچ نامی از شهری که کاربر
       * در آن است دیده نمی‌شد؛ نامِ تکراری کنار نشانگر هم با فاصله‌ی امن
       * حذف می‌شود.
       */
      this.drawCityLabels(camera, scenePal, new Set(), alpha, [fromPoint, toPoint]);
    } else {
      this.drawGraticule(camera, scenePal);
      const highlight = scene.map.showProvinces
        ? this.highlightedProvinces(scene, route)
        : new Set<string>();
      this.drawProvinces(camera, scenePal, highlight, alpha, true);
      this.drawCityLabels(camera, scenePal, new Set(), alpha, [fromPoint, toPoint]);
    }
    this.drawRoute(route, camera, progress, scenePal, alpha, scene.map.showFullRoute, {
      line: scene.map.routeLine,
      width: scene.map.routeWidth,
      arrow: scene.map.routeArrow,
    });
    const reserved: Rect[] = [
      { x: STAGE_W - 530, y: 236, w: 430, h: 232 },
      { x: 200, y: STAGE_H - 220, w: 1200, h: 200 },
      { x: 60, y: STAGE_H - 110, w: 300, h: 90 },
    ];

    // اگر مبدأ از کادر بیرون رفته، برچسبش را نمایش نده
    const fromScreen = this.projectToScreen(fromPoint, camera);
    const fromVisible =
      fromScreen.x > 30 &&
      fromScreen.x < STAGE_W - 30 &&
      fromScreen.y > 100 &&
      fromScreen.y < STAGE_H - 40;

    // نواحی‌ای که کارت توقف نباید زیرشان بیفتد: عنوان صحنه (بالا-راست)،
    // نشان برند و شماره/ساعت (بالا-چپ). کارت اطلاعات مسیر از قبل در reserved هست.
    reserved.push(
      { x: STAGE_W - 700, y: 40, w: 660, h: 168 },
      { x: 40, y: 40, w: 220, h: 90 },
    );
    // کارت‌های توقف پیش از برچسب مبدأ/مقصد رسم می‌شوند تا جای برچسب‌ها با
    // احتساب کارت‌ها انتخاب شود و هیچ برچسبی زیر کارت پنهان نماند.
    this.drawCallouts(scene, route, local, scenePal, alpha, projectData, reserved);
    this.drawEndpoint(
      fromPoint,
      camera,
      fromName,
      'مبدأ',
      scenePal,
      alpha,
      'origin',
      false,
      local,
      reserved,
      !fromVisible,
    );
    const arrived = progress > 0.985;
    this.drawEndpoint(
      toPoint,
      camera,
      toName,
      arrived ? 'رسیدیم' : 'مقصد',
      scenePal,
      alpha,
      'destination',
      arrived,
      local,
      reserved,
    );
    this.drawMarker(route, camera, progress, scenePal, alpha, local);
    this.drawScaleBar(camera, scenePal, alpha);

    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: 620 });

    // کارت اطلاعات مسیر
    const facts = mapFacts(scene, route.km);
    const panelX = STAGE_W - 486;
    const panelY = 248;
    const panelW = 382;
    const panelH = 212;
    ctx.save();
    ctx.globalAlpha *= alpha;
    // کارت اطلاعات مسیر هم از گوشه‌ی بالا-راست خودش بزرگ می‌شود
    ctx.translate(panelX + panelW, panelY);
    ctx.scale(this.uiScale, this.uiScale);
    ctx.translate(-(panelX + panelW), -panelY);
    ctx.shadowColor = pal.shadow;
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    drawPill(
      ctx,
      panelX,
      panelY,
      panelW,
      panelH,
      pal.panelStrong,
      pal.border,
      18,
    );
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const innerRight = panelX + panelW - 26;
    drawText(ctx, 'مسیر عملیاتی', innerRight, panelY + 34, {
      size: 14,
      weight: 700,
      color: pal.accent,
    });
    drawText(ctx, `${fromName} → ${toName}`, innerRight, panelY + 64, {
      size: 20,
      weight: 700,
      color: pal.ink,
      maxWidth: panelW - 52,
    });

    // خط سیر پیشرفت
    const barY = panelY + 82;
    const barW = panelW - 52;
    rr(ctx, innerRight - barW, barY, barW, 5, 3);
    ctx.fillStyle = hexToRgba(pal.ink, 0.12);
    ctx.fill();
    const filled = Math.max(6, barW * progress);
    rr(ctx, innerRight - filled, barY, filled, 5, 3);
    ctx.fillStyle = pal.accent;
    ctx.fill();

    // درصد پیشرفت، کنار نوار
    drawText(ctx, `${toFa(Math.round(progress * 100))}٪`, innerRight - barW, barY - 10, {
      size: 12,
      weight: 600,
      color: pal.accent,
      align: 'left',
      rtl: false,
    });

    const rowY = panelY + 122;
    const columns: Array<{ label: string; value: string }> = [
      { label: 'مسافت', value: `${faNumber(facts.km)} کیلومتر` },
      { label: 'پیموده‌شده', value: `${faNumber(facts.km * progress)} کیلومتر` },
      { label: 'زمان تقریبی', value: facts.time },
    ];
    columns.forEach((column, i) => {
      const rowOffset = rowY + i * 27;
      drawText(ctx, column.label, innerRight, rowOffset, {
        size: 13.5,
        weight: 500,
        color: pal.inkFaint,
      });
      drawText(ctx, column.value, panelX + 26, rowOffset, {
        size: 14.5,
        weight: 600,
        color: pal.ink,
        align: 'left',
      });
    });

    // آیکن نوع سفر
    drawModeIcon(ctx, panelX + 40, panelY + 36, scene.map.mode, pal.accent);
    drawText(ctx, MODE_GLYPH[scene.map.mode], panelX + 62, panelY + 40, {
      size: 12.5,
      weight: 600,
      color: pal.inkDim,
      align: 'left',
    });

    // منبع هندسه‌ی مسیر: جاده‌ی واقعی، ریل تقریبی یا شماتیک
    const schematic = scene.map.routeMode === 'arc';
    const hasGeometry = !schematic && snapshot.status === 'ready' && !!snapshot.geometry;
    let badge: string;
    let real = false;
    if (scene.map.mode === 'air') {
      badge = 'مسیر هوایی · خط مستقیم';
    } else if (schematic) {
      badge = 'مسیر شماتیک (قوس)';
    } else if (hasGeometry) {
      real = true;
      const source = routeProviderShort(snapshot.geometry);
      badge =
        scene.map.mode === 'rail'
          ? `مسیر ریلی تقریبی · روی شبکه‌ی راه (${source})`
          : `مسیر واقعی جاده · ${source}`;
    } else if (snapshot.status === 'loading') {
      badge = 'در حال دریافت مسیر واقعی…';
    } else if (snapshot.status === 'error') {
      badge = 'مسیر تقریبی · بدون اتصال به سرویس مسیریابی';
    } else {
      badge = 'مسیر تقریبی';
    }
    ctx.font = '600 12.5px Vazirmatn, system-ui, sans-serif';
    const textWidth = ctx.measureText(badge).width;
    const badgeW = Math.min(panelW, textWidth + 30);
    const badgeH = 26;
    const badgeX = panelX + panelW - badgeW;
    const badgeY = panelY + panelH + 16;
    drawPill(ctx, badgeX, badgeY, badgeW, badgeH, pal.panel, pal.border, 13);
    drawText(ctx, badge, badgeX + badgeW - 15, badgeY + 18, {
      size: 12.5,
      weight: 600,
      color: real ? pal.accent : pal.inkFaint,
      align: 'right',
      maxWidth: badgeW - 30,
    });
    ctx.restore();
  }

  /* ---------------- نقشه‌ی خیابانی ---------------- */

  /** تبدیل طول جغرافیایی/عرض جغرافیایی به مختصات جهان (Web Mercator) */
  private static mercator(lon: number, lat: number): Pt {
    const clamped = Math.max(-84, Math.min(84, lat));
    const rad = (clamped * Math.PI) / 180;
    return { x: (lon + 180) / 360, y: 0.5 - Math.log((1 + Math.sin(rad)) / (1 - Math.sin(rad))) / (4 * Math.PI) };
  }

  private static inverseMercator(y: number): number {
    return (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
  }

  /** گام مناسب برای خطوط شبکه (۱، ۲، ۵ و توان‌های ده‌تایی) */
  private static niceStep(target: number): number {
    const pow = Math.pow(10, Math.floor(Math.log10(Math.max(target, 1e-6))));
    for (const factor of [1, 2, 5, 10]) {
      if (pow * factor >= target) return pow * factor;
    }
    return pow * 10;
  }

  /**
   * نقشه‌ی داخلی (بدون هیچ کاشی): شبکه‌ی طول/عرض جغرافیایی با گام هوشمند،
   * برچسب درجه‌ها در لبه‌ها و زمینه‌ی تیره‌ی هم‌خوان با تم. مسیر و نشانگرها
   * بعد از این لایه رسم می‌شوند.
   */
  private drawInternalBasemap(
    camera: Camera,
    pal: Palette,
    left: number,
    top: number,
    right: number,
    bottom: number,
    scale: number,
  ): void {
    const ctx = this.ctx;
    // سطحِ نقشه‌ی داخلی همیشه خاکستریِ خنثی است؛ هرگز گرادیان یا رنگ تم
    // (کرم/قهوه‌ای) روی کادر نقشه نمی‌نشیند تا مثل «لایه‌ی رنگی» دیده نشود.
    ctx.fillStyle = pal.mapBase;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // گام شبکه: حدود ۱۱۰ پیکسل فاصله‌ی خطوط
    const targetDeg = (110 / scale) * 360;
    const step = StageRenderer.niceStep(targetDeg);
    const minLon = left * 360 - 180;
    const maxLon = right * 360 - 180;
    const minLat = StageRenderer.inverseMercator(bottom);
    const maxLat = StageRenderer.inverseMercator(top);

    ctx.lineCap = 'butt';
    const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
    const label = (value: number) => {
      const text = value.toFixed(decimals).replace('-', '−');
      return `${text}°`;
    };

    // نصف‌النهارها
    const lonStart = Math.ceil(minLon / step) * step;
    for (let lon = lonStart; lon <= maxLon; lon += step) {
      const x = ((lon + 180) / 360 - camera.x) * scale + STAGE_W / 2;
      if (x < -2 || x > STAGE_W + 2) continue;
      const major = Math.abs(Math.round(lon / step) % 5) === 0;
      ctx.strokeStyle = hexToRgba(pal.ink, major ? 0.14 : 0.06);
      ctx.lineWidth = major ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, STAGE_H);
      ctx.stroke();
      drawText(ctx, label(lon), x + 5, 18, {
        size: 10,
        weight: 500,
        color: pal.inkFaint,
        align: 'left',
        rtl: false,
      });
    }

    // مدارها
    const latStart = Math.ceil(minLat / step) * step;
    for (let lat = latStart; lat <= maxLat; lat += step) {
      const point = StageRenderer.mercator(0, lat);
      const y = (point.y - camera.y) * scale + STAGE_H / 2;
      if (y < -2 || y > STAGE_H + 2) continue;
      const major = Math.abs(Math.round(lat / step) % 5) === 0;
      ctx.strokeStyle = hexToRgba(pal.ink, major ? 0.14 : 0.06);
      ctx.lineWidth = major ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(STAGE_W, y);
      ctx.stroke();
      drawText(ctx, label(lat), 26, y - 6, {
        size: 10,
        weight: 500,
        color: pal.inkFaint,
        align: 'left',
        rtl: false,
      });
    }

    // می‌گوید کدام منبع کاشی نیامده تا کاربر بداند کدام را عوض کند
    drawText(ctx, `نقشه‌ی داخلی — کاشیِ «${activeSourceLabel()}» نرسید`, STAGE_W - 26, STAGE_H - 44, {
      size: 12,
      weight: 600,
      color: pal.inkFaint,
      align: 'right',
    });
  }


  /** کاشی‌های نقشه‌ی خیابانی؛ اگر تصویری نرسیده باشد، جای آن را خالی می‌گذارد */
  /**
   * کاشی‌های خیابان. با `underlay` هیچ پس‌زمینه‌ای نمی‌کشد، چون قرار است
   * بافتِ شماتیک از پیش زیرش کشیده شده باشد (۲٫۰٫۴): جاهایی که کاشی نداریم
   * (بیرون از بسته‌ی محلی و بی‌اینترنت) نقشه‌ی شماتیک با نام‌هایش می‌ماند،
   * نه یک کادرِ تیره‌ی خالی.
   */
  private drawStreetBase(camera: Camera, pal: Palette, alpha: number, underlay = false): number {
    const ctx = this.ctx;
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    /**
     * سقف زومِ کاشی (از ۲٫۰٫۳): اگر بسته‌ی محلی بارگذاری شده باشد، از همان
     * فریم اول نزدیک‌ترین زومِ موجودِ بسته خواسته می‌شود؛ پیش‌تر تا ۳۰ فریم
     * خالی می‌ماند و بعد حلقه‌ی افتادن زوم تازه کاشی محلی را می‌آورد.
     */
    const bundleZoom = bundleMaxZoom();
    const tileMax = bundleZoom
      ? Math.min(activeSourceMaxZoom(pal.dark), bundleZoom + 1)
      : activeSourceMaxZoom(pal.dark);
    const baseZ = tileZoomForScale(scale, tileMax);
    const worldPerPx = 1 / scale;
    const left = camera.x - (STAGE_W / 2) * worldPerPx;
    const top = camera.y - (STAGE_H / 2) * worldPerPx;
    const right = camera.x + (STAGE_W / 2) * worldPerPx;
    const bottom = camera.y + (STAGE_H / 2) * worldPerPx;
    /**
     * انتخاب «سطحِ آماده» (۲٫۰٫۹) — درمانِ ترکیبِ نقشه‌ی کاشی و شماتیک.
     *
     * ایراد کاربر: وسطِ زوم، بخشی از کادر کاشیِ سطحِ تازه بود و بخشی هنوز
     * کاشیِ سطحِ پایین‌تر (یا بافتِ شماتیک)؛ نتیجه یک تابلوی تکه‌تکه. حالا اول
     * کاشی‌های سطحِ خواسته‌شده شمرده می‌شوند؛ اگر کمتر از ۷۰٪ آماده باشد، همان
     * فریم با یک سطح پایین‌ترِ تقریباً کامل کشیده می‌شود. یعنی هر فریم یا همه
     * کاشی است یا همه والدِ بزرگ‌شده — نه ترکیب.
     */
    type LevelPlan = {
      z: number;
      max: number;
      tileWorld: number;
      cells: Array<{ tx: number; ty: number; image: HTMLImageElement | null }>;
      ratio: number;
    };
    const planLevel = (level: number, sideEffects: boolean): LevelPlan => {
      const lz = Math.max(2, Math.min(19, Math.round(level)));
      const max = Math.pow(2, lz);
      const tileWorld = 1 / max;
      const x0 = Math.floor(left / tileWorld);
      const x1 = Math.floor(right / tileWorld);
      const y0 = Math.max(0, Math.floor(top / tileWorld));
      const y1 = Math.min(max - 1, Math.floor(bottom / tileWorld));
      /**
       * «حلقهٔ پیش‌دست» (۲٫۰٫۴۷): کاشی‌های کمی بیرون از کادر هم درخواست
       * می‌شوند تا وقتی دوربین به آن‌ها می‌رسد آماده باشند. بدونِ این، ورودِ
       * دوربین به ناحیهٔ تازه چند فریم کاشیِ والدِ تار نشان می‌داد و بعد تیز
       * می‌شد — همان «پرش» در بعضی نقطه‌های مسیر. این حلقه فقط درخواست
       * می‌کند؛ در شمارشِ آمادگی و در کشیدن حساب نمی‌شود تا سطح نپرد.
       */
      const ringX = Math.max(1, Math.round((x1 - x0 + 1) * 0.3));
      const ringY = Math.max(1, Math.round((y1 - y0 + 1) * 0.3));
      const cells: LevelPlan['cells'] = [];
      let ready = 0;
      for (let tx = x0; tx <= x1; tx += 1) {
        const wrapped = ((tx % max) + max) % max;
        for (let ty = y0; ty <= y1; ty += 1) {
          let image: HTMLImageElement | null;
          if (sideEffects) {
            image =
              this.tileMode === 'plain'
                ? tileCache.getStagePreview(lz, wrapped, ty, pal.dark)
                : tileCache.getStage(lz, wrapped, ty, pal.dark);
          } else {
            image = tileCache.peek(lz, wrapped, ty, pal.dark, this.tileMode);
          }
          if (image) ready += 1;
          cells.push({ tx, ty, image });
        }
      }
      /** درخواستِ بی‌اثر روی حلقهٔ بیرونی (فقط گرم‌کردن، بدونِ شمارش) */
      if (sideEffects) {
        for (let tx = x0 - ringX; tx <= x1 + ringX; tx += 1) {
          const wrapped = ((tx % max) + max) % max;
          for (let ty = y0 - ringY; ty <= y1 + ringY; ty += 1) {
            const insideX = tx >= x0 && tx <= x1;
            const insideY = ty >= y0 && ty <= y1;
            if (insideX && insideY) continue;
            if (ty < 0 || ty >= max) continue;
            if (this.tileMode === 'plain') tileCache.getStagePreview(lz, wrapped, ty, pal.dark);
            else tileCache.getStage(lz, wrapped, ty, pal.dark);
          }
        }
      }
      const total = cells.length || 1;
      return { z: lz, max, tileWorld, cells, ratio: ready / total };
    };
    /** نسبتِ کاشی‌های آماده که «کافی» شمرده می‌شود */
    const READY_RATIO = 0.7;
    /** آستانهٔ نگه‌داشتنِ سطحِ فعلی (پایین‌تر، چون هر کاشیِ نرسیده با والد پر می‌شود) */
    const KEEP_RATIO = 0.45;
    const wanted = Math.max(2, baseZ - this.tileZoomDrop);
    /**
     * انتخابِ سطح (۲٫۰٫۴۵): با هیسترزیس، تا نقشه حینِ حرکتِ دوربین «نپرد».
     *
     * ۱) **سطحِ فعلی نگه داشته می‌شود** تا وقتی دستِ‌کم ۴۵٪ کاشی‌هایش آماده
     *    باشد؛ بقیهٔ خانه‌ها با کاشیِ والدِ بزرگ‌شده پر می‌شوند (پرش ندارد).
     * ۲) اگر سطحِ فعلی افت کرد، عمیق‌ترین سطحِ «کافی» (۷۰٪) انتخاب می‌شود.
     * ۳) اگر هیچ سطحی به ۷۰٪ نرسید، **بهترین سطحِ موجود** (بیشترین آمادگی)
     *    کشیده می‌شود؛ پیش‌تر در این حالت هیچ کاشی‌ای کشیده نمی‌شد و برای یک
     *    فریم بافتِ شماتیک بیرون می‌زد — همان «پرش» در بعضی نقطه‌های مسیر.
     * ۴) سطحِ خواسته‌شده و دو پله پایین‌ترش همیشه درخواست می‌شوند.
     */
    const deepest = Math.max(2, wanted - 5);
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const stickyZ = this.tileStickyZ;
    let pick: LevelPlan | null = null;
    // ۱) سطحِ فعلی تا وقتی ≥۴۵٪ آماده است نگه داشته می‌شود
    if (stickyZ !== null && stickyZ >= deepest && stickyZ <= wanted + 1) {
      const plan = planLevel(stickyZ, false);
      if (plan.ratio >= KEEP_RATIO) pick = plan;
    }
    /**
     * ۲) ارتقا به سطحِ تیزتر فقط وقتی آن سطح تقریباً کامل است و دستِ‌کم ۰٫۷
     * ثانیه از تعویضِ قبلی گذشته؛ همین قاعده جلوی «تیز/تار شدنِ پشتِ سرِ هم»
     * در طولِ مسیر را می‌گیرد.
     */
    if (pick && stickyZ !== null && wanted > stickyZ && nowMs - this.tileStickyAt > 700) {
      const plan = planLevel(Math.min(wanted, stickyZ + 1), false);
      if (plan.ratio >= 0.97) pick = plan;
    }
    if (!pick) {
      for (let lz = wanted; lz >= deepest; lz -= 1) {
        const plan = planLevel(lz, false);
        if (plan.ratio >= READY_RATIO) {
          pick = plan;
          break;
        }
      }
    }
    if (!pick) {
      // هیچ سطحی «کافی» نیست: بی‌کاشی‌ترین حالت را انتخاب نکن؛ بهترین را بکش
      let best: LevelPlan | null = null;
      for (let lz = wanted; lz >= deepest; lz -= 1) {
        const plan = planLevel(lz, false);
        if (plan.ratio > 0 && (!best || plan.ratio > best.ratio)) best = plan;
      }
      pick = best;
    }
    if (pick && pick.z !== this.tileStickyZ) {
      this.tileStickyZ = pick.z;
      this.tileStickyAt = nowMs;
    }
    // بارگذاریِ سطحِ هدف و دو پله پایین‌تر: هم تا اگر هدف در بسته نبود والد
    // بیاید، هم سطحِ پشتیبان در زومِ سریع آماده باشد (۲٫۰٫۹).
    planLevel(wanted, true);
    if (wanted - 1 >= 2) planLevel(wanted - 1, true);
    if (wanted - 2 >= 2) planLevel(wanted - 2, true);
    const chosen = pick ? planLevel(pick.z, true) : planLevel(wanted, true);
    /**
     * خانه‌های نرسیده با والد پر می‌شوند؛ پس کشیدنِ سطحِ نیمه‌آماده بهتر از
     * خالی گذاشتن است. فقط اگر هیچ سطحی هیچ کاشی‌ای ندارد چیزی کشیده نمی‌شود.
     */
    const drawCells: LevelPlan['cells'] = pick ? chosen.cells : [];
    const z = chosen.z;
    const max = chosen.max;
    const tileWorld = chosen.tileWorld;
    const tileScreen = tileWorld * scale;

    ctx.save();
    ctx.globalAlpha *= alpha;
    if (!underlay) {
      // پیش از رسیدن کاشی‌ها هرگز رنگ تم (که ممکن است قهوه‌ای/کرم باشد) روی
      // کادر نقشه نمی‌نشیند؛ یک خاکستریِ خنثی مثل «نقشه‌ی در حال بارگذاری».
      ctx.fillStyle = pal.mapBase;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      // بلوک‌های شهری؛ پیش از رسیدن کاشی‌ها پس‌زمینه را پر می‌کنند
      const gridGap = Math.max(64, Math.min(220, tileScreen / 4));
      const offX = ((camera.x * scale) % gridGap + gridGap) % gridGap;
      const offY = ((camera.y * scale) % gridGap + gridGap) % gridGap;
      ctx.fillStyle = hexToRgba(pal.ink, 0.025);
      for (let x = -offX; x < STAGE_W; x += gridGap) {
        for (let y = -offY; y < STAGE_H; y += gridGap) {
          ctx.fillRect(x + 6, y + 6, gridGap - 12, gridGap - 12);
        }
      }
    }
    let drawn = 0;
    /**
     * از ۲٫۰٫۳۸ کاشی‌ها همیشه «خام» کشیده می‌شوند: نقشهٔ اصلی با رنگِ خودِ
     * سرویس. فیلترِ هم‌رنگِ تم و بازرنگِ دوتُنی حذف شد (خواستهٔ کاربر).
     */
    this.mapIsLight = false;
    for (const cell of drawCells) {
      const { tx, ty, image } = cell;
      const wrapped = ((tx % max) + max) % max;
      {
        const sx = (tx * tileWorld - camera.x) * scale + STAGE_W / 2;
        const sy = (ty * tileWorld - camera.y) * scale + STAGE_H / 2;
        if (image) {
          drawMapTile(ctx, image, sx, sy, tileScreen + 0.7);
          drawn += 1;
        } else {
          /**
           * کاشیِ این زوم هنوز نرسیده (از ۱٫۹۹٫۱۵): پیش‌تر خانه خالی می‌ماند و
           * در پخشِ زوم خیابانی، نقشه تکه‌تکه/خالی دیده می‌شد. حالا کاشیِ
           * سطح بالاتر (z-1 و z-2) با همان کش و همان ظاهر، بزرگ‌شده کشیده
           * می‌شود تا تا رسیدن کاشی دقیق، نقشه‌ی واقعی دیده شود.
           */
          let filled = false;
          for (let step = 1; step <= 4 && !filled; step += 1) {
            const level = z - step;
            if (level < 2) break;
            const factor = Math.pow(2, step);
            const pmax = max / factor;
            const px = Math.floor(wrapped / factor);
            const py = Math.floor(ty / factor);
            const parent =
              this.tileMode === 'plain'
                ? tileCache.getStagePreview(level, px, py, pal.dark)
                : tileCache.getStage(level, px, py, pal.dark);
            if (!parent) continue;
            const psx = (px / pmax - camera.x) * scale + STAGE_W / 2;
            const psy = (py / pmax - camera.y) * scale + STAGE_H / 2;
            drawMapTile(ctx, parent, psx, psy, tileScreen * factor + 0.7);
            filled = true;
            /**
             * اصل ۲٫۰٫۳: کاشیِ والد هم «کاشیِ کشیده‌شده» است.
             * باگ قدیمی: اینجا شمارنده بالا نمی‌رفت، پس `drawn` صفر می‌ماند و
             * `drawInternalBasemap` روی کاشیِ واقعی کشیده می‌شد؛ نتیجه در زوم
             * خیابانی: فقط شبکه‌ی مختصات، بدون هیچ خیابانی. همان چیزی که
             * کاربر «نقشه‌ی ساختگی» می‌دید.
             */
            drawn += 1;
          }
          if (!filled && !underlay) {
            ctx.fillStyle = hexToRgba(pal.ink, 0.035);
            ctx.fillRect(sx, sy, tileScreen, tileScreen);
          }
        }
      }
    }
    // هیچ پوششی روی نقشه نمی‌نشیند؛ نقشه با همان رنگ اصلی سرویس دیده می‌شود.
    // اگر منبع روشن باشد، متن صحنه با مرکب تیره نوشته می‌شود تا خوانا بماند.
    this.mapIsLight = drawn > 0 && !activeSourceIsDarkBase(pal.dark);
    const labelAlpha = ctx.globalAlpha;
    if (drawn && activeSourceHasOverlay(pal.dark)) {
      const labelMode: TileMode = this.tileMode;
      for (const cell of drawCells) {
        const wrapped = ((cell.tx % max) + max) % max;
        const label = tileCache.getLabels(z, wrapped, cell.ty, pal.dark, labelMode);
        if (!label) continue;
        const sx = (cell.tx * tileWorld - camera.x) * scale + STAGE_W / 2;
        const sy = (cell.ty * tileWorld - camera.y) * scale + STAGE_H / 2;
        drawMapTile(ctx, label, sx, sy, tileScreen + 0.7);
      }
    }
    ctx.globalAlpha = labelAlpha;

    // اگر چند ثانیه پیاپی هیچ کاشی‌ای نرسید، منبع فعال خودکار کنار گذاشته
    // می‌شود تا منبع بعدی (که ممکن است ۴۰۳ ندهد) امتحان شود.
    if (drawn > 0) {
      this.emptyTileFrames = 0;
      this.tileZoomDrop = 0;
    } else {
      this.emptyTileFrames += 1;
      if (this.emptyTileFrames % 12 === 0 && this.tileZoomDrop < 4) {
        this.tileZoomDrop += 1;
        tileCache.resetFailed();
      }
      // فقط وقتی واقعاً خطا داشته‌ایم (نه وقتی کاشی‌ها هنوز در صف‌اند)
      const failed = tileCache.stats(this.tileMode).failed;
      if (this.emptyTileFrames === 180 && failed > 0) {
        const name = activeSourceName(pal.dark);
        if (name) {
          setBlockedSources([...getBlockedSources(), name]);
          tileCache.resetFailed();
        }
      }
    }

    // هیچ کاشی‌ای نرسیده (اینترنت قطع/فیلتر): نقشه‌ی داخلی رسم می‌شود؛
    // نه شبکه‌ی سبز تزئینی، بلکه شبکه‌ی جغرافیایی واقعی (طول و عرض) با همان
    // زبان بصری نقشه‌ی کشور: زمینه‌ی تیره، خطوط محو، برچسب‌های کم‌رنگ.
    if (drawn > 0) this.tileMissFrames = 0;
    else this.tileMissFrames += 1;
    if (!drawn && !underlay) {
      this.drawInternalBasemap(camera, pal, left, top, right, bottom, scale);
    }
    /**
     * نسبت‌دادن منبع (۲٫۰٫۳): این بلوک پس از `return` افتاده بود و هرگز اجرا
     * نمی‌شد؛ حالا پیش از بازگرداندن، با مرکبِ خوانا روی نقشه‌ی روشن نوشته
     * می‌شود (شرط استفاده از کاشی، لازمهٔ مجوز OpenStreetMap است).
     */
    if (drawn) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      drawText(ctx, activeSourceAttribution(pal.dark) || '© OpenStreetMap', 26, STAGE_H - 22, {
        size: 10.5,
        weight: 500,
        color: this.mapInk(pal, 'faint'),
        align: 'left',
        rtl: false,
      });
      ctx.restore();
    }
    ctx.restore();
    return drawn;
  }

  /* ---------------- زوم روی محله ---------------- */

  /**
   * دوربینِ صحنه‌ی «زوم روی محله» در لحظه‌ی `local`؛ هم رندر و هم پیش‌بارگذاری
   * کاشی از همین تابع استفاده می‌کنند تا در پخش، زوم و کاشی‌ها یکی باشند.
   *
   * اصلاح ۲٫۰٫۸ — «زومِ یکنواخت»: پیش‌تر اندازه‌ی کادر (span) به‌صورت خطی بین
   * نمای شهر و سطح خیابان تغییر می‌کرد. چون بزرگ‌نماییِ دیده‌شده با *لگاریتم*
   * اندازه‌ی کادر متناسب است، خطی‌بودن یعنی تقریباً هیچ زومی تا نیمه‌ی راه و
   * بعد یک پرشِ تند در انتها: «اول آرام، بعد یک‌باره تند و جزئیات گم». حالا
   * بین دو اندازه در *فضای لگاریتمی* درون‌یابی می‌شود؛ یعنی در هر لحظه همان
   * تعداد «سطح زوم» طی می‌شود و سرعت زوم یکنواخت است.
   */
  /**
   * هندسهٔ مسیر درون‌محله‌ای در فضای جهان (۲٫۰٫۱۴).
   *
   * پیش‌تر مسیر فقط یک قوس شماتیک بین دو نقطه بود؛ کاربر درست می‌گفت «مسیر
   * حرکت باید مسیر واقعی باشد». اینجا همان سرویس مسیریابیِ صحنه‌های نقشه
   * (`routing.getPoints`) استفاده می‌شود: اگر هندسهٔ خیابانی آماده باشد،
   * نقطه‌به‌نقطه روی آن حرکت می‌کنیم؛ وگرنه خطِ مستقیم (نه قوس) می‌ماند تا
   * ادعای «مسیر واقعی» نباشد.
   */
  /**
   * نقطه‌های مسیر به ترتیب (۲٫۰٫۱۹): از نقطهٔ دوم (و سوم و …) تا آخر.
   * اگر پروژه فقط `toPoint` قدیمی داشته باشد، همان یک نقطه حساب می‌شود.
   */
  private focusRouteLegs(scene: FocusScene): Array<{
    label: string;
    point: { lat: number; lon: number };
    hold: number;
    card: string;
    mediaId: string | null;
    mode: 'card' | 'callout' | 'image';
    side: 'auto' | 'left' | 'right';
    size: number;
    anim: StopAnim;
    offsetX: number;
    offsetY: number;
    animIn: number;
    animOut: number;
    animSpeed: number;
    animOutMode: StopExitAnim;
    animOutSpeed: number;
  }> {
    const list = Array.isArray(scene.focus.waypoints)
      ? scene.focus.waypoints.filter((item) => item && item.point)
      : [];
    if (list.length) {
      return list.map((item, index) => ({
        label: (item.label ?? '').trim() || `نقطهٔ ${toFa(index + 2)}`,
        point: item.point,
        /**
         * تضمین توقف در خودِ رندرر (۲٫۰٫۲۱٫۱): وضعیتِ زندهٔ پنل از مسیرِ
         * نرمال‌سازی نمی‌گذرد، پس اگر نقطه‌ای متن/تصویر داشته باشد و `hold`
         * صفر مانده باشد، همان‌جا ۲٫۵ ثانیه ایستاده می‌شود. پیش‌تر این تضمین
         * فقط در بارگذاری پروژه بود و در ویرایشِ زنده اعمال نمی‌شد.
         */
        hold: (() => {
          /**
           * سقفِ توقف (۲٫۰٫۳۳): پیش‌تر مقدارِ نقطه به ۸ ثانیه بریده می‌شد،
           * درحالی‌که پنل از ۲٫۰٫۲۸ تا ۶۰ ثانیه اجازه می‌دهد و توقف‌های روی
           * مسیر (`routeStops`) هم سقفی نداشتند؛ نتیجه این بود که توقفِ
           * ۱۴ یا ۲۰ ثانیه‌ای نقطه هم فقط ۸ ثانیه اجرا می‌شد.
           */
          const requested = Math.min(60, Math.max(0, Number(item.hold ?? 0) || 0));
          if (requested > 0.02) {
            /** اگر انیمیشن در این مدت جا نشود، ایست کشیده می‌شود (۲٫۰٫۳۴) */
            return Math.min(
              60,
              stopHoldForAnim(
                requested,
                item.animIn,
                item.animOut,
                item.animSpeed,
                item.animOutSpeed,
              ),
            );
          }
          const wants = Boolean((item.card ?? '').trim() || item.mediaId);
          return wants ? 2.5 : 0;
        })(),
        card: (item.card ?? '').trim(),
        mediaId: item.mediaId ?? null,
        mode:
          item.mode === 'callout' || item.mode === 'image' ? item.mode : ('card' as const),
        side: item.side === 'left' || item.side === 'right' ? item.side : ('auto' as const),
        size: stopSize(item.size),
        anim: stopAnim(item.anim),
        offsetX: stopOffset(item.offsetX),
        offsetY: stopOffset(item.offsetY),
        animIn: stopAnimIn(item.animIn),
        animOut: stopAnimOut(item.animOut),
        animSpeed: stopAnimSpeed(item.animSpeed),
        animOutMode: stopExitMode(item.animOutMode),
        animOutSpeed: stopAnimOutSpeed(item.animOutSpeed),
      }));
    }
    if (scene.focus.toPoint) {
      return [
        {
          label: (scene.focus.toLabel ?? '').trim() || 'مقصد',
          point: scene.focus.toPoint,
          hold: 0,
          card: '',
          mediaId: null,
          mode: 'card' as const,
          side: 'auto' as const,
          size: 1,
          anim: 'fade' as const,
          offsetX: 0,
          offsetY: 0,
          animIn: 2.2,
          animOut: 1.2,
          animSpeed: 1,
          animOutMode: 'curtain' as const,
          animOutSpeed: 1,
        },
      ];
    }
    return [];
  }

  /** قوس شماتیک بین دو نقطه در فضای جهان (برای حالت «قوس شماتیک») */
  private focusArcPoints(a: Pt, b: Pt, steps = 24): Pt[] {
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const bend = distance * 0.16;
    const nx = distance > 0 ? -(b.y - a.y) / distance : 0;
    const ny = distance > 0 ? (b.x - a.x) / distance : 0;
    const ctrl = { x: (a.x + b.x) / 2 + nx * bend, y: (a.y + b.y) / 2 + ny * bend };
    const list: Pt[] = [];
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps;
      list.push({
        x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * ctrl.x + t * t * b.x,
        y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * ctrl.y + t * t * b.y,
      });
    }
    return list;
  }

  /**
   * مسیر کامل در فضای جهان (۲٫۰٫۱۹): مبدأ → نقطهٔ دوم → سوم → … → آخر.
   *
   * هر قطعه از سرویس مسیریابی گرفته می‌شود (اگر آماده باشد) و قطعه‌های آماده
   * به هم می‌چسبند؛ `marks` جای هر نقطه روی طول کل مسیر است تا توقف‌ها دقیقاً
   * روی همان نقطه بنشینند.
   */
  private focusRouteWorld(scene: FocusScene): {
    points: Pt[];
    cumulative: number[];
    total: number;
    real: boolean;
    km: number;
    marks: number[];
  } | null {
    const from = scene.focus.target;
    const legs = this.focusRouteLegs(scene);
    if (!from || !legs.length) return null;
    /**
     * حافظهٔ یک‌فریمی (۲٫۰٫۴۵): این متد در هر فریم ۳ تا ۴ بار صدا زده می‌شود
     * (دوربین، بوم، برچسب‌ها) و هر بار کلِ مسیر را از نو می‌ساخت. روی گوشی این
     * کار فریم را می‌انداخت و همان «پرش» را می‌ساخت. حالا در هر فریم یک بار
     * ساخته می‌شود؛ کلید شامل مختصات و حالتِ هندسه است، پس با تغییرِ پروژه یا
     * رسیدنِ هندسهٔ تازه خودش باطل می‌شود.
     */
    const cacheKey = JSON.stringify([
      scene.focus.routeGeometry ?? 'real',
      scene.focus.routeRoundTrip ? 1 : 0,
      from.lat,
      from.lon,
      legs.map((leg) => [leg.point.lat, leg.point.lon]),
    ]);
    if (this.routeCacheKey === cacheKey && this.routeCacheValue) return this.routeCacheValue;
    const useArc = scene.focus.routeGeometry === 'arc';
    const startWorld = project(from.lon, from.lat);
    let points: Pt[] = [startWorld];
    const legEnds: number[] = [];
    let km = 0;
    let allReal = !useArc;
    let cursor = { lat: from.lat, lon: from.lon };
    for (const leg of legs) {
      const endWorld = project(leg.point.lon, leg.point.lat);
      const snapshot = useArc ? null : routing.getPoints(cursor, leg.point, 'road');
      const geometry =
        snapshot?.geometry && Array.isArray(snapshot.geometry.points) && snapshot.geometry.points.length >= 2
          ? snapshot.geometry
          : null;
      if (geometry) {
        points = [...points, ...geometry.points.slice(1).map(([lon, lat]) => project(lon, lat))];
        km += geometry.km;
      } else {
        allReal = false;
        if (useArc) {
          points = [...points, ...this.focusArcPoints(points[points.length - 1], endWorld).slice(1)];
        } else {
          points = [...points, endWorld];
          const dLat = (cursor.lat - leg.point.lat) * 111_320;
          const dLon =
            (cursor.lon - leg.point.lon) *
            111_320 *
            Math.cos(((cursor.lat + leg.point.lat) / 2) * (Math.PI / 180));
          km += Math.hypot(dLat, dLon) / 1000;
        }
      }
      legEnds.push(points.length - 1);
      cursor = { lat: leg.point.lat, lon: leg.point.lon };
    }
    let marks = [...legEnds];
    /**
     * مسیر رفت‌وبرگشت (۲٫۰٫۱۶): همان مسیر تا مقصد و برگشت تا مبدأ؛ طول مسیر
     * دو برابر می‌شود و توقف‌ها فقط در مسیر رفت می‌مانند.
     */
    if (scene.focus.routeRoundTrip) {
      const back = [...points].reverse().slice(1);
      points = [...points, ...back];
      km *= 2;
    }
    const cumulative: number[] = [0];
    for (let index = 1; index < points.length; index += 1) {
      const step = Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
      cumulative.push(cumulative[index - 1] + step);
    }
    const total = cumulative[cumulative.length - 1] || 0;
    marks = marks.map((index) => cumulative[index] ?? total);
    const result = { points, cumulative, total, real: allReal, km, marks };
    this.routeCacheKey = cacheKey;
    this.routeCacheValue = result;
    return result;
  }

  /** نقطهٔ روی مسیر در نسبت `t` از طول مسیر */
  private focusRoutePoint(
    route: { points: Pt[]; cumulative: number[]; total: number },
    t: number,
  ): Pt {
    if (!route.points.length) return { x: 0, y: 0 };
    const goal = clamp(t) * route.total;
    let index = 0;
    while (index < route.cumulative.length - 2 && route.cumulative[index + 1] < goal) index += 1;
    const a = route.points[index];
    const b = route.points[index + 1] ?? a;
    const start = route.cumulative[index];
    const end = route.cumulative[index + 1] ?? start;
    const local = end > start ? clamp((goal - start) / (end - start)) : 0;
    return { x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local };
  }

  /**
   * ثانیهٔ وسطِ «توقف» یک نقطه/توقف روی مسیر (۲٫۰٫۲۱).
   *
   * پنل با این متد نمایش را مستقیم روی همان لحظه می‌برد، پس کاربر با یک کلیک
   * می‌بیند که توقف واقعاً هست و کارت/کالاوت/تصویر روی بوم می‌آید. عمداً از
   * بازهٔ زمانیِ یک توقف (۲٫۰٫۲۵): شروع و پایانِ ایستادن روی بوم.
   * پنل با آن «پخشِ ورودِ انیمیشن» را از کمی قبل از شروع اجرا می‌کند تا
   * ease-in-out واقعاً دیده شود (پیش‌تر نشانگر وسطِ توقف می‌نشست و کاربر
   * فقط فریمِ کاملِ کارت را می‌دید).
   */
  focusStopWindow(
    scene: FocusScene,
    kind: 'waypoint' | 'stop',
    index: number,
  ): { start: number; end: number; exit: number } | null {
    const route = this.focusRouteWorld(scene);
    const legsMeta = this.focusRouteLegs(scene);
    const marks = route?.marks ?? [];
    const totalWorld = route?.total ?? 0;
    let at: number | null = null;
    if (kind === 'waypoint') {
      const mark = marks[index];
      at =
        mark !== undefined && totalWorld > 0
          ? clamp(mark / totalWorld)
          : clamp((index + 1) / Math.max(1, legsMeta.length));
    } else {
      const stop = (scene.focus.routeStops ?? [])[index];
      if (!stop) return null;
      at = clamp(Number(stop.at) || 0);
    }
    if (at === null) return null;
    const meters = route && route.km > 0 ? route.km * 1000 : 0;
    const pace = focusPace({
      duration: scene.duration,
      meters,
      speed: scene.focus.routeSpeed ?? 1,
      zoomSpeed: scene.focus.zoomSpeed ?? 1,
      autoDuration: scene.focus.paceDuration === true,
    });
    const legCount = Math.max(1, legsMeta.length);
    const holds = sceneHolds(
      legsMeta.map((leg, item) => ({
        at:
          marks[item] !== undefined && totalWorld > 0
            ? clamp(marks[item] / totalWorld)
            : clamp((item + 1) / legCount),
        hold: leg.hold ?? 0,
      })),
      (scene.focus.routeStops ?? []).map((stop) => ({
        at: clamp(stop.at),
        hold: Math.min(
          60,
          stopHoldForAnim(
            Math.max(0, Number(stop.hold ?? 2)),
            stop.animIn,
            stop.animOut,
            stop.animSpeed,
            stop.animOutSpeed,
          ),
        ),
      })),
    );
    const plan = planStops({
      duration: scene.duration,
      zoomInEnd: Math.min(pace.zoomInEnd, Math.max(0.4, scene.duration * 0.65)),
      travelSeconds: pace.travelSeconds,
      holds,
    });
    let best = -1;
    for (let item = 0; item < plan.holds.length; item += 1) {
      const distance = Math.abs(plan.holds[item].at - at);
      if (distance > 0.03) continue;
      if (best < 0 || distance < Math.abs(plan.holds[best].at - at)) best = item;
    }
    if (best < 0) return null;
    const start = plan.starts[best];
    /**
     * پنجرهٔ خروج (۲٫۰٫۳۱): پنل با همین عدد دقیقاً همان لحظه‌ای را پخش می‌کند
     * که کارت شروع به بسته‌شدن می‌کند — همان فرمولِ رندرر (÷ ضریبِ سرعت).
     */
    const meta =
      kind === 'waypoint'
        ? legsMeta[index]
        : (scene.focus.routeStops ?? [])[index];
    const windows = stopAnimWindows(
      plan.holds[best].hold,
      meta?.animIn,
      meta?.animOut,
      meta?.animSpeed,
      meta?.animOutSpeed,
    );
    return { start, end: start + plan.holds[best].hold, exit: windows.exit };
  }

  /**
   * همان `focusRouteWorld`/`sceneHolds`/`planStops`ی استفاده می‌کند که
   * `focusCameraAt` به کار می‌برد تا عددِ پنل و پخش یکی باشند.
   */
  focusStopMoment(
    scene: FocusScene,
    kind: 'waypoint' | 'stop',
    index: number,
  ): number | null {
    const route = this.focusRouteWorld(scene);
    const legsMeta = this.focusRouteLegs(scene);
    const marks = route?.marks ?? [];
    const totalWorld = route?.total ?? 0;
    let at: number | null = null;
    if (kind === 'waypoint') {
      const mark = marks[index];
      at =
        mark !== undefined && totalWorld > 0
          ? clamp(mark / totalWorld)
          : clamp((index + 1) / Math.max(1, legsMeta.length));
    } else {
      const stop = (scene.focus.routeStops ?? [])[index];
      if (!stop) return null;
      at = clamp(Number(stop.at) || 0);
    }
    if (at === null) return null;
    const meters = route && route.km > 0 ? route.km * 1000 : 0;
    const pace = focusPace({
      duration: scene.duration,
      meters,
      speed: scene.focus.routeSpeed ?? 1,
      zoomSpeed: scene.focus.zoomSpeed ?? 1,
      autoDuration: scene.focus.paceDuration === true,
    });
    const legCount = Math.max(1, legsMeta.length);
    const holds = sceneHolds(
      legsMeta.map((leg, item) => ({
        at:
          marks[item] !== undefined && totalWorld > 0
            ? clamp(marks[item] / totalWorld)
            : clamp((item + 1) / legCount),
        hold: leg.hold ?? 0,
      })),
      (scene.focus.routeStops ?? []).map((stop) => ({
        at: clamp(stop.at),
        hold: Math.min(
          60,
          stopHoldForAnim(
            Math.max(0, Number(stop.hold ?? 2)),
            stop.animIn,
            stop.animOut,
            stop.animSpeed,
            stop.animOutSpeed,
          ),
        ),
      })),
    );
    const plan = planStops({
      duration: scene.duration,
      zoomInEnd: Math.min(pace.zoomInEnd, Math.max(0.4, scene.duration * 0.65)),
      travelSeconds: pace.travelSeconds,
      holds,
    });
    let best = -1;
    for (let item = 0; item < plan.holds.length; item += 1) {
      const distance = Math.abs(plan.holds[item].at - at);
      if (distance > 0.03) continue;
      if (best < 0 || distance < Math.abs(plan.holds[best].at - at)) best = item;
    }
    if (best < 0) return null;
    return plan.starts[best] + plan.holds[best].hold * 0.5;
  }

  private focusCameraAt(
    scene: FocusScene,
    local: number,
  ): {
    camera: Camera;
    center: Pt;
    toCenter: Pt | null;
    zoomEase: number;
    travel: number;
    /** توقفِ فعال: کارت/تصویر همان نقطه که الان نشان داده می‌شود (۲٫۰٫۱۹) */
    holding: {
      label: string;
      card: string;
      mediaId: string | null;
      mode: 'card' | 'callout' | 'image';
      side: 'auto' | 'left' | 'right';
      /** اندازهٔ نمایش ۰٫۶–۱٫۶ (۲٫۰٫۲۳) */
      size: number;
      /** انیمیشن ورود (۲٫۰٫۲۳) */
      anim: StopAnim;
      /** جابه‌جایی کادر (۲٫۰٫۲۵) */
      offsetX: number;
      offsetY: number;
      /** پنجره‌های انیمیشن — ثانیه (۲٫۰٫۲۹) */
      animIn: number;
      animOut: number;
      animSpeed: number;
      /** حالتِ خروج (۲٫۰٫۳۱) */
      animOutMode: StopExitAnim;
      /** ضریبِ سرعتِ خروج (۲٫۰٫۳۵) */
      animOutSpeed: number;
      /** مدتِ همین ایست به ثانیه (پس از مقیاسِ بودجهٔ صحنه) */
      holdSeconds: number;
      progress: number;
    } | null;
  } {
    const city = CITY_MAP[scene.focus.cityId] ?? CITIES[0];
    const target = scene.focus.target ?? { lat: city.lat, lon: city.lon };
    const center = project(target.lon, target.lat);
    const u = clamp(local / Math.max(scene.duration, 0.01));
    const startSpan = 0.075;
    const zoom = clampFocusZoom(scene.focus.zoom);
    // منحنی زوم: در ۸۰٪ به بعد به سطح خیابان می‌رسد (~۵۰۰ متر) و در ۱۰۰٪
    // حدود ۱۶۰ متر عرض کادر می‌شود؛ پیش‌تر همان ۸۰٪ حدود ۳ کیلومتر بود.
    /**
     * نگاشتِ نزدیک‌نمایی به اندازهٔ کادر: ایراد کاربر «زوم روی نقطهٔ
     * اول کامل انجام نمی‌شود و نما خیلی دور است». با نگاشتِ قبلی (توان ۳)
     * اسلایدر روی ۷۲٪ حدود ۲٫۱ کیلومتر می‌داد — نمای شهر، نه محله. با این
     * نگاشت ۷۲٪ حدود ۱٫۲ کیلومتر و ۱۰۰٪ حدود ۲۸۰ متر است.
     *
     * بالاتر از ۱۰۰٪ (۲٫۰٫۴۱): کاربر گفت «روی ۱۰۰ گذاشتیم ولی هنوز دور
     * است»، پس از ۱۰۰٪ به بعد هم کادر تنگ‌تر می‌شود — هر ۱۰٪ حدودِ ۲۵٪
     * نزدیک‌تر — تا ۱۶۰٪ که حدود ۵۰ متر عرض کادر است (یک ساختمان با حیاط).
     */
    const endSpan = focusEndSpan(zoom);
    const inset: Inset = { left: 150, right: 470, top: 205, bottom: 185 };
    const frame = (span: number, boxCenter: Pt): Camera => {
      const box: BBox = {
        minX: boxCenter.x - span / 2,
        minY: boxCenter.y - span / 2,
        maxX: boxCenter.x + span / 2,
        maxY: boxCenter.y + span / 2,
      };
      /**
       * سقفِ زومِ دوربین از ۱۸ به ۱۹ رفت (۲٫۰٫۴۱): با سقفِ ۱۸، هر کادرِ
       * تنگ‌تر از ~۷۶ متر به همان ۷۶ متر می‌چسبید و اسلایدر «نزدیک‌نمایی»
       * بالای ~۱۴۰٪ هیچ اثری روی بوم نداشت — همان «روی ۱۰۰ گذاشتیم ولی هنوز
       * دور است». با ۱۹، کادرِ ۵۰ متریِ ۱۶۰٪ واقعاً کشیده می‌شود.
       */
      return fitCamera(box, STAGE_W, STAGE_H, 0, 19, inset);
    };
    /** نقطه‌های مسیر به ترتیب (۲٫۰٫۱۹) — مقصد همان آخری است */
    const legs = this.focusRouteLegs(scene);
    const toPoint = legs.length ? legs[legs.length - 1].point : null;
    /**
     * صحنهٔ تک‌نقطه با «توقف نسبی» (۲٫۰٫۲۱٫۱): اگر نقطهٔ دومی انتخاب نشده
     * باشد، پیش‌تر هیچ مسیری نبود و توقف هم هرگز اجرا نمی‌شد. حالا روی همان
     * مبدأ توقف اجرا می‌شود تا توقف‌های نسبی هم دیده شوند.
     */
    const hasRelativeStops = (scene.focus.routeStops ?? []).some(
      (stop) => Math.max(0, Number(stop.hold ?? 2)) > 0.02,
    );
    const toCenter = toPoint
      ? project(toPoint.lon, toPoint.lat)
      : hasRelativeStops
        ? center
        : null;
    // پنجره‌ی زوم: از ۲٪ تا ۸۰٪ صحنه؛ باقی زمان برای خواندن جزئیات می‌ماند.
    // سرعتِ زوم ذوزنقه‌ای است تا «یکنواخت» دیده شود (نه آرام-بعد-پرش).
    const zoomEase = this.uniformRamp(clamp((u - 0.02) / 0.78));

    if (!toCenter) {
      const span =
        zoomEase <= 0
          ? startSpan
          : zoomEase >= 1
            ? endSpan
            : startSpan * Math.pow(endSpan / startSpan, zoomEase);
      return {
        camera: frame(span, center),
        center,
        toCenter: null,
        zoomEase,
        travel: 0,
        holding: null,
      };
    }

    /**
     * مسیر درون‌محله‌ای (۲٫۰٫۱۳): سه پرده — زوم روی مبدأ (۰–۲۴٪)، حرکت روی
     * مسیر تا نقطهٔ دوم (۲۴–۸۴٪)، و زوم اوت پایانی تا کل مسیر (۸۴–۱۰۰٪).
     * اندازه‌ی کادر در فضای لگاریتمی عوض می‌شود (همان درسِ ۲٫۰٫۸) تا زوم
     * یکنواخت دیده شود.
     */
    const route = this.focusRouteWorld(scene);
    const routeDist = Math.hypot(toCenter.x - center.x, toCenter.y - center.y);
    /**
     * سطحِ خیابان برای پردهٔ حرکت (۲٫۰٫۱۴): اندازهٔ کادر نباید از یک نمای
     * محله‌ایِ نزدیک بازتر باشد، وگرنه زوم روی نقطهٔ اول «نصفه» می‌ماند.
     * سقف ~۵۰۰ متر عرض کادر؛ اگر اسلایدر نزدیک‌تر خواسته باشد، همان.
     */
    /**
     * نمای دوربین در پردهٔ حرکت (۲٫۰٫۱۶): «خیابان» = نزدیک‌ترین قاب،
     * «محله» = کمی بازتر، «کل مسیر» = در تمام پردهٔ حرکت کل مسیر در کادر است.
     */
    const view = scene.focus.routeView ?? 'street';
    const wideView = view === 'wide';
    /**
     * سقفِ بازبودنِ کادرِ پردهٔ حرکت (۲٫۰٫۴۱): پیش‌تر مقدارِ ثابت بود، پس
     * اگر کاربر زومِ بیش از ۱۰۰٪ می‌گذاشت، حینِ حرکت دوباره دور می‌شد و
     * «اثرِ زوم» فقط در پایان دیده می‌شد. حالا سقف با زومِ اضافی تنگ می‌شود.
     */
    const extraClose = Math.min(1, Math.max(0.2, Math.sqrt(endSpan / 0.000008)));
    const streetSpanBase =
      view === 'neighborhood'
        ? Math.min(endSpan, 0.0000145 * extraClose)
        : Math.min(endSpan, 0.0000082 * extraClose);
    const routeBox = (() => {
      if (!route || !route.points.length) {
        return { minX: Math.min(center.x, toCenter.x), maxX: Math.max(center.x, toCenter.x),
                 minY: Math.min(center.y, toCenter.y), maxY: Math.max(center.y, toCenter.y) };
      }
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const point of route.points) {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);
        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      }
      return { minX, maxX, minY, maxY };
    })();
    const routeSpan = Math.max(routeBox.maxX - routeBox.minX, routeBox.maxY - routeBox.minY, routeDist);
    const routeMid: Pt = {
      x: (routeBox.minX + routeBox.maxX) / 2,
      y: (routeBox.minY + routeBox.maxY) / 2,
    };
    // نمای «کل مسیر» نباید آن‌قدر دور شود که مسیر نقطه‌ای دیده شود
    const wideSpan = Math.max(routeSpan * 1.35, streetSpanBase * 1.4);
    const streetSpan = wideView ? wideSpan : streetSpanBase;
    /**
     * طول مسیر به متر (۲٫۰٫۱۷): از هندسهٔ واقعی مسیریابی، و اگر نبود از
     * فاصلهٔ دو نقطه. این عدد به `focusPace` می‌رود تا سهمِ زمانیِ حرکت با
     * طول مسیر نرمال شود.
     */
    const seconds = u * Math.max(scene.duration, 0.01);
    const meters = (() => {
      if (route && route.km > 0) return route.km * 1000;
      const a = scene.focus.target;
      const b = scene.focus.toPoint;
      if (!a || !b) return 0;
      const dLat = (a.lat - b.lat) * 111_320;
      const dLon = (a.lon - b.lon) * 111_320 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
      return Math.hypot(dLat, dLon);
    })();
    /**
     * تقسیمِ زمان صحنه (۲٫۰٫۱۷) در `focusPace` است تا آزمون‌پذیر باشد؛ پیش‌تر
     * همهٔ ضریب‌های سرعت به سقفِ «۶۰٪ صحنه» می‌خوردند و اسلایدر عملاً بی‌اثر
     * بود و زوم هم در ۲۲٪ صحنه تمام می‌شد (تند).
     */
    const pace = focusPace({
      duration: scene.duration,
      meters,
      speed: scene.focus.routeSpeed ?? 1,
      zoomSpeed: scene.focus.zoomSpeed ?? 1,
      autoDuration: scene.focus.paceDuration === true,
    });
    /**
     * سقفِ پردهٔ زوم (۲٫۰٫۲۲): در صحنهٔ کوتاه (مثلاً ۲ ثانیه) زومِ ۳٫۴
     * ثانیه‌ای کل صحنه را می‌خورد و هیچ وقتی برای حرکت/توقف نمی‌ماند. حالا
     * زوم حداکثر ۴۰٪ صحنه است تا ایستادن همیشه جا داشته باشد.
     */
    const zoomInEnd = Math.min(pace.zoomInEnd, Math.max(0.4, scene.duration * 0.65));
    /**
     * توقف‌های مسیر (۲٫۰٫۱۹): هر نقطه‌ای که `hold` دارد و هر توقفی که روی
     * نسبتی از مسیر گذاشته شده، پردهٔ حرکت را **می‌ایستاند**. زمان حرکت از
     * `focusPace` می‌آید و توقف‌ها روی آن اضافه می‌شوند؛ اگر زمان صحنه جا
     * نداشت، همه به یک نسبت فشرده می‌شوند تا هیچ توقفی حذف نشود.
     */
    const legsMeta = this.focusRouteLegs(scene);
    const routeNow = this.focusRouteWorld(scene);
    const marks = routeNow?.marks ?? [];
    const totalWorld = routeNow?.total ?? 0;
    /**
     * نسبتِ هر نقطه روی مسیر. اگر هندسهٔ خیابانی هنوز نیامده باشد (آفلاین یا
     * کش سرد) `marks` خالی/ناقص است؛ در آن صورت نسبتِ هر نقطه از ترتیبش
     * ساخته می‌شود تا توقف هرگز حذف نشود (۲٫۰٫۲۱٫۱).
     */
    const legCount = Math.max(1, legsMeta.length);
    const atOfLeg = (index: number) =>
      marks[index] !== undefined && totalWorld > 0
        ? clamp(marks[index] / totalWorld)
        : clamp((index + 1) / legCount);
    const holds = sceneHolds(
      legsMeta.map((leg, index) => ({ at: atOfLeg(index), hold: leg.hold ?? 0 })),
      (scene.focus.routeStops ?? []).map((stop) => ({
        at: clamp(stop.at),
        hold: Math.min(
          60,
          stopHoldForAnim(
            Math.max(0, Number(stop.hold ?? 2)),
            stop.animIn,
            stop.animOut,
            stop.animSpeed,
            stop.animOutSpeed,
          ),
        ),
      })),
    );
    const holdMeta = [
      ...legsMeta.map((leg, index) => ({
        at: atOfLeg(index),
        label: leg.label ?? '',
        card: leg.card ?? '',
        mediaId: leg.mediaId ?? null,
        mode: leg.mode ?? ('card' as const),
        side: leg.side ?? ('auto' as const),
        size: stopSize(leg.size),
        anim: stopAnim(leg.anim),
        offsetX: stopOffset(leg.offsetX),
        offsetY: stopOffset(leg.offsetY),
        animIn: stopAnimIn(leg.animIn),
        animOut: stopAnimOut(leg.animOut),
        animSpeed: stopAnimSpeed(leg.animSpeed),
        animOutMode: stopExitMode(leg.animOutMode),
        animOutSpeed: stopAnimOutSpeed(leg.animOutSpeed),
      })),
      ...(scene.focus.routeStops ?? []).map((stop) => ({
        at: clamp(stop.at),
        label: (stop.label ?? '').trim(),
        card: (stop.card ?? '').trim(),
        mediaId: stop.mediaId ?? null,
        mode:
          stop.mode === 'callout' || stop.mode === 'image' ? stop.mode : ('card' as const),
        side: stop.side === 'left' || stop.side === 'right' ? stop.side : ('auto' as const),
        size: stopSize(stop.size),
        anim: stopAnim(stop.anim),
        offsetX: stopOffset(stop.offsetX),
        offsetY: stopOffset(stop.offsetY),
        animIn: stopAnimIn(stop.animIn),
        animOut: stopAnimOut(stop.animOut),
        animSpeed: stopAnimSpeed(stop.animSpeed),
        animOutMode: stopExitMode(stop.animOutMode),
        animOutSpeed: stopAnimOutSpeed(stop.animOutSpeed),
      })),
    ];
    /**
     * چیدنِ توقف‌ها در بودجهٔ زمانی صحنه (۲٫۰٫۲۱) در `planStops` است تا پنل
     * و رندرر یک عدد بدهند: اول از زمان حرکت کم می‌شود و توقف‌ها حفظ می‌شوند.
     */
    const plan = planStops({
      duration: scene.duration,
      zoomInEnd,
      travelSeconds: pace.travelSeconds,
      holds,
    });
    const scaledHolds = plan.holds;
    const movingSeconds = plan.movingSeconds;
    const travelEnd = plan.travelEnd;
    const outSeconds = plan.outSeconds;
    if (seconds < zoomInEnd) {
      const eased = this.uniformRamp(clamp(seconds / zoomInEnd));
      const span = startSpan * Math.pow(streetSpan / startSpan, eased);
      return {
        camera: frame(span, center),
        center,
        toCenter,
        zoomEase: eased,
        travel: 0,
        holding: null,
      };
    }
    if (seconds < travelEnd) {
      /**
       * پیشرفت روی مسیر از خطِ زمانِ توقف‌ها می‌آید: بین دو توقف با سرعت
       * ثابت حرکت می‌کند و روی هر توقف برای مدتِ `hold` می‌ایستد.
       */
      const elapsed = seconds - zoomInEnd;
      const state =
        scaledHolds.length > 0
          ? routeHoldState(scaledHolds, movingSeconds, elapsed)
          : { fraction: clamp((seconds - zoomInEnd) / Math.max(0.05, travelEnd - zoomInEnd)), holding: null, holdProgress: 0 };
      const eased =
        scaledHolds.length > 0 ? state.fraction : this.uniformRamp(clamp(state.fraction), 0.18);
      const marker = route
        ? this.focusRoutePoint(route, eased)
        : {
            x: center.x + (toCenter.x - center.x) * eased,
            y: center.y + (toCenter.y - center.y) * eased,
          };
      const meta = state.holding
        ? holdMeta.find((item) => Math.abs(item.at - state.holding!.at) < 0.01) ?? null
        : null;
      const holding = state.holding
        ? {
            label: meta?.label ?? 'توقف',
            card: meta?.card ?? '',
            mediaId: meta?.mediaId ?? null,
            mode: meta?.mode ?? ('card' as const),
            side: meta?.side ?? ('auto' as const),
            size: stopSize(meta?.size),
            anim: stopAnim(meta?.anim),
            offsetX: stopOffset(meta?.offsetX),
            offsetY: stopOffset(meta?.offsetY),
            animIn: stopAnimIn(meta?.animIn),
            animOut: stopAnimOut(meta?.animOut),
            animSpeed: stopAnimSpeed(meta?.animSpeed),
            animOutMode: stopExitMode(meta?.animOutMode),
            animOutSpeed: stopAnimOutSpeed(meta?.animOutSpeed),
            holdSeconds: Math.max(0.3, state.holding.hold),
            progress: state.holdProgress,
          }
        : null;
      /**
       * روی توقف، دوربین کمی نزدیک‌تر می‌رود — اما نرم، نه با پرش (۲٫۰٫۲۰):
       * در ابتدای توقف باز می‌شود و پیش از ادامه دوباره برمی‌گردد.
       */
      const holdEase = holding
        ? clamp(Math.min(holding.progress / 0.22, (1 - holding.progress) / 0.2))
        : 0;
      const span = streetSpan * (1 - 0.24 * holdEase);
      return {
        camera: frame(span, wideView ? routeMid : marker),
        center,
        toCenter,
        zoomEase: 1,
        travel: eased,
        holding,
      };
    }
    const outEase = this.uniformRamp(clamp((seconds - travelEnd) / outSeconds));
    const span = streetSpan * Math.pow(wideSpan / streetSpan, outEase);
    const pulled: Pt = {
      x: toCenter.x + (routeMid.x - toCenter.x) * outEase,
      y: toCenter.y + (routeMid.y - toCenter.y) * outEase,
    };
    return { camera: frame(span, pulled), center, toCenter, zoomEase: 1, travel: 1, holding: null };
  }

  /**
   * قابِ ورود/خروجِ نمایشِ توقف (۲٫۰٫۲۳).
   *
   * پنج انیمیشنِ انتخابیِ پنل: محو، بالا آمدن، پرشِ کوچک، سُر خوردن از سمت
   * نقطه و زوم از بزرگ به اندازهٔ خود. خروجی، جابه‌جایی/مقیاس/شفافیتِ لحظه
   * است و در `drawFocusScene` روی کلِ نمایش اعمال می‌شود.
   */
  /**
   * مراحلِ باز شدنِ پرده‌ای (۲٫۰٫۲۴).
   *
   * ترتیبِ خواستهٔ کاربر: **اول خط** از نقطه تا کادر، بعد **کادر از سمتِ
   * نقطه** باز می‌شود، بعد **کشویی پایین** می‌آید و در پایان **متن** ظاهر
   * می‌شود. برای کارت و تصویر هم همین مراحل اجرا می‌شود.
   */
  private stopReveal(
    elapsed: number,
    remaining: number,
    anim: StopAnim,
    enterSeconds: number,
    exitSeconds: number,
    exitMode: StopExitAnim = 'curtain',
  ): { line: number; open: number; unroll: number; content: number; alpha: number } {
    /**
     * ورودِ پرده‌ای فقط با انیمیشنِ `reveal`؛ بقیه یک‌جا ظاهر می‌شوند و فقط
     * `stopAnimFrame` آن‌ها را می‌آورد. **خروج** اما مستقل است (۲٫۰٫۳۱): حالتِ
     * خروجِ انتخاب‌شده در پنل روی هر انیمیشنِ ورودی اجرا می‌شود.
     */
    const plain = { line: 1, open: 1, unroll: 1, content: 1, alpha: 1 };
    /**
     * زمان‌بندی بر حسبِ **ثانیه** است، نه درصدِ مدتِ ایست (۲٫۰٫۲۹): با بلندتر
     * شدنِ توقف، ورودِ کارت کندتر نمی‌شود و پنجرهٔ ورود/خروج تنظیمِ جداست.
     */
    const enter = Math.max(0.12, enterSeconds);
    const t = clamp(elapsed, 0, 10000);
    const left = Math.max(0, remaining);
    const seg = (from: number, to: number) =>
      this.easeInOut(clamp((t - enter * from) / Math.max(0.001, enter * (to - from))));
    /**
     * مراحل پشتِ سرِ هم، نه هم‌پوشان (۲٫۰٫۲۶): خواستهٔ کاربر «اول خط، دوم
     * کادر، بعد متن». پیش‌تر بازه‌ها هم‌پوشانی داشتند و کادر همان‌وقت که خط
     * کشیده می‌شد باز می‌شد؛ حالا هر مرحله بعد از تمام‌شدنِ قبلی شروع می‌شود
     * و هر کدام ease-in-out مستقل دارد.
     */
    const enterStages =
      anim === 'reveal'
        ? {
            line: seg(0, 0.26),
            open: seg(0.26, 0.52),
            unroll: seg(0.52, 0.78),
            content: seg(0.78, 1),
            alpha: clamp(t / 0.12),
          }
        : plain;
    const exitS = Math.max(0.1, exitSeconds);
    const q = clamp(1 - left / exitS); // ۰ = شروعِ خروج، ۱ = پایان
    if (q <= 0) return enterStages;
    const segQ = (from: number, to: number) =>
      this.easeInOut(clamp((q - from) / Math.max(0.001, to - from)));
    /** محوِ ساده: فقط شفافیت، بدونِ تغییرِ هندسه (۲٫۰٫۳۱) */
    if (exitMode === 'fade') {
      return { ...enterStages, alpha: Math.min(enterStages.alpha, 1 - segQ(0, 1)) };
    }
    /**
     * قطع (۲٫۰٫۳۱): تا آخرین فریمِ ایست دست‌نخورده می‌ماند و همان‌جا یک‌باره
     * برداشته می‌شود — بی‌حرکت و بی‌محو.
     */
    if (exitMode === 'cut') {
      return q >= 0.995 ? { line: 0, open: 0, unroll: 0, content: 0, alpha: 0 } : enterStages;
    }
    /**
     * جمع‌شدن به نقطه (۲٫۰٫۳۱): متن زودتر می‌رود، کادر عرض و ارتفاعش را با هم
     * از دست می‌دهد و به لبهٔ نزدیکِ نقطه می‌چسبد، آخر خط کوتاه می‌شود.
     */
    if (exitMode === 'shrink') {
      const gather = segQ(0, 0.82);
      return {
        line: Math.min(enterStages.line, 1 - segQ(0.7, 1)),
        open: Math.min(enterStages.open, 1 - gather),
        unroll: Math.min(enterStages.unroll, 1 - gather),
        content: Math.min(enterStages.content, 1 - segQ(0, 0.5)),
        alpha: Math.min(enterStages.alpha, 1 - segQ(0.86, 1)),
      };
    }
    /**
     * بسته‌شدن = **معکوسِ دقیقِ پرده‌ای** (۲٫۰٫۳۲): ترتیبِ خواستهٔ کاربر
     * «اول متن و کادر از پایین به بالا جمع شود، بعد عرضی، بعد خطِ اتصال».
     * سه پنجرهٔ **پشتِ سرِ هم** و هیچ‌کدام هم‌زمان با بعدی شروع نمی‌شود.
     *
     * تقسیمِ زمانی (۲٫۰٫۳۵): هر سه مرحله **یک‌سومِ** پنجرهٔ خروج را می‌گیرند.
     * پیش‌تر ۵۰/۳۸/۱۴ بود و همین باعث می‌شد خروج «تندتر» از ورود حس شود؛
     * خط فقط ۱۴٪ داشت و در ۱٫۲ ثانیه در ۰٫۱۷ ثانیه جمع می‌شد. ورود چهار
     * مرحلهٔ مساوی دارد (۲۶٪ هر کدام)؛ با یک‌سوم‌های مساوی، ریتمِ خروج با
     * ورود هم‌خوان می‌شود.
     */
    return {
      line: Math.min(enterStages.line, 1 - segQ(0.67, 1)),
      open: Math.min(enterStages.open, 1 - segQ(0.335, 0.67)),
      unroll: Math.min(enterStages.unroll, 1 - segQ(0, 0.335)),
      content: Math.min(enterStages.content, 1 - segQ(0.36, 0.72)),
      // در انتها یک محوِ کوتاه تا هیچ‌چیز یک‌باره ناپدید نشود
      alpha: Math.min(enterStages.alpha, 1 - segQ(0.96, 1)),
    };
  }

  /**
   * قابِ ورود/خروجِ نمایشِ توقف (۲٫۰٫۲۳).
   *
   * پنج انیمیشنِ انتخابیِ پنل به‌جز «پرده‌ای» (که مراحلِ جدا دارد)؛ همه با
   * ease-in-out تا حرکت نرم و بدون پرش باشد.
   */
  private stopAnimFrame(
    anim: StopAnim,
    elapsed: number,
    remaining: number,
    enterSeconds: number,
    exitSeconds: number,
    side: 'left' | 'right' = 'right',
    exitMode: StopExitAnim = 'curtain',
  ): { alpha: number; dx: number; dy: number; scale: number } {
    /** همان قاعده: پنجرهٔ ورود/خروج بر حسبِ ثانیه و مستقل از مدتِ ایست */
    const enter = clamp(elapsed / Math.max(0.12, enterSeconds));
    /**
     * با خروجِ «پرده‌ای» یا «قطع» هندسهٔ خروج را `stopReveal` می‌سازد؛ اگر
     * این‌جا هم محوِ تدریجی اعمال شود، کارت دو بار محو می‌شود (۲٫۰٫۳۱).
     */
    const exit =
      exitMode === 'curtain' || exitMode === 'cut'
        ? 1
        : clamp(remaining / Math.max(0.1, exitSeconds));
    const gate = Math.min(enter, exit);
    const ease = this.easeInOut(gate);
    const bounce = 1 + Math.sin(Math.min(1, enter) * Math.PI) * 0.08;
    switch (anim) {
      case 'reveal':
        return { alpha: 1, dx: 0, dy: 0, scale: 1 };
      case 'rise':
        return { alpha: ease, dx: 0, dy: (1 - ease) * 46, scale: 0.96 + 0.04 * ease };
      case 'pop':
        return { alpha: Math.min(1, ease * 1.2), dx: 0, dy: 0, scale: (0.72 + 0.28 * ease) * bounce };
      case 'slide':
        return { alpha: ease, dx: (1 - ease) * 78 * (side === 'right' ? -1 : 1), dy: 0, scale: 1 };
      case 'zoom':
        return { alpha: ease, dx: 0, dy: 0, scale: 1.3 - 0.3 * ease };
      default:
        return { alpha: ease, dx: 0, dy: (1 - ease) * 10, scale: 0.98 + 0.02 * ease };
    }
  }

  private drawFocusScene(
    scene: FocusScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
    project?: Project,
  ): void {
    const ctx = this.ctx;
    /**
     * سطحِ کاشیِ پایدار (۲٫۰٫۴۵) به صحنه گره خورده است؛ با تغییرِ صحنه نباید
     * از صحنهٔ قبلی به ارث برسد (وگرنه یک فریم با زومِ تازه، نقشهٔ تارِ صحنهٔ
     * قبل را می‌کشد و «پرش» دیده می‌شود).
     */
    if (this.lastFocusSceneId !== scene.id) {
      this.lastFocusSceneId = scene.id;
      this.tileStickyZ = null;
    }
    /** نمایشِ توقف؛ در پایانِ متد صدا زده می‌شود تا روی همهٔ لایه‌های صحنه بیفتد */
    let drawStopOverlay: (() => void) | null = null;
    const scenePal: Palette = { ...pal, accent };
    const { camera, center, toCenter, travel, holding } = this.focusCameraAt(scene, local);
    const u = clamp(local / Math.max(scene.duration, 0.01));
    const city = CITY_MAP[scene.focus.cityId] ?? CITIES[0];
    const zoom = clampFocusZoom(scene.focus.zoom);
    const scale = cameraScale(camera, STAGE_W, STAGE_H);
    /**
     * آستانه‌ی ورود به کاشیِ واقعی (۲٫۰٫۹): پیش‌تر مقیاس ۳۸۰٬۰۰۰ (حدود زوم
     * ۱۰٫۶) بود؛ در نتیجه بخشِ زیادی از زومِ صحنه هنوز نقشه‌ی برداری/شماتیک
     * بود و فقط انتهای زوم کاشی می‌شد — همان «ترکیبِ شماتیک و کاشی» که کاربر
     * دید. حالا از حدود زوم ۱۰ (مقیاس ۲۴۰٬۰۰۰) به بعد کاشی کشیده می‌شود و
     * پوششِ ۸×۸ زوم ۱۰ بسته هم کادر را پر می‌کند.
     */
    const street = scene.focus.street && scale > 240000;

    if (street) {
      // نام معابر/محله از استخر همان شهرِ صحنه (۲٫۰٫۲)
      const focusCity = this.cityAtCamera(camera, scene.focus.cityId);
      if ((scene.focus.basemap ?? 'tiles') === 'tiles') {
        // بافتِ شماتیک زیر کاشی‌ها، تا جای بی‌کاشی نقشه بماند (۲٫۰٫۴)
        drawVectorBasemap(ctx, {
          camera,
          pal: scenePal,
          width: STAGE_W,
          height: STAGE_H,
          scale,
          alpha,
          accent,
          cityId: focusCity,
        });
        this.drawStreetBase(camera, scenePal, alpha, true);
      } else {
        drawVectorBasemap(ctx, {
          camera,
          pal: scenePal,
          width: STAGE_W,
          height: STAGE_H,
          scale,
          alpha,
          accent,
          cityId: focusCity,
        });
      }
      // نام محله/خیابان در نمای شهر (۲٫۰٫۳) — همان لایهٔ بومِ ارائه
      drawCityNameChips(ctx, {
        camera,
        pal: scenePal,
        width: STAGE_W,
        height: STAGE_H,
        scale,
        alpha,
        accent,
        cityId: focusCity,
        lightBase: (scene.focus.basemap ?? 'tiles') === 'tiles' ? this.mapIsLight : false,
      });
    } else {
      this.drawGraticule(camera, scenePal);
      this.drawProvinces(camera, scenePal, new Set(), alpha, true);
      if (scale > 60000) this.drawCityLabels(camera, scenePal, new Set(), alpha);
    }

    const screen = this.projectToScreen(center, camera);

    /**
     * مسیر درون‌محله‌ای (۲٫۰٫۱۳): خطِ قوس‌دار از مبدأ تا نقطهٔ دوم، نقطهٔ
     * متحرکی که در پرده‌ی سفر روی همان مسیر حرکت می‌کند و پینِ مقصد که در
     * انتهای سفر می‌نشیند.
     */
    if (toCenter) {
      const to = this.projectToScreen(toCenter, camera);
      const route = this.focusRouteWorld(scene);
      /** نقطه‌های مسیر روی بوم؛ اگر هندسهٔ خیابانی آماده باشد همان است */
      const pathPx: Pt[] = route
        ? route.points.map((point) => this.projectToScreen(point, camera))
        : [screen, to];
      const markerWorld = route
        ? this.focusRoutePoint(route, clamp(travel))
        : { x: center.x + (toCenter.x - center.x) * clamp(travel),
            y: center.y + (toCenter.y - center.y) * clamp(travel) };
      const dot = this.projectToScreen(markerWorld, camera);
      /**
       * رنگ مسیر (۲٫۰٫۱۵): پیش‌فرض رنگ تأکید پروژه؛ کاربر می‌تواند عوض کند.
       *
       * از ۲٫۳۶٫۰ رنگ با **زمینهٔ همان نقشه** سنجیده می‌شود: روی نقشهٔ روشن
       * تیره‌تر و روی تیره روشن‌تر می‌شود تا مسیر هرگز محو نشود.
       */
      const routeBase = scenePal.mapBase || (scenePal.dark ? '#0b1016' : '#f2f4f7');
      const wanted = (scene.focus.routeColor ?? '').trim() || accent;
      const routeColor = ensureContrast(wanted, routeBase, this.mapIsLight ? 3.8 : 3);
      const routeCase = casingFor(routeBase, this.mapIsLight ? 0.62 : 0.5);
      const routeLight = isLightColor(routeColor);
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      /**
       * خط مسیر باید روی نقشه‌ی روشن هم دیده شود: اول یک «غلاف» با کنتراست
       * (سفید روی نقشه‌ی روشن، تیره روی نقشه‌ی تیره)، بعد کل مسیر نقطه‌چین
       * کم‌رنگ، و در آخر بخشِ طی‌شده با خط یکدست تا نقطهٔ متحرک.
       */
      const strokePath = () => {
        ctx.beginPath();
        ctx.moveTo(pathPx[0].x, pathPx[0].y);
        for (let index = 1; index < pathPx.length; index += 1) {
          ctx.lineTo(pathPx[index].x, pathPx[index].y);
        }
      };
      const widthScale = clamp(scene.focus.routeWidth ?? 1, 0.6, 2);
      strokePath();
      ctx.lineWidth = 11 * widthScale;
      ctx.strokeStyle = routeCase;
      ctx.stroke();
      ctx.setLineDash([7, 9]);
      ctx.lineDashOffset = -local * 26;
      ctx.lineWidth = 3.5 * widthScale;
      ctx.strokeStyle = hexToRgba(routeColor, 0.55);
      ctx.stroke();
      ctx.setLineDash([]);
      /**
       * پیکانِ جهت حرکت (۲٫۰٫۱۶): فلش‌های کوچک روی خطِ باقی‌مانده، هم‌جهت با
       * مسیر، تا معلوم باشد حرکت به کدام سمت است.
       */
      if (scene.focus.routeArrow !== false) {
        // پیکان‌ها فقط روی بخشِ باقی‌مانده‌ی مسیر، هر ۹۶ پیکسل
        const gap = 96;
        let walked = 0;
        let nextAt = gap * 0.5;
        for (let index = 1; index < pathPx.length; index += 1) {
          const a = pathPx[index - 1];
          const b = pathPx[index];
          const segLen = Math.hypot(b.x - a.x, b.y - a.y);
          if (segLen < 0.5) continue;
          while (walked + segLen >= nextAt) {
            const t = (nextAt - walked) / segLen;
            const cx = a.x + (b.x - a.x) * t;
            const cy = a.y + (b.y - a.y) * t;
            const ahead = Math.hypot(cx - dot.x, cy - dot.y) > 26;
            if (ahead) {
              const angle = Math.atan2(b.y - a.y, b.x - a.x);
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(angle);
              ctx.beginPath();
              ctx.moveTo(8 * widthScale, 0);
              ctx.lineTo(-5 * widthScale, 6 * widthScale);
              ctx.lineTo(-5 * widthScale, -6 * widthScale);
              ctx.closePath();
              ctx.fillStyle = hexToRgba(routeColor, 0.92);
              ctx.fill();
              ctx.restore();
            }
            nextAt += gap;
          }
          walked += segLen;
        }
      }

      // بخشِ طی‌شده تا نقطهٔ متحرک، دقیقاً روی همان هندسه
      const passed = clamp(travel);
      if (passed > 0.001) {
        const goal = route ? passed * route.total : 0;
        ctx.beginPath();
        ctx.moveTo(pathPx[0].x, pathPx[0].y);
        if (route) {
          for (let index = 1; index < route.points.length; index += 1) {
            if (route.cumulative[index] > goal) break;
            ctx.lineTo(pathPx[index].x, pathPx[index].y);
          }
        }
        ctx.lineTo(dot.x, dot.y);
        ctx.lineWidth = 5 * widthScale;
        ctx.strokeStyle = hexToRgba(routeColor, 0.98);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = routeColor;
      ctx.shadowColor = hexToRgba(routeColor, 0.9);
      ctx.shadowBlur = 22;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#04070c';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 15, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(routeColor, 0.4);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      /**
       * نقطه‌های مسیر (۲٫۰٫۱۹): هر نقطهٔ دوم/سوم/… با شماره روی مسیر می‌نشیند
       * تا معلوم باشد مسیر از کدام‌ها می‌گذرد و کدام‌ها توقف دارند.
       */
      if (route && route.marks.length) {
        const legMetas = this.focusRouteLegs(scene);
        legMetas.forEach((leg, index) => {
          const mark = route.marks[index];
          const at = route.total > 0 ? mark / route.total : 0;
          const point = this.projectToScreen(this.focusRoutePoint(route, at), camera);
          const reached = clamp(travel) >= at - 0.004;
          ctx.save();
          ctx.globalAlpha *= alpha * (reached ? 1 : 0.75);
          ctx.beginPath();
          ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = reached ? routeColor : 'rgba(10,16,26,0.85)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = reached ? 'rgba(4,7,12,0.85)' : hexToRgba(routeColor, 0.85);
          ctx.stroke();
          drawText(ctx, toFa(index + 2), point.x, point.y + 4, {
            size: 11,
            weight: 700,
            color: reached && !routeLight ? '#ffffff' : routeLight ? '#04070c' : routeColor,
            align: 'center',
          });
          if (leg.hold > 0) {
            // حلقهٔ توقف‌دار، تا نقطه‌های توقف از نقطه‌های عبوری جدا باشند
            ctx.beginPath();
            ctx.arc(point.x, point.y, 16, 0, Math.PI * 2);
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = hexToRgba(routeColor, 0.7);
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        });
      }

      /**
       * توقف‌های مسیر (۲٫۰٫۱۶): نقطه‌ی شماره‌دار روی مسیر با برچسب و تصویرِ
       * اختیاری؛ قبل از رسیدن کم‌رنگ‌اند و با عبورِ نشانگر روشن می‌شوند.
       */
      (scene.focus.routeStops ?? []).forEach((stop, index) => {
        if (!stop || !Number.isFinite(stop.at)) return;
        const ratio = clamp(stop.at);
        const stopWorld = route
          ? this.focusRoutePoint(route, ratio)
          : {
              x: center.x + (toCenter.x - center.x) * ratio,
              y: center.y + (toCenter.y - center.y) * ratio,
            };
        const point = this.projectToScreen(stopWorld, camera);
        const reached = clamp(travel) >= ratio - 0.004;
        const tint = reached ? routeColor : hexToRgba(routeColor, 0.4);
        ctx.save();
        ctx.globalAlpha *= alpha * (reached ? 1 : 0.8);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = tint;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(4,7,12,0.85)';
        ctx.stroke();
        drawText(ctx, toFa(index + 1), point.x, point.y + 4, {
          size: 10,
          weight: 700,
          // شماره روی رنگِ روشن تیره و روی رنگِ تیره سفید است
          color: routeLight ? '#04070c' : '#ffffff',
          align: 'center',
        });
        const label = (stop.label ?? '').trim();
        const image =
          stop.mediaId && project ? this.mediaImage(project, stop.mediaId) : null;
        if (label || image) {
          const plateW = 34 + (image ? 46 : 0) + Math.min(160, label.length * 7.4);
          const plateH = image ? 52 : 30;
          const plateX = point.x + 16;
          const plateY = point.y - plateH / 2;
          drawPill(ctx, plateX, plateY, plateW, plateH, pal.panelStrong, pal.border, 11);
          if (image) {
            // تصویر توقف با گوشه‌ی گرد، بریده در کادر
            ctx.save();
            rr(ctx, plateX + plateW - 46, plateY + 6, 38, 38, 8);
            ctx.clip();
            this.drawImageCover(ctx, image, plateX + plateW - 46, plateY + 6, 38, 38);
            ctx.restore();
          }
          if (label) {
            drawText(ctx, label, plateX + plateW - (image ? 54 : 12), plateY + plateH / 2 + 5, {
              size: 13,
              weight: 600,
              color: pal.ink,
              maxWidth: plateW - (image ? 66 : 26),
            });
          }
        }
        ctx.restore();
      });

      /**
       * نمایشِ توقف (۲٫۰٫۲۰): سه حالت انتخابی — «کارت» (تصویر کوچک + عنوان +
       * متن)، «کالاوت» (حبابِ اشاره کنار همان نقطه) و «تصویر» (تصویر بزرگ با
       * نوار عنوان و زوم آرام). همه با ورود/خروجِ نرم و هاله‌ی تپنده روی نقطه،
       * تا ایستادنِ دوربین دیده شود.
       */
      /**
       * نمایشِ توقف پس از همهٔ لایه‌های صحنه رسم می‌شود (فراخوانی در پایانِ همین
       * متد) تا کارت/کالاوت/تصویر روی کارتِ اطلاعات و پینِ مقصد بیفتد، نه زیرشان.
       */
      if (holding) {
        drawStopOverlay = () => {
        /**
         * پنجرهٔ واقعیِ انیمیشن (۲٫۰٫۲۹): مدتِ ورود/خروج از تنظیمِ خودِ توقف
         * می‌آید (÷ ضریب سرعت) و به مدتِ ایست گره نمی‌خورد؛ فقط اگر ایست از
         * ورود کوتاه‌تر بود، ورود به ۸۵٪ ایست محدود می‌شود.
         */
        const holdSeconds = Math.max(0.3, holding.holdSeconds);
        /**
         * سهمِ هر پنجره از ایست (۲٫۰٫۳۳): ورود از ابتدا، خروج تا انتها و
         * بینِ آن‌ها کارتِ کامل — دیگر ورود و خروج روی هم نمی‌افتند.
         */
        const animWindows = stopAnimWindows(
          holdSeconds,
          holding.animIn,
          holding.animOut,
          holding.animSpeed,
          holding.animOutSpeed,
        );
        const enterSeconds = animWindows.enter;
        const exitSeconds = animWindows.exit;
        const elapsed = Math.max(0, Math.min(1, holding.progress)) * holdSeconds;
        const remaining = Math.max(0, holdSeconds - elapsed);
        const exitMode = stopExitMode(holding.animOutMode);
        /**
         * پیشرفتِ خروج (۰ = هنوز شروع نشده، ۱ = پایان) — برای اینکه سرِ خطِ
         * اتصال با کادرِ در حالِ جمع‌شدن همراه شود، نه اینکه روی میانهٔ کادرِ
         * اولیه بماند (۲٫۰٫۳۲).
         */
        const exitProgress = Math.min(
          1,
          Math.max(0, 1 - remaining / Math.max(0.15, exitSeconds)),
        );
        const stages = this.stopReveal(
          elapsed,
          remaining,
          holding.anim ?? 'reveal',
          enterSeconds,
          exitSeconds,
          exitMode,
        );
        const side =
          holding.side === 'auto'
            ? dot.x > STAGE_W * 0.44
              ? 'left'
              : 'right'
            : holding.side;
        const anim = holding.anim ?? 'reveal';
        const frame =
          anim === 'reveal'
            ? { alpha: 1, dx: 0, dy: 0, scale: 1 }
            : this.stopAnimFrame(
              anim,
              elapsed,
              remaining,
              enterSeconds,
              exitSeconds,
              side,
              exitMode,
            );
        /**
         * اندازه و انیمیشنِ نمایش (۲٫۰٫۲۳/۲۴): اندازه روی کلِ نمایش (متن و
         * تصویر با هم) اثر می‌گذارد؛ انیمیشنِ «پرده‌ای» مرحله‌به‌مرحله است و
         * بقیه از `stopAnimFrame` می‌آیند.
         */
        const size = Math.min(1.6, Math.max(0.6, Number(holding.size ?? 1)));
        if (stages.alpha > 0.01) {
          ctx.save();
          ctx.globalAlpha *= alpha * frame.alpha * stages.alpha;
          // تابشِ نرم و هالهٔ تپنده روی نقطه، نشانهٔ «اینجا ایستاده‌ایم»
          const glow = ctx.createRadialGradient(dot.x, dot.y, 6, dot.x, dot.y, 92);
          glow.addColorStop(0, hexToRgba(routeColor, 0.34));
          glow.addColorStop(1, hexToRgba(routeColor, 0));
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, 92, 0, Math.PI * 2);
          ctx.fill();
          for (const phase of [0, 0.5]) {
            const ripple = (holding.progress * 1.6 + phase) % 1;
            ctx.beginPath();
            ctx.arc(dot.x, dot.y, 13 + ripple * 26, 0, Math.PI * 2);
            ctx.strokeStyle = hexToRgba(routeColor, 0.55 * (1 - ripple));
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = hexToRgba(routeColor, 0.95);
          ctx.stroke();

          const image = holding.mediaId && project ? this.mediaImage(project, holding.mediaId) : null;
          const mode = holding.mode;

          /** اندازهٔ کادر هر حالت */
          const geo = (() => {
            if (mode === 'image') return { w: 640, h: 448, gap: 58, radius: 22 };
            if (mode === 'callout') {
              const width = 330;
              const pad = 18;
              const lines = holding.card
                ? wrapText(ctx, holding.card, width - pad * 2 - 12, 17, 500).slice(0, 5)
                : [];
              const height = Math.round(
                pad * 2 + 30 + (lines.length ? 10 + lines.length * 25 : 0),
              );
              return { w: width, h: height, gap: 66, radius: 18 };
            }
            const thumb = image ? 104 : 0;
            const width = thumb ? 424 : 344;
            const pad = 18;
            const gap = thumb ? 16 : 0;
            const textWidth = width - pad * 2 - thumb - gap;
            const lines = holding.card
              ? wrapText(ctx, holding.card, textWidth, 15, 500).slice(0, 4)
              : [];
            const textHeight = 30 + (lines.length ? 8 + lines.length * 23 : 0);
            const inner = Math.max(thumb, textHeight, 60);
            return { w: width, h: Math.round(pad * 2 + inner + 8), gap: 58, radius: 18 };
          })();

          /**
           * جای کادر روی بوم (۲٫۰٫۲۵): لبهٔ نزدیکِ کادر — همان‌جا که خط وصل
           * می‌شود — با فاصلهٔ `gap` از نقطه می‌نشیند و بزرگ‌شدنِ اندازه از
           * همان لبه به بیرون رشد می‌کند. پیش‌تر مقیاس حولِ مرکز بود و با
           * بزرگ‌کردنِ اندازه، لبهٔ کادر روی نقطه می‌افتاد و خط جدا می‌شد.
           */
          const gap = geo.gap;
          const marginX = 16;
          const marginY = 16;
          const offX = Number(holding.offsetX ?? 0) * STAGE_W;
          const offY = Number(holding.offsetY ?? 0) * STAGE_H;
          /**
           * اندازهٔ مؤثر (۲٫۰٫۲۶): اگر کادر با اندازهٔ انتخابی در بوم جا نشود،
           * همان‌قدر کوچک می‌شود که در بوم بگنجد (کفِ ۰٫۵۵). پیش‌تر کادر از
           * لبهٔ بوم بیرون می‌زد یا برای جا شدن به نقطه چسبانده می‌شد و خطِ
           * اتصال کوتاه/جدا دیده می‌شد.
           */
          const roomW =
            side === 'right'
              ? STAGE_W - marginX - (dot.x + gap)
              : dot.x - gap - marginX;
          const roomH = STAGE_H - marginY * 2;
          let S = size * frame.scale;
          if (geo.w * S > roomW && roomW > 0) S = Math.max(0.55, roomW / geo.w);
          if (geo.h * S > roomH) S = Math.max(0.55, Math.min(S, roomH / geo.h));
          const wS = geo.w * S;
          const hS = geo.h * S;
          /** لبهٔ نزدیکِ کادر: همان‌جا که خط وصل می‌شود (با جابه‌جاییِ دستی) */
          let anchorX =
            side === 'right' ? dot.x + gap + offX : dot.x - gap + offX;
          let anchorY = dot.y + offY;
          // جابه‌جاییِ دستی کادر را در بوم نگه می‌دارد، ولی از نقطه دور نمی‌کند
          if (side === 'right') {
            anchorX = Math.min(anchorX, STAGE_W - marginX - wS);
            anchorX = Math.max(anchorX, dot.x + 18);
          } else {
            anchorX = Math.max(anchorX, marginX + wS);
            anchorX = Math.min(anchorX, dot.x - 18);
          }
          anchorY = Math.min(
            Math.max(anchorY, marginY + hS / 2),
            STAGE_H - marginY - hS / 2,
          );
          const left = side === 'right' ? anchorX : anchorX - geo.w;
          const top = anchorY - geo.h / 2;
          const anchorLocal = {
            x: side === 'right' ? left : left + geo.w,
            y: top + geo.h / 2,
          };
          /**
           * خط از نقطه به **میانهٔ لبهٔ کادر** وصل می‌شود (نه هم‌ارتفاعِ نقطه)،
           * تا مورب باشد و روی خطِ آبیِ مسیر نیفتد.
           */
          const attach = { x: anchorX + frame.dx, y: anchorY + frame.dy };
          /**
           * سرِ خطِ اتصال در حینِ خروج (۲٫۰٫۳۲): کادر از پایین به بالا جمع
           * می‌شود، پس میانهٔ کادر بالا می‌آید؛ خط هم همان‌جا را دنبال می‌کند
           * تا از نوارِ باقی‌مانده جدا نیفتد. در ورود (`exitProgress = 0`)
           * دقیقاً همان رفتارِ قبل است.
           */
          const openHeightNow = Math.max(8, geo.h * stages.unroll);
          /** ضریب همراهی: به‌محضِ شروعِ خروج ۱ می‌شود، در ورود ۰ می‌ماند */
          const follow = Math.min(1, exitProgress / 0.04);
          const lineTip = {
            x: attach.x,
            y: attach.y + follow * S * (openHeightNow / 2 - geo.h / 2),
          };
          /** قلابِ آزمونِ رندر (فقط برای تست‌های تصویری) */
          (this as unknown as { __stopFrame?: unknown }).__stopFrame = {
            dot: { x: dot.x, y: dot.y },
            attach,
            side,
            S,
            left,
            top,
            w: geo.w,
            h: geo.h,
            stages,
          };

          /**
           * مرحلهٔ ۱ — خطِ اتصال: از نقطه تا لبهٔ کادر کشیده می‌شود و در
           * پایانِ مرحله به کادر می‌رسد.
           */
          /**
           * خطِ اتصال از نقطه تا کادر. بعد از کادر کشیده می‌شود تا اگر کادر
           * روی نقطه افتاد (حالت «تصویر» بزرگ) خط و نقطهٔ سفید-حلقه‌دار روی
           * خودِ کادر دیده شوند، نه پشتِ آن.
           */
          const drawConnector = () => {
            if (stages.line <= 0.001) return;
            const tipX = dot.x + (lineTip.x - dot.x) * stages.line;
            const tipY = dot.y + (lineTip.y - dot.y) * stages.line;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(dot.x, dot.y);
            ctx.lineTo(tipX, tipY);
            ctx.strokeStyle = hexToRgba(routeColor, 0.95);
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(tipX, tipY, 4, 0, Math.PI * 2);
            ctx.fillStyle = routeColor;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.stroke();
            ctx.restore();
            if (stages.line > 0.98) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(lineTip.x, lineTip.y, 4.5, 0, Math.PI * 2);
              ctx.fillStyle = routeColor;
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = 'rgba(255,255,255,0.95)';
              ctx.stroke();
              ctx.restore();
            }
          };

          if (stages.open < 0.02) drawConnector();

          if (stages.open > 0.001) {
            /**
             * مرحلهٔ ۲: کادر مثل یک نوارِ نازک از سمتِ نقطه باز می‌شود (نه از
             * صفر)؛ بعد در مرحلهٔ ۳ همین نوار کشویی پایین می‌آید و ارتفاع
             * می‌گیرد. پیش‌تر تا پایانِ مرحلهٔ باز شدن ارتفاعی نداشت و کادر
             * یک‌باره ظاهر می‌شد.
             */
            const openW = Math.max(2, geo.w * stages.open);
            const openH = Math.max(8, geo.h * stages.unroll);
            const openX = side === 'right' ? left : left + geo.w - openW;
            ctx.save();
            ctx.translate(attach.x, attach.y);
            ctx.scale(S, S);
            ctx.translate(-anchorLocal.x, -anchorLocal.y);

            // سایه و بدنهٔ کادر، بریده به کادری که باز شده است
            ctx.save();
            ctx.beginPath();
            ctx.rect(openX, top, openW, openH);
            ctx.clip();
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.45)';
            ctx.shadowBlur = 34;
            ctx.shadowOffsetY = 14;
            rr(ctx, left, top, geo.w, geo.h, geo.radius);
            if (stages.unroll < 0.04) {
              /**
               * در پایانِ مرحلهٔ باز شدنِ افقی، کادر یک نوارِ رنگیِ باریک است؛
               * همان نوار با رنگِ مسیر پر می‌شود تا «از خط به کادر رسیدن»
               * دیده شود.
               */
              const bar = ctx.createLinearGradient(left, 0, left + geo.w, 0);
              bar.addColorStop(0, hexToRgba(routeColor, 0.95));
              bar.addColorStop(1, hexToRgba(routeColor, 0.5));
              ctx.fillStyle = bar;
            } else if (mode === 'callout') {
              // حبابِ شیشه‌ای: کمی شفاف تا نقشه از پشتش دیده شود
              ctx.fillStyle = hexToRgba(pal.panelStrong, 0.94);
            } else {
              ctx.fillStyle = pal.panelStrong;
            }
            ctx.fill();
            ctx.restore();
            ctx.save();
            rr(ctx, left, top, geo.w, geo.h, geo.radius);
            ctx.strokeStyle = hexToRgba(routeColor, mode === 'callout' ? 0.85 : 0.45);
            ctx.lineWidth = mode === 'callout' ? 2 : 1.4;
            ctx.stroke();
            ctx.restore();

            // محتوا با آلفای مرحلهٔ چهارم (اول کادر، بعد متن)
            ctx.save();
            ctx.globalAlpha *= stages.content;
            /**
             * متن/تصویر هم مثل خودِ کادر بریده می‌شود (۲٫۰٫۳۲): در بسته‌شدنِ
             * پایین‌به‌بالا نوشته باید با کادر جمع شود، نه اینکه بیرونِ
             * کادرِ در حالِ جمع‌شدن شناور بماند.
             */
            ctx.beginPath();
            ctx.rect(openX, top, openW, openH);
            ctx.clip();
            if (mode === 'image') {
              ctx.save();
              rr(ctx, left, top, geo.w, geo.h, geo.radius);
              ctx.clip();
              if (image) {
                const zoom = 1.04 + 0.06 * holding.progress;
                const drawW = geo.w * zoom;
                const drawH = geo.h * zoom;
                ctx.drawImage(
                  image,
                  left - (drawW - geo.w) / 2,
                  top - (drawH - geo.h) / 2,
                  drawW,
                  drawH,
                );
              } else {
                const gradient = ctx.createLinearGradient(left, top, left + geo.w, top + geo.h);
                gradient.addColorStop(0, hexToRgba(routeColor, 0.5));
                gradient.addColorStop(1, 'rgba(6,10,18,0.9)');
                ctx.fillStyle = gradient;
                ctx.fillRect(left, top, geo.w, geo.h);
              }
              const bar = holding.card || holding.label ? 124 : 0;
              if (bar) {
                const grad = ctx.createLinearGradient(0, top + geo.h - bar, 0, top + geo.h);
                grad.addColorStop(0, 'rgba(4,7,12,0)');
                grad.addColorStop(1, 'rgba(4,7,12,0.92)');
                ctx.fillStyle = grad;
                ctx.fillRect(left, top + geo.h - bar - 30, geo.w, bar + 30);
                drawText(ctx, holding.label || 'توقف', left + geo.w - 24, top + geo.h - bar + 26, {
                  size: 24,
                  weight: 700,
                  color: '#ffffff',
                  maxWidth: geo.w - 48,
                });
                if (holding.card) {
                  wrapText(ctx, holding.card, geo.w - 48, 17, 500)
                    .slice(0, 2)
                    .forEach((line, index) => {
                      drawText(ctx, line, left + geo.w - 24, top + geo.h - bar + 58 + index * 26, {
                        size: 17,
                        weight: 500,
                        color: 'rgba(255,255,255,0.88)',
                        maxWidth: geo.w - 48,
                      });
                    });
                }
              }
              ctx.restore();
              // نوارِ رنگیِ بالای قابِ عکس
              const strip = ctx.createLinearGradient(left, 0, left + geo.w, 0);
              strip.addColorStop(0, hexToRgba(routeColor, 0.95));
              strip.addColorStop(1, hexToRgba(routeColor, 0.25));
              ctx.fillStyle = strip;
              ctx.fillRect(left, top, geo.w, 6);
            } else if (mode === 'callout') {
              const pad = 18;
              // شستِ رنگیِ ملایم از سمتِ نقطه
              ctx.save();
              rr(ctx, left, top, geo.w, geo.h, geo.radius);
              ctx.clip();
              const wash = ctx.createLinearGradient(
                side === 'right' ? left : left + geo.w,
                top,
                side === 'right' ? left + geo.w : left,
                top + geo.h,
              );
              wash.addColorStop(0, hexToRgba(routeColor, 0.26));
              wash.addColorStop(0.72, hexToRgba(routeColor, 0.02));
              ctx.fillStyle = wash;
              ctx.fillRect(left, top, geo.w, geo.h);
              ctx.fillStyle = hexToRgba(routeColor, 0.95);
              ctx.fillRect(side === 'right' ? left : left + geo.w - 4, top + 8, 4, geo.h - 16);
              ctx.restore();
              drawText(ctx, '”', left + (side === 'right' ? geo.w - 24 : 24), top + 32, {
                size: 30,
                weight: 700,
                color: hexToRgba(routeColor, 0.8),
                align: 'center',
              });
              drawText(ctx, holding.label || 'توقف', left + geo.w - pad, top + pad + 20, {
                size: 18,
                weight: 700,
                color: routeColor,
                maxWidth: geo.w - pad * 2 - 12,
              });
              const lines = holding.card
                ? wrapText(ctx, holding.card, geo.w - pad * 2 - 12, 17, 500).slice(0, 5)
                : [];
              lines.forEach((line, index) => {
                drawText(ctx, line, left + geo.w - pad, top + pad + 48 + index * 25, {
                  size: 16,
                  weight: 500,
                  color: pal.ink,
                  maxWidth: geo.w - pad * 2 - 12,
                });
              });
            } else {
              const pad = 18;
              const thumb = image ? 104 : 0;
              const gapT = thumb ? 16 : 0;
              const textWidth = geo.w - pad * 2 - thumb - gapT;
              // نوارِ رنگیِ بالای کارت
              ctx.save();
              rr(ctx, left, top, geo.w, geo.h, geo.radius);
              ctx.clip();
              const strip = ctx.createLinearGradient(left, 0, left + geo.w, 0);
              strip.addColorStop(0, hexToRgba(routeColor, 0.95));
              strip.addColorStop(1, hexToRgba(routeColor, 0.15));
              ctx.fillStyle = strip;
              ctx.fillRect(left, top, geo.w, 7);
              // درخششِ نرمِ عبوری
              const shineX = left + geo.w * (0.12 + holding.progress * 0.92);
              const shine = ctx.createLinearGradient(shineX - 110, top, shineX + 110, top + geo.h);
              shine.addColorStop(0, 'rgba(255,255,255,0)');
              shine.addColorStop(0.5, 'rgba(255,255,255,0.09)');
              shine.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.fillStyle = shine;
              ctx.fillRect(left, top, geo.w, geo.h);
              ctx.restore();
              if (image && thumb) {
                const thumbX = left + pad;
                const thumbY = top + Math.round((geo.h - thumb) / 2);
                ctx.save();
                rr(ctx, thumbX, thumbY, thumb, thumb, 14);
                ctx.clip();
                this.drawImageCover(ctx, image, thumbX, thumbY, thumb, thumb);
                ctx.restore();
                rr(ctx, thumbX, thumbY, thumb, thumb, 14);
                ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                ctx.lineWidth = 1.5;
                ctx.stroke();
              }
              const lines = holding.card
                ? wrapText(ctx, holding.card, textWidth, 15, 500).slice(0, 4)
                : [];
              const textHeight = 30 + (lines.length ? 8 + lines.length * 23 : 0);
              const textX = left + geo.w - pad;
              const textTop = top + Math.round((geo.h - textHeight) / 2) + 4;
              drawText(ctx, holding.label || 'توقف', textX, textTop + 22, {
                size: 19,
                weight: 700,
                color: pal.ink,
                maxWidth: textWidth,
              });
              lines.forEach((line, index) => {
                drawText(ctx, line, textX, textTop + 56 + index * 23, {
                  size: 15,
                  weight: 500,
                  color: pal.inkDim,
                  maxWidth: textWidth,
                });
              });
            }
            ctx.restore();
            ctx.restore();
            /**
             * restore سوم مالِ ترنسفورمِ کادر است (۲٫۰٫۲۷). جا افتاده بود و
             * خطِ اتصال — که بعد از کادر کشیده می‌شود — زیر همان مقیاس
             * رسم می‌شد: با اندازهٔ ۱۶۰٪ خط ۱٫۶ برابر می‌شد و ابتدایش از
             * نقطهٔ توقف جدا می‌افتاد.
             */
            ctx.restore();
          }
          if (stages.open >= 0.02) drawConnector();
          /**
           * اگر کادر روی نقطه افتاد (تصویرِ بزرگ)، نشانگرِ نقطه روی کادر
           * دوباره کشیده می‌شود تا سرِ خطِ اتصال معلوم باشد.
           */
          const rectX = attach.x + (left - anchorLocal.x) * S;
          const rectY = attach.y + (top - anchorLocal.y) * S;
          const rectW = wS;
          const rectH = hS;
          if (
            stages.open >= 0.02 &&
            dot.x > rectX &&
            dot.x < rectX + rectW &&
            dot.y > rectY &&
            dot.y < rectY + rectH
          ) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(dot.x, dot.y, 7, 0, Math.PI * 2);
            ctx.fillStyle = routeColor;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(255,255,255,0.95)';
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }
        };
      }

      // پینِ مقصد در انتهای سفر
      const arrive = clamp((local / Math.max(scene.duration, 0.01) - 0.8) / 0.14);
      if (arrive > 0) {
        ctx.globalAlpha *= arrive;
        ctx.beginPath();
        ctx.arc(to.x, to.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#ff9f43';
        ctx.shadowColor = 'rgba(255,159,67,0.8)';
        ctx.shadowBlur = 20;
        ctx.fill();
        ctx.shadowBlur = 0;
        const label = (scene.focus.toLabel ?? '').trim();
        if (label) {
          const labelW = Math.min(300, Math.max(150, label.length * 12 + 54));
          const labelX = to.x - labelW - 24;
          const labelY = to.y - 34;
          drawPill(ctx, labelX, labelY, labelW, 42, pal.panelStrong, pal.border, 12);
          drawText(ctx, label, labelX + labelW - 16, labelY + 26, {
            size: 16,
            weight: 700,
            color: pal.ink,
            maxWidth: labelW - 32,
          });
        }
      }
      ctx.restore();
    }

    // محدوده‌ی محله: حلقه‌ی نبض‌دار
    if (scene.focus.showArea) {
      const areaIn = this.ease(clamp((u - 0.22) / 0.3));
      if (areaIn > 0) {
        const radius = Math.min(STAGE_W, STAGE_H) * 0.3 * areaIn;
        ctx.save();
        ctx.globalAlpha *= alpha * areaIn;
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(accent, 0.035);
        ctx.fill();
        ctx.setLineDash([10, 12]);
        ctx.lineDashOffset = -local * 18;
        ctx.strokeStyle = hexToRgba(accent, 0.55);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        const pulse = (local * 0.55) % 1;
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius * (0.6 + pulse * 0.6), 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(accent, 0.28 * (1 - pulse));
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // نشانگر مکان هدف
    const drop = this.ease(clamp((u - 0.36) / 0.22));
    if (drop > 0) {
      const lift = (1 - drop) * 46;
      ctx.save();
      ctx.globalAlpha *= alpha * drop;
      const pinX = screen.x;
      const pinY = screen.y - lift;

      const halo = ctx.createRadialGradient(pinX, pinY, 4, pinX, pinY, 120);
      halo.addColorStop(0, hexToRgba(accent, 0.22));
      halo.addColorStop(1, hexToRgba(accent, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(pinX - 130, pinY - 130, 260, 260);

      const beat = 1 - ((local * 0.7) % 1);
      ctx.beginPath();
      ctx.arc(pinX, pinY, 14 + (1 - beat) * 26, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(accent, beat * 0.7);
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pinX, pinY, 9, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.shadowColor = hexToRgba(accent, 0.8);
      ctx.shadowBlur = 26;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(pinX, pinY + 8);
      ctx.lineTo(pinX - 6, pinY + 24);
      ctx.lineTo(pinX + 6, pinY + 24);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();

      if (scene.focus.targetLabel.trim()) {
        const labelW = Math.min(330, Math.max(170, scene.focus.targetLabel.length * 12 + 60));
        const labelX = pinX - labelW - 26;
        const labelY = pinY - 30;
        drawPill(ctx, labelX, labelY, labelW, 52, pal.panelStrong, pal.border, 14);
        drawText(ctx, scene.focus.targetLabel, labelX + labelW - 18, labelY + 24, {
          size: 18,
          weight: 700,
          color: pal.ink,
          maxWidth: labelW - 36,
        });
        drawText(ctx, scene.focus.areaLabel, labelX + labelW - 18, labelY + 42, {
          size: 12,
          weight: 500,
          color: pal.accent,
          maxWidth: labelW - 36,
        });
      }
      ctx.restore();
    }

    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: 700 });

    // کارت اطلاعات محدوده
    const panelX = STAGE_W - 486;
    const panelY = 248;
    const panelW = 382;
    const panelH = 158;
    ctx.save();
    ctx.globalAlpha *= alpha;
    drawPill(ctx, panelX, panelY, panelW, panelH, pal.panelStrong, pal.border, 18);
    const innerRight = panelX + panelW - 26;
    drawText(ctx, 'محدوده‌ی انتخابی', innerRight, panelY + 34, {
      size: 14,
      weight: 700,
      color: pal.accent,
    });
    drawText(ctx, scene.focus.areaLabel || city.name, innerRight, panelY + 66, {
      size: 21,
      weight: 700,
      color: pal.ink,
      maxWidth: panelW - 52,
    });
    drawText(ctx, 'نقطه‌ی هدف', innerRight, panelY + 100, {
      size: 13,
      weight: 500,
      color: pal.inkFaint,
    });
    drawText(ctx, scene.focus.targetLabel || '—', panelX + 26, panelY + 100, {
      size: 14.5,
      weight: 600,
      color: pal.ink,
      align: 'left',
      maxWidth: panelW - 150,
    });
    drawText(
      ctx,
      `${toFa(Math.round(zoom * 100))}٪ نزدیک‌نمایی`,
      innerRight,
      panelY + 132,
      { size: 12, weight: 500, color: pal.inkFaint },
    );
    const barW = panelW - 52;
    rr(ctx, innerRight - barW, panelY + 140, barW, 4, 2);
    ctx.fillStyle = hexToRgba(pal.ink, 0.12);
    ctx.fill();
    rr(ctx, innerRight - barW, panelY + 140, Math.min(barW, Math.max(6, barW * zoom)), 4, 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();

    drawStopOverlay?.();
  }

  /* ---------------- هایلایت متن و تصویر ---------------- */

  private drawHighlightScene(
    project: Project,
    scene: HighlightScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    const u = clamp(local / Math.max(scene.duration, 0.01));
    const image = this.mediaImage(project, scene.highlight.mediaId);
    const hasImage = Boolean(image);
    const intensity = clamp(scene.highlight.intensity);

    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: hasImage ? 720 : 1180 });

    if (image) {
      const x = 88;
      const y = 236;
      const w = 656;
      const h = 420;
      const motion = scene.highlight.motion;
      const zoom =
        motion === 'zoom-in'
          ? 1 + 0.18 * u
          : motion === 'zoom-out'
            ? 1.18 - 0.16 * u
            : motion === 'push'
              ? 1.3 - 0.24 * this.ease(u)
              : motion === 'orbit'
                ? 1.1 + 0.09 * u
                : 1.06;
      const drift =
        motion === 'pan-left'
          ? -0.6 + u * 1.2
          : motion === 'pan-right'
            ? 0.6 - u * 1.2
            : motion === 'orbit'
              ? -0.55 + 1.1 * u
              : 0;
      const tilt = clamp(scene.highlight.tilt) * 0.12;

      ctx.save();
      this.scaleAbout(x + w / 2, y + h / 2, this.cardScale(this.ease(clamp(local / 0.5)), this.cardsStill(scene)));
      ctx.globalAlpha *= alpha;

      /** ظاهرِ تصویر (۲٫۱۶٫۰) + ناحیهٔ کلیکِ «تصویر» روی بوم */
      const frameStyle = this.mediaFrame;
      this.markHit('media', x, y, w, h);

      // سایه‌ی کادر
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 46;
      ctx.shadowOffsetY = 20;
      rr(ctx, x, y, w, h, frameStyle.radius);
      ctx.fillStyle = pal.panelStrong;
      ctx.fill();
      ctx.restore();

      ctx.save();
      rr(ctx, x, y, w, h, frameStyle.radius);
      ctx.clip();
      if (frameStyle.blur > 0.05) ctx.filter = `blur(${frameStyle.blur.toFixed(2)}px)`;
      const rect = coverRect(image, w, h, zoom, drift, drift * 0.4);
      ctx.translate(x + w / 2, y + h / 2);
      ctx.transform(1, tilt * 0.5, tilt, 1, 0, 0);
      ctx.scale(1.06, 1.06);
      ctx.drawImage(image, rect.sx, rect.sy, rect.sw, rect.sh, -w / 2, -h / 2, w, h);
      const shade = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      shade.addColorStop(0, 'rgba(4,7,12,0.06)');
      shade.addColorStop(0.62, 'rgba(4,7,12,0.18)');
      shade.addColorStop(1, 'rgba(4,7,12,0.62)');
      ctx.fillStyle = shade;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      /** تیرگیِ دلخواهِ کاربر (۲٫۱۶٫۰) */
      if (frameStyle.dim > 0.01) {
        ctx.fillStyle = `rgba(4,7,12,${frameStyle.dim.toFixed(2)})`;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }

      // ناحیه‌ی انتخاب‌شده روی تصویر (مستطیلی که کاربر کشیده است)
      const regionRect = normalizeRegion(scene.highlight.region);
      const regionStyle =
        normalizeRegionStyle(scene.highlight.regionStyle) ??
        (regionRect
          ? { mode: 'box' as const, color: accent, opacity: 0.9, radius: 14, order: 1 }
          : null);
      if (regionRect && regionStyle) {
        const box = regionToFrame(
          regionRect,
          rect,
          { x: -w / 2, y: -h / 2, w, h },
          image,
        );
        const delay = regionDelay(regionStyle.order);
        const appear = this.ease(clamp((u - 0.18 - delay) / 0.32));
        if (appear > 0.001) {
          const grow = 0.92 + 0.08 * appear;
          const cx = box.x + box.w / 2;
          const cy = box.y + box.h / 2;
          const bx = cx - (box.w * grow) / 2;
          const by = cy - (box.h * grow) / 2;
          const bw = box.w * grow;
          const bh = box.h * grow;
          const alpha = regionOpacity(regionStyle) * appear;
          const color = regionStyle.color || accent;
          ctx.save();
          if (regionStyle.mode === 'spotlight') {
            // اطراف ناحیه تیره می‌شود تا نگاه روی همین مستطیل بنشیند
            // دامنه‌ی تیره با حفره‌ی هم‌شکل خود ناحیه (گوشه‌های گرد، نه مستطیل تیز)
            ctx.beginPath();
            ctx.rect(-w / 2, -h / 2, w, h);
            rrPath(ctx, bx, by, bw, bh, regionStyle.radius);
            ctx.fillStyle = hexToRgba('#04070c', Math.min(0.86, alpha * 0.86));
            ctx.fill('evenodd');
            rr(ctx, bx, by, bw, bh, regionStyle.radius);
            ctx.strokeStyle = hexToRgba(color, Math.min(1, alpha + 0.15));
            ctx.lineWidth = 2.5;
            ctx.stroke();
          } else if (regionStyle.mode === 'underline') {
            const line = Math.max(4, bh * 0.14);
            rr(ctx, bx, by + bh - line / 2, bw, line, line / 2);
            ctx.fillStyle = hexToRgba(color, alpha);
            ctx.fill();
          } else {
            rr(ctx, bx, by, bw, bh, regionStyle.radius);
            ctx.fillStyle = hexToRgba(color, alpha * 0.16);
            ctx.fill();
            ctx.strokeStyle = hexToRgba(color, alpha);
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();

      rr(ctx, x, y, w, h, 24);
      ctx.strokeStyle = hexToRgba(accent, 0.3 + intensity * 0.25);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    // ستون متن
    const textRight = hasImage ? STAGE_W - 96 : STAGE_W - 120;
    const maxWidth = hasImage ? 690 : 1180;
    const size = hasImage ? 40 : 48;
    const lineHeight = size * 1.55;
    const lines = layoutRichText(ctx, scene.highlight.text, scene.highlight.phrase, maxWidth, size, 600);
    const blockHeight = lines.length * lineHeight;
    const textTop = clamp(320 + (420 - blockHeight) / 2, 250, 460);

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = font(size, 600);
    const spaceWidth = ctx.measureText(' ').width;
    const marker = markerColorOf(normalizeMarker(scene.marker), accent);
    const markerDelay = marker ? markerOrderDelay(marker.order) : 0;
    lines.forEach((line, index) => {
      const appear = this.ease(clamp((u - 0.08 - index * 0.055) / 0.22));
      if (appear <= 0) return;
      const y = textTop + index * lineHeight;
      const shift = (1 - appear) * 24;
      let cursor = textRight; // لبه‌ی راست توکن

      // لایه‌ی زیرین: پس‌زمینه و زیرخط عبارت هایلایت
      ctx.save();
      ctx.globalAlpha *= appear;
      // بازه‌ی عبارت هایلایت در این خط
      let hlRightEdge = cursor;
      let hlLeftEdge = cursor;
      let sawHl = false;
      for (const token of line.tokens) {
        const tokenRight = cursor;
        const tokenLeft = cursor - token.w;
        if (token.hl) {
          if (!sawHl) hlRightEdge = tokenRight;
          hlLeftEdge = tokenLeft;
          sawHl = true;
          if (!marker || !markerFills(marker.style)) {
            ctx.fillStyle = hexToRgba(accent, 0.1 + intensity * 0.1);
            rr(ctx, tokenLeft - 5, y - size * 1.02 + shift, token.w + 10, size * 1.3, 8);
            ctx.fill();
          }
        }
        cursor = tokenLeft - spaceWidth;
        if (token.hl) cursor = tokenLeft - 10;
      }
      if (sawHl && marker && markerFills(marker.style)) {
        drawMarkerShape(
          ctx,
          hlLeftEdge,
          hlRightEdge,
          y - size + shift,
          size,
          marker,
          clamp((u - 0.1 - markerDelay) / Math.max(0.25, 0.35)),
        );
      }
      ctx.restore();

      cursor = textRight;
      for (const token of line.tokens) {
        const tokenRight = cursor;
        if (token.hl) {
          drawText(ctx, token.text, tokenRight, y + shift, {
            size,
            weight: 800,
            color: accent,
            align: 'right',
            rtl: true,
          });
        } else {
          drawText(ctx, token.text, tokenRight, y + shift, {
            size,
            weight: 600,
            color: pal.ink,
            align: 'right',
            rtl: true,
          });
        }
        cursor = tokenRight - token.w - (token.hl ? 10 : spaceWidth);
      }

      // زیرخط نورانی که از راست به چپ کشیده می‌شود
      const sweep = clamp((u - 0.42 - index * 0.05) / 0.42);
      if (sawHl && marker && !markerFills(marker.style)) {
        drawMarkerShape(
          ctx,
          hlLeftEdge,
          hlRightEdge,
          y - size + shift,
          size,
          marker,
          clamp((u - 0.12 - markerDelay) / Math.max(0.25, 0.35)),
        );
      }
      if (sweep > 0) {
        let runStart = -1;
        let runWidth = 0;
        let runEnd = 0;
        const drawRun = (endX: number) => {
          if (runStart < 0) return;
          ctx.save();
          ctx.strokeStyle = hexToRgba(accent, 0.85);
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.shadowColor = hexToRgba(accent, 0.6 * intensity);
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.moveTo(runStart, y + shift + 14);
          ctx.lineTo(endX, y + shift + 14);
          ctx.stroke();
          ctx.restore();
          runStart = -1;
          runWidth = 0;
        };
        cursor = textRight;
        for (const token of line.tokens) {
          const tokenRight = cursor;
          if (token.hl) {
            if (runStart < 0) {
              runStart = tokenRight;
              runEnd = tokenRight - token.w;
              runWidth = token.w;
            } else {
              runEnd = tokenRight - token.w;
              runWidth += token.w + 10;
            }
          } else if (runStart >= 0) {
            const endX = runStart - (runStart - runEnd) * sweep;
            drawRun(endX);
          }
          cursor = tokenRight - token.w - (token.hl ? 10 : spaceWidth);
        }
        if (runStart >= 0) {
          const endX = runStart - (runStart - runEnd) * sweep;
          drawRun(endX);
        }
      }
    });
    ctx.restore();

    if (!hasImage) {
      // بدون تصویر: یک هاله‌ی نورانی پشت متن برای عمق
      const glow = ctx.createRadialGradient(STAGE_W * 0.28, STAGE_H * 0.55, 20, STAGE_W * 0.28, STAGE_H * 0.55, 640);
      glow.addColorStop(0, hexToRgba(accent, 0.16 * intensity));
      glow.addColorStop(1, hexToRgba(accent, 0));
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      ctx.restore();
    }
  }

  /* ---------------- آلبوم تصاویر (مولتی‌اسکرین) ---------------- */

  /**
   * یک جمله را کلمه‌به‌کلمه می‌چیند: کلمه‌های خوانده‌شده روشن، کلمه‌ی جاری با
   * هاله‌ی لهجه و خط زیرِ پیشرفت، کلمه‌های بعدی کم‌رنگ. راست‌به‌چپ و با شکستن
   * خط در همان عرض پنل.
   */
  private drawKaraokeLine(
    words: ReturnType<typeof wordsForCue>,
    time: number,
    right: number,
    top: number,
    maxWidth: number,
    lineHeight: number,
    size: number,
    pal: Palette,
    accent: string,
    maxLines = 2,
  ): void {
    if (!words.length) return;
    const ctx = this.ctx;
    const active = activeWordIndex(words, time);
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `500 ${size}px Vazirmatn, sans-serif`;
    const space = ctx.measureText(' ').width || size * 0.28;
    let x = right;
    let line = 0;
    for (let index = 0; index < words.length; index += 1) {
      const word = words[index];
      const isActive = index === active;
      const spoken = index < active;
      ctx.font = `${isActive ? 700 : 500} ${size}px Vazirmatn, sans-serif`;
      const width = ctx.measureText(word.text).width;
      if (x - width < right - maxWidth) {
        if (line + 1 >= maxLines) break;
        line += 1;
        x = right;
      }
      const y = top + line * lineHeight;
      if (isActive) {
        const progress = wordProgress(word, time);
        rr(ctx, x - width - 5, y - size * 0.86, width + 10, size * 1.16, 6);
        ctx.fillStyle = hexToRgba(accent, 0.16 + 0.14 * progress);
        ctx.fill();
        // پیشرفت خواندن کلمه، از راست به چپ
        ctx.fillStyle = accent;
        ctx.fillRect(x - width * progress, y + 4, Math.max(1, width * progress), 2);
      }
      // خوانده‌شده‌ها روشن، کلمه‌ی جاری با هاله، بقیه کم‌رنگ ولی خوانا
      ctx.fillStyle = spoken || isActive ? pal.ink : pal.inkDim;
      ctx.fillText(word.text, x, y);
      x -= width + space;
    }
    ctx.restore();
  }

  private drawGalleryPane(
    image: HTMLImageElement | null,
    item: MediaItem | null,
    rect: Rect,
    appear: number,
    motion: GalleryScene['gallery']['motion'],
    beatProgress: number,
    pal: Palette,
    accent: string,
    index: number,
    alpha: number,
    video?: HTMLVideoElement | null,
    /** خاموشِ «دوربینِ کارت‌به‌کارت» ⇒ پنل بدونِ زومِ ورود (۲٫۰٫۶۵) */
    still = false,
  ): void {
    const ctx = this.ctx;
    if (appear <= 0) return;
    const { x, y, w, h } = rect;
    const offset = (1 - appear) * 40;
    // زوم پنل‌ها: هم ورود ملایم قبلی، هم تنظیم زوم کارت‌های پروژه
    const scaleIn = still ? 1 : (0.94 + 0.06 * appear) * this.cardScale(appear);
    /** ظاهرِ تصویرِ همین صحنه (۲٫۱۶٫۰): گردیِ گوشه، محو و تیرگی از پنل */
    const frame = this.mediaFrame;
    ctx.save();
    ctx.globalAlpha *= alpha * appear;
    ctx.translate(x + w / 2, y + h / 2 + offset);
    ctx.scale(scaleIn, scaleIn);

    /**
     * ناحیهٔ کلیکِ خودِ قاب (۲٫۳۲٫۰): دوبار کلیک روی هر پنل، متنِ همان پنل را
     * باز می‌کند. پیش از «تصویر» ثبت می‌شود تا در `pickAt` (که از آخر می‌خواند)
     * «تصویر» اول بیاید و کلیکِ ساده تنظیماتِ تصویر را بدهد؛ برای ویرایشِ متن،
     * App همان «تصویر» را کنار می‌گذارد.
     */
    this.markScaledHit(`item-${index}`, x, y + offset, w, h, scaleIn);
    this.markScaledHit('media', x, y + offset, w, h, scaleIn);

    rr(ctx, -w / 2, -h / 2, w, h, frame.radius);
    ctx.fillStyle = pal.panelStrong;
    ctx.fill();

    ctx.save();
    rr(ctx, -w / 2, -h / 2, w, h, frame.radius);
    ctx.clip();
    if (frame.blur > 0.05) ctx.filter = `blur(${frame.blur.toFixed(2)}px)`;
    if (video) {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.max(w / vw, h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(video, -dw / 2, -dh / 2, dw, dh);
      const shade = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      shade.addColorStop(0, 'rgba(4,7,12,0)');
      shade.addColorStop(1, 'rgba(4,7,12,0.5)');
      /* تیرگیِ دلخواهِ کاربر روی تصویر (۲٫۱۶٫۰) — پیش از سایهٔ پایین قاب */
      ctx.fillStyle = shade;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    } else if (image) {
      // حرکت قاب‌ها (۱٫۹۷٫۰): کن‌برنز، اسکرول، ثابت + سه حالت سینمایی تازه
      const beat = clamp(beatProgress);
      let zoom = 1.02 + 0.13 * beat;
      let driftX = 0;
      let driftY = 0;
      let spin = 0;
      if (motion === 'still') {
        zoom = 1.02;
      } else if (motion === 'pan') {
        zoom = 1.12;
        driftX = -0.8 + 1.6 * beat;
        driftY = driftX * 0.5;
      } else if (motion === 'parallax') {
        // پارالاکس: زوم ثابت، جابه‌جایی افقی و عمودی متفاوت تا عمق حس شود
        zoom = 1.16;
        driftX = 0.7 - 1.4 * beat;
        driftY = -0.5 + 1 * beat;
      } else if (motion === 'tilt') {
        // کج‌شدن: زوم ملایم + چرخش کوچک قاب حول مرکز
        zoom = 1.1 + 0.05 * Math.sin(beat * Math.PI);
        spin = (-1.6 + 3.2 * beat) * (Math.PI / 180);
      } else if (motion === 'punch') {
        // کوبش: از نزدیک شروع می‌شود و آرام عقب می‌آید
        zoom = 1.26 - 0.24 * beat;
      }
      ctx.save();
      if (spin) {
        ctx.rotate(spin);
        ctx.scale(1.06, 1.06);
      }
      const src = coverRect(image, w, h, zoom, driftX, driftY);
      ctx.drawImage(image, src.sx, src.sy, src.sw, src.sh, -w / 2, -h / 2, w * (spin ? 1.08 : 1), h * (spin ? 1.08 : 1.02));
      ctx.restore();
      const shade = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      shade.addColorStop(0, 'rgba(4,7,12,0)');
      shade.addColorStop(1, 'rgba(4,7,12,0.55)');
      ctx.fillStyle = shade;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    } else {
      const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      grad.addColorStop(0, hexToRgba(accent, 0.22));
      grad.addColorStop(1, hexToRgba(accent, 0.02));
      ctx.fillStyle = grad;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      drawText(ctx, toFa(index + 1), 0, 20, {
        size: Math.min(w, h) * 0.24,
        weight: 800,
        color: hexToRgba(pal.ink, 0.28),
        align: 'center',
      });
    }
    /** تیرگیِ دلخواهِ کاربر روی خودِ تصویر (۲٫۱۶٫۰) */
    if (frame.dim > 0.01) {
      ctx.fillStyle = `rgba(4,7,12,${frame.dim.toFixed(2)})`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();

    const hovered = this.hovering(x, y, w, h);
    if (hovered) {
      rr(ctx, -w / 2, -h / 2, w, h, frame.radius);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fill();
    }
    rr(ctx, -w / 2, -h / 2, w, h, frame.radius);
    ctx.strokeStyle = hovered ? hexToRgba(accent, 0.85) : hexToRgba(accent, 0.26);
    ctx.lineWidth = hovered ? 2.6 : 1.4;
    ctx.stroke();

    if (item?.name) {
      drawText(ctx, item.name, w / 2 - 18, h / 2 - 16, {
        size: 12.5,
        weight: 600,
        color: 'rgba(255,255,255,0.86)',
        maxWidth: w - 36,
      });
    }
    ctx.restore();
  }

  private drawGalleryScene(
    project: Project,
    scene: GalleryScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
    duration = 6,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: 900 });

    const media = project.media ?? [];
    const items = scene.gallery.mediaIds
      .map((id) => media.find((entry) => entry.id === id) ?? null)
      .filter((entry): entry is MediaItem => Boolean(entry));
    // ترتیب اجرا: اگر «تصویر و رسانه» نوبت دوم/سوم باشد، ساعت رسانه از همان
    // نوبت شروع می‌شود؛ بدون ترتیب سفارشی همان local قبلی است.
    const mediaLocal = Math.max(0, local - this.choreoMedia(scene));
    const free = scene.gallery.free;
    if (free) {
      this.drawGalleryFree(project, scene, free, mediaLocal, duration, alpha, pal, accent);
      return;
    }

    const beat = Math.max(0.8, scene.gallery.beat);
    const total = Math.max(items.length, 1);
    const index = Math.min(total - 1, Math.floor(mediaLocal / beat));
    const beatProgress = clamp((mediaLocal - index * beat) / beat);
    const layout = scene.gallery.layout;
    const gap = 22;
    const top = 232;
    // فضای پایین برای زیرنویس نریشن خالی می‌ماند
    const areaH = 660 - top;

    const drawAt = (rect: Rect, itemIndex: number) => {
      const item = items[itemIndex % Math.max(items.length, 1)] ?? null;
      const image = item ? this.imageFor(item) : null;
      const active = itemIndex === index % Math.max(items.length, 1);
      const appearAt = layerStartAt(scene, itemIndex, itemIndex * (beat * 0.35));
      const appear = this.ease(clamp((mediaLocal - appearAt) / 0.55));
      this.drawGalleryPane(
        image,
        item,
        rect,
        appear,
        scene.gallery.motion,
        active ? beatProgress : 1,
        pal,
        accent,
        itemIndex,
        alpha,
        null,
        this.cardsStill(scene),
      );
    };

    if (layout === 'split') {
      const w = (STAGE_W - 120 * 2 - gap) / 2;
      const count = Math.max(items.length, 2);
      for (let i = 0; i < Math.min(count, 2); i += 1) {
        drawAt({ x: STAGE_W - 120 - w - i * (w + gap), y: top, w, h: areaH }, i);
      }
    } else if (layout === 'grid') {
      const w = (STAGE_W - 120 * 2 - gap) / 2;
      const h = (areaH - gap) / 2;
      for (let i = 0; i < 4; i += 1) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        drawAt(
          {
            x: STAGE_W - 120 - w - col * (w + gap),
            y: top + row * (h + gap),
            w,
            h,
          },
          i,
        );
      }
    } else if (layout === 'hero') {
      const mainW = (STAGE_W - 120 * 2 - gap) * 0.62;
      const sideW = STAGE_W - 120 * 2 - gap - mainW;
      drawAt({ x: STAGE_W - 120 - mainW, y: top, w: mainW, h: areaH }, 0);
      drawAt({ x: STAGE_W - 120 - mainW - gap - sideW, y: top, w: sideW, h: (areaH - gap) / 2 }, 1);
      drawAt(
        {
          x: STAGE_W - 120 - mainW - gap - sideW,
          y: top + (areaH + gap) / 2,
          w: sideW,
          h: (areaH - gap) / 2,
        },
        2,
      );
    } else {
      // فیلم‌استریپ: ردیف افقی که با ریتم حرکت می‌کند
      const paneW = 460;
      const paneH = 470;
      const stripY = top + (areaH - paneH) / 2;
      const scroll = (mediaLocal / beat) * (paneW + gap);
      const visible = items.length || 4;
      const totalW = visible * (paneW + gap);
      for (let i = 0; i < visible; i += 1) {
        let x = STAGE_W - 120 - paneW - i * (paneW + gap) + scroll;
        const wrapped = ((x - (STAGE_W - 120 - paneW)) % totalW + totalW) % totalW;
        x = STAGE_W - 120 - paneW - wrapped;
        if (x < -paneW || x > STAGE_W) continue;
        drawAt({ x, y: stripY, w: paneW, h: paneH }, i);
      }
    }

    // نوار ریتم
    const rhythmY = STAGE_H - 92;
    const rhythmW = 300;
    ctx.save();
    ctx.globalAlpha *= alpha;
    for (let i = 0; i < Math.max(items.length, 1); i += 1) {
      const active = i === index;
      rr(ctx, STAGE_W - 120 - rhythmW - i * 22, rhythmY, active ? 16 : 8, 4, 2);
      ctx.fillStyle = active ? accent : hexToRgba(pal.ink, 0.2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * چیدمان آزاد: هر تعداد قاب با هر شکل و هر نوع رسانه (عکس یا ویدیو).
   * دو حالت A/B با محوشدگی نرم به هم تبدیل می‌شوند و قاب‌ها روی ضرب ظاهر
   * می‌شوند؛ همان چیزی که برای اسلایدر ریتمیک چندصفحه‌ای لازم است.
   */
  private drawGalleryFree(
    project: Project,
    scene: GalleryScene,
    free: NonNullable<GalleryScene['gallery']['free']>,
    local: number,
    duration: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const media = project.media ?? [];
    const total = Math.max(2, duration);
    const span: Rect = { x: 96, y: 232, w: STAGE_W - 192, h: 660 - 232 };
    // تمپو از شبکه‌ی ضرب تایم‌لاین می‌آید؛ `free.bpm` فقط پشتیبان داده‌ی قدیمی است
    const bpm = normalizeBpm(project.beats?.bpm ?? free.bpm);
    const beatLen = 60 / bpm;
    const pulse = Math.max(0, Math.min(2, free.pulse ?? 0.35));
    const morphAt = Math.max(0.05, Math.min(0.95, free.morphAt ?? 0.5));
    const morphStart = morphAt * total;
    const morphSpan = Math.min(0.9, Math.max(0.25, total * 0.18));

    const a = normalizeLayoutState(free.a);
    const b = free.b ? normalizeLayoutState(free.b) : null;
    const toB = b && local >= morphStart ? clamp((local - morphStart) / morphSpan) : 0;

    /**
     * تبدیل چیدمان A به B مثل «مرج جدول» انجام می‌شود، نه با دو تصویر روی هم:
     * هر قاب از مستطیل خودش به مستطیل متناظرش در چیدمان دوم می‌رود (جابه‌جایی،
     * تغییر عرض/ارتفاع و ادغام با همسایه)، قاب‌های حذف‌شده نرم جمع می‌شوند و
     * قاب‌های تازه (مثل ردیف سه‌تایی پایین) با همان easing رشد می‌کنند.
     */
    const aRects = cellRects(a, span, 20);
    const bRects = b ? cellRects(b, span, 20) : [];
    const count = Math.max(aRects.length, bRects.length);
    // هر قاب کمی دیرتر از قبلی حرکت می‌کند تا موج ایجاد شود
    const stagger = Math.min(0.16, Math.max(0.04, beatLen * 0.2));
    const easeInOut = (value: number) =>
      value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
    const lerp = (from: number, to: number, ratio: number) => from + (to - from) * ratio;

    const progress = b ? clamp((local - morphStart) / morphSpan) : 0;
    // دو نیمه‌ی تبدیل: چیدمان اول با حرکت به‌سمت جای تازه محو می‌شود، بعد
    // چیدمان دوم همان‌جا با easing رشد می‌کند. این‌طور قاب‌ها هرگز روی هم
    // نمی‌افتند و حرکت، مثل مرتب‌شدن یک جدول خوانده می‌شود.
    const leave = this.easeInOut(clamp(progress / 0.55));
    const arrive = this.easeInOut(clamp((progress - 0.45) / 0.55));

    const drawCell = (
      order: number,
      cell: LayoutCell,
      rect: Rect,
      weight: number,
    ) => {
      if (weight <= 0.002) return;
      const item =
        (cell.mediaId ? media.find((m) => m.id === cell.mediaId) : null) ??
        media[order % Math.max(1, media.length)] ??
        null;
      const image = item ? this.imageFor(item) : null;
      const video = this.videoFrame(item, local, `${scene.id}:${cell.id}`);
      this.drawGalleryPane(
        image,
        item,
        rect,
        weight,
        scene.gallery.motion,
        clamp((local / Math.max(beatLen, 0.001)) % 1),
        pal,
        accent,
        order,
        alpha,
        video,
        this.cardsStill(scene),
      );
      if (free.showCaptions && cell.caption) {
        this.drawCellCaption(
          { ...rect, cell, index: order },
          free.captionStyle,
          alpha * weight,
          pal,
          accent,
        );
      }
    };

    for (let order = 0; order < count; order += 1) {
      const from = aRects[order] ?? null;
      const to = bRects[order] ?? null;
      const cell = (from ?? to)!.cell;
      const appearAt = layerStartAt(scene, order, order * pulse * beatLen);
      const enter = this.ease(clamp((local - appearAt) / 0.5));
      if (enter <= 0.002) continue;
      const target = to ?? from;
      if (!target) continue;

      if (!b) {
        drawCell(order, cell, { x: from!.x, y: from!.y, w: from!.w, h: from!.h }, enter);
        continue;
      }

      if (from) {
        // مسیر خروج: کمی به‌سمت جای بعدی می‌رود، جمع می‌شود و محو می‌شود
        const travel = 0.08 * leave;
        const cx = from.x + from.w / 2 + (target.x + target.w / 2 - (from.x + from.w / 2)) * travel;
        const cy = from.y + from.h / 2 + (target.y + target.h / 2 - (from.y + from.h / 2)) * travel;
        const shrink = 1 - 0.14 * leave;
        const w = from.w * shrink;
        const h = from.h * shrink;
        drawCell(
          order,
          cell,
          { x: cx - w / 2, y: cy - h / 2, w, h },
          enter * (1 - leave),
        );
      }
      if (to) {
        // مسیر ورود: از همان جای قبلی کمی جلوتر، با easing رشد می‌کند
        const grow = 0.88 + 0.12 * arrive;
        const w = to.w * grow;
        const h = to.h * grow;
        drawCell(
          order,
          cell,
          { x: to.x + (to.w - w) / 2, y: to.y + (to.h - h) / 2, w, h },
          enter * arrive,
        );
      }
    }

    /* پرده‌ی نرم وسط تبدیل: قاب‌ها در میانه‌ی مسیر کمی به رنگ زمینه محو می‌شوند
       تا روی‌هم‌افتادن‌های گذرا مثل «مرج» خوانده شود، نه دو کارت روی هم. */
    if (b) {
      const veil = Math.sin(Math.PI * progress) * 0.34;
      if (veil > 0.01) {
        ctx.save();
        ctx.globalAlpha *= alpha;
        rr(ctx, span.x - 10, span.y - 10, span.w + 20, span.h + 20, 26);
        ctx.fillStyle = hexToRgba(pal.bgTo, veil);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawCellCaption(
    entry: Rect & { cell: LayoutCell; index: number },
    style: 'plain' | 'bar' | 'chip',
    weight: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const text = entry.cell.caption.trim();
    if (!text) return;
    ctx.save();
    ctx.globalAlpha *= weight;
    const boxH = style === 'bar' ? 34 : 30;
    const y = entry.y + entry.h - boxH - 8;
    if (style === 'chip') {
      ctx.font = '600 17px Vazirmatn, sans-serif';
      const w = Math.min(entry.w - 16, ctx.measureText(text).width + 26);
      rr(ctx, entry.x + entry.w - w - 10, y, w, 26, 13);
      ctx.fillStyle = hexToRgba(pal.panel, 0.86);
      ctx.fill();
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, entry.x + entry.w - 23, y + 13, w - 26);
    } else {
      if (style === 'bar') {
        rr(ctx, entry.x + 10, y, entry.w - 20, boxH, 8);
        ctx.fillStyle = hexToRgba(pal.ink, 0.55);
        ctx.fill();
      }
      ctx.font = '600 18px Vazirmatn, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.panel;
      ctx.fillText(text, entry.x + entry.w - 18, y + boxH / 2, entry.w - 36);
    }
    ctx.restore();
  }

  /** فریم ویدیو هم‌زمان با زمان صحنه، برای قاب‌های گالری */
  private videoFrame(
    item: MediaItem | null,
    time: number,
    key: string,
  ): HTMLVideoElement | null {
    if (!item || (item.kind !== 'video' && !/\.(mp4|webm|mov|m4v)$/i.test(item.src))) return null;
    const video = this.videoFor(item);
    if (!video || video.readyState < 2 || video.videoWidth <= 0) return null;
    const wanted = Math.max(0, time % Math.max(0.1, video.duration || 1));
    if (this.cellState.key !== key) {
      this.cellState = { key, time: wanted };
      try {
        video.currentTime = wanted;
      } catch {
        /* متادیتا آماده نشده */
      }
      video.muted = true;
      void video.play().catch(() => undefined);
    } else if (Math.abs(video.currentTime - wanted) > 0.45) {
      try {
        video.currentTime = wanted;
      } catch {
        /* ignore */
      }
    }
    video.muted = true;
    return video;
  }

  /* ---------------- نمودار ---------------- */

  private drawChartScene(
    scene: ChartScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: 900 });

    const items = scene.chart.items.slice(0, 8);
    const values = items.map((item) => {
      const parsed = parseFaNumber(item.value);
      return Number.isFinite(parsed) ? parsed : 0;
    });
    const maxValue = Math.max(1, ...values);
    const totalValue = values.reduce((sum, value) => sum + value, 0);
    const u = clamp(local / Math.max(scene.duration, 0.01));
    const unit = scene.chart.unit ?? '';
    const kind = normalizeChartKind(scene.chart.chartType);
    // پک اینفوگرافیک ریتمیک: عدد نمایشی از صفر شمرده می‌شود؛ بدون تنظیم، همان عدد ثابت
    const rhythm = scene.chart.rhythm === true;
    const shownValue = (index: number) =>
      rhythm ? countUp(values[index] ?? 0, u, 0.1 + index * 0.06, 0.6) : values[index] ?? 0;

    const panelX = 96;
    const panelY = 226;
    const panelW = STAGE_W - panelX * 2;
    const panelH = 660 - panelY;
    /**
     * زوم کارت نمودار: کل پنل حول مرکز خودش باز/بسته می‌شود. همین ضریب در
     * ثبتِ ناحیه‌های کلیک هم به کار می‌رود (۲٫۳۴٫۰) تا کلیک با آنچه دیده
     * می‌شود جور باشد.
     */
    const panelScale = this.cardScale(this.ease(clamp(local / 0.5)), this.cardsStill(scene));
    ctx.save();
    this.scaleAbout(panelX + panelW / 2, panelY + panelH / 2, panelScale);
    ctx.save();
    ctx.globalAlpha *= alpha;
    drawGlassPanel(ctx, panelX, panelY, panelW, panelH, pal, accent, this.glass);
    ctx.restore();

    const inner = {
      x: panelX + 34,
      y: panelY + 34,
      w: panelW - 68,
      h: panelH - 68,
    };

    if (kind === 'donut') {
      // پوسته‌های قدیمی همان پالت ثابت قبلی را نگه می‌دارند تا خروجی‌شان
      // تغییر نکند؛ پوسته‌های تازه پالت هم‌خانواده‌ی لهجه می‌گیرند. (۱٫۹۷٫۰)
      const palette = pal.legacy
        ? ['#38e8c8', '#4aa8ff', '#a78bfa', '#ff9f43', '#ff5d8f', '#c9f24d']
        : accentHarmony(accent, 6);
      // با ریتم روشن، دونات هم پالت هامونی می‌گیرد؛ وگرنه همان پالت قبلی
      const colorAt = (i: number) =>
        rhythm ? harmonicColor(i, accent) : i === 0 ? accent : palette[i % palette.length];
      const cx = inner.x + inner.w * 0.68;
      const cy = inner.y + inner.h / 2;
      const radius = Math.min(inner.h * 0.4, inner.w * 0.2);
      const ring = radius * 0.34;
      let start = -Math.PI / 2;

      ctx.save();
      ctx.globalAlpha *= alpha;

      // ریل پس‌زمینه با هاله‌ی نرم لهجه
      ctx.save();
      ctx.shadowColor = hexToRgba(accent, 0.45);
      ctx.shadowBlur = 46;
      ctx.beginPath();
      ctx.arc(cx, cy, radius - ring / 2, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(pal.ink, 0.05);
      ctx.lineWidth = ring;
      ctx.stroke();
      ctx.restore();

      const gap = 0.02;
      items.forEach((item, i) => {
        const share = totalValue ? values[i] / totalValue : 1 / Math.max(items.length, 1);
        const sweep = share * Math.PI * 2 * this.ease(clamp((u - i * 0.05) / 0.5));
        if (sweep <= 0.004) return;
        const from = start + gap;
        const to = start + Math.max(gap + 0.004, sweep - gap);
        // قطعه‌های بلند سرِ گرد می‌گیرند؛ قطعه‌های ریز صاف می‌مانند تا روی هم نیفتند
        ctx.save();
        ctx.shadowColor = hexToRgba(colorAt(i), 0.4);
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(cx, cy, radius - ring / 2, from, to);
        ctx.strokeStyle = colorAt(i);
        ctx.lineWidth = ring;
        ctx.lineCap = sweep > 0.22 ? 'round' : 'butt';
        ctx.stroke();
        ctx.restore();
        start += sweep;
      });

      // قرص مرکزی: عدد مجموع داخل یک کارت کوچک گرد، نه متن لخت
      const totalText = `${faNumber(Math.round(rhythm ? countUp(totalValue, u, 0.1, 0.7) : totalValue))}${unit ? ` ${unit}` : ''}`;
      ctx.save();
      ctx.font = '800 30px Vazirmatn, system-ui, sans-serif';
      const chipW = Math.min(radius * 1.25, ctx.measureText(totalText).width + 56);
      const chipH = 84;
      rr(ctx, cx - chipW / 2, cy - chipH / 2 - 2, chipW, chipH, 24);
      ctx.fillStyle = hexToRgba(pal.ink, 0.05);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 0.3);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      drawText(ctx, totalText, cx, cy + 4, { size: 30, weight: 800, color: pal.ink, align: 'center' });
      drawText(ctx, 'مجموع', cx, cy + 28, {
        size: 12,
        weight: 500,
        color: pal.inkFaint,
        align: 'center',
      });

      // راهنمای رنگ‌ها: هر ردیف یک چیپ گرد با نقطه‌ی رنگی و قرص عدد
      const legendW = Math.min(390, inner.w * 0.38);
      const legendX = inner.x + 10;
      const rowH = Math.min(56, inner.h / Math.max(items.length, 1));
      const legendTop = cy - (rowH * items.length) / 2;
      items.forEach((item, i) => {
        const y = legendTop + i * rowH;
        const chipTop = y + 2;
        rr(ctx, legendX, chipTop, legendW, rowH - 8, 14);
        ctx.fillStyle = i === 0 ? hexToRgba(accent, 0.08) : hexToRgba(pal.ink, 0.035);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(legendX + legendW - 18, chipTop + (rowH - 8) / 2, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = colorAt(i);
        ctx.fill();
        drawText(ctx, item.label, legendX + legendW - 34, chipTop + (rowH - 8) / 2 + 5, {
          size: 15.5,
          weight: 600,
          color: pal.ink,
          maxWidth: 200,
        });
        drawValueChip(
          ctx,
          `${faNumber(Math.round(shownValue(i)))}${unit}`,
          legendX + 86,
          chipTop + (rowH - 8) / 2 + 7,
          pal,
          accent,
          { align: 'center', size: 13.5 },
        );
        /** هر ردیفِ راهنمای دونات: انتخاب و ویرایشِ همان مورد (۲٫۳۴٫۰) */
        this.markPanelHit(`item-${i}`, legendX, chipTop, legendW, rowH - 8, panelScale, panelX + panelW / 2, panelY + panelH / 2);
      });
      ctx.restore();
      ctx.restore();
      return;
    }

    if (kind === 'line') {
      const chartW = inner.w;
      const chartH = inner.h;
      const padLeft = 90;
      const padBottom = 46;
      const usableW = chartW - padLeft;
      const usableH = chartH - padBottom;
      ctx.save();
      ctx.globalAlpha *= alpha;
      // شبکه
      ctx.strokeStyle = hexToRgba(pal.ink, 0.08);
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const y = inner.y + (usableH / 4) * i;
        ctx.beginPath();
        ctx.moveTo(inner.x, y);
        ctx.lineTo(inner.x + usableW, y);
        ctx.stroke();
      }
      const stepX = items.length > 1 ? usableW / (items.length - 1) : usableW;
      const points = values.map((value, i) => ({
        x: inner.x + usableW - i * stepX,
        y: inner.y + usableH - (value / maxValue) * usableH * 0.9,
      }));
      // ناحیه‌ی زیر نمودار
      const grad = ctx.createLinearGradient(0, inner.y, 0, inner.y + usableH);
      grad.addColorStop(0, hexToRgba(accent, 0.28));
      grad.addColorStop(1, hexToRgba(accent, 0));
      const progress = this.ease(clamp((u - 0.1) / 0.55));
      const count = Math.max(2, Math.ceil(points.length * progress));
      ctx.beginPath();
      points.slice(0, count).forEach((point, i) => {
        if (i === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.lineTo(points[count - 1]?.x ?? inner.x, inner.y + usableH);
      ctx.lineTo(points[0]?.x ?? inner.x, inner.y + usableH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      points.slice(0, count).forEach((point, i) => {
        if (i === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.shadowColor = hexToRgba(accent, 0.55);
      ctx.shadowBlur = 20;
      ctx.stroke();
      ctx.shadowBlur = 0;

      points.slice(0, count).forEach((point, i) => {
        // نقطه‌ی درخشان: هاله‌ی نرم + هسته‌ی روشن
        ctx.save();
        ctx.shadowColor = hexToRgba(accent, 0.7);
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(pal.ink, 0.95);
        ctx.fill();
        drawText(ctx, items[i]?.label ?? '', point.x, inner.y + usableH + 30, {
          size: 14,
          weight: 600,
          color: pal.inkDim,
          align: 'center',
        });
        /** نقطهٔ خط: یک کادرِ کوچک دورِ همان نقطه (۲٫۳۴٫۰) */
        this.markPanelHit(`item-${i}`, point.x - 34, point.y - 30, 68, 60, panelScale, panelX + panelW / 2, panelY + panelH / 2);
        if (scene.chart.showValues) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(point.x, point.y, 15, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(pal.ink, 0.04);
          ctx.fill();
          ctx.strokeStyle = hexToRgba(accent, 0.3);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
          drawText(ctx, `${faNumber(Math.round(shownValue(i)))}${unit}`, point.x, point.y - 26, {
            size: 13,
            weight: 700,
            color: accent,
            align: 'center',
          });
          if (rhythm && items[i]?.trend) {
            this.drawTrendMark(ctx, items[i].trend!, point.x + 36, point.y - 30, 16, pal, accent);
          }
        }
      });
      ctx.restore();
      ctx.restore();
      return;
    }

    if (kind === 'pie') {
      this.drawPieChart(items, values, inner, pal, accent, alpha, u, unit, panelScale);
      ctx.restore();
      return;
    }

    if (kind === 'share') {
      this.drawShareChart(items, values, inner, pal, accent, alpha, u, unit, panelScale);
      ctx.restore();
      return;
    }

    if (kind === 'people') {
      this.drawPeopleChart(items, values, maxValue, inner, pal, accent, alpha, u, unit, panelScale);
      ctx.restore();
      return;
    }

    if (kind === 'route') {
      this.drawRouteChart(items, values, inner, pal, accent, alpha, u, unit, panelScale);
      ctx.restore();
      return;
    }

    // ستونی/میله‌ای افقی (راست‌چین)
    const rowH = Math.min(74, inner.h / Math.max(items.length, 1));
    const labelWidth = 170;
    const barMax = inner.w - labelWidth - 130;
    ctx.save();
    ctx.globalAlpha *= alpha;
    items.forEach((item, i) => {
      const y = inner.y + i * rowH + rowH * 0.16;
      /** هر ردیفِ نمودار هم انتخاب/ویرایشِ خودش را دارد (۲٫۳۲٫۰) */
      this.markPanelHit(`item-${i}`, inner.x, y - 6, inner.w, rowH - 4, panelScale, panelX + panelW / 2, panelY + panelH / 2);
      const barH = rowH * 0.42;
      const value = rhythm ? countUp(values[i] ?? 0, u, 0.06 + i * 0.07, 0.5) : values[i] ?? 0;
      /**
       * رشد ریتمیک (از ۱٫۹۳٫۰): میله در چند پله‌ی ease-in-out بالا می‌آید،
       * نه یک‌باره و خطی؛ همان ریتم کارت‌ها و تیترهای روزنامه.
       */
      const grow = this.ease(clamp((u - 0.06 - i * 0.07) / 0.45));
      const width = (value / maxValue) * barMax * this.rhythmProgress(grow, 4);
      const right = inner.x + inner.w - 10;
      const isTop = value >= maxValue - 0.001 && width > 1;
      drawText(ctx, item.label, right, y + barH * 0.8, {
        size: 17,
        weight: 600,
        color: pal.ink,
        maxWidth: labelWidth,
      });
      const barRight = right - labelWidth;
      // ریل: کمی بلندتر از میله تا میله داخلش «شنا» کند
      const railH = barH + 10;
      const railY = y - 5;
      rr(ctx, barRight - barMax - 4, railY, barMax + 8, railH, railH / 2);
      ctx.fillStyle = hexToRgba(pal.ink, 0.085);
      ctx.fill();
      rr(ctx, barRight - barMax - 4, railY, barMax + 8, railH, railH / 2);
      ctx.strokeStyle = hexToRgba(pal.ink, 0.09);
      ctx.lineWidth = 1;
      ctx.stroke();
      if (width > 1) {
        ctx.save();
        // سایه‌ی نرم زیر میله + درخشش لهجه
        ctx.shadowColor = hexToRgba(accent, isTop ? 0.55 : 0.3);
        ctx.shadowBlur = isTop ? 26 : 14;
        ctx.shadowOffsetY = isTop ? 8 : 4;
        const grad = ctx.createLinearGradient(barRight, 0, barRight - width, 0);
        grad.addColorStop(0, hexToRgba(accent, 0.95));
        grad.addColorStop(1, hexToRgba(accent, 0.42));
        rr(ctx, barRight - width, y, width, barH, barH / 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
        // درخشش بالای میله
        ctx.save();
        rr(ctx, barRight - width + barH * 0.2, y + 3, Math.max(4, width - barH * 0.4), barH * 0.32, barH * 0.16);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fill();
        ctx.restore();
      }
      if (scene.chart.showValues) {
        // قرص عدد دقیقاً سرِ میله می‌نشیند، نه در ستونی دور از آن
        drawValueChip(
          ctx,
          `${faNumber(Math.round(value))}${unit}`,
          Math.max(inner.x + 2, barRight - width - 12),
          y + barH * 0.82,
          pal,
          accent,
          { align: 'right', size: 14, strong: isTop },
        );
        if (rhythm && item.trend) {
          this.drawTrendMark(ctx, item.trend, inner.x + 118, y + barH * 0.45, 18, pal, accent);
        }
      }
    });
    ctx.restore();
    ctx.restore();
  }

  /* ---------------- لاین‌گرافی: مسیر پیش‌رونده (از ۱٫۶۱٫۰) ---------------- */

  /** یک قطعه خط را با گوشه‌های گرد می‌کشد */
  private strokeTrail(
    ctx: CanvasRenderingContext2D,
    points: Array<{ x: number; y: number }>,
  ): void {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }

  private drawTrailScene(
    project: Project,
    scene: TrailScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -250);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 150, maxWidth: 900 });

    const data = normalizeTrail(scene.trail);
    const color = data.color ?? accent;
    const raw = trailProgress(local, scene.duration, data.speed);
    const progress = this.ease(raw);
    const beats = beatCount(data.beats, scene.duration, this.speechSeconds, data.voiceSync);

    ctx.save();
    ctx.globalAlpha *= alpha;

    const mediaIds = data.images ?? [];
    const cards = mediaIds
      .map((id) => ({ id, image: this.mediaImage(project, id) }))
      .filter((item) => Boolean(item.image));
    const multi = cards.length >= 2;

    type Pt = { x: number; y: number };
    let samples: Pt[] = [];
    let stations: Pt[] = [];
    let stationFractions: number[] = [];
    let labels: string[] = [];
    /** دره‌ی مسیر: برچسب زیر نقطه می‌نشیند تا روی خط نیفتد */
    let labelBelow: boolean[] = [];

    if (multi) {
      // مالتی‌اسکرین: قاب‌ها از راست به چپ، خط از قابی به قاب بعد
      const count = cards.length;
      const gap = 34;
      const cardH = 230;
      const cardW = Math.min(340, (STAGE_W - 220 - gap * (count - 1)) / count);
      const rowW = cardW * count + gap * (count - 1);
      const right = STAGE_W / 2 + rowW / 2;
      const top = 300;
      /** خط اتصال زیر ردیف قاب‌ها می‌رود تا روی تصویرها نیفتد */
      const stationY = top + cardH + 74;
      const centers: Pt[] = [];
      cards.forEach((card, index) => {
        const x = right - index * (cardW + gap) - cardW;
        const centerX = x + cardW / 2;
        centers.push({ x: centerX, y: top + cardH / 2 });
        const appearAt = (index + 0.35) / (count + 0.1);
        const appear = this.ease(clamp((progress - appearAt + 0.22) / 0.22));
        ctx.save();
        ctx.globalAlpha *= appear;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 40;
        ctx.shadowOffsetY = 16;
        rr(ctx, x, top, cardW, cardH, 22);
        ctx.fillStyle = pal.panel;
        ctx.fill();
        ctx.restore();
        ctx.save();
        rr(ctx, x, top, cardW, cardH, 22);
        ctx.clip();
        if (card.image) {
          const zoom = 1 + 0.05 * this.ease(clamp(local / Math.max(1, scene.duration)));
          const rect = coverRect(card.image, cardW, cardH, zoom, 0, 0);
          ctx.drawImage(card.image, rect.sx, rect.sy, rect.sw, rect.sh, x, top, cardW, cardH);
        }
        ctx.restore();
        rr(ctx, x, top, cardW, cardH, 22);
        ctx.strokeStyle = hexToRgba(color, 0.28);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // ساقه‌ی کوتاه از پای قاب تا خط اتصال
        const stem = this.ease(clamp((progress - appearAt) / 0.14));
        if (stem > 0.01) {
          ctx.save();
          ctx.globalAlpha *= stem;
          ctx.strokeStyle = hexToRgba(color, 0.3);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(centerX, top + cardH);
          ctx.lineTo(centerX, stationY - 12);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      });
      // مسیر بین قاب‌ها: قوسی ملایم زیر ردیف، از قاب راست به قاب چپ
      const route: Pt[] = [];
      const nodes = centers.map((center) => ({ x: center.x, y: stationY }));
      for (let i = 0; i < nodes.length - 1; i += 1) {
        const from = nodes[i];
        const to = nodes[i + 1];
        const dip = stationY + 52;
        for (let s = 0; s <= 22; s += 1) {
          const t = s / 22;
          const u = 1 - t;
          route.push({
            x: u * u * from.x + 2 * u * t * ((from.x + to.x) / 2) + t * t * to.x,
            y: u * u * from.y + 2 * u * t * dip + t * t * to.y,
          });
        }
      }
      samples = route;
      stations = nodes;
      stationFractions = nodes.map((_, index) => (nodes.length > 1 ? index / (nodes.length - 1) : 0));
      labels = [];
    } else {
      const toStage = (point: Pt) => ({ x: point.x * STAGE_W, y: point.y * STAGE_H });
      const normalized = data.points.map((point) => ({ x: point.x, y: point.y }));
      const sampled = samplePath(normalized, data.mode, data.mode === 'free' ? 1 : 22);
      samples = sampled.map(toStage);
      stations = normalized.map(toStage);
      stationFractions = stationProgress(sampled, normalized);
      labels = data.labels ?? [];
      labelBelow = normalized.map((point, index) => {
        const before = normalized[index - 1] ?? point;
        const after = normalized[index + 1] ?? point;
        // در مختصات استیج، y بزرگ‌تر یعنی پایین‌تر
        return point.y > before.y && point.y >= after.y;
      });
    }

    // ریل نقطه‌چین: ادامه‌ی مسیر که هنوز کشیده نشده
    ctx.save();
    ctx.globalAlpha *= 0.55;
    ctx.strokeStyle = hexToRgba(pal.ink, 0.24);
    ctx.lineWidth = Math.max(2, data.width * 0.8);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([1.5, 15]);
    this.strokeTrail(ctx, samples);
    ctx.restore();

    // بخش پیش‌رو
    const drawn = trailSlice(samples, progress);
    if (drawn.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (data.glow) {
        ctx.save();
        ctx.shadowColor = hexToRgba(color, 0.55);
        ctx.shadowBlur = 26;
        ctx.strokeStyle = hexToRgba(color, 0.9);
        ctx.lineWidth = data.width;
        this.strokeTrail(ctx, drawn);
        ctx.restore();
      }
      const grad = ctx.createLinearGradient(drawn[0].x, drawn[0].y, drawn[drawn.length - 1].x, drawn[drawn.length - 1].y);
      grad.addColorStop(0, hexToRgba(color, 0.55));
      grad.addColorStop(1, color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = data.width;
      this.strokeTrail(ctx, drawn);
      ctx.restore();
    }

    // ضرب‌های ریتم روی مسیر
    const totalLength = trailLength(samples);
    if (totalLength > 0 && progress > 0.02) {
      for (let index = 0; index < beats; index += 1) {
        const at = (index + 0.5) / beats;
        const pulse = beatPulse(progress, at);
        if (pulse <= 0.001) continue;
        const point = trailSlice(samples, at).slice(-1)[0];
        if (!point) continue;
        const size = 4 + 12 * pulse;
        ctx.beginPath();
        ctx.arc(point.x, point.y, size, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(color, 0.65 * pulse);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(color, 0.95 * pulse);
        ctx.fill();
      }
    }

    // ایستگاه‌ها و برچسب‌ها، وقتی خط به آن‌ها می‌رسد
    stations.forEach((station, index) => {
      const fraction = stationFractions[index] ?? 0;
      const reached = progress >= fraction - 0.001;
      if (!reached) return;
      const since = clamp((progress - fraction) / 0.12);
      ctx.save();
      ctx.globalAlpha *= since;
      ctx.beginPath();
      ctx.arc(station.x, station.y, multi ? 15 : 9, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(color, 0.22);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(station.x, station.y, multi ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      const label = labels[index]?.trim();
      if (label && !multi) {
        const size = 15;
        ctx.font = font(size, 600);
        const width = Math.min(300, ctx.measureText(label).width + 22);
        const chipY = labelBelow[index] ? station.y + 12 : station.y - 38;
        rr(ctx, station.x - width / 2, chipY, width, 28, 14);
        ctx.fillStyle = hexToRgba(pal.panelStrong, 0.92);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(color, 0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
        drawText(ctx, label, station.x + width / 2 - 11, chipY + 19, {
          size,
          weight: 600,
          color: pal.ink,
          align: 'right',
          maxWidth: width - 22,
        });
      }
      ctx.restore();
    });

    // نقطه‌ی نوک
    if (data.tip && drawn.length > 1 && progress < 0.999) {
      const tip = drawn[drawn.length - 1];
      const beat = 1 + Math.sin(local * 7) * 0.12;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 16 * beat, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(color, 0.22);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7 * beat, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 3 * beat, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
    }

    ctx.restore();
  }

  /* ---------------- کارها و تقویم: عناصر گزارشی (از ۱٫۶۲٫۰) ---------------- */

  private drawReportScene(
    scene: ReportScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const data = normalizeReport(scene.report);
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.1, -320);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 150, maxWidth: 860 });

    ctx.save();
    ctx.globalAlpha *= alpha;
    if (data.mode === 'done' || data.mode === 'todo') {
      this.drawReportChecklist(data, data.mode, local, scene.duration, scenePal, accent);
    } else if (data.mode === 'gantt') {
      this.drawReportGantt(data, local, scene.duration, scenePal, accent);
    } else {
      this.drawReportCalendar(data, local, scene.duration, scenePal, accent);
    }
    ctx.restore();
  }

  /** تقویم شمسی با بازه‌ی انتخاب‌شده: روزها یکی‌یکی روشن می‌شوند */
  private drawReportCalendar(
    data: ReportData,
    local: number,
    duration: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const startMonth = { y: data.start.y, m: data.start.m };
    const endMonth = { y: data.end.y, m: data.end.m };
    const twoUp = startMonth.y !== endMonth.y || startMonth.m !== endMonth.m;
    const panels = twoUp ? [startMonth, endMonth] : [startMonth];
    const width = 470;
    const height = 436;
    const gap = 38;
    const totalW = panels.length * width + (panels.length - 1) * gap;
    const left = (STAGE_W - totalW) / 2;
    const top = 272;
    const pad = 22;
    const colW = (width - pad * 2) / 7;
    const rowH = 46;
    const enter = this.ease(clamp(local / 0.45));
    const startDay = jdateToDay(data.start);
    const endDay = jdateToDay(data.end);
    const span = Math.max(1, endDay - startDay);
    const sweep = clamp((local - 0.55) / Math.max(1.2, duration * 0.4));
    const today = todayJalali();

    ctx.save();
    ctx.globalAlpha *= enter;

    panels.forEach((panel, panelIndex) => {
      const px = left + panelIndex * (width + gap);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      rr(ctx, px, top, width, height, 24);
      ctx.fillStyle = pal.panel;
      ctx.fill();
      ctx.restore();
      rr(ctx, px, top, width, height, 24);
      ctx.strokeStyle = hexToRgba(accent, 0.18);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const nameW = drawText(ctx, JALALI_MONTHS[panel.m - 1], px + width - pad, top + 44, {
        size: 22,
        weight: 700,
        color: pal.ink,
      });
      drawText(ctx, toFa(panel.y), px + width - pad - nameW - 10, top + 44, {
        size: 15.5,
        weight: 600,
        color: hexToRgba(pal.ink, 0.5),
      });

      JALALI_WEEKDAYS.forEach((label, index) => {
        drawText(ctx, label, px + width - pad - colW * index - colW / 2, top + 76, {
          size: 13,
          weight: 600,
          color: hexToRgba(pal.ink, 0.42),
          align: 'center',
        });
      });

      const gridTop = top + 96;
      monthGrid(panel.y, panel.m).forEach((cell, index) => {
        if (!cell) return;
        const col = index % 7;
        const row = Math.floor(index / 7);
        const cx = px + width - pad - colW * col - colW / 2;
        const cy = gridTop + row * rowH + rowH / 2;
        const inRange = betweenJDate(cell, data.start, data.end);
        const offset = jdateToDay(cell) - startDay;
        const reached = inRange && sweep >= offset / span;
        const isStart = sameJDate(cell, data.start);
        const isEnd = sameJDate(cell, data.end);
        const isToday = sameJDate(cell, today);

        if (reached && !isStart && !isEnd) {
          ctx.save();
          ctx.fillStyle = hexToRgba(accent, 0.18);
          rr(ctx, cx - colW / 2 + 4, cy - rowH / 2 + 3, colW - 8, rowH - 6, 10);
          ctx.fill();
          ctx.restore();
        }
        if (isToday) {
          ctx.beginPath();
          ctx.arc(cx, cy, 16.5, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(pal.ink, 0.3);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        if ((isStart || isEnd) && reached) {
          ctx.beginPath();
          ctx.arc(cx, cy, 16, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
        }
        ctx.save();
        ctx.globalAlpha *= inRange ? 1 : 0.82;
        drawText(ctx, toFa(cell.d), cx, cy + 5, {
          size: 15.5,
          weight: isStart || isEnd ? 700 : 500,
          color:
            (isStart || isEnd) && reached
              ? '#04120f'
              : hexToRgba(pal.ink, reached ? 0.95 : 0.6),
          align: 'center',
        });
        ctx.restore();
      });

      // پانوشت کارت: سر و ته بازه
      const note =
        panelIndex === 0 ? `از ${formatJDateLong(data.start)}` : `تا ${formatJDateLong(data.end)}`;
      drawText(ctx, note, px + width - pad, top + height - 22, {
        size: 13,
        weight: 600,
        color: hexToRgba(accent, 0.8),
      });
    });

    // خلاصه‌ی بازه زیر تقویم
    const summary = `${formatJDate(data.start)} تا ${formatJDate(data.end)} · ${toFa(
      rangeDays(data.start, data.end),
    )} روز`;
    ctx.font = font(15, 600);
    const pillW = ctx.measureText(summary).width + 44;
    const pillX = (STAGE_W - pillW) / 2;
    const pillY = top + height + 26;
    drawPill(ctx, pillX, pillY, pillW, 42, hexToRgba(accent, 0.12), hexToRgba(accent, 0.3), 21);
    drawText(ctx, summary, STAGE_W / 2, pillY + 27, {
      size: 15,
      weight: 600,
      color: accent,
      align: 'center',
    });

    ctx.restore();
  }

  /** فهرست کارها: انجام‌شده با تیک و خط‌خوردگی، باقی‌مانده با نبض */
  private drawReportChecklist(
    data: ReportData,
    mode: 'done' | 'todo',
    local: number,
    duration: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const isDone = mode === 'done';
    const items = data.items.filter((item) => (isDone ? item.done : !item.done));
    const progress = reportProgress(data);
    const cardW = 1000;
    const cardX = (STAGE_W - cardW) / 2;
    const headY = 236;
    const rowH = 66;
    const rowGap = 12;
    const rows = items.slice(0, 6);
    const rowsTop = headY + 100;
    const step = Math.min(0.17, (Math.max(1, duration) * 0.42) / Math.max(1, rows.length + 1));

    // نشان وضعیت (راست) و درصد (چپ)
    const chipLabel = isDone
      ? `${toFa(progress.done)} از ${toFa(progress.total)} کار انجام شد`
      : `${toFa(progress.total - progress.done)} کار باقی مانده`;
    ctx.font = font(14.5, 600);
    const chipW = ctx.measureText(chipLabel).width + 40;
    drawPill(
      ctx,
      cardX + cardW - chipW,
      headY,
      chipW,
      40,
      hexToRgba(accent, 0.12),
      hexToRgba(accent, 0.34),
      20,
    );
    drawText(ctx, chipLabel, cardX + cardW - 20, headY + 26, {
      size: 14.5,
      weight: 600,
      color: accent,
    });
    if (data.showPercent) {
      const percentText = `${toFa(progress.percent)}٪`;
      const percentW = drawText(ctx, percentText, cardX + 92, headY + 34, {
        size: 28,
        weight: 800,
        color: pal.ink,
      });
      drawText(ctx, 'پیشرفت', cardX + 92 - percentW - 8, headY + 34, {
        size: 12.5,
        weight: 600,
        color: hexToRgba(pal.ink, 0.45),
      });
    }

    // نوار پیشرفت (از راست پر می‌شود)
    const barY = headY + 58;
    rr(ctx, cardX, barY, cardW, 7, 4);
    ctx.fillStyle = hexToRgba(pal.ink, 0.1);
    ctx.fill();
    // نوار پیشرفت پله‌ای (۱٫۹۳٫۰): هر پله با ease پر می‌شود
    const fill = this.rhythmProgress(this.ease(clamp((local - 0.2) / 0.7)), 5) * (progress.percent / 100);
    if (fill > 0.002) {
      rr(ctx, cardX + cardW * (1 - fill), barY, cardW * fill, 7, 4);
      ctx.fillStyle = accent;
      ctx.fill();
    }

    if (!rows.length) {
      const message = isDone ? 'هنوز کاری انجام نشده است' : 'همه‌ی کارها انجام شده است';
      drawText(ctx, message, STAGE_W / 2, rowsTop + 96, {
        size: 22,
        weight: 600,
        color: hexToRgba(pal.ink, 0.45),
        align: 'center',
      });
    }

    rows.forEach((item, index) => {
      const at = 0.3 + index * step;
      const appear = this.ease(clamp((local - at) / 0.3));
      if (appear <= 0.002) return;
      const y = rowsTop + index * (rowH + rowGap);
      const slide = (1 - appear) * 16;
      ctx.save();
      ctx.globalAlpha *= appear;

      rr(ctx, cardX, y + slide, cardW, rowH, 18);
      ctx.fillStyle = isDone ? hexToRgba(accent, 0.08) : pal.panel;
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, isDone ? 0.24 : 0.12);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const cy = y + slide + rowH / 2;
      const circleX = cardX + cardW - 44;
      const tick = isDone ? this.ease(clamp((local - at - 0.22) / 0.3)) : 0;

      ctx.beginPath();
      ctx.arc(circleX, cy, 15, 0, Math.PI * 2);
      if (isDone) {
        ctx.fillStyle = hexToRgba(accent, 0.2 + 0.8 * tick);
        ctx.strokeStyle = accent;
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0)';
        ctx.strokeStyle = hexToRgba(pal.ink, 0.26);
      }
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (isDone && tick > 0.01) {
        ctx.save();
        ctx.strokeStyle = '#04120f';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        const a = { x: circleX - 6, y: cy + 0.5 };
        const b = { x: circleX - 1.4, y: cy + 5 };
        const c = { x: circleX + 6.5, y: cy - 5.5 };
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        const first = clamp(tick / 0.45);
        ctx.lineTo(a.x + (b.x - a.x) * first, a.y + (b.y - a.y) * first);
        if (tick > 0.45) {
          const second = clamp((tick - 0.45) / 0.55);
          ctx.lineTo(b.x + (c.x - b.x) * second, b.y + (c.y - b.y) * second);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (!isDone) {
        const pulse = (Math.sin(local * 2.4 + index) + 1) / 2;
        ctx.beginPath();
        ctx.arc(circleX, cy, 15 + 4.5 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(accent, 0.2 * (1 - pulse));
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      const textRight = circleX - 36;
      const textWidth = drawText(ctx, item.text, textRight, cy + 7, {
        size: 19,
        weight: 600,
        color: isDone ? hexToRgba(pal.ink, 0.78) : pal.ink,
        maxWidth: cardW - 340,
      });
      if (isDone) {
        const strike = this.ease(clamp((local - at - 0.45) / 0.4));
        if (strike > 0.01) {
          ctx.save();
          ctx.strokeStyle = hexToRgba(pal.ink, 0.4);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(textRight, cy + 1);
          ctx.lineTo(textRight - textWidth * strike, cy + 1);
          ctx.stroke();
          ctx.restore();
        }
      }

      const owner = item.owner.trim();
      if (owner) {
        ctx.font = font(12.5, 600);
        const ownerW = ctx.measureText(owner).width + 26;
        drawPill(
          ctx,
          cardX + 24,
          cy - 15,
          ownerW,
          30,
          hexToRgba(pal.ink, 0.05),
          hexToRgba(accent, 0.22),
          15,
        );
        drawText(ctx, owner, cardX + 24 + ownerW / 2, cy + 5, {
          size: 12.5,
          weight: 600,
          color: hexToRgba(pal.ink, 0.7),
          align: 'center',
        });
      }
      ctx.restore();
    });

    const overflow = items.length - rows.length;
    if (overflow > 0) {
      drawText(ctx, `${toFa(overflow)} کار دیگر`, cardX + 8, rowsTop + rows.length * (rowH + rowGap) + 6, {
        size: 13,
        weight: 600,
        color: hexToRgba(pal.ink, 0.45),
      });
    }
  }

  /** زمان‌بندی مرحله‌ای: هر کار یک سهم از بازه، از راست به چپ */
  private drawReportGantt(
    data: ReportData,
    local: number,
    duration: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const progress = reportProgress(data);
    const cardX = 210;
    const cardW = 1180;
    const top = 244;
    const labelW = 250;
    const barsLeft = cardX + 46;
    const barsRight = cardX + cardW - labelW - 30;
    const barsW = Math.max(120, barsRight - barsLeft);
    const startDay = jdateToDay(data.start);
    const endDay = jdateToDay(data.end);
    const span = Math.max(1, endDay - startDay + 1);
    const rows = data.items.slice(0, 6);
    const rowH = 56;
    const rowGap = 12;
    const axisY = top + 62;
    const rowsTop = axisY + 26;
    const cardH = rowsTop - top + rows.length * (rowH + rowGap) + 40;

    rr(ctx, cardX, top, cardW, cardH, 26);
    ctx.fillStyle = pal.panel;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 0.16);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /** نسبت ۰ = ابتدای بازه در سمت راست، ۱ = انتهای بازه در سمت چپ */
    const xAt = (ratio: number) => barsRight - barsW * ratio;

    // تیک ماه‌ها
    let cursor = { y: data.start.y, m: data.start.m };
    for (let guard = 0; guard < 14; guard += 1) {
      const monthStart = jdateToDay({ y: cursor.y, m: cursor.m, d: 1 });
      if (monthStart > endDay) break;
      if (monthStart >= startDay) {
        const x = xAt((monthStart - startDay) / span);
        ctx.beginPath();
        ctx.moveTo(x, axisY);
        ctx.lineTo(x, rowsTop + rows.length * (rowH + rowGap) - rowGap);
        ctx.strokeStyle = hexToRgba(pal.ink, 0.07);
        ctx.lineWidth = 1;
        ctx.stroke();
        const label = `${JALALI_MONTHS[cursor.m - 1]}${cursor.m === 1 ? ` ${toFa(cursor.y)}` : ''}`;
        drawText(ctx, label, clamp(x, barsLeft + 30, barsRight - 30), top + 34, {
          size: 12.5,
          weight: 600,
          color: hexToRgba(pal.ink, 0.5),
          align: 'center',
        });
      }
      const next = nextMonth(cursor.y, cursor.m);
      cursor = { y: next.y, m: next.m };
    }

    // خط امروز
    const today = todayJalali();
    const todayDay = jdateToDay(today);
    if (todayDay >= startDay && todayDay <= endDay) {
      const x = xAt((todayDay - startDay) / span);
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(x, axisY - 6);
      ctx.lineTo(x, rowsTop + rows.length * (rowH + rowGap) - rowGap);
      ctx.strokeStyle = hexToRgba(accent, 0.55);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      const chip = 'امروز';
      ctx.font = font(11.5, 600);
      const chipW = ctx.measureText(chip).width + 22;
      const chipX = clamp(x - chipW / 2, cardX + 8, cardX + cardW - chipW - 8);
      drawPill(ctx, chipX, top - 34, chipW, 24, hexToRgba(accent, 0.16), hexToRgba(accent, 0.4), 12);
      drawText(ctx, chip, chipX + chipW / 2, top - 17, {
        size: 11.5,
        weight: 600,
        color: accent,
        align: 'center',
      });
    }

    rows.forEach((item, index) => {
      const slot = scheduleItem(data, index);
      const rowY = rowsTop + index * (rowH + rowGap);
      const at = 0.3 + index * 0.11;
      const appear = this.ease(clamp((local - at) / 0.34));
      const grow = this.ease(clamp((local - at - 0.06) / Math.min(0.9, Math.max(0.45, duration * 0.28))));
      ctx.save();
      ctx.globalAlpha *= appear;

      // برچسب کار
      drawText(ctx, item.text, cardX + cardW - 30, rowY + 22, {
        size: 16.5,
        weight: 600,
        color: item.done ? hexToRgba(pal.ink, 0.86) : pal.ink,
        maxWidth: labelW - 12,
      });
      const owner = item.owner.trim();
      drawText(
        ctx,
        owner || `${formatJDate(slot.from)} – ${formatJDate(slot.to)}`,
        cardX + cardW - 30,
        rowY + 43,
        {
          size: 11.5,
          weight: 500,
          color: hexToRgba(pal.ink, 0.42),
          maxWidth: labelW - 12,
        },
      );

      // میله
      const fullW = Math.max(6, barsW * slot.widthRatio);
      const rightEdge = xAt(slot.startRatio);
      const width = fullW * grow;
      if (width > 1) {
        const barH = 26;
        const barY = rowY + rowH / 2 - barH / 2 - 2;
        const barX = rightEdge - width;
        if (item.done) {
          const grad = ctx.createLinearGradient(barX, 0, barX + width, 0);
          grad.addColorStop(0, hexToRgba(accent, 0.65));
          grad.addColorStop(1, accent);
          rr(ctx, barX, barY, width, barH, 13);
          ctx.fillStyle = grad;
          ctx.fill();
        } else {
          rr(ctx, barX, barY, width, barH, 13);
          ctx.fillStyle = hexToRgba(accent, 0.12);
          ctx.fill();
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = hexToRgba(accent, 0.5);
          ctx.lineWidth = 1.3;
          rr(ctx, barX + 0.5, barY + 0.5, Math.max(2, width - 1), barH - 1, 13);
          ctx.stroke();
          ctx.restore();
        }
        // نقطه‌ی سرِ میله
        if (grow > 0.02) {
          ctx.beginPath();
          ctx.arc(rightEdge, barY + barH / 2, 4, 0, Math.PI * 2);
          ctx.fillStyle = item.done ? '#04120f' : accent;
          ctx.fill();
        }
      }
      ctx.restore();
    });

    // نوار پیشرفت و درصد
    const barY = rowsTop + rows.length * (rowH + rowGap) + 4;
    rr(ctx, barsLeft, barY, barsW, 6, 3);
    ctx.fillStyle = hexToRgba(pal.ink, 0.16);
    ctx.fill();
    // نوار پیشرفت پله‌ای (۱٫۹۳٫۰): هر پله با ease پر می‌شود
    const fill = this.rhythmProgress(this.ease(clamp((local - 0.2) / 0.7)), 5) * (progress.percent / 100);
    if (fill > 0.002) {
      rr(ctx, barsRight - barsW * fill, barY, barsW * fill, 6, 3);
      ctx.fillStyle = accent;
      ctx.fill();
    }
    if (data.showPercent) {
      drawText(ctx, `${toFa(progress.percent)}٪ پیشرفت`, cardX + 24, barY + 24, {
        size: 12.5,
        weight: 600,
        color: hexToRgba(pal.ink, 0.5),
        align: 'left',
      });
      drawText(
        ctx,
        `${toFa(progress.done)} از ${toFa(progress.total)} کار`,
        cardX + cardW - 24,
        barY + 24,
        { size: 12.5, weight: 600, color: hexToRgba(pal.ink, 0.5) },
      );
    }

    const overflow = data.items.length - rows.length;
    if (overflow > 0) {
      drawText(ctx, `${toFa(overflow)} کار دیگر`, cardX + 24, top + 34, {
        size: 12.5,
        weight: 600,
        color: hexToRgba(pal.ink, 0.45),
      });
    }
  }

  /* ---------------- کارت شبکه‌ی اجتماعی (از ۱٫۶۰٫۰) ---------------- */

  /** آواتار گرد: تصویر اگر هست، وگرنه حرف اول نام روی گرادیان لهجه */
  private drawSocialAvatar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    image: HTMLImageElement | null,
    author: string,
    accent: string,
    ring = true,
  ): void {
    ctx.save();
    if (ring) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(accent, 0.75);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    if (image) {
      const rect = coverRect(image, radius * 2, radius * 2, 1.04, 0, 0);
      ctx.drawImage(
        image,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        cx - radius,
        cy - radius,
        radius * 2,
        radius * 2,
      );
    } else {
      const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      grad.addColorStop(0, hexToRgba(accent, 0.9));
      grad.addColorStop(1, hexToRgba('#4aa8ff', 0.85));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
    ctx.restore();
    if (!image) {
      drawText(ctx, avatarInitial(author), cx, cy + radius * 0.34, {
        size: radius * 1.05,
        weight: 800,
        color: '#04070c',
        align: 'center',
      });
    }
    ctx.restore();
  }

  /** تیک آبی حساب تأییدشده */
  private drawVerifiedBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    accent: string,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#04070c';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.2, cy);
    ctx.lineTo(cx - size * 0.03, cy + size * 0.17);
    ctx.lineTo(cx + size * 0.22, cy - size * 0.17);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * سرِ کارت: آواتار سمت راست و نام/هندل سمت چپش (جهت راست‌به‌چپ).
   * `right` لبه‌ی راست کارت و `top` بالای ردیف است.
   */
  private drawSocialHeader(
    ctx: CanvasRenderingContext2D,
    data: SocialData,
    avatar: HTMLImageElement | null,
    right: number,
    top: number,
    radius: number,
    accent: string,
    pal: Palette,
    opacity: number,
    light = false,
  ): void {
    ctx.save();
    ctx.globalAlpha *= opacity;
    this.drawSocialAvatar(ctx, right - radius, top + radius, radius, avatar, data.author, accent);
    const textRight = right - radius * 2 - 16;
    const nameSize = radius * 0.68;
    ctx.font = font(nameSize, 700);
    const nameWidth = Math.min(320, ctx.measureText(data.author).width);
    drawText(ctx, data.author, textRight, top + radius * 0.82, {
      size: nameSize,
      weight: 700,
      color: light ? '#f4f8ff' : pal.ink,
      maxWidth: 320,
    });
    if (data.verified) {
      this.drawVerifiedBadge(ctx, textRight - nameWidth - 12, top + radius * 0.62, 15, accent);
    }
    drawText(ctx, data.handle, textRight, top + radius * 1.62, {
      size: radius * 0.5,
      weight: 500,
      color: light ? 'rgba(244,248,255,0.72)' : pal.inkFaint,
      maxWidth: 320,
    });
    ctx.restore();
  }

  /** کپشن با هشتگ‌های رنگی: واژه‌به‌واژه چیده و از راست پر می‌شود */
  private drawSocialCaption(
    ctx: CanvasRenderingContext2D,
    caption: string,
    hashtags: string[],
    right: number,
    top: number,
    options: {
      size: number;
      weight: number;
      color: string;
      tagColor: string;
      maxWidth: number;
      lineHeight: number;
      maxLines: number;
      progress: number;
    },
  ): number {
    const runs = splitCaption(caption, hashtags);
    ctx.save();
    ctx.font = font(options.size, options.weight);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    const space = ctx.measureText(' ').width;
    type Token = { text: string; tag: boolean; width: number };
    const tokens: Token[] = [];
    runs.forEach((run) => {
      run.text.split(/(\s+)/).forEach((chunk) => {
        if (!chunk) return;
        if (/^\s+$/.test(chunk)) {
          if (tokens.length) tokens[tokens.length - 1].width += space;
          else tokens.push({ text: '', tag: false, width: space });
          return;
        }
        tokens.push({ text: chunk, tag: run.tag, width: ctx.measureText(chunk).width });
      });
    });
    const lines: Token[][] = [];
    let line: Token[] = [];
    let width = 0;
    tokens.forEach((token) => {
      const next = width + token.width;
      if (line.length && next > options.maxWidth) {
        lines.push(line);
        line = [token];
        width = token.width;
      } else {
        line.push(token);
        width = next;
      }
    });
    if (line.length) lines.push(line);
    const shown = lines.slice(0, options.maxLines);
    const total = shown.reduce((sum, item) => sum + item.length, 0);
    const reveal = clamp(options.progress) * total;
    let drawn = 0;
    shown.forEach((items, lineIndex) => {
      const baseline = top + lineIndex * options.lineHeight;
      let cursor = right;
      items.forEach((token) => {
        drawn += 1;
        if (drawn <= reveal + 0.001 && token.text) {
          ctx.fillStyle = token.tag ? options.tagColor : options.color;
          ctx.fillText(token.text, cursor, baseline);
        }
        cursor -= token.width;
      });
    });
    ctx.restore();
    return shown.length;
  }

  /** ردیف تعامل: قلب، کامنت و بازنشر با شمارنده‌ی فارسی */
  private drawSocialEngagement(
    ctx: CanvasRenderingContext2D,
    data: SocialData,
    right: number,
    y: number,
    pal: Palette,
    opacity: number,
    beat: number,
  ): void {
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.font = font(16, 700);
    const items: Array<{ icon: (cx: number, cy: number, size: number) => void; value: string }> = [
      {
        icon: (cx, cy, size) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy + size * 0.36);
          ctx.bezierCurveTo(
            cx - size * 0.62,
            cy - size * 0.05,
            cx - size * 0.34,
            cy - size * 0.55,
            cx,
            cy - size * 0.2,
          );
          ctx.bezierCurveTo(
            cx + size * 0.34,
            cy - size * 0.55,
            cx + size * 0.62,
            cy - size * 0.05,
            cx,
            cy + size * 0.36,
          );
          ctx.fillStyle = hexToRgba('#ff5d8f', 0.92);
          ctx.fill();
        },
        value: data.likes,
      },
      {
        icon: (cx, cy, size) => {
          ctx.beginPath();
          ctx.arc(cx, cy - size * 0.08, size * 0.4, Math.PI * 0.12, Math.PI * 1.88);
          ctx.strokeStyle = hexToRgba(pal.ink, 0.72);
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - size * 0.4, cy + size * 0.06);
          ctx.lineTo(cx - size * 0.5, cy + size * 0.42);
          ctx.lineTo(cx - size * 0.12, cy + size * 0.3);
          ctx.closePath();
          ctx.fillStyle = hexToRgba(pal.ink, 0.72);
          ctx.fill();
        },
        value: data.comments,
      },
      {
        icon: (cx, cy, size) => {
          ctx.strokeStyle = hexToRgba(pal.ink, 0.58);
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - size * 0.5, cy - size * 0.26);
          ctx.lineTo(cx + size * 0.44, cy - size * 0.26);
          ctx.moveTo(cx + size * 0.16, cy - size * 0.52);
          ctx.lineTo(cx + size * 0.46, cy - size * 0.26);
          ctx.lineTo(cx + size * 0.16, cy);
          ctx.moveTo(cx - size * 0.5, cy + size * 0.3);
          ctx.lineTo(cx + size * 0.44, cy + size * 0.3);
          ctx.stroke();
        },
        value: data.shares,
      },
    ];
    let cursor = right;
    items.forEach((item, index) => {
      const pulse = index === 0 ? 1 + Math.sin(beat * 6) * 0.07 : 1;
      const iconCx = cursor - 11;
      ctx.save();
      ctx.translate(iconCx, y);
      ctx.scale(pulse, pulse);
      ctx.translate(-iconCx, -y);
      item.icon(iconCx, y, 22);
      ctx.restore();
      const valueWidth = ctx.measureText(item.value).width;
      drawText(ctx, item.value, cursor - 30, y + 6, {
        size: 16,
        weight: 700,
        color: pal.inkDim,
      });
      cursor -= 30 + valueWidth + 34;
    });
    ctx.restore();
  }

  /** هشتگ‌ها به‌شکل چیپ‌های کوچک، یکی‌یکی می‌آیند */
  private drawSocialTags(
    ctx: CanvasRenderingContext2D,
    hashtags: string[],
    right: number,
    y: number,
    accent: string,
    progress: number,
  ): void {
    if (!hashtags.length) return;
    ctx.save();
    ctx.font = font(15, 600);
    let cursor = right;
    hashtags.slice(0, 6).forEach((tag, index) => {
      const appear = clamp((progress - 0.35 - index * 0.09) / 0.35);
      const width = ctx.measureText(tag).width + 22;
      if (cursor - width < 40) return;
      if (appear > 0.001) {
        ctx.save();
        ctx.globalAlpha *= appear;
        rr(ctx, cursor - width, y, width, 28, 14);
        ctx.fillStyle = hexToRgba(accent, 0.16);
        ctx.fill();
        drawText(ctx, tag, cursor - 11, y + 19, {
          size: 15,
          weight: 600,
          color: accent,
        });
        ctx.restore();
      }
      cursor -= width + 8;
    });
    ctx.restore();
  }

  private drawSocialScene(
    project: Project,
    scene: SocialScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.12, -250);
    const data = normalizeSocial(scene.social);
    const image = this.mediaImage(project, data.imageId);
    const avatar = this.mediaImage(project, data.avatarId);
    const enter = backOut(clamp(local / 0.55), 0.4);
    const enterAlpha = clamp(enter * 1.5);
    const u = clamp(local / Math.max(scene.duration, 0.01));

    ctx.save();
    ctx.globalAlpha *= alpha * enterAlpha;

    const story = data.layout === 'story';
    const cardLayout = data.layout === 'card';
    const cardW = story ? 404 : cardLayout ? 900 : 700;
    const cardH = story ? 660 : cardLayout ? 470 : 640;
    const cardX = (STAGE_W - cardW) / 2;
    const cardY = (STAGE_H - cardH) / 2 + 4;
    const scale = 0.93 + 0.07 * enter;
    this.scaleAbout(cardX + cardW / 2, cardY + cardH / 2, scale);

    // بدنه‌ی کارت با سایه‌ی نرم
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 24;
    rr(ctx, cardX, cardY, cardW, cardH, story ? 34 : 28);
    ctx.fillStyle = cardLayout ? hexToRgba('#0b1524', 0.88) : pal.panel;
    ctx.fill();
    ctx.restore();
    rr(ctx, cardX, cardY, cardW, cardH, story ? 34 : 28);
    ctx.strokeStyle = hexToRgba(accent, 0.22);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /** کارتِ شبکهٔ اجتماعی: ناحیهٔ کلیکِ متنِ همان کارت (۲٫۳۲٫۰) */
    this.markHit('item-0', cardX, cardY, cardW, cardH);

    const pad = story ? 20 : 24;
    const innerRight = cardX + cardW - pad;

    // نشان شبکه‌ی اجتماعی، گوشه‌ی پایین چپ کارت
    ctx.save();
    ctx.font = font(13, 600);
    const platformLabel = SOCIAL_PLATFORM_LABELS[data.platform];
    const badgeW = ctx.measureText(platformLabel).width + 26;
    rr(ctx, cardX + pad, cardY + cardH - 56, badgeW, 26, 13);
    ctx.fillStyle = hexToRgba(accent, 0.14);
    ctx.fill();
    drawText(ctx, platformLabel, cardX + pad + badgeW - 13, cardY + cardH - 38, {
      size: 13,
      weight: 600,
      color: accent,
    });
    ctx.restore();

    if (cardLayout) {
      const headerTop = cardY + 26;
      this.drawSocialHeader(ctx, data, avatar, innerRight, headerTop, 26, accent, pal, enterAlpha);
      const captionTop = headerTop + 120;
      const lines = this.drawSocialCaption(ctx, data.caption, data.hashtags, innerRight, captionTop, {
        size: 33,
        weight: 700,
        color: pal.ink,
        tagColor: accent,
        maxWidth: cardW - pad * 2,
        lineHeight: 52,
        maxLines: 4,
        progress: clamp((local - 0.25) / 2.4),
      });
      this.drawSocialTags(ctx, data.hashtags, innerRight, captionTop + lines * 52 + 4, accent, local);
      this.drawSocialEngagement(ctx, data, innerRight, cardY + cardH - 42, pal, enterAlpha, local);
    } else if (story) {
      const imageH = cardH * 0.6;
      const imgX = cardX + 10;
      const imgY = cardY + 10;
      const imgW = cardW - 20;
      ctx.save();
      rr(ctx, imgX, imgY, imgW, imageH, 26);
      ctx.clip();
      if (image) {
        const zoom = 1 + 0.06 * u;
        const rect = coverRect(image, imgW, imageH, zoom, -0.2 + u * 0.4, 0);
        ctx.drawImage(image, rect.sx, rect.sy, rect.sw, rect.sh, imgX, imgY, imgW, imageH);
      } else {
        const grad = ctx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imageH);
        grad.addColorStop(0, hexToRgba(accent, 0.5));
        grad.addColorStop(1, hexToRgba('#4aa8ff', 0.35));
        ctx.fillStyle = grad;
        ctx.fillRect(imgX, imgY, imgW, imageH);
      }
      const veil = ctx.createLinearGradient(0, imgY + imageH * 0.5, 0, imgY + imageH);
      veil.addColorStop(0, 'rgba(4,7,12,0)');
      veil.addColorStop(1, 'rgba(4,7,12,0.85)');
      ctx.fillStyle = veil;
      ctx.fillRect(imgX, imgY, imgW, imageH);
      ctx.restore();

      this.drawSocialHeader(
        ctx,
        data,
        avatar,
        imgX + imgW - 14,
        imgY + 18,
        20,
        accent,
        pal,
        enterAlpha,
        true,
      );

      const captionTop = imgY + imageH + 40;
      const lines = this.drawSocialCaption(ctx, data.caption, data.hashtags, innerRight, captionTop, {
        size: 18,
        weight: 600,
        color: pal.ink,
        tagColor: accent,
        maxWidth: cardW - pad * 2,
        lineHeight: 31,
        maxLines: 3,
        progress: clamp((local - 0.3) / 1.6),
      });
      this.drawSocialTags(
        ctx,
        data.hashtags,
        innerRight,
        captionTop + lines * 31 + 6,
        accent,
        local,
      );
      this.drawSocialEngagement(ctx, data, innerRight, cardY + cardH - 34, pal, enterAlpha, local);
    } else {
      const headerTop = cardY + 22;
      this.drawSocialHeader(ctx, data, avatar, innerRight, headerTop, 28, accent, pal, enterAlpha);
      const imgY = headerTop + 78;
      const imgX = cardX + pad;
      const imgW = cardW - pad * 2;
      const imgH = image ? 300 : 170;
      ctx.save();
      rr(ctx, imgX, imgY, imgW, imgH, 20);
      ctx.clip();
      if (image) {
        const zoom = 1 + 0.07 * u;
        const rect = coverRect(image, imgW, imgH, zoom, -0.3 + u * 0.6, 0);
        ctx.drawImage(image, rect.sx, rect.sy, rect.sw, rect.sh, imgX, imgY, imgW, imgH);
      } else {
        const grad = ctx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imgH);
        grad.addColorStop(0, hexToRgba(accent, 0.42));
        grad.addColorStop(1, hexToRgba('#4aa8ff', 0.3));
        ctx.fillStyle = grad;
        ctx.fillRect(imgX, imgY, imgW, imgH);
        drawText(ctx, 'تصویری برای این پست انتخاب نشده', imgX + imgW / 2, imgY + imgH / 2 + 6, {
          size: 17,
          weight: 600,
          color: 'rgba(244,248,255,0.72)',
          align: 'center',
        });
      }
      ctx.restore();

      const captionTop = imgY + imgH + 40;
      const lines = this.drawSocialCaption(ctx, data.caption, data.hashtags, innerRight, captionTop, {
        size: 20,
        weight: 600,
        color: pal.ink,
        tagColor: accent,
        maxWidth: cardW - pad * 2,
        lineHeight: 33,
        maxLines: 3,
        progress: clamp((local - 0.3) / 1.7),
      });
      this.drawSocialTags(
        ctx,
        data.hashtags,
        innerRight,
        captionTop + lines * 33 + 10,
        accent,
        local,
      );
      this.drawSocialEngagement(ctx, data, innerRight, cardY + cardH - 38, pal, enterAlpha, local);
    }

    ctx.restore();
  }

  /* ---------------- اینفوگرافیک‌های ریتمیک (از ۱٫۵۹٫۰) ---------------- */

  /** فلش کوچک روند (صعودی/نزولی/ثابت) کنار عدد */
  private drawTrendMark(
    ctx: CanvasRenderingContext2D,
    trend: 'up' | 'down' | 'flat',
    x: number,
    y: number,
    size: number,
    pal: Palette,
    accent: string,
  ): void {
    const color =
      trend === 'up' ? '#4ade80' : trend === 'down' ? '#f87171' : hexToRgba(pal.ink, 0.5);
    ctx.save();
    ctx.fillStyle = hexToRgba(color, 0.16);
    rr(ctx, x - size / 2, y - size / 2, size, size, size * 0.32);
    ctx.fill();
    ctx.beginPath();
    if (trend === 'flat') {
      const w = size * 0.44;
      rr(ctx, x - w / 2, y - 1.1, w, 2.2, 1.1);
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      const h = size * 0.4;
      const dir = trend === 'up' ? -1 : 1;
      ctx.moveTo(x, y + (dir * h) / 2);
      ctx.lineTo(x - h * 0.66, y - (dir * h) / 2);
      ctx.lineTo(x + h * 0.66, y - (dir * h) / 2);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
    void accent;
  }

  /** آدمک ساده برای اینفوگرافیک people (سر + شانه)، بدون وابستگی به ایموجی */
  private drawPersonGlyph(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    fill: string,
  ): void {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.2, size * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + size * 0.34, size * 0.34, Math.PI * 1.08, Math.PI * 1.92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** پای: سهم‌های رنگی با گوشه‌ی نرم و راهنمای هامونی */
  private drawPieChart(
    items: StatItem[],
    values: number[],
    inner: { x: number; y: number; w: number; h: number },
    pal: Palette,
    accent: string,
    alpha: number,
    u: number,
    unit: string,
    /** ضریبِ زومِ پنل، برای ثبتِ ناحیهٔ کلیک در همان جای دیده‌شده */
    scale = 1,
  ): void {
    const ctx = this.ctx;
    const total = values.reduce((sum, value) => sum + value, 0);
    const percentages = sharePercentages(values);
    const cx = inner.x + inner.w * 0.66;
    const cy = inner.y + inner.h / 2;
    const radius = Math.min(inner.h * 0.42, inner.w * 0.21);

    ctx.save();
    ctx.globalAlpha *= alpha;
    // سایه‌ی نرم پشت دایره
    ctx.beginPath();
    ctx.arc(cx, cy + 6, radius, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba('#04070c', 0.28);
    ctx.filter = 'blur(14px)';
    ctx.fill();
    ctx.filter = 'none';

    let start = -Math.PI / 2;
    items.forEach((item, index) => {
      const share = total > 0 ? values[index] / total : 1 / Math.max(1, items.length);
      const grow = this.ease(clamp((u - 0.08 - index * 0.06) / 0.45));
      const sweep = share * Math.PI * 2 * grow;
      if (sweep > 0.0005) {
        const gap = 0.014;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start + gap, start + Math.max(gap + 0.002, sweep - gap));
        ctx.closePath();
        ctx.fillStyle = harmonicColor(index, accent);
        ctx.fill();
      }
      start += sweep;
    });


    const legendW = Math.min(340, inner.w * 0.34);
    const legendX = inner.x + 12;
    // جمع کل بالای راهنما (پای حفره ندارد، پس عدد در مرکز دایره خوانا نمی‌ماند)
    drawText(
      ctx,
      `مجموع ${faNumber(Math.round(countUp(total, u, 0.1, 0.7)))}${unit ? ` ${unit}` : ''}`,
      legendX + legendW - 16,
      inner.y + 12,
      { size: 15, weight: 700, color: pal.inkDim, maxWidth: legendW },
    );
    const rowH = Math.min(52, inner.h / Math.max(items.length, 1));
    const legendTop = cy - (rowH * items.length) / 2;
    items.forEach((item, index) => {
      const y = legendTop + index * rowH;
      rr(ctx, legendX + legendW - 16, y + 4, 16, 16, 6);
      ctx.fillStyle = harmonicColor(index, accent);
      ctx.fill();
      drawText(ctx, item.label, legendX + legendW - 30, y + 18, {
        size: 16,
        weight: 600,
        color: pal.ink,
        maxWidth: 170,
      });
      drawText(ctx, percentLabel(percentages[index] ?? 0), legendX + 4, y + 18, {
        size: 15,
        weight: 700,
        color: pal.inkDim,
        align: 'left',
      });
      drawText(ctx, `${faNumber(Math.round(countUp(values[index] ?? 0, u, 0.12 + index * 0.05, 0.5)))}${unit}`, legendX + 62, y + 18, {
        size: 14,
        weight: 600,
        color: pal.inkFaint,
        align: 'left',
      });
      if (item.trend) {
        this.drawTrendMark(ctx, item.trend, legendX + 150, y + 13, 18, pal, accent);
      }
      /** ردیفِ راهنمای دایره: همان مورد انتخاب/ویرایش می‌شود (۲٫۳۴٫۰) */
      this.markPanelHit(`item-${index}`, legendX, y + 2, legendW, rowH - 4, scale, inner.x + inner.w / 2, inner.y + inner.h / 2);
    });
    ctx.restore();
  }

  /** سهمی/درصدی: یک نوار انباره‌ی گرد + ردیف درصدها */
  private drawShareChart(
    items: StatItem[],
    values: number[],
    inner: { x: number; y: number; w: number; h: number },
    pal: Palette,
    accent: string,
    alpha: number,
    u: number,
    unit: string,
    /** ضریبِ زومِ پنل، برای ثبتِ ناحیهٔ کلیک در همان جای دیده‌شده */
    scale = 1,
  ): void {
    const ctx = this.ctx;
    const percentages = sharePercentages(values);
    const barH = 30;
    const barY = inner.y + 6;
    const barW = inner.w - 8;
    const right = inner.x + inner.w;
    const fill = this.ease(clamp((u - 0.08) / 0.6));

    ctx.save();
    ctx.globalAlpha *= alpha;
    // ریل باریک پشت نوار سهم
    rr(ctx, right - barW, barY, barW, barH, barH / 2);
    ctx.fillStyle = hexToRgba(pal.ink, 0.07);
    ctx.fill();
    rr(ctx, right - barW, barY, barW, barH, barH / 2);
    ctx.strokeStyle = hexToRgba(pal.ink, 0.08);
    ctx.lineWidth = 1;
    ctx.stroke();

    // از راست به چپ (جهت خواندن) پر می‌شود؛ هر قطعه سرِ گرد و هاله‌ی خودش را دارد
    let cursor = right;
    const gap = 6;
    let consumed = 0;
    items.forEach((item, index) => {
      const share = percentages[index] ?? 0;
      const full = (share / 100) * barW;
      const visible = Math.max(0, Math.min(full, barW * fill - consumed));
      consumed += full;
      if (visible > 1.5) {
        const w = Math.max(6, visible - gap);
        ctx.save();
        ctx.shadowColor = hexToRgba(harmonicColor(index, accent), 0.5);
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 4;
        rr(ctx, cursor - w, barY, w, barH, Math.min(barH / 2, w / 2));
        ctx.fillStyle = harmonicColor(index, accent);
        ctx.fill();
        ctx.restore();
        rr(ctx, cursor - w + barH * 0.25, barY + 4, Math.max(3, w - barH * 0.5), 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();
        cursor -= visible;
      }
    });

    const rowTop = barY + barH + 30;
    const rowH = Math.min(76, (inner.y + inner.h - rowTop) / Math.max(items.length, 1));
    items.slice(0, 6).forEach((item, index) => {
      const y = rowTop + index * rowH;
      const appear = this.ease(clamp((u - 0.18 - index * 0.05) / 0.4));
      if (appear <= 0.001) return;
      const color = harmonicColor(index, accent);
      const chipTop = y + 3;
      const chipH = rowH - 12;
      const chipW = inner.w;
      ctx.save();
      ctx.globalAlpha *= appear;

      // ردیف: یک چیپ گرد با نوار سهم کوچک داخلش
      rr(ctx, inner.x, chipTop, chipW, chipH, Math.min(18, chipH / 2));
      ctx.fillStyle = index === 0 ? hexToRgba(accent, 0.07) : hexToRgba(pal.ink, 0.035);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(pal.ink, 0.06);
      ctx.lineWidth = 1;
      ctx.stroke();

      const midY = chipTop + chipH / 2;

      // قرص عدد در سمت چپ ردیف
      drawValueChip(
        ctx,
        `${faNumber(Math.round(countUp(values[index] ?? 0, u, 0.2 + index * 0.04, 0.5)))}${unit}`,
        inner.x + 12,
        midY + 7,
        pal,
        accent,
        { align: 'left', size: 13.5 },
      );

      // نوار سهم کوچک، بین قرص و درصد
      const maxShare = Math.max(...percentages, 1);
      const miniW = Math.max(6, (chipW * 0.24 * (percentages[index] ?? 0)) / maxShare);
      const miniH = 8;
      const miniX = inner.x + chipW * 0.2;
      rr(ctx, miniX, midY - miniH / 2, chipW * 0.24, miniH, miniH / 2);
      ctx.fillStyle = hexToRgba(pal.ink, 0.07);
      ctx.fill();
      rr(ctx, miniX, midY - miniH / 2, miniW, miniH, miniH / 2);
      ctx.fillStyle = color;
      ctx.fill();

      // نام در سمت راست ردیف
      drawText(ctx, item.label, inner.x + chipW - 24, midY + 6, {
        size: 17,
        weight: 600,
        color: pal.ink,
        maxWidth: 240,
      });

      // درصد درشت
      drawText(ctx, percentLabel(percentages[index] ?? 0), inner.x + chipW * 0.6, midY + 7, {
        size: 20,
        weight: 800,
        color,
        align: 'left',
      });
      if (item.trend) {
        this.drawTrendMark(ctx, item.trend, inner.x + chipW * 0.54, midY - 6, 18, pal, accent);
      }
      /** ردیفِ نوارِ سهم: ناحیهٔ کلیکِ همان مورد (۲٫۳۴٫۰) */
      if (appear > 0.5) {
        this.markPanelHit(`item-${index}`, inner.x, chipTop, chipW, chipH, scale, inner.x + inner.w / 2, inner.y + inner.h / 2);
      }
      ctx.restore();
    });
    ctx.restore();
  }

  /** people: هر مورد یک ردیف آدمک؛ سهم پر شده با رنگ هامونی */
  private drawPeopleChart(
    items: StatItem[],
    values: number[],
    maxValue: number,
    inner: { x: number; y: number; w: number; h: number },
    pal: Palette,
    accent: string,
    alpha: number,
    u: number,
    unit: string,
    /** ضریبِ زومِ پنل، برای ثبتِ ناحیهٔ کلیک در همان جای دیده‌شده */
    scale = 1,
  ): void {
    const ctx = this.ctx;
    const rows = items.slice(0, 5);
    const dots = 10;
    const rowH = Math.min(96, inner.h / Math.max(rows.length, 1));
    const right = inner.x + inner.w;
    const dotArea = inner.w - 260;
    const dotGap = dotArea / dots;
    const dotSize = Math.min(34, dotGap * 0.9);

    ctx.save();
    ctx.globalAlpha *= alpha;
    rows.forEach((item, rowIndex) => {
      const cy = inner.y + rowIndex * rowH + rowH / 2;
      const appear = this.ease(clamp((u - 0.1 - rowIndex * 0.08) / 0.45));
      if (appear <= 0.001) return;
      ctx.save();
      ctx.globalAlpha *= appear;
      const { filled } = peopleDots(values[rowIndex] ?? 0, dots, {
        perDot: maxValue / dots,
        progress: this.ease(clamp((u - 0.14 - rowIndex * 0.08) / 0.6)),
      });
      for (let dot = 0; dot < dots; dot += 1) {
        const cx = right - dot * dotGap - dotGap / 2;
        this.drawPersonGlyph(
          ctx,
          cx,
          cy,
          dotSize,
          dot < filled ? harmonicColor(rowIndex, accent) : hexToRgba(pal.ink, 0.12),
        );
      }
      drawText(ctx, `${faNumber(Math.round(countUp(values[rowIndex] ?? 0, u, 0.18 + rowIndex * 0.06, 0.5)))}${unit}`, inner.x + 8, cy + 8, {
        size: 24,
        weight: 800,
        color: harmonicColor(rowIndex, accent),
        align: 'left',
      });
      drawText(ctx, item.label, inner.x + 118, cy + 7, {
        size: 17,
        weight: 600,
        color: pal.ink,
        maxWidth: 120,
        align: 'left',
      });
      if (item.trend) {
        this.drawTrendMark(ctx, item.trend, inner.x + 258, cy - 2, 20, pal, accent);
      }
      /** ردیفِ آدمک‌ها: ناحیهٔ کلیکِ همان مورد (۲٫۳۴٫۰) */
      if (appear > 0.5) {
        this.markPanelHit(`item-${rowIndex}`, inner.x, cy - rowH / 2, inner.w, rowH, scale, inner.x + inner.w / 2, inner.y + inner.h / 2);
      }
      ctx.restore();
    });
    ctx.restore();
  }

  /** route: مسیر افقی با ایستگاه‌ها، نقطه‌ی متحرک و قله‌ی پایانی */
  private drawRouteChart(
    items: StatItem[],
    values: number[],
    inner: { x: number; y: number; w: number; h: number },
    pal: Palette,
    accent: string,
    alpha: number,
    u: number,
    unit: string,
    /** ضریبِ زومِ پنل، برای ثبتِ ناحیهٔ کلیک در همان جای دیده‌شده */
    scale = 1,
  ): void {
    const ctx = this.ctx;
    const stops = Math.min(6, Math.max(2, items.length));
    const right = inner.x + inner.w - 40;
    const trackW = inner.w - 80;
    const trackY = inner.y + inner.h * 0.46;
    const positions = routeStops(stops, right, trackW);
    const progress = routeProgress(u, 0.1, 0.72);

    ctx.save();
    ctx.globalAlpha *= alpha;
    // ریل
    ctx.beginPath();
    ctx.moveTo(right, trackY);
    ctx.lineTo(right - trackW, trackY);
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = hexToRgba(pal.ink, 0.09);
    ctx.stroke();

    // بخش طی‌شده با گرادیان هامونی
    const grad = ctx.createLinearGradient(right, 0, right - trackW, 0);
    grad.addColorStop(0, accent);
    grad.addColorStop(1, harmonicColor(2, accent));
    ctx.beginPath();
    ctx.moveTo(right, trackY);
    ctx.lineTo(right - trackW * progress, trackY);
    ctx.lineWidth = 10;
    ctx.strokeStyle = grad;
    ctx.shadowColor = hexToRgba(accent, 0.5);
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.shadowBlur = 0;

    items.slice(0, stops).forEach((item, index) => {
      const cx = positions[index];
      const reached = progress >= (stops > 1 ? index / (stops - 1) : 0) - 0.001;
      const appear = this.ease(clamp((u - 0.1 - index * 0.07) / 0.4));
      ctx.save();
      ctx.globalAlpha *= appear;
      ctx.beginPath();
      ctx.arc(cx, trackY, reached ? 13 : 10, 0, Math.PI * 2);
      ctx.fillStyle = reached ? harmonicColor(index, accent) : pal.panelStrong;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = reached ? hexToRgba('#04070c', 0.35) : hexToRgba(pal.ink, 0.2);
      ctx.stroke();

      const above = index % 2 === 0;
      const labelY = above ? trackY - 44 : trackY + 62;
      drawText(ctx, item.label, cx, labelY, {
        size: 16,
        weight: 600,
        color: pal.ink,
        align: 'center',
        maxWidth: Math.max(120, trackW / stops - 16),
      });
      drawText(
        ctx,
        `${faNumber(Math.round(countUp(values[index] ?? 0, u, 0.16 + index * 0.05, 0.5)))}${unit}`,
        cx,
        above ? labelY - 24 : labelY + 24,
        {
          size: 15,
          weight: 800,
          color: reached ? harmonicColor(index, accent) : pal.inkFaint,
          align: 'center',
        },
      );
      /** ایستگاهِ مسیر: کادری دورِ برچسب و عددِ همان ایستگاه (۲٫۳۴٫۰) */
      const stopW = Math.max(120, trackW / stops - 16);
      this.markPanelHit(`item-${index}`, cx - stopW / 2, trackY - 70, stopW, 150, scale, inner.x + inner.w / 2, inner.y + inner.h / 2);
      ctx.restore();
    });

    // نقطه‌ی متحرک روی مسیر
    const dotX = right - trackW * progress;
    ctx.beginPath();
    ctx.arc(dotX, trackY, 9, 0, Math.PI * 2);
    ctx.fillStyle = pal.ink;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dotX, trackY, 15, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(accent, 0.28);
    ctx.fill();

    // فلش روند در انتهای مسیر (سمت چپ)
    ctx.beginPath();
    ctx.moveTo(inner.x + 6, trackY);
    ctx.lineTo(inner.x + 26, trackY - 12);
    ctx.lineTo(inner.x + 26, trackY + 12);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.fill();
    ctx.restore();
  }

  /**
   * متن را با ریتم تایپ می‌کند: واژه‌ها یا خط‌ها یکی‌یکی می‌آیند و با فنر
   * می‌نشینند. `right` لبه‌ی راست متن و `top` خط پایه‌ی خط اول است.
   * برای اندازه‌گیری و چیدمان از همان قلمِ رسم استفاده می‌شود تا شکست خط‌ها
   * دقیقاً همان چیزی باشد که روی صحنه می‌بینیم.
   */
  private drawTypographicLines(
    ctx: CanvasRenderingContext2D,
    value: string,
    right: number,
    top: number,
    options: {
      size: number;
      weight: number;
      color: string;
      maxWidth: number;
      lineHeight: number;
      style: TypeStyle;
      local: number;
      alpha: number;
    },
  ): { lines: number; units: number; lastWidth: number; lastBaseline: number } {
    const { size, weight, color, maxWidth, lineHeight, style, local, alpha } = options;
    ctx.save();
    ctx.font = font(size, weight);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    const space = ctx.measureText(' ').width;
    const words = String(value ?? '')
      .split(/\s+/)
      .filter(Boolean);
    if (!words.length) {
      ctx.restore();
      return { lines: 0, units: 0, lastWidth: 0, lastBaseline: top };
    }
    type Line = { words: string[]; widths: number[]; width: number };
    const lines: Line[] = [];
    let current: Line = { words: [], widths: [], width: 0 };
    words.forEach((word) => {
      const width = ctx.measureText(word).width;
      const next = current.words.length ? current.width + space + width : width;
      if (current.words.length && next > maxWidth) {
        lines.push(current);
        current = { words: [word], widths: [width], width };
      } else {
        current.words.push(word);
        current.widths.push(width);
        current.width = next;
      }
    });
    if (current.words.length) lines.push(current);

    let unit = 0;
    lines.forEach((line, lineIndex) => {
      const baseline = top + lineIndex * lineHeight;
      if (style.reveal === 'lines') {
        const progress = unitProgress(local, lineIndex, style);
        unit += 1;
        if (progress <= 0.001) return;
        const scale = unitScale(progress, style.spring);
        const lift = unitLift(progress, style.spring);
        const cx = right - line.width / 2;
        ctx.globalAlpha = alpha * unitAlpha(progress, style.spring);
        ctx.save();
        ctx.translate(cx, baseline + lift);
        ctx.scale(scale, scale);
        ctx.fillText(line.words.join(' '), line.width / 2, 0);
        ctx.restore();
        return;
      }
      let cursor = right;
      line.words.forEach((word, wordIndex) => {
        const width = line.widths[wordIndex];
        const progress = unitProgress(local, unit, style);
        unit += 1;
        if (progress > 0.001) {
          const scale = unitScale(progress, style.spring);
          const lift = unitLift(progress, style.spring);
          ctx.globalAlpha = alpha * unitAlpha(progress, style.spring);
          ctx.save();
          // بزرگ‌شدن حول مرکز خود واژه، تا متن جابه‌جا نشود
          ctx.translate(cursor - width / 2, baseline + lift);
          ctx.scale(scale, scale);
          ctx.fillText(word, width / 2, 0);
          ctx.restore();
        }
        cursor -= width + space;
      });
    });
    ctx.restore();
    const last = lines[lines.length - 1];
    return {
      lines: lines.length,
      units: unit,
      lastWidth: last.width,
      lastBaseline: top + (lines.length - 1) * lineHeight,
    };
  }

  private drawTitleScene(
    project: Project,
    scene: TitleScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.2 - local * 0.003, -250);

    const drift = Math.sin(local * 0.35) * 14;
    const x = STAGE_W - 150 + drift * 0.2;
    const baseY = 420;

    const shape = ctx.createRadialGradient(x - 420, baseY - 120, 30, x - 420, baseY - 120, 620);
    shape.addColorStop(0, hexToRgba(accent, 0.16));
    shape.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = shape;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    ctx.save();
    ctx.globalAlpha *= alpha;

    const kicker = scene.kicker || project.subtitle;
    let cursor = baseY - 150;
    if (kicker) {
      drawText(ctx, kicker, x, cursor, {
        size: 19,
        weight: 700,
        color: accent,
        maxWidth: 640,
      });
      /** ناحیهٔ کلیکِ متنِ بالای عنوان (۲٫۳۱٫۰) — تا دوبار کلیک همان را باز کند */
      this.markTextHit('kicker', kicker, x, cursor, 19, 700, 'right', 640, 0, 0);
      cursor += 52;
    }

    // پک تایپوگرافی: عنوان کلمه‌به‌کلمه/خط‌به‌خط می‌آید؛ بدون تنظیم، مثل قبل
    const typeStyle = normalizeTypeStyle(scene.typeStyle);
    const typed = Boolean(typeStyle && typeStyle.reveal !== 'none');
    let typedSettled = 0;
    if (typed && typeStyle) {
      const layout = this.drawTypographicLines(ctx, scene.title, x, cursor + 24, {
        size: 82,
        weight: 800,
        color: pal.ink,
        maxWidth: 1120,
        lineHeight: 108,
        style: typeStyle,
        local,
        alpha,
      });
      // زمانی که آخرین واژه نشسته است؛ زیرعنوان کمی بعد از آن می‌آید
      typedSettled = 0.16 + Math.max(0, layout.units - 1) * typeStyle.stagger + 0.42;
      if (typeStyle.guide === 'underline' && layout.lastWidth > 0) {
        const grow = guideProgress(local, Math.max(1, layout.units), typeStyle);
        rr(ctx, x - layout.lastWidth * grow, layout.lastBaseline + 26, layout.lastWidth * grow, 5, 2.5);
        ctx.fillStyle = hexToRgba(accent, 0.92);
        ctx.fill();
      }
    } else {
      drawText(ctx, scene.title, x, cursor + 24, {
        size: 82,
        weight: 800,
        color: pal.ink,
        maxWidth: 1120,
      });
    }
    /**
     * عنوانِ صحنهٔ عنوان با کدِ خودش کشیده می‌شود (نه `drawSceneHeading`)، پس
     * ناحیهٔ کلیکش هم باید همین‌جا ثبت شود — همین نبودن، ایرادِ «دوبار کلیک
     * متنِ بالای عنوان را باز می‌کرد» را می‌ساخت (۲٫۳۱٫۰).
     */
    this.markTextHit('heading', scene.title, x, cursor + 24, 82, 800, 'right', 1120, 0, 0);
    cursor += 100;

    if (scene.subtitle) {
      // با تایپوگرافی، زیرعنوان پس از نشستن واژه‌ها نرم می‌آید
      const subAlpha = typed ? this.ease(clamp((local - typedSettled * 0.8) / 0.55)) : 1;
      if (subAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha *= subAlpha;
        drawText(ctx, scene.subtitle, x, cursor + 42, {
          size: 30,
          weight: 400,
          color: pal.inkDim,
          maxWidth: 1000,
        });
        this.markTextHit('subtitle', scene.subtitle, x, cursor + 42, 30, 400, 'right', 1000, 0, 0);
        ctx.restore();
      }
      cursor += 78;
    }

    // خط تزئینی کشیده‌شونده (اگر زیرخط تایپوگرافی روشن است، همان جایش را می‌گیرد)
    if (!(typed && typeStyle && typeStyle.guide === 'underline')) {
      const lineWidth = 220 * this.ease(local / 1.1);
      rr(ctx, x - lineWidth, cursor + 26, lineWidth, 4, 2);
      ctx.fillStyle = accent;
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * صحنه‌ی جدول (از ۱٫۷۱٫۰).
   *
   * کارتی با سرستون لهجه‌ای، ردیف‌های یک‌درمیان، ردیف برجسته و یادداشت زیر
   * جدول. عرض هر ستون از بلندترین محتوای همان ستون می‌آید تا ستون متنی پهن‌تر
   * از ستون عددی باشد. ردیف‌ها یکی‌یکی می‌آیند تا با ریتم نریشن جور باشند.
   */
  private drawTableScene(
    scene: TableScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.1, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 186 });

    const table = normalizeTable(scene.table);
    const columns = table.columns;
    const maxRows = 8;
    const rows = table.rows.slice(0, maxRows);
    const hidden = table.rows.length - rows.length;
    const cardX = 118;
    const cardW = STAGE_W - cardX * 2;
    const cardTop = 276;
    const headerH = 62;
    const rowH = Math.max(42, Math.min(66, Math.floor(430 / Math.max(1, rows.length + 1))));
    const cardH = headerH + rows.length * rowH + 26;
    const padX = 30;
    const innerW = cardW - padX * 2;

    ctx.save();
    ctx.globalAlpha *= alpha;

    rr(ctx, cardX, cardTop, cardW, cardH, 22);
    ctx.fillStyle = pal.panel;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = pal.dark ? 'rgba(255,255,255,0.08)' : 'rgba(9,18,28,0.1)';
    ctx.stroke();

    // عرض ستون‌ها: نسبت به بلندترین محتوا، با حداقل ۶ و حداکثر ۲۴ واحد
    const weights = columns.map((column, index) => {
      const longest = rows.reduce((max, row) => Math.max(max, (row[index] ?? '').length), 0);
      return Math.max(6, Math.min(24, Math.max(column.length + 3, longest + 1)));
    });
    const weightSum = weights.reduce((sum, weight) => sum + weight, 0) || 1;
    const widths = weights.map((weight) => (innerW * weight) / weightSum);
    const widthsSum = widths.reduce((sum, width) => sum + width, 0);
    widths[widths.length - 1] += innerW - widthsSum;

    const columnX: number[] = [];
    let cursor = cardX + cardW - padX;
    widths.forEach((width, index) => {
      columnX[index] = cursor;
      cursor -= width;
    });

    // Keep the React editor anchored to the actual drawn table, including
    // body layout/camera conversion in tableEditorBox/tableCellAt.  Only the
    // eight visible rows have canvas hit geometry; the editor itself still
    // exposes all persisted rows (including the counted hidden ones).
    this.tableEditBox = {
      x: cardX,
      y: cardTop,
      w: cardW,
      h: cardH + (table.caption || hidden > 0 ? 44 : 0),
    };
    this.tableEditCells = [];
    columns.forEach((_, columnIndex) => {
      this.tableEditCells.push({
        row: 0,
        column: columnIndex,
        header: true,
        x: columnX[columnIndex] - widths[columnIndex],
        y: cardTop,
        w: widths[columnIndex],
        h: headerH,
      });
    });
    rows.forEach((_, rowIndex) => {
      columns.forEach((__, columnIndex) => {
        this.tableEditCells.push({
          row: rowIndex,
          column: columnIndex,
          header: false,
          x: columnX[columnIndex] - widths[columnIndex],
          y: cardTop + headerH + rowIndex * rowH,
          w: widths[columnIndex],
          h: rowH,
        });
      });
    });

    /* سرستون */
    ctx.save();
    ctx.textAlign = 'right';
    columns.forEach((column, index) => {
      drawText(ctx, column, columnX[index], cardTop + 40, {
        size: 21,
        weight: 700,
        color: accent,
        align: 'right',
        maxWidth: widths[index] - 12,
      });
    });
    ctx.restore();
    ctx.fillStyle = hexToRgba(accent, 0.32);
    ctx.fillRect(cardX + padX, cardTop + headerH - 12, cardW - padX * 2, 1.5);

    /* ردیف‌ها */
    const itemStart = Math.max(0, Math.min(3, scene.itemStart ?? 0.3)) + this.choreoItems(scene);
    const stagger = Math.max(0.03, Math.min(0.6, scene.itemStagger ?? 0.16));
    rows.forEach((row, rowIndex) => {
      const appear = this.ease((local - sceneItemStart(scene, rowIndex)) / 0.4);
      if (appear <= 0.001) return;
      const y = cardTop + headerH + rowIndex * rowH;
      const hovered = this.hovering(cardX, y, cardW, rowH);
      this.markHit(`item-${rowIndex}`, cardX, y, cardW, rowH);
      const emphasize = table.emphasizeRow === rowIndex;
      if (hovered) {
        // ردیف فعال: نور لهجه + قاب روشن، مثل وقتی موس روی سطر جدول است
        rr(ctx, cardX + 3, y + 2, cardW - 6, rowH - 4, 12);
        ctx.fillStyle = hexToRgba(accent, 0.24);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(accent, 0.8);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(cardX + cardW - 6, y + 8, 4, rowH - 16);
      }
      if (emphasize) {
        ctx.fillStyle = hexToRgba(accent, 0.14);
        ctx.fillRect(cardX + 1, y + 1, cardW - 2, rowH - 2);
        ctx.fillStyle = accent;
        ctx.fillRect(cardX + cardW - 4, y + 6, 3, rowH - 12);
      } else if (table.zebra && rowIndex % 2 === 1) {
        ctx.fillStyle = pal.dark ? 'rgba(255,255,255,0.028)' : 'rgba(9,18,28,0.035)';
        ctx.fillRect(cardX + 1, y + 1, cardW - 2, rowH - 2);
      }
      if (rowIndex > 0) {
        ctx.fillStyle = pal.dark ? 'rgba(255,255,255,0.05)' : 'rgba(9,18,28,0.07)';
        ctx.fillRect(cardX + padX, y, cardW - padX * 2, 1);
      }

      const baseline = y + rowH / 2 + 8 + (1 - appear) * 10;
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * appear;
      /**
       * نوارهای هایلایتِ ردیفِ جدول (۲٫۱۲٫۰): یکی پشتِ کلِ ردیف و یکی دقیقاً
       * پشتِ خانهٔ اول (متنِ عنوانِ همان ردیف) — همان دو کلیدی که پنل نشان می‌دهد.
       */
      const rowBoxBand = this.fxPose(scene, `item:${rowIndex}`, local).band;
      if (rowBoxBand) {
        this.drawFxBand(rowBoxBand, { x: cardX + 2, y: y + 2, w: cardW - 4, h: rowH - 4 }, accent);
      }
      /* استایلِ مستقلِ خانهٔ اولِ همین ردیف (۲٫۱۴٫۰) */
      const cellStyle = partStyleOf(scene.partStyle, itemTitleKey(rowIndex));
      const cellSize = Math.round(23 * (cellStyle.scale ?? 1));
      const cellWeight = cellStyle.weight ?? (hovered ? 700 : 600);
      const cellColor = cellStyle.color || pal.ink;
      const rowTitleBand = this.fxPose(scene, itemTitleKey(rowIndex), local).band;
      row.forEach((cell, colIndex) => {
        if (!cell) return;
        if (colIndex === 0 && rowTitleBand) {
          this.drawTextBand(
            rowTitleBand,
            {
              value: cell,
              x: columnX[0] - 6,
              y: baseline,
              size: cellSize,
              weight: cellWeight,
              maxWidth: widths[0] - 16,
            },
            accent,
          );
        }
        drawText(ctx, cell, columnX[colIndex] - 6, baseline, {
          size: colIndex === 0 ? cellSize : 22,
          weight: colIndex === 0 ? cellWeight : hovered ? 600 : 500,
          color: colIndex === 0 ? cellColor : hovered ? pal.ink : pal.inkDim,
          align: 'right',
          maxWidth: widths[colIndex] - 16,
        });
      });
      ctx.restore();
    });

    /* یادداشت زیر جدول */
    const notes: string[] = [];
    if (table.caption) notes.push(table.caption);
    if (hidden > 0) notes.push(`و ${toFa(hidden)} ردیف دیگر`);
    if (notes.length) {
      drawText(ctx, notes.join(' · '), cardX + cardW, cardTop + cardH + 34, {
        size: 18,
        weight: 500,
        color: pal.inkFaint,
        align: 'right',
        maxWidth: cardW,
      });
    }

    ctx.restore();
  }

  /**
   * صحنه‌ی سه‌بعدی آیتم‌ها (از ۱٫۷۶٫۰).
   *
   * آیتم‌ها در یک صفحه‌ی کج سه‌بعدی می‌نشینند، یکی‌یکی وارد می‌شوند و دوربین
   * هم‌زمان عقب می‌رود؛ آیتم تازه فوکوس می‌گیرد، بقیه نرم محو می‌شوند.
   * شماره‌ی هر آیتم از مرکز صحنه به گوشه‌ی خودش پرتاب می‌شود (هر کدام به
   * نقطه‌ای متفاوت) و همه‌ی محاسبات قطعی است.
   */

  /* ---------------- چارت سازمانی / فلوچارت ---------------- */

  private drawOrgScene(
    project: Project,
    scene: OrgScene,
    local: number,
    duration: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawSceneHeading(scene, scenePal, alpha, { y: 148, maxWidth: 900 });

    const data = normalizeOrg(scene.org);
    const media = project.media ?? [];
    const area: Rect = { x: 96, y: 232, w: STAGE_W - 192, h: 660 - 232 };
    const total = Math.max(2, duration);

    // ورود ردیف‌ها روی ضرب: فاصله‌ی هر ردیف به نزدیک‌ترین ضرب گرد می‌شود
    const beatLen = 60 / normalizeBpm(project.beats?.bpm ?? 100);
    const rawStep = Math.max(0.4, data.beat);
    const steps = Math.max(1, Math.round(rawStep / beatLen));
    const rowStep = steps * beatLen;
    const enterSpan = Math.min(0.7, Math.max(0.32, beatLen * 0.8));

    const depths = orgDepths(data.nodes);
    const maxDepth = Math.max(0, ...Array.from(depths.values()));
    const boxes = orgBoxes(data).map((box) => ({
      ...box,
      rect: scaleRect(box, area),
    }));

    /** پیشرفت ورود/خروج هر ردیف؛ همیشه با easing */
    const stateOf = (depth: number) => {
      const start = depth * rowStep;
      const enter = this.easeInOut(clamp((local - start) / enterSpan));
      const exitDelay = (maxDepth - depth) * 0.08;
      const exit = data.exit
        ? this.easeInOut(clamp((local - (total - 1.1 + exitDelay)) / 0.55))
        : 0;
      return { enter, exit, weight: enter * (1 - exit) };
    };

    ctx.save();
    ctx.globalAlpha *= alpha;

    /* خطوط اتصال، پشت کارت‌ها */
    if (data.links) {
      const byId = new Map(boxes.map((box) => [box.node.id, box]));
      boxes.forEach((box) => {
        const parent = box.node.parentId ? byId.get(box.node.parentId) : null;
        if (!parent) return;
        const progress = stateOf(box.depth).weight;
        if (progress <= 0.01) return;
        ctx.save();
        ctx.globalAlpha *= progress;
        ctx.strokeStyle = hexToRgba(accent, 0.55);
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        const fromX = parent.rect.x + parent.rect.w / 2;
        const fromY = parent.rect.y + parent.rect.h;
        const toX = box.rect.x + box.rect.w / 2;
        const toY = box.rect.y;
        ctx.beginPath();
        if (data.direction === 'horizontal') {
          const midX = (parent.rect.x + box.rect.x) / 2;
          ctx.moveTo(parent.rect.x, parent.rect.y + parent.rect.h / 2);
          ctx.lineTo(midX, parent.rect.y + parent.rect.h / 2);
          ctx.lineTo(midX, box.rect.y + box.rect.h / 2);
          ctx.lineTo(box.rect.x, box.rect.y + box.rect.h / 2);
        } else {
          const midY = fromY + Math.max(10, (toY - fromY) / 2);
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(fromX, midY);
          ctx.lineTo(toX, midY);
          ctx.lineTo(toX, toY);
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    /* کارت‌ها */
    boxes.forEach((box) => {
      const state = stateOf(box.depth);
      if (state.weight <= 0.01) return;
      const { rect } = box;
      const slide = (1 - state.enter) * (data.direction === 'horizontal' ? 26 : 18);
      const scale = 0.92 + 0.08 * state.enter;
      const item = box.node.mediaId
        ? media.find((entry) => entry.id === box.node.mediaId) ?? null
        : null;
      const image = item ? this.imageFor(item) : null;

      ctx.save();
      ctx.globalAlpha *= state.weight;
      ctx.translate(
        rect.x + rect.w / 2 + (data.direction === 'horizontal' ? slide : 0),
        rect.y + rect.h / 2 + (data.direction === 'horizontal' ? 0 : slide),
      );
      ctx.scale(scale, scale);
      const w = rect.w;
      const h = rect.h;

      rr(ctx, -w / 2, -h / 2, w, h, Math.min(18, w * 0.08));
      ctx.fillStyle = pal.panelStrong;
      ctx.fill();

      // نوار لهجه‌ی ردیف اول پررنگ‌تر است تا سلسله‌مراتب دیده شود
      const levelAlpha = box.depth === 0 ? 0.95 : Math.max(0.22, 0.62 - box.depth * 0.12);
      rr(ctx, -w / 2, -h / 2, w, h, Math.min(18, w * 0.08));
      ctx.strokeStyle = hexToRgba(accent, levelAlpha);
      ctx.lineWidth = box.depth === 0 ? 2.4 : 1.5;
      ctx.stroke();

      /* محتوای کارت: تصویر اختیاری در سمت راست، متن در سمت چپ */
      const pad = Math.max(7, Math.min(14, h * 0.1));
      let textRight = w / 2 - pad;
      let textWidth = w - pad * 2;
      if (image) {
        const imgW = Math.min(w * 0.34, h * 1.15);
        const imgH = h - pad * 2;
        ctx.save();
        rr(ctx, w / 2 - pad - imgW, -h / 2 + pad, imgW, imgH, 11);
        ctx.clip();
        const src = coverRect(image, imgW, imgH, 1.02, 0, 0);
        ctx.drawImage(image, src.sx, src.sy, src.sw, src.sh, w / 2 - pad - imgW, -h / 2 + pad, imgW, imgH);
        ctx.restore();
        textRight = w / 2 - pad - imgW - 10;
        textWidth = Math.max(24, textRight + w / 2 - pad);
      }

      const hasDetail = Boolean(box.node.detail.trim());
      const titleSize = Math.max(11, Math.min(22, Math.min(w * 0.085, h * 0.2)));
      const detailSize = Math.max(9, Math.min(13.5, Math.min(w * 0.05, h * 0.13)));
      const titleY = hasDetail ? -h / 2 + pad + titleSize * 0.95 : titleSize * 0.36;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      drawText(ctx, box.node.title.trim() || 'بدون عنوان', textRight, titleY, {
        size: titleSize,
        weight: 800,
        color: pal.ink,
        align: 'right',
        maxWidth: textWidth,
      });
      if (hasDetail) {
        drawText(ctx, box.node.detail.trim(), textRight, titleY + detailSize * 1.65, {
          size: detailSize,
          weight: 500,
          color: pal.inkDim,
          align: 'right',
          maxWidth: textWidth,
        });
      }

      // شماره‌ی ترتیب گوشه‌ی پایین-چپ، تا با تصویر و متن قاطی نشود
      if (data.nodes.length > 3) {
        drawText(ctx, toFa(box.order + 1), -w / 2 + pad + 2, h / 2 - pad, {
          size: Math.max(9, Math.min(12.5, h * 0.11)),
          weight: 700,
          color: hexToRgba(accent, 0.85),
          align: 'left',
        });
      }
      ctx.restore();
    });

    ctx.restore();
  }

  /* ---------------- چارت سازمانی پایان ---------------- */

  private drawSpatialScene(
    project: Project,
    scene: SpatialScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const data = normalizeSpatial(scene.spatial);
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.12, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 168, maxWidth: 1080 });

    const items = data.items;
    const timing = spatialTiming(data, scene.duration, scene.itemTiming ?? null);
    const focus = spatialFocus(timing, items.length, local);
    this.lastSpatialFocus = focus;
    const dataZoom = spatialZoom(data, timing, local);
    const worlds = spatialPositions(items, data);
    /**
     * پس از ورود همه‌ی آیتم‌ها، محو‌شدگی کمی باز می‌شود تا کل صفحه خوانده شود.
     * (زودتر از قبل حساب می‌شود تا سقف بزرگ‌نمایی هم از آن استفاده کند.)
     */
    const settle = this.ease((local - (timing.end + 0.25)) / 0.9);

    // چرخش آرام صحنه (اختیاری) + لنگر دوربین روی آیتم فوکوس‌دار
    const drift = Math.max(0, Math.min(1, data.drift));
    const driftRad = Math.sin(local * 0.35) * 0.05 * drift;
    const tiltX = data.tiltX + Math.sin(local * 0.27) * 0.02 * drift;
    const tiltY = data.tiltY + driftRad;

    // لنگر دوربین: در نمای نزدیک، آیتم فوکوس‌دار وسط قاب می‌آید تا هیچ کارتی
    // از کادر بیرون نزند و سرصفحه هم پوشیده نشود.
    const centerY = 600;
    const focusWorld = worlds[Math.max(0, focus)] ?? { x: 0, y: 0, z: 0 };
    /**
     * «بزرگ‌نمایی آیتم فعال» (از ۱٫۹۸٫۰): در تمام مدتِ ارائه، کارت فعال دست‌کم
     * نیمی از عرض صحنه را می‌گیرد تا متنش از فاصله هم خوانده شود؛ فقط در
     * پایان صحنه دوربین آرام عقب می‌کشد و نمای کلی برمی‌گردد.
     *
     * قبلاً زوم فقط در ثانیه‌های اول بزرگ بود و بعد همه‌ی کارت‌ها به یک اندازه
     * کوچک می‌شدند؛ همان چیزی که «خوانا نبود» شکایت می‌کرد.
     */
    const endWindow = Math.min(1.6, Math.max(0.8, scene.duration * 0.2));
    const endFade = this.ease(clamp((local - (scene.duration - endWindow)) / 0.9));
    const activeDepth = spatialRotate(focusWorld, tiltX, tiltY).z;
    const perspAt1 = SPATIAL_FOCAL / (SPATIAL_FOCAL + activeDepth);
    const fillZoom = Math.min(
      SPATIAL_LIMITS.zoomStartMax,
      Math.max(1, (STAGE_W * 0.44) / (336 * Math.max(0.2, perspAt1))),
    );
    const phaseZoom = Math.max(dataZoom, fillZoom);
    const zoom = phaseZoom + (data.zoomEnd - phaseZoom) * endFade;
    const zoomSpan = Math.max(0.0001, data.zoomStart - data.zoomEnd);
    const closeness = Math.min(1, Math.max(0, (zoom - Math.min(data.zoomStart, data.zoomEnd)) / zoomSpan));
    const focusFlat = spatialProject(focusWorld, { tiltX, tiltY, zoom, centerY });
    /**
     * حالت استک (از ۱٫۹۰٫۰): آیتم‌ها روی هم نشسته‌اند، پس دوربین باید همان
     * آیتم فعال را — در هر زومی، نه فقط نمای نزدیک — وسط قاب نگه دارد.
     * در چیدمان شبکه‌ای همان رفتار قبلی حفظ می‌شود.
     */
    const stackMode = data.layout === 'stack';
    // در استک پیش‌فرض روشن است؛ در شبکه‌ای فقط اگر کاربر خودش روشن کند
    const focusPull = stackMode
      ? data.centerFocus !== false
        ? 1
        : closeness
      : data.centerFocus === true
        ? 1
        : closeness;
    const panX = (800 - focusFlat.x) * focusPull + Math.sin(local * 0.5) * 18 * drift;
    // عمودی فقط ۵۵٪ لنگر می‌شود؛ وگرنه در زوم نزدیک، کارت‌ها روی سرصفحه می‌افتند
    const panY = (centerY - focusFlat.y) * focusPull * (stackMode ? 1 : 0.8);

    const cardW = SPATIAL_CARD_SIZE.width;
    const cardH = SPATIAL_CARD_SIZE.height;
    let camera = { tiltX, tiltY, zoom, panX, panY, centerY };
    let projected = items.map((_, index) => spatialProject(worlds[index], camera));
    /**
     * جابه‌جایی مستقیم روی بوم (۱٫۹۹٫۱): تا وقتی کاربر کارتی را می‌کشد،
     * دوربین همان فریم اول قفل می‌شود؛ وگرنه لنگرِ «آیتم فعال وسط قاب» هر
     * حرکت را خنثی می‌کرد و کارت تکان نمی‌خورد.
     */
    if (this.spatialDrag?.freeze) {
      camera = this.spatialDrag.camera;
      projected = items.map((_, index) => spatialProject(worlds[index], camera));
    } else {
      // حریم سرصفحه: اگر در نمای نزدیک بالاترین کارت به تیتر برسد، کل صفحه
      // کمی پایین می‌آید تا متن تیتر همیشه خوانا بماند
      const safeTop = 244;
      const highest = Math.min(...projected.map((point) => point.y - (cardH / 2) * point.scale));
      // جابه‌جایی پایین فقط تا جایی که کارت فوکوس‌دار از کادر پایین بیرون نزند
      const focusBottom = focusFlat.y + camera.panY;
      const maxShift = Math.max(0, 690 - focusBottom);
      const shift = Math.min(Math.max(0, safeTop - highest), maxShift);
      if (shift > 1) {
        camera = { ...camera, panY: camera.panY + shift };
        projected = items.map((_, index) => spatialProject(worlds[index], camera));
      }
      /**
       * با بزرگ‌نمایی تازه، کارت فعال می‌تواند از لبه‌ی پایین/کنار بیرون بزند
       * (۱٫۹۸٫۰). این‌جا خودِ کارت فعال داخل کادر «مهار» می‌شود تا همیشه کامل و
       * خوانا بماند.
       */
      if (zoom > 1.05) {
        const activeIndex = Math.max(0, Math.min(items.length - 1, focus));
        let rect = spatialCard(worlds[activeIndex], camera, cardW, cardH, 1.02 * (items[activeIndex]?.scale ?? 1), items[activeIndex]?.rotation ?? 0).corners;
        const bounds = () => ({
          minX: Math.min(...rect.map((corner) => corner.x)),
          maxX: Math.max(...rect.map((corner) => corner.x)),
          minY: Math.min(...rect.map((corner) => corner.y)),
          maxY: Math.max(...rect.map((corner) => corner.y)),
        });
        let box = bounds();
        let dx = 0;
        let dy = 0;
        if (box.minX < 32) dx = 32 - box.minX;
        else if (box.maxX > STAGE_W - 32) dx = STAGE_W - 32 - box.maxX;
        if (box.minY < safeTop) dy = safeTop - box.minY;
        else if (box.maxY > STAGE_H - 26) dy = STAGE_H - 26 - box.maxY;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          camera = { ...camera, panX: camera.panX + dx, panY: camera.panY + dy };
          projected = items.map((_, index) => spatialProject(worlds[index], camera));
          rect = spatialCard(worlds[activeIndex], camera, cardW, cardH, 1.02 * (items[activeIndex]?.scale ?? 1), items[activeIndex]?.rotation ?? 0).corners;
          box = bounds();
        }
      }
    }
    this.lastSpatialCamera = camera;

    // هاله‌ی نرم پشت صحنه، برای حس عمق
    const glow = ctx.createRadialGradient(800, centerY, 60, 800, centerY, 620);
    glow.addColorStop(0, hexToRgba(accent, 0.16));
    glow.addColorStop(0.55, hexToRgba(accent, 0.05));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // ردیف نقطه‌های عمق: صفحه‌ی سه‌بعدی را «زمین» می‌کند
    ctx.save();
    ctx.globalAlpha *= alpha * (data.layout === 'stack' ? 0.26 : 0.5);
    for (let gx = -2; gx <= 2; gx += 1) {
      for (let gy = -1; gy <= 2; gy += 1) {
        const point = spatialProject(
          { x: gx * 470 * data.spread, y: gy * 280 * data.spread, z: 380 * data.depth + 260 },
          camera,
        );
        if (point.scale <= 0.05) continue;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2.2 * point.scale, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(pal.ink, 0.1);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.restore();

    const dimFloor = data.focusDim + (0.88 - data.focusDim) * settle;
    /**
     * آیتم فعال، تنها ناحیه‌ی شارپ صحنه است (از ۱٫۹۸٫۰): ناحیه‌ی فوکس را روی
     * همان کارت می‌گذاریم تا بقیه — هرچه دورتر، محوتر — بلور شوند و خودِ کارت
     * فعال کاملاً واضح و خوانا بماند. در پایان صحنه که همه باید خوانده شوند،
     * این ناحیه برداشته می‌شود.
     */
    const sharpness = 1 - endFade;
    if (sharpness > 0.05 && items.length) {
      const activeIndex = Math.max(0, Math.min(items.length - 1, focus));
      const activeCard = spatialCard(worlds[activeIndex], camera, cardW, cardH, 1.02 * (items[activeIndex]?.scale ?? 1), items[activeIndex]?.rotation ?? 0);
      const xs = activeCard.corners.map((corner) => corner.x);
      const ys = activeCard.corners.map((corner) => corner.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      this.focusSpot = {
        x: (minX + maxX) / 2 / STAGE_W,
        y: (minY + maxY) / 2 / STAGE_H,
        rx: Math.min(0.75, (maxX - minX) / 2 / STAGE_W + 0.05),
        ry: Math.min(0.75, (maxY - minY) / 2 / STAGE_H + 0.05),
      };
    } else {
      this.focusSpot = null;
    }

    const order = items
      .map((_, index) => index)
      .sort((a, b) => projected[b].z - projected[a].z);

    order.forEach((index) => {
      const appear = itemAppear(timing, index, local);
      if (appear <= 0.001) return;
      const point = projected[index];
      const isFocus = index === focus;
      // در نمای نزدیک، آیتم‌های دیگر بیشتر محو می‌شوند تا کارت‌های بزرگ
      // اطراف کادر، صحنه را شلوغ نکنند
      // در نمای نزدیک، آیتم‌های دیگر تقریباً کنار می‌روند تا فقط فوکوس بماند
      // در استک، لایه‌های عقب عمداً کم‌رنگ‌تر می‌مانند تا دسته شلوغ نشود
      /**
       * آیتم‌های غیرفعال دیگر «محوِ نامرئی» نیستند؛ بلور می‌شوند ولی دیده
       * می‌شوند — و هرچه از آیتم فعال دورتر باشند محوتر (۱٫۹۸٫۰).
       */
      const focusPoint = projected[Math.max(0, Math.min(items.length - 1, focus))];
      const away = Math.hypot(point.x - focusPoint.x, point.y - focusPoint.y);
      const awayFade = Math.min(1, Math.max(0, 1 - away / (STAGE_W * 0.42)));
      const itemAlpha = isFocus
        ? 1
        : Math.max(
            0.16,
            (stackMode
              ? dimFloor * 0.9 * (1 - 0.35 * closeness)
              : dimFloor * (1 - 0.42 * closeness)) *
              (0.32 + 0.68 * awayFade),
          );
      // آیتم فوکوس‌دار کمی بزرگ‌تر است تا لایه‌ی جلو را حس کند
      const enterScale = (0.86 + 0.14 * appear) * (isFocus ? 1.02 : 1);
      // آیتمی که محو شده یا کامل از کادر بیرون افتاده، رسم نمی‌شود
      if (!isFocus && itemAlpha < 0.09) return;
      const margin = 160;
      if (
        point.x < -margin ||
        point.x > STAGE_W + margin ||
        point.y < -margin ||
        point.y > STAGE_H + margin
      ) {
        return;
      }
      const scale = point.scale * enterScale;
      if (scale <= 0.02) return;
      const item = items[index];

      // کارت روی همان صفحه‌ی کج سه‌بعدی می‌نشیند؛ گوشه‌ها و متن با
      // ترانسفورم همان صفحه کشیده می‌شوند تا پرسپکتیو واقعی دیده شود.
      const card = spatialCard(worlds[index], camera, cardW, cardH, enterScale * (item.scale ?? 1), item.rotation ?? 0);
      // item.x/item.y are offsets in the unrotated world axes.  Keep the
      // inverse drag basis unrotated even though the rendered card is turned.
      const dragCard = Math.abs(item.rotation ?? 0) > 0.001
        ? spatialCard(worlds[index], camera, cardW, cardH, enterScale * (item.scale ?? 1), 0)
        : card;
      this.spatialBasis[index] = { ex: dragCard.ex, ey: dragCard.ey };
      if (appear > 0.5) {
        const xs = card.corners.map((corner) => corner.x);
        const ys = card.corners.map((corner) => corner.y);
        if (Math.abs(item.rotation ?? 0) > 0.001) {
          // A rotated projected card needs an oriented hit box, not its
          // axis-aligned bounding box (which selects empty corners too).
          const center = {
            x: xs.reduce((sum, value) => sum + value, 0) / xs.length,
            y: ys.reduce((sum, value) => sum + value, 0) / ys.length,
          };
          const width = Math.hypot(card.ex.x, card.ex.y) * cardW;
          const height = Math.hypot(card.ey.x, card.ey.y) * cardH;
          const rotation = (Math.atan2(card.ex.y, card.ex.x) * 180) / Math.PI;
          this.markHit(
            `item-${index}`,
            center.x - width / 2,
            center.y - height / 2,
            width,
            height,
            rotation,
          );
        } else {
          this.markHit(
            `item-${index}`,
            Math.min(...xs),
            Math.min(...ys),
            Math.max(...xs) - Math.min(...xs),
            Math.max(...ys) - Math.min(...ys),
          );
        }
      }
      ctx.save();
      ctx.globalAlpha *= alpha * appear * itemAlpha;
      ctx.transform(card.ex.x, card.ex.y, card.ey.x, card.ey.y, card.origin.x, card.origin.y);

      // سایه‌ی نرم زیر کارت (سایه‌ی آیتم فوکوس‌دار لهجه‌ای است)
      rr(ctx, 0, 0, cardW, cardH, 26);
      ctx.shadowColor = isFocus ? hexToRgba(accent, 0.4) : 'rgba(2,6,12,0.55)';
      ctx.shadowBlur = isFocus ? 34 : 22;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = isFocus ? pal.panelStrong : pal.panel;
      ctx.fill();
      /**
       * در حالت استک کارت‌ها روی هم می‌افتند و پنل نیمه‌شفاف است؛ کارت فعال
       * دو بار پر می‌شود تا محتوای لایه‌های عقب از داخلش دیده نشود.
       */
      if (stackMode && isFocus) ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // لایه‌ی شیشه‌ای: بالا روشن، پایین تیره
      const sheen = ctx.createLinearGradient(0, 0, 0, cardH);
      sheen.addColorStop(0, 'rgba(255,255,255,0.1)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
      rr(ctx, 0, 0, cardW, cardH, 26);
      ctx.fillStyle = sheen;
      ctx.fill();

      // قاب نازک + درخشش لهجه برای آیتم فوکوس‌دار
      rr(ctx, 0, 0, cardW, cardH, 26);
      ctx.strokeStyle = isFocus ? hexToRgba(accent, 0.8) : hexToRgba(pal.ink, 0.13);
      ctx.lineWidth = isFocus ? 1.9 : 1;
      ctx.stroke();

      // نوار لهجه‌ی گوشه‌ی بالا (راست)
      const barW = 74 * (0.6 + 0.4 * appear);
      rr(ctx, cardW - 26 - barW, 26, barW, 4, 2);
      ctx.fillStyle = isFocus ? accent : hexToRgba(accent, 0.45);
      ctx.fill();

      /**
       * در استک، لایه‌های عقب مثل کارت‌های بسته‌ی یک دسته رسم می‌شوند: بدنه و
       * قاب و شماره، بدون متن؛ وگرنه متن چند کارت روی هم می‌افتد و خواندنِ
       * کارت جلویی سخت می‌شود.
       */
      if (stackMode && !isFocus) {
        // شماره‌ی لایه‌های عقب در همان حلقه‌ی نشانگرها رسم می‌شود
        ctx.restore();
        return;
      }

      // محتوا: کارت عددی، عکس، نمودار کوچک یا متن بزرگ (از ۱٫۷۸٫۰)
      const innerRight = cardW - 26;
      const kind = item.kind ?? 'card';

      if (kind === 'image') {
        const image = this.mediaImage(project, item.mediaId ?? null);
        ctx.save();
        rr(ctx, 0, 0, cardW, cardH, 26);
        ctx.clip();
        if (image && image.width) {
          const src = coverRect(image, cardW, cardH, 1.02, 0, 0);
          ctx.drawImage(image, src.sx, src.sy, src.sw, src.sh, 0, 0, cardW, cardH);
        } else {
          ctx.fillStyle = hexToRgba(pal.ink, 0.07);
          ctx.fillRect(0, 0, cardW, cardH);
          drawText(ctx, 'عکسی انتخاب نشده', cardW / 2, cardH / 2, {
            size: 15,
            weight: 600,
            color: pal.inkFaint,
            align: 'center',
          });
        }
        // پرده‌ی تیره‌ی پایین برای خوانایی عنوان روی عکس
        const shade = ctx.createLinearGradient(0, cardH * 0.42, 0, cardH);
        shade.addColorStop(0, 'rgba(4,8,14,0)');
        shade.addColorStop(1, 'rgba(4,8,14,0.85)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, cardH * 0.42, cardW, cardH * 0.58);
        ctx.restore();
        rr(ctx, 0, 0, cardW, cardH, 26);
        ctx.strokeStyle = isFocus ? hexToRgba(accent, 0.85) : hexToRgba(pal.ink, 0.18);
        ctx.lineWidth = isFocus ? 2 : 1;
        ctx.stroke();
        drawText(ctx, item.title, innerRight, cardH - 36, {
          size: 22,
          weight: 700,
          color: '#ffffff',
          maxWidth: cardW - 60,
        });
        if (item.note) {
          drawText(ctx, item.note, innerRight, cardH - 14, {
            size: 13,
            weight: 500,
            color: 'rgba(255,255,255,0.78)',
            maxWidth: cardW - 60,
          });
        }
      } else if (kind === 'chart') {
        const rows = item.rows ?? [];
        drawText(ctx, item.title, innerRight, 58, {
          size: 21,
          weight: 700,
          color: pal.ink,
          maxWidth: cardW - 60,
        });
        const maxRow = Math.max(1, ...rows.map((row) => row.value));
        const rowH = Math.min(44, (cardH - 104) / Math.max(1, rows.length));
        const barW = cardW - 52;
        rows.forEach((row, rowIndex) => {
          const y = 84 + rowIndex * rowH;
          drawText(ctx, row.label, innerRight, y + 13, {
            size: 13.5,
            weight: 600,
            color: pal.inkDim,
            maxWidth: barW - 90,
          });
          drawText(ctx, toFa(row.value), 26, y + 13, {
            size: 13.5,
            weight: 700,
            color: isFocus ? accent : pal.inkDim,
            align: 'left',
          });
          const railY = y + 22;
          rr(ctx, 26, railY, barW, 6, 3);
          ctx.fillStyle = hexToRgba(pal.ink, 0.1);
          ctx.fill();
          const grow = Math.max(0, Math.min(1, row.value / maxRow)) * appear;
          if (grow > 0.01) {
            rr(ctx, 26, railY, Math.max(4, barW * grow), 6, 3);
            ctx.fillStyle = isFocus ? accent : hexToRgba(accent, 0.7);
            ctx.fill();
          }
        });
        if (!rows.length) {
          drawText(ctx, 'ردیف نمودار اضافه نشده', cardW / 2, cardH / 2, {
            size: 14,
            weight: 500,
            color: pal.inkFaint,
            align: 'center',
          });
        }
      } else if (kind === 'text') {
        if (item.value) {
          drawText(ctx, item.value, innerRight, 56, {
            size: 15,
            weight: 700,
            color: isFocus ? accent : hexToRgba(accent, 0.75),
            maxWidth: cardW - 60,
          });
        }
        drawParagraph(ctx, item.title, innerRight, 116, cardW - 52, {
          size: 30,
          weight: 800,
          color: pal.ink,
          lineHeight: 40,
          maxLines: 2,
        });
        if (item.note) {
          drawText(ctx, item.note, innerRight, cardH - 30, {
            size: 13.5,
            weight: 500,
            color: pal.inkDim,
            maxWidth: cardW - 60,
          });
        }
      } else {
        drawText(ctx, item.title, innerRight, 72, {
          size: 23,
          weight: 700,
          color: pal.ink,
          maxWidth: cardW - 64,
        });
        if (item.value) {
          drawText(ctx, item.value, innerRight, cardH - 58, {
            size: 46,
            weight: 800,
            color: isFocus ? accent : pal.ink,
            maxWidth: cardW - 64,
          });
        }
        if (item.note) {
          drawText(ctx, item.note, innerRight, cardH - 26, {
            size: 14.5,
            weight: 500,
            color: pal.inkDim,
            maxWidth: cardW - 64,
          });
        }
      }
      ctx.restore();

      // شماره‌ی آیتم: از مرکز صحنه به گوشه‌ی خودش پرتاب می‌شود
      if (data.numbers) {
        const flight = Math.min(1, Math.max(0, badgeFlight(timing, index, local)));
        const centerPoint = spatialProject({ x: 0, y: 0, z: 0 }, camera);
        // گوشه‌ی بالا-راست همان کارتِ کج‌شده؛ هر آیتم نقطه‌ی خودش را دارد
        const target = spatialProject(
          { x: worlds[index].x + cardW / 2 - 6, y: worlds[index].y - cardH / 2 + 6, z: worlds[index].z },
          camera,
        );
        const bx = centerPoint.x + (target.x - centerPoint.x) * flight;
        const by = centerPoint.y + (target.y - centerPoint.y) * flight;
        const radius = (17 + 12 * (1 - flight)) * Math.max(0.42, point.scale * enterScale);
        ctx.save();
        ctx.globalAlpha *= alpha * appear * (isFocus ? 1 : Math.max(0.1, itemAlpha));
        ctx.shadowColor = 'rgba(2,6,12,0.45)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 4;
        ctx.beginPath();
        ctx.arc(bx, by, radius, 0, Math.PI * 2);
        ctx.fillStyle = isFocus ? accent : 'rgba(8,15,24,0.9)';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.beginPath();
        ctx.arc(bx, by, radius, 0, Math.PI * 2);
        ctx.strokeStyle = isFocus ? hexToRgba(accent, 0.9) : hexToRgba(accent, 0.45);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        drawText(ctx, spatialNumber(index, data), bx, by + radius * 0.36, {
          size: radius * 1.05,
          weight: 800,
          color: isFocus ? '#04121a' : accent,
          align: 'center',
        });
        ctx.restore();
      }
    });
    // نکته (۱٫۹۷٫۱): این‌جا restore اضافه نباشد؛ هر کارت save/restore خودش را
    // بسته است و یک restore بیشتر، ترانسفورم فریم را از بین می‌برد.
  }

  /**
   * عنصر ویدیوی یک کلیپ را برمی‌گرداند (فقط در مرورگر).
   * منبع‌های «blob:» پس از تازه‌سازی صفحه از بین می‌روند؛ در آن حالت
   * روی تصویر جانشین/پس‌زمینه می‌افتد و صحنه خالی نمی‌ماند.
   */
  private videoFor(item: MediaItem | null): HTMLVideoElement | null {
    if (!item) return null;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const cached = this.videos.get(item.src);
    if (cached) return cached;
    try {
      const video = document.createElement('video') as HTMLVideoElement;
      video.src = item.src;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.addEventListener('loadeddata', () => {
        this.revision += 1;
      });
      this.videos.set(item.src, video);
      return video;
    } catch {
      return null;
    }
  }

  /**
   * صحنه‌ی کلیپ با رونویس (از ۱٫۷۵٫۰).
   *
   * کلیپ در یک کارت ۱۶:۹ پخش می‌شود و متن گفتار کنارش می‌آید؛ جمله‌ی در حال
   * پخش روشن است، عبارت مهم داخلش هایلایت می‌شود و متن آرام بالا می‌رود.
   * زمان پخش از `offset` کلیپ + زمان داخلی صحنه می‌آید.
   */
  private drawClipScene(
    project: Project,
    scene: ClipScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const data = normalizeClip(scene.clip);
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.12, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 176, maxWidth: 900 });

    const total = Math.max(2, clipLength(data));
    const time = Math.min(total, Math.max(0, local));
    const media = (project.media ?? []).find((item) => item.id === data.mediaId) ?? null;
    const posterItem = (project.media ?? []).find((item) => item.id === data.posterId) ?? null;
    const poster = posterItem ? this.imageFor(posterItem) : null;

    /* پیشرفت پخش کلیپ */
    const wanted = data.offset + time;
    const video = this.videoFor(media);
    let videoFrame: HTMLVideoElement | null = null;
    if (video && video.readyState >= 2 && video.videoWidth > 0) {
      const key = `${scene.id}:${media?.src ?? ''}`;
      if (this.clipState.key !== key) {
        this.clipState = { key, time: wanted };
        try {
          video.currentTime = wanted;
        } catch {
          /* برخی مرورگرها تا آماده‌شدن متادیتا اجازه‌ی seek نمی‌دهند */
        }
        video.muted = !data.audio;
        void video.play().catch(() => undefined);
      } else {
        const drift = Math.abs(video.currentTime - wanted);
        if (drift > 0.45) {
          try {
            video.currentTime = wanted;
          } catch {
            /* ignore */
          }
        }
        if (video.paused && !video.ended) {
          void video.play().catch(() => undefined);
        }
      }
      video.muted = !data.audio;
      videoFrame = video;
    }

    /* کارت کلیپ */
    const cardX = 118;
    const cardW = 812;
    const cardY = 252;
    const cardH = 458;

    ctx.save();
    ctx.globalAlpha *= alpha;

    ctx.save();
    rr(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.clip();
    if (videoFrame) {
      const ratio = videoFrame.videoWidth / Math.max(1, videoFrame.videoHeight);
      const targetRatio = cardW / cardH;
      let sw = videoFrame.videoWidth;
      let sh = videoFrame.videoHeight;
      if (ratio > targetRatio) sw = sh * targetRatio;
      else sh = sw / targetRatio;
      const sx = (videoFrame.videoWidth - sw) / 2;
      const sy = (videoFrame.videoHeight - sh) / 2;
      ctx.drawImage(videoFrame, sx, sy, sw, sh, cardX, cardY, cardW, cardH);
    } else if (poster) {
      const src = coverRect(poster, cardW, cardH, 1.03, 0, 0);
      ctx.drawImage(poster, src.sx, src.sy, src.sw, src.sh, cardX, cardY, cardW, cardH);
    } else {
      const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
      grad.addColorStop(0, hexToRgba(accent, 0.24));
      grad.addColorStop(1, 'rgba(4,7,12,0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(cardX, cardY, cardW, cardH);
      drawText(ctx, media ? 'کلیپ آماده‌ی پخش نیست' : 'کلیپ انتخاب نشده', cardX + cardW / 2, cardY + cardH / 2 - 8, {
        size: 22,
        weight: 700,
        color: hexToRgba(pal.ink, 0.55),
        align: 'center',
      });
      drawText(
        ctx,
        media ? 'پس از تازه‌سازی صفحه، فایل کلیپ را دوباره انتخاب کنید' : 'در پنل، فایل ویدیو را اضافه کنید',
        cardX + cardW / 2,
        cardY + cardH / 2 + 24,
        { size: 14, weight: 500, color: hexToRgba(pal.ink, 0.34), align: 'center' },
      );
    }
    // پرده‌ی پایین کارت برای زیرنویس گوینده
    const shade = ctx.createLinearGradient(0, cardY + cardH * 0.62, 0, cardY + cardH);
    shade.addColorStop(0, 'rgba(4,7,12,0)');
    shade.addColorStop(1, 'rgba(4,7,12,0.82)');
    ctx.fillStyle = shade;
    ctx.fillRect(cardX, cardY + cardH * 0.62, cardW, cardH * 0.38);
    ctx.restore();

    rr(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.strokeStyle = hexToRgba(accent, 0.28);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // گوینده و منبع
    drawText(ctx, data.speaker, cardX + cardW - 22, cardY + cardH - 46, {
      size: 22,
      weight: 700,
      color: 'rgba(255,255,255,0.95)',
      maxWidth: cardW - 44,
      shadow: 'rgba(0,0,0,0.5)',
    });
    if (data.source) {
      drawText(ctx, data.source, cardX + cardW - 22, cardY + cardH - 22, {
        size: 13.5,
        weight: 500,
        color: 'rgba(255,255,255,0.66)',
        maxWidth: cardW - 44,
      });
    }

    // نوار پیشرفت کلیپ
    const trackW = cardW - 44;
    rr(ctx, cardX + 22, cardY + cardH + 14, trackW, 5, 3);
    ctx.fillStyle = hexToRgba(pal.ink, 0.12);
    ctx.fill();
    const played = Math.min(1, time / total);
    if (played > 0.001) {
      rr(ctx, cardX + 22 + trackW * (1 - played), cardY + cardH + 14, trackW * played, 5, 3);
      ctx.fillStyle = accent;
      ctx.fill();
    }
    // دکمه‌ی پخش کوچک، فقط نشانه‌ی بصری
    ctx.beginPath();
    ctx.arc(cardX + 20, cardY + 22, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4,7,12,0.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cardX + 16, cardY + 15);
    ctx.lineTo(cardX + 26, cardY + 22);
    ctx.lineTo(cardX + 16, cardY + 29);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();

    /* رونویس */
    const panelX = 962;
    const panelW = 520;
    const panelY = 252;
    const panelH = 458;
    rr(ctx, panelX, panelY, panelW, panelH, 18);
    ctx.fillStyle = pal.panel;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(pal.ink, 0.1);
    ctx.lineWidth = 1;
    ctx.stroke();

    drawText(ctx, 'متن گفتار', panelX + panelW - 22, panelY + 36, {
      size: 15,
      weight: 700,
      color: pal.inkDim,
      maxWidth: panelW - 44,
    });

    const cues = data.cues;
    const active = activeCueIndex(data, time);
    // در حالت کارائوکه جمله‌ی فعال دو خط می‌شود؛ ردیف‌ها کمی بلندتر می‌شوند
    const lineH = data.karaoke ? 56 : 52;
    const visible = Math.max(3, Math.floor((panelH - 84) / lineH));
    // پنجره‌ی متن حول جمله‌ی فعال می‌لغزد (مثل تله‌پرامپتر)
    const maxStart = Math.max(0, cues.length - visible);
    const windowStart = Math.min(maxStart, Math.max(0, active - Math.floor(visible / 2)));
    const phrase = this.highlightPhrase(scene).trim();
    const marker = markerColorOf(normalizeMarker(scene.marker), accent) ?? {
      style: 'band' as const,
      color: accent,
      opacity: 0.32,
      radius: 8,
      thickness: 1,
      order: 1,
    };
    cues.slice(windowStart, windowStart + visible).forEach((cue, offsetIndex) => {
      const index = windowStart + offsetIndex;
      const isActive = index === active;
      const done = index < active;
      const y = panelY + 74 + offsetIndex * lineH;
      const reveal = isActive ? cueProgress(cue, time) : done ? 1 : 0;
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * (isActive ? 1 : done ? 0.42 : 0.3);
      if (isActive) {
        rr(ctx, panelX + 12, y - 4, panelW - 24, lineH - 6, 10);
        ctx.fillStyle = hexToRgba(accent, 0.1);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(panelX + 6, y - 2, 3, lineH - 12);
      }
      if (isActive && data.karaoke) {
        // تایپوگرافی هم‌گام با صدا: کلمه‌ی در حال خواندن روشن و خط‌کشیده
        this.drawKaraokeLine(
          wordsForCue(cue),
          time,
          panelX + panelW - 24,
          y + 22,
          panelW - 56,
          24,
          18,
          pal,
          accent,
        );
      } else if (isActive && phrase && locatePhrase(cue.text, phrase)) {
        const lines = layoutRichText(ctx, cue.text, phrase, panelW - 56, 19, 500);
        drawRichParagraph(ctx, lines, panelX + panelW - 24, y + 6, {
          size: 19,
          weight: 500,
          color: pal.ink,
          accent,
          lineHeight: 28,
          maxLines: 2,
          sweep: this.highlightSweep(reveal),
          marker,
          markerReveal: this.highlightSweep(reveal),
        });
      } else {
        drawParagraph(ctx, cue.text, panelX + panelW - 24, y + 6, panelW - 56, {
          size: 19,
          weight: isActive ? 600 : 500,
          color: isActive ? pal.ink : pal.inkDim,
          lineHeight: 28,
          maxLines: 2,
          align: 'right',
        });
      }
      ctx.restore();
    });

    // شمارنده‌ی جمله‌ها
    if (cues.length) {
      drawText(ctx, `${toFa(active + 1)} از ${toFa(cues.length)}`, panelX + 22, panelY + panelH - 20, {
        size: 12.5,
        weight: 600,
        color: pal.inkFaint,
        align: 'left',
      });
    }

    ctx.restore();
  }

  /**
   * صحنه‌ی روزنامه با دوربین سینمایی (از ۱٫۷۳٫۰).
   *
   * یک صفحه‌ی روزنامه‌ای با نواحی ثابت (سرصفحه، لید، تصویر، نمودار، شاخص‌ها،
   * جدول) و مجموعه‌ای «نما» که دوربین روی هر ناحیه زوم می‌کند، می‌ماند و
   * برمی‌گردد. هایلایت/شمارنده/رشد نمودار/باز شدن جدول داخل همان نما اجرا
   * می‌شوند و همه از داده‌ی قابل‌ویرایش صحنه می‌آیند.
   */
  private drawNewspaperScene(
    project: Project,
    scene: NewspaperScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const data = normalizeNewspaper(scene.newspaper);
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.1, -240);

    const phases = newspaperPhases(data.shots, scene.duration).phases;
    const view = newspaperView(phases, local);
    const activeShot = view.index >= 0 ? phases[view.index]?.shot ?? null : null;
    const holdEase = this.ease(view.hold);
    const intro = (delay: number) => this.ease((local - 0.12 - delay) / 0.5);

    const page = { x: 96, y: 168, w: 1408, h: 668 };
    const leftX = 118;
    const leftW = 642;
    const rightX = 1482;
    const rightW = 690;
    const columnRule = 776;

    ctx.save();
    ctx.globalAlpha *= alpha;

    // دوربین: زوم روی ناحیه‌ی نمای فعال، با برگشت نرم به صفحه‌ی کامل
    if (view.scale > 1.0005) {
      ctx.translate(STAGE_W / 2, 470);
      ctx.scale(view.scale, view.scale);
      ctx.translate(-view.fx, -view.fy);
    }

    /* کاغذ */
    rr(ctx, page.x, page.y, page.w, page.h, 20);
    ctx.fillStyle = pal.dark ? 'rgba(9,16,24,0.94)' : 'rgba(255,253,247,0.97)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(pal.ink, 0.1);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.save();
    rr(ctx, page.x, page.y, page.w, page.h, 20);
    ctx.clip();

    /* --- سرصفحه --- */
    const masthead = intro(0);
    ctx.globalAlpha = alpha * masthead;
    drawText(ctx, data.kicker, rightX, 214, {
      size: 20,
      weight: 700,
      color: accent,
      align: 'right',
      maxWidth: 420,
    });
    if (data.dateline) {
      drawText(ctx, data.dateline, leftX, 214, {
        size: 14.5,
        weight: 500,
        color: pal.inkFaint,
        align: 'left',
        maxWidth: 300,
      });
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToRgba(pal.ink, 0.22);
    ctx.fillRect(leftX, 226, rightX - leftX, 2);
    ctx.fillStyle = hexToRgba(pal.ink, 0.1);
    ctx.fillRect(leftX, 231, rightX - leftX, 1);

    /* --- تیتر و زیرتیتر --- */
    const titleP = intro(0.12);
    ctx.globalAlpha = alpha * titleP;
    const titleH = drawParagraph(ctx, scene.title, rightX, 254, rightW, {
      size: 46,
      weight: 800,
      color: pal.ink,
      lineHeight: 54,
      maxLines: 2,
      align: 'right',
    });
    if (scene.subtitle) {
      drawParagraph(ctx, scene.subtitle, rightX, 254 + titleH + 8, rightW, {
        size: 19,
        weight: 500,
        color: pal.inkDim,
        lineHeight: 28,
        maxLines: 1,
        align: 'right',
      });
    }
    ctx.globalAlpha = alpha;

    /* --- لید --- */
    const leadP = intro(0.2);
    ctx.globalAlpha = alpha * leadP;
    const leadRect = NEWSPAPER_REGION_RECTS.lead;
    const phrase = activeShot?.region === 'lead' ? activeShot.highlight?.trim() ?? '' : '';
    if (phrase && locatePhrase(data.lead, phrase)) {
      const lines = layoutRichText(ctx, data.lead, phrase, rightW, 20.5, 500);
      // اگر کاربر نشانگر انتخاب نکرده، همان نوار ماژیکی روزنامه رسم می‌شود
      const leadMarker = markerColorOf(normalizeMarker(scene.marker), accent) ?? {
        style: 'band' as const,
        color: accent,
        opacity: 0.3,
        radius: 8,
        thickness: 1,
        order: 1,
      };
      drawRichParagraph(ctx, lines, rightX, leadRect.y + 4, {
        size: 20.5,
        weight: 500,
        color: pal.ink,
        accent,
        lineHeight: 33,
        maxLines: 4,
        sweep: holdEase,
        marker: leadMarker,
        markerReveal: holdEase,
      });
    } else if (data.lead) {
      drawParagraph(ctx, data.lead, rightX, leadRect.y + 4, rightW, {
        size: 20.5,
        weight: 500,
        color: pal.inkDim,
        lineHeight: 33,
        maxLines: 4,
        align: 'right',
      });
    }
    ctx.globalAlpha = alpha;

    /* --- تصویر --- */
    const imgRect = NEWSPAPER_REGION_RECTS.image;
    const imgP = intro(0.3);
    const image = this.mediaImage(project, data.imageId);
    ctx.globalAlpha = alpha * imgP;
    ctx.save();
    rr(ctx, imgRect.x, imgRect.y, imgRect.w, imgRect.h, 16);
    ctx.clip();
    if (image) {
      const src = coverRect(image, imgRect.w, imgRect.h, 1.04, 0, 0);
      ctx.drawImage(image, src.sx, src.sy, src.sw, src.sh, imgRect.x, imgRect.y, imgRect.w, imgRect.h);
      const shade = ctx.createLinearGradient(0, imgRect.y + imgRect.h * 0.55, 0, imgRect.y + imgRect.h);
      shade.addColorStop(0, 'rgba(4,7,12,0)');
      shade.addColorStop(1, 'rgba(4,7,12,0.78)');
      ctx.fillStyle = shade;
      ctx.fillRect(imgRect.x, imgRect.y, imgRect.w, imgRect.h);
    } else {
      const grad = ctx.createLinearGradient(imgRect.x, imgRect.y, imgRect.x + imgRect.w, imgRect.y + imgRect.h);
      grad.addColorStop(0, hexToRgba(accent, 0.26));
      grad.addColorStop(1, hexToRgba(accent, 0.04));
      ctx.fillStyle = grad;
      ctx.fillRect(imgRect.x, imgRect.y, imgRect.w, imgRect.h);
      drawText(ctx, 'تصویر صفحه', imgRect.x + imgRect.w / 2, imgRect.y + imgRect.h / 2 - 6, {
        size: 20,
        weight: 700,
        color: hexToRgba(pal.ink, 0.4),
        align: 'center',
      });
      drawText(ctx, 'از کتابخانه انتخاب کنید', imgRect.x + imgRect.w / 2, imgRect.y + imgRect.h / 2 + 24, {
        size: 14,
        weight: 500,
        color: hexToRgba(pal.ink, 0.26),
        align: 'center',
      });
    }
    ctx.restore();
    rr(ctx, imgRect.x, imgRect.y, imgRect.w, imgRect.h, 16);
    ctx.strokeStyle = hexToRgba(pal.ink, 0.14);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (data.caption) {
      drawText(ctx, data.caption, imgRect.x + imgRect.w - 18, imgRect.y + imgRect.h - 16, {
        size: 15,
        weight: 500,
        color: 'rgba(255,255,255,0.9)',
        maxWidth: imgRect.w - 40,
      });
    }
    ctx.globalAlpha = alpha;

    /* --- نمودار صفحه --- */
    const chartRect = NEWSPAPER_REGION_RECTS.chart;
    const chartP = intro(0.24);
    if (chartP > 0.001) {
      ctx.globalAlpha = alpha * chartP;
      rr(ctx, chartRect.x, chartRect.y, chartRect.w, chartRect.h, 16);
      ctx.fillStyle = pal.dark ? 'rgba(255,255,255,0.035)' : 'rgba(9,18,28,0.04)';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(pal.ink, 0.09);
      ctx.lineWidth = 1;
      ctx.stroke();
      if (data.chartTitle) {
        drawText(ctx, data.chartTitle, chartRect.x + chartRect.w - 22, chartRect.y + 34, {
          size: 18,
          weight: 700,
          color: pal.inkDim,
          maxWidth: chartRect.w - 44,
        });
      }
      const growBoost = activeShot?.grow ? holdEase : 0;
      const baseGrow = 0.35 + 0.65 * intro(0.3);
      const barProgress = Math.max(baseGrow, growBoost);
      const maxValue = Math.max(1, ...data.chart.map((point) => point.value));
      const rows = data.chart.length;
      const top = chartRect.y + 54;
      const rowH = Math.min(46, (chartRect.h - 64) / Math.max(1, rows));
      const labelRight = chartRect.x + chartRect.w - 22;
      const barLeft = chartRect.x + 56;
      const barRight = labelRight - 152;
      const trackW = Math.max(40, barRight - barLeft);
      data.chart.forEach((point, index) => {
        const rowY = top + index * rowH;
        drawText(ctx, point.label, labelRight, rowY + rowH * 0.62, {
          size: 15.5,
          weight: 600,
          color: pal.ink,
          maxWidth: 148,
        });
        // شیار
        rr(ctx, barLeft, rowY + rowH * 0.3, trackW, 10, 5);
        ctx.fillStyle = hexToRgba(pal.ink, 0.08);
        ctx.fill();
        // میله از راست به چپ (RTL)
        const ratio = Math.max(0, Math.min(1, point.value / maxValue)) * barProgress;
        const width = Math.max(0, trackW * ratio);
        if (width > 0.5) {
          rr(ctx, barRight - width, rowY + rowH * 0.3, width, 10, 5);
          ctx.fillStyle = hexToRgba(accent, 0.32 + 0.5 * barProgress);
          ctx.fill();
        }
        // عدد در نوک میله می‌ایستد تا در زوم هم دیده شود
        const tip = barRight - trackW * Math.max(0, Math.min(1, point.value / maxValue));
        drawText(ctx, toFa(point.value), tip - 10, rowY + rowH * 0.64, {
          size: 14.5,
          weight: 700,
          color: pal.inkFaint,
          align: 'right',
        });
      });
      ctx.globalAlpha = alpha;
    }

    /* --- شاخص‌ها --- */
    const statsRect = NEWSPAPER_REGION_RECTS.stats;
    const statsP = intro(0.27);
    if (statsP > 0.001 && data.stats.length) {
      ctx.globalAlpha = alpha * statsP;
      const countProgress = activeShot?.count ? Math.max(0.05, holdEase) : 1;
      const cellW = statsRect.w / data.stats.length;
      data.stats.forEach((stat, index) => {
        const cellRight = statsRect.x + statsRect.w - index * cellW;
        if (index > 0) {
          ctx.fillStyle = hexToRgba(pal.ink, 0.09);
          ctx.fillRect(cellRight + 8, statsRect.y + 10, 1, statsRect.h - 20);
        }
        drawText(ctx, stat.label, cellRight - 18, statsRect.y + 30, {
          size: 14.5,
          weight: 600,
          color: pal.inkDim,
          maxWidth: cellW - 36,
        });
        const target = parseFaNumber(stat.value);
        const shown = animateStatValue(stat.value, target, Math.max(statsP, countProgress));
        drawText(ctx, shown, cellRight - 18, statsRect.y + 84, {
          size: 38,
          weight: 800,
          color: pal.ink,
          maxWidth: cellW - 36,
        });
        if (stat.hint) {
          drawText(ctx, stat.hint, cellRight - 18, statsRect.y + 112, {
            size: 13.5,
            weight: 600,
            color: accent,
            maxWidth: cellW - 36,
          });
        }
      });
      ctx.globalAlpha = alpha;
    }

    /* --- جدول صفحه --- */
    const tableRect = NEWSPAPER_REGION_RECTS.table;
    const tableP = intro(0.3);
    if (tableP > 0.001) {
      ctx.globalAlpha = alpha * tableP;
      const table = data.table;
      const columns = table.columns.slice(0, 3);
      const rows = table.rows.slice(0, 4);
      const weights = [46, 27, 27];
      const totalWeight = weights.slice(0, columns.length).reduce((sum, w) => sum + w, 0) || 1;
      const widths = weights.slice(0, columns.length).map((w) => (tableRect.w * w) / totalWeight);
      const colRight: number[] = [];
      let cursor = tableRect.x + tableRect.w;
      widths.forEach((width, index) => {
        colRight[index] = cursor;
        cursor -= width;
      });
      drawText(ctx, table.caption || 'جدول صفحه', tableRect.x + tableRect.w, tableRect.y + 20, {
        size: 15,
        weight: 700,
        color: pal.inkDim,
        maxWidth: tableRect.w,
      });
      const headerY = tableRect.y + 52;
      columns.forEach((column, index) => {
        drawText(ctx, column, colRight[index] - 14, headerY, {
          size: 15.5,
          weight: 700,
          color: accent,
          maxWidth: widths[index] - 20,
        });
      });
      ctx.fillStyle = hexToRgba(accent, 0.3);
      ctx.fillRect(tableRect.x, headerY + 10, tableRect.w, 1.4);
      const rowH = Math.min(34, (tableRect.h - 74) / Math.max(1, rows.length));
      const revealProgress = activeShot?.reveal ? holdEase : 1;
      rows.forEach((row, rowIndex) => {
        const rowAppear = activeShot?.reveal
          ? this.ease((revealProgress - rowIndex * 0.16) / 0.3)
          : 1;
        if (rowAppear <= 0.01) return;
        const y = headerY + 16 + rowIndex * rowH;
        ctx.save();
        ctx.globalAlpha = ctx.globalAlpha * rowAppear;
        columns.forEach((_, index) => {
          const cell = row[index] ?? '';
          if (!cell) return;
          drawText(ctx, cell, colRight[index] - 14, y + rowH * 0.66, {
            size: 15,
            weight: index === 0 ? 600 : 500,
            color: index === 0 ? pal.ink : pal.inkDim,
            maxWidth: widths[index] - 20,
          });
        });
        ctx.restore();
        if (rowIndex < rows.length - 1) {
          ctx.fillStyle = hexToRgba(pal.ink, 0.07);
          ctx.fillRect(tableRect.x, y + rowH * 0.94, tableRect.w, 1);
        }
      });
      ctx.globalAlpha = alpha;
    }

    /* --- قاعده‌ی ستون‌ها --- */
    ctx.fillStyle = hexToRgba(pal.ink, 0.12);
    ctx.fillRect(columnRule, 254, 1, 520);

    ctx.restore(); // clip کاغذ
    ctx.restore(); // دوربین
  }

  private drawBulletsScene(
    scene: BulletsScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 190 });

    ctx.save();
    ctx.globalAlpha *= alpha;
    const startY = 300;
    const rowGap = 96;
    // Current collection plus the items which are entering/leaving at this
    // exact playhead position.  The current project array is never mutated.
    const bulletRows = sampleBulletCollection(scene, local).rows;
    /**
     * ریتم دوربین روی موردهای فهرست (از ۱٫۹۳٫۰): همان حرکت تیترهای روزنامه —
     * زوم روی هر مورد، توقف، برگشت و رفتن به مورد بعدی؛ و در پایان صحنه
     * موردها با ease جمع می‌شوند و از چپ بیرون می‌روند.
     */
    const bulletsExitWindow = Math.min(1.15, Math.max(0.55, scene.duration * 0.18));
    /**
     * جعبه‌ی ستون فهرست (از ۱٫۹۷٫۱): زوم دوربین نباید متن یا شماره‌ها را از
     * کادر بیرون ببرد. ستون تقریباً تمام عرض صحنه را می‌گیرد، پس سقف زوم از
     * همین جعبه حساب می‌شود و لنگر هم وسط خودِ ستون می‌نشیند — نه وسط صحنه.
     * (قبلاً زوم ۱٫۳ حول مرکز صحنه، لبه‌ی راستِ سطرها را بیرون می‌انداخت.)
     */
    const colBox = {
      left: Math.max(24, STAGE_W - 198 - 940),
      right: STAGE_W - 118,
      top: startY - 34,
      bottom: startY + Math.max(0, bulletRows.length - 1) * rowGap + 62,
    };
    const columnCenterX = (colBox.left + colBox.right) / 2;
    const bulletAnchors = bulletRows.map((row) => {
      // لنگر دوربین/فوکس هم با جابه‌جایی دستی سطر همراه می‌شود (۱٫۹۹٫۲)
      const shift = layerOffset(scene, row.sourceIndex);
      return { x: columnCenterX + shift.x, y: startY + row.slot * rowGap + 8 + shift.y };
    });
    // سقف زوم برای هر سطر حساب می‌شود؛ تنگ‌ترین سطر تعیین‌کننده است
    /** دوربینِ کارت‌به‌کارت (۲٫۰٫۶۳): `null` یعنی کاربر خاموشش کرده */
    const bulletTour = sceneCardTour(scene.cardTour, this.motion.rhythm);
    /** خاموش = ردیف‌ها بی‌حرکت: نه دوربین، نه کشوی خروج (۲٫۰٫۶۴) */
    const cardsStill = bulletTour === null;
    const requestedZoom = bulletTour?.zoom ?? 1;
    const fitZoom = Math.max(
      1,
      bulletAnchors.length
        ? Math.min(...bulletAnchors.map((anchor) => this.fitCameraZoom(Infinity, colBox, anchor.x, anchor.y)))
        : Infinity,
      // اگر فهرست خالی بود، همین زوم درخواستی بماند
    );
    /**
     * سقف نهایی ۱٫۰۶: فهرست تقریباً تمام عرض صحنه را می‌گیرد و حتی با زومِ
     * «جا شده» هم چسبیدن به لبه‌ها، متن را بریده نشان می‌داد. یک تکان آرام
     * کافی است؛ حرکت اصلی صحنه از ورود سطرها و بلور فوکس می‌آید.
     */
    const bulletsZoom = Math.max(1, Math.min(requestedZoom, fitZoom, 1.06));
    const bulletsCamera = cardTourCamera(
      bulletAnchors,
      local - ((Math.max(0, Math.min(4, scene.itemStart ?? 0.45)) + this.choreoItems(scene)) + 0.45),
      Math.max(
        0.6,
        scene.duration - ((Math.max(0, Math.min(4, scene.itemStart ?? 0.45)) + this.choreoItems(scene)) + 0.45) - bulletsExitWindow,
      ),
      bulletTour ? { ...bulletTour, zoom: bulletsZoom } : null,
    );
    if (bulletsCamera && bulletsCamera.scale > 1.0005) {
      /**
       * زوم حول خودِ همان سطر (۱٫۹۷٫۱): قبلاً سطر فعال به وسط صحنه منتقل
       * می‌شد و سطرهای بالایی روی تیتر می‌افتادند — روی موبایل تصویر خراب
       * دیده می‌شد. حالا سطر فعال سر جایش می‌ماند و فقط کمی بزرگ می‌شود.
       */
      ctx.translate(bulletsCamera.x, bulletsCamera.y);
      ctx.scale(bulletsCamera.scale, bulletsCamera.scale);
      ctx.translate(-bulletsCamera.x, -bulletsCamera.y);
      this.contentMap = {
        scale: bulletsCamera.scale,
        px: bulletsCamera.x,
        py: bulletsCamera.y,
        ox: bulletsCamera.x,
        oy: bulletsCamera.y,
      };
    }
    // ناحیه‌ی فوکس («محو = بلور») روی موردی که نوبتش است
    if (cardsStill || !bulletAnchors.length) this.focusSpot = null;
    else this.focusOnCards(
      bulletsCamera,
      bulletAnchors,
      0.44,
      Math.max(0.06, (rowGap * 0.6) / STAGE_H),
      local,
      (Math.max(0, Math.min(4, scene.itemStart ?? 0.45)) + this.choreoItems(scene)),
      Math.max(0.05, Math.min(2, scene.itemStagger ?? 0.32)),
      bulletRows.map((row) => sceneItemStart(scene, row.sourceIndex)),
    );
    const bulletsExitStart = Math.max(1, scene.duration - bulletsExitWindow);
    // زمان‌بندی موردها قابل تنظیم است: تأخیر شروع و فاصله‌ی بین‌شان
    const itemStart = Math.max(0, Math.min(4, scene.itemStart ?? 0.45)) + this.choreoItems(scene);
    const stagger = Math.max(0.05, Math.min(2, scene.itemStagger ?? 0.32));
    const phrase = this.highlightPhrase(scene).trim();
    const highlightColor = scene.highlightColor?.trim() || accent;
    const marker = markerColorOf(normalizeMarker(scene.marker), accent);
    const speechSpan =
      this.speechSeconds > 0
        ? Math.max(1, this.speechSeconds / Math.max(1, scene.bullets.length))
        : 1.2;
    bulletRows.forEach((row, rowIndex) => {
      const bullet = row.text;
      const index = row.sourceIndex;
      const from = row.enterStart !== undefined
        ? Math.min(sceneItemStart(scene, index), row.enterStart)
        : sceneItemStart(scene, index);
      const appear = this.ease((local - from) / 0.5);
      if ((appear <= 0.001 && row.action !== 'enter') || row.amount <= 0.001) return;
      const typeIn = scene.textEffect === 'typewriter' ? clamp((local - from) / 0.7) : 1;
      const shown =
        typeIn < 1 ? bullet.slice(0, Math.max(1, Math.round(bullet.length * typeIn))) : bullet;
      const emphasized = Boolean(phrase) && bullet.includes(phrase);
      // خروج با ease: هر ردیف کمی دیرتر از قبلی جمع می‌شود و از چپ می‌رود
      const exit = !cardsStill && this.motion.drawer > 0.01
        ? this.ease(
            clamp((local - (bulletsExitStart + index * 0.05)) / 0.85),
          ) * this.motion.drawer
        : 0;
      const y = startY + row.slot * rowGap;
      /** بزرگیِ همین ردیف (۲٫۱٫۳): از دستگیره‌های کادرِ انتخاب روی بوم */
      const rowScale = row.current ? sceneItemScale(scene, index) : 1;
      const rowRotation = row.current ? itemRotationOf(scene, index) : 0;
      // پایانِ مدتِ نمایش (۲٫۰٫۴۷): بعد از این ثانیه‌ها نرم محو می‌شود
      const durationFade = row.current ? this.itemDurationFade(scene, index, from, local) : 1;
      if (durationFade <= 0.001) return;
      /**
       * افکتِ کاتالوگِ همین سطر (۲٫۰٫۵۳). بی‌افکت ⇒ همان «برخاستنِ ۲۶ پیکسلی»
       * قبلی؛ با افکت ⇒ جای آن را افکتِ انتخابی می‌گیرد.
       */
      const fxRaw = row.current
        ? this.itemFxAt(scene, index, appear, durationFade, local)
        : { ...NEUTRAL_FX, active: false, hasEnter: false, hasExit: false };
      const fx = cardsStill ? { ...fxRaw, scale: 1, squash: 1 } : fxRaw;
      const collectionScale = 0.96 + row.amount * 0.04;
      const collectionSlide = row.action === 'enter' ? (1 - row.amount) * 18 : 0;
      const collectionX = row.action === 'exit'
        ? -(1 - row.amount) * 52
        : row.action === 'enter'
          ? (1 - row.amount) * 28
          : 0;
      const slide = (fx.hasEnter ? 0 : (1 - appear) * 26) + collectionSlide;
      const exitX = -exit * (STAGE_W * 0.55) + collectionX;
      const exitAlpha = 1 - exit;
      // جای دستی همین سطر روی صحنه (۱٫۹۹٫۲)
      const off = row.current ? layerOffset(scene, index) : { x: 0, y: 0 };
      // هاور روی یک مورد: نوار پشت سطر روشن می‌شود و شماره پررنگ
      ctx.save();
      ctx.globalAlpha *= exitAlpha * (fx.hasExit ? 1 : durationFade) * fx.alpha * row.amount;
      /* بلورِ پشتهٔ افکت (۲٫۸٫۰) — با save/restore خودِ آیتم برمی‌گردد */
      if (fx.blur > 0.05) ctx.filter = `blur(${fx.blur.toFixed(2)}px)`;
      // Match `markScaledHit` below: scale about this row's own centre,
      // before the manual offset translation.  Scaling about the stage centre
      // made the visible row and its selection box drift apart.
      if (rowScale !== 1) this.scaleAbout(150 + (STAGE_W - 320) / 2, y + 20 - slide, rowScale);
      if (fx.scale !== 1 || fx.squash !== 1 || collectionScale !== 1) {
        // مرکزِ همان کادرِ سطر، تا «ترکیدن/چرخش» از مرکز خودش باز شود
        this.scaleAboutXY(
          138 + (STAGE_W - 292) / 2,
          y + 20 - slide,
          fx.scale * fx.squash * collectionScale,
          fx.scale * collectionScale,
        );
      }
      this.rotateAbout(150 + (STAGE_W - 320) / 2, y + 20 - slide, rowRotation);
      ctx.translate(fx.dx + exitX + off.x, fx.dy + off.y);
      const hovered = row.current && this.hovering(150, y - 22 - slide, STAGE_W - 320, 84);
      if (row.current) {
        this.markScaledHit(
          `item-${index}`,
          150 + off.x,
          y - 22 - slide + off.y,
          STAGE_W - 320,
          84,
          rowScale,
          rowRotation,
        );
      }
      if (hovered) {
        rr(ctx, 138, y - 22 - slide, STAGE_W - 292, 84, 20);
        ctx.fillStyle = hexToRgba(accent, 0.09);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(STAGE_W - 124, y - 8 - slide, 4, 66);
      }

      /* نوارِ هایلایتِ همین ردیف (۲٫۹٫۰) — پشتِ متن، پیش از شماره و متن */
      if (fx.band) {
        this.drawFxBand(fx.band, { x: 168, y: y - 18 - slide, w: STAGE_W - 340, h: 72 }, accent);
      }
      drawPill(
        ctx,
        STAGE_W - 118 - 56,
        y - 4 - slide,
        56,
        56,
        hovered ? accent : hexToRgba(accent, 0.14),
        hovered ? accent : hexToRgba(accent, 0.3),
        16,
      );
      drawText(ctx, toFa(rowIndex + 1), STAGE_W - 118 - 28, y + 24 - slide, {
        size: 22,
        weight: 700,
        color: hovered ? '#04121a' : accent,
        align: 'center',
      });
      /* استایلِ مستقلِ متنِ همین ردیف (۲٫۱۴٫۰) */
      const rowTextStyle = row.current ? partStyleOf(scene.partStyle, itemTitleKey(index)) : {};
      const rowTextSize = Math.round(28 * (rowTextStyle.scale ?? 1));
      const rowTextWeight = rowTextStyle.weight ?? (emphasized ? 700 : 500);
      const rowTextColor = rowTextStyle.color || (emphasized ? accent : pal.ink);
      /* نوارِ هایلایتِ «متنِ همین ردیف» (۲٫۱۱٫۰) — هم‌قد و هم‌عرضِ خودِ متن */
      const rowTitleBand = row.current ? this.fxPose(scene, itemTitleKey(index), local).band : null;
      if (rowTitleBand) {
        this.drawParagraphBand(
          rowTitleBand,
          {
            value: shown,
            x: STAGE_W - 198,
            y: y + 4 - slide,
            size: rowTextSize,
            weight: rowTextWeight,
            maxWidth: 940,
            lineHeight: 42,
            maxLines: 2,
          },
          accent,
        );
      }
      // هایلایت واژه‌به‌واژه، حتی اگر مورد به دو خط بشکند
      if (phrase && locatePhrase(shown, phrase)) {
        const richLines = layoutRichText(ctx, shown, phrase, 940, 28, 500);
        const markerDelay = marker ? markerOrderDelay(marker.order) : 0;
        drawRichParagraph(ctx, richLines, STAGE_W - 198, y + 4 - slide, {
          size: rowTextSize,
          weight: rowTextWeight,
          color: rowTextColor,
          accent: highlightColor,
          lineHeight: 42,
          sweep: this.highlightSweep(clamp((local - from - 0.2) / speechSpan)),
          marker,
          markerReveal: this.highlightSweep(
            clamp((local - from - 0.2 - markerDelay) / Math.max(0.45, speechSpan * 0.8)),
          ),
          maxLines: 2,
        });
      } else {
        drawParagraph(ctx, shown, STAGE_W - 198, y + 4 - slide, 940, {
          size: rowTextSize,
          weight: rowTextWeight,
          color: rowTextColor,
          lineHeight: 42,
          maxLines: 2,
        });
      }
      ctx.beginPath();
      ctx.moveTo(STAGE_W - 140, y + 58 - slide);
      ctx.lineTo(STAGE_W - 130, y + 58 - slide);
      ctx.strokeStyle = hexToRgba(pal.ink, 0.14);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  /** آیکون‌های خطی سبک برای کارت‌های گزارش (با آلفا و مقیاس متحرک) */
  private drawGlyph(
    name: GlyphName | undefined,
    cx: number,
    cy: number,
    size: number,
    color: string,
    progress = 1,
  ): void {
    if (!name) return;
    const ctx = this.ctx;
    const scale = (size / 24) * (0.7 + 0.3 * this.ease(clamp(progress)));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= clamp(progress);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const circle = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
    };

    switch (name) {
      case 'truck': {
        ctx.beginPath();
        rr(ctx, -10, -4, 13, 10, 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(3, -4);
        ctx.lineTo(7, -4);
        ctx.lineTo(10, 0);
        ctx.lineTo(10, 6);
        ctx.lineTo(3, 6);
        ctx.stroke();
        circle(-6, 7.5, 2.1);
        ctx.fill();
        circle(7, 7.5, 2.1);
        ctx.fill();
        break;
      }
      case 'box': {
        ctx.beginPath();
        rr(ctx, -8.5, -8, 17, 16, 2.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8.5, -2.5);
        ctx.lineTo(8.5, -2.5);
        ctx.moveTo(-2.5, -8);
        ctx.lineTo(-2.5, 8);
        ctx.stroke();
        break;
      }
      case 'clock': {
        circle(0, 0, 8.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -4.6);
        ctx.lineTo(0, 0.6);
        ctx.lineTo(4, 2.4);
        ctx.stroke();
        break;
      }
      case 'pin': {
        circle(0, -3.4, 5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-3.4, 0.4);
        ctx.lineTo(0, 8.4);
        ctx.lineTo(3.4, 0.4);
        ctx.stroke();
        circle(0, -3.4, 1.6);
        ctx.fill();
        break;
      }
      case 'chart': {
        ctx.beginPath();
        rr(ctx, -8.5, 1, 4, 7, 1.4);
        rr(ctx, -2, -3, 4, 11, 1.4);
        rr(ctx, 4.5, -8, 4, 16, 1.4);
        ctx.fill();
        break;
      }
      case 'check': {
        circle(0, 0, 8.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-4.4, 0.2);
        ctx.lineTo(-1.2, 3.6);
        ctx.lineTo(4.8, -3.6);
        ctx.stroke();
        break;
      }
      case 'star': {
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const radius = i % 2 === 0 ? 8.6 : 3.7;
          const angle = -Math.PI / 2 + (i * Math.PI) / 5;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'globe': {
        circle(0, 0, 8.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.6, 8.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8.4, 0);
        ctx.lineTo(8.4, 0);
        ctx.stroke();
        break;
      }
      case 'bolt': {
        ctx.beginPath();
        ctx.moveTo(2.6, -9);
        ctx.lineTo(-6, 1.2);
        ctx.lineTo(-0.4, 1.2);
        ctx.lineTo(-2.6, 9);
        ctx.lineTo(6, -1.4);
        ctx.lineTo(0.4, -1.4);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'users': {
        circle(-3.4, -4.2, 3.2);
        ctx.stroke();
        circle(4.2, -4.6, 2.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-9, 7.4);
        ctx.quadraticCurveTo(-8, 0.4, -3.4, 0.4);
        ctx.quadraticCurveTo(1.2, 0.4, 2, 7.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(3, 1.2);
        ctx.quadraticCurveTo(8.6, 1.6, 8.6, 7.4);
        ctx.stroke();
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }

  /**
   * ناحیه‌ی فوکس کارت‌های آماری/فهرست برای «محو = بلور» (۱٫۹۴٫۰).
   *
   * وقتی دوربین کارت را زوم کرده، همان مرکز کادر است؛ وگرنه کارتی که آخرین
   * بار جا افتاده هدف می‌شود تا فوکس با ریتم صحنه هم‌گام باشد.
   */
  private focusOnCards(
    camera: { x: number; y: number; scale: number; index?: number } | null,
    anchors: Array<{ x: number; y: number }>,
    /** ناحیه‌ی فوکس در واحد استیج: rx نسبت به عرض و ry نسبت به ارتفاع */
    rx: number,
    ry: number,
    local: number,
    start: number,
    stagger: number,
    /** زمان دستی آیتم‌ها از تایم‌لاین لایه‌ها (۱٫۹۹٫۰)؛ خالی = همان فرمول قبلی */
    starts?: number[],
  ): void {
    if (!anchors.length) {
      this.focusSpot = null;
      return;
    }
    const byTime = starts?.length
      ? Math.max(
          0,
          starts.reduce((last, entry, index) => (local >= entry ? index : last), 0),
        )
      : Math.max(
          0,
          Math.min(anchors.length - 1, Math.floor((local - start) / Math.max(0.05, stagger))),
        );
    const index = Math.max(0, Math.min(anchors.length - 1, camera?.index ?? byTime));
    const anchor = anchors[index];
    const scale = camera && camera.scale > 1.0005 ? camera.scale : 1;
    // اگر دوربین زوم کرده، همان تبدیلی که روی محتوا اعمال شد روی ناحیه هم
    // اعمال می‌شود تا فوکس دقیقاً روی همان کارت بنشیند
    const cx = scale > 1 ? STAGE_W / 2 + scale * (anchor.x - (camera as { x: number }).x) : anchor.x;
    const cy = scale > 1 ? STAGE_H / 2 + scale * (anchor.y - (camera as { y: number }).y) : anchor.y;
    this.focusSpot = {
      x: cx / STAGE_W,
      y: cy / STAGE_H,
      rx: Math.min(0.75, rx * scale),
      ry: Math.min(0.75, ry * scale),
    };
  }


  /** تأخیر نوبت «کارت‌ها و موردها» از ترتیب اجرا (۱٫۹۷٫۰) */
  private choreoItems(scene: Scene): number {
    return choreoDelay(scene.choreo, 'items');
  }

  /** تأخیر نوبت «المان‌های رویدادی» از ترتیب اجرا */
  private choreoOverlays(scene: Scene): number {
    return choreoDelay(scene.choreo, 'overlays');
  }

  /** تأخیر نوبت «تصویر و رسانه» از ترتیب اجرا */
  private choreoMedia(scene: Scene): number {
    return choreoDelay(scene.choreo, 'media');
  }

  /**
   * المان‌های رویدادی (۱٫۹۵٫۰): کالاوت، حلقه‌های درصد، حباب گفتگو، تایمر و
   * ردیف آدمک. بعد از فوکس رسم می‌شوند تا همیشه تیز بمانند — پس‌زمینه می‌تواند
   * بلور شود و المان روی آن خوانا بماند.
   */
  /**
   * برشِ زمانیِ «پنجرهٔ نقشه» (۲٫۰٫۴۹).
   *
   * خروجی `null` یعنی الان بیرونِ پنجره‌ایم و هیچ‌چیز از نقشه نباید کشیده شود.
   * داخلِ پنجره، همان صحنه با مدتِ پنجره به رسم داده می‌شود تا دوربین/مسیر
   * دقیقاً در همین بازه تمام شوند؛ `alpha` هم محوِ نرمِ ابتدا/انتهای پنجره است.
   */
  private mapWindowSlice<T extends Scene>(
    scene: T,
    spanDuration: number,
    local: number,
  ): { scene: T; local: number; alpha: number } | null {
    const win = sceneWindow(scene, spanDuration);
    const inside = local - win.start;
    if (inside < -0.001 || inside > win.duration + 0.001) return null;
    const fadeIn = clamp(inside / 0.35);
    const fadeOut = clamp((win.duration - inside) / 0.35);
    const alpha = Math.min(1, Math.max(0, Math.min(fadeIn, fadeOut)));
    if (alpha <= 0.001) return null;
    const whole = win.start <= 0.01 && win.duration >= spanDuration - 0.02;
    return {
      scene: whole ? scene : ({ ...scene, duration: win.duration } as T),
      local: Math.max(0, Math.min(win.duration, inside)),
      alpha,
    };
  }

  private drawOverlays(
    scene: Scene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const list = scene.overlays ?? [];
    if (!list.length) return;
    const ctx = this.ctx;
    const sceneDuration = Math.max(0.3, Number(scene.duration) || 0.3);
    ctx.save();
    ctx.globalAlpha *= alpha;
    list.forEach((item, index) => {
      /*
       * زمان‌بندیِ هر المان مستقل است (۲٫۰٫۴۹): `start`/`duration` روی خودِ
       * المان ذخیره می‌شوند و از همین توابع می‌آیند — همان چیزی که نوارِ زمان
       * نشان می‌دهد، پس عددِ نوار و پخش هیچ‌وقت دو تا نمی‌شود.
       */
      const start = overlayStart(scene, index);
      const visible = overlayVisibleSeconds(scene, index, start, sceneDuration);
      const t = clamp((local - start) / OVERLAY_ENTER_SECONDS);
      if (t <= 0.001) return;
      const remaining = start + visible - local;
      if (remaining <= 0) return;
      /**
       * خروج (۲٫۰٫۵۲): در انتهای پنجرهٔ نمایش — همان جایی که لبهٔ پایانِ ردیف روی
       * نوارِ زمان است — انیمیشنِ خروج اجرا می‌شود، پس کشیدنِ لبه زمانش را
       * جابه‌جا می‌کند.
       */
      const exit = clamp(1 - remaining / OVERLAY_EXIT_SECONDS);
      const opacity = clamp(item.opacity ?? 1, 0, 1);
      /**
       * پشتهٔ افکت روی المان‌های رویدادی (۲٫۹٫۰): هر المان کلیدِ خودش را دارد
       * (`overlay:<id>`)، پس کال‌اوت و حلقه و چت هم مثلِ کارت‌ها هر تعداد افکت
       * و هر ترتیبی می‌گیرند.
       */
      const stack = this.fxPose(scene, `overlay:${item.id}`, local - start, visible);
      this.drawOverlayItem(item, this.ease(t), pal, accent, {
        alpha: opacity,
        exit,
        age: Math.max(0, local - start),
        fx: stack,
        hitId: `overlay-${item.id}`,
      });
    });
    ctx.restore();
  }

  /**
   * bounds محلیِ المان رویدادی؛ همین هندسه برای hit testing و کادر انتخاب
   * استفاده می‌شود تا کلیک روی خودِ المان، متنِ زیرش را انتخاب نکند.
   */
  private overlayLocalBounds(item: OverlayItem): { x: number; y: number; w: number; h: number } {
    const ctx = this.ctx;
    switch (item.kind) {
      case 'callout': {
        const boxW = 262;
        const padX = 15;
        const padY = 12;
        const bodyLines = item.body
          ? wrapText(ctx, item.body, boxW - padX * 2, 12.5, 500).slice(0, 3)
          : [];
        const titleSize = 16.5;
        const boxH =
          padY * 2 +
          titleSize +
          8 +
          (item.value ? 22 : 0) +
          (bodyLines.length ? bodyLines.length * 18 + 6 : 0);
        const gap = 58;
        const side = item.side ?? 'end';
        let bx = 0;
        let by = 0;
        if (side === 'end') {
          bx = gap;
          by = -boxH / 2;
        } else if (side === 'start') {
          bx = -gap - boxW;
          by = -boxH / 2;
        } else if (side === 'top') {
          bx = -boxW / 2;
          by = -gap - boxH;
        } else {
          bx = -boxW / 2;
          by = gap;
        }
        // خط راهنما و نقطهٔ لنگر هم بخشی از همین المان هستند.
        const left = Math.min(-14, bx);
        const right = Math.max(14, bx + boxW);
        const top = Math.min(-14, by);
        const bottom = Math.max(14, by + boxH);
        return { x: left, y: top, w: right - left, h: bottom - top };
      }
      case 'chart': {
        const rowCount = item.rows?.length ? Math.min(5, item.rows.length) : 3;
        const boxW = 300;
        const boxH = 46 + rowCount * 34 + 14;
        return { x: -boxW / 2, y: -boxH / 2, w: boxW, h: boxH };
      }
      case 'rings': {
        const rowCount = item.rows?.length || 3;
        const totalW = rowCount * 250 + (rowCount - 1) * 26;
        return { x: -totalW / 2, y: -110, w: totalW, h: 300 };
      }
      case 'chat': {
        const rows = item.rows?.length
          ? item.rows
          : [
              { label: 'این شنبه وقت داری؟', value: '۰۹:۳۹', side: 'them' as const },
              { label: 'آره، برنامه‌ای ندارم. چه خبر؟', value: '۰۹:۴۱', side: 'me' as const },
            ];
        let cursorY = 0;
        rows.forEach((row) => {
          const lines = wrapText(ctx, row.label, 380 - 28, 14.5, 500).slice(0, 3);
          cursorY += 16 + lines.length * 20 + 26;
        });
        return { x: -230, y: -20, w: 480, h: Math.max(80, cursorY + 20) };
      }
      case 'timer': {
        const rowCount = item.rows?.length || 2;
        const totalW = rowCount * 300 + (rowCount - 1) * 34;
        return { x: -totalW / 2, y: -115, w: totalW, h: 240 };
      }
      case 'people':
      default: {
        const rowCount = item.rows?.length || 2;
        const totalW = 82 * 10;
        return { x: -totalW / 2, y: -145, w: totalW, h: rowCount * 150 + 140 };
      }
    }
  }

  /** همان تبدیلِ canvas را روی چهار گوشهٔ bounds اعمال می‌کند. */
  private markOverlayHit(
    id: string,
    box: { x: number; y: number; w: number; h: number },
    tx: number,
    ty: number,
    sx: number,
    sy: number,
    rotation: number,
  ): void {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const points = [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x + box.w, box.y + box.h],
      [box.x, box.y + box.h],
    ].map(([x, y]) => {
      const px = x * sx;
      const py = y * sy;
      return { x: tx + px * cos - py * sin, y: ty + px * sin + py * cos };
    });
    const left = Math.min(...points.map((point) => point.x));
    const right = Math.max(...points.map((point) => point.x));
    const top = Math.min(...points.map((point) => point.y));
    const bottom = Math.max(...points.map((point) => point.y));
    this.markHit(id, left, top, right - left, bottom - top);
  }

  private drawOverlayItem(
    item: OverlayItem,
    t: number,
    pal: Palette,
    accent: string,
    options: { alpha?: number; age?: number; exit?: number; fx?: FxPose; hitId?: string } = {},
  ): void {
    const ctx = this.ctx;
    const cx = clamp(item.x ?? 0.5, 0, 1) * STAGE_W;
    const cy = clamp(item.y ?? 0.46, 0, 1) * STAGE_H;
    const scale = clamp(item.scale ?? 1, 0.4, 2.4);
    const alpha = clamp(options.alpha ?? 1, 0, 1);
    /**
     * کاتالوگِ ورود/خروج (۲٫۰٫۵۲): محاسبهٔ حرکت در `lib/overlays` است تا هم
     * این‌جا نازک بماند و هم بدونِ بومِ واقعی تست شود. افکتِ پیش‌فرض «محو» است،
     * پس پروژه‌های قبلی همان حسِ همیشگی را می‌دهند.
     */
    const fromRight = (item.x ?? 0.5) >= 0.5;
    const enter = overlayEnterPose(item.anim, t, fromRight);
    const exit = overlayExitPose(item.animOut, options.exit ?? 0, fromRight);
    const rotate = clamp(item.rotate ?? 0, -45, 45) * (Math.PI / 180);
    const stack = options.fx ?? NEUTRAL_FX;
    const uniform = scale * enter.scale * exit.scale * stack.scale;
    const scaleX = uniform * enter.squash * exit.squash * stack.squash;
    const tx = cx + enter.dx + exit.dx + stack.dx;
    const ty = cy + enter.dy + exit.dy + stack.dy;
    if (options.hitId && t > 0.2 && alpha > 0.01) {
      this.markOverlayHit(
        options.hitId,
        this.overlayLocalBounds(item),
        tx,
        ty,
        scaleX,
        uniform,
        rotate + stack.rotate,
      );
    }
    ctx.save();
    ctx.globalAlpha *= clamp(alpha * enter.alpha * exit.alpha * stack.alpha, 0, 1);
    if (stack.blur > 0.05) ctx.filter = `blur(${stack.blur.toFixed(2)}px)`;
    ctx.translate(tx, ty);
    if (rotate || stack.rotate) ctx.rotate(rotate + stack.rotate);
    ctx.scale(scaleX, uniform);
    if (stack.band) {
      this.drawFxBand(stack.band, { x: -150, y: -40, w: 300, h: 80 }, accent);
    }
    switch (item.kind) {
      case 'callout':
        this.drawCalloutOverlay(item, t, pal, accent);
        break;
      case 'chart':
        this.drawChartOverlay(item, t, pal, accent);
        break;
      case 'rings':
        this.drawRingsOverlay(item, t, pal, accent);
        break;
      case 'chat':
        this.drawChatOverlay(item, t, pal, accent);
        break;
      case 'timer':
        this.drawTimerOverlay(item, t, pal, accent);
        break;
      case 'people':
      default:
        this.drawPeopleOverlay(item, t, pal, accent);
        break;
    }
    ctx.restore();
  }

  /** کالاوت: نقطه‌ی لنگر، خط راهنما و جعبه‌ی برچسب (مثل موشن‌گرافیک‌ها) */
  private drawCalloutOverlay(item: OverlayItem, t: number, pal: Palette, accent: string): void {
    const ctx = this.ctx;
    const boxW = 262;
    const padX = 15;
    const padY = 12;
    const bodyLines = item.body
      ? wrapText(ctx, item.body, boxW - padX * 2, 12.5, 500).slice(0, 3)
      : [];
    const titleSize = 16.5;
    const boxH =
      padY * 2 +
      titleSize +
      8 +
      (item.value ? 22 : 0) +
      (bodyLines.length ? bodyLines.length * 18 + 6 : 0);
    const gap = 58;
    const side = item.side ?? 'end';
    let bx = 0;
    let by = 0;
    if (side === 'end') {
      bx = gap;
      by = -boxH / 2;
    } else if (side === 'start') {
      bx = -gap - boxW;
      by = -boxH / 2;
    } else if (side === 'top') {
      bx = -boxW / 2;
      by = -gap - boxH;
    } else {
      bx = -boxW / 2;
      by = gap;
    }
    const nearX = bx + (side === 'start' ? boxW : 0);
    const nearY = by + (side === 'top' ? boxH : side === 'bottom' ? 0 : boxH / 2);
    const midX = side === 'end' || side === 'start' ? nearX * 0.45 : 0;
    const midY = side === 'end' || side === 'start' ? 0 : nearY * 0.45;

    /* خط راهنما با طول تدریجی */
    const segments: Array<[number, number, number, number]> = [
      [0, 0, midX, midY],
      [midX, midY, nearX, nearY],
    ];
    const total = segments.reduce(
      (sum, [x1, y1, x2, y2]) => sum + Math.hypot(x2 - x1, y2 - y1),
      0,
    );
    const grow = clamp((t - 0.05) / 0.5);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = pal.dark ? 'rgba(255,255,255,0.92)' : hexToRgba(pal.ink, 0.78);
    ctx.beginPath();
    let remaining = total * grow;
    for (const [x1, y1, x2, y2] of segments) {
      const length = Math.hypot(x2 - x1, y2 - y1);
      const ratio = length > 0 ? Math.min(1, remaining / length) : 0;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * ratio, y1 + (y2 - y1) * ratio);
      remaining -= length;
      if (remaining <= 0) break;
    }
    ctx.stroke();
    // نقطه‌ی لنگر
    const dot = this.ease(clamp(t / 0.35));
    ctx.beginPath();
    ctx.arc(0, 0, 9.5 * dot, 0, Math.PI * 2);
    ctx.fillStyle = pal.dark ? 'rgba(255,255,255,0.9)' : hexToRgba(pal.ink, 0.9);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 4.4 * dot, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    if (dot > 0.9) {
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba('#ffffff', 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    /* جعبه */
    const appear = this.ease(clamp((t - 0.3) / 0.55));
    if (appear <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= appear;
    const slide = (1 - appear) * 10;
    const ox = side === 'start' ? slide : side === 'end' ? -slide : 0;
    const oy = side === 'top' ? slide : side === 'bottom' ? -slide : 0;
    ctx.translate(ox, oy);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    // جعبه‌ی کالاوت از پوسته پیروی می‌کند (۱٫۹۷٫۰): در پوسته‌ی تیره شیشه‌ی
    // تیره و در پوسته‌ی روشن کارت با ته‌رنگ همان پوسته، نه سفید خالص.
    rr(ctx, bx, by, boxW, boxH, 9);
    ctx.fillStyle = pal.dark ? hexToRgba(mixHex(pal.bgFrom, accent, 0.14), 0.94) : pal.panelStrong;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    // خط لهجه‌ی بالای جعبه
    rr(ctx, bx + 12, by + 1.5, boxW * 0.34, 2.5, 1.2);
    ctx.fillStyle = accent;
    ctx.fill();

    let cursorY = by + padY + 4;
    drawText(ctx, item.title, bx + boxW - padX, cursorY + titleSize * 0.78, {
      size: titleSize,
      weight: 800,
      color: pal.dark ? pal.ink : readableOn('#ffffff', '#0d1622', 4),
      align: 'right',
      maxWidth: boxW - padX * 2,
      rtl: true,
    });
    cursorY += titleSize + 10;
    if (item.value) {
      ctx.save();
      ctx.font = font(11.5, 800);
      const chipW = Math.max(46, ctx.measureText(item.value).width + 18);
      ctx.restore();
      rr(ctx, bx + boxW - padX - chipW, cursorY - 2, chipW, 19, 5);
      ctx.fillStyle = accent;
      ctx.fill();
      drawText(ctx, item.value, bx + boxW - padX - chipW / 2, cursorY + 11, {
        size: 11.5,
        weight: 800,
        color: readableOn(accent, '#062018', 3),
        align: 'center',
        rtl: false,
      });
      cursorY += 22;
    }
    bodyLines.forEach((line, index) => {
      drawText(ctx, line, bx + boxW - padX, cursorY + 10 + index * 18, {
        size: 12.5,
        weight: 500,
        color: pal.dark ? pal.inkDim : '#425164',
        align: 'right',
        maxWidth: boxW - padX * 2,
      });
    });
    ctx.restore();
  }

  /** حلقه‌های درصد با عنوان و برچسب (نمونه‌ی «عوامل عملکرد») */
  /**
   * نمودار ستونی (۲٫۰٫۴۹): کاربر گفت «نمودار یا هر چیز دیگر هم باید بتواند
   * المان باشد و در ردیفِ دومِ نوارِ زمان زمان‌بندی شود». ستون‌های افقی از
   * `rows` (برچسب + درصد) کشیده می‌شوند و با `t` رشد می‌کنند.
   */
  private drawChartOverlay(item: OverlayItem, t: number, pal: Palette, accent: string): void {
    const ctx = this.ctx;
    const rows = item.rows?.length
      ? item.rows.slice(0, 5)
      : [
          { label: 'مورد اول', percent: 78 },
          { label: 'مورد دوم', percent: 54 },
          { label: 'مورد سوم', percent: 32 },
        ];
    const palette = accentHarmony(accent, Math.max(2, rows.length));
    const boxW = 300;
    const rowH = 34;
    const boxH = 46 + rows.length * rowH + 14;
    const head = this.ease(clamp(t / 0.4));
    ctx.save();
    ctx.globalAlpha *= clamp(head, 0, 1);
    ctx.fillStyle = 'rgba(8,14,22,0.62)';
    ctx.strokeStyle = hexToRgba(accent, 0.28);
    ctx.lineWidth = 1.4;
    rr(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 14);
    ctx.fill();
    ctx.stroke();
    drawText(ctx, item.title, boxW / 2 - 16, -boxH / 2 + 24, {
      size: 15,
      weight: 700,
      color: pal.ink,
      align: 'right',
      maxWidth: boxW - 32,
    });
    if (item.body) {
      drawText(ctx, item.body, boxW / 2 - 16, -boxH / 2 + 41, {
        size: 11,
        weight: 500,
        color: pal.inkDim,
        align: 'right',
        maxWidth: boxW - 32,
      });
    }
    const barW = boxW - 132;
    rows.forEach((row, index) => {
      const appear = this.ease(clamp((t - 0.1 - index * 0.09) / 0.45));
      if (appear <= 0.01) return;
      const percent = clamp(row.percent ?? 0, 0, 100) / 100;
      const y = -boxH / 2 + 58 + index * rowH;
      const color = palette[index % palette.length];
      ctx.save();
      ctx.globalAlpha *= appear;
      drawText(ctx, row.label, boxW / 2 - 16, y + 4, {
        size: 12.5,
        weight: 600,
        color: pal.inkDim,
        align: 'right',
        maxWidth: 96,
      });
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      rr(ctx, boxW / 2 - 16 - 100 - barW, y - 5, barW, 11, 6);
      ctx.fill();
      const filled = Math.max(4, barW * percent * appear);
      ctx.fillStyle = color;
      rr(ctx, boxW / 2 - 16 - 100 - filled, y - 5, filled, 11, 6);
      ctx.fill();
      drawText(ctx, `${Math.round(percent * 100)}٪`, -boxW / 2 + 14, y + 4, {
        size: 12,
        weight: 700,
        color: pal.ink,
        align: 'left',
        maxWidth: 46,
      });
      ctx.restore();
    });
    ctx.restore();
  }

  private drawRingsOverlay(item: OverlayItem, t: number, pal: Palette, accent: string): void {
    const ctx = this.ctx;
    const rows = item.rows?.length
      ? item.rows
      : [
          { label: 'مهارت خلاقیت', percent: 85 },
          { label: 'تفکر انتقادی', percent: 74 },
          { label: 'مدیریت', percent: 57 },
        ];
    // حلقه‌ها هم با لهجه هم‌خانواده‌اند تا با پوسته جور باشند (۱٫۹۷٫۰)
    const palette = accentHarmony(accent, 3);
    const colW = 250;
    const gap = 26;
    const totalW = rows.length * colW + gap * (rows.length - 1);
    const startX = -totalW / 2;
    const ringY = 46;
    const radius = 66;
    const width = 18;

    const head = this.ease(clamp(t / 0.4));
    ctx.save();
    ctx.globalAlpha *= head;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    // این نوشته‌ها روی خود عکس می‌نشینند (نه در کارت)، پس همیشه روشن می‌مانند
    const inkStrong = '#ffffff';
    const inkSoft = 'rgba(255,255,255,0.72)';
    drawText(ctx, item.title, 0, -70, {
      size: 30,
      weight: 800,
      color: inkStrong,
      align: 'center',
      maxWidth: totalW,
    });
    if (item.body) {
      drawText(ctx, item.body, 0, -38, {
        size: 15,
        weight: 500,
        color: inkSoft,
        align: 'center',
      });
    }
    ctx.restore();

    rows.forEach((row, index) => {
      const appear = this.ease(clamp((t - 0.12 - index * 0.1) / 0.45));
      if (appear <= 0.01) return;
      const percent = clamp(row.percent ?? 0, 0, 100) / 100;
      const cx = startX + index * (colW + gap) + colW / 2;
      const color = palette[index % palette.length];
      ctx.save();
      ctx.globalAlpha *= appear;
      ctx.translate(cx, ringY);
      ctx.scale(0.92 + 0.08 * appear, 0.92 + 0.08 * appear);
      // مسیر زمینه
      ctx.beginPath();
      ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI * 1.5);
      ctx.lineWidth = width;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineCap = 'butt';
      ctx.stroke();
      // کمان درصد: از بالا ساعتگرد، با رشد تدریجی
      const sweep = Math.PI * 2 * percent * this.ease(clamp((t - 0.2 - index * 0.1) / 0.6));
      if (sweep > 0.002) {
        ctx.beginPath();
        ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + sweep);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 10;
      const counted = Math.round((row.percent ?? 0) * this.ease(clamp((t - 0.15) / 0.7)));
      drawText(ctx, `${toFa(counted)}٪`, 0, 9, {
        size: 30,
        weight: 800,
        color: inkStrong,
        align: 'center',
        rtl: false,
      });
      ctx.shadowBlur = 0;
      const lines = wrapText(ctx, row.label, colW - 16, 14, 600).slice(0, 2);
      lines.forEach((line, lineIndex) => {
        drawText(ctx, line, 0, radius + 30 + lineIndex * 17, {
          size: 14,
          weight: 600,
          color: 'rgba(255,255,255,0.82)',
          align: 'center',
        });
      });
      ctx.restore();
    });
  }

  /** حباب‌های گفتگو با آواتار و زمان (نمونه‌ی چت‌های روی ویدیو) */
  private drawChatOverlay(item: OverlayItem, t: number, pal: Palette, accent: string): void {
    const ctx = this.ctx;
    const rows = item.rows?.length
      ? item.rows
      : [
          { label: 'این شنبه وقت داری؟', value: '۰۹:۳۹', side: 'them' as const },
          { label: 'آره، برنامه‌ای ندارم. چه خبر؟', value: '۰۹:۴۱', side: 'me' as const },
        ];
    const bubbleMax = 380;
    const avatar = 16;
    let cursorY = 0;

    rows.forEach((row, index) => {
      const appear = this.ease(clamp((t - index * 0.16) / 0.45));
      if (appear <= 0.01) return;
      const mine = row.side === 'me';
      const textLines = wrapText(ctx, row.label, bubbleMax - 28, 14.5, 500).slice(0, 3);
      const lineH = 20;
      const bubbleH = 16 + textLines.length * lineH;
      // ستون گفتگو: همه‌ی حباب‌ها راست‌چین، پیام‌های من کمی تورفته به چپ
      const colRight = 210;
      const textW = Math.max(
        ...textLines.map((line) => {
          ctx.save();
          ctx.font = font(14.5, 500);
          const w = ctx.measureText(line).width;
          ctx.restore();
          return w;
        }),
        60,
      );
      const bubbleW = Math.min(bubbleMax, textW + 30);
      const x = mine ? colRight - 46 - bubbleW : colRight - bubbleW;
      const y = cursorY + (1 - appear) * 12;
      ctx.save();
      ctx.globalAlpha *= appear;
      // آواتار در سمت بیرونی حباب
      const ax = colRight + avatar + 6;
      const ay = y + 16;
      ctx.beginPath();
      ctx.arc(ax, ay, 12, 0, Math.PI * 2);
      ctx.fillStyle = mine ? hexToRgba(accent, 0.85) : hexToRgba(pal.ink, 0.9);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ax, ay - 3, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = mine ? 'rgba(3,26,22,0.75)' : hexToRgba(pal.dark ? '#0a1220' : '#ffffff', 0.75);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ax, ay + 7, 6, Math.PI, Math.PI * 2);
      ctx.fill();
      // زمان بالای حباب
      if (row.value) {
        drawText(ctx, row.value, x + bubbleW - 2, y - 4, {
          size: 9.5,
          weight: 500,
          color: 'rgba(255,255,255,0.6)',
          align: mine ? 'right' : 'left',
          rtl: false,
        });
      }
      // حباب
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      rr(ctx, x, y, bubbleW, bubbleH, 12);
      // حباب «طرف مقابل» از سطح همان پوسته می‌آید، نه سفید خالص (۱٫۹۷٫۰)
      ctx.fillStyle = mine ? hexToRgba(accent, 0.95) : pal.panelStrong;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      textLines.forEach((line, lineIndex) => {
        drawText(ctx, line, mine ? x + bubbleW - 14 : x + 14, y + 20 + lineIndex * lineH, {
          size: 14.5,
          weight: 500,
          color: mine ? readableOn(accent, '#04211c', 3) : pal.dark ? pal.ink : '#1a2634',
          align: mine ? 'right' : 'left',
        });
      });
      ctx.restore();
      cursorY += bubbleH + 26;
    });

    // جا‌به‌جایی عمودی: مجموعه حول مرکز آیتم
    void cursorY;
  }

  /** تایمر و کرنومتر با عددهای بزرگ (نمونه‌ی «شمارش زنده») */
  private drawTimerOverlay(item: OverlayItem, t: number, pal: Palette, accent: string): void {
    const ctx = this.ctx;
    const rows = item.rows?.length
      ? item.rows
      : [
          { label: 'تایمر', value: '۱۵:۰۹:۱۹' },
          { label: 'کرنومتر', value: '۰۰:۰۳' },
        ];
    const blockW = 300;
    const gap = 34;
    const totalW = rows.length * blockW + gap * (rows.length - 1);
    const startX = -totalW / 2;
    const head = this.ease(clamp(t / 0.35));
    ctx.save();
    ctx.globalAlpha *= head;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    drawText(ctx, item.title, 0, -96, {
      size: 26,
      weight: 800,
      color: pal.dark ? '#ffffff' : pal.ink,
      align: 'center',
    });
    ctx.restore();

    rows.forEach((row, index) => {
      const appear = this.ease(clamp((t - 0.1 - index * 0.12) / 0.45));
      if (appear <= 0.01) return;
      const x = startX + index * (blockW + gap);
      const y = -46;
      ctx.save();
      ctx.globalAlpha *= appear;
      ctx.translate(0, (1 - appear) * 14);
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      rr(ctx, x, y, blockW, 150, 16);
      ctx.fillStyle = pal.dark ? 'rgba(255,255,255,0.1)' : pal.panel;
      ctx.fill();
      rr(ctx, x, y, blockW, 150, 16);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      drawText(ctx, row.label, x + blockW / 2, y + 32, {
        size: 16,
        weight: 700,
        color: pal.dark ? 'rgba(255,255,255,0.66)' : pal.inkDim,
        align: 'center',
      });
      // رقم‌ها با فاصله‌ی حروف باز
      drawText(ctx, row.value ?? '۰۰:۰۰', x + blockW / 2, y + 92, {
        size: row.value && row.value.length > 6 ? 42 : 44,
        weight: 400,
        color: pal.dark ? '#ffffff' : pal.ink,
        align: 'center',
        rtl: false,
      });
      // نشان پایین بلوک
      const badge = index === 0 ? 'زنده' : 'بهترین';
      const badgeW = badge === 'زنده' ? 52 : 58;
      const bx = x + blockW / 2 - badgeW / 2;
      rr(ctx, bx, y + 112, badgeW, 20, 10);
      ctx.fillStyle = index === 0 ? hexToRgba(accent, 0.9) : hexToRgba(pal.ink, 0.16);
      ctx.fill();
      if (index === 0) {
        // نقطه‌ی پخش زنده با تپش ملایم
        ctx.beginPath();
        ctx.arc(bx + 11, y + 122, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = readableOn(accent, '#ffffff', 3);
        ctx.fill();
      }
      drawText(ctx, badge, bx + badgeW / 2 + (index === 0 ? 4 : 0), y + 126, {
        size: 10.5,
        weight: 700,
        color: index === 0 ? readableOn(accent, '#052018', 3) : pal.inkDim,
        align: 'center',
      });
      ctx.restore();
    });
  }

  /** ردیف آدمک‌های آماری تا درصد مشخص (نمونه‌ی «آمار اشتغال») */
  private drawPeopleOverlay(item: OverlayItem, t: number, pal: Palette, accent: string): void {
    const ctx = this.ctx;
    const rows = item.rows?.length
      ? item.rows
      : [
          { label: 'مردان', percent: 74 },
          { label: 'زنان', percent: 54 },
        ];
    const count = 10;
    const step = 82;
    const totalW = step * count;
    const startX = -totalW / 2 + step / 2;
    const head = this.ease(clamp(t / 0.35));
    ctx.save();
    ctx.globalAlpha *= head;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 14;
    drawText(ctx, item.title, 0, -118, {
      size: 28,
      weight: 800,
      color: '#ffffff',
      align: 'center',
      maxWidth: totalW,
    });
    ctx.restore();

    const palette = accentHarmony(accent, 2).reverse();
    rows.forEach((row, rowIndex) => {
      const appear = this.ease(clamp((t - 0.1 - rowIndex * 0.14) / 0.45));
      if (appear <= 0.01) return;
      const percent = clamp(row.percent ?? 0, 0, 100);
      const filled = (percent / 100) * count;
      const y = -46 + rowIndex * 150;
      ctx.save();
      ctx.globalAlpha *= appear;
      const color = palette[rowIndex % palette.length];
      for (let i = 0; i < count; i += 1) {
        const fill = clamp(filled - i, 0, 1) * this.ease(clamp((t - 0.15) / 0.8));
        const x = startX + i * step;
        this.drawOverlayPerson(x, y, 22, fill, color, pal);
      }
      // خط زیر ردیف و درصد
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(startX - step / 2, y + 58, totalW, 1);
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 8;
      drawText(ctx, `${toFa(Math.round(percent))}٪`, startX - step / 2 + totalW, y + 78, {
        size: 15,
        weight: 700,
        color: '#ffffff',
        align: 'right',
        rtl: false,
      });
      drawText(ctx, row.label, startX - step / 2, y + 78, {
        size: 13,
        weight: 600,
        color: 'rgba(255,255,255,0.72)',
        align: 'left',
      });
      ctx.restore();
    });

    if (item.body) {
      drawText(ctx, item.body, 0, -46 + rows.length * 150 + 4, {
        size: 12.5,
        weight: 500,
        color: 'rgba(255,255,255,0.6)',
        align: 'center',
      });
    }
  }

  /** آدمک ساده: سر و شانه؛ `fill` صفر تا یک برای روشن‌شدن تدریجی */
  private drawOverlayPerson(
    x: number,
    y: number,
    size: number,
    fill: number,
    color: string,
    pal: Palette,
  ): void {
    const ctx = this.ctx;
    const ghost = pal.dark ? 'rgba(255,255,255,0.28)' : 'rgba(20,30,44,0.3)';
    ctx.save();
    ctx.translate(x, y);
    const paint = (alpha: number, tint: string) => {
      ctx.globalAlpha *= alpha;
      ctx.beginPath();
      ctx.arc(0, -size * 0.62, size * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = tint;
      ctx.fill();
      ctx.beginPath();
      const w = size * 0.86;
      const h = size * 0.86;
      rr(ctx, -w / 2, -size * 0.18, w, h, size * 0.22);
      ctx.fill();
      ctx.beginPath();
      rr(ctx, -w * 0.18, size * 0.42, w * 0.14, size * 0.5, size * 0.07);
      ctx.fill();
      ctx.beginPath();
      rr(ctx, w * 0.04, size * 0.42, w * 0.14, size * 0.5, size * 0.07);
      ctx.fill();
    };
    paint(1, ghost);
    if (fill > 0.01) {
      ctx.globalAlpha = 1;
      paint(fill, color);
    }
    ctx.restore();
  }

  /** چیدمان کارت‌های تخته: شبکه‌ی راست‌به‌چپ، حداکثر ۳ ستون */
  private boardGrid(count: number): {
    cols: number;
    w: number;
    h: number;
    top: number;
    gapX: number;
    gapY: number;
    right: number;
  } {
    const left = 104;
    const right = STAGE_W - 104;
    const gapX = 22;
    const gapY = 22;
    const cols = count <= 1 ? 1 : count <= 2 ? 2 : count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const top = 244;
    // پایین تخته بالاتر از نوار زیرنویس می‌ماند تا زیرنویس روی کارت‌ها نیفتد
    const bottom = STAGE_H - 204;
    const w = (right - left - gapX * (cols - 1)) / cols;
    const h = Math.min(rows === 1 ? 430 : 296, (bottom - top - gapY * (rows - 1)) / rows);
    return { cols, w, h, top, gapX, gapY, right };
  }

  /**
   * تخته‌ی داشبورد (۱٫۹۴٫۰): چند کارت مستقل کنار هم؛ هر کارت انیمیشن ورود
   * خودش را دارد و در طول صحنه یکی‌یکی فوکس می‌گیرد. ترکیب با «محو = بلور»
   * همان چیزی است که در نمونه‌ها دیده می‌شد: یک کارت تیز و بقیه بلور.
   */
  private drawBoardScene(
    scene: BoardScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.12, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 166 });
    this.focusSpot = null;
    const widgets = scene.elements.slice(0, 6);
    if (!widgets.length) return;

    const grid = this.boardGrid(widgets.length);
    const start = Math.max(0, Math.min(4, scene.itemStart ?? 0.35)) + this.choreoItems(scene);
    const stagger = Math.max(0.05, Math.min(1, scene.itemStagger ?? 0.16));
    const tourStart = start + stagger * (widgets.length - 1) + 0.45;
    const per = Math.max(1, (scene.duration - tourStart) / Math.max(1, widgets.length));
    const activeIndex = Math.min(
      widgets.length - 1,
      Math.max(0, Math.floor(Math.max(0, local - tourStart) / per)),
    );
    /** خاموشِ «دوربینِ کارت‌به‌کارت» = تخته‌ی بی‌حرکت (۲٫۰٫۶۴) */
    const still = this.cardsStill(scene);
    const tourOn = !still && (this.motion.rhythm > 0.01 || (scene.spotlight?.follow === 'auto'));

    ctx.save();
    ctx.globalAlpha *= alpha;
    widgets.forEach((widget, index) => {
      const col = index % grid.cols;
      const row = Math.floor(index / grid.cols);
      const off = layerOffset(scene, index);
      const itemScale = sceneItemScale(scene, index);
      const itemRotation = itemRotationOf(scene, index);
      const x = grid.right - grid.w - col * (grid.w + grid.gapX) + off.x;
      const y = grid.top + row * (grid.h + grid.gapY);
      const appear = this.ease(clamp((local - sceneItemStart(scene, index)) / 0.55));
      /** افکتِ کاتالوگِ همین کارت (۲٫۰٫۵۳) — با «زوم کارت» و بزرگ‌نماییِ کارتِ فعال جمع می‌شود */
      const fade = this.itemDurationFade(scene, index, sceneItemStart(scene, index), local);
      if (fade <= 0.001) return;
      const fxRaw = this.itemFxAt(scene, index, appear, fade, local);
      const fx = still ? { ...fxRaw, scale: 1, squash: 1 } : fxRaw;
      const lift = (fx.hasEnter ? 0 : (1 - appear) * 26) + fx.dy + off.y;
      const active = index === activeIndex ? clamp(local / 1.2) : 0;
      // کارت فعال کمی بزرگ‌تر می‌شود تا فوکس فقط به بلور وابسته نباشد
      const bump = still ? 1 : 1 + 0.028 * active;
      const hitScale = this.cardScale(appear, still) * bump * fx.scale * itemScale;
      const hitX = x + fx.dx;
      const hovered = this.hoveringScaled(hitX, y + lift, grid.w, grid.h, hitScale);
      if (appear > 0.4 && hitScale > 0.01) {
        this.markScaledHit(`item-${index}`, hitX, y + lift, grid.w, grid.h, hitScale, itemRotation);
      }
      ctx.save();
      ctx.globalAlpha *= (fx.hasExit ? 1 : fade) * fx.alpha;
      /* بلورِ پشتهٔ افکت (۲٫۸٫۰) — با save/restore خودِ آیتم برمی‌گردد */
      if (fx.blur > 0.05) ctx.filter = `blur(${fx.blur.toFixed(2)}px)`;
      this.scaleAbout(
        x + grid.w / 2,
        y + grid.h / 2 + lift,
        hitScale,
      );
      this.rotateAbout(x + grid.w / 2, y + grid.h / 2 + lift, itemRotation);
      if (fx.squash !== 1) this.scaleAboutXY(x + grid.w / 2, y + grid.h / 2 + lift, fx.squash, 1);
      if (fx.dx) ctx.translate(fx.dx, 0);
      this.drawBoardWidget(widget, x, y + lift, grid.w, grid.h, appear, active, hovered, scenePal, accent);
      ctx.restore();
      // ناحیه‌ی فوکس: کارتی که نوبتش است (بقیه بلور می‌شوند)
      if (tourOn && index === activeIndex && appear > 0.4) {
        this.focusSpot = {
          x: (x + grid.w / 2) / STAGE_W,
          y: (y + lift + grid.h / 2) / STAGE_H,
          rx: (grid.w * 0.54) / STAGE_W,
          ry: (grid.h * 0.6) / STAGE_H,
        };
      }
    });
    ctx.restore();
  }

  /** یک کارت تخته: سرتیتر + عدد + گرافیک مخصوص نوع ویجت */
  private drawBoardWidget(
    widget: Widget,
    x: number,
    y: number,
    w: number,
    h: number,
    appear: number,
    active: number,
    hovered: boolean,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const pad = 24;
    ctx.save();
    ctx.globalAlpha *= appear;
    drawPill(
      ctx,
      x,
      y,
      w,
      h,
      pal.panel,
      hovered || active > 0.35 ? hexToRgba(accent, 0.5) : pal.border,
      22,
    );
    if (active > 0.01) {
      rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 21);
      ctx.fillStyle = hexToRgba(accent, 0.06 * active);
      ctx.fill();
    }
    // نوار لهجه‌ی بالای کارت فعال
    if (active > 0.05) {
      rr(ctx, x + w - 92, y + 1, 60 * active, 3, 2);
      ctx.fillStyle = hexToRgba(accent, 0.9);
      ctx.fill();
    }

    const right = x + w - pad;
    const left = x + pad;
    const bodyW = w - pad * 2;
    drawText(ctx, widget.title, right, y + 30, {
      size: 15,
      weight: 600,
      color: pal.inkDim,
      align: 'right',
      maxWidth: bodyW,
    });
    // سه نقطه‌ی گوشه (تزئینی، همان حس کارت داشبورد)
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(left + i * 5, y + 26, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(pal.inkFaint, 0.5);
      ctx.fill();
    }

    const bodyTop = y + 54;
    const bodyH = h - 54 - pad + 8;
    const grow = this.ease(clamp((appear - 0.2) / 0.8));

    switch (widget.kind) {
      case 'bars': {
        const series = widget.series?.length
          ? widget.series
          : [
              { label: '۱', value: 38 },
              { label: '۲', value: 56 },
              { label: '۳', value: 72 },
              { label: '۴', value: 48 },
              { label: '۵', value: 84 },
            ];
        const max = Math.max(1, ...series.map((point) => point.value));
        if (widget.value) {
          drawText(ctx, widget.value, right, bodyTop + 14, {
            size: 28,
            weight: 700,
            color: pal.ink,
            align: 'right',
          });
        }
        if (widget.note) {
          drawText(ctx, widget.note, right, bodyTop + 40, {
            size: 12,
            weight: 500,
            color: pal.inkFaint,
            align: 'right',
          });
        }
        const base = y + h - pad;
        const areaTop = bodyTop + (widget.value ? 66 : 20);
        const areaH = Math.max(30, base - areaTop);
        const n = series.length;
        const gap = Math.max(8, Math.min(16, (bodyW / n) * 0.28));
        const bw = Math.max(6, (bodyW - gap * (n - 1)) / n);
        // ستون‌ها مثل نمودارهای رایج از چپ به راست پیش می‌روند؛ آخرین ستون
        // (سمت راست) لهجه‌ی رنگی می‌گیرد
        series.forEach((point, index) => {
          const bx = left + index * (bw + gap);
          const t = this.ease(clamp(grow * 1.3 - index * 0.06));
          const bh = Math.max(3, (point.value / max) * areaH * t);
          rr(ctx, bx, base - bh, bw, bh, Math.min(bw / 2, 7));
          ctx.fillStyle = index === n - 1 ? accent : pal.inkFaint;
          if (index !== n - 1) ctx.globalAlpha *= 0.9;
          ctx.fill();
          if (index !== n - 1) ctx.globalAlpha /= 0.9;
        });
        break;
      }
      case 'progress': {
        const rows = widget.bars?.length
          ? widget.bars
          : [
              { label: 'هشدار پرداخت', value: 46 },
              { label: 'مانده‌ی بدهی', value: 72 },
            ];
        if (widget.value) {
          drawText(ctx, widget.value, right, bodyTop + 8, {
            size: 13,
            weight: 600,
            color: pal.inkFaint,
            align: 'right',
          });
        }
        const rowH = Math.min(96, Math.max(52, (bodyH - 10) / rows.length));
        rows.forEach((row, index) => {
          const ry = bodyTop + 34 + index * rowH;
          const t = this.ease(clamp(grow * 1.25 - index * 0.12));
          drawText(ctx, row.label, right, ry, {
            size: 14,
            weight: 600,
            color: pal.ink,
            align: 'right',
            maxWidth: bodyW - 54,
          });
          drawText(ctx, `${toFa(Math.round(row.value))}٪`, left, ry, {
            size: 12,
            weight: 600,
            color: pal.inkFaint,
            align: 'left',
            rtl: false,
          });
          const trackY = ry + 16;
          const trackH = 9;
          rr(ctx, left, trackY, bodyW, trackH, trackH / 2);
          ctx.fillStyle = pal.border;
          ctx.fill();
          const fillW = Math.max(trackH, bodyW * clamp(row.value / 100) * t);
          rr(ctx, left, trackY, fillW, trackH, trackH / 2);
          ctx.fillStyle = index === 0 ? accent : hexToRgba(accent, 0.55);
          ctx.fill();
        });
        break;
      }
      case 'kpi': {
        drawText(ctx, widget.value, right, bodyTop + 44, {
          size: Math.min(46, Math.max(28, bodyW / 8)),
          weight: 800,
          color: pal.ink,
          align: 'right',
          maxWidth: bodyW,
        });
        if (widget.note) {
          const up = widget.trend !== 'down';
          drawText(ctx, `${up ? '▲' : '▼'} ${widget.note}`, right, bodyTop + 78, {
            size: 14,
            weight: 700,
            color: up ? '#3fc08a' : '#ef6a6a',
            align: 'right',
          });
        }
        // خط مبنای کم‌رنگ پایین کارت، حس نمودار را نگه می‌دارد
        const baseY = y + h - pad - 6;
        ctx.beginPath();
        ctx.moveTo(left, baseY);
        ctx.lineTo(right, baseY);
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      }
      case 'donut': {
        const percent = clamp((widget.percent ?? 0) / 100);
        const ring = Math.min(bodyW, bodyH) * 0.34;
        const cx = right - ring;
        const cy = bodyTop + bodyH / 2;
        const width = Math.max(10, ring * 0.24);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, ring, 0, Math.PI * 2);
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = width;
        ctx.stroke();
        if (percent > 0.001) {
          ctx.beginPath();
          ctx.arc(cx, cy, ring, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * percent * grow);
          ctx.strokeStyle = accent;
          ctx.lineWidth = width;
          ctx.stroke();
        }
        drawText(ctx, widget.value, cx, cy - 4, {
          size: Math.min(28, ring * 0.62),
          weight: 700,
          color: pal.ink,
          align: 'center',
          rtl: false,
        });
        if (widget.note) {
          // توضیح بیرون حلقه، در فضای خالی سمت چپ کارت
          drawText(ctx, widget.note, cx - ring - 22, cy + 4, {
            size: 13,
            weight: 500,
            color: pal.inkFaint,
            align: 'right',
            maxWidth: Math.max(60, bodyW - ring * 2 - 40),
          });
        }
        break;
      }
      case 'line': {
        const series = widget.series?.length
          ? widget.series
          : [
              { label: '۱', value: 22 },
              { label: '۲', value: 31 },
              { label: '۳', value: 26 },
              { label: '۴', value: 45 },
              { label: '۵', value: 39 },
              { label: '۶', value: 58 },
            ];
        const values = series.map((point) => point.value);
        const max = Math.max(...values, 1);
        const min = Math.min(...values, 0);
        const span = Math.max(1, max - min);
        const chartTop = bodyTop + 22;
        const chartH = Math.max(40, bodyH - 66);
        const chartBottom = chartTop + chartH;
        const n = series.length;
        const step = n > 1 ? bodyW / (n - 1) : 0;
        const points = series.map((point, index) => ({
          x: left + index * step,
          y: chartBottom - ((point.value - min) / span) * chartH,
        }));
        ctx.save();
        // نمایش تدریجی از راست به چپ با برش
        ctx.beginPath();
        ctx.rect(left - 2, chartTop - 8, bodyW * grow + 4, chartH + 18);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i += 1) {
          const prev = points[i - 1];
          const cur = points[i];
          const midX = (prev.x + cur.x) / 2;
          ctx.bezierCurveTo(midX, prev.y, midX, cur.y, cur.x, cur.y);
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.stroke();
        // سطح زیر خط
        ctx.lineTo(points[points.length - 1].x, chartBottom);
        ctx.lineTo(points[0].x, chartBottom);
        ctx.closePath();
        const fill = ctx.createLinearGradient(0, chartTop, 0, chartBottom);
        fill.addColorStop(0, hexToRgba(accent, 0.28));
        fill.addColorStop(1, hexToRgba(accent, 0));
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.restore();
        // نقطه‌ی آخر با هاله
        const last = points[points.length - 1];
        if (grow > 0.9) {
          ctx.beginPath();
          ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(accent, 0.22);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(last.x, last.y, 3.4, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
        }
        // برچسب‌های محور: چند مورد پراکنده
        const labelCount = Math.min(5, n);
        for (let i = 0; i < labelCount; i += 1) {
          const index = Math.round((i * (n - 1)) / Math.max(1, labelCount - 1));
          const point = series[index];
          if (!point?.label) continue;
          drawText(ctx, point.label, points[index].x, y + h - pad + 2, {
            size: 11,
            weight: 500,
            color: pal.inkFaint,
            align: index === n - 1 ? 'right' : 'center',
          });
        }
        break;
      }
      case 'gauge':
      default: {
        const percent = clamp((widget.percent ?? 0) / 100);
        const radius = Math.min(bodyW * 0.4, bodyH * 0.78);
        const gx = x + w / 2;
        const gy = y + h - pad - 10;
        const width = Math.max(10, radius * 0.28);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(gx, gy, radius, Math.PI, Math.PI * 2);
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = width;
        ctx.stroke();
        if (percent > 0.001) {
          ctx.beginPath();
          ctx.arc(gx, gy, radius, Math.PI, Math.PI + Math.PI * percent * grow);
          ctx.strokeStyle = accent;
          ctx.lineWidth = width;
          ctx.stroke();
        }
        drawText(ctx, widget.value, gx, gy - radius * 0.38, {
          size: Math.min(34, radius * 0.6),
          weight: 800,
          color: pal.ink,
          align: 'center',
          rtl: false,
        });
        if (widget.note) {
          const up = widget.trend !== 'down';
          drawText(ctx, `${up ? '▲' : '▼'} ${widget.note}`, gx, gy - radius * 0.02, {
            size: 12,
            weight: 700,
            color: up ? '#3fc08a' : '#ef6a6a',
            align: 'center',
          });
        }
        break;
      }
    }
    ctx.restore();
  }

  private drawStatsSceneClassic(
    scene: StatsScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 186 });

    const columns = Math.min(4, Math.max(1, scene.stats.length));
    const gap = 24;
    const totalW = 1250;
    const cardW = (totalW - gap * (columns - 1)) / columns;
    const cardH = 260;
    const startX = STAGE_W - 104 - totalW;
    const y = 330;

    ctx.save();
    ctx.globalAlpha *= alpha;
    // دوربین روی کارت‌ها: روی هر کارت زوم می‌کند، عقب می‌آید و به بعدی می‌رود
    const anchors = scene.stats.slice(0, columns).map((_, index) => {
      const shift = layerOffset(scene, index);
      return {
        x: startX + (columns - 1 - index) * (cardW + gap) + cardW / 2 + shift.x,
        y: y + cardH / 2 + shift.y,
      };
    });
    // دوربین بعد از جاافتادن کارت‌ها راه می‌افتد تا با ورودشان قاطی نشود
    const statStartEarly = Math.max(0, Math.min(4, scene.itemStart ?? 0.4)) + this.choreoItems(scene);
    const statStaggerEarly = Math.max(0.05, Math.min(2, scene.itemStagger ?? 0.18));
    const tourDelay = Math.min(2.2, statStartEarly + statStaggerEarly * (anchors.length - 1) + 0.45);
    /** خاموشِ «دوربینِ کارت‌به‌کارت» = کارت‌های بی‌حرکت (۲٫۰٫۶۴) */
    const still = this.cardsStill(scene);
    const camera = cardTourCamera(
      anchors,
      local - tourDelay,
      Math.max(0.6, scene.duration - tourDelay),
      sceneCardTour(scene.cardTour, this.motion.rhythm),
    );
    if (camera && camera.scale > 1.0005) {
      ctx.translate(STAGE_W / 2, STAGE_H / 2);
      ctx.scale(camera.scale, camera.scale);
      ctx.translate(-camera.x, -camera.y);
      this.contentMap = {
        scale: camera.scale,
        px: STAGE_W / 2,
        py: STAGE_H / 2,
        ox: camera.x,
        oy: camera.y,
      };
    }
    // ناحیه‌ی فوکس (برای «محو = بلور») روی همان کارتی می‌نشیند که دوربین رویش است
    if (still) this.focusSpot = null;
    else this.focusOnCards(
      camera,
      anchors,
      Math.max(0.1, (cardW * 0.55) / STAGE_W),
      Math.max(0.12, (cardH * 0.6) / STAGE_H),
      local,
      statStartEarly,
      statStaggerEarly,
      scene.stats.map((_, index) => sceneItemStart(scene, index)),
    );
    const statStart = Math.max(0, Math.min(4, scene.itemStart ?? 0.4)) + this.choreoItems(scene);
    const statStagger = Math.max(0.05, Math.min(2, scene.itemStagger ?? 0.18));
    scene.stats.forEach((stat, index) => {
      const appear = this.ease((local - sceneItemStart(scene, index)) / 0.55);
      // در چیدمان راست‌به‌چپ، نخستین شاخص در سمت راست قرار می‌گیرد
      const off = layerOffset(scene, index);
      const x = startX + (columns - 1 - index) * (cardW + gap) + off.x;
      const lift = (1 - appear) * 24 + off.y;
      /** بزرگیِ همین کارت (از دستگیره‌های کادر) — ۲٫۱٫۳ */
      const itemScale = sceneItemScale(scene, index);
      const itemRotation = itemRotationOf(scene, index);
      /** اندازهٔ نشستهٔ همین کارت (۲٫۱٫۴): کادرِ انتخاب هم همین‌قدر بزرگ می‌شود */
      const settledScale = (stat.scale ?? 1) * itemScale;
      const hovered = this.hoveringScaled(x, y + lift, cardW, cardH, settledScale);
      if (appear > 0.4) {
        this.markScaledHit(`item-${index}`, x, y + lift, cardW, cardH, settledScale, itemRotation);
      }
      const durationFade = this.itemDurationFade(
        scene,
        index,
        sceneItemStart(scene, index),
        local,
      );
      if (durationFade <= 0.001) return;

      /**
       * افکتِ کاتالوگِ همین کارت (۲٫۰٫۵۳) — روی همان بزرگ‌نماییِ کارت سوار
       * می‌شود، پس با «زوم کارت‌ها» هم جمع می‌شود.
       */
      const fxRaw = this.itemFxAt(scene, index, appear, durationFade, local);
      const fx = still ? { ...fxRaw, scale: 1, squash: 1 } : fxRaw;
      ctx.save();
      ctx.globalAlpha *= (fx.hasExit ? 1 : durationFade) * fx.alpha;
      /* بلورِ پشتهٔ افکت (۲٫۸٫۰) — با save/restore خودِ آیتم برمی‌گردد */
      if (fx.blur > 0.05) ctx.filter = `blur(${fx.blur.toFixed(2)}px)`;
      this.scaleAbout(
        x + cardW / 2,
        y + cardH / 2 + lift,
        this.cardScale(appear, still) * fx.scale * settledScale,
      );
      this.rotateAbout(x + cardW / 2, y + cardH / 2 + lift, itemRotation);
      if (fx.squash !== 1) this.scaleAboutXY(x + cardW / 2, y + cardH / 2 + lift, fx.squash, 1);
      if (fx.dx || fx.dy) ctx.translate(fx.dx, fx.dy);
      drawPill(
        ctx,
        x,
        y + lift,
        cardW,
        cardH,
        pal.panel,
        hovered ? hexToRgba(accent, 0.62) : pal.border,
        22,
      );
      if (hovered) {
        rr(ctx, x + 1, y + lift + 1, cardW - 2, cardH - 2, 21);
        ctx.fillStyle = hexToRgba(accent, 0.08);
        ctx.fill();
      }
      if (stat.icon) {
        const badge = 48;
        const bx = x + 26;
        const by = y + 42 + lift;
        rr(ctx, bx, by, badge, badge, 15);
        ctx.fillStyle = hexToRgba(accent, 0.15);
        ctx.fill();
        this.drawGlyph(stat.icon, bx + badge / 2, by + badge / 2, badge * 0.58, accent, appear);
      }

      // نوار بالای کارت
      const barW = cardW * 0.42 * appear;
      rr(ctx, x + cardW - 30 - barW, y + 26 + lift, barW, 4, 2);
      ctx.fillStyle = accent;
      ctx.fill();

      if (fx.band) {
        this.drawFxBand(fx.band, { x: x + 16, y: y + 54 + lift, w: cardW - 32, h: 34 }, accent);
      }
      /* عنوانِ همین کارت (۲٫۱۱٫۰): نوار هم‌قدِ متن، نه کادرِ ثابت */
      /* استایلِ مستقلِ عنوانِ همین کارت (۲٫۱۴٫۰) */
      const statTextStyle = partStyleOf(scene.partStyle, itemTitleKey(index));
      const statTextSize = Math.round(18 * (statTextStyle.scale ?? 1));
      const statTextWeight = statTextStyle.weight ?? 600;
      const statTextColor = statTextStyle.color || pal.inkDim;
      const statLabelBand = this.fxPose(scene, itemTitleKey(index), local).band;
      if (statLabelBand) {
        this.drawTextBand(
          statLabelBand,
          {
            value: stat.label,
            x: x + cardW - 30,
            y: y + 78 + lift,
            size: statTextSize,
            weight: statTextWeight,
            maxWidth: cardW - 60,
          },
          accent,
        );
      }
      drawText(ctx, stat.label, x + cardW - 30, y + 78 + lift, {
        size: statTextSize,
        weight: statTextWeight,
        color: statTextColor,
        maxWidth: cardW - 60,
      });

      const target = parseFaNumber(stat.value);
      const animated = animateStatValue(stat.value, target, appear);
      drawText(ctx, animated, x + cardW - 30, y + 168 + lift, {
        size: 62,
        weight: 800,
        color: pal.ink,
        maxWidth: cardW - 54,
      });
      if (stat.hint) {
        drawText(ctx, stat.hint, x + cardW - 30, y + 218 + lift, {
          size: 15,
          weight: 500,
          color: accent,
          maxWidth: cardW - 60,
        });
      }
      ctx.restore();
    });
    ctx.restore();
  }

  /**
   * شاخص‌ها: اگر «بازشدن کشویی» و «ریتم دوربین» هر دو خاموش باشند، دقیقاً
   * همان تابع نسخه‌های قبل اجرا می‌شود تا خروجی قدیمی بایت‌به‌بایت بماند
   * (از ۱٫۹۳٫۰). در غیر این صورت نسخه‌ی کشویی با دوربین ریتمیک.
   */
  private drawStatsScene(
    scene: StatsScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    /**
     * مسیرِ کشویی (۲٫۱٫۵): اگر کاربر برای حتی یک کارت «ورود/نمایش/خروج»
     * تنظیم کرده باشد، همان مسیر اجرا می‌شود تا تنظیمش واقعاً دیده شود —
     * حتی وقتی حرکتِ کشوییِ عمومیِ پروژه خاموش است.
     */
    if (
      this.motion.drawer <= 0.001 &&
      sceneCardTour(scene.cardTour, this.motion.rhythm) === null &&
      !scene.stats.some((stat) => hasCardChoreo(stat))
    ) {
      this.drawStatsSceneClassic(scene, local, alpha, pal, accent);
      return;
    }
    this.drawStatsSceneDrawer(scene, local, alpha, pal, accent);
  }

  private drawStatsSceneDrawer(
    scene: StatsScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);
    this.drawSceneHeading(scene, scenePal, alpha, { y: 186 });

    const columns = Math.min(4, Math.max(1, scene.stats.length));
    const gap = 24;
    const totalW = 1250;
    const cardW = (totalW - gap * (columns - 1)) / columns;
    const cardH = 260;
    const startX = STAGE_W - 104 - totalW;
    const y = 330;

    ctx.save();
    ctx.globalAlpha *= alpha;
    // دوربین روی کارت‌ها: روی هر کارت زوم می‌کند، عقب می‌آید و به بعدی می‌رود
    const anchors = scene.stats.slice(0, columns).map((_, index) => {
      const shift = layerOffset(scene, index);
      return {
        x: startX + (columns - 1 - index) * (cardW + gap) + cardW / 2 + shift.x,
        y: y + cardH / 2 + shift.y,
      };
    });
    // دوربین بعد از جاافتادن کارت‌ها راه می‌افتد تا با ورودشان قاطی نشود
    const statStartEarly = Math.max(0, Math.min(4, scene.itemStart ?? 0.4)) + this.choreoItems(scene);
    const statStaggerEarly = Math.max(0.05, Math.min(2, scene.itemStagger ?? 0.18));
    const tourDelay = Math.min(2.2, statStartEarly + statStaggerEarly * (anchors.length - 1) + 0.45);
    /**
     * ریتم دوربین (از ۱٫۹۳٫۰): اگر صحنه تنظیم خودش را نداشته باشد و اسلایدر
     * «ریتم دوربین» پروژه روشن باشد، همان حرکت تیترهای روزنامه این‌جا هم
     * اجرا می‌شود: زوم روی هر کارت، توقف کوتاه، برگشت و رفتن به کارت بعدی.
     */
    const rhythmTour = sceneCardTour(scene.cardTour, this.motion.rhythm, 0.38);
    /** خاموشِ «دوربینِ کارت‌به‌کارت» = کارت‌های بی‌حرکت (۲٫۰٫۶۴) */
    const still = rhythmTour === null;
    const exitWindow = Math.min(1.1, Math.max(0.5, scene.duration * 0.18));
    const camera = cardTourCamera(
      anchors,
      local - tourDelay,
      Math.max(0.6, scene.duration - tourDelay - exitWindow),
      rhythmTour,
    );
    if (camera && camera.scale > 1.0005) {
      ctx.translate(STAGE_W / 2, STAGE_H / 2);
      ctx.scale(camera.scale, camera.scale);
      ctx.translate(-camera.x, -camera.y);
      this.contentMap = {
        scale: camera.scale,
        px: STAGE_W / 2,
        py: STAGE_H / 2,
        ox: camera.x,
        oy: camera.y,
      };
    }
    // همان ناحیه‌ی فوکس در حالت کشویی هم لازم است («محو = بلور»)
    if (still) this.focusSpot = null;
    else this.focusOnCards(
      camera,
      anchors,
      Math.max(0.1, (cardW * 0.55) / STAGE_W),
      Math.max(0.12, (cardH * 0.6) / STAGE_H),
      local,
      statStartEarly,
      statStaggerEarly,
      scene.stats.map((_, index) => sceneItemStart(scene, index)),
    );
    const statStart = Math.max(0, Math.min(4, scene.itemStart ?? 0.4)) + this.choreoItems(scene);
    const statStagger = Math.max(0.05, Math.min(2, scene.itemStagger ?? 0.18));
    /**
     * کشوی کارت (۲٫۰٫۶۴): با خاموش‌بودنِ «دوربینِ کارت‌به‌کارت» هر کارت
     * بسته وارد می‌شد و بعد باز می‌شد (و در پایان جمع می‌شد) — همان چیزی که
     * کاربر «زوم این/اوت روی هر کارت» می‌دید. حالا کارت‌ها یک‌جا و کامل می‌آیند.
     */
    const projectDrawer = still ? 0 : this.motion.drawer;
    const exitStart = Math.max(statStart + 0.5, scene.duration - exitWindow);
    const CLOSED_H = 62;

    scene.stats.forEach((stat, index) => {
      const appear = this.ease((local - sceneItemStart(scene, index)) / 0.55);
      // در چیدمان راست‌به‌چپ، نخستین شاخص در سمت راست قرار می‌گیرد
      const baseX = startX + (columns - 1 - index) * (cardW + gap);
      /**
       * کشوی کارت (از ۱٫۹۳٫۰): کارت بسته با فقط عنوان وارد می‌شود، بعد باز
       * می‌شود؛ در پایان اول جمع می‌شود و بعد از سمت چپ بیرون می‌رود.
       */
      /**
       * نحوهٔ ورود/خروجِ همین کارت (۲٫۱٫۵): کارتِ تنظیم‌شده زمان‌بندیِ خودش را
       * دارد؛ کارتِ بی‌تنظیم همان رفتارِ قبلی را نگه می‌دارد.
       */
      const choreo = cardChoreo(stat);
      const customCard = hasCardChoreo(stat);
      const cardAmount = customCard ? (choreo.enter === 'drawer' ? 1 : 0) : projectDrawer;
      const cardExitStart = exitStart + index * 0.07;
      /** محتوای کارت اول به ترتیبِ برعکس می‌رود، بعد خودِ کارت جمع می‌شود */
      const contentExitStart = cardExitStart;
      const closeStart = cardExitStart + choreo.exitDuration * 0.45;
      const closeDur = Math.max(0.12, choreo.exitDuration * 0.55);
      const pose = drawerPose(
        local,
        {
          start: statStart + index * statStagger + choreo.openDelay,
          openDur: choreo.openDuration,
          exitStart: choreo.exit === 'fade' ? undefined : closeStart,
          exitDur: choreo.exit === 'fade' ? undefined : closeDur,
          side: -1,
          amount: cardAmount,
        },
        this.motion.easing,
      );
      /** «فقط جمع‌شدن» یعنی کارت جایش می‌ماند و به پهلو نمی‌رود */
      const slideOut = choreo.exit === 'collapse' ? 0 : pose.exit;
      /** «محو» یعنی کارت باز می‌ماند و کم‌رنگ می‌شود */
      const fadeOut =
        choreo.exit === 'fade' ? 1 - clamp((local - cardExitStart) / choreo.exitDuration) : 1;
      const off = layerOffset(scene, index);
      /** بزرگیِ همین کارت (از دستگیره‌های کادر) — ۲٫۱٫۳ */
      const itemScale = sceneItemScale(scene, index);
      const itemRotation = itemRotationOf(scene, index);
      const x = baseX + slideOut * (cardW + gap) * 1.3 * pose.side + off.x;
      const cardHNow = CLOSED_H + (cardH - CLOSED_H) * pose.open;
      const lift = (1 - appear) * 24 + off.y;
      /** اندازهٔ نشستهٔ همین کارت (۲٫۱٫۴): دستگیره‌ها دورِ خودِ کارتِ بزرگ‌شده */
      const settledScale = (stat.scale ?? 1) * itemScale;
      const hovered = this.hoveringScaled(x, y + lift, cardW, cardHNow, settledScale);
      if (appear > 0.4) {
        this.markScaledHit(`item-${index}`, x, y + lift, cardW, cardHNow, settledScale, itemRotation);
      }
      const durationFade = this.itemDurationFade(
        scene,
        index,
        sceneItemStart(scene, index),
        local,
      );
      if (durationFade <= 0.001) return;

      /** افکتِ کاتالوگِ همین کارت (۲٫۰٫۵۳) — خاموشِ کارت‌ها، بدونِ اسکیل (۲٫۰٫۶۵) */
      const fxRaw = this.itemFxAt(scene, index, appear, durationFade, local);
      const fx = still ? { ...fxRaw, scale: 1, squash: 1 } : fxRaw;
      ctx.save();
      ctx.globalAlpha *= (fx.hasExit ? 1 : durationFade) * fx.alpha * fadeOut;
      /* بلورِ پشتهٔ افکت (۲٫۸٫۰) — با save/restore خودِ آیتم برمی‌گردد */
      if (fx.blur > 0.05) ctx.filter = `blur(${fx.blur.toFixed(2)}px)`;
      this.scaleAbout(
        x + cardW / 2,
        y + cardHNow / 2 + lift,
        this.cardScale(appear, still) * fx.scale * settledScale,
      );
      this.rotateAbout(x + cardW / 2, y + cardHNow / 2 + lift, itemRotation);
      if (fx.squash !== 1) {
        this.scaleAboutXY(x + cardW / 2, y + cardHNow / 2 + lift, fx.squash, 1);
      }
      if (fx.dx || fx.dy) ctx.translate(fx.dx, fx.dy);
      ctx.save();
      /**
       * «خودِ کارت» (۲٫۱٫۳): رنگ، گردیِ گوشه و سایهٔ نرمِ همین کارت — قبلاً
       * فقط اجزای داخلی تنظیم می‌شد و ظاهرِ خودِ کارت دستِ کاربر نبود.
       */
      const cardRadius = Math.max(8, Math.min(40, stat.radius ?? 22));
      if (stat.shadow) {
        ctx.shadowColor = hexToRgba('#000000', 0.45);
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 10;
      }
      drawPill(
        ctx,
        x,
        y + lift,
        cardW,
        cardHNow,
        stat.tint ?? pal.panel,
        hovered ? hexToRgba(accent, 0.62) : pal.border,
        cardRadius,
      );
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      if (hovered) {
        rr(ctx, x + 1, y + lift + 1, cardW - 2, cardHNow - 2, Math.max(6, cardRadius - 1));
        ctx.fillStyle = hexToRgba(accent, 0.08);
        ctx.fill();
      }

      /**
       * انیمیشنِ قسمت‌های همین کارت (۲٫۱٫۰): عنوان، آیکون، مقدار و توضیح هر
       * کدام پنجرهٔ زمانی و افکتِ خودشان را دارند (با easing پروژه = ease-in-out)
       * و ترتیبشان با `statFlow` می‌تواند معکوس شود. بدونِ تنظیمِ کاربر،
       * دقیقاً رفتار نسخه‌های قبل اجرا می‌شود.
       */
      const customParts = hasStatParts(stat);
      const partFx = customParts ? allPartFx(stat) : null;
      const partWindows = customParts ? partSchedule(stat, scene.statFlow) : null;
      const elapsedHere = Math.max(0, local - sceneItemStart(scene, index));
      /**
       * خروجِ معکوسِ محتوا (۲٫۱٫۵): هر قسمت به ترتیبِ برعکسِ ورودش محو
       * می‌شود؛ بالاترین `order` اول می‌رود. برای کارتِ «محو» این مرحله
       * اجرا نمی‌شود چون خودِ کارت یک‌جا کم‌رنگ می‌شود.
       */
      const contentExitProgress =
        choreo.exit === 'fade'
          ? 0
          : clamp((local - contentExitStart) / Math.max(0.12, choreo.exitDuration * 0.45));
      const partOrderOf = (part: 'title' | 'icon' | 'value' | 'desc') =>
        partFx?.[part].order ?? STAT_PART_ORDER.indexOf(part) + 1;
      const partExitOf = (part: 'title' | 'icon' | 'value' | 'desc') =>
        contentExitProgress <= 0
          ? 1
          : partExitFactor(partOrderOf(part), STAT_PART_ORDER.length, contentExitProgress);
      const poseFor = (part: 'title' | 'icon' | 'value' | 'desc') => {
        if (!partFx) return null;
        const window = partWindows?.find((entry) => entry.part === part);
        const shift = window ? window.start - partFx[part].delay : 0;
        const state = partPose(partFx[part], elapsedHere - shift, this.motion.easing);
        const exitAlpha = partExitOf(part);
        if (exitAlpha >= 1) return state;
        return { ...state, pose: { ...state.pose, alpha: state.pose.alpha * exitAlpha } };
      };
      /** یک قسمت را با محو/جابه‌جاییِ خودش رسم کن */
      const withPart = (part: 'title' | 'icon' | 'value' | 'desc', draw: () => void) => {
        const state = poseFor(part);
        if (!state) {
          draw();
          return;
        }
        if (state.pose.alpha <= 0.004) return;
        ctx.save();
        ctx.globalAlpha *= state.pose.alpha;
        ctx.translate(state.pose.dx, state.pose.dy);
        draw();
        ctx.restore();
      };

      // محتوای کشو: هنگام بسته‌بودن پنهان است و با باز شدن کامل ظاهر می‌شود
      ctx.save();
      rr(ctx, x, y + lift, cardW, cardHNow, 22);
      ctx.clip();
      ctx.globalAlpha *= clamp(pose.open);
      if (stat.icon) {
        const badge = 48;
        const bx = x + 26;
        const by = y + 42 + lift;
        const iconState = poseFor('icon');
        withPart('icon', () => {
          if (iconState && Math.abs(iconState.pose.scale - 1) > 0.0005) {
            this.scaleAbout(bx + badge / 2, by + badge / 2, iconState.pose.scale);
          }
          rr(ctx, bx, by, badge, badge, 15);
          ctx.fillStyle = hexToRgba(accent, 0.15);
          ctx.fill();
          this.drawGlyph(stat.icon!, bx + badge / 2, by + badge / 2, badge * 0.58, accent, appear);
        });
      }

      // نوار بالای کارت
      const barW = cardW * 0.42 * appear;
      rr(ctx, x + cardW - 30 - barW, y + 26 + lift, barW, 4, 2);
      ctx.fillStyle = accent;
      ctx.fill();

      const target = parseFaNumber(stat.value);
      const valueProgress = customParts ? countProgress(stat, elapsedHere) : appear;
      const animated = animateStatValue(
        stat.value,
        target,
        valueProgress,
        customParts ? countFromFactor(stat) : 0,
      );
      withPart('value', () => {
        drawText(ctx, animated, x + cardW - 30, y + 168 + lift, {
          size: 62,
          weight: 800,
          color: pal.ink,
          maxWidth: cardW - 54,
        });
      });
      if (stat.hint) {
        withPart('desc', () => {
          drawText(ctx, stat.hint!, x + cardW - 30, y + 218 + lift, {
            size: 15,
            weight: 500,
            color: accent,
            maxWidth: cardW - 60,
          });
        });
      }
      ctx.restore();

      // عنوان کارت همیشه دیده می‌شود؛ در حالت بسته وسط نوار بالا می‌نشیند
      const titleY = y + 31 + 47 * pose.open + lift;
      /**
       * نوارِ هایلایتِ عنوان (۲٫۷٫۰): اگر برای این کارت تنظیم شده باشد، رنگ،
       * ضخامت، گردی و جهتِ خودش را دارد؛ وگرنه همان نوارِ پیش‌فرضِ نسخه‌های قبل.
       */
      /* نوارِ هایلایتِ پشتهٔ افکت روی عنوانِ همین کارت (۲٫۹٫۰) */
      if (fx.band) {
        this.drawFxBand(fx.band, { x: x + 16, y: titleY - 26, w: cardW - 32, h: 34 }, accent);
      }
      /* استایلِ مستقلِ عنوانِ همین کارت (۲٫۱۴٫۰) */
      const cardTextStyle = partStyleOf(scene.partStyle, itemTitleKey(index));
      const cardTextSize = Math.round(18 * (cardTextStyle.scale ?? 1));
      const cardTextWeight = cardTextStyle.weight ?? 600;
      const cardTextColor = cardTextStyle.color || pal.inkDim;
      /* عنوانِ همین کارت (۲٫۱۱٫۰): نوار هم‌قدِ متن، نه کادرِ ثابت */
      const cardTitleBand = this.fxPose(scene, itemTitleKey(index), local).band;
      if (cardTitleBand) {
        this.drawTextBand(
          cardTitleBand,
          {
            value: stat.label,
            x: x + cardW - 30,
            y: titleY + 4,
            size: cardTextSize,
            weight: cardTextWeight,
            maxWidth: cardW - 60,
          },
          accent,
        );
      }
      const titleHl = stat.titleHighlight ?? null;
      const sweep = titleHl
        ? titleHighlightProgress(titleHl, elapsedHere)
        : customParts
          ? highlightProgress(stat, 'title', elapsedHere)
          : 0;
      withPart('title', () => {
        if (sweep > 0.001) {
          const full = Math.min(cardW - 60, 210);
          if (titleHl) {
            const band = titleHighlightBand(titleHl, sweep, full, 30);
            rr(ctx, x + cardW - 30 - full + band.x, titleY - 22 + band.y, band.w, band.h, band.radius);
            ctx.fillStyle = hexToRgba(titleHl.color?.trim() || accent, 0.24);
            ctx.fill();
          } else {
            rr(ctx, x + cardW - 30 - full * sweep, titleY - 22, full * sweep, 30, 14);
            ctx.fillStyle = hexToRgba(accent, 0.22);
            ctx.fill();
          }
        }
        drawText(ctx, stat.label, x + cardW - 30, titleY, {
          size: cardTextSize,
          weight: cardTextWeight,
          color: cardTextColor,
          maxWidth: cardW - 60,
        });
      });
      // بدنه‌ی کارت
      ctx.restore();
      // ترانسفورم کارت — هر کارت باید هر سه save خودش را ببندد، وگرنه
      // کلیپ/مقیاس به فریم‌های بعدی (و صحنه‌های بعد) نشت می‌کند. (۱٫۹۷٫۱)
      ctx.restore();
    });
    ctx.restore();
  }

  private drawQuoteScene(
    scene: QuoteScene,
    local: number,
    alpha: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const scenePal: Palette = { ...pal, accent };
    this.drawMapBackdrop(scenePal, 0.13, -240);

    const appear = this.ease(local / 0.9);
    ctx.save();
    ctx.globalAlpha *= alpha;

    const x = STAGE_W - 160;
    const y = 330;
    drawText(ctx, '”', x + 40, y - 80, {
      size: 150,
      weight: 800,
      color: hexToRgba(accent, 0.35),
      align: 'right',
      rtl: false,
    });

    const quote = scene.quote || scene.title;
    /** نقل‌قول: یک «مورد» با ناحیهٔ کلیکِ متن (۲٫۳۲٫۰) */
    this.markTextHit('item-0', quote, x, y, 50, 700, 'right', 1220, 0, 0);
    const typeStyle = normalizeTypeStyle(scene.typeStyle);
    const typed = Boolean(typeStyle && typeStyle.reveal !== 'none');
    if (typed && typeStyle) {
      // نقل‌قول هم می‌تواند تایپ شود؛ اینجا خط‌کشی و امضای گوینده جایش را
      // با اندازه‌ی واقعی متن تنظیم می‌کند
      const layout = this.drawTypographicLines(ctx, quote, x, y, {
        size: 50,
        weight: 700,
        color: pal.ink,
        maxWidth: 1220,
        lineHeight: 82,
        style: typeStyle,
        local,
        alpha,
      });
      const bottom = layout.lastBaseline + 26;
      if (typeStyle.guide === 'underline' && layout.lastWidth > 0) {
        const grow = guideProgress(local, Math.max(1, layout.units), typeStyle);
        rr(ctx, x - layout.lastWidth * grow, bottom, layout.lastWidth * grow, 4, 2);
        ctx.fillStyle = hexToRgba(accent, 0.9);
        ctx.fill();
      }
      if (scene.author) {
        drawText(ctx, scene.author, x, bottom + 50, {
          size: 24,
          weight: 600,
          color: pal.inkDim,
          maxWidth: 800,
        });
      }
    } else {
      // هایلایت عبارت در نقل‌قول هم مثل بقیه‌ی صحنه‌ها، واژه‌به‌واژه و هم‌گام با گزارش
      const quoteLines = layoutRichText(
        ctx,
        quote,
        this.highlightPhrase(scene),
        1220,
        50,
        700,
      );
      const speechSpan = this.speechSeconds > 0 ? Math.max(1, this.speechSeconds) : 3;
      const lineCount = drawRichParagraph(ctx, quoteLines, x, y, {
        size: 50,
        weight: 700,
        color: pal.ink,
        accent: scene.highlightColor?.trim() || accent,
        lineHeight: 82,
        sweep: this.highlightSweep(clamp((local - 0.25) / speechSpan)),
        maxLines: 4,
      });
      const lineHeight = Math.max(0, lineCount);

      rr(ctx, x - 140 * appear, y + lineHeight + 34, 140 * appear, 4, 2);
      ctx.fillStyle = accent;
      ctx.fill();

      if (scene.author) {
        drawText(ctx, scene.author, x, y + lineHeight + 84, {
          size: 24,
          weight: 600,
          color: pal.inkDim,
          maxWidth: 800,
        });
      }
    }
    ctx.restore();
  }

  /** Render the shared Scene Director result on the real Canvas pipeline. */
  private drawCardDirector(
    project: Project,
    scene: Scene,
    local: number,
    alpha: number,
    pal: Palette,
    resolved: ResolvedSceneFrame,
  ): void {
    const ctx = this.ctx;
    const camera = resolved.camera;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(camera.cx, camera.cy);
    ctx.rotate((camera.rotation * Math.PI) / 180);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.cx, -camera.cy);
    const orderedCards = [...resolved.cards].sort((a, b) => (a.instance.z ?? 0) - (b.instance.z ?? 0));
    for (const card of orderedCards) {
      if (!card.visible) continue;
      renderCardFrame(
        ctx,
        card.card,
        card.tracks,
        project.media ?? [],
        card.localTime,
        { width: STAGE_W, height: STAGE_H },
        {
          background: false,
          accent: scene.accent || project.accent,
          theme: project.theme,
          placement: card.placement,
          ...(card.transform ? { placementTransform: card.transform } : {}),
          scroll: card.scroll,
          textRanges: card.instance.textRanges,
          imageRegions: card.instance.imageRegions,
          imageFor: (item) => this.imageFor(item),
        },
      );
    }
    ctx.restore();

    const target = camera.target;
    if (target) {
      const dx = (target.x + target.width / 2 - camera.cx) * camera.zoom;
      const dy = (target.y + target.height / 2 - camera.cy) * camera.zoom;
      const angle = (camera.rotation * Math.PI) / 180;
      this.focusSpot = {
        x: (camera.cx + dx * Math.cos(angle) - dy * Math.sin(angle)) / STAGE_W,
        y: (camera.cy + dx * Math.sin(angle) + dy * Math.cos(angle)) / STAGE_H,
        rx: target.width * camera.zoom / 2 / STAGE_W,
        ry: target.height * camera.zoom / 2 / STAGE_H,
      };
    } else this.focusSpot = null;
    // Blur/dim the cards first; highlights are composited afterward so the
    // selected element remains readable even for a scene-scope focus effect.
    if (resolved.focus) this.drawDirectorFocus(resolved.focus, camera, pal);
    this.drawDirectorHighlights(resolved, pal, alpha);
    // Keep this argument meaningful to TypeScript and to future editor hooks;
    // local is already represented by resolved.time.
    void local;
  }

  private drawDirectorHighlights(resolved: ResolvedSceneFrame, pal: Palette, alpha: number): void {
    const ctx = this.ctx;
    const camera = resolved.camera;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(camera.cx, camera.cy);
    ctx.rotate((camera.rotation * Math.PI) / 180);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.cx, -camera.cy);
    // Resolver bounds include card/block/subpart transforms and scrolling;
    // the camera transform is applied once here, not baked into the bounds.
    for (const highlight of resolved.highlights) {
      const rect = highlight.rect;
      const style = highlight.cue.style;
      const color = style?.color || pal.accent;
      const marker = style?.style ?? 'band';
      ctx.save();
      ctx.globalAlpha *= highlight.opacity * (style?.opacity ?? 0.42);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, style?.thickness ?? 2);
      ctx.lineJoin = 'round';
      if (highlight.quads?.length) {
        for (const quad of highlight.quads) {
          if (highlight.progress <= 0.001 || quad.length !== 4) continue;
          if (marker === 'underline') {
            const [nw, ne, se, sw] = quad;
            const mix = (a: { x: number; y: number }, b: { x: number; y: number }, amount: number) => ({
              x: a.x + (b.x - a.x) * amount,
              y: a.y + (b.y - a.y) * amount,
            });
            const left = mix(nw, sw, 0.82);
            const right = mix(ne, se, 0.82);
            const end = mix(left, right, highlight.progress);
            ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(end.x, end.y); ctx.stroke();
          } else {
            traceQuad(ctx, revealQuad(quad, highlight.progress));
            if (marker === 'outline') ctx.stroke();
            else ctx.fill();
          }
        }
      } else if (marker === 'underline') {
        ctx.beginPath();
        ctx.moveTo(rect.x, rect.y + rect.height * 0.82);
        ctx.lineTo(rect.x + rect.width * highlight.progress, rect.y + rect.height * 0.82);
        ctx.stroke();
      } else if (marker === 'outline') {
        rr(ctx, rect.x, rect.y, rect.width * highlight.progress, rect.height, style?.radius ?? 4);
        ctx.stroke();
      } else {
        rr(ctx, rect.x, rect.y, rect.width * highlight.progress, rect.height, style?.radius ?? 4);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawDirectorFocus(
    focus: NonNullable<ResolvedSceneFrame['focus']>,
    camera: ResolvedSceneFrame['camera'],
    pal: Palette,
  ): void {
    const ctx = this.ctx;
    const rect = focus.rect;
    const sourcePoints = focus.quad ?? [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.width, y: rect.y },
      { x: rect.x + rect.width, y: rect.y + rect.height },
      { x: rect.x, y: rect.y + rect.height },
    ];
    const points = sourcePoints.map((point) => {
      const dx = (point.x - camera.cx) * camera.zoom;
      const dy = (point.y - camera.cy) * camera.zoom;
      const angle = (camera.rotation * Math.PI) / 180;
      return {
        x: camera.cx + dx * Math.cos(angle) - dy * Math.sin(angle),
        y: camera.cy + dx * Math.sin(angle) + dy * Math.cos(angle),
      };
    });
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    const width = Math.max(1, Math.max(...xs) - x);
    const height = Math.max(1, Math.max(...ys) - y);
    const cx = x + width / 2;
    const cy = y + height / 2;
    const rx = Math.max(12, width / 2);
    const ry = Math.max(10, height / 2);
    if (focus.mode === 'blur') {
      const blurred = this.blurOutside({
        cx,
        cy,
        rx,
        ry,
        strength: focus.strength,
        full: focus.scope === 'scene',
        shape: 'rect',
        ...(focus.scope !== 'scene' ? { polygon: points } : {}),
      });
      if (blurred) return;
    }
    const color = pal.dark ? '#02050a' : '#0b1118';
    ctx.save();
    ctx.fillStyle = hexToRgba(color, focus.strength);
    if (focus.scope === 'scene') {
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    } else {
      // Even-odd mask: dim everything except the exact transformed focus
      // outline. If blur is unavailable, this is the readable fallback.
      ctx.beginPath();
      ctx.rect(0, 0, STAGE_W, STAGE_H);
      points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.closePath();
      ctx.fill('evenodd');
    }
    ctx.restore();
  }

  /**
   * فوکس سینمایی (۱٫۹۴٫۰): یک ناحیه شارپ می‌ماند و بقیه‌ی صحنه محو می‌شود.
   *
   * `mode: 'dim'` رفتار قدیمی است: گرادیان تیره روی اطراف.
   * `mode: 'blur'` حالت تازه است: کل صحنه بلور می‌شود و همان ناحیه با لبه‌ی
   * نرم از نسخه‌ی شارپ روی آن می‌نشیند؛ نتیجه همان چیز است که در نمونه‌های
   * داشبورد دیده می‌شد — یک کارت تیز و بقیه‌ی کارت‌ها بلور.
   * با `follow: 'auto'` ناحیه دنبال عنصری می‌رود که صحنه به‌عنوان هدف گذاشته.
   */
  private drawFocusDim(
    scene: Scene,
    pal: Palette,
    alpha: number,
    local: number,
    duration: number,
  ): void {
    let focus = normalizeFocus(scene.spotlight);
    /**
     * صحنه‌ی سه‌بعدی (از ۱٫۹۸٫۰): بدون نیاز به روشن‌کردن «فوکس سینمایی»، آیتم
     * فعال شارپ می‌ماند و بقیه‌ی آیتم‌ها بلور می‌شوند — همان چیزی که از این
     * صحنه انتظار می‌رفت و قبلاً فقط با تیره‌شدن ساده انجام می‌شد.
     */
    if (!focus && scene.kind === 'spatial' && this.focusSpot) {
      const data = normalizeSpatial(scene.spatial);
      focus = {
        x: 0.5,
        y: 0.5,
        radius: 0.32,
        strength: Math.min(0.7, Math.max(0.2, 0.2 + data.focusDim * 0.45)),
        mode: 'blur',
        follow: 'auto',
      };
    }
    if (!focus || focus.strength <= 0.001) return;
    // ورود نرم: فوکس با شروع صحنه کم‌کم پر می‌شود
    const appear = this.ease(clamp(local / 0.6)) * this.ease(clamp((duration - local) / 0.4));
    if (appear <= 0.01) return;
    const ctx = this.ctx;
    // ناحیه‌ی مؤثر: اگر صحنه هدف فعال داده باشد، فوکس روی همان می‌نشیند
    const target = focus.follow === 'auto' && this.focusSpot ? this.focusSpot : null;
    const cx = (target ? target.x : focus.x) * STAGE_W;
    const cy = (target ? target.y : focus.y) * STAGE_H;
    // ناحیه می‌تواند بیضی باشد: کارت‌های پهن و ردیف‌های فهرست با دایره پوشیده نمی‌شدند
    const rx = Math.max(
      40,
      target ? target.rx * STAGE_W : focus.radius * Math.min(STAGE_W, STAGE_H),
    );
    const ry = Math.max(
      30,
      target ? target.ry * STAGE_H : focus.radius * Math.min(STAGE_W, STAGE_H),
    );
    const inner = rx;
    // اگر بوم کمکی در دسترس نباشد (محیط بدون canvas دوم)، به همان تیره‌کردن
    // قبلی برمی‌گردیم تا صحنه بی‌فوکس نماند
    if (
      focus.mode === 'blur' &&
      this.blurOutside({
        cx,
        cy,
        rx,
        ry,
        strength: focus.strength * appear * alpha,
        full: Boolean(focus.full) && !target,
      })
    ) {
      return;
    }
    // حلقه‌ی بیرونی نزدیک‌تر تا محو شدن زودتر به شدت کامل برسد
    const outer = Math.max(inner + 260, Math.hypot(STAGE_W, STAGE_H) * 0.55);
    // روی تم تیره، محو شدن باید به نزدیک سیاه برود وگرنه دیده نمی‌شود
    const dimColor = pal.dark ? '#02050a' : '#0b1118';
    const strength = focus.strength * appear * alpha;
    const gradient = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    gradient.addColorStop(0, hexToRgba(dimColor, 0));
    gradient.addColorStop(0.3, hexToRgba(dimColor, strength * 0.35));
    gradient.addColorStop(0.62, hexToRgba(dimColor, strength * 0.85));
    gradient.addColorStop(1, hexToRgba(dimColor, strength));
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.restore();
  }

  /**
   * بوم کمکی برای لایه‌های بلور. در مرورگر با `document` ساخته می‌شود؛ در
   * محیط تست می‌توان `globalThis.__scratchCanvas` را گذاشت تا همان کار را کند.
   */
  private scratch(index: number, width: number, height: number): HTMLCanvasElement | null {
    const cached = this.blurScratch[index];
    if (cached && cached.width === width && cached.height === height) return cached;
    const factory =
      (globalThis as unknown as { __scratchCanvas?: (w: number, h: number) => HTMLCanvasElement })
        .__scratchCanvas;
    const doc = (globalThis as unknown as { document?: Document }).document;
    let made: HTMLCanvasElement | null = null;
    if (factory) made = factory(width, height);
    else if (doc && typeof doc.createElement === 'function') made = doc.createElement('canvas');
    if (!made) return null;
    made.width = width;
    made.height = height;
    this.blurScratch[index] = made;
    return made;
  }

  /**
   * «محو» به‌صورت بلور واقعی (۱٫۹۴٫۰).
   *
   * همه‌ی بوم بلور می‌شود و بعد نسخه‌ی شارپ فقط داخل بیضی فوکس روی آن می‌نشیند؛
   * لبه‌ی هر دو لایه با گرادیان نرم پوشیده می‌شود تا مرز دیده نشود. هرچه شدت
   * بیشتر باشد، بلور عمیق‌تر است.
   */
  private blurOutside(area: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    strength: number;
    /** بدون ناحیه‌ی شارپ: کل بوم تار می‌شود */
    full?: boolean;
    /** شکلِ ناحیه‌ی تیز؛ `rect` = مستطیلِ گرد با لبه‌ی دقیق (۲٫۰٫۵۶) */
    shape?: 'ellipse' | 'rect';
    /** Exact transformed outline for Scene Director; logical scene coordinates. */
    polygon?: Array<{ x: number; y: number }>;
  }): boolean {
    const strength = clamp(area.strength);
    if (strength <= 0.01) return true;
    const canvas = this.canvas;
    const ctx = this.ctx;
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) return false;
    const sharp = this.scratch(0, width, height);
    const blur = this.scratch(1, width, height);
    if (!sharp || !blur) return false;
    const sharpCtx = sharp.getContext('2d');
    const blurCtx = blur.getContext('2d');
    if (!sharpCtx || !blurCtx) return false;

    // نسخه‌ی دست‌نخورده (برای وصلت شارپ بعد از بلور شدن بوم)
    sharpCtx.setTransform(1, 0, 0, 1, 0, 0);
    sharpCtx.globalCompositeOperation = 'source-over';
    sharpCtx.clearRect(0, 0, width, height);
    sharpCtx.drawImage(canvas, 0, 0);

    // بلور: کوچک‌کردن پله‌ای و برگرداندن؛ روی هر دو بوم مرورگر و canvas نود کار می‌کند
    const factors = strength > 0.5 ? [0.22, 0.1] : [0.22];
    let source: HTMLCanvasElement = sharp;
    factors.forEach((factor, index) => {
      const tmpWidth = Math.max(8, Math.round(width * factor));
      const tmpHeight = Math.max(8, Math.round(height * factor));
      const tmp = this.scratch(2 + index, tmpWidth, tmpHeight);
      const tmpCtx = tmp?.getContext('2d') ?? null;
      if (!tmp || !tmpCtx) return;
      tmpCtx.setTransform(1, 0, 0, 1, 0, 0);
      tmpCtx.globalCompositeOperation = 'source-over';
      tmpCtx.imageSmoothingEnabled = true;
      tmpCtx.clearRect(0, 0, tmpWidth, tmpHeight);
      tmpCtx.drawImage(source, 0, 0, source.width, source.height, 0, 0, tmpWidth, tmpHeight);
      source = tmp;
    });
    blurCtx.setTransform(1, 0, 0, 1, 0, 0);
    blurCtx.globalCompositeOperation = 'source-over';
    blurCtx.imageSmoothingEnabled = true;
    blurCtx.clearRect(0, 0, width, height);
    blurCtx.drawImage(source, 0, 0, source.width, source.height, 0, 0, width, height);

    // مرکز و شعاع ناحیه در مختصات پیکسل بوم
    const m = ctx.getTransform();
    const devX = m.a * area.cx + m.e;
    const devY = m.d * area.cy + m.f;
    const devRX = Math.max(12, m.a * area.rx);
    const devRY = Math.max(10, m.d * area.ry);
    const squash = Math.max(0.05, devRY / devRX);
    const polygon = area.polygon?.map((point) => ({
      x: m.a * point.x + m.c * point.y + m.e,
      y: m.b * point.x + m.d * point.y + m.f,
    }));

    // ماسک بیضوی بلور: مرکز شفاف (ناحیه‌ی فوکس) و بیرون مات، با لبه‌ی نرم.
    // با یک مقیاس عمودی، گرادیان دایره‌ای به بیضی تبدیل می‌شود.
    const isRect = area.shape === 'rect';
    /** مسیرِ مستطیلِ گرد در مختصاتِ پیکسلِ بوم (بدونِ ترانسفورم) */
    const rectPath = (target: CanvasRenderingContext2D): void => {
      const x = devX - devRX;
      const y = devY - devRY;
      const w = devRX * 2;
      const h = devRY * 2;
      const radius = Math.max(0, Math.min(38, Math.min(w, h) / 2));
      target.beginPath();
      target.moveTo(x + radius, y);
      target.lineTo(x + w - radius, y);
      target.quadraticCurveTo(x + w, y, x + w, y + radius);
      target.lineTo(x + w, y + h - radius);
      target.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      target.lineTo(x + radius, y + h);
      target.quadraticCurveTo(x, y + h, x, y + h - radius);
      target.lineTo(x, y + radius);
      target.quadraticCurveTo(x, y, x + radius, y);
      target.closePath();
    };
    const focusPath = (target: CanvasRenderingContext2D): void => {
      if (!polygon?.length) {
        rectPath(target);
        return;
      }
      target.beginPath();
      polygon.forEach((point, index) => {
        if (index === 0) target.moveTo(point.x, point.y);
        else target.lineTo(point.x, point.y);
      });
      target.closePath();
    };
    const maskFor = (target: CanvasRenderingContext2D, inside: boolean): void => {
      /**
       * مستطیل (۲٫۰٫۵۶): لبه‌ی دقیق، بدونِ گرادیان. `inside` = ناحیه را نگه دار،
       * `!inside` = ناحیه را از لایه‌ی بلور پاک کن تا تصویرِ تیزِ زیرش دیده شود.
       */
      if (isRect || polygon?.length) {
        target.save();
        target.setTransform(1, 0, 0, 1, 0, 0);
        target.globalCompositeOperation = inside ? 'destination-in' : 'destination-out';
        focusPath(target);
        target.fillStyle = '#000';
        target.fill();
        target.restore();
        return;
      }
      target.save();
      target.globalCompositeOperation = 'destination-in';
      target.translate(devX, devY);
      target.scale(1, squash);
      const gradient = target.createRadialGradient(0, 0, 0, 0, 0, devRX * 1.2);
      gradient.addColorStop(0, inside ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
      gradient.addColorStop(0.8, inside ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
      gradient.addColorStop(1, inside ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)');
      target.fillStyle = gradient;
      // پوشش کل بوم در همین فضای مقیاس‌شده (وگرنه فقط نوار میانی ماسک می‌خورد)
      const left = -devX - 8;
      const top = -devY / squash - 8;
      target.fillRect(left, top, width - devX - left + 8, (height - devY) / squash - top + 8);
      target.restore();
      target.globalCompositeOperation = 'source-over';
    };
    if (area.full) {
      // بلور کامل: هیچ ناحیه‌ی شارپی نمی‌ماند (پس‌زمینه‌ی المان‌های رویدادی).
      // عمداً با آلفای کامل کشیده می‌شود تا متن اصلی از زیر بلور «سایه» نزند.
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(blur, 0, 0);
      ctx.restore();
      return true;
    }
    maskFor(blurCtx, false);
    // نوار سرصفحه (عنوان و زیرعنوان صحنه) شارپ می‌ماند؛ وگرنه عنوان هم تار
    // می‌شد و صحنه بی‌سر می‌ماند. لبه‌ی پایین نوار با گرادیان نرم محو می‌شود.
    const bandBottom = m.d * 236 + m.f;
    if (bandBottom > 0) {
      const band = ctx.createLinearGradient(0, Math.max(0, bandBottom - 26), 0, bandBottom);
      band.addColorStop(0, 'rgba(0,0,0,1)');
      band.addColorStop(1, 'rgba(0,0,0,0)');
      blurCtx.globalCompositeOperation = 'destination-out';
      blurCtx.fillStyle = band;
      blurCtx.fillRect(0, 0, width, bandBottom);
      blurCtx.globalCompositeOperation = 'source-over';
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const outerAlpha = ctx.globalAlpha;
    ctx.globalAlpha = outerAlpha * strength;
    ctx.drawImage(blur, 0, 0);
    // لایه‌ی شارپ کامل روی ناحیه می‌نشیند (نه با شدت محو)، وگرنه همان‌جا هم
    // نیمه‌تار می‌ماند
    ctx.globalAlpha = outerAlpha;

    // لایه‌ی شارپ روی همان ناحیه با لبه‌ی نرم
    const sharpLayer = this.scratch(4, width, height);
    const sharpLayerCtx = sharpLayer?.getContext('2d') ?? null;
    if (sharpLayer && sharpLayerCtx) {
      sharpLayerCtx.setTransform(1, 0, 0, 1, 0, 0);
      sharpLayerCtx.globalCompositeOperation = 'source-over';
      sharpLayerCtx.clearRect(0, 0, width, height);
      sharpLayerCtx.drawImage(sharp, 0, 0);
      maskFor(sharpLayerCtx, true);
      ctx.drawImage(sharpLayer, 0, 0);
    }
    ctx.restore();
    return true;
  }

  /**
   * عبارتِ هایلایتِ همین فریم: اگر چیدمانِ زوم یک هایلایتِ زمان‌بندی‌شده داشته
   * باشد، همان اولویت دارد (۲٫۰٫۵۹) — وگرنه عبارتِ خودِ صحنه.
   */
  private highlightPhrase(scene: Scene): string {
    const cue = this.zoomHighlight;
    if (cue) return cue.phrase;
    return scene.highlightPhrase ?? '';
  }

  /** پیشرفتِ رنگ‌گرفتنِ هایلایت؛ در حالتِ نشانهٔ زمانی از خودِ نشانه می‌آید */
  private highlightSweep(fallback: number): number {
    return this.zoomHighlight ? this.zoomHighlight.progress : fallback;
  }

  /**
   * پیش‌نمایش یک ویجت برای پنل «المان‌ها" (۱٫۹۴٫۰).
   *
   * همان تابع رسم خود صحنه استفاده می‌شود تا پیش‌نمایش دقیقاً همان چیزی باشد
   * که بعد از افزودن روی صحنه دیده می‌شود — با همان انیمیشن و پیش‌فرض‌ها.
   */
  drawWidgetPreview(widget: Widget, project: Project, progress = 1): void {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (!width || !height) return;
    const accent = project.accent || themeSpec(project.theme).accent;
    const pal = buildPalette(project.theme, accent);
    this.motion = normalizeMotion(project.motion ?? null);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const back = ctx.createLinearGradient(0, 0, width, height);
    back.addColorStop(0, pal.bgFrom);
    back.addColorStop(1, pal.bgTo);
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, width, height);
    const boxW = 700;
    const boxH = 388;
    const k = Math.min(width / boxW, height / boxH);
    ctx.setTransform(k, 0, 0, k, (width - boxW * k) / 2, (height - boxH * k) / 2);
    const t = Math.max(0.05, Math.min(1, progress));
    const appear = this.ease(t);
    this.drawBoardWidget(widget, 18, 14, boxW - 36, boxH - 28, appear, 0, false, pal, accent);
    ctx.restore();
  }

  /**
   * پیش‌نمایش یک المان رویدادی برای پنل «المان‌ها» (۱٫۹۵٫۰).
   * همان تابع رسم صحنه استفاده می‌شود؛ فقط پس‌زمینه ساده است تا خود المان دیده شود.
   */
  drawOverlayPreview(overlay: OverlayItem, project: Project, progress = 1): void {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (!width || !height) return;
    const accent = project.accent || themeSpec(project.theme).accent;
    const pal = buildPalette( project.theme, accent);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const back = ctx.createLinearGradient(0, 0, width, height);
    back.addColorStop(0, pal.bgFrom);
    back.addColorStop(1, pal.bgTo);
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, width, height);
    // قاب پیش‌نمایش پنجره‌ای از همان استیج است، فقط بزرگ‌تر؛ پس مختصات المان
    // (کسری از ۱۶۰۰×۹۰۰) بدون تغییر کار می‌کند.
    const zoom = 1.65;
    const k = Math.min(width / (STAGE_W / zoom), height / (STAGE_H / zoom));
    ctx.setTransform(
      k,
      0,
      0,
      k,
      width / 2 - (STAGE_W / 2) * k,
      height / 2 - (STAGE_H / 2) * k,
    );
    const item: OverlayItem = {
      ...overlay,
      // در پیش‌نمایش، المان وسط کادر می‌نشیند
      x: 0.5,
      y: 0.5,
    };
    this.drawOverlayItem(item, this.ease(Math.max(0.05, Math.min(1, progress))), pal, accent);
    ctx.restore();
  }

  /** نوارهای بالای قاب: برند، عنوان پروژه، شماره‌ی صحنه و ساعت */
  private drawChromeTop(
    project: Project,
    spans: SceneSpan[],
    index: number,
    time: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.92;

    drawText(ctx, project.brand, STAGE_W - 104, 74, {
      size: 16,
      weight: 700,
      color: this.mapInk(pal, 'strong'),
      align: 'right',
    });
    drawText(ctx, project.title, STAGE_W - 104, 98, {
      size: 13,
      weight: 500,
      color: this.mapInk(pal, 'faint'),
      align: 'right',
      maxWidth: 460,
    });

    const total = spans.length;
    drawText(ctx, `${toFa(index + 1)} / ${toFa(total)}`, 104, 74, {
      size: 15,
      weight: 600,
      color: this.mapInk(pal, 'dim'),
      align: 'left',
      rtl: false,
    });
    drawText(ctx, formatClock(time), 104, 98, {
      size: 13,
      weight: 500,
      color: this.mapInk(pal, 'faint'),
      align: 'left',
      rtl: false,
    });
    // نقطه‌ی زنده
    ctx.beginPath();
    ctx.arc(72, 70, 4, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();
  }

  /** نوار پایین قاب: امضای برند (اگر روشن باشد) */
  private drawChromeBottom(project: Project, pal: Palette): void {
    if (!project.watermark) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.92;
    drawText(ctx, 'ساخته‌شده با پریزنتیشن استودیو', 104, STAGE_H - 24, {
      size: 11,
      weight: 500,
      color: pal.inkFaint,
      align: 'left',
    });
    ctx.restore();
  }

  private drawCaptions(
    project: Project,
    scene: Scene,
    local: number,
    pal: Palette,
    accent: string,
  ): void {
    // اعراب فقط برای موتور صدا است؛ روی صحنه و زیرنویس نمایش داده نمی‌شود
    // نریشنِ خاموشِ صحنه (۲٫۰٫۵۷) هیچ زیرنویسی هم نمی‌آورد
    const captionSource = scene.narrationOff ? '' : stripDiacritics(scene.narration ?? '');
    const sentences = captionSource
      ? captionSource
          .split(/(?<=[.!؟?])\s+|\n+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (!sentences.length) return;

    const totalChars = sentences.reduce((sum, s) => sum + s.length, 0) || 1;
    const sceneTime = clamp(local - 0.45, 0, Math.max(0.001, scene.duration - 0.75));
    const sceneShare = sceneTime / Math.max(0.001, scene.duration - 0.95);
    // اگر صدا در جریان است، جای واقعیِ خواندن را از خودش بگیر؛ وگرنه تخمین زمانی
    const target =
      this.speechRatio === null ? clamp(sceneShare) * totalChars : clamp(this.speechRatio) * totalChars;

    let acc = 0;
    let current = sentences[0];
    let charsBefore = 0;
    for (const sentence of sentences) {
      if (target <= acc + sentence.length) {
        charsBefore = acc;
        current = sentence;
        break;
      }
      acc += sentence.length;
      current = sentence;
      charsBefore = acc;
    }
    // کلمه‌ی در حال خوانده‌شدن (تخمینی، بر پایه‌ی سهم حروف از جمله)
    const spokenChars = (current ? clamp((target - charsBefore) / Math.max(1, current.length)) : 0) *
      Math.max(0, current.length);
    let currentWord = '';
    let wordProgress = 0;
    /**
     * پس از تمام‌شدن خواندن، دیگر هیچ واژه‌ای هایلایت نمی‌شود (۱٫۹۳٫۰).
     * قبلاً آخرین واژه تا پایان صحنه رنگ لهجه می‌گرفت و کاربر فکر می‌کرد
     * متن هنوز کلمه‌به‌کلمه خوانده می‌شود.
     */
    const readFinished =
      this.speechRatio !== null
        ? this.speechRatio >= 0.997
        : sceneShare >= 1;
    if (project.narration.captionHighlight !== false && !readFinished) {
      const words = current.split(/\s+/).filter(Boolean);
      let from = 0;
      for (const word of words) {
        const to = from + word.length;
        if (spokenChars <= to || word === words[words.length - 1]) {
          currentWord = word;
          wordProgress = clamp((spokenChars - from) / Math.max(1, word.length));
          break;
        }
        from = to + 1;
      }
    }

    const appear = this.ease((local - 0.5) / 0.4) * this.ease((scene.duration - local) / 0.4);
    if (appear <= 0.01) return;

    const ctx = this.ctx;
    const { width, size, lineHeight, maxLines } = this.captionBox;
    const x = (STAGE_W - width) / 2;
    // زیرنویس رنگی و ایموجی: خاموش = همان رندر قبلی (بدون هیچ تغییری)
    const captionStyle = normalizeCaptionStyle(project.caption);
    const shownSentence = captionDisplayText(current, captionStyle);
    const wordColors = captionStyle.colorize
      ? captionWordColors(shownSentence, captionStyle)
      : null;
    const lines = layoutRichText(
      ctx,
      shownSentence,
      currentWord,
      width - 92,
      size,
      500,
      wordColors ? (_word, index) => wordColors[index] ?? null : undefined,
    );
    const shown = lines.slice(0, maxLines);
    const height = 34 + shown.length * (lineHeight + 6);
    const bottom = STAGE_H - 116;

    ctx.save();
    ctx.globalAlpha *= appear;
    // نوار زیرنویس از پایینِ خودش بزرگ‌تر می‌شود تا از کادر بیرون نزند
    ctx.translate(STAGE_W / 2, bottom);
    ctx.scale(this.uiScale, this.uiScale);
    ctx.translate(-STAGE_W / 2, -bottom);
    drawPill(
      ctx,
      x,
      bottom - height,
      width,
      height,
      pal.panelStrong,
      pal.border,
      16,
    );
    ctx.fillStyle = accent;
    rr(ctx, x + width - 6, bottom - height + 16, 3, height - 32, 2);
    ctx.fill();

    const cursor = bottom - height + 22;
    // روی پوسته‌های روشن/پاستیلی، رنگ لهجه‌ی روشن در زیرنویس محو می‌شود؛
    // فقط برای متن، تیره‌ترش می‌کنیم تا خوانا بماند (نوار کنار دست‌نخورده).
    const accentText = readableOn(pal.dark ? pal.bgTo : '#ffffff', accent, 3);
    /**
     * استایلِ مستقلِ کادرِ زیرنویس (۲٫۱۵٫۰): هم اندازه/رنگ/وزنِ متن، هم نوارِ
     * هایلایتِ خودش. ناحیهٔ کلیک هم ثبت می‌شود تا زیرنویس روی بوم انتخاب شود.
     */
    const captionStylePart = partStyleOf(scene.partStyle, 'caption');
    const captionSize = Math.round(size * (captionStylePart.scale ?? 1));
    const captionWeight = captionStylePart.weight ?? 500;
    const captionColor = captionStylePart.color || pal.ink;
    const captionBand = this.fxPose(scene, 'caption', local).band;
    if (captionBand) {
      this.drawParagraphBand(
        captionBand,
        {
          value: shownSentence,
          x: x + width - 40,
          y: cursor,
          size: captionSize,
          weight: captionWeight,
          maxWidth: width - 92,
          lineHeight,
          maxLines,
        },
        accent,
      );
    }
    this.markHit('caption', x, bottom - height, width, height);
    // از ۱٫۹۲٫۰: واژه‌ی خوانده‌شده فقط رنگ می‌گیرد؛ زیرخط برداشته شد.
    drawRichParagraph(ctx, shown, x + width - 40, cursor, {
      size: captionSize,
      weight: captionWeight,
      color: captionColor,
      accent: accentText,
      lineHeight,
      sweep: wordProgress,
      maxLines,
      underline: captionStyle.underline === true,
    });
    ctx.restore();
  }

  private drawProgress(
    spans: SceneSpan[],
    index: number,
    local: number,
    pal: Palette,
    accent: string,
  ): void {
    const ctx = this.ctx;
    const total = Math.max(0.001, spans[spans.length - 1].end);
    const elapsed = spans[index].start + local;
    const ratio = clamp(elapsed / total);
    ctx.save();
    ctx.fillStyle = hexToRgba(pal.ink, 0.1);
    ctx.fillRect(0, STAGE_H - 4, STAGE_W, 4);
    const grad = ctx.createLinearGradient(0, 0, STAGE_W, 0);
    grad.addColorStop(0, hexToRgba(accent, 0.3));
    grad.addColorStop(1, accent);
    ctx.fillStyle = grad;
    ctx.fillRect(STAGE_W * (1 - ratio), STAGE_H - 4, STAGE_W * ratio, 4);
    ctx.restore();
  }
}

/**
 * عددِ میانیِ شمارش. `fromFactor` کسرِ شروع است: صفر = افزایشی (از صفر تا
 * عدد) و مثلاً ۱٫۷۵ = کاهشی (از ۱۷۵٪ عدد تا خودِ عدد) — ۲٫۱٫۳.
 */
/** بزرگیِ هر آیتم روی صحنه؛ دستگیره‌های کادرِ انتخاب همین را عوض می‌کنند (۲٫۱٫۳) */
function sceneItemScale(scene: Scene, index: number): number {
  const raw = scene.itemScale?.[index];
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return Math.min(3, Math.max(0.3, num));
}

function animateStatValue(
  raw: string,
  target: number,
  appear: number,
  fromFactor = 0,
): string {
  if (!Number.isFinite(target) || target === 0) return raw;
  const eased = appear;
  const suffix = raw.replace(/[۰-۹0-9٬.,٫]/g, '').trim();
  const decimals = (raw.match(/٫|\.(?=\d)/g) ?? []).length ? 1 : 0;
  const start = target * fromFactor;
  const value = start + (target - start) * eased;
  const rounded =
    decimals > 0 ? value.toFixed(1).replace('.', '٫') : Math.round(value).toString();
  const grouped = rounded.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return `${toFa(grouped)}${suffix ? ` ${suffix}` : ''}`;
}

export type { ProvinceData };
