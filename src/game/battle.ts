import { HEROES, SKILLS, SUMMONS, type EnemyDef, type Element, type HeroDef, type Skill } from './battleData'

// ——— Le moteur des combats au tour par tour (sans React ni 3D : il ne fait que calculer).
//
// Chaque manche, tout le monde agit une fois, du plus rapide au plus lent.
// - Faiblesses : chaque ennemi craint certains types de coups (patte, galet, eau, chant). On
//   les découvre en les essayant. Un coup sur une faiblesse fait plus mal et retire un point
//   de garde ; à zéro, l'ennemi est sonné : il perd ses tours jusqu'à la fin de la manche
//   suivante et prend deux fois plus de dégâts, puis il se relève avec toute sa garde.
// - Élan : chaque loutre gagne un point d'élan par manche (5 au plus), sauf si elle vient d'en
//   dépenser. Avant d'agir, on peut en dépenser jusqu'à 3 : l'attaque frappe une fois de plus
//   par point, une technique gagne 60 % de puissance par point.
// - Coquillages : le coût des techniques ; on en regagne un par manche.
// - Jauge spéciale : elle monte en frappant, en soignant et en encaissant. Pleine, elle permet
//   un appel : une créature surgit, frappe tous les ennemis et entame leur garde.
// - Le grand coup : un chef prend son élan un tour à l'avance ; le sonner l'annule.

export const MAX_ELAN = 5
export const MAX_BOOST = 3
export const MAX_FEVER = 100

export interface Unit {
  key: string
  side: 'hero' | 'enemy'
  name: string
  hp: number
  maxHp: number
  sp: number
  maxSp: number
  atk: number
  mag: number
  def: number
  spd: number
  /** points de garde (ennemis) */
  guard: number
  maxGuard: number
  /** faiblesses, et celles qu'on a déjà découvertes */
  weak: Element[]
  known: Element[]
  /** > 0 : sonné (manches restantes) */
  broken: number
  elan: number
  /** jauge spéciale (0 à MAX_FEVER) */
  fever: number
  /** un chef : tours joués, et s'il prend son élan pour son grand coup */
  acts: number
  charging: boolean
  /** a dépensé de l'élan cette manche : il n'en regagne pas à la suivante */
  boosted: boolean
  defending: boolean
  hero?: HeroDef
  enemy?: EnemyDef
}

export type Action =
  | { type: 'attack'; target: string; boost: number }
  | { type: 'skill'; skill: string; target?: string; boost: number }
  | { type: 'defend' }
  | { type: 'summon' }

/** Ce qui vient de se passer : la scène l'anime, le panneau l'affiche. */
export interface BattleEvent {
  actor: string
  label: string
  kind: 'hit' | 'heal' | 'defend' | 'summon' | 'charge'
  element?: Element
  /** nom de la technique (ou du coup de l'ennemi), absent pour une attaque simple */
  skill?: string
  /** identifiant de la technique, du coup ou de l'appel (sa mise en scène) */
  move?: string
  /** le grand coup d'un chef */
  ultimate?: boolean
  /** soins qui accompagnent un appel */
  heals?: { key: string; amount: number; revived: boolean }[]
  hits: { key: string; amount: number; weak: boolean; broke: boolean; ko: boolean; stole?: number }[]
}

export type Phase = 'hero' | 'enemy' | 'won' | 'lost'

/** tout est multiplié : des chiffres de jeu d'aventure */
const SCALE = 10
/** vitesse de la jauge spéciale : un appel par loutre toutes les six ou sept manches environ */
const HEAT = 0.55
const rnd = () => 0.92 + Math.random() * 0.16
const alive = (u: Unit) => u.hp > 0

export class Battle {
  units: Unit[] = []
  round = 0
  /** ordre de la manche en cours (clés), et qui joue */
  order: string[] = []
  turn = 0
  phase: Phase = 'hero'
  /** galets volés pendant le combat (rendus si on gagne) */
  stolen = 0
  log: string[] = []

