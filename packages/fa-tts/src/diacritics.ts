/**
 * اعراب‌گذاری (حرکت‌گذاری) متن فارسی برای گفتار.
 *
 * موتورهای گفتار فارسی روی متنِ بی‌اعراب زیاد اشتباه می‌خوانند: «کِشتی» و
 * «کُشتی»، «مِلک» و «مَلک»، کسره‌ی اضافه («گزارشِ عملکرد»)، و افعالی که
 * مصدرشان از یک ریشه است. این ماژول سه کار می‌کند:
 *
 *  ۱) واژه‌های پربسامد را از یک واژگان کوچک و مطمئن، کامل اعراب‌گذاری می‌کند.
 *  ۲) کسره‌ی اضافه (ezafe) را با قاعده‌های نحوی ساده اضافه می‌کند:
 *       «نقشه» + «جدید» → «نقشهٔ جدید» · «گزارش» + «عملکرد» → «گزارشِ عملکرد»
 *  ۳) هر واژه‌ای که کاربر خودش اعراب گذاشته باشد، دست‌نخورده می‌ماند.
 *
 * این روش قاعده‌محور است (بدون مدل و بدون اینترنت) و صد درصد دقیق نیست؛
 * برای موارد خاص، اعراب دستی از رابط کاربری هم پشتیبانی می‌شود.
 */

import {
  planEzafe,
  splitSpeechParts,
  stripKasraAfterSukun,
  type TokenRole,
} from './ezafeEngine';
import { SEALED } from './speechPrep';
import { hasEngineDoubling, stripHarmfulMarks } from './harmfulMarks';

export const FATHA = '\u064E'; // َ
export const KASRA = '\u0650'; // ِ
export const DAMMA = '\u064F'; // ُ
export const SUKUN = '\u0652'; // ْ
export const SHADDA = '\u0651'; // ّ
export const EZAFE = '\u0654'; // ٔ (همزه‌ی کسره‌ی اضافه، مثل «خانهٔ»)
export const TANVIN_FATH = '\u064B';
export const TANVIN_KASR = '\u064D';
export const TANVIN_DAMM = '\u064C';

/** همه‌ی علامت‌های اعراب */
export const DIACRITICS = `${FATHA}${KASRA}${DAMMA}${SUKUN}${SHADDA}${EZAFE}${TANVIN_FATH}${TANVIN_KASR}${TANVIN_DAMM}`;

const DIACRITIC_RE = new RegExp(`[${DIACRITICS}]`, 'g');

/** آیا این متن اعراب دارد؟ */
export function hasDiacritics(text: string): boolean {
  return new RegExp(`[${DIACRITICS}]`).test(text);
}

/** حذف اعراب */
export function stripDiacritics(text: string): string {
  return text.replace(DIACRITIC_RE, '');
}

/**
 * واژگان اعراب‌دار. کلید: صورت بی‌اعراب، مقدار: صورت اعراب‌دار.
 * فقط واژه‌هایی آمده‌اند که تلفظشان مطمئن است و موتور گفتار معمولاً اشتباه
 * می‌خواند. برای واژه‌های چندخوانشی، رایج‌ترین خوانش (در متن گزارش) انتخاب شده.
 */
