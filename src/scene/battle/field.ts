import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bake } from '../bake'
import { INK, seeded, type Kit } from '../kit'
import { painted } from '../textures'

// ——— La grande arène : une île de sable cernée d'eau, des gradins pleins de loutres, des
// étendards, un portique de bois flotté et un grand soleil. Tout se fond dans le papier au
// loin. `mood` fait tomber la nuit (les appels) : le papier devient encre.

export const SAND_R = 6.6
const PAPER = new THREE.Color(0xf4f1ea)
const NIGHT = new THREE.Color(0x2a2926)

/** Ciel : dégradé de papier, hachures au loin. */
const skyTexture = () => painted(64, 512, x => {
  const g = x.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#cfcac1')
  g.addColorStop(0.3, '#e6e2da')
  g.addColorStop(0.52, '#faf9f6')
  g.addColorStop(1, '#efece5')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 512)
})

/** Étendard : une tête de loutre à l'encre. */
const bannerTexture = (dark: boolean) => painted(128, 256, x => {
  x.fillStyle = dark ? '#2f2e2a' : '#f3f0ea'
  x.fillRect(0, 0, 128, 256)
  const ink = dark ? '#f3f0ea' : '#1b1a18'
  x.strokeStyle = ink
  x.lineWidth = 5
  x.strokeRect(9, 9, 110, 238)
  x.fillStyle = ink
  ;[[38, 84, 13], [90, 84, 13], [64, 112, 38]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill() })
  x.fillStyle = dark ? '#2f2e2a' : '#f3f0ea'
  ;[[50, 106, 5], [78, 106, 5], [56, 126, 9], [72, 126, 9]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill() })
  x.fillStyle = ink
  x.beginPath(); x.ellipse(64, 118, 8, 6, 0, 0, Math.PI * 2); x.fill()
  x.font = '700 30px "Space Mono", monospace'
  x.textAlign = 'center'
  x.fillText('川獺', 64, 205)
}, true)

/** Nuage au pinceau. */
const cloudTexture = () => painted(256, 96, x => {
  x.clearRect(0, 0, 256, 96)
  x.fillStyle = '#ffffff'
  x.strokeStyle = '#8f8a83'
  x.lineWidth = 3
  x.beginPath()
  x.moveTo(14, 74)
  x.bezierCurveTo(10, 50, 50, 46, 64, 52)
  x.bezierCurveTo(74, 18, 130, 14, 144, 42)
  x.bezierCurveTo(176, 22, 214, 40, 208, 58)
  x.bezierCurveTo(240, 54, 250, 70, 240, 76)
  x.closePath()
  x.fill()
  x.stroke()
})

export type Field = ReturnType<typeof createField>

