// Joueurs connectés en ce moment, via Firebase Realtime Database (offre gratuite « Spark »).
//
// Chaque onglet ouvert s'inscrit sous /presence avec onDisconnect().remove() : Firebase
// l'efface tout seul quand la connexion se coupe (onglet fermé, réseau perdu). Le compteur
// est simplement le nombre d'entrées. Aucune donnée personnelle n'est envoyée : juste une
// date d'arrivée, sous un identifiant aléatoire.
//
// Tant que la configuration ci-dessous est vide, le compteur est désactivé (rien ne s'affiche,
// aucune requête). Voir docs/joueurs-en-ligne.md pour la mise en place.
//
// Ces valeurs ne sont pas secrètes : une configuration Firebase « web » est faite pour être
// publique. Ce sont les règles de la base (database.rules.json) qui protègent les données.

export const PRESENCE_CONFIG = {
  apiKey: 'AIzaSyAwbvzZhqS0nG3bbhp5YV1M6OQgj1G4MFI',
  authDomain: 'pet-the-otter.firebaseapp.com',
  databaseURL: 'https://pet-the-otter-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'pet-the-otter',
  appId: '1:235055647126:web:9d532f189c6454fe52b5b7',
}

const enabled = () => !!PRESENCE_CONFIG.apiKey && !!PRESENCE_CONFIG.databaseURL

/**
 * Démarre la présence et appelle `onCount` avec le nombre de joueurs connectés à chaque
 * changement. Renvoie une fonction d'arrêt. Le SDK Firebase n'est chargé que si la
 * présence est configurée (import dynamique : pas de poids en plus sinon).
 */
export function startPresence(onCount: (n: number) => void): () => void {
  if (!enabled()) return () => {}
  let stop = () => {}
  let cancelled = false
  ;(async () => {
    const [{ initializeApp }, db] = await Promise.all([import('firebase/app'), import('firebase/database')])
    if (cancelled) return
    const app = initializeApp(PRESENCE_CONFIG, 'presence')
    const database = db.getDatabase(app)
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
      db.goOffline(database)
    }
  })().catch(() => { /* réseau ou configuration : le compteur reste simplement caché */ })
  return () => {
    cancelled = true
    stop()
  }
}
