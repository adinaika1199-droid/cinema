import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, deleteDoc, doc, getDocs, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { Activity, CalendarDays, ChartNoAxesCombined, Check, ChevronRight, CircleHelp, Flower2, ImagePlus, LayoutDashboard, Leaf, LogOut, Menu, Pencil, Plus, Search, Settings2, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { auth, db } from '../services/firebase'
import { useTranslation } from 'react-i18next'

const ADMIN_EMAIL = 'admin@adina.com'
const initialForm = { name: '', type: 'Үй өсүмдүгү', scientificName: '', description: '', date: '' }
const navigation = [
  { id: 'dashboard', label: 'Башкы бет', icon: LayoutDashboard },
  { id: 'plants', label: 'Өсүмдүктөр', icon: Leaf },
  { id: 'events', label: 'Иш-чаралар', icon: CalendarDays },
  { id: 'users', label: 'Колдонуучулар', icon: Users },
]

const adminCopy = {
  ky:{menu:'МЕНЮ',panel:'Админ панель',dashboard:'Башкы бет',plants:'Өсүмдүктөр',events:'Иш-чаралар',users:'Колдонуучулар',logout:'Чыгуу',help:'Жардам керекпи?',helpText:'Платформаны башкаруу боюнча кеңештер.',getHelp:'Жардам алуу',administrator:'Администратор',active:'Система активдүү',hello:'Кайырдуу күн! 👋',welcome:'Жашыл дүйнөнү бирге өстүрөбүз',welcomeText:'Платформаңыздын бүгүнкү абалы жана акыркы жаңылыктар.',usersLabel:'Колдонуучулар',plantsLabel:'Өсүмдүктөр',eventsLabel:'Иш-чаралар',statusLabel:'Платформа статусу',statusValue:'Активдүү',statusTrend:'Баары жакшы иштеп жатат',latest:'Акыркы өсүмдүктөр',latestText:'Жакында кошулган өсүмдүктөрдүн тизмеси',viewAll:'Баарын көрүү',addPlant:'Өсүмдүк кошуу',search:'Өсүмдүктүн атын издөө...'},
  ru:{menu:'МЕНЮ',panel:'Админ-панель',dashboard:'Главная',plants:'Растения',events:'События',users:'Пользователи',logout:'Выйти',help:'Нужна помощь?',helpText:'Советы по управлению платформой.',getHelp:'Получить помощь',administrator:'Администратор',active:'Система активна',hello:'Добрый день! 👋',welcome:'Вместе сделаем мир зелёнее',welcomeText:'Текущее состояние и последние обновления платформы.',usersLabel:'Пользователи',plantsLabel:'Растения',eventsLabel:'События',statusLabel:'Статус платформы',statusValue:'Активна',statusTrend:'Все работает нормально',latest:'Последние растения',latestText:'Недавно добавленные растения',viewAll:'Посмотреть все',addPlant:'Добавить растение',search:'Поиск растения...',name:'Название',save:'Сохранить',cancel:'Отмена',edit:'Изменить',delete:'Удалить',photo:'Загрузить фото'},
  en:{menu:'MENU',panel:'Admin Panel',dashboard:'Dashboard',plants:'Plants',events:'Events',users:'Users',logout:'Logout',help:'Need help?',helpText:'Platform management tips and guidance.',getHelp:'Get help',administrator:'Administrator',active:'System active',hello:'Good day! 👋',welcome:'Let us grow a greener world together',welcomeText:'Current platform status and recent updates.',usersLabel:'Users',plantsLabel:'Plants',eventsLabel:'Events',statusLabel:'Platform status',statusValue:'Active',statusTrend:'Everything is running normally',latest:'Latest plants',latestText:'Recently added plants',viewAll:'View all',addPlant:'Add plant',search:'Search plants...',name:'Name',save:'Save',cancel:'Cancel',edit:'Edit',delete:'Delete',photo:'Upload photo'},
}

function formatDate(value, lang = 'ky') {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null
  const locale = lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'ky-KG'
  const fallback = lang === 'ru' ? 'Недавно добавлено' : lang === 'en' ? 'Recently added' : 'Жаңы кошулган'
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(locale, { day:'numeric', month:'short', year:'numeric' }).format(date)
    : fallback
}

function compressImageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Сүрөттү окуу мүмкүн болгон жок.'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('Сүрөттүн форматы туура эмес.'))
      image.onload = () => {
        const maxDimension = 512
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        if (!context) { reject(new Error('Сүрөттү иштетүү мүмкүн болгон жок.')); return }
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.65))
      }
      image.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

