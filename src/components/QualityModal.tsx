import type { QualityIssue, QualityReport } from '../lib/quality';
import { toFa } from '../lib/timeline';
import { CheckIcon, CloseIcon, NextIcon, WarningIcon } from './icons';

interface QualityModalProps {
  open: boolean;
  onClose: () => void;
  report: QualityReport;
  /** رفتن به صحنه‌ی مشکل‌دار؛ شماره ۰-پایه */
  onJump: (sceneIndex: number) => void;
}

const LEVEL_LABEL: Record<QualityIssue['level'], string> = {
  error: 'خطا',
  warn: 'هشدار',
  info: 'یادآوری',
};

const LEVEL_ORDER: Record<QualityIssue['level'], number> = { error: 0, warn: 1, info: 2 };

/** «۲ دقیقه و ۱۰ ثانیه» برای نمایش طول ارائه */
function durationLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (!minutes) return `${toFa(rest)} ثانیه`;
  if (!rest) return `${toFa(minutes)} دقیقه`;
  return `${toFa(minutes)} دقیقه و ${toFa(rest)} ثانیه`;
}

/** فهرست مشکلات پیش از خروجی، به‌ترتیب اهمیت و شماره‌ی صحنه */
export function QualityModal({ open, onClose, report, onJump }: QualityModalProps) {
  if (!open) return null;

  const issues = [...report.issues].sort((a, b) => {
    const level = LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level];
    if (level !== 0) return level;
    return (a.sceneIndex ?? -1) - (b.sceneIndex ?? -1);
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-narrow"
        role="dialog"
        aria-modal="true"
        aria-label="بررسی کیفیت ارائه"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>بررسی کیفیت ارائه</h2>
            <p>
              پیش از خروجی، متن‌های ناقص و چیزهایی که در فایل نهایی مشکل می‌سازند را ببینید.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body">
          <div className={`quality-score quality-score-${report.errors ? 'bad' : report.warnings ? 'warn' : 'good'}`}>
            <div className="quality-score-value">{toFa(Math.round(report.score))}</div>
            <div className="quality-score-body">
              <strong>
                {report.errors
                  ? `${toFa(report.errors)} خطا و ${toFa(report.warnings)} هشدار`
                  : report.warnings
                    ? `${toFa(report.warnings)} هشدار`
                    : report.notes
                      ? 'بدون خطا؛ فقط چند یادآوری'
                      : 'همه‌چیز مرتب است'}
              </strong>
              <span>
                {durationLabel(report.totalSeconds)} ارائه · {toFa(report.issues.length)} نکته
              </span>
            </div>
          </div>

          {issues.length === 0 ? (
            <div className="quality-empty">
              <CheckIcon size={20} />
              <p>هیچ مشکلی پیدا نشد؛ می‌توانید با خیال راحت خروجی بگیرید.</p>
            </div>
          ) : (
            <ul className="quality-list">
              {issues.map((issue) => (
                <li key={issue.id} className={`quality-row quality-${issue.level}`}>
                  <span className="quality-level">{LEVEL_LABEL[issue.level]}</span>
                  <div className="quality-text">
                    <strong>{issue.title}</strong>
                    <p>{issue.detail}</p>
                    {issue.sceneIndex !== null ? (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => onJump(issue.sceneIndex as number)}
                      >
                        <NextIcon size={13} />
                        رفتن به صحنه‌ی {toFa((issue.sceneIndex as number) + 1)}
                        {issue.sceneTitle ? ` — ${issue.sceneTitle}` : ''}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="export-note">
            <WarningIcon size={14} /> این بررسی فقط متن‌ها و تنظیم‌ها را می‌سنجد؛ کیفیت
            صدا و تصویر را باید در پخش یا خروجی ببینید.
          </p>
        </div>
      </div>
    </div>
  );
}
