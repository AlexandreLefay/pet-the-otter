import * as THREE from 'three'

// ——— Un indice : rarement, deux yeux s'ouvrent dans le reflet de la mare, attendent, et se ferment.

const GAP_S = 75
const SPREAD_S = 90

export function createReflection(scene: THREE.Scene) {
  const s = new THREE.Shape()
  s.moveTo(-0.17, 0.07)
  s.quadraticCurveTo(0.02, 0.1, 0.17, -0.05)
  s.quadraticCurveTo(-0.04, -0.09, -0.17, 0.07)
  const geo = new THREE.ShapeGeometry(s, 10)
  const mat = new THREE.MeshBasicMaterial({ color: 0x1b1a18, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
  const g = new THREE.Group()
  const eyes = [-1, 1].map(sd => {
    const m = new THREE.Mesh(geo, mat)
    m.position.x = sd * 0.3
    m.scale.x = -sd
    g.add(m)
    return m
  })
  // étirés vers nous : vus de biais, ils gardent leur forme
  g.scale.set(1.45, 2.7, 1)
  g.visible = false
  g.renderOrder = 4
  scene.add(g)
  let next = 30 + Math.random() * 40, at = -1
  const flat = new THREE.Euler(-Math.PI / 2, 0, 0)
  return {
    /** `yaw` : la vue (les yeux nous font face) ; `G` : taille de la mare ; `otter` : là où il ne faut pas être */
    update(t: number, yaw: number, G: number, otter: THREE.Vector3) {
      const now = t / 1000
      if (at < 0) {
        if (now < next) return
        at = now
        // à l'opposé de la loutre, sinon elle les cache
        const a = Math.atan2(-otter.z, -otter.x) + (Math.random() - 0.5)
        g.position.set(Math.cos(a) * 1.35 * G, 0.032, Math.sin(a) * 0.9 * G)
        g.visible = true
      }
      const k = now - at
      g.rotation.copy(flat)
      g.rotation.z = yaw
      // ils s'ouvrent, clignent une fois, se ferment
      const open = k < 0.4 ? k / 0.4 : k > 2.3 && k < 2.5 ? Math.abs(k - 2.4) * 10 : k > 3.6 ? Math.max(0, 1 - (k - 3.6) / 0.35) : 1
      eyes.forEach(m => { m.scale.y = Math.max(0.02, open) })
      mat.opacity = Math.min(0.75, k * 2, Math.max(0, (4.1 - k) * 3))
      if (k > 4.1) { at = -1; g.visible = false; next = now + GAP_S + Math.random() * SPREAD_S }
    },
  }
}
