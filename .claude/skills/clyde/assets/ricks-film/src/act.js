// Beats 2 to 12 as one unbroken take (STORYBOARD.md). f is the film's frame. Every cue comes from timelineBeats.js.
import * as T from 'three'
import { cam, camera } from './world.js'
import { contact } from './style/environmentLayers.js'
import { captain, warden, smith } from './style/cast.js'
import { framing } from './style/cameraDirector.js'
import { SIGN, duckShadow } from './style/signProps.js'
import { breathe, cubic, go, hash, pick } from './style/animationCurves.js'
import { arc, calm, jolt, mix, munch, rattle, signDriver, span, stride, topple, travel, tremble } from './style/moves.js'
import { chalk, createArmy, crumbs, helmetPot, roll } from './style/crowd.js'
import { buildCrossing, CRANE, fitSun, WATER } from './style/bridge.js'
import { createFlock, heroDuck, spots, wingWipe } from './style/flock.js'
import { buildCast, gripAt, guard } from './stage.js'
import { CLICKS, CUE, CUT } from './timelineBeats.js'

const TAU = Math.PI * 2

// ---- the number and the crank ----
const FAST = [[842, 886, -1], [1262, 1331, -1], [2200, 2254, 1]] // the crank blurs along at its own speed here, first frame to last
export const signAt = signDriver(CLICKS, { first: 3, fast: FAST, cut: CUT, reset: 2 })

// ---- the camera: hero framing, then the one crane ----
const zoom = go(1.08, [362, 40, 1], [CUE.swing[0], 42, 1.1], [738, 44, 1], [796, 56, 1.15], [888, 26, 1], [1264, 38, 1.12], [1348, 34, 1]),
  panX = go(0, [362, 40, 0.35], [CUE.swing[0], 42, -1.05], [738, 44, -0.1], [796, 56, -0.05], [888, 26, 0])
export function cameraAt(f) {
  let p = framing({ zoom: zoom(f), x: panX(f) })
  p = jolt(p, f - CUE.gong)
  if (f > CUE.crane[0]) p = travel(p, CRANE.wide, cubic(span(f, ...CUE.crane)))
  if (f > CUE.sink[0]) p = travel(CRANE.wide, CRANE.low, cubic(span(f, ...CUE.sink)))
  if (f > 2206) p = travel(CRANE.low, framing(), cubic(span(f, 2206, 2290)))
  return p
}

// ---- the armies ----
const ROWS = [-1.1, -1.75, -2.4, -3.0],
  ranks = (n, z, x, gap) => Array.from({ length: n }, (_, k) => [x + k * gap + (hash(k * 3 + z) - 0.5) * 0.06, z]),
  called = { 1: [...ranks(5, -1.3, 1.7, 0.45), ...ranks(5, -2.5, 2, 0.42)], [-1]: [...ranks(7, -1.3, 0.8, 0.5), ...ranks(7, -2.1, 1.05, 0.5), ...ranks(6, -2.9, 0.8, 0.5)] }, // the first ten and twenty, spread out so they read, and clear of the Smith's cap
  outer = ROWS.flatMap((z, r) => Array.from({ length: 13 }, (_, k) => [1.32 + (r % 2) * 0.36 + k * 0.74 + (hash(r * 13 + k) - 0.5) * 0.14, z])).sort((a, b) => a[0] - b[0]),
  centre = { 1: [[0.5, -2.4], [1.72, -1.95], [0.62, -3.0]], [-1]: [[0.45, -2.4], [1.05, -1.95], [0.78, -3.0]] }, // later arrivals squeeze in behind the sign
  front = [1.7, 3.2].flatMap((z, r) => Array.from({ length: 9 }, (_, k) => [3.7 + r * 0.4 + k * 0.8 + (hash(k * 7 + r) - 0.5) * 0.2, z])) // only the wide view sees these
