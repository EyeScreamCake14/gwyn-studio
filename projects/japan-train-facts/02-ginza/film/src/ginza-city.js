// The Subway on the Third Floor · town fill for the Shibuya set: 1938 houses, shops and stucco blocks, trees and
// wooded high ground, the far ring that closes every horizon, and today's city (generic curtain-wall towers, mid-rise
// blocks, the construction site on the old West Building plot, buses and traffic). All shapes are generic: no logos,
// no readable text, nothing traced. Seeded, so every build is identical.
// Only functions here use ginza.js bindings (the two modules import each other).
import { T, group, cached, canvas, clamp, PI, sin, cos, floor, min, max, abs, seeded } from './world.js'
import { surface } from './photoreal.js'
import {
  Acc,
  meshOf,
  shadows,
  terrainAt,
  linePoint,
  lineCoords,
  LINE_YAW,
  STREETS,
  SQUARE,
  BUS_TERMINAL,
  CANVAS,
  S,
  STORE,
  TAMADEN,
  POINTS,
  jrX,
  materials,
  RAIL_Y,
  offsetLine,
} from './ginza.js'

const keep = (key, fn) => cached('ginza:' + key, fn)

// ---------- no-build mask (1 m per pixel over the painted ground) ----------
const MASK_PPM = 1
function maskPath(q, pts) {
  q.beginPath()
  pts.forEach(([x, z], i) => {
    const px = (x - CANVAS.x0) * MASK_PPM,
      py = (z - CANVAS.z0) * MASK_PPM
    i ? q.lineTo(px, py) : q.moveTo(px, py)
  })
}
function lineRect(s0, s1, o0, o1) {
  return [linePoint(s0, o0), linePoint(s1, o0), linePoint(s1, o1), linePoint(s0, o1)]
}
// Tower and plot footprints today (x0, x1, z0, z1), shared by the mask and the builders.
export const PLOTS_NOW = {
  tower230: [-86, -34, 40, 88], // old Toyoko East Building site, between JR and Meiji-dori, south of the line
  podium230: [-94, -24, 30, 102],
  tower180: [30, 96, 14, 54], // between Meiji-dori and the portal, south of the line beside the viaduct
  podium180: [16, 108, 8, 64],
  site: [-210, -122, 18, 82], // old West Building plot west of the JR tracks (construction)
}
function maskCanvas(era) {
  return keep('mask-' + era, () => {
    const W = Math.round(CANVAS.w * MASK_PPM),
      H = Math.round(CANVAS.h * MASK_PPM),
      c = canvas(W, H),
      q = c.getContext('2d')
    q.fillStyle = '#000'
    q.fillRect(0, 0, W, H)
    q.fillStyle = q.strokeStyle = '#fff'
    q.lineCap = q.lineJoin = 'round'
    for (const st of STREETS) {
      q.lineWidth = (st.w + (era === 1938 ? 0.6 : 5)) * MASK_PPM
      maskPath(q, st.pts)
      q.stroke()
    }
    const poly = (pts) => {
      maskPath(q, pts)
      q.closePath()
      q.fill()
    }
    poly(lineRect(-40, S.end + 6, -8, 8))
    poly(lineRect(-34, 44, -9.5, 9.5))
    poly(lineRect(-80, 0, -8, 8)) // over the tunnel: keep house floors clear of the tunnel roof
    poly(lineRect(S.deckEast - 12, S.tamadenWest + 2, -12, 12))
    poly(lineRect(S.depot - 2, S.end + 6, -11, 11))
    // Room for the frame-0 onlooker on the north side of the line on lower Miyamasu-zaka.
    poly(lineRect(66, 104, -2, 22))
    poly(SQUARE)
    const r = (x0, x1, z0, z1) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])
    r(STORE.x0 - 3, STORE.x1 + 3, STORE.z0 - 3, STORE.z1 + 3)
    poly(lineRect(TAMADEN.s0 - 3, TAMADEN.s1 + 3, -TAMADEN.half - 3, TAMADEN.half + 3))
    // Railway formation.
    const pts = []
    for (let z = -640; z <= 580; z += 20) pts.push([jrX(z) - 10, z])
    for (let z = 580; z >= -640; z -= 20) pts.push([z > -20 && z < 155 ? jrX(z, 'toyoko') + 8 : jrX(z) + 10, z])
    poly(pts)
    // The station front west of the formation (JR building and forecourt) up to the square.
    r(-130, -116, -60, 24)
    if (era !== 1938) {
      poly(lineRect(130, 260, -16, 16))
      poly(BUS_TERMINAL)
      for (const k of Object.keys(PLOTS_NOW)) r(...PLOTS_NOW[k].map((v, i) => v + (i % 2 ? 3 : -3)))
      r(-300, -200, -30, 40) // west plaza and the depot block (generic slab)
    }
    return { data: q.getImageData(0, 0, W, H).data, W, H }
  })
}
export function maskTest(era, x, z) {
  const m = maskCanvas(era),
    i = floor((x - CANVAS.x0) * MASK_PPM),
    j = floor((z - CANVAS.z0) * MASK_PPM)
  if (i < 0 || j < 0 || i >= m.W || j >= m.H) return false
  return m.data[(j * m.W + i) * 4] > 127
}

