import * as THREE from 'three'
import { bake } from '../bake'
import type { Kit } from '../kit'
import { painted } from '../textures'
import { Spring, type Actor, type PoseName } from './actor'
import { tr } from '../../i18n'

// ——— Le Grand Percepteur : un héron immense en costume, chapeau melon, binocle, serviette sous
// l'aile et tampon encreur à la main. À sa dernière phase il enlève la veste et déploie ses ailes.

const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
const v2 = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y))

/** Un tampon encreur (le manche vers +y), avec « DÛ » gravé dessous. */
export function makeStamp(kit: Kit) {
  const { add, tone } = kit
  const g = new THREE.Group()
  add(new THREE.SphereGeometry(0.17, 18, 14), tone(0x3a3935), g, [0, 0.86, 0])
  add(new THREE.CylinderGeometry(0.07, 0.11, 0.6, 14), tone(0x5f5b55), g, [0, 0.5, 0])
  add(new THREE.CylinderGeometry(0.2, 0.3, 0.14, 20), tone(0x3a3935), g, [0, 0.2, 0])
  add(new THREE.BoxGeometry(0.78, 0.18, 0.5), tone(0xe4e1da), g, [0, 0.06, 0])
  add(new THREE.BoxGeometry(0.72, 0.05, 0.44), tone(0x2f2e2a), g, [0, -0.04, 0], null, null, false)
  bake(kit, g)
  return g
}

/** L'empreinte laissée au sol. */
export const imprintTexture = () => painted(512, 320, x => {
  x.clearRect(0, 0, 512, 320)
  x.translate(256, 160)
  x.rotate(-0.06)
  x.strokeStyle = x.fillStyle = '#1b1a18'
  x.lineWidth = 14
  x.strokeRect(-220, -125, 440, 250)
  x.lineWidth = 4
  x.strokeRect(-200, -105, 400, 210)
  // pour qui collecte-t-il ? un visage de loutre, à cornes
  const dot = (cx: number, cy: number, rr: number) => { x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill() }
  dot(-118, 14, 54)
  dot(-162, -26, 17)
  dot(-74, -26, 17)
  x.beginPath(); x.moveTo(-154, -24); x.quadraticCurveTo(-172, -62, -158, -90); x.quadraticCurveTo(-138, -64, -132, -34); x.fill()
  x.beginPath(); x.moveTo(-82, -24); x.quadraticCurveTo(-64, -62, -78, -90); x.quadraticCurveTo(-98, -64, -104, -34); x.fill()
  x.globalCompositeOperation = 'destination-out'
  ;[[-138, 1], [-98, -1]].forEach(([cx, sd]) => { x.beginPath(); x.moveTo(cx - 15 * sd, -8); x.quadraticCurveTo(cx + 4 * sd, -6, cx + 13 * sd, 12); x.quadraticCurveTo(cx - 8 * sd, 10, cx - 15 * sd, -8); x.fill() })
  x.beginPath(); x.ellipse(-118, 28, 12, 8, 0, 0, Math.PI * 2); x.fill()
  x.globalCompositeOperation = 'source-over'
  x.font = '700 84px "Space Mono", monospace'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(tr('SAISI'), 64, 8)
}, true)

