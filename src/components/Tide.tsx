import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sound } from '../game/sound'
import { useGame } from '../game/store'
import { BLESSINGS, GOAL, SKILLS, SKILL_BRANCHES, TIDE_THRESHOLD, capacity, pearlGain } from '../game/prestige'
import { fmt } from '../game/format'
import { PlanDrawing } from './Plan'
import { tr } from '../i18n'

/** Une perle : rond blanc cerné d'encre, avec un reflet. */
function PearlIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden style={{ overflow: 'visible', flex: 'none' }}>
      <g style={{ filter: 'var(--boil)' }} stroke="#1b1a18" strokeWidth={1.8}>
        <circle cx={10} cy={10} r={7.5} fill="#fff" />
        <path d="M6.5 8 q1.2 -2.4 3.6 -2.6" fill="none" strokeWidth={1.3} strokeLinecap="round" />
      </g>
    </svg>
  )
}

const blessingName = (id: string) => BLESSINGS.find(b => b.id === id)?.name ?? id

/** La marée est-elle à portée ? (avant la première perle possible, on n'en parle pas) */
const useTideOpen = () => useGame(s => s.marees > 0 || s.perles > 0 || s.totalGalets >= TIDE_THRESHOLD)

/** Le bouton de la marée, avec sa confirmation ; avant la première perle, ce qu'il reste à gagner. */
function TideAction({ short = false }: { short?: boolean }) {
  const total = useGame(s => s.totalGalets)
  const blessings = useGame(s => s.blessings)
  const skills = useGame(s => s.skills)
  const tide = useGame(s => s.tide)
  const [confirm, setConfirm] = useState(false)
  const gain = pearlGain(total, blessings, skills)
  if (gain < 1 && short) return <span className="tide__hint">{tr('1re perle :')} {fmt(total)} / {fmt(TIDE_THRESHOLD)}</span>
  if (gain < 1) return <p className="tide__hint">{tr('Il faut gagner')} {fmt(TIDE_THRESHOLD)} {tr('galets pendant une partie pour obtenir une perle (')}{fmt(total)} / {fmt(TIDE_THRESHOLD)}).</p>
  return confirm ? (
    <div className="tide__confirm">
      <span>{tr('vraiment ?')}</span>
      <button className="tide__btn" onClick={() => { tide(); setConfirm(false) }}>{tr('oui, la marée')}</button>
      <button className="btn-s" onClick={() => setConfirm(false)}>{tr('non')}</button>
    </div>
  ) : (
    <button className="tide__btn" onClick={() => setConfirm(true)}>{short ? tr('déclencher · +') : tr('déclencher la marée · +')}{gain} <PearlIcon size={14} /></button>
  )
}

/**
 * Ordinateur : la marée en tiroir au pied de la boutique. Replié, il montre les perles, la flaque qui se remplit et
 * le bouton ; déplié, il monte par-dessus la boutique avec toutes les explications, les bénédictions et l'arbre.
 */
