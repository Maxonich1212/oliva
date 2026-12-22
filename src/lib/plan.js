import { useStore, get, put, putMany, byKind } from './store'
import { ING } from '../data/ingredients'
import { REC } from '../data/recipes'
import { READY_BY } from '../data/ready'
import { planForDay, PLAN_DAYS } from '../data/menu'
import { WEEKS2, HOLIDAYS, STAGE2_DAYS, BRIDGE_DAYS } from '../data/stage2'
import { addDays, diffDays, isWeekend, todayKey } from './dates'
import { testDose } from './tests'

export * from './dates'

// ───── настройки ─────
export const DEFAULTS = {
  startDate: '2026-11-23',
  stage2Start: null, // null — считаем сами: через 5 недель после старта
  times: {
    wd: { b: '07:00', l: '12:30', s: '16:00', d: '19:30' },
    we: { b: '10:00', l: '14:00', s: '17:00', d: '20:00' },
  },
  feelMode: 'every', // every | dinner | off
  height: null,
  startWeight: null,
  goalWeight: null,
  onboarded: false,
}
export const settings = () => withStage({ ...DEFAULTS, ...(get('settings') || {}) })
// stage2 — действующая дата старта второго этапа (всегда задана)
export const withStage = (st) => ({ ...st, stage2: st.stage2Start || addDays(st.startDate, BRIDGE_DAYS) })
export const useSettings = () => useStore((s) => s.records.settings)
export function saveSettings(part) {
  put('settings', 'settings', { ...(get('settings') || {}), ...part })
}

// ───── этапы ─────
// Этап 1 — 28 дней Low FODMAP (потом меню повторяется до старта второго этапа).
// Этап 2 — 70 дней: мягкий старт и пробы продуктов. После него меню второго этапа идёт дальше по кругу.
export function phase(k, st = settings()) {
  if (k < st.startDate) return null
  if (k >= st.stage2) {
    const n = diffDays(k, st.stage2)
    return { stage: 2, n, len: STAGE2_DAYS, start: st.stage2, after: n >= STAGE2_DAYS }
  }
  const n = diffDays(k, st.startDate)
  return { stage: 1, n, len: PLAN_DAYS, start: st.startDate, after: n >= PLAN_DAYS }
}
export function phaseLabel(k, st = settings()) {
  const p = phase(k, st)
  if (!p) return ''
  if (p.stage === 1 && p.after) return `До второго этапа ${diffDays(st.stage2, k)} дн.`
  if (p.after) return 'Обычное питание'
  return `Этап ${p.stage} · день ${p.n + 1} из ${p.len} · неделя ${Math.floor(p.n / 7) + 1}`
}

// Меню на дату: { b, l, s, d, lFrom, note }
export function planAt(k, st = settings()) {
  const p = phase(k, st)
  if (!p) return null
  let r
  if (p.stage === 1) r = planForDay(p.n % PLAN_DAYS)
  else {
    const w = WEEKS2[Math.floor(p.n / 7) % WEEKS2.length]
    const i = p.n % 7
    const h = HOLIDAYS[k] || {}
    r = { b: h.b || w.b[i], s: h.s || w.s[i], d: h.d || w.d[i], note: h.note, lFrom: null }
    if (h.l) r.l = h.l
    else if (i === 6) r.l = w.sunLunch
    else {
      r.l = planAt(addDays(k, -1), st)?.d || w.sunLunch
      r.lFrom = 'prev'
    }
  }
  return mapPlan(r, st)
}

// ───── продукты/количества ─────
export const grams = (id, q) => (ING[id]?.unit === 'pc' ? q * ING[id].pw : q)
export function nutrition(amounts) {
  const t = { k: 0, p: 0, f: 0, c: 0 }
  for (const [id, q] of Object.entries(amounts)) {
    const i = ING[id]
    if (!i) continue
    const g = grams(id, q)
    t.k += (i.k * g) / 100
    t.p += (i.p * g) / 100
    t.f += (i.f * g) / 100
    t.c += (i.c * g) / 100
  }
  return t
}
export const baseAmounts = (rid) => Object.fromEntries((REC[rid]?.ing || []).map(([id, q]) => [id, q]))

