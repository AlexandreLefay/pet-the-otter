// Petit pont entre les panneaux de jeu (React) et la scène 3D : les jeux demandent une
// animation (roulette, dés), SceneView branche ces fonctions sur la scène.
export const gameBus: {
  spin?: (n: number) => void
  roll?: (a: number, b: number) => void
} = {}
