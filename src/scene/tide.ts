import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { TIDE_COVER_MS, TIDE_HOLD_MS, TIDE_MS } from '../game/tideTiming'
import type { CameraRig } from './camera'
import type { Kit } from './kit'
import type { Prop } from './props/types'

// ——— La grande marée : une vague énorme arrive du fond, déferle sur tout le plateau en
// emportant les achats, recouvre l'écran (c'est là que la partie repart de zéro), puis s'en va
// vers nous et laisse le plateau nu. La loutre, elle, passe dessous sans s'inquiéter.
// Les dimensions sont pour un cadre de 11,2 unités de haut ; tout est mis à l'échelle de la vue.

/** hauteur de la masse d'eau, longueur (elle doit couvrir tout l'écran), largeur */
const H = 3.4, LENGTH = 44, WIDTH = 44
/** position du front : départ hors de l'écran, écran couvert, arrivée (traîne sortie) */
const FROM = -14, COVER = 23, HOLD = 25, TO = 60
/** hauteur de l'eau à la distance `rel` du front (négative derrière lui) */
const top = (rel: number) => {
  const rise = THREE.MathUtils.smoothstep(rel, -LENGTH, -LENGTH + 7)
  return H * rise * (0.9 + 0.75 * THREE.MathUtils.smoothstep(rel, -5, 0))
}
/** ondulation du front sur sa largeur */
const wobble = (x: number) => Math.sin(x * 0.38) * 0.55 + Math.sin(x * 0.93 + 1) * 0.25

/** emportés autrement que par le courant (surfaces d'eau) : simplement recouverts */
const STAY = new Set(['riviere', 'voisins'])

interface Swept { obj: THREE.Object3D; pos: THREE.Vector3; rot: THREE.Euler; z0: number; lag: number; spin: number; link?: THREE.Object3D; linkShown: boolean }

