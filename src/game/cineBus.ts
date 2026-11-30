// ——— Le lien entre les animations d'histoire (la scène) et ce qui s'écrit par-dessus (React).

export type CineKind = 'intro' | 'outro'
/** Ce qui est affiché par-dessus l'animation. */
export interface CineUi {
  /** la phrase du moment ('' : rien) */
  caption: string
  /** grand écran-titre, plan de la fusée, « n° 2 », générique */
  card: '' | 'title' | 'plan' | 'next' | 'credits'
  /** la scène est sombre : le texte passe en blanc */
  dark: boolean
}
export const NO_UI: CineUi = { caption: '', card: '', dark: false }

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