export const LEXICON: Record<string, string> = {
  // ضمیرها و واژه‌های پرکاربرد
  'من': 'مَن',
  'شما': 'شُما',
  'آنها': 'آن‌ها',
  'یکی': 'یِکی',
  'چند': 'چَند',
  'کدام': 'کُدام',
  'چرا': 'چِرا',
  'اگر': 'اگر',
  'پس': 'پَس',
  'هم': 'هَم',
  'هنوز': 'هَنوز',
  'کمتر': 'کَمتَر',
  'اخیر': 'اخیر',
  'جدید': 'جَدید',
  'قدیم': 'قَدیم',
  'مهم': 'مُهِم',
  'اصلی': 'اصلی',
  'ملی': 'مِلّی',
  'میان': 'میان',
  'داخل': 'داخِل',
  'خارج': 'خارِج',
  'چپ': 'چَپ',
  'شمال': 'شُمال',
  'جنوب': 'جُنوب',
  'شرق': 'شَرق',
  'غرب': 'غَرب',
  // شهرها و نام‌ها
  'کشور': 'کِشوَر',
  'شهر': 'شَهر',
  'استان': 'استان',
  'مسیر': 'مَسیر',
  'خط': 'خَط',
  'سازمان': 'سازِمان',
  'شرکت': 'شِرکَت',
  'وزارت': 'وزارت',
  'گزارش': 'گُزارِش',
  'داده': 'داده',
  'رشد': 'رُشد',
  'کاهش': 'کاهِش',
  'افزایش': 'افزایش',
  'درصد': 'دَرصَد',
  'هزار': 'هِزار',
  'نفر': 'نَفَر',
  'تعداد': 'تعداد',
  'حجم': 'حَجم',
  'حمل': 'حَمل',
  'ترافیک': 'ترافیک',
  'زمان': 'زَمان',
  'ساعت': 'ساعَت',
  'فصل': 'فَصل',
  'امروز': 'امروز',
  'فردا': 'فَردا',
  'امسال': 'امسال',
  'تهران': 'تِهران',
  'مشهد': 'مَشهَد',
  'اصفهان': 'اصفهان',
  'تبریز': 'تَبریز',
  'اهواز': 'اهواز',
  'رشت': 'رَشت',
  'ایران': 'ایران',
  'خلیج': 'خَلیج',
  // فعل‌های پرتکرار
  'شد': 'شُد',
  'کند': 'کُنَد',
  'کرد': 'کَرد',
  'کرده': 'کَرده',
  'شدند': 'شُدَند',
  'کردند': 'کَردَند',
  'می‌شود': 'می‌شَوَد',
  'می‌کند': 'می‌کُنَد',
  'دارد': 'دارَد',
  'دارند': 'دارَند',
  'هست': 'هَست',
  'باشد': 'باشَد',
  'رسید': 'رسید',
  'یافت': 'یافت',
  'گرفت': 'گِرِفت',
  'خواهد': 'خواهَد',
  'خواهند': 'خواهَند',
  'تواند': 'تَوانَد',
  'توانیم': 'تَوانیم',
  // واژه‌های چندخوانشی (رایج‌ترین خوانش در متن گزارش)
  'کشتی': 'کِشتی',
  'ملک': 'مِلک',
  'کرم': 'کِرِم',
  'مهر': 'مِهر',
  'خدمت': 'خِدمَت',
  'خبر': 'خَبَر',
  'خبرها': 'خَبَرها',
  'بی‌نظیر': 'بی‌نَظیر',
};

const PERSIAN_WORD = /^[\u0621-\u06CC\u200c]+$/;

export interface DiacritizeOptions {
  /** افزودن کسره‌ی اضافه (پیش‌فرض روشن) */
  ezafe?: boolean;
  /** پاک‌کردن اعراب قبلی و از نو ساختن (پیش‌فرض خاموش: اعراب دستی حفظ می‌شود) */
  force?: boolean;
  /** واژگان اضافی کاربر (کلید بی‌اعراب → صورت اعراب‌دار) */
  extra?: Record<string, string>;
  /** نقشِ دستیِ واژه‌ها (اسم/صفت/فعل…) برای متن‌های خاص */
  roles?: Record<string, TokenRole>;
  /** واژه‌هایی که هرگز کسره‌ی اضافه نمی‌گیرند */
  noEzafe?: Set<string>;
  /**
   * سکونِ صریح روی واژه‌های بی‌اضافه، وقتی واژهٔ بعد فعلِ ربطی یا واکه‌آغاز
   * است (۲٫۱٫۱۳)؛ جلوی واکهٔ میانجیِ موتورِ گفتار را می‌گیرد.
   */
  sukun?: boolean;
  /**
   * فقط کسرهٔ اضافه (۲٫۱٫۴۰).
   *
   * گزارشِ کاربر: «توزیع درست شد اما فصلِ بعد را فصلْ بعد خواند». در حالتِ
   * «روان» اعرابِ خودکار کنار می‌رفت — و کسرهٔ اضافه هم با آن‌ها می‌رفت؛ پس
   * «فصل بعد» به `fˈasl bˈaʔd` می‌رسید (بی‌واکه، مثلِ «فصلْ بعد»). حالا در
   * «روان» فقط همین یک حرکت می‌ماند: نه فتحه/ضمهٔ واژه‌ها، نه سکون، فقط
   * رابطهٔ اضافه که بدونِ آن جمله غلط خوانده می‌شود.
   */
  ezafeOnly?: boolean;
}

/**
 * صورت اعراب‌دار واژه از واژگان (یا null).
 *
 * فرهنگِ مشترک عمداً این‌جا نیست: شکل‌های هجابندی‌شده («پُر تَرَدُد تَرینْ»)
 * باید فقط در **متنِ خوانده‌شده** بنشینند، نه در متنی که کاربر ویرایش می‌کند.
 */
