import { audioOut } from './sound'

// ——— Le slogan de la révolution des loutres, « J'ai deux passions : la baignade, la révolution ! » :
// scandé par une loutre, repris par la foule et la fanfare (tambours, cuivres, tuba). Synthétisé.

/** une noire, en secondes */
const BEAT = 0.4
/** [note midi, durée en noires], une note par syllabe */
const PARTS = {
  // J'ai deux pas-sions
  call: [[67, 0.5], [67, 0.5], [71, 0.5], [74, 1.5]],
  // la bai-gnade
  swim: [[71, 0.5], [74, 0.5], [76, 2]],
  // la ré-vo-lu-tion
  revo: [[74, 0.5], [74, 0.5], [71, 0.5], [69, 0.5], [67, 2]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>
export type ChantPart = keyof typeof PARTS
/** Durée d'un bout du slogan, en secondes. */
export const chantTime = (p: ChantPart) => PARTS[p].reduce((n, [, d]) => n + d, 0) * BEAT

export function createChant() {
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
  /** la loutre : deux formants, des attaques par en dessous, et la voix qui retombe */
  const voice = (m: number, at: number, dur: number, vol = 0.3, loose = 0.012) => {
    const { ctx } = a!
    const o = ctx.createOscillator(), v = ctx.createOscillator(), depth = ctx.createGain(), g = env(at, dur * 1.02, vol, 0.03)
    const f = hz(m + 12) * (1 + (Math.random() - 0.5) * loose)
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f * 0.89, at)
    o.frequency.exponentialRampToValueAtTime(f, at + Math.min(0.06, dur * 0.3))
    o.frequency.setValueAtTime(f, at + dur * 0.6)
    o.frequency.exponentialRampToValueAtTime(f * 0.92, at + dur)
    v.frequency.value = 6.4
    depth.gain.setValueAtTime(0, at)
    depth.gain.linearRampToValueAtTime(f * (dur > 0.5 ? 0.02 : 0.005), at + dur * 0.7)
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
    /** Un bout du slogan ; `crowd` : toute la foule, `band` : avec la fanfare. */
    say(part: ChantPart, crowd: boolean, band: boolean) {
      if (!a || !bus) return
      let t = a.ctx.currentTime + 0.03
      const start = t
      PARTS[part].forEach(([m, d], i) => {
        const len = d * BEAT * (i === PARTS[part].length - 1 ? 0.7 : 0.82)
        // crié plus que chanté : la voix retombe en fin de syllabe
        if (crowd) [0, 0, -12, -5, 12].forEach((shift, k) => voice(m + shift, t + Math.random() * 0.035, len, 0.13 - k * 0.012, 0.03))
        else voice(m, t, len, 0.3, 0.012)
        if (band) {
          brass(m, t, len, 0.11)
          brass(m - 12, t, len, 0.07, 1500)
        }
        t += d * BEAT
      })
      if (!band) return
      const beats = Math.round((t - start) / BEAT)
      drum(start, 'cymbal')
      for (let k = 0; k < beats; k++) {
        const at = start + k * BEAT
        drum(at, 'kick')
        drum(at + 0.5 * BEAT, 'snare')
        if (k % 2) drum(at + 0.75 * BEAT, 'snare')
        // le tuba
        brass(k % 2 ? 38 : 43, at, BEAT * 0.7, 0.15, 700)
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
