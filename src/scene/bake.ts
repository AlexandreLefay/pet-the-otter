import * as THREE from 'three'
import type { Kit } from './kit'

// ——— Moins d'appels de dessin, pour le même rendu.
// Un objet de la scène est fait de dizaines de petits meshes (et autant de contours). `bake` les
// fusionne : tout ce qui ne bouge pas séparément devient quelques meshes (aplats toon, noirs,
// contours), avec la couleur portée par les sommets. Les parties mobiles (tête, roue, hélice…)
// gardent leur nœud. `batch` va plus loin pour le décor : une centaine d'objets en un appel.

/** Sortes de meshes fusionnables ; les autres (eau, textures, transparences) restent tels quels. */
type Kind = 'toon' | 'basic' | 'back' | 'ink'
const kindOf = (kit: Kit, m: THREE.Material | THREE.Material[]): Kind | null => {
  if (Array.isArray(m)) return null
  if (m === kit.inkMat) return 'ink'
  if (m.transparent || m.stencilWrite || m.clippingPlanes || !m.depthTest || !m.depthWrite || !m.visible) return null
  if (m instanceof THREE.MeshToonMaterial) return m.gradientMap === kit.grad && !m.map && m.side === THREE.FrontSide ? 'toon' : null
  if (m instanceof THREE.MeshBasicMaterial && !m.map) return m.side === THREE.FrontSide ? 'basic' : m.side === THREE.BackSide ? 'back' : null
  return null
}

interface Part { mesh: THREE.Mesh; matrix: THREE.Matrix4; kind: Kind; key: string }
interface Baked { kind: Kind; cast: boolean; receive: boolean; geo: THREE.BufferGeometry }

/** Rassemble plusieurs meshes en une géométrie (positions, normales, couleurs). */
function merge(parts: Part[], kind: Kind) {
  let verts = 0, count = 0
  parts.forEach(({ mesh: { geometry: g } }) => { verts += g.attributes.position.count; count += (g.index ?? g.attributes.position).count })
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), col = kind === 'ink' ? null : new Float32Array(verts * 3)
  const index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count)
  const v = new THREE.Vector3(), nm = new THREE.Matrix3()
  let at = 0, i = 0
  parts.forEach(({ mesh, matrix }) => {
    const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal
    // le contour s'épaissit le long de la normale *avant* l'échelle de l'objet : on garde cette
    // normale déformée telle quelle, pour que le trait ait exactement la même épaisseur
    if (kind === 'ink') nm.setFromMatrix4(matrix)
    else nm.getNormalMatrix(matrix)
    const c = kind === 'ink' ? null : (mesh.material as THREE.MeshBasicMaterial).color
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyMatrix4(matrix).toArray(pos, (at + k) * 3)
      v.fromBufferAttribute(n, k).applyMatrix3(nm)
      if (kind !== 'ink') v.normalize()
      v.toArray(nor, (at + k) * 3)
      if (c && col) c.toArray(col, (at + k) * 3)
    }
    const flip = matrix.determinant() < 0
    const total = (g.index ?? p).count
    for (let k = 0; k < total; k += 3) {
      const a = g.index ? g.index.getX(k) : k, b = g.index ? g.index.getX(k + 1) : k + 1, d = g.index ? g.index.getX(k + 2) : k + 2
      index[i++] = at + a
      index[i++] = at + (flip ? d : b)
      index[i++] = at + (flip ? b : d)
    }
    at += p.count
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(new THREE.BufferAttribute(index, 1))
  return geo
}

/** Les parties fusionnables sous `node`, sans descendre dans les nœuds mobiles. */
function collect(kit: Kit, node: THREE.Object3D, moving: Set<THREE.Object3D>) {
  const parts: Part[] = []
  const walk = (o: THREE.Object3D, m: THREE.Matrix4) => {
    if (!o.visible && o !== node) return
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && o !== node && mesh.geometry.attributes.normal) {
      const kind = kindOf(kit, mesh.material)
      if (kind) parts.push({ mesh, matrix: m, kind, key: `${kind}${+mesh.castShadow}${+mesh.receiveShadow}` })
    }
    o.children.forEach(c => {
      if (moving.has(c)) return
      c.updateMatrix()
      walk(c, m.clone().multiply(c.matrix))
    })
  }
  walk(node, new THREE.Matrix4())
  return parts
}

const groups = (parts: Part[]) => {
  const by = new Map<string, Part[]>()
  parts.forEach(p => by.set(p.key, [...(by.get(p.key) ?? []), p]))
  return by
}

/** Enlève un mesh fusionné (ses enfants restent à leur place). */
function drop(mesh: THREE.Mesh) {
  const parent = mesh.parent
  if (!parent) return
  if (!mesh.children.length) { parent.remove(mesh); return }
  // il porte encore quelque chose : un nœud vide prend sa place
  const g = new THREE.Group()
  g.position.copy(mesh.position)
  g.quaternion.copy(mesh.quaternion)
  g.scale.copy(mesh.scale)
  mesh.children.slice().forEach(c => g.add(c))
  parent.remove(mesh)
  parent.add(g)
}

