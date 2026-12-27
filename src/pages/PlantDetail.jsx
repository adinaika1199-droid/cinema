import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft, Bug, Check, ChevronLeft, ChevronRight, Cloud, Droplets,
  Flower2, Heart, Home, Leaf, Lightbulb, MapPin, Scissors, ShieldCheck, Sprout,
  Sun, Thermometer, TreePine, X,
} from 'lucide-react'
import { LOCAL_FALLBACK_PLANTS } from '../data/plants'
import { normalizeFirestorePlant } from '../data/normalizeFirestorePlant'
import { getPlantGallery, getPlantProfile } from '../data/plantProfiles'
import { collection, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { db, auth } from '../services/firebase'
import { useApp } from '../context/useApp'
import { loadPersistent, savePersistent } from '../utils/persistence'
import './PlantDetail.css'

const GARDEN_KEY = 'green-world-garden'
const PAGE_COPY = {
  ky: { back:'Каталогго кайтуу', catalog:'Каталог', loading:'Өсүмдүк жүктөлүүдө…', notFound:'Өсүмдүк табылган жок', missing:'Бул шилтеме каталогдогу өсүмдүккө туура келбейт.', profile:'Өсүмдүк профили', gallery:'Сүрөттөр галереясы', names:'Аталыштары', scientific:'Илимий аталышы', quick:'Кам көрүү шарттары', about:'Өсүмдүк жөнүндө', aboutText:'Өсүмдүктүн келип чыгышы, жашоо өзгөчөлүктөрү жана өсүү мүнөзү', care:'Жекече кам көрүү', careText:'Бул түргө ылайык тандалган практикалык сунуштар', learn:'Толук маалымат', more:'Кам көрүү боюнча кеңири маалымат', add:'Менин багыма кошуу', added:'Менин багымда бар', adding:'Кошулууда…', success:'Өсүмдүк жеке багыңызга кошулду', exists:'Бул өсүмдүк жеке багыңызда мурунтан бар', login:'Синхрондоштуруу үчүн профилге кириңиз; өсүмдүк ушул түзмөктө сакталды', error:'Азырынча булутка сакталбады. Өсүмдүк түзмөктө сакталды.', slides:'Сүрөт', homeYes:'Ооба', homeNo:'Ооба, бакча өсүмдүгү үйдө чоң идиште гана ылайыктуу.' },
  ru: { back:'Назад в каталог', catalog:'Каталог', loading:'Загружаем растение…', notFound:'Растение не найдено', missing:'Ссылка не соответствует растению из каталога.', profile:'Профиль растения', gallery:'Фотогалерея', names:'Названия', scientific:'Научное название', quick:'Условия выращивания', about:'О растении', aboutText:'Происхождение, особенности жизненного цикла и характер роста', care:'Индивидуальный уход', careText:'Практические рекомендации, подобранные для этого вида', learn:'Подробнее', more:'Полный гид по уходу', add:'Добавить в мой сад', added:'Уже в моём саду', adding:'Добавление…', success:'Растение добавлено в ваш сад', exists:'Это растение уже есть в вашем саду', login:'Войдите в профиль для синхронизации; растение сохранено на этом устройстве', error:'Не удалось синхронизировать с облаком. Растение сохранено на устройстве.', slides:'Фото', homeYes:'Да', homeNo:'Можно дома в большом контейнере, если хватает света и места.' },
  en: { back:'Back to catalog', catalog:'Catalog', loading:'Loading plant…', notFound:'Plant not found', missing:'This link does not match a plant in the catalog.', profile:'Plant profile', gallery:'Photo gallery', names:'Names', scientific:'Scientific name', quick:'Growing conditions', about:'About this plant', aboutText:'Origin, life cycle and growth characteristics', care:'Personalized care', careText:'Practical recommendations selected for this species', learn:'Learn more', more:'Complete growing guide', add:'Add to My Garden', added:'Already in My Garden', adding:'Adding…', success:'Plant added to your garden', exists:'This plant is already in your garden', login:'Sign in to sync; the plant has been saved on this device', error:'Could not sync to the cloud. The plant is saved on this device.', slides:'Photo', homeYes:'Yes', homeNo:'Can be grown indoors in a large container with adequate light and space.' },
}

function slugifyPlantValue(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim().replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-|-$/g, '')
}

