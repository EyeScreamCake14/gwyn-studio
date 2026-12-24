// The far world: painted cards at real depths, so a camera move produces true parallax. It is blurred as one plate.
import * as T from 'three'
import { CAMERA } from './styleTokens.js'
import { canvasTexture } from './toonOutlineShader.js'
import { TAU, disc, line, rnd, wash } from './brush.js'

const FAR = {
  lake: ['#dfe9d3', '#b4ddd3', '#92ccd0', '#7fbccb', '#78b2c8'], light: '255,247,226', deep: '70,146,172',
  tiers: [['#cfe0a8', '#a3c494', '#84ab8c'], ['#e6dfa8', '#c3c28e', '#9fab86'], ['#bfdcae', '#96bd98', '#79a48e'], ['#ddd0dc', '#b7b0c4', '#9298b2'], ['#d6e2a6', '#aac58f', '#87ab86']], // each terrace: top, side, foot
  walls: ['#f6d3bf', '#f8e6bd', '#cfe3d0', '#c8d8ea', '#e3cfe2', '#f4c4bd', '#fbf0df'], roofs: ['#c98a80', '#8f9cbf', '#b08bab', '#d3a06f', '#7fa9a6'],
  pane: 'rgba(92,98,140,.5)', stone: '#e9dccb', stoneShade: '#bfb3bb', mill: '#fbf1e0', millShade: '#d8c6c6', frame: '#a98a83',
  patches: ['#f3b7a2', '#f9e2ae', '#a9d6c6', '#c8b4dd', '#fdf3e2', '#a2c8e0'],
}

// Places a painted card so that, from the hero camera, it covers pixels [x0,y0]-[x1,y1] of the 720 x 1280 reference.
export function backCard(scene, [x0, y0, x1, y1], z, draw, { res = 1.5, order = 0 } = {}) {
  const f = 640 / Math.tan(T.MathUtils.degToRad(CAMERA.fov / 2)), t = T.MathUtils.degToRad(CAMERA.pitch), [, cy, cz] = CAMERA.pos,
    // Height on the plane z for an image row, then width from the depth at that row.
    Y = (py) => { const a = (py - 640) / f, D = cz - z; return cy - D * Math.tan(t + Math.atan(a)) },
    X = (px, py) => { const D = cz - z, depth = D * Math.cos(t) + (cy - Y(py)) * Math.sin(t); return ((px - 360) / f) * depth },
    geo = new T.BufferGeometry()
  // A pitched camera spaces image rows unevenly on an upright plane. Placing every strip by its own row keeps the
  // painting aligned to the reference pixels; four corners alone would slide the middle of a tall card.
  const pos = [], uv = [], index = [], N = Math.ceil((y1 - y0) / 24)
  for (let i = 0; i <= N; i++) {
    const v = i / N, py = y0 + (y1 - y0) * v
    pos.push(X(x0, py), Y(py), z, X(x1, py), Y(py), z)
    uv.push(0, 1 - v, 1, 1 - v)
    if (i < N) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  const map = canvasTexture((x1 - x0) * res, (y1 - y0) * res, (c) => { c.scale(res, res); c.translate(-x0, -y0); draw(c) }),
    m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
  m.renderOrder = order
  scene.add(m)
  return m
}
const blobs = (c, list, fill) => { c.fillStyle = fill; c.beginPath(); for (const [x, y, r] of list) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU) } c.fill() }
const shape = (c, fill, pts) => { c.fillStyle = fill; c.beginPath(); pts.forEach((p) => c[p.length > 2 ? 'quadraticCurveTo' : 'lineTo'](...p)); c.fill() }
const box = (c, fill, x, y, w, h, r = 0) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }

