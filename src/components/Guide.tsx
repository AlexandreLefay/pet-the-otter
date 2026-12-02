import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { pearlGain } from '../game/prestige'
import { capacity, useGame } from '../game/store'
import { finishStep, guideDone, isForced, onGuide, type Step } from './guideSteps'
import { usePseudo } from './useTop'
import { tr } from '../i18n'

// ——— La prise en main, en jouant : quatre gestes, puis une bulle pour chaque partie de l'écran (quantités,
// menus, marée, perles, classement, rotation), chacune une seule fois, au moment où elle sert. Rien ne bloque ;
// chaque bulle disparaît quand le geste est fait, ou quand on la touche.

/** Où la bulle se pose : le premier élément visible de la liste. */
const ANCHORS: Record<Exclude<Step, 'caresse'>, string> = {
  achat: '.quick__item:not(:disabled), .sheet--open .card:not(:disabled), .panel--shop .card:not(:disabled)',
  humeur: '.mood',
  maree: '.dock__btn:nth-child(2), .tidebox .tide__btn',
  quantite: '.buyamt',
  menus: '.tabs',
  flaque: '.tidebox__toggle, .dock__btn:nth-child(2)',
  perles: '.tidebox__toggle, .dock__btn:nth-child(2)',
  classement: '.mini, .rank-chip',
  tourner: '.rotate',
}
const TEXT: Record<Step, string> = {
  caresse: tr('Caresse-la.'),
  achat: tr('Tu peux t’offrir ça. Chaque achat rapporte plus de galets.'),
  humeur: tr('Continue : au-dessus de 80 % de bonne humeur, tout compte double.'),
  maree: tr('La flaque déborde. La grande marée l’agrandit : tout repart, mais elle garde des perles.'),
  quantite: tr('Achète par 10, par 100 ou au maximum d’un coup : choisis ici.'),
  menus: tr('Tes succès, l’histoire, les faits sur les loutres, tes stats et le classement sont ici.'),
  flaque: tr('La grande marée arrive quand la flaque est pleine. « détails » explique tout.'),
  perles: tr('Tes perles se dépensent dans l’arbre des perles, dans « détails ».'),
  classement: tr('Ta place au classement. Clique pour voir les autres loutres.'),
  tourner: tr('Tu peux tourner le plateau pour tout voir.'),
}
/** l'élément visé est-il à l'écran ? (sinon la bulle attend son tour) */
const visible = (step: Exclude<Step, 'caresse'>) => [...document.querySelectorAll<HTMLElement>(ANCHORS[step])].some(e => e.getBoundingClientRect().width > 0 && e.offsetParent !== null)

export function Guide() {
  const done = useSyncExternalStore(onGuide, guideDone)
  const name = usePseudo()
  const busy = useGame(s => !!s.cine || !!s.battle || s.tiding || s.ending || !!s.pending || s.bossCall === 'ask' || s.joined.length > 0 || s.venue !== 'none')
  // un joueur déjà lancé n'a pas besoin des premiers gestes
  const fresh = useGame(s => s.marees === 0 && s.totalGalets < 4000) || isForced()
  const caresses = useGame(s => s.caresses)
  const [start, setStart] = useState(caresses)
  // la prise en main est rejouée : on recompte à partir de maintenant
  const [seen, setSeen] = useState(done.length)
  if (seen !== done.length) {
    setSeen(done.length)
    if (!done.length) setStart(caresses)
  }
  const bought = useGame(s => Object.keys(s.owned).length > 0)
  const rich = useGame(s => s.galets >= 15)
  const mood = useGame(s => Math.floor(s.humeur / 5) * 5)
  const full = useGame(s => (s.marees === 0 || isForced()) && s.galets >= capacity(s) * 0.98 && pearlGain(s.totalGalets, s.blessings, s.skills) >= 1)
  const tideShown = useGame(s => s.marees > 0 || s.perles > 0 || pearlGain(s.totalGalets, s.blessings, s.skills) >= 1)
  const pearls = useGame(s => s.marees > 0 && s.perles > 0 && s.skills.length === 0)
  const total = useGame(s => s.totalGalets)
  const caressed = useGame(s => s.caresses)
  const [closedWelcome, setClosedWelcome] = useState(false)
  // les bulles suivantes visent des éléments qui apparaissent en cours de route : on regarde de temps en temps
  const [, tick] = useState(0)
  useEffect(() => {
    // on attend que l'accueil soit refermé
    const id = window.setInterval(() => { setClosedWelcome(!document.querySelector('.welcome')); tick(t => (t + 1) % 1e6) }, 1000)
    return () => window.clearInterval(id)
  }, [])

  const can = (s: Step) => !done.includes(s)
  let step: Step | null = null
  if (!busy && (name || closedWelcome)) {
    if (fresh && can('caresse')) step = 'caresse'
    else if (fresh && can('achat') && (rich || bought)) step = 'achat'
    else if (fresh && can('humeur') && !can('achat') && mood >= 30) step = 'humeur'
    else if (can('maree') && full) step = 'maree'
    else if (!can('humeur') || !fresh) {
      // une bulle par partie de l'écran, dans l'ordre où l'on en a besoin
      const next: [Exclude<Step, 'caresse'>, boolean][] = [
        ['perles', pearls],
        ['flaque', tideShown && !full],
        ['quantite', total >= 3000],
        ['menus', total >= 8000],
        ['classement', !!name && total >= 20000],
        ['tourner', caressed >= 600],
      ]
      step = next.find(([s, ok]) => ok && can(s) && visible(s))?.[0] ?? null
    }
  }
  // un geste fait est un geste compris
  useEffect(() => { if (step === 'caresse' && caresses >= start + 3) finishStep('caresse') }, [step, caresses, start])
  useEffect(() => { if (step === 'achat' && bought && !isForced()) finishStep('achat') }, [step, bought])
  useEffect(() => { if (step === 'humeur' && mood >= 80) finishStep('humeur') }, [step, mood])
  useEffect(() => (step === 'maree' ? useGame.subscribe(s => { if (s.tiding) finishStep('maree') }) : undefined), [step])
  // ouvrir ce que la bulle montre vaut un « compris »
  useEffect(() => {
    if (!step || step === 'caresse' || step === 'achat' || step === 'humeur' || step === 'maree') return
    const s = step
    const el = document.querySelector(ANCHORS[s])
    const close = () => finishStep(s)
    el?.addEventListener('click', close, true)
    return () => el?.removeEventListener('click', close, true)
  })
  if (!step || !closedWelcome) return null
  return step === 'caresse' ? <PetGesture left={start + 3 - caresses} /> : <Bubble key={step} step={step} />
}

