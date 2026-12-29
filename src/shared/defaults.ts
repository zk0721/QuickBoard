import {
  DEFAULT_FONT_SIZE,
  DEFAULT_PEN_RADIUS,
  DEFAULT_PEN_RECT_HEIGHT,
  DEFAULT_PEN_RECT_WIDTH,
  DEFAULT_PEN_WIDTH,
  DEFAULT_SHAPE_WIDTH,
  DEFAULT_SHORTCUTS,
} from './constants';
import type { AppSettings } from './types';

/** Single source of truth for default settings (shared by main and renderer). */
export const DEFAULT_SETTINGS: AppSettings = {
  language: 'zh-TW',
  boardSize: 'full',
  shortcuts: { ...DEFAULT_SHORTCUTS },
  skipTaskbar: false,
  toolbarPosition: null,
  boardBounds: null,
  penWidth: DEFAULT_PEN_WIDTH,
  shapeWidth: DEFAULT_SHAPE_WIDTH,
  fontSize: DEFAULT_FONT_SIZE,
  penColor: '#111827',
  shapeColor: '#111827',
  textColor: '#111827',
  shapeFilled: false,
  eraserMode: 'object',
  captureRect: null,
  penTip: 'circle',
  penRadius: DEFAULT_PEN_RADIUS,
  penRectWidth: DEFAULT_PEN_RECT_WIDTH,
  penRectHeight: DEFAULT_PEN_RECT_HEIGHT,
  penOpacity: 100,
  shapeOpacity: 100,
  textOpacity: 100,
  lockAfterSeconds: 1,
  lockAfterDraw: true,
};
