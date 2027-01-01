import { useRef, useState, useEffect } from 'react'
import { Heart, MessageCircle, Plus, Send, Sparkles, Trash2, X } from 'lucide-react'
import { samplePosts } from '../data/communitySample'
import { useTranslation } from 'react-i18next'
import { loadPersistent, savePersistent, onPersistentChange } from '../utils/persistence'
import { appendCommunityComment, removeCommunityComment } from '../utils/communityComments'
import { requestAiJson } from '../services/aiApi'
import { auth } from '../services/firebase'
import { onAuthStateChanged } from 'firebase/auth'

const POSTS_KEY = 'my-garden-community-posts'

function createId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function loadPosts() {
  const saved = loadPersistent(POSTS_KEY, null)
  if (!Array.isArray(saved)) return samplePosts
  return saved.map((post) => post.id === 'sample-1'
    ? { ...post, author: 'Мурат М.', avatar: 'ММ' }
    : post)
}

function normalizeLanguage(language) {
  return ['ky', 'ru', 'en'].includes(language) ? language : 'ky'
}

function normalizeSourceLanguage(language) {
  return ['ky', 'ru', 'en'].includes(language) ? language : null
}

function normalizeCategory(category, language) {
  const value = String(category || '').trim()
  const kyrgyz = ['Суроо/Кеңеш', 'Ийгилик/Түшүм', 'Бөлмө гүлдөрү']
  const russian = ['Вопрос/Совет', 'Успех/Урожай', 'Комнатные растения']
  const english = ['Question/Tip', 'Success/Harvest', 'Indoor plants']

  let index = kyrgyz.indexOf(value)
  if (index < 0) index = russian.indexOf(value)
  if (index < 0) index = english.indexOf(value)
  if (index < 0) return value

  if (language === 'ru') return russian[index]
  if (language === 'en') return english[index]
  return kyrgyz[index]
}

