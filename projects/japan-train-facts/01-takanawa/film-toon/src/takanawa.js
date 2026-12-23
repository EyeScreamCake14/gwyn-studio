// The Railway on the Sea · shared sets for the 1872 bay and the present-day site.
// Scene frame: origin at the centre of the No. 7 bridge gap, y = Tokyo Peil (TP) height in metres,
// -z runs along the embankment towards Tamachi (true bearing about 23°, world.north = -23),
// +x points out to sea (bearing about 113°). Dimensions: see ../world-research.json and world.reference.
import { T, scene, group, box, cyl, batch, rand, clamp, PI, sin, cos, abs, min, max, floor, sqrt } from './world.js'
import { surface, physical, water, model, scatter } from './photoreal.js'

export const TP = {
  sea: 0, // mean sea level (TP 0); tide on 14 Oct 1872 undocumented
  bed: -1.0, // seabed (Minato sections)
  crest: 3.0, // 1872 crest and ballast top
  rail: 3.1, // rail top (Minato sections draw about TP +3.05-3.1)
  soffit: 2.2, // No. 7 deck underside (estimate, about TP +2.1-2.3)
  road: 2.5, // Tokaido road surface (reconstruction)
}
export const EMB = {
  crestHalf: 3.2, // 6.4 m crest
  seaToe: 9.2, // 6.0 m run at about 32°
  landToe: -8.3, // 17.5 m base
  gap: 3.4, // half of the 6.8 m clear waterway
  abut: 5.6, // abutment length along the line
  shore: -70, // revetment edge of the Tokaido strip at the No. 7 latitude (about 60-65 m of water)
}
const GAUGE = 1.067

// Cross-section of the 1872 single-track embankment, sea side to land side (x, y).
export const PROFILE = [
  [EMB.seaToe, -0.8],
  [EMB.crestHalf, TP.crest],
  [-EMB.crestHalf, TP.crest],
  [-6.9, 1.4],
  [EMB.landToe, -1.0],
]

// ---------- geometry helpers ----------
const tmp = new T.Vector3()
function finish(g) {
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
// Extrude an open polyline (x, y) along z from z0 to z1. UVs are in metres.
export function ribbon(pts, z0, z1) {
  const pos = [],
    uv = [],
    idx = []
  let s = 0
  const along = [0]
  for (let i = 1; i < pts.length; i++) {
    s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    along.push(s)
  }
  pts.forEach(([x, y], i) => {
    pos.push(x, y, z0, x, y, z1)
    uv.push(along[i], z0, along[i], z1)
  })
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return finish(g)
}
// A flat polygon (x, y) at constant z, facing +z (flip for -z). UVs in metres.
export function cap(pts, z, flip = false) {
  const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)))
  const g = new T.ShapeGeometry(shape)
  const p = g.attributes.position,
    uv = []
  for (let i = 0; i < p.count; i++) {
    uv.push(p.getX(i), p.getY(i))
    p.setZ(i, z)
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (flip) {
    const ix = g.index.array
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]
  }
  return finish(g)
}
function add(parent, g, m, name) {
  const o = new T.Mesh(g, m)
  o.castShadow = o.receiveShadow = true
  if (name) o.name = name
  parent.add(o)
  return o
}
// Split a long run into pieces of at most 40 m (software WebGL depth precision on long faces).
function spans(z0, z1, step = 40) {
  const out = []
  for (let z = z0; z < z1 - 1e-6; z += step) out.push([z, min(z1, z + step)])
  return out
}

// ---------- materials ----------
let M = null
export function materials() {
  if (M) return M
  const tex = (id, size, opt = {}) => surface(id, { repeat: [1 / size, 1 / size], ...opt })
  M = {
    stone: tex('japanese_stone_wall', 1.9, { tint: '#d9d4cc' }),
    stoneWet: tex('japanese_stone_wall', 1.9, { tint: '#8d8a80' }),
    abut: tex('japanese_stone_wall', 1.4, { tint: '#e2ddd3' }),
    coping: tex('japanese_stone_wall', 0.9, { tint: '#ebe6dc' }),
    grass: tex('grass_ground', 2.5, { noTile: true, tint: '#a9b48c' }),
    ballast: tex('gravel_stones', 1.4, { tint: '#b7ab98' }),
    road: tex('dirt', 3, { noTile: true, tint: '#e8dcc4' }),
    revet: tex('japanese_stone_wall', 1.6, { tint: '#bdb8ae' }),
    wood: tex('wood_planks_grey', 1.5, { tint: '#b9a78f' }),
    darkWood: tex('wood_planks_grey', 1.5, { tint: '#5d4b3c' }),
    wall: tex('japanese_wooden_wall', 2.0, { tint: '#9c8064' }),
    plaster: tex('clay_plaster', 2.0, { tint: '#ece6da' }),
    roof: tex('grey_roof_tiles', 2.0, { tint: '#a9abb0' }),
    hill: tex('grass_ground', 3.5, { noTile: true, tint: '#9fa182' }),
    iron: new T.MeshStandardMaterial({ color: '#2d2c2b', metalness: 0.6, roughness: 0.55 }),
    rail: new T.MeshStandardMaterial({ color: '#5b5650', metalness: 0.85, roughness: 0.38 }),
    white: new T.MeshStandardMaterial({ color: '#efe8d6', roughness: 0.7 }),
    girder: new T.MeshStandardMaterial({ color: '#3a342e', roughness: 0.8, metalness: 0.15 }),
    leaf: new T.MeshStandardMaterial({ color: '#33452b', roughness: 0.95 }),
    leafLight: new T.MeshStandardMaterial({ color: '#4d5c35', roughness: 0.95 }),
  }
  return M
}

// ---------- the embankment, 1872 ----------
// Builds the sea face, crest, land face and channel walls for z in [z0, z1], leaving the No. 7 gap open.
export function embankment(parent, { z0 = -420, z1 = 420, gap = true } = {}) {
  const m = materials(),
    g = group(parent)
  g.name = 'embankment'
  const runs = gap
    ? [
        [z0, -EMB.gap],
        [EMB.gap, z1],
      ]
    : [[z0, z1]]
  // Sea face: dressed stone in level courses on a 32° slope, with a coping strip along the crest edge.
  const sea = [PROFILE[0], PROFILE[1]],
    copingPts = [
      [EMB.crestHalf + 0.02, TP.crest - 0.02],
      [EMB.crestHalf + 0.02, TP.crest + 0.05],
      [EMB.crestHalf - 0.45, TP.crest + 0.05],
    ]
  // Every polyline runs from sea side to land side (decreasing x), so ribbon normals face outwards.
  const landWall = [PROFILE[3], PROFILE[4]],
    landSlope = [PROFILE[2], PROFILE[3]]
  for (const [a, b] of runs)
    for (const [s0, s1] of spans(a, b)) {
      add(g, ribbon(sea, s0, s1), m.stone, 'sea face')
      add(g, ribbon(copingPts, s0, s1), m.coping, 'coping')
      add(g, ribbon(landWall, s0, s1), m.stone, 'land wall')
      add(g, ribbon(landSlope, s0, s1), m.grass, 'land slope')
      add(g, ribbon([[EMB.crestHalf - 0.45, TP.crest + 0.05], [1.7, TP.crest]], s0, s1), m.grass, 'crest')
      add(g, ribbon([[-1.7, TP.crest], [-EMB.crestHalf, TP.crest]], s0, s1), m.grass, 'crest')
      // Ballast bed, heaped over the sleepers (founding-era practice).
      add(
        g,
        ribbon(
          [
            [1.7, TP.crest],
            [1.25, TP.crest + 0.06],
            [-1.25, TP.crest + 0.06],
            [-1.7, TP.crest],
          ],
          s0,
          s1,
        ),
        m.ballast,
        'ballast',
      )
    }
  // Channel walls at the No. 7 gap: the abutment faces follow the embankment outline (reconstruction).
  if (gap) {
    const outline = [
      [EMB.seaToe, -1.2],
      [EMB.seaToe, -0.8],
      [EMB.crestHalf, TP.crest],
      [EMB.crestHalf - 0.55, TP.crest],
      [EMB.crestHalf - 0.55, TP.soffit],
      [-EMB.crestHalf + 0.55, TP.soffit],
      [-EMB.crestHalf + 0.55, TP.crest],
      [-EMB.crestHalf, TP.crest],
      [-6.9, 1.4],
      [EMB.landToe, -1.0],
      [EMB.landToe, -1.2],
    ]
    add(g, cap(outline, -EMB.gap, false), m.abut, 'north abutment face')
    add(g, cap(outline, EMB.gap, true), m.abut, 'south abutment face')
    // Bearing pockets: short end walls where the deck sits.
    for (const s of [-1, 1]) {
      box(g, m.abut, (EMB.crestHalf - 0.55) * s, (TP.soffit + TP.crest) / 2, s * -(EMB.gap + 0.6), 0.02, TP.crest - TP.soffit, 1.2)
      add(
        g,
        ribbon([[-EMB.crestHalf + 0.55, TP.soffit], [EMB.crestHalf - 0.55, TP.soffit]], -EMB.gap - 1.15, -EMB.gap).rotateY(s < 0 ? 0 : PI),
        m.abut,
        'bearing',
      )
    }
  }
  return g
}

