import { useMemo, useRef, useState } from 'react';
import type { Project, SceneSpan } from '../types';
import type { ProvinceData } from '../lib/renderer';
import {
  autoUiScale,
  buildSrt,
  downloadBlob,
  pickVideoMime,
  recordPresentation,
  snapshotFrame,
} from '../lib/exporter';
import { faNumber, serializeProject, splitSentences, toFa } from '../lib/timeline';
import { routing } from '../lib/routing';
import {
  CameraIcon,
  CloseIcon,
  DownloadIcon,
  CropIcon,
  CoverIcon,
  FileIcon,
  ShareIcon,
  WarningIcon,
} from './icons';
import { Select } from './primitives';
import { ASPECTS, QUALITIES, normalizeAspect, sizeFor, type AspectId } from '../lib/aspect';
import {
  SOCIAL_EXPORTS,
  matchSocialPreset,
  socialAdvice,
  socialSizeLabel,
} from '../lib/socialExport';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: Project;
  spans: SceneSpan[];
  provinces: ProvinceData | null;
  time: number;
  onToast: (message: string) => void;
  /** تغییر نسبت تصویر خروجی (در پیش‌نمایش هم اعمال می‌شود) */
  onAspectChange: (aspect: AspectId) => void;
  /** باز کردن سازنده‌ی کاور */
  onOpenCover: () => void;
  /** اگر صدا با موتور مرورگر قابل ضبط نیست، با یک کلیک به مدل درون‌مرورگر برو */
  onUseLocalVoice?: () => void;
}

/** اندازه‌ی قاب برای هر گزینه، با نسبت فعلی پروژه */
function qualityLabel(short: number, aspect: AspectId): string {
  const size = sizeFor(aspect, short);
  return `${toFa(size.width)}×${toFa(size.height)}`;
}

/**
 * اندازه‌ی لایه‌ی خواندنی (متن، کارت‌ها، زیرنویس) در خروجی.
 * `auto` برای خروجی‌های بالاتر از Full HD کمی درشت‌تر می‌کند تا روی
 * تلویزیون/نمایشگر بزرگ خوانا بماند. `1` یعنی هم‌اندازه‌ی پیش‌نمایش.
 */
const UI_SCALES = [
  { label: 'خودکار (پیشنهاد)', value: 'auto' },
  { label: 'هم‌اندازه‌ی پیش‌نمایش', value: '1' },
  { label: 'کمی درشت‌تر (+۷٪)', value: '1.07' },
  { label: 'درشت‌تر (+۱۲٪)', value: '1.12' },
];

function safeName(title: string): string {
  return (title || 'presentation').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
}

