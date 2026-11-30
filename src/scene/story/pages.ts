import * as THREE from 'three'
import type { CineCam } from './cinema'

// ——— Les planches : l'écran découpé en cases de manga. Chaque case est filmée par sa propre caméra
// (même décor), puis posée sur le papier avec son trait noir, en glissant.

export interface Panel { poly: [number, number][]; cam: CineCam; /** d'où elle arrive, en fraction d'écran */ from?: [number, number] }
/** Zone utile, entre les bandes noires (y vers le haut). */
const TOP = 0.91, BOTTOM = 0.09, SIDE = 0.02, GAP = 0.014

/** Cases en bandes penchées : en colonnes sur un écran large, en rangées sur un téléphone droit. */
export function strips(weights: number[], narrow: boolean): [number, number][][] {
  const sum = weights.reduce((a, b) => a + b, 0)
  let at = 0
  return weights.map((w, i) => {
    const a = at / sum, b = (at += w) / sum, last = weights.length - 1
    const lean = (k: number) => (k % 2 ? -0.022 : 0.034)
    const l0 = i ? lean(i) : 0, l1 = i < last ? lean(i + 1) : 0
    if (narrow) {
      const y = (k: number) => TOP - (TOP - BOTTOM) * k, g = GAP * 0.6
      const t = y(a) - (i ? g : 0), d = y(b) + (i < last ? g : 0), x0 = SIDE * 1.6, x1 = 1 - SIDE * 1.6
      return [[x0, t + l0 * 0.7], [x1, t - l0 * 0.7], [x1, d - l1 * 0.7], [x0, d + l1 * 0.7]]
    }
    const x = (k: number) => SIDE + (1 - 2 * SIDE) * k, g = GAP * 0.5
    const l = x(a) + (i ? g : 0), r = x(b) - (i < last ? g : 0), y0 = TOP - 0.015, y1 = BOTTOM + 0.015
    return [[l + l0, y0], [r + l1, y0], [r - l1, y1], [l - l0, y1]]
  })
}

interface Live { panel: Panel; rt: THREE.WebGLRenderTarget; group: THREE.Group; box: { x: number; y: number; w: number; h: number }; k: number; shown: boolean }

export function createPages(renderer: THREE.WebGLRenderer) {
  const paper = new THREE.Scene()
  paper.background = new THREE.Color(0xfaf9f6)
  const ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1)
  const ink = new THREE.MeshBasicMaterial({ color: 0x1b1a18, depthTest: false })
  let live: Live[] = []
  let list: Panel[] = []

  const drop = () => {
    live.forEach(l => {
      l.rt.dispose()
      paper.remove(l.group)
      l.group.traverse(o => { (o as THREE.Mesh).geometry?.dispose() })
    })
    live = []
  }
  const flat = (pts: [number, number][], box: Live['box']) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))))
    const pos = geo.attributes.position, uv = geo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - box.x) / box.w, (pos.getY(i) - box.y) / box.h)
    return geo
  }
  const build = (W: number, H: number) => {
    const was = live.map(l => ({ k: l.k, shown: l.shown }))
    drop()
    const ratio = Math.min(1.5, renderer.getPixelRatio())
    live = list.map((panel, i) => {
      const xs = panel.poly.map(p => p[0]), ys = panel.poly.map(p => p[1])
      const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
      const rt = new THREE.WebGLRenderTarget(Math.max(2, Math.round(box.w * W * ratio)), Math.max(2, Math.round(box.h * H * ratio)), { samples: 4, type: THREE.HalfFloatType, stencilBuffer: true })
      panel.cam.resize(box.w * W, box.h * H)
      const group = new THREE.Group()
      const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length
      const edge = 3.5
      const border = new THREE.Mesh(flat(panel.poly.map(([x, y]) => [x + Math.sign(x - cx) * edge / W, y + Math.sign(y - cy) * edge / H]), box), ink)
      const image = new THREE.Mesh(flat(panel.poly, box), new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false }))
      border.renderOrder = i * 2
      image.renderOrder = i * 2 + 1
      group.add(border, image)
      group.visible = false
      paper.add(group)
      return { panel, rt, group, box, k: was[i]?.k ?? 0, shown: was[i]?.shown ?? false }
    })
  }
  return {
    get on() { return list.length > 0 },
    set(panels: Panel[], W: number, H: number) { drop(); list = panels; if (panels.length) build(W, H) },
    resize(W: number, H: number) { if (list.length) build(W, H) },
    show(i: number) { if (live[i]) live[i].shown = true },
    /** Un point du décor, vu dans la case `i`, en fraction d'écran (y vers le bas). */
    project(v: THREE.Vector3, i: number) {
      const l = live[i]
      if (!l) return v
      v.project(l.panel.cam.cam)
      return v.set(l.box.x + (v.x + 1) / 2 * l.box.w, 1 - (l.box.y + (v.y + 1) / 2 * l.box.h), v.z)
    },
    frame(scene: THREE.Scene, t: number, dt: number) {
      live.forEach(l => {
        if (!l.shown) return
        l.k = Math.min(1, l.k + dt / 0.3)
        const off = Math.pow(1 - l.k, 3), from = l.panel.from ?? [0, -0.4]
        l.group.visible = true
        l.group.position.set(from[0] * off, from[1] * off, 0)
        l.panel.cam.tick(t, dt)
        renderer.setRenderTarget(l.rt)
        renderer.render(scene, l.panel.cam.cam)
      })
      renderer.setRenderTarget(null)
      renderer.render(paper, ortho)
    },
    dispose() { drop(); list = [] },
  }
}
