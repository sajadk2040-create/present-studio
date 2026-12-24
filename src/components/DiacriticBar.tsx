import { type RefObject } from 'react';
import { DIACRITIC_KEYS, diacritize, hasDiacritics, stripDiacritics } from 'fa-tts';

/** حرکت‌های ممکن پس از یک حرف؛ برای جایگزینی حرکت قبلی به‌جای انباشتن */
const MARKS = new Set(DIACRITIC_KEYS.map((key) => key.mark));

interface DiacriticBarProps {
  /** متن فعلی کادر */
  value: string;
  /** جایگزینی متن کادر */
  onChange: (next: string) => void;
  /** کادر متنی که مکان‌نما از آن خوانده/تنظیم می‌شود */
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  /** واژگان تلفظ برای اعراب‌گذاری خودکار */
  lexicon?: Record<string, string>;
  /** کسره‌ی اضافه در اعراب‌گذاری خودکار */
  ezafe?: boolean;
  /**
   * سکونِ پایانی در اعراب‌گذاری خودکار (۲٫۱٫۱۸) — همان تنظیمی که موتور صدا
   * استفاده می‌کند، تا آن‌چه در کادر می‌بینی همان باشد که خوانده می‌شود.
   */
  sukun?: boolean;
  /** پیام کوتاه برای نمایش زیر کادر */
  onTip?: (tip: string) => void;
  disabled?: boolean;
  /** چیزی در کادر انتخاب شده است؟ (برچسب دکمه عوض می‌شود) */
  hasSelection?: boolean;
}

/**
 * نوار اعراب‌گذاری (خودکار + دستی) برای هر کادر متنی.
 *
 * - «اعراب‌گذاری خودکار»: بخش انتخاب‌شده را اعراب می‌گذارد و اگر چیزی انتخاب
 *   نشده باشد کل متن را.
 * - کلیدهای حرکت: در محل مکان‌نما درج می‌شوند؛ اگر متن انتخاب شده باشد، حرکت
 *   به آخرین حرف گزیده می‌چسبد (رسم معمول: واژه را بگیر، کسره را بزن).
 * - «حذف اعراب»: همه‌ی حرکت‌ها را برمی‌دارد تا از متن تمیز شروع کنید.
 */
export function DiacriticBar({
  value,
  onChange,
  inputRef,
  lexicon,
  ezafe,
  sukun,
  onTip,
  disabled,
  hasSelection,
}: DiacriticBarProps) {
  const selection = () => {
    const el = inputRef?.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    return { start, end };
  };

  const restoreCaret = (caret: number) => {
    requestAnimationFrame(() => {
      const node = inputRef?.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(caret, caret);
    });
  };

  const applyAuto = () => {
    if (!value.trim()) return;
    const { start, end } = selection();
    if (end > start) {
      const marked = diacritize(value.slice(start, end), { extra: lexicon, ezafe, sukun });
      onChange(value.slice(0, start) + marked + value.slice(end));
      onTip?.('بخش انتخاب‌شده اعراب‌گذاری شد.');
      restoreCaret(start + marked.length);
      return;
    }
    onChange(diacritize(value, { extra: lexicon, ezafe, sukun }));
    onTip?.('متن اعراب‌گذاری شد؛ هر واژه را می‌توانید دستی اصلاح کنید.');
  };

  const insert = (mark: string) => {
    const el = inputRef?.current;
    const { start, end } = selection();
    // واژه‌ی گزیده: حرکت بعد از آخرین حرف می‌نشیند
    let at = end > start ? end : start;
    // اگر قبلاً یک حرکت همان‌جا بود، جایگزینش کن (فتحه + کسره روی هم ننشیند)
    if (at > 0 && MARKS.has(value[at - 1]) && !(end > start)) at -= 1;
    const next = value.slice(0, at) + mark + value.slice(at);
    onChange(next);
    restoreCaret(at + mark.length);
    if (el && end > start) onTip?.('حرکت روی آخرین حرف واژه‌ی انتخاب‌شده نشست.');
  };

  const clearMarks = () => {
    if (!hasDiacritics(value)) {
      onTip?.('این متن از قبل حرکتی ندارد.');
      return;
    }
    onChange(stripDiacritics(value));
    onTip?.('همه‌ی حرکت‌ها حذف شد.');
  };

  return (
    <div className="diacritic-bar" dir="rtl">
      <button
        type="button"
        className="diacritic-auto"
        onClick={applyAuto}
        disabled={disabled || !value.trim()}
        title="اعراب‌گذاری خودکار متن (انتخاب‌شده یا کل کادر)"
      >
        {hasSelection ? 'اعراب‌گذاری انتخاب' : hasDiacritics(value) ? 'اعراب‌گذاری دوباره' : 'اعراب‌گذاری خودکار'}
      </button>
      {DIACRITIC_KEYS.map((key) => (
        <button
          key={key.mark}
          type="button"
          className="diacritic-key"
          title={key.title}
          disabled={disabled}
          onClick={() => insert(key.mark)}
        >
          ـ{key.mark}
        </button>
      ))}
      <button
        type="button"
        className="diacritic-clear"
        onClick={clearMarks}
        disabled={disabled || !hasDiacritics(value)}
        title="حذف همه‌ی حرکت‌ها"
      >
        حذف اعراب
      </button>
    </div>
  );
}
