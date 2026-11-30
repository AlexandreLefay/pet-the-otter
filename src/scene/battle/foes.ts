import * as THREE from 'three'
import { bake } from '../bake'
import type { Kit } from '../kit'
import { makeHeron } from './heron'
import { makeCloth, Spring, type Actor, type Cloth, type PoseName } from './actor'

// ——— Les chapardeurs, à l'encre (face vers +z), avec leurs parties mobiles : ailes, pinces,
// bras, bec. Chaque attitude est un jeu de valeurs vers lequel tout glisse.

type Vals = Record<string, number>
type Poses = Partial<Record<PoseName, Vals>> & { idle: Vals }

/** Assemble un combattant : `poses` donne les valeurs de chaque attitude, `apply` les pose. */
function actor(kit: Kit, root: THREE.Group, moving: THREE.Object3D[], size: Pick<Actor, 'height' | 'hitY' | 'radius'>, poses: Poses, apply: (v: Vals, t: number, name: PoseName) => void): Actor {
  bake(kit, root, moving)
  const spring = new Spring()
  let name: PoseName = 'idle'
  spring.set(poses.idle)
  return {
    root, ...size,
    pose(n, speed = 10) {
      if (n === name) return
      name = n
      spring.set({ ...poses.idle, ...poses[n] }, speed)
    },
    tick(t, dt) { apply(spring.step(dt), t, name) },
  }
}

const node = (parent: THREE.Object3D, x: number, y: number, z: number) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

/** Œil de voleur : blanc, pupille, sourcil froncé. */
const thiefEye = (kit: Kit, parent: THREE.Object3D, x: number, y: number, z: number, r: number, frown = 0.4) => {
  const sd = Math.sign(x)
  kit.add(new THREE.SphereGeometry(r * 1.7, 12, 10), kit.tone(0xffffff), parent, [x, y, z], null, [1, 1, 0.5], false)
  kit.add(new THREE.SphereGeometry(r, 10, 8), kit.black, parent, [x * 0.92, y - r * 0.2, z + r * 0.75], null, [1, 1, 0.5], false)
  kit.add(new THREE.BoxGeometry(r * 4, r * 0.8, r), kit.black, parent, [x, y + r * 1.5, z + r * 0.5], [0, 0, sd * frown], null, false)
}

export const makeFoe = (kit: Kit, model: string): Actor =>
  model === 'mouette' ? gull(kit, false) : model === 'goeland' ? gull(kit, true) : model === 'crabe' ? crab(kit) : model === 'heron' ? makeHeron(kit) : raccoon(kit)

