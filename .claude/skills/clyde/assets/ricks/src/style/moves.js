// Ricks acting, gag and camera moves. Pure functions of time, so any frame can be drawn on its own.
// f is a frame, t runs from 0 to 1. Cues are plain frame numbers set from the recording.
import { clamp01, cubic, snapPose } from './animationCurves.js'
import { RIG } from './styleTokens.js'

export const span = (f, a, b) => clamp01((f - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t
export const arc = (t) => (t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0) // up and down again: hops, throws, leaps

// ---- fear ----
export const tremble = (f, seed) => Math.sin(f * 2.1 + seed) * 0.6 + Math.sin(f * 3.7 + seed * 2) * 0.4 // scale by 0.02-0.03 heads
// Hiding. 1 is fully out of sight. He drops in 3 frames at take, his eyes creep back over peek, the rest over rise.
const soft = (x) => x * x * (3 - 2 * x)
export const ducked = (f, { take, peek, rise }, low) => (f < peek[0] ? 1 - (1 - span(f, take + 1, take + 4)) ** 2 : mix(1, low, soft(span(f, ...peek))) - low * soft(span(f, ...rise))) // low: how far down he still is while only his eyes show
export const stretch = (f, { take }) => [0.07, 0.12][f - take] ?? 0 // the two frames of alarm before he drops
export const proud = (f, { pop, take }) => snapPose(Math.max(0, f - pop)) * (1 - span(f, take + 1, take + 4)) // the hero pose the dive takes away
// A hat its owner has left behind: [height, tilt] for each frame. It is carried up, hangs, falls, lands on frame 6, rebounds.
export const HANG = [[0, 0], [0.07, 0], [0.12, 0], [0.15, 3], [0.14, 5], [-0.1, 3], [-0.62, 0], [-0.62, 0], [-0.55, -6], [-0.58, -3], [-0.62, 0]]
// The same as a pose's hat value, for a drop of any depth up to about 0.9. lift is how high his body is above where it
// started (negative once he drops) and drop is how far he ends up falling. Undefined once the hat is back on.
export const hatStays = (since, lift, drop = 0.62) => { const h = HANG[since]; return h && [((h[0] < 0 ? (h[0] * drop) / 0.62 : h[0]) - lift) / RIG.head.skin, h[1]] }

// ---- hands, feet and falls ----
// Turns every change of job into a five-frame move, so hands never jump. fn(f) returns a list of numbers.
export const calm = (fn, f) => { const all = [-2, -1, 0, 1, 2].map((k) => fn(f + k)); return all[0].map((_, i) => all.reduce((sum, v) => sum + v[i], 0) / 5) }
export const stride = (f, J = 0) => ((f + Math.floor(J * 6)) % 8 < 4 ? 1 : 2) // which running card. J is a figure's own number, 0 to 1
export const munch = (t, J) => { const n = 24 + Math.floor(J * 14); return t % n >= n - 6 ? 'bite' : 'chew' } // t counts from his last bite; everyone has his own pace
// One domino: over at tip, up again at up. down is 0 to 1 and bump is the little bounce when he lands.
export const topple = (f, tip, up) => ({ down: span(f, tip, tip + 11) ** 2 * (1 - cubic(span(f, up, up + 9))), bump: 0.06 * arc(span(f, tip + 11, tip + 17)) })

// ---- the flap sign ----
export const rattle = (since, size = 0.012) => Math.sin(since * 2.2) * size * Math.exp(-since / 3) // a board that has just been hit
// One entry per flap that lands, {f, n}, from runs of [first landing, last landing, from, to, pace]. Pace below 1 speeds
// up as it goes. A run faster than a flap a frame skips numbers.
export const flaps = (runs) => runs.flatMap(([a, b, from, to, pace = 1]) => {
  const n = Math.abs(to - from), at = new Map()
  for (let k = 1; k <= n; k++) at.set(Math.round(a + (b - a) * (n > 1 ? ((k - 1) / (n - 1)) ** pace : 0)), from + Math.sign(to - from) * k)
  return [...at].map(([f, n]) => ({ f, n }))
})
// The sign and the crank that drives it at frame f. fast lists [first frame, last frame, direction] where the crank blurs
// along at its own speed. After cut the count starts again from reset.
export const signDriver = (clicks, { first = 0, fast: spins = [], cut = Infinity, reset = first } = {}) => (f) => {
  const i = clicks.findLastIndex((c) => c.f <= f), last = clicks[i] ?? { f: -1000, n: first }, now = f >= cut && last.f < cut ? { f: 0, n: reset } : last, next = clicks[i + 1], lead = next ? Math.min(4, next.f - now.f - 1) : 0,
    fall = lead > 0 && f > next.f - lead ? ((f - next.f + lead) / lead) ** 1.7 : 0,
    fast = spins.find(([a, b]) => f >= a && f < b), slow = next ? Math.min(7, next.f - now.f) : 1, u = next ? cubic(span(f, next.f - slow, next.f)) : 0, TAU = Math.PI * 2
  return {
    from: now.n, to: fall ? next.n : now.n, fall: fall || [1, 0.9, 0.96][f - now.f] || 1, since: f - now.f,
    angle: Math.PI / 2 + (fast ? fast[2] * TAU * Math.round((fast[1] - fast[0]) / 7) * ((f - fast[0]) / (fast[1] - fast[0])) : -TAU * u),
    effort: fast ? 0.6 + 0.4 * Math.sin(f * 0.9) : arc(u),
  }
}

// ---- the camera ----
// One blow, felt by the camera itself: five frames, each the other way. Use it once or twice in a film.
const JOLT = [0.07, -0.055, 0.035, -0.02, 0.01]
export const jolt = (p, since) => { const d = JOLT[since] ?? 0; return { ...p, pos: [p.pos[0] + d, p.pos[1], p.pos[2]], at: [p.at[0] + d, p.at[1], p.at[2]] } }
// From pose a to pose b. Distance shrinks by equal ratios, so the zoom speed looks even. Ease t with cubic().
export const travel = (a, b, t) => {
  const dir = (p) => p.at.map((v, i) => v - p.pos[i]), pos = [mix(a.pos[0], b.pos[0], t), a.pos[1] * (b.pos[1] / a.pos[1]) ** t, a.pos[2] * (b.pos[2] / a.pos[2]) ** t], [da, db] = [dir(a), dir(b)]
  return { pos, at: pos.map((v, i) => v + mix(da[i], db[i], t)), fov: mix(a.fov, b.fov, t) }
}
