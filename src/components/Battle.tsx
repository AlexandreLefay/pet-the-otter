import { useEffect, useReducer, useRef, useState } from 'react'
import { Battle, MAX_BOOST, MAX_ELAN, type Action, type BattleEvent, type Unit } from '../game/battle'
import { ELEMENTS, FINALE, waveEnemies, type Skill } from '../game/battleData'
import { fmt } from '../game/format'
import { sound } from '../game/sound'
import { perSecond, useGame, type StageUnit } from '../game/store'
import { pay, take } from '../game/wallet'

// ——— Le panneau de combat : l'ordre des tours, l'équipe, les ennemis (leur garde et leurs
// faiblesses découvertes), et les actions de la loutre dont c'est le tour.
// La scène anime chaque coup : on attend la fin de l'animation avant de rejouer.

/** une scène de coup dure 1,15 s dans l'arène : on attend la fin avant de rejouer */
const ANIM_MS = 1200
const ENEMY_DELAY_MS = 450

type Pending = { kind: 'attack' } | { kind: 'skill'; skill: Skill } | null

/** Ce que l'arène montre : les combattants et le dernier coup. */
function publish(b: Battle, ev: BattleEvent | null, fxId: number) {
  const units: StageUnit[] = b.units.map(u => ({
    key: u.key, side: u.side, model: u.hero?.look ?? u.enemy!.model, hp: u.hp, maxHp: u.maxHp,
    broken: u.broken > 0, active: (b.phase === 'hero' || b.phase === 'enemy') && b.current?.key === u.key,
  }))
  useGame.setState({
    battleStage: { units, fx: ev ? { id: fxId, actor: ev.actor, targets: ev.hits.map(h => h.key), kind: ev.kind, skill: ev.skill, hits: ev.hits } : useGame.getState().battleStage.fx },
  })
}

export function BattlePanel() {
  const battle = useGame(s => s.battle)
  if (!battle) return null
  return <BattleView key={battle.mode} mode={battle.mode} />
}

