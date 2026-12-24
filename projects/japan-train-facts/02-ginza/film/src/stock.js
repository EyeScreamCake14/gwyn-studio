// Story 2 · src/stock.js · rolling stock, the Tamaden Building and the two station interiors.
//
// Each builder takes (parent, opt), adds one THREE.Group to parent and returns it. Each is built in its own local
// frame (stated on the builder), in metres, with handles on group.userData, so a shot can place it anywhere along
// the line (placeOnLine below turns a builder's +x east along the line). World frame of the film: x east, z south
// (scene north is -z), y metres above sea level (TP).
// Facts follow ../story/research.json pictureFacts: the 100-type livery, size, front, doors and third rail; the
// 1000 series colours; tram silhouettes (colours not asserted); the Tamaden floors, plain pier front, round
// windows, east-face subway entry and west-facing 2F Tamagawa exit; the old side platforms, trusses, globe lamps
// and clock (1952 photo, generic); the 2020 island platform under white M-profile ribs. Every other dimension is
// an estimate and is marked as one where it matters.
// Colours are exact: every material carries a map (a plain white texel for flat colours), so cartoonize() leaves
// the researched livery alone (cream never drifts to lemon). Textures are painted here from fixed seeds, so the
// module needs no downloaded files and frames stay deterministic. No logos, no readable names (only the 'G').
import { T, group, mesh, box, cyl, ball, beam, batch, canvas, cached, seeded } from './world.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, sin, cos, abs, min, max, floor, ceil, atan2, hypot, sign, pow } = Math
const clamp01 = (v) => min(1, max(0, v))

// ---------- shared line constants (identical in every module) ----------
export const LINE_A = [188.8, -58.9] // tunnel portal (x, z)
export const LINE_B = [-153.8, 41.1] // Tamaden Building site (x, z)
export const RAIL_Y = 26.2 // rail top along the open cut, viaduct and old station (never printed)
export const PLATFORM_Y = 27.3 // old platform surface, about 12 m above the street
export const STREET_Y = 15.5 // street level at the old terminus
const LX = LINE_A[0] - LINE_B[0],
  LZ = LINE_A[1] - LINE_B[1],
  LLEN = hypot(LX, LZ)
export const LINE_LENGTH = LLEN
// Unit vector west to east along the line, and the rotation.y that turns a builder's local +x that way.
// A builder's local +z then points to the south side of the line.
export const LINE_DIR = [LX / LLEN, LZ / LLEN]
export const LINE_YAW = atan2(-LINE_DIR[1], LINE_DIR[0])
// World (x, z) at s metres east of LINE_B along the line, side metres to the south side.
export const linePoint = (s, side = 0) => [
  LINE_B[0] + LINE_DIR[0] * s - LINE_DIR[1] * side,
  LINE_B[1] + LINE_DIR[1] * s + LINE_DIR[0] * side,
]
export function placeOnLine(obj, s, y = 0, side = 0) {
  const [x, z] = linePoint(s, side)
  obj.position.set(x, y, z)
  obj.rotation.set(0, LINE_YAW, 0)
  return obj
}
// Chainages along the line (metres east of LINE_B): the Tamaden east face (28 m west of the JR tracks), the JR
// tracks, Meiji-dori under the 2020 station. Suggested placements: tamaden at TAMADEN_S; oldPlatform centre at
// OLD_S (its west 44 m then sit inside the Tamaden 3F); newStation centre at NEW_S, side NEW_SIDE.
// tamaden carries its own 3F platforms, so do not show it together with oldPlatform over the same stretch: the
// interior (oldPlatform) and the exterior (tamaden) are meant for different cuts; if both must be in one scene,
// build oldPlatform with x0 = TAMADEN_S - OLD_S + 0.5 so it starts at the Tamaden east face.
// The 2020 station centre (0, -10) projects to MEIJI_S and sits NEW_SIDE metres off the old line (to the north).
export const TAMADEN_S = 19.2,
  JR_S = 47.2,
  MEIJI_S = 161.9,
  OLD_S = 25,
  NEW_S = 161.9,
  NEW_SIDE = -5.95

// ---------- materials ----------
const K = (...a) => 'stock:' + a.join(':')
const WHITE = () =>
  cached(K('white'), () => {
    const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    t.colorSpace = T.SRGBColorSpace
    t.needsUpdate = true
    return t
  })
// A flat, exact colour (shared). side: 'double' or 'back' for open shells.
export function paint(color, rough = 0.7, metal = 0, side = '') {
  return cached(K('paint', color, rough, metal, side), () => {
    const m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map: WHITE() })
    if (side === 'double') m.side = T.DoubleSide
    if (side === 'back') m.side = T.BackSide
    return m
  })
}
// A per-instance emissive material (lamps, lenses, lit floors): its intensity is the handle.
function glow(color = '#ffe2a8', base = '#fff8ea') {
  return new T.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: 0, roughness: 0.4, map: WHITE() })
}
function hashStr(s) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
// A painted canvas texture, cached by name and drawn once from a seed taken from the name.
function tex(name, w, h, draw, repeat = true) {
  return cached(K('tex', name), () => {
    const c = canvas(w, h),
      q = c.getContext('2d')
    q.lineCap = q.lineJoin = 'round'
    draw(q, w, h, seeded(hashStr(name)))
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  })
}
function texMat(name, map, opt = {}, rx = 1, ry = 1, selfLit = 0) {
  return cached(K('texmat', name, rx, ry, selfLit), () => {
    const m = map.clone()
    m.repeat.set(rx, ry)
    m.needsUpdate = true
    const mat = new T.MeshStandardMaterial({ map: m, roughness: 0.8, ...opt })
    // selfLit: the texture also glows a little (interior fill for roofed sets the sun cannot reach)
    if (selfLit) Object.assign(mat, { emissiveMap: m, emissive: new T.Color('#ffffff'), emissiveIntensity: selfLit })
    return mat
  })
}
// Painted glass: a cool gradient with a diagonal sky streak, readable at phone size without transmission.
const glassTex = () =>
  tex(
    'glass',
    64,
    128,
    (q, w, h) => {
      const g = q.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#7fa6c4')
      g.addColorStop(0.42, '#3d5e7a')
      g.addColorStop(1, '#22354a')
      q.fillStyle = g
      q.fillRect(0, 0, w, h)
      q.fillStyle = 'rgba(255,255,255,0.32)'
      q.beginPath()
      q.moveTo(w * 0.18, 0)
      q.lineTo(w * 0.52, 0)
      q.lineTo(0, h * 0.62)
      q.lineTo(0, h * 0.3)
      q.fill()
      q.fillStyle = 'rgba(255,255,255,0.16)'
      q.beginPath()
      q.moveTo(w * 0.66, 0)
      q.lineTo(w * 0.78, 0)
      q.lineTo(w * 0.1, h * 0.82)
      q.lineTo(0, h * 0.82)
      q.fill()
    },
    false,
  )
export const glass = (tone = '#ffffff') =>
  cached(K('glass', tone), () => new T.MeshStandardMaterial({ map: glassTex(), color: tone, roughness: 0.2, metalness: 0.15 }))
const radial = () =>
  tex(
    'pool',
    128,
    128,
    (q, w) => {
      const g = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.4, 'rgba(255,255,255,0.55)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      q.fillStyle = g
      q.fillRect(0, 0, w, w)
    },
    false,
  )
// Ginza-orange sign: an orange circle with a white G and plain bars (no station name).
const gSign = () =>
  tex(
    'gsign',
    512,
    96,
    (q, w, h) => {
      q.fillStyle = '#2b3035'
      q.fillRect(0, 0, w, h)
      q.fillStyle = '#f39a1e'
      q.fillRect(0, h - 9, w, 9)
      q.beginPath()
      q.arc(h / 2 + 8, h / 2 - 4, h * 0.36, 0, 2 * PI)
      q.fill()
      q.fillStyle = '#ffffff'
      q.font = '900 ' + floor(h * 0.48) + 'px "Nunito Sans", sans-serif'
      q.textAlign = 'center'
      q.textBaseline = 'middle'
      q.fillText('G', h / 2 + 8, h / 2 - 1)
      q.fillStyle = '#eef0f1'
      q.fillRect(h + 20, h * 0.24, w * 0.44, h * 0.13)
      q.fillRect(h + 20, h * 0.5, w * 0.3, h * 0.09)
      q.fillRect(w - 70, h * 0.3, 44, h * 0.2)
    },
    false,
  )

// ---------- geometry helpers ----------
const crease = (g) => toCreasedNormals(g, 0.62)
// Car plan: straight sides and superellipse ends (front +x: depth Af, exponent nf; rear: Ar, nr). Points (x, z).
export function capsule(L, W, Af, nf = 2.6, Ar = Af, nr = nf, seg = 18) {
  const h = W / 2,
    xf = L / 2 - Af,
    xr = L / 2 - Ar,
    pts = []
  for (let i = 0; i <= seg; i++) {
    const t = -PI / 2 + (PI * i) / seg,
      c = cos(t),
      s = sin(t)
    pts.push([xf + Af * pow(abs(c), 2 / nf), h * sign(s) * pow(abs(s), 2 / nf)])
  }
  for (let i = 0; i <= seg; i++) {
    const t = PI / 2 + (PI * i) / seg,
      c = cos(t),
      s = sin(t)
    pts.push([-xr - Ar * pow(abs(c), 2 / nr), h * sign(s) * pow(abs(s), 2 / nr)])
  }
  return pts
}
const shapeOf = (pts) => new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)))
// Vertical prism of a plan between two heights.
function prism(pts, y0, y1) {
  const g = new T.ExtrudeGeometry(shapeOf(pts), { depth: y1 - y0, bevelEnabled: false, curveSegments: 4 })
  g.rotateX(-PI / 2)
  g.translate(0, y0, 0)
  return g
}
// Rounded roof: pts is the plan inset by size; the bevel grows back to the full plan at height y and curves up
// by rise to a flat top.
function dome(pts, y, rise, size) {
  const g = new T.ExtrudeGeometry(shapeOf(pts), {
    depth: 0.002,
    bevelEnabled: true,
    bevelThickness: rise,
    bevelSize: size,
    bevelSegments: 7,
    curveSegments: 4,
  })
  g.rotateX(-PI / 2)
  g.translate(0, y, 0)
  return g
}
// Side wall between two closed loops of [x, y, z] (same point count), facing away from the loops' centre.
function loopSkin(lo, hi, uvs) {
  const pos = [],
    uv = [],
    n = lo.length
  let cx = 0,
    cz = 0
  for (const p of lo) (cx += p[0] / n), (cz += p[2] / n)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      a = lo[i],
      b = lo[j],
      c = hi[j],
      d = hi[i],
      // outward test on this quad
      ex = b[0] - a[0],
      ez = b[2] - a[2],
      mx = (a[0] + b[0]) / 2 - cx,
      mz = (a[2] + b[2]) / 2 - cz,
      out = ez * mx - ex * mz < 0
    const tri = out ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
    const tuv = uvs ? (out ? [uvs[0][i], uvs[0][j], uvs[1][j], uvs[0][i], uvs[1][j], uvs[1][i]] : [uvs[0][i], uvs[1][j], uvs[0][j], uvs[0][i], uvs[1][i], uvs[1][j]]) : null
    for (let k = 0; k < 6; k++) {
      pos.push(...tri[k])
      if (tuv) uv.push(...tuv[k])
      else uv.push(0, 0)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return crease(g)
}
// Wall around a closed plan (x, z) from y0 to y1, UVs in metres (u along the wall, v up). Closes the loop.
function loopWall(pts, y0, y1) {
  const loop = [...pts, pts[0]]
  let s = 0
  const us = loop.map((p, i) => (i ? (s += hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1])) : 0))
  const lo = loop.map(([x, z]) => [x, y0, z]),
    hi = loop.map(([x, z]) => [x, y1, z])
  // open strip (last point repeats the first) so the u seam is clean
  const pos = [],
    uv = []
  let cx = 0,
    cz = 0
  for (const p of pts) (cx += p[0] / pts.length), (cz += p[1] / pts.length)
  for (let i = 0; i < loop.length - 1; i++) {
    const a = lo[i],
      b = lo[i + 1],
      c = hi[i + 1],
      d = hi[i],
      ex = b[0] - a[0],
      ez = b[2] - a[2],
      out = ez * ((a[0] + b[0]) / 2 - cx) - ex * ((a[2] + b[2]) / 2 - cz) < 0,
      A = [us[i], y0],
      B = [us[i + 1], y0],
      C = [us[i + 1], y1],
      D = [us[i], y1],
      tri = out ? [a, b, c, a, c, d] : [a, c, b, a, d, c],
      tuv = out ? [A, B, C, A, C, D] : [A, C, B, A, D, C]
    for (let k = 0; k < 6; k++) pos.push(...tri[k]), uv.push(...tuv[k])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return crease(g)
}
// Flat horizontal cap of a plan (x, z) at height y, facing up (or down).
function cap(pts, y, down = false) {
  const g = new T.ShapeGeometry(new T.Shape(pts.map(([x, z]) => new T.Vector2(x, down ? z : -z))))
  g.rotateX(down ? PI / 2 : -PI / 2)
  g.translate(0, y, 0)
  return g
}
// Front-surface sampler of a capsule end: z → point on the nose (pushed out by `out`) and the yaw that turns a
// flat pane's +x to the surface normal. end = 1 for the +x end, -1 for the -x end.
function noseOf(L, W, A, n) {
  const h = W / 2,
    x0 = L / 2 - A,
    fx = (z) => x0 + A * pow(max(0, 1 - pow(min(1, abs(z) / h), n)), 1 / n)
  return (z, out = 0, end = 1) => {
    const e = 1e-3,
      d = (fx(z + e) - fx(z - e)) / (2 * e),
      k = hypot(1, d),
      nx = 1 / k,
      nz = -d / k
    return { x: end * (fx(z) + nx * out), z: z + nz * out, yaw: atan2(-nz, end * nx) }
  }
}
function onNose(parent, m, nose, z, y, w, ht, out = 0.012, end = 1, t = 0.02) {
  const p = nose(z, out, end),
    o = box(parent, m, p.x, y, p.z, t, ht, w)
  o.rotation.y = p.yaw
  return o
}
// A thin band that follows a nose between heights (each row may use its own nose sampler), UV 0..1.
function noseBand(rows, zm, out, end = 1, seg = 18) {
  const pos = [],
    uv = [],
    idx = []
  rows.forEach(([y, nose], r) => {
    for (let i = 0; i <= seg; i++) {
      const z = -zm + (2 * zm * i) / seg,
        p = nose(z, out, end)
      pos.push(p.x, y, p.z)
      uv.push(i / seg, r)
    }
  })
  for (let i = 0; i < seg; i++) {
    const a = i,
      b = i + 1,
      c = seg + 1 + i + 1,
      d = seg + 1 + i
    if (end > 0) idx.push(a, d, b, b, d, c)
    else idx.push(a, b, d, b, c, d)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// Split a long run into pieces (long thin faces lose depth precision in software WebGL).
function pieces(a, b, step = 30) {
  const out = []
  for (let x = a; x < b - 1e-6; x += step) out.push([x, min(b, x + step)])
  return out
}
// Rectangle and arch outlines for wall holes (wall-local x along the wall, y up).
const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1, path: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] })
function arch(x0, x1, y0, spring, rise, seg = 16) {
  const c = x1 - x0,
    R = ((c * c) / 4 + rise * rise) / (2 * rise),
    xm = (x0 + x1) / 2,
    cy = spring + rise - R,
    a = Math.asin(min(1, c / 2 / R)),
    top = []
  for (let i = 1; i < seg; i++) {
    const t = a - (2 * a * i) / seg
    top.push([xm + R * sin(t), cy + R * cos(t)])
  }
  return { x0, y0, x1, y1: spring + rise, spring, path: [[x0, y0], [x1, y0], [x1, spring], ...top, [x0, spring]] }
}
// Flat wall with holes (ShapeGeometry) facing +z. uvUnit: UV 0..1 over Lw × H (else metres).
// A hole that starts at the bottom edge is cut as a notch in the outline.
function wallShape(Lw, H, holes = [], uvUnit = true) {
  const notches = holes.filter((h) => h.y0 <= 1e-3).sort((a, b) => a.x0 - b.x0),
    outline = [[0, 0]]
  for (const n of notches) outline.push([n.x0, 0], [n.x0, n.y1], [n.x1, n.y1], [n.x1, 0])
  outline.push([Lw, 0], [Lw, H], [0, H])
  const s = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
  for (const h of holes) if (h.y0 > 1e-3) s.holes.push(new T.Path(h.path.map(([x, y]) => new T.Vector2(x, y))))
  const g = new T.ShapeGeometry(s, 8)
  if (uvUnit) {
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / Lw, uv.getY(i) / H)
  }
  return g
}
// Cast and receive shadows on every opaque mesh in a group (after batching).
function shade(g) {
  g.traverse((o) => {
    if ((o.isMesh || o.isInstancedMesh) && !o.material.transparent) o.castShadow = o.receiveShadow = true
  })
  return g
}