export function makeHeron(kit: Kit): Actor {
  const { add, black, tone } = kit
  const actorRoot = new THREE.Group()
  // (dessiné grand, puis ramené à la taille de l'arène)
  const root = node(actorRoot)
  root.scale.setScalar(0.8)
  const pale = tone(0xf3f0ea), grey = tone(0x8f8a83), dark = tone(0x3a3935), suit = tone(0x2f2e2a), beakTone = tone(0x6b6863)

  // ——— les pattes : très longues, avec un genou à l'envers
  const legs = [-1, 1].map(sd => {
    const hip = node(root, sd * 0.28, 1.5, 0)
    add(new THREE.CylinderGeometry(0.06, 0.045, 0.75, 8), dark, hip, [0, -0.36, -0.06], [0.16, 0, 0])
    const shin = node(hip, 0, -0.72, -0.12)
    add(new THREE.SphereGeometry(0.075, 10, 8), dark, shin, [0, 0, 0])
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), dark, shin, [0, -0.38, 0.07], [-0.18, 0, 0])
    for (let k = -1; k <= 2; k++) add(new THREE.ConeGeometry(0.035, k === 2 ? 0.24 : 0.42, 6), dark, shin, [k === 2 ? 0 : k * 0.1, -0.76, k === 2 ? -0.06 : 0.28], [k === 2 ? -Math.PI / 2 : Math.PI / 2, 0, k === 2 ? 0 : -k * 0.42], null)
    return { hip, shin }
  })
  // ——— le corps
  const body = node(root, 0, 1.6, 0)
  add(new THREE.LatheGeometry(new THREE.SplineCurve(v2([[0.01, -0.5], [0.4, -0.42], [0.62, -0.1], [0.6, 0.3], [0.42, 0.7], [0.2, 0.95], [0.01, 1.0]])).getPoints(26), 32), grey, body, [0, 0, 0], null, [1, 1, 0.9])
  add(new THREE.SphereGeometry(0.46, 22, 16), pale, body, [0, 0.16, 0.24], [-0.1, 0, 0], [0.72, 1.25, 0.6], false)
  // la queue
  for (let k = -1; k <= 1; k++) add(new THREE.ConeGeometry(0.16, 0.8, 6), dark, body, [k * 0.16, -0.5, -0.46], [-2.3, 0, k * 0.25], [1, 1, 0.35])
  // ——— la veste (enlevée à la fin) : col, revers, basques, cravate, chaîne de montre
  const jacket = node(body)
  add(new THREE.LatheGeometry(new THREE.SplineCurve(v2([[0.66, -0.42], [0.69, -0.1], [0.665, 0.3], [0.49, 0.7], [0.3, 0.92]])).getPoints(16), 32, 0.55, Math.PI * 2 - 1.1),
    new THREE.MeshToonMaterial({ color: 0x2f2e2a, gradientMap: kit.grad, side: THREE.DoubleSide }), jacket, [0, 0, 0], null, [1, 1, 0.92], false)
  ;[-1, 1].forEach(sd => {
    add(new THREE.BoxGeometry(0.16, 0.72, 0.04), suit, jacket, [sd * 0.3, 0.44, 0.45], [-0.36, sd * 0.35, sd * 0.28])
    add(new THREE.BoxGeometry(0.34, 0.75, 0.05), suit, jacket, [sd * 0.24, -0.66, -0.44], [0.5, 0, sd * 0.12])
  })
  add(new THREE.TorusGeometry(0.2, 0.06, 8, 20, Math.PI), tone(0x8f8a83), jacket, [0, 0.0, 0.58], [0, 0, Math.PI], [1.2, 0.8, 0.5], false)
  add(new THREE.ConeGeometry(0.1, 0.5, 4), black, body, [0, 0.42, 0.53], [Math.PI - 0.25, 0, 0], [1, 1, 0.4], false)
  add(new THREE.BoxGeometry(0.13, 0.1, 0.07), black, body, [0, 0.7, 0.44], null, null, false)
  add(new THREE.TorusGeometry(0.27, 0.07, 8, 24), tone(0xffffff), body, [0, 0.86, 0.02], [Math.PI / 2, 0, 0])

  // ——— le cou en S : une chaîne de vertèbres
  const neck: THREE.Group[] = []
  let at: THREE.Object3D = node(body, 0, 0.9, 0.04)
  for (let i = 0; i < 6; i++) {
    const g = node(at, 0, i ? 0.24 : 0, 0)
    add(new THREE.CapsuleGeometry(0.15 - i * 0.012, 0.18, 6, 14), i % 2 ? pale : tone(0xe4e1da), g, [0, 0.12, 0])
    neck.push(g)
    at = g
  }
  const head = node(at, 0, 0.3, 0.02)
  add(new THREE.SphereGeometry(0.24, 22, 16), pale, head, [0, 0, 0], null, [0.92, 0.9, 1.15])
  // le bec, long et fermé comme une porte de bureau
  add(new THREE.ConeGeometry(0.1, 1.0, 12), beakTone, head, [0, -0.01, 0.68], [Math.PI / 2 + 0.03, 0, 0], [0.9, 1, 0.75])
  const jaw = node(head, 0, -0.08, 0.2)
  add(new THREE.ConeGeometry(0.075, 0.8, 12), tone(0x8f8a83), jaw, [0, -0.01, 0.4], [Math.PI / 2, 0, 0], [0.9, 1, 0.5])
  ;[-1, 1].forEach(sd => {
    add(new THREE.SphereGeometry(0.065, 12, 10), tone(0xffffff), head, [sd * 0.17, 0.06, 0.15], null, [0.6, 1, 1], false)
    add(new THREE.SphereGeometry(0.036, 10, 8), black, head, [sd * 0.2, 0.05, 0.19], null, [0.6, 1, 1], false)
    add(new THREE.BoxGeometry(0.03, 0.035, 0.24), black, head, [sd * 0.19, 0.15, 0.16], [0.45, 0, 0], null, false)
    // l'aigrette
    add(new THREE.ConeGeometry(0.03, 0.75, 5), black, head, [sd * 0.07, 0.05, -0.5], [-1.85, sd * 0.1, 0], null, false)
  })
  add(new THREE.TorusGeometry(0.085, 0.014, 6, 22), black, head, [-0.215, 0.05, 0.17], [0, Math.PI / 2, 0], null, false)
  const hat = node(head, 0, 0.17, -0.02)
  add(new THREE.SphereGeometry(0.25, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), suit, hat, [0, 0, 0], null, [0.95, 1, 1.05])
  add(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 24), tone(0x8f8a83), hat, [0, 0.03, 0], null, [0.96, 1, 1.06], false)
  add(new THREE.CylinderGeometry(0.37, 0.37, 0.035, 26), suit, hat, [0, 0, 0], null, [0.95, 1, 1.05])

  // ——— les ailes : des bras pour tenir le tampon et la serviette
  const arms = [-1, 1].map(sd => {
    const sh = node(body, sd * 0.46, 0.5, 0.06)
    add(new THREE.CapsuleGeometry(0.14, 0.42, 6, 14), sd < 0 ? suit : suit, sh, [0, -0.3, 0])
    const el = node(sh, 0, -0.6, 0)
    add(new THREE.CapsuleGeometry(0.12, 0.3, 6, 14), grey, el, [0, -0.2, 0])
    for (let k = 0; k < 4; k++) add(new THREE.ConeGeometry(0.07, 0.42, 5), k % 2 ? dark : grey, el, [(k - 1.5) * 0.07, -0.52, 0.02], [Math.PI, 0, (k - 1.5) * 0.14], [1, 1, 0.45])
    const hand = node(el, 0, -0.46, 0.08)
    return { sh, el, hand }
  })
  const stamp = makeStamp(kit)
  stamp.scale.setScalar(0.95)
  const grip = node(arms[0].hand)
  // le manche dans la main, la semelle vers l'avant
  stamp.position.set(0, -0.2, 0)
  stamp.rotation.set(Math.PI, 0, 0)
  grip.add(stamp)
  const bag = node(arms[1].hand, 0, -0.3, 0)
  add(new THREE.BoxGeometry(0.16, 0.5, 0.75), tone(0x5f5b55), bag, [0, 0, 0])
  add(new THREE.BoxGeometry(0.18, 0.09, 0.1), tone(0xe4e1da), bag, [0, 0.1, 0.25])
  add(new THREE.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), dark, bag, [0, 0.26, 0], [0, Math.PI / 2, 0])

  // ——— les grandes ailes du dos, repliées puis déployées
  const wings = [-1, 1].map(sd => {
    const w = node(body, sd * 0.3, 0.55, -0.4)
    for (let k = 0; k < 9; k++) add(new THREE.SphereGeometry(0.2, 12, 8), k % 2 ? dark : grey, w, [sd * (0.35 + k * 0.27), 0.28 - k * 0.02, -0.03 * k], [0, 0, sd * (-0.1 - k * 0.12)], [0.8, 5.2 - Math.abs(k - 4) * 0.5, 0.3])
    return w
  })
  const moving = [body, jacket, ...neck, head, jaw, hat, grip, stamp, bag, ...legs.flatMap(l => [l.hip, l.shin]), ...arms.flatMap(a => [a.sh, a.el, a.hand]), ...wings]
  bake(kit, root, moving)

  const POSES: Partial<Record<PoseName, Record<string, number>>> & { idle: Record<string, number> } = {
    idle: { y: 0, lean: 0.08, curl: 0.58, look: 0, r: -0.55, re: -0.5, l: -0.2, le: -0.35, out: 0.25, jaw: 0.03, knee: 0, wing: 0 },
    ready: { lean: 0.2, curl: 0.5, r: -1.0, re: -0.7 },
    run: { lean: 0.55, curl: 0.1, look: -0.35, r: -0.4, l: 0.5, jaw: 0.12, wing: 0.25 },
    windup: { y: 0.05, lean: -0.25, curl: 0.62, look: 0.1, r: -2.9, re: -0.4, l: -0.7, out: 0.4 },
    strike: { y: -0.25, lean: 0.7, curl: 0.15, look: -0.1, r: -0.7, re: -0.05, l: 0.6, jaw: 0.35, knee: 0.5 },
    upper: { lean: -0.1, curl: 0.3, r: -2.4, re: -0.2, jaw: 0.3 },
    throw: { lean: 0.35, curl: 0.3, r: 0.3, l: -1.6, le: -0.1, out: 0.1 },
    cast: { y: 0.1, lean: -0.2, curl: 0.2, look: -0.35, r: -2.3, re: -0.5, l: -2.0, le: -0.4, out: 0.6, jaw: 0.45, wing: 0.7 },
    charge: { y: -0.1, lean: 0.3, curl: 0.75, look: 0.3, r: -2.6, re: -1.0, l: -0.6, out: 0.4, knee: 0.35, wing: 0.5 },
    hurt: { lean: -0.45, curl: 0.1, look: -0.4, r: -0.9, l: -0.9, out: 0.9, jaw: 0.5 },
    tired: { y: -0.5, lean: 0.75, curl: -0.25, look: 0.6, r: -0.2, l: -0.2, le: -0.1, jaw: 0.35, knee: 0.75 },
    fly: { y: 0.3, lean: 0.1, curl: 0.3, r: -2.6, l: -1.4, out: 0.7, wing: 1, knee: 0.4 },
    dive: { lean: 0.9, curl: -0.1, r: -1.4, l: 0.5, jaw: 0.4, wing: 0.6 },
    defend: { lean: 0.15, curl: 0.6, r: -1.3, re: -1.2, l: -1.3, le: -1.2, out: -0.2 },
  }
  const spring = new Spring()
  let name: PoseName = 'idle', form = 0
  spring.set(POSES.idle)
  return {
    root: actorRoot, height: 3.2, hitY: 1.5, radius: 0.85, parts: { head, hand: arms[0].hand, weapon: stamp, wings },
    pose(n, speed = 10) {
      if (n === name) return
      name = n
      spring.set({ ...POSES.idle, ...POSES[n] }, speed)
    },
    form(k) {
      form = k
      jacket.visible = hat.visible = k < 2
      bag.visible = k < 2
    },
    tick(t, dt) {
      const v = spring.step(dt)
      const b = Math.sin(t / 620), run = name === 'run' ? Math.sin(t / 75) : 0
      body.position.y = 1.6 + v.y + b * 0.025
      body.rotation.set(v.lean, 0, b * 0.015)
      // le cou : il recule à la base et revient en haut, la tête reste droite
      neck.forEach((g, i) => g.rotation.set((i < 2 ? -0.5 : 0.36) * v.curl * 2 - v.lean * 0.12 + Math.sin(t / 700 - i * 0.5) * 0.025, 0, Math.sin(t / 900 + i) * 0.02))
      head.rotation.set(-v.lean * 0.3 - v.curl * 0.85 + v.look + 0.1, Math.sin(t / 1300) * 0.12, 0)
      jaw.rotation.x = v.jaw + (name === 'cast' ? Math.sin(t / 45) * 0.08 : 0)
      arms[0].sh.rotation.set(v.r + b * 0.03, 0, -v.out)
      arms[0].el.rotation.x = v.re
      arms[1].sh.rotation.set(v.l - b * 0.03, 0, v.out)
      arms[1].el.rotation.x = v.le
      legs.forEach((l, i) => {
        const s = (i ? 1 : -1) * run
        l.hip.rotation.x = -v.knee * 0.7 + s * 0.75
        l.shin.rotation.x = v.knee * 1.2 - Math.min(0, s) * 0.8
      })
      const open = Math.max(v.wing, form >= 2 ? 0.75 : 0)
      wings.forEach((w, i) => {
        const sd = i ? 1 : -1
        w.visible = open > 0.06
        w.scale.set(0.15 + open * 0.85, 0.4 + open * 0.6, 1)
        w.rotation.set(0.1, sd * (0.5 - open * 0.35), sd * (open * 0.35 - 0.5 + Math.sin(t / (name === 'fly' || name === 'cast' ? 110 : 520)) * 0.12 * open))
      })
    },
  }
}
