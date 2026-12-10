/**
 * شبکه‌ی ضرب (بیت‌مارک) روی نوار زمان — از ۱٫۶۷٫۰.
 *
 * هدف: صحنه‌ها روی ضرب موسیقی بیفتند. سه کار می‌کند:
 * ۱) یک شبکه‌ی ضرب/میزان روی نوار زمان می‌کشد تا ببینید هر صحنه کجای موسیقی
 *    می‌نشیند.
 * ۲) «خودکار» تمپو را از مدت خودِ صحنه‌ها درمی‌آورد؛ یعنی هر صحنه نزدیک به
 *    عدد صحیحی میزان می‌شود. دستی هم می‌شود ضرب را گذاشت.
 * ۳) «هم‌تراز کردن صحنه‌ها» مدت هر صحنه را به نزدیک‌ترین میزان گرد می‌کند تا
 *    برش صحنه‌ها دقیقاً روی ضرب بیفتد.
 *
 * فاز شبکه (جابه‌جایی شروع) طوری انتخاب می‌شود که بیشترین شروع صحنه روی خط
 * میزان بیفتد؛ وقتی صحنه‌ها از قبل هم‌تراز باشند، فاز صفر می‌شود.
 */

export interface BeatSettings {
  /** شبکه روی نوار زمان روشن است */
  enabled: boolean;
  /** تمپو از مدت صحنه‌ها حساب شود (وگرنه همان bpm دستی) */
  auto: boolean;
  /** ضرب در دقیقه (۴۰ تا ۲۲۰) */
  bpm: number;
  /** ضرب در هر میزان */
  beatsPerBar: number;
  /** فاز شبکه را با شروع صحنه‌ها هم‌تراز کن */
  alignToScenes: boolean;
  /** نشانگر ضرب روی خود صحنه (در خروجی هم دیده می‌شود) */
  indicator: boolean;
}

export const BEATS_PER_BAR_OPTIONS = [2, 3, 4, 6] as const;
export const MIN_BPM = 40;
export const MAX_BPM = 220;

export const DEFAULT_BEATS: BeatSettings = {
  enabled: false,
  auto: true,
  bpm: 100,
  beatsPerBar: 4,
  alignToScenes: true,
  indicator: false,
};

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function normalizeBpm(value: unknown, fallback = DEFAULT_BEATS.bpm): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.round(clamp(parsed, MIN_BPM, MAX_BPM));
}

export function normalizeBeats(value: unknown): BeatSettings {
  const input = (value ?? {}) as Partial<BeatSettings>;
  const beatsPerBar = (BEATS_PER_BAR_OPTIONS as readonly number[]).includes(Number(input.beatsPerBar))
    ? Number(input.beatsPerBar)
    : DEFAULT_BEATS.beatsPerBar;
  return {
    enabled: input.enabled === true,
    auto: input.auto !== false,
    bpm: normalizeBpm(input.bpm),
    beatsPerBar,
    alignToScenes: input.alignToScenes !== false,
    indicator: input.indicator === true,
  };
}

/** طول یک ضرب و یک میزان به ثانیه */
export function beatSeconds(bpm: number): number {
  return 60 / normalizeBpm(bpm);
}

export function barSeconds(bpm: number, beatsPerBar: number): number {
  return beatSeconds(bpm) * Math.max(1, Math.round(beatsPerBar));
}

/**
 * تمپوی خودکار: بین ۶۰ تا ۱۷۰ ضرب، عددی که مدت صحنه‌ها را نزدیک‌ترین به
 * عدد صحیح میزان می‌کند. بین گزینه‌های هم‌ارز، نزدیک‌ترین به ۱۰۵ انتخاب می‌شود
 * تا خروجی حس طبیعی داشته باشد (نه خیلی کند، نه خیلی تند).
 */
export function autoTempo(
  durations: number[],
  beatsPerBar = DEFAULT_BEATS.beatsPerBar,
): { bpm: number; error: number } {
  const clean = durations.filter((value) => Number.isFinite(value) && value > 0.4);
  if (!clean.length) return { bpm: DEFAULT_BEATS.bpm, error: 1 };
  let best = { bpm: DEFAULT_BEATS.bpm, score: Number.POSITIVE_INFINITY, error: 1 };
  for (let bpm = 60; bpm <= 170; bpm += 1) {
    const bar = barSeconds(bpm, beatsPerBar);
    let error = 0;
    for (const duration of clean) {
      const bars = duration / bar;
      const nearest = Math.max(1, Math.round(bars));
      error += Math.abs(bars - nearest) / Math.max(1, bars);
    }
    error /= clean.length;
    // جریمه‌ی کوچک برای تمپوهای دور از ۱۰۵ تا انتخاب بین گزینه‌های مساوی
    const score = error + Math.abs(bpm - 105) * 0.0006;
    if (score < best.score) best = { bpm, score, error };
  }
  return { bpm: best.bpm, error: best.error };
}

/** تمپوی مؤثر: خودکار یا دستی */
export function effectiveBpm(settings: BeatSettings, durations: number[]): number {
  return settings.auto ? autoTempo(durations, settings.beatsPerBar).bpm : normalizeBpm(settings.bpm);
}