// ---------- track ----------
// Standard-gauge track (1435 mm, Ginza Line) along x from x0 to x1 at centre z, rail top at y.
// opt.third: +1 or -1 puts a third rail 1.3 m to that side (z sign) with insulators and a guard board.
// opt.sleeper: sleeper colour; opt.embed: rails only, set into a floor (street tram track).
export function track(parent, x0, x1, z, y, opt = {}) {
  const g = group(parent),
    rail = paint('#8f8c88', 0.32, 0.7),
    sleeper = paint(opt.sleeper ?? '#6c5844', 0.85)
  g.name = 'track'
  for (const [a, b] of pieces(x0, x1, 30))
    for (const s of [-1, 1]) box(g, rail, (a + b) / 2, opt.embed ? y + 0.012 : y - 0.075, z + s * 0.7525, b - a, opt.embed ? 0.025 : 0.15, 0.08)
  if (!opt.embed) {
    const sp = opt.spacing ?? 0.7
    for (let x = x0 + sp / 2; x < x1; x += sp) box(g, sleeper, x, y - 0.21, z, 0.22, 0.12, 2.3)
  }
  if (opt.third) {
    const tz = z + opt.third * 1.3
    for (const [a, b] of pieces(x0, x1, 30)) {
      box(g, rail, (a + b) / 2, y + 0.02, tz, b - a, 0.09, 0.08)
      if (opt.guard !== false) box(g, paint('#7c6a52', 0.8), (a + b) / 2, y + 0.2, tz + opt.third * 0.04, b - a, 0.035, 0.3)
    }
    for (let x = x0 + 1.5; x < x1; x += 3) box(g, paint('#dcd6c8', 0.6), x, y - 0.07, tz, 0.12, 0.16, 0.12)
  }
  batch(g)
  return shade(g)
}
// face: the side the buffer faces (the arriving train's side), +1 = +x, -1 = -x.
function bufferStop(parent, x, z, y, face = 1) {
  const g = group(parent, x, y, z),
    m = paint('#4a4642', 0.7, 0.3),
    beamM = paint('#b8402e', 0.6)
  for (const s of [-1, 1]) beam(g, m, [-face * 1.2, -0.1, s * 0.75], [0, 1.0, s * 0.75], 0.14, 0.14)
  box(g, beamM, 0, 0.95, 0, 0.25, 0.3, 2.0)
  return shade(g)
}

// ---------- running gear ----------
function bogie(parent, x, o = {}) {
  const r = o.r ?? 0.43,
    wb = o.wb ?? 2.1,
    fz = o.frameZ ?? 1.0,
    m = o.mat ?? paint('#2b2d30', 0.7, 0.2),
    wheel = paint('#3a3836', 0.45, 0.6),
    steel = paint('#8f8c88', 0.35, 0.7),
    b = group(parent, x, 0, 0)
  for (const s of [-1, 1]) {
    box(b, m, 0, r + 0.06, s * fz, wb + 0.75, 0.3, 0.12)
    for (const a of [-1, 1]) {
      cyl(b, wheel, (a * wb) / 2, r, s * 0.75, r, 0.12, 'z', 20)
      box(b, m, (a * wb) / 2, r, s * fz, 0.36, 0.28, 0.17)
    }
    if (o.shoe !== false) {
      box(b, m, 0, 0.21, s * 1.22, 0.9, 0.06, 0.34)
      box(b, steel, 0, 0.1, s * 1.34, 0.36, 0.05, 0.22)
    }
  }
  box(b, m, 0, r + 0.2, 0, 0.55, 0.24, 2.0)
  for (const a of [-1, 1]) cyl(b, m, (a * wb) / 2, r, 0, 0.07, 1.5, 'z', 8)
  return b
}

// ---------- the 1938 Tokyo Rapid Railway 100-type ----------
// Local frame: origin at the body centre on rail level (y = 0 is the rail top), long axis +x forward, +z to the
// right of the direction of travel. 16.0 m over couplers, 2.59 m wide, 3.5 m tall (Subway Museum leaflet).
// Cream (muted yellow) upper half, dark green lower half, silver roof (Metro Archive). One headlight on the roof
// centreline at each end, three front windows with a number plate under the middle one, slit ventilators at
// the upper front corners, tall side windows, three single doors a side, two bogies, third-rail shoes.
// Estimated: window and door spacing, bogie centres (10.2 m), roof ventilators, underfloor boxes.
// opt.doors 0..1 opens the doors (both sides); opt.light 0..1 lights the +x headlight.
// userData: { length, width, height, setDoors(k), setLight(k), lens }.
export const CAR100 = { length: 16, body: 15.6, width: 2.59, height: 3.5 }
export function car100(parent, opt = {}) {
  const L = 15.6,
    W = 2.59,
    A = 0.85,
    n = 2.6,
    h = W / 2
  const g = group(parent)
  g.name = 'car100'
  const geo = (k, f) => cached(K('c100', k), f)
  // dark green (濃緑色), a touch lighter than a measured paint chip so the shaded side still reads green
  const green = paint('#305f3c', 0.5, 0.05),
    cream = paint('#efe1a8', 0.5, 0.05),
    silver = paint('#c5cacd', 0.36, 0.45),
    dark = paint('#2a2c2f', 0.7, 0.2),
    frame = paint('#d6c58a', 0.5),
    inner = paint('#3a3430', 0.85),
    win = glass()
  const plan = geo('plan', () => capsule(L, W, A, n))
  mesh(geo('lower', () => crease(prism(plan, 0.95, 1.95))), green, g)
  mesh(geo('upper', () => crease(prism(plan, 1.95, 3.0))), cream, g)
  mesh(geo('roof', () => crease(dome(capsule(L - 1.24, W - 1.24, A - 0.62, n), 3.0, 0.45, 0.62))), silver, g)
  mesh(geo('eave', () => crease(prism(capsule(L + 0.05, W + 0.05, A + 0.025, n), 2.96, 3.025))), dark, g)
  const panes = group(g)
  for (const s of [-1, 1]) {
    for (const [x, w] of [[-6.45, 0.55], [-4.2, 0.7], [-3.25, 0.7], [-2.3, 0.7], [-1.35, 0.7], [1.35, 0.7], [2.3, 0.7], [3.25, 0.7], [4.2, 0.7], [6.45, 0.55]]) {
      box(panes, frame, x, 2.445, s * (h + 0.006), w + 0.1, 0.95, 0.012)
      box(panes, win, x, 2.445, s * (h + 0.012), w, 0.85, 0.012)
    }
  }
  // Doors: single leaves; the end doors slide toward the middle, the centre door toward +x (pockets estimated).
  const doors = []
  for (const s of [-1, 1])
    for (const xc of [-5.3, 0, 5.3]) {
      box(g, inner, xc, 1.98, s * (h + 0.004), 0.86, 1.8, 0.01)
      for (const e of [-1, 1]) box(panes, dark, xc + e * 0.47, 1.98, s * (h + 0.03), 0.035, 1.84, 0.01)
      box(panes, dark, xc, 2.905, s * (h + 0.03), 0.975, 0.035, 0.01)
      const p = xc === 0 ? 1 : -sign(xc),
        leaf = group(g, xc + p * 0.45, 0, s * (h + 0.016)),
        c = -p * 0.45
      box(leaf, green, c, 1.515, 0, 0.9, 0.87, 0.022)
      box(leaf, cream, c, 2.415, 0, 0.9, 0.93, 0.022)
      box(leaf, win, c, 2.42, s * 0.012, 0.48, 0.72, 0.012)
      doors.push(leaf)
    }
  const nose = noseOf(L, W, A, n),
    lens = glow('#fff0c0', '#fbf4de'),
    plate = texMat(
      'plate100',
      tex(
        'plate100',
        64,
        28,
        (q, w, hh) => {
          q.fillStyle = '#f1ead6'
          q.fillRect(0, 0, w, hh)
          q.fillStyle = '#2b2a28'
          q.fillRect(8, 9, 20, 10)
          q.fillRect(34, 9, 8, 10)
          q.fillRect(46, 9, 10, 10)
          q.strokeStyle = '#8f8670'
          q.lineWidth = 2
          q.strokeRect(1, 1, w - 2, hh - 2)
        },
        false,
      ),
      { roughness: 0.5 },
    ),
    slit = texMat(
      'slit100',
      tex(
        'slit100',
        32,
        64,
        (q, w, hh) => {
          q.fillStyle = '#e2d39a'
          q.fillRect(0, 0, w, hh)
          q.fillStyle = '#2c2b28'
          for (let i = 0; i < 4; i++) q.fillRect(3 + i * 7.5, 5, 3.6, hh - 10)
        },
        false,
      ),
      { roughness: 0.6 },
    )
  for (const end of [1, -1]) {
    for (const [z, w] of [[-0.74, 0.56], [0, 0.62], [0.74, 0.56]]) {
      onNose(panes, frame, nose, z, 2.45, w + 0.1, 0.92, 0.004, end, 0.012)
      onNose(panes, win, nose, z, 2.45, w, 0.82, 0.011, end, 0.012)
    }
    onNose(g, plate, nose, 0, 1.8, 0.46, 0.2, 0.01, end, 0.014)
    for (const z of [-1.06, 1.06]) onNose(g, slit, nose, z, 2.66, 0.17, 0.36, 0.008, end, 0.01)
    // Headlight on the roof centreline: housing, base and lens (only the +x lens glows).
    cyl(g, silver, end * 7.45, 3.47, 0, 0.13, 0.28, 'x', 18)
    box(g, silver, end * 7.4, 3.38, 0, 0.3, 0.12, 0.24)
    cyl(g, end > 0 ? lens : paint('#8d897c', 0.4), end * 7.596, 3.47, 0, 0.105, 0.012, 'x', 20)
    box(g, dark, end * 7.92, 0.82, 0, 0.36, 0.16, 0.22)
    box(g, dark, end * 7.62, 0.98, 0, 0.18, 0.08, 1.5)
  }
  for (const x of [-4.5, -1.5, 1.5, 4.5]) ball(g, silver, x, 3.45, 0, 0.3, 0.11, 0.24, 12)
  box(g, dark, 0, 0.86, 0, 13.6, 0.2, 2.2)
  box(g, dark, -2.4, 0.56, 0.25, 2.6, 0.4, 1.6)
  box(g, dark, 1.6, 0.6, -0.3, 1.8, 0.34, 1.3)
  box(g, dark, 2.95, 0.62, 0.55, 0.8, 0.3, 0.6)
  bogie(g, -5.1)
  bogie(g, 5.1)
  batch(panes)
  shade(g)
  const setDoors = (k) => {
    k = clamp01(k)
    for (const d of doors) (d.scale.x = max(1e-3, 1 - k)), (d.visible = k < 0.999)
  }
  const setLight = (k) => (lens.emissiveIntensity = clamp01(k) * 3)
  setDoors(opt.doors ?? 0)
  setLight(opt.light ?? 0)
  g.userData = { ...CAR100, setDoors, setLight, lens }
  return g
}

