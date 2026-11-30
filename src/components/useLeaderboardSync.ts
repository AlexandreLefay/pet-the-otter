import { useEffect } from 'react'
import { getPseudo, MAX_SCORE, submitScore } from '../game/leaderboard'
import { useGame } from '../game/store'

const SYNC_MS = 20_000

/** Envoie le score du joueur, s'il a choisi un pseudo. */
export function sendScore() {
  const name = getPseudo()
  if (!name) return
  const s = useGame.getState()
  void submitScore({ name, score: Math.min(MAX_SCORE, Math.floor(s.stats.allGalets)), marees: s.marees, finished: s.finished, play: Math.floor(s.stats.playSec) }).catch(() => { /* hors ligne : on réessaiera */ })
}

/** … et de nouveau toutes les 20 s, et quand on quitte l'onglet ou qu'on y revient. */
export function useLeaderboardSync() {
  useEffect(() => {
    sendScore()
    const id = window.setInterval(sendScore, SYNC_MS)
    document.addEventListener('visibilitychange', sendScore)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', sendScore)
    }
  }, [])
}
