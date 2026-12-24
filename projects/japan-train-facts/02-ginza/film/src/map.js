// The Subway on the Third Floor · two real north-up maps drawn on textured planes, each in its own scene.
//   wideMap()     Omotesando to Shibuya (OSM over a stepped GSI elevation tint with a soft hillshade).
//   stationMap()  close-up of Shibuya station (OSM streets, JR tracks, building outlines, today's Ginza tracks).
// Every map lies on y = 0 inside a pivot group that can tip about the map's east-west centre line, so a shot can
// stand it up toward vertical, and swing() gives the planned move from top-down to edge-on looking north. Layers
// are separate meshes with their own opacity. Labels, dots, pins, the north arrow, scale bar and attribution are
// drawn crisp in the 2D overlay (fx), at the projected map points. The boards are finite (wide 2360 x 3520 m,
// station 640 x 920 m): top-down views stay inside them; tipped and oblique views show the board's edge against a
// closed backdrop (sky over a sand floor, or a warm studio gradient), never a void.
// Frame: metres, x east, z south, from O = 35.6591 N 139.70258 E (1 deg lat 110950 m, 1 deg lon 90450.6 m).
import { T, F, fx, screen, PI, clamp, cached, V, cam } from './world.js'
import { realWorld } from './photoreal.js'
import { skyDome } from './cartoon.js'
import { STRATA, GRAIN_UV, sectionGrain } from './section.js'
import MD from './map-data.js'

// ---------- shared set frame ----------
export const LINE_A = [188.8, -58.9], // tunnel portal on the Miyamasu-zaka slope
  LINE_B = [-153.8, 41.1], // Tamaden Building (old terminus)
  RAIL_Y = 26.2, // rail top along the open cut, viaduct and old station (never printed)
  PLATFORM_Y = 27.3 // old platform surface (never printed)
export const ORIGIN = { lat: 35.6591, lon: 139.70258 },
  M_LAT = 110950,
  M_LON = 90450.6
export const xz = (lat, lon) => [(lon - ORIGIN.lon) * M_LON, -(lat - ORIGIN.lat) * M_LAT]
export const latlon = ([x, z]) => ({ lat: ORIGIN.lat - z / M_LAT, lon: ORIGIN.lon + x / M_LON })
// A map point: [x, z] in local metres, or { lat, lon }.
export const pt = (p) => (Array.isArray(p) ? p : xz(p.lat, p.lon))
export const ATTRIBUTION = '© OpenStreetMap contributors · elevation: GSI'

// Places (local metres). Stations from story/research.json; road anchors sit on the OSM road centre lines.
export const P = {
  omotesando: xz(35.66523, 139.712393), // Omotesando station (1938: Aoyama Rokuchome)
  shibuya: xz(35.6587, 139.7009), // old Shibuya terminus (Tamaden Building, west of the JR tracks)
  // Old platforms (1938-2019): on the old alignment (LINE_A to LINE_B) 130 m west, along the line, of the 2020
  // platform centre, i.e. about 16 m west of the JR tracks centreline, on the deck between the JR tracks and the
  // Tamaden Building's east face (35.658808 N, 139.701210 E). MLIT: the station moved 130 m east (停車場位置を東へ
  // 130m移設); Railway Gazette: about 130 m east. The dot is 128 m from newStation and 130.5 m from newPlatform, so a
  // bracket between the dots honestly spans 'about 130 m'. (The JR centreline point on the line is P.jrLine.)
  oldStation: [-123.9, 32.4],
  jrLine: [-108.5, 27.7], // JR Yamanote tracks centreline on the old alignment (35.65885 N, 139.70138 E)
  newStation: xz(35.6591, 139.70258), // 2020 station over Meiji-dori (O)
  newPlatform: [4.0, 6.6], // centre of the 2020 island platform (OSM way 759134298)
  portal: LINE_A,
  tamaden: LINE_B,
  confluence: MD.rivers.confluence, // Shibuya and Uda rivers meet (OSM culverts)
  miyamasuUe: xz(35.66016, 139.70592), // top of Miyamasu-zaka (Aoyama-dori junction)
  miyamasuShita: xz(35.65954, 139.70237), // foot of Miyamasu-zaka (Meiji-dori junction)
  aoyamaDori: [560, -325], // on Aoyama-dori over the tunnel, plateau
  miyamasuZaka: [150, -84], // on Miyamasu-zaka, mid-slope
  meijiDori: [-27, -330], // on Meiji-dori north of the station (wide map)
  meijiDoriStation: [-20, -150], // on Meiji-dori north of the 2020 station (station map)
  dogenzaka: [-330, 150], // on Dogenzaka
  jrTracks: [-105, -260], // on the JR corridor north of the station
}

export const COL = {
  ink: '#20192a',
  paper: '#f4ecd9',
  orange: '#f39a1e', // Ginza Line
  casing: '#2a1f2e',
  river: '#2a62d6',
  riverCase: '#f2fbff',
  road: '#fffaf0',
  roadCase: '#7a5a40',
  rail: '#4b4453',
  railCase: '#fff8e8',
  pin: '#f39a1e',
  old: '#e8574a',
  new: '#f39a1e',
}

// Stepped tint: bands every STEP m from H0, colour by band mid height, warm on the Aoyama plateau, teal below.
const H0 = 12.5,
  STEP = 2.5,
  NBANDS = 11
const RAMP = [
  [13, '#3e9a9c'],
  [15, '#4fb0a6'],
  [17, '#6cc0a2'],
  [19, '#8acb9b'],
  [21, '#a6d494'],
  [23, '#c2da92'],
  [25, '#d9de98'],
  [27, '#e8dfa0'],
  [29, '#f1dca2'],
  [31, '#f4d597'],
  [33, '#f3c985'],
  [35, '#eebb72'],
  [37, '#e6ab62'],
  [39, '#dc9b56'],
]
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
function rampAt(h) {
  if (h <= RAMP[0][0]) return rgb(RAMP[0][1])
  for (let i = 1; i < RAMP.length; i++)
    if (h <= RAMP[i][0]) {
      const a = rgb(RAMP[i - 1][1]),
        b = rgb(RAMP[i][1]),
        t = (h - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0])
      return a.map((v, k) => v + (b[k] - v) * t)
    }
  return rgb(RAMP[RAMP.length - 1][1])
}
export const BANDS = Array.from({ length: NBANDS }, (_, b) => rampAt(H0 + STEP * (b + 0.5)))

