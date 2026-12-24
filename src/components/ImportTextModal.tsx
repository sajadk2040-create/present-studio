import { useCallback, useMemo, useRef, useState } from 'react';
import type { MediaItem, Scene } from '../types';
import { DEFAULT_SCENE_TEMPLATES, toFa } from '../lib/timeline';
import { newMediaId } from '../lib/media';
import { readPdfPages } from '../lib/pdfImport';
import {
  IMPORT_MODE_LABELS,
  buildScenesFromPages,
  countWords,
  looksLikeHeading,
  pagePreview,
  parseDocx,
  parsePlainText,
  splitSentences,
  tidyText,
  withFreshIds,
  type ImportMode,
  type TextPage,
} from '../lib/textImport';
import { CloseIcon, FileIcon, SparkIcon } from './icons';

interface ImportTextModalProps {
  open: boolean;
  onClose: () => void;
  /** صحنه‌های آماده‌شده (و تصویرهای PDF) به برنامه اضافه می‌شوند */
  onImport: (scenes: Scene[], media: MediaItem[]) => void;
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
  const [withPageImages, setWithPageImages] = useState(true);
  /** بایت‌های PDF برای ساخت تصویر صفحه‌ها هنگام افزودن */
  const pdfBytes = useRef<Uint8Array | null>(null);

  const reset = useCallback(() => {
    setDraft('');
    setPages([]);
    setSelected(new Set());
    setMode('auto');
    setFileName('');
    setError('');
    setWithPageImages(true);
    pdfBytes.current = null;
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
      pdfBytes.current = null;
      applyPages(parsePlainText(value), '');
    },
    [applyPages],
  );

  const handlePdf = useCallback(
    async (file: File) => {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const result = await readPdfPages(buffer, { images: false });
      const mapped: TextPage[] = result.map((page) => {
        const raw = tidyText(page.text);
        const [firstLine = '', ...rest] = raw.split('\n');
        // خط اول کوتاه و بی‌نقطه، تیتر صفحه حساب می‌شود
        const heading = looksLikeHeading(firstLine) ? firstLine.trim() : '';
        const body = heading ? rest.join('\n').trim() : raw;
        return {
          id: `page-${page.index}`,
          index: page.index,
          heading,
          text: body,
          words: countWords(`${heading} ${body}`),
        };
      });
      pdfBytes.current = buffer;
      if (!mapped.some((page) => page.text.trim())) {
        setPages([]);
        setSelected(new Set());
        setFileName(file.name);
        setError(
          'متنی در این PDF پیدا نشد؛ احتمالاً اسکن‌شده است. تصویر صفحه‌ها را می‌توانید همین‌جا اضافه کنید یا PDF را با متن دوباره بسازید.',
        );
        return;
      }
      applyPages(mapped, file.name);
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
          pdfBytes.current = null;
          const buffer = new Uint8Array(await file.arrayBuffer());
          applyPages(parseDocx(buffer), file.name);
        } else if (lower.endsWith('.doc')) {
          pdfBytes.current = null;
          setError('فایل‌های قدیمی word (.doc) پشتیبانی نمی‌شوند؛ در ورد «Save As» و فرمت docx را انتخاب کنید.');
          setPages([]);
        } else if (lower.endsWith('.pdf')) {
          await handlePdf(file);
        } else {
          pdfBytes.current = null;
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
    [applyPages, handlePdf],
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

  /**
   * افزودن نهایی. اگر PDF با تصویر خواسته شده باشد، اول تصویر صفحه‌ها ساخته
   * می‌شود و هر صفحه یک صحنه‌ی هایلایت هم می‌گیرد تا گزارش «تصویری» بماند.
   */
  const confirmImport = useCallback(async () => {
    if (!scenes.length) return;
    let pageImages: Record<number, string> = {};
    if (pdfBytes.current && withPageImages && chosenPages.length) {
      setBusy(true);
      try {
        const maxIndex = Math.max(...chosenPages.map((page) => page.index));
        const rendered = await readPdfPages(pdfBytes.current, { images: true, maxPages: maxIndex });
        pageImages = rendered.reduce<Record<number, string>>((acc, page) => {
          if (page.image) acc[page.index] = page.image;
          return acc;
        }, {});
      } catch {
        setError('ساخت تصویر صفحه‌های PDF ناموفق بود؛ صحنه‌های متنی اضافه می‌شوند.');
      } finally {
        setBusy(false);
      }
    }

    const media: MediaItem[] = [];
    const out: Scene[] = [];
    for (const page of chosenPages) {
      out.push(...buildScenesFromPages([page], { mode, maxStats: MAX_STATS }));
      const image = pageImages[page.index];
      if (!image) continue;
      const template = DEFAULT_SCENE_TEMPLATES.highlight();
      const item: MediaItem = {
        id: newMediaId(),
        name: page.heading || `صفحه‌ی ${toFa(page.index)}`,
        src: image,
      };
      media.push(item);
      const firstSentence = splitSentences(page.text)[0] ?? page.heading;
      out.push({
        ...template,
        title: page.heading || `صفحه‌ی ${toFa(page.index)}`,
        subtitle: '',
        highlight: {
          ...template.highlight,
          text: firstSentence.slice(0, 220),
          phrase: '',
          mediaId: item.id,
          motion: 'zoom-in',
          tilt: 0.12,
          intensity: 0.6,
        },
      } as Scene);
    }

    onImport(withFreshIds(out), media);
    reset();
    onClose();
  }, [chosenPages, mode, onClose, onImport, reset, scenes.length, withPageImages]);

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
              متن را از هر جا کپی و این‌جا بچسبانید، یا فایل txt / md / docx / pdf را باز کنید؛
              برنامه خودش صحنه‌های عنوان، فهرست، شاخص و نقل‌قول را می‌سازد.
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
              <FileIcon size={14} /> انتخاب فایل متن، ورد یا PDF
              <input
                type="file"
                accept=".txt,.md,.markdown,.doc,.docx,.pdf,text/plain,text/markdown,application/pdf"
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
                  {pdfBytes.current ? (
                    <label className="import-toggle">
                      <input
                        type="checkbox"
                        checked={withPageImages}
                        onChange={(event) => setWithPageImages(event.target.checked)}
                      />
                      تصویر صفحه‌ها هم اضافه شود
                    </label>
                  ) : null}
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
              disabled={!scenes.length || busy}
              onClick={() => void confirmImport()}
            >
              {busy ? 'در حال آماده‌سازی…' : `افزودن ${toFa(scenes.length)} صحنه`}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
