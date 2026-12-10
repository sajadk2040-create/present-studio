/**
 * الگوهای تلفظ (واژگان اعراب‌دار) که از اصلاح‌های دستی کاربر یاد گرفته می‌شوند.
 *
 * قاعده: هر واژه‌ای که در متن صحنه حرکت (اعراب) داشته باشد، به‌عنوان «الگو»
 * ذخیره می‌شود تا در همه‌ی صحنه‌ها و پروژه‌های بعدی همان تلفظ استفاده شود.
 * این‌طور هر اصلاح فقط یک‌بار لازم است و اعراب‌گذاری دوباره تکرار نمی‌شود.
 */

import { diacritize, hasDiacritics, stripDiacritics } from 'fa-tts';

export type Lexicon = Record<string, string>;

const STORAGE_KEY = 'present-studio:lexicon:v1';

/** واژه‌های متن را جدا می‌کند (نیم‌فاصله حفظ می‌شود) */
function tokenize(text: string): string[] {
  return text.split(/[\s.,!?؟؛:«»()\-–—…\n\r\t•*|/]+/u).filter(Boolean);
}

/** واژه‌های اعراب‌دار متن را به‌صورت الگو برمی‌گرداند */
export function extractPatterns(text: string): Lexicon {
  const out: Lexicon = {};
  for (const token of tokenize(text ?? '')) {
    if (!hasDiacritics(token)) continue;
    const bare = stripDiacritics(token).trim();
    if (!bare || bare === token) continue;
    // فقط واژه‌های فارسی
    if (!/^[\u0621-\u06CC\u200c]+$/.test(bare)) continue;
    // کسره‌ی اضافه‌ی پایان واژه جزو «تلفظ» نیست؛ وقت لازم خودکار اضافه می‌شود
    const form = token.replace(/[\u0650\u0654]+$/u, '');
    // اگر شکل واژه دقیقاً همان خروجی «اعراب‌گذاری خودکار» است، الگو نیست؛
    // ذخیره‌اش می‌کرد که بعداً روی تلفظ دستی و پیش‌فرض سوار شود و خرابش کند
    if (form === diacritize(bare)) continue;
    if (!form || form === bare) continue;
    out[bare] = form;
  }
  return out;
}

/** الگوهای ذخیره‌شده در این مرورگر (مشترک بین پروژه‌ها) */
export function loadGlobalLexicon(): Lexicon {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Lexicon = {};
    for (const [word, form] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof form === 'string' && word.trim() && form.trim()) out[word] = form;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveGlobalLexicon(lexicon: Lexicon): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lexicon));
  } catch {
    /* حافظه پر است یا دسترسی نداریم */
  }
}

export function clearGlobalLexicon(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* بی‌اثر */
  }
}

/**
 * الگوهایی که دقیقاً همان خروجی اعراب‌گذاری خودکار هستند حذف می‌شوند؛
 * چون از نسخه‌ی ۱٫۲۷ برای موتور درون‌مرورگر اعراب خودکار خاموش است و این
 * الگوها فقط همان اعرابِ زیان‌بار را برمی‌گرداندند. اصلاح‌های واقعی کاربر
 * (که با خروجی خودکار متفاوت‌اند) دست‌نخورده می‌مانند.
 */
export function pruneAutoPatterns(lexicon: Lexicon): { lexicon: Lexicon; removed: number } {
  const kept: Lexicon = {};
  let removed = 0;
  for (const [word, form] of Object.entries(lexicon)) {
    if (stripDiacritics(form) === stripDiacritics(word) && form === diacritize(word)) {
      removed += 1;
      continue;
    }
    kept[word] = form;
  }
  return { lexicon: kept, removed };
}

/** یک‌بار پس از به‌روزرسانی، الگوهای خودکارِ قدیمی را پاک می‌کند */
export function migrateLexiconOnce(): { removed: number } {
  const FLAG = 'present-studio:lexicon:migrated:v2';
  try {
    if (localStorage.getItem(FLAG)) return { removed: 0 };
    const { lexicon, removed } = pruneAutoPatterns(loadGlobalLexicon());
    saveGlobalLexicon(lexicon);
    localStorage.setItem(FLAG, '1');
    return { removed };
  } catch {
    return { removed: 0 };
  }
}

export function globalLexiconSize(): number {
  return Object.keys(loadGlobalLexicon()).length;
}

/**
 * الگوهای همه‌ی متن‌ها را جمع می‌کند و با الگوهای موجود ادغام می‌کند.
 * الگوی تازه بر الگوی قبلی مقدم است (آخرین اصلاح کاربر برنده است).
 */
export function learnPatterns(
  texts: string[],
  current: Lexicon = {},
  options: { persist?: boolean } = {},
): { lexicon: Lexicon; added: number } {
  const merged: Lexicon = { ...loadGlobalLexicon(), ...current };
  let added = 0;
  for (const text of texts) {
    const patterns = extractPatterns(text);
    for (const [word, form] of Object.entries(patterns)) {
      if (merged[word] === form) continue;
      merged[word] = form;
      added += 1;
    }
  }
  if (options.persist !== false && added > 0) saveGlobalLexicon(merged);
  return { lexicon: merged, added };
}

/** متن نمایشی (زیرنویس/پیش‌نمایش) بدون اعراب — اعراب فقط برای موتور صدا */
export function displayText(text: string): string {
  return stripDiacritics(text ?? '');
}
