import {
  PIPER_VOICES,
  downloadVoice,
  removeVoice,
  storedVoices,
  supportsInBrowserModel,
  synthesizeWithModel,
  voiceInArchive,
  type DownloadProgress,
  type PiperVoiceId,
} from './piper';
import { installModelFetchCache, requestPersistentStorage } from './modelCache';
import { normalizePersianText, splitSentences } from './text';
import { diacritize } from './diacritics';
import { prepareForSpeech, type SpeechPrepOptions } from './speechPrep';
import {
  persianVoices,
  speakWithBrowser,
  stopBrowserSpeech,
  webspeechAvailable,
  type SpeakOptions,
} from './webspeech';

export { PIPER_VOICES } from './piper';
export {
  READING_MODES,
  DEFAULT_READING_MODE,
  EMPHASIS_LABELS,
  getReadingMode,
  type ReadingMode,
  type ReadingModeId,
  type EmphasisStyle,
} from './modes';
export { repairSentences } from './sentences';
export {
  COMMUNITY_PRONUNCIATION,
  COMMUNITY_PRONUNCIATION_VERSION,
  LEGACY_PRONUNCIATION_FORMS,
  bareLetters,
  isLegacyReshaping,
} from './community';
export {
  BARE_ONLY_WORDS,
  VOCALIZED_FORMS,
  DOUBLED_HE_STEMS,
  canonicalShadda,
  collapseDoubled,
  doubledAsSukun,
  hasEngineDoubling,
  engineForm,
  doubledHeForm,
  honorShadda,
  needsBareForm,
  stripAlefMarks,
  stripWawMarks,
  stripHarmfulMarks,
} from './harmfulMarks';
export { normalizePersianText, splitSentences, numberToPersianWords } from './text';
export {
  BUILTIN_RESPELLINGS,
  effectivePronunciationMap,
  filteredPronunciationMap,
  addPauseMarks,
  explainHomographs,
  applyLexiconWords,
  applyLexiconForms,
  applyTone,
  dayToOrdinal,
  expandAbbreviations,
  expandStructuredNumbers,
  expandUnits,
  foldEzafeHeYe,
  prepareForSpeech,
  resolveHomographs,
  restoreHalfSpaces,
  splitHardCompounds,
  type SpeechPrepOptions,
  type SpeechTone,
} from './speechPrep';
export {
  DIACRITIC_KEYS,
  attachEzafe,
  diacritize,
  hasDiacritics,
  stripDiacritics,
  trimContextMarks,
} from './diacritics';
export {
  analyseTokens,
  looksLikeAdjective,
  looksLikeVerb,
  planEzafe,
  stripKasraAfterSukun,
  type EzafeDecision,
  type EzafeToken,
  type TokenRole,
} from './ezafeEngine';
export {
  MODEL_BASE,
  MODEL_SIZE_HINT,
  modelFileUrl,
  storedVoices,
  supportsInBrowserModel,
  voiceInArchive,
} from './piper';
export {
  MODEL_CACHE_NAME,
  cachedVoices,
  hasModelFile,
  installModelFetchCache,
  isModelUrl,
  readModelCache,
  requestPersistentStorage,
  resolveAssetUrl,
  setAssetResolver,
  writeModelCache,
} from './modelCache';
export type { DownloadProgress, PiperVoiceId };

export type FaTtsEngine = 'piper' | 'webspeech' | 'none';

