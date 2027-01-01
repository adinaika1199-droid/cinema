import { useEffect, useLayoutEffect, useState } from 'react'
import i18n from '../i18n'
import { AppContext } from './app-context'
import { loadPersistent, savePersistent } from '../utils/persistence'

function getInitialTheme() {
  return 'light'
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
    setThemeState((prev) => prev === 'dark' ? 'light' : 'dark')
  }

  useEffect(() => {
    // The theme is intentionally session-only. Remove legacy preferences so
    // refreshes and new page loads always start in light mode.
    try { localStorage.removeItem('green-world-theme') } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    void i18n.changeLanguage(language)
  }, [language])

  useLayoutEffect(() => {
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

