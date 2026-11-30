import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { seeded, type Kit } from '../kit'
import { makeRain } from './rain'
import { rim } from './sets'

// ——— La tempête de l'arrivée : pluie, houle, éclairs, nuages, et une tornade de bande dessinée
// (des anneaux empilés qui tournent et se dandinent).

const HEIGHT = 8
/** Rayon de la tornade à la hauteur `y`. */
export const funnelRadius = (y: number) => 0.28 + 0.1 * y + 0.016 * y * y

export function makeStorm(kit: Kit, scene: THREE.Object3D) {
  const r = seeded(19)

  const rain = makeRain(scene)

  // ——— la houle : des dos de vagues qui roulent vers nous
  const humpGeo = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  const waves = Array.from({ length: 6 }, (_, i) => {
    const g = new THREE.Group()
    kit.add(humpGeo, kit.tone(0x57534d), g, [0, 0, 0])
    rim(kit, g)
    g.position.set((r() - 0.5) * 13, -1, 0)
    scene.add(g)
    return { g, at: i / 6, w: 1.6 + r() * 1.8 }
  })

  // ——— la tornade
  const funnel = new THREE.Group()
  funnel.visible = false
  scene.add(funnel)
  const streak = new THREE.MeshBasicMaterial({ color: 0xfaf9f6, fog: false })
  const bands = Array.from({ length: 19 }, (_, i) => {
    const y = (i / 18) * HEIGHT, rad = funnelRadius(y)
    const g = new THREE.Group()
    g.position.y = y + 0.12
    kit.add(new THREE.TorusGeometry(rad * 0.72, rad * 0.34 + 0.08, 12, 34), kit.tone(i % 2 ? 0x8f8a83 : 0xa9a49b), g, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.62])
    const spin = new THREE.Group()
    g.add(spin)
    // les trois traits blancs, en une seule pièce
    spin.add(new THREE.Mesh(mergeGeometries([0, 2.2, 4.1].map((a, k) => new THREE.TorusGeometry(rad * 1.06 + 0.085, 0.022 + rad * 0.012, 5, 18, 0.5 + r() * 0.7)
      .rotateZ(a + r()).rotateX(Math.PI / 2).translate(0, (k - 1) * 0.05, 0))), streak))
    funnel.add(g)
    return { g, spin, y, p: r() * 6 }
  })
  rim(kit, funnel)

  // ——— les nuages, d'où elle descend
  const deck = new THREE.Group()
  deck.visible = false
  scene.add(deck)
  const puff = new THREE.IcosahedronGeometry(1, 3)
  const clouds = Array.from({ length: 16 }, (_, i) => {
    const a = i * 2.4, d = 0.5 + Math.sqrt(i) * 1.3
    const c = new THREE.Group()
    const s = 1.1 + r() * 0.9
    kit.add(puff, kit.tone(i % 3 ? 0x57534d : 0x6b6863), c, [0, 0, 0], null, [s * 1.35, s * 0.62, s])
    const home = new THREE.Vector3(Math.cos(a) * d * 1.5, r() * 0.5, Math.sin(a) * d)
    c.position.copy(home)
    deck.add(c)
    return { c, home, p: r() * 6 }
  })
  rim(kit, deck)
  // ni ombre portée ni ombre reçue : de nuit, on ne les voit pas, et elles doublent le dessin
  ;[funnel, deck, ...waves.map(w => w.g)].forEach(o => o.traverse(c => { c.castShadow = c.receiveShadow = false }))

  // ——— l'éclair
  const bolt = new THREE.Mesh((() => {
    const s = new THREE.Shape()
    ;[[0, 9], [1.5, 9], [0.5, 5.4], [1.7, 5.4], [-0.5, 0], [0.2, 4.2], [-1.1, 4.2]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
    return new THREE.ShapeGeometry(s)
  })(), new THREE.MeshBasicMaterial({ color: 0xfaf9f6, fog: false, side: THREE.DoubleSide }))
  bolt.visible = false
  bolt.renderOrder = -2
  scene.add(bolt)

  let part = 0
  return {
    funnel, bolt,
    /** la pluie : force de 0 à 1, et limite devant l'objectif (gros plans) */
    rain: rain.force,
    set front(z: number) { rain.front = z },
    /** force de la houle, de 0 à 1 */
    swell: 0,
    /** pose la tornade (et ses nuages) */
    put(x: number, z: number, k = 1) {
      funnel.visible = deck.visible = k > 0.01
      funnel.position.set(x, 0, z)
      funnel.scale.set(k, 1, k)
      deck.position.set(x, HEIGHT + 0.5, z)
    },
    /** les nuages s'écartent, de 0 à 1 */
    part(k: number) { part = k },
    /** le centre de la tornade à la hauteur `y`, qui se dandine */
    sway(y: number, t: number) { return Math.sin(t / 330 - y * 0.62) * 0.07 * y },
    strike(x: number, z: number, s = 1) {
      bolt.position.set(x, 0, z)
      bolt.scale.setScalar(s)
      bolt.visible = true
    },
    tick(t: number, dt: number) {
      rain.tick(t)
      waves.forEach(w => {
        w.at = (w.at + dt * 0.11) % 1
        const h = Math.sin(w.at * Math.PI) * this.swell
        w.g.visible = h > 0.02
        w.g.position.z = -15 + w.at * 12.5
        w.g.position.y = -0.06
        w.g.scale.set(w.w, 0.62 * h, 0.5)
      })
      if (!funnel.visible) return
      bands.forEach(b => {
        b.g.position.x = this.sway(b.y, t)
        b.g.position.z = Math.cos(t / 410 - b.y * 0.5) * 0.04 * b.y
        b.g.rotation.z = Math.sin(t / 260 - b.y) * 0.08
        b.spin.rotation.y = -t / (170 + b.y * 26) + b.p
      })
      clouds.forEach(o => {
        o.c.position.copy(o.home).multiplyScalar(1 + part * 2.4)
        o.c.position.y = o.home.y + Math.sin(t / 700 + o.p) * 0.08
        o.c.scale.setScalar(Math.max(0.001, 1 - part))
      })
    },
  }
}
