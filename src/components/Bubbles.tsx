import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cineAnchors, type Bubble } from '../game/cineBus'

// ——— Les bulles de manga, par-dessus les animations d'histoire : parole, cri, pensée, voix d'en
// haut, récitatif et onomatopées. Elles suivent celui qui parle.

const BAR = 0.075
const PAD_X = 34, PAD_Y = 20

/** Le contour d'une bulle autour d'un texte de w × h, centré en 0. */
function outline(kind: Bubble['kind'], w: number, h: number, seed: number) {
  const rnd = (i: number) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x) }
  const a = w / 2 + PAD_X, b = h / 2 + PAD_Y
  const spiky = kind === 'shout' || kind === 'dark'
  const n = spiky ? 2 * Math.max(11, Math.round((a + b) / 13)) : 72
  const pts: string[] = []
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    const c = Math.cos(t), s = Math.sin(t), p = spiky ? 2 / 2.2 : 2 / 2.7
    let x = a * Math.sign(c) * Math.pow(Math.abs(c), p), y = b * Math.sign(s) * Math.pow(Math.abs(s), p)
    if (spiky) {
      // les piques ont la même longueur partout, quelle que soit la forme
      const grow = i % 2 ? 1 : 14 + rnd(i) * 20, len = Math.hypot(x, y) || 1
      x += (x / len) * grow
      y += (y / len) * grow
    } else {
      const k = kind === 'think' ? 1 + 0.13 * Math.abs(Math.sin(t * 5.5)) : 1 + 0.018 * Math.sin(t * 3 + seed) + 0.012 * Math.sin(t * 5 + seed * 2)
      x *= k
      y *= k
    }
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
  }
  return pts.join(' ')
}

/** Appelle `f` à chaque image. */
const everyFrame = (f: () => void) => {
  let raf = 0
  const go = () => { raf = requestAnimationFrame(go); f() }
  go()
  return () => cancelAnimationFrame(raf)
}

function Balloon({ b }: { b: Bubble }) {
  const box = useRef<HTMLDivElement>(null), text = useRef<HTMLParagraphElement>(null)
  const tail = useRef<SVGPolygonElement>(null), join = useRef<SVGPolygonElement>(null), dots = useRef<SVGGElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    // la largeur du texte lui-même : équilibré sur deux lignes, il ne remplit pas sa boîte
    const el = text.current!, range = document.createRange()
    range.selectNodeContents(el)
    const k = el.offsetWidth / (el.getBoundingClientRect().width || 1)
    setSize({ w: Math.min(el.offsetWidth, range.getBoundingClientRect().width * k + 8), h: el.offsetHeight })
  }, [b.text])
  useEffect(() => everyFrame(() => {
    const at = cineAnchors.get(b.id), el = box.current
    if (!at || !el) return
    const W = window.innerWidth, H = window.innerHeight, m = Math.min(W, H)
    const a = size.w / 2 + PAD_X, c = size.h / 2 + PAD_Y
    const edges = b.kind === 'shout' || b.kind === 'dark' ? 38 : 14
    const x = Math.max(a + edges, Math.min(W - a - edges, at.x + b.off[0] * m))
    // au-dessus (ou au-dessous) de celui qui parle : elle ne lui cache pas la tête
    const down = b.off[1] > 0 ? 1 : -1
    const gap = Math.abs(x - at.x) < a + 24 ? Math.max(Math.abs(b.off[1]) * m, c + m * 0.075) : Math.abs(b.off[1]) * m
    const y = Math.max(H * BAR + c + edges, Math.min(H * (1 - BAR) - c - edges, at.y + down * gap))
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    el.style.visibility = 'visible'
    // la queue : elle part du bord, et s'arrête avant le visage
    const dx = at.x - x, dy = at.y - y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d
    const edge = 1 / Math.hypot(ux / a, uy / c)
    const tip = Math.max(edge + 14, Math.min(d - 26, edge + 70)), wide = 13, e = edge * 0.86
    const pt = (l: number, s: number) => `${(ux * l - uy * wide * s).toFixed(1)},${(uy * l + ux * wide * s).toFixed(1)}`
    tail.current?.setAttribute('points', `${pt(e, 1)} ${pt(tip, 0.7)} ${pt(e, -1)}`)
    join.current?.setAttribute('points', `${pt(e - 8, 0.86)} ${pt(edge + 5, 0.7)} ${pt(edge + 5, -0.5)} ${pt(e - 8, -0.86)}`)
    if (dots.current) [0.3, 0.8].forEach((k, i) => {
      const dot = dots.current!.children[i], l = edge + 12 + (tip - edge) * k
      dot.setAttribute('cx', String(ux * l))
      dot.setAttribute('cy', String(uy * l))
    })
  }), [b, size])
  return (
    <div ref={box} className={'balloon balloon--' + b.kind} style={{ visibility: 'hidden' }}>
      <div className="balloon__pop">
        {size.w > 0 && (
          <svg width="1" height="1" aria-hidden>
            <g className="balloon__ink">
              {b.kind === 'say' && <polygon ref={tail} />}
              <polygon points={outline(b.kind, size.w, size.h, b.id)} />
              {b.kind === 'say' && <polygon ref={join} className="balloon__join" />}
              {b.kind === 'think' && <g ref={dots}><circle r="9" /><circle r="5" /></g>}
            </g>
          </svg>
        )}
        <p ref={text}>{b.text}</p>
      </div>
    </div>
  )
}

function Sfx({ b }: { b: Bubble }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => everyFrame(() => {
    const at = cineAnchors.get(b.id), el = box.current
    if (!at || !el) return
    const W = window.innerWidth, H = window.innerHeight, m = Math.min(W, H)
    el.style.fontSize = `${Math.max(24, b.size * m)}px`
    const hw = Math.min(W / 2, Math.abs(Math.cos(b.tilt * Math.PI / 180)) * el.offsetWidth / 2 + (Math.abs(b.tilt) > 45 ? b.size * m * 0.6 : 10))
    const x = Math.max(hw, Math.min(W - hw, at.x + b.off[0] * m))
    const hh = Math.min(H * 0.4, Math.abs(Math.sin(b.tilt * Math.PI / 180)) * el.offsetWidth / 2 + b.size * m * 0.5)
    const y = Math.max(H * BAR + hh, Math.min(H * (1 - BAR) - hh, at.y + b.off[1] * m))
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    el.style.visibility = 'visible'
  }), [b])
  return (
    <div ref={box} className="sfx" style={{ visibility: 'hidden' }} aria-hidden>
      <b style={{ rotate: `${b.tilt}deg` }}>
        {[...b.text.replaceAll(' ', ' ')].map((c, i) => (
          <i key={i} style={{ transform: `translateY(${((i * 37) % 5 - 2) * 0.045}em) rotate(${((i * 53) % 7 - 3) * 3.2}deg) scale(${0.9 + ((i * 29) % 5) * 0.07})` }}><span style={{ animationDelay: `${i * 34}ms` }}>{c}</span></i>
        ))}
      </b>
    </div>
  )
}

export function Bubbles({ list }: { list: Bubble[] }) {
  return list.map(b => b.kind === 'box'
    ? <p key={b.id} className={'recit recit--' + b.corner}>{b.text}</p>
    : b.kind === 'sfx' ? <Sfx key={b.id} b={b} /> : <Balloon key={b.id} b={b} />)
}
