import * as THREE from 'three'

// ——— La caméra de combat, en perspective : elle glisse d'un plan à l'autre (ou coupe net),
// penche, tremble à l'impact, et respire doucement entre les coups.

export interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number }

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** largeur / hauteur pour laquelle les plans sont composés ; plus étroit, on recule */
const ASPECT = 1.5

export class BattleCamera {
  readonly cam = new THREE.PerspectiveCamera(30, 1, 0.1, 160)
  private cur: Shot = { pos: v(0, 3, 12), look: v(0, 0.6, 0), fov: 30, roll: 0 }
  private goal: Shot = { pos: v(0, 3, 12), look: v(0, 0.6, 0), fov: 30, roll: 0 }
  private rate = 4
  private amp = 0
  private punchK = 0
  private aspect = 1

  /** Glisse vers un plan (`rate` : plus grand = plus vite). */
  to(pos: THREE.Vector3, look: THREE.Vector3, fov = 30, rate = 4, roll = 0) {
    this.goal = { pos: pos.clone(), look: look.clone(), fov, roll }
    this.rate = rate
  }
  /** Coupe net sur un plan. */
  cut(pos: THREE.Vector3, look: THREE.Vector3, fov = 30, roll = 0) {
    this.to(pos, look, fov, 4, roll)
    this.cur = { pos: pos.clone(), look: look.clone(), fov, roll }
  }
  shake(n: number) { this.amp = Math.max(this.amp, n) }
  /** Petit coup de zoom à l'impact. */
  punch(n = 1) { this.punchK = Math.max(this.punchK, n) }

  /** recul des plans sur un écran étroit (1 : aucun) */
  get far() { return Math.min(2.1, Math.max(1, ASPECT / this.aspect)) }

  resize(w: number, h: number) {
    this.aspect = w / Math.max(1, h)
    this.cam.aspect = this.aspect
  }

  tick(t: number, dt: number) {
    const { cur, goal, cam } = this
    const k = 1 - Math.exp(-dt * this.rate)
    cur.pos.lerp(goal.pos, k)
    cur.look.lerp(goal.look, k)
    cur.fov += (goal.fov - cur.fov) * k
    cur.roll += (goal.roll - cur.roll) * k
    this.amp = this.amp < 0.002 ? 0 : this.amp * Math.pow(0.0015, dt)
    this.punchK = this.punchK < 0.01 ? 0 : this.punchK * Math.pow(0.002, dt)
    const { far } = this
    cam.position.copy(cur.pos).sub(cur.look).multiplyScalar(far).add(cur.look)
    cam.position.x += Math.sin(t / 2600) * 0.07
    cam.position.y += Math.sin(t / 3100) * 0.04
    cam.position.addScaledVector(v(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), this.amp * 2)
    cam.lookAt(cur.look)
    cam.rotateZ(cur.roll + (Math.random() - 0.5) * this.amp * 0.12)
    cam.fov = cur.fov * (1 - this.punchK * 0.08)
    cam.updateProjectionMatrix()
  }
}
