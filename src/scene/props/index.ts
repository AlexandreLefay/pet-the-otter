import * as THREE from 'three'
import { bake } from '../bake'
import { ARENA } from './arena'
import { CASINO } from './casino'
import { DECOR } from './decor'
import { FAMILY } from './family'
import { PLANE } from './plane'
import type { Prop, PropCtx, PropDef } from './types'
import { WEARABLES } from './wearables'

// ——— Tous les achats visibles, et leur cycle de vie : apparition (chute avec rebond et
// grande onde), animation à chaque image, disparition quand l'achat est retiré.

const ALL: Record<string, PropDef> = { ...WEARABLES, ...DECOR, ...FAMILY, ...CASINO, ...PLANE, ...ARENA }

/**
 * Ordre de construction : le casino passe avant ses tables (elles s'installent dedans),
 * la rivière avant les bateaux (ils la descendent).
 */
const ORDER = ['rocher', 'nenuphar', 'galet', 'amie', 'plume', 'riviere', 'noeud', 'lunettes', 'cousin', 'echarpe', 'couronne', 'collier',
  'bateau', 'parasol', 'cascade', 'avion', 'casino', 'blackjack', 'roulette', 'chohan', 'phare', 'jumeau', 'grandmere', 'sucree', 'sainte',
  'berceuse', 'cape', 'monocle', 'moulin', 'arcenciel', 'voisins', 'arene']

/** Nombre affiché au plus pour chaque achat. */
export const capOf = (kind: string) => ALL[kind]?.cap ?? 0

/** Durée de l'arrivée d'un achat (ms). */
const ARRIVAL_MS = 650
const wp = new THREE.Vector3()

export function createProps(ctx: PropCtx) {
  const { props, places, mom } = ctx

  /**
   * Met la scène en accord avec les achats. `now` : l'heure de la boucle (ms) ; sans
   * animation (au chargement), les achats apparaissent directement à leur place.
   * `afterAdd` est appelé après chaque ajout (pour recaler la mare).
   */
  const sync = (owned: Record<string, number>, now: number, animate: boolean, afterAdd: () => void) => {
    for (const kind of ORDER) {
      const def = ALL[kind]
      const want = Math.min(def.cap, owned[kind] || 0)
      const list = (props[kind] ??= [])
      while (list.length < want) {
        const made = def.build(ctx, list.length, new THREE.Group())
        if (!made) break
        bake(ctx.kit, made.obj) // moins d'appels de dessin, même rendu
        made.parent.add(made.obj)
        if (!animate) afterAdd()
        list.push({ obj: made.obj, born: animate ? now : -1e9, y0: made.obj.position.y, splash: !animate, water: made.water, i: list.length })
      }
      while (list.length > want) {
        const pr = list.pop()!
        pr.obj.removeFromParent()
        ;(pr.obj.userData.link as THREE.Object3D | undefined)?.removeFromParent()
        // les lieux retirés ne sont plus cadrables
        for (const k of ['blackjack', 'roulette', 'chohan'] as const) if (places.games[k] === pr.obj) delete places.games[k]
        if (places.casino === pr.obj) { places.casino = null; places.lanterns.length = 0 }
        if (places.river === pr.obj) places.river = null
        if (places.arena === pr.obj) places.arena = null
      }
    }
  }

  /** Arrivée : chute avec rebond amorti, puis grande onde au contact de l'eau. Vrai tant qu'elle dure. */
  const arriving = (kind: string, pr: Prop, t: number) => {
    const k = (t - pr.born) / ARRIVAL_MS
    const o = pr.obj
    if (k < 1) {
      const b = 1 - Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k)
      o.position.y = pr.y0 + (1 - b) * 2.2
      o.scale.setScalar((o.userData.s0 ??= o.scale.x) * Math.min(1, k * 2.5))
      return true
    }
    if (!pr.splash) {
      pr.splash = true
      o.position.y = pr.y0
      o.scale.setScalar(o.userData.s0 ?? o.scale.x)
      if (pr.water || kind === 'rocher') ctx.ripple(true, o.getWorldPosition(wp))
      // ce qu'elle porte la fait sursauter
      if (o.parent === mom.root || o.parent === mom.body || o.parent === mom.head) {
        ctx.state.squish = 1
        ctx.state.hop = Math.max(ctx.state.hop, 0.6)
      }
    }
    return false
  }

  const animate = (t: number, dt: number) => {
    for (const kind in props) {
      const def = ALL[kind]
      for (const pr of props[kind]) {
        if (arriving(kind, pr, t)) continue
        def.animate?.(ctx, pr, t, dt)
      }
    }
  }

  return { sync, animate }
}
