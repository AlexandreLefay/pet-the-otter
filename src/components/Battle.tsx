import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Battle, MAX_BOOST, MAX_ELAN, MAX_FEVER, type Action, type BattleEvent, type Unit } from '../game/battle'
import { battleBus, type StageUnit } from '../game/battleBus'
import { BUFFS, ELEMENTS, FINALE, FINALE_ZEAL, SUMMONS, waveEnemies, type Buff, type Skill, HEROES } from '../game/battleData'
import { battleSound } from '../game/battleSound'
import { fmt } from '../game/format'
import { sound } from '../game/sound'
import { teamEase, teamOf } from '../game/recruits'
import { perSecond, useGame } from '../game/store'
import { pay, take } from '../game/wallet'
import { BattleScreen, type CutIn } from './BattleScreen'
import { tr } from '../i18n'

// ——— Le combat vu par le joueur : l'ordre des tours, l'équipe, les étiquettes accrochées aux
// ennemis, le menu de la loutre dont c'est le tour. On vise en cliquant l'ennemi dans la scène
// (ou son étiquette, ou au clavier). La scène joue chaque coup et prévient quand il porte.

type Menu = 'root' | 'skills'
type Pending = { kind: 'attack' } | { kind: 'skill'; skill: Skill } | null
interface Portraits { small: Record<string, string>; big: Record<string, string> }

const modelOf = (u: Unit) => u.hero?.look ?? u.enemy!.model
const toStage = (b: Battle): StageUnit[] => b.units.map(u => ({
  key: u.key, side: u.side, model: modelOf(u), hp: u.hp, maxHp: u.maxHp, broken: u.broken > 0, charging: u.charging, defending: u.defending, phase: u.phase,
}))
const snapshot = (b: Battle) => b.units.map(u => ({ ...u, weak: [...u.weak], known: [...u.known], buffs: { ...u.buffs }, aim: u.side === 'enemy' && u.hp > 0 ? b.aimOf(u) : null }))
/** au clavier, la scène absente (3D indisponible) : un coup dure ce temps */
const FLAT_MS = 700
/** téléphone tenu droit */
const PHONE = '(max-width: 820px) and (orientation: portrait)'
const IN_BATTLE = 'in-battle'
/** numéro des bandeaux (pour relancer leur animation) */
let ids = 0
/** le combat est toujours là (on n'est pas sorti pendant une animation) */
const playing = () => !!useGame.getState().battle

