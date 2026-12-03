import * as THREE from 'three'
import type { BattleEvent } from '../../game/battle'
import { battleSound } from '../../game/battleSound'
import { all, clamp01, ease, over, wait, type Script } from '../script'
import type { PoseName } from './actor'
import type { Bit } from './fx'
import type { Fighter, Tools } from './stage'
import { imprintTexture, makeStamp } from './heron'
import { isBoss } from './stage'
import { makeArchotter, makeCup, makePrototype, makeLeviathan, makeWave, makeYarnBall } from './summons'
import { locale, tr } from '../../i18n'

// ——— Le metteur en scène. Chaque coup est un petit script : il attend, déplace, frappe, coupe
// la caméra… Un script est un générateur : chaque `yield` rend la main jusqu'à l'image suivante
// et reçoit le temps écoulé (en secondes, arrêts sur image compris).

type Hit = BattleEvent['hits'][number]
interface Callbacks { impact(): void; done(): void }

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Va d'ici à là, avec un saut de `arc` de haut. */
const move = (f: Fighter, to: THREE.Vector3, s: number, arc = 0, e: (k: number) => number = ease.io): Script => {
  const from = f.pos.clone()
  return over(s, k => {
    f.pos.lerpVectors(from, to, e(k))
    f.pos.y += Math.sin(k * Math.PI) * arc
  })
}
const chest = (f: Fighter) => V(f.pos.x, f.pos.y + f.actor.hitY, f.pos.z)
const feet = (f: Fighter) => V(f.pos.x, 0, f.pos.z)
/** vers l'adversaire : −1 pour les loutres, +1 pour les ennemis */
const facing = (f: Fighter) => (f.side === 'hero' ? -1 : 1)
const centre = (list: Fighter[]) => list.reduce((p, f) => p.add(f.pos), V(0, 0, 0)).multiplyScalar(1 / Math.max(1, list.length))

/** Les dégâts de l'action en cours, cible par cible : le total s'affiche après le dernier coup. */
const tally = new Map<string, { sum: number; done: number; of: number }>()
const num = (n: number) => n.toLocaleString(locale)
const SMASH = [tr('VLAN'), tr('PAF'), tr('BAM'), tr('TCHAC'), tr('BOUM')]

/** Le coup porte : éclat, chiffre, recul, secousse, arrêt sur image. */
function strike(T: Tools, h: Hit, o: { size?: number; delay?: number; quiet?: boolean } = {}) {
  const f = T.fighters.get(h.key)
  if (!f) return
  const at = chest(f)
  at.z += 0.35
  // plus le coup fait mal à un ennemi, plus il se voit
  const heft = f.side === 'enemy' ? clamp01((h.share ?? 0) / (isBoss(f.unit.model) ? 0.1 : 0.85)) : 0
  const heavy = heft > 0.45 || !!h.crit
  T.fx.burst(at, (h.broke ? 1.7 : h.weak ? 1.3 : 1.0) * (o.size ?? 1) * (1 + heft * 0.9))
  f.jolt = 1 + heft * 1.1
  f.recoil = 1
  f.squash = 1
  if (!f.busy) f.actor.pose('hurt', 40)
  f.busy = true
  f.unit = { ...f.unit, hp: h.ko ? 0 : f.unit.hp, broken: f.unit.broken || h.broke }
  recover.set(f, T.clock + 420)
  const top = V(f.pos.x, f.pos.y + f.actor.hitY + 0.45, f.pos.z + 0.4)
  const run = tally.get(h.key)
  // une série : les chiffres s'ouvrent en éventail, pour qu'on lise chacun
  const fan = run ? V((run.done % 2 ? 1 : -1) * (0.45 + 0.2 * (run.done >> 1)), run.done * 0.2 - 0.2, 0) : V(0, 0, 0)
  T.fx.label(top.clone().add(fan), num(h.amount), { drift: run ? 0 : undefined, size: Math.max(h.weak || h.broke ? 1.35 : 1, h.crit ? 1.5 : 0) + heft * 0.75, life: 1.15 + heft * 0.35 })
  if (run) {
    run.sum += h.amount
    battleSound.combo(run.done++)
    if (run.done === run.of) T.fx.label(top.clone().add(V(0, -1.15, 0.3)), tr('{0} COUPS · {1}', run.of, num(run.sum)), { size: 0.95 + heft * 0.2, light: true, delay: 0.22, drift: 0, life: 1.6 })
  }
  if (h.crit) {
    T.fx.label(top.clone().setY(top.y - 0.62), tr('CRITIQUE !'), { size: 0.8, delay: 0.06, drift: 0 })
    battleSound.crit()
  }
  if (heavy) {
    // dans une série, l'onomatopée et le flash attendent le dernier coup
    const last = !run || run.done === run.of
    const side = Math.random() < 0.5 ? -1 : 1
    if (last && heft > 0.45) T.fx.label(at.clone().add(V(side * 1.5, -0.1, 0.2)), SMASH[Math.floor(Math.random() * SMASH.length)], { size: 0.9 + heft * 0.5, light: true, drift: side * 0.35, life: 0.8 })
    T.fx.ring(feet(f), 1.8 + heft * 2.4, 0.5)
    T.fx.dust(f.pos, 6 + Math.round(heft * 8))
    T.fx.spray(f.unit.model === 'heron' ? 'paper' : 'star', at, 6 + Math.round(heft * 14), { speed: 3.6, up: 3.6, gravity: 5, life: 1, size: 0.32 })
    if (f.unit.model === 'heron') T.fx.spray('feather', at, 4 + Math.round(heft * 6), { speed: 2.4, up: 3, gravity: 3, life: 1.2, size: 0.3 })
    T.field.cheer(0.4 + heft * 0.6)
    battleSound.smash(heft)
    if (last && heft > 0.75 && !h.broke) T.screen({ type: 'invert' })
  }
  if (h.weak) T.fx.label(top.clone().setY(top.y + 0.55), tr('FAIBLESSE'), { size: 0.62, light: true, delay: 0.08, drift: 0 })
  if (h.stole) T.fx.spray('pebble', at, 5, { speed: 1.6, up: 3, life: 0.9, size: 0.24 })
  if (!o.quiet) {
    T.camera.shake((h.broke ? 0.26 : h.weak ? 0.15 : 0.09) + heft * 0.22 + (h.crit ? 0.05 : 0))
    T.camera.punch((h.broke ? 1.8 : h.weak ? 1.1 : 0.6) + heft * 0.9)
    T.stop((h.broke ? 0.2 : h.weak ? 0.1 : 0.06) + heft * 0.09 + (h.crit ? 0.04 : 0))
  }
  battleSound.hit(h.broke ? 2 : h.weak ? 1 : 0)
  T.fx.spray('shard', at, h.weak ? 8 : 4, { speed: 3, up: 2, life: 0.45, size: 0.22 })
  if (h.broke) {
    T.screen({ type: 'invert' })
    T.field.cheer(1)
    T.fx.ring(feet(f), 2.6, 0.6)
    T.fx.spray('star', at, 10, { speed: 3.4, up: 3.4, life: 0.9, size: 0.3 })
    T.fx.label(top.clone().setY(top.y + 0.95), tr('SONNÉ !'), { size: 1.35, delay: 0.16, drift: 0, life: 1.4 })
    battleSound.shatter()
  }
  if (h.ko) {
    T.field.cheer(f.side === 'enemy' ? 0.8 : 0.2)
    T.fx.dust(f.pos, 12)
    if (f.side === 'enemy') {
      T.fx.spray(f.unit.model === 'mouette' || f.unit.model === 'goeland' ? 'feather' : 'star', at, 14, { speed: 2.6, up: 3.5, gravity: 3, life: 1.2, size: 0.28 })
      battleSound.poof()
    } else T.fx.label(top.clone().setY(top.y - 0.2), tr('K.-O.'), { size: 0.9, delay: 0.35, light: true, drift: 0 })
  }
}
/** Les combattants touchés reprennent leurs esprits à ce moment (ms de scène). */
const recover = new Map<Fighter, number>()
const release = (T: Tools, force = false) => recover.forEach((at, f) => {
  if (!force && T.clock < at) return
  f.busy = false
  recover.delete(f)
})

/** Frappe une liste de cibles, un coup après l'autre. */
function* volley(T: Tools, hits: Hit[], gap: number, on: Callbacks, o: { size?: number; quiet?: boolean } = {}): Script {
  on.impact()
  for (const h of hits) {
    strike(T, h, o)
    yield* wait(gap)
  }
}

