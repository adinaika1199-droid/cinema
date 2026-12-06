import { useEffect, useRef, useState } from 'react'
import {
  Camera, Check, CircleAlert, Leaf, MessageCircle,
  RefreshCw, Save, Send, Sparkles, Volume2, VolumeX, X, ImagePlus,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { scanTranslations } from '../data/scanTranslations'

// ─── Constants ────────────────────────────────────────────────────────────────
const MAX_FILE_SIZE      = 10 * 1024 * 1024
const ALLOWED_TYPES      = ['image/png', 'image/jpeg', 'image/webp']
const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp']
const SAVED_KEY          = 'green-world-plant-recognition'
const ENDPOINT           = '/api/plant/identify'
const QUESTION_ENDPOINT  = '/api/plant/ask'

// ─── Helpers ───────────────────────────────────────────────���──────────────────
function loc(field, lang) {
  if (!field || typeof field !== 'object') return ''
  return field[lang] || field.en || ''
}

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch { return [] }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Analyzing indicator shown while the request is in-flight */
function LoadingState({ text }) {
  return (
    <div className="scan-empty-result scan-waiting" role="status" aria-live="polite">
      <div className="scan-leaf-loader" aria-hidden="true">
        <span className="scan-leaf-loader-glow" />
        <Leaf className="scan-leaf-loader-icon" size={46} strokeWidth={1.8} />
      </div>
      <h2>{text.analyzing}</h2>
      <p>{text.analyzingHint}</p>
      <div className="scan-progress" aria-hidden="true">
        <span /><span /><span />
      </div>
    </div>
  )
}

/** Idle placeholder before any image is selected */
function EmptyResult({ text }) {
  return (
    <div className="scan-empty-result">
      <span><Leaf size={28} /></span>
      <h2>{text.result}</h2>
      <p>{text.noResult}</p>
    </div>
  )
}

/** Error banner */
function ErrorBanner({ message, detail }) {
  return (
    <div className="scan-error" role="alert">
      <CircleAlert size={19} aria-hidden="true" />
      <span>{detail || message}</span>
    </div>
  )
}

/** "Could not identify" state */
function UnrecognizedState({ text, onRetry }) {
  return (
    <div className="scan-uncertain">
      <CircleAlert size={24} aria-hidden="true" />
      <h2>{text.notSureTitle}</h2>
      <p>{text.notSure}</p>
      <button className="button scan-secondary" type="button" onClick={onRetry}>
        <RefreshCw size={17} /> {text.retake}
      </button>
    </div>
  )
}

/** Grid of labelled info cards */
function InfoSection({ title, entries, lang }) {
  const rows = entries.filter(([, val]) => loc(val, lang))
  if (!rows.length) return null
  return (
    <section className="scan-advisor-section">
      <h2>{title}</h2>
      <div className="scan-advisor-grid">
        {rows.map(([label, val]) => (
          <article className="scan-advisor-card" key={label}>
            <h3>{label}</h3>
            <p>{loc(val, lang)}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

/** Main identified-plant card (header + names + care actions) */
function PlantCard({ result, lang, text, saved, onSave, speaking, onToggleSpeech, analyzing, onRetry }) {
  const name = loc(result.names, lang)
  return (
    <article className="scan-plant-card">
      {/* ── Header ── */}
      <div className="scan-plant-title">
        <span className="scan-result-leaf"><Leaf size={24} /></span>
        <div>
          <span className="scan-result-label">{text.result}</span>
          <h2>{name}</h2>
        </div>
        <span className="scan-confidence">
          {text.confidence}: {Math.round(result.confidence * 100)}%
        </span>
      </div>

      {/* ── Name table ── */}
      <div className="scan-plant-names">
        <strong>{text.names}:</strong>
        <span>🇰🇬 {result.names?.ky}</span>
        <span>🇷🇺 {result.names?.ru}</span>
        <span>🇬🇧 {result.names?.en}</span>
        <span>{text.scientific}:</span>
        <em>{result.scientificName}</em>
        {result._source === 'plantnet+openai' && (
          <span className="scan-source-badge">🔬 PlantNet + AI</span>
        )}
      </div>

      {/* ── Kind ── */}
      {loc(result.kind, lang) && (
        <p className="scan-kind"><strong>{text.kind}:</strong> {loc(result.kind, lang)}</p>
      )}

      {/* ── Characteristics ── */}
      {result.characteristics?.length > 0 && (
        <div className="scan-traits">
          <h3>{text.traits}</h3>
          <ul>
            {result.characteristics.map((item, i) => (
              <li key={i}>{loc(item, lang)}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Action buttons ── */}
      <div className="scan-result-actions">
        <button type="button" className="button primary" onClick={onSave} disabled={saved}>
          {saved ? <Check size={17} /> : <Save size={17} />}
          {saved ? text.saved : text.save}
        </button>
        <button type="button" className="button scan-secondary" onClick={onToggleSpeech}>
          {speaking ? <VolumeX size={17} /> : <Volume2 size={17} />}
          {speaking ? text.stop : text.speak}
        </button>
        <button type="button" className="button scan-secondary" onClick={onRetry} disabled={analyzing}>
          <RefreshCw size={17} /> {text.retake}
        </button>
      </div>
    </article>
  )
}

/** Care cards grid (watering, light, soil, …) */
function CareSection({ result, lang, text }) {
  const sections = [
    ['watering',    text.watering,    '💧'],
    ['light',       text.light,       '☀️'],
    ['soil',        text.soil,        '🪴'],
    ['temperature', text.temperature, '🌡️'],
    ['general',     text.general,     '🌿'],
    ['fertilizer',  text.fertilizer,  '🌱'],
  ]
  const hasAny = sections.some(([key]) => loc(result.care?.[key], lang))
  const hasPests = result.care?.pests?.length > 0
  if (!hasAny && !hasPests) return null

  return (
    <section className="scan-care-section">
      <h2>{text.care}</h2>
      <div className="scan-care-grid">
        {sections.map(([key, label, icon]) => {
          const value = loc(result.care?.[key], lang)
          if (!value) return null
          return (
            <article className="scan-care-card" key={key}>
              <span className="scan-care-icon" aria-hidden="true">{icon}</span>
              <h3>{label}</h3>
              <p>{value}</p>
            </article>
          )
        })}
        {hasPests && (
          <article className="scan-care-card scan-pests-card">
            <span className="scan-care-icon" aria-hidden="true">⚠️</span>
            <h3>{text.pests}</h3>
            <ul>
              {result.care.pests.map((item, i) => (
                <li key={i}>{loc(item, lang)}</li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </section>
  )
}

/** Recovery plan section */
function RecoverySection({ result, lang, text }) {
  const { causes = [], steps = [], avoid = [], plan } = result.recovery || {}
  if (!causes.length && !steps.length && !avoid.length && !loc(plan, lang)) return null
  return (
    <section className="scan-advisor-section">
      <h2>🩺 {text.recovery}</h2>
      <div className="scan-advisor-grid">
        {causes.length > 0 && (
          <article className="scan-advisor-card">
            <h3>{text.causes}</h3>
            <ul>{causes.map((item, i) => <li key={i}>{loc(item, lang)}</li>)}</ul>
          </article>
        )}
        {steps.length > 0 && (
          <article className="scan-advisor-card">
            <h3>{text.steps}</h3>
            <ol>{steps.map((item, i) => <li key={i}>{loc(item, lang)}</li>)}</ol>
          </article>
        )}
        {avoid.length > 0 && (
          <article className="scan-advisor-card">
            <h3>{text.avoid}</h3>
            <ul>{avoid.map((item, i) => <li key={i}>{loc(item, lang)}</li>)}</ul>
          </article>
        )}
        {loc(plan, lang) && (
          <article className="scan-advisor-card">
            <h3>{text.recoveryPlan}</h3>
            <p>{loc(plan, lang)}</p>
          </article>
        )}
      </div>
    </section>
  )
}

/** Follow-up questions */
function FollowUpSection({ result, lang, text }) {
  const questions = (result.followUpQuestions || []).filter((item) => loc(item, lang))
  if (!questions.length) return null
  return (
    <section className="scan-advisor-section scan-followup">
      <h2>❔ {text.questions}</h2>
      <ul>
        {questions.map((item, i) => <li key={i}>{loc(item, lang)}</li>)}
      </ul>
    </section>
  )
}

/** AI Chat */
function ChatSection({ visibleChat, asking, question, onQuestionChange, onSubmit, text }) {
  return (
    <section className="scan-chat-card">
      <h2><MessageCircle size={20} /> {text.questionTitle}</h2>
      <div className="scan-chat-messages" aria-live="polite">
        {visibleChat.map((msg, i) => (
          <p className={`scan-chat-message ${msg.role}`} key={`${msg.role}-${i}`}>
            {msg.text}
          </p>
        ))}
        {asking && (
          <p className="scan-chat-message assistant">{text.asking}</p>
        )}
      </div>
      <form className="scan-chat-form" onSubmit={onSubmit}>
        <input
          value={question}
          onChange={onQuestionChange}
          placeholder={text.questionPlaceholder}
          maxLength={800}
          disabled={asking}
        />
        <button
          type="submit"
          className="button primary"
          aria-label={text.ask}
          disabled={asking || !question.trim()}
        >
          {asking ? <span className="scan-button-leaf" aria-hidden="true"><Leaf size={18} /></span> : <Send size={18} />}
          <span>{text.ask}</span>
        </button>
      </form>
    </section>
  )
}

// ─── Main page component ──────────────────────────────────────────────────────
export default function Scan() {
  const galleryRef = useRef(null)
  const videoRef   = useRef(null)
  const streamRef  = useRef(null)
  const identifyRequestRef = useRef(0)

  const { i18n }   = useTranslation()
  const lang = ['ky', 'ru', 'en'].includes(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage : 'ky'
  const text = scanTranslations[lang]

  const [image,       setImage]       = useState(null)
  const [result,      setResult]      = useState(null)
  const [analyzing,   setAnalyzing]   = useState(false)
  const [error,       setError]       = useState('')
  const [errorDetail, setErrorDetail] = useState('')
  const [saved,       setSaved]       = useState(false)
  const [question,    setQuestion]    = useState('')
  const [chat,        setChat]        = useState([])
  const [asking,      setAsking]      = useState(false)
  const [speaking,    setSpeaking]    = useState(false)
  const [cameraOpen,  setCameraOpen]  = useState(false)

  const visibleChat = chat.filter((m) => m.language === lang)

  // Cleanup on unmount
  useEffect(() => () => {
    window.speechSynthesis?.cancel()
    streamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  // ── Camera ────────────────────────────────────────────────────────────────
  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraOpen(false)
  }

  const openCamera = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(window.isSecureContext ? 'cameraError' : 'cameraInsecure')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      setCameraOpen(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => setError('cameraError'))
        }
      })
    } catch {
      setError('cameraError')
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video?.videoWidth) return
    const canvas = document.createElement('canvas')
    const scale  = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight))
    canvas.width  = Math.round(video.videoWidth  * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82)

    console.group('[GreenWorld] 📸 Camera capture')
    console.log('Resolution :', canvas.width, '×', canvas.height)
    console.log('Size       :', Math.round(dataUrl.length / 1024), 'KB')
    console.groupEnd()

    const capturedImage = { name: `camera-${Date.now()}.jpg`, dataUrl }
    setImage(capturedImage)
    setResult(null); setSaved(false); setChat([]); setError('')
    closeCamera()
    identify(capturedImage)
  }

  // ── File input ────────────────────────────────────────────────────────────
  const acceptFile = (file) => {
    if (!file) return

    console.group('[GreenWorld] 📁 File selected')
    console.log('Name :', file.name, '| Type :', file.type, '| Size :', Math.round(file.size / 1024), 'KB')
    console.groupEnd()

    const ext = `.${file.name.split('.').pop()?.toLowerCase() || ''}`
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase()) && !ALLOWED_EXTENSIONS.includes(ext)) {
      setError('badFormat'); setErrorDetail(''); return
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('tooLarge'); setErrorDetail(''); return
    }
    const reader = new FileReader()
    reader.onerror = () => { setError('readError'); setErrorDetail('') }
    reader.onload  = () => {
      const dataUrl = String(reader.result)
      console.log('[GreenWorld] 📷 FileReader done —', Math.round(dataUrl.length / 1024), 'KB')
      const selectedImage = { name: file.name, dataUrl }
      setImage(selectedImage)
      setResult(null); setSaved(false); setChat([]); setError(''); setErrorDetail('')
      // identify(selectedImage)
    }
    reader.readAsDataURL(file)
  }

  const clearImage = () => {
    identifyRequestRef.current += 1
    setAnalyzing(false)
    setImage(null); setResult(null); setSaved(false)
    setChat([]); setError(''); setErrorDetail('')
  }

  // ── Identify ──────────────────────────────────────────────────────────────
  /**
   * Step-by-step:
   *   1. Validate image exists
   *   2. Set analyzing = true  →  shows <LoadingState>
   *   3. POST multipart FormData { image, language } to /api/plant/identify
   *   4. On 200: setResult(payload)   →  shows <PlantCard> + all sections
   *   5. On error: setError(code)     →  shows <ErrorBanner>
   *   6. Finally: setAnalyzing(false)
   */
  const identify = async (selectedImageArg = image) => {
    const selectedImage = selectedImageArg?.dataUrl ? selectedImageArg : image
    if (!selectedImage) { setError('empty'); return }

    const requestId = ++identifyRequestRef.current
    setAnalyzing(true)
    setError(''); setErrorDetail(''); setResult(null); setChat([])

    console.group('[GreenWorld] 🌿 Identify request')
    console.log('File     :', selectedImage.name)
    console.log('Language :', lang)
    console.log('Endpoint :', ENDPOINT)
    console.log('Payload  :', Math.round(selectedImage.dataUrl.length / 1024), 'KB')
    console.groupEnd()

    try {
      const imageResponse = await fetch(selectedImage.dataUrl)
      if (!imageResponse.ok) throw new Error('image-read-error')
      const imageBlob = await imageResponse.blob()

      const formData = new FormData()
      formData.append('language', lang)
      formData.append('image', imageBlob, selectedImage.name)

      const res = await fetch(ENDPOINT, {
        method: 'POST',
        body: formData,
      })

      console.group('[GreenWorld] 📡 Response')
      console.log('Status       :', res.status, res.statusText)
      console.log('Content-Type :', res.headers.get('content-type'))
      console.groupEnd()

      const payload = await res.json().catch(() => ({}))

      if (requestId !== identifyRequestRef.current) return

      if (!res.ok) {
        console.warn('[GreenWorld] ❌ Error payload:', payload)
        setError(
          payload.code === 'AI_AUTH'           ? 'invalidKey'     :
          payload.code === 'AI_BAD_KEY_FORMAT' ? 'invalidKey'     :
          payload.code === 'AI_RATE_LIMIT'     ? 'rateLimited'    :
          payload.code === 'AI_OVERLOADED'     ? 'errorGeneric'   :  // detail shown below
          payload.code === 'AI_SAFETY'         ? 'badFormat'      :
          res.status === 413                   ? 'tooLarge'       :
          res.status === 400                   ? 'badFormat'      :
          res.status === 503 || payload.code === 'AI_NOT_CONFIGURED'
                                               ? 'notConfigured'  : 'errorGeneric'
        )
        // For overload errors the server already sends a clear Kyrgyz message — show it as detail
        setErrorDetail(payload.error || payload.message || '')
        return
      }

      if (!payload || typeof payload.recognized !== 'boolean') {
        throw new Error('invalid-response')
      }

      console.group('[GreenWorld] ✅ Result')
      console.log('Recognized :', payload.recognized)
      console.log('Confidence :', payload.confidence)
      console.log('Name (ky)  :', payload.names?.ky)
      console.log('Scientific :', payload.scientificName)
      console.log('Source     :', payload._source || 'openai')
      console.groupEnd()

      setResult(payload)

    } catch (err) {
      if (requestId !== identifyRequestRef.current) return
      console.error('[GreenWorld] 💥 Fetch error:', err)
      setError('errorGeneric')
      setErrorDetail(navigator.onLine ? '' : text.offline)
    } finally {
      if (requestId === identifyRequestRef.current) setAnalyzing(false)
    }
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  const saveResult = () => {
    if (!result?.recognized) return
    const entries = loadSaved()
    const entry = {
      id: `${Date.now()}`,
      savedAt: new Date().toISOString(),
      fileName: image?.name || '',
      result,
    }
    localStorage.setItem(SAVED_KEY, JSON.stringify([entry, ...entries].slice(0, 30)))
    setSaved(true)
  }

  // ── Speech ────────────────────────────────────────────────────────────────
  const toggleSpeech = () => {
    if (!result?.recognized || !window.speechSynthesis) {
      setError('speechUnavailable'); return
    }
    if (speaking) {
      window.speechSynthesis.cancel(); setSpeaking(false); return
    }
    const care = result.care || {}
    const spoken = [
      loc(result.names, lang),
      result.scientificName,
      loc(result.kind, lang),
      loc(care.general, lang),
      loc(care.watering, lang),
      loc(care.light, lang),
    ].filter(Boolean).join('. ')
    const utt = new SpeechSynthesisUtterance(spoken)
    utt.lang = { ky: 'ky-KG', ru: 'ru-RU', en: 'en-US' }[lang]
    utt.onend = utt.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utt)
  }

  // ── Chat ──────────────────────────────────────────────────────────────────
  const ask = async (e) => {
    e.preventDefault()
    if (!result?.recognized || !question.trim() || asking) return
    const prompt = question.trim()
    setChat((c) => [...c, { role: 'user', text: prompt, language: lang }])
    setQuestion(''); setAsking(true); setError('')
    try {
      const res = await fetch(QUESTION_ENDPOINT, {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify({ question: prompt, language: lang, plant: result, history: visibleChat }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error('request')
      setChat((c) => [...c, { role: 'assistant', text: payload.answer, language: lang }])
    } catch {
      setError('errorGeneric')
    } finally {
      setAsking(false)
    }
  }

  // ── Error message lookup ──────────────────────────────────────────────────
  const errorMessages = {
    empty:            text.empty,
    badFormat:        text.badFormat,
    tooLarge:         text.tooLarge,
    readError:        text.readError,
    notConfigured:    text.notConfigured,
    speechUnavailable:text.speechUnavailable,
    cameraError:      text.cameraError,
    cameraInsecure:   text.cameraInsecure,
    invalidKey:       text.invalidKey,
    rateLimited:      text.rateLimited,
    errorGeneric:     text.errorGeneric,
  }
  const errorMsg = errorMessages[error] || (error ? text.errorGeneric : '')

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <main className="page-section scan-page">
      <div className="container scan-container">

        {/* ── Page header ── */}
        <header className="scan-intro">
          <span className="kicker"><Sparkles size={15} /> {text.eyebrow}</span>
          <h1>{text.title}</h1>
          <p>{text.intro}</p>
        </header>

        <section className="recognition-workspace" aria-label={text.title}>

          <div className="scan-upload-card">
            <div className="scan-upload-heading">
              <span className="scan-upload-heading-icon"><Leaf size={20} /></span>
              <div>
                <h2>{text.upload}</h2>
                <p>{text.formats}</p>
              </div>
            </div>

            <div
              className={`scan-photo-frame${image ? ' has-image' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); acceptFile(e.dataTransfer.files?.[0]) }}
              onClick={() => !image && galleryRef.current?.click()}
            >
              {image
                ? <img className="scan-preview" src={image.dataUrl} alt={text.selected} />
                : (
                  <div className="scan-empty">
                    <span className="scan-empty-icon"><ImagePlus size={30} /></span>
                    <h2>{text.drop}</h2>
                    <p>{text.formats}</p>
                  </div>
                )
              }
              <input
                ref={galleryRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                hidden
                onChange={(e) => { acceptFile(e.target.files?.[0]); e.target.value = '' }}
              />
            </div>

            <div className="scan-upload-actions">
              <button type="button" className="button primary" onClick={() => galleryRef.current?.click()}>
                <ImagePlus size={18} /> {text.upload}
              </button>
              <button type="button" className="button scan-secondary" onClick={openCamera}>
                <Camera size={18} /> {text.camera}
              </button>
            </div>

            {image && (
              <div className="scan-file-row">
                <span>{image.name}</span>
                <button type="button" className="scan-remove-image" onClick={clearImage}>
                  <X size={16} /> {text.removeImage}
                </button>
              </div>
            )}

            <button
              type="button"
              className="button primary scan-identify"
              onClick={identify}
              disabled={analyzing || !image}
            >
              {analyzing
                ? <><span className="scan-button-leaf" aria-hidden="true"><Leaf size={18} /></span> {text.analyzing}</>
                : <><Sparkles size={18} /> {text.identify}</>
              }
            </button>

            {analyzing && (
              <div className="scan-progress" role="status" aria-label={text.analyzing}>
                <span /><span /><span />
                <span className="scan-progress-label">{text.analyzing}</span>
              </div>
            )}
          </div>

          <div className="scan-output-column">

            {/* Error banner — always on top if present */}
            {errorMsg && <ErrorBanner message={errorMsg} detail={errorDetail} />}

            {/* STATE 1: waiting for image / idle */}
            {!result && !analyzing && <EmptyResult text={text} />}

            {/* STATE 2: analyzing — spinner */}
            {analyzing && <LoadingState text={text} />}

            {/* STATE 3: could not identify */}
            {result && !result.recognized && (
              <UnrecognizedState text={text} onRetry={identify} />
            )}

            {/* STATE 4: successfully identified ───────────────────────── */}
            {result?.recognized && (
              <>
                {/* 4a. Main card: name, names, confidence, actions */}
                <PlantCard
                  result={result}
                  lang={lang}
                  text={text}
                  saved={saved}
                  onSave={saveResult}
                  speaking={speaking}
                  onToggleSpeech={toggleSpeech}
                  analyzing={analyzing}
                  onRetry={identify}
                />

                {/* 4b. Overview */}
                <InfoSection
                  title={`🌿 ${text.overview}`}
                  entries={[
                    [text.habitat,  result.overview?.habitat],
                    [text.growth,   result.overview?.growth],
                    [text.maturity, result.overview?.timeToMaturity],
                    [text.lifespan, result.overview?.lifespan],
                  ]}
                  lang={lang}
                />

                {/* 4c. Visible condition */}
                <InfoSection
                  title={`🔍 ${text.condition}`}
                  entries={[
                    [text.leaves,       result.condition?.leaves],
                    [text.leafColor,    result.condition?.leafColor],
                    [text.health,       result.condition?.overallHealth],
                    [text.symptoms,     result.condition?.symptoms],
                    [text.visiblePests, result.condition?.pests],
                    [text.growthIssues, result.condition?.growthIssues],
                  ]}
                  lang={lang}
                />

                {/* 4d. Needs right now */}
                <InfoSection
                  title={`❤️ ${text.needsNow}`}
                  entries={[
                    [text.waterNeed,    result.needs?.water],
                    [text.sunNeed,      result.needs?.sunlight],
                    [text.lightAdequacy,result.needs?.lightAdequacy],
                    [text.fertilizerNeed,result.needs?.fertilizer],
                    [text.soilNeed,     result.needs?.soil],
                    [text.potNeed,      result.needs?.largerPot],
                    [text.cleanLeaves,  result.needs?.leafCleaning],
                  ]}
                  lang={lang}
                />

                {/* 4e. Care grid */}
                <CareSection result={result} lang={lang} text={text} />

                {/* 4f. Growth guide */}
                <InfoSection
                  title={`🪴 ${text.growthGuide}`}
                  entries={[
                    [text.watering,    result.growthGuide?.watering],
                    [text.light,       result.growthGuide?.light],
                    [text.temperature, result.growthGuide?.temperature],
                    [text.soil,        result.growthGuide?.soil],
                    [text.fertilizer,  result.growthGuide?.fertilizer],
                    [text.propagation, result.growthGuide?.propagation],
                  ]}
                  lang={lang}
                />

                {/* 4g. Recovery plan */}
                <RecoverySection result={result} lang={lang} text={text} />

                {/* 4h. Personal care plan */}
                <InfoSection
                  title={`📅 ${text.personalPlan}`}
                  entries={[
                    [text.today,      result.personalPlan?.today],
                    [text.tomorrow,   result.personalPlan?.tomorrow],
                    [text.thisWeek,   result.personalPlan?.thisWeek],
                    [text.watering,   result.personalPlan?.watering],
                    [text.fertilizer, result.personalPlan?.fertilizer],
                    [text.recheck,    result.personalPlan?.recheck],
                  ]}
                  lang={lang}
                />

                {/* 4i. Follow-up questions */}
                <FollowUpSection result={result} lang={lang} text={text} />

                {/* 4j. AI chat */}
                <ChatSection
                  visibleChat={visibleChat}
                  asking={asking}
                  question={question}
                  onQuestionChange={(e) => setQuestion(e.target.value)}
                  onSubmit={ask}
                  text={text}
                />
              </>
            )}
          </div>
        </section>

        {/* ── Camera modal ── */}
        {cameraOpen && (
          <div
            className="scan-camera-backdrop"
            role="presentation"
            onClick={(e) => { if (e.target === e.currentTarget) closeCamera() }}
          >
            <section
              className="scan-camera-dialog"
              role="dialog"
              aria-modal="true"
              aria-label={text.camera}
            >
              <header>
                <h2>{text.cameraPermission}</h2>
                <button type="button" onClick={closeCamera} aria-label={text.cancel}>
                  <X size={21} />
                </button>
              </header>
              <video ref={videoRef} className="scan-camera-video" autoPlay playsInline muted />
              <footer>
                <button type="button" className="button scan-secondary" onClick={closeCamera}>
                  {text.cancel}
                </button>
                <button type="button" className="button primary" onClick={capturePhoto}>
                  <Camera size={18} /> {text.capture}
                </button>
              </footer>
            </section>
          </div>
        )}

        {/* ── Saved toast ── */}
        {saved && (
          <p className="scan-saved-note" role="status">
            <Check size={16} /> {text.savedNotice}
          </p>
        )}
      </div>
    </main>
  )
}
