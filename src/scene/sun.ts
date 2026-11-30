import * as THREE from 'three'

// ——— Le soleil du plateau, façon gravure : un disque ombré de hachures courbes, une couronne de fins
// rayons à l'encre, un voile de lumière, et un nuage qui passe devant. Une seule image calculée dans
// la carte graphique, posée par rapport à l'écran (il reste là quand on tourne). Plus la loutre est
// de bonne humeur, plus il rayonne.

/** côté de l'image, en rayons du disque */
const REACH = 3.4

export function createSun(scene: THREE.Scene) {
  const uniforms = { time: { value: 0 }, boil: { value: 0 }, warm: { value: 0 }, px: { value: 0.02 } }
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    // p : en rayons du disque, centre en 0 ; px : un pixel, dans cette unité
    fragmentShader: `
      uniform float time, boil, warm, px;
      varying vec2 p;
      float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
      float hash2(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 q) {
        vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 q) { return noise(q) * 0.55 + noise(q * 2.1 + 3.0) * 0.3 + noise(q * 4.3 + 7.0) * 0.15; }
      // un trait d'épaisseur w autour de d = 0
      float ink(float d, float w) { return 1.0 - smoothstep(w, w + px * 1.3, abs(d)); }
      vec4 over(vec4 a, vec3 c, float k) { float o = k + a.a * (1.0 - k); return vec4((c * k + a.rgb * a.a * (1.0 - k)) / max(o, 0.0001), o); }
      // une rangée de rayons gravés : n traits, chacun avec sa longueur, effilés vers le bout
      float rays(float ang, float r, float n, float seed, float from, float len) {
        float a = ang / 6.28318 * n, id = floor(a), f = fract(a) - 0.5;
        float h = hash(mod(id, n) + seed), g = hash(mod(id, n) + seed * 1.7 + floor(boil * 0.5));
        float start = from + 0.16 * h, end = start + len * (0.35 + 0.65 * hash(mod(id, n) * 3.1 + seed)) * (0.94 + 0.12 * g);
        float q = (r - start) / (end - start);
        float w = 0.021 * (1.0 - q) * (0.6 + 0.6 * h);
        float side = (f + (h - 0.5) * 0.5) * 6.28318 / n * r;
        return step(0.0, q) * step(q, 1.0) * ink(side, w);
      }
      void main() {
        float r = length(p), ang = atan(p.y, p.x) + 3.14159;
        vec3 paper = vec3(1.0, 0.985, 0.955), dark = vec3(0.0113, 0.0103, 0.0091);
        vec4 c = vec4(paper, 0.0);
        // le voile de lumière, autour
        float glow = exp(-max(0.0, r - 1.0) * (2.0 - 0.5 * warm));
        c = over(c, paper, clamp(glow, 0.0, 1.0) * 0.96 * smoothstep(${REACH.toFixed(1)}, 2.2, r));
        // la couronne : trois rangées de traits, des plus serrés aux plus longs
        float k = 0.0;
        k = max(k, rays(ang, r, 92.0, 1.0, 1.12, 0.30 + 0.06 * warm) * 0.75);
        k = max(k, rays(ang + 0.02, r, 46.0, 5.0, 1.20, 0.72 + 0.22 * warm) * 0.85);
        k = max(k, rays(ang + 0.05, r, 16.0, 9.0, 1.34, 1.15 + 0.45 * warm));
        c = over(c, dark, k * (1.0 - smoothstep(1.7, 2.9, r) * 0.75));
        // le disque : une sphère éclairée, ombrée de hachures qui suivent sa rondeur
        float inside = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
        vec2 s = p;
        float z = sqrt(max(0.0, 1.0 - r * r));
        float lit = dot(normalize(vec3(-0.5, 0.62, 0.75)), vec3(s, z));
        c = over(c, paper, inside);
        float gran = fbm(s * 3.2 + vec2(time * 0.02, 0.0));
        float shade = 1.0 - lit + (gran - 0.5) * 0.55;
        // des hachures courbes : leur épaisseur suit l'ombre
        float lat = (s.y * 0.8 + s.x * 0.6) / (0.45 + 0.55 * z);
        float wob = (noise(s * 5.0 + boil * 0.37) - 0.5) * 0.16;
        float h1 = abs(fract((lat + wob * 0.35) * 8.5) - 0.5);
        float t1 = clamp((shade - 0.60) * 0.42, 0.0, 0.24);
        float hatch = 1.0 - smoothstep(t1, t1 + px * 10.0, 0.5 - h1 + 0.0);
        hatch *= step(0.012, t1);
        // un second sens, dans l'ombre profonde
        float lon = (s.x * 0.8 - s.y * 0.6) / (0.4 + 0.6 * z);
        float h2 = abs(fract((lon + wob * 0.3) * 8.5) - 0.5);
        float t2 = clamp((shade - 1.08) * 0.45, 0.0, 0.16);
        hatch = max(hatch, (1.0 - smoothstep(t2, t2 + px * 10.0, 0.5 - h2)) * step(0.012, t2));
        c = over(c, dark, hatch * inside * 0.7);
        // le contour, plus épais du côté de l'ombre
        float rim = 0.020 + 0.020 * smoothstep(0.2, -0.75, dot(normalize(p + 0.0001), vec2(-0.63, 0.77))) + 0.012 * (noise(vec2(ang * 7.0, boil)) - 0.5);
        c = over(c, dark, ink(r - 1.0, rim));
        // un nuage fin passe devant, de temps en temps plus, de temps en temps moins
        vec2 q = vec2(p.x * 0.42 - time * 0.035, p.y * 1.25 + 0.62);
        float body = fbm(q * 1.5 + 2.0) - 0.43 - abs(q.y) * 0.62 - smoothstep(1.5, 2.6, abs(p.x)) * 0.4;
        float edge = px * 0.5;
        float cloud = smoothstep(-edge, edge, body);
        c = over(c, dark, (1.0 - smoothstep(0.018, 0.018 + edge * 2.0, abs(body))) * 0.9);
        c = over(c, paper, cloud * smoothstep(0.010, 0.022, body));
        // son ombre : trois traits dessous
        float under = ink(fract(p.y * 9.0) - 0.5, 0.10) * smoothstep(0.02, 0.05, body) * smoothstep(0.17, 0.05, body) * step(q.y, -0.02);
        c = over(c, dark, under * 0.35);
        if (c.a < 0.004) discard;
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  })
  const g = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, REACH * 2), mat)
  g.renderOrder = 60
  scene.add(g)

  const p = new THREE.Vector3()
  const tick = (t: number) => {
    uniforms.time.value = t / 1000
    // dessiné : le trait est repris de temps en temps
    uniforms.boil.value = Math.floor(t / 210) % 64
  }
  return {
    /** Le soleil, vu du plateau. `hide` : on regarde autre chose de près. */
    update(cam: THREE.OrthographicCamera, W: number, H: number, humeur: number, t: number, hide: number) {
      const small = W <= 820 || H <= 500
      g.visible = hide < 0.5
      if (!g.visible) return
      tick(t)
      mat.depthTest = false
      uniforms.warm.value += (Math.min(1, humeur / 90) - uniforms.warm.value) * 0.04
      const u = (cam.right - cam.left) / W
      // sous le logo sur ordinateur, sous l'humeur sur téléphone
      const r = small ? 25 : Math.min(46, H * 0.05)
      const x = small ? 58 : 152, y = small ? 130 : H * 0.215
      p.set(cam.left + x * u, cam.top - y * u, -80).applyMatrix4(cam.matrixWorld)
      g.position.copy(p)
      g.quaternion.copy(cam.quaternion)
      g.scale.setScalar(r * u * (1 - hide))
      uniforms.px.value = 1 / r
    },
    /** En vol : un vrai soleil, au loin, dans la direction de la lumière. */
    far(cam: THREE.Camera, t: number) {
      g.visible = true
      tick(t)
      // loin derrière : le biplan passe devant
      mat.depthTest = true
      g.position.copy(cam.position).add(p.set(-62, 8, -22))
      g.quaternion.copy(cam.quaternion)
      g.scale.setScalar(5.5)
      uniforms.px.value = 1 / 46
    },
  }
}
