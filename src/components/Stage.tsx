import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { PlayIcon, WarningIcon } from './icons';
import { LayoutHandles } from './LayoutHandles';
import { StageSelection, type StageSelectionBox } from './StageSelection';
import type { LayoutBlock, Offset, SceneLayout } from '../lib/layout';
import { aspectDef, type AspectId } from '../lib/aspect';
import { pinchMetrics, pinchZoomDelta } from '../lib/mapView';
import { toFa } from '../lib/timeline';
import type { StageDirectBox, StageDirectHandle } from '../lib/stageDirect';

interface StageProps {
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  loading: boolean;
  error: string | null;
  playing: boolean;
  atStart: boolean;
  onToggle: () => void;
  present: boolean;
  /** نسبت تصویر فعلی پروژه (برای قاب و نام کلاس) */
  aspect?: AspectId;
  /** صحنه‌ی فعلی چیدمان دستی می‌گیرد؟ */
  canEditLayout?: boolean;
  /** حالت جابه‌جایی روشن است */
  editingLayout?: boolean;
  layout?: SceneLayout;
  /** بستن حالت جابه‌جایی از خودِ دستگیره‌ها روی بوم */
  onToggleLayoutEdit?: () => void;
  onMoveLayoutBlock?: (block: LayoutBlock, offset: Offset) => void;
  onResetLayout?: () => void;
  /** قفل/بازکردن یک لایه (از ۱٫۸۸٫۰) */
  onToggleLayerLock?: (block: LayoutBlock) => void;
  /**
   * حرکت اشاره‌گر روی بوم (از ۱٫۷۲٫۰). `inside=false` یعنی از قاب بیرون رفت؛
   * مختصات خام مرورگر است و تبدیل به مختصات صحنه کار رندرر است.
   */
  onPointerStage?: (clientX: number, clientY: number, inside: boolean) => void;
  /**
   * کلیک روی یک آیتم صحنه (از ۱٫۹۹٫۰): اگر آیتمی زیر اشاره‌گر باشد `true`
   * برمی‌گرداند تا کلیک به پخش/توقف تبدیل نشود.
   */
  onPickItem?: (clientX: number, clientY: number, shiftKey: boolean) => boolean;
  /** منوی راست‌کلیکِ همان انتخاب؛ مختصات خامِ پنجره برای Portal منو. */
  onContextMenu?: (clientX: number, clientY: number) => void;
  /** شروع/پایان کشیدن یک آیتم روی بوم (۱٫۹۹٫۱) */
  onPointerDownStage?: (clientX: number, clientY: number, shiftKey: boolean) => void;
  onPointerUpStage?: (clientX: number, clientY: number) => void;
  /**
   * ژست نقشه روی بوم (از ۱٫۹۹٫۱۵): چرخ ماوس و دو انگشت. فقط وقتی صحنه‌ی
   * فعلی نقشه است روشن می‌شود تا با کشیدن آیتم‌ها قاطی نشود.
   */
  mapGestures?: boolean;
  onMapZoomAt?: (clientX: number, clientY: number, deltaZoom: number) => void;
  onMapPanBy?: (dxPx: number, dyPx: number) => void;
  onMapResetView?: () => void;
  /**
   * کادرهای انتخابِ المان‌ها روی بوم (۲٫۰٫۶۰). پیش‌تر این‌جا یک کارتِ ویرایشگر
   * (`overlay`) باز می‌شد؛ خواستهٔ کاربر «چیزی به صفحه اضافه نکن» بود، پس فقط
   * کادرِ انتخاب با دستگیره‌هایش می‌آید.
   */
  selection?: StageSelectionBox[];
  /**
   * تغییرِ اندازهٔ المان با دستگیره‌های کادرِ انتخاب (۲٫۱٫۳): `factor` نسبت به
   * شروعِ کشیدن است و `done` یعنی رها شد.
   */
  onResizeItem?: (
    id: string,
    factor: number,
    done: boolean,
    handle?: StageDirectHandle,
    box?: StageDirectBox,
  ) => void;
  onRotateItem?: (id: string, angle: number, done: boolean) => void;
  /**
   * آماده‌سازی نقشه پیش از پخش (۲٫۰٫۳۶): تا کامل نشدن، پخش شروع نمی‌شود و
   * همین قاب نوارِ پیشرفت را نشان می‌دهد.
   */
  preparing?: { done: number; total: number } | null;
  /**
   * انتخابِ گروهی با کشیدنِ کادر (۲٫۱٫۱): خواستهٔ کاربر «با درگ کردن اطراف
   * المان‌ها، المان‌ها انتخاب شوند». `onMarqueeReady` می‌گوید از همین نقطه
   * می‌شود کادر کشید (روی فضای خالی) و `onMarquee` در پایانِ کشیدن مستطیل را
   * با مختصاتِ پنجره می‌دهد.
   */
  onMarqueeReady?: (clientX: number, clientY: number) => boolean;
  /**
   * دوبار کلیک روی بوم (۲٫۱٫۷): خواستهٔ کاربر «با دوبار کلیک روی هر قسمت
   * بتونیم متنش را تغییر بدیم». مختصاتِ خامِ مرورگر می‌آید و پیدا کردنِ همان
   * بخش کارِ رندرر است.
   */
  onEditText?: (clientX: number, clientY: number) => void;
  onMarquee?: (
    rect: { x0: number; y0: number; x1: number; y1: number },
    additive: boolean,
  ) => void;
  /** لایه‌های روی بوم (ویرایشگرِ درجای متن، ۲٫۱٫۷) */
  children?: React.ReactNode;
}

