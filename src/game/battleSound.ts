import { audioOut } from './sound'

// ——— Les sons du combat, synthétisés comme le reste (aucun fichier) : lames, impacts, eau,
// magie, grondements, fanfare. Ils suivent le volume et le bouton muet.

let noise: AudioBuffer | null = null

/** Une note avec enveloppe. */
function tone(type: OscillatorType, from: number, to: number, start: number, dur: number, vol: number) {
  const a = audioOut()
  if (!a) return
  const t = a.ctx.currentTime + start
  const o = a.ctx.createOscillator(), g = a.ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur * 0.9)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.out)
  o.start(t)
  o.stop(t + dur + 0.02)
}
/** Un souffle filtré (lame, vent, eau, poussière). */
function hiss(type: BiquadFilterType, from: number, to: number, start: number, dur: number, vol: number, q = 1) {
  const a = audioOut()
  if (!a) return
  const { ctx, out } = a
  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const t = ctx.currentTime + start
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noise
  s.loop = true
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.3))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(out)
  s.start(t, Math.random())
  s.stop(t + dur + 0.02)
}

export const battleSound = {
  charge() { tone('triangle', 180, 420, 0, 0.24, 0.07); hiss('bandpass', 400, 1600, 0, 0.24, 0.05) },
  dash() { hiss('bandpass', 700, 2600, 0, 0.28, 0.2, 0.8) },
  hop() { tone('sine', 240, 520, 0, 0.14, 0.12) },
  slash(i = 0) { hiss('highpass', 5200 - (i % 2) * 1400, 1500, 0, 0.13, 0.24); tone('triangle', 1300 + i * 140, 500, 0, 0.09, 0.05) },
  /** 0 : normal, 1 : faiblesse, 2 : garde brisée */
  hit(k = 0) {
    tone('sine', 190 - k * 30, 42, 0, 0.2 + k * 0.1, 0.5)
    tone('square', 130, 50, 0, 0.07, 0.1)
    hiss('lowpass', 2600, 300, 0, 0.16 + k * 0.08, 0.32)
    if (k) tone('triangle', 900, 1500, 0.03, 0.14, 0.09)
  },
  /** un gros coup : `k` de 0 à 1 */
  smash(k = 1) {
    tone('sine', 110, 26, 0, 0.4 + k * 0.5, 0.4 + k * 0.2)
    tone('sawtooth', 240, 46, 0, 0.16, 0.1)
    hiss('lowpass', 4200, 160, 0, 0.3 + k * 0.4, 0.3 + k * 0.15)
    hiss('highpass', 2600, 900, 0, 0.07, 0.22)
  },
  /** coup critique : une note claire par-dessus */
  crit() { [1175, 1760, 2349].forEach((f, i) => tone('triangle', f, f, 0.02 + i * 0.045, 0.22, 0.09)) },
  /** les coups s'enchaînent : la note monte */
  combo(i = 0) { const f = 520 * Math.pow(1.122, Math.min(i, 8)); tone('triangle', f, f * 1.5, 0, 0.12, 0.1) },
  shatter() { for (let i = 0; i < 7; i++) tone('triangle', 1500 + Math.random() * 2600, 700, i * 0.025, 0.2, 0.06); hiss('highpass', 3500, 900, 0, 0.4, 0.2) },
  poof() { hiss('lowpass', 1800, 140, 0, 0.4, 0.26); tone('sine', 420, 80, 0, 0.3, 0.14) },
  guard() { tone('triangle', 520, 520, 0, 0.1, 0.1); tone('triangle', 780, 780, 0.06, 0.18, 0.1) },
  tick(i = 0) { tone('triangle', 900 + i * 90, 600, 0, 0.07, 0.1) },
  note(i = 0) { const f = [659, 784, 880, 988, 1175][i % 5]; tone('sine', f, f, 0, 0.5, 0.11) },
  magic() { [523, 784, 1047, 1568].forEach((f, i) => tone('sine', f, f * 1.01, i * 0.06, 0.45, 0.07)); hiss('bandpass', 1200, 5200, 0, 0.5, 0.05) },
  heal() { [659, 831, 988, 1319].forEach((f, i) => tone('sine', f, f, i * 0.08, 0.5, 0.09)) },
  splash() { hiss('lowpass', 3200, 260, 0, 0.8, 0.4); hiss('bandpass', 900, 300, 0.05, 0.6, 0.22) },
  wind() { hiss('bandpass', 300, 1400, 0, 1.1, 0.26, 0.7) },
  cry() { tone('sawtooth', 900, 1500, 0, 0.16, 0.07); tone('sawtooth', 1500, 620, 0.16, 0.36, 0.08) },
  roar() { tone('sawtooth', 120, 52, 0, 1.0, 0.18); tone('square', 88, 40, 0.05, 0.9, 0.08); hiss('lowpass', 900, 160, 0, 1.0, 0.3) },
  rumble() { tone('sine', 46, 64, 0, 1.2, 0.34); hiss('lowpass', 160, 420, 0, 1.2, 0.3) },
  boom() { tone('sine', 120, 28, 0, 0.9, 0.6); hiss('lowpass', 2200, 80, 0, 0.9, 0.5) },
  snap() { tone('square', 300, 80, 0, 0.08, 0.18); hiss('highpass', 3000, 1200, 0, 0.12, 0.25) },
  coins() { for (let i = 0; i < 5; i++) tone('triangle', 1400 + Math.random() * 900, 1300, i * 0.06, 0.12, 0.07) },
  choir() { [262, 330, 392, 523, 659].forEach((f, i) => { tone('sine', f, f, i * 0.12, 2.0, 0.07); tone('triangle', f * 2, f * 2, i * 0.12, 1.6, 0.02) }) },
  /** la bannière claque */
  slam() { tone('sine', 150, 36, 0, 0.5, 0.5); hiss('highpass', 1200, 6000, 0, 0.3, 0.22); tone('sawtooth', 220, 440, 0.04, 0.5, 0.06); tone('sawtooth', 330, 660, 0.04, 0.5, 0.05) },
  /** la jauge est pleine */
  full() { [784, 988, 1319].forEach((f, i) => tone('triangle', f, f, i * 0.07, 0.3, 0.1)) },
  select() { tone('triangle', 660, 880, 0, 0.06, 0.08) },
  hover() { tone('sine', 520, 520, 0, 0.035, 0.04) },
  success() { [523, 659, 784].forEach((f, i) => tone('triangle', f, f, i * 0.07, 0.25, 0.1)) },
  fanfare() { [[523, 0], [523, 0.13], [523, 0.26], [698, 0.4], [587, 0.66], [698, 0.82], [880, 0.98]].forEach(([f, s], i) => { tone('triangle', f, f, s, i === 6 ? 0.9 : 0.24, 0.14); tone('square', f / 2, f / 2, s, i === 6 ? 0.8 : 0.2, 0.03) }) },
}
