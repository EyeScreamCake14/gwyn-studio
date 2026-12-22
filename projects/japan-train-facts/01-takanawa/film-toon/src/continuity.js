// All positions supplied to these helpers are world coordinates.
// Call after posing the actor and updating the perspective camera.
import { toon3d } from './toon3d.js'
import { Quaternion, Raycaster, Vector3 } from '../node_modules/three/build/three.module.js'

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

// Opt-in cast and match-action helpers. Keep each shot's scene graph independent.
const validID = (s) => typeof s === 'string' && s.trim() === s && s.length > 0
const frameID = (f) => Number.isSafeInteger(f) && f >= 0
const finite = Number.isFinite
const vector = (v) => {
  if (!v?.isVector3 && !(Array.isArray(v) && v.length === 3 && v.every(finite)))
    throw Error('Invalid 3D landmark')
  return point(v)
}
const world = (obj) => obj.getWorldPosition(new Vector3())
const rotation = (obj) => obj.getWorldQuaternion(new Quaternion())
const belongs = (node, root) => {
  for (let p = node; p; p = p.parent) if (p === root) return true
  return false
}
function canonical(value) {
  if (typeof value === 'boolean' || typeof value === 'string' || finite(value)) return value
  if (Array.isArray(value)) return Object.freeze(value.map(canonical))
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) throw Error('Invalid cast appearance')
  return Object.freeze(
    Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, canonical(value[k])]),
    ),
  )
}

// Compare the declaration and live palette, silhouette dimensions and rig scales.
// Deliberately exclude transient object IDs and animated face texture pixels.
function appearance(root) {
  const parts = []
  root.traverse((obj) => {
    const part = [obj.type, ...obj.scale.toArray()]
    if (obj.isMesh) {
      const g = obj.geometry
      if (!g.boundingBox) g.computeBoundingBox()
      part.push(g.type, g.attributes.position.count, ...g.boundingBox.getSize(new Vector3()).toArray())
      for (const m of [obj.material].flat()) part.push(m.type, m.color?.getHexString() ?? '', m.opacity)
    }
    if (part.some((v) => typeof v === 'number' && !finite(v))) throw Error('Invalid actor dimensions')
    parts.push(part)
  })
  return JSON.stringify(parts)
}