// ---------- lots ----------
// Oriented rectangles with a spatial hash; SAT overlap test.
class Lots {
  constructor(cell = 24) {
    this.cell = cell
    this.map = new Map()
    this.list = []
  }
  key(i, j) {
    return i * 73856093 + j * 19349663
  }
  corners(b) {
    const c = cos(b.a),
      s = sin(b.a),
      w = b.w / 2,
      d = b.d / 2
    return [
      [b.x + c * w - s * d, b.z + s * w + c * d],
      [b.x - c * w - s * d, b.z - s * w + c * d],
      [b.x - c * w + s * d, b.z - s * w - c * d],
      [b.x + c * w + s * d, b.z + s * w - c * d],
    ]
  }
  overlaps(a, b, gap) {
    const A = this.corners({ ...a, w: a.w + gap, d: a.d + gap }),
      B = this.corners(b)
    for (const ang of [a.a, a.a + PI / 2, b.a, b.a + PI / 2]) {
      const ax = cos(ang),
        az = sin(ang)
      let a0 = Infinity,
        a1 = -Infinity,
        b0 = Infinity,
        b1 = -Infinity
      for (const p of A) {
        const v = p[0] * ax + p[1] * az
        a0 = min(a0, v)
        a1 = max(a1, v)
      }
      for (const p of B) {
        const v = p[0] * ax + p[1] * az
        b0 = min(b0, v)
        b1 = max(b1, v)
      }
      if (a1 < b0 || b1 < a0) return false
    }
    return true
  }
  near(x, z, r) {
    const out = [],
      i0 = floor((x - r) / this.cell),
      i1 = floor((x + r) / this.cell),
      j0 = floor((z - r) / this.cell),
      j1 = floor((z + r) / this.cell)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const b of this.map.get(this.key(i, j)) ?? []) out.push(b)
    return out
  }
  fits(b, gap = 0.4) {
    const r = Math.hypot(b.w, b.d) / 2 + 20
    return !this.near(b.x, b.z, r).some((o) => this.overlaps(b, o, gap))
  }
  add(b) {
    this.list.push(b)
    const r = Math.hypot(b.w, b.d) / 2,
      i0 = floor((b.x - r) / this.cell),
      i1 = floor((b.x + r) / this.cell),
      j0 = floor((b.z - r) / this.cell),
      j1 = floor((b.z + r) / this.cell)
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = this.key(i, j)
        if (!this.map.has(k)) this.map.set(k, [])
        this.map.get(k).push(b)
      }
  }
  inside(x, z, pad = 0) {
    return this.near(x, z, 12).some((b) => {
      const c = cos(b.a),
        s = sin(b.a),
        dx = x - b.x,
        dz = z - b.z,
        u = dx * c + dz * s,
        v = -dx * s + dz * c
      return abs(u) < b.w / 2 + pad && abs(v) < b.d / 2 + pad
    })
  }
}
const inCanvas = (x, z, m = 0) => x > CANVAS.x0 + m && x < CANVAS.x0 + CANVAS.w - m && z > CANVAS.z0 + m && z < CANVAS.z0 + CANVAS.h - m
function clearOf(era, b, lots) {
  // Sample the footprint on a grid no coarser than 3.5 m, so a long row house cannot straddle a lane between samples.
  const nu = Math.max(2, Math.ceil(b.w / 3.5)),
    nv = Math.max(2, Math.ceil(b.d / 3.5)),
    c = cos(b.a),
    sn = sin(b.a)
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = (i / nu - 0.5) * b.w,
        v = (j / nv - 0.5) * b.d,
        x = b.x + c * u - sn * v,
        z = b.z + sn * u + c * v
      if (!inCanvas(x, z, 2)) return false
      if (maskTest(era, x, z)) return false
    }
  return true
}
// Street segments for orientation and distance.
let SEGS = null
function segs() {
  if (SEGS) return SEGS
  SEGS = []
  for (const st of STREETS)
    for (let i = 0; i < st.pts.length - 1; i++) SEGS.push({ a: st.pts[i], b: st.pts[i + 1], st })
  return SEGS
}
function nearestStreet(x, z) {
  let best = null,
    bd = Infinity
  for (const s of segs()) {
    const [ax, az] = s.a,
      [bx, bz] = s.b,
      dx = bx - ax,
      dz = bz - az,
      L2 = dx * dx + dz * dz,
      t = clamp(((x - ax) * dx + (z - az) * dz) / L2),
      px = ax + dx * t,
      pz = az + dz * t,
      d = Math.hypot(x - px, z - pz)
    if (d < bd) (bd = d), (best = { d, ang: Math.atan2(dz, dx), st: s.st })
  }
  return best
}
// Frontage rows along both sides of every street: lots facing the street, set just behind the pavement.
function frontage(era, lots, r, opt) {
  for (const st of STREETS) {
    if (st.id === 'portal-lane') continue
    for (const side of [-1, 1]) {
      const pts = st.pts
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i],
          [bx, bz] = pts[i + 1],
          L = Math.hypot(bx - ax, bz - az),
          ux = (bx - ax) / L,
          uz = (bz - az) / L,
          nx = -uz * side,
          nz = ux * side
        let t = 2 + r() * 3
        while (t < L - 3) {
          const w = opt.width[0] + r() * (opt.width[1] - opt.width[0]),
            d = opt.depth[0] + r() * (opt.depth[1] - opt.depth[0]),
            off = st.w / 2 + 1.0 + (era === 1938 ? 0 : 2.5) + d / 2,
            x = ax + ux * (t + w / 2) + nx * off,
            z = az + uz * (t + w / 2) + nz * off,
            // Local +z of the lot points away from the street; its front face looks at the street.
            b = { x, z, w, d, a: Math.atan2(uz, ux) + (side > 0 ? 0 : PI), front: true, main: !!st.walk, st: st.id }
          if (clearOf(era, b, lots) && lots.fits(b, era === 1938 ? 0.15 : 1.5)) lots.add(b)
          t += w + (era === 1938 ? 0.05 + (r() < 0.08 ? 2.5 + r() * 3 : 0) : 2 + r() * 6)
        }
      }
    }
  }
}
function infill(era, lots, r, opt) {
  const sp = opt.spacing
  for (let z = CANVAS.z0 + 4; z < CANVAS.z0 + CANVAS.h - 4; z += sp)
    for (let x = CANVAS.x0 + 4; x < CANVAS.x0 + CANVAS.w - 4; x += sp) {
      const jx = x + (r() - 0.5) * sp * 0.6,
        jz = z + (r() - 0.5) * sp * 0.6,
        ns = nearestStreet(jx, jz)
      if (r() > opt.density(jx, jz, ns)) continue
      // Now and then a bigger block (a school, warehouse, temple hall or row of tenements) breaks the rhythm.
      const big = opt.big && r() < opt.big,
        w = big ? 16 + r() * 14 : opt.width[0] + r() * (opt.width[1] - opt.width[0]),
        d = big ? 9 + r() * 4 : opt.depth[0] + r() * (opt.depth[1] - opt.depth[0]),
        b = { x: jx, z: jz, w, d, a: ns.ang + (r() - 0.5) * 0.12 + (r() < (opt.aligned ?? 0.5) ? 0 : PI / 2), front: false, main: false, big }
      if (clearOf(era, b, lots) && lots.fits(b, era === 1938 ? (opt.gap ?? 0.6) : 2.5)) lots.add(b)
    }
}

// ---------- facade textures (1938) ----------
// One tile is a 3.6 m bay. 'house' and 'shop' tiles are two storeys (6 m): a dark timber ground floor (lattice or open
// shopfront) under a plastered upper floor with a small wooden-framed window. 'plaster' is a plastered house,
// 'timber' a board-clad single storey, 'stucco' a 1930s Western-style block (3 m storey).
function facadeTex(kind) {
  return keep('fac-' + kind, () => {
    const tall = kind === 'shop' || kind === 'house',
      c = canvas(256, tall ? 427 : 213),
      q = c.getContext('2d'),
      H = c.height,
      k = H / (tall ? 6 : 3) // pixels per metre
    const boards = (y0, y1, base, line) => {
      q.fillStyle = base
      q.fillRect(0, y0, 256, y1 - y0)
      q.strokeStyle = line
      q.lineWidth = 2
      for (let y = y0 + 9; y < y1; y += 11) {
        q.beginPath()
        q.moveTo(0, y)
        q.lineTo(256, y)
        q.stroke()
      }
    }
    const lattice = (x, y, w, h, frame, back) => {
      q.fillStyle = back
      q.fillRect(x, y, w, h)
      q.fillStyle = frame
      for (let i = x; i <= x + w; i += 9) q.fillRect(i, y, 3.5, h)
      q.fillRect(x - 4, y - 4, w + 8, 6)
      q.fillRect(x - 4, y + h - 2, w + 8, 6)
    }
    const small = (x, y, w, h, frame, glass) => {
      q.fillStyle = frame
      q.fillRect(x - 5, y - 5, w + 10, h + 10)
      q.fillStyle = glass
      q.fillRect(x, y, w, h)
      q.fillStyle = frame
      q.fillRect(x + w / 2 - 2, y, 4, h)
      q.fillRect(x, y + h / 2 - 2, w, 4)
    }
    if (kind === 'house') {
      q.fillStyle = '#f2e7cf'
      q.fillRect(0, 0, 256, H)
      boards(H - 3 * k, H, '#8f6a48', '#7a5a3c')
      lattice(70, H - 2.5 * k, 120, 1.5 * k, '#5b4029', '#e9dfc6')
      q.fillStyle = '#6e5038'
      q.fillRect(0, H - 3.05 * k, 256, 9)
      small(86, 0.95 * k, 84, 0.95 * k, '#6e5038', '#f1ead6')
      q.fillStyle = '#6e5038'
      q.fillRect(0, 0, 8, H)
    } else if (kind === 'plaster') {
      q.fillStyle = '#f3e9d3'
      q.fillRect(0, 0, 256, H)
      boards(H - 0.9 * k, H, '#9a7552', '#86643f')
      small(78, 0.7 * k, 100, 1.1 * k, '#6e5038', '#b9cfdc')
      q.fillStyle = '#7d5c40'
      q.fillRect(0, 0, 8, H)
      q.fillRect(0, 0, 256, 6)
    } else if (kind === 'timber') {
      boards(0, H, '#a27b55', '#8b6644')
      lattice(66, 0.75 * k, 124, 1.1 * k, '#6a4a30', '#efe5cc')
    } else if (kind === 'stucco') {
      q.fillStyle = '#efe8dc'
      q.fillRect(0, 0, 256, H)
      q.fillStyle = '#e0d7c6'
      q.fillRect(0, 0, 256, 10)
      small(92, 0.55 * k, 72, 1.6 * k, '#55606b', '#9fbdd4')
    } else if (kind === 'shop') {
      q.fillStyle = '#efe4cc'
      q.fillRect(0, 0, 256, H)
      q.fillStyle = '#3f3531'
      q.fillRect(10, H - 2.5 * k, 236, 2.5 * k)
      q.fillStyle = '#866a54'
      for (let x = 30; x < 240; x += 50) q.fillRect(x, H - 1.25 * k, 34, 1.0 * k)
      q.fillStyle = '#c9b089'
      for (let x = 34; x < 240; x += 50) q.fillRect(x, H - 1.2 * k, 26, 0.25 * k)
      q.fillStyle = '#2f4f86'
      q.fillRect(6, H - 3.0 * k, 244, 0.55 * k)
      q.fillStyle = '#f4efe2'
      for (let x = 22; x < 240; x += 40) q.fillRect(x, H - 3.0 * k, 5, 0.55 * k)
      small(66, 0.85 * k, 124, 1.15 * k, '#5d4430', '#f0e8d2')
      q.fillStyle = '#5d4430'
      q.fillRect(48, 2.25 * k, 160, 8)
      for (let x = 52; x < 208; x += 13) q.fillRect(x, 2.0 * k, 4, 0.3 * k)
      q.fillRect(0, 0, 8, H)
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(1 / 3.6, 1 / (tall ? 6 : 3.0))
    t.anisotropy = 8
    return t
  })
}
function wallMat(kind) {
  return keep('wallmat-' + kind, () => new T.MeshStandardMaterial({ map: facadeTex(kind), vertexColors: true, roughness: 0.9, side: T.DoubleSide }))
}
// Painted roof tiles in a given colour (the shared cartoon 'grey_roof_tiles' is slate blue and a tint cannot turn
// it brown): staggered rounded tiles with a lit edge, 8 courses per tile (2.2 m).
function roofTex(base, seed) {
  return keep('roof-tex-' + base, () => {
    const n = 256,
      c = canvas(n, n),
      q = c.getContext('2d'),
      r = seeded(seed),
      rgb = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16)),
      tone = (k) => 'rgb(' + rgb.map((v) => Math.round(min(255, max(0, v * k)))).join(',') + ')',
      rows = 8,
      rh = n / rows,
      cw = n / 8
    q.fillStyle = tone(0.78)
    q.fillRect(0, 0, n, n)
    const rr = (x, y, w, h, rad) => {
      q.beginPath()
      q.moveTo(x + rad, y)
      q.arcTo(x + w, y, x + w, y + h, rad)
      q.arcTo(x + w, y + h, x, y + h, rad)
      q.arcTo(x, y + h, x, y, rad)
      q.arcTo(x, y, x + w, y, rad)
      q.closePath()
    }
    for (let k = 0; k < rows; k++)
      for (let i = 0; i < 9; i++) {
        const x = i * cw - (k % 2) * cw * 0.5,
          y = k * rh,
          t = 0.97 + (r() - 0.5) * 0.08
        q.fillStyle = tone(t)
        rr(x + 1, y, cw - 2, rh - 2, cw / 2.4)
        q.fill()
        q.fillStyle = tone(t * 1.12)
        rr(x + cw * 0.3, y + 2, cw * 0.18, rh - 6, 2)
        q.fill()
      }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(1 / 2.2, 1 / 2.2)
    t.anisotropy = 8
    return t
  })
}
function roofMat(kind) {
  return keep('roofmat-' + kind, () => {
    let m
    if (kind === 'flat') m = surface('concrete_wall_009', { repeat: [1 / 3, 1 / 3], tint: '#e4dfd6' })
    else if (kind === 'red') m = new T.MeshStandardMaterial({ map: roofTex('#a8644c', 31), roughness: 0.9 })
    else if (kind === 'dark') m = new T.MeshStandardMaterial({ map: roofTex('#5d6776', 37), roughness: 0.9 })
    else m = surface('grey_roof_tiles', { repeat: [1 / 2.2, 1 / 2.2], tint: '#b6b9c0' })
    m.vertexColors = true
    m.side = T.DoubleSide
    return m
  })
}