export function fmtQty(id, q, { short } = {}) {
  const i = ING[id]
  if (!i) return ''
  if (q === 0) return 'по вкусу'
  if (i.unit === 'pc') {
    if (id === 'lemon' && q < 1) {
      const f = Math.max(0.25, Math.ceil(q * 4 - 1e-6) / 4)
      return `${f === 0.25 ? '¼' : f === 0.5 ? '½' : '¾'} лимона`
    }
    const v = Math.round(q * 4) / 4
    const s = v === 0.5 ? '½' : v === 0.25 ? '¼' : v === 0.75 ? '¾' : String(+v.toFixed(2)).replace('.', ',')
    return `${s} ${id === 'nori' ? 'лист' : short ? 'шт' : 'шт'}`
  }
  const u = i.unit === 'ml' ? 'мл' : 'г'
  const r = q >= 100 ? Math.round(q / 5) * 5 : Math.round(q)
  return `${r} ${u}`
}

// ───── приёмы пищи ─────
const mealId = (k, slot) => `meal:${k}:${slot}`
export const mealRec = (k, slot) => get(mealId(k, slot)) || {}

// Замены «во всём плане»: settings.replace = { было: стало }
function mapPlan(p, st) {
  const r = st.replace || {}
  const f = (id) => r[id] || id
  return { ...p, b: f(p.b), l: f(p.l), s: f(p.s), d: f(p.d) }
}

// Действующий рецепт ужина дня k (с учётом замены)
function dinnerEff(k, st) {
  return mealRec(k, 'd').recipe || planAt(k, st)?.d || null
}

// Полное описание приёма пищи
export function meal(k, slot, st = settings()) {
  const plan = planAt(k, st)
  if (!plan) return null
  const rec = mealRec(k, slot)
  const times = isWeekend(k) ? st.times.we : st.times.wd
  let recipeId = rec.recipe || plan[slot]
  let leftover = false
  let leftoverFrom = null

  // обед — остаток вчерашнего ужина
  if (slot === 'l' && plan.lFrom === 'prev' && !rec.recipe) {
    const yk = addDays(k, -1)
    const yd = dinnerEff(yk, st)
    const yrec = mealRec(yk, 'd')
    if (yd && REC[yd]?.batch && yrec.status !== 'skipped') {
      recipeId = yd
      leftover = true
      leftoverFrom = yk
    } else if (yd && !REC[yd]?.batch) {
      // вчера ужин заменили на блюдо без остатков — готовим запланированное отдельно
      recipeId = plan.l
    }
  }

  const ready = recipeId?.startsWith('r_') ? READY_BY[recipeId] : null
  const recipe = ready ? null : REC[recipeId]
  let amounts = recipe ? { ...baseAmounts(recipeId), ...(rec.amounts || {}) } : {}
  if (leftover && !rec.amounts) {
    const yrec = mealRec(leftoverFrom, 'd')
    if (yrec.amounts) amounts = { ...baseAmounts(recipeId), ...yrec.amounts }
  }
  const nut = ready ? { k: ready.k, p: ready.p, f: ready.f, c: ready.c } : nutrition(amounts)

  // проба продукта (второй этап): отдельная порция к этому приёму пищи, только для себя, не на два дня
  const dose = testDose(k, st)
  const test = dose?.active && dose.test.slot === slot ? dose : null
  const extra = test ? { [test.test.ing]: test.q } : {}
  if (test) {
    const e = nutrition(extra)
    for (const x of 'kpfc') nut[x] += e[x]
  }

  // ужин, у которого завтра будет обед-остаток → готовим ×2
  let portions = 1
  if (slot === 'd' && recipe?.batch) {
    const tk = addDays(k, 1)
    if (planAt(tk, st)?.lFrom === 'prev') {
      const trec = mealRec(tk, 'l')
      if (!trec.recipe && trec.status !== 'skipped') portions = 2
    }
  }

  return {
    k, slot, test, extra, time: times[slot], recipeId, recipe, ready, amounts, nut, portions,
    leftover, leftoverFrom, swapped: !!rec.recipe, planned: plan[slot],
    status: rec.status || null, custom: !!rec.amounts && !rec.subs, subs: rec.subs || (leftover ? mealRec(leftoverFrom, 'd').subs : null) || null, rec,
  }
}

