/**
 * پک صحنه‌ی روزنامه با دوربین سینمایی (از ۱٫۷۳٫۰).
 *
 * یک صفحه‌ی روزنامه‌ای که با چند «نمای دوربین» خوانده می‌شود: دوربین روی
 * سرصفحه، لید، تصویر، نمودار، شاخص‌ها و جدول زوم می‌کند، چند لحظه می‌ماند
 * (در همین نگه‌داشتن، هایلایت/شمارنده/جدول اجرا می‌شوند) و بعد به نمای کامل
 * صفحه برمی‌گردد و سراغ نمای بعد می‌رود. ترتیب و زمان همه‌ی نماها و
 * انیمیشن‌های داخل‌شان قابل تنظیم است.
 *
 * همه‌ی محاسبات قطعی‌اند (بدون تصادف و بدون زمان سیستم) تا خروجی دو بار
 * پشت‌سرهم بیت‌به‌بیت یکی باشد.
 */

import type { StatItem, TableData } from '../types';
import { normalizeTable } from './timeline';

export type NewspaperRegion = 'headline' | 'lead' | 'image' | 'chart' | 'stats' | 'table';

export const NEWSPAPER_REGIONS: NewspaperRegion[] = [
  'headline',
  'lead',
  'image',
  'chart',
  'stats',
  'table',
];

export const NEWSPAPER_REGION_LABELS: Record<NewspaperRegion, string> = {
  headline: 'سرصفحه و تیتر',
  lead: 'لید و متن',
  image: 'تصویر و زیرنویس',
  chart: 'نمودار صفحه',
  stats: 'شاخص‌های صفحه',
  table: 'جدول صفحه',
};

export interface NewspaperShot {
  id: string;
  region: NewspaperRegion;
  /** بزرگ‌نمایی دوربین؛ ۱ = نمای کامل صفحه */
  zoom: number;
  /** طول ورود نرم دوربین (ثانیه) */
  ease: number;
  /** چند ثانیه روی همین نما بماند (اینجا انیمیشن‌ها اجرا می‌شوند) */
  hold: number;
  /** عبارتی که در همین نما هایلایت می‌شود (خالی = بدون هایلایت) */
  highlight?: string;
  /** شمارنده‌های شاخص‌ها در این نما بالا می‌روند */
  count?: boolean;
  /** میله‌های نمودار در این نما رشد می‌کنند */
  grow?: boolean;
  /** ردیف‌های جدول در این نما یکی‌یکی می‌آیند */
  reveal?: boolean;
}

export interface NewspaperChartPoint {
  label: string;
  value: number;
}

export interface NewspaperData {
  /** کیکر بالای صفحه، مثل «پرونده‌ی ویژه» */
  kicker: string;
  /** تاریخ/شماره‌ی روزنامه در گوشه‌ی چپ سرصفحه */
  dateline: string;
  /** پاراگراف لید؛ ۲ تا ۴ خط */
  lead: string;
  /** تصویر اصلی صفحه از کتابخانه‌ی پروژه */
  imageId: string | null;
  /** زیرنویس تصویر */
  caption: string;
  /** عنوان کارت نمودار */
  chartTitle: string;
  /** داده‌ی نمودار میله‌ای افقی صفحه (۳ تا ۶ میله) */
  chart: NewspaperChartPoint[];
  /** شاخص‌های عددی (تا ۳) */
  stats: StatItem[];
  /** جدول کوچک صفحه (۲ تا ۳ ستون، تا ۴ ردیف) */
  table: TableData;
  /** نماهای دوربین، به ترتیب پخش */
  shots: NewspaperShot[];
}

/** مستطیل هر ناحیه در فضای ۱۶۰۰×۹۰۰ (قاب محتوا، نه کل بوم) */
export interface RegionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const NEWSPAPER_REGION_RECTS: Record<NewspaperRegion, RegionRect> = {
  headline: { x: 792, y: 186, w: 690, h: 196 },
  lead: { x: 792, y: 396, w: 690, h: 140 },
  image: { x: 792, y: 550, w: 690, h: 268 },
  chart: { x: 118, y: 186, w: 642, h: 284 },
  stats: { x: 118, y: 486, w: 642, h: 134 },
  table: { x: 118, y: 636, w: 642, h: 182 },
};

