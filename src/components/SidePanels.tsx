import { useEffect, useMemo, useRef, useState } from 'react';
import type { NarrationSettings, Project } from '../types';
import { EMPHASIS_LABELS, DEFAULT_READING_MODE, READING_MODES } from 'fa-tts';
import {
  autoDiacriticsEnabled,
  ezafeEnabled,
  ezafeModeFor,
  readingPlan,
  speechText,
  type NarratorInfo,
} from '../lib/narration';
import { DiacriticBar } from './DiacriticBar';
import { ThemeGallery } from './ThemeGallery';
import { themeSpec } from '../lib/themes';
import { describeProjectStyle, type ProjectStyle } from '../lib/projectStyle';
import type { LookKit } from '../lib/lookKits';
import { toFa } from '../lib/timeline';
import { EASING_LABELS, EASING_ORDER, normalizeMotion, type EasingName } from '../lib/motion';
import {
  clearGlobalLexicon,
  lexiconToText,
  loadGlobalLexicon,
  saveGlobalLexicon,
} from '../lib/lexicon';
import {
  cachedCommunityVersion,
  communityLexicon,
  communitySize,
  refreshCommunity,
  submitCommunityEntry,
} from '../lib/communityLexicon';
import {
  checkServer,
  DEFAULT_TTS_SERVER,
  prepareVoices,
  type ServerHealth,
} from '../lib/ttsServer';
import {
  LOAD_STAGE_LABELS,
  LOCAL_TTS_VOICES,
  localTts,
  type LocalTtsState,
} from '../lib/localTts';
import { diagnoseVoice, type VoiceFixId } from '../lib/voiceDiagnosis';
import { CaptionStyleEditor } from './CaptionStyleEditor';
import { normalizeCaptionStyle, type CaptionStyle } from '../lib/caption';
import { SHELL_MODE_LABELS, type ShellMode } from '../lib/shellTheme';
import {
  Field,
  Segmented,
  Select,
  Slider,
  TextArea,
  TextInput,
  Toggle,
} from './primitives';
import {
  CameraIcon,
  CheckIcon,
  DownloadIcon,
  FileIcon,
  MicIcon,
  StopIcon,
  RefreshIcon,
  SparkIcon,
  VolumeIcon,
  WarningIcon,
} from './icons';

const megabytes = (bytes: number): string => {
  const value = bytes / (1024 * 1024);
  if (value >= 100) return String(Math.round(value));
  if (value >= 10) return value.toFixed(1).replace(/\.0$/, '');
  return value.toFixed(2);
};

/** صفحه از رایانه‌ی دیگری (مثلاً موبایل) باز شده است؟ */
export function isRemoteHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return !(host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '');
}

/**
 * هشدارهایی که هنگام تنظیم آدرس سرور روی موبایل یا صفحه‌ی https پیش می‌آید.
 * ۱۲۷٫۰٫۰٫۱ در گوشی به خود گوشی اشاره می‌کند، و صفحه‌ی https اجازه‌ی
 * درخواست به سرور http را نمی‌دهد (Mixed Content).
 */
