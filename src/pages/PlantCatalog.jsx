import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, Heart, Droplets, Sun, SlidersHorizontal, ArrowUpAZ, Leaf } from 'lucide-react'
import { plants as localPlants, localizedPlantText } from '../data/plants'
import { useApp } from '../context/useApp'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../services/firebase'

// Firestore өсүмдүгүн жергиликтүү форматка айландырат
function normalizeFirestorePlant(doc) {
  const d = doc
  const name = typeof d.name === 'object' ? d.name : { ky: d.name || '', ru: d.name || '', en: d.name || '' }
  const category = typeof d.category === 'object' ? d.category : {
    ky: d.category || d.type || 'Үй өсүмдүктөрү',
    ru: d.category || d.type || 'Комнатное',
    en: d.category || d.type || 'Indoor',
  }
  const catVal = (d.category || d.type || '').toLowerCase()
  const categoryKey = catVal.includes('ачык') || catVal.includes('outdoor') || catVal.includes('наружн') ? 'garden'
    : catVal.includes('сукку') || catVal.includes('cactus') || catVal.includes('кактус') ? 'succulent'
    : catVal.includes('гүл') || catVal.includes('flower') || catVal.includes('цвет') ? 'flower'
    : 'indoor'
  return {
    id: d.id,
    scientificName: d.scientificName || '',
    name,
    category,
    categoryKey,
    light: typeof d.light === 'object' ? d.light : { ky: d.light || '', ru: d.light || '', en: d.light || '' },
    water: typeof d.water === 'object' ? d.water : { ky: d.water || '', ru: d.water || '', en: d.water || '' },
    temperature: d.temperature || '',
    humidity: d.humidity || '',
    image: d.image || '/plants/aloe.jpg',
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

export default function PlantCatalog() {
  const { i18n } = useTranslation()
  const language = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const t = copy[language]
  const { favorites, toggleFavorite } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [sortAsc, setSortAsc] = useState(true)
  const [firestorePlants, setFirestorePlants] = useState(() => (db ? null : [])) // null = жүктөлүүдө

  // Firestore'дон реалдуу убакытта окуу
  useEffect(() => {
    if (!db) return undefined
    const unsub = onSnapshot(
      collection(db, 'plants'),
      (snapshot) => {
        const docs = snapshot.docs.map((d) => normalizeFirestorePlant({ id: d.id, ...d.data() }))
        setFirestorePlants(docs)
      },
      () => setFirestorePlants([]) // ката болсо жергиликтүү маалымат колдонулат
    )
    return unsub
  }, [])

  // жүктөлүүдө (null) → жергиликтүү маалымат, Firestore келсе → ошол, бош болсо → жергиликтүү
  const plants = useMemo(() => {
    if (!firestorePlants || firestorePlants.length === 0) return localPlants
    return firestorePlants
  }, [firestorePlants])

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

  const addToGarden = (plant) => {
    const key = 'green-world-garden'
    let items
    try { items = JSON.parse(localStorage.getItem(key) || '[]') } catch { items = [] }
    const item = { id:crypto.randomUUID(), name:localizedPlantText(plant.name,language), category:localizedPlantText(plant.category,language), date:new Date().toISOString().slice(0,10), wateringFrequency:7, lastWatered:new Date().toISOString().slice(0,10), initialHeight:0, growthStage:'Көчөт', history:[], growth:[{id:crypto.randomUUID(),type:'growth',title:'Баштапкы өсүш',date:new Date().toISOString(),height:0,leaves:0,stage:'Көчөт'}], note:'', image:plant.image, icon:plant.image, wateredAt:new Date().toISOString(), createdAt:new Date().toISOString() }
    localStorage.setItem(key, JSON.stringify([...items,item]))
    navigate('/my-garden')
  }

  const categories = [['all',t.all],['indoor',t.indoor],['flower',t.flower],['succulent',t.succulent],['garden',t.garden],['popular',t.popular]]

  return <main className="page-section catalog-page">
    <div className="container">
      <header className="catalog-hero"><div><span className="kicker">GREEN WORLD</span><h1>{language === 'ky' ? 'Өсүмдүктөр каталогу' : language === 'ru' ? 'Каталог растений' : 'Plant Catalog'}</h1><p>{language === 'ky' ? 'Өсүмдүктү табыңыз, кам көрүү жолун үйрөнүңүз жана бакчаңызга кошуңуз.' : language === 'ru' ? 'Найдите растение, узнайте правила ухода и добавьте его в сад.' : 'Find plants, learn care tips and add them to your garden.'}</p></div><div className="catalog-stat"><strong>{plants.length}</strong><span>{t.results}</span></div></header>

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
          <Link className="catalog-card-image" to={`/plants/${plant.id}`}><img src={plant.image} alt={name}/><span>{localizedPlantText(plant.category,language)}</span></Link>
          <button type="button" className={`catalog-favorite ${fav?'active':''}`} onClick={()=>toggleFavorite(plant.id)} aria-label={t.favorites}><Heart size={20} fill={fav?'currentColor':'none'}/></button>
          <div className="catalog-card-body"><Link to={`/plants/${plant.id}`}><h2>{name}</h2><em>{plant.scientificName}</em></Link><div className="catalog-card-meta"><span><Droplets size={16}/>{localizedPlantText(plant.water,language)}</span><span><Sun size={16}/>{localizedPlantText(plant.light,language)}</span></div><div className="catalog-card-actions"><Link className="catalog-view" to={`/plants/${plant.id}`}>{t.view}</Link><button type="button" className="catalog-add" onClick={()=>addToGarden(plant)}><Leaf size={16}/>{t.gardenAdd}</button></div></div>
        </article>
      })}</div> : <div className="empty-state"><Leaf size={38}/><h3>{t.empty}</h3></div>}
    </div>
  </main>
}
