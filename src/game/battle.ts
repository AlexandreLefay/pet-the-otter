import { ENEMIES, HEROES, SKILLS, SUMMONS, type BossPhase, type Buff, type Element, type EnemyDef, type EnemyMove, type HeroDef, type Skill } from './battleData'
import { tr } from '../i18n'

// ——— Le moteur des combats au tour par tour (sans React ni 3D : il ne fait que calculer).
//
// Chaque manche, tout le monde agit une fois, du plus rapide au plus lent.
// - Garde : tant qu'un ennemi a de la garde, les coups ordinaires glissent dessus (moitié des
//   dégâts). Un coup sur une faiblesse (patte, galet, eau, chant ; on les découvre en tapant)
//   fait mal et retire un point de garde ; à zéro, l'ennemi est sonné : il perd ses tours jusqu'à
//   la fin de la manche suivante et prend deux fois plus de dégâts.
// - Intentions : au début de la manche, chaque ennemi annonce ce qu'il va faire et à qui. On peut
//   s'en protéger, attirer le coup ailleurs, ou le sonner avant.
// - Élan : un point par manche (5 au plus), sauf si on vient d'en dépenser. Jusqu'à 3 par coup.
// - Coquillages : le coût des techniques ; on en regagne un par manche.
// - Effets (force, protégé, affaibli, provocation) : ils durent quelques manches.
// - Jauge spéciale : elle monte en frappant, en soignant et en encaissant. Pleine, elle permet
//   un appel : une créature surgit, frappe tous les ennemis et entame leur garde.
// - Les chefs : un grand coup annoncé un tour à l'avance (le sonner l'annule), et des phases :
//   on ne peut pas les sauter, chacune change ses faiblesses, sa garde et ses coups.

export const MAX_ELAN = 5
export const MAX_BOOST = 3
export const MAX_FEVER = 100

/** Ce qu'un ennemi s'apprête à faire. */
export interface Intent { move: EnemyMove; target: string | null }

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
  /** effets en cours, et manches restantes */
  buffs: Partial<Record<Buff, number>>
  /** un chef : tours joués, s'il prend son élan pour son grand coup, phases passées */
  acts: number
  charging: boolean
  phase: number
  /** joue deux fois par manche */
  double: boolean
  moves: EnemyMove[]
  intent: Intent | null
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
  kind: 'hit' | 'heal' | 'buff' | 'defend' | 'summon' | 'charge' | 'phase'
  element?: Element
  /** nom de la technique (ou du coup de l'ennemi), absent pour une attaque simple */
  skill?: string
  /** identifiant de la technique, du coup ou de l'appel (sa mise en scène) */
  move?: string
  /** le grand coup d'un chef */
  ultimate?: boolean
  /** soins qui accompagnent un appel */
  heals?: { key: string; amount: number; revived: boolean }[]
  /** effets posés */
  effects?: { key: string; buff: Buff }[]
  /** un chef change de phase */
  phase?: BossPhase
  hits: { key: string; amount: number; weak: boolean; broke: boolean; ko: boolean; crit?: boolean; /** part des PV max enlevée d'un coup */ share?: number; stole?: number }[]
}

export type Phase = 'hero' | 'enemy' | 'won' | 'lost'

