import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { UpdateBanner } from './components/UpdateBanner'
import { initAuth, DEMO } from './lib/store'
import { seedDemo } from './lib/demo'
import { DemoBanner } from './components/DemoBanner'
import { startUpdateChecks } from './lib/update'

initAuth()
if (DEMO) {
  seedDemo()
  document.documentElement.classList.add('demo')
}
// Android/Chrome: запоминаем предложение установки, чтобы показать свою кнопку в настройках
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  window.__installPrompt = e
})
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <UpdateBanner />
    <DemoBanner />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}
startUpdateChecks()
// Android (приложение с экрана «Домой») умеет фиксировать вертикальную ориентацию
try {
  screen.orientation?.lock?.('portrait').catch(() => {})
} catch {
  /* iPhone не поддерживает — там заставка из index.html */
}