const muster = (side, first, later) => { // [x, z, frame he arrives]
  const by = (list, [a, b]) => list.map(([x, z], i) => [x, z, Math.round(mix(a, b, i / list.length))]), rest = [...outer.filter(([x, z]) => (side < 0 || x > 1.75) && called[side].every(([a, b]) => Math.hypot(x - a, (z - b) * 1.5) > 0.45)), ...front], late = rest.sort((a, b) => a[0] - b[0]).splice(-12)
  return [...by(called[side], first), ...by([...centre[side], ...rest.splice(0, 7)], later), ...rest.map(([x, z]) => [x, z, CUE.crane[0]]), ...by(late, [CUE.squeeze[0], CUE.squeeze[1] + 8])]
}
const ARMY = { 1: muster(1, CUE.ten, CUE.more), [-1]: muster(-1, CUE.twenty, CUE.more) }
function guardAt(f, side, i) {
  const [sx, row, join] = ARMY[side][i], z = row + i * 0.004 + (side > 0 ? 0.002 : 0), J = hash(i * 3.7 + side * 11), t = f - join, dash = join > 1590 ? 30 : 12, bite = side > 0 ? CUE.bite1 : CUE.bite2, X = side * sx, lead = sx < 3.4 && z > -2
  if (t < 0) return null
  if (t < dash) return { x: X + side * (dash > 12 ? 6 : 4.4) * (1 - t / dash), y: Math.abs(Math.sin(t * 0.8)) * 0.12, z, pose: 'run' + stride(f, J) }
  const s = { x: X, y: 0, z, pose: 'stand', squash: 1 - 0.1 * Math.exp(-(t - dash) / 2) + 0.012 * Math.sin(f * 0.11 + J * 6) }
  const laid = CUE.down + J * 26, armed = CUE.swarm[0] + J * 24
  if (f < laid) { // a snack never stops
    const first = Math.round(join < 790 ? bite - 2 + J * 5 : join + dash + J * 10)
    return { ...s, pose: f < first - 13 ? 'stand' : f < first - 5 ? 'chew' : f < first + 4 ? 'bite' : munch(f - first - 4, J), y: Math.abs(Math.sin(f * 0.35 + J * 6)) * 0.015 }
  }
  if (f < laid + 11) return { ...s, pose: f < laid + 6 ? 'lay' : 'doff' } // fork down, then helmet off
  if (f < CUE.tip + J * 4) return { ...s, pose: (f + J * 40) % 40 < 7 + J * 8 ? 'lunch1' : 'lunch2' }
  if (f < CUE.crumbs[1] + J * 3) return { ...s, pose: 'tip', y: 0.08 * arc(span(f, CUE.tip, CUE.tip + 10)) }
  if (f < CUE.freeze + 1) return { ...s, pose: 'lunch2' }
  if (f < armed) return { ...s, pose: 'gulp' }
  if (f < armed + 9) return { ...s, pose: f < armed + 5 ? 'don' : 'drop' } // and back on again
  if (f < CUE.charge + J * 5) return { ...s, pose: 'shock', x: X + Math.sin(f * 2.3 + J * 9) * 0.02 }
  if (f < CUE.surge + J * 6) return { ...s, pose: 'charge', y: 0.05 * Math.abs(Math.sin(f * 0.5 + J)) }
  const brake = CUE.land + 1 + J * 4, up = CUE.getUp[0] + J * 14, back = span(f, up + 9, up + 27), x = X - side * (lead ? 0.75 : 0.35) * cubic(span(f, CUE.surge, brake + 5)) * (1 - cubic(back))
  if (f < brake) return { ...s, x, pose: 'run' + stride(f, J), y: Math.abs(Math.sin(f * 0.8 + J * 3)) * 0.1 }
  const tip = CUE.dominoes[0] + (sx - 0.8) * 5
  if (lead && f >= tip && f < up + 9) { // backward, away from the middle, one after the other
    const { down, bump } = topple(f, tip, up)
    return { ...s, x, y: 0.28 * down + bump, pose: 'fall', tilt: -side * 1.25 * down }
  }
  if (f < CUE.dominoes[0] + J * 10) return { ...s, x, pose: 'brake' }
  if (f < CUE.squeeze[0] + J * 14) return { ...s, x, pose: 'huh', y: back > 0 && back < 1 ? Math.abs(Math.sin((f - up - 9) * 0.52)) * 0.07 : 0 }
  const hop = f - CUE.jump - J * 5
  if (hop < 0) return { ...s, pose: munch(f + Math.floor(J * 60), J) }
  if (hop < 30) return { ...s, pose: 'shock', y: 0.7 * arc(hop / 11) }
  const leave = CUE.leave[0] + J * 26
  if (f < CUE.lower[0] + sx * 7) return { ...s, y: 0.22 * arc((f - CUE.raise - J * 6) / 9) }
  if (f < leave) return { ...s, pose: f < CUE.lower[0] + sx * 7 + 14 ? 'drop' : 'sorry' }
  return sx + (f - leave) * 0.17 > 16 ? null : { ...s, x: X + side * (f - leave) * 0.17, pose: 'walk' + stride(f, J), flip: true, y: Math.abs(Math.sin(f * 0.4 + J * 5)) * 0.06 }
}

// ---- ducks that only show as shadows ----
const FLIGHTS = [
  ...CLICKS.filter((c) => c.f >= 530 && c.f <= 566).map((c) => c.f - 15),
  ...CLICKS.filter((c, i) => c.f > 790 && c.f < 890 && i % 2).map((c) => c.f - 14),
  ...Array.from({ length: 84 }, (_, k) => CUE.swarm[0] - 4 + k * 0.97),
].map((start, k) => ({ start, k, x: mix(-1.7, 1.5, hash(k * 5.3)), drift: mix(-0.35, 0.35, hash(k * 2.9)), long: 20 + hash(k) * 6 }))
const POOL = 30

// A round, ragged flock. The last ten in the list, on its edge, are the ones that fly in late.
function raft(n) {
  const [x, z0, z1] = [WATER.x[1] + 0.9, WATER.z[0] - 0.5, WATER.z[1] + 0.7]
  return spots(Math.round(n * 1.3), { x: [-x, x], z: [z0, z1] }, 5)
    .map((p, i) => [p, Math.hypot(p[0] / x, (2 * p[1] - z0 - z1) / (z1 - z0)) + hash(i * 4.1) * 0.3]).sort((a, b) => a[1] - b[1]).slice(0, n).map(([p]) => p)
}

