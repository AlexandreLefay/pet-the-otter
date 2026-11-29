import { useEffect, useRef } from 'react'
import { OTTER_HOVER_ATTR, PLACE_HOVER_ATTR } from '../scene/input'
import { useGame } from '../game/store'

// Bout de la griffe de l'index dans le dessin : c'est le point de clic (1 unité = 1 px).
const TIP_X = 24
const TIP_Y = 3

/** Ce qui répond au clic (un bouton désactivé n'en fait pas partie). */
const CLICKABLE = 'button:not(:disabled), a[href], input[type="range"]:not(:disabled), .toast'
/** Là où on écrit : la patte s'efface devant le curseur de texte. */
const WRITABLE = 'textarea, input:not([type="range"])'

/**
 * Curseur « patte de loutre » à l'encre (souris uniquement). Trois poses :
 * ouverte au repos, index tendu avec trois traits sur ce qui se clique, et caresse sur une loutre.
 * Le bout de l'index est toujours le point de clic : toutes les poses pivotent autour de lui.
 * Pas de filtre « boil » ici : il ferait trembler le point visé.
 */
export function HandCursor() {
  const ref = useRef<HTMLDivElement>(null)
  const tap = useRef<SVGCircleElement>(null)
  // avec le « Gant en laine », la main porte un gant tricoté
  const mitten = useGame(s => (s.owned.gant || 0) > 0)

  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(pointer: fine)').matches) return
    const root = document.documentElement
    root.classList.add('has-hand-cursor')
    let x = 0, y = 0, seen = false

    /** la pose suit ce qui se trouve sous le point de clic */
    const look = () => {
      const at = seen ? document.elementFromPoint(x, y) : null
      const petting = root.hasAttribute(OTTER_HOVER_ATTR)
      el.classList.toggle('is-petting', petting)
      el.classList.toggle('is-pointing', !petting && (root.hasAttribute(PLACE_HOVER_ATTR) || !!at?.closest(CLICKABLE)))
      el.classList.toggle('is-writing', !!at?.closest(WRITABLE))
    }
    const place = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      seen = true
      el.style.transform = `translate3d(${x - TIP_X}px, ${y - TIP_Y}px, 0)`
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      place(e)
      el.classList.add('is-visible')
      if (!e.buttons) look()
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      place(e)
      look()
      el.classList.add('is-down')
      tap.current?.animate(
        [{ transform: 'scale(0.3)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }],
        { duration: 320, easing: 'ease-out' },
      )
    }
    const onUp = () => el.classList.remove('is-down')
    const onOut = (e: MouseEvent) => { if (!e.relatedTarget) el.classList.remove('is-visible') }
    // la scène signale par un attribut sur <html> une loutre ou un lieu sous la souris
    const mo = new MutationObserver(look)
    mo.observe(root, { attributes: true, attributeFilter: [OTTER_HOVER_ATTR, PLACE_HOVER_ATTR] })
    // un bouton peut apparaître ou disparaître sous une souris immobile
    const id = setInterval(() => { if (!document.hidden && !el.classList.contains('is-down')) look() }, 250)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('blur', onUp)
    document.addEventListener('mouseout', onOut)
    return () => {
      mo.disconnect()
      clearInterval(id)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('blur', onUp)
      document.removeEventListener('mouseout', onOut)
      root.classList.remove('has-hand-cursor')
    }
  }, [])

  return (
    <div ref={ref} className="hand-cursor" aria-hidden>
      <svg viewBox="0 0 56 60" width={56} height={60}>
        <circle ref={tap} className="hand-cursor__tap" cx={TIP_X} cy={TIP_Y} r={15} />
        <g className="hand-cursor__hand">
          <g className="hand-cursor__open"><Paw d={OPEN} folds={WEBS} claws={OPEN_CLAWS} mitten={mitten} /></g>
          <g className="hand-cursor__point">
            <path d="M24 -3.5 v-5 M16.8 -0.6 l-3.6 -3.4 M31.2 -0.6 l3.6 -3.4" stroke="#faf9f6" strokeWidth={5} strokeLinecap="round" />
            <path d="M24 -3.5 v-5 M16.8 -0.6 l-3.6 -3.4 M31.2 -0.6 l3.6 -3.4" stroke="#1b1a18" strokeWidth={2} strokeLinecap="round" />
            <Paw d={POINT} folds={KNUCKLES} claws={POINT_CLAWS} mitten={mitten} />
          </g>
        </g>
      </svg>
    </div>
  )
}

