// Offline pinhole fit. Boxes and the horizon row use normalized screen coordinates.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const axis = (a, b) => a.map((x, i) => x - b[i])
function pack({ pos, at, fov, roll = 0 }) {
  const [x, y, z] = axis(at, pos)
  return [...pos, Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z)), roll, fov]
}
function basis([x, y, z, a, b, r, fov]) {
  const { sin, cos, tan } = Math
  const aim = [sin(a) * cos(b), sin(b), -cos(a) * cos(b)]
  const R = [cos(a), 0, sin(a)],
    U = [-sin(a) * sin(b), cos(b), cos(a) * sin(b)]
  const right = R.map((v, i) => v * cos(r) + U[i] * sin(r))
  const up = U.map((v, i) => v * cos(r) - R[i] * sin(r))
  const pos = [x, y, z],
    at = pos.map((v, i) => v + aim[i])
  const scale = 0.5 / tan((fov * Math.PI) / 360)
  return {
    pos,
    aim,
    up,
    right,
    scale,
    horizon: 0.5 + (scale * aim[1]) / up[1],
    pose: { pos, at, roll: r, fov },
  }
}
function project(camera, box, aspect) {
  const { pos, aim, right, up, scale } = camera
  const X = [],
    Y = []
  for (let k = 0; k < 8; k++) {
    const v = axis([box[k & 1][0], box[(k >> 1) & 1][1], box[k >> 2][2]], pos)
    const z = dot(v, aim)
    if (z <= 0) throw Error('Box behind camera')
    X.push(0.5 + (scale * dot(v, right)) / (aspect * z))
    Y.push(0.5 - (scale * dot(v, up)) / z)
  }
  return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]
}
export function measure(pose, boxes, aspect = 9 / 16) {
  const camera = basis(pack(pose))
  return {
    horizon: camera.horizon,
    targets: boxes.map((box) => ({ box, screen: project(camera, box, aspect) })),
  }
}
// Solve the damped normal system by elimination with partial pivoting.
function solve(A, b) {
  const rows = A.map((r, i) => [...r, b[i]])
  for (let i = 0; i < b.length; i++) {
    let p = i
    for (let j = i + 1; j < b.length; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[p][i])) p = j
    ;[rows[i], rows[p]] = [rows[p], rows[i]]
    const pivot = rows[i][i]
    rows[i] = rows[i].map((v) => v / pivot)
    rows.forEach((row, j) => {
      if (i !== j) rows[j] = row.map((v, k) => v - row[i] * rows[i][k])
    })
  }
  return rows.map((r) => r.at(-1))
}
export function fit({ start, targets, horizon, aspect = 9 / 16 }) {
  const vec = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite)
  if (
    !vec(start?.pos, 3) ||
    !vec(start?.at, 3) ||
    Math.hypot(start.pos[0] - start.at[0], start.pos[2] - start.at[2]) < 1e-8 ||
    !Number.isFinite(start.roll ?? 0) ||
    !Number.isFinite(start.fov) ||
    start.fov <= 0 ||
    start.fov >= 180 ||
    !Number.isFinite(horizon) ||
    !Number.isFinite(aspect) ||
    !(aspect > 0) ||
    !Array.isArray(targets) ||
    targets.length < 2 ||
    targets.some(
      (t) =>
        !vec(t.screen, 4) ||
        t.screen[0] >= t.screen[2] ||
        t.screen[1] >= t.screen[3] ||
        t.box?.length !== 2 ||
        !t.box.every((v) => vec(v, 3)) ||
        t.box[0].some((x, i) => x > t.box[1][i]),
    )
  )
    throw Error('Expected start pose, horizon and at least two box targets')
  function residual(p) {
    const c = basis(p)
    return [
      c.horizon - horizon,
      ...targets.flatMap(({ box, screen }) => axis(project(c, box, aspect), screen)),
    ]
  }
  let p = pack(start),
    e = residual(p),
    lambda = 0.001
  for (let n = 0; n < 140 && dot(e, e) > 1e-18; n++) {
    const J = p.map((v, i) => {
      const q = [...p],
        h = 1e-6 * Math.max(1, Math.abs(v))
      q[i] += h
      return axis(residual(q), e).map((x) => x / h)
    })
    const delta = solve(
      J.map((u, i) => J.map((v, j) => dot(u, v) + (i === j ? lambda : 0))),
      J.map((v) => -dot(v, e)),
    )
    const q = p.map((v, i) => v + delta[i])
    if (q[6] > 1 && q[6] < 179 && Math.abs(q[4]) < Math.PI / 2) {
      let trial
      try {
        trial = residual(q)
      } catch {
        trial = null
      }
      if (trial && dot(trial, trial) < dot(e, e)) {
        e = trial
        p = q
        lambda = Math.max(1e-12, lambda / 3)
        continue
      }
    }
    lambda *= 8
    if (lambda > 1e12) break
  }
  return { pose: basis(p).pose, rms: Math.sqrt(dot(e, e) / e.length) }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = JSON.parse(readFileSync(process.argv[2], 'utf8'))
  for (const beat of [input].flat()) {
    const {
      pose: { pos, at, roll, fov },
      rms,
    } = fit(beat)
    console.log(
      'camera(' +
        [pos, at, fov, roll].map((v) => JSON.stringify(v)).join(', ') +
        ') // RMS ' +
        rms.toPrecision(4),
    )
  }
}
