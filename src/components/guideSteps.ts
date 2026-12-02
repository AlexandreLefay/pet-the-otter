// ——— Où en est la prise en main (dans ce navigateur) : les gestes déjà montrés.

const KEY = 'loutre-guide'
export type Step = 'caresse' | 'achat' | 'humeur' | 'maree' | 'quantite' | 'menus' | 'flaque' | 'perles' | 'classement' | 'tourner'
const subs = new Set<() => void>()
const read = (): Step[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
let done = read()
const write = (d: Step[]) => {
  done = d
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* navigation privée */ }
  subs.forEach(f => f())
}
export const guideDone = () => done
export const onGuide = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const finishStep = (s: Step) => { if (!done.includes(s)) write([...done, s]) }
/** Rejoue la prise en main (menu de test) : les gestes réapparaissent, même en cours de partie. */
let forced = false
export const isForced = () => forced
export const resetGuide = () => { forced = true; write([]) }
