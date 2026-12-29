import { useEffect, useRef, useState } from 'react';
import { IPC } from '../../shared/ipc-channels';
import type { AppSettings, ToolbarState } from '../../shared/types';
import { Toolbar, type ToolbarPanel } from '../board/components/Toolbar';
import { toolRegistry } from '../board/engine/ToolRegistry';
import { registerBuiltinTools } from '../board/tools';
import { useI18n } from '../i18n/useI18n';
import styles from './ToolbarApp.module.css';

registerBuiltinTools();

/** Independent floating toolbar window; state is mirrored by the main process. */
export function ToolbarApp() {
  const { t, settings } = useI18n();
  const [state, setState] = useState<ToolbarState>({
    activeToolId: 'pen',
    canUndo: false,
    canRedo: false,
  });
  const [panel, setPanel] = useState<ToolbarPanel>(null);
  const [dropUp, setDropUp] = useState(true);
  const panelSeq = useRef(0);

  useEffect(() => {
    void window.boardApi.getToolbarState().then(setState);
    const refreshLayout = () => {
      void window.boardApi.getToolbarLayout().then((layout) => setDropUp(layout.dropUp));
    };
    refreshLayout();
    const offState = window.boardApi.onChannel(IPC.TOOLBAR_STATE_CHANGED, (payload) => {
      setState(payload as ToolbarState);
      refreshLayout();
    });
    // The main process closes the flyout when the toolbar is hidden so the next
    // summon always starts from a clean, compact bar.
    const offReset = window.boardApi.onChannel(IPC.TOOLBAR_PANEL_RESET, () => {
      setPanel(null);
      refreshLayout();
    });
    return () => {
      offState();
      offReset();
    };
  }, []);

  const onPanelChange = (next: ToolbarPanel) => {
    const seq = ++panelSeq.current;
    if (!next) {
      setPanel(null);
      void window.boardApi.setToolbarPanel(null);
      return;
    }
    // Resolve the opening direction first so the flyout renders on the same
    // side the window grows toward; otherwise the bar jumps or panes are clipped.
    void window.boardApi.getToolbarLayout().then((layout) => {
      if (seq !== panelSeq.current) return;
      setDropUp(layout.dropUp);
      setPanel(next);
      void window.boardApi.setToolbarPanel(next);
    });
  };

  const changeSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    void window.boardApi.setSetting(key, value);
  };

  return (
    <div className={styles.root}>
      <Toolbar
        t={t}
        tools={toolRegistry.all()}
        settings={settings}
        activeToolId={state.activeToolId}
        canUndo={state.canUndo}
        canRedo={state.canRedo}
        dropUp={dropUp}
        panel={panel}
        onPanelChange={onPanelChange}
        onSelectTool={(id) => void window.boardApi.selectTool(id)}
        onSettingChange={changeSetting}
        onUndo={() => void window.boardApi.toolbarUndo()}
        onRedo={() => void window.boardApi.toolbarRedo()}
        onClear={() => void window.boardApi.clearBoard()}
        onExport={() => void window.boardApi.beginExport()}
        onOpenLibrary={() => void window.boardApi.openLibrary()}
        onOpenBoards={() => void window.boardApi.openBoards()}
        onOpenSettings={() => void window.boardApi.openSettings()}
        onOpenTutorial={() => void window.boardApi.openTutorial()}
        onSaveBoard={() => void window.boardApi.toolbarSaveBoard()}
        onToggleBoard={() => void window.boardApi.toggleBoard()}
        onClose={() => void window.boardApi.toolbarCloseBoard()}
      />
    </div>
  );
}
