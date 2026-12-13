import { MoveIcon, TargetIcon } from './icons';

export interface StageToolbarProps {
  canEditLayout: boolean;
  editingLayout: boolean;
  onToggleLayoutEdit: () => void;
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
  selectedLabel,
}: StageToolbarProps) {
  return (
    <div className="stage-toolbar" dir="rtl">
      {/*
        کلیدِ «ویرایش روی بوم» حذف شد (۲٫۰٫۵۸): انتخاب و جابه‌جاییِ آیتم‌ها
        مستقیم روی خودِ صحنه انجام می‌شود، بدونِ حالتِ جدا.
      */}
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
          ? `انتخاب‌شده: ${selectedLabel} — بگیر و بکش تا جابه‌جا شود`
          : 'کلیک روی المان = انتخاب · بگیر و بکش تا جابه‌جا شود'}
      </span>
    </div>
  );
}
