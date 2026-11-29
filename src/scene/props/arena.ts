import * as THREE from 'three'
import type { Kit } from '../kit'
import { ARENA_AT } from '../layout'
import { lookFor, MOM_LOOK, type OtterRig, type Otters } from '../otter'
import type { PropCtx, PropDef, StageUnit } from './types'

// ——— L'arène de sable : un cercle de sable cerné d'une corde, où l'équipe de loutres affronte
// les chapardeurs au tour par tour. Le panneau de combat publie l'état du combat (StageView) ;
// ici, on place les combattants face à face et on anime les coups.

/** Un combattant posé dans l'arène. */
interface Fighter {
  unit: StageUnit
  root: THREE.Group
  /** la tête qui nous regarde (loutres) */
  head?: THREE.Object3D
  /** étoiles qui tournent quand il est sonné */
  stars: THREE.Group
  /** repère au-dessus de celui qui joue */
  marker: THREE.Object3D
  /** hauteur du repère (le Grand Goéland est bien plus grand) */
  markerY: number
  home: THREE.Vector3
  ko: number
}

// ——— les loutres de l'équipe : debout, chacune avec son détail
function makeHero(kit: Kit, otters: Otters, model: string) {
  const { add, black, bowMat, ringGeo, tone } = kit
  const look = model === 'cousin' ? { ...lookFor(41), extra: 'none' as const, eyes: 'open' as const }
    : model === 'grandmere' ? { fur: 0xc9c4ba, pale: 0xfefcf7, paw: 0x9a958c, eyes: 'closed' as const, extra: 'scarf' as const, ear: 0.9, size: 1, feet: 0.3 }
    : model === 'sainte' ? { fur: 0xd8d3ca, pale: 0xffffff, paw: 0xa9a49b, eyes: 'closed' as const, extra: 'none' as const, ear: 0.9, size: 1, feet: 0.35 }
    : MOM_LOOK
  const s = otters.seatOtter(model === 'cousin' ? 41 : model === 'grandmere' ? 77 : model === 'sainte' ? 613 : 7, look)
  const h = s.rig.head
  if (model === 'cousin') {
    add(new THREE.CylinderGeometry(0.15, 0.17, 0.22, 20), bowMat, h, [0, 0.42, -0.02], [-0.15, 0, 0.15])
    add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 24), bowMat, h, [0, 0.31, 0], [-0.15, 0, 0.15])
  } else if (model === 'grandmere') {
    ;[-1, 1].forEach(sd => add(ringGeo, black, h, [sd * 0.125, 0.055, 0.315], null, [2, 2, 1], false))
  } else if (model === 'sainte') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.034, 6, 32), kit.inkMat))
    halo.rotation.x = Math.PI / 2 - 0.3
    halo.position.set(0, 0.5, -0.06)
    h.add(halo)
  } else {
    // la loutre porte son galet préféré, prêt à lancer
    kit.addPeb(2, kit.stoneTones[1], s.rig.chest, [0.1, 0.06, 0], [0, 0.4, 0], [0.85, 0.45, 0.7])
    add(new THREE.TorusGeometry(0.3, 0.03, 6, 20), tone(0x3a3935), h, [0, 0.17, 0], [Math.PI / 2 - 0.3, 0, 0]) // bandeau de combat
  }
  return { root: s.holder, rig: s.rig as OtterRig }
}

