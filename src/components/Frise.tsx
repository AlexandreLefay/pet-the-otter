import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useGame } from '../game/store'
import { LORE, STORY_PARTS } from '../game/data'
import { tr } from '../i18n'

// ——— La frise de l'histoire : une longue tapisserie à l'encre qu'on déroule de gauche à droite.
// Chaque page lue devient une vignette accrochée au fil ; les autres restent sous un voile de
// papier. Les quatre parties s'ouvrent sur un sceau, une petite loutre attend sur la dernière page
// lue, et le fil s'arrête sur le ciel du chapitre 2, sans rien en dire.

/** Petits dessins au trait (viewBox 40 × 40), un par page ; un galet par défaut. */
const G: Record<string, string> = {
  storm: 'M10 20 C6 20 5 14 10 13 C11 7 19 6 21 11 C24 8 31 10 30 16 C34 17 33 22 29 22 H11 M20 22 L16 30 H21 L18 37',
  pebbles: 'M8 26 C8 21 16 20 19 24 C21 28 16 31 12 30 C9 30 8 28 8 26 Z M21 18 C21 13 29 12 32 16 C34 20 29 23 25 22 C22 22 21 20 21 18 Z M20 32 C20 29 25 28 27 31 C28 33 25 35 23 35 C21 35 20 34 20 32 Z',
  pebble: 'M9 24 C8 16 18 11 26 13 C33 15 34 24 29 28 C23 32 11 31 9 24 Z M15 21 C17 18 21 17 24 18',
  star: 'M20 6 L23.5 15.5 L33 16 L25.5 22 L28 31.5 L20 26 L12 31.5 L14.5 22 L7 16 L16.5 15.5 Z',
  baby: 'M12 24 C12 17 28 17 28 24 C28 31 12 31 12 24 Z M13 19 C11 16 13 14 15 16 M27 19 C29 16 27 14 25 16 M17 23 H17.5 M22.5 23 H23 M19 27 C19.5 28 20.5 28 21 27',
  bubble: 'M8 10 H32 V25 H18 L12 31 V25 H8 Z M14 18 H14.5 M20 18 H20.5 M26 18 H26.5',
  rock: 'M6 31 L11 17 L19 11 L28 14 L34 31 Z M15 23 L19 19 M24 21 L27 25',
  band: 'M6 27 C6 22 14 22 14 27 C14 31 6 31 6 27 Z M16 24 C16 19 24 19 24 24 C24 28 16 28 16 24 Z M26 27 C26 22 34 22 34 27 C34 31 26 31 26 27 Z',
  boat: 'M6 24 H34 L29 31 H11 Z M20 24 V8 L30 20 H20 M4 35 C8 33 12 37 16 35 C20 33 24 37 28 35 C32 33 34 35 36 35',
  hat: 'M8 27 H32 M13 27 V15 C13 12 27 12 27 15 V27 M13 22 H27',
  wave: 'M4 26 C8 20 12 20 14 24 C16 28 20 28 22 22 C24 14 32 12 36 18 C32 17 29 19 30 23 M4 33 C10 30 14 35 20 33 C26 31 30 35 36 32',
  lantern: 'M14 10 H26 M15 10 C10 15 10 27 15 32 H25 C30 27 30 15 25 10 M20 6 V10 M14 18 H26 M13 25 H27 M20 32 V36',
  cards: 'M9 12 L21 9 L25 29 L13 32 Z M21 11 L31 14 L26 33 L22 32 M14 15 L16 15 M19 25 L21 24',
  plane: 'M6 22 H30 C34 22 34 18 30 18 H6 Z M15 18 L13 9 M15 22 L13 31 M10 9 H18 M10 31 H18 M32 16 V24 M6 18 L4 13 H8 L10 18',
  heart: 'M20 32 C10 25 6 19 9 14 C12 9 18 11 20 15 C22 11 28 9 31 14 C34 19 30 25 20 32 Z',
  moon: 'M26 8 C17 9 12 18 15 26 C18 33 27 35 32 30 C24 30 19 23 21 16 C22 12 24 10 26 8 Z M10 10 L11 12 M8 20 H10',
  lighthouse: 'M15 34 L17 14 H23 L25 34 Z M16 14 H24 L22 8 H18 Z M16.5 21 H23.5 M15.8 28 H24.2 M24 10 L34 6 M24 12 L34 15',
  swords: 'M9 9 L29 29 M31 9 L11 29 M25 27 L31 33 M15 27 L9 33 M27 25 L31 23 M13 25 L9 23',
  drop: 'M20 6 C14 16 11 21 11 25 C11 31 16 34 20 34 C24 34 29 31 29 25 C29 21 26 16 20 6 Z M16 26 C16 28 17 29 19 30',
  scroll: 'M10 10 H28 C31 10 31 15 28 15 H12 V30 C12 33 7 33 7 30 V12 C7 10 9 10 10 10 Z M28 15 V30 H12 M16 20 H24 M16 25 H22',
  spiral: 'M20 20 C22 18 24 21 22 23 C19 26 15 22 17 18 C20 13 28 16 27 23 C26 30 15 31 12 24 C9 16 16 8 25 10',
  cape: 'M14 8 H26 L30 33 L25 30 L20 34 L15 30 L10 33 Z M14 8 L20 15 L26 8',
  mill: 'M16 34 L18 18 H22 L24 34 Z M20 16 L10 6 M20 16 L30 6 M20 16 L10 26 M20 16 L30 26',
  pearl: 'M8 26 C10 16 30 16 32 26 Z M14 22 C14 18 20 16 22 19 M20 26 C20 21 26 21 26 26',
  eye: 'M5 20 C12 10 28 10 35 20 C28 30 12 30 5 20 Z M20 15 C26 15 26 25 20 25 C14 25 14 15 20 15 Z M19 19 H20',
  halo: 'M12 9 C12 5 28 5 28 9 C28 13 12 13 12 9 Z M13 31 C13 22 27 22 27 31 Z M16 20 C16 15 24 15 24 20',
  house: 'M8 33 V18 L20 8 L32 18 V33 Z M17 33 V25 H23 V33 M12 22 H15',
  rainbow: 'M6 30 C6 14 34 14 34 30 M10 30 C10 19 30 19 30 30 M14 30 C14 23 26 23 26 30',
  bird: 'M5 18 C10 13 16 14 20 20 C24 14 30 13 35 18 M20 20 L20 24 M14 30 C17 28 23 28 26 30',
  rocket: 'M20 5 C27 11 27 22 24 29 H16 C13 22 13 11 20 5 Z M20 15 C22 15 22 19 20 19 C18 19 18 15 20 15 Z M16 24 L10 31 L15 30 M24 24 L30 31 L25 30 M18 32 L20 37 L22 32',
}
const GLYPH: Record<string, string> = {
  flaque: 'storm', galets: 'pebbles', ciel: 'star', vide: 'pebble', bebe: 'baby', mot: 'bubble', ministre: 'rock',
  bande: 'band', bateau: 'boat', cousin: 'hat', jumeau: 'baby', riviere: 'wave', casino: 'lantern', blackjack: 'cards',
  avion: 'plane', cascade: 'wave', grandmere: 'heart', berceuse: 'moon', phare: 'lighthouse', arene: 'swords',
  rumeur: 'bubble', pleine: 'drop', maree: 'wave', papier: 'scroll', retour: 'spiral', cape: 'cape', moulin: 'mill',
  perles: 'pearl', reflet: 'eye', sainte: 'halo', voisins: 'house', legende: 'scroll', arcenciel: 'rainbow',
  goelands: 'bird', milliard: 'rocket',
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

const Glyph = ({ id }: { id: string }) => (
  <svg className="frise__glyph" viewBox="0 0 40 40" aria-hidden>
    <path d={G[GLYPH[id] ?? 'pebble']} />
  </svg>
)

/** La petite loutre qui attend sur la dernière page lue (vue de dos, sur le fil). */
const Walker = () => (
  <svg className="frise__walker" viewBox="0 0 48 40" aria-hidden>
    <path className="frise__walker-body" d="M8 30 C6 20 14 12 24 12 C34 12 42 20 40 30 C38 36 10 36 8 30 Z" />
    <path d="M15 15 C13 11 16 9 18 12 M33 15 C35 11 32 9 30 12" />
    <path d="M18 22 H18.5 M29.5 22 H30 M22 26 C23 27.5 25 27.5 26 26 M10 33 C6 34 4 31 6 29 M38 33 C42 34 44 31 42 29" />
  </svg>
)

/** La frise, par-dessus le jeu. `onClose` la referme (bouton, Échap, ou clic hors du fil). */
export function Frise({ onClose }: { onClose: () => void }) {
  const chapters = useGame(s => s.chapters)
  const finished = useGame(s => s.finished)
  const playCine = useGame(s => s.playCine)
  // revoir une scène : on referme la frise, la cinématique prend tout l'écran
  const play = (k: Parameters<typeof playCine>[0]) => { onClose(); playCine(k) }
  const track = useRef<HTMLDivElement>(null)
  const here = useRef<HTMLDivElement>(null)

  // la dernière page lue, dans l'ordre du récit
  // seulement l'essentiel du récit : les autres pages restent dans les notifications
  const parts = STORY_PARTS.map(p => ({ ...p, pages: p.pages.filter(c => LORE.includes(c.id)) }))
  const pages = parts.flatMap(p => p.pages)
  const order = new Map(pages.map((c, i) => [c.id, i]))
  const lastRead = [...pages].reverse().find(c => chapters.includes(c.id))?.id

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      const el = track.current
      if (el && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) el.scrollBy({ left: e.key === 'ArrowRight' ? 320 : -320, behavior: 'smooth' })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  // on ouvre la frise là où en est la loutre
  useLayoutEffect(() => {
    const el = track.current, at = here.current
    if (!el || !at) return
    const a = at.getBoundingClientRect(), t = el.getBoundingClientRect()
    el.scrollLeft = Math.max(0, el.scrollLeft + a.left + a.width / 2 - t.left - t.width / 2)
  }, [])

  // la molette fait dérouler la frise de côté
  useEffect(() => {
    const el = track.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])

  // à la souris : on attrape la frise et on la fait glisser (le doigt, lui, défile déjà tout seul),
  // avec un peu d'élan au lâcher ; un glisser ne compte pas comme un clic
  useEffect(() => {
    const el = track.current
    if (!el) return
    let from: { x: number; left: number } | null = null
    let moved = false, speed = 0, lastX = 0, lastT = 0, coast = 0
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      cancelAnimationFrame(coast)
      from = { x: e.clientX, left: el.scrollLeft }
      moved = false
      speed = 0
      lastX = e.clientX
      lastT = e.timeStamp
    }
    const move = (e: PointerEvent) => {
      if (!from) return
      if (!moved && Math.abs(e.clientX - from.x) < 5) return
      if (!moved) {
        moved = true
        el.setPointerCapture(e.pointerId)
        el.classList.add('frise__track--drag')
      }
      el.scrollLeft = from.left - (e.clientX - from.x)
      const dt = Math.max(1, e.timeStamp - lastT)
      speed = 0.7 * speed + 0.3 * ((lastX - e.clientX) / dt)
      lastX = e.clientX
      lastT = e.timeStamp
    }
    const up = () => {
      if (!from) return
      from = null
      el.classList.remove('frise__track--drag')
      if (!moved || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      // l'élan : la frise continue un peu, puis s'arrête
      let v = speed * 16
      const glide = () => {
        if (Math.abs(v) < 0.5) return
        el.scrollLeft += v
        v *= 0.92
        coast = requestAnimationFrame(glide)
      }
      coast = requestAnimationFrame(glide)
    }
    const click = (e: MouseEvent) => {
      if (!moved) return
      e.stopPropagation()
      e.preventDefault()
      moved = false
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('click', click, true)
    return () => {
      cancelAnimationFrame(coast)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('click', click, true)
    }
  }, [])

  const host = document.querySelector('.game') ?? document.body
  return createPortal(
    <div className="frise" role="dialog" aria-label={tr('La frise de l’histoire')}>
      <header className="frise__head">
        <span className="story__no">{tr('Chapitre 1')}</span>
        <h2 className="frise__title">{tr('La flaque')}</h2>
        <span className="frise__hint">{chapters.filter(id => order.has(id)).length} / {pages.length} {tr('pages')} · {tr('glisse ou fais défiler pour dérouler le fil')}</span>
        <div className="replay frise__replay">
          <button className="btn-s" onClick={() => play('intro')}>{tr('▸ revoir l’arrivée')}</button>
          {chapters.includes('goelands') && <button className="btn-s" onClick={() => play('boss')}>{tr('▸ revoir le Percepteur')}</button>}
          {finished && <button className="btn-s" onClick={() => play('revolution')}>{tr('▸ revoir la révolution')}</button>}
          {finished && <button className="btn-s" onClick={() => play('outro')}>{tr('▸ revoir la fin')}</button>}
        </div>
        <button className="btn-s frise__close" onClick={onClose}>{tr('fermer')}</button>
      </header>
      <div className="frise__track" ref={track}>
        <div className="frise__rail">
          <div className="frise__start" aria-hidden>
            <svg viewBox="0 0 60 120"><path d="M50 60 C30 60 20 40 30 25 C38 14 52 22 46 32 M50 60 C30 60 20 80 30 95 C38 106 52 98 46 88" /></svg>
          </div>
          {parts.map((part, pi) => {
            const opened = part.pages.some(c => chapters.includes(c.id))
            return (
              <section key={part.title} className={'frise__part' + (opened ? '' : ' frise__part--locked')}>
                <div className="frise__seal">
                  <svg viewBox="0 0 120 120" aria-hidden>
                    <circle cx="60" cy="60" r="46" />
                    <circle cx="60" cy="60" r="38" className="frise__seal-inner" />
                    {Array.from({ length: 16 }, (_, i) => {
                      const a = (i / 16) * Math.PI * 2
                      return <path key={i} d={`M${60 + Math.cos(a) * 49} ${60 + Math.sin(a) * 49} L${60 + Math.cos(a) * 55} ${60 + Math.sin(a) * 55}`} />
                    })}
                  </svg>
                  <span className="frise__roman">{ROMAN[pi]}</span>
                  <span className="frise__part-title">{opened ? part.title : '? ? ?'}</span>
                </div>
                {part.pages.map(c => {
                  const read = chapters.includes(c.id)
                  const i = order.get(c.id) ?? 0
                  const up = i % 2 === 0
                  const isHere = c.id === lastRead
                  return (
                    <div key={c.id} ref={isHere ? here : undefined}
                      className={'frise__page' + (up ? ' frise__page--up' : ' frise__page--down') + (read ? '' : ' frise__page--veiled') + (isHere ? ' frise__page--here' : '')}>
                      <span className="frise__knot" aria-hidden />
                      <span className="frise__string" aria-hidden />
                      <article className="frise__card">
                        {read ? (
                          <>
                            <div className="frise__card-top"><Glyph id={c.id} /><span className="frise__no">{i + 1}</span></div>
                            <h3>{c.title}</h3>
                            <p>{c.text}</p>
                          </>
                        ) : (
                          <div className="frise__veil"><span>?</span></div>
                        )}
                      </article>
                      {isHere && <Walker />}
                    </div>
                  )
                })}
              </section>
            )
          })}
          <div className="frise__end">
            <svg viewBox="0 0 220 160" aria-hidden>
              <path d="M30 110 C10 110 10 80 34 82 C34 56 70 50 80 72 C88 52 124 54 122 80 C146 74 156 108 128 110 Z" />
              <path className="frise__dash" d="M150 40 L153 48 L161 49 L155 54 L157 62 L150 57 L143 62 L145 54 L139 49 L147 48 Z" />
              <path className="frise__dash" d="M178 92 L180 96 L184 96 L181 99 L182 103 L178 101 L174 103 L175 99 L172 96 L176 96 Z" />
            </svg>
            <span className="story__no">{tr('Chapitre 2')}</span>
            <b>{finished ? tr('Le ciel') : '? ? ?'}</b>
            <small>{tr('à venir')}</small>
          </div>
        </div>
      </div>
    </div>,
    host,
  )
}
