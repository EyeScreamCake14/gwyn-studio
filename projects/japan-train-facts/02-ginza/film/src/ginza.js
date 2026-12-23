// The Subway on the Third Floor · the shared Shibuya set: terrain, the Ginza Line from its Miyamasu-zaka portal to the
// third floor (December 1938) and the same valley today (2026).
// Frame (all modules): metres; x = east, z = south (scene north is -z, world.north = 0); y = metres above sea level
// (TP), matching src/terrain-data.js. Origin 35.6591 N, 139.70258 E (Meiji-dori under the 2020 station).
// Sources for shapes and positions: ../story/research.json pictureFacts (portal and cut, steel viaduct, Toyoko store
// with the line through its 3rd floor, platforms bridging the government-railway tracks, Tamaden Building east face)
// and the GSI 1 m DEM in terrain-data.js. Everything else is a labelled reconstruction (see world.reconstruction).
// Deterministic: every random choice comes from a fixed seed. Nothing here reads the clock.
import { T, group, box, cached, canvas, clamp, PI, sin, cos, floor, min, max, abs, seeded, batch } from './world.js'
import { surface } from './photoreal.js'
import TD from './terrain-data.js'
import { city1938, cityNow, trees1938, treesNow, farRing, maskTest, nowTowers, construction, traffic } from './ginza-city.js'

// ---------- shared constants ----------
export const LINE_A = [188.8, -58.9] // tunnel portal (centre of the line at the portal face)
export const LINE_B = [-153.8, 41.1] // Tamaden Building site
export const RAIL_Y = 26.2 // rail top along the open cut, viaduct and old station (estimate; never printed)
export const PLATFORM_Y = 27.3 // old 3rd-floor platform surface, about 12 m above the 15.5 m street
const DXL = LINE_B[0] - LINE_A[0],
  DZL = LINE_B[1] - LINE_A[1]
export const LINE_LEN = Math.hypot(DXL, DZL)
// Unit vector along the line from the portal toward the Tamaden Building (west-south-west).
export const LINE_DIR = [DXL / LINE_LEN, DZL / LINE_LEN]
// Unit normal pointing to the north side of the line (Miyamasu-zaka side). Offsets o > 0 are north.
export const LINE_NORTH = [-LINE_DIR[1], LINE_DIR[0]]
// rotation.y that turns an object's local +x toward the Tamaden Building and its local +z to the north side.
export const LINE_YAW = Math.atan2(-LINE_DIR[1], LINE_DIR[0])
// [x, z] at s metres along the line from the portal (LINE_A) toward LINE_B, o metres to the north side.
export function linePoint(s, o = 0) {
  return [LINE_A[0] + LINE_DIR[0] * s + LINE_NORTH[0] * o, LINE_A[1] + LINE_DIR[1] * s + LINE_NORTH[1] * o]
}
// Inverse of linePoint: [s, o] of a ground point.
export function lineCoords(x, z) {
  const dx = x - LINE_A[0],
    dz = z - LINE_A[1]
  return [dx * LINE_DIR[0] + dz * LINE_DIR[1], dx * LINE_NORTH[0] + dz * LINE_NORTH[1]]
}
const sAtX = (x) => (x - LINE_A[0]) / LINE_DIR[0]
// Track centres sit 1.8 m either side of the line (standard gauge, 3.6 m centres). Track 0 is the south track
// (westbound, arriving at Shibuya under left-hand running), track 1 the north track (eastbound).
export const TRACK_O = 1.8
export const GAUGE = 1.435
export function trackPoint(s, k = 0) {
  const [x, z] = linePoint(s, k ? TRACK_O : -TRACK_O)
  return [x, RAIL_Y, z]
}
// Place an object (a car whose local +x is its length) on a track at chainage s, heading toward Shibuya (dir 1)
// or toward the portal (dir -1). y is the rail top.
export function placeOnTrack(obj, s, k = 0, dir = 1) {
  const [x, y, z] = trackPoint(s, k)
  obj.position.set(x, y, z)
  obj.rotation.set(0, LINE_YAW + (dir < 0 ? PI : 0), 0)
  return obj
}
// Chainages along the line (metres from the portal).
export const DECK_TOP = RAIL_Y + 4.5 + 0.8 // road deck over the portal: 4.5 m opening above the rails, 0.8 m lintel
export const CUT_FLOOR = RAIL_Y - 0.3 // top of the ballast bed in the cut (sleepers sit on it)
export const CUT_HALF = 5.6 // inner face of the cut walls
export const S = {
  portal: 0,
  cutEnd: 40, // walls stop retaining the hillside; low parapets on retained fill beyond
  abutment: 76, // steel spans start where the ground is far enough below the girders
  bents: [92, 108, 124, 140, 156, 170, 184.5, 207.5],
  meiji: 195.8, // Meiji-dori centreline
  storeEast: sAtX(-24), // Toyoko department store east face (x = -24)
  storeWest: sAtX(-88), // west face (x = -88)
  toyoko: sAtX(-99.5),
  jr: 309.6, // Yamanote tracks centreline on the alignment (-108.5, 27.7)
  deckEast: sAtX(-88),
  tamadenEast: 337.6, // 28 m west of the JR centreline along the line
  tamadenWest: 397.6,
  depot: 428,
  end: 492,
  station2020: [145, 245], // placeholder extent over Meiji-dori (the station module builds the real one)
}
// Points named in the brief, for shots and other modules (ground heights from groundAt).
export const POINTS = {
  portal: LINE_A,
  underViaductEast: [140, -47],
  underViaductWest: [67.2, -21.6],
  meijiUnderStation: [0, -10],
  jrOnLine: [-108.5, 27.7],
  tamaden: LINE_B,
  hook: [110, -40], // lower Miyamasu-zaka ground beside the viaduct (frame-0 onlooker)
  miyamasuUe: [302.1, -117.6],
  miyamasuShita: [-19, -48.8],
}
// Tamaden Building footprint (another module builds it): 4 storeys, 60 m along the line from 28 m west of the JR
// centreline, 24 m deep, ground floor 5 m, upper storeys 4.2 m.
export const TAMADEN = { s0: 337.6, s1: 397.6, half: 12, ground: 15.8, floors: [5, 4.2, 4.2, 4.2] }
// Toyoko department store (1934): 7 storeys and a stepped tower, between Meiji-dori and the JR tracks.
export const STORE = { x0: -88, x1: -24, z0: -12, z1: 38 }
// Government-railway (Yamanote) and Toyoko tracks: two double tracks running a little east of north.
export const JR = { rail: 20.0, top: 19.7, yamanote: -108.5, toyoko: -99.5, zRef: 27.7 }
export function jrX(z, which = 'yamanote') {
  // The Yamanote leans slightly west going north (DEM embankment at x -118 near z -60).
  const base = which === 'toyoko' ? JR.toyoko : JR.yamanote
  return base + (z < JR.zRef ? (z - JR.zRef) * 0.1 : (z - JR.zRef) * 0.08)
}

// ---------- terrain ----------
const G = TD.grid
let HG = null
// The laser DEM is bare earth with basement and building pads filled flat. Flat pads (cells equal to most of their
// neighbours) are refilled with a harmonic (Laplace) surface from the surrounding natural slopes, then softened, so the
// valley reads as ground and not as stepped plots. The named points keep their measured heights. A raised hillside
// over the portal and banks along the cut follow the 1938 photo (portal under a road deck, houses on the bank).
function grid() {
  if (HG) return HG
  const { nx, nz, dm } = G,
    N = nx * nz,
    h = new Float32Array(N),
    flag = new Uint8Array(N)
  for (let k = 0; k < N; k++) h[k] = dm[k] / 10
  for (let j = 1; j < nz - 1; j++)
    for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i
      let e = 0
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && dm[k + dj * nx + di] === dm[k]) e++
      if (e >= 5) flag[k] = 1
    }
  const grow = flag.slice()
  for (let j = 1; j < nz - 1; j++)
    for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i
      if (flag[k]) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) grow[k + dj * nx + di] = 1
    }
  for (let i = 0; i < nx; i++) grow[i] = grow[(nz - 1) * nx + i] = 0
  for (let j = 0; j < nz; j++) grow[j * nx] = grow[j * nx + nx - 1] = 0
  let mean = 0,
    cnt = 0
  for (let k = 0; k < N; k++) if (!grow[k]) (mean += h[k]), cnt++
  mean /= cnt
  for (let k = 0; k < N; k++) if (grow[k]) h[k] = mean
  for (let it = 0; it < 500; it++)
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i
        if (grow[k]) h[k] += 1.85 * ((h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx]) / 4 - h[k])
      }
  const tmp = new Float32Array(N)
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i
        tmp[k] = i > 0 && i < nx - 1 ? (h[k - 1] + 2 * h[k] + h[k + 1]) / 4 : h[k]
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i
        h[k] = j > 0 && j < nz - 1 ? (tmp[k - nx] + 2 * tmp[k] + tmp[k + nx]) / 4 : tmp[k]
      }
  }
  HG = h
  // Keep the measured heights of the named points (small Gaussian corrections, a few metres wide).
  const keys = [
    [140, -47, 25.6],
    [67.2, -21.6, 21.3],
    [0, -10, 17.3],
    [-108.5, 27.7, 15.4],
    [-153.8, 41.1, 15.8],
    [252.4, -107.6, 32.0],
    [208, -96.5, 29.7],
    [175.5, -88.8, 27.9],
    [118.5, -76.6, 25.1],
    [55.2, -63.2, 21.8],
    [-19, -48.8, 17.9],
    [302.1, -117.6, 33.8],
  ]
  for (let it = 0; it < 4; it++)
    for (const [x, z, target] of keys) {
      const r = target - bilinear(x, z),
        R = 16
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const dx = G.x0 + i * G.step - x,
            dz = G.z0 + j * G.step - z,
            d2 = dx * dx + dz * dz
          if (d2 < 9 * R * R) h[j * nx + i] += r * Math.exp(-d2 / (R * R))
        }
    }
  // The 1938 hillside at the portal and the banks of the cut.
  const ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i,
        [s, o] = lineCoords(G.x0 + i * G.step, G.z0 + j * G.step)
      if (s > 90 || s < -130 || abs(o) > 70) continue
      let v = h[k]
      // The hill over the portal and over the tunnel behind it (at least the road-deck level, so the tunnel
      // roof stays under ground).
      const d = Math.hypot(max(0, -78 - s, s), max(0, abs(o) - 9)),
        w = 1 - ss(0, 30, d)
      v = max(v, v + (DECK_TOP + 0.06 - v) * w)
      if (o > 0) {
        const tN = DECK_TOP - 0.3 + (RAIL_Y + 0.9 - DECK_TOP + 0.3) * ss(0, 46, s),
          wN = (1 - ss(4, 26, o - CUT_HALF)) * (1 - ss(42, 56, s)) * ss(-12, 0, s)
        v = max(v, v + (tN - v) * wN)
      } else {
        const tS = DECK_TOP - 1.5 + (RAIL_Y + 0.5 - DECK_TOP + 1.5) * ss(0, 34, s),
          wS = (1 - ss(3, 20, -o - CUT_HALF)) * (1 - ss(32, 46, s)) * ss(-12, 0, s)
        v = max(v, v + (tS - v) * wS)
      }
      h[k] = v
    }
  return h
}
function bilinear(x, z) {
  const h = HG,
    fx = (x - G.x0) / G.step,
    fz = (z - G.z0) / G.step,
    i = min(G.nx - 2, max(0, floor(fx))),
    j = min(G.nz - 2, max(0, floor(fz))),
    u = clamp(fx - i),
    v = clamp(fz - j),
    k = j * G.nx + i
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + G.nx] * (1 - u) + h[k + G.nx + 1] * u) * v
}
export const GRID = { x0: G.x0, z0: G.z0, x1: G.x0 + (G.nx - 1) * G.step, z1: G.z0 + (G.nz - 1) * G.step, step: G.step }
// Height of the terrain surface (no structures): bilinear on the cleaned grid inside it, and outside it a blend from
// the grid edge to the surrounding plateaus (about 31 m) with a low ring of hills far out, so every horizon closes.
export function terrainAt(x, z) {
  grid()
  const cx = min(GRID.x1, max(GRID.x0, x)),
    cz = min(GRID.z1, max(GRID.z0, z)),
    e = bilinear(cx, cz)
  if (cx === x && cz === z) return e
  const d = Math.hypot(x - cx, z - cz),
    t = clamp(d / 520),
    k = t * t * (3 - 2 * t),
    plateau = 31 + 2.5 * sin(x * 0.0041 + 1.3) * cos(z * 0.0053 - 0.4),
    far = clamp((d - 520) / 900)
  return e + (plateau - e) * k + 9 * far * far * (3 - 2 * far)
}
// Ground height where a person or prop stands: the terrain, or the ballast bed inside the cut (portal to abutment).
export function groundAt(x, z) {
  const [s, o] = lineCoords(x, z)
  if (s > S.portal && s < S.abutment && abs(o) < CUT_HALF) return CUT_FLOOR
  return terrainAt(x, z)
}