// ---------- data ----------
function heights(G) {
  const bin = atob(G.dm),
    n = G.nx * G.nz,
    h = new Float32Array(n)
  for (let i = 0; i < n; i++) h[i] = (bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)) / 10
  return h
}
// Separable Gaussian blur of a grid (sigma in cells). The DEM's small pads, cuts and embankments go; the plateau,
// the slopes and the valley floors stay.
function blurred(G, h, sigma) {
  if (!sigma) return h
  const { nx, nz } = G,
    r = Math.ceil(sigma * 3),
    k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))),
    sum = k.reduce((a, b) => a + b),
    tmp = new Float32Array(nx * nz),
    out = new Float32Array(nx * nz)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      let v = 0
      for (let t = -r; t <= r; t++) v += k[t + r] * h[j * nx + Math.min(nx - 1, Math.max(0, i + t))]
      tmp[j * nx + i] = v / sum
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      let v = 0
      for (let t = -r; t <= r; t++) v += k[t + r] * tmp[Math.min(nz - 1, Math.max(0, j + t)) * nx + i]
      out[j * nx + i] = v / sum
    }
  return out
}
// Catmull-Rom weights for a fractional offset t.
function cr(t) {
  const t2 = t * t,
    t3 = t2 * t
  return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2]
}
// Heights resampled to a W x H raster at s px per metre over the grid's extent (separable bicubic).
function raster(G, h, s) {
  const W = Math.round((G.x1 - G.x0) * s),
    H = Math.round((G.z1 - G.z0) * s),
    taps = (n, N, off) => {
      const idx = new Int32Array(n * 4),
        wt = new Float32Array(n * 4)
      for (let i = 0; i < n; i++) {
        const g = ((i + 0.5) / s) / G.step,
          i0 = Math.floor(g),
          w = cr(g - i0)
        for (let k = 0; k < 4; k++) {
          idx[i * 4 + k] = Math.min(N - 1, Math.max(0, i0 - 1 + k))
          wt[i * 4 + k] = w[k]
        }
      }
      return [idx, wt]
    }
  const [xi, xw] = taps(W, G.nx),
    [zi, zw] = taps(H, G.nz),
    rows = new Float32Array(G.nz * W)
  for (let r = 0; r < G.nz; r++)
    for (let i = 0; i < W; i++) {
      let v = 0
      for (let k = 0; k < 4; k++) v += xw[i * 4 + k] * h[r * G.nx + xi[i * 4 + k]]
      rows[r * W + i] = v
    }
  const out = new Float32Array(W * H)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let v = 0
      for (let k = 0; k < 4; k++) v += zw[j * 4 + k] * rows[zi[j * 4 + k] * W + i]
      out[j * W + i] = v
    }
  return { W, H, s, v: out }
}
// Bilinear height at a local point from a grid.
export function heightAt(G, h, [x, z]) {
  const gx = Math.min(G.nx - 1.001, Math.max(0, (x - G.x0) / G.step)),
    gz = Math.min(G.nz - 1.001, Math.max(0, (z - G.z0) / G.step)),
    i = Math.floor(gx),
    j = Math.floor(gz),
    fx_ = gx - i,
    fz = gz - j,
    at = (a, b) => h[b * G.nx + a]
  return (at(i, j) * (1 - fx_) + at(i + 1, j) * fx_) * (1 - fz) + (at(i, j + 1) * (1 - fx_) + at(i + 1, j + 1) * fx_) * fz
}

// ---------- painting ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const q = c.getContext('2d')
  q.lineJoin = q.lineCap = 'round'
  draw(q, c)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
// Painter for an extent at s px per metre.
function frameOf(E, s) {
  const cx = (x) => (x - E.x0) * s,
    cy = (z) => (z - E.z0) * s
  return {
    W: Math.round((E.x1 - E.x0) * s),
    H: Math.round((E.z1 - E.z0) * s),
    stroke(q, pts) {
      q.beginPath()
      pts.forEach(([x, z], i) => (i ? q.lineTo(cx(x), cy(z)) : q.moveTo(cx(x), cy(z))))
      q.stroke()
    },
    fill(q, pts) {
      q.beginPath()
      pts.forEach(([x, z], i) => (i ? q.lineTo(cx(x), cy(z)) : q.moveTo(cx(x), cy(z))))
      q.closePath()
      q.fill()
    },
  }
}
// Stepped bands with a fine anti-aliased contour at every step.
function paintTint(G, h, s, { mute = 0, line = 0.12 } = {}) {
  const R = raster(G, h, s),
    { W, H, v } = R,
    paper = rgb(COL.paper)
  return canvasTexture(W, H, (q) => {
    const img = q.createImageData(W, H),
      d = img.data,
      lw = 0.9 // contour half-width in pixels
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const k = j * W + i,
          hv = v[k],
          hn = (hv - H0) / STEP,
          b = Math.min(NBANDS - 1, Math.max(0, Math.floor(hn))),
          c = BANDS[b],
          gx = v[k + (i < W - 1 ? 1 : 0)] - v[k - (i > 0 ? 1 : 0)],
          gz = v[k + (j < H - 1 ? W : 0)] - v[k - (j > 0 ? W : 0)],
          grad = Math.hypot(gx, gz) / 2 / STEP + 1e-6, // band units per pixel
          fr = hn - Math.floor(hn),
          dist = Math.min(fr, 1 - fr) / grad, // pixels to the nearest step
          inRange = hn > 0 && hn < NBANDS,
          e = inRange ? clamp(1 - (dist - lw) / 1) : 0,
          dark = 1 - line * e,
          o = k * 4
        for (let n = 0; n < 3; n++) d[o + n] = (c[n] + (paper[n] - c[n]) * mute) * dark
        d[o + 3] = 255
      }
    q.putImageData(img, 0, 0)
  })
}
// Soft hillshade, light from the north-west: cool violet on slopes facing away, warm cream on slopes facing it.
function paintShade(G, h, s, { exaggerate = 6, blur = 3, dark = 2.6, light = 1.6 } = {}) {
  const { nx, nz, step } = G,
    alt = (40 * PI) / 180,
    L = [-Math.cos(alt) / Math.SQRT2, Math.sin(alt), -Math.cos(alt) / Math.SQRT2],
    small = document.createElement('canvas')
  small.width = nx
  small.height = nz
  const sq = small.getContext('2d'),
    img = sq.createImageData(nx, nz),
    d = img.data,
    at = (i, j) => h[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))],
    cool = rgb('#4e5aa6'),
    warm = rgb('#fff6dc')
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const dx = ((at(i + 1, j) - at(i - 1, j)) / (2 * step)) * exaggerate,
        dz = ((at(i, j + 1) - at(i, j - 1)) / (2 * step)) * exaggerate,
        n = Math.hypot(dx, 1, dz),
        sh = (-dx * L[0] + L[1] - dz * L[2]) / n - L[1],
        o = (j * nx + i) * 4,
        c = sh < 0 ? cool : warm
      d[o] = c[0]
      d[o + 1] = c[1]
      d[o + 2] = c[2]
      d[o + 3] = 255 * Math.min(sh < 0 ? 0.42 : 0.3, sh < 0 ? -sh * dark : sh * light)
    }
  sq.putImageData(img, 0, 0)
  const f = frameOf(G, s)
  return canvasTexture(f.W, f.H, (q) => {
    q.imageSmoothingEnabled = true
    q.imageSmoothingQuality = 'high'
    q.filter = 'blur(' + blur + 'px)'
    q.drawImage(small, 0, 0, f.W, f.H)
    q.filter = 'none'
  })
}
// Glow over the ground inside a height range, weighted around a focus, with a brighter rim at the edge. Optional:
// wash (a colour laid over everything outside the lit ground, washAlpha strong) and ink (a faint dark line just
// outside the rim, on the higher side) to crisp the boundary. Layers are composited over one another per pixel.
function paintGlow(G, h, s, { inside, edge, focus, fill, rim, alpha = 0.5, blur = 2, rimAlpha = 0.85, rimWidth = 0.35, wash, washAlpha = 0, ink = 0, inkOffset = 0.5 }) {
  const R = raster(G, h, s),
    { W, H, v } = R,
    cf = rgb(fill),
    cr_ = rgb(rim),
    cw = rgb(wash ?? fill),
    ck = rgb(COL.ink)
  return canvasTexture(W, H, (q) => {
    const tmp = document.createElement('canvas')
    tmp.width = W
    tmp.height = H
    const tq = tmp.getContext('2d'),
      img = tq.createImageData(W, H),
      d = img.data,
      col = [0, 0, 0]
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const k = j * W + i,
          x = G.x0 + (i + 0.5) / s,
          z = G.z0 + (j + 0.5) / s,
          w = focus(x, z),
          m = inside(v[k]) * w
        let a = 0
        col[0] = col[1] = col[2] = 0
        // premultiplied 'over': each layer (c, alpha) goes on top of what is there
        const over = (c, al) => {
          if (al <= 0) return
          for (let n = 0; n < 3; n++) col[n] = c[n] * al + col[n] * (1 - al)
          a = al + a * (1 - al)
        }
        over(cw, washAlpha * (1 - m))
        over(cf, alpha * m)
        if (ink) over(ck, ink * Math.exp(-(((v[k] - edge - inkOffset) / 0.3) ** 2)) * w)
        over(cr_, rimAlpha * Math.exp(-(((v[k] - edge) / rimWidth) ** 2)) * w)
        const o = k * 4
        for (let n = 0; n < 3; n++) d[o + n] = a > 0 ? col[n] / a : 0
        d[o + 3] = 255 * a
      }
    tq.putImageData(img, 0, 0)
    q.filter = 'blur(' + blur + 'px)'
    q.drawImage(tmp, 0, 0)
    q.filter = 'none'
  })
}
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function segDist([x, z], [ax, az], [bx, bz]) {
  const dx = bx - ax,
    dz = bz - az,
    t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
  return Math.hypot(x - ax - t * dx, z - az - t * dz)
}

