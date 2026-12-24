// The Subway on the Third Floor · the side cross-section board for 'section-wide', 'section-run' and 'section-portal'.
// A painted diagram world looking north: Shibuya on the LEFT (west), Omotesando on the RIGHT (east).
// Board units: x = 654 - d (d = metres along the line from Omotesando, 0..1308), y = 20 * h (h = metres above sea
// level, one vertical exaggeration ×20 for every section shot), z = depth toward the camera (front face at z = 0).
// The ground profile is the GSI 1 m laser DEM profile along the line (terrain-data.js), lightly smoothed and
// rescaled by one affine map so the drawn surface passes exactly through the reported 32.3 m (Omotesando station,
// d = 0) and 14.7 m (Shibuya station, d = 1280) (Norimono News). The track is schematic: its height is never printed.
import { T, scene, screen, fx, I, clamp, seeded, cached, canvas } from './world.js'
import { realWorld } from './photoreal.js'
import TD from './terrain-data.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

// ---------- shared constants (identical in every module of this film) ----------
export const LINE_A = [188.8, -58.9] // tunnel portal (world x, z)
export const LINE_B = [-153.8, 41.1] // Tamaden Building (world x, z)
export const RAIL_Y = 26.2 // rail top along the open cut, viaduct and old station (never printed on screen)
export const PLATFORM_Y = 27.3 // old platform surface, about 12 m above the 15.5 m street

// ---------- the board's scales ----------
export const VX = 20 // vertical exaggeration, the same for every section shot
export const LENGTH = 1308 // Omotesando station (0) to the old Shibuya terminus (1308)
export const D_OMOTESANDO = 0,
  D_SHIBUYA = 1280,
  D_TERMINUS = 1308
export const xOf = (d) => 654 - d,
  dOf = (x) => 654 - x,
  Y = (h) => VX * h
export const INK = '#20192a'
const { min, max, abs, sin, cos, PI, floor, round, hypot, atan2 } = Math
const ss = (k) => ((k = clamp(k)), k * k * (3 - 2 * k))

// ---------- the profile ----------
const PR = TD.profile
function rawAt(d) {
  if (d <= PR[0][0]) return PR[0][1]
  for (let i = 1; i < PR.length; i++)
    if (PR[i][0] >= d) {
      const [a, ha] = PR[i - 1],
        [b, hb] = PR[i]
      return ha + ((hb - ha) * (d - a)) / (b - a)
    }
  return PR[PR.length - 1][1]
}
// Gaussian smoothing (σ 10 m) removes the DEM's 1 m steps (bridge decks, a filled gap at the open cut) and keeps
// the shape: the flat plateau, the short Miyamasu-zaka drop and the flat valley floor.
// Near the portal (d 970-1006) the DEM's own sharp drop from the hillside to the open cut's floor is kept (σ 1.5 m):
// in a section along the line that drop is the box portal's headwall, and the cut floor runs at track level.
export const SMOOTH_SIGMA = 10
const SM_STEP = 2
function gauss(d, sig) {
  let s = 0,
    w = 0
  for (let k = -3 * sig; k <= 3 * sig; k += 0.5) {
    const g = Math.exp((-k * k) / (2 * sig * sig))
    s += g * rawAt(min(LENGTH, max(0, d + k)))
    w += g
  }
  return s / w
}
const SM = (() => {
  const n = LENGTH / SM_STEP + 1,
    out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const d = i * SM_STEP,
      k = ss((d - 962) / 14) * (1 - ss((d - 1000) / 14))
    out[i] = gauss(d, SMOOTH_SIGMA) * (1 - k) + gauss(d, 1.5) * k
  }
  return out
})()
function smAt(d) {
  const q = min(LENGTH, max(0, d)) / SM_STEP,
    i = min(SM.length - 2, floor(q))
  return SM[i] + (SM[i + 1] - SM[i]) * (q - i)
}
// The affine map h' = a·h + b applied to the smoothed GSI profile, fixed by the two reported ground levels.
export const MAP = (() => {
  const h0 = smAt(D_OMOTESANDO),
    h1 = smAt(D_SHIBUYA),
    a = (32.3 - 14.7) / (h0 - h1),
    b = 32.3 - a * h0
  return { a, b, apply: (h) => a * h + b, anchors: [[D_OMOTESANDO, 32.3], [D_SHIBUYA, 14.7]], sigma: SMOOTH_SIGMA }
})()
// Drawn ground level in metres (rescaled). Beyond 0..1308 the board continues decoratively: the plateau east of
// Omotesando, the valley floor west of the terminus and a low rise far to the west (outside the planned views).
export function surfaceAt(d) {
  if (d >= 0 && d <= LENGTH) return MAP.apply(smAt(d))
  if (d < 0) {
    const u = min(1, -d / 200)
    return MAP.apply(smAt(0)) + u * 0.32 * sin(-d / 105)
  }
  const e = MAP.apply(smAt(LENGTH)),
    k = d - LENGTH
  return e + 0.18 * sin(k / 60) * min(1, k / 80) + 5.5 * ss((d - 1560) / 340) + 0.4 * sin(k / 130) * ss((d - 1700) / 200)
}
export const surfaceY = (d) => Y(surfaceAt(d))
export const surfaceYx = (x) => surfaceY(dOf(x))

// ---------- the schematic track ----------
// Plain and hand-drawn: a very slight sag (about 6 board units, 0.3 m) and a faint wobble, so it reads neither as
// climbing nor as ruled level. Its depth at the bracket is the reported 'about 8 m' (Norimono does not say whether
// that is to the rail or the crown; the bracket ends on the track inside the tunnel).
export const BRACKET_D = 60
const sag = (d) => -0.3 * sin(PI * clamp(d / LENGTH)) + 0.05 * sin(d / 37 + 1) + 0.04 * sin(d / 83 + 2)
const T0 = surfaceAt(BRACKET_D) - 8 - sag(BRACKET_D)
export const trackAt = (d) => T0 + sag(d) // metres on the board's vertical scale (never printed)
export const trackY = (d) => Y(trackAt(d))
// Tunnel tube in board units above the rail: invert slab, interior, crown slab; the cut-away pocket around it.
export const TUBE = { invert: 10, inside: 58, crown: 70, below: 20, above: 76 }
function firstBelow(offset, from = 840) {
  for (let d = from; d < LENGTH; d += 0.25) if (surfaceY(d) < trackY(d) + offset) return d
  return LENGTH
}
// Where the ground line falls below the track: the end of the cover, where the train is out in the air.
export const PORTAL_D = firstBelow(0)
// Where the tube itself ends in the hillside: the box portal's headwall (the 'tunnel ends' mark).
export const TUBE_END_D = firstBelow(TUBE.crown)
// The cut-away pocket stops just short of the hillside so its top stays under the drawn surface.
const POCKET_END_D = TUBE_END_D - 3
const POCKET_START_D = -760
// The few viaduct supports (steel bents, drawn as plain inked posts). The foot of the slope (d ≈ 1080-1120) is left
// clear for the onlooker to stand under the track.
export const SUPPORT_D = [1036, 1150, 1226, 1296]

// ---------- framing helpers ----------
// A camera looking due north at board point (cx, cy), framing `width` board units across the portrait frame, tilted
// down by `tilt` degrees. A long lens (18-22°) keeps the board close to a flat elevation; never stretch an axis.
export function northView(cx, cy, width, fov = 18, tilt = 3) {
  const h = (width * 16) / 9,
    dist = h / 2 / Math.tan((fov * PI) / 360)
  return { pos: [cx, cy + dist * Math.tan((tilt * PI) / 180), dist], at: [cx, cy, 0], fov }
}
// The frame-centre height that puts the datum (y = 0) at fraction `frac` of the frame height from the top
// (keep frac ≤ 0.62 so the datum stays above the caption band at 64-72 %).
export const datumCentre = (width, frac = 0.58) => ((frac - 0.5) * width * 16) / 9
// The frame-centre height that puts board height `y` at fraction `frac` from the top.
export const centreFor = (y, width, frac) => y + ((frac - 0.5) * width * 16) / 9

