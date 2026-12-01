import { tr } from '../i18n'

// ——— Le contenu des combats : l'équipe de loutres, leurs techniques, les ennemis et les vagues.
// Quatre types de coups ; chaque ennemi craint certains d'entre eux (on le découvre en tapant).

export type Element = 'patte' | 'galet' | 'eau' | 'chant'
export const ELEMENTS: Record<Element, { name: string; glyph: string }> = {
  patte: { name: tr('patte'), glyph: '✱' },
  galet: { name: tr('galet'), glyph: '●' },
  eau: { name: tr('eau'), glyph: '≈' },
  chant: { name: tr('chant'), glyph: '♪' },
}

/** Effets qui durent quelques manches. */
export type Buff = 'force' | 'garde' | 'faiblesse' | 'cible'
export const BUFFS: Record<Buff, { name: string; glyph: string; good: boolean }> = {
  force: { name: tr('force : frappe plus fort'), glyph: '▲', good: true },
  garde: { name: tr('protégé : encaisse mieux'), glyph: '■', good: true },
  faiblesse: { name: tr('affaibli : frappe moins fort'), glyph: '▼', good: false },
  cible: { name: tr('provocation : attire les coups'), glyph: '◎', good: true },
}

export interface Skill {
  id: string
  name: string
  desc: string
  /** coût en coquillages */
  cost: number
  kind: 'attack' | 'heal' | 'buff'
  element?: Element
  /** puissance (multiplie l'attaque ou la magie) */
  power: number
  target: 'one' | 'all' | 'ally' | 'allies' | 'self'
  /** points de garde retirés sur une faiblesse (1 par défaut) */
  guard?: number
  /** effets posés sur les cibles, et leur durée en manches */
  buffs?: Buff[]
  rounds?: number
  /** retire les effets néfastes */
  cleanse?: boolean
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

export interface EnemyMove {
  id: string
  name: string
  power: number
  target: 'one' | 'all' | 'self' | 'foes'
  element?: Element
  /** vole des galets ; des coquillages */
  steal?: boolean
  drain?: number
  /** effet posé sur les loutres touchées (ou, pour `self` et `foes`, sur son camp) */
  buff?: Buff
  /** regagne de la garde */
  shell?: number
  /** plus souvent choisi (1 par défaut) */
  weight?: number
}
/** Une phase d'un chef : il change de garde, de faiblesses et de coups. */
export interface BossPhase {
  /** part de PV à laquelle elle commence */
  at: number
  name: string
  quote: string
  weak: Element[]
  guard: number
  moves: EnemyMove[]
  /** multiplie son attaque */
  rage: number
  /** joue deux fois par manche */
  double?: boolean
  /** renforts appelés */
  calls?: string[]
}
export type EnemyModel = 'mouette' | 'crabe' | 'raton' | 'goeland' | 'heron'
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
  boss?: boolean
  phases?: BossPhase[]
  /** le grand coup : annoncé un tour avant, tous les quatre tours (le sonner l'annule) */
  ultimate?: EnemyMove & { quote: string }
}

export const SKILLS: Record<string, Skill> = {
  ricochet: { id: 'ricochet', name: tr('Ricochet'), desc: tr('un galet qui rebondit : entame deux points de garde sur une faiblesse'), cost: 3, kind: 'attack', element: 'galet', power: 1.4, target: 'one', guard: 2 },
  jonglage: { id: 'jonglage', name: tr('Jonglage'), desc: tr('une pluie de galets sur tous les ennemis'), cost: 6, kind: 'attack', element: 'galet', power: 0.8, target: 'all' },
  cri: { id: 'cri', name: tr('Cri de ralliement'), desc: tr('toute l’équipe frappe plus fort pendant 3 manches'), cost: 6, kind: 'buff', power: 0, target: 'allies', buffs: ['force'], rounds: 3 },
  chapeau: { id: 'chapeau', name: tr('Coup de chapeau'), desc: tr('un grand coup de chapeau, très poli'), cost: 4, kind: 'attack', element: 'patte', power: 1.9, target: 'one' },
  plouf: { id: 'plouf', name: tr('Plouf'), desc: tr('une éclaboussure sur tous les ennemis'), cost: 5, kind: 'attack', element: 'eau', power: 0.75, target: 'all' },
  reverence: { id: 'reverence', name: tr('Révérence'), desc: tr('attire tous les coups et encaisse mieux pendant 2 manches'), cost: 3, kind: 'buff', power: 0, target: 'self', buffs: ['cible', 'garde'], rounds: 2 },
  tisane: { id: 'tisane', name: tr('Tisane'), desc: tr('soigne une loutre'), cost: 4, kind: 'heal', power: 2.4, target: 'ally' },
  vague: { id: 'vague', name: tr('Petite vague'), desc: tr('une vague qui renverse un ennemi'), cost: 4, kind: 'attack', element: 'eau', power: 1.7, target: 'one' },
  echarpe: { id: 'echarpe', name: tr('Écharpe'), desc: tr('protège une loutre 3 manches et la débarrasse de ses ennuis'), cost: 3, kind: 'buff', power: 0, target: 'ally', buffs: ['garde'], rounds: 3, cleanse: true },
  berceuse: { id: 'berceuse', name: tr('Berceuse'), desc: tr('endort un peu tous les ennemis : ils frappent moins fort 2 manches'), cost: 6, kind: 'attack', element: 'chant', power: 0.8, target: 'all', buffs: ['faiblesse'], rounds: 2 },
  benediction: { id: 'benediction', name: tr('Bénédiction'), desc: tr('soigne toute l’équipe'), cost: 8, kind: 'heal', power: 1.2, target: 'allies' },
  aureole: { id: 'aureole', name: tr('Auréole'), desc: tr('un rayon de lumière sur un ennemi'), cost: 4, kind: 'attack', element: 'chant', power: 1.8, target: 'one' },
}

