// Petit pont entre les panneaux de jeu (React) et la scène 3D : les jeux demandent une
// animation (roulette, dés), le tableau de bord du biplan envoie ses commandes ; SceneView
// branche ces fonctions sur la scène.
import type { FlightInput } from '../scene/flight'

export const gameBus: {
  spin?: (n: number) => void
  roll?: (a: number, b: number) => void
  fly?: (input: Partial<FlightInput>) => void
} = {}
