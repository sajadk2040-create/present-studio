import { useCallback, useMemo, useState } from 'react';
import type { Scene } from '../types';
import { toFa } from '../lib/timeline';
import {
  IMPORT_MODE_LABELS,
  buildScenesFromPages,
  countWords,
  pagePreview,
  parseDocx,
  parsePlainText,
  withFreshIds,
  type ImportMode,
  type TextPage,
} from '../lib/textImport';
import { CloseIcon, FileIcon, SparkIcon } from './icons';

interface ImportTextModalProps {
  open: boolean;
  onClose: () => void;
  /** صحنه‌های آماده‌شده به برنامه اضافه می‌شوند */
  onImport: (scenes: Scene[]) => void;
}

const MAX_STATS = 4;

/** برچسب کوتاه نوع صحنه‌هایی که از یک صفحه ساخته می‌شود */
const KIND_BADGE: Record<string, string> = {
  title: 'عنوان',
  bullets: 'فهرست',
  stats: 'شاخص',
  quote: 'نقل‌قول',
};

function badgeFor(page: TextPage, mode: ImportMode): string {
  const scenes = buildScenesFromPages([page], { mode });
  const kinds = Array.from(new Set(scenes.map((scene) => scene.kind)));
  return kinds.map((kind) => KIND_BADGE[kind] ?? kind).join(' + ') || '—';
}

/**
 * پنجره‌ی «افزودن از متن»: پیست از کلیپ‌بورد، فایل متنی و فایل ورد.
 * صفحه‌ها را نشان می‌دهد تا کاربر انتخاب کند کدام‌ها وارد شوند.
 */
