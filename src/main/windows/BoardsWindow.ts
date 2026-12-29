import { ManagedWindow } from './ManagedWindow';

class BoardsWindowImpl extends ManagedWindow {
  constructor() {
    super('boards', {
      width: 860,
      height: 620,
      minWidth: 560,
      minHeight: 420,
      title: 'QuickBoard — Board Library',
      resizable: true,
      autoHideMenuBar: true,
      backgroundColor: '#f7f8fa',
    });
  }
}

export const boardsWindow = new BoardsWindowImpl();