/** Les nœuds animés d'un achat sont ceux qu'il range dans `userData` (tête, roue, hélice…). */
function movingParts(root: THREE.Object3D) {
  const found = new Set<THREE.Object3D>()
  const look = (v: unknown, depth: number) => {
    if (!v || typeof v !== 'object' || depth > 3) return
    if ((v as THREE.Object3D).isObject3D) { found.add(v as THREE.Object3D); return }
    if (Array.isArray(v)) { v.forEach(x => look(x, depth + 1)); return }
    if (Object.getPrototypeOf(v) !== Object.prototype) return
    // une loutre (rig) : seules la racine et la tête bougent
    for (const [k, x] of Object.entries(v)) if (k !== 'paws' && k !== 'chest' && k !== 'body') look(x, depth + 1)
  }
  Object.values(root.userData).forEach(v => look(v, 0))
  found.delete(root)
  return found
}

/** Fusionne tout ce qui ne bouge pas dans `root` (parties mobiles : userData, plus `keep`). */
export function bake(kit: Kit, root: THREE.Object3D, keep: THREE.Object3D[] = []) {
  const moving = movingParts(root)
  keep.forEach(o => moving.add(o))
  moving.delete(root)
  const nodes = [root, ...[...moving].filter(o => { for (let p = o.parent; p; p = p.parent) if (p === root) return true; return false })]
  nodes.forEach(node => {
    groups(collect(kit, node, moving)).forEach(parts => {
      if (parts.length < 2) return
      const { kind, mesh: { castShadow, receiveShadow } } = parts[0]
      const m = new THREE.Mesh(merge(parts, kind), kit.baked[kind])
      m.castShadow = castShadow
      m.receiveShadow = receiveShadow
      parts.forEach(p => drop(p.mesh))
      node.add(m)
    })
  })
  // les groupes devenus vides ne servent plus à rien
  const prune = (o: THREE.Object3D) => {
    o.children.slice().forEach(prune)
    if (o !== root && !moving.has(o) && o.type === 'Group' && !o.children.length) o.parent?.remove(o)
  }
  prune(root)
}

/**
 * Dessine en quelques appels des objets indépendants (le décor). Ils quittent la scène mais
 * restent la référence : on change leur position, rotation, échelle ou visibilité comme avant,
 * puis `flush()` met le lot à jour.
 */
export function batch(kit: Kit, scene: THREE.Object3D, objects: THREE.Object3D[]) {
  const none = new Set<THREE.Object3D>()
  const items: { o: THREE.Object3D; baked: Baked[] }[] = objects.map(o => {
    // l'objet peut être lui-même un mesh : on l'inclut, dans son propre repère
    const holder = new THREE.Group()
    const { position, quaternion, scale } = o.clone(false)
    o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1)
    o.parent?.remove(o)
    holder.add(o)
    const baked = [...groups(collect(kit, holder, none)).values()].map(parts => ({
      kind: parts[0].kind, cast: parts[0].mesh.castShadow, receive: parts[0].mesh.receiveShadow, geo: merge(parts, parts[0].kind),
    }))
    holder.remove(o)
    o.position.copy(position); o.quaternion.copy(quaternion); o.scale.copy(scale)
    return { o, baked }
  })
  const links: { o: THREE.Object3D; mesh: THREE.BatchedMesh; id: number }[] = []
  const lots = new Map<string, { o: THREE.Object3D; b: Baked }[]>()
  items.forEach(({ o, baked }) => baked.forEach(b => {
    const key = `${b.kind}${+b.cast}${+b.receive}`
    lots.set(key, [...(lots.get(key) ?? []), { o, b }])
  }))
  lots.forEach(list => {
    const verts = list.reduce((n, { b }) => n + b.geo.attributes.position.count, 0)
    const idx = list.reduce((n, { b }) => n + b.geo.index!.count, 0)
    const { kind, cast, receive } = list[0].b
    const mesh = new THREE.BatchedMesh(list.length, verts, idx, kit.batched[kind])
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    mesh.frustumCulled = mesh.perObjectFrustumCulled = mesh.sortObjects = false
    list.forEach(({ o, b }) => {
      links.push({ o, mesh, id: mesh.addInstance(mesh.addGeometry(b.geo)) })
      b.geo.dispose()
    })
    scene.add(mesh)
  })
  const flush = () => links.forEach(({ o, mesh, id }) => {
    o.updateMatrix()
    mesh.setMatrixAt(id, o.matrix)
    mesh.setVisibleAt(id, o.visible)
  })
  flush()
  return { flush }
}
