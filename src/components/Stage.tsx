import { useEffect, useRef } from 'react';
import { MoveIcon, PlayIcon, WarningIcon } from './icons';
import { LayoutHandles } from './LayoutHandles';
import type { LayoutBlock, Offset, SceneLayout } from '../lib/layout';
import { ASPECTS, aspectDef, type AspectId } from '../lib/aspect';

interface StageProps {
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  loading: boolean;
  error: string | null;
  playing: boolean;
  atStart: boolean;
  onToggle: () => void;
  present: boolean;
  /** نسبت تصویر فعلی پروژه */
  aspect?: AspectId;
  onAspectChange?: (aspect: AspectId) => void;
  /** صحنه‌ی فعلی چیدمان دستی می‌گیرد؟ */
  canEditLayout?: boolean;
  /** حالت جابه‌جایی روشن است */
  editingLayout?: boolean;
  layout?: SceneLayout;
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
  /** شروع/پایان کشیدن یک آیتم روی بوم (۱٫۹۹٫۱) */
  onPointerDownStage?: (clientX: number, clientY: number) => void;
  onPointerUpStage?: (clientX: number, clientY: number) => void;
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
  onAspectChange,
  canEditLayout = false,
  editingLayout = false,
  layout,
  onToggleLayoutEdit,
  onMoveLayoutBlock,
  onResetLayout,
  onToggleLayerLock,
  onPointerStage,
  onPickItem,
  onPointerDownStage,
  onPointerUpStage,
}: StageProps) {
  const frameRef = useRef<HTMLDivElement>(null);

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

  const def = aspectDef(aspect);

  return (
    <div
      className={`stage-frame aspect-${def.id}${present ? ' is-present' : ''}`}
      ref={frameRef}
      id="stage-frame"
      onClick={(event) => {
        if (onPickItem?.(event.clientX, event.clientY, event.shiftKey)) return;
        onToggle();
      }}
      onPointerDown={(event) => onPointerDownStage?.(event.clientX, event.clientY)}
      onPointerUp={(event) => onPointerUpStage?.(event.clientX, event.clientY)}
      onPointerMove={(event) => onPointerStage?.(event.clientX, event.clientY, true)}
      onPointerLeave={() => {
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
      {loading ? (
        <div className="stage-overlay">
          <span className="spinner" />
          <p>در حال آماده‌سازی نقشه…</p>
        </div>
      ) : null}
      {error ? (
        <div className="stage-overlay stage-error">
          <WarningIcon size={26} />
          <p>{error}</p>
        </div>
      ) : null}
      {!present && onAspectChange ? (
        <div
          className="stage-aspect"
          onClick={(event) => event.stopPropagation()}
          role="group"
          aria-label="نسبت تصویر"
        >
          {ASPECTS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === def.id ? 'is-active' : ''}
              onClick={(event) => {
                event.stopPropagation();
                onAspectChange(item.id);
              }}
              title={item.note}
              aria-pressed={item.id === def.id}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {!present && canEditLayout && onToggleLayoutEdit ? (
        <button
          type="button"
          className={`stage-layout-btn${editingLayout ? ' is-active' : ''}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggleLayoutEdit();
          }}
        >
          <MoveIcon size={14} />
          {editingLayout ? 'پایان جابه‌جایی' : 'جابه‌جایی چیدمان'}
        </button>
      ) : null}
      {editingLayout && canEditLayout && layout && onMoveLayoutBlock && onResetLayout ? (
        <LayoutHandles
          layout={layout}
          onChange={onMoveLayoutBlock}
          onReset={onResetLayout}
          onToggleLock={onToggleLayerLock}
          onClose={() => onToggleLayoutEdit?.()}
        />
      ) : null}
      {!loading && !error && !playing && atStart && !editingLayout ? (
        <div className="stage-hint">
          <span className="stage-hint-play">
            <PlayIcon size={22} />
          </span>
          <span>برای پخش کلیک کنید</span>
        </div>
      ) : null}
    </div>
  );
}