export default function Community() {
  const { t, i18n } = useTranslation()
  const fileInputRef = useRef(null)
  const [posts, setPosts] = useState(loadPosts)
  const postsRef = useRef(posts)
  const commentDraftRef = useRef({})
  const [composerOpen, setComposerOpen] = useState(false)
  const [draft, setDraft] = useState(() => ({ species: '', category: t('community.questionTip'), caption: '', image: null }))
  const [commentDraft, setCommentDraft] = useState({})
  const [communityTranslations, setCommunityTranslations] = useState({})
  const [aiAnswers, setAiAnswers] = useState({})
  const [aiLoading, setAiLoading] = useState({})
  const [openComments, setOpenComments] = useState({})
  const [openAnswers, setOpenAnswers] = useState({})
  const [currentUser, setCurrentUser] = useState(() => auth?.currentUser || null)
  const communityTranslationsRef = useRef({})
  const communityTranslationInFlightRef = useRef(new Set())
  const communityTranslationAttemptsRef = useRef(new Map())

  useEffect(() => {
    const unsubscribe = onPersistentChange(POSTS_KEY, (next) => {
      if (!Array.isArray(next)) return
      postsRef.current = next
      setPosts(next)
    })
    return () => { unsubscribe() }
  }, [])

  useEffect(() => {
    const language = normalizeLanguage(i18n.resolvedLanguage || i18n.language)
    const entries = []

    posts.forEach((post) => {
      if (!String(post.id).startsWith('sample-')) {
        if (String(post.species || '').trim()) entries.push({ postId: post.id, field: 'species', sourceLanguage: normalizeSourceLanguage(post.language), text: String(post.species).trim() })
        if (String(post.caption || '').trim()) entries.push({ postId: post.id, field: 'caption', sourceLanguage: normalizeSourceLanguage(post.language), text: String(post.caption).trim() })
      }
      ;(post.comments || []).forEach((comment) => {
        if (comment.id === 's1-c1' || comment.id === 's2-c1') return
        if (String(comment.text || '').trim()) entries.push({ postId: post.id, field: 'comment', commentId: comment.id, sourceLanguage: normalizeSourceLanguage(comment.language), text: String(comment.text).trim() })
      })
    })

    const missing = entries.filter((entry) => {
      const key = `${language}:${entry.postId}:${entry.field}:${entry.commentId || ''}:${entry.text}`
      const attempts = communityTranslationAttemptsRef.current.get(key) || 0
      return attempts < 2 && !communityTranslationsRef.current[key] && !communityTranslationInFlightRef.current.has(key)
    })
    if (!missing.length) return undefined

    missing.forEach((entry) => {
      const key = `${language}:${entry.postId}:${entry.field}:${entry.commentId || ''}:${entry.text}`
      communityTranslationInFlightRef.current.add(key)
      communityTranslationAttemptsRef.current.set(key, (communityTranslationAttemptsRef.current.get(key) || 0) + 1)
    })

    requestAiJson('/api/plant/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ language, texts: missing.map((entry) => entry.text) }),
    }).then((data) => {
      if (!Array.isArray(data.translations) || data.translations.length !== missing.length) throw new Error('Incomplete community translation')
      setCommunityTranslations((current) => {
        const next = { ...current, [language]: { ...(current[language] || {}) } }
        missing.forEach((entry, index) => {
          const translated = String(data.translations[index] || '').trim()
          if (!translated) return
          const key = `${language}:${entry.postId}:${entry.field}:${entry.commentId || ''}:${entry.text}`
          communityTranslationsRef.current[key] = translated

          const postData = { ...(next[language][entry.postId] || { comments: {} }) }
          if (entry.field === 'comment') {
            postData.comments = {
              ...(postData.comments || {}),
              [entry.commentId]: { sourceText: entry.text, translated },
            }
          } else {
            postData[entry.field] = translated
          }
          next[language][entry.postId] = postData
        })
        return next
      })
    }).catch(() => {
      // Keep original text visible; a later language or post change retries naturally.
    }).finally(() => {
      missing.forEach((entry) => {
        const key = `${language}:${entry.postId}:${entry.field}:${entry.commentId || ''}:${entry.text}`
        communityTranslationInFlightRef.current.delete(key)
      })
    })
  }, [i18n.resolvedLanguage, i18n.language, posts])

  useEffect(() => {
    if (!auth) return undefined
    return onAuthStateChanged(auth, setCurrentUser)
  }, [])

  const savePosts = (next) => {
    postsRef.current = next
    setPosts(next)
    savePersistent(POSTS_KEY, next)
  }

  // "Жаңы пост кошуу" → файл тандоо ачылат
  const handleNewPost = () => {
    setDraft({ species: '', category: t('community.questionTip'), caption: '', image: null })
    fileInputRef.current?.click()
  }

  const closeComposer = () => {
    setComposerOpen(false)
    setDraft({ species: '', category: t('community.questionTip'), caption: '', image: null })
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

  // Community reactions are local-first and must work for visitors without an account.
  // Read the latest ref so rapid taps cannot toggle from a stale render snapshot.
  const toggleLike = (id) => savePosts(postsRef.current.map((post) => {
    if (post.id !== id) return post
    const liked = !post.liked
    const likes = Number(post.likes) || 0
    return { ...post, liked, likes: Math.max(0, likes + (liked ? 1 : -1)) }
  }))

  const addComment = (event, postId) => {
    event.preventDefault()
    const text = String(commentDraftRef.current[postId] ?? commentDraft[postId] ?? '').trim()
    if (!text) return
    // Clear the draft ref synchronously so a rapid second submit cannot
    // publish the same text before React has rendered the cleared input.
    commentDraftRef.current = { ...commentDraftRef.current, [postId]: '' }
    setCommentDraft((current) => ({ ...current, [postId]: '' }))
    savePosts(appendCommunityComment(postsRef.current, postId, {
      id: createId(),
      author: currentUser?.displayName
        || currentUser?.email?.split('@')[0]
        || (i18n.resolvedLanguage === 'ru' ? 'Гость' : i18n.resolvedLanguage === 'en' ? 'Guest' : 'Конок'),
      text,
      ownerUid: currentUser?.uid || null,
      language: normalizeLanguage(i18n.resolvedLanguage || i18n.language),
      createdAt: new Date().toISOString(),
    }))
  }

  const createPost = (event) => {
    event.preventDefault()
    if (!draft.image) { alert(t('communityFeed.selectImage')); return }
    if (!draft.caption.trim()) return
    const post = {
      id: createId(),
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
      ownerUid: currentUser?.uid || null,
      localOnly: !currentUser?.uid,
      language: normalizeLanguage(i18n.resolvedLanguage || i18n.language),
    }
    savePosts([post, ...postsRef.current])
    closeComposer()
  }

  const deletePost = (post) => {
    if (!canDeletePost(post)) return
    const lang = i18n.resolvedLanguage || 'ky'
    const confirmText = lang === 'ru'
      ? 'Удалить этот пост?'
      : lang === 'en'
        ? 'Delete this post?'
        : 'Бул постту өчүрүүбү?'
    if (!window.confirm(confirmText)) return
    savePosts(postsRef.current.filter((item) => item.id !== post.id))
  }

  const canDeletePost = (post) => {
    // Sample feed posts are base content and are not deletable.
    // Any custom post saved by the client is a user-created post, including
    // posts created before owner/localOnly fields were introduced.
    return !String(post.id).startsWith('sample-')
  }

  const askAI = async (post) => {
    setAiLoading((c) => ({ ...c, [post.id]: true }))
    try {
      const data = await requestAiJson('/api/plant/ask', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: `Коомчулук постун талда. Өсүмдүк: ${post.species}. Суроо: ${post.caption}. Практикалык кам көрүү кеңеши бер.`,
          language: i18n.resolvedLanguage || 'ky',
          plant: { scientificName: post.species, names: { ky: post.species, ru: post.species, en: post.species } },
          history: [],
        }),
      })
      const answer = String(data.answer || '').trim()
      if (!answer) throw new Error(t('communityFeed.aiEmpty'))
      setAiAnswers((c) => ({ ...c, [post.id]: answer }))
    } catch (error) {
      setAiAnswers((c) => ({ ...c, [post.id]: `Ката: ${error instanceof TypeError ? t('communityFeed.serverError') : error.message}` }))
    } finally { setAiLoading((c) => ({ ...c, [post.id]: false })) }
  }

  const deleteComment = (postId, comment) => {
    if (!comment.createdAt) return
    if (comment.ownerUid) {
      if (!currentUser?.uid || comment.ownerUid !== currentUser.uid) return
    } else if (currentUser?.uid) {
      const authorName = currentUser?.displayName || currentUser?.email?.split('@')[0]
      if (comment.author !== authorName) return
    }
    savePosts(removeCommunityComment(postsRef.current, postId, comment.id))
  }

  const canDeleteComment = (comment) => {
    if (!comment.createdAt) return false
    if (comment.ownerUid) return comment.ownerUid === currentUser?.uid
    if (currentUser?.uid) {
      const authorName = currentUser?.displayName || currentUser?.email?.split('@')[0]
      return comment.author === authorName
    }
    const guestNames = ['Гость', 'Guest', 'Конок']
    return guestNames.includes(comment.author)
  }

  const getPostDisplay = (post) => {
    const lang = normalizeLanguage(i18n.resolvedLanguage || i18n.language)
    const translatedPost = communityTranslations[lang]?.[post.id] || null
    const extraComments = (post.comments || [])
      .filter((comment) => comment.id !== 's1-c1' && comment.id !== 's2-c1')
      .map((comment) => {
        const cached = translatedPost?.comments?.[comment.id]
        const translated = cached?.sourceText === comment.text ? cached.translated : null
        return { ...comment, text: translated || comment.text }
      })

    if (post.id === 'sample-1') {
      return {
        ...post,
        author:   lang === 'ru' ? 'Мурат М.' : lang === 'en' ? 'Murat M.' : 'Мурат М.',
        avatar:   'MM',
        species:  lang === 'ru' ? 'Хавортия (Монстера)' : lang === 'en' ? 'Haworthia (Monstera)' : 'Морхорт (Монстера)',
        category: lang === 'ru' ? 'Вопрос/Совет' : lang === 'en' ? 'Question/Tip' : 'Суроо/Кеңеш',
        caption:  lang === 'ru' ? 'Кончики листьев желтеют. Кроме света и полива, что ещё можно сделать?'
          : lang === 'en' ? 'The leaf tips are turning yellow. Besides light and watering, what else can I do?'
          : 'Жалбырагынын учтары саргайып жатат. Жарыктан жана сугаруудан башка эмне кылсам болот?',
        comments: [{
          id: 's1-c1',
          author: lang === 'ru' ? 'Эрмек' : lang === 'en' ? 'Ermek' : 'Эрмек',
          text: lang === 'ru' ? 'Когда верхний слой почвы высохнет — полейте, не допускайте застоя воды в поддоне.'
            : lang === 'en' ? 'Water when the top layer of soil dries out, and make sure water does not pool at the bottom.'
            : 'Жердин үстү кургаганда сугарып, түбүнөн суу чогулбагандай кылып коюңуз.',
        }, ...extraComments],
      }
    }
    if (post.id === 'sample-2') {
      return {
        ...post,
        author:   lang === 'ru' ? 'Данияр К.' : lang === 'en' ? 'Daniyar K.' : 'Данияр К.',
        avatar:   'DK',
        species:  lang === 'ru' ? 'Бакла помидора' : lang === 'en' ? 'Garden tomato' : 'Бакча помидору',
        category: lang === 'ru' ? 'Успех/Урожай' : lang === 'en' ? 'Success/Harvest' : 'Ийгилик/Түшүм',
        caption:  lang === 'ru' ? 'В этом году урожай помидоров получился очень хорошим. Показываю первую собранную корзину!'
          : lang === 'en' ? 'The tomato harvest was excellent this year. Here is the first basket I picked!'
          : 'Бул жылы помидор түшүмү абдан жакшы болду! Биринчи жыйган себетти көрсөтөм.',
        comments: [{
          id: 's2-c1',
          author: lang === 'ru' ? 'Мээрим' : lang === 'en' ? 'Meyrim' : 'Мээрим',
          text: lang === 'ru' ? 'Прекрасный урожай! Как часто вы вносите удобрения?'
            : lang === 'en' ? 'Amazing harvest! How often do you fertilise?'
            : 'Керемет түшүм! Жер семирткичти канча жыштыкта бересиз?',
        }, ...extraComments],
      }
    }
    if (post.id === 'sample-3') {
      return {
        ...post,
        author:   lang === 'ru' ? 'Нурзат А.' : lang === 'en' ? 'Nurzat A.' : 'Нурзат А.',
        avatar:   'NA',
        species:  lang === 'ru' ? 'Комнатный цветок' : lang === 'en' ? 'Indoor flower' : 'Чатыр гүлү',
        category: lang === 'ru' ? 'Комнатные растения' : lang === 'en' ? 'Indoor plants' : 'Бөлмө гүлдөрү',
        caption:  lang === 'ru' ? 'Я вижу первые цветки. Сколько часов света нужно в день?'
          : lang === 'en' ? 'I am seeing the first flowers. How many hours of light does it need each day?'
          : 'Алгачкы гүлдөөнү көрүп жатам. Айдын канча саат жарыгы керек болот?',
        comments: extraComments,
      }
    }

    // User-created posts
    return {
      ...post,
      species: translatedPost?.species || post.species,
      category: normalizeCategory(post.category, lang),
      caption: translatedPost?.caption || post.caption,
      comments: extraComments,
    }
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
                  {canDeletePost(post) && (
                    <button
                      type="button"
                      className="community-post-delete"
                      onClick={() => deletePost(post)}
                      aria-label={t('common.delete')}
                      title={t('common.delete')}
                    >
                      <Trash2 size={16}/>
                    </button>
                  )}
                </header>
                <div className="community-post-image-wrap">
                  <div className="community-post-image-box">
                    <img
                      className="community-post-image"
                      src={displayPost.image}
                      alt={displayPost.species}
                      onError={(event) => {
                        event.currentTarget.onerror = null
                        event.currentTarget.src = '/plants/peperomia.jpg'
                      }}
                    />
                  </div>
                </div>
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
                        ? displayPost.comments.map((c) => (
                          <p className="community-comment-row" key={c.id}>
                            <span><strong>{c.author}</strong> {c.text}</span>
                            {canDeleteComment(c) && (
                              <button type="button" className="community-comment-delete" onClick={() => deleteComment(displayPost.id, c)} aria-label={i18n.resolvedLanguage === 'ru' ? 'Удалить комментарий' : i18n.resolvedLanguage === 'en' ? 'Delete comment' : 'Комментарийди өчүрүү'}>
                                <Trash2 size={15}/>
                              </button>
                            )}
                          </p>
                        ))
                        : <p className="community-comments-empty">{t('community.noComments')}</p>}
                    </div>
                    <form className="community-comment-form" onSubmit={(e) => addComment(e, displayPost.id)}>
                      <input
                        value={commentDraft[displayPost.id] || ''}
                        onChange={(e) => {
                          const value = e.target.value
                          commentDraftRef.current = { ...commentDraftRef.current, [displayPost.id]: value }
                          setCommentDraft((current) => ({ ...current, [displayPost.id]: value }))
                        }}
                        placeholder={t('community.writeCommentOrAdvice')}
                        required
                      />
                      <button type="submit" aria-label={t('community.send')} disabled={!String(commentDraft[displayPost.id] || '').trim()}><Send size={18}/></button>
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
                {canDeletePost(displayPost) && (
                  <button type="button" className="community-post-delete" onClick={() => deletePost(displayPost)} aria-label={t('community.deletePost')}>
                    <Trash2 size={16}/>
                  </button>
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
