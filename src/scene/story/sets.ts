import * as THREE from 'three'
import { buildAmbience } from '../ambience'
import { bake, batch } from '../bake'
import { INK, seeded, type Kit } from '../kit'
import { MOM_LOOK, type Look, type OtterRig, type Otters } from '../otter'
import { buildPlateau } from '../plateau'
import { painted } from '../textures'
import { createWater } from '../water'

// ——— Les décors et accessoires des animations d'histoire.

export const PAPER = 0xfaf9f6
export const NIGHT = 0x24231f

/** La sœur : plus sombre, une tache sur l'œil (on la reconnaîtra). */
export const SISTER_LOOK: Look = { fur: 0x7c776f, pale: 0xefe9dd, paw: 0x57534d, eyes: 'closed', extra: 'patch', ear: 1, size: 1, feet: 0.5 }
export const ASLEEP: Look = { ...MOM_LOOK, eyes: 'closed' }

/** Un liseré clair autour d'un objet, pour qu'il se détache de la nuit. À poser après `bake`. */
const rimMat = (() => {
  const m = new THREE.MeshBasicMaterial({ color: 0xcfcac1, side: THREE.BackSide, fog: false, depthWrite: false })
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.042;') }
  return m
})()
export function rim(kit: Kit, root: THREE.Object3D) {
  const inks: THREE.Mesh[] = []
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && (m.material === kit.inkMat || m.material === kit.baked.ink)) inks.push(m) })
  // dessiné d'abord et sans profondeur : il ne reste que le contour de la silhouette
  inks.forEach(m => {
    const r = new THREE.Mesh(m.geometry, rimMat)
    r.renderOrder = -1
    m.parent!.add(r)
  })
}

/** Le ciel étoilé, autour de l'origine. `show(k)` : elles s'allument. */
export function makeStars(scene: THREE.Object3D, n = 240, front = false) {
  const r = seeded(71)
  const mat = new THREE.MeshBasicMaterial({ color: 0xfaf9f6, transparent: true, opacity: 0, fog: false, depthWrite: false })
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), mat, n)
  m.frustumCulled = false
  m.renderOrder = -3
  const at = Array.from({ length: n }, () => {
    const a = (r() - 0.5) * (front ? 2.6 : 6.28), y = front ? (r() - 0.42) * 56 : 2 + r() * 34, d = 40 + r() * 12
    return { x: Math.sin(a) * d, y, z: -Math.cos(a) * d, s: 0.05 + r() * r() * 0.17, p: r() * 6 }
  })
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3()
  scene.add(m)
  return {
    show(k: number) { mat.opacity = k },
    tick(t: number) {
      at.forEach((o, i) => m.setMatrixAt(i, mx.compose(p.set(o.x, o.y, o.z), q, s.setScalar(o.s * (0.7 + 0.5 * Math.sin(t / 500 + o.p))))))
      m.instanceMatrix.needsUpdate = true
    },
  }
}

/** La mer, de nuit : un grand plan et des traits d'eau. */
export function makeSea(scene: THREE.Object3D) {
  const g = new THREE.Group()
  const flat = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.MeshBasicMaterial({ color: 0x302f2b }))
  flat.rotation.x = -Math.PI / 2
  flat.renderOrder = -3
  g.add(flat)
  const r = seeded(5)
  const N = 110
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.03), new THREE.MeshBasicMaterial({ color: 0x8f8a83 }), N)
  dash.frustumCulled = false
  dash.renderOrder = -2
  g.add(dash)
  const at = Array.from({ length: N }, () => ({ x: (r() - 0.5) * 26, z: 7 - r() * 24, l: 0.3 + r() * 0.9, p: r() * 9 }))
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), p = new THREE.Vector3(), s = new THREE.Vector3()
  scene.add(g)
  return {
    root: g,
    tick(t: number) {
      at.forEach((o, i) => {
        const k = Math.sin(t / 900 + o.p)
        dash.setMatrixAt(i, m.compose(p.set(o.x + k * 0.2, 0.01, o.z), q, s.set(o.l * (0.6 + 0.4 * k), 1, 1)))
      })
      dash.instanceMatrix.needsUpdate = true
    },
  }
}

