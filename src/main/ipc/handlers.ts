import { BrowserWindow, dialog, ipcMain, screen, shell } from 'electron';
import { copyFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { IPC } from '../../shared/ipc-channels';
import type {
  AppSettings,
  BoardObject,
  ExportChoice,
  ExportOptions,
  ExportRenderPayload,
  Rect,
  ShortcutAction,
  ToolbarState,
  ToolId,
} from '../../shared/types';
import { boardLibraryService } from '../services/BoardLibraryService';
import { captureService } from '../services/CaptureService';
import { exportService } from '../services/ExportService';
import { libraryService } from '../services/LibraryService';
import { DEFAULT_SETTINGS, settingsStore } from '../services/SettingsStore';
import { shortcutManager } from '../shortcuts/ShortcutManager';
import { trayManager } from '../tray/TrayManager';
import { boardWindow } from '../windows/BoardWindow';
import { boardsWindow } from '../windows/BoardsWindow';
import { exportWindow } from '../windows/ExportWindow';
import { libraryWindow } from '../windows/LibraryWindow';
import { settingsWindow } from '../windows/SettingsWindow';
import { toolbarWindow } from '../windows/ToolbarWindow';
import { tutorialWindow } from '../windows/TutorialWindow';

function broadcast(channel: string, payload?: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
}

function notifyBoardLibrary(): void {
  broadcast(IPC.BOARD_LIBRARY_CHANGED, boardLibraryService.list());
}

function notifyLibrary(): void {
  broadcast(IPC.LIBRARY_CHANGED, libraryService.getAll());
}

const IMAGE_FILTERS = [
  { name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] },
];

/** Ask whether to keep the drawing before hiding the board. */
async function askKeepBoard(objects: BoardObject[]): Promise<'keep' | 'discard' | 'cancel'> {
  const isEnglish = settingsStore.get('language') === 'en';
  const options: Electron.MessageBoxOptions = {
    type: 'question',
    title: 'QuickBoard',
    message: isEnglish ? 'Keep the changes to this board?' : '是否保留此次畫板的更改？',
    detail: isEnglish
      ? 'Keeping saves a snapshot to the Board Library. Discarding removes it permanently.'
      : '選擇保留會把畫板快照存入畫板庫；選擇不保留會永久捨棄。',
    buttons: isEnglish
      ? ['Keep & save', "Don't keep", 'Cancel']
      : ['保留並儲存', '不保留', '取消'],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  };
  const parent = boardWindow.window;
  const result = parent
    ? await dialog.showMessageBox(parent, options)
    : await dialog.showMessageBox(options);
  if (result.response === 2) return 'cancel';
  if (objects.length === 0) return 'discard';
  return result.response === 0 ? 'keep' : 'discard';
}

/** Restore the board after the top-most export dialog closes. */
function restoreAfterExport(): void {
  exportWindow.hide();
  boardWindow.show({ fresh: false });
}

