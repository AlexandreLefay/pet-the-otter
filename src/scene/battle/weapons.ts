import * as THREE from 'three'
import type { Kit } from '../kit'

// ——— Les armes de l'équipe, portées dans le dos et dégainées à chaque coup.
// Chaque arme a sa poignée à l'origine et s'allonge vers +y.
//   la loutre      : une grande lame de bois flotté, plus haute qu'elle
//   le cousin      : sa canne à pommeau, qu'il manie comme une rapière
//   la grand-mère  : une aiguille à tricoter géante et sa pelote
//   la sainte      : une crosse à volute, surmontée d'une petite auréole

export function makeWeapon(kit: Kit, hero: string) {
  const { add, black, tone } = kit
  const g = new THREE.Group()
  if (hero === 'mere') {
    // poignée entourée de lanières, garde, puis une lame large qui s'effile
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 8), tone(0x3a3935), g, [0, 0.13, 0])
    ;[0.05, 0.12, 0.19].forEach(y => add(new THREE.TorusGeometry(0.037, 0.008, 4, 10), black, g, [0, y, 0], [Math.PI / 2, 0, 0], null, false))
    add(new THREE.BoxGeometry(0.3, 0.05, 0.08), tone(0x5f5b55), g, [0, 0.28, 0])
    const blade = new THREE.Shape()
    blade.moveTo(-0.1, 0)
    blade.lineTo(0.1, 0)
    blade.lineTo(0.11, 0.86)
    blade.lineTo(0, 1.08)
    blade.lineTo(-0.11, 0.9)
    blade.closePath()
    const geo = new THREE.ExtrudeGeometry(blade, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 })
    geo.translate(0, 0, -0.0175)
    add(geo, tone(0xe4e1da), g, [0, 0.3, 0])
    // la gorge de la lame, et quelques veines du bois
    add(new THREE.BoxGeometry(0.018, 0.7, 0.05), black, g, [0, 0.66, 0], null, null, false)
    ;[[0.05, 0.55], [-0.06, 0.8], [0.06, 1.0]].forEach(([x, y]) => add(new THREE.BoxGeometry(0.04, 0.006, 0.05), black, g, [x, y, 0], [0, 0, 0.4], null, false))
  } else if (hero === 'cousin') {
    add(new THREE.CylinderGeometry(0.022, 0.018, 0.95, 8), tone(0x3a3935), g, [0, 0.47, 0])
    add(new THREE.SphereGeometry(0.06, 12, 8), tone(0xf3f0ea), g, [0, -0.02, 0])
    add(new THREE.ConeGeometry(0.02, 0.08, 6), tone(0xe4e1da), g, [0, 0.98, 0])
  } else if (hero === 'grandmere') {
    add(new THREE.CylinderGeometry(0.02, 0.012, 1.0, 8), tone(0x8f8a83), g, [0, 0.5, 0])
    add(new THREE.SphereGeometry(0.05, 10, 8), tone(0x5f5b55), g, [0, 0, 0])
    // la pelote, enfilée sur l'aiguille, et son fil qui pend
    const ball = add(new THREE.SphereGeometry(0.11, 14, 10), tone(0xf3f0ea), g, [0.02, 0.32, 0])
    ;[0, 1.1, 2.2].forEach(r => ball.add(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 4, 20), black)).rotation.set(r, r * 0.7, 0))
  } else {
    add(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), tone(0xf3f0ea), g, [0, 0.52, 0])
    add(new THREE.TorusGeometry(0.1, 0.025, 6, 16, Math.PI * 1.4), tone(0xf3f0ea), g, [0.08, 1.08, 0], [0, 0, -0.5])
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 4, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 4, 20), kit.inkMat))
    halo.position.set(0.08, 1.28, 0)
    g.add(halo)
  }
  return g
}

/** Pose de l'arme dans le repère de l'épaule (+z : vers l'adversaire, +y : en haut). */
export interface Pose { y: number; z: number; tilt: number; roll: number }

/** dans le dos, en travers */
export const REST: Pose = { y: -0.1, z: -0.2, tilt: -0.3, roll: 0.7 }
/** levée au-dessus de la tête, prête à frapper */
export const RAISED: Pose = { y: 0.25, z: 0.0, tilt: -1.15, roll: 0 }
/** fin du coup : pointée vers l'avant et vers le bas */
export const STRUCK: Pose = { y: 0.0, z: 0.2, tilt: 1.9, roll: 0 }
/** tenue devant soi, en garde */
export const GUARD: Pose = { y: 0.05, z: 0.25, tilt: 0.25, roll: 1.35 }

/** Mélange deux poses (k de 0 à 1). */
export const blend = (a: Pose, b: Pose, k: number): Pose => ({
  y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, tilt: a.tilt + (b.tilt - a.tilt) * k, roll: a.roll + (b.roll - a.roll) * k,
})

/** Applique une pose à l'arme. */
export function setPose(w: THREE.Object3D, p: Pose) {
  w.position.set(0, p.y, p.z)
  w.rotation.set(p.tilt, 0, p.roll)
}
