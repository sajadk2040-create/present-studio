import { type RefObject } from 'react';
import { EMOJI_PALETTE } from '../lib/caption';

/**
 * نوار ایموجی برای کادر نریشن.
 *
 * ایموجی در محل مکان‌نما درج می‌شود (اگر متنی انتخاب باشد، جای آن می‌نشیند) و
 * همان ایموجی در زیرنویس و صحنه هم دیده می‌شود؛ صداگذار آن را نمی‌خوانَد.
 */
export function EmojiBar({
  value,
  onChange,
  inputRef,
  onTip,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  onTip?: (tip: string) => void;
  disabled?: boolean;
}) {
  const insert = (emoji: string) => {
    const el = inputRef?.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    // بین دو واژه یک فاصله لازم است، وگرنه ایموجی به واژه می‌چسبد
    const before = value.slice(0, start);
    const after = value.slice(end);
    const needsSpace = before.length > 0 && !/\s$/.test(before);
    const text = `${needsSpace ? ' ' : ''}${emoji}${after.length && !/^\s/.test(after) ? ' ' : ''}`;
    onChange(before + text + after);
    onTip?.('ایموجی درج شد؛ در زیرنویس و صحنه دیده می‌شود و خوانده نمی‌شود.');
    const caret = before.length + text.length;
    requestAnimationFrame(() => {
      const node = inputRef?.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(caret, caret);
    });
  };

  return (
    <div className="emoji-bar" role="group" aria-label="درج ایموجی">
      <span className="emoji-bar-label" aria-hidden="true">
        🙂
      </span>
      <div className="emoji-bar-list">
        {EMOJI_PALETTE.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="emoji-key"
            onClick={() => insert(emoji)}
            disabled={disabled}
            title={`درج ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