/** Retour en place. */
function* back(T: Tools, f: Fighter): Script {
  const to = f.home.clone()
  if (f.pos.distanceTo(to) < 0.3) { f.busy = false; return }
  f.actor.pose('idle', 14)
  T.fx.dust(f.pos, 4)
  battleSound.hop()
  yield* move(f, to, 0.34, 0.8, ease.io)
  T.fx.dust(f.pos, 3)
  f.busy = false
}

const isGull = (f: Fighter) => f.unit.model === 'mouette' || f.unit.model === 'goeland'

// ——— au corps à corps : ruée, élan, coups enchaînés, arrêt sur image, retour
function* melee(T: Tools, f: Fighter, t: Fighter, hits: Hit[], on: Callbacks, o: { heavy?: boolean } = {}): Script {
  f.busy = true
  const d = facing(f)
  const big = isBoss(f.unit.model)
  const gap = t.actor.radius + f.actor.radius + (big ? 0.1 : 0.3)
  const spot = V(t.pos.x - d * gap, 0, t.pos.z + 0.28)
  const mid = f.pos.clone().lerp(t.pos, 0.5)
  // face à un géant, le cadre s'élargit
  const up = big || isBoss(t.unit.model) ? 1 : 0
  f.actor.pose('ready', 18)
  T.camera.to(V(f.pos.x - d * 2.2, 1.35, f.pos.z + 5.2), V(f.pos.x + d * 0.6, 0.95, f.pos.z), 30, 6, d * 0.03)
  battleSound.charge()
  yield* wait(0.24)
  // la ruée
  T.fx.dust(f.pos, 7, V(-d * 1.5, 0, 0))
  T.fx.streaks(f.pos.clone(), spot)
  T.screen({ type: 'lines', ms: 420, foe: f.side === 'enemy' })
  f.actor.pose('run', 26)
  f.yaw = d > 0 ? Math.PI / 2 : -Math.PI / 2
  T.camera.to(V(mid.x - d * 0.4, 1.15, t.pos.z + 5.4 + up * 4.6), V(t.pos.x - d * 0.7, 0.85 + up * 0.95, t.pos.z), 29 + up * 3, 9, -d * 0.05)
  battleSound.dash()
  yield* move(f, spot, 0.27, isGull(f) ? 0.5 : 0.12, ease.in)
  // l'élan, puis les coups
  f.actor.pose('windup', 34)
  T.camera.to(V(t.pos.x - d * 0.2, 1.1, t.pos.z + 5.6 + up * 4.2), V(t.pos.x - d * 0.5, 0.95 + up * 0.9, t.pos.z), 28 + up * 3, 10, -d * 0.07)
  yield* wait(o.heavy ? 0.2 : 0.13)
  for (let i = 0; i < hits.length; i++) {
    const last = i === hits.length - 1
    f.actor.pose(i % 2 ? 'upper' : 'strike', 46)
    battleSound.slash(i)
    T.fx.slash(chest(t).add(V(0, 0.1, 0.5)), (o.heavy || last ? 2.5 : 2) * (big ? 1.4 : 1), (i % 2 ? 2.6 : -0.5) * -d, d > 0)
    yield* wait(0.05)
    if (!i) on.impact()
    strike(T, hits[i], { size: o.heavy ? 1.3 : 1 })
    T.fx.dust(t.pos, 4, V(d * 1.4, 0, 0))
    if (f.side === 'hero') T.field.cheer(0.35)
    yield* wait(last ? 0.16 : 0.13)
    if (!last) {
      f.actor.pose(i % 2 ? 'strike' : 'windup', 40)
      T.camera.to(V(t.pos.x - d * (0.2 - i * 0.5), 1.0 + i * 0.2, t.pos.z + 5.3 + up * 4.2), V(t.pos.x - d * 0.4, 0.9 + up * 0.9, t.pos.z), 27 + up * 3, 10, (i % 2 ? 1 : -1) * 0.07)
      yield* wait(0.06)
    }
  }
  if (hits.some(h => h.ko)) { T.slow(0.3); yield* wait(0.16); T.slow(1) }
  yield* wait(0.22)
  T.rest(5)
  yield* back(T, f)
}

/** Un projectile qui vole en cloche de `from` à `to`. */
function* lob(T: Tools, obj: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, s: number, arc: number, spin = 14): Script {
  T.scene.add(obj)
  yield* over(s, k => {
    obj.position.lerpVectors(from, to, k)
    obj.position.y += Math.sin(k * Math.PI) * arc
    obj.rotation.z = k * spin * s
    obj.rotation.x = k * spin * 0.6 * s
  })
  T.scene.remove(obj)
}
const pebble = (T: Tools, i = 0, s = 1) => {
  const g = new THREE.Group()
  T.kit.addPeb(i % 5, T.kit.stoneTones[i % 3], g, [0, 0, 0], [0, 0, 0], [1.4 * s, 0.8 * s, 1.2 * s])
  return g
}

/** Un plan sur celui qui prépare une technique : il s'illumine d'encre. */
function* gather(T: Tools, f: Fighter, pose: PoseName, kind: Bit | null = null): Script {
  f.busy = true
  f.actor.pose(pose, 12)
  f.yaw = f.homeYaw + (f.side === 'hero' ? 0.35 : -0.35)
  T.camera.to(V(f.pos.x + facing(f) * 1.5, 1.15, f.pos.z + 4.2), V(f.pos.x, 1.0, f.pos.z), 29, 8, facing(f) * -0.04)
  battleSound.magic()
  T.fx.ring(feet(f), 1.5, 0.5)
  T.fx.ring(feet(f), 1.1, 0.5, { delay: 0.14 })
  if (kind) T.fx.spray(kind, chest(f), 8, { speed: 0.9, up: 1.4, gravity: -0.6, life: 0.8, size: 0.2, spin: 1, spread: 0.5 })
  yield* wait(0.5)
}
const lookAtFoes = (T: Tools, list: Fighter[], rate = 7) => {
  const c = centre(list), s = list.length ? facing(list[0]) : 1
  // on se place du côté de celui qui reçoit, un peu au-dessus
  T.camera.to(V(c.x + s * 2.0, 2.2, c.z + (list.length > 1 ? 7.2 : 5.2)), V(c.x, 0.75, c.z), 30, rate, -s * 0.03)
}

