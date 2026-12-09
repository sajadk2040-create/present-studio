import { createFaTts, splitSentences, storedVoices, supportsInBrowserModel } from 'fa-tts';
import type { FaTts } from 'fa-tts';

/**
 * پل میان کتابخانه‌ی مستقل `packages/fa-tts` و برنامه.
 *
 * همه‌ی گفتار عصبی فارسی درون همین مرورگر ساخته می‌شود (بدون سرور): مدل
 * یک‌بار دانلود و در OPFS ذخیره می‌شود. این کلاس یک نمونه‌ی مشترک نگه
 * می‌دارد تا دانلود مدل و کش صداها بین پنل‌ها و صحنه یکی باشد.
 */

export const LOCAL_TTS_VOICES = [
  { id: 'fa_IR-amir-medium', label: 'صدای مرد (امیر)' },
  { id: 'fa_IR-gyro-medium', label: 'صدای دوم (گیرو)' },
] as const;

export type LocalVoiceId = (typeof LOCAL_TTS_VOICES)[number]['id'];

export interface LocalTtsState {
  /** مرورگر موتور مدل را اجرا می‌کند */
  supported: boolean;
  /** مدل در این مرورگر ذخیره شده است */
  prepared: boolean;
  /** دانلود/آماده‌سازی در جریان است */
  busy: boolean;
  /** درصد پیشرفت دانلود (۰ تا ۱۰۰) */
  percent: number;
  error: string | null;
  message: string | null;
  voiceId: LocalVoiceId;
}

type Listener = (state: LocalTtsState) => void;

const STORAGE_KEY = 'present-studio.local-tts';

function readVoice(): LocalVoiceId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'fa_IR-gyro-medium' || raw === 'fa_IR-amir-medium') return raw;
  } catch {
    /* بی‌اثر */
  }
  return 'fa_IR-amir-medium';
}

class LocalTts {
  private engine: FaTts | null = null;
  private listeners = new Set<Listener>();
  private voicesChecked = false;
  private state: LocalTtsState = {
    supported: typeof window !== 'undefined' && supportsInBrowserModel(),
    prepared: false,
    busy: false,
    percent: 0,
    error: null,
    message: null,
    voiceId: readVoice(),
  };

  constructor() {
    // بررسی می‌کنیم آیا مدل از قبل در مرورگر ذخیره شده است (بدون دانلود)
    if (this.state.supported) {
      void this.refreshStored();
    }
  }

  getInfo(): LocalTtsState {
    return { ...this.state };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getInfo());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(patch: Partial<LocalTtsState>): void {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getInfo();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  /** آیا مدل قبلاً ذخیره شده است */
  async refreshStored(): Promise<boolean> {
    if (!this.state.supported) {
      this.voicesChecked = true;
      return false;
    }
    try {
      const stored = await storedVoices();
      const prepared = stored.includes(this.state.voiceId);
      this.voicesChecked = true;
      this.set({ prepared });
      return prepared;
    } catch {
      this.voicesChecked = true;
      return false;
    }
  }

  /** ساخت/بازسازی موتور با صدای انتخاب‌شده */
  private instance(): FaTts {
    if (this.engine) return this.engine;
    this.engine = createFaTts({
      voiceId: this.state.voiceId,
      onProgress: (progress) => {
        this.set({
          busy: true,
          percent: Math.round(progress.percent || 0),
          message: 'در حال دانلود مدل گفتار…',
        });
      },
      onWarning: (message) => this.set({ message }),
    });
    return this.engine;
  }

  setVoice(voiceId: LocalVoiceId): void {
    if (voiceId === this.state.voiceId) return;
    this.engine = null;
    try {
      window.localStorage.setItem(STORAGE_KEY, voiceId);
    } catch {
      /* بی‌اثر */
    }
    this.set({ voiceId, prepared: false, percent: 0, error: null, message: null });
    if (this.state.supported) void this.refreshStored();
  }

  /** دانلود پیش‌دستانه‌ی مدل با گزارش درصد */
  async prepare(): Promise<boolean> {
    if (!this.state.supported) {
      this.set({ error: 'این مرورگر موتور مدل عصبی را اجرا نمی‌کند.' });
      return false;
    }
    this.set({ busy: true, percent: 0, error: null, message: 'در حال آماده‌سازی مدل…' });
    try {
      const ok = await this.instance().prepare();
      this.set({
        busy: false,
        prepared: ok,
        percent: ok ? 100 : 0,
        error: ok ? null : 'دانلود مدل ناموفق بود؛ اتصال اینترنت را بررسی کنید.',
        message: ok ? 'مدل گفتار آماده است.' : null,
      });
      return ok;
    } catch (error) {
      this.set({
        busy: false,
        error: error instanceof Error ? error.message : 'آماده‌سازی مدل ناموفق بود.',
      });
      return false;
    }
  }

  /** یک جمله را به WAV تبدیل می‌کند (برای پخش/ضبط) */
  async synthesize(sentence: string): Promise<Blob> {
    const audio = await this.instance().synthesize(sentence);
    return new Blob([audio], { type: 'audio/wav' });
  }

  /** خواندن مستقیم یک متن (بدون صف نریشن برنامه) */
  async speak(text: string, options: { rate?: number; volume?: number } = {}): Promise<void> {
    await this.instance().speak(text, options);
  }

  stop(): void {
    this.engine?.stop();
  }

  async clearModel(): Promise<void> {
    try {
      await this.instance().clearModel();
    } catch {
      /* بی‌اثر */
    }
    this.set({ prepared: false, percent: 0, message: null, error: null });
  }

  /** آیا مدل آماده است (بدون صدا زدن دانلود) */
  get ready(): boolean {
    return this.state.prepared;
  }

  get hasChecked(): boolean {
    return this.voicesChecked;
  }

  /** متن‌های آماده‌ی خواندن با این موتور */
  sentences(text: string): string[] {
    return splitSentences(text);
  }
}

export const localTts = new LocalTts();
