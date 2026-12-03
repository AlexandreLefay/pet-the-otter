import * as THREE from 'three'
import { MOM_LOOK } from '../otter'
import { bannerTexture } from '../textures'
import type { PropDef } from './types'

// ——— La loutre aviatrice : un biplan des années 1950 qui tourne au-dessus du plateau,
// en tirant une banderole « I ♥ OTTER ».

const pilotQ = new THREE.Quaternion()
const FORWARD = new THREE.Euler(0, Math.PI / 2, 0)

export const PLANE: Record<string, PropDef> = {
  avion: {
    cap: 1,
    // il ne tombe pas au milieu de la mare : il arrive directement sur sa boucle, en grandissant
    drop: false,
    build({ kit: { add, black, tone, ringGeo }, otters, scene, places }, _i, g) {
      const plane = new THREE.Group()
      g.add(plane)
      const hull = tone(0xf3f0ea), trim = tone(0x8f8a83)
      // fuselage (le nez vers +x) et capot moteur
      add(new THREE.CapsuleGeometry(0.28, 1.5, 6, 16), hull, plane, [0, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.95])
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.32, 16), trim, plane, [0.86, 0, 0], [0, 0, Math.PI / 2])
      // les deux ailes, reliées par des mâts
      ;[0.36, -0.22].forEach(y => add(new THREE.BoxGeometry(0.62, 0.05, 3.0), hull, plane, [0.25, y, 0]))
      const strutGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.58, 4)
      ;[-1.05, 1.05].forEach(z => [0.05, 0.45].forEach(x => {
        const strut = new THREE.Mesh(strutGeo, black)
        strut.position.set(x, 0.07, z)
        plane.add(strut)
      }))
      // empennage
      add(new THREE.BoxGeometry(0.4, 0.04, 1.0), hull, plane, [-0.95, 0.05, 0])
      add(new THREE.BoxGeometry(0.38, 0.42, 0.04), trim, plane, [-0.98, 0.26, 0], [0, 0, -0.2])
      // train d'atterrissage
      ;[-0.32, 0.32].forEach(z => add(new THREE.SphereGeometry(0.09, 10, 8), black, plane, [0.42, -0.42, z], null, [1, 1, 0.6], false))
      // hélice qui tourne
      const prop = new THREE.Group()
      prop.position.set(1.04, 0, 0)
      plane.add(prop)
      add(new THREE.BoxGeometry(0.03, 0.85, 0.08), black, prop, [0, 0, 0], null, null, false)
      add(new THREE.SphereGeometry(0.07, 10, 8), trim, prop, [0.02, 0, 0])
      // le poste de pilotage, ouvert, derrière les ailes : vue d'en haut, la pilote n'est
      // pas cachée par l'aile supérieure
      const pit = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20), black)
      pit.rotation.x = Math.PI / 2
      pit.position.set(-0.5, 0.25, 0)
      plane.add(pit)
      add(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), tone(0x2a2826), plane, [-0.5, 0.24, 0], null, null, false)
      // la pilote : épaules dans le poste, tête de loutre tournée vers l'avant, lunettes d'aviatrice
      add(new THREE.SphereGeometry(0.2, 14, 10), tone(MOM_LOOK.fur), plane, [-0.5, 0.3, 0], null, [1, 0.6, 1.15])
      const pilot = otters.makeHead(plane, { ...MOM_LOOK, eyes: 'open' }, 77, true)
      pilot.position.set(-0.48, 0.56, 0)
      pilot.rotation.y = Math.PI / 2
      pilot.scale.setScalar(0.66)
      ;[-1, 1].forEach(sd => add(ringGeo, black, pilot, [sd * 0.125, 0.06, 0.3], null, [1.9, 1.9, 1], false))
      add(new THREE.BoxGeometry(0.46, 0.04, 0.04), black, pilot, [0, 0.1, 0.2], null, null, false)
      // l'écharpe flotte derrière elle
      const scarf = new THREE.Group()
      scarf.position.set(-0.6, 0.42, 0)
      plane.add(scarf)
      add(new THREE.BoxGeometry(0.6, 0.04, 0.12), tone(0xd6d1c6), scarf, [-0.3, 0, 0.06])
      // la banderole : deux faces (texte lisible des deux côtés), qui ondulent
      const tex = bannerTexture()
      const bannerGeo = new THREE.PlaneGeometry(3.2, 0.64, 24, 1)
      const banner = new THREE.Group()
      banner.position.set(-3.6, 0.0, 0)
      plane.add(banner)
      // une seule surface, vue des deux côtés : la face avant, et la face arrière avec la texture
      // retournée pour que le texte se lise aussi dans ce sens. (Une deuxième banderole retournée
      // ondulait à l'envers de la première : on en voyait deux.)
      const backTex = tex.clone()
      backTex.wrapS = THREE.RepeatWrapping
      backTex.repeat.x = -1
      backTex.offset.x = 1
      backTex.needsUpdate = true
      document.fonts?.ready.then(() => { backTex.needsUpdate = true }) // redessinée avec la bonne police
      const front = new THREE.Mesh(bannerGeo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }))
      const back = new THREE.Mesh(bannerGeo, new THREE.MeshBasicMaterial({ map: backTex, side: THREE.BackSide }))
      banner.add(front, back)
      // corde entre la queue (x = −1,1) et le bord avant de la banderole (x = −2,0)
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 4), black)
      rope.rotation.z = Math.PI / 2
      rope.position.set(-1.55, 0, 0)
      plane.add(rope)
      plane.scale.setScalar(1.05)
      places.plane = g
      Object.assign(g.userData, { plane, prop, scarf, pilot, banner: bannerGeo, base: bannerGeo.attributes.position.array.slice() })
      return { obj: g, parent: scene, water: false }
    },
    animate({ state: { G, venue }, gaze, flight }, pr, t, dt) {
      // pendant un combat, l'avion s'éloigne : il passerait devant l'arène
      pr.obj.visible = venue !== 'arene'
      const ud = pr.obj.userData
      const { plane, prop, scarf, pilot, banner, base } = ud as {
        plane: THREE.Object3D; prop: THREE.Object3D; scarf: THREE.Object3D; pilot: THREE.Object3D; banner: THREE.PlaneGeometry; base: Float32Array
      }
      const flying = venue === 'avion' && flight.active
      if (flying) {
        flight.update(plane, dt, G)
        // en vol, la pilote regarde droit devant
        pilot.quaternion.setFromEuler(FORWARD)
        ud.landedAt = undefined
      } else {
        // grande boucle au-dessus du plateau ; l'avion s'incline dans le virage
        if (ud.wasFlying) { ud.landedAt = t; ud.fromPos = plane.position.clone(); ud.fromQuat = plane.quaternion.clone() }
        const a = t / 9000
        const rx = 6.2 * G, rz = 4.4 * G
        plane.position.set(Math.cos(a) * rx, 5.4 + Math.sin(t / 1300) * 0.25, Math.sin(a) * rz)
        plane.rotation.set(0, Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx), 0)
        plane.rotateX(-0.28) // inclinaison vers l'intérieur du virage
        // quand on rend les commandes, il rejoint sa boucle en douceur
        const back = ud.landedAt === undefined ? 1 : Math.min(1, (t - (ud.landedAt as number)) / 2500)
        if (back < 1) {
          const k = back * back * (3 - 2 * back)
          plane.position.lerpVectors(ud.fromPos as THREE.Vector3, plane.position.clone(), k)
          plane.quaternion.slerpQuaternions(ud.fromQuat as THREE.Quaternion, plane.quaternion.clone(), k)
        }
        // la pilote regarde devant elle, la tête à moitié tournée vers nous pour faire coucou
        pr.obj.updateMatrixWorld(true)
        gaze(pilot)
        pilot.quaternion.slerp(pilotQ.setFromEuler(FORWARD), 0.45)
      }
      ud.wasFlying = flying
      // apparition : il grandit sur place, déjà en vol (au chargement, born est très ancien)
      const grow = Math.min(1, (t - pr.born) / 650)
      plane.scale.setScalar(1.05 * (grow < 1 ? Math.max(0.001, 1 - (1 - grow) ** 3) : 1))
      prop.rotation.x = t / 25
      scarf.rotation.y = Math.sin(t / 90) * 0.3
      // la banderole ondule
      const pos = banner.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const bx = base[k * 3]
        pos.setZ(k, Math.sin(bx * 2.2 - t / 140) * 0.12 * (1.6 - bx / 3.2))
      }
      pos.needsUpdate = true
    },
  },
}