// ——— les techniques
type Move = (T: Tools, f: Fighter, targets: Fighter[], ev: BattleEvent, on: Callbacks) => Script
const MOVES: Record<string, Move> = {
  *ricochet(T, f, [t], ev, on) {
    yield* gather(T, f, 'windup')
    f.actor.pose('throw', 40)
    battleSound.slash(0)
    lookAtFoes(T, [t], 5)
    const a = chest(f), b = feet(t), p = pebble(T, 1, 1.5)
    // trois rebonds sur le sable, de plus en plus vifs
    for (let i = 0; i < 3; i++) {
      const from = i ? a.clone().lerp(b, i / 3).setY(0.1) : a
      const to = i < 2 ? a.clone().lerp(b, (i + 1) / 3).setY(0.1) : chest(t)
      yield* lob(T, p, from, to, 0.17 - i * 0.02, 0.7)
      if (i < 2) { T.fx.ring(to, 0.7, 0.35); T.fx.dust(to, 3); battleSound.tick(i) }
    }
    on.impact()
    ev.hits.forEach(h => strike(T, h, { size: 1.2 }))
    T.fx.spray('pebble', chest(t), 6, { speed: 2.5, up: 3 })
    yield* wait(0.55)
  },
  *jonglage(T, f, targets, ev, on) {
    yield* gather(T, f, 'cast')
    // les galets tournent autour d'elle, puis partent en pluie
    const stones = Array.from({ length: 9 }, (_, i) => pebble(T, i, 1.2))
    stones.forEach(s => T.scene.add(s))
    yield* over(0.55, k => stones.forEach((s, i) => {
      const a = (i / 9) * Math.PI * 2 + k * 9
      s.position.set(f.pos.x + Math.cos(a) * (0.4 + k * 0.7), 1.1 + k * 0.6 + Math.sin(a * 2) * 0.12, f.pos.z + Math.sin(a) * (0.4 + k * 0.7))
      s.rotation.y = k * 12
    }))
    f.actor.pose('throw', 40)
    lookAtFoes(T, targets)
    battleSound.dash()
    const flights = stones.map((s, i) => (function* (): Script {
      yield* wait(i * 0.05)
      const t = targets[i % targets.length], to = chest(t).add(V((i % 3 - 1) * 0.3, (i % 2) * 0.3, 0))
      yield* lob(T, s, s.position.clone(), to, 0.32, 1.6)
      T.fx.burst(to, 0.6)
      battleSound.tick(i)
    })())
    flights.push((function* (): Script { yield* wait(0.45); yield* volley(T, ev.hits, 0.1, on) })())
    yield* all(...flights)
    yield* wait(0.5)
  },
  *chapeau(T, f, [t], ev, on) {
    // l'ingénieur : il serre la molette, d'un quart de tour, puis frappe
    f.busy = true
    f.actor.pose('charge', 10)
    T.camera.to(V(f.pos.x - 1.7, 1.2, f.pos.z + 3.8), V(f.pos.x, 1.0, f.pos.z), 28, 8, 0.04)
    battleSound.tick(0)
    yield* wait(0.25)
    battleSound.tick(1)
    yield* wait(0.25)
    yield* melee(T, f, t, ev.hits, on, { heavy: true })
  },
  *plouf(T, f, targets, ev, on) {
    yield* gather(T, f, 'ready', 'drop')
    const c = centre(targets)
    f.actor.pose('fly', 20)
    battleSound.hop()
    T.camera.to(V(c.x + 2.6, 1.5, c.z + 7.4), V(c.x + 0.3, 1.6, c.z), 33, 5, -0.04)
    T.fx.dust(f.pos, 8)
    const over1 = V(c.x + 0.5, 3.6, c.z + 0.2)
    yield* move(f, over1, 0.42, 1.2, ease.out)
    f.actor.pose('dive', 26)
    yield* wait(0.16)
    yield* move(f, V(c.x + 0.5, 0, c.z + 0.3), 0.15, 0, ease.in3)
    battleSound.splash()
    T.camera.shake(0.25)
    T.fx.ring(f.pos, 4.2, 0.7)
    T.fx.ring(f.pos, 2.8, 0.6, { delay: 0.1 })
    T.fx.gush(f.pos, 3.2)
    targets.forEach((t, i) => T.fx.gush(t.pos, 2.3, 0.06 + i * 0.05))
    T.fx.spray('drop', f.pos.clone().setY(0.4), 26, { speed: 4, up: 5, gravity: 9, life: 0.9, size: 0.26 })
    yield* volley(T, ev.hits, 0.07, on)
    yield* wait(0.4)
    T.rest(4)
    yield* back(T, f)
  },
  *vague(T, f, [t], ev, on) {
    yield* gather(T, f, 'cast', 'drop')
    f.actor.pose('strike', 24)
    lookAtFoes(T, [t], 5)
    battleSound.splash()
    const w = makeWave(T.kit, 2.4, 1.25)
    T.scene.add(w)
    const from = f.pos.x - 0.8, to = t.pos.x - 1.6
    let done = false
    yield* over(0.75, k => {
      const q = ease.io(k)
      w.position.set(from + (to - from) * q, 0, f.pos.z + (t.pos.z - f.pos.z) * q)
      w.scale.set(1, Math.min(1, k * 5) * (k > 0.85 ? (1 - k) / 0.15 + 0.001 : 1), 1)
      if (Math.random() < 0.5) T.fx.spray('drop', w.position.clone().add(V(0, 1, 0)), 2, { speed: 1.6, up: 2, life: 0.5, size: 0.2 })
      if (!done && w.position.x < t.pos.x + 0.6) {
        done = true
        on.impact()
        ev.hits.forEach(h => strike(T, h, { size: 1.3 }))
        T.fx.gush(t.pos, 2.8)
      }
    })
    T.scene.remove(w)
    yield* wait(0.4)
  },
  *tisane(T, f, [t], ev, on) {
    yield* gather(T, f, 'cast', 'puff')
    const cup = makeCup(T.kit)
    cup.scale.setScalar(1.5)
    T.scene.add(cup)
    T.camera.to(V(t.pos.x - 1.4, 1.5, t.pos.z + 4.3), V(t.pos.x, 1.15, t.pos.z), 30, 6)
    yield* over(0.5, k => cup.position.set(f.pos.x + (t.pos.x - f.pos.x) * ease.io(k), 1.6 + Math.sin(k * Math.PI) * 1.1 + k * 0.6, f.pos.z + (t.pos.z - f.pos.z) * ease.io(k)))
    // elle se verse toute seule
    yield* over(0.3, k => { cup.rotation.z = k * 1.9 })
    T.fx.spray('drop', cup.position, 7, { speed: 0.3, up: 0.2, gravity: 6, life: 0.45, size: 0.17 })
    yield* wait(0.14)
    T.scene.remove(cup)
    healed(T, ev, on)
    yield* wait(0.75)
  },
  *rustine(T, f, [t], ev, on) {
    // la burette d'huile de l'ingénieur : elle vole jusqu'à la loutre, et verse
    yield* gather(T, f, 'cast', 'puff')
    const can = new THREE.Group()
    T.kit.add(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 16), T.kit.tone(0x8f8a83), can, [0, 0, 0])
    T.kit.add(new THREE.ConeGeometry(0.17, 0.14, 16), T.kit.tone(0x8f8a83), can, [0, 0.18, 0])
    T.kit.add(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 8), T.kit.tone(0x57534d), can, [0.18, 0.28, 0], [0, 0, -0.9])
    T.kit.add(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI), T.kit.tone(0x57534d), can, [-0.17, 0.05, 0], [0, 0, Math.PI / 2])
    can.scale.setScalar(1.5)
    T.scene.add(can)
    T.camera.to(V(t.pos.x - 1.4, 1.5, t.pos.z + 4.3), V(t.pos.x, 1.15, t.pos.z), 30, 6)
    yield* over(0.5, k => can.position.set(f.pos.x + (t.pos.x - f.pos.x) * ease.io(k), 1.6 + Math.sin(k * Math.PI) * 1.1 + k * 0.6, f.pos.z + (t.pos.z - f.pos.z) * ease.io(k)))
    yield* over(0.3, k => { can.rotation.z = -k * 1.2 })
    T.fx.spray('drop', can.position.clone().add(V(0.4, 0, 0)), 5, { speed: 0.2, up: 0.1, gravity: 6, life: 0.45, size: 0.14 })
    yield* wait(0.14)
    T.scene.remove(can)
    healed(T, ev, on)
    yield* wait(0.75)
  },
  *benediction(T, f, targets, ev, on) {
    yield* gather(T, f, 'cast', 'feather')
    const c = centre(targets)
    T.camera.to(V(c.x - 2.6, 2.4, c.z + 8), V(c.x, 1, c.z), 30, 6)
    targets.forEach((t, i) => T.fx.beam(t.pos, 1.1, 1.1, i * 0.1))
    T.fx.spray('feather', V(c.x, 4, c.z), 22, { speed: 1.6, up: 0.2, gravity: 1.4, life: 1.6, size: 0.26, spread: 1.8 })
    yield* wait(0.4)
    healed(T, ev, on)
    yield* wait(0.9)
  },
  *aureole(T, f, [t], ev, on) {
    yield* gather(T, f, 'cast', 'star')
    f.actor.pose('throw', 30)
    lookAtFoes(T, [t])
    // l'auréole file, se pose au-dessus de la cible, et la lumière tombe
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }))
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 40), T.kit.inkMat))
    halo.rotation.x = Math.PI / 2
    T.scene.add(halo)
    const from = chest(f).setY(2), to = V(t.pos.x, t.actor.height + 1.1, t.pos.z)
    battleSound.dash()
    yield* over(0.4, k => { halo.position.lerpVectors(from, to, ease.io(k)); halo.rotation.z = k * 16; halo.scale.setScalar(1 + k * 0.8) })
    yield* wait(0.12)
    T.fx.beam(t.pos, 1.5, 0.9)
    T.screen({ type: 'flash' })
    battleSound.magic()
    on.impact()
    ev.hits.forEach(h => strike(T, h, { size: 1.4 }))
    T.fx.ring(feet(t), 2.2, 0.6)
    yield* over(0.4, k => halo.scale.setScalar(1.8 * (1 - k) + 0.001))
    T.scene.remove(halo)
    yield* wait(0.2)
  },
  *berceuse(T, f, targets, ev, on) {
    yield* gather(T, f, 'sing', 'note')
    lookAtFoes(T, targets, 4)
    const c = centre(targets), dir = c.clone().sub(f.pos).setY(0)
    for (let i = 0; i < 5; i++) {
      battleSound.note(i)
      T.fx.ring(chest(f).lerp(c, 0.12 + i * 0.2).setY(0.1), 1.4 + i * 0.3, 0.7)
      T.fx.spray('note', chest(f), 5, { speed: 0.6, up: 0.9, gravity: 0, life: 1.0, size: 0.4, spin: 0.6, dir: dir.clone().multiplyScalar(1.15) })
      yield* wait(0.13)
    }
    yield* wait(0.2)
    targets.forEach(t => T.fx.spray('zzz', chest(t), 4, { speed: 0.4, up: 1.1, gravity: -0.3, life: 1.2, size: 0.34, spin: 0.3 }))
    yield* volley(T, ev.hits, 0.09, on)
    blessed(T, ev, on)
    yield* wait(0.6)
  },

  // ——— les coups des ennemis
  *pique(T, f, [t], ev, on) {
    f.busy = true
    f.actor.pose('fly', 14)
    T.camera.to(V(f.pos.x + 2, 1.1, f.pos.z + 5), V(f.pos.x, 1.8, f.pos.z), 32, 6, 0.06)
    battleSound.cry()
    yield* move(f, V(f.pos.x + 1.2, 4.2, f.pos.z), 0.5, 0, ease.out)
    f.actor.pose('dive', 30)
    f.yaw = Math.PI / 2
    T.camera.to(V(t.pos.x - 1.6, 1.0, t.pos.z + 4.6), V(t.pos.x - 0.3, 1.2, t.pos.z), 30, 10, 0.08)
    yield* wait(0.14)
    T.screen({ type: 'lines', ms: 300, foe: true })
    battleSound.dash()
    T.fx.streaks(f.pos.clone(), chest(t), 9)
    yield* move(f, V(t.pos.x - 0.4, 0.5, t.pos.z + 0.2), 0.19, 0, ease.in)
    T.fx.slash(chest(t).add(V(0, 0.1, 0.5)), 2.2, 0.9, true)
    yield* volley(T, ev.hits, 0.1, on, { size: 1.3 })
    T.fx.spray('feather', chest(t), 9, { speed: 2, up: 2.6, gravity: 2.5, life: 1 })
    yield* wait(0.3)
    T.rest(5)
    yield* back(T, f)
  },
  *claquement(T, f, targets, ev, on) {
    f.busy = true
    f.actor.pose('cast', 12)
    T.camera.to(V(f.pos.x + 1.8, 1.0, f.pos.z + 4.4), V(f.pos.x, 0.7, f.pos.z), 30, 7, 0.04)
    yield* wait(0.45)
    f.actor.pose('strike', 40)
    battleSound.snap()
    T.camera.shake(0.2)
    for (let i = 0; i < 3; i++) T.fx.ring(feet(f), 3 + i * 2.4, 0.5 + i * 0.12, { delay: i * 0.08 })
    T.fx.spray('shard', chest(f), 14, { speed: 4, up: 2.5, life: 0.6, size: 0.3 })
    lookAtFoes(T, targets, 6)
    yield* wait(0.28)
    targets.forEach(t => T.fx.dust(t.pos, 5))
    yield* volley(T, ev.hits, 0.06, on)
    yield* wait(0.4)
  },
  *chipe(T, f, [t], ev, on) {
    yield* melee(T, f, t, ev.hits, on)
    T.fx.spray('pebble', chest(f), 8, { speed: 1.2, up: 2.6, life: 0.8, size: 0.24 })
    battleSound.coins()
    yield* wait(0.2)
  },
  *tempete(T, f, targets, ev, on) {
    f.busy = true
    f.actor.pose('cast', 12)
    T.camera.to(V(f.pos.x + 3.4, 1.3, f.pos.z + 7), V(f.pos.x + 0.6, 1.8, f.pos.z), 33, 6, 0.05)
    battleSound.cry()
    yield* wait(0.4)
    battleSound.wind()
    lookAtFoes(T, targets, 3)
    const dir = centre(targets).sub(f.pos).setY(0.3).multiplyScalar(1.3)
    for (let i = 0; i < 6; i++) {
      T.fx.spray('feather', chest(f).add(V(0.6, 0.3, 0)), 9, { speed: 2, up: 1.4, gravity: 0.6, life: 1, size: 0.42, spread: 1, dir })
      T.fx.streaks(chest(f), chest(targets[i % targets.length]), 4)
      T.camera.shake(0.06)
      yield* wait(0.1)
    }
    yield* volley(T, ev.hits, 0.09, on)
    yield* wait(0.4)
  },
  *vol(T, f, _targets, ev, on) {
    f.busy = true
    f.actor.pose('fly', 14)
    battleSound.cry()
    T.camera.to(V(0.6, 2.2, 9.6), V(0.4, 1.3, 0), 33, 5)
    yield* move(f, V(f.pos.x + 1, 2.4, f.pos.z), 0.4, 0, ease.out)
    f.actor.pose('dive', 24)
    f.yaw = Math.PI / 2
    T.screen({ type: 'lines', ms: 600, foe: true })
    battleSound.dash()
    // il rase toute l'équipe d'un bord à l'autre
    const from = f.pos.clone(), end = V(9, 2.2, 1.6)
    let k0 = 0
    on.impact()
    yield* over(0.6, k => {
      f.pos.lerpVectors(from, end, k)
      f.pos.y = 2.4 - Math.sin(k * Math.PI) * 1.9
      while (k0 < ev.hits.length && f.pos.x > (T.fighters.get(ev.hits[k0].key)?.pos.x ?? 0) - 0.3) strike(T, ev.hits[k0++])
    })
    while (k0 < ev.hits.length) strike(T, ev.hits[k0++])
    battleSound.coins()
    f.pos.set(-9, 3, f.home.z)
    yield* wait(0.2)
    T.rest(4)
    f.actor.pose('idle', 10)
    yield* move(f, f.home.clone(), 0.6, 0, ease.out)
    f.busy = false
  },
  *ralliement(T, f, targets, ev, on) {
    f.busy = true
    f.actor.pose('cast', 14)
    T.camera.to(V(f.pos.x + 2, 1.3, f.pos.z + 5), V(f.pos.x, 1.2, f.pos.z), 32, 7, 0.05)
    battleSound.cry()
    for (let i = 0; i < 3; i++) { T.fx.ring(chest(f), 1.2 + i * 0.7, 0.5, { flat: false, delay: i * 0.1 }); yield* wait(0.1) }
    lookAtFoes(T, targets, 4)
    yield* wait(0.2)
    blessed(T, ev, on)
    yield* wait(0.6)
  },
  *carapace(T, f, _targets, ev, on) {
    f.busy = true
    f.actor.pose('tired', 14)
    T.camera.to(V(f.pos.x + 1.8, 1.0, f.pos.z + 4.4), V(f.pos.x, 0.7, f.pos.z), 30, 7, 0.04)
    battleSound.guard()
    T.fx.ring(feet(f), 1.6, 0.5)
    yield* wait(0.25)
    T.fx.burst(chest(f), 0.9)
    blessed(T, ev, on)
    yield* wait(0.6)
  },
  *poudre(T, f, targets, ev, on) {
    f.busy = true
    f.actor.pose('windup', 16)
    T.camera.to(V(f.pos.x + 1.8, 1.1, f.pos.z + 4.6), V(f.pos.x, 0.9, f.pos.z), 30, 7, 0.04)
    yield* wait(0.35)
    f.actor.pose('strike', 36)
    battleSound.poof()
    const dir = centre(targets).sub(f.pos).setY(0).multiplyScalar(1.1)
    T.fx.spray('puff', chest(f).add(V(0.4, 0.2, 0)), 18, { speed: 1.2, up: 0.8, gravity: 0.2, life: 0.9, size: 0.5, spin: 1, dir })
    lookAtFoes(T, targets, 5)
    yield* wait(0.4)
    targets.forEach(t => T.fx.spray('puff', chest(t), 4, { speed: 0.8, up: 0.6, gravity: 0, life: 0.8, size: 0.55 }))
    yield* volley(T, ev.hits, 0.06, on)
    blessed(T, ev, on)
    yield* wait(0.5)
  },

  // ——— le Grand Percepteur
  *tampon(T, f, [t], ev, on) {
    yield* melee(T, f, t, ev.hits, on, { heavy: true })
  },
  *demeure(T, f, [t], ev, on) {
    f.busy = true
    f.actor.pose('charge', 12)
    T.camera.to(V(f.pos.x + 2.6, 2.4, f.pos.z + 5.4), V(f.pos.x, 2.6, f.pos.z), 32, 7, 0.05)
    battleSound.magic()
    T.fx.spray('paper', chest(f).setY(3), 8, { speed: 1, up: 1.4, gravity: 0, life: 0.8, size: 0.34, spread: 0.6 })
    yield* wait(0.45)
    f.actor.pose('throw', 34)
    lookAtFoes(T, [t], 6)
    battleSound.dash()
    // une lettre recommandée, qui tournoie jusqu'à sa cible
    const letter = new THREE.Group()
    T.kit.add(new THREE.BoxGeometry(0.7, 0.45, 0.03), T.kit.tone(0xfaf7f0), letter, [0, 0, 0])
    T.kit.add(new THREE.BoxGeometry(0.16, 0.16, 0.05), T.kit.tone(0x3a3935), letter, [0.2, 0.08, 0.01], null, null, false)
    yield* lob(T, letter, chest(f).setY(2.6), chest(t), 0.36, 0.9, 22)
    T.fx.slash(chest(t).add(V(0, 0.1, 0.5)), 1.8, 0.7, true)
    yield* volley(T, ev.hits, 0.1, on, { size: 1.2 })
    T.fx.label(V(t.pos.x, t.actor.height + 0.7, t.pos.z + 0.3), tr('EN DEMEURE'), { size: 0.75, light: true, drift: 0 })
    blessed(T, ev, on)
    yield* wait(0.6)
  },
  *penalite(T, f, targets, ev, on) {
    f.busy = true
    f.actor.pose('cast', 12)
    T.camera.to(V(f.pos.x + 3.6, 1.4, f.pos.z + 7), V(f.pos.x + 0.6, 2.6, f.pos.z), 36, 6, 0.06)
    battleSound.wind()
    yield* wait(0.4)
    lookAtFoes(T, targets, 3)
    const c = centre(targets)
    for (let i = 0; i < 6; i++) {
      T.fx.spray('paper', V(c.x, 4.4, c.z), 10, { speed: 1.4, up: -2, gravity: 6, life: 1.1, size: 0.42, spread: 1.8, spin: 8 })
      T.camera.shake(0.04)
      yield* wait(0.09)
    }
    yield* volley(T, ev.hits, 0.08, on)
    blessed(T, ev, on)
    yield* wait(0.5)
  },
  *saisie(T, f, targets, ev, on) {
    f.busy = true
    f.actor.pose('throw', 14)
    T.camera.to(V(0.4, 2.2, 11), V(0, 1.6, 0), 34, 5, 0.03)
    battleSound.wind()
    T.screen({ type: 'lines', ms: 900, foe: true })
    // tout ce qui brille file vers sa serviette
    const mouth = chest(f).setY(1.6)
    for (let i = 0; i < 5; i++) {
      targets.forEach(t => T.fx.spray('pebble', chest(t), 2, { speed: 0.6, up: 0.8, gravity: -0.4, life: 0.7, size: 0.26, dir: mouth.clone().sub(chest(t)).multiplyScalar(1.3) }))
      T.fx.ring(mouth, 1.6 - i * 0.2, 0.3, { flat: false })
      yield* wait(0.11)
    }
    battleSound.coins()
    f.actor.pose('defend', 20)
    yield* volley(T, ev.hits, 0.07, on)
    yield* wait(0.5)
  },
  *avis(T, f, targets, ev, on) {
    f.busy = true
    T.field.mood(1)
    const c = centre(targets)
    f.actor.pose('cast', 12)
    T.camera.cut(V(f.pos.x + 3.2, 0.6, f.pos.z + 6), V(f.pos.x, 3, f.pos.z), 42, 0.1)
    battleSound.rumble()
    T.fx.spray('paper', chest(f), 24, { speed: 3, up: 4, gravity: 0.5, life: 1.2, size: 0.5 })
    yield* wait(0.6)
    // un tampon grand comme une maison, vu de dessous
    const stamp = makeStamp(T.kit)
    stamp.scale.setScalar(6.5)
    T.scene.add(stamp)
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }))
    shade.rotation.x = -Math.PI / 2
    shade.position.set(c.x, 0.05, c.z)
    T.scene.add(shade)
    T.camera.cut(V(c.x - 2.2, 0.5, c.z + 7), V(c.x, 4, c.z - 1), 54, -0.1)
    yield* over(0.7, k => {
      stamp.position.set(c.x, 12 - ease.out(k) * 5, c.z)
      stamp.rotation.y = (1 - k) * 0.5
      shade.scale.set(2 + k * 2.6, 1.4 + k * 1.7, 1)
      T.camera.shake(0.03 + k * 0.07)
    })
    T.screen({ type: 'lines', ms: 400, foe: true })
    battleSound.dash()
    yield* over(0.2, k => { stamp.position.y = 7 - ease.in3(k) * 6.6 })
    T.camera.cut(V(-1.6, 2.2, 10.4), V(c.x - 0.7, 1.5, c.z), 36, 0.05)
    T.screen({ type: 'invert' })
    battleSound.boom()
    T.camera.shake(0.6)
    T.stop(0.2)
    for (let i = 0; i < 5; i++) T.fx.ring(c, 3 + i * 1.8, 0.8, { light: i % 2 === 0, delay: i * 0.06 })
    T.fx.dust(c, 22)
    T.fx.spray('paper', V(c.x, 1, c.z), 30, { speed: 4, up: 5, gravity: 3, life: 1.6, size: 0.45 })
    yield* volley(T, ev.hits, 0.07, on, { size: 1.3 })
    T.scene.remove(shade)
    // l'empreinte reste sur le sable
    const map = imprintTexture()
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.9), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
    mark.rotation.x = -Math.PI / 2
    mark.position.set(c.x, 0.04, c.z)
    T.fx.show(mark, 9, k => { mark.material.opacity = k < 0.8 ? 0.85 : (1 - k) * 4.2 }, () => { map.dispose(); mark.material.dispose(); mark.geometry.dispose() })
    battleSound.coins()
    yield* over(0.5, k => { stamp.position.y = 0.4 + ease.in(k) * 13 })
    T.scene.remove(stamp)
    T.field.mood(0)
    yield* wait(0.2)
  },

  // ——— les soutiens
  *cri(T, f, targets, ev, on) {
    yield* gather(T, f, 'victory', 'star')
    battleSound.fanfare()
    T.camera.to(V(1.2, 1.8, 8.4), V(2.6, 1, -0.2), 32, 6)
    T.fx.ring(feet(f), 4, 0.7)
    T.fx.ring(feet(f), 5.5, 0.8, { delay: 0.12 })
    targets.forEach(t => { if (t !== f) t.actor.pose('ready', 16) })
    yield* wait(0.25)
    blessed(T, ev, on)
    yield* wait(0.8)
  },
  *reverence(T, f, _targets, ev, on) {
    f.busy = true
    f.actor.pose('tired', 9)
    T.camera.to(V(f.pos.x - 1.7, 1.2, f.pos.z + 3.8), V(f.pos.x, 1.0, f.pos.z), 28, 8, 0.04)
    battleSound.guard()
    yield* wait(0.5)
    f.actor.pose('defend', 18)
    T.fx.ring(feet(f), 1.4, 0.5)
    T.fx.ring(feet(f), 2.2, 0.6, { delay: 0.1 })
    blessed(T, ev, on)
    yield* wait(0.7)
  },
  *echarpe(T, f, [t], ev, on) {
    yield* gather(T, f, 'cast')
    T.camera.to(V(t.pos.x - 1.4, 1.4, t.pos.z + 4.3), V(t.pos.x, 1.1, t.pos.z), 30, 6)
    // trois tours de laine
    const wool = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 8, 40), T.kit.tone(0xf3f0ea))
    wool.add(new THREE.Mesh(wool.geometry, T.kit.inkMat))
    wool.rotation.x = Math.PI / 2
    T.scene.add(wool)
    battleSound.heal()
    yield* over(0.6, k => {
      wool.position.set(t.pos.x, 0.3 + k * 0.9, t.pos.z)
      wool.rotation.z = k * 12
      wool.scale.setScalar(1.7 - k * 0.8)
    })
    T.scene.remove(wool)
    wool.geometry.dispose()
    blessed(T, ev, on)
    yield* wait(0.7)
  },

  *razzia(T, f, targets, ev, on) {
    f.busy = true
    T.field.mood(1)
    f.actor.pose('fly', 10)
    battleSound.cry()
    T.camera.cut(V(f.pos.x + 3.6, 0.6, f.pos.z + 7), V(f.pos.x, 2.6, f.pos.z), 42, 0.1)
    T.fx.dust(f.pos, 16)
    yield* move(f, V(f.pos.x + 2, 9, f.pos.z - 2), 0.6, 0, ease.in)
    // vu du sol : il n'est plus qu'un point, puis il tombe
    T.camera.cut(V(2.4, 0.4, 6.4), V(0.4, 4.6, -8), 46, -0.06)
    f.pos.set(-0.5, 8.5, -15)
    yield* wait(0.45)
    f.actor.pose('dive', 20)
    f.yaw = Math.PI / 2
    T.screen({ type: 'lines', ms: 800, foe: true })
    battleSound.wind()
    const c = centre(targets)
    yield* over(0.4, k => {
      f.pos.set(-0.5 + (c.x + 0.5) * ease.in(k), 8.5 - 8.5 * ease.in3(k), -15 + (c.z + 15) * ease.in(k))
      T.camera.shake(0.05 + k * 0.08)
    })
    T.screen({ type: 'invert' })
    battleSound.boom()
    T.camera.cut(V(-1.8, 1.5, 8.6), V(c.x - 0.6, 0.8, 0), 32, 0.05)
    T.camera.shake(0.5)
    T.stop(0.16)
    for (let i = 0; i < 4; i++) T.fx.ring(c, 3 + i * 2, 0.7, { light: i % 2 === 1, delay: i * 0.07 })
    T.fx.spray('feather', V(c.x, 1, c.z), 34, { speed: 4.5, up: 4.5, gravity: 3, life: 1.6, size: 0.4 })
    T.fx.dust(c, 18)
    yield* volley(T, ev.hits, 0.07, on, { size: 1.3 })
    battleSound.coins()
    yield* wait(0.5)
    T.field.mood(0)
    T.rest(3)
    f.actor.pose('idle', 10)
    yield* move(f, f.home.clone(), 0.7, 1.6)
    f.busy = false
  },
}

