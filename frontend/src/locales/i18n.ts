import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import soTranslation from './so/translation.json';
import enTranslation from './en/translation.json';

const savedLang = typeof window !== 'undefined' ? window.localStorage.getItem('deynbook_lang') : null;

i18n.use(initReactI18next).init({
  resources: {
    so: { translation: soTranslation },
    en: { translation: enTranslation },
  },
  lng: savedLang === 'en' || savedLang === 'so' ? savedLang : 'so',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
