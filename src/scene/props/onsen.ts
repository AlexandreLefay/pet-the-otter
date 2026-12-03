import * as THREE from 'three'
import { ONSEN_AT } from '../layout'
import { lookFor, type OtterRig } from '../otter'
import { painted } from '../textures'
import { blob } from '../water'
import type { PropCtx, PropDef } from './types'

// ——— L'onsen : un bain chaud à ciel ouvert, au fond du plateau, là où était le casino.
// Un bassin cerclé de rochers, une palissade de bambou, des loutres qui flottent la serviette
// sur la tête, et de la vapeur qui monte en boules d'encre. Trois achats s'y ajoutent : le
// tonneau brûlant, la cascade chaude, les lanternes de pierre (et un canard en bois).
// Les identifiants restent ceux du casino (`casino`, `blackjack`, `roulette`, `chohan`) :
// ils sont dans les sauvegardes. Rien ne s'y joue, on regarde.

/** Emplacement d'un ajout : dans l'onsen s'il existe, sinon sur le plateau. */
const anchorFor = ({ places, scene }: PropCtx, k: string): THREE.Object3D =>
  (places.casino?.userData.anchors as Record<string, THREE.Object3D> | undefined)?.[k] ?? scene

/** Une boule de vapeur : elle monte, gonfle, puis se résorbe en haut. */
interface Puff { m: THREE.Object3D; x: number; z: number; u: number; s: number; h: number }
const steam = (ctx: PropCtx, parent: THREE.Object3D, spots: [number, number][], n: number, s = 0.22, h = 1.5) => {
  const { add, feather } = ctx.kit
  const geo = new THREE.IcosahedronGeometry(1, 1)
  const puffs: Puff[] = []
  for (let k = 0; k < n; k++) {
    const [x, z] = spots[k % spots.length]
    // invisible jusqu'à la première image animée (pendant l'arrivée de l'achat, rien ne l'anime)
    const m = add(geo, feather, parent, [x, 0, z], null, [0.001, 0.001, 0.001])
    m.castShadow = false
    m.receiveShadow = false
    puffs.push({ m, x: x + Math.sin(k * 2.3) * 0.15, z: z + Math.cos(k * 1.7) * 0.15, u: k / n, s: s * (0.8 + ((k * 7) % 5) * 0.08), h })
  }
  return puffs
}
const rise = (puffs: Puff[], t: number, y0: number) => puffs.forEach((p, k) => {
  const u = (p.u + t / 4200) % 1
  p.m.position.set(p.x + Math.sin(u * 4 + k) * 0.12 + u * 0.25, y0 + u * p.h, p.z + Math.cos(u * 3 + k) * 0.08)
  p.m.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, u * 1.25) * Math.PI) * p.s))
})

/** La serviette pliée, posée sur la tête. */
const towel = (ctx: PropCtx, head: THREE.Object3D) => {
  const { add, paperMat, black } = ctx.kit
  const t = new THREE.Group()
  t.position.set(0, 0.3, 0.02)
  t.rotation.set(-0.15, 0, 0.12)
  head.add(t)
  add(new THREE.BoxGeometry(0.34, 0.07, 0.26), paperMat, t, [0, 0, 0])
  add(new THREE.BoxGeometry(0.34, 0.012, 0.012), black, t, [0, 0.037, 0.06], null, null, false)
}

/** Une loutre qui flotte sur le dos, yeux fermés, serviette sur la tête. */
const bather = (ctx: PropCtx, seed: number, parent: THREE.Object3D, x: number, z: number, yaw: number, s = 0.5) => {
  const o = ctx.otters.makeOtter(seed, { ...lookFor(seed), eyes: 'closed', extra: 'none' }, true, true)
  o.root.scale.setScalar(s)
  o.root.position.set(x, 0, z)
  o.root.rotation.y = yaw
  o.root.traverse(c => { c.castShadow = false })
  towel(ctx, o.head)
  parent.add(o.root)
  o.root.userData.base = [x, z, yaw]
  return o
}

/** Le symbole des sources chaudes sur une planchette. */
const signTex = () => painted(128, 160, x => {
  x.fillStyle = '#e9e5de'
  x.fillRect(0, 0, 128, 160)
  x.strokeStyle = '#1b1a18'
  x.lineWidth = 9
  x.lineCap = 'round'
  // le bain
  x.beginPath()
  x.ellipse(64, 112, 38, 22, 0, 0, Math.PI * 2)
  x.stroke()
  // trois fumées
  ;[40, 64, 88].forEach(cx => {
    x.beginPath()
    x.moveTo(cx, 84)
    x.bezierCurveTo(cx - 14, 70, cx + 14, 54, cx, 40)
    x.bezierCurveTo(cx - 12, 30, cx + 8, 22, cx + 2, 14)
    x.stroke()
  })
})

