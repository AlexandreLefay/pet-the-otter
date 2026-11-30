import * as THREE from 'three'
import type { Sea } from './sea'

// ——— La tornade de l'arrivée, façon dessin animé : un entonnoir lisse qui se tord, peint en bandes
// de vent qui montent en spirale, des coups de pinceau blancs qui tournent autour, et de l'écume au
// pied. Tout est calculé dans la carte graphique : cinq appels de dessin.

export const HEIGHT = 8.6
/** Rayon à la hauteur `y` : fine en bas, elle s'évase comme une trompette. */
export const funnelRadius = (y: number) => 0.2 + 0.05 * y + 0.0036 * y * y * y + 0.26 * Math.exp(-y * 2.4)
/** De combien elle se tord à la hauteur `y` (t en ms). */
export const swayAt = (y: number, t: number) => Math.sin(t / 330 - y * 0.55) * 0.075 * y

const COMMON = `
  uniform float time, glow;
  const float H = ${HEIGHT.toFixed(2)};
  float radiusAt(float y) { return 0.2 + 0.05 * y + 0.0036 * y * y * y + 0.26 * exp(-y * 2.4); }
  // bruit qui se referme tous les "per" en x : pas de couture sur l'entonnoir
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float pnoise(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float x0 = mod(i.x, per), x1 = mod(i.x + 1.0, per);
    return mix(mix(hash(vec2(x0, i.y)), hash(vec2(x1, i.y)), f.x), mix(hash(vec2(x0, i.y + 1.0)), hash(vec2(x1, i.y + 1.0)), f.x), f.y);
  }
`
/** `grow` : épaisseur ajoutée (contour), `fat` : rayon multiplié (couche de vent). */
const VERTEX = `
  ${COMMON}
  uniform float grow, fat;
  varying vec2 at; varying float facing;
  void main() {
    float a = uv.x * 6.28318, y = uv.y * H;
    vec3 n = normalize(vec3(cos(a), -(radiusAt(y + 0.05) - radiusAt(y)) / 0.05, sin(a)));
    // la paroi ondule un peu
    float r = radiusAt(y) * fat * (1.0 + 0.045 * sin(a * 3.0 + y * 2.1 - time * 7.0));
    vec3 p = vec3(cos(a) * r, y, sin(a) * r) + n * grow;
    p.x += sin(time * 3.0303 - y * 0.55) * 0.075 * y;
    p.z += cos(time * 2.44 - y * 0.5) * 0.04 * y;
    vec4 w = modelViewMatrix * vec4(p, 1.0);
    facing = dot(normalize(normalMatrix * n), normalize(-w.xyz));
    at = vec2(uv.x, y);
    gl_Position = projectionMatrix * w;
  }`

/** Les teintes (lumière linéaire). */
const TONES = `
  const vec3 ink = vec3(0.0113, 0.0103, 0.0091), dark = vec3(0.062, 0.058, 0.052), mid = vec3(0.155, 0.146, 0.132), lite = vec3(0.34, 0.325, 0.30), white = vec3(0.90, 0.875, 0.83);
`

