import * as THREE from 'three'
import { seeded } from '../kit'
import { painted } from '../textures'

// ——— Le fond de la mer de nuit : la lune, et la côte avec son phare.
// La côte est une seule toile peinte (comme un décor de théâtre), posée loin : trois plans de
// relief tirés d'un bruit fractal (montagnes pâles au loin, collines boisées, falaise sombre devant),
// la lune qui accroche le bord des pentes tournées vers elle, des rochers au pied de la falaise,
// un village aux fenêtres allumées sur la grève, et le phare au bord du cap. Seuls le halo de la
// lanterne et ses deux faisceaux sont à part : ils tournent (vus de loin, ils s'allongent d'un côté,
// se resserrent quand ils passent vers nous, et la lanterne éclate). La mer cache le pied de la
// toile ; un éclair la découpe en clair un instant (`glow`).

type Ctx = CanvasRenderingContext2D

const FAR = -58
/** la toile : de X0 à X0 + WIDE en largeur, de Y0 à Y0 + TALL en hauteur (unités de la scène) */
const X0 = -10, WIDE = 64, Y0 = -2, TALL = 14
const CW = 4096, CH = Math.round((CW * TALL) / WIDE)
const px = (x: number) => ((x - X0) / WIDE) * CW
const py = (y: number) => CH - ((y - Y0) / TALL) * CH
/** où est le phare (pied de la tour), sur le cap */
const LIGHT = { x: 8.2, y: 3.3 }
const TOWER = 2.5

/** Un bruit doux en 1D, en plusieurs octaves : des crêtes irrégulières, jamais en motif. */
function fbm(seed: number) {
  const r = seeded(seed)
  const table = Array.from({ length: 512 }, () => r())
  const v = (x: number) => {
    const i = Math.floor(x), q = x - i, s = q * q * (3 - 2 * q)
    return table[i & 511] * (1 - s) + table[(i + 1) & 511] * s
  }
  return (x: number, oct = 5) => {
    let a = 0.5, f = 1, sum = 0, norm = 0
    for (let o = 0; o < oct; o++) { sum += a * v(x * f + o * 37.1); norm += a; a *= 0.5; f *= 2.03 }
    return sum / norm
  }
}

/** Une crête (en unités) → la masse remplie dessous, et le liseré éclairé par la lune, à gauche. */
function mass(x: Ctx, ridge: (u: number) => number, from: number, to: number, fill: string, rim: string | null, rimW = 2) {
  const step = 0.04
  x.beginPath()
  x.moveTo(px(from), CH + 4)
  for (let u = from; u <= to; u += step) x.lineTo(px(u), py(ridge(u)))
  x.lineTo(px(to), CH + 4)
  x.closePath()
  x.fillStyle = fill
  x.fill()
  if (!rim) return
  // la lumière vient d'en haut à gauche : seules les pentes qui montent vers la droite la prennent
  x.strokeStyle = rim
  x.lineWidth = rimW
  x.lineCap = 'round'
  for (let u = from; u < to; u += step) {
    const a = ridge(u), b = ridge(u + step)
    if (b - a > 0.004) {
      x.beginPath()
      x.moveTo(px(u), py(a) + 1)
      x.lineTo(px(u + step), py(b) + 1)
      x.stroke()
    }
  }
}

