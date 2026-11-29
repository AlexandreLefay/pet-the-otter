import * as THREE from 'three'
import { TIDE_CROSS_MS, TIDE_MS, TIDE_OUT_MS, TIDE_START_MS } from '../game/tideTiming'
import type { CameraRig } from './camera'
import type { Kit } from './kit'
import { SLAB } from './layout'
import type { OtterRig } from './otter'
import type { Prop } from './props/types'

// ——— La grande marée : une vague posée sur le plateau, exactement de sa largeur. Elle entre par
// le bord droit, traverse jusqu'au bord gauche et tombe dans le vide, en emportant tout : achats
// et décor. On voit son profil sur la tranche, comme une part de gâteau. Une seule loutre reste :
// la mère passe par-dessus en flottant. Puis le décor repousse.
//
// Repère de la vague : elle avance vers +z (la gauche de l'écran), sa largeur suit x, et le côté
// +x est celui qu'on voit. Elle est construite pour un plateau de taille 1, puis mise à l'échelle
// de la mare (G). Deux plans de coupe l'arrêtent net aux bords d'entrée et de sortie.
// Elle vit : la crête ondule et s'enroule (DEFORM, dans le shader et en JS pour l'écume), les
// traits d'encre courent sur l'eau, l'écume bouillonne et des embruns sautent de la lèvre.

const HALF = SLAB / 2
/** hauteur de la crête (au-dessus de l'avion, qui vole à 5,4), et épaisseur de la vague */
const CREST = 6.8, LENGTH = 9.5
/** jusqu'où la lèvre de la crête dépasse le front */
const LIP = 1.5
const X_STEPS = 28

/** Hauteur du dos de la vague (0 à 1) à la distance `rel` du front. */
const back = (rel: number) => {
  if (rel <= -LENGTH || rel > LIP) return 0
  if (rel > 0) return 1 - 0.28 * (rel / LIP) ** 2
  const k = 1 + rel / LENGTH // 0 à la traîne, 1 à la crête
  return 0.1 * Math.min(1, k * 6) + 0.9 * k ** 2.6
}
/** Profil fermé (z, y de 0 à 1) : le dos, la lèvre qui s'enroule, le creux, le pied. */
const PROFILE: [number, number][] = (() => {
  const s = new THREE.Shape()
  s.moveTo(-LENGTH, 0)
  for (let k = 1; k <= 30; k++) { const r = -LENGTH + (LENGTH * k) / 30; s.lineTo(r, back(r)) }
  s.bezierCurveTo(0.9, 1.03, 1.6, 0.9, 1.5, 0.66) // la lèvre
  s.bezierCurveTo(1.2, 0.84, 0.2, 0.86, 0.05, 0.6) // sous la lèvre
  s.bezierCurveTo(-0.15, 0.3, 0.2, 0.08, 1.1, 0) // le creux, puis le pied
  return s.getPoints(10).map(p => [p.x, p.y])
})()
/** Le front n'est pas tout droit : il ondule un peu sur sa largeur. */
const wobble = (x: number) => Math.sin(x * 0.55) * 0.35 + Math.sin(x * 1.3 + 1) * 0.15

/**
 * Le mouvement de l'eau, en un point (x, y, z) de la vague au temps `T` (s) : la houle qui court,
 * et le haut qui balance et plonge vers l'avant. Même formule ici et dans le shader.
 */
const deform = (v: THREE.Vector3, T: number, curl: number) => {
  const h = Math.min(1, Math.max(0, v.y / CREST)), { x, z } = v
  v.y *= 1 + 0.06 * Math.sin(x * 0.7 - T * 2.6 + z * 0.5) + 0.03 * Math.sin(x * 1.9 + T * 4.1)
  v.z += h * h * (0.45 * Math.sin(x * 0.45 + T * 2.1) + 0.2 * Math.sin(x * 1.1 - T * 3.3) + curl * 0.9)
  v.y -= h * h * h * curl * 0.5
  v.z += (1 - h) * 0.12 * Math.sin(x * 2.2 + T * 5) * Math.exp(-Math.abs(z - 1))
  return v
}
const DEFORM = `
  { float h = clamp(transformed.y / ${CREST.toFixed(1)}, 0.0, 1.0); float x = transformed.x; float z = transformed.z;
    transformed.y *= 1.0 + 0.06 * sin(x * 0.7 - uT * 2.6 + z * 0.5) + 0.03 * sin(x * 1.9 + uT * 4.1);
    transformed.z += h * h * (0.45 * sin(x * 0.45 + uT * 2.1) + 0.2 * sin(x * 1.1 - uT * 3.3) + uCurl * 0.9);
    transformed.y -= h * h * h * uCurl * 0.5;
    transformed.z += (1.0 - h) * 0.12 * sin(x * 2.2 + uT * 5.0) * exp(-abs(z - 1.0)); }`

