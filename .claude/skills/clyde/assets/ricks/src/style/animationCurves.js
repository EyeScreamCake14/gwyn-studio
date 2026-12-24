// Pure functions of time: the same frame always gives the same pose, so frames can render in any order.
import { MOTION } from './styleTokens.js'
export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const cubic = (x) => ((x = clamp01(x)), x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
export const quint = (x) => ((x = clamp01(x)), x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2)
export const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }
// Gentle idle: a small vertical bob and head tilt, offset per figure so the cast never breathes in step.
export function breathe(f, seed = 0) {
  const a = (f / MOTION.breathe.period + hash(seed)) * Math.PI * 2
  return { bob: Math.sin(a) * MOTION.breathe.bob, tilt: Math.sin(a * 0.5 + seed) * MOTION.breathe.tilt }
}
// True during a 3-frame blink. Intervals run 2.5 to 4 s and differ per figure.
export function blinking(f, seed = 0) {
  const [lo, hi] = MOTION.blink.every
  let start = Math.floor(hash(seed + 0.5) * lo)
  for (let i = 0; start <= f; i++) {
    if (f < start + MOTION.blink.frames) return true
    start += Math.round(lo + hash(seed * 7 + i) * (hi - lo))
  }
  return false
}
// Pose change for a cartoon beat. f counts frames since it began. Returns 0 for the old pose and 1 for the new one.
// Below 0 winds up the opposite way; above 1 overshoots. A character's hands, lean and tilt all blend by this number.
export function snapPose(f) {
  const { anticipate, travel, settle } = MOTION.snap
  const WIND = 0.12, OVER = 0.12, t = f - anticipate, u = t - travel
  if (t < 0) return -WIND * Math.sin(clamp01(f / anticipate) * Math.PI / 2)
  if (u < 0) return -WIND + (1 + WIND + OVER) * (1 - (1 - t / travel) ** 2) // fastest on its first frame
  return u < settle ? 1 + OVER * Math.cos((u / settle) * Math.PI * 1.5) * (1 - u / settle) : 1
}
// A value that makes moves at set frames: go(first, [start, length, next], ...). Length 'snap' uses the cartoon snap.
// Values may be numbers or lists of numbers.
const blend = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t)
export const go = (first, ...moves) => (f) => moves.reduce((v, [at, len, to]) => (f <= at ? v : blend(v, to, len === 'snap' ? snapPose(f - at) : cubic((f - at) / len))), first)
// A choice that switches at set frames: pick(first, [frame, next], ...).
export const pick = (first, ...steps) => (f) => steps.findLast(([at]) => f >= at)?.[1] ?? first
