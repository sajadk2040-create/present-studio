/**
 * آماده‌سازی متن فارسی برای «گفتار طبیعی» پیش از ساخت صدا.
 *
 * این ماژول همان کاری را می‌کند که یک گوینده‌ی حرفه‌ای پیش از خواندن انجام
 * می‌دهد؛ ولی به‌صورت خودکار و قاعده‌محور:
 *
 *  ۱) اعداد، تاریخ، ساعت، درصد، واحد و پول را به شکل گفتاری می‌نویسد
 *     («۱۴۰۳/۰۵/۱۲» → «دوازدهمِ مردادِ هزار و چهارصد و سه»)
 *  ۲) واژه‌های چندتلفظی را با توجه به بافت جمله رفع ابهام می‌کند
 *     («مُهرِ شرکت» در برابر «مِهرِ مادری»)
 *  ۳) ساخت‌های کتابی را به فارسی طبیعی و گفتاریِ محترمانه تبدیل می‌کند
 *     («می‌باشد» → «است»)
 *  ۴) نشانه‌گذاری را برای مکث طبیعی بهینه می‌کند و جمله‌های بلند را
 *     در محل درست نفس‌گیری می‌شکند
 *  ۵) و در پایان، اعراب‌گذاری هدفمند انجام می‌دهد.
 *
 * قاعده‌ی طلایی: معنا، محتوا و ترتیب مطالب تغییر نمی‌کند؛ هیچ جمله‌ای حذف
 * یا اضافه نمی‌شود. فقط «چگونه خوانده‌شدن» بهتر می‌شود.
 */

import { COMMUNITY_PRONUNCIATION, isLegacyReshaping } from './community';
import { honorShadda, stripHarmfulMarks } from './harmfulMarks';
import { diacritize, hasDiacritics, stripDiacritics, trimContextMarks } from './diacritics';
import { repairSentences } from './sentences';
import { digitsToLatin, digitsToWords, normalizePersianText, numberToPersianWords } from './text';

/* ------------------------------------------------------------------ *
 * ۱) اعداد، تاریخ، ساعت
 * ------------------------------------------------------------------ */

const JALALI_MONTHS = [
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

const GREGORIAN_MONTHS = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
];

const ORDINALS = [
  '',
  'یکم',
  'دوم',
  'سوم',
  'چهارم',
  'پنجم',
  'ششم',
  'هفتم',
  'هشتم',
  'نهم',
  'دهم',
  'یازدهم',
  'دوازدهم',
  'سیزدهم',
  'چهاردهم',
  'پانزدهم',
  'شانزدهم',
  'هفدهم',
  'هجدهم',
  'نوزدهم',
  'بیستم',
  'بیست‌ویکم',
  'بیست‌ودوم',
  'بیست‌وسوم',
  'بیست‌وچهارم',
  'بیست‌وپنجم',
  'بیست‌وششم',
  'بیست‌وهفتم',
  'بیست‌وهشتم',
  'بیست‌ونهم',
  'سی‌ام',
  'سی‌ویکم',
];

/** روزِ ماه به شکل ترتیبی: ۱۲ → «دوازدهم» */
export function dayToOrdinal(day: number): string {
  if (day >= 1 && day <= 31) return ORDINALS[day];
  return numberToPersianWords(day);
}

const FRACTIONS: Record<string, string> = {
  '1/2': 'نیم',
  '1/3': 'یک‌سوم',
  '2/3': 'دو‌سوم',
  '1/4': 'یک‌چهارم',
  '3/4': 'سه‌چهارم',
  '1/5': 'یک‌پنجم',
  '1/8': 'یک‌هشتم',
  '1/10': 'یک‌دهم',
};

/** تاریخ شمسی/میلادی، ساعت، بازه و کسر ساده را به واژه تبدیل می‌کند. */
export function expandStructuredNumbers(input: string): string {
  // رقم‌های فارسی/عربی به لاتین تا الگوهای عددی یکسان کار کنند
  let text = digitsToLatin(input).replace(/٫/g, '.'); // ممیز فارسی

  // کسرهای پرکاربرد: ۱/۲ → نیم
  text = text.replace(/\b(\d{1,2})\/(\d{1,2})\b/g, (match, a: string, b: string) => {
    const key = `${Number(a)}/${Number(b)}`;
    return FRACTIONS[key] ?? match;
  });

  // تاریخ: ۱۴۰۳/۰۵/۱۲ یا 2024-05-12
  text = text.replace(
    /\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/g,
    (_match, y: string, m: string, d: string) => {
      const year = Number(y);
      const month = Number(m);
      const day = Number(d);
      if (month < 1 || month > 12 || day < 1 || day > 31) return _match;
      const gregorian = year >= 1800;
      const monthName = gregorian
        ? (GREGORIAN_MONTHS[month - 1] ?? '')
        : (JALALI_MONTHS[month - 1] ?? '');
      const yearWords = numberToPersianWords(year);
      const calendar = gregorian ? 'میلادی' : '';
      const tail = calendar ? ` ${calendar}` : '';
      return `${dayToOrdinal(day)}ِ ${monthName}ِ ${yearWords}${tail}`;
    },
  );

  // ساعت: ۱۴:۳۰ یا 14:00 (اگر «ساعت» قبلش آمده، تکرار نشود)
  text = text.replace(/(?:ساعت\s*)?\b(\d{1,2}):(\d{2})\b/g, (_match, h: string, m: string) => {
    const hour = Number(h);
    const minute = Number(m);
    if (hour > 24 || minute > 59) return _match;
    const hourWords = numberToPersianWords(hour);
    if (minute === 0) return `ساعتِ ${hourWords}`;
    if (minute === 30) return `ساعتِ ${hourWords} و سی دقیقه`;
    if (minute === 15) return `ساعتِ ${hourWords} و پانزده دقیقه`;
    return `ساعتِ ${hourWords} و ${numberToPersianWords(minute)} دقیقه`;
  });

  // بازه‌ی عددی: ۱۰–۲۰ یا 10 - 20 → «ده تا بیست»
  text = text.replace(
    /\b(\d+)\s*[-–—]\s*(\d+)\b/g,
    (_match, a: string, b: string) =>
      `${numberToPersianWords(Number(a))} تا ${numberToPersianWords(Number(b))}`,
  );

  return text;
}

/* ------------------------------------------------------------------ *
 * ۲) واحدها، درصد و پول
 * ------------------------------------------------------------------ */

