import * as THREE from 'three'

// ——— La mer de l'arrivée : une seule surface qui ondule (déformée dans la carte graphique), peinte en
// aplats : creux sombre, flanc gris, flanc éclairé, lèvre d'écume en festons bordée d'encre, et de
// petits croissants clairs. La même houle est calculée ici, pour que les loutres la suivent.

/** Les trains de vagues : direction (x, z), vitesse, part de la hauteur, puis leur enveloppe :
 * direction (x, z), vitesse et phase d'une onde lente qui grossit ou aplatit le train par endroits
 * (des séries de grosses vagues, des creux plus calmes : jamais deux vagues pareilles). Ils viennent vers nous. */
const TRAINS: [number, number, number, number, number, number, number, number][] = [
  [0.13, 0.62, 1.25, 0.52, 0.071, 0.043, 0.23, 0],
  [-0.42, 0.86, 1.55, 0.25, -0.052, 0.088, 0.31, 2.1],
  [0.95, 0.7, 2.1, 0.13, 0.11, -0.06, 0.17, 4.4],
  [0.31, 1.24, 2.4, 0.1, -0.09, -0.12, 0.41, 1.3],
]
const far = (z: number) => { const k = Math.max(0, Math.min(1, (-z - 2) / 13)); return 0.34 + 1.2 * k * k * (3 - 2 * k) }
/** En pleine tempête, la houle se creuse plus vite que la force (même formule que le shader). */
const amp = (s: number) => { const k = Math.max(0, Math.min(1, (s - 0.55) / 0.45)); return s * (1 + 0.75 * k * k * (3 - 2 * k)) }
/** Hauteur de l'eau (même formule que le shader). */
const heightAt = (x: number, z: number, t: number, swell: number) => TRAINS.reduce((h, [kx, kz, v, a, ex, ez, ev, ph]) => {
  const s = Math.sin(kx * x + kz * z - v * t) * 0.5 + 0.5
  const env = 0.35 + 0.65 * (Math.sin(ex * x + ez * z - ev * t + ph) * 0.5 + 0.5) * (1.3 - 0.3 * Math.sin(ex * 2.3 * z - ez * 1.7 * x + ph * 1.9))
  return h + a * env * (Math.pow(s, 1.8) * 2 - 0.9)
}, 0) * far(z) * amp(swell)

const f = (n: number) => n.toFixed(4)
export const SEA_GLSL = `
  uniform float time, swell;
  float train(vec2 p, vec2 k, float v) { float s = sin(dot(p, k) - v * time) * 0.5 + 0.5; return pow(s, 1.8) * 2.0 - 0.9; }
  float trainEnv(vec2 p, vec2 e, float v, float ph) { return 0.35 + 0.65 * (sin(dot(p, e) - v * time + ph) * 0.5 + 0.5) * (1.3 - 0.3 * sin(e.x * 2.3 * p.y - e.y * 1.7 * p.x + ph * 1.9)); }
  float seaFar(float z) { return 0.34 + 1.2 * smoothstep(2.0, 15.0, -z); }
  float seaShape(vec2 p) { return ${TRAINS.map(([x, z, v, a, ex, ez, ev, ph]) => `${f(a)} * trainEnv(p, vec2(${f(ex)}, ${f(ez)}), ${f(ev)}, ${f(ph)}) * train(p, vec2(${f(x)}, ${f(z)}), ${f(v)})`).join(' + ')}; }
  float seaAmp(float s) { return s * (1.0 + 0.75 * smoothstep(0.55, 1.0, s)); }
  float seaHeight(vec2 p) { return seaShape(p) * seaFar(p.y) * seaAmp(swell); }
`

