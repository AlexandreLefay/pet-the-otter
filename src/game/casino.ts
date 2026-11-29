// ——— Règles du casino, partagées par les panneaux de jeu et la scène 3D.

/** Où l'on est : sur le plateau, à l'entrée du casino, à une table, dans l'arène, ou aux commandes du biplan. */
export type Venue = 'none' | 'casino' | 'blackjack' | 'roulette' | 'chohan' | 'arene' | 'avion'
/** Une carte posée sur le tapis de blackjack (dans la scène). */
export interface TableCard { rank: string; suit: string; hidden?: boolean }

/** Roulette européenne : ordre des numéros sur la roue. */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
/** Les cases « grises » remplacent le rouge (le jeu est en noir et blanc). */
export const GREYS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])

/** Mise minimale à toutes les tables. */
const MIN_BET = 10
/** Mises proposées : 1 %, 5 %, 10 % et 25 % de la réserve. */
export const betChoices = (galets: number) => [0.01, 0.05, 0.1, 0.25].map(k => Math.max(MIN_BET, Math.floor(galets * k)))
