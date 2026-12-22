import { useEffect, useRef, useState } from 'react'
import { Count, Leaves, Tick } from '../components/Motion'
import { motion, AnimatePresence } from 'framer-motion'
import { Settings, ChevronLeft, ChevronRight, CheckCheck, Moon, Briefcase, ShoppingBasket, CloudOff, Cloud, RefreshCw } from 'lucide-react'
import { useStore, get, put } from '../lib/store'
import { settings, dayMeals, dayTotals, phase, phaseLabel, planAt, markDay, fmtDay, weekday, addDays, todayKey, parseKey, mondayOf, weekdayShort, prepFor, setStatus, diffDays } from '../lib/plan'
import { TestCard, TestsSheet } from '../components/Tests'
import { SLOT_NAME } from '../data/recipes'
import { MealSheet, markEaten } from '../components/MealSheet'
import { Macro, Sheet } from '../components/ui'
import { tasksN, plural } from '../lib/text'
import { feelId, FEELS } from '../components/FeelPrompt'
import { PrepSheet, usePrep } from '../components/PrepSheet'

const cap = (s) => s[0].toUpperCase() + s.slice(1)

export default function Today({ day, setDay, openSettings, goShop }) {
  useStore((s) => s.records)
  const sync = useStore((s) => s.sync)
  const user = useStore((s) => s.user)
  const [sel, setSel] = useState(null)
  const [prepOpen, setPrepOpen] = useState(false)
  const [testsOpen, setTestsOpen] = useState(false)
  const prepInfo = usePrep()
  const st = settings()
  const meals = dayMeals(day, st)
  const ph = phase(day, st)
  const note = planAt(day, st)?.note
  const today = todayKey()
  const plan = dayTotals(meals)
  const eaten = dayTotals(meals, true)
  const tomorrow = addDays(day, 1)
  const prep = prepFor(tomorrow, st)
  const tMeals = dayMeals(tomorrow, st)
  const tDinner = tMeals?.[3]

  // все четыре приёма отмечены только что — маленький праздник
  const [leaves, setLeaves] = useState(0)
  const doneN = meals ? meals.filter((m) => m.status === 'eaten').length : 0
  const prevDone = useRef({ day, n: doneN })
  useEffect(() => {
    const p = prevDone.current
    if (p.day === day && p.n < 4 && doneN === 4) setLeaves(Date.now())
    prevDone.current = { day, n: doneN }
  }, [day, doneN])

  return (
    <div>
      <header className="row between" style={{ marginTop: 6 }}>
        <div className="eyebrow">
          {ph ? phaseLabel(day, st) : `До старта ${diffDays(st.startDate, day)} дн.`}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span title={sync.error || ''} className="muted" style={{ display: 'grid' }}>
            {!user ? <CloudOff size={17} /> : sync.status === 'syncing' ? <RefreshCw size={16} className="spin" /> : sync.status === 'error' ? <CloudOff size={17} color="var(--terra)" /> : <Cloud size={17} />}
          </span>
          <button className="icon-btn" onClick={openSettings} aria-label="Настройки">
            <Settings size={19} />
          </button>
        </div>
      </header>
      <h1 className="h1" style={{ marginTop: 6, fontSize: 27 }}>
        {day === today ? 'Сегодня' : day === addDays(today, 1) ? 'Завтра' : day === addDays(today, -1) ? 'Вчера' : cap(weekday(day))}
        <span style={{ color: 'var(--muted)', fontWeight: 500 }}>, {fmtDay(day)}</span>
      </h1>

      <WeekStrip day={day} setDay={setDay} st={st} />

      {!meals ? (
        <BeforeStart st={st} setDay={setDay} goShop={goShop} onPrep={prepInfo.left.length ? () => setPrepOpen(true) : null} />
      ) : (
        <div key={day} className="enter">
          {day === today && ph.stage === 1 && ph.after && (
            <motion.button whileTap={{ scale: 0.98 }} className="card row" style={{ marginTop: 16, gap: 12, width: '100%', textAlign: 'left', background: 'var(--olive-soft)', boxShadow: 'none' }} onClick={() => setTestsOpen(true)}>
              <span style={{ fontSize: 26 }}>🎉</span>
              <div className="grow">
                <div className="h3">Первый месяц пройден</div>
                <div className="tiny" style={{ color: 'var(--ink2)' }}>Второй этап начнётся {fmtDay(st.stage2)}: новые быстрые блюда и возвращение продуктов. До этого повторяем меню</div>
              </div>
              <ChevronRight size={18} className="muted" />
            </motion.button>
          )}
          {day === today && <Yesterday today={today} open={() => setDay(addDays(today, -1))} />}
          {note && <div className="card flat small" style={{ marginTop: 14 }}>🎄 {note}</div>}

          <motion.div layout className="card" style={{ marginTop: 16 }}>
            <div className="row between" style={{ alignItems: 'flex-end' }}>
              <div>
                <div className="eyebrow">План на день</div>
                <div className="num" style={{ fontFamily: 'var(--serif)', fontSize: 34, fontWeight: 600, lineHeight: 1.1, marginTop: 4 }}>
                  <Count value={plan.k} /> <span className="small muted" style={{ fontFamily: 'var(--sans)' }}>ккал</span>
                </div>
              </div>
              <div className="small muted num" style={{ textAlign: 'right' }}>
                съедено
                <div style={{ fontWeight: 800, color: 'var(--ink)', fontSize: 16 }}><Count value={eaten.k} /></div>
              </div>
            </div>
            <div className="bar" style={{ margin: '12px 0 14px' }}>
              <motion.i initial={false} animate={{ width: `${Math.min(100, (eaten.k / Math.max(1, plan.k)) * 100)}%` }} />
            </div>
            <Macro nut={plan} />
          </motion.div>

          {day === today && [0, 6].includes(parseKey(day).getDay()) && prepInfo.left.length > 0 && (
            <motion.button whileTap={{ scale: 0.98 }} className="card row" style={{ marginTop: 14, gap: 12, width: '100%', textAlign: 'left', background: 'var(--honey-soft)', boxShadow: 'none' }} onClick={() => setPrepOpen(true)}>
              <span style={{ fontSize: 26 }}>🧺</span>
              <div className="grow">
                <div className="h3">День заготовок</div>
                <div className="tiny" style={{ color: 'var(--ink2)' }}>{tasksN(prepInfo.left.length)} · ≈ {prepInfo.minutes} мин — и будни станут проще</div>
              </div>
              <ChevronRight size={18} className="muted" />
            </motion.button>
          )}

          <div className="stack" style={{ marginTop: 14, gap: 10 }}>
            {meals.map((m) => (
              <MealCard key={m.slot} m={m} onOpen={() => setSel({ k: m.k, slot: m.slot })} />
            ))}
          </div>
          {day <= today && meals.filter((m) => !m.status).length > 1 && (
            <button className="btn block" style={{ marginTop: 10 }} onClick={() => dayDone(day)}>
              <CheckCheck size={18} /> Весь день по плану
            </button>
          )}

          <TestCard day={day} onAll={() => setTestsOpen(true)} />
          <Water day={day} />

          {(prep.length > 0 || tDinner?.portions === 2 || tMeals?.[1]?.recipe?.togo) && day >= today && (
            <div className="card flat" style={{ marginTop: 14 }}>
              <div className="row" style={{ gap: 8, marginBottom: 8 }}>
                <Moon size={17} color="var(--euca)" />
                <div className="h3">Вечером — к завтра</div>
              </div>
              <div className="stack small" style={{ gap: 6 }}>
                {prep.map((p, i) => (
                  <div key={i}>• {p.text} <span className="muted">({SLOT_NAME[p.m.slot].toLowerCase()})</span></div>
                ))}
                {meals[3]?.portions === 2 && <div>• Ужин готовь на 2 порции — вторую в контейнер на обед</div>}
                {tMeals?.[1]?.recipe?.togo && tMeals[1].leftover && (
                  <div className="row" style={{ gap: 6 }}><Briefcase size={14} /> Утром не забудь контейнер с обедом</div>
                )}
              </div>
            </div>
          )}

          <FeelDay meals={meals} />
        </div>
      )}
      <MealSheet sel={sel} onClose={() => setSel(null)} />
      <PrepSheet open={prepOpen} onClose={() => setPrepOpen(false)} />
      <Leaves run={leaves} onDone={() => setLeaves(0)} />
      <TestsSheet open={testsOpen} onClose={() => setTestsOpen(false)} />
    </div>
  )
}