export const LIMITS = {
  shots: 6,
  zoomMin: 1.15,
  zoomMax: 2.6,
  easeMin: 0.25,
  easeMax: 2,
  holdMin: 0.4,
  holdMax: 8,
  leadChars: 320,
  captionChars: 90,
  chartPoints: 6,
  chartValueMax: 10000,
  stats: 3,
  tableRows: 4,
  tableColumns: 3,
};

const clampNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export const DEFAULT_NEWSPAPER_STATS: StatItem[] = [
  { label: 'محموله‌ی هفته', value: '۱۲٬۴۰۰', hint: 'تن' },
  { label: 'مقصد فعال', value: '۳۸', hint: 'شهر' },
  { label: 'به‌موقع', value: '۹۶', hint: 'درصد' },
];

export const DEFAULT_NEWSPAPER_CHART: NewspaperChartPoint[] = [
  { label: 'بندرعباس', value: 62 },
  { label: 'شیراز', value: 48 },
  { label: 'اصفهان', value: 35 },
  { label: 'تهران', value: 27 },
];

export const DEFAULT_NEWSPAPER_TABLE: TableData = {
  columns: ['مسیر', 'حجم', 'زمان'],
  rows: [
    ['بندرعباس → شیراز', '۱۲٬۴۰۰', '۲ روز'],
    ['شیراز → اصفهان', '۸٬۹۰۰', '۱٫۵ روز'],
    ['اصفهان → تهران', '۶٬۲۰۰', '۱ روز'],
  ],
  caption: '',
  zebra: true,
};

export const DEFAULT_NEWSPAPER_SHOTS: NewspaperShot[] = [
  { id: 'shot-headline', region: 'headline', zoom: 1.5, ease: 0.8, hold: 1.6 },
  { id: 'shot-lead', region: 'lead', zoom: 1.7, ease: 0.7, hold: 2.2, highlight: '' },
  { id: 'shot-chart', region: 'chart', zoom: 1.75, ease: 0.7, hold: 2.4, grow: true },
  { id: 'shot-table', region: 'table', zoom: 1.8, ease: 0.7, hold: 2.2, reveal: true },
];

export const DEFAULT_NEWSPAPER_LEAD =
  'شبکه‌ی لجستیک کشور در هفته‌ی نخست آذر با رکورد تازه‌ای بسته شد: حجم محموله‌ی جابه‌جاشده در کریدور شرق بیست‌ویک درصد رشد کرد و زمان تحویل در سه مسیر اصلی به کمتر از دو روز رسید.';

/** صفحه‌ی نمونه؛ با افزودن صحنه‌ی روزنامه همین صفحه ساخته می‌شود */
export function defaultNewspaper(): NewspaperData {
  return {
    kicker: 'پرونده‌ی ویژه',
    dateline: 'آذر ۱۴۰۴ · شماره ۲۱۴',
    lead: DEFAULT_NEWSPAPER_LEAD,
    imageId: null,
    caption: 'پایانه‌ی بندرعباس؛ صبح روز نخست آذر.',
    chartTitle: 'حجم محموله به تفکیک مبادی',
    chart: DEFAULT_NEWSPAPER_CHART.map((point) => ({ ...point })),
    stats: DEFAULT_NEWSPAPER_STATS.map((stat) => ({ ...stat })),
    table: { ...DEFAULT_NEWSPAPER_TABLE, rows: DEFAULT_NEWSPAPER_TABLE.rows.map((row) => [...row]) },
    shots: DEFAULT_NEWSPAPER_SHOTS.map((shot) => ({ ...shot })),
  };
}

