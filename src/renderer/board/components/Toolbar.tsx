import { useEffect, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { PRIMARY_TOOL_IDS, SHAPE_TOOL_IDS, TOOL_SHORTCUTS } from '../../../shared/constants';
import type { AppSettings, ToolId } from '../../../shared/types';
import { Icon, type IconName } from '../../components/Icons';
import type { Translator } from '../../i18n';
import type { Tool } from '../engine/types';
import { ColorPicker } from './ColorPicker';
import styles from './Toolbar.module.css';

export type ToolbarPanel = 'picker' | 'shapes' | 'params' | 'more' | null;

interface ToolbarProps {
  t: Translator;
  tools: Tool[];
  settings: AppSettings;
  activeToolId: ToolId;
  canUndo: boolean;
  canRedo: boolean;
  dropUp: boolean;
  panel: ToolbarPanel;
  onPanelChange: (panel: ToolbarPanel) => void;
  onSelectTool: (id: ToolId) => void;
  onSettingChange: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExport: () => void;
  onOpenLibrary: () => void;
  onOpenBoards: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onSaveBoard: () => void;
  onToggleBoard: () => void;
  onClose: () => void;
}

const SHAPE_SET = new Set<ToolId>(SHAPE_TOOL_IDS);
type Panel = ToolbarPanel;

export function Toolbar(props: ToolbarProps) {
  const {
    t, tools, settings, activeToolId, canUndo, canRedo, dropUp, panel, onPanelChange,
    onSelectTool, onSettingChange, onUndo, onRedo, onClear, onExport,
    onOpenLibrary, onOpenBoards, onOpenSettings, onOpenTutorial, onSaveBoard,
    onToggleBoard, onClose,
  } = props;

  const changePanel = (next: Panel) => onPanelChange(next);

  // Toggle click-through based on pointer position. Mouse enter/leave alone is
  // unreliable here: the window is resized whenever a flyout opens, which can
  // swallow or mis-fire those events and leave buttons dead.
  useEffect(() => {
    let interactive = false;
    const sync = (inside: boolean) => {
      if (inside === interactive) return;
      interactive = inside;
      void window.boardApi.setToolbarMousePassthrough(!inside);
    };
    const hitSurface = (x: number, y: number): boolean => {
      const el = document.elementFromPoint(x, y);
      return !!el?.closest('[data-qb-surface="true"]');
    };
    const onMove = (e: MouseEvent) => sync(hitSurface(e.clientX, e.clientY));
    const onLeave = () => sync(false);
    window.addEventListener('mousemove', onMove, true);
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // Drag the standalone toolbar window using absolute screen coordinates so
  // window repositioning never feeds back into the drag delta.
  const onGripDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    let lastX = e.screenX;
    let lastY = e.screenY;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.screenX - lastX;
      const dy = ev.screenY - lastY;
      lastX = ev.screenX;
      lastY = ev.screenY;
      if (dx !== 0 || dy !== 0) void window.boardApi.moveToolbarBy(dx, dy);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const colorKey: 'penColor' | 'shapeColor' | 'textColor' = activeToolId === 'text'
    ? 'textColor'
    : SHAPE_SET.has(activeToolId)
      ? 'shapeColor'
      : 'penColor';
  const opacityKey: 'penOpacity' | 'shapeOpacity' | 'textOpacity' = activeToolId === 'text'
    ? 'textOpacity'
    : SHAPE_SET.has(activeToolId)
      ? 'shapeOpacity'
      : 'penOpacity';
  const widthKey: 'shapeWidth' | 'penWidth' | 'fontSize' = SHAPE_SET.has(activeToolId)
    ? 'shapeWidth'
    : activeToolId === 'pen'
      ? 'penWidth'
      : 'fontSize';
  const currentColor = settings[colorKey];
  const currentOpacity = settings[opacityKey];
  const widthValue = settings[widthKey];
  const showWidth = activeToolId === 'pen' || activeToolId === 'text' || SHAPE_SET.has(activeToolId);
  const showOpacity = showWidth;
  const showFill = SHAPE_SET.has(activeToolId) && activeToolId !== 'arrow' && activeToolId !== 'line';
  const isShapeActive = SHAPE_SET.has(activeToolId);

  const toolById = new Map(tools.map((tool) => [tool.id, tool]));
  const shortcutOf = (id: ToolId) => TOOL_SHORTCUTS[id];
  const togglePanel = (next: Exclude<Panel, null>) => changePanel(panel === next ? null : next);

  const toolButton = (id: ToolId, icon: IconName, label: string, active: boolean, onClick: () => void) => (
    <button
      key={id}
      type="button"
      className={`${styles.button} ${active ? styles.buttonActive : ''}`}
      title={`${label} (${shortcutOf(id)})`}
      aria-pressed={active}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );

  const commandButton = (
    key: string,
    icon: IconName,
    label: string,
    shortcut: string | undefined,
    onClick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      className={styles.menuItem}
      title={shortcut ? `${label} (${shortcut})` : label}
      onClick={() => {
        changePanel(null);
        onClick();
      }}
    >
      <Icon name={icon} size={16} />
      <span>{label}</span>
      {shortcut && <kbd className={styles.kbd}>{shortcut}</kbd>}
    </button>
  );

  return (
    <div
      className={`${styles.toolbar} ${dropUp ? styles.dropUp : styles.dropDown}`}
      data-qb-surface="true"
    >
      <div className={styles.grip} title={t('toolbar.drag')} onPointerDown={onGripDown}>
        <Icon name="grip" size={14} />
      </div>

      <div className={styles.group}>
        {PRIMARY_TOOL_IDS.map((id) => {
          const tool = toolById.get(id);
          if (!tool) return null;
          return toolButton(
            id,
            tool.icon as IconName,
            t(tool.labelKey as Parameters<Translator>[0]),
            id === activeToolId,
            () => {
              changePanel(null);
              onSelectTool(id);
            },
          );
        })}
        <button
          type="button"
          className={`${styles.button} ${isShapeActive || panel === 'shapes' ? styles.buttonActive : ''}`}
          title={`${t('toolbar.shapes')} (${t('toolbar.shapesHint')})`}
          aria-pressed={isShapeActive}
          onClick={() => togglePanel('shapes')}
        >
          <Icon name={isShapeActive ? (activeToolId as IconName) : 'shapes'} />
        </button>
        <button
          type="button"
          className={`${styles.button} ${panel === 'picker' ? styles.buttonActive : ''}`}
          title={`${t('toolbar.color')} (${t('toolbar.colorHint')})`}
          onClick={() => togglePanel('picker')}
        >
          <span className={styles.colorDot} style={{ background: currentColor, opacity: currentOpacity / 100 }} />
        </button>
        <button
          type="button"
          className={`${styles.button} ${panel === 'params' ? styles.buttonActive : ''}`}
          title={t('toolbar.params')}
          onClick={() => togglePanel('params')}
        >
          <Icon name="sliders" />
        </button>
      </div>

      <div className={styles.divider} />

      <div className={styles.group}>
        <button type="button" className={styles.button} title={`${t('tool.undo')} (Ctrl+Z)`} disabled={!canUndo} onClick={onUndo}>
          <Icon name="undo" />
        </button>
        <button type="button" className={styles.button} title={`${t('tool.redo')} (Ctrl+Shift+Z)`} disabled={!canRedo} onClick={onRedo}>
          <Icon name="redo" />
        </button>
        <button
          type="button"
          className={`${styles.button} ${panel === 'more' ? styles.buttonActive : ''}`}
          title={t('toolbar.more')}
          onClick={() => togglePanel('more')}
        >
          <Icon name="more" />
        </button>
      </div>

      {panel === 'shapes' && (
        <Flyout dropUp={dropUp} className={styles.shapeFlyout}>
          <div className={styles.flyoutTitle}>{t('toolbar.shapes')}</div>
          <div className={styles.flyoutRow}>
            {SHAPE_TOOL_IDS.map((id) => {
              const tool = toolById.get(id);
              if (!tool) return null;
              return toolButton(
                id,
                tool.icon as IconName,
                t(tool.labelKey as Parameters<Translator>[0]),
                id === activeToolId,
                () => {
                  changePanel(null);
                  onSelectTool(id);
                },
              );
            })}
          </div>
          <div className={styles.flyoutHint}>{t('toolbar.altRegular')}</div>
        </Flyout>
      )}

      {panel === 'picker' && (
        <ColorPicker
          t={t}
          color={currentColor}
          opacity={currentOpacity}
          dropUp={dropUp}
          onColorChange={(hex) => onSettingChange(colorKey, hex)}
          onOpacityChange={(value) => onSettingChange(opacityKey, value)}
          onClose={() => changePanel(null)}
        />
      )}

      {panel === 'params' && (
        <Flyout dropUp={dropUp} className={styles.paramsFlyout}>
          <div className={styles.flyoutTitle}>{t('toolbar.params')}</div>

          {showWidth && (
            <div className={styles.paramRow}>
              <span className={styles.paramLabel}>
                {activeToolId === 'text' ? t('toolbar.fontSize') : t('toolbar.width')}
              </span>
              <input
                className={styles.slider}
                type="range"
                min={widthKey === 'fontSize' ? 10 : 1}
                max={widthKey === 'fontSize' ? 72 : widthKey === 'penWidth' ? 20 : 12}
                value={widthValue}
                onChange={(e) => onSettingChange(widthKey, Number(e.target.value))}
              />
              <input
                className={styles.number}
                type="number"
                min={1}
                max={120}
                value={widthValue}
                onChange={(e) => onSettingChange(widthKey, clampNumber(Number(e.target.value), 1, 120))}
              />
            </div>
          )}

          {showOpacity && (
            <div className={styles.paramRow}>
              <span className={styles.paramLabel}>{t('toolbar.opacity')}</span>
              <input
                className={styles.slider}
                type="range"
                min={0}
                max={100}
                value={currentOpacity}
                onChange={(e) => onSettingChange(opacityKey, Number(e.target.value))}
              />
              <input
                className={styles.number}
                type="number"
                min={0}
                max={100}
                value={currentOpacity}
                onChange={(e) => onSettingChange(opacityKey, clampNumber(Number(e.target.value), 0, 100))}
              />
              <span className={styles.unit}>%</span>
            </div>
          )}

          {activeToolId === 'pen' && (
            <>
              <div className={styles.paramRow}>
                <span className={styles.paramLabel}>{t('toolbar.penTip')}</span>
                <div className={styles.segmented}>
                  {(['circle', 'rect'] as const).map((tip) => (
                    <button
                      key={tip}
                      type="button"
                      className={`${styles.segment} ${settings.penTip === tip ? styles.segmentActive : ''}`}
                      onClick={() => onSettingChange('penTip', tip)}
                    >
                      {t(tip === 'circle' ? 'toolbar.tipCircle' : 'toolbar.tipRect')}
                    </button>
                  ))}
                </div>
              </div>
              {settings.penTip === 'circle' ? (
                <div className={styles.paramRow}>
                  <span className={styles.paramLabel}>{t('toolbar.tipRadius')}</span>
                  <input
                    className={styles.slider}
                    type="range"
                    min={1}
                    max={60}
                    value={settings.penRadius}
                    onChange={(e) => onSettingChange('penRadius', Number(e.target.value))}
                  />
                  <input
                    className={styles.number}
                    type="number"
                    min={1}
                    max={60}
                    value={settings.penRadius}
                    onChange={(e) => onSettingChange('penRadius', clampNumber(Number(e.target.value), 1, 60))}
                  />
                </div>
              ) : (
                <>
                  <div className={styles.paramRow}>
                    <span className={styles.paramLabel}>{t('toolbar.tipWidth')}</span>
                    <input
                      className={styles.slider}
                      type="range"
                      min={1}
                      max={120}
                      value={settings.penRectWidth}
                      onChange={(e) => onSettingChange('penRectWidth', Number(e.target.value))}
                    />
                    <input
                      className={styles.number}
                      type="number"
                      min={1}
                      max={120}
                      value={settings.penRectWidth}
                      onChange={(e) => onSettingChange('penRectWidth', clampNumber(Number(e.target.value), 1, 120))}
                    />
                  </div>
                  <div className={styles.paramRow}>
                    <span className={styles.paramLabel}>{t('toolbar.tipHeight')}</span>
                    <input
                      className={styles.slider}
                      type="range"
                      min={1}
                      max={120}
                      value={settings.penRectHeight}
                      onChange={(e) => onSettingChange('penRectHeight', Number(e.target.value))}
                    />
                    <input
                      className={styles.number}
                      type="number"
                      min={1}
                      max={120}
                      value={settings.penRectHeight}
                      onChange={(e) => onSettingChange('penRectHeight', clampNumber(Number(e.target.value), 1, 120))}
                    />
                  </div>
                </>
              )}
            </>
          )}

          {showFill && (
            <div className={styles.paramRow}>
              <span className={styles.paramLabel}>{t('toolbar.fill')}</span>
              <button
                type="button"
                className={`${styles.segment} ${settings.shapeFilled ? styles.segmentActive : ''}`}
                onClick={() => onSettingChange('shapeFilled', !settings.shapeFilled)}
              >
                {t(settings.shapeFilled ? 'toolbar.on' : 'toolbar.off')}
              </button>
            </div>
          )}

          {activeToolId === 'eraser' && (
            <div className={styles.paramRow}>
              <span className={styles.paramLabel}>{t('settings.eraserMode')}</span>
              <div className={styles.segmented}>
                {(['object', 'pixel'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`${styles.segment} ${settings.eraserMode === mode ? styles.segmentActive : ''}`}
                    onClick={() => onSettingChange('eraserMode', mode)}
                  >
                    {t(mode === 'object' ? 'toolbar.objectErase' : 'toolbar.pixelErase')}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={styles.flyoutHint}>{t('toolbar.lockHint')}</div>
        </Flyout>
      )}

      {panel === 'more' && (
        <Flyout dropUp={dropUp} className={styles.moreFlyout}>
          <div className={styles.flyoutTitle}>{t('toolbar.more')}</div>
          {commandButton('clear', 'clear', t('tool.clear'), settings.shortcuts.clearBoard, onClear)}
          {commandButton('export', 'export', t('tool.export'), settings.shortcuts.exportBoard, onExport)}
          {commandButton('save', 'save', t('tool.saveBoard'), undefined, onSaveBoard)}
          {commandButton('library', 'library', t('tool.library'), undefined, onOpenLibrary)}
          {commandButton('boards', 'boards', t('tool.boards'), undefined, onOpenBoards)}
          {commandButton('tutorial', 'tutorial', t('tool.tutorial'), undefined, onOpenTutorial)}
          {commandButton('settings', 'settings', t('tool.settings'), settings.shortcuts.settings, onOpenSettings)}
          <div className={styles.menuDivider} />
          {commandButton('hideTemp', 'layers', t('tool.temporarilyHide'), settings.shortcuts.toggleBoard, onToggleBoard)}
          {commandButton('close', 'close', t('tool.close'), settings.shortcuts.closeBoard, onClose)}
        </Flyout>
      )}
    </div>
  );
}

function Flyout({
  children,
  dropUp,
  className,
}: {
  children: ReactNode;
  dropUp: boolean;
  className?: string;
}) {
  return (
    <div className={`${styles.flyout} ${dropUp ? styles.flyoutUp : styles.flyoutDown} ${className ?? ''}`}>
      {children}
    </div>
  );
}

function clampNumber(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isNaN(v) ? min : Math.round(v)));
}