  /** `heroes` : état gardé d'un combat à l'autre (PV, coquillages), sinon l'équipe repart neuve. */
  constructor(foes: { def: EnemyDef; scale: number }[], heroes?: Pick<Unit, 'key' | 'hp' | 'sp' | 'fever'>[]) {
    HEROES.forEach(h => {
      const kept = heroes?.find(k => k.key === h.id)
      this.units.push({
        key: h.id, side: 'hero', name: h.name, hp: kept ? Math.max(1, Math.round(kept.hp)) : h.hp * SCALE, maxHp: h.hp * SCALE, sp: kept?.sp ?? h.sp, maxSp: h.sp,
        atk: h.atk * SCALE, mag: h.mag * SCALE, def: h.def, spd: h.spd, guard: 0, maxGuard: 0, weak: [], known: [], broken: 0, elan: 1, fever: kept?.fever ?? 0, acts: 0, charging: false, boosted: false, defending: false, hero: h,
      })
    })
    // les ennemis du même type sont numérotés : « Mouette chapardeuse A », « B »…
    const seen: Record<string, number> = {}
    foes.forEach(({ def, scale }, i) => {
      const twins = foes.filter(f => f.def.id === def.id).length
      const letter = twins > 1 ? ' ' + String.fromCharCode(65 + (seen[def.id] = (seen[def.id] ?? -1) + 1)) : ''
      this.units.push({
        key: `e${i}`, side: 'enemy', name: def.name + letter, hp: Math.round(def.hp * scale * SCALE), maxHp: Math.round(def.hp * scale * SCALE), sp: 0, maxSp: 0,
        atk: Math.round(def.atk * (1 + (scale - 1) * 0.6) * SCALE), mag: 0, def: def.def, spd: def.spd, guard: def.guard, maxGuard: def.guard,
        weak: def.weak, known: [], broken: 0, elan: 0, fever: 0, acts: 0, charging: false, boosted: false, defending: false, enemy: def,
      })
    })
    this.startRound()
  }

  /** Des galets ont été volés pendant le combat. */
  addStolen(n: number) { this.stolen += n }

  get heroes() { return this.units.filter(u => u.side === 'hero') }
  get enemies() { return this.units.filter(u => u.side === 'enemy') }
  get(key: string) { return this.units.find(u => u.key === key)! }
  /** Celui qui joue maintenant. */
  get current() { return this.get(this.order[this.turn]) }
  /** L'ordre de jeu restant de la manche (pour la frise des tours). */
  get upcoming() { return this.order.slice(this.turn).map(k => this.get(k)).filter(u => alive(u) && !u.broken) }

  private startRound() {
    this.round++
    for (const u of this.units) {
      if (u.broken > 0 && --u.broken === 0) u.guard = u.maxGuard // il se relève
      if (u.side === 'hero' && alive(u)) {
        if (this.round > 1 && !u.boosted) u.elan = Math.min(MAX_ELAN, u.elan + 1)
        if (this.round > 1) u.sp = Math.min(u.maxSp, u.sp + 1)
        u.boosted = false
      }
    }
    // du plus rapide au plus lent (avec un peu de hasard pour départager)
    this.order = this.units.filter(alive).sort((a, b) => b.spd + Math.random() - (a.spd + Math.random())).map(u => u.key)
    this.turn = -1
    this.next()
  }

  /** Passe au prochain qui peut agir (en sautant les K.-O. et les sonnés). */
  private next() {
    if (!this.enemies.some(alive)) { this.phase = 'won'; return }
    if (!this.heroes.some(alive)) { this.phase = 'lost'; return }
    do this.turn++
    while (this.turn < this.order.length && (!alive(this.current) || this.current.broken > 0))
    if (this.turn >= this.order.length) return this.startRound()
    const u = this.current
    u.defending = false // la défense dure jusqu'à son prochain tour
    this.phase = u.side === 'hero' ? 'hero' : 'enemy'
  }

