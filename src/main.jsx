import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App.jsx'

if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}
const scrollToTopOnLoad = () => window.scrollTo(0, 0)
if (document.readyState === 'complete') {
  scrollToTopOnLoad()
} else {
  window.addEventListener('load', scrollToTopOnLoad, { once: true })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
