import { audioOut } from './sound'

// ——— Le fond sonore de la mer de nuit, dans l'arrivée : synthétisé (aucun fichier), en couches
// qu'on dose image par image (`keep`) :
//   - la mer : un bruit brun grave, qui monte et redescend au rythme des vagues ;
//   - le ressac : un souffle plus clair, par bouffées, quand une vague se brise ;
//   - le vent : deux bandes de bruit résonantes qui glissent lentement (il siffle et hurle) ;
//   - la pluie : un crépitement aigu, et des gouttes au hasard ;
//   - la tornade : un grondement sourd qui roule.
// Le tonnerre (`thunder`) : un claquement sec si l'éclair est proche, puis un roulement qui
// s'étire en plusieurs vagues. Si on cesse d'appeler `keep` (fin de la scène, « passer »), tout
// s'éteint en douceur.

export interface Weather {
  /** la houle, de 0 (calme) à 1 (tempête) */
  sea: number
  /** la pluie, de 0 à 1 */
  rain: number
  /** la tornade, de 0 (absente) à 1 (toute proche) */
  twister: number
}

/** le fond reste discret, sous les voix et les bulles */
const BED = 0.5
/** et le tonnerre */
const LOUD = 0.65

type Layer = { gain: GainNode; vol: (w: Weather) => number }
let bed: { layers: Layer[]; sources: AudioScheduledSourceNode[]; timers: number[]; seen: number; watch: number } | null = null
let buffers: { white: AudioBuffer; brown: AudioBuffer } | null = null

function noiseBuffers(ctx: AudioContext) {
  if (buffers && buffers.white.sampleRate === ctx.sampleRate) return buffers
  const len = ctx.sampleRate * 4
  const white = ctx.createBuffer(1, len, ctx.sampleRate), brown = ctx.createBuffer(1, len, ctx.sampleRate)
  const w = white.getChannelData(0), b = brown.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    w[i] = Math.random() * 2 - 1
    last = (last + 0.02 * w[i]) / 1.02
    b[i] = last * 3.5
  }
  buffers = { white, brown }
  return buffers
}

function source(ctx: AudioContext, buf: AudioBuffer) {
  const s = ctx.createBufferSource()
  s.buffer = buf
  s.loop = true
  s.start(0, Math.random() * 3)
  return s
}
function filter(ctx: AudioContext, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  return f
}
/** Une modulation lente : `param` oscille de ± `depth` autour de sa valeur. */
function lfo(ctx: AudioContext, freq: number, depth: number, param: AudioParam, sources: AudioScheduledSourceNode[]) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.frequency.value = freq
  g.gain.value = depth
  o.connect(g).connect(param)
  o.start()
  sources.push(o)
}

function start() {
  const a = audioOut()
  if (!a) return null
  const { ctx, out } = a
  const { white, brown } = noiseBuffers(ctx)
  const sources: AudioScheduledSourceNode[] = [], layers: Layer[] = [], timers: number[] = []
  const layer = (vol: Layer['vol']) => {
    const g = ctx.createGain()
    g.gain.value = 0
    g.connect(out)
    layers.push({ gain: g, vol })
    return g
  }

  // la mer : grave, elle respire (deux vagues de périodes différentes, jamais en phase)
  {
    const s = source(ctx, brown), f = filter(ctx, 'lowpass', 380), swell = ctx.createGain()
    swell.gain.value = 0.7
    lfo(ctx, 0.11, 0.3, swell.gain, sources)
    lfo(ctx, 0.07, 140, f.frequency, sources)
    s.connect(f).connect(swell).connect(layer(w => 0.32 + w.sea * 0.4))
    sources.push(s)
  }
  // le ressac : un souffle plus clair, par bouffées qui se brisent
  {
    const s = source(ctx, white), f = filter(ctx, 'bandpass', 900, 0.6), lp = filter(ctx, 'lowpass', 2600), puff = ctx.createGain()
    puff.gain.value = 0
    s.connect(f).connect(lp).connect(puff).connect(layer(w => 0.05 + w.sea * 0.22))
    sources.push(s)
    // une vague qui déferle : ça monte vite, ça s'étale longtemps
    const crash = () => {
      const t = ctx.currentTime, up = 0.35 + Math.random() * 0.5, down = 1.6 + Math.random() * 1.8
      puff.gain.cancelScheduledValues(t)
      puff.gain.setValueAtTime(Math.max(0.0001, puff.gain.value), t)
      puff.gain.linearRampToValueAtTime(0.6 + Math.random() * 0.4, t + up)
      puff.gain.exponentialRampToValueAtTime(0.03, t + up + down)
      f.frequency.setValueAtTime(600 + Math.random() * 300, t)
      f.frequency.exponentialRampToValueAtTime(1300 + Math.random() * 500, t + up)
      f.frequency.exponentialRampToValueAtTime(500, t + up + down)
      timers.push(window.setTimeout(crash, (up + down) * 1000 * (0.55 + Math.random() * 0.5)))
    }
    crash()
  }
  // le vent : deux bandes résonantes qui glissent ; plus il souffle, plus il siffle haut
  ;[[420, 0.09, 180, 3.5], [760, 0.13, 320, 5]].forEach(([freq, rate, depth, q], i) => {
    const s = source(ctx, white), f = filter(ctx, 'bandpass', freq, q), g = ctx.createGain()
    g.gain.value = 0.8
    lfo(ctx, rate, depth, f.frequency, sources)
    lfo(ctx, rate * 1.7, 0.35, g.gain, sources)
    s.connect(f).connect(g).connect(layer(w => (i ? 0.22 : 0.34) * Math.max(0, w.sea - 0.25) / 0.75 + 0.02))
    sources.push(s)
  })
  // la pluie : un crépitement aigu et serré…
  {
    const s = source(ctx, white), hp = filter(ctx, 'highpass', 2400), lp = filter(ctx, 'lowpass', 9000)
    s.connect(hp).connect(lp).connect(layer(w => w.rain * 0.12))
    sources.push(s)
    // …et des gouttes qui claquent sur l'eau, au hasard
    const drops = ctx.createGain()
    drops.gain.value = 0
    drops.connect(out)
    layers.push({ gain: drops, vol: w => w.rain * 0.5 })
    const drop = () => {
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f0 = 1800 + Math.random() * 2600
      o.type = 'sine'
      o.frequency.setValueAtTime(f0, t)
      o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + 0.05)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.04 + Math.random() * 0.05, t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
      o.connect(g).connect(drops)
      o.start(t)
      o.stop(t + 0.08)
      timers.push(window.setTimeout(drop, 18 + Math.random() * 70))
    }
    drop()
  }
  // la tornade : un grondement qui roule, avec un souffle creux par-dessus
  {
    const s = source(ctx, brown), f = filter(ctx, 'lowpass', 150, 1.2), g = ctx.createGain()
    g.gain.value = 0.8
    lfo(ctx, 0.6, 0.25, g.gain, sources)
    lfo(ctx, 0.23, 40, f.frequency, sources)
    s.connect(f).connect(g).connect(layer(w => w.twister * 0.42))
    const h = source(ctx, white), hf = filter(ctx, 'bandpass', 260, 2.5)
    lfo(ctx, 0.31, 90, hf.frequency, sources)
    h.connect(hf).connect(layer(w => w.twister * 0.22))
    sources.push(s, h)
  }

  return { layers, sources, timers }
}

