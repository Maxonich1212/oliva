import { motion } from 'framer-motion'
import { ChevronRight, PauseCircle, RotateCcw } from 'lucide-react'
import { Sheet } from './ui'
import { FEELS } from './FeelPrompt'
import { useStore, toast } from '../lib/store'
import { settings, saveSettings, todayKey, addDays, mondayOf, fmtDay, weekdayShort, phase } from '../lib/plan'
import { SLOT_NAME } from '../data/recipes'
import { TESTS } from '../data/stage2'
import { testWeek, testRec, testMonday, testsStart, verdict, rateDose, skipTest, testsSummary, DOSE_DAYS, BAD } from '../lib/tests'

const COLOR = { ok: 'var(--olive)', limit: 'var(--honey)', no: 'var(--terra)', skip: 'var(--muted)', going: 'var(--euca)', wait: 'var(--muted)' }
const WHEN = { b: 'с завтраком', l: 'с обедом', s: 'с полдником', d: 'с ужином' }

const setPause = (mon, on) => {
  const cur = settings().testPauses || []
  saveSettings({ testPauses: on ? [...new Set([...cur, mon])].sort() : cur.filter((x) => x !== mon) })
}

// Три порции недели с оценкой каждой
function Doses({ test, mon }) {
  const today = todayKey()
  const r = testRec(test.id).r || {}
  const badAt = [1, 2, 3].find((n) => r[n] >= BAD)
  return (
    <div className="stack" style={{ gap: 10 }}>
      {test.doses.map((_, i) => {
        const n = i + 1
        const k = addDays(mon, DOSE_DAYS[i])
        const off = badAt && n > badAt
        const canRate = !off && k <= today
        return (
          <div key={n} style={{ opacity: off ? 0.45 : 1 }}>
            <div className="row between" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 10 }}>
                <span className="num" style={{ width: 44, fontWeight: 800, fontSize: 13, color: k === today ? 'var(--olive)' : 'var(--muted)' }}>{weekdayShort(k)} {k.slice(8).replace(/^0/, '')}</span>
                <span className="small" style={{ fontWeight: 650, textDecoration: off ? 'line-through' : 'none' }}>{test.text[i]}</span>
              </div>
              {k === today && !off && <span className="tag">сегодня</span>}
            </div>
            {canRate && (
              <div className="row" style={{ gap: 6, marginTop: 8, paddingLeft: 54 }}>
                {FEELS.map(([s, e, l]) => (
                  <motion.button
                    key={s}
                    whileTap={{ scale: 0.88 }}
                    aria-label={`${test.text[i]}: ${l}`}
                    aria-pressed={r[n] === s}
                    onClick={() => rateDose(test.id, n, r[n] === s ? null : s)}
                    style={{ flex: 1, padding: '6px 0', borderRadius: 12, background: r[n] === s ? 'var(--olive-soft)' : 'var(--card2)', boxShadow: r[n] === s ? 'inset 0 0 0 2px var(--olive)' : 'none' }}
                  >
                    <div style={{ fontSize: 20 }}>{e}</div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--ink2)' }}>{l}</div>
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// Вывод по группе
function Result({ test }) {
  const v = verdict(test.id)
  if (!['ok', 'limit', 'no'].includes(v.level)) return null
  const text = v.level === 'ok' ? test.ok : v.level === 'limit' ? `Меньшая порция прошла спокойно, большая нет. Держись порции «${test.text[testRec(test.id).r[2] >= BAD ? 0 : 1]}».` : test.bad
  return (
    <div className="card flat small" style={{ padding: 12 }}>
      <b style={{ color: COLOR[v.level] }}>{v.label[0].toUpperCase() + v.label.slice(1)}.</b> {text}
      {v.level !== 'ok' && <div className="muted" style={{ marginTop: 6 }}>Больше порций на этой неделе не нужно. Дай животу успокоиться 2–3 дня. Если к понедельнику не прошло, перенеси следующую пробу на неделю.</div>}
      {v.level === 'ok' && <div className="muted" style={{ marginTop: 6 }}>До конца всех проб в обычное меню пока не добавляй, иначе следующая проба будет неясной.</div>}
    </div>
  )
}

// Карточка на «Сегодня»: что проверяем на этой неделе
export function TestCard({ day, onAll }) {
  useStore((s) => s.records)
  const st = settings()
  const p = phase(day, st)
  if (!p || p.stage !== 2) return null
  const mon = mondayOf(day)
  const w = testWeek(mon, st)
  const box = (emoji, title, sub, children) => (
    <div className="card stack" style={{ marginTop: 14, gap: 12 }}>
      <button className="row" style={{ gap: 12, width: '100%', textAlign: 'left' }} onClick={onAll}>
        <span style={{ fontSize: 26 }}>{emoji}</span>
        <div className="grow">
          <div className="h3">{title}</div>
          <div className="tiny muted">{sub}</div>
        </div>
        <ChevronRight size={18} className="muted" />
      </button>
      {children}
    </div>
  )
  if (w.kind === 'soft') return box('🌱', 'Мягкий старт', `Пробы продуктов начнутся ${fmtDay(w.first)}. Пока просто едим по меню`)
  if (w.kind === 'done') {
    const s = testsSummary()
    return box('🎉', 'Пробы закончены', `Подошло: ${s.all.filter((x) => x.v.level === 'ok').length} из ${s.total}. Открой свой список продуктов`)
  }
  if (w.kind === 'pause')
    return box('🫶', 'Неделя отдыха', 'Без проб, только обычное меню', (
      <button className="btn sm" onClick={() => setPause(mon, false)}><RotateCcw size={15} /> Вернуть пробу на эту неделю</button>
    ))
  const t = w.test
  const rated = Object.keys(testRec(t.id).r || {}).length > 0
  return box(t.emoji, `Проба недели: ${t.food}`, `${t.name} · ${WHEN[t.slot]} · пн, ср, пт`, (
    <>
      <div className="small" style={{ color: 'var(--ink2)' }}>{t.how}</div>
      {t.warn && <div className="small" style={{ color: 'var(--terra)' }}>{t.warn}</div>}
      <Doses test={t} mon={mon} />
      <div className="tiny muted">Оценивай на следующее утро: реакция бывает и через сутки.</div>
      <Result test={t} />
      {!rated && (
        <button className="btn ghost sm" onClick={() => { setPause(mon, true); toast('Перенесла пробу на следующую неделю') }}>
          <PauseCircle size={15} /> Перенести на неделю
        </button>
      )}
    </>
  ))
}

// Все пробы и личный список «можно / нельзя»
export function TestsSheet({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title="Пробы продуктов">
      {open && <All />}
    </Sheet>
  )
}

function All() {
  useStore((s) => s.records)
  const st = settings()
  const s = testsSummary()
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="small" style={{ color: 'var(--ink2)' }}>
        Цель — узнать, что именно не подходит тебе, и вернуть всё остальное. Одна группа в неделю, три порции: в понедельник, среду и пятницу. Первая проба — {fmtDay(testsStart(st))}.
      </div>
      <div className="list">
        {TESTS.map((t) => {
          const v = verdict(t.id)
          const mon = testMonday(t.id, st)
          const skip = v.level === 'skip'
          return (
            <div key={t.id} className="li" style={{ alignItems: 'flex-start' }}>
              <span style={{ fontSize: 24, width: 30 }}>{t.emoji}</span>
              <div className="grow">
                <div style={{ fontWeight: 700 }}>{t.food[0].toUpperCase() + t.food.slice(1)}</div>
                <div className="tiny muted">{[t.food.includes(t.name.toLowerCase()) ? '' : t.name, mon && `с ${fmtDay(mon)}`, SLOT_NAME[t.slot].toLowerCase(), t.text.join(' → ')].filter(Boolean).join(' · ')}</div>
                <div className="small" style={{ fontWeight: 700, color: COLOR[v.level], marginTop: 3 }}>{v.level === 'wait' && mon && addDays(mon, 7) <= todayKey() ? 'неделя прошла, оценок нет' : v.label}</div>
                {v.level === 'ok' && <div className="tiny" style={{ color: 'var(--ink2)' }}>{t.ok}</div>}
                {v.level === 'no' && <div className="tiny" style={{ color: 'var(--ink2)' }}>{t.bad}</div>}
              </div>
              {['wait', 'skip'].includes(v.level) && (
                <button className="tiny muted" style={{ fontWeight: 700, padding: 8 }} onClick={() => skipTest(t.id, !skip)}>{skip ? 'вернуть' : 'пропустить'}</button>
              )}
            </div>
          )
        })}
      </div>
      <div className="card flat stack small" style={{ gap: 6 }}>
        <div className="h3">Как проверять</div>
        <div>• Остальное меню не меняй, иначе непонятно, на что отреагировал живот.</div>
        <div>• «Чуть-чуть» — это нормально, продолжай. «Вздутие» или «Сильно» — останавливаемся, следующих порций не нужно.</div>
        <div>• Неделя выдалась тяжёлой, застолье или болезнь — перенеси пробу.</div>
        <div>• Что не подошло сейчас, можно проверить снова через 2–3 месяца.</div>
      </div>
      <div className="card flat small" style={{ color: 'var(--ink2)' }}>
        <b style={{ color: 'var(--terra)' }}>К врачу, не дожидаясь конца этапа:</b> сильная боль, кровь в стуле, рвота, температура, вес падает без причины или изжога чаще двух раз в неделю.
      </div>
      <div className="tiny muted">Порции — по материалам Monash University и NHS, порядок согласуй с врачом, который назначил диету. Готово {s.done} из {s.total}.</div>
    </div>
  )
}
