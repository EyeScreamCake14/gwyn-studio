// The whole crossing, for the pull-out in beats 10 and 11: the deck and wall carried on past the hero set, the near
// face with its arches, the river and its banks. Nothing here shows from the hero camera, so it can be switched on early.
import * as T from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CAMERA, LIGHT, LINE } from './styleTokens.js'
import { paint, canvasTexture } from './toonOutlineShader.js'
import { cobbles, DECK, deckMap, harlequin, HIGH, solid, trace, wallMap } from './environmentLayers.js'
import { TAU, line, rnd, wash } from './brush.js'

const rad = Math.PI / 180, END = 20, PX = 100, FACE = DECK.z1, BACK = -3.83, LEVEL = -7, DEEP = 0.6
// Open water in front of the bridge, clear of piers, banks and frame edges in the wide view. Ducks float at y.
export const WATER = { y: LEVEL, x: [-5.4, 5.4], z: [7, 15] }
const pose = (y, z, pitch) => ({ pos: [0, y, z], at: [0, y - Math.sin(pitch * rad), z - Math.cos(pitch * rad)], fov: CAMERA.fov, roll: 0 })
export const CRANE = { wide: pose(9.5, 31, 19), low: pose(4.6, 28.5, 17) }

// The sun's shadow box is 8 units each way at the hero view. A wider box spreads the same map, and the blur grows with
// it, so the edge keeps its softness on screen as the camera pulls back.
export function fitSun(scene, reach) {
  const { shadow } = scene.children.find((o) => o.isDirectionalLight)
  Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
  shadow.radius = (LIGHT.shadowRadius * reach) / 8
  shadow.camera.updateProjectionMatrix()
}

const discs = (c, list, fill, grow = 0, dx = 0, dy = 0) => {
  c.fillStyle = fill
  c.beginPath()
  for (const [x, y, r] of list) { c.moveTo(x + dx + r + grow, y + dy); c.arc(x + dx, y + dy, r + grow, 0, TAU) }
  c.fill()
}
// Pointed leaves, each turned its own way.
const leaves = (c, list, fill, grow = 0, dx = 0, dy = 0) => {
  c.fillStyle = fill
  c.beginPath()
  for (const [x, y, r, a] of list) {
    const q = r + grow, u = Math.cos(a) * q, v = Math.sin(a) * q, X = x + dx, Y = y + dy
    c.moveTo(X + u, Y + v)
    c.quadraticCurveTo(X - v * 1.5, Y + u * 1.5, X - u, Y - v)
    c.quadraticCurveTo(X + v * 1.5, Y - u * 1.5, X + u, Y + v)
  }
  c.fill()
}
// One ink line through points. ink() would also draw the ends of every extension, and those must not show.
const rule = (parent, P, pts) => {
  const m = new LineSegments2(new LineSegmentsGeometry().setPositions(pts.slice(1).flatMap((p, i) => [...pts[i], ...p])),
    new LineMaterial({ color: P.ink, linewidth: LINE.crease, toneMapped: false }))
  m.userData = { outline: false, inkLine: true }
  parent.add(m)
}

