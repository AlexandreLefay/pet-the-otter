import { HEROES, type HeroDef } from './battleData'
import { tr } from '../i18n'

// ——— Les loutres qui rejoignent l'équipe : on les achète dans la boutique (Famille), une bannière les
// annonce, et elles se battent alors dans l'arène. Elles savent pourquoi elles viennent : aider la
// loutre à retrouver sa sœur.

export interface Recruit {
  /** ce qu'elle dit en arrivant, et quand elle revient après une grande marée */
  quote: string
  back: string
  /** à quoi elle sert au combat */
  role: string
}
export const RECRUITS: Record<string, Recruit> = {
  cousin: { quote: tr('Ta sœur est là-haut ? Je prends mon chapeau.'), back: tr('J’ai dérivé. Le chapeau flotte très bien.'), role: tr('encaisse les coups, et les rend') },
  grandmere: { quote: tr('J’ai tricoté une échelle. Il manque un bout.'), back: tr('Une marée ? J’en ai vu de plus grosses.'), role: tr('soigne, protège, éclabousse') },
  sainte: { quote: tr('Le ciel ? J’y ai mes entrées.'), back: tr('J’ai béni la vague. Elle n’a rien voulu savoir.'), role: tr('lumière, soins et berceuses') },
}

/** L'équipe du moment : la loutre, et celles qu'on a recrutées. */
export const teamOf = (owned: Record<string, number>): HeroDef[] => HEROES.filter(h => !RECRUITS[h.id] || (owned[h.id] || 0) > 0)
/** À moins de quatre, les chapardeurs de l'arène sont moins coriaces. */
export const teamEase = (n: number) => [0.42, 0.42, 0.62, 0.82, 1][n] ?? 1
