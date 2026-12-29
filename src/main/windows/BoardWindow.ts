import { BrowserWindow, screen } from 'electron';
import { BOARD_FRAME_INSET, BOARD_SIZE_PRESETS } from '../../shared/constants';
import { IPC } from '../../shared/ipc-channels';
import type { BoardSizePreset, Rect } from '../../shared/types';
import { settingsStore } from '../services/SettingsStore';
import { loadPage, preloadPath } from './helpers';
import { toolbarWindow } from './ToolbarWindow';

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export class BoardWindow {
  private win: BrowserWindow | null = null;
  /** True once the board has been mapped at least once (first show done). */
  private hasShown = false;

  create(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;

    const settings = settingsStore.getAll();
    const bounds = settings.boardBounds ?? this.computeBounds(settings.boardSize);

    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      minWidth: 240,
      minHeight: 160,
      transparent: true,
      frame: false,
      backgroundColor: '#00000000',
      resizable: true,
      hasShadow: false,
      show: false,
      skipTaskbar: settings.skipTaskbar,
      alwaysOnTop: true,
      fullscreenable: false,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    // Never show a native system menu on the board surface.
    win.setMenu(null);
    // The constructor flag alone does not reliably apply WS_EX_TOPMOST to a
    // transparent frameless window on Windows, so enforce it explicitly with
    // an explicit level (plain setAlwaysOnTop(true) is a no-op once Electron
    // believes the window is already on top).
    win.setAlwaysOnTop(true, 'screen-saver');
    // The toolbar must stay above the board at all times. Both windows are
    // always-on-top, so raising the toolbar whenever the board gains focus
    // keeps the z-order from flipping when the user clicks the board.
    win.on('focus', () => toolbarWindow.raise());
    win.on('show', () => {
      if (toolbarWindow.isVisible()) toolbarWindow.raise();
    });
    win.on('restore', () => toolbarWindow.raise());
    void loadPage(win, 'board').catch((error: unknown) => {
      console.error('QuickBoard: failed to load board.html', error);
    });
    this.win = win;
    return win;
  }

  get window(): BrowserWindow | null {
    return this.win;
  }

  isVisible(): boolean {
    return !!this.win && !this.win.isDestroyed() && this.win.isVisible();
  }

  /**
   * Summon the board. By default every summon from a shortcut or the tray
   * starts with a fresh board; pass fresh=false when loading a saved board.
   */
  show(options: { fresh?: boolean } = {}): void {
    const win = this.create();
    const settings = settingsStore.getAll();
    const target = settings.boardBounds ?? this.computeBounds(settings.boardSize);
    let deferred: Rect | null = null;
    if (!sameRect(win.getBounds(), target)) {
      if (this.hasShown || win.isVisible()) {
        win.setBounds(target);
      } else {
        // Never call setBounds on a hidden window before its first show:
        // on Windows this makes Electron leave WS_EX_TOPMOST off every
        // always-on-top window created afterwards (notably the toolbar).
        deferred = target;
      }
    }
    win.show();
    this.hasShown = true;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.focus();
    // Show the toolbar last so it lands on top of the board's topmost layer.
    toolbarWindow.show();
    if (deferred) {
      const pending = deferred;
      setTimeout(() => {
        if (win.isDestroyed()) return;
        win.setBounds(pending);
        win.setAlwaysOnTop(true, 'screen-saver');
        toolbarWindow.raise();
      }, 80);
    }
    if (options.fresh !== false) this.resetForNewBoard();
  }

  /** Deliver a channel once the renderer is ready to receive it. */
  sendWhenReady(channel: string, payload?: unknown): void {
    const win = this.create();
    const send = () => {
      if (!win.isDestroyed()) win.webContents.send(channel, payload);
    };
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send);
    else send();
  }

  resetForNewBoard(): void {
    this.sendWhenReady(IPC.CMD_NEW_BOARD);
  }

  moveBy(dx: number, dy: number): Rect {
    const bounds = this.getBounds();
    const next: Rect = {
      ...bounds,
      x: Math.round(bounds.x + dx),
      y: Math.round(bounds.y + dy),
    };
    this.setBounds(next);
    return next;
  }

  hide(): void {
    if (this.win && !this.win.isDestroyed() && this.win.isVisible()) {
      this.win.hide();
    }
    toolbarWindow.hide();
  }

  /**
   * Hide via the renderer so the main process can ask whether to keep the
   * drawing first. Used by the "Close Board" shortcut and tray menu item.
   */
  hideWithPrompt(): void {
    if (!this.isVisible()) return;
    this.sendWhenReady(IPC.BOARD_REQUEST_CLOSE);
  }

  /** Temporary hide / restore: keeps board content intact. */
  toggleTemporarily(): void {
    if (this.isVisible()) this.hide();
    else this.show({ fresh: false });
  }

  getBounds(): Rect {
    if (!this.win || this.win.isDestroyed()) {
      return this.computeBounds(settingsStore.get('boardSize'));
    }
    return this.win.getBounds();
  }

  /** Bring the board to the front and focus it for keyboard shortcuts. */
  focus(): void {
    const win = this.win;
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.focus();
    toolbarWindow.raise();
  }

  setBounds(bounds: Rect, persist = true): void {
    const win = this.create();
    const safe: Rect = {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.max(240, Math.round(bounds.width)),
      height: Math.max(160, Math.round(bounds.height)),
    };
    if (win.isVisible() || this.hasShown) {
      win.setBounds(safe);
    }
    if (persist) {
      settingsStore.set('boardBounds', safe);
      this.broadcastBounds(safe);
    }
  }

  applySizePreset(preset: BoardSizePreset): void {
    const bounds = this.computeBounds(preset);
    settingsStore.set('boardBounds', null);
    this.setBounds(bounds, false);
    this.broadcastBounds(bounds);
  }

  applySkipTaskbar(skip: boolean): void {
    this.win?.setSkipTaskbar(skip);
  }

  broadcastBounds(bounds?: Rect): void {
    const payload = bounds ?? this.getBounds();
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed() && win.webContents) {
        win.webContents.send(IPC.BOARD_BOUNDS_CHANGED, payload);
      }
    }
  }

  /**
   * Place the board on the display under the cursor. The preset ratio applies
   * to the visible board content (the canvas), so the window includes the
   * transparent frame inset on every side. This makes "full" cover the whole
   * work area and "half" / "quarter" cover 50% / 25% of its area.
   */
  computeBounds(preset: BoardSizePreset): Rect {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayMatching({ x: cursor.x, y: cursor.y, width: 1, height: 1 });
    const area = display.workArea;
    const ratio = BOARD_SIZE_PRESETS[preset] ?? 1;
    const contentWidth = Math.max(240, Math.round(area.width * ratio));
    const contentHeight = Math.max(160, Math.round(area.height * ratio));
    const inset = BOARD_FRAME_INSET;
    return {
      x: Math.round(area.x + (area.width - contentWidth) / 2) - inset,
      y: Math.round(area.y + (area.height - contentHeight) / 2) - inset,
      width: contentWidth + inset * 2,
      height: contentHeight + inset * 2,
    };
  }

  destroy(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.destroy();
    }
    this.win = null;
  }
}

export const boardWindow = new BoardWindow();
