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
  /** ce qu'elle appelle quand sa jauge est pleine */
  summon: string
  /** apparence dans la scène */
  look: 'mere' | 'cousin' | 'grandmere' | 'sainte'
}

/** Un appel : la créature qui surgit quand la jauge spéciale est pleine. */
export interface Summon {
  id: string
  name: string
  /** la réplique de la bannière */
  quote: string
  desc: string
  element: Element
  power: number
  /** points de garde retirés à chaque ennemi, quelle que soit sa faiblesse */
  crush: number
  /** soigne l'équipe (part des PV max), et relève les K.-O. */
  heal?: number
  revive?: boolean
}

export interface EnemyMove { id: string; name: string; power: number; target: 'one' | 'all'; element?: Element; steal?: boolean }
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
  /** le grand coup : annoncé un tour avant, tous les quatre tours (le sonner l'annule) */
  ultimate?: EnemyMove & { quote: string }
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

export const SUMMONS: Record<string, Summon> = {
  leviathan: { id: 'leviathan', name: 'Le Loutréviathan', quote: 'La flaque a un fond. Et le fond se réveille.', desc: 'un serpent de mer à moustaches déferle sur tous les ennemis', element: 'eau', power: 3.4, crush: 2 },
  chapeau: { id: 'chapeau', name: 'Le Haut-de-forme céleste', quote: 'Messieurs. Le ciel se découvre.', desc: 'un chapeau tombe du ciel, il est grand', element: 'patte', power: 3.2, crush: 3 },
  pelote: { id: 'pelote', name: 'La Pelote primordiale', quote: 'J’ai commencé ce tricot avant le déluge.', desc: 'écrase tous les ennemis, et réchauffe l’équipe', element: 'galet', power: 2.2, crush: 2, heal: 0.4 },
  archiloutre: { id: 'archiloutre', name: 'L’Archiloutre', quote: 'Elle ouvre les yeux. C’est rarement bon signe.', desc: 'une lumière sur tous les ennemis ; relève les loutres K.-O.', element: 'chant', power: 2.4, crush: 2, heal: 0.25, revive: true },
}

export const HEROES: HeroDef[] = [
  { id: 'mere', name: 'La loutre', weapon: 'patte', hp: 150, sp: 18, atk: 16, mag: 10, def: 10, spd: 12, skills: ['ricochet', 'jonglage'], summon: 'leviathan', look: 'mere' },
  { id: 'cousin', name: 'Le cousin', weapon: 'patte', hp: 170, sp: 14, atk: 19, mag: 8, def: 13, spd: 9, skills: ['chapeau', 'plouf'], summon: 'chapeau', look: 'cousin' },
  { id: 'grandmere', name: 'La grand-mère', weapon: 'eau', hp: 120, sp: 24, atk: 11, mag: 17, def: 8, spd: 10, skills: ['tisane', 'vague'], summon: 'pelote', look: 'grandmere' },
  { id: 'sainte', name: 'La sainte loutre', weapon: 'chant', hp: 130, sp: 26, atk: 10, mag: 18, def: 9, spd: 14, skills: ['aureole', 'benediction', 'berceuse'], summon: 'archiloutre', look: 'sainte' },
]

export const ENEMIES: Record<string, EnemyDef> = {
  mouette: {
    id: 'mouette', name: 'Mouette chapardeuse', model: 'mouette', hp: 70, atk: 13, def: 6, spd: 15, guard: 2, weak: ['galet', 'eau'],
    moves: [{ id: 'bec', name: 'coup de bec', power: 1, target: 'one' }, { id: 'pique', name: 'piqué', power: 1.4, target: 'one' }],
  },
  crabe: {
    id: 'crabe', name: 'Crabe grincheux', model: 'crabe', hp: 95, atk: 14, def: 16, spd: 6, guard: 3, weak: ['eau', 'chant'],
    moves: [{ id: 'pince', name: 'pince', power: 1.1, target: 'one' }, { id: 'claquement', name: 'claquement', power: 0.6, target: 'all' }],
  },
  raton: {
    id: 'raton', name: 'Raton laveur masqué', model: 'raton', hp: 80, atk: 15, def: 9, spd: 13, guard: 2, weak: ['patte', 'chant'],
    moves: [{ id: 'griffure', name: 'griffure', power: 1.1, target: 'one' }, { id: 'chipe', name: 'chipe un galet', power: 0.8, target: 'one', steal: true }],
  },
  goeland: {
    id: 'goeland', name: 'Le Grand Goéland', model: 'goeland', hp: 2100, atk: 31, def: 12, spd: 11, guard: 6, weak: ['galet', 'chant'],
    moves: [
      { id: 'aile', name: 'coup d’aile', power: 1.2, target: 'one' },
      { id: 'tempete', name: 'tempête de plumes', power: 0.7, target: 'all' },
      { id: 'vol', name: 'vol de galets', power: 0.9, target: 'all', steal: true },
    ],
    ultimate: { id: 'razzia', name: 'Razzia céleste', quote: 'Tout ce qui brille est à moi. Le reste aussi.', power: 1.55, target: 'all', steal: true },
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