export interface FaTtsOptions {
  /** ریشه‌ی جایگزین دانلود مدل (آینه) وقتی huggingface در دسترس نیست */
  modelBaseUrl?: string;
  /** اگر این مدت هیچ بایتی از مدل نرسید، دانلود لغو می‌شود (میلی‌ثانیه) */
  stallTimeoutMs?: number;
  /** صداي مدل عصبی؛ پیش‌فرض «خانم/آقای amir» یعنی fa_IR-amir-medium */
  voiceId?: PiperVoiceId;
  /** اگر false شود، هرگز تلاش نمی‌کند مدل را دانلود کند */
  allowDownload?: boolean;
  /** تبدیل رقم‌ها به واژه پیش از خواندن (پیش‌فرض روشن) */
  numbersToWords?: boolean;
  /** اعراب‌گذاری خودکار پیش از خواندن (پیش‌فرض روشن) */
  autoDiacritics?: boolean;
  /** آماده‌سازی کامل گفتار: اعداد/تاریخ/واحد، لحن، مکث (پیش‌فرض روشن) */
  speechPrep?: boolean;
  /** لحن خواندن */
  tone?: 'natural' | 'spoken' | 'formal';
  /** مکث‌گذاری هوشمند در جمله‌های بلند */
  smartPauses?: boolean;
  /** حداکثر طول هر جمله پیش از ارسال به مدل */
  maxSentenceLength?: number;
  onProgress?: (progress: DownloadProgress) => void;
  onWarning?: (message: string) => void;
}

export interface SpeakRequest extends SpeakOptions {
  /** جمله را با مدل عصبی بخوان؛ اگر ممکن نشد، گفتار مرورگر */
  preferModel?: boolean;
  /** متن از قبل آماده شده است؛ دوباره آماده‌سازی نکن (۲٫۱٫۳۸) */
  prepared?: boolean;
}

/** درخواستِ ساختِ صدا */
export interface SynthesizeRequest {
  /**
   * متن **از قبل** با `prepareForSpeech` آماده شده است (۲٫۱٫۳۸).
   *
   * پیش‌تر این موتور هر متنی را — حتی متنِ آماده‌شدهٔ برنامه — یک‌بار دیگر با
   * پیش‌فرض‌های خودش آماده می‌کرد؛ نتیجه این بود که پنل «کریدور شرق» نشان
   * می‌داد ولی مدل «کریدورِ شَرق» می‌شنید (`kˌoridˈore` به‌جای `korˈidor`) و
   * «دستگاه‌ها» به «دستگاه‌هایِ» (`hɑjˈee`) تبدیل می‌شد. حالا آماده‌سازی فقط
   * یک‌بار — در برنامه — انجام می‌شود و «روانیِ خواندن» واقعاً به مدل می‌رسد.
   */
  prepared?: boolean;
}

/**
 * متنی که واقعاً به موتورِ صدا می‌رسد (۲٫۱٫۳۸).
 *
 * خالص و آزمون‌پذیر: اگر متن از قبل آماده شده باشد، دست‌نخورده (فقط پیراسته)
 * برمی‌گردد و هرگز تابعِ آماده‌سازی صدا زده نمی‌شود. اگر آماده نشده باشد،
 * همان تابع آماده‌سازی اجرا می‌شود — یعنی رفتارِ قبلی برای متنِ خام.
 */
export function sentenceForModel(
  text: string,
  prepared: boolean,
  prepare: (text: string) => string,
): string {
  if (prepared) return text.trim();
  return prepare(text);
}

export interface FaTts {
  /** موتوری که آخرین بار با موفقیت کار کرد */
  readonly engine: FaTtsEngine;
  readonly voiceId: PiperVoiceId;
  /** آیا مدل در همین مرورگر ذخیره شده است */
  isModelStored(): Promise<boolean>;
  /** دانلود پیش‌دستانه‌ی مدل با گزارش درصدی */
  prepare(): Promise<boolean>;
  /**
   * یک جمله را به WAV (ArrayBuffer) تبدیل می‌کند.
   *
   * با `request.prepared` متن بدونِ آماده‌سازیِ دوباره به مدل می‌رود (۲٫۱٫۳۸).
   */
  synthesize(text: string, request?: SynthesizeRequest): Promise<ArrayBuffer>;
  /** آیا این متن از قبل ساخته و کش شده است؟ */
  has(text: string, request?: SynthesizeRequest): boolean;
  /** متن را جمله‌به‌جمله می‌خواند و پس از پایان resolve می‌شود */
  speak(text: string, request?: SpeakRequest): Promise<void>;
  /** خواندن در جریان را متوقف می‌کند */
  stop(): void;
  /** حذف مدل ذخیره‌شده از مرورگر */
  clearModel(): Promise<void>;
}

