import type { NarrationSettings } from '../types';
import { estimateSpeechSeconds, splitSentences } from './timeline';
import { hasSpeechCache, synthesize } from './ttsServer';
import { localTts } from './localTts';
import {
  COMMUNITY_PRONUNCIATION,
  applyLexiconWords,
  diacritize,
  getReadingMode,
  prepareForSpeech,
} from 'fa-tts';
import { stripEmoji } from './caption';
import { communityLexicon } from './communityLexicon';
import { dropLegacyShared } from './lexicon';

/**
 * واژگانِ مؤثرِ نریشن (۲٫۱٫۱۹): فرهنگِ مشترک را زیرِ اصلاح‌های کاربر می‌گذارد.
 * ترتیب: اصلاحِ کاربر برنده است، بعد پروندهٔ زندهٔ سایت، بعد هستهٔ همراهِ برنامه
 * (که خودِ موتور `fa-tts` به‌عنوان پایین‌ترین لایه اعمال می‌کند).
 */
export function narrationLexicon(
  settings: NarrationSettings,
): Record<string, string> | undefined {
  /**
   * ۲٫۱٫۲۳: به‌جای حافظهٔ خامِ پروندهٔ سایت، «فرهنگِ مؤثر» خوانده می‌شود؛ همان
   * تابعی که نسخهٔ کهنهٔ حافظه را کنار می‌گذارد و شکل‌های قدیمیِ خودِ برنامه را
   * اعمال نمی‌کند. پیش‌تر نسخهٔ کهنهٔ پرونده (با شکلِ غلطِ «پرترددترین») از این
   * مسیر روی شکلِ تازه می‌نشست.
   */
  const shared = communityLexicon();
  /** الگوی کهنهٔ خودِ برنامه روی شکلِ تازه سایه نیندازد (۲٫۱٫۲۲) */
  const own = dropLegacyShared(settings.diacriticLexicon ?? {}).lexicon;
  const merged = { ...COMMUNITY_PRONUNCIATION, ...shared, ...own };
  return Object.keys(merged).length ? merged : undefined;
}

/** فاصله‌ی کوتاه بین جمله‌ها در پخش (برای اندازه‌گیری مدت صحنه) */
const SENTENCE_GAP = 0.14;

/**
 * مدت یک نمونه‌ی صوتی (ثانیه) بدون پخش آن. مرورگر با `loadedmetadata`
 * مدت فایل را می‌دهد؛ نمونه‌ای که مدت ندارد خطا می‌دهد.
 */
function audioSeconds(blob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    if (typeof Audio === 'undefined') {
      reject(new Error('مرورگر صدا را پشتیبانی نمی‌کند'));
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const cleanup = () => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const seconds = audio.duration;
      cleanup();
      if (Number.isFinite(seconds) && seconds > 0) resolve(seconds);
      else reject(new Error('مدت صدا معلوم نشد'));
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error('نمونه‌ی صدا خوانده نشد'));
    };
    audio.src = url;
  });
}

export interface NarratorInfo {
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  voiceCount: number;
  voiceURI: string | null;
  activeVoiceName: string | null;
  speaking: boolean;
  paused: boolean;
  error: string | null;
  warning: string | null;
  /** پیام کوتاه نتیجه‌ی آخرین آزمایش صدا */
  lastTest: string | null;
  /** پیش‌ساخت صدا در جریان است */
  preparing: boolean;
  /** جمله‌های آماده‌شده از کل */
  prepareDone: number;
  prepareTotal: number;
  /** پیام وضعیت پیش‌ساخت */
  prepareMessage: string | null;
}

type Listener = (info: NarratorInfo) => void;

/**
 * متن نهایی برای ساخت صدا: اعراب‌گذاری خودکار (اگر روشن باشد).
 * اگر کاربر خودش روی واژه‌ای اعراب گذاشته باشد، دست‌نخورده می‌ماند.
 */
/**
 * آیا کسره‌ی اضافه (اِ) فرستاده شود؟
 *
 * مدل درون‌مرورگر و صداهای سیستم با eSpeak فونم‌بندی می‌شوند و کسره را با
 * صدای «ه» ادا می‌کنند («زمان تحویل» → «زمانه تحویل»). برای آن‌ها پیش‌فرض
 * خاموش است؛ برای سرور Chatterbox (که با متن اعراب‌دار آموزش دیده) روشن.
 */
/**
 * آیا اعراب‌گذاری خودکار انجام شود؟
 *
 * اندازه‌گیری روی فونم‌های eSpeak (موتور مدل درون‌مرورگر و صداهای سیستم) نشان
 * می‌دهد اعراب خودکار آن‌ها را خراب می‌کند: «شبکه» → `ʃabˈakeː` ولی
 * «شَبَکِه» → `ʃabˈakeh` (پایان واژه با «ه» خوانده می‌شود)، «است» → `ˈaːst`
 * (کشیده)، و تکیه‌ی چند واژه جابه‌جا می‌شود. پس برای این موتورها پیش‌فرض
 * خاموش است؛ سرور Chatterbox که با متن اعراب‌دار آموزش دیده، روشن.
 * اصلاح‌های دستی و «واژگان تلفظ» در هر حالت اعمال می‌شوند.
 */
export function autoDiacriticsEnabled(settings: NarrationSettings): boolean {
  // پیش‌فرض از ۱٫۹۲٫۰ روشن است (خواست کاربر)؛ اگر پایان واژه‌ها «ه» شنیده شد
  // می‌توان از پنل نریشن خاموشش کرد.
  if (settings.diacritize !== undefined) return settings.diacritize;
  return true;
}

export function ezafeEnabled(settings: NarrationSettings): boolean {
  return ezafeModeFor(settings) === 'smart';
}

/**
 * شیوه‌ی مؤثر کسره‌ی اضافه (سازگار با تنظیم‌های قدیمی)
 *
 * پیش‌فرض موتورهای eSpeak-based «فقط واژگان» است: خودکار کسره اضافه نمی‌شود
 * (تا «زمان تحویل» → «زمانه» نشود) ولی اعراب دستی خود کاربر که خودش در متن
 * گذاشته — و درست هم هست — پاک نمی‌شود.
 */
export function ezafeModeFor(settings: NarrationSettings): 'smart' | 'lexicon' | 'off' {
  if (settings.ezafeMode) return settings.ezafeMode;
  if (settings.ezafe !== undefined) return settings.ezafe ? 'smart' : 'off';
  /**
   * پیش‌فرض (۲٫۱٫۱۴): برای «مدل درون‌مرورگر» و سرور، کسرهٔ اضافه **هوشمند**
   * است؛ پیش‌تر برای همهٔ موتورهای غیرسرور «فقط واژگان» بود و همین باعث
   * می‌شد «زمان تحویل» بی‌کسره خوانده شود. گفتارِ مرورگر (Web Speech) همان
   * «فقط واژگان» می‌ماند چون کسره را «ه» می‌خواند.
   */
  return settings.engine === 'browser' ? 'lexicon' : 'smart';
}

