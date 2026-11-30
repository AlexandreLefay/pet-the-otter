import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { MOM_LOOK } from '../otter'
import { all, clamp01, ease, over, wait, type Script } from '../script'
import type { Stage } from './cinema'
import { ASLEEP, makeFloater, makePaper, makePlateau, makeSea, makeStars, NIGHT, PAPER, rim, SISTER_LOOK, type Floater } from './sets'

// ——— L'arrivée (12 s) : deux sœurs dorment patte dans la patte ; une patte glisse ; au matin il n'en
// reste qu'une, dans une flaque. Elle regarde le ciel, cache un papier, et le jeu commence.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function* intro(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S

  // ——— la nuit, en mer
  S.paper(NIGHT)
  S.light(0.35)
  ui({ dark: true, caption: '', card: '' })
  const stars = makeStars(scene)
  stars.show(1)
  const sea = makeSea(scene)
  const me = makeFloater(kit, otters, 7, ASLEEP, true)
  const her = makeFloater(kit, otters, 41, SISTER_LOOK, true)
  // tête contre tête, presque
  me.root.position.set(-1.45, 0, 0)
  her.root.position.set(1.45, 0, 0)
  her.root.rotation.y = Math.PI
  const pair: Floater[] = [me, her]
  // elles dorment tournées vers nous, un peu vers le ciel
  const face = V(1.2, 5, 9), up = V(-1.2, 5, 9)
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ color: 0xe6e2da, fog: false }))
  moon.position.set(-9, 11, -44)
  scene.add(moon)
  pair.forEach(o => scene.add(o.root))
  // les pattes qui se tiennent : deux bras tendus vers le milieu
  const arm = (color: number, from: THREE.Vector3) => {
    const g = new THREE.Group()
    kit.add(new THREE.CapsuleGeometry(0.085, 0.5, 6, 12), kit.tone(color), g, [0, 0, 0.29], [Math.PI / 2, 0, 0])
    kit.add(new THREE.SphereGeometry(0.115, 14, 10), kit.tone(color), g, [0, 0, 0.6])
    rim(kit, g)
    g.position.copy(from)
    scene.add(g)
    return g
  }
  const mine = arm(MOM_LOOK.paw, V(-0.72, 0.34, 0.5)), hers = arm(SISTER_LOOK.paw, V(0.72, 0.34, 0.5))
  const hold = V(0, 0.42, 0.62)
  mine.lookAt(hold)
  hers.lookAt(hold)
  S.every((t, dt) => {
    stars.tick(t)
    sea.tick(t)
    pair.forEach(o => { o.breathe(t); o.look(o === me ? face : up, 1) })
    me.root.position.y = Math.sin(t / 800) * 0.03
    if (her.root.position.y < 0.2) her.root.position.y = Math.sin(t / 800 + 0.6) * 0.03
    void dt
  })
  cam.cut(V(0, 2.2, 11.5), V(0, 1.9, 0), 36)
  cam.to(V(0, 1.7, 6), V(0, 0.8, 0), 33, 0.8)
  cineSound.sea()
  yield* wait(1.1)
  ui({ caption: 'Elles se tenaient la patte, pour ne pas se perdre.' })
  yield* wait(2.4)

  // ——— la patte glisse
  cam.to(V(0.1, 1.1, 2.6), V(0, 0.42, 0.5), 27, 2.6)
  yield* wait(0.75)
  cineSound.slip()
  yield* over(0.7, k => {
    const q = ease.io(k)
    mine.lookAt(hold.x - q * 0.12, hold.y - q * 0.2, hold.z + q * 0.1)
    hers.lookAt(hold.x + q * 0.2, hold.y + q * 0.1, hold.z)
    hers.position.x = 0.72 + q * 0.28
  })
  ui({ caption: '' })
  S.fx.spray('drop', hold, 8, { speed: 1, up: 1.6, gravity: 5, life: 0.7, size: 0.14 })
  // … et elle dérive, vers le haut
  const p0 = her.root.position.clone(), a0 = hers.position.clone()
  cineSound.rise()
  cam.to(V(-1.6, 1.6, 7.4), V(0.9, 2.2, 0), 38, 1.2)
  yield* over(2.1, k => {
    const q = ease.in(k)
    her.root.position.set(p0.x + q * 2.2, p0.y + 0.21 + q * 11, p0.z - q * 7)
    her.root.rotation.set(q * 1.1, Math.PI + q * 1.4, q * 0.7)
    her.root.scale.setScalar(1 - q * 0.72)
    hers.position.copy(a0).addScaledVector(her.root.position.clone().sub(p0), 1)
    hers.visible = k < 0.12
    if (Math.random() < 0.25) S.fx.spray('star', her.root.position.clone(), 1, { speed: 0.4, up: -0.3, gravity: 0.6, life: 1, size: 0.16 })
    if (k > 0.35) cam.to(V(-1.2, 1.4, 7.4), V(1.6, 3.4 + q * 3.2, -2), 40, 1.5)
  })
  // elle n'est plus qu'une étoile
  her.root.visible = false
  S.fx.spray('star', her.root.position.clone(), 9, { speed: 1.6, up: 1.2, gravity: 0.4, life: 1.1, size: 0.4 })
  cineSound.star()
  yield* wait(0.9)

  // ——— le matin
  S.clear()
  S.paper(PAPER)
  S.light(1)
  ui({ dark: false, caption: 'Au matin, il n’en restait qu’une. Dans une flaque.' })
  const land = makePlateau(kit, scene)
  const otter = makeFloater(kit, otters, 7, MOM_LOOK)
  otter.root.rotation.y = -0.5
  scene.add(otter.root)
  const paper = makePaper()
  otter.chest.add(paper)
  paper.position.set(0.25, 0.1, 0.02)
  paper.rotation.set(-Math.PI / 2, 0, -Math.PI / 2)
  paper.visible = false
  let eyes = 0
  land.reeds.forEach(r => { r.visible = false })
  const target = V(-3, 8, 5), goal = target.clone()
  S.every(t => {
    land.tick(t)
    otter.breathe(t)
    otter.root.position.y = Math.sin(t / 900) * 0.03
    target.lerp(goal, 0.07)
    otter.look(target, eyes)
  })
  cam.cut(V(16, 13, 16), V(0.6, 0, 0.6), 34)
  cam.to(V(12.5, 9.6, 12.5), V(0.5, 0.1, 0.5), 32, 0.8)
  yield* wait(2.5)

  // ——— elle regarde le ciel, une seconde de trop
  ui({ caption: '' })
  cam.cut(V(1.9, 1.15, 4.3), V(0.7, 0.75, 0.5), 30)
  cam.to(V(1.7, 1.2, 3.8), V(0.75, 0.8, 0.4), 30, 0.6)
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x1b1a18, fog: false }))
  spark.visible = false
  scene.add(spark)
  yield* over(0.9, k => { eyes = ease.io(k) })
  cineSound.star()
  S.fx.spray('star', V(2.6, 2.6, -1.4), 2, { speed: 0.1, up: 0, gravity: 0, life: 1.3, size: 0.5, spin: 1, spread: 0.02 })
  yield* wait(1.1)

  // ——— le papier
  paper.visible = true
  goal.set(0.9, 0.2, 1.4)
  yield* over(0.45, k => paper.scale.setScalar(ease.out(k)))
  yield* wait(0.7)
  // elle te voit : hop, sous le bras
  goal.set(1.7, 1.2, 3.8)
  cineSound.slip()
  yield* all(
    over(0.5, k => {
      const q = ease.io(k)
      paper.position.set(0.25 - q * 0.12, 0.1 - q * 0.36, 0.02 + q * 0.46)
      paper.rotation.x = -Math.PI / 2 + q * 1.25
      paper.scale.setScalar(1 - q * 0.35)
    }),
    over(0.5, k => { otter.paws[1].rotation.x = -0.9 + Math.sin(clamp01(k) * Math.PI) * 0.7 }),
  )
  paper.visible = false
  ui({ caption: '« Ce n’est rien. »' })
  yield* wait(1.5)
  ui({ caption: '', card: 'title' })
  cineSound.slam()
  cam.to(V(2.2, 1.6, 5.2), V(0.6, 0.6, 0.4), 32, 1.5)
  yield* wait(2.3)
}
