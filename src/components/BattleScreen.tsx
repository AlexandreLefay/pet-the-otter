import { useEffect, useRef, useState } from 'react'
import { battleBus, type ScreenFx } from '../game/battleBus'
import { battleSound } from '../game/battleSound'

// ——— Ce qui se passe « sur l'écran » pendant un combat : bannière d'appel façon manga, noms des
// techniques, flashs, images inversées, traits de vitesse, bandes noires, et le rideau d'encre.

export interface CutIn { id: number; foe: boolean; model: string; who: string; title: string; quote: string }

/** Les mots d'un titre, et le rang de leur première lettre. */
const words = (s: string) => {
  let at = 0
  return s.split(' ').map(text => { const w = { text, at }; at += text.length + 1; return w })
}
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function BattleScreen({ banner, cut, face, speed, onCut }: {
  banner: { id: number; text: string; foe: boolean } | null
  cut: CutIn | null
  face?: string
  speed: number
  onCut: (key: string, title?: string, quote?: string) => void
}) {
  const flash = useRef<HTMLDivElement>(null)
  const invert = useRef<HTMLDivElement>(null)
  const lines = useRef<HTMLDivElement>(null)
  const [bars, setBars] = useState(false)

  useEffect(() => {
    const still = calm()
    battleBus.screen = (fx: ScreenFx) => {
      if (fx.type === 'bars') setBars(fx.on)
      else if (fx.type === 'cutin') { battleSound.slam(); onCut(fx.key, fx.title, fx.quote) }
      else if (still) return
      else if (fx.type === 'flash') flash.current?.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' })
      else if (fx.type === 'invert') invert.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.99 }, { opacity: 0 }], { duration: 110 })
      else if (fx.type === 'lines') lines.current?.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.2 }, { opacity: 0.6, offset: 0.7 }, { opacity: 0 }], { duration: fx.ms })
    }
    return () => { battleBus.screen = null }
  }, [onCut])

  return (
    <div className="bs" aria-hidden>
      <div className={'bs-bars' + (bars ? ' bs-bars--on' : '')} />
      <div ref={lines} className="bs-lines" />
      <div ref={invert} className="bs-invert" />
      <div ref={flash} className="bs-flash" />
      {banner && <div key={banner.id} className={'bs-banner' + (banner.foe ? ' bs-banner--foe' : '')}><span>{banner.text}</span></div>}
      {cut && (
        <div key={cut.id} className={'cut' + (cut.foe ? ' cut--foe' : '')} style={{ '--d': `${2.3 / speed}s` } as React.CSSProperties}>
          <div className="cut__dim" />
          <div className="cut__slab cut__slab--a" />
          <div className="cut__slab cut__slab--b" />
          <div className="cut__band">
            <div className="cut__lines" />
            <div className="cut__dots" />
            {face && <img className="cut__ghost" src={face} alt="" />}
            {face && <img className="cut__face" src={face} alt="" />}
            <div className="cut__text">
              <span className="cut__who">{cut.who}</span>
              <span className="cut__title">{words(cut.title).map(w => <span key={w.at}>{[...w.text].map((c, i) => <i key={i} style={{ animationDelay: `calc(var(--d) * ${0.16 + (w.at + i) * 0.011})` }}>{c}</i>)}</span>)}</span>
              <span className="cut__quote">« {cut.quote} »</span>
            </div>
          </div>
          <div className="cut__slam" />
        </div>
      )}
    </div>
  )
}

/** Le rideau d'encre, entre le plateau et le combat. */
export function BattleWipe() {
  const [phase, setPhase] = useState<'idle' | 'in' | 'out'>('idle')
  useEffect(() => {
    let timers: number[] = []
    const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)) }
    battleBus.wipe = then => {
      timers.forEach(clearTimeout)
      timers = []
      setPhase('in')
      battleSound.dash()
      later(560, () => {
        then()
        later(160, () => setPhase('out'))
        later(900, () => setPhase('idle'))
      })
    }
    return () => { timers.forEach(clearTimeout); battleBus.wipe = null }
  }, [])
  if (phase === 'idle') return null
  return <div className={'wipe wipe--' + phase} aria-hidden>{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
}
