import { ManagedWindow } from './ManagedWindow';

class LibraryWindowImpl extends ManagedWindow {
  constructor() {
    super('library', {
      width: 860,
      height: 620,
      minWidth: 560,
      minHeight: 420,
      title: 'QuickBoard — Image Library',
      resizable: true,
      autoHideMenuBar: true,
      backgroundColor: '#f7f8fa',
    });
  }
}

export const libraryWindow = new LibraryWindowImpl();
