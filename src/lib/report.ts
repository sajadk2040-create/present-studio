/**
 * عناصر گزارشی (از ۱٫۶۲٫۰): بازه‌ی زمانی روی تقویم شمسی، فهرست کارهای
 * انجام‌شده، کارهای باقی‌مانده و زمان‌بندی مرحله‌ای.
 *
 * تبدیل تاریخ شمسی ↔ میلادی بر پایه‌ی الگوریتم شناخته‌شده‌ی جلالی است
 * (بدون وابستگی بیرونی) تا در مرورگر، در ضبط ویدیو و در تست‌ها یک عدد
 * دربیاید. همه‌ی تاریخ‌ها بدون ساعت‌اند؛ مقایسه و فاصله با «شماره‌ی روز»
 * انجام می‌شود تا سال کبیسه و ماه‌های ۳۱/۳۰/۲۹ درست حساب شوند.
 */

export interface JDate {
  y: number;
  m: number;
  d: number;
}

export type ReportMode = 'range' | 'done' | 'todo' | 'gantt';

export const REPORT_MODES: ReportMode[] = ['range', 'done', 'todo', 'gantt'];

export const REPORT_MODE_LABELS: Record<ReportMode, string> = {
  range: 'بازه‌ی زمانی',
  done: 'کارهای انجام‌شده',
  todo: 'کارهای باقی‌مانده',
  gantt: 'زمان‌بندی مرحله‌ای',
};

export const REPORT_MODE_HINTS: Record<ReportMode, string> = {
  range: 'تقویم شمسی با بازه‌ی انتخاب‌شده؛ روزها یکی‌یکی روشن می‌شوند',
  done: 'هر کار با تیک و خط‌خوردگی؛ شمارنده و نوار پیشرفت',
  todo: 'کارهای مانده با دایره‌ی خالی، مسئول و حلقه‌ی درصد پیشرفت',
  gantt: 'هر کار یک سهم از بازه؛ انجام‌شده‌ها پر و مانده‌ها خط‌چین',
};

export interface ReportItem {
  text: string;
  done: boolean;
  /** مسئول یا کارگروه؛ خالی = نمایش داده نمی‌شود */
  owner: string;
}

export interface ReportData {
  mode: ReportMode;
  start: JDate;
  end: JDate;
  items: ReportItem[];
  /** نمایش درصد و نوار پیشرفت */
  showPercent: boolean;
}

/* ---------------- تقویم شمسی ---------------- */

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394,
  2456, 3178,
];

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

/** هفته‌ی ایرانی از شنبه شروع می‌شود */
export const JALALI_WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export const JALALI_WEEKDAYS_LONG = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
];