// ---------- Tokyo Metro 1000 series (2012-) ----------
// Local frame as car100: origin at the body centre on rail level, +x forward. 16 m, 2.55 m wide.
// Lemon-yellow body, black window band with a dark rounded front, orange and white line accents below the band,
// red-lead (orange-brown) roof, two headlights, double sliding doors (three a side). No logos.
// opt.cab: 'front' (+x end is a cab, -x a gangway end; default), 'both' or 'none'.
// opt.doors 0..1, opt.light 0..1 (headlights of the +x cab; tail lights of a -x cab when opt.tail).
// userData: { length, width, height, setDoors(k), setLight(k) }.
export function car1000(parent, opt = {}) {
  const cab = opt.cab ?? 'front',
    L = 15.6,
    W = 2.55,
    h = W / 2,
    CAB = 1.3,
    FLAT = 0.24,
    Af = cab === 'none' ? FLAT : CAB,
    Ar = cab === 'both' ? CAB : FLAT,
    nf = cab === 'none' ? 6 : 2.2,
    nr = cab === 'both' ? 2.2 : 6
  const g = group(parent)
  g.name = 'car1000'
  const geo = (k, f) => cached(K('c1000', cab, k), f)
  const lemon = paint('#ffd83a', 0.42, 0.05),
    black = paint('#17191c', 0.35, 0.1),
    orange = paint('#f39a1e', 0.45),
    white = paint('#f4f3ee', 0.45),
    roofM = paint('#93503a', 0.6),
    grey = paint('#3d4146', 0.6, 0.25),
    inner = paint('#d9d3c5', 0.7),
    win = glass('#d3e2ee')
  // The cab face leans back above the window sill: rows (y, recession of the nose tip).
  const lean = (y) => (y <= 2.0 ? 0 : y <= 2.86 ? (0.16 * (y - 2.0)) / 0.86 : 0.16 + (0.08 * (y - 2.86)) / 0.19)
  const planAt = (y) => {
    const r = lean(y)
    return capsule(L, W, Af - (cab === 'none' ? 0 : r), nf, Ar - (cab === 'both' ? r : 0), nr)
  }
  const band = (y0, y1, m, k) => {
    const lo = planAt(y0).map(([x, z]) => [x, y0, z]),
      hi = planAt(y1).map(([x, z]) => [x, y1, z])
    mesh(geo(k, () => loopSkin(lo, hi)), m, g)
  }
  band(0.95, 1.86, lemon, 'b1')
  band(1.86, 1.91, white, 'b2')
  band(1.91, 2.0, orange, 'b3')
  band(2.0, 2.86, black, 'b4')
  band(2.86, 3.05, lemon, 'b5')
  mesh(geo('floor', () => cap(planAt(0.95), 0.95, true)), grey, g)
  const Atop = (cab === 'none' ? FLAT : CAB - lean(3.05)),
    Artop = cab === 'both' ? CAB - lean(3.05) : FLAT
  mesh(geo('roof', () => crease(dome(capsule(L - 1.16, W - 1.16, max(0.06, Atop - 0.58), nf, max(0.06, Artop - 0.58), nr), 3.05, 0.4, 0.58))), roofM, g)
  const panes = group(g)
  const cabWin = (end) => (end > 0 ? cab !== 'none' : cab === 'both')
  for (const s of [-1, 1]) {
    for (const x of [-3.25, -1.65, 1.65, 3.25]) box(panes, win, x, 2.43, s * (h + 0.008), 1.5, 0.7, 0.012)
    for (const end of [1, -1]) box(panes, win, end * (cabWin(end) ? 6.12 : 6.3), 2.43, s * (h + 0.008), cabWin(end) ? 0.5 : 0.9, 0.7, 0.012)
  }
  const doors = []
  for (const s of [-1, 1])
    for (const xc of [-5, 0, 5]) {
      box(g, inner, xc, 1.92, s * (h + 0.004), 1.26, 1.86, 0.01)
      for (const e of [-1, 1]) box(panes, grey, xc + e * 0.66, 1.92, s * (h + 0.03), 0.04, 1.9, 0.01)
      box(panes, grey, xc, 2.87, s * (h + 0.03), 1.36, 0.04, 0.01)
      for (const p of [-1, 1]) {
        const leaf = group(g, xc + p * 0.65, 0, s * (h + 0.016)),
          c = -p * 0.325
        box(leaf, lemon, c, 1.44, 0, 0.65, 0.88, 0.022)
        box(leaf, white, c, 1.885, 0, 0.65, 0.05, 0.022)
        box(leaf, orange, c, 1.955, 0, 0.65, 0.09, 0.022)
        box(leaf, black, c, 2.43, 0, 0.65, 0.86, 0.022)
        box(leaf, win, c, 2.43, s * 0.012, 0.42, 0.66, 0.012)
        doors.push(leaf)
      }
    }
  // Cab faces: windshield on the leaning band, dark destination display (no text), headlights, tail lights.
  const lamps = { 1: [], '-1': [] },
    tails = { 1: [], '-1': [] }
  for (const end of [1, -1]) {
    if (!cabWin(end)) {
      // gangway end: a door with a window
      box(g, grey, end * (L / 2 + 0.01), 1.92, 0, 0.04, 1.86, 0.84)
      box(g, win, end * (L / 2 + 0.03), 2.4, 0, 0.02, 0.62, 0.5)
      box(g, grey, end * (L / 2 + 0.25), 0.82, 0, 0.5, 0.16, 0.22)
      continue
    }
    const noseAt = (y) => noseOf(L, W, CAB - lean(y), 2.2)
    const ws = new T.Mesh(geo('ws' + end, () => noseBand([[2.1, noseAt(2.1)], [2.8, noseAt(2.8)]], 0.95, 0.012, end)), win)
    g.add(ws)
    const disp = new T.Mesh(geo('disp' + end, () => noseBand([[2.62, noseAt(2.62)], [2.76, noseAt(2.76)]], 0.36, 0.02, end)), paint('#0c0d0f', 0.3))
    g.add(disp)
    // the dark front: the black band carries on down the middle of the cab face to just above the lamps
    g.add(new T.Mesh(geo('mask' + end, () => noseBand([[1.62, noseAt(1.62)], [2.0, noseAt(2.0)]], 0.98, 0.006, end)), black))
    const nose = noseAt(1.35)
    for (const z of [-0.8, 0.8]) {
      onNose(g, black, nose, z, 1.36, 0.44, 0.2, 0.008, end, 0.02)
      const l = glow('#ffffff', '#f2f4f6')
      onNose(g, l, nose, z, 1.37, 0.3, 0.1, 0.02, end, 0.012)
      lamps[end].push(l)
      const t = glow('#ff3b2e', '#7b1f1a')
      onNose(g, t, nose, z * 1.27, 1.37, 0.1, 0.08, 0.014, end, 0.012)
      tails[end].push(t)
    }
    box(g, grey, end * (L / 2 - 0.4), 0.58, 0, 0.45, 0.5, 2.2)
    box(g, grey, end * (L / 2 + 0.25), 0.82, 0, 0.5, 0.16, 0.22)
  }
  for (const x of [-3.8, 3.8]) box(g, paint('#d8d9d6', 0.5), x, 3.5, 0, 2.3, 0.2, 1.4)
  box(g, grey, 0, 0.86, 0, 13.4, 0.2, 2.2)
  box(g, grey, -2.2, 0.58, 0.3, 2.6, 0.38, 1.5)
  box(g, grey, 1.8, 0.6, -0.3, 2.0, 0.34, 1.3)
  bogie(g, -5.0, { mat: grey })
  bogie(g, 5.0, { mat: grey })
  batch(panes)
  shade(g)
  const setDoors = (k) => {
    k = clamp01(k)
    for (const d of doors) (d.scale.x = max(1e-3, 1 - k)), (d.visible = k < 0.999)
  }
  // Headlights of the +x cab; a 'both' car shows red tail lights at its -x cab; opt.tail lights the red lamps of
  // the +x cab (for the last car of a train, turned round).
  const setLight = (k) => {
    k = clamp01(k)
    for (const l of lamps[1]) l.emissiveIntensity = k * 2.5
    for (const l of tails['-1']) l.emissiveIntensity = k * 2
    for (const l of tails[1]) l.emissiveIntensity = opt.tail ? 2 : 0
  }
  setDoors(opt.doors ?? 0)
  setLight(opt.light ?? 0)
  g.userData = { length: 16, width: W, height: 3.5, setDoors, setLight }
  return g
}

// A train of n cars of one kind ('car100' or 'car1000'), centred on the local origin at rail level, leading
// car at +x. The last car is turned round, so a 1000 series train has a cab at both ends.
// userData: { cars, length, setDoors(k), setLight(k) }.
export function train(parent, kind = 'car1000', n = 2, opt = {}) {
  const g = group(parent),
    cars = []
  g.name = 'train ' + kind
  for (let i = 0; i < n; i++) {
    const cab = n === 1 ? 'both' : i === 0 || i === n - 1 ? 'front' : 'none',
      c = kind === 'car100' ? car100(g, opt) : car1000(g, { ...opt, cab, tail: i === n - 1 && n > 1 })
    c.position.x = ((n - 1) * 16) / 2 - i * 16
    if (i === n - 1 && n > 1) c.rotation.y = PI
    if (i > 0) c.userData.setLight(0)
    cars.push(c)
  }
  g.userData = {
    cars,
    length: n * 16,
    setDoors: (k) => cars.forEach((c) => c.userData.setDoors(k)),
    setLight: (k) => cars[0].userData.setLight(k),
  }
  return g
}

// ---------- street trams (background silhouettes, colours not asserted) ----------
function facetPlan(L, W, c, fa) {
  const h = W / 2
  return [
    [L / 2 - fa, -h],
    [L / 2, -c],
    [L / 2, c],
    [L / 2 - fa, h],
    [-L / 2 + fa, h],
    [-L / 2, c],
    [-L / 2, -c],
    [-L / 2 + fa, -h],
  ]
}
function streetCar(parent, o) {
  const { L, W, c, fa, clerestory } = o,
    h = W / 2,
    g = group(parent)
  const geo = (k, f) => cached(K('tram', o.kind, k), f)
  const upper = paint(o.upper, 0.75),
    lower = paint(o.lower, 0.75),
    roofM = paint('#8b8a85', 0.8),
    dark = paint('#3b3c3d', 0.75, 0.15),
    win = glass('#a9b0b3')
  const plan = facetPlan(L, W, c, fa)
  mesh(geo('lower', () => crease(prism(plan, 0.62, 1.55))), lower, g)
  mesh(geo('upper', () => crease(prism(plan, 1.55, 2.85))), upper, g)
  mesh(geo('roof', () => crease(dome(facetPlan(L - 0.8, W - 0.8, max(0.12, c - 0.3), fa * 0.7), 2.85, 0.28, 0.4))), roofM, g)
  let roofTop = 3.13
  if (clerestory) {
    box(g, roofM, 0, 3.27, 0, L - 3.6, 0.3, 1.1)
    for (const s of [-1, 1]) box(g, dark, 0, 3.28, s * 0.56, L - 4.2, 0.14, 0.02)
    roofTop = 3.42
  }
  const panes = group(g),
    nwin = floor((L - 3.2) / 0.82)
  for (const s of [-1, 1]) {
    for (let i = 0; i < nwin; i++) box(panes, win, -((nwin - 1) * 0.82) / 2 + i * 0.82, 2.17, s * (h + 0.008), 0.64, 0.8, 0.012)
    for (const e of [-1, 1]) {
      box(g, dark, e * (L / 2 - fa - 0.55), 1.62, s * (h + 0.006), 0.78, 2.0, 0.012)
      box(panes, win, e * (L / 2 - fa - 0.55), 2.2, s * (h + 0.014), 0.56, 0.72, 0.012)
    }
  }
  for (const e of [-1, 1]) {
    box(panes, win, e * (L / 2 + 0.008), 2.17, 0, 0.012, 0.8, 2 * c - 0.14)
    for (const s of [-1, 1]) {
      // the two angled front panes
      const ax = L / 2,
        az = c,
        bx = L / 2 - fa,
        bz = h,
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2,
        len = hypot(ax - bx, bz - az),
        nx = (bz - az) / len,
        nz = (ax - bx) / len,
        p = box(panes, win, e * (mx + nx * 0.008), 2.17, s * (mz + nz * 0.008), 0.012, 0.8, len * 0.66)
      p.rotation.y = atan2(-s * nz, e * nx)
    }
    cyl(g, paint('#d4d1c8', 0.5), e * (L / 2 + 0.05), 1.25, 0, 0.11, 0.1, 'x', 14)
    // lifeguard tray under the front, no wider than the flat front face
    box(g, dark, e * (L / 2 + 0.07), 0.5, 0, 0.18, 0.1, 2 * c + 0.2)
  }
  box(g, dark, 0, 0.6, 0, L - 1.2, 0.18, W - 0.3)
  for (const e of [-1, 1]) bogie(g, e * (L / 2 - 2.7), { r: 0.33, wb: 1.5, frameZ: 0.95, shoe: false, mat: dark })
  // Trolley pole, trailing (one pole; the overhead wire is the shot's).
  const xb = -L / 2 + (o.poleAt ?? 2.8),
    ang = ((o.poleAngle ?? 30) * PI) / 180,
    len = 4.4
  box(g, dark, xb, roofTop + 0.08, 0, 0.7, 0.16, 0.6)
  const tip = [xb - len * cos(ang), roofTop + 0.18 + len * sin(ang), 0]
  beam(g, dark, [xb, roofTop + 0.18, 0], tip, 0.06, 0.06)
  box(g, dark, tip[0] - 0.08, tip[1] + 0.05, 0, 0.26, 0.1, 0.12)
  batch(panes)
  shade(g)
  g.userData = { length: L, width: W, poleTip: tip }
  return g
}
// Tokyo City tram: a short single street car (11.4 m, estimated) with a clerestory roof and a trolley pole.
// Local frame: origin at the body centre on rail level, +x forward. Desaturated greyish cream over muted grey-green.
export function tram(parent, opt = {}) {
  const g = streetCar(parent, { kind: 'city', L: 11.4, W: 2.2, c: 0.55, fa: 0.5, clerestory: true, upper: '#cfc9b9', lower: '#6f796f', ...opt })
  g.name = 'tram'
  return g
}
// Tamagawa Line car: a single street car (12 m, estimated) with an arched roof and a trolley pole, same frame.
export function tamagawa(parent, opt = {}) {
  const g = streetCar(parent, { kind: 'tamagawa', L: 12.0, W: 2.3, c: 0.72, fa: 0.28, clerestory: false, upper: '#d3ccbb', lower: '#76807a', poleAt: 3.4, ...opt })
  g.name = 'tamagawa'
  return g
}

