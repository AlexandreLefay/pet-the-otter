import * as THREE from 'three'
import { painted } from './textures'

// ——— Le soleil du plateau : un disque d'encre plat, en haut à gauche, suspendu au-dessus du coin du plateau. Il
// somnole, ouvre les yeux quand la loutre est contente, sourit quand elle est aux anges.
// Quatre appels de dessin, sans ombre. Posé par rapport à l'écran : il reste là quand on tourne.

type Ctx = CanvasRenderingContext2D
const FACES: ((x: Ctx) => void)[] = [
  // il dort
  x => {
    ;[-1, 1].forEach(s => { x.beginPath(); x.arc(128 + s * 42, 112, 19, 0.25, Math.PI - 0.25); x.stroke() })
    x.beginPath(); x.arc(128, 150, 13, 0.2, Math.PI - 0.2); x.stroke()
  },
  // il regarde
  x => {
    ;[-1, 1].forEach(s => { x.beginPath(); x.arc(128 + s * 42, 118, 12, 0, 7); x.fill() })
    x.beginPath(); x.arc(128, 142, 20, 0.2, Math.PI - 0.2); x.stroke()
  },
  // il rit
  x => {
    ;[-1, 1].forEach(s => { x.beginPath(); x.arc(128 + s * 42, 124, 19, Math.PI + 0.2, -0.2); x.stroke() })
    x.beginPath(); x.arc(128, 140, 32, 0, Math.PI); x.closePath(); x.fill()
  },
]

const RAYS = 12

export function createSun(scene: THREE.Scene) {
  const mats: THREE.Material[] = []
  // transparents, pour être dessinés après le plateau
  const flat = (color: number) => {
    const m = new THREE.MeshBasicMaterial({ color, fog: false, depthWrite: false, depthTest: false, transparent: true })
    mats.push(m)
    return m
  }
  const g = new THREE.Group()
  scene.add(g)
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
    const m = new THREE.Mesh(geo, mat)
    m.renderOrder = 60 + order
    g.add(m)
    return m
  }
  // les rayons, longs et courts en alternance : une seule forme
  const pos: number[] = []
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2, w = 0.085, r0 = 1.2, r1 = i % 2 ? 1.52 : 1.78
    pos.push(Math.cos(a - w) * r0, Math.sin(a - w) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0, Math.cos(a + w) * r0, Math.sin(a + w) * r0, 0)
  }
  // (dans les deux sens : elles se voient quel que soit l'enroulement)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const ink = flat(0x1b1a18)
  ink.side = THREE.DoubleSide
  const rays = put(geo, ink, 0)
  put(new THREE.CircleGeometry(1.06, 48), ink, 1)
  put(new THREE.CircleGeometry(0.98, 48), flat(0xfffdf8), 2)
  const faces = FACES.map(draw => painted(256, 256, x => {
    x.clearRect(0, 0, 256, 256)
    x.strokeStyle = x.fillStyle = '#1b1a18'
    x.lineWidth = 9
    x.lineCap = 'round'
    draw(x)
  }))
  const faceMat = new THREE.MeshBasicMaterial({ map: faces[0], transparent: true, fog: false, depthWrite: false, depthTest: false })
  mats.push(faceMat)
  const face = put(new THREE.PlaneGeometry(1.9, 1.9), faceMat, 3)

  let mood = -1
  const p = new THREE.Vector3()
  return {
    /** Le soleil, vu du plateau. `px` : taille d'un pixel ; `hide` : on regarde autre chose de près. */
    update(cam: THREE.OrthographicCamera, W: number, H: number, humeur: number, t: number, hide: number) {
      const small = W <= 820 || H <= 500
      g.visible = hide < 0.5
      if (!g.visible) return
      mats.forEach(m => { m.depthTest = false })
      const u = (cam.right - cam.left) / W
      // sous le logo sur ordinateur, sous l'humeur sur téléphone
      const r = (small ? 24 : Math.min(40, H * 0.048)) * u * (1 - hide)
      const x = small ? 58 : 150, y = small ? 128 : H * 0.205
      p.set(cam.left + x * u, cam.top - y * u, -80).applyMatrix4(cam.matrixWorld)
      g.position.copy(p)
      g.quaternion.copy(cam.quaternion)
      g.scale.setScalar(r)
      // il tourne par à-coups, comme dessiné
      const step = Math.floor(t / 420)
      rays.rotation.z = -step * 0.06
      face.rotation.z = Math.sin(step * 0.9) * 0.04
      const next = humeur >= 80 ? 2 : humeur >= 20 ? 1 : 0
      if (next !== mood) {
        mood = next
        faceMat.map = faces[next]
      }
    },
    /** En vol : un vrai soleil, au loin, dans la direction de la lumière. */
    far(cam: THREE.Camera) {
      g.visible = true
      // loin derrière : le biplan passe devant
      mats.forEach(m => { m.depthTest = true })
      g.position.copy(cam.position).add(p.set(-62, 8, -22))
      g.quaternion.copy(cam.quaternion)
      g.scale.setScalar(6)
    },
  }
}
