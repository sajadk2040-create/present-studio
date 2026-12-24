/**
 * تایپوگرافی همگام با صدا — هایلایت کلمه‌به‌کلمه (از ۱٫۸۷٫۰).
 *
 * متن هر جمله از قبل زمان شروع/پایان دارد؛ برای حرکت کلمه‌به‌کلمه، همان بازه
 * بین کلمه‌ها بر اساس «وزن» هر کلمه پخش می‌شود (حرف‌های بی‌صدا مثل «و» سبک‌تر
 * از کلمه‌ی بلند هستند). نتیجه تقریبی ولی هم‌گام است؛ چون هیچ‌جا نوشته‌ها را
 * تغییر نمی‌دهد، ویرایش‌های کاربر هم دست‌نخورده می‌مانند.
 *
 * این فایل خالص است و بدون مرورگر تست می‌شود.
 */
import type { ClipCue } from './clip';

export interface KaraokeWord {
  text: string;
  /** ثانیه‌ی شروع نسبت به ابتدای کلیپ */
  start: number;
  end: number;
}

const ZWNJ = '\u200c';

/**
 * وزن یک کلمه برای تقسیم زمان: تعداد حروف + کمی برای طول نوشتاری.
 * «و» یا «از» کوتاه‌اند و سریع رد می‌شوند، کلمه‌های بلند بیشتر وقت می‌گیرند.
 */
export function wordWeight(word: string): number {
  const clean = word.replace(/[\s\u200c،.:؛!؟«»()[\]"'’]/g, '');
  if (!clean) return 0.4;
  // فاصله‌ی مجازی بخش‌های یک کلمه‌ی مرکب را جدا حساب نمی‌کند؛ فقط طول مؤثر
  return Math.max(1, clean.split(ZWNJ).join('').length);
}

/**
 * تقسیم زمان یک جمله بین کلمه‌هایش. زمان‌ها پیوسته و صعودی‌اند و دقیقاً به
 * شروع/پایان جمله می‌رسند.
 */
export function wordsForCue(cue: ClipCue): KaraokeWord[] {
  const parts = cue.text.split(/\s+/).filter(Boolean);
  if (!parts.length) return [];
  const start = Math.max(0, cue.start);
  const end = Math.max(start + 0.2, cue.end);
  const weights = parts.map(wordWeight);
  const total = weights.reduce((sum, value) => sum + value, 0) || parts.length;
  const span = end - start;
  const words: KaraokeWord[] = [];
  let cursor = start;
  parts.forEach((text, index) => {
    const share = (weights[index] / total) * span;
    const wordEnd = index === parts.length - 1 ? end : Math.min(end, cursor + share);
    words.push({ text, start: cursor, end: Math.max(cursor + 0.05, wordEnd) });
    cursor = wordEnd;
  });
  // آخرین کلمه دقیقاً روی پایان جمله بسته می‌شود
  if (words.length) words[words.length - 1].end = end;
  return words;
}

/** جمله‌های یک کلیپ با کلمه‌های زمان‌دار */
export function karaokeForCues(cues: ClipCue[]): KaraokeWord[][] {
  return cues.map((cue) => wordsForCue(cue));
}

/**
 * کلمه‌ی در حال خواندن: بزرگ‌ترین ایندکسی که شروعش از زمان گذشته است.
 * پیش از شروع جمله، ۰؛ بعد از پایان، آخرین کلمه.
 */
export function activeWordIndex(words: KaraokeWord[], time: number): number {
  if (!words.length) return -1;
  if (time < words[0].start) return 0;
  for (let index = 0; index < words.length; index += 1) {
    if (time < words[index].end) return index;
  }
  return words.length - 1;
}

/** پیشرفت خواندن کلمه‌ی فعال (۰ تا ۱) برای حرکت نرم */
export function wordProgress(word: KaraokeWord | null, time: number): number {
  if (!word) return 0;
  const span = Math.max(0.05, word.end - word.start);
  return Math.min(1, Math.max(0, (time - word.start) / span));
}
