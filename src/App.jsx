import { useEffect, useMemo, useRef, useState } from 'react'
import { parseQuickAdd } from './lib/parse.js'
import { dragStartTime, fmtMinutes } from './lib/time.js'
import { addDays, dateKey, formatHeader } from './lib/dates.js'
import { deserialize, loadItems, saveItems, serialize } from './lib/storage.js'
import { upcomingReminders } from './lib/reminders.js'
import { notifyWeb, requestNotifyPermission, syncReminders } from './lib/notify.js'

const seed = () => {
  const today = dateKey()
  return [
    { id: 's1', date: today, start: '08:00', end: '08:45', title: '早八课', note: '带课本', done: true, remind: null },
    { id: 's2', date: today, start: '09:50', end: '11:25', title: '上课', note: '', done: true, remind: null },
    { id: 's3', date: today, start: '12:15', end: '', title: '食堂吃饭', note: '这个点人少', done: true, remind: null },
    { id: 's4', date: today, start: '15:00', end: '', title: '交作业', note: '提交前再检查一遍', done: false, remind: 15 },
    { id: 's5', date: today, start: '20:00', end: '21:00', title: '复习', note: '', done: false, remind: null },
    { id: 's6', date: today, start: null, end: '', title: '买牛奶', note: '', done: false, remind: null },
  ]
}

