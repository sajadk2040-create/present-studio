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
import { toFa } from '../lib/timeline';
import { ASPECTS } from '../lib/aspect';
import type { Scene } from '../types';

/** برچسبِ نسبتِ تصویرِ پیشنهادیِ نمونه (۲٫۲٫۰) */
const aspectLabel = (id?: string) => ASPECTS.find((item) => item.id === id)?.label ?? '';

/**
 * گالری قالب‌های آماده: جست‌وجو و دسته‌بندی، بعد درج با یک کلیک.
 *
 * همه‌ی قالب‌ها فقط صحنه می‌سازند و پروژه‌ی فعلی دست‌نخورده می‌ماند؛ تنها
 * استثنا «تور ۱۷ صحنه‌ای» است (از ۱٫۹۲٫۰) که یک پروژه‌ی کامل با نشانگر،
 * حلقه، شبکه‌ی ضرب و زیرنویس رنگی را جایگزین می‌کند تا همه‌ی امکانات یک‌جا
 * چک شوند.
 */
export function PresetGallery({
  open,
  onClose,
  onApply,
  onLoadTour,
  tourLoading = false,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (scenes: Scene[], preset: Preset) => void;
  onLoadTour?: () => void;
  tourLoading?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PresetCategory | 'all'>('all');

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
    return searchPresets(base, query);
  }, [category, query]);

  if (!open) return null;

  return (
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
              و نسبتِ تصویر را هم خودش روی مقصدِ همان نمونه می‌گذارد.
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
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-card${isMotion ? ' preset-card-motion' : ''}`}
                    onClick={() => onApply(preset.build(), preset)}
                    disabled={preset.unavailable}
                    title={
                      preset.unavailable
                        ? 'این لینک به صفحه‌ی ایده‌ها می‌رسد و محتوایی ندارد؛ لینکِ درست را بفرست.'
                        : preset.video
                          ? `${preset.sourceTitle ?? 'پین تأیید نشده'}${preset.source ? `\n${preset.source}` : ''}\n${preset.video}`
                          : undefined
                    }
                  >
                    <span className={`preset-icon kind-${preset.kind}`}>
                      {preset.count > 1 ? <SparkIcon size={18} /> : <KindIcon kind={preset.kind} size={18} />}
                    </span>
                    <span className="preset-text">
                      <span className="preset-name">
                        {preset.name}
                        {preset.aspect && isMotion ? (
                          <span className="preset-badge preset-badge-soft">{aspectLabel(preset.aspect)}</span>
                        ) : null}
                        {preset.unavailable ? <span className="preset-badge">باز نشد</span> : null}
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
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="field-hint">قالبی با این عبارت پیدا نشد؛ دسته یا عبارت جست‌وجو را عوض کنید.</p>
          )}
        </div>
      </div>
    </div>
  );
}