function fromLexicon(word: string, extra?: Record<string, string>): string | null {
  if (extra && extra[word]) return trimContextMarks(extra[word]);
  const entry = LEXICON[word];
  if (!entry) return null;
  return entry;
}

/**
 * حرکت‌های وابسته به جمله در پایانِ واژه (کسرهٔ اضافه، سکون، همزه) را برمی‌دارد.
 *
 * چرا مهم است (۲٫۱٫۲۱): الگوهای ذخیره‌شده در نسخه‌های قدیمی گاهی با کسرهٔ اضافهٔ
 * پایانِ واژه ذخیره می‌شدند. همان کسره در متن می‌نشست و موتور «ترددِ» می‌خواند
 * (`tˌaraddˈode`) حتی جایی که اضافه لازم نبود. این حرکت‌ها را فقط خودِ جمله
 * تعیین می‌کند، نه الگو.
 */
export function trimContextMarks(form: string): string {
  return (form ?? '').replace(/[\u0650\u0652\u0654]+$/u, '');
}

/**
 * شکل نوشتاری کسره‌ی اضافه بر اساس حرف آخر واژه.
 *  - «خانه» → «خانهٔ»   (هٔ)
 *  - «زیبا»  → «زیبایِ» (یِ)
 *  - «بازو»  → «بازویِ»
 *  - «ملی»   → «ملیِ»
 *  - «گزارش» → «گزارشِ»
 */
export function attachEzafe(word: string): string {
  if (!word) return word;
  if (hasDiacritics(word.slice(-1)) || word.endsWith(EZAFE)) return word;
  // «حاشیه‌ی» / «خانه‌ی» / «همه‌ی» از قبل کسره‌ی اضافه دارند
  if (word.endsWith('ه\u200cی') || word.endsWith('ه‌ی')) return word;
  const last = word.slice(-1);
  if (last === 'ه' || last === 'ة') {
    /**
     * «ه»ِ پایانیِ صدادار («شبکه»، «برنامه»، «نکته») هیچ علامتی نمی‌گیرد (۲٫۱٫۱۷).
     *
     * تاریخچهٔ این خط، مهم است:
     *  ۱) اول «هٔ» می‌گذاشتیم ← موتور «ی» می‌خواند («شبکه‌یِ»).
     *  ۲) بعد کسرهٔ ساده گذاشتیم ← موتور «ه» را صامت می‌دید و «برنامه ه»
     *     می‌خواند؛ کاربر گفت: «کلمهٔ برنامه‌ی را برنامه ه خواند».
     *  ۳) حالا بی‌علامت می‌ماند: قاعدهٔ خودِ موتور، «ه»ِ پایانی را «ـه» (واکه)
     *     می‌خواند و کسرهٔ اضافه هم لازم نیست — شنیدنِ «برنامه فصل بعد» طبیعی است.
     *
     * استثنا: «ه»ِ صامت پس از «ا/آ» («ماه»، «راه»، «گیاه») کسرهٔ اضافه می‌گیرد،
     * چون آن‌جا «ه» واقعاً «h» است («ماهِ» = māhe).
     */
    const before = stripDiacritics(word).slice(-2, -1);
    if (before === 'ا' || before === 'آ') return `${word}${KASRA}`;
    return word;
  }
  if (last === 'ا' || last === 'آ' || last === 'و') return `${word}ی${KASRA}`;
  if (last === 'ی') return `${word}${KASRA}`;
  if (/[\u0600-\u06FF]/.test(last)) return `${word}${KASRA}`;
  return word;
}

/** فعل‌های ربطی که پیش از آن‌ها سکونِ واژهٔ قبل لازم است */
const COPULA_BARES = new Set(['است', 'بود', 'هست', 'نیست', 'شد', 'شود', 'باشد', 'بوده', 'شده']);

/** واژهٔ بعدی (بی‌اعراب) پس از توکنِ داده‌شده */
function nextWordAfter(parts: string[], index: number): string | null {
  for (let cursor = index + 1; cursor < parts.length; cursor += 1) {
    const token = parts[cursor];
    if (!token) continue;
    /** نشانه‌گذاری (ویرگول/نقطه/…) مرزِ بند است؛ سکون از آن نمی‌گذرد */
    if (!/[\u0621-\u06FF]/.test(token) && token.trim()) return null;
    if (!/[\u0621-\u06FF]/.test(token)) continue;
    return stripDiacritics(token);
  }
  return null;
}

/** آیا واژه با واکه شروع می‌شود (ا/آ/ع…)؟ */
function startsWithVowel(word: string): boolean {
  return /^[اآعإأ]/.test(word);
}