/** حالت خواندن مؤثر + تنظیم‌های مشتق‌شده (سرعت، مکث، لحن، تأکید) */
export function readingPlan(settings: NarrationSettings) {
  const mode = getReadingMode(settings.readingMode);
  const emphasis = settings.emphasis ?? mode.emphasis;
  const emphasisRate = emphasis === 'strong' ? 0.97 : emphasis === 'soft' ? 1.03 : 1;
  const rate = Math.min(2, Math.max(0.5, (settings.rate ?? 1) * mode.rateScale * emphasisRate));
  const pauseScale = settings.smartPauses === false ? 0 : mode.pauseScale;
  return {
    mode,
    emphasis,
    rate,
    /**
     * سرعت پخش فایل صوتی (مدل درون‌مرورگر و سرور).
     *
     * عمداً ضریب حالت خواندن این‌جا اعمال نمی‌شود: تغییر playbackRate روی صدای
     * ساخته‌شده بازنمونه‌برداری می‌کند و «نویز/لرزش» شنیدنی می‌سازد. سرعت
     * حالت‌ها با مکث، نقطه‌گذاری و لحن اعمال می‌شود، نه با پیچاندن فایل صدا.
     */
    audioRate: Math.min(2, Math.max(0.5, settings.rate ?? 1)),
    pauseScale,
    // لحن از حالت خواندن می‌آید؛ فقط اگر کاربر دستی انتخاب کرده باشد اولویت دارد
    tone: settings.toneTouched ? (settings.tone ?? mode.tone) : mode.tone,
    sentenceGapMs: mode.sentenceGapMs,
  };
}

/**
 * نسبت متنِ خوانده‌شده: جای شروع جمله + پیشرفت داخل جمله، تقسیم بر طول متن.
 * جدا و خالص است تا بدون مرورگر/صدا هم قابل آزمون باشد.
 */
