import { create } from 'zustand'
import { ACHIEVEMENTS, COST_GROWTH, IDLE_LINES, MOODS, STORY, SWEET_LINES, DRAG_LINES, UPGRADES, type Upgrade } from './data'
import { fmt } from './format'
import { sound } from './sound'
import { isFrozen } from './trial'
import { bossMet, calmMotion, engineerMet, introSeen, markBoss, markEngineer, markIntro, type CineKind } from './cineBus'
import { lineKey } from './identity'
import { adopt, getPseudo, myId } from './leaderboard'
import { RECRUITS } from './recruits'
import { TIDE_MS, TIDE_RESET_MS } from './tideTiming'
import { FACTS } from './facts'
import { GOAL, SKILLS, bonuses, capacity, drawBlessings, pearlGain, startingState, type PrestigeState } from './prestige'
import { tr } from '../i18n'

const SAVE_KEY = 'loutre-save-v2'
const BROKEN_KEY = 'loutre-save-illisible'

export interface Toast {
  id: number
  text: string
}

interface Gain {
  id: number
  x: number
  y: number
  text: string
  rot: number
}

/** Lieu regardé : le plateau, les commandes du biplan, ou l'arène. */
export type Venue = 'none' | 'arene' | 'avion'

interface SavedState {
  galets: number
  totalGalets: number
  caresses: number
  owned: Record<string, number>
  unlocked: string[]
  /** chapitres de l'histoire déjà débloqués */
  chapters: string[]
  // ——— grande marée (prestige) : tout ceci survit aux marées
  perles: number
  marees: number
  blessings: string[]
  skills: string[]
  /** les trois bénédictions proposées, tant que le joueur n'a pas choisi */
  pending: string[] | null
  /** le milliard a été atteint (l'écran de fin a été montré) */
  finished: boolean
  /** statistiques de toute la partie (survivent aux marées, effacées par « recommencer ») */
  stats: Stats
  /** faits sur les loutres découverts (le carnet) */
  facts: string[]
}

export interface Stats {
  /** galets gagnés depuis le tout début, toutes marées confondues */
  allGalets: number
  /** temps de jeu, onglet ouvert (s) */
  playSec: number
  /** achats effectués */
  buys: number
  /** perles gagnées au total */
  pearlsEarned: number
  /** caresses à ×10 (L'éclat) */
  crits: number
  /** record de galets par seconde */
  bestRate: number
  /** date de la première caresse (ms), 0 avant */
  startedAt: number
  /** date du milliard (ms), 0 avant */
  finishedAt: number
  /** quiz vrai / faux : réponses justes, et quiz proposés */
  quizRight: number
  quizzes: number
  /** meilleure vague atteinte à l'arène, et combats gagnés */
  bestWave: number
  fights: number
}
const EMPTY_STATS: Stats = { allGalets: 0, playSec: 0, buys: 0, pearlsEarned: 0, crits: 0, bestRate: 0, startedAt: 0, finishedAt: 0, quizRight: 0, quizzes: 0, bestWave: 0, fights: 0 }

interface GameState extends SavedState {
  humeur: number
  toast: Toast | null
  gains: Gain[]
  /** compteur incrémenté à chaque caresse — la scène s'en sert pour réagir */
  petTick: number

