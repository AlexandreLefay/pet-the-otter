// ——— Le déroulé de la grande marée (ms), partagé par le store et la scène.

/** la vague a recouvert tout l'écran */
export const TIDE_COVER_MS = 3100
/** elle reste un instant : la partie repart de zéro dessous, au milieu de ce temps */
export const TIDE_HOLD_MS = 600
export const TIDE_RESET_MS = TIDE_COVER_MS + TIDE_HOLD_MS / 2
/** elle s'est retirée : on choisit sa bénédiction */
export const TIDE_MS = 6200