function paintCoast(x: Ctx) {
  x.clearRect(0, 0, CW, CH)
  const n1 = fbm(3), n2 = fbm(8), n3 = fbm(13), r = seeded(29)
  // ——— au loin, des montagnes pâles, à peine plus claires que la nuit
  const far = (u: number) => 0.8 + Math.pow(n1(u * 0.07), 1.6) * 7.5 + n1(u * 0.6 + 9) * 0.5
  mass(x, far, X0, X0 + WIDE, '#2e2d2a', '#3b3a36', 2)
  // ——— les collines, boisées par endroits (des cimes en dents de scie sur la crête)
  const hill = (u: number) => 0.6 + n2(u * 0.16) * 2.4 + n2(u * 1.1 + 4) * 0.25
  mass(x, hill, X0, X0 + WIDE, '#282724', '#3f3d39', 2)
  x.fillStyle = '#282724'
  for (let u = 11; u < 44; u += 0.11 + r() * 0.12) {
    if (n3(u * 0.3) < 0.45) continue
    const h = 0.14 + r() * 0.22, w = 0.05 + r() * 0.05, y = hill(u) - 0.04
    x.beginPath()
    x.moveTo(px(u - w), py(y))
    x.lineTo(px(u), py(y + h))
    x.lineTo(px(u + w), py(y))
    x.fill()
  }
  // ——— le cap : une falaise qui tombe droit dans la mer à gauche, un dos qui redescend vers la grève
  const cape = (u: number) => {
    const edge = 6.6 + (n3(u * 3) - 0.5) * 0.25
    if (u < edge) {
      // la falaise : presque verticale, déchiquetée
      const k = Math.max(0, 1 - (edge - u) / 0.55)
      return -0.3 + k * k * (LIGHT.y + 0.1) + (n3(u * 9) - 0.5) * 0.25 * k
    }
    const d = u - edge
    const back = LIGHT.y + 0.1 - Math.pow(Math.max(0, d - 1.4) / 9, 0.8) * (LIGHT.y - 0.2)
    return back + (n3(u * 1.7 + 2) - 0.5) * 0.35 + (n3(u * 7) - 0.5) * 0.06
  }
  mass(x, cape, 5.4, 22, '#1e1d1a', '#5b5852', 3)
  // la face de la falaise : des strates et des fissures éclairées de biais
  x.strokeStyle = '#3d3b37'
  x.lineWidth = 2
  for (let i = 0; i < 16; i++) {
    const y = 0.1 + r() * (LIGHT.y - 0.3), u = 6.55 + r() * 0.2
    x.beginPath()
    x.moveTo(px(u), py(y))
    x.lineTo(px(u + 0.25 + r() * 0.5), py(y - 0.05 - r() * 0.12))
    x.stroke()
  }
  // des rochers tombés au pied
  for (let i = 0; i < 9; i++) {
    const u = 5.2 + r() * 1.6, s = 0.12 + r() * 0.22
    x.fillStyle = '#1b1a18'
    x.beginPath()
    x.ellipse(px(u), py(0.05), (s * CW) / WIDE, (s * 0.7 * CH) / TALL, 0, Math.PI, 0)
    x.fill()
    x.strokeStyle = '#55524c'
    x.lineWidth = 2
    x.beginPath()
    x.ellipse(px(u), py(0.05), (s * CW) / WIDE, (s * 0.7 * CH) / TALL, 0, Math.PI * 1.15, Math.PI * 1.55)
    x.stroke()
  }
  // ——— la grève et le village : des toits, quelques fenêtres allumées
  const shore = (u: number) => 0.25 + n2(u * 0.4 + 20) * 0.35
  mass(x, shore, 15, X0 + WIDE, '#1e1d1a', null)
  for (let u = 17.5; u < 34; u += 0.35 + r() * 0.6) {
    if (n3(u * 0.25 + 5) < 0.38) continue
    const w = 0.22 + r() * 0.25, h = 0.18 + r() * 0.14, y = shore(u) - 0.05
    x.fillStyle = '#1b1a18'
    x.beginPath()
    x.moveTo(px(u - w / 2), py(y))
    x.lineTo(px(u - w / 2), py(y + h))
    x.lineTo(px(u), py(y + h + 0.13))
    x.lineTo(px(u + w / 2), py(y + h))
    x.lineTo(px(u + w / 2), py(y))
    x.fill()
    if (r() < 0.55) {
      x.fillStyle = r() < 0.7 ? '#e9e2cf' : '#bdb6a6'
      x.fillRect(px(u - 0.05 + (r() - 0.5) * w * 0.4), py(y + h * 0.7), 6, 7)
    }
  }
  // ——— le phare, au bord du cap, et la maison du gardien derrière
  const bx = LIGHT.x, by = LIGHT.y - 0.04
  const hw = (y: number) => 0.27 - (0.09 * y) / TOWER
  const trap = (a: number, b: number, color: string, grow = 0) => {
    x.fillStyle = color
    x.beginPath()
    x.moveTo(px(bx - hw(a) - grow), py(by + a))
    x.lineTo(px(bx + hw(a) + grow), py(by + a))
    x.lineTo(px(bx + hw(b) + grow), py(by + b))
    x.lineTo(px(bx - hw(b) - grow), py(by + b))
    x.fill()
  }
  // la maison : un pignon, une cheminée, une fenêtre
  const hx = bx + 0.55
  x.fillStyle = '#141311'
  x.beginPath()
  x.moveTo(px(hx - 0.32), py(by - 0.02))
  x.lineTo(px(hx - 0.32), py(by + 0.32))
  x.lineTo(px(hx + 0.02), py(by + 0.55))
  x.lineTo(px(hx + 0.36), py(by + 0.32))
  x.lineTo(px(hx + 0.36), py(by - 0.02))
  x.fill()
  x.fillRect(px(hx + 0.16), py(by + 0.6), (0.08 * CW) / WIDE, (0.2 * CH) / TALL)
  x.fillStyle = '#e9e2cf'
  x.fillRect(px(hx + 0.08), py(by + 0.24), 8, 9)
  // la tour : cernée d'encre, blanche, deux bandes, dans l'ombre à droite
  trap(-0.02, TOWER + 0.02, '#141311', 0.03)
  trap(0, TOWER, '#d6d1c6')
  ;[[0.42, 0.7], [1.12, 1.4]].forEach(([a, b]) => trap(a, b, '#2a2925'))
  x.fillStyle = 'rgba(27,26,24,0.35)'
  x.beginPath()
  x.moveTo(px(bx + 0.02), py(by))
  x.lineTo(px(bx + hw(0)), py(by))
  x.lineTo(px(bx + hw(TOWER)), py(by + TOWER))
  x.lineTo(px(bx + 0.02), py(by + TOWER))
  x.fill()
  // la galerie, la lanterne (vitrée, la lumière dedans), le dôme, la girouette
  const T = hw(TOWER)
  x.fillStyle = '#141311'
  x.fillRect(px(bx - T - 0.08), py(by + TOWER + 0.07), ((2 * T + 0.16) * CW) / WIDE, (0.07 * CH) / TALL)
  x.fillRect(px(bx - T + 0.02), py(by + TOWER + 0.36), ((2 * T - 0.04) * CW) / WIDE, (0.3 * CH) / TALL)
  x.fillStyle = '#f4efe2'
  x.fillRect(px(bx - T + 0.05), py(by + TOWER + 0.32), ((2 * T - 0.1) * CW) / WIDE, (0.22 * CH) / TALL)
  x.fillStyle = '#141311'
  x.beginPath()
  x.moveTo(px(bx - T - 0.02), py(by + TOWER + 0.36))
  x.quadraticCurveTo(px(bx), py(by + TOWER + 0.62), px(bx + T + 0.02), py(by + TOWER + 0.36))
  x.fill()
  x.fillRect(px(bx) - 1, py(by + TOWER + 0.78), 3, (0.2 * CH) / TALL)
  // les bouts de la toile s'effacent : à gauche, la pleine mer sous la lune
  x.globalCompositeOperation = 'destination-out'
  const fade = (a: number, b: number) => {
    const g = x.createLinearGradient(px(a), 0, px(b), 0)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g
    x.fillRect(Math.min(px(a), px(b)), 0, Math.abs(px(b) - px(a)), CH)
  }
  fade(X0, X0 + 9)
  fade(X0 + WIDE, X0 + WIDE - 8)
  x.globalCompositeOperation = 'source-over'
}