// ---------- small geometry kit ----------
// Accumulates triangles with metre UVs and optional vertex colours, then makes one BufferGeometry.
export class Acc {
  constructor(colors = false) {
    this.p = []
    this.uv = []
    this.c = colors ? [] : null
    this.col = [1, 1, 1]
  }
  tri(a, b, c, ua, ub, uc) {
    this.p.push(...a, ...b, ...c)
    this.uv.push(...ua, ...ub, ...uc)
    if (this.c) for (let i = 0; i < 3; i++) this.c.push(...this.col)
  }
  // a, b, c, d counter-clockwise seen from the front.
  quad(a, b, c, d, ua = [0, 0], ub = [1, 0], uc = [1, 1], ud = [0, 1]) {
    this.tri(a, b, c, ua, ub, uc)
    this.tri(a, c, d, ua, uc, ud)
  }
  // Vertical wall from (x0,z0) to (x1,z1), bottom y0, top y1, facing to the right of the direction of travel.
  wall(x0, z0, x1, z1, y0, y1, u0 = 0, v0 = 0) {
    const L = Math.hypot(x1 - x0, z1 - z0)
    this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [u0, y0 - v0], [u0 + L, y0 - v0], [u0 + L, y1 - v0], [u0, y1 - v0])
  }
  // Wall with its top and bottom varying along its length (y0a,y1a at start, y0b,y1b at end).
  wallV(x0, z0, x1, z1, y0a, y1a, y0b, y1b, u0 = 0) {
    const L = Math.hypot(x1 - x0, z1 - z0)
    this.quad([x0, y0a, z0], [x1, y0b, z1], [x1, y1b, z1], [x0, y1a, z0], [u0, y0a], [u0 + L, y0b], [u0 + L, y1b], [u0, y1a])
  }
  // Oriented box: centre, yaw (local x turned by yaw as with LINE_YAW), length (local x), height, width (local z).
  box(cx, cy, cz, yaw, L, H, W, faces = 'all') {
    const c = cos(yaw),
      s = sin(yaw),
      P = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c],
      l = L / 2,
      h = H / 2,
      w = W / 2,
      v = [P(-l, -h, -w), P(l, -h, -w), P(l, -h, w), P(-l, -h, w), P(-l, h, -w), P(l, h, -w), P(l, h, w), P(-l, h, w)]
    const q = (a, b, c2, d, uw, uh) => this.quad(v[a], v[b], v[c2], v[d], [0, 0], [uw, 0], [uw, uh], [0, uh])
    q(3, 2, 6, 7, L, H) // +z side
    q(1, 0, 4, 5, L, H) // -z side
    q(2, 1, 5, 6, W, H) // +x end
    q(0, 3, 7, 4, W, H) // -x end
    if (faces !== 'sides') q(7, 6, 5, 4, L, W) // top
    if (faces === 'all') q(0, 1, 2, 3, L, W) // bottom
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    if (this.c) g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}
export function meshOf(parent, geo, m, name, shadow = true) {
  const o = new T.Mesh(geo, m)
  o.castShadow = o.receiveShadow = shadow
  if (name) o.name = name
  parent.add(o)
  return o
}
// A box aligned with the line from chainage s0 to s1 at offset o, centred at height y.
export function lineBox(parent, m, s0, s1, o, y, w, h) {
  const [x, z] = linePoint((s0 + s1) / 2, o),
    b = box(parent, m, x, y, z, abs(s1 - s0), h, w)
  b.rotation.y = LINE_YAW
  return b
}
const keep = (key, fn) => cached('ginza:' + key, fn)
export const shadows = (g) => (g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true)), g)
const std = (color, opt = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...opt })

// ---------- painted materials ----------
// A white 1x1 map: materials that carry it keep their exact colour (cartoonize lifts only unmapped colours).
const plainMap = () =>
  keep('plain-map', () => {
    const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    t.needsUpdate = true
    return t
  })
export function materials() {
  return keep('materials', () => {
    const tile = (id, size, opt = {}) => surface(id, { repeat: [1 / size, 1 / size], ...opt })
    return {
      concrete: tile('concrete_wall_009', 3.2, { tint: '#efe9dc' }),
      concreteNow: tile('concrete_wall_009', 3.2, { tint: '#dcdad6' }),
      ballast: tile('gravel_stones', 1.6, { tint: '#d8cfc2' }),
      plaster: tile('clay_plaster', 2, { tint: '#f3ead9' }),
      tiles: tile('grey_roof_tiles', 2.2, { tint: '#9aa6b8' }),
      tin: tile('corrugated_iron_03', 1.4, { tint: '#b7c4bf' }),
      planks: tile('wood_planks_grey', 1.4, { tint: '#c89a6a' }),
      earth: tile('dirt', 2.5, { tint: '#e5d2ad' }),
      steel: std('#66726c', { roughness: 0.7 }),
      steelLight: std('#7d8680', { roughness: 0.75 }),
      steelNow: std('#b4c3cc', { roughness: 0.6 }),
      rail: std('#9a958e', { roughness: 0.35, metalness: 0.7 }),
      sleeper: std('#6e675f'),
      sleeperNow: std('#bdb8ae'),
      deckNow: std('#a7a39b'),
      board: std('#9c8f7c'),
      dark: new T.MeshStandardMaterial({ color: '#1b1d22', roughness: 1 }),
      // Overhead wires: a soft slate rather than black, so close wires do not read as ink strokes across the sky.
      wire: new T.MeshBasicMaterial({ color: '#56606b' }),
      tunnel: new T.MeshBasicMaterial({ color: '#1e1f23', map: plainMap() }),
      black: new T.MeshBasicMaterial({ color: '#0d0e12' }),
      white: std('#f4f1ea'),
      cream: std('#efe3c2'),
      fence: std('#8a6a4a'),
      railing: std('#e9e4d8', { roughness: 0.6 }),
      glassDark: std('#2c3640', { roughness: 0.3, metalness: 0.2 }),
      platform: std('#d9d2c4'),
      edge: std('#f1ead8'),
    }
  })
}

// ---------- ground painting ----------
// One painted texture covers the whole valley (CANVAS domain), so streets, squares and gardens sit exactly on the
// terrain with no z-fighting. Beyond it the clamped edge colour carries on under the fog.
export const CANVAS = { x0: -720, z0: -620, w: 1440, h: 1180, ppm: 2.5 }
export const toCanvas = (x, z) => [(x - CANVAS.x0) * CANVAS.ppm, (z - CANVAS.z0) * CANVAS.ppm]
// Streets as centreline polylines in metres. w = full width (kerb to kerb plus pavements), walk = pavement width,
// tram = city-tram double track in the middle. 'era' limits a street to 1938 or now.
export const STREETS = [
  { id: 'miyamasu', w: 13, walk: 2.4, tram: true, pts: [[340, -126], [302.1, -117.6], [252.4, -107.6], [208, -96.5], [175.5, -88.8], [118.5, -76.6], [55.2, -63.2], [-19, -48.8]] },
  { id: 'station-north', w: 12, walk: 2, tram: true, pts: [[-19, -48.8], [-60, -44], [-100, -41], [-140, -38], [-170, -34]] },
  { id: 'aoyama', w: 18, walk: 3, tram: true, pts: [[302.1, -117.6], [360, -172], [420, -229], [480, -286], [620, -420], [760, -555], [900, -690]] },
  { id: 'meiji', w: 22, walk: 3.5, tram: true, pts: [[-70, -700], [-60, -480], [-52, -322], [-36, -180], [-19, -48.8], [0, -10], [10, 60], [20, 150], [25, 230], [40, 300], [80, 420], [160, 560], [240, 700]] },
  { id: 'dogenzaka', w: 14, walk: 2.4, tram: true, pts: [[-170, -34], [-215, -40], [-280, -50], [-344, -58], [-400, -1], [-460, 61], [-640, 244], [-760, 370]] },
  { id: 'portal-lane', w: 5, walk: 0, pts: [linePoint(-3.7, 34), linePoint(-3.7, -30), [205, 30]] },
  { id: 'e1', w: 6, walk: 0, pts: [[10, 60], [70, 62], [130, 50], [205, 30], [300, 5], [460, -30], [740, -90]] },
  { id: 'e2', w: 6, walk: 0, pts: [[25, 230], [120, 215], [230, 190], [360, 160], [560, 115], [740, 80]] },
  { id: 'e3', w: 5, walk: 0, pts: [[130, 50], [150, 150], [170, 260], [190, 400], [210, 560]] },
  { id: 'e4', w: 5, walk: 0, pts: [[300, 5], [320, 120], [340, 250], [360, 420], [380, 560]] },
  { id: 'n1', w: 5, walk: 0, pts: [[118.5, -76.6], [112, -160], [105, -260], [100, -400], [95, -640]] },
  { id: 'n2', w: 6, walk: 0, pts: [[252.4, -107.6], [250, -200], [245, -320], [240, -500], [236, -640]] },
  { id: 'n3', w: 5, walk: 0, pts: [[-36, -180], [40, -190], [112, -195], [180, -200], [249, -205], [360, -210], [520, -240]] },
  { id: 'n4', w: 5, walk: 0, pts: [[-52, -322], [30, -330], [102, -340], [242, -350], [400, -362], [560, -380]] },
  { id: 'w1', w: 6, walk: 0, pts: [[-215, -40], [-222, -140], [-230, -260], [-240, -420], [-250, -640]] },
  { id: 'w2', w: 6, walk: 0, pts: [[-183, -41], [-250, -110], [-320, -180], [-420, -260], [-560, -360]] },
  { id: 'w3', w: 8, walk: 1.5, pts: [[-344, -58], [-420, -110], [-520, -170], [-740, -270]] },
  { id: 'w4', w: 6, walk: 0, pts: [[-200, 66], [-210, 120], [-220, 220], [-230, 340], [-240, 560]] },
  { id: 'w5', w: 5, walk: 0, pts: [[-210, 120], [-300, 130], [-400, 150], [-560, 190], [-740, 230]] },
  { id: 'w6', w: 5, walk: 0, pts: [[-230, -260], [-330, -280], [-450, -300], [-740, -330]] },
  { id: 's1', w: 5, walk: 0, pts: [[-60, 100], [-58, 200], [-55, 300], [-50, 450], [-46, 600]] },
  { id: 's2', w: 5, walk: 0, pts: [[-58, 200], [-140, 215], [-220, 220]] },
  { id: 's3', w: 5, walk: 0, pts: [[20, 150], [-58, 160]] },
]
// The 1938 station square west of the tracks (north of the Tamaden Building) and the 2026 east bus terminal.
export const SQUARE = [[-216, -50], [-128, -50], [-128, 21], [-139.5, 24.6], [-197, 41.4], [-216, 41]]
export const BUS_TERMINAL = [[12, -34], [56, -34], [56, 5], [12, 5]]

