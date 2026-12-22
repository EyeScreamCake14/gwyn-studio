import { checkShake } from './options.js'
// Camera presets: truck, crane, topDown, orbit, arc and pushThrough.
// A preset takes a start pose { pos, at, fov, roll } and returns a move: a pure function of progress u (0–1),
// or of a frame and its [start, end] range, that gives the pose for camera(pos, at, fov, roll) or shoot().
// Every move is eased with smootherstep, so it starts and ends at rest with zero velocity and acceleration:
// moves chained end to start join without a jump. A path through waypoints follows a centripetal
// CatmullRomCurve3 at even speed (getPointAt). Whip and shake are explicit. No move reads a clock or Math.random.
// Angles are in degrees; roll is in radians, as in camera(). Positive sideways values move the camera to its right.
import {
  CatmullRomCurve3,
  MathUtils,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from '../node_modules/three/build/three.module.js'

const { smootherstep, degToRad: rad, radToDeg: deg } = MathUtils
// topDown stops this many degrees from vertical by default. lookAt has no heading straight down and would snap
// the frame's top to −z; 0.1° short keeps the top pointing the way the camera faced, and does not show.
export const TOP = 89.9
const STEEP = 89.95
const add = (a, b) => a.map((v, i) => v + b[i]),
  sub = (a, b) => a.map((v, i) => v - b[i]),
  scale = (a, k) => a.map((v) => v * k),
  dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0),
  len = (a) => Math.hypot(...a),
  mix = (a, b, e) => a + (b - a) * e,
  lerp3 = (a, b, e) => a.map((v, i) => mix(v, b[i], e)),
  copy = (p) => ({ pos: [...p.pos], at: [...p.at], fov: p.fov, roll: p.roll }),
  moves = new WeakSet()

function num(x, what) {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw Error(what + ' must be a finite number')
  return x
}
function point(a, what) {
  const v = a?.isVector3 ? a.toArray() : a
  if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite))
    throw Error('Camera ' + what + ' must be three finite numbers')
  return [...v]
}
// One waypoint [x, y, z] or a list of them.
const points = (v, what) =>
  (v === undefined || (Array.isArray(v) && !v.length)
    ? []
    : Array.isArray(v[0]) || v[0]?.isVector3
      ? v
      : [v]
  ).map((q) => point(q, what))
function pose(p, base = {}) {
  const pos = point(p?.pos, 'pos'),
    at = point(p?.at, 'at'),
    fov = p.fov ?? base.fov ?? 55,
    roll = p.roll ?? base.roll ?? 0
  if (!(fov > 0 && fov < 180)) throw Error('Camera fov must be between 0 and 180 degrees')
  num(roll, 'Camera roll')
  if (!(len(sub(at, pos)) > 1e-9)) throw Error('Camera pos and at must differ')
  return { pos, at, fov, roll }
}
// The view's heading on the ground, a unit [x, 0, z]. A view straight up or down has none.
function heading(p, what) {
  const [x, , z] = sub(p.at, p.pos),
    h = Math.hypot(x, z)
  if (!(h > 1e-6 * len(sub(p.at, p.pos))))
    throw Error(what + ' needs a view with a heading, not straight up or down')
  return [x / h, 0, z / h]
}
const right = ([x, , z]) => [-z, 0, x]
// Cylindrical coordinates around a vertical axis through c: radius, angle from +z toward +x, height.
function around(q, c) {
  const [x, y, z] = sub(q, c)
  return [Math.hypot(x, z), Math.atan2(x, z), y]
}
const place = (c, r, a, y) => [c[0] + r * Math.sin(a), c[1] + y, c[2] + r * Math.cos(a)]
const lens = (p, to, e) => ({ fov: mix(p.fov, to.fov, e), roll: mix(p.roll, to.roll, e) })
const finish = (p, pos, at, o) => pose({ pos, at, fov: o.fov, roll: o.roll }, p)
// Even speed through the points: a centripetal Catmull-Rom curve, or a straight line for two points.
function path(list) {
  if (list.length === 2) return (e) => lerp3(list[0], list[1], e)
  const curve = new CatmullRomCurve3(
    list.map((v) => new Vector3(...v)),
    false,
    'centripetal',
  )
  curve.arcLengthDivisions = 1000
  return (e) => curve.getPointAt(e).toArray()
}
function progress(u, range) {
  if (range !== undefined) {
    const [a, b] = range
    if (!(Number.isFinite(a) && Number.isFinite(b) && b > a))
      throw Error('A camera frame range needs start < end')
    u = (u - a) / (b - a)
  }
  if (!Number.isFinite(u)) throw Error('Camera progress must be a finite number')
  return u
}
function mark(go, from, to) {
  moves.add(go)
  return Object.defineProperties(go, { from: { get: () => copy(from) }, to: { get: () => copy(to) } })
}
// Sample the whole move once when it is made: every pose finite, never on its aim, never looking
// straight up or down, where lookAt would flip the frame.
function check(from, to, at) {
  for (let i = 0; i <= 64; i++) {
    const c = i === 0 ? from : i === 64 ? to : at(i / 64),
      d = sub(c.at, c.pos)
    if (![...c.pos, ...c.at, c.fov, c.roll].every(Number.isFinite))
      throw Error('Camera move gave a non-finite pose')
    if (!(len(d) > 1e-9)) throw Error('Camera move passes through its aim')
    if (deg(Math.asin(Math.min(1, Math.abs(d[1]) / len(d)))) > STEEP)
      throw Error('Camera move looks straight up or down; use topDown, which keeps the frame upright')
  }
}
function move(from, to, at) {
  check(from, to, at)
  return mark(
    (u, range) => {
      const e = smootherstep(progress(u, range), 0, 1)
      return e === 0 ? copy(from) : e === 1 ? copy(to) : at(e)
    },
    from,
    to,
  )
}