// ---------- building geometry ----------
// Adds one building to the accumulators. b: lot {x, z, w, d, a}; H wall height; roof 'gable' | 'hip' | 'flat'.
function building(acc, b, H, roof, wallKind, frontKind, rk, tint, roofTint) {
  const c = cos(b.a),
    s = sin(b.a),
    w = b.w / 2,
    d = b.d / 2,
    P = (u, v) => [b.x + c * u - s * v, b.z + s * u + c * v],
    corners = [P(-w, -d), P(w, -d), P(w, d), P(-w, d)],
    gs = corners.map(([x, z]) => terrainAt(x, z)),
    gmin = min(...gs),
    gmax = max(...gs),
    y0 = gmin - 0.4,
    vb = gmax, // window rows start at the uphill ground line
    y1 = gmax + H
  b.y0 = y0
  b.top = y1
  // Faces: front (local -z side faces the street for frontage lots), right, back, left.
  const faces = [
    [P(w, -d), P(-w, -d)], // front: from +u to -u along -v side, faces -v
    [P(-w, -d), P(-w, d)], // faces -u
    [P(-w, d), P(w, d)], // back, faces +v
    [P(w, d), P(w, -d)], // faces +u
  ]
  faces.forEach(([A, B], i) => {
    const kind = i === 0 && frontKind ? frontKind : wallKind,
      a = acc.walls[kind]
    a.col = tint
    a.wall(A[0], A[1], B[0], B[1], y0, y1, 0, vb)
  })
  const ra = acc.roofs[rk]
  ra.col = roofTint
  if (roof === 'flat') {
    const f = acc.roofs.flat,
      yr = y1 - 0.45
    f.col = roofTint
    f.quad([corners[0][0], yr, corners[0][1]], [corners[3][0], yr, corners[3][1]], [corners[2][0], yr, corners[2][1]], [corners[1][0], yr, corners[1][1]], corners[0], corners[3], corners[2], corners[1])
    return
  }
  const e = 0.7,
    alongU = b.w >= b.d,
    pitch = 0.42
  if (alongU) {
    const half = d + e,
      rise = (d + 0.0) * Math.tan(pitch),
      yr = y1 + rise,
      ye = y1 - e * Math.tan(pitch),
      u0 = -w - e,
      u1 = w + e,
      sl = Math.hypot(half, rise + e * Math.tan(pitch))
    const A = (u, v, y) => {
      const [x, z] = P(u, v)
      return [x, y, z]
    }
    if (roof === 'hip') {
      const hu = Math.min(w, d) * 0.9
      ra.quad(A(u1, -half, ye), A(u0, -half, ye), A(u0 + hu, 0, yr), A(u1 - hu, 0, yr), [b.w, 0], [0, 0], [hu, sl], [b.w - hu, sl])
      ra.quad(A(u0, half, ye), A(u1, half, ye), A(u1 - hu, 0, yr), A(u0 + hu, 0, yr), [0, 0], [b.w, 0], [b.w - hu, sl], [hu, sl])
      ra.tri(A(u0, -half, ye), A(u0, half, ye), A(u0 + hu, 0, yr), [0, 0], [2 * half, 0], [half, sl])
      ra.tri(A(u1, half, ye), A(u1, -half, ye), A(u1 - hu, 0, yr), [0, 0], [2 * half, 0], [half, sl])
    } else {
      ra.quad(A(u1, -half, ye), A(u0, -half, ye), A(u0, 0, yr), A(u1, 0, yr), [b.w + 2 * e, 0], [0, 0], [0, sl], [b.w + 2 * e, sl])
      ra.quad(A(u0, half, ye), A(u1, half, ye), A(u1, 0, yr), A(u0, 0, yr), [0, 0], [b.w + 2 * e, 0], [b.w + 2 * e, sl], [0, sl])
      const g = acc.walls[wallKind]
      g.col = tint
      g.tri(A(-w, -d, y1), A(-w, d, y1), A(-w, 0, yr), [0, 0.1], [1, 0.1], [0.5, 0.12])
      g.tri(A(w, d, y1), A(w, -d, y1), A(w, 0, yr), [0, 0.1], [1, 0.1], [0.5, 0.12])
    }
  } else {
    const half = w + e,
      rise = w * Math.tan(pitch),
      yr = y1 + rise,
      ye = y1 - e * Math.tan(pitch),
      v0 = -d - e,
      v1 = d + e,
      sl = Math.hypot(half, rise + e * Math.tan(pitch))
    const A = (u, v, y) => {
      const [x, z] = P(u, v)
      return [x, y, z]
    }
    if (roof === 'hip') {
      const hv = Math.min(w, d) * 0.9
      ra.quad(A(-half, v0, ye), A(-half, v1, ye), A(0, v1 - hv, yr), A(0, v0 + hv, yr), [0, 0], [b.d, 0], [b.d - hv, sl], [hv, sl])
      ra.quad(A(half, v1, ye), A(half, v0, ye), A(0, v0 + hv, yr), A(0, v1 - hv, yr), [0, 0], [b.d, 0], [b.d - hv, sl], [hv, sl])
      ra.tri(A(half, v0, ye), A(-half, v0, ye), A(0, v0 + hv, yr), [0, 0], [2 * half, 0], [half, sl])
      ra.tri(A(-half, v1, ye), A(half, v1, ye), A(0, v1 - hv, yr), [0, 0], [2 * half, 0], [half, sl])
    } else {
      ra.quad(A(-half, v0, ye), A(-half, v1, ye), A(0, v1, yr), A(0, v0, yr), [0, 0], [b.d + 2 * e, 0], [b.d + 2 * e, sl], [0, sl])
      ra.quad(A(half, v1, ye), A(half, v0, ye), A(0, v0, yr), A(0, v1, yr), [0, 0], [b.d + 2 * e, 0], [b.d + 2 * e, sl], [0, sl])
      const g = acc.walls[wallKind]
      g.col = tint
      g.tri(A(w, -d, y1), A(-w, -d, y1), A(0, -d, yr), [0, 0.1], [1, 0.1], [0.5, 0.12])
      g.tri(A(-w, d, y1), A(w, d, y1), A(0, d, yr), [0, 0.1], [1, 0.1], [0.5, 0.12])
    }
  }
  // Shopfront pent roof over the street.
  if (frontKind === 'shop') {
    const p = acc.roofs.dark
    p.col = roofTint
    const A = (u, v, y) => {
      const [x, z] = P(u, v)
      return [x, y, z]
    }
    const yb = gmax + 3.2
    p.quad(A(w, -d, yb), A(-w, -d, yb), A(-w, -d - 1.1, yb - 0.45), A(w, -d - 1.1, yb - 0.45), [b.w, 0], [0, 0], [0, 1.2], [b.w, 1.2])
  }
}
function accumulators(kinds) {
  return {
    walls: Object.fromEntries(kinds.walls.map((k) => [k, new Acc(true)])),
    roofs: Object.fromEntries(kinds.roofs.map((k) => [k, new Acc(true)])),
  }
}
function emit(parent, acc, wallM, roofM, name) {
  for (const [k, a] of Object.entries(acc.walls)) if (a.p.length) meshOf(parent, a.geometry(), wallM(k), name + ' walls ' + k)
  for (const [k, a] of Object.entries(acc.roofs)) if (a.p.length) meshOf(parent, a.geometry(), roofM(k), name + ' roofs ' + k)
}
const PASTEL = [
  [1, 1, 1],
  [1, 0.97, 0.9],
  [0.92, 1, 0.93],
  [1, 0.93, 0.9],
  [0.93, 0.96, 1],
  [0.96, 0.96, 0.96],
]