// Отметить весь день одной кнопкой и один раз спросить про самочувствие
function dayDone(k) {
  markDay(k)
  if (settings().feelMode !== 'off') window.dispatchEvent(new CustomEvent('oliva:feel', { detail: { k, slot: 'd', day: true } }))
}

// Вчера ничего не отмечено — предложить закрыть день одним касанием
function Yesterday({ today, open }) {
  const k = addDays(today, -1)
  const ms = dayMeals(k)
  if (!ms || ms.some((m) => m.status) || get('dayskip:' + k)) return null
  return (
    <div className="card stack" style={{ marginTop: 14, gap: 10, padding: 14 }}>
      <div className="h3">Вчера ела по меню?</div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn sm primary grow" onClick={() => dayDone(k)}>Да, всё</button>
        <button className="btn sm grow" onClick={open}>Частично</button>
        <button className="btn sm grow" onClick={() => put('dayskip:' + k, 'dayskip', { at: Date.now() })}>Нет</button>
      </div>
    </div>
  )
}

// День из «Меню»: открывается шторкой поверх меню, без перехода на вкладку «Сегодня»
export function DaySheet({ day, onClose }) {
  const [sel, setSel] = useState(null)
  useStore((s) => s.records)
  const meals = day ? dayMeals(day) : null
  const plan = dayTotals(meals)
  const eaten = dayTotals(meals, true)
  return (
    <>
      <Sheet open={!!day} onClose={onClose} title={day ? `${cap(weekday(day))}, ${fmtDay(day)}` : ''}>
        {day && meals && (
          <div className="stack" style={{ gap: 10 }}>
            <div className="eyebrow" style={{ marginTop: -6 }}>{phaseLabel(day)}</div>
            {planAt(day)?.note && <div className="card flat small">🎄 {planAt(day).note}</div>}
            <div className="card row between" style={{ padding: 14 }}>
              <div>
                <div className="num" style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 600, lineHeight: 1.1 }}>
                  {Math.round(plan.k)} <span className="small muted" style={{ fontFamily: 'var(--sans)' }}>ккал</span>
                </div>
                <div className="tiny muted" style={{ marginTop: 4 }}>Б {Math.round(plan.p)} · Ж {Math.round(plan.f)} · У {Math.round(plan.c)}</div>
              </div>
              {eaten.k > 0 && <div className="small muted num" style={{ textAlign: 'right' }}>съедено<div style={{ fontWeight: 800, color: 'var(--ink)' }}>{Math.round(eaten.k)}</div></div>}
            </div>
            {meals.map((m) => (
              <MealCard key={m.slot} m={m} onOpen={() => setSel({ k: m.k, slot: m.slot })} />
            ))}
          </div>
        )}
      </Sheet>
      <MealSheet sel={sel} onClose={() => setSel(null)} />
    </>
  )
}

