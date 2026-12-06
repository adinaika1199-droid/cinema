import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ky from './locales/ky.json'
import ru from './locales/ru.json'
import en from './locales/en.json'
import { loadPersistent } from './utils/persistence'

const savedLanguage = loadPersistent('green-world-language', 'ky') || 'ky'

void i18n.use(initReactI18next).init({
    resources: { ky: { translation: ky }, ru: { translation: ru }, en: { translation: en } },
    lng: ['ky', 'ru', 'en'].includes(savedLanguage) ? savedLanguage : 'ky',
    fallbackLng: 'ky',
    interpolation: { escapeValue: false },
})

export default i18n
