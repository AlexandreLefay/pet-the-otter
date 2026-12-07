// Scène 3D de la loutre : assemble le plateau, la mare, la mère et les achats, puis fait
// tourner la boucle d'animation.
// createOtterScene(el, options) → { sync, setVenue, rotate, dispose }
// Le conteneur doit avoir une taille ; le canvas le remplit et suit ses redimensionnements.
//
// Organisation du dossier :
//   kit.ts        matériaux toon, contour encre, helper `add`, galets
//   camera.ts     caméra en orbite, cadrage d'un lieu
//   plateau.ts    la dalle de terre ; layout.ts : où va chaque construction
//   water.ts      shader d'eau, berges, rubans de rivière ; ripples.ts : les ondes
//   ambience.ts   le décor gratuit (mare, herbes, roseaux, buissons, fleurs)
//   otter.ts      le modèle de loutre ; mother.ts : la mère et son bébé ; band.ts : les amies
//   props/        les achats visibles, un fichier par famille (+ index.ts : leur cycle de vie)
//   tide.ts       la vague de la grande marée
//   boats.ts      le trajet des bateaux ; textures.ts : textures dessinées sur canevas
//   input.ts      pointeur : caresses, clics sur les lieux, rotation
import * as THREE from 'three'
import type { Venue } from '../game/store'
import { buildAmbience } from './ambience'
import { bake, batch } from './bake'
import type { Stage } from './battle/stage'
import type { CineKind } from '../game/cineBus'
import type { Cinema } from './story/cinema'
import { createFlight, type FlightInput } from './flight'
import { createBand } from './band'
import { CameraRig } from './camera'
import { bindPointer } from './input'
import { createKit } from './kit'
import { checkLayout } from './layout'
import { createMother } from './mother'
import { createOtters } from './otter'
import { buildPlateau } from './plateau'
import { capOf, createProps } from './props'
import { venueFocus } from './props/arena'
import type { Prop, PropCtx, SceneState } from './props/types'
import { createQuality, isSoftware, LOW_POWER } from './quality'
import { createReflection } from './reflection'
import { createSun } from './sun'
import { createRipples } from './ripples'
import { createTide } from './tide'
import { createWater } from './water'

type Show = typeof import('./show')
let show: Show | null = null
let loading: Promise<Show> | null = null
/** Charge la scène de combat, les animations d'histoire et les portraits (une seule fois). */
const loadShow = () => (loading ??= import('./show').then(m => (show = m), (err: unknown) => {
  loading = null
  throw err
}))
/** Une fois le jeu affiché, on prend de l'avance (ms). */
const PRELOAD_MS = 2500

export { OTTER_HOVER_ATTR, PLACE_HOVER_ATTR } from './input'

export interface OtterSceneOptions {
  /** appelé à chaque caresse, avec la position écran (clientX / clientY) */
  onPet?: (x: number, y: number) => void
  /** appelé une fois, après la première image dessinée */
  onReady?: () => void
  /** clic sur le casino (dehors) ou sur une de ses tables (dedans) */
  onVenue?: (v: Venue) => void
}

/** Achats qui ne se voient pas dans la scène : la mère réagit quand même. */
const INVISIBLE = ['patte', 'gant', 'bain', 'brosse', 'massage', 'chatouilles', 'concert', 'colonie']

/** La mare grandit avec la famille (plafonnée avec le nombre d'amies affichées). */
const growthFor = (owned: Record<string, number>) =>
  1 + 0.065 * Math.min(capOf('amie'), owned.amie || 0)
  + ((owned.cousin || 0) > 0 ? 0.08 : 0) + ((owned.grandmere || 0) > 0 ? 0.08 : 0) + ((owned.voisins || 0) > 0 ? 0.12 : 0)
  + Math.min(0.3, 0.03 * (owned.colonie || 0)) + ((owned.riviere || 0) > 0 ? 0.1 : 0)

