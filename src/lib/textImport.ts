/**
 * ورود متن از بیرون: پیست از کلیپ‌بورد، فایل متنی (txt/md) و فایل ورد (docx).
 *
 * هدف: کاربر متنی را که دارد (گزارش، نامه، فصل کتاب) وارد کند، صفحه‌ها را
 * انتخاب کند و برنامه از هر صفحه صحنه‌های آماده بسازد — بدون این‌که لازم باشد
 * تک‌تک جمله‌ها را دستی کپی کند.
 *
 * همه‌ی توابع این فایل خالص‌اند (به‌جز خواندن فایل) تا تست‌شان آسان باشد؛
 * ساخت صحنه هم به `timeline` وابسته نیست و فقط از قالب‌های پیش‌فرض استفاده
 * می‌کند.
 */
import { strFromU8, unzipSync } from 'fflate';
import { DEFAULT_SCENE_TEMPLATES, newId } from './timeline';
import type { BulletsScene, QuoteScene, Scene, StatsScene, TitleScene } from '../types';

/** یک صفحه (یا بخش) از متن واردشده */
export interface TextPage {
  /** شناسه‌ی پایدار برای انتخاب/لغو انتخاب در رابط */
  id: string;
  /** شماره‌ی صفحه از ۱ */
  index: number;
  /** عنوان صفحه، اگر متن تیتر داشته باشد */
  heading: string;
  /** متن بدنه */
  text: string;
  words: number;
}

export type ImportMode = 'auto' | 'bullets' | 'stats' | 'quote';

export const IMPORT_MODE_LABELS: Record<ImportMode, string> = {
  auto: 'خودکار (بهترین قالب برای هر صفحه)',
  bullets: 'همه به شکل فهرست نکته‌ها',
  stats: 'همه به شکل کارت شاخص‌ها',
  quote: 'همه به شکل نقل‌قول / جمله‌ی کلیدی',
};

const ZWNJ = '\u200c';

