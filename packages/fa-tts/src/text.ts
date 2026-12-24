/**
 * آماده‌سازی متن فارسی برای موتورهای گفتار.
 *
 * سه کار انجام می‌دهد:
 *  - تبدیل رقم‌ها و درصد/اعشار به واژه («۳۷٪» → «سی و هفت درصد»)، چون مدل
 *    گفتار برای رقم‌ها تلفظ درستی ندارد؛
 *  - یکدست کردن نویسه‌های عربی/فارسی و حذف علامت‌های اضافه؛
 *  - شکستن متن به جمله‌های کوتاه (مدل و مرورگر جمله‌ی بسیار بلند را قطع
 *    می‌کنند).
 */

const ONES = ['صفر', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = [
  'ده',
  'یازده',
  'دوازده',
  'سیزده',
  'چهارده',
  'پانزده',
  'شانزده',
  'هفده',
  'هجده',
  'نوزده',
];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = [
  '',
  'صد',
  'دویست',
  'سیصد',
  'چهارصد',
  'پانصد',
  'ششصد',
  'هفتصد',
  'هشتصد',
  'نهصد',
];
const SCALES = ['', ' هزار', ' میلیون', ' میلیارد'];

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function digitsToLatin(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (char) => {
    const persian = PERSIAN_DIGITS.indexOf(char);
    if (persian >= 0) return String(persian);
    return String(ARABIC_DIGITS.indexOf(char));
  });
}

/** عدد صحیح کوچک‌تر از ۱۰۰۰ را به واژه تبدیل می‌کند. */
function below1000(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  if (hundreds > 0) parts.push(HUNDREDS[hundreds]);
  if (rest > 0) {
    if (rest < 10) parts.push(ONES[rest]);
    else if (rest < 20) parts.push(TEENS[rest - 10]);
    else {
      const tens = Math.floor(rest / 10);
      const ones = rest % 10;
      parts.push(TENS[tens]);
      if (ones > 0) parts.push(ONES[ones]);
    }
  }
  return parts.join(' و ');
}

/** عدد صحیح نامنفی را به فارسی می‌نویسد؛ صفر → «صفر». */
export function numberToPersianWords(value: number): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Math.trunc(Math.abs(value));
  if (rounded === 0) return ONES[0];
  const groups: number[] = [];
  let rest = rounded;
  while (rest > 0) {
    groups.push(rest % 1000);
    rest = Math.floor(rest / 1000);
  }
  const words: string[] = [];
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index];
    if (group === 0) continue;
    const scale = SCALES[index] ?? '';
    // «یک هزار» در فارسی طبیعی نیست؛ فقط «هزار» گفته می‌شود
    if (index === 1 && group === 1) words.push('هزار');
    else words.push(below1000(group) + scale);
  }
  return words.join(' و ');
}

/** رقم‌های داخل متن را (با درصد، اعشار و جداکننده‌ی هزارگان) به واژه تبدیل می‌کند. */
export function digitsToWords(input: string): string {
  const latin = digitsToLatin(input);
  return latin.replace(
    /(\d{1,3}(?:[,٬]\d{3})+|\d+)(?:\.(\d+))?(\s*٪|\s*%)?/g,
    (_match, intPart: string, fraction?: string, percent?: string) => {
      const integer = Number(intPart.replace(/[,٬]/g, ''));
      let phrase = numberToPersianWords(integer);
      if (fraction) {
        // اعشار با «ممیز» خوانده می‌شود: ۱۲٫۵ → «دوازده ممیز پنج»
        const decimals = fraction
          .split('')
          .map((digit) => ONES[Number(digit)] ?? '')
          .filter(Boolean)
          .join(' و ');
        phrase += ` ممیز ${decimals}`;
      }
      if (percent) phrase += ' درصد';
      return phrase;
    },
  );
}

const CHAR_MAP: Record<string, string> = {
  'ي': 'ی',
  'ك': 'ک',
  'ﻻ': 'لا',
  // نیم‌فاصله عمداً نگه داشته می‌شود: تبدیلش به فاصله واژه‌های مرکب را
  // می‌شکست («راه‌اندازی» → «راه اندازی») و موتورِ اعراب هستهٔ اضافهٔ
  // ساختگی می‌ساخت.
  'ـ': '',
  '«': '',
  '»': '',
  '"': '',
  '*': '',
  '#': '',
  '_': ' ',
  '\u200f': '',
  '\u200e': '',
};

/**
 * متن نریشن را برای گفتار آماده می‌کند: رقم‌ها به واژه، نویسه‌ها یکدست،
 * فاصله‌های اضافه حذف.
 */
export function normalizePersianText(input: string, options: { numbersToWords?: boolean } = {}): string {
  const numbersToWords = options.numbersToWords ?? true;
  let text = (input ?? '').toString();
  text = digitsToLatin(text);
  if (numbersToWords) text = digitsToWords(text);
  text = text.replace(
    /[يكﻻ‌ـ«»"*#_\u200f\u200e]/g,
    (char) => CHAR_MAP[char] ?? char,
  );
  text = text.replace(/[（）()\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
  return text;
}

/**
 * متن را به جمله‌های قابل خواندن می‌شکند؛ جمله‌های بسیار بلند هم در
 * نزدیک‌ترین مرز ویرگول/نقطه شکسته می‌شوند تا مدل وسط کار قطع نشود.
 */
export function splitSentences(input: string, maxLength = 220): string[] {
  const clean = (input ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const rough = clean.match(/[^.!?؟…؛;]+[.!?؟…؛;]*/g) ?? [clean];
  const result: string[] = [];
  for (const piece of rough) {
    let sentence = piece.trim();
    if (!sentence) continue;
    while (sentence.length > maxLength) {
      const window = sentence.slice(0, maxLength);
      const breakAt = Math.max(
        window.lastIndexOf('،'),
        window.lastIndexOf(' '),
        window.lastIndexOf(':'),
      );
      const cut = breakAt > maxLength * 0.5 ? breakAt : maxLength;
      result.push(sentence.slice(0, cut).trim());
      sentence = sentence.slice(cut).trim();
    }
    if (sentence) result.push(sentence);
  }
  return result;
}
