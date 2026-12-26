import { toFa } from '../lib/timeline';
import type { AspectId } from '../lib/aspect';
import { CanvasPopover } from './CanvasUi';
import { RedoIcon, UndoIcon } from './icons';

export interface StageToolbarProps {
  /** شناسه‌ی آیتم انتخاب‌شده، برای متن راهنما */
  selectedLabel?: string | null;
  /** تعداد آیتم‌های movable انتخاب‌شده؛ از ۲ به بالا نوارِ تراز می‌آید (۲٫۱٫۲) */
  selectionCount?: number;
  /** آیا حداقل یک المانِ انتخاب‌شده واقعاً روی بوم جابه‌جا می‌شود؟ */
  selectionCanDrag?: boolean;
  onAlign?: (mode: 'right' | 'left' | 'centerX' | 'top' | 'bottom' | 'centerY') => void;
  onDistribute?: (axis: 'x' | 'y') => void;
  aspect?: AspectId;
  onAspectChange?: (aspect: AspectId) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

const ALIGN_MODES = [
  ['right', 'راست'],
  ['centerX', 'وسط'],
  ['left', 'چپ'],
  ['top', 'بالا'],
  ['centerY', 'میانه'],
  ['bottom', 'پایین'],
] as const;

/**
 * نوار ابزار بالای بوم (از ۲٫۰٫۰).
 *
 * دکمه‌های «نسبت تصویر» و «جابه‌جایی چیدمان» پیش‌تر روی خودِ بوم شناور بودند
 * و جلوی کار روی اسلاید را می‌گرفتند. حالا بیرون از قاب‌اند و بوم فقط نمایش
 * و کلیک/کشیدن خودِ آیتم‌هاست.
 *
 * از ۲٫۰٫۵۷ خواستهٔ کاربر: «در بالای کادر نمایش گزینه‌های قاب را در دکمهٔ
 * خروجی ببریم». پس چیپ‌های «قاب» از این نوار برداشته شدند؛ همان انتخابِ قاب
 * (با پیش‌نمایشِ شکل و اندازهٔ خروجی) داخلِ پنجرهٔ «خروجی» است.
 */
export function StageToolbar({
  selectedLabel,
  selectionCount = 0,
  selectionCanDrag = true,
  onAlign,
  onDistribute,
  aspect = 'wide',
  onAspectChange,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: StageToolbarProps) {
  return (
    <div className="stage-toolbar" dir="rtl">
      <div className="stage-toolbar-group stage-history-controls" role="group" aria-label="تاریخچهٔ ویرایش">
        <button type="button" className="icon-btn" aria-label="واگرد" title="واگرد (Ctrl/Cmd+Z)" disabled={!canUndo || !onUndo} onClick={onUndo}><UndoIcon size={15} /></button>
        <button type="button" className="icon-btn" aria-label="دوباره" title="دوباره (Ctrl/Cmd+Shift+Z)" disabled={!canRedo || !onRedo} onClick={onRedo}><RedoIcon size={15} /></button>
      </div>
      {onAspectChange ? (
        <div className="stage-toolbar-group stage-aspect-controls" role="group" aria-label="نسبت تصویر">
          {([['wide', 'افقی'], ['vertical', 'عمودی'], ['square', 'مربع']] as const).map(([id, label]) => (
            <button key={id} type="button" className={`chip-btn${aspect === id ? ' is-active' : ''}`} aria-pressed={aspect === id} data-aspect={id} onClick={() => onAspectChange(id)}>{label}</button>
          ))}
        </div>
      ) : null}
      {/*
        کلیدِ «نمایشِ دستگیره‌ها» حذف شد (۲٫۱٫۰): خواستهٔ کاربر «دکمهٔ بالای
        صفحهٔ نمایش (دستگیره‌ها) حذف شود». دستگیره‌ها فقط وقتی می‌آیند که کاربر
        المانی را برای چیدمانِ دستی بگیرد؛ دکمه‌ای برای پنهان/نمایان‌کردن‌شان
        لازم نیست.
      */}
      {/*
        تراز و فاصله‌گذاری مستقیم بالای بوم (۲٫۱٫۲): خواستهٔ کاربر «امکان انتخاب
        چند مورد و تراز کردن فاصله بین آن‌ها». فقط وقتی می‌آید که بیش از یک
        المان انتخاب شده باشد، تا نوارِ بالای بوم شلوغ نشود.
      */}
      {onAlign && selectionCount >= 2 ? (
        <div className="align-bar" role="group" aria-label="تراز المان‌های انتخاب‌شده">
          <span className="align-bar-title">{toFa(selectionCount)} المان</span>
          <CanvasPopover label="تراز و توزیع">
            {(close) => (
              <div className="canvas-align-menu">
                {ALIGN_MODES.map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className="chip-btn"
                    onClick={() => { onAlign(mode); close(); }}
                    title={`همهٔ المان‌های انتخاب‌شده از «${label}» هم‌تراز می‌شوند`}
                  >
                    {label}
                  </button>
                ))}
                {onDistribute && selectionCount >= 3 ? (
                  <>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => { onDistribute('x'); close(); }}
                      title="دو سر ثابت می‌مانند و فاصلهٔ افقیِ بین کارت‌ها یکسان می‌شود"
                    >
                      فاصلهٔ افقی
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => { onDistribute('y'); close(); }}
                      title="دو سر ثابت می‌مانند و فاصلهٔ عمودیِ بین کارت‌ها یکسان می‌شود"
                    >
                      فاصلهٔ عمودی
                    </button>
                  </>
                ) : null}
              </div>
            )}
          </CanvasPopover>
        </div>
      ) : null}

      <span className="stage-toolbar-hint">
        {selectedLabel
          ? selectionCanDrag
            ? `انتخاب‌شده: ${selectedLabel} — بگیر و بکش تا جابه‌جا شود`
            : `انتخاب‌شده: ${selectedLabel} — جابه‌جایی آزاد برای این انتخاب فعال نیست`
          : selectionCanDrag
            ? 'کلیک روی المان = انتخاب · بگیر و بکش تا جابه‌جا شود'
            : 'کلیک روی المان = انتخاب و بازکردن تنظیماتش'}
      </span>
    </div>
  );
}
