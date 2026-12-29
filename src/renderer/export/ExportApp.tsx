import { useState } from 'react';
import type { ExportChoice } from '../../shared/types';
import { ExportDialog } from '../board/components/ExportDialog';
import { useI18n } from '../i18n/useI18n';
import styles from './ExportApp.module.css';

/** Standalone top-most export window; the board is hidden while this is open. */
export function ExportApp() {
  const { t } = useI18n();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onConfirm = (choice: ExportChoice) => {
    setBusy(true);
    setStatus(null);
    void window.boardApi.exportBoard(choice).then((result) => {
      setBusy(false);
      if (result.ok) {
        setStatus(t('export.success'));
        window.setTimeout(() => void window.boardApi.closeExport(), 450);
      } else {
        setStatus(`${t('export.failed')}: ${result.error ?? ''}`);
      }
    });
  };

  return (
    <div className={styles.root}>
      <ExportDialog
        t={t}
        onCancel={() => void window.boardApi.closeExport()}
        onConfirm={onConfirm}
      />
      {busy && <div className={styles.status}>{t('export.confirm')}…</div>}
      {status && <div className={styles.status}>{status}</div>}
    </div>
  );
}
