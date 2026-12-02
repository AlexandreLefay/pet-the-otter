import type { Auth } from '@firebase/auth'
import { getFirebase, openFirebase } from './firebase'
import type { Entry } from './leaderboard'

// ——— L'administration du jeu (panel ouvert par ?admin, ou depuis le menu de test).
//
// Le mot de passe est vérifié par Firebase Authentication, jamais par le jeu : il n'est écrit ni
// dans le code, ni dans le navigateur, et Firebase freine les essais répétés. Un seul compte, dont
// l'adresse n'est qu'un identifiant. La base n'obéit que si ce compte est inscrit dans
// /admins/{uid} (database.rules.json) : afficher le panel sans s'être connecté ne donnerait rien.
// La connexion s'oublie quand l'onglet se ferme. Mise en place : docs/admin.md.

const ADMIN_EMAIL = 'admin@pettheotter.com'

export interface Player extends Entry { /** dernier envoi (ms) */ t: number }
/** Un onglet ouvert sur le jeu en ce moment. */
export interface Online { name: string; t: number }
export interface Banned { id: string; name: string; t: number }
export interface Idea { id: string; text: string; name: string; t: number }
export interface Notice { text: string; t: number }
export type LoginError = 'wrong' | 'slow' | 'setup' | 'denied' | 'offline'

/** en développement seulement : de faux joueurs, pour dessiner le panel sans rien toucher en ligne */
const demo = () => import.meta.env.DEV && !!(window as unknown as { __adminDemo?: boolean }).__adminDemo
const fakes = (): Player[] => ['Loutre masquée', 'Moustache', 'Le rocher', 'Galette', 'Moustache', 'Triche-man'].map((name, i) => ({
  id: `demo-${i}`, name, score: i === 5 ? 9e14 : 4e9 / (i * i + 1), marees: 3 - (i % 4), finished: i === 0 || i === 5, play: i === 5 ? 40 : 12000 - i * 1700, t: Date.now() - i * i * 5e6,
}))

/** la base, vue par l'administrateur (connexion à part de celle du joueur) */
let base: ReturnType<typeof openFirebase> | null = null
const getAdminBase = () => (base ??= openFirebase('admin').catch(err => { base = null; throw err }))

let authing: Promise<{ lib: typeof import('@firebase/auth'); auth: Auth }> | null = null
const getAuth = () => (authing ??= (async () => {
  const [{ database }, lib] = await Promise.all([getAdminBase(), import('@firebase/auth')])
  return { lib, auth: lib.initializeAuth(database.app, { persistence: lib.browserSessionPersistence }) }
})().catch(err => { authing = null; throw err }))

const reason = (err: unknown): LoginError => {
  const code = String((err as { code?: string })?.code ?? err)
  if (/too-many-requests/.test(code)) return 'slow'
  if (/configuration-not-found|operation-not-allowed|admin-restricted/.test(code)) return 'setup'
  if (/network|timeout/.test(code)) return 'offline'
  if (/permission/i.test(code)) return 'denied'
  return 'wrong'
}
/** Le dernier compte refusé : son identifiant, et ce que la base a trouvé pour lui dans /admins. */
export const refused = { uid: '', found: '' }
/** Ce compte est-il inscrit dans /admins ? */
async function checkAdmin(uid: string) {
  const { db, database } = await getAdminBase()
  refused.uid = uid
  refused.found = 'lecture refusée : les règles publiées ne sont pas les dernières'
  const v: unknown = (await db.get(db.ref(database, `admins/${uid}`))).val()
  refused.found = v === null ? 'rien : cet UID n’est pas dans admins' : `${JSON.stringify(v)} (${typeof v === 'string' ? 'du texte' : typeof v}) : il faut le booléen true`
  return v === true
}

/** Déjà connecté dans cet onglet ? */
export async function adminSession() {
  if (demo()) return false
  try {
    const { auth } = await getAuth()
    await auth.authStateReady()
    return !!auth.currentUser && await checkAdmin(auth.currentUser.uid)
  } catch { return false }
}
/** Se connecte ; renvoie null si c'est bon, sinon la raison. */
export async function adminLogin(password: string): Promise<LoginError | null> {
  if (demo()) return password === 'demo' ? null : 'wrong'
  try {
    const { lib, auth } = await getAuth()
    const { user } = await lib.signInWithEmailAndPassword(auth, ADMIN_EMAIL, password)
    try {
      if (await checkAdmin(user.uid)) return null
    } catch (err) {
      await lib.signOut(auth)
      return reason(err)
    }
    await lib.signOut(auth)
    return 'denied'
  } catch (err) { return reason(err) }
}
export async function adminLogout() {
  if (demo()) return
  const { lib, auth } = await getAuth()
  await lib.signOut(auth)
}
/** Change le mot de passe (l'ancien est redemandé). */
export async function changePassword(old: string, next: string): Promise<LoginError | 'weak' | null> {
  if (demo()) return null
  if (next.length < 12) return 'weak'
  try {
    const { lib, auth } = await getAuth()
    if (!auth.currentUser) return 'denied'
    await lib.reauthenticateWithCredential(auth.currentUser, lib.EmailAuthProvider.credential(ADMIN_EMAIL, old))
    await lib.updatePassword(auth.currentUser, next)
    return null
  } catch (err) {
    return /weak-password|password-does-not-meet/.test(String((err as { code?: string })?.code)) ? 'weak' : reason(err)
  }
}