export default function App() {
  const [items, setItems] = useState(() => loadItems() ?? seed())
  const [day, setDay] = useState(() => dateKey())
  const [draft, setDraft] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [toast, setToast] = useState(null)
  const [drag, setDrag] = useState(null)
  const [now, setNow] = useState(() => new Date())
  const [reminderTick, setReminderTick] = useState(0)
  const press = useRef(null)
  const swipe = useRef(null)
  const fileRef = useRef(null)
  const toastTimer = useRef(null)

  const today = dateKey(now)
  const isToday = day === today
  const isPast = day < today
  const nowHHMM = fmtMinutes(now.getHours() * 60 + now.getMinutes())

  const dayItems = useMemo(
    () => items.filter((it) => it.date === day && it.start).sort((a, b) => a.start.localeCompare(b.start)),
    [items, day],
  )
  const unscheduled = useMemo(() => items.filter((it) => it.date === day && !it.start), [items, day])
  const nowIndex = isToday ? dayItems.findIndex((it) => it.start > nowHHMM) : -2

  useEffect(() => saveItems(items), [items])

  // 现在线：对齐分钟边界刷新，页面隐藏停表（零无谓唤醒）。
  useEffect(() => {
    let timer
    const schedule = () => {
      const d = new Date()
      setNow(d)
      timer = setTimeout(schedule, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 50)
    }
    const onVis = () => {
      clearTimeout(timer)
      if (!document.hidden) schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // 提醒：原生壳同步到系统闹钟；Web 端只设定时器等下一条（关闭页面后不可靠）。
  useEffect(() => {
    let timer
    let cancelled = false
    syncReminders(items).then((mode) => {
      if (cancelled || mode !== 'web') return
      const [next] = upcomingReminders(items)
      if (!next) return
      timer = setTimeout(() => {
        notifyWeb(next.item)
        showToast(`提醒：${next.item.start} ${next.item.title}`)
        setReminderTick((t) => t + 1)
      }, Math.min(next.at - Date.now(), 2 ** 31 - 1))
    })
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, reminderTick])

  // 拖动中阻止触摸滚动（长按静止后才激活，此时页面尚未滚动）。
  useEffect(() => {
    const block = (e) => {
      if (press.current?.active) e.preventDefault()
    }
    document.addEventListener('touchmove', block, { passive: false })
    return () => document.removeEventListener('touchmove', block)
  }, [])

  const showToast = (msg, undo) => {
    clearTimeout(toastTimer.current)
    setToast({ msg, undo })
    toastTimer.current = setTimeout(() => setToast(null), 5000)
  }

  const patch = (id, fields) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...fields } : it)))

  const toggle = (item) => {
    if (isPast) return
    patch(item.id, { done: !item.done })
    showToast(item.done ? `已恢复「${item.title}」` : `完成「${item.title}」`, () =>
      patch(item.id, { done: item.done }),
    )
  }

  const remove = (item) => {
    setItems((list) => list.filter((it) => it.id !== item.id))
    setExpanded(null)
    showToast(`已删除「${item.title}」`, () => setItems((list) => [...list, item]))
  }

  const add = () => {
    const { time, title } = parseQuickAdd(draft)
    if (!title || isPast) return
    setItems((list) => [
      ...list,
      { id: crypto.randomUUID(), date: day, start: time, end: '', title, note: '', done: false, remind: null },
    ])
    setDraft('')
  }

  const setRemind = async (item, value) => {
    const remind = value === '' ? null : Number(value)
    if (remind !== null) await requestNotifyPermission()
    patch(item.id, { remind })
  }

  const exportJSON = () => {
    const blob = new Blob([serialize(items)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `timeline-todo-${today}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importJSON = async (file) => {
    try {
      const incoming = deserialize(await file.text())
      const before = items
      setItems((list) => {
        const ids = new Set(list.map((it) => it.id))
        return [...list, ...incoming.filter((it) => !ids.has(it.id))]
      })
      showToast(`已导入 ${incoming.length} 条`, () => setItems(before))
    } catch {
      showToast('导入失败：不是有效的备份文件')
    }
  }

  // 长按拖动改时间：按住 300ms 激活，上下拖吸附 15 分钟，松手提交重排。
  const onCardPointerDown = (e, item) => {
    if (isPast || !item.start || e.target.closest('button,select,input')) return
    const state = { id: item.id, start: item.start, startY: e.clientY, active: false, timer: null }
    press.current = state
    state.timer = setTimeout(() => {
      state.active = true
      setDrag({ id: item.id, dy: 0, newStart: item.start })
      navigator.vibrate?.(10)
    }, 300)
  }
  const onCardPointerMove = (e) => {
    const state = press.current
    if (!state) return
    const dy = e.clientY - state.startY
    if (!state.active) {
      if (Math.abs(dy) > 12) {
        clearTimeout(state.timer)
        press.current = null
      }
      return
    }
    setDrag({ id: state.id, dy, newStart: dragStartTime(state.start, dy) })
  }
  const onCardPointerUp = () => {
    const state = press.current
    if (!state) return
    clearTimeout(state.timer)
    press.current = null
    if (state.active && drag) {
      patch(state.id, { start: drag.newStart })
      setDrag(null)
    }
  }

  const onTouchStart = (e) => {
    swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e) => {
    if (!swipe.current || press.current?.active) return
    const dx = e.changedTouches[0].clientX - swipe.current.x
    const dy = e.changedTouches[0].clientY - swipe.current.y
    swipe.current = null
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      setDay((d) => addDays(d, dx < 0 ? 1 : -1))
      setExpanded(null)
    }
  }

  const { title, week } = formatHeader(day)

  const actions = (item) =>
    expanded === item.id &&
    !isPast && (
      <div className="actions" onPointerDown={(e) => e.stopPropagation()}>
        {item.start ? (
          <label>
            提醒
            <select value={item.remind ?? ''} onChange={(e) => setRemind(item, e.target.value)} aria-label="提醒提前量">
              <option value="">不提醒</option>
              <option value="0">准时</option>
              <option value="5">提前5分钟</option>
              <option value="15">提前15分钟</option>
            </select>
          </label>
        ) : (
          <label>
            定时间
            <input type="time" aria-label="设定时间" onChange={(e) => e.target.value && patch(item.id, { start: e.target.value })} />
          </label>
        )}
        <button className="delete" onClick={() => remove(item)}>删除</button>
      </div>
    )

  const card = (item) => (
    <div
      className={`card${drag?.id === item.id ? ' dragging' : ''}`}
      style={drag?.id === item.id ? { transform: `translateY(${drag.dy * 0.6}px)` } : undefined}
      onPointerDown={(e) => onCardPointerDown(e, item)}
      onPointerMove={onCardPointerMove}
      onPointerUp={onCardPointerUp}
      onPointerCancel={onCardPointerUp}
      onClick={() => !isPast && setExpanded(expanded === item.id ? null : item.id)}
    >
      <button
        className="check"
        aria-label={item.done ? '标记未完成' : '标记完成'}
        disabled={isPast}
        onClick={(e) => {
          e.stopPropagation()
          toggle(item)
        }}
      >
        {item.done ? '✓' : ''}
      </button>
      <div className="card-text">
        <h2>{item.title}</h2>
        {(item.start || item.note) && (
          <p>
            {drag?.id === item.id ? drag.newStart : item.start}
            {item.end && `–${item.end}`}
            {item.note && ` · ${item.note}`}
            {item.remind !== null && item.start && ` · 提醒${item.remind === 0 ? '准时' : `提前${item.remind}分`}`}
          </p>
        )}
        {actions(item)}
      </div>
    </div>
  )

  return (
    <main className="phone" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <header>
        <div className="header-top">
          <p className="app-name">NowThread 现在线</p>
          <div className="header-tools">
            <a className="header-link" href="/about.html">关于</a>
            <button onClick={exportJSON}>导出</button>
            <button onClick={() => fileRef.current?.click()}>导入</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files[0] && importJSON(e.target.files[0])} />
          </div>
        </div>
        <div className="date-nav">
          <button aria-label="前一天" onClick={() => setDay(addDays(day, -1))}>‹</button>
          <h1>{title} <span>{week}</span></h1>
          <button aria-label="后一天" onClick={() => setDay(addDays(day, 1))}>›</button>
          {!isToday && <button className="today-btn" onClick={() => setDay(today)}>回到今天</button>}
        </div>
        {isPast && <p className="readonly">只读回看</p>}
      </header>

      <section className={`timeline${dayItems.length === 0 ? ' empty-day' : ''}`} aria-label="时间线">
        {dayItems.map((item, i) => (
          <div key={item.id}>
            {i === nowIndex && (
              <div className="now-line" aria-label={`现在 ${nowHHMM}`}>
                <span className="now-dot" />
                <span className="now-label">{nowHHMM}</span>
              </div>
            )}
            <article className={`row${item.done ? ' done' : ''}`}>
              <time>{drag?.id === item.id ? drag.newStart : item.start}</time>
              <span className="node" />
              {card(item)}
            </article>
          </div>
        ))}
        {nowIndex === -1 && (
          <div className="now-line">
            <span className="now-dot" />
            <span className="now-label">{nowHHMM}</span>
          </div>
        )}
        {dayItems.length === 0 && unscheduled.length === 0 && (
          <p className="empty">{isPast ? '这一天没有记录' : '这一天还没有待办，在下面添加第一条'}</p>
        )}
      </section>

      {unscheduled.length > 0 && (
        <section className="unscheduled">
          <h3>未定</h3>
          {unscheduled.map((item) => (
            <article key={item.id} className={`unscheduled-row${item.done ? ' done' : ''}`}>{card(item)}</article>
          ))}
        </section>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button onClick={() => { toast.undo(); setToast(null) }}>撤销</button>
          )}
        </div>
      )}

      {!isPast && (
        <form className="quick-add" onSubmit={(e) => { e.preventDefault(); add() }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="15:00 交作业" aria-label="快速添加" />
          <button type="submit">添加</button>
        </form>
      )}
    </main>
  )
}