// ——— la mouette, et le Grand Goéland (trois fois plus grand, en pirate)
function gull(kit: Kit, big: boolean): Actor {
  const { add, black, tone, feather } = kit
  const root = new THREE.Group()
  const S = big ? 2.5 : 1.15
  const dark = tone(big ? 0x5f5b55 : 0x8f8a83), mid = tone(big ? 0x8f8a83 : 0xc4bfb5)
  const fly = node(root, 0, 0, 0)
  fly.scale.setScalar(S)
  const body = node(fly, 0, 0.5, 0)
  add(new THREE.SphereGeometry(0.28, 22, 16), feather, body, [0, 0, 0], [0.25, 0, 0], [0.95, 0.95, 1.3])
  for (let k = -1; k <= 1; k++) add(new THREE.ConeGeometry(0.09, 0.36, 6), k ? mid : dark, body, [k * 0.09, 0.02, -0.46], [-Math.PI / 2 - 0.25, 0, k * 0.3], [1, 1, 0.35])
  // les ailes, en deux pans bordés de longues plumes
  const wings = [-1, 1].map(sd => {
    const w = node(body, sd * 0.2, 0.14, 0.02)
    add(new THREE.SphereGeometry(0.2, 16, 10), mid, w, [sd * 0.22, 0, 0], null, [1.5, 0.28, 0.95])
    const tip = node(w, sd * 0.46, 0, 0)
    add(new THREE.SphereGeometry(0.18, 16, 10), mid, tip, [sd * 0.16, 0, 0], null, [1.5, 0.24, 0.8])
    for (let k = 0; k < 5; k++) {
      const far = k > 2
      add(new THREE.ConeGeometry(0.06, 0.4 - k * 0.03, 5), far ? dark : mid, far ? tip : w, [sd * (far ? 0.18 + (k - 3) * 0.16 : 0.1 + k * 0.15), -0.01, -0.22], [-Math.PI / 2, 0, sd * -0.25 * (k - 1)], [1, 1, 0.3])
    }
    add(new THREE.ConeGeometry(0.07, 0.42, 5), dark, tip, [sd * 0.46, 0, -0.06], [-0.3, 0, sd * -1.25], [1, 1, 0.3])
    return { w, tip }
  })
  const head = node(body, 0, 0.32, 0.26)
  add(new THREE.SphereGeometry(0.19, 20, 14), feather, head, [0, 0, 0])
  // le bec, qui s'ouvre
  add(new THREE.ConeGeometry(0.07, 0.3, 10), tone(0x9a958c), head, [0, -0.02, 0.28], [Math.PI / 2 + 0.06, 0, 0], [1, 1, 0.8])
  add(new THREE.SphereGeometry(0.035, 8, 6), black, head, [0, -0.055, 0.41], null, [0.8, 1, 0.8], false)
  const jaw = node(head, 0, -0.07, 0.13)
  add(new THREE.ConeGeometry(0.05, 0.22, 10), tone(0x8f8a83), jaw, [0, -0.005, 0.11], [Math.PI / 2, 0, 0], [1, 1, 0.5])
  ;[-1, 1].forEach(sd => { if (!(big && sd > 0)) thiefEye(kit, head, sd * 0.1, 0.05, 0.13, 0.032, 0.45) })
  const feet = [-1, 1].map(sd => {
    const f = node(body, sd * 0.1, -0.22, 0.02)
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 6), black, f, [0, -0.1, 0], null, null, false)
    for (let k = -1; k <= 1; k++) add(new THREE.ConeGeometry(0.03, 0.14, 4), black, f, [k * 0.05, -0.21, 0.06], [Math.PI / 2, 0, k * 0.5], null, false)
    return f
  })
  let cape: Cloth | null = null
  if (big) {
    // le bicorne (avec son galet peint), le bandeau sur l'œil, la balafre, la cape, les médailles
    const hat = node(head, 0, 0.15, -0.01)
    add(new THREE.SphereGeometry(0.22, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), tone(0x2f2e2a), hat, [0, 0, 0], null, [1.55, 1.15, 0.6])
    add(new THREE.TorusGeometry(0.3, 0.022, 6, 24, Math.PI), tone(0xe4e1da), hat, [0, 0, 0.03], null, [1.1, 0.8, 1], false)
    add(new THREE.SphereGeometry(0.06, 12, 8), tone(0xfaf9f6), hat, [0, 0.12, 0.12], null, [1.2, 0.9, 0.5])
    add(new THREE.SphereGeometry(0.075, 12, 8), black, head, [0.1, 0.05, 0.14], null, [1, 1, 0.5], false)
    add(new THREE.TorusGeometry(0.196, 0.012, 4, 24), black, head, [0, 0.04, 0], [0, 0.5, 0.5], null, false)
    add(new THREE.BoxGeometry(0.012, 0.14, 0.012), black, head, [-0.1, -0.05, 0.165], [0, 0, 0.3], null, false)
    cape = makeCloth(kit, node(body, 0, 0.2, -0.2), 0.5, 0.8, 5, 0x2f2e2a, 1.5)
    ;[-0.12, 0, 0.12].forEach((x, i) => kit.addPeb(i, kit.stoneTones[i], body, [x, -0.02 + Math.abs(x) * 0.4, 0.36], [Math.PI / 2, 0, i], [0.45, 0.3, 0.4]))
  } else add(new THREE.TorusGeometry(0.19, 0.035, 6, 20), tone(0x2f2e2a), head, [0, 0.1, 0], [Math.PI / 2 - 0.25, 0, 0]) // foulard de voleuse
  const hover = big ? 0.16 : 0.32
  return actor(kit, root, [fly, body, head, jaw, ...feet, ...wings.flatMap(w => [w.w, w.tip]), ...(cape?.links ?? [])],
    { height: big ? 3.1 : 1.6, hitY: big ? 1.6 : 0.95, radius: big ? 1.15 : 0.5 }, {
      idle: { y: hover, amp: 0.55, rate: big ? 190 : 120, fold: 0.1, lean: 0, jaw: 0.05, head: 0 },
      ready: { amp: 0.6, rate: 110, lean: 0.1, jaw: 0.2 },
      windup: { y: hover + 0.3, amp: 0.25, rate: 90, fold: -0.75, lean: -0.5, jaw: 0.35, head: -0.2 },
      run: { y: hover + 0.1, amp: 0.3, rate: 60, lean: 0.6, jaw: 0.15 },
      strike: { y: hover - 0.1, amp: 0.1, rate: 60, fold: 0.6, lean: 0.75, jaw: 0.7, head: 0.4 },
      cast: { y: hover + 0.35, amp: 0.9, rate: 55, lean: -0.35, jaw: 0.8, head: -0.4 },
      charge: { y: hover + 0.45, amp: 0.25, rate: 45, fold: -0.9, lean: -0.3, jaw: 0.5, head: -0.5 },
      hurt: { y: hover - 0.1, amp: 0.9, rate: 50, lean: -0.6, jaw: 0.9, head: -0.5 },
      tired: { y: 0.02, amp: 0.06, rate: 300, fold: 0.95, lean: 0.35, jaw: 0.3, head: 0.5 },
      fly: { y: hover + 0.6, amp: 0.9, rate: 60, lean: -0.5 },
      dive: { amp: 0.05, rate: 60, fold: 0.9, lean: 1.2, jaw: 0.6 },
    }, (v, t, name) => {
      fly.position.y = v.y * (big ? 1.4 : 1) + Math.sin(t / 420) * 0.05
      body.rotation.x = v.lean
      head.rotation.x = -v.lean * 0.7 + v.head
      jaw.rotation.x = v.jaw + (name === 'cast' ? Math.sin(t / 40) * 0.1 : 0)
      wings.forEach(({ w, tip }, i) => {
        const sd = i ? 1 : -1
        w.rotation.z = sd * (Math.sin(t / v.rate) * v.amp - v.fold)
        tip.rotation.z = sd * (Math.sin(t / v.rate - 0.9) * v.amp * 0.8 - v.fold * 1.1)
      })
      feet.forEach((g, i) => { g.rotation.x = v.y > 0.1 ? 0.8 + Math.sin(t / 300 + i) * 0.1 : 0 })
      cape?.tick(t, name === 'dive' || name === 'run' ? 1 : 0.2)
    })
}

