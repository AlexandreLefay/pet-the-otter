import * as THREE from 'three'
import { painted } from '../textures'

// ——— Les effets de combat, à l'encre : éclats d'impact, chiffres des dégâts qui montent,
// mentions « faiblesse ! » et « sonné ! », anneaux de soin, et traînées des coups d'arme.
// Tout est en noir et blanc, comme le reste de la scène.

const FONT = '"Space Mono", monospace'

/** Éclat d'encre en étoile irrégulière (impact). */
const burstTexture = (() => {
  let tex: THREE.Texture | null = null
  return () => (tex ??= painted(256, 256, x => {
    x.translate(128, 128)
    const spikes = 11
    x.beginPath()
    for (let i = 0; i <= spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2
      const r = i % 2 ? 46 + ((i * 37) % 17) : 104 + ((i * 53) % 21)
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    x.closePath()
    x.fillStyle = '#ffffff'
    x.fill()
    x.lineWidth = 10
    x.strokeStyle = '#1b1a18'
    x.stroke()
    // quelques gouttes d'encre projetées
    x.fillStyle = '#1b1a18'
    ;[[0.3, 118], [1.9, 122], [3.6, 116], [5.0, 120]].forEach(([a, r]) => { x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 7, 0, Math.PI * 2); x.fill() })
  }))
})()

/** Texte à l'encre cerné de blanc (chiffres, mentions). */
const textTexture = (text: string, size: number, light = false) => {
  const w = Math.max(64, Math.ceil(text.length * size * 0.66) + 24), h = Math.ceil(size * 1.45)
  const tex = painted(w, h, x => {
    x.font = `700 ${size}px ${FONT}`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.lineJoin = 'round'
    x.lineWidth = size * 0.22
    x.strokeStyle = light ? '#1b1a18' : '#ffffff'
    x.strokeText(text, w / 2, h / 2)
    x.fillStyle = light ? '#ffffff' : '#1b1a18'
    x.fillText(text, w / 2, h / 2)
  }, true)
  return { tex, aspect: w / h }
}

interface Effect { obj: THREE.Object3D; start: number; ms: number; tick: (k: number) => void; dispose?: () => void }

export function createBattleFx(scene: THREE.Scene) {
  const live: Effect[] = []
  const add = (e: Effect) => { scene.add(e.obj); live.push(e) }
  const sprite = (map: THREE.Texture) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }))
    s.renderOrder = 20
    return s
  }

  /** Éclat d'impact (gros si l'ennemi est sonné). */
  const burst = (at: THREE.Vector3, t: number, size = 0.7) => {
    const s = sprite(burstTexture())
    s.position.copy(at)
    s.material.rotation = Math.random() * Math.PI
    add({ obj: s, start: t, ms: 380, tick: k => {
      const pop = k < 0.35 ? k / 0.35 : 1
      s.scale.setScalar(size * (0.5 + pop * 0.7))
      s.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
    }, dispose: () => s.material.dispose() })
  }

  /** Texte qui saute puis monte et s'efface (dégâts, soins, mentions). */
  const label = (at: THREE.Vector3, t: number, text: string, opts: { size?: number; light?: boolean; rise?: number; delay?: number } = {}) => {
    const { tex, aspect } = textTexture(text, 64, opts.light)
    const s = sprite(tex)
    const h = (opts.size ?? 1) * 0.32
    const base = at.clone()
    const start = t + (opts.delay ?? 0)
    s.visible = false
    add({ obj: s, start, ms: 1100, tick: k => {
      s.visible = k >= 0
      const pop = k < 0.12 ? 1.35 - (k / 0.12) * 0.35 : 1
      s.scale.set(h * aspect * pop, h * pop, 1)
      s.position.set(base.x, base.y + (opts.rise ?? 0.55) * (1 - Math.pow(1 - Math.min(1, k * 1.4), 3)), base.z)
      s.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
    }, dispose: () => { tex.dispose(); s.material.dispose() } })
  }

  /** Anneaux de soin qui montent autour d'une loutre. */
  const heal = (at: THREE.Vector3, t: number) => {
    const g = new THREE.Group()
    g.position.copy(at)
    const mats: THREE.MeshBasicMaterial[] = []
    for (let k = 0; k < 3; k++) {
      const m = new THREE.MeshBasicMaterial({ color: 0x1b1a18, transparent: true })
      mats.push(m)
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 4, 32), m)
      r.rotation.x = Math.PI / 2
      g.add(r)
    }
    add({ obj: g, start: t, ms: 900, tick: k => g.children.forEach((r, i) => {
      const kk = Math.max(0, Math.min(1, k * 1.6 - i * 0.25))
      r.position.y = kk * 1.0
      r.scale.setScalar(1 - kk * 0.4)
      mats[i].opacity = Math.sin(kk * Math.PI) * 0.9
    }), dispose: () => mats.forEach(m => m.dispose()) })
  }

  /** Griffures (coup d'un ennemi) : trois traits d'encre en travers. */
  const claws = (at: THREE.Vector3, t: number) => {
    const g = new THREE.Group()
    g.position.copy(at)
    const mat = new THREE.SpriteMaterial({ color: 0x1b1a18, transparent: true, depthTest: false })
    for (let k = -1; k <= 1; k++) {
      const s = new THREE.Sprite(mat)
      s.renderOrder = 21
      s.material.rotation = 0.8
      s.position.set(k * 0.12, k * 0.05, 0)
      g.add(s)
    }
    add({ obj: g, start: t, ms: 350, tick: k => g.children.forEach(s => {
      s.scale.set(0.05, 0.6 * Math.min(1, k * 3), 1)
      mat.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5
    }), dispose: () => mat.dispose() })
  }

  const update = (t: number) => {
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i]
      const k = (t - e.start) / e.ms
      if (k >= 1) { scene.remove(e.obj); e.dispose?.(); live.splice(i, 1); continue }
      e.tick(k)
    }
  }

  return { burst, label, heal, claws, update }
}

/**
 * Traînée d'un coup d'arme : un croissant d'encre dans le plan du geste, attaché à l'épaule
 * (il suit le combattant). Son opacité est pilotée par le metteur en scène.
 */
export function makeSlash(length: number) {
  // angles de l'anneau = inclinaison de l'arme + π/2 : de « levée » (−1,15) à « frappé » (1,9)
  const geo = new THREE.RingGeometry(length * 0.84, length * 1.02, 32, 1, 0.42, 3.05)
  const mat = new THREE.MeshBasicMaterial({ color: 0x1b1a18, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  const m = new THREE.Mesh(geo, mat)
  // le geste se fait dans le plan (y, z) de l'épaule : l'anneau (plan xy) est tourné vers x
  m.rotation.y = Math.PI / 2
  m.renderOrder = 5
  return m
}