// The track on the crest and over the No. 7 deck: double-headed rails in chairs, ballast hides the sleepers.
export function track(parent, { z0 = -420, z1 = 420 } = {}) {
  const m = materials(),
    g = group(parent)
  g.name = 'track'
  for (const s of [-1, 1])
    for (const [a, b] of spans(z0, z1, 40)) {
      const len = b - a
      box(g, m.rail, s * (GAUGE / 2 + 0.028), TP.rail - 0.058, (a + b) / 2, 0.056, 0.116, len)
    }
  // Chairs every 0.8 m, showing just above the gravel.
  const n = floor((z1 - z0) / 0.8),
    chair = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.07, 0.22), m.iron, n * 2)
  const mx = new T.Matrix4()
  let k = 0
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      mx.makeTranslation(s * (GAUGE / 2 + 0.028), TP.crest + 0.07, z0 + i * 0.8 + 0.4)
      chair.setMatrixAt(k++, mx)
    }
  chair.castShadow = chair.receiveShadow = true
  g.add(chair)
  return g
}

// No. 7 bridge: a single flat span between stone abutments, capped stone posts and X-braced railings.
export function bridge(parent) {
  const m = materials(),
    g = group(parent)
  g.name = 'No. 7 bridge'
  const span = 9.1,
    half = 2.6
  // Two main girders and cross timbers (material undocumented: dark painted finish, no caption).
  for (const s of [-1, 1]) box(g, m.girder, s * 1.7, TP.soffit + 0.32, 0, 0.32, 0.64, span)
  for (let i = 0; i < 12; i++) box(g, m.darkWood, 0, TP.soffit + 0.7, -span / 2 + 0.4 + i * 0.75, 2 * half, 0.16, 0.24)
  box(g, m.darkWood, 0, TP.soffit + 0.81, 0, 2 * half, 0.06, span)
  // Ballast stops at the abutments; on the deck the rails sit on longitudinal timbers.
  for (const s of [-1, 1]) box(g, m.darkWood, s * (GAUGE / 2 + 0.028), TP.soffit + 0.86, 0, 0.3, 0.1, span)
  // Capped stone posts, two on each abutment per side, and cream X-braced railings.
  const postZ = [-(EMB.gap + 0.45), -(EMB.gap + EMB.abut - 0.6), EMB.gap + 0.45, EMB.gap + EMB.abut - 0.6]
  const top = TP.rail + 1.3
  for (const s of [-1, 1]) {
    for (const z of postZ) {
      box(g, m.coping, s * (half + 0.25), (TP.crest + top) / 2, z, 0.62, top - TP.crest, 0.62)
      box(g, m.coping, s * (half + 0.25), top + 0.08, z, 0.76, 0.16, 0.76)
    }
    const rails = [
      [postZ[0], postZ[2]],
      [postZ[1], postZ[0]],
      [postZ[2], postZ[3]],
    ]
    for (const [a, b] of rails) {
      const z0 = min(a, b) + 0.31,
        z1 = max(a, b) - 0.31,
        x = s * (half + 0.25),
        y0 = TP.rail + 0.12,
        y1 = TP.rail + 1.0
      box(g, m.white, x, y1, (z0 + z1) / 2, 0.1, 0.1, z1 - z0)
      box(g, m.white, x, y0, (z0 + z1) / 2, 0.1, 0.08, z1 - z0)
      const bays = max(1, Math.round((z1 - z0) / 1.6)),
        w = (z1 - z0) / bays
      for (let i = 0; i < bays; i++) {
        const za = z0 + i * w,
          zb = za + w,
          len = Math.hypot(w, y1 - y0),
          ang = Math.atan2(y1 - y0, w)
        for (const d of [1, -1]) {
          const bar = box(g, m.white, x, (y0 + y1) / 2, (za + zb) / 2, 0.06, 0.06, len)
          bar.rotation.x = d * ang
        }
        if (i) box(g, m.white, x, (y0 + y1) / 2, za, 0.08, y1 - y0, 0.08)
      }
    }
  }
  return g
}

// Wave-break piles: four close-set rows of timber piles seaward of the toe (tops estimated just above water).
export function piles(parent, { z0 = -260, z1 = 260, stubs = false } = {}) {
  const m = materials(),
    rows = [2.4, 2.88, 3.34, 3.77]
  const geo = new T.CylinderGeometry(0.1, 0.11, 1, 7)
  const list = []
  for (const [r, dx] of rows.entries())
    for (let z = z0; z < z1; z += 0.34) {
      if (abs(z) < EMB.gap + 3) continue
      const k = r * 9973 + floor(z * 3)
      const h = stubs ? 0.12 + rand(k) * 0.15 : 1.25 + rand(k) * 0.3
      list.push([EMB.seaToe + dx + (rand(k + 1) - 0.5) * 0.06, z + (rand(k + 2) - 0.5) * 0.08, h, rand(k + 3)])
    }
  const inst = new T.InstancedMesh(geo, stubs ? m.darkWood : m.wood, list.length),
    mx = new T.Matrix4(),
    q = new T.Quaternion()
  list.forEach(([x, z, h, r], i) => {
    q.setFromEuler(new T.Euler((r - 0.5) * 0.05, r * 6, (rand(r * 77) - 0.5) * 0.05))
    mx.compose(new T.Vector3(x, stubs ? -0.95 + h / 2 : -1.0 + h / 2, z), q, new T.Vector3(1, h, 1))
    inst.setMatrixAt(i, mx)
  })
  inst.castShadow = inst.receiveShadow = true
  inst.name = 'wave-break piles'
  parent.add(inst)
  return inst
}

// Telegraph line on the land shoulder (prints show tall poles carrying several wires; spacing undocumented).
export function telegraph(parent, { z0 = -400, z1 = 400, step = 48 } = {}) {
  const m = materials(),
    g = group(parent),
    x = -2.75,
    h = 6.5
  const tops = []
  for (let z = z0; z <= z1; z += step) {
    if (abs(z) < 12) continue
    cyl(g, m.darkWood, x, TP.crest + h / 2, z, 0.09, h, 'y', 8)
    box(g, m.darkWood, x, TP.crest + h - 0.35, z, 1.1, 0.08, 0.1)
    tops.push(z)
  }
  // Wires with a slight sag between poles.
  for (const off of [-0.45, -0.15, 0.15, 0.45]) {
    const pts = []
    for (let i = 0; i < tops.length - 1; i++)
      for (let k = 0; k < 8; k++) {
        const z = tops[i] + ((tops[i + 1] - tops[i]) * k) / 8,
          sag = 0.35 * sin((PI * k) / 8)
        pts.push(new T.Vector3(x + off, TP.crest + h - 0.3 - sag, z))
      }
    const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: '#55524d', transparent: true, opacity: 0.7 }))
    g.add(line)
  }
  return g
}

