// Синхронизация на поддельном облаке: два телефона, конфликт версий, новый телефон.
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = String(v)), removeItem: (k) => delete m[k] } }
globalThis.sessionStorage = mem(); globalThis.localStorage = mem()
globalThis.location = { search: '', pathname: '/', href: 'http://x/', hash: '' }
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.document = { addEventListener() {}, visibilityState: 'visible' }
const cloud = (globalThis.__cloud = { rows: {}, t: 0, fail: false, log: [] })
cloud.up = (rows) => { for (const r of rows) cloud.rows[r.id] = { ...structuredClone(r), server_at: String(++cloud.t).padStart(6, '0') } }
const fake = `
const c = globalThis.__cloud
const q = () => { let from = ''; const o = { select: () => o, order: () => o, limit: () => o, gt: (_, v) => ((from = v), o),
  then: (ok) => { c.log.push('pull'); ok(c.fail ? { error: new Error('нет сети') } : { data: Object.values(c.rows).filter((r) => r.server_at > from).sort((a, b) => (a.server_at < b.server_at ? -1 : 1)) }) },
  upsert: async (rows) => { c.log.push('push'); if (c.fail) return { error: new Error('нет сети') }; c.up(rows); return {} } }; return o }
export const sb = { from: q, auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }), onAuthStateChange() {} } }`
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', plugins: [{ name: 'fake', enforce: 'pre', load: (id) => (id.endsWith('/lib/supabase.js') ? fake : null) }] })
const ok = (a, b, m) => { assert.deepEqual(a, b, m); console.log('ok  ', m) }

// облако: настройки мамы с другого телефона
cloud.up([{ id: 'settings', kind: 'settings', data: { onboarded: true, startWeight: 70 }, deleted: false, updated_at: 5000 }])
const st = await s.ssrLoadModule('/src/lib/store.js')
ok([st.getState().loaded, st.get('settings')], [false, undefined], 'новый телефон: данных ещё нет, приветствие ждёт загрузку')
st.initAuth(); await new Promise((r) => setTimeout(r, 30)); await st.syncNow()
ok([st.getState().loaded, st.get('settings').startWeight], [true, 70], 'новый телефон забрал настройки, а не затёр их')

// этот телефон изменил запись раньше, другой — позже; побеждает более поздняя
st.put('pantry:oats', 'pantry', { qty: 1 })
cloud.up([{ id: 'pantry:oats', kind: 'pantry', data: { qty: 9 }, deleted: false, updated_at: Date.now() + 60_000 }])
await st.syncNow()
ok([st.get('pantry:oats').qty, cloud.rows['pantry:oats'].data.qty], [9, 9], 'старая запись не затирает более новую')
// обычный случай: моя правка новее
st.put('pantry:rice', 'pantry', { qty: 2 }); await st.syncNow()
ok(cloud.rows['pantry:rice'].data.qty, 2, 'моя правка уходит в облако')
// нет сети: ничего не теряется и уходит потом
cloud.fail = true; st.put('water:x', 'water', { n: 3 }); await st.syncNow()
ok([st.getState().sync.status, cloud.rows['water:x']], ['error', undefined], 'без сети — ошибка видна')
cloud.fail = false; await st.syncNow()
ok([st.getState().sync.status, cloud.rows['water:x'].data.n], ['ok', 3], 'сеть вернулась — запись дошла')
await s.close(); process.exit(0)