// ---- deck and wall ----
// A round pier with a plinth, a collar, a dome in its side's colour and a lamp on top. y is its foot. draw(c, round) paints
// the shaft. Keep z well in front of the wall behind: ink is drawn on the far side of a form, so a flush pier loses its outline.
function pier(g, P, x, y, z, r, h, draw, cast) {
  const side = x < 0 ? 'plum' : 'amber', add = (geo, mat, up, o) => solid(g, geo, mat, P, { at: [x, y + h + up * r, z], cast, ...o }),
    brass = paint({ lit: P.goldLit, mid: P.gold, shade: P.goldShade }), cap = paint({ lit: P.capTop, mid: P.cap, shade: P.grout, top: P.capTop })
  add(new T.CylinderGeometry(r, r * 1.06, h, 28).rotateY(Math.PI), paint({ lit: '#fff8ec', mid: '#eadbd2', shade: '#a08a9c', map: upright(TAU * r, h, (c) => draw(c, TAU * r)) }), -h / 2 / r, { crease: false })
  add(new T.CylinderGeometry(r * 1.2, r * 1.2, r * 0.36, 28), cap, 0.18 - h / r)
  add(new T.CylinderGeometry(r * 1.18, r * 1.18, r * 0.24, 28), cap, 0.12)
  add(new T.SphereGeometry(r, 28, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.72, 1), paint({ lit: P[side + 'Lit'], mid: P[side], shade: P[side + 'Shade'] }), 0.24, { crease: false })
  add(new T.CylinderGeometry(r * 0.13, r * 0.2, r * 0.24, 12), brass, 1.03, { crease: false })
  add(new T.SphereGeometry(r * 0.32, 20, 14), paint({ lit: '#fffbe2', mid: '#ffe68f', shade: '#eba93f' }), 1.42, { crease: false })
  add(new T.ConeGeometry(r * 0.2, r * 0.2, 12), brass, 1.8, { crease: false })
}
function carryOn(g, P) {
  const cap = paint({ mid: P.cap, top: P.capTop })
  for (const s of [-1, 1]) {
    const from = (x) => (s < 0 ? [-END, -x] : [x, END]),
      { z0, z1 } = DECK
    solid(g, new T.PlaneGeometry(END - 7, z1 - z0).rotateX(-Math.PI / 2), paint({ map: deckMap(P, ...from(7), 150), flat: true }), null, { at: [s * (7 + END) / 2, 0, (z0 + z1) / 2], cast: false, receive: true }).userData.outline = false
    solid(g, new T.BoxGeometry(END - 8, HIGH, 0.5), paint({ map: wallMap(P, ...from(8), PX), flat: true }), P, { at: [s * (8 + END) / 2, HIGH / 2, -3.58] })
    solid(g, new T.BoxGeometry(END - 8.1, 0.15, 0.68), cap, P, { at: [s * (8.1 + END) / 2, 1.775, -3.55], receive: true })
    pier(g, P, s * 8.05, 0, -2.95, 0.46, 1.9, (c, round) => masonry(c, 0, round, 0, 1.9, [P.wall, P.paver[1]], P.grout, P.wallLine, 1), true) // hides the ink that closes the end of the hero wall
  }
}

