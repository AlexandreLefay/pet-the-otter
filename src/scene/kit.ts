import * as THREE from 'three'

// ——— Le « kit » de dessin partagé par toute la scène : matériaux toon, contour à l'encre,
// galets, et le helper `add` qui pose un mesh avec son contour.

export type V3 = [number, number, number]

/** Encre de la direction artistique (#1B1A18). */
export const INK = 0x1b1a18

/** Générateur pseudo-aléatoire déterministe (même graine, même décor à chaque partie). */
export const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
/** Un élément d'une liste, tiré avec `r`. */
export const pick = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length) % list.length]

export type Kit = ReturnType<typeof createKit>

export function createKit() {
  // dégradé à trois paliers : l'ombrage « toon » en aplats
  const grad = new THREE.DataTexture(new Uint8Array([170, 170, 170, 255, 225, 225, 225, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat)
  grad.minFilter = grad.magFilter = THREE.NearestFilter
  grad.needsUpdate = true
  const toon = (c: number) => new THREE.MeshToonMaterial({ color: c, gradientMap: grad })

  // contour encre : la même géométrie, gonflée le long des normales et vue de dos
  const inkU = { value: 0.035 }
  const makeInk = () => {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })
    m.onBeforeCompile = sh => {
      sh.uniforms.th = inkU
      sh.vertexShader = 'uniform float th;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * th;')
    }
    return m
  }
  const inkMat = makeInk()
  /** Trait qui tremble : on re-tire l'épaisseur du contour (appelé toutes les 140 ms). */
  let inkK = 1
  const boil = () => { inkU.value = (0.038 + Math.random() * 0.016) * inkK }
  /** Trait plus fin (gros plans des combats). */
  const thin = (k: number) => { inkK = k; boil() }

  const black = new THREE.MeshBasicMaterial({ color: INK })
  const tones = new Map<number, THREE.Material>()
  /** Matériau toon d'une couleur, partagé (un seul par couleur). */
  const tone = (c: number) => {
    let m = tones.get(c)
    if (!m) tones.set(c, (m = toon(c)))
    return m
  }

  /** Pose un mesh (position, rotation, échelle) avec son contour encre, ombres comprises. */
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], parent: THREE.Object3D, p: V3, r?: V3 | null, s?: V3 | null, ink = true) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(...p)
    if (r) m.rotation.set(...r)
    if (s) m.scale.set(...s)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    if (ink) m.add(new THREE.Mesh(geo, inkMat))
    return m
  }

  // galets : cinq formes cabossées, un contour rond plus simple que la forme
  const pebGeo = (seed: number) => {
    const g = new THREE.IcosahedronGeometry(0.13, 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const k = 1 + 0.1 * Math.sin(x * 23 + seed) * Math.cos(z * 19 + seed * 2) + 0.06 * Math.sin(y * 31 + seed)
      p.setXYZ(i, x * k, y * k, z * k)
    }
    g.computeVertexNormals()
    return g
  }
  const pebs = [0, 1, 2, 3, 4].map(pebGeo)
  const pebInk = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })
  const pebInkGeo = new THREE.SphereGeometry(0.152, 20, 12)
  const addPeb = (i: number, mat: THREE.Material, parent: THREE.Object3D, p: V3, r: V3, s: V3) => {
    const m = add(pebs[i], mat, parent, p, r, s, false)
    m.add(new THREE.Mesh(pebInkGeo, pebInk))
    return m
  }

  // objets fusionnés (bake.ts) : un matériau par sorte, la couleur est portée par les sommets
  const merged = (ink: THREE.Material) => ({
    toon: new THREE.MeshToonMaterial({ gradientMap: grad, vertexColors: true }),
    basic: new THREE.MeshBasicMaterial({ vertexColors: true }),
    back: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }),
    ink,
  })
  const baked = merged(inkMat)
  // le décor dessiné par lots a les siens : un matériau partagé changerait de programme sans cesse
  const batched = merged(makeInk())

  return {
    baked, batched, grad, toon, tone, black, inkMat, boil, thin, add, addPeb,
    stone: toon(0xf4f2ee),
    stoneTones: [0xf4f2ee, 0xe4e1da, 0xd6d2ca].map(c => toon(c)),
    feather: toon(0xffffff),
    paperMat: toon(0xffffff),
    bowMat: toon(0x3a3935),
    /** petites sphères partagées (pétales, coquillages, cœurs de fleur) */
    petalGeo: new THREE.SphereGeometry(0.055, 12, 8),
    /** anneau de lunettes */
    ringGeo: new THREE.TorusGeometry(0.042, 0.009, 4, 14),
  }
}