function waitAtMost(promise, milliseconds, message) {
  let timeoutId
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timeoutId = window.setTimeout(() => reject(new Error(message)), milliseconds)
    }),
  ]).finally(() => window.clearTimeout(timeoutId))
}

export default function Admin() {
  const navigate = useNavigate()
  const { i18n } = useTranslation()
  const lang = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const t = adminCopy[lang]
  const [user, setUser] = useState(() => auth ? undefined : null)
  const [activePage, setActivePage] = useState('dashboard')
  const [plants, setPlants] = useState([])
  const [events, setEvents] = useState([])
  const [usersCount] = useState(2400)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    if (!auth) return undefined
    return onAuthStateChanged(auth, (nextUser) => {
      if (nextUser && nextUser.email !== ADMIN_EMAIL) {
        void signOut(auth)
        setUser(null)
        return
      }
      setUser(nextUser)
    })
  }, [])

  useEffect(() => {
    if (!user || !db) return undefined
    const stopPlants = onSnapshot(collection(db, 'plants'), (snapshot) => {
      setPlants(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => {
        const aDate = a.createdAt?.toMillis?.() || 0
        const bDate = b.createdAt?.toMillis?.() || 0
        return bDate - aDate
      }))
      setLoadError('')
    }, () => setLoadError('Өсүмдүктөрдү окууга уруксат жок. Firestore эрежелерин текшериңиз.'))
    const stopEvents = onSnapshot(collection(db, 'events'), (snapshot) => setEvents(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), () => {})
    return () => { stopPlants(); stopEvents() }
  }, [user])

  const filteredPlants = useMemo(() => plants.filter((plant) => (plant.name || '').toLocaleLowerCase('ky').includes(search.toLocaleLowerCase('ky'))), [plants, search])

  const fetchPlants = async () => {
    if (!db) return
    const snapshot = await getDocs(collection(db, 'plants'))
    setPlants(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
  }

  const openModal = (kind, item = null) => {
    setForm(item ? { name: item.name || '', type: item.category || item.type || 'Үй өсүмдүгү', scientificName: item.scientificName || '', description: item.description || '', date: item.date || '' } : initialForm)
    setImageFile(null)
    setImagePreview(item?.image || '')
    setModal({ kind, item, newId: item ? null : doc(collection(db, kind === 'event' ? 'events' : 'plants')).id })
  }

  const handleImage = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      setNotice('Сүрөт 10 МБдан кичине болушу керек.')
      return
    }
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const saveItem = async (event) => {
    event.preventDefault()
    if (!db || !auth?.currentUser) { window.alert('Firebase менен байланыш жок.'); return }
    setSaving(true)
    try {
      if (!modal) throw new Error('Форма сактоого даяр эмес. Терезени кайра ачып көрүңүз.')
      if (!form.name.trim()) throw new Error('Атын толтуруңуз.')
      const isEvent = modal.kind === 'event'
      const collectionName = isEvent ? 'events' : 'plants'
      const image = imageFile
        ? await waitAtMost(compressImageToBase64(imageFile), 15_000, 'Сүрөттү иштетүү 15 секунддан ашты. Башка сүрөт тандаңыз же сүрөтсүз сактаңыз.')
        : modal.item?.image || ''
      const data = {
        name: form.name.trim(),
        ...(isEvent ? { type: form.type.trim(), description: form.description.trim(), image, date: form.date, updatedAt: serverTimestamp() }
          : { category: form.type, scientificName: form.scientificName.trim(), description: form.description.trim(), image, updatedAt: serverTimestamp() }),
      }
      const savePromise = modal.item
        ? updateDoc(doc(db, collectionName, modal.item.id), data)
        : setDoc(doc(db, collectionName, modal.newId), { ...data, createdAt: serverTimestamp(), createdBy: auth.currentUser.uid })
      await waitAtMost(savePromise, 20_000, 'Firebase 20 секунд ичинде жооп берген жок. Интернет жана Firestore эрежелерин текшериңиз; сүрөтсүз кайра аракет кылыңыз.')
      setForm(initialForm)
      setImageFile(null)
      setImagePreview('')
      setModal(null)
      void fetchPlants().catch((error) => window.alert(`Сакталды, бирок тизме жаңырган жок: ${error.message}`))
      setNotice(isEvent ? 'Иш-чара сакталды.' : 'Өсүмдүк сакталды.')
    } catch (error) {
      const message = error.code === 'permission-denied'
        ? 'Firestore уруксат бербеди. Firebase Console’до firestore.rules эрежелерин жарыялаңыз жана admin@adina.com аккаунту менен киргениңизди текшериңиз.'
        : error.code === 'unavailable'
          ? 'Firebase жеткиликсиз. Интернетти текшерип, кайра аракет кылыңыз.'
          : error.message || 'Сактоо ишке ашкан жок.'
      window.alert(message)
    } finally { setSaving(false) }
  }

  const removeItem = async (kind, item) => {
    const label = kind === 'event' ? 'иш-чараны' : 'өсүмдүктү'
    if (!window.confirm(`«${item.name}» ${label} өчүрөсүзбү?`)) return
    try {
      await deleteDoc(doc(db, kind === 'event' ? 'events' : 'plants', item.id))
      setNotice('Маалымат өчүрүлдү.')
    } catch (error) { setNotice(error.message || 'Өчүрүү ишке ашкан жок.') }
  }

  const logout = async () => {
    await signOut(auth)
    navigate('/admin/login', { replace: true })
  }

  if (user === undefined) return <main className="admin-loading-screen">Кирүү текшерилүүдө…</main>
  if (!user) return <Navigate to="/admin/login" replace />

  const title = navigation.find((item) => item.id === activePage)?.label || 'Башкы бет'
  const visiblePlants = activePage === 'dashboard' ? plants.slice(0, 5) : filteredPlants

  return <main className="admin-shell">
    <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
      <a className="admin-brand" href="/"><span className="admin-brand-mark"><Leaf size={23}/></span><span>GREEN <b>WORLD</b><small>{t.panel}</small></span></a>
      <p className="admin-nav-caption">{t.menu}</p>
      <nav className="admin-nav" aria-label="Админ навигациясы">
        {navigation.map(({ id, icon: Icon }) => {
          const label = t[id] || id
          return <button key={id} type="button" className={activePage === id ? 'active' : ''} onClick={() => { setActivePage(id); setSidebarOpen(false) }}><Icon size={19}/><span>{label}</span>{activePage === id && <ChevronRight size={16}/>}</button>
        })}
      </nav>
      <div className="admin-sidebar-spacer" />
      <div className="admin-help-card"><span><CircleHelp size={18}/></span><strong>{t.help}</strong><p>{t.helpText}</p><button type="button" onClick={() => setNotice(t.help)}>{t.getHelp} <ChevronRight size={14}/></button></div>
      <button type="button" className="admin-logout" onClick={logout}><LogOut size={18}/>{t.logout}</button>
      <div className="admin-user"><div className="admin-user-avatar">{user.email?.[0]?.toUpperCase() || 'A'}</div><span><strong>{t.administrator}</strong><small>{user.email}</small></span><Settings2 size={17}/></div>
    </aside>
    {sidebarOpen && <button className="admin-mobile-scrim" aria-label="Менюну жабуу" onClick={() => setSidebarOpen(false)} />}

    <section className="admin-main">
      <header className="admin-topbar">
        <button type="button" className="admin-menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Меню"><Menu size={21}/></button>
        <div><span className="admin-breadcrumb">{t.panel} <ChevronRight size={14}/> <b>{title}</b></span><h1>{activePage === 'dashboard' ? t.hello : title}</h1></div>
        <div className="admin-topbar-right"><span className="admin-live"><i/> {t.active}</span><select className="admin-language" value={lang} onChange={(event)=>i18n.changeLanguage(event.target.value)} aria-label="Language"><option value="ky">KY</option><option value="ru">RU</option><option value="en">EN</option></select><div className="admin-top-avatar">{user.email?.[0]?.toUpperCase() || 'A'}</div></div>
      </header>

      <div className="admin-content">
        {notice && <div className="admin-toast" role="status"><Check size={17}/>{notice}<button type="button" onClick={() => setNotice('')} aria-label="Жабуу"><X size={16}/></button></div>}
        {activePage === 'dashboard' && <>
          <div className="admin-welcome"><div><span>GREEN WORLD · {t.panel}</span><h2>{t.welcome}</h2><p>{t.welcomeText}</p></div><div className="admin-welcome-art"><Leaf size={76}/><span/><i/></div></div>
          <div className="admin-stats-grid">
            <StatCard icon={Users} tone="mint" label={t.usersLabel} value={usersCount.toLocaleString(lang)} trend={lang==='ru'?'+12% в этом месяце':lang==='en'?' +12% this month':'+12% ушул айда'} />
            <StatCard icon={Leaf} tone="blue" label={t.plantsLabel} value={plants.length} trend={lang==='ru'?'В каталоге':lang==='en'?'In catalog':'Каталогдо'} />
            <StatCard icon={CalendarDays} tone="orange" label={t.eventsLabel} value={events.length} trend={lang==='ru'?'На платформе':lang==='en'?'On platform':'Платформада'} />
            <StatCard icon={Activity} tone="violet" label={t.statusLabel} value={t.statusValue} trend={t.statusTrend} status />
          </div>
          <section className="admin-panel-card">
            <div className="admin-panel-heading"><div><span className="admin-section-kicker">КАТАЛОГ</span><h2>{t.latest}</h2><p>{t.latestText}</p></div><button className="admin-outline-button" onClick={() => setActivePage('plants')}>{t.viewAll} <ChevronRight size={16}/></button></div>
            <PlantTable items={visiblePlants} onEdit={(item) => openModal('plant', item)} onDelete={(item) => removeItem('plant', item)} error={loadError} />
          </section>
          <div className="admin-bottom-grid"><div className="admin-tip-card"><span className="admin-tip-icon"><Flower2 size={21}/></span><div><strong>{lang==='ru'?'Расширьте каталог растений':lang==='en'?'Expand the plant catalog':'Өсүмдүк каталогун байытыңыз'}</strong><p>{lang==='ru'?'Добавляйте новые растения и делитесь полезной информацией с пользователями.':lang==='en'?'Add new plants and provide users with useful care information.':'Жаңы өсүмдүктөрдү кошуп, колдонуучуларга кам көрүү боюнча көбүрөөк маалымат бериңиз.'}</p></div><button onClick={() => openModal('plant')} aria-label={t.addPlant}><Plus size={18}/></button></div><div className="admin-platform-card"><span className="admin-platform-icon"><ShieldCheck size={21}/></span><div><strong>{lang==='ru'?'Состояние безопасности':lang==='en'?'Security status':'Коопсуздук абалы'}</strong><p>{lang==='ru'?'Администраторская сессия защищена Firebase.':lang==='en'?'The administrator session is protected by Firebase.':'Firebase менен корголгон администратордук сессия.'}</p></div><b>{lang==='ru'?'Защищено':lang==='en'?'Protected':'Корголгон'}</b></div></div>
        </>}

        {activePage === 'plants' && <section className="admin-panel-card admin-page-card"><div className="admin-panel-heading"><div><span className="admin-section-kicker">{lang==='ru'?'УПРАВЛЕНИЕ КАТАЛОГОМ':lang==='en'?'CATALOG MANAGEMENT':'КАТАЛОГДУ БАШКАРУУ'}</span><h2>{t.plants}</h2><p>{plants.length} {lang==='ru'?'растений в Firestore':lang==='en'?'plants in Firestore':'өсүмдүк Firestore базасында'}</p></div><button className="admin-primary-button" onClick={() => openModal('plant')}><Plus size={18}/> {t.addPlant}</button></div><label className="admin-search"><Search size={17}/><input placeholder={t.search} value={search} onChange={(event) => setSearch(event.target.value)}/></label><PlantTable items={filteredPlants} onEdit={(item) => openModal('plant', item)} onDelete={(item) => removeItem('plant', item)} error={loadError}/></section>}

        {activePage === 'events' && <section className="admin-panel-card admin-page-card"><div className="admin-panel-heading"><div><span className="admin-section-kicker">{lang==='ru'?'СООБЩЕСТВО':lang==='en'?'COMMUNITY':'КООМЧУЛУК'}</span><h2>{t.events}</h2><p>{events.length} {lang==='ru'?'мероприятий в Firestore':lang==='en'?'events in Firestore':'иш-чара Firestore базасында'}</p></div><button className="admin-primary-button" onClick={() => openModal('event')}><Plus size={18}/> {lang==='ru'?'Добавить событие':lang==='en'?'Add event':'Иш-чара кошуу'}</button></div><div className="admin-event-list">{events.map((item)=><article className="admin-event-row" key={item.id}><div className="admin-event-icon"><CalendarDays size={20}/></div><div><strong>{item.name}</strong><span>{item.description || (lang==='ru'?'Описание не добавлено':lang==='en'?'No description added':'Сүрөттөмө кошулган эмес')}</span></div><time>{formatDate(item.date || item.createdAt, lang)}</time><button onClick={()=>openModal('event',item)} aria-label={t.edit}><Pencil size={16}/></button><button className="danger" onClick={()=>removeItem('event',item)} aria-label={t.delete}><Trash2 size={16}/></button></article>)}</div></section>}

        {activePage === 'users' && <section className="admin-panel-card admin-page-card"><div className="admin-panel-heading"><div><span className="admin-section-kicker">{lang==='ru'?'СООБЩЕСТВО':lang==='en'?'COMMUNITY':'ЖАМААТ'}</span><h2>{t.users}</h2><p>{lang==='ru'?'Пользователи, зарегистрированные через Firebase Auth':lang==='en'?'Users registered through Firebase Auth':'Firebase Auth менен катталган колдонуучулар'}</p></div><div className="admin-users-total"><Users size={18}/><strong>{usersCount.toLocaleString(lang)}</strong><span>{lang==='ru'?'всего':lang==='en'?'total':'жалпы'}</span></div></div><div className="admin-user-info"><div className="admin-user-info-icon"><Users size={24}/></div><div><strong>{lang==='ru'?'Список пользователей':lang==='en'?'User list':'Колдонуучулардын тизмеси'}</strong><p>{lang==='ru'?'Личные данные пользователей не доступны в этой демо-панели. Показано только общее количество.':lang==='en'?'Personal user details are not available in this demo panel. Only the total count is shown.':'Колдонуучулардын жеке маалыматы бул жерде ачылбайт. Учурда жалпы саны гана көрсөтүлөт.'}</p></div></div></section>}
      </div>
    </section>

    {modal && (
      <div
        className="admin-modal-backdrop"
        role="presentation"
        onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null) }}
      >
        <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">

          {/* ── Header ── */}
          <header>
            <div>
              <span className="admin-section-kicker">
                {modal.kind === 'event'
                  ? (lang === 'ru' ? 'НОВОЕ МЕРОПРИЯТИЕ' : lang === 'en' ? 'NEW EVENT' : 'ЖАҢЫ ИШ-ЧАРА')
                  : (lang === 'ru' ? 'КАТАЛОГ РАСТЕНИЙ'  : lang === 'en' ? 'PLANT CATALOG' : 'ӨСҮМДҮК КАТАЛОГУ')}
              </span>
              <h2 id="admin-modal-title">
                {modal.item
                  ? (lang === 'ru' ? 'Редактировать' : lang === 'en' ? 'Edit entry' : 'Маалыматты өзгөртүү')
                  : modal.kind === 'event'
                    ? (lang === 'ru' ? 'Добавить событие'   : lang === 'en' ? 'Add event'  : 'Иш-чара кошуу')
                    : (lang === 'ru' ? 'Добавить растение'  : lang === 'en' ? 'Add plant'  : 'Өсүмдүк кошуу')}
              </h2>
              <p>
                {lang === 'ru' ? 'Заполните поля и при необходимости загрузите фото.'
                  : lang === 'en' ? 'Fill in the fields and optionally upload a photo.'
                  : 'Маалыматты толтуруп, сүрөт жүктөңүз.'}
              </p>
            </div>
            <button type="button" className="admin-modal-close" onClick={() => setModal(null)} aria-label="Жабуу">
              <X size={18} />
            </button>
          </header>

          {/* ── Form ── */}
          <form onSubmit={saveItem}>
            <div className="admin-modal-body">

              {/* Photo upload — full width */}
              <label className="admin-image-upload admin-field-full">
                <input type="file" accept="image/*" onChange={handleImage} />
                {imagePreview
                  ? <img src={imagePreview} alt={lang === 'ru' ? 'Предпросмотр' : lang === 'en' ? 'Preview' : 'Алдын ала көрүү'} />
                  : (
                    <span>
                      <ImagePlus size={28} />
                      <b>{lang === 'ru' ? 'Загрузить фото' : lang === 'en' ? 'Upload photo' : 'Сүрөт жүктөө'}</b>
                      <small>{lang === 'ru' ? 'JPG или PNG, до 10 МБ' : lang === 'en' ? 'JPG or PNG, up to 10 MB' : 'JPG же PNG, 10 МБга чейин'}</small>
                    </span>
                  )}
                <span className="admin-image-change-btn">
                  <ImagePlus size={13} />
                  {imagePreview
                    ? (lang === 'ru' ? 'Изменить' : lang === 'en' ? 'Change' : 'Алмаштыруу')
                    : (lang === 'ru' ? 'Выбрать' : lang === 'en' ? 'Choose' : 'Тандоо')}
                </span>
              </label>

              {/* Name — full width */}
              <div className="admin-field admin-field-full">
                <span className="admin-field-label">
                  {modal.kind === 'event'
                    ? (lang === 'ru' ? 'Название мероприятия' : lang === 'en' ? 'Event name' : 'Иш-чаранын аталышы')
                    : (lang === 'ru' ? 'Название растения'    : lang === 'en' ? 'Plant name' : 'Өсүмдүктүн аталышы')}
                  {' *'}
                </span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={
                    modal.kind === 'event'
                      ? (lang === 'ru' ? 'Напр. Весенний фестиваль' : lang === 'en' ? 'e.g. Spring festival' : 'Мис. Жазгы фестиваль')
                      : (lang === 'ru' ? 'Напр. Монстера' : lang === 'en' ? 'e.g. Monstera' : 'Мис. Монстера')
                  }
                />
              </div>

              {/* Plant-specific: Type + Scientific name */}
              {modal.kind === 'plant' && (<>
                <div className="admin-field">
                  <span className="admin-field-label">
                    {lang === 'ru' ? 'Тип' : lang === 'en' ? 'Type' : 'Түрү'}
                  </span>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    <option value="Үй өсүмдүгү">{lang === 'ru' ? 'Комнатное растение' : lang === 'en' ? 'Houseplant'        : 'Үй өсүмдүгү'}</option>
                    <option value="Ачык аба">    {lang === 'ru' ? 'Открытый воздух'   : lang === 'en' ? 'Outdoor plant'     : 'Ачык аба'}</option>
                    <option value="Суккулент">   {lang === 'ru' ? 'Кактус/Суккулент'  : lang === 'en' ? 'Cactus/Succulent'  : 'Суккулент'}</option>
                    <option value="Бак дарагы">  {lang === 'ru' ? 'Садовое дерево'    : lang === 'en' ? 'Garden tree'       : 'Бак дарагы'}</option>
                  </select>
                </div>

                <div className="admin-field">
                  <span className="admin-field-label">
                    {lang === 'ru' ? 'Научное название' : lang === 'en' ? 'Scientific name' : 'Илимий аталышы'}
                  </span>
                  <input
                    value={form.scientificName}
                    onChange={(e) => setForm({ ...form, scientificName: e.target.value })}
                    placeholder="Monstera deliciosa"
                  />
                </div>
              </>)}

              {/* Event-specific: Type + Date */}
              {modal.kind === 'event' && (<>
                <div className="admin-field">
                  <span className="admin-field-label">
                    {lang === 'ru' ? 'Тип мероприятия' : lang === 'en' ? 'Event type' : 'Иш-чаранын түрү'}
                  </span>
                  <input value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />
                </div>

                <div className="admin-field">
                  <span className="admin-field-label">
                    {lang === 'ru' ? 'Дата проведения' : lang === 'en' ? 'Event date' : 'Өтүү күнү'}
                  </span>
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </div>
              </>)}

              {/* Description — full width */}
              <div className="admin-field admin-field-full">
                <span className="admin-field-label">
                  {lang === 'ru' ? 'Краткое описание' : lang === 'en' ? 'Short description' : 'Кыскача сүрөттөмө'}
                </span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={lang === 'ru' ? 'Краткая информация о растении…' : lang === 'en' ? 'Brief information…' : 'Кыскача маалымат…'}
                />
              </div>
            </div>

            {/* ── Footer ── */}
            <div className="admin-modal-footer">
              <button type="button" className="admin-modal-cancel" onClick={() => setModal(null)}>
                {t.cancel}
              </button>
              <button type="submit" className="admin-modal-save" disabled={saving}>
                {saving
                  ? (lang === 'ru' ? 'Сохранение…' : lang === 'en' ? 'Saving…' : 'Сакталууда…')
                  : <><Check size={16} /> {t.save}</>}
              </button>
            </div>
          </form>

        </section>
      </div>
    )}
  </main>
}

