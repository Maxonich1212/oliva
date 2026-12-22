// Проверка второго этапа: КБЖУ по дням, ингредиенты, лимиты Low FODMAP на порцию, активное время.
import { ING } from '../src/data/ingredients.js'
import { REC } from '../src/data/recipes.js'
import { WEEKS2, TESTS } from '../src/data/stage2.js'
import { FODMAP } from '../src/data/fodmap.js'
const LIM = { zucchini: 65, tomato: 65, bell_pepper: 40, green_beans: 75, broccoli: 75, cabbage: 75, eggplant: 75, blueberry: 50, oats: 52, almond: 12, coconut_milk: 60, dark_choc: 30, flax: 15 }
const g = (id, q) => (ING[id].unit === 'pc' ? q * ING[id].pw : q)
const nut = (rid) => {
  const r = REC[rid]; if (!r) throw new Error('нет рецепта ' + rid)
  const t = { k: 0, p: 0, f: 0, c: 0 }
  for (const [id, q] of r.ing) {
    if (!ING[id]) throw new Error(`нет продукта ${id} в ${rid}`)
    if (id.startsWith('t_')) throw new Error(`продукт пробы ${id} в обычном блюде ${rid}`)
    if (LIM[id] && q > LIM[id]) throw new Error(`лимит FODMAP: ${rid} ${id} ${q}`)
    for (const x of 'kpfc') t[x] += (ING[id][x] * g(id, q)) / 100
  }
  return t
}
const all = []
WEEKS2.forEach((w, wi) => {
  for (let d = 0; d < 7; d++) {
    const prev = d ? w.d[d - 1] : WEEKS2[(wi + 3) % 4].d[6]
    const l = d === 6 ? w.sunLunch : prev
    const ids = [w.b[d], l, w.s[d], w.d[d]]
    ids.forEach((id, i) => { if (!REC[id].slot.includes('blsd'[i])) throw new Error(`${id} не для ${'blsd'[i]}`) })
    if (d !== 6 && !REC[prev].batch) throw new Error('обед из блюда без остатков: ' + prev)
    const t = { k: 0, p: 0, f: 0, c: 0 }
    ids.forEach((id) => { const n = nut(id); for (const x in t) t[x] += n[x] })
    all.push(t)
    const act = (id) => REC[id].active || REC[id].time
    console.log(`н${wi + 1} д${d + 1}`, Math.round(t.k), 'Б', Math.round(t.p), 'Ж', Math.round(t.f), 'У', Math.round(t.c), `| актив ужин ${act(w.d[d])} мин |`, ids.join(' '))
  }
})
const avg = (x) => Math.round(all.reduce((a, t) => a + t[x], 0) / all.length)
console.log('Средн.', avg('k'), 'Б', avg('p'), 'Ж', avg('f'), 'У', avg('c'), '| жир %', Math.round((avg('f') * 9 * 100) / avg('k')), '| мин', Math.round(Math.min(...all.map((t) => t.k))), 'макс', Math.round(Math.max(...all.map((t) => t.k))))
for (const r of Object.values(REC)) if (r.stage === 2) { const n = nut(r.id); console.log('  ', r.id.padEnd(17), Math.round(n.k), 'Б', Math.round(n.p)) }
const names = new Set(FODMAP.map((f) => f.name))
for (const t of TESTS) { if (!ING[t.ing]) throw new Error(t.ing); for (const c of t.covers) if (!names.has(c)) throw new Error('нет в справочнике: ' + c) }
console.log('пробы и справочник: ok')