// ---------- small builders ----------
const std = (color, opt = {}) => new T.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0, ...opt })
// A white map makes cartoonize() leave a material's colours exactly as painted (it lifts only flat colours).
const whiteMap = () =>
  cached('section:white', () => {
    const c = canvas(4, 4),
      q = c.getContext('2d')
    q.fillStyle = '#fff'
    q.fillRect(0, 0, 4, 4)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
const flat = (color, opt = {}) => std(color, { map: whiteMap(), ...opt })
function mesh(parent, geo, m, order = 0) {
  const o = new T.Mesh(geo, m)
  o.renderOrder = order
  o.userData.noAO = true
  parent.add(o)
  return o
}
// A filled polygon [[x, y], ...] in the plane z.
function polyGeo(pts, z) {
  const g = new T.ShapeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))))
  g.translate(0, 0, z)
  return g
}
// A strip between two edge functions of x, sampled every step units, as one indexed mesh (crisp, no earcut).
function stripGeo(x0, x1, top, bottom, z, step = 4) {
  const pos = [],
    idx = [],
    n = max(1, Math.ceil(abs(x1 - x0) / step))
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    pos.push(x, top(x), z, x, bottom(x), z)
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2
    if (x1 > x0) idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    else idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.userData.segments = n
  return g
}
// Split a grouped non-indexed geometry (ExtrudeGeometry: caps, walls) into one geometry per group, so each part
// is its own mesh with one material (world.js release() expects a single material per mesh).
function splitGroups(geo) {
  return geo.groups.map(({ start, count }) => {
    const g = new T.BufferGeometry()
    for (const [name, attr] of Object.entries(geo.attributes)) {
      const n = attr.itemSize
      g.setAttribute(name, new T.Float32BufferAttribute(attr.array.slice(start * n, (start + count) * n), n))
    }
    return g
  })
}
// Inked diagram line with a constant width in pixels of a 720-wide frame (Line2), drawn crisp at any distance.
const _res = new T.Vector2()
function inkLine(parent, pts, { width = 3, color = INK, dashed = false, dash = 22, gap = 14, order = 0, opacity = 1 } = {}) {
  const g = new LineGeometry()
  g.setPositions(pts.flat())
  const m = new LineMaterial({
    color,
    linewidth: width,
    worldUnits: false,
    dashed,
    dashSize: dash,
    gapSize: gap,
    transparent: opacity < 1,
    opacity,
    toneMapped: false,
  })
  const o = new Line2(g, m)
  o.userData.width = width
  o.userData.noAO = true
  o.renderOrder = order
  o.frustumCulled = false
  if (dashed) o.computeLineDistances()
  o.onBeforeRender = (renderer) => {
    const rt = renderer.getRenderTarget()
    if (rt) _res.set(rt.width, rt.height)
    else renderer.getDrawingBufferSize(_res)
    m.resolution.copy(_res)
    m.linewidth = o.userData.width * (_res.x / 720)
  }
  parent.add(o)
  return o
}
function soft(size, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return cached('section:soft:' + inner, () => {
    const c = canvas(size),
      q = c.getContext('2d'),
      g = q.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, inner)
    g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.55)'))
    g.addColorStop(1, outer)
    q.fillStyle = g
    q.fillRect(0, 0, size, size)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
}

