import { useState } from 'react'
import { duration, fmt } from '../game/format'
import { cleanName, getPseudo, setPseudo } from '../game/leaderboard'
import { sendScore } from './useLeaderboardSync'
import { useBlocked, useRanking } from './useTop'
import { locale, tr } from '../i18n'

const Clock = () => (
  <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden><circle cx={12} cy={12} r={9} /><path d="M12 7 V12 L15.5 14" /></svg>
)

// ——— L'onglet Classement : choisir son pseudo, et voir les 50 meilleurs joueurs
// (galets gagnés sur toute la partie, marées, partie finie, temps de jeu).

export function Leaderboard() {
  const { rows: list, down, name, at } = useRanking()
  const blocked = useBlocked()
  const [draft, setDraft] = useState(getPseudo)
  const [error, setError] = useState('')

  const save = () => {
    const clean = cleanName(draft)
    if (!clean) { setError(tr('2 à 16 caractères : lettres, chiffres, espaces, - _ \' .')); return }
    setError('')
    setPseudo(clean)
    setDraft(clean)
    sendScore()
  }

  return (
    <div className="panel">
      <section className="lb__me">
        <h3 className="shop__title">{tr('Ton pseudo')}</h3>
        <form className="lb__form" onSubmit={e => { e.preventDefault(); save() }}>
          <input className="lb__input" value={draft} maxLength={16} placeholder={tr('ex. Loutre masquée')} onChange={e => setDraft(e.target.value)} aria-label={tr('Pseudo')} />
          <button className="quiz__btn" type="submit" disabled={draft.trim() === name}>{name ? tr('changer') : tr('apparaître')}</button>
        </form>
        {error && <div className="lb__note">{error}</div>}
        {blocked && <div className="lb__note lb__blocked" role="status">{tr('Ta ligne a été retirée du classement : ton score n’est plus envoyé. Tu peux continuer à jouer.')}</div>}
        {!name && !error && <div className="lb__note">{tr('Choisis un pseudo pour apparaître dans le classement. Ton score est mis à jour toutes les 20 secondes.')}</div>}
      </section>

      <section>
        <h3 className="shop__title">{tr('Les meilleures loutres')}</h3>
        {list && !down && <div className="lb__note lb__live"><i aria-hidden />{tr('en direct · mis à jour à')} {new Date(at).toLocaleTimeString(locale)}</div>}
        {down ? (
          <div className="lb__note">{tr('Le classement n’est pas disponible pour le moment.')}</div>
        ) : !list ? (
          <div className="lb__note">{tr('on compte les galets…')}</div>
        ) : !list.length ? (
          <div className="lb__note">{tr('Personne encore. Sois la première loutre du classement !')}</div>
        ) : (
          <ol className="lb__list">
            {list.map(e => (
              <li key={e.id} className={'lb__row' + (e.me ? ' lb__row--me' : '')}>
                <span className="lb__rank">{e.rank}</span>
                <span className="lb__name">
                  {e.name}{e.finished && <span className="lb__done" title={tr('a battu le Grand Percepteur')}> ✦</span>}
                  {typeof e.play === 'number' && <small className="lb__play" title={tr('temps de jeu')}><Clock />{duration(e.play)}</small>}
                </span>
                <span className="lb__score">{fmt(e.score)}</span>
                <span className="lb__tides" title={tr('grandes marées')}>{e.marees ? `⟲ ${e.marees}` : ''}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
