import * as THREE from 'three'
import { bake } from '../bake'
import type { Kit } from '../kit'
import { lookFor, MOM_LOOK, type Look, type Otters } from '../otter'
import { makeCloth, Spring, type Actor, type Cloth, type PoseName } from './actor'
import { makeWeapon } from './weapons'

// ——— Les quatre loutres de l'équipe, en tenue de combat : debout sur leurs pattes, avec un
// squelette simple (bassin, épaules, coudes, jambes, queue) que des attitudes font bouger.
// Chacune a sa silhouette :
//   la loutre      : bandeau à rubans, cape, épaulière, grande lame de bois flotté
//   l'ingénieur    : Octave Rivet (identifiant « cousin », gardé pour les sauvegardes) : lunettes
//                    de soudeur relevées, crayon sur l'oreille, salopette à poche, clé à molette
//   la grand-mère  : chignon, lunettes, châle, aiguille géante et pelote à la ceinture
//   la sainte      : auréole, robe et étole, petites ailes, crosse

const heroLook = (model: string): Look =>
  model === 'cousin' ? { ...lookFor(41), fur: 0x837e76, paw: 0x5f5b55, extra: 'none', eyes: 'open' }
    : model === 'grandmere' ? { fur: 0xc9c4ba, pale: 0xfefcf7, paw: 0x9a958c, eyes: 'closed', extra: 'none', ear: 0.9, size: 1, feet: 0.3 }
    : model === 'sainte' ? { fur: 0xd8d3ca, pale: 0xffffff, paw: 0xa9a49b, eyes: 'closed', extra: 'none', ear: 0.9, size: 1, feet: 0.35 }
    : MOM_LOOK

const SEED: Record<string, number> = { mere: 7, cousin: 41, grandmere: 77, sainte: 613 }
const v2 = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y))

