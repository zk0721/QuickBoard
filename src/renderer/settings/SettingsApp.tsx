import { useEffect, useState } from 'react';
import { DEFAULT_SHORTCUTS } from '../../shared/constants';
import type {
  BoardSizePreset,
  Language,
  ShortcutAction,
} from '../../shared/types';
import { Icon } from '../components/Icons';
import { useI18n } from '../i18n/useI18n';
import styles from './Settings.module.css';

const SHORTCUT_ACTIONS: ShortcutAction[] = [
  'toggleBoard',
  'closeBoard',
  'clearBoard',
  'exportBoard',
  'settings',
];

const SHORTCUT_LABELS: Record<ShortcutAction, Parameters<ReturnType<typeof useI18n>['t']>[0]> = {
  toggleBoard: 'settings.toggleBoard',
  closeBoard: 'settings.closeBoard',
  clearBoard: 'settings.clearBoard',
  exportBoard: 'settings.exportBoard',
  settings: 'settings.settings',
};

const SIZE_PRESETS: BoardSizePreset[] = ['full', 'half', 'quarter'];
const SIZE_LABELS = {
  full: 'settings.full',
  half: 'settings.half',
  quarter: 'settings.quarter',
} as const;

export function SettingsApp() {
  const { t, settings } = useI18n();
  const [recording, setRecording] = useState<ShortcutAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const update = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    void window.boardApi.setSetting(key, value);
  };

  useEffect(() => {
    if (!recording) return;
    setNotice(null);
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecording(null);
        return;
      }
      const accelerator = acceleratorFromEvent(e);
      if (!accelerator) return;
      setRecording(null);
      void window.boardApi.setShortcut(recording, accelerator).then((result) => {
        if (!result.ok) setNotice(t('settings.conflict'));
      });
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recording, t]);

  return (
    <div className="app-surface">
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1 className={styles.title}>{t('settings.title')}</h1>
            <span className={styles.brand}>{t('app.name')}</span>
          </div>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('settings.language')}</h2>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.language')}</span>
              <div className={styles.segmented}>
                {(['zh-TW', 'en'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    className={`${styles.option} ${settings.language === lang ? styles.optionActive : ''}`}
                    onClick={() => update('language', lang)}
                  >
                    {lang === 'zh-TW' ? '繁體中文' : 'English'}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>
                {t('settings.boardSize')}
              </span>
              <div className={styles.segmented}>
                {SIZE_PRESETS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={`${styles.option} ${settings.boardSize === size ? styles.optionActive : ''}`}
                    onClick={() => update('boardSize', size)}
                  >
                    {t(SIZE_LABELS[size])}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.skipTaskbar')}</span>
              <button
                type="button"
                className={`${styles.toggle} ${settings.skipTaskbar ? styles.toggleOn : ''}`}
                aria-pressed={settings.skipTaskbar}
                onClick={() => update('skipTaskbar', !settings.skipTaskbar)}
              />
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('settings.shortcuts')}</h2>
            {SHORTCUT_ACTIONS.map((action) => {
              const isRecording = recording === action;
              return (
                <div key={action} className={styles.row}>
                  <span className={styles.label}>{t(SHORTCUT_LABELS[action])}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`${styles.shortcutValue} ${isRecording ? styles.recording : ''}`}>
                      {isRecording ? t('settings.recording') : settings.shortcuts[action] || DEFAULT_SHORTCUTS[action]}
                    </span>
                    <button
                      type="button"
                      className={styles.recordButton}
                      onClick={() => setRecording(isRecording ? null : action)}
                    >
                      {t('settings.record')}
                    </button>
                  </div>
                </div>
              );
            })}
            {notice && <div className={styles.notice}>{notice}</div>}
            <div className={styles.notice}>{t('settings.shortcutHint')}</div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('settings.toolDefaults')}</h2>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.penWidth')}</span>
              <div className={styles.rangeRow}>
                <input
                  type="range"
                  className={styles.range}
                  min={1}
                  max={20}
                  value={settings.penWidth}
                  onChange={(e) => update('penWidth', Number(e.target.value))}
                />
                <span className={styles.rangeValue}>{settings.penWidth}</span>
              </div>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.shapeWidth')}</span>
              <div className={styles.rangeRow}>
                <input
                  type="range"
                  className={styles.range}
                  min={1}
                  max={12}
                  value={settings.shapeWidth}
                  onChange={(e) => update('shapeWidth', Number(e.target.value))}
                />
                <span className={styles.rangeValue}>{settings.shapeWidth}</span>
              </div>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.fontSize')}</span>
              <div className={styles.rangeRow}>
                <input
                  type="range"
                  className={styles.range}
                  min={10}
                  max={72}
                  value={settings.fontSize}
                  onChange={(e) => update('fontSize', Number(e.target.value))}
                />
                <span className={styles.rangeValue}>{settings.fontSize}</span>
              </div>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.eraserMode')}</span>
              <div className={styles.segmented}>
                {(['object', 'pixel'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`${styles.option} ${settings.eraserMode === mode ? styles.optionActive : ''}`}
                    onClick={() => update('eraserMode', mode)}
                  >
                    {t(mode === 'object' ? 'toolbar.objectErase' : 'toolbar.pixelErase')}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.lockAfterDraw')}</span>
              <button
                type="button"
                className={`${styles.toggle} ${settings.lockAfterDraw ? styles.toggleOn : ''}`}
                aria-pressed={settings.lockAfterDraw}
                onClick={() => update('lockAfterDraw', !settings.lockAfterDraw)}
              />
            </div>
            <div className={styles.row}>
              <span className={styles.label}>{t('settings.lockAfterSeconds')}</span>
              <div className={styles.rangeRow}>
                <input
                  type="range"
                  className={styles.range}
                  min={0}
                  max={10}
                  value={settings.lockAfterSeconds}
                  onChange={(e) => update('lockAfterSeconds', Number(e.target.value))}
                />
                <span className={styles.rangeValue}>{settings.lockAfterSeconds}</span>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('app.name')}</h2>
            <div className={styles.links}>
              <button type="button" className={styles.linkButton} onClick={() => void window.boardApi.openLibrary()}>
                <Icon name="library" size={15} />
                {t('settings.library')}
              </button>
              <button type="button" className={styles.linkButton} onClick={() => void window.boardApi.openBoards()}>
                <Icon name="boards" size={15} />
                {t('settings.boards')}
              </button>
              <button type="button" className={styles.linkButton} onClick={() => void window.boardApi.openTutorial()}>
                <Icon name="tutorial" size={15} />
                {t('settings.tutorial')}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function acceleratorFromEvent(e: KeyboardEvent): string | null {
  const modifiers: string[] = [];
  if (e.ctrlKey) modifiers.push('Ctrl');
  if (e.altKey) modifiers.push('Alt');
  if (e.shiftKey) modifiers.push('Shift');
  if (e.metaKey) modifiers.push('Super');
  if (modifiers.length === 0) return null;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null;

  let keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (keyName === ' ') keyName = 'Space';
  if (keyName === '+') keyName = 'Plus';
  return [...modifiers, keyName].join('+');
}