// ---------- meshes ----------
function layerPlane(parent, E, tex, y, order, opt = {}) {
  const g = new T.PlaneGeometry(E.x1 - E.x0, E.z1 - E.z0)
  g.rotateX(-PI / 2)
  g.translate((E.x0 + E.x1) / 2, y, (E.z0 + E.z1) / 2)
  const m = new T.MeshBasicMaterial({
    map: tex,
    color: opt.color ?? 0xffffff,
    transparent: opt.transparent ?? true,
    depthWrite: opt.transparent === false,
    toneMapped: false,
    fog: false,
  })
  const o = new T.Mesh(g, m)
  o.renderOrder = order
  o.userData.noAO = true
  parent.add(o)
  return o
}
// The board under the paper: its sides show as a thin edge when the map tips edge-on, its underside as the back.
function slab(parent, E, thick) {
  const o = new T.Mesh(
    new T.BoxGeometry(E.x1 - E.x0, thick, E.z1 - E.z0),
    new T.MeshBasicMaterial({ color: '#d2bc93', toneMapped: false, fog: false }),
  )
  o.position.set((E.x0 + E.x1) / 2, -0.8 - thick / 2, (E.z0 + E.z1) / 2)
  o.renderOrder = 0
  o.userData.noAO = true
  parent.add(o)
  return o
}
// ---------- the ground under and around the wide map (opt.earth) ----------
// The map is the top face of a block of earth: under the board (the tan slab) the block's south face is cut as the
// soil strata, so as the camera swings down to look north the strata rise into the lower frame instead of an empty
// floor, and at the edge-on end the face fills everything below the horizon. The face repeats the cross-section's
// soil under the datum exactly as the section-wide camera sees it at the hard cut (503): spec.view and spec.mPerPx
// are the map's landing view (camera level, fov 50), spec.sectionX and spec.sectionWidth the section's opening
// framing (centre x and width in board units, datum on the frame's centre row). A face point at map (x, y) lands on
// the same output pixel as section point X = sectionX + (x - view x)·R, Y = y·R, so the strata boundaries (STRATA),
// their grain (sectionGrain, at the same world UVs) and the rendered colours match across the cut.
// Colours: painted flat, set so the map renders the section's soil under the datum as rendered at 503 (medians of
// the deep1, deep2 and deep3 bands, about 232,157,81 / 185,118,74 / 139,89,56; the map's frame comes out about 3 %
// darker than painted, so each is lifted by that).
export const EARTH_COLS = { deep1: '#eda051', deep2: '#bd784a', deep3: '#8e5a38' }
const whiteMap = () =>
  cached('map:white', () => {
    const c = document.createElement('canvas')
    c.width = c.height = 4
    const q = c.getContext('2d')
    q.fillStyle = '#fff'
    q.fillRect(0, 0, 4, 4)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  })
// A colour drawn exactly as painted (the white map keeps the cartoon pass from lifting a flat colour).
const painted = (color) => new T.MeshBasicMaterial({ color, map: whiteMap(), toneMapped: false, fog: false })
function earthBlock(parent, E, spec, slabBottom) {
  const tan = Math.tan((50 * PI) / 360),
    d = (spec.mPerPx * 1280) / (2 * tan),
    camZ = spec.view[1] + d,
    sFace = (spec.mPerPx * (camZ - E.z1)) / d, // metres per output px on the face at the landing view
    R = spec.sectionWidth / 720 / sFace, // section units per map metre on the face
    X = (x) => spec.sectionX + (x - spec.view[0]) * R,
    depth = spec.depth ?? 1400,
    zf = E.z1 + 0.3, // just in front of the slab's south face
    g = new T.Group()
  g.name = 'map earth block'
  // The body (only its south face is ever seen; the rest closes the block).
  const body = new T.Mesh(new T.BoxGeometry(E.x1 - E.x0, depth - slabBottom, E.z1 - E.z0), painted(EARTH_COLS.deep3))
  body.position.set((E.x0 + E.x1) / 2, -(depth + slabBottom) / 2, (E.z0 + E.z1) / 2)
  g.add(body)
  // A band of the face between two boundaries (map metres, negative down), every 4 m across.
  const band = (top, bottom, color) => {
    const pos = [],
      idx = [],
      n = Math.ceil((E.x1 - E.x0) / 4)
    for (let i = 0; i <= n; i++) {
      const x = E.x0 + ((E.x1 - E.x0) * i) / n
      pos.push(x, top(x), zf, x, bottom(x), zf)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    g.add(new T.Mesh(geo, painted(color)))
  }
  const b2 = (x) => STRATA.deep2(X(x)) / R,
    b3 = (x) => STRATA.deep3(X(x)) / R
  band(() => -slabBottom, b2, EARTH_COLS.deep1)
  band(b2, b3, EARTH_COLS.deep2)
  band(b3, () => -depth, EARTH_COLS.deep3)
  // The section's painted grain at the same world UVs (UV = section units · GRAIN_UV), at 0.6 opacity: the section's
  // pipeline renders its grain at about 0.6 of the map's contrast (blotch layer std 2.3 against 3.8 at the cut).
  const grain = new T.PlaneGeometry(E.x1 - E.x0, depth - slabBottom)
  grain.translate((E.x0 + E.x1) / 2, -(depth + slabBottom) / 2, zf + 0.3)
  const p = grain.attributes.position,
    uv = grain.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, X(p.getX(i)) * GRAIN_UV, p.getY(i) * R * GRAIN_UV)
  const gm = new T.Mesh(grain, new T.MeshBasicMaterial({ map: sectionGrain(), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, fog: false }))
  gm.renderOrder = 0.5
  g.add(gm)
  for (const o of g.children) o.userData.noAO = true
  parent.add(g)
  return g
}
// The land beyond the board's north, west and east edges (the south edge is the cut face): the board's own paper,
// tint and hillshade mirrored across each edge (no roads, rails or labels: only the lie of the land), out to 30 km,
// under a haze that thickens with distance from the board to the sky's horizon colour, so while the board tips its
// far edge reads as land going on to the horizon, never a board edge over an empty floor. The mirrored tint is laid
// on paler than the board's (the teal valleys under a blue haze read as lakes at full strength), and the haze, a
// touch paler than the sky's horizon, starts a little inside the board (margin) to soften where the streets end;
// set its strength with map.haze(k) (0 while top-down). A layer with feather (metres) starts at its board strength
// (alpha 1) on the board's edge and eases to its own opacity over that distance, so the paler tint and hillshade
// carry on from the board's without a step along the edge.
const APRON = 30000,
  EDGE_FADE = 450, // metres inside the board's far edges over which the lines fade out as it tips (wideMap)
  SKY_SOFT = 0.05 // the wide map's dome: elevation sine below which the horizon ramp is softened (skyDome soft)
