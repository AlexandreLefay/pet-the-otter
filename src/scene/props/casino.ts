import * as THREE from 'three'
import { WHEEL, type TableCard, type Venue } from '../../game/casino'
import { CASINO_AT } from '../layout'
import { lookFor, MOM_LOOK, type OtterRig, type Seated } from '../otter'
import { cardTexture, DICE_UP, diceMaterials, feltTexture, rouletteLayoutTexture, rouletteTexture, signTexture, tatamiTexture } from '../textures'
import type { PropCtx, PropDef } from './types'

// ——— Le casino japonais et ses trois tables : blackjack, roulette, chō-han.
// Les tables s'installent dans le casino (sur leurs emplacements), ou, faute de casino,
// directement sur le plateau. Chaque croupier est une loutre assise qui nous regarde.

/** Emplacement d'une table : dans le casino s'il existe, sinon sur le plateau. */
export const anchorFor = ({ places, scene }: PropCtx, k: string): THREE.Object3D =>
  (places.casino?.userData.anchors as Record<string, THREE.Object3D> | undefined)?.[k] ?? scene

const wp = new THREE.Vector3(), wq = new THREE.Vector3()

export const CASINO: Record<string, PropDef> = {
  casino: {
    cap: 1,
    build({ kit: { add, black, tone }, scene, spread, places }, _i, g) {
      // un casino façon temple japonais : plancher en planches, piliers sombres, cloisons
      // shoji au fond et sur les côtés, façade ouverte, toit à deux pans relevés, lanternes
      const dark = tone(0x4e4a45), plank = tone(0xc9c1b4), paper = tone(0xf6f2ea), roofMat = tone(0x6f6a62)
      const W = 5, D = 3.6
      add(new THREE.BoxGeometry(W + 0.4, 0.3, D + 0.4), tone(0x8f8a83), g, [0, 0.15, 0])
      add(new THREE.BoxGeometry(W, 0.06, D), plank, g, [0, 0.33, 0])
      for (let k = 1; k < 10; k++) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, D), black)
        line.position.set(-W / 2 + (k * W) / 10, 0.365, 0)
        g.add(line)
      }
      // marches devant l'entrée
      ;[0, 1].forEach(k => add(new THREE.BoxGeometry(1.6 - k * 0.3, 0.1, 0.35), plank, g, [0, 0.05 + k * 0.1, D / 2 + 0.55 - k * 0.3]))
      // piliers
      const frontPillars: THREE.Object3D[] = []
      ;[[-W / 2, D / 2], [W / 2, D / 2], [-W / 2, -D / 2], [W / 2, -D / 2], [-0.85, D / 2], [0.85, D / 2]].forEach(([x, z]) => {
        const pillar = add(new THREE.BoxGeometry(0.16, 2.1, 0.16), dark, g, [x, 1.4, z])
        if (z > 0) frontPillars.push(pillar)
      })
      // cloisons shoji : papier clair et quadrillage d'encre (fond et côtés, façade ouverte)
      const shoji = (w: number, x: number, z: number, ry: number) => {
        const panel = new THREE.Group()
        panel.position.set(x, 1.4, z)
        panel.rotation.y = ry
        g.add(panel)
        add(new THREE.BoxGeometry(w, 2.0, 0.05), paper, panel, [0, 0, 0])
        const n = Math.round(w / 0.42)
        for (let k = 1; k < n; k++) {
          const v = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.0, 0.06), dark)
          v.position.x = -w / 2 + (k * w) / n
          panel.add(v)
        }
        ;[-0.5, 0.15, 0.75].forEach(y => { const hz = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, 0.06), dark); hz.position.y = y; panel.add(hz) })
      }
      shoji(W, 0, -D / 2, 0)
      shoji(D, -W / 2, 0, Math.PI / 2)
      shoji(D, W / 2, 0, Math.PI / 2)
      // façade, toit et rideau : masqués quand on entre (le « couvercle »)
      const lid: THREE.Object3D[] = [...frontPillars]
      // poutre et enseigne au-dessus de l'entrée
      lid.push(add(new THREE.BoxGeometry(W + 0.3, 0.18, 0.2), dark, g, [0, 2.5, D / 2]))
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.45), new THREE.MeshBasicMaterial({ map: signTexture() }))
      sign.position.set(0, 2.85, D / 2 + 0.12)
      g.add(sign)
      lid.push(sign)
      // noren : rideau à fentes sous la poutre de l'entrée
      for (let k = 0; k < 4; k++) lid.push(add(new THREE.BoxGeometry(0.36, 0.5, 0.02), tone(0x3a3935), g, [-0.57 + k * 0.38, 2.15, D / 2 + 0.05]))
      // toit à deux pans, coins relevés (forme extrudée sur toute la profondeur)
      const roofShape = new THREE.Shape()
      roofShape.moveTo(-W / 2 - 0.9, 0.0)
      roofShape.quadraticCurveTo(-W / 2 + 0.2, 0.25, 0, 1.25)
      roofShape.quadraticCurveTo(W / 2 - 0.2, 0.25, W / 2 + 0.9, 0.0)
      roofShape.lineTo(W / 2 + 0.75, -0.14)
      roofShape.quadraticCurveTo(W / 2 - 0.25, 0.08, 0, 1.06)
      roofShape.quadraticCurveTo(-W / 2 + 0.25, 0.08, -W / 2 - 0.75, -0.14)
      roofShape.closePath()
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: D + 1.0, bevelEnabled: false })
      roofGeo.translate(0, 0, -(D + 1.0) / 2)
      lid.push(add(roofGeo, roofMat, g, [0, 2.62, 0]))
      lid.push(add(new THREE.BoxGeometry(0.22, 0.16, D + 1.1), dark, g, [0, 3.86, 0]))
      g.userData.lid = lid
      // lanternes en papier suspendues à l'entrée
      ;[-1.6, 1.6].forEach(x => {
        const l = new THREE.Group()
        l.position.set(x, 2.0, D / 2 + 0.2)
        g.add(l)
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.35, 4), black)
        cord.position.y = 0.38
        l.add(cord)
        add(new THREE.SphereGeometry(0.2, 14, 10), paper, l, [0, 0, 0], null, [1, 1.3, 1])
        ;[-0.12, 0.12].forEach(y => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 4, 18), black); r.rotation.x = Math.PI / 2; r.position.y = y; l.add(r) })
        l.userData.sway = x
        places.lanterns.push(l)
      })
      // emplacements des trois jeux (remplis quand on les achète)
      const anchors: Record<string, THREE.Group> = {}
      ;([['blackjack', -1.55, -0.35], ['roulette', 0, -0.55], ['chohan', 1.55, -0.35]] as const).forEach(([k, x, z]) => {
        const a = new THREE.Group()
        a.position.set(x, 0.36, z)
        a.scale.setScalar(0.62)
        g.add(a)
        anchors[k] = a
      })
      g.userData.anchors = anchors
      g.userData.lanterns = places.lanterns.slice() // elles se balancent : à ne pas fusionner
      g.position.set(CASINO_AT[0], 0, CASINO_AT[1])
      g.rotation.y = Math.PI / 4 // façade ouverte tournée vers la caméra
      g.scale.setScalar(0.82)
      spread(g)
      places.casino = g
      return { obj: g, parent: scene, water: false }
    },
  },

  roulette: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, grad, tone, toon, bowMat }, otters, places } = ctx
      // la roulette : une table en bois à rebord, le tapis imprimé (grille des numéros),
      // et la roue dans sa cuvette, avec ses cases, son cône central et sa bille
      const table = new THREE.Group()
      g.add(table)
      const wood = tone(0x5f5b55), darkWood = tone(0x3a3935)
      add(new THREE.BoxGeometry(2.3, 0.12, 1.3), wood, table, [0.05, 0.8, 0.2])
      ;[[-1.0, -0.35], [1.1, -0.35], [-1.0, 0.75], [1.1, 0.75]].forEach(([x, z]) => add(new THREE.BoxGeometry(0.1, 0.75, 0.1), wood, table, [x, 0.38, z]))
      // rebord tout autour
      ;[-0.43, 0.83].forEach(z => add(new THREE.BoxGeometry(2.3, 0.06, 0.07), darkWood, table, [0.05, 0.89, z]))
      ;[-1.13, 1.23].forEach(x => add(new THREE.BoxGeometry(0.07, 0.06, 1.3), darkWood, table, [x, 0.89, 0.2]))
      // tapis imprimé : zéro, grille 3 × 12, mises extérieures
      const layout = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.05), new THREE.MeshToonMaterial({ map: rouletteLayoutTexture(), gradientMap: grad }))
      layout.rotation.x = -Math.PI / 2
      layout.position.set(0.42, 0.865, 0.2)
      layout.receiveShadow = true
      table.add(layout)
      // la cuvette (bois sombre), la piste de la bille, la roue numérotée, le cône et sa croix
      const cx = -0.72, cz = 0.2
      add(new THREE.CylinderGeometry(0.42, 0.36, 0.16, 40), darkWood, table, [cx, 0.92, cz])
      const track = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 6, 48), tone(0xe6e2d9))
      track.rotation.x = Math.PI / 2
      track.position.set(cx, 1.0, cz)
      table.add(track)
      const wheel = new THREE.Group()
      wheel.position.set(cx, 1.0, cz)
      table.add(wheel)
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.03, 37), [toon(0x3a3935), new THREE.MeshBasicMaterial({ map: rouletteTexture() }), toon(0x3a3935)]))
      for (let k = 0; k < 37; k++) {
        const fret = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.06), tone(0xe6e2d9))
        const a = (k / 37) * Math.PI * 2
        fret.position.set(Math.cos(a) * 0.27, 0.025, Math.sin(a) * 0.27)
        fret.rotation.y = -a
        wheel.add(fret)
      }
      add(new THREE.ConeGeometry(0.09, 0.12, 16), tone(0xe6e2d9), wheel, [0, 0.08, 0])
      ;[0, Math.PI / 2].forEach(r => add(new THREE.BoxGeometry(0.24, 0.02, 0.025), tone(0xe6e2d9), wheel, [0, 0.15, 0], [0, r, 0]))
      const ball = add(new THREE.SphereGeometry(0.026, 10, 8), toon(0xffffff), table, [cx + 0.3, 1.03, cz])
      ball.userData.cx = cx
      ball.userData.cz = cz
      // piles de jetons du croupier
      ;[0.95, 1.08].forEach((x, k) => { for (let h = 0; h < 4 + k * 2; h++) add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), k ? tone(0xffffff) : darkWood, table, [x, 0.89 + h * 0.022, -0.25], null, null, h === 0) })
      // le croupier, nœud papillon noir
      const dealer = otters.seatOtter(510, { ...lookFor(510), eyes: 'open', extra: 'none' })
      dealer.holder.position.set(-0.1, 0.3, -0.8)
      dealer.holder.rotation.y = Math.PI / 2
      table.add(dealer.holder)
      ;[-1, 1].forEach(sd => add(new THREE.ConeGeometry(0.06, 0.11, 10), bowMat, dealer.rig.head, [sd * 0.06, -0.3, 0.12], [0, 0, sd * Math.PI / 2]))
      g.userData.wheel = wheel
      g.userData.ball = ball
      g.userData.dealer = dealer.rig
      places.games.roulette = g
      return { obj: g, parent: anchorFor(ctx, 'roulette'), water: false }
    },
    animate({ state, gaze }, pr, t, dt) {
      pr.obj.updateMatrixWorld(true)
      gaze((pr.obj.userData.dealer as OtterRig).head)
      const wheel = pr.obj.userData.wheel as THREE.Object3D, ball = pr.obj.userData.ball as THREE.Object3D
      // la roue tourne doucement ; pendant un lancer elle accélère, la bille tourne en sens
      // inverse, descend vers le centre et se pose sur sa case, puis suit la roue
      let a: number, r = 0.29
      const spin = state.spin
      if (spin) {
        const k = Math.min(1, (t - spin.start) / spin.ms)
        const ease = 1 - Math.pow(1 - k, 3)
        wheel.rotation.y = spin.from + (spin.to - spin.from) * ease
        a = spin.ballTo - wheel.rotation.y + (1 - ease) * Math.PI * 12
        r = 0.29 + (1 - ease) * 0.08
        if (k >= 1) { state.ballRel = spin.ballTo; state.spin = null }
      } else {
        wheel.rotation.y += dt * 0.25
        a = state.ballRel - wheel.rotation.y
      }
      ball.position.set(ball.userData.cx + Math.cos(a) * r, 1.03, ball.userData.cz + Math.sin(a) * r)
    },
  },

  chohan: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, black, grad, inkMat, tone }, otters, places } = ctx
      // le chō-han : un tatami à bordure noire, une toile blanche tendue, le croupier à genoux
      // derrière, un gobelet en bambou tressé, deux dés, et deux coussins pour les joueurs
      const table = new THREE.Group()
      g.add(table)
      const tatami = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 1.7), new THREE.MeshToonMaterial({ map: tatamiTexture(), gradientMap: grad }))
      tatami.position.set(0, 0.035, 0.2)
      tatami.receiveShadow = true
      table.add(tatami)
      add(new THREE.BoxGeometry(1.3, 0.025, 0.75), tone(0xffffff), table, [0, 0.085, 0.3])
      // une petite estrade basse pour les dés
      add(new THREE.BoxGeometry(0.5, 0.12, 0.4), tone(0x5f5b55), table, [0, 0.16, 0.3])
      const dice = [0, 1].map(k => {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), diceMaterials())
        d.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), inkMat))
        d.position.set(-0.07 + k * 0.14, 0.275, 0.3)
        table.add(d)
        return d
      })
      // gobelet en bambou tressé : un cylindre clair et des anneaux d'encre
      const cup = new THREE.Group()
      cup.position.set(0, 0.36, 0.3)
      table.add(cup)
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.24, 18, 1, true), new THREE.MeshToonMaterial({ color: 0xd9cfb9, gradientMap: grad, side: THREE.DoubleSide }))
      bowl.add(new THREE.Mesh(bowl.geometry, inkMat))
      cup.add(bowl)
      add(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 18), tone(0xd9cfb9), cup, [0, 0.12, 0])
      ;[-0.06, 0.04].forEach(y => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.007, 4, 24), black); r.rotation.x = Math.PI / 2; r.position.y = y; cup.add(r) })
      // coussins (zabuton) pour les joueurs
      ;[-0.6, 0.6].forEach(x => add(new THREE.BoxGeometry(0.45, 0.07, 0.45), tone(0x8f8a83), table, [x, 0.1, 0.95]))
      const dealer = otters.seatOtter(520, { ...lookFor(520), eyes: 'closed', extra: 'none' })
      dealer.holder.position.set(0, -0.15, -0.35)
      dealer.holder.rotation.y = Math.PI / 2
      table.add(dealer.holder)
      // le croupier porte un bandeau blanc sur le front
      add(new THREE.TorusGeometry(0.3, 0.03, 6, 20), tone(0xffffff), dealer.rig.head, [0, 0.17, 0], [Math.PI / 2 - 0.3, 0, 0])
      g.userData.dice = dice
      g.userData.cup = cup
      g.userData.dealer = dealer.rig
      places.games.chohan = g
      return { obj: g, parent: anchorFor(ctx, 'chohan'), water: false }
    },
    animate({ state: { roll }, gaze }, pr, t) {
      pr.obj.updateMatrixWorld(true)
      gaze((pr.obj.userData.dealer as OtterRig).head)
      // le gobelet est secoué, puis soulevé pour montrer les dés
      const cup = pr.obj.userData.cup as THREE.Object3D
      const k = roll ? Math.min(1, (t - roll.start) / 1800) : 1
      const shaking = roll && k < 0.6
      cup.position.y = 0.36 + (k >= 0.6 && roll ? Math.min(1, (k - 0.6) / 0.2) * 0.4 : 0)
      cup.position.x = shaking ? Math.sin(t / 30) * 0.04 : 0
      cup.rotation.z = shaking ? Math.sin(t / 45) * 0.15 : 0
    },
  },

  blackjack: {
    cap: 1,
    build(ctx, _i, g) {
      const { kit: { add, black, grad, tone, toon, bowMat }, otters, places } = ctx
      // une table de blackjack en demi-lune, un croupier loutre derrière, un tabouret devant
      const wood = tone(0x5f5b55), card = tone(0xffffff), leather = tone(0x3a3935)
      const table = new THREE.Group()
      g.add(table)
      add(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 48, 1, false, -Math.PI / 2, Math.PI), wood, table, [0, 0.78, 0])
      // le tapis imprimé : arcs, cases de mise, « blackjack paie 3 pour 2 »
      const feltTop = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.06, 48, 1, false, -Math.PI / 2, Math.PI), [toon(0xa39e95), new THREE.MeshToonMaterial({ map: feltTexture(), gradientMap: grad }), toon(0xa39e95)])
      feltTop.position.set(0, 0.86, 0.02)
      feltTop.receiveShadow = true
      table.add(feltTop)
      // boudin de cuir sur le bord arrondi (l'arc passe par +z : côté joueuse)
      add(new THREE.TorusGeometry(1.18, 0.075, 8, 48, Math.PI), leather, table, [0, 0.88, 0], [Math.PI / 2, 0, 0])
      ;[-0.75, 0.75].forEach(x => add(new THREE.CylinderGeometry(0.06, 0.08, 0.78, 8), wood, table, [x, 0.39, 0.3]))
      add(new THREE.CylinderGeometry(0.06, 0.08, 0.78, 8), wood, table, [0, 0.39, 0.9])
      // côté croupier : râtelier de jetons et sabot de cartes
      ;[-0.62, -0.46, -0.3].forEach((x, k) => {
        for (let h = 0; h < 4 + k; h++) add(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 14), k % 2 ? card : leather, table, [x, 0.91 + h * 0.028, 0.08], null, null, h === 0)
      })
      add(new THREE.BoxGeometry(0.24, 0.13, 0.32), wood, table, [0.62, 0.96, 0.12], [0, -0.3, 0])
      add(new THREE.BoxGeometry(0.16, 0.012, 0.22), card, table, [0.6, 1.035, 0.12], [0, -0.3, 0])
      // les cartes de la main en cours, posées sur le tapis (cf. setCards)
      const cardsGroup = new THREE.Group()
      table.add(cardsGroup)
      g.userData.cards = cardsGroup
      // un tabouret (croupier et joueuse)
      const stool = (parent: THREE.Object3D, x: number, z: number) => {
        add(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18), wood, parent, [x, 0.52, z])
        add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), black, parent, [x, 0.25, z], null, null, false)
      }
      // le croupier : une loutre assise derrière la table, nœud papillon noir et visière
      const dealer = otters.seatOtter(500, { ...lookFor(500), eyes: 'open', extra: 'none' })
      dealer.holder.position.set(0, 0.3, -0.62)
      dealer.holder.rotation.y = Math.PI / 2 // le ventre (−x) tourné vers la table (+z)
      stool(table, 0, -0.62)
      table.add(dealer.holder)
      ;[-1, 1].forEach(sd => add(new THREE.ConeGeometry(0.06, 0.11, 10), bowMat, dealer.rig.head, [sd * 0.06, -0.3, 0.12], [0, 0, sd * Math.PI / 2]))
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), tone(0xe6e2d9), dealer.rig.head, [0, 0.28, 0.08], [0.35, 0, 0])
      // la joueuse : la mère (même apparence), qui arrive de la mare quand on s'assoit,
      // sur le côté de la table (de profil), le ventre tourné vers la table (+x)
      const player = otters.seatOtter(7, MOM_LOOK)
      player.holder.visible = false
      player.holder.rotation.y = Math.PI
      table.add(player.holder)
      const playerStool = new THREE.Group()
      playerStool.position.set(-1.55, 0, 0.45)
      table.add(playerStool)
      stool(playerStool, 0, 0)
      g.userData.dealer = dealer.rig
      g.userData.player = player
      places.games.blackjack = g
      return { obj: g, parent: anchorFor(ctx, 'blackjack'), water: false }
    },
    animate({ state, gaze }, pr, t) {
      const dealer = pr.obj.userData.dealer as OtterRig
      const player = pr.obj.userData.player as Seated
      dealer.root.position.y = 1.05 + Math.sin(t / 900) * 0.02
      pr.obj.updateMatrixWorld(true)
      gaze(dealer.head)
      // la joueuse vient s'asseoir : elle part du bord de la mare, saute jusqu'au tabouret
      const atTable = state.venue === 'blackjack'
      player.holder.visible = atTable
      if (atTable) {
        const k = Math.min(1, Math.max(0, (t - state.seatStart) / 1400))
        const p = wp.set(-0.6, 0, 3.6).lerp(wq.set(-1.55, 0.3, 0.45), k)
        player.holder.position.set(p.x, p.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.35 * (1 - k), p.z)
        gaze(player.rig.head)
      }
    },
  },
}