  pet: (x: number, y: number) => void
  /** achète `n` exemplaires d'un coup (ou autant que possible avec 'max') */
  buy: (id: string, n?: BuyAmount) => void
  /** quantité achetée par un clic dans la boutique : ×1, ×10, ×100 ou le maximum */
  buyAmount: BuyAmount
  setBuyAmount: (n: BuyAmount) => void
  tick: (dt: number) => void
  notify: (text: string, ms?: number) => void
  /** ferme le message affiché (un toucher dessus) et passe au suivant */
  dismissToast: () => void
  reset: () => void
  /** déclenche la grande marée : on recommence, on gagne des perles, on choisira une bénédiction */
  tide: () => void
  /** la vague est en train de passer (non sauvegardé) */
  tiding: boolean
  chooseBlessing: (id: string) => void
  buySkill: (id: string) => void
  /** ferme l'écran de fin */
  closeEnding: () => void
  /** l'écran de fin est affiché */
  ending: boolean
  /** lieu regardé : le plateau, le biplan ou l'arène (non sauvegardé) */
  venue: Venue
  /** animation d'histoire en cours (non sauvegardé) */
  cine: CineKind | null
  /** montrer l'écran de fin après l'animation */
  endAfter: boolean
  /** loutres qui viennent de rejoindre l'équipe (bannières à montrer, non sauvegardé) */
  joined: { id: string; back: boolean; n: number }[]
  dismissJoined: () => void
  /** le combat final commence après l'animation */
  fightAfter: boolean
  /** accepte le combat final : le Percepteur arrive (la première fois), puis l'arène s'ouvre */
  faceBoss: () => void
  playCine: (kind: CineKind) => void
  endCine: () => void
  /** le tiroir du bas est ouvert (mobile, non sauvegardé) */
  sheet: boolean
  /** combat en cours (non sauvegardé) : à l'arène, ou le combat final contre le Grand Percepteur */
  battle: { mode: 'arena' | 'finale' } | null
  /** le milliard est là : le dernier adversaire attend la réponse du joueur (non sauvegardé) */
  bossCall: 'none' | 'ask' | 'later'
  openBattle: (mode: 'arena' | 'finale') => void
  /** quitte le combat ; `won` : pour le combat final, la fin du jeu */
  closeBattle: (outcome?: 'won' | 'lost' | 'fled') => void
  /** quiz vrai / faux en cours (non sauvegardé) */
  quiz: { id: string; until: number; truth: boolean } | null
  /** ajoute un fait au carnet et l'affiche (« Le saviez-vous ? ») */
  learnFact: (id: string, delayMs?: number) => void
  /** propose un quiz vrai / faux */
  askQuiz: () => void
  answerQuiz: (answer: boolean | null) => void
}

// ——— dérivés (fonctions pures, utilisables partout)
export const count = (owned: Record<string, number>, id: string) => owned[id] || 0
export { bonuses }
/** Galets par caresse (améliorations × bonus de prestige), sans l'humeur. */
const perClick = (s: PrestigeState) => {
  const b = bonuses(s)
  return (1 + UPGRADES.reduce((t, u) => t + (u.click || 0) * count(s.owned, u.id), 0)) * b.click * b.global
}
/** Galets par seconde (améliorations × bonus de prestige). */
export const perSecond = (s: PrestigeState) => {
  const b = bonuses(s)
  return UPGRADES.reduce((t, u) => t + (u.auto || 0) * count(s.owned, u.id), 0) * b.auto * b.global
}
export const multiplier = (humeur: number, moodBonus = 2) => (humeur >= 80 ? moodBonus : 1)
export const moodLabel = (humeur: number) => MOODS.find(m => humeur >= m.min)!.label
export const cost = (u: Upgrade, owned: Record<string, number>, mult = 1) =>
  Math.ceil(u.base * Math.pow(COST_GROWTH, count(owned, u.id)) * mult)
/** Quantité choisie dans la boutique. */
export type BuyAmount = 1 | 10 | 100 | 'max'
export const BUY_AMOUNTS: BuyAmount[] = [1, 10, 100, 'max']
const BUY_KEY = 'loutre-buy-amount'
const savedBuyAmount = (): BuyAmount => {
  try {
    const v = localStorage.getItem(BUY_KEY)
    return v === 'max' ? 'max' : v === '10' ? 10 : v === '100' ? 100 : 1
  } catch { return 1 }
}
/**
 * Lot d'achats : combien on en achète et pour quel prix total, en ajoutant le prix de chaque
 * exemplaire (comme autant d'achats un par un). Avec 'max', autant que `galets` le permet
 * (au moins un, pour afficher le prix du suivant). Limité par le plafond des achats uniques.
 */