export function dayMeals(k, st = settings()) {
  if (!phase(k, st)) return null
  return ['b', 'l', 's', 'd'].map((s) => meal(k, s, st))
}
export function dayTotals(meals, onlyEaten) {
  const t = { k: 0, p: 0, f: 0, c: 0 }
  for (const m of meals || []) {
    if (!m || m.status === 'skipped') continue
    if (onlyEaten && m.status !== 'eaten') continue
    for (const x of 'kpfc') t[x] += m.nut[x]
  }
  return t
}

// Сколько продуктов уйдёт на этот приём пищи (для списания со склада)
function usageOf(m) {
  const u = { ...m.extra }
  if (!m.recipe) return u
  if (m.leftover) {
    const y = mealRec(m.leftoverFrom, 'd')
    if (y.status === 'eaten' && (y.cookedFor || []).includes(m.k)) return u
  }
  const mult = m.slot === 'd' ? m.portions : 1
  for (const [id, q] of Object.entries(m.amounts)) {
    if (!q || ING[id]?.staple) continue
    u[id] = q * mult
  }
  return u
}

const stockId = (id) => `pantry:${id}`
export const stockOf = (id) => get(stockId(id))?.qty || 0

export function setStatus(m, status, bulk) {
  const prev = m.rec
  const writes = []
  // откат прошлого списания
  const delta = {}
  for (const [id, q] of Object.entries(prev.used || {})) delta[id] = (delta[id] || 0) + q
  let used = null
  let cookedFor = null
  if (status === 'eaten') {
    used = {}
    // списываем только то, что реально есть в запасах — чтобы отмена не «нарисовала» лишнего
    for (const [id, q] of Object.entries(usageOf(m))) {
      const avail = stockOf(id) + (delta[id] || 0)
      const take = Math.min(avail, q)
      if (take > 0) {
        used[id] = Math.round(take * 100) / 100
        delta[id] = (delta[id] || 0) - take
      }
    }
    if (m.slot === 'd' && m.portions === 2) cookedFor = [addDays(m.k, 1)]
  }
  for (const [id, d] of Object.entries(delta)) {
    if (Math.abs(d) < 1e-9) continue
    const cur = get(stockId(id)) || {}
    writes.push({ id: stockId(id), kind: 'pantry', data: { ...cur, qty: Math.max(0, Math.round(((cur.qty || 0) + d) * 100) / 100) } })
  }
  writes.push({
    id: mealId(m.k, m.slot),
    kind: 'meal',
    data: { ...prev, status: status || null, used: used || undefined, cookedFor: cookedFor || undefined, at: Date.now(), bulk: bulk || undefined },
  })
  putMany(writes)
}

// «Весь день по плану»: отметить всё, что ещё не отмечено
export function markDay(k) {
  for (const slot of ['b', 'l', 's', 'd']) {
    const m = meal(k, slot) // заново после каждой записи: обед зависит от ужина, запасы меняются
    if (m && !m.status) setStatus(m, 'eaten', true)
  }
}

export function swapMeal(m, recipeId) {
  const prev = m.rec
  const data = { ...prev, recipe: recipeId === m.planned && !m.leftover ? undefined : recipeId, amounts: undefined, subs: undefined }
  put(mealId(m.k, m.slot), 'meal', data)
}
// Заменить блюдо во всех днях плана (не нравится / нет продукта)
export function replaceEverywhere(fromId, toId) {
  const st = settings()
  const rep = { ...(st.replace || {}) }
  for (const [k, v] of Object.entries(rep)) if (v === fromId) rep[k] = toId
  if (fromId === toId) delete rep[fromId]
  else rep[fromId] = toId
  saveSettings({ replace: rep })
}
export const originalOf = (id) => {
  const rep = settings().replace || {}
  return Object.keys(rep).find((k) => rep[k] === id) || null
}

