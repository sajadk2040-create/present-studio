import { useEffect, useMemo, useState } from 'react';
import { CloseIcon, SparkIcon } from './icons';
import { KindIcon, KIND_LABEL } from './primitives';
import {
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_CATEGORY_LABELS,
  searchPresets,
  type Preset,
  type PresetCategory,
} from '../lib/presets';
import { MOTION_TASTES, MOTION_TASTE_LABELS, type MotionTaste } from '../lib/motionStyles';
import { PresetPreview } from './PresetPreview';
import { toFa } from '../lib/timeline';
import { ASPECTS } from '../lib/aspect';
import type { Project, Scene } from '../types';

/** برچسبِ نسبتِ تصویرِ پیشنهادیِ نمونه (۲٫۲٫۰) */
const aspectLabel = (id?: string) => ASPECTS.find((item) => item.id === id)?.label ?? '';

/**
 * حالتِ «بررسیِ نمونه‌ها» (۲٫۴٫۰).
 *
 * خواستهٔ کاربر: «این موارد را چگونه بررسی کنم» و بعد «متوجه نشدم دقیقاً چکار
 * کنم». به‌جای توضیحِ چندمرحله‌ای، خودِ پنل دو دکمه می‌گذارد: ✔ درست، ✖ غلط.
 * نتیجه در حافظهٔ مرورگر می‌ماند و یک دکمه، متنی آماده برای فرستادن می‌سازد.
 */
type Verdict = 'ok' | 'bad';
const VERDICT_KEY = 'present-studio.motion-review.v1';

function readVerdicts(): Record<string, Verdict> {
  try {
    const raw = window.localStorage.getItem(VERDICT_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, Verdict>) : {};
  } catch {
    return {};
  }
}

/**
 * گالری قالب‌های آماده: جست‌وجو و دسته‌بندی، بعد درج با یک کلیک.
 *
 * همه‌ی قالب‌ها فقط صحنه می‌سازند و پروژه‌ی فعلی دست‌نخورده می‌ماند؛ تنها
 * استثنا «تور ۱۷ صحنه‌ای» است (از ۱٫۹۲٫۰) که یک پروژه‌ی کامل با نشانگر،
 * حلقه، شبکه‌ی ضرب و زیرنویس رنگی را جایگزین می‌کند تا همه‌ی امکانات یک‌جا
 * چک شوند.
 */
