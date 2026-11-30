import { useEffect, useState, useSyncExternalStore } from 'react'
import { getPseudo, isBlocked, myId, onPseudo, watchTop, type Entry } from '../game/leaderboard'
import { useGame } from '../game/store'

// ——— Le haut du classement, partagé : une seule écoute de la base, quel que soit le nombre de
// composants qui l'affichent (l'onglet, le mini-classement, l'accueil).

export const TOP = 50
interface Top { list: Entry[] | null; down: boolean; /** dernière lecture (ms) */ at: number }
let top: Top = { list: null, down: false, at: 0 }
const subs = new Set<() => void>()
let off: (() => void) | null = null
const put = (t: Top) => { top = t; subs.forEach(f => f()) }
// pour les essais, en développement : un faux classement, sans rien écrire dans la base
if (import.meta.env.DEV) Object.assign(window, { __top: (list: Entry[]) => put({ list, down: false, at: Date.now() }) })
const subscribe = (f: () => void) => {
  subs.add(f)
  off ??= watchTop(TOP, list => put({ list, down: false, at: Date.now() }), () => put({ ...top, down: true }))
  return () => {
    subs.delete(f)
    if (!subs.size) { off?.(); off = null }
  }
}
export const useTop = () => useSyncExternalStore(subscribe, () => top)
/** Le pseudo choisi ('' : aucun), tenu à jour. */
export const usePseudo = () => useSyncExternalStore(onPseudo, getPseudo)

/** Le joueur a été retiré du classement. */
export const useBlocked = () => useSyncExternalStore(onPseudo, isBlocked)

export interface Row extends Entry { rank: number; me: boolean }
/** Le classement avec la ligne du joueur à jour (son vrai score, sans attendre l'envoi). */
export function useRanking() {
  const { list, down, at } = useTop()
  const name = usePseudo()
  // le score du joueur bouge sans cesse : on ne reclasse que toutes les deux secondes
  const [score, setScore] = useState(() => Math.floor(useGame.getState().stats.allGalets))
  useEffect(() => {
    const id = window.setInterval(() => setScore(Math.floor(useGame.getState().stats.allGalets)), 2000)
    return () => window.clearInterval(id)
  }, [])
  if (!list) return { rows: null, me: null, down, name, at }
  const id = myId()
  const s = useGame.getState()
  const others = list.filter(e => e.id !== id)
  const mine: Entry | null = name ? { id, name, score, marees: s.marees, finished: s.finished, play: s.stats.playSec } : null
  const rows: Row[] = [...others, ...(mine ? [mine] : [])].sort((a, b) => b.score - a.score).map((e, i) => ({ ...e, rank: i + 1, me: e.id === id }))
  // au-delà du 50e, la base ne dit pas le rang exact
  const me = rows.find(r => r.me && r.rank <= TOP) ?? null
  return { rows: rows.slice(0, TOP), me, down, name, at }
}