function MealCard({ m, onOpen }) {
  const it = m.recipe || m.ready
  const done = m.status === 'eaten'
  const skip = m.status === 'skipped'
  const feel = get(feelId(m.k, m.slot))
  const [pop, setPop] = useState(false)
  return (
    <motion.div layout whileTap={{ scale: 0.985 }} className="card row" style={{ padding: 12, gap: 12, opacity: skip ? 0.55 : 1 }} onClick={onOpen}>
      <div className={'dish ' + m.slot} style={{ filter: done ? 'saturate(.6)' : 'none' }}>{it.emoji}</div>
      <div className="grow">
        <div className="row" style={{ gap: 6 }}>
          <span className="eyebrow" style={{ fontSize: 11 }}>{SLOT_NAME[m.slot]}</span>
          <span className="tiny muted num">{m.time}</span>
          {feel && <span style={{ fontSize: 12 }}>{FEELS[feel.score][1]}</span>}
        </div>
        <div style={{ fontWeight: 650, fontSize: 15, lineHeight: 1.3, marginTop: 2, textDecoration: skip ? 'line-through' : 'none' }}>{it.name}</div>
        <div className="tiny muted" style={{ marginTop: 3 }}>
          {Math.round(m.nut.k)} ккал · Б {Math.round(m.nut.p)}
          {m.leftover ? ' · из вчерашнего ужина' : m.recipe ? ` · ${m.recipe.time} мин` : ' · из магазина'}
          {m.slot === 'd' && m.portions === 2 ? ' · ×2 порции' : ''}
          {m.swapped ? ' · замена' : ''}
        </div>
        {m.test && <div className="tiny" style={{ marginTop: 4, fontWeight: 700, color: 'var(--euca)' }}>{m.test.test.emoji} + проба: {m.test.text}</div>}
      </div>
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={(e) => {
          e.stopPropagation()
          setPop(!done)
          if (done) setStatus(m, null)
          else markEaten(m)
        }}
        aria-label="Съела"
        aria-pressed={done}
        className={pop ? 'pop' : ''}
        style={{
          width: 40, height: 40, borderRadius: 14, display: 'grid', placeItems: 'center', flex: 'none',
          background: done ? 'var(--olive)' : 'var(--card2)', color: done ? 'var(--on-olive)' : 'var(--muted)',
          boxShadow: done ? 'none' : 'inset 0 0 0 1.5px var(--line)',
        }}
      >
        <Tick on={done} />
      </motion.button>
    </motion.div>
  )
}

