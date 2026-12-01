import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './battle.css'
import './cine.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'

// un onglet ouvert avant une mise à jour : les anciens fichiers n'existent plus, on recharge (une fois)
const RELOADED = 'loutre-recharge'
window.addEventListener('vite:preloadError', e => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return
    sessionStorage.setItem(RELOADED, String(Date.now()))
  } catch { return }
  e.preventDefault()
  location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
)