export const bulk = (u: Upgrade, owned: Record<string, number>, mult: number, amount: BuyAmount, galets: number) => {
  const left = u.max !== undefined ? Math.max(0, u.max - count(owned, u.id)) : Infinity
  const want = amount === 'max' ? Infinity : amount
  let n = 0, total = 0
  const have = count(owned, u.id)
  while (n < Math.min(want, left, 10000)) {
    const next = Math.ceil(u.base * Math.pow(COST_GROWTH, have + n) * mult)
    if (amount === 'max' && n > 0 && total + next > galets) break
    total += next
    n++
  }
  return { n, total }
}
export const maxed = (u: Upgrade, owned: Record<string, number>) => u.max !== undefined && count(owned, u.id) >= u.max
/** Il manque l'amélioration requise (ex. : le deuxième bébé demande le premier). */
export const blocked = (u: Upgrade, owned: Record<string, number>) => !!u.requires && count(owned, u.requires) === 0
/** Réservée aux joueurs qui ont déjà vu assez de grandes marées. */
export const tooEarly = (u: Upgrade, marees: number) => (u.minMarees ?? 0) > marees
export { capacity }

/** Tous les achats, du moins cher au plus cher : l'ordre de la boutique. */
export const BY_PRICE = [...UPGRADES].sort((a, b) => a.base - b.base)

/** Jusqu'où va la boutique (comme dans les clickers) : on voit tout jusqu'à l'achat qui suit le plus cher
 *  qu'on possède, et un seul de plus, en carte « ? ? ? » (`mysteryAfter`). Chaque nouvel achat avance d'un cran.
 *  Les achats réservés aux marées futures sont sautés. Rend l'indice (dans `BY_PRICE`) du dernier dévoilé. */
export function frontier(s: Pick<SavedState, 'owned' | 'marees'>) {
  let last = -1
  BY_PRICE.forEach((u, i) => { if (count(s.owned, u.id) > 0) last = i })
  const next = BY_PRICE.findIndex((u, i) => i > last && !tooEarly(u, s.marees))
  return next < 0 ? BY_PRICE.length - 1 : next
}

/** L'indice de la carte « ? ? ? » qui suit le dernier achat dévoilé (-1 s'il n'y en a plus). */
export const mysteryAfter = (edge: number, marees: number) => BY_PRICE.findIndex((u, i) => i > edge && !tooEarly(u, marees))

/** Dévoilé : possédé, ou pas plus loin que l'achat qui suit le plus cher qu'on possède. */
export function isSeen(u: Upgrade, s: Pick<SavedState, 'owned' | 'marees'>) {
  if (count(s.owned, u.id) > 0) return true
  return !tooEarly(u, s.marees) && BY_PRICE.indexOf(u) <= frontier(s)
}

