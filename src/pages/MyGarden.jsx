import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CalendarDays, Check, Droplets, Heart, History, Leaf, Plus, Ruler,
  Search, Sun, Trash2, X, NotebookPen, ImagePlus,
} from 'lucide-react'
import { auth, db, isFirebaseConfigured } from '../services/firebase'
import { addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { loadPersistent, savePersistent, onPersistentChange } from '../utils/persistence'
import './GardenPhotoFix.css'

const KEY = 'green-world-garden'
const EMPTY_FORM = { name:'', category:'Бөлмө гүлү', date:'', frequency:7, height:'', stage:'Көчөт', image:'', favorite:false }

function loadLocal() { return loadPersistent(KEY, []) }
const today = () => new Date().toISOString().slice(0,10)

export default function MyGarden() {
  const { i18n } = useTranslation()
  const lang = ['ky','ru','en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'
  const copy = {
    ky:{title:'Жеке бакча',subtitle:'Өсүмдүктөрүңдү калыс жана так көзөмөлдө',add:'Өсүмдүк кошуу',search:'Өсүмдүк издөө',all:'Баары',favorites:'Сүйүктүүлөр',watering:'Сугаруу керек',healthy:'Ден соолугу жакшы',collection:'Менин өсүмдүктөрүм',water:'Сугардым',history:'Тарых',delete:'Өчүрүү',save:'Сактоо',cancel:'Жокко чыгаруу',name:'Өсімдүктүн аты',category:'Түрү',date:'Кошулган күнү',frequency:'Сугаруу жыштыгы (күн)',height:'Бийиктик (см)',stage:'Өсүү этабы',photo:'Сүрөт кошуу',empty:'Бакчаңыз азырынча бош',emptyText:'Биринчи өсүмдүгүңүздү кошуп, кам көрүү тарыхын баштаңыз.',edit:'Өзгөртүү',today:'Бүгүн',sun:'Жарык текшерүү',watered:'Сугарылды',health:'Ден соолугу',growth:'Өсүү жазуу'},
    ru:{title:'Мой сад',subtitle:'Заботьтесь о растениях точно и регулярно',add:'Добавить растение',search:'Поиск растения',all:'Все',favorites:'Избранное',watering:'Нужен полив',healthy:'Здоровые',collection:'Моя коллекция',water:'Полил',history:'История',delete:'Удалить',save:'Сохранить',cancel:'Отмена',name:'Название растения',category:'Тип',date:'Дата добавления',frequency:'Частота полива (дни)',height:'Высота (см)',stage:'Этап роста',photo:'Добавить фото',empty:'Ваш сад пока пуст',emptyText:'Добавьте первое растение и начните вести историю ухода.',edit:'Изменить',today:'Сегодня',sun:'Проверить свет',watered:'Полито',health:'Состояние',growth:'Запись роста'},
    en:{title:'My Garden',subtitle:'Care for every plant accurately and consistently',add:'Add Plant',search:'Search plants',all:'All',favorites:'Favorites',watering:'Needs water',healthy:'Healthy',collection:'My Collection',water:'Watered',history:'History',delete:'Delete',save:'Save',cancel:'Cancel',name:'Plant name',category:'Type',date:'Added date',frequency:'Watering frequency (days)',height:'Height (cm)',stage:'Growth stage',photo:'Add photo',empty:'Your garden is empty',emptyText:'Add your first plant and start a care history.',edit:'Edit',today:'Today',sun:'Check light',watered:'Watered',health:'Health',growth:'Growth log'},
  }[lang]

  const [items,setItems] = useState(loadLocal)
  const [loading,setLoading] = useState(() => Boolean(isFirebaseConfigured && auth?.currentUser))
  const [searchQuery,setSearchQuery] = useState('')
  const [filter,setFilter] = useState('all')
  const [modal,setModal] = useState(false)
  const [editing,setEditing] = useState(null)
  const [form,setForm] = useState(EMPTY_FORM)
  const [selected,setSelected] = useState(null)
  const [growthHeight,setGrowthHeight] = useState('')
  const [healthNote,setHealthNote] = useState('')
  const fileRef = useRef(null)

  const persist = (next) => { setItems(next); savePersistent(KEY, next) }

  useEffect(() => {
    if (isFirebaseConfigured && auth?.currentUser) {
      const q = query(collection(db,'gardens'),where('uid','==',auth.currentUser.uid))
      getDocs(q)
        .then((snap)=>{
          const remote=snap.docs.map((d)=>({...d.data(),plantId:d.data().plantId||d.data().catalogPlantId||d.data().id||d.id,id:d.id,localOnly:false}))
          const local=loadLocal()
          const merged=[...remote,...local.filter((item)=>!remote.some((saved)=>(saved.plantId||saved.id)===(item.plantId||item.id)))]
          setItems(merged); savePersistent(KEY, merged)
        })
        .catch(()=>setItems(loadLocal())).finally(()=>setLoading(false))
    }
  }, [])

  useEffect(() => {
    return onPersistentChange(KEY, (next) => {
      if (Array.isArray(next)) setItems(next)
    })
  }, [])

  const openAdd = () => { setEditing(null); setForm({...EMPTY_FORM,date:today()}); setModal(true) }
  const openEdit = (item) => { setEditing(item); setForm({name:item.name||'',category:item.category||'Бөлмө гүлү',date:item.date||today(),frequency:item.wateringFrequency||7,height:item.initialHeight||'',stage:item.growthStage||'Көчөт',image:item.image||'',favorite:Boolean(item.favorite)}); setModal(true) }

  const pickPhoto = (file) => {
    if (!file) return
    if (file.size > 5*1024*1024) return
    const reader = new FileReader(); reader.onload=()=>setForm((v)=>({...v,image:String(reader.result)})); reader.readAsDataURL(file)
  }

  const savePlant = async (event) => {
    event.preventDefault()
    if (!form.name.trim()) return
    const now = new Date().toISOString()
    const draft = {
      name:form.name.trim(), category:form.category, date:form.date||today(), wateringFrequency:Math.max(1,Number(form.frequency)||7),
      initialHeight:Math.max(0,Number(form.height)||0), growthStage:form.stage, image:form.image, favorite:form.favorite,
      wateredAt: editing?.wateredAt || now, lastWatered: editing?.lastWatered || today(),
      history: editing?.history || [{id:crypto.randomUUID(),type:'added',title:lang==='ru'?'Растение добавлено':lang==='en'?'Plant added':'Өсүмдүк кошулду',date:now,note:''}],
      growth: editing?.growth || [{id:crypto.randomUUID(),type:'growth',height:Math.max(0,Number(form.height)||0),leaves:0,stage:form.stage,date:now}],
      createdAt: editing?.createdAt || now,
    }
    if (editing) {
      const next=items.map((item)=>item.id===editing.id?{...item,...draft}:item); persist(next); setSelected(next.find((item)=>item.id===editing.id)||null)
      if (isFirebaseConfigured && auth?.currentUser && !editing.localOnly) { try { await updateDoc(doc(db,'gardens',editing.id),draft) } catch { /* offline: local copy is already saved */ } }
    } else {
      const local={id:`local-${crypto.randomUUID()}`,...draft,localOnly:true}
      persist([local,...items])
      if (isFirebaseConfigured && auth?.currentUser) { try { const ref=await addDoc(collection(db,'gardens'),{...draft,uid:auth.currentUser.uid}); persist([{...draft,id:ref.id,localOnly:false},...items.filter((item)=>item.id!==local.id)]) } catch { /* offline: local copy is already saved */ } }
    }
    setModal(false); setEditing(null); setForm(EMPTY_FORM)
  }

  const deletePlant = async (item) => {
    if (!window.confirm(lang==='ru'?'Удалить растение?':lang==='en'?'Delete this plant?':'Өсүмдүктү өчүрөсүзбү?')) return
    const next=items.filter((p)=>p.id!==item.id); persist(next); setSelected(null)
    if (isFirebaseConfigured && auth?.currentUser && item.id && !item.localOnly && !item.id.startsWith('local-')) { try { await deleteDoc(doc(db,'gardens',item.id)) } catch { /* offline: local copy is already saved */ } }
  }

  const toggleFavorite = async (item) => {
    const next=items.map((p)=>p.id===item.id?{...p,favorite:!p.favorite}:p); persist(next)
    if (isFirebaseConfigured && auth?.currentUser && !item.localOnly) { try { await updateDoc(doc(db,'gardens',item.id),{favorite:!item.favorite}) } catch { /* offline: local copy is already saved */ } }
  }

  const waterPlant = async (item) => {
    const now=new Date(); const iso=now.toISOString(); const date=today()
    const entry={id:crypto.randomUUID(),type:'water',title:copy.watered,date:iso,note:''}
    const next=items.map((p)=>p.id===item.id?{...p,wateredAt:iso,lastWatered:date,history:[...(p.history||[]),entry]}:p); persist(next)
    setSelected(next.find((p)=>p.id===item.id)||null)
    if (isFirebaseConfigured && auth?.currentUser && !item.localOnly) { try { await updateDoc(doc(db,'gardens',item.id),{wateredAt:iso,lastWatered:date,history:[...((item.history)||[]),entry]}) } catch { /* offline: local copy is already saved */ } }
  }

  const addGrowth = (event) => {
    event.preventDefault(); if (!selected || !growthHeight) return
    const entry={id:crypto.randomUUID(),type:'growth',title:copy.growth,date:new Date().toISOString(),height:Number(growthHeight),leaves:0,stage:selected.growthStage||''}
    const next=items.map((p)=>p.id===selected.id?{...p,growth:[...(p.growth||[]),entry],history:[...(p.history||[]),entry]}:p); persist(next); setSelected(next.find((p)=>p.id===selected.id)||null); setGrowthHeight('')
  }

  const addHealth = (event) => {
    event.preventDefault(); if (!selected || !healthNote.trim()) return
    const entry={id:crypto.randomUUID(),type:'health',title:copy.health,date:new Date().toISOString(),note:healthNote.trim()}
    const next=items.map((p)=>p.id===selected.id?{...p,health:[...(p.health||[]),entry],history:[...(p.history||[]),entry]}:p); persist(next); setSelected(next.find((p)=>p.id===selected.id)||null); setHealthNote('')
  }

  const needsWater=(item)=>{ const last=item.lastWatered||item.wateredAt?.slice(0,10); if(!last)return true; const next=new Date(last+'T12:00:00'); next.setDate(next.getDate()+Math.max(1,Number(item.wateringFrequency)||7)); return next<=new Date() }
  const filtered=items.filter((item)=>{ const name=String(item.name||'').toLocaleLowerCase(lang); const needle=searchQuery.trim().toLocaleLowerCase(lang); const hit=!needle||name.includes(needle); return hit&&(filter==='all'||(filter==='favorites'&&item.favorite)) })
  const needCount=items.filter(needsWater).length

  return <main className="page-section my-garden-page"><div className="container garden-dashboard">
    <header className="garden-dashboard-head"><div><span className="kicker">MY GARDEN</span><h1>{copy.title}</h1><p>{copy.subtitle}</p></div><button type="button" className="button primary garden-add-main" onClick={openAdd}><Plus size={19}/>{copy.add}</button></header>

    <section className="garden-stats">
      <article><span className="garden-stat-icon"><Leaf/></span><div><strong>{items.length}</strong><small>{copy.collection}</small></div></article>
      <article><span className="garden-stat-icon"><Droplets/></span><div><strong>{needCount}</strong><small>{copy.watering}</small></div></article>
      <article><span className="garden-stat-icon"><Heart/></span><div><strong>{items.filter((i)=>i.favorite).length}</strong><small>{copy.favorites}</small></div></article>
      <article><span className="garden-stat-icon"><Sun/></span><div><strong>{items.length-needCount}</strong><small>{copy.healthy}</small></div></article>
    </section>

    <div className="garden-toolbar"><label><Search size={18}/><input value={searchQuery} onChange={(e)=>setSearchQuery(e.target.value)} placeholder={copy.search}/></label><div><button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>{copy.all}</button><button type="button" className={filter==='favorites'?'active':''} onClick={()=>setFilter('favorites')}><Heart size={16}/>{copy.favorites}</button></div></div>

    {loading ? <div className="empty-state"><Leaf/><p>Loading…</p></div> : filtered.length===0 ? <div className="empty-state garden-empty"><span><Leaf/></span><h3>{copy.empty}</h3><p>{copy.emptyText}</p><button type="button" className="button primary" onClick={openAdd}><Plus/> {copy.add}</button></div> : <section className="garden-card-grid">{filtered.map((item)=>{ const alert=needsWater(item); return <article className="garden-plant-card" key={item.id}><button type="button" className="garden-card-photo" onClick={()=>setSelected(item)}>{item.image?<img src={item.image} alt={item.name}/>:<span><Leaf/></span>}<span className={`garden-status ${alert?'needs':'ok'}`}>{alert?copy.watering:copy.healthy}</span></button><button type="button" className={`garden-favorite ${item.favorite?'active':''}`} onClick={()=>toggleFavorite(item)} aria-label={copy.favorites}><Heart size={19} fill={item.favorite?'currentColor':'none'}/></button><div className="garden-card-content"><button type="button" className="garden-card-title" onClick={()=>setSelected(item)}><h3>{item.name}</h3><p>{item.category} • {item.growthStage}</p></button><div className="garden-card-info"><span><Ruler size={15}/>{item.initialHeight||0} cm</span><span><CalendarDays size={15}/>{item.date}</span></div><div className="garden-card-actions"><button type="button" className="garden-water" onClick={()=>waterPlant(item)}><Droplets size={17}/>{copy.water}</button><button type="button" onClick={()=>openEdit(item)} aria-label={copy.edit} title={copy.edit}>✎</button><button type="button" className="garden-delete" onClick={()=>deletePlant(item)} aria-label={copy.delete} title={copy.delete}><Trash2 size={16}/><span>{copy.delete}</span></button></div></div></article> })}</section>}

    {modal && <div className="garden-modal-backdrop" onMouseDown={(e)=>e.target===e.currentTarget&&setModal(false)}><form className="garden-modal" onSubmit={savePlant}><header><div><span className="kicker">GREEN WORLD</span><h2>{editing?copy.edit:copy.add}</h2></div><button type="button" onClick={()=>setModal(false)} aria-label={copy.cancel}><X/></button></header><div className="garden-modal-grid"><label>{copy.name}<input required value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><label>{copy.category}<select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})}><option>Бөлмө гүлү</option><option>Гүл</option><option>Кактус/Суккулент</option><option>Бакча өсүмдүгү</option></select></label><label>{copy.date}<input type="date" value={form.date} onChange={(e)=>setForm({...form,date:e.target.value})}/></label><label>{copy.frequency}<input type="number" min="1" max="365" value={form.frequency} onChange={(e)=>setForm({...form,frequency:e.target.value})}/></label><label>{copy.height}<input type="number" min="0" value={form.height} onChange={(e)=>setForm({...form,height:e.target.value})}/></label><label>{copy.stage}<select value={form.stage} onChange={(e)=>setForm({...form,stage:e.target.value})}><option>Үрөн</option><option>Көчөт</option><option>Өсүп жатат</option><option>Гүлдөө</option></select></label></div><button type="button" className="garden-photo-picker" onClick={()=>fileRef.current?.click()}>{form.image?<img src={form.image} alt="Plant preview"/>:<><ImagePlus/><span>{copy.photo}</span></>}<input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e)=>pickPhoto(e.target.files?.[0])}/></button><footer><button type="button" className="garden-secondary" onClick={()=>setModal(false)}>{copy.cancel}</button><button type="submit" className="button primary"><Check/>{copy.save}</button></footer></form></div>}

    {selected && (
      <div className="garden-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}>
        <section className="garden-detail-modal" role="dialog">

          {/* ── Header ── */}
          <header className="garden-detail-header">
            <div className="garden-detail-header-info">
              <span className="kicker">MY GARDEN</span>
              <h2>{selected.name}</h2>
              <p>{selected.category} · {selected.growthStage}</p>
            </div>
            <button type="button" className="garden-detail-close" onClick={() => setSelected(null)} aria-label={copy.cancel}>
              <X size={20}/>
            </button>
          </header>

          <div className="garden-detail-body">

            {/* ── Сүрөт + маалымат ── */}
            <div className="garden-detail-top">
              <div className="garden-detail-photo">
                {selected.image
                  ? <img src={selected.image} alt={selected.name}/>
                  : <div className="garden-detail-photo-placeholder"><Leaf size={48}/></div>}
              </div>
              <div className="garden-detail-meta">
                <div className="garden-detail-meta-row">
                  <span><CalendarDays size={15}/>{lang==='ru'?'Добавлено':lang==='en'?'Added':'Кошулган'}</span>
                  <strong>{selected.date || '—'}</strong>
                </div>
                <div className="garden-detail-meta-row">
                  <span><Droplets size={15}/>{lang==='ru'?'Полив каждые':lang==='en'?'Water every':'Сугаруу'}</span>
                  <strong>{selected.wateringFrequency || 7} {lang==='ru'?'дн.':lang==='en'?'days':'күн'}</strong>
                </div>
                <div className="garden-detail-meta-row">
                  <span><Ruler size={15}/>{lang==='ru'?'Высота':lang==='en'?'Height':'Бийиктик'}</span>
                  <strong>{selected.initialHeight || 0} см</strong>
                </div>
                <div className="garden-detail-meta-row">
                  <span><Sun size={15}/>{lang==='ru'?'Последний полив':lang==='en'?'Last watered':'Акыркы сугаруу'}</span>
                  <strong>{selected.lastWatered || '—'}</strong>
                </div>
              </div>
            </div>

            {/* ── Аракет баскычтары ── */}
            <div className="garden-detail-actions">
              <button type="button" className="garden-detail-btn water" onClick={() => waterPlant(selected)}>
                <Droplets size={17}/>{copy.watered}
              </button>
              <button type="button" className="garden-detail-btn edit" onClick={() => { setSelected(null); openEdit(selected) }}>
                <NotebookPen size={17}/>{copy.edit}
              </button>
              <button type="button" className="garden-detail-btn danger" onClick={() => deletePlant(selected)}>
                <Trash2 size={17}/>{copy.delete}
              </button>
            </div>

            {/* ── Өсүү жазуу ── */}
            <div className="garden-detail-section">
              <h3><Ruler size={16}/>{copy.growth}</h3>
              <form className="garden-detail-form" onSubmit={addGrowth}>
                <input
                  type="number" min="0" required
                  value={growthHeight}
                  onChange={(e) => setGrowthHeight(e.target.value)}
                  placeholder={copy.height}
                />
                <button type="submit" className="garden-detail-btn edit">
                  <Plus size={15}/>{copy.save}
                </button>
              </form>
            </div>

            {/* ── Ден соолугу ── */}
            <div className="garden-detail-section">
              <h3><NotebookPen size={16}/>{copy.health}</h3>
              <form className="garden-detail-form garden-detail-form--col" onSubmit={addHealth}>
                <textarea
                  required rows={3}
                  value={healthNote}
                  onChange={(e) => setHealthNote(e.target.value)}
                  placeholder={lang==='ru'?'Состояние растения…':lang==='en'?'Plant condition…':'Өсүмдүктүн абалы…'}
                />
                <button type="submit" className="garden-detail-btn edit">
                  <Check size={15}/>{copy.save}
                </button>
              </form>
            </div>

            {/* ── Тарых ── */}
            <div className="garden-detail-section">
              <h3><History size={16}/>{copy.history}</h3>
              <div className="garden-detail-timeline">
                {[...(selected.history || [])].reverse().map((entry) => (
                  <div className={`garden-timeline-item garden-timeline-${entry.type}`} key={entry.id}>
                    <span className="garden-timeline-dot"/>
                    <div className="garden-timeline-content">
                      <strong>{entry.title}</strong>
                      <time>{new Date(entry.date).toLocaleString(lang==='ru'?'ru-RU':lang==='en'?'en-US':'ky-KG')}</time>
                      {entry.note && <p>{entry.note}</p>}
                      {entry.height > 0 && <p>{lang==='ru'?'Высота':lang==='en'?'Height':'Бийиктик'}: {entry.height} см</p>}
                    </div>
                  </div>
                ))}
                {(!selected.history || selected.history.length === 0) && (
                  <p className="garden-timeline-empty">{lang==='ru'?'История пуста':lang==='en'?'No history yet':'Тарых азырынча бош'}</p>
                )}
              </div>
            </div>

          </div>
        </section>
      </div>
    )}
  </div></main>
}