// Slide the camera and its aim together, keeping the view direction: d to the camera's right (a number, negative
// goes left) or a world displacement [dx, dy, dz]. via adds world waypoints for the camera to pass.
export function truck(p, d, o = {}) {
  p = pose(p)
  const shift =
      typeof d === 'number'
        ? scale(right(heading(p, 'truck')), num(d, 'truck distance'))
        : point(d, 'truck displacement'),
    aim = sub(p.at, p.pos),
    pos = add(p.pos, shift),
    to = finish(p, pos, add(pos, aim), o),
    track = path([p.pos, ...points(o.via, 'truck via'), pos])
  return move(p, to, (e) => {
    const c = track(e)
    return { pos: c, at: add(c, aim), ...lens(p, to, e) }
  })
}

// Raise the camera by rise (negative lowers it). back pulls it away from the aim along the ground heading
// (negative closes in). The aim stays put, so the view tilts to hold the subject; lift raises the aim as well
// (lift = rise is a level pedestal move). via adds world waypoints for the camera.
export function crane(p, rise, o = {}) {
  p = pose(p)
  const back = num(o.back ?? 0, 'crane back'),
    lift = num(o.lift ?? 0, 'crane lift'),
    pos = add(
      add(p.pos, [0, num(rise, 'crane rise'), 0]),
      back ? scale(heading(p, 'crane back'), -back) : [0, 0, 0],
    ),
    at = add(p.at, [0, lift, 0]),
    to = finish(p, pos, at, o),
    track = path([p.pos, ...points(o.via, 'crane via'), pos])
  return move(p, to, (e) => ({ pos: track(e), at: lerp3(p.at, at, e), ...lens(p, to, e) }))
}

