import { useMemo, useState } from 'react';
import {
  qualityDurationLabel,
  sortedIssues,
  type QualityIssue,
  type QualityLevel,
  type QualityReport,
} from '../lib/quality';
import { toFa } from '../lib/timeline';
import { CheckIcon, CloseIcon, NextIcon, WarningIcon } from './icons';

interface QualityModalProps {
  open: boolean;
  onClose: () => void;
  report: QualityReport;
  /** رفتن به صحنه‌ی مشکل‌دار؛ شماره ۰-پایه */
  onJump: (sceneIndex: number) => void;
  /** رونوشت گزارش متنی در حافظه */
  onCopy: () => void;
}

const LEVEL_LABEL: Record<QualityIssue['level'], string> = {
  error: 'خطا',
  warn: 'هشدار',
  info: 'یادآوری',
};

type Filter = 'all' | QualityLevel;

/** فهرست مشکلات پیش از خروجی، به‌ترتیب اهمیت و شماره‌ی صحنه */
export function QualityModal({ open, onClose, report, onJump, onCopy }: QualityModalProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const issues = useMemo(() => sortedIssues(report), [report]);
  if (!open) return null;

  const counts: Record<QualityLevel, number> = {
    error: report.errors,
    warn: report.warnings,
    info: report.notes,
  };
  const chips: Array<{ key: Filter; label: string; count: number }> = [
    { key: 'all', label: 'همه', count: issues.length },
    { key: 'error', label: 'خطا', count: counts.error },
    { key: 'warn', label: 'هشدار', count: counts.warn },
    { key: 'info', label: 'یادآوری', count: counts.info },
  ];
  const shown = filter === 'all' ? issues : issues.filter((issue) => issue.level === filter);
  const sceneCount = new Set(issues.filter((issue) => issue.sceneIndex !== null).map((issue) => issue.sceneIndex)).size;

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
          <div className="quality-head-actions">
            <button
              type="button"
              className="link-btn"
              onClick={onCopy}
              disabled={!issues.length}
              title="گزارش را به‌صورت متن فارسی در حافظه کپی می‌کند"
            >
              رونوشت گزارش
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
              <CloseIcon size={18} />
            </button>
          </div>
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
                {qualityDurationLabel(report.totalSeconds)} ارائه · {toFa(report.issues.length)} نکته
                {sceneCount ? ` · ${toFa(sceneCount)} صحنه‌ی درگیر` : ''}
              </span>
              <div className="quality-meter" aria-hidden="true">
                {(['error', 'warn', 'info'] as QualityLevel[]).map((level) => (
                  <span
                    key={level}
                    className={`quality-meter-part quality-meter-${level}`}
                    style={{ flexGrow: Math.max(0.001, counts[level]) }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="quality-filters" role="tablist" aria-label="صافی سطح مشکلات">
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                role="tab"
                aria-selected={filter === chip.key}
                className={`quality-chip quality-chip-${chip.key}${filter === chip.key ? ' is-active' : ''}`}
                onClick={() => setFilter(chip.key)}
                disabled={chip.key !== 'all' && chip.count === 0}
              >
                {chip.label}
                <span className="quality-chip-count">{toFa(chip.count)}</span>
              </button>
            ))}
          </div>

          {issues.length === 0 ? (
            <div className="quality-empty">
              <CheckIcon size={20} />
              <p>هیچ مشکلی پیدا نشد؛ می‌توانید با خیال راحت خروجی بگیرید.</p>
            </div>
          ) : shown.length === 0 ? (
            <div className="quality-empty">
              <CheckIcon size={20} />
              <p>
                در سطح «{LEVEL_LABEL[filter as QualityLevel]}» نکته‌ای نیست؛ صافی «همه» را ببینید.
              </p>
            </div>
          ) : (
            <ul className="quality-list">
              {shown.map((issue) => (
                <li key={issue.id} className={`quality-row quality-${issue.level}`}>
                  <span className="quality-level">{LEVEL_LABEL[issue.level]}</span>
                  <div className="quality-text">
                    <strong>
                      {issue.title}
                      {issue.sceneIndex !== null ? (
                        <span className="quality-scene-chip">صحنه {toFa(issue.sceneIndex + 1)}</span>
                      ) : (
                        <span className="quality-scene-chip">کل ارائه</span>
                      )}
                    </strong>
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
            <WarningIcon size={14} /> این بررسی فقط متن‌ها، تنظیم‌ها، شبکه‌ی ضرب و
            رنگ‌های زیرنویس را می‌سنجد؛ کیفیت صدا و تصویر را باید در پخش یا خروجی ببینید.
          </p>
        </div>
      </div>
    </div>
  );
}
