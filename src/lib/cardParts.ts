/**
 * انیمیشنِ قسمت‌های یک کارت (۲٫۱٫۰).
 *
 * خواستهٔ کاربر: «هر کارت قسمت‌های مختلفی دارد — عنوان، آیکون، مقدار، توضیحات —
 * و انیمیشن‌ها باید برای هر قسمت جدا قابلِ تنظیم باشد؛ مثلاً کارت بسته وارد
 * شود، کشویی باز شود، متن هایلایت شود، عدد شمارش شود و همین مراحل به‌صورت
 * معکوس هم قابلِ تنظیم باشد. همه با ease-in-out.»
 *
 * این ماژول فقط حساب می‌کند (بدونِ بوم) تا هم رندرر نازک بماند و هم بشود
 * بدونِ مرورگر تستش کرد. هر قسمت یک `StatPartFx` دارد و حالتش در هر لحظه از
 * همان `overlayEnterPose` کاتالوگِ انیمیشن می‌آید.
 */

import type { EasingName } from './motion';
import { EASINGS } from './motion';
import { overlayEnterPose, type OverlayPose } from './overlays';
import type { StatFlow, StatItem, StatPart, StatPartFx } from '../types';

/** ترتیبِ طبیعیِ قسمت‌ها: کارت باز می‌شود، بعد عنوان/آیکون، بعد عدد، بعد توضیح */
export const STAT_PART_ORDER: StatPart[] = ['title', 'icon', 'value', 'desc'];

export const STAT_PART_LABEL: Record<StatPart, string> = {
  title: 'عنوان',
  icon: 'آیکون',
  value: 'مقدار (عدد)',
  desc: 'توضیحات',
};

export const STAT_PART_NOTE: Record<StatPart, string> = {
  title: 'برچسبِ بالای کارت؛ با «هایلایت» نوارِ رنگی پشتش کشیده می‌شود',
  icon: 'نشانِ گوشهٔ کارت؛ «ترکیدن» برای آیکون طبیعی‌تر است',
  value: 'عددِ بزرگ؛ با تاکیدِ «شمارش» از صفر تا مقدار نهایی می‌شمارد',
  desc: 'متنِ توضیحِ زیر عدد',
};

/** پیش‌فرضِ هر قسمت — همان چیزی که با «ترتیبِ نمونه» هم نوشته می‌شود */
export const DEFAULT_PART_FX: Record<StatPart, StatPartFx> = {
  title: { enter: 'rise', delay: 0, duration: 0.5, emphasis: 'highlight', order: 1 },
  icon: { enter: 'pop', delay: 0.06, duration: 0.45, emphasis: 'none', order: 2 },
  value: { enter: 'rise', delay: 0.16, duration: 0.6, emphasis: 'count', order: 3 },
  desc: { enter: 'fade', delay: 0.3, duration: 0.45, emphasis: 'none', order: 4 },
};

/**
 * فهرستِ کاملِ انیمیشن‌ها برای هر قسمت (۲٫۱٫۳).
 *
 * خواستهٔ کاربر: «عددی که افزایشی/کاهشی نشان داده می‌شود از منوی انیمیشن
 * قابلِ انتخاب نیست؛ کادرِ انیمیشن‌ها را کامل بگذار». پس شمارشِ افزایشی و
 * کاهشی هم مثل بقیهٔ افکت‌ها در همان منو می‌آیند و انتخاب‌شان مقدارِ
 * `emphasis` را ست می‌کند.
 */
export type PartEffectId = StatPartFx['enter'] | 'countUp' | 'countDown';

export const PART_EFFECTS: Array<{ value: PartEffectId; label: string; note: string }> = [
  { value: 'fade', label: 'محو', note: 'کم‌رنگ تا پررنگ، بدونِ حرکت' },
  { value: 'rise', label: 'برخاستن', note: 'از پایین بالا می‌آید' },
  { value: 'slide', label: 'سریدن', note: 'از پهلو می‌آید' },
  { value: 'pop', label: 'ترکیدن', note: 'از کوچک به اندازهٔ نهایی' },
  { value: 'zoom', label: 'زوم', note: 'زومِ آرام از دور' },
  { value: 'flip', label: 'چرخش', note: 'مثل کارت از لبه باز می‌شود' },
  { value: 'countUp', label: 'شمارشِ افزایشی', note: 'از صفر تا عددِ نهایی' },
  { value: 'countDown', label: 'شمارشِ کاهشی', note: 'از بالاتر از عدد به مقدارِ نهایی' },
];

