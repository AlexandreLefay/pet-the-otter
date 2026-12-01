import { useEffect, useState } from 'react'
import { MAX_TEXT, MIN_TEXT, prepare, sendSuggestion, waitLeft, type SendError } from '../game/suggest'
import { useGame } from '../game/store'
import { usePseudo } from './useTop'
import { tr } from '../i18n'

// ——— L'onglet Suggestions : un mot pour celui qui fait le jeu.

const ERRORS: Record<SendError, string> = {
  wait: tr('Un message par minute : la loutre lit lentement.'),
  closed: tr('La boîte à idées n’est pas ouverte pour le moment.'),
  offline: tr('Pas de connexion : ton message est resté ici.'),
}

export function Suggestions() {
  const name = usePseudo()
  const [text, setText] = useState('')
  const [signed, setSigned] = useState(true)
  const [busy, setBusy] = useState(false)
  /** le message qui vient de partir */
  const [sent, setSent] = useState('')
  const [error, setError] = useState('')
  const [left, setLeft] = useState(waitLeft)
  useEffect(() => {
    const id = window.setInterval(() => setLeft(waitLeft()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const short = text.trim().length < MIN_TEXT
  const send = async () => {
    if (short || busy) return
    setBusy(true)
    setError('')
    const err = await sendSuggestion(text, signed && !!name)
    setBusy(false)
    if (err) { setError(ERRORS[err]); return }
    setSent(text.trim())
    setText('')
    useGame.getState().notify(tr('Suggestion envoyée. Merci !'))
    setLeft(waitLeft())
  }
  if (sent) return (
    <div className="panel">
      <div className="idea idea--sent" role="status">
        <h3 className="idea__ok">{tr('✓ Message envoyé')}</h3>
        <p className="idea__quote">{sent}</p>
        <p className="lb__note">{tr('Merci ! La loutre l’a glissé sous son bras, le créateur du jeu le lira.')}</p>
        <button className="quiz__btn" disabled={left > 0} onClick={() => setSent('')}>{left > 0 ? tr('un autre message dans {0} s', left) : tr('écrire un autre message')}</button>
      </div>
    </div>
  )
  return (
    <div className="panel">
      <form className="idea" onSubmit={e => { e.preventDefault(); void send() }}>
        <h3 className="shop__title">{tr('Boîte à idées')}</h3>
        <p className="lb__note">{tr('Une idée, un bug, une loutre à ajouter\u00a0? Écris-le ici. Seul le créateur du jeu lit ton message.')}</p>
        <textarea className="save-menu__code idea__text" rows={6} maxLength={MAX_TEXT} value={text} placeholder={tr('ex. Il faudrait une loutre qui fait du ski.')} aria-label={tr('Ton message')}
          onFocus={prepare} disabled={busy} onKeyDown={e => e.stopPropagation()} onChange={e => { setText(e.target.value); setError('') }} />
        <div className="idea__row">
          {name ? (
            <button type="button" className="idea__sign" role="checkbox" aria-checked={signed} onClick={() => setSigned(v => !v)}>
              <i aria-hidden>{signed ? '✓' : ''}</i><span>{tr('signer « {0} »', name)}</span>
            </button>
          ) : <span className="lb__note">{tr('message anonyme')}</span>}
          <span className="lb__note">{text.length} / {MAX_TEXT}</span>
        </div>
        <button className="quiz__btn" type="submit" disabled={short || busy || left > 0}>{busy ? tr('envoi en cours…') : left > 0 ? tr('encore {0} s', left) : tr('envoyer')}</button>
        {error && <div className="idea__sent" role="alert">{error}</div>}
        <p className="lb__note">{tr('Pas d’information personnelle, s’il te plaît\u00a0: on ne peut pas te répondre ici.')}</p>
      </form>
    </div>
  )
}
