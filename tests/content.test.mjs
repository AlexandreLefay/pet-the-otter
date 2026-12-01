import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { game } from './load.mjs'

let g, data, facts, battle
before(async () => {
  g = await game()
  data = await g.load('/src/game/data.ts')
  facts = await g.load('/src/game/facts.ts')
  battle = await g.load('/src/game/battleData.ts')
})
after(() => g.close())

const unique = (list, what) => assert.equal(new Set(list).size, list.length, `${what} : identifiants en double`)

test('identifiants uniques', () => {
  unique(data.UPGRADES.map(u => u.id), 'améliorations')
  unique(data.ACHIEVEMENTS.map(a => a.id), 'succès')
  unique(data.STORY.map(p => p.id), 'histoire')
  unique(facts.FACTS.map(f => f.id), 'carnet')
})
test('les améliorations se tiennent', () => {
  const ids = new Set(data.UPGRADES.map(u => u.id))
  for (const u of data.UPGRADES) {
    assert.ok(u.base > 0 && (u.click || u.auto), `${u.id} ne rapporte rien`)
    if (u.requires) assert.ok(ids.has(u.requires), `${u.id} demande ${u.requires}, qui n'existe pas`)
  }
})
test('les faits du carnet sont complets, et liés à de vrais achats', () => {
  const ids = new Set(data.UPGRADES.map(u => u.id))
  for (const f of facts.FACTS) {
    assert.ok(f.text && f.yes && f.no && f.yes !== f.no, f.id)
    if (f.item) assert.ok(ids.has(f.item), `${f.id} : ${f.item}`)
  }
})
test('les pages d’histoire supportent une partie vide', () => {
  const empty = { marees: 0, facts: [], galets: 0, totalGalets: 0, caresses: 0, owned: {}, humeur: 0 }
  for (const p of data.STORY) assert.equal(typeof p.test(empty), 'boolean', p.id)
  for (const a of data.ACHIEVEMENTS) assert.equal(typeof a.test(empty), 'boolean', a.id)
})
test('l’équipe et ses techniques existent', () => {
  for (const h of battle.HEROES) {
    h.skills.forEach(s => assert.ok(battle.SKILLS[s], `${h.id} : ${s}`))
    assert.ok(battle.SUMMONS[h.summon], h.summon)
  }
})
test('le chapitre 1 ne dit pas qui attend là-haut', () => {
  const texts = data.STORY.map(p => p.text).join(' ').toLowerCase()
  assert.ok(!/démon/.test(texts))
})