/** eau, pas objets : recouverts par la vague, ils disparaissent dessous */
const SUNK = new Set(['riviere', 'cascade', 'voisins'])

interface Swept { obj: THREE.Object3D; pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3; z0: number; lag: number; spin: number; fellAt: number; decor: boolean }

export interface TideHost {
  props: Record<string, Prop[]>
  mom: OtterRig
  /** décor gratuit à emporter (herbes, roseaux, galets…) */
  decor(): THREE.Object3D[]
  /** taille de la mare */
  size(): number
  /** le bébé s'en va avec les autres */
  losePup(): void
}

export function createTide(kit: Kit, scene: THREE.Scene, renderer: THREE.WebGLRenderer, rig: CameraRig, host: TideHost) {
  const dir = new THREE.Vector3(), wp = new THREE.Vector3()
  const planes = [new THREE.Plane(), new THREE.Plane()]
  const swept = new Map<THREE.Object3D, Swept>()
  /** cachés pendant la marée : eau recouverte, accessoires de la mère, pattes qui se tiennent */
  const hidden: THREE.Object3D[] = []
  let regrow: { obj: THREE.Object3D; scale: THREE.Vector3; delay: number }[] = []
  let wave: THREE.Group | null = null
  /** la chute d'eau au bord de sortie */
  let curtain: { group: THREE.Group; sheet: THREE.Mesh; edge: THREE.Mesh; streaks: THREE.Mesh[] } | null = null
  let startAt = 0, G = 1, active = false, swallowed = false, released = false

  // matériaux coupés net aux bords du plateau
  const cut = <T extends THREE.Material>(m: T) => { m.clippingPlanes = planes; return m }
  const uT = { value: 0 }, uCurl = { value: 0 }
  /** fait onduler tout ce qui utilise ce matériau, comme l'eau */
  const alive = <T extends THREE.Material>(m: T, ink = false) => {
    m.onBeforeCompile = (sh, r) => {
      if (ink) kit.inkMat.onBeforeCompile(sh, r)
      sh.uniforms.uT = uT
      sh.uniforms.uCurl = uCurl
      const at = ink ? 'vec3 transformed = position + normal * th;' : '#include <begin_vertex>'
      sh.vertexShader = 'uniform float uT;\nuniform float uCurl;\n' + sh.vertexShader.replace(at, at + DEFORM)
    }
    m.customProgramCacheKey = () => 'tide' + ink
    return m
  }
  const cutInk = alive(cut(new THREE.MeshBasicMaterial({ color: 0x1b1a18, side: THREE.BackSide })), true)
  // l'écume est posée boule par boule : elle suit l'eau par sa position
  const ballInk = cut(new THREE.MeshBasicMaterial({ color: 0x1b1a18, side: THREE.BackSide }))
  ballInk.onBeforeCompile = kit.inkMat.onBeforeCompile
  ballInk.customProgramCacheKey = () => 'tide-ball-ink'
  const ballFoam = cut(kit.toon(0xffffff))
  const cutBlack = alive(cut(new THREE.MeshBasicMaterial({ color: 0x1b1a18 })))
  const cutFoam = alive(cut(new THREE.MeshBasicMaterial({ color: 0xffffff })))
  const cutWater = alive(cut(kit.toon(0xdfdbd4)))
  cutWater.side = THREE.DoubleSide
  const cutSide = alive(cut(new THREE.MeshBasicMaterial({ color: 0xcdc8bf, side: THREE.DoubleSide })))
  /** traits qui se dessinent et s'effacent en courant le long de leur courbe */
  const strokes: { geo: THREE.BufferGeometry; n: number; speed: number; phase: number; span: number }[] = []
  const runs = (m: THREE.Mesh, speed: number, span: number) => strokes.push({ geo: m.geometry, n: m.geometry.index!.count / 30, speed, span, phase: strokes.length * 0.37 })
  const foam: { m: THREE.Mesh; home: THREE.Vector3; r: number; phase: number; foot: boolean }[] = []
  /** embruns : gouttes qui sautent de la lèvre et retombent devant */
  const drops: { m: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; until: number }[] = []

  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(geo, mat)
    m.frustumCulled = false
    parent.add(m)
    return m
  }
  const tube = (pts: THREE.Vector3[], r: number, mat: THREE.Material, parent: THREE.Object3D) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), pts.length * 2, r, 5), mat, parent)

  const build = () => {
    const g = new THREE.Group()
    // la peau : le profil répété sur toute la largeur
    const n = PROFILE.length
    const pos: number[] = [], index: number[] = []
    for (let i = 0; i <= X_STEPS; i++) {
      const x = -HALF + (SLAB * i) / X_STEPS
      PROFILE.forEach(([z, y]) => pos.push(x, y * CREST * (1 + 0.04 * Math.sin(x * 0.8 + z)), z + wobble(x)))
    }
    for (let i = 0; i < X_STEPS; i++) for (let k = 0; k < n - 1; k++) {
      const a = i * n + k, b = a + n
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
    const skin = new THREE.BufferGeometry()
    skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    skin.setIndex(index)
    skin.computeVertexNormals()
    const body = mesh(skin, cutWater, g)
    mesh(skin, cutInk, body)
    // les deux tranches : profil plein, cerné d'encre, avec des courants qui suivent la courbe
    ;[-1, 1].forEach(sd => {
      const x = sd * HALF, at = (z: number, y: number) => y * CREST * (1 + 0.04 * Math.sin(x * 0.8 + z))
      const shape = new THREE.Shape(PROFILE.map(([z, y]) => new THREE.Vector2(z + wobble(x), at(z, y))))
      // (x, y) de la forme → (z, y) du monde ; cuit dans la géométrie pour onduler comme le reste
      mesh(new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2).translate(x, 0, 0), cutSide, g)
      const line = (pts: [number, number][], r: number, mat: THREE.Material) =>
        tube(pts.map(([z, y]) => new THREE.Vector3(x + sd * 0.03, at(z, y), z + wobble(x))), r, mat, g)
      line(PROFILE, 0.06, cutBlack)
      ;[0.82, 0.62, 0.4, 0.2].forEach((k, i) => runs(line(
        Array.from({ length: 12 }, (_, j) => {
          const rel = -LENGTH * (0.86 - i * 0.04) + (LENGTH * (0.86 - i * 0.04) + 0.15 - i * 0.2) * (j / 11)
          return [rel, back(rel) * k + 0.015 * Math.sin(j * 1.7 + i)] as [number, number]
        }), 0.04, i % 2 ? cutFoam : cutBlack), 0.45 + i * 0.1, 0.55))
    })
    // traits d'encre et d'écume sur le dos
    for (let k = 0; k < 12; k++) {
      const rel = -0.4 - k * 0.7
      const from = -HALF + ((k * 5.3) % 5), len = 5 + ((k * 3) % 4)
      for (let x0 = from; x0 + len < HALF; x0 += len + 2.4) {
        runs(tube(Array.from({ length: 8 }, (_, i) => {
          const x = x0 + (len * i) / 7, z = rel + Math.sin(x * 1.4 + k) * 0.15
          return new THREE.Vector3(x, back(z) * CREST * (1 + 0.04 * Math.sin(x * 0.8 + z)) + 0.05, z + wobble(x))
        }), 0.035, k % 3 ? cutBlack : cutFoam, g), 0.3 + (k % 4) * 0.1, 0.6)
      }
    }
    // l'écume : sur la lèvre et au pied
    const ball = new THREE.SphereGeometry(0.4, 12, 9)
    for (let x = -HALF + 0.45, k = 0; x < HALF - 0.3; x += 0.62, k++) {
      const r = 0.75 + ((k * 37) % 10) / 16
      ;[[0.7 + ((k * 13) % 7) / 60, 1.42, r], [0.02, 1.15, r * 0.8]].forEach(([y, z, rr], i) => {
        const m = mesh(ball, ballFoam, g)
        mesh(ball, ballInk, m)
        foam.push({ m, home: new THREE.Vector3(x, y * CREST, z + wobble(x)), r: rr, phase: k * 1.7 + i * 2, foot: i === 1 })
      })
    }
    const drop = new THREE.SphereGeometry(0.17, 8, 6)
    for (let k = 0; k < 46; k++) {
      const m = mesh(drop, kit.feather, scene)
      mesh(drop, kit.inkMat, m)
      m.visible = false
      drops.push({ m, pos: new THREE.Vector3(), vel: new THREE.Vector3(), until: 0 })
    }
    return g
  }

  /** Fait vivre la vague : houle, traits qui courent, écume qui bouillonne, embruns. */
  const liven = (t: number, ms: number, dt: number) => {
    const T = t / 1000
    uT.value = T
    // la crête plonge de plus en plus, avec des à-coups, à mesure qu'elle avance
    uCurl.value = 0.15 + 0.6 * THREE.MathUtils.smoothstep(ms, TIDE_START_MS + 600, TIDE_CROSS_MS) + 0.18 * Math.sin(T * 2.4)
    strokes.forEach(s => {
      const head = ((T * s.speed + s.phase) % 1) * (1 + s.span)
      const from = Math.max(0, Math.floor((head - s.span) * s.n)), to = Math.min(s.n, Math.ceil(head * s.n))
      s.geo.setDrawRange(from * 30, Math.max(0, to - from) * 30)
    })
    foam.forEach(f => {
      deform(f.m.position.copy(f.home), T, uCurl.value)
      f.m.position.y += 0.18 * Math.sin(T * 5 + f.phase)
      f.m.position.z += (f.foot ? 0.35 : 0.15) * Math.sin(T * 3.4 + f.phase * 1.3)
      const p = f.r * (1 + 0.28 * Math.sin(T * 6.5 + f.phase))
      f.m.scale.set(p, p * 0.85, p)
    })
    // les embruns partent de la lèvre, tant que la vague est sur le plateau
    let burst = ms > TIDE_START_MS + 500 && ms < TIDE_CROSS_MS ? 2 : 0
    for (const d of drops) {
      if (t > d.until) {
        d.m.visible = false
        if (!wave || burst-- <= 0) continue
        deform(d.pos.set((Math.random() - 0.5) * (SLAB - 1), CREST * 0.86, LIP * 0.7), T, uCurl.value)
        wave.localToWorld(d.pos)
        d.vel.copy(dir).multiplyScalar(4 + Math.random() * 5)
        d.vel.y = 2 + Math.random() * 4
        d.until = t + 700 + Math.random() * 500
        d.m.scale.setScalar(0.5 + Math.random() * 0.9)
      }
      d.vel.y -= 13 * dt
      d.pos.addScaledVector(d.vel, dt)
      d.m.position.copy(d.pos)
      d.m.visible = d.pos.y > -6
    }
  }

  /** Le rideau d'eau qui tombe du bord gauche (il bouche aussi la coupe de la vague). */
  const buildCurtain = () => {
    const group = new THREE.Group()
    const sheet = mesh(new THREE.PlaneGeometry(SLAB, 1), new THREE.MeshBasicMaterial({ color: 0xd6d1c8, side: THREE.DoubleSide }), group)
    const edge = mesh(new THREE.BoxGeometry(SLAB, 0.1, 0.06), kit.black, group)
    const streaks = Array.from({ length: 34 }, (_, k) => {
      const m = mesh(new THREE.PlaneGeometry(k % 3 ? 0.05 : 0.09, 1.2 + (k % 4) * 0.5), k % 3 ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : kit.black, group)
      m.position.set(-HALF + 0.3 + ((k * 4.87) % (SLAB - 0.6)), 0, 0.05)
      m.userData.u = (k * 0.37) % 1
      return m
    })
    return { group, sheet, edge, streaks }
  }

  /** Position du front (plateau de taille 1), `ms` après le départ. */
  const frontAt = (ms: number) => {
    const from = -HALF - LIP, across = HALF
    if (ms < TIDE_START_MS) return from // la caméra recule d'abord
    if (ms < TIDE_CROSS_MS) return from + (across - from) * Math.pow((ms - TIDE_START_MS) / (TIDE_CROSS_MS - TIDE_START_MS), 1.25)
    return across + (LENGTH + 0.5) * Math.min(1, (ms - TIDE_CROSS_MS) / (TIDE_OUT_MS - TIDE_CROSS_MS))
  }
  /** Hauteur : elle se lève en entrant, et s'affaisse un peu en sortant. */
  const riseAt = (ms: number) => 0.25 + 0.75 * THREE.MathUtils.smoothstep(ms, TIDE_START_MS, TIDE_START_MS + 1100) - 0.35 * THREE.MathUtils.smoothstep(ms, TIDE_CROSS_MS, TIDE_OUT_MS)

  const hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; hidden.push(o) } }
  const restore = (s: Swept) => {
    s.obj.visible = true
    s.obj.position.copy(s.pos)
    s.obj.rotation.copy(s.rot)
  }

  /** La partie est repartie de zéro : tout ce qui existe encore retrouve sa place, le décor repousse. */
  const release = () => {
    if (!active) return
    released = true
    hidden.forEach(o => { o.visible = true })
    hidden.length = 0
    swept.forEach(s => {
      restore(s)
      if (!s.decor) return
      regrow.push({ obj: s.obj, scale: s.scale, delay: Math.random() * 0.5 })
      s.obj.scale.setScalar(0.001)
    })
    swept.clear()
  }

  const stop = () => {
    if (!active) return
    release()
    regrow.forEach(r => r.obj.scale.copy(r.scale))
    regrow = []
    active = false
    rig.wide(false)
    if (wave) scene.remove(wave)
    if (curtain) scene.remove(curtain.group)
    drops.forEach(d => { d.m.visible = false; d.until = 0 })
  }

  /** Emporte un objet : il monte dans le rouleau, avance avec la vague, puis tombe du bord. */
  const carry = (s: Swept, t: number, front: number, high: number) => {
    const { obj } = s
    const edge = HALF * G + 0.9
    const z = Math.max(s.z0, front + (0.9 - s.lag) * G)
    const pushed = Math.min(z, edge) - s.z0
    const k = Math.min(1, pushed / (2.2 * G))
    if (z > edge && !s.fellAt) s.fellAt = t
    const ft = s.fellAt ? (t - s.fellAt) / 1000 : 0
    obj.position.copy(s.pos).addScaledVector(dir, pushed + ft * 2.2)
    obj.position.y += k * high * (0.35 + 0.16 * Math.sin(t / 190 + s.spin * 5)) - 13 * ft * ft
    obj.rotation.set(s.rot.x + pushed * 0.1 * s.spin + ft * 3, s.rot.y + pushed * 0.06, s.rot.z + Math.sin(t / 230 + s.spin) * 0.6 * k + ft)
    if (obj.position.y < -16) obj.visible = false
  }

  return {
    start() {
      stop()
      renderer.localClippingEnabled = true
      wave ??= build()
      curtain ??= buildCurtain()
      G = host.size()
      // de la droite vers la gauche de l'écran, dans l'axe du plateau
      const turn = Math.round((rig.yaw - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2)
      dir.set(Math.sin(turn), 0, Math.cos(turn))
      wave.rotation.y = curtain.group.rotation.y = turn
      planes[0].set(dir.clone(), HALF * G) // rien avant le bord droit
      planes[1].set(dir.clone().negate(), HALF * G) // rien après le bord gauche
      curtain.group.position.copy(dir).multiplyScalar(HALF * G + 0.04)
      curtain.group.scale.set(G, 1, 1)
      curtain.group.visible = false
      scene.add(wave, curtain.group)
      rig.wide(true) // on recule : la vague se voit d'un bord à l'autre
      startAt = performance.now()
      active = true
      swallowed = released = false
    },
    stop,
    release,
    get active() { return active },
    /** Avance la vague (après l'animation des achats et de la mère). */
    update(t: number, dt: number) {
      if (!active || !wave || !curtain) return
      const ms = Math.max(0, t - startAt)
      // elle avance par poussées
      const surge = 0.22 * Math.sin(ms / 260) * THREE.MathUtils.smoothstep(ms, TIDE_START_MS, TIDE_START_MS + 500) * (1 - THREE.MathUtils.smoothstep(ms, TIDE_CROSS_MS - 400, TIDE_CROSS_MS))
      const unit = frontAt(ms) + surge, front = unit * G
      const high = CREST * Math.max(1, 0.55 * G) * riseAt(ms)
      wave.position.copy(dir).multiplyScalar(front)
      wave.scale.set(G, high / CREST, G)
      wave.visible = ms < TIDE_OUT_MS
      wave.updateMatrixWorld(true)
      liven(t, ms, dt)
      if (ms < TIDE_OUT_MS) rig.shake(0.01 + 0.025 * Math.min(1, ms / 1500))

      // le rideau : il bouche la coupe au bord gauche, tombe dans le vide, puis s'épuise
      const lip = back(HALF - unit) * high
      const pour = Math.max(0, ms - TIDE_OUT_MS) / 1000
      curtain.group.visible = unit > HALF - LIP && pour < 1.1
      if (curtain.group.visible) {
        const yTop = lip - 16 * pour * pour
        const fall = Math.min(14, Math.max(0, (unit - HALF + LIP) * 2.6)) // le rideau s'allonge en tombant
        const yBot = -fall - 16 * pour * pour
        curtain.sheet.scale.y = Math.max(0.01, yTop - yBot)
        curtain.sheet.position.y = (yTop + yBot) / 2
        curtain.edge.position.y = yTop
        curtain.streaks.forEach(m => {
          const u = (m.userData.u + t / 900) % 1
          m.position.y = yTop - 0.8 - u * (yTop - yBot)
          m.visible = m.position.y > yBot + 0.6
        })
      }

      // la survivante : elle passe par-dessus, à peine penchée
      const otter = host.mom.root
      const rel = otter.position.dot(dir) / G - unit
      const lift = back(rel) * high
      otter.position.y += lift
      if (lift > 0) {
        const slope = (back(rel + 0.2) - back(rel - 0.2)) * 0.5
        otter.rotateOnWorldAxis(wp.set(dir.z, 0, -dir.x), -slope)
      }
      // la crête lui prend tout ce qu'elle portait, et son bébé
      if (!swallowed && !released && rel < 0.4) {
        swallowed = true
        host.losePup()
        for (const kind in host.props) for (const pr of host.props[kind]) if (pr.obj.parent !== scene) {
          for (let p = pr.obj.parent; p; p = p.parent) if (p === otter) { hide(pr.obj); break }
        }
      }

      // le décor repousse derrière la vague
      if (released) {
        rig.wide(false)
        const left = TIDE_MS - ms
        regrow.forEach(r => {
          const k = THREE.MathUtils.clamp(1.6 - left / 900 - r.delay, 0.001, 1)
          r.obj.scale.copy(r.scale).multiplyScalar(k < 1 ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : 1)
        })
        return
      }
      // tout ce que le front a touché est emporté
      const take = (o: THREE.Object3D, at: THREE.Vector3, decor: boolean) => {
        let s = swept.get(o)
        if (!s) {
          const z0 = at.dot(dir)
          if (z0 > front + 1.1 * G) return
          s = { obj: o, pos: o.position.clone(), rot: o.rotation.clone(), scale: o.scale.clone(), z0, lag: Math.random() * 1.2, spin: 1 + Math.random() * 2, fellAt: 0, decor }
          swept.set(o, s)
          if (o.userData.link) hide(o.userData.link as THREE.Object3D)
        }
        carry(s, t, front, high)
      }
      const bought = new Set<THREE.Object3D>()
      for (const kind in host.props) for (const pr of host.props[kind]) {
        bought.add(pr.obj)
        if (SUNK.has(kind)) {
          // l'eau et ses habitants : noyés quand la vague est bien dessus
          const box = new THREE.Box3().setFromObject(pr.obj)
          const mid = box.getCenter(wp).dot(dir)
          if (mid < front - LENGTH * 0.4 * G) hide(pr.obj)
          continue
        }
        const plane = pr.obj.userData.plane as THREE.Object3D | undefined
        if (plane) take(plane, plane.position, false)
        else if (pr.obj.parent === scene) take(pr.obj, pr.obj.position, false)
      }
      host.decor().forEach(o => { if (!bought.has(o)) take(o, o.position, true) })
    },
  }
}
