import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Bot, Leaf, MessageCircle, Plus, Send, Sparkles, Trash2, Languages } from 'lucide-react'
import { getAiErrorKind, requestAiJson } from '../services/aiApi'
import './AIChat.css'

const HISTORY_KEY = 'green-world-ai-chat-history'
const PLANT_CONTEXT_KEY = 'green-world-ai-chat-plant-context'
const COPY = {
  ru: {
    title: 'AI помощник по растениям', subtitle: 'Ваш личный ботаник всегда на связи', online: 'Онлайн · готов помочь',
    greeting: 'Привет! Я ваш AI помощник по растениям. Расскажите, какое у вас растение и что вас беспокоит — помогу с уходом, поливом, освещением и другими вопросами.',
    welcomeTitle: 'О чём поговорим?', welcome: 'Спросите о любом растении — от первых ростков до сложных случаев ухода.',
    placeholder: 'Напишите вопрос о растении…', send: 'Отправить', typing: 'AI печатает…', new: 'Новый диалог', clear: 'Очистить историю', home: 'На главную',
    error: 'Не удалось получить ответ. Проверьте подключение и попробуйте ещё раз.',
    providerError: 'AI-сервис временно не ответил. Попробуйте ещё раз чуть позже.',
    timeout: 'AI-сервер не ответил вовремя. Запрос остановлен; попробуйте ещё раз.',
    configured: 'AI сейчас недоступен: серверный API-ключ не настроен.',
    suggestions: ['Почему желтеют листья?', 'Как понять, что пора поливать?', 'Какое освещение подойдёт монстере?'],
    langSwitchNotice: 'Язык изменён. Новые ответы придут на русском. Начните новый диалог, чтобы перевести всё.',
    newDialogHint: 'Новый диалог',
  },
  ky: {
    title: 'Өсүмдүктөр боюнча AI жардамчы', subtitle: 'Жеке ботанигиңиз дайыма жаныңызда', online: 'Онлайн · жардам берүүгө даяр',
    greeting: 'Саламатсызбы! Мен өсүмдүктөр боюнча AI жардамчыңызмын. Өсүмдүгүңүз жөнүндө айтып бериңиз — кам көрүү, сугаруу, жарык жана башка суроолорго жардам берем.',
    welcomeTitle: 'Эмне жөнүндө сүйлөшөбүз?', welcome: 'Каалаган өсүмдүк жөнүндө сураңыз — жаңы көчөттөн тартып кам көрүүнүн татаал учурларына чейин.',
    placeholder: 'Өсүмдүк тууралуу суроо жазыңыз…', send: 'Жөнөтүү', typing: 'AI жооп жазууда…', new: 'Жаңы маек', clear: 'Тарыхты тазалоо', home: 'Башкы бетке',
    error: 'Жооп алуу мүмкүн болгон жок. Байланышты текшерип, кайра аракет кылыңыз.',
    providerError: 'AI кызматы убактылуу жооп берген жок. Бир аздан кийин кайра аракет кылыңыз.',
    timeout: 'AI сервер өз убагында жооп берген жок. Суроо токтотулду; кайра аракет кылыңыз.',
    configured: 'AI азыр жеткиликсиз: сервердин API ачкычы жөндөлгөн эмес.',
    suggestions: ['Жалбырактар эмнеге саргаят?', 'Качан сугаруу керек экенин кантип билем?', 'Монстерага кандай жарык керек?'],
    langSwitchNotice: 'Тил өзгөртүлдү. Жаңы жооптор кыргызча келет. Баарын которуу үчүн жаңы маек баштаңыз.',
    newDialogHint: 'Жаңы маек',
  },
  en: {
    title: 'AI plant care assistant', subtitle: 'Your personal botanist, always here', online: 'Online · ready to help',
    greeting: "Hello! I'm your AI plant assistant. Tell me about your plant and what you've noticed — I can help with care, watering, lighting, and more.",
    welcomeTitle: 'What can I help with?', welcome: 'Ask about any plant, from new seedlings to tricky care questions.',
    placeholder: 'Ask a question about your plant…', send: 'Send', typing: 'AI is typing…', new: 'New conversation', clear: 'Clear history', home: 'Back home',
    error: "I couldn't get a response. Check your connection and try again.",
    providerError: 'The AI service did not respond. Please try again shortly.',
    timeout: 'The AI server did not respond in time. The request was stopped; please try again.',
    configured: 'AI is unavailable because a server API key is not configured.',
    suggestions: ['Why are my leaves turning yellow?', 'How do I know when to water?', 'What light does a monstera need?'],
    langSwitchNotice: 'Language changed. New replies will be in English. Start a new conversation to translate everything.',
    newDialogHint: 'New conversation',
  },
}
const API_ERRORS = {
  ru: { invalidKey: 'Ключ AI API недействителен или не разрешён.', rateLimited: 'Достигнут лимит AI. Попробуйте позже.', serverUnavailable: 'Не удалось подключиться к серверу AI. Проверьте backend и соединение.' },
  ky: { invalidKey: 'AI API ачкычы жараксыз же уруксат берилген эмес.', rateLimited: 'AI суроо чеги же квотасы бүттү. Кийинчерээк аракет кылыңыз.', serverUnavailable: 'AI серверине туташуу мүмкүн эмес. Backend жана интернет байланышын текшериңиз.' },
  en: { invalidKey: 'The AI API key is invalid or not authorized.', rateLimited: 'The AI request limit was reached. Try again later.', serverUnavailable: 'Could not reach the AI server. Check the backend and network connection.' },
}