export function makeTornado(scene: THREE.Object3D, sea: Sea) {
  const shared = { time: sea.uniforms.time, glow: sea.uniforms.glow }
  const root = new THREE.Group()
  root.visible = false
  scene.add(root)
  const shape = new THREE.PlaneGeometry(1, 1, 72, 90)
  const put = (geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial, order: number) => {
    const m = new THREE.Mesh(geo, mat)
    m.frustumCulled = false
    m.renderOrder = order
    root.add(m)
    return m
  }
  const skin = (o: { grow: number; fat: number; side: THREE.Side; fragment: string; depthWrite?: boolean }) => new THREE.ShaderMaterial({
    uniforms: { ...shared, grow: { value: o.grow }, fat: { value: o.fat } }, vertexShader: VERTEX, side: o.side, depthWrite: o.depthWrite ?? true,
    fragmentShader: `${COMMON}${TONES}\nvarying vec2 at; varying float facing;\nvoid main() {\n${o.fragment}\n#include <colorspace_fragment>\n}`,
  })

  // le liseré clair, puis l'encre : la même forme, un peu plus grosse
  // (la paroi est tournée vers l'intérieur : la face cachée est « avant »)
  put(shape, skin({ grow: 0.085, fat: 1, side: THREE.FrontSide, depthWrite: false, fragment: 'gl_FragColor = vec4(0.62, 0.59, 0.54, 1.0);' }), -1)
  put(shape, skin({ grow: 0.05, fat: 1, side: THREE.FrontSide, fragment: 'gl_FragColor = vec4(ink, 1.0);' }), 0)

  // le corps : des bandes en spirale, qui montent en tournant
  put(shape, skin({ grow: 0, fat: 1, side: THREE.BackSide, fragment: `
    float a = at.x, y = at.y;
    float wob = pnoise(vec2(a * 6.0 + time * 5.0, y * 1.1 - time * 0.7), 6.0) - 0.5;
    // serrées en bas, larges en haut
    float lane = 3.1 * log(y + 0.55) - 2.0 * a - time * 1.7 + wob * 0.34;
    float s = abs(fract(lane) - 0.5) * 2.0;
    float broken = pnoise(vec2(a * 4.0 + time * 4.2, y * 0.7 + floor(lane) * 3.7), 4.0);
    vec3 c = mid;
    c = mix(c, dark, step(0.60 + 0.16 * (broken - 0.5), s));
    c = mix(c, lite, step(s, 0.34 * smoothstep(0.30, 0.75, broken)));
    c = mix(c, white, step(s, 0.15 * smoothstep(0.50, 0.86, broken)));
    // une fine ligne d'encre, de temps en temps, entre deux bandes
    c = mix(c, ink, step(0.955, s) * step(0.55, broken));
    // le volume : les bords tournent dans l'ombre
    float turn = abs(facing);
    c = mix(c, c * 0.52, 1.0 - smoothstep(0.30, 0.34, turn));
    c = mix(c, c * 0.5, 1.0 - smoothstep(0.13, 0.15, turn));
    c += glow * 0.28;
    gl_FragColor = vec4(c, 1.0);` }), 1)

  // le vent autour : des coups de pinceau blancs, effilés, bordés d'encre, devant et derrière
  put(shape, skin({ grow: 0.02, fat: 1.3, side: THREE.DoubleSide, fragment: `
    float a = at.x, y = at.y;
    float wob = pnoise(vec2(a * 5.0 + time * 2.2, y * 0.8), 5.0) - 0.5;
    float lane = 1.25 * y - a - time * 0.85 + wob * 0.22;
    float id = floor(lane), s = abs(fract(lane) - 0.5) * 2.0;
    // chaque tour porte un trait, plus ou moins long, qui file
    float run = fract(a + time * (0.9 + 0.25 * hash(vec2(id, 3.0))) + hash(vec2(id, 1.0)));
    float len = 0.30 + 0.42 * hash(vec2(id, 7.0));
    float q = run / len;
    float w = q < 1.0 ? 0.17 * sin(q * 3.14159) * smoothstep(0.0, 0.25, q) : 0.0;
    w *= smoothstep(0.25, 0.9, y) * smoothstep(H, H - 1.2, y) * mix(1.5, 0.85, y / H);
    float edge = 0.075 * mix(1.6, 0.7, y / H);
    if (w < 0.012 || s > w + edge * smoothstep(0.0, 0.08, w)) discard;
    vec3 c = s < w ? white : ink;
    gl_FragColor = vec4(c, 1.0);` }), 2)

  // au pied, l'eau qui tourne : des bras d'écume sur la mer
  const pool = new THREE.ShaderMaterial({
    uniforms: { ...shared }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${COMMON}${TONES}
      varying vec2 p;
      void main() {
        float r = length(p), a = atan(p.y, p.x) / 6.28318 + 0.5;
        if (r > 2.5) discard;
        float wob = pnoise(vec2(a * 9.0 + time * 1.5, r * 2.0), 9.0) - 0.5;
        float arm = fract(a * 4.0 + log(r + 0.12) * 0.95 + time * 1.1 + wob * 0.16);
        float w = 0.40 * smoothstep(2.5, 0.5, r);
        float d = abs(arm - 0.5);
        float soft = fwidth(arm) + 0.002;
        float white1 = 1.0 - smoothstep(w * 0.5 - soft, w * 0.5, d);
        float line = 1.0 - smoothstep(w * 0.5 + 0.035, w * 0.5 + 0.035 + soft, d);
        // le bouillon, tout contre l'entonnoir, en festons
        float boil = step(r, 0.62 + 0.11 * abs(sin(a * 28.0 + time * 6.0)) + 0.05 * wob);
        float rim = step(r, 0.70 + 0.11 * abs(sin(a * 28.0 + time * 6.0)) + 0.05 * wob);
        float k = max(line, rim);
        if (k < 0.5) discard;
        vec3 c = mix(ink, white, max(white1 * (1.0 - rim), boil));
        gl_FragColor = vec4(c + glow * 0.1, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const disc = new THREE.PlaneGeometry(5, 5)
  disc.rotateX(-Math.PI / 2)
  put(disc, pool, -2).position.y = 0.06

  return {
    root,
    /** la pose ; `k` : de 0 (rien) à 1 (toute sa largeur) */
    put(x: number, z: number, k: number) {
      root.visible = k > 0.01
      root.position.set(x, sea.height(x, z) * 0.5, z)
      root.scale.set(k, 1, k)
    },
  }
}
