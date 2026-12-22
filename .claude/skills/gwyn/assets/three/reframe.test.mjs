import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { fitReframe, boxMark, compileReframe } from './src/reframe.js'
const still = (n) => Array.from({ length: n }, () => [0, 0, 0, 0])
const near = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b)

test('no evidence leaves the optics unchanged, including single-frame holds', () => {
  for (const n of [1, 2, 45]) {
    const rows = fitReframe({ velocity: still(n), radius: 400, start: 51 })
    rows.forEach((row, i) => assert.deepEqual(row, { frame: 51 + i, x: 0, y: 0, scale: 1, roll: 0 }))
  }
})
test('the banded solve satisfies the motion, anchor and smoothness normal equations', () => {
  const n = 150,
    velocity = still(n).map((_, j) => [Math.sin(j * 0.4), 0, 0, 0])
  const prior = 0.2,
    smooth = 4
  const marks = [{ frame: 67, weight: [1.5, 0, 0, 0], offset: [3, 0, 0, 0] }]
  const x = fitReframe({ velocity, radius: 320, marks, prior, smooth }).map((p) => p.x)
  const gradient = x.map((v) => prior * v)
  for (let i = 1; i < n; i++) {
    const speed = x[i] - x[i - 1] - velocity[i][0]
    gradient[i] += speed
    gradient[i - 1] -= speed
    if (i < 2) continue
    const accel = smooth * (x[i] - 2 * x[i - 1] + x[i - 2])
    gradient[i] += accel
    gradient[i - 1] -= 2 * accel
    gradient[i - 2] += accel
  }
  gradient[67] += 1.5 * (x[67] - 3)
  gradient.forEach((v) => near(v, 0))
})
test('a box anchor accounts for zoom about a principal point outside the subject', () => {
  const m = boxMark(10, [60, 100, 100, 120], [56, 84, 104, 108], [100, 200], 100, 2)
  near(m.offset[0], 4)
  near(m.offset[1], 4)
  near(m.offset[2], Math.log(1.2) * 100)
  const [p] = fitReframe({ velocity: still(1), radius: 100, marks: [m], start: 10, prior: 1e-10 })
  near(p.x, 4)
  near(p.y, 4)
  near(p.scale, 1.2)
})
test('lock ranges preserve art and holds, feather both sides and bound optical corrections', () => {
  const marks = still(24).map((_, i) => ({ frame: 100 + i, weight: [5, 5, 5, 5], offset: [120, 90, -90, 9] }))
  const p = fitReframe({
    start: 100,
    velocity: still(24),
    marks,
    radius: 300,
    limits: [10, 20, 30, 1],
    locks: [[109, 115]],
    feather: 4,
  })
  p.forEach((v) => {
    assert.ok(v.x <= 10 && v.y <= 20 && v.scale >= Math.exp(-0.1) && v.roll <= 1 / 300)
  })
  for (const v of p.slice(9, 16)) assert.deepEqual([v.x, v.y, v.scale, v.roll], [0, 0, 1, 0])
  near(p[7].x / p[0].x, 0.5)
  near(p[17].x / p[0].x, 0.5)
})
test('fractional subframes interpolate log scale and are independent of seek order', () => {
  const keys = [
    { frame: 5, x: 12, y: -4, scale: 0.5, roll: -0.1 },
    { frame: 6, x: -8, y: 0, scale: 2, roll: 0.1 },
  ]
  const at = compileReframe(keys)
  assert.deepEqual(at(5.5), { frame: 5.5, x: 2, y: -2, scale: 1, roll: 0 })
  at(1).scale = 20
  keys[0].x = 80
  near(at(20).scale, 2)
  near(at(5).x, 12)
  near(at(5.5).scale, 1)
})
test('invalid marks, time ranges and nonfinite values fail before rendering', () => {
  const source = { radius: 400, velocity: still(12) }
  for (const fields of [
    { radius: 0 },
    { prior: 0 },
    { feather: -2 },
    { smooth: NaN },
    { marks: [{}] },
    { locks: [[0, 12]] },
    { limits: [1, 2] },
    { velocity: [[0, NaN, 0, 0]] },
  ])
    assert.throws(() => fitReframe({ ...source, ...fields }))
  assert.throws(() => boxMark(1, [3, 0, 2, 8], [4, 2, 8, 9], [1, 2], 3))
  const [k] = fitReframe(source)
  assert.throws(() => compileReframe([k, k]))
  assert.throws(() => compileReframe([{ ...k, scale: -1 }]))
})
test('offline calibration CLI isolates takes and accepts only numeric calibration inputs', () => {
  const input = [
    {
      velocity: still(8),
      radius: 300,
      boxes: [{ frame: 3, actual: [10, 10, 30, 30], goal: [14, 8, 34, 28], center: [50, 50] }],
    },
    { start: 8, velocity: still(4), radius: 300 },
  ]
  const child = spawnSync(process.execPath, [fileURLToPath(new URL('reframe.mjs', import.meta.url))], {
    input: JSON.stringify(input),
    encoding: 'utf8',
  })
  assert.equal(child.status, 0, child.stderr)
  const [a, b] = JSON.parse(child.stdout)
  assert.ok(a[3].x > 3 && a[3].y < -1)
  assert.equal(b[0].x, 0)
})
