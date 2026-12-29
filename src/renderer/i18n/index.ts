import type { Language } from '../../shared/types';
import { en } from './en';
import { zhTW, type TranslationKey } from './zh-TW';

const resources: Record<Language, Record<TranslationKey, string>> = {
  'zh-TW': zhTW,
  en,
};

export type Translator = (key: TranslationKey) => string;

export function createTranslator(language: Language): Translator {
  const dict = resources[language] ?? resources['zh-TW'];
  return (key) => dict[key] ?? key;
}

export type { TranslationKey };
