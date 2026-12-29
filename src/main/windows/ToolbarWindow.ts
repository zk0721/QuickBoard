import { BrowserWindow, screen } from 'electron';
import { IPC } from '../../shared/ipc-channels';
import type { Rect, ToolbarPosition, ToolbarState } from '../../shared/types';
import { settingsStore } from '../services/SettingsStore';
import { loadPage, preloadPath } from './helpers';

export const TOOLBAR_WIDTH = 560;
export const TOOLBAR_HEIGHT = 58;

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/**
 * Room reserved around the bar when a flyout panel is open. Sizes are
 * deliberately a little generous so no panel is ever clipped by the window.
 */
const PANEL_SIZE: Record<string, { width: number; height: number }> = {
  shapes: { width: 280, height: 170 },
  picker: { width: 320, height: 384 },
  params: { width: 340, height: 364 },
  more: { width: 240, height: 432 },
};

/**
 * Toolbar lives in its own transparent always-on-top window so it can be
 * dragged outside the board bounds and never shrinks when the board is small.
 */
class ToolbarWindowImpl {
  private win: BrowserWindow | null = null;
  private panel: string | null = null;
  private state: ToolbarState = { activeToolId: 'pen', canUndo: false, canRedo: false };
  private lastDropUp = true;
  private promoteTimer: NodeJS.Timeout | null = null;

  private displayArea(): Electron.Rectangle {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayMatching({ x: cursor.x, y: cursor.y, width: 1, height: 1 });
    return display.workArea;
  }

  private defaultPosition(): ToolbarPosition {
    const area = this.displayArea();
    return {
      x: Math.round(area.x + (area.width - TOOLBAR_WIDTH) / 2),
      y: Math.round(area.y + area.height - TOOLBAR_HEIGHT - 24),
    };
  }

  private basePosition(): ToolbarPosition {
    const saved = settingsStore.get('toolbarPosition');
    if (!saved) {
      const initial = this.defaultPosition();
      settingsStore.set('toolbarPosition', initial);
      return initial;
    }
    return saved;
  }

  /**
   * True when the tallest flyout cannot fit below the bar on the current
   * display and must open upward. Opening toward the side with room keeps the
   * bar anchored instead of jumping to stay inside the screen.
   */
  private shouldDropUp(base: ToolbarPosition): boolean {
    const area = this.displayArea();
    const maxPanel = Math.max(...Object.values(PANEL_SIZE).map((p) => p.height));
    return base.y + TOOLBAR_HEIGHT + 10 + maxPanel > area.y + area.height;
  }

  getLayout(): { dropUp: boolean } {
    return { dropUp: this.shouldDropUp(this.basePosition()) };
  }

  private boundsFor(base: ToolbarPosition, panel: string | null, dropUp: boolean): Rect {
    const area = this.displayArea();
    if (!panel || !PANEL_SIZE[panel]) {
      return {
        x: Math.round(Math.min(Math.max(area.x, base.x), area.x + Math.max(0, area.width - TOOLBAR_WIDTH))),
        y: Math.round(Math.min(Math.max(area.y, base.y), area.y + Math.max(0, area.height - TOOLBAR_HEIGHT))),
        width: TOOLBAR_WIDTH,
        height: TOOLBAR_HEIGHT,
      };
    }
    const extra = PANEL_SIZE[panel];
    const width = Math.max(TOOLBAR_WIDTH, Math.min(extra.width + 24, area.width));
    const height = TOOLBAR_HEIGHT + 10 + extra.height;
    // Grow away from the bar so its on-screen position never changes.
    const rawY = dropUp ? base.y - (height - TOOLBAR_HEIGHT) : base.y;
    return {
      x: Math.round(
        Math.min(Math.max(area.x, base.x - (width - TOOLBAR_WIDTH) / 2), area.x + Math.max(0, area.width - width)),
      ),
      y: Math.round(Math.min(Math.max(area.y, rawY), area.y + Math.max(0, area.height - height))),
      width,
      height,
    };
  }

  private anchorFor(bounds: Rect): ToolbarPosition {
    if (!this.panel) return { x: bounds.x, y: bounds.y };
    const x = bounds.x + Math.round((bounds.width - TOOLBAR_WIDTH) / 2);
    const y = this.lastDropUp ? bounds.y + bounds.height - TOOLBAR_HEIGHT : bounds.y;
    return { x, y };
  }

