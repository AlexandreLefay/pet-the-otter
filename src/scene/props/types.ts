import type * as THREE from 'three'
import type { Venue } from '../../game/casino'
import type { Spread } from '../ambience'
import type { Kit } from '../kit'
import type { OtterRig, Otters } from '../otter'
import type { Water } from '../water'
import type { createBattleFx } from '../battle/fx'

export type BattleFx = ReturnType<typeof createBattleFx>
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
  /** la joueuse a commencé à s'asseoir au blackjack (ms) */
  seatStart: number
  /** lancer de roulette en cours */
  spin: { start: number; ms: number; from: number; to: number; ballTo: number } | null
  /** angle de la bille dans le repère de la roue, une fois posée */
  ballRel: number
  /** lancer de dés en cours */
  roll: { start: number } | null
  /** le combat en cours dans l'arène (publié par le panneau de combat) */
  battle: StageView
}

/** Un combattant de l'arène, tel que la scène le montre. */
export interface StageUnit { key: string; side: 'hero' | 'enemy'; model: string; hp: number; maxHp: number; broken: boolean; active: boolean }
/** Les combattants, et le dernier coup à animer (`id` change à chaque coup). */
export interface StageView {
  units: StageUnit[]
  fx: {
    id: number
    actor: string
    targets: string[]
    kind: 'hit' | 'heal' | 'defend'
    /** attaque simple ou technique (les techniques ont leur nom à l'écran) */
    skill?: string
    /** dégâts ou soins de chaque coup, et ce qu'il a provoqué */
    hits: { key: string; amount: number; weak: boolean; broke: boolean; ko: boolean }[]
  } | null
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

/** Les constructions dont d'autres achats ont besoin (le casino accueille les tables). */
export interface Places {
  casino: THREE.Object3D | null
  games: Partial<Record<'blackjack' | 'roulette' | 'chohan', THREE.Object3D>>
  arena: THREE.Object3D | null
  /** le biplan (on peut monter à bord) */
  plane: THREE.Object3D | null
  lanterns: THREE.Object3D[]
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
  /** effets de combat (éclats, chiffres, soins, griffures) */
  battleFx: BattleFx
  /** le vol en vue cockpit */
  flight: Flight
  /** plans de caméra pendant un combat */
  camera: { cinema(pt: THREE.Vector3 | null, zoom?: number, yaw?: number): void; shake(amount: number): void }
}

export interface Built {
  obj: THREE.Object3D
  parent: THREE.Object3D
  water: boolean
}

export interface PropDef {
  /** nombre affiché au plus (au-delà, l'achat compte mais ne se voit plus) */
  cap: number
  build(ctx: PropCtx, i: number, g: THREE.Group): Built | null
  animate?(ctx: PropCtx, pr: Prop, t: number, dt: number): void
}
