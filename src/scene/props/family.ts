import { LOW_POWER } from '../quality'
import * as THREE from 'three'
import { INK, seeded } from '../kit'
import { lookFor, type OtterRig, type Pup } from '../otter'
import { ENGINEER_AT } from '../layout'
import type { PropDef } from './types'

// ——— La famille et les amies : la bande qui flotte en radeau (la première tient la patte de
// la mère), l'ingénieur au bout du ponton de l'atelier, le jumeau du bébé, la grand-mère, la loutre sucrée
// (beau gosse, sur sa bouée donut), la sainte loutre et la loutre drag (cheveux lisses, faux cils, coquillages).

const UP = new THREE.Vector3(0, 1, 0)
const wp = new THREE.Vector3(), wq = new THREE.Vector3()
/** une étincelle à quatre branches */
const shineGeo = new THREE.ShapeGeometry((() => {
  const s = new THREE.Shape()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, d = i % 2 ? 0.045 : 0.2
    if (i) s.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    else s.moveTo(d, 0)
  }
  return s
})())
const linkGeo = new THREE.CapsuleGeometry(0.05, 1, 4, 10)

export const FAMILY: Record<string, PropDef> = {
  amie: {
    cap: LOW_POWER ? 12 : 24,
    build({ kit: { inkMat }, otters, scene }, i) {
      const look = lookFor(11 + i * 5)
      const o = otters.makeOtter(11 + i * 5, look, i >= 2, true)
      o.root.scale.setScalar(0.78 * look.size)
      // au-delà des six premières, pas d'ombre portée : la mare reste fluide
      if (i >= 6) o.root.traverse(c => { c.castShadow = false })
      o.root.userData.rig = o
      // les pattes qui se tiennent (dessinées entre la mère et la première amie)
      const link = new THREE.Mesh(linkGeo, otters.pawMat)
      link.add(new THREE.Mesh(linkGeo, inkMat))
      link.visible = i === 0
      scene.add(link)
      o.root.userData.link = link
      return { obj: o.root, parent: scene, water: true }
    },
    animate({ state, swims, mom, gaze }, pr, t) {
      // position et cap : calculés par la bande (petits groupes qui dérivent) ; ici le roulis,
      // le petit saut quand on caresse la mère, et la patte tendue vers elle
      const rig = pr.obj.userData.rig as OtterRig
      const hk = Math.max(0, 1 - (performance.now() - (pr.obj.userData.hopAt ?? -1e9)) / 330)
      pr.obj.position.y = Math.sin(t / 900 + pr.i * 1.7) * 0.03 + Math.sin(hk * Math.PI) * 0.14
      pr.obj.rotation.set(Math.sin(t / 1300 + pr.i) * 0.06, (swims.get(pr.obj)?.h ?? state.heading) + Math.sin(t / 2100 + pr.i) * 0.08, 0)
      pr.obj.updateMatrixWorld(true)
      gaze(rig.head)
      const link = pr.obj.userData.link as THREE.Mesh
      if (link.visible) {
        // patte de la mère ↔ patte de l'amie
        mom.body.localToWorld(wp.set(0.35, 0.3, 0.42))
        rig.body.localToWorld(wq.set(0.35, 0.3, -0.42))
        link.position.copy(wp).add(wq).multiplyScalar(0.5)
        link.scale.set(1, Math.max(0.01, wp.distanceTo(wq) - 0.12), 1)
        link.quaternion.setFromUnitVectors(UP, wq.sub(wp).normalize())
      }
    },
  },

  cousin: {
    cap: 1,
    build({ kit: { add, bowMat, tone }, otters, scene, state }) {
      // l'ingénieur, Octave Rivet : il flotte au bout du ponton de l'atelier, lunettes de soudeur sur le front
      const o = otters.makeOtter(41, { ...lookFor(41), extra: 'none', eyes: 'open' })
      o.root.scale.setScalar(0.9)
      add(new THREE.TorusGeometry(0.3, 0.03, 6, 26), tone(0x2f2e2a), o.head, [0, 0.12, 0], [Math.PI / 2 - 0.3, 0, 0])
      ;[-1, 1].forEach(sd => add(new THREE.CylinderGeometry(0.075, 0.08, 0.08, 14), tone(0x57534d), o.head, [sd * 0.09, 0.2, 0.24], [Math.PI / 2 - 0.7, 0, 0]))
      add(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 6), bowMat, o.head, [0.26, 0.16, -0.02], [0.3, 0, 0.9])
      o.root.userData.rig = o
      o.root.position.set(ENGINEER_AT[0] * state.G, 0, ENGINEER_AT[1] * state.G)
      return { obj: o.root, parent: scene, water: true }
    },
    animate({ state: { G }, gaze }, pr, t) {
      // il dérive à peine autour du ponton, en tournant lentement sur lui-même
      pr.obj.position.set(ENGINEER_AT[0] * G + Math.sin(t / 5200) * 0.25, Math.sin(t / 800) * 0.03, ENGINEER_AT[1] * G + Math.cos(t / 6100) * 0.18)
      pr.obj.rotation.set(0, t / 9000, Math.sin(t / 1500) * 0.04)
      pr.obj.updateMatrixWorld(true)
      gaze((pr.obj.userData.rig as OtterRig).head)
    },
  },

  jumeau: {
    cap: 1,
    build({ kit: { tone }, otters, mom }) {
      const tw = otters.makePup(tone(0xbcb6ac), tone(0xf6f2ea))
      tw.g.userData.rig = tw
      tw.g.position.set(-0.02, 0, -0.2)
      tw.g.rotation.y = 0.25
      return { obj: tw.g, parent: mom.chest, water: false }
    },
    animate({ gaze }, pr, t) {
      const rig = pr.obj.userData.rig as Pup
      rig.inner.scale.y = 1 + Math.sin(t / 470 + 1.3) * 0.04
      gaze(rig.head)
      rig.head.rotateX(Math.max(0, Math.sin(t / 2700 + 2)) * 0.25)
    },
  },

  grandmere: {
    cap: 1,
    build({ kit: { add, black, ringGeo }, otters, scene, state }) {
      // la grand-mère : pelage blanchi, lunettes rondes, châle, elle se berce à l'écart
      const o = otters.makeOtter(77, { fur: 0xc9c4ba, pale: 0xfefcf7, paw: 0x9a958c, eyes: 'closed', extra: 'scarf', ear: 0.9, size: 1, feet: 0.3 })
      ;[-1, 1].forEach(sd => add(ringGeo, black, o.head, [sd * 0.125, 0.055, 0.315], null, [2, 2, 1], false))
      add(new THREE.BoxGeometry(0.06, 0.012, 0.012), black, o.head, [0, 0.065, 0.33], null, null, false)
      o.root.scale.setScalar(0.85)
      o.root.userData.rig = o
      o.root.position.set(-2.4 * state.G, 0, 1.9 * state.G)
      return { obj: o.root, parent: scene, water: true }
    },
    animate({ state: { G }, gaze }, pr, t) {
      pr.obj.position.set(-2.4 * G + Math.sin(t / 6000) * 0.3, Math.sin(t / 1100) * 0.03, 1.9 * G + Math.cos(t / 7000) * 0.2)
      pr.obj.rotation.set(Math.sin(t / 1400) * 0.08, 2.4 + Math.sin(t / 5000) * 0.3, 0)
      pr.obj.updateMatrixWorld(true)
      gaze((pr.obj.userData.rig as OtterRig).head)
    },
  },

  sucree: {
    cap: 1,
    build({ kit: { add, black, tone }, otters, scene, state }) {
      // la loutre sucrée : clin d'œil, mèche, lunettes sur le front, chaîne, et un donut pour bouée
      const root = new THREE.Group()
      const o = otters.makeOtter(88, { fur: 0x6f6a63, pale: 0xe9e2d5, paw: 0x504c46, eyes: 'wink', extra: 'none', ear: 0.9, size: 1, feet: 0.6 })
      root.add(o.root)
      o.root.position.set(0, 0.32, 0)
      o.root.rotation.z = 0.2
      const r = seeded(17)
      const dough = tone(0xa39e95), icing = tone(0xfdfbf6)
      const ring = new THREE.Group()
      ring.position.y = 0.2
      add(new THREE.TorusGeometry(0.95, 0.25, 18, 48), dough, ring, [0, 0, 0], [Math.PI / 2, 0, 0])
      // le glaçage dégouline, les vermicelles par-dessus
      const top = new THREE.TorusGeometry(0.95, 0.262, 14, 72)
      const p = top.attributes.position
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getY(i), p.getX(i)), drip = 0.02 + 0.06 * Math.sin(a * 9) + 0.03 * Math.sin(a * 14 + 1)
        if (p.getZ(i) < drip) { p.setZ(i, drip); p.setXY(i, Math.cos(a) * 0.95 + (p.getX(i) - Math.cos(a) * 0.95) * 0.95, Math.sin(a) * 0.95 + (p.getY(i) - Math.sin(a) * 0.95) * 0.95) }
      }
      top.computeVertexNormals()
      add(top, icing, ring, [0, 0, 0], [-Math.PI / 2, 0, 0], null, false)
      const grain = new THREE.CapsuleGeometry(0.022, 0.07, 3, 6)
      for (let i = 0; i < 46; i++) {
        const a = r() * Math.PI * 2, t = 0.35 + r() * 2.4, d = 0.95 + Math.cos(t) * 0.265
        add(grain, r() < 0.5 ? black : tone(0x8f8a83), ring, [Math.cos(a) * d, Math.sin(t) * 0.265, Math.sin(a) * d], [Math.PI / 2, r() * 3, r() * 3], null, false)
      }
      root.add(ring)
      // la mèche, plaquée en arrière
      ;[-0.1, -0.03, 0.05, 0.12].forEach((x, k) => add(new THREE.ConeGeometry(0.07, 0.3, 10), tone(0x3a3935), o.head, [x, 0.33 + (k % 2) * 0.02, 0.1 - k * 0.02], [-0.95, 0, -0.25 + x], [1, 1, 0.7]))
      // les lunettes de soleil, remontées sur le front
      ;[-1, 1].forEach(sd => add(new THREE.SphereGeometry(0.1, 18, 12), black, o.head, [sd * 0.13, 0.21, 0.23], [-0.5, 0, 0], [1.15, 0.85, 0.35], false))
      add(new THREE.BoxGeometry(0.1, 0.02, 0.02), black, o.head, [0, 0.22, 0.26], null, null, false)
      // la chaîne, et son sucre en pendentif
      add(new THREE.TorusGeometry(0.27, 0.022, 6, 32), tone(0xf3f0ea), o.body, [0.8, 0.3, 0], [0, Math.PI / 2, 0.3])
      add(new THREE.BoxGeometry(0.13, 0.13, 0.13), tone(0xffffff), o.body, [0.5, 0.5, 0], [0.4, 0.5, 0.2])
      // des étincelles de charme
      const shines = Array.from({ length: 4 }, () => {
        const s = new THREE.Mesh(shineGeo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide }))
        root.add(s)
        return s
      })
      root.scale.setScalar(0.9)
      root.userData.rig = o
      root.userData.hit = o.root.userData.hit
      root.userData.shines = shines
      root.position.set(2.3 * state.G, 0, 0.1 * state.G)
      return { obj: root, parent: scene, water: true }
    },
    animate({ state: { G }, gaze }, pr, t) {
      // elle se laisse dériver, en prenant la pose
      pr.obj.position.set(2.3 * G + Math.sin(t / 6400) * 0.25, Math.sin(t / 950) * 0.035, 0.1 * G + Math.cos(t / 7300) * 0.2)
      pr.obj.rotation.set(Math.sin(t / 1500) * 0.05, 2.6 + Math.sin(t / 5600) * 0.35, 0)
      pr.obj.updateMatrixWorld(true)
      const rig = pr.obj.userData.rig as OtterRig
      gaze(rig.head)
      // de temps en temps, un petit coup de tête pour la mèche
      const k = (t % 5200) / 620
      if (k < 1) rig.head.rotateZ(Math.sin(k * Math.PI) * 0.35)
      ;(pr.obj.userData.shines as THREE.Mesh[]).forEach((s, i) => {
        const q = (t / 1700 + i * 0.25) % 1, a = i * 2.1 + Math.floor(t / 1700 + i * 0.25) * 1.3
        s.position.set(0.6 + Math.cos(a) * 0.75, 0.75 + (i % 2) * 0.35 + q * 0.2, Math.sin(a) * 0.75)
        s.scale.setScalar(Math.max(0.001, Math.sin(q * Math.PI)))
        s.rotation.set(0, Math.PI / 4 - pr.obj.rotation.y, q * 1.2)
      })
    },
  },

  drag: {
    cap: 1,
    build({ kit: { add, black, tone }, otters, scene, state }) {
      // la loutre drag : longs cheveux lisses, maquillage au ras des cils,
      // et soutien-gorge en coquillages
      const o = otters.makeOtter(212, { fur: 0x86817a, pale: 0xf6f1e8, paw: 0x5f5b55, eyes: 'open', extra: 'none', ear: 0.9, size: 1, feet: 0.9 })
      const h = o.head
      const shadow = tone(0x77726b), hairTone = tone(0x55514b), shell = tone(0xf3efe8)
      ;[-1, 1].forEach(sd => {
        // le maquillage, seulement au ras des cils : un trait d'eye-liner qui file en pointe vers la tempe,
        // une ombre fine juste au-dessus de la paupière, et les faux cils recourbés
        add(new THREE.SphereGeometry(0.06, 16, 8), shadow, h, [sd * 0.128, 0.093, 0.282], [0, 0, sd * 0.15], [0.95, 0.32, 0.3], false)
        add(new THREE.CapsuleGeometry(0.009, 0.075, 2, 6), black, h, [sd * 0.135, 0.083, 0.305], [0, 0, Math.PI / 2 - sd * 0.12], null, false)
        add(new THREE.CapsuleGeometry(0.007, 0.04, 2, 6), black, h, [sd * 0.188, 0.093, 0.29], [0, 0, Math.PI / 2 - sd * 0.75], null, false)
        ;[0, 1, 2].forEach(k => add(new THREE.ConeGeometry(0.011, 0.085, 5), black, h, [sd * (0.1 + k * 0.03), 0.1 + (k === 1 ? 0.01 : 0), 0.3], [0.35, 0, -sd * (0.35 + k * 0.4)], null, false))
      })
      // les cheveux : de vraies mèches, longues et lisses, qui partent de la raie au milieu, épousent le
      // crâne puis tombent jusqu'aux épaules en s'affinant en pointe. Dessous, une calotte comble les
      // espaces entre les mèches : on ne voit jamais le crâne. Le visage (devant, +z) reste dégagé.
      const RX = 0.36, RY = 0.326, RZ = 0.32 // la tête
      /** un point au-dessus du crâne : th depuis le sommet, ph autour (0 = le visage), off = l'épaisseur */
      const skull = (th: number, ph: number, off: number) =>
        new THREE.Vector3(Math.sin(th) * Math.sin(ph) * (RX + off), Math.cos(th) * (RY + off), Math.sin(th) * Math.cos(ph) * (RZ + off))
      // la frange : son bord s'arrondit (plus haut à la raie, plus bas vers les tempes) et finit en
      // mèches pointues de longueurs inégales, écartées de part et d'autre de la raie
      const TIPS = [[-0.86, 0.1], [-0.55, 0.15], [-0.22, 0.09], [0.16, 0.13], [0.5, 0.08], [0.83, 0.14]]
      const fringe = (a: number) => {
        const u = Math.min(1, Math.abs(a) / 1.1)
        let tip = 0
        for (const [c, depth] of TIPS) tip = Math.max(tip, depth * Math.max(0, 1 - Math.abs(a - c) / 0.19) ** 1.4)
        return 0.78 + 0.34 * u * u + tip * (1 - u ** 4)
      }
      // la calotte : le dessus jusqu'à la frange, puis les côtés et l'arrière sans le visage
      const C = 0.03
      const crown = new THREE.SphereGeometry(1, 160, 12, 0, Math.PI * 2, 0, 1)
      const cp = crown.attributes.position as THREE.BufferAttribute, cn = crown.attributes.normal as THREE.BufferAttribute
      for (let i = 0; i < cp.count; i++) {
        const th = Math.acos(Math.min(1, Math.max(-1, cp.getY(i)))), a = Math.atan2(cp.getX(i), cp.getZ(i))
        const t2 = th * fringe(a)
        cp.setXYZ(i, Math.sin(t2) * Math.sin(a), Math.cos(t2), Math.sin(t2) * Math.cos(a))
        cn.setXYZ(i, Math.sin(t2) * Math.sin(a), Math.cos(t2), Math.sin(t2) * Math.cos(a))
      }
      add(crown, hairTone, h, [0, 0, 0], null, [RX + C, RY + C, RZ + C])
      add(new THREE.SphereGeometry(1, 40, 12, Math.PI / 2 + 1.05, Math.PI * 2 - 2.1, 0.9, 1.0), hairTone, h, [0, 0, 0], null, [RX + C, RY + C, RZ + C])
      const strand = (pts: THREE.Vector3[], r = 0.0045) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, r, 4)
      /** une mèche : un ruban épais qui suit le crâne puis tombe, large au milieu, en pointe au bout */
      const lock = (ph: number, down: number, W: number, flare: number) => {
        const path: THREE.Vector3[] = []
        for (let i = 0; i <= 10; i++) {
          const th = 0.08 + (Math.PI / 2 - 0.08) * (i / 10)
          path.push(skull(th, ph, 0.05 + 0.035 * Math.sin(th)))
        }
        const eq = path[path.length - 1].clone(), out = new THREE.Vector3(Math.sin(ph), 0, Math.cos(ph))
        for (let i = 1; i <= 10; i++) {
          const s = i / 10
          path.push(eq.clone().add(new THREE.Vector3(0, -down * s, 0)).addScaledVector(out, flare * s * s))
        }
        const curve = new THREE.CatmullRomCurve3(path)
        const M = 40, K = 10, pos: number[] = [], idx: number[] = []
        const line: THREE.Vector3[] = []
        const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), q = new THREE.Vector3()
        for (let i = 0; i <= M; i++) {
          const t = i / M, p = curve.getPointAt(t)
          curve.getTangentAt(t, T)
          N.set(p.x, Math.max(0, p.y), p.z).normalize()
          N.addScaledVector(T, -N.dot(T)).normalize()
          B.crossVectors(T, N).normalize()
          const w = W * Math.min(1, 0.45 + 1.6 * t) * (t > 0.62 ? Math.pow(Math.max(0, (1 - t) / 0.38), 0.75) : 1)
          const d = 0.012 + 0.045 * (w / W)
          for (let k = 0; k < K; k++) {
            const a = (k / K) * Math.PI * 2
            q.copy(p).addScaledVector(B, Math.cos(a) * w / 2).addScaledVector(N, Math.sin(a) * d / 2)
            pos.push(q.x, q.y, q.z)
          }
          if (t > 0.12 && t < 0.9) line.push(p.clone().addScaledVector(N, d / 2 + 0.003).addScaledVector(B, w * 0.12))
        }
        for (let i = 0; i < M; i++) for (let k = 0; k < K; k++) {
          const a0 = i * K + k, a1 = i * K + (k + 1) % K, b0 = a0 + K, b1 = a1 + K
          idx.push(a0, b0, a1, a1, b0, b1)
        }
        // les deux bouts fermés
        const root = pos.length / 3, start = curve.getPointAt(0)
        pos.push(start.x, start.y, start.z)
        for (let k = 0; k < K; k++) idx.push(root, (k + 1) % K, k)
        const tip = pos.length / 3, end = curve.getPointAt(1)
        pos.push(end.x, end.y, end.z)
        for (let k = 0; k < K; k++) idx.push(tip, M * K + k, M * K + (k + 1) % K)
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
        g.setIndex(idx)
        g.computeVertexNormals()
        return { g, line }
      }
      const rh = seeded(44)
      ;[-1, 1].forEach(sd => {
        for (let k = 0; k < 8; k++) {
          // de la tempe (près du visage, les plus longues) jusqu'à l'arrière de la tête
          const f = k / 7
          const ph = sd * (1.02 + f * (Math.PI - 1.02) + (rh() - 0.5) * 0.06)
          const { g, line } = lock(ph, (0.6 - 0.22 * f) * (0.92 + rh() * 0.16), 0.19, 0.05 + 0.05 * (1 - f))
          add(g, hairTone, h, [0, 0, 0])
          if (k % 2 === 0) add(strand(line, 0.004), black, h, [0, 0, 0], null, null, false)
        }
      })
      // sur la frange, un trait d'encre suit chaque mèche, de la raie jusqu'à sa pointe
      TIPS.forEach(([c], k) => {
        if (k === 2) return
        const sd = Math.sign(c)
        add(strand(Array.from({ length: 8 }, (_, j) => {
          const s2 = j / 7
          return skull(0.22 + (fringe(c) - 0.3) * s2, sd * 0.04 + (c - sd * 0.04) * s2 ** 0.8, C + 0.004)
        }), 0.0035), black, h, [0, 0, 0], null, null, false)
      })
      // et deux cheveux rebelles qui se dressent près de la raie
      ;[[0.3, 0.12, 1], [0.38, -0.2, 0.8]].forEach(([th, ph, k]) => {
        const base = skull(th, ph, C), up = base.clone().normalize()
        const side = new THREE.Vector3(Math.cos(ph), 0, -Math.sin(ph)).multiplyScalar(Math.sign(ph))
        add(strand([base, base.clone().addScaledVector(up, 0.05 * k).addScaledVector(side, 0.01),
          base.clone().addScaledVector(up, 0.09 * k).addScaledVector(side, 0.04),
          base.clone().addScaledVector(up, 0.1 * k).addScaledVector(side, 0.08)], 0.004), black, h, [0, 0, 0], null, null, false)
      })
      // la raie au milieu, de la frange jusqu'à l'arrière
      add(strand(Array.from({ length: 9 }, (_, j) => {
        const v = -0.85 + (j / 8) * 1.57
        return skull(Math.abs(v), v < 0 ? Math.PI : 0, 0.088)
      }), 0.005), black, h, [0, 0, 0], null, null, false)
      // les oreilles restent sous les cheveux (sinon elles percent la coiffure)
      h.children.filter(c => Math.abs(Math.abs(c.position.x) - 0.27) < 0.01 && Math.abs(c.position.y - 0.23) < 0.01).forEach(c => c.removeFromParent())
      // le soutien-gorge en coquillages : deux coquilles Saint-Jacques, blanches et côtelées, sur la poitrine
      const R = 0.21, SY = 0.6, TH = Math.PI / 2.15
      const cap = new THREE.SphereGeometry(R, 42, 10, 0, Math.PI * 2, 0, TH)
      const pp = cap.attributes.position
      for (let i = 0; i < pp.count; i++) {
        const x = pp.getX(i), z = pp.getZ(i), a = Math.atan2(z, x), rim = Math.hypot(x, z) / R
        // bord festonné et sillons entre les côtes
        const k = 1 + 0.08 * Math.abs(Math.sin(a * 6)) * rim
        pp.setXYZ(i, x * k, pp.getY(i) * (1 - 0.12 * (1 - Math.abs(Math.sin(a * 6))) * rim), z * k)
      }
      cap.computeVertexNormals()
      // les côtes : des traits d'encre qui partent du talon (côté cou) et s'ouvrent en éventail
      const hinge = new THREE.Vector2(R * 0.9, 0)
      const ribAt = (a: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, j) => {
        const p = hinge.clone().lerp(new THREE.Vector2(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02), j / 8)
        const d = Math.min(R * 0.999, p.length())
        return new THREE.Vector3(p.x, Math.sqrt(R * R - d * d) * SY + 0.007, p.y)
      })), 10, 0.0065, 4)
      const ribs = Array.from({ length: 7 }, (_, k) => ribAt(Math.PI + (k / 6 - 0.5) * 2.4))
      ;[-1, 1].forEach(sd => {
        const sh = new THREE.Group()
        sh.position.set(0.17, 0.43, sd * 0.2)
        sh.rotation.set(sd * 0.55, 0, -0.15)
        o.body.add(sh)
        add(cap, shell, sh, [0, 0, 0], null, [1, SY, 1])
        ribs.forEach(g => add(g, black, sh, [0, 0, 0], null, null, false))
        // le petit talon de la coquille, vers le cou
        add(new THREE.BoxGeometry(0.06, 0.05, 0.09), shell, sh, [0.2, 0.02, 0])
      })
      // le cordon qui relie les deux coquilles et fait le tour
      add(new THREE.CapsuleGeometry(0.012, 0.12, 3, 6), black, o.body, [0.19, 0.51, 0], [Math.PI / 2, 0, 0], null, false)
      add(new THREE.TorusGeometry(0.46, 0.014, 6, 40), black, o.body, [0.17, 0.05, 0], [0, Math.PI / 2, 0], [1, 1, 0.92], false)
      // les pattes descendent sur le ventre : les coquillages se voient
      o.paws.forEach(pw => { pw.position.x = -0.18 })
      // des paillettes autour d'elle
      const shines = Array.from({ length: 5 }, () => {
        const sp = new THREE.Mesh(shineGeo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide }))
        o.root.add(sp)
        return sp
      })
      o.root.scale.setScalar(1)
      o.root.userData.rig = o
      o.root.userData.shines = shines
      o.root.position.set(1.2 * state.G, 0, 1.35 * state.G)
      return { obj: o.root, parent: scene, water: true }
    },
    animate({ state: { G }, gaze }, pr, t) {
      // elle défile sur l'eau, lentement, en se tournant vers son public
      pr.obj.position.set(1.2 * G + Math.sin(t / 6800) * 0.3, Math.sin(t / 1000) * 0.035, 1.35 * G + Math.cos(t / 7600) * 0.2)
      pr.obj.rotation.set(Math.sin(t / 1300) * 0.06, 2.1 + Math.sin(t / 5200) * 0.4, 0)
      pr.obj.updateMatrixWorld(true)
      const rig = pr.obj.userData.rig as OtterRig
      gaze(rig.head)
      // de temps en temps, elle rejette ses cheveux en arrière, et une patte se lève : « merci, merci »
      const k = (t % 6400) / 900
      if (k < 1) {
        rig.head.rotateX(-Math.sin(k * Math.PI) * 0.3)
        rig.head.rotateZ(Math.sin(k * Math.PI * 2) * 0.15)
      }
      rig.paws[1].rotation.z = 1.25 + (k < 1 ? Math.sin(k * Math.PI) * 0.9 : 0)
      ;(pr.obj.userData.shines as THREE.Mesh[]).forEach((sp, i) => {
        const q = (t / 1500 + i * 0.2) % 1, a = i * 1.7 + Math.floor(t / 1500 + i * 0.2) * 1.9
        sp.position.set(0.4 + Math.cos(a) * 0.8, 0.8 + (i % 3) * 0.25 + q * 0.2, Math.sin(a) * 0.8)
        sp.scale.setScalar(Math.max(0.001, Math.sin(q * Math.PI)) * 0.8)
        sp.rotation.set(0, Math.PI / 4 - pr.obj.rotation.y, q * 1.4)
      })
    },
  },

  sainte: {
    cap: 1,
    build({ kit: { add, tone }, otters, scene, state }) {
      // la sainte loutre : pelage presque blanc, grande mitre pointue, auréole qui flotte
      const o = otters.makeOtter(613, { fur: 0xd8d3ca, pale: 0xffffff, paw: 0xa9a49b, eyes: 'closed', extra: 'none', ear: 0.9, size: 1, feet: 0.35 })
      const mitre = new THREE.Group()
      mitre.position.set(0, 0.26, -0.03)
      mitre.rotation.x = -0.22
      o.head.add(mitre)
      // la mitre : un grand chapeau en ogive, avec ses deux bandes et ses deux rubans
      const shape = new THREE.Shape()
      shape.moveTo(-0.27, 0)
      shape.lineTo(0.27, 0)
      shape.bezierCurveTo(0.31, 0.32, 0.17, 0.6, 0, 0.82)
      shape.bezierCurveTo(-0.17, 0.6, -0.31, 0.32, -0.27, 0)
      const mitreGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 })
      mitreGeo.translate(0, 0, -0.1)
      mitreGeo.computeVertexNormals()
      add(mitreGeo, tone(0xfbf8f1), mitre, [0, 0, 0])
      const trim = tone(0x8f8a83)
      add(new THREE.BoxGeometry(0.07, 0.68, 0.27), trim, mitre, [0, 0.34, 0], null, null, false)
      add(new THREE.BoxGeometry(0.58, 0.08, 0.27), trim, mitre, [0, 0.05, 0], null, null, false)
      ;[-1, 1].forEach(sd => add(new THREE.BoxGeometry(0.05, 0.3, 0.02), trim, mitre, [sd * 0.12, -0.12, -0.13], [0.2, 0, sd * 0.15]))
      // l'auréole, au-dessus de la mitre
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }))
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.034, 6, 32), new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })))
      halo.rotation.x = Math.PI / 2 - 0.3
      halo.position.set(0, 1.05, -0.06)
      o.head.add(halo)
      o.root.scale.setScalar(0.95)
      o.root.userData.rig = o
      o.root.userData.halo = halo
      o.root.position.set(-2.0 * state.G, 0, -1.15 * state.G)
      return { obj: o.root, parent: scene, water: true }
    },
    animate({ state: { G }, gaze }, pr, t) {
      // elle flotte, sereine, en tournant très lentement ; l'auréole monte et descend
      pr.obj.position.set(-2.0 * G + Math.sin(t / 7000) * 0.3, Math.sin(t / 1200) * 0.04, -1.15 * G + Math.cos(t / 8000) * 0.2)
      pr.obj.rotation.set(Math.sin(t / 1600) * 0.05, -0.6 + t / 20000, 0)
      ;(pr.obj.userData.halo as THREE.Object3D).position.y = 1.05 + Math.sin(t / 700) * 0.04
      pr.obj.updateMatrixWorld(true)
      gaze((pr.obj.userData.rig as OtterRig).head)
    },
  },
}