function plantMatchesRoute(plant, routeId) {
  const routeSlug = slugifyPlantValue(routeId)
  const values = [plant.id, plant.slug, plant.name, plant.scientificName]
  const candidates = values.flatMap((value) => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value) : [])
  return candidates.some((value) => slugifyPlantValue(value) === routeSlug)
}

function toastText(message, type, onClose) {
  return <div className={`pd-toast ${type === 'warn' ? 'warn' : ''}`} role="status" aria-live="polite">
    {type === 'success' ? <Check size={18} /> : <X size={18} />}{message}
    <button type="button" onClick={onClose} aria-label="Close" style={{ display:'grid', placeItems:'center', marginLeft:6, border:0, background:'transparent', color:'inherit', cursor:'pointer' }}><X size={15}/></button>
  </div>
}

export default function PlantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { i18n } = useTranslation()
  const { favorites, toggleFavorite } = useApp()
  const language = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const copy = PAGE_COPY[language]
  const [firestoreLookup, setFirestoreLookup] = useState({ id:null, resolved:!db, plant:null })
  const [gardenIds, setGardenIds] = useState(() => (loadPersistent(GARDEN_KEY, []) || []).map((item) => item.plantId || item.id).filter(Boolean))
  const [addState, setAddState] = useState('idle')
  const [toast, setToast] = useState(null)
  const [galleryIndex, setGalleryIndex] = useState(0)

  useEffect(() => {
    if (!db || !id) return undefined
    return onSnapshot(collection(db, 'plants'), (snap) => {
      const matched = snap.docs.find((item) => plantMatchesRoute(normalizeFirestorePlant({ id:item.id, ...item.data() }), id))
      setFirestoreLookup({ id, resolved:true, plant:matched ? normalizeFirestorePlant({ id:matched.id, ...matched.data() }) : null })
    }, () => setFirestoreLookup({ id, resolved:true, plant:null }))
  }, [id])

  useEffect(() => {
    const user = auth?.currentUser
    if (!db || !user) return undefined
    const gardenQuery = query(collection(db, 'gardens'), where('uid', '==', user.uid))
    return onSnapshot(gardenQuery, (snap) => {
      const remote = snap.docs.map((item) => ({ ...item.data(), plantId:item.data().plantId || item.data().catalogPlantId || item.data().id || item.id, id:item.id }))
      const remoteIds = remote.map((item) => item.plantId || item.catalogPlantId || item.id)
      setGardenIds((current) => [...new Set([...current, ...remoteIds])])
      const local = loadPersistent(GARDEN_KEY, []) || []
      if (remote.length) {
        const merged = [...remote, ...local.filter((item) => !remote.some((saved) => (saved.plantId || saved.id) === (item.plantId || item.id)))]
        savePersistent(GARDEN_KEY, merged)
      }
    }, () => {})
  }, [])

  const firestorePlant = firestoreLookup.id === id ? firestoreLookup.plant : null
  const firestorePending = Boolean(db && (firestoreLookup.id !== id || !firestoreLookup.resolved))
  const fallbackPlant = LOCAL_FALLBACK_PLANTS.find((item) => plantMatchesRoute(item, id)) || null
  const plant = firestorePlant || fallbackPlant
  const profile = useMemo(() => plant ? getPlantProfile(plant, language) : null, [plant, language])
  const gallery = useMemo(() => plant ? getPlantGallery(plant) : [], [plant])
  const isFav = favorites.includes(plant?.id ?? '')
  const plantKey = plant?.id ?? ''
  const inGarden = gardenIds.includes(plantKey)
  const safeGalleryIndex = gallery.length ? galleryIndex % gallery.length : 0
  const activeImage = gallery[safeGalleryIndex] || gallery[0] || '/plants/aloe.jpg'
  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 3800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const setSlide = useCallback((step) => setGalleryIndex((index) => (index + step + gallery.length) % gallery.length), [gallery.length])

  const addToGarden = async () => {
    if (!plant || addState === 'adding') return
    if (inGarden) { setToast({ message:copy.exists, type:'success' }); return }
    setAddState('adding')
    const user = auth?.currentUser
    const now = new Date()
    const iso = now.toISOString()
    const date = iso.slice(0, 10)
    const localId = `local-${plantKey}`
    const draft = {
      plantId:plantKey,
      name:profile.names[language],
      names:profile.names,
      scientificName:profile.scientific,
      category:profile.category,
      date, wateringFrequency:profile.group === 'succulent' ? 18 : profile.group === 'bulb' ? 7 : 5,
      lastWatered:date, initialHeight:0,
      growthStage:language === 'ru' ? 'Росток' : language === 'en' ? 'Seedling' : 'Көчөт',
      history:[{ id:crypto.randomUUID(), type:'added', title:language === 'ru' ? 'Растение добавлено' : language === 'en' ? 'Plant added' : 'Өсүмдүк кошулду', date:iso, note:'' }],
      growth:[{ id:crypto.randomUUID(), type:'growth', height:0, leaves:0, stage:'Seedling', date:iso }],
      note:'', image:activeImage, icon:activeImage, wateredAt:iso, createdAt:iso,
    }
    const local = loadPersistent(GARDEN_KEY, []) || []
    if (local.some((item) => (item.plantId || item.id) === plantKey)) {
      setGardenIds((current) => current.includes(plantKey) ? current : [...current, plantKey])
      setAddState('done')
      setToast({ message:copy.exists, type:'success' })
      return
    }
    savePersistent(GARDEN_KEY, [{ ...draft, id:localId, localOnly:true }, ...local])
    setGardenIds((current) => [...new Set([...current, plantKey])])
    if (user && db) {
      try {
        const gardenQuery = query(collection(db, 'gardens'), where('uid', '==', user.uid))
        const snap = await getDocs(gardenQuery)
        const existing = snap.docs.find((item) => {
          const data = item.data()
          return data.plantId === plantKey || data.catalogPlantId === plantKey || data.id === plantKey
        })
        let firestoreId = existing?.id
        if (!existing) {
          firestoreId = `${user.uid}_${encodeURIComponent(plantKey)}`
          await setDoc(doc(db, 'gardens', firestoreId), { ...draft, uid:user.uid, createdAt:serverTimestamp(), updatedAt:serverTimestamp() })
        }
        const latest = loadPersistent(GARDEN_KEY, []) || []
        savePersistent(GARDEN_KEY, latest.map((item) => item.plantId === plantKey ? { ...item, id:firestoreId, localOnly:false } : item))
      } catch {
        setToast({ message:copy.error, type:'warn' })
        setAddState('done')
        return
      }
    }
    setAddState('done')
    setToast({ message:user ? copy.success : copy.login, type:user ? 'success' : 'warn' })
  }

  const openAiChat = (topic) => {
    if (!plant) return
    const question = language === 'ru' ? `Расскажи подробно про ${profile.name}: ${topic}` : language === 'en' ? `Tell me more about ${profile.name}: ${topic}` : `${profile.name} жөнүндө: ${topic}`
    navigate('/ai-chat', { state:{ plantChatHandoff:{ id:`${plant.id}-${topic}`, question, plant:{ scientificName:profile.scientific, names:profile.names } } } })
  }

  if (!plant && firestorePending) return <main className="plant-detail-page"><div className="container pd-content-empty" aria-live="polite"><Leaf size={40}/><p>{copy.loading}</p></div></main>
  if (!plant) return <main className="plant-detail-page"><div className="container pd-content-empty"><Leaf size={40}/><h2>{copy.notFound}</h2><p>{copy.missing}</p><Link className="button primary" to="/plants">{copy.back}</Link></div></main>

  const labels = profile.labels
  const info = [
    { icon:MapPin, title:labels.origin, text:profile.origin },
    { icon:TreePine, title:labels.lifespan, text:profile.lifespan },
    { icon:Flower2, title:labels.bloom, text:profile.bloom },
    { icon:Sprout, title:labels.size, text:profile.size },
  ]
  const careCards = [
    { key:'water', icon:Droplets, title:labels.watering, topic:labels.watering },
    { key:'light', icon:Sun, title:labels.light, topic:labels.light },
    { key:'temperature', icon:Thermometer, title:labels.temperature, topic:labels.temperature },
    { key:'humidity', icon:Cloud, title:labels.humidity, topic:labels.humidity },
    { key:'soil', icon:Leaf, title:labels.soil, topic:labels.soil },
    { key:'fertilizer', icon:ShieldCheck, title:labels.fertilizer, topic:labels.fertilizer },
    { key:'pruning', icon:Scissors, title:labels.pruning, topic:labels.pruning },
  ]
  const extras = [
    { icon:SparkleIcon, title:labels.facts, content:profile.facts, topic:labels.facts },
    { icon:ShieldCheck, title:labels.benefits, content:profile.benefits, topic:labels.benefits },
    { icon:Bug, title:labels.problems, content:profile.problems, topic:labels.problems },
    { icon:Sprout, title:labels.routine, content:profile.routine, topic:labels.routine },
    { icon:Lightbulb, title:labels.mistakes, content:profile.mistakes, topic:labels.mistakes },
    { icon:Leaf, title:labels.tips, content:profile.tips, topic:labels.tips },
    { icon:Home, title:labels.home, content:profile.home, topic:labels.home, wide:true },
  ]
  const addLabel = addState === 'done' || inGarden ? copy.added : copy.add

  return <main className="plant-detail-page">
    {toast && toastText(toast.message, toast.type, () => setToast(null))}
    <div className="container">
      <nav className="pd-breadcrumb" aria-label="Breadcrumb"><Link to="/plants"><ArrowLeft size={15}/>{copy.back}</Link><ChevronRight size={14}/><span>{copy.catalog}</span><ChevronRight size={14}/><span>{profile.name}</span></nav>
      <section className="pd-hero">
        <div className="pd-gallery" aria-label={copy.gallery}>
          <div className="pd-image-frame">
            <img key={activeImage} src={activeImage} alt={profile.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = '/plants/aloe.jpg' }} />
            <span className="pd-image-badge">{profile.category}</span>
            {gallery.length > 1 && <>
              <button className="pd-gallery-arrow prev" type="button" onClick={() => setSlide(-1)} aria-label={language === 'ru' ? 'Предыдущее фото' : language === 'en' ? 'Previous photo' : 'Мурунку сүрөт'}><ChevronLeft/></button>
              <button className="pd-gallery-arrow next" type="button" onClick={() => setSlide(1)} aria-label={language === 'ru' ? 'Следующее фото' : language === 'en' ? 'Next photo' : 'Кийинки сүрөт'}><ChevronRight/></button>
              <span className="pd-gallery-count">{safeGalleryIndex + 1} / {gallery.length}</span>
            </>}
          </div>
          {gallery.length > 1 && <div className="pd-thumbnails">{gallery.map((image,index) => <button key={`${image}-${index}`} type="button" className={`pd-thumb ${index === safeGalleryIndex ? 'active' : ''}`} onClick={() => setGalleryIndex(index)} aria-label={`${copy.slides} ${index + 1}`} aria-current={index === safeGalleryIndex}><img src={image} alt="" loading="lazy"/></button>)}</div>}
        </div>
        <div className="pd-copy">
          <span className="pd-eyebrow"><Leaf size={15}/>{copy.profile}</span>
          <div className="pd-title-row"><div><h1>{profile.name}</h1><em className="pd-scientific">{profile.scientific}</em></div><button type="button" className={`pd-favorite ${isFav ? 'active' : ''}`} onClick={() => toggleFavorite(plant.id)} aria-label={isFav ? (language === 'ru' ? 'Удалить из избранного' : language === 'en' ? 'Remove from favorites' : 'Сүйүктүүлөрдөн алып салуу') : (language === 'ru' ? 'В избранное' : language === 'en' ? 'Add to favorites' : 'Сүйүктүүлөргө кошуу')}><Heart size={22} fill={isFav ? 'currentColor' : 'none'}/></button></div>
          <div className="pd-name-list"><span><strong>Кыргызча</strong>{profile.names.ky}</span><span><strong>Русский</strong>{profile.names.ru}</span><span><strong>English</strong>{profile.names.en}</span><span><strong>{copy.scientific}</strong><em>{profile.scientific}</em></span></div>
          <p className="pd-description">{profile.description}</p>
          <div className="pd-quick-grid">{careCards.slice(0,4).map(({ key,icon:Icon,title }) => <article className="pd-quick-card" key={key}><span className="pd-quick-icon"><Icon size={20}/></span><span><small>{title}</small><strong>{profile.care[key]}</strong></span></article>)}</div>
          <button type="button" className={`button primary pd-add-button ${addState === 'done' || inGarden ? 'is-added' : ''}`} onClick={addToGarden} disabled={addState === 'adding'}>{addState === 'adding' ? <><Sprout size={20}/>{copy.adding}</> : addState === 'done' || inGarden ? <><Check size={20}/>{addLabel}</> : <><Sprout size={20}/>{copy.add}</>}</button>
        </div>
      </section>

      <section className="pd-section" aria-labelledby="pd-about-heading">
        <div className="pd-section-heading"><div><span className="pd-eyebrow">{copy.learn}</span><h2 id="pd-about-heading">{copy.about}</h2></div><p>{copy.aboutText}</p></div>
        <div className="pd-overview-grid">{info.map(({icon:Icon,title,text}) => <article className="pd-overview-card" key={title}><span className="pd-overview-icon"><Icon size={20}/></span><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>

      <section className="pd-section" aria-labelledby="pd-care-heading">
        <div className="pd-section-heading"><div><span className="pd-eyebrow"><Droplets size={14}/>{copy.more}</span><h2 id="pd-care-heading">{copy.care}</h2></div><p>{copy.careText}</p></div>
        <div className="pd-care-grid">{careCards.map(({key,icon:Icon,title,topic}) => <article className="pd-care-card" key={key} onClick={() => openAiChat(topic)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') openAiChat(topic) }}><span className="pd-care-icon"><Icon size={23}/></span><div><h3>{title}</h3><p>{profile.care[key]}</p></div></article>)}</div>
      </section>

      <section className="pd-section" aria-labelledby="pd-extra-heading">
        <div className="pd-section-heading"><div><span className="pd-eyebrow"><Lightbulb size={14}/>{copy.learn}</span><h2 id="pd-extra-heading">{language === 'ru' ? 'Всё для здорового роста' : language === 'en' ? 'Everything for healthy growth' : 'Дени сак өсүш үчүн баары'}</h2></div><p>{language === 'ru' ? 'Особенности именно этого растения и важные практические рекомендации.' : language === 'en' ? 'Species-specific details and practical guidance for your plant.' : 'Дал ушул өсүмдүккө тиешелүү өзгөчөлүктөр жана практикалык кеңештер.'}</p></div>
        <div className="pd-story-grid">{extras.map(({icon:Icon,title,content,topic,wide}) => <article className={`pd-story-card ${wide ? 'wide' : ''}`} key={title} onClick={() => openAiChat(topic)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') openAiChat(topic) }}><span className="pd-story-icon"><Icon size={21}/></span><div><h3>{title}</h3>{Array.isArray(content) ? <ul>{content.map((item,index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : <p>{content}</p>}</div></article>)}</div>
      </section>
    </div>
  </main>
}

function SparkleIcon({ size=20 }) { return <Flower2 size={size}/> }
