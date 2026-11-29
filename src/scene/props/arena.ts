import * as THREE from 'three'
import { makeHero, makeEnemy } from '../battle/models'
import { blend, GUARD, makeWeapon, RAISED, REST, setPose, STRUCK } from '../battle/weapons'
import { makeSlash } from '../battle/fx'
import { bake } from '../bake'
import { ARENA_AT } from '../layout'
import type { PropCtx, PropDef, StageUnit, StageView } from './types'

// ——— L'arène de sable, et la mise en scène des combats.
// Le panneau de combat publie l'état du combat (StageView) et le dernier coup (fx) ; ici, un
// petit « metteur en scène » joue chaque coup comme une courte scène :
//   la loutre dégaine son arme, fonce vers sa cible, frappe (traînée d'encre, éclat, chiffres,
//   secousse), puis revient et range son arme ; la caméra se rapproche et pivote pendant le coup.
// Les ennemis bondissent et griffent. Les soins font monter des anneaux. Tout reste à l'encre.

interface Fighter {
  unit: StageUnit
  /** position et animations (sauts, recul, chute) */
  root: THREE.Group
  head?: THREE.Object3D
  /** l'arme, accrochée à l'épaule (tournée vers l'adversaire), et sa traînée */
  weapon?: THREE.Object3D
  slash?: THREE.Mesh
  stars: THREE.Group
  marker: THREE.Object3D
  markerY: number
  /** hauteur du point d'impact (chiffres, éclats) */
  hitY: number
  home: THREE.Vector3
  ko: number
  /** recul quand il est touché (1 → 0) */
  recoil: number
}

// orientation : les loutres regardent vers les ennemis et un peu vers nous (et inversement)
const HERO_YAW = 2.21
const ENEMY_YAW = -0.64
/** durée d'une scène de coup (le panneau attend un peu plus longtemps) */
export const STRIKE_MS = 1150
/** moment de l'impact dans la scène (0 → 1) */
const IMPACT = 0.42

const wp = new THREE.Vector3(), wq = new THREE.Vector3(), mid = new THREE.Vector3()
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k) }

export const ARENA: Record<string, PropDef> = {
  arene: {
    cap: 1,
    build({ kit: { add, black, tone }, scene, spread, places }, _i, g) {
      const sand = tone(0xe9e4da)
      add(new THREE.CylinderGeometry(1.75, 1.85, 0.12, 40), sand, g, [0, 0.06, 0])
      // la corde, tendue entre huit piquets
      const posts = 8
      for (let k = 0; k < posts; k++) {
        const a = (k / posts) * Math.PI * 2
        add(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 6), tone(0x5f5b55), g, [Math.cos(a) * 1.7, 0.3, Math.sin(a) * 1.7])
      }
      const rope = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.016, 4, 64), black)
      rope.rotation.x = Math.PI / 2
      rope.position.y = 0.44
      g.add(rope)
      // traits dans le sable : la ligne de chaque camp
      ;[-0.55, 0.55].forEach(x => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, 1.9), black)
        line.position.set(x, 0.125, 0)
        g.add(line)
      })
      const stage = new THREE.Group()
      stage.position.y = 0.12
      g.add(stage)
      g.userData.stage = stage
      g.userData.fighters = new Map<string, Fighter>()
      g.position.set(ARENA_AT[0], 0, ARENA_AT[1])
      g.rotation.y = Math.PI / 4 // la ligne de combat est perpendiculaire à la caméra
      g.scale.setScalar(0.9)
      spread(g)
      places.arena = g
      return { obj: g, parent: scene, water: false }
    },
    animate(ctx, pr, t, dt) {
      const ud = pr.obj.userData
      const fighters = ud.fighters as Map<string, Fighter>
      syncFighters(ctx, ud.stage as THREE.Group, fighters)
      direct(ctx, fighters, ud, t, dt)
    },
  },
}