/** tout est multiplié : des chiffres de jeu d'aventure */
const SCALE = 10
/** vitesse de la jauge spéciale : un appel par loutre toutes les sept ou huit manches environ */
const HEAT = 0.48
/** dégâts d'un coup ordinaire sur un ennemi qui a encore de la garde */
const ARMOR = 0.55
/** coup critique d'une loutre : chance, et dégâts */
const CRIT = 0.12, CRIT_POWER = 1.6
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
  private made = 0
  /** l'ardeur des loutres : dégâts multipliés, et ce que laisse passer la garde (combat final) */
  private zeal: { power: number; armor: number }
  /** un chef doit changer de phase (il passe avant tout le monde) */
  private shift: string | null = null

  /** `heroes` : état gardé d'un combat à l'autre (PV, coquillages), sinon l'équipe repart neuve. */
  constructor(foes: { def: EnemyDef; scale: number }[], heroes?: Pick<Unit, 'key' | 'hp' | 'sp' | 'fever'>[], team: HeroDef[] = HEROES, zeal: { power: number; armor: number } = { power: 1, armor: ARMOR }) {
    this.zeal = zeal
    team.forEach(h => {
      const kept = heroes?.find(k => k.key === h.id)
      this.units.push({
        key: h.id, side: 'hero', name: h.name, hp: kept ? Math.max(1, Math.round(kept.hp)) : h.hp * SCALE, maxHp: h.hp * SCALE, sp: kept?.sp ?? h.sp, maxSp: h.sp,
        atk: h.atk * SCALE, mag: h.mag * SCALE, def: h.def, spd: h.spd, guard: 0, maxGuard: 0, weak: [], known: [], broken: 0, elan: 1, fever: kept?.fever ?? 0,
        buffs: {}, acts: 0, charging: false, phase: 0, double: false, moves: [], intent: null, boosted: false, defending: false, hero: h,
      })
    })
    this.enlist(foes)
    this.startRound()
  }

  /** Des ennemis entrent ; ceux du même type sont numérotés : « Mouette chapardeuse A », « B »… */
  private enlist(foes: { def: EnemyDef; scale: number }[]) {
    const seen: Record<string, number> = {}
    return foes.map(({ def, scale }) => {
      const twins = foes.filter(f => f.def.id === def.id).length
      const letter = twins > 1 ? ' ' + String.fromCharCode(65 + (seen[def.id] = (seen[def.id] ?? -1) + 1)) : ''
      const hp = Math.round(def.hp * scale * SCALE)
      const u: Unit = {
        key: `e${this.made++}`, side: 'enemy', name: def.name + letter, hp, maxHp: hp, sp: 0, maxSp: 0,
        atk: Math.round(def.atk * (1 + (scale - 1) * 0.6) * SCALE), mag: 0, def: def.def, spd: def.spd, guard: def.guard, maxGuard: def.guard,
        weak: [...def.weak], known: [], broken: 0, elan: 0, fever: 0,
        buffs: {}, acts: 0, charging: false, phase: 0, double: false, moves: def.moves, intent: null, boosted: false, defending: false, enemy: def,
      }
      this.units.push(u)
      return u
    })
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
      if (this.round > 1) for (const b of Object.keys(u.buffs) as Buff[]) if ((u.buffs[b]! -= 1) <= 0) delete u.buffs[b]
      if (u.side === 'hero' && alive(u)) {
        if (this.round > 1 && !u.boosted) u.elan = Math.min(MAX_ELAN, u.elan + 1)
        if (this.round > 1) u.sp = Math.min(u.maxSp, u.sp + 1)
        u.boosted = false
      }
    }
    // du plus rapide au plus lent (avec un peu de hasard pour départager)
    this.order = this.units.filter(alive).sort((a, b) => b.spd + Math.random() - (a.spd + Math.random())).map(u => u.key)
    // un chef enragé joue deux fois par manche
    this.enemies.forEach(e => { if (alive(e) && e.double) this.order.push(e.key) })
    this.enemies.forEach(e => this.plan(e))
    this.turn = -1
    this.next()
  }

  /** Un ennemi choisit ce qu'il va faire (annoncé au joueur). */
  private plan(u: Unit) {
    u.intent = null
    if (!alive(u) || u.broken || !u.enemy) return
    const ult = u.enemy.ultimate
    if (ult && u.charging) { u.intent = { move: ult, target: null }; return }
    // il ne se renforce pas deux fois de suite, et un cri de meute demande une meute
    const pack = this.enemies.filter(alive).length
    const list = u.moves.filter(m => !(m.target === 'self' && u.buffs.garde) && !(m.target === 'foes' && (u.buffs.force || pack < 2)))
    let pick = Math.random() * list.reduce((n, m) => n + (m.weight ?? 1), 0)
    const move = list.find(m => (pick -= m.weight ?? 1) <= 0) ?? list[0]
    u.intent = { move, target: move.target === 'one' ? this.prey() : null }
  }

  /** La loutre visée : souvent la plus mal en point. */
  private prey() {
    const living = this.heroes.filter(alive)
    const weakest = living.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b), living[0])
    return (Math.random() < 0.5 ? weakest : living[Math.floor(Math.random() * living.length)])?.key ?? null
  }

  /** Qui prendra vraiment le coup (provocation, cible tombée). */
  aimOf(u: Unit): string | null {
    if (!u.intent || u.intent.move.target !== 'one') return null
    const bait = this.heroes.find(h => alive(h) && h.buffs.cible)
    if (bait) return bait.key
    const t = u.intent.target
    if (t && alive(this.get(t))) return t
    return (u.intent.target = this.prey())
  }

  /** Passe au prochain qui peut agir (en sautant les K.-O. et les sonnés). */
  private next() {
    if (!this.enemies.some(alive)) { this.phase = 'won'; return }
    if (!this.heroes.some(alive)) { this.phase = 'lost'; return }
    // un chef qui change de phase passe devant tout le monde
    if (this.shift) {
      this.order.splice(this.turn + 1, 0, this.shift)
      this.turn++
      this.phase = 'enemy'
      return
    }
    do this.turn++
    while (this.turn < this.order.length && (!alive(this.current) || this.current.broken > 0))
    if (this.turn >= this.order.length) return this.startRound()
    const u = this.current
    u.defending = false // la défense dure jusqu'à son prochain tour
    this.phase = u.side === 'hero' ? 'hero' : 'enemy'
  }

  /** La force de frappe d'un combattant, effets compris. */
  private might(u: Unit) { return (u.buffs.force ? 1.35 : 1) * (u.buffs.faiblesse ? 0.68 : 1) }

  /** Dégâts d'un coup sur `t` (sans les appliquer). */
  private damage(base: number, t: Unit, element?: Element) {
    const weak = !!element && t.weak.includes(element)
    let d = base * (30 / (30 + t.def)) * rnd()
    if (weak) d *= 1.35
    else if (t.side === 'enemy' && t.guard > 0 && !t.broken) d *= this.zeal.armor
    if (t.broken) d *= 2
    if (t.defending) d *= 0.5
    if (t.buffs.garde) d *= 0.65
    const crit = t.side === 'enemy' && Math.random() < CRIT
    if (t.side === 'enemy') d *= this.zeal.power * (crit ? CRIT_POWER : 1)
    return { amount: Math.max(1, Math.round(d)), weak, crit }
  }

  /** Applique un coup ; renvoie l'impact (faiblesse, garde brisée, K.-O.). */
  private strike(t: Unit, base: number, element?: Element, shave = 1) {
    const { amount, weak, crit } = this.damage(base, t, element)
    // un chef ne peut pas tomber sous le seuil de sa prochaine phase
    const ph = t.enemy?.phases?.[t.phase]
    const floor = ph ? Math.round(t.maxHp * ph.at) : 0
    t.hp = Math.max(floor, t.hp - amount)
    if (ph && t.hp === floor) this.shift = t.key
    // encaisser fait monter la jauge
    if (t.side === 'hero') this.heat(t, (amount / t.maxHp) * 60)
    let broke = false
    if (weak && element) {
      if (!t.known.includes(element)) t.known.push(element)
      broke = this.shave(t, shave)
    }
    return { key: t.key, amount, weak, broke, crit, share: amount / t.maxHp, ko: t.hp === 0 }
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
    t.intent = null
    return true
  }

  /** Pose un effet pour quelques manches. */
  private give(t: Unit, buff: Buff, rounds: number) { t.buffs[buff] = Math.max(t.buffs[buff] ?? 0, rounds) }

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
      ev = { actor: u.key, label: tr('{0} se met en garde', u.name), kind: 'defend', hits: [] }
    } else if (a.type === 'summon') {
      if (u.fever < MAX_FEVER) return null
      u.fever = 0
      ev = this.call(u)
    } else if (a.type === 'attack') {
      const t = this.pickEnemy(a.target)
      if (!t) return null
      const el = u.hero!.weapon
      const hits = []
      for (let k = 0; k <= boost && alive(t); k++) hits.push(this.strike(t, Math.max(u.atk, u.mag) * this.might(u), el))
      this.heat(u, 16 + 6 * boost + hits.filter(h => h.weak).length * 6)
      ev = { actor: u.key, label: boost ? tr('{0} attaque {1} fois', u.name, boost + 1) : tr('{0} attaque', u.name), kind: 'hit', element: el, hits }
    } else {
      const s = SKILLS[a.skill]
      if (!s || u.sp < s.cost) return null
      u.sp -= s.cost
      this.heat(u, 18 + 5 * boost)
      ev = this.cast(u, s, a.target, boost)
    }
    this.record(ev)
    this.next()
    return ev
  }

  private cast(u: Unit, s: Skill, target: string | undefined, boost: number): BattleEvent {
    const power = s.power * (1 + 0.6 * boost)
    const base = { actor: u.key, label: `${u.name} : ${s.name}`, skill: s.name, move: s.id }
    const allies = s.target === 'allies' ? this.heroes.filter(alive) : s.target === 'self' ? [u] : [this.get(target ?? u.key)].filter(alive)
    if (s.kind === 'buff') {
      const effects = allies.flatMap(t => {
        if (s.cleanse) delete t.buffs.faiblesse
        return (s.buffs ?? []).map(buff => {
          // l'élan prolonge l'effet (d'une manche de plus pour celle qui vient d'agir)
          this.give(t, buff, (s.rounds ?? 2) + boost + (t === u ? 1 : 0))
          return { key: t.key, buff }
        })
      })
      return { ...base, kind: 'buff', effects, hits: [] }
    }
    if (s.kind === 'heal') {
      const hits = allies.map(t => {
        const amount = Math.min(t.maxHp - t.hp, Math.round(u.mag * power * rnd()))
        t.hp += amount
        return { key: t.key, amount, weak: false, broke: false, ko: false }
      })
      return { ...base, kind: 'heal', hits }
    }
    const stat = s.element === 'patte' || s.element === 'galet' ? u.atk : u.mag
    const targets = s.target === 'all' ? this.enemies.filter(alive) : [this.pickEnemy(target)].filter((t): t is Unit => !!t)
    const hits = targets.map(t => this.strike(t, stat * power * this.might(u), s.element, s.guard))
    const effects = s.buffs && targets.filter(alive).flatMap(t => s.buffs!.map(buff => { this.give(t, buff, s.rounds ?? 2); return { key: t.key, buff } }))
    return { ...base, kind: 'hit', element: s.element, effects, hits }
  }

  /** Un appel : frappe tout le monde, entame la garde, et parfois soigne ou relève. */
  private call(u: Unit): BattleEvent {
    const s = SUMMONS[u.hero!.summon]
    const stat = Math.max(u.atk, u.mag) * this.might(u)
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
    return { actor: u.key, label: tr('{0} appelle {1}', u.name, s.name), kind: 'summon', element: s.element, skill: s.name, move: s.id, hits, heals }
  }

  /** L'ennemi dont c'est le tour agit, comme il l'avait annoncé. */
  enemyAct(): BattleEvent | null {
    const u = this.current
    if (this.phase !== 'enemy' || !u?.enemy) return null
    const shifting = this.shift === u.key
    const ev = shifting ? this.shiftPhase(u) : this.foeMove(u)
    // son intention est accomplie ; il en annonce une autre s'il rejoue dans la manche
    if (!shifting) {
      u.intent = null
      if (this.order.includes(u.key, this.turn + 1) || u.charging) this.plan(u)
    }
    this.record(ev)
    this.next()
    return ev
  }

  /** Un chef change de phase : il se relève, change de faiblesses et de coups, appelle du renfort. */
  private shiftPhase(u: Unit): BattleEvent {
    this.shift = null
    const ph = u.enemy!.phases![u.phase++]
    u.broken = 0
    u.charging = false
    u.buffs = {}
    u.maxGuard = u.guard = ph.guard
    u.weak = [...ph.weak]
    u.known = []
    u.moves = ph.moves
    u.double = !!ph.double
    u.atk = Math.round(u.enemy!.atk * SCALE * ph.rage)
    if (ph.calls) this.enlist(ph.calls.map(id => ({ def: ENEMIES[id], scale: 1.45 })))
    this.plan(u)
    return { actor: u.key, label: `${u.name} : ${ph.name}`, kind: 'phase', phase: ph, hits: [] }
  }

  private foeMove(u: Unit): BattleEvent {
    const ult = u.enemy!.ultimate
    const strikes = !!ult && u.charging
    // un chef prend son élan (tour 3, 6, 9…), puis lâche son grand coup au tour suivant
    if (ult && !strikes && ++u.acts % 3 === 0) {
      u.charging = true
      return { actor: u.key, label: tr('{0} prend son élan…', u.name), kind: 'charge', skill: tr('prend son élan'), hits: [] }
    }
    if (!u.intent) this.plan(u)
    const m = strikes ? ult : u.intent!.move
    u.charging = false
    const base = { actor: u.key, label: `${u.name} : ${m.name}`, skill: m.name, move: m.id }
    if (m.target === 'self' || m.target === 'foes') {
      const targets = m.target === 'self' ? [u] : this.enemies.filter(alive)
      if (m.shell) u.guard = Math.min(u.maxGuard + 1, u.guard + m.shell)
      const effects = targets.map(t => { this.give(t, m.buff!, 3); return { key: t.key, buff: m.buff! } })
      return { ...base, kind: 'buff', effects, hits: [] }
    }
    const targets = m.target === 'all' ? this.heroes.filter(alive) : [this.get(this.aimOf(u)!)]
    const hits = targets.map(t => {
      const h = { ...this.strike(t, u.atk * m.power * this.might(u), m.element), weak: false, broke: false }
      if (m.drain) t.sp = Math.max(0, t.sp - m.drain)
      return m.steal ? { ...h, stole: 1 } : h
    })
    const effects = m.buff && targets.filter(alive).map(t => { this.give(t, m.buff!, 2); return { key: t.key, buff: m.buff! } })
    return { ...base, kind: 'hit', element: m.element, ultimate: strikes || undefined, effects: effects || undefined, hits }
  }

  private pickEnemy(key?: string) {
    const t = key ? this.get(key) : undefined
    return t && t.side === 'enemy' && alive(t) ? t : this.enemies.find(alive)
  }

  private record(ev: BattleEvent) {
    const parts = ev.hits.map(h => {
      const t = this.get(h.key)
      if (ev.kind === 'heal') return tr('{0} +{1} PV', t.name, h.amount)
      return `${t.name} −${h.amount}${h.weak ? tr(' (faiblesse !)') : ''}${h.crit ? tr(' · critique !') : ''}${h.broke ? tr(' · sonné !') : ''}${h.ko ? tr(' · K.-O.') : ''}`
    })
    this.log = [`${ev.label}${parts.length ? ' → ' + parts.join(', ') : ''}`, ...this.log].slice(0, 4)
  }
}
