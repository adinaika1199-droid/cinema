import { Leaf, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { i18n } = useTranslation()
  const lang = ['ky', 'ru', 'en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const copy = {
    ky: {
      slogan: 'Өсүмдүктөрүңүзгө акурат кам көрүүңүздүн оңой жолу.',
      quick: 'Ыкчам шилтемелер', gallery: 'Галерея', community: 'Коомчулук', ai: 'AI сканер', plants: 'Өсүмдүктөр',
      service: 'Кардарларга кызмат', help: 'Жардам борбору', returns: 'Кайтаруу', shipping: 'Жеткирүү', warranty: 'Кепилдик',
      contact: 'Байланыш', address: 'Бишкек, Кыргызстан', copyright: '© 2026 Менин бакчам. Бардык укуктар корголгон.',
      brandBefore: 'Менин', brandAccent: 'бакчам',
    },
    ru: {
      slogan: 'Умный способ заботиться о ваших растениях.',
      quick: 'Быстрые ссылки', gallery: 'Галерея', community: 'Сообщество', ai: 'AI Скан', plants: 'Растения',
      service: 'Обслуживание', help: 'Центр помощи', returns: 'Возврат', shipping: 'Доставка', warranty: 'Гарантия',
      contact: 'Контакты', address: 'Бишкек, Кыргызстан', copyright: '© 2026 Мой сад. Все права защищены.',
      brandBefore: 'Мой', brandAccent: 'сад',
    },
    en: {
      slogan: 'The smart way to care for your plants.',
      quick: 'Quick Links', gallery: 'Gallery', community: 'Community', ai: 'AI Scan', plants: 'Plants',
      service: 'Customer Service', help: 'Help Center', returns: 'Returns', shipping: 'Shipping Info', warranty: 'Warranty',
      contact: 'Contact Us', address: 'Bishkek, Kyrgyzstan', copyright: '© 2026 My Garden. All rights reserved.',
      brandBefore: 'My', brandAccent: 'Garden',
    },
  }[lang]

  return <footer className="footer technova-footer">
    <div className="container footer-main">
      <div className="footer-brand-block">
        <Link className="brand footer-brand" to="/" aria-label={`${copy.brandBefore} ${copy.brandAccent}`}>
          <span className="brand-mark"><Leaf size={18}/></span>
          <span>{copy.brandBefore} <b>{copy.brandAccent}</b></span>
        </Link>
        <p>{copy.slogan}</p>
      </div>

      <nav className="footer-links-column" aria-label={copy.quick}>
        <h3>{copy.quick}</h3>
        <Link to="/gallery">{copy.gallery}</Link>
        <Link to="/community">{copy.community}</Link>
        <Link to="/ai-scan">{copy.ai}</Link>
        <Link to="/plants">{copy.plants}</Link>
      </nav>

      <nav className="footer-links-column" aria-label={copy.service}>
        <h3>{copy.service}</h3>
        <Link to="/">{copy.help}</Link>
        <Link to="/">{copy.returns}</Link>
        <Link to="/">{copy.shipping}</Link>
        <Link to="/">{copy.warranty}</Link>
      </nav>

      <div className="footer-contact">
        <h3>{copy.contact}</h3>
        <a href="tel:+996550423597"><Phone size={16}/> 0550 423 597</a>
        <a href="mailto:alinaika1199@gmail.com"><Mail size={16}/> alinaika1199@gmail.com</a>
        <a href="https://maps.google.com/?q=Bishkek+Kyrgyzstan" target="_blank" rel="noreferrer"><MapPin size={16}/> {copy.address}</a>
      </div>
    </div>

    <div className="footer-bottom">
      <div className="footer-divider" />
      <p>{copy.copyright}</p>
    </div>
  </footer>
}
