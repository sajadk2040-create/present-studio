/**
 * پک «کلیپ با رونویس» (از ۱٫۷۵٫۰).
 *
 * یک کلیپ ویدیویی (مثلاً صحبت شهردار) در صحنه پخش می‌شود و هم‌زمان متن
 * گفتار کنارش می‌آید: جمله‌ی در حال پخش روشن است، عبارت‌های مهم هایلایت
 * می‌شوند و متن مثل تله‌پرامپتر آرام جابه‌جا می‌شود. زمان هر جمله جداگانه
 * قابل ویرایش است و با یک دکمه هم می‌شود زمان‌ها را مساوی تقسیم کرد.
 */

export interface ClipCue {
  /** متن همان جمله/بخش */
  text: string;
  /** ثانیه‌ی شروع نسبت به ابتدای کلیپ */
  start: number;
  /** ثانیه‌ی پایان */
  end: number;
}

/**
 * لاین صدای جدا از تصویر (از ۱٫۸۲٫۰).
 *
 * صدای ویدیو می‌تواند از قاب تصویر جدا شود و مثل یک لاین مستقل تنظیم شود:
 * از کجای فایل شروع شود، چه طولی داشته باشد و با چه تأخیری نسبت به شروع
 * صحنه بیاید. «ثبت» آخرین تنظیم‌ها را قفل می‌کند و میکس خروجی از همان
 * مقدارهای ثبت‌شده می‌خواند تا نتیجه‌ی شنیده‌شده با خروجی یکی باشد.
 */
import { DEFAULT_STEM, normalizeStem, type StemSettings } from './stem';

export interface ClipAudioTrack {
  /** صدا از تصویر جدا شده است */
  detached: boolean;
  /** شروع صدا داخل فایل ویدیو (ثانیه) */
  offset: number;
  /** طول پخش (ثانیه)؛ صفر یعنی هم‌اندازه‌ی تصویر */
  duration: number;
  /** تأخیر نسبت به شروع صحنه (ثانیه) */
  delay: number;
  /** بلندی صدا (۰ تا ۱٫۵) */
  gain: number;
  /** تنظیم‌های ثبت‌شده؛ میکس از این می‌خواند */
  committed: { offset: number; duration: number; delay: number; gain: number } | null;
  /** حذف صدای خواننده / نگه‌داشتن فقط صدا (کارائوکه) */
  stem: StemSettings;
}

export const DEFAULT_AUDIO_TRACK: ClipAudioTrack = {
  detached: false,
  offset: 0,
  duration: 0,
  delay: 0,
  gain: 1,
  committed: null,
  stem: { ...DEFAULT_STEM },
};

export interface ClipData {
  /** شناسه‌ی ویدیو در کتابخانه‌ی پروژه */
  mediaId: string | null;
  /** تصویر جانشین تا وقتی ویدیو آماده نیست (یا برای خروجی تصویری) */
  posterId: string | null;
  /** برچسب گوینده، مثل «شهردار شیراز» */
  speaker: string;
  /** زیرنویس منبع، مثل «منبع: خبرگزاری شهر» */
  source: string;
  /** از کدام ثانیه‌ی کلیپ شروع شود */
  offset: number;
  /** صدای کلیپ پخش شود (در صورت پشتیبانی مرورگر) */
  audio: boolean;
  /** متن گفتار با زمان‌بندی */
  cues: ClipCue[];
  /** لاین صدای جدا (اختیاری) */
  audioTrack?: ClipAudioTrack | null;
  /** هایلایت کلمه‌به‌کلمه‌ی متن، هم‌گام با صدا (از ۱٫۸۷٫۰) */
  karaoke?: boolean | null;
}

export const LIMITS = {
  cues: 40,
  cueChars: 220,
  offsetMax: 3600,
  cueMax: 3600,
};

const clampNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

/** پسوندهای ویدیویی که در کتابخانه پذیرفته می‌شوند */
export const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg'];

export function isVideoSource(src: string): boolean {
  const clean = src.split('?')[0].split('#')[0].toLowerCase();
  if (clean.startsWith('data:video/') || clean.startsWith('blob:')) return true;
  return VIDEO_EXTENSIONS.some((extension) => clean.endsWith(`.${extension}`));
}