// ——— Ce que les panneaux de jeu demandent à la scène

/** Le lieu à cadrer pour `v` (point du sol et zoom), ou null s'il n'existe pas (pas encore acheté). */
export function venueFocus(ctx: PropCtx, v: Venue, yaw: number): { pt: THREE.Vector3; zoom: number; lift?: number; elevation?: number } | null {
  if (v === 'none') return null
  if (v === 'arene') {
    if (!ctx.places.arena) return null
    // l'arène se cadre dans le haut de l'écran (le panneau de combat occupe le bas), vue de plus
    // bas que le plateau, comme une scène de théâtre
    ctx.places.arena.updateWorldMatrix(true, false) // tout juste construite : pas encore dessinée
    return { pt: ctx.places.arena.getWorldPosition(new THREE.Vector3()), zoom: 4.9, lift: 0.17, elevation: 17 }
  }
  if (v === 'avion') return null // le vol a sa propre caméra
  const target = v === 'casino' ? ctx.places.casino : ctx.places.games[v]
  if (!target) return null
  // dans le casino, on vise le centre de la salle (la roulette), pas le bâtiment entier ;
  // à une table, le lieu se cadre dans le haut de l'écran (le panneau occupe le bas)
  const spot = v === 'casino' ? anchorFor(ctx, 'roulette') : target
  spot.updateWorldMatrix(true, false)
  const pt = spot.getWorldPosition(new THREE.Vector3())
  const ahead = v === 'casino' ? 0.1 : -0.95
  pt.x += Math.sin(yaw) * ahead
  pt.z += Math.cos(yaw) * ahead
  return { pt, zoom: v === 'casino' ? 3.4 : 1.75 }
}