// ---- crumbs ----
const crumbList = [
  ...Array.from({ length: 54 }, (_, k) => ({ side: 1, born: mix(CUE.bite1, CUE.stream1[1] + 6, k / 54) })),
  ...Array.from({ length: 150 }, (_, k) => ({ side: k % 2 ? 1 : -1, born: mix(CUE.bite2, 890, k / 150) })),
].map((c, k) => ({ ...c, k }))
function drawCrumbs(bits, f) {
  for (const { side, born, k } of crumbList) { // off a roll, onto the deck, and along it toward us
    const t = f - born, [a, b, c] = [hash(k), hash(k * 1.7 + 3), hash(k * 2.3 + 9)], x0 = side * mix(1.2, 3, a), z0 = mix(-2.2, -0.9, b), s = (t - 9) / 26
    if (t < 0 || s > 1) continue
    if (s < 0) bits.set(x0, 2.05 * (1 - (t / 9) ** 2) + 0.05, z0, 0.035 + c * 0.03, t)
    else bits.set(mix(x0, side * mix(-0.3, 1.5, b), s), 0.04 + Math.abs(Math.sin(s * 10 + a * 6)) * 0.12 * (1 - s), mix(z0, 4.6, s ** 1.25), 0.035 + c * 0.03, t)
  }
  if (f >= CUE.crumbs[0] && f < CUE.crane[1]) for (let k = 0; k < 260; k++) { // every helmet emptied onto the deck, and most of it bounces on over the near edge
    const [a, b, c, d] = [hash(k * 1.1 + 40), hash(k * 1.9 + 41), hash(k * 2.7 + 42), hash(k * 3.3 + 43)], t = f - CUE.crumbs[0] - a * 9, side = k % 2 ? 1 : -1, air = span(t, 0, 11), run = k % 6 ? span(t, 11, 23) : 0, x0 = side * mix(0.4, 3.4, b), z = mix(0.7, 2.6, d)
    if (t > 0 && run < 1) bits.set(x0 * mix(1, mix(0.3, 0.9, c), air), air < 1 ? mix(1.85, 0.04, air) + 0.9 * arc(air) : 0.04 + 0.2 * Math.abs(Math.sin(run * 8)) * (1 - run), air < 1 ? mix(-1.2, z, air) : mix(z, 4.4, run), (0.045 + c * 0.04) * (1 - span(f, ...CUE.crane)), air * 7 + run * 7)
  }
  if (f >= CUE.pour[0] - 20 && f < CUE.pour[1] + 40) for (let k = 0; k < 330; k++) { // off the near edge and down to the river
    const [a, b, c] = [hash(k * 1.3 + 80), hash(k * 2.1 + 81), hash(k * 2.9 + 82)], t = f - mix(CUE.pour[0] - 18, CUE.pour[1], a), x = mix(-9.5, 9.5, b)
    if (t < 0 || t > 44) continue
    const s = Math.min(1, t / 16), fall = Math.max(0, t - 16)
    bits.set(x, 0.12 - 0.0105 * fall * fall, mix(2.5, 5.65, s) + fall * 0.04, 0.1 + c * 0.07, t)
  }
  bits.commit()
}

// ---- where the two rivals are and what they do ----
const MEN = [1.5, 1.86, 2.22, 2.58].map((x) => ['man', x, 1.2]),
  POTS = [...Array.from({ length: 12 }, (_, k) => [k < 10 ? 'helmet' : 'ghost', -1.15 - 0.34 * Math.floor(k / 2), k % 2 ? 1.06 : 1.42])],
  at = (list, k) => list[Math.max(0, Math.min(list.length - 1, k))],
  scratches = (f, cues) => cues.filter((c) => f >= c).length,
  strike = (f, cues) => { const c = cues.find((v) => f < v + 2 && f >= v - 4); return c === undefined ? 0 : (f - c + 1) / 3 } // -1 to 1 through each stroke
