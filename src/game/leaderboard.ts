import { firebaseEnabled, getFirebase } from './firebase'

// ——— Le classement en ligne (Firebase Realtime Database, avec la même base que le compteur).
//
// Pas de compte ni de connexion : chaque navigateur tire un identifiant au hasard, gardé dans
// son localStorage, et y range sa ligne : /leaderboard/{id} = pseudo, galets gagnés sur toute
// la partie, marées, partie finie. Les règles (database.rules.json) vérifient les valeurs.
// Pour retirer un joueur, l'administrateur tape un code secret (rangé dans /adminKey, que
// personne ne peut lire) : le joueur est inscrit dans /banned et ne peut plus revenir.
// Seuls les joueurs qui ont choisi un pseudo apparaissent. Un navigateur qui a utilisé le menu
// de test (triche) n'envoie plus ses scores.

export interface Entry {
  id: string
  name: string
  score: number
  marees: number
  finished: boolean
}

const ID_KEY = 'loutre-id'
const NAME_KEY = 'loutre-pseudo'
const CHEAT_KEY = 'loutre-triche'
const ADMIN_KEY = 'loutre-admin'
const store = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* navigation privée */ } },
}

/** L'identifiant de ce navigateur dans le classement (tiré une fois, puis gardé). */
export function myId() {
  let id = store.get(ID_KEY)
  if (!id || !/^[A-Za-z0-9_-]{8,40}$/.test(id)) {
    id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '')
    store.set(ID_KEY, id)
  }
  return id
}

/** Un pseudo valable : 2 à 16 caractères, lettres, chiffres, espaces et - _ ' . */
export function cleanName(raw: string) {
  const name = raw.replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 16) return null
  return /^[\p{L}\p{N} _\-'.]+$/u.test(name) ? name : null
}
export const getPseudo = () => store.get(NAME_KEY) ?? ''
export const setPseudo = (name: string) => store.set(NAME_KEY, name)

/** Le menu de test a servi : ce navigateur n'envoie plus de score. */
export const markCheater = () => store.set(CHEAT_KEY, '1')
export const isCheater = () => store.get(CHEAT_KEY) === '1'
/** Une partie recommencée de zéro repart propre. */
export const clearCheater = () => store.set(CHEAT_KEY, '0')

let lastSent = ''
/** Envoie (ou met à jour) la ligne du joueur, si quelque chose a changé. */
export async function submitScore(e: Omit<Entry, 'id'>) {
  if (!firebaseEnabled() || isCheater()) return
  const key = `${e.name}|${e.score}|${e.marees}|${e.finished}`
  if (key === lastSent) return
  const { db, database } = await getFirebase()
  await db.set(db.ref(database, `leaderboard/${myId()}`), { ...e, t: db.serverTimestamp() })
  lastSent = key
}

/** Suit les `n` meilleurs joueurs ; `onError` si la base refuse (règles pas encore publiées). */
export function watchTop(n: number, onData: (list: Entry[]) => void, onError: () => void): () => void {
  if (!firebaseEnabled()) { onError(); return () => {} }
  let off = () => {}
  let cancelled = false
  getFirebase().then(({ db, database }) => {
    if (cancelled) return
    const q = db.query(db.ref(database, 'leaderboard'), db.orderByChild('score'), db.limitToLast(n))
    off = db.onValue(q, snap => {
      const list: Entry[] = []
      snap.forEach(c => { list.push({ id: c.key!, ...(c.val() as Omit<Entry, 'id'>) }) })
      onData(list.sort((a, b) => b.score - a.score))
    }, onError)
  }).catch(onError)
  return () => { cancelled = true; off() }
}

// ——— administration (menu de test) : retirer un joueur avec le code secret

export const getAdminCode = () => store.get(ADMIN_KEY) ?? ''

/**
 * Retire un joueur du classement et l'empêche d'y revenir. La base n'accepte que si `code`
 * est le code secret ; il est alors retenu dans ce navigateur pour les suivants.
 */
export async function removePlayer(id: string, code: string) {
  const { db, database } = await getFirebase()
  await db.set(db.ref(database, `banned/${id}`), code)
  await db.remove(db.ref(database, `leaderboard/${id}`))
  store.set(ADMIN_KEY, code)
}