// ---------- 1938 town ----------
function lots1938() {
  return keep('lots-1938', () => {
    const r = seeded(1938),
      lots = new Lots()
    // Houses on the north bank of the cut (the 1938 photo: houses and trees on the bank above the wall).
    for (let s = 4; s < 40; s += 7.5) {
      const [x, z] = linePoint(s, 14 + (s % 3)),
        b = { x, z, w: 6.5, d: 7.5, a: -LINE_YAW, front: false, main: false, bank: true }
      if (lots.fits(b)) lots.add(b)
    }
    frontage(1938, lots, r, { width: [4.5, 8], depth: [8, 11] })
    // A 1930s Tokyo town is a near-continuous roofscape with narrow alleys and small gardens, not detached houses on
    // open yards: tight spacing in the valley and on the slopes, a little looser on the wooded plateau.
    const dens = (x, z, ns) => {
      const h = terrainAt(x, z),
        plateau = clamp((h - 28) / 4),
        nearSt = ns.d < 26 ? 1 : 0
      return nearSt ? 0.97 : 0.93 - 0.4 * plateau
    }
    // Rows of attached houses (nagaya) and single houses, mostly parallel to the nearest street.
    infill(1938, lots, r, { spacing: 8.6, width: [7, 17], depth: [6.5, 9], density: dens, gap: 0.3, big: 0.04, aligned: 0.85 })
    infill(1938, lots, r, { spacing: 7.4, width: [5.5, 8], depth: [5.5, 7.5], density: dens, gap: 0.3 })
    // Style per lot: shops on the streets, timber-and-plaster houses behind, a few Western-style stucco blocks
    // near the station and on the main streets.
    for (const b of lots.list) {
      const near = Math.hypot(b.x + 120, b.z),
        k = r()
      if (b.front && b.main) {
        b.style = k < 0.64 ? 'shop' : k < 0.74 && near < 300 ? 'stucco' : 'house'
        b.floors = b.style === 'stucco' ? (near < 220 && r() < 0.5 ? 3 : 2) : 2
      } else if (b.front) {
        b.style = k < 0.35 ? 'shop' : k < 0.85 ? 'house' : 'plaster'
        b.floors = r() < 0.8 ? 2 : 1
      } else {
        b.style = k < 0.62 ? 'house' : k < 0.85 ? 'plaster' : k < 0.95 ? 'timber' : 'stucco'
        b.floors = b.style === 'timber' ? 1 : b.style === 'stucco' ? 2 : r() < 0.7 ? 2 : 1
      }
      if (b.big) (b.style = k < 0.55 ? 'plaster' : 'house'), (b.floors = k < 0.3 ? 1 : 2)
      if (b.bank) (b.style = 'house'), (b.floors = 2)
      if (near < 140 && b.style === 'stucco' && r() < 0.4) b.floors = 4
      b.roof = b.style === 'stucco' ? 'flat' : b.big || r() < 0.35 ? 'hip' : 'gable'
      // Roofs: mostly grey kawara in two tones, with some red-brown cement tile on the plastered Western-style houses
      // and shops, so the roofscape reads as a town and not one repeated tile.
      const rr = r()
      b.rk = rr < 0.52 ? 'blue' : rr < 0.87 || b.style === 'timber' ? 'dark' : 'red'
      const w = 0.93 + r() * 0.07
      b.tint = b.style === 'stucco' ? PASTEL[floor(r() * PASTEL.length)] : [w, w * (0.97 + r() * 0.03), w * (0.94 + r() * 0.06)]
      const rv = 0.84 + r() * 0.22
      b.roofTint = [rv, rv, rv * (0.97 + r() * 0.06)]
    }
    return lots
  })
}
export function city1938(parent) {
  const g = group(parent)
  g.name = 'town 1938'
  const lots = lots1938()
  const geo = keep('city-1938-geo', () => {
    const acc = accumulators({ walls: ['house', 'plaster', 'timber', 'stucco', 'shop'], roofs: ['blue', 'dark', 'red', 'flat'] })
    for (const b of lots.list) {
      const wall = b.style === 'shop' ? 'house' : b.style
      building(acc, b, b.floors * 3.0 + (b.roof === 'flat' ? 0.6 : 0), b.roof, wall, b.style === 'shop' ? 'shop' : null, b.rk, b.tint, b.roofTint)
    }
    const out = {}
    for (const [k, a] of Object.entries(acc.walls)) if (a.p.length) out['w:' + k] = a.geometry()
    for (const [k, a] of Object.entries(acc.roofs)) if (a.p.length) out['r:' + k] = a.geometry()
    return out
  })
  for (const [k, geom] of Object.entries(geo)) {
    const [t, kind] = k.split(':')
    meshOf(g, geom, t === 'w' ? wallMat(kind) : roofMat(kind), 'town ' + k)
  }
  return g
}