// ——— le crabe : carapace hérissée, une pince plus grosse que l'autre
function crab(kit: Kit): Actor {
  const { add, black, tone } = kit
  const root = new THREE.Group()
  const shell = tone(0x5f5b55), claw = tone(0x8f8a83), belly = tone(0xc4bfb5)
  const body = node(root, 0, 0.42, 0)
  add(new THREE.SphereGeometry(0.46, 26, 16), shell, body, [0, 0, 0], null, [1.25, 0.6, 0.95])
  add(new THREE.SphereGeometry(0.43, 24, 12), belly, body, [0, -0.06, 0.06], null, [1.2, 0.45, 0.95], false)
  ;[[-0.3, 0.2, 0.1], [0.3, 0.2, 0.1], [0, 0.27, 0.05], [-0.18, 0.25, -0.15], [0.18, 0.25, -0.15]].forEach(([x, y, z]) => add(new THREE.ConeGeometry(0.06, 0.14, 8), claw, body, [x, y + 0.03, z], [z * 2, 0, -x * 1.6]))
  ;[-1, 1].forEach(sd => {
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 6), black, body, [sd * 0.15, 0.3, 0.3], [0.3, 0, -sd * 0.2], null, false)
    thiefEye(kit, body, sd * 0.17, 0.43, 0.34, 0.04, 0.5)
  })
  add(new THREE.TorusGeometry(0.1, 0.012, 4, 14, Math.PI), black, body, [0, -0.03, 0.47], null, [1.3, 0.6, 1], false) // la bouche grincheuse
  const legs: THREE.Group[] = []
  ;[-1, 1].forEach(sd => {
    for (let k = 0; k < 3; k++) {
      const l = node(body, sd * 0.46, -0.1, -0.2 + k * 0.17)
      add(new THREE.CapsuleGeometry(0.04, 0.2, 4, 8), shell, l, [sd * 0.1, 0.02, 0], [0, 0, sd * -1.2])
      add(new THREE.ConeGeometry(0.04, 0.32, 6), shell, l, [sd * 0.24, -0.16, 0], [Math.PI, 0, sd * 0.25])
      legs.push(l)
    }
  })
  const claws = [-1, 1].map(sd => {
    const a = node(body, sd * 0.48, 0.02, 0.22)
    add(new THREE.CapsuleGeometry(0.06, 0.2, 4, 10), shell, a, [sd * 0.06, 0.06, 0.12], [1.1, 0, sd * -0.3])
    const h = node(a, sd * 0.08, 0.14, 0.3)
    h.scale.setScalar(sd < 0 ? 1.35 : 1)
    add(new THREE.SphereGeometry(0.17, 18, 12), claw, h, [0, 0, 0.06], null, [1, 0.75, 1.15])
    add(new THREE.ConeGeometry(0.09, 0.3, 10), claw, h, [sd * 0.09, 0, 0.3], [Math.PI / 2, 0, sd * 0.35], [0.8, 1, 0.9])
    const pinch = node(h, sd * -0.07, 0, 0.12)
    add(new THREE.ConeGeometry(0.07, 0.28, 10), belly, pinch, [0, 0, 0.14], [Math.PI / 2, 0, 0], [0.8, 1, 0.9])
    return { a, h, pinch, sd }
  })
  return actor(kit, root, [body, ...legs, ...claws.flatMap(c => [c.a, c.h, c.pinch])], { height: 1.25, hitY: 0.55, radius: 0.65 }, {
    idle: { y: 0, up: 0, open: 0.25, lean: 0, spread: 0.15, rate: 420 },
    ready: { y: 0.05, up: 0.5, open: 0.5, rate: 200 },
    run: { y: 0.04, up: 0.4, open: 0.5, rate: 60 },
    windup: { y: 0.12, up: 1.5, open: 0.8, lean: -0.35, spread: 0.4, rate: 120 },
    strike: { y: -0.05, up: -0.2, open: -0.1, lean: 0.35, spread: -0.5, rate: 120 },
    cast: { y: 0.1, up: 1.1, open: 0.9, lean: -0.2, spread: 0.6, rate: 60 },
    hurt: { up: 0.6, open: 0.9, lean: -0.45, spread: 0.6, rate: 60 },
    tired: { y: -0.16, up: -0.4, open: 0.05, lean: 0.2, spread: 0.3, rate: 800 },
  }, (v, t) => {
    body.position.y = 0.42 + v.y + Math.sin(t / v.rate) * 0.025
    body.rotation.set(v.lean, 0, Math.sin(t / v.rate / 1.7) * 0.05)
    legs.forEach((l, i) => { l.rotation.z = Math.sin(t / (v.rate * 0.4) + i * 2) * 0.12 })
    claws.forEach(({ a, h, pinch, sd }, i) => {
      a.rotation.set(-v.up + Math.sin(t / 500 + i * 2) * 0.1, sd * -v.spread, 0)
      h.rotation.x = v.up * 0.35
      pinch.rotation.y = sd * -(v.open + Math.max(0, Math.sin(t / 340 + i * 3)) * 0.18)
    })
  })
}

