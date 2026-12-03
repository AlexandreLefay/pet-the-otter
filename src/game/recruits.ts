import { HEROES, type HeroDef } from './battleData'
import { tr } from '../i18n'

// ——— Qui rejoint l'équipe : au chapitre 1, un seul compagnon, l'ingénieur Octave Rivet (identifiant
// « cousin »), qu'on achète après la première marée. Une bannière l'annonce, et il se bat alors dans
// l'arène à côté de la loutre. Les autres loutres de la famille restent des achats, sans combat.

export interface Recruit {
  /** ce qu'elle dit en arrivant, et quand elle revient après une grande marée */
  quote: string
  back: string
  /** à quoi elle sert au combat */
  role: string
}
export const RECRUITS: Record<string, Recruit> = {
  cousin: { quote: tr('Probabilité de réussite : 4 %. Je prends ma clé.'), back: tr('La vague m’a pris mes plans. J’en ai refait des meilleurs.'), role: tr('encaisse les coups, et les rend') },
}

/** L'équipe du moment : la loutre, et celles qu'on a recrutées. */
export const teamOf = (owned: Record<string, number>): HeroDef[] => HEROES.filter(h => !RECRUITS[h.id] || (owned[h.id] || 0) > 0)
/** Force des chapardeurs de l'arène selon l'équipe (bot « normal » : vers la vague 3 seule, 8 à deux). */
export const teamEase = (n: number) => [0.42, 0.42, 0.28][n] ?? 0.28
