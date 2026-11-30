import * as THREE from 'three'
import type { Kit } from '../kit'
import type { Otters } from '../otter'
import { makeFoe } from './foes'
import { makeHero } from './heroes'

/** Les portraits des combattants (combat, bannières), dessinés avec les vrais modèles et gardés. */
export function createPortraits(kit: Kit, otters: Otters, renderer: THREE.WebGLRenderer) {
  const portraits = new Map<string, string>()
  return (model: string, side: 'hero' | 'enemy', big = false) => {
    const id = model + side + big
    const known = portraits.get(id)
    if (known) return known
    const w = big ? 900 : 160, h = big ? 620 : 160
    const s = new THREE.Scene()
    s.add(new THREE.AmbientLight(0xffffff, 1.3))
    const l = new THREE.DirectionalLight(0xffffff, 1.9)
    l.position.set(-3, 4, 5)
    s.add(l)
    const actor = side === 'hero' ? makeHero(kit, otters, model, big) : makeFoe(kit, model)
    actor.pose(big && side === 'hero' ? 'windup' : 'idle', 1000)
    for (let i = 0; i < 4; i++) actor.tick(1000 + i, 0.2)
    actor.root.rotation.y = side === 'hero' ? -0.35 : 0.35
    s.add(actor.root)
    const face = model === 'heron' ? [2.9, 2.0] : model === 'goeland' ? [2.35, 3.0] : model === 'mouette' ? [1.35, 1.7] : model === 'crabe' ? [0.6, 2.1] : model === 'raton' ? [1.08, 1.75] : model === 'cousin' ? [1.42, 2.15] : [1.34, 1.8]
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 30)
    const d = face[1] * (big ? 1.35 : 1.05)
    const y = face[0] - (big ? 0.1 : 0)
    cam.position.set(0, y + (big ? -0.15 : 0.05), d)
    cam.lookAt(0, y, 0)
    if (big) cam.rotateZ(side === 'hero' ? 0.1 : -0.1)
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 })
    const prev = renderer.getRenderTarget(), clear = renderer.getClearAlpha(), color = renderer.getClearColor(new THREE.Color())
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(s, cam)
    const px = new Uint8Array(w * h * 4)
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, px)
    renderer.setRenderTarget(prev)
    renderer.setClearColor(color, clear)
    rt.dispose()
    actor.root.traverse(o => (o as THREE.Mesh).geometry?.dispose())
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const x = cv.getContext('2d')!
    const img = x.createImageData(w, h)
    // l'image sort en lumière linéaire et à l'envers
    const lut = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.min(1, (i / 255) <= 0.0031308 ? (i / 255) * 12.92 : 1.055 * Math.pow(i / 255, 1 / 2.4) - 0.055)))
    for (let row = 0; row < h; row++) for (let i = 0; i < w; i++) {
      const a = (row * w + i) * 4, b = ((h - 1 - row) * w + i) * 4
      img.data[b] = lut[px[a]]
      img.data[b + 1] = lut[px[a + 1]]
      img.data[b + 2] = lut[px[a + 2]]
      img.data[b + 3] = px[a + 3]
    }
    x.putImageData(img, 0, 0)
    const url = cv.toDataURL()
    portraits.set(id, url)
    return url
  }
}
