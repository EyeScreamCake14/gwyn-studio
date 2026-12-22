// All positions supplied to these helpers are world coordinates.
// Call after posing the actor and updating the perspective camera.
import { Raycaster, Vector3 } from '../node_modules/three/build/three.module.js'

function point(p) {
  const v = p?.isVector3 ? p.clone() : new Vector3(...p)
  if (!v.toArray().every(Number.isFinite)) throw Error('Expected a finite 3D point')
  return v
}

// Test only the solid foreground props passed by the caller. Do not include
// the subject or translucent effects. Multiple points can cover a silhouette.
export function sightline(camera, name, position, r, blockers = [], margin = 12) {
  const target = point(position)
  camera.updateWorldMatrix(true, false)
  const origin = camera.getWorldPosition(new Vector3())
  const direction = target.clone().sub(origin)
  const distance = direction.length()
  const ray = new Raycaster(origin, direction.normalize(), camera.near, distance - 0.0001)
  ray.layers.mask = camera.layers.mask
  const objects = new Set()
  for (const root of blockers) {
    root.updateWorldMatrix(true, true)
    root.traverseVisible((obj) => {
      if (!obj.isMesh || !obj.layers.test(camera.layers)) return
      for (let p = obj.parent; p; p = p.parent) if (!p.visible) return
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
      if (materials.some((m) => m?.visible && (!m.transparent || m.opacity >= 0.99))) objects.add(obj)
    })
  }
  const hit = ray.intersectObjects([...objects], false).find(({ object, face }) => {
    for (let p = object; p; p = p.parent) if (!p.visible) return false
    const mat = Array.isArray(object.material) ? object.material[face.materialIndex] : object.material
    return mat?.visible && (!mat.transparent || mat.opacity >= 0.99)
  })
  const p = target.project(camera)
  const guard = { name, x: (p.x + 1) * 270, y: (1 - p.y) * 480, z: p.z, r, margin }
  guard.blockersTested = objects.size
  if (hit) guard.occludedBy = hit.object.name || hit.object.type
  return guard
}

// Compare actual independently transformed grip and prop socket positions.
// Add to an existing subject guard only while the contact should be held.
export function contact(guard, grip, socket, tolerance) {
  return { ...guard, gap: point(grip).distanceTo(point(socket)), tolerance }
}

// Supply a real mesh on the feature. Invisible ancestors and absent material
// count as hidden even when the projected position is inside the frame.
export function visibleTarget(camera, name, mesh, r, blockers = [], local = [0, 0, 0]) {
  if (!mesh?.isMesh) throw Error('Use the actual visible target mesh')
  const at = mesh.localToWorld(point(local))
  const guard = sightline(camera, name, at, r, blockers)
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  guard.visible =
    mesh.layers.test(camera.layers) && mats.some((m) => m?.visible && (!m.transparent || m.opacity > 0))
  let attached = false
  for (let a = mesh; a; a = a.parent) {
    if (!a.visible) guard.visible = false
    if (a.isScene) attached = true
  }
  guard.visible = guard.visible && attached
  return guard
}
