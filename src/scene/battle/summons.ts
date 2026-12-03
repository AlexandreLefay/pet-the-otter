import * as THREE from 'three'
import { bake } from '../bake'
import type { Kit } from '../kit'
import type { Otters } from '../otter'

// ——— Les créatures des appels, et quelques accessoires de techniques.
//   le Loutréviathan        : un serpent de mer à tête de loutre, moustaches et nageoires
//   le Prototype n° 1   : une enclume grande comme une maison, avec une petite hélice (elle ne sert à rien)
//   la Pelote primordiale   : une pelote qui écrase tout, et son fil
//   l'Archiloutre           : une loutre immense, six ailes, des auréoles

const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

/** Le serpent : `coil(u, t)` place ses anneaux, u = 0 (sous l'eau) à 1 (dressé), 2 = il plonge. */
export function makeLeviathan(kit: Kit, otters: Otters) {
  const { add, tone } = kit
  const root = new THREE.Group()
  const skin = tone(0x75716a), belly = tone(0xe4e1da)
  const N = 15
  const segs = Array.from({ length: N }, (_, i) => {
    const g = node(root)
    const k = 1 - Math.abs(i - 5) / 16
    add(new THREE.SphereGeometry(0.85 * k, 18, 14), skin, g, [0, 0, 0], null, [1, 1, 1.1])
    add(new THREE.SphereGeometry(0.72 * k, 16, 12), belly, g, [0, -0.18 * k, 0.3 * k], null, [0.8, 0.9, 1], false)
    // la crête
    add(new THREE.ConeGeometry(0.22 * k, 0.9 * k, 5), tone(0x3a3935), g, [0, 0.5 * k, -0.75 * k], [-0.9, 0, 0], [0.5, 1, 1])
    bake(kit, g)
    return g
  })
  const head = node(root)
  const inner = otters.makeHead(head, { fur: 0x75716a, pale: 0xf3f0ea, paw: 0x5f5b55, eyes: 'round', extra: 'none', ear: 1.1, size: 1, feet: 0 }, 5, true)
  inner.scale.setScalar(3.6)
  ;[-1, 1].forEach(sd => {
    // sourcils de colère, nageoires en éventail, longues moustaches
    add(new THREE.BoxGeometry(0.5, 0.1, 0.12), kit.black, head, [sd * 0.46, 0.55, 1.08], [0, sd * 0.3, sd * 0.45], null, false)
    for (let k = 0; k < 4; k++) add(new THREE.ConeGeometry(0.2, 1.5, 5), tone(0x8f8a83), head, [sd * (1.25 + k * 0.05), 0.75 - k * 0.5, -0.35], [-0.35, 0, sd * (-0.9 - k * 0.4)], [1, 1, 0.25])
    for (let k = 0; k < 2; k++) add(new THREE.CylinderGeometry(0.02, 0.05, 2.4, 5), kit.black, head, [sd * 1.5, -0.45 - k * 0.2, 1.1], [0.5, 0, sd * (1.25 + k * 0.2)], null, false)
  })
  add(new THREE.ConeGeometry(0.25, 1.1, 6), tone(0x3a3935), head, [0, 1.35, -0.2], [-0.5, 0, 0], [0.5, 1, 1])
  bake(kit, head)
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  return {
    root, head,
    /** rise 0 → 1 : il sort de l'eau ; lunge 0 → 1 : la tête fond vers l'avant */
    coil(rise: number, lunge: number, t: number) {
      const at = (i: number, out: THREE.Vector3) => {
        const s = i / N // 0 : la base, 1 : la tête
        const h = rise * 6.2
        const sway = Math.sin(t / 420 + s * 4) * 0.5 * s
        const bow = Math.pow(s, 2.2)
        return out.set(sway + Math.sin(s * 5) * 0.9 * (1 - lunge * 0.6), -4 + h * Math.sin(s * 1.75) * 1.25 + rise * 2.4 - bow * lunge * 3.6, bow * (1.6 + lunge * 6.2))
      }
      segs.forEach((g, i) => {
        at(i, a)
        at(i + 1, b)
        g.position.copy(a)
        g.lookAt(b.add(root.position)) // la crête suit le corps
        g.rotateX(Math.PI * -0.5)
      })
      at(N, head.position)
      head.rotation.set(0.1 + lunge * 0.55, Math.sin(t / 700) * 0.12, Math.sin(t / 520) * 0.06)
    },
  }
}