/** نویسه‌های کنترلی و فاصله‌های عجیب متن‌های کپی‌شده را پاک می‌کند */
export function tidyText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** شمارش واژه با توجه به نیم‌فاصله (فارسی) */
export function countWords(text: string): number {
  const clean = text.replace(/[.,؛:!؟?()«»"'\n]/g, ' ').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

const SENTENCE_END = /([.!؟?…]|[؛]|\n)+/;

/**
 * تقسیم متن به جمله‌ها. نقطه‌ی داخل عدد (۲٫۴ یا 3.5) و حروف اختصاری را
 * نمی‌شکند تا «۳٫۵ میلیون» یک جمله بماند.
 */
export function splitSentences(text: string): string[] {
  const clean = tidyText(text);
  if (!clean) return [];
  const parts: string[] = [];
  let buffer = '';
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    buffer += ch;
    const isEnd = SENTENCE_END.test(ch) && ch !== '';
    if (!isEnd) continue;
    const next = clean[i + 1] ?? '';
    // نقطه‌ی داخل عدد یا میان حروف لاتین را نگه می‌داریم
    if (ch === '.' && (/[0-9۰-۹]/.test(buffer[buffer.length - 2] ?? '') || /[a-zA-Z]/.test(next))) {
      continue;
    }
    const trimmed = buffer.replace(/^[\s.،؛:]+/, '').trim();
    if (trimmed) parts.push(trimmed);
    buffer = '';
  }
  const tail = buffer.trim();
  if (tail) parts.push(tail);
  return parts.filter((part) => countWords(part) > 0);
}

/** بلوک‌های پاراگرافی؛ بلوک‌ها با خط خالی یا هر خط جدا می‌شوند */
export function splitBlocks(text: string): string[] {
  const clean = tidyText(text);
  if (!clean) return [];
  const blankSplit = clean.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const blocks =
    blankSplit.length > 1
      ? blankSplit
      : clean
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);
  // هر بلوک ممکن است چند خط باشد؛ خط‌ها را با فاصله به هم می‌چسبانیم
  return blocks.map((block) => block.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim());
}

const HEADING_MAX = 72;

/** آیا این خط می‌تواند تیتر باشد؟ (کوتاه، بی نقطه‌ی پایانی، بی عدد تلفنی) */
export function looksLikeHeading(line: string): boolean {
  const value = line.trim();
  if (!value) return false;
  if (value.length > HEADING_MAX) return false;
  if (/[.!؟?…]$/.test(value)) return false;
  if (countWords(value) > 12) return false;
  return true;
}

const MD_HEADING = /^#{1,6}\s+(.*)$/;

function pageId(seed: number): string {
  return `page-${seed}`;
}

function toPage(index: number, heading: string, text: string): TextPage {
  const body = tidyText(text);
  return {
    id: pageId(index),
    index,
    heading: heading.trim(),
    text: body,
    words: countWords(`${heading} ${body}`),
  };
}

/**
 * تقسیم متن ساده/مارک‌داون به صفحه‌ها.
 *
 * - اگر تیتر مارک‌داون (`# …`) باشد، هر تیتر یک صفحه است.
 * - وگرنه اگر متن با خط خالی به بلوک‌ها شکسته و یکی از بلوک‌ها شبیه تیتر
 *   باشد، همان تیترها مرز صفحه می‌شوند.
 * - وگرنه متن در بسته‌های حداکثر ۱۶۰ واژه‌ای (روی مرز پاراگراف) تقسیم می‌شود.
 */
export function parsePlainText(content: string, maxWords = 160): TextPage[] {
  const clean = tidyText(content);
  if (!clean) return [];

  const rawLines = clean.split('\n').map((line) => line.trim());
  const hasMarkdown = rawLines.some((line) => MD_HEADING.test(line));

  const pages: Array<{ heading: string; lines: string[] }> = [];
  if (hasMarkdown) {
    let current: { heading: string; lines: string[] } = { heading: '', lines: [] };
    for (const line of rawLines) {
      const match = MD_HEADING.exec(line);
      if (match) {
        if (current.heading || current.lines.length) pages.push(current);
        current = { heading: match[1].trim(), lines: [] };
      } else if (line) {
        current.lines.push(line);
      }
    }
    if (current.heading || current.lines.length) pages.push(current);
  } else {
    const blocks = splitBlocks(clean);
    let current: { heading: string; lines: string[] } = { heading: '', lines: [] };
    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];
      const next = blocks[i + 1] ?? '';
      const isHeading =
        looksLikeHeading(block) &&
        (!current.lines.length || countWords(current.lines.join(' ')) >= 6) &&
        countWords(next) >= 4;
      if (isHeading && current.lines.length) {
        pages.push(current);
        current = { heading: block, lines: [] };
      } else if (isHeading && !current.lines.length) {
        current = { heading: block, lines: [] };
      } else {
        current.lines.push(block);
      }
    }
    if (current.heading || current.lines.length) pages.push(current);
  }

  // بسته‌بندی دوباره‌ی صفحه‌های بیش از حد بلند
  const result: TextPage[] = [];
  for (const page of pages) {
    const body = page.lines.join('\n\n').trim();
    if (!body) {
      if (page.heading) result.push(toPage(result.length + 1, page.heading, ''));
      continue;
    }
    if (countWords(body) <= maxWords) {
      result.push(toPage(result.length + 1, page.heading, body));
      continue;
    }
    const sentences = splitSentences(body);
    let chunk: string[] = [];
    let words = 0;
    const push = (heading: string) => {
      if (!chunk.length) return;
      result.push(toPage(result.length + 1, heading, chunk.join(' ')));
      chunk = [];
      words = 0;
    };
    push(page.heading);
    for (const sentence of sentences) {
      const size = countWords(sentence);
      if (words + size > maxWords && chunk.length) push('');
      chunk.push(sentence);
      words += size;
    }
    push('');
  }
  return result;
}

/* --------------------------------- ورد (docx) -------------------------------- */

const XML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&nbsp;': ' ',
};

export function decodeXmlText(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&[a-z]+;/gi, (entity) => XML_ENTITIES[entity.toLowerCase()] ?? entity);
}

/** متن یک پاراگراف ورد را از XML آن بیرون می‌کشد (با احترام به تب و شکست خط) */
export function paragraphText(xml: string): string {
  const withBreaks = xml
    .replace(/<w:br\s*\/>/g, '\n')
    .replace(/<w:tab\s*\/>/g, ' ');
  const parts: string[] = [];
  const token = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let match = token.exec(withBreaks);
  while (match) {
    parts.push(decodeXmlText(match[1]));
    match = token.exec(withBreaks);
  }
  return parts.join('').replace(/\s+\n/g, '\n').trim();
}

const HEADING_STYLE = /<w:pStyle[^>]*w:val="([^"]*)"/;

function isDocxHeading(xml: string): boolean {
  const style = HEADING_STYLE.exec(xml)?.[1] ?? '';
  if (/^(Heading|Title|Subtitle|Titre|heading)/i.test(style)) return !/^Subtitle/i.test(style);
  if (/<w:outlineLvl[^>]*w:val="0"/.test(xml)) return true;
  return false;
}

