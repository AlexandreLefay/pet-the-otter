import assert from 'node:assert/strict'
import { test } from 'node:test'
import { game, memory } from './load.mjs'

const denied = () => Object.assign(new Error('PERMISSION_DENIED: Permission denied'), { code: 'PERMISSION_DENIED' })
/** Une fausse base qui refuse ce qu'on lui demande de refuser. */
async function visit({ noClaims = 0, noRow = false, anonymous = true, rules = true, sends = 1 } = {}) {
  memory.clear()
  memory.set('loutre-id', 'depart123456')
  const log = []
  globalThis.BASE = {
    signIn: async () => {
      if (!anonymous) throw Object.assign(new Error('non'), { code: 'auth/operation-not-allowed' })
      return { user: { uid: 'U' } }
    },
    db: {
      ref: (_, p) => p ?? '/', serverTimestamp: () => 0,
      get: async () => { if (!rules) throw denied(); return { val: () => null } },
      update: async () => { log.push('réclame'); if (noClaims-- > 0) throw denied() },
      set: async p => { log.push(p); if (noRow) throw denied() },
    },
  }
  const g = await game()
  const L = await g.load('/src/game/leaderboard.ts'), I = await g.load('/src/game/identity.ts')
  for (let k = 0; k < sends; k++) await L.submitScore({ name: 'Lou', score: k, marees: 0, finished: false, play: k * 100 }).catch(() => log.push('erreur'))
  const out = { log, state: I.lockState(), blocked: L.isBlocked(), id: memory.get('loutre-id') }
  await g.close()
  return out
}
const ROW = 'leaderboard/depart123456'

test('la ligne est réclamée une fois, puis mise à jour', async () => {
  assert.deepEqual((await visit({ sends: 2 })).log, ['réclame', ROW, ROW])
})
test('joueur retiré : on n’insiste pas', async () => {
  const v = await visit({ noRow: true, sends: 3 })
  assert.deepEqual(v.log, ['réclame', ROW])
  assert.equal(v.blocked, true)
})
test('connexion tout juste ouverte : on réessaie, sans changer de ligne', async () => {
  const v = await visit({ noClaims: 1 })
  assert.deepEqual(v.log, ['réclame', 'réclame', ROW])
  assert.equal(v.id, 'depart123456')
})
test('ligne à quelqu’un d’autre : on en ouvre une nouvelle', async () => {
  const v = await visit({ noClaims: 3 })
  assert.notEqual(v.id, 'depart123456')
  assert.equal(v.state, 'on')
})
test('connexion anonyme pas activée : rien n’est envoyé', async () => {
  const v = await visit({ anonymous: false })
  assert.deepEqual([v.log, v.state], [[], 'auth'])
})
test('anciennes règles : envoi d’avant', async () => {
  const v = await visit({ rules: false })
  assert.deepEqual([v.log, v.state], [[ROW], 'rules'])
})