const UNITS: Array<[RegExp, string]> = [
  [/(?<![a-z])km\s*\/\s*h(?![a-z])/gi, 'کیلومتر بر ساعت'],
  [/(?<![a-z])km2(?![a-z0-9])|(?<![a-z])km²/gi, 'کیلومتر مربع'],
  [/(?<![a-z])m2(?![a-z0-9])|(?<![a-z])m²/gi, 'متر مربع'],
  [/(?<![a-z])m3(?![a-z0-9])|(?<![a-z])m³/gi, 'متر مکعب'],
  [/(?<![a-z])kwh(?![a-z])/gi, 'کیلووات‌ساعت'],
  [/(?<![a-z])km(?![a-z0-9])/gi, 'کیلومتر'],
  [/(?<![a-z])cm(?![a-z0-9])/gi, 'سانتی‌متر'],
  [/(?<![a-z])mm(?![a-z0-9])/gi, 'میلی‌متر'],
  [/(?<![a-z])kg(?![a-z0-9])/gi, 'کیلوگرم'],
  [/(?<![a-z])mg(?![a-z0-9])/gi, 'میلی‌گرم'],
  [/(?<![a-z])ml(?![a-z0-9])/gi, 'میلی‌لیتر'],
  [/(?<![a-z])kw(?![a-z0-9])/gi, 'کیلووات'],
  [/(?<![a-z])mw(?![a-z0-9])/gi, 'مگاوات'],
  [/(?<![a-z])gb(?![a-z0-9])/gi, 'گیگابایت'],
  [/(?<![a-z])mb(?![a-z0-9])/gi, 'مگابایت'],
  [/(?<![a-z])tb(?![a-z0-9])/gi, 'ترابایت'],
  [/(?<![a-z])ha(?![a-z0-9])/gi, 'هکتار'],
  [/(?<![a-z])ton(?![a-z0-9])/gi, 'تن'],
  [/°\s*c(?![a-z])/gi, 'درجه سانتی‌گراد'],
];

/** درصد، واحدهای لاتین و نمادهای پول را به واژه‌ی خوانا تبدیل می‌کند. */
export function expandUnits(input: string): string {
  let text = digitsToLatin(input);
  text = text.replace(/(\d)\s*٪/g, '$1 درصد');
  text = text.replace(/(\d)\s*%/g, '$1 درصد');
  text = text.replace(/[$\uFF04]/g, ' دلار ');
  text = text.replace(/€/g, ' یورو ');
  text = text.replace(/£/g, ' پوند ');
  text = text.replace(/¥/g, ' ین ');
  for (const [pattern, word] of UNITS) text = text.replace(pattern, ` ${word} `);
  // «۱۲ ریال» و «۱۲ تومان» طبیعی‌اند؛ کاری لازم نیست
  return text.replace(/\s{2,}/g, ' ');
}

/* ------------------------------------------------------------------ *
 * ۳) واژه‌های چندتلفظی (رفع ابهام با بافت جمله)
 * ------------------------------------------------------------------ */

interface HomographCase {
  /** واژه‌ی بعدی (بی‌اعراب) */
  after?: RegExp;
  /** واژه‌ی قبلی (بی‌اعراب) */
  before?: RegExp;
  /** دو واژه‌ی بعدی با فاصله («و ملت») */
  afterTwo?: RegExp;
  /** دو واژه‌ی قبلی با فاصله */
  beforeTwo?: RegExp;
  /** صورت اعراب‌دار درست */
  value: string;
}

interface HomographRule {
  word: string;
  /** تلفظ پیش‌فرض وقتی هیچ نشانه‌ای در بافت نبود */
  fallback: string;
  cases: HomographCase[];
  /** اگر هیچ‌کدام از حالت‌ها مطابق نبود، بازنویسی نشود (خاموش) */
  silent?: boolean;
}

/** عبارت‌های چندواژه‌ای که پیش از قاعده‌ی تک‌واژه‌ای بررسی می‌شوند */
const HOMOGRAPH_PHRASES: Array<[RegExp, string]> = [
  [/مهر\s+و\s+امضا/g, 'مُهر و امضا'],
  [/مهر\s+و\s+محبت/g, 'مِهر و محبت'],
  [/مهر\s+مادری/g, 'مِهرِ مادری'],
  [/مهر\s+و\s+وفا/g, 'مِهر و وفا'],
  [/ماهِ?\s+مهر(?!\S)/g, 'ماهِ مِهر'],
  [/مهر\s+ازدواج/g, 'مَهرِ ازدواج'],
  [/مُهر\s+پایان/g, 'مُهرِ پایان'],
  [/کرم\s+ابریشم/g, 'کِرمِ ابریشم'],
  [/کرم\s+خاکی/g, 'کِرمِ خاکی'],
  [/کرم\s+رایانه/gi, 'کِرمِ رایانه'],
  [/کرم\s+و\s+بخشش/g, 'کَرَم و بخشش'],
  [/خوش\s+خلق/g, 'خوش‌خُلق'],
  [/ضرب‌?المثل/g, 'ضَرب‌المَثَل'],
];

const HOMOGRAPHS: HomographRule[] = [
  {
    word: 'مهر',
    fallback: 'مِهر',
    cases: [
      {
        after:
          /^(?:اداره|ثبت|رسمی|شرکت|پایان|تأیید|تایید|مالیات|برقی|دیجیتال|زده|زدن|اسناد|مدارک|گواهی|مجوز|دولت)/,
        value: 'مُهر',
      },
      { after: /^(?:ازدواج|همسر|زن|شوهر|مهریه)/, value: 'مَهر' },
      { before: /^(?:ماهِ?|ماه)$/, value: 'مِهر' },
    ],
  },
  {
    word: 'کرم',
    fallback: 'کِرِم',
    cases: [
      { after: /^(?:ابریشم|خاکی|رایانه|رایانه‌ای|ها|های)/, value: 'کِرم' },
      { after: /^(?:و|اهل|بخشش|بزرگی)$/, value: 'کَرَم' },
      { before: /^(?:اهل|صاحب)$/, value: 'کَرَم' },
      { after: /^(?:دست|صورت|پوست|آفتاب|مرطوب|اصلاح|شیو|بدن)/, value: 'کِرِم' },
    ],
  },
  {
    word: 'جرم',
    fallback: 'جُرم',
    cases: [
      { after: /^(?:آسمانی|ماده|زمین|خورشید|سنگین|مخصوص|اتمی|نسبی)/, value: 'جِرم' },
      { before: /^(?:ارتکاب|مجازات|سبک|شدید)$/, value: 'جُرم' },
    ],
  },
  {
    word: 'ملک',
    fallback: 'مِلک',
    cases: [
      { after: /^(?:آسمان|آسمان‌ها|مقرب)/, value: 'مَلَک' },
      { after: /^(?:مسکونی|تجاری|اداری|خرید|فروش|ثبت|شخصی|مردم)/, value: 'مِلک' },
      { afterTwo: /^و\s+ملت/, value: 'مُلک' },
      { after: /^(?:ملت|ایران|اسلامی|عظیم)$/, value: 'مُلک' },
    ],
  },
  {
    // پیش‌فرض eSpeak برای «شکر» همان «شِکَر» (شکر خوراکی) است و درست است؛
    // فقط «شُکر» (سپاس) نشانه‌ی بافت می‌خواهد. در بافت مبهم دست نمی‌زنیم.
    word: 'شکر',
    fallback: 'شکر',
    silent: true,
    cases: [
      { after: /^(?:خدا|خدای|گزاری|گذاری|گزار|نعمت|الهی|می‌کنم|می‌گویم|کنیم|کنید)$/, value: 'شُکر' },
      { before: /^(?:الحمد|شکرگزاری)$/, value: 'شُکر' },
    ],
  },
  {
    // «مَرد» (مرد) و «مُرد» (فعل): پیش‌فرض درست است، بافت «مرد» را تقویت می‌کند
    word: 'مرد',
    fallback: 'مَرد',
    silent: true,
    cases: [
      { afterTwo: /^و\s+(?:زن|زن‌ها)/, value: 'مَرد' },
      { after: /^(?:ها|های|بزرگ|جوان|پیر|سالخورده|کارگر|روستایی|شجاع|خوب)$/, value: 'مَرد' },
      { before: /^(?:این|آن|هر|یک|چند)$/, value: 'مَرد' },
    ],
  },
  {
    word: 'خلق',
    fallback: 'خَلق',
    cases: [
      { after: /^(?:خوش|عزیز|نیکو|بد)/, value: 'خُلق' },
      { before: /^(?:خوش|بد)$/, value: 'خُلق' },
    ],
  },
  {
    word: 'مثل',
    fallback: 'مِثل',
    cases: [
      { after: /^(?:معروف|زدن|می‌زنند|است|این‌که)/, value: 'مَثَل' },
      { before: /^(?:ضرب)$/, value: 'مَثَل' },
    ],
  },
  {
    word: 'گل',
    fallback: 'گُل',
    cases: [
      { after: /^(?:و|آلود|رس|سفال|خشتی|نرم|کوزه)/, value: 'گِل' },
      { after: /^(?:سرخ|داده|ها|فروش|آرایی|رز|نرگس|ابی|ابی‌ها|های)/, value: 'گُل' },
    ],
  },
  {
    word: 'تن',
    fallback: 'تَن',
    cases: [
      { after: /^(?:آهن|فولاد|بار|ظرفیت|محموله|ذخیره|سیمان|گندم|محمول)/, value: 'تُن' },
      { before: /^(?:هزار|صد|میلیون)$/, value: 'تُن' },
    ],
  },
  {
    word: 'دین',
    fallback: 'دین',
    cases: [
      { after: /^(?:مالی|پرداخت|بدهکار|طلب|تسویه|شرعی)/, value: 'دِین' },
      { after: /^(?:اسلام|مبین|الهی|و|دنیا)/, value: 'دین' },
    ],
  },
];

