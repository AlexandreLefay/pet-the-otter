// ——— Les scripts de mise en scène (combats, arrivée, fin) : des générateurs. Chaque `yield` rend
// la main jusqu'à l'image suivante et reçoit le temps écoulé, en secondes.

export type Script = Generator<void, void, number>

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
export const ease = {
  in: (k: number) => k * k,
  out: (k: number) => 1 - (1 - k) * (1 - k),
  io: (k: number) => k * k * (3 - 2 * k),
  in3: (k: number) => k * k * k,
}

export function* wait(s: number): Script { for (let t = 0; t < s;) t += yield }
/** Appelle `f` de 0 à 1 pendant `s` secondes. */
export function* over(s: number, f: (k: number) => void): Script {
  for (let t = 0; t < s;) { t += yield; f(clamp01(t / s)) }
}
/** Plusieurs scripts à la fois. */
export function* all(...list: Script[]): Script {
  let live = list
  while (live.length) {
    const dt: number = yield
    live = live.filter(s => !s.next(dt).done)
  }
}
