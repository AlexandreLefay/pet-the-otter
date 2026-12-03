import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { MOM_LOOK } from '../otter'
import { all, clamp01, ease, over, wait, type Script } from '../script'
import { CineCam, reading, type SayOptions, type Stage } from './cinema'
import { strips } from './pages'
import { makeCoast, makeMoon } from './coast'
import { makeSea } from './sea'
import { makeStorm } from './storm'
import { funnelRadius } from './tornado'
import { makeWorkshop } from './workshop'
import { SHED_AT } from '../layout'
import { ASLEEP, makeFloater, makePlateau, makeStars, NIGHT, PAPER, SISTER_LOOK, type Floater } from './sets'
import { tr } from '../../i18n'

// ——— L'arrivée, en manga : deux sœurs dorment côte à côte, patte dans la patte ; une patte glisse ;
// un orage éclate, une tornade emporte l'une, qui devient une étoile. Au matin, l'autre est dans une flaque, et elle monte un atelier.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)

export function* intro(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S
  // en développement, `window.__cineFrom = 'atelier'` saute la mer et le matin
  if (import.meta.env.DEV && (window as { __cineFrom?: string }).__cineFrom === 'atelier') {
    S.paper(PAPER)
    S.light(1)
    ui({ dark: false, tone: false, card: '' })
    yield* atelier(S)
    return
  }

  // ——— la nuit, en mer
  S.paper(NIGHT)
  S.light(0.35)
  ui({ dark: true, tone: true, card: '' })
  const stars = makeStars(scene)
  stars.show(1)
  const sea = makeSea(scene)
  const storm = makeStorm(kit, scene, sea)
  // au loin, la côte et son phare
  const coast = makeCoast(scene)
  const moon = makeMoon()
  moon.position.set(-11.5, 5.7, -44)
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
    coast.tick(t)
    // sous l'orage, les nuages voilent la lune ; elle revient quand le ciel s'ouvre
    ;(moon.material as THREE.MeshBasicMaterial).opacity = 1 - 0.7 * storm.wet
    cineSound.weather({ sea: clamp01((sea.swell - 0.3) / 0.7), rain: storm.wet, twister: storm.twister })
    storm.tick(t)
    faceMe.lerp(goMe, 1 - Math.exp(-dt * 6))
    faceHer.lerp(goHer, 1 - Math.exp(-dt * 6))
    me.both.forEach(o => { o.breathe(t); o.look(faceMe, 1) })
    her.both.forEach(o => { o.breathe(t); o.look(faceHer, 1) })
    // elles suivent la houle : elles montent, descendent, et penchent avec la pente
    const y = sea.height(0, -0.2), lean = sea.tilt(0, -0.2)
    const ride = (g: THREE.Group, side: number) => {
      g.position.y = y + lean.x * g.position.x
      g.rotation.x = -Math.atan(lean.z) * 0.85
      g.rotation.z = -Math.atan(lean.x) * 0.6 + Math.sin(t / 900 + side) * 0.02
    }
    ride(me.g, 0)
    sea.body(0, me.g.position.x, -0.15)
    if (!adrift) ride(her.g, 0.5)
    sea.body(1, adrift ? 99 : her.g.position.x, -0.15)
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
  yield* wait(0.5)
  const told = tr('Les loutres de mer dorment patte dans la patte, pour ne pas se perdre.')
  const box = S.say('box', told, { corner: 'tr' })
  yield* wait(reading(told) - 0.3)
  S.hush(box)

  // ——— elles se parlent, à moitié endormies
  cam.cut(V(0, 3.3, 2.3), V(0, 0.35, -0.5), 34)
  cam.to(V(0, 3.0, 2.0), V(0, 0.4, -0.55), 33, 0.4)
  her.wake(true)
  goHer.set(-3.4, 3, 2)
  yield* wait(0.45)
  yield* line('say', tr('Tu me lâches pas, hein ?'), { at: her.mouth, off: [0.4, -0.1] }, 0.2)
  goMe.set(3, 3.5, 2.4)
  yield* line('say', tr('Jamais.'), { at: me.mouth, off: [-0.36, -0.1] }, 0.4)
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
  const flash = function* (word: string, x: number, at: THREE.Vector3, near: number): Script {
    storm.strike(x, -24, 1.1)
    S.paper(0xb5b0a7)
    S.light(1.1)
    sea.glow(1)
    coast.glow(1)
    cineSound.storm(near)
    cam.shake(0.12)
    const id = S.say('sfx', word, { at, off: [0, 0], size: 0.15, tilt: -7 })
    yield* wait(0.1)
    S.paper(NIGHT)
    S.light(0.35)
    sea.glow(0)
    coast.glow(0)
    yield* wait(0.09)
    S.light(0.9)
    sea.glow(0.6)
    coast.glow(0.6)
    yield* wait(0.07)
    S.light(0.35)
    sea.glow(0)
    coast.glow(0)
    storm.bolt.visible = false
    yield* wait(0.6)
    S.hush(id)
  }
  cam.cut(V(0, 1.9, 7.2), V(0, 1.75, -1), 38)
  cam.to(V(0, 1.8, 6.2), V(0, 1.6, -1), 38, 0.5)
  yield* all(flash(tr('KRAKOOM'), 5.5, V(-1.6, 3.1, -1), 0.55), over(0.9, k => {
    storm.rain(k)
    sea.swell = 0.3 + k * 0.4
  }))
  her.wake(true)
  goHer.set(-3.4, 3, 2)
  yield* line('say', tr('C’était quoi, ça ?'), { at: her.mouth, off: [0.42, -0.16] }, 0)
  yield* line('say', tr('Rien. Dors.'), { at: me.mouth, off: [-0.4, -0.14] }, 0.1)

  // ——— la tornade, au fond, qui approche
  const eye = { x: 3.4, z: -24, k: 0 }
  cam.cut(V(-0.6, 1.5, 6.6), V(0.5, 2.0, -1), 40)
  cam.to(V(-0.5, 1.45, 6.2), V(0.6, 1.9, -1), 40, 0.8)
  goHer.set(4, 3, -8)
  const howl = S.say('sfx', tr('VRROUUUU'), { at: V(-2.3, 3.2, -1), size: 0.13, tilt: -9 })
  yield* over(1.9, k => {
    const q = ease.out(k)
    eye.z = -24 + q * 17
    eye.x = 3.4 - q * 0.9
    eye.k = Math.min(1, k * 2.5)
    storm.put(eye.x, eye.z, eye.k)
    sea.swell = 0.7 + k * 0.3
    if (k > 0.3) cam.shake(0.05 * k)
  })
  S.hush(howl)
  me.wake(true)
  goMe.set(3, 3, -6)
  ui({ lines: true })
  cineSound.wave()
  const grip = S.say('shout', tr('Tiens bon !'), { at: me.mouth, off: [-0.34, -0.2] })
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
  S.say('sfx', tr('GLISSE'), { at: V(0, 0.5, -0.4), off: [0, 0.22], size: 0.12, tilt: 7, panel: 0 })
  yield* over(0.9, k => {
    drop = ease.io(k)
    her.g.position.x = 0.47 + ease.in(k) * 0.16
    rattle(0.03)
  })
  yield* wait(0.15)
  S.show(1)
  cineSound.paper()
  yield* wait(0.25)
  S.say('say', tr('Non non non…'), { at: me.mouth, off: [0.02, S.narrow ? 0.16 : -0.2], panel: 1 })
  yield* over(0.9, () => rattle(0.02))
  S.show(2)
  cineSound.gust()
  adrift = true
  S.say('sfx', tr('FWIIP'), { at: her.mouth, off: [0.02, -0.2], size: 0.12, tilt: -10, panel: 2 })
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
  const huh = S.say('shout', tr('AAAAH !'), { at: her.mouth, off: S.narrow ? [0.1, -0.5] : [0.36, -0.2] })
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
  cineSound.wave()
  cam.shake(0.16)
  const cry = S.say('shout', tr('NON !'), { at: me.mouth, off: [0.34, -0.2] })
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
  yield* flash(tr('BROUM'), -3, V(-1.4, 4.6, -2), 0.95)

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
    sea.swell = 1 - k * 0.75
  })
  S.fx.spray('star', star.position.clone(), 7, { speed: 1.4, up: 0.8, gravity: 0.2, life: 1.2, size: 0.4, air: true })
  const ting = S.say('sfx', tr('ting'), { at: star.position.clone(), off: [0.16, -0.05], size: 0.12, tilt: -8 })
  cineSound.star()
  yield* over(0.4, k => { star.scale.set(0.62 * k + 0.001, 3.4 * ease.out(k) + 0.001, 0.6) })
  yield* over(1.5, k => { star.scale.set(0.62 + Math.sin(k * 14) * 0.12, 3.2 + Math.sin(k * 14) * 0.5, 0.6) })
  S.hush(ting)

  // ——— le calme : elle reste seule sur la mer, la patte tendue vers le ciel ; on s'éloigne
  // d'elle, toute petite, puis la nuit se referme (fondu au noir) avant le matin
  me.wake(true)
  goMe.set(0.6, 9, -3)
  cam.cut(V(-0.25, 2.5, 2.4), V(-0.45, 0.45, -0.35), 34)
  cam.to(V(-0.4, 8.5, 11), V(-0.45, 0, -2.5), 42, 0.45)
  yield* over(1.6, k => { sea.swell = 0.25 + (1 - k) * 0.05 })
  const alone = S.say('box', tr('Elle a appelé sa sœur toute la nuit.'), { corner: 'tl' })
  yield* wait(2.2)
  yield* over(1.1, k => { ui({ fade: ease.io(k) }) })
  S.hush(alone)
  yield* wait(0.5)

  // ——— le matin : la nuit s'ouvre, comme des yeux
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
  const morning = S.say('box', tr('Le lendemain. Dans une flaque.'), { corner: 'tl' })
  yield* over(1.3, k => { ui({ fade: 1 - ease.io(k) }) })
  yield* wait(1.4)
  S.hush(morning)

  // ——— elle regarde le ciel
  cam.cut(V(1.9, 1.15, 4.3), V(0.7, 0.75, 0.5), 30)
  cam.to(V(1.7, 1.2, 3.8), V(0.75, 0.8, 0.4), 30, 0.6)
  yield* over(0.8, k => { eyes = ease.io(k) })
  cineSound.star()
  yield* line('think', tr('Bouge pas. J’arrive.'), { at: lips, off: [-0.42, -0.3] }, 0.3)

  // ——— au bord de la flaque, la vieille cabane de pêcheur
  const [hx, hz] = SHED_AT
  cam.cut(V(hx + 3.6, 2.3, hz + 7.4), V(hx + 0.1, 1.05, hz), 30)
  cam.to(V(hx + 3.0, 2.0, hz + 6.4), V(hx + 0.1, 1.1, hz), 30, 0.5)
  const shack = S.say('box', tr('Au bord de la flaque, il y avait une vieille cabane.'), { corner: 'tl' })
  yield* wait(1.5)
  for (let i = 0; i < 3; i++) {
    cineSound.clunk(i)
    cam.shake(0.03)
    const toc = S.say('sfx', tr('TOC'), { at: V(hx + 0.4 - i * 0.3, 1.5 + i * 0.25, hz + 0.6), off: [0, 0], size: 0.08 + i * 0.01, tilt: i % 2 ? 9 : -9 })
    yield* wait(0.32)
    S.hush(toc)
  }
  S.hush(shack)
  yield* atelier(S)
}