/**
 * خواندن فایل ورد (`.docx`) در مرورگر.
 *
 * فایل ورد یک بسته‌ی ZIP است؛ متن اصلی در `word/document.xml` قرار دارد.
 * صفحه‌ها بر اساس تیترهای ورد (Heading 1/2، Title) ساخته می‌شوند و اگر سند
 * تیتر نداشته باشد، متن روی مرز پاراگراف‌ها به بخش‌های ۱۶۰ واژه‌ای تقسیم می‌شود.
 */
export function parseDocx(data: Uint8Array, maxWords = 160): TextPage[] {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data, { filter: (file) => file.name === 'word/document.xml' });
  } catch {
    throw new Error('فایل ورد سالم نیست یا پسوند آن docx نیست.');
  }
  const xmlBytes = files['word/document.xml'];
  if (!xmlBytes) throw new Error('متن داخل فایل ورد پیدا نشد (فقط docx پشتیبانی می‌شود).');
  const xml = strFromU8(xmlBytes);

  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? xml;
  const paragraphs = body.split(/<\/w:p>/).map((part) => part);
  const blocks: Array<{ heading: boolean; text: string }> = [];
  for (const raw of paragraphs) {
    const text = paragraphText(raw);
    if (!text) continue;
    blocks.push({ heading: isDocxHeading(raw), text });
  }
  if (!blocks.length) return [];

  // ساخت صفحه‌ها: تیتر شروع صفحه‌ی تازه است
  const pages: Array<{ heading: string; text: string }> = [];
  let heading = '';
  let bodyText: string[] = [];
  const flush = () => {
    if (heading || bodyText.length) pages.push({ heading, text: bodyText.join('\n\n') });
    bodyText = [];
  };
  for (const block of blocks) {
    if (block.heading) {
      flush();
      heading = block.text;
      continue;
    }
    // خط کوتاه و بدون پایان جمله، در سند بی‌تیتر هم تیتر حساب می‌شود
    const previous = bodyText[bodyText.length - 1] ?? '';
    const actsAsHeading =
      !heading &&
      !bodyText.length &&
      looksLikeHeading(block.text) &&
      countWords(block.text) <= 10;
    if (actsAsHeading) {
      flush();
      heading = block.text;
      continue;
    }
    if (previous && countWords(previous) === 0) bodyText.pop();
    bodyText.push(block.text);
  }
  flush();

  // صفحه‌های خالی (تیتر بی‌متن) حذف می‌شوند، و صفحه‌های بلند تقسیم می‌شوند
  const pagesClean = pages.filter((page) => page.heading || page.text.trim());
  const result: TextPage[] = [];
  for (const page of pagesClean) {
    if (countWords(page.text) <= maxWords) {
      result.push(toPage(result.length + 1, page.heading, decorateDocxText(page.text)));
      continue;
    }
    const sentences = splitSentences(page.text);
    let chunk: string[] = [];
    let words = 0;
    let first = true;
    const push = (headingText: string) => {
      if (!chunk.length) return;
      result.push(
        toPage(result.length + 1, headingText, decorateDocxText(chunk.join(' '))),
      );
      chunk = [];
      words = 0;
      first = false;
    };
    push(page.heading);
    for (const sentence of sentences) {
      const size = countWords(sentence);
      if (words + size > maxWords && chunk.length) push(first ? page.heading : '');
      chunk.push(sentence);
      words += size;
    }
    push('');
  }
  return result;
}