export const SUMMONS: Record<string, Summon> = {
  leviathan: { id: 'leviathan', name: tr('Le Loutréviathan'), quote: tr('La flaque a un fond. Et le fond se réveille.'), desc: tr('un serpent de mer à moustaches déferle sur tous les ennemis'), element: 'eau', power: 3.4, crush: 2 },
  chapeau: { id: 'chapeau', name: tr('Le Haut-de-forme céleste'), quote: tr('Messieurs. Le ciel se découvre.'), desc: tr('un chapeau tombe du ciel, il est grand'), element: 'patte', power: 3.2, crush: 3 },
  pelote: { id: 'pelote', name: tr('La Pelote primordiale'), quote: tr('J’ai commencé ce tricot avant le déluge.'), desc: tr('écrase tous les ennemis, et réchauffe l’équipe'), element: 'galet', power: 2.2, crush: 2, heal: 0.4 },
  archiloutre: { id: 'archiloutre', name: tr('L’Archiloutre'), quote: tr('Elle ouvre les yeux. C’est rarement bon signe.'), desc: tr('une lumière sur tous les ennemis ; relève les loutres K.-O.'), element: 'chant', power: 2.4, crush: 2, heal: 0.25, revive: true },
}

export const HEROES: HeroDef[] = [
  { id: 'mere', name: tr('La loutre'), weapon: 'patte', hp: 150, sp: 18, atk: 16, mag: 10, def: 10, spd: 12, skills: ['ricochet', 'jonglage', 'cri'], summon: 'leviathan', look: 'mere' },
  { id: 'cousin', name: tr('Le cousin'), weapon: 'patte', hp: 170, sp: 14, atk: 19, mag: 8, def: 13, spd: 9, skills: ['chapeau', 'plouf', 'reverence'], summon: 'chapeau', look: 'cousin' },
  { id: 'grandmere', name: tr('La grand-mère'), weapon: 'eau', hp: 120, sp: 24, atk: 11, mag: 17, def: 8, spd: 10, skills: ['tisane', 'vague', 'echarpe'], summon: 'pelote', look: 'grandmere' },
  { id: 'sainte', name: tr('La sainte loutre'), weapon: 'chant', hp: 130, sp: 26, atk: 10, mag: 18, def: 9, spd: 14, skills: ['aureole', 'benediction', 'berceuse'], summon: 'archiloutre', look: 'sainte' },
]

const SAISIE: EnemyMove = { id: 'saisie', name: tr('saisie conservatoire'), power: 0.7, target: 'all', steal: true, drain: 2 }

