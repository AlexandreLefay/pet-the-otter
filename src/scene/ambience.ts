import * as THREE from 'three'
import { seeded, type Kit, type V3 } from './kit'
import { isFree, outsidePond, SHED_AT } from './layout'
import { makeShed } from './shed'
import { blob, type Water } from './water'

// ——— Le décor gratuit : la mare et ses flaques, rochers, galets, herbes, roseaux, buissons
// et fleurs. Le plateau n'est jamais vide. Tout est placé hors de la mare et des
// constructions, et s'écarte quand la mare grandit (via `spread`).

/** Enregistre un objet dont la position s'écarte avec la mare. */
/** Écarte l'objet quand la mare grandit ; `grow` : il grandit aussi un peu (constructions). */
export type Spread = (o: THREE.Object3D, grow?: boolean) => void

export function buildAmbience(kit: Kit, water: Water, scene: THREE.Scene, spread: Spread) {
  const { add, addPeb, black, toon, stoneTones } = kit

  // la mare et deux petites flaques ; elles s'étirent avec la mare (échelle G)
  const pools = ([[2.4, 1.35, 1, 0.6, 0, 0], [0.26, 1.3, 1, 2, 3.8, 1.9], [0.16, 1, 1, 4, -3.5, 2.2]] as const).map(([R, sx, sz, ph, x, z]) => {
    const geo = blob(R, sx, sz, ph)
    const m = water.surface(geo, 0.02)
    water.shoreline(geo, m)
    m.position.set(x, 0.02, z)
    scene.add(m)
    spread(m)
    return m
  })
  // quelques traits de lumière sur l'eau
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
  ;([[-1.2, -0.9, 0.7], [1.6, 0.9, 0.5], [-0.4, 1.4, 0.4], [2.2, -0.6, 0.35]] as V3[]).forEach(([x, z, l]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.025), shine)
    m.rotation.set(-Math.PI / 2, 0, Math.PI / 4)
    m.position.set(x, 0.024, z)
    scene.add(m)
    spread(m)
  })

  // rochers et galets au bord de l'eau
  const rocks: [number, number, number, V3, number?][] = [
    [-3.4, -1.4, 0.62, [1.3, 0.75, 1]],
    [3.6, 1.2, 0.42, [1, 0.9, 1.2]],
    [1.5, -1.5, 0.3, [1.4, 0.55, 1], 0.03],
    [-1.9, 1.3, 0.22, [1.3, 0.5, 1], 0.03],
  ]
  rocks.forEach(([x, z, r, s0, y]) => {
    const s: V3 = [s0[0], s0[1] * 0.6, s0[2]]
    spread(add(new THREE.DodecahedronGeometry(r, 0), kit.stone, scene, [x, y ?? r * s[1] * 0.55, z], [0.3, x, 0.2], s))
  })
  const rp = seeded(11)
  ;[[-3.0, -0.6], [-2.75, -0.45], [-2.9, -0.25], [3.1, 0.3], [3.35, 2.0], [0.3, 2.6], [0.6, 2.75], [-0.8, -2.5], [2.9, -1.9], [-2.6, 1.9], [1.1, -2.4]].forEach(([x, z], i) => {
    const sc = 0.6 + rp() * 0.8
    spread(addPeb(i % 5, stoneTones[i % 3], scene, [x, 0.04 * sc, z], [0, rp() * 6, 0], [1.35 * sc, 0.5 * sc, (0.9 + rp() * 0.4) * sc]))
  })

  // un emplacement libre au hasard, entre rMin et rMax du centre
  const rAmb = seeded(321)
  const spot = (rMin: number, rMax: number, margin = 0.5): [number, number] => {
    for (let k = 0; k < 40; k++) {
      const a = rAmb() * Math.PI * 2, r = rMin + rAmb() * (rMax - rMin)
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85
      if (outsidePond(x, z, margin) && Math.abs(x) < 7.6 && Math.abs(z) < 7.6 && isFree(x, z)) return [x, z]
    }
    return [6.5, 0]
  }
  const place = (o: THREE.Object3D, x: number, z: number, grow = false) => {
    o.position.set(x, 0, z)
    scene.add(o)
    spread(o, grow)
  }

  // l'atelier, sur ses pilotis, le ponton dans l'eau, la façade vers nous
  const shed = makeShed(kit)
  shed.rotation.y = 0.15
  shed.scale.setScalar(1.3)
  place(shed, ...SHED_AT, true)

  // touffes d'herbe : trois brins d'encre penchés
  const bladeGeo = new THREE.CylinderGeometry(0.006, 0.018, 0.34, 4)
  bladeGeo.translate(0, 0.17, 0)
  for (let i = 0; i < 32; i++) {
    const [x, z] = spot(3.2, 9.8)
    const tuft = new THREE.Group()
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(bladeGeo, black)
      b.rotation.set((rAmb() - 0.5) * 0.6, rAmb() * 3, (k - 1) * 0.35)
      b.scale.setScalar(0.7 + rAmb() * 0.6)
      tuft.add(b)
    }
    place(tuft, x, z)
  }
  // galets épars
  for (let i = 0; i < 26; i++) {
    const [x, z] = spot(3.4, 10)
    const sc = 0.45 + rAmb() * 0.7
    spread(addPeb(i % 5, stoneTones[i % 3], scene, [x, 0.04 * sc, z], [0, rAmb() * 6, 0], [1.3 * sc, 0.5 * sc, (0.9 + rAmb() * 0.4) * sc]))
  }
  // roseaux au bord de l'eau : tiges fines et épis sombres (ils se balancent, cf. update)
  const cattailMat = toon(0x6f6a62)
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.016, 1, 4)
  stemGeo.translate(0, 0.5, 0)
  const cattailGeo = new THREE.CapsuleGeometry(0.045, 0.16, 4, 8)
  const reeds = [[3.3, 1.2], [-3.4, 1.0], [1.4, 2.6], [-1.6, -2.5], [3.0, -1.6], [-2.6, 2.1]].map(([x, z], c) => {
    const grp = new THREE.Group()
    const n = 3 + (c % 3)
    for (let k = 0; k < n; k++) {
      const h = 0.7 + rAmb() * 0.6
      const st = new THREE.Mesh(stemGeo, black)
      st.scale.set(1, h, 1)
      st.position.set((rAmb() - 0.5) * 0.35, 0, (rAmb() - 0.5) * 0.35)
      st.rotation.set((rAmb() - 0.5) * 0.25, 0, (rAmb() - 0.5) * 0.25)
      grp.add(st)
      if (k % 2 === 0) add(cattailGeo, cattailMat, st, [0, 0.82, 0]).scale.set(1, 1 / h, 1)
    }
    grp.userData.sway = c
    place(grp, x * 1.08, z * 1.08)
    return grp
  })
  // petits buissons ronds
  const bushMat = toon(0xc4bfb5)
  const bushGeo = new THREE.SphereGeometry(0.28, 14, 10)
  for (let i = 0; i < 9; i++) {
    const [x, z] = spot(5.2, 9.6, 1)
    const grp = new THREE.Group()
    ;[[0, 0, 0, 1], [0.24, -0.05, 0.1, 0.75], [-0.2, -0.06, 0.12, 0.7]].forEach(([dx, dy, dz, sc]) =>
      add(bushGeo, bushMat, grp, [dx, 0.2 + dy, dz], null, [sc, sc * 0.85, sc]))
    grp.rotation.y = rAmb() * 6
    place(grp, x, z)
  }
  // fleurs blanches dans l'herbe
  const flowerMat = toon(0xffffff)
  const petalSmall = new THREE.SphereGeometry(0.04, 8, 6)
  for (let i = 0; i < 18; i++) {
    const [x, z] = spot(3.4, 9.6)
    const f = new THREE.Group()
    for (let k = 0; k < 5; k++) add(petalSmall, flowerMat, f, [Math.cos(k * 1.26) * 0.05, 0.05, Math.sin(k * 1.26) * 0.05], null, [1, 0.5, 1])
    add(petalSmall, stoneTones[2], f, [0, 0.06, 0], null, [0.6, 0.5, 0.6], false)
    place(f, x, z)
  }

  return {
    /** ils se balancent : dessinés à part du reste du décor */
    reeds,
    /** surfaces d'eau à étirer avec la mare */
    pools,
    /** les roseaux se balancent doucement */
    update(t: number) {
      reeds.forEach(r => { r.rotation.z = Math.sin(t / 1300 + r.userData.sway * 1.7) * 0.05 })
    },
  }
}
