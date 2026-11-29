import { firebaseEnabled, getFirebase } from './firebase'

// ——— Le classement en ligne (Firebase Realtime Database, avec la même base que le compteur).
//
// Chaque navigateur se connecte anonymement (un identifiant aléatoire, gardé par Firebase) et
// n'écrit que sa propre ligne : /leaderboard/{uid} = pseudo, galets gagnés sur toute la partie,
// marées, partie finie. Les règles (database.rules.json) l'imposent, vérifient les valeurs, et
// réservent la suppression aux administrateurs (/admins/{uid}, rempli à la main dans la
// console Firebase). Un joueur retiré est aussi inscrit dans /banned : il ne peut plus revenir.
// Seuls les joueurs qui ont choisi un pseudo apparaissent. Un navigateur qui a utilisé le menu
// de test (triche) n'envoie plus ses scores.

export interface Entry {
  uid: string
  name: string
  score: number
  marees: number
  finished: boolean
}

const NAME_KEY = 'loutre-pseudo'
const CHEAT_KEY = 'loutre-triche'
const store = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* navigation privée */ } },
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

/** Connexion anonyme (une fois par navigateur) ; renvoie l'identifiant du joueur. */
async function me() {
  const { auth, authInstance } = await getFirebase()
  await authInstance.authStateReady()
  if (!authInstance.currentUser) await auth.signInAnonymously(authInstance)
  return authInstance.currentUser!.uid
}

/** L'identifiant du joueur dans ce navigateur (pour surligner sa ligne). */
export async function myUid() {
  if (!firebaseEnabled()) return null
  try { return await me() } catch { return null }
}

let lastSent = ''
/** Envoie (ou met à jour) la ligne du joueur, si quelque chose a changé. */
export async function submitScore(e: Omit<Entry, 'uid'>) {
  if (!firebaseEnabled() || isCheater()) return
  const key = `${e.name}|${e.score}|${e.marees}|${e.finished}`
  if (key === lastSent) return
  const uid = await me()
  const { db, database } = await getFirebase()
  await db.set(db.ref(database, `leaderboard/${uid}`), { ...e, t: db.serverTimestamp() })
  lastSent = key
}

/** Suit les `n` meilleurs joueurs ; `onError` si la base refuse (pas encore configurée). */
export function watchTop(n: number, onData: (list: Entry[]) => void, onError: () => void): () => void {
  if (!firebaseEnabled()) { onError(); return () => {} }
  let off = () => {}
  let cancelled = false
  getFirebase().then(({ db, database }) => {
    if (cancelled) return
    const q = db.query(db.ref(database, 'leaderboard'), db.orderByChild('score'), db.limitToLast(n))
    off = db.onValue(q, snap => {
      const list: Entry[] = []
      snap.forEach(c => { list.push({ uid: c.key!, ...(c.val() as Omit<Entry, 'uid'>) }) })
      onData(list.sort((a, b) => b.score - a.score))
    }, onError)
  }).catch(onError)
  return () => { cancelled = true; off() }
}

// ——— administration (menu de test) : connexion Google, puis retrait de joueurs

/** Se connecter avec son compte Google ; renvoie l'identifiant et s'il est administrateur. */
export async function adminSignIn() {
  const { auth, authInstance } = await getFirebase()
  const cred = await auth.signInWithPopup(authInstance, new auth.GoogleAuthProvider())
  return { uid: cred.user.uid, admin: await isAdmin(cred.user.uid) }
}

/** Le compte connecté est-il administrateur ? (null : pas connecté avec Google) */
export async function adminStatus() {
  if (!firebaseEnabled()) return null
  const { authInstance } = await getFirebase()
  await authInstance.authStateReady()
  const u = authInstance.currentUser
  if (!u || u.isAnonymous) return null
  return { uid: u.uid, admin: await isAdmin(u.uid) }
}

async function isAdmin(uid: string) {
  const { db, database } = await getFirebase()
  try { return (await db.get(db.ref(database, `admins/${uid}`))).val() === true } catch { return false }
}

/** Retire un joueur du classement, et l'empêche d'y revenir. */
export async function removePlayer(uid: string) {
  const { db, database } = await getFirebase()
  await db.set(db.ref(database, `banned/${uid}`), true)
  await db.remove(db.ref(database, `leaderboard/${uid}`))
}

/** Revenir au jeu en joueur anonyme (après l'administration). */
export async function adminSignOut() {
  const { auth, authInstance } = await getFirebase()
  await auth.signOut(authInstance)
  await auth.signInAnonymously(authInstance)
}