// Edge feathers: scale a material's alpha by a GLSL expression of sd, the signed distance (metres) of the fragment
// past the nearest of the board's north, west and east edges (negative inside the board, positive beyond; the south
// edge is the earth block's cut face and is left alone). sd comes from the mesh's own x, z: every layer, ribbon and
// apron plane sits untransformed in map metres. uniforms: shared { value } objects the expression reads (floats).
function feather(m, E, key, glsl, uniforms = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { edgeBox: { value: new T.Vector4(E.x0, E.x1, E.z0, E.z1) } })
    sh.vertexShader = 'varying vec2 vEdgeXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vEdgeXZ = position.xz;')
    sh.fragmentShader =
      'uniform vec4 edgeBox; varying vec2 vEdgeXZ;\n' +
      Object.keys(uniforms)
        .map((u) => 'uniform float ' + u + ';\n')
        .join('') +
      sh.fragmentShader.replace(
        '#include <alphamap_fragment>',
        '#include <alphamap_fragment>\n  { float sd = max(max(edgeBox.x - vEdgeXZ.x, vEdgeXZ.x - edgeBox.y), edgeBox.z - vEdgeXZ.y);\n    diffuseColor.a *= ' + glsl + '; }',
      )
  }
  m.customProgramCacheKey = () => 'map-feather:' + key
  m.needsUpdate = true
  return m
}
function apron(parent, E, layers, { margin = 500, reach = 7000, horizon = '#b4c1e6' } = {}) {
  const g = new T.Group()
  g.name = 'map apron'
  const W = E.x1 - E.x0,
    H = E.z1 - E.z0,
    rects = [
      [-APRON, APRON, -APRON, E.z0], // north
      [-APRON, E.x0, E.z0, E.z1], // west
      [E.x1, APRON, E.z0, E.z1], // east
    ]
  for (const { tex, y, order, color, opaque, opacity = 1, feather: fw } of layers) {
    let t = null
    if (tex) {
      t = tex.clone()
      t.wrapS = t.wrapT = T.MirroredRepeatWrapping
      t.needsUpdate = true
    }
    const m = new T.MeshBasicMaterial({ map: t, color: color ?? 0xffffff, transparent: !opaque, opacity, depthWrite: !!opaque, toneMapped: false, fog: false })
    if (fw) feather(m, E, 'apron:' + opacity + ':' + fw, `mix(${(1 / opacity).toFixed(5)}, 1.0, smoothstep(0.0, ${fw.toFixed(1)}, sd))`)
    for (const [x0, x1, z0, z1] of rects) {
      const geo = new T.PlaneGeometry(x1 - x0, z1 - z0)
      geo.rotateX(-PI / 2)
      geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2)
      const p = geo.attributes.position,
        uv = geo.attributes.uv
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - E.x0) / W, (E.z1 - p.getZ(i)) / H)
      const o = new T.Mesh(geo, m)
      o.renderOrder = order
      o.userData.noAO = true
      g.add(o)
    }
  }
  // The haze: alpha by the signed distance past the nearest of the north, west and east edges.
  const hazeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { colour: { value: new T.Color(horizon) }, k: { value: 0 }, box: { value: new T.Vector4(E.x0, E.x1, E.z0, E.z1) }, ramp: { value: new T.Vector2(margin, reach) } },
    vertexShader: 'varying vec2 vXZ; void main(){ vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 colour; uniform float k; uniform vec4 box; uniform vec2 ramp; varying vec2 vXZ;',
      'void main(){',
      '  float sd = max(max(box.x - vXZ.x, vXZ.x - box.y), box.z - vXZ.y);',
      '  float a = 0.3 * smoothstep(-ramp.x, 0.0, sd) + 0.7 * smoothstep(0.0, ramp.y, sd);',
      '  gl_FragColor = vec4(colour, k * a);',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  })
  const hz = new T.PlaneGeometry(2 * APRON, APRON + E.z1)
  hz.rotateX(-PI / 2)
  hz.translate(0, 3.6, (E.z1 - APRON) / 2)
  const haze = new T.Mesh(hz, hazeMat)
  haze.renderOrder = 8.8
  haze.userData.noAO = true
  haze.visible = false
  g.add(haze)
  parent.add(g)
  return {
    group: g,
    haze(k) {
      hazeMat.uniforms.k.value = clamp(k)
      haze.visible = k > 0.001
    },
  }
}
const dist2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
// Densify a polyline so ribbons grow and bend smoothly.
export function dense(pts, step = 3) {
  const out = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1],
      [bx, bz] = pts[i],
      n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step))
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n])
  }
  return out
}
// Keep the last `len` metres of a polyline (it runs downstream, so this keeps the reach next to the confluence).
function tail(pts, len) {
  let L = 0
  for (let i = pts.length - 1; i > 0; i--) {
    const d = dist2(pts[i - 1], pts[i])
    if (L + d >= len) {
      const t = (len - L) / d,
        a = pts[i],
        b = pts[i - 1]
      return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ...pts.slice(i)]
    }
    L += d
  }
  return pts
}
// A flat ribbon along a polyline on the map: width in metres, optional dashes (on, off in metres), alpha ramps at
// either end (fadeIn, fadeOut in metres), growth along its length with grow(k) and a settable width.
function ribbon(parent, pts, { width, color, y, order, dash = null, fadeIn = 0, fadeOut = 0, alpha = 1 }) {
  pts = dense(pts, 2)
  const n = pts.length,
    along = new Float32Array(n),
    nrm = new Float32Array(n * 2)
  for (let i = 1; i < n; i++) along[i] = along[i - 1] + dist2(pts[i - 1], pts[i])
  const L = along[n - 1]
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1
    nrm[i * 2] = -dz / l
    nrm[i * 2 + 1] = dx / l
  })
  const pos = new Float32Array(n * 6),
    col = new Float32Array(n * 8),
    idx = []
  for (let i = 0; i < n; i++) {
    const a = Math.min(fadeIn ? clamp(along[i] / fadeIn) : 1, fadeOut ? clamp((L - along[i]) / fadeOut) : 1)
    col.set([1, 1, 1, a, 1, 1, 1, a], i * 8)
  }
  const segs = []
  for (let i = 0; i < n - 1; i++) {
    if (dash && ((along[i] + along[i + 1]) / 2) % (dash[0] + dash[1]) > dash[0]) continue
    segs.push(i)
    const k = i * 2
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('color', new T.BufferAttribute(col, 4))
  g.setIndex(idx)
  const m = new T.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: alpha, depthWrite: false, toneMapped: false, fog: false })
  const o = new T.Mesh(g, m)
  o.renderOrder = order
  o.userData.noAO = true
  o.frustumCulled = false
  const setWidth = (w) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = pts[i],
        ox = nrm[i * 2] * w * 0.5,
        oz = nrm[i * 2 + 1] * w * 0.5
      pos.set([x + ox, y, z + oz, x - ox, y, z - oz], i * 6)
    }
    g.attributes.position.needsUpdate = true
  }
  setWidth(width)
  o.userData.length = L
  o.userData.width = setWidth
  o.userData.baseWidth = width
  // grow(k): draw the first k of the length (whole 2 m segments).
  o.userData.grow = (k) => {
    const lim = k * L + 1e-6
    let c = 0
    while (c < segs.length && along[segs[c] + 1] <= lim) c++
    g.setDrawRange(0, c * 6)
  }
  // Point at distance fraction k along the ribbon.
  o.userData.point = (k) => {
    const d = clamp(k) * L
    let i = 0
    while (i < n - 2 && along[i + 1] < d) i++
    const t = (d - along[i]) / (along[i + 1] - along[i] || 1)
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]
  }
  parent.add(o)
  return o
}
// A cased line: ink casing under a coloured core, both ribbons sharing growth and width.
function cased(parent, pts, { core, edge, color, caseColor, y, order, dash, fadeIn, fadeOut, caseAlpha = 1, fillColor }) {
  // With fillColor the casing and a pale fill run unbroken and only the coloured core is dashed (a tunnel).
  const c = ribbon(parent, pts, { width: edge, color: caseColor, y, order, dash: fillColor ? null : dash, fadeIn, fadeOut, alpha: caseAlpha }),
    p = fillColor && ribbon(parent, pts, { width: core, color: fillColor, y: y + 0.15, order: order + 0.05, fadeIn, fadeOut }),
    k = ribbon(parent, pts, { width: core, color, y: y + 0.3, order: order + 0.1, dash, fadeIn, fadeOut }),
    parts = [c, p, k].filter(Boolean),
    widths = [edge, core, core].filter((_, i) => [c, p, k][i])
  const g = new T.Group()
  parent.add(g)
  g.add(...parts)
  g.userData = {
    length: k.userData.length,
    grow: (v) => parts.forEach((o) => o.userData.grow(v)),
    width: (s) => parts.forEach((o, i) => o.userData.width(widths[i] * s)),
    point: k.userData.point,
    parts,
  }
  return g
}
// Opacity on a mesh or a group of meshes, remembering each mesh's own base opacity.
function setOpacity(o, a) {
  if (!o) return
  o.visible = a > 0.001
  o.traverse((m) => {
    if (!m.material) return
    m.userData.base ??= m.material.opacity
    m.material.transparent = m.material.transparent || a < 1
    m.material.opacity = m.userData.base * a
  })
}

