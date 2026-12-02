import { useEffect, useMemo, useState } from 'react'
import { adminLogin, adminLogout, removeIdea, watchIdeas, type Idea, adminSession, ban, changePassword, eraseLine, refused, setNotice, removeNews, watchNews, unban, watchBanned, watchNotice, watchOnline, watchPlayers, type Banned, type Online, type LoginError, type Notice, type Player } from '../game/admin'
import { duration, fmt } from '../game/format'
import { lockState } from '../game/identity'
import { myId } from '../game/leaderboard'
import '../admin.css'

// ——— Le panel admin, chargé seulement quand on l'ouvre (Admin.tsx). Tout est vérifié par la base :
// sans le mot de passe, chaque action serait refusée.

const ERRORS: Record<LoginError | 'weak', string> = {
  wrong: 'Mot de passe refusé.',
  slow: 'Trop d’essais : Firebase bloque un moment. Réessaie dans quelques minutes.',
  setup: 'Le compte admin n’est pas encore activé dans Firebase (voir docs/admin.md).',
  denied: 'Mot de passe juste, mais ce compte n’est pas inscrit comme admin (étape 3).',
  offline: 'Pas de connexion.',
  weak: 'Choisis au moins 12 caractères.',
}
const TABS = [['apercu', 'Aperçu'], ['joueurs', 'Classement'], ['idees', 'Suggestions'], ['bannis', 'Retirés'], ['annonce', 'Annonce'], ['compte', 'Mot de passe']] as const
type Tab = (typeof TABS)[number][0]
/** les lignes du classement sont-elles liées à leur joueur ? (vu depuis ce navigateur) */
const LOCKS = {
  on: 'Lignes du classement protégées : oui.',
  auth: 'Lignes du classement protégées : pas encore, la connexion anonyme n’est pas activée dans Firebase.',
  rules: 'Lignes du classement protégées : pas encore, les nouvelles règles ne sont pas publiées.',
  taken: 'Ta propre ligne est déjà prise par un autre navigateur : une nouvelle va s’ouvrir.',
  '?': 'Protection des lignes : pas vérifiée, choisis un pseudo dans le jeu et attends 20 secondes.',
}
const READ = 'loutre-admin-lu'
const lastRead = () => { try { return Number(localStorage.getItem(READ)) || 0 } catch { return 0 } }
const markRead = () => { const t = Date.now(); try { localStorage.setItem(READ, String(t)) } catch { /* navigation privée */ } return t }
const HOUR = 36e5
const DAY = 864e5
/** une durée courte : « 3 min », « 1 h 20 » */
const since = (ms: number) => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` }
const when = (t: number) => {
  if (!t) return '—'
  const m = (Date.now() - t) / 6e4
  if (m < 2) return 'à l’instant'
  if (m < 60) return `il y a ${Math.floor(m)} min`
  if (m < 1440) return `il y a ${Math.floor(m / 60)} h`
  return `il y a ${Math.floor(m / 1440)} j`
}
/** Ce qui mérite un coup d'œil : le jeu demande environ trois heures. */
function doubts(p: Player, twins: Map<string, number>) {
  const out: string[] = []
  if (p.finished && (p.play ?? 0) < 1800) out.push('fini en moins de 30 min')
  if (p.score > 1e12) out.push('score énorme')
  if ((twins.get(p.name.toLowerCase()) ?? 0) > 1) out.push('pseudo en double')
  return out
}

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<'wait' | 'out' | 'in'>('wait')
  useEffect(() => {
    let live = true
    void adminSession().then(ok => { if (live) setState(ok ? 'in' : 'out') })
    return () => { live = false }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="admin" role="dialog" aria-modal aria-label="Administration">
      <div className="admin__box">
        <header className="admin__head">
          <b>ADMIN</b>
          <span className="admin__spacer" />
          {state === 'in' && <button className="btn-s" onClick={() => { void adminLogout().finally(() => setState('out')) }}>se déconnecter</button>}
          <button className="btn-s" onClick={onClose}>fermer</button>
        </header>
        {state === 'wait' ? <p className="admin__note">on vérifie…</p> : state === 'out' ? <Login onIn={() => setState('in')} /> : <Desk />}
      </div>
    </div>
  )
}

function Login({ onIn }: { onIn: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [why, setWhy] = useState<{ uid: string; found: string } | null>(null)
  const submit = async () => {
    if (!password || busy) return
    setBusy(true)
    setError('')
    setWhy(null)
    const err = await adminLogin(password)
    setBusy(false)
    setPassword('')
    if (err === 'denied') setWhy({ ...refused })
    if (err) setError(ERRORS[err])
    else onIn()
  }
  return (
    <form className="admin__login" onSubmit={e => { e.preventDefault(); void submit() }}>
      <label htmlFor="admin-pw">Mot de passe</label>
      <input id="admin-pw" className="lb__input" type="password" autoComplete="current-password" autoFocus value={password} onChange={e => setPassword(e.target.value)} />
      {error && <div className="admin__error" role="alert">{error}</div>}
      {why && (
        <div className="admin__now">
          <span>UID à mettre dans <b>admins</b>, avec la valeur <b>true</b> :</span>
          <code className="admin__uid">{why.uid}</code>
          <small>trouvé dans la base : {why.found}</small>
        </div>
      )}
      <button className="quiz__btn" type="submit" disabled={!password || busy}>{busy ? 'on vérifie…' : 'entrer'}</button>
    </form>
  )
}

function Desk() {
  const [tab, setTab] = useState<Tab>('apercu')
  const [players, setPlayers] = useState<Player[] | null>(null)
  const [online, setOnline] = useState<Online[] | null>(null)
  const [ideas, setIdeas] = useState<Idea[] | 'denied' | null>(null)
  // celles arrivées depuis la dernière lecture
  const [readAt, setReadAt] = useState(lastRead)
  const [msg, setMsg] = useState('')
  useEffect(() => watchIdeas(setIdeas, () => setIdeas('denied')), [])
  useEffect(() => watchPlayers(setPlayers, () => setMsg('Classement illisible pour le moment.')), [])
  useEffect(() => watchOnline(setOnline), [])
  /** lance une action et dit si la base l'a acceptée */
  const run = (f: Promise<void>, ok: string) => {
    setMsg('…')
    f.then(() => setMsg(ok), () => setMsg('Refusé par la base : reconnecte-toi, ou vérifie que les règles sont publiées.'))
  }
  const fresh = Array.isArray(ideas) ? ideas.filter(i => i.t > readAt).length : 0
  return (
    <>
      <nav className="admin__tabs">
        {TABS.map(([id, label]) => <button key={id} className={'admin__tab' + (tab === id ? ' admin__tab--on' : '')} aria-pressed={tab === id} onClick={() => { if (tab === 'idees') setReadAt(markRead()); setTab(id); setMsg('') }}>{label}{id === 'idees' && fresh > 0 && <i className="admin__new">{fresh}</i>}</button>)}
      </nav>
      {msg && <div className="admin__msg" role="status">{msg}</div>}
      <div className="admin__body">
        {tab === 'apercu' && <Overview players={players} online={online} />}
        {tab === 'joueurs' && <Players list={players} run={run} />}
        {tab === 'idees' && <Ideas list={ideas} readAt={readAt} run={run} />}
        {tab === 'bannis' && <BannedList run={run} />}
        {tab === 'annonce' && <NoticeForm run={run} />}
        {tab === 'compte' && <Password />}
      </div>
    </>
  )
}

type Run = (f: Promise<void>, ok: string) => void
const twinsOf = (list: Player[]) => {
  const m = new Map<string, number>()
  list.forEach(p => m.set(p.name.toLowerCase(), (m.get(p.name.toLowerCase()) ?? 0) + 1))
  return m
}

function Overview({ players, online }: { players: Player[] | null; online: Online[] | null }) {
  // l'heure avance : « il y a 5 min » et la dernière heure restent justes
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  if (!players) return <p className="admin__note">on compte les loutres…</p>
  const twins = twinsOf(players)
  const hour = players.filter(p => now - p.t < HOUR)
  const tiles: [string, string][] = [
    ['en ligne', online === null ? '—' : `${online.length}`],
    ['joueurs dans l’heure', fmt(hour.length)],
    ['joueurs classés', fmt(players.length) + (players.length >= 500 ? '+' : '')],
    ['actifs en 24 h', fmt(players.filter(p => now - p.t < DAY).length)],
    ['actifs en 7 jours', fmt(players.filter(p => now - p.t < 7 * DAY).length)],
    ['ont fini le jeu', fmt(players.filter(p => p.finished).length)],
    ['temps de jeu cumulé', duration(players.reduce((n, p) => n + (p.play ?? 0), 0))],
    ['à vérifier', fmt(players.filter(p => doubts(p, twins).length).length)],
  ]
  return (
    <>
      <div className="admin__tiles">{tiles.map(([k, v]) => <div key={k} className="admin__tile"><b>{v}</b><span>{k}</span></div>)}</div>
      <section className="admin__now-list">
        <h3>Connectés en ce moment</h3>
        {online === null ? <p className="admin__note">un instant…</p> : !online.length ? <p className="admin__note">Personne.</p> : (
          <ul className="admin__chips">
            {online.filter(o => o.name).map((o, i) => <li key={o.name + i}><b>{o.name}</b> <small>{o.t ? `depuis ${since(now - o.t)}` : ''}</small></li>)}
            {online.some(o => !o.name) && <li className="admin__anon">{online.filter(o => !o.name).length} sans pseudo</li>}
          </ul>
        )}
      </section>
      <section className="admin__now-list">
        <h3>Joueurs de la dernière heure</h3>
        {!hour.length ? <p className="admin__note">Personne avec un pseudo.</p> : (
          <ul className="admin__chips">
            {hour.sort((a, b) => b.t - a.t).map(p => <li key={p.id}><b>{p.name}</b> <small>{when(p.t)} · {fmt(p.score)} galets</small></li>)}
          </ul>
        )}
        <p className="admin__note">Seuls ceux qui ont choisi un pseudo envoient leur partie (toutes les 20 secondes).</p>
      </section>
      <p className="admin__note">{LOCKS[lockState()]}</p>
      {online !== null && online.length >= 80 && <p className="admin__error">L’offre gratuite s’arrête à 100 connexions en même temps : pense à passer à l’offre Blaze.</p>}
    </>
  )
}

function Players({ list, run }: { list: Player[] | null; run: Run }) {
  const [find, setFind] = useState('')
  const [sort, setSort] = useState<'score' | 't' | 'play'>('score')
  const [only, setOnly] = useState(false)
  /** action en attente de confirmation */
  const [sure, setSure] = useState('')
  const twins = useMemo(() => twinsOf(list ?? []), [list])
  if (!list) return <p className="admin__note">on compte les galets…</p>
  const rows = list.map((p, i) => ({ p, rank: i + 1, odd: doubts(p, twins) }))
    .filter(r => r.p.name.toLowerCase().includes(find.trim().toLowerCase()) && (!only || r.odd.length))
    .sort((a, b) => (b.p[sort] ?? 0) - (a.p[sort] ?? 0))
  const confirm = (key: string, go: () => void) => {
    if (sure !== key) { setSure(key); return }
    setSure('')
    go()
  }
  return (
    <>
      <div className="admin__tools">
        <input className="lb__input" value={find} placeholder="chercher un pseudo" aria-label="Chercher un pseudo" onChange={e => setFind(e.target.value)} />
        {([['score', 'galets'], ['t', 'récents'], ['play', 'temps']] as const).map(([k, label]) => <button key={k} className={'btn-s' + (sort === k ? ' admin__on' : '')} aria-pressed={sort === k} onClick={() => setSort(k)}>{label}</button>)}
        <button className={'btn-s' + (only ? ' admin__on' : '')} aria-pressed={only} onClick={() => setOnly(o => !o)}>à vérifier</button>
      </div>
      <ul className="admin__list">
        {rows.map(({ p, rank, odd }) => (
          <li key={p.id} className="admin__row">
            <span className="admin__rank">{rank}</span>
            <span className="admin__who">
              <b>{p.name}{p.finished && ' ✦'}{p.id === myId() && ' (toi)'}</b>
              <small>{fmt(p.score)} galets · {p.marees} marées · {p.play === undefined ? 'temps inconnu' : duration(p.play)} · {when(p.t)}</small>
              {odd.length > 0 && <small className="admin__odd">! {odd.join(', ')}</small>}
            </span>
            <span className="admin__acts">
              <button className="btn-s" onClick={() => confirm('e' + p.id, () => run(eraseLine(p), `Ligne de ${p.name} effacée (elle revient s’il rejoue).`))}>{sure === 'e' + p.id ? 'sûr ?' : 'effacer'}</button>
              <button className="btn-s" onClick={() => confirm('b' + p.id, () => run(ban(p), `${p.name} est retiré et ne peut plus revenir.`))}>{sure === 'b' + p.id ? 'sûr ?' : 'retirer'}</button>
            </span>
          </li>
        ))}
        {!rows.length && <li className="admin__note">personne</li>}
      </ul>
    </>
  )
}

function Ideas({ list, readAt, run }: { list: Idea[] | 'denied' | null; readAt: number; run: Run }) {
  const [sure, setSure] = useState('')
  // ouvrir l'onglet, c'est les avoir lues (la marque reste jusqu'à ce qu'on en sorte)
  useEffect(() => { if (Array.isArray(list)) markRead() }, [list])
  if (list === 'denied') return <p className="admin__note">La base refuse de montrer les suggestions : republie les règles (étape 4 de la trame).</p>
  if (!list) return <p className="admin__note">un instant…</p>
  if (!list.length) return <p className="admin__note">Aucune suggestion pour le moment.</p>
  return (
    <ul className="admin__list">
      {list.map(i => (
        <li key={i.id} className="admin__row">
          <span className="admin__who">
            <span className="admin__idea">{i.text}</span>
            <small>{i.t > readAt && <b className="admin__fresh">nouveau</b>}{i.name || 'anonyme'} · {when(i.t)}</small>
          </span>
          <span className="admin__acts">
            <button className="btn-s" onClick={() => { if (sure !== i.id) { setSure(i.id); return } setSure(''); run(removeIdea(i.id), 'Suggestion supprimée.') }}>{sure === i.id ? 'sûr ?' : 'supprimer'}</button>
          </span>
        </li>
      ))}
    </ul>
  )
}

function BannedList({ run }: { run: Run }) {
  const [list, setList] = useState<Banned[] | null>(null)
  const [denied, setDenied] = useState(false)
  useEffect(() => watchBanned(setList, () => setDenied(true)), [])
  if (denied) return <p className="admin__note">La base refuse de montrer cette liste.</p>
  if (!list) return <p className="admin__note">un instant…</p>
  if (!list.length) return <p className="admin__note">Personne n’a été retiré.</p>
  return (
    <ul className="admin__list">
      {list.map(b => (
        <li key={b.id} className="admin__row">
          <span className="admin__who"><b>{b.name || 'sans nom'}{b.id === myId() && ' (toi)'}</b><small>{b.t ? when(b.t) : 'retiré avec l’ancien code'} · {b.id.slice(0, 8)}</small></span>
          <span className="admin__acts"><button className="btn-s" onClick={() => run(unban(b.id), 'Il peut de nouveau apparaître au classement.')}>réintégrer</button></span>
        </li>
      ))}
    </ul>
  )
}

function NoticeForm({ run }: { run: Run }) {
  const [now, setNow] = useState<Notice | null>(null)
  const [text, setText] = useState('')
  const [old, setOld] = useState<(Notice & { id: string })[]>([])
  useEffect(() => watchNotice(setNow), [])
  useEffect(() => watchNews(setOld), [])
  return (
    <form className="admin__form" onSubmit={e => { e.preventDefault(); run(setNotice(text.trim()), 'Annonce publiée.'); setText('') }}>
      <p className="admin__note">Un message affiché à tous les joueurs, une fois chacun, qu’ils peuvent fermer. Il reste ensuite sous la cloche, avec les nouveautés du jeu.</p>
      {now && <div className="admin__now">{now.text}<small>publiée {when(now.t)}</small></div>}
      <textarea className="save-menu__code admin__text" rows={3} maxLength={200} value={text} placeholder="ex. La flaque a été nettoyée : nouvelle mise à jour." aria-label="Annonce" onChange={e => setText(e.target.value)} />
      <div className="admin__tools">
        <button className="quiz__btn" type="submit" disabled={!text.trim()}>publier</button>
        {now && <button className="btn-s" type="button" onClick={() => run(setNotice(''), 'Annonce retirée.')}>retirer l’annonce</button>}
        <span className="admin__note">{text.length} / 200</span>
      </div>
      {old.length > 0 && <>
        <p className="admin__note">Sous la cloche :</p>
        <ul className="admin__list">
          {old.map(m => (
            <li key={m.id}>
              <span>{m.text} <small>{when(m.t)}</small></span>
              <span className="admin__acts"><button className="btn-s" type="button" onClick={() => run(removeNews(m.id), 'Message retiré de la cloche.')}>effacer</button></span>
            </li>
          ))}
        </ul>
      </>}
    </form>
  )
}

function Password() {
  const [old, setOld] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')
  const submit = async () => {
    setMsg('…')
    const err = await changePassword(old, next)
    setMsg(err ? ERRORS[err] : 'Mot de passe changé.')
    if (!err) { setOld(''); setNext('') }
  }
  return (
    <form className="admin__login" onSubmit={e => { e.preventDefault(); void submit() }}>
      <label htmlFor="admin-old">Mot de passe actuel</label>
      <input id="admin-old" className="lb__input" type="password" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} />
      <label htmlFor="admin-new">Nouveau (12 caractères au moins)</label>
      <input id="admin-new" className="lb__input" type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />
      {msg && <div className="admin__error" role="status">{msg}</div>}
      <button className="quiz__btn" type="submit" disabled={!old || !next}>changer</button>
    </form>
  )
}
