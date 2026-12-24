// Camera and blocking maths for the hook group, kept free of the renderer so it can be checked in node.
// Line coordinates: s metres from the portal toward the Tamaden Building, o metres to the north side (src/ginza.js).
import { linePoint, terrainAt, RAIL_Y } from './ginza.js'

export const L = (s, o, y) => {
  const [x, z] = linePoint(s, o)
  return [x, y, z]
}
export const ground = (s, o) => {
  const [x, z] = linePoint(s, o)
  return [x, terrainAt(x, z), z]
}
const clamp01 = (k) => Math.min(1, Math.max(0, k))
export const ss = (k) => ((k = clamp01(k)), k * k * k * (k * (k * 6 - 15) + 10))
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const sub = (a, b) => a.map((v, i) => v - b[i])
const add = (a, b) => a.map((v, i) => v + b[i])
const mul = (a, k) => a.map((v) => v * k)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1))

// Monotone cubic through [frame, value] keys with given end slopes (speed continuous at every key, no overshoot).
export function pchip(keys, n, m0 = 0, m1 = 0) {
  const N = keys.length,
    d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0])),
    m = keys.map((_, i) => (i === 0 ? m0 : i === N - 1 ? m1 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))
  if (n <= keys[0][0]) return keys[0][1] + m0 * (n - keys[0][0])
  if (n >= keys[N - 1][0]) return keys[N - 1][1] + m1 * (n - keys[N - 1][0])
  let i = 0
  while (i < N - 2 && keys[i + 1][0] < n) i++
  const h = keys[i + 1][0] - keys[i][0],
    t = (n - keys[i][0]) / h,
    t2 = t * t,
    t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1]
}

// Pinhole maths matching three.js lookAt (up +y) and the 540 x 960 virtual frame.
export function basis(pos, at) {
  const f = norm(sub(at, pos)),
    r = norm(cross(f, [0, 1, 0])),
    u = cross(r, f)
  return { f, r, u }
}
export function project(pos, at, fov, p) {
  const { f, r, u } = basis(pos, at),
    v = sub(p, pos),
    z = dot(v, f),
    tv = Math.tan((fov * Math.PI) / 360),
    th = (tv * 9) / 16
  return [(dot(v, r) / (z * th) + 1) * 270, (1 - dot(v, u) / (z * tv)) * 480, z]
}
const angles = (d) => [Math.atan2(d[2], d[0]), Math.atan2(d[1], Math.hypot(d[0], d[2]))]
const fromAngles = ([yaw, pitch]) => [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)]
const unwrap = (a, ref) => {
  while (a - ref > Math.PI) a -= 2 * Math.PI
  while (a - ref < -Math.PI) a += 2 * Math.PI
  return a
}
// Yaw and pitch that put world point p at virtual screen point (sx, sy) for a camera at pos with this fov.
export function aimFor(pos, p, sx, sy, fov) {
  let a = angles(sub(p, pos))
  const tv = Math.tan((fov * Math.PI) / 360),
    th = (tv * 9) / 16
  for (let i = 0; i < 8; i++) {
    const at = add(pos, fromAngles(a)),
      [x, y] = project(pos, at, fov, p)
    a = [a[0] + Math.atan(((x - sx) / 270) * th) * 0.9, a[1] - Math.atan(((y - sy) / 480) * tv) * 0.9]
  }
  return a
}
const blendA = (A, B, k) => [A[0] + (unwrap(B[0], A[0]) - A[0]) * k, A[1] + (B[1] - A[1]) * k]
const atOf = (pos, a) => add(pos, mul(fromAngles(a), 60))

// ---------- hook-portal ----------
// The 100-type car on the south (westbound) track: body centre at s0 on frame 0, so its nose (7.8 m ahead) is just out
// of the portal face on frame 0. 0.65 m a frame is about 70 km/h.
export const CAR = { v: 0.65, s0: -7.4, half: 7.8, o: -1.8 }
export const carS = (f) => CAR.s0 + CAR.v * f
// The onlooker on the south bank of the open cut, in the clear pocket of lawn between the fence and the garden sheds,
// where the car passes him in frames 36-60.
export const MAN = { s: 24.6, o: -7.1 }
export const manP = () => ground(MAN.s, MAN.o)
export const FACE_H = 1.455
export const faceP = () => {
  const P = manP()
  return [P[0], P[1] + FACE_H, P[2]]
}
// A point on the car body at window height, ds metres from its centre, kept on the body and out of the portal.
export function carPoint(f, ds = 0) {
  const c = carS(f),
    s = Math.min(Math.max(c + ds, c - CAR.half + 1), c + CAR.half - 1)
  return L(Math.max(s, 0.6), CAR.o, RAIL_Y + 2.45)
}
// The store's third floor, where the line goes in (the arch on its east face), and the portal mouth centre.
export const FAR = L(221.7, 0, 28.6)
export const MOUTH = L(0, 0, RAIL_Y + 2.25)