/* ── Lightweight Markdown renderer (no extra dependencies) ──────────────── */
function renderMarkdown(text) {
  if (!text) return []
  // Split into lines, process each
  const lines = text.split('\n')
  const result = []
  let key = 0

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]

    // Blank line → spacer
    if (!raw.trim()) { result.push(<div key={key++} style={{ height: 6 }} />); continue }

    // Heading ## or ###
    if (/^#{2,3}\s/.test(raw)) {
      const content = raw.replace(/^#{2,3}\s/, '')
      result.push(<p key={key++} style={{ fontWeight: 700, marginBottom: 4, color: 'inherit' }}>{inlineFormat(content)}</p>)
      continue
    }

    // Bullet list item
    if (/^[-*•]\s/.test(raw)) {
      result.push(
        <div key={key++} style={{ display: 'flex', gap: 8, marginBottom: 3 }}>
          <span style={{ opacity: 0.6, flexShrink: 0 }}>•</span>
          <span>{inlineFormat(raw.replace(/^[-*•]\s/, ''))}</span>
        </div>
      )
      continue
    }

    // Numbered list
    if (/^\d+\.\s/.test(raw)) {
      const num = raw.match(/^(\d+)\./)[1]
      result.push(
        <div key={key++} style={{ display: 'flex', gap: 8, marginBottom: 3 }}>
          <span style={{ opacity: 0.6, flexShrink: 0, minWidth: 18 }}>{num}.</span>
          <span>{inlineFormat(raw.replace(/^\d+\.\s/, ''))}</span>
        </div>
      )
      continue
    }

    // Normal paragraph
    result.push(<p key={key++} style={{ margin: '0 0 6px' }}>{inlineFormat(raw)}</p>)
  }
  return result
}

function inlineFormat(text) {
  // bold **text** → <strong>
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    return part
  })
}

function loadHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(data)
      ? data.filter((item) => ['user', 'assistant'].includes(item.role) && typeof item.text === 'string')
      : []
  } catch { return [] }
}

function loadPlantContext() {
  try { return JSON.parse(localStorage.getItem(PLANT_CONTEXT_KEY) || 'null') } catch { return null }
}

