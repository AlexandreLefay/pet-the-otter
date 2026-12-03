import * as THREE from 'three'
import { MAX_BOATS, placeBoat } from '../boats'
import { PADS, PARASOLS, ROCKS, SLAB } from '../layout'
import { lookFor, type OtterRig } from '../otter'
import { blob, ribbon } from '../water'
import type { PropDef } from './types'

// ——— Le décor qu'on achète : rochers, nénuphars, bateaux en papier, parasols, phare, moulin,
// arc-en-ciel, rivière, cascade, et la mare des voisins.

// bateau en papier : coque trapézoïdale et voile triangulaire, extrudées
const boatShape = new THREE.Shape([new THREE.Vector2(-0.32, 0.1), new THREE.Vector2(0.32, 0.1), new THREE.Vector2(0.2, -0.04), new THREE.Vector2(-0.2, -0.04)])
const sailShape = new THREE.Shape([new THREE.Vector2(-0.16, 0.1), new THREE.Vector2(0.16, 0.1), new THREE.Vector2(0, 0.36)])
const padGeo = () => new THREE.CylinderGeometry(0.34, 0.34, 0.035, 28, 1, false, 0.35, Math.PI * 2 - 0.7)

export const DECOR: Record<string, PropDef> = {
  rocher: {
    cap: ROCKS.length,
    build({ kit: { add, stone }, scene, spread }, i, g) {
      const [x, z, r] = ROCKS[i]
      add(new THREE.DodecahedronGeometry(r, 0), stone, g, [0, r * 0.35, 0], [0.4, i * 1.7, 0.2], [1.25, 0.65, 1])
      g.position.set(x, 0, z)
      spread(g)
      return { obj: g, parent: scene, water: false }
    },
  },

  nenuphar: {
    cap: PADS.length,
    build({ kit: { add, tone, feather, petalGeo, stoneTones }, scene }, i, g) {
      const [x, z] = PADS[i]
      add(padGeo(), tone(0xedeae3), g, [0, 0, 0], [0, i * 2.1, 0])
      if (i % 2 === 0) {
        // une fleur : cinq pétales ronds autour d'un cœur
        for (let k = 0; k < 5; k++) add(petalGeo, feather, g, [Math.cos(k * 1.26) * 0.075, 0.06, Math.sin(k * 1.26) * 0.075], null, [1, 0.6, 1])
        add(petalGeo, stoneTones[2], g, [0, 0.08, 0], null, [0.6, 0.5, 0.6])
      }
      g.position.set(x, 0.035, z)
      return { obj: g, parent: scene, water: true }
    },
    animate({ state: { G } }, pr, t) {
      // ils dérivent un peu autour de leur place
      const [x, z] = PADS[pr.i]
      pr.obj.position.set(x * G + Math.sin(t / 3100 + pr.i) * 0.18, 0.035, z * G + Math.cos(t / 2700 + pr.i * 2) * 0.14)
      pr.obj.rotation.y = Math.sin(t / 4000 + pr.i) * 0.6
    },
  },

  bateau: {
    cap: MAX_BOATS,
    build({ kit: { add, paperMat }, scene }, _i, g) {
      const hullGeo = new THREE.ExtrudeGeometry(boatShape, { depth: 0.18, bevelEnabled: false })
      hullGeo.translate(0, 0, -0.09)
      const sailGeo = new THREE.ExtrudeGeometry(sailShape, { depth: 0.02, bevelEnabled: false })
      sailGeo.translate(0, 0, -0.01)
      add(hullGeo, paperMat, g, [0, 0, 0])
      add(sailGeo, paperMat, g, [0, 0, 0])
      g.position.set(0, 0.02, 0)
      return { obj: g, parent: scene, water: true }
    },
    animate({ state }, pr, t) {
      placeBoat(pr.obj, pr.i, t, state.G, state.owned)
    },
  },

  parasol: {
    cap: PARASOLS.length,
    build({ kit: { add, black, paperMat }, scene, spread }, i, g) {
      const [x, z] = PARASOLS[i]
      add(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), black, g, [0, 0.75, 0], null, null, false)
      add(new THREE.ConeGeometry(0.8, 0.34, 8, 1, true), paperMat, g, [0, 1.5, 0])
      // rayures du parasol : des baleines à l'encre
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.86, 4), black)
        rib.position.set(Math.cos(a) * 0.4, 1.5, Math.sin(a) * 0.4)
        rib.lookAt(new THREE.Vector3(Math.cos(a) * 0.8, 1.33, Math.sin(a) * 0.8))
        rib.rotateX(Math.PI / 2)
        g.add(rib)
      }
      g.position.set(x, 0, z)
      g.rotation.z = (i ? -1 : 1) * 0.12
      spread(g, true)
      return { obj: g, parent: scene, water: false }
    },
  },

  phare: {
    cap: 1,
    build({ kit: { add, stone, paperMat, bowMat, stoneTones }, scene, spread }, _i, g) {
      // un phare sur son rocher, au bord de la flaque ; son faisceau tourne
      add(new THREE.DodecahedronGeometry(0.6, 0), stone, g, [0, 0.15, 0], null, [1.3, 0.5, 1.1])
      add(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 16), paperMat, g, [0, 1.0, 0])
      ;[0.6, 1.1].forEach(y => add(new THREE.CylinderGeometry(0.262 - y * 0.06, 0.27 - y * 0.06, 0.16, 16), bowMat, g, [0, y, 0]))
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 12), stoneTones[2], g, [0, 1.86, 0])
      add(new THREE.ConeGeometry(0.24, 0.22, 12), bowMat, g, [0, 2.08, 0])
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }))
      beam.geometry.translate(0, -1.6, 0)
      beam.rotation.z = Math.PI / 2
      const pivot = new THREE.Group()
      pivot.position.y = 1.86
      pivot.add(beam)
      g.add(pivot)
      g.userData.beam = pivot
      g.position.set(4.8, 0, -2.3)
      // plus grand que nature : à côté de l'atelier, il doit rester le phare
      g.scale.setScalar(1.45)
      spread(g, true)
      return { obj: g, parent: scene, water: false }
    },
    animate(_ctx, pr, t) {
      // il tourne ; de temps en temps il s'arrête, et cherche là-haut
      const beam = pr.obj.userData.beam as THREE.Object3D
      const k = (t / 1000) % 41
      const up = k > 35 ? Math.min(1, (k - 35) / 1.4) * Math.min(1, (41 - k) / 1.4) : 0
      beam.rotation.set(0, (t - Math.max(0, k - 35) * 1000) / 1800, up * 0.95, 'YXZ')
    },
  },

  moulin: {
    cap: 1,
    build({ kit: { add, black, paperMat, bowMat, stoneTones }, scene, spread }, _i, g) {
      // un petit moulin au bord de la flaque ; sa roue tourne dans l'eau
      add(new THREE.BoxGeometry(0.9, 0.8, 0.8), paperMat, g, [0, 0.4, 0])
      add(new THREE.ConeGeometry(0.75, 0.5, 4), bowMat, g, [0, 1.05, 0], [0, Math.PI / 4, 0])
      add(new THREE.BoxGeometry(0.2, 0.3, 0.02), black, g, [0, 0.25, 0.41], null, null, false)
      const wheel = new THREE.Group()
      wheel.position.set(0.62, 0.38, 0)
      g.add(wheel)
      add(new THREE.TorusGeometry(0.42, 0.035, 6, 24), stoneTones[2], wheel, [0, 0, 0], [0, Math.PI / 2, 0])
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        add(new THREE.BoxGeometry(0.16, 0.06, 0.2), paperMat, wheel, [0, Math.cos(a) * 0.42, Math.sin(a) * 0.42], [a, 0, 0])
      }
      g.userData.wheel = wheel
      g.position.set(-4.7, 0, 1.0)
      g.rotation.y = 0.6
      spread(g, true)
      return { obj: g, parent: scene, water: false }
    },
    animate(_ctx, pr, t) {
      ;(pr.obj.userData.wheel as THREE.Object3D).rotation.x = -t / 1400
    },
  },

  arcenciel: {
    cap: 1,
    build({ kit: { add, black, feather }, scene, spread }, _i, g) {
      // un arc-en-ciel léger : trois bandes fines et translucides, cernées d'un trait d'encre fin,
      // et deux petits nuages à ses pieds
      ;[0xffffff, 0xe2ded6, 0xc9c4ba].forEach((c, k) => {
        g.add(new THREE.Mesh(new THREE.TorusGeometry(2.9 - k * 0.14, 0.07, 6, 72, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 })))
      })
      ;[2.99, 2.53].forEach(r => g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 4, 72, Math.PI), black)))
      ;[-2.75, 2.75].forEach(x => {
        const cloud = new THREE.Group()
        ;[[0, 0, 0, 0.32], [0.3, -0.05, 0.05, 0.24], [-0.28, -0.06, 0.04, 0.22]].forEach(([dx, dy, dz, r]) =>
          add(new THREE.SphereGeometry(r, 14, 10), feather, cloud, [dx, dy, dz]))
        cloud.position.set(x, 0.18, 0)
        g.add(cloud)
      })
      g.rotation.y = Math.PI / 4 // il enjambe la mare, face à la caméra
      spread(g, true)
      return { obj: g, parent: scene, water: false }
    },
    animate({ state }, pr) {
      pr.obj.scale.setScalar(state.G)
    },
  },

  riviere: {
    cap: 1,
    build({ water, scene, places }, _i, g) {
      // un bras de rivière qui arrive par l'arrière et se jette dans la flaque
      const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-8.25, 0, -5.4), new THREE.Vector3(-6.0, 0, -4.2), new THREE.Vector3(-3.4, 0, -2.5), new THREE.Vector3(-1.8, 0, -1.2)])
      g.add(water.surface(ribbon(path, k => 0.55 + 0.25 * Math.sin(k * 0.5) + (k / 40) * 0.3), 0.018))
      places.river = g
      return { obj: g, parent: scene, water: true }
    },
  },

  cascade: {
    cap: 1,
    build({ kit: { add, black, feather }, water, plateau }, _i, g) {
      // le ruisseau suit le plateau jusqu'au bord avant-droit, puis tombe dans le vide
      const ex = SLAB / 2, ez = 4.6
      const path = new THREE.CatmullRomCurve3([new THREE.Vector3(2.4, 0, 0.6), new THREE.Vector3(4.8, 0, 1.8), new THREE.Vector3(6.9, 0, 3.6), new THREE.Vector3(ex + 0.2, 0, ez)])
      const stream = water.surface(ribbon(path, k => 0.32 + 0.1 * Math.sin(k * 0.6) + (k / 40) * 0.25), 0.019)
      stream.receiveShadow = false
      g.add(stream)
      // la chute d'eau, accrochée à la tranche du plateau
      const fall = new THREE.Group()
      fall.position.set(ex, 0, ez)
      fall.rotation.y = Math.PI / 2
      g.add(fall)
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 9), new THREE.MeshBasicMaterial({ color: 0xe6e2da, side: THREE.DoubleSide }))
      sheet.position.set(0, -4.5, 0.06)
      fall.add(sheet)
      ;[-0.48, 0.48].forEach(x => {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 9), black)
        edge.position.set(x, -4.5, 0.07)
        fall.add(edge)
      })
      // traits d'eau qui descendent le long de la chute
      const streaks: THREE.Mesh[] = []
      const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
      for (let k = 0; k < 10; k++) {
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.6 + (k % 3) * 0.3), streakMat)
        d.position.set(-0.36 + (k % 5) * 0.18, 0, 0.08)
        d.userData.u = k / 10
        fall.add(d)
        streaks.push(d)
      }
      // écume au départ de la chute
      ;[[-0.3, 0.1], [0.05, 0.16], [0.35, 0.08]].forEach(([x, z]) => add(new THREE.SphereGeometry(0.15, 12, 8), feather, fall, [x, 0.06, z], null, [1, 0.6, 1]))
      g.userData.streaks = streaks
      return { obj: g, parent: plateau, water: true }
    },
    animate(_ctx, pr, t) {
      ;(pr.obj.userData.streaks as THREE.Mesh[]).forEach(d => {
        d.position.y = -0.2 - ((d.userData.u + t / 1400) % 1) * 8.5
      })
    },
  },

  voisins: {
    cap: 1,
    build({ water, otters, scene, spread }, _i, g) {
      // les voisins : leur propre petite flaque, juste à côté, et trois loutres
      const poolGeo = blob(1.1, 1.4, 1, 1.7)
      const pool = water.surface(poolGeo, 0.02)
      water.shoreline(poolGeo, pool)
      g.add(pool)
      const trio: OtterRig[] = []
      ;[[-0.6, 0.2], [0.5, -0.3], [0.2, 0.55]].forEach(([x, z], k) => {
        const o = otters.makeOtter(201 + k * 7, lookFor(201 + k * 7), true, true)
        o.root.scale.setScalar(0.62)
        o.root.position.set(x, 0, z)
        o.root.rotation.y = k * 2.1
        o.root.traverse(c => { c.castShadow = false })
        g.add(o.root)
        trio.push(o)
      })
      g.userData.trio = trio
      g.position.set(1.4, 0, 4.9)
      spread(g, true)
      return { obj: g, parent: scene, water: true }
    },
    animate({ gaze }, pr, t) {
      ;(pr.obj.userData.trio as OtterRig[]).forEach((o, k) => {
        o.root.position.y = Math.sin(t / 900 + k * 2) * 0.03
        o.root.rotation.y = k * 2.1 + Math.sin(t / 5000 + k) * 0.4
        o.root.updateMatrixWorld(true)
        gaze(o.head)
      })
    },
  },
}