// ---------- period government-railway electric train (Yamanote), neutral silhouette ----------
// n cars of about 17 m (estimated), single desaturated grey-brown, dark roof, pantograph on every other car,
// three front windows, three doors a side, no markings. Local frame: origin at the train centre on rail level,
// leading car at +x. userData: { length, cars }.
export function periodTrain(parent, n = 4) {
  const g = group(parent),
    L = 16.6,
    W = 2.8,
    h = W / 2
  g.name = 'periodTrain'
  const geo = (k, f) => cached(K('jgr', k), f)
  const body = paint('#6b635c', 0.75),
    roofM = paint('#4a4846', 0.8),
    dark = paint('#2e2e2e', 0.7, 0.2),
    win = glass('#9da3a7')
  const plan = geo('plan', () => capsule(L, W, 0.3, 6))
  const cars = []
  for (let i = 0; i < n; i++) {
    const c = group(g, ((n - 1) * 17) / 2 - i * 17, 0, 0)
    mesh(geo('body', () => crease(prism(plan, 1.0, 3.3))), body, c)
    mesh(geo('roof', () => crease(dome(capsule(L - 1.0, W - 1.0, 0.06, 6), 3.3, 0.38, 0.5))), roofM, c)
    const panes = group(c)
    for (const s of [-1, 1]) {
      for (const x of [-6.85, -4.4, -3.6, -2.8, -2.0, -1.2, 1.2, 2.0, 2.8, 3.6, 4.4, 6.85]) box(panes, win, x, 2.3, s * (h + 0.008), 0.62, 0.86, 0.012)
      for (const x of [-5.4, 0, 5.4]) {
        box(c, paint('#5d5650', 0.75), x, 2.1, s * (h + 0.006), 1.1, 2.1, 0.012)
        box(panes, win, x, 2.45, s * (h + 0.014), 0.7, 0.6, 0.012)
      }
    }
    for (const e of [-1, 1]) {
      for (const z of [-0.85, 0.85]) box(panes, win, e * (L / 2 + 0.008), 2.3, z, 0.012, 0.8, 0.6)
      box(panes, win, e * (L / 2 + 0.008), 2.25, 0, 0.012, 1.0, 0.55)
      box(c, dark, e * (L / 2 + 0.2), 0.95, 0, 0.4, 0.16, 0.3)
    }
    cyl(c, paint('#77736d', 0.5), L / 2 - 0.45, 3.72, 0, 0.12, 0.26, 'x', 12)
    box(c, dark, 0, 0.88, 0, L - 2.6, 0.22, 2.4)
    box(c, dark, -1.5, 0.6, 0.2, 3.2, 0.4, 1.8)
    bogie(c, -5.8, { shoe: false, mat: dark })
    bogie(c, 5.8, { shoe: false, mat: dark })
    if (i % 2 === 0) {
      // pantograph (raised): two diamond frames and a pan head
      const px = L / 2 - 3.2,
        pm = paint('#2b2b2b', 0.6, 0.3)
      box(c, pm, px, 3.8, 0, 1.8, 0.1, 1.4)
      for (const z of [-0.42, 0.42]) {
        const B = [px, 3.86, z],
          T0 = [px, 5.0, z],
          L0 = [px - 0.75, 4.43, z],
          R0 = [px + 0.75, 4.43, z]
        for (const [a, b] of [[B, L0], [B, R0], [L0, T0], [R0, T0]]) beam(c, pm, a, b, 0.04, 0.04)
      }
      box(c, pm, px, 5.02, 0, 0.12, 0.05, 1.7)
    }
    if (i < n - 1) box(g, dark, ((n - 1) * 17) / 2 - i * 17 - 8.5, 2.1, 0, 0.6, 2.0, 1.1)
    batch(panes)
    cars.push(c)
  }
  shade(g)
  g.userData = { length: n * 17, cars }
  return g
}

// ---------- modern city bus (generic colours, no logos) ----------
// 10.5 m × 2.49 m × 3.05 m. Local frame: origin at the body centre on the road (y = 0 under the wheels), +x
// forward; the doors are on the left (-z, kerb side in Japan). opt.color: band colour.
export function bus(parent, opt = {}) {
  const g = group(parent),
    L = 10.5,
    W = 2.49,
    h = W / 2
  g.name = 'bus'
  const geo = (k, f) => cached(K('bus', k), f)
  const white = paint('#f1f1ec', 0.45),
    bandM = paint(opt.color ?? '#2a8c86', 0.5),
    black = paint('#1a1c1f', 0.35),
    skirt = paint('#80858c', 0.6),
    tyre = paint('#202020', 0.85),
    hub = paint('#b9bcbf', 0.4, 0.5),
    win = glass('#c9d7e2')
  const plan = geo('plan', () => capsule(L, W, 0.35, 6))
  mesh(geo('skirt', () => crease(prism(plan, 0.32, 0.6))), skirt, g)
  mesh(geo('lower', () => crease(prism(plan, 0.6, 1.18))), white, g)
  mesh(geo('band', () => crease(prism(plan, 1.18, 1.32))), bandM, g)
  mesh(geo('win', () => crease(prism(plan, 1.32, 2.5))), black, g)
  mesh(geo('top', () => crease(prism(plan, 2.5, 2.85))), white, g)
  mesh(geo('roof', () => crease(dome(capsule(L - 0.5, W - 0.5, 0.1, 6), 2.85, 0.16, 0.25))), white, g)
  box(g, paint('#d8dad6', 0.5), -1.5, 3.12, 0, 3.0, 0.24, 1.6)
  const panes = group(g)
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(panes, win, -3.9 + i * 1.45, 1.92, s * (h + 0.008), 1.25, 1.0, 0.012)
  for (const [x, w] of [[L / 2 - 1.15, 1.0], [-0.55, 1.15]]) {
    box(g, black, x, 1.42, -(h + 0.01), w, 2.12, 0.012)
    box(panes, win, x, 1.55, -(h + 0.018), w - 0.16, 1.7, 0.012)
  }
  const nose = noseOf(L, W, 0.35, 6)
  const ws = new T.Mesh(geo('ws', () => noseBand([[1.05, nose], [2.45, nose]], 1.12, 0.012, 1)), win)
  g.add(ws)
  onNose(g, black, nose, 0, 2.66, 1.6, 0.26, 0.012, 1, 0.02)
  onNose(g, win, nose, 0, 1.9, 1.6, 0.9, 0.012, -1, 0.012)
  for (const z of [-0.9, 0.9]) {
    onNose(g, paint('#f6f7f2', 0.3), nose, z, 0.82, 0.34, 0.14, 0.012, 1, 0.02)
    onNose(g, paint('#a8231e', 0.4), nose, z, 0.95, 0.24, 0.16, 0.012, -1, 0.02)
  }
  for (const x of [L / 2 - 2.3, -L / 2 + 3.0])
    for (const s of [-1, 1]) {
      box(g, black, x, 0.75, s * (h + 0.004), 1.25, 0.95, 0.01)
      cyl(g, tyre, x, 0.5, s * 0.98, 0.5, 0.32, 'z', 22)
      cyl(g, hub, x, 0.5, s * 1.15, 0.26, 0.02, 'z', 16)
    }
  batch(panes)
  shade(g)
  g.userData = { length: L, width: W }
  return g
}

// ---------- facade painting ----------
function paintWindow(q, X0, Y0, X1, Y1, o) {
  const f = o.frame,
    w = X1 - X0,
    hh = Y1 - Y0
  q.fillStyle = o.frameCol
  q.fillRect(X0 - f, Y0 - f, w + 2 * f, hh + 2 * f)
  q.save()
  q.beginPath()
  q.rect(X0, Y0, w, hh)
  q.clip()
  const g = q.createLinearGradient(X0, Y0, X0, Y1)
  g.addColorStop(0, o.top)
  g.addColorStop(1, o.bottom)
  q.fillStyle = g
  q.fillRect(X0, Y0, w, hh)
  if (o.shine) {
    q.fillStyle = o.shine
    q.beginPath()
    q.moveTo(X0 + w * 0.12, Y0)
    q.lineTo(X0 + w * 0.55, Y0)
    q.lineTo(X0, Y0 + hh * 0.7)
    q.lineTo(X0, Y0 + hh * 0.3)
    q.fill()
  }
  q.restore()
  q.fillStyle = o.frameCol
  if (o.mullions) {
    q.fillRect((X0 + X1) / 2 - 1, Y0, 2, hh)
    q.fillRect(X0, Y0 + hh * 0.34 - 1, w, 2)
  }
  if (o.sill) {
    q.fillStyle = o.sill
    q.fillRect(X0 - f, Y1 + f, w + 2 * f, 3)
  }
}
function paintRound(q, X, Y, R, o) {
  q.fillStyle = o.frameCol
  q.beginPath()
  q.arc(X, Y, R + o.frame, 0, 2 * PI)
  q.fill()
  const g = q.createLinearGradient(X, Y - R, X, Y + R)
  g.addColorStop(0, o.top)
  g.addColorStop(1, o.bottom)
  q.fillStyle = g
  q.beginPath()
  q.arc(X, Y, R, 0, 2 * PI)
  q.fill()
  q.fillStyle = o.frameCol
  q.fillRect(X - 1, Y - R, 2, 2 * R)
  q.fillRect(X - R, Y - 1, 2 * R, 2)
}
const OUTSIDE = { frame: 3, frameCol: '#f6f1e6', top: '#5b7690', bottom: '#2c3d50', shine: 'rgba(255,255,255,0.22)', mullions: true, sill: 'rgba(70,58,44,0.28)' }
const INSIDE = { frame: 3, frameCol: '#cbbd9f', top: '#eef6fc', bottom: '#c4dbef', mullions: true }
// A plain light wall with storey bands, a plinth, a coping and windows ({x0,x1,y0,y1} or {round,cx,cy,r}).
function facadeTex(name, Lw, H, wins, bands, o = {}) {
  const ppm = 20
  return tex(
    name,
    ceil(Lw * ppm),
    ceil(H * ppm),
    (q, w, hh, r) => {
      const Y = (y) => hh - y * ppm
      q.fillStyle = o.wall ?? '#ece5d5'
      q.fillRect(0, 0, w, hh)
      for (let i = 0; i < 70; i++) {
        const x = r() * w,
          y = r() * hh,
          rad = (0.5 + r() * 2) * ppm
        q.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(120,100,70,0.03)'
        q.beginPath()
        q.ellipse(x, y, rad * 2, rad, 0, 0, 2 * PI)
        q.fill()
      }
      if (o.plinth !== false) {
        q.fillStyle = o.plinth ?? '#cdc3ae'
        q.fillRect(0, Y(0.9), w, 0.9 * ppm)
      }
      for (const y of bands) {
        q.fillStyle = o.band ?? '#d9cfba'
        q.fillRect(0, Y(y + 0.18), w, 0.36 * ppm)
        q.fillStyle = 'rgba(255,255,255,0.35)'
        q.fillRect(0, Y(y + 0.18), w, 2)
      }
      q.fillStyle = o.coping ?? '#f5f1e7'
      q.fillRect(0, 0, w, 0.25 * ppm)
      const style = o.inside ? INSIDE : OUTSIDE
      for (const d of wins) {
        if (d.round) paintRound(q, d.cx * ppm, Y(d.cy), d.r * ppm, style)
        else if (d.door) paintWindow(q, d.x0 * ppm, Y(d.y1), d.x1 * ppm, Y(d.y0), { ...style, top: '#3b4c5c', bottom: '#2a3542', mullions: true })
        else paintWindow(q, d.x0 * ppm, Y(d.y1), d.x1 * ppm, Y(d.y0), style)
      }
    },
    false,
  )
}
const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