/** Le plateau du jeu, avec sa mare et son décor. */
export function makePlateau(kit: Kit, parent: THREE.Object3D) {
  const root = new THREE.Group() as unknown as THREE.Scene
  parent.add(root)
  const water = createWater(kit)
  root.add(buildPlateau(kit))
  const all: THREE.Object3D[] = []
  const amb = buildAmbience(kit, water, root, o => { all.push(o) })
  amb.reeds.forEach(r => bake(kit, r))
  const skip = new Set<THREE.Object3D>([...amb.pools, ...amb.reeds])
  batch(kit, root, all.filter(o => !skip.has(o) && !((o as THREE.Mesh).geometry instanceof THREE.PlaneGeometry)))
  return { root: root as unknown as THREE.Group, reeds: amb.reeds, tick(t: number) { water.update(t); amb.update(t) } }
}

/** Une loutre qui flotte sur le dos : elle respire ; `look` tourne sa tête vers un point. */
export function makeFloater(kit: Kit, otters: Otters, seed: number, look: Look, light = false) {
  const rig: OtterRig = otters.makeOtter(seed, look)
  bake(kit, rig.root, [rig.body, rig.head, ...rig.paws, rig.chest])
  if (light) rim(kit, rig.root)
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m = new THREE.Matrix4(), p = new THREE.Vector3(), up = new THREE.Vector3(), pq = new THREE.Quaternion()
  const rest = rig.head.quaternion.clone()
  return {
    ...rig,
    /** k = 0 : tête au repos ; 1 : tournée vers `at` */
    look(at: THREE.Vector3, k = 1) {
      rig.root.updateMatrixWorld(true)
      rig.head.getWorldPosition(p)
      rig.head.parent!.getWorldQuaternion(pq)
      // le haut du crâne reste dans le prolongement du corps
      up.set(0.55, 0.85, 0).applyQuaternion(pq)
      m.lookAt(at, p, up)
      q1.setFromRotationMatrix(m)
      q0.copy(pq).invert()
      rig.head.quaternion.copy(rest).slerp(q0.multiply(q1), k)
    },
    breathe(t: number) {
      const b = Math.sin(t / 620)
      rig.body.scale.set(1 - b * 0.006, 1 + b * 0.016, 1 - b * 0.006)
      rig.root.position.y += Math.sin(t / 900) * 0.0006
    },
  }
}
export type Floater = ReturnType<typeof makeFloater>

/** Le plan, dessiné sur un papier. */
export function makePaper() {
  const tex = painted(256, 176, x => {
    x.fillStyle = '#fffdf8'
    x.fillRect(0, 0, 256, 176)
    x.strokeStyle = '#1b1a18'
    x.lineWidth = 7
    x.strokeRect(4, 4, 248, 168)
    x.lineWidth = 4
    x.beginPath()
    x.moveTo(104, 132); x.lineTo(104, 66); x.quadraticCurveTo(116, 40, 128, 28); x.quadraticCurveTo(140, 40, 152, 66); x.lineTo(152, 132); x.closePath()
    x.moveTo(104, 104); x.lineTo(76, 140); x.lineTo(104, 132); x.moveTo(152, 104); x.lineTo(180, 140); x.lineTo(152, 132)
    x.stroke()
    x.beginPath(); x.arc(128, 78, 11, 0, Math.PI * 2); x.stroke()
    x.setLineDash([7, 7])
    x.beginPath(); x.moveTo(150, 34); x.quadraticCurveTo(184, 14, 210, 38); x.stroke()
    x.setLineDash([])
    x.fillStyle = '#1b1a18'
    x.beginPath(); x.arc(220, 44, 7, 0, Math.PI * 2); x.fill()
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }))
}

// ——— la fusée : faite des achats du joueur. Chaque pièce connaît sa place sur le plateau et sa
// place dans la fusée.

