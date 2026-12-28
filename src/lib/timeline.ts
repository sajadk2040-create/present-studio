import { normalizeAspect } from './aspect';
import { normalizeCaptionStyle } from './caption';
import { normalizeBeats } from './beats';
import { normalizePunch } from './punch';
import { normalizeStatFlow, normalizeStatParts } from './cardParts';
import { normalizeZoomFlow } from './zoomFlow';
import { sanitizeCityPoints } from './mapEdit';

import type {
  NarrationSettings,
  BulletsScene,
  ChartScene,
  FocusScene,
  GalleryScene,
  HighlightScene,
  MapScene,
  MediaItem,
  Project,
  QuoteScene,
  ReportScene,
  BoardScene,
  WidgetKind,
  SocialScene,
  TrailScene,
  Scene,
  SceneSpan,
  StatsScene,
  StatItem,
  StopAnim,
  StopExitAnim,
  TableData,
  TableScene,
  NewspaperScene,
  ClipScene,
  SpatialScene,
  TitleScene,
  TravelMode,
  GalleryLayoutData,
  OrgScene,
  Marker,
} from '../types';
import { makeOrgNode, normalizeOrg } from './org';
import { normalizeCardChoreo } from './cardChoreo';
import { compactCardBuilder, normalizeCardBuilder, normalizeCardTemplates } from './cardMotion';
import { normalizeCardDirector } from './sceneDirector';
import { normalizeBulletScene } from './bulletCollections';
import { migrateLegacyCardTheme } from './projectTheme';
import { normalizeChoreo, normalizeSceneAnim } from './anim';
import {
  ITEM_TIMING_MAX,
  normalizeItemAnim,
  normalizeItemDuration,
  normalizeItemExit,
  normalizeItemLock,
  normalizeItemOffset,
  normalizeItemTiming,
  normalizeLayerTiming,
} from './layers';
import { normalizeLayoutDefaults, normalizeLayoutPresets } from './layoutPresets';
import { normalizeLayoutState } from './layoutGrid';
import { CITIES, CITY_MAP } from '../data/cities';
import { haversineKm } from './geo';
import { isThemeId } from './themes';
import { normalizeMarker } from './marker';
import { defaultNewspaper, DEFAULT_NEWSPAPER_SHOTS, normalizeNewspaper } from './newspaper';
import { DEFAULT_CLIP, normalizeClip } from './clip';
import { DEFAULT_SPATIAL, normalizeSpatial } from './spatial';
import { normalizeTypeStyle } from './typography';
import { normalizeItemKit } from './animKit';
import { normalizeFxMap } from './fxStack';
import { normalizePartStyleMap } from './partStyle';
import { normalizeMediaStyle } from './mediaStyle';
import { normalizeChartKind, normalizeTrend } from './infographic';
import { DEFAULT_SOCIAL, normalizeSocial } from './social';
import { DEFAULT_TRAIL, normalizeTrail } from './trail';
import { DEFAULT_REPORT, normalizeReport } from './report';
import { normalizeWidgets, widgetDemo } from './widgets';
import { normalizeOverlays } from './overlays';
import { hasLayout, hasLocks, normalizeSceneLayout } from './layout';
import { normalizeRegion, normalizeRegionStyle } from './region';
import {
  normalizeCardTour,
  normalizeCardZoom,
  normalizeFocus,
  normalizeMotion,
  normalizeScroll,
} from './motion';

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFa(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function faNumber(value: number, digits = 0): string {
  const rounded = Number.isFinite(value) ? value : 0;
  const fixed = rounded.toFixed(digits);
  const [intPart, decimalPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return toFa(decimalPart ? `${grouped}.${decimalPart}` : grouped);
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${toFa(String(m).padStart(2, '0'))}:${toFa(String(s).padStart(2, '0'))}`;
}

export function parseFaNumber(text: string): number {
  const normalized = String(text)
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٬,\s]/g, '')
    .replace(/٫/g, '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

/** تقسیم متن نریشن به جمله‌های کوتاه؛ موتور گفتار مرورگر جمله‌های بلند را ناقص می‌خواند. */
export function splitSentences(text: string): string[] {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean
    .split(/(?<=[.!؟?؛;:])\s+|\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    if (part.length <= 170) {
      out.push(part);
      continue;
    }
    const chunks = part.split(/(?<=،)\s+/);
    let buffer = '';
    for (const chunk of chunks) {
      if ((buffer + ' ' + chunk).trim().length > 150) {
        if (buffer.trim()) out.push(buffer.trim());
        buffer = chunk;
      } else {
        buffer = `${buffer} ${chunk}`.trim();
      }
    }
    if (buffer.trim()) out.push(buffer.trim());
  }
  return out;
}

/** تخمین مدت خواندن متن با سرعت گفتار */
export function estimateSpeechSeconds(text: string, rate = 1): number {
  const sentences = splitSentences(text);
  if (!sentences.length) return 0;
  const chars = sentences.reduce((sum, s) => sum + s.length, 0);
  const base = chars / (13.2 * Math.max(0.5, rate));
  return base + sentences.length * 0.28;
}

export function autoDuration(text: string, rate = 1): number {
  const speech = estimateSpeechSeconds(text, rate);
  if (speech <= 0) return 4;
  return Math.max(4, Math.ceil((speech + 1.6) * 2) / 2);
}

/**
 * پروژه‌ای که یکی از صحنه‌هایش با نسخه‌ی جایگزین عوض شده (از ۱٫۹۹٫۹).
 * برای پیش‌نمایش زنده‌ی الگوی چیدمان روی بوم: بدون دست‌زدن به state پروژه،
 * فقط همان یک صحنه با آرایش الگو کشیده می‌شود.
 */
export function withSceneOverride(project: Project, scene: Scene | null | undefined): Project {
  if (!scene) return project;
  if (!project.scenes.some((entry) => entry.id === scene.id)) return project;
  return {
    ...project,
    scenes: project.scenes.map((entry) => (entry.id === scene.id ? scene : entry)),
  };
}

export function sceneSpans(project: Project): SceneSpan[] {
  let cursor = 0;
  return project.scenes.map((scene, index) => {
    const duration = Math.max(0.8, scene.duration || 4);
    const span: SceneSpan = {
      scene,
      index,
      start: cursor,
      end: cursor + duration,
      duration,
    };
    cursor += duration;
    return span;
  });
}

export function totalDuration(spans: SceneSpan[]): number {
  return spans.length ? spans[spans.length - 1].end : 0;
}

export function spanIndexAt(spans: SceneSpan[], time: number): number {
  if (!spans.length) return 0;
  const t = Math.max(0, time);
  for (let i = 0; i < spans.length; i += 1) {
    if (t < spans[i].end) return i;
  }
  return spans.length - 1;
}

export const TRAVEL_LABEL: Record<TravelMode, string> = {
  road: 'جاده‌ای',
  rail: 'ریلی',
  air: 'هوایی',
};

export const TRAVEL_SPEED: Record<TravelMode, number> = {
  road: 82,
  rail: 105,
  air: 720,
};

export function travelEstimate(km: number, mode: TravelMode): string {
  const hours = km / TRAVEL_SPEED[mode];
  if (mode === 'air') {
    const totalMinutes = Math.round(hours * 60 + 55); // احتساب زمان فرودگاه
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h ? `${faNumber(h)} ساعت و ` : ''}${faNumber(m)} دقیقه`;
  }
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h ? `${faNumber(h)} ساعت و ` : ''}${faNumber(m)} دقیقه`;
}

export interface MapFacts {
  fromName: string;
  toName: string;
  km: number;
  time: string;
  mode: TravelMode;
}

export function mapFacts(scene: MapScene, routeKm?: number): MapFacts {
  const from = CITY_MAP[scene.map.from] ?? CITIES[0];
  const to = CITY_MAP[scene.map.to] ?? CITIES[1];
  // اگر هندسه‌ی واقعی مسیر موجود باشد، مسافت جاده ملاک است
  const km = routeKm && routeKm > 0 ? routeKm : haversineKm(from, to);
  return {
    fromName: from.name,
    toName: to.name,
    km,
    time: travelEstimate(km, scene.map.mode),
    mode: scene.map.mode,
  };
}

export function newId(prefix = 's'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export const DEFAULT_SCENE_TEMPLATES = {
  title(): TitleScene {
    return {
      id: newId('title'),
      kind: 'title',
      title: 'عنوان صحنه',
      subtitle: 'زیرعنوان کوتاه',
      kicker: 'گزارش',
      narration: '',
      duration: 5,
      autoDuration: false,
    };
  },
  map(): MapScene {
    return {
      id: newId('map'),
      kind: 'map',
      title: 'مسیر جدید',
      subtitle: 'از مبدأ تا مقصد',
      narration: '',
      duration: 9,
      autoDuration: false,
      map: {
        // شهر پیش‌فرض (از ۱٫۹۸٫۰): شیراز؛ مسیر پیشنهادی هم از شیراز به تهران است
        from: 'shiraz',
        to: 'tehran',
        arc: 0.1,
        mode: 'road',
        showProvinces: true,
        showFullRoute: true,
        zoomBias: 0,
        routeMode: 'real',
        follow: 'route',
        speed: 1,
      },
    };
  },
  focus(): FocusScene {
    return {
      id: newId('focus'),
      kind: 'focus',
      title: 'زوم روی محله',
      subtitle: 'محدوده و نقطه‌ی هدف',
      narration: '',
      duration: 9,
      autoDuration: false,
      focus: {
        cityId: 'shiraz',
        areaLabel: 'محله‌ی تحویلی',
        targetLabel: 'مدرسه‌ی نمونه',
        target: null,
        toPoint: null,
        toLabel: '',
        routeSpeed: 1,
        zoomSpeed: 1,
        /* پیش‌فرض از ۲٫۰٫۴۳ روشن است: با تغییرِ سرعت، طولِ صحنه هم می‌آید */
        paceDuration: true,
        routeColor: '',
        routeGeometry: 'real',
        routeView: 'street',
        routeWidth: 1,
        routeArrow: true,
        routeRoundTrip: false,
        routeStops: [],
        waypoints: [],
        zoom: 0.72,
        showArea: true,
        street: true,
      },
    };
  },
  highlight(): HighlightScene {
    return {
      id: newId('highlight'),
      kind: 'highlight',
      title: 'نکته‌ی مهم',
      subtitle: '',
      narration: '',
      duration: 8,
      autoDuration: false,
      highlight: {
        text: 'در سه ماه گذشته، میانگین زمان تحویل در این مسیر به کمتر از دو روز رسیده است.',
        phrase: 'کمتر از دو روز',
        mediaId: null,
        motion: 'zoom-in',
        tilt: 0.18,
        intensity: 0.7,
      },
    };
  },
  gallery(): GalleryScene {
    return {
      id: newId('gallery'),
      kind: 'gallery',
      title: 'آلبوم تصاویر',
      subtitle: 'چند قاب از عملیات',
      narration: '',
      duration: 10,
      autoDuration: false,
      gallery: {
        mediaIds: [],
        layout: 'split',
        motion: 'kenburns',
        beat: 2.4,
      },
    };
  },
  /** چارت سازمانی نمونه (از ۱٫۸۱٫۰) */
  org(): OrgScene {
    const root = makeOrgNode('مدیریت', null);
    const a = makeOrgNode('معاونت فنی', root.id);
    const b = makeOrgNode('معاونت اجرایی', root.id);
    const c = makeOrgNode('واحد GIS', a.id);
    return {
      id: newId('org'),
      kind: 'org',
      title: 'چارت سازمانی',
      subtitle: 'ساختار تیم و مسئولیت‌ها',
      narration: '',
      duration: 9,
      autoDuration: false,
      org: {
        nodes: [root, a, b, c],
        direction: 'vertical',
        links: true,
        beat: 1.1,
        boxW: 0.22,
        boxH: 0.24,
        manual: false,
        exit: false,
      },
    };
  },

  chart(): ChartScene {
    return {
      id: newId('chart'),
      kind: 'chart',
      title: 'نمودار سهم شیوه‌ها',
      subtitle: 'سهم هر شیوه از حمل بار',
      narration: '',
      duration: 8,
      autoDuration: false,
      chart: {
        chartType: 'bar',
        unit: '٪',
        showValues: true,
        items: [
          { label: 'جاده', value: '۵۸' },
          { label: 'ریل', value: '۲۷' },
          { label: 'هوا', value: '۹' },
          { label: 'دریا', value: '۶' },
        ],
      },
    };
  },
  newspaper(): NewspaperScene {
    return {
      id: newId('newspaper'),
      kind: 'newspaper',
      title: 'کریدور شرق رکورد زد',
      subtitle: 'گزارش ویژه از حمل‌ونقل جاده‌ای آذر',
      narration: '',
      duration: 16,
      autoDuration: false,
      newspaper: {
        ...defaultNewspaper(),
        shots: DEFAULT_NEWSPAPER_SHOTS.map((shot) => ({ ...shot })),
      },
    };
  },
  spatial(): SpatialScene {
    return {
      id: newId('spatial'),
      kind: 'spatial',
      title: 'شبکه‌ی لجستیک در یک نگاه',
      subtitle: 'پنج عددی که کل مسیر را نشان می‌دهد',
      narration: '',
      duration: 12,
      autoDuration: false,
      spatial: normalizeSpatial({
        ...DEFAULT_SPATIAL,
        items: DEFAULT_SPATIAL.items.map((item) => ({ ...item })),
      }),
    };
  },
  clip(): ClipScene {
    return {
      id: newId('clip'),
      kind: 'clip',
      title: 'شهردار شیراز: شهر در حال تغییر است',
      subtitle: 'گفت‌وگوی خبری درباره‌ی حمل‌ونقل عمومی',
      narration: '',
      duration: 14,
      autoDuration: false,
      clip: { ...DEFAULT_CLIP, cues: DEFAULT_CLIP.cues.map((cue) => ({ ...cue })) },
    };
  },
  bullets(): BulletsScene {
    return {
      id: newId('bullets'),
      kind: 'bullets',
      title: 'نکته‌های کلیدی',
      subtitle: '',
      narration: '',
      duration: 7,
      autoDuration: false,
      bullets: ['نکته اول', 'نکته دوم', 'نکته سوم'],
    };
  },
  stats(): StatsScene {
    return {
      id: newId('stats'),
      kind: 'stats',
      title: 'شاخص‌های عملکرد',
      subtitle: '',
      narration: '',
      duration: 7,
      autoDuration: false,
      stats: [
        { label: 'شاخص اول', value: '۹۸٪', hint: 'رشد سالانه' },
        { label: 'شاخص دوم', value: '۱۲٬۴۰۰', hint: 'محموله' },
        { label: 'شاخص سوم', value: '۲٫۴', hint: 'روز' },
      ],
    };
  },
  quote(): QuoteScene {
    return {
      id: newId('quote'),
      kind: 'quote',
      title: 'جمع‌بندی',
      subtitle: '',
      narration: '',
      duration: 6,
      autoDuration: false,
      quote: 'نقل‌قول یا جمله‌ی پایانی اینجا قرار می‌گیرد.',
      author: 'نام گوینده',
    };
  },
  social(): SocialScene {
    return {
      id: newId('social'),
      kind: 'social',
      title: 'کارت شبکه‌ی اجتماعی',
      subtitle: '',
      narration: '',
      duration: 8,
      autoDuration: false,
      social: { ...DEFAULT_SOCIAL, hashtags: [...DEFAULT_SOCIAL.hashtags] },
    };
  },
  trail(): TrailScene {
    return {
      id: newId('trail'),
      kind: 'trail',
      title: 'مسیر پیش‌رونده',
      subtitle: '',
      narration: '',
      duration: 8,
      autoDuration: false,
      trail: {
        ...DEFAULT_TRAIL,
        points: DEFAULT_TRAIL.points.map((point) => ({ ...point })),
        labels: [],
        images: [],
      },
    };
  },
  table(): TableScene {
    return {
      id: newId('table'),
      kind: 'table',
      title: 'جدول داده',
      subtitle: 'مقایسه‌ی عددی چند مورد',
      narration: '',
      duration: 7,
      autoDuration: false,
      table: normalizeTable({
        columns: ['شاخص', 'این فصل', 'فصل قبل'],
        rows: [
          ['محموله', '۱۲٬۴۰۰', '۱۰٬۵۰۰'],
          ['تحویل به‌موقع', '۹۶٪', '۹۳٪'],
          ['زمان تحویل', '۲٫۳ روز', '۲٫۶ روز'],
        ],
        caption: 'منبع: سامانه‌ی عملیات · اعداد گرد شده‌اند',
        zebra: true,
      }),
    };
  },
  board(): BoardScene {
    return {
      id: newId('board'),
      kind: 'board',
      title: 'تخته‌ی داشبورد',
      subtitle: 'کارت‌های کنار هم؛ هر کدام یک لحظه فوکس می‌گیرد',
      narration: '',
      duration: 9,
      autoDuration: false,
      elements: ['bars', 'progress', 'kpi', 'gauge'].map((kind) => widgetDemo(kind as WidgetKind)),
      // پیش‌فرض تازه: کارت فعال تیز و بقیه بلور
      spotlight: {
        x: 0.5,
        y: 0.5,
        radius: 0.3,
        strength: 0.85,
        mode: 'blur',
        follow: 'auto',
      },
    };
  },

  report(): ReportScene {
    const data = normalizeReport(DEFAULT_REPORT);
    return {
      id: newId('report'),
      kind: 'report',
      title: 'کارهای گزارش',
      subtitle: 'بازه‌ی زمانی و پیشرفت کارها',
      narration: '',
      duration: 7,
      autoDuration: false,
      report: {
        ...data,
        start: { ...data.start },
        end: { ...data.end },
        items: data.items.map((item) => ({ ...item })),
      },
    };
  },
};

export function duplicateScene(scene: Scene): Scene {
  const copy = JSON.parse(JSON.stringify(scene)) as Scene;
  copy.id = newId(scene.kind);
  copy.title = `${scene.title} (کپی)`;
  return copy;
}

/** پر کردن مقادیر پیش‌فرض برای پروژه‌های قدیمی یا ناقص */
/**
 * پروژه‌ی ذخیره‌شده/وارد‌شده را سالم می‌کند.
 *
 * اصل مهم: این تابع نباید هیچ فیلدی را دور بریزد. نسخه‌های قبلی برای صحنه‌ی
 * نقشه یک «لیست سفید» داشتند و `fromPoint/toPoint/street/fromLabel/toLabel` را
 * حذف می‌کردند؛ نتیجه این بود که پس از هر بار تازه‌سازی صفحه، مسیر خیابانی به
 * قوس شماتیک تبدیل می‌شد و ویرایش‌های کاربر از بین می‌رفت. الان مقادیر پیش‌فرض
 * با داده‌ی ذخیره‌شده ادغام می‌شوند و فقط فیلدهای شناخته‌شده اعتبارسنجی می‌شوند.
 */
/** حرکت آلبوم: مقدار ناشناخته/قدیمی به کن‌برنز برمی‌گردد */
export const GALLERY_MOTIONS = ['kenburns', 'pan', 'still', 'parallax', 'tilt', 'punch'] as const;

export function normalizeGalleryMotion(value: unknown): (typeof GALLERY_MOTIONS)[number] {
  return typeof value === 'string' && (GALLERY_MOTIONS as readonly string[]).includes(value)
    ? (value as (typeof GALLERY_MOTIONS)[number])
    : 'kenburns';
}

/** چیدمان آزاد گالری: داده‌ی خراب یا قدیمی نباید رندر را بشکند */
export function normalizeFreeLayout(input: unknown): GalleryLayoutData | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Partial<GalleryLayoutData>;
  if (!raw.a) return null;
  const a = normalizeLayoutState(raw.a);
  if (!a.cells.length) return null;
  const b = raw.b ? normalizeLayoutState(raw.b) : null;
  const num = (value: unknown, fallback: number, min: number, max: number) =>
    Number.isFinite(Number(value)) ? Math.min(max, Math.max(min, Number(value))) : fallback;
  return {
    a,
    b,
    morphAt: num(raw.morphAt, 0.5, 0.1, 0.9),
    pulse: num(raw.pulse, 0.35, 0, 1.5),
    bpm: num(raw.bpm, 100, 40, 220),
    showCaptions: Boolean(raw.showCaptions),
    captionStyle:
      raw.captionStyle === 'bar' || raw.captionStyle === 'chip' ? raw.captionStyle : 'plain',
  };
}

/** نشانگرها: زمان مثبت، برچسب کوتاه، حداکثر ۴۰ عدد و مرتب بر اساس زمان */
export function normalizeMarkers(input: unknown): Marker[] {
  const list = Array.isArray(input) ? input : [];
  const markers: Marker[] = [];
  list.slice(0, 40).forEach((entry, index) => {
    const raw = (entry ?? {}) as Partial<Marker>;
    const time = Number(raw.time);
    if (!Number.isFinite(time) || time < 0) return;
    markers.push({
      id: String(raw.id ?? `marker-${index}`) || `marker-${index}`,
      time: Math.round(Math.min(24 * 3600, time) * 100) / 100,
      label: String(raw.label ?? '').slice(0, 40),
    });
  });
  return markers.sort((a, b) => a.time - b.time);
}

/** اندازهٔ نمایشِ توقف، محدود به ۰٫۶–۱٫۶ (۲٫۰٫۲۳) */
export function stopSize(value: unknown): number {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return 1;
  return Math.min(1.6, Math.max(0.6, Number(size.toFixed(2))));
}

/** مدتِ انیمیشنِ ورودِ نمایشِ توقف به ثانیه (۲٫۰٫۲۹) — مستقل از مدتِ ایست */
export function stopAnimIn(value: unknown): number {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return 2.2;
  return Math.round(Math.min(8, Math.max(0.4, seconds)) * 10) / 10;
}

/** مدتِ محوِ خروجِ نمایشِ توقف به ثانیه (۲٫۰٫۲۹) */
export function stopAnimOut(value: unknown): number {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return 1.2;
  return Math.round(Math.min(4, Math.max(0.15, seconds)) * 10) / 10;
}

/** ضریب سرعتِ انیمیشنِ توقف (۲٫۰٫۲۹) */
export function stopAnimSpeed(value: unknown): number {
  const speed = Number(value);
  if (!Number.isFinite(speed) || speed <= 0) return 1;
  return Math.round(Math.min(2.5, Math.max(0.4, speed)) * 20) / 20;
}
/**
 * ضریبِ سرعتِ **خروج**، جدا از سرعتِ کلِ انیمیشن (۲٫۰٫۳۵).
 *
 * کاربر گفت سرعتِ خروج با ورود یکی نیست و راهی برای تنظیمش نیست؛ سرعتِ
 * عمومی هر دو پنجره را با هم جابه‌جا می‌کرد و نسبتِ خروج به ورود ثابت
 * می‌ماند. این ضریب فقط پنجرهٔ خروج را تند/کند می‌کند (۱۰۰٪ = خروج با
 * همان سرعتی که از «مدتِ خروج» و «سرعتِ انیمیشن» می‌آید).
 */
export function stopAnimOutSpeed(value: unknown): number {
  const speed = Number(value);
  if (!Number.isFinite(speed) || speed <= 0) return 1;
  return Math.round(Math.min(2.5, Math.max(0.4, speed)) * 20) / 20;
}

/**
 * پنجره‌های واقعیِ ورود/خروج در یک ایست (۲٫۰٫۳۳ / ۲٫۰٫۳۴).
 *
 * دو ایرادِ پشتِ سرِ هم این تابع را ساخت:
 * ۱) ۲٫۰٫۳۳ — «کادر پس از باز شدن سریع بسته می‌شود»: پنجره‌ها با هم‌پوشانی
 *    شروع می‌شدند. راه‌حل: ورود از **ابتدای** ایست، خروج تا **انتهای** آن و
 *    دست‌کم یک بازهٔ کوتاه کارتِ کاملِ وسط.
 * ۲) ۲٫۰٫۳۴ — «تنظیمِ ورود ۲٫۲ و خروج ۲ بی‌اثرند و سرعت فقط روی ورود
 *    اثر دارد»: سقف‌های سختِ ۴۰٪/۳۰٪ در ایست‌های کوتاه همهٔ مقدارها را به
 *    یک عدد می‌بستند. حالا سقفِ ثابت نداریم؛ اگر مجموعِ درخواستی از بودجهٔ
 *    ایست بیشتر شود، هر دو پنجره **به یک نسبت** کم می‌شوند تا نسبتِ
 *    ورود/خروجی که کاربر خواسته حفظ شود و فقط همان‌قدر جا باز شود که
 *    کارت دست‌کم `minFull` کامل بماند.
 *
 * سرعتِ انیمیشن روی **هر دو** پنجره اثر می‌گذارد (ورود و خروج هر دو تقسیم
 * بر ضریبِ سرعت می‌شوند) — نه فقط ورود.
 */
export function stopAnimWindows(
  holdSeconds: unknown,
  animIn: unknown,
  animOut: unknown,
  animSpeed: unknown,
  animOutSpeed?: unknown,
): { total: number; enter: number; exit: number; full: number; scaled: boolean } {
  const total = Math.max(0.3, Number(holdSeconds) || 0);
  const speed = stopAnimSpeed(animSpeed);
  /** ضریبِ سرعتِ خروج (۲٫۰٫۳۵): فقط پنجرهٔ خروج را تند/کند می‌کند */
  const outSpeed = stopAnimOutSpeed(animOutSpeed);
  const wantEnter = Math.max(0.12, stopAnimIn(animIn) / speed);
  const wantExit = Math.max(0.1, stopAnimOut(animOut) / speed / outSpeed);
  /** کمترین زمانی که کارت کاملاً باز دیده می‌شود تا «باز شد و رفت» رخ ندهد */
  const minFull = Math.min(0.5, total * 0.2);
  const budget = Math.max(0.05, total - minFull);
  const want = wantEnter + wantExit;
  const k = want > budget ? budget / want : 1;
  const round = (value: number) => Math.round(value * 100) / 100;
  const enter = wantEnter * k;
  const exit = wantExit * k;
  return {
    total,
    enter: round(Math.max(0.1, enter)),
    exit: round(Math.max(0.08, exit)),
    full: round(Math.max(0, total - enter - exit)),
    scaled: k < 0.999,
  };
}

/**
 * مدتِ واقعیِ ایست پس از جا دادنِ انیمیشن (۲٫۰٫۳۴).
 *
 * تنظیم‌های «انیمیشن ورود» و «مدت خروج» مقدارِ خودشان را دارند؛ اگر مدتِ
 * ایستِ خواسته‌شده از مجموعِ آن‌ها (+ یک لحظه کارتِ کامل) کمتر باشد، ایست
 * همان‌قدر **کشیده** می‌شود تا انیمیشن کامل و بدونِ هم‌پوشانی اجرا شود.
 * این همان قاعده‌ای است که ۲٫۰٫۲۸ برای طولِ صحنه گذاشت («اگر توقف جا نشود
 * صحنه بلندتر می‌شود»)، حالا برای خودِ توقف هم اعمال می‌شود؛ پنل همین عددِ
 * واقعی را نشان می‌دهد.
 */
export function stopHoldForAnim(
  hold: unknown,
  animIn: unknown,
  animOut: unknown,
  animSpeed: unknown,
  animOutSpeed?: unknown,
): number {
  const total = Math.max(0, Number(hold) || 0);
  if (total <= 0.02) return total;
  const speed = stopAnimSpeed(animSpeed);
  const enter = Math.max(0.12, stopAnimIn(animIn) / speed);
  const exit = Math.max(0.1, stopAnimOut(animOut) / speed / stopAnimOutSpeed(animOutSpeed));
  const minFull = Math.min(0.5, Math.max(0.4, total * 0.2));
  return Math.round(Math.max(total, enter + exit + minFull) * 100) / 100;
}

/**
 * حالتِ خروجِ نمایشِ توقف (۲٫۰٫۳۱)؛ خالی/ناشناخته = پرده‌ایِ معکوس.
 *
 * پیش از این، خروجِ سه‌مرحله‌ای فقط با انیمیشنِ ورودِ `reveal` اجرا می‌شد و
 * کاربر راهی برای انتخابش نداشت. حالا مستقل است.
 */
export function stopExitMode(value: unknown): StopExitAnim {
  return value === 'fade' || value === 'shrink' || value === 'cut' ? value : 'curtain';
}

export const STOP_EXIT_LABELS: Record<StopExitAnim, string> = {
  curtain: 'پرده‌ایِ معکوس',
  fade: 'محوِ ساده',
  shrink: 'جمع‌شدن به نقطه',
  cut: 'قطعِ ناگهانی',
};

/** توضیحِ یک‌خطیِ هر حالتِ خروج برای زیرِ منوی پنل (۲٫۰٫۳۲) */
export const STOP_EXIT_HINTS: Record<StopExitAnim, string> = {
  curtain: 'اول کادر و متن از پایین به بالا جمع می‌شوند، بعد عرضی، آخر خطِ اتصال.',
  fade: 'کلِ نمایش سرِ جایش محو می‌شود، بدونِ تغییرِ اندازه.',
  shrink: 'کادر و متن با هم به سمتِ نقطه جمع می‌شوند و خط کوتاه می‌شود.',
  cut: 'بدونِ انیمیشن؛ در پایانِ ایست یک‌باره برداشته می‌شود.',
};

/** جابه‌جاییِ کادر توقف، کسری از بوم در بازهٔ −۰٫۴ تا ۰٫۴ (۲٫۰٫۲۵) */
export function stopOffset(value: unknown): number {
  const offset = Number(value);
  if (!Number.isFinite(offset)) return 0;
  return Math.round(Math.min(0.4, Math.max(-0.4, offset)) * 1000) / 1000;
}

/** انیمیشنِ ورودِ نمایش توقف (۲٫۰٫۲۳) */
export function stopAnim(value: unknown): StopAnim {
  return value === 'fade' ||
    value === 'rise' ||
    value === 'pop' ||
    value === 'slide' ||
    value === 'zoom'
    ? value
    : 'reveal';
}

/**
 * شاخص‌های یک صحنه (۲٫۱٫۰): فیلدهای قدیمی همان‌طور می‌مانند و تنها
 * «انیمیشنِ قسمت‌های کارت» و «اندازهٔ خودِ کارت» اضافه می‌شوند — و مثلِ بقیهٔ
 * فیلدهای تازه، وقتی کاربر تنظیم نکرده باشد اصلاً نوشته نمی‌شوند.
 */
function normalizeStats(raw: unknown): StatItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => {
    const item = (entry ?? {}) as StatItem;
    const parts = normalizeStatParts(item.parts);
    const scale = Number(item.scale);
    return {
      ...item,
      parts: parts ?? undefined,
      /** نحوهٔ ورود/خروجِ کارت (۲٫۱٫۵): فقط وقتی کاربر تنظیم کرده باشد */
      choreo: normalizeCardChoreo(item.choreo) ?? undefined,
      scale:
        Number.isFinite(scale) && scale > 0
          ? Math.min(2, Math.max(0.6, Number(scale.toFixed(2))))
          : undefined,
    } as StatItem;
  });
}

/** بزرگیِ هر آیتم روی صحنه (۲٫۱٫۳)؛ `null` = اندازهٔ عادی */
function normalizeItemScale(raw: unknown): (number | null)[] | null {
  if (!Array.isArray(raw)) return null;
  const list = raw.map((entry) => {
    const num = Number(entry);
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.min(3, Math.max(0.3, Number(num.toFixed(3))));
  });
  return list.some((entry) => entry !== null) ? list : null;
}

/** زاویهٔ مستقیم هر آیتم؛ صفر یعنی مقدار پیش‌فرض و در JSON نوشته نمی‌شود. */
function normalizeItemRotation(raw: unknown): (number | null)[] | null {
  if (!Array.isArray(raw)) return null;
  const list = raw.map((entry) => {
    const num = Number(entry);
    if (!Number.isFinite(num) || Math.abs(num) < 0.001) return null;
    return Math.min(180, Math.max(-180, Number(num.toFixed(2))));
  });
  return list.some((entry) => entry !== null) ? list : null;
}

export function normalizeProject(raw: unknown, fallback: Project): Project {
  if (!raw || typeof raw !== 'object') return fallback;
  const input = raw as Partial<Project>;
  const scenes = Array.isArray(input.scenes) ? input.scenes : [];

  const point = (value: unknown): { lat: number; lon: number } | null => {
    const candidate = value as { lat?: unknown; lon?: unknown } | null | undefined;
    if (
      candidate &&
      Number.isFinite(Number(candidate.lat)) &&
      Number.isFinite(Number(candidate.lon))
    ) {
      return { lat: Number(candidate.lat), lon: Number(candidate.lon) };
    }
    return null;
  };
  const clamp01 = (value: unknown, fallbackValue: number) =>
    Number.isFinite(Number(value)) ? Math.min(1, Math.max(0, Number(value))) : fallbackValue;

  const normalizedScenes = scenes
    .filter((scene): scene is Scene => Boolean(scene && typeof scene === 'object'))
    .map((scene) => {
      const kind = (scene.kind || 'title') as Scene['kind'];
      const base = {
        id: scene.id || newId(kind),
        kind,
        ...(typeof scene.cardBuilderId === 'string' && scene.cardBuilderId
          ? { cardBuilderId: scene.cardBuilderId }
          : {}),
        ...normalizeCardDirector(scene),
        title: scene.title ?? '',
        subtitle: scene.subtitle ?? '',
        narration: scene.narration ?? '',
        // نریشنِ خاموشِ صحنه (۲٫۰٫۵۷) — فقط وقتی خاموش است ذخیره می‌شود
        narrationOff: scene.narrationOff ? true : undefined,
        // یادداشت گوینده: فقط وقتی چیزی نوشته شده باشد ذخیره می‌شود تا
        // پروژه‌ی قدیمی بایت‌به‌بایت همان JSON قبلی را بدهد
        notes: normalizeNotes(scene.notes),
        duration: Number(scene.duration) > 0 ? Number(scene.duration) : 5,
        autoDuration: Boolean(scene.autoDuration),
        accent: scene.accent,
        textEffect: scene.textEffect === 'typewriter' ? 'typewriter' : 'none',
        highlightPhrase: scene.highlightPhrase ?? '',
        highlightColor: scene.highlightColor?.trim() || undefined,
        itemStagger: Number.isFinite(scene.itemStagger)
          ? Math.min(2, Math.max(0.05, Number(scene.itemStagger)))
          : undefined,
        itemStart: Number.isFinite(scene.itemStart)
          ? Math.min(4, Math.max(0, Number(scene.itemStart)))
          : undefined,
        // حرکت سینمایی هر صحنه؛ پروژه‌های قدیمی بدون این‌ها ذخیره می‌شوند
        scroll: normalizeScroll(scene.scroll),
        spotlight: normalizeFocus(scene.spotlight),
        // المان‌های رویدادی (۱٫۹۵٫۰): فقط وقتی وجود دارند ذخیره می‌شوند تا
        // پروژه‌های قدیمی همان JSON قبلی را بدهند
        overlays: (() => {
          const list = normalizeOverlays(scene.overlays);
          return list.length ? list : undefined;
        })(),
        cardZoom:
          typeof scene.cardZoom === 'number' && Number.isFinite(scene.cardZoom)
            ? normalizeCardZoom(scene.cardZoom)
            : undefined,
        /*
         * خاموشِ عمدی باید «null» ذخیره شود و خاموش‌نبودن اصلاً نوشته نشود
         * (۲٫۰٫۶۳)؛ وگرنه بازخوانی، همه را خاموش می‌کند.
         */
        cardTour: scene.cardTour === null ? null : scene.cardTour
          ? normalizeCardTour(scene.cardTour)
          : undefined,
        marker: normalizeMarker(scene.marker),
        typeStyle: normalizeTypeStyle(scene.typeStyle),
        // چیدمان وقتی ذخیره می‌شود که جابه‌جایی یا قفل لایه وجود داشته باشد
        layout:
          hasLayout(normalizeSceneLayout(scene.layout, kind)) ||
          hasLocks(normalizeSceneLayout(scene.layout, kind))
            ? normalizeSceneLayout(scene.layout, kind)
            : undefined,
        // انیمیشن آماده‌ی ورود/خروج: خاموش = هیچ کلیدی ذخیره نمی‌شود تا
        // پروژه‌های قدیمی همان JSON قبلی را بدهند
        // ترتیب اجرا (۱٫۹۷٫۰): فقط وقتی ذخیره می‌شود که کاربر تعیین کرده باشد
        choreo: normalizeChoreo(scene.choreo) ?? undefined,
        // زمان آیتم‌ها (۱٫۹۹٫۰): فقط وقتی کاربر جابه‌جا کرده باشد ذخیره می‌شود
        itemTiming: normalizeItemTiming(scene.itemTiming) ?? undefined,
        itemDuration: normalizeItemDuration(scene.itemDuration) ?? undefined,
        /**
         * زمان‌بندیِ عنوان/زیرعنوان (۲٫۱٫۴): فقط وقتی کاربر روی نوارِ زمان
         * کشیده باشد نوشته می‌شود.
         */
        layerTiming:
          normalizeLayerTiming((scene as { layerTiming?: unknown }).layerTiming) ?? undefined,
        // بزرگیِ هر آیتم روی صحنه (۲٫۱٫۳): فقط وقتی دستگیره‌ها آن را عوض کرده‌اند
        itemScale: normalizeItemScale(scene.itemScale) ?? undefined,
        itemRotation: normalizeItemRotation(scene.itemRotation) ?? undefined,
        punch: normalizePunch(scene.punch) ?? undefined,
        zoomFlow: normalizeZoomFlow(scene.zoomFlow) ?? undefined,
        itemAnim: normalizeItemAnim(scene.itemAnim) ?? undefined,
        itemKit: normalizeItemKit(scene.itemKit) ?? undefined,
        fx: normalizeFxMap(scene.fx) ?? undefined,
        /** استایلِ هر قسمتِ متنی (۲٫۱۴٫۰) — فقط وقتی کاربر عوض کرده باشد */
        partStyle: normalizePartStyleMap((scene as { partStyle?: unknown }).partStyle) ?? undefined,
        /** ظاهرِ تصویر/رسانه (۲٫۱۶٫۰) */
        mediaStyle: normalizeMediaStyle((scene as { mediaStyle?: unknown }).mediaStyle) ?? undefined,
        itemExit: normalizeItemExit(scene.itemExit) ?? undefined,
        itemOffset: normalizeItemOffset(scene.itemOffset) ?? undefined,
        itemLock: normalizeItemLock(scene.itemLock, 64) ?? undefined,
        /**
         * پنجرهٔ نقشه (۲٫۰٫۴۹): فقط وقتی ذخیره می‌شود که کاربر جابه‌جا کرده
         * باشد؛ پروژه‌های قدیمی همان JSON قبلی را می‌دهند.
         */
        mapWindow: (() => {
          const raw = (scene as { mapWindow?: unknown }).mapWindow;
          if (!raw || typeof raw !== 'object') return undefined;
          const entry = raw as { start?: unknown; duration?: unknown };
          const start = Number(entry.start);
          const duration = Number(entry.duration);
          if (!Number.isFinite(start) || !Number.isFinite(duration)) return undefined;
          if (start <= 0.01 && duration >= Number(scene.duration) - 0.02) return undefined;
          return {
            start: Math.round(Math.min(ITEM_TIMING_MAX, Math.max(0, start)) * 100) / 100,
            duration: Math.round(Math.min(ITEM_TIMING_MAX, Math.max(0.6, duration)) * 100) / 100,
          };
        })(),
        enter: scene.enter && scene.enter !== 'none' ? normalizeSceneAnim(scene.enter) : undefined,
        exit: scene.exit && scene.exit !== 'none' ? normalizeSceneAnim(scene.exit) : undefined,
        animStrength:
          typeof scene.animStrength === 'number' && Number.isFinite(scene.animStrength)
            ? Math.min(1, Math.max(0, scene.animStrength))
            : undefined,
      };
      switch (kind) {
        case 'map': {
          const provided = (scene as MapScene).map;
          const map = { ...DEFAULT_SCENE_TEMPLATES.map().map, ...(provided ?? {}) };
          // نقطه‌ی دستی فقط وقتی می‌ماند که به همان شهر بخواند (۲٫۰٫۱)
          const clean = sanitizeCityPoints({
            ...map,
            from: CITY_MAP[map.from] ? map.from : 'shiraz',
            to: CITY_MAP[map.to] ? map.to : 'mashhad',
          } as MapScene['map']);
          return {
            ...base,
            kind: 'map',
            map: {
              ...map,
              from: clean.from,
              // مبدأ و مقصد می‌توانند یکی باشند (مسیر درون‌شهری)
              to: clean.to,
              arc: Number.isFinite(map.arc) ? map.arc : 0.1,
              mode: map.mode === 'rail' || map.mode === 'air' ? map.mode : 'road',
              showProvinces: map.showProvinces !== false,
              showFullRoute: map.showFullRoute !== false,
              zoomBias: Number.isFinite(map.zoomBias) ? map.zoomBias : 0,
              routeMode: map.routeMode === 'arc' ? 'arc' : 'real',
              follow:
                clean.follow === 'overview' || clean.follow === 'marker' ? clean.follow : 'route',
              speed: Number.isFinite(map.speed)
                ? Math.min(4, Math.max(0.25, Number(map.speed)))
                : 1,
              fromPoint: point(clean.fromPoint),
              toPoint: point(clean.toPoint),
              fromLabel: map.fromLabel ?? '',
              toLabel: map.toLabel ?? '',
              street: Boolean(clean.street),
              // پیش‌فرض از ۲٫۰٫۳ «کاشی» است: نقشه‌ی واقعی، نه بافت شماتیک
              basemap: map.basemap === 'vector' ? 'vector' : 'tiles',
              shot:
                map.shot === 'ahead' || map.shot === 'behind' || map.shot === 'side'
                  ? map.shot
                  : 'aerial',
              shotStrength: Number.isFinite(map.shotStrength)
                ? Math.min(1, Math.max(0, Number(map.shotStrength)))
                : 0.5,
              callouts: Array.isArray(map.callouts) ? map.callouts : [],
              routeLine:
                map.routeLine === 'solid' || map.routeLine === 'dashed'
                  ? map.routeLine
                  : 'glow',
              routeWidth: Number.isFinite(map.routeWidth)
                ? Math.min(2, Math.max(0.6, Number(map.routeWidth)))
                : 1,
              routeArrow: Boolean(map.routeArrow),
            },
          } as MapScene;
        }
        case 'focus': {
          const focused = { ...DEFAULT_SCENE_TEMPLATES.focus().focus, ...((scene as FocusScene).focus ?? {}) };
          /**
           * پروژه‌های قدیمی فقط `toPoint` داشتند و پنل هیچ «نقطه‌ای» نشان
           * نمی‌داد (نه تنظیمات توقف، نه متن). حالا همان نقطهٔ دوم به یک عضو
           * `waypoints` تبدیل می‌شود تا ویرایش‌پذیر باشد (۲٫۰٫۲۱).
           */
          const legacyTo = point(focused.toPoint);
          const rawWaypoints = Array.isArray(focused.waypoints)
            ? focused.waypoints.filter(
                (item) =>
                  item &&
                  item.point &&
                  Number.isFinite(Number(item.point.lat)) &&
                  Number.isFinite(Number(item.point.lon)),
              )
            : [];
          const seededWaypoints =
            rawWaypoints.length || !legacyTo
              ? rawWaypoints
              : [
                  {
                    id: 'wp-legacy',
                    label: String(focused.toLabel ?? '').trim() || 'نقطهٔ ۲',
                    point: legacyTo,
                    hold: 0,
                    card: '',
                    mediaId: null,
                    mode: 'card' as const,
                    side: 'auto' as const,
                  },
                ];
          return {
            ...base,
            kind: 'focus',
            focus: {
              ...focused,
              cityId: CITY_MAP[focused.cityId] ? focused.cityId : 'shiraz',
              areaLabel: focused.areaLabel ?? '',
              targetLabel: focused.targetLabel ?? '',
              target: point(focused.target),
              zoom: clampFocusZoom(focused.zoom, 0.7),
              showArea: focused.showArea !== false,
              street: focused.street !== false,
              basemap: focused.basemap === 'vector' ? 'vector' : 'tiles',
              routeGeometry: focused.routeGeometry === 'arc' ? 'arc' : 'real',
              routeView:
                focused.routeView === 'wide' || focused.routeView === 'neighborhood'
                  ? focused.routeView
                  : 'street',
              routeWidth: Number.isFinite(focused.routeWidth)
                ? Math.min(2, Math.max(0.6, Number(focused.routeWidth)))
                : 1,
              routeArrow: focused.routeArrow !== false,
              routeRoundTrip: Boolean(focused.routeRoundTrip),
              routeStops: Array.isArray(focused.routeStops)
                ? focused.routeStops
                    .filter((stop) => stop && Number.isFinite(Number(stop.at)))
                    .map((stop) => ({
                      at: Math.min(1, Math.max(0, Number(stop.at))),
                      label: String(stop.label ?? ''),
                      mediaId: stop.mediaId ?? null,
                      // توقف واقعی (۲٫۰۱۹): پیش‌فرض ۲ ثانیه ایستادن
                      hold: Number.isFinite(Number(stop.hold))
                        ? Math.min(60, Math.max(0, Number(stop.hold)))
                        : 2,
                      card: String(stop.card ?? ''),
                      mode:
                        stop.mode === 'callout' || stop.mode === 'image'
                          ? stop.mode
                          : 'card',
                      side:
                        stop.side === 'left' || stop.side === 'right' ? stop.side : 'auto',
                      size: stopSize(stop.size),
                      anim: stopAnim(stop.anim),
                      offsetX: stopOffset(stop.offsetX),
                      offsetY: stopOffset(stop.offsetY),
                      animIn: stopAnimIn(stop.animIn),
                      animOut: stopAnimOut(stop.animOut),
                      animSpeed: stopAnimSpeed(stop.animSpeed),
                      animOutMode: stopExitMode(stop.animOutMode),
                      animOutSpeed: stopAnimOutSpeed(stop.animOutSpeed),
                    }))
                    .slice(0, 8)
                : [],
              /**
               * نقطه‌های مسیر به ترتیب (۲٫۰٫۱۹): مبدأ همان `target` است و این
               * فهرست نقطهٔ دوم تا آخر است. `toPoint` برای سازگاری می‌ماند.
               */
              waypoints: seededWaypoints
                .map((item, index) => {
                  const card = String(item.card ?? '');
                  const mediaId = item.mediaId ?? null;
                  const mode =
                    item.mode === 'callout' || item.mode === 'image' ? item.mode : 'card';
                  const requested = Number.isFinite(Number(item.hold))
                    ? Math.min(60, Math.max(0, Number(item.hold)))
                    : 0;
                  /**
                   * تضمین ۲٫۰٫۲۱: نقطه‌ای که متن یا تصویر یا نوع نمایش دارد
                   * ولی `hold` صفر ذخیره شده (پروژه‌های ۲٫۰٫۱۹/۲۰) نباید
                   * بی‌صدا از کنارش رد شود — حداقل ۲٫۵ ثانیه می‌ایستد.
                   */
                  const wantsPresentation = Boolean(card.trim() || mediaId);
                  const hold = requested <= 0.02 && wantsPresentation ? 2.5 : requested;
                  return {
                    id: String(item.id ?? `wp-${index}`),
                    label: String(item.label ?? ''),
                    point: { lat: Number(item.point.lat), lon: Number(item.point.lon) },
                    hold,
                    card,
                    mediaId,
                    mode,
                    side:
                      item.side === 'left' || item.side === 'right' ? item.side : 'auto',
                    size: stopSize(item.size),
                    anim: stopAnim(item.anim),
                    offsetX: stopOffset(item.offsetX),
                    offsetY: stopOffset(item.offsetY),
                    animIn: stopAnimIn(item.animIn),
                    animOut: stopAnimOut(item.animOut),
                    animSpeed: stopAnimSpeed(item.animSpeed),
                    animOutMode: stopExitMode(item.animOutMode),
                    animOutSpeed: stopAnimOutSpeed(item.animOutSpeed),
                  };
                })
                .slice(0, 8),
              paceDuration: focused.paceDuration !== false,
              zoomSpeed: Number.isFinite(focused.zoomSpeed)
                ? Math.min(3, Math.max(0.2, Number(focused.zoomSpeed)))
                : 1,
              /**
               * بازهٔ سرعت (۲٫۰٫۴۳): پیش‌تر ۰٫۲۵ تا ۴ ذخیره/بازخوانی می‌شد و
               * اسلایدرِ ۰٫۲× تا ۸× روی پروژهٔ ذخیره‌شده بی‌اثر می‌شد.
               */
              routeSpeed: Number.isFinite(focused.routeSpeed)
                ? Math.min(8, Math.max(0.2, Number(focused.routeSpeed)))
                : 1,
              routeColor:
                typeof focused.routeColor === 'string' ? focused.routeColor : '',
            },
          } as FocusScene;
        }
        case 'highlight': {
          const data = {
            ...DEFAULT_SCENE_TEMPLATES.highlight().highlight,
            ...((scene as HighlightScene).highlight ?? {}),
          };
          return {
            ...base,
            kind: 'highlight',
            highlight: {
              ...data,
              text: data.text ?? '',
              phrase: data.phrase ?? '',
              mediaId: data.mediaId ?? null,
              motion:
                data.motion === 'zoom-out' ||
                data.motion === 'pan-left' ||
                data.motion === 'pan-right' ||
                data.motion === 'push' ||
                data.motion === 'orbit'
                  ? data.motion
                  : 'zoom-in',
              tilt: Number.isFinite(data.tilt) ? Math.min(1, Math.max(-1, data.tilt)) : 0,
              intensity: clamp01(data.intensity, 0.6),
              region: normalizeRegion(data.region),
              regionStyle: normalizeRegionStyle(data.regionStyle),
            },
          } as HighlightScene;
        }
        case 'gallery': {
          const data = {
            ...DEFAULT_SCENE_TEMPLATES.gallery().gallery,
            ...((scene as GalleryScene).gallery ?? {}),
          };
          return {
            ...base,
            kind: 'gallery',
            gallery: {
              ...data,
              mediaIds: Array.isArray(data.mediaIds)
                ? data.mediaIds.filter((id) => typeof id === 'string')
                : [],
              layout:
                data.layout === 'grid' || data.layout === 'filmstrip' || data.layout === 'hero'
                  ? data.layout
                  : 'split',
              motion: normalizeGalleryMotion(data.motion),
              beat: Number.isFinite(data.beat) ? Math.min(6, Math.max(0.8, data.beat)) : 2.4,
              free: normalizeFreeLayout(data.free),
            },
          } as GalleryScene;
        }
        case 'org': {
          const data = (scene as OrgScene).org;
          return {
            ...base,
            kind: 'org',
            org: normalizeOrg(data),
          } as OrgScene;
        }
        case 'chart': {
          const data = {
            ...DEFAULT_SCENE_TEMPLATES.chart().chart,
            ...((scene as ChartScene).chart ?? {}),
          };
          return {
            ...base,
            kind: 'chart',
            chart: {
              ...data,
              chartType: normalizeChartKind(data.chartType),
              unit: data.unit ?? '',
              showValues: data.showValues !== false,
              rhythm: data.rhythm === true,
              items: Array.isArray(data.items)
                ? data.items.map((item) => ({
                    label: String(item?.label ?? ''),
                    value: String(item?.value ?? '۰'),
                    hint: item?.hint,
                    trend: normalizeTrend(item?.trend),
                    delta: typeof item?.delta === 'string' ? item.delta : undefined,
                  }))
                : [],
            },
          } as ChartScene;
        }
        case 'bullets': {
          const bullets = normalizeBulletScene(scene as BulletsScene);
          return {
            ...base,
            kind: 'bullets',
            bullets: bullets.bullets,
            bulletIds: bullets.bulletIds,
            bulletTransitions: bullets.bulletTransitions,
          } as BulletsScene;
        }
        case 'trail':
          return {
            ...base,
            kind: 'trail',
            trail: normalizeTrail((scene as TrailScene).trail),
          } as TrailScene;
        case 'table':
          return {
            ...base,
            kind: 'table',
            table: normalizeTable((scene as TableScene).table),
          } as TableScene;
        case 'spatial':
          return {
            ...base,
            kind: 'spatial',
            spatial: normalizeSpatial((scene as SpatialScene).spatial),
          } as SpatialScene;
        case 'clip':
          return {
            ...base,
            kind: 'clip',
            clip: normalizeClip((scene as ClipScene).clip),
          } as ClipScene;
        case 'newspaper':
          return {
            ...base,
            kind: 'newspaper',
            newspaper: normalizeNewspaper((scene as NewspaperScene).newspaper),
          } as NewspaperScene;
        case 'social':
          return {
            ...base,
            kind: 'social',
            social: normalizeSocial((scene as SocialScene).social),
          } as SocialScene;
        case 'report':
          return {
            ...base,
            kind: 'report',
            report: normalizeReport((scene as ReportScene).report),
          } as ReportScene;
        case 'board':
          return {
            ...base,
            kind: 'board',
            elements: normalizeWidgets((scene as BoardScene).elements),
          } as BoardScene;
        case 'stats':
          return {
            ...base,
            kind: 'stats',
            // انیمیشنِ قسمت‌های کارت و ترتیبِ نمایش (۲٫۱٫۰)
            stats: normalizeStats((scene as StatsScene).stats),
            statFlow: normalizeStatFlow((scene as StatsScene).statFlow) ?? undefined,
          } as StatsScene;
        case 'quote':
          return {
            ...base,
            kind: 'quote',
            quote: (scene as QuoteScene).quote ?? '',
            author: (scene as QuoteScene).author ?? '',
          } as QuoteScene;
        case 'title':
        default:
          return {
            ...base,
            kind: 'title',
            kicker: (scene as TitleScene).kicker ?? '',
          } as TitleScene;
      }
    });

  const normalized = {
    ...fallback,
    ...input,
    version: 2,
    title: input.title ?? fallback.title,
    subtitle: input.subtitle ?? fallback.subtitle,
    brand: input.brand ?? fallback.brand,
    accent: input.accent ?? fallback.accent,
    // پوسته‌های ناشناخته (JSON قدیمی یا دست‌کاری‌شده) به «شبانه» برمی‌گردند
    theme: isThemeId(input.theme) ? input.theme : fallback.theme,
    showProgress: input.showProgress ?? fallback.showProgress,
    watermark: input.watermark ?? fallback.watermark,
    // نسبت تصویر: مقدار ناشناخته یا پروژه‌ی قدیمی = ۱۶:۹ همان قبلی
    aspect: normalizeAspect(input.aspect),
    // زیرنویس رنگی: خاموش یعنی همان زیرنویس ساده‌ی قبل
    caption: normalizeCaptionStyle(input.caption),
    // شبکه‌ی ضرب: خاموش یعنی هیچ تغییری در خروجی و نوار زمان
    beats: normalizeBeats(input.beats),
    markers: normalizeMarkers(input.markers),
    // الگوهای چیدمان (۱٫۹۹٫۷): با پروژه ذخیره می‌شوند؛ خالی = کلید حذف می‌شود
    layoutPresets: normalizeLayoutPresets(input.layoutPresets),
    // الگوی پیش‌فرض هر نوع صحنه (۱٫۹۹٫۱۴)
    layoutDefaults: normalizeLayoutDefaults(input.layoutDefaults),
    ...(input.cardBuilder || fallback.cardBuilder
      ? { cardBuilder: normalizeCardBuilder(input.cardBuilder ?? fallback.cardBuilder) }
      : {}),
    ...(input.cardTemplates || fallback.cardTemplates
      ? { cardTemplates: normalizeCardTemplates(input.cardTemplates ?? fallback.cardTemplates) }
      : {}),
    narration: normalizeNarration(input.narration, fallback.narration),
    // حس حرکت و گوشه‌ها: مقدار نامعتبر یا پروژه‌ی قدیمی به پیش‌فرض برمی‌گردد
    motion: normalizeMotion(input.motion),
    media: Array.isArray(input.media)
      ? (input.media as MediaItem[]).filter(
          (item) => item && typeof item.id === 'string' && typeof item.src === 'string',
        )
      : [],
    scenes: normalizedScenes.length ? normalizedScenes : fallback.scenes,
  } as Project;
  return migrateLegacyCardTheme(normalized);
}

/**
 * تنظیم‌های نریشن + مهاجرت پروژه‌های قدیمی.
 *
 * تا نسخه‌ی ۱٫۲۶، «اعراب‌گذاری خودکار» برای همه روشن ذخیره می‌شد و از ۱٫۲۷ تا
 * ۱٫۹۱ برای موتورهای غیرسرور خاموش بود. از ۱٫۹۲٫۰ دوباره پیش‌فرض روشن است
 * (خواست کاربر)؛ فقط کسره‌ی اضافه برای eSpeak کنار گذاشته می‌شود.
 */
function normalizeNarration(
  input: Partial<NarrationSettings> | undefined,
  fallback: NarrationSettings,
): NarrationSettings {
  const merged = { ...fallback, ...(input ?? {}) } as NarrationSettings;
  // از ۱٫۹۲٫۰ اعراب‌گذاری خودکار پیش‌فرض روشن است و سر جایش می‌ماند؛ فقط
  // کسره‌ی اضافه برای موتورهای غیرسرور دست‌نخورده می‌ماند (اگر کاربر خودش
  // تنظیمش نکرده باشد) چون eSpeak آن را با صدای «ه» ادا می‌کند.
  if (!merged.diacriticsTouched && merged.engine !== 'server') {
    delete merged.ezafe;
  }
  return merged;
}

/** یادداشت گوینده: فاصله‌های اضافه حذف، سقف ۲۰۰۰ نویسه، خالی = undefined */
export function normalizeNotes(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/\r\n?/g, '\n').trim();
  return text ? text.slice(0, 2000) : undefined;
}

/** جدول صحنه: ستون‌ها و ردیف‌ها هم‌اندازه، بدون سلول خالی اضافه، سقف ۶ ستون و ۱۲ ردیف */
export function normalizeTable(value: unknown): TableData {
  const input = (value ?? {}) as Partial<TableData>;
  const clean = (cell: unknown) =>
    String(cell ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
  const columns = (Array.isArray(input.columns) ? input.columns : [])
    .map(clean)
    .slice(0, 6);
  while (columns.length < 2) columns.push(columns.length ? 'ستون ۲' : 'ستون ۱');
  const rows = (Array.isArray(input.rows) ? input.rows : [])
    .filter((row) => Array.isArray(row))
    .map((row) => {
      const cells = (row as unknown[]).map(clean).slice(0, columns.length);
      while (cells.length < columns.length) cells.push('');
      return cells;
    })
    // An explicitly supplied blank row is still a row while the user is
    // editing.  Dropping it here made the inspector's "+ row" button a no-op
    // and lost partially pasted/empty rows on reload.
    .slice(0, 12);
  const emphasize = input.emphasizeRow === null || input.emphasizeRow === undefined
    ? Number.NaN
    : Number(input.emphasizeRow);
  const caption = String(input.caption ?? '').trim().slice(0, 120);
  return {
    columns,
    rows,
    ...(caption ? { caption } : {}),
    ...(Number.isFinite(emphasize) && emphasize >= 0 && emphasize < rows.length
      ? { emphasizeRow: Math.floor(emphasize) }
      : {}),
    zebra: input.zebra !== false,
  };
}

/* ---------------------------- نزدیک‌نماییِ صحنهٔ محله --------------------------- */

/**
 * بازهٔ «نزدیک‌نمایی» صحنهٔ محله (۲٫۰٫۴۱).
 *
 * پیش‌تر سقف ۱۰۰٪ بود و کاربر می‌گفت «روی ۱۰۰ گذاشتیم ولی هنوز دور است».
 * حالا تا ۱۶۰٪ می‌رود: ۱۰۰٪ همان نمای قبلی است (سازگاریِ پروژه‌های قدیمی) و
 * بالاتر از آن کادرِ پایانی تنگ‌تر می‌شود تا حدودِ ۵۰ متر عرض (یک ساختمان با
 * حیاطش). بیشتر از این، کاشی‌های منبع (سقف ۱۹/۲۰) فقط بزرگ‌نمایی می‌شدند و
 * تصویر تار می‌شد.
 */
export const FOCUS_ZOOM_MIN = 0.15;
export const FOCUS_ZOOM_MAX = 1.6;

export function clampFocusZoom(value: unknown, fallback = 0.7): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(FOCUS_ZOOM_MAX, Math.max(FOCUS_ZOOM_MIN, number));
}

/**
 * نگاشتِ «نزدیک‌نمایی» به اندازهٔ کادرِ پایانی (واحدِ جهانیِ نقشه).
 *
 * تنها منبعِ این عدد همین‌جاست: رندرر با همین تابع دوربین را می‌سازد و پنل هم
 * با `focusFrameMeters` همان را به متر نشان می‌دهد تا عددِ اسلایدر و نمای
 * واقعی هیچ‌وقت از هم جدا نشوند.
 *
 * ۷۲٪ ≈ ۱٫۲ کیلومتر، ۱۰۰٪ ≈ ۲۸۰ متر و از ۱۰۰٪ به بعد هر ۱۰٪ حدودِ ۲۵٪
 * نزدیک‌تر (۱۴۰٪ ≈ ۸۸ متر، ۱۶۰٪ ≈ ۵۰ متر).
 */
export function focusEndSpan(zoom: number): number {
  const base = Math.min(1, zoom);
  const span = 0.00035 * Math.pow(1 - base, 2) + 0.000008;
  return zoom > 1 ? span * Math.pow(0.75, (zoom - 1) * 10) : span;
}

/** عرضِ کادرِ پایانی به متر (برای راهنمای اسلایدر و آزمون‌ها) */
export function focusFrameMeters(zoom: number): number {
  return Math.round(focusEndSpan(clampFocusZoom(zoom)) * 35_000_000);
}

const STORAGE_KEY = 'present-studio:project:v2';

const BASEMAP_MIGRATION_KEY = 'present-studio:basemap:v203';

/**
 * پروژه‌های قدیمی که روی «برداری» مانده بودند (از ۲٫۰٫۳).
 * کاربر ایراد گرفت که نقشه‌اش نقشه‌ی واقعی نیست؛ پرچم پیش‌فرضِ قبلی «برداری»
 * بود، پس هر پروژه‌ی ذخیره‌شده هم همان بافتِ ساختگی را نشان می‌داد. یک بار
 * (و فقط یک بار) به «نقشه‌ی واقعی» منتقل می‌شود؛ اگر کاربر خودش بعداً
 * شماتیک را انتخاب کند، دیگر برگردانده نمی‌شود.
 */
function migrateBasemap(project: Project): Project {
  try {
    if (localStorage.getItem(BASEMAP_MIGRATION_KEY)) return project;
    localStorage.setItem(BASEMAP_MIGRATION_KEY, '1');
  } catch {
    return project;
  }
  return {
    ...project,
    scenes: project.scenes.map((scene) => {
      if (scene.kind === 'map') {
        return { ...scene, map: { ...scene.map, basemap: 'tiles' as const } };
      }
      if (scene.kind === 'focus') {
        return { ...scene, focus: { ...scene.focus, basemap: 'tiles' as const } };
      }
      return scene;
    }),
  };
}

const NARRATION_ENGINE_MIGRATION_KEY = 'present-studio:narration-engine:v211';

/**
 * موتورِ نریشن (۲٫۱٫۱۱): پروژه‌هایی که روی «مرورگر» مانده‌اند یک‌بار به
 * «مدل درون‌مرورگر» منتقل می‌شوند.
 *
 * خواستهٔ کاربر: «صدای رباتیک است؛ مدلِ پیش‌فرض را همیشه مدل درون‌مرورگر و
 * گرو بگذار». گفتارِ مرورگر (Web Speech) همان صدای رباتیک است و پیش‌فرضِ
 * نسخه‌های قدیمی بود، پس هر پروژهٔ ذخیره‌شده هنوز همان را داشت. انتخابِ
 * صریحِ «سرور Chatterbox» دست‌نخورده می‌ماند.
 */
const NARRATION_EZAFE_MIGRATION_KEY = 'present-studio:narration-ezafe:v214';

/**
 * کسرهٔ اضافهٔ هوشمند برای «مدل درون‌مرورگر» (۲٫۱٫۱۴).
 *
 * کاربر: «در صحنهٔ اول کسرهٔ زمان تحویل برداشته شده؛ این‌جا باید زمانِ تحویل
 * خوانده شود». پیش‌فرضِ قبلی برای موتورهای غیرسرور «فقط واژگان» بود، یعنی
 * هیچ کسره‌ای خودکار گذاشته نمی‌شد. یک‌بار روی «هوشمند» تنظیم می‌شود؛ بعد از
 * این انتخابِ خود کاربر (هوشمند/فقط اعراب من/حذف همه) دست‌نخورده می‌ماند.
 */
function migrateNarrationEzafe(project: Project): Project {
  try {
    if (localStorage.getItem(NARRATION_EZAFE_MIGRATION_KEY)) return project;
    localStorage.setItem(NARRATION_EZAFE_MIGRATION_KEY, '1');
  } catch {
    return project;
  }
  if (project.narration.engine === 'browser') return project;
  return {
    ...project,
    narration: { ...project.narration, ezafe: true, ezafeMode: 'smart' },
  };
}

function migrateNarrationEngine(project: Project): Project {
  try {
    if (localStorage.getItem(NARRATION_ENGINE_MIGRATION_KEY)) return project;
    localStorage.setItem(NARRATION_ENGINE_MIGRATION_KEY, '1');
  } catch {
    return project;
  }
  if (project.narration.engine === 'server') return project;
  return {
    ...project,
    narration: { ...project.narration, enabled: true, engine: 'local' },
  };
}

export function loadStoredProject(fallback: Project): { project: Project; restored: boolean } {
  /**
   * پروژهٔ نمونه هم باید از همان `normalizeProject` بگذرد (۲٫۰٫۳۶).
   *
   * باگِ واقعی: `DEMO_PROJECT` بدونِ نرمال‌سازی برمی‌گشت و صحنه‌هایش کلیدِ
   * `basemap` نداشتند؛ رندرر برای کلیدِ خالی «برداری/شماتیک» را پیش‌فرض
   * می‌گرفت، پس تازه‌ترین اجرا هم نقشهٔ شماتیک نشان می‌داد و هیچ کاشی‌ای
   * لود نمی‌شد — همان «نقشهٔ کاشی باز نشد».
   */
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { project: normalizeProject(fallback, fallback), restored: false };
    const parsed = JSON.parse(raw);
    return {
      project: migrateNarrationEzafe(
        migrateNarrationEngine(migrateBasemap(normalizeProject(parsed, fallback))),
      ),
      restored: true,
    };
  } catch {
    return { project: normalizeProject(fallback, fallback), restored: false };
  }
}

/** Serialize a project with reusable placements stored as references rather
 * than duplicated effective block snapshots.  Import normalization expands
 * those references again, so old and new JSON remain interoperable. */
export function serializeProject(project: Project, space?: string | number): string {
  return JSON.stringify({
    ...project,
    ...(project.cardBuilder ? { cardBuilder: compactCardBuilder(project.cardBuilder) } : {}),
  }, null, space);
}

export function storeProject(project: Project): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeProject(project));
  } catch {
    /* حافظه پر است یا دسترسی نداریم */
  }
}

export function clearStoredProject(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* بی‌اثر */
  }
}
