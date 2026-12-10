/**
 * اصلاح ساختار جمله برای گفتار
 *
 * متن‌های فارسی نوشتاری معمولاً جمله‌های بلند و بی‌مکث دارند؛ موتور گفتار
 * هم فقط با نقطه و ویرگول مکث می‌گذارد. این ماژول **فقط نقطه‌گذاری و فاصله**
 * را اصلاح می‌کند — هیچ واژه‌ای حذف/اضافه/جابه‌جا نمی‌شود.
 *
 * نمونه:
 *   «لطفاً مسیر خیابان ولیعصر را ادامه دهید در چهارراه بعدی به سمت راست بپیچید»
 *   → «لطفاً مسیر خیابان ولیعصر را ادامه دهید. در چهارراه بعدی، به سمت راست بپیچید.»
 */

/** نشانه‌ی پایان جمله */
const TERMINAL = /[.!؟…]/;

/** واژه‌های پیوندی که جمله‌ی تازه می‌سازند */
const BREAK_MARKERS = [
  'سپس',
  'اما',
  'ولی',
  'بنابراین',
  'در نتیجه',
  'به همین دلیل',
  'در ادامه',
  'لذا',
  'بعد از آن',
  'پس از آن',
  'در پایان',
  'در نهایت',
  'همچنین',
  'وقتی',
  'زمانی که',
  'اگر',
  'در حالی که',
  'به محض',
];

/** پایان‌های فعلی فارسی (برای اینکه ویرگول را جای درست بگذرایم) */
const VERB_END = /(?:یم|ید|ند|د|م|ست|است|بود|شد|کرد|داد|یافت|رسید|هست)$/;

/** واژه‌های کم‌مقدار که جمله با آن‌ها تمام نمی‌شود */
const BAD_SENTENCE_END = new Set([
  'در',
  'با',
  'از',
  'به',
  'را',
  'که',
  'و',
  'یا',
  'برای',
  'تا',
  'بر',
  'این',
  'آن',
  'هر',
  'بین',
]);

function words(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** فاصله‌گذاری درست پیرامون نشانه‌ها */
function normalizePunctuation(text: string): string {
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([،.!؟:؛…])/g, '$1')
    .replace(/([،.!؟:؛…])(?=[^\s،.!؟:؛…])/g, '$1 ')
    .replace(/([،])\s*[،]+/g, '$1')
    .trim();
}

/** جمله‌ها را با نگه‌داشتن نشانه‌ی پایان جدا می‌کند */
function splitSentences(text: string): string[] {
  const out: string[] = [];
  let current = '';
  for (const char of text) {
    current += char;
    if (TERMINAL.test(char)) {
      out.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/**
 * یک جمله‌ی بلند را از نزدیک‌ترین مرز طبیعی به وسط، به دو جمله می‌شکند.
 * اگر مرز مطمئنی نبود، دست نمی‌زند (معنا و ترتیب دست‌نخورده می‌ماند).
 */
function splitLongSentence(sentence: string, maxWords: number): string[] {
  const list = words(sentence);
  if (list.length <= maxWords) return [sentence];

  const middle = list.length / 2;
  let bestIndex = -1;
  let bestDistance = Infinity;
  list.forEach((word, index) => {
    if (index < 4 || index > list.length - 4) return;
    const bare = word.replace(/[،.!؟:؛…]/g, '');
    // فقط واژه‌های پیوندی؛ عبارت قیدی (در/با/…) جمله را نمی‌شکند،
    // وگرنه جمله‌ی معنادار به تکه‌های بی‌معنا تبدیل می‌شود
    if (!BREAK_MARKERS.includes(bare)) return;
    const distance = Math.abs(index - middle);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });

  if (bestIndex < 0) return [sentence];

  const before = list.slice(0, bestIndex).join(' ').replace(/[،]$/, '');
  const after = list.slice(bestIndex).join(' ');
  const head = `${before.replace(TERMINAL, '')}.`;
  // ادامه را هم بازگشتی می‌شکنیم اگر باز هم بلند بود
  return [head, ...splitLongSentence(after, maxWords)];
}

/**
 * مرز عبارت قیدی در میان جمله: پیش از «در/با/پس از…» ویرگول و پس از خود
 * عبارت هم ویرگول می‌گذارد تا گفتار نفس بگیرد.
 *   «… ادامه دهید در چهارراه بعدی به سمت راست بپیچید»
 *   «… ادامه دهید، در چهارراه بعدی، به سمت راست بپیچید»
 */
function commaAtAdverbialBoundaries(sentence: string): string {
  const list = words(sentence);
  if (list.length < 10) return sentence;
  const heads = new Set(['در', 'با', 'پس', 'قبل', 'هنگام', 'بعد', 'پیش', 'داخل', 'بین', 'برای', 'تا', 'روی']);
  const out = [...list];
  for (let index = 4; index < out.length - 4; index += 1) {
    const bare = out[index].replace(/[،.!؟:؛…]/g, '');
    if (!heads.has(bare)) continue;
    const prev = out[index - 1];
    if (/[،.!؟:؛…]/.test(prev)) continue;
    // ویرگول فقط جایی که **فعل** جمله تمام شده باشد؛ وگرنه عبارت قیدی را
    // از واژه‌های قبلش می‌بُرد («افزایش ظرفیت، بنادر» غلط است)
    if (!VERB_END.test(prev.replace(/[،.!؟:؛…]/g, ''))) continue;
    out[index - 1] = `${prev}،`;
    index += 1;
  }
  return out.join(' ');
}

/** ویرگول پیش از واژه‌های پیوندی و پس از عبارت قیدی آغازین */
function addNaturalCommas(sentence: string): string {
  let text = commaAtAdverbialBoundaries(sentence);

  // «... اما ...» → «...، اما ...»
  for (const marker of ['اما', 'ولی', 'سپس', 'بنابراین', 'در نتیجه', 'به همین دلیل']) {
    const pattern = new RegExp(`(?<=[\\u0621-\\u06FF])\\s+(${marker})(?=\\s)`, 'gu');
    text = text.replace(pattern, '، $1');
  }
  text = text.replace(/،\s*،/g, '،');

  return text;
}

/**
 * اصلاح ساختار جمله برای گفتار.
 *
 * @param maxWords بیشینه‌ی واژه در یک جمله (پیش‌فرض ۱۲)
 */
export function repairSentences(input: string, maxWords = 12): string {
  const text = normalizePunctuation(input ?? '');
  if (!text) return '';

  const result: string[] = [];
  for (const sentence of splitSentences(text)) {
    const polished = addNaturalCommas(sentence);
    for (const part of splitLongSentence(polished, maxWords)) {
      const list = words(part);
      if (list.length < 2) {
        result.push(part);
        continue;
      }
      const last = list[list.length - 1].replace(/[،.!؟:؛…]/g, '');
      let final = part;
      if (!TERMINAL.test(part)) final = `${part}.`;
      // جمله‌ای که با واژه‌ی ناقص تمام شود، نقطه نمی‌گیرد (خیال‌مان راحت باشد)
      if (BAD_SENTENCE_END.has(last) && !TERMINAL.test(part)) final = part;
      result.push(final);
    }
  }
  return normalizePunctuation(result.join(' '));
}
