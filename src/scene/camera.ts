import * as THREE from 'three'

// ——— Caméra orthographique en orbite autour du plateau.
// `yaw` : rotation (le joueur la fait tourner par quarts de tour) ; élévation un peu plus basse
// que l'isométrie stricte (35,26°) pour accentuer le relief. Visée un peu en avant du centre :
// le bord avant du plateau reste visible en bas, le reste déborde et remplit la zone de jeu.
// Elle sait aussi « cadrer un lieu » (le casino, une table) : focusK glisse de 0 (plateau) à 1.

const ELEVATION = THREE.MathUtils.degToRad(28)
const AIM = 0.85
/** hauteur du cadre (unités du monde) pour un plateau de taille 1 */
const FRAME = 11.2

/** Courbe douce 0 → 1 (smoothstep). */
const ease = (k: number) => k * k * (3 - 2 * k)

export class CameraRig {
  readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300)
  /** direction vers laquelle les têtes se tournent (un peu au-dessus de la caméra) */
  readonly lookDir = new THREE.Vector3()
  yaw = Math.PI / 4
  yawTarget = this.yaw
  /** taille de la mare : la caméra recule au même rythme que le plateau grandit */
  scale = 1
  /** 0 = vue du plateau, 1 = cadré sur un lieu */
  focusK = 0
  private focusTarget = 0
  private focusZoom = 5.4
  private curZoom = 5.4
  /** le lieu cadré remonte de cette fraction de l'écran (un panneau occupe le bas) */
  private lift = 0
  private readonly focusPt = new THREE.Vector3()
  // point et zoom effectivement cadrés : ils glissent vers focusPt / focusZoom
  private readonly curPt = new THREE.Vector3()
  private readonly eye = new THREE.Vector3()
  private readonly el: HTMLElement
  private readonly renderer: THREE.WebGLRenderer

  constructor(el: HTMLElement, renderer: THREE.WebGLRenderer) {
    this.el = el
    this.renderer = renderer
    this.aim()
    this.resize()
  }

  /** Place la caméra selon yaw, la taille de la mare et le cadrage en cours. */
  aim() {
    const { eye, cam } = this
    eye.set(Math.cos(ELEVATION) * Math.sin(this.yaw), Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.cos(this.yaw))
    const e = ease(this.focusK)
    const tx = Math.sin(this.yaw) * AIM * this.scale * (1 - e) + this.curPt.x * e
    const tz = Math.cos(this.yaw) * AIM * this.scale * (1 - e) + this.curPt.z * e
    cam.position.set(tx + eye.x * 30, eye.y * 30, tz + eye.z * 30)
    cam.lookAt(tx, 0, tz)
    this.lookDir.copy(eye).setY(eye.y + 0.3).normalize()
  }

  /** Recalcule le cadre (taille du conteneur, zoom). Sur écran étroit, on élargit le cadrage. */
  resize = () => {
    const W = this.el.clientWidth, H = this.el.clientHeight
    if (!W || !H) return
    this.renderer.setSize(W, H)
    const as = W / H
    const e = ease(this.focusK)
    const zoom = FRAME * this.scale * (1 - e) + this.curZoom * e
    this.aim()
    const fr = as < 1 ? zoom * Math.min(1.9, 1.15 / as) : zoom
    const { cam } = this
    cam.left = (-fr * as) / 2
    cam.right = (fr * as) / 2
    const dy = -this.lift * e * fr
    cam.top = fr / 2 + dy
    cam.bottom = -fr / 2 + dy
    cam.updateProjectionMatrix()
  }

  /** Cadre un point du sol avec un zoom donné, ou revient au plateau (pt = null). */
  focus(pt: THREE.Vector3 | null, zoom = this.focusZoom, lift = 0) {
    this.focusTarget = pt ? 1 : 0
    if (pt) {
      this.focusPt.copy(pt)
      this.focusZoom = zoom
      this.lift = lift
    }
  }

  /** Tourne la vue en suivant le pointeur (dx en pixels). */
  drag(dx: number) {
    this.yawTarget -= dx * 0.008
    this.yaw = this.yawTarget
    this.aim()
  }
  /** Fin du glisser : on se cale sur le coin le plus proche (45° + k × 90°). */
  snap() {
    this.yawTarget = Math.PI / 4 + Math.round((this.yaw - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2)
  }
  /** Un quart de tour (dir = 1 ou −1). */
  rotate(dir: number) { this.yawTarget += (dir * Math.PI) / 2 }

  /** Fait glisser cadrage et rotation vers leurs cibles. */
  update(dt: number) {
    const moving = this.curPt.distanceToSquared(this.focusPt) > 1e-5 || Math.abs(this.curZoom - this.focusZoom) > 0.002
    if (Math.abs(this.focusTarget - this.focusK) > 0.001 || moving) {
      this.focusK += (this.focusTarget - this.focusK) * Math.min(1, dt * 3.2)
      if (Math.abs(this.focusTarget - this.focusK) < 0.002) this.focusK = this.focusTarget
      // en entrant depuis le plateau, on part directement du lieu visé ; ensuite on glisse
      if (this.focusK < 0.02) { this.curPt.copy(this.focusPt); this.curZoom = this.focusZoom }
      this.curPt.lerp(this.focusPt, Math.min(1, dt * 3.2))
      this.curZoom += (this.focusZoom - this.curZoom) * Math.min(1, dt * 3.2)
      this.resize()
    }
    if (Math.abs(this.yawTarget - this.yaw) > 0.0005) {
      this.yaw += (this.yawTarget - this.yaw) * Math.min(1, dt * 7)
      this.aim()
    }
  }
}