// ---------- the shore, 1872 ----------
// Ground west of the water: the Tokaido strip, then the Takanawa plateau rising to about 20-25 m within 300 m.
export function groundAt(x, z) {
  if (x > EMB.shore) return TP.bed
  if (x > EMB.shore - 12) return TP.road
  const d = EMB.shore - 12 - x,
    north = clamp((-z + 100) / 500),
    rise = (14 + 10 * north) * clamp(d / 260) ** 1.3 + 6 * clamp((d - 260) / 300)
  const n = sin(z * 0.013 + x * 0.007) * 1.6 + sin(z * 0.031 - x * 0.019) * 0.8
  return TP.road + 0.4 * clamp(d / 8) + rise + n * clamp(d / 80)
}
export function shore(parent, { z0 = -700, z1 = 700, buildings = true, hills = true } = {}) {
  const m = materials(),
    g = group(parent)
  g.name = 'shore'
  // Stone revetment dropping straight into the water, and the pale earth road.
  for (const [a, b] of spans(z0, z1, 40)) {
    add(g, ribbon([[EMB.shore + 0.6, -1.0], [EMB.shore, TP.road]], a, b), m.revet, 'revetment')
    add(g, ribbon([[EMB.shore, TP.road], [EMB.shore - 12, TP.road]], a, b), m.road, 'Tokaido')
  }
  // Plateau terrain behind the road.
  if (hills) {
    const W = 900,
      D = z1 - z0,
      geo = new T.PlaneGeometry(W, D, 120, 160)
    geo.rotateX(-PI / 2)
    const p = geo.attributes.position,
      uv = []
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + EMB.shore - 12 - W / 2,
        z = p.getZ(i) + (z0 + z1) / 2
      p.setXYZ(i, x, groundAt(min(x, EMB.shore - 12.01), z), z)
      uv.push(x, z)
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    finish(geo)
    add(g, geo, m.hill, 'plateau')
    woods(g, { x0: EMB.shore - 26, x1: EMB.shore - 420, z0: max(z0, -1000), z1: min(z1, 1000), n: 9000 })
    woods(g, { x0: EMB.shore - 420, x1: EMB.shore - 880, z0, z1, n: 2600 })
  }
  if (buildings) batch(machiya(g, { z0: max(z0, -1100), z1: min(z1, 1100) }))
  return g
}
// Mixed evergreen and temple woods on the plateau: irregular clustered crowns with per-tree colour, plus taller
// conifer spires for the skyline (generic, reconstruction; 1872 tree cover is undocumented).
export function woods(parent, { x0, x1, z0, z1, n = 5200 } = {}) {
  const g = group(parent)
  g.name = 'woods'
  const lump = new T.IcosahedronGeometry(1, 1)
  {
    // Bumpy, slightly flattened crown lump.
    const p = lump.attributes.position
    for (let i = 0; i < p.count; i++) {
      tmp.fromBufferAttribute(p, i)
      const k = 1 + 0.18 * sin(tmp.x * 5.1 + tmp.y * 3.3) * cos(tmp.z * 4.7 - tmp.y * 2.1) + 0.08 * sin(tmp.x * 13 + tmp.z * 11)
      tmp.multiplyScalar(k)
      tmp.y *= 0.82
      p.setXYZ(i, tmp.x, tmp.y, tmp.z)
    }
    lump.computeVertexNormals()
  }
  const spire = new T.ConeGeometry(1, 1, 7, 3)
  spire.translate(0, 0.5, 0)
  const leaf = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }),
    bark = new T.MeshStandardMaterial({ color: '#3b3128', roughness: 1 })
  const crowns = [],
    spires = [],
    trunks = []
  const pal = ['#2b3a24', '#33442a', '#3c4c2c', '#283521', '#41502f', '#36402a', '#4a5634']
  for (let i = 0; i < n; i++) {
    const x = x1 + rand(i * 1.71 + 0.3) * (x0 - x1),
      z = z0 + rand(i * 2.37 + 5.1) * (z1 - z0)
    const dens = clamp((x0 - x) / 60) * (0.55 + 0.45 * sin(z * 0.017 + x * 0.011) * cos(z * 0.006 - x * 0.02))
    if (rand(i * 3.13 + 9.7) > dens) continue
    const y = groundAt(x, z),
      r = 2.6 + rand(i * 5.53) * 3.2,
      c = pal[floor(rand(i * 7.7) * pal.length)]
    if (rand(i * 8.1) < 0.05) {
      const h = 11 + rand(i * 9.3) * 7
      spires.push([x, y + 2, z, r * 0.75, h, pal[floor(rand(i * 6.1) * 4)]])
      trunks.push([x, y, z, 0.25, 3])
      continue
    }
    const lumps = 3 + floor(rand(i * 4.4) * 3)
    for (let k = 0; k < lumps; k++) {
      const a = rand(i * 11 + k) * 6.28,
        d = r * 0.55 * rand(i * 13 + k * 3),
        rr = r * (0.55 + 0.35 * rand(i * 17 + k))
      crowns.push([x + cos(a) * d, y + r * 1.2 + rand(i * 19 + k) * r * 0.6, z + sin(a) * d, rr, c])
    }
    trunks.push([x, y, z, 0.22, r * 1.2])
  }
  const mx = new T.Matrix4(),
    q = new T.Quaternion(),
    col = new T.Color()
  const inst = (geo, mtl, list, fn) => {
    const m = new T.InstancedMesh(geo, mtl, list.length)
    list.forEach((v, i) => {
      fn(v)
      m.setMatrixAt(i, mx)
      if (v[5] || v[4]?.length) m.setColorAt(i, col.set(typeof v[4] === 'string' ? v[4] : v[5]))
    })
    m.castShadow = m.receiveShadow = true
    g.add(m)
    return m
  }
  inst(lump, leaf, crowns, ([x, y, z, r]) => {
    q.setFromEuler(new T.Euler(0, x * 0.37 + z * 0.11, 0))
    mx.compose(new T.Vector3(x, y, z), q, new T.Vector3(r, r, r))
  })
  inst(spire, leaf, spires, ([x, y, z, r, h]) => mx.compose(new T.Vector3(x, y, z), q.identity(), new T.Vector3(r, h, r)))
  inst(new T.CylinderGeometry(1, 1, 1, 6), bark, trunks, ([x, y, z, r, h]) =>
    mx.compose(new T.Vector3(x, y + h / 2, z), q.identity(), new T.Vector3(r, h, r)),
  )
  return g
}
// Facade textures for the roadside houses: shoji upstairs, koshi lattice downstairs (generic, no lettering).
let facades = null
function facadeMaterials() {
  if (facades) return facades
  const make = (draw) => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const q = c.getContext('2d')
    draw(q)
    const tx = new T.CanvasTexture(c)
    tx.colorSpace = T.SRGBColorSpace
    tx.anisotropy = 4
    return new T.MeshStandardMaterial({ map: tx, roughness: 0.85 })
  }
  facades = {
    shoji: make((q) => {
      q.fillStyle = '#4a3a2c'
      q.fillRect(0, 0, 512, 256)
      for (let p = 0; p < 4; p++) {
        const x = 8 + p * 126
        q.fillStyle = p % 2 ? '#e9e3d2' : '#ddd6c3'
        q.fillRect(x, 26, 118, 200)
        q.strokeStyle = '#5a4634'
        q.lineWidth = 3
        for (let i = 1; i < 4; i++) {
          q.beginPath()
          q.moveTo(x + (i * 118) / 4, 26)
          q.lineTo(x + (i * 118) / 4, 226)
          q.stroke()
        }
        for (let j = 1; j < 6; j++) {
          q.beginPath()
          q.moveTo(x, 26 + (j * 200) / 6)
          q.lineTo(x + 118, 26 + (j * 200) / 6)
          q.stroke()
        }
      }
      // balcony rail
      q.fillStyle = '#3a2d22'
      q.fillRect(0, 170, 512, 10)
      for (let i = 0; i < 40; i++) q.fillRect(6 + i * 13, 180, 4, 76)
    }),
    koshi: make((q) => {
      q.fillStyle = '#2f251d'
      q.fillRect(0, 0, 512, 256)
      q.fillStyle = '#6a5340'
      for (let i = 0; i < 64; i++) q.fillRect(i * 8, 30, 4, 226)
      q.fillStyle = '#e8e2d4'
      q.fillRect(0, 0, 512, 26)
      q.fillStyle = '#4a3a2c'
      q.fillRect(200, 40, 112, 216)
      q.fillStyle = '#c9b48f'
      q.fillRect(206, 46, 100, 70)
    }),
  }
  return facades
}