const PERSIAN_WORD = /^[\u0621-\u06CC\u200c]+$/;

/** متن را به واژه‌ها و جداکننده‌ها می‌شکند (جداکننده‌ها حفظ می‌شوند). */
function splitTokens(text: string): string[] {
  return text.split(/(\s+|[.,!?؟؛:«»()\-–—…]+)/u);
}

export interface HomographDecision {
  word: string;
  chosen: string;
  /** واژه‌ی قبلی/بعدی که تصمیم را ساخت (برای نمایش در رابط کاربری) */
  context: string;
}

/**
 * گزارش تصمیم‌های رفع ابهام برای متن (بدون تغییر متن).
 * در رابط کاربری نشان می‌دهد «شکر» بر چه اساسی «شُکر» یا «شِکر» خوانده شد.
 */
export function explainHomographs(input: string): HomographDecision[] {
  const out: HomographDecision[] = [];
  if (!input.trim()) return out;
  const tokens = splitTokens(input);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!PERSIAN_WORD.test(token)) continue;
    if (hasDiacritics(token)) continue;
    const rule = HOMOGRAPHS.find((item) => item.word === stripDiacritics(token));
    if (!rule) continue;
    const context = neighborContext(tokens, index);
    const match = matchCase(rule, context);
    if (!match) continue;
    out.push({
      word: rule.word,
      chosen: match.value,
      context: match.afterTwo
        ? `بعدی: ${context.next} ${context.next2}`
        : match.beforeTwo
          ? `قبلی: ${context.prev2} ${context.prev}`
          : match.after
            ? `بعدی: ${context.next}`
            : `قبلی: ${context.prev}`,
    });
  }
  return out;
}

/**
 * واژه‌های چندتلفظی را با توجه به واژه‌ی قبل/بعد رفع ابهام می‌کند.
 * اعراب دستی کاربر روی همان واژه همیشه مقدم است.
 */
export function resolveHomographs(input: string): string {
  if (!input.trim()) return input;
  let text = input;
  for (const [pattern, replacement] of HOMOGRAPH_PHRASES) text = text.replace(pattern, replacement);

  const tokens = splitTokens(text);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!PERSIAN_WORD.test(token)) continue;
    if (hasDiacritics(token)) continue; // اعراب دستی کاربر
    const bare = stripDiacritics(token);
    if (!bare) continue;
    const rule = HOMOGRAPHS.find((item) => item.word === bare);
    if (!rule) continue;

    const context = neighborContext(tokens, index);
    const match = matchCase(rule, context);
    if (match) {
      tokens[index] = match.value;
      continue;
    }
    if (!rule.silent && rule.fallback) tokens[index] = rule.fallback;
  }
  return tokens.join('');
}

/** بافت واژه: دو همسایه از هر طرف */
function neighborContext(tokens: string[], index: number) {
  return {
    next: nextNeighbor(tokens, index, 1),
    prev: nextNeighbor(tokens, index, -1),
    next2: secondNeighbor(tokens, index, 1),
    prev2: secondNeighbor(tokens, index, -1),
  };
}

/** قاعده‌ای که با بافت جور است (دوواژه‌ای اولویت دارد) */
function matchCase(
  rule: HomographRule,
  context: { next: string; prev: string; next2: string; prev2: string },
): HomographCase | undefined {
  return rule.cases.find((item) => {
    if (item.afterTwo && !item.afterTwo.test(`${context.next} ${context.next2}`)) return false;
    if (item.beforeTwo && !item.beforeTwo.test(`${context.prev2} ${context.prev}`)) return false;
    if (item.after && !item.after.test(context.next)) return false;
    if (item.before && !item.before.test(context.prev)) return false;
    return true;
  });
}

/** همسایه‌ی دوم (بی‌اعراب) */
function secondNeighbor(tokens: string[], index: number, step: 1 | -1): string {
  let seen = 0;
  let cursor = index + step;
  while (cursor >= 0 && cursor < tokens.length) {
    if (PERSIAN_WORD.test(tokens[cursor])) {
      seen += 1;
      if (seen === 2) return stripDiacritics(tokens[cursor]);
    }
    cursor += step;
  }
  return '';
}

/** واژه‌ی بعدی/قبلی (بی‌اعراب) با پرش از جداکننده‌ها */
function nextNeighbor(tokens: string[], index: number, step: 1 | -1): string {
  let cursor = index + step;
  while (cursor >= 0 && cursor < tokens.length) {
    const candidate = tokens[cursor];
    if (PERSIAN_WORD.test(candidate)) return stripDiacritics(candidate);
    cursor += step;
  }
  return '';
}

/* ------------------------------------------------------------------ *
 * ۴) لحن و طبیعی‌سازی
 * ------------------------------------------------------------------ */

export type SpeechTone = 'natural' | 'spoken' | 'formal';

export interface ToneOptions {
  tone?: SpeechTone;
  /** تبدیل رقم به واژه (پیش‌فرض روشن) */
  numbers?: boolean;
}

/**
 * الگوی یک عبارت فارسی با مرز واژه‌ی یونیکد.
 * (`\b` در جاوااسکریپت با حروف فارسی کار نمی‌کند چون \w فقط لاتین است.)
 */
const FA = '[\\u0621-\\u06FF\\u200c]';
function P(phrase: string, flags = 'g'): RegExp {
  const body = phrase.replace(/\s+/g, '\\s+');
  return new RegExp(`(?<!${FA})${body}(?!${FA})`, flags);
}

