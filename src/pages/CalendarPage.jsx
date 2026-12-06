import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Droplets, Leaf, Bell, Sun, Trophy, Plus, X, Droplet } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import './CalendarPage.css'

const GARDEN_KEY = 'green-world-garden'
const TASKS_KEY = 'green-world-custom-tasks'
const COMPLETED_KEY = 'green-world-calendar-completed'

function isoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function fromIso(value) {
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export default function CalendarPage() {
  const { i18n } = useTranslation()
  const lang = ['ky', 'ru', 'en'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'ky'

  const copy = {
    ky: { title: 'Сугаруу календары', subtitle: 'Өсүмдүктөрүңүзгө убакта сугарып, ден соолукту сактаңыз', plants: 'Бардык өсүмдүктөр', water: 'Сугаруу керек', attention: 'Кам көрүү керек', achievements: 'Жетишкендиктер', today: 'Бүгүнкү тапшырмалар', none: 'Бүгүн тапшырма жок', month: 'Ай', week: 'Жума', tip: 'Кам көрүү кеңеши', tipText: 'Топурактын үстүн текшериңиз: кургак болсо сугарыңыз, ным болсо күткүлө.', progress: 'Сугаруу прогрессу', watered: 'Аткарылды', all: 'Баары', done: 'Аткарылды', waiting: 'Күтүүдө', addTask: 'Тапшырма кошуу', taskName: 'Тапшырманын аты', taskDate: 'Күнү', save: 'Сактоо', cancel: 'Жокко чыгаруу' },
    ru: { title: 'Календарь полива', subtitle: 'Поливайте растения вовремя и сохраняйте их здоровье', plants: 'Всего растений', water: 'Нужен полив', attention: 'Нужен уход', achievements: 'Достижения', today: 'Задачи на сегодня', none: 'Задач на сегодня нет', month: 'Месяц', week: 'Неделя', tip: 'Совет по уходу', tipText: 'Проверьте верхний слой почвы: если сухой — полейте, если влажный — подождите.', progress: 'Прогресс полива', watered: 'Выполнено', all: 'Все', done: 'Выполнено', waiting: 'Ожидание', addTask: 'Добавить задачу', taskName: 'Название задачи', taskDate: 'Дата', save: 'Сохранить', cancel: 'Отмена' },
    en: { title: 'Watering Calendar', subtitle: 'Water every plant on time and keep your collection healthy', plants: 'Total plants', water: 'Needs watering', attention: 'Needs care', achievements: 'Achievements', today: "Today's tasks", none: 'No tasks today', month: 'Month', week: 'Week', tip: 'Care tip', tipText: 'Check the topsoil: water if dry, wait if it is still moist.', progress: 'Watering progress', watered: 'Done', all: 'All', done: 'Done', waiting: 'Waiting', addTask: 'Add task', taskName: 'Task name', taskDate: 'Date', save: 'Save', cancel: 'Cancel' },
  }[lang]

  const today = isoDate(new Date())

  const [viewDate, setViewDate] = useState(() => new Date())
  const [view, setView] = useState('month')
  const [plants, setPlants] = useState(() => {
    try { return JSON.parse(localStorage.getItem(GARDEN_KEY) || '[]') } catch { return [] }
  })
  const [customTasks, setCustomTasks] = useState(() => {
    try { return JSON.parse(localStorage.getItem(TASKS_KEY) || '[]') } catch { return [] }
  })
  const [completedTasks, setCompletedTasks] = useState(() => {
    try { return JSON.parse(localStorage.getItem(COMPLETED_KEY) || '{}') } catch { return {} }
  })
  const [taskFilter, setTaskFilter] = useState('all')
  const [toast, setToast] = useState('')
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newTask, setNewTask] = useState({ name: '', date: today, note: '' })
  const [selectedDate, setSelectedDate] = useState(today) // басылган күн

  // Бакчадан өзгөрүүлөрдү угуу
  useEffect(() => {
    const refresh = () => {
      try { setPlants(JSON.parse(localStorage.getItem(GARDEN_KEY) || '[]')) } catch { setPlants([]) }
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  // Ай/жума күндөрү
  const monthStart = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1)
  const monthEnd = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0)

  const days = useMemo(() => {
    if (view === 'week') {
      const dow = viewDate.getDay() === 0 ? 6 : viewDate.getDay() - 1
      const start = addDays(viewDate, -dow)
      return Array.from({ length: 7 }, (_, i) => addDays(start, i))
    }
    const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1)
    const dow = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1
    const gridStart = addDays(firstDay, -dow)
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  }, [view, viewDate])

  // Сугаруу тапшырмаларын датага бөлүү
  const wateringByDate = useMemo(() => {
    const map = {}
    plants.forEach((plant) => {
      const freq = Math.max(1, Number(plant.wateringFrequency) || 7)
      const lastRaw = plant.lastWatered || plant.wateredAt || plant.date
      if (!lastRaw) return
      const last = fromIso(lastRaw)
      if (Number.isNaN(last.getTime())) return
      // 60 күнгө чейин болгон сугаруу даталарын эсептейт
      for (let step = 1; step <= 60; step++) {
        const due = addDays(last, step * freq)
        const key = isoDate(due)
        if (!map[key]) map[key] = []
        map[key].push({ ...plant, _type: 'watering' })
      }
      // Бүгүн же өткөн сугаруулар
      const nextDue = addDays(last, freq)
      if (isoDate(nextDue) <= today) {
        const key = today
        if (!map[key]) map[key] = []
        if (!map[key].find((p) => p.id === plant.id)) {
          map[key].push({ ...plant, _type: 'watering' })
        }
      }
    })
    return map
  }, [plants, today])

  // Тандалган күндүн тапшырмалары = сугаруу + жеке тапшырмалар
  const todayWateringTasks = wateringByDate[selectedDate] || []
  const todayCustomTasks = customTasks.filter((t) => t.date === selectedDate)

  const allTodayTasks = [
    ...todayWateringTasks.map((p) => ({ id: `w-${p.id}-${selectedDate}`, type: 'watering', plant: p, name: p.name, note: lang === 'ru' ? 'Полить растение' : lang === 'en' ? 'Water the plant' : 'Өсүмдүктү сугаруу' })),
    ...todayCustomTasks.map((t) => ({ id: `c-${t.id}`, type: 'custom', task: t, name: t.name, note: t.note || '' })),
  ]

  const filteredTasks = allTodayTasks.filter((item) => {
    const done = Boolean(completedTasks[item.id])
    if (taskFilter === 'done') return done
    if (taskFilter === 'waiting') return !done
    return true
  })

  // Белгилөө
  const markDone = (item) => {
    if (item.type === 'watering') {
      const plant = item.plant
      const now = `${selectedDate}T12:00:00.000Z`
      const entry = { id: crypto.randomUUID(), type: 'water', title: 'Сугарылды', date: now, note: '' }
      const next = plants.map((p) => p.id === plant.id
        ? { ...p, lastWatered: selectedDate, wateredAt: now, history: [...(p.history || []), entry] }
        : p)
      setPlants(next)
      localStorage.setItem(GARDEN_KEY, JSON.stringify(next))
    }
    const next = { ...completedTasks, [item.id]: true }
    setCompletedTasks(next)
    localStorage.setItem(COMPLETED_KEY, JSON.stringify(next))
    setToast(copy.watered)
    setTimeout(() => setToast(''), 2500)
  }

  // Жеке тапшырма кошуу
  const addCustomTask = (e) => {
    e.preventDefault()
    if (!newTask.name.trim()) return
    const task = { id: crypto.randomUUID(), name: newTask.name.trim(), date: newTask.date || today, note: newTask.note.trim(), createdAt: new Date().toISOString() }
    const next = [...customTasks, task]
    setCustomTasks(next)
    localStorage.setItem(TASKS_KEY, JSON.stringify(next))
    setNewTask({ name: '', date: today, note: '' })
    setAddModalOpen(false)
    setToast(lang === 'ru' ? 'Задача добавлена' : lang === 'en' ? 'Task added' : 'Тапшырма кошулду')
    setTimeout(() => setToast(''), 2500)
  }

  const removeCustomTask = (id) => {
    const next = customTasks.filter((t) => t.id !== id)
    setCustomTasks(next)
    localStorage.setItem(TASKS_KEY, JSON.stringify(next))
  }

  // Навигация
  const move = (offset) => setViewDate((cur) => view === 'month'
    ? new Date(cur.getFullYear(), cur.getMonth() + offset, 1)
    : addDays(cur, offset * 7))

  const title = view === 'month'
    ? viewDate.toLocaleDateString(lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'ky-KG', { month: 'long', year: 'numeric' })
    : `${days[0].toLocaleDateString(lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'ky-KG')} – ${days[6].toLocaleDateString(lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'ky-KG')}`

  const wateringCount = plants.filter((p) => {
    const freq = Math.max(1, Number(p.wateringFrequency) || 7)
    const lastRaw = p.lastWatered || p.wateredAt || p.date
    const last = lastRaw ? fromIso(lastRaw) : null
    return !last || addDays(last, freq) <= fromIso(today)
  }).length
  const overdueCount = plants.filter((p) => {
    const freq = Math.max(1, Number(p.wateringFrequency) || 7)
    const lastRaw = p.lastWatered || p.wateredAt || p.date
    const last = lastRaw ? fromIso(lastRaw) : null
    return last && addDays(last, freq) < fromIso(today)
  }).length
  const wateringEvents = plants.reduce((n, p) => n + (p.history || []).filter((h) => h.type === 'water').length, 0)
  const doneToday = allTodayTasks.filter((t) => completedTasks[t.id]).length
  const progress = allTodayTasks.length ? Math.round((doneToday / allTodayTasks.length) * 100) : 0

  const weekLabels = lang === 'ru' ? ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
    : lang === 'en' ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
    : ['Дүй','Шей','Шар','Бей','Жум','Ишм','Жек']

  // Календарь клеткасынын бардык тапшырмалары
  const allTasksByDate = useMemo(() => {
    const map = { ...wateringByDate }
    customTasks.forEach((t) => {
      if (!map[t.date]) map[t.date] = []
      map[t.date].push({ ...t, _type: 'custom' })
    })
    return map
  }, [wateringByDate, customTasks])

  return (
    <main className="page-section watering-calendar-page">
      <div className="container">

        <header className="watering-calendar-head">
          <div>
            <span className="kicker">GREEN WORLD</span>
            <h1>{copy.title}</h1>
            <p>{copy.subtitle}</p>
          </div>
        </header>

        {/* Статистика */}
        <section className="watering-stats">
          <article><span className="watering-stat-icon green"><Leaf /></span><div><strong>{plants.length}</strong><small>{copy.plants}</small></div></article>
          <article><span className="watering-stat-icon blue"><Droplet /></span><div><strong>{wateringCount}</strong><small>{copy.water}</small></div></article>
          <article><span className="watering-stat-icon amber"><Bell /></span><div><strong>{overdueCount}</strong><small>{copy.attention}</small></div></article>
          <article><span className="watering-stat-icon violet"><Trophy /></span><div><strong>{wateringEvents}</strong><small>{copy.achievements}</small></div></article>
        </section>

        {/* Toolbar */}
        <div className="calendar-toolbar">
          <div className="calendar-head">
            <button type="button" onClick={() => move(-1)} aria-label="Мурунку"><ChevronLeft /></button>
            <h3><CalendarDays size={18} />{title}</h3>
            <button type="button" onClick={() => move(1)} aria-label="Кийинки"><ChevronRight /></button>
          </div>
          <div className="calendar-view-toggle">
            <button type="button" className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}>{copy.month}</button>
            <button type="button" className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>{copy.week}</button>
          </div>
        </div>

        <div className="calendar-layout">

          {/* Календарь */}
          <section className="calendar-card">
            <div className="calendar-grid calendar-grid--dynamic">
              {weekLabels.map((d) => <b key={d}>{d}</b>)}
              {days.map((date) => {
                const key = isoDate(date)
                const tasks = allTasksByDate[key] || []
                const outside = view === 'month' && (date < monthStart || date > monthEnd)
                const isToday = key === today
                return (
                  <button
                    type="button"
                    key={key}
                  className={[isToday ? 'today' : '', tasks.length ? 'task' : '', outside ? 'outside' : '', key === selectedDate && key !== today ? 'selected' : ''].filter(Boolean).join(' ')}
                  onClick={() => setSelectedDate(key)}
                  >
                    <span className="calendar-day-number">{date.getDate()}</span>
                    {tasks.slice(0, 2).map((item, i) => (
                      <span className="calendar-task-dot" key={i}>
                        {item._type === 'watering' ? '💧' : '📌'} {item.name}
                      </span>
                    ))}
                    {tasks.length > 2 && <span className="calendar-task-dot">+{tasks.length - 2}</span>}
                  </button>
                )
              })}
            </div>
          </section>

          {/* Тапшырмалар панели */}
          <aside className="task-card">
            <div className="task-card-head">
              <span className="kicker">
                {selectedDate === today
                  ? copy.today
                  : fromIso(selectedDate).toLocaleDateString(
                      lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'ky-KG',
                      { day: 'numeric', month: 'long' }
                    )}
              </span>
              <button type="button" className="task-add-btn" onClick={() => { setNewTask((p) => ({ ...p, date: selectedDate })); setAddModalOpen(true) }} aria-label={copy.addTask}>
                <Plus size={16} /> {copy.addTask}
              </button>
            </div>

            <div className="task-filters">
              <button type="button" className={taskFilter === 'all' ? 'active' : ''} onClick={() => setTaskFilter('all')}>{copy.all}</button>
              <button type="button" className={taskFilter === 'done' ? 'active' : ''} onClick={() => setTaskFilter('done')}>{copy.done}</button>
              <button type="button" className={taskFilter === 'waiting' ? 'active' : ''} onClick={() => setTaskFilter('waiting')}>{copy.waiting}</button>
            </div>

            {filteredTasks.length === 0
              ? <p className="calendar-empty">{copy.none}</p>
              : filteredTasks.map((item) => {
                const done = Boolean(completedTasks[item.id])
                return (
                  <div className={`task-row ${done ? 'completed' : ''}`} key={item.id}>
                    <button type="button" className={`task-checkbox ${done ? 'checked' : ''}`} onClick={() => !done && markDone(item)} aria-label={copy.watered}>
                      {done ? <Check size={13} /> : null}
                    </button>
                    <div className="task-icon">
                      {item.type === 'watering' && item.plant?.image
                        ? <img src={item.plant.image} alt={item.name} />
                        : item.type === 'watering' ? <Droplets size={18} /> : <CalendarDays size={18} />}
                    </div>
                    <div className="task-copy">
                      <strong>{item.name}</strong>
                      <small>{done ? copy.watered : item.note}</small>
                    </div>
                    {item.type === 'custom' && !done && (
                      <button type="button" className="task-remove" onClick={() => removeCustomTask(item.task.id)} aria-label="Өчүрүү">
                        <X size={14} />
                      </button>
                    )}
                    {!done && (
                      <button type="button" className="task-check" onClick={() => markDone(item)} aria-label={copy.watered}>
                        <Check size={15} />
                      </button>
                    )}
                  </div>
                )
              })}
          </aside>
        </div>

        {/* Аяктагы блок */}
        <section className="watering-dashboard-bottom">
          <article className="watering-tip-card">
            <div className="watering-tip-icon"><Sun /></div>
            <div><small>{copy.tip}</small><strong>{copy.tipText}</strong></div>
          </article>
          <article className="watering-progress-card">
            <div className="watering-progress-ring" style={{ '--progress': `${progress * 3.6}deg` }}>
              <strong>{progress}%</strong>
            </div>
            <div><small>{copy.progress}</small><strong>{doneToday} / {allTodayTasks.length}</strong></div>
          </article>
          <article className="watering-quote-card">
            <Leaf />
            <span>{lang === 'ru' ? 'Забота о цветах — забота о жизни' : lang === 'en' ? 'Caring for flowers is caring for life' : 'Гүлгө кам көрүү — жашоого кам көрүү'}</span>
          </article>
        </section>

        {/* Тапшырма кошуу модалы */}
        {addModalOpen && (
          <div className="community-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setAddModalOpen(false) }}>
            <form className="community-modal" onSubmit={addCustomTask}>
              <header>
                <div>
                  <span className="kicker">{copy.addTask}</span>
                  <h2>{copy.addTask}</h2>
                </div>
                <button type="button" onClick={() => setAddModalOpen(false)} aria-label="Жабуу"><X size={18} /></button>
              </header>

              <label>
                {copy.taskName}
                <input
                  value={newTask.name}
                  onChange={(e) => setNewTask((p) => ({ ...p, name: e.target.value }))}
                  placeholder={lang === 'ru' ? 'Полить монстеру' : lang === 'en' ? 'Water the monstera' : 'Монстераны сугаруу'}
                  required
                />
              </label>

              <label>
                {copy.taskDate}
                <input
                  type="date"
                  value={newTask.date}
                  onChange={(e) => setNewTask((p) => ({ ...p, date: e.target.value }))}
                />
              </label>

              <label>
                {lang === 'ru' ? 'Заметка (необязательно)' : lang === 'en' ? 'Note (optional)' : 'Эскертме (каалоо боюнча)'}
                <textarea
                  rows={2}
                  value={newTask.note}
                  onChange={(e) => setNewTask((p) => ({ ...p, note: e.target.value }))}
                  placeholder={lang === 'ru' ? 'Дополнительная информация…' : lang === 'en' ? 'Additional info…' : 'Кошумча маалымат…'}
                />
              </label>

              <footer>
                <button type="button" className="community-cancel" onClick={() => setAddModalOpen(false)}>{copy.cancel}</button>
                <button type="submit" className="button primary">{copy.save}</button>
              </footer>
            </form>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="watering-toast">
            <Check size={17} /><span>{toast}</span>
          </div>
        )}

      </div>
    </main>
  )
}