/** متن خام ورد ممکن است فاصله‌ی اضافه داشته باشد؛ این‌جا مرتب می‌شود */
function decorateDocxText(text: string): string {
  return tidyText(text)
    .split('\n\n')
    .map((block) => block.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

/* ------------------------------ ساخت صحنه‌ها ------------------------------ */

const NUMBER_TOKEN = /[۰-۹0-9][۰-۹0-9٬,٫.:/]*/;
// یکاهای کوتاه؛ واژه‌های بلندتر مثل «محموله» در برچسب می‌مانند تا عدد خوانا بماند
const UNIT_TOKEN = /(٪|%|درصد|میلیون|میلیارد|هزار|تن|کیلوگرم|کیلومتر|متر|روز|ساعت|دقیقه|نفر|دلار|تومان|ریال|امتیاز)/;

/**
 * برچسب کارت شاخص را خوانا می‌کند: عبارت‌های زمانی ابتدای جمله
 * («در سه ماه گذشته…») و فعل‌های پایانی («… بود»، «… شد») حذف می‌شوند تا
 * متن کوتاه و روی کارت جا شود.
 */
const TIME_WORDS = new Set([
  'در', 'طی', 'طیِ', 'طبق', 'بر', 'اساس', 'براساس', 'طول', 'این', 'آن', 'همین', 'کل',
  'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'نیمه',
  'اول', 'دوم', 'سوم', 'چهارم', 'ابتدای', 'پایان', 'ماه', 'ماهه', 'سال', 'سالِ',
  'فصل', 'هفته', 'روز', 'گذشته', 'اخیر', 'جاری', 'قبل', 'ماههای', 'هفته‌ی', 'ماهِ',
]);

export function cleanStatLabel(label: string): string {
  const words = label.replace(/\s{2,}/g, ' ').trim().split(' ').filter(Boolean);
  while (words.length > 1 && TIME_WORDS.has(words[0].replace(/[،:؛]/g, ''))) words.shift();
  let text = words.join(' ').trim();
  text = text.replace(/\s+(بود|بودند|است|هست|شد|شدند|رسید|یافت|دارد|کرد|کردیم)$/u, '');
  text = text.replace(/[،؛:.]+$/u, '').trim();
  return text.replace(/\s{2,}/g, ' ').trim();
}

export interface StatGuess {
  label: string;
  value: string;
  hint: string;
}

/** اگر جمله‌ای «برچسب + عدد + یکا» داشته باشد، می‌تواند کارت شاخص شود */
export function guessStat(line: string): StatGuess | null {
  const text = line.trim().replace(/\s{2,}/g, ' ');
  if (!text) return null;
  const number = NUMBER_TOKEN.exec(text);
  if (!number) return null;
  const value = number[0];
  if (value.replace(/[^۰-۹0-9]/g, '').length < 1) return null;
  const after = text.slice(number.index + value.length);
  const unit = UNIT_TOKEN.exec(after)?.[0] ?? '';
  const before = text.slice(0, number.index);
  const rest = after.replace(unit, '').trim();
  const label = (before + ' ' + rest)
    .replace(/[،؛:.\-–—]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!label) return null;
  const words = cleanStatLabel(label).split(' ').filter(Boolean);
  const shortLabel = words.slice(0, 7).join(' ');
  return {
    label: shortLabel.length > 44 ? `${shortLabel.slice(0, 43).trim()}…` : shortLabel,
    value: `${value}${unit ? ` ${unit}` : ''}`,
    // راهنمای کارت خالی می‌ماند تا متن جمله دوباره زیر عدد تکرار نشود
    hint: '',
  };
}

/** جمله‌ی کوتاه‌شده برای استفاده به‌عنوان مورد فهرست */
function shorten(sentence: string, max = 96): string {
  const clean = sentence.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
}

function titleScene(heading: string, subtitle = ''): TitleScene {
  const scene = DEFAULT_SCENE_TEMPLATES.title();
  return {
    ...scene,
    title: heading,
    subtitle: subtitle.slice(0, 96),
    kicker: 'از سند واردشده',
    duration: 5,
  };
}

function bulletsScene(heading: string, items: string[], narration: string): BulletsScene {
  const scene = DEFAULT_SCENE_TEMPLATES.bullets();
  return {
    ...scene,
    title: heading || 'نکته‌های کلیدی',
    bullets: items,
    narration,
    autoDuration: Boolean(narration),
    itemStart: 0.4,
    itemStagger: Math.min(0.45, Math.max(0.2, items.length ? 0.9 / items.length + 0.18 : 0.3)),
  };
}

function statsScene(heading: string, stats: StatGuess[], narration: string): StatsScene {
  const scene = DEFAULT_SCENE_TEMPLATES.stats();
  return {
    ...scene,
    title: heading || 'شاخص‌های کلیدی',
    stats: stats.slice(0, 4),
    narration,
    autoDuration: Boolean(narration),
  };
}

function quoteScene(text: string, narration: string): QuoteScene {
  const scene = DEFAULT_SCENE_TEMPLATES.quote();
  return {
    ...scene,
    title: 'نقل‌قول',
    quote: shorten(text, 180),
    author: '',
    narration,
    autoDuration: Boolean(narration),
  };
}

export interface BuildOptions {
  mode?: ImportMode;
  /** کارت‌های شاخص حداکثر چند تا باشند */
  maxStats?: number;
  /** هر صحنه‌ی فهرست چند مورد داشته باشد */
  bulletsPerScene?: number;
}

/**
 * ساخت صحنه از صفحه‌های انتخاب‌شده.
 *
 * حالت «خودکار» برای هر صفحه:
 * - تیتر دارد → یک صحنه‌ی عنوان (تیتر + جمله‌ی اول)
 * - دو خط یا بیشتر با عدد → کارت شاخص‌ها
 * - یک جمله‌ی کوتاه → نقل‌قول
 * - وگرنه فهرست نکته‌ها (۴ مورد در هر صحنه، بقیه در صحنه‌ی بعد)
 *
 * راویِ هر صحنه همان متن صفحه است تا گفتار و تصویر یکی باشند.
 */
export function buildScenesFromPages(
  pages: TextPage[],
  options: BuildOptions = {},
): Scene[] {
  const mode = options.mode ?? 'auto';
  const maxStats = Math.min(4, Math.max(2, options.maxStats ?? 4));
  const perScene = Math.min(6, Math.max(2, options.bulletsPerScene ?? 4));
  const scenes: Scene[] = [];

  for (const page of pages) {
    const sentences = splitSentences(page.text);
    const narration = page.text.trim();
    const heading = page.heading.trim();

    if (mode === 'quote') {
      const body = sentences.length ? sentences.join(' ') : heading;
      if (!body) continue;
      scenes.push(quoteScene(body, narration));
      continue;
    }

    if (mode === 'stats') {
      const guesses = sentences
        .map((sentence) => guessStat(sentence))
        .filter((item): item is StatGuess => Boolean(item));
      if (guesses.length >= 2) {
        scenes.push(statsScene(heading, guesses.slice(0, maxStats), narration));
      } else if (sentences.length) {
        scenes.push(bulletsScene(heading, sentences.slice(0, perScene).map((s) => shorten(s)), narration));
      }
      continue;
    }

    if (mode === 'bullets') {
      if (heading) scenes.push(titleScene(heading, sentences[0] ?? ''));
      const items = sentences.map((sentence) => shorten(sentence));
      for (let i = 0; i < items.length; i += perScene) {
        const chunk = items.slice(i, i + perScene);
        scenes.push(
          bulletsScene(
            i === 0 ? heading || 'نکته‌های کلیدی' : '',
            chunk,
            i === 0 ? narration : '',
          ),
        );
      }
      continue;
    }

    // خودکار
    if (heading) scenes.push(titleScene(heading, sentences[0] ?? ''));
    if (!sentences.length) continue;

    if (sentences.length === 1 && sentences[0].length <= 160) {
      scenes.push(quoteScene(sentences[0], narration));
      continue;
    }

    const guesses = sentences
      .map((sentence) => guessStat(sentence))
      .filter((item): item is StatGuess => Boolean(item));
    if (guesses.length >= 2) {
      scenes.push(statsScene(heading, guesses.slice(0, maxStats), narration));
      const rest = sentences
        .filter((sentence) => !guessStat(sentence))
        .map((sentence) => shorten(sentence));
      if (rest.length >= 2) {
        for (let i = 0; i < rest.length; i += perScene) {
          scenes.push(bulletsScene('', rest.slice(i, i + perScene), i === 0 ? '' : ''));
        }
      }
      continue;
    }

    const items = sentences.map((sentence) => shorten(sentence));
    for (let i = 0; i < items.length; i += perScene) {
      scenes.push(bulletsScene(i === 0 ? heading || 'نکته‌های کلیدی' : '', items.slice(i, i + perScene), i === 0 ? narration : ''));
    }
  }
  return scenes;
}

/** فهرست صحنه‌ها با شناسه‌ی یکتا (ورودی ممکن است از یک صفحه دو صحنه بسازد) */
export function withFreshIds(scenes: Scene[]): Scene[] {
  return scenes.map((scene) => ({ ...scene, id: newId(scene.kind) }));
}

/** خلاصه‌ی خوانا از یک صفحه برای پیش‌نمایش در فهرست انتخاب */
export function pagePreview(page: TextPage, max = 120): string {
  const text = (page.text || page.heading).replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** آمار کوتاه ورودی، برای نمایش در پایین پنجره */
export function importSummary(pages: TextPage[]): { pages: number; words: number; scenes: number } {
  return {
    pages: pages.length,
    words: pages.reduce((sum, page) => sum + page.words, 0),
    scenes: 0,
  };
}

/** نویسه‌ی نیم‌فاصله برای جاهایی که از بیرون می‌آید (نگه‌داشتنش مفید است) */
export const ZWNJ_CHAR = ZWNJ;