  /** Dégâts d'un coup sur `t` (sans les appliquer). */
  private damage(base: number, t: Unit, element?: Element) {
    const weak = !!element && t.weak.includes(element)
    let d = base * (30 / (30 + t.def)) * rnd()
    if (weak) d *= 1.35
    if (t.broken) d *= 2
    if (t.defending) d *= 0.5
    return { amount: Math.max(1, Math.round(d)), weak }
  }

  /** Applique un coup ; renvoie l'impact (faiblesse, garde brisée, K.-O.). */
  private strike(t: Unit, base: number, element?: Element) {
    const { amount, weak } = this.damage(base, t, element)
    t.hp = Math.max(0, t.hp - amount)
    // encaisser fait monter la jauge
    if (t.side === 'hero') this.heat(t, (amount / t.maxHp) * 60)
    let broke = false
    if (weak && element) {
      if (!t.known.includes(element)) t.known.push(element)
      broke = this.shave(t, 1)
    }
    return { key: t.key, amount, weak, broke, ko: t.hp === 0 }
  }

  /** Fait monter la jauge spéciale d'une loutre. */
  private heat(u: Unit, n: number) { if (u.side === 'hero' && alive(u)) u.fever = Math.min(MAX_FEVER, u.fever + n * HEAT) }

  /** Retire des points de garde ; à zéro l'ennemi est sonné (et perd son élan). */
  private shave(t: Unit, n: number) {
    if (t.broken || t.guard <= 0) return false
    t.guard = Math.max(0, t.guard - n)
    if (t.guard) return false
    t.broken = 2
    t.charging = false
    return true
  }

  /** Les techniques utilisables par une loutre (et si elle a assez de coquillages). */
  skillsOf(u: Unit): { skill: Skill; ok: boolean }[] {
    return (u.hero?.skills ?? []).map(id => ({ skill: SKILLS[id], ok: u.sp >= SKILLS[id].cost }))
  }

  /** La loutre dont c'est le tour agit. */
  act(a: Action): BattleEvent | null {
    const u = this.current
    if (this.phase !== 'hero' || !u) return null
    const boost = a.type === 'defend' || a.type === 'summon' ? 0 : Math.max(0, Math.min(MAX_BOOST, a.boost, u.elan))
    if (boost) { u.elan -= boost; u.boosted = true }
    let ev: BattleEvent
    if (a.type === 'defend') {
      u.defending = true
      this.heat(u, 8)
      ev = { actor: u.key, label: `${u.name} se met en garde`, kind: 'defend', hits: [] }
    } else if (a.type === 'summon') {
      if (u.fever < MAX_FEVER) return null
      u.fever = 0
      const s = SUMMONS[u.hero!.summon]
      const stat = Math.max(u.atk, u.mag)
      const hits = this.enemies.filter(alive).map(t => {
        const h = this.strike(t, stat * s.power, s.element)
        const broke = h.broke || (!h.ko && this.shave(t, s.crush))
        return { ...h, broke }
      })
      const heals = s.heal ? this.heroes.filter(t => alive(t) || s.revive).map(t => {
        const revived = !alive(t)
        const amount = Math.min(t.maxHp - t.hp, Math.round(t.maxHp * s.heal! * (revived ? 1.6 : 1)))
        t.hp += amount
        return { key: t.key, amount, revived }
      }) : undefined
      ev = { actor: u.key, label: `${u.name} appelle ${s.name}`, kind: 'summon', element: s.element, skill: s.name, move: s.id, hits, heals }
    } else if (a.type === 'attack') {
      const t = this.pickEnemy(a.target)
      if (!t) return null
      const el = u.hero!.weapon
      const hits = []
      for (let k = 0; k <= boost && alive(t); k++) hits.push(this.strike(t, u.atk, el))
      this.heat(u, 16 + 6 * boost + hits.filter(h => h.weak).length * 6)
      ev = { actor: u.key, label: boost ? `${u.name} attaque ${boost + 1} fois` : `${u.name} attaque`, kind: 'hit', element: el, hits }
    } else {
      const s = SKILLS[a.skill]
      if (!s || u.sp < s.cost) return null
      u.sp -= s.cost
      this.heat(u, 18 + 5 * boost)
      const power = s.power * (1 + 0.6 * boost)
      if (s.kind === 'heal') {
        const targets = s.target === 'allies' ? this.heroes.filter(alive) : [this.get(a.target ?? u.key)].filter(alive)
        const hits = targets.map(t => {
          const amount = Math.min(t.maxHp - t.hp, Math.round(u.mag * power * rnd()))
          t.hp += amount
          return { key: t.key, amount, weak: false, broke: false, ko: false }
        })
        ev = { actor: u.key, label: `${u.name} : ${s.name}`, kind: 'heal', skill: s.name, move: s.id, hits }
      } else {
        const stat = s.element === 'patte' || s.element === 'galet' ? u.atk : u.mag
        const targets = s.target === 'all' ? this.enemies.filter(alive) : [this.pickEnemy(a.target)].filter((t): t is Unit => !!t)
        ev = { actor: u.key, label: `${u.name} : ${s.name}`, kind: 'hit', element: s.element, skill: s.name, move: s.id, hits: targets.map(t => this.strike(t, stat * power, s.element)) }
      }
    }
    this.record(ev)
    this.next()
    return ev
  }

