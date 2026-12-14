import {
  MODEL_BASE,
  MODEL_SIZE_HINT,
  createFaTts,
  splitSentences,
  storedVoices,
  supportsInBrowserModel,
  voiceInArchive,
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
  /**
   * موتور گفتار در حال بارگذاری است (۲٫۱٫۳۳).
   *
   * گزارش کاربر: «در حال ساخت صدا با مدل مرورگر… — ۰ از ۲۲، در حالی که مدل
   * هنوز لود نشده». یعنی شمارنده پیش از آماده‌شدنِ موتور شروع می‌شد و کاربر
   * فکر می‌کرد برنامه گیر کرده.
   */
  loading: boolean;
  /** موتور در این نشست بارگذاری شده و آمادهٔ ساختِ صداست (۲٫۱٫۳۳) */
  warm: boolean;
  /**
   * درصدِ گامِ «بارگذاریِ موتور» (۲٫۱٫۳۴).
   *
   * کتابخانه برای بالا آوردنِ هستهٔ ONNX و فونمایزر درصدی گزارش نمی‌دهد، پس
   * نوار تا ۹۰٪ آرام و یکنوا بالا می‌رود و با پایانِ کار ۱۰۰ می‌شود؛ کاربر
   * می‌بیند کاری در جریان است، نه یک نوارِ بی‌حرکت.
   */
  loadPercent: number;
  /**
   * فایل‌های مدل در مرورگر هستند ولی خواندن با آن‌ها کار نکرد (۲٫۱٫۳۲).
   *
   * گزارش کاربر: «مدل گفتار آماده نشد — فایل‌های مدل در مرورگر هستند ولی
   * خواندن با آن‌ها کار نکرد». یعنی دانلود درست بود و مشکل در استنتاج است؛
   * این پرچم می‌گوید «مدل را پاک کن و از نو بیاور»، نه «دوباره دانلود کن».
   */
  readFailed: boolean;
  /**
   * تعدادِ جمله‌هایی که منتظرِ پایانِ آماده‌سازی‌اند (۲٫۱٫۳۰).
   *
   * کاربر: «آماده‌سازی مدل با ساخت صدا هم‌زمان انجام می‌شود و تداخل می‌کند».
   * حالا ساختِ صدا تا پایانِ دانلود صبر می‌کند و این عدد، صف را نشان می‌دهد.
   */
  queued: number;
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
  /**
   * کارِ جاریِ مدل (دانلود/آماده‌سازی) — **یک قفل برای همه** (۲٫۱٫۳۰).
   *
   * پیش‌تر دکمهٔ «آماده‌سازی» مستقیم `prepare()` را صدا می‌زد و قفلِ
   * `ensureReady` را دور می‌زد؛ نتیجه دو دانلودِ هم‌زمان روی همان فایل و
   * استنتاجی که وسطِ دانلود شروع می‌شد — همان «تداخل». حالا هر مسیری که به
   * مدل دست می‌زند پشتِ همین Promise می‌ایستد.
   */
  private modelTask: Promise<boolean> | null = null;
  /**
   * صفِ استنتاج (۲٫۱٫۳۰): دو ساختِ صدا هرگز هم‌زمان روی یک موتور اجرا نمی‌شوند.
   *
   * کتابخانه برای هر درخواست جلسه‌ی تازه می‌سازد و اگر فایلِ مدل در OPFS نباشد
   * خودش دانلود می‌کند؛ دو درخواستِ هم‌زمان یعنی دو دانلود روی همان فایل. با
   * این صف، ترتیب قطعی است و تداخلی نمی‌ماند.
   */
  private synthChain: Promise<unknown> = Promise.resolve();
  /**
   * آخرین هشدارِ کتابخانه (۲٫۱٫۳۱): پیامِ واقعیِ خطا را نگه می‌دارد تا چیپ به
   * جای «مدل آماده نشد» دلیلش را بگوید (شبکه؟ سهمیه؟ فایلِ ناقص؟).
   */
  private lastWarning: string | null = null;
  /** یک تلاشِ دومِ استنتاج در جریان است (۲٫۱٫۳۲) */
  private retrying = false;
  /** موتور در این نشست بارگذاری شده است (۲٫۱٫۳۳) */
  private warmed = false;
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
    loading: false,
    warm: false,
    loadPercent: 0,
    readFailed: false,
    queued: 0,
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
      onWarning: (message) => {
        this.lastWarning = message;
        this.set({ message });
      },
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
    this.warmed = false;
    this.set({ voiceId, prepared: false, percent: 0, error: null, message: null, warm: false });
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
    if (this.state.prepared && !this.state.busy) {
      /**
       * «فایل‌ها موجود» با «موتور بارگذاری‌شده» یکی نیست (۲٫۱٫۳۳): بارگذاریِ
       * هستهٔ ONNX و فونمایزر اولین‌بار چند ثانیه طول می‌کشد و اگر پخش پیش از
       * آن شروع شود، شمارنده روی «۰ از ۲۲» می‌ماند.
       */
      await this.warmUp();
      return true;
    }
    /**
     * اگر آماده‌سازی در جریان است، همه‌ی callerها (پخش، پیش‌ساخت، چیپ) به
     * همان Promise می‌رسند؛ قبلاً caller دوم فوراً false می‌گرفت و پخش با
     * همین false متوقف می‌شد (۲٫۱٫۱۱).
     */
    if (this.modelTask) return this.modelTask;
    const task = (async () => {
      const stored = await this.refreshStored();
      if (stored) {
        this.set({ prepared: true, message: 'مدل گفتار از قبل در این مرورگر ذخیره است؛ دانلود لازم نیست.' });
        return true;
      }
      return this.download();
    })();
    return this.track(task);
  }

  /**
   * بارگذاریِ موتور (هستهٔ ONNX + فونمایزر) یک‌بار در هر نشست (۲٫۱٫۳۳).
   *
   * یک جملهٔ کوتاه ساخته می‌شود تا موتور واقعاً بالا بیاید؛ همان مسیرِ آزمونِ
   * خواندن. اگر شکست خورد، `readFailed` روشن می‌شود و صدازدنِ بعدی دوباره
   * تلاش می‌کند.
   */
  private async warmUp(): Promise<void> {
    if (this.warmed || !this.state.supported) return;
    if (this.state.loading) return;
    this.set({
      loading: true,
      loadPercent: 5,
      message: 'در حال بارگذاری موتور گفتار…',
    });
    /** نوارِ آرام تا ۹۰٪؛ پایانِ کار آن را به ۱۰۰ می‌برد */
    const timer = globalThis.setInterval(() => {
      if (!this.state.loading) return;
      const next = this.state.loadPercent + Math.max(1, (90 - this.state.loadPercent) / 8);
      this.set({ loadPercent: Math.min(90, Math.round(next)) });
    }, 220);
    try {
      await this.selfCheck();
      this.warmed = true;
      if (!this.state.readFailed) this.set({ message: null });
    } finally {
      globalThis.clearInterval(timer);
      this.set({ loading: false, warm: this.warmed, loadPercent: this.warmed ? 100 : 0 });
    }
  }

  /** ثبتِ کارِ مدل و آزادکردنِ قفل پس از پایان (موفق یا ناموفق) */
  private track(task: Promise<boolean>): Promise<boolean> {
    const wrapped = task.finally(() => {
      if (this.modelTask === wrapped) this.modelTask = null;
    });
    this.modelTask = wrapped;
    return wrapped;
  }

  /**
   * دانلود/آماده‌سازیِ مدل (۲٫۱٫۳۰).
   *
   * دکمهٔ «آماده‌سازی» هم از همین راه می‌آید؛ اگر کاری در جریان باشد همان را
   * برمی‌گرداند تا دانلود دوم روی همان فایل شروع نشود.
   */
  async prepare(): Promise<boolean> {
    if (!this.state.supported) {
      this.set({ error: 'این مرورگر موتور مدل عصبی را اجرا نمی‌کند.' });
      return false;
    }
    if (this.modelTask) return this.modelTask;
    return this.track(this.download());
  }

  /** بدنهٔ واقعیِ دانلود؛ فقط از پشتِ قفل صدا زده می‌شود */
  private async download(): Promise<boolean> {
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
      /**
       * حکم بر پایهٔ **شاهد**، نه فقط پاسخِ کتابخانه (۲٫۱٫۳۱).
       *
       * گزارش کاربر: «پس از دانلود، پیامِ مدل گفتار آماده نشد می‌آید». یعنی
       * بایت‌ها آمده بودند ولی یک لایهٔ ذخیره‌سازی/پاسخِ کتابخانه «ناموفق»
       * گزارش می‌کرد. اگر فایل‌های مدل واقعاً در مرورگر باشند، مدل آماده است.
       */
      const present = ok === true ? true : await this.filesPresent();
      if (present) {
        /**
         * آزمونِ کوتاهِ خودکار (۲٫۱٫۳۱): اگر فایل‌ها هستند ولی خواندن با آن‌ها
         * کار نمی‌کند، همان‌جا معلوم شود، نه وسطِ پخش. یک تلاشِ دوم هم می‌کنیم
         * (جلسهٔ تازه) و فقط اگر باز هم نشد، مدل را کنار می‌گذاریم.
         * عمداً **داخلِ همین قفل** اجرا می‌شود تا با استنتاجِ پخش هم‌زمان نشود.
         */
        /**
         * آزمونِ خواندن فقط برای **اطلاع** است، نه وتو (۲٫۱٫۳۲).
         *
         * پیش‌تر اگر این آزمون شکست می‌خورد، مدل «آماده‌نشده» اعلام می‌شد و
         * پخش هم شروع نمی‌شد؛ درحالی‌که فایل‌ها سالم‌اند و بسیاری از خطاهای
         * استنتاج موقتی‌اند (جلسهٔ کهنه، حافظهٔ کم). حالا پرچمِ `readFailed`
         * روشن می‌شود، دلیلش در پیام می‌آید و پخش باز هم تلاش می‌کند.
         */
        /** بارگذاریِ موتور هم داخلِ همان قفل انجام می‌شود (۲٫۱٫۳۳) */
        await this.warmUp();
        this.set({
          warm: this.warmed,
          loading: false,
          busy: false,
          prepared: true,
          percent: 100,
          error: null,
          /** پیامِ آزمونِ شکست‌خورده پاک نمی‌شود (۲٫۱٫۳۲) */
          message: this.state.readFailed
            ? this.state.message
            : already
              ? 'مدل گفتار در این مرورگر ذخیره است؛ دانلود دوباره لازم نیست.'
              : 'مدل گفتار آماده است و در مرورگر ماند.',
        });
        return true;
      }
      const reason = this.lastWarning?.trim();
      this.set({
        busy: false,
        percent: 0,
        prepared: false,
        error:
          ok === null
            ? 'آماده‌سازی مدل بیش از حد طول کشید. اتصال را بررسی کن و «تلاش دوباره» را بزن.'
            : reason ||
              'دانلود مدل ناموفق بود. اگر شبکه‌ات huggingface را باز نمی‌کند، در «آینه‌ی مدل» یک نشانی جایگزین بگذار.',
        message: null,
      });
      return false;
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
   * استنتاج با یک تلاشِ دوم (۲٫۱٫۳۲).
   *
   * خطاهای موقتِ جلسه (حافظهٔ کم، ورکرِ کهنه) با ساختنِ موتورِ تازه برطرف
   * می‌شوند؛ پیش از این، همان خطا مدل را «خراب» اعلام می‌کرد. اگر تلاشِ دوم
   * هم نشد، خطا بالا می‌رود تا مسیرِ پخش تصمیم بگیرد.
   */
  private async infer(sentence: string): Promise<ArrayBuffer> {
    try {
      return await this.instance().synthesize(sentence);
    } catch (error) {
      if (this.retrying) throw error;
      this.retrying = true;
      try {
        this.engine = null;
        this.engine = this.instance();
        return await this.engine.synthesize(sentence);
      } finally {
        this.retrying = false;
      }
    }
  }

  /** آیا فایل‌های وزنِ مدل واقعاً در مرورگر هستند؟ (۲٫۱٫۳۱) */
  private async filesPresent(): Promise<boolean> {
    try {
      if (await voiceInArchive(this.state.voiceId)) return true;
      return (await storedVoices()).includes(this.state.voiceId);
    } catch {
      return false;
    }
  }

  /**
   * آزمونِ کوتاهِ خودکارِ مدل پس از آماده‌سازی (۲٫۱٫۳۱).
   *
   * یک واژهٔ کوتاه می‌خوانیم تا معلوم شود مدل واقعاً کار می‌کند. اگر بارِ اول
   * شکست خورد، یک‌بار دیگر با موتورِ تازه امتحان می‌کنیم؛ فقط اگر باز هم نشد
   * مدل را پاک می‌کنیم و پیامِ دقیق می‌دهیم. عمداً از `instance()` مستقیم
   * استفاده می‌شود، نه `synthesize()`؛ وگرنه پشتِ قفلِ خودمان گیر می‌کردیم.
   */
  private async selfCheck(): Promise<void> {
    let reason = '';
    for (const attempt of [1, 2]) {
      try {
        await this.instance().synthesize('سلام');
        if (this.state.readFailed) this.set({ readFailed: false, message: null });
        return;
      } catch (error) {
        reason = error instanceof Error ? error.message : String(error ?? '');
        if (attempt === 1) {
          /** جلسهٔ تازه: موتور را دور می‌ریزیم و کمی بعد دوباره می‌سازیم */
          this.engine = null;
          await new Promise((resolve) => globalThis.setTimeout(resolve, 250));
        }
      }
    }
    this.set({
      readFailed: true,
      message: `فایل‌های مدل سالم‌اند ولی خواندن کار نکرد${reason ? ` (${reason})` : ''}؛ «پاک‌کردن مدل» و آماده‌سازی از نو.`,
    });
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
    /**
     * ساختِ صدا هرگز با آماده‌سازی هم‌زمان نمی‌شود (۲٫۱٫۳۰).
     *
     * گزارش کاربر: «آماده‌سازی مدل با ساخت صدا هم‌زمان انجام می‌شود و تداخل
     * می‌کند». اگر دانلود/آماده‌سازی در جریان باشد، این‌جا صبر می‌کنیم؛
     * `queued` هم تعدادِ منتظرها را برای پنل نگه می‌دارد. کتابخانه هنگامِ
     * استنتاج هم اگر فایل را نیابد خودش دانلود می‌کند، پس بدونِ این صبر، دو
     * دانلود روی همان فایل می‌افتاد.
     */
    this.set({ queued: this.state.queued + 1 });
    const previous = this.synthChain;
    let release: () => void = () => {};
    this.synthChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    try {
      if (this.modelTask) await this.modelTask.catch(() => false);
      /** موتور پیش از اولین جمله باید بالا آمده باشد (۲٫۱٫۳۳) */
      await this.warmUp();
      /** نوبتِ خودمان در صفِ استنتاج */
      await previous.catch(() => undefined);
      const audio = await this.infer(sentence);
      if (this.state.lastSpokenWith !== 'model') this.set({ lastSpokenWith: 'model' });
      return new Blob([audio], { type: 'audio/wav' });
    } catch (error) {
      /**
       * مدلِ سالم را با یک خطای موقتِ استنتاج پاک نکن (۲٫۱٫۳۱): پیش‌تر هر
       * خطای اول، مدل را حذف می‌کرد و چیپ «آماده نشد» می‌داد، حتی وقتی
       * فایل‌ها سالم بودند. حالا اول شاهد می‌گیریم.
       */
      if (!this.repaired && this.state.prepared && !(await this.filesPresent())) {
        this.repaired = true;
        await this.clearModel();
        this.set({
          error: 'مدل ذخیره‌شده سالم نبود و پاک شد؛ یک‌بار «آماده‌سازی مدل» را دوباره بزنید.',
        });
      } else {
        this.set({
          message: error instanceof Error ? error.message : 'ساخت صدا با مدل ناموفق بود.',
        });
      }
      throw error;
    } finally {
      release();
      this.set({ queued: Math.max(0, this.state.queued - 1) });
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
    this.lastWarning = null;
    this.set({
      prepared: false,
      percent: 0,
      loadedBytes: 0,
      message: null,
      error: null,
      readFailed: false,
      warm: false,
    });
    this.warmed = false;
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