/** Joue le dernier coup publié par le panneau (et l'attente entre deux coups). */
function direct(ctx: PropCtx, fighters: Map<string, Fighter>, ud: Record<string, unknown>, t: number, dt: number) {
  const fx = ctx.state.battle.fx as StageView['fx']
  const fresh = !!fx && ud.fxId !== fx.id
  if (fx && fresh) { ud.fxId = fx.id; ud.fxAt = t; ud.impacted = false }
  const k = fx ? (t - (ud.fxAt as number)) / STRIKE_MS : 2
  const actor = fx ? fighters.get(fx.actor) : undefined
  const targets = fx ? fx.targets.map(key => fighters.get(key)).filter((f): f is Fighter => !!f) : []
  const playing = !!fx && k < 1 && !!actor

  // ——— la caméra : un plan rapproché pendant le coup, puis retour au plan large
  if (fresh && actor && fx) {
    actor.root.getWorldPosition(wp)
    const t0 = targets[0]
    const side = actor.unit.side === 'hero' ? -1 : 1
    if (fx.kind === 'hit' && t0) {
      mid.copy(wp).add(t0.root.getWorldPosition(wq)).multiplyScalar(0.5)
      mid.y = 0.35
      // on pivote un peu du côté de celui qui frappe ; un coup de zone élargit le plan
      ctx.camera.cinema(mid, targets.length > 1 ? 0.82 : 0.66, side * 0.22)
    } else ctx.camera.cinema(wp.setY(0.4), 0.74, side * 0.15)
  }
  if (fx && k >= 0.82 && ud.cineOff !== fx.id) { ud.cineOff = fx.id; ctx.camera.cinema(null) }

  // ——— l'impact : éclats, chiffres, mentions, secousse
  if (playing && fx && !ud.impacted && k >= IMPACT) {
    ud.impacted = true
    const broke = fx.hits.some(h => h.broke)
    if (fx.kind === 'hit') ctx.camera.shake(broke ? 0.14 : fx.hits.some(h => h.weak) ? 0.08 : 0.05)
    fx.hits.forEach((h, i) => {
      const f = fighters.get(h.key)
      if (!f) return
      const at = f.root.getWorldPosition(new THREE.Vector3())
      at.y += f.hitY
      const delay = i * 60
      if (fx.kind === 'heal') {
        ctx.battleFx.heal(f.root.getWorldPosition(new THREE.Vector3()), t + delay)
        ctx.battleFx.label(at, t, `+${h.amount}`, { delay, light: true })
        return
      }
      f.recoil = 1
      if (actor?.unit.side === 'enemy') ctx.battleFx.claws(at, t)
      ctx.battleFx.burst(at, t + delay, h.broke ? 1.25 : h.weak ? 0.95 : 0.7)
      ctx.battleFx.label(at, t, `${h.amount}`, { delay, size: h.weak ? 1.25 : 1 })
      if (h.weak) ctx.battleFx.label(at.clone().setY(at.y + 0.32), t, 'faiblesse !', { delay: delay + 120, size: 0.7, light: true })
      if (h.broke) ctx.battleFx.label(at.clone().setY(at.y + 0.6), t, 'SONNÉ !', { delay: delay + 220, size: 1.4 })
      if (h.ko) ctx.battleFx.label(at.clone().setY(at.y - 0.3), t, 'K.-O.', { delay: delay + 300, size: 0.8, light: true })
    })
  }

  for (const f of fighters.values()) {
    const p = f.root.position.copy(f.home)
    const isActor = playing && f === actor
    const alive = f.unit.hp > 0
    // respiration ; celui qui joue sautille un peu en attendant l'ordre
    p.y += Math.sin(t / 420 + f.home.z * 3) * 0.015
    if (f.unit.active && alive && !playing) p.y += Math.abs(Math.sin(t / 260)) * 0.05

    if (isActor && fx) {
      const t0 = targets[0]
      if (fx.kind === 'hit' && t0 && targets.length === 1) {
        // il fonce vers sa cible (s'arrête juste devant), frappe, puis revient
        wq.copy(t0.home).sub(f.home)
        const len = Math.max(0.001, wq.length())
        const reach = Math.max(0, len - 0.55) / len
        const go = k < IMPACT ? smooth(k / (IMPACT - 0.05)) : 1 - smooth((k - 0.62) / 0.33)
        p.addScaledVector(wq, reach * go)
        p.y += Math.sin(clamp01(k / IMPACT) * Math.PI) * 0.25
      } else if (fx.kind === 'hit') {
        // un coup de zone : un grand saut sur place
        p.y += Math.sin(clamp01(k / 0.6) * Math.PI) * 0.55
      } else if (fx.kind === 'heal') p.y += Math.sin(clamp01(k / 0.7) * Math.PI) * 0.18
    }
    // touché : il recule et tremble
    if (f.recoil > 0) {
      f.recoil = Math.max(0, f.recoil - dt * 2.6)
      const dir = f.unit.side === 'hero' ? -1 : 1
      p.x += dir * Math.sin(f.recoil * Math.PI) * 0.18 + Math.sin(t / 18) * 0.03 * f.recoil
    }

    // ——— l'arme : dans le dos au repos ; dégainée, levée, abattue, puis rangée
    if (f.weapon && f.slash) {
      let pose = REST, slash = 0
      if (isActor && fx?.kind === 'hit') {
        if (k < 0.22) pose = blend(REST, RAISED, smooth(k / 0.22))
        else if (k < IMPACT) pose = RAISED
        else if (k < 0.52) { const s = (k - IMPACT) / 0.1; pose = blend(RAISED, STRUCK, smooth(s)); slash = Math.sin(clamp01(s) * Math.PI * 0.5) }
        else if (k < 0.7) { pose = STRUCK; slash = 1 - (k - 0.52) / 0.18 }
        else pose = blend(STRUCK, REST, smooth((k - 0.7) / 0.25))
      } else if (isActor && fx?.kind === 'heal') {
        pose = k < 0.2 ? blend(REST, RAISED, smooth(k / 0.2)) : k < 0.7 ? RAISED : blend(RAISED, REST, smooth((k - 0.7) / 0.25))
      } else if (isActor && fx?.kind === 'defend') {
        pose = k < 0.2 ? blend(REST, GUARD, smooth(k / 0.2)) : k < 0.75 ? GUARD : blend(GUARD, REST, smooth((k - 0.75) / 0.25))
      }
      setPose(f.weapon, pose)
      ;(f.slash.material as THREE.MeshBasicMaterial).opacity = slash * 0.6
      f.slash.visible = slash > 0.01
    }

    // repère du joueur actif ; étoiles des sonnés ; chute des K.-O.
    f.marker.visible = f.unit.active && alive && !playing
    f.marker.position.y = f.markerY + Math.sin(t / 220) * 0.05
    f.stars.visible = f.unit.broken && alive
    f.stars.rotation.y = t / 300
    f.ko += ((alive ? 0 : 1) - f.ko) * Math.min(1, dt * 7)
    f.root.rotation.z = (f.unit.side === 'hero' ? 1 : -1) * f.ko * 1.3
    p.y -= f.ko * 0.15
    if (f.head && alive) {
      f.root.updateMatrixWorld(true)
      ctx.gaze(f.head)
    }
  }
}

