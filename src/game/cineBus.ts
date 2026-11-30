// ——— Le lien entre les animations d'histoire (la scène) et ce qui s'écrit par-dessus (React).

export type CineKind = 'intro' | 'outro'
/** Ce qui est affiché par-dessus l'animation. */
export interface CineUi {
  /** bulles, récitatifs et onomatopées à l'écran */
  bubbles: Bubble[]
  /** traits de concentration, comme dans une case de manga */
  lines: boolean
  /** trame de points (nuit) */
  tone: boolean
  /** grand écran-titre, plan de la fusée, « n° 2 », générique */
  card: '' | 'title' | 'plan' | 'next' | 'credits'
  /** la scène est sombre : le texte passe en blanc */
  dark: boolean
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
export const NO_UI: CineUi = { bubbles: [], lines: false, tone: false, card: '', dark: false }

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
export const calmMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