// A continuous row of two-storey roadside houses on the landward edge (proportions from prints; reconstruction).
export function machiya(parent, { z0 = -400, z1 = 400 } = {}) {
  const m = materials(),
    g = group(parent),
    front = EMB.shore - 12.5,
    fm = facadeMaterials()
  // All roofs go into one geometry with UVs in metres, so the tile texture keeps its real scale.
  const pos = [],
    uv = []
  const quad = (A, B, C, D, uA, uB, uC, uD) => {
    pos.push(...A, ...B, ...C, ...A, ...C, ...D)
    uv.push(...uA, ...uB, ...uC, ...uA, ...uC, ...uD)
  }
  const tri = (A, B, C, uA, uB, uC) => {
    pos.push(...A, ...B, ...C)
    uv.push(...uA, ...uB, ...uC)
  }
  // Gable roof, ridge along z. xf = east eave line, xb = west eave line.
  const gable = (xf, xb, ye, za, zb, pitch = 0.5) => {
    const xm = (xf + xb) / 2,
      half = (xf - xb) / 2,
      yr = ye + half * Math.tan(pitch),
      sl = Math.hypot(half, yr - ye)
    quad([xf, ye, zb], [xf, ye, za], [xm, yr, za], [xm, yr, zb], [zb, 0], [za, 0], [za, sl], [zb, sl])
    quad([xb, ye, za], [xb, ye, zb], [xm, yr, zb], [xm, yr, za], [-za, 0], [-zb, 0], [-zb, sl], [-za, sl])
    return yr
  }
  // Single sloping eave (hisashi) over the shopfront.
  const eave = (xw, yw, xe, ye, za, zb) => {
    const sl = Math.hypot(xe - xw, yw - ye)
    quad([xe, ye, zb], [xe, ye, za], [xw, yw, za], [xw, yw, zb], [zb, 0], [za, 0], [za, sl], [zb, sl])
  }
  let z = z0,
    i = 0
  while (z < z1) {
    const w = 5.5 + rand(i * 7.1) * 4.5,
      set = rand(i * 5.9) * 1.4,
      fr = front - set,
      d = 9 + rand(i * 3.3) * 4,
      two = rand(i * 6.6) > 0.28,
      h1 = 2.8 + rand(i * 1.9) * 0.3,
      h2 = two ? 2.3 + rand(i * 9.2) * 0.5 : 0,
      x = fr - d / 2,
      y0 = TP.road,
      za = z + 0.05,
      zb = z + w - 0.05,
      zc = z + w / 2,
      gapAfter = rand(i * 4.4) < 0.16 ? 2.5 + rand(i) * 6 : 0.1,
      plaster = rand(i * 2.2) < 0.45
    box(g, plaster ? m.plaster : m.wall, x, y0 + h1 / 2, zc, d, h1, w - 0.1)
    box(g, fm.koshi, fr + 0.02, y0 + 1.25, zc, 0.04, 2.5, w - 0.5)
    if (two) {
      // Upper storey set back 0.6 m behind the shopfront eave.
      box(g, rand(i * 3.7) < 0.5 ? m.plaster : m.wall, x - 0.3, y0 + h1 + h2 / 2, zc, d - 0.6, h2, w - 0.1)
      box(g, fm.shoji, fr - 0.58, y0 + h1 + h2 * 0.48, zc, 0.04, h2 * 0.72, w - 0.7)
      eave(fr - 0.6, y0 + h1 + 0.25, fr + 1.0, y0 + h1 - 0.35, za - 0.2, zb + 0.2)
      gable(fr - 0.6 + 0.55, x - 0.3 - (d - 0.6) / 2 - 0.55, y0 + h1 + h2, za - 0.4, zb + 0.4)
    } else {
      eave(fr, y0 + h1 * 0.75, fr + 1.0, y0 + h1 * 0.62, za - 0.2, zb + 0.2)
      gable(fr + 0.55, fr - d - 0.55, y0 + h1, za - 0.4, zb + 0.4)
    }
    z += w + gapAfter
    i++
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  finish(geo)
  const roofMat = m.roof.clone()
  roofMat.side = T.DoubleSide
  add(g, geo, roofMat, 'roofs')
  return g
}
// Takanawa Okido: the surviving east stone wall at the shore edge of the road, about 204 m north of the No. 7.
export function okido(parent) {
  const m = materials(),
    g = group(parent)
  box(g, m.revet, EMB.shore - 4.5, TP.road + 1.8, -204, 7.3, 3.6, 5.4)
  box(g, m.hill, EMB.shore - 4.5, TP.road + 3.65, -204, 7.2, 0.12, 5.3)
  return g
}
// Shinagawa Daiba forts on the horizon to the east-south-east: low dark silhouettes (reconstruction).
export function daiba(parent) {
  const m = materials(),
    g = group(parent)
  for (const [x, z, s] of [
    [1600, -900, 160],
    [1900, -200, 170],
    [2300, 600, 150],
  ]) {
    box(g, m.revet, x, 2.5, z, s, 5, s)
    for (let i = 0; i < 6; i++) {
      const c = cyl(g, m.leaf, x + (rand(i + x) - 0.5) * s * 0.7, 9, z + (rand(i * 3 + z) - 0.5) * s * 0.7, 6 + rand(i) * 6, 12, 'y', 8)
      c.castShadow = false
    }
  }
  return g
}

// ---------- vehicles ----------
// Spoked wheel face texture.
let spoke = null
function spokeTexture() {
  if (spoke) return spoke
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const q = c.getContext('2d')
  q.fillStyle = '#00000000'
  q.clearRect(0, 0, 256, 256)
  q.strokeStyle = '#26221f'
  q.fillStyle = '#26221f'
  q.lineWidth = 22
  q.beginPath()
  q.arc(128, 128, 116, 0, 2 * PI)
  q.stroke()
  q.beginPath()
  q.arc(128, 128, 26, 0, 2 * PI)
  q.fill()
  q.lineWidth = 9
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * PI
    q.beginPath()
    q.moveTo(128 + 26 * cos(a), 128 + 26 * sin(a))
    q.lineTo(128 + 110 * cos(a), 128 + 110 * sin(a))
    q.stroke()
  }
  spoke = new T.CanvasTexture(c)
  spoke.colorSpace = T.SRGBColorSpace
  return spoke
}
function wheel(parent, x, y, z, r, mat) {
  const w = new T.Group()
  w.position.set(x, y, z)
  const rim = new T.Mesh(new T.CylinderGeometry(r, r, 0.12, 28, 1, true), mat)
  rim.rotation.z = PI / 2
  w.add(rim)
  const face = new T.MeshStandardMaterial({ map: spokeTexture(), transparent: true, alphaTest: 0.4, roughness: 0.6, side: T.DoubleSide })
  for (const s of [-1, 1]) {
    const f = new T.Mesh(new T.CircleGeometry(r, 28), face)
    f.rotation.y = (s * PI) / 2
    f.position.x = s * 0.06
    w.add(f)
  }
  w.traverse((o) => o.isMesh && (o.castShadow = true))
  parent.add(w)
  return w
}
// 1871 Vulcan Foundry 2-4-0T in its original form (dimensions from the original-form photo and type data).
// Unnumbered and unlabelled. Livery is an estimate (museum's founding-era interpretation: green, yellow lining).
export function locomotive(parent) {
  const g = new T.Group(),
    body = new T.MeshStandardMaterial({ color: '#203d2e', roughness: 0.45, metalness: 0.25 }),
    black = new T.MeshStandardMaterial({ color: '#1b1a19', roughness: 0.6, metalness: 0.35 }),
    red = new T.MeshStandardMaterial({ color: '#7d2420', roughness: 0.6 }),
    brass = new T.MeshStandardMaterial({ color: '#b48a3c', roughness: 0.3, metalness: 0.9 }),
    line = new T.MeshStandardMaterial({ color: '#d7b34a', roughness: 0.5 })
  const y = TP.rail
  // Front of the engine faces -z (towards Tamachi when running north). Length 7.42 m.
  const front = -3.71,
    lead = front + 2.1,
    d1 = lead + 1.7,
    d2 = d1 + 2.134
  for (const s of [-1, 1]) {
    wheel(g, s * 0.6, y + 0.419, lead, 0.419, black)
    wheel(g, s * 0.6, y + 0.66, d1, 0.66, black)
    wheel(g, s * 0.6, y + 0.66, d2, 0.66, black)
    // Coupling rod and outside cylinder ahead of the leading wheels.
    box(g, black, s * 0.76, y + 0.66, (d1 + d2) / 2, 0.05, 0.09, 2.134)
    const c = cyl(g, body, s * 0.93, y + 0.65, front + 1.25, 0.2, 0.7, 'z', 16)
    box(g, black, s * 0.85, y + 0.9, front + 1.95, 0.05, 0.06, 1.0)
  }
  // Frames, running plate, buffer beams and buffers.
  box(g, black, 0, y + 0.85, 0, 1.0, 0.4, 7.0)
  box(g, black, 0, y + 1.05, 0.1, 2.2, 0.06, 6.9)
  for (const z of [front + 0.08, -front - 0.08]) {
    box(g, red, 0, y + 0.95, z, 2.2, 0.32, 0.12)
    for (const s of [-1, 1]) cyl(g, black, s * 0.85, y + 0.98, z + Math.sign(z) * 0.22, 0.12, 0.3, 'z', 12)
  }
  // Boiler, smokebox, chimney with a flared cap.
  cyl(g, body, 0, y + 1.62, -0.2, 0.52, 4.2, 'z', 28)
  for (let i = 0; i < 4; i++) cyl(g, line, 0, y + 1.62, -1.9 + i * 1.15, 0.535, 0.05, 'z', 28)
  cyl(g, black, 0, y + 1.62, front + 0.75, 0.6, 0.9, 'z', 28)
  cyl(g, black, 0, y + 2.85, front + 0.75, 0.16, 1.45, 'y', 16)
  const capGeo = new T.CylinderGeometry(0.285, 0.17, 0.32, 18)
  const capMesh = new T.Mesh(capGeo, black)
  capMesh.position.set(0, y + 3.42, front + 0.75)
  capMesh.castShadow = true
  g.add(capMesh)
  // Side tanks with lined panels; a blank oval plate is left off (unlabelled reconstruction).
  for (const s of [-1, 1]) {
    box(g, body, s * 0.88, y + 1.55, -0.1, 0.45, 1.0, 3.8)
    box(g, line, s * 1.105, y + 1.55, -1.05, 0.01, 0.82, 1.62)
    box(g, line, s * 1.105, y + 1.55, 0.85, 0.01, 0.82, 1.62)
    box(g, body, s * 1.13, y + 1.55, -1.05, 0.01, 0.74, 1.54)
    box(g, body, s * 1.13, y + 1.55, 0.85, 0.01, 0.74, 1.54)
    // Square sandboxes in front of the tanks.
    box(g, body, s * 0.8, y + 1.25, -2.25, 0.3, 0.35, 0.4)
  }
  // Dome just ahead of the cab, with safety valves.
  cyl(g, brass, 0, y + 2.35, 1.55, 0.2, 0.5, 'y', 18)
  const dome = new T.Mesh(new T.SphereGeometry(0.21, 18, 10, 0, 2 * PI, 0, PI / 2), brass)
  dome.position.set(0, y + 2.6, 1.55)
  g.add(dome)
  cyl(g, brass, 0.12, y + 2.3, 1.95, 0.05, 0.35, 'y', 10)
  // Cab: weatherboard with two round spectacle windows, open sides, long roof over the bunker.
  const wb = box(g, body, 0, y + 2.25, 2.05, 2.1, 2.3, 0.08)
  for (const s of [-1, 1]) {
    const glass = new T.Mesh(new T.CircleGeometry(0.17, 18), physical('glass', { color: '#9fb6c2' }))
    glass.position.set(s * 0.5, y + 2.55, 2.0)
    glass.rotation.y = PI
    g.add(glass)
  }
  box(g, black, 0, y + 3.18, 3.0, 2.25, 0.06, 2.6)
  for (const s of [-1, 1]) {
    box(g, black, s * 1.05, y + 2.2, 3.95, 0.06, 2.0, 0.08)
    box(g, body, s * 0.95, y + 1.4, 3.35, 0.3, 0.7, 1.3)
  }
  box(g, body, 0, y + 1.5, 3.55, 1.6, 0.8, 0.9)
  g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true))
  parent.add(g)
  return g
}
// Four-wheel coach with open end platforms and a central aisle (1872 Keihin type; dimensions undocumented,
// estimated: 7.0 m body, 2.2 m wide). Varnished body and dark roof are estimates.
export function coach(parent, seed = 0) {
  const g = new T.Group(),
    teak = new T.MeshStandardMaterial({ color: ['#4e2f1d', '#563420', '#4a2c1b'][seed % 3], roughness: 0.4 }),
    roof = new T.MeshStandardMaterial({ color: '#3d3a36', roughness: 0.8 }),
    black = new T.MeshStandardMaterial({ color: '#1c1b1a', roughness: 0.6, metalness: 0.3 }),
    win = physical('glass', { color: '#5a6c74' }),
    y = TP.rail
  const L = 7.0,
    W = 2.2
  box(g, black, 0, y + 0.85, 0, 1.9, 0.25, L + 1.0)
  for (const z of [-1.6, 1.6]) for (const s of [-1, 1]) wheel(g, s * 0.6, y + 0.44, z, 0.44, black)
  box(g, teak, 0, y + 1.0 + 1.0, 0, W, 2.0, L)
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      const w = new T.Mesh(new T.PlaneGeometry(0.62, 0.7), win)
      w.position.set(s * (W / 2 + 0.005), y + 2.25, -L / 2 + 0.75 + i * 1.1)
      w.rotation.y = (s * PI) / 2
      g.add(w)
      box(g, black, s * (W / 2 + 0.01), y + 1.6, -L / 2 + 0.75 + i * 1.1, 0.01, 0.03, 0.62)
    }
  // Roof: a shallow arc laid along the coach (radius 3 m, 2.4 m wide, 0.25 m rise), open-ended so no caps.
  roof.side = T.DoubleSide
  const r = new T.Mesh(new T.CylinderGeometry(3.0, 3.0, L + 1.2, 24, 1, true, -0.41, 0.82), roof)
  r.rotation.x = -PI / 2
  r.position.set(0, y + 3.0 - 3.0 * Math.cos(0.41), 0)
  g.add(r)
  // Open end platforms with railings and steps.
  for (const e of [-1, 1]) {
    box(g, black, 0, y + 1.0, e * (L / 2 + 0.3), W, 0.06, 0.6)
    box(g, black, 0, y + 1.95, e * (L / 2 + 0.58), W, 0.04, 0.04)
    for (const s of [-1, 1]) box(g, black, s * (W / 2 - 0.02), y + 1.5, e * (L / 2 + 0.58), 0.04, 1.0, 0.04)
    for (const s of [-1, 1]) box(g, black, s * (W / 2 + 0.1), y + 0.75, e * (L / 2 + 0.3), 0.25, 0.04, 0.5)
  }
  g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true))
  parent.add(g)
  return g
}
// The whole train: engine leading towards Tamachi (-z) plus three coaches.
export function train(parent) {
  const g = group(parent)
  g.name = 'train'
  locomotive(g)
  const cars = []
  for (let i = 0; i < 3; i++) {
    const c = coach(g, i)
    c.position.z = 3.71 + 0.5 + 4.0 + i * 8.2
    cars.push(c)
  }
  return g
}

