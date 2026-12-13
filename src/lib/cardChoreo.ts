/**
 * نحوهٔ ورود، نمایش و خروجِ هر کارت (۲٫۱٫۵).
 *
 * خواستهٔ کاربر: «برای هر کارت نحوه ورود و نمایش و خروج قابل تنظیم باشه؛ مثلا
 * کارت‌ها با حالت جمع وارد شده، سپس کارت به صورت کشویی باز شود و داخل کارت به
 * ترتیبی که بود نمایش داده شود و برای خروج نیز معکوس همین رفتار قابل تنظیم
 * باشد».
 *
 * هر کارت یک رکوردِ کوچک در `StatItem.choreo` دارد. نبودنِ هر فیلد یعنی همان
 * رفتارِ پیش‌فرضِ نسخه‌های قبل، تا پروژه‌های قدیمی بایت‌به‌بایت همان خروجی را
 * بدهند. رندرر و پنل هر دو از همین ماژول می‌خوانند تا عددِ تنظیمات و عددِ
 * اجرا یکی باشد.
 */
import type { StatItem } from '../types';

export type CardEnterMode = 'drawer' | 'open';
export type CardExitMode = 'reverse' | 'collapse' | 'fade';

export interface CardChoreo {
  enter: CardEnterMode;
  /** مکثِ پس از آمدنِ کارتِ جمع‌شده، تا بازشدن شروع شود (ثانیه) */
  openDelay: number;
  /** مدتِ بازشدنِ کشویی (ثانیه) */
  openDuration: number;
  exit: CardExitMode;
  /** مدتِ خروج (ثانیه) */
  exitDuration: number;
}

export const CARD_ENTER_OPTIONS: Array<{ value: CardEnterMode; label: string; note: string }> = [
  {
    value: 'drawer',
    label: 'جمع، بعد کشویی باز',
    note: 'کارت بسته می‌آید و بعد باز می‌شود؛ محتوایش به ترتیبِ قسمت‌ها ظاهر می‌شود',
  },
  {
    value: 'open',
    label: 'از اول باز',
    note: 'کارت کامل وارد می‌شود و فقط محتوایش به ترتیب می‌آید',
  },
];

export const CARD_EXIT_OPTIONS: Array<{ value: CardExitMode; label: string; note: string }> = [
  {
    value: 'reverse',
    label: 'معکوسِ ورود',
    note: 'اول محتوا به ترتیبِ برعکس می‌رود، بعد کارت جمع می‌شود و از پهلو بیرون می‌رود',
  },
  { value: 'collapse', label: 'فقط جمع‌شدن', note: 'کارت همان‌جا جمع می‌شود و نمی‌رود' },
  { value: 'fade', label: 'محو', note: 'کارت باز می‌ماند و نرم محو می‌شود' },
];

export const CARD_CHOREO_LIMITS = {
  openDelay: { min: 0, max: 2, step: 0.05 },
  openDuration: { min: 0.2, max: 1.5, step: 0.05 },
  exitDuration: { min: 0.3, max: 1.5, step: 0.05 },
} as const;

/** مقدارِ پیش‌فرض = همان رفتارِ نسخه‌های قبل (کشویی ۰٫۶۲ ثانیه و خروجِ ۰٫۹۵) */
export const DEFAULT_CARD_CHOREO: CardChoreo = {
  enter: 'drawer',
  openDelay: 0,
  openDuration: 0.62,
  exit: 'reverse',
  exitDuration: 0.95,
};

const clampNum = (value: unknown, min: number, max: number, fallback: number): number => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
};

/** تنظیماتِ مؤثرِ یک کارت (پیش‌فرض + چیزی که کاربر گذاشته) */
export function cardChoreo(item: StatItem): CardChoreo {
  const raw = item.choreo ?? {};
  return {
    enter: raw.enter === 'open' ? 'open' : 'drawer',
    openDelay: clampNum(
      raw.openDelay,
      CARD_CHOREO_LIMITS.openDelay.min,
      CARD_CHOREO_LIMITS.openDelay.max,
      DEFAULT_CARD_CHOREO.openDelay,
    ),
    openDuration: clampNum(
      raw.openDuration,
      CARD_CHOREO_LIMITS.openDuration.min,
      CARD_CHOREO_LIMITS.openDuration.max,
      DEFAULT_CARD_CHOREO.openDuration,
    ),
    exit: raw.exit === 'collapse' || raw.exit === 'fade' ? raw.exit : 'reverse',
    exitDuration: clampNum(
      raw.exitDuration,
      CARD_CHOREO_LIMITS.exitDuration.min,
      CARD_CHOREO_LIMITS.exitDuration.max,
      DEFAULT_CARD_CHOREO.exitDuration,
    ),
  };
}

/** آیا کاربر برای این کارت چیزی تنظیم کرده است؟ */
export function hasCardChoreo(item: StatItem): boolean {
  const raw = item.choreo;
  return Boolean(raw && Object.keys(raw).length);
}

/** نوشتنِ یک تنظیم روی کارت، بدونِ دست‌زدن به بقیه */
export function withCardChoreo(item: StatItem, patch: Partial<CardChoreo>): StatItem {
  const next = { ...cardChoreo(item), ...patch };
  return {
    ...item,
    choreo: {
      enter: next.enter,
      openDelay: Math.round(next.openDelay * 100) / 100,
      openDuration: Math.round(next.openDuration * 100) / 100,
      exit: next.exit,
      exitDuration: Math.round(next.exitDuration * 100) / 100,
    },
  };
}

/** نرمال‌سازی هنگام بازخوانیِ پروژه؛ تنظیم‌نشده‌ها اصلاً ذخیره نمی‌شوند */
export function normalizeCardChoreo(raw: unknown): StatItem['choreo'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const entry = raw as Record<string, unknown>;
  const out: NonNullable<StatItem['choreo']> = {};
  if (entry.enter === 'open' || entry.enter === 'drawer') out.enter = entry.enter;
  if (entry.exit === 'reverse' || entry.exit === 'collapse' || entry.exit === 'fade') {
    out.exit = entry.exit;
  }
  if (entry.openDelay !== undefined) {
    out.openDelay = clampNum(
      entry.openDelay,
      CARD_CHOREO_LIMITS.openDelay.min,
      CARD_CHOREO_LIMITS.openDelay.max,
      0,
    );
  }
  if (entry.openDuration !== undefined) {
    out.openDuration = clampNum(
      entry.openDuration,
      CARD_CHOREO_LIMITS.openDuration.min,
      CARD_CHOREO_LIMITS.openDuration.max,
      DEFAULT_CARD_CHOREO.openDuration,
    );
  }
  if (entry.exitDuration !== undefined) {
    out.exitDuration = clampNum(
      entry.exitDuration,
      CARD_CHOREO_LIMITS.exitDuration.min,
      CARD_CHOREO_LIMITS.exitDuration.max,
      DEFAULT_CARD_CHOREO.exitDuration,
    );
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * سهمِ هر قسمت در «خروجِ معکوس»: بالاترین ترتیب اول می‌رود و پایین‌ترین
 * آخر — آینهٔ دقیقِ ترتیبی که در ورود اجرا شد.
 *
 * `exitProgress` از ۰ (شروعِ خروج) تا ۱ (پایانِ خروج) است.
 */
export function partExitFactor(order: number, count: number, exitProgress: number): number {
  const total = Math.max(1, Math.round(count));
  const position = Math.min(total, Math.max(1, Math.round(order)));
  const slice = 1 / total;
  const from = (total - position) * slice;
  const progress = Math.min(1, Math.max(0, (exitProgress - from) / slice));
  return 1 - progress;
}
