import { audioOut } from './sound'

// ——— L'hymne de la révolution des loutres : le début de La Marseillaise (1792, domaine public),
// chanté par une loutre qui y met tout son cœur, puis repris par la fanfare. Synthétisé.

/** une noire, en secondes */
const BEAT = 0.46
/** [note midi, durée en noires] : quatre vers */
const G = 67, A = 69, B = 71, C = 72, D = 74, E = 64, F = 66, LOW = 62
const LINES: [number, number][][] = [
  [[LOW, 0.25], [LOW, 0.75], [LOW, 0.25], [G, 1], [G, 1], [A, 1], [A, 1], [D, 1.5], [B, 0.5], [G, 0.75]],
  [[G, 0.25], [B, 0.75], [G, 0.25], [E, 1], [C, 2], [A, 0.75], [F, 0.25], [G, 2]],
  [[G, 0.75], [A, 0.25], [B, 1], [B, 1], [B, 1], [C, 0.75], [B, 0.25], [B, 1], [A, 2]],
  [[A, 0.75], [B, 0.25], [C, 1], [C, 1], [C, 1], [D, 0.75], [C, 0.25], [B, 2.6]],
]
/** Durée d'un vers, en secondes. */
export const lineTime = (i: number) => LINES[i].reduce((n, [, d]) => n + d, 0) * BEAT

export function createAnthem() {
  const a = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ? audioOut() : null
  const bus = a?.ctx.createGain()
  if (a && bus) bus.connect(a.out)
  const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
  const env = (at: number, dur: number, vol: number, attack = 0.03) => {
    const g = a!.ctx.createGain()
    const up = Math.min(attack, dur * 0.4)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(vol, at + up)
    g.gain.setValueAtTime(vol, at + Math.max(up, dur * 0.7))
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    g.connect(bus!)
    return g
  }
  /** la loutre : deux formants, un vibrato qui déborde, et des attaques par en dessous */
  const voice = (m: number, at: number, dur: number) => {
    const { ctx } = a!
    const o = ctx.createOscillator(), v = ctx.createOscillator(), depth = ctx.createGain(), g = env(at, dur * 1.02, 0.3, 0.05)
    const f = hz(m + 12) * (1 + (Math.random() - 0.5) * 0.012)
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f * 0.89, at)
    o.frequency.exponentialRampToValueAtTime(f, at + Math.min(0.12, dur * 0.4))
    v.frequency.value = 6.4
    depth.gain.setValueAtTime(0, at)
    depth.gain.linearRampToValueAtTime(f * (dur > 0.6 ? 0.035 : 0.008), at + dur * 0.7)
    v.connect(depth).connect(o.frequency)
    ;[[900, 5], [1700, 7]].forEach(([freq, q]) => {
      const b = ctx.createBiquadFilter()
      b.type = 'bandpass'
      b.frequency.value = freq
      b.Q.value = q
      o.connect(b).connect(g)
    })
    o.start(at)
    v.start(at)
    o.stop(at + dur * 1.05)
    v.stop(at + dur * 1.05)
  }
  const brass = (m: number, at: number, dur: number, vol: number, bright = 2400) => {
    const { ctx } = a!
    const f = ctx.createBiquadFilter(), g = env(at, dur * 0.94, vol, 0.035)
    f.type = 'lowpass'
    f.frequency.setValueAtTime(bright * 0.35, at)
    f.frequency.exponentialRampToValueAtTime(bright, at + Math.min(0.07, dur * 0.4))
    f.frequency.exponentialRampToValueAtTime(bright * 0.6, at + dur)
    f.connect(g)
    ;[-7, 6].forEach(c => {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = hz(m)
      o.detune.value = c
      o.connect(f)
      o.start(at)
      o.stop(at + dur)
    })
  }
  let noise: AudioBuffer | null = null
  const drum = (at: number, kind: 'snare' | 'kick' | 'cymbal') => {
    const { ctx } = a!
    if (kind === 'kick') {
      const o = ctx.createOscillator(), g = env(at, 0.24, 0.5, 0.008)
      o.frequency.setValueAtTime(110, at)
      o.frequency.exponentialRampToValueAtTime(42, at + 0.2)
      o.connect(g)
      o.start(at)
      o.stop(at + 0.26)
      return
    }
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    const snare = kind === 'snare'
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(at, snare ? 0.12 : 0.8, snare ? 0.16 : 0.12, 0.006)
    s.buffer = noise
    f.type = snare ? 'bandpass' : 'highpass'
    f.frequency.value = snare ? 1900 : 5200
    s.connect(f).connect(g)
    s.start(at)
    s.stop(at + 0.85)
  }
  return {
    /** Un vers ; `band` : avec la fanfare. */
    line(i: number, band: boolean) {
      if (!a || !bus) return
      let t = a.ctx.currentTime + 0.03
      const start = t
      LINES[i].forEach(([m, d]) => {
        voice(m, t, d * BEAT)
        if (band) {
          brass(m, t, d * BEAT, 0.13)
          brass(m - 4 - (m === B || m === D ? 1 : 0), t, d * BEAT, 0.06, 1600)
        }
        t += d * BEAT
      })
      if (!band) return
      const beats = Math.round((t - start) / BEAT)
      drum(start + BEAT, 'cymbal')
      for (let k = 0; k < beats; k++) {
        const at = start + k * BEAT
        drum(at, k % 2 ? 'snare' : 'kick')
        if (k % 2) [0.5, 0.75].forEach(x => drum(at + x * BEAT, 'snare'))
        // le tuba
        brass(k % 4 === 2 ? 38 : 43, at, BEAT * 0.8, k % 2 ? 0.06 : 0.16, 700)
      }
    },
    /** Trois notes de cuivres pour annoncer la fanfare. */
    flourish() {
      if (!a) return
      const t = a.ctx.currentTime + 0.03
      ;[0, 0.14, 0.28].forEach((d, i) => brass([67, 71, 74][i], t + d, i === 2 ? 0.5 : 0.13, 0.15, 3200))
      drum(t + 0.28, 'cymbal')
    },
    /** Le dernier accord. */
    finale() {
      if (!a) return
      const t = a.ctx.currentTime + 0.03
      ;[[67, 0], [67, 0.18], [67, 0.36], [74, 0.54]].forEach(([m, d], i) => {
        brass(m, t + d, i === 3 ? 1.7 : 0.16, 0.14, 3000)
        brass(m - 12, t + d, i === 3 ? 1.7 : 0.16, 0.12, 1400)
        drum(t + d, i === 3 ? 'kick' : 'snare')
      })
      ;[67, 71, 79].forEach(m => brass(m, t + 0.54, 1.7, 0.08, 2600))
      drum(t + 0.54, 'cymbal')
      voice(79, t + 0.54, 1.7)
    },
    /** Tout s'arrête net. */
    stop() {
      if (!a || !bus) return
      bus.gain.setTargetAtTime(0, a.ctx.currentTime, 0.02)
    },
    /** Reprend après un arrêt. */
    again() {
      if (!a || !bus) return
      bus.gain.cancelScheduledValues(a.ctx.currentTime)
      bus.gain.setValueAtTime(1, a.ctx.currentTime)
    },
  }
}
