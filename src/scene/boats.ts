import * as THREE from 'three'

/** bateaux affichés au plus */
export const MAX_BOATS = 6

// ——— le voyage des bateaux en papier. Avec la cascade, chacun descend la rivière (ou, sans
// rivière, apparaît au fond de la mare), fait un tour de mare, file vers le ruisseau, tombe
// de la chute d'eau, puis revient par la rivière. Sans cascade, ils tournent dans la mare.
let route: { key: string; curve: THREE.CatmullRomCurve3; len: number } | null = null
/** vitesse des bateaux, en unités par seconde */
const BOAT_SPEED = 0.55
const routeFor = (G: number, owned: Record<string, number>) => {
  const hasRiver = (owned.riviere || 0) > 0
  const key = `${G.toFixed(3)}|${hasRiver}`
  if (route?.key === key) return route
  const pts: THREE.Vector3[] = []
  const ellipse = (a: number) => new THREE.Vector3(Math.cos(a) * 2.5 * G, 0, Math.sin(a) * 1.75 * G)
  // départ : le haut de la rivière, ou le fond de la mare
  let a0: number
  if (hasRiver) {
    ;[[-8.25, -5.4], [-7.2, -4.85], [-6.0, -4.2], [-4.7, -3.3], [-3.4, -2.5], [-2.4, -1.75]].forEach(([x, z]) => pts.push(new THREE.Vector3(x * G, 0, z * G)))
    a0 = Math.atan2(-1.75 / 1.75, -2.4 / 2.5)
  } else a0 = -Math.PI / 2 - 0.6
  // un tour et demi de mare, dans le sens de la montre vu d'en haut
  const a1 = Math.atan2(0.6 / 1.75, 2.4 / 2.5) + Math.PI * 2
  let end = a1
  while (end - a0 < Math.PI * 2.2) end += Math.PI * 2
  while (end - a0 > Math.PI * 4.2) end -= Math.PI * 2
  const n = Math.ceil((end - a0) / 0.35)
  for (let k = hasRiver ? 1 : 0; k <= n; k++) pts.push(ellipse(a0 + ((end - a0) * k) / n))
  // puis le ruisseau jusqu'au bord du plateau
  ;[[3.6, 1.15], [4.8, 1.8], [6.0, 2.7], [6.9, 3.6], [7.7, 4.25], [8.25, 4.6]].forEach(([x, z]) => pts.push(new THREE.Vector3(x * G, 0, z * G)))
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  route = { key, curve, len: curve.getLength() }
  return route
}
const bp = new THREE.Vector3(), bt = new THREE.Vector3()
/** Place le bateau n° i à l'instant t (G : taille de la mare, owned : achats). */
export const placeBoat = (o: THREE.Object3D, i: number, t: number, G: number, owned: Record<string, number>) => {
  const bob = Math.sin(t / 600 + i) * 0.02
  if (!(owned.cascade || 0)) {
    // les bateaux font le tour de la mare, chacun à son rythme
    const a = t / (14000 + i * 3000) + i * 2.1
    const rx = (2.4 + (i % 3) * 0.3) * G, rz = (1.6 + (i % 3) * 0.2) * G
    o.position.set(Math.cos(a) * rx, 0.02 + bob, Math.sin(a) * rz)
    o.rotation.set(Math.sin(t / 700 + i) * 0.08, -a - Math.PI / 2, Math.sin(t / 900) * 0.06)
    o.scale.setScalar(1)
    o.visible = true
    return
  }
  const r = routeFor(G, owned)
  const travel = (r.len / BOAT_SPEED) * 1000, fallMs = 1800, pause = 2500
  const cycle = travel + fallMs + pause
  const count = Math.max(1, Math.min(MAX_BOATS, owned.bateau || 0))
  const local = (t + (i / count) * cycle + i * 977) % cycle
  // un léger décalage de côté, pour qu'ils ne suivent pas tous exactement la même ligne
  const side = ((i % 3) - 1) * 0.22
  if (local < travel) {
    const u = local / travel
    r.curve.getPointAt(u, bp)
    r.curve.getTangentAt(u, bt)
    o.position.set(bp.x - bt.z * side, 0.02 + bob, bp.z + bt.x * side)
    o.rotation.set(Math.sin(t / 700 + i) * 0.08, Math.atan2(-bt.z, bt.x), Math.sin(t / 900) * 0.06)
    // il apparaît en douceur, en haut de la rivière ou au fond de la mare
    o.scale.setScalar(Math.min(1, local / 900))
    o.visible = true
  } else if (local < travel + fallMs) {
    // la chute : il bascule par-dessus le bord et tombe le long de la cascade
    const k = (local - travel) / fallMs
    r.curve.getPointAt(1, bp)
    r.curve.getTangentAt(1, bt)
    const fwd = 0.25 + k * 0.35
    o.position.set(bp.x + bt.x * fwd, 0.02 - k * k * 9, bp.z + bt.z * fwd)
    o.rotation.set(k * 2.4, Math.atan2(-bt.z, bt.x), -k * 3.2)
    o.scale.setScalar(1 - k * 0.3)
    o.visible = true
  } else o.visible = false
}
