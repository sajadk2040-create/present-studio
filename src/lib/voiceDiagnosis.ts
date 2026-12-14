/**
 * تشخیصِ «صدای رباتیک» (۲٫۱٫۲۶).
 *
 * گزارش کاربر: «همچنان با صدای رباتیک است». صدای رباتیک از اعراب نمی‌آید؛
 * اعراب فقط خوانشِ یک واژه را درست می‌کند. رباتیک‌بودن از **مسیرِ صدا** می‌آید:
 *
 *   ۱. گفتارِ خودِ مرورگر (Web Speech) — بدونِ مدلِ عصبی؛ بدترین کیفیت.
 *   ۲. مدلِ کوچکِ درون‌مرورگر (Piper medium) — طبیعی، ولی نه به اندازهٔ سرور.
 *   ۳. سرورِ Chatterbox / edge-tts — طبیعی‌ترین.
 *   ۴. سرورِ eSpeak — رباتیک (همان موتورِ قاعده‌محور).
 *
 * این ماژول فقط یک چیز را روشن می‌کند: «الان چه صدایی می‌شنوی و برای طبیعی‌تر
 * شدن چه کاری لازم است؟» — تا کاربر حدس نزند.
 */

export type VoiceEngine = 'browser' | 'local' | 'server';
export type VoiceLevel = 'robotic' | 'medium' | 'natural';

export interface VoiceDiagnosisInput {
  engine: VoiceEngine;
  /** مرورگر مدلِ عصبی را اجرا می‌کند */
  localSupported: boolean;
  /** مدل در این مرورگر دانلود و آماده است */
  localPrepared: boolean;
  /** دانلود در جریان است */
  localBusy: boolean;
  /** پیام خطای آماده‌سازی، اگر بود */
  localError?: string | null;
  /** آخرین پخش با چه چیزی انجام شد */
  lastSpokenWith?: 'model' | 'browser' | null;
  /** برچسبِ صدای مدل («گرو» یا «امیر») */
  voiceLabel?: string;
  /** سرورِ گفتار، اگر تنظیم شده باشد */
  serverUrl?: string;
  /** موتورِ سرور بر اساس پاسخِ سلامت (`espeak` = رباتیک) */
  serverKind?: string | null;
}

export type VoiceFixId =
  | 'prepare-model'
  | 'use-local'
  | 'retry-play'
  | 'use-server'
  | 'open-mirror';

export interface VoiceFix {
  id: VoiceFixId;
  label: string;
}

export interface VoiceDiagnosis {
  level: VoiceLevel;
  /** یک جملهٔ کوتاه: الان چه صدایی می‌شنوی */
  title: string;
  /** توضیحِ کوتاه: چرا و چه چیزی کمک می‌کند */
  detail: string;
  fixes: VoiceFix[];
}

/** تشخیصِ مسیرِ صدا و کارِ بعدی */
export function diagnoseVoice(input: VoiceDiagnosisInput): VoiceDiagnosis {
  const voice = input.voiceLabel ? ` (${input.voiceLabel})` : '';

  if (input.engine === 'browser') {
    return {
      level: 'robotic',
      title: 'صدای مرورگر — رباتیک',
      detail:
        'این صدا از موتورِ گفتارِ خودِ مرورگر می‌آید؛ اعراب و تلفظ هیچ اثری روی کیفیتش ندارد. ' +
        'برای صدای طبیعی، «مدل در مرورگر» را انتخاب کن (یک‌بار حدودِ ۶۰ مگابایت دانلود می‌شود).',
      fixes: [{ id: 'use-local', label: 'استفاده از مدل در مرورگر' }],
    };
  }

  if (input.engine === 'server') {
    if (input.serverKind === 'espeak') {
      return {
        level: 'robotic',
        title: 'سرور با موتور eSpeak — رباتیک',
        detail:
          'سرورِ در حالِ اجرا فقط موتورِ سبکِ eSpeak را دارد که صدای رباتیک می‌دهد. ' +
          'یا سرویسِ Chatterbox/edge-tts را بالا بیاور، یا «مدل در مرورگر» را انتخاب کن.',
        fixes: [{ id: 'use-local', label: 'استفاده از مدل در مرورگر' }],
      };
    }
    return {
      level: 'natural',
      title: input.serverUrl ? 'سرور گفتار — طبیعی‌ترین' : 'سرور گفتار — طبیعی',
      detail: 'صدا از سرویسِ عصبیِ سرور ساخته می‌شود؛ طبیعی‌ترین حالتِ ممکن است.',
      fixes: [],
    };
  }

  /** engine === 'local' */
  if (!input.localSupported) {
    return {
      level: 'robotic',
      title: 'این مرورگر مدلِ عصبی را اجرا نمی‌کند',
      detail:
        'مرورگر به WebAssembly/Web Worker دسترسی ندارد، پس صدا از موتورِ مرورگر یا سرور خوانده می‌شود. ' +
        'مرورگرِ تازه‌تر (Chrome/Edge) یا سرورِ گفتار را امتحان کن.',
      fixes: [{ id: 'use-server', label: 'استفاده از سرور' }],
    };
  }

  if (input.localBusy) {
    return {
      level: 'medium',
      title: 'مدل در حال آماده‌سازی است',
      detail: 'تا پایانِ دانلود، پخش منتظر می‌ماند؛ چیپِ بالای بوم درصد را نشان می‌دهد.',
      fixes: [],
    };
  }

  if (!input.localPrepared) {
    return {
      level: 'robotic',
      title: 'مدل آماده نیست — صدا رباتیک می‌شود',
      detail: input.localError
        ? `آماده‌سازیِ مدل شکست خورد: ${input.localError}`
        : 'تا وقتی مدل دانلود نشود، پخش با گفتارِ رباتیکِ مرورگر انجام می‌شود. ' +
          '«آماده‌سازی مدل» را بزن (حدودِ ۶۰ مگابایت)؛ اگر شبکه‌ات huggingface را بسته، آینه را عوض کن.',
      fixes: [
        { id: 'prepare-model', label: 'آماده‌سازی مدل' },
        { id: 'open-mirror', label: 'تنظیم آینه' },
      ],
    };
  }

  if (input.lastSpokenWith === 'browser') {
    return {
      level: 'robotic',
      title: 'آخرین پخش با صدای مرورگر بود',
      detail:
        'مدل آماده است، ولی پخشِ قبلی به گفتارِ رباتیکِ مرورگر افتاده (معمولاً وقتی مدل هنوز در حالِ آماده‌سازی بود). ' +
        'یک بار دوباره پخش کن؛ با «مدل در مرورگر» خوانده می‌شود.',
      fixes: [{ id: 'retry-play', label: 'پخش دوباره' }],
    };
  }

  return {
    level: 'medium',
    title: `مدل درون‌مرورگر${voice} — طبیعی`,
    detail:
      'صدا با مدلِ عصبیِ فارسی داخلِ همین مرورگر ساخته می‌شود. برای طبیعی‌تر شدن، صدای دیگری را امتحان کن ' +
      'یا سرورِ Chatterbox را بالا بیاور (طبیعی‌ترین حالت).',
    fixes: [{ id: 'use-server', label: 'سرور (طبیعی‌ترین)' }],
  };
}