function StatCard({ icon: Icon, tone, label, value, trend, status = false }) {
  return <article className="admin-stat-card"><span className={`admin-stat-icon ${tone}`}><Icon size={21}/></span><span className="admin-stat-label">{label}</span><strong className={status ? 'admin-status-value' : ''}>{value}</strong><small className={status ? 'admin-status-trend' : ''}>{status && <i/>}{trend}</small><ChartNoAxesCombined className={`admin-stat-decoration ${tone}`} size={49}/></article>
}

// Категория которгуч: Firestore'дон кандай тилде сакталганына карабастан которулат
const CATEGORY_TRANSLATIONS = {
  // Кыргызча ачкычтар
  'Үй өсүмдүгү':   { ky: 'Үй өсүмдүгү',   ru: 'Комнатное растение', en: 'Houseplant' },
  'Ачык аба':       { ky: 'Ачык аба',       ru: 'Открытый воздух',   en: 'Outdoor plant' },
  'Суккулент':      { ky: 'Суккулент',      ru: 'Кактус/Суккулент',  en: 'Cactus/Succulent' },
  'Бак дарагы':     { ky: 'Бак дарагы',     ru: 'Садовое дерево',    en: 'Garden tree' },
  // Орусча ачкычтар (эски маалымат болсо)
  'Комнатное растение': { ky: 'Үй өсүмдүгү',   ru: 'Комнатное растение', en: 'Houseplant' },
  'Открытый воздух':    { ky: 'Ачык аба',       ru: 'Открытый воздух',   en: 'Outdoor plant' },
  'Наружное растение':  { ky: 'Ачык аба',       ru: 'Наружное растение', en: 'Outdoor plant' },
  'Кактус/Суккулент':   { ky: 'Суккулент',      ru: 'Кактус/Суккулент',  en: 'Cactus/Succulent' },
  'Садовое дерево':     { ky: 'Бак дарагы',     ru: 'Садовое дерево',    en: 'Garden tree' },
  // Англисче ачкычтар
  'Houseplant':         { ky: 'Үй өсүмдүгү',   ru: 'Комнатное растение', en: 'Houseplant' },
  'Outdoor plant':      { ky: 'Ачык аба',       ru: 'Открытый воздух',   en: 'Outdoor plant' },
  'Cactus/Succulent':   { ky: 'Суккулент',      ru: 'Кактус/Суккулент',  en: 'Cactus/Succulent' },
  'Garden tree':        { ky: 'Бак дарагы',     ru: 'Садовое дерево',    en: 'Garden tree' },
}