export function BattleView({ mode }: { mode: 'arena' | 'finale' }) {
  const finale = mode === 'finale'
  const [wave, setWave] = useState(1)
  // dans l'arène, seules les loutres recrutées se battent ; pour le combat final, toutes accourent
  const [team] = useState(() => (finale ? HEROES : teamOf(useGame.getState().owned)))
  const foes = (w: number) => (finale ? FINALE : waveEnemies(w).map(e => ({ ...e, scale: e.scale * teamEase(team.length) })))
  const make = (w: number, keep?: Battle) => new Battle(foes(w), keep?.heroes.map(h => ({
    // entre deux vagues, l'équipe souffle un peu : 35 % de PV et 4 coquillages ; la jauge reste
    key: h.key, hp: Math.min(h.maxHp, h.hp + h.maxHp * 0.35), sp: Math.min(h.maxSp, h.sp + 4), fever: h.fever,
  })), team, finale ? FINALE_ZEAL : undefined)
  // le moteur est un objet qu'on modifie sur place ; `redraw` rafraîchit l'affichage
  const [b, setBattle] = useState(() => make(1))
  const [, redraw] = useReducer((x: number) => x + 1, 0)
  // ce que l'affichage montre : les barres bougent quand le coup porte, pas avant
  const [view, setView] = useState(() => snapshot(b))
  const [order, setOrder] = useState<string[]>([])
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(true)
  const [menu, setMenu] = useState<Menu>('root')
  const [cursor, setCursor] = useState(0)
  const [boost, setBoost] = useState(0)
  const [pending, setPending] = useState<Pending>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [result, setResult] = useState('')
  const [banner, setBanner] = useState<{ id: number; text: string; foe: boolean } | null>(null)
  const [cut, setCut] = useState<CutIn | null>(null)
  const [line, setLine] = useState('')
  const [cine, setCine] = useState(false)
  const [fast, setFast] = useState(false)
  const [faces, setFaces] = useState<Portraits>({ small: {}, big: {} })

  const refresh = (bt: Battle) => {
    setView(snapshot(bt))
    setOrder(bt.upcoming.map(u => u.key))
  }

  // pour les essais, en développement
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __battle: b }) }, [b])

  // ——— entrée en scène (premier combat, vague suivante, nouvel essai)
  useEffect(() => {
    let cancelled = false
    const enter = () => {
      if (cancelled) return
      document.documentElement.classList.add(IN_BATTLE)
      setView(snapshot(b))
      setOrder([])
      setShown(true)
      const ready = () => {
        if (cancelled) return
        setOrder(b.upcoming.map(u => u.key))
        setBusy(false)
      }
      const stage = battleBus.stage?.()
      if (!stage) return ready()
      // les portraits sont dessinés avec les vrais modèles, sous le rideau
      const small: Portraits['small'] = {}, big: Portraits['big'] = {}
      b.units.forEach(u => {
        small[modelOf(u)] ??= stage.portrait(modelOf(u), u.side)
        if (u.hero || u.enemy?.ultimate) big[modelOf(u)] ??= stage.portrait(modelOf(u), u.side, true)
      })
      setFaces({ small, big })
      stage.open(toStage(b), ready, finale)
    }
    if (battleBus.wipe) battleBus.wipe(enter)
    else enter()
    return () => { cancelled = true }
  }, [b, finale])
  useEffect(() => () => {
    document.documentElement.classList.remove(IN_BATTLE)
    battleBus.stage?.()?.close()
  }, [])
  useEffect(() => { battleBus.stage?.()?.setSpeed(fast ? 1.7 : 1) }, [fast, shown])

  const finish = () => {
    const s = useGame.getState()
    const won = b.phase === 'won'
    battleBus.stage?.()?.finish(won)
    if (won) {
      if (finale) { setResult(tr('Le Grand Percepteur referme son dossier, sans sa veste. Le milliard reste dans la flaque. Les loutres ont gagné !')); return }
      const reward = Math.round(Math.max(200, perSecond(s) * 15 * (1 + wave * 0.25)))
      pay(reward + b.stolen)
      useGame.setState({ stats: { ...useGame.getState().stats, bestWave: Math.max(s.stats.bestWave, wave), fights: s.stats.fights + 1 } })
      setResult(tr('Vague {0} gagnée ! +{1} galets{2}.', wave, fmt(reward), b.stolen ? tr(', et les {0} volés sont rendus', fmt(b.stolen)) : ''))
    } else {
      sound.nope()
      if (finale) {
        const loot = Math.floor(s.galets * 0.08)
        take(loot)
        setResult(tr('L’équipe est K.-O. Le Grand Percepteur repart avec {0} galets. Il reviendra au prochain milliard.', fmt(loot + b.stolen)))
      } else setResult(tr('L’équipe est K.-O.{0} On peut réessayer.', b.stolen ? tr(' Les chapardeurs gardent {0} galets.', fmt(b.stolen)) : ''))
    }
  }

  /** Joue un coup : la scène l'anime, les galets volés partent, puis on passe au suivant. */
  const play = (ev: BattleEvent | null) => {
    if (!ev) return
    const stolen = ev.hits.reduce((n, h) => n + (h.stole ?? 0), 0)
    if (stolen) {
      const g = useGame.getState().galets
      const amount = Math.floor(Math.min(g, Math.max(10, g * 0.004)) * stolen)
      if (take(amount)) b.addStolen(amount)
    }
    const foe = b.get(ev.actor).side === 'enemy'
    const wasFull = new Set(view.filter(u => u.fever >= MAX_FEVER).map(u => u.key))
    setBusy(true)
    setHover(null)
    setLine('')
    setCine(ev.kind === 'summon' || ev.kind === 'phase' || !!ev.ultimate)
    if (ev.skill && ev.kind !== 'summon' && ev.kind !== 'phase' && !ev.ultimate) setBanner({ id: ++ids, text: ev.skill, foe })
    else setBanner(null)
    const impact = () => {
      if (!playing()) return
      setView(snapshot(b))
      setLine(b.log[0] ?? '')
      if (b.heroes.some(h => h.fever >= MAX_FEVER && !wasFull.has(h.key))) battleSound.full()
    }
    const done = () => {
      if (!playing()) return
      refresh(b)
      battleBus.stage?.()?.sync(toStage(b))
      setBanner(null)
      setCut(null)
      setCine(false)
      setBusy(false)
      if (b.phase === 'won' || b.phase === 'lost') finish()
      redraw()
    }
    const stage = battleBus.stage?.()
    if (stage) stage.play(ev, { impact, done })
    else { impact(); window.setTimeout(done, FLAT_MS) }
  }

  // le tour des ennemis se joue tout seul
  const foeTurn = useRef(() => {})
  // (l'affectation seule : rien n'est joué pendant cet effet)
  useEffect(() => { foeTurn.current = () => { if (b.phase === 'enemy') play(b.enemyAct()) } })
  useEffect(() => {
    if (busy || result) return
    const id = window.setTimeout(() => foeTurn.current(), fast ? 180 : 320)
    return () => window.clearTimeout(id)
  }, [busy, result, b, fast])

  const choose = (a: Action) => {
    battleSound.select()
    setPending(null)
    setMenu('root')
    setCursor(0)
    setBoost(0)
    play(b.act(a))
  }
  const u = b.current
  const heroTurn = !busy && !result && b.phase === 'hero'
  const maxBoost = heroTurn ? Math.min(MAX_BOOST, u.elan) : 0
  const wantsAlly = pending?.kind === 'skill' && pending.skill.target === 'ally'
  const targets = heroTurn ? (wantsAlly ? b.heroes : b.enemies).filter(x => x.hp > 0).map(x => x.key) : []

  const pick = (key: string) => {
    if (!heroTurn || !targets.includes(key)) return
    // sans rien choisir d'autre, cliquer un ennemi l'attaque
    if (pending?.kind === 'skill') choose({ type: 'skill', skill: pending.skill.id, target: key, boost })
    else choose({ type: 'attack', target: key, boost })
  }
  const onSkill = (s: Skill) => {
    // une technique sur tous (ennemis ou alliés) part tout de suite ; sinon on choisit la cible
    if (s.target !== 'one' && s.target !== 'ally') choose({ type: 'skill', skill: s.id, boost })
    else { battleSound.select(); setPending({ kind: 'skill', skill: s }); setCursor(0) }
  }
  const cancel = () => {
    if (pending) { setPending(null); setCursor(0) }
    else if (menu === 'skills') { setMenu('root'); setCursor(1) }
  }

  // ——— le menu de la loutre dont c'est le tour
  const items: { id: string; label: string; note: string; glyph?: string; ok: boolean; special?: boolean; run: () => void }[] = !heroTurn ? []
    : menu === 'skills' ? b.skillsOf(u).map(({ skill: s, ok }) => ({
      id: s.id, label: s.name, note: s.desc, glyph: `${s.element ? ELEMENTS[s.element].glyph : s.kind === 'buff' ? '▲' : '✚'} ◗${s.cost}`, ok, run: () => onSkill(s),
    })) : [
      { id: 'attack', label: tr('Attaque'), glyph: ELEMENTS[u.hero!.weapon].glyph, note: tr('choisir un ennemi (ou cliquer directement dessus)'), ok: true, run: () => { battleSound.select(); setPending({ kind: 'attack' }); setCursor(0) } },
      { id: 'skills', label: tr('Techniques'), glyph: '›', note: tr('{0} coquillages sur {1}', u.sp, u.maxSp), ok: true, run: () => { battleSound.select(); setMenu('skills'); setCursor(0) } },
      { id: 'defend', label: tr('Défense'), glyph: '', note: tr('moitié moins de dégâts jusqu’à son prochain tour'), ok: true, run: () => choose({ type: 'defend' }) },
      { id: 'summon', label: tr('Appel'), glyph: u.fever >= MAX_FEVER ? '!!' : tr('{0} %', Math.floor(u.fever)), note: u.fever >= MAX_FEVER ? `${SUMMONS[u.hero!.summon].name} : ${SUMMONS[u.hero!.summon].desc}` : tr('la jauge monte en frappant et en encaissant'), ok: u.fever >= MAX_FEVER, special: true, run: () => choose({ type: 'summon' }) },
    ]
  const list = pending ? targets : items.map(i => i.id)
  const at = Math.min(cursor, Math.max(0, list.length - 1))
  const pointed = pending ? hover ?? targets[at] ?? null : hover

  // la scène suit : qui joue, qui on peut viser, qui est visé
  const handlers = useRef({ pick, setHover })
  // (on range les fonctions du moment : aucun état ne change ici)
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { handlers.current = { pick, setHover } })
  const turnKey = heroTurn ? u.key : null
  useEffect(() => { if (shown) battleBus.stage?.()?.turn(turnKey) }, [turnKey, shown])
  const aimKeys = targets.join()
  useEffect(() => {
    if (!shown) return
    battleBus.stage?.()?.aim(aimKeys ? aimKeys.split(',') : null, k => handlers.current.pick(k), k => { if (k) battleSound.hover(); handlers.current.setHover(k) })
  }, [aimKeys, shown])
  useEffect(() => { battleBus.stage?.()?.point(pointed) }, [pointed])

  // le menu de test
  useEffect(() => {
    battleBus.cheat = what => {
      if (what === 'fever') b.heroes.forEach(h => { if (h.hp > 0) h.fever = MAX_FEVER })
      else if (what === 'heal') b.heroes.forEach(h => Object.assign(h, { hp: h.maxHp, sp: h.maxSp }))
      else b.enemies.forEach(e => { if (e.hp > 0) e.hp = Math.max(1, Math.round(e.maxHp * (e.enemy?.phases?.[e.phase]?.at ?? 0)) + 10) })
      setView(snapshot(b))
      if (!busy) battleBus.stage?.()?.sync(toStage(b))
    }
    return () => { battleBus.cheat = null }
  }, [b, busy])

  // sur téléphone, le menu et l'équipe prennent le bas : la caméra cadre au-dessus
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fit = () => {
      const phone = window.matchMedia(PHONE).matches
      const tops = [...(root.current?.querySelectorAll<HTMLElement>('.bt-menu, .bt-party') ?? [])].map(el => el.getBoundingClientRect().top)
      const heads = [...(root.current?.querySelectorAll<HTMLElement>('.bt-order, .bt-boss') ?? [])].map(el => el.getBoundingClientRect().bottom)
      battleBus.stage?.()?.cover(...(phone && tops.length && !cine ? [Math.max(0, window.innerHeight - Math.min(...tops)), Math.max(0, ...heads)] as const : [0, 0] as const))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [heroTurn, menu, pending, cine, shown])

  // ——— au clavier : flèches, Entrée, Échap ; gauche / droite règle l'élan
  const onKey = (e: KeyboardEvent) => {
    if (!heroTurn || e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      if (!list.length) return
      setCursor((at + (k === 'ArrowDown' ? 1 : list.length - 1)) % list.length)
      setHover(null)
      battleSound.hover()
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (pending) { setCursor((at + (k === 'ArrowRight' ? 1 : list.length - 1)) % list.length); setHover(null) }
      else setBoost(x => Math.max(0, Math.min(maxBoost, x + (k === 'ArrowRight' ? 1 : -1))))
    } else if (k === 'Enter' || k === ' ') {
      if (pending) { if (pointed) pick(pointed) } else if (items[at]?.ok) items[at].run()
    } else if (k === 'Escape' || k === 'Backspace') cancel()
    else return
    e.preventDefault()
  }
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const restart = (w: number, keep?: Battle) => {
    setBusy(true)
    setBattle(make(w, keep))
    setWave(w)
    setResult('')
    setPending(null)
    setMenu('root')
    setBoost(0)
  }
  const leave = () => {
    const out = () => {
      if (!playing()) return
      useGame.getState().closeBattle(finale ? (b.phase === 'won' ? 'won' : 'lost') : 'fled')
    }
    if (battleBus.wipe) battleBus.wipe(out)
    else out()
  }
  const onCut = useCallback((key: string, title?: string, quote?: string) => {
    const x = b.get(key)
    const s = x.hero ? SUMMONS[x.hero.summon] : null
    setCut({ id: ++ids, foe: !x.hero, model: modelOf(x), who: x.name, title: title ?? s?.name ?? x.enemy?.ultimate?.name ?? '', quote: quote ?? s?.quote ?? x.enemy?.ultimate?.quote ?? '' })
  }, [b])

  const heroes = view.filter(x => x.side === 'hero'), enemies = view.filter(x => x.side === 'enemy')
  const boss = enemies.find(x => x.enemy?.boss)
  // combien d'ennemis visent chaque loutre
  const aimed = new Map<string, number>()
  enemies.forEach(x => { if (x.aim && !x.broken && x.intent) aimed.set(x.aim, (aimed.get(x.aim) ?? 0) + 1) })
  const note = pending
    ? wantsAlly ? tr('choisir une loutre') : tr('choisir un ennemi : clique dessus')
    : items[at]?.note ?? ''

  return (
    <>
      <div ref={root} className={'bt' + (shown ? ' bt--on' : '') + (busy ? ' bt--busy' : '') + (cine ? ' bt--cine' : '')} role="dialog" aria-label={tr('Combat')}>
        {/* ——— qui joue, et qui jouera */}
        <ol className="bt-order" aria-label={tr('Ordre des tours')}>
          {order.slice(0, 8).map((key, i) => {
            const x = view.find(v => v.key === key)
            if (!x) return null
            return (
              <li key={key + i} className={'bt-order__tile' + (x.side === 'enemy' ? ' bt-order__tile--foe' : '') + (i === 0 ? ' bt-order__tile--now' : '') + (hover === key ? ' bt-order__tile--hot' : '')} title={x.name}>
                <img src={faces.small[modelOf(x)]} alt={x.name} />
              </li>
            )
          })}
        </ol>
        <div className="bt-top">
          <span className="bt-top__title">{finale ? tr('Final') : tr('Vague {0}', wave)} {tr('· manche')} {b.round}</span>
          <button className="btn-s" onClick={() => setFast(f => !f)} aria-pressed={fast}>{fast ? '▸▸' : '▸'}<span className="bt-word"> {fast ? tr('rapide') : tr('normal')}</span></button>
          {!result && <button className="btn-s" onClick={leave} disabled={busy}>{finale ? tr('plus tard') : tr('sortir')}</button>}
        </div>
        {boss && (
          <div className="bt-boss">
            <div className="bt-boss__name">{boss.name}{boss.charging && <em>{tr('prend son élan : sonne-le !')}</em>}</div>
            <span className="bt-boss__bar">
              <Bar v={boss.hp} max={boss.maxHp} jolt />
              {boss.enemy?.phases?.map(p => <i key={p.at} style={{ left: `${p.at * 100}%` }} />)}
            </span>
          </div>
        )}

        {/* ——— l'étiquette de chaque ennemi, à ses pieds */}
        {enemies.map(x => (
          <div key={x.key} className="bt-anchor" ref={el => { battleBus.stage?.()?.anchor(x.key, el) }}>
            {x.hp > 0 && (
              <button className={'bt-plate' + (pointed === x.key ? ' bt-plate--hot' : '') + (x.broken ? ' bt-plate--broken' : '') + (x.enemy?.boss ? ' bt-plate--boss' : '')} disabled={!targets.includes(x.key)}
                onClick={() => pick(x.key)} onPointerEnter={() => targets.includes(x.key) && setHover(x.key)} onPointerLeave={() => setHover(null)}>
                <span className="bt-plate__name">{x.name}</span>
                <span className="bt-plate__row">
                  <span className="bt-shield" title={x.broken ? tr('sonné') : tr('garde {0}', x.guard)}>{x.broken ? '✸' : x.guard}</span>
                  {x.weak.map(el => {
                    const known = x.known.includes(el)
                    return <i key={el} className={known ? 'on' : ''} title={known ? tr('faible : {0}', ELEMENTS[el].name) : tr('faiblesse inconnue')}>{known ? ELEMENTS[el].glyph : '?'}</i>
                  })}
                </span>
                <Bar v={x.hp} max={x.maxHp} />
                {(x.intent || x.charging) && !x.broken && <span className={'bt-intent' + (x.charging ? ' bt-intent--big' : '')} title={x.intent?.move.name}>
                  {x.charging ? tr('!! grand coup') : x.intent!.move.target === 'one' ? <>⚔ {x.aim && <img src={faces.small[modelOf(view.find(v => v.key === x.aim)!)]} alt={view.find(v => v.key === x.aim)!.name} />}</> : x.intent!.move.target === 'all' ? tr('⚔ toute l’équipe') : tr('▲ se renforce')}
                </span>}
                <Buffs list={x.buffs} />
              </button>
            )}
          </div>
        ))}

        {/* ——— l'équipe */}
        <div className="bt-party">
          {heroes.map(h => {
            const full = h.fever >= MAX_FEVER
            const can = wantsAlly && targets.includes(h.key)
            return (
              <button key={h.key} className={'bt-hero' + (h.hp ? '' : ' bt-hero--ko') + (turnKey === h.key ? ' bt-hero--now' : '') + (pointed === h.key ? ' bt-hero--hot' : '') + (full ? ' bt-hero--full' : '')}
                disabled={!can} onClick={() => pick(h.key)} onPointerEnter={() => can && setHover(h.key)} onPointerLeave={() => setHover(null)}>
                <img className="bt-hero__face" src={faces.small[modelOf(h)]} alt="" />
                <span className="bt-hero__name">{h.name}{h.defending && <em>{tr('en garde')}</em>}<Buffs list={h.buffs} />{aimed.has(h.key) && <em className="bt-hero__aimed">{tr('visée ×')}{aimed.get(h.key)}</em>}</span>
                <span className="bt-hero__pv"><b>{h.hp}</b>/{h.maxHp}</span>
                <Bar v={h.hp} max={h.maxHp} />
                <span className="bt-hero__sp" title={tr('coquillages')}>◗ {h.sp}</span>
                <span className="bt-hero__elan" title={tr('élan {0}', h.elan)}>{Array.from({ length: MAX_ELAN }, (_, i) => <i key={i} className={i < h.elan ? 'on' : ''} />)}</span>
                <span className="bt-fever" title={tr('jauge d’appel')}><span style={{ width: `${(h.fever / MAX_FEVER) * 100}%` }} />{full && <b>{tr('APPEL')}</b>}</span>
              </button>
            )
          })}
        </div>

        {/* ——— le menu */}
        {heroTurn && (
          <div className="bt-menu" key={u.key + b.round}>
            <div className="bt-menu__who"><img src={faces.small[modelOf(u)]} alt="" /><b>{u.name}</b></div>
            {pending ? (
              <div className="bt-menu__list">
                <div className="bt-menu__pick">{pending.kind === 'skill' ? pending.skill.name : tr('Attaque')} : {note}</div>
                <button className="bt-item" onClick={cancel}><span>{tr('retour')}</span><i>{tr('Échap')}</i></button>
              </div>
            ) : (
              <div className="bt-menu__list">
                {items.map((it, i) => (
                  <button key={it.id} className={'bt-item' + (i === at ? ' bt-item--on' : '') + (it.special ? ' bt-item--special' : '') + (it.special && it.ok ? ' bt-item--ready' : '')} disabled={!it.ok}
                    onClick={it.run} onPointerEnter={() => { if (i !== at) { setCursor(i); battleSound.hover() } }}>
                    <span>{it.label}</span><i>{it.glyph}</i>
                  </button>
                ))}
                {menu === 'skills' && <button className="bt-item bt-item--back" onClick={cancel}><span>{tr('retour')}</span><i>{tr('Échap')}</i></button>}
              </div>
            )}
            <div className="bt-boost">
              <span>{tr('élan')}</span>
              {Array.from({ length: MAX_BOOST }, (_, i) => (
                <button key={i} className={'bt-boost__pip' + (i < boost ? ' on' : '')} disabled={i >= maxBoost} aria-label={tr('dépenser {0} d’élan', i + 1)}
                  onClick={() => { battleSound.select(); setBoost(boost === i + 1 ? i : i + 1) }} />
              ))}
              <span className="bt-boost__note">{boost ? `× ${boost + 1}` : maxBoost ? '← →' : tr('vide')}</span>
            </div>
          </div>
        )}
        {heroTurn && !pending && <div className="bt-note">{note}</div>}
        {!heroTurn && line && !result && <div className="bt-note bt-note--log">{line}</div>}

        {result && (
          <div className={'bt-end' + (b.phase === 'won' ? '' : ' bt-end--lost')}>
            <div className="bt-end__band"><b>{b.phase === 'won' ? tr('VICTOIRE') : tr('K.-O.')}</b></div>
            <div className="bt-end__box">
              <p>{result}</p>
              <div className="bj__row">
                {b.phase === 'won' && !finale && <button className="quiz__btn" onClick={() => restart(wave + 1, b)}>{tr('vague suivante')}</button>}
                {b.phase === 'lost' && !finale && <button className="quiz__btn" onClick={() => restart(wave)}>{tr('réessayer')}</button>}
                <button className="quiz__btn" onClick={leave}>{finale && b.phase === 'won' ? tr('voir la fin') : tr('sortir')}</button>
              </div>
            </div>
          </div>
        )}
      </div>
      <BattleScreen banner={busy ? banner : null} cut={cut} face={cut ? faces.big[cut.model] : undefined} speed={fast ? 1.7 : 1} onCut={onCut} />
    </>
  )
}