/** ساخت‌های کتابی → فارسی طبیعی (معنا دست‌نخورده) */
const NATURAL_MAP: Array<[RegExp, string]> = [
  [P('می‌باشد'), 'است'],
  [P('می‌باشند'), 'هستند'],
  [P('می‌باشیم'), 'هستیم'],
  [P('می‌بایست'), 'باید'],
  [P('می‌بایستی'), 'باید'],
  [P('می‌گردد'), 'می‌شود'],
  [P('می‌گردند'), 'می‌شوند'],
  [P('می‌گردیم'), 'می‌شویم'],
  [P('میگردد'), 'می‌شود'],
  [P('بدین‌ترتیب'), 'به این ترتیب'],
  [P('بدین‌صورت'), 'به این صورت'],
  [P('بدین‌گونه'), 'به این شکل'],
  [P('در جهت'), 'برای'],
  [P('جهتِ'), 'برای'],
  [/جهت\s+(?!شرقی|غربی|شمالی|جنوبی|وضعیت|حرکت|جریان|بازار)/g, 'برای '],
  [P('بر روی'), 'روی'],
  [P('به عمل آمد'), 'انجام شد'],
  [P('انجام گردید'), 'انجام شد'],
  [P('صورت گرفت'), 'انجام شد'],
  [P('در خصوص'), 'درباره'],
  [P('در رابطه با'), 'درباره'],
  [P('از این رو'), 'بنابراین'],
  [P('به همین دلیل'), 'به همین دلیل'],
  [P('لذا'), 'بنابراین'],
  [P('فلذا'), 'بنابراین'],
  [P('علیهذا'), 'بنابراین'],
  [P('و همچنین'), 'همچنین'],
  [P('و یا'), 'یا'],
];

/**
 * لحن متن را برای خواندن طبیعی‌تر می‌کند.
 *  - `natural` (پیش‌فرض): حذف ساخت‌های کتابی، بدون تغییر لحن جمله.
 *  - `spoken`: علاوه بر آن، پایان جمله‌های خبری «هست» می‌شود (گفتار محاوره‌ی مؤدبانه).
 *  - `formal`: هیچ تغییری نمی‌دهد (برای اسناد رسمی که باید عیناً خوانده شوند).
 */
export function applyTone(input: string, tone: SpeechTone = 'natural'): string {
  if (tone === 'formal') return input;
  let text = input;
  for (const [pattern, replacement] of NATURAL_MAP) text = text.replace(pattern, replacement);
  if (tone === 'spoken') {
    // «این کتاب خوب است.» → «این کتاب خوب هست.»
    text = text.replace(/(?<=[\u0621-\u06FF])\s+است(?=\s*[.!؟…]|$)/gu, ' هست');
  }
  // حذف تکرارهای ناشی از جایگزینی («بنابراین بنابراین»)
  text = text.replace(/(بنابراین)(?:\s+و?\s*بنابراین)+/g, '$1');
  text = text.replace(/\b(\S+)\s+\1\b(?!-)/gu, '$1');
  return text.replace(/\s{2,}/g, ' ');
}

/* ------------------------------------------------------------------ *
 * ۵) بازگرداندن نیم‌فاصله (برای تلفظ پیوسته و طبیعی)
 * ------------------------------------------------------------------ */

const ZWNJ = '\u200c';

/**
 * پس از یکدست‌سازی نویسه‌ها، نیم‌فاصله‌ها به فاصله تبدیل می‌شوند؛ این‌جا
 * ترکیب‌های پرکاربرد را دوباره می‌چسبانیم تا موتور گفتار «می شود» را
 * «می‌شود» بخواند و اعراب‌گذاری هم درست انجام شود.
 */
export function restoreHalfSpaces(input: string): string {
  let text = input;
  // «می کند/می کنیم/می توان» → «می‌کند/می‌کنیم/می‌توان»
  // مرزِ واژه پیش از «می» لازم است، وگرنه «گامی که» → «گامی‌که» می‌شد.
  text = text.replace(
    /(?<![\u0621-\u06FF])(نمی|می)\s+([\u0621-\u06FF][\u0621-\u06FF\u200c]*)(?![\u0621-\u06FF])/g,
    (match, prefix: string, word: string) =>
      // فقط وقتی واژه‌ی بعد شکل فعلی دارد (پایان با م/ی/د/ن/ه)
      /[می\u06CCدن\u0647]$/.test(word) ? `${prefix}${ZWNJ}${word}` : match,
  );
  // «کتاب ها» → «کتاب‌ها»
  text = text.replace(/([\u0621-\u06FF]) (ها|های|هایی|هایم|هایت|هایش)(?![\u0621-\u06FF])/g, `$1${ZWNJ}$2`);
  // «آماده اند» → «آماده‌اند»
  text = text.replace(/([\u0621-\u06FF]) (اند|ایم|اید|ام|ای)(?![\u0621-\u06FF])/g, `$1${ZWNJ}$2`);
  // «همه ی» / «خانه ی» → «همه‌ی» / «خانه‌ی»
  text = text.replace(/([\u0621-\u06FF]) ی(?![\u0621-\u06FF])/g, `$1${ZWNJ}ی`);
  return text;
}

/* ------------------------------------------------------------------ *
 * ۷.۴) حذف کسره‌ی اضافه (برای موتورهایی که آن را «ه» می‌خوانند)
 * ------------------------------------------------------------------ */

/**
 * همه‌ی نشانه‌های کسره‌ی اضافه را از متن برمی‌دارد:
 *  - کسره‌ی پایان واژه («زَمانِ» → «زَمان»)
 *  - همزه‌ی اضافه («خانهٔ» → «خانه»)
 *  - «ی» حامل اضافه («خانه‌ی» → «خانه»، «شبکه‌ی» → «شبکه»)
 *
 * اعراب درون واژه (مثل «کِتاب») دست‌نخورده می‌ماند. این کار برای وقتی است
 * که کاربر «کسره‌ی اضافه» را خاموش کرده ولی متن صحنه از قبل اعراب دارد.
 */
export function stripEzafe(input: string): string {
  if (!input) return input;
  return input
    .replace(/\u0654/gu, '')
    .replace(/([\u0621-\u06FF\u200c])\u0650(?![\u0621-\u06FF\u200c])/gu, '$1')
    .replace(/ه\u200cی(?![\u0621-\u06FF\u200c])/gu, 'ه')
    .replace(/ه\u200cی(?=[\s.,!؟:؛…])/gu, 'ه');
}

/* ------------------------------------------------------------------ *
 * ۷.۵) پاک‌سازی اعرابِ خطرناک
 * ------------------------------------------------------------------ */

/**
 * تشدید و تنوین را از متنِ صدا حذف می‌کند.
 *
 * موتورهای گفتار (به‌ویژه eSpeak) تشدید (ّ) را نمی‌شناسند و خودِ واژه‌ی
 * «تشدید» را می‌خوانند: «مُحَمَّد» → «مُحَمَد‑تشدید». تنوین هم در فارسی
 * گفتاری کاربردی ندارد. فتحه/کسره/ضمه/سکون می‌مانند چون تلفظ را دقیق می‌کنند.
 */