/** La tête, coiffée ; `fierce` : sourcils froncés et yeux ouverts (portraits de la bannière). */
function heroHead(kit: Kit, otters: Otters, parent: THREE.Object3D, model: string, fierce = false) {
  const { add, black, bowMat, ringGeo, tone } = kit
  const look = heroLook(model)
  const h = otters.makeHead(parent, fierce ? { ...look, eyes: 'open' } : look, SEED[model])
  const cloths: { cloth: Cloth; phase: number }[] = []
  if (fierce || model === 'mere' || model === 'cousin') {
    [-1, 1].forEach(sd => add(new THREE.BoxGeometry(0.12, 0.026, 0.03), black, h, [sd * 0.125, 0.135, 0.3], [0, sd * 0.3, sd * (fierce ? 0.38 : 0.24)], null, false))
  }
  if (model === 'cousin') {
    // les lunettes de soudeur, relevées sur le front, et leur sangle
    add(new THREE.TorusGeometry(0.335, 0.03, 6, 30), tone(0x2f2e2a), h, [0, 0.2, 0], [Math.PI / 2 - 0.35, 0, 0], [1.02, 1, 1.1])
    ;[-1, 1].forEach(sd => {
      add(new THREE.CylinderGeometry(0.085, 0.09, 0.09, 18), tone(0x57534d), h, [sd * 0.1, 0.27, 0.27], [Math.PI / 2 - 0.75, 0, 0])
      add(new THREE.CircleGeometry(0.065, 18), tone(0x2f2e2a), h, [sd * 0.1, 0.3, 0.305], [-0.75, 0, 0], null, false)
      add(new THREE.BoxGeometry(0.05, 0.012, 0.004), tone(0xf3f0ea), h, [sd * 0.1 - 0.02, 0.32, 0.31], [-0.75, 0, 0.6], null, false)
    })
    add(new THREE.BoxGeometry(0.05, 0.03, 0.04), tone(0x2f2e2a), h, [0, 0.27, 0.29], [-0.75, 0, 0])
    // le crayon, coincé derrière l'oreille
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), bowMat, h, [0.28, 0.2, -0.02], [0.3, 0, 0.9])
    add(new THREE.ConeGeometry(0.018, 0.05, 6), tone(0xe4e1da), h, [0.4, 0.27, 0.02], [0.3, 0, 0.9 - Math.PI])
  } else if (model === 'grandmere') {
    ;[-1, 1].forEach(sd => add(ringGeo, black, h, [sd * 0.125, 0.055, 0.325], null, [2.1, 2.1, 1], false))
    add(new THREE.BoxGeometry(0.08, 0.012, 0.012), black, h, [0, 0.07, 0.335], null, null, false)
    // le chignon, traversé de deux aiguilles
    add(new THREE.SphereGeometry(0.17, 16, 12), tone(0xe4e1da), h, [0, 0.36, -0.1])
    ;[-1, 1].forEach(sd => add(new THREE.CylinderGeometry(0.012, 0.008, 0.5, 6), black, h, [0, 0.4, -0.1], [0.2, 0, sd * 0.9], null, false))
  } else if (model === 'sainte') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 36), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.042, 6, 36), kit.inkMat))
    halo.rotation.x = Math.PI / 2 - 0.3
    halo.position.set(0, 0.52, -0.06)
    h.add(halo)
    // la guimpe
    add(new THREE.SphereGeometry(0.37, 22, 14, 0, Math.PI * 2, 0, 1.15), tone(0xf6f2ea), h, [0, 0, -0.07], [-0.55, 0, 0], [1.03, 1, 1])
  } else {
    add(new THREE.TorusGeometry(0.325, 0.035, 6, 28), tone(0x2f2e2a), h, [0, 0.19, 0.01], [Math.PI / 2 - 0.16, 0, 0], [1.04, 0.96, 1.2])
    // la plaque du bandeau, et ses deux rubans
    add(new THREE.BoxGeometry(0.15, 0.085, 0.03), tone(0xf3f0ea), h, [0, 0.235, 0.325], [-0.4, 0, 0])
    ;[-1, 1].forEach(sd => {
      const g = new THREE.Group()
      g.position.set(sd * 0.05, 0.2, -0.34)
      g.rotation.z = sd * 0.25
      h.add(g)
      cloths.push({ cloth: makeCloth(kit, g, 0.085, 0.55, 4, 0x2f2e2a), phase: sd })
    })
  }
  return { head: h, cloths }
}

