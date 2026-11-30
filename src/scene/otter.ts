import * as THREE from 'three'
import { pick, seeded, type Kit, type V3 } from './kit'

// ——— Loutre de mer : sur le dos, tête claire, pattes sur la poitrine, pieds hors de l'eau.
// Le même modèle sert à la mère, aux amies, au cousin, aux croupiers et à la pilote.

type Eyes = 'closed' | 'open' | 'wink' | 'round'
type Extra = 'none' | 'flower' | 'scarf' | 'pebble' | 'mohawk' | 'patch'
/** Apparence : chaque loutre a son pelage, ses yeux, sa taille et parfois un détail. */
export interface Look { fur: number; pale: number; paw: number; eyes: Eyes; extra: Extra; ear: number; size: number; feet: number }

export interface OtterRig {
  root: THREE.Group
  body: THREE.Group
  head: THREE.Group
  /** pattes avant (pour bercer le bébé, tenir un galet…) */
  paws: THREE.Object3D[]
  /** point d'appui sur la poitrine (le bébé, le galet) */
  chest: THREE.Group
}

/** La mère : pelage gris moyen, yeux ouverts. */
export const MOM_LOOK: Look = { fur: 0x99948c, pale: 0xfcf9f2, paw: 0x75716a, eyes: 'open', extra: 'none', ear: 1, size: 1, feet: 0.5 }

/** Apparence tirée au hasard (mais toujours la même pour une graine donnée). */
export const lookFor = (seed: number): Look => {
  const r = seeded(seed * 97 + 13)
  const fur = pick(r, [0x99948c, 0x837e76, 0xaba69d, 0x8f877b, 0x726e68, 0xb7b1a6] as const)
  return {
    fur,
    pale: pick(r, [0xfcf9f2, 0xf0ebe1, 0xf6f0e4, 0xe6e1d7] as const),
    paw: fur - 0x222222,
    eyes: pick(r, ['open', 'open', 'open', 'closed', 'wink', 'round'] as const),
    extra: pick(r, ['none', 'none', 'flower', 'scarf', 'pebble', 'mohawk', 'patch'] as const),
    ear: 0.8 + r() * 0.45,
    size: 0.85 + r() * 0.25,
    feet: 0.25 + r() * 0.6,
  }
}

export type Otters = ReturnType<typeof createOtters>

