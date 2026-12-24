/**
 * «متن از صدا» — از ۱٫۷۹٫۰.
 *
 * سه مسیر برای رسیدن به متنِ زمان‌دار یک کلیپ:
 *  ۱) فایل زیرنویس (SRT/VTT) که از قبل دارید — همیشه کار می‌کند و دقیق است.
 *  ۲) سرور محلی گفتار (`tools/chatterbox/server.py`) اگر faster-whisper نصب
 *     باشد؛ همان سرور، صدای خود کلیپ را می‌شنود و متن را با زمان برمی‌گرداند.
 *  ۳) چسباندن متن خام و تقسیم مساوی (در پنل کلیپ موجود است).
 *
 * همه‌ی توابع تجزیه/نرمال‌سازی خالص‌اند تا تست شوند؛ فقط دو تابع آخر شبکه‌ای‌اند.
 */
import type { ClipCue } from './clip';
import { DEFAULT_TTS_SERVER, normalizeServerUrl } from './ttsServer';

export interface TranscriptCue {
  /** ثانیه از ابتدای فایل */
  start: number;
  end: number;
  text: string;
}

export interface SttStatus {
  /** سرور پاسخ داد */
  reachable: boolean;
  /** سرور مدل گفتار-به-متن دارد */
  ready: boolean;
  /** توضیح کوتاه برای رابط */
  message: string;
}

const TIME = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})|(\d{1,2}):(\d{2})[,.](\d{1,3})|(\d{1,2}):(\d{2})/;

/** «00:01:02,500» یا «01:02.500» یا «62.5» را به ثانیه تبدیل می‌کند */
export function parseTimestamp(raw: string): number {
  const value = raw.trim().replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(value)) return Math.max(0, Number(value));
  const match = value.match(TIME);
  if (!match) return 0;
  if (match[1] !== undefined) {
    return (
      Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4].padEnd(3, '0')) / 1000
    );
  }
  if (match[5] !== undefined) {
    return Number(match[5]) * 60 + Number(match[6]) + Number(match[7].padEnd(3, '0')) / 1000;
  }
  return Number(match[8]) * 60 + Number(match[9]);
}

/** متن زیرنویس را از تگ‌های `<i>`/`<b>` و کدهای موقعیت پاک می‌کند */
function cleanCueText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

/**
 * تجزیه‌ی SRT یا VTT. هر بلوک با یک خط زمان (« --> ») شناخته می‌شود و متن
 * بلوک تا خط خالی بعدی ادامه دارد. ورودی خراب نباید خطا بدهد؛ فقط نادیده
 * گرفته می‌شود.
 */
export function parseSubtitle(input: string): TranscriptCue[] {
  if (!input) return [];
  const text = input.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const cues: TranscriptCue[] = [];
  const blocks = text.split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    if (!lines.length) continue;
    const timeIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeIndex === -1) continue;
    const [from, to] = lines[timeIndex].split('-->');
    const start = parseTimestamp(from ?? '');
    // پس از «-->» گاهی تنظیمات موقعیت می‌آید؛ فقط خود زمان خوانده می‌شود
    const endPart = (to ?? '').trim().split(/\s+/)[0] ?? '';
    const end = parseTimestamp(endPart);
    const body = cleanCueText(lines.slice(timeIndex + 1).join(' '));
    if (!body) continue;
    cues.push({ start, end: Math.max(end, start + 0.2), text: body });
  }
  return normalizeTranscript(cues);
}

/**
 * زمان‌ها مرتب و بدون هم‌پوشانی می‌شوند و متن‌های خالی حذف می‌شوند.
 * اگر پایانی بعد از شروع بعدی باشد، به شروع بعدی بریده می‌شود تا نوار پیشرفت
 * کلیپ و جمله‌ی فعال درست کار کند.
 */