export const ENEMIES: Record<string, EnemyDef> = {
  mouette: {
    id: 'mouette', name: tr('Mouette chapardeuse'), model: 'mouette', hp: 78, atk: 15, def: 6, spd: 15, guard: 2, weak: ['galet', 'eau'],
    moves: [{ id: 'bec', name: tr('coup de bec'), power: 1, target: 'one', weight: 2 }, { id: 'pique', name: tr('piqué'), power: 1.5, target: 'one' }, { id: 'ralliement', name: tr('cri de meute'), power: 0, target: 'foes', buff: 'force' }],
  },
  crabe: {
    id: 'crabe', name: tr('Crabe grincheux'), model: 'crabe', hp: 110, atk: 16, def: 16, spd: 6, guard: 3, weak: ['eau', 'chant'],
    moves: [{ id: 'pince', name: tr('pince'), power: 1.2, target: 'one', weight: 2 }, { id: 'claquement', name: tr('claquement'), power: 0.65, target: 'all' }, { id: 'carapace', name: tr('rentre dans sa carapace'), power: 0, target: 'self', buff: 'garde', shell: 2 }],
  },
  raton: {
    id: 'raton', name: tr('Raton laveur masqué'), model: 'raton', hp: 92, atk: 17, def: 9, spd: 13, guard: 2, weak: ['patte', 'chant'],
    moves: [{ id: 'griffure', name: tr('griffure'), power: 1.1, target: 'one', weight: 2 }, { id: 'chipe', name: tr('chipe un galet'), power: 0.8, target: 'one', steal: true, drain: 4 }, { id: 'poudre', name: tr('poudre aux yeux'), power: 0.5, target: 'all', buff: 'faiblesse' }],
  },
  // le chef des chapardeurs, toutes les cinq vagues
  goeland: {
    id: 'goeland', name: tr('Le Grand Goéland'), model: 'goeland', hp: 560, atk: 21, def: 11, spd: 11, guard: 5, weak: ['galet', 'chant'], boss: true,
    moves: [
      { id: 'aile', name: tr('coup d’aile'), power: 1.2, target: 'one' },
      { id: 'tempete', name: tr('tempête de plumes'), power: 0.65, target: 'all' },
      { id: 'vol', name: tr('vol de galets'), power: 0.8, target: 'all', steal: true },
    ],
    ultimate: { id: 'razzia', name: tr('Razzia céleste'), quote: tr('Tout ce qui brille est à moi. Le reste aussi.'), power: 1.45, target: 'all', steal: true },
  },
  // ——— le dernier : il vient réclamer le milliard
  percepteur: {
    id: 'percepteur', name: tr('Le Grand Percepteur'), model: 'heron', hp: 1900, atk: 26, def: 12, spd: 11, guard: 4, weak: ['galet', 'eau'], boss: true,
    moves: [
      { id: 'tampon', name: tr('coup de tampon'), power: 1.25, target: 'one', weight: 2 },
      { id: 'demeure', name: tr('mise en demeure'), power: 0.85, target: 'one', buff: 'faiblesse' },
      { id: 'penalite', name: tr('pénalités de retard'), power: 0.6, target: 'all' },
    ],
    phases: [
      {
        at: 0.66, name: tr('Contrôle approfondi'), quote: tr('Je vais devoir appeler mes collègues.'), weak: ['patte', 'chant'], guard: 5, rage: 1.1, calls: ['mouette', 'mouette'],
        moves: [
          { id: 'tampon', name: tr('coup de tampon'), power: 1.3, target: 'one' },
          { id: 'penalite', name: tr('pénalités de retard'), power: 0.65, target: 'all' },
          SAISIE,
        ],
      },
      {
        at: 0.33, name: tr('Redressement'), quote: tr('J’enlève la veste. Ça devient personnel.'), weak: ['eau', 'chant'], guard: 6, rage: 1.12, double: true,
        moves: [
          { id: 'tampon', name: tr('double tampon'), power: 1.5, target: 'one' },
          { id: 'penalite', name: tr('majoration de 40 %'), power: 0.75, target: 'all', buff: 'faiblesse' },
          SAISIE,
        ],
      },
    ],
    ultimate: { id: 'avis', name: tr('Avis de saisie générale'), quote: tr('Un milliard de galets. Déclarés : zéro.'), power: 1.5, target: 'all', steal: true },
  },
}

/** Les ennemis d'une vague de l'arène (n° 1, 2, 3…) ; un chef toutes les cinq vagues. */
export function waveEnemies(wave: number): { def: EnemyDef; scale: number }[] {
  const pool = ['mouette', 'crabe', 'raton']
  const scale = 1.1 + (wave - 1) * 0.22
  if (wave % 5 === 0) {
    const guard = ENEMIES[pool[(wave / 5) % 3]]
    return [{ def: guard, scale }, { def: ENEMIES.goeland, scale: 1.15 + (wave - 5) * 0.16 }, { def: guard, scale }]
  }
  const n = Math.min(4, 2 + Math.floor(wave / 3))
  return Array.from({ length: n }, (_, i) => ({ def: ENEMIES[pool[(wave + i) % pool.length]], scale }))
}

/** Combat final : pour leur sœur, les loutres tapent bien plus fort, et la garde arrête peu de coups. */
export const FINALE_ZEAL = { power: 4, armor: 0.8 }
/** Le combat final : le Grand Percepteur, seul d'abord. */
export const FINALE: { def: EnemyDef; scale: number }[] = [{ def: ENEMIES.percepteur, scale: 1 }]