export const ONSEN: Record<string, PropDef> = {
  casino: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, black, tone, stoneTones }, water, scene, spread, places } = ctx
      const slab = tone(0xb9b4ab), wood = tone(0x8f8a83), bamboo = tone(0xd6d1c6), dark = tone(0x57534d)
      // le dallage, en grandes pierres plates
      add(new THREE.CylinderGeometry(2.35, 2.45, 0.16, 10), slab, g, [0, 0.08, 0], [0, 0.2, 0])
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + 0.3
        add(new THREE.BoxGeometry(0.9, 0.006, 0.012), black, g, [Math.cos(a) * 1.85, 0.165, Math.sin(a) * 1.85], [0, -a, 0], null, false)
      }
      // le bassin, et ses rochers tout autour
      const poolGeo = blob(1.25, 1.25, 0.95, 0.6, 48)
      const pool = water.surface(poolGeo, 0.2, 0xd8d4cc)
      water.shoreline(poolGeo, pool)
      g.add(pool)
      for (let k = 0; k < 15; k++) {
        const a = (k / 15) * Math.PI * 2
        const r = 1.36 + ((k * 5) % 3) * 0.05
        const s = 0.22 + ((k * 7) % 4) * 0.05
        add(new THREE.DodecahedronGeometry(s, 0), stoneTones[k % 3], g, [Math.cos(a) * r * 1.25, 0.2, Math.sin(a) * r * 0.95], [k, k * 2, 0], [1.2, 0.6, 1])
      }
      // la palissade de bambou, en arc derrière le bassin
      const fence = new THREE.Group()
      g.add(fence)
      for (let k = 0; k <= 22; k++) {
        const a = Math.PI * (1.05 + (k / 22) * 0.9)
        const h = 1.05 + Math.sin(k * 1.9) * 0.06
        add(new THREE.CylinderGeometry(0.045, 0.045, h, 6), bamboo, fence, [Math.cos(a) * 2.1, 0.16 + h / 2, Math.sin(a) * 1.95])
      }
      ;[0.5, 0.95].forEach(y => {
        for (let k = 0; k < 11; k++) {
          const a0 = Math.PI * (1.05 + (k / 11) * 0.9), a1 = Math.PI * (1.05 + ((k + 1) / 11) * 0.9)
          const p0 = new THREE.Vector3(Math.cos(a0) * 2.16, y, Math.sin(a0) * 2.01), p1 = new THREE.Vector3(Math.cos(a1) * 2.16, y, Math.sin(a1) * 2.01)
          const mid = p0.clone().add(p1).multiplyScalar(0.5)
          const len = p0.distanceTo(p1)
          const bar = add(new THREE.CylinderGeometry(0.025, 0.025, len + 0.02, 5), dark, fence, [mid.x, mid.y, mid.z], [0, 0, Math.PI / 2])
          bar.rotation.y = -Math.atan2(p1.z - p0.z, p1.x - p0.x)
          bar.rotation.order = 'YXZ'
        }
      })
      // une petite remise : un banc, des baquets, et la planchette au symbole fumant
      add(new THREE.BoxGeometry(0.9, 0.06, 0.3), wood, g, [0.15, 0.42, 1.95], [0, -0.1, 0])
      ;[-0.35, 0.35].forEach(dx => add(new THREE.BoxGeometry(0.06, 0.26, 0.24), wood, g, [0.15 + Math.cos(0.1) * dx, 0.29, 1.95 + Math.sin(0.1) * dx], [0, -0.1, 0]))
      ;[[-0.08, 1.93, 0], [0.18, 1.96, 0.13]].forEach(([x, z, y]) => {
        add(new THREE.CylinderGeometry(0.11, 0.09, 0.12, 12), wood, g, [x, 0.51 + y, z])
        add(new THREE.TorusGeometry(0.105, 0.01, 4, 14), dark, g, [x, 0.53 + y, z], [Math.PI / 2, 0, 0], null, false)
      })
      const post = new THREE.Group()
      post.position.set(-1.75, 0.16, 1.2)
      post.rotation.y = 0.5
      g.add(post)
      add(new THREE.BoxGeometry(0.06, 0.9, 0.06), dark, post, [0, 0.45, 0])
      add(new THREE.BoxGeometry(0.44, 0.54, 0.04), wood, post, [0, 0.95, 0])
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.47), new THREE.MeshBasicMaterial({ map: signTex() }))
      face.position.set(0, 0.95, 0.022)
      post.add(face)
      // deux loutres qui trempent, la serviette sur la tête
      const bathers = [bather(ctx, 311, g, -0.45, 0.15, 0.6), bather(ctx, 317, g, 0.5, -0.2, 2.6, 0.46)]
      bathers.forEach(o => { o.root.position.y = 0.2 })
      // la vapeur
      const puffs = steam(ctx, g, [[-0.6, -0.2], [0.3, 0.3], [0.7, -0.4], [-0.1, -0.5], [0.0, 0.5]], 10)
      // emplacements des trois ajouts (remplis quand on les achète)
      const anchors: Record<string, THREE.Group> = {}
      ;([['blackjack', 1.85, 0.3], ['roulette', -1.05, -1.15], ['chohan', 0, 0]] as const).forEach(([k, x, z]) => {
        const a = new THREE.Group()
        a.position.set(x, 0.16, z)
        g.add(a)
        anchors[k] = a
      })
      g.userData.anchors = anchors
      g.userData.bathers = bathers
      g.userData.puffs = puffs
      g.position.set(ONSEN_AT[0], 0, ONSEN_AT[1])
      g.rotation.y = 0.35
      g.scale.setScalar(0.92)
      spread(g, true)
      places.casino = g
      return { obj: g, parent: scene, water: false }
    },
    animate({ gaze }, pr, t) {
      rise(pr.obj.userData.puffs as Puff[], t, 0.22)
      ;(pr.obj.userData.bathers as OtterRig[]).forEach((o, k) => {
        const [x, z, yaw] = o.root.userData.base as number[]
        o.root.position.set(x + Math.sin(t / 5200 + k * 3) * 0.08, 0.2 + Math.sin(t / 1300 + k * 2) * 0.015, z + Math.cos(t / 6100 + k) * 0.06)
        o.root.rotation.y = yaw + Math.sin(t / 7000 + k) * 0.25
        o.root.updateMatrixWorld(true)
        gaze(o.head)
      })
    },
  },

  // le tonneau brûlant : un grand baquet de bois, une loutre dedans jusqu'au menton
  blackjack: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, tone, black } } = ctx
      const wood = tone(0xa39e95), dark = tone(0x57534d)
      add(new THREE.CylinderGeometry(0.5, 0.46, 0.7, 18), wood, g, [0, 0.35, 0])
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        add(new THREE.BoxGeometry(0.008, 0.7, 0.008), black, g, [Math.cos(a) * 0.49, 0.35, Math.sin(a) * 0.49], null, null, false)
      }
      ;[0.15, 0.55].forEach(y => add(new THREE.TorusGeometry(0.495, 0.025, 4, 24), dark, g, [0, y, 0], [Math.PI / 2, 0, 0]))
      add(new THREE.CircleGeometry(0.44, 20), ctx.water.waterMat(0xd8d4cc), g, [0, 0.64, 0], [-Math.PI / 2, 0, 0], null, false)
      // un petit escabeau pour y monter
      ;[0.2, 0.4].forEach((y, k) => add(new THREE.BoxGeometry(0.3, 0.05, 0.16), wood, g, [0, y / 2 + 0.02, 0.62 - k * 0.1], null, [1, 1, 1]))
      // la loutre : sa tête dépasse, serviette comprise
      const head = new THREE.Group()
      head.position.set(0, 0.74, 0.05)
      head.scale.setScalar(0.62)
      g.add(head)
      const h = ctx.otters.makeHead(head, { ...lookFor(421), eyes: 'closed', extra: 'none' }, 421, true)
      towel(ctx, h)
      const puffs = steam(ctx, g, [[0.1, 0], [-0.15, 0.1], [0.05, -0.15]], 5, 0.14, 1.0)
      g.userData.head = head
      g.userData.puffs = puffs
      g.rotation.y = -0.5
      return { obj: g, parent: anchorFor(ctx, 'blackjack'), water: false }
    },
    animate(_ctx, pr, t) {
      rise(pr.obj.userData.puffs as Puff[], t + 900, 0.66)
      const head = pr.obj.userData.head as THREE.Object3D
      head.position.y = 0.74 + Math.sin(t / 1700) * 0.02
      head.rotation.z = Math.sin(t / 2300) * 0.12
    },
  },

  // la cascade chaude : un tuyau de bambou sur un poteau, un filet d'eau dans le bassin
  roulette: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, tone, stoneTones, feather } } = ctx
      const bamboo = tone(0xd6d1c6), dark = tone(0x57534d)
      add(new THREE.DodecahedronGeometry(0.42, 0), stoneTones[1], g, [0, 0.2, 0], [0.3, 0.5, 0], [1.2, 0.8, 1])
      add(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 8), dark, g, [0, 0.95, -0.05])
      const pipe = add(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), bamboo, g, [0.22, 1.62, 0.28], [Math.PI / 2 - 0.25, 0, -0.5])
      pipe.castShadow = true
      ;[-0.2, 0.2].forEach(d => add(new THREE.TorusGeometry(0.065, 0.012, 4, 10), dark, pipe, [0, d, 0], [Math.PI / 2, 0, 0], null, false))
      // le filet d'eau, et l'écume en bas
      const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
      const fall = new THREE.Group()
      fall.position.set(0.47, 0, 0.7)
      g.add(fall)
      const streaks: THREE.Mesh[] = []
      for (let k = 0; k < 6; k++) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), streakMat)
        d.userData.u = k / 6
        d.position.x = (k % 2) * 0.03
        fall.add(d)
        streaks.push(d)
      }
      add(new THREE.CylinderGeometry(0.045, 0.045, 1.36, 6), feather, fall, [0.015, 0.86, 0], null, null, true)
      ;[[-0.1, 0], [0.1, 0.06], [0, -0.1]].forEach(([x, z]) => add(new THREE.SphereGeometry(0.09, 10, 6), feather, fall, [x, 0.2, z], null, [1, 0.5, 1]))
      const puffs = steam(ctx, fall, [[0, 0], [0.1, 0.1]], 4, 0.13, 0.9)
      g.userData.streaks = streaks
      g.userData.puffs = puffs
      return { obj: g, parent: anchorFor(ctx, 'roulette'), water: false }
    },
    animate(_ctx, pr, t) {
      rise(pr.obj.userData.puffs as Puff[], t + 1800, 0.25)
      ;(pr.obj.userData.streaks as THREE.Mesh[]).forEach(d => { d.position.y = 1.5 - ((d.userData.u + t / 700) % 1) * 1.3 })
    },
  },

  // les lanternes de pierre, et un canard en bois qui fait le tour du bassin
  chohan: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, tone, stoneTones, black } } = ctx
      const stone = stoneTones[2], dark = tone(0x6b6863)
      const lantern = (x: number, z: number, s: number) => {
        const l = new THREE.Group()
        l.position.set(x, 0, z)
        l.scale.setScalar(s)
        g.add(l)
        add(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 6), stone, l, [0, 0.06, 0])
        add(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 6), stone, l, [0, 0.37, 0])
        add(new THREE.CylinderGeometry(0.2, 0.16, 0.08, 6), stone, l, [0, 0.66, 0])
        add(new THREE.BoxGeometry(0.24, 0.22, 0.24), stone, l, [0, 0.81, 0])
        ;[0, Math.PI / 2].forEach(r => add(new THREE.BoxGeometry(0.12, 0.12, 0.25), dark, l, [0, 0.81, 0], [0, r, 0], null, false))
        add(new THREE.ConeGeometry(0.3, 0.2, 6), stone, l, [0, 1.02, 0])
        add(new THREE.SphereGeometry(0.055, 8, 6), stone, l, [0, 1.14, 0])
      }
      lantern(-1.95, 0.55, 1)
      lantern(1.05, -1.75, 0.85)
      // le canard en bois
      const duck = new THREE.Group()
      g.add(duck)
      const wood = tone(0xe4e1da)
      add(new THREE.SphereGeometry(0.11, 12, 8), wood, duck, [0, 0.05, 0], null, [1.4, 0.8, 1])
      add(new THREE.SphereGeometry(0.07, 12, 8), wood, duck, [0.1, 0.16, 0])
      add(new THREE.ConeGeometry(0.03, 0.08, 6), dark, duck, [0.19, 0.15, 0], [0, 0, -Math.PI / 2])
      ;[-1, 1].forEach(sd => add(new THREE.SphereGeometry(0.012, 6, 4), black, duck, [0.14, 0.19, sd * 0.045], null, null, false))
      add(new THREE.ConeGeometry(0.05, 0.08, 6), wood, duck, [-0.15, 0.1, 0], [0, 0, 1.2])
      g.userData.duck = duck
      return { obj: g, parent: anchorFor(ctx, 'chohan'), water: false }
    },
    animate(_ctx, pr, t) {
      const duck = pr.obj.userData.duck as THREE.Object3D
      const a = t / 9000
      duck.position.set(Math.cos(a) * 0.95, 0.05 + Math.sin(t / 700) * 0.01, Math.sin(a) * 0.7)
      duck.rotation.set(Math.sin(t / 900) * 0.08, -a - Math.PI / 2, 0)
    },
  },
}
