// ——— Les langues. Le français est la langue du code : `tr('Bonjour')` rend le texte tel quel, ou sa
// traduction si le jeu est en anglais (src/i18n/en.ts, chargé seulement dans ce cas). Les morceaux
// variables sont numérotés : tr('Vague {0} gagnée', n). Changer de langue recharge la page : les textes
// sont lus une fois, au démarrage, partout dans le code.
// Un test (tests/i18n.test.mjs) vérifie qu'aucun texte n'a été oublié.

export type Lang = 'fr' | 'en'
const KEY = 'loutre-langue'

const pick = (): Lang => {
  try {
    const kept = localStorage.getItem(KEY)
    if (kept === 'fr' || kept === 'en') return kept
  } catch { /* navigation privée */ }
  return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'
}
export const lang: Lang = pick()
/** Pour les nombres et les dates. */
export const locale = lang === 'fr' ? 'fr-FR' : 'en-GB'

const dict: Record<string, string> = lang === 'fr' ? {} : (await import('./en')).EN
if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = lang

/** Typographie française : pas de retour à la ligne avant « ? », « ! », « : », « ; » ni dans les guillemets. */
const spaced = (s: string) => s.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

/** Le texte dans la langue du joueur ; {0}, {1}… sont remplacés par les valeurs. */
export function tr(text: string, ...values: (string | number)[]): string {
  const out = lang === 'fr' ? spaced(text) : dict[text] ?? text
  return values.length ? out.replace(/\{(\d)\}/g, (m, i: string) => String(values[Number(i)] ?? m)) : out
}

/** Change de langue ; la page se recharge (la partie est sauvegardée avant, dans `beforeunload`). */
export function setLang(next: Lang) {
  try { localStorage.setItem(KEY, next) } catch { return }
  location.reload()
}