/** Lance la roulette : la bille s'arrête sur `n` au bout de `ms`. */
export function spinRoulette({ places, state }: PropCtx, n: number, ms: number) {
  const o = places.games.roulette
  if (!o) return
  const from = (o.userData.wheel as THREE.Object3D).rotation.y
  // position de la case `n` sur la roue (angle dans le repère de la roue)
  const ballTo = (WHEEL.indexOf(n) + 0.5) * ((Math.PI * 2) / 37)
  state.spin = { start: performance.now(), ms, from, to: from + Math.PI * 6 + Math.random() * Math.PI, ballTo }
}

/** Lance les dés du chō-han et montre `a` et `b`. */
export function rollDice({ places, state }: PropCtx, a: number, b: number) {
  const o = places.games.chohan
  if (!o) return
  ;(o.userData.dice as THREE.Object3D[]).forEach((d, i) => {
    const [rx, ry, rz] = DICE_UP[i ? b : a]
    d.rotation.set(rx, ry + (Math.random() - 0.5) * 0.8, rz)
  })
  state.roll = { start: performance.now() }
}

const cardGeo = new THREE.PlaneGeometry(0.18, 0.25)
/** Pose sur le tapis de blackjack les cartes de la main en cours. */
export function layCards({ places }: PropCtx, dealerCards: TableCard[], playerCards: TableCard[]) {
  const grp = places.games.blackjack?.userData.cards as THREE.Group | undefined
  if (!grp) return
  grp.children.slice().forEach(c => grp.remove(c))
  const lay = (list: TableCard[], z: number) => list.forEach((c, i) => {
    const m = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: cardTexture(c) }))
    m.rotation.set(-Math.PI / 2, 0, 0)
    m.position.set((i - (list.length - 1) / 2) * 0.2, 0.895 + i * 0.002, z + (i % 2) * 0.02)
    m.rotateZ((i - (list.length - 1) / 2) * 0.06)
    grp.add(m)
  })
  lay(dealerCards, 0.32)
  lay(playerCards, 0.78)
}

/** Dans le casino, le toit et la façade s'effacent : on voit les croupiers et les tables. */
export function updateCasino({ places, state }: PropCtx, focusK: number, t: number) {
  const open = state.venue !== 'none' && focusK >= 0.15
  ;(places.casino?.userData.lid as THREE.Object3D[] | undefined)?.forEach(o => { o.visible = !open })
  places.lanterns.forEach(l => {
    l.visible = !open
    l.rotation.z = Math.sin(t / 1100 + l.userData.sway) * 0.06
  })
}