// ——— le raton laveur : masque, griffes, baluchon de galets volés
function raccoon(kit: Kit): Actor {
  const { add, black, tone } = kit
  const root = new THREE.Group()
  const fur = tone(0x7d786f), pale = tone(0xe4e1da), dark = tone(0x3a3935)
  const body = node(root, 0, 0.46, 0)
  add(new THREE.SphereGeometry(0.36, 22, 16), fur, body, [0, 0, 0], null, [0.95, 1.1, 0.85])
  add(new THREE.SphereGeometry(0.26, 18, 12), pale, body, [0, -0.03, 0.15], null, [0.85, 1.1, 0.7], false)
  add(new THREE.TorusGeometry(0.2, 0.06, 8, 22), dark, body, [0, 0.34, 0.02], [Math.PI / 2, 0, 0])
  const head = node(body, 0, 0.62, 0.06)
  add(new THREE.SphereGeometry(0.31, 22, 16), fur, head, [0, 0, 0], null, [1.12, 0.92, 0.95])
  add(new THREE.SphereGeometry(0.14, 16, 12), pale, head, [0, -0.1, 0.24], null, [1.15, 0.8, 0.95])
  add(new THREE.SphereGeometry(0.05, 10, 8), black, head, [0, -0.06, 0.38], null, [1.3, 1, 0.8], false)
  ;[-1, 1].forEach(sd => {
    add(new THREE.SphereGeometry(0.13, 14, 10), dark, head, [sd * 0.15, 0.03, 0.22], [0, 0, sd * -0.4], [1.35, 0.85, 0.5], false)
    thiefEye(kit, head, sd * 0.14, 0.04, 0.285, 0.033, 0.35)
    add(new THREE.ConeGeometry(0.11, 0.2, 10), fur, head, [sd * 0.22, 0.27, -0.02], [0, 0, -sd * 0.4], [1, 1, 0.6])
    add(new THREE.ConeGeometry(0.06, 0.12, 8), pale, head, [sd * 0.22, 0.255, 0.04], [0, 0, -sd * 0.4], [1, 1, 0.4], false)
  })
  const arms = [-1, 1].map(sd => {
    const s = node(body, sd * 0.28, 0.22, 0.05)
    add(new THREE.CapsuleGeometry(0.08, 0.22, 6, 12), fur, s, [0, -0.14, 0])
    add(new THREE.SphereGeometry(0.095, 12, 10), dark, s, [0, -0.3, 0])
    for (let k = -1; k <= 1; k++) add(new THREE.ConeGeometry(0.02, 0.09, 5), tone(0xf3f0ea), s, [k * 0.045, -0.4, 0.02], [Math.PI, 0, 0])
    return s
  })
  const bag = node(body, -0.1, 0.1, -0.36)
  add(new THREE.SphereGeometry(0.28, 16, 12), tone(0xd6d2ca), bag, [0, 0, 0], null, [1, 1.05, 0.9])
  add(new THREE.ConeGeometry(0.12, 0.2, 10), tone(0xd6d2ca), bag, [0, 0.3, 0], [Math.PI, 0, 0])
  kit.addPeb(0, kit.stoneTones[0], bag, [0.1, 0.36, 0], [0, 0, 0.4], [0.9, 0.5, 0.8])
  const legs = [-1, 1].map(sd => {
    const l = node(root, sd * 0.17, 0.26, 0)
    add(new THREE.CapsuleGeometry(0.1, 0.08, 6, 12), fur, l, [0, -0.1, 0])
    add(new THREE.SphereGeometry(0.12, 14, 10), dark, l, [0, -0.2, 0.06], null, [1, 0.5, 1.4])
    return l
  })
  const tail: THREE.Group[] = []
  let at: THREE.Object3D = node(body, 0, -0.2, -0.28)
  for (let k = 0; k < 5; k++) {
    const g = node(at, 0, 0, k ? -0.14 : 0)
    add(new THREE.CylinderGeometry(0.13 - Math.abs(k - 2) * 0.02, 0.13 - Math.abs(k - 1.5) * 0.02, 0.15, 14), k % 2 ? dark : fur, g, [0, 0, -0.07], [Math.PI / 2, 0, 0])
    tail.push(g)
    at = g
  }
  return actor(kit, root, [body, head, bag, ...arms, ...legs, ...tail], { height: 1.6, hitY: 0.75, radius: 0.45 }, {
    idle: { y: 0, lean: 0.12, twist: 0, r: -0.5, l: -0.5, out: 0.4, head: 0 },
    ready: { y: -0.05, lean: 0.25, r: -1.2, l: -1.0, out: 0.5 },
    run: { y: -0.03, lean: 0.6, r: 0.7, l: 0.7, out: 0.3, head: -0.4 },
    windup: { y: -0.06, lean: -0.2, twist: -0.8, r: -2.8, l: -0.6, out: 0.3 },
    strike: { y: -0.08, lean: 0.5, twist: 0.8, r: -0.5, l: 0.6, out: 0.1, head: -0.3 },
    cast: { y: 0.05, lean: -0.2, r: -2.6, l: -2.6, out: 0.5, head: -0.2 },
    hurt: { lean: -0.5, twist: -0.3, r: -0.9, l: -0.9, out: 1.1, head: -0.3 },
    tired: { y: -0.12, lean: 0.5, r: -0.2, l: -0.2, out: 0.1, head: 0.4 },
  }, (v, t, name) => {
    const b = Math.sin(t / 430)
    const run = name === 'run' ? Math.sin(t / 50) : 0
    body.position.y = 0.46 + v.y + b * 0.015 + Math.abs(run) * 0.07
    body.rotation.set(v.lean, v.twist, 0)
    head.rotation.set(-v.lean * 0.8 + v.head, -v.twist * 0.8, b * 0.03)
    arms[0].rotation.set(v.r + b * 0.06, 0, -v.out)
    arms[1].rotation.set(v.l - b * 0.06, 0, v.out)
    legs[0].rotation.x = run * 1.1
    legs[1].rotation.x = -run * 1.1
    bag.rotation.z = Math.sin(t / 350) * 0.08
    tail.forEach((g, i) => g.rotation.set(i ? -0.2 : 0.3, Math.sin(t / 300 - i * 0.7) * 0.2, 0))
  })
}
