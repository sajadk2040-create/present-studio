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
  /** فایل‌های مدل هستند ولی خواندن با آن‌ها کار نکرد (۲٫۱٫۳۲) */
  readFailed?: boolean;
  /** روانیِ متنِ ارسالی به موتور (`smooth` = بی‌اعراب و بی‌سکون) */
  prosody?: 'precise' | 'smooth';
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
  | 'open-mirror'
  | 'smooth-voice'
  | 'reset-model';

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
  if (input.readFailed) {
    return {
      level: 'robotic',
      title: 'مدل هست، ولی خواندن کار نمی‌کند',
      detail:
        'فایل‌های مدل در مرورگر سالم‌اند؛ خطا از ساختنِ صدا با آن‌ها می‌آید (معمولاً جلسهٔ خراب یا حافظهٔ کم). ' +
        '«پاک‌کردن مدل» و آماده‌سازی از نو را بزن؛ اگر باز هم شد، سرورِ Chatterbox را بالا بیاور.',
      fixes: [
        { id: 'reset-model', label: 'پاک‌کردن مدل و آماده‌سازی از نو' },
        { id: 'use-server', label: 'سرور (طبیعی‌ترین)' },
      ],
    };
  }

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

  /**
   * ۲٫۱٫۲۷: کاربر با مدلِ آماده هم صدا را «رباتیک» شنید. پس این‌جا دیگر
   * پیامِ آرامش‌بخش نمی‌دهیم؛ اگر متنِ ارسالی هنوز اعراب‌دار/سکون‌دار است،
   * کارِ بعدی روشن است: خواندنِ روان.
   */
  if (input.prosody !== 'smooth') {
    return {
      level: 'medium',
      title: `مدل درون‌مرورگر${voice} — کمی رباتیک`,
      detail:
        'مدل آماده است و صدا از خودِ مدل می‌آید، ولی متنِ اعراب‌دار و مکث‌های پیاپی، خواندن را هجاشده و ' +
        'رباتیک می‌کند. مدلِ درون‌مرورگر با متنِ ساده آموزش دیده؛ «خواندنِ روان» را روشن کن.',
      fixes: [
        { id: 'smooth-voice', label: 'خواندنِ روان' },
        { id: 'use-server', label: 'سرور (طبیعی‌ترین)' },
      ],
    };
  }

  return {
    level: 'natural',
    title: `مدل درون‌مرورگر${voice} — روان`,
    /**
     * ۲٫۱٫۳۸: حالا «همان متن» یک ضمانت است، نه شعار. پیش از این موتورِ صدا
     * متنی را که پنل نشان می‌داد یک‌بار دیگر اعراب‌گذاری می‌کرد و «کریدور
     * شرق» به «کریدورِ شَرق» می‌رسید. این جمله همان قرارداد را به کاربر
     * می‌گوید تا اگر باز چیزی غلط شنید، جای اصلاح را بداند.
     */
    detail:
      'متنِ بی‌اعراب و بدونِ مکثِ اضافه به مدل می‌رود و **همان** متنی است که در پیش‌نمایش می‌بینی؛ ' +
      'تنها کسرهٔ اضافه می‌ماند تا «فصل بعد» مثلِ «فصلْ بعد» خوانده نشود. ' +
      'اگر باز هم رباتیک شنیدی، صدا‌ی «امیر» را امتحان کن یا سرورِ Chatterbox را بالا بیاور.',
    fixes: [{ id: 'use-server', label: 'سرور (طبیعی‌ترین)' }],
  };
}
