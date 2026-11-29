import * as THREE from 'three'
import { INK } from '../kit'
import type { PropDef } from './types'

// ——— Ce que porte la mère (et ce qui flotte autour d'elle) : nœud papillon, lunettes,
// écharpe, couronne d'algues, collier, monocle, cape, la plume qui la chatouille, les galets
// qu'elle jongle et la berceuse au-dessus des bébés.

// position d'une patte avant (le coussinet), dans le repère du corps de la mère
const pawA = new THREE.Vector3(), pawB = new THREE.Vector3()
const pawPoint = (arm: THREE.Object3D, body: THREE.Object3D, out: THREE.Vector3) =>
  body.worldToLocal(arm.localToWorld(out.set(0, 0.24, 0)))

export const WEARABLES: Record<string, PropDef> = {
  noeud: {
    cap: 1,
    build({ kit: { add, bowMat }, mom }, _i, g) {
      ;[-1, 1].forEach(sd => add(new THREE.ConeGeometry(0.08, 0.15, 12), bowMat, g, [sd * 0.08, 0, 0], [0, 0, sd * Math.PI / 2]))
      add(new THREE.SphereGeometry(0.04, 10, 8), bowMat, g, [0, 0, 0.01])
      g.position.set(0, -0.31, 0.12)
      return { obj: g, parent: mom.head, water: false }
    },
  },

  lunettes: {
    cap: 1,
    build({ kit: { add, black }, mom }, _i, g) {
      const lensGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20)
      ;[-1, 1].forEach(sd => add(lensGeo, black, g, [sd * 0.13, 0, 0], [Math.PI / 2, 0, 0], [0.9, 1, 0.9], false))
      add(new THREE.BoxGeometry(0.08, 0.02, 0.02), black, g, [0, 0.02, 0], null, null, false)
      g.position.set(0, 0.06, 0.31)
      return { obj: g, parent: mom.head, water: false }
    },
  },

  plume: {
    cap: 1,
    build({ kit: { black, grad }, mom }, _i, g) {
      // une plume d'oie dessinée à l'encre : un étendard blanc un peu courbé, asymétrique,
      // la tige au milieu, quelques barbes, et le tuyau nu en bas
      const L = 0.62
      const bend = (y: number) => 0.1 * (y / L) ** 2 // la plume se courbe vers l'arrière
      const vane = new THREE.Shape()
      vane.moveTo(0, 0.06)
      vane.bezierCurveTo(0.1, 0.16, 0.1, 0.46, 0.012, L)
      vane.bezierCurveTo(-0.055, 0.5, -0.068, 0.22, 0, 0.06)
      const geo = new THREE.ShapeGeometry(vane, 20)
      const pos = geo.attributes.position
      for (let k = 0; k < pos.count; k++) pos.setZ(k, bend(pos.getY(k)))
      geo.computeVertexNormals()
      const leaf = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide }))
      leaf.castShadow = true
      g.add(leaf)
      // tube d'encre le long d'une suite de points (contour, tige, barbes)
      const stroke = (pts: THREE.Vector3[], r: number, closed = false) =>
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length * 3, r, 3, closed), black))
      stroke(vane.getPoints(24).slice(0, -1).map(v => new THREE.Vector3(v.x, v.y, bend(v.y))), 0.0055, true)
      stroke([-0.12, 0.06, 0.3, L].map((y, k) => new THREE.Vector3(k === 3 ? 0.012 : 0, y, bend(y))), 0.009)
      // barbes : de fins traits obliques qui partent de la tige
      for (let k = 0; k < 6; k++) {
        const y = 0.14 + k * 0.075
        const w = Math.sin((y / L) * Math.PI) * 0.75
        ;[[0.08 * w, 0.06], [-0.05 * w, 0.05]].forEach(([dx, dy]) =>
          stroke([new THREE.Vector3(0, y, bend(y)), new THREE.Vector3(dx, y + dy, bend(y + dy))], 0.0035))
      }
      g.scale.setScalar(1.15)
      g.position.set(0.3, 1.4, 0.6)
      return { obj: g, parent: mom.root, water: false }
    },
    animate({ state, ripple }, pr, t, dt) {
      // de temps en temps la plume descend lui chatouiller le ventre (plus souvent avec plusieurs plumes)
      if (t > state.nextTickle) {
        state.tickleUntil = t + 900
        state.nextTickle = t + 900 + 4500 / (1 + 0.2 * ((state.owned.plume || 1) - 1))
        ripple(false)
      }
      const o = pr.obj
      const tick = t < state.tickleUntil
      const tx = tick ? 0.35 : 0.3, ty = tick ? 0.75 + Math.sin(t / 45) * 0.05 : 1.4 + Math.sin(t / 700) * 0.12
      const k = Math.min(1, dt * 6)
      o.position.x += (tx - o.position.x) * k
      o.position.y += (ty - o.position.y) * k
      o.position.z += ((tick ? 0.1 : 0.6) - o.position.z) * k
      o.rotation.set(tick ? Math.sin(t / 40) * 0.5 : 0.3, t / 1500, tick ? 1.2 : 0.4 + Math.sin(t / 900) * 0.3)
      if (tick) state.squish = Math.max(state.squish, 0.5 + Math.random() * 0.5)
    },
  },

  galet: {
    cap: 3,
    build({ kit: { addPeb, stoneTones }, mom }, i, g) {
      addPeb(i % 5, stoneTones[(i + 1) % 3], g, [0, 0, 0], [0, i, 0], [0.62, 0.56, 0.6])
      g.position.set(0.2, 0.7, 0)
      return { obj: g, parent: mom.body, water: false }
    },
    animate({ props, mom }, pr, t) {
      // elle jongle juste au-dessus de ses pattes (et du bébé qu'elle serre) : chaque galet
      // monte en arc d'une patte à l'autre, puis revient plus bas, comme une « douche » de jongleur
      const n = props.galet.length
      const ph = (t / 1500 + pr.i / n) % 1
      pawPoint(mom.paws[0], mom.body, pawA)
      pawPoint(mom.paws[1], mom.body, pawB)
      const high = ph < 0.5
      const u = high ? ph * 2 : (ph - 0.5) * 2
      const [from, to] = high ? [pawA, pawB] : [pawB, pawA]
      pr.obj.position.lerpVectors(from, to, u)
      // assez haut pour passer au-dessus du bébé, un peu plus écarté que les pattes
      pr.obj.position.y += 0.32 + Math.sin(u * Math.PI) * (high ? 0.5 : 0.08)
      pr.obj.position.z *= 1.5
      const a = ph * Math.PI * 2
      pr.obj.rotation.set(a * 1.5, a, a * 2)
    },
  },

  echarpe: {
    cap: 1,
    build({ kit: { add, tone }, mom }, _i, g) {
      // écharpe tricotée autour du cou de la mère, un pan qui pend
      add(new THREE.TorusGeometry(0.27, 0.07, 8, 24), tone(0xd6d1c6), g, [0, 0, 0], [0, Math.PI / 2, 0.3], [1, 1, 0.8])
      add(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), tone(0xd6d1c6), g, [-0.05, 0.12, 0.25], [0.3, 0, 1.2])
      g.position.set(0.84, 0.36, 0)
      return { obj: g, parent: mom.body, water: false }
    },
  },

  couronne: {
    cap: 1,
    build({ kit: { add, tone }, mom }, _i, g) {
      // couronne d'algues : un anneau et des brins dressés
      const algae = tone(0xb9b4aa)
      add(new THREE.TorusGeometry(0.22, 0.035, 6, 20), algae, g, [0, 0, 0], [Math.PI / 2, 0, 0])
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2
        add(new THREE.ConeGeometry(0.04, 0.17, 6), algae, g, [Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.2], [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25])
      }
      g.position.set(0, 0.31, -0.04)
      g.rotation.x = -0.3
      return { obj: g, parent: mom.head, water: false }
    },
  },

  collier: {
    cap: 1,
    build({ kit: { add, tone, petalGeo }, mom }, _i, g) {
      // collier de coquillages sous le menton
      for (let k = 0; k < 5; k++) {
        const a = -1.1 + (k / 4) * 2.2
        add(petalGeo, tone(0xefe9dd), g, [Math.sin(a) * 0.3, -Math.cos(a) * 0.09, Math.cos(a) * 0.08], null, [0.8, 0.65, 0.6])
      }
      g.position.set(0, -0.29, 0.1)
      return { obj: g, parent: mom.head, water: false }
    },
  },

  berceuse: {
    cap: 1,
    build({ mom }, _i, g) {
      // notes de musique qui montent au-dessus des bébés
      for (let k = 0; k < 4; k++) {
        const n = new THREE.Group()
        const m = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0 })
        const headN = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), m)
        headN.scale.set(1.3, 0.9, 0.6)
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), m)
        stem.position.set(0.07, 0.11, 0)
        n.add(headN, stem)
        n.userData.phase = k / 4
        n.userData.mat = m
        g.add(n)
      }
      return { obj: g, parent: mom.root, water: false }
    },
    animate(_ctx, pr, t) {
      pr.obj.children.forEach((n, k) => {
        const ph = (t / 3200 + (n.userData.phase as number)) % 1
        n.position.set(0.2 + Math.sin(ph * 6 + k) * 0.25, 0.9 + ph * 1.3, Math.cos(ph * 5 + k) * 0.2)
        n.rotation.z = Math.sin(ph * 8) * 0.3
        ;(n.userData.mat as THREE.MeshBasicMaterial).opacity = Math.sin(ph * Math.PI) * 0.85
      })
    },
  },

  cape: {
    cap: 1,
    build({ kit: { add, tone, stoneTones }, mom }, _i, g) {
      // une cape sombre qui flotte à la surface, attachée au cou, et ondule derrière elle
      const sh = new THREE.Shape()
      sh.moveTo(0.85, 0.22)
      sh.bezierCurveTo(0.2, 0.75, -0.9, 0.95, -1.5, 0.75)
      sh.bezierCurveTo(-1.7, 0.2, -1.7, -0.2, -1.5, -0.75)
      sh.bezierCurveTo(-0.9, -0.95, 0.2, -0.75, 0.85, -0.22)
      sh.lineTo(0.85, 0.22)
      const cloth = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), tone(0x45433f))
      cloth.rotation.x = -Math.PI / 2
      cloth.position.y = 0.05
      cloth.receiveShadow = true
      g.add(cloth)
      add(new THREE.SphereGeometry(0.06, 10, 8), stoneTones[0], mom.body, [0.84, 0.5, 0])
      g.userData.cloth = cloth
      return { obj: g, parent: mom.root, water: true }
    },
    animate(_ctx, pr, t) {
      ;(pr.obj.userData.cloth as THREE.Mesh).scale.set(1 + Math.sin(t / 900) * 0.03, 1 + Math.sin(t / 650) * 0.06, 1)
    },
  },

  monocle: {
    cap: 1,
    build({ kit: { add, black, ringGeo }, mom }, _i, g) {
      add(ringGeo, black, g, [0, 0, 0], null, [2.5, 2.5, 1], false)
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.32, 4), black)
      chain.position.set(0.1, -0.17, -0.02)
      chain.rotation.z = 0.5
      g.add(chain)
      g.position.set(0.125, 0.055, 0.315)
      return { obj: g, parent: mom.head, water: false }
    },
  },
}