function BattleView({ mode }: { mode: 'arena' | 'finale' }) {
  const finale = mode === 'finale'
  const [wave, setWave] = useState(1)
  const make = (w: number, keep?: Battle) => new Battle(finale ? FINALE : waveEnemies(w), keep?.heroes.map(h => ({
    // entre deux vagues, l'équipe souffle un peu : 35 % de PV et 4 coquillages
    key: h.key, hp: Math.min(h.maxHp, h.hp + h.maxHp * 0.35), sp: Math.min(h.maxSp, h.sp + 4),
  })))
  // le moteur est un objet qu'on modifie sur place ; `redraw` rafraîchit l'affichage
  const [b, setBattle] = useState(() => make(1))
  const [, redraw] = useReducer((x: number) => x + 1, 0)
  const [busy, setBusy] = useState(false)
  const [boost, setBoost] = useState(0)
  const [pending, setPending] = useState<Pending>(null)
  const [skills, setSkills] = useState(false)
  const [result, setResult] = useState('')
  const fxId = useRef(0)
  // le nom de la technique s'affiche en grand pendant le coup
  const [cut, setCut] = useState<{ id: number; text: string; foe: boolean } | null>(null)

  // un nouveau combat (première vague, vague suivante, nouvel essai) : la scène le montre
  useEffect(() => { publish(b, null, fxId.current) }, [b])

  const finish = () => {
    const s = useGame.getState()
    if (b.phase === 'won') {
      sound.success()
      if (finale) { setResult('Le Grand Goéland s’enfuit en laissant tomber ses galets. Les loutres ont gagné !'); return }
      const reward = Math.round(Math.max(200, perSecond(s) * 15 * (1 + wave * 0.25)))
      pay(reward + b.stolen)
      useGame.setState({ stats: { ...useGame.getState().stats, bestWave: Math.max(s.stats.bestWave, wave), fights: s.stats.fights + 1 } })
      setResult(`Vague ${wave} gagnée ! +${fmt(reward)} galets${b.stolen ? `, et les ${fmt(b.stolen)} volés sont rendus` : ''}.`)
    } else {
      sound.nope()
      if (finale) {
        const loot = Math.floor(s.galets * 0.08)
        take(loot)
        setResult(`L’équipe est K.-O. Le Grand Goéland repart avec ${fmt(loot + b.stolen)} galets. Il reviendra quand la flaque sera pleine.`)
      } else setResult(`L’équipe est K.-O.${b.stolen ? ` Les chapardeurs gardent ${fmt(b.stolen)} galets.` : ''} On peut réessayer.`)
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
    if (ev.kind === 'hit') sound.plop(ev.hits.some(h => h.weak) ? 70 : 30)
    if (ev.hits.some(h => h.broke)) sound.success()
    publish(b, ev, ++fxId.current)
    if (ev.skill) setCut({ id: fxId.current, text: ev.skill, foe: b.get(ev.actor).side === 'enemy' })
    else setCut(null)
    setBusy(true)
    redraw()
    window.setTimeout(() => {
      setBusy(false)
      publish(b, null, fxId.current)
      if (b.phase === 'won' || b.phase === 'lost') finish()
      redraw()
    }, ANIM_MS)
  }

  // le tour des ennemis se joue tout seul
  useEffect(() => {
    if (busy || b.phase !== 'enemy') return
    const id = window.setTimeout(() => play(b.enemyAct()), ENEMY_DELAY_MS)
    return () => window.clearTimeout(id)
  })

  const choose = (a: Action) => {
    setPending(null)
    setSkills(false)
    setBoost(0)
    play(b.act(a))
  }
  const u = b.current
  const heroTurn = b.phase === 'hero' && !busy && !result
  const maxBoost = heroTurn ? Math.min(MAX_BOOST, u.elan) : 0
  const pickTarget = (t: Unit) => {
    if (!pending || !heroTurn) return
    if (pending.kind === 'attack') choose({ type: 'attack', target: t.key, boost })
    else choose({ type: 'skill', skill: pending.skill.id, target: t.key, boost })
  }
  const onSkill = (s: Skill) => {
    // une technique sur tous (ennemis ou alliés) part tout de suite ; sinon on choisit la cible
    if (s.target === 'all' || s.target === 'allies') choose({ type: 'skill', skill: s.id, boost })
    else setPending({ kind: 'skill', skill: s })
  }
  const wantsAlly = pending?.kind === 'skill' && pending.skill.target === 'ally'
  const wantsEnemy = !!pending && !wantsAlly

  const nextWave = () => {
    const w = wave + 1
    setBattle(make(w, b))
    setWave(w)
    setResult('')
  }
  const retry = () => {
    setBattle(make(wave))
    setResult('')
  }
  const leave = () => useGame.getState().closeBattle(finale ? (b.phase === 'won' ? 'won' : 'lost') : 'fled')

  return (
    <>
    {cut && busy && <div key={cut.id} className={'battle__cut' + (cut.foe ? ' battle__cut--foe' : '')}>{cut.text}</div>}
    <div className={'bj battle' + (finale ? ' battle--finale' : '')} role="dialog" aria-label="Combat">
      <div className="bj__head">
        <b>{finale ? 'Combat final' : `Arène · vague ${wave}`}</b>
        <span className="bj__rules">{finale ? 'le Grand Goéland veut vos galets' : `manche ${b.round}`}</span>
        {!result && <button className="link-inline" onClick={leave} disabled={busy}>{finale ? 'plus tard' : 'sortir'}</button>}
      </div>

      {/* l'ordre des tours de la manche */}
      <div className="battle__order" aria-label="Ordre des tours">
        {b.upcoming.map((x, i) => (
          <span key={x.key + i} className={'battle__turn' + (x.side === 'enemy' ? ' battle__turn--foe' : '') + (i === 0 ? ' battle__turn--now' : '')}>{short(x.name)}</span>
        ))}
      </div>

      <div className="battle__sides">
        <div className="battle__col">
          {b.heroes.map(h => (
            <button key={h.key} className={'battle__unit' + (h.hp ? '' : ' battle__unit--ko') + (u?.key === h.key && heroTurn ? ' battle__unit--now' : '')}
              disabled={!wantsAlly || !h.hp} onClick={() => pickTarget(h)}>
              <span className="battle__name">{h.name}</span>
              <Bar v={h.hp} max={h.maxHp} />
              <span className="battle__stats">{h.hp}/{h.maxHp} PV · {h.sp} coq.</span>
              <span className="battle__elan" aria-label={`élan ${h.elan}`}>{Array.from({ length: MAX_ELAN }, (_, i) => (i < h.elan ? '◆' : '◇')).join('')}</span>
            </button>
          ))}
        </div>
        <div className="battle__col">
          {b.enemies.map(e => (
            <button key={e.key} className={'battle__unit battle__unit--foe' + (e.hp ? '' : ' battle__unit--ko') + (e.broken ? ' battle__unit--broken' : '')}
              disabled={!wantsEnemy || !e.hp} onClick={() => pickTarget(e)}>
              <span className="battle__name">{e.name}</span>
              <Bar v={e.hp} max={e.maxHp} />
              <span className="battle__stats">
                {e.broken ? 'sonné !' : `garde ${e.guard}`}
                <span className="battle__weak">
                  {e.weak.map((el, i) => {
                    const known = e.known.includes(el)
                    return <i key={i} title={known ? `faible au ${ELEMENTS[el].name}` : 'faiblesse inconnue'}>{known ? ELEMENTS[el].glyph : '?'}</i>
                  })}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {result ? (
        <>
          <div className="bj__result">{result}</div>
          <div className="bj__row">
            {b.phase === 'won' && !finale && <button className="quiz__btn" onClick={nextWave}>vague suivante</button>}
            {b.phase === 'lost' && !finale && <button className="quiz__btn" onClick={retry}>réessayer</button>}
            <button className="quiz__btn" onClick={leave}>{finale && b.phase === 'won' ? 'voir la fin' : 'sortir'}</button>
          </div>
        </>
      ) : heroTurn ? (
        <>
          <div className="bj__row battle__prompt">
            <span><b>{u.name}</b>{pending ? ` · choisir ${wantsAlly ? 'une loutre' : 'un ennemi'}` : ' · à toi'}</span>
            <span className="battle__boost">
              élan
              <button className="bj__chip" onClick={() => setBoost(x => Math.max(0, x - 1))} disabled={boost === 0}>−</button>
              <b>{boost}</b>
              <button className="bj__chip" onClick={() => setBoost(x => Math.min(maxBoost, x + 1))} disabled={boost >= maxBoost}>+</button>
            </span>
          </div>
          {pending ? (
            <div className="bj__row"><button className="quiz__btn" onClick={() => setPending(null)}>annuler</button></div>
          ) : skills ? (
            <div className="battle__skills">
              {b.skillsOf(u).map(({ skill: s, ok }) => (
                <button key={s.id} className="casino__game" disabled={!ok} onClick={() => onSkill(s)}>
                  <b>{s.name} · {s.cost} coq.{s.element ? ` · ${ELEMENTS[s.element].glyph}` : ''}</b>
                  <span>{s.desc}</span>
                </button>
              ))}
              <button className="link-inline" onClick={() => setSkills(false)}>retour</button>
            </div>
          ) : (
            <div className="bj__row">
              <button className="quiz__btn" onClick={() => setPending({ kind: 'attack' })}>attaque {ELEMENTS[u.hero!.weapon].glyph}</button>
              <button className="quiz__btn" onClick={() => setSkills(true)}>techniques</button>
              <button className="quiz__btn" onClick={() => choose({ type: 'defend' })}>défense</button>
            </div>
          )}
        </>
      ) : (
        <div className="bj__rules">{busy ? '…' : `${u?.name ?? ''} réfléchit…`}</div>
      )}

      {b.log[0] && <div className="battle__log">{b.log[0]}</div>}
    </div>
    </>
  )
}

function Bar({ v, max }: { v: number; max: number }) {
  return <span className="battle__bar"><span style={{ width: `${(v / max) * 100}%` }} /></span>
}

/** Nom court pour la frise des tours (« Mouette chapardeuse A » → « Mouette A »). */
const short = (name: string) => {
  const w = name.replace(/^(La |Le |L’)/, '').replace(/^Grand /, '').split(' ')
  const letter = /^[A-Z]$/.test(w[w.length - 1]) && w.length > 1 ? ' ' + w[w.length - 1] : ''
  return w[0] + letter
}
