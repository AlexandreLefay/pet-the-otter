import * as THREE from 'three'
import { cineUi, NO_UI, type CineKind } from '../../game/cineBus'
import { createFx } from '../battle/fx'
import type { Kit } from '../kit'
import type { Otters } from '../otter'
import type { Script } from '../script'
import { intro } from './intro'
import { outro } from './outro'

// ——— Les animations d'histoire : l'arrivée et la fin. Elles ont leur propre monde, construit à la
// demande et jeté ensuite ; elles sont dessinées à la place du plateau.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Caméra de cinéma : elle glisse ou coupe, et élargit son angle sur les écrans étroits. */
export class CineCam {
  readonly cam = new THREE.PerspectiveCamera(30, 1, 0.1, 220)
  private pos = V(0, 2, 8)
  private look = V(0, 0, 0)
  private toPos = V(0, 2, 8)
  private toLook = V(0, 0, 0)
  private fov = 30
  private toFov = 30
  private rate = 2
  private amp = 0
  private aspect = 1.6
  to(pos: THREE.Vector3, look: THREE.Vector3, fov = 30, rate = 2) { this.toPos.copy(pos); this.toLook.copy(look); this.toFov = fov; this.rate = rate }
  cut(pos: THREE.Vector3, look: THREE.Vector3, fov = 30) { this.to(pos, look, fov); this.pos.copy(pos); this.look.copy(look); this.fov = fov }
  /** téléphone tenu droit */
  get narrow() { return this.aspect < 1 }
  shake(n: number) { this.amp = Math.max(this.amp, n) }
  resize(w: number, h: number) { this.aspect = w / Math.max(1, h); this.cam.aspect = this.aspect }
  tick(t: number, dt: number) {
    const k = 1 - Math.exp(-dt * this.rate)
    this.pos.lerp(this.toPos, k)
    this.look.lerp(this.toLook, k)
    this.fov += (this.toFov - this.fov) * k
    this.amp = this.amp < 0.002 ? 0 : this.amp * Math.pow(0.01, dt)
    const { cam } = this
    // écran étroit : on recule aussi, les bords comptent
    cam.position.copy(this.pos).sub(this.look).multiplyScalar(this.narrow ? 1.3 : 1).add(this.look).addScaledVector(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), this.amp)
    cam.position.x += Math.sin(t / 2100) * 0.03
    cam.lookAt(this.look)
    // l'angle horizontal reste au moins celui d'un cadre 1,25 : rien ne sort de l'image
    const half = Math.tan(THREE.MathUtils.degToRad(this.fov / 2))
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(this.aspect < 1.25 ? (half * 1.25) / this.aspect : half))
    cam.fov = Math.min(cam.fov, 78)
    cam.updateProjectionMatrix()
  }
}

/** Ce dont disposent les scripts. */
export interface Stage {
  kit: Kit
  otters: Otters
  scene: THREE.Scene
  cam: CineCam
  fx: ReturnType<typeof createFx>
  /** horloge (ms) */
  readonly clock: number
  /** couleur du fond, et lumière (1 = plein jour) */
  paper(color: number, k?: number): void
  light(k: number): void
  /** appelé à chaque image */
  every(f: (t: number, dt: number) => void): void
  /** vide le plateau de tournage avant un nouveau décor */
  clear(): void
  ui: typeof cineUi.set
}

export function createCinema(kit: Kit, otters: Otters, renderer: THREE.WebGLRenderer, el: HTMLElement) {
  let scene: THREE.Scene | null = null
  let script: Script | null = null
  let stage: Stage | null = null
  let done: (() => void) | null = null
  let clock = 0, W = 0, H = 0
  let ticks: ((t: number, dt: number) => void)[] = []
  let cam = new CineCam()

  const strip = (root: THREE.Object3D) => {
    root.traverse(o => { (o as THREE.Mesh).geometry?.dispose() })
  }
  const stop = () => {
    if (!scene) return
    strip(scene)
    scene = null
    script = null
    stage = null
    ticks = []
    kit.thin(1)
    cineUi.set(NO_UI)
  }
  const play = (kind: CineKind, onDone: () => void) => {
    stop()
    const world = scene = new THREE.Scene()
    const bg = new THREE.Color(0xfaf9f6)
    world.background = bg
    const ambient = new THREE.AmbientLight(0xffffff, 1.25)
    const sun = new THREE.DirectionalLight(0xffffff, 1.9)
    sun.position.set(-6, 11, 6)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.0006
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 })
    world.add(ambient, sun)
    let fx = createFx(kit, world)
    cam = new CineCam()
    W = 0
    clock = 0
    done = onDone
    kit.thin(0.55)
    const c = new THREE.Color()
    stage = {
      kit, otters, scene: world, cam,
      get fx() { return fx },
      get clock() { return clock },
      paper(color, k = 1) { bg.lerp(c.set(color), k) },
      light(k) { ambient.intensity = 0.45 + 0.8 * k; sun.intensity = 0.5 + 1.4 * k },
      every(f) { ticks.push(f) },
      clear() {
        fx.clear()
        ticks = []
        world.children.slice().forEach(o => { if (o !== ambient && o !== sun) { world.remove(o); strip(o) } })
        fx = createFx(kit, world)
      },
      ui: cineUi.set,
    }
    script = (kind === 'intro' ? intro : outro)(stage)
  }
  return {
    play,
    /** Passe la fin de l'animation. */
    skip() { if (!script) return; const f = done; done = null; stop(); f?.() },
    get active() { return !!scene },
    frame(dt: number) {
      if (!scene || !script || !stage) return
      const w = el.clientWidth, h = el.clientHeight
      if (w !== W || h !== H) { W = w; H = h; cam.resize(w, h) }
      clock += dt * 1000
      const over = script.next(dt).done
      ticks.forEach(f => f(clock, dt))
      stage.fx.tick(dt)
      cam.tick(clock, dt)
      renderer.render(scene, cam.cam)
      if (over) { const f = done; done = null; stop(); f?.() }
    },
    stop,
  }
}
export type Cinema = ReturnType<typeof createCinema>