/**
 * «یِ» نوشتاریِ اضافه را برمی‌دارد (۲٫۱٫۱۵).
 *
 * در فارسی خیلی‌ها اضافه‌ی واژه‌های پایانیافته با «ه» را با نیم‌فاصله و «ی»
 * می‌نویسند: «شبکه‌ی لجستیک»، «برنامه‌ی فصل بعد». این «ی» فقط نشانه‌ی
 * نوشتاری است و در گفتار شنیده نمی‌شود؛ موتور صدا آن را «ی» تلفظ می‌کند
 * («شبکه‌یی») — همان چیزی که کاربر گفت: «حرف ی را اضافه می‌کند».
 *
 * پس پیش از اعراب‌گذاری، «ه‌ی» پایانی به «ه» ساده برمی‌گردد تا موتور اعراب
 * خودش جای کسره‌ی اضافه را تشخیص بدهد («شَبَکِهِ لجستیک»).
 */
export function foldEzafeHeYe(input: string): string {
  if (!input) return input;
  return input
    .split(/(\s+)/)
    .map((token) => {
      if (!/[\u0621-\u06FF]/.test(token)) return token;
      /** نشانه‌گذاریِ چسبیده به واژه جدا می‌شود و سرِ جایش برمی‌گردد */
      const match = /^([\u0621-\u06FF\u200c]+ه)\u200cی([،؛:,.!؟?»)\]]*)$/u.exec(token);
      if (!match) return token;
      return `${match[1]}${match[2]}`;
    })
    .join('');
}

export function stripUnsafeMarks(input: string): string {
  return input.replace(/[\u0651\u064B\u064C\u064D]+/gu, '');
}

/* ------------------------------------------------------------------ *
 * ۸) شکستن واژه‌های مرکب سخت برای موتور گفتار
 * ------------------------------------------------------------------ */

/**
 * صفت‌های عالی («پرترددترین»، «کم‌سابقه‌ترین») را پیش از «ترین» جدا می‌کند.
 * موتور گفتار واژه‌ی چسبیده‌ی بلند را غلط می‌خواند؛ «پرتردد ترین» خیلی
 * واضح‌تر خوانده می‌شود. فقط برای صدا است؛ متن نمایشی تغییر نمی‌کند.
 */
export function splitHardCompounds(input: string): string {
  return input
    .split(/(\s+)/)
    .map((token) => {
      if (!/^[\u0621-\u06FF\u200c]+$/.test(token)) return token;
      /**
       * واژه‌های نیم‌فاصله‌دار («بزرگ‌ترین»، «کم‌سابقه‌ترین») شکسته نمی‌شوند:
       * موتور صدا نیم‌فاصله را درست می‌فهمد و شکستن، فاصلهٔ ساختگی و کسرهٔ
       * اضافهٔ نادرست می‌ساخت («بزرگ‌ ترینِ کریدور» — ۲٫۱٫۱۶).
       */
      if (token.includes('\u200c')) return token;
      if (token.length >= 9 && token.endsWith('ترین')) {
        return `${token.slice(0, -4)} ترین`;
      }
      return token;
    })
    .join('');
}

/* ------------------------------------------------------------------ *
 * ۹) نقشه‌ی تلفظ (بازنویسی آوایی واژه‌های سخت)
 * ------------------------------------------------------------------ */


function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * واژه‌های «واژگان تلفظ» را در متن جایگزین می‌کند (بدون اعراب‌گذاری خودکار).
 * برای وقتی است که اعراب خودکار خاموش است ولی اصلاح‌های کاربر باید بمانند.
 */
export function applyLexiconWords(
  input: string,
  map?: Record<string, string>,
): string {
  if (!map) return input;
  let text = input;
  for (const [word, form] of Object.entries(map)) {
    const key = word.trim();
    const value = form.trim();
    if (!key || !value) continue;
    if (!/[\u0621-\u06FF\u200c]/.test(key)) continue;
    const pattern = new RegExp(
      `(?<![\\u0621-\\u06FF\\u200c])${escapeRegExp(key)}(?![\\u0621-\\u06FF\\u200c])`,
      'gu',
    );
    text = text.replace(pattern, value);
  }
  return text;
}

/**
 * بازنویسی‌های آواییِ آماده برای واژه‌هایی که موتور صدا (eSpeak/Piper) بلعیده
 * و یک‌جا می‌خوانَد.
 *
 * الگو (کشف کاربر، تأییدشده با فونم): واژه را به هجاهای کوتاه با حرکت کامل
 * بشکنید، با فاصله جدا کنید و پایانش سکون بگذارید:
 *
 *   پرترددترین          → portˌaraddodtˈarin          ❌ یک بلوک، تکیه‌ی غلط
 *   پُر تَرَد دُد تَرینْ → pˈor tˈarad dˈod tˈarin     ✅ هر هجا جدا، «ر» فتحه‌دار
 *
 * فاصله (نه نیم‌فاصله/کاما) لازم است؛ سکونِ پایان هم جلوی کشیده‌شدن را می‌گیرد.
 * کاربر می‌تواند هر واژه را با همین قالب در «واژگان تلفظ» بازنویسی کند.
 */
export const BUILTIN_RESPELLINGS: Record<string, string> = {
  'پرترددترین': 'پُر تَرَد دُد تَرینْ',
  'پرتردد ترین': 'پُر تَرَد دُد تَرینْ',
  'پرتردد': 'پُر تَرَد دُد',
};

/**
 * نشانگرِ واژه‌های «هجابندی‌شده» (۲٫۱٫۸).
 *
 * بازنویسیِ تلفظی مثلِ «راه‌اندازی → راه اندازی» عمداً واژه را به چند تکه
 * می‌شکند تا موتور صدا درست بخواند. ولی اعراب‌گذاری نباید این تکه‌ها را
 * واژه‌های مستقل ببیند و بینشان کسرهٔ اضافه بگذارد («راهِ اندازیِ» غلط است).
 * پس هر تکه با یک نشانگرِ نامرئی مهر می‌شود و اعراب‌گذار از آن‌ها می‌گذرد.
 */
export const SEALED = '\u2060';

/** مهر زدن روی تکه‌های یک بازنویسیِ چندواژه‌ای */
export function sealRespellings(form: string): string {
  return form
    .split(/\s+/)
    .filter(Boolean)
    .map((piece) => `${SEALED}${piece}`)
    .join(' ');
}

/** برداشتنِ مهرها پیش از فرستادنِ متن به موتور صدا */
export function unseal(text: string): string {
  return text.split(SEALED).join('');
}

/**
 * اصلاح‌های خودِ کاربر، پس از کنار گذاشتنِ شکل‌های کهنهٔ خودِ برنامه (۲٫۱٫۲۳).
 *
 * این همان فهرستی است که باید در همهٔ مرحله‌های آماده‌سازی به‌کار برود؛ اگر
 * جایی نقشهٔ خام به کار برود، شکلِ کهنه از همان‌جا دوباره به متن می‌رسد.
 */
