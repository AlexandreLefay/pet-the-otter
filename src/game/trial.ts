// ——— « Première visite » (menu de test) : on met de côté tout ce que le jeu a rangé dans ce
// navigateur, on efface, et on recharge, comme un nouveau joueur. La vraie partie attend dans
// la sauvegarde de côté. Pendant l'essai, rien n'est envoyé au classement.

const ASIDE = 'loutre_de_cote'
const PREFIX = 'loutre-'

const keys = (s: Storage) => Object.keys(s).filter(k => k.startsWith(PREFIX))
const clear = () => [localStorage, sessionStorage].forEach(s => keys(s).forEach(k => s.removeItem(k)))

/** Un essai est en cours : la vraie partie est de côté. */
export const inTrial = () => { try { return localStorage.getItem(ASIDE) !== null } catch { return false } }

let frozen = false
/** La page va être rechargée : plus rien ne doit réécrire la sauvegarde. */
export const isFrozen = () => frozen
const reload = () => { frozen = true; location.reload() }

/** Repart comme à la première visite. Renvoie false si la partie n'a pas pu être mise de côté. */
export function startTrial() {
  try {
    // déjà en essai : la vraie partie est en sûreté, on ne l'écrase pas
    if (!inTrial()) {
      const aside = JSON.stringify(Object.fromEntries(keys(localStorage).map(k => [k, localStorage.getItem(k)])))
      localStorage.setItem(ASIDE, aside)
      if (localStorage.getItem(ASIDE) !== aside) return false
    }
  } catch { return false }
  frozen = true
  clear()
  reload()
  return true
}

/** Reprend la partie mise de côté. */
export function endTrial() {
  const aside = localStorage.getItem(ASIDE)
  if (!aside) return
  let data: Record<string, string>
  try { data = JSON.parse(aside) } catch { return }
  frozen = true
  clear()
  Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v))
  localStorage.removeItem(ASIDE)
  reload()
}
