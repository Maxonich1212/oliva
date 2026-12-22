import { motion } from 'framer-motion'
import { DEMO, exitDemo } from '../lib/store'

// Плашка демо-режима сверху
export function DemoBanner() {
  if (!DEMO) return null
  return (
    <motion.div
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', damping: 24, stiffness: 300, delay: 0.3 }}
      style={{ position: 'fixed', top: 'calc(env(safe-area-inset-top) + 8px)', left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 35, pointerEvents: 'none' }}
    >
      <div className="row" style={{ pointerEvents: 'auto', gap: 10, background: 'var(--honey-soft)', color: 'var(--ink)', padding: '6px 6px 6px 14px', borderRadius: 999, boxShadow: '0 6px 20px rgba(60,45,20,.15), inset 0 0 0 1px rgba(160,120,40,.25)', maxWidth: 'calc(100% - 24px)' }}>
        <span style={{ fontSize: 13, fontWeight: 700 }}>Демо · данные не сохраняются</span>
        <button onClick={exitDemo} style={{ background: 'var(--olive)', color: 'var(--on-olive)', fontWeight: 800, fontSize: 13, padding: '6px 12px', borderRadius: 999, whiteSpace: 'nowrap' }}>
          Своё меню
        </button>
      </div>
    </motion.div>
  )
}