// ——— sauvegarde
// Chaque joueur a sa partie dans SON navigateur (localStorage) : rien n'est envoyé ailleurs.
// Elle est écrite toutes les 2 s, après chaque achat ou marée, et quand l'onglet est caché ou fermé.
const SAVE_VERSION = 3
const EMPTY: SavedState = { galets: 0, totalGalets: 0, caresses: 0, owned: {}, unlocked: [], chapters: [], perles: 0, marees: 0, blessings: [], skills: [], pending: null, finished: false, stats: { ...EMPTY_STATS }, facts: [] }
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d)
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Relit une sauvegarde (de n'importe quelle version) en ignorant ce qui est abîmé. */
function sanitize(raw: unknown): SavedState {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const owned: Record<string, number> = {}
  if (o.owned && typeof o.owned === 'object') {
    for (const [k, v] of Object.entries(o.owned as Record<string, unknown>)) {
      const max = UPGRADES.find(u => u.id === k)?.max ?? Infinity
      if (num(v) >= 1) owned[k] = Math.min(max, Math.floor(num(v)))
    }
  }
  // le tonneau brûlant s'installe dans l'onsen : offert aux anciennes parties qui l'ont
  if (owned.blackjack && !owned.casino) owned.casino = 1
  return {
    galets: num(o.galets),
    totalGalets: num(o.totalGalets),
    caresses: Math.floor(num(o.caresses)),
    owned,
    unlocked: strs(o.unlocked),
    chapters: strs(o.chapters),
    perles: Math.floor(num(o.perles)),
    marees: Math.floor(num(o.marees)),
    blessings: strs(o.blessings),
    skills: strs(o.skills),
    pending: Array.isArray(o.pending) ? strs(o.pending) : null,
    finished: o.finished === true,
    facts: strs(o.facts).filter(id => FACTS.some(f => f.id === id)),
    stats: (() => {
      const st = (o.stats && typeof o.stats === 'object' ? o.stats : {}) as Record<string, unknown>
      const out = { ...EMPTY_STATS }
      ;(Object.keys(out) as (keyof Stats)[]).forEach(k => { out[k] = num(st[k]) })
      // anciennes parties : au moins les galets de la marée en cours
      out.allGalets = Math.max(out.allGalets, num(o.totalGalets))
      return out
    })(),
  }
}
function snapshot(s: SavedState) {
  const { galets, totalGalets, caresses, owned, unlocked, chapters, perles, marees, blessings, skills, pending, finished, stats, facts } = s
  return { v: SAVE_VERSION, at: Date.now(), galets, totalGalets, caresses, owned, unlocked, chapters, perles, marees, blessings, skills, pending, finished, stats, facts }
}
function load(): SavedState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(SAVE_KEY)
    return raw ? sanitize(JSON.parse(raw)) : { ...EMPTY }
  } catch {
    // illisible : on en garde une copie avant que la nouvelle partie ne l'écrase
    try { if (raw) localStorage.setItem(BROKEN_KEY, raw) } catch { /* stockage indisponible */ }
    return { ...EMPTY }
  }
}
function save(s: SavedState) {
  if (isFrozen()) return
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(s)))
    lastSaved = Date.now()
  } catch {
    /* stockage indisponible (navigation privée stricte…) : la partie reste en mémoire */
  }
}
let lastSaved = 0
/** Heure de la dernière sauvegarde réussie (ms), 0 si aucune. */
export const lastSaveTime = () => lastSaved

/** Code de sauvegarde à copier, pour transférer sa partie sur un autre appareil. */
export function exportSave() {
  // avec la partie voyagent le pseudo et l'identifiant : la même ligne du classement continue
  const json = JSON.stringify({ ...snapshot(useGame.getState()), who: { id: myId(), name: getPseudo(), key: lineKey() } })
  return 'LOUTRE-' + btoa(String.fromCharCode(...new TextEncoder().encode(json)))
}
/** Charge un code de sauvegarde ; renvoie false s'il est illisible. */
export function importSave(code: string) {
  try {
    const b64 = code.trim().replace(/^LOUTRE-/, '')
    const json = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))
    const raw: unknown = JSON.parse(json)
    // ce qui n'est pas une sauvegarde ne doit rien remplacer
    if (!raw || typeof raw !== 'object' || !('owned' in raw) || !raw.owned || typeof raw.owned !== 'object') return false
    const data = sanitize(raw)
    cancelTide()
    useGame.setState({ ...data, humeur: 0, gains: [], toast: null, ending: false, tiding: false })
    save(useGame.getState())
    adopt('who' in raw ? raw.who : null)
    // ce joueur a déjà vu l'arrivée
    markIntro()
    if (useGame.getState().cine === 'intro') useGame.setState({ cine: null })
    return true
  } catch {
    return false
  }
}

const initial = load()
let uid = 0
let toastTimer: ReturnType<typeof setTimeout> | undefined
const toastQueue: { text: string; ms: number }[] = []

let tideTimers: number[] = []
/** Arrête une vague en cours (partie recommencée ou importée : elle ne doit rien y emporter). */
function cancelTide() {
  tideTimers.forEach(clearTimeout)
  tideTimers = []
}
/** La marée elle-même : on encaisse les perles et tout repart de zéro. */
function applyTide() {
  const s = useGame.getState()
  const gain = pearlGain(s.totalGalets, s.blessings, s.skills)
  if (gain < 1 || s.pending) return
  // on garde : perles, succès, histoire, bénédictions, compétences ; tout le reste repart de zéro
  const start = startingState(s.blessings, s.skills)
  useGame.setState({
    perles: s.perles + gain,
    stats: { ...s.stats, pearlsEarned: s.stats.pearlsEarned + gain },
    marees: s.marees + 1,
    galets: start.galets,
    totalGalets: 0,
    owned: start.owned,
    humeur: 0,
    gains: [],
    pending: drawBlessings(s.blessings),
  })
  sound.chapter()
  save(useGame.getState())
  checkAchievements()
}