/** کبیسه بودن سال شمسی */
export function isJalaliLeap(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

/** شماره‌ی روز مطلق (هم‌مبنا با تقویم میلادی) */
export function jdateToDay(date: JDate): number {
  const r = jalCal(date.y);
  return g2d(r.gy, 3, r.march) + (date.m - 1) * 31 - div(date.m, 7) * (date.m - 7) + date.d - 1;
}

export function dayToJdate(day: number): JDate {
  const gy = d2g(day).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = day - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { y: jy, m: 1 + div(k, 31), d: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { y: jy, m: 7 + div(k, 30), d: mod(k, 30) + 1 };
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

/** روز هفته؛ شنبه = ۰ */
export function jalaliWeekday(date: JDate): number {
  const g = d2g(jdateToDay(date));
  return (new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay() + 1) % 7;
}

export function todayJalali(now: Date = new Date()): JDate {
  const gy = now.getFullYear();
  const gm = now.getMonth() + 1;
  const gd = now.getDate();
  return dayToJdate(g2d(gy, gm, gd));
}

/** خانه‌های یک ماه برای جدول تقویم؛ خانه‌ی خالی = null */
export function monthGrid(jy: number, jm: number): Array<JDate | null> {
  const length = jalaliMonthLength(jy, jm);
  const offset = jalaliWeekday({ y: jy, m: jm, d: 1 });
  const cells: Array<JDate | null> = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let day = 1; day <= length; day += 1) cells.push({ y: jy, m: jm, d: day });
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function nextMonth(jy: number, jm: number): { y: number; m: number } {
  return jm === 12 ? { y: jy + 1, m: 1 } : { y: jy, m: jm + 1 };
}

export function prevMonth(jy: number, jm: number): { y: number; m: number } {
  return jm === 1 ? { y: jy - 1, m: 12 } : { y: jy, m: jm - 1 };
}

const faDigits = (value: string): string =>
  value.replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

const pad2 = (value: number): string => (value < 10 ? `0${value}` : String(value));

export function jdateKey(date: JDate): number {
  return date.y * 10000 + date.m * 100 + date.d;
}

export function compareJDate(a: JDate, b: JDate): number {
  return jdateKey(a) - jdateKey(b);
}

/** «۱۴۰۵/۰۹/۱۷» */
export function formatJDate(date: JDate): string {
  return faDigits(`${date.y}/${pad2(date.m)}/${pad2(date.d)}`);
}

/** «۱۷ آذر ۱۴۰۵» */
export function formatJDateLong(date: JDate): string {
  return `${faDigits(String(date.d))} ${JALALI_MONTHS[date.m - 1]} ${faDigits(String(date.y))}`;
}

export function sameJDate(a: JDate, b: JDate): boolean {
  return jdateKey(a) === jdateKey(b);
}

/** تعداد روزهای بازه؛ بازه‌ی یک‌روزه = ۱ */
export function rangeDays(start: JDate, end: JDate): number {
  return Math.abs(jdateToDay(end) - jdateToDay(start)) + 1;
}

export function betweenJDate(day: JDate, start: JDate, end: JDate): boolean {
  const value = jdateKey(day);
  const low = Math.min(jdateKey(start), jdateKey(end));
  const high = Math.max(jdateKey(start), jdateKey(end));
  return value >= low && value <= high;
}

const clampDate = (value: unknown, fallback: JDate): JDate => {
  const raw = value as Partial<JDate> | null | undefined;
  const y = Math.round(Number(raw?.y));
  const m = Math.round(Number(raw?.m));
  const d = Math.round(Number(raw?.d));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return { ...fallback };
  // تا سال ۳۷۰۰ شمسی جلو نمی‌رویم؛ سال‌های قبل از ۱۲۰۰ هم بی‌معنا هستند
  if (y < 1200 || y > 1700) return { ...fallback };
  const month = Math.min(12, Math.max(1, m));
  return { y, m: month, d: Math.min(jalaliMonthLength(y, month), Math.max(1, d)) };
};

const normalizeItem = (value: Partial<ReportItem> | null | undefined, index: number): ReportItem => ({
  text: String(value?.text ?? '').slice(0, 90) || `کار ${faDigits(String(index + 1))}`,
  done: value?.done === true,
  owner: String(value?.owner ?? '').slice(0, 28),
});

const today = (): JDate => {
  try {
    return todayJalali();
  } catch {
    return { y: 1404, m: 9, d: 17 };
  }
};

const defaultStart = (): JDate => {
  const base = today();
  return { y: base.y, m: base.m, d: Math.min(base.d, 25) };
};

export const DEFAULT_REPORT_ITEMS: ReportItem[] = [
  { text: 'بازرسی محموله‌های ورودی', done: true, owner: 'کیفیت' },
  { text: 'بارگیری ۱۲ کامیون ترانزیت', done: true, owner: 'عملیات' },
  { text: 'تأیید اسناد گمرکی', done: true, owner: 'بازرگانی' },
  { text: 'ارسال گزارش هفتگی', done: false, owner: 'دفتر' },
];

export const DEFAULT_REPORT: ReportData = {
  mode: 'range',
  start: defaultStart(),
  end: today(),
  items: DEFAULT_REPORT_ITEMS,
  showPercent: true,
};

export function normalizeReport(value?: Partial<ReportData> | null): ReportData {
  const fallbackStart = defaultStart();
  const fallbackEnd = today();
  let start = clampDate(value?.start, fallbackStart);
  let end = clampDate(value?.end, fallbackEnd);
  if (compareJDate(start, end) > 0) [start, end] = [end, start];
  const mode = REPORT_MODES.includes(value?.mode as ReportMode)
    ? (value?.mode as ReportMode)
    : DEFAULT_REPORT.mode;
  const rawItems = Array.isArray(value?.items) ? value.items.slice(0, 8) : DEFAULT_REPORT.items;
  const items = rawItems.map((item, index) => normalizeItem(item, index));
  return {
    mode,
    start,
    end,
    items: items.length ? items : DEFAULT_REPORT.items.map((item) => ({ ...item })),
    showPercent: value?.showPercent !== false,
  };
}

/** شمار انجام‌شده و درصد پیشرفت */
export function reportProgress(data: ReportData): { done: number; total: number; percent: number } {
  const total = data.items.length;
  const done = data.items.filter((item) => item.done).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * سهم هر کار از بازه برای حالت زمان‌بندی. کارهای انجام‌شده از ابتدای بازه
 * پشت سر هم می‌آیند و کارهای مانده بعد از آن‌ها؛ هر سهم دست‌کم یک روز است.
 */
export function scheduleItem(
  data: ReportData,
  index: number,
): { from: JDate; to: JDate; startRatio: number; widthRatio: number } {
  const total = Math.max(1, data.items.length);
  const first = jdateToDay(data.start);
  const span = Math.max(1, jdateToDay(data.end) - first + 1);
  const slot = span / total;
  const fromDay = first + Math.floor(slot * index);
  const toDay = Math.min(first + span - 1, first + Math.floor(slot * (index + 1)) - 1);
  return {
    from: dayToJdate(fromDay),
    to: dayToJdate(Math.max(fromDay, toDay)),
    startRatio: (fromDay - first) / span,
    widthRatio: Math.max(1 / span, (Math.max(fromDay, toDay) - fromDay + 1) / span),
  };
}
