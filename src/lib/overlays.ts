/**
 * المان‌های رویدادی (از ۱٫۹۵٫۰).
 *
 * پنج خانواده‌ی المان که روی پس‌زمینه‌ی هر صحنه‌ای می‌نشینند و مثل موشن‌گرافیک
 * تلویزیونی وارد می‌شوند: کالاوت با خط راهنما، حلقه‌های درصد، حباب‌های گفتگو،
 * تایمر/کرنومتر و ردیف آدمک‌های آماری. هر کدام انیمیشن و پیش‌فرض آماده دارد و
 * از پنل «المان‌ها» با دوبار کلیک یا کشیدن روی صحنه اضافه می‌شود.
 */

import type { OverlayAnim, OverlayExit, OverlayItem, OverlayKind, OverlayRow } from '../types';
import { ITEM_TIMING_MAX } from './layers';
import { EXIT_EFFECTS, ENTER_EFFECTS } from './itemFx';

export const OVERLAY_KINDS: OverlayKind[] = [
  'callout',
  'chart',
  'rings',
  'chat',
  'timer',
  'people',
];

export const OVERLAY_LABEL: Record<OverlayKind, string> = {
  callout: 'کالاوت با خط راهنما',
  rings: 'حلقه‌های درصد',
  chart: 'نمودار ستونی',
  chat: 'حباب‌های گفتگو',
  timer: 'تایمر و کرنومتر',
  people: 'ردیف آدمک آماری',
};

export const OVERLAY_NOTE: Record<OverlayKind, string> = {
  callout: 'نقطه، خط راهنما و جعبه‌ی برچسب',
  rings: 'سه حلقه با عدد در مرکز',
  chart: 'ستون‌های افقی با درصد — برای مقایسهٔ چند عدد',
  chat: 'پیام‌های پشت‌سرهم با آواتار',
  timer: 'دو بلوک عدد بزرگ با برچسب',
  people: 'ده آدمک در هر ردیف تا درصد',
};

/* ======================================================================
 * کاتالوگِ انیمیشنِ ورود/خروج (۲٫۰٫۵۲)
 *
 * خواستهٔ کاربر: «کاتالوگ انیمیشن ورود/خروج برای المان‌ها با زمان‌بندی روی همان
 * تایم‌لاین». ورود از همان ثانیهٔ شروعِ المان (همان ردیفی که در نوار زمان
 * می‌کشی) و خروج در انتهای پنجرهٔ نمایشش اجرا می‌شود؛ پس با کشیدنِ لبهٔ پایان،
 * زمانِ خروج هم جابه‌جا می‌شود.
 *
 * محاسبهٔ حرکت این‌جاست (نه در رندرر) تا هم رندرر نازک بماند و هم بدونِ بومِ
 * واقعی قابلِ تست باشد.
 * ====================================================================== */

/** طولِ انیمیشنِ ورود و خروج (ثانیه) */
export const OVERLAY_ENTER_SECONDS = 0.6;
export const OVERLAY_EXIT_SECONDS = 0.32;

export const OVERLAY_ENTER: Array<{ value: OverlayAnim; label: string; note: string }> = [
  { value: 'fade', label: 'محو', note: 'کم‌رنگ تا پررنگ، بدونِ حرکت' },
  { value: 'slide', label: 'سریدن', note: 'از پهلو به سمتِ لنگر می‌آید' },
  { value: 'rise', label: 'برخاستن', note: 'از پایین بالا می‌آید' },
  { value: 'pop', label: 'ترکیدن', note: 'از کوچک به اندازهٔ نهایی' },
  { value: 'zoom', label: 'زوم', note: 'زومِ آرام از دور' },
  { value: 'flip', label: 'چرخش', note: 'مثل کارت از لبه باز می‌شود' },
];

export const OVERLAY_EXIT: Array<{ value: OverlayExit; label: string; note: string }> = [
  { value: 'fade', label: 'محو', note: 'در پایانِ نمایش کم‌رنگ می‌شود' },
  { value: 'slide', label: 'سریدن', note: 'به پهلو از صحنه بیرون می‌رود' },
  { value: 'shrink', label: 'جمع‌شدن', note: 'کوچک می‌شود و می‌رود' },
  { value: 'drop', label: 'افتادن', note: 'به پایین می‌افتد' },
];

/** حالتِ المان در یک لحظه از انیمیشن (همه نسبت به مرکزِ لنگر) */
export interface OverlayPose {
  alpha: number;
  dx: number;
  dy: number;
  /** بزرگ‌نماییِ یکنواخت */
  scale: number;
  /** کشیدگیِ افقی (چرخشِ کارتی) */
  squash: number;
}

const POSE_NONE: OverlayPose = { alpha: 1, dx: 0, dy: 0, scale: 1, squash: 1 };

