import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, Droplets, Sun, Heart, Leaf, X, Sparkles, LoaderCircle } from 'lucide-react'
import { plants, localizedPlantText, buildSearchIndex } from '../data/plants'
import { useApp } from '../context/useApp'

// ─── Search index (built once, never rebuilt) ────────────────────────────────
const SEARCH_INDEX = plants.map((p) => ({ id: p.id, index: buildSearchIndex(p) }))

function normalizeStr(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim()
}

function localMatch(plantId, query) {
  if (!query.trim()) return true
  const entry = SEARCH_INDEX.find((e) => e.id === plantId)
  if (!entry) return false
  return normalizeStr(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => entry.index.includes(token))
}

// ─── Placeholder image for AI-generated cards ───────────────────────────────
function PlantPlaceholder({ name }) {
  return (
    <div className="plant-image plant-image--placeholder" aria-hidden="true">
      <span className="plant-placeholder-icon">
        <Leaf size={40} />
      </span>
      <span className="plant-placeholder-label">{name}</span>
    </div>
  )
}

// ─── Single card (shared by local + AI results) ──────────────────────────────
function PlantCard({ plant, language, isFav, onToggleFav, favLabel, isAi }) {
  const name = localizedPlantText(plant.names || plant.name, language)
  const category = localizedPlantText(plant.category, language)
  const water = localizedPlantText(plant.water, language)
  const light = localizedPlantText(plant.light, language)

  return (
    <article className={`plant-card${isAi ? ' plant-card--ai' : ''}`}>
      <Link to={`/plants/${plant.id}`}>
        {plant.image
          ? (
            <div className="plant-image">
              <img src={plant.image} alt={name} />
              <span>{category}</span>
            </div>
          )
          : <PlantPlaceholder name={name} />}
        {isAi && (
          <span className="plant-ai-badge">
            <Sparkles size={12} /> AI
          </span>
        )}
      </Link>
      <button
        className={isFav ? 'favorite active' : 'favorite'}
        onClick={() => onToggleFav(plant.id)}
        aria-label={favLabel}
      >
        <Heart size={19} fill={isFav ? 'currentColor' : 'none'} />
      </button>
      <div className="plant-card-body">
        <Link to={`/plants/${plant.id}`}>
          <h3>{name}</h3>
          <em>{plant.scientificName}</em>
        </Link>
        <div className="plant-meta">
          {water && <span><Droplets size={15} />{water}</span>}
          {light && <span><Sun size={15} />{light}</span>}
        </div>
      </div>
    </article>
  )
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function LegacyPlants() {
  const [rawQuery, setRawQuery]         = useState('')
  const [debouncedQuery, setDebounced]  = useState('')
  const [category, setCategory]         = useState('All')
  const [aiPlants, setAiPlants]         = useState([])
  const [aiStatus, setAiStatus]         = useState('idle') // idle | loading | done | error
  const [aiError, setAiError]           = useState('')
  const abortRef                        = useRef(null)
  const inputRef                        = useRef(null)
  const { favorites, toggleFavorite }   = useApp()
  const { t, i18n }                     = useTranslation()
  const language = ['ky', 'ru', 'en'].includes(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : 'ky'

  // ── Category list ──
  const categories = useMemo(
    () => ['All', ...new Set(plants.map((p) => p.category[language] || p.category.en))],
    [language],
  )

  // ── Local filter ──
  const localFiltered = useMemo(() => {
    return plants.filter((p) => {
      const catName  = localizedPlantText(p.category, language)
      const inCat    = category === 'All' || catName === category
      const inSearch = localMatch(p.id, debouncedQuery)
      return inCat && inSearch
    })
  }, [debouncedQuery, category, language])

  const hasQuery    = rawQuery.trim().length > 0
  const localEmpty  = localFiltered.length === 0

  // ── Debounce raw query → debouncedQuery ──
  useEffect(() => {
    const id = setTimeout(() => setDebounced(rawQuery), 300)
    return () => clearTimeout(id)
  }, [rawQuery])

  // ── AI search: fires 500 ms after the user stops typing IF local is empty ──
  const fetchAi = useCallback(async (query) => {
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl

    setAiStatus('loading')
    setAiPlants([])
    setAiError('')

    try {
      const res = await fetch('/api/plant/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query, language }),
        signal: ctrl.signal,
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.error || 'server')
      setAiPlants(Array.isArray(payload.plants) ? payload.plants : [])
      setAiStatus('done')
    } catch (err) {
      if (err.name === 'AbortError') return
      setAiError(err.message || '')
      setAiStatus('error')
    }
  }, [language])

  useEffect(() => {
    // Reset AI state whenever the query changes
    setAiStatus('idle')
    setAiPlants([])
    setAiError('')

    if (!debouncedQuery.trim()) return

    // Wait until the local search result is computed, then decide
    const id = setTimeout(() => {
      const localHits = plants.filter((p) => localMatch(p.id, debouncedQuery))
      if (localHits.length === 0) fetchAi(debouncedQuery)
    }, 200)

    return () => {
      clearTimeout(id)
      abortRef.current?.abort()
    }
  }, [debouncedQuery, fetchAi])

  // Cleanup abort on unmount
  useEffect(() => () => abortRef.current?.abort(), [])

  function clearSearch() {
    setRawQuery('')
    setDebounced('')
    setAiPlants([])
    setAiStatus('idle')
    setAiError('')
    inputRef.current?.focus()
  }

  // ── UI labels ──
  const ui = {
    ky: {
      searching:    'AI издеп жатат…',
      aiFound:      'AI тапкан өсүмдүктөр',
      aiEmpty:      'AI бул суроо боюнча өсүмдүк таппады.',
      aiError:      'AI кызматына туташуу мүмкүн болгон жок.',
      retry:        'Кайра аракет',
      resultsCount: (n, q) => `«${q}» боюнча ${n} өсүмдүк табылды`,
      noLocal:      (q) => `«${q}» — статикалык каталогдо жок, AI издеп жатат…`,
      clearSearch:  'Тазалоо',
    },
    ru: {
      searching:    'AI выполняет поиск…',
      aiFound:      'Результаты от AI',
      aiEmpty:      'AI не нашёл растений по этому запросу.',
      aiError:      'Не удалось подключиться к AI.',
      retry:        'Повторить',
      resultsCount: (n, q) => `По запросу «${q}» найдено ${n} растений`,
      noLocal:      (q) => `«${q}» — в каталоге не найдено, AI выполняет поиск…`,
      clearSearch:  'Очистить',
    },
    en: {
      searching:    'AI is searching…',
      aiFound:      'AI suggestions',
      aiEmpty:      'AI found no plants for this query.',
      aiError:      'Could not connect to AI.',
      retry:        'Retry',
      resultsCount: (n, q) => `${n} plants found for «${q}»`,
      noLocal:      (q) => `«${q}» not in catalog — AI is searching…`,
      clearSearch:  'Clear',
    },
  }
  const copy = ui[language] ?? ui.ky

  return (
    <main className="page-section">
      <div className="container">
        <div className="page-heading">
          <span className="kicker">Plant Library</span>
          <h1>{t('plants.title')}</h1>
          <p>{t('plants.text')}</p>
        </div>

        {/* ── Toolbar ── */}
        <div className="catalog-toolbar">
          <label className="search-box search-box--enhanced">
            <Search size={18} className="search-icon" />
            <input
              ref={inputRef}
              value={rawQuery}
              onChange={(e) => setRawQuery(e.target.value)}
              placeholder={t('plants.search')}
              aria-label={t('plants.search')}
              autoComplete="off"
              spellCheck={false}
            />
            {hasQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={clearSearch}
                aria-label={copy.clearSearch}
              >
                <X size={15} />
              </button>
            )}
          </label>

          <div className="filters">
            {categories.map((c) => (
              <button
                key={c}
                className={[
                  c === 'All' ? 'filter-all' : '',
                  category === c ? 'active' : '',
                ].join(' ').trim()}
                onClick={() => setCategory(c)}
              >
                {c === 'All' ? t('common.all') : c}
              </button>
            ))}
          </div>
        </div>

        {/* ── Results counter (local hits) ── */}
        {hasQuery && !localEmpty && (
          <p className="search-results-count">
            {copy.resultsCount(localFiltered.length, debouncedQuery)}
          </p>
        )}

        {/* ── LOCAL results grid ── */}
        {!localEmpty && (
          <div className="plant-grid catalog-grid">
            {localFiltered.map((plant) => (
              <PlantCard
                key={plant.id}
                plant={plant}
                language={language}
                isFav={favorites.includes(plant.id)}
                onToggleFav={toggleFavorite}
                favLabel={t('plants.favorite')}
                isAi={false}
              />
            ))}
          </div>
        )}

        {/* ── AI zone: only shown when local returned nothing ── */}
        {localEmpty && hasQuery && (
          <div className="plants-ai-zone">

            {/* Loading banner */}
            {aiStatus === 'loading' && (
              <div className="plants-ai-banner plants-ai-banner--loading">
                <LoaderCircle className="plants-ai-spin" size={22} />
                <span>{copy.searching}</span>
              </div>
            )}

            {/* Transitional hint (before AI responds) */}
            {aiStatus === 'idle' && (
              <div className="plants-ai-banner plants-ai-banner--hint">
                <Sparkles size={18} />
                <span>{copy.noLocal(debouncedQuery)}</span>
              </div>
            )}

            {/* Error state */}
            {aiStatus === 'error' && (
              <div className="plants-ai-banner plants-ai-banner--error">
                <span>{copy.aiError}</span>
                <button
                  type="button"
                  className="button scan-secondary plants-ai-retry"
                  onClick={() => fetchAi(debouncedQuery)}
                >
                  {copy.retry}
                </button>
              </div>
            )}

            {/* AI returned plants */}
            {aiStatus === 'done' && aiPlants.length > 0 && (
              <>
                <div className="plants-ai-section-label">
                  <Sparkles size={15} />
                  <span>{copy.aiFound}</span>
                </div>
                <div className="plant-grid catalog-grid">
                  {aiPlants.map((plant) => (
                    <PlantCard
                      key={plant.id}
                      plant={plant}
                      language={language}
                      isFav={favorites.includes(plant.id)}
                      onToggleFav={toggleFavorite}
                      favLabel={t('plants.favorite')}
                      isAi
                    />
                  ))}
                </div>
              </>
            )}

            {/* AI done but empty */}
            {aiStatus === 'done' && aiPlants.length === 0 && (
              <div className="empty-state">
                <Leaf size={32} />
                <h3>{t('plants.empty')}</h3>
                <p>{copy.aiEmpty}</p>
              </div>
            )}
          </div>
        )}

        {/* ── Truly empty (no query, no plants at all) ── */}
        {!hasQuery && localEmpty && (
          <div className="empty-state">
            <Leaf size={32} />
            <h3>{t('plants.empty')}</h3>
            <p>{t('plants.emptyText')}</p>
          </div>
        )}
      </div>
    </main>
  )
}
