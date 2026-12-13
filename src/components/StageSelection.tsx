/**
 * کادرِ انتخابِ المانِ روی بوم (۲٫۰٫۶۰).
 *
 * خواستهٔ کاربر: «در جابجاییِ المان‌های صحنه یک ویجت روی صفحه ظاهر می‌شود؛
 * منظورم این نبود. با انتخابِ المان، دستگیره‌های اطرافش ظاهر شود و خیلی راحت با
 * موس جابجا گردد؛ چیزی به صفحه اضافه نکن».
 *
 * بنابراین کارتِ شناورِ ویرایشگر (`.stage-item-editor`) برداشته شد و جایش فقط
 * یک کادرِ نازک با هشت دستگیرهٔ گوشه/لبه آمد — همان چیزی که در پاورپوینت دورِ
 * شکلِ انتخاب‌شده می‌بینی. این کادر **کلیک‌پذیر نیست** (`pointer-events: none`):
 * کشیدن همان‌جای المان انجام می‌شود که از قبل کار می‌کرد، تا هیچ چیز جلوی
 * گرفتنِ خودِ المان را نگیرد و هیچ محتوایی هم روی صحنه اضافه نشود.
 */
export interface StageSelectionBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;

/** مقیاسِ مختصاتِ صحنه؛ رندرر همه‌ی کادرها را در ۱۶۰۰×۹۰۰ می‌دهد */
const STAGE_W = 1600;
const STAGE_H = 900;

export function StageSelection({ boxes }: { boxes: StageSelectionBox[] }) {
  if (boxes.length === 0) return null;
  return (
    <div className="stage-selection" aria-hidden="true">
      {boxes.map((box) => (
        <div
          key={box.id}
          className="stage-selection-box"
          style={{
            left: `${(box.x / STAGE_W) * 100}%`,
            top: `${(box.y / STAGE_H) * 100}%`,
            width: `${(box.w / STAGE_W) * 100}%`,
            height: `${(box.h / STAGE_H) * 100}%`,
          }}
        >
          {HANDLES.map((handle) => (
            <span key={handle} className={`stage-selection-handle is-${handle}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
