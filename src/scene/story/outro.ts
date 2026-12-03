import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { makeHero } from '../battle/heroes'
import { makeHeron } from '../battle/heron'
import { lookFor, MOM_LOOK, type Look } from '../otter'
import { all, clamp01, ease, over, wait, type Script } from '../script'
import { CineCam, reading, type Stage } from './cinema'
import { bake } from '../bake'
import { makePebbles, makePlateau, makeRocket, makeShadow, makeStars, NIGHT, PAPER } from './sets'
import { strips } from './pages'
import { makeWorkshop } from './workshop'
import { tr } from '../../i18n'

// ——— La fin : le Percepteur s'en va, la maquette se dévoile, tout ce qu'on a acheté devient une fusée,
// la famille se tient la patte, et le papier noircit. Quelque chose ouvre les yeux.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function* outro(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S

  // ——— le Percepteur, sans sa veste
  S.paper(PAPER)
  S.light(1)
  ui({ dark: false, card: '' })
  const sand = new THREE.Group()
  kit.add(new THREE.CylinderGeometry(9, 9.3, 0.5, 80), kit.tone(0xefeae0), sand, [0, -0.25, 0])
  const jacket = new THREE.Group()
  // la veste, à plat : le dos, les manches, le col blanc, les boutons
  kit.add(new THREE.BoxGeometry(1.0, 0.12, 1.25), kit.tone(0x57534d), jacket, [0, 0.08, 0], [0.05, 0, 0.03])
  ;[-1, 1].forEach(sd => kit.add(new THREE.CapsuleGeometry(0.15, 0.7, 6, 12), kit.tone(0x57534d), jacket, [sd * 0.78, 0.12, -0.1], [Math.PI / 2 - 0.1, 0, sd * 0.75]))
  kit.add(new THREE.TorusGeometry(0.22, 0.07, 8, 20), kit.tone(0xfaf9f6), jacket, [0, 0.16, -0.58], [Math.PI / 2, 0, 0], [1.2, 0.8, 1])
  ;[-0.2, 0.1, 0.4].forEach(z => kit.add(new THREE.SphereGeometry(0.05, 10, 8), kit.black, jacket, [0.08, 0.15, z], null, null, false))
  jacket.rotation.y = 0.5
  jacket.position.set(-2.8, 0, 0.6)
  sand.add(jacket)
  for (let i = 0; i < 16; i++) kit.addPeb(i % 5, kit.stoneTones[i % 3], sand, [Math.cos(i * 2.4) * (2 + (i % 4)), 0.05, Math.sin(i * 2.4) * (1.5 + (i % 3)) - 1], [0, i, 0], [1.3, 0.6, 1.1])
  bake(kit, sand)
  scene.add(sand)
  const heron = makeHeron(kit)
  heron.form?.(2)
  heron.root.position.set(-1.6, 0, 0)
  heron.root.rotation.y = Math.PI / 2
  heron.pose('tired', 100)
  scene.add(heron.root)
  S.every((t, dt) => heron.tick(t, dt))
  cam.cut(V(-1.2, 1.4, 8.4), V(-0.8, 1.5, 0), 34)
  cam.to(V(0.8, 1.5, 8.6), V(0.4, 1.5, 0), 34, 0.8)
  // celle qui a gagné, au premier plan
  const hero = otters.makeSpectator(MOM_LOOK, 7)
  bake(kit, hero)
  hero.position.set(2.5, 0, 1.6)
  hero.rotation.y = -1.15
  scene.add(hero)
  const mark = (o: THREE.Object3D, y: number, z: number) => {
    const m = new THREE.Object3D()
    m.position.set(0, y, z)
    o.add(m)
    return m
  }
  const mouth = mark(hero, 1.05, 0.3), beak = mark(heron.root, 2.75, 0.6)
  yield* wait(0.5)
  let b = S.say('say', tr('Un milliard. Bon. Tu as gagné.'), { at: beak, off: [0.5, -0.1] })
  yield* wait(reading(tr('Un milliard. Bon. Tu as gagné.')) + 0.2)
  S.hush(b)
  heron.pose('run', 5)
  for (let i = 0; i < 4; i++) {
    cineSound.step()
    yield* over(0.36, k => { heron.root.position.x = -1.6 + (i + k) * 0.6 })
  }
  heron.pose('idle', 5)
  const keep = tr('Garde-les, tes galets. Ils ne sont pas pour moi.')
  b = S.say('say', keep, { at: beak, off: [0.62, -0.06] })
  yield* wait(reading(keep))
  S.hush(b)
  b = S.say('say', tr('Pour qui, alors ?'), { at: mouth, off: [0.12, -0.26] })
  yield* wait(1.5)
  // il se retourne, et lève le bec vers le ciel
  yield* over(0.5, k => { heron.root.rotation.y = Math.PI / 2 - ease.io(k) * 0.75 })
  S.hush()
  heron.pose('cast', 3)
  ui({ lines: true })
  b = S.say('dark', tr('Pour celle d’en haut.'), { at: beak, off: [0.66, -0.05] })
  S.fx.spray('star', V(2.4, 4.6, -2), 2, { speed: 0.1, up: 0, gravity: 0, life: 1.8, size: 0.55, spin: 1, spread: 0.02 })
  cineSound.star()
  yield* wait(2.4)
  S.hush(b)
  ui({ lines: false })

  // ——— retour à l'atelier : l'ingénieur, la grand-mère venue voir, et le drap qui cachait la maquette
  S.clear()
  const shop = makeWorkshop(kit, otters, scene)
  shop.cloth.visible = true
  shop.cloth.scale.set(0.86, 0.98, 0.86)
  shop.pebble.visible = false
  shop.pencil.visible = false
  shop.look(3, 1.6, 2)
  const team = ([['cousin', 3.05, 0.95, -1.75], ['grandmere', -1.75, 2.15, 1.9]] as const).map(([id, x, z, turn]) => {
    const actor = makeHero(kit, otters, id)
    actor.root.position.set(x, 0, z)
    actor.root.rotation.y = turn
    scene.add(actor.root)
    return { actor, mouth: mark(actor.root, id === 'cousin' ? 1.45 : 1.4, 0.2) }
  })
  const [engineer, granny] = team
  S.every((t, dt) => {
    shop.tick(t, dt)
    team.forEach(o => o.actor.tick(t, dt))
  })
  cam.cut(V(0.6, 2.4, 8.4), V(0.6, 1.4, 0.2), 33)
  cam.to(V(0.6, 2.3, 7.6), V(0.6, 1.4, 0.2), 33, 0.5)
  const place = S.say('box', tr('À l’atelier.'), { corner: 'tl' })
  yield* wait(0.9)
  S.hush(place)
  const speak = function* (kind: 'say' | 'shout', text: string, at: THREE.Object3D, off: [number, number], extra = 0): Script {
    const id = S.say(kind, text, { at, off })
    cineSound.paper()
    yield* wait(reading(text) + extra)
    S.hush(id)
  }
  shop.look(-1.7, 1.4, 3)
  yield* speak('say', tr('Et sous le drap ?'), granny.mouth, [-0.1, -0.24])
  shop.look(1.4, 1.6, 4)
  shop.state.hands = 1
  yield* speak('say', tr('Ce n’est rien.'), shop.mouth, [-0.34, -0.16], 0.2)
  // personne ne la croit
  shop.state.hands = 0
  cam.cut(V(1.7, 2.25, 6.1), V(1.5, 1.6, 0.4), 33)
  cam.to(V(1.7, 2.2, 5.7), V(1.5, 1.6, 0.4), 33, 0.5)
  // lui sait très bien ce qu'il y a dessous
  const hmm = S.say('sfx', '…', { at: engineer.mouth, off: [0.02, -0.3], size: 0.16, tilt: 0 })
  shop.look(3, 1.5, 1.5)
  yield* wait(1.1)
  S.hush(hmm)
  cineSound.slip()
  shop.state.bump = 0.16
  shop.bits.forEach(p => { p.g.visible = true })
  shop.look(1.4, 1.8, 2)
  const hop = S.say('sfx', tr('HOP'), { at: shop.model, off: [-0.16, -0.4], size: 0.12, tilt: -10 })
  yield* over(0.34, k => {
    const q = ease.out(k)
    shop.cloth.position.set(-q * 1.2, q * 2.4, 0)
    shop.cloth.rotation.z = q * 1.1
    shop.cloth.scale.set(0.86 + q * 0.5, 0.98 - q * 0.4, 0.86 + q * 0.5)
  })
  shop.cloth.visible = false
  S.hush(hop)
  cineSound.slam()
  ui({ lines: true })
  cam.shake(0.1)
  shop.state.hands = 1
  granny.actor.pose('hurt', 9)
  yield* speak('shout', tr('UNE FUSÉE ?!'), granny.mouth, [0.1, -0.34], 0.1)
  ui({ lines: false })
  engineer.actor.pose('charge', 6)
  yield* speak('say', tr('Probabilité de réussite : 4 %. Je l’arrondis à 5.'), engineer.mouth, [-0.1, -0.3], 0.1)
  shop.state.hands = 0
  shop.look(1, 1.9, 5)
  granny.actor.pose('idle', 6)
  yield* speak('say', tr('Il ne manque que les pièces.'), shop.mouth, [-0.38, -0.14], 0.1)

  // ——— une planche : elles étaient là depuis le début
  S.clear()
  const land = makePlateau(kit, scene)
  const rocket = makeRocket(kit, otters)
  rocket.set(0)
  scene.add(rocket.root)
  S.every(t => land.tick(t))
  const shots = [new CineCam(), new CineCam(), new CineCam()]
  const aim = (c: CineCam, at: THREE.Vector3, far: number) => {
    c.cut(at.clone().add(V(far, far * 0.42, far)), at, 30)
    c.to(at.clone().add(V(far * 0.82, far * 0.34, far * 0.82)), at, 30, 0.7)
  }
  const nose = V(-1.6, 2.5, -5), tower = V(4.4, 1.5, -2.6), wheels = V(-4.6, 0.75, 1)
  aim(shots[0], nose, 3.4)
  aim(shots[1], tower, 4.6)
  aim(shots[2], wheels, 2.9)
  const trio = strips([1, 1, 1], S.narrow)
  S.page(shots.map((c, i) => ({ poly: trio[i], cam: c, from: ([[-0.5, 0], [0, -0.7], [0.5, 0]] as [number, number][])[i] })))
  const names: [string, THREE.Vector3][] = [[tr('LE NEZ'), nose], [tr('LE CORPS'), tower], [tr('LES MOTEURS'), wheels]]
  for (let i = 0; i < 3; i++) {
    S.show(i)
    cineSound.clunk(i)
    yield* wait(0.3)
    S.say('sfx', names[i][0], { at: names[i][1], off: [0, i === 1 ? 0.3 : 0.24], size: S.narrow ? 0.085 : 0.075, tilt: [-6, 5, -5][i], panel: i })
    shots[i].shake(0.06)
    yield* wait(0.5)
  }
  yield* wait(0.9)
  S.hush()
  S.page([])
  cam.cut(V(15, 10.5, 15), V(0, 1, 0), 34)

  // ——— tout se soulève, et s'assemble
  cam.to(V(12, 6.6, 12), V(0, 1.6, 0), 34, 0.7)
  S.say('box', tr('Tout ce que tu as acheté…'), { corner: 'tl' })
  yield* wait(0.6)
  const order = [0, 2, 3, 4, 5, 6, 7, 8, 1].map(i => rocket.parts[i]).filter(Boolean)
  yield* all(...order.map((p, i) => (function* (): Script {
    yield* wait(i * 0.28)
    cineSound.lift(i)
    S.fx.dust(p.obj.position.clone(), 6)
    if (i === 4) S.say('box', tr('…servait à ça.'), { corner: 'br' })
    yield* over(1.15, k => rocket.place(p, ease.io(k), 2))
    rocket.place(p, 1)
    cineSound.clunk(i)
    cam.shake(0.1)
    const hit = S.say('sfx', [tr('HOP'), tr('CLAC'), tr('CLONK'), tr('TCHAC'), tr('PAF'), tr('TOC'), tr('CLAC'), tr('TOC'), tr('VLAM')][i], { at: p.to.clone(), off: [(i % 2 ? -1 : 1) * (0.2 + (i % 3) * 0.05), -0.12 + (i % 4) * 0.07], size: i === 8 ? 0.16 : 0.085, tilt: i % 2 ? 9 : -11 })
    S.fx.ring(V(0, 0, 0), 2.4, 0.4)
    S.fx.spray('puff', p.obj.position.clone(), 4, { speed: 1, up: 0.8, gravity: 0.4, life: 0.5, size: 0.3 })
    yield* wait(0.55)
    S.hush(hit)
  })()))
  rocket.pilot.visible = true
  S.hush()
  yield* wait(0.7)

  // ——— la famille, patte dans la patte, sur le tas de galets
  S.clear()
  S.paper(0xefece5)
  const fuel = makePebbles(kit, 150, 3.6)
  scene.add(fuel)
  const looks: Look[] = [{ ...lookFor(41), extra: 'none' }, MOM_LOOK, { ...lookFor(77), extra: 'scarf' }, { ...lookFor(29), extra: 'flower' }, lookFor(14)]
  const family = looks.map((look, i) => {
    const g = otters.makeSpectator(look, 7 + i * 13)
    bake(kit, g)
    g.position.set((i - 2) * 0.98, 0.1, 0.4 - Math.abs(i - 2) * 0.16)
    g.scale.setScalar(i === 4 ? 0.72 : 1)
    scene.add(g)
    return g
  })
  for (let i = 0; i < 4; i++) {
    const link = new THREE.Group()
    kit.add(new THREE.CapsuleGeometry(0.08, 0.4, 6, 12), kit.tone(0x75716a), link, [0, 0, 0], [0, 0, Math.PI / 2 + (i % 2 ? 0.16 : -0.16)])
    link.position.set((i - 1.5) * 0.98, 0.62, 0.5)
    scene.add(link)
  }
  S.every(t => family.forEach((g, i) => { g.position.y = 0.1 + Math.max(0, Math.sin(t / 420 + i * 0.5)) * 0.03; g.rotation.z = Math.sin(t / 900 + i) * 0.02 }))
  // deux cases : elle, puis toutes
  const solo = new CineCam(), crowd = new CineCam()
  solo.cut(V(-1.1, 1.15, 3.3), V(-0.95, 0.85, 0.3), 30)
  solo.to(V(-1.0, 1.15, 3.1), V(-0.95, 0.98, 0.3), 30, 0.6)
  const back = S.narrow ? 2.6 : 0
  crowd.cut(V(0.9, 1.2 + back * 0.15, 6.2 + back), V(0.1, 0.75, 0.3), 30)
  crowd.to(V(0.3, 1.2 + back * 0.15, 5.9 + back), V(0.2, 0.78, 0.3), 30, 0.5)
  const rows = strips([1, 1.7], S.narrow)
  S.page([{ poly: rows[0], cam: solo, from: [-0.5, 0] }, { poly: rows[1], cam: crowd, from: [0.6, 0] }])
  S.show(0)
  cineSound.paper()
  yield* wait(0.5)
  // petit écran : la bulle passe sous sa tête
  const low = S.narrow || window.innerHeight < 520
  S.say('say', tr('Cette fois, on ne se lâche pas.'), { at: mark(family[1], low ? 0.8 : 1.35, 0.2), off: low ? [0.12, 0.2] : [0.02, -0.16], panel: 0 })
  yield* wait(1.9)
  S.show(1)
  cineSound.paper()
  yield* wait(0.4)
  b = S.say('shout', tr('Jamais !'), { at: mark(family[2], 1.35, 0.2), off: [0.06, -0.14], panel: 1 })
  yield* wait(1.1)
  S.hush(b)
  S.say('say', tr('J’ai envie de faire pipi.'), { at: mark(family[4], 1.2, 0.2), off: [-0.16, 0.4], panel: 1 })
  cineSound.hum()
  for (let i = 0; i < 14; i++) {
    S.fx.spray('star', V((Math.random() - 0.5) * 5, 0.2, Math.random() * 2.2), 1, { speed: 0.2, up: 1.1, gravity: -0.5, life: 1.2, size: 0.26, spin: 2 })
    if (i > 6) {
      solo.shake(0.02 + i * 0.004)
      crowd.shake(0.02 + i * 0.004)
    }
    yield* wait(0.17)
  }

  // ——— décollage
  S.hush()
  S.page([])
  S.clear()
  S.paper(PAPER)
  const base = makePlateau(kit, scene)
  const ship = makeRocket(kit, otters)
  ship.set(1)
  scene.add(ship.root)
  const stars = makeStars(scene)
  S.every(t => { base.tick(t); stars.tick(t) })
  cam.cut(V(4.6, 0.7, 8.4), V(0, 2.2, 0), 42)
  cineSound.launch()
  ui({ lines: true })
  const roar = S.say('sfx', tr('BRRRRR'), { at: V(-1.2, 1.2, 0), off: [-0.22, 0], size: 0.15, tilt: -14 })
  const smoke = (n: number, y: number) => S.fx.spray('puff', V(0, y, 0), n, { speed: 3.4, up: 0.8, gravity: 0.3, life: 1.1, size: 0.8, spin: 1, spread: 0.6 })
  yield* over(1.1, k => { cam.shake(0.06 + k * 0.14); if (Math.random() < 0.7) smoke(2, 0.2); ship.root.position.x = (Math.random() - 0.5) * 0.04 * k })
  S.hush(roar)
  let woosh = S.say('sfx', tr('FWOOOOSH'), { at: V(1.2, 3.5, 0), off: [0.26, 0], size: 0.12, tilt: -78 })
  // le plateau tombe sous elle ; le papier noircit, l'encre devient blanche
  let h = 0
  yield* over(4.2, k => {
    const q = ease.in(k)
    h = q * 46
    base.root.position.y = -h
    ship.root.rotation.y = k * 1.2
    ship.root.position.y = Math.min(1, k * 2) * 1.2
    S.fx.spray('puff', V(0, 0.7 + ship.root.position.y, 0), 1, { speed: 0.7, up: -5, gravity: 2, life: 0.7, size: 0.7, spread: 0.3, air: true })
    cam.shake(0.1 * (1 - k))
    S.paper(k < 0.25 ? PAPER : NIGHT, k < 0.25 ? 1 : 0.045)
    S.light(1 - 0.55 * clamp01((k - 0.25) * 1.6))
    stars.show(clamp01((k - 0.4) * 2))
    if (k > 0.3) ui({ dark: true, lines: false })
    if (k > 0.45 && woosh) {
      S.hush(woosh)
      woosh = 0
    }
    cam.to(V(4.4 - k * 2, 1.6 + k * 1.2, 9.4 + k * 2), V(0, 3 - k * 0.4, 0), 42 - k * 4, 2)
  })
  yield* wait(0.5)

  // ——— dans le noir, une étoile s'ouvre. Puis l'autre.
  S.clear()
  S.paper(NIGHT)
  S.light(0.6)
  const sky = makeStars(scene, 320, true)
  sky.show(1)
  const far = makeRocket(kit, otters)
  far.set(1)
  far.root.scale.setScalar(0.5)
  far.root.rotation.z = -1.0
  scene.add(far.root)
  const shadow = makeShadow()
  shadow.root.position.set(1, 0.5, -30)
  scene.add(shadow.root)
  S.every(t => {
    sky.tick(t)
    far.root.position.set((cam.narrow ? -3.9 : -5.6) + (t / 1000 % 60) * 0.02, -1.7 + Math.sin(t / 700) * 0.08, 0)
    far.root.rotation.x = Math.sin(t / 1100) * 0.06
    if (Math.random() < 0.4) S.fx.spray('puff', far.root.position.clone().add(V(-0.1, 0.05, 0)), 1, { speed: 0.2, up: -0.1, gravity: 0, life: 0.6, size: 0.22, spread: 0.06, dir: V(-1.8, -0.5, 0), air: true })
  })
  cam.cut(V(0, 0.4, 13), V(0, 0.6, -6), 40)
  cam.to(V(0, 0.4, 11), V(0.2, 0.8, -6), 40, 0.5)
  yield* wait(0.5)
  b = S.say('say', tr('Elle est où ?'), { at: far.root, off: [0.2, -0.3] })
  yield* wait(1.7)
  S.hush(b)
  cineSound.star()
  yield* over(0.5, k => shadow.open(0, ease.out(k)))
  yield* wait(0.9)
  cineSound.growl()
  cam.shake(0.12)
  yield* over(0.28, k => shadow.open(1, ease.out(k)))
  yield* over(1.5, k => shadow.outline(ease.io(k) * 0.9))
  yield* wait(0.2)
  ui({ lines: true })
  b = S.say('dark', tr('Enfin.'), { at: V(1, -0.5, -22), off: [0.3, 0.12] })
  cineSound.growl()
  yield* wait(1.6)
  S.hush(b)
  ui({ lines: false, card: 'next' })
  cineSound.slam()
  yield* wait(1.2)
  // elle plisse les yeux
  yield* over(0.4, k => { shadow.open(0, 1 - k * 0.55); shadow.open(1, 1 - k * 0.55) })
  yield* wait(1.5)
  yield* over(0.25, k => { shadow.open(0, 0.45 * (1 - k)); shadow.open(1, 0.45 * (1 - k)); shadow.outline(0.9 * (1 - k)) })
  yield* wait(0.5)
  ui({ card: 'credits' })
  cineSound.hum()
  yield* wait(13)
}
