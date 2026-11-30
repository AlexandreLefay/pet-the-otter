import { useEffect, useState } from 'react'
import { startGameLoops, useGame } from './game/store'
import { BoilFilters } from './components/Boil'
import { SceneView } from './components/SceneView'
import { HandCursor } from './components/HandCursor'
import { RestartIcon } from './components/Icons'
import { Counter, Gains, Hint, Logo, Mood, OnlineCount, SoundToggle, Toast } from './components/Hud'
import { Achievements, Notebook, Shop, Stats, Story, Tabs, type TabId } from './components/Panels'
import { Quiz } from './components/Quiz'
import { Blackjack } from './components/Blackjack'
import { BattlePanel } from './components/Battle'
import { BossCall } from './components/BossCall'
import { BattleWipe } from './components/BattleScreen'
import { FlightHud } from './components/FlightHud'
import { CasinoPanel, ChoHan, Roulette } from './components/Casino'
import { BlessingChooser, Ending, TidePanel } from './components/Tide'
import { TideStory } from './components/TideStory'
import { DebugMenu } from './components/DebugMenu'
import { Leaderboard } from './components/Leaderboard'
import { useLeaderboardSync } from './components/useLeaderboardSync'
import { SaveMenu } from './components/SaveMenu'

export default function App() {
  const [tab, setTab] = useState<TabId>('boutique')
  // aux commandes du biplan : la scène prend tout l'écran
  const flying = useGame(s => s.venue === 'avion')
  useEffect(() => startGameLoops(), [])
  useLeaderboardSync()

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
      {tab === 'succes' ? <Achievements /> : tab === 'histoire' ? <Story /> : tab === 'maree' ? <TidePanel /> : tab === 'stats' ? <Stats /> : tab === 'classement' ? <Leaderboard /> : tab === 'carnet' ? <Notebook /> : <Shop />}
      {/* sur mobile, ces liens se rangent dans un menu « ⋯ » en haut à droite */}
      <button className="menu-btn" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-label="Menu">
        {menuOpen ? '×' : '⋯'}
      </button>
      <div className={'extras' + (menuOpen ? ' extras--open' : '')}>
        {confirming ? (
          <div className="link-row">
            <span>tout recommencer ?</span>
            <button className="btn-s" onClick={() => { useGame.getState().reset(); setConfirming(false) }}>oui</button>
            <button className="btn-s" onClick={() => setConfirming(false)}>non</button>
          </div>
        ) : (
          <button className="btn-s" onClick={() => setConfirming(true)}><RestartIcon />recommencer</button>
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
      <BossCall />
      <FlightHud />
      <Toast />
      <Gains />
      <TideStory />
      <BlessingChooser />
      <Ending />
      <DebugMenu />
      <BattleWipe />
      <HandCursor />
    </div>
  )
}
