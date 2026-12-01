import { exportSave, useGame } from './store'
import { inTrial } from './trial'
import { tr } from '../i18n'

// ——— Le rappel de sauvegarde : la partie ne vit que dans ce navigateur. De temps en temps, on propose
// d'en garder une copie (un code), utilisable dans un autre navigateur ou sur un autre appareil.

const KEY = 'loutre-copie'
/** temps de jeu avant le premier rappel, puis entre deux (secondes) */
const FIRST_S = 20 * 60, AGAIN_S = 90 * 60
interface Memo { /** temps de jeu au dernier rappel (ou à la dernière copie) */ at: number; /** date de la dernière copie (ms) */ copied: number; off: boolean }
const read = (): Memo => {
  try { return { at: 0, copied: 0, off: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { at: 0, copied: 0, off: false } }
}
const write = (m: Partial<Memo>) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...m })) } catch { /* navigation privée */ }
}
const played = () => useGame.getState().stats.playSec

/** Est-ce le moment de proposer une copie ? */
export function backupDue() {
  const m = read()
  if (m.off || inTrial()) return false
  // partie recommencée : on repart de zéro
  if (played() < m.at) write({ at: 0 })
  return played() - Math.min(m.at, played()) >= (m.at ? AGAIN_S : FIRST_S)
}
/** On vient de le proposer. */
export const backupAsked = () => write({ at: Math.max(1, played()) })
const backupCopied = () => write({ at: Math.max(1, played()), copied: Date.now() })
/** « ne plus me le rappeler » */
export const backupOff = () => write({ off: true })
/** Date de la dernière copie (0 : jamais). */
export const lastBackup = () => read().copied

/** Copie le code ; renvoie false si le navigateur refuse. */
export async function copyCode(code: string) {
  try {
    await navigator.clipboard.writeText(code)
    backupCopied()
    return true
  } catch { return false }
}
/** Range le code dans un petit fichier texte. */
export function downloadCode(code: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([tr('Pet the otter — ma sauvegarde\nhttps://pettheotter.com · menu « sauvegarde » · « charger un code »\n\n{0}\n', code)], { type: 'text/plain' }))
  a.download = 'pet-the-otter-sauvegarde.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  backupCopied()
}
/** Sur téléphone : l'envoyer (notes, mail, messages). */
export const canShare = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches
export async function shareCode(code: string) {
  try {
    await navigator.share({ title: 'Pet the otter', text: code })
    backupCopied()
    return true
  } catch { return false }
}
export const makeCode = exportSave
