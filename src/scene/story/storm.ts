import * as THREE from 'three'
import { seeded, type Kit } from '../kit'
import { makeRain } from './rain'
import type { Sea } from './sea'
import { rim } from './sets'
import { HEIGHT, makeTornado, swayAt } from './tornado'

// ——— La tempête de l'arrivée : pluie, éclairs, nuages, et la tornade (tornado.ts).

export function makeStorm(kit: Kit, scene: THREE.Object3D, sea: Sea) {
  const r = seeded(19)

  const rain = makeRain(scene, sea)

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

  // ——— l'éclair : retracé à chaque coup (`strike`), un canal qui zigzague au hasard en descendant,
  // de plus en plus fin, avec des branches qui s'en détachent et meurent en l'air ; un cœur blanc
  // et une lueur large et douce autour
  const bolt = new THREE.Group()
  bolt.visible = false
  bolt.renderOrder = -2
  scene.add(bolt)
  const core = new THREE.MeshBasicMaterial({ color: 0xfaf9f6, fog: false, side: THREE.DoubleSide })
  // la lueur : un dégradé en travers du ruban, nul sur les bords
  const soft = new THREE.DataTexture(new Uint8Array(Array.from({ length: 64 }, (_, i) => { const v = (i / 63 - 0.5) * 2; return [255, 255, 255, Math.round(255 * Math.exp(-v * v * 5) * (1 - v * v))] }).flat()), 1, 64)
  soft.needsUpdate = true
  const halo = new THREE.MeshBasicMaterial({ color: 0xe8e4dc, map: soft, fog: false, side: THREE.DoubleSide, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })
  /** Un ruban le long d'une ligne brisée, de la largeur w0 à w1. */
  const ribbon = (pts: THREE.Vector2[], w0: number, w1: number) => {
    const v: number[] = [], uv: number[] = [], idx: number[] = []
    pts.forEach((p, i) => {
      uv.push(0, 0, 0, 1)
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1
      const w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2
      v.push(p.x - (dy / l) * w, p.y + (dx / l) * w, 0, p.x + (dy / l) * w, p.y - (dx / l) * w, 0)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
  }
  /** Une ligne qui avance de `from` dans la direction `dir`, en zigzags de longueur irrégulière. */
  const channel = (from: THREE.Vector2, dir: number, length: number, jag: number) => {
    const pts = [from.clone()]
    let p = from.clone(), a = dir, left = length
    while (left > 0) {
      const step = Math.min(left, 0.18 + Math.random() * 0.45)
      a = dir + (Math.random() - 0.5) * jag
      p = p.clone().add(new THREE.Vector2(Math.cos(a) * step, Math.sin(a) * step))
      pts.push(p)
      left -= step
    }
    return pts
  }
  const draw = () => {
    bolt.children.slice().forEach(c => { bolt.remove(c); (c as THREE.Mesh).geometry.dispose() })
    // le tronc, du nuage (9) jusqu'à la mer
    const trunk = channel(new THREE.Vector2(0, 9), -Math.PI / 2 + (Math.random() - 0.5) * 0.3, 9.6, 1.5)
    const lines: { pts: THREE.Vector2[]; w: number }[] = [{ pts: trunk, w: 0.2 }]
    // des branches, plus nombreuses en haut, qui partent en biais vers le bas
    const n = 4 + Math.floor(Math.random() * 4)
    for (let i = 0; i < n; i++) {
      const at = trunk[Math.floor(Math.random() * trunk.length * 0.75)]
      const sd = Math.random() < 0.5 ? -1 : 1
      const br = channel(at, -Math.PI / 2 + sd * (0.5 + Math.random() * 0.6), 0.8 + Math.random() * 2.4, 1.3)
      lines.push({ pts: br, w: 0.09 })
      // et parfois une brindille au bout
      if (Math.random() < 0.5) lines.push({ pts: channel(br[Math.floor(br.length / 2)], -Math.PI / 2 - sd * 0.6, 0.4 + Math.random() * 0.8, 1.4), w: 0.035 })
    }
    lines.forEach(({ pts, w }) => {
      bolt.add(new THREE.Mesh(ribbon(pts, w, w * 0.35), core))
      const glow = new THREE.Mesh(ribbon(pts, w * 6, w * 2.5), halo)
      glow.position.z = -0.01
      bolt.add(glow)
    })
    bolt.children.forEach(c => { c.renderOrder = -2 })
  }

  let part = 0, wet = 0, twister = 0
  const api = {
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
      draw()
      bolt.position.set(x, 0, z)
      bolt.scale.setScalar(s)
      bolt.visible = true
    },
    tick(t: number) {
      if (!deck.visible) return
      clouds.forEach(o => {
        o.c.position.copy(o.home).multiplyScalar(1 + part * 2.4)
        o.c.position.y = o.home.y + Math.sin(t / 700 + o.p) * 0.08
        o.c.scale.setScalar(Math.max(0.001, 1 - part))
      })
    },
  }
  // en développement, `window.__storm.strike(x, z)` montre un éclair
  if (import.meta.env.DEV) (window as { __storm?: typeof api }).__storm = api
  return api
}