export function filteredPronunciationMap(
  map?: Record<string, string>,
): Record<string, string> {
  /** کسره/سکونِ پایانِ شکل هم مالِ جمله است، نه مالِ الگو (۲٫۱٫۲۱) */
  const own: Record<string, string> = {};
  for (const [word, form] of Object.entries(map ?? {})) {
    const clean = trimContextMarks(form);
    if (!clean) continue;
    /**
     * شکلِ کهنهٔ خودِ برنامه را دوباره اعمال نمی‌کنیم (۲٫۱٫۲۲ و ۲٫۱٫۲۳): واژه‌هایی
     * که در فرهنگ مشترک تعریف شده‌اند، اگر در حافظهٔ کاربر هم نسخهٔ قدیمی داشته
     * باشند، شکلِ تازهٔ فرهنگ مشترک برنده است.
     *
     * مقایسه حرف‌به‌حرف است، نه رشته‌به‌رشته: کاربر گزارش داد در آغازِ کار هم در
     * الگوها و هم در «واژگان تلفظ» شکلِ غلطِ «پرترددترین» نشسته بود — با تشدید یا
     * بی‌فاصله — که در فهرستِ کوتاهِ شکل‌های کهنه نبود و از فیلتر رد می‌شد.
     */
    const shared = COMMUNITY_PRONUNCIATION[word];
    if (shared) {
      if (isLegacyReshaping(word, clean)) continue;
      /** همان شکلِ فرهنگِ مشترک است؛ نگه‌داشتنش فقط سکونِ پایانش را کم می‌کرد */
      if (trimContextMarks(shared) === clean) continue;
    }
    own[word] = clean;
  }
  return own;
}

/** نقشه‌ی مؤثر تلفظ: بازنویسی‌های آماده + واژگان کاربر (کاربر برنده است) */
export function effectivePronunciationMap(
  map?: Record<string, string>,
): Record<string, string> {
  return {
    ...BUILTIN_RESPELLINGS,
    ...COMMUNITY_PRONUNCIATION,
    ...filteredPronunciationMap(map),
  };
}

/**
 * شکل واژگان کاربر را روی متنی که اعراب گرفته هم اعمال می‌کند.
 *
 * در متن اعراب‌دار، حروف واژه با حرکت جدا شده‌اند («کِریدور») و جایگزینی
 * ساده‌ی «کریدور» نمی‌گیرد؛ این‌جا بین حروف اجازه‌ی حرکت می‌دهیم.
 */
export function applyLexiconForms(
  input: string,
  map?: Record<string, string>,
  options: { ezafe?: boolean; sukun?: boolean } = {},
): string {
  if (!map) return input;
  let text = input;
  for (const [word, form] of Object.entries(map)) {
    const key = stripDiacritics(word).trim();
    /** کسره/سکونِ پایانِ واژه مالِ جمله است، نه مالِ الگو (۲٫۱٫۲۱) */
    const value = trimContextMarks(form.trim());
    if (!key || !value) continue;
    if (!/[\u0621-\u06FF]/.test(key)) continue;
    // واژه‌های چندبخشی (هجابندی) جداگانه و ساده جایگزین می‌شوند
    if (/\s/.test(key)) continue;
    const body = key
      .split('')
      .map((char) => (char === '\u200c' ? `${char}?` : escapeRegExp(char)))
      .join('[\u064B-\u0652\u200c]*');
    const pattern = new RegExp(
      `(?<![\\u0621-\\u06FF\\u200c])${body}[\\u064B-\\u0652]*(?![\\u0621-\\u06FF\\u200c])`,
      'gu',
    );
    /**
     * الگوی کاربر برنده است — مگر این‌که همان‌جا اصلاحِ دستیِ خودِ متن باشد (۲٫۱٫۱۸).
     *
     * پیش‌تر هر واژه‌ای که حرکت داشت دست‌نخورده می‌ماند؛ پس اعرابِ «خودکاری» که
     * دکمهٔ اعراب‌گذاری در متن نوشته بود، الگوی اصلاح‌شدهٔ کاربر را باطل می‌کرد
     * («پس از اصلاح من هم دیگر آن واژگان تغییر نمی‌کنند»). حالا اگر شکلِ متن
     * دقیقاً خروجیِ خودکار موتور باشد، جای خود را به الگو می‌دهد.
     */
    text = text.replace(pattern, (match: string) => {
      if (match === value) return match;
      if (!hasDiacritics(match)) return value;
      const auto = trimContextMarks(
        diacritize(stripDiacritics(match), {
          ezafe: options.ezafe !== false,
          sukun: options.sukun !== false,
        }),
      );
      if (trimContextMarks(match) === auto) return value;
      /** اصلاحِ دستیِ خودِ متن، مقدس است */
      return match;
    });
  }
  return text;
}

/**
 * «واژگان تلفظ» می‌تواند شکل آوایی هم باشد، نه فقط اعراب:
 *   پرترددترین = پر تردد ترین
 *   اکسپورت = اِکسپورت
 * این‌جا آن واژه‌ها پیش از هر پردازش دیگری جایگزین می‌شوند (فقط برای صدا).
 */
export function applyPronunciationMap(
  input: string,
  map?: Record<string, string>,
): string {
  if (!map) return input;
  let text = input;
  for (const [word, form] of Object.entries(map)) {
    const key = word.trim();
    const value = form.trim();
    if (!key || !value) continue;
    // اگر فقط اعراب است، در مرحله‌ی اعراب‌گذاری اعمال می‌شود
    if (!/\s/.test(value) && stripDiacritics(value) === stripDiacritics(key)) continue;
    if (!/[\u0621-\u06FF\u200c]/.test(key)) continue;
    const pattern = new RegExp(
      `(?<![\\u0621-\\u06FF\\u200c])${escapeRegExp(key)}(?![\\u0621-\\u06FF\\u200c])`,
      'gu',
    );
    text = text.replace(pattern, /\s/.test(value) ? sealRespellings(value) : value);
  }
  return text;
}

/* ------------------------------------------------------------------ *
 * ۱۰) مکث‌گذاری و نشانه‌گذاری گفتاری
 * ------------------------------------------------------------------ */

/** واژه‌های عددی: مکث بین «سی» و «و» و «هفت» نمی‌گذاریم */
const NUMBER_WORDS = new Set([
  'صفر','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه','ده','یازده','دوازده','سیزده',
  'چهارده','پانزده','شانزده','هفده','هجده','نوزده','بیست','سی','چهل','پنجاه','شصت',
  'هفتاد','هشتاد','نود','صد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد',
  'نهصد','هزار','میلیون','میلیارد','هستند','نیم',
]);

/** پیوندهایی که شکستن جمله پیش از آن‌ها طبیعی‌ترین مکث را می‌دهد */
const STRONG_CONJUNCTIONS = new Set([
  'اما',
  'ولی',
  'زیرا',
  'چون',
  'بنابراین',
  'اگر',
  'وقتی',
  'هنگامی',
  'پس',
]);

/** پیوندهای ضعیف‌تر (فقط اگر پیوند قوی پیدا نشد) */
const WEAK_CONJUNCTIONS = new Set(['و', 'که', 'تا']);