// Generic Edo-Bay sculled boat (temma type, 5.2 x 1.5 x 0.42 m, transom stern, raked stem). Reconstruction.
// Heights in the boat's own frame (y = 0 at the bottom planks): floorboards over the bilge, rising toward the
// stem, and a raised stern deck where the sculler stands. Both sit above the sea plane however the boat is
// set (y -0.12 moored, 0 under way) and rocked, so the sea is never drawn inside the hull.
export const BOAT = { floor: 0.2, deck: 0.34, deckFrom: 1.0 }
// One hull section (t = 0 at the stem, 1 at the transom): bottom and sheer half-widths, sheer height, stem rake.
function hullSection(t, L = 5.2, B = 1.5, D = 0.42) {
  const x = -L / 2 + t * L,
    bowK = clamp((0.25 - t) / 0.25)
  return {
    x,
    bowK,
    half: (B / 2) * (1 - 0.92 * bowK ** 1.6) * (t > 0.9 ? 1 - (t - 0.9) * 1.2 : 1),
    bottom: 0.18 * (1 - bowK * 0.9),
    sheer: D + 0.18 * bowK ** 2,
    bx: x - 0.35 * bowK,
  }
}
// A flat board filling the hull at height y(bowK) between x0 and x1, inset from the planking.
function hullBoard(sections, y, x0, x1, inset = 0.975) {
  const edge = []
  for (let i = 0; i <= sections; i++) {
    const h = hullSection(i / sections),
      yy = y(h.bowK),
      k = clamp(yy / h.sheer)
    edge.push([h.x + (h.bx - h.x) * k, (h.bottom + (h.half - h.bottom) * k) * inset, yy])
  }
  const at = (x) => {
    let i = 0
    while (i < edge.length - 2 && edge[i + 1][0] < x) i++
    const [ax, aw, ay] = edge[i],
      [bx, bw, by] = edge[i + 1],
      k = clamp((x - ax) / (bx - ax))
    return [x, aw + (bw - aw) * k, ay + (by - ay) * k]
  }
  x0 = max(x0, edge[0][0])
  x1 = min(x1, edge[edge.length - 1][0])
  const xs = [x0, ...edge.map((e) => e[0]).filter((x) => x > x0 && x < x1), x1].map(at)
  const pos = [],
    uv = [],
    idx = []
  xs.forEach(([x, w, yy], i) => {
    pos.push(x, yy, -w, x, yy, w)
    uv.push(x, -w, x, w)
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return finish(g)
}
export function boat(parent) {
  const g = new T.Group(),
    m = materials()
  const wood = m.wood,
    L = 5.2,
    B = 1.5,
    D = 0.42
  // Hull as a lofted shape: flat narrow bottom, flared sides, raked stem at +z? Bow points to -x (into the gap).
  const sections = 9,
    pos = [],
    uv = [],
    idx = []
  for (let i = 0; i <= sections; i++) {
    const { x, half, bottom, sheer, bx } = hullSection(i / sections, L, B, D)
    const ring = [
      [bx, sheer, -half],
      [x, 0, -bottom],
      [x, 0, bottom],
      [bx, sheer, half],
    ]
    for (const [px, py, pz] of ring) {
      pos.push(px, py, pz)
      uv.push(px, py + pz)
    }
  }
  for (let i = 0; i < sections; i++)
    for (let j = 0; j < 3; j++) {
      const a = i * 4 + j,
        b = a + 4
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  // The stem: the first ring closed by a narrow raked face (the stem post), on its own vertices so it shades flat.
  // Without it the two bow panels stop 0.12 m apart and the sea or the floorboards show through the slot.
  const stem = pos.length / 3
  for (let j = 0; j < 4; j++) {
    pos.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2])
    uv.push(uv[j * 2], uv[j * 2 + 1])
  }
  idx.push(stem, stem + 1, stem + 2, stem, stem + 2, stem + 3)
  const hg = new T.BufferGeometry()
  hg.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  hg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  hg.setIndex(idx)
  finish(hg)
  const hullMat = wood.clone()
  hullMat.side = T.DoubleSide
  // Lighter than the stock planks so the hull still reads as wood when backlit or in shade.
  hullMat.color = new T.Color('#efe2cc')
  const hull = new T.Mesh(hg, hullMat)
  hull.castShadow = hull.receiveShadow = true
  g.add(hull)
  // Floorboards (a shade darker than the planking so they read as a floor) and the stern deck with its riser.
  const floorMat = hullMat.clone()
  floorMat.color = new T.Color('#dcc7a6')
  const boards = new T.Mesh(hullBoard(sections, (k) => BOAT.floor + 0.1 * k * k, -L / 2 - 0.4, L / 2 - 0.03), floorMat)
  const deck = new T.Mesh(hullBoard(sections, () => BOAT.deck, BOAT.deckFrom, L / 2 - 0.03), floorMat)
  for (const o of [boards, deck]) {
    o.castShadow = o.receiveShadow = true
    g.add(o)
  }
  const riserW = 2 * (0.18 + (B / 2 - 0.18) * (BOAT.floor / D)) * 0.97
  box(g, floorMat, BOAT.deckFrom, (BOAT.floor + BOAT.deck) / 2, 0, 0.03, BOAT.deck - BOAT.floor, riserW)
  // Transom and thwarts.
  box(g, m.wood, L / 2 - 0.02, 0.22, 0, 0.05, 0.42, B * 0.72)
  for (const x of [-0.6, 0.7]) box(g, m.wood, x, D - 0.06, 0, 0.18, 0.05, B * 0.9)
  g.position.y = -0.12
  parent.add(g)
  return g
}
// Sculling oar (ro) pivoted at the stern quarter; returns the oar group so a shot can sweep it.
export function oar(boatGroup, side = 1) {
  const m = materials(),
    pivot = new T.Group()
  pivot.position.set(2.3, 0.5, side * 0.5)
  const shaft = cyl(pivot, m.darkWood, 0, 0, 0, 0.035, 4.2, 'x', 8)
  shaft.position.x = -1.6
  const blade = box(pivot, m.darkWood, 1.6, 0, 0, 1.6, 0.03, 0.16)
  boatGroup.add(pivot)
  return pivot
}

// ---------- the site today (2019-2026) ----------
// Ground today is about TP +3.5. The pit exposes the 1872 work down to the old seabed (about TP -1).
export const NOW = { ground: 3.5, floor: -1.1, pit: { x0: -16, x1: 15, z0: -44, z1: 44 }, slope: 2.4 }
// Merge boxes into one mesh per material with UVs in metres (u along each wall, v up), so façade textures keep scale.
function blockMesh(parent, list, mat, name) {
  const pos = [],
    uv = [],
    nor = []
  const face = (o, a, b, n, ua, va) => {
    // o corner, a and b edge vectors, n normal; ua/va metre lengths of a and b
    const p = [o, [o[0] + a[0], o[1] + a[1], o[2] + a[2]], [o[0] + a[0] + b[0], o[1] + a[1] + b[1], o[2] + a[2] + b[2]], [o[0] + b[0], o[1] + b[1], o[2] + b[2]]]
    const t = [
      [0, 0],
      [ua, 0],
      [ua, va],
      [0, va],
    ]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...p[i])
      uv.push(...t[i])
      nor.push(...n)
    }
  }
  const col = [],
    tint = new T.Color()
  let n = 0
  for (const [x0, x1, z0, z1, y0, y1] of list) {
    n++
    const k = 0.86 + 0.24 * rand(n * 3.7 + x0 * 0.01)
    tint.setRGB(k, k * (0.97 + 0.05 * rand(n * 1.3)), k * (0.95 + 0.07 * rand(n * 2.9)))
    for (let i = 0; i < 30; i++) col.push(tint.r, tint.g, tint.b)
    const w = x1 - x0,
      d = z1 - z0,
      h = y1 - y0
    face([x1, y0, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], d, h) // east
    face([x0, y0, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], d, h) // west
    face([x0, y0, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], w, h) // south
    face([x1, y0, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], w, h) // north
    face([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], w, d) // roof
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeBoundingSphere()
  const m = mat.clone()
  m.vertexColors = true
  return add(parent, g, m, name)
}
// Window-grid façade textures, one metre per texel row group; tiles every bay x storey.
function facadeTex(kind) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const q = c.getContext('2d')
  if (kind === 'curtain') {
    // Glass curtain wall with slim vertical grey fins (one tile = 3 m bay x 4.5 m storey).
    const g = q.createLinearGradient(0, 0, 256, 256)
    g.addColorStop(0, '#9fb2bf')
    g.addColorStop(0.5, '#8299a8')
    g.addColorStop(1, '#a7b8c3')
    q.fillStyle = g
    q.fillRect(0, 0, 256, 256)
    q.fillStyle = '#c3c8cb'
    q.fillRect(0, 0, 256, 7)
    q.fillRect(0, 0, 9, 256)
    q.fillStyle = 'rgba(200,206,210,0.7)'
    q.fillRect(126, 0, 4, 256)
  } else {
    // Mid-rise office or flats: a pale spandrel band and a dark ribbon window per storey,
    // with mullions (one tile = 3.6 m bay x 3.4 m storey). Low contrast so blocks read as distant city.
    const wall = kind === 'warm' ? '#cbbfae' : kind === 'dark' ? '#8e9296' : '#d3d1cb'
    q.fillStyle = wall
    q.fillRect(0, 0, 256, 256)
    const g = q.createLinearGradient(0, 70, 0, 200)
    g.addColorStop(0, '#5d6a73')
    g.addColorStop(1, '#46525b')
    q.fillStyle = g
    q.fillRect(0, 70, 256, 130)
    q.fillStyle = 'rgba(210,214,216,0.55)'
    for (const x of [0, 85, 170]) q.fillRect(x, 70, 6, 130)
    q.fillStyle = 'rgba(0,0,0,0.08)'
    q.fillRect(0, 200, 256, 10)
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  return t
}
let blockMats = null
function blockMaterials() {
  if (blockMats) return blockMats
  const m = (kind, bay, storey, opt = {}) => {
    const t = facadeTex(kind)
    t.repeat.set(1 / bay, 1 / storey)
    return new T.MeshStandardMaterial({ map: t, roughness: 0.75, ...opt })
  }
  // CC0 photo facades from ambientCG; tile sizes in metres are estimated from the storey count in each tile.
  blockMats = {
    curtain: surface('facade001', { repeat: [1 / 21, 1 / 26], material: { metalness: 0.3, envMapIntensity: 0.7 } }),
    pale: surface('facade006', { repeat: [1 / 42, 1 / 25] }),
    warm: surface('facade021a', { repeat: [1 / 36, 1 / 36] }),
    dark: surface('facade005', { repeat: [1 / 24, 1 / 24], material: { metalness: 0.3 } }),
  }
  return blockMats
}
// TAKANAWA GATEWAY CITY towers on their footprints, in the set frame (origin No. 7, -z along the line).
// LINKPILLAR 2: west face about 20 m east of the No. 7, from about 38 m south to 120 m north, 166.9 m.
export function towers(parent, { year = 2026 } = {}) {
  const g = group(parent),
    bm = blockMaterials()
  if (year < 2024) return g
  blockMesh(g, [
    [20, 89, -120, 38, NOW.ground, 166.9],
    // LINKPILLAR 1 North and South on a podium, south of LINKPILLAR 2
    [14, 120, 120, 300, NOW.ground, 30],
    [24, 74, 130, 190, 30, 161.4],
    [40, 92, 225, 285, 30, 158.7],
    // RESIDENCE, further south
    [-10, 34, 520, 566, NOW.ground, 172.2],
  ], bm.curtain, 'towers')
  // MoN Takanawa, low and terraced, north-east
  blockMesh(g, [
    [26, 86, -200, -140, NOW.ground, 30],
    [36, 78, -192, -150, 30, 45],
  ], bm.warm, 'MoN')
  return g
}
// Generic city: a ring of mid-rise blocks that closes every horizon around the site (illustrative).
export function city(parent, { year = 2026, clear = [] } = {}) {
  const g = group(parent),
    bm = blockMaterials(),
    lists = { pale: [], warm: [], dark: [] },
    keys = Object.keys(lists)
  let i = 0
  for (let z = -900; z < 900; z += 34)
    for (let x = -700; x < 700; x += 30) {
      i++
      const jx = x + (rand(i * 3.1) - 0.5) * 8,
        jz = z + (rand(i * 4.7) - 0.5) * 8
      // keep the site, the old embankment corridor and the tower plots open
      if (jx > -60 && jx < 130 && jz > -260 && jz < 620) continue
      if (clear.some(([a, b, c, d]) => jx > a && jx < b && jz > c && jz < d)) continue
      if (rand(i * 7.3) < 0.22) continue
      const r = Math.hypot(jx, jz),
        w = 14 + rand(i * 2.2) * 12,
        d = 16 + rand(i * 5.1) * 14,
        h = 12 + rand(i * 6.6) * (r < 300 ? 40 : 70)
      lists[keys[floor(rand(i * 8.8) * 3)]].push([jx - w / 2, jx + w / 2, jz - d / 2, jz + d / 2, NOW.ground, NOW.ground + h])
    }
  for (const k of keys) blockMesh(g, lists[k], bm[k], 'city ' + k)
  return g
}
// The ground today, with the excavation pit cut out, as a few tiles (none longer than about 40 m near the pit).
export function groundNow(parent, p = NOW.pit, { damp = false, yard = false } = {}) {
  const m = materials(),
    g = group(parent),
    s = NOW.slope
  // Pale paving (lit about #D9D2C8, as planned); its shade comes from the site fill in shots.js siteNow().
  const conc = surface('concrete_wall_009', { repeat: [1 / 4, 1 / 4], noTile: true, tint: '#f2efea' })
  // 2020: the excavation stands in a works yard of older, darker slab
  if (yard) conc.color.multiplyScalar(0.5)
  const tiles = []
  const R = 1000
  // around the pit: four big slabs, then the pit rim strips
  tiles.push([-R, p.x0 - s, -R, R], [p.x1 + s, R, -R, R], [p.x0 - s, p.x1 + s, -R, p.z0 - s], [p.x0 - s, p.x1 + s, p.z1 + s, R])
  for (const [x0, x1, z0, z1] of tiles)
    for (const [a, b] of spans(z0, z1, x1 - x0 > 100 ? 400 : 40)) {
      const pl = new T.PlaneGeometry(x1 - x0, b - a)
      pl.rotateX(-PI / 2)
      pl.translate((x0 + x1) / 2, NOW.ground, (a + b) / 2)
      const uv = pl.attributes.uv,
        ps = pl.attributes.position
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i), ps.getZ(i))
      add(g, pl, conc, 'ground')
    }
  // pit walls: soil sloping from ground down to the floor
  const soil = surface('excavated_soil_wall', { repeat: [1 / 3, 1 / 3], tint: '#b49a7e' })
  const f = NOW.floor,
    y = NOW.ground
  add(g, ribbon([[p.x1 + s, y], [p.x1, f]], p.z0 - s, p.z1 + s), soil, 'pit east')
  add(g, ribbon([[p.x0, f], [p.x0 - s, y]], p.z0 - s, p.z1 + s), soil, 'pit west')
  {
    // north and south walls built as caps of the trapezoid section
    const sec = [
      [p.x0 - s, y],
      [p.x0, f],
      [p.x1, f],
      [p.x1 + s, y],
    ]
    const mk = (z, back) => {
      const pts = [],
        uv = []
      const quadZ = (zz, zf) => {
        // slope face from ground edge (zz) to floor edge (zf)
        const A = [p.x0 - s, y, zz],
          B = [p.x1 + s, y, zz],
          C = [p.x1, f, zf],
          D = [p.x0, f, zf]
        const tri = back ? [A, B, C, A, C, D] : [A, C, B, A, D, C]
        for (const v of tri) {
          pts.push(...v)
          uv.push(v[0], v[1] + (v[2] - zz))
        }
      }
      quadZ(z, z + (back ? -s : s))
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      finish(geo)
      add(g, geo, soil, 'pit end')
    }
    mk(p.z0 - s, false)
    mk(p.z1 + s, true)
  }
  // pit floor: wet sand and mud
  const mud = surface('brown_mud_02', { repeat: [1 / 3, 1 / 3], tint: '#c9c2b9' })
  if (damp) mud.color.multiply(new T.Color(0.6, 0.6, 0.63))
  const fl = new T.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0)
  fl.rotateX(-PI / 2)
  fl.translate((p.x0 + p.x1) / 2, f, (p.z0 + p.z1) / 2)
  {
    const uv = fl.attributes.uv,
      ps = fl.attributes.position
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i), ps.getZ(i))
  }
  add(g, fl, mud, 'pit floor')
  return g
}
let RM = null
function remainsMaterials() {
  if (RM) return RM
  const m = materials(),
    aged = (k) => {
      const c = m[k].clone()
      c.color.multiplyScalar(0.86)
      return c
    }
  RM = { ...m, stone: aged('stone'), abut: aged('abut') }
  return RM
}
// What survives of the 1872 work in the pit: the lower sea-face courses, the No. 7 abutments without their
// upper courses, the channel with paving and puddles, wave-break pile stubs, and the later land-side wall.
export function remains(parent, { gap = true, z0 = NOW.pit.z0 + 1, z1 = NOW.pit.z1 - 1 } = {}) {
  // The uncovered stone is weathered: a little darker than the 1872 courses (lit about L* 84, still the brightest).
  const m = remainsMaterials(),
    g = group(parent),
    top = 1.5 // surviving height, about TP +1.5 (upper courses lost to later foundations)
  const cut = [EMB.seaToe - (6.0 * (top + 0.8)) / 3.8, top]
  const runs = gap
    ? [
        [z0, -EMB.gap],
        [EMB.gap, z1],
      ]
    : [[z0, z1]]
  // The core in plan: grey-brown clay with rubble backing (土丹 core, 裏込め stones), so the cut facing courses stay the
  // brightest masonry and the wall reads as excavated stonework, not a sheet roof or water.
  const core = surface('embankment_core', { repeat: [1 / 4, 1 / 4] })
  // One section for the ribbons and for every end face, so nothing overhangs and no slit opens into the shell.
  const crest = [cut[0] - 0.6, top + 0.15],
    land = [-9.5, top + 0.1],
    outline = [[EMB.seaToe, NOW.floor], [EMB.seaToe, -0.8], cut, crest, land, [-10.2, NOW.floor]]
  for (const [a, b] of runs) {
    add(g, ribbon([[EMB.seaToe, NOW.floor], [EMB.seaToe, -0.8]], a, b), m.stone, 'base course')
    add(g, ribbon([[EMB.seaToe, -0.8], cut], a, b), m.stone, 'sea face remains')
    add(g, ribbon([cut, crest, land], a, b), core, 'core')
    // later land-side wall (1899 widening), near vertical
    add(g, ribbon([land, [-10.2, NOW.floor]], a, b), m.stone, 'land wall 1899')
  }
  // Ends of the uncovered runs (inside the pit), closed with the same section.
  add(g, cap(outline, z0, true), m.abut, 'remains end')
  add(g, cap(outline, z1, false), m.abut, 'remains end')
  if (gap) {
    add(g, cap(outline, -EMB.gap, false), m.abut, 'north abutment')
    add(g, cap(outline, EMB.gap, true), m.abut, 'south abutment')
    // channel bed: partial stone paving and standing water
    const pave = surface('japanese_stone_wall', { repeat: [1 / 1.2, 1 / 1.2], tint: '#9c968c' })
    box(g, pave, -2, NOW.floor + 0.06, 0, 9, 0.12, 2 * EMB.gap - 0.2)
    // Damp patches, not standing water: small, a little darker than the stone or mud under them, barely reflective,
    // so the dry channel never reads as a stream (the 2026 site is 'dry now').
    const wet = new T.MeshStandardMaterial({ color: '#4a4541', roughness: 0.55, metalness: 0, envMapIntensity: 0.25, transparent: true, opacity: 0.38, depthWrite: false })
    for (const [x, z, w, d] of [
      [1.4, 0.8, 2.2, 1.4],
      [-5.2, -1.4, 1.6, 1.0],
      [5.6, -1.2, 1.1, 1.4],
    ]) {
      const shape = new T.Shape()
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * 2 * PI,
          r = 1 + 0.22 * sin(a * 3 + x) + 0.12 * sin(a * 5 + z)
        i ? shape.lineTo(cos(a) * r, sin(a) * r) : shape.moveTo(cos(a) * r, sin(a) * r)
      }
      const pud = new T.Mesh(new T.ShapeGeometry(shape), wet)
      pud.rotation.x = -PI / 2
      pud.scale.set(w / 2, d / 2, 1)
      // on the paving slab (x -6.5 to 2.5) or just above the mud floor
      pud.position.set(x, NOW.floor + (x - w / 2 > -6.5 && x + w / 2 < 2.5 ? 0.135 : 0.015), z)
      pud.receiveShadow = true
      g.add(pud)
    }
  }
  // later concrete bases on the core (identity unstated in sources): flat low pads, not blocks
  const conc = surface('concrete_wall_009', { repeat: [1, 1], tint: '#b9b5ad' })
  for (const z of [-30, -17, 16, 29]) box(g, conc, -3 + rand(z) * 2, top + 0.2, z, 2.2, 0.3, 2.2)
  piles(g, { z0, z1, stubs: true })
  return g
}
// Works hoarding: white steel panels on posts, about 3 m high (undocumented; illustrative), with an open side.
export function hoarding(parent, { open = 'east', pit = NOW.pit, x0 = pit.x0 - 6, x1 = pit.x1 + 6, z0 = pit.z0 - 6, z1 = pit.z1 + 6 } = {}) {
  const g = group(parent),
    panel = surface('corrugated_iron_03', { repeat: [1 / 1.2, 1 / 3], tint: '#c4ced6' }),
    post = new T.MeshStandardMaterial({ color: '#8d9093', metalness: 0.6, roughness: 0.5 })
  const sides = {
    west: [[x0, z0], [x0, z1]],
    east: [[x1, z1], [x1, z0]],
    north: [[x1, z0], [x0, z0]],
    south: [[x0, z1], [x1, z1]],
  }
  for (const [k, [[ax, az], [bx, bz]]] of Object.entries(sides)) {
    if (k === open) continue
    const L = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(L / 4)
    for (let i = 0; i < n; i++) {
      const t0 = i / n,
        t1 = (i + 1) / n,
        x = ax + (bx - ax) * (t0 + t1) / 2,
        z = az + (bz - az) * (t0 + t1) / 2,
        b = box(g, panel, x, NOW.ground + 1.5, z, abs(bx - ax) > 0.1 ? L / n : 0.05, 3, abs(bz - az) > 0.1 ? L / n : 0.05)
      box(g, post, ax + (bx - ax) * t0, NOW.ground + 1.55, az + (bz - az) * t0, 0.1, 3.1, 0.1)
    }
  }
  return g
}
// Tower crane (lattice reduced to boxes), for the 2019-2021 site.
export function crane(parent, x, z, h = 48, turn = 0) {
  const g = group(parent, x, NOW.ground, z),
    y = new T.MeshStandardMaterial({ color: '#d9b21f', roughness: 0.6, metalness: 0.3 })
  box(g, y, 0, h / 2, 0, 1.6, h, 1.6)
  const jib = group(g, 0, h, 0)
  jib.rotation.y = turn
  box(jib, y, 14, 0.5, 0, 40, 1.0, 1.2)
  box(jib, y, -8, 0.5, 0, 12, 1.0, 1.2)
  box(jib, new T.MeshStandardMaterial({ color: '#777', roughness: 0.8 }), -12, -0.6, 0, 3, 2.4, 2.4)
  box(jib, y, 0, 3, 0, 1, 6, 1)
  return g
}
// A light steel edge barrier along a pit lip (x fixed, from z0 to z1): posts every 2 m, two rails.
export function barrier(parent, x, z0, z1) {
  const g = group(parent),
    rail = new T.MeshStandardMaterial({ color: '#e7e2d4', roughness: 0.5, metalness: 0.4 }),
    post = new T.MeshStandardMaterial({ color: '#8d9093', metalness: 0.6, roughness: 0.5 }),
    n = Math.max(1, Math.round((z1 - z0) / 2))
  for (let i = 0; i <= n; i++) box(g, post, x, NOW.ground + 0.55, z0 + ((z1 - z0) * i) / n, 0.06, 1.1, 0.06)
  for (const h of [0.55, 1.05]) box(g, rail, x, NOW.ground + h, (z0 + z1) / 2, 0.05, 0.08, z1 - z0)
  g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true))
  return g
}