/** Les effets posés : flèches et mentions. */
const EFFECT: Record<string, [string, Bit]> = { force: [tr('FORCE'), 'up'], garde: [tr('PROTÉGÉ'), 'plus'], faiblesse: [tr('AFFAIBLI'), 'down'], cible: [tr('À MOI !'), 'star'] }
function blessed(T: Tools, ev: BattleEvent, on: Callbacks) {
  on.impact()
  const rank = new Map<string, number>()
  ev.effects?.forEach(({ key, buff }) => {
    const t = T.fighters.get(key)
    if (!t) return
    const n = rank.get(key) ?? 0
    rank.set(key, n + 1)
    const [text, bit] = EFFECT[buff]
    T.fx.spray(bit, chest(t), 6, { speed: 0.5, up: buff === 'faiblesse' ? -0.4 : 1.4, gravity: buff === 'faiblesse' ? 1 : -0.4, life: 0.9, size: 0.26, spin: 0, spread: 0.45 })
    T.fx.label(V(t.pos.x, t.actor.height + 0.15 + n * 0.45, t.pos.z + 0.3), text, { size: 0.62, light: true, drift: 0, delay: n * 0.12 })
  })
  if (ev.kind === 'buff') battleSound.success()
}

/** Les soins portent : anneaux, chiffres. */
function healed(T: Tools, ev: BattleEvent, on: Callbacks) {
  on.impact()
  battleSound.heal()
  ev.hits.forEach((h, i) => {
    const t = T.fighters.get(h.key)
    if (!t) return
    T.fx.heal(feet(t))
    T.fx.label(V(t.pos.x, t.actor.height + 0.1, t.pos.z + 0.3), `+${h.amount}`, { light: true, delay: i * 0.06, drift: 0 })
  })
}