export interface Part { obj: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; spin: THREE.Euler; scale: number }
export function makeRocket(kit: Kit, otters: Otters) {
  const { add, black, tone, bowMat, paperMat, stone, stoneTones } = kit
  const root = new THREE.Group()
  const parts: Part[] = []
  const part = (from: [number, number, number], to: [number, number, number], build: (g: THREE.Group) => void, spin: [number, number, number] = [0, 0, 0], scale = 1) => {
    const g = new THREE.Group()
    build(g)
    bake(kit, g)
    rim(kit, g)
    root.add(g)
    parts.push({ obj: g, from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), spin: new THREE.Euler(...spin), scale })
    return g
  }
  // le phare : le corps
  part([4.4, 0, -2.6], [0, 0.9, 0], g => {
    add(new THREE.CylinderGeometry(0.5, 0.72, 2.6, 28), paperMat, g, [0, 1.3, 0])
    ;[0.55, 1.35].forEach(y => add(new THREE.CylinderGeometry(0.735 - y * 0.085, 0.75 - y * 0.085, 0.32, 28), bowMat, g, [0, y, 0]))
    add(new THREE.TorusGeometry(0.25, 0.06, 8, 26), stoneTones[2], g, [0, 2.0, 0.53], [-0.08, 0, 0])
    add(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 24), black, g, [0, 2.0, 0.51], [Math.PI / 2 - 0.08, 0, 0], null, false)
  })
  // le toit du casino : la coiffe
  part([-1.6, 1.9, -5.0], [0, 3.5, 0], g => {
    const prof = [[0.98, 0.02], [0.8, 0.1], [0.5, 0.42], [0.24, 0.86], [0, 1.25]].map(([x, y]) => new THREE.Vector2(x, y))
    add(new THREE.LatheGeometry(prof, 4), tone(0x5f5b55), g, [0, 0, 0], [0, Math.PI / 4, 0])
    ;[0, 1, 2, 3].forEach(k => add(new THREE.ConeGeometry(0.09, 0.34, 6), tone(0x3a3935), g, [Math.cos(k * Math.PI / 2) * 0.98, 0.12, Math.sin(k * Math.PI / 2) * 0.98], [0, 0, k === 0 ? -0.9 : k === 2 ? 0.9 : 0]))
    add(new THREE.SphereGeometry(0.11, 14, 10), tone(0xf3f0ea), g, [0, 1.28, 0])
  })
  // les roues du moulin : les moteurs
  ;[-1, 1].forEach(sd => part([-4.6, 0.7, 1.0 + sd * 0.4], [sd * 0.98, 1.25, 0], g => {
    add(new THREE.TorusGeometry(0.4, 0.06, 8, 26), stoneTones[2], g, [0, 0, 0], [Math.PI / 2, 0, 0])
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 12), bowMat, g, [0, 0, 0])
    for (let k = 0; k < 8; k++) add(new THREE.BoxGeometry(0.34, 0.2, 0.06), paperMat, g, [Math.cos(k * 0.785) * 0.26, 0, Math.sin(k * 0.785) * 0.26], [0, -k * 0.785, 0.4])
    add(new THREE.CylinderGeometry(0.34, 0.5, 0.6, 18), tone(0x3a3935), g, [0, -0.42, 0])
  }))
  // les parasols : les ailerons
  ;[0, 1, 2].forEach(k => {
    const a = k * 2.094 + 0.52
    part([[5.6, 0, 3.4], [-5.4, 0, 3.2], [-4.6, 0, -2.2]][k] as [number, number, number], [Math.cos(a) * 0.86, 0.62, Math.sin(a) * 0.86], g => {
      add(new THREE.ConeGeometry(0.52, 0.95, 8), paperMat, g, [0, 0.2, 0], null, [1, 1, 0.22])
      add(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), black, g, [0, -0.25, 0], null, null, false)
    }, [0, -a, 0])
  })
  // les rochers : le lest, pour être sûr
  ;[-1, 1].forEach(sd => part([sd * 5.6, 0.2, -0.4], [sd * 0.42, 0.62, 0.5], g => { add(new THREE.DodecahedronGeometry(0.34, 0), stone, g, [0, 0, 0], [0.4, sd, 0.2]) }))
  // elle, au hublot
  const pilot = new THREE.Group()
  const h = otters.makeHead(pilot, MOM_LOOK, 7, true)
  h.scale.setScalar(0.62)
  pilot.position.set(0, 2.9, 0.42)
  bake(kit, pilot)
  root.add(pilot)
  pilot.visible = false
  const place = (p: Part, k: number, lift = 0) => {
    p.obj.position.lerpVectors(p.from, p.to, k)
    p.obj.position.y += Math.sin(k * Math.PI) * lift
    p.obj.rotation.set(p.spin.x * k, p.spin.y * k + (1 - k) * (k > 0 ? 3 : 0), p.spin.z * k)
  }
  return {
    root, parts, pilot, place,
    /** tout d'un coup assemblé (ou encore sur le plateau) */
    set(k: number) { parts.forEach(p => place(p, k)); pilot.visible = k >= 1 },
  }
}
export type Rocket = ReturnType<typeof makeRocket>

