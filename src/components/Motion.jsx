import { useEffect, useMemo } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'

// Мягкие цветовые пятна под стеклом
export const Aurora = () => (
  <div className="aurora" aria-hidden="true"><i /><i /><i /><i /></div>
)

// Число, которое плавно добегает до нового значения
export function Count({ value, digits = 0 }) {
  const still = useReducedMotion()
  const mv = useMotionValue(still ? value : value * 0.8)
  const text = useTransform(mv, (v) => v.toFixed(digits).replace('.', ','))
  useEffect(() => {
    const c = animate(mv, value, { duration: still ? 0 : 0.7, ease: [0.2, 0.8, 0.2, 1] })
    return () => c.stop()
  }, [value, still, mv])
  return <motion.span>{text}</motion.span>
}

// Галочка, которая рисуется
export const Tick = ({ on, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 3 : 2} strokeLinecap="round" strokeLinejoin="round">
    <motion.path key={on ? 'on' : 'off'} d="M20 6 9 17l-5-5" initial={{ pathLength: on ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, ease: 'easeOut' }} />
  </svg>
)

// Листья, когда день закрыт полностью
export function Leaves({ run, onDone }) {
  const still = useReducedMotion()
  const items = useMemo(
    () => Array.from({ length: 16 }, (_, i) => ({ x: (Math.random() - 0.5) * 340, y: -(180 + Math.random() * 340), r: (Math.random() - 0.5) * 540, d: Math.random() * 0.18, e: ['🌿', '🍃', '🫒', '✨'][i % 4], s: 18 + Math.random() * 14 })),
    [run],
  )
  useEffect(() => {
    if (!run) return
    const t = setTimeout(onDone, 2000)
    return () => clearTimeout(t)
  }, [run])
  if (!run || still) return null
  return (
    <div className="leaves" aria-hidden="true">
      {items.map((p, i) => (
        <motion.span
          key={run + '-' + i}
          style={{ position: 'absolute', left: '50%', bottom: '22%', fontSize: p.s }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 130], rotate: p.r, opacity: [0, 1, 1, 0], scale: 1 }}
          transition={{ duration: 1.7, delay: p.d, ease: 'easeOut' }}
        >
          {p.e}
        </motion.span>
      ))}
    </div>
  )
}