/** Une pose : halo de papier (lisible sur tout fond), ombre dure, fourrure ou laine, détails à l'encre. */
function Paw({ d, folds, claws, mitten }: { d: string; folds: string; claws: string; mitten: boolean }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none" stroke="#1b1a18" strokeWidth={2.2}>
      <path d={d} stroke="#faf9f6" strokeWidth={5.6} />
      <path d={d} transform="translate(2.5 2.5)" fill="#1b1a18" stroke="none" opacity={0.18} />
      <path d={d} fill={mitten ? '#f1ece2' : '#cfcac1'} />
      {/* ombre hachurée, côté tranche de la main */}
      <path d="M40.5 29 l-3.4 4 M40.6 33.4 l-4.2 4.8 M38.8 39 l-2.6 3" strokeWidth={1.1} />
      <path d={folds} strokeWidth={1.7} />
      {mitten
        ? <>
            <path d={KNIT} strokeWidth={1.1} />
            {/* le poignet en côtes */}
            <path d="M18.6 43.6 L40.6 43.6 L41.4 52.4 L17.8 52.4 Z" fill="#dcd7cd" />
            <path d="M22.4 44.6 v6.8 M26.2 44.6 v6.8 M30 44.6 v6.8 M33.8 44.6 v6.8 M37.4 44.6 v6.8" strokeWidth={1.1} />
          </>
        : <>
            {/* reflet de poil mouillé */}
            <path d="M22.4 11 C21.9 15 22 19 22.2 23" stroke="#f3f0ea" strokeWidth={1.7} />
            <path d="M24.5 35 l1.4 2.4 M28.6 34 l1.2 2.6 M32.6 35.4 l0.8 2.4" strokeWidth={1.1} />
            <path d={claws} fill="#1b1a18" strokeWidth={1} />
          </>}
    </g>
  )
}

// Patte de loutre vue de dos, doigts vers le haut, pouce à gauche, poignet en touffes.
const WRIST = 'C41.6 42 41 45 41.4 50 L38 47.6 L35 51.6 L31.4 48.2 L27.6 52 L24.4 48.2 L21 51 L18.4 48.4 C18.8 45 18.8 42.6 18.6 40.4 '
const THUMB = 'C16 37.4 13.6 34 11.4 30.6 C9.8 27.8 12.4 25.2 15 26.8 L18.8 29.6 '
// l'index tendu, les autres doigts repliés
const POINT =
  'M18.8 29.6 L19 9 C19.2 5.4 21.4 3 24 3 C26.6 3 28.8 5.4 28.9 9 L29 20 ' +
  'C30 17.6 34 17.8 34.6 21 C36 19 39.6 19.8 39.8 23 C41.4 21.6 44.4 22.8 44.4 26 C44.4 31 43 35.6 41.4 39.4 ' + WRIST + THUMB + 'Z'
const KNUCKLES = 'M29 20 L29 25.4 M34.6 21 L34.5 25.8 M39.8 23 L39.4 27'
const POINT_CLAWS = 'M22.3 6 C22.6 4.4 23.2 3.2 24 1.6 C24.8 3.2 25.4 4.4 25.7 6 C24.8 6.8 23.2 6.8 22.3 6 Z'
// la main ouverte : quatre doigts courts, palmés
const OPEN =
  'M18.8 29.6 L19 9 C19.2 5.4 21.4 3 24 3 C26.6 3 28.6 5.6 28.7 9 C29.8 6.2 31.8 5.2 33.8 6 C36 7 36.8 9.8 36.4 13 ' +
  'C37.8 11 40 10.6 41.6 11.8 C43.4 13.2 43.4 16.2 42.6 19 C44.2 17.8 46.2 18.4 47 20.2 C48.2 23 46.4 27.6 44.6 31.4 C43.4 34.4 42.4 37 41.4 39.4 ' + WRIST + THUMB + 'Z'
const WEBS = 'M28.7 9 L28.8 18.6 M36.4 13 L35.2 20.4 M42.6 19 L40.6 24.4'
const OPEN_CLAWS = POINT_CLAWS + ' M32.2 8.4 C32.8 7 33.4 6 34.4 4.8 C34.9 6.4 35 7.6 34.9 9 C34 9.6 32.8 9.2 32.2 8.4 Z M39.6 14 C40.4 12.8 41.4 11.8 42.6 10.8 C42.8 12.4 42.6 13.6 42.2 14.8 C41.2 15.2 40.2 14.8 39.6 14 Z M44.4 20.8 C45.4 19.8 46.6 19 47.8 18.4 C47.8 20 47.4 21 46.8 22 C45.8 22.2 44.9 21.7 44.4 20.8 Z'
// mailles du tricot
const KNIT = 'M22.4 14 l1.5 1.7 l1.5 -1.7 M22.4 21 l1.5 1.7 l1.5 -1.7 M22.4 30 l1.5 1.7 l1.5 -1.7 M29.6 31.4 l1.5 1.7 l1.5 -1.7 M25.6 37 l1.5 1.7 l1.5 -1.7 M32 38 l1.5 1.7 l1.5 -1.7'
