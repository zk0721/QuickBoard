import { ManagedWindow } from './ManagedWindow';

class TutorialWindowImpl extends ManagedWindow {
  constructor() {
    super('tutorial', {
      width: 680,
      height: 680,
      minWidth: 520,
      minHeight: 480,
      title: 'QuickBoard — Tutorial',
      resizable: true,
      autoHideMenuBar: true,
      backgroundColor: '#f7f8fa',
    });
  }
}

export const tutorialWindow = new TutorialWindowImpl();