const C = {
  x: go(-1.97, [549, 17, -1.72], ...[1, 2, 3, 4].map((k) => [CUE.chalkHelmets[k * 2] - 5, 5, -1.72 - 0.34 * k]), [602, 14, -3.76], [736, 14, -2.7], [754, 26, -1.97], [CUE.surge, 11, -1.4], [CUE.land - 4, 14, 0.2], [CUE.gong + 1, 16, -1.42]),
  y: go(-0.9, [366, 14, -1.12], [CUE.none + 3, 10, -0.98], [CUE.ten[0] + 4, 5, -1.3], [500, 14, -1.0], [546, 14, 0], [760, 22, -0.06], [806, 40, -0.62], [890, 14, -0.06], [CUE.swarm[0], 10, -0.5], [CUE.armsUp - 3, 'snap', 0]),
  z: go(0, [549, 18, -2.35], [734, 14, -0.9], [754, 26, 0], [CUE.surge, 12, 1.5], [CUE.gong + 1, 16, 0.85]),
  lean: go(0, [CUE.surge, 6, 11], [CUE.land, 4, 0], [CUE.gong - 7, 5, 12], [CUE.gong, 3, -14], [CUE.gong + 22, 14, 0]),
  tilt: go(-7, [366, 14, -3], [546, 14, 0], [CUE.sweat - 2, 6, 5], [692, 5, -7], [706, 5, 6], [724, 6, 0], [CUE.askCaptain, 8, -5], [964, 5, 4], [1158, 6, -6], [1180, 8, 0], [CUE.gong, 3, -16], [CUE.gong + 10, 8, 10], [CUE.gong + 22, 10, 0]),
  face: pick('angry_scowl', [372, 'nervous_grimace'], [CUE.none + 3, 'neutral'], [CUE.ten[0] + 4, 'wide_eyed_shock'], [508, 'nervous_grimace'], [552, 'smug_grin'], [CUE.chalkHelmets[10] - 14, 'neutral'], [CUE.sweat - 3, 'wide_eyed_shock'], [CUE.sweat + 2, 'nervous_grimace'], [CUE.stamp - 12, 'angry_scowl'], [770, 'smug_grin'], [812, 'nervous_grimace'], [896, 'smug_grin'], [934, 'neutral'], [963, 'wide_eyed_shock'], [967, 'neutral'], [1034, 'happy_squint'],
    [1150, 'smug_grin'], [CUE.bite3, 'happy_squint'], [CUE.freeze, 'wide_eyed_shock'], [CUE.charge, 'angry_scowl'], [CUE.land + 1, 'wide_eyed_shock'], [CUE.sink[0], 'nervous_grimace'], [CUE.lower[0], 'happy_squint']),
  look: pick([1, 0.05], [372, [1, -0.3]], [CUE.none, [1, 0.2]], [548, [1, -0.1]], [604, [0.9, 0.2]], [630, [1, 0.5]], [CUE.sweat - 3, [0, 0]], [692, [-1, 0.1]], [706, [1, 0.1]], [720, [0, 0]], [CUE.stamp - 12, [1, 0.1]], [806, [1, -0.2]], [896, [1, 0.1]], [963, [1, 0]], [967, [-0.7, 0.4]], [1012, [0.6, 0]], [1150, [0.9, -0.3]], [1160, [1, 0.2]], [1205, [-0.5, 0]], [1228, [0.7, 0]], [CUE.freeze, [1, -0.1]], [CUE.land, [0.8, 0.5]], [CUE.gong + 4, [0, 0.2]], [CUE.second, [1, 0]], [CUE.asks, [1, 0.3]], [1500, [1, -0.3]], [1512, [1, 0.3]], [CUE.shrug, [1, 0.1]], [CUE.points + 4, [0.1, -0.5]]),
}
const W = {
  x: go(2.03, [366, 20, 2.02], ...[1, 2, 3].map((k) => [CUE.chalkMen[k] - 5, 5, 2.02 + 0.36 * k]), [484, 22, 2.05], [CUE.gong, 3, 2.24], [CUE.gong + 12, 14, 2.05]),
  y: go(-0.74, [364, 14, 0], [750, 6, 0.06], [756, 18, -0.55], [806, 40, -0.84], [890, 14, -0.05], [CUE.swarm[0] + 2, 10, -0.6], [CUE.charge - 4, 'snap', 0]),
  z: go(0, [366, 20, -2.3], [456, 14, -0.9], [484, 22, -0.05]),
  lean: go(0, [CUE.surge, 6, -9], [CUE.land, 6, 11], [CUE.gong - 4, 4, 0], [CUE.gong, 3, 13], [CUE.gong + 12, 12, 0]),
  tilt: go(7, [364, 14, 0], [CUE.none - 14, 8, -4], [CUE.none - 1, 'snap', 6], [456, 6, 0], [CUE.askWarden, 8, 5], [931, 5, -4], [1172, 8, 5], [1200, 8, 0]),
  face: pick('angry_scowl', [372, 'neutral'], [CUE.none - 2, 'wide_eyed_shock'], [CUE.whistle - 6, 'angry_scowl'], [494, 'smug_grin'], [CUE.twenty[0], 'wide_eyed_shock'], [896, 'neutral'], [929, 'wide_eyed_shock'], [934, 'neutral'], [1034, 'happy_squint'], [CUE.toss - 2, 'wide_eyed_shock'], [CUE.catch + 3, 'happy_squint'], [CUE.freeze, 'wide_eyed_shock'], [CUE.charge, 'angry_scowl'], [CUE.land + 1, 'wide_eyed_shock'], [CUE.lower[0] - 10, 'nervous_grimace'], [CUE.lower[0] + 24, 'happy_squint']),
  look: pick([-1, 0.05], [390, [-1, -0.2]], [CUE.none - 16, [0.6, 0.1]], [CUE.none - 10, [-0.4, 0.1]], [CUE.none - 5, [-1, 0.1]], [CUE.whistle - 6, [0.8, 0.2]], [508, [-1, 0.1]], [929, [-1, 0]], [936, [0.7, 0.4]], [1012, [-0.6, 0]], [CUE.toss, [-1, 0.5]], [CUE.catch + 3, [-0.6, 0]], [CUE.freeze, [-1, -0.1]], [CUE.land, [-1, 0.5]], [CUE.second + 2, [-1, 0.4]], [1494, [-1, -0.3]], [1508, [-1, 0.4]], [CUE.shrug, [-1, 0]], [CUE.points + 4, [-0.1, -0.5]]),
}
const slip = go(0, [CUE.land - 1, 12, 0.85], [CUE.gong - 8, 7, 0]) // the crumbs take his feet and he slides on his back under the duck
const forkHeld = go(1, [546, 12, 0], [734, 8, 1], [CUE.down, 10, 0], [1372, 6, 1]), forkAngle = go(-0.17, [734, 8, -0.05], [CUE.charge - 3, 'snap', -0.62]), forkRest = (f) => (f < 900 ? [-3.21, 2.3, -2.42, 0.1] : [-2.62, 2.2, -0.45, -0.07]),
  trayHeld = go(1, [364, 12, 0], [502, 10, 1], [CUE.down + 4, 10, 0], [1296, 8, 1], [CUE.lower[0] - 12, 12, 0]), trayRest = (f) => (f > CUE.lower[0] - 14 ? [1.6, 0.05, 1.7] : [2.5, 0.6, 0.42]), trayOut = go(0, [CUE.charge, 8, 0.5], [CUE.surge, 12, 1], [CUE.gong + 20, 16, 0])

// Where the hands are: [front x, front y, back x, back y]. Each job is written plainly and calm()
// turns every change of job into a five-frame move.
const during = (f, a, b) => f >= a && f < b
const chewC = (f) => (during(f, CUE.helmetsOff, CUE.toss - 12) || during(f, CUE.bite3 - 4, CUE.freeze) ? Math.max(0, Math.sin((f - CUE.bite3) * 0.21 + 1.6)) : 0),
  chewW = (f) => (during(f, CUE.bite3 - 4, CUE.freeze) ? Math.max(0, Math.sin((f - CUE.bite3) * 0.19 + 1.6)) : 0)