/** صدای پیش‌فرض مدل درون‌مرورگر: «گرو» (از ۱٫۹۲٫۰) */
const DEFAULT_VOICE: PiperVoiceId = 'fa_IR-gyro-medium';

/**
 * ساخت یک نمونه‌ی گفتار فارسی که بدون هیچ سروری کار می‌کند.
 *
 * ```ts
 * const tts = createFaTts({ onProgress: (p) => console.log(p.percent) });
 * await tts.speak('تحویل روزانه ۳۷ درصد افزایش یافت.');
 * ```
 */
export function createFaTts(options: FaTtsOptions = {}): FaTts {
  const voiceId = options.voiceId ?? DEFAULT_VOICE;
  /** کشِ پایدار: هر فایلِ مدلی که یک‌بار بیاید، دفعهٔ بعد از مرورگر خوانده می‌شود */
  installModelFetchCache();
  let engine: FaTtsEngine = 'none';
  let stopped = false;
  const cache = new Map<string, ArrayBuffer>();
  const CACHE_LIMIT = 400;

  const warn = (message: string) => options.onWarning?.(message);

  const prepareText = (text: string): string => {
    if (options.speechPrep === false) {
      const normalized = normalizePersianText(text, {
        numbersToWords: options.numbersToWords ?? true,
      });
      return options.autoDiacritics === false ? normalized : diacritize(normalized);
    }
    return prepareForSpeech(text, {
      diacritize: options.autoDiacritics !== false,
      numbers: options.numbersToWords !== false,
      tone: options.tone ?? 'natural',
      smartPauses: options.smartPauses !== false,
    } satisfies SpeechPrepOptions);
  };

  const isModelStored = async (): Promise<boolean> => {
    if (!supportsInBrowserModel()) return false;
    const stored = await storedVoices();
    if (stored.includes(voiceId)) return true;
    return voiceInArchive(voiceId);
  };

  const prepare = async (): Promise<boolean> => {
    if (!supportsInBrowserModel()) {
      warn('این مرورگر موتور مدل عصبی را اجرا نمی‌کند.');
      return false;
    }
    if (await isModelStored()) return true;
    /**
     * اگر فایل‌ها در کشِ پایدار باشند ولی OPFS خالی/ناقص باشد، `downloadVoice`
     * از رهگیرِ fetch می‌خواند و هیچ بایتی از شبکه نمی‌گیرد — فقط نسخهٔ OPFS را
     * می‌سازد. پس «آماده‌سازی» دوباره یعنی «بررسی و تکمیلِ کش»، نه دانلود.
     */
    if (options.allowDownload === false) {
      warn('دانلود مدل غیرفعال است؛ ابتدا مدل را آماده کنید.');
      return false;
    }
    try {
      await downloadVoice(voiceId, options.onProgress, {
        baseUrl: options.modelBaseUrl,
        stallTimeoutMs: options.stallTimeoutMs,
      });
      /** حافظه را ماندگار می‌خواهیم تا مرورگر مدل را دور نریزد */
      void requestPersistentStorage();
      return true;
    } catch (error) {
      warn(
        `دانلود مدل گفتار ناموفق بود (${error instanceof Error ? error.message : 'خطای شبکه'}).`,
      );
      return false;
    }
  };

  const synthesize = async (
    text: string,
    request: SynthesizeRequest = {},
  ): Promise<ArrayBuffer> => {
    const sentence = sentenceForModel(text, request.prepared === true, prepareText);
    if (!sentence) throw new Error('متنی برای خواندن نیست.');
    const cachedAudio = cache.get(sentence);
    if (cachedAudio) return cachedAudio.slice(0);
    /**
     * عمداً بدونِ `onProgress`: کتابخانه هنگامِ استنتاج هم اگر فایل در OPFS
     * نباشد «دانلود» می‌کند و پیشرفت گزارش می‌دهد؛ همان گزارش‌ها باعث می‌شد
     * نوارِ «آماده‌سازی مدل» روی ۱۰۰٪ گیر کند. پیشرفت فقط مخصوصِ دانلود است.
     */
    const audio = await synthesizeWithModel(sentence, voiceId);
    if (cache.size >= CACHE_LIMIT) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(sentence, audio);
    return audio.slice(0);
  };

  const speak = async (text: string, request: SpeakRequest = {}): Promise<void> => {
    stopped = false;
    const preferModel = request.preferModel ?? true;
    const spoken = sentenceForModel(text, request.prepared === true, prepareText);
    const sentences = splitSentences(spoken, options.maxSentenceLength ?? 220);
    if (!sentences.length) return;

    if (preferModel && supportsInBrowserModel()) {
      try {
        // مدل برای هر درخواست جلسه‌ی تازه می‌سازد؛ چند جمله را یک‌جا می‌فرستیم
        const chunks: string[] = [];
        let buffer = '';
        for (const sentence of sentences) {
          if (buffer && buffer.length + sentence.length > 500) {
            chunks.push(buffer);
            buffer = sentence;
          } else {
            buffer = buffer ? `${buffer} ${sentence}` : sentence;
          }
        }
        if (buffer) chunks.push(buffer);

        for (const chunk of chunks) {
          if (stopped) return;
          const audio = await synthesize(chunk, { prepared: true });
          if (stopped) return;
          await playAudio(audio, request, () => stopped);
        }
        engine = 'piper';
        return;
      } catch (error) {
        warn(
          `مدل عصبی در این مرورگر اجرا نشد (${error instanceof Error ? error.message : 'خطای نامشخص'})؛ گفتار مرورگر استفاده می‌شود. اگر پیام شبکه بود، شاید مرورگر به jsdelivr/cdnjs دسترسی ندارد.`,
        );
      }
    }

    if (webspeechAvailable()) {
      for (const sentence of sentences) {
        if (stopped) return;
        await speakWithBrowser(sentence, request);
      }
      engine = 'webspeech';
      return;
    }

    throw new Error('هیچ موتور گفتاری در این محیط در دسترس نیست.');
  };

  const stop = () => {
    stopped = true;
    stopBrowserSpeech();
  };

  const clearModel = async () => {
    cache.clear();
    if (supportsInBrowserModel()) await removeVoice(voiceId);
  };

  return {
    get engine() {
      return engine;
    },
    voiceId,
    isModelStored,
    has: (text: string, request: SynthesizeRequest = {}) =>
      cache.has(sentenceForModel(text, request.prepared === true, prepareText)),
    prepare,
    synthesize,
    speak,
    stop,
    clearModel,
  };
}