export const DEFAULT_CLIP: ClipData = {
  mediaId: null,
  posterId: null,
  speaker: 'شهردار شیراز',
  source: 'منبع: خبرگزاری شهر',
  offset: 0,
  audio: false,
  audioTrack: { ...DEFAULT_AUDIO_TRACK },
  karaoke: false,
  cues: [
    { text: 'خیابان‌های مرکزی شهر تا پایان سال دو خط اضافه می‌گیرند.', start: 0, end: 4 },
    { text: 'خط یک مترو از هفته‌ی آینده به ایستگاه بازار می‌رسد.', start: 4, end: 8 },
    { text: 'برای رفت‌وآمد روزانه، کمتر از سی دقیقه در نظر گرفته شده است.', start: 8, end: 12 },
  ],
};

export function normalizeAudioTrack(input: unknown): ClipAudioTrack {
  if (!input || typeof input !== 'object') return { ...DEFAULT_AUDIO_TRACK };
  const raw = input as Partial<ClipAudioTrack>;
  const commit = raw.committed && typeof raw.committed === 'object' ? raw.committed : null;
  return {
    detached: raw.detached === true,
    offset: clampNumber(raw.offset, 0, 0, LIMITS.offsetMax),
    duration: clampNumber(raw.duration, 0, 0, LIMITS.cueMax),
    delay: clampNumber(raw.delay, 0, 0, LIMITS.cueMax),
    gain: clampNumber(raw.gain, 1, 0, 1.5),
    stem: normalizeStem((raw as Partial<ClipAudioTrack>).stem),
    committed: commit
      ? {
          offset: clampNumber(commit.offset, 0, 0, LIMITS.offsetMax),
          duration: clampNumber(commit.duration, 0, 0, LIMITS.cueMax),
          delay: clampNumber(commit.delay, 0, 0, LIMITS.cueMax),
          gain: clampNumber(commit.gain, 1, 0, 1.5),
        }
      : null,
  };
}

/** نرمال‌سازی امن؛ ترتیب زمانی حفظ و جمله‌های هم‌پوشان اصلاح می‌شوند */
export function normalizeClip(input: unknown): ClipData {
  const raw = (input ?? {}) as Partial<ClipData>;
  const rawCues = Array.isArray(raw.cues) ? raw.cues : [];
  const cues: ClipCue[] = rawCues
    .slice(0, LIMITS.cues)
    .map((cue) => {
      const start = clampNumber(cue?.start, 0, 0, LIMITS.cueMax);
      const end = clampNumber(cue?.end, start + 2, 0, LIMITS.cueMax);
      return {
        text: String(cue?.text ?? '').trim().slice(0, LIMITS.cueChars),
        start,
        end: Math.max(start + 0.2, end),
      };
    })
    .filter((cue) => cue.text.length > 0);
  // جمله‌ها به ترتیب زمان مرتب می‌شوند تا پخش و هایلایت قابل پیش‌بینی بماند
  cues.sort((a, b) => a.start - b.start);
  // هم‌پوشانی را برمی‌داریم: شروع هر جمله از پایان قبلی کمتر نباشد
  cues.forEach((cue, index) => {
    if (index === 0) return;
    const previous = cues[index - 1];
    if (cue.start < previous.end - 0.01) {
      cues[index] = { ...cue, start: previous.end, end: Math.max(previous.end + 0.2, cue.end) };
    }
  });
  return {
    mediaId: raw.mediaId ? String(raw.mediaId) : null,
    posterId: raw.posterId ? String(raw.posterId) : null,
    speaker: String(raw.speaker ?? '').trim().slice(0, 40) || 'گوینده',
    source: String(raw.source ?? '').trim().slice(0, 60),
    offset: clampNumber(raw.offset, 0, 0, LIMITS.offsetMax),
    audio: Boolean(raw.audio),
    cues: cues.length ? cues : DEFAULT_CLIP.cues.map((cue) => ({ ...cue })),
    audioTrack: normalizeAudioTrack(raw.audioTrack),
    karaoke: raw.karaoke === true,
  };
}

/** طول گفتار: پایان آخرین جمله (یا صفر) */
export function clipLength(data: ClipData): number {
  return data.cues.reduce((max, cue) => Math.max(max, cue.end), 0);
}

/**
 * جمله‌ی فعال در زمان مشخص (ثانیه‌ی صحنه). پیش از شروع جمله‌ی اول، ۰ برمی‌گردد
 * و پس از پایان همه، آخرین جمله.
 */
export function activeCueIndex(data: ClipData, time: number): number {
  const cues = data.cues;
  if (!cues.length) return -1;
  const t = Math.max(0, time);
  if (t < cues[0].start) return 0;
  for (let i = 0; i < cues.length; i += 1) {
    if (t < cues[i].end) return i;
  }
  return cues.length - 1;
}

