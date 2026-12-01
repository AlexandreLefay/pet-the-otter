import { useEffect, useState } from 'react'
import { useGame } from '../game/store'
import { FACTS } from '../game/facts'
import { tr } from '../i18n'

/** durée d'un quiz (cf. askQuiz dans le store) */
const QUIZ_MS = 25000

/** Quiz « vrai ou faux » sur les loutres : une bonne réponse rapporte des galets. */
export function Quiz() {
  const quiz = useGame(s => s.quiz)
  const answer = useGame(s => s.answerQuiz)
  const [now, setNow] = useState(() => Date.now())

  // l'heure est relue dès qu'un quiz s'ouvre (sinon, restée figée depuis le précédent, la barre
  // de temps partait plus longue que le cadre), puis toutes les 250 ms pour une barre fluide
  useEffect(() => {
    if (!quiz) return
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 250)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [quiz])

  if (!quiz) return null
  const f = FACTS.find(x => x.id === quiz.id)
  if (!f) return null
  const left = Math.min(QUIZ_MS, Math.max(0, quiz.until - now))

  return (
    <div className="quiz" role="dialog" aria-label={tr('Quiz sur les loutres')}>
      <div className="quiz__head">
        <span>{tr('Vrai ou faux ?')}</span>
        <button className="btn-s" onClick={() => answer(null)}>{tr('passer')}</button>
      </div>
      <div className="quiz__claim">{quiz.truth ? f.yes : f.no}</div>
      <div className="quiz__row">
        <button className="quiz__btn" onClick={() => answer(true)}>{tr('vrai')}</button>
        <button className="quiz__btn" onClick={() => answer(false)}>{tr('faux')}</button>
      </div>
      <div className="quiz__time"><div style={{ width: `${(left / QUIZ_MS) * 100}%` }} /></div>
    </div>
  )
}
