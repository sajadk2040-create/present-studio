import type { NarrationSettings } from '../types';
import { estimateSpeechSeconds, splitSentences } from './timeline';

export interface NarratorInfo {
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  voiceURI: string | null;
  speaking: boolean;
  paused: boolean;
  error: string | null;
  warning: string | null;
}

type Listener = (info: NarratorInfo) => void;

const isPersian = (voice: SpeechSynthesisVoice) =>
  /^fa/i.test(voice.lang) || /persian|farsi|فارسی/i.test(voice.name);

/**
 * موتور نریشن بر پایه‌ی Web Speech API.
 *
 * چرا این‌قدر «دست‌انداز» دارد؟
 *  - فهرست صداها در کروم/سافاری با تأخیر بارگذاری می‌شود (رویداد voiceschanged).
 *  - خواندن یک متن بلند در یک Utterance باعث قطع‌شدن یا توقف صدا می‌شود؛
 *    پس متن به جمله شکسته و به‌صورت صف خوانده می‌شود.
 *  - cancel() و speak() پشت‌سرهم در کروم باعث می‌شود صدا اصلاً پخش نشود؛
 *    بین آن‌ها یک تیک زمانی فاصله می‌گذاریم.
 *  - تا اولین تعامل کاربر، برخی مرورگرها اجازه‌ی پخش صدا نمی‌دهند؛
 *    unlock() با یک utterance بی‌صدا این قفل را باز می‌کند.
 */
export class Narrator {
  private synth: SpeechSynthesis | null =
    typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null;

  private voices: SpeechSynthesisVoice[] = [];
  private listeners = new Set<Listener>();

  private queue: string[] = [];
  private token = 0;
  private watchdog: number | null = null;
  private startTimer: number | null = null;

  private lastKey = '';
  private lastRestart = -1;
  private paused = false;
  private speaking = false;
  private finished = false;
  private error: string | null = null;
  private warning: string | null = null;
  private unlocked = false;

  constructor() {
    if (!this.synth) return;
    this.refreshVoices();
    if (typeof this.synth.addEventListener === 'function') {
      this.synth.addEventListener('voiceschanged', this.refreshVoices);
    } else {
      (this.synth as SpeechSynthesis).onvoiceschanged = this.refreshVoices;
    }
  }

  private refreshVoices = (): void => {
    if (!this.synth) return;
    const list = this.synth.getVoices();
    if (list.length) {
      this.voices = [...list].sort((a, b) => {
        const faA = isPersian(a) ? 0 : 1;
        const faB = isPersian(b) ? 0 : 1;
        if (faA !== faB) return faA - faB;
        return a.name.localeCompare(b.name);
      });
      this.emit();
    }
  };

  getInfo(): NarratorInfo {
    return {
      supported: Boolean(this.synth),
      voices: this.voices,
      voiceURI: this.pickVoice(null)?.voiceURI ?? null,
      speaking: this.speaking,
      paused: this.paused,
      error: this.error,
      warning: this.warning,
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getInfo());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const info = this.getInfo();
    this.listeners.forEach((listener) => listener(info));
  }

  persianVoices(): SpeechSynthesisVoice[] {
    return this.voices.filter(isPersian);
  }

  /** انتخاب صدا: اولویت با صدای فارسی انتخاب‌شده، سپس هر صدای فارسی، سپس پیش‌فرض */
  pickVoice(voiceURI: string | null): SpeechSynthesisVoice | null {
    if (!this.voices.length) return null;
    if (voiceURI) {
      const exact = this.voices.find((voice) => voice.voiceURI === voiceURI);
      if (exact) return exact;
    }
    const persian = this.voices.find(isPersian);
    if (persian) return persian;
    const local = this.voices.find((voice) => voice.localService && /en/i.test(voice.lang));
    return local ?? this.voices[0] ?? null;
  }

  /** باید در نخستین کلیک کاربر صدا زده شود */
  unlock(): void {
    if (!this.synth || this.unlocked) return;
    this.unlocked = true;
    try {
      const utterance = new SpeechSynthesisUtterance(' ');
      utterance.volume = 0;
      utterance.rate = 2;
      this.synth.speak(utterance);
      this.synth.cancel();
    } catch {
      /* بی‌اثر */
    }
  }

  private clearTimers(): void {
    if (this.watchdog !== null) {
      window.clearTimeout(this.watchdog);
      this.watchdog = null;
    }
    if (this.startTimer !== null) {
      window.clearTimeout(this.startTimer);
      this.startTimer = null;
    }
  }