/** نرمال‌سازی امن داده‌ی روزنامه؛ هیچ فیلد کاربری دور ریخته نمی‌شود */
export function normalizeNewspaper(input: unknown): NewspaperData {
  const raw = (input ?? {}) as Partial<NewspaperData>;
  const chart = Array.isArray(raw.chart) ? raw.chart : [];
  const points = chart
    .slice(0, LIMITS.chartPoints)
    .map((point) => ({
      label: String(point?.label ?? '').trim().slice(0, 24),
      value: clampNumber(point?.value, 0, 0, LIMITS.chartValueMax),
    }))
    .filter((point) => point.label.length > 0);
  const stats = Array.isArray(raw.stats) ? raw.stats : [];
  const shots = Array.isArray(raw.shots) ? raw.shots : [];
  const normalizedShots = shots
    .slice(0, LIMITS.shots)
    .map((shot, index) => {
      const region = NEWSPAPER_REGIONS.includes(shot?.region as NewspaperRegion)
        ? (shot.region as NewspaperRegion)
        : 'headline';
      return {
        id: String(shot?.id ?? `shot-${index + 1}`),
        region,
        zoom: clampNumber(shot?.zoom, 1.6, LIMITS.zoomMin, LIMITS.zoomMax),
        ease: clampNumber(shot?.ease, 0.7, LIMITS.easeMin, LIMITS.easeMax),
        hold: clampNumber(shot?.hold, 2, LIMITS.holdMin, LIMITS.holdMax),
        highlight: String(shot?.highlight ?? '').trim().slice(0, 80) || undefined,
        count: Boolean(shot?.count),
        grow: Boolean(shot?.grow),
        reveal: Boolean(shot?.reveal),
      } satisfies NewspaperShot;
    });

  return {
    kicker: String(raw.kicker ?? '').trim().slice(0, 40) || 'پرونده‌ی ویژه',
    dateline: String(raw.dateline ?? '').trim().slice(0, 40),
    lead:
      raw.lead === undefined || raw.lead === null
        ? DEFAULT_NEWSPAPER_LEAD
        : String(raw.lead).trim().slice(0, LIMITS.leadChars),
    imageId: raw.imageId ? String(raw.imageId) : null,
    caption: String(raw.caption ?? '').trim().slice(0, LIMITS.captionChars),
    chartTitle: String(raw.chartTitle ?? '').trim().slice(0, 48),
    chart: points.length >= 2 ? points : DEFAULT_NEWSPAPER_CHART.map((point) => ({ ...point })),
    stats: (stats.length ? stats : DEFAULT_NEWSPAPER_STATS)
      .slice(0, LIMITS.stats)
      .map((stat) => ({
        label: String(stat?.label ?? '').trim().slice(0, 24),
        value: String(stat?.value ?? '').trim().slice(0, 12),
        hint: String(stat?.hint ?? '').trim().slice(0, 16) || undefined,
        icon: stat?.icon,
      })),
    table: normalizeTable(raw.table ?? DEFAULT_NEWSPAPER_TABLE),
    shots: normalizedShots.length ? normalizedShots : DEFAULT_NEWSPAPER_SHOTS.map((shot) => ({ ...shot })),
  };
}

/* ---------------------------------------------------------------------------
 * دوربین: زمان‌بندی نماها
 * ------------------------------------------------------------------------- */

export interface NewspaperPhase {
  shot: NewspaperShot;
  index: number;
  /** زمان شروع ورود دوربین (ثانیه، نسبت به شروع صحنه) */
  start: number;
  /** ورود دوربین تمام می‌شود و نگه‌داشتن آغاز می‌شود */
  holdStart: number;
  /** نگه‌داشتن تمام و بازگشت دوربین آغاز می‌شود */
  holdEnd: number;
  /** بازگشت دوربین تمام می‌شود */
  end: number;
}

/**
 * زمان‌بندی کامل نماها. اگر مجموع زمان نماها از مدت صحنه بیشتر شود، همه
 * با یک ضریب مساوی فشرده می‌شوند تا هیچ نمایی جا نیفتد؛ ترتیب و نسبت‌ها
 * دست‌نخورده می‌ماند.
 */
