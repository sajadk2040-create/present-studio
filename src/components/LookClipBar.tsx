/**
 * نوارِ «کپی/چسباندنِ ظاهر» (۲٫۱۸٫۰).
 *
 * همان ظاهر (اندازه/رنگ/وزن + پشتهٔ افکت + قابِ تصویر) یک بار از یک مورد کپی
 * می‌شود و بی‌نهایت بار روی موردهای دیگر می‌نشیند. دو حالتِ چسباندن دارد تا
 * کاربر بداند افکت‌های قبلی چه می‌شوند:
 *
 *   «همان ظاهر»      → افکت‌های قبلی جایگزین می‌شوند
 *   «افزودن»          → ظاهر روی افکت‌های قبلی اضافه می‌شود
 */
import { describeLook, lookIsEmpty, type LookPasteMode, type LookSnapshot } from '../lib/lookClip';

export function LookClipBar({
  look,
  canCopy,
  onCopy,
  onPaste,
}: {
  look: LookSnapshot | null;
  /** در انتخابِ چندگانه چیزی برای کپی نیست (چند ظاهرِ متفاوت) */
  canCopy: boolean;
  onCopy: () => void;
  onPaste: (mode: LookPasteMode) => void;
}) {
  const empty = lookIsEmpty(look);
  return (
    <div className="sel-insp-look">
      <div className="sel-insp-look-row">
        {canCopy ? (
          <button
            type="button"
            className="sel-insp-reset"
            onClick={onCopy}
            title="اندازه، رنگ، وزن و افکت‌های همین مورد کپی می‌شوند"
          >
            کپیِ ظاهر
          </button>
        ) : null}
        {!empty && look ? (
          <>
            <span className="field-hint" title={`از «${look.sourceLabel}»`}>
              کلیپ‌بورد: {describeLook(look)}
            </span>
            <button
              type="button"
              className="sel-insp-chip is-active"
              onClick={() => onPaste('replace')}
              title="افکت‌های فعلیِ این مورد برداشته و ظاهرِ کپی‌شده می‌نشیند"
            >
              بچسبان
            </button>
            <button
              type="button"
              className="sel-insp-chip"
              onClick={() => onPaste('append')}
              title="ظاهرِ کپی‌شده روی افکت‌های فعلی اضافه می‌شود"
            >
              افزودن
            </button>
          </>
        ) : (
          <span className="field-hint">
            برای «همان ظاهر را این‌جا هم بگذار»، اول روی یک موردِ آماده «کپیِ ظاهر»
            را بزن.
          </span>
        )}
      </div>
    </div>
  );
}
