import {
  MODEL_BASE,
  MODEL_SIZE_HINT,
  createFaTts,
  splitSentences,
  storedVoices,
  supportsInBrowserModel,
} from 'fa-tts';
import type { FaTts } from 'fa-tts';

/**
 * پل میان کتابخانه‌ی مستقل `packages/fa-tts` و برنامه.
 *
 * همه‌ی گفتار عصبی فارسی درون همین مرورگر ساخته می‌شود (بدون سرور): مدل
 * یک‌بار دانلود و در OPFS ذخیره می‌شود. این کلاس یک نمونه‌ی مشترک نگه
 * می‌دارد تا دانلود مدل و کش صداها بین پنل‌ها و صحنه یکی باشد.
 */

/**
 * صدای پیش‌فرضِ نریشن «گرو» است (۲٫۱٫۸).
 *
 * خواستهٔ کاربر: «مدل پیش‌فرضِ نریشن را گفتم به حالت پیش‌فرض تغییر کند». پیش
 * از این، رابط «گرو» را پیش‌فرض می‌خواند ولی همین فایل پیش‌فرض را روی «امیر»
 * می‌گذاشت؛ یعنی صدای مدل و برچسبِ رابط یکی نبود. حالا هر دو یکی است.
 */
export const DEFAULT_LOCAL_VOICE = 'fa_IR-gyro-medium' as const;

export const LOCAL_TTS_VOICES = [
  { id: 'fa_IR-gyro-medium', label: 'گرو (پیش‌فرض)' },
  { id: 'fa_IR-amir-medium', label: 'صدای مرد (امیر)' },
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
  /** بایت‌های دانلودشده تا این لحظه */
  loadedBytes: number;
  /** حجم کل فایل مدل (۰ = نامعلوم) */
  totalBytes: number;
  error: string | null;
  message: string | null;
  voiceId: LocalVoiceId;
  /** ریشه‌ی جایگزین دانلود مدل (آینه)؛ خالی = مخزن رسمی */
  mirror: string;
  /**
   * آخرین بار صدا با چه چیزی خوانده شد (۲٫۱٫۱۱): «مدل» یا «گفتار مرورگر».
   * بدونِ این، تشخیصِ «صدای رباتیک» از سمتِ کاربر ممکن نبود.
   */
  lastSpokenWith: 'model' | 'browser' | null;
}

type Listener = (state: LocalTtsState) => void;

const STORAGE_KEY = 'present-studio.local-tts';
/** سقفِ زمانیِ آماده‌سازی؛ بعد از آن UI روی «آماده‌سازی» نمی‌ماند */
const PREPARE_DEADLINE_MS = 5 * 60_000;
const MIRROR_KEY = 'present-studio.local-tts-mirror';

function readMirror(): string {
  try {
    return window.localStorage.getItem(MIRROR_KEY) ?? '';
  } catch {
    return '';
  }
}

const VOICE_MIGRATION_KEY = 'present-studio.local-tts-voice:v211';

/**
 * صدای ذخیره‌شده (۲٫۱٫۱۱).
 *
 * پیش‌فرضِ نسخه‌های پیشین «امیر» بود و در مرورگرِ کاربر مانده است؛ خواستهٔ
 * کاربر: «صدای پیش‌فرض همیشه گرو باشد». یک‌بار مقدارِ قدیمی به گرو منتقل
 * می‌شود؛ اگر بعد از این خودِ کاربر «امیر» را انتخاب کند، همان می‌ماند.
 */
function readVoice(): LocalVoiceId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const migrated = window.localStorage.getItem(VOICE_MIGRATION_KEY);
    if (!migrated) {
      window.localStorage.setItem(VOICE_MIGRATION_KEY, '1');
      window.localStorage.setItem(STORAGE_KEY, DEFAULT_LOCAL_VOICE);
      return DEFAULT_LOCAL_VOICE;
    }
    if (raw === 'fa_IR-gyro-medium' || raw === 'fa_IR-amir-medium') return raw;
  } catch {
    /* بی‌اثر */
  }
  return DEFAULT_LOCAL_VOICE;
}

