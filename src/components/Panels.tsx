import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useGame, BUY_AMOUNTS, bulk, count, isSeen, maxed, blocked, bonuses, tooEarly } from '../game/store'
import { ACHIEVEMENTS, STORY, STORY_PARTS, UPGRADES, type Category } from '../game/data'
import { duration, fmt } from '../game/format'
import { SKILLS, TIDE_THRESHOLD } from '../game/prestige'
import { FACTS } from '../game/facts'
import { locale, tr } from '../i18n'
import { Frise } from './Frise'

export type TabId = 'boutique' | 'succes' | 'histoire' | 'carnet' | 'maree' | 'stats' | 'classement' | 'suggestions'

const SECTIONS: { id: Category; name: string }[] = [
  { id: 'caresses', name: tr('Caresses') },
  { id: 'accessoires', name: tr('Accessoires') },
  { id: 'decors', name: tr('Décors') },
  { id: 'famille', name: tr('Famille') },
]

const TABS: { id: TabId; name: string }[] = [
  { id: 'boutique', name: tr('Boutique') },
  { id: 'succes', name: tr('Succès') },
  { id: 'histoire', name: tr('Histoire') },
  { id: 'carnet', name: tr('Carnet') },
  { id: 'maree', name: tr('Marée') },
  { id: 'stats', name: tr('Stats') },
  { id: 'classement', name: tr('Classement') },
  { id: 'suggestions', name: tr('Suggestions') },
]

