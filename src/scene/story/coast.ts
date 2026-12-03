import * as THREE from 'three'
import { seeded } from '../kit'

// ——— La côte, au fond de la mer de nuit : des collines en aplats sombres, un cap, et le phare
// dessus, dont le faisceau balaie la nuit (vu de loin : il s'allonge d'un côté, se resserre quand il
// passe vers nous, et la lanterne éclate). Tout est plat et lointain, comme la lune ; la mer cache
// le pied. Un éclair la découpe en clair un instant (`glow`).

const FAR = -58
const flat = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false })

/** Une ligne de crête : de x0 à x1, des collines douces ; `cape` = un cap qui monte à `top` en `at`. */
function ridge(x0: number, x1: number, base: number, seed: number, cape?: { at: number; top: number; w: number }) {
  const r = seeded(seed)
  const pts: [number, number][] = []
  const n = 46
  const bumps = Array.from({ length: 4 }, () => ({ f: 0.08 + r() * 0.22, p: r() * 6, a: 0.25 + r() * 0.5 }))
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    let y = base + bumps.reduce((s, b) => s + Math.sin(x * b.f + b.p) * b.a, 0)
    if (cape) {
      const d = (x - cape.at) / cape.w
      // un plateau au sommet, une falaise côté large (à gauche), une pente douce vers la terre
      const k = d < 0 ? Math.exp(-d * d * 3.2) : Math.exp(-d * d * 0.5)
      y = Math.max(y, base + (cape.top - base) * Math.min(1, k * 1.25))
    }
    pts.push([x, y])
  }
  return pts
}