export function createTide(kit: Kit, scene: THREE.Scene, rig: CameraRig) {
  const dir = new THREE.Vector3()
  const swept = new Map<THREE.Object3D, Swept>()
  let wave: THREE.Group | null = null
  let startAt = 0, scale = 1, active = false, near = 0

  /** Construit la vague (au premier usage seulement). */
  const build = () => {
    const g = new THREE.Group()
    // profil : le dos de la vague, la crête qui s'enroule, le creux, puis le pied
    const shape = new THREE.Shape()
    shape.moveTo(-LENGTH, 0)
    for (let k = 1; k <= 60; k++) { const rel = -LENGTH + (LENGTH * k) / 60; shape.lineTo(rel, top(rel)) }
    shape.bezierCurveTo(1.4, H * 1.68, 2.9, H * 1.5, 3.0, H * 1.0)
    shape.bezierCurveTo(2.3, H * 1.25, 0.8, H * 1.15, 0.5, H * 0.6)
    shape.bezierCurveTo(0.4, H * 0.25, 0.9, 0.1, 2.0, 0)
    shape.closePath()
    const raw = new THREE.ExtrudeGeometry(shape, { depth: WIDTH, steps: 60, bevelEnabled: false, curveSegments: 10 })
    raw.translate(0, 0, -WIDTH / 2)
    raw.rotateY(-Math.PI / 2) // le profil avance vers +z, la largeur suit x
    raw.deleteAttribute('uv')
    raw.deleteAttribute('normal')
    const geo = mergeVertices(raw)
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      p.setXYZ(i, x, y * (1 + 0.06 * Math.sin(x * 0.5 + z * 0.4)), z + wobble(x))
    }
    geo.computeVertexNormals()
    const body = kit.add(geo, kit.toon(0xdfdbd4), g, [0, 0, 0])
    body.castShadow = body.receiveShadow = false
    // traits d'encre qui courent sur le dos de la vague
    for (let k = 0; k < 13; k++) {
      const rel = -0.8 - k * k * 0.22 - k * 0.5
      const from = -WIDTH / 2 + ((k * 7.3) % 9), len = 12 + ((k * 5) % 9)
      for (let x0 = from; x0 < WIDTH / 2; x0 += len + 5) {
        const pts = Array.from({ length: 9 }, (_, i) => {
          const x = x0 + (len * i) / 8
          const z = rel + wobble(x) + Math.sin(x * 1.1 + k) * 0.2
          return new THREE.Vector3(x, top(rel) * (1 + 0.06 * Math.sin(x * 0.5 + rel * 0.4)) + 0.06, z)
        })
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.035, 4), k % 3 ? kit.black : kit.feather))
      }
    }
    // l'écume : des boules blanches sur la lèvre de la crête, et au pied
    const foam = new THREE.SphereGeometry(0.42, 12, 9)
    for (let k = 0; k < 44; k++) {
      const x = -WIDTH / 2 + k + 0.5
      const r = 0.7 + ((k * 37) % 10) / 14
      const lip = kit.add(foam, kit.feather, g, [x, H * (1.06 + ((k * 13) % 7) / 40), 2.75 + wobble(x)], null, [r, r * 0.8, r])
      const foot = kit.add(foam, kit.feather, g, [x + 0.4, 0.15, 2.1 + wobble(x + 0.4)], null, [r * 0.9, r * 0.6, r])
      lip.castShadow = foot.castShadow = false
    }
    return g
  }

  /** Où en est le front (en unités de la vague), `ms` après le départ. */
  const frontAt = (ms: number) => {
    if (ms < TIDE_COVER_MS) return FROM + (COVER - FROM) * Math.pow(ms / TIDE_COVER_MS, 1.2)
    if (ms < TIDE_COVER_MS + TIDE_HOLD_MS) return COVER + (HOLD - COVER) * ((ms - TIDE_COVER_MS) / TIDE_HOLD_MS)
    const k = Math.min(1, (ms - TIDE_COVER_MS - TIDE_HOLD_MS) / (TIDE_MS - TIDE_COVER_MS - TIDE_HOLD_MS))
    return HOLD + (TO - HOLD) * k * k * (3 - 2 * k)
  }

  /** Remet à leur place les objets emportés (la partie vient de repartir de zéro). */
  const release = () => {
    swept.forEach(s => {
      s.obj.position.copy(s.pos)
      s.obj.rotation.copy(s.rot)
      if (s.link) s.link.visible = s.linkShown
    })
    swept.clear()
  }

  const stop = () => {
    if (!active) return
    active = false
    release()
    if (wave) scene.remove(wave)
    rig.cam.near = near
    rig.cam.updateProjectionMatrix()
  }

  return {
    start() {
      stop()
      wave ??= build()
      const { cam } = rig
      scale = (cam.top - cam.bottom) / 11.2
      // elle vient du fond, droit vers nous
      wave.rotation.y = rig.yaw
      wave.scale.setScalar(scale)
      dir.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw))
      scene.add(wave)
      // la vague passe « derrière » la caméra orthographique : on recule le plan de coupe
      near = cam.near
      cam.near = -400
      cam.updateProjectionMatrix()
      startAt = performance.now()
      active = true
    },
    stop,
    release,
    /** Avance la vague et emporte les achats (après leur propre animation). */
    update(t: number, props: Record<string, Prop[]>) {
      if (!active || !wave) return
      const ms = Math.max(0, t - startAt)
      const front = frontAt(ms) * scale
      wave.position.copy(dir).multiplyScalar(front)
      wave.position.y = -0.02 + Math.sin(t / 160) * 0.04
      // le sol gronde quand elle déferle
      if (ms < TIDE_MS * 0.85) rig.shake(0.015 + 0.04 * Math.min(1, ms / TIDE_COVER_MS))
      // une fois l'écran couvert, la partie repart de zéro : plus rien à emporter
      if (ms > TIDE_COVER_MS) return
      for (const kind in props) {
        if (STAY.has(kind)) continue
        for (const pr of props[kind]) {
          const o = pr.obj
          if (o.parent !== scene) continue
          let s = swept.get(o)
          if (!s) {
            // l'avion tourne autour du centre : c'est sa position à lui qui compte
            const at = (o.userData.plane as THREE.Object3D | undefined)?.position ?? o.position
            const z0 = at.dot(dir)
            if (z0 > front + 1.6 * scale) continue
            const link = o.userData.link as THREE.Object3D | undefined
            s = { obj: o, pos: o.position.clone(), rot: o.rotation.clone(), z0, lag: Math.random() * 1.4, spin: 1 + Math.random() * 2, link, linkShown: !!link?.visible }
            if (link) link.visible = false
            swept.set(o, s)
          }
          const pushed = Math.max(0, front + (1.6 - s.lag) * scale - s.z0)
          const k = Math.min(1, pushed / (3 * scale))
          o.position.copy(s.pos).addScaledVector(dir, pushed)
          if (o.userData.plane) continue // il tourne déjà sur lui-même
          // il monte dans le rouleau et tourne sur lui-même
          o.position.y += k * H * scale * (0.5 + 0.25 * Math.sin(t / 170 + s.spin * 5))
          o.rotation.set(s.rot.x + pushed * 0.12 * s.spin, s.rot.y + pushed * 0.05, s.rot.z + Math.sin(t / 210 + s.spin) * 0.5 * k)
        }
      }
    },
  }
}