/** La patte montre le geste, au milieu de la flaque. */
function PetGesture({ left }: { left: number }) {
  return (
    <div className="gesture" aria-live="polite">
      <svg className="gesture__paw" viewBox="0 0 56 60" width={64} height={68} aria-hidden>
        <path d="M18.8 29.6 L19 9 C19.2 5.4 21.4 3 24 3 C26.6 3 28.6 5.6 28.7 9 C29.8 6.2 31.8 5.2 33.8 6 C36 7 36.8 9.8 36.4 13 C37.8 11 40 10.6 41.6 11.8 C43.4 13.2 43.4 16.2 42.6 19 C44.2 17.8 46.2 18.4 47 20.2 C48.2 23 46.4 27.6 44.6 31.4 C43.4 34.4 42.4 37 41.4 39.4 C41.6 42 41 45 41.4 50 L38 47.6 L35 51.6 L31.4 48.2 L27.6 52 L24.4 48.2 L21 51 L18.4 48.4 C18.8 45 18.8 42.6 18.6 40.4 C16 37.4 13.6 34 11.4 30.6 C9.8 27.8 12.4 25.2 15 26.8 Z" fill="#fff" stroke="#1b1a18" strokeWidth={2.6} strokeLinejoin="round" />
      </svg>
      <b>{TEXT.caresse}</b>
      <span>{[0, 1, 2].map(i => <i key={i} className={i < 3 - left ? 'on' : ''} />)}</span>
    </div>
  )
}

/** Une bulle qui pointe un élément de l'interface. */
function Bubble({ step }: { step: Exclude<Step, 'caresse'> }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState<{ x: number; y: number; side: 'left' | 'top' | 'right' | 'bottom' } | null>(null)
  useLayoutEffect(() => {
    let last: Element | null = null
    const place = () => {
      const el = [...document.querySelectorAll<HTMLElement>(ANCHORS[step])].find(e => e.getBoundingClientRect().width > 0 && e.offsetParent !== null)
      if (el !== last) { last?.classList.remove('guided'); el?.classList.add('guided'); last = el ?? null }
      const box = ref.current
      if (!el || !box) { setAt(null); return }
      const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, G = 14
      const W = window.innerWidth, H = window.innerHeight
      const side = r.left > w + G + 12 ? 'left' : r.right + w + G + 12 < W ? 'right' : r.top > H / 2 ? 'top' : 'bottom'
      const x = side === 'left' ? r.left - w - G : side === 'right' ? r.right + G : Math.max(10, Math.min(W - w - 10, r.left + r.width / 2 - w / 2))
      const y = side === 'top' ? r.top - h - G : side === 'bottom' ? r.bottom + G : Math.max(10, Math.min(H - h - 10, r.top + r.height / 2 - h / 2))
      setAt(a => (a && Math.abs(a.x - x) < 1 && Math.abs(a.y - y) < 1 && a.side === side ? a : { x, y, side }))
    }
    place()
    const id = window.setInterval(place, 200)
    return () => { window.clearInterval(id); last?.classList.remove('guided') }
  }, [step])
  return (
    <button ref={ref} className={'bubble' + (at ? ` bubble--${at.side}` : ' bubble--off')} style={at ? { left: at.x, top: at.y } : undefined} onClick={() => finishStep(step)} title={tr('toucher pour fermer')}>
      {TEXT[step]}<small>{tr('compris')}</small>
    </button>
  )
}
