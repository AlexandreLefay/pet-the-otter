import { useEffect, useState } from 'react'
import { MAX_TEXT, MIN_TEXT, sendSuggestion, waitLeft, type SendError } from '../game/suggest'
import { usePseudo } from './useTop'

// ——— L'onglet Suggestions : un mot pour celui qui fait le jeu.

const ERRORS: Record<SendError, string> = {
  wait: 'Un message par minute : la loutre lit lentement.',
  closed: 'La boîte à idées n’est pas ouverte pour le moment.',
  offline: 'Pas de connexion : ton message est resté ici.',
}

export function Suggestions() {
  const name = usePseudo()
  const [text, setText] = useState('')
  const [signed, setSigned] = useState(true)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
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
    setSent(false)
    const err = await sendSuggestion(text, signed && !!name)
    setBusy(false)
    if (err) { setError(ERRORS[err]); return }
    setText('')
    setSent(true)
    setLeft(waitLeft())
  }
  return (
    <div className="panel">
      <form className="idea" onSubmit={e => { e.preventDefault(); void send() }}>
        <h3 className="shop__title">Boîte à idées</h3>
        <p className="lb__note">Une idée, un bug, une loutre à ajouter ? Écris-le ici. Seul le créateur du jeu lit ton message.</p>
        <textarea className="save-menu__code idea__text" rows={6} maxLength={MAX_TEXT} value={text} placeholder="ex. Il faudrait une loutre qui fait du ski." aria-label="Ton message"
          onKeyDown={e => e.stopPropagation()} onChange={e => { setText(e.target.value); setSent(false); setError('') }} />
        <div className="idea__row">
          {name ? (
            <button type="button" className="idea__sign" role="checkbox" aria-checked={signed} onClick={() => setSigned(v => !v)}>
              <i aria-hidden>{signed ? '✓' : ''}</i><span>signer « {name} »</span>
            </button>
          ) : <span className="lb__note">message anonyme</span>}
          <span className="lb__note">{text.length} / {MAX_TEXT}</span>
        </div>
        <button className="quiz__btn" type="submit" disabled={short || busy || left > 0}>{busy ? 'ça part…' : left > 0 && !sent ? `encore ${left} s` : 'envoyer'}</button>
        {sent && <div className="idea__sent" role="status">✓ Message parti. La loutre l’a glissé sous son bras.</div>}
        {error && <div className="idea__sent" role="alert">{error}</div>}
        <p className="lb__note">Pas d’information personnelle, s’il te plaît : on ne peut pas te répondre ici.</p>
      </form>
    </div>
  )
}
