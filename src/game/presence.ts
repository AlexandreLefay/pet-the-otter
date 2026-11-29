// Joueurs connectés en ce moment, via Firebase Realtime Database (offre gratuite « Spark »).
//
// Chaque onglet ouvert s'inscrit sous /presence avec onDisconnect().remove() : Firebase
// l'efface tout seul quand la connexion se coupe (onglet fermé, réseau perdu). Le compteur
// est simplement le nombre d'entrées. Aucune donnée personnelle n'est envoyée : juste une
// date d'arrivée, sous un identifiant aléatoire.
//
// La connexion à Firebase est partagée avec le classement (voir firebase.ts).

import { firebaseEnabled, getFirebase } from './firebase'

/**
 * Démarre la présence et appelle `onCount` avec le nombre de joueurs connectés à chaque
 * changement. Renvoie une fonction d'arrêt. Le SDK Firebase n'est chargé que si la
 * présence est configurée (import dynamique : pas de poids en plus sinon).
 */
export function startPresence(onCount: (n: number) => void): () => void {
  if (!firebaseEnabled()) return () => {}
  let stop = () => {}
  let cancelled = false
  ;(async () => {
    const { db, database } = await getFirebase()
    if (cancelled) return
    const me = db.push(db.ref(database, 'presence'))
    const offConnected = db.onValue(db.ref(database, '.info/connected'), snap => {
      if (snap.val() !== true) return
      // à la (re)connexion : on s'inscrit, et on demande au serveur de nous effacer à la déconnexion
      void db.onDisconnect(me).remove().then(() => db.set(me, { t: db.serverTimestamp() }))
    })
    const offCount = db.onValue(db.ref(database, 'presence'), snap => onCount(snap.size))
    stop = () => {
      offConnected()
      offCount()
      void db.remove(me)
    }
  })().catch(() => { /* réseau ou configuration : le compteur reste simplement caché */ })
  return () => {
    cancelled = true
    stop()
  }
}