/** Angles d'une attitude (radians). Bras : 0 = le long du corps, −π/2 = devant, −π = en l'air. */
interface Pose {
  y?: number; lean?: number; twist?: number
  /** bras droit (arme) : épaule x et z, coude, poignet */
  rx?: number; rz?: number; re?: number; w?: number
  /** bras gauche */
  lx?: number; lz?: number; le?: number
  hx?: number; hy?: number; legR?: number; legL?: number; tail?: number
}
const ZERO = { y: 0, lean: 0, twist: 0, rx: 0, rz: 0, re: 0, w: 0, lx: 0, lz: 0, le: 0, hx: 0, hy: 0, legR: 0, legL: 0, tail: 0 }
const POSES: Record<PoseName, Pose> = {
  idle: { lean: 0.1, twist: 0.25, rx: -0.75, rz: -0.25, re: -0.75, w: 0.25, lx: -0.5, lz: 0.35, le: -0.9, legR: 0.18, legL: -0.2 },
  ready: { y: -0.05, lean: 0.2, twist: 0.4, rx: -1.15, rz: -0.3, re: -0.7, w: 0.35, lx: -0.8, lz: 0.5, le: -1.0, legR: 0.35, legL: -0.35 },
  run: { y: -0.03, lean: 0.55, twist: -0.1, rx: 0.5, rz: -0.35, re: -0.4, w: 0.9, lx: 0.6, lz: 0.35, le: -0.4, hx: -0.4, tail: 0.5 },
  windup: { y: -0.08, lean: -0.2, twist: -0.75, rx: -2.9, rz: -0.35, re: -0.5, w: -0.25, lx: -1.2, lz: 0.4, le: -0.5, legR: 0.45, legL: -0.5 },
  strike: { y: -0.1, lean: 0.5, twist: 0.7, rx: -0.55, rz: 0.3, re: -0.1, w: 1.25, lx: 0.7, lz: 0.5, le: -0.3, legR: -0.7, legL: 0.55, hx: -0.3 },
  upper: { y: 0.1, lean: -0.15, twist: -0.6, rx: -2.5, rz: 0.4, re: -0.1, w: 1.0, lx: 0.5, lz: 0.6, le: -0.4, legR: 0.4, legL: -0.3, hx: 0.15 },
  throw: { lean: 0.35, twist: 0.6, rx: 0.3, rz: -0.4, re: -0.5, w: 0.7, lx: -1.55, lz: 0.1, le: -0.05, legR: 0.5, legL: -0.5 },
  cast: { y: 0.04, lean: -0.14, twist: 0.1, rx: -2.75, rz: -0.3, re: -0.15, w: 0.75, lx: -1.5, lz: 0.5, le: -0.3, hx: -0.2, legR: 0.15, legL: -0.2 },
  sing: { y: 0.02, lean: -0.2, rx: -1.5, rz: -0.9, re: -0.3, w: 0.2, lx: -1.5, lz: 0.9, le: -0.3, hx: -0.35 },
  defend: { y: -0.14, lean: 0.2, twist: 0.1, rx: -1.35, rz: 0.55, re: -1.1, w: -0.15, lx: -1.3, lz: -0.5, le: -1.2, legR: 0.4, legL: -0.4, hx: 0.15 },
  hurt: { lean: -0.45, twist: -0.3, rx: -0.4, rz: -0.9, re: -0.6, w: 0.6, lx: -0.6, lz: 1.0, le: -0.5, hx: -0.35, legR: -0.25, legL: 0.2 },
  tired: { y: -0.2, lean: 0.45, twist: 0.15, rx: -0.9, rz: -0.2, re: -0.2, w: 1.7, lx: -0.7, lz: 0.1, le: -0.9, hx: 0.25, legR: 0.8, legL: -0.4 },
  victory: { y: 0.02, lean: -0.1, twist: 0.1, rx: -3.0, rz: -0.25, w: 1.5, lx: -0.4, lz: 0.7, le: -1.8, hx: -0.15 },
  charge: { y: -0.06, lean: 0.1, rx: -0.9, rz: -0.6, re: -1.2, w: 0.2, lx: -0.9, lz: 0.6, le: -1.2, hx: 0.2 },
  fly: { y: 0.15, lean: 0.1, rx: -2.8, rz: -0.4, re: -0.2, w: 0.6, lx: -2.6, lz: 0.5, le: -0.2, legR: 0.5, legL: 0.3 },
  dive: { lean: 0.7, twist: 0.5, rx: -1.2, rz: 0.2, w: 1.4, lx: 0.6, lz: 0.5, le: -0.2, legR: 0.6, legL: 0.8 },
}
/** hauteur du bassin */
const BASE = 0.44

