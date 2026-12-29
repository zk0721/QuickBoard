import { app, Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { IPC } from '../../shared/ipc-channels';
import type { Language } from '../../shared/types';
import { settingsStore } from '../services/SettingsStore';
import { boardWindow } from '../windows/BoardWindow';
import { boardsWindow } from '../windows/BoardsWindow';
import { libraryWindow } from '../windows/LibraryWindow';
import { settingsWindow } from '../windows/SettingsWindow';

const MENU_TEXT: Record<Language, Record<string, string>> = {
  'zh-TW': {
    openClient: '開啟用戶端',
    summonBoard: '召喚新畫板',
    hideTemporarily: '暫隱 / 恢復畫板',
    closeBoard: '關閉畫板',
    clearBoard: '清空畫板',
    exportBoard: '匯出畫板',
    openLibrary: '圖片庫',
    openBoards: '畫板庫',
    settings: '設定',
    quit: '結束',
  },
  en: {
    openClient: 'Open Client',
    summonBoard: 'New Board',
    hideTemporarily: 'Hide / Restore Board',
    closeBoard: 'Close Board',
    clearBoard: 'Clear Board',
    exportBoard: 'Export Board',
    openLibrary: 'Image Library',
    openBoards: 'Board Library',
    settings: 'Settings',
    quit: 'Quit',
  },
};

export class TrayManager {
  private tray: Tray | null = null;

  init(): void {
    const iconPath = app.isPackaged
      ? join(process.resourcesPath, 'assets', 'tray.png')
      : join(app.getAppPath(), 'build', 'tray.png');

    const icon = existsSync(iconPath)
      ? nativeImage.createFromPath(iconPath)
      : nativeImage.createFromDataURL(
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        );

    this.tray = new Tray(icon);
    this.tray.setToolTip('QuickBoard');
    // Left click = "Open Client"
    this.tray.on('click', () => this.openClient());
    this.rebuildMenu();
  }

  rebuildMenu(): void {
    if (!this.tray || this.tray.isDestroyed()) return;
    const lang = settingsStore.get('language');
    const t = MENU_TEXT[lang];

    const template: MenuItemConstructorOptions[] = [
      { label: t.openClient, click: () => this.openClient() },
      { label: t.summonBoard, click: () => boardWindow.show() },
      { label: t.hideTemporarily, click: () => boardWindow.toggleTemporarily() },
      { label: t.closeBoard, click: () => boardWindow.hideWithPrompt() },
      { type: 'separator' },
      {
        label: t.clearBoard,
        click: () => {
          boardWindow.show();
          boardWindow.window?.webContents.send(IPC.CMD_CLEAR_BOARD);
        },
      },
      {
        label: t.exportBoard,
        click: () => {
          boardWindow.show();
          boardWindow.window?.webContents.send(IPC.CMD_EXPORT_BOARD);
        },
      },
      { label: t.openLibrary, click: () => libraryWindow.show() },
      { label: t.openBoards, click: () => boardsWindow.show() },
      { type: 'separator' },
      { label: t.settings, click: () => settingsWindow.show() },
      { type: 'separator' },
      { label: t.quit, click: () => app.quit() },
    ];

    this.tray.setContextMenu(Menu.buildFromTemplate(template));
  }

  private openClient(): void {
    boardWindow.show();
    settingsWindow.show();
  }
}

export const trayManager = new TrayManager();
