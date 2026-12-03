import * as THREE from 'three'
import { seeded, type Kit } from '../kit'
import { makeRain } from './rain'
import { makeRollers } from './rollers'
import type { Sea } from './sea'
import { rim } from './sets'
import { HEIGHT, makeTornado, swayAt } from './tornado'

// ——— La tempête de l'arrivée : pluie, éclairs, nuages, et la tornade (tornado.ts).

export function makeStorm(kit: Kit, scene: THREE.Object3D, sea: Sea) {
  const r = seeded(19)

  const rain = makeRain(scene, sea)
  const rollers = makeRollers(kit, scene, sea)

  const tornado = makeTornado(scene, sea)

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
  deck.traverse(c => { c.castShadow = c.receiveShadow = false })

  // ——— l'éclair
  const bolt = new THREE.Mesh((() => {
    const s = new THREE.Shape()
    ;[[0, 9], [1.5, 9], [0.5, 5.4], [1.7, 5.4], [-0.5, 0], [0.2, 4.2], [-1.1, 4.2]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
    return new THREE.ShapeGeometry(s)
  })(), new THREE.MeshBasicMaterial({ color: 0xfaf9f6, fog: false, side: THREE.DoubleSide }))
  bolt.visible = false
  bolt.renderOrder = -2
  scene.add(bolt)

  let part = 0, wet = 0, twister = 0
  return {
    funnel: tornado.root, bolt,
    /** la pluie : force de 0 à 1, et limite devant l'objectif (gros plans) */
    rain(k: number) {
      wet = k
      rain.force(k)
    },
    /** la pluie, de 0 à 1 */
    get wet() { return wet },
    /** la tornade, de 0 (absente) à 1 (toute proche) : pour le son */
    get twister() { return tornado.root.visible ? twister : 0 },
    set front(z: number) { rain.front = z },
    /** pose la tornade (et ses nuages) */
    put(x: number, z: number, k = 1) {
      tornado.put(x, z, k)
      twister = k * (0.35 + 0.65 * Math.min(1, Math.max(0, (z + 24) / 17)))
      deck.visible = k > 0.01
      deck.position.set(x, HEIGHT + 0.5, z)
    },
    /** les nuages s'écartent, de 0 à 1 */
    part(k: number) { part = k },
    /** le centre de la tornade à la hauteur `y`, qui se dandine */
    sway: swayAt,
    strike(x: number, z: number, s = 1) {
      bolt.position.set(x, 0, z)
      bolt.scale.setScalar(s)
      bolt.visible = true
    },
    tick(t: number) {
      rollers.tick(t)
      if (!deck.visible) return
      clouds.forEach(o => {
        o.c.position.copy(o.home).multiplyScalar(1 + part * 2.4)
        o.c.position.y = o.home.y + Math.sin(t / 700 + o.p) * 0.08
        o.c.scale.setScalar(Math.max(0.001, 1 - part))
      })
    },
  }
}