function armsC(f) {
  const x = C.x(f), up = C.y(f) > -0.3, chew = chewC(f), n = scratches(f + 4, CUE.chalkHelmets) - 1, mark = at(POTS, n)
  let front = [0.5, up ? 1.85 : 2.7], back = [-0.2, 1.5]
  if (forkHeld(f) < 0.5) front = during(f, 560, 668) ? [mark[1] - x + (n < 10 ? -0.06 : 0.14), mark[2] + (n < 10 ? 0.1 : 0.35) + strike(f, CUE.chalkHelmets) * 0.12] : f < 760 ? [0.42, 1.5] : [mix(0.42, 0.14, chew), mix(1.95, 2.42, chew)]
  if (during(f, CUE.askCaptain, CUE.askCaptain + 18)) back = [-0.92, 2.95]
  if (during(f, CUE.askCaptain + 18, 1012)) back = [-0.24 + Math.cos(f * 0.5) * 0.06, 2.5 + Math.sin(f * 0.5) * 0.06] // twirls his moustache instead
  if (during(f, CUE.toss - 5, CUE.toss + 9)) front = [0.78, 2.75]
  if (during(f, CUE.armsUp - 3, 1370)) [front, back] = [[0.62, 3.05], [-0.62, 3.05]]
  if (during(f, CUE.land, CUE.asks - 2)) [front, back] = [[0.75, f < CUE.gong ? 2.4 : 2], [-0.75, 2.3]]
  if (f >= CUE.asks - 2) front = f < 1530 ? [0.84, 2.72] : [0.42, 1.5]
  const h = forkHeld(f)
  if (h > 0 && h < 1) front = [Math.max(-0.7, mix(forkRest(f)[0] - x, 0.5, h)), 1.9] // the hand goes with the fork
  return [...front, ...back]
}
function armsW(f) {
  const x = W.x(f), chew = chewW(f), out = trayOut(f), mark = at(MEN, scratches(f + 4, CUE.chalkMen) - 1)
  let front = [mix(-0.3, -0.62, out), mix(1.9, 2.5, out)], back = [0.27, f < 372 ? 1.9 : 1.5]
  if (trayHeld(f) < 0.5) front = during(f, 376, 416) ? [mark[1] - x + 0.06, mark[2] + 0.12 + strike(f, CUE.chalkMen) * 0.2] : during(f, CUE.none - 18, CUE.none - 2) ? [-0.24, 2.92] : during(f, CUE.whistle - 4, CUE.whistle + 12) ? [-0.08, 2.5] : f > CUE.catch ? [mix(-0.42, -0.14, chew), mix(1.95, 2.42, chew)] : [-0.36, 1.5]
  if (during(f, CUE.toss - 4, CUE.catch + 3)) [front, back] = [[-0.5, 2.75], [0.05, 2.7]]
  if (during(f, CUE.askWarden, 931)) back = [0.92, 2.95]
  if (during(f, 931, 1012)) back = [0.12, 2.28 - 0.14 * Math.sin((f - 931) * 0.22)] // smooths his whiskers instead
  const h = trayHeld(f), rest = trayRest(f)
  if (h > 0 && h < 1) front = [mix(rest[0] - x, -0.3, h), Math.max(1.05, mix(rest[1] - W.y(f), 1.9, h))] // and with the tray
  return [...front, ...back]
}