  /** L'ennemi dont c'est le tour agit (un coup au hasard, plutôt sur une loutre affaiblie). */
  enemyAct(): BattleEvent | null {
    const u = this.current
    if (this.phase !== 'enemy' || !u?.enemy) return null
    // un chef prend son élan (tour 3, 7, 11…), puis lâche son grand coup au tour suivant
    const ult = u.enemy.ultimate
    const strikes = !!ult && u.charging
    if (ult && !strikes && ++u.acts % 3 === 0) {
      u.charging = true
      const ev: BattleEvent = { actor: u.key, label: `${u.name} prend son élan…`, kind: 'charge', skill: 'prend son élan', hits: [] }
      this.record(ev)
      this.next()
      return ev
    }
    if (strikes) u.charging = false
    const m = strikes ? ult : u.enemy.moves[Math.floor(Math.random() * u.enemy.moves.length)]
    const living = this.heroes.filter(alive)
    const weakest = living.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b))
    const targets = m.target === 'all' ? living : [Math.random() < 0.4 ? weakest : living[Math.floor(Math.random() * living.length)]]
    const hits = targets.map(t => {
      const h = { ...this.strike(t, u.atk * m.power, m.element), weak: false, broke: false }
      return m.steal ? { ...h, stole: 1 } : h
    })
    const ev: BattleEvent = { actor: u.key, label: `${u.name} : ${m.name}`, kind: 'hit', element: m.element, skill: m.name, move: m.id, ultimate: strikes || undefined, hits }
    this.record(ev)
    this.next()
    return ev
  }

  private pickEnemy(key?: string) {
    const t = key ? this.get(key) : undefined
    return t && t.side === 'enemy' && alive(t) ? t : this.enemies.find(alive)
  }

  private record(ev: BattleEvent) {
    const parts = ev.hits.map(h => {
      const t = this.get(h.key)
      if (ev.kind === 'heal') return `${t.name} +${h.amount} PV`
      return `${t.name} −${h.amount}${h.weak ? ' (faiblesse !)' : ''}${h.broke ? ' · sonné !' : ''}${h.ko ? ' · K.-O.' : ''}`
    })
    this.log = [`${ev.label}${parts.length ? ' → ' + parts.join(', ') : ''}`, ...this.log].slice(0, 4)
  }
}