// ——— les chapardeurs, à l'encre (face vers +z)
function makeEnemy(kit: Kit, model: string) {
  const { add, black, tone, feather } = kit
  const g = new THREE.Group()
  const eye = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.035) => add(new THREE.SphereGeometry(r, 10, 8), black, parent, [x, y, z], null, null, false)
  if (model === 'mouette' || model === 'goeland') {
    const big = model === 'goeland'
    const wing = tone(big ? 0x6b6863 : 0xd6d2ca)
    add(new THREE.SphereGeometry(0.26, 18, 12), feather, g, [0, 0.42, 0], null, [0.9, 0.85, 1.3])
    ;[-1, 1].forEach(sd => add(new THREE.SphereGeometry(0.2, 14, 10), wing, g, [sd * 0.22, 0.46, -0.05], [0.2, 0, sd * 0.3], [0.35, 0.7, 1.25]))
    add(new THREE.ConeGeometry(0.12, 0.3, 8), wing, g, [0, 0.4, -0.38], [-Math.PI / 2 - 0.3, 0, 0]) // la queue
    const head = new THREE.Group()
    head.position.set(0, 0.74, 0.22)
    g.add(head)
    add(new THREE.SphereGeometry(0.16, 16, 12), feather, head, [0, 0, 0])
    add(new THREE.ConeGeometry(0.05, 0.22, 8), tone(0x8f8a83), head, [0, -0.02, 0.22], [Math.PI / 2, 0, 0])
    ;[-1, 1].forEach(sd => {
      eye(head, sd * 0.08, 0.04, 0.12)
      // sourcils froncés : ce sont des voleurs
      add(new THREE.BoxGeometry(0.08, 0.016, 0.016), black, head, [sd * 0.08, 0.1, 0.13], [0, 0, -sd * 0.4], null, false)
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 4), black, g, [sd * 0.08, 0.12, 0], null, null, false)
    })
    if (big) {
      // le Grand Goéland porte un bicorne de pirate
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 3), kit.bowMat, head, [0, 0.16, 0], [0, Math.PI / 6, 0], [1.4, 1, 0.7])
      g.scale.setScalar(1.6)
    }
  } else if (model === 'crabe') {
    const shell = tone(0x6b6863), claw = tone(0x8f8a83)
    add(new THREE.SphereGeometry(0.3, 18, 12), shell, g, [0, 0.24, 0], null, [1.2, 0.55, 0.9])
    ;[-1, 1].forEach(sd => {
      add(new THREE.SphereGeometry(0.11, 12, 8), claw, g, [sd * 0.34, 0.3, 0.26], null, [1, 0.8, 1.3])
      add(new THREE.ConeGeometry(0.05, 0.14, 6), claw, g, [sd * 0.3, 0.33, 0.4], [Math.PI / 2, 0, sd * 0.4])
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), black, g, [sd * 0.09, 0.44, 0.15], null, null, false)
      eye(g, sd * 0.09, 0.53, 0.15, 0.04)
      for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4), black, g, [sd * 0.36, 0.12, -0.12 + k * 0.12], [0, 0, sd * 1.0], null, false)
    })
  } else {
    // raton laveur : pelage gris, masque noir, queue annelée
    const fur = tone(0x8f8a83), pale = tone(0xe4e1da)
    add(new THREE.SphereGeometry(0.28, 18, 12), fur, g, [0, 0.36, 0], null, [0.9, 1, 0.85])
    const head = new THREE.Group()
    head.position.set(0, 0.78, 0.05)
    g.add(head)
    add(new THREE.SphereGeometry(0.2, 16, 12), fur, head, [0, 0, 0])
    add(new THREE.SphereGeometry(0.09, 12, 8), pale, head, [0, -0.05, 0.16], null, [1, 0.8, 1])
    add(new THREE.BoxGeometry(0.34, 0.08, 0.05), black, head, [0, 0.04, 0.16], null, null, false)
    add(new THREE.SphereGeometry(0.03, 8, 6), black, head, [0, -0.03, 0.25], null, null, false)
    ;[-1, 1].forEach(sd => {
      add(new THREE.ConeGeometry(0.06, 0.12, 8), fur, head, [sd * 0.13, 0.18, 0], [0, 0, -sd * 0.3])
      add(new THREE.SphereGeometry(0.022, 8, 6), tone(0xffffff), head, [sd * 0.08, 0.05, 0.19], null, null, false)
    })
    for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.07 - k * 0.008, 0.075 - k * 0.008, 0.1, 10), k % 2 ? black : fur, g, [0, 0.22 + k * 0.02, -0.3 - k * 0.09], [-1.1, 0, 0], null, k % 2 === 0)
  }
  return g
}