/** easingهای قابلِ انتخاب برای هر قسمت */
export const PART_EASINGS: Array<{ value: NonNullable<StatPartFx['easing']>; label: string }> = [
  { value: 'smooth', label: 'نرم (ease-in-out)' },
  { value: 'gentle', label: 'آرام' },
  { value: 'snappy', label: 'قاطع' },
  { value: 'dramatic', label: 'سینمایی' },
  { value: 'linear', label: 'خطی' },
];

export const DEFAULT_STAT_FLOW: StatFlow = { order: 'forward', gap: 0.06 };

/** سقف/کفِ زمان‌ها تا پروژهٔ خراب، صحنه را قفل نکند */
export const PART_DELAY_MAX = 3;
export const PART_DURATION_MIN = 0.15;
export const PART_DURATION_MAX = 2;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const finite = (value: unknown): number | null => {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const ENTERS = ['fade', 'slide', 'rise', 'pop', 'zoom', 'flip'] as const;

/** نرمال‌سازیِ یک قسمت؛ ورودیِ خراب به پیش‌فرضِ همان قسمت برمی‌گردد */
export function normalizePartFx(part: StatPart, raw: Partial<StatPartFx> | null | undefined): StatPartFx {
  const base = DEFAULT_PART_FX[part];
  if (!raw) return { ...base };
  const enter = ENTERS.includes(raw.enter as (typeof ENTERS)[number])
    ? (raw.enter as StatPartFx['enter'])
    : base.enter;
  const delay = finite(raw.delay);
  const duration = finite(raw.duration);
  const emphasis =
    raw.emphasis === 'highlight' ||
    raw.emphasis === 'count' ||
    raw.emphasis === 'countDown' ||
    raw.emphasis === 'none'
      ? raw.emphasis
      : base.emphasis;
  const order = finite(raw.order);
  const easing = PART_EASINGS.some((entry) => entry.value === raw.easing)
    ? raw.easing
    : undefined;
  return {
    enter,
    delay: clamp(delay ?? base.delay, 0, PART_DELAY_MAX),
    duration: clamp(duration ?? base.duration, PART_DURATION_MIN, PART_DURATION_MAX),
    emphasis,
    order: clamp(Math.round(order ?? base.order ?? 1), 1, STAT_PART_ORDER.length),
    easing,
  };
}

/** فقط قسمت‌هایی که کاربر تنظیم کرده؛ برای ذخیره‌سازیِ کم‌حجم */
export function normalizeStatParts(
  raw: Partial<Record<StatPart, StatPartFx>> | null | undefined,
): Partial<Record<StatPart, StatPartFx>> | null {
  if (!raw) return null;
  const out: Partial<Record<StatPart, StatPartFx>> = {};
  let any = false;
  for (const part of STAT_PART_ORDER) {
    const entry = raw[part];
    if (!entry) continue;
    out[part] = normalizePartFx(part, entry);
    any = true;
  }
  return any ? out : null;
}

/** آیا این کارت انیمیشنِ قسمتی دارد؟ */
export function hasStatParts(item: StatItem): boolean {
  return Boolean(item.parts && Object.keys(item.parts).length);
}

/** تنظیماتِ مؤثرِ یک قسمت (پیش‌فرض + چیزی که کاربر گذاشته) */
export function partFxOf(item: StatItem, part: StatPart): StatPartFx {
  return normalizePartFx(part, item.parts?.[part]);
}

/** تنظیماتِ مؤثرِ همهٔ قسمت‌های یک کارت */
export function allPartFx(item: StatItem): Record<StatPart, StatPartFx> {
  const out = {} as Record<StatPart, StatPartFx>;
  for (const part of STAT_PART_ORDER) out[part] = partFxOf(item, part);
  return out;
}

export function normalizeStatFlow(raw: StatFlow | null | undefined): StatFlow | null {
  if (!raw) return null;
  const order = raw.order === 'reverse' ? 'reverse' : 'forward';
  const gap = finite(raw.gap);
  return { order, gap: clamp(gap ?? DEFAULT_STAT_FLOW.gap, 0, 1) };
}

/**
 * زمان‌بندیِ قسمت‌ها برای یک کارت.
 *
 * `reverse` همان مراحل را برعکس می‌چیند: کل بازهٔ زمانیِ کارت حفظ می‌شود و
 * هر قسمت، آینه‌ی خودش را می‌گیرد (آخرین قسمتِ طبیعی، اول می‌آید) — با
 * `gap` می‌شود بین‌شان فاصله انداخت.
 */
export interface PartWindow {
  part: StatPart;
  /** شروع نسبت به ورودِ کارت (ثانیه) */
  start: number;
  duration: number;
}

export function partSchedule(
  item: StatItem,
  flow: StatFlow | null | undefined,
): PartWindow[] {
  const fx = allPartFx(item);
  /**
   * ترتیبِ دستی (۲٫۱٫۳): اگر کاربر با فلش‌ها ترتیبِ قسمت‌ها را عوض کند،
   * `order` ذخیره می‌شود و پنجره‌ها بر همان اساس چیده می‌شوند؛ `delay` هر
   * قسمت هم هنگامِ جابه‌جایی با هم عوض می‌شود تا زمان‌بندی هم‌خوان بماند.
   */
  const ordered = [...STAT_PART_ORDER].sort((a, b) => {
    const oa = fx[a].order ?? STAT_PART_ORDER.indexOf(a) + 1;
    const ob = fx[b].order ?? STAT_PART_ORDER.indexOf(b) + 1;
    return oa - ob;
  });
  const natural = ordered.map((part) => ({
    part,
    start: fx[part].delay,
    duration: fx[part].duration,
  }));
  const normalized = normalizeStatFlow(flow);
  if (!normalized || normalized.order !== 'reverse') return natural;
  const span = natural.reduce((max, entry) => Math.max(max, entry.start + entry.duration), 0);
  const reversed = [...natural].reverse().map((entry, index) => ({
    part: entry.part,
    start: Math.max(0, span - entry.start - entry.duration + index * normalized.gap),
    duration: entry.duration,
  }));
  return reversed.sort((a, b) => STAT_PART_ORDER.indexOf(a.part) - STAT_PART_ORDER.indexOf(b.part));
}

export interface PartPose {
  pose: OverlayPose;
  /** پیشرفتِ ۰..۱ (برای شمارشِ عدد و هایلایت) */
  progress: number;
}

/**
 * حالتِ یک قسمت در لحظهٔ `elapsed` (ثانیه از ورودِ کارت).
 * همهٔ حرکت‌ها با همان easing پروژه (پیش‌فرض: ease-in-out) میان‌یابی می‌شوند.
 */
export function partPose(
  fx: StatPartFx,
  elapsed: number,
  easing: EasingName = 'smooth',
): PartPose {
  const duration = Math.max(0.05, fx.duration);
  const curve = EASINGS[fx.easing ?? easing] ?? EASINGS.smooth;
  const raw = (elapsed - fx.delay) / duration;
  const progress = raw <= 0 ? 0 : raw >= 1 ? 1 : curve(raw);
  return { pose: overlayEnterPose(fx.enter, progress, true), progress };
}

/** هایلایتِ عنوان: پیشرفتِ کشیده‌شدنِ نوارِ رنگی پشتِ متن (۰..۱) */
export function highlightProgress(
  item: StatItem,
  part: StatPart,
  elapsed: number,
): number {
  const fx = partFxOf(item, part);
  if (fx.emphasis !== 'highlight') return 0;
  const start = fx.delay + fx.duration * 0.6;
  const span = Math.max(0.25, fx.duration * 0.9);
  const raw = (elapsed - start) / span;
  return raw <= 0 ? 0 : raw >= 1 ? 1 : raw * raw * (3 - 2 * raw);
}

/** عددی که باید در این لحظه نمایش داده شود (۰..۱ برای `animateStatValue`) */
export function countProgress(item: StatItem, elapsed: number): number {
  const fx = partFxOf(item, 'value');
  if (fx.emphasis !== 'count' && fx.emphasis !== 'countDown') return 1;
  const { progress } = partPose(fx, elapsed);
  return progress;
}

/**
 * کسرِ شروعِ شمارش: صفر برای «افزایشی» (از صفر تا عدد) و ۱٫۷۵ برای
 * «کاهشی» (از بالاتر از عدد به مقدارِ نهایی می‌رسد).
 */
export function countFromFactor(item: StatItem): number {
  return partFxOf(item, 'value').emphasis === 'countDown' ? 1.75 : 0;
}

/** «ترتیبِ نمونه» — همان زنجیره‌ای که کاربر نوشت */
export function sampleParts(): Record<StatPart, StatPartFx> {
  return {
    title: { ...DEFAULT_PART_FX.title },
    icon: { ...DEFAULT_PART_FX.icon },
    value: { ...DEFAULT_PART_FX.value },
    desc: { ...DEFAULT_PART_FX.desc },
  };
}
