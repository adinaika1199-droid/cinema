import { useEffect, useState } from 'react'
import { Bot, Settings, Send, X, Eye, EyeOff } from 'lucide-react'

const SETTINGS_KEY = 'green-world-ai-settings'

function loadSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') } catch { return {} }
}

function providerError(status, message) {
  if (status === 401 || status === 403) return 'API ачкычы жараксыз же мүмкүнчүлүгү жок. Жаңы ачкыч түзүп, модельге уруксаты бар экенин текшериңиз.'
  if (status === 429) return 'Сурам чеги же квота бүттү. Аккаунттагы лимитти жана төлөм планын текшерип, кийин кайра аракет кылыңыз.'
  if (status === 400) return `Сурам кабыл алынбады: ${message || 'модельдин же сурамдын форматын текшеріңіз.'}`
  if (status >= 500) return 'AI кызматы убактылуу иштебей жатат. Бир аздан кийин кайра аракет кылыңыз.'
  return message || 'Сурам аткарылбай калды.'
}

export default function AiCareAssistant({ plants = [] }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settings, setSettings] = useState(loadSettings)
  const [draft, setDraft] = useState(loadSettings)
  const [showOpenAI, setShowOpenAI] = useState(false)
  const [showGemini, setShowGemini] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => setDraft(settings), [settings])

  const saveSettings = (event) => {
    event.preventDefault()
    const safe = {
      provider: draft.provider === 'gemini' ? 'gemini' : 'openai',
      openaiKey: String(draft.openaiKey || '').trim(),
      geminiKey: String(draft.geminiKey || '').trim(),
    }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(safe))
    setSettings(safe)
    setSettingsOpen(false)
    setError('')
  }

  const ask = async (event) => {
    event.preventDefault()
    const prompt = question.trim()
    if (!prompt) return
    setError('')

    setLoading(true)
    setMessages((current) => [...current, { role: 'user', text: prompt }])
    setQuestion('')

    try {
      const context = plants.map((plant) => {
        const history = (plant.history || []).slice(-12).map((entry) => `${entry.title}: ${entry.date}${entry.height ? `, ${entry.height} см, ${entry.stage || ''}` : ''}${entry.note ? `, ${entry.note}` : ''}`).join('; ')
        return `${plant.name} (${plant.category || 'Бөлмө гүлү'}, ${plant.growthStage || 'Үрөн'}), ар ${plant.wateringFrequency || 7} күндө сугаруу, тарых: ${history || 'жазуу жок'}`
      }).join('\n')
      const response = await fetch('/api/plant/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: prompt,
          language: 'ky',
          plant: { scientificName: 'Green World plant care', names: { ky: 'Өсүмдүк кам көрүү', ru: 'Уход за растением', en: 'Plant care' } },
          history: [...messages, { role: 'user', text: prompt }].slice(-8),
          context,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || providerError(response.status, data.message))
      const answer = String(data.answer || '').trim()
      if (!answer) throw new Error('AI бош жообу кайтарды. Кайра аракет кылыңыз.')
      setMessages((current) => [...current, { role: 'assistant', text: answer }])
    } catch (caught) {
      const message = caught instanceof TypeError
        ? 'Интернет же CORS туташуу катасы. Байланышты, VPN жана провайдердин браузер уруксатын текшеріңіз.'
        : caught.message
      setError(message)
      setMessages((current) => [...current, { role: 'assistant', text: `Ката: ${message}` }])
    } finally {
      setLoading(false)
    }
  }

  return <section className="ai-assistant-card">
    <div className="ai-assistant-heading"><div><span className="kicker">Жеке агроном-кеңешчи</span><h2><Bot size={20}/> AI Агроном</h2></div>
      <button type="button" className="ai-settings-button" onClick={() => setSettingsOpen(true)}><Settings size={16}/> Жөндөөлөр</button>
    </div>
    {error && <div className="ai-assistant-error" role="alert">{error}</div>}
    <div className="ai-chat-list" aria-live="polite">
      {messages.length === 0 && <p className="ai-chat-empty">Сугаруу, жарык, жер, зыянкечтер же сакталган өсүмдүктөрүңүз жөнүндө сураңыз.</p>}
      {messages.map((message, index) => <div className={`ai-chat-message ${message.role}`} key={index}>{message.text}</div>)}
      {loading && <div className="ai-chat-message assistant">Ойлонуп жатат…</div>}
    </div>
    <form className="ai-chat-form" onSubmit={ask}><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Сураныч, өсүмдүктүн кам көрүү сунушун жазыңыз…" /><button type="submit" disabled={loading} aria-label="Жөнөтүү"><Send size={18}/></button></form>

    {settingsOpen && <div className="ai-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false) }}>
      <form className="ai-modal" onSubmit={(event) => { event.preventDefault(); saveSettings(event) }}>
        <header><div><span className="kicker">AI провайдери</span><h2>Жөндөөлөр</h2></div><button type="button" onClick={() => setSettingsOpen(false)} aria-label="Жабуу"><X size={18}/></button></header>
        <label className="ai-field">Провайдер<select value={draft.provider || 'gemini'} onChange={(event) => setDraft((current) => ({ ...current, provider: event.target.value }))}><option value="gemini">Google Gemini — gemini-2.5-flash</option><option value="openai">OpenAI — gpt-4o-mini</option></select></label>
        <label className="ai-field">OpenAI API ачкычы<div className="ai-secret"><input type={showOpenAI ? 'text' : 'password'} value={draft.openaiKey || ''} onChange={(event) => setDraft((current) => ({ ...current, openaiKey: event.target.value }))} placeholder="sk-…" /><button type="button" onClick={() => setShowOpenAI((visible) => !visible)}>{showOpenAI ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></label>
        <label className="ai-field">Google Gemini API ачкычы<div className="ai-secret"><input type={showGemini ? 'text' : 'password'} value={draft.geminiKey || ''} onChange={(event) => setDraft((current) => ({ ...current, geminiKey: event.target.value }))} placeholder="AIza…" /><button type="button" onClick={() => setShowGemini((visible) => !visible)}>{showGemini ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></label>
        <p className="ai-key-warning">Aчкычыңыз бул браузердин localStorage'инде сакталат. Чектелген уруксаты бар ачкычты колдонуңуз жана аны башкаларга бербеңиз.</p>
        <footer><button type="button" className="ai-cancel" onClick={() => setSettingsOpen(false)}>Жокко чыгаруу</button><button type="submit" className="ai-save">Жөндөөлөрдү сактоо</button></footer>
      </form>
    </div>}
  </section>
}