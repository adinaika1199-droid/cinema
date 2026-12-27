import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, Heart, Droplets, Sun, SlidersHorizontal, ArrowUpAZ, Leaf } from 'lucide-react'
import { LOCAL_FALLBACK_PLANTS, localizedPlantText } from '../data/plants'
import { useApp } from '../context/useApp'
import { collection, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { auth, db } from '../services/firebase'

// Firestore өсүмдүгүн жергиликтүү форматка айландырат
function categoryText(value) {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(categoryText).join(' ')
  if (value && typeof value === 'object') return Object.values(value).map(categoryText).join(' ')
  return ''
}

function classifyPlantCategory(data) {
  const explicitText = [data.category, data.type, data.categoryKey, data.typeKey]
    .map(categoryText)
    .join(' ')
    .toLocaleLowerCase()
  if (/outdoor|garden|наруж|садов|ачык|бакч|бак дараг/.test(explicitText)) return 'garden'
  if (/cactus|cacti|кактус|суккулент|succulent/.test(explicitText)) return 'succulent'
  if (/flower|цвет|гүл|гүлд|орхиде|orchid|rose|роза|жоогазын|тюльпан|tulip|күн карама|подсолн|подсолнеч|sunflower|dahlia|георгин|пион|peony|hibiscus|гибискус|жасмин|jasmine|камел|фиалк|violet|герань|geranium|хризантем|chrysanthemum|лилия|lily|ромаш|daisy|гвоздик|carnation|бегони|begonia|петуни|petunia/.test(explicitText)) return 'flower'

  // Some older records are all tagged as indoor; identify clear flower/cactus names too.
  const plantText = [data.name, data.scientificName]
    .map(categoryText)
    .join(' ')
    .toLocaleLowerCase()
  if (/cactus|cacti|кактус|суккулент|succulent|cactaceae/.test(plantText)) return 'succulent'
  if (/flower|цвет|гүл|гүлд|орхиде|orchid|rose|роза|жоогазын|тюльпан|tulip|күн карама|подсолн|подсолнеч|sunflower|dahlia|георгин|пион|peony|hibiscus|гибискус|жасмин|jasmine|камел|фиалк|violet|герань|geranium|хризантем|chrysanthemum|лилия|lily|ромаш|daisy|гвоздик|carnation|бегони|begonia|петуни|petunia|rosa\b|orchidaceae/.test(plantText)) return 'flower'
  return 'indoor'
}

function normalizeFirestorePlant(doc) {
  const d = doc
  const name = typeof d.name === 'object' ? d.name : { ky: d.name || '', ru: d.name || '', en: d.name || '' }
  const category = typeof d.category === 'object' ? d.category : {
    ky: d.category || d.type || 'Үй өсүмдүктөрү',
    ru: d.category || d.type || 'Комнатное',
    en: d.category || d.type || 'Indoor',
  }
  const categoryKey = classifyPlantCategory(d)
  return {
    ...d,
    id: d.id,
    scientificName: d.scientificName || '',
    name,
    category,
    categoryKey,
    light: typeof d.light === 'object' ? d.light : { ky: d.light || '', ru: d.light || '', en: d.light || '' },
    water: typeof d.water === 'object' ? d.water : { ky: d.water || '', ru: d.water || '', en: d.water || '' },
    temperature: d.temperature || '',
    humidity: d.humidity || '',
    image: d.image || d.imageUrl || d.photoUrl || d.photo || d.url || (['aloe','cactus','calathea','dahlia','echeveria','ficus-lyrata','impatiens','kalanchoe','peperomia','rose','sunflower','tulip'].includes(String(d.id||'').toLowerCase()) ? `/plants/${String(d.id).toLowerCase()}.jpg` : '/plants/aloe.jpg'),
    description: typeof d.description === 'object' ? d.description : { ky: d.description || '', ru: d.description || '', en: d.description || '' },
    soil: d.soil || { ky: '', ru: '', en: '' },
    leaves: d.leaves || { ky: '', ru: '', en: '' },
    roots: d.roots || { ky: '', ru: '', en: '' },
    flowering: d.flowering || { ky: '', ru: '', en: '' },
    care: d.care || { ky: '', ru: '', en: '' },
    _fromFirestore: true,
  }
}

const copy = {
  ky: { all:'Баары', indoor:'Үй өсүмдүктөрү', flower:'Гүлдөр', succulent:'Кактустар', garden:'Бакча', popular:'Популярдуу', favorites:'Сүйүктүүлөр', search:'Өсүмдүктү издөө…', sort:'Атын бойунча иреттөө', view:'Толук маалымат', gardenAdd:'Бакчага кошуу', results:'өсүмдүк', empty:'Өсүмдүк табылган жок' },
  ru: { all:'Все', indoor:'Комнатные', flower:'Цветы', succulent:'Кактусы', garden:'Садовые', popular:'Популярные', favorites:'Избранное', search:'Поиск растения…', sort:'Сортировать по названию', view:'Подробнее', gardenAdd:'Добавить в сад', results:'растений', empty:'Растения не найдены' },
  en: { all:'All', indoor:'Houseplants', flower:'Flowers', succulent:'Succulents', garden:'Garden', popular:'Popular', favorites:'Favorites', search:'Search plants…', sort:'Sort alphabetically', view:'View details', gardenAdd:'Add to Garden', results:'plants', empty:'No plants found' },
}

const MISSING_NAME_FALLBACKS = [
  { ky: 'Орхидея', ru: 'Орхидея', en: 'Orchid' },
  { ky: 'Монстера', ru: 'Монстера', en: 'Monstera' },
]

export default function PlantCatalog() {
  const { i18n } = useTranslation()
  const language = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const t = copy[language]
  const { favorites, toggleFavorite } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(() => !!location.state?.showFavorites)
  const [sortAsc, setSortAsc] = useState(true)
  const [firestorePlants, setFirestorePlants] = useState(LOCAL_FALLBACK_PLANTS)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  // Firestore'дон реалдуу убакытта окуу
  useEffect(() => {
    if (!db) {
      setFirestorePlants(LOCAL_FALLBACK_PLANTS)
      setLoadError('')
      setLoading(false)
      return undefined
    }

    let settled = false
    const timeoutId = window.setTimeout(() => {
      if (settled) return
      settled = true
      setFirestorePlants((current) => current.length ? current : LOCAL_FALLBACK_PLANTS)
      setLoadError('')
      setLoading(false)
    }, 8000)

    const unsub = onSnapshot(
      collection(db, 'plants'),
      (snapshot) => {
        settled = true
        window.clearTimeout(timeoutId)
        let unnamedIndex = 0
        const docs = snapshot.docs.map((d) => {
          const plant = normalizeFirestorePlant({ id: d.id, ...d.data() })
          if (localizedPlantText(plant.name, 'ky').trim()) return plant

          const fallbackName = MISSING_NAME_FALLBACKS[unnamedIndex]
          unnamedIndex += 1
          return fallbackName ? { ...plant, name: fallbackName } : plant
        })
        setFirestorePlants(docs.length ? docs : LOCAL_FALLBACK_PLANTS)
        setLoadError('')
        setLoading(false)
      },
      (err) => {
        settled = true
        window.clearTimeout(timeoutId)
        console.error('[PlantCatalog] Firestore error:', err?.code, err?.message)
        setFirestorePlants(LOCAL_FALLBACK_PLANTS)
        setLoadError('')
        setLoading(false)
      },
    )
    return () => {
      window.clearTimeout(timeoutId)
      unsub()
    }
  }, [])

  // Жалаң Firestore маалыматы
  const plants = firestorePlants

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    const result = plants.filter((plant) => {
      const name = localizedPlantText(plant.name, language).toLocaleLowerCase()
      const scientific = String(plant.scientificName || '').toLocaleLowerCase()
      const categoryName = localizedPlantText(plant.category, language).toLocaleLowerCase()
      const matchesQuery = !needle || name.includes(needle) || scientific.includes(needle) || categoryName.includes(needle)
      const matchesCategory = category === 'all' || category === 'popular' || plant.categoryKey === category || (category === 'popular' && ['rose','aloe','monstera','tomato','orchid'].includes(plant.id))
      const matchesFavorite = !favoritesOnly || favorites.includes(plant.id)
      return matchesQuery && matchesCategory && matchesFavorite
    })
    return [...result].sort((a,b) => localizedPlantText(a.name,language).localeCompare(localizedPlantText(b.name,language), language) * (sortAsc ? 1 : -1))
  }, [query, category, favoritesOnly, sortAsc, language, favorites, plants])

  const addToGarden = async (plant) => {
    const key = 'green-world-garden'
    let items
    try { items = JSON.parse(localStorage.getItem(key) || '[]') } catch { items = [] }
    if (items.some((item) => (item.plantId || item.id) === plant.id)) { navigate('/my-garden'); return }
    const now = new Date().toISOString()
    const date = now.slice(0,10)
    const user = auth?.currentUser
    const item = { id:`local-${plant.id}`, plantId:plant.id, localOnly:true, name:localizedPlantText(plant.name,language), names:{ky:localizedPlantText(plant.name,'ky'),ru:localizedPlantText(plant.name,'ru'),en:localizedPlantText(plant.name,'en')}, scientificName:plant.scientificName||'', category:localizedPlantText(plant.category,language), date, wateringFrequency:7, lastWatered:date, initialHeight:0, growthStage:language==='ru'?'Росток':language==='en'?'Seedling':'Көчөт', history:[], growth:[{id:crypto.randomUUID(),type:'growth',title:language==='ru'?'Начальная запись':language==='en'?'Initial growth':'Баштапкы өсүш',date:now,height:0,leaves:0,stage:'Seedling'}], note:'', image:plant.image, icon:plant.image, wateredAt:now, createdAt:now }
    localStorage.setItem(key, JSON.stringify([item,...items]))
    if (user && db) {
      try {
        const gardenQuery = query(collection(db,'gardens'),where('uid','==',user.uid))
        const snapshot = await getDocs(gardenQuery)
        const existing = snapshot.docs.find((entry) => entry.data().plantId === plant.id || entry.data().catalogPlantId === plant.id || entry.data().id === plant.id)
        const gardenId = existing?.id || `${user.uid}_${encodeURIComponent(plant.id)}`
        if (!existing) await setDoc(doc(db,'gardens',gardenId),{...item,localOnly:false,uid:user.uid,createdAt:serverTimestamp(),updatedAt:serverTimestamp()})
        const latest = JSON.parse(localStorage.getItem(key)||'[]')
        localStorage.setItem(key,JSON.stringify(latest.map((entry)=>entry.plantId===plant.id?{...entry,id:gardenId,localOnly:false}:entry)))
      } catch { /* retain the local copy when the network is unavailable */ }
    }
    navigate('/my-garden')
  }

  const categories = [['all',t.all],['indoor',t.indoor],['flower',t.flower],['succulent',t.succulent],['garden',t.garden],['popular',t.popular]]

  return <main className="page-section catalog-page">

    {/* ══════════════════════════════════════════════
        FULL-SCREEN HERO — Strong Wild Free style
    ══════════════════════════════════════════════ */}
    <div className="container">
      <header className="catalog-hero"><div><span className="kicker">GREEN WORLD</span><h1>{language === 'ky' ? 'Өсүмдүктөр каталогу' : language === 'ru' ? 'Каталог растений' : 'Plant Catalog'}</h1><p>{language === 'ky' ? 'Өсүмдүктү табыңыз, кам көрүү жолун үйрөнүңүз жана бакчаңызга кошуңуз.' : language === 'ru' ? 'Найдите растение, узнайте правила ухода и добавьте его в сад.' : 'Find plants, learn care tips and add them to your garden.'}</p></div><div className="catalog-stat"><strong>{loading ? '…' : plants.length}</strong><span>{t.results}</span></div></header>

      <div className="catalog-controls">
        <label className="catalog-search"><Search size={19}/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder={t.search}/></label>
        <button type="button" className="catalog-tool" onClick={()=>setSortAsc((v)=>!v)}><ArrowUpAZ size={18}/>{t.sort}</button>
        <button type="button" className={`catalog-tool ${favoritesOnly?'active':''}`} onClick={()=>setFavoritesOnly((v)=>!v)}><Heart size={18} fill={favoritesOnly?'currentColor':'none'}/>{t.favorites}</button>
      </div>

      <div className="catalog-categories"><SlidersHorizontal size={18}/>{categories.map(([key,label])=> <button type="button" key={key} className={category===key?'active':''} onClick={()=>setCategory(key)}>{label}</button>)}</div>

      {filtered.length
        ? <div className="catalog-grid">{filtered.map((plant)=>{
          const name = localizedPlantText(plant.name,language)
          const fav = favorites.includes(plant.id)
          return <article className="catalog-card" key={plant.id}>
            <Link className="catalog-card-image" to={`/plants/${plant.id}`}>
                <img
                  src={plant.image}
                  alt={name}
                  loading="lazy"
                  decoding="async"
                  width="420"
                  height="190"
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith('/plants/aloe.jpg')) {
                      event.currentTarget.src = '/plants/aloe.jpg'
                    }
                  }}
                />
                <span>{localizedPlantText(plant.category,language)}</span>
              </Link>
            <button type="button" className={`catalog-favorite ${fav?'active':''}`} onClick={()=>toggleFavorite(plant.id)} aria-label={t.favorites}><Heart size={20} fill={fav?'currentColor':'none'}/></button>
            <div className="catalog-card-body">
              <Link to={`/plants/${plant.id}`}>
                <h2>{name}</h2>
                {plant.scientificName && <em>{plant.scientificName}</em>}
              </Link>
              <div className="catalog-card-meta">
                {localizedPlantText(plant.water,language) && <span><Droplets size={16}/>{localizedPlantText(plant.water,language)}</span>}
                {localizedPlantText(plant.light,language) && <span><Sun size={16}/>{localizedPlantText(plant.light,language)}</span>}
              </div>
              <div className="catalog-card-actions">
                <Link className="catalog-view" to={`/plants/${plant.id}`}>{t.view}</Link>
                <button type="button" className="catalog-add" onClick={()=>addToGarden(plant)}><Leaf size={16}/>{t.gardenAdd}</button>
              </div>
            </div>
          </article>
        })}</div> : <div className="empty-state"><Leaf size={38}/><h3>{t.empty}</h3></div>}
    </div>
  </main>
}
