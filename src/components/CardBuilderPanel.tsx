// Compatibility entry point: the canvas-first implementation lives in
// `CardCanvasEditor`; keep the old import path stable for the app and tests.
export { CardBuilderPanel, CardBuilderSidebar } from './CardCanvasEditor';
export type { CardBuilderPanelProps } from './CardCanvasEditor';
