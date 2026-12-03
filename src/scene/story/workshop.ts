import * as THREE from 'three'
import { bake } from '../bake'
import type { Kit } from '../kit'
import { MOM_LOOK, type Otters } from '../otter'
import { painted } from '../textures'
import { head, makeStudy, star } from './study'
import { locale, tr } from '../../i18n'

// ——— L'atelier : sa table, le tableau où les idées défilent, la maquette de fusée, le devis, et un seul
// galet. Le bureau autour est dans study.ts.

type Ctx = CanvasRenderingContext2D
const INK = '#1b1a18'
/** Où elle se tient, derrière la table (z) : son ventre s'arrête juste avant le bord. */
const BACK = -0.62

/** Les idées, dans l'ordre : la catapulte, les mouettes, la fusée. */
const SKETCHES: ((x: Ctx) => void)[] = [
  x => {
    x.beginPath()
    x.moveTo(90, 300); x.lineTo(250, 300); x.moveTo(120, 300); x.lineTo(170, 200); x.lineTo(220, 300)
    x.moveTo(80, 250); x.lineTo(262, 150)
    x.stroke()
    head(x, 278, 128, 26)
    x.setLineDash([9, 11]); x.beginPath(); x.moveTo(300, 104); x.quadraticCurveTo(350, 40, 420, 60); x.stroke(); x.setLineDash([])
    star(x, 448, 62)
  },
  x => {
    ;[[120, 90], [230, 60], [340, 96]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a - 44, b - 12); x.quadraticCurveTo(a - 18, b - 34, a, b); x.quadraticCurveTo(a + 18, b - 34, a + 44, b - 12); x.stroke(); x.beginPath(); x.moveTo(a, b); x.lineTo(232, 214); x.stroke() })
    head(x, 232, 246, 34)
    star(x, 440, 66)
  },
  x => {
    x.beginPath()
    x.moveTo(206, 290); x.lineTo(206, 150); x.quadraticCurveTo(222, 92, 250, 56); x.quadraticCurveTo(278, 92, 294, 150); x.lineTo(294, 290); x.closePath()
    x.moveTo(206, 222); x.lineTo(152, 302); x.lineTo(206, 288); x.moveTo(294, 222); x.lineTo(348, 302); x.lineTo(294, 288)
    x.moveTo(206, 250); x.lineTo(294, 250)
    x.stroke()
    head(x, 250, 170, 24)
    x.setLineDash([9, 11]); x.beginPath(); x.moveTo(280, 60); x.quadraticCurveTo(350, 10, 420, 52); x.stroke(); x.setLineDash([])
    star(x, 448, 66)
  },
]
const sheet = (x: Ctx, w: number, h: number) => {
  x.fillStyle = '#fffdf8'
  x.fillRect(0, 0, w, h)
  x.strokeStyle = INK
  x.fillStyle = INK
  x.lineWidth = 7
  x.lineCap = x.lineJoin = 'round'
}

/** Le devis. */
const BILL: [string, string][] = [
  [tr('planches'), '40'],
  [tr('colle (beaucoup)'), '120'],
  [tr('gros bouton rouge'), (9000).toLocaleString(locale)],
  [tr('casque, taille loutre'), '800'],
  [tr('place côté hublot'), tr('offerte')],
  [tr('carburant'), tr('le reste')],
]
const billTexture = () => painted(512, 720, x => {
  sheet(x, 512, 720)
  x.strokeRect(5, 5, 502, 710)
  x.font = '700 58px "Space Mono", monospace'
  x.textAlign = 'center'
  x.fillText(tr('DEVIS'), 256, 84)
  x.lineWidth = 4
  x.beginPath(); x.moveTo(40, 112); x.lineTo(472, 112); x.stroke()
  x.font = '700 27px "Space Mono", monospace'
  BILL.forEach(([what, cost], i) => {
    const y = 172 + i * 58
    x.textAlign = 'left'
    x.fillText(what, 40, y)
    x.textAlign = 'right'
    x.fillText(cost, 472, y)
  })
  x.beginPath(); x.moveTo(40, 528); x.lineTo(472, 528); x.stroke()
  x.textAlign = 'left'
  x.font = '700 32px "Space Mono", monospace'
  x.fillText(tr('TOTAL'), 40, 584)
  x.textAlign = 'center'
  x.font = '700 50px "Space Mono", monospace'
  x.fillText((1e9).toLocaleString(locale), 256, 646)
  x.font = '700 30px "Space Mono", monospace'
  x.fillText(tr('de galets'), 256, 688)
}, true)

