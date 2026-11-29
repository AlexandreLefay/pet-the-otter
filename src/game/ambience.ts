import { audioOut, sound } from './sound'

// ——— L'ambiance sonore, très discrète, synthétisée comme le reste (aucun fichier) :
//   - l'eau qui clapote (un bruit sourd qui va et vient) et un souffle de vent léger ;
//   - de temps en temps, une loutre qui couine, une mouette au loin, une goutte qui tombe ;
//   - aux commandes du biplan, le ronron du moteur et le vent de la vitesse.
// Elle ne joue qu'en vol (en vue du dessus, seuls les sons du jeu restent) et se tait avec le
// bouton muet.

let started = false
/** l'ambiance est voulue (on vole) : si le son était coupé, elle démarre quand on le remet */
let wanted = false
let timers: number[] = []
/** le fond (eau, vent) : on le fait taire en douceur en quittant le vol */
let bed: { gain: GainNode; sources: AudioScheduledSourceNode[] } | null = null
let engine: { gain: GainNode; motor: OscillatorNode; wind: GainNode; stop: () => void } | null = null

/** Un tampon de bruit (blanc, ou « brun » : plus doux, plus grave) qu'on joue en boucle. */
function noise(ctx: AudioContext, brown: boolean) {
  const len = ctx.sampleRate * 3
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 } else d[i] = w
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  return src
}

/** Une modulation lente (LFO) branchée sur un paramètre. */
function lfo(ctx: AudioContext, freq: number, depth: number, target: AudioParam) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.frequency.value = freq
  g.gain.value = depth
  o.connect(g).connect(target)
  o.start()
}

/** Un petit événement au hasard, puis on reprogramme le suivant. */
function every(minS: number, maxS: number, play: (ctx: AudioContext, out: AudioNode) => void) {
  const next = () => {
    const id = window.setTimeout(() => {
      const a = audioOut()
      if (a && document.visibilityState === 'visible') play(a.ctx, a.out)
      next()
    }, (minS + Math.random() * (maxS - minS)) * 1000)
    timers.push(id)
  }
  next()
}

/** Une note glissée, avec son enveloppe (pour les cris et les gouttes). */
function chirp(ctx: AudioContext, out: AudioNode, type: OscillatorType, from: number, to: number, start: number, dur: number, vol: number, filter = 0) {
  const t = ctx.currentTime + start
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let node: AudioNode = o
  if (filter) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = filter
    node = o.connect(f)
  }
  node.connect(g).connect(out)
  o.start(t)
  o.stop(t + dur + 0.05)
}

export const ambience = {
  /** Lance l'ambiance (au premier geste ; sans effet si elle tourne déjà ou si le son est coupé). */
  start() {
    wanted = true
    if (started) return
    const a = audioOut()
    if (!a) return
    started = true
    const ctx = a.ctx
    // tout le fond passe par un gain qui monte en douceur (et redescend à l'arrêt)
    const out = ctx.createGain()
    out.gain.setValueAtTime(0.0001, ctx.currentTime)
    out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.5)
    out.connect(a.out)
    // l'eau qui clapote : bruit brun, filtré grave, qui monte et descend doucement
    const water = noise(ctx, true)
    const wf = ctx.createBiquadFilter()
    wf.type = 'lowpass'
    wf.frequency.value = 420
    const wg = ctx.createGain()
    wg.gain.value = 0.05
    lfo(ctx, 0.13, 0.025, wg.gain)
    lfo(ctx, 0.07, 120, wf.frequency)
    water.connect(wf).connect(wg).connect(out)
    water.start()
    // un souffle de vent, à peine audible
    const wind = noise(ctx, false)
    const bf = ctx.createBiquadFilter()
    bf.type = 'bandpass'
    bf.frequency.value = 650
    bf.Q.value = 0.6
    const bg = ctx.createGain()
    bg.gain.value = 0.006
    lfo(ctx, 0.05, 0.004, bg.gain)
    wind.connect(bf).connect(bg).connect(out)
    wind.start()
    bed = { gain: out, sources: [water, wind] }
    // une loutre qui couine : deux petits cris aigus
    every(9, 22, (c, o) => {
      const f = 1100 + Math.random() * 500
      chirp(c, o, 'sine', f, f * 1.45, 0, 0.09, 0.025)
      chirp(c, o, 'sine', f * 1.1, f * 1.7, 0.13, 0.11, 0.02)
    })
    // une mouette au loin
    every(25, 50, (c, o) => {
      ;[0, 0.32, 0.6].forEach((s, i) => chirp(c, o, 'sawtooth', 1250 - i * 60, 820, s, 0.24, 0.007, 1800))
    })
    // une goutte qui tombe dans la mare
    every(6, 14, (c, o) => {
      const f = 700 + Math.random() * 500
      chirp(c, o, 'sine', f, f * 2.2, 0, 0.07, 0.03)
    })
  },

  /** Le moteur du biplan : on / off, et `fast` quand on accélère. */
  engine(on: boolean, fast = false) {
    const a = audioOut()
    if (on && !engine && a) {
      const { ctx, out } = a
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.012, ctx.currentTime + 1.2) // un ronron lointain
      gain.connect(out)
      // le moteur : une dent de scie grave, filtrée, hachée par l'hélice
      const motor = ctx.createOscillator()
      motor.type = 'sawtooth'
      motor.frequency.value = 62
      const mf = ctx.createBiquadFilter()
      mf.type = 'lowpass'
      mf.frequency.value = 380
      const chop = ctx.createGain()
      chop.gain.value = 0.7
      lfo(ctx, 22, 0.3, chop.gain)
      motor.connect(mf).connect(chop).connect(gain)
      motor.start()
      // le vent de la vitesse
      const air = noise(ctx, false)
      const af = ctx.createBiquadFilter()
      af.type = 'bandpass'
      af.frequency.value = 900
      af.Q.value = 0.5
      const wind = ctx.createGain()
      wind.gain.value = 0.25
      air.connect(af).connect(wind).connect(gain)
      air.start()
      engine = {
        gain, motor, wind,
        stop: () => {
          const t = ctx.currentTime
          gain.gain.cancelScheduledValues(t)
          gain.gain.setValueAtTime(gain.gain.value, t)
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8)
          motor.stop(t + 0.9)
          air.stop(t + 0.9)
        },
      }
    }
    if (!on && engine) { engine.stop(); engine = null }
    if (on && engine && a) {
      // en accélérant, le moteur monte dans les tours et le vent forcit
      const t = a.ctx.currentTime
      engine.motor.frequency.setTargetAtTime(fast ? 88 : 62, t, 0.4)
      engine.wind.gain.setTargetAtTime(fast ? 0.6 : 0.25, t, 0.4)
    }
  },

  stop() {
    wanted = false
    started = false
    timers.forEach(clearTimeout)
    timers = []
    ambience.engine(false)
    if (bed) {
      const { gain, sources } = bed
      const t = gain.context.currentTime
      gain.gain.cancelScheduledValues(t)
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8)
      sources.forEach(s => s.stop(t + 0.9))
      bed = null
    }
  },
}

// le bouton muet coupe tout (le contexte est suspendu) ; si l'ambiance n'avait pas pu démarrer
// en vol parce que le son était coupé, elle démarre quand on le remet
sound.subscribe(m => { if (!m && wanted) ambience.start() })
