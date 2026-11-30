import { useGame } from '../game/store'

/** Le milliard est là : une lettre recommandée. On répond quand on veut. */
export function BossCall() {
  const call = useGame(s => s.bossCall)
  const battle = useGame(s => s.battle)
  const hidden = useGame(s => !!s.cine || s.venue !== 'none' || s.tiding || s.ending || !!s.pending)
  if (call === 'none' || battle || hidden) return null
  const go = () => useGame.getState().faceBoss()
  const later = () => useGame.setState({ bossCall: 'later' })
  if (call === 'later') return <button className="tide__btn boss-btn" onClick={go}>affronter le Grand Percepteur</button>
  return (
    <div className="chooser boss-call" role="dialog" aria-label="Le Grand Percepteur">
      <div className="boss-call__letter">
        <div className="boss-call__stamp">RECOMMANDÉ</div>
        <p className="boss-call__head">Objet : un milliard de galets, non déclaré</p>
        <p>Madame la loutre,</p>
        <p>Nos services ont constaté dans votre flaque la présence d’un milliard de galets. Je me déplace en personne. Je suis devant l’arène. J’ai mon tampon.</p>
        <p className="boss-call__sign">Le Grand Percepteur</p>
        <p className="boss-call__note">C’est le dernier combat du jeu, et le plus difficile. L’arène reste ouverte pour s’entraîner avant.</p>
        <div className="bj__row">
          <button className="quiz__btn" onClick={go}>l’affronter maintenant</button>
          <button className="quiz__btn" onClick={later}>le faire patienter</button>
        </div>
      </div>
    </div>
  )
}