export function makeWorkshop(kit: Kit, otters: Otters, scene: THREE.Object3D) {
  const { add, tone, black, paperMat, bowMat, stoneTones } = kit
  const set = new THREE.Group()
  scene.add(set)

  const study = makeStudy(kit, set)

  // ——— la table
  add(new THREE.BoxGeometry(3.7, 0.11, 1.25), tone(0xcfcac1), set, [0.2, 1.1, 0.75])
  ;[-0.3, 0.1].forEach(z => add(new THREE.BoxGeometry(3.66, 0.005, 0.014), black, set, [0.2, 1.158, 0.75 + z], null, null, false))
  ;[[-1.5, 0.3], [1.9, 0.3], [-1.5, 1.2], [1.9, 1.2]].forEach(([x, z]) => add(new THREE.BoxGeometry(0.13, 1.06, 0.13), tone(0xa9a49b), set, [x, 0.53, z], [0, 0, x < 0 ? -0.06 : 0.06]))
  // le pot à crayons, la règle
  add(new THREE.CylinderGeometry(0.13, 0.11, 0.26, 18), tone(0x57534d), set, [-1.5, 1.29, 0.9])
  ;[-0.3, 0.05, 0.35].forEach((a, i) => add(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 8), i % 2 ? paperMat : bowMat, set, [-1.5 + a * 0.2, 1.5, 0.9], [0, 0, -a]))
  add(new THREE.BoxGeometry(0.9, 0.02, 0.12), paperMat, set, [-0.55, 1.17, 1.2], [0, 0.35, 0])

  // ——— le tableau, sur son chevalet
  const board = new THREE.Group()
  board.position.set(-2.55, 0, -0.35)
  board.rotation.y = 0.32
  set.add(board)
  ;[-1, 1].forEach(sd => add(new THREE.CylinderGeometry(0.05, 0.05, 3.1, 8), tone(0xa9a49b), board, [sd * 0.75, 1.45, -0.1], [-0.08, 0, sd * -0.08]))
  add(new THREE.BoxGeometry(2.2, 1.65, 0.07), tone(0xa9a49b), board, [0, 2.05, 0])
  const sketches = SKETCHES.map((draw, i) => {
    const tex = painted(512, 360, x => { sheet(x, 512, 360); draw(x) })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.45), new THREE.MeshBasicMaterial({ map: tex }))
    m.position.set(0, 2.05, 0.045 + i * 0.002)
    m.visible = false
    board.add(m)
    return m
  })
  const blank = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.45), new THREE.MeshBasicMaterial({ color: 0xfffdf8 }))
  blank.position.set(0, 2.05, 0.04)
  board.add(blank)
  // la croix sur une idée refusée
  const cross = new THREE.Group()
  cross.position.set(0, 2.05, 0.06)
  ;[-1, 1].forEach(sd => {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.1), black)
    bar.rotation.z = sd * 0.6
    cross.add(bar)
  })
  cross.visible = false
  board.add(cross)

  // ——— la maquette : un rouleau, un chapeau pointu, trois bâtonnets
  const model = new THREE.Group()
  model.position.set(1.35, 1.16, 0.8)
  set.add(model)
  const bit = (build: (g: THREE.Group) => void, y: number) => {
    const g = new THREE.Group()
    build(g)
    g.position.y = y
    g.visible = false
    model.add(g)
    return { g, y }
  }
  const bits = [
    bit(g => {
      add(new THREE.CylinderGeometry(0.2, 0.25, 0.8, 22), paperMat, g, [0, 0.4, 0])
      ;[0.2, 0.55].forEach(y => add(new THREE.CylinderGeometry(0.255 - y * 0.06, 0.262 - y * 0.06, 0.1, 22), bowMat, g, [0, y, 0], null, null, false))
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 18), black, g, [0, 0.66, 0.205], [Math.PI / 2, 0, 0], null, false)
    }, 0.14),
    bit(g => { [0, 1, 2].forEach(k => { const a = k * 2.094 + 0.5; add(new THREE.BoxGeometry(0.22, 0.34, 0.05), tone(0xa9a49b), g, [Math.cos(a) * 0.29, 0, Math.sin(a) * 0.29], [0, -a, -0.35]) }) }, 0.2),
    bit(g => { add(new THREE.ConeGeometry(0.27, 0.42, 22), tone(0x57534d), g, [0, 0.2, 0]) }, 0.94),
  ]
  // le drap, pour tout cacher
  const cloth = add(new THREE.LatheGeometry([[0.62, 0], [0.5, 0.25], [0.36, 0.8], [0.24, 1.2], [0.1, 1.5], [0, 1.53]].map(([a, b]) => new THREE.Vector2(a, b)), 9), paperMat, model, [0, 0, 0])
  cloth.visible = false

  // ——— le galet, tout seul
  const pebble = kit.addPeb(2, stoneTones[1], set, [0.1, 1.22, 1.12], [0, 0.4, 0], [1.1, 0.62, 0.9])

  // ——— le devis, qu'on regarde de près
  const billTex = billTexture()
  const bill = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.25), new THREE.MeshBasicMaterial({ map: billTex }))
  bill.position.set(0, 30, 0)
  set.add(bill)
  /** … et le rouleau, qui dévale la table jusqu'à nous */
  const roll = new THREE.Group()
  roll.visible = false
  set.add(roll)
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1, 1, 1).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ map: billTex, side: THREE.DoubleSide }))
  const stripInk = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.01, 1, 1).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0x1b1a18, side: THREE.DoubleSide }))
  stripInk.position.z = -0.006
  const cyl = new THREE.Group()
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.72, 16), paperMat, cyl, [0, 0, 0], [0, 0, Math.PI / 2])
  roll.add(strip, stripInk, cyl)

  // ——— elle : le modèle de la flaque, debout derrière la table
  const rig = otters.makeOtter(7, MOM_LOOK)
  rig.root.traverse(c => { if (c.userData.waterline) c.visible = false })
  const holder = new THREE.Group()
  holder.add(rig.root)
  rig.root.rotation.z = Math.PI / 2
  holder.rotation.y = Math.PI / 2
  // assez loin du bord de la table pour que son ventre n'y entre pas
  holder.position.set(0.1, 0.98, BACK)
  bake(kit, rig.root, [rig.body, rig.head, ...rig.paws, rig.chest])
  set.add(holder)
  const mouth = new THREE.Object3D()
  mouth.position.set(0.1, 2.15, BACK + 0.35)
  set.add(mouth)
  // le crayon : la mine en bas, sur le papier ; le corps passe dans sa patte et dépasse derrière
  const pencil = new THREE.Group()
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 8), bowMat, pencil, [0, 0.36, 0])
  add(new THREE.ConeGeometry(0.03, 0.1, 8), paperMat, pencil, [0, 0.05, 0], [Math.PI, 0, 0])
  add(new THREE.SphereGeometry(0.014, 8, 6), kit.black, pencil, [0, 0.008, 0], null, null, false)
  add(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 8), paperMat, pencil, [0, 0.63, 0])
  set.add(pencil)
  const lean = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.42, 1, -0.45).normalize())
  const hand = new THREE.Vector3()

  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), p = new THREE.Vector3(), up = new THREE.Vector3(), pq = new THREE.Quaternion()
  const dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0)
  const look = new THREE.Vector3(0, 2, 6), goal = look.clone()
  // une patte : direction (haut, avant, côté) dans le repère du corps
  const arm = (i: number, a: number, b: number, c: number) => rig.paws[i].quaternion.setFromUnitVectors(Y, dir.set(a, b, c).normalize())
  const state = { busy: 0, bump: 0, hands: 0 }
  return {
    set, mouth, study, sketches, cross, bits, cloth, pebble, bill, board, model, state, pencil,
    look(x: number, y: number, z: number) { goal.set(x, y, z) },
    /** le devis se déroule, de 0 à 1 */
    unroll(k: number) {
      roll.visible = k > 0
      // il tombe du bord de la table, puis file vers nous
      const len = 0.2 + k * 1.02
      roll.position.set(0.1, 1.17, 1.39)
      strip.scale.y = stripInk.scale.y = len
      cyl.position.set(0, -len, 0.09)
    },
    tick(t: number, dt: number) {
      look.lerp(goal, 1 - Math.exp(-dt * 7))
      const breath = Math.sin(t / 520)
      rig.body.scale.set(1 + breath * 0.01, 1 - breath * 0.006, 1 - breath * 0.006)
      holder.position.y = 0.98 + Math.abs(Math.sin(t / 90)) * 0.02 * state.busy + state.bump
      state.bump *= Math.pow(0.004, dt)
      const w = Math.sin(t / 60) * 0.35 * state.busy, v = Math.cos(t / 45) * 0.2 * state.busy
      arm(0, -0.45 + v + state.hands * 1.6, 1, -0.35 + w)
      arm(1, -0.45 - v * 0.5 + state.hands * 1.6, 1, 0.35 + w * 0.3)
      rig.root.updateWorldMatrix(true, true)
      rig.head.getWorldPosition(p)
      rig.head.parent!.getWorldQuaternion(pq)
      up.set(0.95, 0.3, 0).applyQuaternion(pq)
      m4.lookAt(look, p, up)
      q1.setFromRotationMatrix(m4)
      q0.copy(pq).invert()
      rig.head.quaternion.copy(q0.multiply(q1))
      // le crayon suit la patte : on le tient par le milieu
      hand.set(0, 0.23, 0)
      rig.paws[0].localToWorld(hand)
      set.worldToLocal(hand)
      pencil.position.set(hand.x + 0.11, hand.y - 0.24, hand.z + 0.12)
      pencil.quaternion.copy(lean)
      study.tick(t)
    },
  }
}
