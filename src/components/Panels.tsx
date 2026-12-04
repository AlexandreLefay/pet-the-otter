import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useGame, BUY_AMOUNTS, bulk, count, isSeen, maxed, blocked, bonuses, tooEarly } from '../game/store'
import { ACHIEVEMENTS, STORY, UPGRADES } from '../game/data'
import { duration, fmt } from '../game/format'
import { SKILLS } from '../game/prestige'
import { FACTS } from '../game/facts'
import { locale, tr } from '../i18n'
import { BarsIcon, BookIcon, CloseIcon, CrownIcon, IdeaIcon, PencilIcon, StarIcon } from './Icons'

export type TabId = 'boutique' | 'succes' | 'histoire' | 'carnet' | 'maree' | 'stats' | 'classement' | 'suggestions'

// Sur ordinateur, la boutique et la marée restent à l'écran : le menu ne garde que les autres, chacun ouvre un volet.
const TABS: { id: TabId; name: string; icon: () => React.ReactElement }[] = [
  { id: 'succes', name: tr('Succès'), icon: StarIcon },
  { id: 'histoire', name: tr('Histoire'), icon: BookIcon },
  { id: 'carnet', name: tr('Carnet'), icon: PencilIcon },
  { id: 'stats', name: tr('Stats'), icon: BarsIcon },
  { id: 'classement', name: tr('Classement'), icon: CrownIcon },
  { id: 'suggestions', name: tr('Suggestions'), icon: IdeaIcon },
]

/** Ordinateur : le volet d'un menu, ouvert à côté du menu de gauche, par-dessus la scène. */
export function MenuDrawer({ tab, onClose, children }: { tab: TabId; onClose: () => void; children: React.ReactNode }) {
  const name = TABS.find(t => t.id === tab)?.name
  return (
    <aside className="drawer" aria-label={name}>
      <header className="drawer__head">
        <span className="drawer__title">{name}</span>
        <button className="btn-s drawer__close" onClick={onClose} aria-label={tr('fermer')}><CloseIcon /></button>
      </header>
      {children}
    </aside>
  )
}

/** Le menu de gauche (ordinateur) : un clic ouvre le volet du menu, un second le referme. */
export function Tabs({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  const unlocked = useGame(s => s.unlocked.length)
  return (
    <nav className="tabs">
      {TABS.map(t => (
        <button key={t.id} className={'tab' + (t.id === active ? ' tab--active' : '')} aria-pressed={t.id === active} onClick={() => onChange(t.id === active ? 'boutique' : t.id)}>
          <span className="tab__icon"><t.icon /></span>
          <span>{t.id === 'succes' ? tr('Succès {0}/{1}', unlocked, ACHIEVEMENTS.length) : t.name}</span>
        </button>
      ))}
    </nav>
  )
}

/** Toute la boutique en une seule liste, du moins cher au plus cher : une ligne par achat, son image à gauche. */
export function Shop() {
  const panel = useRef<HTMLDivElement>(null)
  return (
    <>
    {/* hors de la liste : il ne défile pas */}
    <BuyAmountPicker />
    <div ref={panel} className="panel panel--shop">
      <div className="shop__list">
        <ShopItems />
      </div>
    </div>
    <ScrollCue panel={panel} />
    </>
  )
}

/** « ↓ la suite » : il reste des achats plus bas ; un clic y descend. */
function ScrollCue({ panel }: { panel: React.RefObject<HTMLDivElement | null> }) {
  const [more, setMore] = useState(false)
  useEffect(() => {
    const el = panel.current
    if (!el) return
    const update = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 24)
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    for (const c of el.children) ro.observe(c)
    return () => { el.removeEventListener('scroll', update); ro.disconnect() }
  }, [panel])
  if (!more) return null
  return (
    <button className="cue" onClick={() => panel.current?.scrollBy({ top: panel.current.clientHeight * 0.75, behavior: 'smooth' })}>
      <i>↓</i>{tr('la suite')}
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

// les achats sans objet dans la scène ont une vignette dessinée ; les autres, une photo de leur objet
const DRAWN = new Set(['patte', 'gant', 'bain', 'brosse', 'massage', 'chatouilles', 'concert'])
const picture = (id: string) => `${import.meta.env.BASE_URL}shop/${id}.${DRAWN.has(id) ? 'svg' : 'webp'}`
const BY_PRICE = [...UPGRADES].sort((a, b) => a.base - b.base)

function ShopItems() {
  const galets = useGame(s => s.galets)
  const owned = useGame(s => s.owned)
  const buy = useGame(s => s.buy)
  const costMult = useGame(s => bonuses(s).cost)
  const marees = useGame(s => s.marees)
  const amount = useGame(s => s.buyAmount)
  // ce qui est déjà découvert, plus une seule carte mystère : la prochaine, la moins chère qu'on ne connaît pas
  const firstHidden = BY_PRICE.find(u => !isSeen(u, { galets, owned }) && !tooEarly(u, marees))
  // les achats réservés aux marées futures apparaissent, verrouillés, pour donner envie
  const items = BY_PRICE.filter(u => u === firstHidden || isSeen(u, { galets, owned }) || tooEarly(u, marees))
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
        const known = seen && !early
        return (
          <button key={u.id} className={'card card--row' + (known ? '' : ' card--hidden') + (full ? ' card--full' : '')} disabled={!can} onClick={() => buy(u.id, u.max === undefined ? amount : 1)} title={known ? u.desc : undefined}>
            <span className="card__pic">{seen || early ? <img src={picture(u.id)} alt="" draggable={false} /> : '?'}</span>
            <span className="card__name">{seen || early ? u.name : '? ? ?'}</span>
            <span className="card__count">{n || ''}</span>
            <span className="card__desc">{known ? u.desc : '…'}</span>
            <span className="card__cost">
              {early
                ? tr('après {0} grande{1} marée{2}', u.minMarees ?? 0, (u.minMarees ?? 0) > 1 ? 's' : '', (u.minMarees ?? 0) > 1 ? 's' : '')
                : full ? tr('adopté') : locked ? tr('il faut d’abord : {0}', needed ?? '') : tr('{0}{1} galets', lot.n > 1 ? `×${lot.n} · ` : '', fmt(c))}
            </span>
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
