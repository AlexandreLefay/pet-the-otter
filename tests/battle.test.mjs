import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { game } from './load.mjs'

let g, Battle, D
before(async () => {
  g = await game();
  ({ Battle } = await g.load('/src/game/battle.ts'))
  D = await g.load('/src/game/battleData.ts')
})
after(() => g.close())

/** Une joueuse correcte : soigne, vise les faiblesses, appelle quand elle peut. */
function choose(b, u) {
  const foes = b.enemies.filter(e => e.hp > 0)
  const skills = b.skillsOf(u).filter(s => s.ok).map(s => s.skill)
  const t = foes.find(e => e.charging) ?? foes.find(e => e.broken) ?? foes.reduce((a, c) => (a.hp < c.hp ? a : c))
  if (u.fever >= 100) return { type: 'summon' }
  const hurt = b.heroes.filter(h => h.hp > 0 && h.hp < h.maxHp * 0.45)
  const heal = skills.find(s => s.kind === 'heal' && hurt.length)
  if (heal) return { type: 'skill', skill: heal.id, target: hurt[0].key, boost: 0 }
  const hit = skills.find(s => s.kind === 'attack' && s.target === 'one' && (t.broken || t.weak.includes(s.element)))
  if (hit && !t.weak.includes(u.hero.weapon)) return { type: 'skill', skill: hit.id, target: t.key, boost: t.broken ? Math.min(3, u.elan) : 0 }
  return { type: 'attack', target: t.key, boost: t.broken ? Math.min(3, u.elan) : 0 }
}
function fight(foes, zeal, team) {
  const b = new Battle(foes, undefined, team, zeal)
  for (let n = 0; b.phase === 'hero' || b.phase === 'enemy'; n++) {
    assert.ok(n < 4000, 'combat bloqué')
    assert.ok(b.phase === 'enemy' ? b.enemyAct() : b.act(choose(b, b.current)), 'coup refusé')
    for (const u of b.units) assert.ok(u.hp >= 0 && u.hp <= u.maxHp, `${u.name} : ${u.hp} PV`)
  }
  return b
}
const rate = (n, f) => Array.from({ length: n }, f).filter(Boolean).length / n

test('les vagues de l’arène se terminent toujours', () => {
  for (let w = 1; w <= 12; w++) fight(D.waveEnemies(w))
})
test('le combat final se gagne en jouant correctement', () => {
  assert.ok(rate(60, () => fight(D.FINALE, D.FINALE_ZEAL).phase === 'won') > 0.85)
})
test('les phases du chef ne se sautent pas', () => {
  const b = fight(D.FINALE, { power: 50, armor: 1 })
  assert.equal(b.enemies.find(e => e.enemy.boss).phase, 2)
})
test('seule, la loutre peut gagner une première vague', () => {
  const team = D.HEROES.filter(h => h.id === 'mere')
  const easy = D.waveEnemies(1).map(e => ({ ...e, scale: e.scale * 0.5 }))
  assert.ok(rate(40, () => fight(easy, undefined, team).phase === 'won') > 0.5)
})