/** `fierce` : le regard noir des portraits. */
export function makeHero(kit: Kit, otters: Otters, model: string, fierce = false): Actor {
  const { add, black, tone, bowMat } = kit
  const look = heroLook(model)
  const fur = tone(look.fur), pale = tone(look.pale), paw = tone(look.paw)
  const root = new THREE.Group()
  const node = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  const pelvis = node(root, 0, BASE, 0)
  const wings: THREE.Group[] = []

  // ——— le corps : une poire dodue, le ventre clair
  const prof = new THREE.SplineCurve(v2([[0, -0.26], [0.22, -0.24], [0.35, -0.1], [0.37, 0.08], [0.31, 0.28], [0.24, 0.46], [0.15, 0.58], [0, 0.62]])).getPoints(24)
  prof[0].x = prof[prof.length - 1].x = 0
  add(new THREE.LatheGeometry(prof, 28), fur, pelvis, [0, 0, 0], null, [1, 1, 0.9])
  add(new THREE.SphereGeometry(0.3, 22, 16), pale, pelvis, [0, 0.12, 0.17], [-0.12, 0, 0], [0.8, 1.12, 0.6], false)

  // ——— les jambes : courtes, aux grands pieds palmés
  const legs = [-1, 1].map(sd => {
    const leg = node(root, sd * 0.19, 0.34, 0)
    add(new THREE.CapsuleGeometry(0.115, 0.14, 6, 14), fur, leg, [0, -0.14, 0])
    add(new THREE.SphereGeometry(0.14, 16, 12), paw, leg, [sd * 0.02, -0.28, 0.09], [0, sd * 0.2, 0], [1, 0.45, 1.5])
    ;[-0.05, 0.05].forEach(x => add(new THREE.BoxGeometry(0.012, 0.03, 0.1), black, leg, [sd * 0.02 + x, -0.245, 0.24], [0.2, 0, 0], null, false))
    return leg
  })
  // ——— les bras : épaule, coude, main (le bras droit, côté −x, tient l'arme)
  const arms = [-1, 1].map(sd => {
    const shoulder = node(pelvis, sd * 0.25, 0.43, 0.03)
    add(new THREE.CapsuleGeometry(0.085, 0.16, 6, 14), fur, shoulder, [0, -0.1, 0])
    const elbow = node(shoulder, 0, -0.22, 0)
    add(new THREE.CapsuleGeometry(0.075, 0.13, 6, 14), fur, elbow, [0, -0.08, 0])
    const hand = node(elbow, 0, -0.2, 0)
    add(new THREE.SphereGeometry(0.095, 14, 10), paw, hand, [0, 0, 0])
    return { shoulder, elbow, hand }
  })
  // ——— la queue, en trois morceaux
  const tail: THREE.Group[] = []
  let at: THREE.Object3D = node(pelvis, 0, -0.12, -0.26)
  for (let i = 0; i < 3; i++) {
    const g = node(at, 0, 0, i ? -0.24 : 0)
    add(new THREE.CapsuleGeometry(0.125 - i * 0.03, 0.18, 6, 14), fur, g, [0, 0, -0.13], [Math.PI / 2, 0, 0], [1.1, 1, 0.75])
    tail.push(g)
    at = g
  }
  const neck = node(pelvis, 0, 0.84, 0.03)
  const { head, cloths } = heroHead(kit, otters, neck, model, fierce)

  // ——— les tenues
  let cape: Cloth | null = null
  if (model === 'mere') {
    cape = makeCloth(kit, node(pelvis, 0, 0.56, -0.2), 0.46, 0.86, 5, 0x3a3935, 1.5)
    add(new THREE.TorusGeometry(0.2, 0.06, 8, 24), tone(0x3a3935), pelvis, [0, 0.55, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1])
    // l'épaulière, les brassards, le ceinturon à galet
    add(new THREE.SphereGeometry(0.15, 18, 10, 0, Math.PI * 2, 0, 1.7), tone(0xe4e1da), arms[1].shoulder, [0.02, 0.02, 0], [0, 0, -0.5])
    add(new THREE.ConeGeometry(0.03, 0.1, 8), tone(0xe4e1da), arms[1].shoulder, [0.09, 0.14, 0], [0, 0, -0.6])
    add(new THREE.TorusGeometry(0.36, 0.035, 6, 28), tone(0x2f2e2a), pelvis, [0, 0.02, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1.3])
    kit.addPeb(2, kit.stoneTones[0], pelvis, [0, 0.02, 0.35], [Math.PI / 2, 0, 0], [0.75, 0.4, 0.65])
    arms.forEach(a => add(new THREE.CylinderGeometry(0.092, 0.085, 0.1, 14), tone(0x2f2e2a), a.elbow, [0, -0.11, 0]))
  } else if (model === 'cousin') {
    // la salopette : le bas jusqu'à la taille, la bavette et sa poche, deux bretelles à boucles
    const denim = tone(0x6b6863)
    add(new THREE.LatheGeometry(v2([[0.23, -0.26], [0.35, -0.12], [0.385, 0.06], [0.36, 0.17]]), 28), denim, pelvis, [0, 0, 0], null, [1.02, 1, 0.94])
    add(new THREE.BoxGeometry(0.34, 0.3, 0.05), denim, pelvis, [0, 0.3, 0.29], [-0.2, 0, 0])
    add(new THREE.BoxGeometry(0.16, 0.11, 0.02), tone(0x57534d), pelvis, [0, 0.27, 0.32], [-0.2, 0, 0])
    add(new THREE.BoxGeometry(0.16, 0.012, 0.025), black, pelvis, [0, 0.33, 0.325], [-0.2, 0, 0], null, false)
    // dans la poche : un crayon, une règle pliante
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6), bowMat, pelvis, [-0.04, 0.36, 0.31], [-0.2, 0, 0.15])
    add(new THREE.BoxGeometry(0.035, 0.15, 0.012), tone(0xf3f0ea), pelvis, [0.04, 0.35, 0.315], [-0.2, 0, -0.1])
    ;[-1, 1].forEach(sd => {
      add(new THREE.BoxGeometry(0.07, 0.5, 0.03), denim, pelvis, [sd * 0.13, 0.48, 0.05], [0.9, 0, sd * -0.05], [1, 1, 1])
      add(new THREE.BoxGeometry(0.075, 0.06, 0.03), tone(0xe4e1da), pelvis, [sd * 0.12, 0.45, 0.31], [-0.2, 0, 0])
    })
    // la ceinture à outils : un tournevis qui pend
    add(new THREE.TorusGeometry(0.37, 0.03, 6, 28), tone(0x3a3935), pelvis, [0, 0.14, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1])
    add(new THREE.CylinderGeometry(0.025, 0.02, 0.1, 8), tone(0x3a3935), pelvis, [0.33, 0.07, 0.12], [0, 0, 0.1])
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), tone(0xb7b1a6), pelvis, [0.335, -0.04, 0.12], [0, 0, 0.1], null, false)
  } else if (model === 'grandmere') {
    // le châle à franges, l'écharpe, la pelote à la ceinture
    add(new THREE.LatheGeometry(v2([[0.42, 0.22], [0.4, 0.28], [0.28, 0.5], [0.14, 0.6]]), 28), tone(0xa39e95), pelvis, [0, 0, 0], null, [1.05, 1, 0.95])
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2
      add(new THREE.CylinderGeometry(0.014, 0.008, 0.11, 4), black, pelvis, [Math.sin(a) * 0.43, 0.17, Math.cos(a) * 0.39], null, null, false)
    }
    add(new THREE.TorusGeometry(0.19, 0.07, 8, 24), tone(0xf3f0ea), pelvis, [0, 0.58, 0.02], [Math.PI / 2, 0, 0])
    const g = node(pelvis, 0.12, 0.56, 0.2)
    g.rotation.x = -0.5
    cloths.push({ cloth: makeCloth(kit, g, 0.13, 0.4, 3, 0xf3f0ea), phase: 2 })
    const ball = add(new THREE.SphereGeometry(0.13, 16, 12), tone(0xf3f0ea), pelvis, [-0.33, 0, 0.14])
    ;[0, 1.1, 2.2].forEach(r => ball.add(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.007, 4, 24), black)).rotation.set(r, r * 0.7, 0))
  } else {
    // la robe, l'étole, deux petites ailes
    add(new THREE.LatheGeometry(v2([[0.45, -0.3], [0.4, -0.05], [0.345, 0.2], [0.27, 0.42], [0.16, 0.58]]), 30), tone(0xfaf7f0), pelvis, [0, 0, 0], null, [1, 1, 0.95])
    add(new THREE.TorusGeometry(0.45, 0.028, 6, 32), tone(0x8f8a83), pelvis, [0, -0.28, 0], [Math.PI / 2, 0, 0], [1, 0.95, 1])
    ;[-1, 1].forEach(sd => {
      add(new THREE.BoxGeometry(0.1, 0.58, 0.02), tone(0x8f8a83), pelvis, [sd * 0.13, 0.2, 0.335], [-0.32, 0, sd * 0.05])
      const w = node(pelvis, sd * 0.1, 0.42, -0.22)
      for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(0.11, 12, 8), tone(0xffffff), w, [sd * (0.12 + k * 0.1), 0.1 - k * 0.05, 0], [0, 0, sd * (-0.3 - k * 0.25)], [0.8, 1.7 - k * 0.25, 0.35])
      wings.push(w)
    })
  }
  const weapon = makeWeapon(kit, model)
  const grip = node(arms[0].hand, 0, 0, 0)
  grip.add(weapon)

  bake(kit, weapon)
  bake(kit, root, [pelvis, ...legs, ...arms.flatMap(a => [a.shoulder, a.elbow, a.hand]), grip, weapon, ...tail, neck, head, ...wings, ...(cape?.links ?? []), ...cloths.flatMap(c => c.cloth.links)])

  const spring = new Spring()
  let name: PoseName = 'idle'
  spring.set({ ...ZERO, ...POSES.idle })
  let lift = 0
  return {
    root, height: model === 'cousin' ? 1.95 : 1.75, hitY: 0.8, radius: 0.45, parts: { head, hand: arms[0].hand, weapon },
    pose(n, speed = 10) {
      if (n === name) return
      name = n
      spring.set({ ...ZERO, ...POSES[n] }, speed)
    },
    tick(t, dt) {
      const p = spring.step(dt)
      const breath = Math.sin(t / 520 + SEED[model])
      const run = name === 'run' ? Math.sin(t / 55) : 0
      pelvis.position.y = BASE + p.y + breath * 0.012 + Math.abs(run) * 0.06
      pelvis.rotation.set(p.lean + breath * 0.015, p.twist, 0)
      pelvis.scale.set(1 - breath * 0.006, 1 + breath * 0.012, 1 - breath * 0.006)
      arms[0].shoulder.rotation.set(p.rx - breath * 0.04, 0, p.rz)
      arms[0].elbow.rotation.x = p.re
      arms[1].shoulder.rotation.set(p.lx + breath * 0.04, 0, p.lz)
      arms[1].elbow.rotation.x = p.le
      grip.rotation.x = Math.PI / 2 + p.w
      legs[0].rotation.x = p.legR + run * 1.1
      legs[1].rotation.x = p.legL - run * 1.1
      // la tête reste droite et tournée vers l'adversaire, quoi que fasse le buste
      neck.rotation.set(-p.lean * 0.85 + p.hx + breath * 0.02, -p.twist * 0.9 + p.hy, 0)
      tail.forEach((g, i) => g.rotation.set((i ? 0.22 : -0.35) + p.tail * 0.5, Math.sin(t / 380 - i * 0.8) * 0.16, 0))
      wings.forEach((w, i) => {
        const sd = i ? 1 : -1
        w.rotation.set(0.1, sd * (0.5 + Math.sin(t / (name === 'cast' || name === 'fly' ? 90 : 420)) * 0.22), sd * 0.35)
      })
      const want = name === 'run' || name === 'dive' ? 1 : name === 'strike' || name === 'fly' || name === 'upper' ? 0.6 : name === 'cast' ? 0.45 : 0.08
      lift += (want - lift) * Math.min(1, dt * 7)
      cape?.tick(t, lift)
      cloths.forEach(c => c.cloth.tick(t, c.cloth.links.length === 4 ? Math.max(0.35, lift) : lift * 0.6, c.phase))
    },
  }
}