// ---------- the maps ----------
let current = null
// The map the overlay helpers use by default (the last one built).
export const activeMap = () => current

// The map's own scene: flat colours drawn exactly as painted (no tone mapping, fog or post), and behind the board
// either the film's painted sky (backdrop 'sky') or a plain warm studio backdrop (backdrop 'paper').
// Below the horizon the film's painted dome fades to a dusky mauve ground, which showed as a muddy void around a
// tipped or oblique board; the map's sky swaps it for a warm sand floor (the colour of the section's top soil), so
// at the edge-on moment the board sits on a sky-over-sand horizon like the cross-section that follows.
// sky: options for the painted dome (the wide map passes soft, see skyDome: its tipped board's far land ends short
// of the horizon, and the dome's crisp horizon line showed above it).
export const SAND = '#e9d2a6'
function mapScene(E, backdrop = 'sky', sky = {}) {
  const set = realWorld({ near: 10, far: 40000, fov: 50, post: false, shadow: { area: 10, cascades: 1 }, fog: { density: 0 } })
  set.scene.fog = null
  const old = set.scene.getObjectByName('sky')
  if (old) set.scene.remove(old)
  if (backdrop !== 'paper') {
    const dome = skyDome({ ground: SAND, ...sky })
    dome.scale.setScalar(4000)
    set.scene.add(dome)
  } else {
    const dome = new T.Mesh(
      new T.SphereGeometry(1, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        toneMapped: false,
        uniforms: { top: { value: new T.Color('#f6efe0') }, bottom: { value: new T.Color('#d9cbb0') } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
        fragmentShader: [
          'uniform vec3 top; uniform vec3 bottom; varying vec3 vDir;',
          'void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.6, 0.6, vDir.y)), 1.0);',
          '#include <colorspace_fragment>',
          '}',
        ].join('\n'),
      }),
    )
    dome.name = 'sky'
    dome.scale.setScalar(4000)
    dome.frustumCulled = false
    dome.renderOrder = -1
    set.scene.add(dome)
  }
  const zc = (E.z0 + E.z1) / 2,
    pivot = new T.Group(),
    content = new T.Group()
  pivot.name = 'map pivot'
  pivot.position.set(0, 0, zc)
  content.position.set(0, 0, -zc)
  pivot.add(content)
  set.scene.add(pivot)
  return { set, pivot, content, zc }
}
function handles(kind, E, base, layers, extra) {
  const map = {
    kind,
    extent: E,
    ...base,
    plane: layers.paper,
    layers,
    tipAngle: 0,
    // Tip the map about its east-west centre line: positive angles raise the north edge toward the camera
    // (a camera looking north then sees the map stand up, west on the left, east on the right).
    tip(a) {
      map.tipAngle = a
      base.pivot.rotation.x = a
      base.pivot.updateMatrixWorld(true)
      return map
    },
    opacity(name, a) {
      setOpacity(layers[name], a)
      return map
    },
    // World position of a map point (local metres or {lat, lon}), lifted `lift` metres off the map.
    world(p, lift = 0) {
      const [x, z] = pt(p)
      base.pivot.updateMatrixWorld(true)
      return base.content.localToWorld(V(x, lift, z))
    },
    // Virtual 540 x 960 screen position of a map point. Call after camera().
    at(p, lift = 3) {
      const w = map.world(p, lift),
        [X, Y, Z] = screen(w.x, w.y, w.z)
      return { x: X, y: Y, z: Z }
    },
    // Camera square to the map (top down when untipped), north up, centred on a map point, at mPerPx metres per
    // output pixel across the 720 px frame. Returns { pos, at, fov, roll } for camera() or shoot(): pass the roll
    // too, camera(v.pos, v.at, v.fov, v.roll). It is PI when the map is tipped north edge down (the square-on camera
    // is then north of the map looking south, and the roll keeps north at the top of the frame); 0 otherwise.
    view(centre, mPerPx, fov = 50) {
      const c = map.world(centre),
        a = map.tipAngle,
        n = V(0, Math.cos(a), Math.sin(a)),
        south = V(0, -Math.sin(a), Math.cos(a)),
        d = (mPerPx * 1280) / (2 * Math.tan((fov * PI) / 360)),
        pos = c.clone().addScaledVector(n, d).addScaledVector(south, d * 1e-4)
      map.centreView = pt(centre)
      return { pos: pos.toArray(), at: c.toArray(), fov, roll: a < 0 ? PI : 0 }
    },
    // Camera aimed at a map point from the south, looking north and down by pitch degrees (90 = straight down with
    // north up, 0 = level), at the distance that gives mPerPx across the frame for a square-on view.
    northView(centre, mPerPx, pitch = 90, fov = 50) {
      const c = map.world(centre),
        a = (Math.min(89.99, pitch) * PI) / 180,
        d = (mPerPx * 1280) / (2 * Math.tan((fov * PI) / 360)),
        pos = c.clone().add(V(0, Math.sin(a) * d, Math.cos(a) * d))
      map.centreView = pt(centre)
      return { pos: pos.toArray(), at: c.toArray(), fov, roll: 0 }
    },
    // The planned 'tip' (map shot, 'Now tip the map on its side'): k = 0 is top-down with north up, k = 1 is
    // edge-on with the camera looking north. The camera swings down from straight above toward level; with
    // tipEnd > 0 the map also tips north edge down by tipEnd*k degrees and the camera stops tipEnd degrees above
    // level, so the angle between them always closes from 90 to 0. The default tipEnd = 0 ends with the camera
    // level, which puts the edge-on board exactly on the backdrop's horizon (sky over sand with backdrop 'sky', like
    // the cross-section that follows); with tipEnd > 0 the horizon ends above the board line. Against a plain
    // backdrop the two read the same: what shows is the angle between camera and map. Ease k in the shot. Calls
    // tip() itself and returns { pos, at, fov, roll } like northView().
    swing(centre, mPerPx, k, { tipEnd = 0, fov = 50 } = {}) {
      const t = clamp(k)
      map.tip((-tipEnd * t * PI) / 180)
      return map.northView(centre, mPerPx, 90 - (90 - tipEnd) * t, fov)
    },
    // How square the current camera sees the map: the cosine of the angle between the view direction and the
    // map's normal (1 = square-on, 0 = edge-on, negative = seeing the back). Call after camera(). The planned 'tip'
    // ends edge-on (see swing()); fade labels, dots and pins with faceAlpha(map) on the way. furniture() uses it.
    facing() {
      base.pivot.updateMatrixWorld(true)
      const n = V(0, 1, 0).applyQuaternion(base.pivot.getWorldQuaternion(new T.Quaternion())),
        d = cam.getWorldDirection(V())
      return -d.dot(n)
    },
    // Metres per output pixel (720 px frame) at a map point for the current camera.
    scale(p = map.centre) {
      const [x, z] = pt(p),
        a = map.at([x - 50, z]),
        b = map.at([x + 50, z])
      return 100 / (Math.hypot(b.x - a.x, b.y - a.y) * (720 / 540))
    },
    centre: [(E.x0 + E.x1) / 2, (E.z0 + E.z1) / 2],
    ...extra,
  }
  current = map
  return map
}