// ---- the near face ----
// low is where the ring of stones starts, as an angle: the big one stands on blocks level with the pier collars.
const ARCHES = [{ x: 0, w: 4.3, spring: -5.7, crown: -1.05, low: 0.445 }, ...[-1, 1].map((s) => ({ x: s * 7.2, w: 1.35, spring: -5.6, crown: -3.2, low: 0 }))]
const PIERS = [-4.95, 4.95]
// Left foot, over the crown, right foot. grow widens it for the ring around it.
const curve = ({ x, w, spring, crown }, grow = 0, n = 40, low = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = Math.PI - low - (Math.PI - low * 2) * (i / n)
  return [x + Math.cos(a) * (w + grow), spring + Math.sin(a) * (crown - spring + grow)]
})
const opening = (a, foot) => [[a.x - a.w, foot], ...curve(a), [a.x + a.w, foot]]
const STONE = ['#e6cbb0', '#dcbca4', '#ecd6bd', '#d4b39f', '#e2c4b0']
// The deck's stones again, larger and warm. y is up here, so they are drawn the other way up to keep the light on top.
const masonry = (c, x0, x1, y0, y1, tones = STONE, joint = '#a98b86', edge = 'rgba(96,66,70,.7)', size = 1.75) => {
  c.fillStyle = joint
  c.fillRect(x0, y0, x1 - x0, y1 - y0)
  c.save()
  c.scale(1, -1)
  cobbles(c, [x0, x1, -y1, -y0], tones, edge, size)
  c.restore()
}
// Damp stone and moss at the waterline.
const moss = (c, r, x0, x1) => {
  c.fillStyle = wash(c, 0, LEVEL, 0, LEVEL + 1.7, 'rgba(62,84,62,.85)', 'rgba(74,96,66,.4)', 'rgba(90,100,80,0)')
  c.fillRect(x0, LEVEL - DEEP, x1 - x0, 1.7 + DEEP)
  for (const [fill, top] of [['#4c7a3c', 0.42], ['#6a9a4c', 0.26]])
    discs(c, Array.from({ length: Math.ceil((x1 - x0) / 0.16) }, (_, i) => [x0 + i * 0.16, LEVEL + (0.35 + 0.65 * r()) * top - 0.1, 0.08 + r() * 0.08]), fill)
}
const upright = (w, h, draw) => canvasTexture(w * PX, h * PX, (c) => { c.scale(PX, -PX); c.translate(0, -h); draw(c) }) // y up, foot at 0
const faceMap = (P) => upright(END * 2, -LEVEL + DEEP, (c) => {
  const r = rnd(41)
  c.translate(END, -LEVEL + DEEP)
  masonry(c, -END, END, LEVEL - DEEP, 0)
  c.fillStyle = wash(c, 0, 0, 0, LEVEL, 'rgba(92,60,84,.38)', 'rgba(92,60,84,0)', 'rgba(92,60,84,.04)', 'rgba(72,56,92,.3)') // shade under the ledge, cooler toward the water
  c.fillRect(-END, LEVEL - DEEP, END * 2, -LEVEL + DEEP)
  for (const x of PIERS) { // shade behind the piers, which brings their lamps forward
    const g = c.createRadialGradient(0, 0, 0.5, 0, 0, 1.7)
    g.addColorStop(0, 'rgba(66,42,78,.6)')
    g.addColorStop(1, 'rgba(66,42,78,0)')
    c.save()
    c.translate(x * 1.02, -3.4)
    c.scale(1, 1.4)
    c.fillStyle = g
    c.fillRect(-2, -2, 4, 4)
    c.restore()
  }
  for (const a of ARCHES) { // plain cream rings, and the deck's diamonds round the big one
    const ring = a.w > 3 ? 0.62 : 0.36, bow = (grow) => curve(a, grow, 40, a.low)
    for (const [grow, fill] of [[ring + 0.1, 'rgba(70,46,66,.4)'], [ring, P.cream]]) { trace(c, [...bow(grow), ...bow(0).reverse()]); c.fillStyle = fill; c.fill() }
    if (a.w > 3) harlequin(c, P, 9, (u, v) => { const q = Math.PI / 2 - (Math.PI / 2 - a.low) * (u / 9), grow = (ring * (1 - v)) / 2; return [a.x + Math.cos(q) * (a.w + grow), a.spring + Math.sin(q) * (a.crown - a.spring + grow)] })
    else for (const grow of [0.12, ring]) line(c, P.ink, 0.024, bow(grow))
    for (const [x, y] of [bow(0)[0], bow(0)[40]]) { // the block each end stands on
      const s = Math.sign(x - a.x)
      c.beginPath()
      c.roundRect(Math.min(x - s * 0.3, x + s * (ring + 0.1)), y - 0.3, ring + 0.4, 0.36, 0.05)
      c.fillStyle = P.cream
      c.fill()
      c.strokeStyle = P.ink
      c.lineWidth = 0.03
      c.stroke()
    }
  }
  moss(c, r, -END, END)
})
function nearFace(g, P) {
  const foot = LEVEL - DEEP, shape = new T.Shape([[-END, 0], [-END, foot], ...[ARCHES[1], ARCHES[0], ARCHES[2]].flatMap((a) => opening(a, foot)), [END, foot], [END, 0]].map((p) => new T.Vector2(...p))),
    geo = new T.ShapeGeometry(shape), { position: at, uv } = geo.attributes
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + END) / (END * 2), 1 - at.getY(i) / foot)
  solid(g, geo, paint({ map: faceMap(P), flat: true }), null, { at: [0, 0, FACE], cast: false })
  // The vaults, seen from inside: dark at the mouth, lighter where the far side lets the day in.
  // We look along them, so the stones are drawn four times too narrow and stretched into the depth.
  const run = 20, deep = (FACE - BACK) / 4, vault = canvasTexture(deep * 80, run * 80, (c) => {
    c.scale(80, 80)
    masonry(c, 0, deep, 0, run, STONE, '#a98b86', 'rgba(96,66,70,.7)', 1.15)
    c.globalCompositeOperation = 'multiply'
    c.fillStyle = wash(c, 0, 0, deep, 0, '#c0b0b4', '#84748a', '#6a5a72', '#80708a')
    c.fillRect(0, 0, deep, run)
  })
  for (const a of ARCHES) {
    const rim = opening(a, foot), geo = new T.PlaneGeometry(1, 1, rim.length - 1, 1), { position: p, uv } = geo.attributes
    let far = 0
    rim.forEach(([x, y], i) => {
      if (i) far += Math.hypot(x - rim[i - 1][0], y - rim[i - 1][1]) / run
      for (const k of [0, 1]) { p.setXYZ(i + k * rim.length, x, y, k ? FACE : BACK); uv.setXY(i + k * rim.length, k, far) }
    })
    geo.computeVertexNormals()
    solid(g, geo, paint({ map: vault, flat: true, side: T.DoubleSide }), null, { cast: false }).userData.outline = false
    rule(g, P, rim.map(([x, y]) => [x, y, FACE + 0.012]))
  }
  // The ledge at deck level. Its top is flush, so crumbs roll straight off.
  solid(g, new T.BoxGeometry(END * 2, 0.3, 0.24), paint({ mid: P.cap, top: P.capTop }), P, { at: [0, -0.15, FACE + 0.12], cast: false })
  const tall = 3.3 + DEEP
  for (const x of PIERS) pier(g, P, x, foot, FACE + 0.75, 0.92, tall, (c, round) => { c.translate(0, -foot); masonry(c, 0, round, foot, foot + tall); moss(c, rnd(43), 0, round) }, false)
}