  private speakNext(settings: NarrationSettings, token: number): void {
    if (!this.synth || token !== this.token) return;
    const sentence = this.queue.shift();

    if (!sentence) {
      this.speaking = false;
      this.finished = true;
      this.emit();
      return;
    }

    const voice = this.pickVoice(settings.voiceURI);
    const utterance = new SpeechSynthesisUtterance(sentence);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || 'fa-IR';
    } else {
      utterance.lang = 'fa-IR';
      this.warning = 'صدا در مرورگر شناسایی نشد؛ متن با صدای پیش‌فرض خوانده می‌شود.';
    }
    utterance.rate = clampNumber(settings.rate, 0.5, 2, 1);
    utterance.pitch = clampNumber(settings.pitch, 0.5, 2, 1);
    utterance.volume = clampNumber(settings.volume, 0, 1, 1);

    this.speaking = true;
    this.paused = false;
    this.finished = false;
    this.error = null;

    // اگر جمله به هر دلیل پایان نیافت، از آن عبور کن
    this.clearTimers();
    const budget = Math.max(4000, estimateSpeechSeconds(sentence, utterance.rate) * 2200 + 2500);
    this.watchdog = window.setTimeout(() => {
      if (token !== this.token) return;
      this.skip(settings);
    }, budget);

    utterance.onstart = () => {
      this.warning = null;
      this.emit();
    };
    utterance.onend = () => {
      if (token !== this.token) return;
      this.clearTimers();
      this.speakNext(settings, token);
    };
    utterance.onerror = (event) => {
      if (token !== this.token) return;
      this.clearTimers();
      const reason = (event as SpeechSynthesisErrorEvent).error;
      if (reason === 'canceled' || reason === 'interrupted') {
        this.emit();
        return;
      }
      this.error =
        reason === 'not-allowed'
          ? 'مرورگر پخش صدا را مسدود کرده است؛ یک بار روی «پخش» کلیک کنید.'
          : reason === 'synthesis-failed'
            ? 'موتور گفتار مرورگر نتوانست متن را بخواند.'
            : 'خطا در خواندن متن نریشن.';
      this.emit();
      // به جمله‌ی بعد برو تا کل صحنه از دست نرود
      this.speakNext(settings, token);
    };

    this.emit();

    // فاصله‌ی کوتاه بعد از cancel ضروری است
    this.startTimer = window.setTimeout(() => {
      if (!this.synth || token !== this.token) return;
      try {
        this.synth.resume();
        this.synth.speak(utterance);
      } catch {
        this.error = 'مرورگر از گفتار پشتیبانی نمی‌کند.';
        this.emit();
      }
    }, 60);
  }

  private skip(settings: NarrationSettings): void {
    this.token += 1;
    if (this.synth) this.synth.cancel();
    this.speaking = false;
    this.speakNext(settings, this.token);
  }

  stop(): void {
    this.token += 1;
    this.queue = [];
    this.speaking = false;
    this.paused = false;
    this.finished = false;
    this.lastKey = '';
    this.clearTimers();
    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {
        /* بی‌اثر */
      }
    }
    this.emit();
  }

  pause(): void {
    if (!this.synth || !this.speaking || this.paused) return;
    try {
      this.synth.pause();
      this.paused = true;
      this.emit();
    } catch {
      /* بی‌اثر */
    }
  }

  resume(): void {
    if (!this.synth || !this.paused) return;
    try {
      this.synth.resume();
      this.paused = false;
      this.emit();
    } catch {
      /* بی‌اثر */
    }
  }

  private start(text: string, settings: NarrationSettings): void {
    this.stop();
    this.unlock();
    const sentences = splitSentences(text);
    if (!sentences.length) return;
    this.queue = sentences;
    this.lastKey = '';
    this.token += 1;
    this.speakNext(settings, this.token);
  }

  /** خواندن یک‌باره‌ی متن (دکمه‌ی «پیش‌نمایش صدا») */
  preview(text: string, settings: NarrationSettings): void {
    this.start(text, settings);
  }

  /**
   * همگام‌سازی خواندن با پخش. از داخل حلقه‌ی رندر هر فریم صدا زده می‌شود
   * ولی فقط هنگام تغییر صحنه/وضعیت کاری انجام می‌دهد.
   */
  sync(params: {
    key: string;
    text: string;
    playing: boolean;
    settings: NarrationSettings;
    restartToken: number;
  }): void {
    const { key, text, playing, settings, restartToken } = params;
    if (!this.synth || !settings.enabled) {
      if (this.speaking || this.paused) this.stop();
      return;
    }
    if (!playing) {
      if (this.speaking && !this.paused) this.pause();
      return;
    }
    if (this.paused) this.resume();
    if (!text.trim()) {
      if (this.speaking) this.stop();
      this.lastKey = key;
      return;
    }

    const keyChanged = key !== this.lastKey;
    const restarted = restartToken !== this.lastRestart;
    if (keyChanged || restarted) {
      this.lastKey = key;
      this.lastRestart = restartToken;
      this.start(text, settings);
      return;
    }
    // پایان یافته و همچنان در همان صحنه‌ایم: دوباره نخوان
    if (this.finished) return;
    if (!this.speaking && !this.paused) {
      this.speakNext(settings, this.token);
    }
  }
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export const narrator = new Narrator();
