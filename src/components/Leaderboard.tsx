import { useEffect, useState } from 'react'
import { fmt } from '../game/format'
import { cleanName, getPseudo, isCheater, myUid, setPseudo, submitScore, watchTop, type Entry } from '../game/leaderboard'
import { useGame } from '../game/store'

// ——— L'onglet Classement : choisir son pseudo, et voir les 50 meilleurs joueurs
// (galets gagnés sur toute la partie, marées, partie finie).

const TOP = 50

export function Leaderboard() {
  const [list, setList] = useState<Entry[] | null>(null)
  const [down, setDown] = useState(false)
  const [uid, setUid] = useState<string | null>(null)
  const [name, setName] = useState(getPseudo)
  const [draft, setDraft] = useState(getPseudo)
  const [error, setError] = useState('')

  useEffect(() => watchTop(TOP, l => { setList(l); setDown(false) }, () => setDown(true)), [])
  useEffect(() => { void myUid().then(setUid) }, [])

  const save = () => {
    const clean = cleanName(draft)
    if (!clean) { setError('2 à 16 caractères : lettres, chiffres, espaces, - _ \' .'); return }
    setError('')
    setPseudo(clean)
    setName(clean)
    setDraft(clean)
    const s = useGame.getState()
    void submitScore({ name: clean, score: Math.floor(s.stats.allGalets), marees: s.marees, finished: s.finished }).catch(() => setDown(true))
  }

  return (
    <div className="panel">
      <section className="lb__me">
        <h3 className="shop__title">Ton pseudo</h3>
        <form className="lb__form" onSubmit={e => { e.preventDefault(); save() }}>
          <input className="lb__input" value={draft} maxLength={16} placeholder="ex. Loutre masquée" onChange={e => setDraft(e.target.value)} aria-label="Pseudo" />
          <button className="quiz__btn" type="submit" disabled={draft.trim() === name}>{name ? 'changer' : 'apparaître'}</button>
        </form>
        {error && <div className="lb__note">{error}</div>}
        {!name && !error && <div className="lb__note">Choisis un pseudo pour apparaître dans le classement. Ton score est mis à jour toutes les 30 secondes.</div>}
        {isCheater() && <div className="lb__note">Tu as utilisé le menu de test : tes scores ne sont plus envoyés.</div>}
      </section>

      <section>
        <h3 className="shop__title">Les meilleures loutres</h3>
        {down ? (
          <div className="lb__note">Le classement n’est pas disponible pour le moment.</div>
        ) : !list ? (
          <div className="lb__note">on compte les galets…</div>
        ) : !list.length ? (
          <div className="lb__note">Personne encore. Sois la première loutre du classement !</div>
        ) : (
          <ol className="lb__list">
            {list.map((e, i) => (
              <li key={e.uid} className={'lb__row' + (e.uid === uid ? ' lb__row--me' : '')}>
                <span className="lb__rank">{i + 1}</span>
                <span className="lb__name">{e.name}{e.finished && <span className="lb__done" title="a battu le Grand Goéland"> ✦</span>}</span>
                <span className="lb__score">{fmt(e.score)}</span>
                <span className="lb__tides" title="grandes marées">{e.marees ? `⟲ ${e.marees}` : ''}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
