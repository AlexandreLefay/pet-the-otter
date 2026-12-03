import * as THREE from 'three'
import { ARENA_AT } from '../layout'
import type { Venue } from '../../game/store'
import type { PropCtx, PropDef } from './types'

// ——— L'arène de sable, vue du plateau : on clique dessus pour se battre. Le combat lui-même a
// sa propre scène (scene/battle/stage.ts).

export const ARENA: Record<string, PropDef> = {
  arene: {
    cap: 1,
    build({ kit: { add, black, tone }, scene, spread, places }, _i, g) {
      const sand = tone(0xe9e4da)
      add(new THREE.CylinderGeometry(1.75, 1.85, 0.12, 40), sand, g, [0, 0.06, 0])
      // la corde, tendue entre huit piquets
      const posts = 8
      for (let k = 0; k < posts; k++) {
        const a = (k / posts) * Math.PI * 2
        add(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 6), tone(0x5f5b55), g, [Math.cos(a) * 1.7, 0.3, Math.sin(a) * 1.7])
      }
      const rope = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.016, 4, 64), black)
      rope.rotation.x = Math.PI / 2
      rope.position.y = 0.44
      g.add(rope)
      // traits dans le sable : la ligne de chaque camp
      ;[-0.55, 0.55].forEach(x => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, 1.9), black)
        line.position.set(x, 0.125, 0)
        g.add(line)
      })
      g.position.set(ARENA_AT[0], 0, ARENA_AT[1])
      g.rotation.y = Math.PI / 4 // la ligne de combat est perpendiculaire à la caméra
      g.scale.setScalar(0.9)
      spread(g, true)
      places.arena = g
      return { obj: g, parent: scene, water: false }
    },
  },
}

/** Le lieu à cadrer pour `v` (point du sol et zoom), ou null s'il n'existe pas (pas encore acheté). */
export function venueFocus(ctx: PropCtx, v: Venue): { pt: THREE.Vector3; zoom: number; lift?: number; elevation?: number } | null {
  if (v !== 'arene' || !ctx.places.arena) return null
  // on s'approche de l'arène, puis le combat passe dans sa propre scène
  ctx.places.arena.updateWorldMatrix(true, false) // tout juste construite : pas encore dessinée
  return { pt: ctx.places.arena.getWorldPosition(new THREE.Vector3()), zoom: 4.2, elevation: 20 }
}
