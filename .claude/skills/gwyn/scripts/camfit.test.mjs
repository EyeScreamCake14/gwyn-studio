import test from 'node:test'
import assert from 'node:assert/strict'
import { measure, fit } from './camfit.mjs'
test('A5 recovers portrait boxes and horizon from a displaced camera', () => {
  const boxes = [
    [
      [0.293, 0, 0.206],
      [1.001, 1.215, 0.914],
    ],
    [
      [0.452, 1.433, 0.365],
      [0.842, 1.823, 0.755],
    ],
  ]
  const truth = measure({ pos: [-0.44, 1.54, 6.41], at: [0.01, 1.58, 0], fov: 54 }, boxes)
  const result = fit({
    ...truth,
    start: { pos: [-1.21, 1.68, 7.4], at: [0.01, 1.58, 0], fov: 54, roll: 0.015 },
  })
  const actual = measure(result.pose, boxes)
  assert.ok(Math.abs(actual.horizon - truth.horizon) < 0.001)
  for (const [i, { screen: a }] of actual.targets.entries()) {
    const b = truth.targets[i].screen
    const area = ([x, y, X, Y]) => (X - x) * (Y - y)
    const overlap = area([
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
      Math.min(a[2], b[2]),
      Math.min(a[3], b[3]),
    ])
    assert.ok(overlap / (area(a) + area(b) - overlap) >= 0.99, JSON.stringify(result))
  }
  assert.throws(() => fit({ targets: [] }))
})