// A flat-bottomed sheet of cloud, highest a third of the way along. A cloud is a few of them stacked.
const sheet = (c, x, y, w, h, fill) => {
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(x, y)
  c.bezierCurveTo(x - w * 0.05, y - h * 0.8, x + w * 0.16, y - h, x + w * 0.36, y - h)
  c.bezierCurveTo(x + w * 0.62, y - h, x + w * 1.02, y - h * 0.75, x + w, y)
  c.fill()
}
// A negative width mirrors the stack, and one sheet can be left out, so no two clouds share a silhouette.
function cloud(c, x, y, w, h, skip, P) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  ;[[-38, -26, 92, 25], [14, -15, 104, 22], [-104, -11, 150, 22], [-76, 0, 176, 17]].forEach(([X, Y, W, H], i) => i !== skip && sheet(c, X, Y, W, H, wash(c, 0, Y - H, 0, Y, P.cloudLit, P.cloudLit, P.cloud)))
  c.restore()
}
// Gores run top to mouth and rows run round, so every patch narrows with the envelope.
function balloon(c, x, y, r, turn) {
  const wide = (v) => r * (v < 0.42 ? Math.sqrt(1 - ((v - 0.42) / 0.42) ** 2) : 1 - 0.78 * ((v - 0.42) / 0.58) ** 1.7),
    at = (i, j) => [x + wide(j / 14) * Math.sin(((i - 3) / 6) * Math.PI), y + r * ((j / 14) * 2.3 - 0.97)]
  for (const k of [-1, 1]) line(c, FAR.frame, r * 0.035, [at(3 + k, 14), [x + k * r * 0.13, y + r * 1.72]])
  box(c, FAR.frame, x - r * 0.17, y + r * 1.68, r * 0.34, r * 0.27, r * 0.06)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 14; j += 2) shape(c, FAR.patches[(i + j + turn) % 6], [at(i, j), at(i, j + 1), at(i, j + 2), at(i + 1, j + 2), at(i + 1, j + 1), at(i + 1, j)])
  for (let i = 1; i < 6; i++) line(c, 'rgba(255,250,236,.7)', r * 0.03, Array.from({ length: 15 }, (_, j) => at(i, j)))
  const edge = [0, 6].map((i) => Array.from({ length: 15 }, (_, j) => at(i, j)))
  shape(c, wash(c, x - r, 0, x + r, 0, 'rgba(255,250,232,.35)', 'rgba(255,250,232,0)', 'rgba(108,92,150,.32)'), [...edge[0], ...edge[1].reverse()])
}
// A round hill cut into terraces, each a cushion resting on the one below. The lowest has a flat foot on the water, the
// last one is domed. Bushes give the scale.
function hill(c, x, y, w, n, h, first, P) {
  const oval = (fill, X, Y, rx, ry) => { c.fillStyle = fill; c.beginPath(); c.ellipse(X, Y, rx, ry, 0, 0, TAU); c.fill() }
  for (let i = 0; i < n; i++) {
    const [top, side, foot] = FAR.tiers[(first + i) % 5], wide = (k) => (w / 2) * Math.sqrt(1 - 0.92 * (k / n) ** 1.7), W = wide(i), Y = y - i * h * 0.74, X = x + Math.sin(i * 2.1 + first) * w * 0.018, last = i === n - 1
    if (!i) box(c, `rgba(${FAR.deep},.3)`, X - W * 0.97, Y, W * 1.94, h * 0.42, [0, 0, h * 0.4, h * 0.4])
    box(c, wash(c, 0, Y - h * 0.6, 0, Y + h * 0.1, side, foot), X - W, Y - h, W * 2, h * (i ? 1.12 : 1.04), i ? h * 0.55 : [h * 0.55, h * 0.55, 0, 0])
    if (!i) box(c, FAR.mill, X - W - 4, Y + h * 0.02, W * 2 + 8, 3, 1.5)
    if (last) oval(side, X, Y - h * 0.72, W * 0.93, h * 0.58)
    oval(top, X, Y - h * (last ? 0.84 : 0.68), W * (last ? 0.84 : 0.98), h * (last ? 0.42 : 0.34))
    if (!last) oval(side, X, Y - h * 0.62, wide(i + 1) * 1.03, h * 0.24)
    const b = X + (i % 2 ? 0.86 : -0.84) * W
    blobs(c, [[b - 7, Y - h * 0.74, 7], [b + 2, Y - h * 0.86, 9], [b + 11, Y - h * 0.72, 6]], P.foliage[i % 3])
  }
}
function windmill(c, x, y, s, turn) {
  const top = y - 58 * s
  shape(c, wash(c, x - 14 * s, 0, x + 14 * s, 0, FAR.mill, FAR.mill, FAR.millShade), [[x - 15 * s, y + 4 * s], [x - 11 * s, y - 24 * s, x - 9 * s, top], [x + 9 * s, top], [x + 11 * s, y - 24 * s, x + 15 * s, y + 4 * s]])
  shape(c, FAR.roofs[0], [[x - 11 * s, top + 1], [x - 10 * s, top - 15 * s, x, top - 16 * s], [x + 10 * s, top - 15 * s, x + 11 * s, top + 1]])
  box(c, FAR.pane, x - 3 * s, y - 36 * s, 6 * s, 8 * s, 3 * s)
  box(c, FAR.frame, x - 4 * s, y - 9 * s, 8 * s, 13 * s, [4 * s, 4 * s, 0, 0])
  c.save()
  c.translate(x, top - 3 * s)
  c.scale(s, s)
  c.rotate(turn)
  for (let k = 0; k < 4; k++) {
    c.rotate(Math.PI / 2)
    box(c, 'rgba(255,248,232,.85)', 1, 10, 9, 35, 1)
    line(c, FAR.frame, 1.8, [[0, 0], [0, 46]])
    for (let j = 0; j < 4; j++) line(c, FAR.frame, 0.9, [[0, 14 + j * 9], [9, 14 + j * 9]])
  }
  disc(c, 0, 0, 3.4, FAR.frame)
  c.restore()
}
// kind: 0 gable, 1 hipped, 2 dome, 3 stepped gable, 4 lean-to
function house(c, x, y, w, h, wall, roof, kind) {
  const t = y - h, m = x + w / 2, e = 2.5
  if (kind === 0) shape(c, roof, [[x - e, t + 1], [m, t - w * 0.62], [x + w + e, t + 1]])
  if (kind === 1) shape(c, roof, [[x - e, t + 1], [x + w * 0.24, t - w * 0.42], [x + w * 0.76, t - w * 0.42], [x + w + e, t + 1]])
  if (kind === 2) shape(c, roof, [[x, t + 1], [x, t - w * 0.6, m, t - w * 0.66], [x + w, t - w * 0.6, x + w, t + 1]])
  if (kind === 3) for (let i = 0; i < 3; i++) box(c, roof, x - e + (w * i) / 5, t - (w * (i + 1)) / 5, w + e * 2 - (w * 2 * i) / 5, w / 4, 1.5)
  if (kind === 4) shape(c, roof, [[x - e, t + 1], [x - e, t - w * 0.2], [x + w + e, t - w * 0.5], [x + w + e, t + 1]])
  box(c, wash(c, x, 0, x + w, 0, '#fffaf0', wall, wall), x, t, w, h + 2)
  for (let j = 0; j < 2; j++) for (const k of [0.2, 0.6]) box(c, FAR.pane, x + w * k, t + 7 + j * 14, w * 0.2, 7, [2, 2, 0, 0])
}
function clockTower(c, x, y) {
  box(c, wash(c, x - 17, 0, x + 17, 0, '#fffaf0', FAR.stone, FAR.stoneShade), x - 16, y - 104, 32, 108)
  for (const [at, w] of [[-106, 40], [-66, 37]]) box(c, FAR.stoneShade, x - w / 2, y + at, w, 5, 2)
  line(c, FAR.frame, 2, [[x, y - 142], [x, y - 128]])
  shape(c, FAR.roofs[0], [[x - 21, y - 105], [x - 19, y - 131, x, y - 132], [x + 19, y - 131, x + 21, y - 105]])
  disc(c, x, y - 84, 13, FAR.mill, FAR.frame, 2.4)
  line(c, FAR.frame, 2, [[x, y - 93], [x, y - 84], [x + 6, y - 81]])
  for (const d of [-7, 3]) box(c, FAR.pane, x + d, y - 54, 4.5, 16, [2, 2, 0, 0])
}
// Rows of houses up a slope that climbs away from the water, back row first, with the hill's trees between them.
function town(c, r, x0, x1, y, P) {
  for (let k = 3; k >= 0; k--) {
    if (k === 1) clockTower(c, 566, y - 48)
    for (let x = x0 + k * 46 + r() * 8, i = k; x < x1; i++) {
      const w = 27 + r() * 15, h = 32 + r() * 20, foot = y - k * 30 - (x - x0) * 0.05 * k
      if (r() < 0.24) {
        blobs(c, [[x + 7, foot - 13, 12], [x + 17, foot - 20, 13], [x + 25, foot - 11, 11]], P.foliage[i % 4])
        x += 30
        continue
      }
      house(c, x, foot, w, h, FAR.walls[(i * 3 + k) % 7], FAR.roofs[Math.floor(r() * 5)], Math.floor(r() * 5))
      x += w + 1
    }
  }
  box(c, FAR.stone, x0 - 22, y - 1, x1 - x0 + 40, 10, 3)
  box(c, FAR.stoneShade, x0 - 22, y + 5, x1 - x0 + 40, 5, 2)
  box(c, FAR.stone, x0 - 32, y + 5, 14, 5, 2) // the quay ends in a step, a bush and a few rocks
  blobs(c, [[x0 - 16, y - 6, 7], [x0 - 7, y - 11, 9], [x0 + 2, y - 5, 7]], P.foliage[1])
  blobs(c, [[x0 - 34, y + 9, 5], [x0 - 25, y + 10, 6], [x0 - 14, y + 10, 5]], FAR.stoneShade)
}
const boat = (c, x, y, s, sail) => {
  shape(c, sail, [[x + 1 * s, y - 26 * s], [x + 13 * s, y - 14 * s, x + 14 * s, y - 4 * s], [x + 1 * s, y - 4 * s]])
  shape(c, FAR.mill, [[x - 1 * s, y - 22 * s], [x - 1 * s, y - 4 * s], [x - 10 * s, y - 4 * s]])
  shape(c, FAR.frame, [[x - 13 * s, y - 3 * s], [x + 16 * s, y - 3 * s], [x + 11 * s, y + 3 * s], [x - 9 * s, y + 3 * s]])
  shape(c, `rgba(${FAR.light},.4)`, [[x - 9 * s, y + 4 * s], [x + 11 * s, y + 4 * s], [x + 3 * s, y + 20 * s]])
}
export function buildFar(P) {
  const far = new T.Scene(), r = rnd(3)
  far.background = new T.Color(FAR.lake.at(-1))
  // Sky and lake share the deepest card, so the waterline is the horizon from every camera and no nearer card has to carry it.
  backCard(far, [-700, -500, 1420, 760], -160, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1280)
    P.sky.forEach(([o, col]) => g.addColorStop(o, col))
    c.fillStyle = g
    c.fillRect(-700, -500, 2120, 910)
    c.fillStyle = wash(c, 0, 400, 0, 660, ...FAR.lake)
    c.fillRect(-700, 400, 2120, 360)
    for (let i = 0; i < 150; i++) { // bands of light, long and thin at the horizon, broader toward us
      const u = r() ** 1.4, pale = i % 3
      c.fillStyle = pale ? `rgba(${FAR.light},${0.12 + r() * 0.2})` : `rgba(${FAR.deep},${0.08 + r() * 0.1})`
      c.beginPath()
      c.ellipse(pale ? 330 + (r() - 0.5) * 1500 * (0.4 + r() * 0.6) : -700 + r() * 2120, 403 + u * 300, 70 + r() * 190, 0.9 + u * 6, 0, 0, TAU)
      c.fill()
    }
  }, { res: 1, order: 0 })
  // From the hero camera the bunting hangs across rows 185 to 295 with a lantern at each end. Everything in the sky stays
  // above the string or below the pennants, and the windmills stand clear of the left lantern.
  backCard(far, [-500, 0, 1220, 400], -120, (c) => {
    for (const a of [[588, 102, 0.95, 0.95, -1], [74, 146, -0.85, 0.9, 1], [404, 352, -0.62, 0.5, 0]]) cloud(c, ...a, P)
  }, { order: 1 })
  backCard(far, [-300, 60, 1020, 520], -90, (c) => {
    for (const a of [[236, 108, 34, 0], [430, 142, 23, 2]]) balloon(c, ...a)
    for (const [x, y, s, i] of [[362, 421, 0.55, 1], [420, 441, 0.8, 5], [380, 474, 1.1, 0]]) boat(c, x, y, s, FAR.patches[i])
  }, { order: 2 })
  backCard(far, [-300, 120, 1020, 560], -62, (c) => {
    for (const a of [[-150, 460, 420, 5, 42, 1], [106, 462, 330, 3, 37, 2], [262, 466, 160, 2, 36, 4]]) hill(c, ...a, P)
    for (const a of [[-60, 293, 0.9, 0.5], [184, 366, 0.78, 0.6], [270, 402, 0.7, 0.9]]) windmill(c, ...a)
    hill(c, 890, 456, 760, 5, 46, 0, P)
    town(c, rnd(5), 470, 1010, 452, P)
    c.globalCompositeOperation = 'source-atop' // haze over the water
    c.fillStyle = wash(c, 0, 380, 0, 480, 'rgba(205,228,214,0)', 'rgba(205,228,214,.5)')
    c.fillRect(-300, 380, 1320, 180)
    c.globalCompositeOperation = 'source-over'
    for (const [edge, inland, col] of [[350, -300, '132,174,146'], [420, 1020, '240,208,196']]) for (let i = 0; i < 12; i++) { // reflections, in strokes that fade toward open water
      const y = 466 + i * 5.6
      c.fillStyle = wash(c, edge, 0, edge + (inland - edge) * (0.3 + r() * 0.2), 0, `rgba(${col},0)`, `rgba(${col},${0.42 * (1 - i / 12)})`)
      c.fillRect(-300, y, 1320, 4)
    }
  }, { order: 3 })
  backCard(far, [-400, 330, 1120, 700], -34, (c) => {
    // Two low headlands close to us, the right one shorter. In the wide view the trees behind the wall stand on them.
    // Each is drawn three times: a pale waterline, the lit crest, then the slope a little lower.
    for (const [s, back] of [[-1, 0], [1, 55]]) {
      const X = (d) => 360 + s * (d + back)
      for (const [dx, dy, fill] of [[-7, 0, FAR.mill], [0, 0, FAR.tiers[2][0]], [9, 9, wash(c, 0, 470, 0, 640, ...FAR.tiers[2].slice(1))]])
        shape(c, fill, [[X(790), 700], [X(790), 470 + dy], [X(480 + dx), 470 + dy, X(350 + dx), 540 + dy], [X(270 + dx), 580 + dy, X(190 + dx), 640 + dy], [X(190 + dx), 700]])
      for (const [d, y, i] of [[345, 536, 0], [392, 512, 2], [520, 474, 1]]) blobs(c, [[X(d - 11), y, 10], [X(d + 2), y - 8, 13], [X(d + 15), y - 1, 10]], P.foliage[i])
    }
  }, { order: 4 })
  return far
}
