import * as THREE from 'three'
import { bake } from './bake'
import type { Kit } from './kit'
import type { Otters } from './otter'
import type { Prop, SceneState } from './props/types'

// ——— La mère : elle dérive lentement dans la mare, saute et se tasse quand on la caresse,
// tient son galet préféré sur la poitrine, et serre son bébé dans ses pattes quand il est là.

export function createMother(kit: Kit, otters: Otters, scene: THREE.Scene) {
  const rig = otters.makeOtter(7)
  scene.add(rig.root)
  // son galet préféré, posé sur la poitrine
  const favPebble = kit.addPeb(2, kit.stoneTones[1], rig.chest, [0.1, 0.06, 0], [0, 0.4, 0], [0.85, 0.45, 0.7])
  // le bébé : couché sur le ventre de sa mère, la tête vers elle, endormi
  const pup = otters.makePup()
  pup.g.visible = false
  rig.chest.add(pup.g)
  bake(kit, rig.root, [rig.body, rig.head, ...rig.paws, rig.chest, favPebble, pup.g, pup.inner, pup.head])

  // dérive : elle nage vers un point au hasard, s'y repose, puis repart
  const pos = new THREE.Vector2(0, 0), tgt = new THREE.Vector2(0, 0), d = new THREE.Vector2()
  let idle = 0, pupIn = 1, hug = 0

  /** Le bébé apparaît (avec un petit bond s'il arrive pendant la partie) ou s'en va. */
  const showPup = (show: boolean, animate: boolean) => {
    if (show && !pup.g.visible) pupIn = animate ? 0 : 1
    pup.g.visible = show
  }

  const update = (state: SceneState, props: Record<string, Prop[]>, gaze: (h: THREE.Object3D) => void, t: number, dt: number) => {
    d.copy(tgt).sub(pos)
    if (d.length() < 0.05) {
      idle -= dt
      if (idle <= 0) {
        const a = Math.random() * 6.283, rr = Math.random()
        tgt.set(Math.cos(a) * 1.0 * rr, Math.sin(a) * 0.6 * rr)
        idle = 3 + Math.random() * 5
      }
    } else {
      pos.add(d.normalize().multiplyScalar(0.16 * dt))
      let da = Math.atan2(-(tgt.y - pos.y), tgt.x - pos.x) - state.heading
      da = Math.atan2(Math.sin(da), Math.cos(da))
      state.heading += da * dt * 0.25
    }
    state.hop = Math.max(0, state.hop - dt * 3)
    state.squish = Math.max(0, state.squish - dt / 0.12)
    const otter = rig.root
    otter.position.set(pos.x, Math.sin(t / 900) * 0.03 + Math.sin(state.hop * Math.PI) * 0.18, pos.y)
    otter.rotation.set(Math.sin(t / 1300) * 0.06, state.heading, Math.sin(t / 1700) * 0.03)
    // écrasement 0,94 sur 120 ms à chaque caresse
    const sq = 1 - 0.06 * Math.sin(state.squish * Math.PI)
    rig.body.scale.set(1 + (1 - sq) * 0.8, sq, 1 + (1 - sq) * 0.8)
    otter.updateMatrixWorld(true)
    gaze(rig.head)

    // bébé : arrivée en rebond, respiration, il relève la tête de temps en temps
    if (pup.g.visible) {
      pupIn = Math.min(1, pupIn + dt / 0.7)
      const pop = pupIn < 1 ? 1 + Math.sin(pupIn * Math.PI) * 0.35 : 1
      const br = 1 + Math.sin(t / 520) * 0.04
      pup.inner.scale.set(pupIn * pop, pupIn * pop * br, pupIn * pop)
      pup.inner.position.y = Math.sin(pupIn * Math.PI) * 0.5
      gaze(pup.head)
      pup.head.rotateX(Math.max(0, Math.sin(t / 2300)) * 0.25)
    }
    // avec le jumeau, le premier bébé se décale ; la mère serre ses petits dans ses pattes
    pup.g.position.z += ((props.jumeau?.length ? 0.2 : 0) - pup.g.position.z) * Math.min(1, dt * 4)
    hug += ((pup.g.visible ? 1 : 0) - hug) * Math.min(1, dt * 4)
    // quand elle jongle, chaque patte lance à son tour (un petit coup vers le haut)
    const juggling = !!props.galet?.length
    rig.paws.forEach((a, i) => {
      a.rotation.x = (i ? 1 : -1) * (0.9 + 0.55 * hug)
      a.rotation.z = 1.25 + (juggling ? Math.max(0, Math.sin((t / 750 + i * 0.5) * Math.PI * 2)) * 0.18 : 0)
    })
    favPebble.position.set(0.1 - 0.42 * hug, 0.06, 0)
    // quand elle jongle, son galet préféré fait partie du lot
    favPebble.visible = !props.galet?.length
  }

  return { rig, showPup, update }
}
