// Демо-данные: как будто человек уже неделю идёт по плану.
// Все цифры — примеры, не чьи-то настоящие данные.
import { putMany, get } from './store'
import { todayKey, addDays, parseKey, mondayOf, dayMeals, diffDays, DEFAULTS, withStage } from './plan'
import { testMonday, DOSE_DAYS } from './tests'
import { TESTS } from '../data/stage2'

// детерминированный «случай», чтобы демо выглядело одинаково
let seed = 7
const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)

export function seedDemo() {
  if (get('settings')) return
  const today = todayKey()
  // то же меню и та же дата старта, что в основном приложении
  const start = diffDays(today, DEFAULTS.startDate) >= 0 ? DEFAULTS.startDate : addDays(mondayOf(today), -7)
  const w = []
  const put = (id, kind, data) => w.push({ id, kind, data })

  put('settings', 'settings', { onboarded: true, startDate: start, height: 165, startWeight: 72, goalWeight: 62, feelMode: 'every', pushOn: false })

  const st = withStage({ ...defaults(), startDate: start })
  const days = diffDays(today, start)
  // прошедшие дни: почти всё съедено, вздутие постепенно уходит
  for (let i = 0; i <= days; i++) {
    const k = addDays(start, i)
    // настройки ещё не записаны, поэтому план считаем от даты старта явно
    const ms = dayMeals(k, st)
    if (!ms) continue
    const isToday = k === today
    ms.forEach((m, j) => {
      if (isToday && j > 0) return
      const skip = !isToday && i === 3 && m.slot === 's'
      put(`meal:${k}:${m.slot}`, 'meal', { status: skip ? 'skipped' : 'eaten', at: parseKey(k).getTime() + (8 + j * 4) * 3600e3 })
      if (skip) return
      const base = Math.max(0, 1.8 - i * 0.09)
      const score = Math.max(0, Math.min(3, Math.round(base + (rnd() - 0.5) * 1.4)))
      if (rnd() < 0.8) put(`feel:${k}:${m.slot}`, 'feel', { score, tags: score >= 2 ? ['Газы'] : score === 1 ? ['Тяжесть'] : [], at: Date.now() })
    })
    put('water:' + k, 'water', { n: isToday ? 3 : 5 + Math.round(rnd() * 3) })
  }

  // пробы второго этапа, которые уже прошли: для примера чеснок на полной порции не подошёл
  for (const t of TESTS) {
    const mon = testMonday(t.id, st)
    const r = {}
    DOSE_DAYS.forEach((d, i) => {
      if (addDays(mon, d) < today) r[i + 1] = t.id === 'garlic' && i === 2 ? 2 : 0
    })
    if (Object.keys(r).length) put('test:' + t.id, 'test', { r })
  }

  // вес по понедельникам: около −0,6 кг в неделю
  for (let wk = 0; wk * 7 <= days; wk++) {
    put('body:' + addDays(start, wk * 7), 'body', { kg: Math.round((72 - wk * 0.6 - (wk ? rnd() * 0.2 : 0)) * 10) / 10, waist: Math.round((86 - wk * 0.8) * 10) / 10 })
  }

  // анализы «до старта» — примерные значения
  put('lab:' + addDays(start, -10), 'lab', { chol: 6.0, tg: 3.4, hdl: 1.0, ldl: 3.6, glu: 5.0 })

  // запасы дома
  const stock = { tvorog: 180, yogurt: 300, kefir: 900, milk: 1000, egg: 6, oats: 450, rice: 600, buckwheat: 700, quinoa: 300, carrot: 500, cucumber: 300, potato: 800, chicken: 300, walnut: 80, chia: 150, dark_choc: 60, banana: 2, kiwi: 3 }
  for (const [id, qty] of Object.entries(stock)) put('pantry:' + id, 'pantry', { qty })
  for (const id of ['olive_oil', 'salt', 'pepper', 'soy', 'cinnamon', 'paprika', 'herbs', 'chia', 'maple']) put('pantry:' + id, 'pantry', { ...(stock[id] ? { qty: stock[id] } : {}), have: true })

  // своё в списке покупок и пара сделанных заготовок
  put('extra:demo-water', 'extra', { name: 'Вода 5 л', at: Date.now() })
  put('prep:' + mondayOf(today), 'prep', { done: { 'boxes': true, 'eggs': true } })

  putMany(w)
}

const defaults = () => ({
  repeat: true,
  times: { wd: { b: '07:00', l: '12:30', s: '16:00', d: '19:30' }, we: { b: '10:00', l: '14:00', s: '17:00', d: '20:00' } },
  feelMode: 'every',
})