/** حالتِ ورود؛ `t` از ۰ (لحظهٔ شروع) تا ۱ (کامل) */
export function overlayEnterPose(
  anim: OverlayAnim | undefined,
  t: number,
  fromRight: boolean,
): OverlayPose {
  const k = clamp(t, 0, 1);
  const dir = fromRight ? 1 : -1;
  switch (anim) {
    case 'slide':
      return { alpha: clamp(k * 1.15, 0, 1), dx: dir * (1 - k) * 46, dy: (1 - k) * 10, scale: 1, squash: 1 };
    case 'rise':
      return { alpha: clamp(k * 1.3, 0, 1), dx: 0, dy: (1 - k) * 34, scale: 1, squash: 1 };
    case 'pop':
      return { alpha: 1, dx: 0, dy: 0, scale: 0.7 + 0.3 * k, squash: 1 };
    case 'zoom':
      return { alpha: 1, dx: 0, dy: 0, scale: 0.55 + 0.45 * k, squash: 1 };
    case 'flip':
      return { alpha: clamp(k * 1.2, 0, 1), dx: 0, dy: 0, scale: 1, squash: Math.max(0.06, k) };
    case 'fade':
    default:
      return { ...POSE_NONE, alpha: clamp(k * 1.2, 0, 1) };
  }
}

/** حالتِ خروج؛ `out` از ۰ (آخرین لحظهٔ نمایش) تا ۱ (ناپدید) */
export function overlayExitPose(
  animOut: OverlayExit | undefined,
  out: number,
  fromRight: boolean,
): OverlayPose {
  const k = clamp(out, 0, 1);
  const dir = fromRight ? 1 : -1;
  switch (animOut) {
    case 'slide':
      return { alpha: clamp(1 - k * 0.85, 0, 1), dx: dir * k * 60, dy: 0, scale: 1, squash: 1 };
    case 'shrink':
      return { alpha: clamp(1 - k, 0, 1), dx: 0, dy: 0, scale: 1 - 0.35 * k, squash: 1 };
    case 'drop':
      return { alpha: clamp(1 - k, 0, 1), dx: 0, dy: k * 44, scale: 1, squash: 1 };
    case 'fade':
    default:
      return { alpha: clamp(1 - k, 0, 1), dx: 0, dy: 0, scale: 1, squash: 1 };
  }
}

let counter = 0;
export function overlayId(prefix = 'ov'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** المان نمونه‌ی هر نوع؛ همان چیزی که با دوبار کلیک اضافه می‌شود */
export function overlayDemo(kind: OverlayKind): OverlayItem {
  switch (kind) {
    case 'callout':
      return {
        id: overlayId('callout'),
        kind,
        title: 'کالاوت تمیز',
        body: 'متن توضیح کوتاه برای همین نقطه؛ دو یا سه خط کافی است.',
        value: '۹۹ دلار',
        x: 0.62,
        y: 0.46,
        side: 'end',
      };
    case 'chart':
      return {
        id: overlayId('chart'),
        kind,
        title: 'سهم فروش',
        body: 'مقایسهٔ سریعِ سه قلم',
        x: 0.5,
        y: 0.52,
        rows: [
          { label: 'آنلاین', percent: 78 },
          { label: 'حضوری', percent: 54 },
          { label: 'نمایندگی', percent: 32 },
        ],
      };
    case 'rings':
      return {
        id: overlayId('rings'),
        kind,
        title: 'عوامل عملکرد',
        body: 'سه عامل اصلی',
        x: 0.5,
        y: 0.5,
        rows: [
          { label: 'مهارت خلاقیت', percent: 85 },
          { label: 'تفکر انتقادی', percent: 74 },
          { label: 'مدیریت', percent: 57 },
        ],
      };
    case 'chat':
      return {
        id: overlayId('chat'),
        kind,
        title: 'گفتگوی کوتاه',
        x: 0.62,
        y: 0.42,
        rows: [
          { label: 'این شنبه وقت داری؟', value: '۰۹:۳۹', side: 'them' },
          { label: 'آره، برنامه‌ای ندارم. چه خبر؟', value: '۰۹:۴۱', side: 'me' },
          { label: 'یک مسیر کوه‌نوردی تازه پیدا کردم', value: '۰۹:۴۳', side: 'them' },
        ],
      };
    case 'timer':
      return {
        id: overlayId('timer'),
        kind,
        title: 'شمارش زنده',
        x: 0.5,
        y: 0.45,
        rows: [
          { label: 'تایمر', value: '۱۵:۰۹:۱۹' },
          { label: 'کرنومتر', value: '۰۰:۰۳' },
        ],
      };
    case 'people':
    default:
      return {
        id: overlayId('people'),
        kind: 'people',
        title: 'آمار اشتغال',
        body: 'امسال',
        x: 0.5,
        y: 0.42,
        rows: [
          { label: 'مردان', percent: 74 },
          { label: 'زنان', percent: 54 },
        ],
      };
  }
}

function cleanRows(value: unknown): OverlayRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((row) => row && typeof row === 'object')
    .map((row) => {
      const input = row as Partial<OverlayRow>;
      const percent = Number(input.percent);
      const cleaned: OverlayRow = {
        label: String(input.label ?? '').trim().slice(0, 60),
      };
      const text = String(input.value ?? '').trim().slice(0, 24);
      if (text) cleaned.value = text;
      if (Number.isFinite(percent)) cleaned.percent = clamp(percent, 0, 100);
      if (input.side === 'me' || input.side === 'them') cleaned.side = input.side;
      return cleaned;
    })
    .filter((row) => row.label.length > 0)
    .slice(0, 5);
}

