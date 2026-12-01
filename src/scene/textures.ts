import * as THREE from 'three'
import { GREYS, WHEEL, type TableCard } from '../game/casino'
import { tr } from '../i18n'

// ——— Textures dessinées sur canevas : enseigne et tables du casino, dés, cartes, banderole
// de l'avion. Les plus coûteuses sont mises en cache (une fois, ou une fois par carte).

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

/** Enseigne du casino, au-dessus de l'entrée. */
export const signTexture = () => painted(256, 96, x => {
  x.fillStyle = '#f6f2ea'; x.fillRect(0, 0, 256, 96)
  x.strokeStyle = '#1b1a18'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 90)
  x.fillStyle = '#1b1a18'; x.font = '700 52px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText('カジノ', 128, 50)
}, true)

/** Tapis de blackjack : arcs, cases de mise, « blackjack paie 3 pour 2 ». */
export const feltTexture = () => painted(512, 512, x => {
  x.fillStyle = '#a39e95'
  x.fillRect(0, 0, 512, 512)
  // le côté du joueur (le bord arrondi) est à droite du canevas (cf. UV du cylindre)
  x.translate(256, 256)
  x.rotate(-Math.PI / 2)
  x.strokeStyle = '#1b1a18'
  x.fillStyle = '#1b1a18'
  x.lineWidth = 5
  x.beginPath(); x.arc(0, 0, 175, 0.15, Math.PI - 0.15); x.stroke()
  x.lineWidth = 3
  x.beginPath(); x.arc(0, 0, 120, 0.35, Math.PI - 0.35); x.stroke()
  // cinq cases de mise
  for (let k = 0; k < 5; k++) {
    const a = 0.45 + (k / 4) * (Math.PI - 0.9)
    x.beginPath(); x.arc(Math.cos(a) * 205, Math.sin(a) * 205, 22, 0, Math.PI * 2); x.stroke()
  }
  // textes en arc
  const arcText = (txt: string, r: number, size: number) => {
    x.font = `700 ${size}px "Space Mono", monospace`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    const span = txt.length * size * 0.62 / r
    for (let k = 0; k < txt.length; k++) {
      const a = Math.PI / 2 + span / 2 - (k + 0.5) * (span / txt.length)
      x.save()
      x.translate(Math.cos(a) * r, Math.sin(a) * r)
      x.rotate(a - Math.PI / 2)
      x.fillText(txt[k], 0, 0)
      x.restore()
    }
  }
  arcText(tr('BLACKJACK PAIE 3 POUR 2'), 148, 19)
  arcText(tr('LE CROUPIER S’ARRÊTE À 17'), 96, 14)
}, true)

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

