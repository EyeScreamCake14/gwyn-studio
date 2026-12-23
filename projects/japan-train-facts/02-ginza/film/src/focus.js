// Camera-space focus. Resolve every sample from the authored pose, with no state from prior frames.
// This module is independent of WebGL so plans and lens marks can be checked before rendering.
const validDistance = (v) => Number.isFinite(v) && v >= 0.001 && v <= 1e6
const xyz = (p) => Array.isArray(p) && p.length === 3 && [0, 1, 2].every((i) => Number.isFinite(p[i]))
function requireFocus(ok, msg) {
  if (!ok) throw Error('Invalid dof focus: ' + msg)
}
function fields(spec, allowed) {
  requireFocus(spec && typeof spec === 'object' && !Array.isArray(spec), 'expected an object')
  for (const k of Object.keys(spec)) requireFocus(allowed.includes(k), 'unexpected field ' + k)
}
function mark(spec, keyed) {
  const common = keyed ? ['frame'] : []
  if ('distance' in spec) {
    fields(spec, [...common, 'distance'])
    requireFocus(validDistance(spec.distance), 'distance must be in [0.001, 1000000]')
  } else {
    common.push('fallback')
    if ('target' in spec) {
      fields(spec, [...common, 'target', 'offset'])
      requireFocus(typeof spec.target === 'string' && spec.target.trim(), 'expected a named target')
      if ('offset' in spec) requireFocus(xyz(spec.offset), 'offset must be a local [x,y,z]')
    } else {
      fields(spec, [...common, 'point'])
      requireFocus(xyz(spec.point), 'point must be a world [x,y,z]')
    }
    if ('fallback' in spec) requireFocus(validDistance(spec.fallback), 'invalid fallback distance')
  }
}

export function checkFocus(spec, start = 0, end = Infinity) {
  if (typeof spec === 'number') return requireFocus(validDistance(spec), 'invalid distance')
  fields(spec, ['distance', 'target', 'point', 'offset', 'fallback', 'keys', 'curve', 'space'])
  if (!('keys' in spec)) return mark(spec, false)
  fields(spec, ['keys', 'curve', 'space'])
  requireFocus(Array.isArray(spec.keys) && spec.keys.length >= 2, 'a pull requires at least two keys')
  if ('curve' in spec) requireFocus(['linear', 'smoothstep'].includes(spec.curve), 'invalid curve')
  if ('space' in spec) requireFocus(['diopter', 'distance'].includes(spec.space), 'invalid space')
  let prev = -Infinity
  for (const k of spec.keys) {
    requireFocus(
      k && Number.isFinite(k.frame) && k.frame >= start && k.frame < end && k.frame > prev,
      'key frames must increase and lie inside the shot or film',
    )
    mark(k, true)
    prev = k.frame
  }
}

// Optical depth is -Z in camera coordinates. Euclidean range would defocus an off-axis target.
// Object offsets are local to the named object, including the entire parent transform.
function depth(mark, scene, camera) {
  if (mark.distance !== undefined) return mark.distance
  let world
  if (mark.target !== undefined) {
    const matches = scene.getObjectsByProperty('name', mark.target)
    if (matches.length > 1) throw Error('Ambiguous dof focus target: ' + mark.target)
    if (!matches.length) {
      if (mark.fallback !== undefined) return mark.fallback
      throw Error('Missing dof focus target: ' + mark.target)
    }
    world = matches[0].localToWorld(camera.position.clone().fromArray(mark.offset ?? [0, 0, 0]))
  } else world = camera.position.clone().fromArray(mark.point)
  const z = -camera.worldToLocal(world).z
  if (Number.isFinite(z) && z >= camera.near && z <= camera.far) return z
  if (mark.fallback !== undefined) return mark.fallback
  throw Error('Dof focus outside camera depth range: ' + (mark.target ?? 'world point'))
}

export function focusAt(spec, scene, camera, frame) {
  if (typeof spec === 'number') return spec
  if (!spec.keys) return depth(spec, scene, camera)
  requireFocus(Number.isFinite(frame), 'expected a finite sample frame')
  const keys = spec.keys
  const i = keys.findIndex((k) => k.frame >= frame)
  if (i < 0) return depth(keys.at(-1), scene, camera)
  if (!i || keys[i].frame === frame) return depth(keys[i], scene, camera)
  const a = keys[i - 1],
    b = keys[i]
  const u = (frame - a.frame) / (b.frame - a.frame)
  const t = spec.curve === 'linear' ? u : u * u * (3 - 2 * u)
  const from = depth(a, scene, camera),
    to = depth(b, scene, camera)
  return spec.space === 'distance' ? from + (to - from) * t : 1 / ((1 - t) / from + t / to)
}

// Same circle of confusion as the raster shader, returned as a radius in render pixels.
export function blurRadius(z, focus, { blur, max }, width = 720) {
  return (Math.min(max, blur * Math.abs(1 - focus / z)) * width) / 720
}
