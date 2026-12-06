import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { Leaf, LockKeyhole, Mail } from 'lucide-react'
import { auth, isFirebaseConfigured } from '../services/firebase'

const messages = {
  'auth/invalid-credential': 'Неверный email или пароль.',
  'auth/user-not-found': 'Пользователь с таким email не найден.',
  'auth/wrong-password': 'Неверный пароль.',
  'auth/invalid-email': 'Проверьте формат email.',
  'auth/too-many-requests': 'Слишком много попыток. Попробуйте позже.',
  'auth/network-request-failed': 'Не удалось подключиться. Проверьте интернет.',
}
const ADMIN_EMAIL = 'admin@adina.com'

export default function AdminLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (auth?.currentUser?.email === ADMIN_EMAIL) return <Navigate to="/admin" replace />

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase не настроен. Проверьте переменные VITE_FIREBASE_* в .env.')
      return
    }

    setLoading(true)
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password)
      if (credential.user.email !== ADMIN_EMAIL) {
        await signOut(auth)
        setError('У этой учетной записи нет доступа к админ-панели.')
        return
      }
      navigate('/admin', { replace: true })
    } catch (loginError) {
      setError(messages[loginError.code] || 'Не удалось войти. Проверьте данные и попробуйте снова.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="admin-login-page">
    <section className="admin-login-card" aria-labelledby="admin-login-title">
      <div className="admin-login-brand"><span><Leaf size={25} /></span><span>GREEN <b>WORLD</b></span></div>
      <p className="admin-login-eyebrow">Закрытый доступ</p>
      <h1 id="admin-login-title">Вход в админ-панель</h1>
      <p className="admin-login-description">Войдите с учетной записью администратора.</p>
      <form onSubmit={handleSubmit} className="admin-login-form">
        <label htmlFor="admin-email">Email</label>
        <div className="admin-login-input"><Mail size={18} aria-hidden="true" /><input id="admin-email" type="email" autoComplete="username" placeholder="name@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        <label htmlFor="admin-password">Пароль</label>
        <div className="admin-login-input"><LockKeyhole size={18} aria-hidden="true" /><input id="admin-password" type="password" autoComplete="current-password" placeholder="Введите пароль" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
        {error && <p className="admin-login-error" role="alert">{error}</p>}
        <button className="button primary admin-login-submit" type="submit" disabled={loading}>{loading ? 'Входим…' : 'Войти'}</button>
      </form>
      <a className="admin-login-back" href="/">Вернуться на сайт</a>
    </section>
  </main>
}
