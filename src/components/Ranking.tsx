import { useEffect, useRef, useState } from 'react'
import { fmt } from '../game/format'
import { cleanName, setPseudo } from '../game/leaderboard'
import { importSave, useGame } from '../game/store'
import { usePseudo, useRanking, useTop } from './useTop'
import { sendScore } from './useLeaderboardSync'
import { lang, tr } from '../i18n'
import { LangToggle } from './LangToggle'

// ——— Le classement à portée de regard : l'accueil qui demande un pseudo, et le mini-classement
// posé sur la scène (une pastille sur téléphone).

const ASKED = 'loutre-pseudo-plus-tard'
const skipped = () => { try { return sessionStorage.getItem(ASKED) === '1' } catch { return false } }
const ordinal = (n: number) => {
  if (lang === 'fr') return n === 1 ? '1ʳᵉ' : `${n}ᵉ`
  const end = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return n + end
}

/** Des pseudos au hasard (16 caractères au plus). */
const IDEAS = [tr('Loutre masquée'), tr('Galet volant'), tr('Moustache'), tr('Plouf'), tr('Docteur Plouf'), tr('Sieste royale'), tr('Caillou Premier'), tr('Nage dorsale'), tr('Vice-loutre'), tr('Baron Galet'), tr('Madame Flaque'), tr('Patte humide'), tr('Loutre du matin'), tr('Amiral Bain'), tr('Oursin discret'), tr('Algue sauvage')]

/** À la première visite (et aux suivantes tant qu'il n'y en a pas) : choisir un pseudo. */
export function Welcome() {
  const name = usePseudo()
  const blocked = useGame(s => !!s.battle || s.tiding || !!s.pending || s.ending || !!s.cine || s.venue !== 'none')
  const [closed, setClosed] = useState(skipped)
  // le mini-classement peut rouvrir l'accueil
  useEffect(() => {
    const open = () => setClosed(false)
    window.addEventListener('loutre-pseudo', open)
    return () => window.removeEventListener('loutre-pseudo', open)
  }, [])
  if (name || closed || blocked) return null
  const later = () => {
    try { sessionStorage.setItem(ASKED, '1') } catch { /* navigation privée */ }
    setClosed(true)
  }
  return <WelcomeCard onLater={later} />
}

function WelcomeCard({ onLater }: { onLater: () => void }) {
  const { list } = useTop()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // au doigt, on n'ouvre pas le clavier d'office : il cacherait tout
  useEffect(() => { if (window.matchMedia('(pointer: fine)').matches) input.current?.focus() }, [])
  const go = () => {
    const clean = cleanName(draft)
    if (!clean) { setError(tr('2 à 16 caractères : lettres, chiffres, espaces, - _ \' .')); input.current?.focus(); return }
    setPseudo(clean)
    sendScore()
    useGame.getState().notify(tr('Bienvenue, {0}. La loutre a noté ton nom sur un galet.', clean))
  }
  // déjà joué ailleurs : reprendre avec son code de sauvegarde
  const [resume, setResume] = useState(false)
  const [code, setCode] = useState('')
  const load = () => {
    if (!importSave(code)) { setError(tr('Ce code ne ressemble pas à une sauvegarde.')); return }
    sendScore()
    useGame.getState().notify(tr('Partie retrouvée. La loutre fait comme si elle t’attendait.'))
    onLater()
  }
  const best = list?.[0]
  if (resume) return (
    <div className="welcome" role="dialog" aria-modal aria-label={tr('Reprendre une partie')}>
      <form className="welcome__card" onSubmit={e => { e.preventDefault(); load() }}>
        <div className="welcome__title">{tr('Reprendre ma partie')}</div>
        <p className="welcome__text">{tr('Colle le code de sauvegarde copié dans ton autre navigateur (menu «\u00a0sauvegarde\u00a0», «\u00a0copier mon code\u00a0»).')}</p>
        <textarea className="save-menu__code backup__code" value={code} rows={4} placeholder="LOUTRE-…" spellCheck={false} aria-label={tr('Code de sauvegarde')} onChange={e => { setCode(e.target.value); setError('') }} />
        {error && <div className="welcome__error" role="alert">{error}</div>}
        <button type="submit" className="quiz__btn welcome__go" disabled={!code.trim()}>{tr('retrouver ma flaque')}</button>
        <button type="button" className="welcome__later" onClick={() => { setResume(false); setError('') }}>{tr('retour')}</button>
      </form>
    </div>
  )
  return (
    <div className="welcome" role="dialog" aria-modal aria-label={tr('Choisir un pseudo')}>
      <form className="welcome__card" onSubmit={e => { e.preventDefault(); go() }}>
        <LangToggle />
        <div className="welcome__title">{tr('Comment la loutre doit-elle t’appeler ?')}</div>
        <p className="welcome__text">{tr('Ton pseudo et tes galets apparaissent dans le classement, vu par tous les joueurs.')}{best && <> {tr('En tête :')} <b>{best.name}</b>, {fmt(best.score)} {tr('galets.')}</>}
        </p>
        <div className="welcome__row">
          <input ref={input} className="lb__input" value={draft} maxLength={16} placeholder={tr('ex. Loutre masquée')} aria-label={tr('Pseudo')} autoComplete="off"
            onChange={e => { setDraft(e.target.value); setError('') }} />
          <button type="button" className="btn-s" onClick={() => { setDraft(IDEAS[Math.floor(Math.random() * IDEAS.length)]); setError('') }}>{tr('au hasard')}</button>
        </div>
        {error && <div className="welcome__error" role="alert">{error}</div>}
        <button type="submit" className="quiz__btn welcome__go" disabled={!draft.trim()}>{tr('entrer dans la flaque')}</button>
        <button type="button" className="welcome__later" onClick={onLater}>{tr('jouer sans classement pour l’instant')}</button>
        <button type="button" className="btn-s welcome__resume" onClick={() => { setResume(true); setError('') }}>{tr('j’ai déjà une partie : utiliser mon code')}</button>
      </form>
    </div>
  )
}