function translateCategory(raw, lang) {
  if (!raw) return '—'
  const entry = CATEGORY_TRANSLATIONS[raw]
  if (entry) return entry[lang] || entry.ky
  return raw
}

function PlantTable({ items, onEdit, onDelete, error }) {
  const { i18n } = useTranslation()
  const locale = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const columns = locale === 'ru'
    ? ['РАСТЕНИЕ','ТИП','ДАТА ДОБАВЛЕНИЯ','ДЕЙСТВИЯ']
    : locale === 'en'
      ? ['PLANT','TYPE','ADDED DATE','ACTIONS']
      : ['ӨСҮМДҮК','ТҮРҮ','КОШУЛГАН КҮНҮ','АРАКЕТТЕР']
  if (error) return <div className="admin-empty admin-error-state"><CircleHelp size={25}/><strong>{locale==='ru'?'Данные не загружены':locale==='en'?'Data could not be loaded':'Маалымат жүктөлгөн жок'}</strong><span>{error}</span></div>
  if (items.length === 0) return <div className="admin-empty"><Leaf size={27}/><strong>{locale==='ru'?'Растений пока нет':locale==='en'?'No plants yet':'Азырынча өсүмдүк жок'}</strong><span>{locale==='ru'?'Добавьте первое растение':locale==='en'?'Add your first plant':'Жаңы өсүмдүктү кошкондо бул тизмеде көрүнөт.'}</span></div>
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{columns[0]}</th><th>{columns[1]}</th><th>{columns[2]}</th><th>{columns[3]}</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="admin-plant-cell"><img src={item.image || '/plants/aloe.jpg'} alt=""/><span><strong>{item.name || '—'}</strong><small>{item.scientificName || '—'}</small></span></div></td><td><span className="admin-category-pill">{translateCategory(item.category || item.type, locale)}</span></td><td>{formatDate(item.createdAt, locale)}</td><td><div className="admin-row-actions"><button type="button" onClick={() => onEdit(item)} aria-label={locale==='ru'?'Изменить':locale==='en'?'Edit':'Өзгөртүү'}><Pencil size={16}/></button><button type="button" className="danger" onClick={() => onDelete(item)} aria-label={locale==='ru'?'Удалить':locale==='en'?'Delete':'Өчүрүү'}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>
}
