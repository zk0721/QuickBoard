import type {
  AppSettings,
  BoardObject,
  Point,
  Rect,
  ScreenCaptureInfo,
  TextObject,
  ToolId,
} from '../../../shared/types';
import type { Viewport } from './Viewport';

export interface ToolContext {
  viewport: Viewport;
  settings: AppSettings;
  objects: BoardObject[];
  selectedId: string | null;
  imageCache: Map<string, HTMLImageElement>;
  capture: ScreenCaptureInfo | null;
  viewportSize: { width: number; height: number };
  /** Tools emit UI-side effects without coupling to React or controller internals. */
  emitEffect: (effect: ToolEffect) => void;
}

export type ToolEffect =
  | { type: 'editText'; object: TextObject; screenPoint: Point; world: Point }
  | { type: 'deleteObjects'; ids: string[] }
  | { type: 'updateObject'; object: BoardObject }
  | { type: 'addObject'; object: BoardObject }
  | { type: 'beginCapture' }
  | { type: 'saveCapture'; crop: Rect; name: string }
  | { type: 'exitCapture' }
  | { type: 'toast'; messageKey: string };

export interface PointerInfo {
  /** World-space pointer position. */
  world: Point;
  /** Screen-space (canvas-local CSS pixel) pointer position. */
  screen: Point;
  button: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  /** Alt constrains shapes to regular proportions (square / circle / equilateral triangle). */
  altKey: boolean;
  detail: number;
}

/** Mutable transient state owned by a tool while a gesture is in progress. */
export interface ToolInteraction {
  toolId: ToolId;
  startedAt: number;
  origin?: Point;
  current?: Point;
  draft?: BoardObject | null;
  selectionRect?: Rect | null;
  meta?: Record<string, string | number | boolean | null>;
}

export interface ToolRenderState {
  context: ToolContext;
  interaction: ToolInteraction | null;
}

/**
 * Plugin contract. Every board tool implements this interface and registers via
 * ToolRegistry.register(). Adding a new tool never requires editing the engine.
 */
export interface Tool {
  readonly id: ToolId;
  readonly icon: string;
  readonly labelKey: string;
  onPointerDown(ctx: ToolContext, info: PointerInfo): ToolInteraction | null;
  onPointerMove(ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction | null): void;
  onPointerUp(ctx: ToolContext, info: PointerInfo, interaction: ToolInteraction | null): void;
  render(ctx2d: CanvasRenderingContext2D, state: ToolRenderState): void;
  serialize(interaction: ToolInteraction | null): BoardObject | BoardObject[] | null;
  hitTest(state: ToolContext, point: Point): string | null;
}