export const useGame = create<GameState>((set, get) => ({
  ...initial,
  humeur: 0,
  toast: null,
  gains: [],
  petTick: 0,
  ending: false,
  venue: 'none',
  quiz: null,
  tiding: false,
  // un tout nouveau joueur voit l'arrivée
  cine: !initial.caresses && !initial.totalGalets && !initial.marees && !introSeen() && !calmMotion() ? 'intro' : null,
  playCine: kind => set({ cine: kind, sheet: false, quiz: null }),
  endCine: () => {
    const s = get()
    if (s.cine === 'intro') markIntro()
    if (s.cine === 'boss') markBoss()
    if (s.cine === 'engineer') markEngineer()
    // la révolution, puis la vraie fin
    if (s.cine === 'revolution' && s.endAfter) { set({ cine: 'outro' }); return }
    const fight = s.cine === 'boss' && s.fightAfter
    // après la fin, l'écran de fin (une seule fois par partie finie)
    set({ cine: null, ending: s.ending || (s.cine === 'outro' && s.endAfter), endAfter: false, fightAfter: false })
    if (fight) get().openBattle('finale')
  },
  endAfter: false,
  fightAfter: false,
  faceBoss: () => {
    if (bossMet() || calmMotion()) { get().openBattle('finale'); return }
    set({ cine: 'boss', fightAfter: true, sheet: false, quiz: null, bossCall: 'later' })
  },
  joined: [],
  dismissJoined: () => set(s => ({ joined: s.joined.slice(1) })),
  sheet: false,
  battle: null,
  bossCall: 'none',
  openBattle: mode => {
    const s = get()
    if (s.battle || s.tiding) return
    // on se bat dans l'arène : pour le combat final (ou un essai), les loutres en tracent une
    const owned = !s.owned.arene ? { ...s.owned, arene: 1 } : s.owned
    set({ battle: { mode }, venue: 'arene', owned, quiz: null, bossCall: mode === 'finale' ? 'later' : s.bossCall })
  },
  closeBattle: outcome => {
    const s = get()
    if (!s.battle) return
    const finale = s.battle.mode === 'finale'
    set({ battle: null, venue: 'none' })
    battleClosedAt = Date.now()
    if (finale && outcome === 'won') {
      const calm = calmMotion()
      set({ finished: true, ending: calm, endAfter: !calm, cine: calm ? null : 'revolution', stats: { ...get().stats, finishedAt: Date.now() } })
      sound.chapter()
      checkStory()
    }
    save(get())
  },
  buyAmount: savedBuyAmount(),
  setBuyAmount: n => {
    set({ buyAmount: n })
    try { localStorage.setItem(BUY_KEY, String(n)) } catch { /* navigation privée : on garde le choix pour la session */ }
  },

  pet: (x, y) => {
    const s = get()
    const b = bonuses(s)
    const crit = Math.random() < b.crit
    const gain = (perClick(s) * multiplier(s.humeur, b.mood) + perSecond(s) * b.echo) * (crit ? 10 : 1)
    // la flaque a une contenance : ce qui dépasse déborde et se perd
    const kept = Math.max(0, Math.min(gain, capacity(s) - s.galets))
    const g: Gain = { id: ++uid, x, y, text: kept > 0 ? '+' + fmt(gain) + (crit ? ' !' : '') : 'plein', rot: Math.random() * 16 - 8 }
    set({
      galets: s.galets + kept,
      totalGalets: s.totalGalets + kept,
      caresses: s.caresses + 1,
      stats: { ...s.stats, allGalets: s.stats.allGalets + kept, crits: s.stats.crits + (crit ? 1 : 0), startedAt: s.stats.startedAt || Date.now() },
      humeur: Math.min(100, s.humeur + 5),
      gains: [...s.gains.slice(-20), g],
      petTick: s.petTick + 1,
    })
    setTimeout(() => set(st => ({ gains: st.gains.filter(q => q.id !== g.id) })), 900)
    sound.plop(s.humeur)
    if (crit) sound.buy(8)
    checkAchievements()
  },

  buy: (id, amount = 1) => {
    const s = get()
    const u = UPGRADES.find(x => x.id === id)
    if (!u) return
    const { n, total } = bulk(u, s.owned, bonuses(s).cost, amount, s.galets)
    if (!n || s.tiding || s.galets < total || maxed(u, s.owned) || blocked(u, s.owned) || tooEarly(u, s.marees)) return
    const first = count(s.owned, id) === 0
    set({ galets: s.galets - total, owned: { ...s.owned, [id]: count(s.owned, id) + n }, stats: { ...s.stats, buys: s.stats.buys + n } })
    sound.buy(count(s.owned, id) + n)
    if (first && u.firstBuy) get().notify(u.firstBuy)
    // déjà venue avant une marée : elle est « de retour »
    if (first && RECRUITS[id]) set(x => ({ joined: [...x.joined, { id, back: x.chapters.includes(id), n: Date.now() }] }))
    // l'ingénieur a sa propre arrivée, la première fois seulement
    if (first && id === 'cousin' && !engineerMet() && !calmMotion()) get().playCine('engineer')
    const fact = first && FACTS.find(f => f.item === id && !get().facts.includes(f.id))
    if (fact) get().learnFact(fact.id)
    checkAchievements()
    save(get())
  },

  tick: dt => {
    const s = get()
    const rate = perSecond(s)
    const inc = Math.max(0, Math.min(rate * dt, capacity(s) - s.galets))
    const st = s.stats
    set({
      stats: { ...st, allGalets: st.allGalets + inc, playSec: st.playSec + dt, bestRate: Math.max(st.bestRate, rate) },
      galets: s.galets + inc, totalGalets: s.totalGalets + inc, humeur: Math.max(0, s.humeur - 7 * bonuses(s).decay * dt) })
  },

  dismissToast: () => {
    if (!get().toast) return
    clearTimeout(toastTimer)
    set({ toast: null })
    const next = toastQueue.shift()
    if (next) toastTimer = setTimeout(() => get().notify(next.text, next.ms), 250)
  },

  notify: (text, ms = 4200) => {
    // une file d'attente : un message n'en efface plus un autre (succès, chapitre, fait…)
    if (get().toast) {
      if (!toastQueue.some(q => q.text === text) && toastQueue.length < 5) toastQueue.push({ text, ms })
      return
    }
    const showNext = (t: string, d: number) => {
      set({ toast: { id: ++uid, text: t } })
      toastTimer = setTimeout(() => {
        set({ toast: null })
        const next = toastQueue.shift()
        if (next) toastTimer = setTimeout(() => showNext(next.text, next.ms), 350)
      }, d)
    }
    showNext(text, ms)
  },

  reset: () => {
    cancelTide()
    toastQueue.length = 0
    clearTimeout(toastTimer)
    try {
      localStorage.removeItem(SAVE_KEY)
    } catch {
      /* rien */
    }
    set({ galets: 0, totalGalets: 0, caresses: 0, owned: {}, unlocked: [], chapters: [], perles: 0, marees: 0, blessings: [], skills: [], pending: null, finished: false, stats: { ...EMPTY_STATS }, facts: [], quiz: null, joined: [], ending: false, tiding: false, battle: null, venue: 'none', humeur: 0, gains: [], toast: null })
  },

  tide: () => {
    const s = get()
    if (pearlGain(s.totalGalets, s.blessings, s.skills) < 1 || s.pending || s.tiding || s.battle) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { applyTide(); return }
    // la vague traverse le plateau ; tout repart de zéro quand elle a fini de tout emporter
    set({ tiding: true, venue: 'none', quiz: null })
    sound.tide()
    tideTimers = [
      window.setTimeout(applyTide, TIDE_RESET_MS),
      window.setTimeout(() => set({ tiding: false }), TIDE_MS),
    ]
  },

  chooseBlessing: id => {
    const s = get()
    if (!s.pending?.includes(id)) return
    const blessings = [...s.blessings, id]
    // les bénédictions de départ s'appliquent tout de suite à la marée qui commence
    const start = startingState([id], [])
    set({ blessings, pending: null, galets: s.galets + start.galets, owned: { ...start.owned, ...s.owned } })
    sound.success()
    save(get())
  },

  buySkill: id => {
    const s = get()
    const k = SKILLS.find(x => x.id === id)
    if (!k || s.skills.includes(id) || s.perles < k.cost || (k.requires && !s.skills.includes(k.requires))) return
    set({ perles: s.perles - k.cost, skills: [...s.skills, id] })
    sound.buy(s.skills.length + 1)
    save(get())
  },

  closeEnding: () => set({ ending: false }),

  learnFact: (id, delayMs = 0) => {
    const f = FACTS.find(x => x.id === id)
    if (!f) return
    if (!get().facts.includes(id)) set(s => ({ facts: [...s.facts, id] }))
    const show = () => { get().notify(tr('Le saviez-vous ? {0}', f.text), 9000); sound.chapter(); checkAchievements() }
    if (delayMs) setTimeout(show, delayMs)
    else show()
  },

  askQuiz: () => {
    const s = get()
    // pas de quiz pendant un jeu, un combat ou un vol : il passerait par-dessus
    if (s.quiz || s.pending || s.ending || s.tiding || s.cine || s.venue !== 'none') return
    // de préférence un fait pas encore découvert
    const fresh = FACTS.filter(f => !s.facts.includes(f.id))
    const pool = fresh.length ? fresh : FACTS
    const f = pool[Math.floor(Math.random() * pool.length)]
    // une fois sur deux l'affirmation vraie, sinon la fausse
    set({ quiz: { id: f.id, until: Date.now() + 25000, truth: Math.random() < 0.5 }, stats: { ...s.stats, quizzes: s.stats.quizzes + 1 } })
  },

  answerQuiz: answer => {
    const s = get()
    const q = s.quiz
    if (!q) return
    const f = FACTS.find(x => x.id === q.id)!
    set({ quiz: null, facts: s.facts.includes(f.id) ? s.facts : [...s.facts, f.id] })
    if (answer === null) return // le quiz a expiré : on ne dit rien
    if (answer === q.truth) {
      // bonne réponse : environ 45 s de revenu (au moins 100 galets), dans la limite de la flaque
      const reward = Math.max(0, Math.min(Math.max(100, perSecond(s) * 45), capacity(s) - s.galets))
      const st = get().stats
      set(x => ({ galets: x.galets + reward, totalGalets: x.totalGalets + reward, stats: { ...st, allGalets: st.allGalets + reward, quizRight: st.quizRight + 1 } }))
      sound.success()
      get().notify(tr('Bonne réponse ! +{0} galets. {1}', fmt(reward), f.text), 9000)
    } else {
      sound.nope()
      get().notify(tr('Raté : c’était {0}. {1}', q.truth ? tr('vrai') : tr('faux'), f.text), 9000)
    }
    checkAchievements()
    save(get())
  },
}))