/** L'atelier, dans la cabane : elle cherche, elle trouve, et elle découvre le devis. */
export function* atelier(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S
  const line = function* (kind: 'say' | 'think', text: string, o: SayOptions, extra = 0): Script {
    const id = S.say(kind, text, o)
    cineSound.paper()
    yield* wait(reading(text) + extra)
    S.hush(id)
  }
  // ——— l'atelier : un bureau qui déborde, et elle au milieu
  S.clear()
  const shop = makeWorkshop(kit, otters, scene)
  const { study } = shop
  S.every((t, dt) => shop.tick(t, dt))
  shop.look(0.1, 1.2, 1)
  shop.state.busy = 1
  cam.cut(V(3.4, 3.7, 9.4), V(1.1, 2.0, -0.4), 40)
  cam.to(V(2.5, 3.2, 8.2), V(0.9, 1.9, -0.3), 40, 0.4)
  const thought = S.say('box', tr('Elle a réfléchi.'), { corner: 'tl' })
  cineSound.paper()
  yield* wait(0.85)
  // les jours passent, à la fenêtre
  study.night(true)
  yield* wait(0.24)
  study.night(false)
  yield* wait(0.24)
  study.night(true)
  const long = S.say('box', tr('…longtemps.'), { corner: 'br' })
  yield* wait(0.75)
  S.hush(thought)
  S.hush(long)

  // ——— une planche : par-dessus son épaule, vue du dessus, de tout près
  const view = (from: THREE.Vector3, to: THREE.Vector3, fov = 32, push = 0.12) => {
    const c = new CineCam()
    c.cut(from, to, fov)
    c.to(from.clone().lerp(to, push), to, fov, 0.6)
    return c
  }
  const slides = ([[-0.5, 0], [0, -0.7], [0.5, 0]] as [number, number][])
  const study1 = [view(V(1.75, 3.0, -0.75), V(0.2, 1.2, 0.72), 34), view(V(0.15, 5.2, 1.5), V(0.1, 1.1, 0.6), 34), view(V(-1.9, 1.75, 2.1), V(0.1, 2.0, 0.1), 30)]
  S.page(strips([1.1, 1, 1], S.narrow).map((poly, i) => ({ poly, cam: study1[i], from: slides[i] })))
  S.show(0)
  S.say('sfx', tr('GRAT GRAT'), { at: V(0.2, 1.2, 0.9), off: [0, 0.2], size: 0.075, tilt: -8, panel: 0 })
  cineSound.clunk(0)
  yield* wait(0.9)
  S.show(1)
  S.say('sfx', tr('FRRT'), { at: V(0.1, 1.1, 0.6), off: [0.08, 0.22], size: 0.085, tilt: 9, panel: 1 })
  cineSound.paper()
  yield* wait(0.8)
  S.show(2)
  shop.state.busy = 0.15
  shop.look(-2.4, 2.6, 1.4)
  S.say('say', tr('Hmm.'), { at: shop.mouth, off: [0.08, -0.26], panel: 2 })
  cineSound.clunk(1)
  yield* wait(1.0)
  S.hush()
  S.page([])

  // ——— première idée : la catapulte, à ras de table
  shop.state.busy = 0
  study.sheet.visible = false
  study.catapult.visible = true
  shop.look(0.3, 1.5, 1.2)
  cam.cut(V(-1.1, 1.5, 4.3), V(0.45, 1.75, 0.2), 34)
  cam.to(V(-0.9, 1.5, 4.0), V(0.5, 1.78, 0.2), 34, 0.5)
  yield* wait(0.5)
  cineSound.slip()
  const fling = S.say('sfx', tr('TCHAC'), { at: study.catapult, off: [-0.22, 0.02], size: 0.11, tilt: -10 })
  yield* over(0.22, k => study.aimCatapult(k * 0.3))
  S.hush(fling)
  // … droit dans le hublot
  shop.look(-0.75, 3.35, -2.3)
  cam.cut(V(0.9, 2.3, 1.6), V(-0.6, 3.2, -2.3), 36)
  yield* over(0.42, k => study.aimCatapult(0.3 + k * 0.39))
  const crash = S.say('sfx', tr('CLING'), { at: study.crack, off: [0.12, -0.12], size: 0.12, tilt: 8 })
  study.crack.visible = true
  cineSound.clunk(2)
  cam.shake(0.08)
  yield* over(0.4, k => study.aimCatapult(0.69 + k * 0.31))
  study.catapult.visible = false
  cam.cut(V(-0.9, 1.6, 3.4), V(0.2, 1.85, -0.4), 34)
  shop.look(0.2, 2.2, 4)
  yield* line('say', tr('Et pour freiner ?'), { at: shop.mouth, off: [-0.4, -0.12] }, -0.2)
  S.hush(crash)

  // ——— deuxième idée : les mouettes, vues d'en dessous
  study.gulls.visible = true
  shop.look(1.4, 3.0, 1.6)
  shop.state.hands = 1
  cam.cut(V(2.0, 1.3, 4.7), V(0.75, 2.15, 0.4), 36)
  cam.to(V(1.85, 1.3, 4.4), V(0.75, 2.2, 0.4), 36, 0.5)
  const flap = S.say('sfx', tr('FLAP FLAP'), { at: study.gulls, off: [0.34, -0.3], size: 0.085, tilt: 9 })
  yield* over(0.9, k => { study.gulls.position.y = 1.95 + ease.io(k) * 0.28 })
  S.hush(flap)
  yield* line('say', tr('Trop de mouettes.'), { at: shop.mouth, off: [-0.3, -0.16] }, -0.2)
  study.gulls.visible = false
  shop.state.hands = 0

  // ——— une planche : elle bricole
  shop.state.busy = 1
  shop.look(0.2, 1.2, 1)
  const study2 = [view(V(0.9, 1.62, 1.95), V(0.0, 1.26, 0.5), 30), view(V(3.1, 1.75, 0.9), V(0.1, 1.75, 0.35), 30), view(V(-0.1, 1.55, 3.1), V(0.1, 2.0, 0), 28)]
  S.page(strips([1, 1, 1], S.narrow).map((poly, i) => ({ poly, cam: study2[i], from: slides[2 - i] })))
  const craft: [string, THREE.Vector3, number][] = [[tr('TOC TOC'), V(0.05, 1.4, 0.6), -9], [tr('ZWIIIP'), V(0.2, 1.6, 0.5), 8], [tr('SPLOTCH'), V(0.1, 1.7, 0.4), -6]]
  for (let i = 0; i < 3; i++) {
    S.show(i)
    cineSound.clunk(i)
    if (i === 2) shop.look(-0.1, 1.9, 5)
    S.say('sfx', craft[i][0], { at: craft[i][1], off: [0, i === 1 ? -0.26 : 0.24], size: 0.085, tilt: craft[i][2], panel: i })
    yield* over(0.62, () => study2[i].shake(0.03))
  }
  yield* wait(0.35)
  S.hush()
  S.page([])

  // ——— le panneau : tout mène à l'étoile. Elle est de dos, et elle ne trouve pas.
  shop.state.busy = 0
  study.night(false)
  shop.look(3.1, 3.3, -2.2)
  cam.cut(V(-1.3, 2.35, 2.6), V(1.7, 2.5, -2.2), 36)
  cam.to(V(-0.9, 2.45, 2.2), V(2.1, 2.75, -2.2), 36, 0.8)
  const stuck = S.say('sfx', '…', { at: shop.mouth, off: [-0.06, -0.24], size: 0.15, tilt: 0 })
  yield* wait(1.1)
  S.hush(stuck)

  // ——— un rouleau de carton. Un cornet, sur le bord. Il tombe.
  const [tube, fins, cone] = shop.bits
  tube.g.visible = cone.g.visible = true
  cone.g.position.set(0.16, cone.y + 1.5, -0.1)
  cone.g.rotation.z = 0.5
  shop.look(1.4, 1.8, 1)
  cam.cut(V(2.9, 1.75, 3.0), V(0.9, 1.9, 0.5), 32)
  cam.to(V(2.75, 1.75, 2.8), V(0.95, 1.85, 0.5), 32, 0.5)
  yield* over(0.5, k => {
    const q = ease.in(k)
    cone.g.position.set(0.16 * (1 - q), cone.y + 1.5 * (1 - q), -0.1 * (1 - q))
    cone.g.rotation.z = 0.5 * (1 - q)
  })
  cineSound.clunk(0)
  cam.shake(0.05)
  const tock = S.say('sfx', tr('toc'), { at: shop.model, off: [0.16, -0.42], size: 0.1, tilt: -8 })
  yield* wait(0.75)
  S.hush(tock)
  // gros plan : elle comprend
  cam.cut(V(0.25, 2.2, 3.0), V(0.1, 2.05, 0), 30)
  cam.to(V(0.2, 2.15, 2.1), V(0.1, 2.05, 0), 30, 2.2)
  shop.look(0.6, 2.0, 4)
  const oh1 = S.say('sfx', '!', { at: shop.mouth, off: [0.26, -0.16], size: 0.22, tilt: 10 })
  yield* wait(0.75)
  S.hush(oh1)
  // et toute la pièce s'envole
  shop.sketches[2].visible = true
  cineSound.slam()
  ui({ lines: true })
  shop.state.hands = 1
  shop.state.bump = 0.3
  shop.look(0.4, 2.4, 6)
  cam.cut(V(0.4, 1.5, 6.0), V(0.4, 2.0, 0), 38)
  cam.to(V(0.4, 1.45, 5.4), V(0.4, 2.05, 0), 38, 1)
  cam.shake(0.14)
  const idea = S.say('shout', tr('UNE FUSÉE !'), { at: shop.mouth, off: [0.44, -0.2] })
  yield* over(1.5, k => study.storm(k))
  study.storm(0)
  S.hush(idea)
  ui({ lines: false })

  // ——— il ne manque que les ailerons
  shop.state.hands = 0
  shop.state.busy = 1
  shop.look(1.6, 1.4, 1.6)
  cam.cut(V(1.7, 2.0, 4.6), V(0.75, 1.6, 0.4), 32)
  cam.to(V(1.6, 1.95, 4.2), V(0.8, 1.6, 0.4), 32, 0.5)
  fins.g.visible = true
  yield* over(0.26, k => { fins.g.position.y = fins.y + (1 - ease.in(k)) * 0.5 })
  cineSound.clunk(1)
  cam.shake(0.06)
  S.fx.spray('puff', shop.model.position.clone().add(V(0, 0.3, 0.2)), 4, { speed: 0.7, up: 0.5, gravity: 1, life: 0.4, size: 0.16 })
  const done = S.say('sfx', tr('TADAM'), { at: shop.model, off: [0.2, -0.24], size: 0.12, tilt: -9 })
  yield* wait(0.85)
  S.hush(done)

  // ——— le devis
  shop.state.busy = 0
  shop.look(0.1, 1.2, 1.6)
  cam.cut(V(0.2, 2.0, 5.6), V(0.1, 1.2, 0.4), 34)
  cam.to(V(0.15, 1.8, 5.0), V(0.1, 1.15, 0.4), 34, 0.8)
  const price = S.say('say', tr('Ça va coûter combien ?'), { at: shop.mouth, off: [-0.42, -0.14] })
  yield* wait(reading(tr('Ça va coûter combien ?')))
  S.hush(price)
  cineSound.paper()
  const frr = S.say('sfx', tr('FRRRRRRT'), { at: V(0.1, 0.6, 1.6), off: [0.3, 0], size: 0.11, tilt: 12 })
  yield* over(0.9, k => {
    shop.unroll(ease.out(k))
    shop.look(0.1, 1.2 - k * 1.2, 1.6)
  })
  yield* wait(0.2)
  S.hush(frr)

  // deux cases : le papier, et sa tête
  const c4 = new CineCam(), c5 = new CineCam()
  c4.cut(V(0, 30.5, 4.2), V(0, 30.15, 0), 30)
  c4.to(V(0, 29.75, 3.4), V(0, 29.6, 0), 30, 0.7)
  c5.cut(V(0.1, 2.15, 2.9), V(0.1, 2.02, 0), 30)
  c5.to(V(0.1, 2.12, 1.9), V(0.1, 2.05, 0), 30, 0.7)
  const pair = strips(S.narrow ? [1.5, 1] : [1.1, 1], S.narrow)
  S.page([{ poly: pair[0], cam: c4, from: [-0.5, 0] }, { poly: pair[1], cam: c5, from: [0.6, 0] }])
  S.show(0)
  cineSound.paper()
  shop.look(0.1, 2.05, 6)
  yield* wait(1.7)
  S.show(1)
  cineSound.slam()
  S.say('sfx', '…', { at: shop.mouth, off: [0.16, -0.14], size: 0.2, tilt: 0, panel: 1 })
  yield* wait(1.4)
  S.hush()
  S.page([])

  // … et les économies
  shop.look(0.1, 1.2, 1.5)
  cam.cut(V(0.5, 2.0, 4.1), V(0.12, 1.62, 0.7), 34)
  cam.to(V(0.4, 1.9, 3.8), V(0.12, 1.62, 0.7), 33, 0.6)
  yield* wait(0.35)
  const ploc = S.say('sfx', 'ploc', { at: shop.pebble, off: [0.16, -0.03], size: 0.085, tilt: 8 })
  cineSound.clunk(0)
  shop.state.bump = 0.03
  yield* wait(0.55)
  S.hush(ploc)
  yield* line('say', tr('J’en ai un.'), { at: shop.mouth, off: [-0.42, -0.1] }, 0.35)

  // ——— elle te voit
  shop.look(0.4, 1.9, 5)
  cam.cut(V(0.5, 2.3, 5.2), V(0.35, 1.6, 0.4), 34)
  cam.to(V(0.5, 2.25, 4.9), V(0.35, 1.62, 0.4), 34, 0.6)
  yield* wait(0.2)
  ui({ lines: true })
  cineSound.slam()
  shop.state.bump = 0.2
  const oh = S.say('sfx', '!', { at: shop.mouth, off: [0.2, -0.16], size: 0.22, tilt: 10 })
  yield* wait(0.7)
  S.hush(oh)
  ui({ lines: false })
  cineSound.slip()
  const hop = S.say('sfx', tr('HOP'), { at: shop.model, off: [0.14, -0.3], size: 0.11, tilt: -10 })
  shop.cloth.visible = true
  shop.state.hands = 1
  yield* over(0.28, k => {
    shop.cloth.position.y = (1 - ease.in(k)) * 1.1
    shop.cloth.scale.set(0.86 + (1 - k) * 0.4, 0.98, 0.86 + (1 - k) * 0.4)
  })
  shop.bits.forEach(b => { b.g.visible = false })
  shop.sketches[2].visible = false
  shop.unroll(0)
  S.fx.dust(shop.model.position.clone(), 5)
  shop.state.hands = 0
  yield* wait(0.3)
  S.hush(hop)
  yield* line('say', tr('Ce n’est rien !'), { at: shop.mouth, off: [-0.38, -0.12] }, 0.1)
  yield* line('say', tr('Dis… tu n’aurais pas un milliard de galets ?'), { at: shop.mouth, off: [-0.44, -0.08] }, 0.2)
  yield* line('say', tr('Caresse-moi. Ça aide.'), { at: shop.mouth, off: [-0.4, -0.12] }, 0.25)
  ui({ card: 'title' })
  cineSound.slam()
  cam.to(V(0.5, 2.6, 6.4), V(0.2, 1.5, 0.2), 34, 1.5)
  yield* wait(2.3)
}
