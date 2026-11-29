// ——— Disposition du plateau (coordonnées à la taille de départ, G = 1 ; tout s'écarte avec G).
// La mare est une ellipse de 3,4 × 2,6. Les constructions ont leur emplacement réservé :
// le décor d'ambiance les évite, et en développement on vérifie qu'elles ne se chevauchent
// pas et ne tombent pas dans la mare.

/** Côté du plateau carré. */
export const SLAB = 16.5

/** Le casino occupe le fond du plateau. */
export const CASINO_AT: [number, number] = [-1.5, -5.2]
/** L'arène de sable, devant à droite du casino. */
export const ARENA_AT: [number, number] = [3.2, -5.6]
/** Parasols plantés autour de la mare. */
export const PARASOLS: [number, number][] = [[-3.9, -1.0], [4.3, 4.0], [-6.2, 3.6], [6.2, -0.9], [-4.6, 6.0], [-1.2, 4.4]]
/** Rochers achetés, au bord de la flaque (x, z, rayon). */
export const ROCKS: [number, number, number][] = [[-6.6, 0.4, 0.42], [4.5, -0.5, 0.36], [1.6, -3.4, 0.3], [2.6, 2.8, 0.34],
  [-6.6, -1.8, 0.5], [6.4, 1.6, 0.46], [-3.2, 4.6, 0.38], [7.0, -5.8, 0.4], [-7.6, 1.6, 0.34], [7.4, -2.8, 0.36], [3.6, 6.6, 0.42], [5.6, -6.0, 0.44]]
/** Nénuphars, sur l'eau. */
export const PADS: [number, number][] = [[2.3, 0.9], [-2.5, -0.3], [0.9, -1.8], [-1.1, 1.7], [2.7, -1.1], [-2.1, 1.1], [1.6, 1.9], [-1.7, -1.6], [2.9, 0.1], [-2.9, 0.6], [0.2, 2.2], [0.4, -2.2]]

/** Emplacements occupés par les constructions (nom, x, z, rayon). */
const RESERVED: [string, number, number, number][] = [
  ['casino', CASINO_AT[0], CASINO_AT[1], 2.5], ['phare', 4.8, -2.3, 0.8], ['moulin', -4.7, 1.0, 1.1], ['voisins', 1.4, 4.9, 1.6], ['arene', ARENA_AT[0], ARENA_AT[1], 1.7],
  ...PARASOLS.map(([x, z]): [string, number, number, number] => ['parasol', x, z, 0.8]),
]

/** Le point est-il loin de toutes les constructions ? */
export const isFree = (x: number, z: number, pad = 0.3) => RESERVED.every(([, rx, rz, r]) => Math.hypot(x - rx, z - rz) > r + pad)
/** Le point est-il hors de la mare (avec une marge) ? */
export const outsidePond = (x: number, z: number, margin = 0.5) => (x / (3.4 + margin)) ** 2 + (z / (2.6 + margin)) ** 2 > 1

/** Garde-fou de développement : deux constructions ne se chevauchent pas, ni ne sont dans la mare. */
export function checkLayout() {
  RESERVED.forEach(([a, ax, az, ar], i) => {
    if (!outsidePond(ax, az, 0)) console.warn(`[plateau] ${a} est dans la mare`)
    RESERVED.slice(i + 1).forEach(([b, bx, bz, br]) => { if (Math.hypot(ax - bx, az - bz) < ar + br) console.warn(`[plateau] ${a} chevauche ${b}`) })
  })
}
