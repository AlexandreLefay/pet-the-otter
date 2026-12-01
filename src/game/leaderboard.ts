import { firebaseEnabled, getFirebase } from './firebase'
import { adoptKey, claimLine, denied } from './identity'
import { inTrial } from './trial'

// ——— Le classement en ligne (Firebase Realtime Database, avec la même base que le compteur).
//
// Pas de compte à créer : chaque navigateur tire un identifiant au hasard, gardé dans
// son localStorage, et y range sa ligne : /leaderboard/{id} = pseudo, galets gagnés sur toute
// la partie, marées, partie finie, temps de jeu (en secondes). Les règles (database.rules.json) vérifient les valeurs.
// Pour retirer un joueur, l'administrateur tape un code secret (rangé dans /adminKey, que
// personne ne peut lire) : le joueur est inscrit dans /banned et ne peut plus revenir.
// Seuls les joueurs qui ont choisi un pseudo apparaissent (le menu de test n'y change rien).

export interface Entry {
  id: string
  name: string
  score: number
  marees: number
  finished: boolean
  /** temps de jeu, en secondes (absent des lignes envoyées par une ancienne version) */
  play?: number
}

const ID_KEY = 'loutre-id'
const NAME_KEY = 'loutre-pseudo'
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
const listeners = new Set<() => void>()
export const setPseudo = (name: string) => { store.set(NAME_KEY, name); listeners.forEach(f => f()) }
/** Prévient quand le pseudo change. */
export const onPseudo = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

/** Une sauvegarde chargée : on reprend le pseudo et l'identifiant qu'elle contient. */
export function adopt(who: unknown) {
  const w = (who && typeof who === 'object' ? who : {}) as { id?: unknown; name?: unknown; key?: unknown }
  if (typeof w.id === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(w.id)) {
    // un ancien code, sans clé, pour sa propre ligne : on garde la sienne
    if (w.key || w.id !== store.get(ID_KEY)) adoptKey(w.key)
    store.set(ID_KEY, w.id)
  }
  const name = typeof w.name === 'string' ? cleanName(w.name) : null
  if (name) setPseudo(name)
}

let lastSent = ''
let moved = false
/** les règles publiées n'acceptent pas encore le temps de jeu : on envoie la ligne sans lui */
let noPlay = false
/** La base refuse la ligne de ce joueur (il a été retiré) : on n'insiste qu'une fois toutes les cinq minutes. */
const BLOCK_MS = 5 * 60_000
let blockedAt = 0
export const isBlocked = () => blockedAt > 0
const setBlocked = (t: number) => { const was = isBlocked(); blockedAt = t; if (was !== isBlocked()) listeners.forEach(f => f()) }
/** Envoie (ou met à jour) la ligne du joueur, si quelque chose a changé. */
export async function submitScore(e: Omit<Entry, 'id'>) {
  if (!firebaseEnabled() || inTrial()) return
  const key = `${e.name}|${e.score}|${e.marees}|${e.finished}|${Math.floor((e.play ?? 0) / 60)}`
  if (key === lastSent || (blockedAt && Date.now() - blockedAt < BLOCK_MS)) return
  const lock = await claimLine(myId())
  // les règles exigent la connexion anonyme, qui n'est pas activée : la ligne serait refusée
  if (lock === 'auth') return
  if (lock === 'taken') {
    if (moved) return // une seule fois par visite
    moved = true
    // cette ligne est à quelqu'un d'autre (vieux code de sauvegarde, sans sa clé) : on en ouvre une nouvelle
    adoptKey(null)
    try { localStorage.removeItem(ID_KEY) } catch { /* navigation privée */ }
    if (await claimLine(myId()) !== 'on') return
  }
  const { db, database } = await getFirebase()
  const { play, ...rest } = e
  const send = (line: object) => db.set(db.ref(database, `leaderboard/${myId()}`), { ...line, t: db.serverTimestamp() })
  if (lock === 'on' || moved) {
    // la ligne est à nous : un refus ne peut venir que d'un retrait du classement
    try { await send(e) } catch (err) {
      if (!denied(err)) throw err
      setBlocked(Date.now())
      return
    }
    setBlocked(0)
  } else if (noPlay || play === undefined) await send(rest)
  else {
    try { await send(e) } catch (err) {
      if (!/permission/i.test(String(err))) throw err
      await send(rest)
      noPlay = true
    }
  }
  lastSent = key
}

/** Les règles refusent un score à partir de 10¹⁵ : au-delà, la ligne resterait figée. */
export const MAX_SCORE = 999_999_999_999_999
/** Même si la liaison en direct s'est endormie, on relit le classement à ce rythme. */
const REFRESH_MS = 30_000

/**
 * Suit les `n` meilleurs joueurs : en direct, et relu toutes les 30 s (et quand on revient sur
 * l'onglet, ou que le réseau revient). `onError` si la base refuse (règles pas encore publiées).
 */
export function watchTop(n: number, onData: (list: Entry[]) => void, onError: () => void): () => void {
  if (!firebaseEnabled()) { onError(); return () => {} }
  let off = () => {}
  let cancelled = false
  getFirebase().then(({ db, database }) => {
    if (cancelled) return
    const q = db.query(db.ref(database, 'leaderboard'), db.orderByChild('score'), db.limitToLast(n))
    const read = (snap: import('@firebase/database').DataSnapshot) => {
      if (cancelled) return
      const list: Entry[] = []
      snap.forEach(c => { list.push({ id: c.key!, ...(c.val() as Omit<Entry, 'id'>) }) })
      onData(list.sort((a, b) => b.score - a.score))
    }
    const unlisten = db.onValue(q, read, onError)
    const refresh = () => { if (!document.hidden && !cancelled) db.get(q).then(read, () => { /* hors ligne : au prochain tour */ }) }
    const timer = window.setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    off = () => {
      unlisten()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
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
