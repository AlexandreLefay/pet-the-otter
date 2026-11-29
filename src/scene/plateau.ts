import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { INK, type Kit } from './kit'
import { SLAB } from './layout'

/**
 * Le plateau : une dalle de terre carrée sous la mare (dessus clair, tranches plus sombres,
 * contour à l'encre), vue par un coin. Il grandit avec la mare (échelle G en x et z).
 */
export function buildPlateau(kit: Kit) {
  const plateau = new THREE.Group()
  const slabGeo = new RoundedBoxGeometry(SLAB, 0.8, SLAB, 4, 0.3)
  const slab = new THREE.Mesh(slabGeo, new THREE.MeshToonMaterial({ color: 0xd7d2c8, gradientMap: kit.grad }))
  slab.position.y = -0.42
  slab.receiveShadow = true
  plateau.add(slab)
  const top = new THREE.Mesh(new RoundedBoxGeometry(SLAB - 0.04, 0.06, SLAB - 0.04, 4, 0.03), new THREE.MeshToonMaterial({ color: 0xf3f0ea, gradientMap: kit.grad }))
  top.position.y = -0.03
  top.receiveShadow = true
  plateau.add(top)
  // contour encre de la dalle
  const slabInk = new THREE.Mesh(slabGeo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }))
  slabInk.position.copy(slab.position)
  slabInk.scale.set(1.005, 1.05, 1.005)
  plateau.add(slabInk)
  // traits de terre sur les quatre tranches
  const streakMat = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.45 })
  const streaks: THREE.BufferGeometry[] = []
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + (i % 3) * 0.3, 0.02))
    const along = -SLAB / 2 + 1 + ((i * 7.3) % (SLAB - 2))
    const face = i % 4
    const y = -0.3 - (i % 3) * 0.15
    if (face === 0) m.position.set(along, y, SLAB / 2 + 0.01)
    else if (face === 1) { m.position.set(SLAB / 2 + 0.01, y, along); m.rotation.y = Math.PI / 2 }
    else if (face === 2) { m.position.set(along, y, -SLAB / 2 - 0.01); m.rotation.y = Math.PI }
    else { m.position.set(-SLAB / 2 - 0.01, y, along); m.rotation.y = -Math.PI / 2 }
    m.updateMatrix()
    streaks.push(m.geometry.applyMatrix4(m.matrix))
  }
  plateau.add(new THREE.Mesh(mergeGeometries(streaks), streakMat))
  // capteur d'ombres posé sur le plateau (et sur l'eau) : des ombres franches, comme les
  // ombres dures de l'interface, quelle que soit la lumière ambiante
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(SLAB, SLAB), new THREE.ShadowMaterial({ color: INK, opacity: 0.28 }))
  shadowCatcher.rotation.x = -Math.PI / 2
  shadowCatcher.position.y = 0.03
  shadowCatcher.receiveShadow = true
  shadowCatcher.renderOrder = 3
  plateau.add(shadowCatcher)
  return plateau
}
