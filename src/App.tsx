import { useEffect, useState } from 'react'
import { startGameLoops, useGame } from './game/store'
import { BoilFilters } from './components/Boil'
import { SceneView } from './components/SceneView'
import { HandCursor } from './components/HandCursor'
import { RestartIcon, DiscordIcon } from './components/Icons'
import { Counter, Gains, Logo, Mood, OnlineCount, SoundToggle, Toast } from './components/Hud'
import { Achievements, MenuDrawer, Notebook, Shop, Stats, Tabs } from './components/Panels'
import { Dock, type DockTab } from './components/Dock'
import { useMobile } from './components/useMobile'
import { Quiz } from './components/Quiz'
import { Blackjack } from './components/Blackjack'
import { BattlePanel } from './components/BattlePanel'
import { BossCall } from './components/BossCall'
import { BattleWipe } from './components/BattleScreen'
import { Cinema } from './components/Cinema'
import { Admin, NoticeBar } from './components/Admin'
import { BackupReminder } from './components/Backup'
import { Guide } from './components/Guide'
import { RecruitBanner } from './components/Recruits'
import { FlightHud } from './components/FlightHud'
import { CasinoPanel, ChoHan, Roulette } from './components/Casino'
import { BlessingChooser, Ending, TideDrawer, TidePanel } from './components/Tide'
import { TideStory } from './components/TideStory'
import { DebugMenu } from './components/DebugMenu'
import { Leaderboard } from './components/Leaderboard'
import { MiniBoard, Welcome } from './components/Ranking'
import { useLeaderboardSync } from './components/useLeaderboardSync'
import { Suggestions } from './components/Suggestions'
import { LangToggle } from './components/LangToggle'
import { Bell } from './components/Bell'
import { Frise } from './components/Frise'
import { SaveMenu } from './components/SaveMenu'
import { lang, tr } from './i18n'

export default function App() {
  const [tab, setTab] = useState<DockTab>('boutique')
  // l'onglet Histoire ouvre directement la frise, par-dessus le jeu
  const [frise, setFrise] = useState(false)
  const pick = (t: DockTab) => (t === 'histoire' ? setFrise(true) : setTab(t))
  // aux commandes du biplan : la scène prend tout l'écran
  const flying = useGame(s => s.venue === 'avion')
  const cine = useGame(s => !!s.cine)
  useEffect(() => startGameLoops(), [])
  useLeaderboardSync()

  // confirmation intégrée (pas de confirm() natif : bloqué dans certains cadres)
  const [confirming, setConfirming] = useState(false)
  const mobile = useMobile()
  // ordinateur : Échap referme le volet ouvert à gauche (la boutique, elle, reste)
  useEffect(() => {
    if (mobile || tab === 'boutique') return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !frise) setTab('boutique') }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [mobile, tab, frise])

  const panel = tab === 'succes' ? <Achievements /> : tab === 'maree' ? <TidePanel /> : tab === 'stats' ? <Stats /> : tab === 'classement' ? <Leaderboard /> : tab === 'suggestions' ? <Suggestions /> : tab === 'carnet' ? <Notebook /> : <Shop />
  const extras = (
    <>
      {confirming ? (
        <div className="link-row">
          <span>{tr('tout recommencer ?')}</span>
          <button className="btn-s" onClick={() => { useGame.getState().reset(); setConfirming(false) }}>{tr('oui')}</button>
          <button className="btn-s" onClick={() => setConfirming(false)}>{tr('non')}</button>
        </div>
      ) : (
        <button className="btn-s" onClick={() => setConfirming(true)}><RestartIcon />{tr('recommencer')}</button>
      )}
      <SoundToggle />
      <div className="extras__row"><SaveMenu /><LangToggle /><a className="btn-s" href={lang === 'fr' ? 'a-propos/' : 'about/'} target="_blank" rel="noopener">{tr('à propos')}</a><a className="btn-s" href="https://discord.com/users/266975855161507840" target="_blank" rel="noopener" title={tr('Le créateur du jeu sur Discord')}><DiscordIcon />{tr('Discord')}</a></div>
    </>
  )

  return (
    <div className={'game' + (flying ? ' game--flying' : '') + (cine ? ' game--cine' : '')}>
      <BoilFilters />
      <SceneView />
      <Logo />
      <OnlineCount />
      <Bell />
      <Counter />
      <Mood />
      {mobile ? (
        <>
          <Dock tab={tab} onTab={pick} panel={panel} extras={extras} />
          <MiniBoard chip onOpen={() => { setTab('classement'); useGame.setState({ sheet: true }) }} />
        </>
      ) : (
        <>
          <Tabs active={frise ? 'histoire' : tab === 'plus' ? 'boutique' : tab} onChange={pick} />
          {/* la boutique et la marée restent à l'écran ; les autres menus s'ouvrent en volet, à côté du menu */}
          <Shop />
          <TideDrawer />
          {tab !== 'boutique' && tab !== 'plus' && tab !== 'maree' && (
            <MenuDrawer tab={tab} onClose={() => setTab('boutique')}>{panel}</MenuDrawer>
          )}
          <div className="extras">{extras}</div>
          {tab !== 'classement' && <MiniBoard onOpen={() => setTab('classement')} />}
        </>
      )}
      {frise && <Frise onClose={() => setFrise(false)} />}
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
      <Cinema />
      <Guide />
      <RecruitBanner />
      <Welcome />
      <BackupReminder />
      <NoticeBar />
      <DebugMenu />
      <Admin />
      <BattleWipe />
      <HandCursor />
    </div>
  )
}