// ——— les appels
const SUMMON: Record<string, (T: Tools, f: Fighter, targets: Fighter[], ev: BattleEvent, on: Callbacks) => Script> = {
  *leviathan(T, _f, targets, ev, on) {
    const L = makeLeviathan(T.kit, T.otters)
    L.root.position.set(-1.0, 0, -8.2)
    T.scene.add(L.root)
    L.coil(0, 0, T.clock)
    // l'eau bouillonne, puis il se dresse derrière l'arène
    T.camera.cut(V(1.2, 1.1, 8.2), V(-0.9, 1.6, -6), 40, -0.04)
    battleSound.rumble()
    for (let i = 0; i < 7; i++) {
      T.fx.ring(V(-1 + Math.sin(i * 3) * 1.4, 0, -7.6), 2.4, 0.8, { light: true })
      T.fx.gush(V(-1 + Math.sin(i * 2.3) * 2.2, 0, -7.4 + Math.cos(i) * 0.5), 2.4 + i * 0.3)
      T.camera.shake(0.05 + i * 0.015)
      yield* wait(0.11)
    }
    battleSound.roar()
    T.fx.spray('drop', V(-1, 1, -7.2), 34, { speed: 4, up: 8, gravity: 9, life: 1.4, size: 0.42 })
    yield* over(0.95, k => {
      L.coil(ease.out(k), 0, T.clock)
      T.camera.to(V(1.6 - k, 0.7, 7.4), V(-0.9, 2.2 + k * 2.4, -7), 44, 4, -0.07)
      if (Math.random() < 0.5) T.fx.gush(V(-1 + (Math.random() - 0.5) * 3, 0, -7.2), 2)
    })
    T.screen({ type: 'flash' })
    T.camera.shake(0.3)
    yield* over(0.75, () => L.coil(1, -0.08, T.clock))
    // il fond sur les ennemis, et la vague déferle de toute la largeur
    const w = makeWave(T.kit, 7.4, 2.6)
    w.position.set(6.5, 0, -1.6)
    T.scene.add(w)
    const c = centre(targets)
    T.camera.cut(V(1.6, 1.9, 11.4), V(-0.9, 2.3, -1.5), 40, 0.05)
    battleSound.splash()
    battleSound.boom()
    let hit = false
    yield* over(1.15, k => {
      L.coil(1, ease.in(clamp01(k * 1.6)), T.clock)
      const q = ease.io(k)
      w.position.x = 6.5 - q * 15
      w.scale.y = Math.min(1, k * 3.5)
      T.camera.shake(0.06)
      for (let i = 0; i < 2; i++) T.fx.spray('drop', V(w.position.x - 0.8, 2.2, -1.6 + (Math.random() - 0.5) * 6), 1, { speed: 2.4, up: 2.6, life: 0.8, size: 0.36 })
      if (!hit && w.position.x < c.x + 1.2) {
        hit = true
        T.screen({ type: 'invert' })
        T.stop(0.22)
        T.camera.shake(0.5)
        targets.forEach(t => T.fx.gush(t.pos, 3.6))
        on.impact()
        ev.hits.forEach(h => strike(T, h, { size: 1.5, quiet: true }))
      }
    })
    T.scene.remove(w)
    yield* over(0.6, k => L.coil(1 - ease.in(k), 1 - k, T.clock))
    T.scene.remove(L.root)
  },
  *chapeau(T, _f, targets, ev, on) {
    const hat = makePrototype(T.kit)
    const c = centre(targets)
    T.scene.add(hat)
    hat.position.set(c.x, 13, c.z)
    // contre-plongée : le ciel s'ouvre (en plein jour), l'ombre grandit
    T.field.mood(0)
    T.camera.cut(V(c.x + 2.6, 0.5, c.z + 7.5), V(c.x, 4.4, c.z - 1), 56, 0.1)
    battleSound.rumble()
    const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }))
    shade.rotation.x = -Math.PI / 2
    shade.position.set(c.x, 0.05, c.z)
    T.scene.add(shade)
    yield* over(0.9, k => {
      hat.position.y = 13 - ease.out(k) * 6.5
      hat.rotation.x = -0.35 * (1 - k)
      hat.rotation.y = k * 1.4
      shade.scale.setScalar(0.4 + k * 1.6)
      T.camera.shake(0.03 + k * 0.05)
    })
    T.screen({ type: 'lines', ms: 500, foe: false })
    battleSound.dash()
    yield* over(0.24, k => { hat.position.y = 6.5 * (1 - ease.in3(k)); shade.scale.setScalar(2 + k) })
    T.camera.cut(V(2.2, 2.4, 11.6), V(c.x + 0.9, 1.5, c.z), 34, -0.05)
    T.screen({ type: 'invert' })
    battleSound.boom()
    T.camera.shake(0.6)
    T.stop(0.24)
    for (let i = 0; i < 5; i++) T.fx.ring(c, 3 + i * 1.8, 0.8, { light: i % 2 === 0, delay: i * 0.06 })
    T.fx.dust(c, 24)
    T.fx.spray('shard', V(c.x, 0.4, c.z), 26, { speed: 6, up: 4, life: 0.8, size: 0.42 })
    on.impact()
    ev.hits.forEach(h => strike(T, h, { size: 1.5, quiet: true }))
    yield* wait(0.5)
    // la petite hélice se met à tourner : elle repart, très lentement
    battleSound.success()
    T.fx.spray('star', V(c.x, 1.4, c.z), 14, { speed: 3, up: 4, life: 1.1, size: 0.34 })
    yield* over(0.7, k => { hat.position.y = ease.in(k) * 14; hat.rotation.z = k * 0.5 })
    T.scene.remove(hat, shade)
  },
  *pelote(T, f, targets, ev, on) {
    const R = 1.75, ball = makeYarnBall(T.kit, R)
    T.scene.add(ball)
    const c = centre(targets)
    // elle tombe derrière l'équipe, rebondit, et roule sur tout
    T.camera.cut(V(1.5, 1.3, 9.8), V(4.2, 2, -0.5), 38, -0.05)
    const start = V(8.2, R, 0.2)
    battleSound.rumble()
    yield* over(0.4, k => ball.position.set(start.x, R + 9 * (1 - ease.in(k)), start.z))
    battleSound.boom()
    T.camera.shake(0.35)
    T.fx.dust(start, 14)
    T.fx.ring(start, 4, 0.7, { light: true })
    yield* over(0.4, k => { ball.position.y = R + Math.sin(k * Math.PI) * 1.1; ball.rotation.z = k * 0.6 })
    const trail: THREE.Vector3[] = []
    T.camera.to(V(0.6, 2.4, 11), V(-0.4, 1.1, 0), 34, 3, 0.04)
    battleSound.roar()
    let next = 0
    on.impact()
    yield* over(1.1, k => {
      const x = start.x - ease.in(k) * 15.5
      ball.position.set(x, R + Math.abs(Math.sin(k * 9)) * 0.25, start.z + Math.sin(k * 5) * 0.8 + c.z * 0.4)
      ball.rotation.z += 0.16
      T.camera.shake(0.05 + k * 0.06)
      trail.push(V(x + R, 0.07, ball.position.z))
      if (Math.random() < 0.6) T.fx.dust(V(x + R, 0, ball.position.z), 2)
      const order = [...ev.hits].sort((a, b) => (T.fighters.get(b.key)?.pos.x ?? 0) - (T.fighters.get(a.key)?.pos.x ?? 0))
      while (next < order.length && x < (T.fighters.get(order[next].key)?.pos.x ?? 0) + 0.8) {
        if (!next) { T.screen({ type: 'invert' }); T.stop(0.18) }
        strike(T, order[next++], { size: 1.5 })
      }
    })
    T.scene.remove(ball)
    // le fil reste un instant, puis se change en chaleur pour l'équipe
    if (trail.length > 3) {
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trail), 60, 0.06, 6), T.kit.tone(0xf3f0ea))
      tube.add(new THREE.Mesh(tube.geometry, T.kit.inkMat))
      T.fx.show(tube, 1.4, k => { tube.scale.y = 1; tube.position.y = k > 0.6 ? -(k - 0.6) : 0 }, () => tube.geometry.dispose())
    }
    yield* wait(0.25)
    yield* healsAfter(T, f, ev)
  },
  *archiloutre(T, f, targets, ev, on) {
    const A = makeArchotter(T.kit, T.otters)
    A.root.position.set(0.4, 13, -6.4)
    T.scene.add(A.root)
    T.camera.cut(V(0.2, 0.9, 10), V(0.4, 3.6, -5), 42, 0.03)
    battleSound.choir()
    for (let i = 0; i < 7; i++) T.fx.beam(V(-4.4 + i * 1.6, 0, -9 + (i % 2) * 0.4), 0.8 + (i % 3) * 0.5, 2.6, i * 0.12)
    T.fx.spray('feather', V(0.4, 8, -4), 40, { speed: 2.4, up: 0.4, gravity: 1.3, life: 3, size: 0.4, spread: 4 })
    yield* over(1.3, k => {
      A.root.position.y = 13 - ease.out(k) * 9.2
      A.tick(T.clock, ease.io(clamp01(k * 1.4 - 0.4)))
      T.camera.to(V(0.2 + k * 0.5, 0.8, 9 - k * 1.6), V(0.4, 3.6, -5), 42, 4, -0.03)
    })
    T.fx.ring(V(0.4, 4.4, -5.5), 7, 0.9, { light: true, flat: false })
    yield* over(0.5, () => A.tick(T.clock, 1))
    T.screen({ type: 'flash' })
    // la lumière tombe sur chacun
    T.camera.cut(V(1.6, 2.7, 11.2), V(-0.6, 2, -1.4), 36, -0.03)
    on.impact()
    const beams = (function* (): Script {
      for (const t of targets) {
        T.fx.beam(t.pos, 2, 1.1)
        T.fx.ring(feet(t), 2.6, 0.7, { light: true })
        battleSound.magic()
        const h = ev.hits.find(x => x.key === t.key)
        yield* wait(0.1)
        if (h) { T.screen({ type: 'invert' }); strike(T, h, { size: 1.5 }) }
        yield* wait(0.16)
      }
    })()
    yield* all(beams, over(0.9, () => A.tick(T.clock, 1)))
    yield* all(healsAfter(T, f, ev), over(0.9, k => { A.tick(T.clock, 1 - k); A.root.position.y = 3.8 + ease.in(k) * 10 }))
    T.scene.remove(A.root)
  },
}
/** Après certains appels, l'équipe est soignée (et relevée). */
function* healsAfter(T: Tools, _f: Fighter, ev: BattleEvent): Script {
  if (!ev.heals) return
  T.camera.to(V(0.9, 2.2, 8.6), V(3, 0.9, -0.2), 32, 5)
  yield* wait(0.2)
  battleSound.heal()
  ev.heals.forEach((h, i) => {
    const t = T.fighters.get(h.key)
    if (!t) return
    t.unit = { ...t.unit, hp: Math.max(1, t.unit.hp) }
    T.fx.heal(feet(t))
    if (h.amount) T.fx.label(V(t.pos.x, t.actor.height + 0.1, t.pos.z + 0.3), h.revived ? tr('DEBOUT !') : `+${h.amount}`, { light: true, delay: i * 0.08, drift: 0 })
    if (h.revived) T.fx.beam(t.pos, 1.2, 0.9)
  })
  yield* wait(0.8)
}

