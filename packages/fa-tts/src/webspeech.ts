/**
 * موتور پشتیبان: گفتار خود مرورگر (Web Speech API). کیفیتش به صدای نصب‌شده
 * در سیستم کاربر بستگی دارد؛ برای همین فقط وقتی به کار می‌رود که مدل عصبی
 * در دسترس نیست.
 */

const isPersian = (voice: SpeechSynthesisVoice): boolean =>
  /^fa/i.test(voice.lang) || /persian|farsi|فارسی/i.test(voice.name);

export function webspeechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function persianVoices(): SpeechSynthesisVoice[] {
  if (!webspeechAvailable()) return [];
  return window.speechSynthesis.getVoices().filter(isPersian);
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
  lang?: string;
  voiceURI?: string | null;
  signal?: AbortSignal;
}

/** متن را با گفتار مرورگر می‌خواند و پس از پایان resolve می‌شود. */
export function speakWithBrowser(text: string, options: SpeakOptions = {}): Promise<void> {
  if (!webspeechAvailable()) {
    return Promise.reject(new Error('مرورگر از گفتار پشتیبانی نمی‌کند.'));
  }
  const synth = window.speechSynthesis;
  return new Promise<void>((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const chosen =
      (options.voiceURI &&
        synth.getVoices().find((voice) => voice.voiceURI === options.voiceURI)) ||
      persianVoices()[0] ||
      null;
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang || 'fa-IR';
    } else {
      utterance.lang = options.lang ?? 'fa-IR';
    }
    utterance.rate = options.rate ?? 1;
    utterance.pitch = options.pitch ?? 1;
    utterance.volume = options.volume ?? 1;
    utterance.onend = () => resolve();
    utterance.onerror = (event) => {
      const reason = (event as SpeechSynthesisErrorEvent).error;
      if (reason === 'canceled' || reason === 'interrupted') resolve();
      else reject(new Error(`گفتار مرورگر خطا داد: ${reason ?? 'نامشخص'}`));
    };
    options.signal?.addEventListener('abort', () => {
      try {
        synth.cancel();
      } catch {
        /* بی‌اثر */
      }
      resolve();
    });
    try {
      synth.speak(utterance);
    } catch (error) {
      reject(error instanceof Error ? error : new Error('گفتار مرورگر اجرا نشد.'));
    }
  });
}

export function stopBrowserSpeech(): void {
  if (!webspeechAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* بی‌اثر */
  }
}
