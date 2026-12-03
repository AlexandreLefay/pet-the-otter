import * as THREE from 'three'
import { bake } from '../bake'
import { seeded, type Kit } from '../kit'
import { painted } from '../textures'
import { tr } from '../../i18n'

// ——— Le bureau où elle cherche : un mur de planches, une fenêtre, un grand panneau d'enquête avec ses
// fils, des étagères qui débordent, des plans roulés, des outils, des boulettes partout, et les
// maquettes ratées. Tout ce qui ne bouge pas est fondu en quelques dessins.

type Ctx = CanvasRenderingContext2D
const INK = '#1b1a18', PAPER = '#fffdf8'

export function star(x: Ctx, a: number, b: number, R = 22) {
  x.fillStyle = INK
  x.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? R * 0.32 : R, t = (i / 8) * Math.PI * 2
    x.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r)
  }
  x.fill()
}
export function head(x: Ctx, a: number, b: number, r: number) {
  x.fillStyle = PAPER
  ;[-1, 1].forEach(s => { x.beginPath(); x.arc(a + s * r * 0.8, b - r * 0.7, r * 0.28, 0, 7); x.fill(); x.stroke() })
  x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.stroke()
  x.fillStyle = INK
  ;[-1, 1].forEach(s => { x.beginPath(); x.arc(a + s * r * 0.4, b - r * 0.15, r * 0.13, 0, 7); x.fill() })
  x.beginPath(); x.ellipse(a, b + r * 0.18, r * 0.24, r * 0.17, 0, 0, 7); x.fill()
}

/** Le panneau d'enquête : des notes, des photos, et des fils qui mènent tous à l'étoile. */
const caseBoard = () => painted(1024, 600, x => {
  x.fillStyle = '#c9c3b8'
  x.fillRect(0, 0, 1024, 600)
  x.fillStyle = 'rgba(27,26,24,0.13)'
  for (let i = 0; i < 500; i++) x.fillRect((i * 197) % 1024, (i * 331) % 600, 4, 4)
  x.lineJoin = x.lineCap = 'round'
  const pins: [number, number][] = []
  const note = (a: number, b: number, w: number, h: number, turn: number, draw: () => void) => {
    x.save()
    x.translate(a, b)
    x.rotate(turn)
    x.fillStyle = 'rgba(27,26,24,0.3)'
    x.fillRect(-w / 2 + 6, -h / 2 + 7, w, h)
    x.fillStyle = PAPER
    x.strokeStyle = INK
    x.lineWidth = 5
    x.fillRect(-w / 2, -h / 2, w, h)
    x.strokeRect(-w / 2, -h / 2, w, h)
    x.lineWidth = 4.5
    draw()
    x.restore()
    pins.push([a, b - h / 2 + 12])
  }
  const words = (n: number, w: number) => { for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(-w, -18 + i * 17); x.lineTo(w - ((i * 37) % 40), -18 + i * 17); x.stroke() } }
  note(160, 150, 170, 190, -0.07, () => { head(x, 0, -12, 48); x.lineWidth = 4; words(0, 0); x.font = '700 24px "Space Mono", monospace'; x.textAlign = 'center'; x.fillText(tr('ELLE'), 0, 76) })
  note(170, 420, 190, 150, 0.06, () => { x.beginPath(); for (let i = 0; i < 46; i++) { const t = i / 45; x.lineTo(Math.sin(t * 26) * (12 + t * 46), 52 - t * 100) } x.stroke() })
  note(420, 120, 150, 110, 0.05, () => words(3, 58))
  note(405, 320, 200, 150, -0.05, () => { x.beginPath(); x.moveTo(-70, 45); x.lineTo(60, -40); x.moveTo(-70, 45); x.lineTo(60, 45); x.lineTo(60, -40); x.stroke(); x.beginPath(); x.arc(-70, 45, 40, -0.58, 0); x.stroke(); x.font = '700 22px "Space Mono", monospace'; x.fillText(tr('très haut'), -20, -38) })
  note(420, 505, 150, 110, 0.08, () => { x.font = '700 30px "Space Mono", monospace'; x.textAlign = 'center'; x.fillText('1 + 1', 0, -4); x.fillText('= ???', 0, 32) })
  note(640, 470, 160, 130, -0.08, () => { x.beginPath(); x.moveTo(-50, 34); x.quadraticCurveTo(0, -70, 50, 34); x.stroke(); head(x, -50, 34, 16); x.font = '700 24px "Space Mono", monospace'; x.fillText(tr('non'), -6, 44) })
  note(655, 150, 170, 120, 0.04, () => words(4, 64))
  note(880, 455, 170, 140, 0.07, () => { x.font = '700 72px "Space Mono", monospace'; x.textAlign = 'center'; x.fillText('?', 0, 26) })
  note(870, 160, 210, 210, -0.03, () => { star(x, 0, -12, 74); x.font = '700 24px "Space Mono", monospace'; x.textAlign = 'center'; x.fillText(tr('LÀ-HAUT'), 0, 88) })
  // les fils
  x.strokeStyle = INK
  x.lineWidth = 3.5
  const link = (i: number, j: number) => { x.beginPath(); x.moveTo(...pins[i]); x.lineTo(...pins[j]); x.stroke() }
  ;([[0, 2], [2, 6], [6, 8], [1, 3], [3, 8], [4, 5], [5, 8], [0, 3], [7, 8], [1, 4]] as const).forEach(([a, b]) => link(a, b))
  pins.forEach(([a, b]) => { x.fillStyle = INK; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill() })
}, true)