// Frame 0 to 40: low in the air over the south wall of the cut, looking east into the portal; a slow creep, then
// the push starts.
const OPEN = { s: 48.0, o: -5.6, y: 29.8, fov: 75 }
function openCam(f) {
  const pos = L(OPEN.s - 0.09 * f - 0.004 * f * f, OPEN.o - 0.01 * f, OPEN.y + 0.004 * f)
  const fov = OPEN.fov - 0.1 * f
  return { pos, A: aimFor(pos, MOUTH, 272, 400, fov), fov }
}
// The pivot rig from frame 17: the camera rides on the far side of the onlooker from what he watches, so he is in
// front and the car passes behind him; yaw is the direction from him to the watched point (the car, then the store's
// third floor), D the distance behind his face, side the shift to screen right, up the height over his face.
const angleTo = (A, B) => Math.atan2(B[2] - A[2], B[0] - A[0])
export const RIG = { lean0: 52, lean1: 74 }
export function watchYaw(f) {
  const P = manP(),
    car = angleTo(P, carPoint(f)),
    far = unwrap(angleTo(P, FAR), car)
  return car + (far - car) * ss((f - RIG.lean0) / (RIG.lean1 - RIG.lean0))
}
const K = (keys, f) => pchip(keys, f)
// D is a little shorter through the swing (was 5.6, 4.5, 5.0 at 36, 46, 56) so the onlooker and his count hand stay
// the same size on screen under the wider lens of FOV_K.
const D_K = [[17, 14], [36, 5.45], [46, 4.05], [56, 4.4], [70, 6.6], [89, 7.0]]
const UP_K = [[17, 1.6], [36, 0.6], [46, 0.45], [56, 0.6], [70, 1.1], [89, 1.2]]
const SIDE_K = [[17, 0.8], [36, 0.2], [52, 0], [70, -0.55], [89, -0.65]]
const FX_K = [[17, 400], [36, 330], [52, 300], [70, 352], [89, 372]]
const FY_K = [[17, 470], [36, 500], [52, 505], [70, 535], [89, 540]]
// The lens holds a little wider (about 53-54 degrees) through the fast part of the swing and pushes in to 46 as it
// settles, so the towered store is already in frame on 'floor?' (frame 59) and the background moves fewer pixels
// a frame than it did at 48 degrees.
const FOV_K = [[17, 73.3], [36, 54], [56, 53.5], [62, 50.5], [70, 46], [89, 44.5]]
function rigCam(f, corr = 0) {
  const face = faceP(),
    yaw = watchYaw(f) + corr,
    dir = [Math.cos(yaw), 0, Math.sin(yaw)],
    right = [-dir[2], 0, dir[0]],
    D = K(D_K, f),
    pos = add(add(sub(face, mul(dir, D)), mul(right, K(SIDE_K, f))), [0, K(UP_K, f), 0]),
    fov = K(FOV_K, f)
  return { pos, A: aimFor(pos, face, K(FX_K, f), K(FY_K, f), fov), fov }
}
function portalCamRaw(f, corr) {
  const a = openCam(Math.min(f, 40)),
    k = ss((f - 17) / 23)
  if (k <= 0) return { pos: a.pos, at: atOf(a.pos, a.A), fov: a.fov }
  const b = rigCam(Math.max(f, 17), corr),
    pos = mix(a.pos, b.pos, k),
    fov = a.fov + (b.fov - a.fov) * k
  // Re-solve both aims from the blended position so neither target swims.
  const A0 = aimFor(pos, MOUTH, 272, 400, fov),
    A1 = aimFor(pos, faceP(), K(FX_K, f), K(FY_K, f), fov)
  return { pos, at: atOf(pos, blendA(A0, A1, k)), fov }
}
// Swing smoothing. The blend from the portal aim into the pivot rig used to stall the pan at frame 40 (4.0, then
// 2.7, then 6.8 degrees a frame by 50) before the car-following swing picked up. The rig's yaw gets a per-frame
// correction, solved once, so the camera's own heading follows one smooth single-peaked speed curve from frame a
// to 74 with the same start speed, the same total turn and the same settle.
// Review C7: the turn now starts building from frame 26 and holds near its peak from 44 to 52 instead of peaking at
// 49 and coasting, so more of it is done before 'floor?': the store's tower is in frame from about 58 (it used to
// enter at 63, after the count). The peak heading speed stays at or below the old 6.0 degrees a frame (5.9), and
// the background moves at most about 100 px a frame (was 114).
export const SWING = { a: 26, b: 74, keys: [[36, 0.82], [44, 1], [52, 0.98], [58, 0.6], [65, 0.18]] }
let CORR = null
const corrAt = (f) => {
  if (!CORR || f <= SWING.a || f >= SWING.b) return 0
  const i = Math.floor(f),
    t = f - i
  return CORR[i] + (CORR[i + 1] - CORR[i]) * t
}
const camYaw = (f, c) => yawOfCam(portalCamRaw(f, c))
function solveSwing() {
  const { a, b, keys } = SWING
  CORR = new Array(b + 2).fill(0)
  const Y = []
  for (let f = a - 2; f <= b + 1; f++) Y[f] = f === a - 2 ? camYaw(f, 0) : unwrap(camYaw(f, 0), Y[f - 1])
  const sg = Math.sign(Y[b] - Y[a]),
    total = Math.abs(Y[b] - Y[a]),
    v0 = Math.abs(Y[a] - Y[a - 1]),
    acc0 = Math.abs(Y[a] - Y[a - 1]) - Math.abs(Y[a - 1] - Y[a - 2]),
    v1 = Math.abs(Y[b + 1] - Y[b])
  // Speed at the half frame g - 0.5 for a peak P; the turn is the sum of these speeds.
  const speed = (P, g) => pchip([[a - 0.5, v0], ...keys.map(([n, w]) => [n, w * P]), [b + 0.5, v1]], g - 0.5, acc0, 0)
  const turn = (P) => {
    let sum = 0
    for (let g = a + 1; g <= b; g++) sum += speed(P, g)
    return sum
  }
  let lo = 0,
    hi = 0.5
  for (let i = 0; i < 60; i++) {
    const P = (lo + hi) / 2
    if (turn(P) < total) lo = P
    else hi = P
  }
  const P = (lo + hi) / 2
  let Ys = Y[a]
  for (let f = a + 1; f < b; f++) {
    Ys += sg * speed(P, f)
    // Secant on this frame's correction alone (each frame's heading depends only on its own correction).
    let c0 = 0,
      e0 = unwrap(camYaw(f, c0), Ys) - Ys,
      c1 = -e0,
      e1 = unwrap(camYaw(f, c1), Ys) - Ys
    for (let i = 0; i < 12 && Math.abs(e1) > 1e-7 && e1 !== e0; i++) {
      const c2 = c1 - (e1 * (c1 - c0)) / (e1 - e0)
      ;(c0 = c1), (e0 = e1), (c1 = c2), (e1 = unwrap(camYaw(f, c1), Ys) - Ys)
    }
    CORR[f] = c1
  }
}
export function portalCam(f) {
  if (!CORR) solveSwing()
  return portalCamRaw(f, corrAt(f))
}