function polyPath(q, pts) {
  q.beginPath()
  pts.forEach(([x, z], i) => {
    const [px, py] = toCanvas(x, z)
    i ? q.lineTo(px, py) : q.moveTo(px, py)
  })
}
// Base colour field at 4 m: earth in the town, painted grass on slopes and the wooded high ground.
function baseField(q, era) {
  const step = 4,
    cw = Math.round(CANVAS.w / step),
    ch = Math.round(CANVAS.h / step),
    small = canvas(cw, ch),
    sq = small.getContext('2d'),
    img = sq.createImageData(cw, ch),
    P = img.data,
    earth = era === 1938 ? [222, 201, 158] : [206, 202, 194],
    town = era === 1938 ? [213, 190, 148] : [196, 192, 185],
    grass = era === 1938 ? [143, 192, 88] : [134, 184, 90],
    wood = era === 1938 ? [104, 160, 70] : [112, 166, 78]
  for (let j = 0; j < ch; j++)
    for (let i = 0; i < cw; i++) {
      const x = CANVAS.x0 + (i + 0.5) * step,
        z = CANVAS.z0 + (j + 0.5) * step,
        h = terrainAt(x, z),
        gx = (terrainAt(x + 3, z) - terrainAt(x - 3, z)) / 6,
        gz = (terrainAt(x, z + 3) - terrainAt(x, z - 3)) / 6,
        slope = Math.hypot(gx, gz),
        n = sin(x * 0.031 + z * 0.017) * cos(z * 0.027 - x * 0.012) + 0.5 * sin(x * 0.083 - z * 0.061),
        high = clamp((h - 29) / 3) * clamp((x - 210) / 60 + (era === 1938 ? 0 : -0.6)),
        g = era === 1938 ? clamp((slope - 0.05) / 0.07 + n * 0.25) : clamp((slope - 0.09) / 0.06 + n * 0.2) * 0.25,
        wv = clamp(high + n * 0.2) * (era === 1938 ? 0.9 : 0.4),
        base = earth.map((v, c) => v + (town[c] - v) * clamp(0.5 + n * 0.5)),
        col = base.map((v, c) => v + (grass[c] - v) * g),
        fin = col.map((v, c) => v + (wood[c] - v) * wv),
        k = (j * cw + i) * 4
      P[k] = fin[0]
      P[k + 1] = fin[1]
      P[k + 2] = fin[2]
      P[k + 3] = 255
    }
  sq.putImageData(img, 0, 0)
  q.imageSmoothingEnabled = true
  q.imageSmoothingQuality = 'high'
  q.drawImage(small, 0, 0, q.canvas.width, q.canvas.height)
}
// Painterly blots and short strokes in the ground's own tones (seeded).
function brushwork(q, seed, tones, n = 16000, size = [3, 10]) {
  const r = seeded(seed),
    W = q.canvas.width,
    H = q.canvas.height
  q.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const x = r() * W,
      y = r() * H,
      len = size[0] + r() * (size[1] - size[0]),
      a = r() * PI
    q.strokeStyle = tones[floor(r() * tones.length)]
    q.lineWidth = 1.5 + r() * 3
    q.beginPath()
    q.moveTo(x - cos(a) * len, y - sin(a) * len)
    q.lineTo(x + cos(a) * len, y + sin(a) * len)
    q.stroke()
  }
}
function strokeStreet(q, st, width, color, cap = 'round') {
  q.lineCap = cap
  q.lineJoin = 'round'
  q.strokeStyle = color
  q.lineWidth = width * CANVAS.ppm
  polyPath(q, st.pts)
  q.stroke()
}
// Offset polyline (metres) to one side, for tram rails and lane lines.
export function offsetLine(pts, d) {
  return pts.map((p, i) => {
    const a = pts[max(0, i - 1)],
      b = pts[min(pts.length - 1, i + 1)],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      L = Math.hypot(dx, dz) || 1
    return [p[0] - (dz / L) * d, p[1] + (dx / L) * d]
  })
}
function groundCanvas1938() {
  const c = canvas(Math.round(CANVAS.w * CANVAS.ppm), Math.round(CANVAS.h * CANVAS.ppm)),
    q = c.getContext('2d')
  baseField(q, 1938)
  brushwork(q, 11, ['#d8bf8f66', '#c9ad7d55', '#e8d4a855', '#9cc46455', '#7fb04f55', '#b49a6a44'], 26000, [3, 9])
  // Garden patches and plots (soft greens) and a few bare earth yards.
  const r = seeded(23)
  for (let i = 0; i < 2600; i++) {
    const x = CANVAS.x0 + r() * CANVAS.w,
      z = CANVAS.z0 + r() * CANVAS.h,
      [px, py] = toCanvas(x, z),
      a = (3 + r() * 9) * CANVAS.ppm,
      b = a * (0.5 + r() * 0.5)
    q.fillStyle = r() < 0.7 ? ['#8cc0596e', '#79b04c6e', '#a3cd6c66'][floor(r() * 3)] : '#e2cfa566'
    q.beginPath()
    q.ellipse(px, py, a, b, r() * PI, 0, 2 * PI)
    q.fill()
  }
  // The station square: pale paving with joints.
  q.fillStyle = '#d9d2c3'
  polyPath(q, SQUARE)
  q.closePath()
  q.fill()
  q.save()
  q.clip()
  q.strokeStyle = '#c4bcac'
  q.lineWidth = 1
  for (let x = -230; x < -110; x += 2.2) {
    polyPath(q, [[x, -60], [x, 50]])
    q.stroke()
  }
  for (let z = -60; z < 50; z += 2.2) {
    polyPath(q, [[-230, z], [-110, z]])
    q.stroke()
  }
  q.restore()
  // Streets: lanes are packed earth; main streets have stone pavements and a grey paved carriageway.
  for (const st of STREETS) if (!st.walk) strokeStreet(q, st, st.w + 1.2, '#cbb187')
  for (const st of STREETS) if (!st.walk) strokeStreet(q, st, st.w, '#e3cfa6')
  for (const st of STREETS) if (st.walk) strokeStreet(q, st, st.w + 0.6, '#b7ad9c')
  for (const st of STREETS) if (st.walk) strokeStreet(q, st, st.w, '#d6cebf')
  for (const st of STREETS) if (st.walk) strokeStreet(q, st, st.w - 2 * st.walk, '#bfb4a0')
  // Tram track beds: darker setts between and beside the rails.
  for (const st of STREETS)
    if (st.tram)
      for (const d of [-1.6, 1.6]) {
        q.lineCap = 'round'
        q.strokeStyle = '#948a7c'
        q.lineWidth = 2.4 * CANVAS.ppm
        polyPath(q, offsetLine(st.pts, d))
        q.stroke()
        q.strokeStyle = '#6f6a64'
        q.lineWidth = 0.25 * CANVAS.ppm
        for (const r of [-0.69, 0.69]) {
          polyPath(q, offsetLine(st.pts, d + r))
          q.stroke()
        }
      }
  brushwork(q, 31, ['#ffffff18', '#00000010'], 9000, [2, 6])
  // Under the viaduct and along the cut: trodden earth.
  q.strokeStyle = '#d4bd92'
  q.lineWidth = 9 * CANVAS.ppm
  polyPath(q, [linePoint(-2), linePoint(S.abutment + 4)])
  q.stroke()
  return c
}
function zebra(q, a, b, w = 4, gap = 0.9) {
  // Stripes across the segment a-b (metres), w long, spaced gap.
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    L = Math.hypot(dx, dz),
    ux = dx / L,
    uz = dz / L
  q.fillStyle = '#f3f2ee'
  for (let t = 0.4; t < L - 0.2; t += gap * 2) {
    const p = [a[0] + ux * t, a[1] + uz * t],
      c1 = [p[0] - uz * w / 2, p[1] + ux * w / 2],
      c2 = [p[0] + uz * w / 2, p[1] - ux * w / 2],
      c3 = [c2[0] + ux * gap, c2[1] + uz * gap],
      c4 = [c1[0] + ux * gap, c1[1] + uz * gap]
    polyPath(q, [c1, c2, c3, c4])
    q.closePath()
    q.fill()
  }
}
function groundCanvasNow() {
  const c = canvas(Math.round(CANVAS.w * CANVAS.ppm), Math.round(CANVAS.h * CANVAS.ppm)),
    q = c.getContext('2d')
  baseField(q, 2026)
  brushwork(q, 13, ['#c9c5bd55', '#d9d5cd55', '#b9b5ad44', '#8fbf6044'], 20000, [3, 8])
  // Pavement tile grid everywhere in the built-up valley (very light).
  q.strokeStyle = '#00000012'
  q.lineWidth = 1
  for (let x = CANVAS.x0; x < CANVAS.x0 + CANVAS.w; x += 3) {
    polyPath(q, [[x, CANVAS.z0], [x, CANVAS.z0 + CANVAS.h]])
    q.stroke()
  }
  for (let z = CANVAS.z0; z < CANVAS.z0 + CANVAS.h; z += 3) {
    polyPath(q, [[CANVAS.x0, z], [CANVAS.x0 + CANVAS.w, z]])
    q.stroke()
  }
  // Station square (west) and plazas: light granite.
  q.fillStyle = '#ddd8cf'
  polyPath(q, SQUARE)
  q.closePath()
  q.fill()
  const W = (st) => (st.walk ? st.w + 4 : st.w + 2)
  for (const st of STREETS) strokeStreet(q, st, W(st) + 0.6, '#a9a59e', 'butt')
  for (const st of STREETS) strokeStreet(q, st, W(st), '#dcd7ce', 'butt')
  for (const st of STREETS) strokeStreet(q, st, W(st) - (st.walk ? 2 * st.walk + 3 : 2), '#5f6772', 'butt')
  // Lane markings: dashed lane lines on the main streets, white edge lines.
  for (const st of STREETS) {
    const half = (W(st) - (st.walk ? 2 * st.walk + 3 : 2)) / 2
    if (half < 3) continue
    q.lineCap = 'butt'
    q.strokeStyle = '#f1f0ea'
    q.lineWidth = 0.15 * CANVAS.ppm
    for (const d of [-half + 0.5, half - 0.5]) {
      q.setLineDash([])
      polyPath(q, offsetLine(st.pts, d))
      q.stroke()
    }
    q.setLineDash([3 * CANVAS.ppm, 4.5 * CANVAS.ppm])
    for (let d = -half + 3.3; d < half - 1.5; d += 3.3) {
      if (abs(d) < 0.3) continue
      polyPath(q, offsetLine(st.pts, d))
      q.stroke()
    }
    q.setLineDash([])
    q.strokeStyle = '#e9c54a'
    q.lineWidth = 0.2 * CANVAS.ppm
    for (const d of [-0.18, 0.18]) {
      polyPath(q, offsetLine(st.pts, d))
      q.stroke()
    }
  }
  // Bus terminal east of Meiji-dori under the new station: asphalt with bay markings.
  q.fillStyle = '#646b75'
  polyPath(q, BUS_TERMINAL)
  q.closePath()
  q.fill()
  q.strokeStyle = '#f1f0ea'
  q.lineWidth = 0.2 * CANVAS.ppm
  for (let z = -30; z < 4; z += 4.5) {
    polyPath(q, [[38, z], [54, z - 2]])
    q.stroke()
  }
  // Zebra crossings at the main junctions, and the diagonal scramble west of the station.
  zebra(q, [-206, -54], [-160, -54], 5)
  zebra(q, [-206, -28], [-160, -28], 5)
  zebra(q, [-208, -52], [-208, -30], 5)
  zebra(q, [-158, -52], [-158, -30], 5)
  zebra(q, [-204, -52], [-162, -30], 4)
  zebra(q, [-204, -30], [-162, -52], 4)
  zebra(q, [-30, -62], [-30, -36], 4)
  zebra(q, [-6, -62], [-4, -36], 4)
  zebra(q, [-28, -64], [-6, -64], 4)
  zebra(q, [-8, -22], [12, -22], 4)
  zebra(q, [290, -126], [312, -108], 4)
  // Planting strips (green) around the towers and along Meiji-dori.
  q.fillStyle = '#86b95c'
  for (const [x, z, a, b] of [[90, -12, 30, 3], [-50, 100, 20, 3], [10, 120, 3, 20], [-60, 30, 3, 6]]) {
    const [px, py] = toCanvas(x, z)
    q.fillRect(px - (a * CANVAS.ppm) / 2, py - (b * CANVAS.ppm) / 2, a * CANVAS.ppm, b * CANVAS.ppm)
  }
  return c
}
function border(c, color) {
  const q = c.getContext('2d'),
    W = c.width,
    H = c.height,
    b = 40
  const g = (x0, y0, x1, y1) => {
    const gr = q.createLinearGradient(x0, y0, x1, y1)
    gr.addColorStop(0, color)
    gr.addColorStop(1, color.slice(0, 7) + '00')
    return gr
  }
  q.fillStyle = g(0, 0, 0, b)
  q.fillRect(0, 0, W, b)
  q.fillStyle = g(0, H, 0, H - b)
  q.fillRect(0, H - b, W, b)
  q.fillStyle = g(0, 0, b, 0)
  q.fillRect(0, 0, b, H)
  q.fillStyle = g(W, 0, W - b, 0)
  q.fillRect(W - b, 0, b, H)
  q.fillStyle = color
  q.fillRect(0, 0, W, 3)
  q.fillRect(0, H - 3, W, 3)
  q.fillRect(0, 0, 3, H)
  q.fillRect(W - 3, 0, 3, H)
  return c
}
function groundMaterial(era) {
  return keep('ground-mat-' + era, () => {
    const c = border(era === 1938 ? groundCanvas1938() : groundCanvasNow(), era === 1938 ? '#b9c38a' : '#c9c6c0'),
      t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping
    t.anisotropy = 16
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    return new T.MeshStandardMaterial({ map: t, roughness: 1 })
  })
}