export function Stage({
  canvasRef,
  loading,
  error,
  playing,
  atStart,
  onToggle,
  present,
  aspect = 'wide',
  canEditLayout = false,
  editingLayout = false,
  layout,
  onToggleLayoutEdit,
  onMoveLayoutBlock,
  onResetLayout,
  onToggleLayerLock,
  onPointerStage,
  onPickItem,
  onContextMenu,
  onPointerDownStage,
  onPointerUpStage,
  mapGestures = false,
  onMapZoomAt,
  onMapPanBy,
  onMapResetView,
  selection,
  onResizeItem,
  onRotateItem,
  preparing,
  onMarqueeReady,
  onMarquee,
  onEditText,
  children,
}: StageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    lastDist: number;
    lastMid: { x: number; y: number };
    pinching: boolean;
    suppressClick: boolean;
  }>({ pointers: new Map(), lastDist: 0, lastMid: { x: 0, y: 0 }, pinching: false, suppressClick: false });
  /**
   * تعویق کوتاهِ کلیک روی نقشه (از ۱٫۹۹٫۱۵): دوبار کلیک = بازنشانی زوم؛
   * بدون این تعویق، همان دوبار کلیک دو بار پخش را روشن/خاموش می‌کرد.
   */
  const clickTimer = useRef<number | null>(null);
  /**
   * کادرِ انتخابِ گروهی (۲٫۱٫۱): با ۶ پیکسل حرکت شروع می‌شود تا کلیکِ ساده
   * تبدیل به کشیدنِ کادر نشود. مختصاتِ رسم نسبت به خودِ قاب است.
   */
  const marqueeRef = useRef<{
    active: boolean;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    additive: boolean;
  } | null>(null);
  const [marquee, setMarquee] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const onFullscreen = () => {
      element.classList.toggle(
        'is-fullscreen',
        document.fullscreenElement === element,
      );
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  useEffect(
    () => () => {
      if (clickTimer.current) window.clearTimeout(clickTimer.current);
    },
    [],
  );

  // چرخ ماوس روی نقشه: زوم لنگر‌دار روی خود نشانگر (غیرفعال روی بقیه‌ی صحنه‌ها)
  useEffect(() => {
    const element = frameRef.current;
    if (!element || !mapGestures) return;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 0.5) return;
      event.preventDefault();
      onMapZoomAt?.(event.clientX, event.clientY, event.deltaY > 0 ? -0.4 : 0.4);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [mapGestures, onMapZoomAt]);

  const trackPointer = (event: ReactPointerEvent<HTMLDivElement>, add: boolean) => {
    const gesture = gestureRef.current;
    if (add) {
      gesture.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (gesture.pointers.size === 2) {
        const [a, b] = [...gesture.pointers.values()];
        const { distance, mid } = pinchMetrics(a, b);
        gesture.lastDist = distance;
        gesture.lastMid = mid;
        gesture.pinching = true;
        gesture.suppressClick = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* مرورگرهای قدیمی */
        }
      }
      return;
    }
    gesture.pointers.delete(event.pointerId);
    if (gesture.pointers.size < 2) {
      gesture.pinching = false;
      gesture.lastDist = 0;
    }
  };

  const def = aspectDef(aspect);

  return (
    <div
      className={`stage-frame aspect-${def.id}${present ? ' is-present' : ''}`}
      ref={frameRef}
      id="stage-frame"
      onClick={(event) => {
        const gesture = gestureRef.current;
        if (gesture.suppressClick) {
          gesture.suppressClick = false;
          return;
        }
        if (onPickItem?.(event.clientX, event.clientY, event.shiftKey)) return;
        /**
         * در ویرایشگر، کلیک روی بوم هرگز پخش را عوض نمی‌کند (۲٫۰٫۶۴).
         * ایرادِ کاربر: «با کلیک در صحنه، پخش انجام می‌شود» — چون کلیکِ
         * فضای خالی به `onToggle` می‌افتاد و پخش را روشن می‌کرد. پخش فقط از
         * دکمهٔ پخش/کلید فاصله و در حالتِ ارائه با کلیک جلو می‌رود.
         */
        if (!present) return;
        if (mapGestures) {
          if (clickTimer.current) {
            window.clearTimeout(clickTimer.current);
            clickTimer.current = null;
            return;
          }
          clickTimer.current = window.setTimeout(() => {
            clickTimer.current = null;
            onToggle();
          }, 220);
          return;
        }
        onToggle();
      }}
      onDoubleClick={(event) => {
        /**
         * دوبار کلیک در ویرایشگر = ویرایشِ متنِ همان بخش (۲٫۱٫۷)؛ در حالتِ
         * ارائه کاری نمی‌کند. روی نقشه، همان رفتارِ قبلی (بازنشانیِ زوم) می‌ماند.
         */
        if (!present && onEditText) {
          onEditText(event.clientX, event.clientY);
          return;
        }
        if (!mapGestures) return;
        if (clickTimer.current) {
          window.clearTimeout(clickTimer.current);
          clickTimer.current = null;
        }
        onMapResetView?.();
      }}
      onContextMenu={(event) => {
        if (present) return;
        event.preventDefault();
        event.stopPropagation();
        onContextMenu?.(event.clientX, event.clientY);
      }}
      onPointerDown={(event) => {
        // A previous handle drag may not have produced a click (for example,
        // pointer-up outside the frame).  Do not suppress the next real click.
        gestureRef.current.suppressClick = false;
        if (mapGestures && event.button === 0) trackPointer(event, true);
        const rect = frameRef.current?.getBoundingClientRect();
        if (
          rect &&
          event.button === 0 &&
          !present &&
          onMarquee &&
          rect.width > 0 &&
          (onMarqueeReady?.(event.clientX, event.clientY) ?? false)
        ) {
          marqueeRef.current = {
            active: false,
            x0: event.clientX - rect.left,
            y0: event.clientY - rect.top,
            x1: event.clientX - rect.left,
            y1: event.clientY - rect.top,
            additive: event.shiftKey,
          };
        }
        if (event.button === 0) onPointerDownStage?.(event.clientX, event.clientY, event.shiftKey);
      }}
      onPointerUp={(event) => {
        const marqueeState = marqueeRef.current;
        marqueeRef.current = null;
        setMarquee(null);
        if (marqueeState?.active) {
          gestureRef.current.suppressClick = true;
          // مختصاتِ کادر نسبت به قاب بود؛ برای تبدیل به مختصاتِ صحنه، افستِ قاب
          // را برمی‌گردانیم تا برنامه با همان `pointerToScene` کار کند.
          const rect = frameRef.current?.getBoundingClientRect();
          const dx = rect?.left ?? 0;
          const dy = rect?.top ?? 0;
          onMarquee?.(
            {
              x0: marqueeState.x0 + dx,
              y0: marqueeState.y0 + dy,
              x1: marqueeState.x1 + dx,
              y1: marqueeState.y1 + dy,
            },
            marqueeState.additive,
          );
        }
        if (mapGestures) trackPointer(event, false);
        onPointerUpStage?.(event.clientX, event.clientY);
      }}
      onPointerCancel={(event) => {
        marqueeRef.current = null;
        setMarquee(null);
        if (mapGestures) trackPointer(event, false);
        onPointerUpStage?.(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        const marqueeState = marqueeRef.current;
        if (marqueeState) {
          const rect = frameRef.current?.getBoundingClientRect();
          if (rect) {
            const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
            const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
            if (
              !marqueeState.active &&
              (Math.abs(x - marqueeState.x0) > 6 || Math.abs(y - marqueeState.y0) > 6)
            ) {
              marqueeState.active = true;
            }
            marqueeState.x1 = x;
            marqueeState.y1 = y;
            if (marqueeState.active) {
              setMarquee({
                left: Math.min(marqueeState.x0, x),
                top: Math.min(marqueeState.y0, y),
                width: Math.abs(x - marqueeState.x0),
                height: Math.abs(y - marqueeState.y0),
              });
              return;
            }
          }
        }
        if (mapGestures) {
          const gesture = gestureRef.current;
          const active = gesture.pointers.has(event.pointerId);
          if (active) gesture.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (gesture.pointers.size >= 2) {
            const [a, b] = [...gesture.pointers.values()];
            const { distance, mid } = pinchMetrics(a, b);
            const dz = pinchZoomDelta(gesture.lastDist, distance);
            if (dz) onMapZoomAt?.(mid.x, mid.y, dz);
            const dx = mid.x - gesture.lastMid.x;
            const dy = mid.y - gesture.lastMid.y;
            if (dx || dy) onMapPanBy?.(dx, dy);
            gesture.lastDist = distance;
            gesture.lastMid = mid;
            gesture.pinching = true;
            gesture.suppressClick = true;
          }
        }
        onPointerStage?.(event.clientX, event.clientY, true);
      }}
      onPointerLeave={() => {
        gestureRef.current.pointers.clear();
        gestureRef.current.pinching = false;
        onPointerUpStage?.(0, 0);
        onPointerStage?.(0, 0, false);
      }}
      role="presentation"
      style={
        {
          '--stage-ratio': def.cssRatio,
          '--stage-scale': String(def.ratio),
        } as React.CSSProperties
      }
    >
      <canvas ref={canvasRef as React.RefObject<HTMLCanvasElement>} className="stage-canvas" />
      {marquee ? (
        <div
          className="stage-marquee"
          aria-hidden="true"
          style={{
            left: `${marquee.left}px`,
            top: `${marquee.top}px`,
            width: `${marquee.width}px`,
            height: `${marquee.height}px`,
          }}
        />
      ) : null}
      {loading ? (
        <div className="stage-overlay">
          <span className="spinner" />
          <p>در حال آماده‌سازی نقشه…</p>
        </div>
      ) : null}
      {preparing && !loading && !error ? (
        <div className="stage-overlay stage-prep" role="status" aria-live="polite">
          <div className="stage-prep-head">
            <span className="spinner" />
            <span className="stage-prep-title">آماده‌سازی نقشه</span>
          </div>
          <div className="stage-prep-bar" dir="ltr">
            <i
              style={{
                width: `${preparing.total ? Math.round((preparing.done / preparing.total) * 100) : 0}%`,
              }}
            />
          </div>
          <p className="stage-prep-count">
            {toFa(preparing.done)} از {toFa(preparing.total)} کاشی ·{' '}
            {toFa(preparing.total ? Math.round((preparing.done / preparing.total) * 100) : 0)}٪
          </p>
          <p className="stage-prep-hint">پخش بعد از کامل‌شدنِ نقشه خودکار شروع می‌شود.</p>
        </div>
      ) : null}
      {error ? (
        <div className="stage-overlay stage-error">
          <WarningIcon size={26} />
          <p>{error}</p>
        </div>
      ) : null}
      {editingLayout && canEditLayout && layout && onMoveLayoutBlock && onResetLayout ? (
        <LayoutHandles
          layout={layout}
          aspect={aspect}
          onChange={onMoveLayoutBlock}
          onReset={onResetLayout}
          onToggleLock={onToggleLayerLock}
          onClose={() => onToggleLayoutEdit?.()}
        />
      ) : null}
      {!loading && !error && !preparing && !playing && atStart ? (
        <div className="stage-hint">
          <span className="stage-hint-play">
            <PlayIcon size={22} />
          </span>
          <span>
            برای پخش کلیک کنید
            {/* راهنمای ویرایشِ درجا (۲٫۱٫۷) */}
            <em className="stage-hint-edit">دوبار کلیک روی هر بخش = ویرایشِ متنش</em>
          </span>
        </div>
      ) : null}
      <StageSelection
        boxes={selection ?? []}
        onResize={onResizeItem}
        onRotate={onRotateItem}
        onGestureStart={() => { gestureRef.current.suppressClick = true; }}
        aspect={aspect}
      />
      {children}
    </div>
  );
}
