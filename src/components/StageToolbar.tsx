import type { AspectId } from '../lib/aspect';
import { ASPECTS, aspectDef } from '../lib/aspect';
import { MoveIcon, TargetIcon } from './icons';

export interface StageToolbarProps {
  aspect: AspectId;
  onAspectChange: (aspect: AspectId) => void;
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
 */
export function StageToolbar({
  aspect,
  onAspectChange,
  canEditLayout,
  editingLayout,
  onToggleLayoutEdit,
  canvasEdit,
  onToggleCanvasEdit,
  selectedLabel,
}: StageToolbarProps) {
  const def = aspectDef(aspect);
  return (
    <div className="stage-toolbar" dir="rtl">
      <span className="stage-toolbar-group" role="group" aria-label="نسبت تصویر">
        <span className="stage-toolbar-label">قاب</span>
        {ASPECTS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`chip-btn${item.id === def.id ? ' is-active' : ''}`}
            onClick={() => onAspectChange(item.id)}
            title={item.note}
            aria-pressed={item.id === def.id}
          >
            {item.label}
          </button>
        ))}
      </span>

      <span className="stage-toolbar-sep" aria-hidden="true" />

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