class LocalTts {
  private engine: FaTts | null = null;
  /** مدل خراب یک‌بار پاک می‌شود، نه در حلقه */
  private repaired = false;
  private listeners = new Set<Listener>();
  private voicesChecked = false;
  /**
   * شمارندهٔ نسلِ وضعیت (۲٫۱٫۱۰): بررسیِ «مدل ذخیره است؟» در سازنده شروع
   * می‌شود و ممکن است دیرتر از دانلود تمام شود. بی این نگهبان، نتیجهٔ کهنه
   * `prepared` را دوباره false می‌کرد و چیپ روی «۱۰۰٪» می‌ماند.
   */
  private revision = 0;
  /** آماده‌سازیِ در جریان؛ تا همه‌ی callerها یک نتیجه بگیرند */
  private warming: Promise<boolean> | null = null;
  private state: LocalTtsState = {
    supported: typeof window !== 'undefined' && supportsInBrowserModel(),
    prepared: false,
    busy: false,
    percent: 0,
    loadedBytes: 0,
    totalBytes: 0,
    error: null,
    message: null,
    voiceId: readVoice(),
    mirror: readMirror(),
    lastSpokenWith: null,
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
    const revision = this.revision;
    try {
      const stored = await storedVoices();
      const prepared = stored.includes(this.state.voiceId);
      this.voicesChecked = true;
      /** نتیجهٔ دیررس نباید وضعیتِ تازه‌تر (مثلاً دانلودِ تمام‌شده) را خراب کند */
      if (revision !== this.revision) return this.state.prepared;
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
      modelBaseUrl: this.state.mirror.trim() || undefined,
      onProgress: (progress) => {
        /**
         * پیشرفت فقط از دانلود می‌آید (استنتاج دیگر گزارش نمی‌دهد). اگر مدل
         * از قبل آماده است، هیچ رویدادی نباید چیپِ «آماده‌سازی» را باز کند.
         */
        if (this.state.prepared) return;
        const total = progress.total || MODEL_SIZE_HINT[this.state.voiceId];
        this.set({
          busy: true,
          percent: progress.percent || 0,
          loadedBytes: progress.loaded,
          totalBytes: total,
          message:
            progress.percent > 0
              ? 'در حال دانلود مدل گفتار…'
              : 'در حال اتصال به مخزن مدل…',
        });
      },
      onWarning: (message) => this.set({ message }),
    });
    return this.engine;
  }

  /** تعیین ریشه‌ی جایگزین دانلود مدل (آینه) */
  setMirror(mirror: string): void {
    const clean = mirror.trim().replace(/\/+$/, '');
    try {
      if (clean) window.localStorage.setItem(MIRROR_KEY, clean);
      else window.localStorage.removeItem(MIRROR_KEY);
    } catch {
      /* بی‌اثر */
    }
    this.engine = null;
    this.set({ mirror: clean, error: null, message: null });
  }

  /** پیش‌فرض مخزن رسمی مدل */
  get defaultBase(): string {
    return MODEL_BASE;
  }

  setVoice(voiceId: LocalVoiceId): void {
    if (voiceId === this.state.voiceId) return;
    this.revision += 1;
    this.engine = null;
    try {
      window.localStorage.setItem(STORAGE_KEY, voiceId);
    } catch {
      /* بی‌اثر */
    }
    this.set({ voiceId, prepared: false, percent: 0, error: null, message: null });
    if (this.state.supported) void this.refreshStored();
  }

  /**
   * آماده‌سازیِ خودکار در آغازِ کار برنامه (۲٫۱٫۸).
   *
   * خواستهٔ کاربر: «تا وارد تب نریشن نشویم و دکمه آماده‌سازی مدل را نزنیم کار
   * نمی‌کند؛ این فرایند را در ابتدا انجام بده». اگر مدل در مرورگر باشد هیچ
   * بایتی دانلود نمی‌شود؛ فقط وضعیت بررسی و اعلام می‌شود.
   */
  async ensureReady(): Promise<boolean> {
    if (!this.state.supported) return false;
    if (this.state.prepared && !this.state.busy) return true;
    /**
     * اگر آماده‌سازی در جریان است، همه‌ی callerها (پخش، پیش‌ساخت، چیپ) به
     * همان Promise می‌رسند؛ قبلاً caller دوم فوراً false می‌گرفت و پخش با
     * همین false متوقف می‌شد (۲٫۱٫۱۱).
     */
    if (this.warming) return this.warming;
    const warming = (async () => {
      const stored = await this.refreshStored();
      if (stored) {
        this.set({ prepared: true, message: 'مدل گفتار از قبل در این مرورگر ذخیره است؛ دانلود لازم نیست.' });
        return true;
      }
      return this.prepare();
    })();
    this.warming = warming;
    try {
      return await warming;
    } finally {
      if (this.warming === warming) this.warming = null;
    }
  }

  /** دانلود پیش‌دستانه‌ی مدل با گزارش درصد */
  async prepare(): Promise<boolean> {
    if (!this.state.supported) {
      this.set({ error: 'این مرورگر موتور مدل عصبی را اجرا نمی‌کند.' });
      return false;
    }
    this.revision += 1;
    const revision = this.revision;
    this.set({
      busy: true,
      percent: 0,
      loadedBytes: 0,
      totalBytes: MODEL_SIZE_HINT[this.state.voiceId],
      error: null,
      message: 'در حال آماده‌سازی مدل…',
    });
    try {
      this.repaired = false;
      const already = this.state.prepared;
      /**
       * سقفِ زمانی: اگر دانلود/ذخیره‌سازی به هر دلیلی معلق بماند، چیپ نباید
       * تا ابد روی «آماده‌سازی» بماند؛ پیامِ روشن با «تلاش دوباره» می‌دهیم.
       */
      const ok = await Promise.race([
        this.instance().prepare(),
        new Promise<null>((resolve) => {
          window.setTimeout(() => resolve(null), PREPARE_DEADLINE_MS);
        }),
      ]);
      if (revision !== this.revision) return Boolean(ok);
      if (ok === null) {
        this.set({
          busy: false,
          percent: 0,
          error: 'آماده‌سازی مدل بیش از حد طول کشید. اتصال را بررسی کن و «تلاش دوباره» را بزن.',
        });
        return false;
      }
      this.set({
        busy: false,
        prepared: ok,
        percent: ok ? 100 : 0,
        error: ok
          ? null
          : 'دانلود مدل ناموفق بود. اگر شبکه‌ات huggingface را باز نمی‌کند، در «آینه‌ی مدل» یک نشانی جایگزین بگذار.',
        message: ok
          ? already
            ? 'مدل گفتار در این مرورگر ذخیره است؛ دانلود دوباره لازم نیست.'
            : 'مدل گفتار آماده است و در مرورگر ماند.'
          : null,
      });
      return ok;
    } catch (error) {
      this.set({
        busy: false,
        percent: 0,
        error: error instanceof Error ? error.message : 'آماده‌سازی مدل ناموفق بود.',
      });
      return false;
    } finally {
      /** هر مسیری که پیش بیاید، چیپ نباید روی «آماده‌سازی» بماند */
      if (this.state.busy) this.set({ busy: false });
    }
  }

  /**
   * یک جمله را به WAV تبدیل می‌کند (برای پخش/ضبط).
   *
   * اگر مدل ذخیره‌شده ناقص/خراب باشد (دانلود نیمه‌کاره‌ی قبلی)، استنتاج خطا
   * می‌دهد؛ در این حالت یک‌بار کش را پاک می‌کنیم و پیام روشن می‌دهیم تا کاربر
   * دوباره «آماده‌سازی مدل» را بزند — دانلود ۶۰ مگابایتی بی‌اجازه شروع نمی‌کنیم.
   */
  /** ثبتِ اینکه صدا با گفتارِ مرورگر خوانده شد (مسیرِ پشتیبان) */
  markBrowserFallback(): void {
    if (this.state.lastSpokenWith !== 'browser') this.set({ lastSpokenWith: 'browser' });
  }

  async synthesize(sentence: string): Promise<Blob> {
    try {
      const audio = await this.instance().synthesize(sentence);
      if (this.state.lastSpokenWith !== 'model') this.set({ lastSpokenWith: 'model' });
      return new Blob([audio], { type: 'audio/wav' });
    } catch (error) {
      if (!this.repaired && this.state.prepared) {
        this.repaired = true;
        await this.clearModel();
        this.set({
          error: 'مدل ذخیره‌شده سالم نبود و پاک شد؛ یک‌بار «آماده‌سازی مدل» را دوباره بزنید.',
        });
      }
      throw error;
    }
  }

  /** آیا این جمله از قبل ساخته و کش شده است؟ */
  has(sentence: string): boolean {
    try {
      return this.instance().has(sentence);
    } catch {
      return false;
    }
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
    this.revision += 1;
    this.set({ prepared: false, percent: 0, loadedBytes: 0, message: null, error: null });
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
