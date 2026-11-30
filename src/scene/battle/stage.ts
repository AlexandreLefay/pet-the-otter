import * as THREE from 'three'
import { battleBus, type StageApi, type StageUnit } from '../../game/battleBus'
import type { BattleEvent } from '../../game/battle'
import { PLACE_HOVER_ATTR } from '../input'
import { INK, type Kit } from '../kit'
import type { Otters } from '../otter'
import type { Actor, PoseName } from './actor'
import { BattleCamera } from './camera'
import type { Script } from '../script'
import { direct } from './director'
import { createField } from './field'
import { makeFoe } from './foes'
import { createFx, disposeFxTextures } from './fx'
import { makeHero } from './heroes'

// ——— La scène de combat : son propre décor, sa propre caméra, dessinée à la place du plateau.
// Elle place les combattants, joue les scripts du metteur en scène (director.ts), suit la
// souris pour viser un ennemi, et accroche les étiquettes du panneau aux combattants.

export interface Fighter {
  key: string
  actor: Actor
  unit: StageUnit
  side: 'hero' | 'enemy'
  home: THREE.Vector3
  /** position jouée (les scripts la déplacent) */
  pos: THREE.Vector3
  /** orientation au repos, et orientation jouée */
  homeYaw: number
  yaw: number
  /** un script s'en occupe : on ne touche pas à son attitude */
  busy: boolean
  /** recul d'un coup reçu (1 → 0) ; chute d'un K.-O. (0 → 1) */
  recoil: number
  fall: number
  squash: number
  stars: THREE.Group
  hit: THREE.Mesh
}

export const isBoss = (model: string) => model === 'goeland' || model === 'heron'
const HERO_YAW = -Math.PI / 2 + 0.55, FOE_YAW = Math.PI / 2 - 0.55
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export type Stage = ReturnType<typeof createStage>

