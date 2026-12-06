import { Link } from 'react-router-dom'
import { ArrowRight, Camera, Leaf, Droplets, Sprout, Scan, Brain, HeartHandshake, Star } from 'lucide-react'
import { plants, localizedPlantText } from '../data/plants'
import { useApp } from '../context/useApp'

// Care difficulty badge
const DIFFICULTY = {
  ky: ['Оңой', 'Орточо', 'Татаал'],
  ru: ['Лёгко', 'Средне', 'Сложно'],
  en: ['Easy', 'Medium', 'Hard'],
}

const HOW_STEPS = {
  ky: [
    { icon: Camera,       title: 'Сүрөткө тартыңыз',          text: 'Өсүмдүгүңүздүн сүрөтүн камераңыздан же галереяңыздан жүктөңүз.' },
    { icon: Brain,        title: 'AI анализ жасайт',           text: 'Жасалма интеллект бир секундда өсүмдүктүн түрүн, абалын жана муктаждыктарын аныктайт.' },
    { icon: HeartHandshake, title: 'Кам көрүү кеңештерин алыңыз', text: 'Суугаруу, жарык, топурак жана ооруларды дарылоо боюнча жекече план аласыз.' },
  ],
  ru: [
    { icon: Camera,       title: 'Сфотографируйте',           text: 'Загрузите фото растения из камеры или галереи вашего устройства.' },
    { icon: Brain,        title: 'AI анализирует',            text: 'ИИ за секунду определяет вид, состояние и потребности растения.' },
    { icon: HeartHandshake, title: 'Получите советы по уходу', text: 'Вы получите персональный план полива, освещения и лечения болезней.' },
  ],
  en: [
    { icon: Camera,       title: 'Take a photo',              text: 'Upload a plant photo from your camera or photo gallery.' },
    { icon: Brain,        title: 'AI analyses',               text: 'AI identifies the species, health, and needs in seconds.' },
    { icon: HeartHandshake, title: 'Get care advice',         text: 'Receive a personal plan for watering, light, soil and disease treatment.' },
  ],
}

const SECTION_LABELS = {
  ky: { how: 'Кантип иштейт?', howSub: 'Үч жөнөкөй кадам', popular: 'Популярдуу өсүмдүктөр', popularSub: 'Каталогдон тандалган', viewAll: 'Баарын көрүү', diffLabels: DIFFICULTY.ky },
  ru: { how: 'Как это работает?', howSub: 'Три простых шага', popular: 'Популярные растения', popularSub: 'Из каталога', viewAll: 'Смотреть все', diffLabels: DIFFICULTY.ru },
  en: { how: 'How it works?', howSub: 'Three simple steps', popular: 'Popular plants', popularSub: 'From catalog', viewAll: 'View all', diffLabels: DIFFICULTY.en },
}

const TRUST_LABELS = {
  ky: 'Активдүү өсүмдүк сүйүүчүлөр',
  ru: 'Активных любителей растений',
  en: 'Active plant lovers',
}