/** Celle d'en haut : une tête immense et noire, cornue, dont on ne voit que les yeux. */
export function makeShadow() {
  const root = new THREE.Group()
  const dark = new THREE.MeshBasicMaterial({ color: NIGHT, fog: false })
  // l'œil taché : on l'a déjà vu quelque part
  const patch = new THREE.MeshBasicMaterial({ color: 0x57534d, fog: false, transparent: true, opacity: 0 })
  const spot = new THREE.Mesh(new THREE.CircleGeometry(2.5, 36), patch)
  spot.position.set(-3.4, 1.5, 7.5)
  spot.scale.set(1.05, 0.92, 1)
  root.add(spot)
  const edge = new THREE.MeshBasicMaterial({ color: 0xbdb8af, side: THREE.BackSide, fog: false, transparent: true, opacity: 0 })
  const put = (geo: THREE.BufferGeometry, p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, dark)
    m.position.set(...p)
    m.rotation.set(...r)
    m.scale.set(...s)
    const e = new THREE.Mesh(geo, edge)
    e.scale.setScalar(1.018)
    m.add(e)
    root.add(m)
  }
  put(new THREE.SphereGeometry(9, 48, 36), [0, 0, 0], [0, 0, 0], [1.08, 0.98, 0.8])
  ;[-1, 1].forEach(sd => {
    put(new THREE.SphereGeometry(2, 24, 18), [sd * 7.4, 6.2, -1], [0, 0, 0], [1, 1, 0.6])
    // les cornes, en trois morceaux qui se courbent
    put(new THREE.ConeGeometry(1.5, 6, 18), [sd * 4.6, 10.4, 0], [0, 0, sd * -0.3])
  })
  put(new THREE.SphereGeometry(14, 40, 28), [0, -17, -3], [0, 0, 0], [1, 1, 0.7])
  const eyeGeo = (() => {
    const s = new THREE.Shape()
    s.moveTo(-1.7, 0.75)
    s.quadraticCurveTo(0.2, 0.95, 1.7, -0.55)
    s.quadraticCurveTo(-0.4, -0.85, -1.7, 0.75)
    return new THREE.ShapeGeometry(s, 18)
  })()
  const white = new THREE.MeshBasicMaterial({ color: 0xfaf9f6, fog: false, side: THREE.DoubleSide })
  const eyes = [-1, 1].map(sd => {
    const m = new THREE.Mesh(eyeGeo, white)
    m.position.set(sd * 3.4, 1.3, 7.6)
    m.scale.set(-sd, 0.001, 1)
    root.add(m)
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x0e0d0c, fog: false, side: THREE.DoubleSide }))
    pupil.position.set(-0.1, 0.06, 0.05)
    pupil.scale.set(0.5, 1.3, 1)
    m.add(pupil)
    return m
  })
  return {
    root, eyes,
    open(i: number, k: number) { eyes[i].scale.y = Math.max(0.001, k) },
    outline(k: number) { edge.opacity = k; patch.opacity = k * 0.7 },
  }
}

/** Une traînée de galets au sol (le carburant). */
export function makePebbles(kit: Kit, n: number, radius: number) {
  const g = new THREE.Group()
  const r = seeded(33)
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius, s = 0.7 + r() * 0.8
    kit.addPeb(i % 5, kit.stoneTones[i % 3], g, [Math.cos(a) * d, 0.06 * s + Math.max(0, 0.5 - d * 0.25) * r(), Math.sin(a) * d], [0, r() * 6, r() * 0.4], [1.3 * s, 0.7 * s, 1.1 * s])
  }
  bake(kit, g)
  return g
}

export const inkLine = () => new THREE.MeshBasicMaterial({ color: INK })