export function normalizeTranscript(cues: TranscriptCue[]): TranscriptCue[] {
  const sorted = cues
    .map((cue) => ({
      start: Math.max(0, Number(cue.start) || 0),
      end: Math.max(0, Number(cue.end) || 0),
      text: String(cue.text ?? '').trim(),
    }))
    .filter((cue) => cue.text.length > 0)
    .sort((a, b) => a.start - b.start);
  const result: TranscriptCue[] = [];
  sorted.forEach((cue, index) => {
    const next = sorted[index + 1];
    const start = cue.start;
    let end = cue.end > start ? cue.end : start + 1.6;
    if (next && end > next.start) end = Math.max(start + 0.2, next.start);
    result.push({ start, end, text: cue.text });
  });
  return result;
}

/** متن زمان‌دار را برای صحنه‌ی کلیپ آماده می‌کند (کلیدهای ClipCue) */
export function transcriptToClipCues(cues: TranscriptCue[], limit = 40): ClipCue[] {
  return normalizeTranscript(cues)
    .slice(0, limit)
    .map((cue) => ({ text: cue.text, start: cue.start, end: cue.end }));
}

export interface TranscriptStats {
  count: number;
  chars: number;
  /** آخرین ثانیه‌ای که متن دارد */
  end: number;
}

export function transcriptStats(cues: TranscriptCue[]): TranscriptStats {
  return {
    count: cues.length,
    chars: cues.reduce((sum, cue) => sum + cue.text.length, 0),
    end: cues.reduce((max, cue) => Math.max(max, cue.end), 0),
  };
}

/** آیا سرور محلی، مدل گفتار-به-متن دارد؟ */
export async function sttStatus(baseUrl?: string | null): Promise<SttStatus> {
  const url = normalizeServerUrl(baseUrl || DEFAULT_TTS_SERVER);
  try {
    const response = await fetch(`${url}/health`, { cache: 'no-store' });
    if (!response.ok) {
      return { reachable: false, ready: false, message: 'سرور گفتار پاسخ نداد.' };
    }
    const data = (await response.json()) as { stt?: boolean; stt_model?: string | null };
    if (data.stt) {
      return {
        reachable: true,
        ready: true,
        message: data.stt_model ? `سرور آماده است (${data.stt_model}).` : 'سرور آماده‌ی تبدیل گفتار به متن است.',
      };
    }
    return {
      reachable: true,
      ready: false,
      message: 'سرور بالا است ولی مدل گفتار-به-متن نصب نیست (pip install faster-whisper).',
    };
  } catch {
    return { reachable: false, ready: false, message: 'سرور محلی در دسترس نیست.' };
  }
}

export interface TranscribeOptions {
  baseUrl?: string | null;
  /** نام فایل برای سرور (برای تشخیص فرمت) */
  filename?: string;
  /** زبان؛ پیش‌فرض فارسی */
  language?: string;
  /** سیگنال لغو */
  signal?: AbortSignal;
}

/**
 * ارسال فایل صدا/ویدیو به سرور محلی و گرفتن متن زمان‌دار.
 * خطاها با پیام فارسی برمی‌گردند تا در پنل نشان داده شوند.
 */
export async function transcribeWithServer(
  file: Blob,
  options: TranscribeOptions = {},
): Promise<TranscriptCue[]> {
  const url = normalizeServerUrl(options.baseUrl || DEFAULT_TTS_SERVER);
  const form = new FormData();
  form.append('file', file, options.filename || 'clip');
  form.append('language', options.language || 'fa');
  const response = await fetch(`${url}/stt`, {
    method: 'POST',
    body: form,
    signal: options.signal,
  });
  if (!response.ok) {
    let detail = '';
    try {
      const data = (await response.json()) as { detail?: string };
      detail = data.detail ?? '';
    } catch {
      detail = '';
    }
    throw new Error(
      response.status === 501
        ? 'سرور مدل گفتار-به-متن ندارد؛ روی رایانه‌ی خود faster-whisper را نصب کنید.'
        : detail || `سرور خطا داد (${response.status}).`,
    );
  }
  const data = (await response.json()) as { cues?: TranscriptCue[] } | TranscriptCue[];
  const cues = Array.isArray(data) ? data : data.cues ?? [];
  return normalizeTranscript(cues);
}