// Standing soles for a camera looking along horizontal direction viewYaw (what stance() gives for that camera),
// fixed in the world so the feet never slide while the camera creeps.
export function solesFor(P, viewYaw, k, dir) {
  const r = [-Math.sin(viewYaw) * 19 * dir * k, 0, Math.cos(viewYaw) * 19 * dir * k]
  return [sub(P, r), add(P, r)]
}
// The onlooker re-plants his feet to stay square to the swinging camera: steps (one foot, then the other, a short
// lifted step each) at the given frames, each turning the stance to the camera's heading at the end of the step.
// Returns world sole points [a = -1, a = +1] and the lift (0..1) of each foot.
export function turnSoles(f, k, dir, P, yawAt, steps) {
  const at = (th) => {
    const r = [-Math.sin(th) * 19 * dir * k, 0, Math.cos(th) * 19 * dir * k]
    return [sub(P, r), add(P, r)]
  }
  const th = [yawAt(0), ...steps.map((s) => yawAt(s + 9))]
  for (let i = 1; i < th.length; i++) th[i] = unwrap(th[i], th[i - 1])
  const soles = at(th[0]),
    lift = [0, 0]
  steps.forEach((s, i) => {
    const A = at(th[i]),
      B = at(th[i + 1])
    for (const foot of [0, 1]) {
      const t0 = s + foot * 4,
        t = clamp01((f - t0) / 5)
      if (f >= t0) {
        const e = t * t * (3 - 2 * t)
        soles[foot] = mix(A[foot], B[foot], e)
        lift[foot] = Math.max(lift[foot], f < t0 + 5 ? Math.sin(Math.PI * t) : 0)
      }
    }
  })
  return { soles, lift }
}
export const yawOfCam = (v) => Math.atan2(v.at[2] - v.pos[2], v.at[0] - v.pos[0])
// The look-at point that puts world point p at virtual screen point (sx, sy) from pos with this fov.
export const aimAt = (pos, p, sx, sy, fov) => atOf(pos, aimFor(pos, p, sx, sy, fov))
