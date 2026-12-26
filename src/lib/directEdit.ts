export interface DirectEditFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  logicalWidth: number;
  logicalHeight: number;
}

export interface DirectEditPoint {
  x: number;
  y: number;
}

export type DirectEditCommand =
  | {
      type: 'move' | 'resize' | 'rotate' | 'corner';
      target: string;
      property: string;
      value: unknown;
    }
  | { type: 'edit-text'; target: string; value: string };

export interface DirectEditController {
  /** Convert a browser pointer position into the canvas logical coordinate system. */
  point(clientX: number, clientY: number): DirectEditPoint | null;
  /** Convert a CSS-pixel delta into the same logical coordinate system. */
  delta(dx: number, dy: number): DirectEditPoint;
  /** Dispatch one direct-manipulation command to the document editor. */
  dispatch(command: DirectEditCommand): void;
}

/**
 * Shared coordinate adapter for direct manipulation surfaces.
 *
 * Keeping this separate from picking and rendering means scene and card
 * editors can use exactly the same pointer math without changing document data.
 */
export function createDirectEditController(
  frame: DirectEditFrame,
  onCommand: (command: DirectEditCommand) => void = () => undefined,
): DirectEditController {
  const usable = () =>
    frame.width > 0 &&
    frame.height > 0 &&
    frame.logicalWidth > 0 &&
    frame.logicalHeight > 0;
  return {
    point(clientX, clientY) {
      if (!usable()) return null;
      return {
        x: ((clientX - frame.left) / frame.width) * frame.logicalWidth,
        y: ((clientY - frame.top) / frame.height) * frame.logicalHeight,
      };
    },
    delta(dx, dy) {
      if (!usable()) return { x: 0, y: 0 };
      return {
        x: (dx / frame.width) * frame.logicalWidth,
        y: (dy / frame.height) * frame.logicalHeight,
      };
    },
    dispatch(command) {
      onCommand(command);
    },
  };
}