export default function AIChat() {
  const { i18n } = useTranslation()
  const location = useLocation()

  const lang = ['ky', 'ru', 'en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const copy = useMemo(() => ({ ...COPY[lang], ...API_ERRORS[lang] }), [lang])

  const [messages, setMessages] = useState(loadHistory)
  const [activePlant, setActivePlant] = useState(loadPlantContext)
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Track whether the language changed AFTER some messages were sent
  const [langChanged, setLangChanged] = useState(false)
  const prevLangRef = useRef(lang)

  const endRef = useRef(null)
  const inputRef = useRef(null)
  const handledHandoffRef = useRef('')
  const langRef = useRef(lang)
  const requestControllerRef = useRef(null)
  useEffect(() => { langRef.current = lang }, [lang])

  // Detect language switch while conversation is active
  useEffect(() => {
    if (prevLangRef.current !== lang && messages.length > 0) {
      setLangChanged(true)
    }
    prevLangRef.current = lang
  }, [lang, messages.length])

  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-100))) } catch { /* ignore */ }
  }, [messages])
  useEffect(() => {
    try {
      if (activePlant) localStorage.setItem(PLANT_CONTEXT_KEY, JSON.stringify(activePlant))
      else localStorage.removeItem(PLANT_CONTEXT_KEY)
    } catch { /* ignore */ }
  }, [activePlant])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, loading])

  // Warm up Render API server on mount
  useEffect(() => {
    fetch('/api/health', { method: 'GET', signal: AbortSignal.timeout(60_000) })
      .catch(() => { /* silent warm-up */ })
  }, [])

  const startNew = () => {
    requestControllerRef.current?.abort()
    requestControllerRef.current = null
    setLoading(false)
    setMessages([])
    setActivePlant(null)
    setError('')
    setQuestion('')
    setLangChanged(false)
    inputRef.current?.focus()
  }

  useEffect(() => () => {
    requestControllerRef.current?.abort()
    requestControllerRef.current = null
  }, [])

  const ask = useCallback(async (event, suggestedQuestion, plantOverride) => {
    event?.preventDefault()
    const prompt = (suggestedQuestion || question).trim()
    if (!prompt || requestControllerRef.current) return
    const currentLang = langRef.current
    const nextMessages = [...messages, { role: 'user', text: prompt, lang: currentLang }]
    setMessages(nextMessages)
    setQuestion('')
    setError('')
    setLangChanged(false)
    setLoading(true)
    const controller = new AbortController()
    requestControllerRef.current = controller
    try {
      const data = await requestAiJson('/api/plant/ask', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          question: prompt,
          language: currentLang,
          plant: plantOverride || activePlant || undefined,
          history: nextMessages.slice(-20),
        }),
      })
      if (typeof data.answer !== 'string' || !data.answer.trim()) {
        const responseError = new Error(copy.error)
        responseError.code = 'AI_PROVIDER'
        throw responseError
      }
      if (requestControllerRef.current !== controller) return
      setMessages((current) => [...current, { role: 'assistant', text: data.answer.trim(), lang: currentLang }])
    } catch (caught) {
      if (controller.signal.aborted || requestControllerRef.current !== controller) return
      const kind = getAiErrorKind(caught)
      setError(
        kind === 'AI_NOT_CONFIGURED' ? copy.configured
        : kind === 'AI_AUTH'         ? copy.invalidKey
        : kind === 'AI_RATE_LIMIT'   ? copy.rateLimited
        : kind === 'API_TIMEOUT' ? copy.timeout
        : kind === 'API_UNAVAILABLE' ? copy.serverUnavailable
        : kind === 'AI_PROVIDER' ? copy.providerError
        : copy.error
      )
    } finally {
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null
        setLoading(false)
        inputRef.current?.focus()
      }
    }
  }, [activePlant, copy, messages, question])

  const askRef = useRef(ask)
  useEffect(() => { askRef.current = ask }, [ask])
  useEffect(() => {
    const handoff = location.state?.plantChatHandoff
    if (!handoff?.id || handledHandoffRef.current === handoff.id) return
    handledHandoffRef.current = handoff.id
    if (typeof handoff.question === 'string' && handoff.question.trim()) {
      queueMicrotask(() => { void askRef.current(undefined, handoff.question.trim(), handoff.plant) })
    }
  }, [location.key, location.state])

  return <main className="gw-chat-page">
    <section className="gw-chat-shell" aria-label={copy.title}>
      <header className="gw-chat-header">
        <div className="gw-chat-brand">
          <div className="gw-chat-avatar"><Leaf size={24} /></div>
          <div><h1>{copy.title}</h1><span className="gw-chat-status"><i />{copy.online}</span></div>
        </div>
        <div className="gw-chat-actions">
          <button type="button" onClick={startNew} title={copy.new} aria-label={copy.new}><Plus size={18} /><span>{copy.new}</span></button>
          {messages.length > 0 && <button type="button" onClick={startNew} title={copy.clear} aria-label={copy.clear} className="gw-chat-clear"><Trash2 size={18} /></button>}
          <Link to="/" className="gw-chat-home"><ArrowLeft size={17} /><span>{copy.home}</span></Link>
        </div>
      </header>

      <div className="gw-chat-body" aria-live="polite">
        {messages.length === 0
          ? <div className="gw-chat-welcome">
              <div className="gw-chat-welcome-icon"><Sparkles size={25} /></div>
              <h2>{copy.welcomeTitle}</h2><p>{copy.welcome}</p>
              <p className="gw-chat-welcome-greeting">{copy.greeting}</p>
              <div className="gw-chat-suggestions">
                {copy.suggestions.map((suggestion) => (
                  <button type="button" key={suggestion} onClick={(event) => ask(event, suggestion)}>
                    {suggestion}<MessageCircle size={15} />
                  </button>
                ))}
              </div>
            </div>
          : <div className="gw-chat-thread">
              <div className="gw-chat-greeting">
                <div className="gw-chat-mini-avatar"><Bot size={17} /></div>
                <div><strong>GREEN WORLD AI</strong><p>{copy.greeting}</p></div>
              </div>

              {messages.map((message, index) => (
                <article className={`gw-chat-message ${message.role}`} key={`${index}-${message.role}`}>
                  {message.role === 'assistant' && <div className="gw-chat-mini-avatar"><Leaf size={17} /></div>}
                  <div className="gw-chat-bubble">
                    {message.role === 'assistant'
                      ? renderMarkdown(message.text)
                      : message.text}
                  </div>
                </article>
              ))}

              {/* Language-switch notice banner */}
              {langChanged && (
                <div className="gw-chat-lang-notice" role="status">
                  <Languages size={15} />
                  <span>{copy.langSwitchNotice}</span>
                  <button type="button" onClick={startNew}>{copy.newDialogHint}</button>
                </div>
              )}

              {loading && (
                <div className="gw-chat-message assistant">
                  <div className="gw-chat-mini-avatar"><Leaf size={17} /></div>
                  <div className="gw-chat-bubble gw-chat-typing"><span /><span /><span />{copy.typing}</div>
                </div>
              )}
              <div ref={endRef} />
            </div>
        }
      </div>

      {error && (
        <div className="gw-chat-error" role="alert">
          {error}
          <button type="button" onClick={() => setError('')}>×</button>
        </div>
      )}
      <form className="gw-chat-composer" onSubmit={ask}>
        <textarea
          ref={inputRef}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={copy.placeholder}
          rows={1}
          maxLength={8000}
          disabled={loading}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); ask(event) }
          }}
        />
        <button type="submit" disabled={!question.trim() || loading} aria-label={copy.send} title={copy.send}>
          <Send size={19} />
        </button>
      </form>
      <div className="gw-chat-subtitle"><Bot size={14} />{copy.subtitle}</div>
    </section>
  </main>
}