// ---------- the 1938 Tamaden Building ----------
// Local frame: origin at the centre of the EAST face on the street (y = 0), +x east, +z south. The block runs
// x -60..0 (60 m along the line) and z -12..12 (24 m deep); place it with placeOnLine(g, TAMADEN_S, street).
// Four storeys (Tokyu: planned at 7, held at 4): 1F 5 m (city tram bay, track in through an east-face bay
// north of the viaduct, buffer stop at x = -14; which face the tram used is not recorded), 2F
// (Tamagawa terminal from 1939: two tracks, an island platform and buffer stops; its tracks leave through the
// west face), 3F (the subway: two tracks between two side platforms; it enters the east face through a wide
// opening under the closed-in 4th-floor shell; the tracks run on out of the west face toward the depot), 4F
// bare shell. Floor levels follow the line: the 3F track bed is set so the rails sit at RAIL_Y and the
// platforms at PLATFORM_Y for the given street level (opt.street, default 15.5), which makes 2F about 5.45 m
// and 3F 4.75 m tall (upper storeys otherwise 4.2 m). Facade: plain light block, regular piers, small windows,
// stubby piers above the parapet, two round windows near the west end (one distant photo: kept simple).
// opt.cutaway 0..1 slides the south wall away west. userData: { floors: {f1..f4: {group, y, top, anchor, cut,
// light(k)}}, setCutaway(k), F (floor levels), roof, height, tracks3F, tracks2F, tram1F, street }.
// floors.fN.cut is the middle of that floor on the cut (south) face, [x, y, z], for floor tags.
export function tamaden(parent, opt = {}) {
  const street = opt.street ?? STREET_Y,
    Lb = 60,
    hd = 12,
    rail = RAIL_Y - street,
    plat = PLATFORM_Y - street,
    F = [0, 5.0, rail - 0.25, rail + 4.5],
    roof = F[3] + 4.2,
    H = roof + 0.9
  const g = group(parent)
  g.name = 'tamaden'
  const tag = 'tam' + street
  // window rows per storey [y0, y1, big]
  const rows = [
    [1.0, 3.9, true],
    [F[1] + 1.4, F[1] + 3.8],
    [F[2] + 1.3, F[2] + 3.4],
    [F[3] + 1.2, F[3] + 3.0],
  ]
  const longWins = (roundAt, doorBays = []) => {
    const out = []
    for (let k = 0; k < 12; k++) {
      const X = 2.5 + 5 * k
      rows.forEach(([y0, y1, big], r) => {
        if (big) out.push(doorBays.includes(k) ? { x0: X - 1.2, x1: X + 1.2, y0: 0.15, y1: 3.6, door: true } : { x0: X - 1.35, x1: X + 1.35, y0, y1 })
        else if (r === 3 && roundAt.includes(k)) out.push({ round: true, cx: X, cy: (y0 + y1) / 2, r: 0.82, x0: X - 0.9, x1: X + 0.9, y0, y1 })
        else for (const d of [-1.1, 1.1]) out.push({ x0: X + d - 0.62, x1: X + d + 0.62, y0, y1 })
      })
    }
    return out
  }
  const endWins = () => {
    const out = []
    for (let k = 0; k < 4; k++) {
      const X = 3 + 6 * k
      rows.forEach(([y0, y1, big]) => {
        if (big) out.push({ x0: X - 1.5, x1: X + 1.5, y0, y1 })
        else for (const d of [-1.35, 1.35]) out.push({ x0: X + d - 0.65, x1: X + d + 0.65, y0, y1 })
      })
    }
    return out
  }
  const bands = [F[1], F[2], F[3], roof]
  const faces = {
    south: { Lw: 60, pos: [-60, 0, hd], rot: 0, wins: longWins([0, 1]), holes: [] },
    north: { Lw: 60, pos: [0, 0, -hd], rot: PI, wins: longWins([10, 11], [3, 4, 5, 6, 7, 8]), holes: [] },
    // East face (X = 12 - z): the subway's wide opening at the 3rd floor, under the 4th-floor shell, and the city
    // tram's ground-floor bay between the piers at X 12 and 18 (z -0.6..-5.4, north of the viaduct, so a view from
    // the station side sees the tram waiting inside).
    east: { Lw: 24, pos: [0, 0, hd], rot: PI / 2, wins: endWins(), holes: [rect(2.4, F[2] - 0.3, 21.6, F[3] - 0.45), rect(12.6, 0, 17.4, 4.5)] },
    // West face (X = z + 12): 2F Tamagawa tracks, 3F subway tracks on toward the depot.
    west: {
      Lw: 24,
      pos: [-60, 0, -hd],
      rot: -PI / 2,
      wins: endWins(),
      holes: [rect(6.8, F[1], 17.2, F[1] + 4.5), rect(8.2, F[2] - 0.3, 15.8, F[2] + 4.1)],
    },
  }
  const pierM = paint('#f3eee3', 0.85),
    revealM = paint('#e2dbca', 0.85),
    stubM = paint('#e9e3d6', 0.85),
    skinM = paint('#d8cfbc', 0.92, 0, 'back')
  const walls = {}
  for (const [name, f] of Object.entries(faces)) {
    const fg = group(g, ...f.pos)
    fg.rotation.y = f.rot
    fg.name = 'wall ' + name
    walls[name] = fg
    const wins = f.wins.filter((w) => !f.holes.some((h) => overlaps(w, { x0: h.x0 - 0.3, x1: h.x1 + 0.3, y0: h.y0 - 0.3, y1: h.y1 + 0.3 })))
    // Front-side facade plus a plain inner skin 0.3 m inside: the skin is what casts the wall's shadow, so a
    // sunlit face (the east face takes the sun at a grazing angle) never shadows itself into stripes.
    const m = new T.MeshStandardMaterial({ map: facadeTex(tag + name, f.Lw, H, wins, bands), roughness: 0.88 })
    const wg = cached(K('tamwall', tag, name), () => wallShape(f.Lw, H, f.holes))
    mesh(wg, m, fg)
    mesh(wg, skinM, fg, 0, 0, -0.3)
    // reveals: the wall's depth around each hole
    for (const h of f.holes) {
      const d = 0.45
      box(fg, revealM, h.x0 - 0.1, (h.y0 + h.y1) / 2, -d / 2, 0.2, h.y1 - h.y0, d)
      box(fg, revealM, h.x1 + 0.1, (h.y0 + h.y1) / 2, -d / 2, 0.2, h.y1 - h.y0, d)
      box(fg, revealM, (h.x0 + h.x1) / 2, h.y1 + 0.1, -d / 2, h.x1 - h.x0 + 0.4, 0.2, d)
      if (h.y0 > 0.01) box(fg, revealM, (h.x0 + h.x1) / 2, h.y0 - 0.1, -d / 2, h.x1 - h.x0 + 0.4, 0.2, d)
    }
    // piers (cut round the holes) and the stubby piers over the parapet
    const step = f.Lw === 60 ? 5 : 6
    for (let X = 0; X <= f.Lw + 1e-6; X += step) {
      const corner = X === 0 || abs(X - f.Lw) < 1e-6
      if (corner && f.Lw !== 60) continue
      const w = corner ? 0.95 : 0.8,
        dz = corner ? 0 : 0.18,
        dd = corner ? 0.95 : 0.36
      const cut = f.holes.filter((h) => X > h.x0 - 0.5 && X < h.x1 + 0.5).sort((a, b) => a.y0 - b.y0)
      let y = 0
      for (const h of cut) {
        if (h.y0 > y + 0.05) box(fg, pierM, X, (y + h.y0) / 2, dz, w, h.y0 - y, dd)
        y = max(y, h.y1)
      }
      box(fg, pierM, X, (y + H) / 2, dz, w, H - y, dd)
      box(fg, stubM, X, H + 0.75, corner ? 0 : 0.0, corner ? 0.95 : 0.7, 1.5, corner ? 0.95 : 0.7)
    }
    batch(fg)
  }
  // ---- floors ----
  const conc = paint('#bdb7ab', 0.9),
    floors = {}
  for (const y of [F[1], F[2], F[3], roof]) box(g, conc, -30, y - 0.2, 0, 59.4, 0.4, 23.4)
  box(g, paint('#b8b2a6', 0.9), -30, roof + 0.03, 0, 59.4, 0.06, 23.4)
  box(g, stubM, -52, roof + 1.6, -6, 5, 3.2, 4)
  // interior north wall per floor: plaster with daylight windows, lit by light(k)
  const level = (name, y0, y1, idx, finish, bare) => {
    const fg = group(g)
    fg.name = name
    const inWins = longWins(idx === 3 ? [0, 1] : [])
      .filter((w) => w.round || (w.y0 >= (idx === 0 ? 0 : F[idx]) - 0.01 && w.y1 <= (idx === 3 ? roof : F[idx + 1]) + 0.01))
      .map((w) => (w.round ? { ...w, cy: w.cy - y0 } : { ...w, y0: w.y0 - y0, y1: w.y1 - y0 }))
    const t = facadeTex(tag + 'in' + name, 60, y1 - y0, inWins, [], {
      inside: true,
      wall: bare ? '#b7b1a6' : '#efe2c6',
      plinth: bare ? false : '#b99f7c',
      coping: bare ? '#aaa49a' : '#f6ecd8',
    })
    const panel = new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffd296', emissiveIntensity: 0, roughness: 0.9 })
    const p = plate2(fg, panel, -30, (y0 + y1) / 2, -hd + 0.42, 59.2, y1 - y0)
    p.name = name + ' wall'
    const floorM = new T.MeshStandardMaterial({ color: finish, map: WHITE(), emissive: finish, emissiveIntensity: 0, roughness: 0.85 })
    const lamps = [],
      fills = []
    floors[name] = {
      group: fg,
      y: y0,
      top: y1,
      anchor: [-60, (y0 + y1) / 2, hd],
      cut: [-30, (y0 + y1) / 2, hd],
      wall: panel,
      floor: floorM,
      lamps,
      light(k) {
        k = clamp01(k)
        panel.emissiveIntensity = k * 0.55
        floorM.emissiveIntensity = k * 0.2
        for (const l of lamps) l.emissiveIntensity = k * 2.2
        // two warm fill lights per floor on the cut (south) side, made on first use (exterior shots pay nothing
        // for them): they light the faces of the cars and trams that the cutaway shows
        if (k > 0 && !fills.length)
          for (const x of [-44, -16]) {
            const L = new T.PointLight('#ffdcae', 0, 36, 1.25)
            L.position.set(x, y0 + (y1 - y0) * 0.7, 6)
            fg.add(L)
            fills.push(L)
          }
        for (const L of fills) L.intensity = k * 42
      },
    }
    return floors[name]
  }
  // 1F: city tram bay (track in through the east-face bay at z = -3 to a buffer stop at x = -14, so a tram at
  // the buffer stands just inside the bay and shows from the street), boarding kerb, columns, ticket office.
  {
    const f = level('f1', 0, F[1] - 0.4, 0, '#cdbf9e')
    box(f.group, f.floor, -30, 0.015, 0, 59.2, 0.03, 23.2)
    track(f.group, -14.4, 0.6, -3, 0.03, { embed: true })
    bufferStop(f.group, -14, -3, 0.03, 1)
    box(f.group, paint('#c9bfa9', 0.85), -8, 0.15, -0.9, 12, 0.3, 1.6)
    for (let x = -50; x <= -10; x += 10) for (const z of [-6.5, 6.5]) box(f.group, pierM, x, 2.3, z, 0.6, 4.6, 0.6)
    box(f.group, paint('#b28b60', 0.7), -30, 1.4, -9.2, 8, 2.8, 4)
    box(f.group, glass('#e7d9b8'), -30, 1.9, -7.18, 6.4, 0.8, 0.04)
    batch(f.group)
  }
  // 2F: Tamagawa terminal (from 1939): two tracks from the west face to buffer stops, island platform, steel canopy.
  {
    const f = level('f2', F[1], F[2] - 0.4, 1, '#cbbd9b')
    box(f.group, f.floor, -30, F[1] + 0.015, 0, 59.2, 0.03, 23.2)
    for (const z of [-3.4, 3.4]) {
      track(f.group, -60.5, -20.5, z, F[1] + 0.03, { embed: true })
      bufferStop(f.group, -20.2, z, F[1] + 0.03, -1)
    }
    box(f.group, paint('#c8bea8', 0.85), -37, F[1] + 0.2, 0, 42, 0.4, 4)
    const can = paint('#6c7470', 0.6, 0.3)
    for (let x = -55; x <= -20; x += 7) box(f.group, can, x, F[1] + 2.2, 0, 0.18, 3.6, 0.18)
    box(f.group, can, -37, F[1] + 4.0, 0, 42, 0.16, 5.4)
    for (let x = -50; x <= -10; x += 10) for (const z of [-7.8, 7.8]) box(f.group, pierM, x, (F[1] + F[2]) / 2, z, 0.6, F[2] - F[1] - 0.4, 0.6)
    batch(f.group)
  }
  // 3F: the subway. Track bed on the slab, two tracks (third rails between them), two side platforms to the east
  // face, steel columns, globe lamps, station office at the west end; the tracks run on out of the west face.
  {
    const f = level('f3', F[2], F[3] - 0.4, 2, '#c4b89f')
    box(f.group, paint('#8d877c', 0.95), -30, F[2] + 0.005, 0, 59.2, 0.01, 6.5)
    for (const s of [-1, 1]) {
      track(f.group, -60.5, 0.3, s * 1.8, rail, { third: -s })
      box(f.group, paint('#aaa395', 0.9), -22.5, (F[2] + plat) / 2, s * 6.25, 43, plat - F[2], 6)
      box(f.group, f.floor, -22.5, plat + 0.01, s * 6.35, 43, 0.02, 5.8)
      box(f.group, paint('#f2efe6', 0.6), -22.5, plat + 0.02, s * 3.4, 43, 0.02, 0.28)
      // the steel columns stand on the slab behind the platform's back edge (they used to start at platform
      // height and float, so from below their soft shadows showed on the platform's side as loose dark stubs)
      for (let x = -40; x <= -5; x += 5) box(f.group, paint('#4a5058', 0.6, 0.3), x, (F[2] + F[3] - 0.4) / 2, s * 10.3, 0.32, F[3] - 0.4 - F[2], 0.32)
      for (let x = -40; x <= -4; x += 6) {
        const l = glow('#ffe1a6', '#fff7e4')
        cyl(f.group, paint('#3d4147', 0.6), x, F[3] - 0.58, s * 6.25, 0.02, 0.36, 'y', 6)
        ball(f.group, l, x, F[3] - 0.96, s * 6.25, 0.21, 0.21, 0.21, 14)
        f.lamps.push(l)
      }
      box(f.group, paint('#d6c9ae', 0.85), -52.3, (F[2] + plat + 3) / 2, s * 7.5, 14.6, plat + 3 - F[2], 8.2)
      box(f.group, paint('#5a4a3a', 0.8), -45.0, plat + 1.1, s * 6.0, 0.06, 2.1, 1.0)
      box(f.group, glass('#e9dcbe'), -45.0, plat + 1.7, s * 8.8, 0.06, 1.0, 2.6)
    }
    batch(f.group)
  }
  // 4F: the bare shell over the subway (work stopped here; it stayed a temporary roof until 1954).
  {
    const f = level('f4', F[3], roof - 0.4, 3, '#aaa59b', true)
    const bare = paint('#b4aea3', 0.95)
    for (let x = -55; x <= -5; x += 5) for (const z of [-6, 6]) box(f.group, bare, x, (F[3] + roof - 0.4) / 2, z, 0.6, roof - 0.4 - F[3], 0.6)
    for (const z of [-6, 6]) box(f.group, bare, -30, roof - 0.7, z, 59, 0.6, 0.5)
    batch(f.group)
  }
  shade(g)
  const setCutaway = (k) => {
    k = clamp01(k)
    walls.south.position.set(-60 - k * (Lb + 14), 0, hd + k * 1.4)
    walls.south.visible = k < 0.999
  }
  setCutaway(opt.cutaway ?? 0)
  for (const f of Object.values(floors)) f.light(opt.lights ?? 0)
  g.userData = {
    floors,
    setCutaway,
    walls,
    street,
    F,
    roof,
    height: H,
    length: Lb,
    depth: 24,
    tracks3F: [{ z: -1.8, y: rail }, { z: 1.8, y: rail }],
    platformY: plat,
    tracks2F: [{ z: -3.4, y: F[1] + 0.03, stop: -20.2 }, { z: 3.4, y: F[1] + 0.03, stop: -20.2 }],
    // the city tram enters through the east-face bay and stands west of it; stop is the buffer's x
    tram1F: { z: -3, y: 0.03, stop: -14, from: 'east' },
  }
  return g
}
// A vertical plane (PlaneGeometry faces +z) centred at x, y, z.
function plate2(parent, m, x, y, z, w, hh) {
  const o = new T.Mesh(cached(K('plane'), () => new T.PlaneGeometry()), m)
  o.scale.set(w, hh, 1)
  o.position.set(x, y, z)
  parent.add(o)
  return o
}