export function createOtterScene(el: HTMLElement, { onPet, onReady, onVenue }: OtterSceneOptions = {}) {
  // ——— rendu
  const software = isSoftware()
  const renderer = new THREE.WebGLRenderer({ antialias: !software, alpha: true, stencil: true, powerPreference: 'high-performance' })
  // téléphones et tablettes : résolution et ombres réduites, pour rester fluide
  const lowPower = LOW_POWER
  renderer.setPixelRatio(Math.min(lowPower ? 1.5 : 2, window.devicePixelRatio || 1))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  // (leurs ombres ne sont redessinées qu'une image sur trois)
  renderer.shadowMap.autoUpdate = !lowPower
  renderer.domElement.style.display = 'block'
  el.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const rig = new CameraRig(el, renderer)
  const ro = new ResizeObserver(rig.resize)
  ro.observe(el)

  // ——— lumière : un soleil rasant qui porte des ombres franches
  scene.add(new THREE.AmbientLight(0xffffff, 1.15))
  const sun = new THREE.DirectionalLight(0xffffff, 1.9)
  sun.position.set(-8, 13, -1)
  sun.castShadow = true
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048)
  sun.shadow.bias = -0.0005
  scene.add(sun)

  // ——— le monde
  const kit = createKit()
  const water = createWater(kit)
  const plateau = buildPlateau(kit)
  scene.add(plateau)
  const state: SceneState = {
    G: 1, venue: 'none', heading: 0.3, squish: 0, hop: 0, owned: {},
    tickleUntil: 0, nextTickle: 4000,
  }
  // objets du décor dont la position s'écarte avec la mare (x, z de départ) ; les constructions
  // (`grow`) grandissent aussi un peu, en racine de G : vues de loin, elles gardent leur présence
  const spreadList: { o: THREE.Object3D; x: number; z: number; s: number; grow: boolean }[] = []
  const growOf = (G: number) => Math.sqrt(G)
  const spread = (o: THREE.Object3D, grow = false) => {
    spreadList.push({ o, x: o.position.x, z: o.position.z, s: o.scale.x, grow })
    // à sa place tout de suite, même si on l'achète quand la mare a déjà grandi
    o.position.set(o.position.x * state.G, o.position.y, o.position.z * state.G)
    if (grow) { o.userData.gs = growOf(state.G); o.scale.setScalar(o.scale.x * o.userData.gs) }
  }
  const ambience = buildAmbience(kit, water, scene, spread)
  if (import.meta.env.DEV) checkLayout()
  const otters = createOtters(kit)
  const mother = createMother(kit, otters, scene)
  const ripples = createRipples(scene)
  const ripple = (big: boolean, at?: THREE.Vector3) => ripples.spawn(big, mother.rig.root, at)
  // les achats : un seul petit rond toutes les 1,5 s au plus, même quand on en achète cent d'un coup
  let lastSplash = -Infinity
  const splash = (at?: THREE.Vector3) => {
    const now = performance.now()
    if (now - lastSplash < 1500) return
    lastSplash = now
    ripple(false, at)
  }
  const band = createBand()
  const reflection = createReflection(scene)
  const sky = createSun(scene)
  let portraits: ReturnType<Show['createPortraits']> | null = null

  /** Oriente une tête : face à nous, légèrement inclinée vers le ciel et vers l'avant. */
  const gq = new THREE.Quaternion(), gUp = new THREE.Vector3(), gFwd = new THREE.Vector3(), gp = new THREE.Vector3()
  const gaze = (h: THREE.Object3D) => {
    h.parent!.getWorldQuaternion(gq)
    gUp.set(0, 1, 0).applyQuaternion(gq)
    gFwd.set(1, 0, 0).applyQuaternion(gq)
    const dir = gUp.multiplyScalar(0.18).addScaledVector(gFwd, 0.08).addScaledVector(rig.lookDir, 1).normalize()
    h.lookAt(h.getWorldPosition(gp).add(dir))
  }

  // ——— les achats
  const flight = createFlight()
  const props: Record<string, Prop[]> = {}
  const ctx: PropCtx = {
    kit, otters, water, scene, plateau, mom: mother.rig, spread, state, props, gaze, ripple: (_big: boolean, at?: THREE.Vector3) => splash(at),
    places: { casino: null, arena: null, plane: null, river: null },
    flight,
    swims: band.swims,
  }
  const items = createProps(ctx)
  // en développement : `window.__shot(kind)` photographie un achat pour la boutique
  if (import.meta.env.DEV) void import('./shopShots').then(m => disposed || m.exposeShots(props, { mere: mother.rig.root }))
  const water0 = new Set<THREE.Object3D>(ambience.pools)
  const isDecor = (o: THREE.Object3D) => !water0.has(o) && !((o as THREE.Mesh).geometry instanceof THREE.PlaneGeometry)
  // le décor en quelques appels de dessin (les roseaux, qui se balancent, à part)
  ambience.reeds.forEach(r => bake(kit, r))
  const decor = batch(kit, scene, spreadList.map(s => s.o).filter(o => isDecor(o) && !(ambience.reeds as THREE.Object3D[]).includes(o)))
  const quality = createQuality(el, renderer, rig, sun, software)
  let decorMoves = false
  const tide = createTide(kit, scene, renderer, rig, {
    props, mom: mother.rig,
    // tout le décor, sauf l'eau de la mare et ses reflets
    decor: () => spreadList.map(s => s.o).filter(isDecor),
    size: () => state.G,
    losePup: () => mother.showPup(false, false),
  })

  // ——— la mare grandit : décor écarté, plateau et rivière étirés, caméra et ombres reculées
  let gTarget = 1
  /** recul en cours : de quelle taille, depuis quand, combien de temps */
  let recoil = { vel: 0 }
  const applyGrowth = () => {
    const G = state.G
    const gs = growOf(G)
    spreadList.forEach(({ o, x, z, s, grow }) => {
      o.position.set(x * G, o.position.y, z * G)
      if (grow) { o.userData.gs = gs; o.scale.setScalar(s * gs) }
    })
    decor.flush()
    ambience.pools.forEach(m => m.scale.set(G, G, 1))
    plateau.scale.set(G, 1, G)
    ctx.places.river?.scale.set(G, 1, G)
    // les ombres sont cadrées pour la taille visée, une fois : recadrées à chaque image, elles scintillent
    const sh = 9 * Math.max(G, gTarget)
    if (sun.shadow.camera.right !== sh) {
      Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh })
      sun.shadow.camera.updateProjectionMatrix()
    }
    rig.scale = G
    rig.resize()
    rig.aim()
  }
  applyGrowth()

  let clock = 0 // ms, mis à jour par la boucle
  let synced = false
  /** Met la scène en accord avec les achats (appelé à chaque changement de `owned`). */
  const sync = (owned: Record<string, number>) => {
    const prev = state.owned
    tide.release() // après la vague : ce qui reste retrouve sa place, le décor repousse
    state.owned = owned
    const want = growthFor(owned)
    gTarget = want
    if (!synced) { state.G = gTarget; recoil.vel = 0; applyGrowth() }
    items.sync(owned, clock, synced, applyGrowth)
    // un achat qui ne se voit pas fait quand même réagir la loutre, mais seulement le premier de chaque sorte :
    // en acheter cent ne doit pas la faire sauter cent fois
    if (synced && INVISIBLE.some(k => (owned[k] || 0) > 0 && !(prev[k] || 0))) { state.hop = Math.max(state.hop, 0.6); state.squish = 1; splash() }
    const hadPup = (prev.bebe || 0) > 0, wantPup = (owned.bebe || 0) > 0
    mother.showPup(wantPup, synced)
    if (synced && wantPup && !hadPup) { state.hop = 1; splash() }
    synced = true
  }

  // ——— la scène de combat : son propre monde, construit au premier combat (`prepare` avant)
  let stage: Stage | null = null
  const battle = () => {
    if (!stage) {
      if (!show) return null
      stage = show.createStage(kit, otters, renderer, el)
      quality.watch(size => stage?.setShadows(size))
    }
    return stage
  }

  // ——— les animations d'histoire
  let cinema: Cinema | null = null
  /** l'animation demandée, tant que son code arrive */
  let pending: { kind: CineKind; done: () => void } | null = null
  let disposed = false
  const startCine = () => {
    if (!pending || !show || disposed) return
    const { kind, done } = pending
    pending = null
    cinema ??= show.createCinema(kit, otters, renderer, el)
    cinema.play(kind, done)
  }
  const dropCine = () => {
    const p = pending
    pending = null
    return p
  }

  // ——— le pointeur
  const unbind = bindPointer(el, renderer.domElement, rig, {
    pettable: () => [mother.rig.root, ...['amie', 'cousin', 'grandmere', 'sucree', 'sainte', 'drag'].flatMap(k => (props[k] ?? []).map(p => p.obj))].map(o => o.userData.hit as THREE.Object3D),
    placeAt(hit, go) {
      const { arena, plane } = ctx.places
      if (!onVenue) return false
      // vu du plateau, on monte dans le biplan ou on entre dans l'arène
      let v: Venue | null = null
      if (state.venue === 'none') v = plane && hit(plane) ? 'avion' : arena && hit(arena) ? 'arene' : null
      if (!v || v === state.venue) return false
      if (go) onVenue(v)
      return true
    },
    busy: () => !!stage?.active || !!cinema?.active,
    steer: { active: () => state.venue === 'avion' && flight.active, set: (x, y) => flight.steer(x, y) },
    pet(e, strong) {
      if (strong) {
        state.hop = 1
        // la bande saute en chaîne, une loutre après l'autre
        ;(props.amie ?? []).forEach((p, k) => { p.obj.userData.hopAt = performance.now() + 140 * (k + 1) })
      }
      ripples.ring(mother.rig.root)
      state.squish = 1
      onPet?.(e.clientX, e.clientY)
    },
  })

  // ——— la boucle
  let raf = 0, last = performance.now(), nextRip = 0, frames = 0
  const loop = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000)
    quality.frame(t - last)
    if (lowPower) renderer.shadowMap.needsUpdate = frames++ % 3 === 0
    last = t
    clock = t
    // une animation va commencer : on ne montre pas le plateau entre les deux
    if (pending) {
      raf = requestAnimationFrame(loop)
      return
    }
    // pendant une animation d'histoire, ou un combat, on ne dessine qu'elle
    if (cinema?.active) {
      cinema.frame(dt)
      if (onReady) { onReady(); onReady = undefined }
      raf = requestAnimationFrame(loop)
      return
    }
    if (stage?.active) {
      stage.frame(dt)
      raf = requestAnimationFrame(loop)
      return
    }
    mother.update(state, props, gaze, t, dt)
    water.update(t)
    ambience.update(t)
    rig.update(dt)
    if (Math.abs(gTarget - state.G) > 1e-4 || Math.abs(recoil.vel) > 1e-4) {
      // la mare s'élargit et la caméra recule tout de suite, comme montée sur un ressort amorti :
      // arrivée douce, et une nouvelle loutre en chemin ne casse pas le mouvement (~1 s)
      const w = 4.5
      recoil.vel += (w * w * (gTarget - state.G) - 2 * w * recoil.vel) * dt
      state.G += recoil.vel * dt
      if (Math.abs(gTarget - state.G) < 1e-4 && Math.abs(recoil.vel) < 1e-4) { state.G = gTarget; recoil.vel = 0 }
      applyGrowth()
    }
    band.update(props.amie ?? [], mother.rig.root, state.heading, state.G, t, dt, [...(props.sucree ?? []), ...(props.drag ?? [])])
    items.animate(t, dt)
    tide.update(t, dt)
    // la vague emporte le décor, puis il repousse : on met le lot à jour (et une fois après)
    if (tide.active || decorMoves) { decor.flush(); decorMoves = tide.active }
    if (t > nextRip) { if (!ripples.busy()) ripple(false); nextRip = t + 900 + Math.random() * 2200 }
    ripples.update(dt)
    reflection.update(t, rig.yaw, state.G, mother.rig.root.position)
    // aux commandes du biplan : vue cockpit, en perspective
    const plane = ctx.places.plane?.userData.plane as THREE.Object3D | undefined
    if (state.venue === 'avion' && flight.active && plane) {
      flight.place(plane, el.clientWidth / Math.max(1, el.clientHeight), dt)
      sky.show(flight.cam, t)
      renderer.render(scene, flight.cam)
    } else {
      sky.hide()
      renderer.render(scene, rig.cam)
    }
    if (onReady) { onReady(); onReady = undefined }
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  const preload = setTimeout(() => { loadShow().catch(() => { /* réseau : on réessaiera au besoin */ }) }, PRELOAD_MS)
  // trait qui tremble : on re-tire l'épaisseur du contour toutes les 140 ms
  const boil = setInterval(() => { if (!document.hidden) kit.boil() }, 140)

  return {
    sync,
    /** Monte dans le biplan, s'approche de l'arène, ou revient au plateau. */
    setVenue(v: Venue) {
      if (v === state.venue) return
      // monter à bord du biplan, ou en descendre
      const plane = ctx.places.plane?.userData.plane as THREE.Object3D | undefined
      if (v === 'avion') {
        if (!plane) return
        state.venue = v
        rig.focus(null)
        flight.start(plane)
        return
      }
      if (state.venue === 'avion') flight.stop()
      const f = venueFocus(ctx, v)
      if (v !== 'none' && !f) return
      state.venue = v
      rig.focus(f?.pt ?? null, f?.zoom, f?.lift, f?.elevation)
    },
    /** La vague de la grande marée : elle part (true), ou s'est retirée (false). */
    setTide: (on: boolean) => (on ? tide.start() : tide.stop()),
    /** Joue une animation d'histoire, ou la passe (null). */
    cine(kind: CineKind | null, onDone?: () => void) {
      if (!kind) {
        pending = null
        cinema?.stop()
        return
      }
      pending = { kind, done: () => onDone?.() }
      // sans réseau, pas d'animation : le jeu continue
      loadShow().then(startCine, () => dropCine()?.done())
    },
    skipCine: () => { const p = dropCine(); if (p) p.done(); else cinema?.skip() },
    /** Grand portrait d'une loutre de l'équipe. */
    portrait: async (model: string) => {
      const { createPortraits } = await loadShow()
      return disposed ? '' : (portraits ??= createPortraits(kit, otters, renderer))(model, 'hero', true)
    },
    /** Charge de quoi se battre : à attendre avant `battle`. */
    prepare: loadShow,
    /** La scène de combat (construite au premier combat). */
    battle: () => battle()?.api ?? null,
    /** Place prise par l'interface, à droite et en bas (pixels). */
    inset: (right: number, bottom: number, now = false) => rig.inset(right, bottom, now),
    /** Fait tourner la vue d'un quart de tour (dir = 1 ou -1). */
    rotate: (dir: number) => rig.rotate(dir),
    /** Commandes du biplan (boutons tactiles) ; le clavier est lu directement. */
    setFlightInput: (input: Partial<FlightInput>) => { Object.assign(flight.input, input) },
    dispose() {
      disposed = true
      pending = null
      cancelAnimationFrame(raf)
      clearTimeout(preload)
      clearInterval(boil)
      ripples.dispose()
      ro.disconnect()
      unbind()
      const mats = new Set<THREE.Material>()
      scene.traverse(o => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => mats.add(x))
      })
      mats.forEach(m => {
        Object.values(m).forEach(v => { if (v instanceof THREE.Texture) v.dispose() })
        m.dispose()
      })
      flight.dispose()
      stage?.dispose()
      cinema?.stop()
      kit.grad.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
