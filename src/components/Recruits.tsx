import { useEffect, useState } from 'react'
import { HEROES } from '../game/battleData'
import { battleBus } from '../game/battleBus'
import { battleSound } from '../game/battleSound'
import { RECRUITS } from '../game/recruits'
import { useGame } from '../game/store'
import { words } from './words'
import { tr } from '../i18n'

// ——— « Le cousin a rejoint l'équipe » : la bannière manga des appels, au milieu de l'écran, quand on
// achète une loutre qui se bat. Un clic, ou quelques secondes, et elle s'en va.

const LAST_MS = 3600

export function RecruitBanner() {
  const next = useGame(s => s.joined[0])
  const busy = useGame(s => !!s.battle || s.tiding || s.ending || s.bossCall === 'ask' || !!s.cine || !!s.pending || s.venue !== 'none')
  if (!next || busy) return null
  return <Banner key={next.id + next.n} id={next.id} back={next.back} />
}

function Banner({ id, back }: { id: string; back: boolean }) {
  const hero = HEROES.find(h => h.id === id)!
  const recruit = RECRUITS[id]
  // le portrait est dessiné avec le vrai modèle, une fois
  const [face, setFace] = useState('')
  useEffect(() => {
    let live = true
    battleBus.face?.(hero.look).then(src => { if (live) setFace(src) }, () => { /* sans portrait */ })
    return () => { live = false }
  }, [hero.look])
  const close = () => useGame.getState().dismissJoined()
  useEffect(() => {
    battleSound.slam()
    const timer = window.setTimeout(() => useGame.getState().dismissJoined(), LAST_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <button className="recruit" onClick={close} aria-label={`${hero.name} ${back ? tr('est de retour') : tr('a rejoint l’équipe')}. ${back ? recruit.back : recruit.quote}`}>
      <div className="cut" style={{ '--d': `${LAST_MS / 1000}s` } as React.CSSProperties}>
        <div className="cut__dim" />
        <div className="cut__slab cut__slab--a" />
        <div className="cut__slab cut__slab--b" />
        <div className="cut__band">
          <div className="cut__lines" />
          <div className="cut__dots" />
          {face && <img className="cut__ghost" src={face} alt="" />}
          {face && <img className="cut__face" src={face} alt="" />}
          <div className="cut__text">
            <span className="cut__who">{back ? tr('de retour dans l’équipe') : tr('a rejoint l’équipe')}</span>
            <span className="cut__title">{words(hero.name).map(w => <span key={w.at}>{[...w.text].map((c, i) => <i key={i} style={{ animationDelay: `calc(var(--d) * ${0.1 + (w.at + i) * 0.008})` }}>{c}</i>)}</span>)}</span>
            <span className="cut__quote">{tr('« {0} »', back ? recruit.back : recruit.quote)}</span>
            <span className="cut__role">{tr('au combat :')} {recruit.role}</span>
          </div>
        </div>
      </div>
    </button>
  )
}
