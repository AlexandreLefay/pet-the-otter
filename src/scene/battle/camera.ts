import * as THREE from 'three'

// ——— La caméra de combat, en perspective : elle glisse d'un plan à l'autre (ou coupe net),
// penche, tremble à l'impact, et respire doucement entre les coups.

export interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number }

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }

export class BattleCamera {
  readonly cam = new THREE.PerspectiveCamera(30, 1, 0.1, 160)
  private cur: Shot = { pos: v(0, 3, 12), look: v(0, 0.6, 0), fov: 30, roll: 0 }
  private goal: Shot = { pos: v(0, 3, 12), look: v(0, 0.6, 0), fov: 30, roll: 0 }
  private rate = 4
  private amp = 0
  private punchK = 0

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

  /** écran en hauteur : 0 (paysage) à 1 (téléphone tenu droit) */
  private tallK = 0
  private w = 1
  private h = 1
  /** décalage de l'image pour éviter le menu (pixels, vers le haut), et où il va */
  private pad = 0
  private padTo = 0
  /** téléphone tenu droit : les camps se serrent */
  get upright() { return this.tallK > 0.5 }
  /** recul de la brume */
  get far() { return 1 + this.tallK * 0.9 }
  /** L'interface couvre `bottom` pixels en bas et `top` en haut : l'action se cadre entre les deux. */
  cover(bottom: number, top: number) { this.padTo = bottom - top }

  resize(w: number, h: number) {
    this.w = w
    this.h = Math.max(1, h)
    this.cam.aspect = w / this.h
    this.tallK = smooth((1.25 - w / this.h) / 0.55)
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
    this.pad += (this.padTo - this.pad) * (1 - Math.exp(-dt * 6))
    // en paysage on regarde les deux camps de profil ; en hauteur, on tourne derrière les loutres :
    // les ennemis sont au fond, l'équipe devant, et les plans serrés restent presque de profil
    const { tallK } = this
    const off = cam.position.copy(cur.pos).sub(cur.look)
    const d = off.length()
    // (les plans qui regardent le fond de l'arène, aux appels, gardent leur angle)
    const away = smooth((d - 6.5) / 5)
    const wide = away * smooth((4.6 + cur.look.z) / 2.4)
    const a = tallK * (0.32 + 0.86 * wide)
    const x = off.x * Math.cos(a) + off.z * Math.sin(a), z = off.z * Math.cos(a) - off.x * Math.sin(a)
    off.set(x, off.y + tallK * d * (0.06 + 0.24 * wide), z).multiplyScalar(1 + tallK * (0.85 - 0.5 * away))
    cam.position.add(cur.look)
    cam.position.x += Math.sin(t / 2600) * 0.07
    cam.position.y += Math.sin(t / 3100) * 0.04
    cam.position.addScaledVector(v(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), this.amp * 2)
    cam.lookAt(cur.look)
    cam.rotateZ(cur.roll + (Math.random() - 0.5) * this.amp * 0.12)
    cam.fov = cur.fov * (1 - this.punchK * 0.08) * (1 + tallK * 0.26)
    if (Math.abs(this.pad) > 1) cam.setViewOffset(this.w, this.h, 0, this.pad / 2, this.w, this.h)
    else if (cam.view) cam.clearViewOffset()
    cam.updateProjectionMatrix()
  }
}