/** پیشرفت جمله‌ی فعال (۰ تا ۱) برای رسم هایلایت و نوار زمان */
export function cueProgress(cue: ClipCue | null, time: number): number {
  if (!cue) return 0;
  const span = Math.max(0.05, cue.end - cue.start);
  return Math.min(1, Math.max(0, (time - cue.start) / span));
}

/**
 * تقسیم مساوی زمان بین جمله‌های متن.
 * `total` طول کلیپ است؛ اگر صفر باشد، هر جمله ۳ ثانیه می‌گیرد.
 */
export function equalSplitCues(texts: string[], total = 0): ClipCue[] {
  const list = texts.map((text) => text.trim()).filter(Boolean);
  if (!list.length) return [];
  const span = total > 0 ? total / list.length : 3;
  return list.map((text, index) => ({
    text,
    start: Math.round(index * span * 100) / 100,
    end: Math.round((index + 1) * span * 100) / 100,
  }));
}

/** متن چندخطی چسبانده‌شده را به جمله‌های زمان‌دار تبدیل می‌کند */
export function cuesFromText(text: string, total = 0): ClipCue[] {
  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
  return equalSplitCues(lines, total);
}

/** «۰:۱۲٫۵» برای نمایش در ویرایشگر */
export function formatCueTime(seconds: number): string {
  const s = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(s / 60);
  const rest = s - minutes * 60;
  const whole = Math.floor(rest);
  const half = rest - whole >= 0.5 ? '٫۵' : '';
  return `${minutes}:${String(whole).padStart(2, '0')}${half}`;
}

/** چند حرف فارسی در ثانیه گفته می‌شود (تخمین محافظه‌کارانه) */
export const CHARS_PER_SECOND = 14;

/**
 * یادداشت کوتاه برای یک جمله: طولش چند ثانیه است و آیا برای متنش کافی است.
 * برای جا شدن سریع متن، بیش از ۲۲ حرف در ثانیه هشدار می‌دهد.
 */
export function cueLengthHint(cue: ClipCue): string {
  const seconds = Math.max(0.2, cue.end - cue.start);
  const rate = cue.text.length / seconds;
  const label = `${(Math.round(seconds * 10) / 10).toLocaleString('fa-IR')} ثانیه`;
  if (rate > 22) return `${label} — برای این متن کوتاه است؛ زمان را بیشتر کنید`;
  return label;
}

/**
 * پنجره‌ی پخش صدا در زمان صحنه. میکس خروجی و رسم لاین تایم‌لاین هر دو از
 * همین تابع می‌خوانند تا نمایش و صدا همیشه یکی باشند.
 *
 * - `start`: ثانیه‌ی شروع نسبت به ابتدای صحنه (تأخیر)
 * - `offset`: ثانیه‌ی شروع داخل فایل صدا
 * - `duration`: طول پخش؛ هرگز از صحنه بیرون نمی‌زند
 * - `gain`: بلندی
 *
 * وقتی لاین جدا خاموش است، تنظیم‌های پنهان آن نادیده گرفته می‌شوند و صدا
 * مثل حالت عادی از ابتدای صحنه تا پایان تصویر پخش می‌شود.
 */
export interface ClipAudioWindow {
  start: number;
  offset: number;
  duration: number;
  gain: number;
}

export function audioWindow(data: ClipData, sceneDuration: number): ClipAudioWindow {
  const scene = Math.max(0.2, sceneDuration);
  const track = normalizeAudioTrack(data.audioTrack);
  if (!track.detached) {
    return { start: 0, offset: 0, duration: scene, gain: 1 };
  }
  const source = track.committed ?? track;
  const start = Math.min(scene, Math.max(0, source.delay));
  const wanted = source.duration > 0 ? source.duration : scene - start;
  const duration = Math.max(0.2, Math.min(wanted, scene - start));
  return {
    start,
    offset: Math.max(0, source.offset),
    duration,
    gain: Math.max(0, Math.min(1.5, source.gain)),
  };
}

/** آیا لاین صدا با تنظیم‌های فعلی با مقدار ثبت‌شده فرق دارد؟ */
export function audioTrackDirty(data: ClipData): boolean {
  const track = normalizeAudioTrack(data.audioTrack);
  if (!track.committed) return true;
  const same = (a: number, b: number) => Math.abs(a - b) < 0.005;
  return !(
    same(track.offset, track.committed.offset) &&
    same(track.duration, track.committed.duration) &&
    same(track.delay, track.committed.delay) &&
    same(track.gain, track.committed.gain)
  );
}