// Wide map, Omotesando to Shibuya. opt.lineWidth scales the Ginza and river ribbons (1 = 13 m core).
export function wideMap(opt = {}) {
  const G = MD.wide,
    E = { x0: G.x0, x1: G.x1, z0: G.z0, z1: G.z1 },
    h = cached('map:wide:h', () => heights(G)),
    base = mapScene(E, opt.backdrop, { soft: SKY_SOFT }),
    C = base.content,
    L = {}
  L.paper = layerPlane(C, E, null, -0.5, 0, { transparent: false, color: COL.paper })
  L.slab = slab(C, E, 9)
  L.tint = layerPlane(C, E, cached('map:wide:tint', () => paintTint(G, blurred(G, h, 1.3), 1)), 0, 1)
  L.hillshade = layerPlane(C, E, cached('map:wide:shade', () => paintShade(G, blurred(G, h, 3.2), 0.5, { exaggerate: 5, blur: 3, dark: 1.5, light: 0.9 })), 0.5, 2)
  // Valley glow: the low ground around Shibuya, lit with a warm cream fill (teal + cream = sage green) inside a white
  // rim with a faint ink line on its higher side. Not aqua and not a white 'shore': with the teal tint and the river
  // threads on, an aqua fill read as a flooded river. High glow: the Aoyama plateau along the line from Omotesando.
  L.low = layerPlane(
    C,
    E,
    cached('map:wide:low', () =>
      paintGlow(G, blurred(G, h, 1.3), 0.5, {
        inside: (v) => 1 - smooth(17.6, 18.8, v),
        edge: 18.4,
        focus: (x, z) => 1 - smooth(420, 820, Math.hypot(x + 60, z + 20)),
        fill: '#fff3b0',
        rim: '#ffffff',
        alpha: 0.4,
        rimAlpha: 0.9,
        ink: 0.22,
        blur: 1.5,
      }),
    ),
    1,
    3,
  )
  L.high = layerPlane(
    C,
    E,
    cached('map:wide:high', () =>
      paintGlow(G, blurred(G, h, 1.3), 0.5, {
        inside: (v) => smooth(30.8, 31.8, v),
        edge: 31.2,
        focus: (x, z) => 1 - smooth(300, 620, segDist([x, z], P.omotesando, P.miyamasuUe)),
        fill: '#ffe070',
        rim: '#fffbe6',
        alpha: 0.6,
        blur: 1.5,
      }),
    ),
    1.5,
    4,
  )
  // Roads: thin minor streets, wider classes, and the four named main roads thickest.
  const R = G.roads
  L.roads = layerPlane(
    C,
    E,
    cached('map:wide:roads', () => {
      const f = frameOf(E, 1)
      return canvasTexture(f.W, f.H, (q) => {
        const draw = (ls, w, col) => {
          q.strokeStyle = col
          q.lineWidth = w
          for (const l of ls) f.stroke(q, l)
        }
        const majors = Object.values(R.major).flat()
        draw(R.tertiary, 6.5, 'rgba(110,80,55,0.30)')
        draw(R.secondary.concat(R.primary, R.trunk), 8, 'rgba(110,80,55,0.34)')
        draw(majors, 14, 'rgba(96,62,40,0.55)')
        draw(R.minor, 2.4, 'rgba(255,252,242,0.78)')
        draw(R.tertiary, 4, COL.road)
        draw(R.secondary.concat(R.primary, R.trunk), 5.5, COL.road)
        draw(majors, 10, '#fff8e4')
      })
    }),
    2,
    5,
  )
  // JR tracks: a pale bed under every surface track, then each track as a fine dark line.
  L.rail = layerPlane(
    C,
    E,
    cached('map:wide:rail', () => {
      const f = frameOf(E, 1)
      return canvasTexture(f.W, f.H, (q) => {
        q.strokeStyle = COL.railCase
        q.lineWidth = 7
        for (const l of G.rail) f.stroke(q, l)
        q.strokeStyle = COL.rail
        q.lineWidth = 2.2
        for (const l of G.rail) f.stroke(q, l)
      })
    }),
    2.5,
    6,
  )
  // The ground under and around the board (opt.earth: the cut-face match spec, see earthBlock): the earth block
  // under the slab (whose bottom is 9.8 m under the paper) and the hazed land beyond the other three edges.
  const ground = opt.earth
    ? {
        earth: earthBlock(C, E, opt.earth, 9.8),
        apron: apron(C, E, [
          { color: COL.paper, y: -0.5, order: 0, opaque: true },
          { tex: L.tint.material.map, y: 0, order: 1, opacity: 0.6, feather: 1000 },
          { tex: L.hillshade.material.map, y: 0.5, order: 2, opacity: 0.85, feather: 1000 },
        ]),
      }
    : null
  // Rivers, schematic: two dashed threads down the valley floors that meet north of the station, then one.
  const w = opt.lineWidth ?? 1
  L.rivers = new T.Group()
  C.add(L.rivers)
  const RV = MD.rivers,
    rv = {
      shibuya: cased(L.rivers, tail(RV.shibuya, 1700), { core: 7, edge: 12.5, color: COL.river, caseColor: COL.riverCase, caseAlpha: 0.9, y: 3, order: 7, dash: [20, 13], fadeIn: 160 }),
      uda: cased(L.rivers, tail(RV.uda, 1300), { core: 7, edge: 12.5, color: COL.river, caseColor: COL.riverCase, caseAlpha: 0.9, y: 3, order: 7, dash: [20, 13], fadeIn: 160 }),
      below: cased(L.rivers, RV.below, { core: 7, edge: 12.5, color: COL.river, caseColor: COL.riverCase, caseAlpha: 0.9, y: 3, order: 7, dash: [20, 13], fadeOut: 140 }),
    }
  // The Ginza Line: dashed in the tunnel under Aoyama-dori, solid on the viaduct from the portal to the old terminus.
  L.line = new T.Group()
  C.add(L.line)
  const tun = cased(L.line, MD.line.tunnel, { core: 15, edge: 24, color: COL.orange, caseColor: COL.casing, fillColor: '#fff3dc', y: 4, order: 8, dash: [30, 20] }),
    via = cased(L.line, MD.line.viaduct, { core: 15, edge: 24, color: COL.orange, caseColor: COL.casing, y: 4.6, order: 8.5 }),
    Lt = tun.userData.length,
    Lv = via.userData.length
  const line = {
    length: Lt + Lv,
    portalK: Lt / (Lt + Lv), // progress at the tunnel portal
    // Draw the line from Omotesando (0) to the old Shibuya terminus (1).
    progress(k) {
      const d = clamp(k) * (Lt + Lv)
      tun.userData.grow(Math.min(1, d / Lt))
      via.userData.grow(clamp((d - Lt) / Lv))
      return line
    },
    // Map point at progress k (for a pencil-tip dot or a figure riding the line).
    point(k) {
      const d = clamp(k) * (Lt + Lv)
      return d <= Lt ? tun.userData.point(d / Lt) : via.userData.point((d - Lt) / Lv)
    },
    width(s) {
      tun.userData.width(s)
      via.userData.width(s)
      return line
    },
  }
  const rivers = {
    // Threads grow from their upstream ends, meet at the confluence at k = 0.75, and run on below it to k = 1.
    progress(k) {
      rv.shibuya.userData.grow(clamp(k / 0.75))
      rv.uda.userData.grow(clamp(k / 0.75))
      rv.below.userData.grow(clamp((k - 0.75) / 0.25))
      return rivers
    },
    width(s) {
      for (const r of Object.values(rv)) r.userData.width(s)
      return rivers
    },
    threads: rv,
  }
  line.progress(1).width(w)
  rivers.progress(1).width(w)
  // With the ground beyond the board (opt.earth): as the board tips, the roads, tracks, rivers, the Ginza Line and
  // the glows thin out to nothing over the last EDGE_FADE metres inside the north, west and east edges (the land
  // beyond carries only the lie of the land), so no line stops dead on the board's edge. Strength edges(k): 0 while
  // top-down, where the framings come within 300 m of the west and east edges and every line must read.
  const edgeK = { value: 0 }
  if (ground)
    for (const name of ['low', 'high', 'roads', 'rail', 'rivers', 'line'])
      L[name].traverse((o) => o.material && feather(o.material, E, 'fade', `mix(1.0, smoothstep(0.0, ${EDGE_FADE.toFixed(1)}, -sd), edgeK)`, { edgeK }))
  const map = handles('wide', E, base, L, {
    line,
    rivers,
    heights: h,
    grid: G,
    // The haze over the land beyond the board (0 while top-down; the shot raises it as the board tips).
    haze(k) {
      ground?.apron.haze(k)
      return map
    },
    // The fade of the lines at the board's far edges (0 = drawn to the edge).
    edges(k) {
      edgeK.value = clamp(k)
      return map
    },
  })
  // Defaults: the base tint, shade, roads and rail on; glows and rivers off until a shot fades them in.
  map.opacity('low', 0).opacity('high', 0).opacity('rivers', 0)
  return map
}