export function act(film) {
  const cast = buildCast(film), { scene, P, tick, capt, ward, maker, board, fork, tray, wall, flyby, toSun } = cast,
    armies = [1, -1].map((side) => [side, createArmy(scene, P, side, ARMY[side].length)]), bits = crumbs(scene, P, 420),
    men = chalk(scene, MEN), pots = chalk(scene, POTS), shadows = Array.from({ length: POOL }, () => duckShadow(toSun)),
    pot = helmetPot(P, 1), breadC = roll(P, true), breadW = roll(P, true), whole = roll(P),
    crossing = buildCrossing(scene, P), flock = createFlock(scene, P, 240), river = raft(212), drakes = [heroDuck(P), heroDuck(P)], wipe = wingWipe(P),
    blobs = [0, 1].map(() => contact(scene, 0, 0, 1.05, 0.4))
  flyby.group.visible = false
  scene.add(...shadows.map((s) => s.group), pot, breadC, breadW, whole, ...drakes, wipe.group)
  // The glint on the fork tip: a four-point star.
  const star = new T.Mesh(new T.ShapeGeometry(new T.Shape(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU, r = i % 2 ? 0.07 : 0.42; return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r) }))), new T.MeshBasicMaterial({ color: '#f4feff', toneMapped: false }))
  star.userData.outline = false
  scene.add(star)
  const top = SIGN.y + SIGN.h / 2, loaf = [-0.42, top + 0.13, 0.32] // where the thrown roll ends up

  return (u, d, sc, f) => {
    const p = cameraAt(f), wide = f > CUE.crane[0]
    camera(p.pos, p.at, p.fov)
    tick(f)
    crossing.group.visible = wide
    if (wide) crossing.tick(f)
    fitSun(scene, mix(8, 18, span(p.pos[2], 9, CRANE.wide.pos[2]))) // the shadow box grows with the view

    // The number and the man who turns it.
    const s = signAt(f), n = f - CUE.slam
    board.show(s.from, s.to, s.fall)
    board.turn(s.angle)
    board.group.rotation.z = s.since < 12 ? rattle(s.since, n >= 0 && n < 12 ? 0.02 : 0.007) : 0
    const grip = gripAt(cast, p, s.angle), wave = Math.min(1, arc(span(f, CUE.wave - 4, CUE.no + 14)) * 5),
      shrug = Math.min(1, arc(span(f, CUE.shrug, CUE.points + 2)) * 4), points = cubic(span(f, CUE.points, CUE.points + 8)) * (1 - cubic(span(f, 1660, 1680))), free = Math.max(wave, shrug, points),
      open = wave ? [0.72 + Math.sin(f * 0.75) * 0.2, 2.98] : points > 0.05 ? [0.5, 1.9] : [0.62, 2.62], hold = free > 0.02 ? [0, 1].map((i) => mix(grip[i], open[i], free)) : grip
    maker.pose(f, {
      face: pick('happy_squint', [CUE.stream1[0], 'delighted'], [572, 'happy_squint'], [800, 'delighted'], [884, 'happy_squint'], [CUE.sees, 'wide_eyed_shock'], [CUE.haul[0] + 3, 'delighted'], [CUE.freeze + 4, 'happy_squint'], [CUE.swarm[0], 'delighted'], [CUE.slam + 4, 'happy_squint'], [CUE.land, 'delighted'], [CUE.asks + 14, 'neutral'], [CUE.points, 'happy_squint'], [CUE.arrive[0], 'delighted'], [1726, 'happy_squint'])(f),
      mouth: f >= CUE.sees && f < CUE.haul[0] + 3 ? 'o' : undefined,
      look: pick([-0.15, -0.2], [CUE.ten[0], [1, 0.1]], [CUE.stream1[0], [-0.4, -1]], [572, [0, 0]], [CUE.twenty[0], [-1, 0.1]], [800, [-0.3, -1]], [CUE.wave - 6, [0, -0.6]], [CUE.no + 14, [0, 0]], [CUE.sees, [0, -1]], [CUE.swarm[0], [-0.4, -1]], [CUE.land, [-0.7, -0.2]], [CUE.asks, [-1, 0]], [CUE.points, [0, -0.8]])(f),
      lean: -5 * s.effort + 6 * wave * Math.sin(f * 0.37) * 0.4, tilt: 4 * s.effort + shrug * 7, bob: breathe(f, smith.seed).bob - 0.13 * s.effort,
      front: { target: hold, bend: 1, held: free < 0.02 }, back: { target: [mix(-0.33, -0.86, shrug), mix(1.5, 2.12, shrug)], bend: -1 }, feet: [[-0.24, 0], [0.22, 0.02]],
    })

    // The armies, their crumbs and the ducks those bring.
    for (const [side, list] of armies) list.forEach((g, i) => { const st = guardAt(f, side, i); st ? g.set(st) : g.hide() })
    drawCrumbs(bits, f)
    const flying = FLIGHTS.filter((v) => f >= v.start && f < v.start + v.long).slice(0, POOL)
    shadows.forEach((o, i) => {
      const v = flying[i]
      o.group.visible = !!v
      if (!v) return
      const t = (f - v.start) / v.long
      o.cast(v.x + v.drift * t, mix(-1.2, 4.4, 1.35 * t - 0.35 * t * t), v.drift * 0.3, 0.5 + 0.5 * Math.cos(f * 1.35 + v.k), 0.72 + hash(v.k * 3.1) * 0.22)
    })
    men.show(scratches(f, CUE.chalkMen))
    pots.show(scratches(f, CUE.chalkHelmets))

    // The Captain.
    const c = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, v(f)])), scared = ['nervous_grimace', 'wide_eyed_shock'].includes(c.face) && f < CUE.land,
      shake = (seed) => scared ? tremble(f, seed) : 0, walks = (v, a, b) => f > a && f < b && Math.abs(v(f + 1) - v(f - 1)) > 0.02,
      step = (on) => (on ? { feet: stride(f) === 1 ? [[-0.36, 0.12], [0.32, 0]] : [[0.24, 0.1], [-0.28, 0]] } : {}),
      stamp = [0, 0.1, 0.14, 0.09, 0.03][f - CUE.stamp + 3] ?? 0, leapC = 0.16 * arc(span(f, CUE.sweat - 4, CUE.sweat + 5)) + 0.18 * arc(span(f, CUE.jump, CUE.jump + 11)) + stamp * 0.4 + 0.12 * arc(span(f, CUE.slam, CUE.slam + 7))
    const stood = c.y > -0.3, munchC = chewC(f), forkAt = [c.x + 0.5, c.y + (stood ? 1.85 : 2.7) + stamp, c.z + 0.5], armC = calm(armsC, f), frontC = [armC[0], armC[1] + stamp], backC = [armC[2], armC[3]]
    capt.group.position.set(c.x + shake(1) * 0.024, c.y + leapC + slip(f) * 0.42, c.z)
    capt.group.rotation.z = slip(f)
    capt.pose(f, {
      face: c.face, look: c.look, tilt: c.tilt + shake(8), lean: c.lean, hat: [f >= CUE.gong && f < CUE.gong + 10 ? 0.3 * arc((f - CUE.gong) / 9) : 0, shake(4) * 2],
      mouth: munchC > 0.7 || (f >= CUE.askCaptain + 2 && f < 963) || (f >= CUE.asks && f < 1526 && f % 9 < 5) || (f >= CUE.armsUp && f < 1404 && f % 10 < 6) ? 'o' : undefined, bob: breathe(f, captain.seed).bob * (scared ? 0 : span(f, 360, 380)),
      ...step(walks(C.x, 548, 790) || walks(C.x, CUE.surge, CUE.land - 2) || walks(C.x, CUE.gong + 2, CUE.gong + 18)), ...(f >= CUE.land - 2 && f < CUE.gong ? { feet: [[-0.2, 0.05], [0.3, 0.12]] } : {}),
      front: { target: frontC, bend: -1, held: f >= CUE.charge && f < CUE.land + 4 }, back: { target: backC, bend: -1, over: during(f, CUE.askCaptain + 17, 1015) },
    })

    // His fork: in his hand, against a post, against the crates, and finally out of the picture.
    const held = forkHeld(f), rest = forkRest(f), gone = f - CUE.forkGone, slide = stood && f >= 545 ? 1.85 : 2.78
    fork.visible = gone < 16
    fork.position.set(mix(rest[0], forkAt[0], held), mix(rest[1], forkAt[1], held), held < 1 ? Math.min(mix(rest[2], forkAt[2], held), c.z - 0.1 + 0.6 * span(held, 0.93, 1)) : forkAt[2]) // behind him until it is in his hand
    fork.rotation.z = mix(rest[3], forkAngle(f), held) + (held > 0.9 ? shake(3) * 0.02 : 0)
    if (gone > 0) { fork.position.x = C.x(CUE.forkGone) + 0.5 - gone * 0.1; fork.position.y += gone * 0.5; fork.rotation.z += gone * 0.2 }
    fork.translateY(-mix(rest[1], slide, held))
    const g = (f - CUE.glint) / 8
    star.visible = g > 0 && g < 1
    if (star.visible) { fork.updateMatrixWorld(); star.position.copy(fork.localToWorld(new T.Vector3(0, 3.6, 0.12))); star.scale.setScalar(arc(g) * 1.1 + 0.01); star.rotation.z = g * Math.PI * 0.25 }
    const hit = f - CUE.gong // the same star marks the gong
    if (hit >= 0 && hit < 5) { star.visible = true; star.position.set(c.x + 1.02, 2.95, c.z + 0.2); star.scale.setScalar([1.5, 1.9, 1.6, 1, 0.5][hit]); star.rotation.z = hit * 0.2 }

    // The Warden.
    const w = Object.fromEntries(Object.entries(W).map(([k, v]) => [k, v(f)])), wary = ['nervous_grimace', 'wide_eyed_shock'].includes(w.face) && f > 740 && f < CUE.land, shiver = (seed) => wary ? tremble(f, seed) : 0,
      leapW = 0.22 * arc(span(f, CUE.none, CUE.none + 8)) + 0.12 * arc(span(f, CUE.whistle + 3, CUE.whistle + 11)) + 0.18 * arc(span(f, CUE.jump + 2, CUE.jump + 13)) + 0.12 * arc(span(f, CUE.slam + 1, CUE.slam + 8)),
      munchW = chewW(f), armour = trayHeld(f), out = trayOut(f), armW = calm(armsW, f), frontW = [armW[0], armW[1]], backW = [armW[2], armW[3]]
    ward.group.position.set(w.x + shiver(5) * 0.024, w.y + leapW, w.z)
    ward.pose(f, {
      face: w.face, look: w.look, tilt: w.tilt + shiver(9), lean: w.lean, mouth: munchW > 0.7 || (f >= CUE.whistle - 2 && f < CUE.whistle + 10) || (f >= CUE.askWarden + 2 && f < 929) ? 'o' : undefined, bob: breathe(f, warden.seed).bob * (wary ? 0 : span(f, 360, 380)),
      ...step(walks(W.x, 366, 510)), front: { target: frontW, bend: 1 }, back: { target: backW, bend: 1, over: during(f, 931, 1015) },
    })
    const ring = f >= CUE.gong ? Math.sin((f - CUE.gong) * 2.6) * 0.16 * Math.exp(-(f - CUE.gong) / 7) : 0, prop = trayRest(f)
    tray.position.set(mix(prop[0], w.x - 0.16 - out * 0.42, armour), mix(prop[1], w.y + leapW + (w.y > -0.3 ? 1.86 : 1.95) + out * 0.62, armour), mix(prop[2], w.z + 0.2 + out * 0.5, armour))
    tray.rotation.set(mix(f > CUE.lower[0] - 14 ? -1.5 : -0.25, -0.08, armour), -0.2 + ring - out * 0.3, shiver(7) * 0.025)
    blobs.forEach((b, i) => { const v = i ? w : c; b.position.set(v.x, 0.007, v.z + 0.04); b.scale.setScalar(Math.max(0.001, Math.min(1, Math.abs(v.z) / 0.6, (v.y + 0.8) / 0.6))) })

    // Bread: his roll, the half he shares, and the half that lands on the sign.
    const hand = (g, t, z) => [g.position.x + t[0], g.position.y + t[1] + 0.08, g.position.z + z]
    whole.visible = f > CUE.helmetsOff - 14 && f < CUE.toss - 8
    if (whole.visible) whole.position.set(...hand(capt.group, frontC, 0.64)), whole.scale.setScalar(Math.max(0.01, span(f, CUE.helmetsOff - 14, CUE.helmetsOff - 8)))
    breadC.visible = f >= CUE.toss - 8 && f < 1500
    const thrown = span(f, CUE.armsUp, CUE.rollLands), eaten = span(f, CUE.land + 6, CUE.asks + 10)
    if (f < CUE.armsUp) breadC.position.set(...hand(capt.group, frontC, 0.64))
    else breadC.position.set(mix(-1.4, loaf[0], thrown), mix(3.0, loaf[1], thrown) + 1.5 * arc(thrown) + (f >= CUE.rollLands ? 0.12 * arc(span(f, CUE.rollLands, CUE.rollLands + 7)) : 0), mix(0.6, loaf[2], thrown))
    breadC.rotation.z = f < CUE.armsUp ? 0.2 : thrown * TAU * 1.5
    breadC.scale.setScalar(Math.max(0.01, 1 - Math.floor(eaten * 5) / 5))
    const pass = span(f, CUE.toss, CUE.catch)
    breadW.visible = f >= CUE.toss - 8 && f < CUE.crane[1]
    breadW.scale.setScalar(1.001 - span(f, ...CUE.crane))
    breadW.rotation.y = Math.PI // the bitten side faces him
    if (f < CUE.toss) breadW.position.set(...hand(capt.group, frontC, 0.64))
    else if (f < CUE.catch) breadW.position.set(mix(-1.2, 1.62, pass), 2.75 + 1.15 * arc(pass), mix(0.6, 0.5, pass))
    else breadW.position.set(...hand(ward.group, frontW, 0.2))
    breadW.rotation.z = -pass * TAU
    const drop = f - CUE.freeze - 14
    if (drop > 0) breadW.position.set(1.6, Math.max(0.1, 1.98 - drop ** 2 * 0.02), 0.3) // out of his hand and down beside the jar

    // Ducks we can see: three on the wall until the guards come, then the two that end the war.
    wall.forEach((v, i) => {
      const t = span(f, CUE.slip + i * 4, CUE.slip + i * 4 + 9)
      v.visible = t < 1
      v.position.y = 1.85 + 0.25 * arc(t * 0.7) - 1.3 * t * t
      v.position.z = -3.5 - 0.7 * t
      v.rotation.z = t * 0.9
      v.userData.pose({ turn: f > 466 ? 0.2 : Math.sin(f * 0.05 + i * 2.1) > 0.3 ? 0.4 : -0.25, nod: Math.max(0, Math.sin(f * 0.09 + i * 1.7) - 0.7), wag: Math.sin(f * 0.9 + i) * (Math.sin(f * 0.07 + i * 3) > 0.75 ? 0.4 : 0) })
    })
    ;[[CUE.land, [0.02, top, 0.32], [0.5, 7.2, 1], 13], [CUE.second, [0.58, top, 0.32], [1.7, 7, 1.6], 10]].forEach(([land, spot, from, flight], i) => {
      const v = drakes[i], t = (f - land + flight) / flight
      v.visible = t > 0
      if (!v.visible) return
      const e = Math.min(1, t), s2 = f - land, off = Math.max(0, f - CUE.lift[0] - 14 - i * 9), still = s2 >= 0 && !off
      v.position.set(...spot.map((q, k) => mix(from[k], q, k === 1 ? e * (2 - e) : e)))
      v.rotation.y = Math.PI
      if (off) v.position.set(spot[0] - off * 0.1, spot[1] + off * 0.12 + off * off * 0.002, spot[2] + off * 0.05) // they leave with the rest
      const peck = i ? 0 : f > CUE.land + 5 && f < CUE.asks + 12 ? 0.5 - 0.5 * Math.cos((f - CUE.land - 5) * 0.62) : 0
      v.userData.pose({ fold: still ? cubic(span(f, land + 1, land + 7)) : 0, beat: Math.sin(f * 1.7), legs: still ? 1 - 0.7 * cubic(span(f, land + 4, land + 12)) : 1, peck, chew: f > CUE.asks + 12 ? Math.sin(f * 0.9) * 0.5 + 0.5 : 0, turn: i ? 0.5 : 0, nod: 0, wag: Math.sin(f * 0.9) * (s2 > 14 ? 0.35 : 0), squash: s2 >= 0 && s2 < 6 ? [1, 0.75, 0.35, 0, -0.06, 0][s2] : 0 })
    })

    // One tin pot rolls out of the heap and wobbles to a stop.
    {
      const t = span(f, CUE.dominoes[0] + 8, CUE.potStop - 2), e = 1 - (1 - t) ** 2, turn = (1 - e) * 9, s = Math.abs(Math.sin(turn))
      pot.visible = t > 0
      pot.position.set(mix(2.6, 0.95, e), 0.02 + Math.max(0.24 * s, 0.4 * s - 0.35 * Math.cos(turn)) + 0.5 * Math.abs(Math.cos(t * 7)) * (1 - t) ** 2, mix(-0.6, 1.45, e)) // the rim never goes through the deck
      pot.rotation.set(0.15 + Math.sin(f * 0.7 + 1) * 0.35 * Math.exp(-Math.max(0, f - CUE.potStop) / 9) * (t > 0.9 ? 1 : 0), 1, turn)
    }

    // The river.
    if (wide) {
      const gone = (J) => CUE.lift[0] + J * (CUE.lift[1] - CUE.lift[0])
      river.forEach(([x, z], i) => {
        const J = hash(i * 1.9 + 2), incoming = i >= 202 ? CLICKS.filter((q) => q.f >= CUE.arrive[0] && q.f <= CUE.arrive[1])[i - 202]?.f : 0, t = f - gone(J), bob = Math.sin(f * 0.08 + J * 20) * 0.035, flip = incoming ? x > 0 : J > 0.5
        if (incoming && f < incoming) {
          const e = (f - incoming + 30) / 30
          return e < 0 ? flock.hide(i) : flock.set(i, { x: x + (1 - e) * 11 * (flip ? 1 : -1), y: WATER.y + 8 * (1 - e) ** 1.4, z: z + (1 - e) * 2, pose: e > 0.7 ? 'glide' : (f + i) % 6 < 3 ? 'flapUp' : 'flapDown', flip })
        }
        const X = x + (flip ? -1 : 1) * t * 0.13, Y = WATER.y + 0.16 * t + 0.0016 * t * t, Z = z + t * 0.05, near = span(Math.hypot(X - p.pos[0], Y - p.pos[1], Z - p.pos[2]), 2, 4) // one that would fill the lens shrinks away
        if (t > 0) return t > 70 || !near ? flock.hide(i) : flock.set(i, { x: X, y: Y, z: Z, scale: near, pose: (t + (i % 3)) % 6 < 3 ? 'flapUp' : 'flapDown', flip })
        const late = i % 61 === 7 ? 14 + (i % 3) * 6 : J * 5, tail = f >= CUE.tails + late && f < 2176 + J * 14
        flock.set(i, { x, y: WATER.y + bob, z, pose: tail ? 'tail' : f < CUE.pour[0] + 26 + J * 20 ? (J * 7 % 1 < 0.8 ? 'up' : 'float') : (f * 0.02 + J * 9) % 3 < 1 ? 'up' : 'float', flip, tilt: tail ? Math.sin(f * 0.5 + J * 9) * 0.12 : 0 })
      })
    } else river.forEach((_, i) => flock.hide(i))
    flock.commit()
    wipe.group.visible = f >= CUE.wipe[0]
    if (wipe.group.visible) wipe.place(span(f, ...CUE.wipe), cam)
    return [guard('number', SIGN.at[0], SIGN.y, SIGN.at[2] + 0.15, wide ? 8 : 50)]
  }
}
