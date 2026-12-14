/**
 * الگوهای تلفظ (واژگان اعراب‌دار) که از اصلاح‌های دستی کاربر یاد گرفته می‌شوند.
 *
 * قاعده (۲٫۱٫۱۸): فقط **اصلاحِ خودِ کاربر** الگو می‌سازد. تا پیش از این، هر
 * واژه‌ای که در متن حرکت داشت الگو می‌شد — از جمله خروجیِ دکمهٔ «اعراب‌گذاری
 * خودکار». نتیجه‌اش همان چیزی بود که کاربر گزارش کرد:
 *
 *   «با زدن دکمهٔ اعراب‌گذاری خودکار، کلمات به واژگان تلفظ اضافه می‌شوند به
 *    همان اشتباه اولیه، و پس از اصلاح من هم دیگر آن واژگان تغییر نمی‌کنند.»
 *
 * حالا خروجیِ خودکارِ موتور با اصلاحِ کاربر مقایسه می‌شود؛ اگر یکی بود، الگو
 * ساخته نمی‌شود. پس فقط جایی که کاربر دست می‌برد، الگو ذخیره می‌شود — و همان
 * الگو در همه‌ی صحنه‌ها، همه‌ی پروژه‌ها و (با حافظهٔ مرورگر) همه‌ی نشست‌ها
 * به‌کار می‌رود.
 */

import {
  COMMUNITY_PRONUNCIATION,
  LEGACY_PRONUNCIATION_FORMS,
  diacritize,
  hasDiacritics,
  stripDiacritics,
} from 'fa-tts';

export type Lexicon = Record<string, string>;

/** گزینه‌های اعراب که خروجیِ خودکار را تعیین می‌کنند */
export interface PatternOptions {
  /** کسرهٔ اضافهٔ خودکار (پیش‌فرض روشن) */
  ezafe?: boolean;
  /** سکونِ پایانیِ خودکار (پیش‌فرض روشن) */
  sukun?: boolean;
  /**
   * فرهنگ مشترک (۲٫۱٫۱۹): شکلی که از این‌جا می‌آید هم «خودکار» حساب می‌شود و
   * الگوی شخصی نمی‌سازد؛ وگرنه فهرستِ هر کاربر با هزار واژهٔ همگانی پر می‌شد.
   */
  shared?: Lexicon;
}

const STORAGE_KEY = 'present-studio:lexicon:v1';
const MIGRATION_FLAG = 'present-studio:lexicon:migrated:v5';

/** حرکت‌های وابسته به جمله در پایانِ واژه (کسرهٔ اضافه، سکون، همزهٔ اضافه) */
function trimContextMarks(form: string): string {
  return form.replace(/[\u0650\u0652\u0654]+$/u, '');
}

/**
 * پاک‌سازیِ الگوها از حرکت‌های وابسته به جمله (۲٫۱٫۲۱).
 *
 * کاربر: «با الگوی پیش‌فرض خودِ برنامه، تردد را ترددِ می‌خواند». الگوهای قدیمی
 * با کسرهٔ اضافهٔ پایانِ واژه ذخیره شده بودند؛ همان کسره در متن می‌نشست و
 * موتور آن را «…ِ» می‌خواند. کسره/سکون را همیشه جمله تعیین می‌کند.
 */
/**
 * الگوهای کهنه‌ای که واژه‌شان در فرهنگ مشترک تعریف شده و شکلشان یکی از
 * شکل‌های قدیمیِ خودِ برنامه است، کنار می‌روند (۲٫۱٫۲۲).
 *
 * گزارش کاربر: «باز پر ترددِ ترین می‌خواند». منبعش همین سایه‌انداختن بود: الگوی
 * ذخیره‌شده در حافظه، شکلِ دیس‌سکورد‌شدهٔ قدیمی را روی شکلِ تازه اعمال می‌کرد.
 * شکلِ دلخواهِ واقعیِ کاربر (که در این فهرست نیست) دست‌نخورده می‌ماند.
 */