// Crane up and over the aim until the camera looks down from height above it. The pitch ends at pitch degrees
// (default TOP, 0.1° short of vertical) and the heading is kept, so the top of the frame points the way the
// camera faced. at moves the aim to another ground point. turn moves the camera around the aim, positive to its
// right (counter-clockwise from above), so the view heading swings left.
export function topDown(p, height, o = {}) {
  p = pose(p)
  heading(p, 'topDown')
  const pitch = num(o.pitch ?? TOP, 'topDown pitch'),
    turn = num(o.turn ?? 0, 'topDown turn')
  if (!(num(height, 'topDown height') > 0)) throw Error('topDown height must be above the aim')
  if (!(pitch >= 1 && pitch <= TOP)) throw Error('topDown pitch must be from 1 to ' + TOP + ' degrees')
  const a0 = p.at,
    a1 = o.at === undefined ? a0 : point(o.at, 'topDown at'),
    [r, az, y] = around(p.pos, a0),
    el0 = Math.atan2(y, r),
    d0 = Math.hypot(r, y),
    el1 = rad(pitch),
    d1 = height / Math.sin(el1),
    az1 = az + rad(turn),
    at = (e) => {
      const el = mix(el0, el1, e),
        d = mix(d0, d1, e),
        c = lerp3(a0, a1, e)
      return { pos: place(c, d * Math.cos(el), mix(az, az1, e), d * Math.sin(el)), at: c, ...lens(p, to, e) }
    },
    to = finish(p, place(a1, d1 * Math.cos(el1), az1, height), a1, o)
  return move(p, to, at)
}

// Circle the camera and its aim together by angle degrees around a vertical axis through center (default the
// aim), keeping radius and height: a slow orbit. Positive goes to the camera's right (counter-clockwise from above).
export function orbit(p, angle, o = {}) {
  p = pose(p)
  const c = o.center === undefined ? p.at : point(o.center, 'orbit center'),
    t = rad(num(angle, 'orbit angle')),
    spin = (q, e) => {
      const [r, a, y] = around(q, c)
      return place(c, r, a + t * e, y)
    },
    to = finish(p, spin(p.pos, 1), spin(p.at, 1), o)
  return move(p, to, (e) => ({ pos: spin(p.pos, e), at: spin(p.at, e), ...lens(p, to, e) }))
}

// Swing the camera around its aim by angle degrees while it pulls back by back (negative closes in) and rises by
// rise. The aim stays put: a quicker move that shows the subject from a new side. Positive goes to the camera's right.
export function arc(p, angle, o = {}) {
  p = pose(p)
  heading(p, 'arc')
  const back = num(o.back ?? 0, 'arc back'),
    rise = num(o.rise ?? 0, 'arc rise'),
    t = rad(num(angle, 'arc angle')),
    [r, a, y] = around(p.pos, p.at)
  if (!(r + back > 0)) throw Error('arc back must leave the camera outside its aim')
  const at = (e) => ({
      pos: place(p.at, r + back * e, a + t * e, y + rise * e),
      at: [...p.at],
      ...lens(p, to, e),
    }),
    to = finish(p, place(p.at, r + back, a + t, y + rise), p.at, o)
  return move(p, to, at)
}

// Push forward to the end pose to, passing each point in through (a window, a door, a gap) on the way: an
// in-camera change of scene. A number for to pushes that far straight ahead (with o.fov and o.roll as the end
// lens). The aim turns evenly from the start view to the end view. reverse() pulls back out.
export function pushThrough(p, to, o = {}) {
  p = pose(p)
  const f0 = sub(p.at, p.pos)
  if (typeof to === 'number') {
    if (!(num(to, 'pushThrough distance') > 0)) throw Error('pushThrough distance must be positive')
    const k = scale(f0, to / len(f0))
    to = { pos: add(p.pos, k), at: add(p.at, k), fov: o.fov, roll: o.roll }
  }
  to = pose(to, p)
  const f1 = sub(to.at, to.pos),
    d0 = len(f0),
    d1 = len(f1),
    u0 = new Vector3(...scale(f0, 1 / d0)),
    u1 = new Vector3(...scale(f1, 1 / d1))
  if (!(dot(sub(to.pos, p.pos), u0.toArray()) > 0))
    throw Error('pushThrough must end ahead of the camera; reverse() pulls back')
  if (u0.dot(u1) < -0.99) throw Error('pushThrough cannot turn the view around')
  const q = new Quaternion().setFromUnitVectors(u0, u1),
    track = path([p.pos, ...points(o.through, 'pushThrough through'), to.pos])
  return move(p, to, (e) => {
    const pos = track(e),
      dir = u0.clone().applyQuaternion(new Quaternion().slerp(q, e)).toArray()
    return { pos, at: add(pos, scale(dir, mix(d0, d1, e))), ...lens(p, to, e) }
  })
}

