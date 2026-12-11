/**
 * زیرنویس رنگی و ایموجی (از ۱٫۶۶٫۰).
 *
 * همه‌چیز انتخاب کاربر است: تا وقتی «زیرنویس رنگی» روشن نشود، زیرنویس دقیقاً
 * مثل قبل رسم می‌شود (رگرسیون صفر). وقتی روشن شد، سه دسته رنگ می‌گیرند:
 * اعداد/درصد، عبارت داخل «…»، و واژه‌های کلیدی خود کاربر. ایموجی هم دو راه
 * دارد: کاربر از نوار ایموجی در متن می‌گذارد، یا «ایموجی خودکار» بر پایه‌ی
 * واژه‌های جمله‌ی در حال پخش یک ایموجی به آخر زیرنویس اضافه می‌کند.
 */

export interface CaptionKeyword {
  word: string;
  color: string;
}

export interface CaptionStyle {
  /** رنگ‌واژه‌ها روشن است (پیش‌فرض خاموش تا خروجی قبلی دست‌نخورده بماند) */
  colorize: boolean;
  /**
   * خط زیر واژه‌ی در حال خواندن (از ۱٫۹۳٫۰). پیش‌فرض خاموش است: واژه فقط
   * رنگ می‌گیرد؛ اگر خواستی، از همین پنل روشنش کن.
   */
  underline: boolean;
  /** رنگ اعداد و درصدها؛ null = هم‌رنگ متن */
  numberColor: string | null;
  /** رنگ عبارت داخل «…»؛ null = هم‌رنگ متن */
  quoteColor: string | null;
  /** واژه‌های کلیدی و رنگ هرکدام */
  keywords: CaptionKeyword[];
  /** ایموجی خودکار در انتهای جمله‌ی زیرنویس */
  autoEmoji: boolean;
}

/** پالت رنگ زیرنویس؛ همه روی پس‌زمینه‌ی تیره خوانا هستند */
export const CAPTION_COLORS = [
  '#38e8c8',
  '#4aa8ff',
  '#a78bfa',
  '#ff9f43',
  '#ff5d8f',
  '#c9f24d',
] as const;

export const CAPTION_COLOR_NAMES: Record<string, string> = {
  '#38e8c8': 'فیروزه‌ای',
  '#4aa8ff': 'آبی',
  '#a78bfa': 'بنفش',
  '#ff9f43': 'نارنجی',
  '#ff5d8f': 'صورتی',
  '#c9f24d': 'لیمویی',
};

export const DEFAULT_CAPTION_STYLE: CaptionStyle = {
  colorize: false,
  underline: false,
  numberColor: '#4aa8ff',
  quoteColor: '#a78bfa',
  keywords: [],
  autoEmoji: false,
};

export const MAX_KEYWORDS = 12;

const isColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim());