// ---------- terrain mesh ----------
// The cleaned 4 m grid as one surface, with the cut (portal to abutment, between the wall faces) left open, plus
// rectangular rings from the grid edge out to 3.2 km. Normals come from the height function, so cut edges and the
// ring seam shade smoothly. UVs map world x, z onto the painted ground canvas.
function terrainGeometry() {
  return keep('terrain-geo', () => {
    const { nx, nz } = G,
      pos = [],
      uv = [],
      nor = [],
      idx = []
    const U = (x, z) => [(x - CANVAS.x0) / CANVAS.w, 1 - (z - CANVAS.z0) / CANVAS.h]
    const N = (x, z) => {
      const gx = (terrainAt(x + 1.5, z) - terrainAt(x - 1.5, z)) / 3,
        gz = (terrainAt(x, z + 1.5) - terrainAt(x, z - 1.5)) / 3,
        l = Math.hypot(gx, 1, gz)
      return [-gx / l, 1 / l, -gz / l]
    }
    const vert = (x, z, y = terrainAt(x, z)) => {
      pos.push(x, y, z)
      uv.push(...U(x, z))
      nor.push(...N(x, z))
      return pos.length / 3 - 1
    }
    const base = []
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) base.push(vert(G.x0 + i * G.step, G.z0 + j * G.step))
    const W = CUT_HALF,
      S0 = S.portal,
      S1 = S.abutment
    const so = (p) => lineCoords(p[0], p[1])
    const clip = (poly, f) => {
      const out = []
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length],
          fa = f(a),
          fb = f(b)
        if (fa >= 0) out.push(a)
        if (fa >= 0 !== fb >= 0) {
          const t = fa / (fa - fb)
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        }
      }
      return out
    }
    const fan = (poly) => {
      if (poly.length < 3) return
      const ids = poly.map(([x, z]) => vert(x, z))
      // Polygons are clockwise in x-z seen from above when the cell is; keep the cell winding (upward faces).
      for (let i = 1; i < ids.length - 1; i++) idx.push(ids[0], ids[i + 1], ids[i])
    }
    for (let j = 0; j < nz - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = base[j * nx + i],
          b = base[j * nx + i + 1],
          c = base[(j + 1) * nx + i],
          d = base[(j + 1) * nx + i + 1]
        const x0 = G.x0 + i * G.step,
          z0 = G.z0 + j * G.step,
          cell = [[x0, z0], [x0 + G.step, z0], [x0 + G.step, z0 + G.step], [x0, z0 + G.step]],
          L = cell.map(so)
        const out = L.every(([, o]) => o >= W) || L.every(([, o]) => o <= -W) || L.every(([s]) => s <= S0) || L.every(([s]) => s >= S1)
        if (out) {
          idx.push(a, c, b, b, c, d)
          continue
        }
        const fo = (p) => so(p)[1],
          fs = (p) => so(p)[0]
        fan(clip(cell, (p) => fo(p) - W))
        fan(clip(cell, (p) => -W - fo(p)))
        fan(clip(clip(clip(cell, (p) => W - fo(p)), (p) => fo(p) + W), (p) => S0 - fs(p)))
        fan(clip(clip(clip(cell, (p) => W - fo(p)), (p) => fo(p) + W), (p) => fs(p) - S1))
      }
    // Outer rings: the grid boundary loop pushed outwards.
    const loop = []
    for (let i = 0; i < nx; i++) loop.push([i, 0, 0, -1])
    for (let j = 1; j < nz; j++) loop.push([nx - 1, j, 1, 0])
    for (let i = nx - 2; i >= 0; i--) loop.push([i, nz - 1, 0, 1])
    for (let j = nz - 2; j >= 1; j--) loop.push([0, j, -1, 0])
    // Corners push diagonally.
    for (const v of loop) {
      if (v[0] === 0 && v[1] === 0) (v[2] = -1), (v[3] = -1)
      if (v[0] === nx - 1 && v[1] === 0) (v[2] = 1), (v[3] = -1)
      if (v[0] === nx - 1 && v[1] === nz - 1) (v[2] = 1), (v[3] = 1)
      if (v[0] === 0 && v[1] === nz - 1) (v[2] = -1), (v[3] = 1)
    }
    const D = [0, 6, 16, 34, 70, 130, 230, 400, 650, 1000, 1500, 2200, 3200]
    let prev = loop.map(([i, j]) => base[j * nx + i])
    for (let r = 1; r < D.length; r++) {
      const cur = loop.map(([i, j, dx, dz]) => vert(G.x0 + i * G.step + dx * D[r], G.z0 + j * G.step + dz * D[r]))
      for (let k = 0; k < loop.length; k++) {
        const k2 = (k + 1) % loop.length
        idx.push(prev[k], prev[k2], cur[k], prev[k2], cur[k2], cur[k])
      }
      prev = cur
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeBoundingSphere()
    return g
  })
}
export function terrainMesh(parent, era = 1938) {
  const m = meshOf(parent, terrainGeometry(), groundMaterial(era), 'terrain')
  return m
}

// ---------- the line: portal, cut, track, viaduct ----------
// Wall along the line at offset o (centre of its thickness), from s0 to s1, top and bottom given per chainage.
function lineWall(acc, s0, s1, o, thick, top, bottom, step = 2) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step)),
    oi = o - Math.sign(o) * (thick / 2), // inner face (towards the track)
    oo = o + Math.sign(o) * (thick / 2)
  for (let k = 0; k < n; k++) {
    const a = s0 + ((s1 - s0) * k) / n,
      b = s0 + ((s1 - s0) * (k + 1)) / n,
      ta = top(a),
      tb = top(b),
      ba = bottom(a),
      bb = bottom(b),
      [xia, zia] = linePoint(a, oi),
      [xib, zib] = linePoint(b, oi),
      [xoa, zoa] = linePoint(a, oo),
      [xob, zob] = linePoint(b, oo)
    // Inner face faces the track; outer face faces away. Winding depends on the side.
    if (o > 0) {
      acc.wallV(xib, zib, xia, zia, bb, tb, ba, ta, -b)
      acc.wallV(xoa, zoa, xob, zob, ba, ta, bb, tb, a)
      acc.quad([xia, ta, zia], [xib, tb, zib], [xob, tb, zob], [xoa, ta, zoa], [a, 0], [b, 0], [b, thick], [a, thick])
    } else {
      acc.wallV(xia, zia, xib, zib, ba, ta, bb, tb, a)
      acc.wallV(xob, zob, xoa, zoa, bb, tb, ba, ta, -b)
      acc.quad([xoa, ta, zoa], [xob, tb, zob], [xib, tb, zib], [xia, ta, zia], [a, 0], [b, 0], [b, thick], [a, thick])
    }
  }
  // End caps.
  for (const [sx, flip] of [[s0, 1], [s1, -1]]) {
    const [xi, zi] = linePoint(sx, oi),
      [xo, zo] = linePoint(sx, oo),
      t = top(sx),
      bt = bottom(sx)
    if (flip * Math.sign(o) > 0) acc.wall(xi, zi, xo, zo, bt, t)
    else acc.wall(xo, zo, xi, zi, bt, t)
  }
}
// Track: running rails, sleepers, third rail and its wooden guard board, from s0 to s1.
export function track(parent, s0, s1, opt = {}) {
  const m = materials(),
    g = group(parent)
  g.name = 'track ' + s0 + '-' + s1
  const rails = new Acc(),
    boards = new Acc(),
    third = new Acc()
  const seg = 30
  for (const k of [0, 1]) {
    const oc = k ? TRACK_O : -TRACK_O,
      outer = k ? 1 : -1
    for (let a = s0; a < s1 - 0.01; a += seg) {
      const b = min(s1, a + seg),
        mid = (a + b) / 2,
        L = b - a
      for (const r of [-GAUGE / 2, GAUGE / 2]) {
        const [x, z] = linePoint(mid, oc + r)
        rails.box(x, RAIL_Y - 0.075, z, LINE_YAW, L, 0.15, 0.075, 'sides')
      }
      if (opt.third !== false) {
        const [x3, z3] = linePoint(mid, oc + outer * (GAUGE / 2 + 0.62))
        third.box(x3, RAIL_Y - 0.06, z3, LINE_YAW, L, 0.1, 0.09, 'sides')
        const [xb, zb] = linePoint(mid, oc + outer * (GAUGE / 2 + 0.66))
        boards.box(xb, RAIL_Y + 0.13, zb, LINE_YAW, L, 0.035, 0.34, 'all')
      }
    }
  }
  meshOf(g, rails.geometry(), m.rail, 'rails')
  if (opt.third !== false) {
    meshOf(g, third.geometry(), m.steel, 'third rail')
    meshOf(g, boards.geometry(), m.board, 'guard boards')
  }
  // Sleepers as one instanced mesh.
  const pitch = 0.65,
    n = floor((s1 - s0) / pitch),
    sl = new T.InstancedMesh(keep('sleeper-geo', () => new T.BoxGeometry(1, 1, 1)), opt.now ? m.sleeperNow : m.sleeper, n * 2),
    mx = new T.Matrix4(),
    q = new T.Quaternion().setFromEuler(new T.Euler(0, LINE_YAW, 0)),
    sc = new T.Vector3(0.22, 0.14, 2.3)
  let c = 0
  for (const k of [0, 1])
    for (let i = 0; i < n; i++) {
      const [x, z] = linePoint(s0 + (i + 0.5) * pitch, k ? TRACK_O : -TRACK_O)
      mx.compose(new T.Vector3(x, RAIL_Y - 0.22, z), q, sc)
      sl.setMatrixAt(c++, mx)
    }
  sl.castShadow = sl.receiveShadow = true
  sl.name = 'sleepers'
  g.add(sl)
  return g
}
// The box portal in the hillside, the tunnel behind it, and the road deck with its railing over the mouth.
function portal(parent, era) {
  const m = materials(),
    g = group(parent),
    con = era === 1938 ? m.concrete : m.concreteNow,
    face = new Acc(),
    top = DECK_TOP,
    open = 4.5, // half width of the opening (9 m)
    oTop = RAIL_Y + 4.5,
    floorY = CUT_FLOOR - 0.6
  g.name = 'portal'
  // Head wall: s from -1.2 to 0, o from -7.5 to 7.5, with the opening.
  const hw = (o0, o1, y0, y1) => {
    const [x, z] = linePoint(-0.6, (o0 + o1) / 2)
    face.box(x, (y0 + y1) / 2, z, LINE_YAW, 1.2, y1 - y0, o1 - o0)
  }
  hw(-7.6, -open, floorY, top)
  hw(open, 7.6, floorY, top)
  hw(-open, open, oTop, top)
  // Cornice band and parapet with a top rail.
  const [cx, cz] = linePoint(0.05, 0)
  face.box(cx, top - 0.35, cz, LINE_YAW, 0.5, 0.5, 15.8)
  meshOf(g, face.geometry(), con, 'portal head wall')
  const rail = new Acc()
  const [px, pz] = linePoint(-0.25, 0)
  rail.box(px, top + 1.0, pz, LINE_YAW, 0.22, 0.14, 15.4)
  rail.box(px, top + 0.55, pz, LINE_YAW, 0.12, 0.1, 15.4)
  for (let o = -7.5; o <= 7.51; o += 1.5) {
    const [x, z] = linePoint(-0.25, o)
    rail.box(x, top + 0.5, z, LINE_YAW, 0.22, 1.0, 0.22)
  }
  meshOf(g, rail.geometry(), era === 1938 ? m.railing : m.white, 'deck railing')
  // Road deck slab over the mouth (s -7 to 0) with a kerb on the east side.
  const deck = new Acc()
  const [dx, dz] = linePoint(-3.6, 0)
  deck.box(dx, top - 0.1, dz, LINE_YAW, 7.2, 0.5, 16)
  meshOf(g, deck.geometry(), era === 1938 ? m.earth : m.concreteNow, 'road deck')
  // Tunnel: dark box behind the head wall with a row of centre columns receding into the dark.
  const tun = new Acc(),
    far = -70
  const [tx, tz] = linePoint((far - 1.2) / 2, 0),
    L = -1.2 - far
  // Inner walls and soffit (faces pointing inwards): build as thin boxes.
  const tw = (o, w) => {
    const [x, z] = linePoint((far - 1.2) / 2, o)
    tun.box(x, (floorY + oTop) / 2, z, LINE_YAW, L, oTop - floorY, w)
  }
  tw(-open - 0.4, 0.8)
  tw(open + 0.4, 0.8)
  tun.box(tx, oTop + 0.4, tz, LINE_YAW, L, 0.8, 2 * open + 1.6)
  for (let s = -9; s > far + 2; s -= 4.5) {
    const [x, z] = linePoint(s, 0)
    tun.box(x, (CUT_FLOOR + oTop) / 2, z, LINE_YAW, 0.5, oTop - CUT_FLOOR, 0.5)
  }
  meshOf(g, tun.geometry(), m.tunnel, 'tunnel')
  const end = new Acc(),
    [ex, ez] = linePoint(far + 0.5, 0)
  end.box(ex, (floorY + oTop) / 2, ez, LINE_YAW, 0.4, oTop - floorY + 1, 2 * open + 1)
  meshOf(g, end.geometry(), m.black, 'tunnel end', false)
  // Floor inside the tunnel (dark ballast).
  const fl = new Acc(),
    [fx, fz] = linePoint((far - 1.2) / 2 + 0.6, 0)
  fl.box(fx, CUT_FLOOR - 0.25, fz, LINE_YAW, L + 1.2, 0.5, 2 * open)
  meshOf(g, fl.geometry(), m.dark, 'tunnel floor', false)
  return g
}
// The open cut and retained fill from the portal to the abutment: ballast bed, a tall retaining wall on the north
// (Miyamasu-zaka) side and a lower one on the south, both carried on as parapets over the fill.
function cut(parent, era) {
  const m = materials(),
    g = group(parent),
    con = era === 1938 ? m.concrete : m.concreteNow,
    walls = new Acc(),
    thick = 0.6,
    oN = CUT_HALF + thick / 2,
    oS = -oN
  g.name = 'cut'
  const bankN = (s) => terrainAt(...linePoint(s, CUT_HALF + 0.9)),
    bankS = (s) => terrainAt(...linePoint(s, -CUT_HALF - 0.9)),
    par = RAIL_Y + 1.0
  lineWall(walls, S.portal, S.abutment, oN, thick, (s) => max(bankN(s) + 0.25, par), (s) => min(bankN(s), CUT_FLOOR) - 1.2)
  lineWall(walls, S.portal, S.abutment, oS, thick, (s) => max(bankS(s) + 0.25, par), (s) => min(bankS(s), CUT_FLOOR) - 1.2)
  meshOf(g, walls.geometry(), con, 'retaining walls')
  // Ballast bed.
  const bed = new Acc(),
    [bx, bz] = linePoint((S.portal + S.abutment) / 2, 0)
  bed.box(bx, CUT_FLOOR - 0.6, bz, LINE_YAW, S.abutment - S.portal, 1.2, 2 * CUT_HALF)
  meshOf(g, bed.geometry(), m.ballast, 'ballast bed')
  // A fence along the top of both walls where they retain the bank (1938: timber; today: steel mesh posts).
  const fence = new Acc()
  for (const [o, bank] of [[oN, bankN], [oS, bankS]])
    for (let s = 1; s < S.abutment; s += 2.4) {
      const [x, z] = linePoint(s, o),
        y = max(bank(s) + 0.25, par)
      fence.box(x, y + 0.55, z, LINE_YAW, 0.1, 1.1, 0.1)
    }
  for (const [o, bank] of [[oN, bankN], [oS, bankS]])
    for (let s = 1; s < S.abutment - 2.4; s += 2.4) {
      const a = [...linePoint(s, o)],
        b = [...linePoint(s + 2.4, o)],
        ya = max(bank(s) + 0.25, par),
        yb = max(bank(s + 2.4) + 0.25, par)
      for (const hgt of [0.5, 1.0]) {
        const mid = [(a[0] + b[0]) / 2, (ya + yb) / 2 + hgt, (a[1] + b[1]) / 2]
        const L = Math.hypot(b[0] - a[0], yb - ya, b[1] - a[1])
        const o3 = new T.Mesh(keep('unit-box', () => new T.BoxGeometry(1, 1, 1)), era === 1938 ? m.fence : m.steelLight)
        o3.position.set(...mid)
        o3.scale.set(L, 0.07, 0.06)
        o3.rotation.set(0, LINE_YAW, Math.atan2(yb - ya, 2.4))
        g.add(o3)
      }
    }
  meshOf(g, fence.geometry(), era === 1938 ? m.fence : m.steelLight, 'fence posts')
  batch(g)
  return shadows(g)
}
// Steel viaduct: plate girders (two per track) on portal-frame bents with haunches, from the abutment to the store,
// plus the open deck (steel plate under the sleepers), walkways and lattice railings.
function latticeTexture() {
  return keep('lattice', () => {
    const c = canvas(256, 64),
      q = c.getContext('2d')
    q.clearRect(0, 0, 256, 64)
    q.strokeStyle = '#ffffff'
    q.lineWidth = 6
    q.strokeRect(3, 3, 250, 58)
    q.lineWidth = 4
    for (let x = 0; x < 256; x += 32) {
      q.beginPath()
      q.moveTo(x, 4)
      q.lineTo(x + 32, 60)
      q.moveTo(x + 32, 4)
      q.lineTo(x, 60)
      q.stroke()
    }
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = T.RepeatWrapping
    t.anisotropy = 8
    return t
  })
}
// opt.bentFrom / opt.bentTo: chainages where portal-frame bents may stand (default: abutment to the store's east
// face; the store and the platform deck carry the 1938 line west of it). opt.skip(s): joints carried by something else.
function viaduct(parent, era, spans, opt = {}) {
  const m = materials(),
    g = group(parent),
    paint = era === 1938 ? m.steel : m.steelNow,
    girders = new Acc(),
    stiff = new Acc(),
    deck = new Acc(),
    bents = new Acc(),
    feet = new Acc(),
    deckY = RAIL_Y - 0.3 // underside of the sleepers
  g.name = 'viaduct'
  for (const [a, b, depth] of spans) {
    const L = b - a,
      mid = (a + b) / 2
    for (const o of [-2.75, -0.85, 0.85, 2.75]) {
      const [x, z] = linePoint(mid, o),
        outer = abs(o) > 2
      girders.box(x, deckY - depth / 2, z, LINE_YAW, L - 0.1, depth - 0.12, 0.05) // web
      girders.box(x, deckY - 0.04, z, LINE_YAW, L - 0.1, 0.08, 0.42) // top flange
      girders.box(x, deckY - depth + 0.04, z, LINE_YAW, L - 0.1, 0.08, 0.42) // bottom flange
      if (outer)
        for (let s = a + 0.9; s < b - 0.5; s += 1.6) {
          const [sx, sz] = linePoint(s, o + Math.sign(o) * 0.08)
          stiff.box(sx, deckY - depth / 2, sz, LINE_YAW, 0.09, depth - 0.14, 0.14)
        }
    }
    // Deck plate under the sleepers, walkway plates and the lattice railing.
    const [dx, dz] = linePoint(mid, 0)
    deck.box(dx, deckY - 0.1, dz, LINE_YAW, L, 0.12, 6.0)
    for (const o of [-3.3, 3.3]) {
      const [wx, wz] = linePoint(mid, o)
      deck.box(wx, deckY - 0.05, wz, LINE_YAW, L, 0.08, 0.7)
    }
  }
  meshOf(g, girders.geometry(), paint, 'plate girders')
  meshOf(g, stiff.geometry(), paint, 'stiffeners')
  meshOf(g, deck.geometry(), era === 1938 ? m.steelLight : m.deckNow, 'deck')
  // Railings along both walkways: posts and an alpha-tested lattice panel.
  const s0 = spans[0][0],
    s1 = spans[spans.length - 1][1],
    lat = latticeTexture().clone()
  lat.needsUpdate = true
  lat.repeat.set((s1 - s0) / 4, 1)
  const latMat = new T.MeshStandardMaterial({ color: era === 1938 ? '#627069' : '#dfe6ea', map: lat, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.6 })
  for (const o of [-3.62, 3.62]) {
    const [x, z] = linePoint((s0 + s1) / 2, o),
      p = new T.Mesh(keep('unit-plane', () => new T.PlaneGeometry(1, 1)), latMat)
    p.position.set(x, deckY + 0.55, z)
    p.rotation.y = LINE_YAW
    p.scale.set(s1 - s0, 1.0, 1)
    p.castShadow = true
    g.add(p)
    const post = new Acc()
    for (let s = s0; s <= s1; s += 2) {
      const [px, pz] = linePoint(s, o)
      post.box(px, deckY + 0.55, pz, LINE_YAW, 0.08, 1.1, 0.08)
    }
    const [hx, hz] = linePoint((s0 + s1) / 2, o)
    post.box(hx, deckY + 1.1, hz, LINE_YAW, s1 - s0, 0.07, 0.1)
    meshOf(g, post.geometry(), paint, 'railing posts')
  }
  // Bents: portal frames under every span joint: two columns, a cap beam and curved haunches (stepped plates).
  const joints = [...new Set(spans.flatMap(([a, b]) => [a, b]))]
  for (const s of joints) {
    if (s <= (opt.bentFrom ?? S.abutment) + 0.1 || s >= (opt.bentTo ?? S.storeEast) - 0.5 || opt.skip?.(s)) continue
    const depth = max(...spans.filter(([a, b]) => abs(a - s) < 0.1 || abs(b - s) < 0.1).map((v) => v[2])),
      capTop = deckY - depth,
      capH = 0.8
    const [cx, cz] = linePoint(s, 0)
    bents.box(cx, capTop - capH / 2, cz, LINE_YAW, 0.7, capH, 8.2)
    for (const o of [-3.4, 3.4]) {
      const [x, z] = linePoint(s, o),
        gy = terrainAt(x, z),
        top = capTop - capH,
        hgt = top - gy + 0.3
      if (hgt > 0.2) bents.box(x, gy - 0.3 + hgt / 2, z, LINE_YAW, 0.6, hgt, 0.6)
      // Haunch: three stepped plates between column and cap beam, inner side.
      for (let k = 0; k < 3; k++) {
        const w = 0.9 - k * 0.28,
          [hx, hz] = linePoint(s, o - Math.sign(o) * (0.3 + w / 2))
        if (top - k * 0.3 - 0.15 > gy) bents.box(hx, top - 0.15 - k * 0.3, hz, LINE_YAW, 0.5, 0.3, w)
      }
      feet.box(x, gy + 0.15, z, LINE_YAW, 1.3, 0.7, 1.3)
    }
  }
  meshOf(g, bents.geometry(), paint, 'bents')
  meshOf(g, feet.geometry(), era === 1938 ? m.concrete : m.concreteNow, 'footings')
  if (opt.abutment === false) return shadows(g)
  // The abutment at the start of the steel: a concrete block under the first girders.
  const ab = new Acc(),
    [ax, az] = linePoint(S.abutment - 0.8, 0),
    ay = terrainAt(ax, az) - 1
  ab.box(ax, (ay + deckY) / 2, az, LINE_YAW, 1.6, deckY - ay, 2 * CUT_HALF + 1.2)
  meshOf(g, ab.geometry(), era === 1938 ? m.concrete : m.concreteNow, 'abutment')
  return shadows(g)
}
const SPANS_EAST = () => {
  const j = [S.abutment, ...S.bents, S.storeEast + 0.5]
  return j.slice(0, -1).map((a, i) => [a, j[i + 1], j[i + 1] - a > 20 ? 1.7 : 1.15])
}