export function makePrototype(kit: Kit) {
  const { add, black, bowMat, tone } = kit
  const root = new THREE.Group()
  // l'enclume : un pied large, une taille, une table, une bigorne
  add(new THREE.BoxGeometry(3.4, 0.6, 2.4), bowMat, root, [0, 0.3, 0])
  add(new THREE.BoxGeometry(2.0, 1.0, 1.5), bowMat, root, [0, 1.1, 0])
  add(new THREE.BoxGeometry(4.0, 0.9, 2.0), tone(0x57534d), root, [-0.3, 2.05, 0])
  add(new THREE.ConeGeometry(0.95, 2.4, 24), tone(0x57534d), root, [3.0, 2.05, 0], [0, 0, -Math.PI / 2], [1, 1, 0.8])
  add(new THREE.BoxGeometry(4.0, 0.06, 2.02), tone(0xe4e1da), root, [-0.3, 2.5, 0], null, null, false)
  // des rivets, et le numéro peint à la main : un « 1 » de travers
  for (let k = 0; k < 6; k++) add(new THREE.SphereGeometry(0.09, 8, 6), tone(0xe4e1da), root, [-1.9 + k * 0.65, 1.8, 1.02], null, null, false)
  add(new THREE.BoxGeometry(0.16, 0.7, 0.02), tone(0xf3f0ea), root, [-0.2, 1.1, 0.76], [0, 0, 0.15], null, false)
  add(new THREE.BoxGeometry(0.3, 0.12, 0.02), tone(0xf3f0ea), root, [-0.32, 1.38, 0.76], [0, 0, 0.6], null, false)
  // la petite hélice, sur son mât
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), black, root, [-0.3, 2.9, 0], null, null, false)
  ;[0, Math.PI / 2].forEach(a => add(new THREE.BoxGeometry(1.4, 0.06, 0.22), tone(0xf3f0ea), root, [-0.3, 3.3, 0], [0, a + 0.3, 0.15]))
  bake(kit, root)
  return root
}

export function makeYarnBall(kit: Kit, r: number) {
  const root = new THREE.Group()
  kit.add(new THREE.SphereGeometry(r, 34, 24), kit.tone(0xf3f0ea), root, [0, 0, 0])
  for (let i = 0; i < 16; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r * (0.995 - (i % 3) * 0.008), r * 0.022, 5, 56), i % 3 ? kit.tone(0x8f8a83) : kit.black)
    t.rotation.set(i * 1.37, i * 2.11, i * 0.6)
    root.add(t)
  }
  // deux aiguilles plantées
  ;[0.5, -0.4].forEach((z, i) => {
    kit.add(new THREE.CylinderGeometry(r * 0.04, r * 0.015, r * 2.9, 8), kit.tone(0x5f5b55), root, [0, 0, 0], [z, 0, i ? 0.9 : -0.8])
    const tip = new THREE.Vector3(0, r * 1.45, 0).applyEuler(new THREE.Euler(z, 0, i ? 0.9 : -0.8))
    kit.add(new THREE.SphereGeometry(r * 0.1, 12, 8), kit.tone(0x3a3935), root, [tip.x, tip.y, tip.z])
  })
  bake(kit, root)
  return root
}

