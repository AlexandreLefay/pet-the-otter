const UNITS = ['', 'k', 'M', 'Md', 'T']

/** Nombres fr-FR ; au-delà de 10 000 → k, M, Md, T. */
export function fmt(n: number): string {
  n = Math.floor(n)
  if (n < 10000) return n.toLocaleString('fr-FR')
  let i = 0
  while (n >= 1000 && i < UNITS.length - 1) {
    n /= 1000
    i++
  }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0).replace('.', ',') + ' ' + UNITS[i]
}

/** Une durée : « 42 s », « 12 min », « 3 h 05 », « 2 j 4 h ». */
export function duration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60)
  if (h >= 24) return `${Math.floor(h / 24)} j ${h % 24} h`
  return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min` : `${Math.floor(sec)} s`
}

/** Pour les taux (/s) : garde une décimale. */
export function fmtRate(n: number): string {
  if (n >= 10000) return fmt(n)
  return n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}
