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
  db: typeof import('@firebase/database')
  database: import('@firebase/database').Database
}
let loading: Promise<Loaded> | null = null

/** Une deuxième application, à part, pour l'administrateur : sa connexion ne remplace pas celle du joueur. */
export async function openFirebase(name: string): Promise<Loaded> {
  const [{ initializeApp }, db] = await Promise.all([import('@firebase/app'), import('@firebase/database')])
  return { db, database: db.getDatabase(initializeApp(CONFIG, name)) }
}

/** L'application Firebase, chargée une seule fois. */
export function getFirebase(): Promise<Loaded> {
  return (loading ??= (async () => {
    const [{ initializeApp }, db] = await Promise.all([import('@firebase/app'), import('@firebase/database')])
    const app = initializeApp(CONFIG)
    return { db, database: db.getDatabase(app) }
  })())
}