export function Tabs({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  const unlocked = useGame(s => s.unlocked.length)
  // l'onglet Marée n'apparaît qu'une fois la première perle à portée
  const tideOpen = useGame(s => s.marees > 0 || s.perles > 0 || s.totalGalets >= TIDE_THRESHOLD)
  return (
    <nav className="tabs">
      {TABS.filter(t => t.id !== 'maree' || tideOpen).map(t => (
        <button key={t.id} className={'tab' + (t.id === active ? ' tab--active' : '')} onClick={() => onChange(t.id)}>
          <span className="tab__dot" />
          <span>{t.id === 'succes' ? tr('Succès {0}/{1}', unlocked, ACHIEVEMENTS.length) : t.name}</span>
        </button>
      ))}
    </nav>
  )
}

/** Toute la boutique sur un seul écran, rangée par sections. */
export function Shop() {
  const panel = useRef<HTMLDivElement>(null)
  return (
    <>
    {/* hors de la liste : il ne défile pas */}
    <BuyAmountPicker />
    <div ref={panel} className="panel panel--shop">
      {SECTIONS.map(sec => (
        <section key={sec.id} className="shop__section">
          <h3 className="shop__title">{sec.name}</h3>
          <div className="shop__grid">
            <ShopItems category={sec.id} />
          </div>
        </section>
      ))}
    </div>
    <ScrollCue panel={panel} />
    </>
  )
}

/** « ↓ Décors · Famille » : ce qui se trouve plus bas dans la liste ; un clic y descend. */
function ScrollCue({ panel }: { panel: React.RefObject<HTMLDivElement | null> }) {
  const [label, setLabel] = useState('')
  useEffect(() => {
    const el = panel.current
    if (!el) return
    const update = () => {
      const bottom = el.scrollTop + el.clientHeight
      if (el.scrollHeight - bottom < 24) return setLabel('')
      const below = [...el.querySelectorAll<HTMLElement>('.shop__title')].filter(t => t.offsetTop > bottom - 70).map(t => t.textContent)
      setLabel(below.join(' · ') || tr('la suite'))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    for (const c of el.children) ro.observe(c)
    return () => { el.removeEventListener('scroll', update); ro.disconnect() }
  }, [panel])
  if (!label) return null
  return (
    <button className="cue" onClick={() => panel.current?.scrollBy({ top: panel.current.clientHeight * 0.75, behavior: 'smooth' })}>
      <i>↓</i>{label}
    </button>
  )
}

/** Combien acheter d'un clic : ×1, ×10, ×100 ou le maximum (pour les achats qui se cumulent). */
function BuyAmountPicker() {
  const amount = useGame(s => s.buyAmount)
  const setAmount = useGame(s => s.setBuyAmount)
  return (
    <div className="buyamt" role="radiogroup" aria-label={tr('Quantité achetée par clic')}>
      <span className="buyamt__label">{tr('acheter')}</span>
      {BUY_AMOUNTS.map(n => (
        <button key={n} role="radio" aria-checked={amount === n} className={'buyamt__btn' + (amount === n ? ' buyamt__btn--on' : '')} onClick={() => setAmount(n)}>
          {n === 'max' ? 'max' : `×${n}`}
        </button>
      ))}
    </div>
  )
}

function ShopItems({ category }: { category: Category }) {
  const galets = useGame(s => s.galets)
  const owned = useGame(s => s.owned)
  const buy = useGame(s => s.buy)
  const costMult = useGame(s => bonuses(s).cost)
  const marees = useGame(s => s.marees)
  const amount = useGame(s => s.buyAmount)
  // on montre ce qui est déjà découvert, plus une seule carte mystère par section
  const all = UPGRADES.filter(u => u.category === category)
  const firstHidden = all.find(u => !isSeen(u, { galets, owned }))
  // les achats réservés aux marées futures apparaissent, verrouillés, pour donner envie
  const items = all.filter(u => u === firstHidden || isSeen(u, { galets, owned }) || tooEarly(u, marees))
  return (
    <>
      {items.map(u => {
        // les achats uniques s'achètent toujours un par un
        const lot = bulk(u, owned, costMult, u.max === undefined ? amount : 1, galets)
        const c = lot.total
        const seen = isSeen(u, { galets, owned })
        const full = maxed(u, owned)
        const locked = blocked(u, owned)
        const needed = locked ? UPGRADES.find(x => x.id === u.requires)?.name.toLowerCase() : ''
        const early = tooEarly(u, marees)
        const can = seen && !full && !locked && !early && lot.n > 0 && galets >= c
        const n = count(owned, u.id)
        return (
          <button key={u.id} className={'card' + (seen && !early ? '' : ' card--hidden')} disabled={!can} onClick={() => buy(u.id, u.max === undefined ? amount : 1)}>
            <div className="card__name">{seen || early ? u.name : '? ? ?'}</div>
            <div className="card__count">{n || ''}</div>
            <div className="card__desc">{seen && !early ? u.desc : '…'}</div>
            <div className="card__cost">
              {early
                ? tr('après {0} grande{1} marée{2}', u.minMarees ?? 0, (u.minMarees ?? 0) > 1 ? 's' : '', (u.minMarees ?? 0) > 1 ? 's' : '')
                : full ? tr('adopté') : locked ? tr('il faut d’abord : {0}', needed ?? '') : tr('{0}{1} galets', lot.n > 1 ? `×${lot.n} · ` : '', fmt(c))}
            </div>
          </button>
        )
      })}
    </>
  )
}

export function Achievements() {
  const unlocked = useGame(s => s.unlocked)
  return (
    <div className="panel">
      {ACHIEVEMENTS.map(a => {
        const ok = unlocked.includes(a.id)
        return (
          <div key={a.id} className={'badge' + (ok ? '' : ' badge--locked')}>
            <div className="badge__ring">{a.name[0]}</div>
            <div>
              <div className="badge__name">{a.name}</div>
              <div className="badge__desc">{a.desc}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Onglet « Histoire » : le chapitre, son avancement, et tout son récit, partie par partie. */
export function Story() {
  const chapters = useGame(s => s.chapters)
  const finished = useGame(s => s.finished)
  const play = useGame(s => s.playCine)
  const read = STORY.filter(c => chapters.includes(c.id)).length
  const [frise, setFrise] = useState(false)
  return (
    <div className="panel story">
      <header className="story__head">
        <span className="story__no">{tr('Chapitre 1')}</span>
        <h3 className="story__title">{tr('La flaque')}</h3>
        <div className="story__bar" role="progressbar" aria-valuenow={read} aria-valuemax={STORY.length} aria-label={tr('pages lues')}><i style={{ width: `${(read / STORY.length) * 100}%` }} /></div>
        <div className="story__count">{read} / {STORY.length} {tr('pages')}</div>
        <button className="btn-s story__frise" onClick={() => setFrise(true)}>{tr('▸ dérouler la frise')}</button>
        {frise && <Frise onClose={() => setFrise(false)} />}
        <div className="replay">
          <button className="btn-s" onClick={() => play('intro')}>{tr('▸ revoir l’arrivée')}</button>
          {chapters.includes('goelands') && <button className="btn-s" onClick={() => play('boss')}>{tr('▸ revoir le Percepteur')}</button>}
          {finished && <button className="btn-s" onClick={() => play('revolution')}>{tr('▸ revoir la révolution')}</button>}
          {finished && <button className="btn-s" onClick={() => play('outro')}>{tr('▸ revoir la fin')}</button>}
        </div>
      </header>
      {STORY_PARTS.map(part => {
        const known = part.pages.filter(c => chapters.includes(c.id))
        const left = part.pages.length - known.length
        return (
          <section key={part.title} className={'story__part' + (known.length ? '' : ' story__part--locked')}>
            <h4 className="story__sub">{known.length ? part.title : '? ? ?'}</h4>
            {known.map(c => (
              <article key={c.id} className="story__page">
                <h5>{c.title}</h5>
                <p>{c.text}</p>
              </article>
            ))}
            {left > 0 && <p className="story__left">{known.length ? tr('encore {0} page{1} à découvrir', left, left > 1 ? 's' : '') : tr('pas encore écrit')}</p>}
          </section>
        )
      })}
      <header className="story__head story__head--next">
        <span className="story__no">{tr('Chapitre 2')}</span>
        <h3 className="story__title">{finished ? tr('Le ciel') : '? ? ?'}</h3>
        <div className="story__count">{tr('à venir')}</div>
      </header>
    </div>
  )
}

const day = (ms: number) => (ms ? new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '—')

/** Onglet « Stats » : les chiffres de toute la partie. */
export function Stats() {
  // on ne lit que ce qui est affiché : pas de nouveau rendu à chaque tick pour le reste
  const s = useGame(useShallow(x => ({ owned: x.owned, caresses: x.caresses, totalGalets: x.totalGalets, marees: x.marees, blessings: x.blessings, skills: x.skills, unlocked: x.unlocked, chapters: x.chapters, facts: x.facts, stats: x.stats })))
  const st = s.stats
  const otters = 1 + (s.owned.bebe || 0) + (s.owned.jumeau || 0) + (s.owned.amie || 0) + (s.owned.cousin || 0) + (s.owned.grandmere || 0) + (s.owned.sucree || 0) + (s.owned.sainte || 0) + 3 * (s.owned.voisins || 0)
  const items = Object.values(s.owned).reduce((a, b) => a + b, 0)
  const rows: [string, string][] = [
    [tr('caresses'), fmt(s.caresses)],
    [tr('galets gagnés au total'), fmt(st.allGalets)],
    [tr('galets gagnés depuis la dernière marée'), fmt(s.totalGalets)],
    [tr('record de galets / s'), fmt(st.bestRate)],
    [tr('achats effectués'), fmt(st.buys)],
    [tr('objets en ce moment'), fmt(items)],
    [tr('loutres dans la mare'), fmt(otters)],
    [tr('grandes marées'), fmt(s.marees)],
    [tr('perles gagnées'), fmt(st.pearlsEarned)],
    [tr('bénédictions'), fmt(s.blessings.length)],
    [tr('compétences'), `${s.skills.length} / ${SKILLS.length}`],
    [tr('coups d’éclat (×10)'), fmt(st.crits)],
    [tr('succès'), `${s.unlocked.length} / ${ACHIEVEMENTS.length}`],
    [tr('faits dans le carnet'), `${s.facts.length} / ${FACTS.length}`],
    [tr('quiz réussis'), `${st.quizRight} / ${st.quizzes}`],
    [tr('pages d’histoire'), `${s.chapters.length} / ${STORY.length}`],
    [tr('première caresse'), day(st.startedAt)],
    [tr('le milliard'), st.finishedAt ? day(st.finishedAt) : tr('pas encore')],
  ]
  return (
    <div className="panel">
      <h3 className="shop__title">{tr('Statistiques')}</h3>
      <div className="stats__time" title={tr('tout le temps passé avec le jeu ouvert, marées comprises')}><span>{tr('temps de jeu')}</span><b>{duration(st.playSec)}</b></div>
      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k} className="stats__row">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Onglet « Carnet » : les faits sur les loutres découverts en jouant. */
export function Notebook() {
  const facts = useGame(s => s.facts)
  return (
    <div className="panel">
      <h3 className="shop__title">{tr('Le carnet ·')} {facts.length} / {FACTS.length}</h3>
      <p className="chapter__text">{tr('De vrais faits sur les loutres. On les découvre en achetant, au fil du jeu, et en répondant aux quiz.')}</p>
      {FACTS.map((f, i) => {
        const ok = facts.includes(f.id)
        return (
          <div key={f.id} className={'chapter' + (ok ? '' : ' chapter--locked')}>
            <div className="chapter__title">{tr('n° {0}', i + 1)}</div>
            <div className="chapter__text">{ok ? f.text : '…'}</div>
          </div>
        )
      })}
    </div>
  )
}