/** Fabrique de loutres : les géométries sont partagées par toutes les loutres de la scène. */
export function createOtters(kit: Kit) {
  const { add, addPeb, black, tone, toon, feather, stoneTones, petalGeo } = kit

  /** Les géométries, plus ou moins fines : `q` = 1 de près, moins pour les loutres de la bande. */
  const shapes = (q: number) => {
    const n = (k: number) => Math.max(5, Math.round(k * q))
    // le torse : un profil de révolution, un peu cabossé pour un trait vivant
    const prof = new THREE.SplineCurve(
      [[0, -0.8], [0.22, -0.76], [0.35, -0.6], [0.42, -0.35], [0.46, -0.05], [0.45, 0.22], [0.4, 0.45], [0.31, 0.64], [0.17, 0.76], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)),
    ).getPoints(n(40))
    prof[0].x = 0
    prof[prof.length - 1].x = 0
    const torsoGeo = new THREE.LatheGeometry(prof, n(40))
    const tp = torsoGeo.attributes.position
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i)
      const k = 1 + 0.035 * Math.sin(y * 9 + Math.atan2(z, x) * 3) + 0.025 * Math.sin(y * 17)
      tp.setXYZ(i, x * k, y, z * k * 0.92)
    }
    torsoGeo.computeVertexNormals()
    return {
      torsoGeo,
      waterlineGeo: new THREE.CapsuleGeometry(0.44, 0.8, n(6), n(24)),
      tailGeo: new THREE.CapsuleGeometry(0.15, 0.62, n(6), n(16)),
      tailLineGeo: new THREE.CapsuleGeometry(0.2, 0.62, n(6), n(16)),
      bibGeo: new THREE.SphereGeometry(0.33, n(22), n(16)),
      footGeo: new THREE.SphereGeometry(0.15, n(16), n(12)),
      pawGeo: new THREE.SphereGeometry(0.085, n(14), n(10)),
      armGeo: new THREE.CapsuleGeometry(0.07, 0.16, n(6), n(12)),
      headGeo: new THREE.SphereGeometry(0.34, n(28), n(20)),
      muzzleGeo: new THREE.SphereGeometry(0.12, n(20), n(14)),
      earGeo: new THREE.SphereGeometry(0.07, n(12), n(10)),
      noseGeo: new THREE.SphereGeometry(0.075, n(14), n(10)),
      dotGeo: new THREE.SphereGeometry(0.036, n(10), n(8)),
      eyeGeo: new THREE.SphereGeometry(0.052, n(14), n(10)),
    }
  }
  const FINE = shapes(1), FAR = shapes(0.6), CROWD = shapes(0.4)
  const toeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4)
  const arc = new THREE.TorusGeometry(0.045, 0.008, 4, 12, Math.PI)
  const whiskerGeo = new THREE.CylinderGeometry(0.0035, 0.0035, 0.26, 4)
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  // forme simple, jamais dessinée : le clic vise elle plutôt que des milliers de triangles
  const hitGeo = new THREE.CapsuleGeometry(0.56, 1.5, 3, 10).rotateZ(Math.PI / 2)
  const hitMat = new THREE.MeshBasicMaterial()
  /** patte de la mère, et des bébés */
  const pawMat = toon(0x75716a)

  // fourrure : petits « U » à l'encre
  const arcGeo = new THREE.TorusGeometry(0.045, 0.006, 4, 10, Math.PI)
  const tuft = (parent: THREE.Object3D, p: THREE.Vector3, n: THREE.Vector3, rotZ: number) => {
    const m = new THREE.Mesh(arcGeo, black)
    m.position.copy(p)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
    m.rotateZ(rotZ)
    parent.add(m)
  }

  /**
   * Tête de loutre de mer (face vers +z) : large et un peu aplatie, petites oreilles basses,
   * deux gros coussinets de moustaches, une truffe sombre, des yeux petits et écartés.
   */
  const makeHead = (parent: THREE.Object3D, look: Look, seed: number, light = false, geos = FINE) => {
    const { headGeo, earGeo, muzzleGeo, dotGeo, eyeGeo, noseGeo } = geos
    const head = new THREE.Group()
    parent.add(head)
    const mat = tone(look.pale), paw = tone(look.paw)
    // tête ronde et duveteuse, tournée vers nous
    add(headGeo, mat, head, [0, 0, 0], null, [1.06, 0.96, 0.94])
    ;[-1, 1].forEach(sd => {
      // petites oreilles rondes, en haut sur les côtés
      add(earGeo, paw, head, [sd * 0.27, 0.23, -0.01], null, [0.9 * look.ear, 0.9 * look.ear, 0.6])
      // coussinets de moustaches, ronds, sous la truffe, avec leurs petits points
      add(muzzleGeo, mat, head, [sd * 0.065, -0.105, 0.255], null, [1, 0.78, 0.75])
      ;[[0.1, -0.085], [0.13, -0.115], [0.085, -0.13]].forEach(([x, y]) =>
        add(dotGeo, black, head, [sd * x, y, 0.335], null, [0.28, 0.28, 0.28], false))
      // les yeux : grands, ronds et brillants (ou fermés, clin d'œil, étonnés)
      const eye: V3 = [sd * 0.125, 0.055, 0.29]
      const kind = look.eyes === 'wink' ? (sd < 0 ? 'closed' : 'open') : look.eyes
      if (kind === 'closed') add(arc, black, head, [eye[0], eye[1] - 0.01, eye[2] + 0.01], [0, 0, Math.PI], [1.05, 0.7, 1], false)
      else {
        add(eyeGeo, black, head, eye, null, kind === 'round' ? [1.15, 1.15, 0.7] : [1, 1.05, 0.7], false)
        add(dotGeo, glintMat, head, [eye[0] + 0.018, eye[1] + 0.022, eye[2] + 0.03], null, [0.38, 0.38, 0.38], false)
      }
      // la bouche : un petit « w » sous les coussinets
      add(arc, black, head, [sd * 0.032, -0.165, 0.275], [0, 0, Math.PI], [0.6, 0.6, 1], false)
      ;[0.02, -0.025].forEach(dy => {
        const w = add(whiskerGeo, black, head, [sd * 0.2, -0.1 + dy, 0.27], null, null, false)
        w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(sd, dy * 3 - 0.06, 0.12).normalize())
      })
    })
    // grosse truffe noire, arrondie, avec un reflet
    add(noseGeo, black, head, [0, -0.025, 0.315], null, [1.45, 1.1, 0.85], false)
    add(dotGeo, glintMat, head, [-0.03, 0.0, 0.375], null, [0.5, 0.3, 0.3], false)
    if (look.extra === 'patch') add(new THREE.SphereGeometry(0.1, 14, 10), paw, head, [0.125, 0.06, 0.24], null, [1, 0.9, 0.5])
    if (look.extra === 'flower') {
      // une fleur glissée derrière l'oreille
      const f = new THREE.Group()
      f.position.set(-0.25, 0.25, 0.08)
      head.add(f)
      for (let k = 0; k < 5; k++) add(petalGeo, feather, f, [Math.cos(k * 1.26) * 0.07, Math.sin(k * 1.26) * 0.07, 0], null, [1, 1, 0.6])
      add(petalGeo, stoneTones[2], f, [0, 0, 0.02], null, [0.6, 0.6, 0.6])
    }
    if (look.extra === 'mohawk') [-0.08, 0, 0.08].forEach((z, k) => add(new THREE.ConeGeometry(0.05, 0.16, 8), paw, head, [0, 0.33 - Math.abs(z), z - 0.05 * k], [-0.3 + k * 0.3, 0, 0]))
    const rnd = seeded(seed + 3)
    for (let i = 0; i < (light ? 0 : 14); i++) {
      // touffes sur le front et le pourtour du visage
      const a = -0.9 + rnd() * 1.8, ph = 0.35 + rnd() * 0.5
      const n = new THREE.Vector3(Math.sin(a) * Math.sin(ph * 2), Math.cos(a) * 0.9, 0.2 + rnd() * 0.25).normalize()
      tuft(head, n.clone().multiplyScalar(0.33).multiply(new THREE.Vector3(1.06, 0.96, 0.94)), n, Math.PI + (rnd() - 0.5) * 0.6)
    }
    return head
  }

  /** light : sans les touffes de fourrure ; far : géométries allégées (loutres de la bande). */
  const makeOtter = (seed: number, look: Look = MOM_LOOK, light = false, far = false): OtterRig => {
    const geos = far ? FAR : FINE
    const { torsoGeo, waterlineGeo, tailGeo, tailLineGeo, bibGeo, footGeo, pawGeo, armGeo } = geos
    const fur = tone(look.fur), pale = tone(look.pale), pawTone = tone(look.paw)
    const root = new THREE.Group()
    const body = new THREE.Group()
    body.position.y = 0.14
    body.rotation.z = 0.07
    root.add(body)
    add(torsoGeo, fur, body, [0, 0.05, 0], [0, 0, -Math.PI / 2])
    add(waterlineGeo, black, body, [0, -0.112, 0], [0, 0, Math.PI / 2], [0.04, 1, 0.95], false).userData.waterline = true
    // plastron clair : le cou et le haut de la poitrine, comme la tête
    add(bibGeo, pale, body, [0.7, 0.18, 0], null, [0.95, 0.75, 0.9])
    // queue plate
    add(tailGeo, fur, body, [-1.15, -0.04, 0], [0, 0, Math.PI / 2 + 0.12], [0.42, 1, 1.15])
    add(tailLineGeo, black, body, [-1.15, -0.112, 0], [0, 0, Math.PI / 2], [0.04, 1, 1], false).userData.waterline = true
    // pieds palmés dressés hors de l'eau
    ;[-1, 1].forEach(sd => {
      const foot = new THREE.Group()
      foot.position.set(-0.7, 0.36, sd * 0.2)
      foot.rotation.set(sd * 0.3, 0, look.feet)
      body.add(foot)
      add(footGeo, pawTone, foot, [0, 0.08, 0], null, [0.36, 0.95, 1.35])
      ;[-0.07, 0, 0.07].forEach(z => {
        const t = new THREE.Mesh(toeGeo, black)
        t.position.set(0.056, 0.12, z * 1.25)
        t.rotation.x = z * 2
        foot.add(t)
      })
    })
    // pattes avant repliées sur la poitrine
    const paws: THREE.Object3D[] = []
    ;[-1, 1].forEach(sd => {
      const arm = new THREE.Group()
      arm.position.set(0.42, 0.4, sd * 0.22)
      arm.rotation.set(sd * 0.9, 0, 1.25)
      body.add(arm)
      add(armGeo, pawTone, arm, [0, 0.1, 0])
      add(pawGeo, pawTone, arm, [0, 0.22, -sd * 0.02], null, [1, 0.8, 1.1])
      paws.push(arm)
    })
    const chest = new THREE.Group()
    chest.position.set(0.18, 0.5, 0)
    body.add(chest)

    const head = makeHead(body, look, seed, light, geos)
    head.position.set(0.97, 0.4, 0)
    if (look.extra === 'scarf') {
      // écharpe tricotée autour du cou
      const sc = add(new THREE.TorusGeometry(0.27, 0.07, 8, 24), tone(0xd6d1c6), body, [0.84, 0.36, 0], [0, Math.PI / 2, 0.3])
      sc.scale.set(1, 1, 0.8)
    }
    if (look.extra === 'pebble') addPeb(1, stoneTones[0], chest, [0.05, 0.06, 0], [0, 0.4, 0], [0.8, 0.5, 0.7])

    const rnd = seeded(seed)
    for (let i = 0; i < (light ? 4 : 24); i++) {
      const u = -0.62 + rnd() * 1.1, th = (rnd() - 0.5) * 2.2
      const r = 0.45 - Math.abs(u) * 0.12
      const n = new THREE.Vector3(0, Math.cos(th), Math.sin(th) * 0.92).normalize()
      const p = new THREE.Vector3(u, 0.05 + Math.cos(th) * r + 0.005, Math.sin(th) * r * 0.92)
      if (p.y < 0.12) continue
      tuft(body, p, n, Math.PI + (rnd() - 0.5) * 0.8)
    }
    for (let i = 0; i < 5; i++) tuft(body, new THREE.Vector3(-0.92 - i * 0.12, 0.03, (rnd() - 0.5) * 0.1), new THREE.Vector3(0, 1, 0), Math.PI)
    const hit = new THREE.Mesh(hitGeo, hitMat)
    hit.position.set(0.02, 0.32, 0)
    hit.visible = false
    root.add(hit)
    root.userData.hit = hit
    return { root, body, head, paws, chest }
  }

  /** Bébé couché sur le ventre (la tête vers +x), endormi. `inner` sert à respirer et à arriver. */
  const pupFur = toon(0xc9c4bb), pupPale = toon(0xf1ede5)
  const { earGeo, noseGeo } = FINE
  const makePup = (fur: THREE.Material = pupFur, pale: THREE.Material = pupPale) => {
    const g = new THREE.Group()
    const inner = new THREE.Group()
    g.add(inner)
    g.scale.setScalar(1.15)
    add(new THREE.SphereGeometry(0.22, 20, 14), fur, inner, [-0.06, 0.07, 0], null, [1.35, 0.7, 1])
    ;[-1, 1].forEach(sd => add(new THREE.SphereGeometry(0.06, 10, 8), pawMat, inner, [-0.33, 0.05, sd * 0.12], null, [1, 0.6, 1]))
    const h = new THREE.Group()
    h.position.set(0.22, 0.15, 0)
    inner.add(h)
    add(new THREE.SphereGeometry(0.16, 20, 14), pale, h, [0, 0, 0])
    ;[-1, 1].forEach(sd => {
      add(earGeo, pawMat, h, [sd * 0.13, 0.1, -0.03], null, [0.6, 0.6, 0.45])
      add(arc, black, h, [sd * 0.06, 0.03, 0.148], [0, 0, Math.PI], [0.6, 0.45, 1], false)
    })
    add(noseGeo, black, h, [0, -0.035, 0.158], null, [0.7, 0.45, 0.4], false)
    return { g, inner, head: h }
  }

  /** Loutre assise (croupier ou joueuse) : debout sur sa queue, sans trait de flottaison. */
  const seatOtter = (seed: number, look: Look) => {
    const holder = new THREE.Group()
    const o = makeOtter(seed, look, true)
    o.root.rotation.z = Math.PI / 2 // debout : la tête en haut, le ventre vers −x
    o.root.position.y = 1.05
    o.root.traverse(c => { if (c.userData.waterline) c.visible = false; c.castShadow = false })
    holder.add(o.root)
    holder.scale.setScalar(0.55)
    return { holder, rig: o }
  }

  /** Loutre du public, assise face à +z ; `up` : les pattes en l'air. Géométries très légères. */
  const makeSpectator = (look: Look, seed: number, up = false) => {
    const g = new THREE.Group()
    const { torsoGeo, bibGeo, pawGeo, armGeo, footGeo } = CROWD
    const fur = tone(look.fur), pale = tone(look.pale), paw = tone(look.paw)
    add(torsoGeo, fur, g, [0, 0.36, -0.04], [0.06, 0, 0], [0.86, 0.66, 0.86])
    add(bibGeo, pale, g, [0, 0.5, 0.17], null, [0.75, 0.95, 0.55], false)
    ;[-1, 1].forEach(sd => {
      const arm = new THREE.Group()
      arm.position.set(sd * 0.33, 0.66, 0.06)
      arm.rotation.set(up ? -0.3 : -0.9, 0, sd * (up ? 2.5 : 0.35))
      g.add(arm)
      add(armGeo, paw, arm, [0, -0.1, 0])
      add(pawGeo, paw, arm, [0, -0.24, 0], null, [1, 0.9, 1], false)
      add(footGeo, paw, g, [sd * 0.22, 0.02, 0.3], [0.5, sd * 0.2, 0], [0.8, 0.5, 1.1])
    })
    const head = makeHead(g, look, seed, true, CROWD)
    head.position.set(0, 1.08, 0.06)
    if (look.extra === 'scarf') add(new THREE.TorusGeometry(0.25, 0.07, 6, 14), tone(0xd6d1c6), g, [0, 0.82, 0.02], [Math.PI / 2, 0, 0])
    if (look.extra === 'pebble') addPeb(1, stoneTones[0], g, [0, 0.5, 0.36], [1.2, 0, 0], [0.9, 0.6, 0.8])
    return g
  }

  return { makeHead, makeOtter, makePup, makeSpectator, seatOtter, pawMat }
}

export type Seated = ReturnType<Otters['seatOtter']>
export type Pup = ReturnType<Otters['makePup']>