export function createField(kit: Kit, scene: THREE.Scene) {
  const { add, black, tone } = kit
  const fog = new THREE.Fog(PAPER.getHex(), 11, 36)
  scene.fog = fog
  const solid = new THREE.Group() // tout ce qui ne bouge pas, fusionné à la fin
  scene.add(solid)
  const line = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.4, depthWrite: false })
  const flat = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, parent: THREE.Object3D = scene) => {
    const m = new THREE.Mesh(geo, mat)
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    parent.add(m)
    return m
  }
  const r = seeded(99)

  // ——— le ciel, le soleil, les nuages
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 24), skyMat)
  sky.renderOrder = -10
  scene.add(sky)
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(6.2, 64), sunMat)
  sunDisc.position.set(-2, 8.2, -42)
  const sunInk = new THREE.Mesh(new THREE.RingGeometry(6.15, 6.35, 64), new THREE.MeshBasicMaterial({ color: 0x8f8a83, fog: false }))
  sunInk.position.z = 0.05
  sunDisc.add(sunInk)
  scene.add(sunDisc)
  const cloudMat = new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, fog: false, depthWrite: false })
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const s = new THREE.Sprite(cloudMat)
    const k = 5 + r() * 5
    s.scale.set(k, k * 0.375, 1)
    s.position.set(-30 + i * 7.5, 6 + r() * 8, -38 - r() * 8)
    scene.add(s)
    return s
  })

  // ——— l'eau autour de l'île
  const waterMat = new THREE.MeshBasicMaterial({ color: 0xdcd8cf })
  flat(new THREE.CircleGeometry(60, 64), waterMat, -0.42)
  const dashGeo = new THREE.PlaneGeometry(1, 0.035)
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 90)
  const dashAt = Array.from({ length: 90 }, () => {
    const a = r() * Math.PI * 2, d = SAND_R + 0.8 + Math.pow(r(), 1.4) * 14
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, l: 0.3 + r() * 0.9, p: r() * 9 }
  })
  dashes.frustumCulled = false
  scene.add(dashes)
  // les ronds qui s'élargissent autour du rivage
  const rings = [0, 1, 2].map(() => flat(new THREE.RingGeometry(0.985, 1, 96), new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false }), -0.4))

  // ——— le sable : une île ronde, râtissée comme un jardin
  add(new THREE.CylinderGeometry(SAND_R, SAND_R + 0.35, 0.5, 80), tone(0xefeae0), solid, [0, -0.25, 0])
  const marks: THREE.BufferGeometry[] = []
  ;[SAND_R - 0.35, SAND_R - 0.5, 4.6, 4.5, 1.3].forEach(k => marks.push(new THREE.RingGeometry(k - 0.018, k, 90)))
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 1.6 + r() * 4.3
    const g = new THREE.RingGeometry(0.4, 0.415, 18, 1, r() * 6, 1 + r())
    g.translate(Math.cos(a) * d, Math.sin(a) * d, 0)
    marks.push(g)
  }
  // le cercle central : une patte
  ;[[0, -0.15, 0.36], [-0.42, 0.32, 0.15], [-0.15, 0.52, 0.16], [0.15, 0.52, 0.16], [0.42, 0.32, 0.15]].forEach(([x, y, k]) => {
    const g = new THREE.RingGeometry(k - 0.02, k, 28)
    g.translate(x, y, 0)
    marks.push(g)
  })
  const drawn = flat(mergeGeometries(marks), line, 0.012)
  drawn.receiveShadow = false
  // des ombres franches sur le sable, comme dans le reste du jeu
  const shade = new THREE.ShadowMaterial({ color: INK, opacity: 0.3 })
  const catcher = flat(new THREE.CircleGeometry(SAND_R, 64), shade, 0.008)
  catcher.receiveShadow = true
  // galets et herbes au bord
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 2, d = SAND_R - 0.1 - r() * 0.5, s = 0.5 + r() * 0.9
    kit.addPeb(i % 5, kit.stoneTones[i % 3], solid, [Math.cos(a) * d, 0.04 * s, Math.sin(a) * d], [0, r() * 6, 0], [1.4 * s, 0.6 * s, s])
  }
  const blade = new THREE.CylinderGeometry(0.008, 0.024, 0.45, 4).translate(0, 0.22, 0)
  for (let i = 0; i < 16; i++) {
    const a = Math.PI + r() * Math.PI, d = SAND_R - 0.25
    for (let k = 0; k < 4; k++) add(blade, black, solid, [Math.cos(a) * d + (r() - 0.5) * 0.15, 0, Math.sin(a) * d + (r() - 0.5) * 0.15], [(r() - 0.5) * 0.7, 0, (k - 1.5) * 0.3], null, false)
  }
  // des piquets, reliés par une corde
  const posts = 22
  for (let k = 0; k < posts; k++) {
    const a = (k / posts) * Math.PI * 2
    if (Math.sin(a) > 0.5) continue // rien devant la caméra
    add(new THREE.CylinderGeometry(0.07, 0.085, 0.75, 8), tone(0x6b6863), solid, [Math.cos(a) * (SAND_R - 0.12), 0.3, Math.sin(a) * (SAND_R - 0.12)], [0, 0, Math.sin(k * 7) * 0.07])
  }
  const rope = new THREE.Mesh(new THREE.TorusGeometry(SAND_R - 0.12, 0.022, 5, 110, Math.PI * 1.36), black)
  rope.rotation.set(Math.PI / 2, 0, Math.PI * 0.82)
  rope.position.y = 0.55
  solid.add(rope)

  // ——— les gradins, en arc derrière l'arène
  const ARC0 = Math.PI - 1.25, ARC = 2.5
  const R0 = 10.4, STEP = 1.25, RISE = 0.85, TIERS = 4
  const prof: THREE.Vector2[] = [new THREE.Vector2(R0, -0.5)]
  for (let i = 0; i < TIERS; i++) {
    const y = 0.75 + i * RISE
    prof.push(new THREE.Vector2(R0 + i * STEP, y), new THREE.Vector2(R0 + (i + 1) * STEP, y))
  }
  const standGeo = new THREE.LatheGeometry(prof, 56, ARC0, ARC).toNonIndexed()
  standGeo.computeVertexNormals()
  const stand = new THREE.Mesh(standGeo, new THREE.MeshToonMaterial({ color: 0xe0dbd1, gradientMap: kit.grad, side: THREE.DoubleSide }))
  stand.receiveShadow = true
  scene.add(stand)
  for (let i = 0; i < TIERS; i++) {
    ;[0.75 + i * RISE, 0.75 + (i - 1) * RISE + 0.02].forEach((y, k) => {
      if (k && !i) return
      const t = new THREE.Mesh(new THREE.TorusGeometry(R0 + i * STEP, 0.028, 4, 80, ARC), black)
      t.rotation.set(Math.PI / 2, 0, Math.PI / 2 - ARC0 - ARC)
      t.position.y = y
      solid.add(t)
    })
  }

  // ——— le public : des loutres, en deux tons (instances)
  const ball = (rad: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const g = new THREE.SphereGeometry(rad, 12, 9)
    g.scale(sx, sy, sz)
    g.translate(x, y, z)
    return g
  }
  const paint = (g: THREE.BufferGeometry, c: number) => {
    const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.toArray(a, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    return g
  }
  const shapes = [ball(0.34, 0, 0.3, 0, 1, 1.1, 0.8), ball(0.3, 0, 0.82, 0.02), ball(0.075, -0.24, 1.03, 0), ball(0.075, 0.24, 1.03, 0), ball(0.1, -0.06, 0.73, 0.25, 1, 0.8, 0.7), ball(0.1, 0.06, 0.73, 0.25, 1, 0.8, 0.7)]
  const eyes = [ball(0.04, -0.11, 0.87, 0.27), ball(0.04, 0.11, 0.87, 0.27), ball(0.07, 0, 0.79, 0.31, 1.3, 1, 0.7)]
  const body = mergeGeometries([...shapes.map((g, i) => paint(g, i === 0 ? 0x99948c : i === 2 || i === 3 ? 0x75716a : 0xfcf9f2)), ...eyes.map(g => paint(g, INK))])
  const hull = mergeGeometries(shapes.slice(0, 4).map(g => g.clone().deleteAttribute('color')))
  const seats: { x: number; z: number; y: number; a: number; p: number; e: number }[] = []
  for (let i = 0; i < TIERS; i++) {
    const rad = R0 + i * STEP + 0.6, n = 21 + i * 3
    for (let k = 0; k < n; k++) {
      const a = ARC0 + 0.08 + ((k + r() * 0.4) / n) * (ARC - 0.12)
      if (r() < 0.1) continue
      seats.push({ x: Math.sin(a) * rad, z: Math.cos(a) * rad, y: 0.75 + i * RISE, a, p: r() * 6, e: 0.4 + r() })
    }
  }
  const crowdMat = new THREE.MeshToonMaterial({ gradientMap: kit.grad, vertexColors: true })
  const crowdInk = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })
  crowdInk.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.045;') }
  const crowd = new THREE.InstancedMesh(body, crowdMat, seats.length)
  const crowdHull = new THREE.InstancedMesh(hull, crowdInk, seats.length)
  crowd.frustumCulled = crowdHull.frustumCulled = false
  scene.add(crowd, crowdHull)
  const tint = new THREE.Color()
  seats.forEach((_, i) => crowd.setColorAt(i, tint.setScalar(0.78 + ((i * 7) % 5) * 0.055)))

  // ——— les étendards au-dessus des gradins
  const banners: THREE.Mesh[] = []
  const bannerMats = [bannerTexture(true), bannerTexture(false)].map(map => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }))
  for (let i = 0; i < 9; i++) {
    const a = ARC0 + 0.12 + (i / 8) * (ARC - 0.24), rad = R0 + TIERS * STEP + 0.2
    const x = Math.sin(a) * rad, z = Math.cos(a) * rad
    add(new THREE.CylinderGeometry(0.07, 0.09, 8.4, 8), tone(0x4a4843), solid, [x, 3.6, z])
    const geo = new THREE.PlaneGeometry(1.15, 2.5, 1, 8)
    geo.translate(0, -1.25, 0)
    const m = new THREE.Mesh(geo, bannerMats[i % 2])
    m.position.set(x * 0.985, 7.5, z * 0.985)
    m.rotation.y = a + Math.PI
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.09), black)
    m.add(edge)
    scene.add(m)
    banners.push(m)
  }

  // ——— au centre du fond, un portique de bois flotté
  const gate = new THREE.Group()
  gate.position.set(0, -0.3, -(R0 - 1.2))
  solid.add(gate)
  const wood = tone(0x5f5b55)
  ;[-1, 1].forEach(sd => {
    add(new THREE.CylinderGeometry(0.2, 0.27, 5, 14), wood, gate, [sd * 1.9, 2.3, 0], [0, 0, sd * 0.04])
    add(new THREE.CylinderGeometry(0.36, 0.42, 0.5, 14), tone(0x3a3935), gate, [sd * 1.95, 0.1, 0])
  })
  add(new THREE.BoxGeometry(5.8, 0.34, 0.46), wood, gate, [0, 4.75, 0])
  add(new THREE.BoxGeometry(6.3, 0.16, 0.56), tone(0x3a3935), gate, [0, 5.0, 0])
  ;[-1, 1].forEach(sd => add(new THREE.BoxGeometry(0.9, 0.16, 0.56), tone(0x3a3935), gate, [sd * 3.4, 5.1, 0], [0, 0, sd * 0.25]))
  add(new THREE.BoxGeometry(4.6, 0.24, 0.34), wood, gate, [0, 4.05, 0])
  kit.addPeb(1, kit.stoneTones[0], gate, [0, 4.42, 0.1], [Math.PI / 2, 0, 0], [3, 1.4, 2])

  // ——— des falaises au loin, à peine dessinées
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i - 4) * 0.36, rad = 33 + r() * 6
    add(new THREE.ConeGeometry(3 + r() * 3, 5 + r() * 6, 5), tone(0xd6d2ca), solid, [Math.sin(a) * rad, 1, Math.cos(a) * rad], [0, r() * 3, 0])
  }

  // ——— au tout premier plan, des roseaux sombres (cadre de la scène)
  const reeds: THREE.Group[] = []
  ;[-1, 1].forEach(sd => {
    for (let k = 0; k < 7; k++) {
      const g = new THREE.Group()
      const h = 1.3 + r() * 1.1
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, h, 5).translate(0, h / 2, 0), black)
      g.add(stem)
      if (k % 2) g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8).translate(0, h - 0.1, 0), black))
      g.position.set(sd * (4.1 + k * 0.24 + r() * 0.2), -0.5, 6.4 + r() * 0.6)
      g.userData.base = sd * -0.04 + (r() - 0.5) * 0.2
      scene.add(g)
      reeds.push(g)
    }
  })

  // ——— la lumière
  const ambient = new THREE.AmbientLight(0xffffff, 1.2)
  scene.add(ambient)
  const sun = new THREE.DirectionalLight(0xffffff, 1.9)
  sun.position.set(-6, 11, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0006
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 })
  scene.add(sun)
  bake(kit, solid)

  let night = 0, nightGoal = 0, cheer = 0
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  const white = new THREE.Color(0xffffff), water = new THREE.Color(0xdcd8cf), darkWater = new THREE.Color(0x3a3935)
  return {
    sun,
    /** Sur un écran étroit la caméra recule : la brume aussi. */
    recede(far: number) { fog.near = 11 + (far - 1) * 13; fog.far = 36 + (far - 1) * 13 },
    /** La nuit tombe (1) ou le jour revient (0). */
    mood(k: number) { nightGoal = k },
    /** Le public s'enflamme un instant. */
    cheer(k = 1) { cheer = Math.max(cheer, k) },
    tick(t: number, dt: number) {
      if (Math.abs(nightGoal - night) > 0.001) {
        night += (nightGoal - night) * Math.min(1, dt * 4)
        skyMat.color.copy(white).lerp(c.set(0x2a2926), night)
        fog.color.copy(PAPER).lerp(NIGHT, night)
        waterMat.color.copy(water).lerp(darkWater, night)
        ambient.intensity = 1.2 - night * 0.55
        sun.intensity = 1.9 - night * 0.9
        cloudMat.opacity = 1 - night * 0.85
        line.color.set(INK).lerp(white, night)
      }
      cheer = Math.max(0, cheer - dt * 0.5)
      seats.forEach((o, i) => {
        const hop = Math.max(0, Math.sin(t / (cheer > 0.05 ? 120 : 420) + o.p)) * (0.03 + cheer * 0.34 * o.e)
        q.setFromAxisAngle(up, o.a + Math.PI)
        mat.compose(p.set(o.x, o.y + hop, o.z), q, s.setScalar(0.72 + (o.e - 0.4) * 0.24))
        crowd.setMatrixAt(i, mat)
        crowdHull.setMatrixAt(i, mat)
      })
      crowd.instanceMatrix.needsUpdate = crowdHull.instanceMatrix.needsUpdate = true
      q.setFromAxisAngle(p.set(1, 0, 0), -Math.PI / 2)
      dashAt.forEach((d, i) => {
        const k = Math.sin(t / 900 + d.p)
        mat.compose(p.set(d.x + k * 0.25, -0.39, d.z), q, s.set(d.l * (0.6 + 0.4 * k), 1, 1))
        dashes.setMatrixAt(i, mat)
      })
      dashes.instanceMatrix.needsUpdate = true
      rings.forEach((m, i) => {
        const k = (t / 5200 + i / 3) % 1
        m.scale.setScalar(SAND_R + 0.35 + k * 2.4)
        ;(m.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.45
      })
      banners.forEach((m, i) => {
        const pos = (m.geometry as THREE.PlaneGeometry).attributes.position
        for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(t / 420 + pos.getY(k) * 1.6 + i) * 0.12 * -pos.getY(k))
        pos.needsUpdate = true
      })
      clouds.forEach(o => { o.position.x += dt * 0.12; if (o.position.x > 36) o.position.x = -36 })
      reeds.forEach((g, i) => { g.rotation.z = g.userData.base + Math.sin(t / 1100 + i) * 0.035 })
    },
  }
}
