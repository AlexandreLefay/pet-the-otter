import * as THREE from 'three'

// ——— Caméra orthographique en orbite autour du plateau.
// `yaw` : rotation (le joueur la fait tourner par quarts de tour) ; élévation un peu plus basse
// que l'isométrie stricte (35,26°) pour accentuer le relief. Visée un peu en avant du centre :
// le bord avant du plateau reste visible en bas, le reste déborde et remplit la zone de jeu.
// Elle sait aussi « cadrer un lieu » (le casino, une table) : focusK glisse de 0 (plateau) à 1.
// Pendant un combat, une couche « cinéma » s'ajoute : caméra plus basse, qui se rapproche de
// celui qui frappe, pivote un peu, et tremble à l'impact.

const ELEVATION = THREE.MathUtils.degToRad(28)
const AIM = 0.85
/** hauteur du cadre (unités du monde) pour un plateau de taille 1 */
const FRAME = 11.2

/** de quoi voir le plateau entier (diagonale, et hauteur avec la vague), pour une mare de taille 1 */
const WHOLE_W = 25, WHOLE_H = 21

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
  /** élévation voulue pour le lieu cadré (le combat se regarde de plus bas) */
  private focusElev = ELEVATION
  private elev = ELEVATION
  // cinéma : point visé en plus, zoom relatif, rotation en plus ; et tremblement
  private readonly cinePt = new THREE.Vector3()
  private readonly cineTarget = new THREE.Vector3()
  private cineK = 0
  private cineKTarget = 0
  private cineZoom = 1
  private cineZoomTarget = 1
  private cineYaw = 0
  private cineYawTarget = 0
  private shakeAmp = 0
  /** plan large : tout le plateau à l'écran (la grande marée), de 0 à 1 */
  private wideK = 0
  private wideTarget = 0
  private readonly shakeOff = new THREE.Vector3()
  private lastW = 0
  private lastH = 0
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
    const e = ease(this.focusK)
    const el = ELEVATION + (this.elev - ELEVATION) * e
    const yaw = this.yaw + this.cineYaw * e
    eye.set(Math.cos(el) * Math.sin(yaw), Math.sin(el), Math.cos(el) * Math.cos(yaw))
    let tx = Math.sin(this.yaw) * AIM * this.scale * (1 - e) + this.curPt.x * e
    let tz = Math.cos(this.yaw) * AIM * this.scale * (1 - e) + this.curPt.z * e
    let ty = 0
    // cinéma : on glisse vers le point d'action
    const c = ease(this.cineK) * e
    tx += (this.cinePt.x - tx) * c
    tz += (this.cinePt.z - tz) * c
    ty += this.cinePt.y * c
    cam.position.set(tx + eye.x * 30 + this.shakeOff.x, ty + eye.y * 30 + this.shakeOff.y, tz + eye.z * 30 + this.shakeOff.z)
    cam.lookAt(tx + this.shakeOff.x, ty + this.shakeOff.y, tz + this.shakeOff.z)
    this.lookDir.copy(eye).setY(eye.y + 0.3).normalize()
  }

  /** Recalcule le cadre (taille du conteneur, zoom). Sur écran étroit, on élargit le cadrage. */
  resize = () => {
    const W = this.el.clientWidth, H = this.el.clientHeight
    if (!W || !H) return
    // (redimensionner le canevas coûte cher : seulement quand sa taille a vraiment changé)
    if (W !== this.lastW || H !== this.lastH) {
      this.renderer.setSize(W, H)
      this.lastW = W
      this.lastH = H
    }
    const as = W / H
    const e = ease(this.focusK)
    const zoom = FRAME * this.scale * (1 - e) + this.curZoom * (1 + (this.cineZoom - 1) * ease(this.cineK)) * e
    this.aim()
    const base = as < 1 ? zoom * Math.min(1.9, 1.15 / as) : zoom
    const fr = base + (Math.max(base, (WHOLE_W * this.scale) / as, WHOLE_H * this.scale) - base) * ease(this.wideK)
    const { cam } = this
    cam.left = (-fr * as) / 2
    cam.right = (fr * as) / 2
    const dy = -this.lift * e * fr
    cam.top = fr / 2 + dy
    cam.bottom = -fr / 2 + dy
    cam.updateProjectionMatrix()
  }

  /** Après un changement de résolution : on redimensionne le canevas. */
  refresh() {
    this.lastW = 0
    this.resize()
  }

  /** Cadre un point du sol avec un zoom donné, ou revient au plateau (pt = null). */
  focus(pt: THREE.Vector3 | null, zoom = this.focusZoom, lift = 0, elevationDeg?: number) {
    this.focusTarget = pt ? 1 : 0
    if (pt) {
      this.focusPt.copy(pt)
      this.focusZoom = zoom
      this.lift = lift
      this.focusElev = elevationDeg === undefined ? ELEVATION : THREE.MathUtils.degToRad(elevationDeg)
    } else this.cinema(null)
  }

  /**
   * Plan de cinéma (combat) : `pt` le point d'action (null : retour au plan large), `zoom`
   * relatif (0,7 = plus près), `yaw` rotation en plus (radians).
   */
  cinema(pt: THREE.Vector3 | null, zoom = 1, yaw = 0) {
    this.cineKTarget = pt ? 1 : 0
    if (pt) {
      this.cineTarget.copy(pt)
      if (this.cineK < 0.02) this.cinePt.copy(pt) // premier plan : on part du bon endroit
    }
    this.cineZoomTarget = pt ? zoom : 1
    this.cineYawTarget = pt ? yaw : 0
  }
  /** Plan large sur le plateau entier, ou retour à la vue habituelle. */
  wide(on: boolean) { this.wideTarget = on ? 1 : 0 }
  /** Secousse d'impact (amplitude en unités du monde). */
  shake(amount: number) { this.shakeAmp = Math.max(this.shakeAmp, amount) }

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
    if (this.wideK !== this.wideTarget) {
      this.wideK = THREE.MathUtils.clamp(this.wideK + Math.sign(this.wideTarget - this.wideK) * dt * 0.9, 0, 1)
      this.resize()
    }
    // cinéma : tout glisse vite (plans courts), la secousse s'amortit
    const cineMoving = Math.abs(this.cineKTarget - this.cineK) > 0.001 || this.cineK > 0 || Math.abs(this.elev - this.focusElev) > 0.0005 || this.shakeAmp > 0
    if (cineMoving) {
      const k = Math.min(1, dt * 5)
      this.cineK += (this.cineKTarget - this.cineK) * k
      if (this.cineK < 0.001 && !this.cineKTarget) this.cineK = 0
      this.cinePt.lerp(this.cineTarget, Math.min(1, dt * 6))
      this.cineZoom += (this.cineZoomTarget - this.cineZoom) * k
      this.cineYaw += (this.cineYawTarget - this.cineYaw) * k
      this.elev += (this.focusElev - this.elev) * Math.min(1, dt * 3)
      this.shakeAmp = this.shakeAmp < 0.002 ? 0 : this.shakeAmp * Math.pow(0.0005, dt)
      this.shakeOff.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2).multiplyScalar(this.shakeAmp)
      this.resize()
    }
  }
}
