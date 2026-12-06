import { useEffect, useState } from 'react'
import i18n from '../i18n'
import { AppContext } from './app-context'
import { loadPersistent, savePersistent } from '../utils/persistence'

function getInitialTheme() {
  const saved = loadPersistent('green-world-theme', null)
  if (saved === 'dark' || saved === 'light') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function AppProvider({ children }) {
  const [language, setLanguageState] = useState(() => loadPersistent('green-world-language', 'ky'))
  const [favorites, setFavorites] = useState(() => loadPersistent('green-world-favorites', []))
  const [theme, setThemeState] = useState(getInitialTheme)

  const setLanguage = (nextLanguage) => {
    const safeLanguage = ['ky', 'ru', 'en'].includes(nextLanguage) ? nextLanguage : 'ky'
    setLanguageState(safeLanguage)
    savePersistent('green-world-language', safeLanguage)
    void i18n.changeLanguage(safeLanguage)
  }

  const toggleTheme = () => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark'
      savePersistent('green-world-theme', next)
      return next
    })
  }

  useEffect(() => {
    document.documentElement.lang = language
    void i18n.changeLanguage(language)
  }, [language])

  useEffect(() => {
    const isDark = theme === 'dark'
    document.documentElement.classList.toggle('dark', isDark)
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    savePersistent('green-world-favorites', favorites)
  }, [favorites])

  const toggleFavorite = (id) => setFavorites((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id])
  const t = (key) => i18n.t(key)

  return <AppContext.Provider value={{ language, setLanguage, favorites, toggleFavorite, t, theme, toggleTheme }}>{children}</AppContext.Provider>
}

