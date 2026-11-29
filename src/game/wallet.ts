import { capacity, useGame } from './store'

// ——— Mises et gains des jeux du casino, pris dans la réserve de galets.

/** Verse des galets, dans la limite de la flaque. */
export const pay = (n: number) => {
  const s = useGame.getState()
  const kept = Math.min(n, Math.max(0, capacity(s) - s.galets))
  useGame.setState({ galets: s.galets + kept })
}

/** Prend une mise ; renvoie false si la réserve ne suffit pas. */
export const take = (n: number) => {
  const s = useGame.getState()
  if (s.galets < n) return false
  useGame.setState({ galets: s.galets - n })
  return true
}
