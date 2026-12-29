import { BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';
import { loadPage, preloadPath, type PageName } from './helpers';

/** Base class for ordinary single-instance windows (settings, library, tutorial). */
export abstract class ManagedWindow {
  protected win: BrowserWindow | null = null;

  constructor(
    private readonly page: PageName,
    private readonly options: BrowserWindowConstructorOptions,
  ) {}

  show(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) {
      if (this.win.isMinimized()) this.win.restore();
      this.win.show();
      // The board and toolbar are always-on-top; tool windows must top them
      // or they would open invisibly behind the board.
      this.win.setAlwaysOnTop(true, 'screen-saver');
      this.win.moveTop();
      this.win.focus();
      return this.win;
    }

    const win = new BrowserWindow({
      ...this.options,
      show: false,
      alwaysOnTop: true,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });
    win.setMenu(null);
    win.once('ready-to-show', () => {
      win.show();
      win.setAlwaysOnTop(true, 'screen-saver');
      win.moveTop();
      win.focus();
    });
    win.on('closed', () => {
      this.win = null;
    });
    void loadPage(win, this.page).catch((error: unknown) => {
      console.error(`QuickBoard: failed to load ${this.page}.html`, error);
    });
    this.win = win;
    return win;
  }

  close(): void {
    if (this.win && !this.win.isDestroyed()) this.win.close();
  }

  get window(): BrowserWindow | null {
    return this.win;
  }
}
