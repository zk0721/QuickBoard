import { BrowserWindow } from 'electron';
import { loadPage, preloadPath } from './helpers';

/**
 * Standalone top-most export dialog. The board is temporarily hidden while
 * this window is open so the export page is always the highest layer.
 */
class ExportWindowImpl {
  private win: BrowserWindow | null = null;
  private closing = false;
  private cancelHandler: (() => void) | null = null;

  onCancel(handler: () => void): void {
    this.cancelHandler = handler;
  }

  private create(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;
    const win = new BrowserWindow({
      width: 420,
      height: 330,
      minWidth: 380,
      minHeight: 300,
      transparent: false,
      backgroundColor: '#f7f8fa',
      alwaysOnTop: true,
      resizable: false,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });
    win.setMenu(null);
    win.on('close', (e) => {
      if (!this.closing) {
        e.preventDefault();
        this.cancelHandler?.();
      }
    });
    win.on('closed', () => {
      this.win = null;
    });
    void loadPage(win, 'export').catch((error: unknown) => {
      console.error('QuickBoard: failed to load export.html', error);
    });
    this.win = win;
    return win;
  }

  show(): void {
    const win = this.create();
    win.setAlwaysOnTop(true, 'screen-saver');
    win.show();
    win.moveTop();
    win.focus();
  }

  hide(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.closing = true;
      this.win.hide();
      this.closing = false;
    }
  }

  get window(): BrowserWindow | null {
    return this.win;
  }
}

export const exportWindow = new ExportWindowImpl();