export function dropLegacyShared(
  lexicon: Lexicon,
  options: { aggressive?: boolean } = {},
): { lexicon: Lexicon; removed: number } {
  const out: Lexicon = {};
  let removed = 0;
  /** مقایسه بدونِ حرکتِ پایانِ واژه: الگوهای قدیمی گاهی سکون/کسرهٔ پایان داشتند */
  const legacyForms = LEGACY_PRONUNCIATION_FORMS.map((form) => trimContextMarks(form));
  /** در مهاجرتِ یک‌باره سخت‌گیرتریم: هر شکلِ هم‌حروف با شکلِ کهنه هم کهنه است */
  const letters = (form: string) => stripDiacritics(form).replace(/\s+/gu, '');
  const legacyLetters = LEGACY_PRONUNCIATION_FORMS.map(letters);
  const isLegacy = (form: string) => {
    const clean = trimContextMarks(form);
    if (legacyForms.includes(clean) || legacyForms.includes(form)) return true;
    return options.aggressive === true && legacyLetters.includes(letters(form));
  };
  for (const [word, form] of Object.entries(lexicon)) {
    const shared = COMMUNITY_PRONUNCIATION[word];
    if (shared) {
      const clean = trimContextMarks(form.trim());
      if (clean === shared || isLegacy(clean)) {
        removed += 1;
        continue;
      }
    }
    out[word] = form;
  }
  return { lexicon: out, removed };
}

export function sanitizeLexicon(lexicon: Lexicon): { lexicon: Lexicon; changed: number } {
  const out: Lexicon = {};
  let changed = 0;
  for (const [word, form] of Object.entries(lexicon)) {
    const clean = trimContextMarks(form.trim());
    if (!clean || clean === word) {
      changed += 1;
      continue;
    }
    if (clean !== form) changed += 1;
    out[word] = clean;
  }
  return { lexicon: out, changed };
}

/**
 * خروجیِ خودکارِ موتور برای یک واژهٔ تنها.
 *
 * با همین عدد، «الگوی خودکار» از «اصلاحِ کاربر» جدا می‌شود؛ واژهٔ تنها اضافه
 * نمی‌گیرد، پس خروجی پایدار و مستقل از جمله است.
 */
export function autoPattern(bare: string, options: PatternOptions = {}): string {
  return trimContextMarks(
    diacritize(bare, { ezafe: options.ezafe !== false, sukun: options.sukun !== false }),
  );
}

/** واژه‌های متن را جدا می‌کند (نیم‌فاصله حفظ می‌شود) */
function tokenize(text: string): string[] {
  /**
   * «،» (ویرگول فارسی) هم باید جدا شود؛ پیش‌تر نه، و واژه‌ی چسبیده به ویرگول
   * به‌خاطر نویسه‌ی غیرفارسی رد می‌شد و الگویش هیچ‌وقت ذخیره نمی‌شد (۲٫۱٫۱۸).
   */
  return text.split(/[\s.,،؛;:!?؟٬«»()\-–—…\n\r\t•*|/\\]+/u).filter(Boolean);
}

/** واژه‌های اعراب‌دار متن را به‌صورت الگو برمی‌گرداند */
export function extractPatterns(text: string, options: PatternOptions = {}): Lexicon {
  const out: Lexicon = {};
  for (const token of tokenize(text ?? '')) {
    if (!hasDiacritics(token)) continue;
    const bare = stripDiacritics(token).trim();
    if (!bare || bare === token) continue;
    // فقط واژه‌های فارسی
    if (!/^[\u0621-\u06CC\u200c]+$/.test(bare)) continue;
    // کسره‌ی اضافه/سکونِ پایان واژه جزو «تلفظ» نیست؛ وقتِ لازم خودکار می‌آید
    const form = trimContextMarks(token);
    // شکلِ خالی یا شکلِ خودِ موتور، «اصلاح» نیست
    if (!form || form === bare) continue;
    if (form === autoPattern(bare, options)) continue;
    if (options.shared && options.shared[bare] === form) continue;
    out[bare] = form;
  }
  return out;
}