/** Écoute un chemin de la base ; renvoie de quoi arrêter. */
function listen(path: string, onData: (snap: import('@firebase/database').DataSnapshot) => void, onError: () => void, top = 0, open = getAdminBase, by = 'score') {
  let off = () => {}, cancelled = false
  open().then(({ db, database }) => {
    if (cancelled) return
    const ref = db.ref(database, path)
    off = db.onValue(top ? db.query(ref, db.orderByChild(by), db.limitToLast(top)) : ref, onData, onError)
  }).catch(onError)
  return () => { cancelled = true; off() }
}
/** Les 500 premiers joueurs, en direct. */
export function watchPlayers(onData: (list: Player[]) => void, onError: () => void) {
  if (demo()) { onData(fakes()); return () => {} }
  return listen('leaderboard', snap => {
    const list: Player[] = []
    snap.forEach(c => { list.push({ id: c.key!, ...(c.val() as Omit<Player, 'id'>) }) })
    onData(list.sort((a, b) => b.score - a.score))
  }, onError, 500)
}
/** Les onglets ouverts en ce moment, avec le pseudo de ceux qui en ont un. */
export function watchOnline(onData: (list: Online[]) => void) {
  if (demo()) {
    onData([{ name: 'Moustache', t: Date.now() - 4e5 }, { name: 'Loutre masquée', t: Date.now() - 6e4 }, { name: '', t: Date.now() - 2e5 }, { name: '', t: Date.now() - 9e5 }])
    return () => {}
  }
  return listen('presence', snap => {
    const list: Online[] = []
    snap.forEach(c => {
      const v = c.val() as { n?: unknown; t?: unknown }
      list.push({ name: typeof v?.n === 'string' ? v.n : '', t: typeof v?.t === 'number' ? v.t : 0 })
    })
    onData(list.sort((a, b) => a.t - b.t))
  }, () => {})
}
export function watchBanned(onData: (list: Banned[]) => void, onError: () => void) {
  if (demo()) { onData([{ id: 'x', name: 'Goéland', t: Date.now() - 9e7 }]); return () => {} }
  return listen('banned', snap => {
    const list: Banned[] = []
    snap.forEach(c => {
      // les anciens (retirés avec le code) n'ont pas de nom, et leur valeur ne doit pas s'afficher
      const v = c.val() as { name?: string; t?: number } | string
      list.push({ id: c.key!, name: (typeof v === 'object' && v.name) || '', t: (typeof v === 'object' && v.t) || 0 })
    })
    onData(list.sort((a, b) => b.t - a.t))
  }, onError)
}
/** Les 300 dernières suggestions, la plus récente d'abord. */
export function watchIdeas(onData: (list: Idea[]) => void, onError: () => void) {
  if (demo()) {
    onData([{ id: 'a', text: 'Il faudrait une loutre qui fait du ski.', name: 'Moustache', t: Date.now() - 3e5 }, { id: 'b', text: 'Le casino triche, j’ai perdu tous mes galets. Je demande un remboursement, ou au moins une excuse du croupier.', name: '', t: Date.now() - 9e7 }])
    return () => {}
  }
  return listen('suggestions', snap => {
    const list: Idea[] = []
    snap.forEach(c => { list.push({ id: c.key!, ...(c.val() as Omit<Idea, 'id'>) }) })
    onData(list.sort((a, b) => b.t - a.t))
  }, onError, 300, getAdminBase, 't')
}
export async function removeIdea(id: string) {
  if (demo()) return
  const { db, database } = await getAdminBase()
  await db.remove(db.ref(database, `suggestions/${id}`))
}
/** L'annonce affichée à tous les joueurs (null : aucune). */
export function watchNotice(onData: (n: Notice | null) => void) {
  return listen('config/notice', snap => {
    const v = snap.val() as Notice | null
    onData(v && typeof v.text === 'string' && typeof v.t === 'number' ? v : null)
  }, () => { /* règles pas encore publiées : pas d'annonce */ }, 0, getFirebase)
}

// ——— actions : elles échouent si la base ne reconnaît pas l'administrateur

/** Retire un joueur : il ne peut plus revenir. */
export async function ban(p: Player) {
  if (demo()) return
  const { db, database } = await getAdminBase()
  await db.update(db.ref(database), { [`banned/${p.id}`]: { name: p.name, t: db.serverTimestamp() }, [`leaderboard/${p.id}`]: null })
}
/** Efface sa ligne sans le bannir : elle revient s'il rejoue. */
export async function eraseLine(p: Player) {
  if (demo()) return
  const { db, database } = await getAdminBase()
  await db.remove(db.ref(database, `leaderboard/${p.id}`))
}
export async function unban(id: string) {
  if (demo()) return
  const { db, database } = await getAdminBase()
  await db.remove(db.ref(database, `banned/${id}`))
}
export async function setNotice(text: string) {
  if (demo()) return
  const { db, database } = await getAdminBase()
  const ref = db.ref(database, 'config/notice')
  if (!text) return db.remove(ref)
  await db.set(ref, { text, t: db.serverTimestamp() })
  // chaque annonce reste aussi sous la cloche des joueurs (refusé tant que les règles publiées sont anciennes)
  await db.push(db.ref(database, 'news'), { text, t: db.serverTimestamp() }).catch(() => {})
}
/** Les messages gardés sous la cloche, du plus récent au plus ancien. */
export function watchNews(onData: (list: (Notice & { id: string })[]) => void) {
  if (demo()) { onData([{ id: 'n', text: 'La flaque a été nettoyée : nouvelle mise à jour.', t: Date.now() - 4e6 }]); return () => {} }
  return listen('news', snap => {
    const list: (Notice & { id: string })[] = []
    snap.forEach(c => { list.push({ id: c.key!, ...(c.val() as Notice) }) })
    onData(list.sort((a, b) => b.t - a.t))
  }, () => onData([]), 50, getFirebase, 't')
}
export async function removeNews(id: string) {
  if (demo()) return
  const { db, database } = await getAdminBase()
  await db.remove(db.ref(database, `news/${id}`))
}
