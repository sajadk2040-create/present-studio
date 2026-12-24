/**
 * مودال ساخت کاور / تصویر شاخص — از ۱٫۷۰٫۰.
 *
 * پیش‌نمایش از همان تابعی می‌آید که فایل نهایی را می‌سازد (یک فریم واقعی از
 * صحنه + پرده + متن)، پس آنچه می‌بینید همان چیزی است که ذخیره می‌شود.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Project, SceneSpan } from '../types';
import type { ProvinceData } from '../lib/renderer';
import { coverSize, drawCoverInto, renderCover } from '../lib/exporter';
import {
  COVER_ASPECTS,
  coverFileName,
  COVER_LAYOUTS,
  DEFAULT_COVER,
  clampCoverTime,
  coverAspectLabel,
  coverText,
  normalizeCover,
  suggestCoverTime,
  type CoverLayout,
  type CoverStyle,
} from '../lib/cover';
import { formatClock, toFa } from '../lib/timeline';
import { CloseIcon, DownloadIcon } from './icons';
import { Field, Select, Slider, TextInput, Toggle } from './primitives';

interface CoverModalProps {
  open: boolean;
  onClose: () => void;
  project: Project;
  spans: SceneSpan[];
  provinces: ProvinceData | null;
  /** زمان جاری پخش؛ نقطه‌ی شروع پیشنهادی کاور */
  time: number;
  onToast: (message: string) => void;
}

export function CoverModal({ open, onClose, project, spans, provinces, time, onToast }: CoverModalProps) {
  const total = spans.length ? spans[spans.length - 1].end : 0;
  const [style, setStyle] = useState<CoverStyle>(() =>
    normalizeCover({ ...DEFAULT_COVER, time: suggestCoverTime(spans) }),
  );
  const [busy, setBusy] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tokenRef = useRef(0);

  const patch = useCallback((partial: Partial<CoverStyle>) => {
    setStyle((current) => normalizeCover({ ...current, ...partial }));
  }, []);

  /** هر تغییر، پیش‌نمایش را از نو می‌سازد؛ درخواست‌های قدیمی دور ریخته می‌شوند */
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const token = ++tokenRef.current;
    let alive = true;
    setBusy(true);
    drawCoverInto(canvas, project, spans, provinces, style)
      .then(() => {
        if (!alive || token !== tokenRef.current) return;
        setRenderError(null);
      })
      .catch(() => {
        if (!alive) return;
        setRenderError('پیش‌نمایش ساخته نشد؛ دوباره تلاش کنید.');
      })
      .finally(() => {
        if (alive && token === tokenRef.current) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [open, project, spans, provinces, style]);

  const text = useMemo(() => coverText(project, style), [project, style]);
  const size = useMemo(() => coverSize(style), [style]);

  if (!open) return null;

  const download = async () => {
    setBusy(true);
    try {
      const blob = await renderCover(project, spans, provinces, style);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = coverFileName(project, style);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      onToast('کاور ذخیره شد.');
    } catch {
      onToast('ساخت کاور ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="ساخت کاور"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>کاور و تصویر شاخص</h2>
            <p>یک فریم واقعی از ارائه، با پرده، عنوان و تاریخ — برای تصویر شاخص ویدیو و شبکه‌های اجتماعی.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body cover-body">
          <div className="cover-preview">
            <div className={`cover-frame cover-frame-${style.aspect}`}>
              <canvas ref={canvasRef} aria-label="پیش‌نمایش کاور" />
            </div>
            <p className="cover-meta">
              {coverAspectLabel(style.aspect)} · {toFa(size.width)}×{toFa(size.height)} · {formatClock(clampCoverTime(style.time, total))} از {formatClock(total)}
            </p>
            {renderError ? <p className="cover-error">{renderError}</p> : null}
            <button type="button" className="primary-btn cover-download" onClick={() => void download()} disabled={busy}>
              <DownloadIcon size={16} />
              {busy ? 'در حال ساخت…' : `ذخیره‌ی ${style.format === 'jpeg' ? 'JPEG' : 'PNG'}`}
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => patch({ time: suggestCoverTime(spans) })}
              title="زمان پیشنهادی: وسط اولین صحنه‌ی تصویری"
            >
              زمان پیشنهادی
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => patch({ ...DEFAULT_COVER, time: clampCoverTime(time, total) })}
            >
              بازنشانی تنظیم‌ها
            </button>
          </div>

          <div className="cover-controls">
            <div className="cover-row">
              <span className="cover-row-label">نسبت کاور</span>
              <div className="seg">
                {COVER_ASPECTS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`seg-btn${style.aspect === item.value ? ' is-active' : ''}`}
                    onClick={() => patch({ aspect: item.value })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cover-row">
              <span className="cover-row-label">چیدمان متن</span>
              <div className="seg">
                {COVER_LAYOUTS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`seg-btn${style.layout === item.value ? ' is-active' : ''}`}
                    onClick={() => patch({ layout: item.value as CoverLayout })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <Slider
              label="پرده‌ی تیره"
              value={Math.round(style.scrim * 100)}
              min={0}
              max={100}
              step={5}
              format={(value) => `${toFa(Math.round(value))}٪`}
              onChange={(value) => patch({ scrim: value / 100 })}
              hint="بیشتر = متن خواناتر روی فریم شلوغ"
            />
            <Slider
              label="زمان فریم"
              value={Math.round(clampCoverTime(style.time, total))}
              min={0}
              max={Math.max(1, Math.round(total))}
              step={1}
              format={(value) => formatClock(value)}
              onChange={(value) => patch({ time: value })}
              hint="از کدام لحظه‌ی ارائه عکس گرفته شود"
            />

            <Field label="عنوان روی کاور" hint="خالی = عنوان پروژه">
              <TextInput
                value={style.title}
                placeholder={project.title}
                onChange={(event) => patch({ title: event.target.value })}
              />
            </Field>
            <Field label="زیرعنوان" hint="خالی = زیرعنوان پروژه">
              <TextInput
                value={style.subtitle}
                placeholder={project.subtitle}
                onChange={(event) => patch({ subtitle: event.target.value })}
              />
            </Field>

            <div className="cover-toggles">
              <Toggle label="کیکر بالای عنوان" checked={style.showKicker} onChange={(showKicker) => patch({ showKicker })} />
              <Toggle label="تاریخ" checked={style.showDate} onChange={(showDate) => patch({ showDate })} />
              <Toggle label="نام برند" checked={style.showBrand} onChange={(showBrand) => patch({ showBrand })} />
            </div>

            <Field label="قالب فایل">
              <Select
                value={style.format}
                onChange={(event) => patch({ format: event.target.value === 'jpeg' ? 'jpeg' : 'png' })}
              >
                <option value="png">PNG — بدون افت کیفیت</option>
                <option value="jpeg">JPEG — حجم کمتر</option>
              </Select>
            </Field>

            <p className="cover-text-preview">
              روی کاور: <strong>{text.title}</strong>
              {text.subtitle ? ` — ${text.subtitle}` : ''}
              {text.date ? ` · ${text.date}` : ''}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
