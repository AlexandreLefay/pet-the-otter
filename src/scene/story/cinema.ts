import * as THREE from 'three'
import { cineAnchors, cineUi, NO_UI, type Bubble, type BubbleKind, type CineKind } from '../../game/cineBus'
import { createFx } from '../battle/fx'
import type { Kit } from '../kit'
import type { Otters } from '../otter'
import type { Script } from '../script'
import { engineer } from './engineer'
import { intro } from './intro'
import { outro } from './outro'
import { prelude } from './prelude'
import { revolution } from './revolution'
import { createPages, type Panel } from './pages'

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
  /** dans une case : l'angle vaut pour le petit côté, sans recul */
  inPanel = false
  to(pos: THREE.Vector3, look: THREE.Vector3, fov = 30, rate = 2) { this.toPos.copy(pos); this.toLook.copy(look); this.toFov = fov; this.rate = rate }
  cut(pos: THREE.Vector3, look: THREE.Vector3, fov = 30) { this.to(pos, look, fov); this.pos.copy(pos); this.look.copy(look); this.fov = fov }
  /** téléphone tenu droit */
  get narrow() { return this.aspect < 1 && !this.inPanel }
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
    const least = this.inPanel ? 1 : 1.25
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(this.aspect < least ? (half * least) / this.aspect : half))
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
  /** téléphone tenu droit */
  readonly narrow: boolean
  /** Découpe l'écran en cases (vide : plein écran). `show(i)` les fait entrer. */
  page(panels: Panel[]): void
  show(i: number): void
  /** Une bulle, un récitatif, une onomatopée. Renvoie son numéro, pour `hush`. */
  say(kind: BubbleKind, text: string, o?: SayOptions): number
  /** Enlève une bulle (ou toutes). */
  hush(id?: number): void
}
export interface SayOptions {
  /** celui qui parle : un objet, ou un point du décor */
  at?: THREE.Object3D | THREE.Vector3
  off?: [number, number]
  /** la case où il se trouve */
  panel?: number
  size?: number
  tilt?: number
  corner?: Bubble['corner']
}
/** Le temps de lire. */
export const reading = (text: string) => 0.6 + text.length * 0.038

export function createCinema(kit: Kit, otters: Otters, renderer: THREE.WebGLRenderer, el: HTMLElement) {
  let scene: THREE.Scene | null = null
  let script: Script | null = null
  let stage: Stage | null = null
  let done: (() => void) | null = null
  let clock = 0, W = 0, H = 0
  let ticks: ((t: number, dt: number) => void)[] = []
  let cam = new CineCam()
  const pages = createPages(renderer)
  let voices: { id: number; at: THREE.Object3D | THREE.Vector3; panel: number }[] = []
  let ids = 0
  const tmp = new THREE.Vector3()

  const strip = (root: THREE.Object3D) => {
    root.traverse(o => { (o as THREE.Mesh).geometry?.dispose() })
  }
  const stop = () => {
    if (!scene) return
    strip(scene)
    // un script interrompu range ce qu'il a ouvert (musique, textures)
    script?.return()
    scene = null
    script = null
    stage = null
    ticks = []
    voices = []
    cineAnchors.clear()
    pages.dispose()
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
      get narrow() { return el.clientWidth < el.clientHeight },
      page(panels) {
        panels.forEach(p => { p.cam.inPanel = true })
        pages.set(panels, el.clientWidth, el.clientHeight)
      },
      show(i) { pages.show(i) },
      say(voice, text, o = {}) {
        const id = ++ids
        if (o.at) voices.push({ id, at: o.at, panel: o.panel ?? -1 })
        cineUi.set({ bubbles: [...cineUi.get().bubbles, { id, kind: voice, text, off: o.off ?? [0, 0], size: o.size ?? 0.1, tilt: o.tilt ?? -8, corner: o.corner ?? 'tl' }] })
        return id
      },
      hush(id) {
        voices = id === undefined ? [] : voices.filter(v => v.id !== id)
        cineUi.set({ bubbles: id === undefined ? [] : cineUi.get().bubbles.filter(b => b.id !== id) })
      },
    }
    script = { intro, engineer, boss: prelude, revolution, outro }[kind](stage)
  }
  return {
    play,
    /** Passe la fin de l'animation. */
    skip() { if (!script) return; const f = done; done = null; stop(); f?.() },
    get active() { return !!scene },
    frame(dt: number) {
      if (!scene || !script || !stage) return
      const w = el.clientWidth, h = el.clientHeight
      if (w !== W || h !== H) { W = w; H = h; cam.resize(w, h); pages.resize(w, h) }
      clock += dt * 1000
      const over = script.next(dt).done
      ticks.forEach(f => f(clock, dt))
      stage.fx.tick(dt)
      cam.tick(clock, dt)
      if (pages.on) pages.frame(scene, clock, dt)
      else renderer.render(scene, cam.cam)
      // les bulles suivent ceux qui parlent
      voices.forEach(v => {
        if (v.at instanceof THREE.Vector3) tmp.copy(v.at)
        else v.at.getWorldPosition(tmp)
        if (v.panel >= 0) pages.project(tmp, v.panel)
        else {
          tmp.project(cam.cam)
          tmp.set((tmp.x + 1) / 2, (1 - tmp.y) / 2, 0)
        }
        cineAnchors.set(v.id, { x: tmp.x * w, y: tmp.y * h })
      })
      if (over) { const f = done; done = null; stop(); f?.() }
    },
    stop,
  }
}
export type Cinema = ReturnType<typeof createCinema>