// Station map, close-up of Shibuya station (about 0.5 m per output pixel).
export function stationMap(opt = {}) {
  const G = MD.station,
    E = { x0: G.x0, x1: G.x1, z0: G.z0, z1: G.z1 },
    h = cached('map:station:h', () => heights(G)),
    base = mapScene(E, opt.backdrop),
    C = base.content,
    L = {},
    S = 3 // px per metre for the crisp layers
  L.paper = layerPlane(C, E, null, -0.5, 0, { transparent: false, color: COL.paper })
  L.slab = slab(C, E, 2.5)
  L.tint = layerPlane(C, E, cached('map:station:tint', () => paintTint(G, blurred(G, h, 2.2), 2, { mute: 0.28, line: 0.08 })), 0, 1)
  L.hillshade = layerPlane(C, E, cached('map:station:shade', () => paintShade(G, blurred(G, h, 5), 1, { exaggerate: 3, blur: 4, dark: 1.1, light: 0.7 })), 0.2, 2)
  L.buildings = layerPlane(
    C,
    E,
    cached('map:station:buildings', () => {
      const f = frameOf(E, S)
      return canvasTexture(f.W, f.H, (q) => {
        q.fillStyle = 'rgba(255,247,230,0.62)'
        for (const b of G.buildings) f.fill(q, b)
        q.strokeStyle = 'rgba(112,90,68,0.5)'
        q.lineWidth = 1.2
        for (const b of G.buildings) {
          f.stroke(q, b.concat([b[0]]))
        }
      })
    }),
    0.4,
    3,
  )
  const R = G.roads
  L.roads = layerPlane(
    C,
    E,
    cached('map:station:roads', () => {
      const f = frameOf(E, S)
      return canvasTexture(f.W, f.H, (q) => {
        const sets = [
          [R.pedestrian, 2.2],
          [R.minor, 3],
          [R.tertiary, 4.5],
          [R.secondary, 5.5],
          [R.primary.concat(R.trunk), 6],
          [Object.values(R.major).flat(), 6.5],
        ]
        q.strokeStyle = 'rgba(110,82,58,0.38)'
        for (const [ls, w] of sets) {
          q.lineWidth = (w + 1.1) * S
          for (const l of ls) f.stroke(q, l)
        }
        for (const [ls, w] of sets) {
          q.strokeStyle = ls === R.pedestrian ? '#f4ecd8' : '#fdf8ec'
          q.lineWidth = w * S
          for (const l of ls) f.stroke(q, l)
        }
      })
    }),
    0.8,
    4,
  )
  L.rail = layerPlane(
    C,
    E,
    cached('map:station:rail', () => {
      const f = frameOf(E, S)
      return canvasTexture(f.W, f.H, (q) => {
        q.strokeStyle = COL.railCase
        q.lineWidth = 3.4 * S
        for (const l of G.rail) f.stroke(q, l)
        q.strokeStyle = COL.rail
        q.lineWidth = 1.1 * S
        for (const l of G.rail) f.stroke(q, l)
        // sleepers: short ticks along each track
        q.lineWidth = 0.5 * S
        q.strokeStyle = 'rgba(75,68,83,0.55)'
        for (const l of G.rail)
          for (let i = 1; i < l.length; i++) {
            const [ax, az] = l[i - 1],
              [bx, bz] = l[i],
              len = Math.hypot(bx - ax, bz - az),
              ux = (bx - ax) / len,
              uz = (bz - az) / len
            for (let d = 1.5; d < len; d += 3) {
              const x = ax + ux * d,
                z = az + uz * d
              f.stroke(q, [
                [x - uz * 1.2, z + ux * 1.2],
                [x + uz * 1.2, z - ux * 1.2],
              ])
            }
          }
      })
    }),
    1.2,
    5,
  )
  // The 2020 island platform outline (off by default).
  L.platform = layerPlane(
    C,
    E,
    cached('map:station:platform', () => {
      const f = frameOf(E, S)
      return canvasTexture(f.W, f.H, (q) => {
        q.fillStyle = 'rgba(255,255,255,0.92)'
        q.strokeStyle = COL.orange
        q.lineWidth = 0.9 * S
        for (const p of G.platform) {
          f.fill(q, p)
          f.stroke(q, p)
        }
      })
    }),
    1.6,
    5.5,
  )
  // Today's elevated Ginza tracks: both viaduct tracks, and the tracks west through the old platform area.
  const w = opt.lineWidth ?? 1
  L.line = new T.Group()
  C.add(L.line)
  const tracks = [
    ...G.ginza.main.map((l) => cased(L.line, l, { core: 2.2, edge: 3.8, color: COL.orange, caseColor: COL.casing, y: 2, order: 8 })),
    ...G.ginza.yard.map((l) => cased(L.line, l, { core: 1.4, edge: 2.6, color: COL.orange, caseColor: COL.casing, y: 1.9, order: 7.9 })),
  ]
  tracks.forEach((t) => t.userData.width(w))
  // Rivers through the station area (off by default): the confluence and the culvert below it.
  L.rivers = new T.Group()
  C.add(L.rivers)
  for (const r of [MD.rivers.shibuya, MD.rivers.uda])
    cased(L.rivers, tail(r, 500), { core: 2.2, edge: 4, color: COL.river, caseColor: COL.riverCase, caseAlpha: 0.85, y: 1.7, order: 6, dash: [7, 5] })
  cased(L.rivers, MD.rivers.below, { core: 2.4, edge: 4.2, color: COL.river, caseColor: COL.riverCase, caseAlpha: 0.85, y: 1.7, order: 6, dash: [7, 5] })
  const map = handles('station', E, base, L, { heights: h, grid: G })
  map.opacity('platform', 0).opacity('rivers', 0)
  return map
}