export function serverUrlHint(url: string): string | null {
  if (typeof window === 'undefined') return null;
  const local = /^(127\.0\.0\.1|localhost)(:|$)/.test(url.replace(/^https?:\/\//, ''));
  if (local && isRemoteHost()) {
    return 'این آدرس در گوشی یعنی «خود گوشی». آدرس رایانه در شبکه را بگذارید — مثل http://192.168.1.20:8765 (سرور را با --lan اجرا کنید).';
  }
  if (window.location.protocol === 'https:' && url.startsWith('http://')) {
    return 'صفحه https است و مرورگر درخواست به سرور http را می‌بندد (Mixed Content). سرور را هم از یک تونل https رد کنید یا اپ را با http باز کنید.';
  }
  return null;
}

export function NarrationPanel({
  project,
  info,
  onChange,
  onPreview,
  onPreviewText,
  onStop,
  currentNarration,
  onTest,
  onPrepare,
  onSyncDurations,
  onCancelPrepare,
  onCaptionChange,
}: {
  project: Project;
  info: NarratorInfo;
  onChange: (patch: Partial<NarrationSettings>) => void;
  onPreview: () => void;
  onPreviewText: (text: string, raw?: boolean) => void;
  /** توقف خواندن جاری */
  onStop?: () => void;
  /** متن صحنه‌ی انتخاب‌شده (برای پرکردن کادر آزمایش) */
  currentNarration?: string;
  onTest: () => void;
  onPrepare: () => void;
  onSyncDurations: () => void;
  onCancelPrepare: () => void;
  /** تغییر سبک زیرنویس (رنگ‌واژه‌ها و ایموجی) */
  onCaptionChange: (patch: Partial<CaptionStyle>) => void;
}) {
  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [checking, setChecking] = useState(false);
  const [local, setLocal] = useState<LocalTtsState>(() => localTts.getInfo());
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [testPhrase, setTestPhrase] = useState('زمان تحویل');
  const [testTip, setTestTip] = useState('');
  const [testRaw, setTestRaw] = useState(false);
  const [patternWord, setPatternWord] = useState('');
  const testRef = useRef<HTMLTextAreaElement | null>(null);
  /** همان متنی که برای همین عبارت به موتور صدا می‌رود */
  const testPrepared = useMemo(
    () => (testPhrase.trim() ? speechText(testPhrase, { ...project.narration, speechPrep: !testRaw }) : ''),
    [testPhrase, project.narration, testRaw],
  );
  const [lexiconLines, setLexiconLines] = useState(() =>
    Object.entries(project.narration.diacriticLexicon ?? {})
      .map(([word, form]) => `${word} = ${form}`)
      .join('\n'),
  );
  /** پیام کوتاهِ کارهای الگو (برون‌بری/درون‌بری/حذف) */
  const [lexiconTip, setLexiconTip] = useState('');
  /** فرهنگِ مؤثرِ مشترک — هم شمارش، هم خودِ مدخل‌ها تا کاربر شکلِ درست را ببیند */
  const [shared, setShared] = useState(() => ({
    count: communitySize(),
    version: cachedCommunityVersion(),
    entries: communityLexicon(),
  }));
  /**
   * متنِ «واژگان تلفظ» با الگوهای واقعی هم‌گام بماند (۲٫۱٫۲۳).
   *
   * هنگامِ باز شدنِ برنامه، الگوهای کهنه از حافظه پاک می‌شوند؛ ولی این کادر وضعیتِ
   * نخستِ خودش را نگه می‌داشت و همان شکلِ غلط را نشان می‌داد — همان چیزی که کاربر
   * دید: «در قسمتِ نریشن، واژگانِ تلفظ شکلِ غلطِ پرترددترین را دارد». حالا اگر
   * فهرستِ بالادست عوض شود، متن هم تازه می‌شود.
   */
  useEffect(() => {
    const next = project.narration.diacriticLexicon ?? {};
    setLexiconLines((current) => {
      const parsed = parseLexiconLines(current);
      const same =
        Object.keys(parsed).length === Object.keys(next).length &&
        Object.entries(next).every(([word, form]) => parsed[word] === form);
      return same ? current : lexiconToText(next);
    });
  }, [project.narration.diacriticLexicon]);
  const [sharedBusy, setSharedBusy] = useState(false);
  const lexiconEntries = useMemo(
    () => Object.entries(project.narration.diacriticLexicon ?? {}).sort(([a], [b]) => a.localeCompare(b, 'fa')),
    [project.narration.diacriticLexicon],
  );
  /**
   * به‌روزرسانیِ فرهنگ مشترک از سایت (۲٫۱٫۱۹).
   *
   * به‌جای فایل‌فرستادن، پروندهٔ `pronunciation.json` کنار خودِ برنامه خوانده
   * می‌شود؛ هر اصلاحی که مدیر سایت اضافه کند، برای همه‌ی کاربران فعال می‌شود.
   */
  const refreshShared = () => {
    setSharedBusy(true);
    setLexiconTip('در حال خواندن فرهنگ مشترک…');
    void refreshCommunity().then((result) => {
      setSharedBusy(false);
      setShared({ count: result.total, version: result.version, entries: communityLexicon() });
      setLexiconTip(
        result.ok
          ? result.added > 0
            ? `${toFa(result.added)} تلفظِ همگانی تازه اضافه شد (مجموع ${toFa(result.total)}).`
            : 'فرهنگ مشترک به‌روز است.'
          : `فرهنگ مشترک خوانده نشد (${result.error ?? 'دلیل نامعلوم'})؛ نسخهٔ ذخیره‌شده استفاده می‌شود.`,
      );
    });
  };
  const serverMode = project.narration.engine === 'server';
  const localMode = project.narration.engine === 'local';
  /**
   * روانیِ خواندن (۲٫۱٫۲۷): پیش‌فرض با موتور تعیین می‌شود — مدلِ درون‌مرورگر
   * «روان» و سرور/مرورگر «دقیق» — ولی انتخابِ صریحِ کاربر همیشه برنده است.
   */
  const narrationProsody: 'precise' | 'smooth' =
    project.narration.prosody ??
    ((project.narration.engine ?? 'local') === 'local' ? 'smooth' : 'precise');
  /** تشخیصِ مسیرِ صدا: رباتیک/متوسط/طبیعی (۲٫۱٫۲۶) */
  const quality = diagnoseVoice({
    engine: (project.narration.engine ?? 'local') as 'browser' | 'local' | 'server',
    localSupported: local.supported,
    localPrepared: local.prepared,
    localBusy: local.busy,
    localError: local.error,
    lastSpokenWith: local.lastSpokenWith,
    voiceLabel:
      LOCAL_TTS_VOICES.find((voice) => voice.id === local.voiceId)?.label ?? local.voiceId,
    prosody: narrationProsody,
    readFailed: local.readFailed,
    serverUrl: project.narration.serverUrl,
    serverKind: health?.kind ?? null,
  });

  useEffect(() => localTts.subscribe(setLocal), []);

  // در حالت سرور، وضعیت و فهرست صداها خودکار گرفته می‌شود
  useEffect(() => {
    if (!serverMode) return;
    let alive = true;
    void (async () => {
      const result = await checkServer(project.narration.serverUrl || DEFAULT_TTS_SERVER);
      if (!alive) return;
      setHealth(result);
      if (result.ok && result.resolvedUrl && result.resolvedUrl !== project.narration.serverUrl) {
        onChange({ serverUrl: result.resolvedUrl });
      }
    })();
    return () => {
      alive = false;
    };
    // فقط بار اول/تغییر حالت؛ تغییر آدرس دستی نباید مدام درخواست بفرستد
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverMode]);

  const loadVoices = async () => {
    setLoadingVoices(true);
    setVoiceNote(null);
    const result = await prepareVoices(project.narration.serverUrl || DEFAULT_TTS_SERVER);
    setLoadingVoices(false);
    if (result.error) {
      setVoiceNote(result.error);
      return;
    }
    setHealth((previous) => (previous ? { ...previous, voices: result.voices } : previous));
    const ready = result.voices.filter((voice) => voice.ready).length;
    setVoiceNote(
      ready === result.voices.length
        ? 'همه‌ی نمونه‌صداها آماده‌اند.'
        : `${toFa(ready)} از ${toFa(result.voices.length)} صدا آماده شد؛ بقیه از اینترنت سرور دانلود می‌شوند.`,
    );
  };

  const selectedVoice = (health?.voices ?? []).find(
    (voice) => voice.id === project.narration.serverVoice,
  );

  const runCheck = async () => {
    setChecking(true);
    const result = await checkServer(project.narration.serverUrl || DEFAULT_TTS_SERVER);
    setHealth(result);
    setChecking(false);
    // اگر ۱۲۷٫۰٫۰٫۱ و localhost فرق داشتند، آدرس کارآمد را جایگزین می‌کنیم
    if (result.ok && result.resolvedUrl && result.resolvedUrl !== project.narration.serverUrl) {
      onChange({ serverUrl: result.resolvedUrl });
    }
  };

  const persianVoices = info.voices.filter(
    (voice) => /^fa/i.test(voice.lang) || /persian|farsi|فارسی/i.test(voice.name),
  );
  const otherVoices = info.voices.filter((voice) => !persianVoices.includes(voice));

  return (
    <div className="panel-section">
      <div className="panel-title">
        <MicIcon size={16} /> نریشن و صدا
      </div>

      <Field label="منبع صدا" hint="صدای طبیعی فارسی از مدل Chatterbox">
        <Segmented
          options={[
            { value: 'browser', label: 'مرورگر' },
            { value: 'local', label: 'مدل در مرورگر' },
            { value: 'server', label: 'سرور Chatterbox' },
          ]}
          value={project.narration.engine ?? 'browser'}
          onChange={(engine) => onChange({ engine: engine as NarrationSettings['engine'] })}
        />
      </Field>

      {/**
       * شفافیتِ موتورِ صدا (۲٫۱٫۱۱): کاربر باید بداند الان با کدام صدا خوانده
       * می‌شود؛ «مرورگر» رباتیک است و «مدل در مرورگر» صدای طبیعی می‌دهد.
       */}
      {localMode ? (
        <p className="status-meta">
          {local.busy
            ? `دانلود مدل گفتار… ${toFa(Math.round(local.percent))}٪`
            : local.loading
              ? 'در حال بارگذاری موتور گفتار… (یک‌بار در هر نشست)'
              : local.prepared
              ? `مدل گفتار آماده است (گرو)${
                  local.lastSpokenWith === 'model'
                    ? ' — آخرین پخش: مدل'
                    : local.lastSpokenWith === 'browser'
                      ? ' — آخرین پخش: گفتار مرورگر'
                      : ''
                }`
              : 'مدل گفتار هنوز آماده نشده؛ با زدنِ پخش خودکار آماده می‌شود.'}
        </p>
      ) : serverMode ? null : (
        <p className="status-meta">
          صدای مرورگر (رباتیک) انتخاب شده است؛ برای صدای طبیعی «مدل در مرورگر» را بزن.
        </p>
      )}

      {/**
        * نوارِ پیشرفتِ هر گام (۲٫۱٫۳۴).
        *
        * خواستهٔ کاربر: «برای هر مرحله نوار پیشرفت باشد». سه گامِ جدا:
        *   ۱) دانلود/آماده‌سازیِ فایل‌های مدل  → درصدِ واقعی
        *   ۲) بارگذاریِ موتور (ONNX + فونمایزر) → نوارِ یکنوا تا ۹۰٪ و ۱۰۰٪ در پایان
        *   ۳) ساختِ صدا برای جمله‌ها → در بخشِ «پیش‌ساخت صدا» پایین‌تر
        */}
      {localMode && (local.busy || local.loading) ? (
        <div className="progress-block">
          {local.busy ? (
            <>
              <div className="progress-meta">
                <span>گام ۱ · دانلود مدل گفتار</span>
                <span>{toFa(Math.round(local.percent))}٪</span>
              </div>
              <div className="progress-bar">
                <span style={{ width: `${Math.max(2, local.percent)}%` }} />
              </div>
            </>
          ) : null}
          {local.loading ? (
            <>
              <div className="progress-meta">
                <span>
                  گام ۲ · بارگذاری موتور گفتار
                  {local.loadStage ? ` — ${LOAD_STAGE_LABELS[local.loadStage]}` : ''}
                </span>
                <span>
                  {toFa(Math.round(local.loadPercent))}٪
                  {local.loadSeconds >= 3 ? ` · ${toFa(local.loadSeconds)} ثانیه` : ''}
                </span>
              </div>
              <div className="progress-bar">
                <span style={{ width: `${Math.max(3, local.loadPercent)}%` }} />
              </div>
              {/**
                * مرحلهٔ جاری (۲٫۱٫۳۵): گزارشِ کاربر «۹۰٪ — در این‌جا ماند» و
                * معلوم نبود کدام تکه گیر کرده است.
                */}
              <p className="status-meta">
                {local.loadStage === 'assets'
                  ? 'فایل‌های موتور (هستهٔ ONNX و فونمایزر) از دامنهٔ خودِ برنامه گرفته می‌شوند.'
                  : 'هستهٔ ONNX و فونمایزر یک‌بار بالا می‌آیند؛ اگر بیش از ۹۰ ثانیه بی‌پاسخ بماند، پیامِ علت‌دار می‌آید.'}
              </p>
            </>
          ) : null}
        </div>
      ) : null}

      {/**
        * صفِ ساختِ صدا (۲٫۱٫۳۰): کاربر گفت «آماده‌سازی مدل با ساخت صدا هم‌زمان
        * انجام می‌شود و تداخل می‌کند». حالا ساختِ صدا صبر می‌کند و این‌جا
        * معلوم است چند جمله در صف‌اند.
        */}
      {local.queued > 0 ? (
        <p className="status-meta">
          {toFa(local.queued)} جمله منتظرِ پایانِ آماده‌سازی مدل است؛ ساختِ صدا و دانلود
          هم‌زمان انجام نمی‌شوند.
        </p>
      ) : null}

      {/**
        * «کیفیت صدا» (۲٫۱٫۲۶): کاربر گفت «همچنان با صدای رباتیک است».
        * صدای رباتیک از اعراب نمی‌آید، از مسیرِ صدا می‌آید؛ این‌جا همان مسیر
        * صریح گفته می‌شود و کارِ بعدی، با دکمه، جلوی چشم است.
        */}
      <Field
        label="کیفیت صدا"
        hint="رباتیک‌بودن از موتورِ صدا می‌آید، نه از اعراب؛ این‌جا معلوم است الان چه صدایی می‌شنوی"
      >
        <div className={`status-card${quality.level === 'natural' ? ' is-ok' : ' is-warn'}`}>
          <div className="status-head">
            {quality.level === 'natural' ? <CheckIcon size={16} /> : <WarningIcon size={16} />}
            <span>{quality.title}</span>
          </div>
          <p className="status-meta">{quality.detail}</p>
          {quality.fixes.length ? (
            <div className="server-url-row">
              {quality.fixes.map((fix) => (
                <button
                  key={fix.id}
                  type="button"
                  className="soft-btn"
                  onClick={() => {
                    if (fix.id === 'use-local') onChange({ engine: 'local' });
                    else if (fix.id === 'use-server') onChange({ engine: 'server' });
                    else if (fix.id === 'prepare-model') void localTts.ensureReady();
                    else if (fix.id === 'retry-play') void localTts.ensureReady();
                    else if (fix.id === 'smooth-voice') onChange({ prosody: 'smooth' });
                    else if (fix.id === 'reset-model')
                      void localTts.clearModel().then(() => localTts.prepare());
                  }}
                >
                  {fix.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </Field>

      {/**
        * روانیِ خواندن (۲٫۱٫۲۷): کاربر گفت با مدلِ آماده هم صدا رباتیک است.
        * اعرابِ کامل + سکون + مکثِ پیاپی، مدلِ کوچک را هجاشده می‌خواند.
        */}
      <Field
        label="روانیِ خواندن"
        hint="«روان» اعراب و سکونِ خودکار را کنار می‌گذارد ولی کسرهٔ اضافه می‌ماند، وگرنه «فصل بعد» مثلِ «فصلْ بعد» خوانده می‌شود؛ «دقیق» اعرابِ کامل می‌فرستد (مناسبِ eSpeak و سرور)"
      >
        <Segmented
          options={[
            { value: 'smooth', label: 'روان' },
            { value: 'precise', label: 'دقیق (اعراب کامل)' },
          ]}
          value={narrationProsody}
          onChange={(prosody) => onChange({ prosody: prosody as NarrationSettings['prosody'] })}
        />
      </Field>

      {(localMode || serverMode) ? (
        <Toggle
          label="پیش‌پردازش خودکار صدا"
          checked={project.narration.prewarm !== false}
          onChange={(prewarm) => onChange({ prewarm })}
          hint="صداهای همه‌ی صحنه‌ها پیش از پخش ساخته می‌شوند؛ پخش بدون توقف و هم‌گام با تصویر و زیرنویس شروع می‌شود"
        />
      ) : null}

      {(localMode || serverMode) ? (
        <Toggle
          label="هم‌گام‌سازی مدت صحنه با صدا"
          checked={project.narration.autoSync !== false}
          onChange={(autoSync) => onChange({ autoSync })}
          hint="پس از ساخت صدا، صحنه‌های «مدت خودکار» روی طول واقعی صدا تنظیم می‌شوند تا جمله بریده نشود"
        />
      ) : null}

      {(localMode || serverMode) ? (
        <div className="progress-block">
          <div className="server-url-row">
            <button
              type="button"
              className="soft-btn"
              onClick={onPrepare}
              disabled={info.preparing}
            >
              {info.preparing ? 'در حال پیش‌ساخت…' : 'پیش‌ساخت صدا'}
            </button>
            <button
              type="button"
              className="soft-btn"
              onClick={onSyncDurations}
              disabled={info.preparing}
              title="مدت صحنه‌ها روی طول واقعی صدای ساخته‌شده تنظیم می‌شود تا تصویر، صدا و زیرنویس هم‌گام بمانند"
            >
              هم‌گام‌سازی با صدا
            </button>
            {info.preparing ? (
              <button type="button" className="soft-btn danger" onClick={onCancelPrepare}>
                توقف
              </button>
            ) : null}
          </div>
          {info.preparing || info.prepareDone > 0 ? (
            <>
              <div className="progress-bar">
                <span
                  style={{
                    width: `${
                      info.prepareTotal
                        ? Math.round((info.prepareDone * 100) / info.prepareTotal)
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="progress-meta">
                <span>گام ۳ · ساخت صدا برای جمله‌ها</span>
                <span>
                  {toFa(info.prepareDone)} از {toFa(info.prepareTotal)} جمله
                </span>
              </div>
            </>
          ) : null}
          {info.prepareMessage ? <p className="status-meta">{info.prepareMessage}</p> : null}
        </div>
      ) : null}

      {localMode ? (
        <div className="server-tts">
          <div className={`status-card${local.prepared ? ' is-ok' : local.error ? ' is-warn' : ''}`}>
            <div className="status-head">
              {local.prepared ? <CheckIcon size={16} /> : <SparkIcon size={16} />}
              <span>
                {!local.supported
                  ? 'این مرورگر مدل عصبی را اجرا نمی‌کند'
                  : local.busy
                    ? 'در حال آماده‌سازی مدل…'
                    : local.prepared
                      ? 'مدل گفتار فارسی آماده است'
                      : 'مدل گفتار دانلود نشده است'}
              </span>
            </div>
            <p className="status-meta">
              {!local.supported
                ? 'برای صدای عصبی، مرورگر به WebAssembly و Web Worker نیاز دارد؛ فعلاً صدای مرورگر یا سرور استفاده می‌شود.'
                : local.prepared
                  ? 'گفتار کاملاً داخل مرورگر ساخته می‌شود: بدون سرور، بدون اینترنت، و در خروجی ویدیو ضبط می‌شود.'
                  : 'مدل حدود ۶۰ مگابایت است و یک‌بار دانلود می‌شود؛ بعد از آن آفلاین کار می‌کند. دانلود از huggingface.co و jsdelivr انجام می‌شود؛ اگر شبکه‌ات این‌ها را بسته باشد، از سرور Chatterbox استفاده کن.'}
            </p>
            {local.busy || (local.percent > 0 && !local.prepared) ? (
              <div className="progress-block">
                <div className={`progress-bar${local.totalBytes > 0 ? '' : ' is-indeterminate'}`}>
                  <span
                    style={
                      local.totalBytes > 0 ? { width: `${Math.max(2, local.percent)}%` } : undefined
                    }
                  />
                </div>
                <div className="progress-meta">
                  <span>
                    {local.totalBytes > 0
                      ? `${toFa(megabytes(local.loadedBytes))} از ${toFa(megabytes(local.totalBytes))} مگابایت`
                      : `${toFa(megabytes(local.loadedBytes))} مگابایت`}
                  </span>
                  {local.totalBytes > 0 ? <span>{toFa(local.percent)}٪</span> : null}
                  <span>{local.message ?? 'در حال دانلود مدل…'}</span>
                </div>
              </div>
            ) : null}
            {local.error ? <p className="status-error">{local.error}</p> : null}
          </div>

          <Field label="انتخاب صدا">
            <Select
              value={local.voiceId}
              onChange={(event) => localTts.setVoice(event.target.value as typeof local.voiceId)}
            >
              {LOCAL_TTS_VOICES.map((voice) => (
                <option key={voice.id} value={voice.id}>
                  {voice.label}
                </option>
              ))}
            </Select>
          </Field>

          <div className="server-url-row">
            <button
              type="button"
              className="soft-btn"
              onClick={() => void localTts.prepare()}
              disabled={local.busy || !local.supported}
            >
              {local.busy ? 'در حال دانلود…' : local.prepared ? 'بررسی مجدد' : 'آماده‌سازی مدل'}
            </button>
            {local.prepared ? (
              <button type="button" className="soft-btn danger" onClick={() => void localTts.clearModel()}>
                حذف مدل
              </button>
            ) : null}
          </div>

          <Field
            label="آینه‌ی مدل (اختیاری)"
            hint="اگر دانلود از huggingface انجام نشد، ریشه‌ی جایگزین را این‌جا بگذار"
          >
            <TextInput
              value={local.mirror}
              onChange={(event) => localTts.setMirror(event.target.value)}
              placeholder={localTts.defaultBase}
              dir="ltr"
            />
          </Field>
        </div>
      ) : serverMode ? (
        <div className="server-tts">
          <div className="field">
            <span className="field-label">آدرس سرور محلی</span>
            <div className="server-url-row">
              <TextInput
                value={project.narration.serverUrl ?? DEFAULT_TTS_SERVER}
                onChange={(event) => onChange({ serverUrl: event.target.value })}
                placeholder={DEFAULT_TTS_SERVER}
                dir="ltr"
              />
              <button type="button" className="soft-btn" onClick={runCheck} disabled={checking}>
                {checking ? 'در حال بررسی…' : 'بررسی اتصال'}
              </button>
            </div>
            {isRemoteHost() ? (
              <button
                type="button"
                className="link-btn"
                title="برای موبایل: آدرس همین رایانه در شبکه را می‌گذارد"
                onClick={() =>
                  onChange({ serverUrl: `${window.location.protocol}//${window.location.hostname}:8765` })
                }
              >
                آدرس همین میزبان در شبکه ({window.location.hostname}:8765)
              </button>
            ) : null}
            {serverUrlHint(project.narration.serverUrl ?? DEFAULT_TTS_SERVER) ? (
              <div className="diacritic-tip" role="status">
                {serverUrlHint(project.narration.serverUrl ?? DEFAULT_TTS_SERVER)}
              </div>
            ) : null}
          </div>

          {health ? (
            <div className={`status-card${health.ok && health.ready ? ' is-ok' : ' is-warn'}`}>
              <div className="status-head">
                {health.ok && health.ready ? <CheckIcon size={16} /> : <WarningIcon size={16} />}
                <span>
                  {!health.ok
                    ? 'اتصال برقرار نشد'
                    : health.ready
                      ? health.kind === 'espeak'
                        ? 'سرور پاسخ داد — موتور سبک eSpeak (صدای رباتیک فارسی)'
                        : health.kind === 'edge'
                          ? 'سرور پاسخ داد — گفتار عصبی edge-tts (صدای طبیعی فارسی)'
                          : `مدل آماده است (${health.device ?? 'cpu'})`
                      : 'سرور پاسخ داد ولی مدل هنوز آماده نیست'}
                </span>
              </div>
              <p className="status-meta">
                {!health.ok
                  ? `آدرس بررسی‌شده: ${project.narration.serverUrl || DEFAULT_TTS_SERVER}`
                  : health.ready
                    ? health.kind === 'espeak'
                      ? 'مدل سنگین Chatterbox نصب نیست و edge-tts هم به اینترنت نرسید؛ متن با eSpeak خوانده می‌شود. برای صدای طبیعی: pip install edge-tts (بدون کلید) یا نصب torch و مدل Chatterbox.'
                      : health.kind === 'edge'
                        ? 'صدای عصبی فارسی مایکروسافت (Dilara/Farid) بدون کلید؛ برای صدای Chatterbox، torch و مدل را نصب کنید.'
                        : 'نریشن با صدای Chatterbox خوانده می‌شود و در خروجی ویدیو هم صدا ضبط می‌شود.'
                    : 'بارگذاری مدل در سرور در حال انجام است؛ چند لحظه بعد «بررسی اتصال» را دوباره بزنید.'}
              </p>
              {!health.ok ? (
                <ol className="status-steps">
                  <li>
                    در پوشه‌ی <code dir="ltr">tools/chatterbox</code> اجرا کنید:{' '}
                    <code dir="ltr">uvicorn server:app --host 127.0.0.1 --port 8765</code>
                  </li>
                  <li>آدرس و پورت را با خروجی سرور مقایسه کنید.</li>
                  <li>
                    اگر برنامه روی <code dir="ltr">https</code> باز است، آن را محلی با{' '}
                    <code dir="ltr">npm run dev</code> باز کنید.
                  </li>
                </ol>
              ) : null}
              {health.error ? <p className="status-error">{health.error}</p> : null}
              {health.note ? <p className="status-meta">{health.note}</p> : null}
            </div>
          ) : (
            <p className="field-hint">
              سرور در پوشه‌ی <code dir="ltr">tools/chatterbox</code> است؛ با{' '}
              <code dir="ltr">uvicorn server:app --port 8765</code> اجرا می‌شود.
            </p>
          )}

          <Field
            label="نمونه‌ی صدا"
            hint="شش صدای رسمی مخزن مدل: استودیویی، دوبله، حماسی، درام، محاوره‌ای"
          >
            <Select
              value={project.narration.serverVoice ?? ''}
              onChange={(event) => {
                const value = event.target.value || null;
                const voice = (health?.voices ?? []).find((item) => item.id === value);
                onChange({
                  serverVoice: value,
                  ...(voice?.exaggeration != null ? { exaggeration: voice.exaggeration } : {}),
                });
              }}
            >
              <option value="">صدای پیش‌فرض مدل</option>
              {(health?.voices ?? []).map((voice) => (
                <option key={voice.id} value={voice.id}>
                  {voice.ready === false ? `${voice.label} — آماده نیست` : voice.label}
                </option>
              ))}
            </Select>
          </Field>

          {health?.kind === 'espeak' || health?.kind === 'edge' ? (
            <p className="field-hint">
              این صداها با مدل Chatterbox کلون می‌شوند؛ سرور الان با موتور{' '}
              {health.kind === 'espeak' ? 'eSpeak (رباتیک)' : 'edge-tts'} کار می‌کند و انتخاب صدا
              روی آن اثری ندارد. برای این صداها torch و مدل Chatterbox لازم است.
            </p>
          ) : null}

          {selectedVoice ? (
            <p className="field-hint">
              {selectedVoice.detail ?? ''}
              {selectedVoice.exaggeration != null
                ? ` · احساس کلام پیشنهادی: ${toFa(selectedVoice.exaggeration.toFixed(2))}`
                : ''}
            </p>
          ) : null}

          <div className="server-url-row">
            <button
              type="button"
              className="soft-btn"
              onClick={() => void loadVoices()}
              disabled={loadingVoices}
            >
              {loadingVoices ? 'در حال دریافت صداها…' : 'دریافت نمونه‌صداها'}
            </button>
          </div>
          {voiceNote ? <p className="status-meta">{voiceNote}</p> : null}

          <Slider
            label="احساس کلام"
            value={project.narration.exaggeration ?? 0.45}
            min={0.25}
            max={0.7}
            step={0.01}
            format={(value) => toFa(Math.round(value * 100)) + '٪'}
            onChange={(exaggeration) => onChange({ exaggeration })}
            hint="۰٫۳۵ تا ۰٫۴۵ رسمی، ۰٫۵ تا ۰٫۶ محاوره‌ای"
          />
          <Slider
            label="خلاقیت لحن"
            value={project.narration.temperature ?? 0.6}
            min={0.4}
            max={0.85}
            step={0.01}
            format={(value) => toFa(value.toFixed(2))}
            onChange={(temperature) => onChange({ temperature })}
          />
        </div>
      ) : (
        <>

      <div className={`status-card${persianVoices.length ? ' is-ok' : ' is-warn'}`}>
        <div className="status-head">
          {persianVoices.length ? <CheckIcon size={16} /> : <WarningIcon size={16} />}
          <span>
            {!info.supported
              ? 'مرورگر شما از گفتار پشتیبانی نمی‌کند.'
              : persianVoices.length
                ? `صدای فارسی آماده است (${toFa(persianVoices.length)} صدا)`
                : 'صدای فارسی در این مرورگر پیدا نشد'}
          </span>
        </div>
        <p>
          {persianVoices.length
            ? 'متن نریشن هر صحنه هنگام پخش به‌صورت خودکار خوانده می‌شود.'
            : 'در کروم ویندوز/اندروید و سافاری مک معمولاً صدای فارسی موجود است. در غیر این صورت متن با موتور پیش‌فرض مرورگر خوانده می‌شود و ممکن است تلفظ دقیق نباشد.'}
        </p>
        <p className="status-meta">
          تعداد صداهای مرورگر: {toFa(info.voiceCount)} · صدای فعال:{' '}
          {info.activeVoiceName ?? 'پیش‌فرض مرورگر'}
        </p>
        {info.lastTest ? <p className="status-meta">{info.lastTest}</p> : null}
        {info.error ? <p className="status-error">{info.error}</p> : null}
        {info.warning ? <p className="status-error">{info.warning}</p> : null}
      </div>

      <div className="field-grid">
        <Field label="صدای گوینده">
          <Select
            value={project.narration.voiceURI ?? ''}
            onChange={(event) => onChange({ voiceURI: event.target.value || null })}
          >
            <option value="">انتخاب خودکار (فارسی)</option>
            {persianVoices.length ? (
              <optgroup label="فارسی">
                {persianVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} — {voice.lang}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {otherVoices.length ? (
              <optgroup label="سایر زبان‌ها">
                {otherVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} — {voice.lang}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </Select>
        </Field>
      </div>

      <Field
        label="حالت خواندن"
        hint={
          readingPlan(project.narration).mode.hint +
          ` · سرعت صدا ${toFa(readingPlan(project.narration).audioRate.toFixed(2))}× · مکث ×${toFa(readingPlan(project.narration).pauseScale.toFixed(2))}`
        }
      >
        <div className="mode-grid" dir="rtl">
          {READING_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`mode-chip${(project.narration.readingMode ?? DEFAULT_READING_MODE) === mode.id ? ' is-active' : ''}`}
              title={mode.hint}
              onClick={() => onChange({ readingMode: mode.id })}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <div className="mode-row">
          <span className="mode-row-label">سبک تأکید</span>
          <Select
            value={project.narration.emphasis ?? readingPlan(project.narration).emphasis}
            onChange={(event) => onChange({ emphasis: event.target.value as 'normal' | 'strong' | 'soft' })}
          >
            <option value="normal">{EMPHASIS_LABELS.normal}</option>
            <option value="strong">{EMPHASIS_LABELS.strong}</option>
            <option value="soft">{EMPHASIS_LABELS.soft}</option>
          </Select>
        </div>
      </Field>
      <Slider
        label="سرعت گفتار"
        value={project.narration.rate}
        min={0.7}
        max={1.6}
        step={0.05}
        format={(value) => `${toFa(value.toFixed(2))}×`}
        onChange={(rate) => onChange({ rate })}
        hint="مدت خودکار صحنه‌ها بر پایه‌ی همین سرعت حساب می‌شود."
      />
          <Slider
            label="زیر و بمی صدا"
            value={project.narration.pitch}
            min={0.6}
            max={1.4}
            step={0.05}
            format={(value) => toFa(value.toFixed(2))}
            onChange={(pitch) => onChange({ pitch })}
          />
        </>
      )}
      <Slider
        label="بلندی صدا"
        value={project.narration.volume}
        min={0}
        max={1}
        step={0.05}
        format={(value) => `${toFa(Math.round(value * 100))}٪`}
        onChange={(volume) => onChange({ volume })}
      />

      <Toggle
        label="خواندن خودکار نریشن"
        checked={project.narration.enabled}
        onChange={(enabled) => onChange({ enabled })}
        hint="اگر خاموش باشد، فقط زیرنویس نمایش داده می‌شود"
      />
      <Toggle
        label="نمایش زیرنویس روی صحنه"
        checked={project.narration.captions}
        onChange={(captions) => onChange({ captions })}
      />
      {project.narration.captions ? (
        <>
          <Toggle
            label="هایلایت کلمه‌ی در حال خوانده‌شدن"
            checked={project.narration.captionHighlight !== false}
            onChange={(captionHighlight) => onChange({ captionHighlight })}
            hint="کلمه‌ای که همین حالا خوانده می‌شود در زیرنویس رنگ می‌گیرد و خطش پر می‌شود"
          />
          <CaptionStyleEditor
            value={normalizeCaptionStyle(project.caption)}
            onChange={onCaptionChange}
            sample={currentNarration}
          />
        </>
      ) : null}
      <Toggle
        label="اعراب‌گذاری خودکار پیش از خواندن"
        checked={autoDiacriticsEnabled(project.narration)}
        onChange={(diacritize) => onChange({ diacritize })}
        hint={
          project.narration.engine === 'server'
            ? 'سرور Chatterbox با متن اعراب‌دار بهتر می‌خوانَد'
            : 'پیش‌فرض روشن است؛ اگر پایان واژه‌ها را «ه» شنیدی خاموشش کن. اصلاح‌های دستی و واژگان تلفظ همیشه اعمال می‌شوند'
        }
      />
      <Toggle
        label="آماده‌سازی گفتار طبیعی"
        checked={project.narration.speechPrep !== false}
        onChange={(speechPrep) => onChange({ speechPrep })}
        hint="تاریخ، ساعت، درصد، واحد و پول را واژه‌ای می‌کند و ساخت‌های کتابی را طبیعی‌تر"
      />
      <Field label="لحن خواندن">
        <Select
          value={project.narration.tone ?? 'natural'}
          onChange={(event) =>
            onChange({ tone: event.target.value as 'natural' | 'spoken' | 'formal', toneTouched: true })
          }
        >
          <option value="natural">طبیعی و روان (پیشنهاد)</option>
          <option value="spoken">گفتاری و صمیمی</option>
          <option value="formal">رسمی و عین متن</option>
        </Select>
      </Field>
      <Field
        label="کسره‌ی اضافه (اِ)"
        hint={
          ezafeModeFor(project.narration) === 'smart'
            ? 'کسره با قواعد جمله خودکار گذاشته می‌شود (اگر «زمانه» شنیدید «فقط اعراب من» را بزنید)'
            : ezafeModeFor(project.narration) === 'lexicon'
              ? 'هیچ کسره‌ای خودکار اضافه نمی‌شود؛ هر کسره‌ای که خودتان در متن یا واژگان گذاشته باشید می‌مانَد (پیشنهاد برای مدل مرورگر)'
              : 'همه‌ی کسره‌های اضافه حذف می‌شوند — حتی اعراب دستی خودتان'
        }
      >
        <div className="segmented" role="group" aria-label="شیوه‌ی کسره‌ی اضافه">
          {([
            ['smart', 'خودکار'],
            ['lexicon', 'فقط اعراب من'],
            ['off', 'حذف همه'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`segmented-item${ezafeModeFor(project.narration) === value ? ' is-active' : ''}`}
              onClick={() => onChange({ ezafeMode: value, ezafe: value === 'smart' })}
            >
              {label}
            </button>
          ))}
        </div>
      </Field>
      <Toggle
        label="مکث‌گذاری هوشمند"
        checked={project.narration.smartPauses !== false}
        onChange={(smartPauses) => onChange({ smartPauses })}
        hint="جمله‌های بلند در محل نفس‌گیری مکث می‌گیرند"
      />
      <Toggle
        label="سکونِ پایانی"
        checked={project.narration.sukun !== false}
        onChange={(sukun) => onChange({ sukun })}
        hint="واژه‌ای که اضافه ندارد و پیش از «است/بود» یا واژهٔ واکه‌آغاز است، سکون می‌گیرد تا موتور «تحویلِ است» نگوید"
      />
      <Field
        label="الگوهای تلفظ"
        hint="فقط اصلاح‌های خودت ذخیره می‌شوند (اعراب‌گذاری خودکار هیچ الگویی نمی‌سازد) و در همه‌ی صحنه‌ها، پروژه‌های بعدی و نشست‌های بعدی همین مرورگر به‌کار می‌روند"
      >
        <div className="lexicon-summary">
          <span>{toFa(lexiconEntries.length)} الگو ذخیره شده</span>
          <div className="lexicon-actions">
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                clearGlobalLexicon();
                onChange({ diacriticLexicon: {} });
                setLexiconLines('');
                setLexiconTip('همه‌ی الگوها پاک شدند.');
              }}
            >
              پاک‌کردن
            </button>
          </div>
        </div>
        {lexiconEntries.length ? (
          <div className="lexicon-list" role="list">
            {lexiconEntries.map(([word, form]) => (
              <div className="lexicon-row" role="listitem" key={word}>
                <span className="lexicon-word">{word}</span>
                <span className="lexicon-form" dir="rtl">
                  {form}
                </span>
                <button
                  type="button"
                  className="link-btn"
                  title="این تلفظ را برای همه‌ی کاربران پیشنهاد کن (در فرهنگ مشترک بنشیند)"
                  onClick={() => {
                    void submitCommunityEntry(word, form).then((result) => setLexiconTip(result.message));
                  }}
                >
                  همگانی
                </button>
                <button
                  type="button"
                  className="link-btn"
                  title="این الگو را بردار تا اعراب‌گذاری خودکار دوباره تصمیم بگیرد"
                  onClick={() => {
                    const next = { ...(project.narration.diacriticLexicon ?? {}) };
                    delete next[word];
                    onChange({ diacriticLexicon: next });
                    saveGlobalLexicon(next);
                    setLexiconLines(lexiconToText(next));
                  }}
                >
                  حذف
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="narration-note">
            هنوز الگویی ذخیره نشده. یک واژه را در متن اعراب‌گذاری یا اصلاح کن؛ همان لحظه این‌جا
            ذخیره می‌شود.
          </p>
        )}
        {lexiconTip ? <p className="status-meta">{lexiconTip}</p> : null}
      </Field>
      <Field
        label="فرهنگ مشترک (برای همه)"
        hint="تلفظ‌هایی که برای همه‌ی کاربران همین سایت اعمال می‌شوند. با هر بار باز شدن برنامه، نسخهٔ تازه از کنار خودِ سایت خوانده می‌شود؛ لازم نیست فایلی رد و بدل شود."
      >
        <div className="lexicon-summary">
          <span>
            {toFa(shared.count)} تلفظِ همگانی
            {shared.version ? ` · نسخهٔ ${shared.version}` : ''}
          </span>
          <div className="lexicon-actions">
            <button type="button" className="link-btn" onClick={refreshShared} disabled={sharedBusy}>
              {sharedBusy ? 'در حال خواندن…' : 'به‌روزرسانی'}
            </button>
          </div>
        </div>
        <div className="lexicon-list" role="list">
          {Object.entries(shared.entries)
            .sort(([a], [b]) => a.localeCompare(b, 'fa'))
            .map(([word, form]) => (
              <div className="lexicon-row" role="listitem" key={`shared-${word}`}>
                <span className="lexicon-word">{word}</span>
                <span className="lexicon-form" dir="rtl">
                  {form}
                </span>
              </div>
            ))}
        </div>
        <p className="narration-note">
          شکل‌های کهنهٔ خودِ برنامه (مثلِ «پُر تَر دُد تَرینْ») هرگز اعمال نمی‌شوند؛ حتی
          اگر در حافظهٔ مرورگر یا در نسخهٔ کهنهٔ پروندهٔ سایت مانده باشند.
        </p>
      </Field>
      <Field
        label="واژگان تلفظ"
        hint="هر خط: واژه = شکل اعراب‌دار یا هجابندی‌شده. الگوی اثبات‌شده: هجاها با فاصله + حرکت کامل + سکون پایان، مثل «پرترددترین = پُر تَرَد دُد تَرینْ»"
      >
        <TextArea
          className="lexicon-input"
          rows={3}
          dir="rtl"
          placeholder={'مدیرعامل = مُدیرعامِل\nپرترددترین = پُر تَرَد دُد تَرینْ\nپهلو = پَهلوی'}
          value={lexiconLines}
          onChange={(event) => {
            setLexiconLines(event.target.value);
            const parsed = parseLexiconLines(event.target.value);
            onChange({ diacriticLexicon: parsed });
            saveGlobalLexicon(parsed);
          }}
        />
      </Field>

      <p className="narration-note">
        اعراب‌گذاری همه‌ی صحنه‌ها خودکار انجام می‌شود؛ نیازی به زدن دکمه نیست. اعراب فقط برای
        موتور صدا استفاده می‌شود و در زیرنویس و روی صحنه بدون اعراب نمایش داده می‌شود.
        واژه‌هایی که تشدیدشان در خط دیده نمی‌شود با شکلِ کامل و صریح به موتور می‌روند
        («متصل» → «مُتَّصِل») تا تشدید به واژه‌نامهٔ موتور سپرده نشود؛ بقیه حرکتِ زیان‌بخششان
        برداشته می‌شود («مُحَمَّد» → «محمد»، «اَگَر» → «اگر»).
      </p>
      <Field
        label="آزمایش تلفظ"
        hint="الگوی اثبات‌شده برای واژه‌های سخت: هجاها را با فاصله و حرکت کامل بنویسید و پایانش سکون بگذارید — «پُر تَرَد دُد تَرینْ». بعد «ذخیره به‌عنوان الگو» بزنید تا همیشه همین‌طور خوانده شود. Ctrl+Enter = بشنو"
      >
        <div className="test-phrase-box">
          <TextArea
            ref={testRef}
            className="test-phrase-input"
            rows={4}
            dir="rtl"
            value={testPhrase}
            placeholder={'زمان تحویل\nپرترددترین کریدور شرق کشور'}
            onChange={(event) => {
              setTestPhrase(event.target.value);
              setTestTip('');
            }}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && testPhrase.trim()) {
                event.preventDefault();
                onPreviewText(testPhrase, testRaw);
              }
            }}
          />
          <DiacriticBar
            value={testPhrase}
            onChange={(next) => {
              setTestPhrase(next);
              setTestTip('');
            }}
            inputRef={testRef}
            lexicon={project.narration.diacriticLexicon}
            ezafe={ezafeEnabled(project.narration)}
            sukun={project.narration.sukun !== false}
            onTip={setTestTip}
          />
          <div className="test-phrase-actions">
            <button
              type="button"
              className="soft-btn"
              disabled={!testPhrase.trim()}
              onClick={() => onPreviewText(testPhrase, testRaw)}
            >
              <VolumeIcon size={15} /> بشنو
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                if (currentNarration) setTestPhrase(currentNarration);
              }}
              disabled={!currentNarration}
            >
              متن صحنه‌ی جاری را بریز
            </button>
            <label className="test-raw" title="متن را بدون اعراب‌گذاری، تاریخ/عدد و مکث‌گذاری می‌فرستد">
              <input
                type="checkbox"
                checked={testRaw}
                onChange={(event) => setTestRaw(event.target.checked)}
              />
              همان متن، بدون آماده‌سازی
            </label>
          </div>
          {testTip ? (
            <div className="diacritic-tip" role="status">
              {testTip}
            </div>
          ) : null}
          <div className="test-save-pattern">
            <TextInput
              className="test-pattern-word"
              dir="rtl"
              placeholder="واژه‌ی اصلی (مثال: پرترددترین)"
              value={patternWord}
              onChange={(event) => setPatternWord(event.target.value)}
            />
            <button
              type="button"
              className="soft-btn"
              disabled={!patternWord.trim() || !testPhrase.trim() || patternWord.trim() === testPhrase.trim()}
              title="شکل داخل کادر را برای این واژه ذخیره می‌کند و از این پس در همه‌ی صحنه‌ها استفاده می‌شود"
              onClick={() => {
                const word = patternWord.trim();
                const form = testPhrase.trim();
                if (!word || !form) return;
                onChange({ diacriticLexicon: { ...(project.narration.diacriticLexicon ?? {}), [word]: form } });
                saveGlobalLexicon({ ...loadGlobalLexicon(), [word]: form });
                setPatternWord('');
                setTestTip(`الگو ذخیره شد: «${word}» این‌طور خوانده می‌شود.`);
              }}
            >
              ذخیره به‌عنوان الگو
            </button>
          </div>
          {testPrepared && !testRaw ? (
            <div className="test-prepared">
              <span className="test-prepared-label">
                متن فرستاده‌شده به موتور صدا
                {testPrepared === testPhrase ? ' (بدون تغییر)' : ''}
              </span>
              <p dir="rtl">{testPrepared}</p>
            </div>
          ) : null}
        </div>
      </Field>

      {info.speaking ? (
        <button type="button" className="soft-btn is-stop" onClick={onStop}>
          <StopIcon size={15} /> توقف خواندن
        </button>
      ) : (
        <button type="button" className="soft-btn" onClick={onPreview}>
          <MicIcon size={15} /> خواندن همین صحنه
        </button>
      )}
      <button type="button" className="soft-btn" onClick={onTest}>
        <VolumeIcon size={15} /> آزمایش صدا (یک جمله‌ی کوتاه)
      </button>

      {info.speaking ? (
        <div className="speaking-indicator">
          <span className="pulse-dot" /> در حال خواندن…
        </div>
      ) : null}

      <div className="note-card">
        <SparkIcon size={15} />
        <p>
          صدا از موتور گفتار خودِ مرورگر استفاده می‌کند و به اینترنت وابسته نیست؛
          بعضی مرورگرها فهرست صداها را با تأخیر کوتاه بارگذاری می‌کنند. اگر
          صدایی نمی‌شنوید، یک بار روی دکمه‌ی پخش کلیک کنید تا مجوز پخش صدا فعال شود.
        </p>
      </div>
    </div>
  );
}

export function ProjectPanel({
  project,
  onChange,
  onExportJson,
  onImportJson,
  onLoadDemo,
  onResetStorage,
  savedAt,
  styles = [],
  lookKits = [],
  onSaveStyle,
  onApplyStyle,
  onDeleteStyle,
  onPreviewStyle,
  shellMode = 'auto',
  onShellMode,
  onAutoSchedule,
}: {
  project: Project;
  onChange: (patch: Partial<Project>) => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onLoadDemo: () => void;
  onResetStorage: () => void;
  savedAt: string | null;
  /** سبک‌های نام‌دارِ پروژه (۲٫۲۸٫۰) */
  styles?: ProjectStyle[];
  /** کیت‌های ظاهر، برای انتخابِ همراهانِ سبک (۲٫۳۰٫۰) */
  lookKits?: LookKit[];
  onSaveStyle?: (name: string, kitIds?: string[]) => void;
  onApplyStyle?: (style: ProjectStyle) => void;
  onDeleteStyle?: (id: string) => void;
  /** پیش‌نمایشِ سبک پیش از اعمال (۲٫۳۳٫۰) */
  onPreviewStyle?: (style: ProjectStyle) => void;
  /** پوستهٔ قابِ برنامه (۲٫۳۶٫۰) */
  shellMode?: ShellMode;
  onShellMode?: (mode: ShellMode) => void;
  /** چیدمانِ خودکارِ انیمیشن‌های همهٔ صحنه‌ها (۲٫۳۸٫۰) */
  onAutoSchedule?: (mode: 'even' | 'beat') => void;
}) {
  const [styleName, setStyleName] = useState('');
  /** کدام کیت‌های ظاهر با این سبک بروند (۲٫۳۰٫۰) */
  const [styleKitIds, setStyleKitIds] = useState<string[]>([]);
  const motion = normalizeMotion(project.motion);
  const setMotion = (patch: Partial<typeof motion>) =>
    onChange({ motion: { ...motion, ...patch } });

  return (
    <div className="panel-section">
      <div className="panel-title">
        <FileIcon size={16} /> تنظیمات پروژه
      </div>
      <Field label="عنوان پروژه">
        <TextInput
          value={project.title}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>
      <Field label="زیرعنوان / دوره">
        <TextInput
          value={project.subtitle}
          onChange={(event) => onChange({ subtitle: event.target.value })}
        />
      </Field>
      <Field label="نام برند" hint="بالای هر صحنه نمایش داده می‌شود">
        <TextInput
          value={project.brand}
          onChange={(event) => onChange({ brand: event.target.value })}
        />
      </Field>

      <ThemeGallery
        value={project.theme}
        accent={project.accent}
        onTheme={(theme) => {
          // رنگ لهجه اگر دست‌نخورده (همان پیش‌فرض پوسته‌ی قبلی) باشد، با پوسته
          // عوض می‌شود؛ وگرنه انتخاب دستی کاربر حفظ می‌شود. (۱٫۹۷٫۰)
          const previous = themeSpec(project.theme).accent.toLowerCase();
          const custom = project.accent && project.accent.toLowerCase() !== previous;
          onChange(custom ? { theme } : { theme, accent: themeSpec(theme).accent });
        }}
        onAccent={(accent) => onChange({ accent })}
      />

      {onShellMode ? (
        <div className="shell-mode-row" role="group" aria-label="پوستهٔ قابِ برنامه">
          <span className="field-hint">پوستهٔ برنامه:</span>
          {(['auto', 'dark', 'light'] as ShellMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`fx-kit-mode-btn${shellMode === mode ? ' is-active' : ''}`}
              aria-pressed={shellMode === mode}
              onClick={() => onShellMode(mode)}
              title={
                mode === 'auto'
                  ? 'قابِ برنامه با پوستهٔ پروژه هم‌رنگ می‌شود'
                  : mode === 'dark'
                    ? 'قابِ برنامه همیشه تیره بماند'
                    : 'قابِ برنامه همیشه روشن بماند'
              }
            >
              {SHELL_MODE_LABELS[mode]}
            </button>
          ))}
        </div>
      ) : null}

      <Toggle
        label="نوار پیشرفت پایین صحنه"
        checked={project.showProgress}
        onChange={(showProgress) => onChange({ showProgress })}
      />
      <Toggle
        label="امضای برند در گوشه"
        checked={project.watermark}
        onChange={(watermark) => onChange({ watermark })}
      />

      <div className="divider" />
      {onAutoSchedule ? (
        <>
          <div className="panel-title small">
            <SparkIcon size={15} /> چیدمانِ انیمیشن‌ها
          </div>
          <p className="field-hint">
            شروعِ همهٔ انیمیشن‌های همهٔ صحنه‌ها یک‌جا روی طولِ همان صحنه پخش می‌شود؛
            محتوا دست‌نخورده می‌ماند و با Ctrl+Z برمی‌گردد.
          </p>
          <div className="fx-auto">
            <button
              type="button"
              className="fx-kit-mode-btn"
              onClick={() => onAutoSchedule('even')}
              title="انیمیشن‌های هر صحنه، یکنواخت روی ۸۵٪ طولِ همان صحنه"
            >
              هموار روی همهٔ صحنه‌ها
            </button>
            <button
              type="button"
              className="fx-kit-mode-btn"
              disabled={!project.beats?.bpm}
              onClick={() => onAutoSchedule('beat')}
              title={
                project.beats?.bpm
                  ? `روی ضربِ ${toFa(Math.round(project.beats.bpm))} ضرب در دقیقه`
                  : 'ضربِ موسیقی روشن نیست؛ از تایم‌لاین ← ریتم روشنش کن'
              }
            >
              روی ضرب
            </button>
          </div>
        </>
      ) : null}

      <div className="divider" />
      <div className="panel-title small">
        <SparkIcon size={15} /> سبک‌های پروژه
      </div>
      {onSaveStyle ? (
        <>
          <div className="fx-kit-save">
            <input
              className="input"
              type="text"
              placeholder="نامِ سبک… مثلاً «شبانهٔ برند»"
              value={styleName}
              maxLength={40}
              onChange={(event) => setStyleName(event.target.value)}
            />
            <button
              type="button"
              className="fx-kit-save-btn"
              disabled={!styleName.trim()}
              onClick={() => {
                onSaveStyle(styleName, styleKitIds);
                setStyleName('');
                setStyleKitIds([]);
              }}
              title="پوسته، رنگ لهجه، کادر خروجی، زیرنویس و حسِ حرکت — همین حالا ذخیره می‌شود"
            >
              ذخیرهٔ سبکِ فعلی
            </button>
          </div>
          {lookKits.length ? (
            <>
              <div className="style-kit-head">
                <span className="field-hint">با خودش ببرد:</span>
                <button
                  type="button"
                  className="sel-insp-reset"
                  onClick={() =>
                    setStyleKitIds(
                      styleKitIds.length === lookKits.length ? [] : lookKits.map((kit) => kit.id),
                    )
                  }
                  title="انتخاب یا برداشتنِ همهٔ کیت‌های ظاهر"
                >
                  {styleKitIds.length === lookKits.length ? 'هیچ‌کدام' : 'همه'}
                </button>
              </div>
              <div className="sel-insp-split">
                {lookKits.map((kit) => {
                  const picked = styleKitIds.includes(kit.id);
                  return (
                    <button
                      key={kit.id}
                      type="button"
                      className={`sel-insp-chip${picked ? ' is-active' : ''}`}
                      aria-pressed={picked}
                      onClick={() =>
                        setStyleKitIds((current) =>
                          current.includes(kit.id)
                            ? current.filter((id) => id !== kit.id)
                            : [...current, kit.id],
                        )
                      }
                      title={picked ? 'همراهِ سبک ذخیره می‌شود' : 'همراهِ سبک نمی‌رود'}
                    >
                      {picked ? '✓ ' : ''}
                      {kit.name}
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {styles.length ? (
            <div className="sel-insp-split">
              {styles.map((style) => (
                <span key={style.id} className="fx-look-kit">
                  {onPreviewStyle ? (
                    <button
                      type="button"
                      className="style-preview-btn"
                      onClick={() => onPreviewStyle(style)}
                      aria-label={`پیش‌نمایشِ سبکِ ${style.name}`}
                      title="پیش‌نمایش پیش از اعمال — هیچ‌چیز عوض نمی‌شود"
                    >
                      ▶
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="sel-insp-chip"
                    title={`${describeProjectStyle(style)} — کلیک = اعمال`}
                    onClick={() => onApplyStyle?.(style)}
                  >
                    {style.name}
                  </button>
                  {onDeleteStyle ? (
                    <button
                      type="button"
                      className="fx-kit-del-inline"
                      onClick={() => onDeleteStyle(style.id)}
                      aria-label={`حذفِ سبکِ ${style.name}`}
                      title="حذف از فهرست"
                    >
                      ✕
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          ) : (
            <p className="field-hint">
              سبک فقط ظاهرِ سراسری را عوض می‌کند؛ متن، صحنه‌ها و رسانه دست‌نخورده
              می‌مانند. برای دیدنِ نتیجه پیش از اعمال، ▶ کنارِ نامِ سبک را بزن.
            </p>
          )}
        </>
      ) : null}

      <div className="divider" />
      <div className="panel-title small">
        <SparkIcon size={15} /> حس حرکت و گوشه‌ها
      </div>
      <Field
        label="حس حرکت (ease)"
        hint="همه‌ی انیمیشن‌های ارائه (ورود کارت‌ها، موردها، محو شدن صحنه) از همین منحنی پیروی می‌کنند"
      >
        <Select
          value={motion.easing}
          onChange={(event) => setMotion({ easing: event.target.value as EasingName })}
        >
          {EASING_ORDER.map((name) => (
            <option key={name} value={name}>
              {EASING_LABELS[name]}
            </option>
          ))}
        </Select>
      </Field>
      <Slider
        label="گردی گوشه‌ها"
        value={Math.round(motion.radius * 100)}
        min={0}
        max={200}
        step={5}
        format={(value) => `${toFa(Math.round(value))}٪`}
        hint="روی کارت‌ها، پنل‌ها، نوار زیرنویس، برچسب‌ها و خط زیر هایلایت اثر می‌گذارد (۰٪ = گوشه‌ی تیز)"
        onChange={(value) => setMotion({ radius: value / 100 })}
      />
      <Slider
        label="زوم کارت‌ها (پیش‌فرض پروژه)"
        value={Math.round(motion.cardZoom * 100)}
        min={0}
        max={150}
        step={5}
        format={(value) => `${toFa(Math.round(value))}٪`}
        hint="کارت‌های آمار، نمودار، آلبوم و تصویر هایلایت هنگام ورود باز می‌شوند و در پایان صحنه جمع می‌شوند؛ ۰٪ = بدون زوم"
        onChange={(value) => setMotion({ cardZoom: value / 100 })}
      />
      <Slider
        label="بازشدن کشویی کارت‌ها"
        value={Math.round((motion.drawer ?? 1) * 100)}
        min={0}
        max={100}
        step={5}
        format={(value) => (value ? `${toFa(Math.round(value))}٪` : 'خاموش')}
        hint="کارت بسته با فقط عنوانش وارد می‌شود و بعد مثل کشو باز می‌شود؛ در خروج اول جمع و بعد از یک سمت بیرون می‌رود. ۰٪ = خروجی نسخه‌های قبل"
        onChange={(value) => setMotion({ drawer: value / 100 })}
      />
      <Slider
        label="ریتم دوربین روی کارت‌ها و موردها"
        value={Math.round((motion.rhythm ?? 1) * 100)}
        min={0}
        max={100}
        step={5}
        format={(value) => (value ? `${toFa(Math.round(value))}٪` : 'خاموش')}
        hint="همان حرکت تیترهای پخش روزنامه: دوربین روی هر کارت/مورد زوم می‌کند، می‌ایستد و سراغ بعدی می‌رود. ۰٪ = بدون حرکت دوربین"
        onChange={(value) => setMotion({ rhythm: value / 100 })}
      />
      <Slider
        label="دالی زوم (دوربین سینمایی)"
        value={Math.round((motion.dolly ?? 0) * 100)}
        min={0}
        max={100}
        step={5}
        format={(value) => (value ? `${toFa(Math.round(value))}٪` : 'خاموش')}
        hint="در طول هر صحنه محتوا جلو می‌آید و پس‌زمینه عقب می‌رود؛ حس چرخش دوربین (ورتigo). ۰٪ = خاموش و خروجی مثل قبل"
        onChange={(value) => setMotion({ dolly: value / 100 })}
      />
      <Slider
        label="پارالاکس زوم"
        value={Math.round((motion.parallax ?? 0) * 100)}
        min={0}
        max={100}
        step={5}
        format={(value) => (value ? `${toFa(Math.round(value))}٪` : 'خاموش')}
        hint="پس‌زمینه سریع‌تر از محتوا بزرگ می‌شود و کمی پایین می‌آید تا عمق صحنه حس شود. ۰٪ = خاموش"
        onChange={(value) => setMotion({ parallax: value / 100 })}
      />

      <div className="divider" />
      <div className="panel-title small">
        <CameraIcon size={15} /> فایل پروژه
      </div>
      <div className="button-row">
        <button type="button" className="soft-btn" onClick={onExportJson}>
          <DownloadIcon size={14} /> خروجی JSON
        </button>
        <button type="button" className="soft-btn" onClick={onImportJson}>
          <FileIcon size={14} /> ورود JSON
        </button>
      </div>
      <div className="button-row">
        <button type="button" className="soft-btn" onClick={onLoadDemo}>
          <RefreshIcon size={14} /> نمونه‌ی نمایشی
        </button>
        <button type="button" className="soft-btn danger" onClick={onResetStorage}>
          پاک‌کردن ذخیره‌ی محلی
        </button>
      </div>

      <div className="save-note">
        <CheckIcon size={13} />
        {savedAt ? `ذخیره‌ی خودکار در این مرورگر — ${savedAt}` : 'ذخیره‌ی خودکار فعال است'}
      </div>
    </div>
  );
}

/** «واژه = شکل اعراب‌دار» در هر خط → نگاشت */
export function parseLexiconLines(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/u)) {
    const [rawWord, ...rest] = line.split(/[=:]/u);
    const word = rawWord?.trim();
    const form = rest.join('=').trim();
    if (word && form) out[word] = form;
  }
  return out;
}