function checkAchievements() {
  checkSuccesses()
  checkStory()
  checkGoal()
}

/**
 * Le milliard : le Grand Percepteur vient le réclamer. On demande au joueur s'il est prêt ; il
 * peut remettre à plus tard et le rappeler quand il veut, tant que le milliard est là. Gagné,
 * c'est la fin (une seule fois) ; perdu, il repart avec une partie des galets.
 */
function checkGoal() {
  const s = useGame.getState()
  const due = !s.finished && s.galets >= GOAL
  if (!due) { if (s.bossCall !== 'none') useGame.setState({ bossCall: 'none' }) }
  else if (s.bossCall === 'none' && !s.battle && !s.ending && !s.cine && !s.tiding && !s.pending && s.venue === 'none') useGame.setState({ bossCall: 'ask' })
}
/** un combat vient de se fermer : le clic qui l'a fermé ne doit pas rouvrir l'arène */
let battleClosedAt = 0
export const justLeftBattle = () => Date.now() - battleClosedAt < 2200

/** Une nouvelle page d'histoire reste affichée plus longtemps qu'un succès, avec son propre son. */
function checkStory() {
  const s = useGame.getState()
  // la première page (dans l'ordre du livre) non lue dont la condition est remplie
  const i = STORY.findIndex(c => !s.chapters.includes(c.id) && c.test(s))
  if (i < 0) return
  const c = STORY[i]
  useGame.setState({ chapters: [...s.chapters, c.id] })
  sound.chapter()
  s.notify(tr('Histoire · {0}. {1}', c.title, c.text), 7500)
}