// ---------- 1938 buildings on the line ----------
// Window-band facade for the Toyoko department store: cream tile, piers every bay, tall windows (one tile = 4 m bay
// x 4.4 m storey). No lettering anywhere.
function storeMaterial() {
  return keep('store-mat', () => {
    const c = canvas(256, 256),
      q = c.getContext('2d')
    q.fillStyle = '#f0e2bf'
    q.fillRect(0, 0, 256, 256)
    q.fillStyle = '#e4d3aa'
    q.fillRect(0, 0, 26, 256)
    q.fillStyle = '#6f8fa8'
    q.fillRect(44, 52, 168, 150)
    q.fillStyle = '#9db8cc'
    q.fillRect(50, 58, 70, 138)
    q.fillStyle = '#e9dcbc'
    q.fillRect(124, 52, 8, 150)
    q.fillRect(44, 120, 168, 6)
    q.fillStyle = '#d9c79c'
    q.fillRect(36, 200, 184, 10)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(1 / 4, 1 / 4.4)
    t.anisotropy = 8
    return new T.MeshStandardMaterial({ map: t, roughness: 0.8 })
  })
}
// Prism from a convex x-z polygon (counter-clockwise seen from above, i.e. clockwise in x,z with z south),
// walls with metre UVs (u along the perimeter, v from base), and a flat top. Edges flagged in `inner` get matB.
function prism(accA, accB, poly, y0, y1, vBase, innerEdge = () => false, topAcc = accA) {
  let u = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      acc = innerEdge(a, b) ? accB : accA
    acc.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [u, y0 - vBase], [u + Math.hypot(b[0] - a[0], b[1] - a[1]), y0 - vBase], [u + Math.hypot(b[0] - a[0], b[1] - a[1]), y1 - vBase], [u, y1 - vBase])
    u += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  if (topAcc) for (let i = 1; i < poly.length - 1; i++) topAcc.tri([poly[0][0], y1, poly[0][1]], [poly[i + 1][0], y1, poly[i + 1][1]], [poly[i][0], y1, poly[i][1]], poly[0], poly[i + 1], poly[i])
}
function clipXZ(poly, f) {
  const out = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      fa = f(a),
      fb = f(b)
    if (fa >= 0) out.push(a)
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}
// Wall orientation used by prism(): a polygon listed with increasing angle in the x-z plane (x east, z south) runs
// clockwise seen from above, and its walls face outwards with the Acc winding.
const rect = (x0, x1, z0, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]
export function toyokoStore(parent) {
  const m = materials(),
    g = group(parent),
    fac = new Acc(),
    inner = new Acc(),
    roofs = new Acc(),
    { x0, x1, z0, z1 } = STORE,
    gy = min(terrainAt(x0, z0), terrainAt(x1, z0), terrainAt(x0, z1), terrainAt(x1, z1)) - 0.4,
    f3 = RAIL_Y, // 3rd floor (the line runs at this level)
    f4 = f3 + 4.4,
    roof = f3 + 5 * 4.4,
    vBase = f3 - 2 * 4.4 // so the window bands line up with the upper storeys
  g.name = 'toyoko store'
  const foot = rect(x0, x1, z0, z1),
    corridor = 5.4
  prism(fac, inner, foot, gy, f3, vBase, () => false, null)
  const isCut = (a, b) => abs(lineCoords(...a)[1] - lineCoords(...b)[1]) < 0.05 && abs(abs(lineCoords(...a)[1]) - corridor) < 0.05
  const north = clipXZ(foot, (p) => lineCoords(...p)[1] - corridor),
    south = clipXZ(foot, (p) => -corridor - lineCoords(...p)[1])
  prism(fac, inner, north, f3, f4, vBase, isCut, null)
  prism(fac, inner, south, f3, f4, vBase, isCut, null)
  prism(fac, inner, foot, f4, roof, vBase, () => false, roofs)
  // Corridor ceiling and floor (dark), seen through the arched openings.
  const corr = clipXZ(clipXZ(foot, (p) => corridor - lineCoords(...p)[1]), (p) => lineCoords(...p)[1] + corridor)
  for (let i = 1; i < corr.length - 1; i++) {
    inner.tri([corr[0][0], f4 - 0.02, corr[0][1]], [corr[i][0], f4 - 0.02, corr[i][1]], [corr[i + 1][0], f4 - 0.02, corr[i + 1][1]], [0, 0], [1, 0], [1, 1])
    inner.tri([corr[0][0], f3 - 0.35, corr[0][1]], [corr[i + 1][0], f3 - 0.35, corr[i + 1][1]], [corr[i][0], f3 - 0.35, corr[i][1]], [0, 0], [1, 0], [1, 1])
  }
  meshOf(g, fac.geometry(), storeMaterial(), 'store facade')
  meshOf(g, inner.geometry(), m.dark, 'store corridor', false)
  meshOf(g, roofs.geometry(), m.platform, 'store roof')
  // Cornice, ground-floor canopy band and the stepped tower on the north side.
  const det = new Acc()
  det.box((x0 + x1) / 2, roof + 0.5, (z0 + z1) / 2, 0, x1 - x0 + 0.8, 1.0, z1 - z0 + 0.8)
  det.box((x0 + x1) / 2, gy + 5.0, z0 - 0.9, 0, x1 - x0 - 6, 0.3, 1.8)
  const tx = -44,
    tz = -3
  let y = roof + 1
  for (const [w, h] of [[16, 7.5], [11, 6], [6.5, 4.5]]) {
    det.box(tx, y + h / 2, tz, 0, w, h, w)
    det.box(tx, y + h + 0.25, tz, 0, w + 0.8, 0.5, w + 0.8)
    y += h + 0.5
  }
  det.box(tx, y + 3, tz, 0, 0.25, 6, 0.25)
  meshOf(g, det.geometry(), m.cream, 'store details')
  // Tower windows: dark slots on each face of the lower two tiers.
  const win = new Acc()
  y = roof + 1
  for (const [w, h] of [[16, 7.5], [11, 6]]) {
    for (const k of [-1, 0, 1]) {
      win.box(tx + k * w * 0.28, y + h * 0.55, tz - w / 2 - 0.02, 0, w * 0.12, h * 0.55, 0.06)
      win.box(tx + k * w * 0.28, y + h * 0.55, tz + w / 2 + 0.02, 0, w * 0.12, h * 0.55, 0.06)
      win.box(tx - w / 2 - 0.02, y + h * 0.55, tz + k * w * 0.28, 0, 0.06, h * 0.55, w * 0.12)
      win.box(tx + w / 2 + 0.02, y + h * 0.55, tz + k * w * 0.28, 0, 0.06, h * 0.55, w * 0.12)
    }
    y += h + 0.5
  }
  meshOf(g, win.geometry(), m.glassDark, 'tower windows')
  // Arched surrounds where the line enters (east face) and leaves (west face): a segmental arch frame.
  for (const [x, nxs] of [[x1, 1], [x0, -1]]) {
    const s = sAtX(x),
      [, zc] = linePoint(s, 0),
      wOpen = (2 * corridor) / LINE_DIR[0] / -1,
      arch = archFrame(abs(wOpen) + 1.6, f4 - f3 + 1.6)
    arch.position.set(x + nxs * 0.06, (f3 + f4) / 2 + 0.55, zc)
    arch.rotation.y = nxs > 0 ? PI / 2 : -PI / 2
    g.add(arch)
  }
  return shadows(g)
}
function archFrame(w, h) {
  const mt = keep('arch-mat', () => {
    const c = canvas(512, 256),
      q = c.getContext('2d')
    q.clearRect(0, 0, 512, 256)
    // Facade colour around a segmental arch opening, with a moulded band along the arch.
    q.fillStyle = '#f0e2bf'
    q.fillRect(0, 0, 512, 256)
    q.globalCompositeOperation = 'destination-out'
    q.beginPath()
    q.moveTo(38, 256)
    q.lineTo(38, 96)
    q.quadraticCurveTo(256, 18, 474, 96)
    q.lineTo(474, 256)
    q.closePath()
    q.fill()
    q.globalCompositeOperation = 'source-over'
    q.strokeStyle = '#cdb890'
    q.lineWidth = 22
    q.beginPath()
    q.moveTo(38, 256)
    q.lineTo(38, 96)
    q.quadraticCurveTo(256, 18, 474, 96)
    q.lineTo(474, 256)
    q.stroke()
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    return new T.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.8, side: T.DoubleSide })
  })
  const p = new T.Mesh(keep('unit-plane', () => new T.PlaneGeometry(1, 1)), mt)
  p.scale.set(w, h, 1)
  p.receiveShadow = true
  return p
}
// Covered 3rd-floor platform deck bridging the Toyoko and Yamanote tracks, from inside the store to the Tamaden east
// face: two side platforms flanking the two tracks, a steel-girder deck on bents set between the railway tracks, an
// open-sided shed roof on columns, low parapets so a car shows above them.
export function platformDeck(parent, era = 1938, s0 = S.deckEast - 8, s1 = S.tamadenEast) {
  const m = materials(),
    g = group(parent),
    paint = era === 1938 ? m.steel : m.steelNow,
    slab = new Acc(),
    edge = new Acc(),
    steel = new Acc(),
    roof = new Acc(),
    par = new Acc(),
    L = s1 - s0,
    mid = (s0 + s1) / 2,
    deckY = RAIL_Y - 0.3,
    pTop = PLATFORM_Y
  g.name = 'platform deck'
  // Track bed slab between the platforms, platform slabs, girder fascias.
  const [cx, cz] = linePoint(mid, 0)
  slab.box(cx, deckY - 0.15, cz, LINE_YAW, L, 0.3, 6.6)
  for (const sg of [-1, 1]) {
    const [px, pz] = linePoint(mid, sg * 6.3)
    slab.box(px, pTop - 0.75, pz, LINE_YAW, L, 1.5, 6.0)
    const [ex, ez] = linePoint(mid, sg * 3.45)
    edge.box(ex, pTop - 0.03, ez, LINE_YAW, L, 0.08, 0.4)
    const [fx, fz] = linePoint(mid, sg * 9.45)
    steel.box(fx, deckY - 0.9, fz, LINE_YAW, L, 1.6, 0.3) // fascia girder
    par.box(fx, pTop + 0.5, fz, LINE_YAW, L, 1.0, 0.3) // parapet
  }
  meshOf(g, slab.geometry(), era === 1938 ? m.platform : m.concreteNow, 'platform slabs')
  meshOf(g, edge.geometry(), m.edge, 'platform edges')
  meshOf(g, par.geometry(), era === 1938 ? m.plaster : m.concreteNow, 'parapets')
  // Deck girders underneath (between the fascias) and bents on lines parallel to the railway tracks.
  for (const o of [-6.3, -1.8, 1.8, 6.3]) {
    const [x, z] = linePoint(mid, o)
    steel.box(x, deckY - 1.0, z, LINE_YAW, L, 1.4, 0.35)
  }
  for (const bx of [-93.2, -104.0, -115.4, -127.5]) {
    const sb = sAtX(bx)
    if (sb < s0 + 2 || sb > s1 - 1) continue
    // Bent beam runs along the railway (a little east of north); columns at both deck edges.
    for (const sg of [-1, 1]) {
      const o = sg * 9.0,
        [x, z] = linePoint(sb, o),
        cxr = jrX(z) - JR.yamanote + bx,
        gy = terrainAt(cxr, z),
        top = deckY - 1.7
      steel.box(cxr, (gy + top) / 2, z, 0, 0.7, top - gy, 0.7)
    }
    const [x1, z1] = linePoint(sb, 9.6),
      [x2, z2] = linePoint(sb, -9.6),
      zc = (z1 + z2) / 2
    steel.box(jrX(zc) - JR.yamanote + bx, deckY - 2.1, zc, 0, 0.8, 0.9, abs(z2 - z1) + 1)
  }
  meshOf(g, steel.geometry(), paint, 'deck steel')
  // Shed roof: columns along the platforms, shallow gable over the whole deck, trusses across.
  const cols = new Acc(),
    eave = pTop + 4.3,
    ridge = pTop + 5.6
  for (let s = s0 + 3; s < s1 - 1; s += 7.5)
    for (const sg of [-1, 1]) {
      const [x, z] = linePoint(s, sg * 8.7)
      cols.box(x, (pTop + eave) / 2, z, LINE_YAW, 0.3, eave - pTop, 0.3)
      const [tx, tz] = linePoint(s, sg * 4.6)
      cols.box(tx, eave - 0.15 + 0.3, tz, LINE_YAW, 0.2, 0.3, 8.6)
    }
  meshOf(g, cols.geometry(), paint, 'roof columns')
  for (const sg of [-1, 1]) {
    const a0 = linePoint(s0, sg * 10.2),
      a1 = linePoint(s1, sg * 10.2),
      b0 = linePoint(s0, 0),
      b1 = linePoint(s1, 0),
      y0 = eave - 0.2,
      y1 = ridge
    if (sg > 0) roof.quad([a0[0], y0, a0[1]], [b0[0], y1, b0[1]], [b1[0], y1, b1[1]], [a1[0], y0, a1[1]], [0, 0], [0, 10.2], [L, 10.2], [L, 0])
    else roof.quad([a1[0], y0, a1[1]], [b1[0], y1, b1[1]], [b0[0], y1, b0[1]], [a0[0], y0, a0[1]], [0, 0], [0, 10.2], [L, 10.2], [L, 0])
  }
  const roofMat = keep('deck-roof-' + era, () => {
    const r = (era === 1938 ? m.tin : m.concreteNow).clone()
    r.side = T.DoubleSide
    return r
  })
  meshOf(g, roof.geometry(), roofMat, 'deck roof')
  const fascia = new Acc()
  for (const sg of [-1, 1]) {
    const [x, z] = linePoint(mid, sg * 10.2)
    fascia.box(x, eave - 0.35, z, LINE_YAW, L, 0.5, 0.15)
  }
  meshOf(g, fascia.geometry(), era === 1938 ? m.cream : m.white, 'roof fascia')
  return shadows(g)
}
// Simple stand-in for the Tamaden Building (another module builds the real one): a light 4-storey block on the
// footprint, with the 3rd-floor openings where the tracks pass through east to west.
export function tamadenPlaceholder(parent) {
  const g = group(parent),
    a = new Acc(),
    d = new Acc(),
    { s0, s1, half, ground, floors } = TAMADEN,
    f3 = ground + floors[0] + floors[1],
    f4 = f3 + floors[2],
    roof = f4 + floors[3],
    open = 5.4
  g.name = 'tamaden-placeholder'
  const L = s1 - s0,
    mid = (s0 + s1) / 2,
    by = ground - 1
  const add = (sA, sB, o0, o1, y0, y1) => {
    const [x, z] = linePoint((sA + sB) / 2, (o0 + o1) / 2)
    a.box(x, (y0 + y1) / 2, z, LINE_YAW, sB - sA, y1 - y0, o1 - o0)
  }
  add(s0, s1, -half, half, by, f3)
  add(s0, s1, -half, half, f4, roof)
  add(s0, s1, open, half, f3, f4)
  add(s0, s1, -half, -open, f3, f4)
  // Soffit of the through passage, set back from both faces so its edge does not read as a floating black line.
  const [cx, cz] = linePoint(mid, 0)
  d.box(cx, f4 - 0.1, cz, LINE_YAW, L - 4, 0.2, 2 * open)
  meshOf(g, a.geometry(), std('#e6e0d2'), 'tamaden placeholder')
  meshOf(g, d.geometry(), std('#6b665e'), 'tamaden placeholder opening', false)
  return shadows(g)
}