export function castActor(plan, id, parent, factory = toon3d) {
  const entries = Array.isArray(plan?.cast) ? plan.cast.filter((x) => x?.id === id) : []
  if (!validID(id) || entries?.length !== 1 || !parent?.isObject3D)
    throw Error('Missing or duplicate cast id')
  const member = canonical(entries[0])
  if (
    factory === toon3d &&
    (member.type !== 'toon3d' ||
      !(
        (member.height ?? 1.8) > 0 &&
        (member.height ?? 1.8) <= 100 &&
        (member.outline ?? 0.012) >= 0 &&
        (member.outline ?? 0.012) <= 1
      ) ||
      ['height', 'outline'].some((k) => k in member && !finite(member[k])) ||
      ['coat', 'ink', 'skin'].some((k) => k in member && !/^#[0-9a-f]{6}$/i.test(member[k])))
  )
    throw Error('Invalid toon3d cast appearance')
  const actor = factory(parent, member)
  if (
    actor?.root?.parent !== parent ||
    !actor.head?.isObject3D ||
    !belongs(actor.head, actor.root) ||
    typeof actor.update !== 'function'
  )
    throw Error('Expected a rig with root, head and update')
  actor.root.userData.castId = id
  const landmarks = { ...actor.landmarks, head: actor.head }
  for (const k of ['leftHand', 'rightHand']) if (actor[k]) landmarks[k] = actor[k]
  if (landmarks.leftHand && landmarks.leftHand === landmarks.rightHand) throw Error('Duplicate wrist')
  return Object.freeze({
    ...actor,
    id,
    landmarks: Object.freeze(landmarks),
    signature: JSON.stringify(member),
    bind: appearance(actor.root),
  })
}

// Full keys on an absolute clock. Numeric channels ease between keys and
// discrete channels switch on their exact frame. No dependency on seek order.
export function poseTrack(keys) {
  if (!Array.isArray(keys) || !keys.length) throw Error('Missing pose keys')
  const states = canonical(keys)
  const channels = Object.keys(states[0].pose ?? {})
  if (!channels.length) throw Error('Missing pose channels')
  for (const [i, { frame, pose }] of states.entries()) {
    if (Object.keys(states[i]).some((k) => k !== 'frame' && k !== 'pose'))
      throw Error('Unknown pose key field')
    if (!frameID(frame) || (i && frame <= states[i - 1].frame)) throw Error('Out of order pose key')
    if (
      !pose ||
      typeof pose !== 'object' ||
      Array.isArray(pose) ||
      Object.keys(pose).length !== channels.length ||
      channels.some(
        (k) =>
          !Object.hasOwn(pose, k) ||
          typeof pose[k] !== typeof states[0].pose[k] ||
          !['number', 'boolean', 'string'].includes(typeof pose[k]),
      )
    )
      throw Error('Inconsistent pose channels')
  }
  return (f) => {
    if (!finite(f)) throw Error('Invalid seek frame')
    const i = states.findLastIndex((key) => key.frame <= f)
    if (i < 0 || i === states.length - 1) return { ...states[Math.max(0, i)].pose }
    const a = states[i],
      b = states[i + 1],
      u = (f - a.frame) / (b.frame - a.frame)
    return Object.fromEntries(
      channels.map((k) => [
        k,
        finite(a.pose[k]) ? a.pose[k] + (b.pose[k] - a.pose[k]) * u * u * (3 - 2 * u) : a.pose[k],
      ]),
    )
  }
}

// +Z is the front of the toon head. Aim after evaluating the base pose.
export function aimGaze(head, target) {
  const goal = target?.isObject3D ? world(target) : vector(target)
  if (!head?.isObject3D || goal.distanceTo(world(head)) < 1e-7) throw Error('Invalid gaze target')
  head.lookAt(goal)
}

// The socket lives in prop space and the grip lives in wrist space.
// At construction pose the wrist once at its release key, even for a reverse seek.
export function gripProp(
  wrist,
  prop,
  {
    id,
    grip = [0, 0, 0],
    socket = [0, 0, 0],
    release,
    velocity = [0, 0, 0],
    acceleration = [0, -9.81, 0],
    fps = 30,
  } = {},
) {
  if (
    !validID(id) ||
    !wrist?.isObject3D ||
    !prop?.isObject3D ||
    !prop.parent ||
    belongs(prop, wrist) ||
    belongs(wrist, prop) ||
    !finite(fps) ||
    fps <= 0 ||
    (release !== undefined && !frameID(release))
  )
    throw Error('Invalid grip or release')
  const g = vector(grip),
    s = vector(socket),
    speed = vector(velocity),
    gravity = vector(acceleration)
  const anchor = () => wrist.localToWorld(g.clone())
  const offset = prop.quaternion.clone(),
    launch = anchor(),
    orientation = rotation(wrist)
  const state = (f) => {
    if (!finite(f)) throw Error('Invalid prop frame')
    const free = release !== undefined && f >= release
    const t = free ? (f - release) / fps : 0
    const pos = free
      ? launch
          .clone()
          .addScaledVector(speed, t)
          .addScaledVector(gravity, (t * t) / 2)
      : anchor()
    return { free, pos, turn: (free ? orientation.clone() : rotation(wrist)).multiply(offset) }
  }
  return Object.freeze({
    wrist,
    seek(f) {
      const { pos, turn } = state(f),
        parent = prop.parent
      if (!parent) throw Error('Detached prop')
      const scale = parent.getWorldScale(new Vector3())
      if (!(scale.x > 0) || Math.abs(scale.x - scale.y) + Math.abs(scale.x - scale.z) > 1e-6)
        throw Error('Use uniform prop parent scale')
      prop.quaternion.copy(rotation(parent).invert().multiply(turn))
      prop.position
        .copy(parent.worldToLocal(pos))
        .sub(s.clone().multiply(prop.scale).applyQuaternion(prop.quaternion))
      prop.updateMatrix()
    },
    sample(f) {
      const { free, pos, turn } = state(f)
      const actual = prop.localToWorld(s.clone())
      return {
        id,
        release: release ?? null,
        free,
        position: actual.toArray(),
        gap: pos.distanceTo(actual),
        launchGap: f === release ? anchor().distanceTo(pos) : 0,
        angle: turn.angleTo(rotation(prop)),
        launchTurn: f === release ? rotation(wrist).angleTo(orientation) : 0,
        attached: !!prop.parent && treeRoot(prop) === treeRoot(wrist),
      }
    },
  })
}

function treeRoot(node) {
  while (node.parent) node = node.parent
  return node
}
function visible(node, camera) {
  for (let p = node; p; p = p.parent) if (!p.visible) return false
  return (
    node.layers.test(camera.layers) &&
    (!node.isMesh || [node.material].flat().some((m) => m.visible && (!m.transparent || m.opacity > 0)))
  )
}

// Plain records are safe to retain after the next scene has replaced this rig.
export function actorSample(actor, camera, frame, { shot, lookAt, prop, width = 540, height = 960 } = {}) {
  if (
    !validID(actor?.id) ||
    !camera?.isCamera ||
    !frameID(frame) ||
    !validID(shot) ||
    ![width, height].every((n) => finite(n) && n > 0)
  )
    throw Error('Invalid actor sample')
  const { root, head, landmarks } = actor
  camera.updateWorldMatrix(true, false)
  root.updateWorldMatrix(true, true)
  const marks = Object.fromEntries(
    Object.entries(landmarks).map(([name, node]) => {
      if (!validID(name) || !node?.isObject3D || !belongs(node, root))
        throw Error('Detached landmark ' + name)
      const p = vector(world(node)),
        ndc = vector(p.clone().project(camera))
      const x = ((1 + ndc.x) * width) / 2,
        y = ((1 - ndc.y) * height) / 2
      // Camera-right span of the local bounding sphere, in output pixels.
      let radius = null
      if (node.isMesh) {
        if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere()
        const span = node.geometry.boundingSphere.radius * node.matrixWorld.getMaxScaleOnAxis()
        const edge = new Vector3(1, 0, 0).applyQuaternion(rotation(camera)).multiplyScalar(span).add(p)
        radius = (Math.abs(edge.project(camera).x - ndc.x) * width) / 2
      }
      const local = root.worldToLocal(p.clone())
      const turn = rotation(root).invert().multiply(rotation(node))
      return [
        name,
        {
          x,
          y,
          z: ndc.z,
          radius,
          world: p.toArray(),
          local: local.toArray(),
          orientation: turn.toArray(),
          inFrame: visible(node, camera) && Math.max(Math.abs(ndc.x), Math.abs(ndc.y), Math.abs(ndc.z)) <= 1,
        },
      ]
    }),
  )
  const gaze = head.getWorldDirection(new Vector3())
  let miss = null
  if (lookAt !== undefined) {
    const direction = (lookAt?.isObject3D ? world(lookAt) : vector(lookAt)).sub(world(head))
    if (direction.length() < 1e-7) throw Error('Undefined gaze direction')
    miss = gaze.angleTo(direction)
  }
  let held = null
  if (prop) {
    const hand = Object.keys(landmarks).find((k) => k !== 'head' && landmarks[k] === prop.wrist)
    if (!hand) throw Error('Unknown grip landmark')
    held = { ...prop.sample(frame), hand }
  }
  return {
    id: actor.id,
    signature: actor.signature,
    model: actor.bind,
    drift: root.userData.castId !== actor.id || appearance(root) !== actor.bind,
    shot,
    frame,
    marks,
    position: world(root).toArray(),
    gaze: gaze.toArray(),
    miss,
    held,
  }
}

export function continuityWarnings(samples, limits = {}) {
  const { required = [], ...numeric } = limits
  if (!Array.isArray(required) || !required.every(validID)) throw Error('Invalid required landmarks')
  if (!Array.isArray(samples)) throw Error('Expected actor samples')
  const defaults = {
    stride: 0.4,
    step: 0.18,
    turn: Math.PI / 4,
    gaze: Math.PI / 18,
    contact: 0.015,
    spin: 0.08,
    screen: 90,
  }
  for (const [k, v] of Object.entries(numeric))
    if (!Object.hasOwn(defaults, k) || !finite(v) || v < 0) throw Error('Invalid continuity limit ' + k)
  const t = { ...defaults, ...numeric }
  const issues = [],
    last = new Map(),
    first = new Map(),
    owners = new Map()
  for (const a of [...samples].sort((x, y) => x.frame - y.frame)) {
    const { id, frame, held } = a,
      b = last.get(id)
    const warn = (reason) => issues.push({ name: id, frame, reason })
    if (!validID(id) || !frameID(frame) || b?.frame === frame) throw Error('Invalid or duplicate actor frame')
    if (
      !validID(a.shot) ||
      !validID(a.signature) ||
      !validID(a.model) ||
      !a.marks?.head ||
      typeof a.drift !== 'boolean' ||
      (a.miss !== null && (!finite(a.miss) || a.miss < 0))
    )
      throw Error('Invalid actor record')
    vector(a.position)
    if (vector(a.gaze).lengthSq() < 1e-8) throw Error('Invalid gaze vector')
    for (const m of Object.values(a.marks)) {
      vector(m.local)
      vector(m.world)
      if (
        ![m.x, m.y, m.z].every(finite) ||
        !Array.isArray(m.orientation) ||
        m.orientation.length !== 4 ||
        !m.orientation.every(finite) ||
        Math.abs(Math.hypot(...m.orientation) - 1) > 1e-4
      )
        throw Error('Invalid landmark record')
    }
    if (!first.has(id)) first.set(id, a)
    const ref = first.get(id)
    if (a.drift || ref.signature !== a.signature || ref.model !== a.model) warn('cast appearance changed')
    for (const key of required) if (!a.marks[key]?.inFrame) warn('missing or clipped landmark ' + key)
    if (a.miss !== null && a.miss > t.gaze) warn('gaze misses target')
    if (held) {
      if (
        !validID(held.id) ||
        !Object.hasOwn(a.marks, held.hand) ||
        ![held.gap, held.angle, held.launchGap, held.launchTurn].every((v) => finite(v) && v >= 0) ||
        (held.release !== null && !frameID(held.release)) ||
        held.free !== (held.release !== null && frame >= held.release)
      )
        throw Error('Invalid contact record')
      if (!held.attached || held.gap > t.contact || held.angle > t.spin)
        warn(held.free ? 'released prop departed trajectory' : 'broken grip')
      if (held.launchGap > t.contact || held.launchTurn > t.spin) warn('release jumps from wrist')
      const owner = frame + '|' + held.id
      if (!held.free && owners.has(owner)) warn('prop held by multiple actors')
      if (!held.free) owners.set(owner, id)
    }
    if (b && frame === b.frame + 1) {
      if (vector(a.position).distanceTo(vector(b.position)) > t.stride) warn('actor jumps in world space')
      if (vector(a.gaze).angleTo(vector(b.gaze)) > t.turn) warn('gaze jumps')
      for (const name of new Set([...Object.keys(a.marks), ...Object.keys(b.marks)])) {
        const m = a.marks[name],
          n = b.marks[name]
        if (!m || !n) {
          warn('missing landmark ' + name)
          continue
        }
        if (
          vector(m.local).distanceTo(vector(n.local)) > t.step ||
          new Quaternion().fromArray(m.orientation).angleTo(new Quaternion().fromArray(n.orientation)) >
            t.turn
        )
          warn('pose jumps at ' + name)
        if (a.shot === b.shot && m.inFrame && n.inFrame && Math.hypot(m.x - n.x, m.y - n.y) > t.screen)
          warn('screen jump at ' + name)
      }
      if (
        b.held &&
        !b.held.free &&
        (!held || b.held.hand !== held.hand || b.held.id !== held.id || b.held.release !== held.release)
      )
        warn('prop or gripping hand changed before release')
    }
    last.set(id, a)
  }
  return issues
}