export default function Home() {
  const { t, language } = useApp()
  const lang = ['ky', 'ru', 'en'].includes(language) ? language : 'ky'
  const featuredPlants = plants.slice(0, 4)
  const labels = SECTION_LABELS[lang]
  const howSteps = HOW_STEPS[lang]

  return (
    <>
      {/* ════════════════════════════════════════════════════════
          HERO
      ════════════════════════════════════════════════════════ */}
      <section className="hero-section">
        {/* ambient blobs */}
        <div className="hero-blob hero-blob-1" aria-hidden="true" />
        <div className="hero-blob hero-blob-2" aria-hidden="true" />

        <div className="container hero-grid">
          {/* ── Left copy ── */}
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              {t('hero.badge')}
            </div>

            <h1>{t('hero.title')}</h1>
            <p className="hero-desc">{t('hero.description')}</p>

            <div className="hero-actions">
              <Link className="btn-hero-primary" to="/scan">
                <Camera size={19} />
                {t('hero.scanBtn')}
              </Link>
              <Link className="btn-hero-outline" to="/plants">
                {t('hero.catalogBtn')}
                <ArrowRight size={17} />
              </Link>
            </div>

            {/* Trust badge */}
            <div className="hero-trust">
              <div className="trust-avatars" aria-hidden="true">
                {['🌿', '🌸', '🌱', '🍃'].map((emoji, i) => (
                  <span key={i} className="trust-avatar">{emoji}</span>
                ))}
              </div>
              <div className="trust-text">
                <div className="trust-rating">
                  {[1,2,3,4,5].map((s) => <Star key={s} size={12} fill="currentColor" />)}
                </div>
                <strong>2,400+</strong>
                <small>{TRUST_LABELS[lang]}</small>
              </div>
            </div>
          </div>

          {/* ── Right visual ── */}
          <div className="hero-visual">
            {/* glow behind image */}
            <div className="hero-glow" aria-hidden="true" />

            <img
              src="https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=1000&q=90"
              alt={t('home.title')}
              className="hero-img"
            />

            {/* floating card — AI Scan */}
            <div className="floating-card scan-card glass-card">
              <span className="float-icon-wrap">
                <Scan size={17} />
              </span>
              <div>
                <small>{t('hero.scanSubtitle')}</small>
                <strong>{t('hero.scanButton')}</strong>
              </div>
            </div>

            {/* floating card — Smart advice */}
            <div className="floating-card health-card glass-card">
              <span className="float-icon-wrap float-icon-green">
                <Leaf size={17} />
              </span>
              <div>
                <small>{t('floatingCard.subtitle')}</small>
                <strong>{t('floatingCard.title')}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          HOW IT WORKS
      ════════════════════════════════════════════════════════ */}
      <section className="section how-section">
        <div className="container">
          <div className="section-heading centered">
            <span className="kicker">{labels.howSub}</span>
            <h2>{labels.how}</h2>
          </div>

          <div className="how-grid">
            {howSteps.map(({ icon: Icon, title, text }, i) => (
              <article className="how-card" key={i}>
                <div className="how-step-num">{i + 1}</div>
                <div className="how-icon-wrap">
                  <Icon size={26} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          POPULAR PLANTS
      ════════════════════════════════════════════════════════ */}
      <section className="section popular-section">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="kicker">{labels.popularSub}</span>
              <h2>{labels.popular}</h2>
            </div>
            <Link className="view-all-link" to="/plants">
              {labels.viewAll} <ArrowRight size={17} />
            </Link>
          </div>

          <div className="plant-grid">
            {featuredPlants.map((plant, i) => (
              <article className="plant-card" key={plant.id}>
                <Link to={`/plants/${plant.id}`}>
                  <div className="plant-image">
                    <img src={plant.image} alt={localizedPlantText(plant.name, lang)} />
                    <span className="plant-category-badge">
                      {localizedPlantText(plant.category, lang)}
                    </span>
                    <span className={`plant-difficulty diff-${i % 3}`}>
                      {labels.diffLabels[i % 3]}
                    </span>
                  </div>
                  <div className="plant-card-body">
                    <h3>{localizedPlantText(plant.name, lang)}</h3>
                    <em>{plant.scientificName}</em>
                    <div className="plant-meta">
                      <span><Droplets size={14} /> {localizedPlantText(plant.water, lang)}</span>
                      <span><Sprout size={14} /> {localizedPlantText(plant.light, lang)}</span>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          STATS
      ════════════════════════════════════════════════════════ */}
      <section className="stats-section">
        <div className="container stats-grid">
          <div><strong>12K+</strong><span>{t('stats.plants')}</span></div>
          <div><strong>2,400+</strong><span>{t('stats.users')}</span></div>
          <div><strong>26</strong><span>{t('stats.trees')}</span></div>
        </div>
      </section>
    </>
  )
}
