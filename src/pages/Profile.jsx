import { useCallback, useEffect, useRef, useState } from 'react'
import { UserRound, Mail, LogOut, Leaf, Heart, Sprout, KeyRound, MailCheck, X, ArrowLeft, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth, isFirebaseConfigured } from '../services/firebase'
import './Profile.css'

const RESEND_SECONDS = 60
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const RESET_COPY = {
  ky: {
    title: 'Сыр сөздү калыбына келтирүү',
    text: 'Аккаунтуңуздун email дарегин жазыңыз — биз сыр сөздү жаңыртуу шилтемесин жөнөтөбүз.',
    send: 'Шилтеме жөнөтүү',
    sending: 'Жөнөтүлүүдө…',
    sentTitle: 'Катты текшериңиз',
    sentText: (email) => `Сыр сөздү жаңыртуу шилтемеси ${email} дарегине жөнөтүлдү. Кат келбесе, «Спам» папкасын караңыз.`,
    resend: 'Кайра жөнөтүү',
    resendIn: (s) => `Кайра жөнөтүү ${s} сек.`,
    back: 'Кирүүгө кайтуу',
    close: 'Жабуу',
    invalid: 'Туура email дарегин жазыңыз',
    notFound: 'Бул email менен аккаунт табылган жок',
    tooMany: 'Өтө көп аракет. Бир аздан кийин кайталаңыз',
    network: 'Интернет байланышын текшериңиз',
    generic: 'Ката кетти. Кайра аракет кылыңыз',
  },
  ru: {
    title: 'Восстановление пароля',
    text: 'Введите email вашего аккаунта — мы отправим ссылку для сброса пароля.',
    send: 'Отправить ссылку',
    sending: 'Отправляем…',
    sentTitle: 'Проверьте почту',
    sentText: (email) => `Ссылка для сброса пароля отправлена на ${email}. Если письма нет, проверьте папку «Спам».`,
    resend: 'Отправить снова',
    resendIn: (s) => `Отправить снова через ${s} сек.`,
    back: 'Вернуться ко входу',
    close: 'Закрыть',
    invalid: 'Введите корректный email',
    notFound: 'Аккаунт с таким email не найден',
    tooMany: 'Слишком много попыток. Попробуйте позже',
    network: 'Проверьте подключение к интернету',
    generic: 'Что-то пошло не так. Попробуйте ещё раз',
  },
  en: {
    title: 'Reset your password',
    text: "Enter your account email and we'll send you a link to reset your password.",
    send: 'Send reset link',
    sending: 'Sending…',
    sentTitle: 'Check your inbox',
    sentText: (email) => `We sent a password reset link to ${email}. If you don't see it, check your spam folder.`,
    resend: 'Resend',
    resendIn: (s) => `Resend in ${s}s`,
    back: 'Back to sign in',
    close: 'Close',
    invalid: 'Enter a valid email address',
    notFound: 'No account found with this email',
    tooMany: 'Too many attempts. Try again later',
    network: 'Check your internet connection',
    generic: 'Something went wrong. Please try again',
  },
}

function resetErrorText(error, copy) {
  switch (error?.code) {
    case 'auth/invalid-email': return copy.invalid
    case 'auth/user-not-found': return copy.notFound
    case 'auth/too-many-requests': return copy.tooMany
    case 'auth/missing-email': return copy.invalid
    case 'auth/network-request-failed': return copy.network
    default: return copy.generic
  }
}