export function PresetGallery({
  project,
  open,
  onClose,
  onApply,
  onLoadTour,
  tourLoading = false,
}: {
  /** پروژهٔ فعلی؛ پایهٔ پیش‌نمایشِ زندهٔ قالب‌ها (۲٫۶٫۰) */
  project: Project;
  open: boolean;
  onClose: () => void;
  onApply: (scenes: Scene[], preset: Preset) => void;
  onLoadTour?: () => void;
  tourLoading?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PresetCategory | 'all'>('all');
  const [reviewMode, setReviewMode] = useState(false);
  const [taste, setTaste] = useState<MotionTaste | 'all'>('all');
  /** قالبی که پیش‌نمایشش باز است (۲٫۶٫۰) — هیچ صحنه‌ای تا «درج کن» ساخته نمی‌شود */
  const [preview, setPreview] = useState<Preset | null>(null);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>(() =>
    typeof window === 'undefined' ? {} : readVerdicts(),
  );
  const [copied, setCopied] = useState(false);

  const setVerdict = (id: string, verdict: Verdict) => {
    setVerdicts((prev) => {
      const next = { ...prev, [id]: verdict };
      try {
        window.localStorage.setItem(VERDICT_KEY, JSON.stringify(next));
      } catch {
        /* حافظهٔ مرورگر بسته باشد؛ نتیجه فقط در همین نشست می‌ماند */
      }
      return next;
    });
    setCopied(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const list = useMemo(() => {
    const base = category === 'all' ? PRESETS : PRESETS.filter((preset) => preset.category === category);
    /**
     * صافیِ «سلیقه» (۲٫۵٫۰): هر نمونه به یکی از چهار گروهِ پوسته وصل است، پس
     * کاربر می‌تواند فقط «تیره» یا «لوکس» را ببیند و باقی را کنار بگذارد.
     */
    const byTaste = taste === 'all' ? base : base.filter((preset) => preset.taste === taste);
    return searchPresets(byTaste, query);
  }, [category, query, taste]);

  /** شمارشِ هر سلیقه برای برچسبِ چیپ‌ها */
  const tasteCounts = useMemo(() => {
    const base = PRESETS.filter((preset) => preset.category === 'motion');
    return MOTION_TASTES.map((item) => ({
      id: item,
      label: MOTION_TASTE_LABELS[item],
      count: base.filter((preset) => preset.taste === item).length,
    }));
  }, []);

  /** متنِ کوتاهِ نتیجه برای فرستادن به من: «01✓ 02✗ …» */
  const reviewText = useMemo(() => {
    const motion = PRESETS.filter((preset) => preset.category === 'motion');
    const parts = motion.map((preset, index) => {
      const num = toFa(String(index + 1).padStart(2, '0'));
      const verdict = verdicts[preset.id];
      const mark = verdict === 'ok' ? '✓' : verdict === 'bad' ? '✗' : '·';
      return `${num}${mark}`;
    });
    return `بررسیِ نمونه‌های موشن‌گرافیک: ${parts.join(' ')}`;
  }, [verdicts]);

  const savedCount = Object.keys(verdicts).length;

  if (!open) return null;

  return (
    <>
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="قالب‌های آماده"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>قالب‌های آماده</h2>
            <p>
              صحنه‌های قالب بعد از صحنه‌ی انتخاب‌شده درج می‌شوند و پروژه‌ی فعلی دست نمی‌خورد؛
              فقط «تور ۱۷ صحنه‌ای» کل پروژه را جایگزین می‌کند. دسته‌ی «موشن‌گرافیک» شانزده
              نمونه‌ی Pinterest است: هر کارت «ظاهر»، «کاربرد» و «امکانات ساخت» را نشان می‌دهد
              و نسبتِ تصویر را هم خودش روی مقصدِ همان نمونه می‌گذارد. هر کارت دکمهٔ
              «پیش‌نمایش» دارد: پیش از درج، همان صحنه‌ها را با همان پوسته و رنگ زنده
              می‌بینی و بعد تصمیم می‌گیری.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>
        <div className="modal-body preset-body">
          <div className="preset-toolbar">
            <input
              className="preset-search"
              type="search"
              placeholder="جست‌وجو در قالب‌ها…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="preset-cats">
              <button
                type="button"
                className={`preset-cat${category === 'all' ? ' is-active' : ''}`}
                onClick={() => setCategory('all')}
              >
                همه
              </button>
              {PRESET_CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`preset-cat${category === item ? ' is-active' : ''}`}
                  onClick={() => setCategory(item)}
                >
                  {PRESET_CATEGORY_LABELS[item]}
                </button>
              ))}
            </div>
            {category === 'motion' ? (
              <div className="preset-cats preset-tastes">
                <span className="preset-tastes-label">سلیقه</span>
                <button
                  type="button"
                  className={`preset-cat${taste === 'all' ? ' is-active' : ''}`}
                  onClick={() => setTaste('all')}
                >
                  همه
                </button>
                {tasteCounts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`preset-cat${taste === item.id ? ' is-active' : ''}`}
                    onClick={() => setTaste(item.id)}
                    title={`${item.count} نمونه`}
                  >
                    {item.label}
                    <span className="preset-cat-count">{toFa(item.count)}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              className={`preset-review-toggle${reviewMode ? ' is-active' : ''}`}
              onClick={() => {
                setReviewMode((prev) => !prev);
                if (!reviewMode) setCategory('motion');
              }}
              aria-pressed={reviewMode}
              title="هر نمونه را با ✔ یا ✖ علامت بزن؛ آخرش یک جملهٔ آماده می‌گیری که برایم بفرستی"
            >
              {reviewMode ? 'پایانِ بررسی' : 'بررسی نمونه‌ها'}
            </button>
          </div>

          {onLoadTour && (category === 'all' || category === 'report') ? (
            <button
              type="button"
              className="preset-card preset-card-tour"
              onClick={onLoadTour}
              disabled={tourLoading}
            >
              <span className="preset-icon kind-spatial">
                <SparkIcon size={18} />
              </span>
              <span className="preset-text">
                <span className="preset-name">
                  تور ۱۷ صحنه‌ای — همه‌ی امکانات
                  <span className="preset-badge">پیشنهادی</span>
                </span>
                <span className="preset-desc">
                  {tourLoading
                    ? 'در حال بارگذاری تور…'
                    : 'یک پروژه‌ی کامل با ۱۷ صحنه (نقشه، جدول، روزنامه، سازمانی، گفت‌وگو، شبکه‌ی سه‌بعدی و…) همراه نشانگر، حلقه، شبکه‌ی ضرب و زیرنویس رنگی؛ برای چک سریع همه‌ی امکانات'}
                </span>
                <span className="preset-meta">
                  <span>تور کامل</span>
                  <span className="preset-count">{toFa(17)} صحنه</span>
                </span>
              </span>
            </button>
          ) : null}

          {list.length ? (
            <div className="preset-grid">
              {list.map((preset) => {
                const isMotion = Boolean(preset.capabilities?.length);
                /** بدنهٔ کارت؛ در حالتِ بررسی، دکمه‌های ✔/✖ هم زیرش می‌آید */
                const body = (
                  <>
                    <span className={`preset-icon kind-${preset.kind}`}>
                      {preset.count > 1 ? <SparkIcon size={18} /> : <KindIcon kind={preset.kind} size={18} />}
                    </span>
                    <span className="preset-text">
                      <span className="preset-name">
                        {preset.name}
                        {preset.aspect && isMotion ? (
                          <span className="preset-badge preset-badge-soft">{aspectLabel(preset.aspect)}</span>
                        ) : null}
                        {preset.styleName ? (
                          <span className="preset-badge preset-badge-style" title="پوسته، رنگ و حسِ حرکتِ همین سبک با نمونه می‌آید">
                            {preset.styleName}
                          </span>
                        ) : null}
                        {preset.match === 'likely' ? (
                          <span className="preset-badge preset-badge-soft" title="از موضوعِ ویدیو حدس زده شده؛ با تأییدِ تو قطعی می‌شود">
                            پین: احتمالی
                          </span>
                        ) : null}
                      </span>
                      {isMotion ? (
                        <>
                          <span className="preset-desc">
                            <b className="preset-tag">ظاهر</b> {preset.look ?? preset.description}
                          </span>
                          <span className="preset-desc">
                            <b className="preset-tag">کاربرد</b> {preset.usage}
                          </span>
                          <span className="preset-chips">
                            {preset.capabilities?.map((item) => (
                              <span key={item} className="preset-chip">
                                {item}
                              </span>
                            ))}
                          </span>
                          {preset.needs?.length ? (
                            <span className="preset-desc preset-needs">
                              <b className="preset-tag">لازم است</b> {preset.needs.join(' · ')}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <span className="preset-desc">{preset.description}</span>
                      )}
                      {preset.swatches?.length ? (
                        <span className="preset-swatches" aria-hidden="true">
                          {preset.swatches.map((color) => (
                            <span key={color} className="preset-swatch" style={{ background: color }} />
                          ))}
                        </span>
                      ) : null}
                      <span className="preset-meta">
                        <span>{KIND_LABEL[preset.kind]}</span>
                        {preset.count > 1 ? (
                          <span className="preset-count">{toFa(preset.count)} صحنه</span>
                        ) : null}
                        {isMotion ? <span>موشن‌گرافیک</span> : null}
                        {preset.video ? (
                          <span className="preset-video" title={preset.source ? `${preset.sourceTitle ?? ''} ${preset.source}` : 'پین تأیید نشده'}>
                            ویدیو {preset.video.replace(/^\d+_/, '').replace(/\.mp4$/i, '').slice(0, 22)}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </>
                );

                /** حالتِ بررسی (۲٫۴٫۰): کارت قابلِ درج نیست، فقط ✔ یا ✖ */
                if (reviewMode && isMotion) {
                  const verdict = verdicts[preset.id];
                  return (
                    <div key={preset.id} className="preset-card-wrap">
                    <div
                      className={`preset-card preset-card-motion preset-card-review${
                        verdict === 'ok' ? ' is-ok' : verdict === 'bad' ? ' is-bad' : ''
                      }`}
                    >
                      {body}
                      <span className="preset-verdicts">
                        <button
                          type="button"
                          className={`preset-verdict is-ok${verdict === 'ok' ? ' is-active' : ''}`}
                          onClick={() => setVerdict(preset.id, 'ok')}
                          aria-pressed={verdict === 'ok'}
                        >
                          ✔ درست
                        </button>
                        <button
                          type="button"
                          className={`preset-verdict is-bad${verdict === 'bad' ? ' is-active' : ''}`}
                          onClick={() => setVerdict(preset.id, 'bad')}
                          aria-pressed={verdict === 'bad'}
                        >
                          ✖ غلط
                        </button>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="preset-card-preview"
                      onClick={() => setPreview(preset)}
                      title="پیش‌نمایش پیش از درج"
                    >
                      پیش‌نمایش
                    </button>
                    </div>
                  );
                }

                return (
                  <div key={preset.id} className="preset-card-wrap">
                  <button
                    type="button"
                    className={`preset-card${isMotion ? ' preset-card-motion' : ''}`}
                    onClick={() => onApply(preset.build(), preset)}
                    title={
                      preset.video
                        ? `${preset.sourceTitle ?? 'پین تأیید نشده'}${preset.source ? `\n${preset.source}` : ''}\n${preset.video}`
                        : undefined
                    }
                  >
                    {body}
                  </button>
                  <button
                    type="button"
                    className="preset-card-preview"
                    onClick={() => setPreview(preset)}
                    title="پیش‌نمایش پیش از درج"
                  >
                    پیش‌نمایش
                  </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="field-hint">قالبی با این عبارت پیدا نشد؛ دسته یا عبارت جست‌وجو را عوض کنید.</p>
          )}

          {reviewMode ? (
            <div className="preset-review-bar">
              <p className="preset-review-text">
                {savedCount
                  ? `${toFa(savedCount)} نمونه علامت خورد. روی «کپی نتیجه» بزن و همین را برایم بفرست.`
                  : 'روی هر نمونه یکی از دو دکمه را بزن: ✔ درست، ✖ غلط. لازم نیست همه را جواب بدهی.'}
              </p>
              <div className="preset-review-actions">
                <button
                  type="button"
                  className="preset-review-copy"
                  onClick={() => {
                    void navigator.clipboard?.writeText(reviewText).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    );
                  }}
                >
                  {copied ? 'کپی شد ✔' : 'کپی نتیجه'}
                </button>
                <button
                  type="button"
                  className="preset-review-reset"
                  onClick={() => {
                    setVerdicts({});
                    setCopied(false);
                    try {
                      window.localStorage.removeItem(VERDICT_KEY);
                    } catch {
                      /* بی‌اهمیت */
                    }
                  }}
                >
                  پاک‌کردن
                </button>
              </div>
              <code className="preset-review-code">{reviewText}</code>
            </div>
          ) : null}
        </div>
      </div>
    </div>
    {preview ? (
      <PresetPreview
        preset={preview}
        base={project}
        onClose={() => setPreview(null)}
        onInsert={() => {
          const picked = preview;
          setPreview(null);
          if (picked) onApply(picked.build(), picked);
        }}
      />
    ) : null}
    </>
  );
}
