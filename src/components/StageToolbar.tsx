import { MoveIcon, TargetIcon } from './icons';

export interface StageToolbarProps {
  canEditLayout: boolean;
  editingLayout: boolean;
  onToggleLayoutEdit: () => void;
  /** ویرایش محتوای آیتم روی خود بوم (۲٫۰٫۰) */
  canvasEdit: boolean;
  onToggleCanvasEdit: () => void;
  /** شناسه‌ی آیتم انتخاب‌شده، برای متن راهنما */
  selectedLabel?: string | null;
}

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
  canEditLayout,
  editingLayout,
  onToggleLayoutEdit,
  canvasEdit,
  onToggleCanvasEdit,
  selectedLabel,
}: StageToolbarProps) {
  return (
    <div className="stage-toolbar" dir="rtl">
      <button
        type="button"
        className={`chip-btn${canvasEdit ? ' is-active' : ''}`}
        onClick={onToggleCanvasEdit}
        aria-pressed={canvasEdit}
        title="با کلیک روی هر آیتم، ویرایشگر متن و زمانش کنار خودش باز می‌شود"
      >
        <TargetIcon size={13} /> ویرایش روی بوم
      </button>

      {canEditLayout ? (
        <button
          type="button"
          className={`chip-btn${editingLayout ? ' is-active' : ''}`}
          onClick={onToggleLayoutEdit}
          aria-pressed={editingLayout}
          title="دستگیره‌های چیدمان همیشه روی بوم‌اند؛ با این کلید پنهان یا نمایانشان کنید"
        >
          <MoveIcon size={13} />
          {editingLayout ? 'پنهان‌کردنِ دستگیره‌ها' : 'نمایشِ دستگیره‌ها'}
        </button>
      ) : null}

      <span className="stage-toolbar-hint">
        {selectedLabel
          ? `انتخاب‌شده: ${selectedLabel}`
          : 'کلیک روی آیتم = انتخاب و ویرایش همان‌جا'}
      </span>
    </div>
  );
}