/** Les effets en cours, et leurs manches restantes. */
function Buffs({ list }: { list: Partial<Record<Buff, number>> }) {
  const keys = Object.keys(list) as Buff[]
  if (!keys.length) return null
  return <span className="bt-buffs">{keys.map(k => <i key={k} className={BUFFS[k].good ? '' : 'bad'} title={`${BUFFS[k].name} (${list[k]})`}>{BUFFS[k].glyph}{list[k]}</i>)}</span>
}

function Bar({ v, max, jolt }: { v: number; max: number; jolt?: boolean }) {
  const el = useRef<HTMLSpanElement>(null), last = useRef(v)
  // la barre d'un chef accuse le coup
  useEffect(() => {
    const loss = (last.current - v) / max
    last.current = v
    if (!jolt || loss < 0.01 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const d = 2 + Math.min(1, loss / 0.16) * 9
    el.current?.animate([0, -1, 0.8, -0.6, 0.4, 0].map(k => ({ transform: `translate(${k * d}px, ${Math.abs(k) * d * 0.4}px)` })), { duration: 340 })
  }, [v, max, jolt])
  return <span ref={el} className="bt-bar"><span className="bt-bar__ghost" style={{ width: `${(v / max) * 100}%` }} /><span style={{ width: `${(v / max) * 100}%` }} /></span>
}
