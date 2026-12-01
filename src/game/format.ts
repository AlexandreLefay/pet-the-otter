import { lang, locale, tr } from '../i18n'

const UNITS = lang === 'fr' ? ['', 'k', 'M', 'Md', 'T'] : ['', 'k', 'M', 'B', 'T']
const point = (s: string) => (lang === 'fr' ? s.replace('.', ',') : s)

/** Nombres ; au-delà de 10 000 → k, M, Md (B en anglais), T. */
export function fmt(n: number): string {
  n = Math.floor(n)
  if (n < 10000) return n.toLocaleString(locale)
  let i = 0
  while (n >= 1000 && i < UNITS.length - 1) {
    n /= 1000
    i++
  }
  return point(n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0)) + ' ' + UNITS[i]
}

/** Une durée : « 42 s », « 12 min », « 3 h 05 », « 2 j 4 h ». */
export function duration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60)
  if (h >= 24) return tr('{0} j {1} h', Math.floor(h / 24), h % 24)
  return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min` : `${Math.floor(sec)} s`
}

/** Pour les taux (/s) : garde une décimale. */
export function fmtRate(n: number): string {
  if (n >= 10000) return fmt(n)
  return n.toLocaleString(locale, { maximumFractionDigits: 1 })
}
