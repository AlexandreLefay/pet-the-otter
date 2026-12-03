import * as THREE from 'three'
import type { Kit } from '../kit'
import { painted } from '../textures'
import type { Sea } from './sea'

// ——— Les rouleaux de la tempête : des vagues à crochet, dessinées à l'encre, qui se dressent derrière
// les loutres, s'enroulent et replongent. Chacune a du volume : le profil dessiné est extrudé,
// sa face garde le dessin et son écume, son flanc est éclairé en aplats et cerné d'encre ;
// vue de trois quarts, on sent son épaisseur. La mer cache leur pied.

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

const waveTexture = (v: number, layer: 'body' | 'foam') => painted(W, H, x => {
  x.clearRect(0, 0, W, H)
  x.lineJoin = x.lineCap = 'round'
  if (layer === 'foam') return foam(x, v)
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
})

function foam(x: Ctx, v: number) {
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
}

/** Où elles se dressent (jamais sur les loutres) : x, z, taille, départ. */
const SPOTS: [number, number, number, number][] = [
  [-6.2, -6.2, 2.7, 0.05], [6.8, -8, 3.2, 0.42], [-3.4, -15, 4.2, 0.68], [6.6, -3.2, 1.7, 0.86], [-6.6, -2.8, 1.7, 0.55], [8, -19, 5.2, 0.2],
]

/** épaisseur de la vague (pour une vague haute de 1) */
const DEPTH = 0.55
/** Du dessin (pixels) au volume : largeur centrée, pied à zéro. */
const toUnit = (px: number, py: number): [number, number] => [px / H - W / (2 * H), 1 - py / H]

/** Le corps de la vague : le profil dessiné, extrudé, puis plié. Les bouts gardent le dessin. */
function bodyGeometry() {
  const shape = new THREE.Shape()
  const P = (px: number, py: number) => toUnit(px, py)
  shape.moveTo(...P(-30, H + 60))
  shape.bezierCurveTo(...P(120, 420), ...P(205, 320), ...P(268, 212))
  shape.bezierCurveTo(...P(330, 104), ...P(430, 44), ...P(530, 62))
  shape.bezierCurveTo(...P(612, 78), ...P(652, 150), ...P(624, 214))
  shape.bezierCurveTo(...P(612, 172), ...P(574, 156), ...P(534, 170))
  shape.bezierCurveTo(...P(456, 198), ...P(428, 276), ...P(470, 340))
  shape.bezierCurveTo(...P(508, 396), ...P(590, 424), ...P(W + 30, H + 60))
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false, steps: 12, curveSegments: 20 })
  geo.translate(0, 0, -DEPTH / 2)
  const pos = geo.attributes.position, uv = geo.attributes.uv
  const heights: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), u = pos.getZ(i) / (DEPTH / 2)
    // les bouts : le dessin, posé à l'endroit
    uv.setXY(i, (x + W / (2 * H)) / (W / H), y)
    heights.push(y)
    // le dos s'arrondit un peu vers l'arrière, la face reste le dessin
    pos.setX(i, x - 0.08 * (u - 1) * (u - 1) * Math.max(0, y))
  }
  geo.computeVertexNormals()
  // un éclairage peint dans les sommets, en trois aplats (comme la mer) : le creux sous la lèvre
  // et le pied dans l'ombre, le flanc gris, le dos qui prend la lumière
  const nor = geo.attributes.normal
  const colors = new Float32Array(pos.count * 3)
  const tones = [0x24231f, 0x45423d, 0x6b6863, 0x8f8a83].map(c => new THREE.Color(c))
  const L = new THREE.Vector3(-0.45, 0.8, 0.4).normalize(), n = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(nor, i)
    const lit = Math.max(0, n.dot(L)) * 0.8 + Math.min(1, Math.max(0, heights[i])) * 0.45
    const band = lit < 0.28 ? 0 : lit < 0.55 ? 1 : lit < 0.85 ? 2 : 3
    tones[band].toArray(colors, i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

export function makeRollers(kit: Kit, scene: THREE.Object3D, sea: Sea) {
  const caps = [0, 1].map(v => new THREE.MeshBasicMaterial({ map: waveTexture(v, 'body'), fog: false }))
  const side = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
  const foams = [0, 1].map(v => new THREE.MeshBasicMaterial({ map: waveTexture(v, 'foam'), alphaTest: 0.4, side: THREE.DoubleSide, fog: false }))
  const bodyGeo = bodyGeometry()
  // l'écume dessinée, posée sur la face, déborde de la lèvre
  const foamGeo = new THREE.PlaneGeometry(W / H, 1).translate(0, 0.5, DEPTH / 2 + 0.01)
  const list = SPOTS.map(([x, z, s, at], i) => {
    const m = new THREE.Group()
    kit.add(bodyGeo, [caps[i % 2], side], m, [0, 0, 0])
    m.add(new THREE.Mesh(foamGeo, foams[i % 2]))
    m.traverse(o => { o.castShadow = o.receiveShadow = false })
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
        // elle avance dans le sens où elle s'enroule, en se penchant ; vue de trois quarts, on voit sa longueur
        const x = w.x + w.side * (k - 0.5) * 2.6, z = w.z + k * 0.8
        w.m.position.set(x, sea.height(x, z) - 0.46 * w.s + rise * w.s * 0.4, z)
        w.m.scale.set(w.side * w.s * 1.15, w.s * (0.45 + 0.6 * rise), w.s)
        w.m.rotation.set(0, w.side * -0.3, w.side * ((0.5 - k) * 0.28 + Math.sin(step * 1.7 + i) * 0.012))
      })
    },
  }
}