// ---------- 2D overlay: labels, dots, pins, furniture ----------
const FONT = '"Nunito Sans"'
// Text with an ink outline at a screen point. align: 'center' | 'left' (text starts at x) | 'right' (ends at x).
function text(c, s, x, y, size, fill, align = 'center', stroke = 5, angle = 0) {
  c.save()
  c.translate(x, y)
  if (angle) c.rotate(angle)
  c.font = '900 ' + size + 'px ' + FONT
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (stroke) {
    c.strokeStyle = COL.ink
    c.lineWidth = stroke
    c.strokeText(s, 0, 0)
  }
  c.fillStyle = fill
  c.fillText(s, 0, 0)
  c.restore()
}
// A label beside a map point, offset (dx, dy) virtual px. align picks which end of the text sits at the offset.
// along: [a, b] map points to run the text along a road (it is turned to read left to right).
export function tag(label, p, { dx = 0, dy = -24, size = 17, fill = '#ffffff', alpha = 1, align = 'center', along, side = 0, lift = 3, map = current, stroke } = {}) {
  if (alpha <= 0 || !map) return
  const q = map.at(p, lift)
  if (q.z > 1) return
  let angle = 0
  if (along) {
    const a = map.at(along[0], lift),
      b = map.at(along[1], lift)
    angle = Math.atan2(b.y - a.y, b.x - a.x)
    if (angle > PI / 2) angle -= PI
    if (angle < -PI / 2) angle += PI
  }
  fx.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    text(c, label, q.x + dx - side * Math.sin(angle), q.y + dy + side * Math.cos(angle), size, fill, align, stroke ?? Math.max(3, size * 0.3), angle)
    c.restore()
  })
}
// A round marker on a map point (virtual px radius r).
export function dot(p, { r = 6, color = COL.ink, ring = '#fff8e8', alpha = 1, lift = 3, map = current, list = fx } = {}) {
  if (alpha <= 0 || !map) return
  const q = map.at(p, lift)
  if (q.z > 1) return
  list.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.fillStyle = color
    c.strokeStyle = ring
    c.lineWidth = Math.max(2, r * 0.45)
    c.beginPath()
    c.arc(q.x, q.y, r, 0, 2 * PI)
    c.fill()
    c.stroke()
    c.strokeStyle = COL.ink
    c.lineWidth = 1.4
    c.beginPath()
    c.arc(q.x, q.y, r + Math.max(2, r * 0.45) / 2 + 0.7, 0, 2 * PI)
    c.stroke()
    c.restore()
  })
}
// A thin ink leader from the rim of a point's dot (radius r) to (dx, dy) virtual px, over a pale casing.
export function leader(p, dx, dy, { r = 7, alpha = 1, lift = 3, map = current } = {}) {
  if (alpha <= 0 || !map) return
  const q = map.at(p, lift),
    L = Math.hypot(dx, dy) || 1,
    ux = dx / L,
    uy = dy / L
  if (q.z > 1) return
  fx.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.lineCap = 'round'
    for (const [col, lw] of [
      ['#fff8e8', 3.4],
      [COL.ink, 1.3],
    ]) {
      c.strokeStyle = col
      c.lineWidth = lw
      c.beginPath()
      c.moveTo(q.x + ux * r, q.y + uy * r)
      c.lineTo(q.x + dx, q.y + dy)
      c.stroke()
    }
    c.restore()
  })
}
// Drop progress for a pin that falls over d frames from frame f0 and settles over the next 5 (global frame).
export const drop = (f0, d = 7) => (F - f0) / d
// A map pin standing on a map point. k < 0 hidden; 0..1 falling from above (gravity); 1..1.7 squash and settle.
export function pin(p, k, { color = COL.pin, size = 1, alpha = 1, lift = 3, map = current, list = fx } = {}) {
  if (k < 0 || alpha <= 0 || !map) return
  const q = map.at(p, lift),
    fall = k < 1 ? 90 * (1 - k * k) : 0,
    sq = k >= 1 && k < 1.7 ? 1 - 0.16 * Math.sin((PI * (k - 1)) / 0.7) : 1,
    land = clamp(k)
  if (q.z > 1) return
  list.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.translate(q.x, q.y)
    // shadow on the map, growing as the pin comes down
    c.fillStyle = 'rgba(32,25,42,' + (0.15 + 0.2 * land) + ')'
    c.beginPath()
    c.ellipse(0, 0, 7 * size * (0.5 + 0.5 * land), 3 * size * (0.5 + 0.5 * land), 0, 0, 2 * PI)
    c.fill()
    c.translate(0, -fall)
    c.scale(size * (2 - sq), size * sq)
    // teardrop: head of radius 11 at 26 px above the point, tapering to the point
    const R = 11,
      Hh = 26
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-3, -8, -R, -Hh + 9, -R, -Hh)
    c.arc(0, -Hh, R, PI, 0)
    c.bezierCurveTo(R, -Hh + 9, 3, -8, 0, 0)
    c.closePath()
    c.fillStyle = color
    c.strokeStyle = COL.ink
    c.lineWidth = 2.6
    c.lineJoin = 'round'
    c.fill()
    c.stroke()
    c.fillStyle = '#fff8e8'
    c.beginPath()
    c.arc(0, -Hh, 4.4, 0, 2 * PI)
    c.fill()
    c.stroke()
    c.restore()
  })
}
// A dimension bracket between two map points: a line offset `off` px to one side, end ticks, and a label.
export function bracket(a, b, label, { off = -22, size = 15, fill = '#ffe2a8', alpha = 1, lift = 3, map = current, k = 1 } = {}) {
  if (alpha <= 0 || !map) return
  const A = map.at(a, lift),
    B0 = map.at(b, lift),
    B = { x: A.x + (B0.x - A.x) * clamp(k), y: A.y + (B0.y - A.y) * clamp(k) },
    dx = B.x - A.x,
    dy = B.y - A.y,
    L = Math.hypot(dx, dy) || 1,
    nx = -dy / L,
    ny = dx / L
  if (A.z > 1 || B0.z > 1) return
  fx.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.lineCap = 'round'
    const pts = [
      [A.x + nx * (off * 0.45), A.y + ny * (off * 0.45)],
      [A.x + nx * off, A.y + ny * off],
      [B.x + nx * off, B.y + ny * off],
      [B.x + nx * (off * 0.45), B.y + ny * (off * 0.45)],
    ]
    for (const [col, lw] of [
      ['#fff8e8', 5],
      [COL.ink, 2],
    ]) {
      c.strokeStyle = col
      c.lineWidth = lw
      c.beginPath()
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
      c.stroke()
    }
    if (label && k >= 1) {
      let ang = Math.atan2(dy, dx)
      if (ang > PI / 2) ang -= PI
      if (ang < -PI / 2) ang += PI
      text(c, label, (A.x + B.x) / 2 + nx * (off * 1.9), (A.y + B.y) / 2 + ny * (off * 1.9), size, fill, 'center', 4.5, ang)
    }
    c.restore()
  })
}
// North arrow and scale bar, top right (clear of the corner tag at top left, the caption band and the Shorts UI).
// The arrow follows the map's north on screen; both fade as the map tips. opt.metres fixes the bar's distance for
// the whole shot (its length follows the zoom), so the printed number never snaps between round values mid-move;
// without it the bar takes the first round value at least 60 px long.
export function furniture(alpha = 1, { x = 488, y = 104, map = current, metres } = {}) {
  if (!map) return
  // Fades as the map tips, and as the camera leaves square-on (a scale bar on a foreshortened map would lie).
  alpha *= clamp(1 - Math.abs(map.tipAngle) / 0.3) * faceAlpha(map, 0.955, 0.993)
  if (alpha <= 0) return
  const c0 = map.at(map.centreView ?? map.centre),
    nq = map.at([(map.centreView ?? map.centre)[0], (map.centreView ?? map.centre)[1] - 100]),
    ang = Math.atan2(nq.x - c0.x, -(nq.y - c0.y)),
    mpx = map.scale(map.centreView ?? map.centre) * (720 / 540), // metres per virtual px
    nice = metres ?? [50, 100, 200, 250, 500, 1000].find((m) => m / mpx >= 60) ?? 1000,
    px = nice / mpx
  fx.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.translate(x, y + 26)
    c.rotate(ang)
    c.fillStyle = '#fff8e8'
    c.strokeStyle = COL.ink
    c.lineWidth = 3
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(0, -20)
    c.lineTo(12, 14)
    c.lineTo(0, 6)
    c.lineTo(-12, 14)
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = COL.ink
    c.beginPath()
    c.moveTo(0, -20)
    c.lineTo(0, 6)
    c.lineTo(-12, 14)
    c.closePath()
    c.fill()
    c.restore()
    c.save()
    c.globalAlpha *= clamp(alpha)
    text(c, 'N', x, y - 8, 16, '#ffffff', 'center', 4.5)
    const bx = x + 14 - px,
      by = y + 62
    c.fillStyle = COL.ink
    c.fillRect(bx - 1.5, by - 1.5, px + 3, 9)
    c.fillStyle = '#fff8e8'
    c.fillRect(bx, by, px / 2, 6)
    c.fillStyle = COL.ink
    c.fillRect(bx + px / 2, by, px / 2, 6)
    text(c, nice >= 1000 ? nice / 1000 + ' km' : nice + ' m', bx + px / 2, by + 22, 13, '#ffffff', 'center', 4)
    c.restore()
  })
}
// The map credit line, small, at the top of the frame.
export function attribution(alpha = 1, { x = 270, y = 68, size = 11.5 } = {}) {
  if (alpha <= 0) return
  fx.push((c) => {
    c.save()
    c.globalAlpha *= clamp(alpha)
    text(c, ATTRIBUTION, x, y, size, '#ffffff', 'center', 3.6)
    c.restore()
  })
}
// Label fade for a map seen at a slant: 0 at or below facing lo, 1 at or above hi (smooth). Multiply tag, dot and
// pin alphas by it while the map goes edge-on, so labels do not pile up on the board's edge line.
export function faceAlpha(map = current, lo = 0.25, hi = 0.55) {
  if (!map) return 0
  return smooth(lo, hi, map.facing())
}
// Is a screen point clear of the caption band (64-72 % of the height) and of the bottom quarter?
export const clearOfUI = (q) => q.y < 0.64 * 960 - 6 || (q.y > 0.72 * 960 + 6 && q.y < 0.75 * 960)