// ---------- government railway (Yamanote) and Toyoko tracks ----------
// Both double tracks on a raised, retained formation through the station (rail about 20 m, 4-5 m above the valley
// floor), the Yamanote continuing north on its embankment, with a bridge over the street at the north end and
// overhead line masts. The Toyoko pair ends at buffer stops beside the department store with a covered platform.
export function railways(parent, era = 1938) {
  const m = materials(),
    g = group(parent),
    fill = new Acc(),
    ball = new Acc(),
    rails = new Acc(),
    masts = new Acc(),
    under = -40, // street under the tracks at the north end of the station
    zN = -560,
    zS = 600,
    seg = 8
  g.name = 'railways'
  const rail = (z) => JR.rail + (z < -150 ? 0.5 * clamp((-150 - z) / 200) : 0)
  // Formation: a retained block with vertical walls (gap for the street), x from yamanote-9 to toyoko+5.
  for (let z = zN; z < zS; z += seg) {
    const za = z,
      zb = z + seg
    if (zb > under - 7 && za < under + 7) continue
    const xa0 = jrX(za) - 7.5,
      xb0 = jrX(zb) - 7.5,
      toy = era === 1938 ? za > -18 && za < 150 : true,
      xa1 = (toy ? jrX(za, 'toyoko') + 5.5 : jrX(za) + 7.5),
      xb1 = (toy ? jrX(zb, 'toyoko') + 5.5 : jrX(zb) + 7.5),
      ta = rail(za) - 0.45,
      tb = rail(zb) - 0.45,
      ga = min(terrainAt(xa0, za), terrainAt(xa1, za)) - 0.6,
      gb = min(terrainAt(xb0, zb), terrainAt(xb1, zb)) - 0.6
    fill.wallV(xa0, za, xb0, zb, ga, ta, gb, tb)
    fill.wallV(xb1, zb, xa1, za, gb, tb, ga, ta)
    ball.quad([xa0, ta, za], [xb0, tb, zb], [xb1, tb, zb], [xa1, ta, za], [xa0, za], [xb0, zb], [xb1, zb], [xa1, za])
  }
  // End walls at the street gap.
  for (const zg of [under - 7, under + 7]) {
    const x0 = jrX(zg) - 7.5,
      x1 = jrX(zg) + 7.5,
      t = rail(zg) - 0.45,
      gy = terrainAt(jrX(zg), zg) - 0.6
    if (zg < under) fill.wall(x1, zg, x0, zg, gy, t)
    else fill.wall(x0, zg, x1, zg, gy, t)
  }
  meshOf(g, fill.geometry(), era === 1938 ? m.concrete : m.concreteNow, 'railway formation')
  meshOf(g, ball.geometry(), m.ballast, 'railway ballast')
  // Bridge girders over the street.
  const br = new Acc(),
    zc = under
  for (const dx of [-6.6, -2.2, 2.2, 6.6]) br.box(jrX(zc) + dx, rail(zc) - 1.3, zc, -0.1, 0.5, 1.6, 15)
  meshOf(g, br.geometry(), era === 1938 ? m.steel : m.steelNow, 'street bridge')
  // Rails and sleepers for the four tracks. 1938: the Toyoko pair ends at buffer stops beside the department store.
  // Today the Toyoko Line runs underground (since 2013), so the second pair is a generic JR through pair with no
  // buffer stops, platform or canopy.
  const sleepers = [],
    old = era === 1938,
    tEnd = (which) => (which === 'toyoko' && old ? 160 : zS)
  const tracks = [
    ['yamanote', -1.9],
    ['yamanote', 1.9],
    ['toyoko', -1.9, old ? -14 : zN],
    ['toyoko', 1.9, old ? -14 : zN],
  ]
  for (const [which, dx, zStart = zN] of tracks) {
    const zEnd = tEnd(which)
    for (let z = zStart; z < zEnd; z += seg) {
      const z2 = min(zEnd, z + seg)
      for (const r of [-0.7175, 0.7175]) {
        const xa = jrX(z, which) + dx + r,
          xb = jrX(z2, which) + dx + r,
          ya = rail(z),
          yb = rail(z2)
        rails.quad([xa - 0.04, ya, z], [xb - 0.04, yb, z2], [xb + 0.04, yb, z2], [xa + 0.04, ya, z])
        rails.wallV(xa - 0.04, z, xb - 0.04, z2, ya - 0.15, ya, yb - 0.15, yb)
        rails.wallV(xb + 0.04, z2, xa + 0.04, z, yb - 0.15, yb, ya - 0.15, ya)
      }
      if (z % 1 === 0) for (let zz = z; zz < z2; zz += 0.7) sleepers.push([jrX(zz, which) + dx, rail(zz) - 0.3, zz])
    }
  }
  meshOf(g, rails.geometry(), m.rail, 'jr rails')
  const sl = new T.InstancedMesh(keep('sleeper-geo', () => new T.BoxGeometry(1, 1, 1)), m.sleeper, sleepers.length),
    mx = new T.Matrix4(),
    q = new T.Quaternion().setFromEuler(new T.Euler(0, -0.09, 0)),
    sc = new T.Vector3(2.4, 0.14, 0.24)
  sleepers.forEach((p, i) => sl.setMatrixAt(i, mx.compose(new T.Vector3(...p), q, sc)))
  sl.castShadow = sl.receiveShadow = true
  g.add(sl)
  // Buffer stops and the covered Toyoko platform east of its tracks (1938 only).
  const misc = new Acc()
  if (old) {
  for (const dx of [-1.9, 1.9]) misc.box(jrX(-14, 'toyoko') + dx, JR.rail + 0.5, -14.5, 0, 2.2, 1.0, 0.6)
  const px = jrX(40, 'toyoko') + 4.0
  misc.box(px, JR.rail + 0.5, 45, -0.09, 3.6, 1.0, 120)
  meshOf(g, misc.geometry(), era === 1938 ? m.platform : m.concreteNow, 'toyoko platform')
  const can = new Acc()
  for (let z = -10; z < 104; z += 8) {
    if (z > 8 && z < 34) continue // keep clear under the Ginza deck
    can.box(jrX(z, 'toyoko') + 4.0, JR.rail + 2.6, z, 0, 0.25, 3.2, 0.25)
  }
  for (const [za, zb] of [[-12, 8], [34, 104]]) {
    const zc2 = (za + zb) / 2
    can.box(jrX(zc2, 'toyoko') + 4.0, JR.rail + 4.3, zc2, -0.09, 4.4, 0.25, zb - za)
  }
  meshOf(g, can.geometry(), era === 1938 ? m.steel : m.steelNow, 'toyoko canopy')
  }
  // Overhead line masts: portal frames across all tracks, every 45 m (not under the Ginza deck).
  for (let z = zN + 20; z < zS; z += 45) {
    if (z > -2 && z < 52) continue
    const toy = old ? z > -18 && z < 150 : true,
      xa = jrX(z) - 5.2,
      xb = toy ? jrX(z, 'toyoko') + 3.6 : jrX(z) + 5.2,
      top = rail(z) + 6.4
    masts.box(xa, (rail(z) + top) / 2, z, 0, 0.3, top - rail(z) + 0.4, 0.3)
    masts.box(xb, (rail(z) + top) / 2, z, 0, 0.3, top - rail(z) + 0.4, 0.3)
    masts.box((xa + xb) / 2, top, z, -0.09, xb - xa + 0.6, 0.35, 0.3)
  }
  meshOf(g, masts.geometry(), era === 1938 ? m.steel : m.steelNow, 'catenary masts')
  // Contact wires: thin lines over each track. Under the Ginza platform deck (girder soffit about 24.2 m) they dip
  // to rail + 4.0 m so they pass below the steel instead of through it. Unit boxes, instanced by batch().
  const wires = group(g),
    wireY = (z) => rail(z) + 5.1 - 1.1 * clamp(1 - (abs(z - 21) - 22) / 14)
  wires.name = 'contact wires'
  for (const [which, dx, zStart = zN] of tracks) {
    const zEnd = tEnd(which)
    for (let z = zStart; z < zEnd; z += 4) {
      const z2 = min(zEnd, z + 4),
        xa = jrX(z, which) + dx,
        xb = jrX(z2, which) + dx,
        ya = wireY(z),
        yb = wireY(z2),
        o3 = new T.Mesh(keep('unit-box', () => new T.BoxGeometry(1, 1, 1)), m.wire)
      o3.position.set((xa + xb) / 2, (ya + yb) / 2, (z + z2) / 2)
      o3.rotation.order = 'YZX'
      o3.rotation.set(0, -Math.atan2(z2 - z, xb - xa), Math.atan2(yb - ya, Math.hypot(xb - xa, z2 - z)))
      o3.scale.set(Math.hypot(xb - xa, yb - ya, z2 - z), 0.04, 0.04)
      wires.add(o3)
    }
  }
  batch(wires)
  return shadows(g)
}
// A generic period station building of the government railway on the square side (west of the tracks): a long
// two-storey stucco block under a hipped tile roof with a canopy over the entrance. Shape not documented in the
// research (reconstruction); no lettering.
function jrStation1938(parent) {
  const m = materials(),
    g = group(parent),
    a = new Acc(),
    r = new Acc(),
    x0 = -134,
    x1 = -123.5,
    z0 = -34,
    z1 = 6,
    gy = min(terrainAt(x0, z0), terrainAt(x0, z1)) - 0.3,
    top = gy + 7.4
  g.name = 'jr station 1938'
  prism(a, a, rect(x0, x1, z0, z1), gy, top, gy, () => false, null)
  meshOf(g, a.geometry(), keep('jr-station-wall', () => {
    const t = storeMaterial().map.clone()
    t.needsUpdate = true
    t.repeat.set(1 / 4, 1 / 3.7)
    return new T.MeshStandardMaterial({ map: t, roughness: 0.85, color: '#f4efe6' })
  }), 'jr station walls')
  // Hipped roof.
  const e = 0.8,
    X0 = x0 - e,
    X1 = x1 + e,
    Z0 = z0 - e,
    Z1 = z1 + e,
    yr = top + 3.2,
    xm = (x0 + x1) / 2
  r.quad([X0, top, Z0], [X0, top, Z1], [xm, yr, Z1 - 6], [xm, yr, Z0 + 6], [0, 0], [Z1 - Z0, 0], [Z1 - Z0 - 6, 6], [6, 6])
  r.quad([X1, top, Z1], [X1, top, Z0], [xm, yr, Z0 + 6], [xm, yr, Z1 - 6], [0, 0], [Z1 - Z0, 0], [Z1 - Z0 - 6, 6], [6, 6])
  r.tri([X1, top, Z0], [X0, top, Z0], [xm, yr, Z0 + 6], [0, 0], [X1 - X0, 0], [(X1 - X0) / 2, 6])
  r.tri([X0, top, Z1], [X1, top, Z1], [xm, yr, Z1 - 6], [0, 0], [X1 - X0, 0], [(X1 - X0) / 2, 6])
  meshOf(g, r.geometry(), keep('jr-station-roof', () => {
    const t = m.tiles.clone()
    t.side = T.DoubleSide
    return t
  }), 'jr station roof')
  const c = new Acc()
  c.box(x0 - 2.2, gy + 3.6, (z0 + z1) / 2, 0, 4.4, 0.3, 18)
  for (const dz of [-8.5, 8.5]) c.box(x0 - 4.1, gy + 1.8, (z0 + z1) / 2 + dz, 0, 0.3, 3.6, 0.3)
  meshOf(g, c.geometry(), m.steel, 'jr station canopy')
  return shadows(g)
}
// Rail level of the government railway at z (for a passing train silhouette) and the track centres.
export function jrTrack(z, k = 0, which = 'yamanote') {
  const dx = k ? 1.9 : -1.9
  return [jrX(z, which) + dx, JR.rail + (z < -150 ? 0.5 * clamp((-150 - z) / 200) : 0), z]
}

