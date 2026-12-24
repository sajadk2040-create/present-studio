/**
 * ویجت‌های داشبورد (از ۱٫۹۴٫۰).
 *
 * هر ویجت یک کارت کوچک و مستقل است: نمودار میله‌ای، نوار پیشرفت، عدد کلیدی،
 * دونات، نمودار خطی و گیج. ویجت‌ها روی «تخته»ی یک صحنه می‌نشینند، هر کدام
 * انیمیشن ورود/خروج خودشان را دارند و صحنه می‌تواند یکی‌یکی روی آن‌ها فوکس
 * کند (بقیه بلور می‌شوند).
 */

import type { Widget, WidgetKind } from '../types';

export const WIDGET_KINDS: WidgetKind[] = ['bars', 'progress', 'kpi', 'donut', 'line', 'gauge'];

export const WIDGET_LABEL: Record<WidgetKind, string> = {
  bars: 'نمودار میله‌ای',
  progress: 'نوار پیشرفت',
  kpi: 'عدد کلیدی',
  donut: 'دونات',
  line: 'نمودار خطی',
  gauge: 'گیج درصد',
};

export const WIDGET_NOTE: Record<WidgetKind, string> = {
  bars: 'ستون‌های ساعت‌به‌ساعت با رشد پله‌ای',
  progress: 'دو ردیف نوار که یکی‌یکی پر می‌شوند',
  kpi: 'یک عدد بزرگ با برچسب روند',
  donut: 'حلقه‌ی درصد با عدد در مرکز',
  line: 'خط روند با سطح رنگ‌شده',
  gauge: 'کمان درصد با عقربه‌ی ساده',
};

let counter = 0;
export function widgetId(prefix = 'w'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

/** ویجت نمونه‌ی هر نوع؛ همان چیزی که با دوبار کلیک/درگ به صحنه می‌آید */
export function widgetDemo(kind: WidgetKind): Widget {
  const id = widgetId(kind);
  switch (kind) {
    case 'bars':
      return {
        id,
        kind,
        title: 'تحلیل روزانه',
        value: '۱۶٫۳۰',
        note: 'هدف محقق شد',
        series: [
          { label: '۸:۳۰', value: 42 },
          { label: '۹:۳۰', value: 58 },
          { label: '۱۰:۳۰', value: 74 },
          { label: '۱۱:۳۰', value: 50 },
          { label: '۱۲:۳۰', value: 62 },
          { label: '۱۳:۳۰', value: 88 },
          { label: '۱۴:۳۰', value: 55 },
        ],
      };
    case 'progress':
      return {
        id,
        kind,
        title: 'پرداخت‌های در جریان',
        value: 'امروز',
        bars: [
          { label: 'هشدار پرداخت', value: 46 },
          { label: 'مانده‌ی بدهی', value: 72 },
        ],
      };
    case 'kpi':
      return {
        id,
        kind,
        title: 'درآمد کل',
        value: '۶۳۱ میلیون',
        note: '۱۸٪-',
        trend: 'down',
      };
    case 'donut':
      return {
        id,
        kind,
        title: 'فروش مشتریان',
        value: '۴۵۷',
        percent: 35,
        note: '۳۵٪ سهم',
      };
    case 'line':
      return {
        id,
        kind,
        title: 'نمای درآمد',
        value: '۱۲ ماه',
        series: [
          { label: 'فرو', value: 22 },
          { label: 'ارد', value: 26 },
          { label: 'خرد', value: 24 },
          { label: 'تیر', value: 31 },
          { label: 'مرد', value: 28 },
          { label: 'شهر', value: 41 },
          { label: 'مهر', value: 19 },
          { label: 'آبا', value: 26 },
          { label: 'آذر', value: 37 },
        ],
      };
    case 'gauge':
    default:
      return {
        id,
        kind: 'gauge',
        title: 'هدف ماهانه',
        value: '۸۹٪',
        percent: 89,
        note: '۲۴٪+',
        trend: 'up',
      };
  }
}

const clampNum = (value: unknown, min: number, max: number, fallback: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const cleanPoints = (value: unknown, limit: number): Array<{ label: string; value: number }> => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const point = item as { label?: unknown; value?: unknown };
      return {
        label: String(point.label ?? '').trim().slice(0, 14),
        value: clampNum(point.value, 0, 1000, 0),
      };
    })
    .filter((point) => point.label.length > 0)
    .slice(0, limit);
};

/** نرمال‌سازی یک ویجت (پروژه‌های قدیمی/ورودی دستی خراب نشکند) */
export function normalizeWidget(value: unknown): Widget | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Partial<Widget>;
  const kind = WIDGET_KINDS.includes(input.kind as WidgetKind)
    ? (input.kind as WidgetKind)
    : 'kpi';
  const title = String(input.title ?? '').trim().slice(0, 40) || WIDGET_LABEL[kind];
  const widget: Widget = {
    id: String(input.id ?? '').trim() || widgetId(kind),
    kind,
    title,
    value: String(input.value ?? '').trim().slice(0, 24),
  };
  const percent = Number(input.percent);
  if (Number.isFinite(percent)) widget.percent = clampNum(percent, 0, 100, 0);
  const note = String(input.note ?? '').trim().slice(0, 24);
  if (note) widget.note = note;
  if (input.trend === 'up' || input.trend === 'down') widget.trend = input.trend;
  const series = cleanPoints(input.series, 12);
  if (series.length) widget.series = series;
  const bars = cleanPoints(input.bars, 4);
  if (bars.length) widget.bars = bars;
  return widget;
}

export function normalizeWidgets(value: unknown): Widget[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(normalizeWidget)
    .filter((item): item is Widget => Boolean(item))
    .slice(0, 6);
}