/** نویسه‌هایی که سکون می‌پذیرند (همهٔ حروفِ بی‌واکهٔ فارسی) */
const SUKUN_LETTERS = /[\u0628-\u063A\u0641-\u0647\u067E\u0686\u0698\u06A9\u06AF\u06CC]/;

/**
 * سکون روی حرفِ آخر — فقط اگر واژه با یک حرفِ صامت تمام شود و اعرابی ندارد.
 * «تحویل» → «تحویلْ» · «شبکه» دست‌نخورده می‌ماند (ه در پایان صدادار است).
 */
function attachSukun(word: string): string {
  if (!word) return word;
  if (hasDiacritics(word.slice(-1))) return word;
  const last = word.slice(-1);
  if (!SUKUN_LETTERS.test(last)) return word;
  /** «ه» در پایانِ واژهٔ فارسی صدادار است؛ سکون نمی‌گیرد */
  if (last === 'ه') return word;
  return `${word}${SUKUN}`;
}

/**
 * اعراب‌گذاری متن فارسی.
 *
 * نمونه:
 *   diacritize('گزارش عملکرد شبکه در سال گذشته')
 *   → 'گُزارِشِ عَمَلکَردِ شَبَکِه در سالِ گُذَشتِه'
 */
export function diacritize(text: string, options: DiacritizeOptions = {}): string {
  const {
    ezafe = true,
    force = false,
    extra,
    roles,
    noEzafe,
    sukun = false,
    ezafeOnly = false,
  } = options;
  const source = force ? stripDiacritics(text ?? '') : (text ?? '');
  if (!source.trim()) return source;

  /**
   * توکن‌ها با همان تقسیم‌بندیِ موتورِ نقش‌ها ساخته می‌شوند تا اندیسِ تصمیم‌ها
   * یکی باشد: واژه، فاصله و نشانه همه سرِ جایشان می‌مانند.
   */
  const parts = splitSpeechParts(source);
  const words: string[] = [];
  const manual: boolean[] = [];

  parts.forEach((part) => {
    /**
     * تکه‌های بازنویسیِ تلفظی («راه اندازی») مهرِ نامرئی دارند؛ اعراب‌گذاری
     * به آن‌ها دست نمی‌زند، وگرنه «راهِ اندازیِ» ساخته می‌شد (۲٫۱٫۸).
     */
    if (part.includes(SEALED)) {
      words.push(part.split(SEALED).join(''));
      manual.push(true);
      return;
    }
    if (!PERSIAN_WORD.test(part)) {
      words.push(part);
      manual.push(false);
      return;
    }
    /**
 * «ه»ِ پایانیِ صدادار: «شبکه»، «برنامه»، «نکته»، «سه».
 *
 * این واژه‌ها اعراب نمی‌گیرند. تجربهٔ فونمی: «شَبَکِه» → `ʃabˈakeh` (با «ه»)
 * و «شَبَکِهِ» → `ʃˌabakˈehe`؛ ولی خودِ «شبکه» → `ʃabˈakeː` — دقیقاً همان چیزی
 * که باید شنیده شود.
 */
function isSilentHeFinal(word: string): boolean {
  const bare = stripDiacritics(word);
  if (!bare.endsWith('ه') && !bare.endsWith('ة')) return false;
  const before = bare.slice(-2, -1);
  /** «ماه»، «راه»، «کوه»: «ه» صامت است، نه واکهٔ پایان */
  return before !== 'ا' && before !== 'آ' && before !== 'و';
}

/** اعرابِ دستیِ کاربر همیشه مقدس است */
    if (isSilentHeFinal(part)) {
      /**
       * تشدیدِ نوشته‌شده پاک نمی‌شود (۲٫۱٫۲۹): کاربر «جادّه/بچّه» می‌نویسد و
       * انتظار دارد همان‌گونه خوانده شود. پاک‌کردنِ اعراب این‌جا فقط برای
       * حرکت‌های واکه‌ای است که خوانشِ «ه» را خراب می‌کنند، نه برای تشدید.
       */
      /**
       * شکلِ موتور («جادْدِه») هم مثلِ تشدیدِ نوشته‌شده حفظ می‌شود (۲٫۱٫۳۶)؛
       * وگرنه مرحلهٔ بعد حرکت‌ها را پاک می‌کرد و «جاده» با خوانشِ غلط می‌رفت.
       */
      words.push(part.includes(SHADDA) || hasEngineDoubling(part) ? part : stripDiacritics(part));
      manual.push(true);
      return;
    }
    if (!force && hasDiacritics(part)) {
      words.push(part);
      manual.push(true);
      return;
    }
    /**
     * «فقط کسرهٔ اضافه» (۲٫۱٫۴۰): واژه بی‌حرکت می‌ماند؛ فقط شکلِ صریحِ
     * واژگان (اصلاحِ خودِ کاربر) روی آن می‌نشیند.
     */
    if (ezafeOnly && !force) {
      /** فقط شکلِ صریحِ **خودِ کاربر**؛ واژگانِ همراهِ هسته در این حالت نمی‌نشیند */
      const explicit = extra?.[part] ? trimContextMarks(extra[part]) : null;
      words.push(explicit ?? part);
      manual.push(false);
      return;
    }
    const direct = fromLexicon(part, extra);
    if (direct) {
      words.push(direct);
      manual.push(false);
      return;
    }
    /** «می‌» و «نمی‌» جدا اعراب‌گذاری می‌شوند */
    let prefix = '';
    let base = part;
    for (const candidate of ['نمی‌', 'می‌']) {
      if (base.startsWith(candidate) && base.length > candidate.length) {
        prefix = candidate === 'می‌' ? 'می‌' : 'نِمی‌';
        base = base.slice(candidate.length);
        break;
      }
    }
    const vocalized = fromLexicon(base, extra);
    words.push(prefix + (vocalized ?? base));
    manual.push(false);
  });

  if (!ezafe) return words.join('');

  /** نقشهٔ متن برای تحلیل: واژه‌های دستی همان‌طور که هستند، بقیه بی‌اعراب */
  const planText = parts
    .map((part, index) => (manual[index] ? part : stripDiacritics(part)))
    .join('');
  const decisions = planEzafe(planText, { roles, noEzafe });
  decisions.forEach((decision) => {
    if (!decision.ezafe) return;
    const current = words[decision.index];
    if (!current) return;
    words[decision.index] = attachEzafe(current);
  });

  /**
   * سکونِ صریح (۲٫۱٫۱۳).
   *
   * کاربر: «در جملهٔ زمان تحویل است، به تحویل کسرفه اضافه کرده که این‌جا سکون
   * دارد». موتور گفتار واژهٔ بی‌حرکت را در برابر واژهٔ بعدی با یک واکه‌ی
   * میانجی می‌خواند («تحویلِ است»)؛ سکون همان «بی‌واکه» است و جلوی آن را
   * می‌گیرد. فقط جایی گذاشته می‌شود که واقعاً خطرِ واکهٔ ناخواسته هست:
   *   - واژهٔ بعد فعلِ ربطی است («تحویل است»، «پایان بود»)
   *   - واژهٔ بعد با واکه شروع می‌شود («تحویل امروز»)
   */
  if (sukun && !ezafeOnly) {
    decisions.forEach((decision) => {
      if (decision.ezafe) return;
      const current = words[decision.index];
      if (!current) return;
      const next = nextWordAfter(parts, decision.index);
      if (!next) return;
      if (!(COPULA_BARES.has(next) || startsWithVowel(next))) return;
      words[decision.index] = attachSukun(current);
    });
  }

  /** سکون هرگز کسره نمی‌گیرد؛ اگر جایی چنین شد، پاک می‌شود */
  const finished = stripKasraAfterSukun(words.join(''));
  /**
   * ۲٫۱٫۲۴: حرکت روی واژه‌های تشدیدی («مُتَصِل») و روی «ا» («اَگَر») تلفظ را
   * خراب می‌کند. خروجیِ همین تابع در پنل هم نشان داده می‌شود، پس همان‌جا هم
   * پاک می‌شود تا آنچه می‌بینی با آنچه شنیده می‌شود یکی باشد.
   */
  return stripHarmfulMarks(finished);
}

/** فهرست علامت‌ها برای صفحه‌کلید اعراب در رابط کاربری */
export const DIACRITIC_KEYS: Array<{ mark: string; label: string; title: string }> = [
  { mark: FATHA, label: 'َ', title: 'فتحه (a)' },
  { mark: KASRA, label: 'ِ', title: 'کسره (e)' },
  { mark: DAMMA, label: 'ُ', title: 'ضمه (o)' },
  { mark: SUKUN, label: 'ْ', title: 'سکون' },
  { mark: SHADDA, label: 'ّ', title: 'تشدید' },
  { mark: EZAFE, label: 'ٔ', title: 'کسره‌ی اضافه (خانهٔ)' },
  { mark: TANVIN_FATH, label: 'ً', title: 'تنوین فتح' },
  { mark: TANVIN_KASR, label: 'ٍ', title: 'تنوین کسر' },
  { mark: TANVIN_DAMM, label: 'ٌ', title: 'تنوین ضم' },
];
