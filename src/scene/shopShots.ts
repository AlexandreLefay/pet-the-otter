import * as THREE from 'three'
import type { Prop } from './props/types'

// ——— En développement seulement : photographie un achat de la scène, seul, sur fond transparent,
// pour en faire la vignette de la boutique (`public/shop/<id>.webp`). Le jeu publié ne l'embarque pas.
// `window.__shot('noeud', { size: 192 })` → une image en data URL.

export interface ShotOptions {
  size?: number
  /** direction d'où l'on regarde (vers le centre de l'objet) */
  from?: [number, number, number]
  /** marge autour de l'objet (1 = serré) */
  pad?: number
  /** n'en garder que les n premiers (les amies, les voisins) */
  first?: number
  /** photographier le parent (la tête qui porte l'accessoire, par exemple) */
  parent?: boolean
  /** achats à cacher sur la photo (les accessoires de la mère) */
  hide?: string[]
}

export function exposeShots(props: Record<string, Prop[]>, extra: Record<string, THREE.Object3D> = {}) {
  let renderer: THREE.WebGLRenderer | null = null
  const shot = (kind: string, o: ShotOptions = {}) => {
    const list = props[kind] ?? (extra[kind] ? [{ obj: extra[kind] } as Prop] : null)
    if (!list?.length) return null
    const size = o.size ?? 192
    renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(size, size)
    renderer.setClearColor(0x000000, 0)
    const scene = new THREE.Scene()
    scene.add(new THREE.AmbientLight(0xffffff, 1.15))
    const sun = new THREE.DirectionalLight(0xffffff, 1.9)
    sun.position.set(-8, 13, -1)
    scene.add(sun)
    const root = new THREE.Group()
    list.slice(0, o.first ?? 1).forEach(p => {
      const src = o.parent && p.obj.parent ? p.obj.parent : p.obj
      src.updateWorldMatrix(true, true)
      // userData peut se citer lui-même (les loutres) : on le met de côté le temps de copier
      const saved: [THREE.Object3D, Record<string, unknown>][] = []
      // les capsules invisibles qui servent à caresser ne se photographient pas
      const hits = new Set<unknown>()
      src.traverse(x => { if (x.userData.hit) hits.add(x.userData.hit) })
      ;(o.hide ?? []).forEach(k => props[k]?.forEach(pr => hits.add(pr.obj)))
      src.traverse(x => { saved.push([x, x.userData]); x.userData = { skip: hits.has(x) } })
      const c = src.clone(true)
      saved.forEach(([x, u]) => { x.userData = u })
      // à sa place dans le monde (échelle et rotation comprises)
      src.matrixWorld.decompose(c.position, c.quaternion, c.scale)
      c.visible = true
      c.traverse(x => { if (x.userData.skip) x.visible = false })
      root.add(c)
    })
    scene.add(root)
    // le cadre : seulement ce qui se voit
    root.updateMatrixWorld(true)
    const box = new THREE.Box3(), part = new THREE.Box3()
    root.traverseVisible(m => {
      const g = (m as THREE.Mesh).geometry
      if (!(m as THREE.Mesh).isMesh || !g) return
      if (!g.boundingBox) g.computeBoundingBox()
      box.union(part.copy(g.boundingBox!).applyMatrix4(m.matrixWorld))
    })
    const center = box.getCenter(new THREE.Vector3())
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const r = sphere.radius * (o.pad ?? 1.05)
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.01, r * 20)
    const dir = new THREE.Vector3(...(o.from ?? [1, 0.85, 1.25])).normalize()
    cam.position.copy(center).addScaledVector(dir, r * 6)
    cam.lookAt(center)
    // resserre le cadre sur ce qu'on voit vraiment de ce point de vue
    cam.updateMatrixWorld()
    const pts = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse))
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y)
    const half = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 * (o.pad ?? 1.05)
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
    cam.left = cx - half; cam.right = cx + half; cam.top = cy + half; cam.bottom = cy - half
    cam.updateProjectionMatrix()
    renderer.render(scene, cam)
    return renderer.domElement.toDataURL('image/png')
  }
  ;(window as { __shot?: typeof shot }).__shot = shot
}