export function newspaperPhases(
  shots: NewspaperShot[],
  duration: number,
  intro = 0.5,
): { phases: NewspaperPhase[]; scale: number } {
  const list = shots.length ? shots : DEFAULT_NEWSPAPER_SHOTS;
  const raw = list.map((shot) => {
    const ease = clampNumber(shot.ease, 0.7, LIMITS.easeMin, LIMITS.easeMax);
    const hold = clampNumber(shot.hold, 2, LIMITS.holdMin, LIMITS.holdMax);
    return { ease, hold, out: Math.max(0.3, ease * 0.8) };
  });
  const needed = raw.reduce((sum, item) => sum + item.ease + item.hold + item.out, 0);
  const available = Math.max(0.6, duration - intro);
  const scale = needed > available ? available / needed : 1;
  let cursor = intro;
  const phases = list.map((shot, index) => {
    const item = raw[index];
    const ease = item.ease * scale;
    const hold = item.hold * scale;
    const out = item.out * scale;
    const start = cursor;
    const phase: NewspaperPhase = {
      shot,
      index,
      start,
      holdStart: start + ease,
      holdEnd: start + ease + hold,
      end: start + ease + hold + out,
    };
    cursor = phase.end;
    return phase;
  });
  return { phases, scale };
}

const smooth = (t: number): number => {
  const p = Math.min(1, Math.max(0, t));
  return p * p * (3 - 2 * p);
};

export interface NewspaperView {
  /** بزرگ‌نمایی فعلی دوربین (۱ = صفحه‌ی کامل) */
  scale: number;
  /** نقطه‌ی مرکز دوربین در فضای صفحه */
  fx: number;
  fy: number;
  /** نمای فعال (۰-پایه)؛ -۱ یعنی هنوز نمایی شروع نشده */
  index: number;
  /** پیشرفت نگه‌داشتن نما (۰ تا ۱) — انیمیشن‌های داخل نما از این می‌آیند */
  hold: number;
  /** پیشرفت کل همان نما (۰ تا ۱) — برای هایلایت/شمارنده‌ی داخل نما */
  progress: number;
  /** دوربین در حال بازگشت به صفحه است */
  returning: boolean;
}

/** وضعیت دوربین در زمان مشخص (ثانیه‌ی صحنه) */
export function newspaperView(phases: NewspaperPhase[], local: number): NewspaperView {
  const full = { x: 800, y: 470 };
  if (!phases.length) {
    return { scale: 1, fx: full.x, fy: full.y, index: -1, hold: 0, progress: 0, returning: false };
  }
  const t = Math.max(0, local);
  let active: NewspaperPhase | null = null;
  for (const phase of phases) {
    if (t < phase.end) {
      active = phase;
      break;
    }
  }
  if (!active) {
    return { scale: 1, fx: full.x, fy: full.y, index: -1, hold: 1, progress: 1, returning: false };
  }
  const rect = NEWSPAPER_REGION_RECTS[active.shot.region];
  const zoom = clampNumber(active.shot.zoom, 1.6, LIMITS.zoomMin, LIMITS.zoomMax);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const enter = Math.max(0.001, active.holdStart - active.start);
  const out = Math.max(0.001, active.end - active.holdEnd);
  let amount = 1;
  let returning = false;
  if (t < active.holdStart) {
    amount = smooth((t - active.start) / enter);
  } else if (t >= active.holdEnd) {
    amount = 1 - smooth((t - active.holdEnd) / out);
    returning = true;
  }
  const hold = t < active.holdStart ? 0 : t > active.holdEnd ? 1 : (t - active.holdStart) / Math.max(0.001, active.holdEnd - active.holdStart);
  return {
    scale: 1 + (zoom - 1) * amount,
    fx: full.x + (cx - full.x) * amount,
    fy: full.y + (cy - full.y) * amount,
    index: active.index,
    hold: Math.min(1, Math.max(0, hold)),
    progress: Math.min(1, Math.max(0, hold)),
    returning,
  };
}

/** عبارت هایلایت نمای فعال (برای نمایش در بازرسی و تست) */
export function activeShotHighlight(phases: NewspaperPhase[], local: number): string {
  const view = newspaperView(phases, local);
  if (view.index < 0) return '';
  return phases[view.index]?.shot.highlight?.trim() ?? '';
}