  private create(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;
    const base = this.basePosition();
    const dropUp = this.shouldDropUp(base);
    const bounds = this.boundsFor(base, this.panel, dropUp);
    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      minWidth: TOOLBAR_WIDTH,
      minHeight: TOOLBAR_HEIGHT,
      transparent: true,
      frame: false,
      backgroundColor: '#00000000',
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      fullscreenable: false,
      show: false,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });
    win.setMenu(null);
    // Force the native WS_EX_TOPMOST bit explicitly. The constructor flag can
    // be skipped when another window creation perturbed Chromium's z-order
    // bookkeeping, so pass an explicit level that always goes through.
    win.setAlwaysOnTop(true, 'screen-saver');
    // Let clicks in transparent regions pass through to the board underneath.
    // Forwarding keeps mousemove flowing so the renderer can detect hover and
    // switch interactivity back on.
    win.setIgnoreMouseEvents(true, { forward: true });
    void loadPage(win, 'toolbar').catch((error: unknown) => {
      console.error('QuickBoard: failed to load toolbar.html', error);
    });
    this.win = win;
    return win;
  }

  /** Show the bar and place it above the board / other always-on-top windows. */
  show(): void {
    const win = this.create();
    this.applyBounds();
    if (!win.isVisible()) win.show();
    this.raise();
  }

  /**
   * Place the bar at the top of the always-on-top band without activating it.
   * Note: never toggle setAlwaysOnTop(false/true) here. On Windows that can
   * leave a transparent window without WS_EX_TOPMOST, and Electron's plain
   * setAlwaysOnTop(true) then early-returns because it believes the flag is
   * already set. An explicit level bypasses that cached state.
   */
  raise(): void {
    const win = this.win;
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.moveTop();
    if (this.promoteTimer) clearTimeout(this.promoteTimer);
    this.promoteTimer = setTimeout(() => {
      this.promoteTimer = null;
      const w = this.win;
      if (!w || w.isDestroyed() || !w.isVisible()) return;
      w.setAlwaysOnTop(true, 'screen-saver');
      w.moveTop();
    }, 80);
  }

  hide(): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    if (this.panel) {
      // Do not keep an open flyout (or an enlarged window) across hide/show.
      this.panel = null;
      this.applyBounds();
      win.webContents.send(IPC.TOOLBAR_PANEL_RESET);
    }
    if (win.isVisible()) win.hide();
  }

  isVisible(): boolean {
    return !!this.win && !this.win.isDestroyed() && this.win.isVisible();
  }

  get window(): BrowserWindow | null {
    return this.win;
  }

  setIgnoreMouseEvents(ignore: boolean): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(ignore, { forward: true });
  }

  applyBounds(): Rect {
    const win = this.create();
    const base = this.basePosition();
    const dropUp = this.shouldDropUp(base);
    this.lastDropUp = dropUp;
    const bounds = this.boundsFor(base, this.panel, dropUp);
    if (!win.isDestroyed() && !sameRect(win.getBounds(), bounds)) {
      win.setBounds(bounds);
      // A bounds change can clear the native topmost bit on a transparent
      // window, so put the bar back on top right away.
      if (win.isVisible()) this.raise();
    }
    return bounds;
  }

  setPanel(panel: string | null): void {
    if (this.panel === panel) return;
    this.panel = panel;
    this.applyBounds();
    this.raise();
  }

  moveBy(dx: number, dy: number): Rect {
    const base = this.basePosition();
    const desired = { x: Math.round(base.x + dx), y: Math.round(base.y + dy) };
    settingsStore.set('toolbarPosition', desired);
    const bounds = this.applyBounds();
    // Re-anchor at the clamped window position so dragging never drifts when
    // the bar reaches a screen edge.
    const anchor = this.anchorFor(bounds);
    if (anchor.x !== desired.x || anchor.y !== desired.y) {
      settingsStore.set('toolbarPosition', anchor);
    }
    return bounds;
  }

  getState(): ToolbarState {
    return { ...this.state };
  }

  setState(state: ToolbarState): void {
    const prev = this.state;
    if (
      prev.activeToolId === state.activeToolId &&
      prev.canUndo === state.canUndo &&
      prev.canRedo === state.canRedo
    ) {
      return;
    }
    this.state = { ...state };
    if (this.win && !this.win.isDestroyed()) {
      this.win.webContents.send(IPC.TOOLBAR_STATE_CHANGED, this.state);
    }
  }
}

export const toolbarWindow = new ToolbarWindowImpl();