/** Ce qu'on voit par le hublot : la flaque, et le ciel au-dessus. Le jour, un nuage ; la nuit, l'étoile. */
const sky = (night: boolean) => painted(256, 256, x => {
  const ink = night ? PAPER : INK
  x.fillStyle = night ? '#24231f' : '#fbfaf8'
  x.fillRect(0, 0, 256, 256)
  x.strokeStyle = ink
  x.lineCap = 'round'
  // l'eau, sous l'horizon : des vaguelettes
  x.fillStyle = night ? '#3a3935' : '#e9e4da'
  x.fillRect(0, 176, 256, 80)
  x.lineWidth = 5
  x.beginPath(); x.moveTo(0, 176); x.lineTo(256, 176); x.stroke()
  x.lineWidth = 3.5
  ;[[30, 200], [120, 196], [190, 214], [70, 232], [160, 240]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 9, b - 6, a + 18, b); x.quadraticCurveTo(a + 27, b - 6, a + 36, b); x.stroke() })
  if (!night) {
    x.lineWidth = 6
    x.beginPath(); x.moveTo(50, 128); x.quadraticCurveTo(62, 98, 92, 106); x.quadraticCurveTo(116, 76, 144, 104); x.quadraticCurveTo(178, 96, 186, 128); x.closePath(); x.stroke()
    return
  }
  x.fillStyle = PAPER
  ;[[40, 50], [90, 150], [210, 140], [60, 110], [226, 60], [130, 30]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 3.5, 0, 7); x.fill() })
  // l'étoile, et son reflet qui tremble dans l'eau
  x.save()
  x.translate(160, 84)
  x.beginPath()
  for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 30, t = (i / 8) * Math.PI * 2; x.lineTo(Math.cos(t) * r, Math.sin(t) * r) }
  x.fill()
  x.restore()
  x.lineWidth = 4
  x.strokeStyle = PAPER
  ;[[150, 192, 20], [146, 206, 28], [154, 222, 16]].forEach(([a, b, w]) => { x.beginPath(); x.moveTo(a - w / 2, b); x.lineTo(a + w / 2, b); x.stroke() })
})

/** Par la porte : le ponton qui file vers l'eau, la flaque, le ciel. */
const outside = (night: boolean) => painted(160, 360, x => {
  const ink = night ? PAPER : INK
  x.fillStyle = night ? '#24231f' : '#fbfaf8'
  x.fillRect(0, 0, 160, 360)
  x.fillStyle = night ? '#3a3935' : '#e9e4da'
  x.fillRect(0, 150, 160, 210)
  x.strokeStyle = ink
  x.lineWidth = 4
  x.beginPath(); x.moveTo(0, 150); x.lineTo(160, 150); x.stroke()
  x.lineCap = 'round'
  x.lineWidth = 3
  ;[[16, 176], [100, 170], [40, 206], [124, 214]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 7, b - 5, a + 14, b); x.quadraticCurveTo(a + 21, b - 5, a + 28, b); x.stroke() })
  // le ponton, en perspective
  x.fillStyle = night ? '#57534d' : '#cfcac1'
  x.beginPath(); x.moveTo(62, 160); x.lineTo(98, 160); x.lineTo(150, 360); x.lineTo(10, 360); x.closePath(); x.fill()
  x.lineWidth = 4
  x.stroke()
  x.lineWidth = 2.5
  for (let i = 0; i < 9; i++) { const t = (i / 9) ** 1.6, y = 160 + t * 200, w = 18 + t * 70; x.beginPath(); x.moveTo(80 - w, y); x.lineTo(80 + w, y); x.stroke() }
  if (night) {
    x.fillStyle = PAPER
    ;[[24, 40], [120, 30], [70, 90], [140, 110]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 2.5, 0, 7); x.fill() })
  } else {
    x.lineWidth = 4
    x.beginPath(); x.moveTo(30, 80); x.quadraticCurveTo(40, 60, 62, 66); x.quadraticCurveTo(80, 46, 100, 66); x.quadraticCurveTo(122, 62, 126, 80); x.closePath(); x.stroke()
  }
})

