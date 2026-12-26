import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

/**
 * Small, shared canvas chrome primitives.
 *
 * The editors already have different data models, but the interaction model is
 * the same: keep the canvas spacious, put related actions in a popover, and
 * show a real preview before inserting something.  Keeping these primitives
 * together prevents each editor from inventing a different menu pattern.
 */
export function CanvasPopover({
  label,
  icon,
  children,
  className = '',
  disabled = false,
  active = false,
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  className?: string;
  disabled?: boolean;
  active?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [panelPosition, setPanelPosition] = useState<{
    top: number;
    left: number;
    maxHeight: number;
    maxWidth: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setPanelPosition(null);
  }, []);

  /** Keep the floating panel in the viewport, not inside a clipped canvas. */
  const positionPanel = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 16;
    const gap = 8;
    const maxWidth = Math.max(1, Math.floor(viewportWidth - margin * 2));
    const panelWidth = Math.min(panel.offsetWidth || 220, maxWidth);
    const desiredHeight = Math.min(
      panel.scrollHeight || panel.offsetHeight || 220,
      Math.max(1, Math.min(560, viewportHeight * 0.7)),
    );
    const triggerRect = trigger.getBoundingClientRect();
    const below = Math.max(0, viewportHeight - triggerRect.bottom - gap - margin);
    const above = Math.max(0, triggerRect.top - gap - margin);
    const belowFits = below >= desiredHeight;
    const aboveFits = above >= desiredHeight;
    const inToolRail = Boolean(trigger.closest('.canvas-tool-rail'));
    const preferAbove = inToolRail
      ? aboveFits || (!belowFits && above >= below)
      : !belowFits && above > below;
    const available = preferAbove ? above : below;
    const height = Math.max(1, Math.floor(Math.min(desiredHeight, available)));
    const rawTop = preferAbove
      ? triggerRect.top - gap - height
      : triggerRect.bottom + gap;
    const top = Math.max(margin, Math.min(rawTop, viewportHeight - margin - height));
    const left = Math.max(
      margin,
      Math.min(triggerRect.left, viewportWidth - margin - panelWidth),
    );
    const next = {
      top: Math.round(top),
      left: Math.round(left),
      maxHeight: height,
      maxWidth,
    };
    setPanelPosition((current) => {
      if (
        current &&
        current.top === next.top &&
        current.left === next.left &&
        current.maxHeight === next.maxHeight &&
        current.maxWidth === next.maxWidth
      ) return current;
      return next;
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  useLayoutEffect(() => {
    if (!open) {
      setPanelPosition(null);
      return;
    }
    const frame = window.requestAnimationFrame(positionPanel);
    const onViewportChange = () => positionPanel();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    const observer = typeof ResizeObserver !== 'undefined' && panelRef.current
      ? new ResizeObserver(onViewportChange)
      : null;
    if (panelRef.current) observer?.observe(panelRef.current);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      observer?.disconnect();
    };
  }, [open, positionPanel]);

  const panelStyle: CSSProperties = {
    position: 'absolute',
    top: panelPosition?.top ?? 0,
    left: panelPosition?.left ?? 0,
    right: 'auto',
    bottom: 'auto',
    insetInlineStart: 'auto',
    insetInlineEnd: 'auto',
    maxHeight: panelPosition?.maxHeight,
    maxWidth: panelPosition?.maxWidth,
    visibility: panelPosition ? 'visible' : 'hidden',
    pointerEvents: 'auto',
    zIndex: 1,
  };

  return (
    <div className={`canvas-popover${className ? ` ${className}` : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`canvas-popover-trigger${active || open ? ' is-active' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          setPanelPosition(null);
          setOpen((value) => !value);
        }}
      >
        {icon}
        <span>{label}</span>
        <span className="canvas-popover-chevron" aria-hidden="true">⌄</span>
      </button>
      {open ? createPortal(
        <div
          className={className || undefined}
          data-canvas-popover-portal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            pointerEvents: 'none',
          }}
        >
          <div
            ref={panelRef}
            className="canvas-popover-panel canvas-popover-portal-panel"
            role="dialog"
            aria-label={label}
            style={panelStyle}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            {typeof children === 'function' ? children(close) : children}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

export interface CanvasElementChoice {
  id: string;
  label: string;
  description?: string;
  preview: ReactNode;
  onSelect: () => void;
  onDragStart?: (event: ReactDragEvent<HTMLDivElement>) => void;
}

/** A thumbnail gallery used by both Card Builder and the scene element panel. */
export function CanvasElementPicker({
  label,
  choices,
  icon,
  disabled = false,
  className = '',
}: {
  label: string;
  choices: readonly CanvasElementChoice[];
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <CanvasPopover label={label} icon={icon} disabled={disabled} className={className}>
      {(close) => (
        <div className="canvas-element-grid">
          {choices.map((choice) => {
            const select = () => {
              choice.onSelect();
              close();
            };
            const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              select();
            };
            return (
              <div
                key={choice.id}
                className="canvas-element-choice"
                role="button"
                tabIndex={0}
                draggable={Boolean(choice.onDragStart)}
                onDragStart={choice.onDragStart}
                onClick={select}
                onKeyDown={onKeyDown}
                aria-label={choice.label}
              >
                <div className="canvas-element-choice-preview" aria-hidden="true">
                  {choice.preview}
                </div>
                <div className="canvas-element-choice-meta">
                  <strong>{choice.label}</strong>
                  {choice.description ? <small>{choice.description}</small> : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </CanvasPopover>
  );
}

export interface CanvasTool {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  active?: boolean;
  disabled?: boolean;
}

/** A compact Figma-like floating toolbar.  Popovers can be placed as children
 * when a tool needs a visual gallery instead of a single action. */
export function CanvasToolRail({
  tools,
  children,
  label = 'ابزارهای بوم',
  className = '',
}: {
  tools: readonly CanvasTool[];
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`canvas-tool-rail${className ? ` ${className}` : ''}`}
      role="toolbar"
      aria-label={label}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
    >
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={`canvas-tool-button${tool.active ? ' is-active' : ''}`}
          aria-label={tool.label}
          aria-pressed={tool.active}
          title={tool.label}
          disabled={tool.disabled}
          onClick={tool.onSelect}
        >
          {tool.icon}
        </button>
      ))}
      {children}
    </div>
  );
}

export interface CanvasMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  /** A visual separator can be used without inventing a disabled action. */
  separator?: boolean;
  onSelect: () => void;
}

/** Portal menu for the canvas context menu; it closes on outside click/Escape. */
export function CanvasContextMenu({
  x,
  y,
  items,
  onClose,
  label = 'عملیات بوم',
}: {
  x: number;
  y: number;
  items: readonly CanvasMenuItem[];
  onClose: () => void;
  label?: string;
}) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    maxWidth: number;
    maxHeight: number;
  } | null>(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const place = () => {
      const margin = 8;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const maxWidth = Math.max(1, Math.floor(viewportWidth - margin * 2));
      const maxHeight = Math.max(1, Math.floor(viewportHeight - margin * 2));
      const width = Math.min(menu.offsetWidth || 210, maxWidth);
      const height = Math.min(menu.offsetHeight || 200, maxHeight);
      const next = {
        left: Math.round(Math.max(margin, Math.min(x, viewportWidth - margin - width))),
        top: Math.round(Math.max(margin, Math.min(y, viewportHeight - margin - height))),
        maxWidth,
        maxHeight,
      };
      setPosition((current) => current &&
        current.left === next.left &&
        current.top === next.top &&
        current.maxWidth === next.maxWidth &&
        current.maxHeight === next.maxHeight
        ? current
        : next);
    };
    place();
    window.addEventListener('resize', place);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    observer?.observe(menu);
    return () => {
      window.removeEventListener('resize', place);
      observer?.disconnect();
    };
  }, [x, y]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={menuRef}
      className="scene-menu canvas-context-menu"
      style={{
        top: position?.top ?? y,
        left: position?.left ?? x,
        maxWidth: position?.maxWidth,
        maxHeight: position?.maxHeight,
        overflow: 'auto',
        visibility: position ? 'visible' : 'hidden',
        zIndex: 3000,
      }}
      role="menu"
      aria-label={label}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) => item.separator ? (
        <div key={item.id} className="canvas-menu-separator" role="separator" />
      ) : (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          className={item.danger ? 'is-danger' : undefined}
          disabled={item.disabled}
          onClick={() => {
            item.onSelect();
            onClose();
          }}
        >
          {item.icon}
          <span>{item.label}</span>
          {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
        </button>
      ))}
    </div>,
    document.body,
  );
}