// ---- river and banks ----
const FAR = -34, NEAR = 24, HALF = 12
// Half the river's width. It meets the painted river at the far card and draws in a little toward us.
const shore = (z) => (z < BACK ? 5.2 - 0.8 * Math.sin((Math.PI * (z - FAR)) / (BACK - FAR)) : 7.95 - Math.max(0, z - FACE) * 0.165) + Math.sin(z * 0.9) * 0.16
const riverMap = (P) => canvasTexture(HALF * 2 * 64, (NEAR - FAR) * 64, (c) => {
  const r = rnd(51), slab = (z0, z1, ...stops) => { c.fillStyle = wash(c, 0, z0, 0, z1, ...stops); c.fillRect(-HALF, z0, HALF * 2, z1 - z0 + 0.02) }
  c.scale(64, 64)
  c.translate(HALF, -FAR)
  slab(FAR, BACK, '#8fb2d2', P.water, '#bcd8e8')
  slab(BACK, FACE, '#5d86a4', '#4d7694', '#587f9d')
  slab(FACE, NEAR, '#8cb8d6', '#93c0dd', '#82b2d6', '#74a6ce')
  // The sun is behind the bridge, so it shines in under the main arch and lays the arch's own shape on the water.
  // Same colour as the open water at BACK, or the bridge's far edge draws a straight line across it.
  const { shadowAzimuth, elevation } = LIGHT.sun, reach = 1 / Math.tan(elevation * rad), [sx, sz] = [Math.sin(shadowAzimuth * rad) * reach, Math.cos(shadowAzimuth * rad) * reach]
  const [a] = ARCHES
  c.save()
  c.beginPath()
  c.rect(a.x - a.w, BACK, a.w * 2, FACE - BACK)
  c.clip()
  for (const [grow, alpha] of [[0.16, 0.3], [0, 0.6], [-0.12, 1]]) {
    trace(c, [[a.x - a.w - grow, BACK], ...curve(a, grow).map(([x, y]) => [x + (y - LEVEL) * sx, BACK + (y - LEVEL) * sz]), [a.x + a.w + grow, BACK]])
    c.fillStyle = `rgba(188,216,232,${alpha})`
    c.fill()
  }
  c.restore()
  // Broad soft strokes, then thin ones, all lying across the view.
  for (let i = 0; i < 900; i++) {
    const z = FAR + r() * (NEAR - FAR), w = 0.5 + r() * 2.2
    c.fillStyle = r() > 0.5 ? `rgba(205,228,240,${0.08 + r() * 0.12})` : `rgba(58,104,150,${0.05 + r() * 0.1})`
    c.beginPath()
    c.ellipse((r() * 2 - 1) * HALF, z, w, 0.05 + r() * 0.1, 0, 0, TAU)
    c.fill()
  }
  // The bridge upside down, where the wide camera would see it. Its edges ripple, more so toward us.
  const [, cy, cz] = CRANE.wide.pos, deep = (y) => (FACE * (cy - LEVEL) + cz * y) / (cy - LEVEL + y), // y above the water, mirrored
    mirrored = (pts) => pts.map(([x, y]) => { const z = deep(y - LEVEL); return [(x * (cz - z)) / (cz - FACE) + (Math.sin(z * 7.5) * 0.12 + Math.sin(z * 17) * 0.05) * Math.min(1, z - FACE), z] })
  c.fillStyle = wash(c, 0, FACE, 0, deep(-LEVEL), 'rgba(122,118,132,.5)', 'rgba(122,126,146,.26)', 'rgba(122,136,160,.1)')
  c.fillRect(-HALF, FACE, HALF * 2, deep(-LEVEL) - FACE)
  for (const a of ARCHES) {
    const feet = (s) => Array.from({ length: 24 }, (_, i) => [a.x + s * a.w, LEVEL + ((a.spring - LEVEL) * (s < 0 ? i : 23 - i)) / 23])
    trace(c, [[a.x - a.w, FACE - 0.1], ...mirrored([...feet(-1), ...curve(a, 0, 160), ...feet(1)]), [a.x + a.w, FACE - 0.1]])
    c.fillStyle = wash(c, 0, FACE, 0, deep(a.crown - LEVEL), 'rgba(88,127,157,1)', 'rgba(72,116,152,.8)', 'rgba(72,120,160,.45)')
    c.fill()
  }
  // Banks beyond the bridge, and the pale edge where the water meets this one.
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 60 }, (_, i) => FAR + ((BACK - FAR) * i) / 59).map((z) => [s * (shore(z) + Math.sin(z * 1.3) * 0.2), z])
    trace(c, edge)
    c.strokeStyle = 'rgba(88,130,104,.35)'
    c.lineWidth = 2.2
    c.stroke()
    trace(c, [...edge, [s * HALF, BACK], [s * HALF, FAR]])
    c.fillStyle = wash(c, 0, FAR, 0, BACK, P.field, P.grass, '#86ad6c')
    c.fill()
    trace(c, edge)
    c.strokeStyle = '#d8cfa4'
    c.lineWidth = 0.2
    c.stroke()
    trace(c, Array.from({ length: 80 }, (_, i) => FACE + ((NEAR - FACE) * i) / 79).map((z) => [s * (shore(z) + 0.13), z]))
    c.strokeStyle = 'rgba(236,246,248,.6)'
    c.lineWidth = 0.11 // touches the bank's ink line at 0.2; further out it reads as a lane marking
    c.setLineDash([2.6, 0.2, 1.2, 0.3, 3.4, 0.25])
    c.stroke()
    c.setLineDash([])
  }
})
function river(g, P) {
  const flat = (w, d, z, y, mat, order) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat)
    m.position.set(0, y, z)
    m.renderOrder = order
    g.add(m)
    return m
  }
  flat(HALF * 2, NEAR - FAR, (NEAR + FAR) / 2, LEVEL, new T.MeshBasicMaterial({ map: riverMap(P), toneMapped: false }), 0)
  // Two sheets of glints drift toward us at different speeds and take turns to brighten.
  const sheets = [61, 62].map((seed) => {
    const map = canvasTexture(768, 768, (c, w) => {
      const r = rnd(seed)
      c.lineCap = 'round'
      for (let i = 0; i < 34; i++) {
        const x = 40 + r() * (w - 150), y = 14 + r() * (w - 28), l = 14 + r() * 56
        c.strokeStyle = `rgba(244,251,255,${0.45 + r() * 0.5})`
        c.lineWidth = 3 + r() * 3.5
        trace(c, [[x, y], [x + l, y]])
        c.stroke()
      }
    }), d = NEAR - FACE - 0.6
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set((HALF * 2) / 9, d / 9)
    return flat(HALF * 2, d, NEAR - d / 2, LEVEL + 0.012, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), -1)
  })
  return (f) => sheets.forEach(({ material: m }, i) => {
    m.map.offset.set(i * 0.37 + Math.sin(f * 0.012 + i * 2) * 0.01, f * (0.0009 + i * 0.0005)) // about a hundredth of a unit a frame
    m.opacity = 0.5 + 0.3 * Math.sin(f * 0.045 + i * Math.PI)
  })
}
const RISE = 2.3
const lift = (u, z) => -0.25 + RISE * (1 - Math.exp(-u * 0.55)) + Math.sin(u * 0.8 + z * 0.5) * 0.12 * Math.min(1, u) // height above the water, u units inland
const bankMap = () => canvasTexture(1024, 1536, (c, w, h) => {
  const r = rnd(81)
  c.fillStyle = wash(c, 0, 0, w, 0, '#c9b886', '#9fbc69', '#97c069', '#90b966', '#8cb465', '#8ab264', '#8ab264', '#8ab264', '#8ab264')
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) { // soft mounds of light and shade, then tufts
    c.fillStyle = r() > 0.5 ? 'rgba(196,222,138,.16)' : 'rgba(66,112,72,.13)'
    c.beginPath()
    c.ellipse(r() * w, r() * h, 30 + r() * 70, 10 + r() * 18, 0, 0, TAU)
    c.fill()
  }
  c.lineCap = 'round'
  for (let i = 0; i < 300; i++) {
    const x = 90 + r() * (w - 90), y = r() * h, s = 7 + r() * 8
    c.strokeStyle = r() > 0.4 ? 'rgba(62,108,52,.6)' : 'rgba(214,236,156,.7)'
    c.lineWidth = 2.4
    for (const k of [-0.7, 0, 0.7]) { trace(c, [[x, y], [x + k * s, y - s * (1.3 - Math.abs(k) * 0.5)]]); c.stroke() }
  }
})
// Leaf dabs over a lumpy crown, so a round tree reads as foliage and not as a balloon. They run in slanting threes, because
// loose ones make eyes and a mouth. The map wraps round, so each ball can be turned its own way.
const leafMap = () => canvasTexture(256, 128, (c, w, h) => {
  const r = rnd(87)
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, w, h)
  c.lineCap = 'round'
  for (let i = 0; i < 26; i++) {
    const x = r() * w, y = h * (0.12 + 0.7 * r()), q = 4 + r() * 2, slant = r() > 0.5 ? 0.9 : -0.9
    c.strokeStyle = i % 3 ? 'rgba(48,96,58,.34)' : 'rgba(255,255,214,.9)'
    c.lineWidth = 3
    for (const k of [0, 1, 2]) for (const wrap of [0, w]) {
      c.beginPath()
      c.arc(x + k * q * 1.8 - wrap, y + k * q * slant, q, 0.15 * Math.PI, 0.85 * Math.PI)
      c.stroke()
    }
  }
})
function tree(P, map, seed, [lit, mid, shade], cast) {
  const g = new T.Group(), r = rnd(seed), ring = (n, y, wide, size) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + r() * 0.5; return [Math.cos(a) * wide, y + r() * 0.3, Math.sin(a) * wide * 0.8, size + r() * 0.14] })
  solid(g, new T.CylinderGeometry(0.13, 0.2, 1.5, 8), paint({ lit: '#b98a58', mid: P.bark, shade: P.barkLine }), P, { at: [0, 0.6, 0], crease: false, cast })
  const balls = [[0, 2.0, 0, 0.85], [0.1, 2.75, 0, 0.46], ...ring(7, 1.45, 0.82, 0.44), ...ring(5, 2.15, 0.62, 0.46)]
  solid(g, mergeGeometries(balls.map(([x, y, z, q]) => new T.SphereGeometry(q, 16, 10).rotateZ(x * 0.7).rotateY(r() * TAU).translate(x, y, z))), paint({ lit, mid, shade, map }), P, { crease: false, cast })
  return g
}
const reedMap = (P) => upright(2, 2.4, (c) => {
  const r = rnd(91), blades = Array.from({ length: 11 }, (_, i) => [0.55 + i * 0.09, 0.2 + i * 0.16 + (r() - 0.5) * 0.12, 1.1 + r() * 0.75, i % 4 === 1, 0.16 * ((i - 5) / 5) ** 2])
  c.lineCap = 'round'
  for (const pass of [0, 1]) for (const [x, tip, h, tail, foot] of blades) {
    c.beginPath()
    c.moveTo(x - 0.05, foot + 0.05)
    c.quadraticCurveTo(x - 0.03, h * 0.6, tip, h)
    c.quadraticCurveTo(x + 0.07, h * 0.6, x + 0.06, foot + 0.05)
    c.closePath()
    if (!pass) { c.strokeStyle = P.ink; c.lineWidth = 0.07; c.stroke() } else { c.fillStyle = r() > 0.5 ? '#7fae52' : '#5e9e44'; c.fill() }
    if (tail) { trace(c, [[tip, h - 0.05], [tip + 0.02, h + 0.3]]); c.strokeStyle = pass ? '#94602f' : P.ink; c.lineWidth = pass ? 0.12 : 0.19; c.stroke() }
  }
})
function banks(g, P) {
  const map = bankMap(), grass = paint({ lit: '#fffbe8', mid: '#f1f3dc', shade: '#9fb4a4', map }), blades = reedMap(P), reeds = []
  for (const s of [-1, 1]) {
    const cols = 16, rows = 40, geo = new T.PlaneGeometry(1, 1, cols, rows), { position: p, uv } = geo.attributes, z0 = FACE - 0.1
    for (let i = 0; i < p.count; i++) {
      const t = (i % (cols + 1)) / cols, z = z0 + ((NEAR - z0) * Math.floor(i / (cols + 1))) / rows, u = (s > 0 ? t : 1 - t) ** 1.6 * (END - shore(z))
      p.setXYZ(i, s * (shore(z) + u), LEVEL + lift(u, z), z)
      uv.setXY(i, u / 12, 1 - (z - z0) / (NEAR - z0))
    }
    geo.computeVertexNormals()
    solid(g, geo, grass, null, { cast: false, receive: true }).userData.outline = false
    rule(g, P, Array.from({ length: 60 }, (_, i) => { const z = FACE + ((NEAR - FACE) * i) / 59; return [s * (shore(z) + 0.2), LEVEL + 0.03, z] }))
  }
  const on = (s, u, z) => [s * (shore(z) + u), LEVEL + lift(u, z) - 0.05, z]
  // Two trees on each near bank, then tops behind the wall and trees seen through the arch. Those behind stand outside
  // the hero view or below the wall, and throw no shadow on the deck.
  const near = ['#a9d06c', '#6fa84e', '#2f6b3f'], back = ['#b3d58c', '#8cba74', '#5b9468'], map2 = leafMap()
  for (const [at, size, seed, tone] of [
    [on(-1, 1.75, 6.9), 1.2, 1, near], [on(-1, 1.7, 11.6), 0.9, 2, near], [on(1, 2.1, 6.6), 1.05, 3, near], [on(1, 1.5, 9.6), 1.2, 4, near],
    [[-9.4, -2.1, -6], 1.75, 5, back], [[-12.4, -1.5, -7], 2.1, 6, back], [[9.2, -2.5, -6.4], 1.75, 7, back], [[12, -1.4, -6.6], 2.1, 8, back],
    [[-5.6, -7, -13], 0.9, 9, back], [[-6.2, -7, -18], 1.2, 10, back], [[6, -7, -11.5], 0.9, 11, back], [[5.8, -7, -17], 1.1, 12, back],
  ]) {
    const t = tree(P, map2, seed, tone, tone === near)
    t.position.set(...at)
    t.scale.setScalar(size)
    g.add(t)
  }
  for (const [s, z, size] of [[-1, 6.6, 0.9], [-1, 9.6, 1.05], [-1, 14.2, 0.9], [1, 8.4, 1], [1, 12.6, 1.05], [1, 15, 0.85]]) {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2.4).translate(0, 1.2, 0), new T.MeshBasicMaterial({ map: blades, transparent: true, alphaTest: 0.3, toneMapped: false }))
    m.position.set(s * (shore(z) + 0.05), LEVEL + 0.02, z)
    m.scale.set(size * s, size, size)
    m.material.side = T.DoubleSide
    m.userData.outline = false
    g.add(m)
    reeds.push(m)
  }
  return (f) => reeds.forEach((m, i) => { m.rotation.z = Math.sin(f * 0.05 + i * 1.9) * 0.035 })
}

