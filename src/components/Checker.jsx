import { useState } from 'react'
import { Search } from 'lucide-react'
import { Sheet } from './ui'
import { FODMAP } from '../data/fodmap'
import { useStore } from '../lib/store'
import { settings, fmtDay, phase, todayKey } from '../lib/plan'
import { testForFood, testMonday, verdict } from '../lib/tests'

const S = {
  ok: ['можно', 'var(--olive)'],
  lim: ['в меру', 'var(--honey)'],
  no: ['пока нет', 'var(--terra)'],
}
// На втором этапе справочник учитывает личные результаты проб
function personal(f, st) {
  const t = testForFood(f.name)
  if (!t) return null
  const v = verdict(t.id)
  if (v.level === 'ok') return ['подошло', 'var(--olive)', `Проба «${t.food}» прошла. Начни с небольшой порции`]
  if (v.level === 'limit') return ['немного', 'var(--honey)', `Проба «${t.food}»: ${v.label}`]
  if (v.level === 'no') return ['не сейчас', 'var(--terra)', `Проба «${t.food}» не прошла. Повтори через 2–3 месяца`]
  const mon = testMonday(t.id, st)
  return v.level !== 'skip' && mon ? [f.s === 'no' ? 'пока нет' : S[f.s][0], S[f.s][1], `${f.note ? f.note + ' · ' : ''}проба с ${fmtDay(mon)}`] : null
}
const CATS = ['Все', ...new Set(FODMAP.map((f) => f.cat))]

export function CheckerSheet({ open, onClose }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('Все')
  useStore((s) => s.records)
  const st = settings()
  const n = q.trim().toLowerCase().replace(/ё/g, 'е')
  const list = FODMAP.filter((f) => (cat === 'Все' || f.cat === cat) && (!n || f.name.toLowerCase().replace(/ё/g, 'е').includes(n)))
  return (
    <Sheet open={open} onClose={onClose} title="Можно ли?" tall>
      <div className="sheet-search">
        <div className="row" style={{ position: 'relative', marginBottom: 10 }}>
          <Search size={17} style={{ position: 'absolute', left: 14, color: 'var(--muted)' }} />
          <input className="input" type="search" enterKeyHint="search" style={{ paddingLeft: 40 }} placeholder="Например, авокадо или кешью" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips">
          {CATS.map((c) => (
            <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
      </div>
      <div className="list">
        {list.map((f) => {
          const [label, color, note] = personal(f, st) || [S[f.s][0], S[f.s][1], f.note]
          return (
          <div key={f.name} className="li" style={{ minHeight: 48 }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: color, flex: 'none' }} />
            <div className="grow">
              <div style={{ fontSize: 15, fontWeight: 600 }}>{f.name}</div>
              {note && <div className="tiny muted">{note}</div>}
            </div>
            <span className="tiny" style={{ fontWeight: 800, color }}>{label}</span>
          </div>
          )
        })}
        {!list.length && <div className="empty small">Нет в справочнике. Если сомневаешься — лучше отложить до второго этапа.</div>}
      </div>
      <div className="tiny muted" style={{ margin: '12px 6px 0' }}>{phase(todayKey(), st)?.stage === 2 ? 'Справочник сам обновляется по результатам твоих проб.' : 'Это правила первого этапа. На втором многое из «пока нет» можно будет проверить и вернуть.'}</div>
    </Sheet>
  )
}
