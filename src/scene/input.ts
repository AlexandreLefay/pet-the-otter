import * as THREE from 'three'
import type { CameraRig } from './camera'

// ——— Le pointeur : clic ou glisser sur une loutre pour la caresser, clic sur un lieu
// (biplan, arène), clic droit ou molette glissés pour faire tourner le plateau. Au doigt : glisser
// hors d'une loutre fait tourner, et on entre dans un lieu en levant le doigt sans avoir glissé.

/** Posé sur <html> quand le pointeur survole la loutre (le curseur main se met à caresser). */
export const OTTER_HOVER_ATTR = 'data-otter-hover'
/** Posé sur <html> quand le pointeur survole un lieu où l'on peut aller (le curseur main pointe). */
export const PLACE_HOVER_ATTR = 'data-place-hover'
/** une caresse au plus toutes les 140 ms en glissant */
const PET_THROTTLE_MS = 140
/** on ne cherche un lieu sous la souris que toutes les 60 ms */
const PLACE_THROTTLE_MS = 60
/** en deçà, un doigt posé n'a pas glissé (px) */
const TAP_SLACK = 12

export interface PointerHandlers {
  /** formes simples des loutres qu'on peut caresser */
  pettable(): THREE.Object3D[]
  /** un lieu sous le pointeur ? `go` : on y va */
  placeAt(hit: (o: THREE.Object3D) => boolean, go: boolean): boolean
  /** une caresse : forte au clic, légère en glissant */
  pet(e: PointerEvent, strong: boolean): void
  /** un combat est en cours : la scène de combat suit elle-même la souris */
  busy?(): boolean
  /** aux commandes du biplan : le pointeur pilote (x, y de −1 à 1 ; null pour lâcher) */
  steer?: { active(): boolean; set(x: number | null, y?: number): void }
}

export function bindPointer(el: HTMLElement, canvas: HTMLCanvasElement, rig: CameraRig, h: PointerHandlers) {
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const aimAt = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, rig.cam)
  }
  const root = document.documentElement
  const under = (o: THREE.Object3D) => raycaster.intersectObject(o, true).length > 0
  const overOtter = (e: PointerEvent) => {
    aimAt(e)
    return raycaster.intersectObjects(h.pettable(), false).length > 0
  }

  let lastPet = 0, lastPlace = 0, dragging = false, turning = false, turnX = 0, steering = false
  /** doigt posé hors d'une loutre : d'où il part, et s'il a glissé */
  let touch: { x: number; y: number; place: boolean; moved: boolean } | null = null
  const stickAt = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    h.steer?.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const pet = (e: PointerEvent, strong: boolean) => {
    lastPet = performance.now()
    h.pet(e, strong)
  }
  const onDown = (e: PointerEvent) => {
    if (h.busy?.()) return
    // en vol, un bouton maintenu (droit ou gauche) pilote le biplan
    if (h.steer?.active()) {
      steering = true
      stickAt(e)
      e.preventDefault()
      return
    }
    if (e.pointerType === 'touch') {
      if (!e.isPrimary) return
      aimAt(e)
      const place = h.placeAt(under, false)
      if (place || !overOtter(e)) {
        touch = { x: e.clientX, y: e.clientY, place, moved: false }
        turnX = e.clientX
        return
      }
    } else if (e.button === 0) {
      aimAt(e)
      if (h.placeAt(under, true)) {
        root.removeAttribute(PLACE_HOVER_ATTR)
        return
      }
    }
    if (e.button === 1 || e.button === 2) {
      turning = true
      turnX = e.clientX
      e.preventDefault()
      return
    }
    dragging = true
    if (overOtter(e)) pet(e, true)
  }
  // la souris envoie jusqu'à 1 000 événements par seconde : on n'en traite qu'un par image
  let pending: PointerEvent | null = null, frame = 0
  const clearHover = () => { root.removeAttribute(OTTER_HOVER_ATTR); root.removeAttribute(PLACE_HOVER_ATTR) }
  const onMove = (e: PointerEvent) => {
    pending = e
    frame ||= requestAnimationFrame(() => { frame = 0; if (pending) move(pending); pending = null })
  }
  const move = (e: PointerEvent) => {
    if (h.busy?.()) return
    if (steering) { stickAt(e); return }
    if (h.steer?.active()) { clearHover(); return }
    if (touch) {
      if (!e.isPrimary) return
      touch.moved ||= Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > TAP_SLACK
      if (touch.moved) rig.drag(e.clientX - turnX)
      turnX = e.clientX
      return
    }
    if (turning) {
      rig.drag(e.clientX - turnX)
      turnX = e.clientX
      return
    }
    const over = overOtter(e)
    el.style.cursor = over ? (dragging ? 'grabbing' : 'grab') : 'default'
    root.toggleAttribute(OTTER_HOVER_ATTR, over)
    if (dragging) root.removeAttribute(PLACE_HOVER_ATTR)
    else if (performance.now() - lastPlace > PLACE_THROTTLE_MS) {
      lastPlace = performance.now()
      // un lieu passe avant une loutre, comme au clic
      const place = h.placeAt(under, false)
      root.toggleAttribute(PLACE_HOVER_ATTR, place)
      if (place) root.removeAttribute(OTTER_HOVER_ATTR)
    }
    if (!dragging || !over) return
    if (performance.now() - lastPet < PET_THROTTLE_MS) return
    pet(e, false)
  }
  const onUp = (e: PointerEvent) => {
    pending = null
    if (touch && e.isPrimary) {
      const { place, moved } = touch
      touch = null
      if (moved) rig.snap()
      else if (place && e.type === 'pointerup') { aimAt(e); h.placeAt(under, true) }
    }
    if (steering) { steering = false; h.steer?.set(null) }
    dragging = false
    if (turning) rig.snap()
    turning = false
  }
  const noMenu = (e: Event) => e.preventDefault()
  const onLeave = () => { pending = null; if (!h.busy?.()) clearHover() }

  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerleave', onLeave)
  el.addEventListener('contextmenu', noMenu)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)

  return () => {
    cancelAnimationFrame(frame)
    el.removeEventListener('pointerdown', onDown)
    el.removeEventListener('pointermove', onMove)
    el.removeEventListener('pointerleave', onLeave)
    el.removeEventListener('contextmenu', noMenu)
    onLeave()
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }
}
