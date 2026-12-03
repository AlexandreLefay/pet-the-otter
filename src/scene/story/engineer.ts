import * as THREE from 'three'
import { cineSound } from '../../game/cineSound'
import { makeHero } from '../battle/heroes'
import { ease, over, wait, type Script } from '../script'
import { reading, type Stage } from './cinema'
import { PAPER } from './sets'
import { makeWorkshop } from './workshop'
import { tr } from '../../i18n'

// ——— L'arrivée de l'ingénieur : la nuit, dans l'atelier. Elle relit le devis ; on frappe ;
// Octave Rivet entre, clé à la main, et trouve que le devis est faux.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function* engineer(S: Stage): Script {
  const { kit, otters, scene, cam, ui } = S
  S.paper(PAPER)
  S.light(1)
  ui({ dark: false, tone: false, card: '' })
  S.clear()
  const shop = makeWorkshop(kit, otters, scene)
  shop.study.night(true)
  shop.study.crack.visible = true
  const hero = makeHero(kit, otters, 'cousin')
  hero.root.position.set(5.35, 0, -1.6)
  hero.root.rotation.y = -1.2
  hero.root.visible = false
  scene.add(hero.root)
  const mouth = new THREE.Object3D()
  mouth.position.set(0, 1.45, 0.2)
  hero.root.add(mouth)
  S.every((t, dt) => { shop.tick(t, dt); hero.tick(t, dt) })
  const line = function* (at: THREE.Object3D, text: string, off: [number, number]): Script {
    const id = S.say('say', text, { at, off })
    cineSound.paper()
    yield* wait(reading(text))
    S.hush(id)
  }

  // la nuit, le devis
  shop.unroll(1)
  shop.look(0.1, 1.2, 1.6)
  cam.cut(V(0.4, 2.2, 5.2), V(0.1, 1.5, 0.4), 34)
  cam.to(V(0.3, 2.0, 4.6), V(0.1, 1.5, 0.4), 34, 0.5)
  yield* line(shop.mouth, tr('Un milliard…'), [-0.4, -0.14])

  // on frappe
  cineSound.clunk(2)
  const knock = S.say('sfx', tr('TOC'), { at: V(5.35, 1.6, -2.1), off: [0, -0.1], size: 0.11, tilt: -8 })
  shop.look(5.35, 1.6, -2.2)
  yield* wait(0.8)
  S.hush(knock)

  // il entre
  hero.root.visible = true
  hero.pose('run', 6)
  cam.cut(V(1.6, 2.4, 5.0), V(3.6, 1.3, -1.0), 34)
  yield* over(1.2, k => hero.root.position.set(5.35 - ease.out(k) * 2.4, 0, -1.6 + ease.out(k) * 1.2))
  hero.pose('idle', 6)
  shop.look(2.9, 1.6, -0.4)
  const name = S.say('box', tr('Octave Rivet, ingénieur'), { corner: 'tl' })
  yield* line(mouth, tr('Il est faux. Hors taxes, et sans le hublot.'), [0.3, -0.16])
  S.hush(name)
  yield* line(mouth, tr('Probabilité de réussite : 3 %.'), [0.3, -0.16])
  yield* line(shop.mouth, tr('Et avec toi ?'), [-0.4, -0.14])
  hero.pose('charge', 6)
  cineSound.slam()
  cam.shake(0.08)
  yield* line(mouth, tr('4 %.'), [0.3, -0.16])
  yield* wait(0.4)
}
