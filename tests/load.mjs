// Charge les modules TypeScript du jeu dans Node, avec Vite (déjà là) : pas d'outil de test en plus.
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
// de quoi faire croire à un navigateur
const memory = new Map()
globalThis.localStorage = {
  getItem: k => memory.get(k) ?? null,
  setItem: (k, v) => { memory.set(k, String(v)) },
  removeItem: k => { memory.delete(k) },
}
globalThis.sessionStorage = globalThis.localStorage
globalThis.window ??= Object.assign(globalThis, { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: true }) })
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, getElementById: () => null }
globalThis.location ??= { search: '' }

export { memory }

/** Le réseau est remplacé par une fausse base (`globalThis.BASE`), jamais la vraie. */
const fake = {
  name: 'fausse-base',
  enforce: 'pre',
  resolveId(id) {
    if (id.endsWith('./firebase')) return '\0base'
    return id === '@firebase/auth' ? '\0auth' : undefined
  },
  load(id) {
    if (id === '\0base') return 'export const firebaseEnabled = () => true; export const getFirebase = async () => ({ db: BASE.db, database: { app: {} } }); export const openFirebase = getFirebase'
    if (id === '\0auth') return 'export const initializeAuth = () => ({ authStateReady: async () => {}, currentUser: null }); export const signInAnonymously = () => BASE.signIn(); export const indexedDBLocalPersistence = 1, browserLocalPersistence = 1, inMemoryPersistence = 1'
    return undefined
  },
}

/** `load('/src/game/battle.ts')` ; `close()` à la fin. */
export async function game() {
  const server = await createServer({
    root, configFile: false, plugins: [fake], appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, ssr: { noExternal: /^@firebase/ },
  })
  return { load: path => server.ssrLoadModule(path), close: () => server.close() }
}
