/**
 * Garden.jsx — "Менин бакчам" бети
 *
 * Маалымат сактоо стратегиясы:
 *   1. Firebase Auth кирген колдонуучу → Firestore'го сактайт
 *   2. Firebase жок / кирүү жасалган жок → localStorage'ге сактайт
 *      (тизменин ачкычы: 'green-world-garden')
 *
 * Оригинал ванилла JS кодунан айырмасы:
 *   ❌  getElementById / innerHTML / addEventListener → DOM мутациясы
 *   ✅  useState / useEffect → React state менен UI
 *   ❌  localStorage.getItem('myGardenPlants')        → башка ачкычы
 *   ✅  localStorage.getItem('green-world-garden')    → долбоордун ачкычы
 *   ❌  https://via.placeholder.com/150               → тышкы dependency
 *   ✅  Emoji + пайдаланылган сүрөт жана Leaf icon    → оффлайн-дайыма иштейт
 */

import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, Droplets, Leaf, CalendarDays, Clock, ImagePlus, X, History, Ruler, Sprout, NotebookPen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { auth, db, isFirebaseConfigured } from '../services/firebase'
import {
  addDoc, collection, deleteDoc, doc,
  getDocs, query, updateDoc, where,
} from 'firebase/firestore'
import AiCareAssistant from '../components/AiCareAssistant'
import { useNavigate } from 'react-router-dom'

// ─── Constants ────────────────────────────────────────────────────────────────
const LOCAL_KEY   = 'green-world-garden'
const MAX_IMG_KB  = 400
const PLANT_PHOTOS = [
  { id: 'rose', name: 'Роза', src: '/plants/rose.jpg' },
  { id: 'sunflower', name: 'Күн карама', src: '/plants/sunflower.jpg' },
  { id: 'tulip', name: 'Жыпар гүл', src: '/plants/tulip.jpg' },
  { id: 'dahlia', name: 'Далия', src: '/plants/dahlia.jpg' },
  { id: 'aloe', name: 'Алоэ', src: '/plants/aloe.jpg' },
  { id: 'cactus', name: 'Кактус', src: '/plants/cactus.jpg' },
  { id: 'ficus', name: 'Фикус', src: '/plants/ficus-lyrata.jpg' },
  { id: 'echeveria', name: 'Эхеверия', src: '/plants/echeveria.jpg' },
  { id: 'calathea', name: 'Калатея', src: '/plants/calathea.jpg' },
  { id: 'peperomia', name: 'Пеперомия', src: '/plants/peperomia.jpg' },
]

// ─── Date helpers ─────────────────────────────────────────────────────────────
// Колдонуучу: "26.11.2026"  →  сактоо: "2026-11-26"  →  көрсөтүү: "26.11.2026"

