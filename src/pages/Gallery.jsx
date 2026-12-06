import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Heart, ImagePlus, Menu, MessageCircle, Search, Trash2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { loadPersistent, savePersistent, onPersistentChange } from '../utils/persistence'
import './Gallery.css'

const GALLERY_KEY = 'green-world-gallery'
const STARTER_IMAGES = [
  { src: '/plants/rose.jpg', name: 'Роза', category: 'myFlowers', height: 300, likes: 25, comments: 4 },
  { src: '/plants/cactus.jpg', name: 'Кактус', category: 'indoor', height: 220, likes: 18, comments: 3 },
  { src: '/plants/ficus-lyrata.jpg', name: 'Фикус Бенджамина', category: 'indoor', height: 270, likes: 32, comments: 7 },
  { src: '/plants/echeveria.jpg', name: 'Эхеверия', category: 'myFlowers', height: 210, likes: 14, comments: 2 },
  { src: '/plants/aloe.jpg', name: 'Алоэ', category: 'treatment', height: 250, likes: 21, comments: 5 },
  { src: '/plants/impatiens.jpg', name: 'Импатиенс', category: 'disease', height: 310, likes: 28, comments: 6 },
  { src: '/plants/kalanchoe.jpg', name: 'Каланхоэ', category: 'tips', height: 230, likes: 16, comments: 3 },
  { src: '/plants/calathea.jpg', name: 'Калатея', category: 'indoor', height: 290, likes: 24, comments: 4 },
]

const CATEGORIES = ['all', 'myFlowers', 'indoor', 'disease', 'tips', 'treatment']

function loadGallery() {
  const saved = loadPersistent(GALLERY_KEY, [])
  return Array.isArray(saved) ? saved : []
}

export default function Gallery() {
  const { t } = useTranslation()
  const inputRef = useRef(null)
  const [customImages, setCustomImages] = useState(loadGallery)
  const [selected, setSelected] = useState(null)
  const [activeCategory, setActiveCategory] = useState('all')
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    savePersistent(GALLERY_KEY, customImages)
  }, [customImages])

  useEffect(() => {
    return onPersistentChange(GALLERY_KEY, (images) => {
      if (Array.isArray(images)) setCustomImages(images)
    })
  }, [])

  const addFiles = (files) => {
    Array.from(files || []).slice(0, 12).forEach((file) => {
      if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return
      const reader = new FileReader()
      reader.onload = () => setCustomImages((current) => [{
        id: crypto.randomUUID(),
        src: String(reader.result),
        name: file.name.replace(/\.[^/.]+$/, '') || t('galleryPage.newPlant'),
        category: 'myFlowers',
        height: 260,
        likes: 0,
        comments: 0,
        custom: true,
      }, ...current].slice(0, 30))
      reader.readAsDataURL(file)
    })
  }

  const removeImage = (id) => {
    setCustomImages((current) => current.filter((item) => item.id !== id))
    if (selected?.id === id) setSelected(null)
  }

  const images = [
    ...customImages,
    ...STARTER_IMAGES.map((item, index) => ({ ...item, id: `starter-${index}`, author: 'Айпери' })),
  ]

  const visibleImages = images.filter((image) => {
    const categoryMatches = activeCategory === 'all' || image.category === activeCategory
    const query = search.trim().toLowerCase()
    const searchMatches = !query || `${image.name} ${image.category} ${image.author || ''}`.toLowerCase().includes(query)
    return categoryMatches && searchMatches
  })

  return <main className="gallery-page">
    <div className="gallery-shell">
      <header className="gallery-header">
        <div className="gallery-header-left">
          <button type="button" className="gallery-menu-button" onClick={() => window.history.back()} aria-label={t('galleryPage.back')}>
            <ArrowLeft size={21}/>
          </button>
          <h1>{t('galleryPage.title')}</h1>
          <button type="button" className="gallery-menu-button gallery-menu-desktop" aria-label={t('galleryPage.menu')}>
            <Menu size={21}/>
          </button>
        </div>
        <div className="gallery-header-actions">
          {searchOpen && <input
            className="gallery-search-input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('galleryPage.search')}
            autoFocus
          />}
          <button type="button" className="gallery-icon-button" onClick={() => setSearchOpen((open) => !open)} aria-label={t('galleryPage.search')}>
            {searchOpen ? <X size={19}/> : <Search size={19}/>} 
          </button>
          <button type="button" className="gallery-avatar" aria-label={t('galleryPage.profile')}>А</button>
        </div>
      </header>

      <nav className="gallery-categories" aria-label={t('galleryPage.categories')}>
        {CATEGORIES.map((category) => <button
          type="button"
          key={category}
          className={activeCategory === category ? 'active' : ''}
          onClick={() => setActiveCategory(category)}
        >{t(`galleryPage.${category}`)}</button>)}
      </nav>

      <section className="gallery-masonry" aria-live="polite">
        {visibleImages.map((image) => <article className="gallery-card" key={image.id}>
          <button type="button" className="gallery-image-button" onClick={() => setSelected(image)} aria-label={`${image.name} ${t('galleryPage.openPhoto')}`}>
            <img src={image.src} alt={image.name} />
            <span className="gallery-card-shade" />
            <span className="gallery-card-name">{image.name}</span>
            <span className="gallery-card-author"><span className="gallery-card-avatar">А</span>{image.author || 'Айпери'}</span>
            <span className="gallery-card-stats">
              <span><Heart size={14} fill="currentColor"/> {image.likes}</span>
              <span><MessageCircle size={14}/> {image.comments}</span>
            </span>
          </button>
          {image.custom && <button type="button" className="gallery-delete" onClick={() => removeImage(image.id)} aria-label={t('galleryPage.deletePhoto')}><Trash2 size={16}/></button>}
        </article>)}

        {visibleImages.length === 0 && <div className="gallery-empty">{t('galleryPage.notFound')}</div>}
      </section>

      <div className="gallery-loader" aria-label={t('galleryPage.loading')}><span /></div>

      <button type="button" className="gallery-fab" onClick={() => inputRef.current?.click()} aria-label={t('galleryPage.upload')}>
        <ImagePlus size={23}/>
        <span>{t('galleryPage.upload')}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        hidden
        onChange={(event) => { addFiles(event.target.files); event.target.value = '' }}
      />

      {selected && <div className="gallery-lightbox" role="dialog" aria-modal="true" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
        <button type="button" className="gallery-lightbox-close" onClick={() => setSelected(null)} aria-label={t('galleryPage.close')}><X size={22}/></button>
        <img src={selected.src} alt={selected.name}/>
      </div>}
    </div>
  </main>
}