/** جمله‌های بلند را در محل «نفس‌گیری» به بخش‌های کوتاه‌تر می‌شکند. */
function insertClausePauses(sentence: string, minWords = 24): string {
  const words = sentence.split(/\s+/).filter(Boolean);
  if (words.length < minWords) return sentence;
  const breaks = words.length > Math.round(minWords * 1.9) ? 2 : 1;
  let result = words.slice();
  for (let step = 0; step < breaks; step += 1) {
    const midpoint = Math.floor(result.length / (breaks + 1)) * (step + 1);
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const allowed of [STRONG_CONJUNCTIONS, WEAK_CONJUNCTIONS]) {
      for (let index = 2; index < result.length - 2; index += 1) {
        const word = stripDiacritics(result[index]).replace(/[،؛:.]/g, '');
        if (!allowed.has(word)) continue;
        const previous = stripDiacritics(result[index - 1] ?? '').replace(/[،؛:.]/g, '');
        const following = stripDiacritics(result[index + 1] ?? '').replace(/[،؛:.]/g, '');
        // وسط عدد یا پیش از عدد، مکث نگذار
        if (NUMBER_WORDS.has(previous) || NUMBER_WORDS.has(following)) continue;
        // پیش از «و» بعد از فعل، مکث طبیعی نیست
        if (word === 'و' && /(?:کرد|شد|است|بود|دارد|دارند|یافت|داد|گرفت)$/.test(previous)) continue;
        // اگر پیش از این پیوند نشانه‌ای هست، مکث لازم نیست
        if (/[،؛:,.؟!]/.test(result[index - 1] ?? '')) continue;
        const distance = Math.abs(index - midpoint);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      }
      if (best >= 0) break;
    }
    if (best < 0) break;
    result[best - 1] = `${result[best - 1]}،`;
  }
  return result.join(' ');
}

export interface PauseOptions {
  /** مکث‌گذاری هوشمند در جمله‌های بلند (پیش‌فرض روشن) */
  smart?: boolean;
  /**
   * شدت مکث: ۱ عادی، بیشتر از ۱ جمله‌های کوتاه‌تر هم مکث می‌گیرند
   * (مثل کتاب‌خوانی آرام)، کمتر از ۱ فقط جمله‌های بسیار بلند.
   */
  scale?: number;
}

