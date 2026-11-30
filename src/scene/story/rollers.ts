import * as THREE from 'three'
import { painted } from '../textures'
import type { Sea } from './sea'

// ——— Les rouleaux de la tempête : des vagues à crochet, dessinées à l'encre, qui se dressent derrière
// les loutres, s'enroulent et replongent. Une image chacune (la mer cache leur pied) : six appels.

type Ctx = CanvasRenderingContext2D
const W = 720, H = 440

const body = (x: Ctx) => {
  x.beginPath()
  x.moveTo(-30, H + 60)
  x.bezierCurveTo(120, 420, 205, 320, 268, 212)
  x.bezierCurveTo(330, 104, 430, 44, 530, 62)
  x.bezierCurveTo(612, 78, 652, 150, 624, 214)
  x.bezierCurveTo(612, 172, 574, 156, 534, 170)
  x.bezierCurveTo(456, 198, 428, 276, 470, 340)
  x.bezierCurveTo(508, 396, 590, 424, W + 30, H + 60)
  x.closePath()
}
/** Un point de la lèvre, de la crête (0) au bout du crochet (1). */
const lip = (k: number): [number, number] => {
  const P: [number, number][] = [[268, 212], [318, 138], [392, 84], [470, 62], [544, 70], [604, 112], [628, 168], [622, 214]]
  const u = k * (P.length - 1), i = Math.min(P.length - 2, Math.floor(u)), q = u - i
  return [P[i][0] + (P[i + 1][0] - P[i][0]) * q, P[i][1] + (P[i + 1][1] - P[i][1]) * q]
}

const waveTexture = (v: number) => painted(W, H, x => {
  x.clearRect(0, 0, W, H)
  x.lineJoin = x.lineCap = 'round'
  // la silhouette : un liseré clair, l'encre, le ventre gris
  body(x)
  x.strokeStyle = '#cfcac1'
  x.lineWidth = 20
  x.stroke()
  x.strokeStyle = '#1b1a18'
  x.lineWidth = 12
  x.stroke()
  x.fillStyle = '#55524c'
  x.fill()
  x.save()
  body(x)
  x.clip()
  // le dos, plus sombre
  x.fillStyle = '#3a3935'
  x.beginPath()
  x.moveTo(-40, H + 60)
  x.bezierCurveTo(150, 430, 250, 330, 312, 240)
  x.bezierCurveTo(230, 250, 120, 340, -40, 300)
  x.fill()
  // l'eau qui remonte dans le creux
  x.strokeStyle = '#a9a49b'
  ;[[330, 5], [366, 8], [402, 5], [436, 4]].forEach(([a, w], i) => {
    x.lineWidth = w
    x.beginPath()
    x.moveTo(a + 60 + i * 16, H)
    x.bezierCurveTo(a - 6 + v * 5, 350, a - 10, 250, a + 48 + i * 18, 148 + i * 6)
    x.stroke()
  })
  x.restore()
  // l'écume : des festons qui suivent la lèvre, gros sur la crête, petits au bout
  const dots = Array.from({ length: 13 }, (_, i) => {
    const k = 0.1 + (i / 12) * 0.9, [a, b] = lip(k)
    const r = 30 - 13 * k + ((i * 7 + v * 5) % 4) * 3
    // vers l'intérieur de la vague
    const inX = k < 0.5 ? 12 : -10, inY = k < 0.25 ? 6 : 14 - 10 * k
    return { a: a + inX, b: b + inY, r }
  })
  const blob = (list: { a: number; b: number; r: number }[], grow: number, color: string) => {
    x.fillStyle = color
    list.forEach(d => {
      x.beginPath()
      x.arc(d.a, d.b, d.r + grow, 0, 7)
      x.fill()
    })
  }
  // et des gouttes, devant
  const spray = [[662, 236, 8], [690, 190, 6], [646, 270, 6], [600, 250, 5], [684, 262, 4]].map(([a, b, r]) => ({ a, b, r }))
  blob([...dots, ...spray], 5, '#1b1a18')
  blob([...dots, ...spray], 0, '#f3efe7')
})

/** Où elles se dressent (jamais sur les loutres) : x, z, taille, départ. */
const SPOTS: [number, number, number, number][] = [
  [-6.2, -6.2, 2.7, 0.05], [6.8, -8, 3.2, 0.42], [-3.4, -15, 4.2, 0.68], [6.6, -3.2, 1.7, 0.86], [-6.6, -2.8, 1.7, 0.55], [8, -19, 5.2, 0.2],
]

export function makeRollers(scene: THREE.Object3D, sea: Sea) {
  const mats = [0, 1].map(v => new THREE.MeshBasicMaterial({ map: waveTexture(v), alphaTest: 0.4, side: THREE.DoubleSide, fog: false }))
  // le pied de l'image est à zéro
  const geo = new THREE.PlaneGeometry(W / H, 1).translate(0, 0.5, 0)
  const list = SPOTS.map(([x, z, s, at], i) => {
    const m = new THREE.Mesh(geo, mats[i % 2])
    m.visible = false
    scene.add(m)
    return { m, x, z, s, at, side: x < 0 ? 1 : -1 }
  })
  return {
    tick(t: number) {
      const power = Math.max(0, (sea.swell - 0.45) / 0.55)
      // dessinée : elle tremble un peu, par à-coups
      const step = Math.floor(t / 140)
      list.forEach((w, i) => {
        const k = (t / 4600 + w.at) % 1
        const up = Math.sin(k * Math.PI)
        const rise = up * up * (3 - 2 * up) * power
        w.m.visible = rise > 0.05
        if (!w.m.visible) return
        // elle avance dans le sens où elle s'enroule, en se penchant
        const x = w.x + w.side * (k - 0.5) * 2.6, z = w.z + k * 0.8
        w.m.position.set(x, sea.height(x, z) - 0.46 * w.s + rise * w.s * 0.4, z)
        w.m.scale.set(w.side * w.s * 1.15, w.s * (0.45 + 0.6 * rise), 1)
        w.m.rotation.z = w.side * ((0.5 - k) * 0.28 + Math.sin(step * 1.7 + i) * 0.012)
      })
    },
  }
}