export function createStage(kit: Kit, otters: Otters, renderer: THREE.WebGLRenderer, el: HTMLElement) {
  const scene = new THREE.Scene()
  const field = createField(kit, otters, scene)
  const fx = createFx(kit, scene)
  const camera = new BattleCamera()
  const fighters = new Map<string, Fighter>()
  const anchors = new Map<string, HTMLElement>()
  let active = false
  /** horloge de la scène (ms) : ralentie par les arrêts sur image et les ralentis */
  let clock = 0
  let speed = 1, slow = 1, stop = 0
  let scripts: Script[] = []
  let turn: string | null = null
  let aimed: { keys: string[]; pick?: (k: string) => void; hover?: (k: string | null) => void } | null = null
  let hovered: string | null = null
  let pointed: string | null = null
  let ended: 'won' | 'lost' | null = null

  // ——— repères au sol : celui qui joue, la cible visée
  const decal = (inner: number, opacity: number) => {
    const g = new THREE.Group()
    const m = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false })
    for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.RingGeometry(inner, 1, 24, 1, i * (Math.PI / 2) + 0.16, Math.PI / 2 - 0.32), m))
    g.rotation.x = -Math.PI / 2
    g.visible = false
    g.renderOrder = 5
    scene.add(g)
    return g
  }
  const turnRing = decal(0.9, 0.85), aimRing = decal(0.82, 1)
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 4), kit.black)
  const arrowHull = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, fog: false }))
  arrow.add(arrowHull)
  arrow.rotation.x = Math.PI
  arrow.visible = false
  scene.add(arrow)
  const hitMat = new THREE.MeshBasicMaterial()

  // ——— les combattants
  const place = () => {
    for (const side of ['hero', 'enemy'] as const) {
      const list = [...fighters.values()].filter(f => f.side === side)
      const n = list.length
      const boss = list.find(f => isBoss(f.unit.model))
      list.forEach((f, i) => {
        if (side === 'hero') f.home.set(1.6 + i * 0.62, 0, -2.4 + i * 1.22)
        else if (boss) {
          const j = list.filter(x => x !== boss).indexOf(f)
          if (f === boss) f.home.set(n > 1 ? -3.3 : -2.6, 0, n > 1 ? -1.5 : -0.8)
          else f.home.set(j ? -2.1 : -1.4, 0, j ? 1.7 : -3.0)
        } else {
          const k = n > 1 ? i / (n - 1) : 0.5
          f.home.set(-2.1 - k * 1.3 + (n > 2 && i % 2 ? -0.7 : 0), 0, n > 1 ? -1.9 + k * 2.7 : -0.4)
        }
      })
    }
  }
  // en hauteur, la profondeur devient la largeur de l'écran : on resserre les rangs
  const squeeze = () => fighters.forEach(f => {
    if (camera.upright) f.home.set(f.home.x * (f.side === 'hero' ? 0.8 : 0.95), 0, (f.home.z + 0.5) * (f.side === 'hero' ? 0.86 : 0.8))
  })
  const build = (u: StageUnit): Fighter => {
    const hero = u.side === 'hero'
    const actor = hero ? makeHero(kit, otters, u.model) : makeFoe(kit, u.model)
    const stars = new THREE.Group()
    for (let k = 0; k < 4; k++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), kit.tone(0xffffff))
      s.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), kit.inkMat))
      s.position.set(Math.cos(k * Math.PI / 2) * 0.4, 0, Math.sin(k * Math.PI / 2) * 0.4)
      stars.add(s)
    }
    stars.position.y = actor.height + 0.1
    stars.visible = false
    actor.root.add(stars)
    const hit = new THREE.Mesh(new THREE.CapsuleGeometry(actor.radius * 1.15, Math.max(0.1, actor.height - actor.radius), 3, 8).translate(0, actor.height * 0.52, 0), hitMat)
    hit.visible = false
    hit.userData.key = u.key
    actor.root.add(hit)
    scene.add(actor.root)
    const yaw = hero ? HERO_YAW : FOE_YAW
    return { key: u.key, actor, unit: u, side: u.side, home: V(0, 0, 0), pos: V(0, 0, 0), homeYaw: yaw, yaw, busy: false, recoil: 0, fall: u.hp > 0 ? 0 : 1, squash: 0, stars, hit }
  }
  const remove = (f: Fighter) => {
    scene.remove(f.actor.root)
    f.actor.root.traverse(o => (o as THREE.Mesh).geometry?.dispose())
    fighters.delete(f.key)
  }
  const sync = (units: StageUnit[]) => {
    for (const f of [...fighters.values()]) {
      const u = units.find(x => x.key === f.key)
      if (!u || u.model !== f.unit.model) remove(f)
    }
    let added = false
    const known = new Set(fighters.keys()), late = active && known.size > 4
    units.forEach(u => {
      const f = fighters.get(u.key)
      if (f) {
        if (f.unit.phase !== u.phase) f.actor.form?.(u.phase)
        f.unit = u
      }
      else { fighters.set(u.key, build(u)); added = true }
    })
    if (added) {
      // même ordre que le combat, chacun à sa place
      const sorted = units.map(u => fighters.get(u.key)!)
      fighters.clear()
      sorted.forEach(f => fighters.set(f.key, f))
      place()
      squeeze()
      // à l'ouverture chacun est à sa place ; un renfort, lui, tombe du ciel
      fighters.forEach(f => {
        if (!known.has(f.key)) f.pos.copy(f.home)
        if (late && !known.has(f.key)) f.pos.set(f.home.x - 3, 6, f.home.z - 1)
      })
    }
  }

  // ——— les plans de caméra « de repos »
  // (face à un chef, on recule et on lève les yeux)
  const tall = () => ([...fighters.values()].some(f => isBoss(f.unit.model) && f.unit.hp > 0) ? 1 : 0)
  const wide = (rate = 3) => camera.to(V(0.2, 3.3 + tall() * 0.5, 13.2 + tall() * 3.8), V(0.1, 0.35 + tall() * 0.95, -0.2), 30, rate)
  const rest = (rate = 3) => {
    const f = turn ? fighters.get(turn) : null
    if (ended) return
    if (aimed && !f) return wide(rate)
    if (f) camera.to(V(0.7, 2.9 + tall() * 0.5, 12.4 + tall() * 3.8), V(0.05, 0.32 + tall() * 0.95, -0.1), 30, rate, 0.006)
    else wide(rate)
  }

  /** Attitude au repos, selon l'état du combattant. */
  const restPose = (f: Fighter): PoseName =>
    ended === 'won' && f.side === 'hero' ? 'victory'
      : f.unit.broken ? 'tired'
      : f.unit.charging ? 'charge'
      : f.unit.defending ? 'defend'
      : f.side === 'hero' && f.unit.hp < f.unit.maxHp * 0.25 ? 'tired'
      : f.key === turn ? 'ready' : 'idle'

  // ——— la souris
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const keyAt = (e: PointerEvent) => {
    if (!aimed) return null
    const r = el.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera.cam)
    const shapes = aimed.keys.map(k => fighters.get(k)?.hit).filter((m): m is THREE.Mesh => !!m)
    return (ray.intersectObjects(shapes, false)[0]?.object.userData.key as string | undefined) ?? null
  }
  const setHover = (k: string | null) => {
    if (k === hovered) return
    hovered = k
    document.documentElement.toggleAttribute(PLACE_HOVER_ATTR, !!k)
    aimed?.hover?.(k)
  }
  const onMove = (e: PointerEvent) => { if (active) setHover(keyAt(e)) }
  const onDown = (e: PointerEvent) => {
    if (!active || e.button !== 0) return
    const k = keyAt(e)
    if (k) { setHover(null); aimed?.pick?.(k) }
  }
  const onLeave = () => { if (active) setHover(null) }
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointerleave', onLeave)

  const tools = {
    scene, kit, otters, fx, camera, field, fighters,
    get clock() { return clock },
    /** arrêt sur image (s) */
    stop(s: number) { stop = Math.max(stop, s) },
    /** ralenti (1 = normal) */
    slow(k: number) { slow = k },
    rest, wide, restPose,
    screen: (f: Parameters<NonNullable<typeof battleBus.screen>>[0]) => battleBus.screen?.(f),
  }
  const run = (s: Script) => { scripts.push(s) }

  // ——— portraits : on dessine le vrai modèle dans une petite image
  const portraits = new Map<string, string>()
  const portrait: StageApi['portrait'] = (model, side, big = false) => {
    const id = model + side + big
    const known = portraits.get(id)
    if (known) return known
    const w = big ? 900 : 160, h = big ? 620 : 160
    const s = new THREE.Scene()
    s.add(new THREE.AmbientLight(0xffffff, 1.3))
    const l = new THREE.DirectionalLight(0xffffff, 1.9)
    l.position.set(-3, 4, 5)
    s.add(l)
    const actor = side === 'hero' ? makeHero(kit, otters, model, big) : makeFoe(kit, model)
    actor.pose(big && side === 'hero' ? 'windup' : 'idle', 1000)
    for (let i = 0; i < 4; i++) actor.tick(1000 + i, 0.2)
    actor.root.rotation.y = side === 'hero' ? -0.35 : 0.35
    s.add(actor.root)
    const face = model === 'heron' ? [2.9, 2.0] : model === 'goeland' ? [2.35, 3.0] : model === 'mouette' ? [1.35, 1.7] : model === 'crabe' ? [0.6, 2.1] : model === 'raton' ? [1.08, 1.75] : model === 'cousin' ? [1.42, 2.15] : [1.34, 1.8]
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 30)
    const d = face[1] * (big ? 1.35 : 1.05)
    const y = face[0] - (big ? 0.1 : 0)
    cam.position.set(0, y + (big ? -0.15 : 0.05), d)
    cam.lookAt(0, y, 0)
    if (big) cam.rotateZ(side === 'hero' ? 0.1 : -0.1)
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 })
    const prev = renderer.getRenderTarget(), clear = renderer.getClearAlpha(), color = renderer.getClearColor(new THREE.Color())
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(s, cam)
    const px = new Uint8Array(w * h * 4)
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, px)
    renderer.setRenderTarget(prev)
    renderer.setClearColor(color, clear)
    rt.dispose()
    actor.root.traverse(o => (o as THREE.Mesh).geometry?.dispose())
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const x = cv.getContext('2d')!
    const img = x.createImageData(w, h)
    // l'image sort en lumière linéaire et à l'envers
    const lut = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.min(1, (i / 255) <= 0.0031308 ? (i / 255) * 12.92 : 1.055 * Math.pow(i / 255, 1 / 2.4) - 0.055)))
    for (let row = 0; row < h; row++) for (let i = 0; i < w; i++) {
      const a = (row * w + i) * 4, b = ((h - 1 - row) * w + i) * 4
      img.data[b] = lut[px[a]]
      img.data[b + 1] = lut[px[a + 1]]
      img.data[b + 2] = lut[px[a + 2]]
      img.data[b + 3] = px[a + 3]
    }
    x.putImageData(img, 0, 0)
    const url = cv.toDataURL()
    portraits.set(id, url)
    return url
  }

  const api: StageApi = {
    open(units, onReady, storm = false) {
      active = true
      kit.thin(0.5)
      ended = null
      turn = null
      aimed = null
      scripts = []
      slow = 1
      stop = 0
      fx.clear()
      field.storm(storm)
      field.mood(0)
      // les ennemis de la vague précédente laissent la place (mêmes clés, autres modèles)
      for (const f of [...fighters.values()]) if (f.side === 'enemy') remove(f)
      sync(units)
      renderer.compile(scene, camera.cam)
      run(direct.intro(tools, onReady))
    },
    close() {
      active = false
      kit.thin(1)
      scripts = []
      fx.clear()
      setHover(null)
      anchors.clear()
      for (const f of [...fighters.values()]) remove(f)
    },
    sync,
    play(ev: BattleEvent, on) {
      turn = null
      setHover(null)
      aimed = null
      run(direct.play(tools, ev, on))
    },
    turn(key) {
      turn = key
      rest(3.2)
    },
    aim(keys, pick, hover) {
      setHover(null)
      aimed = keys ? { keys, pick, hover } : null
      if (!keys) pointed = null
    },
    point(key) { pointed = key },
    finish(won) {
      ended = won ? 'won' : 'lost'
      turn = null
      run(won ? direct.victory(tools) : direct.defeat(tools))
    },
    anchor(key, node) {
      if (node) anchors.set(key, node)
      else anchors.delete(key)
    },
    portrait,
    setSpeed(k) { speed = k },
    cover(bottom, top) { camera.cover(bottom, top) },
  }

  const p = new THREE.Vector3()
  let W = 0, H = 0
  return {
    api,
    get active() { return active },
    /** Une image de la scène de combat. */
    frame(realDt: number) {
      const w = el.clientWidth, h = el.clientHeight
      if (w !== W || h !== H) {
        W = w
        H = h
        const was = camera.upright
        camera.resize(w, h)
        if (camera.upright !== was) { place(); squeeze() }
      }
      // la brume recule avec la caméra (écran étroit, chef)
      field.recede(camera.far + tall() * 0.3)
      stop = Math.max(0, stop - realDt)
      const dt = realDt * speed * slow * (stop > 0 ? 0.03 : 1)
      clock += dt * 1000
      // un script peut en lancer un autre (fin du combat) : on repart d'une liste neuve
      const running = scripts
      scripts = []
      const kept = running.filter(s => !s.next(dt).done)
      scripts = [...kept, ...scripts]
      fx.tick(dt)
      field.tick(clock, dt)
      fighters.forEach(f => {
        const { actor, pos, unit } = f
        const alive = unit.hp > 0
        if (!f.busy) {
          // il rejoint sa place (celui dont c'est le tour avance d'un pas)
          p.copy(f.home)
          if (f.key === turn) p.x += f.side === 'hero' ? -0.55 : 0.55
          pos.lerp(p, 1 - Math.exp(-dt * 8))
          f.yaw += (f.homeYaw - f.yaw) * (1 - Math.exp(-dt * 9))
          actor.pose(restPose(f), 7)
        }
        f.recoil = Math.max(0, f.recoil - dt * 2.4)
        f.squash = Math.max(0, f.squash - dt * 5)
        f.fall += ((alive ? 0 : 1) - f.fall) * (1 - Math.exp(-dt * (alive ? 5 : 7)))
        const r = actor.root
        r.position.copy(pos)
        const dir = f.side === 'hero' ? 1 : -1
        r.position.x += dir * Math.sin(f.recoil * Math.PI) * 0.45 + (f.recoil > 0.5 ? Math.sin(clock / 14) * 0.06 : 0)
        if (unit.charging) r.position.x += Math.sin(clock / 20) * 0.025
        if (ended === 'won' && f.side === 'hero' && alive) r.position.y += Math.max(0, Math.sin(clock / 230 + f.home.z)) * 0.28
        r.rotation.set(0, f.yaw, 0)
        if (f.side === 'hero') {
          // K.-O. : tombée sur le dos
          r.rotateX(-f.fall * 1.45)
          r.position.y += f.fall * 0.22
          r.scale.set(1 + f.squash * 0.14, 1 - f.squash * 0.18, 1 + f.squash * 0.14)
        } else {
          // un ennemi vaincu tournoie et disparaît
          const k = Math.max(0.001, 1 - f.fall)
          r.rotateY(f.fall * 5)
          r.scale.set(k * (1 + f.squash * 0.2), k * (1 - f.squash * 0.22), k * (1 + f.squash * 0.2))
          r.visible = f.fall < 0.97
        }
        f.stars.visible = unit.broken && alive
        f.stars.rotation.y = clock / 320
        actor.tick(clock, dt)
      })
      // repères
      const act = turn ? fighters.get(turn) : null
      turnRing.visible = !!act
      if (act) {
        turnRing.position.set(act.pos.x, 0.03, act.pos.z)
        turnRing.rotation.z = clock / 900
        turnRing.scale.setScalar(0.62 + Math.sin(clock / 260) * 0.03)
      }
      const target = fighters.get(hovered ?? pointed ?? '')
      aimRing.visible = arrow.visible = !!target && !!aimed
      if (target) {
        const s = target.actor.radius + 0.35
        aimRing.position.set(target.pos.x, 0.035, target.pos.z)
        aimRing.rotation.z = -clock / 500
        aimRing.scale.setScalar(s + Math.sin(clock / 120) * 0.05)
        arrow.position.set(target.pos.x, target.actor.height + 0.5 + Math.abs(Math.sin(clock / 210)) * 0.16, target.pos.z)
        arrow.rotation.y = clock / 400
      }
      camera.tick(clock, realDt * Math.max(speed, 1) * (stop > 0 ? 0.15 : 1))
      // étiquettes
      camera.cam.updateMatrixWorld()
      anchors.forEach((node, key) => {
        const f = fighters.get(key)
        if (!f) return
        // à ses pieds ; au-dessus de sa tête quand on regarde par-dessus l'équipe
        p.set(f.pos.x, camera.upright ? f.actor.height + 0.25 : 0, f.pos.z).project(camera.cam)
        node.style.transform = `translate(${((p.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-p.y * 0.5 + 0.5) * h).toFixed(1)}px)`
      })
      renderer.render(scene, camera.cam)
    },
    setShadows(size: number | null) {
      if (size === null) field.sun.castShadow = false
      else field.sun.shadow.mapSize.set(size, size)
    },
    dispose() {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerleave', onLeave)
      scene.traverse(o => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        ;(Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach(x => {
          (x as THREE.MeshBasicMaterial).map?.dispose()
          x.dispose()
        })
      })
      field.sun.shadow.map?.dispose()
      disposeFxTextures()
    },
  }
}

/** Ce que les scripts du metteur en scène manipulent. */
export interface Tools {
  scene: THREE.Scene
  kit: Kit
  otters: Otters
  fx: ReturnType<typeof createFx>
  camera: BattleCamera
  field: ReturnType<typeof createField>
  fighters: Map<string, Fighter>
  readonly clock: number
  stop(s: number): void
  slow(k: number): void
  rest(rate?: number): void
  wide(rate?: number): void
  restPose(f: Fighter): PoseName
  screen(f: Parameters<NonNullable<typeof battleBus.screen>>[0]): void
}