// orientation : les loutres regardent vers les ennemis et un peu vers nous (et inversement)
const HERO_YAW = 2.21
const ENEMY_YAW = -0.64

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
    animate(ctx, pr, t) {
      const stage = pr.obj.userData.stage as THREE.Group
      const fighters = pr.obj.userData.fighters as Map<string, Fighter>
      syncFighters(ctx, stage, fighters)
      const fx = ctx.state.battle.fx
      // un nouveau coup : on note quand il commence
      if (fx && pr.obj.userData.fxId !== fx.id) { pr.obj.userData.fxId = fx.id; pr.obj.userData.fxAt = t }
      const k = fx ? (t - (pr.obj.userData.fxAt as number)) / 700 : 1
      for (const f of fighters.values()) {
        const p = f.root.position.copy(f.home)
        // celui qui agit bondit vers sa cible, puis revient
        if (fx && k < 1 && f.unit.key === fx.actor && fx.kind !== 'defend') {
          const target = fighters.get(fx.targets[0])
          if (target && fx.kind === 'hit') p.lerp(target.home, Math.sin(k * Math.PI) * 0.55)
          p.y += Math.sin(k * Math.PI) * 0.35
        }
        if (fx && k < 1 && f.unit.key === fx.actor && fx.kind === 'defend') f.root.scale.setScalar((f.root.userData.s ??= f.root.scale.x) * (1 - Math.sin(k * Math.PI) * 0.12))
        // ceux qui sont touchés tremblent (ou, soignés, sautillent)
        if (fx && k > 0.35 && k < 1 && fx.targets.includes(f.unit.key)) {
          if (fx.kind === 'heal') p.y += Math.sin((k - 0.35) / 0.65 * Math.PI) * 0.2
          else p.x += Math.sin(t / 22) * 0.05
        }
        // le joueur actif sautille, un repère au-dessus de lui
        f.marker.visible = f.unit.active && f.unit.hp > 0
        f.marker.position.y = f.markerY + Math.sin(t / 220) * 0.05
        if (f.unit.active) p.y += Math.abs(Math.sin(t / 260)) * 0.05
        // sonné : des étoiles tournent ; K.-O. : il tombe à la renverse
        f.stars.visible = f.unit.broken && f.unit.hp > 0
        f.stars.rotation.y = t / 300
        f.ko += ((f.unit.hp > 0 ? 0 : 1) - f.ko) * 0.12
        f.root.rotation.z = (f.unit.side === 'hero' ? 1 : -1) * f.ko * 1.3
        f.root.position.y -= f.ko * 0.15
        if (f.head && f.unit.hp > 0) {
          f.root.updateMatrixWorld(true)
          ctx.gaze(f.head)
        }
      }
    },
  },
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
      const made = u.side === 'hero' ? makeHero(ctx.kit, ctx.otters, u.model) : { root: makeEnemy(ctx.kit, u.model), rig: undefined }
      const root = new THREE.Group()
      root.add(made.root)
      made.root.rotation.y = u.side === 'hero' ? HERO_YAW : ENEMY_YAW
      root.scale.setScalar(0.82) // un peu plus petits que dans la mare : l'arène est étroite
      // repère du joueur actif : un petit triangle d'encre ; étoiles des sonnés
      const marker = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 3), ctx.kit.black)
      marker.rotation.x = Math.PI
      root.add(marker)
      const stars = new THREE.Group()
      stars.position.y = u.model === 'goeland' ? 2.2 : 1.15
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), ctx.kit.black)
        s.position.set(Math.cos(k * 2.1) * 0.22, 0, Math.sin(k * 2.1) * 0.22)
        stars.add(s)
      }
      root.add(stars)
      stage.add(root)
      f = { unit: u, root, head: made.rig?.head, stars, marker, markerY: u.model === 'goeland' ? 2.6 : 1.55, home: new THREE.Vector3(), ko: u.hp > 0 ? 0 : 1 }
      fighters.set(u.key, f)
    }
    f.unit = u
    // les loutres à gauche, les chapardeurs à droite, en arc de cercle
    const list = u.side === 'hero' ? heroes : enemies
    const i = list.indexOf(u), n = list.length
    // chaque camp en diagonale, du fond vers l'avant : vus de biais, ils ne se cachent pas
    const k = n > 1 ? i / (n - 1) : 0.5
    const z = -1.0 + k * 1.9
    const x = (u.side === 'hero' ? -1 : 1) * (0.75 + k * 0.55)
    f.home.set(x, 0, z)
  })
}