/** La feuille posée devant elle : elle la lit, nous aussi quand on regarde par-dessus son épaule. */
const deskSheet = () => painted(512, 380, x => {
  x.fillStyle = PAPER
  x.fillRect(0, 0, 512, 380)
  x.strokeStyle = INK
  x.lineWidth = 6
  x.lineCap = x.lineJoin = 'round'
  x.strokeRect(3, 3, 506, 374)
  x.lineWidth = 5
  head(x, 110, 290, 40)
  star(x, 420, 70, 34)
  x.setLineDash([12, 13]); x.beginPath(); x.moveTo(150, 260); x.quadraticCurveTo(270, 220, 390, 96); x.stroke(); x.setLineDash([])
  x.fillStyle = INK
  x.font = '700 34px "Space Mono", monospace'
  x.fillText(tr('comment ?'), 36, 70)
  x.lineWidth = 4
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(40, 110 + i * 24); x.lineTo(190 - i * 22, 110 + i * 24); x.stroke() }
  x.lineWidth = 6
  x.beginPath(); x.ellipse(420, 70, 66, 56, 0, 0, 7); x.stroke()
  x.beginPath(); x.ellipse(420, 72, 72, 60, 0.2, 0, 6); x.stroke()
}, true)

export function makeStudy(kit: Kit, set: THREE.Object3D) {
  const { add, tone, black, paperMat, bowMat, stoneTones } = kit
  const r = seeded(41)
  const room = new THREE.Group()
  const flat = (w: number, h: number, map: THREE.Texture, p: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }))
    m.position.set(...p)
    m.rotation.set(...rot)
    set.add(m)
    return m
  }
  const box = (w: number, h: number, d: number, c: number, p: [number, number, number], rot?: [number, number, number]) => add(new THREE.BoxGeometry(w, h, d), tone(c), room, p, rot ?? null)
  const tube = (a: number, b: number, h: number, c: number, p: [number, number, number], rot?: [number, number, number], n = 18) => add(new THREE.CylinderGeometry(a, b, h, n), tone(c), room, p, rot ?? null)
  const line = (w: number, h: number, d: number, p: [number, number, number]) => add(new THREE.BoxGeometry(w, h, d), black, room, p, null, null, false)

  // ——— l'intérieur de la cabane : un plancher à larges lattes, des murs de planches, des poutres
  box(17, 0.2, 13.5, 0xe9e4da, [0.4, -0.1, 3.4])
  for (let i = 0; i < 13; i++) line(17, 0.012, 0.02, [0.4, 0.002, -2 + i * 0.95])
  // le mur du fond, percé d'une porte à droite (de 4,6 à 6,1, jusqu'à 3,2 de haut)
  const doorX = 5.35
  box(12.7, 11, 0.16, 0xf1ede5, [-1.75, 5.4, -2.4])
  box(2.8, 11, 0.16, 0xf1ede5, [7.5, 5.4, -2.4])
  box(1.5, 7.7, 0.16, 0xf1ede5, [doorX, 7.05, -2.4])
  for (let i = 0; i < 26; i++) {
    const x = -7.6 + i * 0.66
    if (Math.abs(x - doorX) < 0.8) line(0.02, 7.7, 0.012, [x, 7.05, -2.315])
    else line(0.02, 11, 0.012, [x, 5.4, -2.315])
  }
  // des planches clouées de travers, des nœuds dans le bois
  ;[[-2.6, 1.3, 0.1], [1.0, 4.6, -0.06], [4.0, 0.9, 0.08], [-5.0, 4.9, -0.04]].forEach(([x, y, a]) => box(1.3, 0.2, 0.03, 0xe4e1da, [x, y, -2.3], [0, 0, a]))
  ;[[-3.1, 2.3], [0.9, 1.4], [4.3, 4.4], [-1.8, 4.7]].forEach(([x, y]) => add(new THREE.TorusGeometry(0.05, 0.012, 4, 12), black, room, [x, y, -2.31], null, [1, 1.6, 1], false))
  box(17, 0.22, 0.2, 0xcfcac1, [0.4, 0.1, -2.26])
  // les poutres du toit, qu'on voit d'en bas, et la corde des flotteurs
  for (let i = 0; i < 6; i++) box(0.22, 0.26, 9, 0xa9a49b, [-5.5 + i * 2.3, 5.25, 2.0])
  box(17, 0.3, 0.3, 0xa9a49b, [0.4, 5.0, -2.1])
  const floats: [number, number][] = []
  for (let i = 0; i <= 14; i++) { const x = -5.6 + i * 0.8, sag = Math.sin((i / 14) * Math.PI * 3) ** 2; floats.push([x, 4.75 - sag * 0.35]) }
  floats.slice(1).forEach(([x, y], i) => {
    const [px, py] = floats[i]
    add(new THREE.CylinderGeometry(0.012, 0.012, Math.hypot(x - px, y - py), 4), black, room, [(x + px) / 2, (y + py) / 2, -2.05], [0, 0, Math.atan2(px - x, y - py)], null, false)
    if (i % 2) add(new THREE.SphereGeometry(0.11, 12, 8), tone(i % 4 === 1 ? 0xfaf7f0 : 0x57534d), room, [x, y - 0.12, -2.0], null, [1, 1.3, 1])
  })

  // ——— le hublot : un grand rond, rivé, et la flaque derrière ; le jour, la nuit, le jour…
  const port = new THREE.CircleGeometry(0.86, 40)
  const day: THREE.Mesh = flat(1.72, 1.72, sky(false), [-0.75, 3.35, -2.3]), night: THREE.Mesh = flat(1.72, 1.72, sky(true), [-0.75, 3.35, -2.295])
  day.geometry = night.geometry = port
  // l'UV du disque va de 0 à 1 : la texture carrée s'y pose telle quelle
  night.visible = false
  add(new THREE.TorusGeometry(0.92, 0.13, 10, 44), tone(0xb7b1a6), room, [-0.75, 3.35, -2.25])
  add(new THREE.TorusGeometry(1.08, 0.04, 6, 44), tone(0x8f8a83), room, [-0.75, 3.35, -2.28])
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; add(new THREE.SphereGeometry(0.035, 6, 4), black, room, [-0.75 + Math.cos(a) * 0.92, 3.35 + Math.sin(a) * 0.92, -2.12], null, null, false) }
  // la fissure, quand la poupée s'y cogne
  const crack = new THREE.Group()
  const glass = new THREE.MeshBasicMaterial({ color: 0xfaf9f6 })
  crack.position.set(-0.55, 3.55, -2.27)
  ;[0.2, 1.3, 2.4, 3.6, 4.9].forEach((a, k) => {
    const len = 0.16 + (k % 3) * 0.08
    add(new THREE.BoxGeometry(len, 0.028, 0.01), glass, crack, [Math.cos(a) * len / 2, Math.sin(a) * len / 2, 0], [0, 0, a], null, false)
  })
  crack.visible = false
  set.add(crack)

  // ——— le panneau d'enquête
  box(4.1, 2.5, 0.1, 0x8f8a83, [2.45, 3.15, -2.28])
  flat(3.9, 2.29, caseBoard(), [2.45, 3.15, -2.215])
  // quelques feuilles punaisées autour, sans place
  for (let i = 0; i < 5; i++) {
    const x = [0.45, 4.6, 6.6, -6.4, -1.5][i], y = [1.75, 4.55, 2.4, 2.2, 1.6][i]
    box(0.5 + r() * 0.2, 0.62, 0.015, 0xfaf7f0, [x, y, -2.3], [0, 0, (r() - 0.5) * 0.3])
    for (let k = 0; k < 3; k++) line(0.3, 0.02, 0.01, [x, y + 0.14 - k * 0.13, -2.285])
  }
  // à gauche du hublot : deux rames en croix, et une bouée
  ;[-1, 1].forEach(sd => {
    tube(0.04, 0.04, 2.3, 0xb7b1a6, [-2.45, 3.25, -2.18], [0, 0, sd * 0.42], 8)
    box(0.26, 0.6, 0.04, 0xcfcac1, [-2.45 - sd * 0.46, 3.25 - 1.0, -2.16], [0, 0, sd * 0.42])
  })
  add(new THREE.TorusGeometry(0.34, 0.11, 10, 26), tone(0xfaf7f0), room, [-2.45, 3.6, -2.1])
  ;[0, 1, 2, 3].forEach(k => box(0.1, 0.24, 0.24, 0x57534d, [-2.45 + Math.cos(k * 1.571 + 0.785) * 0.34, 3.6 + Math.sin(k * 1.571 + 0.785) * 0.34, -2.1], [0, 0, k * 1.571 + 0.785]))

  // ——— l'étagère, à gauche : livres, bocaux de galets, globe
  ;[1.5, 2.55, 3.6].forEach(y => box(2.5, 0.09, 0.62, 0xb7b1a6, [-4.6, y, -2.0]))
  ;[-5.78, -3.42].forEach(x => box(0.1, 4.3, 0.6, 0xa9a49b, [x, 2.15, -2.0]))
  const shades = [0x57534d, 0x8f8a83, 0xe9e4da, 0x3a3935, 0xb7b1a6, 0xcfcac1]
  ;[1.55, 2.6, 3.65].forEach((y, k) => {
    let x = -5.62
    while (x < (k === 1 ? -4.5 : -3.95)) {
      const w = 0.1 + r() * 0.09, h = 0.52 + r() * 0.26
      box(w, h, 0.4, shades[Math.floor(r() * 6)], [x + w / 2, y + h / 2, -2.0], [0, 0, r() > 0.82 ? 0.14 : 0])
      x += w + 0.015
    }
  })
  ;[-4.25, -3.75].forEach((x, i) => {
    tube(0.17, 0.17, 0.42, i ? 0xe9e4da : 0xcfcac1, [x, 2.82, -1.95]); tube(0.13, 0.13, 0.08, 0x57534d, [x, 3.07, -1.95])
    for (let k = 0; k < 3; k++) kit.addPeb(k, stoneTones[(k + i) % 3], room, [x + (k - 1) * 0.07, 2.7 + k * 0.05, -1.82], [0, k, 0], [0.7, 0.5, 0.6])
  })
  add(new THREE.SphereGeometry(0.3, 24, 18), tone(0xe9e4da), room, [-3.75, 4.02, -1.95])
  add(new THREE.TorusGeometry(0.34, 0.03, 6, 28), tone(0x57534d), room, [-3.75, 4.02, -1.95], [0, 0.4, 0.4])
  box(1.0, 0.5, 0.5, 0xcfcac1, [-5.0, 4.0, -1.95], [0, 0.06, 0])

  // ——— à droite : la porte grande ouverte sur le ponton et la flaque
  box(0.18, 3.3, 0.24, 0xa9a49b, [doorX - 0.78, 1.65, -2.3])
  box(0.18, 3.3, 0.24, 0xa9a49b, [doorX + 0.78, 1.65, -2.3])
  box(1.74, 0.2, 0.24, 0xa9a49b, [doorX, 3.3, -2.3])
  const outDay = flat(1.4, 3.2, outside(false), [doorX, 1.6, -2.47]), outNight = flat(1.4, 3.2, outside(true), [doorX, 1.6, -2.465])
  outNight.visible = false
  box(1.3, 3.1, 0.08, 0xcfcac1, [doorX + 1.55, 1.6, -2.16])
  // un tonneau, des plans roulés, et une barque à moitié construite, la quille en l'air
  tube(0.4, 0.34, 0.95, 0xa9a49b, [3.75, 0.47, -1.45])
  ;[0.2, 0.75].forEach(y => add(new THREE.TorusGeometry(0.4, 0.03, 6, 26), tone(0x3a3935), room, [3.75, y, -1.45], [Math.PI / 2, 0, 0]))
  for (let i = 0; i < 7; i++) tube(0.07, 0.07, 1.25, i % 3 ? 0xfaf7f0 : 0xe4e1da, [3.6 + (i % 3) * 0.14, 1.25, -1.6 + (i % 2) * 0.2], [(r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.55], 12)
  ;[-0.7, 0.7].forEach(dx => {
    ;[-0.25, 0.25].forEach(dz => box(0.07, 0.7, 0.07, 0xa9a49b, [5.0 + dx, 0.35, -0.2 + dz], [dz * 0.6, 0, 0]))
    box(0.1, 0.08, 0.6, 0xa9a49b, [5.0 + dx, 0.68, -0.2])
  })
  // la barque : une quille, des membrures en U, deux plats-bords
  box(2.3, 0.08, 0.1, 0x8f8a83, [5.0, 0.76, -0.2])
  for (let k = 0; k < 5; k++) add(new THREE.TorusGeometry(0.42 - Math.abs(k - 2) * 0.07, 0.035, 6, 16, Math.PI), tone(0xb7b1a6), room, [4.2 + k * 0.4, 1.17, -0.2], [0, Math.PI / 2, Math.PI], [1, 1 - Math.abs(k - 2) * 0.08, 1])
  ;[-1, 1].forEach(sd => box(2.2, 0.05, 0.05, 0xa9a49b, [5.0, 1.17, -0.2 + sd * 0.36]))
  box(0.75, 0.05, 0.62, 0xcfcac1, [4.45, 1.0, -0.2], [0, 0, 0.18])
  // la pile de vieux plans, au pied de la table
  for (let i = 0; i < 9; i++) box(1.0, 0.05, 0.75, i % 2 ? 0xfaf7f0 : 0xe4e1da, [3.2 + (r() - 0.5) * 0.1, 0.04 + i * 0.055, 1.35], [0, (r() - 0.5) * 0.35, 0])
  // les boulettes
  const ball = new THREE.IcosahedronGeometry(0.15, 1)
  const p = ball.attributes.position
  for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * Math.abs(Math.sin(p.getX(i) * 61 + p.getY(i) * 37 + p.getZ(i) * 53)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) }
  ball.computeVertexNormals()
  for (let i = 0; i < 24; i++) {
    const a = r() * 6.3, d = 1.5 + r() * 3.4
    add(ball, paperMat, room, [0.3 + Math.cos(a) * d * 1.15, 0.1, 1.0 + Math.sin(a) * d * 0.62], [r() * 6, r() * 6, 0])
  }
  ;[[-0.35, 1.25, 0.35], [0.9, 1.25, 1.2], [1.75, 1.25, 0.4]].forEach(q => add(ball, paperMat, room, q as [number, number, number], [r() * 6, 1, 0], [0.75, 0.75, 0.75]))

  // ——— sur la table : outils, colle, tasse, équerre, livres
  tube(0.03, 0.03, 0.62, 0xb7b1a6, [-0.95, 1.2, 1.08], [0, 0.5, Math.PI / 2], 10)
  box(0.12, 0.14, 0.3, 0x3a3935, [-1.24, 1.22, 0.93], [0, 0.5, 0])
  tube(0.13, 0.15, 0.32, 0xfaf7f0, [1.0, 1.32, 0.35])
  add(new THREE.ConeGeometry(0.08, 0.2, 14), tone(0x57534d), room, [1.0, 1.58, 0.35])
  tube(0.14, 0.12, 0.24, 0xe9e4da, [0.62, 1.28, 0.28])
  add(new THREE.TorusGeometry(0.08, 0.025, 6, 16), tone(0xe9e4da), room, [0.79, 1.28, 0.28])
  box(0.72, 0.09, 0.5, 0x57534d, [-1.25, 1.2, 0.28], [0, 0.2, 0])
  box(0.62, 0.09, 0.46, 0xcfcac1, [-1.22, 1.29, 0.3], [0, -0.1, 0])
  const set45 = new THREE.BufferGeometry()
  set45.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0, 0, 0, 0, -0.5], 3))
  set45.computeVertexNormals()
  ;[[0.55, 1.1, -0.3], [-0.5, 0.42, 0.6], [1.5, 1.22, 0.2], [-0.15, 1.28, -0.12]].forEach(([x, z, a], i) => box(0.46, 0.012, 0.34, i % 2 ? 0xfaf7f0 : 0xf3efe7, [x, 1.163 + i * 0.003, z], [0, a, 0]))
  for (let i = 0; i < 8; i++) kit.addPeb(i % 5, stoneTones[i % 3], room, [5 + Math.cos(i) * 0.5, 0.06, 0.4 + Math.sin(i * 2) * 0.5], [0, i, 0], [1.1, 0.7, 1])
  bake(kit, room)
  room.traverse(o => { o.castShadow = false })
  set.add(room)

  // ——— la lanterne de bateau, pendue à la poutre
  const lamp = new THREE.Group()
  add(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), black, lamp, [0, -0.5, 0], null, null, false)
  add(new THREE.TorusGeometry(0.07, 0.015, 4, 12), black, lamp, [0, -1.02, 0], null, null, false)
  add(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 14), bowMat, lamp, [0, -1.1, 0])
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 14), paperMat, lamp, [0, -1.29, 0])
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; add(new THREE.BoxGeometry(0.02, 0.32, 0.02), black, lamp, [Math.cos(a) * 0.135, -1.29, Math.sin(a) * 0.135], null, null, false) }
  add(new THREE.CylinderGeometry(0.16, 0.12, 0.07, 14), bowMat, lamp, [0, -1.47, 0])
  lamp.position.set(-1.4, 5.12, 0.4)
  set.add(lamp)

  // ——— la feuille devant elle, à l'endroit pour elle
  const sheet = flat(0.86, 0.64, deskSheet(), [0.12, 1.172, 0.5], [-Math.PI / 2, 0, Math.PI])

  // ——— idée 1 : la catapulte (une cuillère, et une petite loutre en pâte)
  const catapult = new THREE.Group()
  add(new THREE.BoxGeometry(0.7, 0.08, 0.34), tone(0xb7b1a6), catapult, [0, 0.04, 0])
  ;[-1, 1].forEach(sd => add(new THREE.BoxGeometry(0.06, 0.42, 0.06), tone(0xa9a49b), catapult, [0.05, 0.28, sd * 0.13], [0, 0, 0.1]))
  const spoon = new THREE.Group()
  spoon.position.set(0.05, 0.4, 0)
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), tone(0x57534d), spoon, [-0.2, 0, 0], [0, 0, Math.PI / 2])
  add(new THREE.SphereGeometry(0.13, 16, 10), tone(0x8f8a83), spoon, [-0.68, 0.02, 0], null, [1, 0.4, 1])
  const doll = new THREE.Group()
  add(new THREE.SphereGeometry(0.12, 18, 14), paperMat, doll, [0, 0, 0])
  ;[-1, 1].forEach(sd => add(new THREE.SphereGeometry(0.035, 8, 6), tone(0x75716a), doll, [0.02, 0.1, sd * 0.08]))
  add(new THREE.SphereGeometry(0.035, 8, 6), black, doll, [0.11, 0, 0], null, null, false)
  catapult.add(spoon, doll)
  catapult.position.set(0.55, 1.16, 0.7)
  catapult.visible = false
  set.add(catapult)
  const aimCatapult = (k: number) => {
    // k < 0,25 : elle se détend ; ensuite la poupée s'envole, très loin
    const q = Math.min(1, k / 0.18)
    spoon.rotation.z = 0.42 - q * 1.3
    if (k < 0.18) {
      const a = spoon.rotation.z
      doll.position.set(0.05 - 0.68 * Math.cos(a), 0.52 - 0.68 * Math.sin(a), 0)
    } else {
      // elle file droit dans le hublot (en coordonnées de la catapulte, posée en 0,55 · 1,16 · 0,7)…
      const f = (k - 0.18) / 0.82
      const hit = Math.min(1, f / 0.62), fall = Math.max(0, f - 0.62) / 0.38
      doll.position.set(-0.38 - hit * 0.72, 1.04 + hit * 1.35 + Math.sin(hit * Math.PI) * 0.4 - fall * fall * 3.4, -hit * 2.95 + fall * 0.35)
      doll.rotation.z = -f * 16
    }
  }
  aimCatapult(0)

  // ——— idée 2 : les mouettes (en papier, au bout d'un fil)
  const gulls = new THREE.Group()
  // vues de face : deux ailes cambrées et un petit corps
  const wing = new THREE.ShapeGeometry((() => {
    const g = new THREE.Shape()
    g.moveTo(0, -0.1)
    g.quadraticCurveTo(0.12, 0.02, 0.26, 0.05)
    g.quadraticCurveTo(0.4, 0.06, 0.52, -0.06)
    g.quadraticCurveTo(0.4, 0.2, 0.22, 0.17)
    g.quadraticCurveTo(0.08, 0.14, 0, 0.04)
    g.quadraticCurveTo(-0.08, 0.14, -0.22, 0.17)
    g.quadraticCurveTo(-0.4, 0.2, -0.52, -0.06)
    g.quadraticCurveTo(-0.4, 0.06, -0.26, 0.05)
    g.quadraticCurveTo(-0.12, 0.02, 0, -0.1)
    return g
  })(), 8)
  const wingInk = new THREE.ShapeGeometry((() => {
    const g = new THREE.Shape()
    g.moveTo(0, -0.16)
    g.quadraticCurveTo(0.14, -0.04, 0.26, 0.0)
    g.quadraticCurveTo(0.4, 0.0, 0.58, -0.14)
    g.quadraticCurveTo(0.46, 0.26, 0.22, 0.22)
    g.quadraticCurveTo(0.08, 0.2, 0, 0.1)
    g.quadraticCurveTo(-0.08, 0.2, -0.22, 0.22)
    g.quadraticCurveTo(-0.46, 0.26, -0.58, -0.14)
    g.quadraticCurveTo(-0.4, 0.0, -0.26, 0.0)
    g.quadraticCurveTo(-0.14, -0.04, 0, -0.16)
    return g
  })(), 8)
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xfffdf8, side: THREE.DoubleSide })
  // une silhouette d'encre, juste derrière : le contour
  const backMat = new THREE.MeshBasicMaterial({ color: 0x1b1a18, side: THREE.DoubleSide })
  const lines = new THREE.LineBasicMaterial({ color: 0x1b1a18 })
  const flock = Array.from({ length: 7 }, (_, i) => {
    const g = new THREE.Group()
    const back = new THREE.Mesh(wingInk, backMat)
    back.position.z = -0.02
    g.add(new THREE.Mesh(wing, wingMat), back)
    g.position.set(-0.95 + (i % 4) * 0.66 + (i > 3 ? 0.32 : 0), 0.42 + (i > 3 ? 0.5 : 0) + (i % 2) * 0.16, (i % 3) * 0.12)
    gulls.add(g)
    const cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.7, 0.1), g.position]), lines)
    gulls.add(cord)
    return { g, p: r() * 6 }
  })
  const load = doll.clone()
  load.position.set(0, -0.8, 0.1)
  gulls.add(load)
  gulls.position.set(1.15, 1.95, 0.9)
  gulls.visible = false
  set.add(gulls)

  // ——— les feuilles qui volent quand l'idée arrive
  const pageGeo = new THREE.PlaneGeometry(0.42, 0.54)
  const pageMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: painted(128, 164, x => {
    x.fillStyle = PAPER
    x.fillRect(0, 0, 128, 164)
    x.strokeStyle = INK
    x.lineWidth = 9
    x.strokeRect(4, 4, 120, 156)
    x.lineWidth = 6
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(26, 42 + i * 26); x.lineTo(102 - i * 9, 42 + i * 26); x.stroke() }
  }) })
  const pages = Array.from({ length: 22 }, () => {
    const m = new THREE.Mesh(pageGeo, pageMat)
    m.visible = false
    set.add(m)
    return { m, a: r() * 6.3, v: 0.8 + r() * 1.6, u: 2.2 + r() * 2.4, s: r() * 6 }
  })

  return {
    sheet, catapult, gulls, lamp, crack, aimCatapult,
    /** la fenêtre : la nuit, ou le jour */
    night(on: boolean) { night.visible = outNight.visible = on; day.visible = outDay.visible = !on },
    /** les feuilles s'envolent, de 0 à 1 (0 ou 1 : rangées) */
    storm(k: number) {
      pages.forEach(leaf => {
        leaf.m.visible = k > 0 && k < 1
        const t = k * 2
        leaf.m.position.set(0.1 + Math.cos(leaf.a) * leaf.v * t, 1.3 + leaf.u * t - 1.35 * t * t, 0.7 + Math.sin(leaf.a) * leaf.v * t * 0.8)
        leaf.m.rotation.set(leaf.s + t * 3, leaf.a + t * 2, t * 4)
      })
    },
    tick(t: number) {
      lamp.rotation.z = Math.sin(t / 1300) * 0.04
      flock.forEach(f => {
        f.g.position.y += Math.sin(t / 130 + f.p) * 0.006
        f.g.scale.set(0.72, 0.6 + Math.sin(t / 90 + f.p) * 0.4, 1)
      })
    },
  }
}
