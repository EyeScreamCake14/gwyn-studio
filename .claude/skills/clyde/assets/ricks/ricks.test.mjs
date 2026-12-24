import test from 'node:test'
import assert from 'node:assert/strict'
import { blinking, breathe, cubic, quint, snapPose } from './src/style/animationCurves.js'
import { elbow } from './src/style/characterRig.js'
import { framing } from './src/style/cameraDirector.js'
import { present } from './src/photoreal.js'
import { HANG, calm, ducked, flaps, hatStays, jolt, signDriver, topple, travel } from './src/style/moves.js'
import { MOTION, CAMERA, RIG } from './src/style/styleTokens.js'
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

test('a reachable hand lands on its target and an unreachable one stops at full reach', () => {
  for (const target of [[0.7, 1.86], [-0.27, 1.45], [0.3, 2.0]])
    for (const bend of [1, -1]) assert.ok(dist(elbow([0.24, 2.16], target, RIG.arm, bend).hand, target) < 1e-9)
  const far = elbow([0, 0], [5, 0], RIG.arm, 1).hand
  assert.ok(far[0] < RIG.arm[0] + RIG.arm[1] && far[0] > 1.1)
})
test('bend picks the elbow side of a hanging arm', () => {
  assert.ok(elbow([0, 2], [0, 1.2], RIG.arm, 1).joint[0] > 0)
  assert.ok(elbow([0, 2], [0, 1.2], RIG.arm, -1).joint[0] < 0)
})
test('blinks last three frames and are 2.5 to 4 seconds apart', () => {
  for (const seed of [1, 2.6, 4.2]) {
    const starts = []
    for (let f = 1; f < 1800; f++) if (blinking(f, seed) && !blinking(f - 1, seed)) starts.push(f)
    assert.ok(starts.length > 10)
    for (const s of starts) assert.deepEqual([0, 1, 2, 3].map((k) => blinking(s + k, seed)), [true, true, true, false])
    starts.slice(1).forEach((s, i) => assert.ok(s - starts[i] >= MOTION.blink.every[0] && s - starts[i] <= MOTION.blink.every[1]))
  }
})
test('idle breathing stays within 2 percent of a head and eases hold their ends', () => {
  for (let f = 0; f < 400; f++) assert.ok(Math.abs(breathe(f, 3).bob) <= 0.02)
  for (const e of [cubic, quint]) assert.deepEqual([e(-1), e(0), e(0.5), e(1), e(2)], [0, 0, 0.5, 1, 1])
})
test('zoom 1 is the measured camera, and zoom changes distance but never the lens', () => {
  assert.deepEqual(framing().pos, CAMERA.pos)
  const near = framing({ x: -0.9, zoom: 1.32 })
  assert.ok(Math.abs(near.pos[2] - CAMERA.pos[2] / 1.32) < 1e-9 && near.fov === CAMERA.fov && near.at[0] === -0.9)
})
test('a pose snap starts on the old pose, ends on the new one and never flies far past either', () => {
  const { anticipate, travel, settle } = MOTION.snap
  assert.ok(Math.abs(snapPose(0)) < 1e-6)
  for (const f of [anticipate + travel + settle, 200]) assert.ok(Math.abs(snapPose(f) - 1) < 0.01)
  for (let f = 0; f < 60; f += 0.25) assert.ok(snapPose(f) >= -0.35 && snapPose(f) <= 1.35)
})
test('a sign counts one flap at a time and the crank arrives with it', () => {
  const list = flaps([[10, 10, 3, 4], [20, 40, 4, 9]]), sign = signDriver(list, { first: 3 })
  assert.deepEqual([list.length, list[0], list.at(-1)], [6, { f: 10, n: 4 }, { f: 40, n: 9 }])
  assert.deepEqual([sign(0).from, sign(9).from, sign(9).to, sign(10).from, sign(200).from], [3, 3, 4, 4, 9])
  assert.ok(sign(9).fall > 0.4 && sign(10).fall === 1)
})
test('a hat left behind stays level with where he was, then lands on his head at any depth', () => {
  const world = (since, lift, drop) => hatStays(since, lift, drop)[0] * RIG.head.skin + lift
  assert.ok(Math.abs(world(4, -0.8, 0.8) - HANG[4][0]) < 1e-9)
  for (const drop of [0.4, 0.62, 0.9]) assert.ok(Math.abs(hatStays(10, -drop, drop)[0]) < 1e-9)
  assert.equal(hatStays(HANG.length, 0), undefined)
})
test('a set draws itself with its own passes', () => {
  const calls = []
  present({ userData: { present: (...a) => calls.push(a) } }, 'camera', 7)
  assert.deepEqual(calls[0].slice(2), ['camera', 7])
})
test('gag moves begin and end at rest', () => {
  const him = { take: 10, peek: [20, 30], rise: [36, 60] }
  assert.deepEqual([ducked(0, him, 0.4), ducked(15, him, 0.4), ducked(60, him, 0.4)], [0, 1, 0])
  assert.deepEqual([topple(0, 5, 40).down, topple(16, 5, 40).down, topple(49, 5, 40).down], [0, 1, 0])
  assert.equal(HANG[0][0], 0)
  assert.equal(HANG[6][0], Math.min(...HANG.map(([y]) => y)))
  assert.ok(Math.abs(calm((f) => [f < 10 ? 0 : 1], 10)[0] - 0.6) < 1e-9)
})
test('camera moves start and finish exactly on their poses, and a jolt is gone after five frames', () => {
  const a = framing(), b = framing({ zoom: 0.5 }), near = (p, q) => [...p.pos, ...p.at].forEach((v, i) => assert.ok(Math.abs(v - [...q.pos, ...q.at][i]) < 1e-9))
  near(travel(a, b, 0), a), near(travel(a, b, 1), b)
  assert.notDeepEqual(jolt(a, 0).pos, a.pos)
  for (const k of [-1, 5, 90]) assert.deepEqual(jolt(a, k).pos, a.pos)
})
