import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { game } from './load.mjs'

let g, S, P, D
before(async () => {
  g = await game()
  S = await g.load('/src/game/store.ts')
  P = await g.load('/src/game/prestige.ts')
  D = await g.load('/src/game/data.ts')
})
after(() => g.close())
const set = s => S.useGame.setState(s)
const get = () => S.useGame.getState()

test('acheter débite le bon prix, et s’arrête à la quantité maximale', () => {
  const bebe = D.UPGRADES.find(u => u.id === 'bebe')
  set({ galets: 10_000, owned: {} })
  const price = S.cost(bebe, {}, P.bonuses(get()).cost)
  get().buy('bebe', 1)
  assert.equal(get().owned.bebe, 1)
  assert.ok(Math.abs(get().galets - (10_000 - price)) < 1)
  get().buy('bebe', 1)
  assert.equal(get().owned.bebe, 1, 'un seul bébé')
})
test('trop cher : rien ne se passe', () => {
  set({ galets: 1, owned: {} })
  get().buy('casino', 1)
  assert.equal(get().owned.casino ?? 0, 0)
  assert.equal(get().galets, 1)
})
test('le prix d’un lot est la somme des prix', () => {
  const patte = D.UPGRADES.find(u => u.id === 'patte')
  const lot = S.bulk(patte, {}, 1, 10, 1e9)
  let sum = 0
  for (let k = 0; k < 10; k++) sum += S.cost(patte, { patte: k }, 1)
  assert.equal(lot.n, 10)
  assert.ok(Math.abs(lot.total - sum) / sum < 0.02, `${lot.total} au lieu de ${sum}`)
})
test('les marées agrandissent la flaque', () => {
  const caps = [0, 1, 2, 3].map(marees => P.capacity({ marees, blessings: [], skills: [] }))
  caps.slice(1).forEach((c, i) => assert.ok(c > caps[i]))
  assert.ok(caps[0] < P.GOAL, 'impossible de finir sans marée')
  assert.ok(caps[3] > 0)
})
