export type PanelSide = 'right' | 'left';

export interface WorkspaceLayoutPreferences {
  panelWidth: number;
  /** False means the responsive default should continue to follow the viewport. */
  panelWidthCustom: boolean;
  panelFloatingSide: PanelSide;
}

export const WORKSPACE_LAYOUT_STORAGE_KEY = 'present-studio.workspace-layout.v1';
export const DEFAULT_PANEL_WIDTH = 372;
export const COMPACT_PANEL_WIDTH = 330;
export const MIN_PANEL_WIDTH = 240;
export const MAX_PANEL_WIDTH = 560;

function viewportOrFallback(viewportWidth: number): number {
  return Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1440;
}

export function defaultPanelWidth(viewportWidth: number): number {
  return viewportOrFallback(viewportWidth) <= 1180
    ? COMPACT_PANEL_WIDTH
    : DEFAULT_PANEL_WIDTH;
}

/** Leave room for the stage, toolbar and timeline while docking a panel. */
export function maximumPanelWidth(viewportWidth: number): number {
  const viewport = viewportOrFallback(viewportWidth);
  return Math.max(MIN_PANEL_WIDTH, Math.min(MAX_PANEL_WIDTH, viewport - 360));
}

export function clampPanelWidth(width: number, viewportWidth: number): number {
  const fallback = defaultPanelWidth(viewportWidth);
  const value = Number.isFinite(width) ? width : fallback;
  return Math.round(
    Math.min(maximumPanelWidth(viewportWidth), Math.max(MIN_PANEL_WIDTH, value)),
  );
}

/**
 * The inner edge of a right-hand RTL panel moves left when it gets wider;
 * the inner edge of a left-hand floating panel moves right.
 */
export function panelWidthFromDrag(
  startWidth: number,
  startClientX: number,
  clientX: number,
  side: PanelSide,
  viewportWidth: number,
): number {
  const delta = side === 'right' ? startClientX - clientX : clientX - startClientX;
  return clampPanelWidth(startWidth + delta, viewportWidth);
}

/** Parse only preferences; open/floating/selection state is intentionally not persisted. */
export function parseWorkspaceLayout(
  raw: string | null,
  viewportWidth: number,
): WorkspaceLayoutPreferences {
  let value: unknown = null;
  if (raw) {
    try {
      value = JSON.parse(raw);
    } catch {
      value = null;
    }
  }
  const record =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const custom = record.panelWidthCustom === true;
  const storedWidth = typeof record.panelWidth === 'number' ? record.panelWidth : NaN;
  return {
    panelWidth: clampPanelWidth(custom ? storedWidth : defaultPanelWidth(viewportWidth), viewportWidth),
    panelWidthCustom: custom,
    panelFloatingSide: record.panelFloatingSide === 'left' ? 'left' : 'right',
  };
}
