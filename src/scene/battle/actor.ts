import * as THREE from 'three'
import type { Kit } from '../kit'

// ——— Ce que le metteur en scène attend d'un combattant, quel que soit son modèle.

/** Attitudes jouées par les combattants. */
export type PoseName =
  | 'idle' | 'ready' | 'run' | 'windup' | 'strike' | 'upper' | 'throw' | 'cast' | 'sing'
  | 'defend' | 'hurt' | 'tired' | 'victory' | 'charge' | 'fly' | 'dive'

export interface Actor {
  /** posé au sol, regarde vers +z */
  root: THREE.Group
  height: number
  /** hauteur du point d'impact, et largeur */
  hitY: number
  radius: number
  /** pour les animations d'histoire : la tête, la main droite, l'arme */
  parts?: { head: THREE.Object3D; hand: THREE.Object3D; weapon: THREE.Object3D; wings?: THREE.Object3D[] }
  /** prend une attitude (`speed` : plus grand = plus sec) */
  pose(name: PoseName, speed?: number): void
  /** change d'allure (phases d'un chef) */
  form?(k: number): void
  /** anime l'attitude (t en ms, dt en s) */
  tick(t: number, dt: number): void
}

/** Un jeu de valeurs qui glisse vers sa cible. */
export class Spring {
  private cur: Record<string, number> = {}
  private goal: Record<string, number> = {}
  private speed = 10
  set(goal: Record<string, number>, speed = 10) {
    this.goal = goal
    this.speed = speed
  }
  step(dt: number) {
    const k = 1 - Math.exp(-dt * this.speed)
    for (const n in this.goal) {
      const c = this.cur[n] ?? this.goal[n]
      this.cur[n] = c + (this.goal[n] - c) * k
    }
    return this.cur
  }
}

/** Une bande de tissu (cape, ruban, écharpe) : une chaîne de lattes qui flotte derrière (−z). */
export function makeCloth(kit: Kit, parent: THREE.Object3D, w: number, len: number, n: number, color: number, taper = 1) {
  const links: THREE.Group[] = []
  let node: THREE.Object3D = parent
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group()
    g.position.y = i ? -len / n : 0
    node.add(g)
    const k = 1 + (taper - 1) * ((i + 0.5) / n)
    kit.add(new THREE.BoxGeometry(w * k, len / n + 0.02, 0.025), kit.tone(color), g, [0, -len / n / 2, 0])
    links.push(g)
    node = g
  }
  return {
    links,
    /** `lift` : soulevé par la vitesse (0 : pend, 1 : à l'horizontale) */
    tick(t: number, lift: number, phase = 0) {
      links.forEach((g, i) => {
        g.rotation.x = (i ? 0.1 : 0.12 + lift * 1.1) + Math.sin(t / 260 - i * 0.9 + phase) * (0.07 + lift * 0.16)
      })
    },
  }
}
export type Cloth = ReturnType<typeof makeCloth>
