import { useEffect, useState } from 'react'
import { useGame } from '../game/store'
import { TIDE_OUT_MS } from '../game/tideTiming'

// ——— Le récit de la grande marée, écrit pendant que la vague passe : la mer se retire, revient,
// et une seule loutre reste. Chaque marée a sa version ; la dernière sert pour toutes les suivantes.

const TALES: [string, string, string][] = [
  ['La mer s’est retirée, très loin. Tout le monde a trouvé ça joli.', 'Puis elle est revenue. Avec de l’élan.', 'Une seule loutre est restée. Elle n’avait rien remarqué.'],
  ['À droite, l’horizon s’est mis à gonfler.', '« C’est une petite vague », a dit le cousin, de moins en moins près.', 'La survivante a ouvert un œil. « Encore ? »'],
  ['Les castors ont fermé leurs volets.', 'La vague avait pris son élan depuis l’autre côté du monde.', 'On a demandé son secret à la survivante. « Je flottais déjà. »'],
  ['La vague connaît le chemin, maintenant.', 'Elle a même dit bonjour en entrant.', 'La survivante a compté ses perles. Il y en avait plus qu’hier.'],
]
/** moment de chaque phrase */
const BEATS = [0, 2300, TIDE_OUT_MS]

export function TideStory() {
  const tiding = useGame(s => s.tiding)
  return tiding ? <Tale /> : null
}

function Tale() {
  // la version est choisie au départ : le nombre de marées change pendant la scène
  const [tale] = useState(() => TALES[Math.min(useGame.getState().marees, TALES.length - 1)])
  const [step, setStep] = useState(0)
  useEffect(() => {
    const ids = BEATS.slice(1).map((ms, i) => window.setTimeout(() => setStep(i + 1), ms))
    return () => ids.forEach(clearTimeout)
  }, [])
  return <div key={step} className="tale" role="status">{tale[step]}</div>
}