// ---------- trees ----------
function crownGeo() {
  return keep('crown-geo', () => {
    const geo = new T.IcosahedronGeometry(1, 1),
      p = geo.attributes.position,
      v = new T.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const k = 1 + 0.16 * sin(v.x * 5.1 + v.y * 3.3) * cos(v.z * 4.7 - v.y * 2.1)
      v.multiplyScalar(k)
      v.y *= 0.85
      p.setXYZ(i, v.x, v.y, v.z)
    }
    geo.computeVertexNormals()
    return geo
  })
}
const leafMat = () => keep('leaf-mat', () => new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }))
const barkMat = () => keep('bark-mat', () => new T.MeshStandardMaterial({ color: '#6b4a33', roughness: 1 }))
function plantTrees(parent, list, pal) {
  const g = group(parent)
  g.name = 'trees'
  const crowns = [],
    trunks = []
  const r = seeded(77)
  for (const [x, z, size, kind] of list) {
    const y = terrainAt(x, z),
      R = size,
      c = pal[floor(r() * pal.length)]
    if (kind === 'conifer') {
      for (let k = 0; k < 3; k++) crowns.push([x, y + R * (1.4 + k * 0.9), z, R * (1 - k * 0.25), R * 0.8, c])
      trunks.push([x, y, z, 0.25, R * 1.6])
      continue
    }
    const n = 2 + floor(r() * 2)
    for (let k = 0; k < n; k++) {
      const a = r() * 6.28,
        d = R * 0.5 * r()
      crowns.push([x + cos(a) * d, y + R * (1.25 + 0.5 * r()), z + sin(a) * d, R * (0.6 + 0.3 * r()), R * (0.6 + 0.3 * r()) * 0.95, c])
    }
    trunks.push([x, y, z, 0.18 + R * 0.04, R * 1.3])
  }
  const mx = new T.Matrix4(),
    q = new T.Quaternion(),
    col = new T.Color(),
    cm = new T.InstancedMesh(crownGeo(), leafMat(), crowns.length)
  crowns.forEach(([x, y, z, rx, ry, c], i) => {
    q.setFromEuler(new T.Euler(0, x * 0.37 + z * 0.11, 0))
    cm.setMatrixAt(i, mx.compose(new T.Vector3(x, y, z), q, new T.Vector3(rx, ry, rx)))
    cm.setColorAt(i, col.set(c))
  })
  const tm = new T.InstancedMesh(keep('trunk-geo', () => new T.CylinderGeometry(1, 1.2, 1, 6)), barkMat(), trunks.length)
  trunks.forEach(([x, y, z, rr, h], i) => tm.setMatrixAt(i, mx.compose(new T.Vector3(x, y + h / 2 - 0.2, z), q.identity(), new T.Vector3(rr, h, rr))))
  for (const m of [cm, tm]) {
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}
const PAL_1938 = ['#4f9a3e', '#5aa843', '#3f8a3a', '#6cb24a', '#478f3c', '#7ab84f', '#3d7f37']
const PAL_NOW = ['#5aa843', '#6cb24a', '#4f9a3e', '#7cbf52', '#88c45a']
export function trees1938(parent) {
  const list = keep('trees-1938', () => {
    const r = seeded(4401),
      lots = lots1938(),
      out = []
    const ok = (x, z, pad = 1.2) => inCanvas(x, z, 3) && !maskTest(1938, x, z) && !lots.inside(x, z, pad)
    // Wooded high ground toward Aoyama (east plateau) and the slopes below it.
    for (let i = 0; i < 9000; i++) {
      const x = 150 + r() * 570,
        z = CANVAS.z0 + r() * CANVAS.h,
        h = terrainAt(x, z),
        dens = clamp((h - 28.5) / 3) * (0.55 + 0.45 * sin(x * 0.021 + z * 0.013) * cos(z * 0.017 - x * 0.009))
      if (r() > dens * 0.5) continue
      if (ok(x, z)) out.push([x, z, 2.6 + r() * 2.4, r() < 0.12 ? 'conifer' : 'broad'])
    }
    // Shrine groves (Konno Hachimangu south-east; a grove on the western heights).
    for (const [cx, cz, rad, n] of [[363, 155, 38, 160], [-420, 300, 45, 160], [-380, -330, 40, 120], [420, -380, 50, 150]])
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28,
          d = rad * Math.sqrt(r()),
          x = cx + cos(a) * d,
          z = cz + sin(a) * d
        if (ok(x, z)) out.push([x, z, 3 + r() * 2.5, r() < 0.3 ? 'conifer' : 'broad'])
      }
    // Bank above the cut and the slope around the portal.
    for (let i = 0; i < 160; i++) {
      const s = -40 + r() * 90,
        o = (r() < 0.6 ? 1 : -1) * (9.5 + r() * 26),
        [x, z] = linePoint(s, o)
      if (s > 60 && abs(o) < 22) continue
      if (ok(x, z, 0.8)) out.push([x, z, 2.2 + r() * 2.2, r() < 0.15 ? 'conifer' : 'broad'])
    }
    // Garden trees across the town.
    for (let i = 0; i < 14000; i++) {
      const x = CANVAS.x0 + r() * CANVAS.w,
        z = CANVAS.z0 + r() * CANVAS.h
      if (r() > 0.5) continue
      if (ok(x, z, 1.0)) out.push([x, z, 1.6 + r() * 2.0, r() < 0.1 ? 'conifer' : 'broad'])
    }
    return out
  })
  return plantTrees(parent, list, PAL_1938)
}
export function treesNow(parent) {
  const list = keep('trees-now', () => {
    const r = seeded(2026),
      lots = lotsNow(),
      out = []
    const ok = (x, z) => inCanvas(x, z, 3) && !lots.inside(x, z, 1.5)
    // Street trees on the pavements of the main streets.
    for (const st of STREETS) {
      if (!st.walk) continue
      for (const side of [-1, 1]) {
        const pts = offsetLine(st.pts, side * (st.w / 2 + 1.2))
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i],
            [bx, bz] = pts[i + 1],
            L = Math.hypot(bx - ax, bz - az)
          for (let t = 4; t < L; t += 9) {
            const x = ax + ((bx - ax) * t) / L,
              z = az + ((bz - az) * t) / L,
              [s, o] = lineCoords(x, z)
            if (abs(o) < 16 && s > 100 && s < 340) continue
            if (Math.hypot(x + 183, z + 41) < 40) continue
            if (ok(x, z)) out.push([x, z, 2.0 + r() * 0.8, 'broad'])
          }
        }
      }
    }
    for (const [cx, cz, rad, n] of [[363, 155, 36, 130], [-420, 300, 40, 120], [420, -380, 45, 120]])
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28,
          d = rad * Math.sqrt(r()),
          x = cx + cos(a) * d,
          z = cz + sin(a) * d
        if (ok(x, z) && !maskTest(2026, x, z)) out.push([x, z, 3 + r() * 2.5, r() < 0.25 ? 'conifer' : 'broad'])
      }
    for (let i = 0; i < 2400; i++) {
      const x = CANVAS.x0 + r() * CANVAS.w,
        z = CANVAS.z0 + r() * CANVAS.h
      if (r() > 0.4) continue
      if (ok(x, z) && !maskTest(2026, x, z)) out.push([x, z, 1.8 + r() * 1.6, 'broad'])
    }
    return out
  })
  return plantTrees(parent, list, PAL_NOW)
}

