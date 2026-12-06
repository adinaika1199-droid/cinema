import { useRef, useState, useEffect } from 'react'
import { Heart, MessageCircle, Plus, Send, Sparkles, X } from 'lucide-react'
import { samplePosts } from '../data/communitySample'
import { useTranslation } from 'react-i18next'
import { loadPersistent, savePersistent, onPersistentChange } from '../utils/persistence'

const POSTS_KEY = 'my-garden-community-posts'

function loadPosts() {
  const saved = loadPersistent(POSTS_KEY, null)
  if (!Array.isArray(saved)) return samplePosts
  return saved.map((post) => post.id === 'sample-1'
    ? { ...post, author: 'Мурат М.', avatar: 'ММ' }
    : post)
}

export default function Community() {
  const { t, i18n } = useTranslation()
  const fileInputRef = useRef(null)
  const [posts, setPosts] = useState(loadPosts)
  const [composerOpen, setComposerOpen] = useState(false)
  const [draft, setDraft] = useState({ species: '', category: 'Суроо/Кеңеш', caption: '', image: null })
  const [commentDraft, setCommentDraft] = useState({})
  const [aiAnswers, setAiAnswers] = useState({})
  const [aiLoading, setAiLoading] = useState({})
  const [openComments, setOpenComments] = useState({})
  const [openAnswers, setOpenAnswers] = useState({})

  useEffect(() => {
    const unsubscribe = onPersistentChange(POSTS_KEY, (next) => {
      setPosts(next)
    })
    return () => { unsubscribe() }
  }, [])

  const savePosts = (next) => { setPosts(next); savePersistent(POSTS_KEY, next) }

  // "Жаңы пост кошуу" → файл тандоо ачылат
  const handleNewPost = () => {
    setDraft({ species: '', category: 'Суроо/Кеңеш', caption: '', image: null })
    fileInputRef.current?.click()
  }

  const closeComposer = () => {
    setComposerOpen(false)
    setDraft({ species: '', category: 'Суроо/Кеңеш', caption: '', image: null })
  }

  const handleFile = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { alert(t('communityFeed.imageOnly')); return }
    if (file.size > 5 * 1024 * 1024) { alert(t('communityFeed.imageTooLarge')); return }
    const reader = new FileReader()
    reader.onload = () => {
      setDraft((d) => ({ ...d, image: String(reader.result) }))
      setComposerOpen(true)  // сүрөт жүктөлгөндөн кийин форма ачылат
    }
    reader.readAsDataURL(file)
  }

  const toggleLike = (id) => savePosts(posts.map((post) => post.id === id
    ? { ...post, liked: !post.liked, likes: Math.max(0, post.likes + (post.liked ? -1 : 1)) }
    : post))

  const addComment = (event, postId) => {
    event.preventDefault()
    const text = String(commentDraft[postId] || '').trim()
    if (!text) return
    savePosts(posts.map((post) => post.id === postId
      ? { ...post, comments: [...(post.comments || []), { id: crypto.randomUUID(), author: t('communityFeed.you'), text }] }
      : post))
    setCommentDraft((c) => ({ ...c, [postId]: '' }))
  }

  const createPost = (event) => {
    event.preventDefault()
    if (!draft.image) { alert(t('communityFeed.selectImage')); return }
    if (!draft.caption.trim()) return
    const post = {
      id: crypto.randomUUID(),
      author: t('communityFeed.you'),
      avatar: 'С',
      date: new Date().toISOString(),
      species: draft.species.trim() || t('communityFeed.unspecified'),
      category: draft.category,
      caption: draft.caption.trim(),
      image: draft.image,
      liked: false,
      likes: 0,
      comments: [],
    }
    savePosts([post, ...posts])
    closeComposer()
  }

  const askAI = async (post) => {
    setAiLoading((c) => ({ ...c, [post.id]: true }))
    try {
      const response = await fetch('/api/plant/ask', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: `Коомчулук постун талда. Өсүмдүк: ${post.species}. Суроо: ${post.caption}. Практикалык кам көрүү кеңеши бер.`,
          language: i18n.resolvedLanguage || 'ky',
          plant: { scientificName: post.species, names: { ky: post.species, ru: post.species, en: post.species } },
          history: [],
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || t('communityFeed.aiError'))
      const answer = String(data.answer || '').trim()
      if (!answer) throw new Error(t('communityFeed.aiEmpty'))
      setAiAnswers((c) => ({ ...c, [post.id]: answer }))
    } catch (error) {
      setAiAnswers((c) => ({ ...c, [post.id]: `Ката: ${error instanceof TypeError ? t('communityFeed.serverError') : error.message}` }))
    } finally { setAiLoading((c) => ({ ...c, [post.id]: false })) }
  }

  const draftCategoryLabel = (value) => {
    if (value === 'Ийгилик/Түшүм' || value === 'Успех/Урожай' || value === 'Success/Harvest') return t('community.successHarvest')
    if (value === 'Бөлмө гүлдөрү' || value === 'Комнатные цветы' || value === 'Indoor flowers') return t('community.indoorFlowers')
    return t('community.questionTip')
  }

  const getPostDisplay = (post) => {
    const lang = i18n.resolvedLanguage || 'ky'
    if (post.id === 'sample-1') {
      return {
        ...post,
        species: lang === 'ru' ? 'Хавортия (Монстера)' : lang === 'en' ? 'Haworthia (Monstera)' : 'Морхорт (Монстера)',
        category: lang === 'ru' ? 'Вопрос/Совет' : lang === 'en' ? 'Question/Tip' : 'Суроо/Кеңеш',
        caption: lang === 'ru' ? 'Кончики листьев желтеют. Кроме света и полива, что еще можно сделать?' : lang === 'en' ? 'The leaf tips are turning yellow. Besides light and watering, what else can I do?' : 'Жалбырагынын учтары саргайып жатат. Жарыктан жана сугаруудан башка эмне кылсам болот?',
        comments: post.comments?.map((comment) => ({ ...comment, text: lang === 'ru' ? 'Поливайте, когда верхний слой почвы высохнет, и следите за тем, чтобы вода не оставалась в поддоне.' : lang === 'en' ? 'Water when the topsoil dries and make sure water does not collect in the saucer.' : 'Жердин үстү кургаганда сугарып, түбүнөн суу чогулбагандай кылып коюңуз.' })),
      }
    }
    if (post.id === 'sample-2') {
      return {
        ...post,
        species: lang === 'ru' ? 'Бакла помидора' : lang === 'en' ? 'Garden tomato' : 'Бакча помидору',
        category: lang === 'ru' ? 'Успех/Урожай' : lang === 'en' ? 'Success/Harvest' : 'Ийгилик/Түшүм',
        caption: lang === 'ru' ? 'В этом году урожай помидоров получился очень хорошим. Показываю первую собранную корзину!' : lang === 'en' ? 'The tomato harvest was excellent this year. Here is the first basket I picked!' : 'Бул жылы помидор түшүмү абдан жакшы болду! Биринчи жыйган себетти көрсөтөм.',
      }
    }
    if (post.id === 'sample-3') {
      return {
        ...post,
        species: lang === 'ru' ? 'Комнатный цветок' : lang === 'en' ? 'Indoor flower' : 'Чатыр гүлү',
        category: lang === 'ru' ? 'Комнатные растения' : lang === 'en' ? 'Indoor plants' : 'Бөлмө гүлдөрү',
        caption: lang === 'ru' ? 'Я вижу первые цветки. Сколько часов света нужно в день?' : lang === 'en' ? 'I am seeing the first flowers. How many hours of light does it need each day?' : 'Алгачкы гүлдөөнү көрүп жатам. Айдын канча саат жарыгы керек болот?',
      }
    }
    return post
  }

  return (
    <main className="page-section community-page">
      <div className="container community-container">

        {/* Hidden file input – "Жаңы пост кошуу" баскычы ушуну триггер кылат */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = '' }}
        />

        {/* ── Header ── */}
        <div className="community-feed-head">
          <div>
            <span className="kicker">{t('communityFeed.brandCommunity')}</span>
            <h1 className="community-title">{t('communityFeed.title')}</h1>
          </div>
          <button type="button" className="button primary community-create" onClick={handleNewPost}>
            <Plus size={18}/> {t('communityFeed.newPost')}
          </button>
        </div>

        {/* ── Feed ── */}
        <div className="community-feed">
          {posts.map((post) => {
            const displayPost = getPostDisplay(post)
            return (
              <article className="community-post" key={post.id}>
                <header className="community-post-head">
                  <div className="community-avatar">{displayPost.avatar}</div>
                  <div><strong>{displayPost.author}</strong><span>#{displayPost.species}</span></div>
                  <span className="community-category">{displayPost.category}</span>
                </header>
                <img className="community-post-image" src={displayPost.image} alt={displayPost.species}/>
                <div className="community-post-actions">
                  <button type="button" className={displayPost.liked ? 'liked' : ''} onClick={() => toggleLike(displayPost.id)} aria-label={t('communityFeed.liked')}>
                    <Heart size={22} fill={displayPost.liked ? 'currentColor' : 'none'}/><span>{displayPost.likes}</span>
                  </button>
                  <button type="button" aria-expanded={Boolean(openComments[displayPost.id])} onClick={() => setOpenComments((c) => ({ ...c, [displayPost.id]: !c[displayPost.id] }))}>
                    <MessageCircle size={22}/><span>{displayPost.comments?.length || 0}</span>
                  </button>
                </div>
                <div className="community-post-copy"><strong>{displayPost.author}</strong> {displayPost.caption}</div>
                {openComments[displayPost.id] && (
                  <div className="community-comments-panel">
                    <div className="community-comments">
                      {(displayPost.comments || []).length > 0
                        ? displayPost.comments.map((c) => <p key={c.id}><strong>{c.author}</strong> {c.text}</p>)
                        : <p className="community-comments-empty">{t('community.noComments')}</p>}
                    </div>
                    <form className="community-comment-form" onSubmit={(e) => addComment(e, displayPost.id)}>
                      <input value={commentDraft[displayPost.id] || ''} onChange={(e) => setCommentDraft((c) => ({ ...c, [displayPost.id]: e.target.value }))} placeholder={t('community.writeCommentOrAdvice')}/>
                      <button type="submit" aria-label={t('community.send')}><Send size={18}/></button>
                    </form>
                  </div>
                )}
                <button type="button" className="community-ai-button"
                  onClick={async () => { if (!aiAnswers[displayPost.id]) await askAI(displayPost); setOpenAnswers((c) => ({ ...c, [displayPost.id]: !c[displayPost.id] })) }}
                  disabled={aiLoading[displayPost.id]}>
                  <Sparkles size={16}/>
                  {aiLoading[displayPost.id] ? t('community.aiThinking') : openAnswers[displayPost.id] ? t('community.hideAIResponse') : t('community.askAIForAdvice')}
                </button>
                {openAnswers[displayPost.id] && aiAnswers[displayPost.id] && (
                  <div className="community-ai-answer">
                    <strong><Sparkles size={14}/> {t('community.aiAgronomist')}</strong>
                    <p>{aiAnswers[displayPost.id]}</p>
                  </div>
                )}
              </article>
            )
          })}
        </div>

        {/* ── Compose modal ── */}
        {composerOpen && (
          <div className="community-modal-backdrop" role="presentation"
            onMouseDown={(e) => { if (e.target === e.currentTarget) closeComposer() }}>
            <form className="community-modal community-compose-modal" onSubmit={createPost}>

              <header>
                <div>
                  <span className="kicker">{t('community.newPost')}</span>
                  <h2>{t('community.shareYourPlant')}</h2>
                </div>
                <button type="button" onClick={closeComposer} aria-label={t('community.close')}><X size={18}/></button>
              </header>

              {/* Сүрөт preview */}
              {draft.image ? (
                <div className="compose-preview-wrap">
                  <img className="compose-preview-img" src={draft.image} alt="Preview"/>
                  <button type="button" className="compose-preview-remove"
                    onClick={() => setDraft((d) => ({ ...d, image: null }))} aria-label={t('community.remove')}><X size={16}/></button>
                  <button type="button" className="compose-preview-change"
                    onClick={() => fileInputRef.current?.click()}>{t('community.changePhoto')}</button>
                </div>
              ) : null}

              <label>
                {t('community.plantSpecies')}
                <input value={draft.species} onChange={(e) => setDraft((d) => ({ ...d, species: e.target.value }))} placeholder={t('community.exampleMonstera')}/>
              </label>

              <label>
                {t('community.category')}
                <select value={draft.category} onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}>
                  <option>{t('community.questionTip')}</option>
                  <option>{t('community.successHarvest')}</option>
                  <option>{t('community.indoorFlowers')}</option>
                </select>
              </label>

              <label>
                {t('community.caption')}
                <textarea value={draft.caption} onChange={(e) => setDraft((d) => ({ ...d, caption: e.target.value }))} placeholder={t('community.plantCareQuestion')} required/>
              </label>

              <footer>
                <button type="button" className="community-cancel" onClick={closeComposer}>{t('community.cancelPost')}</button>
                <button type="submit" className="button primary" disabled={!draft.image}>{t('community.addToPosts')}</button>
              </footer>

            </form>
          </div>
        )}

      </div>
    </main>
  )
}