/** نرمال‌سازی المان (پروژه‌های قدیمی و ورودی دستی خراب نشکند) */
export function normalizeOverlay(value: unknown): OverlayItem | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Partial<OverlayItem>;
  const kind = OVERLAY_KINDS.includes(input.kind as OverlayKind)
    ? (input.kind as OverlayKind)
    : 'callout';
  const num = (raw: unknown, fallback: number, min: number, max: number): number => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return clamp(parsed, min, max);
  };
  const overlay: OverlayItem = {
    id: String(input.id ?? '').trim() || overlayId(kind),
    kind,
    title: String(input.title ?? '').trim().slice(0, 40) || OVERLAY_LABEL[kind],
    x: num(input.x, 0.5, 0, 1),
    y: num(input.y, 0.46, 0, 1),
    scale: num(input.scale, 1, 0.5, 1.6),
  };
  const body = String(input.body ?? '').trim().slice(0, 180);
  if (body) overlay.body = body;
  const label = String(input.value ?? '').trim().slice(0, 24);
  if (label) overlay.value = label;
  const percent = Number(input.percent);
  if (Number.isFinite(percent)) overlay.percent = clamp(percent, 0, 100);
  if (
    input.side === 'start' ||
    input.side === 'end' ||
    input.side === 'top' ||
    input.side === 'bottom'
  ) {
    overlay.side = input.side;
  }
  const rows = cleanRows(input.rows);
  if (rows.length) overlay.rows = rows;
  /**
   * ظاهرِ آزاد و زمان‌بندیِ المان (۲٫۰٫۴۹): چرخش، شفافیت، افکتِ ورود و
   * شروع/مدت. خالی‌بودن‌شان یعنی همان رفتارِ خودکارِ قبلی.
   */
  const rotate = Number(input.rotate);
  if (Number.isFinite(rotate) && Math.abs(rotate) > 0.01) {
    overlay.rotate = Math.round(clamp(rotate, -45, 45) * 10) / 10;
  }
  const opacity = Number(input.opacity);
  if (Number.isFinite(opacity) && opacity < 0.99) {
    overlay.opacity = Math.round(clamp(opacity, 0.1, 1) * 100) / 100;
  }
  if (ENTER_EFFECTS.includes(input.anim as OverlayAnim)) {
    overlay.anim = input.anim;
  }
  if (EXIT_EFFECTS.includes(input.animOut as OverlayExit)) {
    overlay.animOut = input.animOut;
  }
  const start = Number(input.start);
  if (input.start !== null && input.start !== undefined && Number.isFinite(start)) {
    overlay.start = Math.round(clamp(start, 0, ITEM_TIMING_MAX) * 100) / 100;
  }
  const duration = Number(input.duration);
  if (input.duration !== null && input.duration !== undefined && Number.isFinite(duration)) {
    overlay.duration = Math.round(clamp(duration, 0.1, ITEM_TIMING_MAX) * 100) / 100;
  }
  return overlay;
}

export function normalizeOverlays(value: unknown): OverlayItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(normalizeOverlay)
    .filter((item): item is OverlayItem => Boolean(item))
    .slice(0, 6);
}

/**
 * المانِ تازه در محلِ «خطِ زمان» (۲٫۰٫۵۱).
 *
 * خواستهٔ کاربر: «المانِ جدید در محلِ خطِ زمان درج شود؛ یعنی از همان ثانیه‌ای که
 * نشانگر ایستاده شروع شود». اگر ثانیه در دسترس نباشد، همان چیدمانِ خودکار
 * (بدونِ `start`) می‌ماند تا رفتارِ قبلی عوض نشود.
 */
export function overlayAt(kind: OverlayKind, at?: number | null): OverlayItem {
  const item = overlayDemo(kind);
  if (typeof at !== 'number' || !Number.isFinite(at)) return item;
  const start = Math.round(Math.min(ITEM_TIMING_MAX, Math.max(0, at)) * 10) / 10;
  return { ...item, start };
}
