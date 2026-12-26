import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from 'react';
import {
  WORKSPACE_LAYOUT_STORAGE_KEY,
  clampPanelWidth,
  defaultPanelWidth,
  panelWidthFromDrag,
  parseWorkspaceLayout,
  type PanelSide,
} from '../lib/workspaceLayout';

interface WorkspaceLayoutState {
  panelWidth: number;
  panelWidthCustom: boolean;
  panelFloatingSide: PanelSide;
  panelOpen: boolean;
  panelFloating: boolean;
}

function viewportWidth(): number {
  if (typeof document === 'undefined') return 1440;
  return document.documentElement.clientWidth || window.innerWidth || 1440;
}

function readPreferences() {
  if (typeof window === 'undefined') {
    return parseWorkspaceLayout(null, 1440);
  }
  try {
    return parseWorkspaceLayout(
      window.localStorage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY),
      viewportWidth(),
    );
  } catch {
    return parseWorkspaceLayout(null, viewportWidth());
  }
}

/**
 * Layout preferences live separately from project selection and editor state.
 * Only the panel width/side preference is persisted; reopening a project must
 * not unexpectedly reopen a floating inspector or change the canvas layout.
 */
export function useWorkspaceLayout() {
  const [layout, setLayout] = useState<WorkspaceLayoutState>(() => ({
    ...readPreferences(),
    panelOpen: true,
    panelFloating: false,
  }));
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const [isResizing, setIsResizing] = useState(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const onResize = () => {
      const width = viewportWidth();
      setLayout((current) => {
        const panelWidth = current.panelWidthCustom
          ? clampPanelWidth(current.panelWidth, width)
          : defaultPanelWidth(width);
        return panelWidth === current.panelWidth ? current : { ...current, panelWidth };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        WORKSPACE_LAYOUT_STORAGE_KEY,
        JSON.stringify({
          panelWidth: layout.panelWidth,
          panelWidthCustom: layout.panelWidthCustom,
          panelFloatingSide: layout.panelFloatingSide,
        }),
      );
    } catch {
      // Storage can be disabled; the layout still works for this session.
    }
  }, [layout.panelFloatingSide, layout.panelWidth, layout.panelWidthCustom]);

  useEffect(
    () => () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    },
    [],
  );

  const setPanelOpen = useCallback<Dispatch<SetStateAction<boolean>>>((value) => {
    setLayout((current) => ({
      ...current,
      panelOpen: typeof value === 'function' ? value(current.panelOpen) : value,
    }));
  }, []);

  const setPanelFloating = useCallback<Dispatch<SetStateAction<boolean>>>((value) => {
    setLayout((current) => ({
      ...current,
      panelFloating: typeof value === 'function' ? value(current.panelFloating) : value,
    }));
  }, []);

  const setPanelFloatingSide = useCallback<Dispatch<SetStateAction<PanelSide>>>((value) => {
    setLayout((current) => ({
      ...current,
      panelFloatingSide:
        typeof value === 'function' ? value(current.panelFloatingSide) : value,
    }));
  }, []);

  const beginPanelResize = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !layoutRef.current.panelOpen) return;
    event.preventDefault();
    event.stopPropagation();
    dragCleanupRef.current?.();

    const startWidth = layoutRef.current.panelWidth;
    const side = layoutRef.current.panelFloating
      ? layoutRef.current.panelFloatingSide
      : 'right';
    const startClientX = event.clientX;
    const width = viewportWidth();
    setIsResizing(true);

    const removeListeners = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    const move = (moveEvent: PointerEvent) => {
      const panelWidth = panelWidthFromDrag(
        startWidth,
        startClientX,
        moveEvent.clientX,
        side,
        width,
      );
      setLayout((current) => ({
        ...current,
        panelWidth,
        panelWidthCustom: true,
      }));
    };
    const end = () => {
      removeListeners();
      dragCleanupRef.current = null;
      setIsResizing(false);
    };
    dragCleanupRef.current = removeListeners;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }, []);

  const resizePanelBy = useCallback((delta: number) => {
    setLayout((current) => {
      const side = current.panelFloating ? current.panelFloatingSide : 'right';
      const direction = side === 'right' ? -1 : 1;
      return {
        ...current,
        panelWidth: clampPanelWidth(
          current.panelWidth + delta * direction,
          viewportWidth(),
        ),
        panelWidthCustom: true,
      };
    });
  }, []);

  const resetPanelWidth = useCallback(() => {
    setLayout((current) => ({
      ...current,
      panelWidth: defaultPanelWidth(viewportWidth()),
      panelWidthCustom: false,
    }));
  }, []);

  const workspaceStyle = useMemo(
    () => ({ '--panel-width': `${layout.panelWidth}px` }) as CSSProperties,
    [layout.panelWidth],
  );

  return {
    ...layout,
    isResizing,
    workspaceStyle,
    setPanelOpen,
    setPanelFloating,
    setPanelFloatingSide,
    beginPanelResize,
    resizePanelBy,
    resetPanelWidth,
  };
}