export function makeSea(scene: THREE.Object3D) {
  const uniforms = {
    time: { value: 0 }, swell: { value: 0.3 },
    /** éclat d'un éclair, de 0 à 1 */
    glow: { value: 0 },
    /** les deux loutres (x, z) : l'eau fait un liseré autour d'elles ; loin = pas de liseré */
    bodies: { value: [new THREE.Vector2(0, 99), new THREE.Vector2(0, 99)] },
  }
  // plus serrée près de nous
  const geo = new THREE.PlaneGeometry(2, 1, 130, 150)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = 0.5 - pos.getZ(i) // 0 près, 1 au loin
    const z = 10 - 84 * Math.pow(u, 1.9)
    pos.setXYZ(i, pos.getX(i) * (11 + (10 - z) * 0.95), 0, z)
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      ${SEA_GLSL}
      varying vec3 at; varying float shape;
      void main() {
        shape = seaShape(position.xz);
        at = vec3(position.x, seaHeight(position.xz), position.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      ${SEA_GLSL}
      uniform float glow; uniform vec2 bodies[2];
      varying vec3 at; varying float shape;
      vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
        return mix(mix(hash2(i).x, hash2(i + vec2(1, 0)).x, q.x), mix(hash2(i + vec2(0, 1)).x, hash2(i + vec2(1, 1)).x, q.x), q.y);
      }
      // des vaguelettes : de petits croissants clairs, un par case, qui naissent, s'ouvrent et s'effacent
      float crescents(vec2 p) {
        vec2 i = floor(p), q = fract(p); float v = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 o = vec2(float(x), float(y)), c = i + o, h = hash2(c);
          float turn = time * 0.24 + h.x * 7.0, life = fract(turn);
          vec2 at = hash2(c + floor(turn) * 3.7);
          if (at.x < 0.45) continue;
          vec2 d = q - o - vec2(0.2 + 0.6 * h.y, 0.2 + 0.6 * at.y);
          float open = smoothstep(0.0, 0.35, life) * (1.0 - smoothstep(0.65, 1.0, life));
          float w = (0.24 + 0.22 * h.x) * (0.4 + 0.6 * open);
          float u = d.x / w;
          if (abs(u) > 1.0) continue;
          // un arc, effilé aux deux bouts ; parfois un second, plus petit, dessous
          float thick = 0.032 * (1.0 - u * u) * open;
          float bend = d.y - 0.16 * u * u;
          v = max(v, 1.0 - smoothstep(thick, thick + fwidth(p.y) + 0.004, abs(bend)));
          if (h.y > 0.5 && abs(u) < 0.6) v = max(v, 1.0 - smoothstep(thick * 0.5, thick * 0.5 + fwidth(p.y) + 0.004, abs(d.y - 0.13 - 0.3 * u * u)));
          v *= step(0.001, thick);
        }
        return v;
      }
      float line(float d, float w) { float e = fwidth(d) + 0.0005; return 1.0 - smoothstep(w, w + e, abs(d)); }
      float body(vec2 p, vec2 c) { vec2 q = p - c; q.y -= clamp(q.y, -0.95, 1.0); return length(q) - 0.46; }
      void main() {
        vec2 p = at.xz;
        float away = length(at - cameraPosition);
        // le flanc tourné vers nous est clair, le dos sombre
        float e = 0.12;
        float slope = (seaHeight(p + vec2(0.0, e)) - seaHeight(p - vec2(0.0, e))) / (2.0 * e);
        float lit = -slope * 1.2 + 0.1 * shape + (noise(p * vec2(0.5, 1.3)) - 0.5) * 0.12 * swell;
        vec3 deep = vec3(0.025, 0.0235, 0.021), mid = vec3(0.038, 0.036, 0.0325), high = vec3(0.068, 0.0645, 0.058);
        vec3 c = mix(deep, mid, smoothstep(-0.07, -0.05, lit));
        c = mix(c, high, smoothstep(0.17, 0.19, lit) * smoothstep(0.25, 0.6, swell));
        // les vaguelettes, emportées par la houle
        float near = 1.0 - smoothstep(14.0, 26.0, away);
        float l = crescents(vec2(p.x * 0.62, p.y * 0.85 - time * 0.3)) * near;
        c = mix(c, vec3(0.40), l);
        // les crêtes : une lèvre d'écume en festons, bordée d'encre, quand la mer se lève
        float fest = abs(sin(p.x * 1.5 + noise(p * 0.8) * 5.0)) * 0.22 + abs(sin(p.x * 3.7 + 1.0)) * 0.07;
        float top = shape - 0.1 * noise(p * vec2(0.7, 2.0)) + (slope < 0.0 ? fest * 0.9 : fest * 0.25) - mix(1.5, 0.82, smoothstep(0.4, 1.0, swell)) - 0.35 * smoothstep(0.62, 0.3, noise(p * 0.16 + 7.0));
        // (pas de grande plaque d'écume juste devant l'objectif)
        top -= 0.9 * (1.0 - smoothstep(2.4, 4.6, away));
        float soft = fwidth(top) + 0.002;
        float foam = smoothstep(0.0, soft, top);
        float rim = smoothstep(-0.055, -0.055 + soft, top) * (1.0 - foam);
        c = mix(c, vec3(0.010), rim * (1.0 - smoothstep(16.0, 34.0, away)));
        c = mix(c, vec3(0.66), foam);
        // un second trait, sous la lèvre
        float under = line(top + 0.17, 0.016) * step(slope, 0.0) * smoothstep(0.5, 0.8, swell) * near;
        c = mix(c, vec3(0.3), under);
        // l'eau qui borde les loutres
        for (int i = 0; i < 2; i++) {
          float d = body(p, bodies[i]) + (noise(p * 5.0 + time * 0.7) - 0.5) * 0.07;
          float other = i == 0 ? body(p, bodies[1]) : body(p, bodies[0]);
          if (other > 0.02) c = mix(c, vec3(0.62), line(d - 0.07, 0.016));
          if (other > 0.12) c = mix(c, vec3(0.2), line(d - 0.22 - 0.04 * sin(time * 1.6), 0.011) * step(0.42, noise(p * 2.3 + time * 0.2)));
        }
        // au loin, tout se fond
        c = mix(c, mid, smoothstep(26.0, 60.0, away) * 0.7);
        c += glow * (0.16 + 0.22 * smoothstep(0.0, 0.2, lit));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -3
  scene.add(mesh)
  let now = 0
  return {
    uniforms,
    get swell() { return uniforms.swell.value },
    /** force de la houle : 0,3 par mer calme, 1 en pleine tempête */
    set swell(k: number) { uniforms.swell.value = k },
    glow(k: number) { uniforms.glow.value = k },
    /** place d'une loutre (liseré d'eau) */
    body(i: number, x: number, z: number) { uniforms.bodies.value[i].set(x, z) },
    height: (x: number, z: number) => heightAt(x, z, now, uniforms.swell.value),
    /** pente vers le large, et de côté */
    tilt(x: number, z: number) {
      const s = uniforms.swell.value, e = 0.5
      return {
        z: (heightAt(x, z + e, now, s) - heightAt(x, z - e, now, s)) / (2 * e),
        x: (heightAt(x + e, z, now, s) - heightAt(x - e, z, now, s)) / (2 * e),
      }
    },
    tick(t: number) {
      now = t / 1000
      uniforms.time.value = now
    },
  }
}
export type Sea = ReturnType<typeof makeSea>