// ---- garlands ----
// Swags of leaves and flowers pinned under the ledge, clear of the big arch.
function garlands(g, P) {
  const w = 24, top = 0.2, h = 1.9, gap = 2.35, r = rnd(33),
    map = canvasTexture(w * PX, h * PX, (c) => {
      c.scale(PX, PX)
      c.translate(w / 2, top)
      const list = [], blooms = []
      for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
        const pin = 2.7 + j * gap, tones = s < 0 ? [P.plumLit, P.cream, '#d9a3dc'] : [P.amberLit, P.cream, '#f59a4a'],
          strand = (n, at) => { for (let i = 0; i <= n; i++) { const [x, y] = at(i / n); for (const k of [-1, 1]) list.push([s * x + (r() - 0.5) * 0.1, y + k * 0.07 + (r() - 0.5) * 0.06, 0.13 + r() * 0.05, r() * TAU]) } },
          bloom = (x, y, q, i) => blooms.push([s * x, y, q, tones[i % 3]])
        strand(26, (t) => [pin + t * gap, 0.2 + 2.6 * t * (1 - t)])
        strand(7, (t) => [pin + Math.sin(t * 5) * 0.04, 0.2 + t * 0.6])
        for (let i = 1; i < 8; i++) bloom(pin + (i / 8) * gap, 0.2 + 2.6 * (i / 8) * (1 - i / 8), i % 2 ? 0.15 : 0.19, i)
        ;[[0, 0.84, 0.13], [0.02, 0.62, 0.15], [-0.18, 0.25, 0.17], [0.18, 0.25, 0.17], [0, 0.36, 0.22]].forEach(([x, y, q], i) => bloom(pin + x, y, q, i + 1))
      }
      leaves(c, list, 'rgba(70,40,66,.3)', 0.03, 0.1, 0.12)
      leaves(c, list, '#2a3a24', 0.04)
      leaves(c, list, '#3f7a34')
      leaves(c, list.filter(() => r() > 0.45), '#76b04f', -0.02, -0.02, -0.02)
      for (const [x, y, q, tone] of blooms) {
        const petals = Array.from({ length: 5 }, (_, i) => [x + Math.sin((i * TAU) / 5) * q * 0.6, y - Math.cos((i * TAU) / 5) * q * 0.6, q * 0.52])
        discs(c, petals, P.ink, 0.03)
        discs(c, petals, tone)
        discs(c, [[x, y, q * 0.34]], tone === P.cream ? P.gold : '#fff6dc')
      }
    }),
    geo = new T.PlaneGeometry(w, h, 96, 6).translate(0, top - h / 2, 0), rest = geo.attributes.position.array.slice(),
    m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, toneMapped: false }))
  m.position.z = FACE + 0.27
  m.userData.outline = false
  g.add(m)
  // Pinned at the ledge, loosest at the tips.
  return (f) => {
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3], v = (Math.min(0, rest[i * 3 + 1]) / h) ** 2
      p.setX(i, x + (Math.sin(f * 0.055 + x * 0.6) + 0.4 * Math.sin(f * 0.13 + x * 1.7)) * 0.16 * v)
    }
    p.needsUpdate = true
  }
}

export function buildCrossing(scene, P) {
  const group = new T.Group()
  carryOn(group, P)
  nearFace(group, P)
  const ticks = [river(group, P), banks(group, P), garlands(group, P)]
  scene.add(group)
  return { group, tick: (f) => ticks.forEach((t) => t(f)) }
}
