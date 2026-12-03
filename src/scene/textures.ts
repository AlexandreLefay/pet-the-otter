import * as THREE from 'three'

// ——— Textures dessinées sur canevas (`painted`), et la banderole de l'avion.

/**
 * Texture dessinée sur un canevas de w × h. Quand elle contient du texte, on la redessine
 * une fois les polices chargées (Space Mono peut arriver après la première image).
 */
export const painted = (w: number, h: number, paint: (x: CanvasRenderingContext2D) => void, text = false) => {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const x = cv.getContext('2d')!
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  const draw = () => {
    x.setTransform(1, 0, 0, 1, 0, 0)
    paint(x)
    tex.needsUpdate = true
  }
  draw()
  if (text) document.fonts?.ready.then(draw)
  return tex
}

/** Banderole tirée par l'avion. */
export const bannerTexture = () => {
  const tex = painted(640, 128, x => {
    x.fillStyle = '#fbfaf8'
    x.fillRect(0, 0, 640, 128)
    x.strokeStyle = '#1b1a18'
    x.lineWidth = 8
    x.strokeRect(4, 4, 632, 120)
    x.fillStyle = '#1b1a18'
    x.font = '700 76px "Space Mono", monospace'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText('I ♥ OTTER', 320, 68)
  }, true)
  tex.anisotropy = 4
  return tex
}
