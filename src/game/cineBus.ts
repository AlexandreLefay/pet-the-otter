// ——— Le lien entre les animations d'histoire (la scène) et ce qui s'écrit par-dessus (React).

/** l'arrivée, le Percepteur (avant le combat final), la révolution (juste après, une blague), la fin */
export type CineKind = 'intro' | 'engineer' | 'boss' | 'revolution' | 'outro'
/** Ce qui est affiché par-dessus l'animation. */
export interface CineUi {
  /** bulles, récitatifs et onomatopées à l'écran */
  bubbles: Bubble[]
  /** traits de concentration, comme dans une case de manga */
  lines: boolean
  /** trame de points (nuit) */
  tone: boolean
  /** grand écran-titre, chapitre suivant, générique */
  card: '' | 'title' | 'next' | 'credits'
  /** la scène est sombre : le texte passe en blanc */
  dark: boolean
  /** un fondu au noir, de 0 (rien) à 1 (tout noir) ; les bulles restent par-dessus */
  fade: number
}
/** say : parole ; think : pensée ; shout : cri ; dark : voix d'en haut ; box : récitatif ; sfx : onomatopée */
export type BubbleKind = 'say' | 'think' | 'shout' | 'dark' | 'box' | 'sfx'
export interface Bubble {
  id: number
  kind: BubbleKind
  text: string
  /** décalage depuis celui qui parle, en fraction du petit côté de l'écran */
  off: [number, number]
  /** sfx : taille (fraction du petit côté) et inclinaison (degrés) */
  size: number
  tilt: number
  /** récitatif : le coin */
  corner: 'tl' | 'tr' | 'bl' | 'br'
}
/** Où se trouve, en pixels, la bouche de chaque bulle : remis à jour à chaque image par la scène. */
export const cineAnchors = new Map<number, { x: number; y: number }>()
export const NO_UI: CineUi = { bubbles: [], lines: false, tone: false, card: '', dark: false, fade: 0 }

let ui = NO_UI
const subs = new Set<() => void>()
export const cineUi = {
  get: () => ui,
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
  set: (part: Partial<CineUi>) => { ui = { ...ui, ...part }; subs.forEach(f => f()) },
}

const SEEN = 'loutre-arrivee'
/** L'arrivée a déjà été vue (ou passée) dans ce navigateur. */
export const introSeen = () => { try { return localStorage.getItem(SEEN) === '1' } catch { return true } }
export const markIntro = () => { try { localStorage.setItem(SEEN, '1') } catch { /* navigation privée */ } }
const MET = 'loutre-percepteur'
/** On a déjà vu le Percepteur arriver : au combat suivant, on va droit au but. */
export const bossMet = () => { try { return localStorage.getItem(MET) === '1' } catch { return false } }
export const markBoss = () => { try { localStorage.setItem(MET, '1') } catch { /* navigation privée */ } }
const ENGINEER = 'loutre-ingenieur'
/** L'arrivée de l'ingénieur a déjà été vue dans ce navigateur (elle ne se rejoue pas à chaque marée). */
export const engineerMet = () => { try { return localStorage.getItem(ENGINEER) === '1' } catch { return true } }
export const markEngineer = () => { try { localStorage.setItem(ENGINEER, '1') } catch { /* navigation privée */ } }
export const calmMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
