/**
 * کاور / تصویر شاخص — از ۱٫۷۰٫۰.
 *
 * کاور از خود خروجی ساخته می‌شود: یک فریم واقعی از صحنه، به‌علاوه‌ی پرده‌ی
 * تیره و عنوان/زیرعنوان/تاریخ/برند. هیچ‌چیز در پروژه تغییر نمی‌کند و هیچ
 * فایلی هم ذخیره نمی‌شود؛ خروجی فقط یک تصویر PNG یا JPEG است.
 */
import type { Project, SceneSpan } from '../types';
import { formatJDate, todayJalali } from './report';
import { normalizeAspect, type AspectId } from './aspect';

export type CoverLayout = 'bottom' | 'center' | 'panel';

export interface CoverStyle {
  /** نسبت تصویر کاور (مستقل از نسبت پروژه) */
  aspect: AspectId;
  /** جای متن */
  layout: CoverLayout;
  /** شدت پرده‌ی تیره روی فریم (۰ تا ۱) */
  scrim: number;
  /** عنوان سفارشی؛ خالی = عنوان پروژه */
  title: string;
  /** زیرعنوان سفارشی؛ خالی = زیرعنوان پروژه */
  subtitle: string;
  showKicker: boolean;
  showDate: boolean;
  showBrand: boolean;
  /** زمان فریم پس‌زمینه (ثانیه) */
  time: number;
  format: 'png' | 'jpeg';
}

export const DEFAULT_COVER: CoverStyle = {
  aspect: 'wide',
  layout: 'bottom',
  scrim: 0.55,
  title: '',
  subtitle: '',
  showKicker: true,
  showDate: true,
  showBrand: true,
  time: 0,
  format: 'png',
};

export const COVER_LAYOUTS: Array<{ value: CoverLayout; label: string }> = [
  { value: 'bottom', label: 'پایین قاب' },
  { value: 'center', label: 'وسط قاب' },
  { value: 'panel', label: 'کارت شیشه‌ای' },
];

export const COVER_ASPECTS: Array<{ value: AspectId; label: string }> = [
  { value: 'wide', label: '۱۶:۹' },
  { value: 'square', label: '۱:۱' },
  { value: 'vertical', label: '۹:۱۶' },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const isLayout = (value: unknown): value is CoverLayout =>
  value === 'bottom' || value === 'center' || value === 'panel';

/** نرمال‌سازی تنظیم کاور؛ ورودی نامعتبر به پیش‌فرض برمی‌گردد */
export function normalizeCover(value: unknown): CoverStyle {
  const input = (value ?? {}) as Partial<CoverStyle>;
  return {
    aspect: normalizeAspect(input.aspect ?? DEFAULT_COVER.aspect),
    layout: isLayout(input.layout) ? input.layout : DEFAULT_COVER.layout,
    scrim: Number.isFinite(Number(input.scrim))
      ? clamp(Number(input.scrim), 0, 1)
      : DEFAULT_COVER.scrim,
    title: typeof input.title === 'string' ? input.title.slice(0, 120) : '',
    subtitle: typeof input.subtitle === 'string' ? input.subtitle.slice(0, 180) : '',
    showKicker: input.showKicker !== false,
    showDate: input.showDate !== false,
    showBrand: input.showBrand !== false,
    time: Number.isFinite(Number(input.time)) ? Math.max(0, Number(input.time)) : 0,
    format: input.format === 'jpeg' ? 'jpeg' : 'png',
  };
}

/** متن‌هایی که روی کاور می‌نشیند؛ خالی‌ها حذف می‌شوند */
export interface CoverText {
  kicker: string;
  title: string;
  subtitle: string;
  brand: string;
  date: string;
}

/** «گزارش فصلی · زمستان ۱۴۰۴» فقط وقتی صحنه‌ی عنوان کیکر دارد */
export function projectKicker(project: Project): string {
  const first = project.scenes[0];
  if (!first || first.kind !== 'title') return '';
  return ((first as { kicker?: string }).kicker ?? '').trim();
}

export function coverText(project: Project, style: CoverStyle, now: Date = new Date()): CoverText {
  const title = (style.title.trim() || project.title || 'ارائه').trim();
  const subtitle = (style.subtitle.trim() || project.subtitle || '').trim();
  return {
    kicker: style.showKicker ? projectKicker(project) : '',
    title,
    subtitle,
    brand: style.showBrand ? (project.brand ?? '').trim() : '',
    date: style.showDate ? formatJDate(todayJalali(now)) : '',
  };
}

/**
 * زمان پیشنهادی فریم: وسطِ اولین صحنه‌ی تصویری (نقشه/هایلایت/آلبوم) و اگر
 * چنین صحنه‌ای نبود، ۴۰٪ صحنه‌ی اول. برای کاورِ دمو یک نمای نقشه درمی‌آید.
 */
export function suggestCoverTime(spans: SceneSpan[]): number {
  if (!spans.length) return 0;
  const visual = spans.find((span) =>
    span.scene.kind === 'map' || span.scene.kind === 'highlight' || span.scene.kind === 'gallery' || span.scene.kind === 'focus',
  );
  const span = visual ?? spans[0];
  const ratio = visual ? 0.55 : 0.4;
  return Math.min(span.end - 0.2, span.start + span.duration * ratio);
}

/** زمان فریم داخل بازه‌ی ارائه نگه داشته می‌شود */
export function clampCoverTime(time: number, total: number): number {
  return clamp(Number.isFinite(time) ? time : 0, 0, Math.max(0, total));
}

/** نام فایل امن برای دانلود */
export function coverFileName(project: Project, style: CoverStyle, now: Date = new Date()): string {
  const slug = (project.title || 'cover')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50)
    .replace(/^-|-$/g, '');
  const jdate = todayJalali(now);
  const stamp = `${jdate.y}-${String(jdate.m).padStart(2, '0')}-${String(jdate.d).padStart(2, '0')}`;
  const ext = style.format === 'jpeg' ? 'jpg' : 'png';
  return `${slug || 'cover'}-cover-${stamp}.${ext}`;
}

/** نمایش نسبت کاور در UI */
export function coverAspectLabel(aspect: AspectId): string {
  return COVER_ASPECTS.find((item) => item.value === normalizeAspect(aspect))?.label ?? '۱۶:۹';
}

/**
 * نسخه‌ی پروژه برای گرفتن فریم کاور: زیرنویس، واترمارک و نوار پیشرفت خاموش.
 * کاور یک پوستر است؛ نام برند را خودِ کاور می‌نویسد و زیرنویس هم فقط برای
 * پخش است. بقیه‌ی تنظیم‌ها (نقشه، تم، حرکت) دست‌نخورده می‌مانند.
 */
export function coverFrameProject(project: Project): Project {
  return {
    ...project,
    // نام برند را خود کاور می‌نویسد؛ وگرنه دو بار در یک قاب می‌آید
    brand: '',
    watermark: false,
    showProgress: false,
    narration: { ...project.narration, captions: false },
  };
}
