import * as THREE from 'three'
import { INK, type Kit } from '../kit'
import { painted } from '../textures'

// ——— Les effets de combat, à l'encre : éclats d'impact, croissants de lame, gerbes d'eau, de
// plumes, de notes, ondes au sol, rayons, chiffres et mentions. Tout est en noir et blanc.
// Le temps est celui de la scène (il s'arrête pendant les arrêts sur image).

const FONT = '"Space Mono", monospace'
const cache = new Map<string, THREE.Texture>()
/** Texture dessinée une seule fois. */
const tex = (key: string, w: number, h: number, paint: (x: CanvasRenderingContext2D) => void) => {
  let t = cache.get(key)
  if (!t) cache.set(key, (t = painted(w, h, x => { x.clearRect(0, 0, w, h); paint(x) })))
  return t
}
export const disposeFxTextures = () => { cache.forEach(t => t.dispose()); cache.clear() }

const ink = (x: CanvasRenderingContext2D, width: number, fill = '#ffffff') => {
  x.fillStyle = fill
  x.fill()
  x.lineWidth = width
  x.lineJoin = 'round'
  x.strokeStyle = '#1b1a18'
  x.stroke()
}

/** Éclat d'encre en étoile irrégulière. */
const burstTex = () => tex('burst', 256, 256, x => {
  x.translate(128, 128)
  const spikes = 13
  for (const [k, fill] of [[1, '#1b1a18'], [0.8, '#ffffff']] as const) {
    x.beginPath()
    for (let i = 0; i <= spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2
      const r = (i % 2 ? 40 + ((i * 37) % 19) : 96 + ((i * 53) % 30)) * k
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    x.closePath()
    x.fillStyle = fill
    x.fill()
  }
  x.fillStyle = '#1b1a18'
  ;[[0.3, 120], [1.9, 122], [3.6, 118], [5.0, 121]].forEach(([a, r]) => { x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 6, 0, Math.PI * 2); x.fill() })
})

/** Croissant d'un coup de lame, coup de pinceau effilé. */
const slashTex = () => tex('slash', 512, 256, x => {
  for (const [w, color] of [[1, '#1b1a18'], [0.66, '#ffffff']] as const) {
    x.beginPath()
    x.moveTo(16, 200)
    x.quadraticCurveTo(256, -70 - 40 * (w - 0.66), 496, 200)
    x.quadraticCurveTo(256, 40 + 60 * (w === 1 ? 1 : 0.35), 16, 200)
    x.closePath()
    x.fillStyle = color
    x.fill()
  }
  // quelques poils de pinceau
  x.strokeStyle = '#1b1a18'
  x.lineWidth = 3
  ;[10, 24, 40].forEach(d => { x.beginPath(); x.moveTo(90 + d, 168 + d); x.quadraticCurveTo(256, 42 + d, 420 - d, 168 + d); x.stroke() })
})

export type Bit = 'drop' | 'feather' | 'note' | 'puff' | 'star' | 'pebble' | 'zzz' | 'shard' | 'plus' | 'paper' | 'up' | 'down'
const bitTex = (kind: Bit) => tex(kind, 64, 64, x => {
  x.beginPath()
  if (kind === 'drop') { x.moveTo(32, 6); x.bezierCurveTo(54, 32, 52, 58, 32, 58); x.bezierCurveTo(12, 58, 10, 32, 32, 6); ink(x, 5) }
  else if (kind === 'feather') { x.moveTo(8, 56); x.quadraticCurveTo(10, 18, 56, 8); x.quadraticCurveTo(52, 46, 14, 52); x.closePath(); ink(x, 4); x.beginPath(); x.moveTo(8, 56); x.lineTo(46, 18); x.stroke() }
  else if (kind === 'note') { x.ellipse(22, 48, 12, 9, -0.4, 0, Math.PI * 2); ink(x, 4, '#1b1a18'); x.beginPath(); x.moveTo(33, 46); x.lineTo(33, 8); x.quadraticCurveTo(52, 12, 52, 30); x.lineWidth = 6; x.stroke() }
  else if (kind === 'puff') { ;[[24, 36, 18], [42, 34, 16], [32, 24, 15]].forEach(([a, b, r]) => { x.moveTo(a + r, b); x.arc(a, b, r, 0, Math.PI * 2) }); x.lineWidth = 8; x.strokeStyle = '#1b1a18'; x.stroke(); x.fillStyle = '#efeae0'; x.fill() }
  else if (kind === 'star') { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 9 : 28; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r) } x.closePath(); ink(x, 4) }
  else if (kind === 'pebble') { x.ellipse(32, 34, 25, 17, 0.2, 0, Math.PI * 2); ink(x, 5, '#d6d2ca') }
  else if (kind === 'shard') { x.moveTo(6, 40); x.lineTo(58, 26); x.lineTo(22, 52); x.closePath(); ink(x, 3, '#1b1a18') }
  else if (kind === 'paper') { x.rect(14, 8, 36, 48); ink(x, 4); x.fillStyle = '#1b1a18'; [18, 25, 32, 39].forEach((y, i) => x.fillRect(20, y, i === 3 ? 12 : 24, 3)) }
  else if (kind === 'up' || kind === 'down') { const s = kind === 'up' ? 1 : -1; x.moveTo(32, 32 - 24 * s); x.lineTo(56, 32 + 4 * s); x.lineTo(42, 32 + 4 * s); x.lineTo(42, 32 + 24 * s); x.lineTo(22, 32 + 24 * s); x.lineTo(22, 32 + 4 * s); x.lineTo(8, 32 + 4 * s); x.closePath(); ink(x, 4, kind === 'up' ? '#ffffff' : '#57534d') }
  else if (kind === 'plus') { x.rect(25, 8, 14, 48); x.rect(8, 25, 48, 14); x.lineWidth = 7; x.strokeStyle = '#1b1a18'; x.stroke(); x.fillStyle = '#ffffff'; x.fill() }
  else { x.font = `700 46px ${FONT}`; x.lineWidth = 8; x.strokeStyle = '#ffffff'; x.strokeText('z', 18, 48); x.fillStyle = '#1b1a18'; x.fillText('z', 18, 48) }
})