/** Met les combattants de la scène en accord avec ceux du combat (arrivées et départs). */
function syncFighters(ctx: PropCtx, stage: THREE.Group, fighters: Map<string, Fighter>) {
  const units = ctx.state.battle.units
  const keys = new Set(units.map(u => u.key))
  for (const [key, f] of fighters) if (!keys.has(key)) { stage.remove(f.root); fighters.delete(key) }
  const heroes = units.filter(u => u.side === 'hero'), enemies = units.filter(u => u.side === 'enemy')
  units.forEach(u => {
    let f = fighters.get(u.key)
    if (!f) {
      const hero = u.side === 'hero'
      const made = hero ? makeHero(ctx.kit, ctx.otters, u.model) : { root: makeEnemy(ctx.kit, u.model), rig: undefined }
      const root = new THREE.Group()
      bake(ctx.kit, made.root, made.rig ? [made.rig.head] : [])
      root.add(made.root)
      made.root.rotation.y = hero ? HERO_YAW : ENEMY_YAW
      root.scale.setScalar(0.82) // un peu plus petits que dans la mare : l'arène est étroite
      // l'épaule : tournée vers les ennemis (+x de l'arène), l'arme accrochée dans le dos
      let weapon: THREE.Object3D | undefined, slash: THREE.Mesh | undefined
      if (hero) {
        const shoulder = new THREE.Group()
        shoulder.position.set(0, 0.78, 0)
        shoulder.rotation.y = Math.PI / 2 // +z de l'épaule = vers l'adversaire
        root.add(shoulder)
        weapon = makeWeapon(ctx.kit, u.model)
        bake(ctx.kit, weapon)
        setPose(weapon, REST)
        shoulder.add(weapon)
        slash = makeSlash(u.model === 'mere' ? 1.25 : 1.0)
        slash.visible = false
        shoulder.add(slash)
      }
      // repère du joueur actif : un petit triangle d'encre ; étoiles des sonnés
      const marker = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 3), ctx.kit.black)
      marker.rotation.x = Math.PI
      root.add(marker)
      const big = u.model === 'goeland'
      const stars = new THREE.Group()
      stars.position.y = big ? 2.2 : 1.15
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), ctx.kit.black)
        s.position.set(Math.cos(k * 2.1) * 0.22, 0, Math.sin(k * 2.1) * 0.22)
        stars.add(s)
      }
      root.add(stars)
      stage.add(root)
      f = {
        unit: u, root, head: made.rig?.head, weapon, slash, stars, marker,
        markerY: big ? 2.6 : 1.55, hitY: big ? 1.0 : 0.55, home: new THREE.Vector3(), ko: u.hp > 0 ? 0 : 1, recoil: 0,
      }
      fighters.set(u.key, f)
    }
    f.unit = u
    // chaque camp en diagonale, du fond vers l'avant : vus de biais, ils ne se cachent pas
    const list = u.side === 'hero' ? heroes : enemies
    const i = list.indexOf(u), n = list.length
    const k = n > 1 ? i / (n - 1) : 0.5
    f.home.set((u.side === 'hero' ? -1 : 1) * (0.75 + k * 0.55), 0, -1.0 + k * 1.9)
  })
}