/** Un dégradé radial (halo de la lanterne). */
const haloTexture = () => painted(128, 128, x => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(250,246,234,1)')
  g.addColorStop(0.15, 'rgba(250,246,234,0.55)')
  g.addColorStop(0.45, 'rgba(250,246,234,0.12)')
  g.addColorStop(1, 'rgba(250,246,234,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
})
/** Un faisceau : clair près de la lanterne, qui s'évase et s'efface, bords doux. */
const beamTexture = () => painted(256, 64, x => {
  const img = x.createImageData(256, 64)
  for (let j = 0; j < 64; j++) for (let i = 0; i < 256; i++) {
    const u = i / 255, v = Math.abs(j / 63 - 0.5) * 2
    const a = Math.pow(1 - u, 1.7) * Math.pow(Math.max(0, 1 - v), 1.4) * (1 - Math.exp(-u * 40))
    const k = (j * 256 + i) * 4
    img.data[k] = 250
    img.data[k + 1] = 246
    img.data[k + 2] = 234
    img.data[k + 3] = Math.round(a * 255)
  }
  x.putImageData(img, 0, 0)
})

export function makeCoast(scene: THREE.Object3D) {
  const root = new THREE.Group()
  scene.add(root)
  const tex = painted(CW, CH, paintCoast)
  tex.anisotropy = 4
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, fog: false })
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL).translate(X0 + WIDE / 2, Y0 + TALL / 2, 0), mat)
  sheet.position.z = FAR
  sheet.renderOrder = -3
  root.add(sheet)

  // la lumière, au cœur de la lanterne
  const lamp = new THREE.Vector3(LIGHT.x, LIGHT.y - 0.04 + TOWER + 0.21, FAR + 0.05)
  const glowMat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.5 })
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat(haloTexture()))
  halo.position.copy(lamp)
  halo.renderOrder = -2
  root.add(halo)
  const beamTex = beamTexture()
  // deux faisceaux opposés, longs et fins
  const beams = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), glowMat(beamTex))
    m.position.copy(lamp)
    m.renderOrder = -2
    root.add(m)
    return m
  })

  let glow = 0
  return {
    root,
    /** l'éclair découpe la côte en clair */
    glow(k: number) { glow = k },
    tick(t: number) {
      // un tour toutes les 9 s
      const a = (t / 9000) * Math.PI * 2
      const c = Math.cos(a), s = Math.sin(a)
      beams.forEach((b, i) => {
        const sd = i ? -1 : 1, toward = s * sd
        // vu de loin : sa longueur suit le cosinus ; il s'élargit un peu en venant vers nous
        b.scale.set(c * sd * 22 + 0.001, 1.1 + Math.max(0, toward) * 1.2, 1)
        ;(b.material as THREE.MeshBasicMaterial).opacity = 0.22 + 0.25 * Math.max(0, toward)
      })
      // l'éclat, quand un faisceau nous regarde
      const f = Math.pow(Math.abs(s), 10)
      halo.scale.setScalar(2 + f * 5)
      ;(halo.material as THREE.MeshBasicMaterial).opacity = 0.55 + f * 0.45
      mat.color.setScalar(1 + glow * 1.3)
    },
  }
}