function stop(fade = 0.8) {
  if (!bed) return
  const b = bed
  bed = null
  window.clearInterval(b.watch)
  b.timers.forEach(id => window.clearTimeout(id))
  const a = audioOut()
  const t = a?.ctx.currentTime ?? 0
  b.layers.forEach(l => {
    l.gain.gain.cancelScheduledValues(t)
    l.gain.gain.setTargetAtTime(0, t, fade / 4)
  })
  window.setTimeout(() => b.sources.forEach(s => { try { s.stop() } catch { /* déjà arrêtée */ } }), fade * 1000 + 200)
}

export const stormSound = {
  /** À appeler à chaque image : démarre le fond au besoin, et dose ses couches. */
  keep(w: Weather) {
    if (!bed) {
      const made = start()
      if (!made) return
      const watch = window.setInterval(() => { if (bed && performance.now() - bed.seen > 400) stop() }, 200)
      bed = { ...made, seen: performance.now(), watch }
    }
    bed.seen = performance.now()
    const t = bed.layers[0].gain.context.currentTime
    bed.layers.forEach(l => l.gain.gain.setTargetAtTime(Math.max(0, l.vol(w)) * BED, t, 0.25))
  },
  stop,
  /** Le tonnerre : `near` = 1 tout près (claquement sec), 0 au loin (rien qu'un roulement). */
  thunder(near = 0.5) {
    const a = audioOut()
    if (!a) return
    const { ctx } = a
    const out = ctx.createGain()
    out.gain.value = LOUD
    out.connect(a.out)
    const { white, brown } = noiseBuffers(ctx)
    const t = ctx.currentTime
    // le claquement : un déchirement aigu, très court
    if (near > 0.3) {
      const s = ctx.createBufferSource(), f = filter(ctx, 'highpass', 1400), g = ctx.createGain()
      s.buffer = white
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.8 * near, t + 0.005)
      g.gain.exponentialRampToValueAtTime(0.12 * near, t + 0.06)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      s.connect(f).connect(g).connect(out)
      s.start(t, Math.random() * 3)
      s.stop(t + 0.5)
    }
    // le roulement : un grave qui gronde par vagues, puis s'éloigne
    const delay = (1 - near) * 0.35, len = 3.2 + (1 - near) * 2
    const s = ctx.createBufferSource(), f = filter(ctx, 'lowpass', 900), g = ctx.createGain()
    s.buffer = brown
    s.loop = true
    f.frequency.setValueAtTime(700 + near * 900, t + delay)
    f.frequency.exponentialRampToValueAtTime(140, t + delay + len)
    g.gain.setValueAtTime(0.0001, t)
    let at = t + delay
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(1.8 * (0.6 + near * 0.4), at + 0.08)
    // trois ou quatre reprises, de moins en moins fortes
    const n = 3 + Math.floor(Math.random() * 2)
    for (let i = 1; i <= n; i++) {
      const dip = at + (len / (n + 1)) * (0.5 + Math.random() * 0.4)
      g.gain.exponentialRampToValueAtTime(0.25 / i, dip)
      at = dip + 0.2 + Math.random() * 0.3
      g.gain.exponentialRampToValueAtTime(1.5 / (i * 0.8 + 0.4), at)
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + len)
    s.connect(f).connect(g).connect(out)
    s.start(t, Math.random() * 3)
    s.stop(t + delay + len + 0.1)
    // et le sol qui tremble : une basse qui tombe
    const o = ctx.createOscillator(), og = ctx.createGain()
    o.frequency.setValueAtTime(70, t + delay)
    o.frequency.exponentialRampToValueAtTime(32, t + delay + 1.4)
    og.gain.setValueAtTime(0.0001, t + delay)
    og.gain.exponentialRampToValueAtTime(0.55 * (0.5 + near * 0.5), t + delay + 0.05)
    og.gain.exponentialRampToValueAtTime(0.0001, t + delay + 1.6)
    o.connect(og).connect(out)
    o.start(t + delay)
    o.stop(t + delay + 1.7)
  },
  /** Une vague qui s'écrase tout près : un souffle grave qui s'ouvre puis retombe en écume. */
  splash(size = 1) {
    const a = audioOut()
    if (!a) return
    const { ctx, out } = a
    const { white, brown } = noiseBuffers(ctx)
    const t = ctx.currentTime, len = 0.9 + size * 0.8
    const body = ctx.createBufferSource(), bf = filter(ctx, 'lowpass', 300), bg = ctx.createGain()
    body.buffer = brown
    bf.frequency.setValueAtTime(250, t)
    bf.frequency.exponentialRampToValueAtTime(900 + size * 500, t + 0.12)
    bf.frequency.exponentialRampToValueAtTime(200, t + len)
    bg.gain.setValueAtTime(0.0001, t)
    bg.gain.exponentialRampToValueAtTime(1.1 * size, t + 0.06)
    bg.gain.exponentialRampToValueAtTime(0.0001, t + len)
    body.connect(bf).connect(bg).connect(out)
    body.start(t, Math.random() * 3)
    body.stop(t + len + 0.05)
    const foam = ctx.createBufferSource(), ff = filter(ctx, 'bandpass', 2400, 0.5), fg = ctx.createGain()
    foam.buffer = white
    fg.gain.setValueAtTime(0.0001, t)
    fg.gain.exponentialRampToValueAtTime(0.2 * size, t + 0.15)
    fg.gain.exponentialRampToValueAtTime(0.0001, t + len * 1.3)
    foam.connect(ff).connect(fg).connect(out)
    foam.start(t, Math.random() * 3)
    foam.stop(t + len * 1.3 + 0.05)
  },
  /** Une rafale qui passe : le vent qui enfle et monte, puis s'en va. */
  gust() {
    const a = audioOut()
    if (!a) return
    const { ctx, out } = a
    const { white } = noiseBuffers(ctx)
    const t = ctx.currentTime
    const s = ctx.createBufferSource(), f = filter(ctx, 'bandpass', 300, 2), g = ctx.createGain()
    s.buffer = white
    f.frequency.setValueAtTime(260, t)
    f.frequency.exponentialRampToValueAtTime(1500, t + 0.8)
    f.frequency.exponentialRampToValueAtTime(700, t + 1.5)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5)
    s.connect(f).connect(g).connect(out)
    s.start(t, Math.random() * 3)
    s.stop(t + 1.6)
  },
  /** Un choc sourd, sans timbre (pas de fanfare) : pour les cases qui claquent. */
  thud() {
    const a = audioOut()
    if (!a) return
    const { ctx, out } = a
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(95, t)
    o.frequency.exponentialRampToValueAtTime(38, t + 0.3)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + 0.4)
  },
  /** Un tintement clair (une étoile qui s'allume) : deux partiels purs, longue extinction. */
  chime() {
    const a = audioOut()
    if (!a) return
    const { ctx, out } = a
    const t = ctx.currentTime
    ;[[1568, 0.1, 2.2], [2349, 0.05, 1.4], [3136, 0.025, 0.9]].forEach(([f, v, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(v, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(g).connect(out)
      o.start(t)
      o.stop(t + d + 0.05)
    })
  },
  /** On frappe à une porte en bois : un choc creux et bref. */
  knock(i = 0) {
    const a = audioOut()
    if (!a) return
    const { ctx, out } = a
    const { white } = noiseBuffers(ctx)
    const t = ctx.currentTime
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(190 - i * 12, t)
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + 0.15)
    const s = ctx.createBufferSource(), f = filter(ctx, 'bandpass', 900 - i * 60, 3), sg = ctx.createGain()
    s.buffer = white
    sg.gain.setValueAtTime(0.0001, t)
    sg.gain.exponentialRampToValueAtTime(0.5, t + 0.002)
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
    s.connect(f).connect(sg).connect(out)
    s.start(t, Math.random() * 3)
    s.stop(t + 0.08)
  },
}
