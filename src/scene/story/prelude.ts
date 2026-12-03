import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { bake } from '../bake'
import { makeHero } from '../battle/heroes'
import { imprintTexture, makeHeron } from '../battle/heron'
import { MOM_LOOK } from '../otter'
import { ease, over, wait, type Script } from '../script'
import { CineCam, reading, type SayOptions, type Stage } from './cinema'
import { strips } from './pages'
import { makeFloater, makePebbles, makePlateau, PAPER } from './sets'
import { locale, tr } from '../../i18n'

// ——— Avant le combat final : le milliard est là, une ombre passe, le Grand Percepteur atterrit. Il
// vient tout saisir pour que personne ne monte, sur ordre d'en haut. L'équipe dit non.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function* prelude(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S
  const line = function* (kind: 'say' | 'shout' | 'dark', text: string, o: SayOptions, extra = 0): Script {
    const id = S.say(kind, text, o)
    cineSound.paper()
    yield* wait(reading(text) + extra)
    S.hush(id)
  }
  const mark = (o: THREE.Object3D, y: number, z: number) => {
    const m = new THREE.Object3D()
    m.position.set(0, y, z)
    o.add(m)
    return m
  }

  // ——— le compte y est
  S.paper(PAPER)
  S.light(1)
  ui({ dark: false, card: '' })
  const land = makePlateau(kit, scene)
  const heap = makePebbles(kit, 170, 2.3)
  heap.position.set(2.2, 0, 5.2)
  scene.add(heap)
  const mom = makeFloater(kit, otters, 7, MOM_LOOK)
  mom.root.rotation.y = -0.5
  scene.add(mom.root)
  const target = V(2.2, 1, 6), goal = target.clone()
  S.every(t => {
    land.tick(t)
    mom.breathe(t)
    mom.root.position.y = Math.sin(t / 900) * 0.03
    target.lerp(goal, 0.07)
    mom.look(target, 1)
  })
  cam.cut(V(15, 11, 15), V(0.8, 0, 1.4), 34)
  cam.to(V(12.5, 8.8, 12.5), V(1.0, 0.2, 1.8), 32, 0.6)
  let count = S.say('box', (999_999_998).toLocaleString(locale) + '…', { corner: 'tl' })
  yield* wait(0.7)
  S.hush(count)
  count = S.say('box', (999_999_999).toLocaleString(locale) + '…', { corner: 'tl' })
  cineSound.clunk(0)
  yield* wait(0.7)
  S.hush(count)
  count = S.say('box', (1e9).toLocaleString(locale) + '.', { corner: 'tl' })
  S.say('sfx', tr('TING'), { at: V(2.2, 1.2, 5.2), off: [0.1, -0.14], size: 0.14, tilt: -8 })
  cineSound.star()
  S.fx.spray('star', V(2.2, 1.2, 5.2), 8, { speed: 1.6, up: 1.4, gravity: 0.6, life: 1.1, size: 0.4, air: true })
  yield* wait(1.0)
  S.hush()

  // ——— une ombre passe sur le plateau
  const shade = new THREE.Mesh(new THREE.ShapeGeometry((() => {
    const g = new THREE.Shape()
    g.moveTo(0, 2.1)
    g.quadraticCurveTo(0.3, 0.9, 0.5, 0.7)
    g.quadraticCurveTo(2.2, 1.3, 3.4, 0.2)
    g.quadraticCurveTo(1.8, 0.1, 0.5, -0.4)
    g.lineTo(0.35, -1.6)
    g.lineTo(-0.35, -1.6)
    g.lineTo(-0.5, -0.4)
    g.quadraticCurveTo(-1.8, 0.1, -3.4, 0.2)
    g.quadraticCurveTo(-2.2, 1.3, -0.5, 0.7)
    g.quadraticCurveTo(-0.3, 0.9, 0, 2.1)
    return g
  })(), 10), new THREE.MeshBasicMaterial({ color: 0x1b1a18, transparent: true, opacity: 0.55, depthWrite: false }))
  shade.rotation.set(-Math.PI / 2, 0, -0.9)
  shade.position.set(-9, 0.07, -6)
  scene.add(shade)
  goal.set(-4, 9, 2)
  const flap = S.say('sfx', tr('FLAP'), { at: V(-3, 2.2, -2), off: [0, 0], size: 0.11, tilt: -10 })
  cineSound.gale()
  yield* over(1.5, k => {
    shade.position.set(-9 + k * 17, 0.07, -6 + k * 13)
    shade.scale.set(1 + Math.sin(k * 20) * 0.12, 1, 1)
    if (k > 0.5) cam.shake(0.03)
  })
  S.hush(flap)

  // ——— il atterrit
  S.clear()
  const sand = new THREE.Group()
  kit.add(new THREE.CylinderGeometry(11, 11.4, 0.5, 80), kit.tone(0xefeae0), sand, [0, -0.25, 0])
  for (let i = 0; i < 18; i++) kit.addPeb(i % 5, kit.stoneTones[i % 3], sand, [Math.cos(i * 2.4) * (3 + (i % 4)), 0.05, Math.sin(i * 2.4) * (2 + (i % 3)) - 2], [0, i, 0], [1.3, 0.6, 1.1])
  bake(kit, sand)
  scene.add(sand)
  const treasure = makePebbles(kit, 150, 1.9)
  treasure.position.set(0.2, 0, -2.4)
  scene.add(treasure)
  const heron = makeHeron(kit)
  heron.root.position.set(-1.7, 9, 0)
  heron.root.rotation.y = 0.7
  heron.pose('fly', 100)
  scene.add(heron.root)
  const beak = mark(heron.root, 2.75, 0.6)
  const team = ([['mere', 1.7, 0.4, -1.1], ['cousin', 3.0, 0.2, -1.25]] as const).map(([id, x, z, turn]) => {
    const actor = makeHero(kit, otters, id)
    actor.root.position.set(x, 0, z)
    actor.root.rotation.y = turn
    actor.root.visible = false
    scene.add(actor.root)
    return { actor, mouth: mark(actor.root, id === 'cousin' ? 1.45 : 1.4, 0.2) }
  })
  const [me, engineer] = team
  S.every((t, dt) => {
    heron.tick(t, dt)
    team.forEach(o => o.actor.tick(t, dt))
  })
  cam.cut(V(0.6, 0.7, 6.2), V(-1.0, 2.6, 0), 42)
  cam.to(V(0.5, 0.7, 5.8), V(-1.2, 1.9, 0), 42, 2)
  yield* over(0.5, k => { heron.root.position.y = 9 * (1 - ease.in(k)) })
  heron.pose('idle', 9)
  cineSound.slam()
  cineSound.thunder()
  cam.shake(0.4)
  ui({ lines: true })
  S.fx.dust(heron.root.position.clone(), 14)
  const vlam = S.say('sfx', tr('VLAM'), { at: V(-1.7, 1, 0), off: [0.34, -0.06], size: 0.2, tilt: -10 })
  yield* wait(0.95)
  S.hush(vlam)
  ui({ lines: false })

  // ——— une planche : les pattes, le tampon, l'œil
  const shots = [new CineCam(), new CineCam(), new CineCam()]
  const frame = (c: CineCam, from: THREE.Vector3, to: THREE.Vector3, fov = 30) => {
    c.cut(from, to, fov)
    c.to(from.clone().lerp(to, 0.14), to, fov, 0.6)
  }
  frame(shots[0], V(0.1, 0.6, 2.6), V(-1.7, 0.55, 0))
  frame(shots[1], V(-1.4, 1.5, 3.4), V(-1.9, 1.35, 0.3))
  frame(shots[2], V(0.1, 2.75, 2.5), V(-1.55, 2.75, 0.25))
  S.page(strips([0.85, 1, 1.2], S.narrow).map((poly, i) => ({ poly, cam: shots[i], from: ([[-0.5, 0], [0, -0.7], [0.5, 0]] as [number, number][])[i] })))
  const beats: [string, THREE.Vector3][] = [[tr('CLAC'), V(-1.7, 0.4, 0)], [tr('TIC TIC'), V(-1.9, 1.3, 0.3)], ['…', V(-1.5, 2.9, 0.3)]]
  for (let i = 0; i < 3; i++) {
    S.show(i)
    cineSound.clunk(i)
    S.say('sfx', beats[i][0], { at: beats[i][1], off: [0, i === 2 ? -0.22 : S.narrow ? 0.1 : 0.24], size: i === 2 ? 0.15 : 0.085, tilt: i === 2 ? 0 : [-8, 7][i], panel: i })
    yield* wait(0.62)
  }
  yield* wait(0.35)
  S.hush()
  S.page([])

  // ——— face à face
  team.forEach(o => { o.actor.root.visible = true })
  team.forEach(o => o.actor.pose('idle', 100))
  cam.cut(V(0.9, 1.7, 8.4), V(0.7, 1.45, 0), 34)
  cam.to(V(0.8, 1.65, 7.6), V(0.7, 1.45, 0), 34, 0.4)
  yield* wait(0.3)
  yield* line('say', tr('Un milliard de galets. Déclarés : zéro.'), { at: beak, off: [0.5, -0.1] })
  yield* line('say', tr('C’est pour une fusée.'), { at: me.mouth, off: [0.1, -0.32] })
  heron.pose('tired', 4)
  yield* line('say', tr('Justement.'), { at: beak, off: [0.5, -0.06] }, 0.25)
  // il se redresse
  heron.pose('charge', 6)
  cam.cut(V(0.4, 1.0, 5.0), V(-1.4, 2.35, 0), 36)
  cam.to(V(0.3, 0.95, 4.6), V(-1.4, 2.4, 0), 36, 0.6)
  S.light(0.75)
  ui({ lines: true })
  cineSound.growl()
  yield* line('shout', tr('Personne ne monte !'), { at: beak, off: S.narrow ? [0.2, -0.5] : [0.74, 0.06] }, 0.1)
  ui({ lines: false })
  heron.pose('idle', 5)

  // ——— qui a décidé ça ?
  cam.cut(V(0.1, 1.35, 3.6), V(1.75, 1.3, 0.2), 32)
  cam.to(V(0.2, 1.35, 3.3), V(1.75, 1.3, 0.2), 32, 0.5)
  yield* line('say', tr('Qui a décidé ça ?'), { at: me.mouth, off: [-0.36, -0.22] })
  cam.cut(V(0.2, 0.9, 5.4), V(-1.3, 2.7, -0.2), 40)
  cam.to(V(0.2, 0.85, 5.1), V(-1.2, 2.9, -0.2), 40, 0.6)
  S.light(0.55)
  heron.pose('cast', 4)
  S.fx.spray('star', V(0.9, 4.6, -2), 2, { speed: 0.1, up: 0, gravity: 0, life: 1.9, size: 0.6, spin: 1, spread: 0.02, air: true })
  cineSound.star()
  yield* line('dark', tr('Ordre d’en haut.'), { at: beak, off: S.narrow ? [0.1, -0.5] : [0.56, 0.02] }, 0.5)
  S.light(1)

  // ——— saisi
  const mat = new THREE.MeshBasicMaterial({ map: imprintTexture(), transparent: true, depthWrite: false })
  const imprint = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), mat)
  imprint.rotation.x = -Math.PI / 2
  imprint.position.set(-0.4, 0.03, 1.6)
  imprint.visible = false
  scene.add(imprint)
  cam.cut(V(0.4, 3.6, 7.2), V(-0.5, 1.2, 0.5), 36)
  cam.to(V(0.3, 3.4, 6.6), V(-0.4, 1.0, 0.7), 36, 0.8)
  heron.pose('windup', 9)
  yield* wait(0.5)
  heron.pose('strike', 20)
  yield* wait(0.14)
  imprint.visible = true
  cineSound.slam()
  cam.shake(0.35)
  ui({ lines: true })
  S.fx.dust(V(-0.4, 0, 1.6), 10)
  const bam = S.say('sfx', tr('BAM'), { at: V(-0.4, 0.4, 1.6), off: [0.4, -0.1], size: 0.2, tilt: 9 })
  yield* wait(1.1)
  S.hush(bam)
  ui({ lines: false })
  heron.pose('ready', 6)

  // ——— une planche : l'ingénieur ne bouge pas, il sort sa clé
  const faces = [new CineCam(), new CineCam()]
  const crew = [engineer, engineer]
  const says = [tr('Votre ordre est mal rédigé.'), tr('Et j’ai déjà calculé la montée.')]
  const homes = [engineer.actor.root.position.clone(), engineer.actor.root.position.clone()]
  const spots = [V(-7, 0, 5), V(-7, 0, 5)]
  me.actor.root.visible = heron.root.visible = imprint.visible = false
  crew.forEach((o, i) => {
    const p = o.actor.root.position.copy(spots[i])
    frame(faces[i], V(p.x - 2.1, 1.45, p.z + 1.9), V(p.x, 1.35, p.z), 28)
    o.actor.pose('ready', 8)
  })
  // deux cases : de face, puis de plus près, la clé à la patte
  frame(faces[1], V(spots[1].x - 1.2, 1.5, spots[1].z + 1.3), V(spots[1].x, 1.4, spots[1].z), 26)
  S.page(strips([1.1, 1], S.narrow).map((poly, i) => ({ poly, cam: faces[i], from: ([[-0.5, 0], [0.5, 0]] as [number, number][])[i] })))
  for (let i = 0; i < 2; i++) {
    S.show(i)
    cineSound.clunk(i)
    if (i) engineer.actor.pose('charge', 8)
    yield* wait(0.24)
    S.say('say', says[i], { at: crew[i].mouth, off: [0.02, -0.28], panel: i })
    yield* wait(reading(says[i]))
  }
  yield* wait(0.3)
  S.hush()
  S.page([])
  crew.forEach((o, i) => o.actor.root.position.copy(homes[i]))
  me.actor.root.visible = heron.root.visible = imprint.visible = true

  // ——— et elle
  me.actor.pose('charge', 7)
  cam.cut(V(0.2, 1.1, 3.4), V(1.6, 1.25, 0.4), 34)
  cam.to(V(0.35, 1.1, 3.0), V(1.6, 1.28, 0.4), 34, 1)
  ui({ lines: true })
  cineSound.slam()
  cam.shake(0.1)
  yield* line('shout', tr('On monte.'), { at: me.mouth, off: [-0.3, -0.22] }, 0.5)
}
