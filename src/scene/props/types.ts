import type * as THREE from 'three'
import type { Venue } from '../../game/store'
import type { Spread } from '../ambience'
import type { Kit } from '../kit'
import type { OtterRig, Otters } from '../otter'
import type { Water } from '../water'
import type { Flight } from '../flight'

// ——— Contrat commun des achats visibles dans la scène.
// Chaque achat (« kind ») a sa définition : combien on en montre au plus, comment le construire,
// et, s'il bouge, comment l'animer à chaque image.

/** État de la scène partagé entre la boucle et les achats (modifiable). */
export interface SceneState {
  /** taille de la mare : 1 au départ, grandit avec la famille */
  G: number
  /** lieu cadré par la caméra */
  venue: Venue
  /** cap de la mère (radians) */
  heading: number
  /** la mère se tasse (caresse, chatouille) : 1 → 0 */
  squish: number
  /** petit saut de la mère : 1 → 0 */
  hop: number
  /** achats actuels */
  owned: Record<string, number>
  /** la plume chatouille jusqu'à ce moment (ms) */
  tickleUntil: number
  nextTickle: number
}

/** Un achat posé dans la scène. */
export interface Prop {
  obj: THREE.Object3D
  /** moment de l'apparition (ms) : il tombe du ciel puis rebondit */
  born: number
  y0: number
  splash: boolean
  /** posé sur l'eau : une grande onde quand il touche la surface */
  water: boolean
  /** rang parmi les achats du même type */
  i: number
}

/** Les constructions dont d'autres achats ont besoin (l'onsen accueille ses ajouts). */
export interface Places {
  /** l'onsen (identifiant d'achat `casino`, gardé pour les sauvegardes) */
  casino: THREE.Object3D | null
  arena: THREE.Object3D | null
  /** le biplan (on peut monter à bord) */
  plane: THREE.Object3D | null
  river: THREE.Object3D | null
}

/** Ce qu'un achat peut utiliser pour se construire et s'animer. */
export interface PropCtx {
  kit: Kit
  otters: Otters
  water: Water
  scene: THREE.Scene
  plateau: THREE.Group
  /** la mère */
  mom: OtterRig
  spread: Spread
  state: SceneState
  places: Places
  props: Record<string, Prop[]>
  /** trajectoire de chaque amie (calculée par la bande) */
  swims: Map<THREE.Object3D, { h: number }>
  /** tourne une tête vers la caméra */
  gaze(head: THREE.Object3D): void
  /** une onde sur l'eau */
  ripple(big: boolean, at?: THREE.Vector3): void
  /** le vol en vue cockpit */
  flight: Flight
}

export interface Built {
  obj: THREE.Object3D
  parent: THREE.Object3D
  water: boolean
}

export interface PropDef {
  /** nombre affiché au plus (au-delà, l'achat compte mais ne se voit plus) */
  cap: number
  /** false : pas de chute à l'arrivée (l'achat s'anime tout de suite, il gère sa propre apparition) */
  drop?: boolean
  build(ctx: PropCtx, i: number, g: THREE.Group): Built | null
  animate?(ctx: PropCtx, pr: Prop, t: number, dt: number): void
}