// ---------- the West Building (after 1954) ----------
// Same local frame and footprint as tamaden (origin east-face centre on the street, x -60..0, z -12..12).
// Plain pale walls with scattered small windows (Sakakura's flat walls), an arch-topped rail opening at the
// 3rd floor on the east face; above the 4-storey block a slab with a rounded west end and a round tower at the
// east end (a plain crown band, not a storey) take it to 11 storeys (upper storeys 3.7 m, estimated).
// opt.grow 0..1 grows it from the 4-storey block to 11 storeys storey by storey (time-lapse insert).
// userData: { setGrow(k), base, storey, storeys (11), height(k) (roof level at grow k, without the parapet) }.
export function westBuilding(parent, opt = {}) {
  const street = opt.street ?? STREET_Y,
    rail = RAIL_Y - street,
    hd = 12,
    F3 = rail - 0.25,
    base = rail + 4.5 + 4.2,
    SH = 3.7,
    NS = 7,
    H0 = base + 0.9
  const g = group(parent)
  g.name = 'westBuilding'
  const tile = tex('wbtile', 768, 118, (q, w, hh, r) => {
    const ppm = w / 24
    q.fillStyle = '#ece9e1'
    q.fillRect(0, 0, w, hh)
    for (let i = 0; i < 40; i++) {
      q.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(110,100,90,0.03)'
      q.beginPath()
      q.ellipse(r() * w, r() * hh, 20 + r() * 50, 8 + r() * 14, 0, 0, 2 * PI)
      q.fill()
    }
    q.fillStyle = 'rgba(160,150,135,0.25)'
    q.fillRect(0, hh - 3, w, 3)
    let x = 0.6 + r() * 1.2
    while (x < 23) {
      const ww = 0.7 + r() * 0.5,
        wh = 0.9 + r() * 0.4,
        y0 = 1.0 + r() * 0.25
      paintWindow(q, x * ppm, hh - (y0 + wh) * ppm, (x + ww) * ppm, hh - y0 * ppm, {
        frame: 2,
        frameCol: '#d9d4c9',
        top: '#5f768b',
        bottom: '#33445a',
        shine: 'rgba(255,255,255,0.2)',
      })
      x += ww + 0.8 + r() * 3.2
    }
  })
  const wallM = (side) => texMat('wbwall' + side, tile, { side: side === 'd' ? T.DoubleSide : T.FrontSide, roughness: 0.9 }, 1 / 24, 1 / SH)
  // the old 4-storey block keeps four rows of windows (its storeys are taller than the new ones)
  const baseM = texMat('wbwallbase', tile, { roughness: 0.9 }, 1 / 24, 1 / (base / 4)),
    skinM = paint('#cfcac0', 0.92, 0, 'back')
  const faces = {
    south: { Lw: 60, pos: [-60, 0, hd], rot: 0, holes: [] },
    north: { Lw: 60, pos: [0, 0, -hd], rot: PI, holes: [] },
    east: { Lw: 24, pos: [0, 0, hd], rot: PI / 2, holes: [arch(7.2, 16.8, F3 - 0.2, F3 + 3.4, 1.8)] },
    west: { Lw: 24, pos: [-60, 0, -hd], rot: -PI / 2, holes: [rect(6.8, 5.0, 17.2, 9.5), rect(8.2, F3 - 0.2, 15.8, F3 + 4.1)] },
  }
  for (const [name, f] of Object.entries(faces)) {
    const fg = group(g, ...f.pos)
    fg.rotation.y = f.rot
    // front-side wall plus an inner skin 0.3 m in that casts the shadow (no acne on the grazing-lit east face)
    const wg = cached(K('wbwall', street, name), () => wallShape(f.Lw, H0, f.holes, false))
    mesh(wg, baseM, fg)
    mesh(wg, skinM, fg, 0, 0, -0.3)
  }
  // arch surround on the east face
  {
    const a = faces.east.holes[0],
      fg = group(g, 0, 0, hd)
    fg.rotation.y = PI / 2
    // a U-shaped frame: up the right jamb, over the outer arch, down the left jamb, back under the inner arch
    const outer = arch(a.x0 - 0.7, a.x1 + 0.7, a.y0, a.spring, a.y1 - a.spring + 0.6),
      inner = arch(a.x0, a.x1, a.y0, a.spring, a.y1 - a.spring),
      pts = [...outer.path.slice(1), [outer.x0, a.y0], [a.x0, a.y0], ...inner.path.slice(2).reverse(), [a.x1, a.y0]]
    const ring = cached(K('wbarch', street), () => {
      const e = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: 0.6, bevelEnabled: false })
      e.translate(0, 0, -0.3)
      return e
    })
    mesh(ring, paint('#f4f2ec', 0.8), fg)
  }
  // dark halls behind the openings, with the rails
  box(g, paint('#544a40', 0.95, 0, 'back'), -30, F3 + 2.9, 0, 59.2, 5.8, 23.2)
  box(g, paint('#544a40', 0.95, 0, 'back'), -30, 7.2, 0, 59.2, 4.4, 23.2)
  for (const s of [-1, 1]) track(g, -60.5, 0.3, s * 1.8, rail, { third: -s })
  box(g, paint('#bab5ab', 0.9), -30, base + 0.03, 0, 59.4, 0.06, 23.4)
  // upper storeys: a slab with a rounded west end and a round east tower, in storey slices
  const slab = [[-14, -11]]
  for (let i = 0; i <= 16; i++) {
    const t = (PI * i) / 16
    slab.push([-47 - 11 * sin(t), -11 * cos(t)])
  }
  slab.push([-14, 11])
  const towerPts = []
  for (let i = 0; i < 32; i++) towerPts.push([-9 + 6.5 * cos((2 * PI * i) / 32), 6.5 * sin((2 * PI * i) / 32)])
  const slabGeo = cached(K('wbslab'), () => loopWall(slab, 0, SH)),
    towerGeo = cached(K('wbtower'), () => loopWall(towerPts, 0, SH)),
    wm = wallM('f'),
    roofM = paint('#c9c4ba', 0.9),
    slabs = [],
    tower = []
  for (let i = 0; i < NS; i++) {
    const m = mesh(slabGeo, wm, g, 0, base + i * SH, 0)
    slabs.push(m)
  }
  for (let i = 0; i < NS; i++) tower.push(mesh(towerGeo, wm, g, 0, base + i * SH, 0))
  const slabCap = group(g),
    towerCap = group(g)
  mesh(cached(K('wbslabcap'), () => cap(slab, 0)), roofM, slabCap)
  mesh(cached(K('wbslabpar'), () => loopWall(slab, 0, 0.9)), paint('#f1eee7', 0.85), slabCap)
  mesh(cached(K('wbtowcap'), () => cap(towerPts, 0)), roofM, towerCap)
  // the tower's crown: a tall plain band (no windows, not a storey) so the round volume still reads as a tower
  mesh(cached(K('wbtowpar'), () => loopWall(towerPts, 0, 2.4)), paint('#f1eee7', 0.85), towerCap)
  shade(g)
  const setGrow = (k) => {
    k = clamp01(k)
    slabs.forEach((m, i) => {
      const s = clamp01(k * NS - i)
      m.scale.y = max(1e-3, s)
      m.visible = s > 1e-3
    })
    tower.forEach((m, i) => {
      const s = clamp01(k * NS - i)
      m.scale.y = max(1e-3, s)
      m.visible = s > 1e-3
    })
    slabCap.position.y = base + k * NS * SH
    towerCap.position.y = base + k * NS * SH
    slabCap.visible = towerCap.visible = k > 0.01
  }
  setGrow(opt.grow ?? 1)
  g.userData = { setGrow, base, storey: SH, storeys: 4 + NS, height: (k) => base + clamp01(k) * NS * SH }
  return g
}

