import { useNavigate, useParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Droplets, Sun, Thermometer, Cloud, Sprout, Leaf, Heart, ShieldCheck, Bug, Sparkles } from 'lucide-react'
import { plants, localizedPlantText } from '../data/plants'
import { useApp } from '../context/useApp'

export default function PlantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { i18n } = useTranslation()
  const { favorites, toggleFavorite } = useApp()
  const language = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const plant = plants.find((item) => item.id === id)

  const copy = {
    ky:{back:'Каталогго кайтуу',watering:'Сугаруу',light:'Жарык',temperature:'Температура',humidity:'Нымдуулук',soil:'Топурак',care:'Кам көрүү',benefits:'Пайдалы жактары',diseases:'Болушу мүмкүн болгон оорулар',garden:'Менин бакчага кошуу',favorite:'Сүйүктүүлөргө кошуу',removeFavorite:'Сүйүктүүлөрдөн алып салуу',empty:'Өсүмдүк табылган жок'},
    ru:{back:'Назад в каталог',watering:'Полив',light:'Освещение',temperature:'Температура',humidity:'Влажность',soil:'Почва',care:'Уход',benefits:'Польза',diseases:'Возможные проблемы',garden:'Добавить в мой сад',favorite:'Добавить в избранное',removeFavorite:'Удалить из избранного',empty:'Растение не найдено'},
    en:{back:'Back to catalog',watering:'Watering',light:'Light',temperature:'Temperature',humidity:'Humidity',soil:'Soil',care:'Care',benefits:'Benefits',diseases:'Possible problems',garden:'Add to My Garden',favorite:'Add to favorites',removeFavorite:'Remove from favorites',empty:'Plant not found'},
  }[language]

  if (!plant) return <main className="page-section"><div className="container empty-state"><Leaf size={38}/><h2>{copy.empty}</h2><Link className="button primary" to="/plants">{copy.back}</Link></div></main>

  const name = localizedPlantText(plant.name, language)
  const favorite = favorites.includes(plant.id)

  const addToGarden = () => {
    const key = 'green-world-garden'
    let items
    try { items = JSON.parse(localStorage.getItem(key) || '[]') } catch { items = [] }
    const now = new Date()
    const iso = now.toISOString()
    const date = iso.slice(0,10)
    const item = { id:crypto.randomUUID(), name, scientificName:plant.scientificName, category:localizedPlantText(plant.category,language), date, wateringFrequency:7, lastWatered:date, initialHeight:0, growthStage:'Көчөт', history:[], growth:[{id:crypto.randomUUID(),type:'growth',title:'Баштапкы өсүш',date:iso,height:0,leaves:0,stage:'Көчөт'}], note:'', image:plant.image, icon:plant.image, wateredAt:iso, createdAt:iso }
    localStorage.setItem(key, JSON.stringify([...items,item]))
    navigate('/my-garden')
  }

  return <main className="page-section plant-detail-page"><div className="container">
    <Link className="back-link" to="/plants"><ArrowLeft size={18}/>{copy.back}</Link>
    <div className="detail-layout">
      <div className="detail-image"><img src={plant.image} alt={name}/><span className="detail-category">{localizedPlantText(plant.category,language)}</span></div>
      <div className="detail-copy"><div className="detail-title-row"><div><span className="kicker">{localizedPlantText(plant.category,language)}</span><h1>{name}</h1><em className="scientific">{plant.scientificName}</em></div><button type="button" className={`detail-favorite ${favorite?'active':''}`} onClick={()=>toggleFavorite(plant.id)} aria-label={favorite?copy.removeFavorite:copy.favorite}><Heart size={21} fill={favorite?'currentColor':'none'}/></button></div><p className="detail-description">{localizedPlantText(plant.description,language)}</p>
        <div className="detail-care-grid">
          <article><Droplets/><span><small>{copy.watering}</small><strong>{localizedPlantText(plant.water,language)}</strong></span></article>
          <article><Sun/><span><small>{copy.light}</small><strong>{localizedPlantText(plant.light,language)}</strong></span></article>
          <article><Thermometer/><span><small>{copy.temperature}</small><strong>{plant.temperature}</strong></span></article>
          <article><Cloud/><span><small>{copy.humidity}</small><strong>{plant.humidity}</strong></span></article>
        </div>
        <button type="button" className="button primary detail-add" onClick={addToGarden}><Sprout size={19}/>{copy.garden}</button>
      </div>
    </div>
    <div className="detail-info-grid">
      <article><div className="detail-info-icon"><Leaf/></div><div><h2>{copy.soil}</h2><p>{localizedPlantText(plant.soil,language)}</p></div></article>
      <article><div className="detail-info-icon"><Sparkles/></div><div><h2>{copy.care}</h2><p>{localizedPlantText(plant.care,language)}</p></div></article>
      <article><div className="detail-info-icon"><ShieldCheck/></div><div><h2>{copy.benefits}</h2><p>{localizedPlantText(plant.benefits,language)}</p></div></article>
      <article><div className="detail-info-icon"><Bug/></div><div><h2>{copy.diseases}</h2><p>{localizedPlantText(plant.diseases,language)}</p></div></article>
    </div>
  </div></main>
}