// ---------- city tram tracks and trolley poles (1938) ----------
export function tramways(parent) {
  const m = materials(),
    g = group(parent),
    rails = new Acc(),
    poles = new Acc(),
    wires = new Acc()
  g.name = 'tramways'
  for (const st of STREETS)
    if (st.tram) {
      for (const d of [-1.6, 1.6])
        for (const r of [-0.686, 0.686]) {
          const pts = offsetLine(st.pts, d + r)
          for (let i = 0; i < pts.length - 1; i++) {
            const [ax, az] = pts[i],
              [bx, bz] = pts[i + 1],
              L = Math.hypot(bx - ax, bz - az),
              n = Math.ceil(L / 4)
            for (let k = 0; k < n; k++) {
              const x0 = ax + ((bx - ax) * k) / n,
                z0 = az + ((bz - az) * k) / n,
                x1 = ax + ((bx - ax) * (k + 1)) / n,
                z1 = az + ((bz - az) * (k + 1)) / n,
                nx = (-(bz - az) / L) * 0.045,
                nz = ((bx - ax) / L) * 0.045,
                y0 = terrainAt(x0, z0) + 0.07,
                y1 = terrainAt(x1, z1) + 0.07
              if (abs(x0) > 700 || z0 < -610 || z0 > 550) continue
              rails.quad([x0 + nx, y0, z0 + nz], [x1 + nx, y1, z1 + nz], [x1 - nx, y1, z1 - nz], [x0 - nx, y0, z0 - nz])
            }
          }
        }
      // Poles on both kerbs every 32 m with a span wire, and the two contact wires.
      const pts = st.pts
      let acc = 0
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i],
          [bx, bz] = pts[i + 1],
          L = Math.hypot(bx - ax, bz - az),
          ux = (bx - ax) / L,
          uz = (bz - az) / L
        for (let t = (32 - acc) % 32; t < L; t += 32) {
          const x = ax + ux * t,
            z = az + uz * t
          if (abs(x) > 680 || z < -600 || z > 540) continue
          const [, oo] = lineCoords(x, z)
          const ends = []
          for (const sg of [-1, 1]) {
            const px = x - uz * sg * (st.w / 2 - 0.4),
              pz = z + ux * sg * (st.w / 2 - 0.4),
              gy = terrainAt(px, pz)
            poles.box(px, gy + 4.1, pz, 0, 0.22, 8.2, 0.22)
            ends.push([px, gy + 6.9, pz])
          }
          if (abs(oo) < 8 && lineCoords(x, z)[0] > 60 && lineCoords(x, z)[0] < 230) continue
          const [a, b] = ends,
            len = Math.hypot(b[0] - a[0], b[2] - a[2])
          wires.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -Math.atan2(b[2] - a[2], b[0] - a[0]), len, 0.03, 0.03)
        }
        acc = (acc + L) % 32
        for (const d of [-1.6, 1.6]) {
          const n = Math.ceil(L / 8)
          for (let k = 0; k < n; k++) {
            const x0 = ax + ux * (L * k) / n - uz * d,
              z0 = az + uz * (L * k) / n + ux * d,
              x1 = ax + ux * (L * (k + 1)) / n - uz * d,
              z1 = az + uz * (L * (k + 1)) / n + ux * d
            if (abs(x0) > 680 || z0 < -600 || z0 > 540) continue
            const [s0, o0] = lineCoords(x0, z0)
            if (abs(o0) < 6 && s0 > 60 && s0 < 230) continue
            const y0 = terrainAt(x0, z0) + 6.0,
              y1 = terrainAt(x1, z1) + 6.0,
              len = Math.hypot(x1 - x0, y1 - y0, z1 - z0)
            const o3 = new T.Mesh(keep('unit-box', () => new T.BoxGeometry(1, 1, 1)), m.wire)
            o3.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
            o3.scale.set(len, 0.022, 0.022)
            o3.rotation.order = 'YZX'
            o3.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)))
            g.add(o3)
          }
        }
      }
    }
  meshOf(g, rails.geometry(), m.rail, 'tram rails', false).receiveShadow = true
  meshOf(g, poles.geometry(), m.steel, 'trolley poles')
  meshOf(g, wires.geometry(), m.wire, 'span wires', false)
  batch(g)
  return g
}
// Kerbstones along the main streets (granite in 1938, concrete today): a low strip at the carriageway edge.
export function kerbs(parent, era = 1938) {
  const g = group(parent),
    a = new Acc()
  g.name = 'kerbs'
  for (const st of STREETS) {
    if (!st.walk) continue
    const half = era === 1938 ? st.w / 2 - st.walk : (st.w - 2 * st.walk + 1) / 2
    for (const sg of [-1, 1]) {
      const pts = offsetLine(st.pts, sg * half)
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i],
          [bx, bz] = pts[i + 1],
          L = Math.hypot(bx - ax, bz - az),
          n = Math.ceil(L / 3)
        for (let k = 0; k < n; k++) {
          const x0 = ax + ((bx - ax) * k) / n,
            z0 = az + ((bz - az) * k) / n,
            x1 = ax + ((bx - ax) * (k + 1)) / n,
            z1 = az + ((bz - az) * (k + 1)) / n
          if (abs(x0) > 700 || z0 < -610 || z0 > 550) continue
          if (era !== 1938 && Math.hypot((x0 + x1) / 2 + 183, (z0 + z1) / 2 + 41) < 26) continue // scramble crossing
          // A sloped strip following the ground: top 0.15 m above it, 0.22 m wide, faces on both sides.
          const L = Math.hypot(x1 - x0, z1 - z0),
            nx = (-(z1 - z0) / L) * 0.11,
            nz = ((x1 - x0) / L) * 0.11,
            y0 = terrainAt(x0, z0),
            y1 = terrainAt(x1, z1),
            h = 0.15,
            A = [x0 + nx, z0 + nz],
            B = [x1 + nx, z1 + nz],
            C = [x1 - nx, z1 - nz],
            D = [x0 - nx, z0 - nz]
          a.quad([A[0], y0 + h, A[1]], [B[0], y1 + h, B[1]], [C[0], y1 + h, C[1]], [D[0], y0 + h, D[1]])
          a.wallV(A[0], A[1], B[0], B[1], y0 - 0.2, y0 + h, y1 - 0.2, y1 + h)
          a.wallV(C[0], C[1], D[0], D[1], y1 - 0.2, y1 + h, y0 - 0.2, y0 + h)
        }
      }
    }
  }
  meshOf(g, a.geometry(), era === 1938 ? std('#d8d2c6') : std('#e2e0db'), 'kerbstones')
  return g
}
// Tram routes for silhouettes: the polyline of a tram street and a point/heading along it.
export function tramPath(id = 'miyamasu', k = 0) {
  const st = STREETS.find((v) => v.id === id)
  return offsetLine(st.pts, k ? 1.6 : -1.6).map(([x, z]) => [x, terrainAt(x, z), z])
}

