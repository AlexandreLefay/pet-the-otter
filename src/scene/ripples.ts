import * as THREE from 'three'
import { INK } from './kit'

// ——— Ondes à la surface : des anneaux d'encre irréguliers qui s'élargissent et s'effacent.
// Elles ne se dessinent que sur l'eau (test du stencil écrit par les surfaces d'eau).

/** une caresse au plus toutes les 650 ms dessine un rond (cliquer vite n'en empile pas) */
const RING_EVERY_MS = 650

type Ripple = { follow?: THREE.Object3D; m: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; t: number; big: boolean; s0: number; asp: number; life: number }

export function createRipples(scene: THREE.Scene) {
  const ringGeos = [0, 1, 2, 3].map(k => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 80; i++) {
      const t = (i / 80) * Math.PI * 2
      const r = 1 + 0.05 * Math.sin(3 * t + k * 1.7) + 0.035 * Math.sin(5 * t + k)
      pts.push(new THREE.Vector3(Math.cos(t) * r, 0, Math.sin(t) * r))
    }
    return new THREE.BufferGeometry().setFromPoints(pts)
  })
  const ripples: Ripple[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()

  /**
   * Une onde en `at`, orientée au hasard ; sans `at`, autour de `origin` et dans son axe.
   * Une grande onde est suivie d'une petite.
   */
  const spawn = (big: boolean, origin: THREE.Object3D, at?: THREE.Vector3) => {
    const mat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.4, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc })
    const m = new THREE.Line(ringGeos[(Math.random() * 4) | 0], mat)
    m.renderOrder = 2
    const c = at ?? origin.position
    m.position.set(c.x + (Math.random() - 0.5) * 0.4, 0.025, c.z + (Math.random() - 0.5) * 0.3)
    m.rotation.y = (at ? Math.random() * 6 : origin.rotation.y) + (Math.random() - 0.5) * 0.4
    scene.add(m)
    ripples.push({ m, t: 0, big, s0: 0.55 + Math.random() * (big ? 0.8 : 0.6), asp: 1.3 + Math.random() * 0.6, life: big ? 1.4 + Math.random() * 0.6 : 2 + Math.random() * 1.5 })
    if (big) {
      const id = setTimeout(() => { timers.delete(id); spawn(false, origin, at) }, 160)
      timers.add(id)
    }
  }

  // rond de caresse : une ellipse nette, sans irrégularité
  const calm = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2
    return new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
  }))
  let lastRing = -Infinity
  /** Caresse : un seul rond fin, centré sur la loutre et qui la suit, jamais plus de deux à la fois. */
  const ring = (around: THREE.Object3D) => {
    const now = performance.now()
    if (now - lastRing < RING_EVERY_MS) return
    lastRing = now
    const mat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc })
    const m = new THREE.Line(calm, mat)
    m.renderOrder = 2
    m.position.set(around.position.x, 0.025, around.position.z)
    scene.add(m)
    ripples.push({ follow: around, m, t: 0, big: false, s0: 0.85, asp: 1.45, life: 1.25 })
  }
  /** Un rond de caresse est en cours : on n'ajoute pas d'onde au hasard par-dessus. */
  const busy = () => performance.now() - lastRing < 1600

  const update = (dt: number) => {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]
      // pendant les caresses, les ondes au hasard s'effacent plus vite : il ne reste que le rond
      r.t += dt * (!r.follow && busy() ? 2.5 : 1)
      const k = r.t / r.life
      if (r.follow) {
        // il part vite, ralentit et s'efface
        const e = 1 - (1 - Math.min(1, k)) ** 2, s = r.s0 + e * 0.95
        r.m.position.set(r.follow.position.x, 0.025, r.follow.position.z)
        r.m.rotation.y = r.follow.rotation.y
        r.m.scale.set(s * r.asp, 1, s)
        r.m.material.opacity = 0.42 * (1 - k) * Math.min(1, k * 8)
        if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); ripples.splice(i, 1) }
        continue
      }
      const s = r.s0 + k * (r.big ? 1.5 : 0.8)
      r.m.scale.set(s * r.asp, 1, s)
      r.m.material.opacity = 0.38 * (1 - k) * Math.min(1, k * 6)
      if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); ripples.splice(i, 1) }
    }
  }

  const dispose = () => timers.forEach(clearTimeout)

  return { spawn, ring, busy, update, dispose }
}
