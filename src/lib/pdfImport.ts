/**
 * خواندن PDF در مرورگر با pdf.js.
 *
 * دو کار انجام می‌دهد:
 * ۱) متن هر صفحه را بیرون می‌کشد و به بخش‌های قابل انتخاب (مثل ورد) تبدیل می‌کند.
 * ۲) در صورت درخواست، تصویر هر صفحه را می‌سازد تا در صحنه‌ی هایلایت استفاده شود.
 *
 * pdf.js سنگین است؛ به همین دلیل پویا (فقط وقتی PDF وارد می‌شود) بارگذاری می‌شود
 * تا سرعت باز شدن برنامه‌ی اصلی را کم نکند.
 */

/** یک صفحه‌ی خوانده‌شده از PDF */
export interface PdfPageResult {
  index: number;
  /** متنی که از صفحه بیرون آمد */
  text: string;
  /** تصویر صفحه (data URL) — فقط اگر درخواست شده باشد */
  image?: string;
}

export interface PdfReadOptions {
  /** تصویر صفحه‌ها ساخته شود؟ */
  images?: boolean;
  /** حداکثر تعداد صفحه‌هایی که پردازش می‌شوند */
  maxPages?: number;
  /** کیفیت تصویر خروجی (۰ تا ۱) */
  quality?: number;
  /** عرض تصویر خروجی به پیکسل */
  width?: number;
}

const DEFAULT_MAX_PAGES = 60;
const DEFAULT_WIDTH = 1400;

type PdfJs = typeof import('pdfjs-dist');

let pdfModule: PdfJs | null = null;
let injectedModule: PdfJs | null = null;

/**
 * فقط برای تست: ماژول pdf.js را از بیرون تزریق می‌کند تا بدون مرورگر هم
 * بتوان مسیر خواندن متن را آزمود. در برنامه‌ی واقعی هیچ‌وقت صدا زده نمی‌شود.
 */
export function setPdfModuleForTests(module: PdfJs | null): void {
  injectedModule = module;
  pdfModule = module;
}

/** بارگذاری یک‌باره‌ی pdf.js به همراه worker آن */
async function loadPdfJs(): Promise<PdfJs> {
  if (injectedModule) return injectedModule;
  if (pdfModule) return pdfModule;
  const pdfjs = await import('pdfjs-dist');
  // worker از بسته‌ی نصب‌شده با URL واقعی بارگذاری می‌شود تا Vite آن را بسته‌بندی کند
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  pdfModule = pdfjs;
  return pdfjs;
}

/** آیا این متن حرف فارسی/عربی دارد؟ (برای تشخیص جهت خط) */
function isRightToLeft(text: string): boolean {
  return /[\u0590-\u05FF\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

interface TextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  hasEOL?: boolean;
}

/**
 * بازسازی متن یک صفحه از آیتم‌های pdf.js.
 *
 * pdf.js هر تکه‌ی متن را با موقعیت می‌دهد؛ این‌جا تکه‌ها بر اساس خط (مختصات
 * عمودی) گروه می‌شوند، در خط‌های راست‌به‌چپ از راست به چپ مرتب می‌شوند و
 * فاصله‌ی زیاد بین تکه‌ها به فاصله تبدیل می‌شود تا جمله‌ها به هم نچسبند.
 */
export function rebuildPageText(items: TextItemLike[]): string {
  interface Piece {
    text: string;
    x: number;
    y: number;
    width: number;
    /** اندازه‌ی قلم از ماتریس؛ برای تشخیص فاصله‌ی واقعی بین واژه‌ها */
    size: number;
  }
  const pieces: Piece[] = [];
  for (const item of items) {
    const text = typeof item.str === 'string' ? item.str : '';
    if (!text.trim()) continue;
    const transform = item.transform ?? [1, 0, 0, 1, 0, 0];
    pieces.push({
      text,
      x: Number(transform[4] ?? 0),
      y: Number(transform[5] ?? 0),
      width: Number(item.width ?? text.length * 6),
      // مقیاس افقی در ماتریس pdf.js تقریباً همان اندازه‌ی قلم است
      size: Math.abs(Number(transform[3] ?? transform[0] ?? 1)) || 1,
    });
  }
  if (!pieces.length) return '';

  // گروه‌بندی خطوط با تلورانس عمودی
  const lines: Piece[][] = [];
  for (const piece of pieces) {
    const line = lines.find((candidate) => Math.abs(candidate[0].y - piece.y) < 4);
    if (line) line.push(piece);
    else lines.push([piece]);
  }
  lines.sort((a, b) => b[0].y - a[0].y);

  const result: string[] = [];
  for (const line of lines) {
    const rtl = isRightToLeft(line.map((piece) => piece.text).join(''));
    line.sort((a, b) => (rtl ? b.x - a.x : a.x - b.x));
    let text = '';
    let previousEnd: number | null = null;
    for (const piece of line) {
      const start = rtl ? piece.x + piece.width : piece.x;
      if (previousEnd !== null) {
        const gap = rtl ? previousEnd - start : start - previousEnd;
        // فاصله‌ی واقعی حدود یک‌چهارم اندازه‌ی قلم است؛ کمتر از آن، شکستن
        // تکه‌های یک واژه است و نباید فاصله بسازد
        const threshold = Math.max(1, piece.size * 0.22);
        if (Math.abs(gap) > threshold && !text.endsWith(' ') && !text.endsWith('\u200c')) {
          text += ' ';
        }
      }
      text += piece.text;
      previousEnd = rtl ? piece.x : piece.x + piece.width;
    }
    const clean = text.replace(/\s{2,}/g, ' ').trim();
    if (clean) result.push(clean);
  }
  return result.join('\n');
}

/** ساخت تصویر JPEG از یک صفحه‌ی PDF با canvas مرورگر */
async function renderPageImage(
  page: {
    getViewport: (options: { scale: number }) => { width: number; height: number };
    render: (options: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => {
      promise: Promise<void>;
    };
  },
  width: number,
  quality: number,
): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2, Math.max(0.5, width / Math.max(1, base.width)));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * خواندن همه‌ی صفحه‌های PDF.
 * صفحه‌های بی‌متن هم برگردانده می‌شوند (برای تصویرشان) تا کاربر خودش انتخاب کند.
 */
export async function readPdfPages(
  data: ArrayBuffer | Uint8Array,
  options: PdfReadOptions = {},
): Promise<PdfPageResult[]> {
  const pdfjs = await loadPdfJs();
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const limit = Math.min(doc.numPages, Math.max(1, options.maxPages ?? DEFAULT_MAX_PAGES));
  const quality = Math.min(1, Math.max(0.4, options.quality ?? 0.82));
  const width = Math.max(600, options.width ?? DEFAULT_WIDTH);
  const pages: PdfPageResult[] = [];
  try {
    for (let number = 1; number <= limit; number += 1) {
      const page = await doc.getPage(number);
      let text = '';
      try {
        const content = await page.getTextContent();
        text = rebuildPageText(content.items as TextItemLike[]);
      } catch {
        text = '';
      }
      const page2 = {
        getViewport: (opts: { scale: number }) => page.getViewport(opts),
        render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) =>
          page.render(opts as never),
      };
      const image = options.images ? ((await renderPageImage(page2, width, quality)) ?? undefined) : undefined;
      pages.push({ index: number, text, image });
      page.cleanup();
    }
  } finally {
    // نسخه‌های مختلف pdf.js این متد را دارند ولی در تایپ‌ها نیست
    await (doc as unknown as { destroy?: () => Promise<void> }).destroy?.();
  }
  return pages;
}