/** "26.11.2026" же "2026-11-26" → "2026-11-26" | "" (жараксыз болсо) */
function parseDate(raw) {
  if (!raw) return ''
  const str = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    // ISO формат — браузер type="date" жиберет
    return isValidDate(str.split('-')[0], str.split('-')[1], str.split('-')[2]) ? str : ''
  }
  const m = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (!m) return ''
  const [, d, mo, y] = m
  return isValidDate(y, mo, d)
    ? `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
    : ''
}

/** Датанын реалдуу бар-жогун текшерет (мисалы: 31.02 жараксыз) */
function isValidDate(y, mo, d) {
  const dt = new Date(`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`)
  return !isNaN(dt.getTime())
    && dt.getFullYear() === Number(y)
    && dt.getMonth() + 1 === Number(mo)
    && dt.getDate() === Number(d)
}

/** "2026-11-26" → "26.11.2026" (карточкада көрсөтүү үчүн) */
function formatDisplay(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—'
  const [y, mo, d] = iso.split('-')
  return `${d}.${mo}.${y}`
}

/**
 * Колдонуучу тергенде авто-чекит коёт:
 *   "2"       → "2"
 *   "26"      → "26"
 *   "261"     → "26.1"    ← 2-чи цифра кийин чекит
 *   "26.11"   → "26.11"
 *   "26.112"  → "26.11.2" ← 4-чү цифра кийин чекит
 *   "26.11.2026" → "26.11.2026"  (10 символ)
 */
function autoFormatDate(prev, next) {
  // Өчүрүп жатса (prev > next) — маска колдонбо
  if (next.length < prev.length) return next
  // Цифра гана калтыр
  const digits = next.replace(/\D/g, '').slice(0, 8)
  let out = ''
  for (let i = 0; i < digits.length; i++) {
    if (i === 2 || i === 4) out += '.'
    out += digits[i]
  }
  return out
}

// ─── localStorage helpers ─────────────────────────────────────────────────────
function localLoad() {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') }
  catch { return [] }
}
function localSave(list) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list))
}

// ─── Watering status helper ───────────────────────────────────────────────────
function wateringStatus(wateredAt, t) {
  if (!wateredAt) return { label: t('garden.waterNeeded'), urgent: true }
  const days = Math.floor((Date.now() - new Date(wateredAt)) / 86_400_000)
  if (days === 0) return { label: t('garden.wateredToday'), urgent: false }
  if (days === 1) return { label: t('garden.wateredYesterday'), urgent: false }
  if (days >= 3)  return { label: t('garden.waterNeeded'),  urgent: true  }
  return { label: `${days} ${t('garden.daysAgo')}`, urgent: false }
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyGarden({ t }) {
  return (
    <div className="empty-state garden-empty">
      <span className="garden-empty-icon">🌱</span>
      <h3>{t('gardenPage.emptyTitle')}</h3>
      <p>{t('gardenPage.emptyText')}</p>
    </div>
  )
}

// ─── Single plant card ────────────────────────────────────────────────────────
function PlantCard({ item, onWater, onDelete, onOpen, t }) {
  const last = item.lastWatered || item.wateredAt
  const lastDate = last ? new Date(String(last).slice(0, 10) + 'T12:00:00') : null
  const frequency = Math.max(1, Number(item.wateringFrequency) || 7)
  const nextDate = lastDate ? new Date(lastDate) : new Date()
  if (lastDate) nextDate.setDate(nextDate.getDate() + frequency)
  const diff = Math.ceil((nextDate - new Date()) / 86400000)
  const countdown = diff <= 0 ? 'Бүгүн сугаруу керек' : `${diff} күн калган`

  return (
    <article className="garden-card" onDoubleClick={() => onOpen(item)}>
      <button type="button" className="garden-card-profile" onClick={() => onOpen(item)}>
        <div className="garden-card-thumb">{item.image ? <img src={item.image} alt={item.name} className="garden-card-img" /> : icon.startsWith('/') ? <img src={icon} alt={item.name} className="garden-card-img" /> : <span className="garden-card-emoji">{icon}</span>}</div>
        <div className="garden-card-body"><span className="garden-category">{item.category || 'Бөлмө гүлү'}</span><h3 className="garden-card-name">{item.name}</h3>
          <p className="garden-card-meta"><CalendarDays size={13} /> Отургузулган: <strong>{formatDisplay(item.date)}</strong></p>
          <p className="garden-card-meta"><Ruler size={13} /> {item.initialHeight || 0} см • {item.growthStage || 'Үрөн'}</p>
          <p className={`garden-card-water ${diff <= 0 ? 'garden-card-water--urgent' : ''}`}><Droplets size={14} /> {countdown}</p>
        </div>
      </button>
      <div className="garden-card-actions"><button type="button" className="garden-btn garden-btn--water" onClick={() => onWater(item)}><Droplets size={15} /> Сугардым</button>
        <button type="button" className="garden-btn garden-btn--profile" onClick={() => onOpen(item)}><History size={15} /> Тарых</button>
        <button type="button" className="garden-btn garden-btn--delete" onClick={() => onDelete(item)} aria-label="Өчүрүү"><Trash2 size={15} /></button>
      </div>
    </article>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Garden() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()

  const [items,    setItems]    = useState([])
  const [name,     setName]     = useState('')
  const [dateRaw,  setDateRaw]  = useState('')   // plant added date
  const [dateErr,  setDateErr]  = useState('')
  const [frequency,setFrequency]=useState('7')
  const [lastWateredRaw,setLastWateredRaw] = useState('')
  const [lastWateredErr,setLastWateredErr] = useState('')
  const [note,     setNote]     = useState('')
  const [image,    setImage]    = useState(null)
  const [icon,     setIcon]     = useState(PLANT_PHOTOS[0]?.src)
  const [notice,   setNotice]   = useState('')
  const [loading,  setLoading]  = useState(false)
  const [category,setCategory]=useState('Бөлмө гүлү')
  const [initialHeight,setInitialHeight]=useState('')
  const [growthStage,setGrowthStage]=useState('Үрөн')
  const [selectedPlant,setSelectedPlant]=useState(null)
  const [historyType,setHistoryType]=useState('growth')
  const [historyHeight,setHistoryHeight]=useState('')
  const [historyLeaves,setHistoryLeaves]=useState('')
  const [historyStage,setHistoryStage]=useState('Көчөт')
  const [historyNote,setHistoryNote]=useState('')
  const fileRef = useRef(null)

  // ── Load on mount ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (isFirebaseConfigured && auth?.currentUser) {
      setLoading(true)
      getDocs(query(collection(db, 'gardens'), where('uid', '==', auth.currentUser.uid)))
        .then((snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
        .catch(() => setItems(localLoad()))
        .finally(() => setLoading(false))
    } else {
      setItems(localLoad())
    }
  }, [])

  // ── Image picker ────────────────────────────────────────────────────────────
  const pickImage = (file) => {
    if (!file) return
    if (file.size > MAX_IMG_KB * 1024) {
      setNotice(`Сүрөт ${MAX_IMG_KB} КБдан кичине болушу керек`)
      return
    }
    const reader = new FileReader()
    reader.onload = () => setImage(String(reader.result))
    reader.readAsDataURL(file)
  }

  // ── Add plant ───────────────────────────────────────────────────────────────
  /**
   * Workflow (оригинал кодтун логикасын React'ка которуу):
   *   1. Текшерүү: аты жана датасы бош болбосун
   *   2. Жаңы объект түзүү (id, name, date, note, image, icon, wateredAt)
   *   3. Firebase бар → addDoc → Firestore id алуу
   *      Firebase жок → crypto.randomUUID() → localStorage
   *   4. setItems() → React UI автоматтык жаңырат (innerHTML жок!)
   *   5. Формуну тазалоо
   */
  const addPlant = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return

    // Датаны parse кылуу — "26.11.2026" же "2026-11-26" экөөнү тең кабыл алат
    const date = new Date().toISOString().slice(0, 10)
    const lastWatered = date
    if (!date) {
      const msg = lang === 'ru'
        ? 'Дата форматы туура эмес. Мисалы: 26.11.2026'
        : lang === 'en'
        ? 'Invalid date format. Example: 26.11.2026'
        : 'Дата форматы туура эмес. Мисалы: 26.11.2026'
      setDateErr(msg)
      return
    }
    setDateErr('')

    const now = new Date().toISOString()
    const draft = {
      name: trimmed,
      category,
      date,
      wateringFrequency: Math.max(1, Math.min(365, Number(frequency) || 7)),
      lastWatered,
      initialHeight: Math.max(0, Number(initialHeight) || 0),
      growthStage,
      history: lastWatered ? [{ id: crypto.randomUUID(), type: 'water', title: 'Сугарылды', date: `${lastWatered}T12:00:00.000Z`, note: '' }] : [],
      growth: [{ id: crypto.randomUUID(), type: 'growth', title: 'Баштапкы өсүш', date: now, height: Math.max(0, Number(initialHeight) || 0), leaves: 0, stage: growthStage }],
      note:      note.trim(),
      image:     image || null,
      icon,
      wateredAt: lastWatered ? `${lastWatered}T12:00:00.000Z` : '',
      createdAt: new Date().toISOString(),
    }

    if (isFirebaseConfigured && auth?.currentUser) {
      try {
        const ref = await addDoc(collection(db, 'gardens'), {
          ...draft, uid: auth.currentUser.uid,
        })
        setItems((prev) => [...prev, { id: ref.id, ...draft }])
      } catch {
        // offline → fall through to local
        const local = { id: crypto.randomUUID(), ...draft }
        const next = [...items, local]
        localSave(next)
        setItems(next)
      }
    } else {
      const local = { id: crypto.randomUUID(), ...draft }
      const next = [...items, local]
      localSave(next)
      setItems(next)
      if (!isFirebaseConfigured) setNotice(t('garden.firebase'))
    }

    // Reset form
    setName(''); setDateRaw(''); setDateErr(''); setNote(''); setImage(null)
    setFrequency('7'); setLastWateredRaw(''); setLastWateredErr('')
    setCategory('Бөлмө гүлү'); setInitialHeight(''); setGrowthStage('Үрөн')
  }

  // ── Water plant ─────────────────────────────────────────────────────────────
  const waterPlant = async (item) => {
    const now = new Date()
    const isoNow = now.toISOString()
    const localDate = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
    const entry = { id: crypto.randomUUID(), type: 'water', title: 'Сугарылды', date: isoNow, note: '' }
    const updated = items.map((p) => p.id === item.id ? { ...p, wateredAt: isoNow, lastWatered: localDate, history: [...(p.history || []), entry] } : p)
    setItems(updated)

    if (isFirebaseConfigured && auth?.currentUser) {
      try { await updateDoc(doc(db, 'gardens', item.id), { wateredAt: isoNow, lastWatered: localDate }) }
      catch { localSave(updated) }
    } else {
      localSave(updated)
    }
  }

  // ── Delete plant ─────────────────────────────────────────────────────────────
  /**
   * React стилинде жок кылуу:
   *   ❌ Оригинал: plants.filter(...) → localStorage → renderPlants()
   *   ✅ Биздики: setItems(filter) → React UI жаңырат + Firebase/localStorage sync
   */
  const deletePlant = async (item) => {
    const next = items.filter((p) => p.id !== item.id)
    setItems(next)

    if (isFirebaseConfigured && item.id) {
      try { await deleteDoc(doc(db, 'gardens', item.id)) }
      catch { localSave(next) }
    } else {
      localSave(next)
    }
  }

  // ── Profile selection and history updates ─────────────────────────────────────
  const persistItems = (next) => {
    setItems(next)
    localSave(next)
  }

  const addHistoryEntry = (plant, entry) => {
    const next = items.map((item) => item.id === plant.id
      ? {
          ...item,
          history: [...(item.history || []), entry],
          ...(entry.type === 'growth' ? { growth: [...(item.growth || []), entry] } : {}),
        }
      : item)
    persistItems(next)
    setSelectedPlant(next.find((item) => item.id === plant.id) || null)
  }

  const submitHistory = (event) => {
    event.preventDefault()
    if (!selectedPlant) return
    const now = new Date().toISOString()
    if (historyType === 'growth') {
      addHistoryEntry(selectedPlant, {
        id: crypto.randomUUID(), type: 'growth', title: 'Өсүш жазылды', date: now,
        height: Math.max(0, Number(historyHeight) || 0), leaves: Math.max(0, Number(historyLeaves) || 0), stage: historyStage,
      })
    } else {
      const careNames = { fertilize: 'Жер семирткич берүү', prune: 'Бутоо', repot: 'Которуу', custom: 'Кам көрүү эскертмеси' }
      addHistoryEntry(selectedPlant, { id: crypto.randomUUID(), type: historyType, title: careNames[historyType] || 'Кам көрүү', date: now, note: historyNote.trim() })
    }
    setHistoryHeight(''); setHistoryLeaves(''); setHistoryNote('')
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <main className="page-section">
      <div className="container">

        {/* Page heading */}
        <div className="page-heading">
          <span className="kicker">{t('gardenPage.subtitle')}</span>
          <h1>{t('gardenPage.title')}</h1>
        </div>

        {/* Notice banner */}
        {notice && (
          <div className="api-warning garden-notice">
            <p>{notice}</p>
            <button
              type="button"
              className="garden-notice-close"
              onClick={() => setNotice('')}
              aria-label={t('common.cancel')}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* ══════════════════════════════════════════
            ADD FORM
            Оригинал HTML: <div class="garden-form">
              <input id="plantNameInput">
              <input type="date" id="plantDateInput">
              <button id="addPlantBtn">
        ══════════════════════════════════════════ */}
        <form className="garden-form garden-form--extended" onSubmit={addPlant}>

          {/* Row 1: name + date */}
          <div className="garden-form-row">
            <input
              className="garden-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('gardenPage.placeholderName')}
              maxLength={80}
              required
            />
          </div>

          <div className="garden-form-row garden-watering-row">
            <label className="garden-field-label">Категория
              <select className="garden-input" value={category} onChange={(event) => setCategory(event.target.value)}>
                <option>Бөлмө гүлү</option><option>Огород</option><option>Бакча</option>
              </select>
            </label>
            <label className="garden-field-label">Баштапкы бийиктик (см)
              <input className="garden-input" type="number" min="0" max="10000" value={initialHeight} onChange={(event) => setInitialHeight(event.target.value)} placeholder="мис. 25" />
            </label>
            <label className="garden-field-label">Өсүү этабы
              <select className="garden-input" value={growthStage} onChange={(event) => setGrowthStage(event.target.value)}>
                <option>Үрөн</option><option>Көчөт</option><option>Өсүп жатат</option><option>Гүлдөө</option><option>Түшүм берүү</option>
              </select>
            </label>
          </div>

          <div className="garden-form-row garden-watering-row">
            <label className="garden-field-label">Сугаруу жыштыгы (күн)
              <input className="garden-input" type="number" min="1" max="365" value={frequency} onChange={(event) => setFrequency(event.target.value)} required />
            </label>
          </div>

          {/* Row 2: note removed for a cleaner form */}

          {/* Row 3: icon picker + image upload */}
          <div className="garden-form-extras">
            <div className="garden-icon-picker">
              {PLANT_PHOTOS.map((plant) => (
                <button
                  key={plant.id}
                  type="button"
                  className={`garden-icon-btn ${icon === plant.src ? 'garden-icon-btn--active' : ''}`}
                  onClick={() => setIcon(plant.src)}
                  aria-label={plant.name}
                >
                  <img src={plant.src} alt={plant.name} className="garden-icon-img" />
                </button>
              ))}
            </div>

            <div className="garden-upload-actions">
              <button type="button" className="garden-upload-btn" onClick={() => fileRef.current?.click()}>
                <ImagePlus size={16} /> Галереядан тандоо
              </button>
              <button type="button" className="garden-upload-btn" onClick={() => {
                if (!image) { setNotice('Алгач сүрөт тандаңыз'); return }
                sessionStorage.setItem('green-world-pending-scan', JSON.stringify({ name: 'garden-photo.jpg', dataUrl: image }))
                navigate('/scan')
              }}>
                <ScanLine size={16} /> Сканерге жиберүү
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = '' }}
              />
            </div>

            {image && (
              <button
                type="button"
                className="garden-remove-img"
                onClick={() => setImage(null)}
                aria-label={t('common.delete')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Image preview */}
          {image && (
            <img
              src={image}
              alt="preview"
              className="garden-img-preview"
            />
          )}

          {/* Submit */}
          <button type="submit" className="button primary garden-submit">
            <Plus size={18} /> {t('gardenPage.addBtn')}
          </button>
        </form>

        {/* ══════════════════════════════════════════
            PLANT GRID
            Оригинал HTML: <div id="gardenContainer" class="garden-grid">
            Оригинал JS:   gardenContainer.innerHTML = '' → forEach → appendChild
            Биздики:       items.map() → <PlantCard> — React virtual DOM
        ══════════════════════════════════════════ */}
        {loading && (
          <div className="empty-state">
            <Leaf size={28} className="garden-loading-icon" />
            <p>{t('common.loading')}</p>
          </div>
        )}

        {!loading && items.length === 0 && <EmptyGarden t={t} />}

        {!loading && items.length > 0 && (
          <>
            <p className="garden-count">
              <Clock size={14} />
              {lang === 'ru'
                ? `${items.length} растений в саду`
                : lang === 'en'
                ? `${items.length} plant${items.length !== 1 ? 's' : ''} in your garden`
                : `Бакчада ${items.length} өсүмдүк`}
            </p>
            <div className="garden-grid">
              {items.map((item) => (
                <PlantCard
                  key={item.id}
                  item={item}
                  onWater={waterPlant}
                  onDelete={deletePlant}
                  onOpen={setSelectedPlant}
                  t={t}
                />
              ))}
            </div>
          </>
        )}

        {/* AI Care Assistant */}
        <AiCareAssistant plants={items} />

        {/* Plant profile modal */}
        {selectedPlant && (
          <div className="plant-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPlant(null) }}>
            <section className="plant-profile-modal" role="dialog" aria-modal="true">
              <header className="plant-profile-head"><div><span className="kicker">Өсүмдүктүн профили</span><h2>{selectedPlant.name}</h2><p>{selectedPlant.category} • {selectedPlant.growthStage}</p></div>
                <button type="button" onClick={() => setSelectedPlant(null)} aria-label="Жабуу"><X size={19}/></button></header>

              <form className="history-entry-form" onSubmit={submitHistory}>
                <label>Жазуунун түрү<select value={historyType} onChange={(event) => setHistoryType(event.target.value)}><option value="growth">Өсүшту жазуу</option><option value="fertilize">Жер семирткич берүү</option><option value="prune">Бутоо</option><option value="repot">Которуу</option><option value="custom">Өз эскертмеси</option></select></label>
                {historyType === 'growth' ? <><label>Бийиктик (см)<input type="number" min="0" value={historyHeight} onChange={(event) => setHistoryHeight(event.target.value)} required /></label><label>Жалбырак саны<input type="number" min="0" value={historyLeaves} onChange={(event) => setHistoryLeaves(event.target.value)} /></label><label>Этап<select value={historyStage} onChange={(event) => setHistoryStage(event.target.value)}><option>Үрөн</option><option>Көчөт</option><option>Өсүп жатат</option><option>Гүлдөө</option><option>Түшүм берүү</option></select></label></> : <label>Эскертме<textarea value={historyNote} onChange={(event) => setHistoryNote(event.target.value)} placeholder="Жасалган иш жана байкоо" required /></label>}
                <button type="submit" className="button primary"><NotebookPen size={16}/> Жазуу кошуу</button>
              </form>

              <div className="growth-chart" aria-label="Өсүш графиги">
                <h3><Sprout size={17}/> Өсүү көрсөткүчү</h3>
                {(selectedPlant.growth || []).map((entry, index, all) => { const max = Math.max(...all.map((item) => Number(item.height) || 0), 1); const height = Math.max(8, (Number(entry.height) || 0) / max * 100); return <div className="growth-point" key={entry.id}><span style={{ height: `${height}%` }} /><small>{Number(entry.height) || 0} см</small></div> })}
              </div>

              <div className="plant-timeline"><h3><History size={17}/> Өсүү жана кам көрүү тарыхы</h3>
                {[...(selectedPlant.history || [])].sort((a,b) => new Date(b.date)-new Date(a.date)).map((entry) => <article className={`timeline-entry timeline-${entry.type}`} key={entry.id}><span className="timeline-marker" /> <div><strong>{entry.title}</strong><time>{new Date(entry.date).toLocaleString('ky-KG')}</time>{entry.type === 'growth' && <p>{entry.height} см • {entry.leaves || 0} жалбырак • {entry.stage}</p>}{entry.note && <p>{entry.note}</p>}</div></article>)}
                {!(selectedPlant.history || []).length && <p className="ai-chat-empty">Тарых азырынча бош.</p>}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  )
}
