import { app } from 'electron';
import Store from 'electron-store';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_SHORTCUTS } from '../../shared/constants';
import { DEFAULT_SETTINGS } from '../../shared/defaults';
import type { AppSettings, ShortcutAction, ShortcutSettings } from '../../shared/types';

export { DEFAULT_SETTINGS };

/**
 * JSON schema for electron-store. Adding a new setting only requires adding
 * its default here + in DEFAULT_SETTINGS, plus an i18n label in the settings UI.
 */
export const settingsSchema = {
  language: { type: 'string', enum: ['zh-TW', 'en'], default: DEFAULT_SETTINGS.language },
  boardSize: { type: 'string', enum: ['full', 'half', 'quarter'], default: DEFAULT_SETTINGS.boardSize },
  shortcuts: {
    type: 'object',
    properties: {
      toggleBoard: { type: 'string', default: DEFAULT_SHORTCUTS.toggleBoard },
      closeBoard: { type: 'string', default: DEFAULT_SHORTCUTS.closeBoard },
      clearBoard: { type: 'string', default: DEFAULT_SHORTCUTS.clearBoard },
      exportBoard: { type: 'string', default: DEFAULT_SHORTCUTS.exportBoard },
      settings: { type: 'string', default: DEFAULT_SHORTCUTS.settings },
    },
    default: DEFAULT_SHORTCUTS,
  },
  skipTaskbar: { type: 'boolean', default: DEFAULT_SETTINGS.skipTaskbar },
  toolbarPosition: {
    type: ['object', 'null'],
    properties: {
      x: { type: 'number' },
      y: { type: 'number' },
    },
    default: null,
  },
  boardBounds: {
    type: ['object', 'null'],
    properties: {
      x: { type: 'number' },
      y: { type: 'number' },
      width: { type: 'number', minimum: 160 },
      height: { type: 'number', minimum: 120 },
    },
    default: null,
  },
  penWidth: { type: 'number', minimum: 1, maximum: 40, default: DEFAULT_SETTINGS.penWidth },
  shapeWidth: { type: 'number', minimum: 1, maximum: 24, default: DEFAULT_SETTINGS.shapeWidth },
  fontSize: { type: 'number', minimum: 8, maximum: 120, default: DEFAULT_SETTINGS.fontSize },
  penColor: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$', default: DEFAULT_SETTINGS.penColor },
  shapeColor: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$', default: DEFAULT_SETTINGS.shapeColor },
  textColor: { type: 'string', pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$', default: DEFAULT_SETTINGS.textColor },
  shapeFilled: { type: 'boolean', default: DEFAULT_SETTINGS.shapeFilled },
  eraserMode: { type: 'string', enum: ['object', 'pixel'], default: DEFAULT_SETTINGS.eraserMode },
  captureRect: { type: ['object', 'null'], default: null },
  penTip: { type: 'string', enum: ['circle', 'rect'], default: DEFAULT_SETTINGS.penTip },
  penRadius: { type: 'number', minimum: 1, maximum: 60, default: DEFAULT_SETTINGS.penRadius },
  penRectWidth: { type: 'number', minimum: 1, maximum: 120, default: DEFAULT_SETTINGS.penRectWidth },
  penRectHeight: { type: 'number', minimum: 1, maximum: 120, default: DEFAULT_SETTINGS.penRectHeight },
  penOpacity: { type: 'number', minimum: 0, maximum: 100, default: DEFAULT_SETTINGS.penOpacity },
  shapeOpacity: { type: 'number', minimum: 0, maximum: 100, default: DEFAULT_SETTINGS.shapeOpacity },
  textOpacity: { type: 'number', minimum: 0, maximum: 100, default: DEFAULT_SETTINGS.textOpacity },
  lockAfterSeconds: { type: 'number', minimum: 0, maximum: 30, default: DEFAULT_SETTINGS.lockAfterSeconds },
  lockAfterDraw: { type: 'boolean', default: DEFAULT_SETTINGS.lockAfterDraw },
} as const;

export interface ShortcutUpdateResult {
  ok: boolean;
  reason?: 'duplicate' | 'invalid' | 'system-conflict';
}

class SettingsStoreImpl {
  private store: Store<AppSettings> | null = null;

  /**
   * Lazy construction: electron-store/app paths must not be touched while
   * the main-process module graph is being loaded (app may not be ready yet).
   */
  private ensure(): Store<AppSettings> {
    if (!this.store) {
      this.store = new Store<AppSettings>({
        name: 'settings',
        defaults: DEFAULT_SETTINGS,
        schema: settingsSchema as unknown as Store.Schema<AppSettings>,
        clearInvalidConfig: false,
      });
      this.applyInstallerLanguage(this.store);
    }
    return this.store;
  }

  /** Consume the language chosen on the NSIS language page on first launch. */
  private applyInstallerLanguage(store: Store<AppSettings>): void {
    if (!app.isPackaged) return;
    const marker = join(app.getPath('userData'), 'install-language.txt');
    if (!existsSync(marker)) return;
    try {
      const value = readFileSync(marker, 'utf8').trim();
      // Only apply when the user has not explicitly chosen a language before.
      const raw = store.store as unknown as Record<string, unknown>;
      if (!('language' in raw) && (value === 'en' || value === 'zh-TW')) {
        store.set('language', value);
      }
      unlinkSync(marker);
    } catch {
      // A missing/corrupt marker must never prevent startup.
    }
  }

  getAll(): AppSettings {
    const raw = this.ensure().store;
    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      shortcuts: { ...DEFAULT_SHORTCUTS, ...(raw.shortcuts ?? {}) },
    };
  }

  get<K extends keyof AppSettings>(key: K): AppSettings[K] {
    const value = this.ensure().get(key);
    return value === undefined ? DEFAULT_SETTINGS[key] : value;
  }

  set<K extends keyof AppSettings>(key: K, value: AppSettings[K]): AppSettings {
    this.ensure().set(key, value);
    return this.getAll();
  }

  /** Only persists on success; conflicts keep the previous value. */
  setShortcut(action: ShortcutAction, accelerator: string): ShortcutUpdateResult {
    if (!/^([A-Za-z0-9]+[+])+[A-Za-z0-9]+$/.test(accelerator)) {
      return { ok: false, reason: 'invalid' };
    }
    const canonical = accelerator.trim();
    const shortcuts: ShortcutSettings = { ...this.get('shortcuts') };
    for (const key of Object.keys(shortcuts) as ShortcutAction[]) {
      if (key !== action && shortcuts[key].toLowerCase() === canonical.toLowerCase()) {
        return { ok: false, reason: 'duplicate' };
      }
    }
    const before = shortcuts[action];
    if (before.toLowerCase() === canonical.toLowerCase()) {
      return { ok: true };
    }
    shortcuts[action] = canonical;
    this.ensure().set('shortcuts', shortcuts);
    return { ok: true };
  }

}

export const settingsStore = new SettingsStoreImpl();
