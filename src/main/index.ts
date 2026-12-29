import { app, dialog } from 'electron';
import { registerIpcHandlers } from './ipc/handlers';
import { libraryService } from './services/LibraryService';
import { shortcutManager } from './shortcuts/ShortcutManager';
import { trayManager } from './tray/TrayManager';
import { boardWindow } from './windows/BoardWindow';
import { initAppProtocol, registerAppScheme } from './windows/helpers';

// Fail loudly instead of showing an empty window when launched with
// ELECTRON_RUN_AS_NODE (Electron APIs are unavailable in pure Node mode).
if (!app || typeof app.whenReady !== 'function') {
  const message = 'QuickBoard must be launched as a desktop application (ELECTRON_RUN_AS_NODE is set).';
  console.error(message);
  if (dialog) dialog.showErrorBox('QuickBoard', message);
  process.exit(1);
}

registerAppScheme();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    boardWindow.show();
  });

  app.on('window-all-closed', () => {
    // Stay resident in the tray; only the tray "Quit" menu terminates the process.
  });

  app.on('before-quit', () => {
    shortcutManager.unregisterAll();
  });

  void app.whenReady().then(async () => {
    initAppProtocol();
    await libraryService.init();
    // Create the hidden board up front so global shortcuts respond immediately.
    boardWindow.create();
    registerIpcHandlers();
    trayManager.init();
    shortcutManager.registerAll();
    // Startup behavior: do NOT show the board, stay in tray only.
  });
}
