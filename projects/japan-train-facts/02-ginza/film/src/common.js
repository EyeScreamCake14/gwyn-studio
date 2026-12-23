// Story 2 · shared shot helpers: word frames, eases, cards, the one onlooker, camera moves and foot planting.
// Ported from the story 1 cartoon remake (01-takanawa/film-toon/src/shots.js) so both films act and move alike.
import { T, F, PI, scene, cam, camera, screen, player, clamp, s, sin, cos, fx, I } from './world.js'
import { inked } from './photoreal.js'
import WORDS from './words.js'
export const lerp = (a, b, k) => a + (b - a) * k,
  abs = Math.abs
export const COL = { ink: '#20192a', cream: '#efe1a8', green: '#2f5d3a', lemon: '#ffd83a', orange: '#f39a1e', sky: '#5872c6' }
export const guard = (name, x, y, z, r) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
}
// Frame of the n-th occurrence of a word (punctuation and case ignored), optionally within one shot.
export const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')
export function wf(word, shot, n = 0) {
  const hits = WORDS.filter((w) => norm(w[0]) === norm(word) && (!shot || w[3] === shot))
  if (!hits[n]) throw Error('No word "' + word + '" in ' + shot)
  return hits[n][1]
}
// Ease in over d frames starting at frame a (global F).
export const on = (a, d = 8) => clamp((F - a) / d)
export const ease = (a, d = 8) => s(0, 1, on(a, d))
// Small corner tag, top-left, clear of the caption dock and the Shorts UI. Keyed by its text, so the same tag
// on both sides of a dissolve stays put while the other overlays fade (src/film.js).
export function corner(text, alpha = 1) {
  const tag = () => {
    I.fade(alpha)
    I.label(text, 96, 118, text.length * 8.6 + 26, 15, '#ffffff', 5, COL.ink)
    I.end()
  }
  tag.key = 'corner ' + text
  fx.push(tag)
}
// A card in the upper third (white, ink outline), with an optional smaller source line below it.
export function card(text, sub, alpha = 1, y = 170) {
  if (alpha <= 0) return
  fx.push(() => {
    I.fade(alpha)
    I.label(text, 270, y, Math.min(470, text.length * 11.5 + 34), 20, '#ffffff', 6, COL.ink)
    if (sub) I.label(sub, 270, y + 36, Math.min(470, sub.length * 8.2 + 26), 14, '#fff3d6', 5, COL.ink)
    I.end()
  })
}
// One figure for the whole film: the curious onlooker (the same coat and hat in 1872 and today).
export const GUIDE = { j: 1 },
  ADULT = 0.74
// One hand style for every appearance: the same palette the pointing hand uses, so the hands never change between poses.
export const HANDS = {}
export function guide(contact = 0.38) {
  const f = inked(player('guide', ADULT, true, 2048), { contact })
  return Object.assign((x, y, z, o = {}, e) => f(x, y, z, { handPalette: HANDS, ...o }, e), f)
}
// Look and arm poses in actor units: [wristX, wristY, elbowX, elbowY].
export const ARMS = {
  shrug: { left: [-74, -64, -60, -40], right: [74, -64, 60, -40] },
  pockets: { pose: 'pockets' },
  showoff: { pose: 'cheer' },
  peer: { left: [-30, -36, -50, -52], right: [30, -36, 50, -52] },
}

