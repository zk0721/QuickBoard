import { ACCENT_COLOR, TOOL_SHORTCUTS } from '../../../shared/constants';
import type {
  AppSettings,
  BoardObject,
  BoardRecord,
  BoardSnapshot,
  ExportChoice,
  ExportRenderPayload,
  Point,
  Rect,
  ScreenCaptureInfo,
  TextObject,
  ToolId,
} from '../../../shared/types';
import { ImageTool } from '../tools/ImageTool';
import { TextTool } from '../tools/TextTool';
import { computeObjectsBounds, scaleObject, translateObject } from '../objects/geometry';
import { ensureImageLoaded, renderObject, type ImageCache } from '../objects/renderer';
import { useBoardStore } from '../store';
import { handleForScreenPoint, hitTestWithTool, type SelectionHandle } from './HitTest';
import { RenderLoop } from './RenderLoop';
import { toolRegistry, type ToolRegistry } from './ToolRegistry';
import type { PointerInfo, ToolContext, ToolEffect, ToolInteraction } from './types';
import { Viewport } from './Viewport';

export interface ControllerHooks {
  onEditText: (object: TextObject, screenPoint: Point, world: Point) => void;
  onExportRequest: () => void;
  onCaptureStart: (capture: ScreenCaptureInfo, boardBounds: Rect) => void;
  onCaptureEnd: () => void;
  onToast: (messageKey: string) => void;
}

type GestureMode = 'none' | 'tool' | 'pan' | 'move' | 'resize' | 'window';

interface Gesture {
  mode: GestureMode;
  interaction: ToolInteraction | null;
  before: BoardSnapshot | null;
  lastScreen: Point;
  /** Absolute screen coordinates, used while dragging the frameless window. */
  lastAbsolute: Point;
  dragObjectId: string | null;
  originalObject: BoardObject | null;
  handle: SelectionHandle | null;
}

const LOCKABLE = new Set<BoardObject['type']>(['stroke', 'shape']);

export class BoardController {
  readonly viewport = new Viewport();
  readonly imageCache: ImageCache = new Map();
  private readonly loop: RenderLoop;
  private canvas: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private cssWidth = 0;
  private cssHeight = 0;
  private dpr = 1;
  private spacePressed = false;
  private capture: ScreenCaptureInfo | null = null;
  private captureBoardBounds: Rect | null = null;
  private readonly lockTimers = new Set<number>();
  private gesture: Gesture = this.emptyGesture();

  constructor(
    private readonly hooks: ControllerHooks,
    private readonly registry: ToolRegistry = toolRegistry,
  ) {
    this.loop = new RenderLoop(() => this.draw());
    this.viewport.subscribe(() => this.requestRender());
    useBoardStore.subscribe(() => this.requestRender());
  }

  private emptyGesture(): Gesture {
    return {
      mode: 'none',
      interaction: null,
      before: null,
      lastScreen: { x: 0, y: 0 },
      lastAbsolute: { x: 0, y: 0 },
      dragObjectId: null,
      originalObject: null,
      handle: null,
    };
  }

  attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx2d = canvas.getContext('2d');
    this.resizeToWindow();
    this.loop.start();
  }

  detach(): void {
    this.loop.stop();
    for (const timer of this.lockTimers) window.clearTimeout(timer);
    this.lockTimers.clear();
    this.canvas = null;
    this.ctx2d = null;
  }

  resizeToWindow(): void {
    if (!this.canvas) return;
    // Size the backing store from the frame element. CSS keeps the canvas at
    // 100% of the frame, so resizing the window always tracks the real area
    // (writing an inline pixel width here would freeze the canvas size).
    const frame = this.canvas.parentElement;
    const width = frame?.clientWidth || this.canvas.clientWidth || window.innerWidth;
    const height = frame?.clientHeight || this.canvas.clientHeight || window.innerHeight;
    this.cssWidth = width;
    this.cssHeight = height;
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(height * this.dpr));
    this.requestRender();
  }

  requestRender(): void {
    this.loop.request();
  }

  private snapshot(): BoardSnapshot {
    const state = useBoardStore.getState();
    return { objects: structuredClone(state.objects), selectedId: state.selectedId };
  }

  private buildToolContext(): ToolContext {
    const state = useBoardStore.getState();
    return {
      viewport: this.viewport,
      settings: state.settings,
      objects: state.objects,
      selectedId: state.selectedId,
      imageCache: this.imageCache,
      capture: this.capture,
      viewportSize: { width: this.cssWidth, height: this.cssHeight },
      emitEffect: (effect) => this.handleEffect(effect),
    };
  }

  private handleEffect(effect: ToolEffect): void {
    const store = useBoardStore.getState();
    switch (effect.type) {
      case 'editText':
        this.hooks.onEditText(effect.object, effect.screenPoint, effect.world);
        break;
      case 'deleteObjects':
        store.deleteObjects(effect.ids);
        break;
      case 'updateObject':
        store.updateObject(effect.object);
        break;
      case 'addObject':
        store.addObject(effect.object);
        break;
      case 'saveCapture':
        void this.saveCaptureCrop(effect.crop, effect.name);
        break;
      case 'exitCapture':
        this.exitCapture();
        break;
      case 'toast':
        this.hooks.onToast(effect.messageKey);
        break;
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Pointer handling                                                          */
  /* ------------------------------------------------------------------------ */

  private makePointerInfo(e: PointerEvent, screen: Point, world: Point): PointerInfo {
    return {
      world,
      screen,
      button: e.button,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey || e.metaKey,
      altKey: e.altKey,
      detail: e.detail,
    };
  }

  onPointerDown(e: PointerEvent): void {
    if (!this.canvas) return;
    const screen = this.localPoint(e);
    const world = this.viewport.screenToWorld(screen);
    const state = useBoardStore.getState();
    const info = this.makePointerInfo(e, screen, world);
    this.gesture.lastScreen = screen;
    this.gesture.lastAbsolute = { x: e.screenX, y: e.screenY };
    this.canvas.setPointerCapture(e.pointerId);

    // Capture mode: always delegate to screenshot tool.
    if (this.capture) {
      const tool = this.registry.get('screenshot');
      this.gesture = {
        ...this.emptyGesture(),
        mode: 'tool',
        interaction: tool?.onPointerDown(this.buildToolContext(), info) ?? null,
        before: this.snapshot(),
        lastScreen: screen,
        lastAbsolute: { x: e.screenX, y: e.screenY },
      };
      return;
    }

    // Space-drag or middle button pans the viewport.
    if (this.spacePressed || e.button === 1) {
      this.gesture = { ...this.emptyGesture(), mode: 'pan', lastScreen: screen };
      return;
    }

    // Right-click selects an object (never opens a native menu).
    if (e.button === 2) {
      const hitId = hitTestWithTool(this.registry.get(state.activeToolId), this.buildToolContext(), world);
      state.select(hitId);
      this.requestRender();
      return;
    }

    if (e.button !== 0) return;

    // Ctrl + left drag moves the whole frameless board window on screen.
    if (info.ctrlKey) {
      this.gesture = {
        ...this.emptyGesture(),
        mode: 'window',
        lastScreen: screen,
        lastAbsolute: { x: e.screenX, y: e.screenY },
      };
      return;
    }

    // Selection resize handles.
    if (state.selectedId) {
      const selected = state.objects.find((obj) => obj.id === state.selectedId);
      if (selected && !selected.locked) {
        const handle = handleForScreenPoint(selected.bounds, screen, this.viewport);
        if (handle) {
          this.gesture = {
            ...this.emptyGesture(),
            mode: 'resize',
            before: this.snapshot(),
            lastScreen: screen,
            dragObjectId: selected.id,
            originalObject: structuredClone(selected),
            handle,
          };
          return;
        }
      }
    }

    const activeTool = this.registry.get(state.activeToolId);
    const directTool = activeTool?.id === 'eraser' || activeTool?.id === 'screenshot' || activeTool?.id === 'image';
    if (!directTool && !e.altKey) {
      const hitId = hitTestWithTool(activeTool, this.buildToolContext(), world);
      if (hitId) {
        const obj = state.objects.find((item) => item.id === hitId) ?? null;
        state.select(hitId);
        if (obj?.locked) {
          // Auto-locked objects stay put; U unlocks the current selection.
          this.gesture = this.emptyGesture();
          return;
        }
        this.gesture = {
          ...this.emptyGesture(),
          mode: 'move',
          before: this.snapshot(),
          lastScreen: screen,
          dragObjectId: hitId,
          originalObject: obj ? structuredClone(obj) : null,
        };
        return;
      }
      state.select(null);
    }

    const interaction = activeTool?.onPointerDown(this.buildToolContext(), info) ?? null;
    this.gesture = {
      ...this.emptyGesture(),
      mode: 'tool',
      interaction,
      before: this.snapshot(),
      lastScreen: screen,
      lastAbsolute: { x: e.screenX, y: e.screenY },
    };
  }

  onPointerMove(e: PointerEvent): void {
    if (!this.canvas) return;
    const screen = this.localPoint(e);
    const world = this.viewport.screenToWorld(screen);
    const info = this.makePointerInfo(e, screen, world);
    const store = useBoardStore.getState();
    const g = this.gesture;

    if (g.mode === 'window') {
      // Use absolute screen coordinates so moving the window does not feed
      // back into the delta (canvas-local coordinates shift with the window).
      const dx = e.screenX - g.lastAbsolute.x;
      const dy = e.screenY - g.lastAbsolute.y;
      g.lastAbsolute = { x: e.screenX, y: e.screenY };
      if (dx !== 0 || dy !== 0) void window.boardApi.moveBoardBy(dx, dy);
      return;
    }

    if (g.mode === 'pan') {
      this.viewport.pan(screen.x - g.lastScreen.x, screen.y - g.lastScreen.y);
      g.lastScreen = screen;
      return;
    }

    if (g.mode === 'move' && g.originalObject && g.dragObjectId) {
      const dx = (screen.x - g.lastScreen.x) / this.viewport.get().scale;
      const dy = (screen.y - g.lastScreen.y) / this.viewport.get().scale;
      const moved = translateObject(g.originalObject, dx, dy);
      g.originalObject = moved;
      store.updateObject(moved);
      g.lastScreen = screen;
      return;
    }

    if (g.mode === 'resize' && g.originalObject && g.handle) {
      const dx = (screen.x - g.lastScreen.x) / this.viewport.get().scale;
      const dy = (screen.y - g.lastScreen.y) / this.viewport.get().scale;
      const b = g.originalObject.bounds;
      let next: Rect = { ...b };
      if (g.handle === 'se') next.width += dx;
      if (g.handle === 'sw') {
        next.x += dx;
        next.width -= dx;
      }
      if (g.handle === 'ne') {
        next.y += dy;
        next.height -= dy;
      }
      if (g.handle === 'nw') {
        next.x += dx;
        next.y += dy;
        next.width -= dx;
        next.height -= dy;
      }
      if (next.width < 8) {
        next.x = g.handle === 'se' || g.handle === 'ne' ? b.x : b.x + b.width - 8;
        next.width = 8;
      }
      if (next.height < 8) {
        next.y = g.handle === 'se' || g.handle === 'sw' ? b.y : b.y + b.height - 8;
        next.height = 8;
      }
      store.updateObject(scaleObject(g.originalObject, b, next));
      return;
    }

    if (g.mode === 'tool' && g.interaction) {
      const tool = this.registry.get(g.interaction.toolId);
      tool?.onPointerMove(this.buildToolContext(), info, g.interaction);
      this.requestRender();
    }
  }

  onPointerUp(e: PointerEvent): void {
    if (!this.canvas) return;
    const screen = this.localPoint(e);
    const world = this.viewport.screenToWorld(screen);
    const info = this.makePointerInfo(e, screen, world);
    const g = this.gesture;
    const store = useBoardStore.getState();

    if (g.mode === 'tool' && g.interaction) {
      const tool = this.registry.get(g.interaction.toolId);
      tool?.onPointerUp(this.buildToolContext(), info, g.interaction);
      const result = tool?.serialize(g.interaction);
      const added: BoardObject[] = Array.isArray(result)
        ? result
        : result
          ? [result]
          : [];
      for (const object of added) store.addObject(object);
      this.scheduleLock(added.filter((obj) => LOCKABLE.has(obj.type)).map((obj) => obj.id));
    }

    if (g.before && (g.mode === 'tool' || g.mode === 'move' || g.mode === 'resize')) {
      store.commitHistoryIfChanged(g.before);
    }

    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
    this.gesture = this.emptyGesture();
    this.requestRender();
  }

  /** Fresh strokes/shapes stop being draggable after the configured delay. */
  private scheduleLock(ids: string[]): void {
    if (ids.length === 0) return;
    const settings = useBoardStore.getState().settings;
    if (!settings.lockAfterDraw) return;
    const delay = Math.max(0, settings.lockAfterSeconds * 1000);
    const timer = window.setTimeout(() => {
      this.lockTimers.delete(timer);
      const store = useBoardStore.getState();
      for (const id of ids) {
        if (store.objects.some((obj) => obj.id === id)) store.setObjectLocked(id, true);
      }
      this.requestRender();
    }, delay);
    this.lockTimers.add(timer);
  }

  onWheel(e: WheelEvent): void {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0018);
      this.viewport.zoomAt(factor, this.localPoint(e));
    } else if (this.capture) {
      // Do not pan while selecting a capture region.
      return;
    } else {
      e.preventDefault();
      this.viewport.pan(-e.deltaX, -e.deltaY);
    }
  }

  onKeyDown(e: KeyboardEvent): void {
    const store = useBoardStore.getState();
    if (e.code === 'Space' && !isEditable(e.target)) {
      this.spacePressed = true;
      e.preventDefault();
      return;
    }
    if (isEditable(e.target)) return;

    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) store.redo();
      else store.undo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      store.redo();
      return;
    }
    if (mod && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      this.viewport.zoomBy(1.15, this.cssWidth, this.cssHeight);
      return;
    }
    if (mod && (e.key === '-' || e.key === '_')) {
      e.preventDefault();
      this.viewport.zoomBy(1 / 1.15, this.cssWidth, this.cssHeight);
      return;
    }
    if (mod && e.key === '0') {
      e.preventDefault();
      this.viewport.reset();
      return;
    }
    if (!mod && !e.altKey) {
      // Single-letter tool shortcuts, shown in every tool's tooltip.
      const key = e.key.length === 1 ? e.key.toUpperCase() : '';
      const match = (Object.keys(TOOL_SHORTCUTS) as ToolId[]).find(
        (id) => TOOL_SHORTCUTS[id] === key,
      );
      if (match) {
        e.preventDefault();
        this.setTool(match);
        return;
      }
      if (key === 'U' && store.selectedId) {
        e.preventDefault();
        store.setObjectLocked(store.selectedId, false);
        return;
      }
    }
    if (e.key === '[' && store.selectedId) {
      e.preventDefault();
      store.moveLayer(store.selectedId, -1);
      return;
    }
    if (e.key === ']' && store.selectedId) {
      e.preventDefault();
      store.moveLayer(store.selectedId, 1);
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && store.selectedId) {
      e.preventDefault();
      const before = this.snapshot();
      store.deleteObjects([store.selectedId]);
      store.commitHistoryIfChanged(before);
      return;
    }
    if (e.key === 'Escape') {
      if (this.capture) this.exitCapture();
      else store.select(null);
    }
  }

  onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'Space') this.spacePressed = false;
  }

  onDoubleClick(e: MouseEvent): void {
    if (this.capture) return;
    const store = useBoardStore.getState();
    const screen = this.localPoint(e);
    const world = this.viewport.screenToWorld(screen);
    const hitId = hitTestWithTool(undefined, this.buildToolContext(), world);
    const obj = store.objects.find((item) => item.id === hitId);
    if (obj?.type === 'text') {
      this.hooks.onEditText(obj, screen, world);
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Commands                                                                  */
  /* ------------------------------------------------------------------------ */

  setTool(id: ToolId): void {
    useBoardStore.getState().setTool(id);
    if (id === 'screenshot' && !this.capture) {
      void this.beginCapture();
    } else if (id !== 'screenshot' && this.capture) {
      this.exitCapture();
    }
  }

  clearBoard(): void {
    if (this.capture) this.exitCapture();
    useBoardStore.getState().clear();
  }

  /** Start a brand new board (on summon / after closing). */
  newBoard(): void {
    if (this.capture) this.exitCapture();
    for (const timer of this.lockTimers) window.clearTimeout(timer);
    this.lockTimers.clear();
    useBoardStore.getState().newBoard();
    this.viewport.reset();
    this.requestRender();
  }

  /** Load a saved board from the board library. */
  loadBoard(record: BoardRecord): void {
    if (this.capture) this.exitCapture();
    for (const timer of this.lockTimers) window.clearTimeout(timer);
    this.lockTimers.clear();
    useBoardStore.getState().loadBoard(record.objects);
    this.viewport.set(record.viewport ?? { scale: 1, offsetX: 0, offsetY: 0 });
    this.requestRender();
  }

  /**
   * Commit a text edit at an explicit WORLD point. Passing the screen point
   * here was the root cause of text landing at the wrong place after pan/zoom.
   */
  commitTextEdit(_object: TextObject, text: string, world: Point, replaceId?: string): void {
    const store = useBoardStore.getState();
    const tool = this.registry.require('text') as TextTool;
    const updated = tool.createTextObject(this.buildToolContext(), world, text, replaceId);
    if (!text.trim()) {
      if (replaceId) {
        const before = this.snapshot();
        store.deleteObjects([replaceId]);
        store.commitHistoryIfChanged(before);
      }
      return;
    }
    const before = this.snapshot();
    if (replaceId) store.updateObject(updated);
    else store.addObject(updated);
    store.commitHistoryIfChanged(before);
  }

  async dropLibraryImage(payload: {
    libraryId: string;
    name: string;
    screenPoint: Point;
  }): Promise<void> {
    const dataUrl = await window.boardApi.getLibraryImageDataUrl(payload.libraryId);
    if (!dataUrl) return;
    const img = await ensureImageLoaded(dataUrl, this.imageCache);
    if (!img) return;
    const tool = this.registry.require('image') as ImageTool;
    const object = tool.createImageObject(this.buildToolContext(), this.viewport.screenToWorld(payload.screenPoint), {
      dataUrl,
      filePath: (await window.boardApi.getLibraryImagePath(payload.libraryId)) ?? '',
      libraryId: payload.libraryId,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      name: payload.name,
    });
    const before = this.snapshot();
    useBoardStore.getState().addObject(object);
    useBoardStore.getState().commitHistoryIfChanged(before);
  }

  async beginCapture(): Promise<void> {
    const capture = await window.boardApi.captureScreen();
    if (!capture) {
      this.hooks.onToast('capture.failed');
      useBoardStore.getState().setTool('pen');
      return;
    }
    const boardBounds = await window.boardApi.getBoardBounds();
    this.capture = capture;
    this.captureBoardBounds = boardBounds;
    this.hooks.onCaptureStart(capture, boardBounds);
    this.requestRender();
  }

  exitCapture(): void {
    this.capture = null;
    this.gesture.interaction = null;
    this.hooks.onCaptureEnd();
    if (useBoardStore.getState().activeToolId === 'screenshot') {
      useBoardStore.getState().setTool('pen');
    }
    this.requestRender();
  }

  private async saveCaptureCrop(crop: Rect, name: string): Promise<void> {
    if (!this.capture) return;
    const img = await ensureImageLoaded(this.capture.dataUrl, this.imageCache);
    if (!img) {
      this.exitCapture();
      return;
    }
    const bb = this.captureBoardBounds ?? (await window.boardApi.getBoardBounds());
    const scaleX = this.capture.width / Math.max(1, this.capture.bounds.width);
    const scaleY = this.capture.height / Math.max(1, this.capture.bounds.height);
    const sx = (bb.x + 8 - this.capture.bounds.x + crop.x) * scaleX;
    const sy = (bb.y + 8 - this.capture.bounds.y + crop.y) * scaleY;
    const sw = Math.max(1, crop.width * scaleX);
    const sh = Math.max(1, crop.height * scaleY);
    const off = document.createElement('canvas');
    off.width = Math.round(sw);
    off.height = Math.round(sh);
    const offCtx = off.getContext('2d');
    if (offCtx) {
      offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, off.width, off.height);
      await window.boardApi.addLibraryImageDataUrl(off.toDataURL('image/png'), name);
    }
    this.exitCapture();
    this.hooks.onToast('capture.saved');
  }

  /** Render the current board to a PNG payload (called while the board is hidden). */
  async exportBoardData(choice: ExportChoice): Promise<ExportRenderPayload> {
    const state = useBoardStore.getState();
    const contentBounds = computeObjectsBounds(state.objects);
    const padding = 24;
    const bounds: Rect = contentBounds ?? { x: 0, y: 0, width: this.cssWidth, height: this.cssHeight };
    const width = Math.max(1, Math.ceil(bounds.width + padding * 2));
    const height = Math.max(1, Math.ceil(bounds.height + padding * 2));
    const originX = bounds.x - padding;
    const originY = bounds.y - padding;

    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const offCtx = off.getContext('2d');
    if (!offCtx) throw new Error('Canvas unavailable');

    if (choice.background === 'screen') {
      const capture = await window.boardApi.captureScreen();
      if (capture) {
        const desktop = await ensureImageLoaded(capture.dataUrl, this.imageCache);
        if (desktop) {
          const vp = this.viewport.get();
          const boardBounds = await window.boardApi.getBoardBounds();
          const imgScaleX = capture.width / Math.max(1, capture.bounds.width);
          const imgScaleY = capture.height / Math.max(1, capture.bounds.height);
          const sx = (boardBounds.x + 8 - capture.bounds.x + originX * vp.scale + vp.offsetX) * imgScaleX;
          const sy = (boardBounds.y + 8 - capture.bounds.y + originY * vp.scale + vp.offsetY) * imgScaleY;
          const sw = width * vp.scale * imgScaleX;
          const sh = height * vp.scale * imgScaleY;
          if (sw > 1 && sh > 1 && sx + sw > 0 && sy + sh > 0) {
            offCtx.drawImage(desktop, sx, sy, sw, sh, 0, 0, width, height);
          } else {
            offCtx.drawImage(desktop, 0, 0, width, height);
          }
        }
      }
    }

    offCtx.save();
    offCtx.translate(-originX, -originY);
    for (const obj of state.objects) {
      renderObject(offCtx, obj, this.imageCache, 1);
    }
    offCtx.restore();

    return { pngDataUrl: off.toDataURL('image/png'), width, height };
  }

  getSetting(): AppSettings {
    return useBoardStore.getState().settings;
  }

  /* ------------------------------------------------------------------------ */
  /* Rendering                                                                 */
  /* ------------------------------------------------------------------------ */

  private draw(): void {
    if (!this.ctx2d) return;
    const ctx = this.ctx2d;
    const { scale, offsetX, offsetY } = this.viewport.get();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    if (this.capture) {
      // Background screenshot is rendered behind the canvas; only draw selection.
      const tool = this.registry.get('screenshot');
      ctx.setTransform(this.dpr * scale, 0, 0, this.dpr * scale, this.dpr * offsetX, this.dpr * offsetY);
      tool?.render(ctx, { context: this.buildToolContext(), interaction: this.gesture.interaction });
      return;
    }

    ctx.setTransform(this.dpr * scale, 0, 0, this.dpr * scale, this.dpr * offsetX, this.dpr * offsetY);
    const context = this.buildToolContext();
    const state = useBoardStore.getState();
    for (const obj of state.objects) {
      renderObject(ctx, obj, this.imageCache, scale, () => this.requestRender());
    }

    const activeTool = this.registry.get(state.activeToolId);
    activeTool?.render(ctx, { context, interaction: this.gesture.interaction });

    if (state.selectedId) {
      const selected = state.objects.find((obj) => obj.id === state.selectedId);
      if (selected) this.drawSelection(ctx, selected.bounds, scale, !!selected.locked);
    }
  }

  private drawSelection(ctx: CanvasRenderingContext2D, bounds: Rect, scale: number, locked: boolean): void {
    const pad = 4 / scale;
    const x = bounds.x - pad;
    const y = bounds.y - pad;
    const w = bounds.width + pad * 2;
    const h = bounds.height + pad * 2;
    const handle = 8 / scale;
    ctx.save();
    ctx.strokeStyle = locked ? '#94a3b8' : ACCENT_COLOR;
    ctx.lineWidth = 1 / scale;
    ctx.setLineDash([5 / scale, 3 / scale]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    const corners = [
      [x - handle / 2, y - handle / 2],
      [x + w - handle / 2, y - handle / 2],
      [x - handle / 2, y + h - handle / 2],
      [x + w - handle / 2, y + h - handle / 2],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillRect(cx, cy, handle, handle);
      ctx.strokeRect(cx, cy, handle, handle);
    }
    ctx.restore();
  }

  private localPoint(e: { clientX: number; clientY: number }): Point {
    const rect = this.canvas?.getBoundingClientRect();
    return {
      x: e.clientX - (rect?.left ?? 0),
      y: e.clientY - (rect?.top ?? 0),
    };
  }
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable;
}
