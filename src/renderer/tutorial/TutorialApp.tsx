import type { TranslationKey } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import styles from './Tutorial.module.css';

const SECTIONS: { title: TranslationKey; body: TranslationKey }[] = [
  { title: 'tutorial.zoom', body: 'tutorial.zoom.body' },
  { title: 'tutorial.tools', body: 'tutorial.tools.body' },
  { title: 'tutorial.shapesPanel', body: 'tutorial.shapesPanel.body' },
  { title: 'tutorial.color', body: 'tutorial.color.body' },
  { title: 'tutorial.params', body: 'tutorial.params.body' },
  { title: 'tutorial.opacity', body: 'tutorial.opacity.body' },
  { title: 'tutorial.objects', body: 'tutorial.objects.body' },
  { title: 'tutorial.moveBoard', body: 'tutorial.moveBoard.body' },
  { title: 'tutorial.close', body: 'tutorial.close.body' },
  { title: 'tutorial.boardLibrary', body: 'tutorial.boardLibrary.body' },
  { title: 'tutorial.imageLibrary', body: 'tutorial.imageLibrary.body' },
  { title: 'tutorial.shortcuts', body: 'tutorial.shortcuts.body' },
  { title: 'tutorial.export', body: 'tutorial.export.body' },
  { title: 'tutorial.capture', body: 'tutorial.capture.body' },
  { title: 'tutorial.tray', body: 'tutorial.tray.body' },
];

export function TutorialApp() {
  const { t } = useI18n();

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <h1 className={styles.title}>{t('tutorial.title')}</h1>
        {SECTIONS.map((section) => (
          <section key={section.title} className={styles.section}>
            <h2 className={styles.sectionTitle}>{t(section.title)}</h2>
            <p className={styles.body}>{t(section.body)}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