// ---------- today's city ----------
// Curtain walls and office facades (one tile = 3.2 m bay x 4.2 m storey), painted by code.
function nowFacade(kind) {
  return keep('nowfac-' + kind, () => {
    const c = canvas(256, 256),
      q = c.getContext('2d')
    if (kind === 'curtain' || kind === 'curtainTeal') {
      const g = q.createLinearGradient(0, 0, 256, 256)
      if (kind === 'curtain') {
        g.addColorStop(0, '#8fc0e8')
        g.addColorStop(0.5, '#6fa6d8')
        g.addColorStop(1, '#9cc8ec')
      } else {
        g.addColorStop(0, '#8fd0d2')
        g.addColorStop(0.5, '#6bb5bd')
        g.addColorStop(1, '#a1d8d6')
      }
      q.fillStyle = g
      q.fillRect(0, 0, 256, 256)
      q.fillStyle = 'rgba(255,255,255,0.22)'
      q.beginPath()
      q.moveTo(0, 0)
      q.lineTo(90, 0)
      q.lineTo(0, 120)
      q.fill()
      q.fillStyle = '#eef3f6'
      q.fillRect(0, 0, 256, 16)
      q.fillRect(0, 0, 10, 256)
      q.fillStyle = 'rgba(238,243,246,0.8)'
      q.fillRect(126, 16, 4, 240)
    } else {
      const wall = kind === 'warm' ? '#e9d8bd' : kind === 'grey' ? '#cfd3d6' : kind === 'dark' ? '#6c7a8a' : '#efece6'
      q.fillStyle = wall
      q.fillRect(0, 0, 256, 256)
      const g = q.createLinearGradient(0, 70, 0, 200)
      g.addColorStop(0, '#7fa9cf')
      g.addColorStop(1, '#5d86ad')
      q.fillStyle = g
      q.fillRect(0, 76, 256, 120)
      q.fillStyle = 'rgba(255,255,255,0.3)'
      q.fillRect(0, 80, 256, 14)
      q.fillStyle = wall
      for (const x of [0, 85, 170]) q.fillRect(x, 76, 8, 120)
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(1 / 3.2, 1 / 4.2)
    t.anisotropy = 8
    return new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: kind.startsWith('curtain') ? 0.35 : 0.85, metalness: kind.startsWith('curtain') ? 0.15 : 0 })
  })
}
const roofNow = () => keep('roof-now', () => {
  const m = surface('concrete_wall_009', { repeat: [1 / 4, 1 / 4], tint: '#dedbd4' })
  m.vertexColors = true
  return m
})
// Box blocks: [x0, x1, z0, z1, y0, y1] in world axes, or oriented lots via block().
function blockBox(acc, roof, x0, x1, z0, z1, y0, y1, v0 = y0) {
  acc.wall(x0, z0, x0, z1, y0, y1, 0, v0)
  acc.wall(x0, z1, x1, z1, y0, y1, 0, v0)
  acc.wall(x1, z1, x1, z0, y0, y1, 0, v0)
  acc.wall(x1, z0, x0, z0, y0, y1, 0, v0)
  roof.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, z0], [x0, z1], [x1, z1], [x1, z0])
}
function orientedBlock(acc, roof, b, y0, y1, v0) {
  const c = cos(b.a),
    s = sin(b.a),
    w = b.w / 2,
    d = b.d / 2,
    P = (u, v) => [b.x + c * u - s * v, b.z + s * u + c * v],
    q = [P(w, -d), P(-w, -d), P(-w, d), P(w, d)]
  for (let i = 0; i < 4; i++) {
    const A = q[i],
      B = q[(i + 1) % 4]
    acc.wall(A[0], A[1], B[0], B[1], y0, y1, 0, v0)
  }
  roof.quad([q[0][0], y1, q[0][1]], [q[3][0], y1, q[3][1]], [q[2][0], y1, q[2][1]], [q[1][0], y1, q[1][1]], q[0], q[3], q[2], q[1])
}
function lotsNow() {
  return keep('lots-now', () => {
    const r = seeded(2020),
      lots = new Lots(40)
    // Offices and flats right up to both sides of the old cut and over the hill at the portal.
    for (let s = -46; s < 74; s += 17)
      for (const sg of [-1, 1]) {
        const d = 13 + r() * 6,
          [x, z] = linePoint(s + r() * 3, sg * (11 + d / 2)),
          b = { x, z, w: 15, d, a: -LINE_YAW, front: false, main: false, bank: true }
        if (clearOf(2026, b, lots) && lots.fits(b, 1.5)) lots.add(b)
      }
    frontage(2026, lots, r, { width: [14, 26], depth: [14, 22] })
    infill(2026, lots, r, { spacing: 24, width: [14, 24], depth: [14, 24], density: () => 0.92 })
    for (const b of lots.list) {
      const near = Math.hypot(b.x + 40, b.z),
        hgt = b.bank ? 14 + r() * 16 : near < 350 ? 14 + r() * 44 : 10 + r() * 30
      // Lower near the line so the viaduct and station stay readable in wide views.
      const [ls, lo] = lineCoords(b.x, b.z),
        nearLine = ls > -60 && ls < 440 ? clamp((abs(lo) - 14) / 60) : 1
      b.h = min(hgt * (b.front && b.main ? 1.15 : 1), 16 + 50 * nearLine)
      b.kind = ['pale', 'warm', 'grey', 'curtain', 'pale', 'dark', 'curtainTeal'][floor(r() * 7)]
      const t = 0.9 + r() * 0.12
      b.tint = [t, t, t]
    }
    return lots
  })
}
export function cityNow(parent) {
  const g = group(parent)
  g.name = 'town now'
  const lots = lotsNow()
  const geo = keep('city-now-geo', () => {
    const acc = {},
      roof = new Acc(true),
      top = new Acc(true)
    for (const b of lots.list) {
      const a = (acc[b.kind] ??= new Acc(true))
      a.col = b.tint
      const c = [
          [b.x + b.w / 2, b.z],
          [b.x - b.w / 2, b.z],
          [b.x, b.z + b.d / 2],
          [b.x, b.z - b.d / 2],
        ].map(([x, z]) => terrainAt(x, z)),
        gy = min(...c) - 0.5
      roof.col = [1, 1, 1]
      orientedBlock(a, roof, b, gy, gy + b.h, gy)
      // Rooftop plant room on larger blocks.
      if (b.w > 16 && b.d > 16) {
        top.col = [0.95, 0.95, 0.95]
        orientedBlock(top, top, { ...b, w: b.w * 0.4, d: b.d * 0.35 }, gy + b.h, gy + b.h + 3.2, gy)
      }
    }
    const out = {}
    for (const [k, a] of Object.entries(acc)) out[k] = a.geometry()
    out.roof = roof.geometry()
    out.top = top.geometry()
    return out
  })
  for (const [k, geom] of Object.entries(geo)) meshOf(g, geom, k === 'roof' || k === 'top' ? roofNow() : nowFacade(k), 'city ' + k)
  return g
}
// Generic towers today: a 230 m tower on the old Toyoko East Building site (south of the line between the JR tracks
// and Meiji-dori), about 180 m between Meiji-dori and the portal, and a few others around the valley. Glass masses
// with setbacks and crowns, no logos.
export function nowTowers(parent) {
  const g = group(parent)
  g.name = 'towers'
  const geo = keep('towers-geo', () => {
    const glass = new Acc(true),
      teal = new Acc(true),
      pale = new Acc(true),
      roof = new Acc(true)
    const gy = (x0, x1, z0, z1) => min(terrainAt(x0, z0), terrainAt(x1, z0), terrainAt(x0, z1), terrainAt(x1, z1)) - 0.5
    const tower = (acc, [x0, x1, z0, z1], h, steps = []) => {
      const y0 = gy(x0, x1, z0, z1)
      let y = y0
      let box = [x0, x1, z0, z1]
      const tiers = [[h * (steps[0] ?? 1), 0], ...steps.slice(1).map((f, i) => [h * f, 3 + i * 3])]
      let prevTop = y0
      for (const [top, inset] of tiers) {
        const b = [box[0] + inset, box[1] - inset, box[2] + inset, box[3] - inset]
        acc.col = [1, 1, 1]
        blockBox(acc, roof, b[0], b[1], b[2], b[3], prevTop, y0 + top, y0)
        prevTop = y0 + top
      }
      return prevTop
    }
    const P = PLOTS_NOW
    // Podiums first, then shafts.
    tower(pale, P.podium230, 62)
    let t230 = tower(glass, P.tower230, 230, [0.88, 0.95, 1.0])
    // Crown: a slanted fin cluster above the roof.
    glass.col = [0.95, 1, 1]
    blockBox(glass, roof, P.tower230[0] + 10, P.tower230[1] - 10, P.tower230[2] + 10, P.tower230[3] - 10, t230, t230 + 8)
    tower(pale, P.podium180, 34)
    let t180 = tower(teal, P.tower180, 182, [0.82, 0.92, 1.0])
    teal.col = [1, 1, 1]
    blockBox(teal, roof, P.tower180[0] + 12, P.tower180[1] - 12, P.tower180[2] + 12, P.tower180[3] - 12, t180, t180 + 6)
    // Others (generic positions around the valley).
    tower(glass, [-14, 26, 268, 312], 180, [0.9, 1.0])
    tower(teal, [-222, -172, 398, 446], 179, [0.85, 1.0])
    tower(glass, [-380, -330, 362, 412], 184, [0.92, 1.0])
    tower(pale, [-312, -262, 126, 166], 103)
    tower(pale, [-330, -220, 0, 34], 92)
    tower(teal, [180, 226, 196, 236], 120, [0.9, 1.0])
    tower(glass, [-520, -470, -260, -214], 140, [0.9, 1.0])
    tower(pale, [520, 566, -200, -160], 110)
    tower(glass, [600, 650, 300, 344], 160, [0.9, 1.0])
    tower(teal, [-640, -596, 120, 160], 130)
    return { glass: glass.geometry(), teal: teal.geometry(), pale: pale.geometry(), roof: roof.geometry() }
  })
  meshOf(g, geo.glass, nowFacade('curtain'), 'towers glass')
  meshOf(g, geo.teal, nowFacade('curtainTeal'), 'towers teal')
  meshOf(g, geo.pale, nowFacade('pale'), 'towers podium')
  meshOf(g, geo.roof, roofNow(), 'towers roofs')
  return g
}
// The construction site on the old West Building plot (demolished after 2020): hoarding, a dug and partly framed
// site with a rising steel frame, two tower cranes and site cabins. The Ginza viaduct crosses it at 3rd-floor level.
export function construction(parent) {
  const g = group(parent),
    [x0, x1, z0, z1] = PLOTS_NOW.site,
    m = materials(),
    hoard = new Acc(),
    frame = new Acc(),
    cab = new Acc(),
    pit = new Acc()
  g.name = 'construction site'
  const gy = (x, z) => terrainAt(x, z)
  // Hoarding panels (3 m) around the plot.
  const edge = [[x0, z0], [x0, z1], [x1, z1], [x1, z0], [x0, z0]]
  for (let i = 0; i < 4; i++) {
    const [ax, az] = edge[i],
      [bx, bz] = edge[i + 1],
      L = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(L / 4)
    for (let k = 0; k < n; k++) {
      const xa = ax + ((bx - ax) * k) / n,
        za = az + ((bz - az) * k) / n,
        xb = ax + ((bx - ax) * (k + 1)) / n,
        zb = az + ((bz - az) * (k + 1)) / n,
        ya = gy(xa, za),
        yb = gy(xb, zb)
      hoard.wallV(xb, zb, xa, za, yb - 0.3, yb + 3, ya - 0.3, ya + 3)
      hoard.wallV(xa, za, xb, zb, ya - 0.3, ya + 3, yb - 0.3, yb + 3)
    }
  }
  meshOf(g, hoard.geometry(), keep('hoard-mat', () => new T.MeshStandardMaterial({ color: '#f2f3f1', roughness: 0.7 })), 'hoarding')
  // Dug floor (brown) and a concrete core with a steel frame rising on the west half.
  const base = gy((x0 + x1) / 2, (z0 + z1) / 2)
  pit.quad([x0 + 1, base + 0.05, z0 + 1], [x0 + 1, base + 0.05, z1 - 1], [x1 - 1, base + 0.05, z1 - 1], [x1 - 1, base + 0.05, z0 + 1], [0, 0], [0, 1], [1, 1], [1, 0])
  meshOf(g, pit.geometry(), keep('pit-mat', () => surface('brown_mud_02', { repeat: [1 / 3, 1 / 3], tint: '#b9a48c' })), 'site floor')
  const fx0 = x0 + 6,
    fx1 = x0 + 46,
    fz0 = z0 + 6,
    fz1 = z1 - 6,
    floors = 7
  for (let x = fx0; x <= fx1 + 0.1; x += 8)
    for (let z = fz0; z <= fz1 + 0.1; z += 8) {
      const [s, o] = lineCoords(x, z)
      if (abs(o) < 7 && s > 330 && s < 420) continue
      frame.box(x, base + (floors * 4.2) / 2, z, 0, 0.6, floors * 4.2, 0.6)
    }
  // Floor beams bay by bay (8 m). The Ginza line runs through the plot at 3rd-floor level, so beams that would cross
  // its corridor (|o| < 7) between the girder soffit and the top of a train are left out.
  const crossesLine = (xa, za, xb, zb, y) => {
    if (y < RAIL_Y - 3.2 || y > RAIL_Y + 5) return false
    for (let t = 0; t <= 1.001; t += 0.125) {
      const [s, o] = lineCoords(xa + (xb - xa) * t, za + (zb - za) * t)
      if (abs(o) < 7 && s > 320 && s < 430) return true
    }
    return false
  }
  const xEnd = fx0 + floor((fx1 - fx0) / 8 + 0.01) * 8,
    zEnd = fz0 + floor((fz1 - fz0) / 8 + 0.01) * 8
  for (let f = 1; f <= floors; f++) {
    const y = base + f * 4.2
    for (let z = fz0; z <= zEnd + 0.1; z += 8)
      for (let x = fx0; x < xEnd - 0.1; x += 8) if (!crossesLine(x, z, x + 8, z, y)) frame.box(x + 4, y, z, 0, 8.4, 0.5, 0.4)
    for (let x = fx0; x <= xEnd + 0.1; x += 8)
      for (let z = fz0; z < zEnd - 0.1; z += 8) if (!crossesLine(x, z, x, z + 8, y)) frame.box(x, y, z + 4, 0, 0.4, 0.5, 8.4)
  }
  meshOf(g, frame.geometry(), keep('frame-mat', () => new T.MeshStandardMaterial({ color: '#d0623e', roughness: 0.7 })), 'steel frame')
  // The concrete core stands north of the line (the line crosses the plot at about z 40-56).
  const core = new Acc()
  core.box(x0 + 26, base + 18, z0 + 12, 0, 10, 36, 12)
  meshOf(g, core.geometry(), m.concreteNow, 'concrete core')
  // Tower cranes.
  const crane = (cx, cz, h, turn) => {
    const c = new Acc(),
      y = gy(cx, cz)
    c.box(cx, y + h / 2, cz, 0, 1.8, h, 1.8)
    const ca = cos(turn),
      sa = sin(turn)
    c.box(cx + ca * 16, y + h + 0.6, cz - sa * 16, turn, 46, 1.2, 1.4)
    c.box(cx - ca * 9, y + h + 0.6, cz + sa * 9, turn, 12, 1.2, 1.4)
    c.box(cx - ca * 13, y + h - 0.8, cz + sa * 13, turn, 3.5, 2.6, 2.6)
    c.box(cx, y + h + 3.5, cz, 0, 1.2, 6, 1.2)
    c.box(cx + ca * 2, y + h - 1.2, cz - sa * 2, turn, 3, 2.4, 2.4)
    return c
  }
  const cr = new Acc()
  for (const c of [crane(x0 + 14, z0 + 12, 64, 0.6), crane(x1 - 18, z1 - 10, 58, 2.4)]) {
    cr.p.push(...c.p)
    cr.uv.push(...c.uv)
  }
  meshOf(g, cr.geometry(), keep('crane-mat', () => new T.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.5, metalness: 0.2 })), 'tower cranes')
  const stripes = new Acc()
  for (const [cx, cz, h] of [[x0 + 14, z0 + 12, 64], [x1 - 18, z1 - 10, 58]])
    for (let y = 6; y < h; y += 12) stripes.box(cx, gy(cx, cz) + y, cz, 0, 1.86, 3, 1.86)
  meshOf(g, stripes.geometry(), keep('crane-red', () => new T.MeshStandardMaterial({ color: '#d8493a', roughness: 0.6 })), 'crane bands')
  // Site cabins stacked by the east hoarding.
  for (let k = 0; k < 4; k++) cab.box(x1 - 6, base + 1.3 + floor(k / 2) * 2.7, z0 + 8 + (k % 2) * 6.2, 0, 2.6, 2.6, 6)
  meshOf(g, cab.geometry(), keep('cab-mat', () => new T.MeshStandardMaterial({ color: '#dfe7ea', roughness: 0.8 })), 'site cabins')
  // Temporary supports under the Ginza deck across the site.
  const sup = new Acc()
  for (const s of [346, 365, 384]) {
    for (const o of [-3.6, 3.6]) {
      const [x, z] = linePoint(s, o)
      sup.box(x, (gy(x, z) + RAIL_Y - 2) / 2, z, LINE_YAW, 0.8, RAIL_Y - 2 - gy(x, z), 0.8)
    }
  }
  meshOf(g, sup.geometry(), m.steelNow, 'temporary supports')
  return shadows(g)
}
// Buses in the east terminal and cars on Meiji-dori, Aoyama-dori and Miyamasu-zaka (static, neutral colours).
export function traffic(parent) {
  const g = group(parent)
  g.name = 'traffic'
  const body = new Acc(true),
    glass = new Acc(),
    r = seeded(505)
  const vehicle = (x, z, yaw, L, W, H, color, bus = false) => {
    const y = terrainAt(x, z)
    body.col = color
    body.box(x, y + 0.35 + (H - 0.35) / 2, z, yaw, L, H - 0.35, W)
    const c = cos(yaw),
      s = sin(yaw)
    if (bus) glass.box(x, y + H * 0.66, z, yaw, L - 0.6, H * 0.32, W + 0.04)
    else {
      body.box(x - c * 0.3, y + H + 0.35, z + s * 0.3, yaw, L * 0.55, 0.7, W * 0.92)
      glass.box(x - c * 0.3, y + H + 0.33, z + s * 0.3, yaw, L * 0.5, 0.5, W * 0.95)
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * L * 0.33,
        lz = sz * W * 0.48
      glass.box(x + lx * c + lz * s, y + 0.35, z - lx * s + lz * c, yaw, 0.7, 0.7, 0.25)
    }
  }
  // Buses in the terminal bays (white with a blue-grey window band; generic).
  for (let k = 0; k < 6; k++) vehicle(46 + (k % 2) * 8, -22 + k * 6.5, -0.12, 10.5, 2.5, 3.1, [0.96, 0.97, 0.98], true)
  // Cars along the lanes of the main streets.
  const colors = [[0.95, 0.95, 0.96], [0.2, 0.22, 0.26], [0.75, 0.2, 0.2], [0.85, 0.85, 0.88], [0.25, 0.4, 0.7], [0.95, 0.8, 0.25], [0.35, 0.36, 0.4]]
  for (const id of ['meiji', 'aoyama', 'miyamasu', 'dogenzaka']) {
    const st = STREETS.find((v) => v.id === id)
    for (const lane of [-4.8, -1.6, 1.6, 4.8]) {
      if (abs(lane) > (st.w - 2 * st.walk) / 2 - 1) continue
      const pts = offsetLine(st.pts, lane)
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i],
          [bx, bz] = pts[i + 1],
          L = Math.hypot(bx - ax, bz - az),
          yaw = -Math.atan2(bz - az, bx - ax) + (lane > 0 ? PI : 0)
        for (let t = r() * 30; t < L; t += 22 + r() * 40) {
          const x = ax + ((bx - ax) * t) / L,
            z = az + ((bz - az) * t) / L
          if (abs(x) > 600 || z < -560 || z > 500) continue
          if (Math.hypot(x + 183, z + 41) < 30) continue
          if (r() < 0.12) vehicle(x, z, yaw, 10.5, 2.5, 3.1, [0.96, 0.97, 0.98], true)
          else vehicle(x, z, yaw, 4.4, 1.75, 1.0, colors[floor(r() * colors.length)])
        }
      }
    }
  }
  meshOf(g, body.geometry(), keep('car-mat', () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 })), 'vehicles')
  meshOf(g, glass.geometry(), keep('car-glass', () => new T.MeshStandardMaterial({ color: '#34404c', roughness: 0.3 })), 'vehicle glass')
  // Bus shelters along the terminal islands.
  const sh = new Acc()
  for (let k = 0; k < 3; k++) {
    const z = -28 + k * 12
    sh.box(36, terrainAt(36, z) + 2.9, z, -0.12, 3.2, 0.25, 10)
    for (const dz of [-4, 4]) sh.box(36, terrainAt(36, z) + 1.45, z + dz, 0, 0.2, 2.9, 0.2)
  }
  const isl = new Acc()
  isl.box(37, terrainAt(37, -14) + 0.08, -14, -0.12, 4, 0.3, 36)
  meshOf(g, sh.geometry(), materials().white, 'bus shelters')
  meshOf(g, isl.geometry(), materials().platform, 'bus islands')
  return shadows(g)
}

