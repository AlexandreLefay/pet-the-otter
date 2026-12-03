// Petit pont entre l'interface (React) et la scène 3D : le tableau de bord du biplan envoie
// ses commandes ; SceneView branche ces fonctions sur la scène.
import type { FlightInput } from '../scene/flight'

export const gameBus: {
  fly?: (input: Partial<FlightInput>) => void
} = {}
