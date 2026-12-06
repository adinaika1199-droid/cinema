import { useState } from 'react'
import { UserRound, Mail, LogOut, Leaf, Heart, Sprout } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth, isFirebaseConfigured } from '../services/firebase'

export default function Profile() {
  const { t } = useTranslation()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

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

  const resetPassword = async () => {
    if (!email.trim()) {
      setMessage(t('profile.enterEmail'))
      return
    }
    if (!isFirebaseConfigured) {
      setMessage(t('profile.firebase'))
      return
    }
    try {
      await sendPasswordResetEmail(auth, email.trim())
      setMessage(t('profile.resetSent'))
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
              <button type="button" className="forgot-password-button" onClick={resetPassword}>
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
    </main>
  )
}