/**
 * فاز شبکه (ثانیه، بین ۰ و طول میزان): جابه‌جایی‌ای که بیشترین شروع صحنه را
 * روی خط میزان می‌نشاند. اگر همه‌ی صحنه‌ها از قبل هم‌تراز باشند، نزدیک صفر است.
 */
export function beatPhase(starts: number[], bpm: number, beatsPerBar: number): number {
  const bar = barSeconds(bpm, beatsPerBar);
  if (!Number.isFinite(bar) || bar <= 0) return 0;
  const clean = starts.filter((value) => Number.isFinite(value) && value >= 0);
  if (clean.length < 2) return 0;
  let bestPhase = 0;
  let bestError = Number.POSITIVE_INFINITY;
  const steps = 96;
  for (let step = 0; step < steps; step += 1) {
    const phase = (bar * step) / steps;
    let error = 0;
    for (const start of clean) {
      const offset = (((start - phase) % bar) + bar) % bar;
      error += Math.min(offset, bar - offset);
    }
    if (error < bestError - 1e-6) {
      bestError = error;
      bestPhase = phase;
    }
  }
  return bestPhase < 1e-4 || bar - bestPhase < 1e-4 ? 0 : bestPhase;
}

export interface BeatTick {
  time: number;
  /** شماره‌ی ضرب در کل */
  index: number;
  /** شماره‌ی میزان (از ۱) */
  bar: number;
  /** شماره‌ی ضرب داخل میزان (از ۱) */
  beatInBar: number;
  /** اولین ضرب میزان */
  isBarStart: boolean;
}

/** فهرست ضرب‌ها تا انتهای مشخص (سقف ۴۰۰۰ ضرب برای اجرای سبک) */
export function beatGrid(
  total: number,
  bpm: number,
  beatsPerBar: number,
  phase = 0,
): BeatTick[] {
  const step = beatSeconds(bpm);
  const perBar = Math.max(1, Math.round(beatsPerBar));
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(step) || step <= 0) return [];
  const out: BeatTick[] = [];
  // ضرب‌هایی که پیش از شروع پروژه‌اند نمایش داده نمی‌شوند، ولی شمارش میزان
  // از همان فاز شروع می‌شود تا شماره‌ی میزان‌ها با موسیقی هم‌خوان باشد.
  let index = Math.ceil((0 - phase) / step - 1e-9);
  let time = phase + index * step;
  let guard = 0;
  while (time <= total + 1e-9 && guard < 4000) {
    const absIndex = index;
    out.push({
      time: Math.max(0, time),
      index: absIndex,
      bar: Math.floor(absIndex / perBar) + 1,
      beatInBar: ((absIndex % perBar) + perBar) % perBar + 1,
      isBarStart: ((absIndex % perBar) + perBar) % perBar === 0,
    });
    index += 1;
    time = phase + index * step;
    guard += 1;
    if (index > 100000) break;
  }
  return out;
}

export interface BeatInfo {
  /** ضرب فعلی (شماره‌ی مطلق) */
  index: number;
  bar: number;
  beatInBar: number;
  /** پیشرفت داخل همین ضرب، ۰ تا ۱ (برای پالس نشانگر) */
  progress: number;
  /** ثانیه‌ی شروع همین ضرب */
  start: number;
}

/** ضربِ لحظه‌ی مشخص؛ برای پالس نشانگر روی صحنه */
export function beatAt(
  time: number,
  bpm: number,
  beatsPerBar: number,
  phase = 0,
): BeatInfo {
  const step = beatSeconds(bpm);
  const perBar = Math.max(1, Math.round(beatsPerBar));
  const raw = (Math.max(0, time) - phase) / step;
  const index = Math.floor(raw + 1e-9);
  const progress = clamp(raw - index);
  const beatInBar = ((index % perBar) + perBar) % perBar + 1;
  return {
    index,
    bar: Math.floor(index / perBar) + 1,
    beatInBar,
    progress,
    start: phase + index * step,
  };
}

/**
 * مدت هر صحنه را به نزدیک‌ترین میزان گرد می‌کند (حداقل یک میزان).
 * خروجی: مدت‌های تازه به همان ترتیب.
 */
export function snapDurationsToBars(
  durations: number[],
  bpm: number,
  beatsPerBar: number,
  minSeconds = 1.2,
): number[] {
  const bar = barSeconds(bpm, beatsPerBar);
  return durations.map((duration) => {
    if (!Number.isFinite(duration) || duration <= 0) return duration;
    const bars = Math.max(1, Math.round(duration / bar));
    return Math.max(minSeconds, Math.round(bars * bar * 100) / 100);
  });
}

/** فاز شبکه برای یک پروژه: شروع صحنه‌ها (اگر هم‌ترازسازی روشن باشد) */
export function beatPhaseForStarts(
  starts: number[],
  settings: BeatSettings,
  bpm: number,
): number {
  return settings.alignToScenes ? beatPhase(starts, bpm, settings.beatsPerBar) : 0;
}