/** La masse sous une crête, et son liseré clair (le trait du dessin). */
function hills(pts: [number, number][], color: number, rimColor: number | null) {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(pts[0][0], -3)
  pts.forEach(([x, y]) => s.lineTo(x, y))
  s.lineTo(pts[pts.length - 1][0], -3)
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(s), flat(color)))
  if (rimColor !== null) {
    // un ruban qui suit la crête
    const v: number[] = [], idx: number[] = []
    pts.forEach(([x, y], i) => {
      v.push(x, y + 0.07, 0.01, x, y - 0.05, 0.01)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    geo.setIndex(idx)
    g.add(new THREE.Mesh(geo, flat(rimColor)))
  }
  return g
}

export function makeCoast(scene: THREE.Object3D) {
  const root = new THREE.Group()
  root.renderOrder = -3
  scene.add(root)
  const mats: THREE.MeshBasicMaterial[] = []
  const keep = (o: THREE.Object3D) => {
    o.traverse(c => {
      if (c instanceof THREE.Mesh) {
        c.renderOrder = -3
        mats.push(c.material as THREE.MeshBasicMaterial)
        ;(c.material as THREE.MeshBasicMaterial).userData.base = (c.material as THREE.MeshBasicMaterial).color.clone()
      }
    })
    return o
  }

  // au plus loin, des montagnes pâles ; devant, le cap du phare
  const back = keep(hills(ridge(-4, 60, 2.2, 5), 0x2e2d29, null))
  back.position.z = FAR - 10
  back.scale.set(1.1, 1.25, 1)
  const CAPE = { at: 9.2, top: 3.1, w: 2.6 }
  const front = keep(hills(ridge(2.5, 46, 0.9, 11, CAPE), 0x3a3934, 0x6b6863))
  front.position.z = FAR
  root.add(back, front)

  // ——— le phare, sur le cap
  const ph = new THREE.Group()
  ph.position.set(CAPE.at, CAPE.top - 0.05, FAR + 0.05)
  ph.scale.setScalar(1.3)
  const quad = (pts: [number, number][], color: number, z = 0) => {
    const s = new THREE.Shape()
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), flat(color))
    m.position.z = z
    ph.add(m)
    return m
  }
  const H = 2.3, B = 0.36, T = 0.24
  const at = (y: number) => B + (T - B) * (y / H)
  // contour d'encre, puis la tour blanche à bandes noires
  quad([[-at(0) - 0.06, -0.05], [at(0) + 0.06, -0.05], [at(H) + 0.06, H + 0.04], [-at(H) - 0.06, H + 0.04]], 0x1b1a18)
  quad([[-at(0), 0], [at(0), 0], [at(H), H], [-at(H), H]], 0xd8d3c9, 0.01)
  ;[[0.45, 0.8], [1.3, 1.65]].forEach(([a, b]) => quad([[-at(a), a], [at(a), a], [at(b), b], [-at(b), b]], 0x24231f, 0.02))
  // la galerie, la lanterne, le toit
  quad([[-T - 0.14, H], [T + 0.14, H], [T + 0.14, H + 0.1], [-T - 0.14, H + 0.1]], 0x1b1a18, 0.03)
  quad([[-T - 0.02, H + 0.1], [T + 0.02, H + 0.1], [T + 0.02, H + 0.52], [-T - 0.02, H + 0.52]], 0x1b1a18, 0.03)
  quad([[-T + 0.06, H + 0.15], [T - 0.06, H + 0.15], [T - 0.06, H + 0.47], [-T + 0.06, H + 0.47]], 0xfaf6ea, 0.04)
  quad([[-T - 0.1, H + 0.5], [T + 0.1, H + 0.5], [0, H + 0.85]], 0x1b1a18, 0.03)
  keep(ph)
  root.add(ph)
  // une petite maison de gardien, au pied, une fenêtre allumée
  const hut = new THREE.Group()
  hut.position.set(CAPE.at + 1.25, CAPE.top - 0.12, FAR + 0.05)
  ;[[[-0.5, 0], [0.5, 0], [0.5, 0.5], [0, 0.82], [-0.5, 0.5]], [[0.12, 0.14], [0.3, 0.14], [0.3, 0.34], [0.12, 0.34]]].forEach((p, i) => {
    const s = new THREE.Shape()
    ;(p as [number, number][]).forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)))
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), flat(i ? 0xe6e1d6 : 0x1b1a18))
    m.position.z = i * 0.01
    hut.add(m)
  })
  keep(hut)
  root.add(hut)

  // ——— le faisceau : un long triangle qui part de la lanterne, plus clair près d'elle
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { strength: { value: 0.5 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float strength; varying vec2 vUv;
      void main() {
        // vUv.x : de la lanterne (0) au bout (1) ; vUv.y : en travers
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        // il s'éteint avant son bout, et ses bords s'effacent
        float a = strength * pow(1.0 - vUv.x, 1.6) * smoothstep(0.05, 0.7, across);
        // en aplats, comme le reste : trois paliers
        a = a > 0.3 ? 0.34 : a > 0.14 ? 0.2 : a > 0.06 ? 0.09 : 0.0;
        gl_FragColor = vec4(0.98, 0.97, 0.93, a);
      }`,
  })
  const beamGeo = new THREE.BufferGeometry()
  const L = 26
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.1, 0, 0, 0.1, 0, L, -2.4, 0, L, 2.6, 0], 3))
  beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.5, 0, 0.5, 1, 0, 1, 1], 2))
  beamGeo.setIndex([0, 2, 3, 0, 3, 1])
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.position.set(0, H + 0.31, 0.06)
  beam.renderOrder = -2
  ph.add(beam)
  // l'éclat, quand il passe vers nous
  const flare = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0xfaf6ea, transparent: true, opacity: 0, depthWrite: false, fog: false }))
  flare.position.set(0, H + 0.31, 0.07)
  flare.renderOrder = -2
  ph.add(flare)

  let glow = 0
  return {
    root,
    /** l'éclair découpe la côte en clair */
    glow(k: number) { glow = k },
    tick(t: number) {
      // un tour toutes les 7 s
      const a = (t / 7000) * Math.PI * 2
      const c = Math.cos(a), toward = Math.sin(a)
      beam.visible = Math.abs(c) > 0.04
      // vers nous, il se raccourcit ; à l'opposé aussi, mais on voit moins sa lumière
      beam.scale.set(c, 1 + Math.max(0, toward) * 0.5, 1)
      beamMat.uniforms.strength.value = 0.55 + 0.45 * Math.max(0, toward)
      const f = Math.pow(Math.max(0, toward), 6)
      flare.scale.setScalar(0.25 + f * 1.1)
      ;(flare.material as THREE.MeshBasicMaterial).opacity = f * 0.85
      mats.forEach(m => m.color.copy(m.userData.base as THREE.Color).lerp(WHITE, glow * 0.35))
    },
  }
}
const WHITE = new THREE.Color(0xfaf9f6)
