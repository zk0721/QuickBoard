import { ManagedWindow } from './ManagedWindow';

class SettingsWindowImpl extends ManagedWindow {
  constructor() {
    super('settings', {
      width: 720,
      height: 640,
      minWidth: 600,
      minHeight: 520,
      title: 'QuickBoard — Settings',
      resizable: true,
      autoHideMenuBar: true,
      backgroundColor: '#f7f8fa',
    });
  }
}

export const settingsWindow = new SettingsWindowImpl();