/** پخش یک WAV با Web Audio؛ پس از پایان resolve می‌شود. */
function playAudio(
  audio: ArrayBuffer,
  request: SpeakRequest,
  isStopped: () => boolean,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (typeof Audio === 'undefined') {
      reject(new Error('پخش صدا در این محیط ممکن نیست.'));
      return;
    }
    const blob = new Blob([audio], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const element = new Audio(url);
    element.volume = request.volume ?? 1;
    element.playbackRate = request.rate ?? 1;
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    request.signal?.addEventListener('abort', () => {
      try {
        element.pause();
      } catch {
        /* بی‌اثر */
      }
      finish();
    });
    element.onended = () => finish();
    element.onerror = () => finish(new Error('پخش صدای ساخته‌شده ناموفق بود.'));
    const started = element.play();
    if (started && typeof started.then === 'function') {
      started.catch(() => finish());
    }
    // اگر مرورگر رویداد پایان را نداد، نگهبان بر اساس طول صدا تصمیم می‌گیرد
    window.setTimeout(
      () => {
        if (isStopped()) finish();
      },
      Math.max(4000, (audio.byteLength / 2 / 22050) * 1000 + 2500),
    );
  });
}

/** فهرست صداهای فارسی سیستم (برای نمایش به کاربر). */
export function availableBrowserVoices(): string[] {
  return persianVoices().map((voice) => voice.name);
}
