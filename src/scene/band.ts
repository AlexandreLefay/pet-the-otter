import * as THREE from 'three'
import { seeded } from './kit'
import type { Prop } from './props/types'

// ——— La bande d'amies : la première tient la patte de la mère ; les autres forment de petits
// groupes (2 à 4) qui dérivent chacun à son rythme autour d'elle, sans ordre précis.
// Chaque amie est attirée par sa place dans le groupe et repoussée par les loutres trop
// proches ; elle reste dans la mare et se tourne doucement dans le sens où elle dérive.

const GROUP_SIZES = [2, 3, 2, 4, 3, 2, 4, 3, 2, 3]
/** Groupe de la n-ième amie (−1 : celle qui tient la patte de la mère). */
const groupOf = (i: number) => {
  if (i === 0) return -1
  let k = i - 1, g = 0
  while (k >= GROUP_SIZES[g % GROUP_SIZES.length]) { k -= GROUP_SIZES[g % GROUP_SIZES.length]; g++ }
  return g
}

type Swim = { x: number; z: number; vx: number; vz: number; h: number; ox: number; oz: number; next: number }
const UP = new THREE.Vector3(0, 1, 0)

export function createBand() {
  const swims = new Map<THREE.Object3D, Swim>()
  const anchors: { x: number; z: number; tx: number; tz: number; next: number }[] = []
  const rnd = seeded(99)
  const off = new THREE.Vector3()

  /** Fait dériver la bande autour de la mère (mère en `mom`, cap `heading`, mare de taille G). */
  const update = (band: Prop[], mom: THREE.Object3D, heading: number, G: number, t: number, dt: number, buoys: Prop[] = []) => {
    if (!band.length) return
    const rx = 3.0 * G, rz = 2.2 * G
    // les points de ralliement des groupes se promènent autour de la mère
    const nGroups = groupOf(band.length - 1) + 1
    while (anchors.length < nGroups) anchors.push({ x: NaN, z: NaN, tx: 0, tz: 0, next: 0 })
    anchors.forEach((a, g) => {
      if (t > a.next) {
        const ang = rnd() * Math.PI * 2, r = (1.8 + rnd() * 1.6) * Math.sqrt(G)
        a.tx = mom.position.x + Math.cos(ang) * r
        a.tz = mom.position.z + Math.sin(ang) * r * 0.8
        a.next = t + 7000 + rnd() * 8000 + g * 500
        if (Number.isNaN(a.x)) { a.x = a.tx; a.z = a.tz } // nouveau groupe : il apparaît directement à sa place
      }
      a.x += (a.tx - a.x) * Math.min(1, dt * 0.25)
      a.z += (a.tz - a.z) * Math.min(1, dt * 0.25)
    })
    band.forEach((pr, i) => {
      const g = groupOf(i)
      let st = swims.get(pr.obj)
      // cible : à côté de la mère (patte dans la patte), ou dans son petit groupe
      let tx: number, tz: number
      if (g < 0) {
        off.set(-0.1, 0, 0.98).applyAxisAngle(UP, heading)
        tx = mom.position.x + off.x
        tz = mom.position.z + off.z
      } else {
        if (!st || t > st.next) {
          const ang = rnd() * Math.PI * 2, r = 0.3 + rnd() * 0.6
          if (st) { st.ox = Math.cos(ang) * r; st.oz = Math.sin(ang) * r; st.next = t + 4000 + rnd() * 6000 }
          else st = { x: 0, z: 0, vx: 0, vz: 0, h: rnd() * 6.28, ox: Math.cos(ang) * r, oz: Math.sin(ang) * r, next: t + 4000 + rnd() * 6000 }
        }
        tx = anchors[g].x + st.ox
        tz = anchors[g].z + st.oz
      }
      if (!st) st = { x: tx, z: tz, vx: 0, vz: 0, h: heading, ox: 0, oz: 0, next: Infinity }
      if (!swims.has(pr.obj)) { st.x = tx; st.z = tz; swims.set(pr.obj, st) }
      const s = st
      // attirée par sa cible, repoussée par les loutres trop proches
      let ax = (tx - s.x) * 0.7, az = (tz - s.z) * 0.7
      const push = (x: number, z: number, minD: number) => {
        const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || 0.001
        if (d < minD) { ax += (dx / d) * (minD - d) * 4; az += (dz / d) * (minD - d) * 4 }
      }
      push(mom.position.x, mom.position.z, g < 0 ? 0.9 : 1.15)
      // la bouée de la loutre sucrée : on admire, à distance
      buoys.forEach(o => push(o.obj.position.x, o.obj.position.z, 1.6))
      band.forEach((o, j) => { if (j !== i) { const so = swims.get(o.obj); if (so) push(so.x, so.z, groupOf(j) === g ? 1.0 : 1.3) } })
      s.vx = (s.vx + ax * dt) * (1 - Math.min(0.9, dt * 1.6))
      s.vz = (s.vz + az * dt) * (1 - Math.min(0.9, dt * 1.6))
      const sp = Math.hypot(s.vx, s.vz)
      if (sp > 0.55) { s.vx *= 0.55 / sp; s.vz *= 0.55 / sp }
      s.x += s.vx * dt
      s.z += s.vz * dt
      // on reste dans la mare
      const e = (s.x / rx) ** 2 + (s.z / rz) ** 2
      if (e > 1) { const k = 1 / Math.sqrt(e); s.x *= k; s.z *= k }
      // elle se tourne doucement dans le sens où elle dérive (la voisine de la mère reste alignée)
      const want = g < 0 ? heading : sp > 0.06 ? Math.atan2(-s.vz, s.vx) : s.h
      let da = want - s.h
      da = Math.atan2(Math.sin(da), Math.cos(da))
      s.h += da * Math.min(1, dt * (g < 0 ? 3 : 0.8))
      pr.obj.position.x = s.x
      pr.obj.position.z = s.z
    })
  }

  return { swims, update }
}
