import { firebaseEnabled, getFirebase } from './firebase'
import { asMe, signIn } from './identity'
import { getPseudo } from './leaderboard'

// ——— La boîte à idées : un message envoyé à l'administrateur, que lui seul peut lire (panel admin).
// Les règles de la base n'acceptent qu'un message par minute et par navigateur, et on ne peut ni lire,
// ni modifier, ni effacer ceux qui sont partis.

export const MAX_TEXT = 500
export const MIN_TEXT = 5
const WAIT_MS = 60_000
const LAST = 'loutre-suggestion'
export type SendError = 'wait' | 'closed' | 'offline'

/** Secondes avant de pouvoir écrire de nouveau. */
export function waitLeft() {
  try { return Math.max(0, Math.ceil((Number(localStorage.getItem(LAST) || 0) + WAIT_MS - Date.now()) / 1000)) } catch { return 0 }
}

/** On commence à écrire : la connexion se prépare, pour que l'envoi soit immédiat. */
export const prepare = () => { if (firebaseEnabled()) signIn().catch(() => { /* on réessaiera à l'envoi */ }) }

/** Envoie ; renvoie null si c'est parti. `signed` : avec le pseudo. */
export async function sendSuggestion(text: string, signed: boolean): Promise<SendError | null> {
  if (!firebaseEnabled()) return 'closed'
  if (waitLeft()) return 'wait'
  // en développement, pour dessiner l'écran sans rien envoyer
  if (import.meta.env.DEV && (window as unknown as { __adminDemo?: boolean }).__adminDemo) {
    await new Promise(ok => window.setTimeout(ok, 600))
    localStorage.setItem(LAST, String(Date.now()))
    return null
  }
  try {
    // hors ligne, Firebase attendrait sans fin
    const slow = new Promise<never>((_, no) => window.setTimeout(() => no(new Error('timeout')), 12_000))
    const { db, database } = await Promise.race([getFirebase(), slow])
    const uid = await Promise.race([signIn(), slow])
    const id = db.push(db.ref(database, 'suggestions')).key
    await Promise.race([slow, asMe(() => db.update(db.ref(database), {
      [`suggestions/${id}`]: { text: text.trim().slice(0, MAX_TEXT), name: signed ? getPseudo() : '', uid, t: db.serverTimestamp() },
      [`lastSuggestion/${uid}`]: db.serverTimestamp(),
    }))])
    try { localStorage.setItem(LAST, String(Date.now())) } catch { /* navigation privée */ }
    return null
  } catch (err) {
    const code = String((err as { code?: string })?.code ?? err)
    return /permission|operation-not-allowed|configuration-not-found|admin-restricted/i.test(code) ? 'closed' : 'offline'
  }
}