/** La lune : un disque détaillé (mers sombres, cratères, liseré), un halo léger autour. */
export function makeMoon() {
  const R = 2.2
  const tex = painted(512, 512, x => {
    x.clearRect(0, 0, 512, 512)
    const c = 256, rad = 180
    // le halo
    const g = x.createRadialGradient(c, c, rad * 0.95, c, c, 256)
    g.addColorStop(0, 'rgba(230,226,218,0.22)')
    g.addColorStop(1, 'rgba(230,226,218,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 512, 512)
    // le disque, un peu plus sombre vers le bas à droite
    const d = x.createRadialGradient(c - 50, c - 60, 20, c, c, rad)
    d.addColorStop(0, '#f1ede4')
    d.addColorStop(1, '#d4cfc4')
    x.fillStyle = d
    x.beginPath()
    x.arc(c, c, rad, 0, Math.PI * 2)
    x.fill()
    x.save()
    x.clip()
    // les mers : des taches grises aux bords irréguliers
    const r = seeded(57)
    const sea = (cx: number, cy: number, s: number) => {
      x.fillStyle = 'rgba(150,145,136,0.55)'
      x.beginPath()
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2, k = s * (0.75 + r() * 0.4)
        const p = [cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.8] as const
        if (i) x.lineTo(...p)
        else x.moveTo(...p)
      }
      x.fill()
    }
    sea(205, 190, 58)
    sea(262, 160, 40)
    sea(300, 225, 46)
    sea(230, 290, 34)
    sea(320, 300, 22)
    // les cratères : un creux, son bord éclairé en haut à gauche, son ombre en bas à droite
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d0 = Math.sqrt(r()) * rad * 0.88
      const cx = c + Math.cos(a) * d0, cy = c + Math.sin(a) * d0, s = 3 + r() * r() * 16
      x.fillStyle = 'rgba(160,154,145,0.6)'
      x.beginPath()
      x.arc(cx, cy, s, 0, Math.PI * 2)
      x.fill()
      x.strokeStyle = 'rgba(110,105,98,0.7)'
      x.lineWidth = Math.max(1, s * 0.22)
      x.beginPath()
      x.arc(cx, cy, s, -0.2, Math.PI * 0.8)
      x.stroke()
      x.strokeStyle = 'rgba(250,248,242,0.8)'
      x.beginPath()
      x.arc(cx, cy, s, Math.PI * 0.95, Math.PI * 1.75)
      x.stroke()
    }
    // un cratère rayonnant, en bas
    x.strokeStyle = 'rgba(250,248,242,0.35)'
    x.lineWidth = 2
    for (let i = 0; i < 12; i++) {
      const a = r() * Math.PI * 2, l = 30 + r() * 60
      x.beginPath()
      x.moveTo(236, 352)
      x.lineTo(236 + Math.cos(a) * l, 352 + Math.sin(a) * l)
      x.stroke()
    }
    x.restore()
    // le trait d'encre
    x.strokeStyle = '#1b1a18'
    x.lineWidth = 5
    x.beginPath()
    x.arc(c, c, rad, 0, Math.PI * 2)
    x.stroke()
  })
  const side = R * 2 * (512 / 360)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(side, side), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }))
  m.renderOrder = -3
  return m
}