/** الگوهای ذخیره‌شده در این مرورگر (مشترک بین پروژه‌ها و نشست‌ها) */
export function loadGlobalLexicon(): Lexicon {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Lexicon = {};
    for (const [word, form] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof form === 'string' && word.trim() && form.trim()) {
        out[word] = trimContextMarks(form);
      }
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
 * الگوهایی که فقط همان خروجیِ خودکار موتور هستند حذف می‌شوند.
 *
 * این‌ها از نسخه‌های قبل (که اعراب‌گذاری خودکار هم الگو می‌شد) مانده‌اند و
 * دقیقاً همان اشتباهِ اولیه را تثبیت می‌کردند. اصلاح‌های واقعی کاربر (که با
 * خروجی خودکار متفاوت‌اند) دست‌نخورده می‌مانند.
 */
export function pruneAutoPatterns(
  lexicon: Lexicon,
  options: PatternOptions = {},
): { lexicon: Lexicon; removed: number } {
  const kept: Lexicon = {};
  let removed = 0;
  for (const [word, form] of Object.entries(lexicon)) {
    const bare = stripDiacritics(word).trim();
    if (!bare) {
      removed += 1;
      continue;
    }
    if (trimContextMarks(form) === autoPattern(bare, options)) {
      removed += 1;
      continue;
    }
    kept[bare] = form;
  }
  return { lexicon: kept, removed };
}

/** یک‌بار پس از به‌روزرسانی، الگوهای خودکارِ قدیمی را پاک می‌کند */
export function migrateLexiconOnce(options: PatternOptions = {}): { removed: number } {
  try {
    if (localStorage.getItem(MIGRATION_FLAG)) return { removed: 0 };
    const { lexicon, removed } = pruneAutoPatterns(loadGlobalLexicon(), options);
    const clean = sanitizeLexicon(lexicon);
    const legacy = dropLegacyShared(clean.lexicon, { aggressive: true });
    saveGlobalLexicon(legacy.lexicon);
    localStorage.setItem(MIGRATION_FLAG, '1');
    return { removed: removed + clean.changed + legacy.removed };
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
  options: { persist?: boolean } & PatternOptions = {},
): { lexicon: Lexicon; added: number } {
  const merged: Lexicon = dropLegacyShared({ ...loadGlobalLexicon(), ...current }).lexicon;
  let added = 0;
  for (const text of texts) {
    const patterns = extractPatterns(text, options);
    for (const [word, form] of Object.entries(patterns)) {
      if (merged[word] === form) continue;
      merged[word] = form;
      added += 1;
    }
  }
  if (options.persist !== false && added > 0) saveGlobalLexicon(merged);
  return { lexicon: merged, added };
}

/** متن الگوها برای نمایش/برون‌بری: هر خط «واژه = شکل» */
export function lexiconToText(lexicon: Lexicon): string {
  return Object.entries(lexicon)
    .map(([word, form]) => `${word} = ${form}`)
    .join('\n');
}

/** متنِ «واژه = شکل» را به الگو تبدیل می‌کند (برون‌بری/درون‌بری) */
export function parseLexiconText(text: string): Lexicon {
  const out: Lexicon = {};
  const source = (text ?? '').trim();
  if (!source) return out;
  /** هم فایل JSON و هم متنِ خطی پذیرفته می‌شود */
  if (source.startsWith('{')) {
    try {
      const parsed = JSON.parse(source) as unknown;
      if (parsed && typeof parsed === 'object') {
        for (const [word, form] of Object.entries(parsed as Record<string, unknown>)) {
          const key = stripDiacritics(word).trim();
          if (typeof form === 'string' && key && form.trim()) out[key] = form.trim();
        }
      }
      return out;
    } catch {
      /* متن خطی است */
    }
  }
  for (const line of source.split(/\r?\n/u)) {
    const [rawWord, ...rest] = line.split(/[=:]/u);
    const word = stripDiacritics(rawWord ?? '').trim();
    const form = rest.join('=').trim();
    if (word && form) out[word] = form;
  }
  return out;
}

/** ادغام الگوی تازه در الگوی موجود (تازه برنده است) */
export function mergeLexicons(
  base: Lexicon,
  incoming: Lexicon,
): { lexicon: Lexicon; added: number; changed: number } {
  const lexicon: Lexicon = { ...base };
  let added = 0;
  let changed = 0;
  for (const [word, form] of Object.entries(incoming)) {
    if (!word.trim() || !form.trim()) continue;
    if (!(word in lexicon)) added += 1;
    else if (lexicon[word] !== form) changed += 1;
    lexicon[word] = form;
  }
  return { lexicon, added, changed };
}

/** متن نمایشی (زیرنویس/پیش‌نمایش) بدون اعراب — اعراب فقط برای موتور صدا */
export function displayText(text: string): string {
  return stripDiacritics(text ?? '');
}
