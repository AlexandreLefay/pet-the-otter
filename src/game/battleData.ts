// ——— Le contenu des combats : l'équipe de loutres, leurs techniques, les ennemis et les vagues.
// Quatre types de coups ; chaque ennemi craint certains d'entre eux (on le découvre en tapant).

export type Element = 'patte' | 'galet' | 'eau' | 'chant'
export const ELEMENTS: Record<Element, { name: string; glyph: string }> = {
  patte: { name: 'patte', glyph: '✱' },
  galet: { name: 'galet', glyph: '●' },
  eau: { name: 'eau', glyph: '≈' },
  chant: { name: 'chant', glyph: '♪' },
}

export interface Skill {
  id: string
  name: string
  desc: string
  /** coût en coquillages */
  cost: number
  kind: 'attack' | 'heal'
  element?: Element
  /** puissance (multiplie l'attaque ou la magie) */
  power: number
  target: 'one' | 'all' | 'ally' | 'allies'
}

export interface HeroDef {
  id: string
  name: string
  /** le type de son attaque simple */
  weapon: Element
  hp: number
  sp: number
  atk: number
  /** magie : soins et techniques d'eau et de chant */
  mag: number
  def: number
  spd: number
  skills: string[]
  /** apparence dans la scène */
  look: 'mere' | 'cousin' | 'grandmere' | 'sainte'
}

export interface EnemyMove { name: string; power: number; target: 'one' | 'all'; element?: Element; steal?: boolean }
export type EnemyModel = 'mouette' | 'crabe' | 'raton' | 'goeland'
export interface EnemyDef {
  id: string
  name: string
  model: EnemyModel
  hp: number
  atk: number
  def: number
  spd: number
  /** points de garde : chaque coup sur une faiblesse en retire un ; à zéro, il est sonné */
  guard: number
  weak: Element[]
  moves: EnemyMove[]
}

export const SKILLS: Record<string, Skill> = {
  ricochet: { id: 'ricochet', name: 'Ricochet', desc: 'un galet plat qui rebondit sur un ennemi', cost: 3, kind: 'attack', element: 'galet', power: 1.6, target: 'one' },
  jonglage: { id: 'jonglage', name: 'Jonglage', desc: 'trois galets lancés sur tous les ennemis', cost: 6, kind: 'attack', element: 'galet', power: 0.8, target: 'all' },
  chapeau: { id: 'chapeau', name: 'Coup de chapeau', desc: 'un grand coup de chapeau, très poli', cost: 4, kind: 'attack', element: 'patte', power: 1.9, target: 'one' },
  plouf: { id: 'plouf', name: 'Plouf', desc: 'une éclaboussure sur tous les ennemis', cost: 5, kind: 'attack', element: 'eau', power: 0.75, target: 'all' },
  tisane: { id: 'tisane', name: 'Tisane', desc: 'soigne une loutre', cost: 4, kind: 'heal', power: 2.4, target: 'ally' },
  berceuse: { id: 'berceuse', name: 'Berceuse', desc: 'une chanson douce sur tous les ennemis', cost: 6, kind: 'attack', element: 'chant', power: 0.85, target: 'all' },
  benediction: { id: 'benediction', name: 'Bénédiction', desc: 'soigne toute l’équipe', cost: 7, kind: 'heal', power: 1.3, target: 'allies' },
  aureole: { id: 'aureole', name: 'Auréole', desc: 'un rayon de lumière sur un ennemi', cost: 4, kind: 'attack', element: 'chant', power: 1.8, target: 'one' },
  vague: { id: 'vague', name: 'Petite vague', desc: 'une vague qui renverse un ennemi', cost: 4, kind: 'attack', element: 'eau', power: 1.7, target: 'one' },
}

export const HEROES: HeroDef[] = [
  { id: 'mere', name: 'La loutre', weapon: 'patte', hp: 150, sp: 18, atk: 16, mag: 10, def: 10, spd: 12, skills: ['ricochet', 'jonglage'], look: 'mere' },
  { id: 'cousin', name: 'Le cousin', weapon: 'patte', hp: 170, sp: 14, atk: 19, mag: 8, def: 13, spd: 9, skills: ['chapeau', 'plouf'], look: 'cousin' },
  { id: 'grandmere', name: 'La grand-mère', weapon: 'eau', hp: 120, sp: 24, atk: 11, mag: 17, def: 8, spd: 10, skills: ['tisane', 'vague'], look: 'grandmere' },
  { id: 'sainte', name: 'La sainte loutre', weapon: 'chant', hp: 130, sp: 26, atk: 10, mag: 18, def: 9, spd: 14, skills: ['aureole', 'benediction', 'berceuse'], look: 'sainte' },
]

export const ENEMIES: Record<string, EnemyDef> = {
  mouette: {
    id: 'mouette', name: 'Mouette chapardeuse', model: 'mouette', hp: 70, atk: 13, def: 6, spd: 15, guard: 2, weak: ['galet', 'eau'],
    moves: [{ name: 'coup de bec', power: 1, target: 'one' }, { name: 'piqué', power: 1.4, target: 'one' }],
  },
  crabe: {
    id: 'crabe', name: 'Crabe grincheux', model: 'crabe', hp: 95, atk: 14, def: 16, spd: 6, guard: 3, weak: ['eau', 'chant'],
    moves: [{ name: 'pince', power: 1.1, target: 'one' }, { name: 'claquement', power: 0.6, target: 'all' }],
  },
  raton: {
    id: 'raton', name: 'Raton laveur masqué', model: 'raton', hp: 80, atk: 15, def: 9, spd: 13, guard: 2, weak: ['patte', 'chant'],
    moves: [{ name: 'griffure', power: 1.1, target: 'one' }, { name: 'chipe un galet', power: 0.8, target: 'one', steal: true }],
  },
  goeland: {
    id: 'goeland', name: 'Le Grand Goéland', model: 'goeland', hp: 1600, atk: 27, def: 12, spd: 11, guard: 6, weak: ['galet', 'chant'],
    moves: [
      { name: 'coup d’aile', power: 1.2, target: 'one' },
      { name: 'tempête de plumes', power: 0.7, target: 'all' },
      { name: 'vol de galets', power: 0.9, target: 'all', steal: true },
    ],
  },
}

/** Les ennemis d'une vague de l'arène (n° 1, 2, 3…) : de plus en plus nombreux et forts. */
export function waveEnemies(wave: number): { def: EnemyDef; scale: number }[] {
  const pool = ['mouette', 'crabe', 'raton']
  const n = Math.min(4, 1 + Math.floor((wave + 1) / 2))
  const scale = 1 + (wave - 1) * 0.3
  return Array.from({ length: n }, (_, i) => ({ def: ENEMIES[pool[(wave + i) % pool.length]], scale }))
}

/** Le combat final : le Grand Goéland et ses deux mouettes. */
export const FINALE: { def: EnemyDef; scale: number }[] = [
  { def: ENEMIES.mouette, scale: 2.2 },
  { def: ENEMIES.goeland, scale: 1 },
  { def: ENEMIES.mouette, scale: 2.2 },
]
