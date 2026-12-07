import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import kk from '../../i18n/kk.json';
import ru from '../../i18n/ru.json';

export type Lang = 'kk' | 'ru';
export const LANGS: Lang[] = ['kk', 'ru'];
const KEY = 'tabyl:lang';

export function savedLang(): Lang | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'kk' || v === 'ru' ? v : null;
  } catch {
    return null;
  }
}

/** Browser language detection: Russian → ru, everything else → kk (default). */
export function detectLang(): Lang {
  const langs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const l of langs) {
    const code = l.toLowerCase();
    if (code.startsWith('kk')) return 'kk';
    if (code.startsWith('ru')) return 'ru';
  }
  return 'kk';
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode */
  }
  void i18n.changeLanguage(lang);
}

void i18n.use(initReactI18next).init({
  resources: { kk: { translation: kk }, ru: { translation: ru } },
  lng: savedLang() ?? 'kk',
  fallbackLng: 'kk',
  interpolation: { escapeValue: false },
  returnNull: false,
});

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});
document.documentElement.lang = i18n.language;

export default i18n;