function WeekStrip({ day, setDay, st }) {
  const mon = mondayOf(day)
  const today = todayKey()
  return (
    <div className="row" style={{ marginTop: 14, gap: 4 }}>
      <button className="icon-btn plain" style={{ width: 28 }} onClick={() => setDay(addDays(day, -7))} aria-label="Неделя назад">
        <ChevronLeft size={18} />
      </button>
      <div className="row grow" style={{ gap: 4 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const k = addDays(mon, i)
          const ms = dayMeals(k, st)
          const eaten = ms ? ms.filter((m) => m.status === 'eaten').length : 0
          const on = k === day
          return (
            <motion.button
              key={k}
              whileTap={{ scale: 0.92 }}
              onClick={() => setDay(k)}
              style={{
                flex: 1, padding: '8px 0 7px', borderRadius: 16, position: 'relative',
                color: on ? 'var(--on-olive)' : k === today ? 'var(--olive)' : 'var(--ink2)',
              }}
            >
              {on && <motion.span layoutId="daypill" style={{ position: 'absolute', inset: 0, background: 'var(--olive)', borderRadius: 16 }} transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
              <span style={{ position: 'relative', display: 'block' }}>
                <span className="tiny" style={{ fontWeight: 700, opacity: 0.75 }}>{weekdayShort(k)}</span>
                <span style={{ display: 'block', fontWeight: 800, fontSize: 16 }}>{parseKey(k).getDate()}</span>
                <span style={{ display: 'flex', gap: 2, justifyContent: 'center', marginTop: 3, height: 4 }}>
                  {ms && [0, 1, 2, 3].map((j) => (
                    <i key={j} style={{ width: 4, height: 4, borderRadius: 2, background: j < eaten ? (on ? 'var(--on-olive)' : 'var(--olive)') : on ? 'rgba(255,255,255,.35)' : 'var(--line)' }} />
                  ))}
                </span>
              </span>
            </motion.button>
          )
        })}
      </div>
      <button className="icon-btn plain" style={{ width: 28 }} onClick={() => setDay(addDays(day, 7))} aria-label="Неделя вперёд">
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

function BeforeStart({ st, setDay, goShop, onPrep }) {
  return (
    <div className="card stack" style={{ marginTop: 16, gap: 14, padding: 20 }}>
      <div style={{ fontSize: 40 }}>🌱</div>
      <h2 className="h2">Старт — {weekday(st.startDate)}, {fmtDay(st.startDate)}</h2>
      <div className="small" style={{ color: 'var(--ink2)' }}>
        Перед стартом отметь в «Запасах», что уже есть дома, — и список покупок на первые дни посчитается сам.
      </div>
      <button className="btn primary" onClick={goShop}>
        <ShoppingBasket size={18} /> Список покупок на старт
      </button>
      {onPrep && (
        <button className="btn terra" onClick={onPrep}>🧺 Заготовки на первую неделю</button>
      )}
      <button className="btn" onClick={() => setDay(st.startDate)}>Посмотреть первый день</button>
    </div>
  )
}

// Вода: 8 стаканов по 250 мл — помогает при отёках и запорах
function Water({ day }) {
  const n = get('water:' + day)?.n || 0
  const set = (v) => put('water:' + day, 'water', { n: Math.max(0, Math.min(12, v)) })
  return (
    <div className="card" style={{ marginTop: 14, padding: 14 }}>
      <div className="row between">
        <div>
          <div className="h3">Вода</div>
          <div className="tiny muted num">{String(n * 0.25).replace('.', ',')} из 2 л</div>
        </div>
        <button className="btn ghost sm" onClick={() => set(n - 1)} disabled={!n}>−1</button>
      </div>
      <div className="row" style={{ gap: 6, marginTop: 10 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <motion.button
            key={i}
            whileTap={{ scale: 0.8 }}
            onClick={() => set(i < n ? i : i + 1)}
            aria-label={`Стакан ${i + 1}`}
            style={{ flex: 1, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center', background: i < n ? 'var(--euca-soft)' : 'var(--card2)', boxShadow: i < n ? 'none' : 'inset 0 0 0 1px var(--line)' }}
          >
            <motion.svg width="14" height="18" viewBox="0 0 14 18" initial={false} animate={{ scale: i < n ? 1 : 0.85, opacity: i < n ? 1 : 0.35 }}>
              <path d="M7 1 C7 1 1 8 1 11.5 A6 6 0 0 0 13 11.5 C13 8 7 1 7 1 Z" fill={i < n ? 'var(--euca)' : 'var(--muted)'} />
            </motion.svg>
          </motion.button>
        ))}
      </div>
    </div>
  )
}

function FeelDay({ meals }) {
  const fs = meals.map((m) => get(feelId(m.k, m.slot))).filter(Boolean)
  if (!fs.length) return null
  const avg = fs.reduce((a, f) => a + f.score, 0) / fs.length
  const f = FEELS[Math.round(avg)]
  return (
    <div className="row muted small" style={{ justifyContent: 'center', marginTop: 16, gap: 6 }}>
      <span style={{ fontSize: 18 }}>{f[1]}</span> Самочувствие за день: {f[2].toLowerCase()}
    </div>
  )
}