// ---------- the old 3rd-floor station interior (reconstruction) ----------
// Local frame: origin at the platform centre (midway between the two tracks, mid-length) at platform level
// (y = 0 is PLATFORM_Y; rails sit 1.1 m lower, at RAIL_Y). Long axis x (+x east, toward the Toyoko store),
// 100 m long by default (opt.x0, opt.x1). Two side platforms 6 m wide flank two tracks (third rails between
// them); rendered walls with windows; exposed angle-steel roof trusses every 5 m under a gable roof; globe lamps
// in banks; a hanging clock; the tracks run on out of the west end (opt.westRun metres, default 40).
// Details are generic (1952 photo), so keep them inside a 'Reconstruction' tag.
// opt.lights: 0..1 (the share of banks lit, the east banks going off first as it falls) or an array, one value
// per bank from west to east; opt.banks (default 5); opt.clock: [hours, minutes]; opt.lamps: 'globe' (default,
// the 1952 photo) or 'tube' (plain fluorescent fittings, for the 2019 shot: the late fittings are not documented,
// but globes would date the platform to the 1950s).
// userData: { setLights(v), setClock(h, m), banks, tracks: [{z, y}], platforms: [{z0, z1}], length }.
export function oldPlatform(parent, opt = {}) {
  const X0 = opt.x0 ?? -50,
    X1 = opt.x1 ?? 50,
    PL = X1 - X0,
    XC = (X0 + X1) / 2,
    railY = -(PLATFORM_Y - RAIL_Y),
    deck = railY - 0.27,
    TZ = 1.8,
    PE = 3.25,
    PO = 9.25,
    eave = 4.6,
    ridge = 6.9,
    run = opt.westRun ?? 40
  const g = group(parent)
  g.name = 'oldPlatform'
  const conc = paint('#a9a296', 0.9),
    steel = paint('#454b4c', 0.6, 0.3)
  // deck under everything, ballast trough, platforms with a white edge
  box(g, paint('#8a8479', 0.9), XC, deck - 0.6, 0, PL, 1.2, 2 * PO + 0.6)
  if (run > 0) box(g, paint('#8a8479', 0.9), X0 - run / 2, deck - 0.6, 0, run, 1.2, 9.2)
  const ballast = texMat(
    'ballast',
    tex('ballast', 128, 128, (q, w, h, r) => {
      q.fillStyle = '#958e82'
      q.fillRect(0, 0, w, h)
      for (let i = 0; i < 700; i++) {
        q.fillStyle = ['#7d776d', '#a9a296', '#8a8479', '#b4aea3'][floor(r() * 4)]
        q.beginPath()
        q.arc(r() * w, r() * h, 1 + r() * 2.2, 0, 2 * PI)
        q.fill()
      }
    }),
    {},
    (PL + run) / 2,
    3,
  )
  box(g, ballast, XC - run / 2, deck + 0.005, 0, PL + run, 0.01, 2 * PE)
  const paving = texMat(
    'paving',
    tex('paving', 256, 256, (q, w, h, r) => {
      q.fillStyle = '#c9c2b2'
      q.fillRect(0, 0, w, h)
      for (let i = 0; i < 120; i++) {
        q.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(90,80,60,0.035)'
        q.beginPath()
        q.arc(r() * w, r() * h, 4 + r() * 14, 0, 2 * PI)
        q.fill()
      }
      q.fillStyle = 'rgba(110,100,85,0.35)'
      for (let k = 0; k < 2; k++) q.fillRect(0, k * (h / 2), w, 2), q.fillRect(k * (w / 2), 0, 2, h)
    }),
    {},
    PL / 3,
    2,
  )
  // per-instance paving that warms when the lamps are on
  const pavingM = paving.clone()
  Object.assign(pavingM, { emissiveMap: paving.map, emissive: new T.Color('#ffc890'), emissiveIntensity: 0 })
  for (const s of [-1, 1]) {
    box(g, conc, XC, (deck + 0) / 2 - 0.01, s * (PE + PO) / 2, PL, -deck - 0.02, PO - PE)
    box(g, pavingM, XC, -0.01, (s * (PE + PO)) / 2, PL, 0.02, PO - PE)
    box(g, paint('#f0ede4', 0.6), XC, 0.005, s * (PE + 0.2), PL, 0.012, 0.3)
    box(g, paint('#bdb6a8', 0.8), XC, -0.07, s * (PE + 0.06), PL, 0.14, 0.14)
    track(g, X0 - run, X1 + 1, s * TZ, railY, { third: -s })
  }
  // side walls: rendered plaster, a dado and daylight windows between the trusses (UV 0..1 over the wall)
  const wallTex = tex('oldwall' + PL, ceil(PL * 12), 74, (q, w, h, r) => {
    const ppm = w / PL,
      Y = (y) => h - (y + 1.5) * (h / 6.1)
    q.fillStyle = '#ebdfc6'
    q.fillRect(0, 0, w, h)
    for (let i = 0; i < PL * 1.5; i++) {
      q.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(120,100,70,0.05)'
      q.beginPath()
      q.ellipse(r() * w, r() * h, 10 + r() * 30, 4 + r() * 8, 0, 0, 2 * PI)
      q.fill()
    }
    q.fillStyle = '#b6a78c'
    q.fillRect(0, Y(1.0), w, Y(0) - Y(1.0))
    q.fillStyle = '#8f7f66'
    q.fillRect(0, Y(1.0), w, 2)
    for (let x = X0 + 2.5; x < X1; x += 5)
      paintWindow(q, (x - X0 - 0.75) * ppm, Y(3.5), (x - X0 + 0.75) * ppm, Y(1.5), { ...INSIDE, frame: 2, frameCol: '#6d6a63' })
  })
  const winMask = tex('oldwallglow' + PL, ceil(PL * 12), 74, (q, w, h) => {
    const ppm = w / PL,
      Y = (y) => h - (y + 1.5) * (h / 6.1)
    q.fillStyle = '#000'
    q.fillRect(0, 0, w, h)
    q.fillStyle = '#9ab'
    for (let x = X0 + 2.5; x < X1; x += 5) q.fillRect((x - X0 - 0.75) * ppm, Y(3.5), 1.5 * ppm, Y(1.5) - Y(3.5))
  })
  const wallM = new T.MeshStandardMaterial({ map: wallTex, emissiveMap: winMask, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.9, side: T.DoubleSide })
  for (const s of [-1, 1]) {
    const p = plate2(g, wallM, XC, eave - 6.1 / 2 + 0.0, s * PO, PL, 6.1)
    p.position.y = eave - 3.05
    p.rotation.y = s > 0 ? PI : 0
    box(g, steel, XC, eave, s * PO, PL, 0.3, 0.3)
  }
  // gable roof boards over purlins
  const boards = texMat(
    'boards',
    tex('boards', 256, 256, (q, w, h, r) => {
      const n = 8
      for (let i = 0; i < n; i++) {
        const c = 205 + floor(r() * 18)
        q.fillStyle = `rgb(${c},${c - 14},${c - 38})`
        q.fillRect(0, (i * h) / n, w, h / n)
        q.fillStyle = 'rgba(90,70,45,0.45)'
        q.fillRect(0, (i * h) / n, w, 2)
        q.fillRect(floor(r() * w), (i * h) / n, 2, h / n)
      }
    }),
    { side: T.DoubleSide },
    PL / 4,
    3,
  )
  const slope = hypot(PO + 0.4, ridge - eave + 0.05)
  for (const s of [-1, 1]) {
    const p = plate2(g, boards, XC, (eave + ridge) / 2 + 0.2, (s * (PO + 0.4)) / 2, PL + 0.6, slope)
    p.rotation.x = -s * (PI / 2 - atan2(ridge - eave, PO + 0.4))
    // the purlins touch the boards; ambient occlusion turns that contact into a hairy dark fringe
    p.userData.noAO = true
  }
  // trusses: bottom tie at the eave, rafters to the ridge, posts and diagonals (angle steel)
  const zs = [-PO, -6.17, -3.08, 0, 3.08, 6.17, PO],
    yTop = (z) => eave + (ridge - eave) * (1 - abs(z) / PO),
    tr = group(g)
  const trussXs = []
  for (let x = X0; x <= X1 + 1e-6; x += 5) trussXs.push(x)
  for (const x of trussXs) {
    for (let i = 0; i < zs.length - 1; i++) {
      beam(tr, steel, [x, eave, zs[i]], [x, eave, zs[i + 1]], 0.1, 0.14)
      beam(tr, steel, [x, yTop(zs[i]), zs[i]], [x, yTop(zs[i + 1]), zs[i + 1]], 0.1, 0.16)
    }
    for (const z of [-6.17, -3.08, 0, 3.08, 6.17]) beam(tr, steel, [x, eave, z], [x, yTop(z), z], 0.08, 0.1)
    for (const [a, b] of [[-3.08, -6.17], [0, -3.08], [3.08, 6.17], [0, 3.08]]) beam(tr, steel, [x, eave, a], [x, yTop(b), b], 0.08, 0.1)
  }
  for (const z of zs) for (const [a, b] of pieces(X0, X1, 25)) box(tr, steel, (a + b) / 2, yTop(z) + 0.14, z, b - a, 0.12, 0.1)
  batch(tr)
  // globe lamps in banks, each with a warm pool on the platform; the clock replaces one lamp
  const nb = opt.banks ?? 5,
    inner = trussXs.filter((x) => x > X0 + 1 && x < X1 - 1),
    per = ceil(inner.length / nb),
    banks = Array.from({ length: nb }, () => ({ globes: [], pools: [] })),
    rodM = paint('#33363b', 0.6, 0.3),
    poolTex = radial()
  const clockAt = [inner[floor(inner.length / 2)], -6.2]
  const tube = opt.lamps === 'tube',
    offCol = tube ? '#c9cbc6' : '#a9a59c',
    onCol = tube ? '#ffffff' : '#fff8e8',
    housing = paint('#e9e8e2', 0.6)
  inner.forEach((x, i) => {
    const b = banks[min(nb - 1, floor(i / per))]
    b.xs = [...(b.xs ?? []), x]
    for (const z of [-6.2, 6.2]) {
      if (x === clockAt[0] && z === clockAt[1]) continue
      if (tube) {
        // a fluorescent fitting along the platform: two drop rods, a white housing, a glowing tube
        const m = glow('#f4f8ff', onCol)
        for (const e of [-0.55, 0.55]) cyl(g, rodM, x + e, eave - 0.5, z, 0.015, 1.0, 'y', 6)
        box(g, housing, x, eave - 1.02, z, 1.45, 0.07, 0.2)
        cyl(g, m, x, eave - 1.1, z, 0.045, 1.3, 'x', 10)
        b.globes.push(m)
      } else {
        const m = glow('#ffe0a0', '#fff8e8')
        cyl(g, rodM, x, eave - 0.55, z, 0.018, 1.1, 'y', 6)
        cyl(g, rodM, x, eave - 1.1, z, 0.09, 0.08, 'y', 10)
        ball(g, m, x, eave - 1.33, z, 0.25, 0.25, 0.25, 24)
        b.globes.push(m)
      }
      const pm = new T.MeshBasicMaterial({ map: poolTex, color: tube ? '#f1eee6' : '#ffcf8a', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
      const pool = plate2(g, pm, x, 0.03, z, 5.5, 5.5)
      pool.rotation.x = -PI / 2
      pool.userData.noAO = true
      b.pools.push(pm)
    }
  })
  // hanging clock (double-faced, along the platform)
  const clock = group(g, clockAt[0], eave - 1.55, clockAt[1])
  for (const s of [-1, 1]) cyl(clock, rodM, 0, 0.95, s * 0.18, 0.015, 1.3, 'y', 6)
  cyl(clock, paint('#2c2a28', 0.5, 0.3), 0, 0, 0, 0.46, 0.18, 'x', 28)
  const face = tex(
    'clockface',
    128,
    128,
    (q, w) => {
      q.fillStyle = '#f7f3ea'
      q.beginPath()
      q.arc(w / 2, w / 2, w / 2, 0, 2 * PI)
      q.fill()
      q.strokeStyle = '#26241f'
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * 2 * PI,
          r0 = i % 5 ? 56 : 48
        q.lineWidth = i % 5 ? 1.5 : 5
        q.beginPath()
        q.moveTo(w / 2 + r0 * sin(a), w / 2 - r0 * cos(a))
        q.lineTo(w / 2 + 61 * sin(a), w / 2 - 61 * cos(a))
        q.stroke()
      }
    },
    false,
  )
  const faceM = cached(K('clockfaceM'), () => new T.MeshStandardMaterial({ map: face, roughness: 0.5 }))
  const handM = paint('#1d1c1a', 0.5),
    hands = []
  for (const s of [-1, 1]) {
    const f = new T.Mesh(cached(K('disc'), () => new T.CircleGeometry(0.4, 32)), faceM)
    f.position.x = s * 0.092
    f.rotation.y = (s * PI) / 2
    clock.add(f)
    const hh = group(clock, s * 0.1, 0, 0),
      mm = group(clock, s * 0.105, 0, 0)
    box(hh, handM, 0, 0.1, 0, 0.012, 0.25, 0.04)
    box(mm, handM, 0, 0.14, 0, 0.012, 0.34, 0.026)
    hands.push([hh, mm, s])
  }
  const setClock = (h = 10, m = 40) => {
    for (const [hh, mm, s] of hands) {
      const ha = (((h % 12) + m / 60) / 12) * 2 * PI,
        ma = (m / 60) * 2 * PI
      hh.rotation.x = -s * ha
      mm.rotation.x = -s * ma
    }
  }
  // benches, hanging signboards (no text), end walls
  const wood = paint('#8a6440', 0.7)
  for (const s of [-1, 1])
    for (const x of [-35, -15, 15, 35].map((v) => XC + (v * PL) / 100)) {
      box(g, wood, x, 0.45, s * 8.3, 2.0, 0.08, 0.45)
      box(g, wood, x, 0.78, s * 8.55, 2.0, 0.36, 0.06)
      for (const e of [-1, 1]) box(g, steel, x + e * 0.85, 0.22, s * 8.3, 0.06, 0.44, 0.4)
    }
  const signM = texMat(
    'oldsign',
    tex(
      'oldsign',
      256,
      48,
      (q, w, h) => {
        q.fillStyle = '#f4f1e8'
        q.fillRect(0, 0, w, h)
        q.strokeStyle = '#2a2a2a'
        q.lineWidth = 4
        q.strokeRect(2, 2, w - 4, h - 4)
        q.fillStyle = '#2a2a2a'
        q.fillRect(26, 18, 70, 12)
        q.fillRect(112, 18, 40, 12)
        q.fillRect(170, 18, 56, 12)
      },
      false,
    ),
    { roughness: 0.6 },
  )
  for (const s of [-1, 1])
    for (const x of [XC - PL * 0.22, XC + PL * 0.22]) {
      const sg = group(g, x, eave - 1.3, s * 6.2)
      for (const e of [-1, 1]) cyl(sg, rodM, 0, 0.62, e * 1.0, 0.015, 0.9, 'y', 6)
      box(sg, signM, 0, 0, 0, 0.05, 0.45, 2.4)
    }
  // end walls: the east end is open below the gable; the west end wall leaves an opening over the tracks
  const plaster = paint('#e4d8bf', 0.9, 0, 'double')
  const gable = (x, lower) => {
    const pts = lower ? [[-PO, deck], [-3.6, deck], [-3.6, 3.6], [3.6, 3.6], [3.6, deck], [PO, deck], [PO, eave], [0, ridge], [-PO, eave]] : [[-PO, 3.8], [PO, 3.8], [PO, eave], [0, ridge], [-PO, eave]]
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y)))
    const m = new T.Mesh(new T.ShapeGeometry(s), plaster)
    m.rotation.y = PI / 2
    m.position.x = x
    g.add(m)
  }
  gable(X1, false)
  gable(X0, true)
  for (const s of [-1, 1]) {
    box(g, paint('#5e4b38', 0.8), X0 + 0.06, 1.05, s * 6.6, 0.08, 2.1, 1.1)
    box(g, glass('#efe4c8'), X0 + 0.06, 1.8, s * 8.4, 0.06, 1.0, 1.2)
  }
  // outside the west end: the deck carries the tracks on toward the depot, with low parapets
  for (const s of [-1, 1]) box(g, conc, X0 - run / 2, deck + 0.5, s * 4.4, run, 1.0, 0.25)
  shade(g)
  // one warm fill light per bank on the centreline (opt.fill = false leaves them out)
  if (opt.fill !== false)
    for (const b of banks) {
      if (!b.xs?.length) continue
      b.fill = new T.PointLight(tube ? '#f6f1e6' : '#ffcf8e', 0, 30, 1.2)
      b.fill.position.set((b.xs[0] + b.xs[b.xs.length - 1]) / 2, eave - 1.2, 0)
      g.add(b.fill)
    }
  const setLights = (v = 1) => {
    let sum = 0
    banks.forEach((b, i) => {
      const k = Array.isArray(v) ? clamp01(v[i] ?? 0) : clamp01(v * nb - i)
      sum += k / nb
      for (const m of b.globes) {
        m.emissiveIntensity = k * (tube ? 2.0 : 2.4)
        m.color.set(k > 0.02 ? onCol : offCol)
      }
      for (const m of b.pools) m.opacity = k * 0.45
      if (b.fill) b.fill.intensity = k * 55
    })
    pavingM.emissiveIntensity = 0.1 * sum
  }
  setLights(opt.lights ?? 1)
  setClock(...(opt.clock ?? [10, 40]))
  g.userData = {
    setLights,
    setClock,
    banks: nb,
    length: PL,
    tracks: [{ z: -TZ, y: railY }, { z: TZ, y: railY }],
    platforms: [{ z0: -PO, z1: -PE }, { z0: PE, z1: PO }],
    clock: clock,
  }
  return g
}

