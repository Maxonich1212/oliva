// Пробы продуктов на втором этапе: расписание, оценка порций и вывод «подошло / до такой-то порции / не подходит».
import { get, put } from './store'
import { addDays, diffDays, mondayOf } from './dates'
import { TESTS, TEST_BY, SOFT_WEEKS } from '../data/stage2'

export const DOSE_DAYS = [0, 2, 4] // пн, ср, пт
export const BAD = 2 // с этой оценки («Вздутие») пробу останавливаем

export const testRec = (id) => get('test:' + id) || {}
const save = (id, part) => put('test:' + id, 'test', { ...testRec(id), ...part })

export const testsStart = (st) => addDays(mondayOf(st.stage2), SOFT_WEEKS * 7)
const paused = (st) => st.testPauses || []

// Что на неделе, которая начинается с понедельника mon
export function testWeek(mon, st) {
  const first = testsStart(st)
  const w = Math.round(diffDays(mon, first) / 7)
  if (w < 0) return { kind: 'soft', first }
  if (paused(st).includes(mon)) return { kind: 'pause', mon }
  const shift = paused(st).filter((p) => p >= first && p < mon).length
  const test = TESTS[w - shift]
  return test ? { kind: 'test', test, mon } : { kind: 'done' }
}

// Понедельник недели, на которую назначена проба
export function testMonday(id, st) {
  let mon = testsStart(st)
  for (let i = 0; i < TESTS.length + paused(st).length + 1; i++) {
    const w = testWeek(mon, st)
    if (w.kind === 'test' && w.test.id === id) return mon
    mon = addDays(mon, 7)
  }
  return null
}

export function verdict(id) {
  const rec = testRec(id)
  const r = rec.r || {}
  if (rec.skip) return { level: 'skip', label: 'пропустила' }
  const bad = [1, 2, 3].find((i) => r[i] >= BAD)
  if (bad === 1) return { level: 'no', label: 'пока не подходит' }
  if (bad) return { level: 'limit', label: `можно до: ${TEST_BY[id].text[bad - 2]}` }
  if (r[3] != null) return { level: 'ok', label: 'подошло' }
  if (Object.keys(r).length) return { level: 'going', label: 'идёт проба' }
  return { level: 'wait', label: 'впереди' }
}

// Порция пробы на дату k (или null). active = false, если пробу уже остановили
export function testDose(k, st) {
  if (k < st.stage2) return null
  const mon = mondayOf(k)
  const i = DOSE_DAYS.indexOf(diffDays(k, mon))
  if (i < 0) return null
  const w = testWeek(mon, st)
  if (w.kind !== 'test') return null
  const rec = testRec(w.test.id)
  const stopped = !!rec.skip || [1, 2, 3].some((n) => n <= i && rec.r?.[n] >= BAD)
  return { test: w.test, n: i + 1, q: w.test.doses[i], text: w.test.text[i], active: !stopped, score: rec.r?.[i + 1] }
}

export function rateDose(id, n, score) {
  const r = { ...(testRec(id).r || {}) }
  if (score == null) delete r[n]
  else r[n] = score
  save(id, { r })
}
export const skipTest = (id, skip) => save(id, { skip: !!skip })

export const testsSummary = () => {
  const v = TESTS.map((t) => ({ t, v: verdict(t.id) }))
  return { all: v, done: v.filter((x) => ['ok', 'limit', 'no', 'skip'].includes(x.v.level)).length, total: TESTS.length }
}

// Для «Можно ли?»: к какой пробе относится продукт из справочника
const COVER = Object.fromEntries(TESTS.flatMap((t) => t.covers.map((c) => [c, t.id])))
export const testForFood = (name) => (COVER[name] ? TEST_BY[COVER[name]] : null)
