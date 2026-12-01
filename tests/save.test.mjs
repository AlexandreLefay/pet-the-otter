import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { game, memory } from './load.mjs'

let g, S
before(async () => { g = await game(); S = await g.load('/src/game/store.ts') })
after(() => g.close())
beforeEach(() => memory.clear())
const get = () => S.useGame.getState()
const open = code => JSON.parse(Buffer.from(code.slice(7), 'base64').toString())
const close = o => 'LOUTRE-' + Buffer.from(JSON.stringify(o)).toString('base64')

test('un code rend la partie, le pseudo, l’identifiant et la clé', () => {
  memory.set('loutre-id', 'aaaaaaaaaaaa')
  memory.set('loutre-pseudo', 'Moustache')
  S.useGame.setState({ galets: 4242, marees: 1, owned: { patte: 3 } })
  const code = S.exportSave()
  assert.match(code, /^LOUTRE-/)
  const key = memory.get('loutre-cle')
  memory.clear()
  S.useGame.setState({ galets: 0, owned: {} })
  assert.equal(S.importSave(code), true)
  assert.equal(get().owned.patte, 3)
  assert.ok(get().galets >= 4242)
  assert.equal(memory.get('loutre-id'), 'aaaaaaaaaaaa')
  assert.equal(memory.get('loutre-pseudo'), 'Moustache')
  assert.equal(memory.get('loutre-cle'), key)
})
test('un vieux code sans clé ne fait pas perdre la sienne', () => {
  memory.set('loutre-id', 'aaaaaaaaaaaa')
  const o = open(S.exportSave()), key = memory.get('loutre-cle')
  delete o.who.key
  S.importSave(close(o))
  assert.equal(memory.get('loutre-cle'), key)
  memory.set('loutre-id', 'bbbbbbbbbbbb')
  S.importSave(close(o))
  assert.equal(memory.get('loutre-cle'), undefined, 'la clé d’une autre ligne ne sert pas')
})
test('un code illisible est refusé, sans rien changer', () => {
  S.useGame.setState({ galets: 77 })
  for (const bad of ['', 'LOUTRE-', 'LOUTRE-%%%', 'bonjour', close(null), close('texte'), close([]), close({}), close({ owned: 3 }), close({ owned: null })]) {
    const kept = get().owned
    assert.equal(S.importSave(bad), false, bad)
    assert.equal(get().owned, kept)
    assert.equal(get().galets, 77)
  }
})
test('une sauvegarde abîmée ne casse pas le jeu', () => {
  S.importSave(close({ v: 3, galets: 'beaucoup', owned: { patte: -5, inconnu: 3, bebe: 99 }, marees: null, skills: 'non', stats: 4 }))
  const s = get()
  assert.ok(Number.isFinite(s.galets) && s.galets >= 0)
  assert.ok(Object.values(s.owned).every(n => Number.isFinite(n) && n >= 0))
  assert.equal(s.owned.bebe, 1, 'un achat unique reste unique')
  assert.equal(s.owned.patte, undefined)
  assert.ok(Array.isArray(s.skills) && Number.isFinite(s.marees))
})