// ---------- the 2020 station over Meiji-dori ----------
// Local frame: origin at the platform centre at platform level (y = 0 is PLATFORM_Y; rails at -1.1, the street
// opt.drop = 10 m below), long axis x (+x east). One island platform 12 m wide and 120 m long between two
// tracks, a steel viaduct deck on steel bents (opt.bents: x of each bent), and rows of white M-profile steel ribs
// (two arches meeting in a central valley, a column-free span) with pale grey panels and skylight strips between
// them; grey floor with yellow tactile strips; Ginza-orange signs (a G and plain bars); railings at the platform
// ends. Track 1 (south, +z) ends at a buffer at the west end; track 2 runs on. No pedestrian deck on the roof.
// Estimated: rib count (31) and spacing (4.2 m), rib profile, deck depth, bent positions.
// opt.ribs 0..1 pops the ribs up one by one from west to east (the panels follow). opt.fill (default true) adds
// three warm PointLights under the roof (opt.fillIntensity, default 40); pass fill: false for distant exteriors.
// Two stair wells (x = ±33, 13 m by 3.5 m) go down from the island. The skylight bands let the sun through.
// userData: { setRibs(k), tracks: [{z, y}], platform: {length, width}, railings: [x...], stairs: [x...], fills,
// drop }.
export function newStation(parent, opt = {}) {
  const drop = opt.drop ?? 10,
    railY = -(PLATFORM_Y - RAIL_Y),
    PL = 120,
    PW = 12,
    TZ = 7.4,
    X0 = -68,
    X1 = 68,
    deckTop = railY - 0.27,
    NR = 31,
    RS = 4.2,
    STX = [-33, 33],
    SL = 13,
    SW = 3.5
  const g = group(parent)
  g.name = 'newStation'
  const steelW = paint('#e6e9ec', 0.55, 0.2),
    whiteRib = (() => {
      const m = paint('#fbfbf8', 0.45, 0.1, 'double').clone()
      return Object.assign(m, { emissive: new T.Color('#ffffff'), emissiveIntensity: 0.16 })
    })(),
    conc = paint('#a7a9a8', 0.85)
  // deck: slab, girders, soffit; bents to the street
  const SX = PL / 2 + 1.5 // the full-width deck ends 1.5 m past the platform ends
  // deck slab, cut round the two stair wells
  {
    const xd = [-SX, STX[0] - SL / 2, STX[0] + SL / 2, STX[1] - SL / 2, STX[1] + SL / 2, SX]
    for (let i = 0; i < xd.length - 1; i++) {
      const a = xd[i],
        b = xd[i + 1]
      if (i % 2 === 0) for (const [c, d] of pieces(a, b, 34)) box(g, conc, (c + d) / 2, deckTop - 0.15, 0, d - c, 0.3, 21.6)
      else for (const s of [-1, 1]) box(g, conc, (a + b) / 2, deckTop - 0.15, s * (SW / 2 + (10.8 - SW / 2) / 2), b - a, 0.3, 10.8 - SW / 2)
    }
  }
  for (const [a, b] of pieces(-SX, SX, 34)) {
    for (const z of [-3.2, 3.2]) box(g, steelW, (a + b) / 2, deckTop - 1.2, z, b - a, 1.8, 0.4)
    box(g, paint('#d9dde0', 0.7), (a + b) / 2, deckTop - 2.1, 0, b - a, 0.12, 20.6)
  }
  for (const [a, b] of pieces(X0, X1, 34)) {
    for (const z of [-10.5, 10.5]) box(g, steelW, (a + b) / 2, deckTop - 1.0, z, b - a, 2.3, 0.5)
    for (const z of [-7.4, 7.4]) box(g, steelW, (a + b) / 2, deckTop - 1.2, z, b - a, 1.8, 0.4)
  }
  // beyond the platform ends each track runs on its own deck strip (the view down to the street opens up)
  for (const [a, b] of [[X0, -SX], [SX, X1]]) for (const s of [-1, 1]) box(g, conc, (a + b) / 2, deckTop - 0.15, s * 8.2, b - a, 0.3, 5.2)
  for (const x of opt.bents ?? [-56, -18, 18, 56]) {
    box(g, steelW, x, deckTop - 2.75, 0, 1.4, 1.2, 23)
    for (const z of [-9.4, 9.4]) {
      box(g, steelW, x, (-drop + deckTop - 3.35) / 2, z, 1.0, deckTop - 3.35 + drop, 1.0)
      box(g, paint('#9a9c9c', 0.8), x, -drop + 0.15, z, 1.6, 0.3, 1.6)
    }
  }
  // platform body and floor (grey, yellow tactile strips near both edges, light edge coping), cut round two
  // stair openings on the centreline (x = ±33, 13 m by 3.5 m)
  const xs = [-PL / 2, STX[0] - SL / 2, STX[0] + SL / 2, STX[1] - SL / 2, STX[1] + SL / 2, PL / 2]
  // full-width pieces between the openings, and the strips beside each opening: [x0, x1, z0, z1]
  const pieces2 = []
  for (let i = 0; i < xs.length - 1; i++) {
    if (i % 2 === 0) pieces2.push([xs[i], xs[i + 1], -PW / 2, PW / 2])
    else pieces2.push([xs[i], xs[i + 1], -PW / 2, -SW / 2], [xs[i], xs[i + 1], SW / 2, PW / 2])
  }
  for (const [a, b, z0, z1] of pieces2) box(g, conc, (a + b) / 2, (deckTop - 0.02) / 2, (z0 + z1) / 2, b - a, -deckTop - 0.02, z1 - z0)
  const floorTex = tex('newfloor', 256, 768, (q, w, h, r) => {
    // u along the platform (4 m a tile), v across it (12 m)
    q.fillStyle = '#b8b7b2'
    q.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      q.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(40,40,40,0.06)'
      q.beginPath()
      q.arc(r() * w, r() * h, 0.8 + r() * 1.6, 0, 2 * PI)
      q.fill()
    }
    q.fillStyle = 'rgba(70,72,75,0.35)'
    for (let k = 0; k < 2; k++) q.fillRect((k * w) / 2, 0, 1, h)
    for (let k = 0; k < 12; k++) q.fillRect(0, (k * h) / 12, w, 1)
    const Y = (z) => ((z + 6) / 12) * h
    for (const zc of [-5.0, 5.0]) {
      q.fillStyle = '#f2c200'
      q.fillRect(0, Y(zc - 0.2), w, (0.4 / 12) * h)
      q.fillStyle = 'rgba(160,120,0,0.55)'
      for (let x = 2; x < w; x += 6) for (let k = 0; k < 2; k++) q.fillRect(x, Y(zc - 0.12 + k * 0.14), 2, 2)
    }
    q.fillStyle = '#d9dcde'
    q.fillRect(0, 0, w, (0.18 / 12) * h)
    q.fillRect(0, h - (0.18 / 12) * h, w, (0.18 / 12) * h)
  })
  const floorM = texMat('newfloor', floorTex, { roughness: 0.75 }, 1, 1, 0.3)
  // floor quads with UVs in tile units (u: 4 m along the platform, v: across the 12 m width), so the tactile
  // strips run on unbroken past the openings
  const floorGeo = cached(K('newfloorgeo'), () => {
    const pos = [],
      uv = []
    for (const [a, b, z0, z1] of pieces2) {
      const P = [[a, z0], [a, z1], [b, z1], [a, z0], [b, z1], [b, z0]]
      for (const [x, z] of P) pos.push(x, 0.004, z), uv.push((x + PL / 2) / 4, (PW / 2 - z) / PW)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    return geo
  })
  mesh(floorGeo, floorM, g)
  box(g, paint('#d6d9db', 0.6), 0, -0.06, -PW / 2, PL, 0.12, 0.12)
  box(g, paint('#d6d9db', 0.6), 0, -0.06, PW / 2, PL, 0.12, 0.12)
  // tracks: third rails on the outer sides; track 1 (south) ends at the west buffer
  track(g, X0 + 4, X1, TZ, railY, { third: 1, guard: false, sleeper: '#9a9a96' })
  track(g, X0, X1, -TZ, railY, { third: -1, guard: false, sleeper: '#9a9a96' })
  bufferStop(g, X0 + 3.6, TZ, railY, 1)
  // side parapets and glass screens
  for (const s of [-1, 1]) {
    for (const [a, b] of pieces(X0, X1, 34)) box(g, paint('#eef0f0', 0.6), (a + b) / 2, deckTop + 1.3, s * 10.65, b - a, 2.6, 0.3)
    const gm = cached(K('screen'), () => new T.MeshStandardMaterial({ color: '#cfe4ee', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide }))
    const sc = plate2(g, gm, 0, 2.7, s * 10.65, X1 - X0 - 2, 3.0)
    sc.userData.noAO = true
  }
  // M profile: two arches meeting in a central valley, feet at the deck edges (z, y)
  const prof = new T.CatmullRomCurve3(
    [
      [-11.3, deckTop], [-11.65, 1.6], [-11.2, 4.6], [-9.7, 7.3], [-7.5, 8.85], [-5.4, 9.2], [-3.3, 8.65], [-1.45, 7.3], [0, 6.55],
      [1.45, 7.3], [3.3, 8.65], [5.4, 9.2], [7.5, 8.85], [9.7, 7.3], [11.2, 4.6], [11.65, 1.6], [11.3, deckTop],
    ].map(([z, y]) => new T.Vector3(0, y, z)),
    false,
    'centripetal',
  )
  const P = prof.getSpacedPoints(120).map((v) => [v.z, v.y])
  const ribGeo = cached(K('rib'), () => {
    // a box section (0.34 along x, 0.6 deep) swept along the profile; foot at y = 0 of the mesh
    const pos = [],
      w = 0.17,
      d = 0.3
    const nrm = P.map((p, i) => {
      const a = P[max(0, i - 1)],
        b = P[min(P.length - 1, i + 1)],
        tz = b[0] - a[0],
        ty = b[1] - a[1],
        l = hypot(tz, ty)
      return [-ty / l, tz / l]
    })
    const corner = (i, sx, sn) => [sx * w, P[i][1] - deckTop + sn * d * nrm[i][1], P[i][0] + sn * d * nrm[i][0]]
    const quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e)
    for (let i = 0; i < P.length - 1; i++)
      for (const [s0, n0, s1, n1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]])
        quad(corner(i, s0, n0), corner(i + 1, s0, n0), corner(i + 1, s1, n1), corner(i, s1, n1))
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2))
    return toCreasedNormals(geo, 0.5)
  })
  // ceiling panels between ribs: the profile above y = 4.4, u across the profile, skylights near the crowns
  const ceil0 = P.findIndex((p) => p[1] > 4.4),
    ceil1 = P.length - 1 - [...P].reverse().findIndex((p) => p[1] > 4.4),
    CP = P.slice(ceil0, ceil1 + 1)
  let acc = 0
  const us = CP.map((p, i) => (i ? (acc += hypot(p[0] - CP[i - 1][0], p[1] - CP[i - 1][1])) : 0)).map((u) => u / acc)
  const ceilPaint = (lit) => (q, w, h) => {
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1)
      let i = 0
      while (i < us.length - 2 && us[i + 1] < u) i++
      const z = CP[i][0] + ((CP[i + 1][0] - CP[i][0]) * (u - us[i])) / max(1e-6, us[i + 1] - us[i]),
        sky = abs(abs(z) - 5.4) < 1.25
      q.fillStyle = lit ? (sky ? '#ffffff' : '#707070') : sky ? '#eef6ff' : '#dcdedf'
      q.fillRect(x, 0, 1, h)
    }
    if (!lit) {
      q.fillStyle = 'rgba(120,125,130,0.35)'
      for (let k = 1; k < 24; k++) q.fillRect(floor((k * w) / 24), 0, 1, h)
      q.fillRect(0, 0, w, 2)
    }
  }
  const ceilM = cached(K('ceilM'), () => {
    const m = new T.MeshStandardMaterial({ map: tex('ceil', 512, 32, ceilPaint(false), false), emissiveMap: tex('ceilglow', 512, 32, ceilPaint(true), false), emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.8, side: T.DoubleSide })
    return m
  })
  // two strips of the same surface: the panels, and the skylight bands near the crowns (which do not cast
  // shadows, so the sun comes through them)
  const isSky = (i) => abs(abs((CP[i][0] + CP[i + 1][0]) / 2) - 5.4) < 1.25
  const panelStrip = (sky) => {
    const pos = [],
      uv = [],
      idx = []
    CP.forEach((p, i) => {
      pos.push(0, p[1] - deckTop, p[0], RS, p[1] - deckTop, p[0])
      uv.push(us[i], 0, us[i], 1)
    })
    for (let i = 0; i < CP.length - 1; i++) {
      if (isSky(i) !== sky) continue
      const a = 2 * i
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }
  const panelGeo = cached(K('ceilgeo'), () => panelStrip(false)),
    skyGeo = cached(K('ceilsky'), () => panelStrip(true))
  const ribs = [],
    bays = [],
    valleyY = 6.55 - deckTop
  for (let i = 0; i < NR; i++) {
    const x = -((NR - 1) * RS) / 2 + i * RS,
      rg = group(g, x, deckTop, 0)
    mesh(ribGeo, whiteRib, rg)
    for (const s of [-1, 1]) box(rg, steelW, 0, 0.1, s * 11.3, 0.7, 0.2, 0.9)
    ribs.push(rg)
    if (i < NR - 1) {
      const bg = group(g, x, deckTop, 0)
      mesh(panelGeo, ceilM, bg)
      mesh(skyGeo, ceilM, bg)
      box(bg, whiteRib, RS / 2, valleyY - 0.42, 0, RS, 0.36, 0.42)
      for (const s of [-1, 1]) box(bg, whiteRib, RS / 2, 4.4 - deckTop, s * 11.25, RS, 0.25, 0.25)
      bays.push(bg)
    }
  }
  // hanging signs from the valley beam (two faces, each reading the right way round) and two orange totems. Each face
  // stands 2.2 cm proud of the 8 cm board (box faces at +/-0.04) and is drawn with a depth offset, so on a long lens
  // tens of metres away (the depth step there is a few mm) the board's own face never wins through it.
  const signM = cached(
    K('gsignM'),
    () =>
      new T.MeshStandardMaterial({
        map: gSign(),
        roughness: 0.5,
        emissiveMap: gSign(),
        emissive: '#ffffff',
        emissiveIntensity: 0.25,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
      }),
  )
  const signs = []
  for (const x of [-42, -14, 14, 42]) {
    const sg = group(g, x, 4.35, 0)
    for (const e of [-1, 1]) {
      cyl(sg, paint('#9aa0a5', 0.5, 0.4), 0, 0.85, e * 1.2, 0.02, 1.4, 'y', 6)
      const p = plate2(sg, signM, e * 0.062, 0, 0, 3.0, 0.56)
      p.rotation.y = (e * PI) / 2
    }
    box(sg, paint('#2b3035', 0.5), 0, 0, 0, 0.08, 0.58, 3.04)
    signs.push(sg)
  }
  const totem = texMat(
    'totem',
    tex(
      'totem',
      64,
      256,
      (q, w, h) => {
        q.fillStyle = '#2b3035'
        q.fillRect(0, 0, w, h)
        q.fillStyle = '#f39a1e'
        q.fillRect(0, 0, w, 70)
        q.fillStyle = '#ffffff'
        q.beginPath()
        q.arc(w / 2, 35, 22, 0, 2 * PI)
        q.fill()
        q.fillStyle = '#f39a1e'
        q.font = '900 30px "Nunito Sans", sans-serif'
        q.textAlign = 'center'
        q.textBaseline = 'middle'
        q.fillText('G', w / 2, 37)
        q.fillStyle = '#e8eaeb'
        for (let k = 0; k < 4; k++) q.fillRect(10, 100 + k * 26, w - 20 - (k % 2) * 14, 8)
      },
      false,
    ),
    { roughness: 0.5 },
  )
  for (const x of [-28, 30]) box(g, totem, x, 1.35, 0, 0.55, 2.7, 0.55)
  // stair wells on the island (glass balustrades round real stepped openings) and two benches
  const rail = paint('#c9cdd0', 0.35, 0.6),
    bal = cached(K('bal'), () => new T.MeshStandardMaterial({ color: '#d7ecf3', transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false, side: T.DoubleSide })),
    stepM = paint('#a7abae', 0.8),
    noseM = paint('#f2c200', 0.6),
    wellM = paint('#7d8287', 0.9),
    wellY = deckTop - 1.9
  for (const xc of STX) {
    // the stair goes down from the inner end (toward the platform centre) to the outer end, 16 steps of
    // 0.15 m, in a well with plain walls (the concourse below is not modelled)
    const out = sign(xc),
      x0 = xc - out * (SL / 2)
    for (let i = 0; i < 16; i++) {
      const top = -0.15 * (i + 1),
        x = x0 + out * (0.42 + 0.8 * i)
      box(g, stepM, x, (top + wellY) / 2, 0, 0.8, top - wellY, SW - 0.1)
      box(g, noseM, x - out * 0.36, top + 0.006, 0, 0.06, 0.012, SW - 0.2)
    }
    for (const s of [-1, 1]) box(g, wellM, xc, (wellY + 0) / 2 - 0.01, s * (SW / 2 - 0.02), SL, -wellY - 0.02, 0.04)
    box(g, wellM, xc + out * (SL / 2 - 0.02), (wellY + 0) / 2 - 0.01, 0, 0.04, -wellY - 0.02, SW)
    for (const s of [-1, 1]) {
      const p = plate2(g, bal, xc, 0.55, (s * SW) / 2, SL, 1.1)
      p.userData.noAO = true
      box(g, rail, xc, 1.1, (s * SW) / 2, SL, 0.06, 0.06)
    }
    const e = plate2(g, bal, xc + out * (SL / 2), 0.55, 0, SW, 1.1)
    e.rotation.y = PI / 2
    box(g, rail, xc + out * (SL / 2), 1.1, 0, 0.06, 0.06, SW)
  }
  for (const x of [-12, 12]) {
    box(g, paint('#c3a27a', 0.6), x, 0.45, 0, 2.2, 0.08, 0.5)
    for (const e of [-1, 1]) box(g, rail, x + e * 0.9, 0.22, 0, 0.06, 0.44, 0.45)
  }
  // platform-end railings looking out
  const railings = [-PL / 2, PL / 2]
  for (const x of railings) {
    const p = plate2(g, bal, x, 0.55, 0, PW, 1.1)
    p.rotation.y = PI / 2
    box(g, rail, x, 1.12, 0, 0.07, 0.07, PW)
    for (let z = -PW / 2; z <= PW / 2 + 1e-6; z += 1.5) box(g, rail, x, 0.56, z, 0.05, 1.12, 0.05)
  }
  batch(g)
  shade(g)
  g.traverse((o) => {
    if (o.isMesh && o.geometry === skyGeo) o.castShadow = false
  })
  // three soft fill lights under the roof (the station's own lighting); opt.fill = false leaves them out
  const fills = []
  if (opt.fill !== false)
    for (const x of [-40, 0, 40]) {
      const L = new T.PointLight('#fff2de', opt.fillIntensity ?? 40, 55, 1.2)
      L.position.set(x, 7.2, 0)
      g.add(L)
      fills.push(L)
    }
  const setRibs = (k) => {
    k = clamp01(k)
    const p = ribs.map((_, i) => clamp01((k - (i / NR) * 0.85) / 0.15))
    const pop = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2)
    ribs.forEach((r, i) => {
      r.scale.y = max(1e-3, pop(p[i]))
      r.visible = p[i] > 0
    })
    bays.forEach((b, i) => {
      const t = min(p[i], p[i + 1])
      b.scale.y = max(1e-3, pop(t))
      b.visible = t > 0
    })
    signs.forEach((sg) => (sg.visible = k >= 0.999))
  }
  setRibs(opt.ribs ?? 1)
  g.userData = { setRibs, tracks: [{ z: -TZ, y: railY }, { z: TZ, y: railY }], platform: { length: PL, width: PW }, railings, stairs: STX, fills, drop }
  return g
}