let rouletteTex: THREE.Texture | null = null
/** Roue de roulette : les 37 cases dans l'ordre de la roue, moyeu au centre. */
export const rouletteTexture = () => (rouletteTex ??= painted(256, 256, x => {
  const step = (Math.PI * 2) / 37
  WHEEL.forEach((n, i) => {
    x.beginPath(); x.moveTo(128, 128)
    x.arc(128, 128, 126, i * step, (i + 1) * step)
    x.fillStyle = n === 0 ? '#ffffff' : GREYS.has(n) ? '#9a958d' : '#1b1a18'
    x.fill()
  })
  x.fillStyle = '#5f5b55'; x.beginPath(); x.arc(128, 128, 64, 0, Math.PI * 2); x.fill()
  x.strokeStyle = '#1b1a18'; x.lineWidth = 3; x.stroke()
}))
/** Tapis de roulette : zéro, grille 3 × 12 (gris = « rouge »), douzaines et chances simples. */
export const rouletteLayoutTexture = () => {
  const tex = painted(640, 460, x => {
    x.fillStyle = '#a39e95'; x.fillRect(0, 0, 640, 460)
    x.strokeStyle = '#1b1a18'; x.lineWidth = 3
    const cw = 42, ch = 70, ox = 70, oy = 30
    x.font = '700 22px "Space Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'
    // zéro
    x.fillStyle = '#ffffff'; x.fillRect(ox - 50, oy, 50, ch * 3); x.strokeRect(ox - 50, oy, 50, ch * 3)
    x.fillStyle = '#1b1a18'; x.fillText('0', ox - 25, oy + ch * 1.5)
    for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) {
      const n = c * 3 + (3 - r)
      const X = ox + c * cw, Y = oy + r * ch
      x.fillStyle = GREYS.has(n) ? '#8f8a83' : '#1b1a18'
      x.fillRect(X, Y, cw, ch); x.strokeRect(X, Y, cw, ch)
      x.fillStyle = GREYS.has(n) ? '#1b1a18' : '#ffffff'
      x.save(); x.translate(X + cw / 2, Y + ch / 2); x.rotate(-Math.PI / 2); x.fillText(String(n), 0, 0); x.restore()
    }
    // douzaines et chances simples
    x.font = '700 18px "Space Mono", monospace'
    ;[tr('1re 12'), tr('2e 12'), tr('3e 12')].forEach((t, i) => { const X = ox + i * cw * 4; x.strokeRect(X, oy + ch * 3, cw * 4, 50); x.fillStyle = '#1b1a18'; x.fillText(t, X + cw * 2, oy + ch * 3 + 25) })
    ;['1–18', tr('PAIR'), '◆', '◆', tr('IMPAIR'), '19–36'].forEach((t, i) => {
      const X = ox + i * cw * 2, Y = oy + ch * 3 + 50
      x.strokeRect(X, Y, cw * 2, 50)
      x.fillStyle = t === '◆' ? (i === 2 ? '#8f8a83' : '#1b1a18') : '#1b1a18'
      x.font = t === '◆' ? '700 34px serif' : '700 16px "Space Mono", monospace'
      x.fillText(t, X + cw, Y + 26)
    })
  }, true)
  tex.anisotropy = 4
  return tex
}
/** Tatami : brins de paille et bordure noire (heri). */
export const tatamiTexture = () => painted(256, 192, x => {
  x.fillStyle = '#ddd5c4'; x.fillRect(0, 0, 256, 192)
  x.strokeStyle = 'rgba(27,26,24,0.18)'; x.lineWidth = 1
  for (let k = 0; k < 256; k += 4) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, 192); x.stroke() }
  x.fillStyle = '#1b1a18'
  x.fillRect(0, 0, 256, 12); x.fillRect(0, 180, 256, 12)
  x.fillStyle = '#6b6863'
  for (let k = 6; k < 256; k += 16) { x.fillRect(k, 4, 6, 4); x.fillRect(k, 184, 6, 4) }
})
// dés : une texture de points par face (dessinée une fois)
let diceMats: THREE.Material[] | null = null
export const diceMaterials = () => {
  if (diceMats) return diceMats
  const PIPS: Record<number, [number, number][]> = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }
  // ordre des faces d'une BoxGeometry : +x, −x, +y, −y, +z, −z
  diceMats = [3, 4, 1, 6, 2, 5].map(n => new THREE.MeshBasicMaterial({
    map: painted(64, 64, x => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64)
      x.fillStyle = '#1b1a18'
      PIPS[n].forEach(([i, j]) => { x.beginPath(); x.arc(14 + i * 18, 14 + j * 18, 6, 0, Math.PI * 2); x.fill() })
    }),
  }))
  return diceMats
}
// rotation d'un dé pour montrer la face `n` vers le haut
export const DICE_UP: Record<number, [number, number, number]> = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] }
// cartes à jouer : une texture par carte (dessinée une fois), à l'encre sur blanc
const cardTex = new Map<string, THREE.Texture>()
export const cardTexture = (c: TableCard) => {
  const key = c.hidden ? 'dos' : c.rank + c.suit
  let tex = cardTex.get(key)
  if (tex) return tex
  tex = painted(144, 200, x => {
    x.fillStyle = '#ffffff'
    x.fillRect(0, 0, 144, 200)
    x.strokeStyle = '#1b1a18'
    x.lineWidth = 8
    x.strokeRect(4, 4, 136, 192)
    if (c.hidden) {
      // dos de carte : hachures
      x.lineWidth = 4
      for (let k = -200; k < 200; k += 16) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 200, 200); x.stroke() }
      x.lineWidth = 8
      x.strokeRect(4, 4, 136, 192)
    } else {
      const soft = c.suit === '♥' || c.suit === '♦'
      x.fillStyle = soft ? '#6b6863' : '#1b1a18'
      x.font = '700 44px "Space Mono", monospace'
      x.textAlign = 'left'
      x.textBaseline = 'top'
      x.fillText(c.rank, 14, 10)
      x.font = '700 84px serif'
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText(c.suit, 72, 118)
    }
  }, true)
  cardTex.set(key, tex)
  return tex
}

/** Libère les textures de cartes (elles ne sont pas toujours dans la scène). */
export const disposeCardTextures = () => cardTex.forEach(t => t.dispose())