export function ImportTextModal({ open, onClose, onImport }: ImportTextModalProps) {
  const [draft, setDraft] = useState('');
  const [pages, setPages] = useState<TextPage[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<ImportMode>('auto');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = useCallback(() => {
    setDraft('');
    setPages([]);
    setSelected(new Set());
    setMode('auto');
    setFileName('');
    setError('');
  }, []);

  const applyPages = useCallback((next: TextPage[], source: string) => {
    setPages(next);
    setSelected(new Set(next.map((page) => page.id)));
    setFileName(source);
    setError(next.length ? '' : 'متنی برای ساختن صحنه پیدا نشد.');
  }, []);

  const parseDraft = useCallback(
    (value: string) => {
      setDraft(value);
      if (!value.trim()) {
        setPages([]);
        setSelected(new Set());
        setFileName('');
        setError('');
        return;
      }
      applyPages(parsePlainText(value), '');
    },
    [applyPages],
  );

  const handleFile = useCallback(
    async (file: File) => {
      setBusy(true);
      setError('');
      try {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.docx')) {
          const buffer = new Uint8Array(await file.arrayBuffer());
          applyPages(parseDocx(buffer), file.name);
        } else if (lower.endsWith('.doc')) {
          setError('فایل‌های قدیمی word (.doc) پشتیبانی نمی‌شوند؛ در ورد «Save As» و فرمت docx را انتخاب کنید.');
          setPages([]);
        } else {
          const text = await file.text();
          applyPages(parsePlainText(text), file.name);
        }
      } catch (problem) {
        setPages([]);
        setError((problem as Error).message || 'خواندن فایل ناموفق بود.');
      } finally {
        setBusy(false);
      }
    },
    [applyPages],
  );

  const pasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setError('کلیپ‌بورد خالی است. متن را کپی کنید یا همین‌جا Ctrl+V بزنید.');
        return;
      }
      parseDraft(`${draft ? `${draft}\n\n` : ''}${text}`);
    } catch {
      setError('مرورگر اجازه‌ی خواندن کلیپ‌بورد نداد؛ در کادر متن Ctrl+V بزنید.');
    }
  }, [draft, parseDraft]);

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = pages.length > 0 && selected.size === pages.length;
  const chosenPages = useMemo(() => pages.filter((page) => selected.has(page.id)), [pages, selected]);
  const scenes = useMemo(
    () => withFreshIds(buildScenesFromPages(chosenPages, { mode, maxStats: MAX_STATS })),
    [chosenPages, mode],
  );
  const words = useMemo(() => chosenPages.reduce((sum, page) => sum + page.words, 0), [chosenPages]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="افزودن صحنه از متن، ورد یا پیست"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>
              <SparkIcon size={16} /> افزودن از متن
            </h2>
            <p>
              متن را از هر جا کپی و این‌جا بچسبانید، یا فایل txt / md / docx را باز کنید؛ برنامه
              خودش صحنه‌های عنوان، فهرست، شاخص و نقل‌قول را می‌سازد.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="modal-body">
          <div className="import-source-row">
            <button type="button" className="soft-btn" onClick={pasteFromClipboard}>
              چسباندن از کلیپ‌بورد
            </button>
            <label className="soft-btn import-file">
              <FileIcon size={14} /> انتخاب فایل متن یا ورد
              <input
                type="file"
                accept=".txt,.md,.markdown,.docx,text/plain,text/markdown"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void handleFile(file);
                }}
              />
            </label>
            {fileName ? <span className="import-file-name">{fileName}</span> : null}
            {busy ? <span className="import-file-name">در حال خواندن…</span> : null}
          </div>

          <textarea
            className="import-textarea"
            value={draft}
            onChange={(event) => parseDraft(event.target.value)}
            placeholder="متن گزارش، نامه یا فصل کتاب را این‌جا بچسبانید…"
            spellCheck={false}
            rows={6}
          />

          {error ? <p className="import-error">{error}</p> : null}

          {pages.length ? (
            <>
              <div className="import-toolbar">
                <span>
                  {toFa(pages.length)} بخش شناسایی شد
                  {chosenPages.length !== pages.length ? ` · ${toFa(chosenPages.length)} انتخاب‌شده` : ''}
                </span>
                <div className="import-toolbar-actions">
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() =>
                      setSelected(allSelected ? new Set() : new Set(pages.map((page) => page.id)))
                    }
                  >
                    {allSelected ? 'هیچ‌کدام' : 'همه'}
                  </button>
                  <select
                    className="import-select"
                    value={mode}
                    onChange={(event) => setMode(event.target.value as ImportMode)}
                    aria-label="قالب صحنه‌ها"
                  >
                    {(Object.keys(IMPORT_MODE_LABELS) as ImportMode[]).map((key) => (
                      <option key={key} value={key}>
                        {IMPORT_MODE_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="import-pages">
                {pages.map((page) => {
                  const active = selected.has(page.id);
                  return (
                    <label key={page.id} className={`import-page${active ? '' : ' is-off'}`}>
                      <input type="checkbox" checked={active} onChange={() => toggle(page.id)} />
                      <div className="import-page-body">
                        <div className="import-page-head">
                          <strong>{page.heading || `بخش ${toFa(page.index)}`}</strong>
                          <span className="import-badge">{badgeFor(page, mode)}</span>
                          <span className="import-words">{toFa(page.words)} واژه</span>
                        </div>
                        <p>{pagePreview(page)}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>

        <footer className="modal-foot import-foot">
          <span>
            {chosenPages.length
              ? `${toFa(chosenPages.length)} بخش · ${toFa(words)} واژه · ${toFa(scenes.length)} صحنه`
              : 'هنوز متنی وارد نشده'}
            {draft ? ` · خود متن: ${toFa(countWords(draft))} واژه` : ''}
          </span>
          <div className="import-foot-actions">
            <button type="button" className="soft-btn" onClick={reset}>
              پاک کردن
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={!scenes.length}
              onClick={() => {
                onImport(scenes);
                reset();
                onClose();
              }}
            >
              افزودن {toFa(scenes.length)} صحنه
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