const askPseudo = () => window.dispatchEvent(new Event('loutre-pseudo'))

/** Prévient quand le joueur passe devant quelqu'un. */
function useOvertake(me: { rank: number } | null, rows: { name: string; rank: number; me: boolean }[] | null) {
  const last = useRef<number | null>(null)
  const told = useRef(0)
  const rank = me?.rank ?? null
  useEffect(() => {
    const was = last.current
    last.current = rank
    if (rank === null || was === null || rank >= was || Date.now() - told.current < 60_000) return
    const passed = rows?.find(r => r.rank === rank + 1)
    if (!passed) return
    told.current = Date.now()
    useGame.getState().notify(tr('Tu passes {0} du classement, devant {1}.', ordinal(rank), passed.name))
  }, [rank, rows])
}

/** Le mini-classement : les trois premiers, et la place du joueur. Un clic ouvre l'onglet. */
export function MiniBoard({ onOpen, chip = false }: { onOpen: () => void; chip?: boolean }) {
  const { rows, me, down, name } = useRanking()
  const hidden = useGame(s => s.venue !== 'none' || s.tiding || s.ending || !!s.pending)
  // replié au départ : juste le titre et la place du joueur ; un clic déroule la liste
  const [unrolled, setUnrolled] = useState(false)
  useOvertake(me, rows)
  if (hidden || down || !rows) return null
  if (chip) {
    return (
      <button className="rank-chip" onClick={name ? onOpen : askPseudo} aria-label={name ? tr('classement') : tr('choisir un pseudo')}>
        <Cup />{!name ? '?' : me ? ordinal(me.rank) : `${rows.length}ᵉ +`}
      </button>
    )
  }
  // les trois premiers, puis le joueur et ceux qui l'entourent s'il est plus bas
  const head = rows.slice(0, 3)
  const near = me && me.rank > 3 ? rows.filter(r => r.rank > 3 && Math.abs(r.rank - me.rank) <= 1) : []
  return (
    <div className={'mini' + (unrolled ? ' mini--open' : '')}>
      <button className="mini__toggle" onClick={() => setUnrolled(u => !u)} aria-expanded={unrolled}>
        <span className="mini__head"><Cup />{tr('Classement')}{me && <b>{ordinal(me.rank)}</b>}<i className="mini__chev" aria-hidden>{unrolled ? '▾' : '▴'}</i></span>
        {/* replié : seulement sa propre ligne (place, pseudo, galets) */}
        {!unrolled && (me || name) && (
          <ol className="mini__list mini__list--me">
            {me ? <MiniRow {...me} /> : <li className="mini__row mini__row--me"><span>{rows.length}+</span><span className="mini__name">{name}</span></li>}
          </ol>
        )}
      </button>
      {unrolled && <button className="mini__open" onClick={onOpen} title={tr('voir tout le classement')}>
        <ol className="mini__list">
          {head.map(r => <MiniRow key={r.id} {...r} />)}
          {near.length > 0 && near[0].rank > 4 && <li className="mini__gap" aria-hidden>···</li>}
          {near.map(r => <MiniRow key={r.id} {...r} />)}
          {name && !me && <li className="mini__row mini__row--me"><span>{rows.length}+</span><span className="mini__name">{name}</span></li>}
        </ol>
        <span className="mini__all">{tr('voir tout le classement')} →</span>
      </button>}
      {!name && <button className="mini__join" onClick={askPseudo}>{tr('choisir un pseudo')}</button>}
    </div>
  )
}

const MiniRow = ({ rank, name, score, me }: { rank: number; name: string; score: number; me: boolean }) => (
  <li className={'mini__row' + (me ? ' mini__row--me' : '')}>
    <span>{rank}</span><span className="mini__name">{name}</span><span className="mini__score">{fmt(score)}</span>
  </li>
)

const Cup = () => (
  <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M7 4 H17 V10 a5 5 0 0 1 -10 0 Z M7 6 H4 C4 9 5 11 7.4 11 M17 6 H20 C20 9 19 11 16.6 11 M12 15 V19 M8 20 H16" />
  </svg>
)