export const mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export const ss5 = (k) => ((k = clamp(k)), k * k * k * (k * (k * 6 - 15) + 10))
export const outC = (k) => 1 - (1 - clamp(k)) ** 3
// Smooth trapezoid: speed eases up over the first ramp a (a fraction of the move), holds, and eases down over the
// last ramp b (the plan's 9-11 f ease-in and ease-out), so a long move peaks lower than smootherstep's 1.875x.
export function trapz(t, a, b = a) {
  t = clamp(t)
  const A = 1 - (a + b) / 2
  if (t < a) return (a * ((t / a) ** 3 - (t / a) ** 4 / 2)) / A
  if (t <= 1 - b) return (t - a / 2) / A
  const y = (1 - t) / b
  return 1 - (b * (y ** 3 - y ** 4 / 2)) / A
}
// A long move between two framings with a nearly even image speed: the distance to the aim shrinks on a power
// mean (p 0.2, close to geometric), and the aim, view direction and lens follow the distance, not the clock.
export function glide(a, b, k, p = 0.2) {
  const L0 = a.pos.map((v, i) => v - a.at[i]),
    L1 = b.pos.map((v, i) => v - b.at[i]),
    D0 = Math.hypot(...L0),
    D1 = Math.hypot(...L1),
    D = ((1 - k) * D0 ** p + k * D1 ** p) ** (1 / p),
    g = (D0 - D) / (D0 - D1),
    u0 = L0.map((v) => v / D0),
    u1 = L1.map((v) => v / D1),
    om = Math.acos(Math.min(1, Math.max(-1, u0[0] * u1[0] + u0[1] * u1[1] + u0[2] * u1[2]))),
    dir = u0.map((v, i) => (Math.sin((1 - g) * om) * v + Math.sin(g * om) * u1[i]) / Math.sin(om)),
    at = mixv(a.at, b.at, g)
  return { pos: at.map((v, i) => v + D * dir[i]), at, fov: lerp(a.fov, b.fov, g), roll: 0 }
}
// Ease with a cruise: sine ramps over the first and last r of the move, constant speed between
// (peak speed 1/(1-r) of the mean, against 1.875 for smootherstep).
export function cruise(t, r = 0.4) {
  t = clamp(t)
  const k = 1 / (1 - r)
  if (t < r) return k * (t / 2 - (r / (2 * PI)) * sin((PI * t) / r))
  if (t > 1 - r) return 1 - cruise(1 - t, r)
  return k * (t - r / 2)
}
// Camera keys [frame, pos, at, fov, easing, roll]. The easing names the segment that starts at that key:
// 'lin' for creep and tracking, 'out' for reveals that stop dead, anything else smootherstep.
export function keyed(keys, f = F) {
  let i = 0
  while (i < keys.length - 1 && keys[i + 1][0] <= f) i++
  const a = keys[i],
    b = keys[i + 1]
  if (!b || f <= a[0]) return { pos: a[1], at: a[2], fov: a[3], roll: a[5] ?? 0 }
  const t = (f - a[0]) / (b[0] - a[0]),
    k = a[4] === 'lin' ? t : a[4] === 'out' ? outC(t) : ss5(t)
  return { pos: mixv(a[1], b[1], k), at: mixv(a[2], b[2], k), fov: lerp(a[3], b[3], k), roll: lerp(a[5] ?? 0, b[5] ?? 0, k) }
}
// Monotone cubic through [frame, value] keys (Fritsch-Carlson), with the end slopes given: a move whose speed
// is continuous at every key and never overshoots.
export function pchip(keys, n, m0, m1) {
  const N = keys.length,
    d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0])),
    m = keys.map((_, i) => (i === 0 ? m0 : i === N - 1 ? m1 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))
  if (n <= keys[0][0]) return keys[0][1]
  let i = 0
  while (i < N - 2 && keys[i + 1][0] < n) i++
  if (n >= keys[N - 1][0]) return keys[N - 1][1] + m1 * (n - keys[N - 1][0])
  const h = keys[i + 1][0] - keys[i][0],
    t = (n - keys[i][0]) / h,
    t2 = t * t,
    t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1]
}
// A push creep of rate per frame, by narrowing the lens: the same framing a little tighter.
export const creep = (fov, frames, rate = 0.002) => fov / (1 + rate * frames)
// Snap a card or label on two frames before its word; it stays while its claim is on screen.
export const snap = (frame) => (F >= frame - 2 ? 1 : 0)
// The restyled onlooker, measured on the rig: head-skin width and face-centre height above the feet (metres).
export const HEAD = { d: 0.57, face: 1.455 }
// Frame the onlooker's face: frac is head height over frame height, faceY the face centre from the top.
// yaw is the direction from the figure to the camera (radians, 0 = +x, π/2 = +z); lift raises the camera.
export function onFace(P, { frac = 0.25, fov = 36, yaw = 0, lift = 0, faceY = 0.42, dx = 0 } = {}) {
  const H = HEAD.d / frac,
    d = H / (2 * Math.tan((fov * PI) / 360)),
    fy = P[1] + HEAD.face,
    at = [P[0] - dx * Math.sin(yaw), fy - (0.5 - faceY) * H, P[2] + dx * Math.cos(yaw)]
  return { pos: [P[0] + d * cos(yaw), at[1] + lift, P[2] + d * sin(yaw)], at, fov }
}
export const K_ = (f, v, ease) => [f, v.pos, v.at, v.fov, ease]
// Feet in world space for the inked rig. The card faces the camera, so its standing soles sit 19 actor units either
// side of the anchor along the camera's (horizontal) right: stance() gives those points for this frame's camera,
// [a = -1, a = +1]. plant() turns world sole points back into the rig's per-foot offsets (opt.feet), so a foot
// that is held at a world point never slides while the body or the camera moves. Call both after camera().
export function stance(fig, P, dir) {
  const r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize().multiplyScalar(19 * dir * fig.k)
  return [-1, 1].map((a) => [P[0] + a * r.x, P[1], P[2] + a * r.z])
}
export function plant(fig, P, dir, feet) {
  const [px, py] = screen(...P),
    r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(fig.k),
    unit = screen(P[0] + r.x, P[1] + r.y, P[2] + r.z)[0] - px
  return feet.map((w, i) => {
    const [x, y] = screen(...w)
    return [((x - px) / unit) * dir - (i ? 19 : -19), (y - py) / unit]
  })
}
// One smooth camera coordinate through four keys (frames f0-f3): a monotone cubic through the first three that
// enters a little faster and only decelerates (no bump), then from f2 to f3 a smootherstep blend from the line
// leaving f2 to the closing creep line (velocity vD) through f3, so speed and acceleration are continuous at
// f2 and f3 and the move peaks mid-segment, then a linear creep after f3.
export function settle(vals, frames, vD, f = F) {
  const hm = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b)),
    d = vals.slice(1).map((v, i) => (v - vals[i]) / (frames[i + 1] - frames[i])),
    vB = hm(d[1], d[2])
  if (f <= frames[2])
    return pchip(
      frames.slice(0, 3).map((n, i) => [n, vals[i]]),
      f,
      1.5 * d[0] - 0.5 * hm(d[0], d[1]),
      vB,
    )
  if (f >= frames[3]) return vals[3] + vD * (f - frames[3])
  const k = ss5((f - frames[2]) / (frames[3] - frames[2]))
  return (1 - k) * (vals[2] + vB * (f - frames[2])) + k * (vals[3] + vD * (f - frames[3]))
}
// A face changes in one frame on its word; the sweat drop is a recurring prop.
export function faceAt(list, fallback = 'calm') {
  let em = fallback
  for (const [f, e] of list) if (F >= f) em = e
  return em
}
// Thought bubble beside the head with a plain pictogram (ruler, coin, little locomotive). Neutral: never crossed out.
