import { useEffect, useMemo, useRef, useState } from 'react';
import type { TextField, TextTarget } from '../lib/textFields';

/**
 * ویرایشگرِ درجای متن روی بوم (۲٫۱٫۷).
 *
 * خواستهٔ کاربر: «با دوبار کلیک روی هر قسمت بتونیم متنش را تغییر بدیم». این
 * کارت روی همان المان می‌نشیند، فیلدهای همان بخش را نشان می‌دهد و هر حرفی که
 * تایپ شود همان لحظه در پروژه اعمال می‌شود (پس رندر هم بلافاصله عوض می‌شود).
 * `Enter` تمام می‌کند، `Esc` تغییرهای همین نشست را برمی‌گرداند.
 *
 * نکته: پدر، این کارت را با `key` می‌سازد (شناسهٔ بخش + جای کلیک)، پس هر
 * دوبار کلیکِ تازه یک نمونهٔ نوست و مقدارهای آغازین روی همان لحظه قفل می‌شوند.
 */
export interface TextEditorAnchor {
  /** درصد نسبت به قابِ بوم */
  left: number;
  top: number;
  width: number;
  height: number;
}

interface InlineTextEditorProps {
  target: TextTarget;
  focusKey: string;
  anchor: TextEditorAnchor;
  onChange: (field: TextField, value: string) => void;
  onClose: (reason: 'done' | 'cancel') => void;
}

const CARD_WIDTH = 27; // درصدِ عرضِ قاب

export function InlineTextEditor({
  target,
  focusKey,
  anchor,
  onChange,
  onClose,
}: InlineTextEditorProps) {
  /** مقدارِ آغازین، یک بار در زمانِ باز شدن — مبنای برگشت با Esc */
  const initial = useRef<Record<string, string>>(
    Object.fromEntries(target.fields.map((field) => [field.key, field.value])),
  );
  const [values, setValues] = useState<Record<string, string>>(initial.current);
  const firstRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const node = firstRef.current;
    if (!node) return;
    // بازکردنِ پنل نباید با اسکرولِ خودکارِ مرورگر، قابِ بوم را جابه‌جا کند.
    node.focus({ preventScroll: true });
    node.select();
  }, [focusKey]);

  const cancel = () => {
    target.fields.forEach((field) => {
      const before = initial.current[field.key] ?? '';
      if (before !== (values[field.key] ?? '')) onChange(field, before);
    });
    onClose('cancel');
  };

  /** Esc از هر جای صفحه (فوکوس ممکن است روی بوم بماند) */
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      cancelRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const commit = (field: TextField, raw: string) => {
    setValues((current) => ({ ...current, [field.key]: raw }));
    onChange(field, raw);
  };

  const center = anchor.left + anchor.width / 2;
  const left = Math.min(98 - CARD_WIDTH, Math.max(1, center - CARD_WIDTH / 2));
  const below = anchor.top + anchor.height;
  const placeAbove = below > 52;
  const style: React.CSSProperties = {
    left: `${left}%`,
    width: `${CARD_WIDTH}%`,
    top: `${placeAbove ? Math.max(1, anchor.top) : Math.min(96, below)}%`,
    transform: placeAbove ? 'translateY(-100%)' : 'none',
  };

  const focusIndex = Math.max(
    0,
    target.fields.findIndex((field) => field.key === focusKey),
  );

  return (
    <>
      {/* نشانگرِ همان بخش روی بوم */}
      <span
        className="stage-text-edit-ring"
        aria-hidden="true"
        style={{
          left: `${anchor.left}%`,
          top: `${anchor.top}%`,
          width: `${anchor.width}%`,
          height: `${anchor.height}%`,
        }}
      />
      <div
        className="stage-text-editor"
        style={style}
        role="dialog"
        aria-label={target.title}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            const isArea = (event.target as HTMLElement).tagName === 'TEXTAREA';
            if (isArea && !(event.ctrlKey || event.metaKey)) return;
            event.preventDefault();
            event.stopPropagation();
            onClose('done');
          }
        }}
      >
        <header className="stage-text-editor-head">
          <strong>{target.title}</strong>
          <button type="button" className="stage-text-editor-close" onClick={() => onClose('done')}>
            ✕
          </button>
        </header>
        <div className="stage-text-editor-fields">
          {target.fields.map((field) => {
            const focus = target.fields[focusIndex]?.key === field.key;
            const setRef = (node: HTMLInputElement | HTMLTextAreaElement | null) => {
              if (focus) firstRef.current = node;
            };
            return (
              <label className="stage-text-editor-field" key={field.key}>
                <span>{field.label}</span>
                {field.multiline ? (
                  <textarea
                    ref={setRef}
                    rows={2}
                    value={values[field.key] ?? ''}
                    placeholder={field.placeholder}
                    onChange={(event) => commit(field, event.target.value)}
                  />
                ) : (
                  <input
                    ref={setRef}
                    value={values[field.key] ?? ''}
                    placeholder={field.placeholder}
                    onChange={(event) => commit(field, event.target.value)}
                  />
                )}
              </label>
            );
          })}
        </div>
        <footer className="stage-text-editor-note">
          Enter ذخیره · Esc لغو — تغییرها همان لحظه روی بوم دیده می‌شوند
        </footer>
      </div>
    </>
  );
}