/** Request a freshly rendered PNG from the (temporarily hidden) board renderer. */
let pendingExport: ((payload: ExportRenderPayload) => void) | null = null;
function requestBoardExport(choice: ExportChoice): Promise<ExportRenderPayload> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingExport = null;
      reject(new Error('Export render timed out'));
    }, 20000);
    pendingExport = (payload) => {
      clearTimeout(timer);
      pendingExport = null;
      resolve(payload);
    };
    boardWindow.sendWhenReady(IPC.EXPORT_RENDER, choice);
  });
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC.GET_SETTINGS, () => settingsStore.getAll());

  ipcMain.handle(IPC.SET_SETTING, (_event, key: keyof AppSettings, value: unknown) => {
    if (!(key in DEFAULT_SETTINGS)) throw new Error(`Unknown setting: ${String(key)}`);
    const next = settingsStore.set(key, value as AppSettings[typeof key]);

    if (key === 'boardSize') {
      boardWindow.applySizePreset(next.boardSize);
    } else if (key === 'skipTaskbar') {
      boardWindow.applySkipTaskbar(next.skipTaskbar);
    } else if (key === 'language') {
      trayManager.rebuildMenu();
    } else if (key === 'toolbarPosition') {
      toolbarWindow.applyBounds();
    }

    broadcast(IPC.SETTINGS_CHANGED, next);
    return next;
  });

  ipcMain.handle(IPC.SET_SHORTCUT, (_event, action: ShortcutAction, accelerator: string) => {
    const result = shortcutManager.updateShortcut(action, accelerator);
    if (result.ok) broadcast(IPC.SETTINGS_CHANGED, settingsStore.getAll());
    return result;
  });

  // Window operations must resolve with void; returning a BrowserWindow cannot
  // be structured-cloned over IPC and would reject the renderer's promise.
  ipcMain.handle(IPC.HIDE_BOARD, () => { boardWindow.hide(); });
  ipcMain.handle(IPC.SHOW_BOARD, () => { boardWindow.show(); });
  ipcMain.handle(IPC.CLEAR_BOARD, () => {
    boardWindow.sendWhenReady(IPC.CMD_CLEAR_BOARD);
    boardWindow.focus();
  });
  ipcMain.handle(IPC.TOGGLE_BOARD, () => { boardWindow.toggleTemporarily(); });
  ipcMain.handle(IPC.OPEN_SETTINGS, () => { settingsWindow.show(); });
  ipcMain.handle(IPC.OPEN_LIBRARY, () => { libraryWindow.show(); });
  ipcMain.handle(IPC.OPEN_BOARDS, () => { boardsWindow.show(); });
  ipcMain.handle(IPC.OPEN_TUTORIAL, () => { tutorialWindow.show(); });

  ipcMain.handle(IPC.CLOSE_BOARD, async (_event, objects: BoardObject[], name?: string) => {
    const decision = await askKeepBoard(objects);
    if (decision === 'cancel') return { kept: false, cancelled: true };
    if (decision === 'keep') {
      const saved = boardLibraryService.save(objects, name);
      if (saved) notifyBoardLibrary();
    }
    boardWindow.hide();
    boardWindow.resetForNewBoard();
    return { kept: decision === 'keep' };
  });

  ipcMain.handle(IPC.MOVE_BOARD_BY, (_event, dx: number, dy: number) => boardWindow.moveBy(dx, dy));

  // --- Independent toolbar window ---
  ipcMain.handle(IPC.MOVE_TOOLBAR_BY, (_event, dx: number, dy: number) => toolbarWindow.moveBy(dx, dy));
  ipcMain.handle(IPC.TOOLBAR_SET_PANEL, (_event, panel: string | null) => {
    toolbarWindow.setPanel(panel);
  });
  ipcMain.handle(IPC.TOOLBAR_LAYOUT, () => toolbarWindow.getLayout());
  ipcMain.handle(IPC.TOOLBAR_MOUSE, (_event, ignore: boolean) => {
    toolbarWindow.setIgnoreMouseEvents(ignore);
  });
  ipcMain.handle(IPC.GET_TOOLBAR_STATE, () => toolbarWindow.getState());
  ipcMain.handle(IPC.REPORT_TOOLBAR_STATE, (_event, state: ToolbarState) => {
    toolbarWindow.setState(state);
  });
  ipcMain.handle(IPC.SELECT_TOOL, (_event, id: ToolId) => {
    boardWindow.sendWhenReady(IPC.CMD_SELECT_TOOL, id);
    // Clicking a tool focuses the toolbar window; hand focus back so single-key
    // shortcuts and canvas input keep working.
    boardWindow.focus();
  });
  ipcMain.handle(IPC.TOOLBAR_UNDO, () => {
    boardWindow.sendWhenReady(IPC.CMD_UNDO);
    boardWindow.focus();
  });
  ipcMain.handle(IPC.TOOLBAR_REDO, () => {
    boardWindow.sendWhenReady(IPC.CMD_REDO);
    boardWindow.focus();
  });
  ipcMain.handle(IPC.TOOLBAR_SAVE_BOARD, () => {
    boardWindow.sendWhenReady(IPC.CMD_SAVE_BOARD);
    boardWindow.focus();
  });
  ipcMain.handle(IPC.TOOLBAR_CLOSE_BOARD, () => {
    boardWindow.sendWhenReady(IPC.BOARD_REQUEST_CLOSE);
  });

  // --- Export dialog (top-most; board hidden while open) ---
  exportWindow.onCancel(restoreAfterExport);
  ipcMain.handle(IPC.OPEN_EXPORT, () => {
    if (!boardWindow.isVisible()) boardWindow.show({ fresh: false });
    boardWindow.hide();
    exportWindow.show();
  });
  ipcMain.handle(IPC.CLOSE_EXPORT, () => { restoreAfterExport(); });
  ipcMain.handle(IPC.EXPORT_DATA, (_event, payload: ExportRenderPayload) => {
    pendingExport?.(payload);
  });

  // Board library
  ipcMain.handle(IPC.GET_BOARD_LIBRARY, () => boardLibraryService.list());
  ipcMain.handle(IPC.GET_BOARD_RECORD, (_event, id: string) => boardLibraryService.get(id));
  ipcMain.handle(IPC.SAVE_BOARD, (_event, objects: BoardObject[], name?: string) => {
    const saved = boardLibraryService.save(objects, name);
    if (saved) notifyBoardLibrary();
    return saved;
  });
  ipcMain.handle(IPC.RENAME_BOARD, (_event, id: string, name: string) => {
    boardLibraryService.rename(id, name);
    notifyBoardLibrary();
  });
  ipcMain.handle(IPC.DELETE_BOARDS, (_event, ids: string[]) => {
    boardLibraryService.deleteMany(ids);
    notifyBoardLibrary();
  });
  ipcMain.handle(IPC.SET_BOARD_PINNED, (_event, id: string, pinned: boolean) => {
    boardLibraryService.setPinned(id, pinned);
    notifyBoardLibrary();
  });
  ipcMain.handle(IPC.GET_BOARD_GROUPS, () => boardLibraryService.getGroups());
  ipcMain.handle(IPC.CREATE_BOARD_GROUP, (_event, name: string) => {
    const groups = boardLibraryService.createGroup(name);
    notifyBoardLibrary();
    return groups;
  });
  ipcMain.handle(IPC.RENAME_BOARD_GROUP, (_event, id: string, name: string) => {
    boardLibraryService.renameGroup(id, name);
    notifyBoardLibrary();
  });
  ipcMain.handle(IPC.DELETE_BOARD_GROUP, (_event, id: string) => {
    boardLibraryService.deleteGroup(id);
    notifyBoardLibrary();
  });
  ipcMain.handle(IPC.SET_BOARD_GROUP, (_event, ids: string[], groupId: string | null) => {
    boardLibraryService.setGroup(ids, groupId);
    notifyBoardLibrary();
  });
  ipcMain.handle(IPC.SUMMON_BOARD, (_event, id: string) => {
    const record = boardLibraryService.get(id);
    if (!record) return;
    boardWindow.show({ fresh: false });
    boardWindow.sendWhenReady(IPC.CMD_LOAD_BOARD, record);
  });

  ipcMain.handle(IPC.RESIZE_BOARD, (_event, bounds: Rect) => {
    boardWindow.setBounds(bounds);
    return boardWindow.getBounds();
  });
  ipcMain.handle(IPC.GET_BOARD_BOUNDS, () => boardWindow.getBounds());
  ipcMain.handle(IPC.GET_DISPLAY_BOUNDS, () => {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayMatching({ x: cursor.x, y: cursor.y, width: 1, height: 1 });
    return display.bounds;
  });

  // Image library
  ipcMain.handle(IPC.GET_LIBRARY, () => libraryService.getAll());
  ipcMain.handle(IPC.ADD_LIBRARY_IMAGES, async (_event, filePaths: string[]) => {
    const added = await libraryService.addFiles(filePaths);
    if (added.length > 0) notifyLibrary();
    return added;
  });
  ipcMain.handle(IPC.ADD_LIBRARY_IMAGE_DATA_URL, async (_event, dataUrl: string, name?: string) => {
    const added = await libraryService.addDataUrl(dataUrl, name);
    if (added) notifyLibrary();
    return added;
  });
  ipcMain.handle(IPC.DELETE_LIBRARY_ITEM, async (_event, id: string) => {
    await libraryService.delete(id);
    notifyLibrary();
  });
  ipcMain.handle(IPC.DELETE_LIBRARY_ITEMS, async (_event, ids: string[]) => {
    await libraryService.deleteMany(ids);
    notifyLibrary();
  });
  ipcMain.handle(IPC.RENAME_LIBRARY_ITEM, (_event, id: string, name: string) => {
    libraryService.rename(id, name);
    notifyLibrary();
  });
  ipcMain.handle(IPC.GET_LIBRARY_IMAGE_DATA_URL, (_event, id: string) =>
    libraryService.getDataUrl(id),
  );
  ipcMain.handle(IPC.GET_LIBRARY_IMAGE_PATH, (_event, id: string) =>
    libraryService.getFilePath(id),
  );

  // Open the physical folder that stores the imported image files.
  ipcMain.handle(IPC.OPEN_LIBRARY_FOLDER, async () => {
    await libraryService.init();
    await shell.openPath(libraryService.getFolderPath());
  });

  /** Save As: one image -> file dialog, many images -> choose a destination folder. */
  ipcMain.handle(IPC.SAVE_LIBRARY_IMAGES, async (_event, ids: string[]): Promise<number> => {
    const entries = ids
      .map((id) => ({ source: libraryService.getFilePath(id), name: libraryService.getExportName(id) }))
      .filter((entry): entry is { source: string; name: string } => !!entry.source && !!entry.name);
    if (entries.length === 0) return 0;
    const parent = libraryWindow.window ?? undefined;

    try {
      if (entries.length === 1) {
        const entry = entries[0];
        const result = parent
          ? await dialog.showSaveDialog(parent, {
              title: 'QuickBoard — Save Image',
              defaultPath: entry.name,
              filters: IMAGE_FILTERS,
            })
          : await dialog.showSaveDialog({ title: 'QuickBoard — Save Image', defaultPath: entry.name, filters: IMAGE_FILTERS });
        if (result.canceled || !result.filePath) return 0;
        await copyFile(entry.source, result.filePath);
        return 1;
      }

      const result = parent
        ? await dialog.showOpenDialog(parent, {
            title: 'QuickBoard — Save Images',
            properties: ['openDirectory', 'createDirectory'],
          })
        : await dialog.showOpenDialog({ title: 'QuickBoard — Save Images', properties: ['openDirectory', 'createDirectory'] });
      if (result.canceled || result.filePaths.length === 0) return 0;
      const dir = result.filePaths[0];
      const used = new Set<string>();
      let saved = 0;
      for (const entry of entries) {
        const ext = extname(entry.name);
        const base = basename(entry.name, ext);
        let name = entry.name;
        let index = 2;
        while (used.has(name.toLowerCase())) name = `${base} (${index++})${ext}`;
        used.add(name.toLowerCase());
        try {
          await copyFile(entry.source, join(dir, name));
          saved++;
        } catch {
          // One unreadable file must not abort the rest of the batch.
        }
      }
      return saved;
    } catch {
      return 0;
    }
  });

  ipcMain.handle(IPC.GET_LIBRARY_GROUPS, () => libraryService.getGroups());
  ipcMain.handle(IPC.CREATE_LIBRARY_GROUP, (_event, name: string) => {
    const groups = libraryService.createGroup(name);
    notifyLibrary();
    return groups;
  });
  ipcMain.handle(IPC.RENAME_LIBRARY_GROUP, (_event, id: string, name: string) => {
    libraryService.renameGroup(id, name);
    notifyLibrary();
  });
  ipcMain.handle(IPC.DELETE_LIBRARY_GROUP, (_event, id: string) => {
    libraryService.deleteGroup(id);
    notifyLibrary();
  });
  ipcMain.handle(IPC.SET_LIBRARY_ITEM_GROUP, (_event, ids: string[], groupId: string | null) => {
    libraryService.setItemGroup(ids, groupId);
    notifyLibrary();
  });

  let draggingItem: { libraryId: string; name: string } | null = null;

  ipcMain.handle(IPC.LIBRARY_DRAG_START, (_event, id: string) => {
    const item = libraryService.getAll().find((entry) => entry.id === id);
    if (!item) return;
    draggingItem = { libraryId: item.id, name: item.name };
    broadcast(IPC.LIBRARY_DRAG_START, draggingItem);
  });

  // Reliable delivery when cross-window HTML5 drop did not fire (common on Windows).
  ipcMain.handle(IPC.LIBRARY_DRAG_END, () => {
    const pending = draggingItem;
    draggingItem = null;
    broadcast(IPC.LIBRARY_DRAG_END);

    if (!pending || !boardWindow.isVisible()) return;
    const cursor = screen.getCursorScreenPoint();
    const bounds = boardWindow.getBounds();
    const inside =
      cursor.x >= bounds.x &&
      cursor.x <= bounds.x + bounds.width &&
      cursor.y >= bounds.y &&
      cursor.y <= bounds.y + bounds.height;
    if (!inside) return;

    boardWindow.window?.webContents.send(IPC.DROP_LIBRARY_IMAGE, {
      ...pending,
      screenPoint: { x: cursor.x - bounds.x - 8, y: cursor.y - bounds.y - 8 },
    });
  });

  // Called by the board after a native HTML5 drop succeeded, to avoid duplicate placement.
  ipcMain.handle(IPC.LIBRARY_DROP_DONE, () => {
    draggingItem = null;
  });

  // Capture
  ipcMain.handle(IPC.CAPTURE_SCREEN, () => captureService.captureCursorDisplay());
  ipcMain.handle(IPC.BEGIN_AREA_CAPTURE, () => {
    boardWindow.show();
    boardWindow.window?.webContents.send(IPC.CAPTURE_RESULT);
  });

  // Export
  ipcMain.handle(IPC.CHOOSE_EXPORT_PATH, async (_event, defaultName: string) => {
    const parent = exportWindow.window ?? undefined;
    const result = parent
      ? await dialog.showSaveDialog(parent, {
          title: 'QuickBoard — Export',
          defaultPath: defaultName,
          filters: [
            { name: 'PNG', extensions: ['png'] },
            { name: 'PDF', extensions: ['pdf'] },
          ],
        })
      : await dialog.showSaveDialog({
          title: 'QuickBoard — Export',
          defaultPath: defaultName,
          filters: [
            { name: 'PNG', extensions: ['png'] },
            { name: 'PDF', extensions: ['pdf'] },
          ],
        });
    return result.canceled ? null : result.filePath;
  });

  ipcMain.handle(IPC.EXPORT_BOARD, async (_event, choice: ExportChoice) => {
    try {
      const payload = await requestBoardExport(choice);
      const options: ExportOptions = { ...choice, ...payload };
      const filePath = await exportService.export(options);
      restoreAfterExport();
      return { ok: true, filePath };
    } catch (error) {
      restoreAfterExport();
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });
}