/** واژه‌ی کلیدی: فاصله‌های اضافه حذف، تکراری‌ها یکی، سقف ۱۲ واژه */
export function normalizeKeywords(value: unknown): CaptionKeyword[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: CaptionKeyword[] = [];
  for (const item of value) {
    const raw = item as Partial<CaptionKeyword> | null;
    if (!raw || typeof raw.word !== 'string') continue;
    const word = raw.word.replace(/\s+/g, ' ').trim();
    if (!word) continue;
    const key = normalizeWord(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const color = isColor(raw.color) ? raw.color.toLowerCase() : CAPTION_COLORS[out.length % CAPTION_COLORS.length];
    out.push({ word, color });
    if (out.length >= MAX_KEYWORDS) break;
  }
  return out;
}

export function normalizeCaptionStyle(value: unknown): CaptionStyle {
  const input = (value ?? {}) as Partial<CaptionStyle>;
  return {
    colorize: input.colorize === true,
    underline: input.underline === true,
    numberColor: input.numberColor === null ? null : isColor(input.numberColor) ? input.numberColor.toLowerCase() : DEFAULT_CAPTION_STYLE.numberColor,
    quoteColor: input.quoteColor === null ? null : isColor(input.quoteColor) ? input.quoteColor.toLowerCase() : DEFAULT_CAPTION_STYLE.quoteColor,
    keywords: normalizeKeywords(input.keywords),
    autoEmoji: input.autoEmoji === true,
  };
}

/** نشانه‌های چسبیده به دو سر واژه («کریدور»، «رشد،») برای مقایسه حذف می‌شوند */
const EDGE_PUNCT =
  /^[\s«»"'“”‘’()\[\]{}<>.,،؛:;!?؟…\-–—]+|[\s«»"'“”‘’()\[\]{}<>.,،؛:;!?؟…\-–—]+$/g;

/** واژه‌ی مقایسه‌ای: بدون اعراب/نیم‌فاصله، بدون نشانه‌ی دو سر، یک‌شکل‌کردن ی و ک */
export function normalizeWord(word: string): string {
  return [...String(word)]
    .filter((ch) => !(ch >= '\u064B' && ch <= '\u0652') && ch !== '\u200c' && ch !== '\u200f' && ch !== '\u200e')
    .map((ch) => (ch === 'ي' ? 'ی' : ch === 'ك' ? 'ک' : ch))
    .join('')
    .toLowerCase()
    .replace(EDGE_PUNCT, '')
    .trim();
}

const NUMBER_RE = /[۰-۹0-9][۰-۹0-9٬،٫.,]*\s*(?:٪|%|درصد)?/g;
const QUOTE_PAIRS: Array<[string, string]> = [
  ['«', '»'],
  ['“', '”'],
  ['"', '"'],
  ['(', ')'],
];

interface Span {
  start: number;
  end: number;
  color: string;
}

function quoteSpans(text: string, color: string): Span[] {
  const spans: Span[] = [];
  for (const [open, close] of QUOTE_PAIRS) {
    let from = 0;
    while (from < text.length) {
      const start = text.indexOf(open, from);
      if (start < 0) break;
      const end = text.indexOf(close, start + 1);
      if (end < 0) break;
      spans.push({ start, end: end + 1, color });
      from = end + 1;
    }
  }
  return spans;
}

function numberSpans(text: string, color: string): Span[] {
  const spans: Span[] = [];
  NUMBER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = NUMBER_RE.exec(text))) {
    if (!match[0].trim()) continue;
    spans.push({ start: match.index, end: match.index + match[0].length, color });
  }
  return spans;
}