/** نشانه‌گذاری را برای خواندن طبیعی مرتب می‌کند (بدون تغییر معنا). */
export function addPauseMarks(input: string, options: PauseOptions = {}): string {
  const smart = options.smart ?? true;
  const scale = Math.max(0.25, options.scale ?? 1);
  // آستانه‌ی واژه برای مکث‌بندی وسط جمله: مکث بیشتر = آستانه‌ی کمتر
  const minWords = Math.round(24 / scale);
  let text = input
    .replace(/[•▪◦●◆■□○►]/g, ' ')
    .replace(/[|\\^~`_#*]+/g, ' ')
    .replace(/[<>[\]{}]/g, ' ')
    .replace(/\.{3,}/g, '…')
    .replace(/([!؟])\1+/g, '$1')
    .replace(/\s*؛\s*/g, '، ')
    .replace(/\s+([،.!؟:…])/g, '$1')
    .replace(/([،.!؟:…])(?=[^\s،.!؟:…])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const spaceAfter = (value: string) =>
    value
      .replace(/\s+([،.!؟:…])/g, '$1')
      .replace(/([،.!؟:…])(?=[^\s،.!؟:…])/g, '$1 ');

  if (!smart) return spaceAfter(text);

  const sentences: string[] = [];
  let current = '';
  for (const char of text) {
    current += char;
    if (/[.!؟…]/.test(char)) {
      sentences.push(current);
      current = '';
    }
  }
  if (current.trim()) sentences.push(current);
  return spaceAfter(
    sentences
      .map((sentence) => {
      const trailing = sentence.match(/[.!؟…]+\s*$/)?.[0] ?? '';
      const body = trailing ? sentence.slice(0, -trailing.length) : sentence;
        return insertClausePauses(body.trim(), minWords) + trailing;
      })
      .join('')
      .replace(/\s{2,}/g, ' ')
      .trim(),
  );
}

/* ------------------------------------------------------------------ *
 * ۶) اختصارها و واژه‌های خارجی
 * ------------------------------------------------------------------ */

const ABBREVIATIONS: Array<[RegExp, string]> = [
  [/(?<![\u0621-\u06FF])ه\.?\s?ش(?![\u0621-\u06FF])/g, 'هجری شمسی'],
  [/(?<![\u0621-\u06FF])ه\.?\s?ق(?![\u0621-\u06FF])/g, 'هجری قمری'],
  [/(?<![\u0621-\u06FF])ق\.?\s?م(?![\u0621-\u06FF])/g, 'قبل از میلاد'],
  [/\betc\.?\b/gi, 'و غیره'],
  [/\be\.?g\.?\b/gi, 'مثلاً'],
  [/\bi\.?e\.?\b/gi, 'یعنی'],
  [/\bvs\.?\b/gi, 'در مقابل'],
  [/&/g, ' و '],
];

export function expandAbbreviations(input: string): string {
  let text = input;
  for (const [pattern, replacement] of ABBREVIATIONS) text = text.replace(pattern, replacement);
  return text;
}

/* ------------------------------------------------------------------ *
 * ۷) خط لوله‌ی کامل
 * ------------------------------------------------------------------ */

export interface SpeechPrepOptions {
  /** کسره‌ی اضافه (اِ) پیش از واژه‌ی بعد — اگر صداگذار «ه» بخواند خاموش کنید */
  ezafe?: boolean;
  /**
   * شیوه‌ی کسره‌ی اضافه:
   *  - `smart`  : تشخیص خودکار با قواعد (پیش‌فرض)
   *  - `lexicon`: فقط جایی که «واژگان تلفظ» کسره دارد
   *  - `off`    : هیچ کسره‌ی اضافه‌ای (حتی اعراب دستی)
   */
  ezafeMode?: 'smart' | 'lexicon' | 'off';
  /** اصلاح ساختار جمله (نقطه‌گذاری و شکستن جمله‌های دنباله‌دار) */
  repair?: boolean;
  /** شدت مکث‌گذاری: ۰ خاموش، ۱ عادی، بیشتر از ۱ مکث بیشتر (جمله‌های کوتاه‌تر هم مکث می‌گیرند) */
  pauseScale?: number;
  /** اعراب‌گذاری خودکار پیش از خواندن (پیش‌فرض روشن) */
  diacritize?: boolean;
  /**
   * فقط کسرهٔ اضافه، بی هیچ اعرابِ خودکارِ دیگر (۲٫۱٫۴۰).
   *
   * حالتِ «روان» مدلِ درون‌مرورگر همین را می‌خواهد: فتحه/ضمه/سکونِ انبوه
   * خواندن را هجاشده می‌کند، ولی **بدونِ کسرهٔ اضافه** جمله غلط خوانده
   * می‌شود («فصل بعد» → `fˈasl bˈaʔd`، مثلِ «فصلْ بعد»).
   */
  ezafeOnly?: boolean;
  /**
   * سکونِ صریح روی واژه‌های بی‌اضافه پیش از فعلِ ربطی/واژهٔ واکه‌آغاز
   * (پیش‌فرض روشن؛ ۲٫۱٫۱۳). اگر صدای تولیدشده خشک شد، خاموشش کنید.
   */
  sukun?: boolean;
  /** لحن خواندن */
  tone?: SpeechTone;
  /** تبدیل رقم‌ها به واژه (پیش‌فرض روشن) */
  numbers?: boolean;
  /** رفع ابهام واژه‌های چندتلفظی (پیش‌فرض روشن) */
  homographs?: boolean;
  /** مکث‌گذاری هوشمند (پیش‌فرض روشن) */
  smartPauses?: boolean;
  /** واژگان سفارشی کاربر (واژه → صورت اعراب‌دار) */
  lexicon?: Record<string, string>;
}

/** خلاصه‌ی کاری که روی متن انجام شد (برای نمایش در رابط برنامه) */
export interface SpeechPrepReport {
  dates: number;
  times: number;
  units: number;
  homographs: number;
  pauses: number;
}

/**
 * متن فارسی را برای خواندن طبیعی آماده می‌کند.
 *
 * ترتیب کار مهم است: اول ساختارها (تاریخ/ساعت/واحد) به واژه تبدیل می‌شوند،
 * بعد رقم‌های باقی‌مانده، بعد لحن و رفع ابهام، و در آخر اعراب و مکث.
 */
export function prepareForSpeech(input: string, options: SpeechPrepOptions = {}): string {
  const {
    ezafe = true,
    ezafeMode,
    repair,
    pauseScale,
    diacritize: withDiacritics = true,
    tone = 'natural',
    numbers = true,
    homographs = true,
    smartPauses = true,
    lexicon,
  } = options;

  if (!input || !input.trim()) return input ?? '';

  // ۱) نویسه‌های عربی/فارسی یکدست (رقم‌ها فعلاً دست‌نخورده می‌مانند)
  let text = normalizePersianText(input, { numbersToWords: false });
  text = restoreHalfSpaces(text);
  /** «شبکه‌ی» → «شبکه» تا موتور صدا «ی» اضافه تلفظ نکند (۲٫۱٫۱۵) */
  text = foldEzafeHeYe(text);

  // ۰) اصلاح ساختار جمله (فقط نقطه‌گذاری؛ واژه‌ای تغییر نمی‌کند)
  if (repair) text = repairSentences(text);

  // ۰.۲) شیوه‌ی کسره‌ی اضافه
  const ezafeModeResolved = ezafeMode ?? (ezafe ? 'smart' : 'lexicon');
  const ezafeOn = ezafeModeResolved === 'smart';
  // «غیرفعال» = پاک‌کردن همه‌ی کسره‌های اضافه (حتی دستی).
  // «فقط واژگان» = اعراب دستی کاربر دست‌نخورده می‌ماند؛ فقط خودکار اضافه نمی‌کنیم.
  if (ezafeModeResolved === 'off') text = stripEzafe(text);

  /**
   * اصلاح‌های کاربر، یک‌بار و برای همهٔ مرحله‌ها (۲٫۱٫۲۳): پیش از این، مرحله‌های
   * پایانی (`applyLexiconWords`/`applyLexiconForms`/`diacritize`) نقشهٔ **خام** را
   * می‌گرفتند؛ پس شکلِ کهنه‌ای که در آغاز کنار گذاشته می‌شد، در پایان دوباره روی
   * متن می‌نشست — همان «باز پر ترددِ ترین می‌خواند».
   */
  const ownForms = filteredPronunciationMap(lexicon);
  const hasOwnForms = Object.keys(ownForms).length > 0;

  // ۰.۵) نقشه‌ی تلفظ: شکل آوایی واژه‌های سخت (پیش از همه‌چیز)
  text = applyPronunciationMap(text, effectivePronunciationMap(lexicon));

  // ۲) تاریخ، ساعت، بازه، کسر
  text = expandStructuredNumbers(text);

  // ۳) درصد/واحد/پول — بعد رقم‌های باقی‌مانده
  text = expandUnits(text);
  if (numbers) text = digitsToWords(text);

  // ۴) اختصارها
  text = expandAbbreviations(text);

  // ۵) لحن طبیعی
  text = applyTone(text, tone);

  // ۶) شکستن مرکب‌های سخت و رفع ابهام واژه‌های چندتلفظی
  text = splitHardCompounds(text);
  if (homographs) text = resolveHomographs(text);

  // ۷) اعراب‌گذاری هدفمند (اعراب دستی کاربر حفظ می‌شود)
  /**
   * سکونِ صریح (۲٫۱٫۱۳): واژهٔ بی‌اضافه پیش از فعلِ ربطی یا پیش از واژهٔ
   * واکه‌آغاز، سکون می‌گیرد تا موتور «تحویلِ است» نگوید. در نمایشِ پنل
   * (diacritize بدونِ این گزینه) علامت اضافه نمی‌شود.
   */
  if (withDiacritics) text = diacritize(text, { extra: ownForms, ezafe: ezafeOn, sukun: options.sukun !== false });
  /**
   * «روان» + کسرهٔ اضافه (۲٫۱٫۴۰): نه اعرابِ انبوه، نه سکون — فقط رابطهٔ
   * اضافه. پیش‌تر در این حالت هیچ کسرهٔ اضافه‌ای نمی‌نشست و «فصل بعد» بی‌واکه
   * خوانده می‌شد.
   */
  else if (options.ezafeOnly) {
    text = diacritize(text, { ezafeOnly: true, extra: ownForms, ezafe: ezafeOn });
  }
  // اگر اعراب خودکار خاموش است، اصلاح‌های کاربر (واژگان) باز هم اعمال شوند
  else if (hasOwnForms) text = applyLexiconWords(text, ownForms);

  // ۷.۹) بار دیگر: اعراب‌گذاری ممکن است کسره‌ی اضافه گذاشته باشد
  // (فقط در حالت «غیرفعال»؛ وگرنه اعراب دستی کاربر پاک می‌شد)
  if (ezafeModeResolved === 'off') text = stripEzafe(text);

  /**
   * ۸) تشدید: نه پاک، بلکه سرِ جایش (۲٫۱٫۲۹).
   *
   * پیش‌تر این‌جا همهٔ تشدیدها پاک می‌شد و تشدیدِ دستیِ کاربر بی‌اثر می‌ماند
   * («جادّه» مثلِ «جاده» خوانده می‌شد). حالا تشدیدِ نوشته‌شده می‌ماند و فقط
   * ترتیبش درست می‌شود؛ تنوین مثلِ پیش پاک می‌شود.
   */
  text = honorShadda(text);

  // ۸.۷) شکل‌های واژگان کاربر، حتی اگر متن اعراب گرفته باشد
  if (hasOwnForms) {
    text = applyLexiconForms(text, ownForms, { ezafe: ezafeOn, sukun: options.sukun !== false });
  }

  /**
   * ۸.۸) حرکت‌هایی که تلفظ را خراب می‌کنند (۲٫۱٫۲۴): حرکتِ روی «ا» مصوت را
   * کشیده می‌کند و حرکت روی واژه‌های تشدیدی، تشدید را گم می‌کند
   * («مُتَصِل» → «مُتِصل»). آخرین مرحله است تا هیچ مرحله‌ای دوباره ننشانَد.
   */
  text = stripHarmfulMarks(text);

  // ۹) مکث‌گذاری گفتاری (شدت مکث با حالت خواندن تعیین می‌شود)
  if (!smartPauses) text = addPauseMarks(text, { smart: false });
  else if (pauseScale === 0) text = addPauseMarks(text, { smart: false });
  else text = addPauseMarks(text, { smart: true, scale: pauseScale ?? 1 });

  /** مهرهای داخلی هرگز به موتور صدا نمی‌رسند (۲٫۱٫۸) */
  return unseal(text);
}