export function ExportModal({
  open,
  onClose,
  project,
  spans,
  provinces,
  time,
  onToast,
  onAspectChange,
  onOpenCover,
  onUseLocalVoice,
}: ExportModalProps) {
  const [shortSide, setShortSide] = useState(1080);
  const [fps, setFps] = useState(30);
  const [uiScaleChoice, setUiScaleChoice] = useState<string>('auto');
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const mime = useMemo(() => pickVideoMime(), []);
  const total = spans.length ? spans[spans.length - 1].end : 0;
  const aspect = normalizeAspect(project.aspect);
  const output = sizeFor(aspect, shortSide);
  const outHeight = output.height;
  const uiScale =
    uiScaleChoice === 'auto' ? autoUiScale(outHeight) : Number(uiScaleChoice);
  const sentences = useMemo(
    () => spans.reduce((sum, span) => sum + splitSentences(span.scene.narration).length, 0),
    [spans],
  );
  /** چند صحنه کلیپ، صدای ویدیو دارند که باید میکس شود */
  const clipAudioCount = useMemo(
    () =>
      spans.filter((span) => {
        if (span.scene.kind !== 'clip') return false;
        const clip = span.scene.clip;
        return (
          clip.audio &&
          Boolean(clip.mediaId) &&
          (project.media ?? []).some((item) => item.id === clip.mediaId && item.kind === 'video')
        );
      }).length,
    [spans, project.media],
  );

  if (!open) return null;

  const startRecording = async () => {
    if (!mime) {
      setError('مرورگر شما ضبط ویدیو را پشتیبانی نمی‌کند. از کروم یا فایرفاکس به‌روز استفاده کنید.');
      return;
    }
    cancelRef.current = false;
    setRecording(true);
    setError(null);
    setProgress(0);
    try {
      // اول مطمئن می‌شویم مسیرهای واقعی روی نقشه آماده‌اند
      await routing.preload(project.scenes.filter((scene) => scene.kind === 'map').map((scene) => scene.map));
      if (cancelRef.current) return;
      const blob = await recordPresentation({
        project,
        spans,
        provinces,
        width: output.width,
        height: output.height,
        fps,
        uiScale,
        cancelled: () => cancelRef.current,
        onProgress: (ratio, seconds) => {
          setProgress(ratio);
          setElapsed(seconds);
        },
      });
      if (cancelRef.current) {
        onToast('ضبط ویدیو لغو شد.');
      } else if (blob.size > 0) {
        downloadBlob(
          blob,
          `${safeName(project.title)}-${fps}fps.${mime.includes('mp4') ? 'mp4' : 'webm'}`,
        );
        onToast('ویدیو ساخته شد و دانلود شد.');
      } else {
        setError('فایل ویدیو خالی شد؛ دوباره تلاش کنید.');
      }
    } catch (recordError) {
      setError(
        recordError instanceof Error ? recordError.message : 'ساخت ویدیو ناموفق بود.',
      );
    } finally {
      setRecording(false);
      setProgress(0);
      setElapsed(0);
    }
  };

  const captureSnapshot = async () => {
    try {
      await routing.preload(
        project.scenes.filter((scene) => scene.kind === 'map').map((scene) => scene.map),
        6000,
      );
      const blob = await snapshotFrame(
        project,
        spans,
        provinces,
        time,
        1920,
        uiScale,
        sizeFor(aspect, 1080),
      );
      downloadBlob(blob, `${safeName(project.title)}-frame.png`);
      onToast('تصویر صحنه ذخیره شد.');
    } catch {
      onToast('ساخت تصویر ناموفق بود.');
    }
  };

  const exportSrt = () => {
    const srt = buildSrt(spans);
    if (!srt.trim()) {
      onToast('هیچ متن نریشنی برای ساخت زیرنویس وجود ندارد.');
      return;
    }
    downloadBlob(
      new Blob([srt], { type: 'text/plain;charset=utf-8' }),
      `${safeName(project.title)}.srt`,
    );
    onToast('فایل زیرنویس ساخته شد.');
  };

  return (
    <div className="modal-backdrop" onClick={recording ? undefined : onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="خروجی گرفتن"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>خروجی گرفتن</h2>
            <p>ویدیو، تصویر، زیرنویس یا فایل پروژه</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={recording}
            aria-label="بستن"
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body">
          <section className="export-section">
            <div className="export-section-head">
              <ShareIcon size={18} />
              <div>
                <h3>پریست شبکه‌های اجتماعی</h3>
                <p>
                  یک کلیک: نسبت تصویر و اندازه‌ی خروجی همان مقصد ست می‌شود؛ یادداشت هر
                  شبکه محدودیت واقعی همان‌جا را می‌گوید.
                </p>
              </div>
            </div>
            <div className="social-presets">
              {SOCIAL_EXPORTS.map((preset) => {
                const active = matchSocialPreset(aspect, shortSide)?.id === preset.id;
                const sizeLabel = socialSizeLabel(preset)
                  .split('×')
                  .map((part) => toFa(part))
                  .join('×');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`social-preset${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onAspectChange(preset.aspect);
                      setShortSide(preset.short);
                      onToast(`${preset.name} — ${sizeLabel}`);
                    }}
                    aria-pressed={active}
                    title={socialAdvice(preset, total)}
                  >
                    <span className="social-preset-name">{preset.name}</span>
                    <span className="social-preset-size">{sizeLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="export-note">
              سقف معمول مدت ویدیو در این مقصدها رعایت نشود، پلتفرم خودش آن را می‌برد یا
              کوتاه می‌کند؛ پیش از خروجی، مدت ارائه را با همین پریست بسنجید.
            </p>
          </section>

          <section className="export-section">
            <div className="export-section-head">
              <CropIcon size={18} />
              <div>
                <h3>قاب (نسبت تصویر)</h3>
                <p>
                  از ۲٫۰٫۵۷ انتخابِ «قاب» همین‌جاست (بالای کادرِ نمایش برداشته شد)؛
                  همین قاب در پیش‌نمایش هم دیده می‌شود و ویدیو و تصویر با همین نسبت
                  ساخته می‌شوند.
                </p>
              </div>
            </div>
            <div className="aspect-row">
              {ASPECTS.map((item) => {
                const active = item.id === aspect;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`aspect-card${active ? ' is-active' : ''}`}
                    onClick={() => onAspectChange(item.id)}
                    aria-pressed={active}
                    title={item.note}
                  >
                    <span className="aspect-shape" data-aspect={item.id} />
                    <strong>{item.label}</strong>
                    <span>{item.note}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="export-section">
            <div className="export-section-head">
              <CameraIcon size={18} />
              <div>
                <h3>ویدیو (WebM)</h3>
                <p>
                  کل ارائه از ابتدا تا انتها با همان کیفیت تضمین‌شده ضبط می‌شود؛
                  مدت ضبط برابر مدت ارائه است ({toFa(Math.round(total))} ثانیه).
                </p>
              </div>
            </div>

            <div className="export-controls">
              <label className="mini-field">
                <span>کیفیت</span>
                <Select
                  value={shortSide}
                  onChange={(event) => setShortSide(Number(event.target.value))}
                >
                  {QUALITIES.map((item) => (
                    <option key={item.short} value={item.short}>
                      {item.label} — {qualityLabel(item.short, aspect)}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="mini-field">
                <span>اندازه‌ی متن و کارت‌ها</span>
                <Select
                  value={uiScaleChoice}
                  onChange={(event) => setUiScaleChoice(event.target.value)}
                >
                  {UI_SCALES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="mini-field">
                <span>نرخ فریم</span>
                <Select value={fps} onChange={(event) => setFps(Number(event.target.value))}>
                  <option value={24}>۲۴ fps</option>
                  <option value={30}>۳۰ fps</option>
                  <option value={60}>۶۰ fps</option>
                </Select>
              </label>
              <button
                type="button"
                className="primary-btn"
                onClick={startRecording}
                disabled={recording || !mime}
              >
                <DownloadIcon size={16} />
                {recording ? 'در حال ضبط…' : 'ساخت ویدیو'}
              </button>
            </div>

            {recording ? (
              <div className="progress-block">
                <div className="progress-bar">
                  <span style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <div className="progress-meta">
                  <span>{toFa(Math.round(progress * 100))}٪</span>
                  <span>
                    {toFa(elapsed.toFixed(0))} / {toFa(Math.round(total))} ثانیه
                  </span>
                  <button
                    type="button"
                    className="link-btn danger"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                  >
                    لغو
                  </button>
                </div>
              </div>
            ) : null}

            {!mime ? (
              <p className="inline-warning">
                <WarningIcon size={15} /> ضبط ویدیو در این مرورگر پشتیبانی نمی‌شود.
              </p>
            ) : null}
            {error ? (
              <p className="inline-warning">
                <WarningIcon size={15} /> {error}
              </p>
            ) : null}

            <p className="export-note">
              «اندازه‌ی متن و کارت‌ها» فقط لایه‌ی خواندنی (سرصفحه، کارت‌های توقف،
              کارت اطلاعات مسیر و نوار زیرنویس) را بزرگ‌تر می‌کند و نقشه دست‌نخورده
              می‌ماند؛ در {toFa(output.width)}×{toFa(output.height)} اکنون{' '}
              {toFa(Math.round(uiScale * 100))}٪ اندازه‌ی پیش‌نمایش است.
            </p>
            <p className="export-note">
              {project.narration.engine === 'local' && project.narration.enabled
                ? 'نریشن با مدل عصبیِ درون مرورگر ساخته و روی ویدیو میکس می‌شود؛ نه سروری لازم است نه اینترنتی. ساخت قطعه‌ها چند ثانیه طول می‌کشد.'
                : project.narration.engine === 'server' && project.narration.enabled
                  ? 'نریشن Chatterbox پیش از ضبط ساخته و روی ویدیو میکس می‌شود؛ فایل خروجی صدا دارد. آماده‌سازی اولیه چند ثانیه طول می‌کشد.'
                  : 'صدای نریشن توسط موتور گفتار مرورگر پخش می‌شود و مرورگر اجازه‌ی ضبطش را نمی‌دهد؛ ویدیو در این حالت فقط صدای کلیپ‌ها را دارد. برای صداگذاری کامل، نریشن را به مدل درون‌مرورگر یا سرور تغییر دهید.'}
            </p>
            {clipAudioCount > 0 ? (
              <p className="export-note">
                صدای خودِ {toFa(clipAudioCount)}{' '}
                {clipAudioCount === 1 ? 'کلیپ' : 'کلیپ'} (با آفست همان صحنه) روی ویدیو میکس
                می‌شود؛ لازم نیست کاری بکنید.
              </p>
            ) : null}
            {project.narration.engine === 'browser' &&
            project.narration.enabled &&
            onUseLocalVoice ? (
              <button
                type="button"
                className="soft-btn"
                onClick={onUseLocalVoice}
              >
                صداگذاری با مدل درون‌مرورگر (تا خروجی صدا داشته باشد)
              </button>
            ) : null}
          </section>

          <section className="export-section">
            <div className="export-section-head">
              <DownloadIcon size={18} />
              <div>
                <h3>فایل‌های دیگر</h3>
                <p>تصویر صحنه، زیرنویس نریشن و فایل قابل ویرایش پروژه</p>
              </div>
            </div>
            <div className="export-grid">
              <button type="button" className="export-tile" onClick={captureSnapshot}>
                <CameraIcon size={20} />
                <strong>تصویر PNG</strong>
                <span>فریم جاری — {qualityLabel(1080, aspect)}</span>
              </button>
              <button type="button" className="export-tile" onClick={onOpenCover}>
                <CoverIcon size={20} />
                <strong>کاور</strong>
                <span>تصویر شاخص با عنوان و تاریخ</span>
              </button>
              <button type="button" className="export-tile" onClick={exportSrt}>
                <FileIcon size={20} />
                <strong>زیرنویس SRT</strong>
                <span>
                  {sentences
                    ? `${toFa(sentences)} جمله با زمان‌بندی`
                    : 'نریشنی برای زیرنویس ندارید'}
                </span>
              </button>
              <button
                type="button"
                className="export-tile"
                onClick={() => {
                  downloadBlob(
                    new Blob([serializeProject(project, 2)], {
                      type: 'application/json;charset=utf-8',
                    }),
                    `${safeName(project.title)}.json`,
                  );
                  onToast('فایل پروژه ذخیره شد.');
                }}
              >
                <FileIcon size={20} />
                <strong>پروژه JSON</strong>
                <span>برای پشتیبان‌گیری یا ویرایش</span>
              </button>
            </div>
          </section>

          <footer className="modal-foot">
            <span>مدت کل ارائه: {toFa(Math.round(total))} ثانیه</span>
            <span>{faNumber(spans.length)} صحنه</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