// ---------- the depot west of the Tamaden Building (1938) ----------
function depot(parent, era) {
  const m = materials(),
    g = group(parent),
    a = new Acc(),
    r = new Acc(),
    s0 = S.depot,
    s1 = S.end
  g.name = 'depot'
  // Elevated yard at track level: a steel-framed shed over three tracks (shape not documented; reconstruction).
  const [cx, cz] = linePoint((s0 + s1) / 2, 0),
    L = s1 - s0
  a.box(cx, RAIL_Y - 0.45, cz, LINE_YAW, L, 0.6, 16)
  for (let s = s0; s <= s1; s += 8)
    for (const o of [-7.6, 7.6]) {
      const [x, z] = linePoint(s, o),
        gy = terrainAt(x, z)
      a.box(x, (gy + RAIL_Y - 0.7) / 2, z, LINE_YAW, 0.6, RAIL_Y - 0.7 - gy, 0.6)
      a.box(x, RAIL_Y + 2.6, z, LINE_YAW, 0.3, 5.4, 0.3)
    }
  meshOf(g, a.geometry(), era === 1938 ? m.steel : m.steelNow, 'depot frame')
  for (const sg of [-1, 1]) {
    const e0 = linePoint(s0, sg * 8.4),
      e1 = linePoint(s1, sg * 8.4),
      r0 = linePoint(s0, 0),
      r1 = linePoint(s1, 0),
      ye = RAIL_Y + 5.3,
      yr = RAIL_Y + 7.6
    if (sg > 0) r.quad([e0[0], ye, e0[1]], [r0[0], yr, r0[1]], [r1[0], yr, r1[1]], [e1[0], ye, e1[1]], [0, 0], [0, 8.4], [L, 8.4], [L, 0])
    else r.quad([e1[0], ye, e1[1]], [r1[0], yr, r1[1]], [r0[0], yr, r0[1]], [e0[0], ye, e0[1]], [0, 0], [0, 8.4], [L, 8.4], [L, 0])
  }
  // Side cladding on the upper half (corrugated sheet), open below the eaves at the east end.
  const clad = new Acc()
  for (const o of [-7.8, 7.8]) {
    const [x, z] = linePoint((s0 + 6 + s1) / 2, o)
    clad.box(x, RAIL_Y + 3.6, z, LINE_YAW, L - 6, 3.4, 0.12)
  }
  const roofMat = keep('depot-roof', () => {
    const t = materials().tin.clone()
    t.side = T.DoubleSide
    return t
  })
  meshOf(g, r.geometry(), roofMat, 'depot roof')
  meshOf(g, clad.geometry(), materials().tin, 'depot cladding')
  return shadows(g)
}

// ---------- 2026 placeholders ----------
// Simple stand-in for the 2020 station over Meiji-dori (the station module builds the real deck and white M roof).
export function station2020Placeholder(parent) {
  const g = group(parent),
    a = new Acc(),
    [s0, s1] = S.station2020,
    mid = (s0 + s1) / 2,
    L = s1 - s0,
    [cx, cz] = linePoint(mid, 0)
  g.name = 'station2020-placeholder'
  a.box(cx, RAIL_Y - 1.3, cz, LINE_YAW, L, 1.8, 24)
  a.box(cx, RAIL_Y + 10.5, cz, LINE_YAW, L, 1.2, 26)
  for (const s of [s0 + 1, mid, s1 - 1])
    for (const o of [-11.5, 11.5]) {
      const [x, z] = linePoint(s, o)
      a.box(x, RAIL_Y + 4.6, z, LINE_YAW, 0.8, 11, 0.8)
    }
  for (const s of [s0 + 8, s0 + 40, s1 - 40, s1 - 8]) {
    const [x, z] = linePoint(s, 0),
      gy = terrainAt(x, z)
    a.box(x, (gy + RAIL_Y - 2.2) / 2, z, LINE_YAW, 2.2, RAIL_Y - 2.2 - gy, 3)
  }
  meshOf(g, a.geometry(), std('#f2f2f0'), 'station placeholder')
  return shadows(g)
}

// ---------- the sets ----------
function finish(root) {
  root.traverse((o) => {
    if (o.isMesh && o.castShadow === undefined) o.castShadow = o.receiveShadow = true
  })
  return root
}
// December 1938. scene: the shot's scene (photoreal realWorld()). opt.city = false skips the town (fast tests),
// opt.placeholder = false leaves out the Tamaden stand-in, opt.tamadenInterior = false leaves out the track and
// platforms inside the Tamaden footprint.
export function build1938(scene, opt = {}) {
  const root = group(scene)
  root.name = 'ginza-1938'
  const terrain = terrainMesh(root, 1938)
  const portalG = portal(root, 1938)
  const cutG = cut(root, 1938)
  const trackG = track(root, -60, S.end - 2)
  const viaductG = viaduct(root, 1938, SPANS_EAST())
  const store = toyokoStore(root)
  const deck = platformDeck(root, 1938)
  const inside = group(root)
  inside.name = 'tamaden-platforms'
  if (opt.tamadenInterior !== false) {
    // Platform slabs inside the Tamaden footprint and a deck west of it to the depot.
    platformDeck(inside, 1938, S.tamadenEast, S.tamadenWest - 4).getObjectByName('deck roof').visible = false
  }
  const west = viaduct(root, 1938, [[S.tamadenWest, 412, 1.2], [412, S.depot, 1.2]], {
    bentFrom: S.tamadenWest,
    bentTo: S.depot,
    abutment: false,
  })
  west.name = 'viaduct west'
  const depotG = depot(root, 1938)
  const tamaden = opt.placeholder === false ? null : tamadenPlaceholder(root)
  const rail = railways(root, 1938)
  const jrStation = jrStation1938(root)
  const trams = tramways(root)
  kerbs(root, 1938)
  const town = opt.city === false ? null : city1938(root, opt)
  const woods = opt.city === false ? null : trees1938(root, opt)
  const ring = opt.city === false ? null : farRing(root, 1938)
  finish(root)
  return {
    root,
    terrain,
    portal: portalG,
    cut: cutG,
    track: trackG,
    viaduct: viaductG,
    store,
    deck,
    tamadenInterior: inside,
    tamaden,
    depot: depotG,
    railways: rail,
    jrStation,
    trams,
    town,
    woods,
    ring,
    // Solid foreground for sightline checks.
    blockers: [terrain, portalG, cutG, viaductG, store, deck, rail, ...(tamaden ? [tamaden] : []), ...(town ? [town] : [])],
    groundAt,
    linePoint,
  }
}
// 2026: the same terrain, portal and cut (modern walls), the viaduct to the station placeholder over Meiji-dori and on
// west over the JR tracks, towers as generic curtain-wall masses, the construction site on the old West Building plot,
// the bus terminal and traffic on Meiji-dori.
export function buildNow(scene, opt = {}) {
  const root = group(scene)
  root.name = 'ginza-now'
  const terrain = terrainMesh(root, 2026)
  const portalG = portal(root, 2026)
  const cutG = cut(root, 2026)
  const [st0, st1] = S.station2020
  const trackG = track(root, -60, S.end - 2, { now: true })
  const eastSpans = [[S.abutment, 92, 1.15], [92, 108, 1.15], [108, 124, 1.15], [124, 140, 1.15], [140, st0, 1.15]]
  const viaductG = viaduct(root, 2026, eastSpans)
  // West of the station: bents on the old department-store site, one 30 m span over the four JR tracks (bents at
  // s 290 and 320 stand clear of the railway formation), the temporary supports of the construction site (346, 365,
  // 384, built there), then a bent before the depot.
  const westJ = [st1, 262, 276, 290, 320, 346, 365, 384, 406, S.depot]
  const west = viaduct(
    root,
    2026,
    westJ.slice(0, -1).map((a, i) => [a, westJ[i + 1], westJ[i + 1] - a > 20 ? 1.7 : 1.2]),
    { bentFrom: st1, bentTo: S.depot, skip: (s) => s > 340 && s < 390, abutment: false },
  )
  west.name = 'viaduct west'
  const depotG = depot(root, 2026)
  const station = opt.placeholder === false ? null : station2020Placeholder(root)
  const rail = railways(root, 2026)
  const towers = nowTowers(root)
  const site = construction(root)
  const town = opt.city === false ? null : cityNow(root, opt)
  const woods = opt.city === false ? null : treesNow(root, opt)
  const ring = opt.city === false ? null : farRing(root, 2026)
  const cars = traffic(root)
  kerbs(root, 2026)
  finish(root)
  return {
    root,
    terrain,
    portal: portalG,
    cut: cutG,
    track: trackG,
    viaduct: viaductG,
    viaductWest: west,
    depot: depotG,
    station2020: station,
    railways: rail,
    towers,
    site,
    town,
    woods,
    ring,
    traffic: cars,
    blockers: [terrain, portalG, cutG, viaductG, west, rail, towers, ...(station ? [station] : []), ...(town ? [town] : [])],
    groundAt,
    linePoint,
  }
}
export { maskTest }
