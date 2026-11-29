import * as THREE from 'three'
import type { Kit } from './kit'

// ——— L'eau vivante : reflets blancs qui scintillent, contour à l'encre le long des berges.
// Calculé dans le shader à partir de la position dans le monde : toutes les surfaces d'eau
// (mare, flaques, rivière, ruisseau de la cascade, mare des voisins) bougent ensemble.
// Chaque surface d'eau écrit 1 dans le stencil : les ondes ne se dessinent que là.

export type Water = ReturnType<typeof createWater>

/** Forme de flaque arrondie et irrégulière (rayon R, étirée de sx × sz, phase ph). */
export const blob = (R: number, sx: number, sz: number, ph: number, n = 72) => {
  const s = new THREE.Shape()
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2
    const r = R * (1 + 0.16 * Math.sin(2 * t + ph) + 0.09 * Math.sin(3 * t + ph * 2) + 0.06 * Math.sin(5 * t + 1))
    const x = Math.cos(t) * r * sx, y = Math.sin(t) * r * sz
    if (i) s.lineTo(x, y)
    else s.moveTo(x, y)
  }
  return new THREE.ShapeGeometry(s)
}

/**
 * Ruban d'eau qui suit une courbe (rivière, ruisseau) : largeur w(k) au point k sur 40,
 * dans le plan du sol une fois tourné de −90° autour de x.
 */
export const ribbon = (path: THREE.CatmullRomCurve3, w: (k: number) => number) => {
  const pts = path.getPoints(40)
  const side = (sgn: number) => pts.map((q, k) => {
    const tan = path.getTangent(k / 40)
    return new THREE.Vector2(q.x - tan.z * w(k) * sgn, -(q.z + tan.x * w(k) * sgn))
  })
  const left = side(1), right = side(-1).reverse()
  const sh = new THREE.Shape()
  sh.moveTo(left[0].x, left[0].y)
  left.concat(right).forEach(v => sh.lineTo(v.x, v.y))
  return new THREE.ShapeGeometry(sh)
}

export function createWater(kit: Kit) {
  const time = { value: 0 }
  const waterMat = (c = 0xdfdbd4) => {
    const mat = new THREE.MeshToonMaterial({ color: c, gradientMap: kit.grad, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp })
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = time
      sh.vertexShader = 'varying vec3 vWaterPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vWaterPos;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
        vec2 p = vWaterPos.xz;
        // reflets blancs qui s'allument et s'éteignent
        float g = sin(p.x * 7.0 + uTime * 1.2) * sin(p.y * 6.0 - uTime * 0.9) * sin(uTime * 0.7 + p.x * 0.8 + p.y * 1.3);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), smoothstep(0.82, 0.95, g) * 0.85);
        #include <dithering_fragment>`)
    }
    return mat
  }
  /** Contour à l'encre le long des berges : un tube fin qui suit le bord de la forme. */
  const shoreline = (geo: THREE.ShapeGeometry, parent: THREE.Object3D) => {
    const pos = geo.attributes.position
    const pts: THREE.Vector3[] = []
    // les premiers sommets d'une ShapeGeometry suivent le contour, dans l'ordre
    const n = (geo.parameters.shapes as THREE.Shape).getPoints().length
    for (let i = 0; i < Math.min(n, pos.count); i++) pts.push(new THREE.Vector3(pos.getX(i), pos.getY(i), 0.004))
    if (pts.length < 4) return
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), pts.length * 2, 0.022, 4, true), kit.black))
  }
  /** Surface d'eau posée à plat (géométrie dans le plan xy, tournée vers le haut). */
  const surface = (geo: THREE.BufferGeometry, y: number, c = 0xdfdbd4) => {
    const m = new THREE.Mesh(geo, waterMat(c))
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    m.receiveShadow = true
    return m
  }
  /** Met à jour l'animation des reflets (t en ms). */
  const update = (t: number) => { time.value = t / 1000 }
  return { waterMat, shoreline, surface, update }
}