// ---------- the far ring ----------
// Outside the painted valley: houses and tree clumps (1938) or mid-rise blocks (today), sparser and larger with
// distance, out to about 1.7 km, plus a few distant tower masses today. Fog takes the rest.
export function farRing(parent, era) {
  const g = group(parent)
  g.name = 'far ring'
  const geo = keep('ring-' + era, () => {
    const r = seeded(era === 1938 ? 771 : 772),
      out = {}
    if (era === 1938) {
      // Rows of two-storey houses under long hipped roofs, between clumps of trees: fewer, bigger shapes than the
      // valley, so the distance reads calm.
      const acc = accumulators({ walls: ['house', 'plaster'], roofs: ['blue', 'dark'] }),
        trees = []
      for (let ring = 0; ring < 30; ring++) {
        const R = 750 + ring * 34 + ring * ring * 0.9,
          n = floor((2 * PI * R) / (30 + ring * 2.2))
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 2 * PI + r() * 0.05,
            x = cos(a) * R * 1.05 + (r() - 0.5) * 14,
            z = sin(a) * R * 0.95 - 30 + (r() - 0.5) * 14
          if (inCanvas(x, z, -8)) continue
          const wood = 0.5 + 0.5 * sin(a * 7.3 + ring * 0.6) * cos(a * 3.1 - ring * 0.2)
          if (r() < 0.25 + 0.35 * wood) {
            for (let k = 0; k < 3; k++) trees.push([x + (r() - 0.5) * 16, z + (r() - 0.5) * 16, 4.5 + r() * 4 + ring * 0.12, r() < 0.15 ? 'conifer' : 'broad'])
            continue
          }
          const big = 1 + ring * 0.03,
            b = { x, z, w: (16 + r() * 18) * big, d: (8 + r() * 4) * big, a: -a + PI / 2 + (r() - 0.5) * 0.3 }
          building(acc, b, 5.8 + (r() < 0.2 ? 3 : 0), 'hip', r() < 0.7 ? 'house' : 'plaster', null, r() < 0.7 ? 'blue' : 'dark', [1, 1, 1], [1, 1, 1])
        }
      }
      for (const [k, a] of Object.entries(acc.walls)) out['w:' + k] = a.geometry()
      for (const [k, a] of Object.entries(acc.roofs)) out['r:' + k] = a.geometry()
      out.trees = trees
    } else {
      const acc = {},
        roof = new Acc(true)
      for (let ring = 0; ring < 34; ring++) {
        const R = 770 + ring * 30 + ring * ring * 0.6,
          n = floor((2 * PI * R) / (34 + ring * 2.5))
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 2 * PI + r() * 0.04,
            x = cos(a) * R * 1.05 + (r() - 0.5) * 20,
            z = sin(a) * R * 0.95 - 30 + (r() - 0.5) * 20
          if (inCanvas(x, z, -10)) continue
          const kind = ['pale', 'warm', 'grey', 'curtain', 'pale', 'dark'][floor(r() * 6)],
            ac = (acc[kind] ??= new Acc(true)),
            w = 18 + r() * 16 + ring * 0.6,
            d = 16 + r() * 14 + ring * 0.6,
            h = 14 + r() * 40 + (r() < 0.06 ? 60 + r() * 60 : 0),
            b = { x, z, w, d, a: r() * PI },
            y0 = terrainAt(x, z) - 1
          ac.col = [1, 1, 1]
          roof.col = [1, 1, 1]
          orientedBlock(ac, roof, b, y0, y0 + h, y0)
        }
      }
      for (const [k, a] of Object.entries(acc)) out[k] = a.geometry()
      out.roof = roof.geometry()
    }
    return out
  })
  for (const [k, v] of Object.entries(geo)) {
    if (k === 'trees') continue
    if (era === 1938) {
      const [t, kind] = k.split(':')
      meshOf(g, v, t === 'w' ? wallMat(kind) : roofMat(kind), 'ring ' + k)
    } else meshOf(g, v, k === 'roof' ? roofNow() : nowFacade(k), 'ring ' + k)
  }
  if (geo.trees) plantTrees(g, geo.trees, PAL_1938)
  return g
}
