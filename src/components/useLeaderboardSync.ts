import { useEffect } from 'react'
import { getPseudo, submitScore } from '../game/leaderboard'
import { useGame } from '../game/store'

const SYNC_MS = 30_000

/** Envoie le score du joueur, s'il a choisi un pseudo. */
export function sendScore() {
  const name = getPseudo()
  if (!name) return
  const s = useGame.getState()
  void submitScore({ name, score: Math.floor(s.stats.allGalets), marees: s.marees, finished: s.finished, play: Math.floor(s.stats.playSec) }).catch(() => { /* hors ligne : on réessaiera */ })
}

/** … et de nouveau toutes les 30 s. */
export function useLeaderboardSync() {
  useEffect(() => {
    sendScore()
    const id = window.setInterval(sendScore, SYNC_MS)
    return () => window.clearInterval(id)
  }, [])
}
