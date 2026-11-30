import * as THREE from 'three'
import { chantTime, createChant } from '../../game/chant'
import { cineSound } from '../../game/cineSound'
import { bake } from '../bake'
import { makeHero } from '../battle/heroes'
import { makeHeron } from '../battle/heron'
import { lookFor } from '../otter'
import { ease, over, wait, type Script } from '../script'
import { painted } from '../textures'
import { CineCam, reading, type SayOptions, type Stage } from './cinema'
import { strips } from './pages'
import { PAPER } from './sets'

// ——— Après le combat final (une blague demandée par Alexandre) : le Percepteur est à terre, la loutre
// monte sur une barricade et scande « J'ai deux passions : la baignade, la révolution ! », la foule et
// la fanfare répondent, et chacun a ses deux passions. Puis la fin reprend, comme si de rien n'était.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const lathe = (pts: number[][]) => pts.map(([a, b]) => new THREE.Vector2(a, b))

const flagTexture = () => painted(384, 256, x => {
  x.fillStyle = '#faf9f6'; x.fillRect(0, 0, 384, 256)
  x.fillStyle = '#1b1a18'; x.fillRect(0, 0, 96, 256)
  x.fillStyle = '#a39e95'; x.fillRect(288, 0, 96, 256)
  // une patte
  x.fillStyle = '#1b1a18'
  x.beginPath(); x.ellipse(192, 152, 40, 33, 0, 0, 7); x.fill()
  ;[[-46, -24], [-17, -50], [17, -50], [46, -24]].forEach(([dx, dy]) => { x.beginPath(); x.ellipse(192 + dx, 146 + dy, 15, 19, dx * 0.008, 0, 7); x.fill() })
  x.lineWidth = 10; x.strokeStyle = '#1b1a18'; x.strokeRect(0, 0, 384, 256)
})
const boardTexture = (lines: string[]) => painted(320, 200, x => {
  x.fillStyle = '#faf9f6'; x.fillRect(0, 0, 320, 200)
  x.lineWidth = 10; x.strokeStyle = '#1b1a18'; x.strokeRect(5, 5, 310, 190)
  x.fillStyle = '#1b1a18'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = `700 ${lines.length > 2 ? 38 : lines.length > 1 ? 50 : 80}px "Space Mono", monospace`
  lines.forEach((l, i) => x.fillText(l, 160, 104 + (i - (lines.length - 1) / 2) * 54, 284))
}, true)
const SIGNS = [['BAIGNADE', 'RÉVOLUTION'], ['NON AUX', 'LUNDIS'], ['JE CROYAIS', 'QUE C’ÉTAIT', 'LA CANTINE'], ['2 SIESTES', 'MINIMUM'], ['OUI']]

