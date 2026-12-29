import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '../../shared/defaults';
import { IPC } from '../../shared/ipc-channels';
import type { AppSettings } from '../../shared/types';
import { createTranslator, type Translator } from './index';

export function useI18n(): { t: Translator; settings: AppSettings; refresh: () => Promise<void> } {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const refresh = async () => {
    const next = await window.boardApi.getSettings();
    setSettings(next);
  };

  useEffect(() => {
    void refresh();
    return window.boardApi.onChannel(IPC.SETTINGS_CHANGED, (payload) => {
      if (payload) setSettings(payload as AppSettings);
    });
  }, []);

  return { t: createTranslator(settings.language), settings, refresh };
}