function checkSuccesses() {
  const s = useGame.getState()
  const fresh = ACHIEVEMENTS.filter(a => !s.unlocked.includes(a.id) && a.test(s))
  if (!fresh.length) return
  useGame.setState({ unlocked: [...s.unlocked, ...fresh.map(a => a.id)] })
  const a = fresh[fresh.length - 1]
  sound.success()
  s.notify(a.toast ?? tr('Succès : {0}.', a.name))
}

// ——— boucles globales : revenu passif (100 ms), succès, sauvegarde (2 s), phrases absurdes
let started = false
export function startGameLoops() {
  if (started) return () => {}
  started = true
  let last = performance.now()
  const tick = setInterval(() => {
    const now = performance.now()
    useGame.getState().tick(Math.min(1, (now - last) / 1000))
    last = now
  }, 100)
  const slow = setInterval(() => {
    checkAchievements()
    save(useGame.getState())
  }, 2000)
  const idle = setInterval(() => {
    const s = useGame.getState()
    if (!s.toast && s.caresses > 0 && Math.random() < 0.35) {
      const lines = s.owned.drag && Math.random() < 0.2 ? DRAG_LINES : s.owned.sucree && Math.random() < 0.25 ? SWEET_LINES : IDLE_LINES
      s.notify(lines[(Math.random() * lines.length) | 0])
    }
  }, 20000)
  // toutes les 70 s environ : un quiz vrai / faux, ou un nouveau fait pour le carnet
  const learn = setInterval(() => {
    const s = useGame.getState()
    if (s.quiz && Date.now() > s.quiz.until) { s.answerQuiz(null); return }
    if (s.toast || s.quiz || s.caresses < 15 || document.visibilityState === 'hidden') return
    if (Math.random() < 0.55) s.askQuiz()
    else {
      const fresh = FACTS.filter(f => !s.facts.includes(f.id) && !f.item)
      const any = FACTS.filter(f => !s.facts.includes(f.id))
      const pick = (fresh.length ? fresh : any)[Math.floor(Math.random() * (fresh.length || any.length))]
      if (pick) s.learnFact(pick.id)
    }
  }, 70000)
  const quizTimeout = setInterval(() => {
    const s = useGame.getState()
    if (s.quiz && Date.now() > s.quiz.until) s.answerQuiz(null)
  }, 1000)
  // onglet fermé, rechargé, ou mis en arrière-plan (sur mobile, c'est souvent le dernier signal)
  const onHide = () => save(useGame.getState())
  const onVisibility = () => { if (document.visibilityState === 'hidden') onHide() }
  window.addEventListener('beforeunload', onHide)
  window.addEventListener('pagehide', onHide)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    started = false
    clearInterval(tick)
    clearInterval(slow)
    clearInterval(idle)
    clearInterval(learn)
    clearInterval(quizTimeout)
    window.removeEventListener('beforeunload', onHide)
    window.removeEventListener('pagehide', onHide)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

// Outil de test en développement uniquement : window.__loutre.setState({ galets: 1e6 })
if (import.meta.env.DEV) (window as unknown as { __loutre: typeof useGame }).__loutre = useGame
