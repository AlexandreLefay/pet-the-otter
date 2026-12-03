import * as THREE from 'three'
import type { Kit } from './kit'

// ——— L'atelier : une vieille cabane de pêcheur sur pilotis, au bord de la flaque. C'est là qu'elle
// cherche comment monter là-haut. On la voit sur le plateau dès le début (décor gratuit), et la
// cinématique d'arrivée y entre. Le devant (+z) regarde l'eau : un ponton, une échelle qui y descend,
// et un hublot rond — elle l'a récupéré pour sa fusée, en attendant.
// Tout est fait de matériaux du kit, sans texture : le plateau la dessine dans son lot de décor.

export function makeShed(kit: Kit) {
  const { add, tone, black, paperMat, bowMat, stoneTones } = kit
  const g = new THREE.Group()
  const wood = tone(0xcfcac1), dark = tone(0x8f8a83), roof = tone(0x57534d), deep = tone(0x3a3935)
  const line = (w: number, h: number, d: number, p: [number, number, number], r?: [number, number, number]) => add(new THREE.BoxGeometry(w, h, d), black, g, p, r ?? null, null, false)

  // ——— les pilotis et la plate-forme
  const deckY = 0.34
  ;[[-0.72, -0.5], [0.72, -0.5], [-0.72, 0.5], [0.72, 0.5], [-0.2, 1.35], [0.2, 1.35]].forEach(([x, z]) =>
    add(new THREE.CylinderGeometry(0.05, 0.06, deckY + 0.06, 8), dark, g, [x, deckY / 2 - 0.03, z], [0, 0, x * 0.03]))
  add(new THREE.BoxGeometry(1.7, 0.07, 1.25), wood, g, [0, deckY, 0])
  for (let i = 1; i < 6; i++) line(0.012, 0.075, 1.25, [-0.85 + i * 0.283, deckY + 0.002, 0])

  // ——— la cabane : planches verticales, un peu de guingois
  const body = new THREE.Group()
  body.position.set(-0.05, deckY + 0.04, -0.12)
  body.rotation.z = 0.018
  g.add(body)
  const W = 1.25, H = 0.92, D = 0.9
  add(new THREE.BoxGeometry(W, H, D), paperMat, body, [0, H / 2, 0])
  for (let i = 1; i < 8; i++) {
    const x = -W / 2 + i * (W / 8)
    add(new THREE.BoxGeometry(0.01, H, 0.01), black, body, [x, H / 2, D / 2 + 0.003], null, null, false)
    add(new THREE.BoxGeometry(0.01, H, 0.01), black, body, [x, H / 2, -D / 2 - 0.003], null, null, false)
  }
  for (let i = 1; i < 6; i++) {
    const z = -D / 2 + i * (D / 6)
    ;[-1, 1].forEach(sd => add(new THREE.BoxGeometry(0.01, H, 0.01), black, body, [sd * (W / 2 + 0.003), H / 2, z], null, null, false))
  }
  // une planche clouée de travers, rapiéçage
  add(new THREE.BoxGeometry(0.5, 0.09, 0.02), wood, body, [0.3, 0.2, D / 2 + 0.012], [0, 0, 0.12])
  // la porte, à droite, entrouverte
  add(new THREE.BoxGeometry(0.34, 0.66, 0.02), deep, body, [0.36, 0.33, D / 2 + 0.006], null, null, false)
  const door = add(new THREE.BoxGeometry(0.34, 0.66, 0.035), wood, body, [0.36 + 0.16, 0.33, D / 2 + 0.17], [0, -1.05, 0])
  door.castShadow = true
  // le hublot, à gauche : un anneau rivé, une vitre sombre
  const port = new THREE.Group()
  port.position.set(-0.27, 0.52, D / 2 + 0.01)
  body.add(port)
  add(new THREE.CircleGeometry(0.2, 24), deep, port, [0, 0, 0.004], null, null, false)
  add(new THREE.TorusGeometry(0.21, 0.04, 8, 28), stoneTones[2], port, [0, 0, 0.01])
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(new THREE.SphereGeometry(0.014, 6, 4), black, port, [Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.05], null, null, false) }
  // un reflet sur la vitre
  add(new THREE.BoxGeometry(0.16, 0.025, 0.005), paperMat, port, [-0.04, 0.08, 0.012], [0, 0, 0.6], null, false)
  // la petite fenêtre sur le côté
  add(new THREE.BoxGeometry(0.01, 0.26, 0.3), deep, body, [-W / 2 - 0.006, 0.55, 0.05], null, null, false)
  add(new THREE.BoxGeometry(0.02, 0.3, 0.02), wood, body, [-W / 2 - 0.012, 0.55, 0.05])

  // ——— le toit : deux pans, qui débordent ; le faîte suit x
  const ridge = H + 0.38
  ;[-1, 1].forEach(sd => {
    const pan = add(new THREE.BoxGeometry(W + 0.3, 0.06, 0.66), roof, body, [0, H + 0.19, sd * 0.29], [sd * 0.6, 0, 0])
    pan.castShadow = true
    // des bardeaux : trois traits le long du pan
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(W + 0.3, 0.012, 0.012), black, body, [0, H + 0.1 + k * 0.09, sd * (0.42 - k * 0.12)], null, null, false)
  })
  add(new THREE.BoxGeometry(W + 0.34, 0.07, 0.07), deep, body, [0, ridge - 0.02, 0])
  // pignons
  const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 0.38)])
  const gGeo = new THREE.ShapeGeometry(gable)
  ;[-1, 1].forEach(sd => add(gGeo, paperMat, body, [sd * W / 2, H, 0], [0, sd * Math.PI / 2, 0], null, false))
  // le tuyau du poêle, tordu, avec son chapeau
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 10), deep, body, [-0.42, ridge + 0.05, -0.16], [0, 0, 0.08])
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10), deep, body, [-0.38, ridge + 0.33, -0.16], [0, 0, -0.5])
  add(new THREE.ConeGeometry(0.12, 0.08, 10), deep, body, [-0.33, ridge + 0.43, -0.16])
  // la girouette : une flèche, et une petite étoile au bout
  const vane = new THREE.Group()
  vane.position.set(0.4, ridge, 0)
  body.add(vane)
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), black, vane, [0, 0.18, 0], null, null, false)
  add(new THREE.BoxGeometry(0.26, 0.015, 0.015), black, vane, [0, 0.3, 0], [0, 0.5, 0], null, false)
  add(new THREE.OctahedronGeometry(0.05, 0), paperMat, vane, [0, 0.4, 0], null, [0.6, 1.4, 0.6])

  // ——— le ponton, vers l'eau, et l'échelle au bout
  add(new THREE.BoxGeometry(0.5, 0.05, 0.85), wood, g, [0, deckY - 0.01, 1.05])
  for (let i = 1; i < 4; i++) line(0.5, 0.055, 0.012, [0, deckY - 0.008, 0.63 + i * 0.21])
  ;[-0.14, 0.14].forEach(x => add(new THREE.BoxGeometry(0.035, 0.42, 0.035), dark, g, [x, deckY - 0.12, 1.5], [0.25, 0, 0]))
  for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.3, 0.025, 0.03), dark, g, [0, deckY - 0.25 + k * 0.12, 1.47 + (2 - k) * 0.03], null, null, false)

  // ——— sur la plate-forme : un tonneau, une caisse de plans roulés, un rouleau de corde, une bouée
  add(new THREE.CylinderGeometry(0.15, 0.13, 0.36, 14), dark, g, [-0.62, deckY + 0.22, 0.45])
  ;[0.1, 0.26].forEach(y => add(new THREE.TorusGeometry(0.152, 0.012, 4, 18), deep, g, [-0.62, deckY + 0.04 + y, 0.45], [Math.PI / 2, 0, 0], null, false))
  add(new THREE.BoxGeometry(0.32, 0.24, 0.26), wood, g, [0.62, deckY + 0.16, 0.48], [0, 0.3, 0])
  ;[[0.56, 0.48, 0.3], [0.66, 0.44, -0.4], [0.62, 0.52, 0.1]].forEach(([x, z, a]) => add(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), paperMat, g, [x, deckY + 0.36, z], [a, 0.3, 0.25]))
  add(new THREE.TorusGeometry(0.1, 0.035, 6, 16), bowMat, g, [-0.35, deckY + 0.06, 0.5], [Math.PI / 2, 0, 0])
  add(new THREE.TorusGeometry(0.14, 0.045, 8, 20), paperMat, body, [W / 2 + 0.03, 0.55, -0.15], [0, Math.PI / 2, 0])

  g.traverse(o => { o.receiveShadow = true })
  return g
}
