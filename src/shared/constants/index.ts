import type { BoardSizePreset, ShortcutSettings, ToolId } from '../types';

export const ACCENT_COLOR = '#3B82F6';

export const DEFAULT_SHORTCUTS: ShortcutSettings = {
  toggleBoard: 'Ctrl+Shift+Alt+Z',
  closeBoard: 'Ctrl+Shift+Alt+Esc',
  clearBoard: 'Ctrl+Shift+Alt+E',
  exportBoard: 'Ctrl+Shift+Alt+P',
  settings: 'Ctrl+Shift+Alt+S',
};

/** Single-key shortcuts for switching tools while the board has focus. */
export const TOOL_SHORTCUTS: Record<ToolId, string> = {
  pen: 'P',
  rectangle: 'R',
  ellipse: 'O',
  triangle: 'G',
  arrow: 'A',
  line: 'L',
  text: 'T',
  eraser: 'E',
  image: 'I',
  screenshot: 'C',
};

export const MIN_SCALE = 0.2;
export const MAX_SCALE = 8;

export const TOOL_IDS: readonly ToolId[] = [
  'pen',
  'rectangle',
  'ellipse',
  'triangle',
  'arrow',
  'line',
  'text',
  'eraser',
  'image',
  'screenshot',
] as const;

/** Tools collected in the shape flyout instead of the main toolbar. */
export const SHAPE_TOOL_IDS: readonly ToolId[] = [
  'rectangle',
  'ellipse',
  'triangle',
  'arrow',
  'line',
] as const;

/** Tools kept on the compact main toolbar. */
export const PRIMARY_TOOL_IDS: readonly ToolId[] = [
  'pen',
  'text',
  'eraser',
  'screenshot',
] as const;

/**
 * Preset ratios describe the share of the display work area the board
 * CONTENT (canvas) covers, not a linear scale factor. Width and height both
 * use the square root so "half" is 50% of the screen area and "quarter" is
 * 25%, while keeping the display's aspect ratio.
 */
export const BOARD_SIZE_PRESETS: Record<BoardSizePreset, number> = {
  full: 1,
  half: Math.SQRT1_2,
  quarter: 0.5,
};

/**
 * Transparent inset between the board window bounds and the visible board
 * content. Kept in sync with `.frame { inset: 8px }` in Board.module.css so
 * size presets can compensate for it and deliver true on-screen sizes.
 */
export const BOARD_FRAME_INSET = 8;

/** Quick swatches shown in the color picker sidebar (Adobe-style recent colors). */
export const COLOR_SWATCHES = [
  '#111827',
  '#4B5563',
  '#FFFFFF',
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#F97316',
  '#84CC16',
] as const;

export const DEFAULT_PEN_WIDTH = 3;
export const DEFAULT_SHAPE_WIDTH = 2;
export const DEFAULT_FONT_SIZE = 20;
export const DEFAULT_PEN_RADIUS = 3;
export const DEFAULT_PEN_RECT_WIDTH = 8;
export const DEFAULT_PEN_RECT_HEIGHT = 8;
