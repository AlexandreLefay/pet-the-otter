import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useGame } from '../game/store'
import { FAMILY, LORE, STORY_PARTS, type Chapter } from '../game/data'
import { lang, tr } from '../i18n'

// ——— La frise de l'histoire : une longue tapisserie à l'encre qu'on déroule de gauche à droite.
// Chaque page lue devient une vignette (image du jeu + une phrase) accrochée au fil ; les autres restent sous un voile de
// papier. Les quatre parties s'ouvrent sur un sceau, une petite loutre attend sur la dernière page
// lue, et le fil s'arrête sur le ciel du chapitre 2, sans rien en dire.

// Chaque page du fil a sa vignette, tirée des cinématiques et des scènes du jeu (public/frise/).
/** Une phrase par page : l'image raconte le reste (le texte entier s'ouvre au clic). */
const CAPTION: Record<string, string> = {
  flaque: tr('Deux sœurs, une tornade, et au matin une seule patte.'),
  galets: tr('Une fusée coûte un milliard de galets. Elle en a un.'),
  cousin: tr('Octave Rivet, ingénieur, relit le devis.'),
  grandmere: tr('La grand-mère compte ses petites-filles. Il en manque une.'),
  sainte: tr('La sainte loutre arrive, et bénit toutes les questions.'),
  arene: tr('Pour aller si haut, mieux vaut savoir se battre.'),
  maree: tr('La vague a tout pris, sauf la survivante.'),
  reflet: tr('Deux yeux dans la flaque, puis plus rien.'),
  goelands: tr('Un héron en costume vient tout saisir.'),
  milliard: tr('Toute la famille se tient la patte. Personne ne lâche.'),
}
/** les images qui portent du texte écrit ont leur version anglaise */
const WORDY = new Set(['galets'])
const picture = (id: string) => `frise/${id}${lang === 'en' && WORDY.has(id) ? '_en' : ''}.webp`
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

/** La petite loutre qui attend sur la dernière page lue (vue de dos, sur le fil). */
const Walker = () => (
  <svg className="frise__walker" viewBox="0 0 48 40" aria-hidden>
    <path className="frise__walker-body" d="M8 30 C6 20 14 12 24 12 C34 12 42 20 40 30 C38 36 10 36 8 30 Z" />
    <path d="M15 15 C13 11 16 9 18 12 M33 15 C35 11 32 9 30 12" />
    <path d="M18 22 H18.5 M29.5 22 H30 M22 26 C23 27.5 25 27.5 26 26 M10 33 C6 34 4 31 6 29 M38 33 C42 34 44 31 42 29" />
  </svg>
)

/** Une carte du fil : l'image, le titre et une phrase si la page est lue ; un voile sinon. */
function Card({ c, no, read, onOpen, style }: { c: Chapter; no: number; read: boolean; onOpen: (id: string) => void; style?: CSSProperties }) {
  return (
    <article className={'frise__card' + (read ? '' : ' frise__card--veiled')} style={style}>
      {read ? (
        <button className="frise__open" onClick={() => onOpen(c.id)} aria-label={tr('Lire la page « {0} »', c.title)}>
          <span className="frise__pic"><img src={picture(c.id)} alt="" width={480} height={360} loading="lazy" draggable={false} /><span className="frise__no">{no}</span></span>
          <h3>{c.title}</h3>
          <p>{CAPTION[c.id] ?? c.text}</p>
        </button>
      ) : (
        <div className="frise__veil"><span>?</span></div>
      )}
    </article>
  )
}

/** La frise, par-dessus le jeu. `onClose` la referme (bouton, Échap, ou clic hors du fil). */
export function Frise({ onClose }: { onClose: () => void }) {
  const chapters = useGame(s => s.chapters)
  const finished = useGame(s => s.finished)
  const playCine = useGame(s => s.playCine)
  // revoir une scène : on referme la frise, la cinématique prend tout l'écran
  const play = (k: Parameters<typeof playCine>[0]) => { onClose(); playCine(k) }
  const track = useRef<HTMLDivElement>(null)
  const here = useRef<HTMLDivElement>(null)
  // la page ouverte en grand (son image et tout son texte)
  const [open, setOpen] = useState<string | null>(null)
  const openRef = useRef(open)
  useEffect(() => { openRef.current = open }, [open])

  // la dernière page lue, dans l'ordre du récit
  // seulement l'essentiel du récit : les autres pages restent dans les notifications
  // la famille fait un seul paquet de cartes serrées, à la place de la grand-mère : elles arrivent à peu près ensemble
  const family = STORY_PARTS.flatMap(p => p.pages).filter(c => FAMILY.includes(c.id))
  const parts = STORY_PARTS.map(p => ({
    ...p,
    slots: p.pages.filter(c => LORE.includes(c.id) && (c.id === 'grandmere' || !FAMILY.includes(c.id)))
      .map(c => (c.id === 'grandmere' ? family : [c])),
  }))
  const pages = parts.flatMap(p => p.slots.flat())
  const slotOf = new Map(parts.flatMap(p => p.slots).map((s, i) => [s, i]))
  const order = new Map(pages.map((c, i) => [c.id, i]))
  const lastRead = [...pages].reverse().find(c => chapters.includes(c.id))?.id

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (openRef.current) setOpen(null); else onClose() }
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
          {chapters.includes('cousin') && <button className="btn-s" onClick={() => play('engineer')}>{tr('▸ revoir l’ingénieur')}</button>}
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
            const opened = part.slots.flat().some(c => chapters.includes(c.id))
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
                {part.slots.map(slot => {
                  const up = (slotOf.get(slot) ?? 0) % 2 === 0
                  const isHere = slot.some(c => c.id === lastRead)
                  const pack = slot.length > 1
                  return (
                    <div key={slot[0].id} ref={isHere ? here : undefined}
                      style={pack ? { '--n': slot.length } as CSSProperties : undefined}
                      className={'frise__page' + (up ? ' frise__page--up' : ' frise__page--down') + (slot.some(c => chapters.includes(c.id)) ? '' : ' frise__page--veiled') + (isHere ? ' frise__page--here' : '') + (pack ? ' frise__page--pack' : '')}>
                      <span className="frise__knot" aria-hidden />
                      <span className="frise__string" aria-hidden />
                      {slot.map((c, k) => (
                        <Card key={c.id} c={c} no={(order.get(c.id) ?? 0) + 1} read={chapters.includes(c.id)} onOpen={setOpen}
                          style={pack ? { '--k': k - (slot.length - 1) / 2, '--tilt': `${[-2.2, 1.4, -0.8, 2][k % 4]}deg`, '--dy': `${[0, 16, 6, 20][k % 4]}px`, zIndex: k + 1 } as CSSProperties : undefined} />
                      ))}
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
      {open && (() => {
        const c = pages.find(p => p.id === open)!
        return (
          <div className="frise__zoom" role="dialog" aria-modal aria-label={c.title} onClick={() => setOpen(null)}>
            <article className="frise__sheet" onClick={e => e.stopPropagation()}>
              <img src={picture(c.id)} alt="" width={480} height={360} />
              <div className="frise__sheet-text">
                <span className="frise__no">{(order.get(c.id) ?? 0) + 1} / {pages.length}</span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
                <button className="btn-s" onClick={() => setOpen(null)}>{tr('fermer')}</button>
              </div>
            </article>
          </div>
        )
      })()}
    </div>,
    host,
  )
}
