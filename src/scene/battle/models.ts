import * as THREE from 'three'
import type { Kit } from '../kit'
import { lookFor, MOM_LOOK, type OtterRig, type Otters } from '../otter'

// ——— Les combattants de l'arène : les quatre loutres de l'équipe (debout, chacune avec son
// détail) et les chapardeurs dessinés à l'encre (mouette, crabe, raton laveur, Grand Goéland).

// ——— les loutres de l'équipe : debout, chacune avec son détail
export function makeHero(kit: Kit, otters: Otters, model: string) {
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
export function makeEnemy(kit: Kit, model: string) {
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
