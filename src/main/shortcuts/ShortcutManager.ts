import { dialog, globalShortcut } from 'electron';
import { DEFAULT_SHORTCUTS } from '../../shared/constants';
import { IPC } from '../../shared/ipc-channels';
import type { ShortcutAction, ShortcutSettings } from '../../shared/types';
import { settingsStore, type ShortcutUpdateResult } from '../services/SettingsStore';
import { boardWindow } from '../windows/BoardWindow';
import { settingsWindow } from '../windows/SettingsWindow';

const ACTION_ORDER: ShortcutAction[] = [
  'toggleBoard',
  'closeBoard',
  'clearBoard',
  'exportBoard',
  'settings',
];

/** Electron accelerator names use "Escape"; accept user-friendly "Esc" too. */
function registerAccelerator(accelerator: string, callback: () => void): boolean {
  const normalized = accelerator.replace(/(^|\+)Esc$/i, '$1Escape');
  return globalShortcut.register(normalized, callback);
}

export class ShortcutManager {
  private readonly bound = new Map<ShortcutAction, string>();

  registerAll(): void {
    globalShortcut.unregisterAll();
    this.bound.clear();
    const shortcuts = settingsStore.get('shortcuts');
    for (const action of ACTION_ORDER) {
      const accelerator = shortcuts[action];
      if (registerAccelerator(accelerator, () => this.invoke(action))) {
        this.bound.set(action, accelerator);
      } else {
        // Preserve the old value when a system-level conflict occurs at startup.
        const fallback = DEFAULT_SHORTCUTS[action];
        if (fallback !== accelerator && registerAccelerator(fallback, () => this.invoke(action))) {
          this.bound.set(action, fallback);
          const restored: ShortcutSettings = { ...shortcuts, [action]: fallback };
          settingsStore.set('shortcuts', restored);
        }
      }
    }
  }

  /** Record a new accelerator; on conflict keep the previous binding and warn the user. */
  updateShortcut(action: ShortcutAction, accelerator: string): ShortcutUpdateResult {
    const result = settingsStore.setShortcut(action, accelerator);
    if (!result.ok) {
      this.warn(accelerator, result.reason ?? 'duplicate');
      return result;
    }

    const previous = this.bound.get(action);
    const shortcuts = settingsStore.get('shortcuts');
    const next = shortcuts[action];

    if (previous && previous !== next) globalShortcut.unregister(previous);

    if (registerAccelerator(next, () => this.invoke(action))) {
      this.bound.set(action, next);
      return { ok: true };
    }

    // System-level conflict: roll back both the store and the OS binding.
    settingsStore.setShortcut(action, previous ?? DEFAULT_SHORTCUTS[action]);
    if (previous) registerAccelerator(previous, () => this.invoke(action));
    this.warn(next, 'system-conflict');
    return { ok: false, reason: 'system-conflict' };
  }

  private invoke(action: ShortcutAction): void {
    switch (action) {
      case 'toggleBoard':
        boardWindow.toggleTemporarily();
        break;
      case 'closeBoard':
        boardWindow.hideWithPrompt();
        break;
      case 'clearBoard':
        boardWindow.window?.webContents.send(IPC.CMD_CLEAR_BOARD);
        break;
      case 'exportBoard':
        boardWindow.window?.webContents.send(IPC.CMD_EXPORT_BOARD);
        break;
      case 'settings':
        settingsWindow.show();
        break;
    }
  }

  private warn(accelerator: string, reason: string): void {
    const isEnglish = settingsStore.get('language') === 'en';
    const message = isEnglish
      ? `Shortcut "${accelerator}" cannot be used (${reason}). The previous value has been kept.`
      : `快捷鍵「${accelerator}」無法使用（${reason}），已保留原設定。`;
    const options: Electron.MessageBoxOptions = {
      type: 'warning',
      title: 'QuickBoard',
      message,
      buttons: [isEnglish ? 'OK' : '確定'],
    };
    const parent = settingsWindow.window;
    if (parent) void dialog.showMessageBox(parent, options);
    else void dialog.showMessageBox(options);
  }

  unregisterAll(): void {
    globalShortcut.unregisterAll();
    this.bound.clear();
  }
}

export const shortcutManager = new ShortcutManager();
