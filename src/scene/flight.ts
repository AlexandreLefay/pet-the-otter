import * as THREE from 'three'
import { SLAB } from './layout'

// ——— Le vol à bord du biplan, en vue cockpit.
// Une caméra en perspective, placée à la place de la pilote, regarde par-dessus le capot.
// Le biplan avance tout seul ; on tourne (il s'incline dans le virage), on monte, on descend,
// on accélère. Il ne peut pas sortir du ciel du plateau : au bord, il fait demi-tour tout seul.

export interface FlightInput { left: boolean; right: boolean; up: boolean; down: boolean; boost: boolean }

const SPEED = 3.2
const BOOST = 6.5
const TURN = 1.15 // rad/s
const MIN_Y = 1.0
const MAX_Y = 14

// les touches du vol : flèches, ZQSD (AZERTY) et WASD (QWERTY), Maj pour accélérer
const KEYS: Record<string, keyof FlightInput> = {
  arrowleft: 'left', q: 'left', a: 'left',
  arrowright: 'right', d: 'right',
  arrowup: 'up', z: 'up', w: 'up',
  arrowdown: 'down', s: 'down',
  shift: 'boost',
}

export type Flight = ReturnType<typeof createFlight>

export function createFlight() {
  const cam = new THREE.PerspectiveCamera(70, 1, 0.03, 300)
  const input: FlightInput = { left: false, right: false, up: false, down: false, boost: false }
  const pos = new THREE.Vector3(0, 5, 0)
  let yaw = 0, pitch = 0, roll = 0, speed = SPEED
  let active = false

  const onKey = (down: boolean) => (e: KeyboardEvent) => {
    if (!active) return
    const k = KEYS[e.key.toLowerCase()]
    if (!k) return
    input[k] = down
    e.preventDefault()
  }
  const keyDown = onKey(true), keyUp = onKey(false)
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)

  const eye = new THREE.Vector3(), ahead = new THREE.Vector3(), up = new THREE.Vector3()

  return {
    cam,
    input,
    get active() { return active },
    /** Prend les commandes là où se trouve le biplan. */
    start(plane: THREE.Object3D) {
      plane.updateMatrixWorld(true)
      plane.getWorldPosition(pos)
      // on part face au centre du plateau : la mare, la famille, le casino droit devant
      yaw = Math.atan2(pos.z, -pos.x)
      pitch = 0
      roll = 0
      speed = SPEED
      active = true
    },
    stop() {
      active = false
      Object.keys(input).forEach(k => { input[k as keyof FlightInput] = false })
    },
    /** Fait voler le biplan (G : taille de la mare, pour la limite du ciel). */
    update(plane: THREE.Object3D, dt: number, G: number) {
      const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      yaw -= turn * TURN * dt
      // au bord du plateau, il revient doucement vers le centre
      const limit = (SLAB / 2) * G * 0.95
      const dist = Math.hypot(pos.x, pos.z)
      if (dist > limit) {
        const home = Math.atan2(pos.z, -pos.x)
        let d = home - yaw
        d = Math.atan2(Math.sin(d), Math.cos(d))
        yaw += d * Math.min(1, dt * 1.2 * (dist - limit + 0.5))
      }
      pitch += (((input.up ? 1 : 0) - (input.down ? 1 : 0)) * 0.45 - pitch) * Math.min(1, dt * 3)
      roll += (turn * 0.6 - roll) * Math.min(1, dt * 4)
      speed += ((input.boost ? BOOST : SPEED) - speed) * Math.min(1, dt * 2)
      pos.x += Math.cos(yaw) * Math.cos(pitch) * speed * dt
      pos.z += -Math.sin(yaw) * Math.cos(pitch) * speed * dt
      pos.y = Math.max(MIN_Y, Math.min(MAX_Y, pos.y + Math.sin(pitch) * speed * dt))
      plane.position.copy(pos)
      plane.rotation.set(0, yaw, 0)
      plane.rotateZ(pitch)
      plane.rotateX(roll)
    },
    /** Place la caméra à la place de la pilote, qui regarde par-dessus le capot. */
    place(plane: THREE.Object3D, aspect: number) {
      plane.updateMatrixWorld(true)
      // juste au-dessus de l'aile du haut, à l'aplomb du capot : les ailes filent sur les côtés,
      // et le regard, qui plonge un peu, voit le plateau
      plane.localToWorld(eye.set(0.05, 0.78, 0))
      plane.localToWorld(ahead.set(4.4, -0.45, 0))
      up.set(0, 1, 0).transformDirection(plane.matrixWorld)
      cam.position.copy(eye)
      cam.up.copy(up)
      cam.lookAt(ahead)
      if (Math.abs(cam.aspect - aspect) > 1e-3) {
        cam.aspect = aspect
        cam.updateProjectionMatrix()
      }
    },
    dispose() {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
    },
  }
}
