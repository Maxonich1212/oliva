// Проверка логики этапов и проб на заданной «сегодняшней» дате (без сети и браузера).
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const NOW = process.argv[2] || '2027-02-05T12:00:00'
const Real = Date
const shift = new Real(NOW).getTime() - Real.now()
globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + shift) } static now() { return Real.now() + shift } }
const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = String(v)), removeItem: (k) => delete m[k] } }
globalThis.sessionStorage = mem(); globalThis.localStorage = mem()
globalThis.location = { search: '?demo', pathname: '/', href: 'http://x/?demo', hash: '' }
globalThis.window = globalThis
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', define: { __APP_VERSION__: '"t"' } })
const L = (p) => s.ssrLoadModule(p)
const store = await L('/src/lib/store.js'), P = await L('/src/lib/plan.js'), T = await L('/src/lib/tests.js'), { seedDemo } = await L('/src/lib/demo.js'), prep = await L('/src/lib/prep.js'), push = await L('/src/lib/push.js')
store.put('settings', 'settings', { onboarded: true, startWeight: 70 })
const st = () => P.settings()
const eq = (a, b, m) => { assert.deepEqual(a, b, m); console.log('ok  ', m) }

eq([st().startDate, st().stage2], ['2026-11-23', '2026-12-28'], 'второй этап начинается 28 декабря')
eq([P.phase('2026-11-22'), P.phase('2026-12-20').after, P.phase('2026-12-22').after, P.phase('2026-12-28').stage], [null, false, true, 2], 'границы этапов')
eq(P.dayMeals('2026-12-22').map((m) => m.recipeId).length, 4, 'сейчас (22 декабря) меню есть')
eq([P.meal('2026-12-28', 'l').leftover, P.meal('2026-12-28', 'l').recipeId, P.meal('2026-12-27', 'd').portions], [true, P.meal('2026-12-27', 'd').recipeId, 2], 'обед 28 декабря — остаток ужина первого этапа')
eq([P.meal('2026-12-31', 's').recipeId, P.meal('2026-12-31', 'd').recipeId, P.meal('2026-12-31', 'd').portions, P.meal('2027-01-01', 'l').recipeId, P.meal('2027-01-01', 'l').leftover], ['olivier', 'festive_chicken', 1, 'olivier', false], 'Новый год')
eq([P.meal('2027-01-07', 'd').portions, P.meal('2027-01-08', 'l').recipeId], [2, 'festive_chicken'], 'Рождество → обед 8 января')
let k = '2026-11-23', bad = 0
for (; k <= '2027-06-01'; k = P.addDays(k, 1)) for (const m of P.dayMeals(k)) { if (!(m.recipe || m.ready) || !(m.nut.k > 100)) bad++; if (m.leftover && P.meal(m.leftoverFrom, 'd').portions !== 2) bad++ }
eq(bad, 0, 'все дни до июня заполнены, остатки сходятся с порциями')

const doses = []
for (k = '2026-12-28'; k <= '2027-03-10'; k = P.addDays(k, 1)) { const d = T.testDose(k, st()); if (d) doses.push(k + ' ' + d.test.id + d.n) }
eq([doses.length, doses[0], doses.at(-1)], [24, '2027-01-11 milk1', '2027-03-05 apple3'], '24 порции, с 11 января по 5 марта')
const m1 = P.meal('2027-01-11', 'b'); const base = P.nutrition(m1.amounts)
eq([m1.extra, Math.round(m1.nut.k - base.k)], [{ t_milk: 60 }, 31], 'проба добавлена к завтраку и учтена в ккал')
const need = P.shoppingNeed('2027-01-25', '2027-01-31').items.find((i) => i.id === 't_beans')
eq(need.need, 180, 'фасоль на неделю в покупках: 30+60+90')
eq([P.meal('2027-01-25', 'd').portions, P.meal('2027-01-26', 'l').extra], [2, {}], 'проба не попадает в завтрашний обед')

T.rateDose('beans', 1, 0); T.rateDose('beans', 2, 2)
eq([T.verdict('beans').label, T.testDose('2027-01-29', st()).active, P.meal('2027-01-29', 'd').extra], ['можно до: 2 ст. л. фасоли', false, {}], 'вздутие на второй порции останавливает пробу')
T.rateDose('garlic', 1, 3); eq(T.verdict('garlic').level, 'no', 'сильная реакция сразу — не подходит')
for (const n of [1, 2, 3]) T.rateDose('milk', n, n === 2 ? 1 : 0); eq(T.verdict('milk').level, 'ok', '«чуть-чуть» не мешает')
P.saveSettings({ testPauses: ['2027-02-08'] })
eq([T.testWeek('2027-02-08', st()).kind, T.testWeek('2027-02-15', st()).test.id, T.testMonday('apple', st())], ['pause', 'onion', '2027-03-08'], 'перенос недели сдвигает остальные пробы')
P.saveSettings({ testPauses: [] })

P.addStock('t_onion', 100); P.addStock('chicken', 300)
P.markDay('2027-02-08'); const r = P.dayMeals('2027-02-08')
eq([r.every((m) => m.status === 'eaten'), P.stockOf('t_onion')], [true, 90], '«Весь день» отметил всё и списал пробу')
P.setStatus(r[3], null); eq(P.stockOf('t_onion'), 100, 'отмена вернула продукт')
const q = push.buildQueue()
console.log('push', q.length, q.filter((x) => /проба|Проба/.test(x.title + x.body)).slice(0, 3).map((x) => x.at.slice(0, 16) + ' ' + x.title + ' | ' + x.body))
console.log('prep', prep.prepTasks('2027-02-08').map((t) => t.title))
await s.close()

process.exit(0)
