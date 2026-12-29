import { useState } from 'react';
import type { ExportBackground, ExportChoice, ExportFormat } from '../../../shared/types';
import type { Translator } from '../../i18n';
import styles from './ExportDialog.module.css';

interface ExportDialogProps {
  t: Translator;
  onCancel: () => void;
  onConfirm: (choice: ExportChoice) => void;
}

export function ExportDialog({ t, onCancel, onConfirm }: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [background, setBackground] = useState<ExportBackground>('transparent');
  const [filePath, setFilePath] = useState<string>('');

  const choosePath = async () => {
    const defaultName = `QuickBoard-${Date.now()}.${format}`;
    const picked = await window.boardApi.chooseExportPath(defaultName);
    if (picked) setFilePath(picked);
  };

  return (
    <div className={styles.backdrop} onMouseDown={onCancel}>
      <div className={styles.card} onMouseDown={(e) => e.stopPropagation()}>
        <h2 className={styles.title}>{t('export.title')}</h2>

        <div className={styles.field}>
          <span className={styles.label}>{t('export.format')}</span>
          <div className={styles.segmented}>
            {(['png', 'pdf'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={`${styles.option} ${format === item ? styles.optionActive : ''}`}
                onClick={() => {
                  setFormat(item);
                  setFilePath('');
                }}
              >
                {item.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{t('export.background')}</span>
          <div className={styles.segmented}>
            {(['transparent', 'screen'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={`${styles.option} ${background === item ? styles.optionActive : ''}`}
                onClick={() => setBackground(item)}
              >
                {t(item === 'transparent' ? 'export.transparent' : 'export.screen')}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{t('export.path')}</span>
          <div className={styles.pathRow}>
            <span className={styles.path} title={filePath}>{filePath || '—'}</span>
            <button type="button" className={styles.browse} onClick={() => void choosePath()}>
              {t('export.choose')}
            </button>
          </div>
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={onCancel}>
            {t('export.cancel')}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            disabled={!filePath}
            onClick={() => onConfirm({ format, background, filePath })}
          >
            {t('export.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
