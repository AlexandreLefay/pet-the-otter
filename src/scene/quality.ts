import type * as THREE from 'three'
import type { CameraRig } from './camera'

// ——— Qualité adaptative : si la machine ne suit pas, on allège par paliers, sans rien demander.
//   1. sans le filtre « boil » sur toute la scène (le contour continue de trembler, dans le shader)
//   2. résolution normale (sans le doublement des écrans haute densité) et ombres plus légères
//   3. résolution réduite, sans ombres portées
// Sans carte graphique (rendu par le processeur), on commence directement au plus léger.
// On ne remonte jamais : mieux vaut un rendu stable qu'un rendu qui hésite.

const WINDOW_MS = 2500
/** Téléphone ou tablette : résolution et ombres réduites, moins de loutres affichées. */
export const LOW_POWER = window.matchMedia('(pointer: coarse)').matches

/** images par seconde sous lesquelles on passe au palier suivant (le 1er est plus exigeant ; les
 *  autres restent sous les 30 i/s des modes « économie d'énergie », qui ne sont pas des lenteurs) */
const LIMITS = [42, 26, 22]

/** images par seconde sous lesquelles on passe tout de suite au plus léger */
const PANIC = 12

/** Le rendu 3D est-il fait par le processeur (accélération matérielle absente ou coupée) ? */
export function isSoftware() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return /swiftshader|llvmpipe|software|basic render/i.test(name)
  } catch {
    return false
  }
}

export function createQuality(el: HTMLElement, renderer: THREE.WebGLRenderer, rig: CameraRig, sun: THREE.DirectionalLight, software: boolean) {
  let level = 0, time = 0, frames = 0, slow = 0, warmup = 4000
  const apply = () => {
    if (level === 1) el.classList.add('scene--plain')
    if (level === 2) {
      renderer.setPixelRatio(1)
      sun.shadow.mapSize.set(1024, 1024)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      rig.refresh()
    }
    if (level === 3) {
      renderer.setPixelRatio(software ? 0.5 : 0.75)
      sun.castShadow = false
      rig.refresh()
    }
  }
  let shadows: ((size: number | null) => void) | null = null
  const tell = () => shadows?.(level >= 3 ? null : level === 2 ? 1024 : 2048)
  const down = () => { level++; apply(); tell() }
  if (software) while (level < LIMITS.length) down()
  return {
    /** Une autre scène suit la qualité des ombres (taille, ou null : aucune). */
    watch(f: (size: number | null) => void) { shadows = f; tell() },
    /** Une image de plus, `ms` après la précédente. */
    frame(ms: number) {
      if (level >= LIMITS.length || ms > 2500) return // au plus bas, ou l'onglet revient
      if (warmup > 0) { warmup -= ms; return } // le chargement ne compte pas
      time += ms
      frames++
      if (time < WINDOW_MS) return
      const fps = (frames * 1000) / time
      slow = fps < LIMITS[level] ? slow + 1 : 0
      time = frames = 0
      if (fps < PANIC) { while (level < LIMITS.length) down(); return }
      if (slow < 2) return
      slow = 0
      down()
    },
  }
}