// Сколько продуктов для рецепта не хватает дома
export function missingFor(rid, mult = 1) {
  let miss = 0
  for (const [id, q] of REC[rid]?.ing || []) {
    if (!q || ING[id]?.staple) continue
    if (stockOf(id) + 1e-6 < q * mult) miss++
  }
  return miss
}

export function setAmounts(m, amounts) {
  const base = m.recipe ? baseAmounts(m.recipeId) : {}
  const same = Object.keys(base).every((id) => Math.abs((amounts[id] ?? 0) - base[id]) < 1e-6)
  put(mealId(m.k, m.slot), 'meal', { ...m.rec, amounts: same ? undefined : amounts, subs: same ? undefined : m.rec.subs })
}

// ───── список покупок ─────
// Что нужно на даты [from..to] с учётом уже съеденного, остатков и запасов
export function shoppingNeed(from, to, st = settings()) {
  const need = {}
  const staples = new Set()
  const ready = []
  const days = diffDays(to, from)
  for (let i = 0; i <= days; i++) {
    const k = addDays(from, i)
    const ms = dayMeals(k, st)
    if (!ms) continue
    for (const m of ms) {
      if (m.status === 'eaten' || m.status === 'skipped') continue
      for (const [id, q] of Object.entries(m.extra)) need[id] = (need[id] || 0) + q
      if (m.ready) {
        ready.push(m)
        continue
      }
      if (!m.recipe) continue
      if (m.leftover) {
        const y = mealRec(m.leftoverFrom, 'd')
        if (y.status === 'eaten' && (y.cookedFor || []).includes(m.k)) continue
        if (m.leftoverFrom >= from && y.status !== 'eaten') continue // посчитано в ужине ×2
      }
      const mult = m.slot === 'd' ? m.portions : 1
      for (const [id, q] of Object.entries(m.amounts)) {
        if (ING[id]?.staple) {
          staples.add(id)
          continue
        }
        if (!q) continue
        need[id] = (need[id] || 0) + q * mult
      }
    }
  }
  const items = []
  for (const [id, q] of Object.entries(need)) {
    const have = stockOf(id)
    items.push({ id, need: q, have, buy: Math.max(0, q - have) })
  }
  const stapleItems = [...staples].map((id) => ({ id, have: get(stockId(id))?.have }))
  return { items, staples: stapleItems, ready }
}

// Сколько предложить «купила»: округляем до упаковок
export function suggestBuy(id, q) {
  const i = ING[id]
  if (!i) return q
  if (i.unit === 'pc') return Math.ceil(q - 1e-6)
  if (i.pack && ['dairy', 'grain', 'nuts', 'sweet', 'can', 'fish'].includes(i.dept)) return Math.ceil(q / i.pack - 1e-6) * i.pack
  return Math.ceil(q / 50) * 50
}
export function packHint(id, q) {
  const i = ING[id]
  if (!i?.pack || i.unit === 'pc') return ''
  const n = q / i.pack
  if (n <= 0) return ''
  const u = i.unitName || 'уп.'
  const r = Math.ceil(n - 0.05)
  return `≈ ${r} ${u} по ${i.pack} ${i.unit === 'ml' ? 'мл' : 'г'}`
}

export function addStock(id, q) {
  const cur = get(stockId(id)) || {}
  put(stockId(id), 'pantry', { ...cur, qty: Math.max(0, Math.round(((cur.qty || 0) + q) * 100) / 100) })
}
export function setStock(id, data) {
  const cur = get(stockId(id)) || {}
  put(stockId(id), 'pantry', { ...cur, ...data })
}
export const pantryList = () => byKind('pantry').map((r) => ({ id: r.id.slice(7), ...r.data }))

// Что подготовить вечером к завтрашнему дню
export function prepFor(k, st = settings()) {
  const ms = dayMeals(k, st) || []
  const out = []
  for (const m of ms) {
    if (m.recipe?.prep && !m.leftover && m.status !== 'skipped') out.push({ text: m.recipe.prep, m })
  }
  return out
}

