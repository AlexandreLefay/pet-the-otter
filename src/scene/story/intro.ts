import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { MOM_LOOK } from '../otter'
import { all, clamp01, ease, over, wait, type Script } from '../script'
import { CineCam, reading, type SayOptions, type Stage } from './cinema'
import { strips } from './pages'
import { funnelRadius, makeStorm } from './storm'
import { ASLEEP, makeFloater, makePaper, makePlateau, makeSea, makeStars, NIGHT, PAPER, SISTER_LOOK, type Floater } from './sets'

// ——— L'arrivée, en manga : deux sœurs dorment côte à côte, patte dans la patte ; une patte glisse ;
// un orage éclate, une tornade emporte l'une, qui devient une étoile. Au matin, l'autre est dans une flaque, avec un plan.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)

export function* intro(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S

  // ——— la nuit, en mer
  S.paper(NIGHT)
  S.light(0.35)
  ui({ dark: true, tone: true, card: '' })
  const stars = makeStars(scene)
  stars.show(1)
  const sea = makeSea(scene)
  const storm = makeStorm(kit, scene)
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ color: 0xe6e2da, fog: false }))
  moon.position.set(-12, 4.2, -44)
  moon.renderOrder = -3
  scene.add(moon)

  // côte à côte, têtes vers le large ; chacune existe endormie et réveillée
  const otter = (seed: number, look: typeof MOM_LOOK, x: number, lean: number) => {
    const asleep = makeFloater(kit, otters, seed, look, true)
    const awake = makeFloater(kit, otters, seed, { ...look, eyes: 'open' }, true)
    const g = new THREE.Group()
    g.position.x = x
    g.rotation.y = Math.PI / 2 + lean
    g.add(asleep.root, awake.root)
    awake.root.visible = false
    scene.add(g)
    const mouth = new THREE.Object3D()
    mouth.position.set(1.0, 0.75, 0)
    g.add(mouth)
    return {
      g, mouth,
      both: [asleep, awake] as Floater[],
      wake(on: boolean) {
        asleep.root.visible = !on
        awake.root.visible = on
      },
    }
  }
  const me = otter(7, ASLEEP, -0.47, -0.07), her = otter(41, SISTER_LOOK, 0.47, 0.07)

  // les vraies pattes : celle du milieu se déplie vers l'autre, jusqu'à se toucher
  const fold = new THREE.Quaternion(), reach = new THREE.Quaternion()
  /** k = 0 : repliée sur la poitrine ; 1 : tendue vers l'autre ; `drop` : elle retombe */
  const paw = (who: typeof me, i: number, k: number, drop = 0) => {
    const sd = i ? 1 : -1
    fold.setFromEuler(new THREE.Euler(sd * 0.9, 0, 1.25))
    reach.setFromUnitVectors(UP, V(0.1 - drop * 0.5, 0.25 - drop * 0.35, sd).normalize())
    who.both.forEach(o => { o.paws[i].quaternion.copy(fold).slerp(reach, k) })
  }
  let drop = 0
  const faceMe = V(1.2, 5, 5), faceHer = V(-1.2, 5, 5)
  const goMe = faceMe.clone(), goHer = faceHer.clone()
  let adrift = false
  S.every((t, dt) => {
    stars.tick(t)
    sea.tick(t)
    storm.tick(t, dt)
    faceMe.lerp(goMe, 1 - Math.exp(-dt * 6))
    faceHer.lerp(goHer, 1 - Math.exp(-dt * 6))
    me.both.forEach(o => { o.breathe(t); o.look(faceMe, 1) })
    her.both.forEach(o => { o.breathe(t); o.look(faceHer, 1) })
    const h = 0.025 + storm.swell * 0.1, w = 800 - storm.swell * 330
    me.g.position.y = Math.sin(t / w) * h
    me.g.rotation.z = Math.sin(t / w + 1) * storm.swell * 0.1
    if (!adrift) {
      her.g.position.y = Math.sin(t / w + 0.5) * h
      her.g.rotation.z = Math.sin(t / w + 1.4) * storm.swell * 0.1
    }
    paw(me, 1, 1, drop)
    paw(her, 0, 1, drop * 0.4)
  })
  /** Une bulle, le temps de la lire. */
  const line = function* (kind: 'say' | 'think', text: string, o: SayOptions, extra = 0): Script {
    const id = S.say(kind, text, o)
    cineSound.paper()
    yield* wait(reading(text) + extra)
    S.hush(id)
  }

  cam.cut(V(0, 2.6, 8.4), V(0, 2.1, -0.4), 36)
  cam.to(V(0, 2.5, 5.4), V(0, 0.95, -0.4), 36, 0.6)
  cineSound.sea()
  yield* wait(0.5)
  const told = 'Les loutres de mer dorment patte dans la patte, pour ne pas se perdre.'
  const box = S.say('box', told, { corner: 'tr' })
  yield* wait(reading(told) - 0.3)
  S.hush(box)

  // ——— elles se parlent, à moitié endormies
  cam.cut(V(0, 3.3, 2.3), V(0, 0.35, -0.5), 34)
  cam.to(V(0, 3.0, 2.0), V(0, 0.4, -0.55), 33, 0.4)
  her.wake(true)
  goHer.set(-3.4, 3, 2)
  yield* wait(0.45)
  yield* line('say', 'Tu me lâches pas, hein ?', { at: her.mouth, off: [0.4, -0.1] }, 0.2)
  goMe.set(3, 3.5, 2.4)
  yield* line('say', 'Jamais.', { at: me.mouth, off: [-0.36, -0.1] }, 0.4)
  her.wake(false)
  goMe.set(1.2, 5, 5)
  goHer.set(-1.2, 5, 5)
  const z1 = S.say('sfx', 'zzz', { at: me.mouth, off: [-0.2, -0.16], size: 0.1, tilt: -14 })
  yield* wait(0.5)
  const z2 = S.say('sfx', 'zzz', { at: her.mouth, off: [0.2, -0.18], size: 0.08, tilt: 10 })
  yield* wait(1.2)
  S.hush(z1)
  S.hush(z2)

  // ——— l'orage
  /** Un éclair : le papier s'allume, l'encre gronde. */
  const flash = function* (word: string, x: number, at: THREE.Vector3): Script {
    storm.strike(x, -24, 1.1)
    S.paper(0xb5b0a7)
    S.light(1.1)
    cineSound.thunder()
    cam.shake(0.12)
    const id = S.say('sfx', word, { at, off: [0, 0], size: 0.15, tilt: -7 })
    yield* wait(0.1)
    S.paper(NIGHT)
    S.light(0.35)
    yield* wait(0.09)
    S.light(0.9)
    yield* wait(0.07)
    S.light(0.35)
    storm.bolt.visible = false
    yield* wait(0.6)
    S.hush(id)
  }
  moon.visible = false
  cam.cut(V(0, 1.9, 7.2), V(0, 1.75, -1), 38)
  cam.to(V(0, 1.8, 6.2), V(0, 1.6, -1), 38, 0.5)
  yield* all(flash('KRAKOOM', 5.5, V(-1.6, 3.1, -1)), over(0.9, k => {
    storm.rain(k)
    storm.swell = k * 0.7
  }))
  her.wake(true)
  goHer.set(-3.4, 3, 2)
  yield* line('say', 'C’était quoi, ça ?', { at: her.mouth, off: [0.42, -0.16] }, 0)
  yield* line('say', 'Rien. Dors.', { at: me.mouth, off: [-0.4, -0.14] }, 0.1)

  // ——— la tornade, au fond, qui approche
  const eye = { x: 3.4, z: -24, k: 0 }
  cineSound.gale()
  cam.cut(V(-0.6, 1.5, 6.6), V(0.5, 2.0, -1), 40)
  cam.to(V(-0.5, 1.45, 6.2), V(0.6, 1.9, -1), 40, 0.8)
  goHer.set(4, 3, -8)
  const howl = S.say('sfx', 'VRROUUUU', { at: V(-2.3, 3.2, -1), size: 0.13, tilt: -9 })
  yield* over(1.9, k => {
    const q = ease.out(k)
    eye.z = -24 + q * 17
    eye.x = 3.4 - q * 0.9
    eye.k = Math.min(1, k * 2.5)
    storm.put(eye.x, eye.z, eye.k)
    storm.swell = 0.7 + k * 0.3
    if (k > 0.3) cam.shake(0.05 * k)
  })
  S.hush(howl)
  me.wake(true)
  goMe.set(3, 3, -6)
  ui({ lines: true })
  cineSound.slam()
  const grip = S.say('shout', 'Tiens bon !', { at: me.mouth, off: [-0.34, -0.2] })
  yield* wait(1.2)
  S.hush(grip)
  ui({ lines: false })

  // ——— une planche : les pattes qui glissent, celle qui tire, celle que la tornade prend
  const c1 = new CineCam(), c2 = new CineCam(), c3 = new CineCam()
  c1.cut(V(0, 1.75, 0.75), V(0, 0.5, -0.4), 34)
  c1.to(V(0, 1.6, 0.6), V(0, 0.5, -0.4), 32, 0.6)
  c2.cut(V(-0.6, 2.0, 0.6), V(-0.5, 0.5, -0.95), 34)
  c2.to(V(-0.6, 1.9, 0.45), V(-0.5, 0.5, -0.95), 32, 0.5)
  c3.cut(V(-0.2, 2.1, 4.2), V(1.2, 1.1, -1.6), 44)
  const rows = strips([1.15, 0.85, 1.1], S.narrow)
  S.page([{ poly: rows[0], cam: c1, from: [-0.5, 0] }, { poly: rows[1], cam: c2, from: [0, -0.7] }, { poly: rows[2], cam: c3, from: [0.5, 0] }])
  storm.front = -1.2
  goMe.set(3, 3, 1)
  goHer.set(-3, 3, 1)
  S.show(0)
  cineSound.slip()
  const rattle = (n: number) => [c1, c2, c3].forEach(c => c.shake(n))
  yield* over(0.5, () => rattle(0.02))
  S.say('sfx', 'GLISSE', { at: V(0, 0.5, -0.4), off: [0, 0.22], size: 0.12, tilt: 7, panel: 0 })
  yield* over(0.9, k => {
    drop = ease.io(k)
    her.g.position.x = 0.47 + ease.in(k) * 0.16
    rattle(0.03)
  })
  yield* wait(0.15)
  S.show(1)
  cineSound.paper()
  yield* wait(0.25)
  S.say('say', 'Non non non…', { at: me.mouth, off: [0.02, S.narrow ? 0.16 : -0.2], panel: 1 })
  yield* over(0.9, () => rattle(0.02))
  S.show(2)
  cineSound.rise()
  adrift = true
  S.say('sfx', 'FWIIP', { at: her.mouth, off: [0.02, -0.2], size: 0.12, tilt: -10, panel: 2 })
  const y0 = her.g.position.y
  yield* over(1.1, k => {
    const q = ease.in(k)
    her.g.position.set(0.63 + q * 0.9, y0 + q * 0.9, -q * 1.8)
    her.g.rotation.set(k * 0.3, Math.PI / 2 + 0.07 - k * 0.9, -k * 0.5)
    rattle(0.03)
  })

  // ——— elle est aspirée : elle tourne autour de la tornade, de plus en plus haut
  S.hush()
  S.page([])
  storm.front = 2.4
  const p0 = her.g.position.clone(), q0 = her.g.rotation.clone()
  cam.cut(V(-0.8, 1.5, 6.4), V(0.9, 2.1, -2), 42)
  cam.to(V(-0.7, 1.4, 6.6), V(1.1, 2.5, -2), 43, 1)
  goHer.set(-1, 0, 6)
  const spot = V(0, 0, 0)
  /** sa montée, de 0 à 1 */
  const rise = (k: number) => {
    const y = 1 + ease.in(k) * 6.6, a = 1.9 - k * 10.5, rad = funnelRadius(y) * 1.25 + 0.75
    spot.set(eye.x + storm.sway(y, S.clock) + Math.cos(a) * rad, y, eye.z + Math.sin(a) * rad)
    // d'abord happée, puis prise dans la spirale
    her.g.position.lerpVectors(p0, spot, ease.io(clamp01(k * 4.5)))
    her.g.rotation.set(q0.x + k * 5, q0.y - k * 9, q0.z + k * 3)
    her.g.scale.setScalar(1.2 - ease.in(k) * 0.55)
    if (Math.random() < 0.5) S.fx.spray('drop', V(eye.x, 0.2, eye.z), 1, { speed: 2.2, up: 2.4, gravity: 5, life: 0.7, size: 0.2, spread: 0.6 })
  }
  ui({ lines: true })
  const huh = S.say('shout', 'AAAAH !', { at: her.mouth, off: S.narrow ? [0.1, -0.5] : [0.36, -0.2] })
  yield* over(1.5, k => {
    rise(k * 0.4)
    cam.shake(0.05)
  })
  S.hush(huh)

  // gros plan : sa patte se tend dans le vide
  storm.front = -1.2
  faceMe.set(0.6, 4, 2)
  goMe.set(2.4, 5, 2)
  cam.cut(V(-0.15, 2.5, 1.25), V(-0.35, 0.5, -0.75), 36)
  cam.to(V(-0.2, 2.2, 0.95), V(-0.35, 0.5, -0.75), 36, 3)
  ui({ lines: true })
  cineSound.slam()
  cam.shake(0.16)
  const cry = S.say('shout', 'NON !', { at: me.mouth, off: [0.34, -0.2] })
  yield* over(0.4, k => {
    drop = 1 - k
    rise(0.4 + k * 0.08)
  })
  yield* wait(0.85)
  S.hush(cry)
  ui({ lines: false })

  // trop haut
  storm.front = 2.4
  cam.cut(V(-0.75, 1.35, 4.6), V(0.7, 2.9, -2), 48)
  cam.to(V(-0.75, 1.3, 5.2), V(1.3, 4.2, -3.5), 50, 1.2)
  goMe.set(2, 9, -5)
  yield* over(1.9, k => {
    rise(0.48 + k * 0.52)
    cam.shake(0.04)
  })
  her.g.visible = false
  yield* flash('BROUM', -3, V(-1.4, 4.6, -2))

  // ——— tout s'arrête. Le ciel s'ouvre : il y a une étoile de plus.
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xfaf9f6, fog: false }))
  const ray = star.clone()
  ray.rotation.z = Math.PI / 2
  ray.scale.set(0.2, 4.4, 1)
  star.add(ray)
  star.position.set(eye.x - 0.2, 7.4, -12)
  star.scale.set(0.001, 0.001, 0.001)
  scene.add(star)
  yield* over(1.3, k => {
    storm.put(eye.x, eye.z, 1 - ease.io(clamp01(k * 1.5)) * 0.999)
    storm.funnel.visible = k < 0.64
    storm.part(ease.io(k))
    storm.rain(1 - k)
    storm.swell = 1 - k
  })
  S.fx.spray('star', star.position.clone(), 7, { speed: 1.4, up: 0.8, gravity: 0.2, life: 1.2, size: 0.4, air: true })
  const ting = S.say('sfx', 'ting', { at: star.position.clone(), off: [0.16, -0.05], size: 0.12, tilt: -8 })
  cineSound.star()
  yield* over(0.4, k => { star.scale.set(0.62 * k + 0.001, 3.4 * ease.out(k) + 0.001, 0.6) })
  yield* over(1.5, k => { star.scale.set(0.62 + Math.sin(k * 14) * 0.12, 3.2 + Math.sin(k * 14) * 0.5, 0.6) })
  S.hush(ting)

  // ——— le matin
  S.clear()
  S.paper(PAPER)
  S.light(1)
  ui({ dark: false, tone: false })
  const land = makePlateau(kit, scene)
  const mom = makeFloater(kit, otters, 7, MOM_LOOK)
  mom.root.rotation.y = -0.5
  scene.add(mom.root)
  const lips = new THREE.Object3D()
  lips.position.set(0.1, 0.2, 0)
  mom.head.add(lips)
  const paper = makePaper()
  mom.chest.add(paper)
  paper.position.set(0.1, 0.3, 0.1)
  paper.rotation.set(-0.75, 0.15, -0.12)
  paper.visible = false
  let eyes = 0
  land.reeds.forEach(r => { r.visible = false })
  const target = V(-3, 8, 5), goal = target.clone()
  S.every(t => {
    land.tick(t)
    mom.breathe(t)
    mom.root.position.y = Math.sin(t / 900) * 0.03
    target.lerp(goal, 0.07)
    mom.look(target, eyes)
  })
  cam.cut(V(16, 13, 16), V(0.6, 0, 0.6), 34)
  cam.to(V(12.5, 9.6, 12.5), V(0.5, 0.1, 0.5), 32, 0.8)
  const morning = S.say('box', 'Le lendemain. Dans une flaque.', { corner: 'tl' })
  yield* wait(2.1)
  S.hush(morning)

  // ——— elle regarde le ciel
  cam.cut(V(1.9, 1.15, 4.3), V(0.7, 0.75, 0.5), 30)
  cam.to(V(1.7, 1.2, 3.8), V(0.75, 0.8, 0.4), 30, 0.6)
  yield* over(0.8, k => { eyes = ease.io(k) })
  cineSound.star()
  yield* line('think', 'Bouge pas. J’arrive.', { at: lips, off: [-0.42, -0.3] }, 0.3)

  // ——— le plan
  paper.visible = true
  goal.set(0.9, 0.2, 1.4)
  cineSound.paper()
  const flap = S.say('sfx', 'FRSH', { at: mom.chest, off: [-0.26, -0.12], size: 0.08, tilt: -10 })
  yield* over(0.45, k => paper.scale.setScalar(ease.out(k)))
  yield* wait(0.8)
  S.hush(flap)
  // elle te voit
  goal.set(1.7, 1.2, 3.8)
  yield* wait(0.25)
  ui({ lines: true })
  cineSound.slam()
  const oh = S.say('sfx', '!', { at: lips, off: [0.14, -0.2], size: 0.22, tilt: 10 })
  yield* wait(0.75)
  S.hush(oh)
  ui({ lines: false })
  cineSound.slip()
  const hop = S.say('sfx', 'HOP', { at: mom.chest, off: [-0.22, -0.1], size: 0.1, tilt: -12 })
  yield* all(
    over(0.5, k => {
      const q = ease.io(k)
      paper.position.set(0.1 - q * 0.05, 0.3 - q * 0.55, 0.1 + q * 0.4)
      paper.rotation.z = -0.12 - q * 0.8
      paper.scale.setScalar(1 - q * 0.4)
    }),
    over(0.5, k => { mom.paws[1].rotation.x = -0.9 + Math.sin(clamp01(k) * Math.PI) * 0.7 }),
  )
  paper.visible = false
  S.hush(hop)
  yield* line('say', 'Ce n’est rien.', { at: lips, off: [-0.32, -0.2] }, 0.2)
  yield* line('say', 'Caresse-moi, plutôt.', { at: lips, off: [0.3, -0.22] }, 0.2)
  ui({ card: 'title' })
  cineSound.slam()
  cam.to(V(2.2, 1.6, 5.2), V(0.6, 0.6, 0.4), 32, 1.5)
  yield* wait(2.3)
}
