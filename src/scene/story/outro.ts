import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { makeHeron } from '../battle/heron'
import { lookFor, MOM_LOOK, type Look } from '../otter'
import { all, clamp01, ease, over, wait, type Script } from '../script'
import type { Stage } from './cinema'
import { bake } from '../bake'
import { makePebbles, makePlateau, makeRocket, makeShadow, makeStars, NIGHT, PAPER } from './sets'

// ——— La fin : le Percepteur s'en va, le plan se déplie, tout ce qu'on a acheté devient une fusée,
// la famille se tient la patte, et le papier noircit. Quelque chose ouvre les yeux.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function* outro(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S

  // ——— le Percepteur, sans sa veste
  S.paper(PAPER)
  S.light(1)
  ui({ dark: false, caption: '', card: '' })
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
  yield* wait(0.8)
  heron.pose('run', 5)
  for (let i = 0; i < 4; i++) {
    cineSound.step()
    yield* over(0.36, k => { heron.root.position.x = -1.6 + (i + k) * 0.6 })
  }
  heron.pose('idle', 5)
  yield* wait(0.35)
  // il se retourne, et lève le bec vers le ciel
  yield* over(0.5, k => { heron.root.rotation.y = Math.PI / 2 - ease.io(k) * 0.75 })
  ui({ caption: '« Ce n’est pas pour moi que je collecte. »' })
  heron.pose('cast', 3)
  S.fx.spray('star', V(2.4, 4.6, -2), 2, { speed: 0.1, up: 0, gravity: 0, life: 1.8, size: 0.55, spin: 1, spread: 0.02 })
  cineSound.star()
  yield* wait(2.6)
  ui({ caption: '' })

  // ——— le plan, enfin entier (dessiné par-dessus, cf. Cinema.tsx)
  ui({ card: 'plan' })
  cineSound.paper()
  yield* wait(0.4)
  S.clear()
  const land = makePlateau(kit, scene)
  const rocket = makeRocket(kit, otters)
  rocket.set(0)
  scene.add(rocket.root)
  S.every(t => land.tick(t))
  cam.cut(V(15, 10.5, 15), V(0, 1, 0), 34)
  yield* wait(3.7)
  ui({ card: '' })

  // ——— tout se soulève, et s'assemble
  cam.to(V(12, 6.6, 12), V(0, 1.6, 0), 34, 0.7)
  ui({ caption: 'Tout ce que tu as acheté servait à ça.' })
  yield* wait(0.6)
  const order = [0, 2, 3, 4, 5, 6, 7, 8, 1].map(i => rocket.parts[i]).filter(Boolean)
  yield* all(...order.map((p, i) => (function* (): Script {
    yield* wait(i * 0.28)
    cineSound.lift(i)
    S.fx.dust(p.obj.position.clone(), 6)
    yield* over(1.15, k => rocket.place(p, ease.io(k), 2))
    rocket.place(p, 1)
    cineSound.clunk(i)
    cam.shake(0.1)
    S.fx.ring(V(0, 0, 0), 2.4, 0.4)
    S.fx.spray('puff', p.obj.position.clone(), 4, { speed: 1, up: 0.8, gravity: 0.4, life: 0.5, size: 0.3 })
  })()))
  rocket.pilot.visible = true
  ui({ caption: '' })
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
  cam.cut(V(-2.4, 1.2, 4.2), V(-1.4, 0.8, 0.3), 32)
  cam.to(V(1.2, 1.25, 5.6), V(0.1, 0.75, 0.3), 32, 0.75)
  yield* wait(0.8)
  ui({ caption: '« Cette fois, on ne lâche pas. »' })
  cineSound.hum()
  for (let i = 0; i < 14; i++) {
    S.fx.spray('star', V((Math.random() - 0.5) * 5, 0.2, Math.random() * 2.2), 1, { speed: 0.2, up: 1.1, gravity: -0.5, life: 1.2, size: 0.26, spin: 2 })
    if (i > 6) cam.shake(0.02 + i * 0.004)
    yield* wait(0.17)
  }
  ui({ caption: '' })

  // ——— décollage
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
  const smoke = (n: number, y: number) => S.fx.spray('puff', V(0, y, 0), n, { speed: 3.4, up: 0.8, gravity: 0.3, life: 1.1, size: 0.8, spin: 1, spread: 0.6 })
  yield* over(1.1, k => { cam.shake(0.06 + k * 0.14); if (Math.random() < 0.7) smoke(2, 0.2); ship.root.position.x = (Math.random() - 0.5) * 0.04 * k })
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
    if (k > 0.3) ui({ dark: true })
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
  yield* wait(1.7)
  cineSound.star()
  yield* over(0.5, k => shadow.open(0, ease.out(k)))
  yield* wait(0.9)
  cineSound.growl()
  cam.shake(0.12)
  yield* over(0.28, k => shadow.open(1, ease.out(k)))
  yield* over(1.5, k => shadow.outline(ease.io(k) * 0.9))
  ui({ card: 'next' })
  cineSound.slam()
  yield* wait(1.4)
  // elle plisse les yeux
  yield* over(0.4, k => { shadow.open(0, 1 - k * 0.55); shadow.open(1, 1 - k * 0.55) })
  yield* wait(1.5)
  yield* over(0.25, k => { shadow.open(0, 0.45 * (1 - k)); shadow.open(1, 0.45 * (1 - k)); shadow.outline(0.9 * (1 - k)) })
  yield* wait(0.5)
  ui({ card: 'credits' })
  cineSound.hum()
  yield* wait(13)
}
