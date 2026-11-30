import * as THREE from 'three'
import { seeded } from '../kit'
import { SEA_GLSL, type Sea } from './sea'

// ——— La pluie : de fins traits droits, et leurs ronds sur l'eau. Tout bouge dans la carte graphique
// (une horloge, rien d'autre à envoyer) : deux appels de dessin.

const DROPS = 150, RINGS = 80

export function makeRain(scene: THREE.Object3D, sea: Sea) {
  const r = seeded(19)
  const shared = { time: sea.uniforms.time, swell: sea.uniforms.swell, front: { value: 2.4 } }
  const inst = (base: THREE.BufferGeometry, n: number, fill: () => number[]) => {
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    const a = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) a.set(fill(), i * 4)
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4))
    g.instanceCount = 0
    return g
  }
  const mat = (color: number, vertex: string, fragment: string) => new THREE.ShaderMaterial({
    uniforms: { ...shared, color: { value: new THREE.Color(color) } }, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
  })

  // les traits : x, z, départ, vitesse
  const drops = inst(new THREE.BoxGeometry(0.009, 0.3, 0.009), DROPS, () => [(r() - 0.5) * 15, 4 - r() * 15, r() * 9, 5 + r() * 2.5])
  const fall = new THREE.Mesh(drops, mat(0xa9a49b, `
    uniform float time, front; attribute vec4 seed; varying float k;
    void main() {
      float y = 9.0 - mod(seed.z + time * seed.w, 9.0);
      k = seed.y > front ? 0.0 : 0.5;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(seed.x, y, seed.y), 1.0);
    }`, `
    uniform vec3 color; varying float k;
    void main() {
      if (k < 0.01) discard;
      gl_FragColor = vec4(color, k);
      #include <colorspace_fragment>
    }`))

  // les ronds : chacun renaît ailleurs à chaque tour
  const ring = new THREE.RingGeometry(0.86, 1, 22)
  ring.rotateX(-Math.PI / 2)
  const rings = inst(ring, RINGS, () => [r() * 40, r() * 40, r(), 0.9 + r() * 0.5])
  const splash = new THREE.Mesh(rings, mat(0xcfcac1, `
    ${SEA_GLSL}
    attribute vec4 seed; varying float k;
    float hash(float n) { return fract(sin(n) * 43758.5453); }
    void main() {
      float c = time * seed.w + seed.z, n = floor(c), q = fract(c);
      vec3 at = vec3((hash(n + seed.x) - 0.5) * 14.0, 0.014, 4.0 - hash(n * 1.7 + seed.y) * 13.0);
      at.y += seaHeight(at.xz);
      k = 1.0 - q;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (0.04 + q * 0.24) + at, 1.0);
    }`, `
    uniform vec3 color; varying float k;
    void main() {
      gl_FragColor = vec4(color, k);
      #include <colorspace_fragment>
    }`))
  ;[fall, splash].forEach(m => {
    m.frustumCulled = false
    scene.add(m)
  })
  return {
    /** rien ne tombe plus près que ça (gros plans : pas de goutte devant l'objectif) */
    set front(z: number) { shared.front.value = z },
    /** force, de 0 à 1 */
    force(k: number) {
      drops.instanceCount = Math.round(DROPS * k)
      rings.instanceCount = Math.round(RINGS * k)
      fall.visible = splash.visible = k > 0
    },
  }
}
