// ——— Disposition du plateau (coordonnées à la taille de départ, G = 1 ; tout s'écarte avec G).
// La mare est une ellipse de 3,4 × 2,6. Les constructions ont leur emplacement réservé :
// le décor d'ambiance les évite, et en développement on vérifie qu'elles ne se chevauchent
// pas et ne tombent pas dans la mare.

/** Côté du plateau carré. */
export const SLAB = 16.5

/** L'onsen (achat `casino`) occupe le fond du plateau. */
export const ONSEN_AT: [number, number] = [-2.3, -5.4]
/** L'arène de sable, devant à droite (entre le ruisseau de la cascade et les voisins). */
export const ARENA_AT: [number, number] = [5.0, 6.0]
/** L'atelier de la loutre, une cabane sur pilotis au bord de la flaque (décor gratuit). */
export const SHED_AT: [number, number] = [1.05, -3.35]
/** L'ingénieur flotte au bout de son ponton. */
export const ENGINEER_AT: [number, number] = [1.75, -1.3]
/** Parasols plantés autour de la mare. */
export const PARASOLS: [number, number][] = [[-3.9, -1.0], [-1.2, 6.8], [-6.2, 3.6], [6.2, -0.9], [-4.6, 6.0], [-1.2, 4.4]]
/** Rochers achetés, au bord de la flaque (x, z, rayon). */
export const ROCKS: [number, number, number][] = [[-6.6, 0.4, 0.42], [4.5, -0.5, 0.36], [2.4, -2.8, 0.3], [2.6, 2.8, 0.34],
  [-6.6, -1.8, 0.5], [6.4, 1.6, 0.46], [-3.2, 4.6, 0.38], [7.0, -5.8, 0.4], [-7.6, 1.6, 0.34], [7.4, -2.8, 0.36], [2.6, 7.2, 0.42], [5.6, -6.0, 0.44]]
/** Nénuphars, sur l'eau. */
export const PADS: [number, number][] = [[2.3, 0.9], [-2.5, -0.3], [0.9, -1.8], [-1.1, 1.7], [2.7, -1.1], [-2.1, 1.1], [1.6, 1.9], [-1.7, -1.6], [2.9, 0.1], [-2.9, 0.6], [0.2, 2.2], [0.4, -2.2]]

/** L'eau qui coule : la rivière (achat) et le ruisseau qui file vers la cascade (achat). Les bateaux
 * suivent les mêmes points (boats.ts), le décor les évite ; aucune construction ne s'y pose. */
export const RIVER: [number, number][] = [[-8.25, -5.4], [-7.2, -4.85], [-6.0, -4.2], [-4.7, -3.3], [-3.4, -2.5], [-2.4, -1.75]]
export const STREAM: [number, number][] = [[3.6, 1.15], [4.8, 1.8], [6.0, 2.7], [6.9, 3.6], [7.7, 4.25], [8.25, 4.6]]
/** demi-largeur de l'eau, avec une marge */
const WATER_W = 0.7

/** Emplacements occupés par les constructions (nom, x, z, rayon). */
const RESERVED: [string, number, number, number][] = [
  ['onsen', ONSEN_AT[0], ONSEN_AT[1], 2.3], ['phare', 4.8, -2.3, 1.1], ['moulin', -4.7, 1.0, 1.1], ['voisins', 1.4, 4.9, 1.6], ['arene', ARENA_AT[0], ARENA_AT[1], 1.7], ['atelier', SHED_AT[0], SHED_AT[1], 0.9],
  ...PARASOLS.map(([x, z]): [string, number, number, number] => ['parasol', x, z, 0.8]),
]

/** Le point est-il loin de toutes les constructions ? */
export const isFree = (x: number, z: number, pad = 0.3) => RESERVED.every(([, rx, rz, r]) => Math.hypot(x - rx, z - rz) > r + pad)
/** Le point est-il hors de la mare (avec une marge) ? */
export const outsidePond = (x: number, z: number, margin = 0.5) => (x / (3.4 + margin)) ** 2 + (z / (2.6 + margin)) ** 2 > 1

/** Distance d'un point à une ligne brisée (rivière, ruisseau). */
const toPath = (x: number, z: number, path: [number, number][]) => {
  let best = Infinity
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i]
    const dx = bx - ax, dz = bz - az
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k))
  }
  return best
}

/** Ce qui se chevauche sur le plateau : constructions entre elles, dans la mare, sur l'eau qui coule,
 * ou sous un rocher ou un parasol achetés. Vide si tout va bien (vérifié par les tests). */
export function layoutProblems() {
  const out: string[] = []
  const half = SLAB / 2
  RESERVED.forEach(([a, ax, az, ar], i) => {
    if (!outsidePond(ax, az, ar * 0.5)) out.push(`${a} est dans la mare`)
    if (Math.abs(ax) + ar > half || Math.abs(az) + ar > half) out.push(`${a} : hors plateau`)
    for (const [name, path] of [['la riviere', RIVER], ['le ruisseau', STREAM]] as const) if (toPath(ax, az, path) < ar + WATER_W) out.push(`${a} est sur ${name}`)
    RESERVED.slice(i + 1).forEach(([b, bx, bz, br]) => { if (Math.hypot(ax - bx, az - bz) < ar + br) out.push(`${a} chevauche ${b}`) })
    if (a !== 'parasol') ROCKS.forEach(([x, z, r], k) => { if (Math.hypot(ax - x, az - z) < ar + r) out.push(`${a} chevauche le rocher n° ${k + 1}`) })
  })
  return out
}

/** Garde-fou de développement : les mêmes vérifications, dans la console. */
export function checkLayout() {
  layoutProblems().forEach(p => console.warn(`[plateau] ${p}`))
}
