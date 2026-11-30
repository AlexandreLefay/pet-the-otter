import { LOW_POWER } from '../quality'
import * as THREE from 'three'
import { INK } from '../kit'
import { lookFor, type OtterRig, type Pup } from '../otter'
import type { PropDef } from './types'

// ——— La famille et les amies : la bande qui flotte en radeau (la première tient la patte de
// la mère), le cousin à chapeau, le jumeau du bébé, la grand-mère et la sainte loutre.

const UP = new THREE.Vector3(0, 1, 0)
const wp = new THREE.Vector3(), wq = new THREE.Vector3()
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
    build({ kit: { add, bowMat }, otters, scene, state }) {
      const o = otters.makeOtter(41, { ...lookFor(41), extra: 'none', eyes: 'open' })
      o.root.scale.setScalar(0.9)
      // le chapeau du cousin
      add(new THREE.CylinderGeometry(0.15, 0.17, 0.22, 20), bowMat, o.head, [0, 0.42, -0.02], [-0.15, 0, 0.15])
      add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 24), bowMat, o.head, [0, 0.31, 0], [-0.15, 0, 0.15])
      o.root.userData.rig = o
      o.root.position.set(2.6 * state.G, 0, -1.6 * state.G)
      return { obj: o.root, parent: scene, water: true }
    },
    animate({ state: { G }, gaze }, pr, t) {
      // le cousin dérive tout seul, en tournant lentement sur lui-même
      pr.obj.position.set(2.6 * G + Math.sin(t / 5200) * 0.4, Math.sin(t / 800) * 0.03, -1.6 * G + Math.cos(t / 6100) * 0.3)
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
