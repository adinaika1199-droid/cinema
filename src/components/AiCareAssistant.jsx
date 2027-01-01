import { useEffect, useState } from 'react'
import { Bot, Settings, Send, X } from 'lucide-react'
import { requestAiJson } from '../services/aiApi'

export default function AiCareAssistant({ plants = [] }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // Clean up legacy browser-stored AI API keys on mount
    const cleanUpApiKeys = () => {
      try { localStorage.removeItem('green-world-ai-settings') } catch { /* ignore */ }
    }

    cleanUpApiKeys()
  }, [])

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
      const data = await requestAiJson('/api/plant/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: prompt,
          language: 'ky',
          plant: { scientificName: 'Green World plant care', names: { ky: 'Өсімдүк кам көрүү', ru: 'Уход за растением', en: 'Plant care' } },
          history: [...messages, { role: 'user', text: prompt }].slice(-8),
          context,
        }),
      })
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
      <form className="ai-modal" onSubmit={() => setSettingsOpen(false)}>
        <header><div><span className="kicker">AI провайдери</span><h2>Жөндөөлөр</h2></div><button type="button" onClick={() => setSettingsOpen(false)} aria-label="Жабуу"><X size={18}/></button></header>
        <label className="ai-field">AI провайдери<input value="Google Gemini (серверде жөндөлгөн)" readOnly /></label>
        <p className="ai-key-warning">API ачкычы серверде коопсуз сакталат. Браузерге ачкыч киргизилбейт.</p>
        <footer><button type="button" className="ai-cancel" onClick={() => setSettingsOpen(false)}>Жокко чыгаруу</button><button type="submit" className="ai-save">Жабуу</button></footer>
      </form>
    </div>}
  </section>
}