/** Colonne de lumière : blanche, bordée de deux traits. */
const beamTex = () => tex('beam', 128, 64, x => {
  const g = x.createLinearGradient(0, 0, 128, 0)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(0.16, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.5, 'rgba(255,255,255,1)')
  g.addColorStop(0.84, 'rgba(255,255,255,0.85)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 64)
  x.fillStyle = '#1b1a18'
  x.fillRect(17, 0, 3, 64)
  x.fillRect(108, 0, 3, 64)
  x.fillStyle = 'rgba(27,26,24,0.35)'
  x.fillRect(34, 0, 2, 64)
  x.fillRect(90, 0, 2, 64)
})

/** Gerbe d'eau dressée. */
const gushTex = () => tex('gush', 128, 256, x => {
  x.beginPath()
  x.moveTo(20, 252)
  x.bezierCurveTo(34, 160, 18, 110, 34, 62)
  x.bezierCurveTo(40, 92, 46, 96, 50, 78)
  x.bezierCurveTo(52, 46, 58, 22, 66, 6)
  x.bezierCurveTo(70, 40, 74, 62, 80, 88)
  x.bezierCurveTo(86, 84, 90, 70, 94, 52)
  x.bezierCurveTo(106, 110, 98, 170, 110, 252)
  x.closePath()
  ink(x, 6)
  x.lineWidth = 3
  ;[[46, 120, 44, 240], [66, 70, 66, 230], [86, 120, 88, 236]].forEach(([a, b, c, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke() })
})

const textTex = (text: string, size: number, light: boolean) => {
  const w = Math.max(64, Math.ceil(text.length * size * 0.64) + 40), h = Math.ceil(size * 1.5)
  const t = painted(w, h, x => {
    x.font = `700 ${size}px ${FONT}`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.lineJoin = 'round'
    x.lineWidth = size * 0.24
    x.strokeStyle = light ? '#1b1a18' : '#ffffff'
    x.strokeText(text, w / 2, h / 2)
    if (!light) {
      // double liseré : lisible sur le papier comme sur la nuit
      x.lineWidth = size * 0.035
      x.strokeStyle = '#1b1a18'
      x.strokeText(text, w / 2, h / 2)
    }
    x.fillStyle = light ? '#ffffff' : '#1b1a18'
    x.fillText(text, w / 2, h / 2)
  })
  return { t, aspect: w / h }
}

interface Effect { obj: THREE.Object3D; age: number; life: number; tick: (k: number, age: number, dt: number) => void; end?: () => void }
export type Fx = ReturnType<typeof createFx>

export function createFx(kit: Kit, scene: THREE.Scene) {
  const live: Effect[] = []
  const add = (obj: THREE.Object3D, life: number, tick: Effect['tick'], end?: () => void, delay = 0) => {
    obj.visible = delay <= 0
    scene.add(obj)
    live.push({ obj, age: -delay, life, tick, end })
  }
  const sprite = (map: THREE.Texture, front = false) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: !front, depthWrite: false, fog: false }))
    s.renderOrder = front ? 30 : 12
    return s
  }
  const free = (s: THREE.Sprite) => () => s.material.dispose()
  const ringGeo = new THREE.RingGeometry(0.9, 1, 64)
  const planeGeo = new THREE.PlaneGeometry(1, 1)

  /** Éclat d'impact. */
  const burst = (at: THREE.Vector3, size = 1) => {
    const s = sprite(burstTex(), true)
    s.position.copy(at)
    s.material.rotation = Math.random() * Math.PI
    add(s, 0.26, k => {
      s.scale.setScalar(size * (0.55 + Math.min(1, k * 4) * 0.9 + k * 0.25))
      s.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
    }, free(s))
  }

  /** Texte qui saute, rebondit, puis monte et s'efface. */
  const label = (at: THREE.Vector3, text: string, o: { size?: number; light?: boolean; delay?: number; drift?: number; life?: number } = {}) => {
    const { t, aspect } = textTex(text, 72, o.light ?? false)
    const s = sprite(t, true)
    s.renderOrder = 40
    const h = (o.size ?? 1) * 0.46, base = at.clone(), drift = o.drift ?? (Math.random() - 0.5) * 0.5
    add(s, o.life ?? 1.15, k => {
      const pop = k < 0.1 ? 0.4 + (k / 0.1) * 1.3 : k < 0.2 ? 1.7 - ((k - 0.1) / 0.1) * 0.7 : 1
      s.scale.set(h * aspect * pop, h * pop, 1)
      // une petite cloche, comme un chiffre qui saute
      const j = Math.min(1, k / 0.45)
      s.position.set(base.x + drift * j, base.y + Math.sin(j * Math.PI) * 0.42 + Math.max(0, k - 0.6) * 0.7, base.z)
      s.material.opacity = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25
    }, () => { t.dispose(); s.material.dispose() }, o.delay ?? 0)
  }

  /** Onde au sol. */
  const ring = (at: THREE.Vector3, size: number, life = 0.5, o: { light?: boolean; delay?: number; flat?: boolean } = {}) => {
    const m = new THREE.MeshBasicMaterial({ color: o.light ? 0xffffff : INK, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })
    const r = new THREE.Mesh(ringGeo, m)
    r.position.set(at.x, o.flat === false ? at.y : 0.04, at.z)
    if (o.flat !== false) r.rotation.x = -Math.PI / 2
    r.renderOrder = 6
    add(r, life, k => {
      r.scale.setScalar(0.05 + size * (1 - Math.pow(1 - k, 3)))
      m.opacity = (1 - k) * 0.9
    }, () => m.dispose(), o.delay ?? 0)
  }

  /** Croissant de lame. `angle` : rotation à l'écran ; `flip` : coup inverse. */
  const slash = (at: THREE.Vector3, size = 1.6, angle = 0, flip = false) => {
    const s = sprite(slashTex(), true)
    s.position.copy(at)
    s.material.rotation = angle
    add(s, 0.24, k => {
      const g = 0.6 + Math.min(1, k * 5) * 0.55
      s.scale.set(size * g * (flip ? -1 : 1), size * 0.5 * g * (1 - k * 0.35), 1)
      s.material.opacity = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55
    }, free(s))
  }

  /** Une gerbe de petites choses. */
  const spray = (kind: Bit, at: THREE.Vector3, n: number, o: { speed?: number; up?: number; gravity?: number; life?: number; size?: number; spin?: number; spread?: number; dir?: THREE.Vector3; delay?: number } = {}) => {
    const map = bitTex(kind)
    for (let i = 0; i < n; i++) {
      const s = sprite(map)
      const a = Math.random() * Math.PI * 2, sp = (o.speed ?? 2) * (0.35 + Math.random() * 0.9)
      const v = new THREE.Vector3(Math.cos(a) * sp, (o.up ?? 2) * (0.4 + Math.random() * 0.8), Math.sin(a) * sp * 0.7)
      if (o.dir) v.add(o.dir)
      const w = o.spread ?? 0.2
      s.position.set(at.x + (Math.random() - 0.5) * w * 2, at.y + (Math.random() - 0.5) * w, at.z + (Math.random() - 0.5) * w * 2)
      const size = (o.size ?? 0.22) * (0.6 + Math.random() * 0.7), spin = (o.spin ?? 4) * (Math.random() - 0.5) * 2
      s.material.rotation = Math.random() * 6
      if (kind === 'note' || kind === 'plus' || kind === 'zzz' || kind === 'up' || kind === 'down') s.material.rotation = (Math.random() - 0.5) * 0.5
      add(s, (o.life ?? 0.7) * (0.7 + Math.random() * 0.5), (k, _age, dt) => {
        v.y -= (o.gravity ?? 6) * dt
        s.position.addScaledVector(v, dt)
        if (s.position.y < 0.05 && v.y < 0) { s.position.y = 0.05; v.multiplyScalar(0.5); v.y *= -0.5 }
        s.material.rotation += spin * dt
        const grow = kind === 'puff' ? 0.5 + k * 1.1 : 1
        s.scale.setScalar(size * grow * Math.min(1, k * 8))
        s.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
      }, free(s), o.delay ?? 0)
    }
  }
  const dust = (at: THREE.Vector3, n = 6, dir?: THREE.Vector3) => spray('puff', new THREE.Vector3(at.x, 0.1, at.z), n, { speed: 1.1, up: 0.7, gravity: 0.6, life: 0.55, size: 0.32, spin: 1, dir })

  /** Une colonne de lumière qui tombe sur `at`. */
  const beam = (at: THREE.Vector3, width = 0.9, life = 0.8, delay = 0) => {
    const m = new THREE.MeshBasicMaterial({ map: beamTex(), transparent: true, depthWrite: false, fog: false })
    const b = new THREE.Mesh(planeGeo, m)
    b.position.set(at.x, 5, at.z)
    b.renderOrder = 14
    add(b, life, k => {
      const open = Math.min(1, k * 7)
      b.scale.set(width * open * (1 + Math.sin(k * 60) * 0.05), 10, 1)
      m.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
    }, () => m.dispose(), delay)
  }

  /** Une gerbe d'eau qui jaillit du sol. */
  const gush = (at: THREE.Vector3, h = 2, delay = 0) => {
    const s = sprite(gushTex())
    s.center.set(0.5, 0)
    s.position.set(at.x, 0, at.z)
    add(s, 0.6, k => {
      const up = k < 0.3 ? Math.sin((k / 0.3) * Math.PI * 0.5) : 1 - Math.pow((k - 0.3) / 0.7, 2)
      s.scale.set(h * 0.5 * (0.8 + 0.3 * (1 - up)), Math.max(0.01, h * up), 1)
    }, free(s), delay)
  }

  /** Traits de vitesse entre deux points (une ruée). */
  const streaks = (from: THREE.Vector3, to: THREE.Vector3, n = 7) => {
    const d = to.clone().sub(from), len = d.length()
    for (let i = 0; i < n; i++) {
      const m = new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
      const b = new THREE.Mesh(planeGeo, m)
      const l = len * (0.3 + Math.random() * 0.45), at = 0.15 + Math.random() * 0.6
      b.position.copy(from).addScaledVector(d, at)
      b.position.y += 0.15 + Math.random() * 1.1
      b.position.z += (Math.random() - 0.5) * 0.4
      b.rotation.y = Math.atan2(-d.z, d.x)
      add(b, 0.3, k => {
        b.scale.set(l * (1 - k * 0.6), 0.03 * (1 - k), 1)
        m.opacity = 1 - k
      }, () => m.dispose(), i * 0.015)
    }
  }

  /** Anneaux et croix de soin qui montent autour d'une loutre. */
  const heal = (at: THREE.Vector3) => {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false, side: THREE.DoubleSide })
      const r = new THREE.Mesh(ringGeo, m)
      r.rotation.x = -Math.PI / 2
      add(r, 0.8, q => {
        r.position.set(at.x, q * 1.8, at.z)
        r.scale.setScalar(0.62 - q * 0.25)
        m.opacity = Math.sin(q * Math.PI)
      }, () => m.dispose(), k * 0.16)
    }
    spray('plus', at.clone().setY(0.5), 9, { speed: 0.5, up: 1.4, gravity: -0.4, life: 1, size: 0.2, spin: 0, spread: 0.45 })
  }

  return {
    burst, label, ring, slash, spray, dust, beam, gush, streaks, heal,
    /** Un objet à soi, animé puis retiré. */
    show: add,
    kit,
    tick(dt: number) {
      for (let i = live.length - 1; i >= 0; i--) {
        const e = live[i]
        e.age += dt
        if (e.age < 0) continue
        e.obj.visible = true
        if (e.age >= e.life) { scene.remove(e.obj); e.end?.(); live.splice(i, 1); continue }
        e.tick(e.age / e.life, e.age, dt)
      }
    },
    clear() {
      live.forEach(e => { scene.remove(e.obj); e.end?.() })
      live.length = 0
    },
  }
}