function keywordSpans(text: string, keywords: CaptionKeyword[]): Span[] {
  if (!keywords.length) return [];
  const spans: Span[] = [];
  const words = [...String(text).matchAll(/\S+/g)];
  for (const keyword of keywords) {
    const target = normalizeWord(keyword.word);
    if (!target) continue;
    // چندواژه‌ای هم پشتیبانی می‌شود: واژه‌های پشت‌سرهم مقایسه می‌شوند
    const targetParts = keyword.word.trim().split(/\s+/).map(normalizeWord).filter(Boolean);
    for (let i = 0; i + targetParts.length <= words.length; i += 1) {
      let ok = true;
      for (let j = 0; j < targetParts.length; j += 1) {
        if (normalizeWord(words[i + j][0]) !== targetParts[j]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const first = words[i];
      const last = words[i + targetParts.length - 1];
      spans.push({
        start: first.index ?? 0,
        end: (last.index ?? 0) + last[0].length,
        color: keyword.color,
      });
    }
  }
  return spans;
}

/** آیا این واژه‌ی کلیدی در متن (یک جمله یا کل نریشن) پیدا می‌شود؟ */
export function captionHasKeyword(text: string, keyword: CaptionKeyword): boolean {
  return keywordSpans(String(text ?? ''), [keyword]).length > 0;
}

/**
 * رنگ هر واژه‌ی یک جمله‌ی زیرنویس؛ خروجی دقیقاً هم‌طول واژه‌های متن است
 * (همان تقسیم `/\S+/g` که چیدمان زیرنویس استفاده می‌کند).
 * ترتیب اولویت: واژه‌ی کلیدی، عبارت داخل «…»، عدد.
 */
export function captionWordColors(text: string, style: CaptionStyle): Array<string | null> {
  const words = [...String(text).matchAll(/\S+/g)];
  const colors: Array<string | null> = words.map(() => null);
  if (!style.colorize) return colors;

  const spans: Span[] = [
    ...keywordSpans(text, style.keywords),
    ...(style.quoteColor ? quoteSpans(text, style.quoteColor) : []),
    ...(style.numberColor ? numberSpans(text, style.numberColor) : []),
  ];
  if (!spans.length) return colors;

  words.forEach((match, index) => {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    for (const span of spans) {
      if (start < span.end && end > span.start) {
        colors[index] = span.color;
        break;
      }
    }
  });
  return colors;
}

/* ---------------- ایموجی ---------------- */

/** ایموجی‌های آماده برای درج در متن (سازگار با گزارش‌ها و نقشه) */
export const EMOJI_PALETTE = [
  '📈', '📉', '📊', '🗺️', '📍', '🚚',
  '🚆', '✈️', '🚢', '🏭', '🏢', '📦',
  '💰', '🛒', '⏱️', '📅', '🎯', '🚀',
  '💡', '✅', '⚠️', '⭐', '👥', '🔍',
  '🏆', '🌍', '🤝', '🔔',
];

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u;

export function hasEmoji(text: string): boolean {
  return EMOJI_RE.test(String(text ?? ''));
}

/** رد کردن ایموجی‌های ترکیبیِ کشورها/نشانه‌ها در شمارش ساده */
export function countEmoji(text: string): number {
  return [...String(text ?? '')].filter((ch) => EMOJI_RE.test(ch)).length;
}

interface EmojiRule {
  test: RegExp;
  emoji: string;
}

/**
 * حذف ایموجی از متنی که به موتور صدا می‌رود؛ ایموجی روی صحنه و در زیرنویس
 * دیده می‌شود ولی خوانده نمی‌شود.
 */
export function stripEmoji(text: string): string {
  return String(text ?? '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}]/gu, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([،؛.!؟?])/g, '$1')
    .trim();
}

/** قاعده‌های ایموجی خودکار؛ اولین تطبیق برنده است */
export const AUTO_EMOJI_RULES: EmojiRule[] = [
  { test: /هشدار|ریسک|خطر|تأخیر|تاخیر|مشکل/, emoji: '⚠️' },
  // قاعده‌های خاص پیش از قاعده‌های عمومی می‌آیند («مسیر ریلی» باید قطار بگیرد)
  { test: /قطار|ریلی|راه‌آهن|واگن/, emoji: '🚆' },
  { test: /پرواز|فرودگاه|هوایی/, emoji: '✈️' },
  { test: /بندر|کشتی|دریا/, emoji: '🚢' },
  { test: /نقشه|مسیر|جغرافی|استان/, emoji: '🗺️' },
  { test: /تحویل|ارسال|محموله|بسته|بار/, emoji: '🚚' },
  { test: /کاهش|افت|نزول|کمتر/, emoji: '📉' },
  { test: /رشد|افزایش|صعود|بهبود|بیشتر/, emoji: '📈' },
  { test: /فروش|خرید|سفارش|مشتری/, emoji: '🛒' },
  { test: /درآمد|بودجه|سود|هزینه|تومان|ریال|پول/, emoji: '💰' },
  { test: /زمان|ساعت|دقیقه|ثانیه|مدت|مهلت/, emoji: '⏱️' },
  { test: /تاریخ|تقویم|ماه|سال|هفته|فصل/, emoji: '📅' },
  { test: /هدف|برنامه|استراتژی|نقشه راه/, emoji: '🎯' },
  { test: /تیم|همکار|کارکنان|نفر/, emoji: '👥' },
  { test: /رضایت|کیفیت|عالی|بهترین/, emoji: '⭐' },
  { test: /ایده|نوآوری|خلاق/, emoji: '💡' },
  { test: /راه‌اندازی|شروع|پرتاب|رونمایی/, emoji: '🚀' },
  { test: /کارخانه|تولید|صنعت/, emoji: '🏭' },
];

/** ایموجی مناسب جمله (یا null) */
export function autoEmojiFor(text: string): string | null {
  const value = String(text ?? '');
  if (!value.trim() || hasEmoji(value)) return null;
  for (const rule of AUTO_EMOJI_RULES) {
    if (rule.test.test(value)) return rule.emoji;
  }
  return null;
}

/** متن نمایشی زیرنویس با ایموجی خودکار (اگر روشن باشد و جمله ایموجی نداشته باشد) */
export function captionDisplayText(text: string, style: CaptionStyle): string {
  if (!style.autoEmoji) return text;
  const emoji = autoEmojiFor(text);
  if (!emoji) return text;
  return `${text.replace(/\s+$/, '')} ${emoji}`;
}
