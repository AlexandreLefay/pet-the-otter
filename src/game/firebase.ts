// ——— Connexion à Firebase (offre gratuite « Spark »), partagée par le compteur de joueurs en
// ligne et le classement. Le SDK n'est chargé qu'à la première utilisation (import dynamique).
//
// Ces valeurs ne sont pas secrètes : une configuration Firebase « web » est faite pour être
// publique. Ce sont les règles de la base (database.rules.json) qui protègent les données.
// Mise en place : docs/joueurs-en-ligne.md (compteur) et docs/classement.md (classement).

const CONFIG = {
  apiKey: 'AIzaSyAwbvzZhqS0nG3bbhp5YV1M6OQgj1G4MFI',
  authDomain: 'pet-the-otter.firebaseapp.com',
  databaseURL: 'https://pet-the-otter-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'pet-the-otter',
  appId: '1:235055647126:web:9d532f189c6454fe52b5b7',
}

export const firebaseEnabled = () => !!CONFIG.apiKey && !!CONFIG.databaseURL

type Loaded = {
  db: typeof import('firebase/database')
  auth: typeof import('firebase/auth')
  database: import('firebase/database').Database
  authInstance: import('firebase/auth').Auth
}
let loading: Promise<Loaded> | null = null

/** L'application Firebase, chargée une seule fois. */
export function getFirebase(): Promise<Loaded> {
  return (loading ??= (async () => {
    const [{ initializeApp }, db, auth] = await Promise.all([import('firebase/app'), import('firebase/database'), import('firebase/auth')])
    const app = initializeApp(CONFIG)
    return { db, auth, database: db.getDatabase(app), authInstance: auth.getAuth(app) }
  })())
}
