import { useEffect, useState } from 'react'
import { startGameLoops, useGame } from './game/store'
import { ambience } from './game/ambience'
import { BoilFilters } from './components/Boil'
import { SceneView } from './components/SceneView'
import { HandCursor } from './components/HandCursor'
import { Counter, Gains, Hint, Logo, Mood, OnlineCount, SoundToggle, Toast } from './components/Hud'
import { Achievements, Notebook, Shop, Stats, Story, Tabs, type TabId } from './components/Panels'
import { Quiz } from './components/Quiz'
import { Blackjack } from './components/Blackjack'
import { BattlePanel } from './components/Battle'
import { FlightHud } from './components/FlightHud'
import { CasinoPanel, ChoHan, Roulette } from './components/Casino'
import { BlessingChooser, Ending, TidePanel } from './components/Tide'
import { DebugMenu } from './components/DebugMenu'
import { SaveMenu } from './components/SaveMenu'

export default function App() {
  const [tab, setTab] = useState<TabId>('boutique')
  // aux commandes du biplan : la scène prend tout l'écran
  const flying = useGame(s => s.venue === 'avion')
  useEffect(() => startGameLoops(), [])
  // l'ambiance sonore démarre au premier geste (les navigateurs l'exigent)
  useEffect(() => {
    const go = () => ambience.start()
    window.addEventListener('pointerdown', go, { once: true })
    window.addEventListener('keydown', go, { once: true })
    return () => {
      window.removeEventListener('pointerdown', go)
      window.removeEventListener('keydown', go)
      ambience.stop()
    }
  }, [])

  // confirmation intégrée (pas de confirm() natif : bloqué dans certains cadres)
  const [confirming, setConfirming] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className={'game' + (flying ? ' game--flying' : '')}>
      <BoilFilters />
      <SceneView />
      <Hint />
      <Logo />
      <OnlineCount />
      <Counter />
      <Mood />
      <Tabs active={tab} onChange={setTab} />
      {tab === 'succes' ? <Achievements /> : tab === 'histoire' ? <Story /> : tab === 'maree' ? <TidePanel /> : tab === 'stats' ? <Stats /> : tab === 'carnet' ? <Notebook /> : <Shop />}
      {/* sur mobile, ces liens se rangent dans un menu « ⋯ » en haut à droite */}
      <button className="menu-btn" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-label="Menu">
        {menuOpen ? '×' : '⋯'}
      </button>
      <div className={'extras' + (menuOpen ? ' extras--open' : '')}>
        {confirming ? (
          <div className="link-row">
            <span>tout recommencer ?</span>
            <button className="link-inline" onClick={() => { useGame.getState().reset(); setConfirming(false) }}>oui</button>
            <button className="link-inline" onClick={() => setConfirming(false)}>non</button>
          </div>
        ) : (
          <button className="link" onClick={() => setConfirming(true)}>recommencer</button>
        )}
        <SoundToggle />
        <SaveMenu />
      </div>
      <Quiz />
      <Blackjack />
      <CasinoPanel />
      <Roulette />
      <ChoHan />
      <BattlePanel />
      <FlightHud />
      <Toast />
      <Gains />
      <BlessingChooser />
      <Ending />
      <DebugMenu />
      <HandCursor />
    </div>
  )
}
