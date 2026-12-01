import { getFirebase } from './firebase'

// ——— À qui appartient une ligne du classement ? Sans rien demander au joueur :
//
// - le navigateur se connecte « anonymement » à Firebase (un compte sans nom ni mot de passe) ;
// - la ligne a une clé secrète (`loutre-cle`), rangée dans /keys/{id}, que personne ne peut lire ;
// - qui connaît la clé inscrit son compte dans /owners/{id}/{compte} : la base n'accepte d'écrire la
//   ligne que depuis un compte inscrit. La clé voyage dans le code de sauvegarde, pour changer d'appareil.
//
// Tant que la connexion anonyme ou les nouvelles règles ne sont pas en place (docs/admin.md), on écrit
// comme avant.

const KEY = 'loutre-cle'
const get = () => { try { return localStorage.getItem(KEY) } catch { return null } }
const valid = (k: unknown): k is string => typeof k === 'string' && /^[A-Za-z0-9]{24,64}$/.test(k)

/** La clé de la ligne, tirée une fois ('' si le navigateur ne retient rien). */
export function lineKey() {
  const old = get()
  if (valid(old)) return old
  const key = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(KEY, key) } catch { return '' }
  return key
}
/** Une sauvegarde chargée apporte sa clé (les anciens codes n'en ont pas). */
export function adoptKey(key: unknown) {
  owned = ''
  try {
    if (valid(key)) localStorage.setItem(KEY, key)
    else localStorage.removeItem(KEY)
  } catch { /* navigation privée */ }
}

let uid: Promise<string> | null = null
/** Le compte anonyme de ce navigateur. */
export const signIn = () => (uid ??= (async () => {
  const [{ database }, lib] = await Promise.all([getFirebase(), import('@firebase/auth')])
  const auth = lib.initializeAuth(database.app, { persistence: [lib.indexedDBLocalPersistence, lib.browserLocalPersistence, lib.inMemoryPersistence] })
  await auth.authStateReady()
  return (auth.currentUser ?? (await lib.signInAnonymously(auth)).user).uid
})().catch(err => { uid = null; throw err }))

/** on : lignes protégées ; auth : connexion anonyme pas activée ; rules : règles pas publiées */
export type LockState = '?' | 'on' | 'auth' | 'rules' | 'taken'
let state: LockState = '?'
export const lockState = () => state
/** la ligne déjà réclamée dans cette visite */
let owned = ''
let checked = 0

/**
 * Une écriture qui a besoin du compte anonyme. Juste après la connexion, la base peut la recevoir
 * avant de savoir qui écrit, et la refuser : on réessaie avant de croire à un vrai refus.
 */
export async function asMe<T>(write: () => Promise<T>): Promise<T> {
  for (const pause of [700, 2000]) {
    try { return await write() } catch (err) {
      if (!denied(err)) throw err
      await new Promise(ok => window.setTimeout(ok, pause))
    }
  }
  return write()
}

export const denied = (err: unknown) => /permission/i.test(String((err as { code?: string })?.code ?? err))

/**
 * Réclame la ligne `id` pour ce navigateur. Renvoie 'taken' si elle appartient à quelqu'un d'autre
 * (la clé n'est pas la bonne). Les pannes de réseau remontent : on réessaiera au prochain envoi.
 */
export async function claimLine(id: string): Promise<LockState> {
  if (owned === id) return state
  // console Firebase pas encore réglée : on regarde de nouveau une fois par minute
  if ((state === 'auth' || state === 'rules') && Date.now() - checked < 60_000) return state
  checked = Date.now()
  const { db, database } = await getFirebase()
  // les nouvelles règles ouvrent ce chemin à la lecture : c'est ainsi qu'on les reconnaît
  try { await db.get(db.ref(database, 'config/locks')) } catch (err) {
    if (denied(err)) return (state = 'rules')
    throw err
  }
  let me: string
  try { me = await signIn() } catch (err) {
    if (/configuration-not-found|operation-not-allowed|admin-restricted/.test(String((err as { code?: string })?.code))) return (state = 'auth')
    throw err
  }
  const key = lineKey()
  if (!key) return (state = 'auth')
  try {
    await asMe(() => db.update(db.ref(database), { [`keys/${id}`]: key, [`owners/${id}/${me}`]: key }))
  } catch (err) {
    if (denied(err)) return (state = 'taken')
    throw err
  }
  owned = id
  return (state = 'on')
}