export function* revolution(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S
  const { add, black, tone } = kit
  const chant = createChant()
  const maps: THREE.Texture[] = []
  const map = (t: THREE.Texture) => { maps.push(t); return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }) }
  try {
    const line = function* (kind: 'say' | 'shout', text: string, o: SayOptions, extra = 0): Script {
      const id = S.say(kind, text, o)
      cineSound.paper()
      yield* wait(reading(text) + extra)
      S.hush(id)
    }
    const mark = (o: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Object3D()
      m.position.set(x, y, z)
      o.add(m)
      return m
    }

    // ——— le décor : le sable, et une barricade faite de tout ce qui traînait
    S.paper(PAPER)
    S.light(1)
    ui({ dark: false, card: '' })
    const set = new THREE.Group()
    add(new THREE.CylinderGeometry(13, 13.4, 0.5, 80), tone(0xefeae0), set, [0, -0.25, 0])
    for (let i = 0; i < 20; i++) kit.addPeb(i % 5, kit.stoneTones[i % 3], set, [Math.cos(i * 2.4) * (4 + (i % 4)), 0.05, Math.sin(i * 2.4) * (3 + (i % 3))], [0, i, 0], [1.3, 0.6, 1.1])
    type P = [number, number, number]
    const crate = (s: number, p: P, r: P) => {
      const g = new THREE.Group()
      g.position.set(...p)
      g.rotation.set(...r)
      set.add(g)
      add(new THREE.BoxGeometry(s, s, s), tone(0xcfc9be), g, [0, 0, 0])
      ;[-1, 1].forEach(k => add(new THREE.BoxGeometry(s * 1.04, s * 0.14, s * 1.04), tone(0xa39e95), g, [0, k * s * 0.43, 0]))
      add(new THREE.BoxGeometry(s * 0.12, s * 1.1, 0.04), tone(0xa39e95), g, [0, 0, s * 0.51], [0, 0, 0.7])
    }
    const barrel = (p: P, r: P) => {
      const g = new THREE.Group()
      g.position.set(...p)
      g.rotation.set(...r)
      set.add(g)
      add(new THREE.LatheGeometry(lathe([[0.01, -0.45], [0.3, -0.45], [0.38, 0], [0.3, 0.45], [0.01, 0.45]]), 24), tone(0xb7b1a6), g, [0, 0, 0])
      ;[-0.25, 0.25].forEach(y => add(new THREE.TorusGeometry(0.35, 0.03, 6, 28), tone(0x57534d), g, [0, y, 0], [Math.PI / 2, 0, 0]))
    }
    crate(1.0, [-0.1, 0.5, -0.5], [0, 0.2, 0])
    crate(0.9, [1.0, 0.45, -0.6], [0, -0.3, 0])
    crate(0.9, [-1.3, 0.45, -0.7], [0, 0.5, 0])
    crate(0.75, [0.35, 1.36, -0.65], [0, 0.35, 0])
    barrel([1.95, 0.4, -0.4], [Math.PI / 2, 0, 0.5])
    barrel([-2.1, 0.46, -0.5], [0, 0, 0])
    barrel([-0.75, 1.2, -0.75], [Math.PI / 2, 0, 1.2])
    // une chaise à l'envers, une porte, une échelle
    add(new THREE.BoxGeometry(0.7, 0.08, 0.7), tone(0xd8d3ca), set, [1.3, 1.1, -0.5], [0.1, 0.4, 0.2])
    ;[[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.03, 0.035, 0.6, 8), tone(0x8f8a83), set, [1.24 + x, 1.42 + x * 0.2, -0.5 + z], [0.1, 0, 0.2]))
    add(new THREE.BoxGeometry(0.95, 1.9, 0.09), tone(0xdcd7cd), set, [-1.55, 0.95, -0.1], [-0.3, 0.25, 0.16])
    add(new THREE.SphereGeometry(0.06, 12, 8), black, set, [-1.3, 0.95, 0.1], null, null, false)
    const ladder = new THREE.Group()
    ladder.position.set(2.3, 1.0, -0.9)
    ladder.rotation.set(-0.15, 0, 0.4)
    set.add(ladder)
    ;[-0.22, 0.22].forEach(x => add(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 8), tone(0xa39e95), ladder, [x, 0, 0]))
    for (let k = 0; k < 5; k++) add(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 8), tone(0xa39e95), ladder, [0, -0.85 + k * 0.42, 0], [0, 0, Math.PI / 2])
    const top = V(0.32, 1.74, -0.62)
    bake(kit, set)
    scene.add(set)

    // ——— lui, par terre
    const heron = makeHeron(kit)
    heron.form?.(2)
    heron.root.position.set(1.5, 0.45, 1.7)
    heron.root.rotation.z = Math.PI / 2
    heron.pose('hurt', 100)
    scene.add(heron.root)
    const beak = mark(heron.root, 0, 2.75, 0.5)

    // ——— l'équipe, et ses instruments
    const make = (id: string, p: THREE.Vector3, turn: number) => {
      const actor = makeHero(kit, otters, id)
      actor.root.position.copy(p)
      actor.root.rotation.y = turn
      scene.add(actor.root)
      const mouth = mark(actor.root, 0, id === 'cousin' ? 1.3 : 1.25, 0.35)
      // une grande bouche ouverte, pour crier
      const gob = new THREE.Group()
      gob.position.set(0, -0.215, 0.265)
      add(new THREE.SphereGeometry(0.095, 18, 12), black, gob, [0, 0, 0], null, [1, 1.1, 0.5], false)
      add(new THREE.SphereGeometry(0.055, 14, 10), tone(0xa39e95), gob, [0, -0.04, 0.03], null, [1.1, 0.7, 0.6], false)
      gob.visible = false
      actor.parts?.head.add(gob)
      if (actor.parts) actor.parts.weapon.visible = false
      return { actor, mouth, gob, home: p.clone() }
    }
    const me = make('mere', top, 0.1)
    const cousin = make('cousin', V(-2.5, 0, 1.5), 0.45), granny = make('grandmere', V(3.4, 0, 1.0), -0.45), saint = make('sainte', V(-3.9, 0, 0.5), 0.5)
    const crew = [cousin, granny, saint]
    const metal = tone(0xcfc9be)
    const sheet = new THREE.MeshToonMaterial({ color: 0xcfc9be, gradientMap: kit.grad, side: THREE.DoubleSide })
    // le tambour
    const drum = new THREE.Group()
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.36, 28), tone(0xe4e1da), drum, [0, 0, 0])
    ;[-0.18, 0.18].forEach(y => add(new THREE.TorusGeometry(0.36, 0.035, 8, 30), tone(0x3a3935), drum, [0, y, 0], [Math.PI / 2, 0, 0]))
    for (let k = 0; k < 10; k++) add(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 5), black, drum, [Math.cos(k * 0.628) * 0.365, 0, Math.sin(k * 0.628) * 0.365], [0, 0, (k % 2 ? 1 : -1) * 0.25], null, false)
    drum.position.set(0, 0.62, 0.62)
    drum.rotation.x = 0.35
    cousin.actor.root.add(drum)
    // le tuba, qui l'avale presque
    const tuba = new THREE.Group()
    add(new THREE.TorusGeometry(0.36, 0.085, 12, 32), metal, tuba, [0, 0, 0])
    add(new THREE.TorusGeometry(0.2, 0.06, 10, 24), metal, tuba, [0, -0.02, 0.06])
    add(new THREE.CylinderGeometry(0.09, 0.07, 0.75, 14), metal, tuba, [0.36, 0.32, 0])
    add(new THREE.LatheGeometry(lathe([[0.09, 0], [0.12, 0.2], [0.2, 0.38], [0.44, 0.52]]), 28), sheet, tuba, [0.36, 0.66, 0])
    add(new THREE.TorusGeometry(0.44, 0.03, 8, 30), metal, tuba, [0.36, 1.18, 0], [Math.PI / 2, 0, 0])
    tuba.position.set(0.1, 0.72, 0.46)
    granny.actor.root.add(tuba)
    // la trompette
    const horn = new THREE.Group()
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 10), metal, horn, [0, 0, 0.3], [Math.PI / 2, 0, 0])
    add(new THREE.LatheGeometry(lathe([[0.03, 0], [0.05, 0.12], [0.17, 0.26]]), 22), sheet, horn, [0, 0, 0.58], [Math.PI / 2, 0, 0])
    add(new THREE.TorusGeometry(0.1, 0.022, 8, 22), metal, horn, [0, -0.07, 0.34], [0, Math.PI / 2, 0], [1.6, 1, 1])
    horn.position.set(0, -0.17, 0.32)
    saint.actor.parts?.head.add(horn)
    drum.visible = tuba.visible = horn.visible = false

    // ——— le drapeau, tenu à bout de patte
    const flag = new THREE.Group()
    add(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 10), tone(0x8f8a83), flag, [0, 0.75, 0])
    add(new THREE.SphereGeometry(0.08, 14, 10), tone(0xe4e1da), flag, [0, 2.13, 0])
    const clothGeo = new THREE.PlaneGeometry(1.75, 1.15, 18, 4)
    clothGeo.translate(0.9, 1.5, 0)
    const rest = clothGeo.attributes.position.clone()
    flag.add(new THREE.Mesh(clothGeo, map(flagTexture())))
    flag.visible = false
    scene.add(flag)

    // ——— le peuple
    const crowd = Array.from({ length: 15 }, (_, i) => {
      const a = -1.25 + (i / 14) * 2.5, d = 4.6 + (i % 3) * 1.15
      const g = new THREE.Group()
      const o = otters.makeSpectator(lookFor(300 + i), 300 + i, true)
      if (i % 3 === 1) {
        add(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), tone(0x8f8a83), o, [0.45, 1.35, 0.1])
        const board = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72), map(boardTexture(SIGNS[(i - 1) / 3])))
        board.position.set(0.45, 2.05, 0.15)
        g.add(board)
      }
      bake(kit, o)
      g.add(o)
      g.position.set(Math.sin(a) * d * 1.15, 0, -Math.cos(a) * d * 0.72 - 0.4)
      g.rotation.y = -a * 0.4
      scene.add(g)
      return { g, seed: i * 1.7 }
    })

    let pep = 0, sing = 0, wave = 0
    const hand = V(0, 0, 0)
    S.every((t, dt) => {
      heron.tick(t, dt)
      // ses grandes ailes cacheraient la barricade
      heron.parts?.wings?.forEach(w => { w.visible = false })
      ;[me, ...crew].forEach(o => o.actor.tick(t, dt))
      const beat = t / 460
      const hop = (k: number) => Math.abs(Math.sin(beat * Math.PI * 0.5 + k)) * pep
      crowd.forEach(c => { c.g.position.y = hop(c.seed) * 0.3 })
      crew.forEach((o, i) => { o.actor.root.position.y = hop(i) * 0.12 })
      me.actor.root.rotation.z = Math.sin(beat * Math.PI * 0.5) * 0.06 * sing
      // elle crie de tout son corps
      me.gob.visible = sing > 0.02
      const open = 0.55 + 0.45 * Math.abs(Math.sin(t / 150)) * (0.6 + 0.4 * Math.sin(t / 410))
      me.gob.scale.set(1.15, 0.4 + open * 1.1 * sing, 1)
      if (drum.parent === cousin.actor.root) drum.rotation.z = Math.sin(beat * Math.PI * 2) * 0.05 * pep
      tuba.scale.setScalar(1 + Math.max(0, Math.sin(beat * Math.PI)) * 0.07 * pep)
      horn.rotation.x = -0.3 - Math.sin(beat * Math.PI) * 0.12 * pep
      // le drapeau dans le vent
      const p = clothGeo.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = rest.getX(i)
        p.setZ(i, Math.sin(x * 4.2 - t / 130) * 0.15 * x)
        p.setY(i, rest.getY(i) + Math.sin(x * 2.6 - t / 190) * 0.07 * x)
      }
      p.needsUpdate = true
      if (me.actor.parts && flag.visible) {
        me.actor.parts.hand.getWorldPosition(hand)
        flag.position.copy(hand)
        flag.rotation.set(0.1, -0.15, (0.28 + Math.sin(t / 420) * 0.14) * wave)
      }
    })

    // ——— il est à terre
    me.actor.root.visible = false
    crowd.forEach(c => { c.g.visible = false })
    crew.forEach(o => { o.actor.root.visible = false })
    cam.cut(V(-0.4, 0.7, 6.0), V(-0.2, 0.6, 1.4), 36)
    cam.to(V(-0.2, 0.75, 5.4), V(-0.2, 0.6, 1.4), 36, 0.7)
    cineSound.slam()
    cam.shake(0.3)
    S.fx.dust(V(0, 0, 1.8), 14)
    S.fx.spray('paper', V(0, 0.6, 1.8), 26, { speed: 2.6, up: 4, gravity: 3, life: 2.2, size: 0.42 })
    const plof = S.say('sfx', 'PLOF', { at: V(0.2, 0.9, 1.8), off: [0.1, -0.2], size: 0.19, tilt: -8 })
    yield* wait(1.2)
    S.hush(plof)
    const fallen = S.say('box', 'Le Grand Percepteur est tombé. Le silence est total.', { corner: 'tl' })
    yield* wait(2.1)
    S.hush(fallen)

    // ——— elle monte, et s'éclaircit la voix
    me.actor.root.visible = true
    cam.cut(V(0.7, 1.9, 4.6), V(0.32, 2.35, -0.6), 32)
    cam.to(V(0.6, 2.2, 3.6), V(0.32, 2.75, -0.6), 32, 0.9)
    yield* line('say', 'Hum hum.', { at: me.mouth, off: [-0.36, -0.12] }, 0.35)

    // ——— seule, beaucoup trop près : « J'ai deux passions ! »
    me.actor.pose('sing', 6)
    sing = 1
    cam.to(V(S.narrow ? 0.4 : 0.1, 2.75, 2.7), V(S.narrow ? 0.34 : -0.5, S.narrow ? 3.1 : 2.8, -0.5), 33, 1.6)
    S.paper(0xe4e1da)
    chant.say('call', false, false)
    let cry = S.say('shout', 'J’ai deux passions !', { at: me.mouth, off: S.narrow ? [0, -0.5] : [-0.8, -0.12] })
    S.fx.spray('drop', V(0.2, 3.0, -0.2), 8, { speed: 1.3, up: 1.7, gravity: 3, life: 1, size: 0.2, air: true })
    yield* wait(chantTime('call') + 0.5)
    S.hush(cry)
    sing = 0

    // ——— l'équipe attend la suite
    crew.forEach(o => { o.actor.root.visible = true })
    const shots = [new CineCam(), new CineCam(), new CineCam()]
    const spots = [V(-7, 0, 6), V(0, 0, 9), V(7, 0, 6)]
    const frames = () => {
      S.page(strips([1, 1, 1], S.narrow).map((poly, i) => ({ poly, cam: shots[i], from: ([[-0.5, 0], [0, 0.7], [0.5, 0]] as [number, number][])[i] })))
      crew.forEach((o, i) => {
        o.actor.root.position.copy(spots[i])
        const p = spots[i], c = shots[i]
        c.cut(V(p.x + 1.1, 1.45, p.z + 2.8), V(p.x, 1.3, p.z), 31)
        c.to(V(p.x + 0.9, 1.42, p.z + 2.4), V(p.x, 1.3, p.z), 31, 0.5)
      })
    }
    const home = () => {
      S.page([])
      crew.forEach(o => o.actor.root.position.copy(o.home))
    }
    frames()
    const said = ['Deux ?', 'Elle a préparé.', 'Je note.']
    for (let i = 0; i < 3; i++) {
      S.show(i)
      cineSound.clunk(i)
      S.say('say', said[i], { at: crew[i].mouth, off: [0.02, -0.3], panel: i })
      yield* wait([0.7, 0.8, 1.0][i])
    }
    S.hush()
    home()

    // ——— la baignade…
    sing = 1
    crew.forEach(o => { o.actor.root.visible = false })
    cam.cut(V(1.6, 2.6, 2.6), V(S.narrow ? 0.34 : -0.4, S.narrow ? 3.0 : 2.8, -0.5), 34)
    cam.to(V(1.5, 2.6, 2.2), V(S.narrow ? 0.34 : -0.4, S.narrow ? 3.0 : 2.8, -0.5), 34, 1)
    chant.say('swim', false, false)
    cry = S.say('shout', 'La baignade !', { at: me.mouth, off: S.narrow ? [0, -0.46] : [-0.78, -0.1] })
    S.fx.spray('drop', V(0.3, 2.8, 0.2), 26, { speed: 2.4, up: 3, gravity: 4, life: 1.2, size: 0.24, air: true })
    yield* wait(chantTime('swim') + 0.25)
    S.hush(cry)

    // ——— … et la révolution : la fanfare et le peuple arrivent d'un coup
    crew.forEach(o => { o.actor.root.visible = true })
    drum.visible = tuba.visible = horn.visible = flag.visible = true
    crowd.forEach(c => { c.g.visible = true })
    pep = wave = 1
    S.paper(PAPER)
    me.actor.pose('cast', 10)
    crew.forEach(o => o.actor.pose(o === cousin ? 'charge' : 'sing', 8))
    cam.cut(V(0.2, 1.3, 11.4), V(S.narrow ? 0 : -0.9, 2.35, 0), 36)
    cam.to(V(0.2, 1.2, 10.4), V(S.narrow ? 0 : -0.9, 2.4, 0), 36, 0.8)
    ui({ lines: true })
    cam.shake(0.25)
    chant.flourish()
    chant.say('revo', false, true)
    cry = S.say('shout', 'La révolution !', { at: me.mouth, off: S.narrow ? [0, -0.42] : [-0.72, -0.1] })
    S.say('sfx', 'POUËT', { at: V(3.4, 2.1, 1), off: S.narrow ? [-0.08, 0.5] : [0.06, -0.12], size: 0.13, tilt: 8 })
    S.fx.spray('paper', V(0, 5, 0), 40, { speed: 4, up: 1, gravity: 1.2, life: 3.4, size: 0.4, spread: 4, air: true })
    yield* wait(chantTime('revo'))
    S.hush()
    ui({ lines: false })

    // ——— elle lance, la foule répond
    chant.say('call', false, true)
    cry = S.say('shout', 'J’ai deux passions !', { at: me.mouth, off: S.narrow ? [0, -0.42] : [-0.72, -0.1] })
    yield* wait(chantTime('call'))
    S.hush(cry)
    sing = 0
    const people = V(-2.2, 1.6, 0.6)
    chant.say('swim', true, true)
    cry = S.say('sfx', 'LA BAIGNADE !', { at: people, off: S.narrow ? [0.28, 0.4] : [0.2, -0.42], size: S.narrow ? 0.11 : 0.12, tilt: -6 })
    cam.shake(0.08)
    S.fx.spray('drop', V(0, 2, 2), 20, { speed: 3, up: 3, gravity: 4, life: 1.2, size: 0.26, spread: 3, air: true })
    yield* wait(chantTime('swim'))
    S.hush(cry)
    chant.say('revo', true, true)
    cry = S.say('sfx', 'LA RÉVOLUTION !', { at: people, off: S.narrow ? [0.28, 0.4] : [0.24, -0.42], size: S.narrow ? 0.1 : 0.13, tilt: 5 })
    cam.shake(0.14)
    ui({ lines: true })
    yield* wait(chantTime('revo'))
    S.hush(cry)

    // ——— le tableau : la loutre guidant la flaque
    sing = 1
    cam.cut(V(1.9, 0.8, 5.2), V(S.narrow ? 0.3 : -1.0, 3.0, -0.6), 42)
    cam.to(V(1.0, 0.8, 5.5), V(S.narrow ? 0.4 : -1.0, 3.1, -0.6), 42, 0.5)
    for (const [part, text] of [['call', 'J’ai deux passions !'], ['swim', 'La baignade !'], ['revo', 'La révolution !']] as const) {
      chant.say(part, part !== 'call', true)
      cry = S.say('shout', text, { at: me.mouth, off: S.narrow ? [0, 0.46] : [-0.78, 0.02] })
      S.fx.spray(part === 'swim' ? 'drop' : 'star', V(0.4, 3.0, 0.2), 10, { speed: 1.8, up: 1.8, gravity: 1.4, life: 1.4, size: 0.28, air: true })
      yield* wait(chantTime(part))
      S.hush(cry)
    }
    ui({ lines: false })

    // ——— chacun a deux passions
    sing = 0
    drum.visible = tuba.visible = horn.visible = false
    crew.forEach(o => o.actor.pose('victory', 12))
    frames()
    const loves = ['Les chapeaux, la révolution !', 'Le tricot, la révolution !', 'La sieste, la révolution !']
    for (let i = 0; i < 3; i++) {
      S.show(i)
      cineSound.slam()
      crew[i].gob.visible = true
      chant.say('revo', false, false)
      S.hush()
      S.say(S.narrow ? 'say' : 'shout', loves[i], { at: crew[i].mouth, off: [0.02, S.narrow ? -0.26 : -0.34], panel: i })
      yield* wait(1.5)
    }
    S.hush()
    home()
    crew.forEach(o => {
      o.gob.visible = false
      o.actor.pose('idle', 8)
    })

    // ——— au fait
    drum.visible = tuba.visible = horn.visible = true
    pep = 0
    wave = 0.4
    chant.stop()
    heron.pose('idle', 5)
    cam.cut(V(0.3, 0.9, 6.6), V(0.1, 1.3, 1.2), 34)
    cam.to(V(0.2, 0.9, 6.1), V(0.05, 1.3, 1.2), 34, 0.6)
    yield* over(0.6, k => { heron.root.rotation.z = Math.PI / 2 - ease.io(k) * 0.42 })
    yield* line('say', 'Vous avez une autorisation de manifester ?', { at: beak, off: S.narrow ? [0.1, -0.42] : [-0.3, -0.26] }, 0.3)
    cam.cut(V(0.2, 1.4, 10.0), V(0, 2.2, 0), 36)
    cam.to(V(0.2, 1.4, 9.8), V(0, 2.2, 0), 36, 0.5)
    const mute = S.say('sfx', '…', { at: V(0, 3.6, 0), off: [0, -0.1], size: 0.2, tilt: 0 })
    yield* wait(1.3)
    S.hush(mute)
    // le tambour répond
    scene.add(drum)
    const from = V(-2.3, 1.4, 2.0), to = V(-0.85, 1.35, 1.95)
    cousin.actor.pose('throw', 16)
    yield* over(0.4, k => {
      drum.position.lerpVectors(from, to, k)
      drum.position.y += Math.sin(k * Math.PI) * 1.1
      drum.rotation.set(k * 5, 0, k * 3)
    })
    heron.pose('hurt', 30)
    cineSound.slam()
    cam.shake(0.3)
    S.fx.burst(V(-0.9, 1.4, 2.4), 1.6)
    const bonk = S.say('sfx', 'BONK', { at: V(-0.8, 1.4, 2.0), off: [0.06, -0.22], size: 0.2, tilt: 9 })
    yield* over(0.28, k => {
      heron.root.rotation.z = Math.PI / 2 - 0.42 * (1 - ease.in(k))
      drum.position.set(-0.85 - k * 0.9, 1.35 * (1 - k) + 0.25 * k, 1.95 + k * 0.9)
    })
    S.fx.dust(V(-1.2, 0, 1.8), 10)
    S.fx.spray('star', V(-1.2, 0.9, 1.8), 7, { speed: 1.4, up: 1.8, gravity: 1.6, life: 1.4, size: 0.3 })
    yield* wait(0.7)
    S.hush(bonk)

    // ——— une dernière fois, tous ensemble
    chant.again()
    pep = wave = sing = 1
    horn.visible = false
    crew.forEach(o => {
      o.actor.pose('victory', 14)
      o.gob.visible = true
    })
    cam.cut(V(0.2, 1.0, 10.2), V(S.narrow ? 0 : -0.9, 2.45, 0), 38)
    cam.to(V(0.2, 0.9, 9.2), V(S.narrow ? 0 : -0.9, 2.5, 0), 38, 0.8)
    ui({ lines: true })
    S.fx.spray('paper', V(0, 5, 0), 50, { speed: 4.5, up: 1, gravity: 1.2, life: 3.4, size: 0.42, spread: 4, air: true })
    for (const [part, text] of [['swim', 'La baignade !'], ['revo', 'La révolution !']] as const) {
      chant.say(part, true, true)
      cam.shake(0.14)
      cry = S.say('shout', text, { at: me.mouth, off: S.narrow ? [0, -0.4] : [-0.7, -0.1] })
      yield* wait(chantTime(part))
      S.hush(cry)
    }
    chant.finale()
    yield* wait(1.1)
    ui({ lines: false })

    // ——— et lui
    pep = sing = 0
    wave = 0.4
    crew.forEach(o => { o.gob.visible = false })
    drum.position.set(-3.4, 0.36, 0.9)
    cam.cut(V(-0.6, 0.75, 5.6), V(-0.5, 0.75, 1.4), 35)
    cam.to(V(-0.7, 0.75, 4.9), V(-0.6, 0.75, 1.4), 35, 0.5)
    yield* wait(0.5)
    yield* line('say', 'Moi aussi, j’ai deux passions…', { at: beak, off: S.narrow ? [0.1, -0.4] : [0.22, -0.34] }, 0.2)
    yield* line('say', 'Les formulaires. La révolution.', { at: beak, off: S.narrow ? [0.1, -0.4] : [0.22, -0.34] }, 0.7)
  } finally {
    chant.stop()
    maps.forEach(m => m.dispose())
  }
}