function ForgotPasswordModal({ initialEmail, lang, onClose }) {
  const copy = RESET_COPY[lang] || RESET_COPY.ky
  const [email, setEmail] = useState(initialEmail)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const id = setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const send = async (event) => {
    event?.preventDefault()
    const value = email.trim()
    if (!EMAIL_RE.test(value)) { setError(copy.invalid); return }
    if (!isFirebaseConfigured) { setError(copy.generic); return }
    setError('')
    setSending(true)
    try {
      // Письмо приходит на языке сайта, а после смены пароля — кнопка «Продолжить» ведёт обратно на /profile
      auth.languageCode = lang
      try {
        await sendPasswordResetEmail(auth, value, { url: `${window.location.origin}/profile` })
      } catch (err) {
        // Домен не добавлен в Authorized domains → отправляем без ссылки возврата
        if (err?.code !== 'auth/unauthorized-continue-uri' && err?.code !== 'auth/invalid-continue-uri') throw err
        await sendPasswordResetEmail(auth, value)
      }
      setSent(true)
      setCooldown(RESEND_SECONDS)
    } catch (err) {
      setError(resetErrorText(err, copy))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="reset-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="reset-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
        <button type="button" className="reset-close" onClick={onClose} aria-label={copy.close}><X size={18} /></button>

        {sent ? (
          <div className="reset-body reset-body--sent">
            <div className="reset-icon reset-icon--success"><MailCheck size={28} /></div>
            <h2 id="reset-title">{copy.sentTitle}</h2>
            <p>{copy.sentText(email.trim())}</p>
            <button type="button" className="button primary full" onClick={onClose}>
              <ArrowLeft size={17} /> {copy.back}
            </button>
            <button type="button" className="reset-resend" onClick={() => send()} disabled={cooldown > 0 || sending}>
              {cooldown > 0 ? copy.resendIn(cooldown) : copy.resend}
            </button>
            {error && <p className="reset-error" role="alert">{error}</p>}
          </div>
        ) : (
          <form className="reset-body" onSubmit={send} noValidate>
            <div className="reset-icon"><KeyRound size={28} /></div>
            <h2 id="reset-title">{copy.title}</h2>
            <p>{copy.text}</p>
            <label className={`reset-field ${error ? 'reset-field--error' : ''}`}>
              <Mail size={17} />
              <input
                ref={inputRef}
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(event) => { setEmail(event.target.value); setError('') }}
                aria-invalid={Boolean(error)}
              />
            </label>
            {error && <p className="reset-error" role="alert">{error}</p>}
            <button type="submit" className="button primary full" disabled={sending}>
              {sending ? <><Loader2 size={17} className="reset-spin" /> {copy.sending}</> : copy.send}
            </button>
            <button type="button" className="reset-back" onClick={onClose}>
              <ArrowLeft size={15} /> {copy.back}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}

export default function Profile() {
  const { t, i18n } = useTranslation()
  const lang = ['ky', 'ru', 'en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const [resetOpen, setResetOpen] = useState(false)
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  const closeReset = useCallback(() => setResetOpen(false), [])

  const submit = async (event) => {
    event.preventDefault()
    if (!isFirebaseConfigured) {
      setMessage(t('profile.firebase'))
      return
    }
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password)
      } else {
        await createUserWithEmailAndPassword(auth, email, password)
      }
      setMessage(mode === 'login' ? t('profile.welcome') : t('profile.created'))
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <main className="page-section profile-page">
      <div className="container profile-layout">
        <aside className="profile-card">
          <div className="profile-avatar"><UserRound size={30} /></div>
          <h2>{t('profile.title')}</h2>
          <p className="profile-email"><Mail size={15} /> {auth?.currentUser?.email || t('profile.notLogged')}</p>
          <div className="profile-stats">
            <div><Sprout size={18} /><strong>0</strong><span>{t('profile.plants')}</span></div>
            <div><Heart size={18} /><strong>0</strong><span>{t('profile.favorites')}</span></div>
            <div><Leaf size={18} /><strong>0</strong><span>{t('profile.trees')}</span></div>
          </div>
        </aside>

        <section className="auth-card">
          <div className="auth-tabs">
            <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
              {t('profile.login')}
            </button>
            <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>
              {t('profile.signup')}
            </button>
          </div>

          <form onSubmit={submit}>
            <label>
              {t('profile.email')}
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
            <label>
              {t('profile.password')}
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required />
            </label>
            {mode === 'login' && (
              <button type="button" className="forgot-password-button" onClick={() => setResetOpen(true)}>
                {t('profile.forgotPassword')}
              </button>
            )}
            {message && <p className="form-message">{message}</p>}
            <button type="submit" className="button primary full">
              {mode === 'login' ? t('profile.login') : t('profile.signup')}
            </button>
          </form>

          {auth?.currentUser && (
            <button type="button" className="button text-button" onClick={() => signOut(auth)}>
              <LogOut size={17} /> {t('profile.logout')}
            </button>
          )}
        </section>
      </div>
      {resetOpen && <ForgotPasswordModal initialEmail={email} lang={lang} onClose={closeReset} />}
    </main>
  )
}