export const direct = {
  /** L'ouverture : un long mouvement sur l'arène, chacun entre en scène. */
  *intro(T: Tools, ready: () => void): Script {
    const list = [...T.fighters.values()]
    const boss = list.find(f => isBoss(f.unit.model))
    T.screen({ type: 'bars', on: true })
    list.forEach(f => { f.busy = true; f.actor.pose(f.side === 'hero' ? 'run' : 'ready', 30) })
    list.filter(f => f.side === 'hero').forEach(f => f.pos.set(f.home.x + 5, 0, f.home.z))
    list.filter(f => f.side === 'enemy').forEach(f => f.pos.set(f.home.x - 1.5, 7, f.home.z - 1))
    T.camera.cut(V(-3.5, 5.2, 4.5), V(1, 3.4, -9), 40, -0.04)
    T.camera.to(V(2.4, 2.4, 8.2), V(1.6, 0.7, 0), 34, 1.6)
    T.field.cheer(1)
    yield* wait(0.75)
    battleSound.dash()
    yield* all(...list.filter(f => f.side === 'hero').map((f, i) => (function* (): Script {
      yield* wait(i * 0.07)
      f.yaw = -Math.PI / 2
      yield* move(f, f.home.clone(), 0.5, 0, ease.out)
      T.fx.dust(f.pos, 5, V(-1, 0, 0))
      f.actor.pose('ready', 16)
    })()))
    T.camera.to(V(0.4, 1.7, 8.4), V(-2.2, 1.1, -0.4), 33, 4, 0.04)
    yield* all(...list.filter(f => f.side === 'enemy').map((f, i) => (function* (): Script {
      yield* wait(0.1 + i * 0.1)
      f.actor.pose(isGull(f) ? 'dive' : 'windup', 20)
      yield* move(f, f.home.clone(), 0.28, 0, ease.in)
      f.actor.pose('idle', 14)
      T.fx.ring(feet(f), f === boss ? 4.5 : 1.6, 0.5)
      T.fx.dust(f.pos, f === boss ? 20 : 8)
      T.camera.shake(f === boss ? 0.4 : 0.1)
      if (f === boss) battleSound.boom()
      else battleSound.hit(0)
    })()))
    if (boss) {
      // l'entrée du chef : gros plan, cri
      T.camera.to(V(boss.pos.x + 3.6, 0.7, boss.pos.z + 6), V(boss.pos.x, boss.actor.height * 0.62, boss.pos.z), 36, 6, 0.08)
      boss.actor.pose('cast', 12)
      battleSound.cry()
      T.camera.shake(0.15)
      if (boss.unit.model === 'heron') T.fx.spray('paper', chest(boss), 24, { speed: 3, up: 4, gravity: 2, life: 1.5, size: 0.45 })
      yield* wait(0.9)
    } else yield* wait(0.35)
    list.forEach(f => { f.busy = false })
    T.wide(2.6)
    T.screen({ type: 'bars', on: false })
    yield* wait(0.45)
    ready()
  },

  /** Joue un coup du combat. */
  *play(T: Tools, ev: BattleEvent, on: Callbacks): Script {
    const f = T.fighters.get(ev.actor)
    const targets = [...new Set([...ev.hits, ...(ev.hits.length ? [] : ev.effects ?? [])].map(h => h.key))].map(k => T.fighters.get(k)).filter((x): x is Fighter => !!x)
    if (!f) { on.impact(); on.done(); return }
    tally.clear()
    if (f.side === 'hero' && ev.kind !== 'heal') ev.hits.forEach(h => {
      const of = ev.hits.filter(x => x.key === h.key).length
      if (of > 1) tally.set(h.key, { sum: 0, done: 0, of })
    })
    T.screen({ type: 'bars', on: true })
    let impacted = false
    const once: Callbacks = { impact: () => { if (!impacted) { impacted = true; on.impact() } }, done: on.done }
    const body = (function* (): Script {
      if (ev.kind === 'defend') {
        f.busy = true
        f.actor.pose('defend', 18)
        T.fx.ring(feet(f), 1.2, 0.4)
        battleSound.guard()
        T.camera.to(V(f.pos.x - 1.4, 1.2, f.pos.z + 5), V(f.pos.x, 0.9, f.pos.z), 30, 6)
        yield* wait(0.55)
        f.unit = { ...f.unit, defending: true }
      } else if (ev.kind === 'charge') {
        f.busy = true
        f.actor.pose('charge', 10)
        T.camera.to(V(f.pos.x + 3, 1.0, f.pos.z + 7), V(f.pos.x + 0.4, 1.95, f.pos.z), 34, 6, 0.08)
        battleSound.rumble()
        for (let i = 0; i < 6; i++) {
          T.fx.ring(feet(f), 3 - i * 0.35, 0.4)
          T.fx.spray('shard', chest(f), 5, { speed: 2.6, up: 3, life: 0.5, size: 0.3 })
          T.camera.shake(0.05)
          yield* wait(0.13)
        }
        T.fx.label(V(f.pos.x + 0.4, f.actor.hitY + 0.2, f.pos.z + 1), tr('IL PREND SON ÉLAN'), { size: 0.7, light: true, drift: 0 })
        f.unit = { ...f.unit, charging: true }
        yield* wait(0.5)
      } else if (ev.kind === 'phase') {
        f.busy = true
        T.field.mood(0.85)
        f.actor.pose('hurt', 20)
        T.camera.to(V(f.pos.x + 3, 1.2, f.pos.z + 6), V(f.pos.x, 2.4, f.pos.z), 34, 6, 0.08)
        battleSound.rumble()
        for (let i = 0; i < 5; i++) {
          T.fx.ring(feet(f), 4 - i * 0.5, 0.4)
          T.fx.spray('paper', chest(f), 6, { speed: 2.4, up: 3, gravity: 2, life: 0.9, size: 0.4 })
          T.camera.shake(0.07)
          yield* wait(0.13)
        }
        T.screen({ type: 'cutin', key: ev.actor, title: ev.phase!.name, quote: ev.phase!.quote })
        yield* wait(2.15)
        T.screen({ type: 'invert' })
        T.stop(0.12)
        T.camera.cut(V(f.pos.x + 3.4, 0.8, f.pos.z + 7), V(f.pos.x, 2.6, f.pos.z), 40, 0.06)
        f.unit = { ...f.unit, phase: f.unit.phase + 1, broken: false, charging: false }
        f.actor.form?.(f.unit.phase)
        f.actor.pose('cast', 20)
        battleSound.cry()
        battleSound.boom()
        T.camera.shake(0.4)
        T.fx.burst(chest(f), 3)
        for (let i = 0; i < 4; i++) T.fx.ring(feet(f), 3 + i * 1.6, 0.7, { light: i % 2 === 0, delay: i * 0.07 })
        T.fx.spray('paper', chest(f), 34, { speed: 4.5, up: 5, gravity: 3, life: 1.6, size: 0.5 })
        yield* wait(0.9)
        T.field.mood(0)
      } else if (ev.kind === 'summon') {
        f.busy = true
        T.field.mood(1)
        f.actor.pose('cast', 10)
        f.yaw = f.homeYaw + 0.4
        T.camera.to(V(f.pos.x - 1.7, 0.7, f.pos.z + 3.4), V(f.pos.x, 1.25, f.pos.z), 32, 7, 0.08)
        T.fx.ring(feet(f), 2.4, 0.8, { light: true })
        T.fx.ring(feet(f), 3.4, 0.9, { light: true, delay: 0.2 })
        T.fx.spray('star', chest(f), 14, { speed: 1, up: 2.6, gravity: -0.5, life: 1, size: 0.24, spread: 0.6 })
        battleSound.charge()
        yield* wait(0.6)
        T.screen({ type: 'cutin', key: ev.actor })
        yield* wait(2.15)
        T.field.cheer(1)
        yield* SUMMON[ev.move ?? 'leviathan'](T, f, targets, ev, once)
        T.field.mood(0)
      } else {
        if (ev.ultimate) {
          T.field.mood(0.8)
          f.busy = true
          f.unit = { ...f.unit, charging: false }
          f.actor.pose('cast', 10)
          yield* wait(0.3)
          T.screen({ type: 'cutin', key: ev.actor })
          yield* wait(2.15)
        }
        const m = ev.move ? MOVES[ev.move] : undefined
        if (m) yield* m(T, f, targets, ev, once)
        else if (targets[0]) yield* melee(T, f, targets[0], ev.hits, once)
      }
    })()
    yield* all(body, (function* (): Script { while (recover.size) { release(T); yield } })())
    release(T, true)
    once.impact()
    f.busy = false
    T.slow(1)
    T.screen({ type: 'bars', on: false })
    T.rest(4)
    yield* wait(0.12)
    on.done()
  },

  *victory(T: Tools): Script {
    release(T, true)
    T.field.cheer(1)
    battleSound.fanfare()
    const heroes = [...T.fighters.values()].filter(f => f.side === 'hero')
    const c = centre(heroes)
    for (let t = 0; t < 600;) {
      const dt: number = yield
      t += dt
      T.camera.to(V(c.x - 2.2 + Math.sin(t * 0.35) * 1.6, 1.2, c.z + 7.4), V(c.x - 0.4, 1.35, c.z), 31, 2.2, 0.02)
      T.field.cheer(0.55)
      if (Math.random() < dt * 3) T.fx.spray('star', V(c.x + (Math.random() - 0.5) * 4, 3.4, c.z), 2, { speed: 1, up: 0.5, gravity: 2, life: 1.4, size: 0.24 })
    }
  },
  *defeat(T: Tools): Script {
    release(T, true)
    T.field.mood(0.75)
    const c = centre([...T.fighters.values()].filter(f => f.side === 'hero'))
    T.camera.to(V(c.x - 1.5, 4.6, c.z + 7), V(c.x - 0.6, 0.3, c.z), 30, 0.9, -0.05)
    yield* wait(1)
  },
}