export function TideDrawer() {
  const [open, setOpen] = useState(false)
  // Échap replie le tiroir
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])
  const shown = useTideOpen()
  const perles = useGame(s => s.perles)
  const galets = useGame(s => s.galets)
  const cap = useGame(s => capacity(s))
  // la boutique s'arrête juste au-dessus du tiroir replié (sa hauteur varie avec la langue et la largeur)
  const box = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = box.current, game = el?.closest<HTMLElement>('.game')
    if (!el || !game || open) return
    const ro = new ResizeObserver(() => game.style.setProperty('--tide-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [open, shown])
  if (!shown) return null
  const full = Math.min(1, galets / cap)
  return (
    <aside ref={box} className={'tidebox' + (open ? ' tidebox--open' : '')} aria-label={tr('La grande marée')}>
      <div className="tidebox__head">
        <span className="tidebox__label">{tr('La grande marée')}</span>
        <span className="tidebox__pearls"><PearlIcon size={15} /><b>{perles}</b></span>
        {/* un vrai bouton, avec ce qu'il fait écrit dessus */}
        <button className="btn-s tidebox__toggle" onClick={() => setOpen(o => !o)} aria-expanded={open}>
          {open ? tr('replier') : tr('détails')} <span aria-hidden>{open ? '▾' : '▴'}</span>
        </button>
      </div>
      {open && <div className="tidebox__body"><TidePanel embedded /></div>}
      <div className="tidebox__foot">
        <div className="tidebox__gauge" title={tr('la flaque')}><i style={{ width: `${full * 100}%` }} /></div>
        <div className="tidebox__row">
          <span className="tidebox__fill">{fmt(galets)} / {fmt(cap)}</span>
          <TideAction short />
        </div>
        {!open && <p className="tidebox__why">{tr('Tout repart de zéro, mais tu gardes tes perles : chacune donne +1 % pour toujours.')}</p>}
      </div>
    </aside>
  )
}

/** Onglet « Marée » : déclencher la marée, voir ses bénédictions, dépenser ses perles. `embedded` : dans le tiroir,
 *  qui montre déjà les perles et le bouton. */
export function TidePanel({ embedded = false }: { embedded?: boolean }) {
  const perles = useGame(s => s.perles)
  const marees = useGame(s => s.marees)
  const blessings = useGame(s => s.blessings)
  const skills = useGame(s => s.skills)
  const buySkill = useGame(s => s.buySkill)
  const cap = useGame(s => capacity(s))
  // contenance de la flaque après la prochaine marée
  const nextCap = capacity({ marees: marees + 1, blessings, skills })

  // bénédictions regroupées : « Doigts de fée ×2 »
  const counts: Record<string, number> = {}
  blessings.forEach(id => { counts[id] = (counts[id] || 0) + 1 })

  return (
    <div className="panel panel--tide">
      {!embedded && <section className="tide__head">
        <div className="tide__pearls">
          <PearlIcon size={26} />
          <span className="tide__count">{perles}</span>
          <span className="tide__unit">{tr('perle')}{perles > 1 ? 's' : ''}</span>
        </div>
        <div className="tide__sub">
          {marees ? tr('{0} marée{1} passée{2}', marees, marees > 1 ? 's' : '', marees > 1 ? 's' : '') : tr('aucune marée pour l’instant')} {tr('· chaque perle gardée : +1 % de production')}</div>
      </section>}
      {embedded && <p className="tide__sub">{marees ? tr('{0} marée{1} passée{2}', marees, marees > 1 ? 's' : '', marees > 1 ? 's' : '') : tr('aucune marée pour l’instant')} {tr('· chaque perle gardée : +1 % de production')}</p>}

      <section className="tide__box">
        <h3 className="shop__title">{tr('La grande marée')}</h3>
        <p className="tide__text">{tr('Tout recommence à zéro : galets, achats, loutres. Tu gardes tes perles, tes succès, l’histoire, et tu choisis une bénédiction parmi trois. La flaque, elle, s’agrandit :')}{' '}<b>{fmt(cap)}</b> → <b>{fmt(nextCap)}</b> {tr('galets. Il en faudra')} {fmt(GOAL)} {tr('pour finir le jeu.')}</p>
        {!embedded && <TideAction />}
      </section>

      {marees > 0 && (
        <section className="shop__section">
          <h3 className="shop__title">{tr('Le plan, par morceaux ·')} {Math.min(3, marees)} / 3</h3>
          <PlanDrawing parts={Math.min(3, marees)} />
          <p className="tide__hint">{marees < 3 ? tr('Elle dit que ce n’est rien.') : tr('Elle dit que ce n’est toujours rien.')}</p>
        </section>
      )}

      {blessings.length > 0 && (
        <section className="shop__section">
          <h3 className="shop__title">{tr('Bénédictions')}</h3>
          <ul className="tide__list">
            {Object.entries(counts).map(([id, k]) => (
              <li key={id}>
                <b>{blessingName(id)}</b>
                {k > 1 ? ` ×${k}` : ''} — {BLESSINGS.find(b => b.id === id)?.desc}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="shop__section">
        <h3 className="shop__title">{tr('Arbre des perles')}</h3>
        <div className="tree">
          {SKILL_BRANCHES.map(br => (
            <div key={br.id} className="tree__branch">
              <div className="tree__name">{br.name}</div>
              {SKILLS.filter(k => k.branch === br.id).map(k => {
                const ownedSkill = skills.includes(k.id)
                const open = !k.requires || skills.includes(k.requires)
                const can = !ownedSkill && open && perles >= k.cost
                return (
                  <button
                    key={k.id}
                    className={'node' + (ownedSkill ? ' node--owned' : open ? '' : ' node--locked')}
                    disabled={!can}
                    onClick={() => buySkill(k.id)}
                  >
                    <span className="node__name">{k.name}</span>
                    <span className="node__desc">{k.desc}</span>
                    <span className="node__cost">
                      {ownedSkill ? tr('acquis') : (
                        <>
                          {k.cost} <PearlIcon size={11} />
                        </>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/** Après la marée : on choisit une bénédiction parmi trois (le jeu attend ce choix). */
export function BlessingChooser() {
  const pending = useGame(s => s.pending)
  const marees = useGame(s => s.marees)
  const choose = useGame(s => s.chooseBlessing)
  // on laisse la vague se retirer avant de proposer les bénédictions
  const tiding = useGame(s => s.tiding)
  if (!pending || tiding) return null
  return (
    <div className="chooser" role="dialog" aria-label={tr('Choisir une bénédiction')}>
      {marees <= 3 && <div className="chooser__plan"><PlanDrawing parts={marees} /><span>{tr('Et un morceau du plan. Elle l’a rangé très vite.')}</span></div>}
      <div className="chooser__title">{tr('La survivante a trouvé quelque chose dans la vase.')}</div>
      <div className="chooser__sub">{tr('C’est une bénédiction. Choisis-en une : elle te suivra pour toutes les marées à venir.')}</div>
      <div className="chooser__cards">
        {pending.map(id => {
          const b = BLESSINGS.find(x => x.id === id)!
          return (
            <button key={id} className="card chooser__card" onClick={() => choose(id)}>
              <PearlIcon size={22} />
              <div className="card__name">{b.name}</div>
              <div className="card__desc">{b.desc}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Le milliard est atteint : l'écran de fin (on peut continuer à jouer). */
export function Ending() {
  const ending = useGame(s => s.ending)
  const marees = useGame(s => s.marees)
  const caresses = useGame(s => s.caresses)
  const unlocked = useGame(s => s.unlocked.length)
  const close = useGame(s => s.closeEnding)
  if (!ending) return null
  return (
    <div className="chooser" role="dialog" aria-label={tr('Fin')}>
      <Fireworks />
      <div className="chooser__title">{tr('Fin.')}</div>
      <div className="chooser__sub">{tr('La fusée est revenue le lendemain. Elle avait oublié ses lunettes. Elle repartira, promis ; en attendant, elle flotte.')}</div>
      <div className="ending__stats">
        <div><b>{marees}</b>{tr('marée')}{marees > 1 ? 's' : ''}</div>
        <div><b>{fmt(caresses)}</b>{tr('caresses')}</div>
        <div><b>{unlocked}</b>{tr('succès')}</div>
      </div>
      <div className="ending__next">{tr('chapitre 2 · le ciel')} <span>{tr('à venir')}</span></div>
      <button className="tide__btn" style={{ marginTop: 18 }} onClick={close}>{tr('continuer à flotter')}</button>
    </div>
  )
}

/**
 * Feu d'artifice à l'encre : des gerbes de traits noirs et de petits galets bleus qui
 * éclatent, retombent et s'effacent, tant que l'écran de fin est ouvert.
 */
function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    type P = { x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; max: number; blue: boolean }
    const parts: P[] = []
    let raf = 0, last = performance.now(), nextBurst = 0, bursts = 0
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      cv.width = cv.clientWidth * dpr
      cv.height = cv.clientHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    window.addEventListener('resize', fit)
    const burst = () => {
      const w = cv.clientWidth, h = cv.clientHeight
      const x = w * (0.1 + Math.random() * 0.8), y = h * (0.07 + Math.random() * 0.2)
      const n = reduce ? 14 : 34
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.2
        const sp = 110 + Math.random() * 120
        parts.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.9 + Math.random() * 0.5, blue: Math.random() < 0.3 })
      }
      if (bursts++ < 12) sound.buy(4 + (bursts % 6))
    }
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      if (t > nextBurst) { burst(); nextBurst = t + (reduce ? 1600 : 520 + Math.random() * 500) }
      ctx.clearRect(0, 0, cv.clientWidth, cv.clientHeight)
      ctx.lineCap = 'round'
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        p.life += dt
        if (p.life >= p.max) { parts.splice(i, 1); continue }
        p.px = p.x; p.py = p.y
        p.vy += 90 * dt // ça retombe
        p.vx *= 1 - dt * 0.9; p.vy *= 1 - dt * 0.4
        p.x += p.vx * dt; p.y += p.vy * dt
        const k = 1 - p.life / p.max
        ctx.globalAlpha = Math.min(1, k * 1.6)
        if (p.blue) {
          // un petit galet bleu
          ctx.fillStyle = '#4a8fd4'
          ctx.strokeStyle = '#1b1a18'
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.ellipse(p.x, p.y, 4.2, 2.8, Math.atan2(p.vy, p.vx), 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        } else {
          // un trait d'encre, qui s'allonge avec la vitesse
          ctx.strokeStyle = '#1b1a18'
          ctx.lineWidth = 2.2 * k + 0.6
          ctx.beginPath()
          ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05)
          ctx.lineTo(p.x, p.y)
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', fit)
    }
  }, [])
  return <canvas ref={ref} className="fireworks" aria-hidden />
}