export function makeArchotter(kit: Kit, otters: Otters) {
  const { add, tone } = kit
  // elle éclaire : des aplats clairs, que la nuit n'assombrit pas
  const light = new THREE.MeshBasicMaterial({ color: 0xfaf7f0 }), soft = new THREE.MeshBasicMaterial({ color: 0xe4e1da })
  const root = new THREE.Group()
  const body = node(root)
  add(new THREE.LatheGeometry(new THREE.SplineCurve([[0.01, -2.2], [1.5, -2.1], [1.75, -1.2], [1.45, 0], [1.0, 0.9], [0.5, 1.4], [0.01, 1.5]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(26), 40), light, body, [0, 0, 0], null, [1, 1, 0.8])
  ;[-1, 1].forEach(sd => {
    add(new THREE.CapsuleGeometry(0.28, 1.3, 6, 16), soft, body, [sd * 1.15, 0.35, 0.75], [-1.0, 0, sd * -0.75])
    add(new THREE.SphereGeometry(0.34, 16, 12), tone(0xa9a49b), body, [sd * 0.42, 0.0, 1.35])
  })
  const head = node(body, 0, 2.1, 0.25)
  const inner = otters.makeHead(head, { fur: 0xd8d3ca, pale: 0xffffff, paw: 0xa9a49b, eyes: 'closed', extra: 'none', ear: 1, size: 1, feet: 0 }, 613, true)
  inner.scale.setScalar(3.1)
  inner.traverse(o => {
    const m = o as THREE.Mesh
    if (m.material instanceof THREE.MeshToonMaterial) m.material = new THREE.MeshBasicMaterial({ color: m.material.color })
  })
  const halos = [1.5, 2.1, 2.8].map((r, i) => {
    const g = node(body, 0, 2.3, -0.7 - i * 0.12)
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }))
    m.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 6, 60), kit.inkMat))
    g.add(m)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 4), kit.tone(0xffffff))
      ray.position.set(Math.cos(a) * (r + 0.25), Math.sin(a) * (r + 0.25), 0)
      ray.rotation.z = a - Math.PI / 2
      if (i !== 1) g.add(ray)
    }
    return g
  })
  // six ailes
  const wings: THREE.Group[] = []
  ;[-1, 1].forEach(sd => [0, 1, 2].forEach(j => {
    const w = node(body, sd * 0.6, 0.9 - j * 0.75, -0.6)
    w.userData = { sd, j }
    for (let k = 0; k < 8; k++) {
      const len = (2.5 - j * 0.35) * (1 - Math.abs(k - 3) * 0.07)
      add(new THREE.SphereGeometry(0.34, 12, 8), k % 2 ? soft : light, w, [sd * (0.45 + k * 0.36), 0.25 - k * 0.04, -0.02 * k], [0, 0, sd * (-0.25 - k * 0.13)], [0.75, len, 0.28])
    }
    bake(kit, w)
    wings.push(w)
  }))
  bake(kit, body, [head, ...wings, ...halos])
  bake(kit, head)
  return {
    root,
    tick(t: number, open: number) {
      halos.forEach((h, i) => { h.rotation.z = (t / 2600) * (i % 2 ? -1 : 1) })
      wings.forEach(w => {
        const { sd, j } = w.userData as { sd: number; j: number }
        w.rotation.z = sd * ((1 - open) * -1.1 + (0.55 - j * 0.5) * open + Math.sin(t / 480 - j * 0.5) * 0.09)
        w.rotation.y = sd * (0.2 + Math.sin(t / 480) * 0.08)
      })
      body.position.y = Math.sin(t / 800) * 0.15
    },
  }
}

const foamMat = new THREE.MeshBasicMaterial({ color: 0xefece5 })
/** Une vague enroulée (largeur en z, avance vers −x). */
export function makeWave(kit: Kit, width: number, h: number) {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(1.5, 0)
  s.bezierCurveTo(1.1, 0.1, 0.75, 0.55, 0.35, 0.9)
  s.bezierCurveTo(0.1, 1.1, -0.35, 1.12, -0.55, 0.86)
  s.bezierCurveTo(-0.62, 0.74, -0.58, 0.64, -0.5, 0.6)
  s.bezierCurveTo(-0.44, 0.76, -0.2, 0.82, -0.1, 0.64)
  s.bezierCurveTo(0.02, 0.42, -0.05, 0.12, -0.3, 0)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 14 })
  geo.translate(0, 0, -width / 2)
  geo.scale(h, h, 1)
  kit.add(geo, foamMat, g, [0, 0, 0])
  // les filets d'eau, sur le dos et dans le creux
  for (let i = 0; i < width * 1.6; i++) {
    const z = -width / 2 + 0.2 + i / 1.6
    ;[[0.62, 0.64, 0.75], [1.0, 0.3, 0.5], [0.0, 0.42, 0.1]].forEach(([x, y, r], k) => kit.add(new THREE.BoxGeometry(0.42 * h, 0.02, 0.035), kit.black, g, [(x + 0.02) * h, y * h + 0.02, z + k * 0.13], [0, 0, -r], null, false))
  }
  const n = Math.max(3, Math.round(width * 2.2))
  for (let i = 0; i < n; i++) {
    const z = -width / 2 + (i + 0.5) * (width / n)
    kit.add(new THREE.SphereGeometry(0.2 * h * (0.8 + ((i * 7) % 5) * 0.1), 12, 9), kit.tone(0xffffff), g, [-0.42 * h + ((i * 5) % 3) * 0.07, 0.9 * h + ((i * 3) % 4) * 0.04, z])
    kit.add(new THREE.SphereGeometry(0.16 * h, 10, 8), kit.tone(0xffffff), g, [-0.3 * h - ((i * 3) % 4) * 0.06, 0.06, z])
  }
  bake(kit, g)
  return g
}

/** Une tasse de tisane fumante. */
export function makeCup(kit: Kit) {
  const g = new THREE.Group()
  kit.add(new THREE.CylinderGeometry(0.2, 0.14, 0.24, 20), kit.tone(0xfaf7f0), g, [0, 0, 0])
  kit.add(new THREE.CylinderGeometry(0.175, 0.175, 0.02, 20), kit.tone(0x8f8a83), g, [0, 0.115, 0], null, null, false)
  kit.add(new THREE.TorusGeometry(0.09, 0.025, 6, 16), kit.tone(0xfaf7f0), g, [0.22, 0, 0])
  bake(kit, g)
  return g
}
