import type { BattleEvent } from './battle'

// ——— Le lien entre le panneau de combat (qui connaît les règles) et la scène de combat (qui
// les met en scène). La scène se branche quand elle existe ; sans elle (3D indisponible), le
// combat reste jouable.

export interface StageUnit {
  key: string
  side: 'hero' | 'enemy'
  model: string
  hp: number
  maxHp: number
  broken: boolean
  charging: boolean
  defending: boolean
  /** phase d'un chef (il change d'allure) */
  phase: number
}

/** Effets d'écran demandés par la mise en scène. */
export type ScreenFx =
  | { type: 'flash' } | { type: 'invert' } | { type: 'lines'; ms: number; foe: boolean }
  | { type: 'cutin'; key: string; title?: string; quote?: string } | { type: 'bars'; on: boolean }

export interface StageApi {
  /** Entre en scène (ou change d'adversaires), avec un plan d'ouverture. */
  open(units: StageUnit[], onReady: () => void, storm?: boolean): void
  close(): void
  sync(units: StageUnit[]): void
  /** Joue un coup : `impact` quand il porte (les barres bougent), `done` quand tout est fini. */
  play(ev: BattleEvent, on: { impact(): void; done(): void }): void
  /** C'est le tour de cette loutre (null : personne). */
  turn(key: string | null): void
  /** Les cibles qu'on peut cliquer dans la scène (null : aucune). */
  aim(keys: string[] | null, onPick?: (key: string) => void, onHover?: (key: string | null) => void): void
  /** Met en avant une cible (survol d'une étiquette, clavier). */
  point(key: string | null): void
  /** Fin du combat : pose de victoire ou plan de défaite. */
  finish(won: boolean): void
  /** Accroche une étiquette HTML aux pieds (ou au-dessus) d'un combattant. */
  anchor(key: string, el: HTMLElement | null): void
  /** Portrait dessiné avec le vrai modèle (image data:). */
  portrait(model: string, side: 'hero' | 'enemy', big?: boolean): string
  setSpeed(k: number): void
  /** l'interface couvre le bas et le haut de l'écran (pixels) : l'action se cadre entre les deux */
  cover(bottom: number, top: number): void
}

export const battleBus: {
  /** la scène (construite au premier combat ; null tant que `prepare` n'a pas fini) */
  stage: (() => StageApi | null) | null
  prepare: (() => Promise<unknown>) | null
  screen: ((fx: ScreenFx) => void) | null
  /** rideau d'encre : couvre l'écran, appelle `then`, puis se retire */
  wipe: ((then: () => void) => void) | null
  /** triche du menu de test, pendant un combat */
  cheat: ((what: 'fever' | 'heal' | 'weaken') => void) | null
  /** grand portrait d'une loutre de l'équipe (bannière « a rejoint l'équipe ») */
  face: ((model: string) => Promise<string>) | null
} = { stage: null, prepare: null, screen: null, wipe: null, cheat: null, face: null }
