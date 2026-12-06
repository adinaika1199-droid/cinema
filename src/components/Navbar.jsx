import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Leaf, Menu, X, UserRound, Sun, Moon } from 'lucide-react'
import { useApp } from '../context/useApp'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { t, i18n } = useTranslation()
  const { setLanguage, theme, toggleTheme } = useApp()

  const handleNavigationClick = () => {
    setOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const navCopy = {
    ky: { gallery: 'Галерея', community: 'Коомчулук', calendar: 'Календарь', brandBefore: 'Менин', brandAccent: 'бакчам' },
    ru: { gallery: 'Галерея', community: 'Сообщество', calendar: 'Календарь', brandBefore: 'Мой', brandAccent: 'сад' },
    en: { gallery: 'Gallery', community: 'Community', calendar: 'Calendar', brandBefore: 'My', brandAccent: 'Garden' },
  }[i18n.resolvedLanguage] || { gallery: 'Галерея', community: 'Коомчулук', calendar: 'Календарь', brandBefore: 'Менин', brandAccent: 'бакчам' }

  const links = [
    ['/', t('nav.home')],
    ['/gallery', navCopy.gallery],
    ['/community', navCopy.community],
    ['/my-garden', t('nav.garden')],
    ['/calendar', navCopy.calendar],
    ['/ai-scan', t('nav.aiScan')],
    ['/plants', t('nav.plants')],
  ]

  return (
    <header className="navbar">
      <div className="nav-inner container">
        <Link className="brand" to="/" onClick={handleNavigationClick}>
          <span className="brand-mark"><Leaf size={22} /></span>
          <span>{navCopy.brandBefore} <b>{navCopy.brandAccent}</b></span>
        </Link>

        <nav className={open ? 'nav-links open' : 'nav-links'}>
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} onClick={handleNavigationClick}>{label}</NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          {/* Theme toggle */}
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Жарык тема' : 'Күңүрт тема'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Language selector */}
          <select
            className="language"
            value={i18n.resolvedLanguage}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label={t('common.language')}
          >
            <option value="ky">🇰🇬 KY</option>
            <option value="ru">🇷🇺 RU</option>
            <option value="en">🇬🇧 EN</option>
          </select>

          <Link className="profile-button" to="/profile" aria-label={t('common.profile')}>
            <UserRound size={20} />
          </Link>

          <button
            className="menu-button"
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={t('common.menu')}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