// The same move played backwards, from its end to its start, still at rest at both ends.
export function reverse(m) {
  if (!moves.has(m)) throw Error('reverse() takes a camera move')
  const from = m.to,
    to = m.from
  return mark((u, range) => m(1 - progress(u, range)), from, to)
}

const same = (a, b) =>
  [...a.pos, ...a.at, a.fov, a.roll].every(
    (v, i) => Math.abs(v - [...b.pos, ...b.at, b.fov, b.roll][i]) <= 1e-6,
  )
// One camera through [start, end, step] frame ranges in order. A step is a move, or a function that gets the
// previous end pose and returns a move, so each step starts where the last one stopped. The camera holds its
// start pose before the first step, and holds between steps and after the last. Returns a pure function of
// the frame. Because every move starts and ends at rest, the joins have no jump in velocity.
export function chain(start, steps) {
  const first = pose(start)
  if (!Array.isArray(steps) || !steps.length) throw Error('chain needs at least one [start, end, move] step')
  let end = first,
    last = -Infinity
  const parts = steps.map((step, i) => {
    const [a, b, make] = step ?? [],
      n = 'Camera step ' + (i + 1)
    if (!(Number.isFinite(a) && Number.isFinite(b) && b > a && a >= last))
      throw Error(n + ' needs frames start < end, at or after the end of the previous step')
    const m = moves.has(make) ? make : typeof make === 'function' ? make(copy(end)) : null
    if (!moves.has(m)) throw Error(n + ' is not a camera move')
    if (!same(m.from, end)) throw Error(n + ' starts away from where the previous step ended')
    end = m.to
    last = b
    return [a, b, m]
  })
  const go = (f) => {
    num(f, 'Camera frame')
    for (let i = parts.length - 1; i >= 0; i--) if (f >= parts[i][0]) return parts[i][2](f, parts[i])
    return copy(first)
  }
  return Object.defineProperties(go, { start: { get: () => copy(first) }, end: { get: () => copy(end) } })
}

// The camera's orientation for a pose, exactly as camera() sets it.
const rig = new PerspectiveCamera()
function orientation(c) {
  rig.position.set(...c.pos)
  rig.lookAt(...c.at)
  rig.rotateZ(c.roll)
  return rig.quaternion.clone()
}
// Peak travel (world units per frame) and peak turn (degrees per frame, roll included) of a move played over a
// number of frames, or of a chain between frames [start, end]. Read it to keep a fast move from becoming a whip.
export function pace(m, frames) {
  const move = moves.has(m),
    [a, b] = move ? [0, frames] : Array.isArray(frames) ? frames : [],
    at = move ? (f) => m(f, [0, frames]) : (f) => m(f)
  if (!(Number.isInteger(a) && Number.isInteger(b) && b > a))
    throw Error('pace needs a move and a whole number of frames, or a chain and [start, end] frames')
  let speed = 0,
    turn = 0,
    prev = at(a),
    q = orientation(prev)
  for (let f = a + 1; f <= b; f++) {
    const c = at(f),
      r = orientation(c)
    speed = Math.max(speed, len(sub(c.pos, prev.pos)))
    turn = Math.max(turn, deg(q.angleTo(r)))
    prev = c
    q = r
  }
  return { speed, turn }
}

export const whip = (p, angle, opts = {}) => orbit(p, angle, { ...opts, center: p.pos })
export function shake(p, f, o) {
  checkShake(o)
  const [a, b] = o.range
  if (f <= a || f >= b) return p
  const env = Math.sin((Math.PI * (f - a)) / (b - a)) ** 2
  const wave = (i) =>
    env *
    Math.sin(((2 * Math.PI * (f - a) * o.hz) / 30) * (1 + i * 0.137) + Math.sin((o.seed + i) * 127.1) * 43758)
  return {
    ...p,
    at: p.at.map((v, i) => (i < 2 ? v + wave(i) * o.amp : v)),
    roll: (p.roll ?? 0) + wave(2) * (o.roll ?? 0),
  }
}