// ---------- the 1938 car icon (cream over dark green, silver roof, one roof headlight; not to scale) ----------
export const CAR = { length: 110, z: -9, depth: 10 }
function liveryTexture() {
  return cached('section:livery', () => {
    const PX = 10,
      W = 110,
      H = 52,
      c = canvas(W * PX, H * PX),
      q = c.getContext('2d'),
      X = (x) => x * PX,
      Yc = (y) => (H - y) * PX,
      rect = (x0, y0, x1, y1, col) => {
        q.fillStyle = col
        q.fillRect(X(x0), Yc(y1), X(x1 - x0), (y1 - y0) * PX)
      }
    rect(0, 0, W, H, '#efe1a8')
    rect(0, 0, W, 24, '#2f5d3a')
    rect(0, 40.5, W, H, '#9ea6b0')
    rect(0, 23.6, W, 24.6, '#1d3a25')
    const glass = (x0, y0, x1, y1) => {
      rect(x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5, '#8a7d56')
      const g = q.createLinearGradient(X(x0), Yc(y1), X(x1), Yc(y0))
      g.addColorStop(0, '#45597a')
      g.addColorStop(1, '#253248')
      q.fillStyle = g
      q.fillRect(X(x0), Yc(y1), X(x1 - x0), (y1 - y0) * PX)
      q.fillStyle = 'rgba(255,255,255,0.28)'
      q.fillRect(X(x0 + 0.8), Yc(y1 - 0.8), X(1.1), (y1 - y0 - 1.6) * PX)
    }
    for (const [a, b] of [[5, 12], [27, 35], [40.5, 48.5], [62, 70], [73.5, 81.5], [98, 105]]) glass(a, 27, b, 37)
    for (const x of [17, 51.5, 86]) {
      rect(x - 0.4, 8.6, x + 7.4, 40, '#1d3a25')
      rect(x, 9, x + 7, 24, '#2f5d3a')
      rect(x, 24.6, x + 7, 39.6, '#efe1a8')
      glass(x + 1.2, 28, x + 5.8, 37)
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    return t
  })
}
function frontTexture() {
  return cached('section:carfront', () => {
    // 12 × 26 board units (y 7.5..33.5): three front windows over the cream, dark green below the belt at y 24.
    const c = canvas(160, 260),
      q = c.getContext('2d')
    q.fillStyle = '#efe1a8'
    q.fillRect(0, 0, 160, 260)
    q.fillStyle = '#2f5d3a'
    q.fillRect(0, 95, 160, 165)
    q.fillStyle = '#253248'
    for (const x of [10, 58, 106]) q.fillRect(x, 10, 44, 66)
    q.fillStyle = 'rgba(255,255,255,0.25)'
    for (const x of [16, 64, 112]) q.fillRect(x, 16, 8, 54)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
}
function buildCar(parent) {
  const root = new T.Group(),
    pivot = new T.Group(),
    body = new T.Group()
  parent.add(root)
  root.add(pivot)
  pivot.position.set(CAR.length / 2, 0, 0)
  pivot.add(body)
  body.position.set(-CAR.length / 2, 0, 0)
  const L = CAR.length,
    y0 = 7,
    y1 = 43,
    rT = 11,
    rB = 3,
    s = new T.Shape()
  s.moveTo(rB, y0)
  s.lineTo(L - rB, y0)
  s.quadraticCurveTo(L, y0, L, y0 + rB)
  s.lineTo(L, y1 - rT)
  s.quadraticCurveTo(L, y1, L - rT, y1 + 0.6)
  s.quadraticCurveTo(L / 2, y1 + 5, rT, y1 + 0.6)
  s.quadraticCurveTo(0, y1, 0, y1 - rT)
  s.lineTo(0, y0 + rB)
  s.quadraticCurveTo(0, y0, rB, y0)
  const geo = new T.ExtrudeGeometry(s, { depth: CAR.depth, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2, curveSegments: 10 })
  geo.translate(0, 0, -CAR.depth / 2)
  // Walls (ends, roof, underframe) take the livery by height through vertex colours.
  const p = geo.attributes.position,
    cols = [],
    col = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    col.set(y > 41 ? '#9ea6b0' : y > 24 ? '#efe1a8' : '#2f5d3a')
    col.convertSRGBToLinear()
    cols.push(col.r, col.g, col.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  const side = liveryTexture().clone()
  side.repeat.set(1 / 110, 1 / 52)
  side.needsUpdate = true
  const mSide = std('#ffffff', { map: side, roughness: 0.6 }),
    mWall = std('#ffffff', { map: whiteMap(), vertexColors: true, roughness: 0.6 })
  const [gSide, gWall] = splitGroups(geo)
  mesh(body, gSide, mSide, -2).name = 'car side'
  mesh(body, gWall, mWall, -2).name = 'car shell'
  // Front end: three windows over the livery split.
  const front = mesh(body, new T.PlaneGeometry(CAR.depth + 2, 26), std('#ffffff', { map: frontTexture(), roughness: 0.6 }), -2)
  front.position.set(-1.3, 7.5 + 13, 0)
  front.rotation.y = -PI / 2
  // Bogies and wheels.
  const dark = flat('#2a2a30', { roughness: 0.8 })
  for (const bx of [20, 90]) {
    const b = mesh(body, new T.BoxGeometry(22, 4, CAR.depth + 1), dark, -2)
    b.position.set(bx, 5, 0)
    for (const wx of [-6, 6]) {
      const w = mesh(body, new T.CylinderGeometry(3.5, 3.5, CAR.depth + 3, 14), dark, -2)
      w.rotation.x = PI / 2
      w.position.set(bx + wx, 3.5, 0)
    }
  }
  // One headlight on the roof centre at the front end: a silver drum lamp on a low mount, its warm lens facing
  // forward (west, the way the car runs). Kept light and rounded so it never reads as a stack or a pole.
  const silver = flat('#7f8893', { roughness: 0.45, metalness: 0.2 })
  const LAMP = { x: 11.5, y: y1 + 4.4, r: 4, len: 7.5 }
  const mount = mesh(body, new T.BoxGeometry(5, 2.8, 4.4), silver, -2)
  mount.position.set(LAMP.x + 1, y1 + 1.3, 0)
  // A drum with a rounded back, so from the side it reads as a lamp, not a box or a stack.
  const lampBody = mesh(body, new T.CylinderGeometry(LAMP.r, LAMP.r * 0.9, LAMP.len, 18), silver, -2)
  lampBody.rotation.z = PI / 2
  lampBody.position.set(LAMP.x, LAMP.y, 0)
  const back = mesh(body, new T.SphereGeometry(LAMP.r * 0.9, 16, 10, 0, PI), silver, -2)
  back.rotation.y = PI / 2
  back.scale.set(1, 1, 0.55)
  back.position.set(LAMP.x + LAMP.len / 2, LAMP.y, 0)
  // The lens: a warm disc with a little thickness, so a sliver of it shows from the side too.
  const lensX = LAMP.x - LAMP.len / 2 - 0.7
  const lensMat = new T.MeshBasicMaterial({ color: '#ffe9a0', map: whiteMap(), toneMapped: false })
  const lens = mesh(body, new T.CylinderGeometry(LAMP.r * 0.86, LAMP.r * 0.86, 1.4, 20), lensMat, -2)
  lens.rotation.z = PI / 2
  lens.position.set(lensX + 0.7, LAMP.y, 0)
  // Glow and a beam ahead of the car: additive, drawn in the opaque pass before the cut-away mask so they show
  // inside the tunnel pocket and are hidden with it. Out in daylight the glow shrinks to a small warm spark.
  const glowMat = new T.SpriteMaterial({ map: soft(128, 'rgba(255,214,120,1)', 'rgba(255,214,120,0)'), color: '#ffd98a', blending: T.AdditiveBlending, depthWrite: false, transparent: false, toneMapped: false })
  const glow = new T.Sprite(glowMat)
  glow.renderOrder = -2
  glow.position.set(lensX - 1.5, LAMP.y, CAR.depth / 2 + 3)
  glow.scale.set(26, 26, 1)
  body.add(glow)
  const beamTex = cached('section:beam', () => {
    const c = canvas(256, 64),
      q = c.getContext('2d'),
      g = q.createLinearGradient(256, 0, 0, 0)
    g.addColorStop(0, 'rgba(255,240,190,0.9)')
    g.addColorStop(1, 'rgba(255,240,190,0)')
    q.fillStyle = g
    q.beginPath()
    q.moveTo(256, 28)
    q.lineTo(0, 0)
    q.lineTo(0, 64)
    q.lineTo(256, 36)
    q.closePath()
    q.fill()
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
  // The beam's apex sits on the lens; it is aimed a little down the track so it stays inside the tube.
  const beamPivot = new T.Group()
  beamPivot.position.set(lensX, LAMP.y, 0)
  beamPivot.rotation.z = 0.13
  body.add(beamPivot)
  const beam = mesh(beamPivot, new T.PlaneGeometry(150, 40), new T.MeshBasicMaterial({ map: beamTex, blending: T.AdditiveBlending, depthWrite: false, transparent: false, toneMapped: false, opacity: 1 }), -2)
  beam.position.set(-75, 0, 0)
  return { root, pivot, body, glow, beam, lens, glowMat, beamMat: beam.material, lamp: [lensX, LAMP.y] }
}

// ---------- props on the surface (diagram scale; small and not to scale) ----------
function props(parent, rand) {
  const g = new T.Group()
  parent.add(g)
  const box = new T.BoxGeometry(1, 1, 1),
    ballGeo = new T.SphereGeometry(1, 14, 10),
    trunkGeo = new T.CylinderGeometry(0.7, 1, 1, 8),
    coneGeo = new T.ConeGeometry(1, 1, 10),
    roofGeo = (() => {
      // A gable prism along x: unit width (x), unit depth (z), unit height (y).
      const s = new T.Shape([new T.Vector2(-0.5, 0), new T.Vector2(0.5, 0), new T.Vector2(0, 1)])
      const e = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
      e.translate(0, 0, -0.5)
      e.rotateY(PI / 2)
      return e
    })()
  const M = {
    leaf: [std('#4f9a42'), std('#5ea845'), std('#3f8a3c'), std('#6aae4a')],
    trunk: std('#7a5233'),
    // 1930s street: dark timber and cream plaster walls under grey tiled roofs; one or two plain concrete blocks.
    walls: [std('#7f5638'), std('#efe3cc'), std('#93653f'), std('#e6d6b8')],
    roof: [std('#596270'), std('#4e5866'), std('#66605a')],
    concrete: std('#e4d7bf'),
    glass: std('#3e5168'),
    dark: std('#5a4636'),
  }
  const base = (x, w) => {
    let lo = Infinity
    for (let k = -0.5; k <= 0.5; k += 0.125) lo = min(lo, surfaceYx(x + k * w))
    return lo
  }
  // Each prop hangs from an anchor group at its foot on the surface, so `enter` can keep it on the rising ground
  // and grow it upright (props are not squashed with the slab).
  const anchors = []
  let cur = null
  const begin = (x, y, z) => {
    cur = new T.Group()
    cur.position.set(x, y, z)
    cur.userData.y0 = y
    cur.userData.jit = (anchors.length * 0.618034) % 1
    g.add(cur)
    anchors.push(cur)
  }
  const put = (geo, m, x, y, z, sx, sy, sz) => {
    const o = new T.Mesh(geo, m)
    o.position.set(x - cur.position.x, y - cur.position.y, z - cur.position.z)
    o.scale.set(sx, sy, sz)
    o.userData.noAO = true
    cur.add(o)
    return o
  }
  function tree(x, z, h) {
    const y = base(x, 10) - 4,
      leaf = M.leaf[floor(rand() * M.leaf.length)]
    begin(x, y + 4, z)
    put(trunkGeo, M.trunk, x, y + h * 0.22, z, 3.2, h * 0.5, 3.2)
    if (rand() < 0.25) {
      put(coneGeo, leaf, x, y + h * 0.62, z, h * 0.3, h * 0.78, h * 0.3)
      return
    }
    const r = h * 0.3
    put(ballGeo, leaf, x, y + h * 0.66, z, r, r * 0.95, r)
    put(ballGeo, leaf, x - r * 0.62, y + h * 0.5, z + 2, r * 0.7, r * 0.66, r * 0.7)
    put(ballGeo, leaf, x + r * 0.6, y + h * 0.52, z - 2, r * 0.72, r * 0.68, r * 0.72)
  }
  function house(x, z, w, h, roofH, opt = {}) {
    const y = base(x, w) - 30,
      wall = opt.wall ?? M.walls[floor(rand() * M.walls.length)],
      roof = opt.roof ?? M.roof[floor(rand() * M.roof.length)],
      d = opt.depth ?? 34,
      top = y + 30 + h
    begin(x, y + 30, z)
    put(box, wall, x, (y + top) / 2, z, w, top - y, d)
    put(roofGeo, roof, x, top, z, w + 6, roofH, d + 6)
    // Two rows of small windows on the front, a shop front below.
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < max(1, floor(w / 16)); k++) {
        const n = max(1, floor(w / 16)),
          wx = x - w / 2 + (w / n) * (k + 0.5)
        put(box, r ? M.glass : M.dark, wx, top - h * (r ? 0.32 : 0.78), z + d / 2 + 0.3, w / n - 5, h * (r ? 0.22 : 0.3), 0.6)
      }
  }
  function block(x, z, w, h) {
    const y = base(x, w) - 30,
      top = y + 30 + h
    begin(x, y + 30, z)
    put(box, M.concrete, x, (y + top) / 2, z, w, top - y, 40)
    put(box, M.concrete, x, top + 3, z, w + 4, 6, 44)
    const floors = 3
    for (let f = 0; f < floors; f++)
      for (let k = 0; k < floor(w / 12); k++)
        put(box, M.glass, x - w / 2 + 6 + k * 12 + 1, top - 10 - f * (h / floors), z + 20.3, 7, h / floors - 9, 0.6)
  }
  // Plateau along Aoyama-dori, beyond the Omotesando end, the Miyamasu-zaka slope and the valley floor.
  const Z = () => -60 - rand() * 80
  for (let d = -1900; d < 830; d += 46 + rand() * 40) {
    if (d > -30 && d < 110) continue // keep the tape, dot and bracket clear
    tree(xOf(d), Z(), 58 + rand() * 36)
  }
  for (const [d, w, h] of [[-420, 50, 40], [-300, 44, 36], [-180, 56, 42], [190, 48, 38], [250, 40, 34], [318, 52, 40], [560, 46, 36], [640, 54, 40], [720, 42, 34]])
    house(xOf(d), -100 - rand() * 30, w, h, 18)
  block(xOf(430), -110, 66, 64)
  block(xOf(-620), -112, 70, 58)
  for (let d = 860; d < 975; d += 40 + rand() * 24) tree(xOf(d), Z(), 46 + rand() * 24)
  house(xOf(905), -118, 40, 32, 16)
  // Valley floor: the air under the viaduct stays clear (the wedge highlights it); houses and trees beyond the terminus.
  for (let d = 1345; d < 2400; d += 55 + rand() * 45) {
    if (rand() < 0.5) tree(xOf(d), Z(), 50 + rand() * 30)
    else house(xOf(d), -100 - rand() * 30, 40 + rand() * 18, 32 + rand() * 10, 16)
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = false
  })
  g.userData.anchors = anchors
  return g
}

// Strata boundaries (board units), gently undulating so no boundary reads as a ruled line beside the sea-level
// datum. clay, gravel and loam are cut by the surface; deep2 and deep3 lie in the static block under the datum.
// Exported for the wide map's earth-block face (map.js), which repeats the block under the datum at the 502/503 cut.
const wave = (base, a, l, ph) => (x) => base + a * sin(x / l + ph) + a * 0.45 * sin(x / (l * 0.37) + ph * 2.3)
export const STRATA = {
  clay: wave(190, 14, 230, 0.7),
  gravel: wave(424, 9, 300, 2.1),
  loam: wave(566, 7, 260, 4.2),
  deep2: wave(-330, 22, 260, 1.3),
  deep3: wave(-820, 30, 330, 3.1),
}
// The face's painted grain (512 px tile, laid on in world UVs at GRAIN_UV per board unit, repeated).
export const GRAIN_UV = 1 / 420
export function sectionGrain() {
  return cached('section:grain', () => {
    const c = canvas(512),
      q = c.getContext('2d'),
      r = seeded(77)
    for (let i = 0; i < 70; i++) {
      const x = r() * 512,
        y = r() * 512,
        rad = 30 + r() * 70,
        light = r() < 0.5
      for (const ox of [-512, 0, 512])
        for (const oy of [-512, 0, 512]) {
          const g = q.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
          g.addColorStop(0, light ? 'rgba(255,240,210,0.055)' : 'rgba(60,30,15,0.05)')
          g.addColorStop(1, 'rgba(0,0,0,0)')
          q.fillStyle = g
          q.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
        }
    }
    for (let i = 0; i < 900; i++) {
      q.fillStyle = r() < 0.5 ? 'rgba(70,40,20,0.16)' : 'rgba(255,235,200,0.18)'
      q.beginPath()
      q.arc(r() * 512, r() * 512, 0.8 + r() * 2.2, 0, 2 * PI)
      q.fill()
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  })
}

// ---------- the world ----------
// sectionWorld(opt) builds the board once and returns handles. Call sec.set(state) every frame with the whole
// state (omitted fields take their defaults, so seeking gives the same frame).
export function sectionWorld(opt = {}) {
  const set = realWorld({
    near: opt.near ?? 40,
    far: opt.far ?? 60000,
    fov: 20,
    post: { ao: 0, bloom: 0 },
    fog: { density: 0 },
    shadow: { cascades: 1, area: 200, center: [0, 300, 0] },
    ...opt.world,
  })
  set.sun.castShadow = false
  const rand = seeded(opt.seed ?? 2038)
  const X0 = -2700,
    X1 = 2700,
    DEPTH = 160,
    BOTTOM = -4200
  const root = new T.Group()
  root.name = 'section board'
  scene.add(root)
  // Below the datum: a static block; above it, the profile slab in a group that rises with `enter`.
  const lower = new T.Group(),
    up = new T.Group()
  root.add(lower, up)
  // Albedos for a face lit head-on by the sun (the render comes out about 1.3× brighter).
  const COLS = {
    grass: '#6fb43e',
    grassTop: '#79b947',
    topsoil: '#5e3a26',
    loam: '#ad4f2c',
    gravel: '#c49653',
    clay: '#94694a',
    sand: '#a8763f',
    deep1: '#a8763f',
    deep2: '#85593a',
    deep3: '#64442e',
    alluvium: '#7c5844',
    pocket: '#5a3a28',
    pocketShade: '#3f281c',
    concrete: '#cfc7b8',
    tubeInside: '#323a4d',
  }
  // Upper slab: the profile extruded back from the front face.
  // Samples every 4 units plus the key points, so the drawn surface passes exactly through the tape tops and dots.
  const KEY_D = [D_OMOTESANDO, D_SHIBUYA, D_TERMINUS, BRACKET_D, TUBE_END_D, PORTAL_D]
  const xs = []
  for (let x = X0; x <= X1; x += 4) xs.push(x)
  for (const d of KEY_D) if (!xs.includes(xOf(d))) xs.push(xOf(d))
  xs.sort((a, b) => a - b)
  const shape = new T.Shape()
  shape.moveTo(X0, 0)
  for (const x of xs) shape.lineTo(x, surfaceYx(x))
  shape.lineTo(X1, 0)
  shape.closePath()
  const slabGeo = new T.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false, curveSegments: 1 })
  slabGeo.translate(0, 0, -DEPTH)
  const grassTex = cached('section:grass', () => {
    const c = canvas(256),
      q = c.getContext('2d'),
      r = seeded(7)
    q.fillStyle = COLS.grassTop
    q.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 700; i++) {
      q.fillStyle = r() < 0.5 ? 'rgba(60,120,40,0.35)' : 'rgba(190,230,120,0.35)'
      q.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3)
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  })
  const gt = grassTex.clone()
  gt.repeat.set(1 / 60, 1 / 60)
  gt.needsUpdate = true
  const [slabFace, slabTop] = splitGroups(slabGeo)
  const slab = mesh(up, slabFace, flat(COLS.sand))
  slab.name = 'section slab'
  mesh(up, slabTop, std('#ffffff', { map: gt })).name = 'section slab top'
  // Lower block.
  const lowGeo = new T.BoxGeometry(X1 - X0, -BOTTOM, DEPTH)
  lowGeo.translate(0, BOTTOM / 2, -DEPTH / 2)
  mesh(lower, lowGeo, flat(COLS.deep1))
  // Horizontal strata, cut by the surface: the valley is cut down through them (boundaries: STRATA, module scope).
  const B = STRATA
  // A horizontal-ish stratum from y0(x) up to y1(x), cut by the surface.
  function band(parent, y0, y1, color, z) {
    const segs = []
    let cur = null
    const top = (x) => min(surfaceYx(x), y1(x))
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i]
      if (top(x) > y0(x) + 0.5) {
        if (!cur) {
          cur = []
          if (i > 0) {
            const xp = xs[i - 1],
              gp = top(xp) - y0(xp),
              g = top(x) - y0(x),
              t = -gp / (g - gp),
              xc = xp + (x - xp) * t
            cur.push([xc, y0(xc), xc])
          }
        }
        cur.push([x, top(x), x])
      } else if (cur) {
        const xp = xs[i - 1],
          gp = top(xp) - y0(xp),
          g = top(x) - y0(x),
          t = gp / (gp - g),
          xc = xp + (x - xp) * t
        cur.push([xc, y0(xc), xc])
        segs.push(cur)
        cur = null
      }
    }
    if (cur) segs.push(cur)
    for (const edge of segs) {
      const pts = edge.map(([x, y]) => [x, y])
      for (let k = edge.length - 1; k >= 0; k--) {
        const x = edge[k][2]
        if (k === edge.length - 1 && abs(edge[k][1] - y0(x)) < 1e-6) continue
        if (k === 0 && abs(edge[k][1] - y0(x)) < 1e-6) continue
        pts.push([x, y0(x)])
      }
      mesh(parent, polyGeo(pts, z), flat(color))
    }
  }
  band(up, B.clay, B.gravel, COLS.clay, 0.4)
  band(up, B.gravel, B.loam, COLS.gravel, 0.4)
  band(up, B.loam, () => 99999, COLS.loam, 0.4)
  // Valley alluvium: a soft lens under the valley floor.
  const thick = (x) => {
    const d = dOf(x)
    return 70 * ss((d - 1075) / 110) * (1 - ss((d - 1560) / 260))
  }
  mesh(up, stripGeo(xOf(1060), xOf(1900), (x) => surfaceYx(x) - 20, (x) => surfaceYx(x) - 20 - thick(x), 0.8), flat(COLS.alluvium))
  // Grass lip and a thin dark topsoil line along the face's top edge.
  mesh(up, stripGeo(X0, X1, (x) => surfaceYx(x) - 9, (x) => surfaceYx(x) - 21, 1.2), flat(COLS.topsoil))
  mesh(up, stripGeo(X0, X1, (x) => surfaceYx(x) + 0.2, (x) => surfaceYx(x) - 9, 1.3), flat(COLS.grass))
  // Pebbles in the gravel band.
  {
    const n = 220,
      circle = new T.CircleGeometry(1, 10),
      inst = new T.InstancedMesh(circle, flat('#ffffff'), n),
      o = new T.Object3D(),
      c = new T.Color()
    let k = 0
    for (let tries = 0; tries < 4000 && k < n; tries++) {
      const x = X0 + rand() * (X1 - X0),
        y = 430 + rand() * 130,
        r = 3 + rand() * 5
      if (y - r < B.gravel(x) || y + r > min(B.loam(x), surfaceYx(x) - 24)) continue
      o.position.set(x, y, 0.8)
      o.scale.set(r * 1.3, r, 1)
      o.rotation.z = rand() * PI
      o.updateMatrix()
      inst.setMatrixAt(k, o.matrix)
      inst.setColorAt(k, c.set(rand() < 0.5 ? '#c9a46e' : '#f1dcae').convertSRGBToLinear())
      k++
    }
    inst.count = k
    inst.userData.noAO = true
    up.add(inst)
  }
  const propsGroup = props(root, rand)
  // Lower strata (static under `enter`; the top band continues the colour across the datum).
  mesh(lower, stripGeo(X0, X1, B.deep2, B.deep3, 0.4), flat(COLS.deep2))
  mesh(lower, stripGeo(X0, X1, B.deep3, () => BOTTOM + 10, 0.4), flat(COLS.deep3))
  // Painted grain over the whole face: soft light and dark blotches and specks (hidden inside the cut-away).
  const grainTex = sectionGrain()
  const grainMat = new T.MeshBasicMaterial({ map: grainTex, transparent: true, depthWrite: false, toneMapped: false })
  const worldUV = (g, k = GRAIN_UV) => {
    const p = g.attributes.position,
      uv = []
    for (let i = 0; i < p.count; i++) uv.push(p.getX(i) * k, p.getY(i) * k)
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.userData.uvK = k
    return g
  }
  mesh(up, worldUV(stripGeo(X0, X1, (x) => surfaceYx(x) - 9, () => 0, 1.4)), grainMat)
  mesh(lower, worldUV(stripGeo(X0, X1, () => 0, () => BOTTOM + 10, 1.4)), grainMat)
  // `enterLower` reveals the soil downward from the datum without squashing the strata: every vertex of the lower
  // block below the reveal depth is lifted to it (the strata keep their places; the soil's bottom edge moves down).
  const lowerGeos = []
  lower.traverse((o) => {
    if (o.isMesh) lowerGeos.push({ g: o.geometry, y0: Float32Array.from(o.geometry.attributes.position.array) })
  })
  let lowerDepth = -1
  function revealLower(k) {
    const D = k >= 1 ? -BOTTOM + 1 : -BOTTOM * k * k
    if (D === lowerDepth) return
    lowerDepth = D
    for (const { g, y0 } of lowerGeos) {
      const a = g.attributes.position.array
      for (let i = 1; i < a.length; i += 3) a[i] = max(y0[i], -D)
      g.attributes.position.needsUpdate = true
      // World-space UVs (the painted grain) follow the moved vertices, so the grain is never stretched.
      if (g.userData.uvK) {
        const uv = g.attributes.uv.array
        for (let i = 0, j = 1; j < a.length; i += 2, j += 3) uv[i + 1] = a[j] * g.userData.uvK
        g.attributes.uv.needsUpdate = true
      }
    }
  }

  // ---------- sea-level datum ----------
  const datum = inkLine(root, [[X0, 0, 4], [X1, 0, 4]], { width: 2.8, dashed: true, dash: 24, gap: 15 })
  datum.name = 'sea level datum'

  // ---------- the tunnel: cut-away pocket, tube and the hidden-until-revealed interior ----------
  const pocketTop = (x) => min(trackY(dOf(x)) + TUBE.above, surfaceYx(x) - 4)
  const pocketBottom = (x) => trackY(dOf(x)) - TUBE.below
  const xpR = xOf(POCKET_START_D),
    xpL = xOf(POCKET_END_D)
  const pocket = new T.Group()
  up.add(pocket)
  const tubeMid = trackY(400) + TUBE.inside / 2
  pocket.position.y = tubeMid
  const inner = new T.Group()
  inner.position.y = -tubeMid
  pocket.add(inner)
  // The mask: a depth-only cut-out in front of the face, drawn after the interior and before the face, so the face
  // and its strata are not drawn inside it. Scaling it from the tube's centre line opens the cut.
  const pocketPts = []
  for (let x = xpL; x <= xpR - 14; x += 4) pocketPts.push([x, pocketTop(x)])
  // Rounded east end.
  const ytR = pocketTop(xpR - 14),
    ybR = pocketBottom(xpR - 14)
  for (let a = PI / 2; a >= -PI / 2; a -= PI / 12) pocketPts.push([xpR - 14 + 14 * cos(a), (ytR + ybR) / 2 + ((ytR - ybR) / 2) * sin(a)])
  for (let x = xpR - 14; x >= xpL; x -= 4) pocketPts.push([x, pocketBottom(x)])
  const maskMat = new T.MeshBasicMaterial({ colorWrite: false })
  const mask = mesh(inner, polyGeo(pocketPts, 2.5), maskMat, -1)
  mask.name = 'tunnel cut-away mask'
  // Interior (drawn first): the pocket's back wall with a shaded upper lip, the tube and its inked outline.
  mesh(inner, polyGeo(pocketPts, -16), flat(COLS.pocket), -2)
  mesh(inner, stripGeo(xpL, xpR - 14, (x) => pocketTop(x), (x) => pocketTop(x) - 9, -15.8), flat(COLS.pocketShade), -2)
  const tL = xOf(TUBE_END_D),
    tR = xpR + 2
  const ty = (x) => trackY(dOf(x))
  mesh(inner, stripGeo(tL, tR, (x) => ty(x), (x) => ty(x) - TUBE.invert, -15.5), flat(COLS.concrete), -2)
  mesh(inner, stripGeo(tL, tR, (x) => ty(x) + TUBE.inside, (x) => ty(x), -15.5), flat(COLS.tubeInside, { roughness: 1 }), -2)
  mesh(inner, stripGeo(tL, tR, (x) => ty(x) + TUBE.crown, (x) => ty(x) + TUBE.inside, -15.5), flat(COLS.concrete), -2)
  const along = (off, z, a = tL, b = tR) => {
    const pts = []
    for (let x = a; x <= b; x += 8) pts.push([x, ty(x) + off, z])
    pts.push([b, ty(b) + off, z])
    return pts
  }
  inkLine(inner, along(-TUBE.invert, -15), { width: 2.4, order: -2 })
  inkLine(inner, along(TUBE.crown, -15), { width: 2.4, order: -2 })
  inkLine(inner, along(0, -15), { width: 1.4, order: -2, color: '#5d6478' })
  inkLine(inner, along(TUBE.inside, -15), { width: 1.4, order: -2, color: '#5d6478' })
  for (let x = tL + 40; x < tR; x += 48)
    inkLine(inner, [[x, ty(x) + 2, -15.2], [x, ty(x) + TUBE.inside - 2, -15.2]], { width: 1, order: -2, color: '#566079' })
  // The cut edge, inked like the rest of the diagram, in a dark earth tone.
  // Open at the west end: the portal's headwall closes it above the mouth, and the mouth itself stays open.
  const edge = inkLine(inner, pocketPts.map(([x, y]) => [x, y, 3]), { width: 2, color: '#4a2f22' })

  // ---------- the box portal (headwall, small road deck and railing) where the tube ends ----------
  // Seen in section along the line: the flat-topped headwall is a concrete lintel over the open mouth, carrying a
  // small road deck with a railing; a footing closes the mouth below the track. The mouth itself stays open: the
  // car (z = CAR.z) runs under the lintel, never behind a post.
  const hx = tL,
    ym = ty(hx),
    mTop = ym + TUBE.inside,
    hTop = max(surfaceYx(hx) + 4, mTop + 14),
    hBot = ym - TUBE.invert - 6,
    HW = { w: hx - 10, e: hx + 4 },
    DECK = { w: hx - 17, e: hx + 26, y0: hTop, y1: hTop + 6 },
    RAIL_TOP = hTop + 18
  const portal = new T.Group()
  up.add(portal)
  const concrete = flat(COLS.concrete)
  mesh(portal, polyGeo([[HW.w, mTop], [HW.e, mTop], [HW.e, hTop], [HW.w, hTop]], 4.5), concrete).name = 'portal headwall'
  mesh(portal, polyGeo([[HW.w, hBot], [HW.e, hBot], [HW.e, ym - 1], [HW.w, ym - 1]], 4.5), concrete).name = 'portal footing'
  mesh(portal, polyGeo([[DECK.w, DECK.y0], [DECK.e, DECK.y0], [DECK.e, DECK.y1], [DECK.w, DECK.y1]], 4.6), flat('#bdb5a6')).name = 'portal road deck'
  const P4 = (pts) => pts.map(([x, y]) => [x, y, 4.8])
  inkLine(portal, P4([[HW.e, hTop], [HW.e, mTop], [HW.w, mTop], [HW.w, hTop], [DECK.w, hTop], [DECK.w, DECK.y1], [DECK.e, DECK.y1], [DECK.e, hTop], [HW.e, hTop]]), { width: 2 })
  inkLine(portal, P4([[HW.e, ym - 1], [HW.e, hBot], [HW.w, hBot], [HW.w, ym - 1]]), { width: 2 })
  inkLine(portal, P4([[DECK.w + 2, DECK.y1], [DECK.w + 2, RAIL_TOP], [DECK.e - 2, RAIL_TOP], [DECK.e - 2, DECK.y1]]), { width: 1.6 })
  for (const k of [0.25, 0.5, 0.75]) {
    const x = DECK.w + 2 + (DECK.e - DECK.w - 4) * k
    inkLine(portal, P4([[x, DECK.y1], [x, RAIL_TOP]]), { width: 1.2 })
  }
  // The open mouth: a depth-only cut-out through the face (always open, whatever tunnelReveal is), with the dark
  // tube interior a few metres deep behind it, so the mouth reads in the wide shot and the car can come out of it.
  const xMouthW = HW.w,
    xMouthE = hx + 26
  const mouthMask = mesh(up, polyGeo([[xMouthW, ym + 0.5], [xMouthE, ym + 0.5], [xMouthE, mTop], [xMouthW, mTop]], 2.6), maskMat, -1)
  mouthMask.name = 'portal mouth mask'
  const recessTex = cached('section:recess', () => {
    const c = canvas(64, 8),
      q = c.getContext('2d'),
      g = q.createLinearGradient(0, 0, 64, 0)
    g.addColorStop(0, '#3f4760')
    g.addColorStop(0.35, '#2e3447')
    g.addColorStop(1, '#242a3a')
    q.fillStyle = g
    q.fillRect(0, 0, 64, 8)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
  const recessGeo = polyGeo([[HW.w, ym], [xMouthE + 4, ym], [xMouthE + 4, mTop], [HW.w, mTop]], -17)
  {
    const p = recessGeo.attributes.position,
      uv = []
    for (let i = 0; i < p.count; i++) uv.push((p.getX(i) - HW.w) / (xMouthE + 4 - HW.w), 0.5)
    recessGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  }
  mesh(up, recessGeo, new T.MeshBasicMaterial({ map: recessTex, toneMapped: false }), -2).name = 'portal mouth recess'

  // ---------- the schematic track ----------
  // In the cover it is drawn on the face (z +4, visible before the cut-away opens); in the open air it runs in the
  // car's plane with its few supports. Drawn from the Omotesando end, so `track` 0..1 grows it toward Shibuya.
  const trackPts = []
  const zAt = (d) => {
    const k = ss((d - (PORTAL_D - 6)) / 30)
    return 4 + (CAR.z - 4) * k
  }
  // It starts well east of Omotesando (the line carries on beyond the station), so its end never shows in a framing
  // near the plateau; `track` grows it from the Omotesando station point (d = 0) toward Shibuya.
  for (let d = -900; d < D_TERMINUS; d += 6) trackPts.push([xOf(d), trackY(d), zAt(d)])
  trackPts.push([xOf(D_TERMINUS), trackY(D_TERMINUS), zAt(D_TERMINUS)])
  const track = inkLine(up, trackPts, { width: 3.6 })
  track.name = 'schematic track'
  const trackEast = 900 / 6,
    trackSegs = trackPts.length - 1 - trackEast
  // End stop at the Shibuya end.
  const ex = xOf(D_TERMINUS),
    ey = trackY(D_TERMINUS)
  const endStop = inkLine(up, [[ex, ey - 1, CAR.z], [ex, ey + 12, CAR.z]], { width: 3.6 })
  // Supports: simple steel bents from the track down to the ground.
  const supports = []
  for (const d of SUPPORT_D) {
    const x = xOf(d),
      y0 = trackY(d) - 1,
      y1 = surfaceY(d) - 3
    const s = new T.Group()
    up.add(s)
    inkLine(s, [[x, y0, CAR.z], [x, y1, CAR.z]], { width: 2.6 })
    inkLine(s, [[x - 9, y0, CAR.z], [x + 9, y0, CAR.z]], { width: 2.6 })
    inkLine(s, [[x - 6, y1 + 3, CAR.z], [x + 6, y1 + 3, CAR.z]], { width: 2.2 })
    s.userData.d = d
    supports.push(s)
  }

  // ---------- the wedge between the track and the falling ground ----------
  const wx0 = xOf(PORTAL_D),
    wx1 = xOf(D_TERMINUS)
  const wedgeGeo = stripGeo(wx0, wx1, (x) => trackY(dOf(x)) - 2.5, (x) => min(trackY(dOf(x)) - 2.5, surfaceYx(x) - 2), -16, 2)
  const hatch = cached('section:hatch', () => {
    const c = canvas(64, 64),
      q = c.getContext('2d')
    q.fillStyle = 'rgba(255,226,170,0.78)'
    q.fillRect(0, 0, 64, 64)
    q.strokeStyle = 'rgba(255,128,32,0.95)'
    q.lineWidth = 9
    for (const o of [-64, 0, 64]) {
      q.beginPath()
      q.moveTo(o, 64)
      q.lineTo(o + 64, 0)
      q.stroke()
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  })
  {
    // World-space UVs for the hatching: one stripe tile per 26 board units.
    const p = wedgeGeo.attributes.position,
      uv = []
    for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 26, p.getY(i) / 26)
    wedgeGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  }
  const wedgeMat = new T.MeshBasicMaterial({ map: hatch, transparent: true, opacity: 1, depthWrite: false, side: T.DoubleSide, toneMapped: false })
  const wedge = mesh(up, wedgeGeo, wedgeMat)
  wedge.name = 'falls-away wedge'
  const wedgeEdgePts = []
  for (let x = wx0; x >= wx1; x -= 4) wedgeEdgePts.push([x, surfaceYx(x) + 1, -15])
  const wedgeEdge = inkLine(up, wedgeEdgePts, { width: 3.2, color: '#ff7a1a', opacity: 1 })
  wedgeEdge.material.transparent = true

  // ---------- measuring tapes ----------
  const tapeTex = cached('section:tape', () => {
    // 100 board units (5 m on the board's vertical scale) per tile; ticks every metre, a long tick every 5 m.
    const c = canvas(64, 500),
      q = c.getContext('2d')
    q.fillStyle = '#ffd23f'
    q.fillRect(0, 0, 64, 500)
    q.fillStyle = '#e0a91a'
    q.fillRect(0, 0, 5, 500)
    q.fillRect(59, 0, 5, 500)
    q.fillStyle = INK
    for (let m = 0; m < 5; m++) {
      const y = 500 - m * 100
      q.fillRect(5, y - 4, m === 0 ? 46 : 24, 8)
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 8
    return t
  })
  function tape(d) {
    const x = xOf(d),
      top = surfaceY(d),
      g = new T.Group()
    up.add(g)
    const tex = tapeTex.clone()
    tex.needsUpdate = true
    const strip = mesh(g, new T.PlaneGeometry(11, 1), std('#ffffff', { map: tex, roughness: 0.6 }))
    // The case sits on the surface, the bob's tip is the tape's zero end.
    const caseMat = flat('#f2b632', { roughness: 0.5 }),
      caseO = mesh(g, new T.BoxGeometry(22, 16, 8), caseMat)
    caseO.position.set(x, top + 8, 7)
    const hub = mesh(g, new T.CylinderGeometry(5, 5, 9, 16), flat('#3a3d44'))
    hub.rotation.x = PI / 2
    hub.position.set(x, top + 8, 7.4)
    const bob = new T.Group()
    g.add(bob)
    const metal = flat('#3c4048', { roughness: 0.35, metalness: 0.4 })
    const cone = mesh(bob, new T.ConeGeometry(6, 16, 16), metal)
    cone.rotation.x = PI
    cone.position.set(0, 8, 0)
    const cap = mesh(bob, new T.SphereGeometry(6, 16, 10), metal)
    cap.scale.set(1, 0.55, 1)
    cap.position.set(0, 16, 0)
    const hook = mesh(bob, new T.CylinderGeometry(1, 1, 6, 8), metal)
    hook.position.set(0, 21, 0)
    function setDrop(k, alpha = 1) {
      const L = max(0.01, clamp(k) * top),
        show = k > 0 && alpha > 0
      g.visible = show
      strip.material.opacity = caseMat.opacity = alpha
      strip.material.transparent = caseMat.transparent = alpha < 1
      strip.scale.set(1, L, 1)
      strip.position.set(x, top - L / 2, 6)
      tex.repeat.set(1, L / 100)
      tex.offset.set(0, 0)
      bob.position.set(x, top - L, 6.5)
    }
    setDrop(0)
    return { setDrop, x, top, bottom: 0, group: g }
  }
  const tapeA = tape(D_OMOTESANDO),
    tapeB = tape(D_SHIBUYA)

  // ---------- the bracket 'about 8 m down' ----------
  const bx = xOf(BRACKET_D),
    bTop = surfaceY(BRACKET_D),
    bBot = trackY(BRACKET_D)
  const bracket = new T.Group()
  up.add(bracket)
  const bCase = inkLine(bracket, [[bx, bTop, 6.4], [bx, bBot, 6.4]], { width: 7, color: '#fff8e8' })
  const bLine = inkLine(bracket, [[bx, bTop, 6.5], [bx, bBot, 6.5]], { width: 3 })
  const bTick0 = inkLine(bracket, [[bx - 11, bTop, 6.5], [bx + 11, bTop, 6.5]], { width: 3 })
  const bTick1 = inkLine(bracket, [[bx - 11, bBot, 6.5], [bx + 11, bBot, 6.5]], { width: 3 })
  const arrow = (y, dir) => inkLine(bracket, [[bx - 6, y + dir * 9, 6.6], [bx, y + dir * 1.5, 6.6], [bx + 6, y + dir * 9, 6.6]], { width: 3 })
  const bHead0 = arrow(bTop, -1),
    bHead1 = arrow(bBot, 1)

  // ---------- car ----------
  const car = buildCar(up)

  // ---------- puff of air at the portal ----------
  // Cartoon puff balls (white with a cool shaded underside and a crisp edge) that burst out of the mouth's west
  // face, mostly ahead of and below the car, behind it in depth (z between the car and the wedge).
  const puffTex = cached('section:puff', () => {
    const c = canvas(128),
      q = c.getContext('2d'),
      g = q.createRadialGradient(54, 50, 6, 64, 64, 60)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.62, '#f7f8ff')
    g.addColorStop(0.93, '#d5dbef')
    g.addColorStop(1, 'rgba(213,219,239,0)')
    q.fillStyle = g
    q.beginPath()
    q.arc(64, 64, 60, 0, 2 * PI)
    q.fill()
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
  const puffs = []
  const puffMat = new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })
  // A ring of puffs around the mouth's west face: from the top corner up and out, from the bottom corner down into
  // the cut, and two straight out behind the car. They stay near the mouth (a 'poof'), so they never read as smoke
  // trailing from the car. [origin: 0 top, 1 middle, 2 bottom; angle in degrees from +x; travel; size]
  const PUFF = [[0, 100, 30, 16], [0, 124, 40, 22], [0, 150, 44, 20], [0, 172, 36, 15], [1, 178, 46, 18], [1, 186, 34, 14], [2, 192, 38, 16], [2, 218, 42, 20], [2, 244, 30, 14]]
  const PUFF_O = [mTop - 6, ym + 30, ym + 6]
  PUFF.forEach(([o, deg, dist, size], i) => {
    const s = new T.Sprite(puffMat.clone())
    s.position.set(HW.w - 2, PUFF_O[o], -15)
    up.add(s)
    puffs.push({ s, oy: PUFF_O[o], a: (deg * PI) / 180, dist, size, lag: ((i * 5) % 3) * 0.05 })
  })

  // ---------- painted sky backdrop (a flat gradient card far behind the board: no horizon kink) ----------
  const skyTex = cached('section:sky', () => {
    const c = canvas(8, 512),
      q = c.getContext('2d'),
      g = q.createLinearGradient(0, 512, 0, 0)
    // v = 0 at y = -8000, v = 1 at y = 6000 (board units). It reaches far below the datum, so a shot that grows the
    // soil (enterLower < 1) shows painted sky under the line, never the world's edge.
    const at = (y) => (y + 8000) / 14000
    g.addColorStop(0, '#d9def2')
    g.addColorStop(at(300), '#d3daf1')
    g.addColorStop(at(900), '#aebde9')
    g.addColorStop(at(2000), '#7f96d8')
    g.addColorStop(at(3400), '#6179c9')
    g.addColorStop(1, '#5470c2')
    q.fillStyle = g
    q.fillRect(0, 0, 8, 512)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
  const sky = mesh(root, new T.PlaneGeometry(24000, 14000), new T.MeshBasicMaterial({ map: skyTex, fog: false, toneMapped: false }), -4)
  sky.position.set(0, -1000, -3200)
  sky.name = 'section sky card'
  // ---------- painted clouds on the backdrop ----------
  const cloudTex = cached('section:cloud', () => {
    const c = canvas(512, 256),
      q = c.getContext('2d'),
      r = seeded(41)
    const g = q.createLinearGradient(0, 40, 0, 230)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, '#dfe4f6')
    q.fillStyle = g
    const blobs = [[256, 150, 80], [180, 165, 60], [330, 160, 64], [120, 185, 42], [400, 182, 44], [220, 120, 58], [300, 118, 50]]
    for (const [x, y, rr] of blobs) {
      q.beginPath()
      q.arc(x + (r() - 0.5) * 6, y, rr, 0, 2 * PI)
      q.fill()
    }
    q.fillRect(110, 175, 300, 50)
    q.globalCompositeOperation = 'destination-out'
    q.fillRect(0, 222, 512, 40)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
  const cloudMat = new T.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false })
  for (const [x, y, w] of [[-1250, 1350, 560], [-520, 1620, 420], [260, 1420, 500], [980, 1660, 460], [1500, 1300, 520], [-1900, 1520, 480], [-80, 1980, 380], [700, 2100, 420]]) {
    const o = mesh(root, new T.PlaneGeometry(w, w / 2), cloudMat)
    o.position.set(x, y, -2200)
    o.renderOrder = -5
  }

  // ---------- state ----------
  const S = { enter: 1 }
  const DEF = {
    enter: 1,
    enterLower: 1,
    track: 1,
    tunnelReveal: 0,
    wedge: 0,
    tapeA: 0,
    tapeB: 0,
    tapeAlpha: 1,
    bracket: 0,
    supports: 1,
    car: null,
    puff: 0,
    dotA: 0,
    dotB: 0,
    litA: 0,
    litB: 0,
    datum: 1,
  }
  let state = { ...DEF }
  function apply(st = {}) {
    state = { ...DEF, ...st }
    const e = clamp(state.enter)
    S.enter = e
    up.scale.y = max(0.001, e)
    up.visible = e > 0.001
    // Props ride the rising ground and grow upright over the last part of the rise (staggered a little).
    for (const a of propsGroup.userData.anchors) {
      const k = ss((e - 0.6 - 0.12 * a.userData.jit) / 0.28)
      a.position.y = a.userData.y0 * e
      a.scale.setScalar(max(0.001, k))
      a.visible = k > 0.001
    }
    const el = clamp(state.enterLower)
    revealLower(el)
    lower.visible = el > 0
    datum.visible = state.datum > 0
    datum.material.opacity = clamp(state.datum)
    datum.material.transparent = state.datum < 1
    // Track growth from the Omotesando end.
    const tk = clamp(state.track)
    track.geometry.instanceCount = trackEast + max(0, round(tk * trackSegs))
    track.visible = tk > 0
    endStop.visible = tk >= 1
    for (const s of supports) s.visible = tk >= 1 ? state.supports > 0 : false
    // Tunnel cut-away.
    const r = ss(state.tunnelReveal)
    pocket.scale.y = max(0.0001, r)
    pocket.visible = r > 0
    // Wedge opens from the portal toward Shibuya.
    const w = clamp(state.wedge)
    wedge.visible = wedgeEdge.visible = w > 0
    const segs = wedgeGeo.userData.segments
    wedgeGeo.setDrawRange(0, round(ss(w) * segs) * 6)
    wedgeMat.opacity = min(1, w * 3)
    wedgeEdge.geometry.instanceCount = round(ss(w) * (wedgeEdgePts.length - 1))
    wedgeEdge.material.opacity = min(1, w * 3)
    // Tapes and bracket.
    tapeA.setDrop(state.tapeA, state.tapeAlpha)
    tapeB.setDrop(state.tapeB, state.tapeAlpha)
    const b = clamp(state.bracket)
    bracket.visible = b > 0
    const yb = bTop + (bBot - bTop) * ss(b)
    for (const l of [bCase, bLine]) l.geometry.setPositions([bx, bTop, l === bCase ? 6.4 : 6.5, bx, yb, l === bCase ? 6.4 : 6.5])
    bTick1.visible = bHead1.visible = b >= 0.999
    // Car.
    const cs = state.car
    car.root.visible = !!cs && cs.visible !== false
    if (car.root.visible) {
      const d = cs.d ?? 0,
        sc = cs.scale ?? 1,
        yF = trackY(d),
        yR = trackY(d - CAR.length * sc)
      car.root.position.set(xOf(d), yF, cs.z ?? CAR.z)
      car.root.scale.setScalar(sc)
      car.pivot.rotation.z = atan2(yR - yF, CAR.length * sc) + (cs.rock ?? 0)
      const light = clamp(cs.light ?? 1),
        tunnel = clamp((TUBE_END_D - d) / 24)
      car.glowMat.opacity = light * (0.55 + 0.45 * tunnel)
      car.glow.scale.setScalar(9 + 17 * tunnel)
      car.glow.visible = light > 0
      car.beamMat.opacity = light * tunnel * 0.8
      car.beam.visible = light * tunnel > 0
      car.lens.material.color.set(light > 0 ? '#ffe9a0' : '#9a9584')
    }
    // Puff of air out of the portal.
    const p = clamp(state.puff)
    puffs.forEach(({ s, oy, a, dist, size, lag }) => {
      const q = clamp((p - lag) / (1 - lag))
      s.visible = q > 0 && q < 1
      const k = 1 - (1 - q) * (1 - q) * (1 - q)
      // Out of the mouth's west face, slowing as it goes, swelling a little, then gone.
      s.position.set(HW.w - 2 + cos(a) * dist * k, oy + sin(a) * dist * k, -15)
      s.scale.setScalar(size * (0.45 + 0.75 * k))
      s.material.opacity = 0.95 * (1 - ss((q - 0.35) / 0.6)) * min(1, q * 10)
    })
  }
  apply({})

  // ---------- points (world) ----------
  const E = () => S.enter
  const surfacePoint = (d, z = -10) => [xOf(d), surfaceY(d) * E(), z]
  const trackPoint = (d, z) => [xOf(d), trackY(d) * E(), z ?? (d < PORTAL_D ? 4 : CAR.z)]
  const carPoint = (part = 'centre') => {
    const cs = state.car ?? { d: 0 },
      sc = cs.scale ?? 1,
      d = cs.d ?? 0,
      o = part === 'nose' ? [0, 26] : part === 'lamp' ? car.lamp : part === 'roof' ? [55, 48] : [55, 26],
      v = new T.Vector3(o[0], o[1], 0)
    root.updateMatrixWorld(true)
    car.body.localToWorld(v)
    return v.toArray()
  }
  const P = {
    dotA: () => surfacePoint(D_OMOTESANDO, 6),
    dotB: () => surfacePoint(D_SHIBUYA, 6),
    tapeATop: () => [tapeA.x, tapeA.top * E(), 6],
    tapeABottom: () => [tapeA.x, 0, 6],
    tapeBTop: () => [tapeB.x, tapeB.top * E(), 6],
    tapeBBottom: () => [tapeB.x, 0, 6],
    bracketTop: () => [bx, bTop * E(), 6.5],
    bracketBottom: () => [bx, bBot * E(), 6.5],
    bracketMid: () => [bx, ((bTop + bBot) / 2) * E(), 6.5],
    portal: () => [(DECK.w + DECK.e) / 2, RAIL_TOP * E(), 4.8],
    tunnelEnds: () => [xOf(PORTAL_D), trackY(PORTAL_D) * E(), 4],
    slopeTop: () => surfacePoint(840),
    slopeFoot: () => surfacePoint(1100),
    seaLevel: (x = -560) => [x, 0, 4],
  }
  const at = (p) => {
    const [x, y, z] = screen(...p)
    return { x, y, z }
  }

  // ---------- 2D tags (crisp, drawn over the frame in the 540 × 960 virtual space) ----------
  const TAGS = {
    // Anchored on the datum at a fixed screen x (default 92 of 540, clear of the Shibuya tape in the wide framing),
    // so it sits on its line in any framing; o.sx moves it along the line, o.at pins it to a world point instead.
    'sea level': { lines: ['sea level'], datum: true, sx: 92, dy: -15, size: 15 },
    'vertical scale exaggerated ×20': { lines: ['vertical scale exaggerated ×20'], screen: [270, 126], size: 15 },
    'profile shape: GSI elevation data': { lines: ['profile shape: GSI elevation data'], screen: [270, 150], size: 13, fill: '#fff3d6' },
    'track: schematic': { lines: ['track: schematic'], at: () => trackPoint(560), dy: -17, size: 14 },
    'Ground level at Omotesando station: 32.3 m above sea level · Norimono News': {
      lines: ['Ground level at Omotesando station:', '32.3 m above sea level · Norimono News'],
      at: P.dotA,
      // A fixed screen offset up and to the left of the dot, so the leader runs on a slant (never reads as the tape
      // carrying on above the surface) and the label keeps its size and distance at any zoom.
      dx: -200,
      dy: -112,
      size: 15,
      leader: true,
    },
    'Ground level at Shibuya station: 14.7 m': {
      lines: ['Ground level at Shibuya station: 14.7 m'],
      at: P.dotB,
      // Up and to the right of the dot, high enough to clear the hill crest in the wide framing and below the
      // Omotesando label.
      dx: 170,
      dy: -190,
      size: 15,
      leader: true,
    },
    'tunnel: about 8 m down': { lines: ['tunnel: about 8 m down'], at: P.bracketMid, dx: -92, dy: -10, size: 15 },
    'tunnel ends': { lines: ['tunnel ends'], at: P.portal, dx: -40, dy: -46, size: 15, leader: true },
  }
  const SAFE = { left: 12, right: 528, top: 56, bottom: 600 }
  function placeTag(c, spec, o) {
    const size = o.size ?? spec.size ?? 15,
      lines = o.lines ?? spec.lines
    c.save()
    c.font = '900 ' + size + 'px "Nunito Sans"'
    const wTxt = max(...lines.map((t) => c.measureText(t).width)) + 6
    c.restore()
    const lh = size * 1.2,
      H = lh * lines.length
    let ax, ay
    if (o.screen ?? spec.screen) [ax, ay] = o.screen ?? spec.screen
    else if (spec.datum && !o.at) {
      // The datum (y = 0) under screen x `sx`: interpolate between two projected points on the line.
      const q0 = at([-1000, 0, 4]),
        q1 = at([1000, 0, 4]),
        sx = o.sx ?? spec.sx,
        k = (sx - q0.x) / (q1.x - q0.x || 1)
      ax = sx
      ay = q0.y + (q1.y - q0.y) * k
    } else {
      const q = at(o.at ? (typeof o.at === 'function' ? o.at() : o.at) : spec.at())
      ax = q.x
      ay = q.y
    }
    const anchored = !(o.screen ?? spec.screen)
    let x = ax + (o.dx ?? spec.dx ?? 0),
      y = ay + (o.dy ?? spec.dy ?? 0)
    // `place`: the label's centre at a world point (keeps its place relative to the board at any zoom).
    const pl = o.place ?? spec.place
    if (pl) {
      const q = at(typeof pl === 'function' ? pl() : pl)
      x = q.x + (o.dx ?? 0)
      y = q.y + (o.dy ?? 0)
    }
    const x0 = x,
      y0 = y
    x = min(SAFE.right - wTxt / 2, max(SAFE.left + wTxt / 2, x))
    y = min(SAFE.bottom - H / 2, max(SAFE.top + H / 2, y))
    // How far the safe-area clamp pushed the label from where it belongs (px of the 540 × 960 space).
    const shift = hypot(x - x0, y - y0)
    const leader = !!(o.leader ?? spec.leader)
    // A leaderless label pushed well away from its anchor would sit beside the wrong thing: it is not drawn.
    const hidden = anchored && !leader && shift > (o.maxShift ?? 36)
    return { x, y, x0, y0, w: wTxt, h: H, lh, size, lines, ax, ay, anchored, leader, shift, hidden }
  }
  // Boxes of the tags drawn this frame (cleared by set()), so a later tag steps clear of an earlier one.
  let drawn = []
  const PAD = 4
  const hits = (b, dy) => drawn.some((d) => abs(b.x - d.x) < (b.w + d.w) / 2 + PAD && abs(b.y + dy - d.y) < (b.h + d.h) / 2 + PAD)
  function clearOf(b) {
    if (!hits(b, 0)) return 0
    for (let step = 1; step <= 40; step++)
      for (const sgn of [1, -1]) {
        const dy = sgn * step * 4
        if (b.y + dy - b.h / 2 < SAFE.top || b.y + dy + b.h / 2 > SAFE.bottom) continue
        if (!hits(b, dy)) return dy
      }
    return 0
  }
  // Draws a tag this frame (call after camera() and set()) and returns its screen box now, in the 540×960 overlay
  // space: { x, y (box centre), w, h, ax, ay (anchor), lines, size, anchored, shift, nudge, hidden }.
  let scratch = null
  const tagBox = (name, o = {}) => {
    scratch ??= canvas(8).getContext('2d')
    return placeTag(scratch, TAGS[name] ?? { lines: String(name).split('\n') }, o)
  }
  function drawTag(name, o = {}) {
    const spec = TAGS[name] ?? { lines: String(name).split('\n') },
      alpha = o.alpha ?? 1
    const box = tagBox(name, o)
    // Step vertically clear of the tags already drawn this frame (screen-fixed and leadered tags move freely; a
    // leaderless anchored tag may move only as far as maxShift from its anchor, or it is not drawn).
    box.nudge = o.nudge === false ? 0 : clearOf(box)
    box.y += box.nudge
    if (box.anchored && !box.leader && hypot(box.x - box.x0, box.y - box.y0) > (o.maxShift ?? 36)) box.hidden = true
    if (alpha <= 0 || (box.hidden && !o.force)) return box
    drawn.push(box)
    const t = box
    fx.push((c) => {
      I.fade(alpha)
      if ((o.leader ?? spec.leader) && t.anchored) {
        // Leader from the anchor to the nearest edge of the text box.
        const ex = min(t.x + t.w / 2, max(t.x - t.w / 2, t.ax)),
          ey = min(t.y + t.h / 2 + 2, max(t.y - t.h / 2 - 2, t.ay)),
          L = hypot(ex - t.ax, ey - t.ay)
        if (L > 10) {
          const ux = (ex - t.ax) / L,
            uy = (ey - t.ay) / L
          c.save()
          c.lineCap = 'round'
          for (const [col, lw] of [['#fff8e8', 4], [INK, 1.6]]) {
            c.strokeStyle = col
            c.lineWidth = lw
            c.beginPath()
            c.moveTo(t.ax + ux * 8, t.ay + uy * 8)
            c.lineTo(ex - ux * 3, ey - uy * 3)
            c.stroke()
          }
          c.restore()
        }
      }
      t.lines.forEach((line, i) =>
        I.label(line, t.x, t.y - t.h / 2 + t.lh * (i + 0.5), t.w + 30, t.size, i === 0 ? (o.fill ?? spec.fill ?? '#ffffff') : (o.sub ?? spec.sub ?? '#fff3d6'), 5, INK),
      )
      I.end()
    })
    return box
  }
  // Station dots (2D, constant size): pop in with their value; `lit` adds a warm glow ring.
  function drawDot(p, k, lit) {
    if (k <= 0) return
    fx.push((c) => {
      const q = at(p()),
        r = 6.5 * (0.6 + 0.4 * ss(k)) * (1 + 0.25 * sin(PI * clamp(k)))
      c.save()
      c.globalAlpha *= clamp(k * 3)
      if (lit > 0) {
        const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 26)
        g.addColorStop(0, 'rgba(255,214,107,' + 0.9 * lit + ')')
        g.addColorStop(1, 'rgba(255,214,107,0)')
        c.fillStyle = g
        c.beginPath()
        c.arc(q.x, q.y, 26, 0, 2 * PI)
        c.fill()
      }
      c.fillStyle = lit > 0.5 ? '#ff8f2a' : INK
      c.strokeStyle = '#fff8e8'
      c.lineWidth = 3
      c.beginPath()
      c.arc(q.x, q.y, r, 0, 2 * PI)
      c.fill()
      c.stroke()
      c.restore()
    })
  }
  return {
    set: (st) => {
      drawn = []
      apply(st)
      drawDot(P.dotA, state.dotA, state.litA)
      drawDot(P.dotB, state.dotB, state.litB)
    },
    state: () => state,
    surfacePoint,
    trackPoint,
    carPoint,
    inTunnel: () => !!state.car && (state.car.d ?? 0) <= TUBE_END_D,
    points: P,
    at,
    tag: drawTag,
    tagBox,
    tagNames: Object.keys(TAGS),
    objects: { root, up, lower, slab, track, datum, pocket, mask, mouthMask, car, tapeA, tapeB, bracket, wedge, portal, supports, edge, props: propsGroup },
    set3: set,
  }
}
