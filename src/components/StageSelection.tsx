import type { AspectId } from '../lib/aspect';
import { sceneBoxToFramePercent, type StageDirectBox, type StageDirectHandle } from '../lib/stageDirect';

/**
 * کادرِ انتخابِ المانِ روی بوم (۲٫۰٫۶۰، دستگیره‌های تغییرِ اندازه ۲٫۱٫۳).
 *
 * خواستهٔ کاربر: «با انتخاب هر المان خطوط و دایره‌هایی اطرافش ظاهر می‌شود که با
 * آن‌ها المان جابه‌جا می‌شود؛ در حالی که منطقاً باید با این دایره‌ها تغییرِ اندازه
 * انجام شود.» پس دستگیره‌ها حالا **کلیک‌پذیر**اند و کشیدنِ هر کدام، بزرگیِ همان
 * المان را عوض می‌کند (نسبی، حولِ مرکزِ کادر)؛ کشیدنِ خودِ المان همچنان جابه‌جایی
 * است.
 */
export interface StageSelectionBox extends StageDirectBox {
  id: string;
  /**
   * دستگیره‌ی تغییرِ اندازه داشته باشد؟ (۲٫۱٫۶) عنوان و زیرعنوان فقط انتخاب و
   * جابه‌جا می‌شوند، نه بزرگ/کوچک؛ پس کادرشان دستگیره ندارد.
   */
  resizable?: boolean;
  /** زاویهٔ چرخشِ واقعیِ آیتم، بر حسب درجه */
  rotation?: number;
  /** دستگیرهٔ چرخش حتی اگر resize در این مدل متفاوت باشد. */
  rotatable?: boolean;
}

const HANDLES: readonly StageDirectHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
export type SelectionHandle = StageDirectHandle;

/** نسبت‌های افقی/عمودیِ هر دستگیره به مرکز؛ برای حسابِ تغییرِ اندازه */
const HANDLE_SIGN: Record<SelectionHandle, { x: number; y: number }> = {
  nw: { x: -1, y: -1 },
  n: { x: 0, y: -1 },
  ne: { x: 1, y: -1 },
  e: { x: 1, y: 0 },
  se: { x: 1, y: 1 },
  s: { x: 0, y: 1 },
  sw: { x: -1, y: 1 },
  w: { x: -1, y: 0 },
};

export function StageSelection({
  boxes,
  onResize,
  onRotate,
  onGestureStart,
  aspect = 'wide',
}: {
  boxes: StageSelectionBox[];
  aspect?: AspectId;
  /**
   * تغییرِ اندازهٔ المان؛ `factor` نسبت به شروعِ کشیدن و `done` در رهاکردن.
   * دستگیره و کادرِ شروع هم ارسال می‌شوند تا لبهٔ مقابل ثابت بماند.
   */
  onResize?: (
    id: string,
    factor: number,
    done: boolean,
    handle?: StageDirectHandle,
    box?: StageDirectBox,
  ) => void;
  /** `angle` نسبت به شروعِ کشیدنِ دستگیرهٔ چرخش است. */
  onRotate?: (id: string, angle: number, done: boolean) => void;
  /** Prevent the click generated after a handle drag from changing selection. */
  onGestureStart?: () => void;
}) {
  if (boxes.length === 0) return null;
  return (
    <div className="stage-selection">
      {boxes.map((box) => {
        const frameBox = sceneBoxToFramePercent(box, aspect);
        /**
         * کشیدنِ دستگیره = تغییرِ اندازه (نه جابه‌جایی). فاکتور از نسبتِ
         * فاصلهٔ اشاره‌گر به مرکز حساب می‌شود؛ برای گوشه‌ها میانگینِ دو محور
         * گرفته می‌شود. پدر با جبرانِ مرکز، لبهٔ مقابل را ثابت نگه می‌دارد.
         */
        const beginResize = (
          handle: SelectionHandle,
          event: React.PointerEvent<HTMLSpanElement>,
        ) => {
          if (!onResize) return;
          event.preventDefault();
          event.stopPropagation();
          const boxEl = event.currentTarget.parentElement as HTMLElement | null;
          const rect = boxEl?.getBoundingClientRect();
          if (!rect || !rect.width || !rect.height) return;
          onGestureStart?.();
          const initialBox = { x: box.x, y: box.y, w: box.w, h: box.h };
          const sign = HANDLE_SIGN[handle];
          const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          const halfX = sign.x ? Math.max(12, rect.width / 2) : 0;
          const halfY = sign.y ? Math.max(12, rect.height / 2) : 0;
          const move = (moveEvent: PointerEvent) => {
            const dx = (moveEvent.clientX - center.x) * sign.x;
            const dy = (moveEvent.clientY - center.y) * sign.y;
            const ratios: number[] = [];
            if (halfX) ratios.push(dx / halfX);
            if (halfY) ratios.push(dy / halfY);
            const ratio = ratios.reduce((sum, value) => sum + value, 0) / Math.max(1, ratios.length);
            const factor = Math.min(3, Math.max(0.3, ratio));
            onResize(box.id, Number(factor.toFixed(3)), false, handle, initialBox);
          };
          const end = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
            onResize(box.id, 1, true, handle, initialBox);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', end);
          window.addEventListener('pointercancel', end);
        };
        const beginRotate = (event: React.PointerEvent<HTMLSpanElement>) => {
          if (!onRotate) return;
          event.preventDefault();
          event.stopPropagation();
          const boxEl = event.currentTarget.parentElement as HTMLElement | null;
          const rect = boxEl?.getBoundingClientRect();
          if (!rect || !rect.width || !rect.height) return;
          onGestureStart?.();
          const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          const startAngle = Math.atan2(event.clientY - center.y, event.clientX - center.x);
          const move = (moveEvent: PointerEvent) => {
            const angle = Math.atan2(moveEvent.clientY - center.y, moveEvent.clientX - center.x);
            let delta = ((angle - startAngle) * 180) / Math.PI;
            if (delta > 180) delta -= 360;
            if (delta < -180) delta += 360;
            onRotate(box.id, Number(delta.toFixed(2)), false);
          };
          const end = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
            onRotate(box.id, 0, true);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', end);
          window.addEventListener('pointercancel', end);
        };
        return (
          <div
            key={box.id}
            className={`stage-selection-box${box.resizable === false ? ' is-plain' : ''}${box.rotation ? ' is-rotated' : ''}`}
            style={{
              left: `${frameBox.left}%`,
              top: `${frameBox.top}%`,
              width: `${frameBox.width}%`,
              height: `${frameBox.height}%`,
              transform: box.rotation ? `rotate(${box.rotation}deg)` : undefined,
              transformOrigin: 'center',
            }}
          >
            {(box.resizable === false ? [] : HANDLES).map((handle) => (
              <span
                key={handle}
                className={`stage-selection-handle is-${handle}`}
                role="presentation"
                onPointerDown={(event) => beginResize(handle, event)}
              />
            ))}
            {(box.rotatable ?? box.resizable !== false) && onRotate ? (
              <span
                className="stage-selection-rotate-handle"
                role="button"
                tabIndex={0}
                aria-label={`چرخش ${box.id}`}
                title="کشیدن برای چرخش حول مرکز"
                onPointerDown={beginRotate}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
                }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