// ───── «Нет продукта» ─────
// Чем можно заменить продукт внутри рецепта (те же граммы)
export const SUBS = {
  cod: ['pollock', 'haddock', 'hake'],
  pollock: ['cod', 'haddock', 'hake'],
  haddock: ['cod', 'pollock', 'hake'],
  hake: ['cod', 'pollock', 'haddock'],
  trout: ['hake', 'cod'],
  chicken: ['turkey'],
  turkey: ['chicken'],
  turkey_mince: [],
  beef: ['turkey', 'chicken'],
  shrimp: ['chicken', 'cod'],
  rice: ['quinoa', 'buckwheat'],
  quinoa: ['rice', 'buckwheat'],
  buckwheat: ['quinoa', 'rice'],
  rice_noodles: ['rice'],
  green_beans: ['broccoli', 'zucchini'],
  broccoli: ['green_beans', 'zucchini'],
  zucchini: ['eggplant', 'cucumber'],
  eggplant: ['zucchini'],
  bokchoy: ['spinach'],
  spinach: ['bokchoy'],
  bell_pepper: ['carrot'],
  strawberry: ['blueberry', 'kiwi'],
  blueberry: ['strawberry'],
  kiwi: ['mandarin', 'strawberry'],
  mandarin: ['kiwi'],
  walnut: ['pumpkin_seed', 'almond'],
  almond: ['walnut', 'pumpkin_seed'],
  pumpkin_seed: ['walnut'],
  kefir: ['yogurt'],
  yogurt: ['kefir'],
  tvorog: ['yogurt'],
  cheese: [],
  rice_cake: [],
  tomato: ['cucumber'],
  tomato_can: [],
  potato: ['rice'],
  cabbage: ['carrot'],
  gf_pasta: ['rice_noodles'],
}

// Блюда на ближайшие дни, где нужен продукт (остатки ужина не считаем — они следуют за ужином)
export function affectedBy(ingId, from = todayKey(), days = 7, st = settings()) {
  const out = []
  for (let i = 0; i < days; i++) {
    const k = addDays(from, i)
    for (const m of dayMeals(k, st) || []) {
      if (m.status === 'eaten' || m.status === 'skipped' || m.leftover || !m.recipe) continue
      if (m.amounts[ingId] > 0) out.push(m)
    }
  }
  return out
}

// Лучшая замена блюда без этого продукта: меньше всего докупать, ближе по калориям
export function suggestDish(m, ingId) {
  let best = null
  for (const r of Object.values(REC)) {
    if (!r.slot.includes(m.slot) || r.id === m.recipeId) continue
    if ((r.ing || []).some(([id, q]) => id === ingId && q > 0)) continue
    // ужин на 2 порции меняем только на такой же «двухдневный», чтобы обед завтра не пропал
    if (m.slot === 'd' && m.portions === 2 && !r.batch) continue
    const miss = missingFor(r.id, m.slot === 'd' ? m.portions : 1)
    const score =
      miss * 250 +
      Math.abs(nutrition(baseAmounts(r.id)).k - m.nut.k) +
      (m.slot === 'l' && !isWeekend(m.k) && !r.togo ? 600 : 0) +
      (m.slot === 'l' && r.time > 30 ? 400 : 0) +
      ((r.active || r.time) > 40 ? 300 : 0)
    if (!best || score < best.score) best = { id: r.id, miss, score }
  }
  return best
}

// Заменить продукт внутри блюда на другой (те же граммы)
export function subIngredient(m, from, to) {
  const am = { ...m.amounts }
  const q = am[from] || 0
  am[from] = 0
  am[to] = (am[to] || 0) + (ING[to].unit === 'pc' && ING[from].unit !== 'pc' ? Math.max(1, Math.round(grams(from, q) / ING[to].pw)) : ING[from].unit === 'pc' && ING[to].unit !== 'pc' ? grams(from, q) : q)
  put(mealId(m.k, m.slot), 'meal', { ...m.rec, amounts: am, subs: { ...(m.rec.subs || {}), [from]: to } })
}