export function spokenRatio(startChars: number, withinChars: number, length: number): number {
  const total = Math.max(1, length);
  const value = (Math.max(0, startChars) + Math.max(0, withinChars)) / total;
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

export function speechText(text: string, settings: NarrationSettings): string {
  // ایموجی خوانده نمی‌شود: زیرنویس و صحنه آن را نشان می‌دهند، صدا نه
  text = stripEmoji(text);
  // آماده‌سازی کامل: تاریخ/عدد/واحد، لحن، رفع ابهام، اعراب و مکث
  if (settings.speechPrep !== false) {
    const plan = readingPlan(settings);
    /**
     * روانیِ صدا (۲٫۱٫۲۷): مدلِ کوچکِ درون‌مرورگر با اعرابِ کامل و مکث‌های
     * پیاپی هجاشده و رباتیک شنیده می‌شود. در حالتِ «روان» اعرابِ خودکار،
     * سکون و مکثِ اضافه کنار می‌روند؛ اصلاح‌های تأییدشدهٔ واژگان (فرهنگ
     * مشترک، الگوهای کاربر، شکل‌های صریح) سرِ جایشان می‌مانند.
     */
    /**
     * پیش‌فرض بر اساسِ موتور: مدلِ درون‌مرورگر (Piper) با متنِ بی‌حرکت
     * آموزش دیده و با اعرابِ کامل هجاشده می‌خواند؛ پس برای آن «روان»
     * پیش‌فرض است. مسیرِ سرور/eSpeak همان «دقیق» می‌ماند، چون اعراب و
     * سکون آن‌جا خوانشِ واژه‌های سخت را درست می‌کند.
     */
    const smooth =
      settings.prosody === undefined
        ? (settings.engine ?? 'local') === 'local'
        : settings.prosody === 'smooth';
    return prepareForSpeech(text, {
      diacritize: smooth ? false : autoDiacriticsEnabled(settings),
      /**
       * ۲٫۱٫۴۰: در «روان» کسرهٔ اضافه می‌ماند. گزارشِ کاربر: «توزیع درست شد
       * اما فصلِ بعد را فصلْ بعد خواند» — بدونِ کسرهٔ اضافه، «فصل بعد» به
       * `fˈasl bˈaʔd` می‌رسید. این یک حرکت است، نه اعرابِ انبوه.
       */
      ezafeOnly: smooth,
      tone: plan.tone,
      smartPauses: smooth ? false : settings.smartPauses !== false,
      pauseScale: smooth ? 0.25 : plan.pauseScale,
      repair: plan.mode.repairSentences,
      ezafe: ezafeEnabled(settings),
      ezafeMode: ezafeModeFor(settings),
      lexicon: narrationLexicon(settings),
      sukun: smooth ? false : settings.sukun !== false,
    });
  }
  const extra = narrationLexicon(settings);
  if (!autoDiacriticsEnabled(settings)) {
    return extra ? applyLexiconWords(text, extra) : text;
  }
  return diacritize(text, { extra, ezafe: ezafeEnabled(settings), sukun: settings.sukun !== false });
}

/**
 * متنی که واقعاً باید خوانده شود (از ۱٫۷۸٫۰).
 *
 * اگر کاربر در پنل، متن آماده‌شده را دستی ویرایش/قفل کرده باشد (`speechOverride`)،
 * همان متن خوانده می‌شود و هیچ پیش‌پردازش خودکاری روی آن اجرا نمی‌شود؛
 * بنابراین هایلایت، اعراب و مکث‌های دستی بعد از هر تغییر تنظیمات دست‌نخورده
 * می‌مانند. در غیر این صورت متن صحنه با پیش‌پردازش خودکار خوانده می‌شود.
 */
export function sceneSpeechText(
  scene: { narration?: string; speechOverride?: string | null; narrationOff?: boolean },
  settings: NarrationSettings,
): string {
  // نریشنِ خاموشِ صحنه (۲٫۰٫۵۷): هیچ صدایی برای این صحنه ساخته/پخش نمی‌شود
  if (scene.narrationOff) return '';
  const override = (scene.speechOverride ?? '').trim();
  if (override) return override;
  return scene.narration ?? '';
}

/** آیا این صحنه متن دستیِ صدا دارد؟ */
export function hasSpeechOverride(scene: { speechOverride?: string | null }): boolean {
  return Boolean((scene.speechOverride ?? '').trim());
}

/**
 * متنی که واقعاً به موتورِ صدا می‌رسد (۲٫۱٫۳۸).
 *
 * پیش از این، پخش و خروجیِ ویدیو هر یک متنی جدا به موتور می‌دادند: پخش متنِ
 * آماده‌شده و خروجی متنِ خام؛ و موتور هم دوباره آماده‌سازی می‌کرد. نتیجه این
 * بود که پنل «کریدور شرق» نشان می‌داد ولی مدل «کریدورِ شَرق» می‌شنید. حالا
 * هر دو مسیر از همین یک تابع می‌گذرند: متنِ دستیِ کاربر دست‌نخورده می‌ماند،
 * بقیه دقیقاً همان چیزی است که پنل نشان می‌دهد.
 */
export function modelSpeechText(
  scene: { narration?: string; speechOverride?: string | null; narrationOff?: boolean },
  settings: NarrationSettings,
): string {
  const text = sceneSpeechText(scene, settings);
  if (!text) return '';
  if (hasSpeechOverride(scene)) return text.trim();
  return speechText(text, settings);
}

/** یک قطعه‌ی نریشن: متن و این‌که از پیش آماده است یا باید پیش‌پردازش شود */
export type SpeechPiece = string | { text: string; raw?: boolean };

const isPersian = (voice: SpeechSynthesisVoice) =>
  /^fa/i.test(voice.lang) || /persian|farsi|فارسی/i.test(voice.name);

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/**
 * موتور نریشن بر پایه‌ی Web Speech API.
 *
 * نکات مهمی که این پیاده‌سازی پوشش می‌دهد:
 *  - فهرست صداها در کروم/سافاری با تأخیر بارگذاری می‌شود (رویداد voiceschanged).
 *  - متن به جمله شکسته و صف می‌شود؛ utterance بلند در کروم قطع می‌شود.
 *  - بین cancel() و speak() فاصله می‌گذاریم (باگ شناخته‌شده‌ی کروم).
 *  - اگر speak() بی‌صدا رد شود (نبود صدا/قفل پخش)، تا سه بار دوباره تلاش می‌کنیم.
 *  - وضعیت «در حال خواندن» از خود مرورگر خوانده می‌شود، نه از فرض ما.
 *  - هنگام توقف پخش، صف متوقف می‌شود و با ادامه، از همان جمله ادامه می‌یابد.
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
  private retryTimer: number | null = null;

  private lastKey = '';
  private lastRestart = -1;
  /** متن دستیِ کاربر است و نباید پیش‌پردازش شود (از ۱٫۷۸٫۰) */
  private rawSpeech = false;
  private lastSettings: NarrationSettings | null = null;
  private paused = false;
  private speaking = false;
  private finished = false;
  private error: string | null = null;
  private warning: string | null = null;
  private lastTest: string | null = null;
  private preparing = false;
  private prepareDone = 0;
  private prepareTotal = 0;
  private prepareMessage: string | null = null;
  private prepareToken = 0;
  private unlocked = false;
  private retries = 0;
  /** یک‌بار اگر مرورگر صدا نداد، با سرور گفتار امتحان شده است */
  private serverRetryUsed = false;
  /**
   * بودجه‌ی «افتادن به منبع بعدی» برای هر متن.
   * بدون این سقف، زنجیره‌ی سرور → مرورگر → سرور می‌توانست بی‌پایان بچرخد و
   * همان جمله مدام از اول خوانده شود (و صفحه هم قفل کند).
   */
  private fallbackSteps = 4;
  /** منابعی که برای همین متن شکست خورده‌اند؛ هیچ‌کدام دوباره امتحان نمی‌شوند */
  private failedSources = new Set<'server' | 'local' | 'browser'>();
  /** تعداد جمله‌های پشت‌سرهمی که ساخته نشدند (برای توقف به‌جای تکرار) */
  private consecutiveFailures = 0;
  /** متنی که همین حالا در حال خواندن است (برای جلوگیری از شروع دوباره‌ی آن) */
  private activeText = '';
  /**
   * جای هر جمله در متن صحنه (بر حسب نویسه) و طول متن.
   * از همین دو عدد، «نسبت خوانده‌شده» ساخته می‌شود؛ زیرنویس با آن هم‌گام می‌شود.
   */
  private sentenceOffsets = new Map<string, number>();
  private sceneLength = 1;
  /** نسبت پیشرفت داخل جمله‌ی جاری که از رویداد onboundary مرورگر می‌آید */
  private boundaryRatio = 0;
  private boundaryAt = 0;

  /** پخش صدا از سرور Chatterbox */
  private audio: HTMLAudioElement | null = null;
  /** جمله‌ای که همین حالا خوانده می‌شود (برای ادامه پس از توقف) */
  private currentSentence: string | null = null;
  /** «خواندن نمونه» فعال است: فقط همین متن خوانده می‌شود و پخش پروژه دخالت نمی‌کند */
  private previewing = false;
  /** صف باید ادامه پیدا می‌کرد ولی پخش متوقف بود */
  private holdNext = false;
  /** مرورگر توقف را نادیده گرفت و جمله‌ی جاری باید از سر خوانده شود */
  private replayCurrent = false;
  private pauseWatch: number | null = null;
  private audioUrl: string | null = null;
  private pendingAudio: HTMLAudioElement | null = null;

  constructor() {
    if (!this.synth) return;
    this.refreshVoices();
    if (typeof this.synth.addEventListener === 'function') {
      this.synth.addEventListener('voiceschanged', this.refreshVoices);
    } else {
      (this.synth as SpeechSynthesis).onvoiceschanged = this.refreshVoices;
    }
    // برخی مرورگرها فهرست صداها را فقط پس از چند لحظه می‌دهند
    window.setTimeout(this.refreshVoices, 400);
    window.setTimeout(this.refreshVoices, 1600);
  }

  private refreshVoices = (): void => {
    if (!this.synth) return;
    const list = this.synth.getVoices();
    if (!list.length) return;
    this.voices = [...list].sort((a, b) => {
      const faA = isPersian(a) ? 0 : 1;
      const faB = isPersian(b) ? 0 : 1;
      if (faA !== faB) return faA - faB;
      return a.name.localeCompare(b.name);
    });
    this.emit();
  };

  getInfo(): NarratorInfo {
    const voice = this.pickVoice(this.lastSettings?.voiceURI ?? null);
    return {
      supported: Boolean(this.synth),
      voices: this.voices,
      voiceCount: this.voices.length,
      voiceURI: voice?.voiceURI ?? null,
      activeVoiceName: voice?.name ?? null,
      speaking: this.speaking,
      paused: this.paused,
      error: this.error,
      warning: this.warning,
      lastTest: this.lastTest,
      preparing: this.preparing,
      prepareDone: this.prepareDone,
      prepareTotal: this.prepareTotal,
      prepareMessage: this.prepareMessage,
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

  /**
   * انتخاب صدا: صدای انتخاب‌شده‌ی کاربر، سپس هر صدای فارسی، سپس هیچ صدا
   * (با null، مرورگر خودش بر اساس زبان fa-IR تصمیم می‌گیرد).
   */
  pickVoice(voiceURI: string | null): SpeechSynthesisVoice | null {
    if (!this.voices.length) return null;
    if (voiceURI) {
      const exact = this.voices.find((voice) => voice.voiceURI === voiceURI);
      if (exact) return exact;
    }
    const persian = this.voices.find(isPersian);
    return persian ?? null;
  }

  /** باید در نخستین کلیک کاربر صدا زده شود */
  unlock(): void {
    if (!this.synth || this.unlocked) return;
    this.unlocked = true;
    try {
      const utterance = new SpeechSynthesisUtterance(' ');
      utterance.volume = 0;
      utterance.rate = 1.6;
      this.synth.speak(utterance);
    } catch {
      /* بی‌اثر */
    }
  }

  /** یک قدم از بودجه‌ی افتادن را مصرف می‌کند؛ اگر تمام شده باشد false */
  private consumeFallback(): boolean {
    if (this.fallbackSteps <= 0) return false;
    this.fallbackSteps -= 1;
    return true;
  }

  /** آیا اجازه‌ی رفتن به این منبع را داریم (قبلاً شکست نخورده و بودجه هست)؟ */
  private canFallTo(source: 'server' | 'local' | 'browser'): boolean {
    return !this.failedSources.has(source) && this.consumeFallback();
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
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private buildUtterance(sentence: string, settings: NarrationSettings): SpeechSynthesisUtterance {
    const utterance = new SpeechSynthesisUtterance(sentence);
    const voice = this.pickVoice(settings.voiceURI);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || 'fa-IR';
    } else {
      utterance.lang = 'fa-IR';
      this.warning =
        'مرورگر هیچ صدای گفتاری برنگرداند؛ متن با موتور پیش‌فرض خوانده می‌شود. برای تلفظ دقیق فارسی، صدای فارسی نصب/فعال کنید.';
    }
    utterance.rate = clampNumber(readingPlan(settings).rate, 0.5, 2, 1);
    utterance.pitch = clampNumber(settings.pitch, 0.5, 2, 1);
    utterance.volume = clampNumber(settings.volume, 0, 1, 1);
    return utterance;
  }

  private speakNext(settings: NarrationSettings, token: number): void {
    if (token !== this.token) return;
    if (settings.engine === 'server') {
      this.speakNextServer(settings, token);
      return;
    }
    if (settings.engine === 'local') {
      this.speakNextLocal(settings, token);
      return;
    }
    // مرورگر یا اصلاً گفتار ندارد یا صدای فارسی ندارد → همان اول سراغ سرور
    // گفتار می‌رویم تا «خواندن متن» بی‌صدا نماند.
    const persianVoices = this.voices.filter(isPersian);
    if ((!this.synth || persianVoices.length === 0) && settings.serverUrl) {
      this.failedSources.add('browser');
      if (!this.canFallTo('server')) {
        // سرور قبلاً هم امتحان شده و جواب نداده؛ نچرخیم
        this.error =
          'صدا پخش نشد: سرور گفتار پاسخ نداد و مرورگر هم صدای فارسی ندارد. سرور را اجرا کنید یا صدای فارسی نصب کنید.';
        this.speaking = false;
        this.emit();
        return;
      }
      this.warning = this.synth
        ? 'صدای فارسی در مرورگر نیست؛ متن با سرور گفتار خوانده می‌شود.'
        : 'مرورگر از گفتار پشتیبانی نمی‌کند؛ متن با سرور گفتار خوانده می‌شود.';
      this.emit();
      this.speakNextServer(settings, token);
      return;
    }
    if (!this.synth) {
      this.error = 'مرورگر از گفتار پشتیبانی نمی‌کند و سرور گفتار هم تنظیم نشده است.';
      this.speaking = false;
      this.emit();
      return;
    }
    const sentence = this.queue.shift();

    if (!sentence) {
      this.speaking = false;
      this.finished = true;
      this.previewing = false;
      this.emit();
      return;
    }

    this.speaking = true;
    this.finished = false;
    this.error = null;
    this.retries = 0;
    this.currentSentence = sentence;
    this.lastSettings = settings;
    this.emit();

    const budget = Math.max(
      4000,
      estimateSpeechSeconds(sentence, settings.rate) * 2400 + 3000,
    );

    const speak = (attempt: number) => {
      if (!this.synth || token !== this.token) return;
      if (this.paused) return;

      const utterance = this.buildUtterance(sentence, settings);
      let started = false;

      utterance.onstart = () => {
        started = true;
        this.warning = null;
        this.speaking = true;
        this.boundaryRatio = 0;
        this.boundaryAt = Date.now();
        this.emit();
      };
      /**
       * هم‌گامی واقعی: مرورگر با هر کلمه، جای آن را در جمله اعلام می‌کند.
       * همین عدد به زیرنویس می‌رود تا کلمه‌ی روشن همان کلمه‌ی شنیده‌شده باشد،
       * نه تخمین «سهم حروف از زمان».
       */
      utterance.onboundary = (event) => {
        if (token !== this.token) return;
        const charIndex = Number((event as SpeechSynthesisEvent).charIndex);
        if (!Number.isFinite(charIndex) || charIndex < 0) return;
        this.boundaryRatio = Math.min(1, charIndex / Math.max(1, sentence.length));
        this.boundaryAt = Date.now();
      };
      utterance.onend = () => {
        if (token !== this.token) return;
        this.clearTimers();
        // اگر کاربر مکث کرده، جمله‌ی بعدی پخش نشود تا «ادامه» زده شود
        if (this.paused) {
          this.holdNext = true;
          this.emit();
          return;
        }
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
            ? 'مرورگر پخش صدا را مسدود کرده است؛ یک بار روی «پخش» یا «آزمایش صدا» کلیک کنید.'
            : reason === 'synthesis-failed'
              ? 'موتور گفتار مرورگر نتوانست متن را بخواند؛ صدای دیگری را امتحان کنید.'
              : 'خطا در خواندن متن نریشن.';
        this.speaking = false;
        this.emit();
      };

      try {
        this.synth.cancel();
        this.synth.resume();
        this.synth.speak(utterance);
      } catch {
        this.error = 'مرورگر از گفتار پشتیبانی نمی‌کند.';
        this.speaking = false;
        this.emit();
        return;
      }

      // نگهبان: اگر صدا شروع نشد، دوباره تلاش کن
      this.retryTimer = window.setTimeout(() => {
        if (token !== this.token || this.paused) return;
        if (started || this.synth?.speaking) return;
        if (attempt < 2) {
          speak(attempt + 1);
        } else if (
          settings.engine === 'browser' &&
          !this.serverRetryUsed &&
          settings.serverUrl &&
          this.canFallTo('server') &&
          token === this.token
        ) {
          // مرورگر صدا نداد (اغلب چون صدای فارسی نصب نیست): همان جمله با سرور
          // گفتار خوانده می‌شود تا دکمه‌ی «خواندن متن» بی‌اثر نماند.
          this.serverRetryUsed = true;
          this.failedSources.add('browser');
          this.queue.unshift(sentence);
          this.speaking = false;
          this.warning = 'صدای مرورگر پخش نشد؛ متن با سرور گفتار خوانده می‌شود.';
          this.emit();
          this.speakNext({ ...settings, engine: 'server' }, token);
        } else {
          this.error =
            'صدا پخش نشد. مطمئن شوید بلندی صدای سیستم باز است و مرورگر صدای فارسی دارد.';
          this.speaking = false;
          this.emit();
        }
      }, 900);

      // نگهبان پایان جمله (اگر رویداد end نیامد، صف جلو برود)
      if (this.watchdog !== null) window.clearTimeout(this.watchdog);
      this.watchdog = window.setTimeout(() => {
        if (token !== this.token) return;
        if (this.synth?.speaking) {
          // هنوز در حال خواندن است؛ مهلت را تمدید کن
          this.watchdog = window.setTimeout(() => {
            if (token === this.token) this.skip(settings);
          }, 4000);
          return;
        }
        this.skip(settings);
      }, budget);
    };

    // فاصله‌ی کوتاه پس از cancel ضروری است
    this.startTimer = window.setTimeout(() => speak(0), 70);
  }


  /* ------------------------- سرور گفتار Chatterbox ------------------------- */

  private releaseAudio(): void {
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    if (this.audioUrl) {
      URL.revokeObjectURL(this.audioUrl);
      this.audioUrl = null;
    }
    this.pendingAudio = null;
  }

  private speakNextServer(settings: NarrationSettings, token: number): void {
    this.playNextSentence(settings, token, 'server', (sentence) =>
      synthesize(settings.serverUrl, this.rawSpeech ? sentence : speechText(sentence, settings), {
        voice: settings.serverVoice,
        exaggeration: settings.exaggeration,
        temperature: settings.temperature,
      }),
    );
  }

  /**
   * خواندن با مدل عصبی درون مرورگر (بدون سرور).
   *
   * مدل برای هر درخواست، جلسه‌ی استنتاج را از نو می‌سازد؛ پس جمله‌ها را در
   * دسته‌های چندجمله‌ای (حدود ۵۰۰ نویسه) می‌فرستیم تا بین جمله‌ها مکث
   * ساختِ مدل پیدا نشود.
   */
  private speakNextLocal(settings: NarrationSettings, token: number): void {
    this.playNextSentence(
      settings,
      token,
      'local',
      async (sentence) => {
        /**
         * اگر مدل هنوز آماده نشده، پخش را با صدای رباتیکِ مرورگر ادامه نمی‌دهیم
         * (۲٫۱٫۱۱): منتظرِ همان آماده‌سازیِ خودکار می‌مانیم و بعد می‌خوانیم.
         */
        if (!localTts.ready) {
          this.warning = 'مدل گفتار در حال آماده‌سازی است؛ پخش پس از پایانِ دانلود شروع می‌شود.';
          this.emit();
          const ok = await localTts.ensureReady();
          if (!ok) {
            throw new Error(
              'مدل گفتار در مرورگر آماده نشد؛ در چیپِ بالای بوم «تلاش دوباره» را بزن.',
            );
          }
          this.warning = null;
          this.emit();
        }
        return localTts.synthesize(this.rawSpeech ? sentence : speechText(sentence, settings));
      },
      () => {
        const parts: string[] = [];
        let length = 0;
        while (this.queue.length) {
          const next = this.queue[0];
          if (parts.length && length + next.length > 500) break;
          parts.push(this.queue.shift()!);
          length += next.length + 1;
        }
        return parts.length ? parts.join(' ') : null;
      },
    );
  }

  /**
   * قلب مسیرهای صوتی «سرور» و «مدل در مرورگر»: جمله را از منبع می‌گیرد،
   * پخش می‌کند و در پایان به جمله‌ی بعد می‌رود. اگر منبع شکست خورد، به
   * ترتیب سراغ منبع دیگر و سپس گفتار مرورگر می‌رود تا «خواندن متن» هرگز
   * بی‌صدا نماند.
   */
  private playNextSentence(
    settings: NarrationSettings,
    token: number,
    kind: 'server' | 'local',
    produce: (sentence: string) => Promise<Blob>,
    take?: () => string | null,
  ): void {
    // هنگام مکث، هیچ جمله‌ی تازه‌ای شروع نمی‌شود؛ بعد از «ادامه» از همین‌جا
    if (this.paused) {
      this.holdNext = true;
      return;
    }
    const sentence = take ? take() : this.queue.shift();
    if (!sentence) {
      this.speaking = false;
      this.finished = true;
      this.previewing = false;
      this.emit();
      return;
    }

    this.speaking = true;
    this.finished = false;
    this.error = null;
    this.lastSettings = settings;
    this.emit();

    this.currentSentence = sentence;

    const next = () => {
      if (token !== this.token) return;
      if (this.paused) {
        this.holdNext = true;
        return;
      }
      if (kind === 'local') this.speakNextLocal(settings, token);
      else this.speakNextServer(settings, token);
    };

    produce(sentence)
      .then((blob) => {
        if (token !== this.token) return;
        this.consecutiveFailures = 0;
        this.releaseAudio();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = clampNumber(settings.volume, 0, 1, 1);
        audio.playbackRate = clampNumber(readingPlan(settings).audioRate, 0.5, 2, 1);
        // حفظ گام صدا هنگام تغییر سرعت (در غیر این صورت صدا کشیده/خش‌دار می‌شود)
        const pitchKeeper = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        pitchKeeper.preservesPitch = true;
        pitchKeeper.mozPreservesPitch = true;
        pitchKeeper.webkitPreservesPitch = true;
        this.audioUrl = url;
        this.audio = audio;

        audio.onended = () => {
          if (token !== this.token) return;
          this.audio = null;
          next();
        };
        audio.onerror = () => {
          if (token !== this.token) return;
          this.error = 'پخش صدای ساخته‌شده ناموفق بود؛ دوباره تلاش کنید.';
          this.speaking = false;
          this.emit();
        };

        if (this.paused) {
          this.pendingAudio = audio;
          return;
        }
        try {
          const played = audio.play() as Promise<void> | undefined;
          played?.catch(() => {
            this.error =
              'مرورگر اجازه‌ی پخش صدا نداد؛ یک بار روی صحنه یا دکمه‌ی پخش کلیک کنید.';
            this.speaking = false;
            this.emit();
          });
        } catch {
          this.error = 'پخش صدا در این مرورگر ممکن نشد.';
          this.speaking = false;
          this.emit();
        }
      })
      .catch((error: unknown) => {
        if (token !== this.token) return;
        const message = error instanceof Error ? error.message : '';
        this.speaking = false;
        this.consecutiveFailures += 1;

        // یک‌بار همان جمله را از همان منبع دوباره امتحان کن (خطای گذرا)،
        // بعد اگر باز هم نشد، منبع عوض می‌شود؛ هرگز حلقه‌ی بی‌پایان نداریم.
        if (this.consecutiveFailures === 1) {
          this.queue.unshift(sentence);
          this.warning = 'ساخت صدا ناموفق بود؛ یک‌بار دیگر تلاش می‌شود…';
          this.emit();
          window.setTimeout(() => {
            if (token !== this.token) return;
            if (kind === 'local') this.speakNextLocal(settings, token);
            else this.speakNextServer(settings, token);
          }, 700);
          return;
        }
        this.failedSources.add(kind);

        // ۱) منبع درون‌مرورگری شکست خورد → سرور گفتار (اگر تنظیم شده باشد)
        if (
          kind === 'local' &&
          settings.serverUrl &&
          !this.serverRetryUsed &&
          this.canFallTo('server')
        ) {
          this.serverRetryUsed = true;
          this.queue.unshift(sentence);
          this.error = null;
          this.warning =
            'مدل گفتار در مرورگر آماده نیست؛ این جمله با سرور گفتار خوانده می‌شود.';
          this.emit();
          this.speakNextServer({ ...settings, engine: 'server' }, token);
          return;
        }

        /**
         * ۲) سرور هم نبود → گفتار خود مرورگر (با بودجه، تا حلقه نشود).
         * در حالتِ «مدل درون‌مرورگر» اگر مرورگر پشتیبانی می‌کند، عمداً به
         * صدای رباتیکِ مرورگر نمی‌افتیم؛ کاربر صدا را انتخاب کرده است.
         */
        const localModeNeedsModel = kind === 'local' && localTts.getInfo().supported;
        if (this.synth && !localModeNeedsModel && this.canFallTo('browser')) {
          localTts.markBrowserFallback();
          this.queue.unshift(sentence);
          this.error = null;
          this.warning =
            'سرور گفتار در دسترس نیست؛ متن با صدای مرورگر خوانده می‌شود. برای صدای طبیعی، مدل را در مرورگر آماده کنید یا سرور Chatterbox را اجرا کنید.';
          this.emit();
          this.speakNext({ ...settings, engine: 'browser' }, token);
          return;
        }

        /** مدل درون‌مرورگر: بی‌صدا/با صدای رباتیک ادامه نده؛ پیام روشن بده */
        if (kind === 'local' && localTts.getInfo().supported) {
          this.speaking = false;
          this.error =
            'مدل گفتار در مرورگر آماده نشد. در چیپِ بالای بوم «تلاش دوباره» را بزن و بعد پخش کن.';
          this.emit();
          return;
        }

        // اگر فقط همین یک جمله خراب بود، بقیه‌ی نریشن را ادامه بده؛
        // اما بعد از سه جمله‌ی ناکام پشت سر هم، با پیام روشن متوقف شو.
        if (this.consecutiveFailures < 3) {
          this.warning = 'یک جمله ساخته نشد؛ جمله‌های بعدی خوانده می‌شوند.';
          this.emit();
          this.playNextSentence(settings, token, kind, produce, take);
          return;
        }

        this.error =
          kind === 'local'
            ? 'مدل گفتار در مرورگر اجرا نشد. یک‌بار در پنل «نریشن»، مدل را آماده کنید.'
            : message.includes('503')
              ? 'مدل سرور گفتار هنوز آماده نشده است؛ چند لحظه صبر کنید.'
              : `سرور گفتار پاسخ نداد (${message || 'خطای شبکه'}). آدرس سرور را بررسی کنید.`;
        this.emit();
      });
  }

  private skip(settings: NarrationSettings): void {
    this.token += 1;
    this.clearTimers();
    try {
      this.synth?.cancel();
    } catch {
      /* بی‌اثر */
    }
    this.speaking = false;
    this.speakNext(settings, this.token);
  }

  /**
   * جای واقعیِ خواندن در متن صحنه (۰ تا ۱) یا `null`.
   *
   * - موتور «سرور» و «مدل مرورگر»: طول فایل صوتی در حال پخش، دقیق‌ترین منبع است.
   * - موتور «مرورگر»: رویداد onboundary جای کلمه را می‌دهد (تا ۲٫۵ ثانیه تازه است).
   * - اگر هیچ‌کدام نبود، `null` برمی‌گردد تا زیرنویس به تخمین زمانی برگردد.
   */
  getCursor(): { ratio: number; at: number } | null {
    const sentence = this.currentSentence;
    if (!sentence || !this.sceneLength) return null;
    // مدل مرورگر چند جمله را در یک قطعه می‌خواند؛ مبدأ را از جمله‌ی اول همان قطعه می‌گیریم
    let start = this.sentenceOffsets.get(sentence);
    if (start === undefined) {
      const first = splitSentences(sentence)[0];
      start = first === undefined ? 0 : this.sentenceOffsets.get(first) ?? 0;
    }
    const audio = this.audio;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0.05 && !audio.paused) {
      const progress = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
      return {
        ratio: spokenRatio(start, progress * sentence.length, this.sceneLength),
        at: Date.now(),
      };
    }
    if (this.boundaryAt && Date.now() - this.boundaryAt < 2500) {
      return {
        ratio: spokenRatio(start, this.boundaryRatio * sentence.length, this.sceneLength),
        at: this.boundaryAt,
      };
    }
    return null;
  }

  stop(): void {
    this.token += 1;
    this.queue = [];
    this.speaking = false;
    this.paused = false;
    this.finished = false;
    this.currentSentence = null;
    this.boundaryRatio = 0;
    this.boundaryAt = 0;
    this.holdNext = false;
    this.replayCurrent = false;
    this.previewing = false;
    if (this.pauseWatch !== null) window.clearTimeout(this.pauseWatch);
    this.pauseWatch = null;
    this.clearTimers();
    this.releaseAudio();
    try {
      this.synth?.cancel();
    } catch {
      /* بی‌اثر */
    }
    this.emit();
  }

  pause(): void {
    this.paused = true;
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        /* بی‌اثر */
      }
    }
    if (this.startTimer !== null) {
      window.clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    try {
      this.synth?.pause();
    } catch {
      /* بی‌اثر */
    }
    /**
     * بعضی مرورگرها (کروم دسکتاپ با صداهای محلی) `speechSynthesis.pause()`
     * را نادیده می‌گیرند و متن ادامه پیدا می‌کند. کمی بعد بررسی می‌کنیم؛
     * اگر واقعاً متوقف نشده باشد، خودمان قطع می‌کنیم و جمله‌ی جاری را
     * برای «ادامه» نگه می‌داریم تا مکث بی‌اثر نماند.
     */
    if (this.pauseWatch !== null) window.clearTimeout(this.pauseWatch);
    if (this.synth) {
      this.pauseWatch = window.setTimeout(() => {
        this.pauseWatch = null;
        if (!this.paused || !this.synth) return;
        if (!this.synth.speaking || this.synth.paused) return;
        try {
          this.synth.cancel();
        } catch {
          /* بی‌اثر */
        }
        this.speaking = false;
        this.replayCurrent = true;
        this.holdNext = true;
        this.warning = 'این مرورگر مکث گفتار را نپذیرفت؛ جمله‌ی جاری هنگام «ادامه» از سر خوانده می‌شود.';
        this.emit();
      }, 400);
    }
    this.emit();
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.pauseWatch !== null) {
      window.clearTimeout(this.pauseWatch);
      this.pauseWatch = null;
    }
    try {
      this.synth?.resume();
    } catch {
      /* بی‌اثر */
    }
    this.emit();

    // جمله‌ای که مرورگر نیمه‌کاره رها کرد → از سر همان جمله ادامه بده
    if (this.replayCurrent && this.currentSentence) {
      this.replayCurrent = false;
      this.holdNext = false;
      this.queue.unshift(this.currentSentence);
      if (this.lastSettings) this.speakNext(this.lastSettings, this.token);
      return;
    }

    if (this.pendingAudio) {
      const audio = this.pendingAudio;
      this.pendingAudio = null;
      this.speaking = true;
      try {
        (audio.play() as Promise<void> | undefined)?.catch(() => undefined);
      } catch {
        /* کاربر باید یک بار کلیک کند */
      }
      return;
    }

    if (this.audio) {
      const audio = this.audio;
      // اگر صدا در همان لحظه‌ی مکث تمام شده بود، از اول پخشش نکن
      const ended =
        audio.ended ||
        (Number.isFinite(audio.duration) && audio.duration > 0 &&
          audio.currentTime >= audio.duration - 0.05);
      if (!ended) {
        this.speaking = true;
        try {
          (audio.play() as Promise<void> | undefined)?.catch(() => undefined);
        } catch {
          /* بی‌اثر */
        }
        return;
      }
      this.releaseAudio();
      if (this.lastSettings) this.speakNext(this.lastSettings, this.token);
      return;
    }

    // صف در میانه‌ی کار بود و فقط به‌خاطر مکث نگه داشته شد
    if (this.holdNext || this.speaking) {
      this.holdNext = false;
      if (this.lastSettings) this.speakNext(this.lastSettings, this.token);
      return;
    }

    // جمله‌ای که پیش از توقف شروع نشده بود، از ابتدا خوانده شود
    if (!this.speaking) {
      this.token += 1;
      if (this.lastSettings) this.speakNext(this.lastSettings, this.token);
    }
  }

  private start(text: string, settings: NarrationSettings, force = false, raw = false): void {
    this.rawSpeech = raw;
    // اگر همین متن در حال خواندن است، از اول شروع نکن (پرش/تکرار صدا)
    if (!force && this.activeText === text && (this.speaking || this.paused)) return;
    this.stop();
    this.serverRetryUsed = false;
    this.fallbackSteps = 4;
    this.failedSources.clear();
    this.consecutiveFailures = 0;
    this.activeText = text;
    this.lastSettings = settings;
    const sentences = splitSentences(text);
    if (!sentences.length) return;
    this.queue = sentences;
    // جای هر جمله در متن، برای هم‌گامی زیرنویس با صدای واقعی
    this.sentenceOffsets = new Map<string, number>();
    let offset = 0;
    for (const sentence of sentences) {
      if (!this.sentenceOffsets.has(sentence)) this.sentenceOffsets.set(sentence, offset);
      offset += sentence.length + 1;
    }
    this.sceneLength = Math.max(1, text.length);
    this.boundaryRatio = 0;
    this.boundaryAt = 0;
    this.token += 1;
    this.speakNext(settings, this.token);
  }

  /* --------------------------- پیش‌ساخت صدا (پیش‌پردازش) --------------------------- */

  /**
   * همه‌ی جمله‌های نریشن را از قبل می‌سازد تا هنگام پخش، برنامه منتظر ساخت
   * صدا نماند (کندی/هنگ پخش از همین انتظار می‌آمد).
   *
   * صدا در حافظه کش می‌شود و `speakNextServer`/`speakNextLocal` از همان کش
   * می‌خوانند؛ پس پخش فوری شروع می‌شود. اگر جمله‌ای ناموفق بود، بقیه ادامه
   * می‌یابند.
   */
  async prepare(
    texts: SpeechPiece[],
    settings: NarrationSettings,
    options: { engine?: 'server' | 'local' } = {},
  ): Promise<{ done: number; total: number; failed: number }> {
    const engine = options.engine ?? (settings.engine === 'local' ? 'local' : 'server');
    const sentences: Array<{ sentence: string; raw: boolean }> = [];
    for (const piece of texts) {
      const raw = typeof piece === 'string' ? false : Boolean(piece.raw);
      const text = typeof piece === 'string' ? piece : piece.text;
      for (const sentence of splitSentences(text)) sentences.push({ sentence, raw });
    }
    if (!sentences.length) return { done: 0, total: 0, failed: 0 };

    /**
     * مدل درون‌مرورگر از ۲٫۱٫۸ در آغازِ کار خودکار آماده می‌شود؛ این‌جا فقط
     * مطمئن می‌شویم که تمام شده باشد، بعد صدا ساخته می‌شود.
     */
    /**
     * دو گامِ جدا (۲٫۱٫۳۳): «آماده‌سازیِ فایل‌ها» و «بارگذاریِ موتور».
     *
     * کاربر: «در حال ساخت صدا با مدل مرورگر… — ۰ از ۲۲، در حالی که مدل هنوز
     * لود نشده». پیش‌تر اگر فایل‌ها موجود بودند، پیش‌ساخت فوراً شروع می‌شد و
     * اولین جمله (که موتور را بالا می‌آورد) بی‌توضیح طول می‌کشید. حالا اول
     * بارگذاری اعلام و تمام می‌شود، بعد شمارنده شروع می‌شود.
     */
    if (engine === 'local') {
      const info = localTts.getInfo();
      if (!info.prepared) {
        this.prepareMessage = 'مدل گفتار در حال آماده‌سازی است…';
        this.emit();
      } else if (!info.warm) {
        this.prepareMessage = 'در حال بارگذاری موتور گفتار…';
        this.emit();
      }
      const ok = await localTts.ensureReady();
      if (!ok) {
        this.preparing = false;
        this.prepareMessage =
          'مدل گفتار آماده نشد؛ در چیپِ بالای بوم «تلاش دوباره» را بزن.';
        this.emit();
        return { done: 0, total: 0, failed: 0 };
      }
      /**
       * گام ۲ (بارگذاریِ موتور) اگر شکست بخورد، ۲۲ جمله را نباید پشتِ سرِ هم
       * بفرستیم تا هر کدام یک‌بار همان خطا را بدهند (۲٫۱٫۳۵)؛ دلیلِ واقعی
       * (نامِ فایلِ نیامده یا سقفِ زمانی) همان‌جا گفته می‌شود.
       */
      const warmed = localTts.getInfo();
      if (!warmed.warm) {
        this.preparing = false;
        this.prepareMessage =
          warmed.message ??
          'بارگذاریِ موتور گفتار ناموفق بود؛ در چیپِ بالای بوم «تلاشِ دوبارهٔ بارگذاری» را بزن.';
        this.emit();
        return { done: 0, total: 0, failed: 0 };
      }
    }

    this.prepareToken += 1;
    const token = this.prepareToken;
    this.preparing = true;
    this.prepareTotal = sentences.length;
    this.prepareDone = 0;
    this.prepareMessage =
      engine === 'local' ? 'در حال ساخت صدا با مدل مرورگر…' : 'در حال ساخت صدا با سرور…';
    this.emit();

    let failed = 0;
    for (const entry of sentences) {
      if (token !== this.prepareToken) break;
      // متن دستیِ کاربر دیگر پیش‌پردازش نمی‌شود (از ۱٫۷۸٫۰)
      const prepared = entry.raw ? entry.sentence : speechText(entry.sentence, settings);
      const cached =
        engine === 'local'
          ? localTts.has(prepared)
          : hasSpeechCache(settings.serverUrl, prepared, {
              voice: settings.serverVoice,
              exaggeration: settings.exaggeration,
              temperature: settings.temperature,
            });
      if (!cached) {
        try {
          if (engine === 'local') await localTts.synthesize(prepared);
          else
            await synthesize(settings.serverUrl, prepared, {
              voice: settings.serverVoice,
              exaggeration: settings.exaggeration,
              temperature: settings.temperature,
            });
        } catch {
          failed += 1;
          if (engine === 'server' && failed >= 3 && this.prepareDone === 0) {
            this.preparing = false;
            this.prepareMessage = 'سرور گفتار پاسخ نداد؛ پیش‌ساخت متوقف شد.';
            this.emit();
            return { done: this.prepareDone, total: sentences.length, failed };
          }
        }
      }
      this.prepareDone += 1;
      /**
       * عددِ پیشرفت **در پیام نمی‌آید** (۲٫۱٫۱۸).
       *
       * کاربر: «کادر آماده‌سازی صدا ۲ از ۲۲ را دوبار می‌نویسد». پیام و عدد
       * هر دو در رابط نمایش داده می‌شوند؛ عدد از `prepareDone/prepareTotal`
       * خوانده می‌شود و پیام فقط مرحله را می‌گوید.
       */
      this.prepareMessage =
        engine === 'local' ? 'در حال ساخت صدا با مدل مرورگر…' : 'در حال ساخت صدا با سرور…';
      this.emit();
    }

    if (token === this.prepareToken) {
      this.preparing = false;
      this.prepareMessage =
        failed === 0
          ? 'همه‌ی نریشن آماده است؛ پخش بدون معطلی شروع می‌شود.'
          : `${this.prepareDone} جمله آماده شد، ${failed} جمله ساخته نشد.`;
      this.emit();
    }
    return { done: this.prepareDone, total: sentences.length, failed };
  }

  /** توقف پیش‌ساخت */
  cancelPrepare(): void {
    if (!this.preparing) return;
    this.prepareToken += 1;
    this.preparing = false;
    this.prepareMessage = 'پیش‌ساخت متوقف شد.';
    this.emit();
  }

  /** آیا صداهای این متن‌ها (تقریباً) آماده‌اند؟ */
  /**
   * اندازه‌گیری مدت واقعی صدای هر صحنه از نمونه‌های ساخته‌شده (از ۱٫۹۲٫۰).
   *
   * چرا لازم است: مدت صحنه از روی تخمین نویسه‌ها حساب می‌شد، ولی صدای واقعی
   * کوتاه‌تر یا بلندتر درمی‌آید؛ نتیجه، بریده‌شدن جمله یا عقب‌افتادن تصویر و
   * زیرنویس از صدا بود. با این اندازه‌گیری، مدت صحنه‌ها روی صدای واقعی می‌نشیند.
   *
   * اگر جمله‌ای ساخته نشده باشد، آن صحنه اندازه‌گیری نمی‌شود (مدل بی‌اجازه
   * دانلود نمی‌شود).
   */
  async measureScenes(
    scenes: Array<{ id: string; text: string; raw?: boolean }>,
    settings: NarrationSettings,
  ): Promise<Map<string, number>> {
    const engine = settings.engine === 'local' ? 'local' : 'server';
    const measured = new Map<string, number>();
    for (const scene of scenes) {
      const sentences = splitSentences(scene.text ?? '');
      if (!sentences.length) continue;
      let total = 0;
      let complete = true;
      for (const sentence of sentences) {
        const prepared = scene.raw ? sentence : speechText(sentence, settings);
        try {
          if (engine === 'local' && !localTts.has(prepared)) {
            complete = false;
            break;
          }
          const blob =
            engine === 'local'
              ? await localTts.synthesize(prepared)
              : await synthesize(settings.serverUrl, prepared, {
                  voice: settings.serverVoice,
                  exaggeration: settings.exaggeration,
                  temperature: settings.temperature,
                });
          total += (await audioSeconds(blob)) + SENTENCE_GAP;
        } catch {
          complete = false;
          break;
        }
      }
      if (complete && total > 0) measured.set(scene.id, total);
    }
    return measured;
  }

  isPrepared(texts: SpeechPiece[], settings: NarrationSettings): boolean {
    const engine = settings.engine === 'local' ? 'local' : 'server';
    for (const piece of texts) {
      const raw = typeof piece === 'string' ? false : Boolean(piece.raw);
      const text = typeof piece === 'string' ? piece : piece.text;
      for (const sentence of splitSentences(text)) {
        const prepared = raw ? sentence : speechText(sentence, settings);
        const cached =
          engine === 'local'
            ? localTts.has(prepared)
            : hasSpeechCache(settings.serverUrl, prepared, {
                voice: settings.serverVoice,
                exaggeration: settings.exaggeration,
                temperature: settings.temperature,
              });
        if (!cached) return false;
      }
    }
    return true;
  }

  /** خواندن یک‌باره‌ی متن (دکمه‌ی «آزمایش صدا») */
  preview(text: string, settings: NarrationSettings): void {
    this.unlock();
    this.lastTest = null;
    // دکمه‌ی «خواندن متن» باید همیشه از نو بخواند، حتی اگر همان متن در جریان باشد
    this.start(text, settings, true);
    // قفل بعد از start روشن می‌شود (stop داخل start آن را پاک می‌کند)
    this.previewing = true;
  }

  /** آزمایش صدا با یک نمونه‌ی کوتاه فارسی؛ نتیجه در پنل نمایش داده می‌شود */
  test(settings: NarrationSettings): void {
    if (settings.engine === 'local') {
      this.lastTest = localTts.ready
        ? 'در حال آزمایش مدل گفتار درون مرورگر…'
        : 'مدل گفتار در مرورگر آماده نیست؛ ابتدا «آماده‌سازی مدل» را بزنید.';
      this.emit();
      this.unlock();
      this.start(
        'این یک آزمایش صدا برای نریشن فارسی است. اگر این جمله را می‌شنوید، همه‌چیز درست است.',
        { ...settings, enabled: true },
      );
      return;
    }
    if (settings.engine !== 'server' && !this.synth) {
      this.lastTest = 'مرورگر شما از گفتار پشتیبانی نمی‌کند.';
      this.emit();
      return;
    }
    const voice = this.pickVoice(settings.voiceURI);
    this.lastTest =
      settings.engine === 'server'
        ? 'در حال ساخت نمونه با سرور Chatterbox…'
        : voice
          ? `در حال آزمایش با «${voice.name}»…`
          : 'در حال آزمایش با موتور پیش‌فرض مرورگر…';
    this.emit();
    this.unlock();
    this.start(
      'این یک آزمایش صدا برای نریشن فارسی است. اگر این جمله را می‌شنوید، همه‌چیز درست است.',
      { ...settings, enabled: true },
      true,
    );
    window.setTimeout(() => {
      if (this.speaking) {
        this.lastTest =
          settings.engine === 'server'
            ? 'نمونه‌ی Chatterbox در حال پخش است.'
            : voice
              ? `صدا در حال پخش است (${voice.name}).`
              : 'صدا در حال پخش است.';
      } else if (this.error) {
        this.lastTest = this.error;
      } else {
        this.lastTest = 'صدایی شنیده نشد؛ صدای دیگری را انتخاب کنید.';
      }
      this.emit();
    }, 1400);
  }

  /**
   * همگام‌سازی خواندن با پخش؛ از حلقه‌ی رندر هر فریم صدا زده می‌شود
   * و فقط هنگام تغییر صحنه/وضعیت کاری انجام می‌دهد.
   */
  sync(params: {
    key: string;
    text: string;
    playing: boolean;
    settings: NarrationSettings;
    restartToken: number;
    /** متن دستیِ صدا؛ بدون پیش‌پردازش خوانده می‌شود */
    raw?: boolean;
  }): void {
    const { key, text, playing, settings, restartToken, raw = false } = params;
    /**
     * خاموش‌کردنِ نریشن (۲٫۰٫۵۷): پیش از هر چیز باید همان صدای در حالِ پخش
     * متوقف شود. پیش‌تر این بررسی بعد از «خواندنِ نمونه» بود و در نتیجه اگر
     * کاربر وسطِ خواندن دکمهٔ قطعِ صدا را می‌زد، صدا ادامه می‌داد.
     */
    if (!settings.enabled) {
      if (this.speaking || this.paused || this.startTimer !== null) this.stop();
      return;
    }
    // در حال «خواندن نمونه» فقط همان متن صحنه خوانده می‌شود
    if (this.previewing) {
      if (!playing) return;
      this.previewing = false; // کاربر پخش پروژه را زد
    }
    const canSpeak =
      settings.engine === 'server' || settings.engine === 'local'
        ? true
        : Boolean(this.synth);
    if (!canSpeak) {
      if (this.speaking || this.paused) this.stop();
      return;
    }
    if (!playing) {
      if (this.speaking || this.startTimer !== null) this.pause();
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
      // پیش از start ثبت می‌کنیم تا فریم بعدی دوباره از صفر شروع نکند
      this.lastKey = key;
      this.lastRestart = restartToken;

      /**
       * اگر صحنه عوض شد ولی جمله‌ی قبلی هنوز نیمه‌کاره در حال خواندن است،
       * صدا را قطع نکن؛ متن صحنه‌ی تازه به انتهای صف اضافه می‌شود. قبلاً این
       * حالت صدا را وسط جمله می‌برید و از ابتدای متن بعدی شروع می‌کرد.
       * (اگر صف خیلی عقب افتاده باشد، برای همگام‌شدن از نو شروع می‌کنیم.)
       */
      if (keyChanged && !restarted && this.speaking && this.queue.length <= 6) {
        const pieces = splitSentences(text).filter((sentence) => !this.queue.includes(sentence));
        if (pieces.length) {
          this.queue.push(...pieces);
          this.emit();
          return;
        }
      }

      this.start(text, settings, false, raw);
      return;
    }
    if (this.finished) return;
    // اگر گفتار به‌طور غیرمنتظره قطع شده (مثلاً مرورگر آن را رها کرده)، ادامه بده
    if (!this.speaking && !this.paused && this.queue.length) {
      const gap = this.lastSettings ?? settings;
      this.speakNext(gap, this.token);
    }
  }
}

export const narrator = new Narrator();
