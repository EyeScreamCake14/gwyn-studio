// 1960s–1970s sets and the present-day Haraojima crossing. Illustrative period settings,
// built from photo textures; no specific real building is depicted.
import {
  T, I, scene, PI, TAU, V, C, sin, cos, abs, min, max, floor, group, box, cyl, ball, plate, mesh, mat, basic, texture, halo, batch, rand, clamp, mix, keep, beam,
} from './world.js'
import { pmat, tbox, tslab, tplane, building, cityRing, mountains, tex, metricBox, photos } from './photo.js'
import { K, YELLOW, GREY, soft, outline, tiles, signTex, room, day } from './kit.js'

// ---------- daylight views through windows ----------
const views = {}
export function dayView(seed = 1, kind = 'garden') {
  return (views[kind + seed] ??= keep(texture(512, 384, (d, W, H) => {
    const g = d.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#9cc4ea')
    g.addColorStop(0.7, '#dfe9f0')
    d.fillStyle = g
    d.fillRect(0, 0, W, H)
    d.filter = 'blur(3px)'
    // neighbouring wooden houses with grey tiled roofs
    for (let i = 0; i < 6; i++) {
      const x = -40 + i * 100 + rand(seed + i) * 40, w = 110, y = H * (0.38 + rand(seed + i * 3) * 0.12)
      d.fillStyle = '#4a4650'
      d.beginPath()
      d.moveTo(x - 10, y)
      d.lineTo(x + w / 2, y - 34)
      d.lineTo(x + w + 10, y)
      d.fill()
      d.fillStyle = ['#8a6a4e', '#7b5c44', '#9a7a5a'][i % 3]
      d.fillRect(x, y, w, H - y)
      d.fillStyle = '#e8e0cc'
      d.fillRect(x + 16, y + 20, 30, 26)
      d.fillRect(x + 62, y + 20, 30, 26)
    }
    if (kind === 'garden') {
      for (let i = 0; i < 26; i++) {
        d.fillStyle = ['#4f7a3a', '#3e6a33', '#6a8f44'][i % 3]
        d.beginPath()
        d.arc(rand(i * 5 + seed) * W, H * (0.62 + rand(i * 7) * 0.4), 26 + rand(i) * 30, 0, TAU)
        d.fill()
      }
    }
    d.filter = 'none'
  })))
}

// ---------- interiors ----------
// A room whose floor, side walls and ceiling run past the camera, so no edge is ever in view.
export function interior(o = {}) {
  room()
  const g = group()
  const w = o.w ?? 7, d = o.d ?? 6, hgt = o.h ?? 2.7
  const front = 12, len = d / 2 + front, mid = (front - d / 2) / 2
  tbox(g, pmat(o.floor ?? 'concrete_floor', { tint: o.floorTint ?? '#b9b2a6', rough: 0.9 }), 0, -0.05, mid, w, 0.1, len, o.floorTile ?? 2)
  const wm = pmat(o.wall ?? 'japanese_cedar_planks', { tint: o.wallTint ?? '#c9a27e', bump: 0.6 })
  const back = tbox(g, wm, 0, hgt / 2, -d / 2, w, hgt, 0.1, o.wallTile ?? 1.5)
  tbox(g, wm, -w / 2, hgt / 2, mid, 0.1, hgt, len, o.wallTile ?? 1.5)
  tbox(g, wm, w / 2, hgt / 2, mid, 0.1, hgt, len, o.wallTile ?? 1.5)
  // ceiling joists and boards
  tbox(g, pmat('japanese_cedar_planks', { tint: '#a88866' }), 0, hgt + 0.05, mid, w, 0.1, len, 1.5)
  for (let z = -d / 2 + 0.6; z < front; z += 0.9) tbox(g, pmat('fine_grained_wood', { tint: '#7a5a40' }), 0, hgt - 0.05, z, w, 0.1, 0.1, 1)
  // window in the back wall with a daylight view
  const win = group(g, o.winX ?? 1.6, 1.5, -d / 2 + 0.06)
  plate(win, basic('#ffffff', dayView(o.seed ?? 1, o.view ?? 'garden')), 0, 0, 0.012, 1.6, 1.0)
  for (const [x, y, ww, hh] of [[0, 0.52, 1.72, 0.06], [0, -0.52, 1.72, 0.06], [-0.83, 0, 0.06, 1.1], [0.83, 0, 0.06, 1.1], [0, 0, 0.04, 1.0], [0, 0, 1.6, 0.04]])
    box(win, '#5a4030', x, y, 0.03, ww, hh, 0.04)
  halo(g, (o.winX ?? 1.6), 1.5, -d / 2 + 0.6, 3, '#fff1d6', 0.35)
  const sun = new T.PointLight('#fff1d8', 18, 9, 1.3)
  sun.position.set(o.winX ?? 1.6, 1.8, -d / 2 + 1.2)
  scene.add(sun)
  return { g, back, w, d, hgt }
}
export function workbench(p, x, y, z, w = 2.2, d = 0.9) {
  const g = group(p, x, y, z)
  const top = tbox(g, pmat('wood_table_worn', { tint: '#e0c8a8' }), 0, 0.86, 0, w, 0.08, d, 1.2)
  outline(top, 0.015)
  const leg = pmat('fine_grained_wood', { tint: '#9a6a4a' })
  for (const a of [-1, 1]) for (const b of [-1, 1]) tbox(g, leg, a * (w / 2 - 0.08), 0.41, b * (d / 2 - 0.08), 0.08, 0.82, 0.08, 1)
  tbox(g, leg, 0, 0.2, 0, w - 0.2, 0.04, d - 0.2, 1)
  return g
}
// cement sacks, a wooden mould, trowel and a shelf of tins
export function workshopProps(p) {
  const sack = pmat('grey_plaster', { tint: '#d9cdb4', bump: 0.6 })
  for (let i = 0; i < 4; i++) {
    const b = ball(p, sack, -2.6 + (i % 2) * 0.5, 0.18 + floor(i / 2) * 0.3, -2.4 + (i % 2) * 0.1, 0.32, 0.18, 0.22, 12)
    outline(b, 0.03)
  }
  const shelf = group(p, -3.3, 0, -1.2)
  const sw = pmat('fine_grained_wood', { tint: '#a87a56' })
  for (const y of [0.6, 1.2, 1.8]) tbox(shelf, sw, 0, y, 0, 0.35, 0.03, 1.6, 1)
  for (let i = 0; i < 9; i++) cyl(shelf, ['#7a8a96', '#b0884c', '#8a5a4a'][i % 3], 0, 0.7 + floor(i / 3) * 0.6, -0.6 + (i % 3) * 0.5, 0.08, 0.18)
}
// a grey 1967 block standing or lying; returns the tile handle
export function greyBlock(p, x, y, z, rot = 0, o = {}) {
  const g = group(p, x, y, z)
  g.rotation.set(o.rx ?? 0, rot, o.rz ?? 0)
  const h = tiles(g, [{ x: 0, z: 0, kind: o.kind ?? 'grey49', tint: o.tint }], { top: 0.06 })
  // the block is 6 cm thick
  tbox(g, pmat(o.kind === 'y36' ? 'concrete_floor' : 'dirty_concrete', { tint: o.body ?? (o.kind === 'y36' ? YELLOW : GREY) }), 0, 0.02, 0, 0.296, 0.06, 0.296, 0.6)
  return { g, h }
}

// ---------- 1960s street at a crossing ----------
// A national highway along x (z = -6..6), pavements beyond, wooden shophouses, poles and
// wires, and green hills closing every view. era: '1960s', '1967' or 'today'.
export function street60(era = '1960s', o = {}) {
  // light haze only: heavy fog turned the ground at the foot of the hills into a sky-coloured band
  day(0.0021, 1)
  const root = group()
  const solid = group(root)
  const now = era === 'today'
  const road = pmat(now ? 'asphalt_02' : 'worn_asphalt', { tint: now ? '#9a9ca4' : '#a7a49c', rough: 0.9 })
  tslab(solid, road, 0, -0.05, 0, 900, 0.1, 12, 3)
  const pave = pmat(now ? 'large_grey_tiles' : 'dirty_concrete', { tint: now ? '#cfcac0' : '#a89e8f' })
  for (const zc of [7.5, -7.5]) {
    tslab(solid, pave, 0, 0.07, zc, 900, 0.14, 3, now ? 1.2 : 2)
    tslab(solid, pmat('grey_plaster', { tint: '#c9c6be' }), 0, 0.08, zc - Math.sign(zc) * 1.45, 900, 0.16, 0.14, 1)
  }
  // verge, side lanes and fields beyond the houses
  // grass only beyond the road: a layer hidden 1 cm under the asphalt z-fought through it (G2-05)
  for (const sd of [1, -1]) tslab(solid, pmat('sparse_grass', { tint: '#9fb37a' }), 0, -0.08, sd * 356, 1400, 0.1, 700, 4)
  for (const zc of [12.5, -12.5]) tslab(solid, pmat('dirt', { tint: '#b8a68a' }), 0, -0.03, zc, 900, 0.1, 7, 2)
  // lane markings and the zebra crossing
  const paint = mat('#f1efe6')
  for (let i = -40; i < 40; i++) if (abs(i * 6) > 6) box(solid, paint, i * 6, 0.003, 0, 3, 0.006, 0.14)
  for (let k = -5; k <= 5; k++) box(solid, paint, 0, 0.004, k * 1.0 + 0.0, 3.2, 0.006, 0.5)
  // houses and shops along both sides
  for (let side of [1, -1])
    for (let i = -28; i < 28; i++) {
      if (abs(i) < 1 && side > 0 && o.gap) continue
      const x = i * 9 + rand(i * 3 + side) * 2,
        w = 7 + rand(i + side * 5) * 1.6,
        h = 5.6 + rand(i * 7 + side) * 1.4
      // present-day Okayama: modern facades only, no 1960s wooden shophouses (FW-03)
      if (now) building(root, x, side * 14, w, 8, 7 + rand(i * 13 + side) * 17, floor(rand(i * 5 + side) * 5), i + 20, 0.08)
      else shophouse(root, x, side * 13, w, 6, h, i * 3 + side, side)
    }
  // utility poles and wires
  const poleM = pmat(now ? 'concrete_floor' : 'japanese_cedar_planks', { tint: now ? '#bdb9b0' : '#7a6650' })
  for (const side of [1, -1])
    for (let i = -12; i < 12; i++) {
      const x = i * 30 + 4, z = side * 8.7
      cyl(solid, poleM, x, 4.5, z, 0.13, 9)
      box(solid, '#4a4048', x, 8.3, z, 0.1, 0.1, 1.4)
      for (const dz of [-0.6, 0, 0.6]) {
        const w = beam(root, '#22202a', [x, 8.36, z + dz], [x + 30, 8.36, z + dz], 0.025)
      }
    }
  // green hills ring the town (Okayama sits on a plain ringed by low hills)
  mountains(root, 0, 0, 290, 3, 35, 120, { depth: 220, haze: 0.0016, hazeColor: '#b9cde3', moon: 0.55, cover: 'sparse_grass', coverTint: '#7fae62', rockTex: 'dirt', rock: '#a79c84', tile: 40 })
  batch(solid)
  return { root, solid }
}
const roofM = () => pmat('grey_roof_tiles', { tint: '#8d9098', bump: 0.8 })
export function shophouse(p, x, z, w, d, h, seed = 0, side = 1) {
  const g = group(p, x, 0, z)
  const wall = pmat(rand(seed) < 0.5 ? 'japanese_cedar_planks' : 'white_plaster_02', { tint: rand(seed) < 0.5 ? '#b08a66' : '#e6dccb', bump: 0.6 })
  const body = tbox(g, wall, 0, h / 2, 0, w, h, d, 1.5)
  // pitched grey tile roof (two slopes)
  for (const s of [1, -1]) {
    const r = tbox(g, roofM(), 0, h + 0.7, s * d / 4, w + 0.5, 0.12, d / 2 + 0.7, 1)
    r.rotation.x = s * 0.38
  }
  tbox(g, roofM(), 0, h + 1.1, 0, w + 0.5, 0.12, 0.3, 1)
  // ground-floor shopfront facing the street, eave, upper windows
  const f = -side * (d / 2 + 0.01)
  const front = group(g, 0, 0, f)
  front.rotation.y = side > 0 ? PI : 0
  plate(front, mat('#3a3530', { emissive: '#ffe2b0', emissiveIntensity: 0.15 }), 0, 1.15, 0.01, w - 1.2, 2.1)
  for (let k = 0; k < 4; k++) box(front, '#5a4636', -w / 2 + 0.6 + (k * (w - 1.2)) / 3, 1.15, 0.03, 0.06, 2.1, 0.04)
  const eave = tbox(front, roofM(), 0, 2.6, 0.5, w, 0.1, 1.0, 1)
  eave.rotation.x = -0.25
  for (let k = 0; k < 2; k++) {
    plate(front, basic('#e8e2cf'), -w / 4 + (k * w) / 2, h - 1.4, 0.01, w / 3, 0.9)
    for (let m = 0; m < 4; m++) box(front, '#6a5038', -w / 4 + (k * w) / 2 - w / 6 + (m * w) / 9, h - 1.4, 0.02, 0.03, 0.9, 0.02)
  }
  // a plain shop sign board with abstract marks (no real names)
  const sign = plate(front, basic('#ffffff', signTex('shop' + (seed % 5), 256, 64, (dd, W, H) => {
    dd.fillStyle = ['#f3ead6', '#2b4a6a', '#7a2a2a', '#f3ead6', '#2a3a2a'][seed % 5 < 0 ? 0 : seed % 5]
    dd.fillRect(0, 0, W, H)
    dd.fillStyle = ['#2a2a2a', '#f3ead6', '#f3ead6', '#7a2a2a', '#e8d8a0'][seed % 5 < 0 ? 0 : seed % 5]
    for (let i = 0; i < 4; i++) dd.fillRect(28 + i * 56, 16, 34, 32)
  })), 0, 3.0, 0.62, w * 0.7, 0.45)
  return g
}
// A generic rounded 1960s saloon (no make or badge). Faces +x.
// glossy paint: a canvas gradient with a horizon reflection line stands in for an environment map
const paints = {}
function paintTex(col) {
  return (paints[col] ??= texture(16, 256, (d, w, h) => {
    const c = C(col), hi = '#' + c.clone().lerp(C('#ffffff'), 0.45).getHexString(), lo = '#' + c.clone().multiplyScalar(0.62).getHexString()
    const gr = d.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, hi); gr.addColorStop(0.42, '#' + c.getHexString()); gr.addColorStop(0.47, hi)
    gr.addColorStop(0.5, '#' + c.clone().multiplyScalar(0.8).getHexString()); gr.addColorStop(1, lo)
    d.fillStyle = gr; d.fillRect(0, 0, w, h)
  }))
}
export function car60(p, col = '#b8cfc4') {
  const g = group(p)
  const paint = new T.MeshStandardMaterial({ color: '#ffffff', map: paintTex(col), roughness: 0.3, metalness: 0.1 })
  const lower = box(g, paint, 0, 0.55, 0, 4.1, 0.55, 1.5)
  outline(lower, 0.012)
  const cab = box(g, paint, -0.2, 1.05, 0, 2.1, 0.5, 1.36)
  outline(cab, 0.015)
  const glass = new T.MeshStandardMaterial({ color: '#2c3848', roughness: 0.1, metalness: 0.3, emissive: '#4a6078', emissiveIntensity: 0.35 })
  box(g, glass, -0.2, 1.06, 0, 2.0, 0.42, 1.38)
  box(g, glass, -0.2, 1.06, 0, 2.12, 0.42, 1.2)
  const chrome = new T.MeshStandardMaterial({ color: '#e6e8ee', roughness: 0.15, metalness: 0.8 })
  box(g, chrome, 2.08, 0.38, 0, 0.1, 0.12, 1.56)
  box(g, chrome, -2.08, 0.38, 0, 0.1, 0.12, 1.56)
  const lamp = mat('#fffbe0', { emissive: '#fff4c0', emissiveIntensity: 0.8 })
  for (const s of [-1, 1]) ball(g, lamp, 2.06, 0.62, s * 0.55, 0.03, 0.09, 0.09)
  // period detail: grille, side chrome strip, door seams and handles, window pillars, plain plates, tail lamps
  const seam = mat('#1e1c22')
  box(g, new T.MeshStandardMaterial({ color: '#2a2c32', metalness: 0.6, roughness: 0.3 }), 2.06, 0.55, 0, 0.02, 0.18, 0.78)
  for (let i = 0; i < 5; i++) box(g, chrome, 2.075, 0.48 + i * 0.035, 0, 0.01, 0.012, 0.78)
  for (const sd of [-1, 1]) {
    box(g, chrome, 0, 0.7, sd * 0.756, 4.0, 0.03, 0.006)
    for (const dx of [-1.05, 0.25]) box(g, seam, dx, 0.82, sd * 0.757, 0.012, 1.0, 0.004)
    for (const dx of [-0.85, 0.45]) box(g, chrome, dx, 0.74, sd * 0.762, 0.12, 0.025, 0.012)
    box(g, paint, -0.4, 1.06, sd * 0.692, 0.06, 0.42, 0.012)
    box(g, mat('#c0262a', { emissive: '#ff3030', emissiveIntensity: 0.4 }), -2.06, 0.64, sd * 0.58, 0.02, 0.1, 0.16)
  }
  for (const sx of [-1, 1]) {
    box(g, '#f2efe6', sx * 2.12, 0.42, 0, 0.012, 0.11, 0.3)
    box(g, '#3a3f48', sx * 2.125, 0.42, 0, 0.004, 0.07, 0.24)
  }
  box(g, '#121116', 0, 0.2, 0, 3.6, 0.16, 1.3)
  const wheels = []
  for (const a of [-1.35, 1.35]) for (const s of [-1, 1]) {
    const wh = cyl(g, '#1c1a20', a, 0.3, s * 0.72, 0.3, 0.2, 'z', 32)
    cyl(g, chrome, a, 0.3, s * 0.83, 0.14, 0.02, 'z', 24)
    wheels.push(wh)
  }
  return { g, wheels, spin(d) { for (const w of wheels) w.rotation.y = d / 0.3 } }
}

// ---------- 1970 platform (Abikochō, Osaka; shown in a sepia archival grade) ----------
export function platform70() {
  day(0.003)
  const root = group()
  const solid = group(root)
  tslab(solid, pmat('dirty_concrete', { tint: '#9d9588' }), 0, -0.05, 3.5, 160, 0.1, 7, 2)
  tslab(solid, pmat('concrete_floor', { tint: '#b9b2a4' }), 0, -0.05 + 0.002, 0.15, 160, 0.1, 0.3, 1)
  tslab(solid, pmat('dirty_concrete', { tint: '#8f897d' }), 0, -0.6, -0.12, 160, 1.1, 0.24, 1)
  // track
  tslab(solid, pmat('rocky_gravel', { tint: '#9a948a' }), 0, -1.32, -1.75, 800, 0.2, 3.5, 1.2)
  const n = 400
  const sl = new T.InstancedMesh(metricBox(0.24, 0.14, 2.1, 1), pmat('japanese_cedar_planks', { tint: '#6a5848' }), n)
  for (let i = 0; i < n; i++) sl.setMatrixAt(i, new T.Matrix4().setPosition(-120 + i * 0.6, -1.2, -1.75))
  root.add(sl)
  for (const dz of [-0.5335, 0.5335]) for (let x0 = -400; x0 < 400; x0 += 25) box(solid, '#7a746e', x0 + 12.5, -1.13, -1.75 + dz, 25, 0.14, 0.07)
  // wooden canopy on posts, benches and a station name board in Japanese (the real station name)
  const wood = pmat('japanese_cedar_planks', { tint: '#8a6a4e' })
  tbox(solid, roofM(), 0, 3.7, 3.5, 60, 0.12, 6, 1)
  for (let x = -28; x <= 28; x += 7) tbox(solid, wood, x, 1.85, 4.2, 0.16, 3.7, 0.16, 1)
  for (const x of [-12, 9]) {
    tbox(solid, wood, x, 0.45, 5.6, 1.8, 0.06, 0.45, 1)
    tbox(solid, wood, x, 0.7, 5.85, 1.8, 0.45, 0.04, 1)
  }
  const board = group(solid, 4, 0, 6.3)
  tbox(board, wood, -0.9, 1.0, 0, 0.1, 2.0, 0.1, 1)
  tbox(board, wood, 0.9, 1.0, 0, 0.1, 2.0, 0.1, 1)
  plate(board, basic('#ffffff', signTex('abiko', 512, 192, (d, W, H) => {
    d.fillStyle = '#f6f2e6'
    d.fillRect(0, 0, W, H)
    d.fillStyle = '#1a1a1a'
    d.textAlign = 'center'
    d.font = '900 70px "WenQuanYi Zen Hei", sans-serif'
    d.fillText('あびこちょう', W / 2, 92)
    d.font = '700 30px "Nunito Sans", sans-serif'
    d.fillText('ABIKOCHŌ', W / 2, 150)
    d.fillRect(20, 168, W - 40, 6)
  })), 0, 1.6, -0.06, 1.9, 0.72)
  board.rotation.y = PI
  // ground all round, so the town stands on something and no view finds the sky under it (G3-01, G3-02):
  // a retaining wall and yard beyond the track, the street behind, and ground past the platform ends
  const yard = pmat('dirt', { tint: '#a99c86' })
  tslab(solid, pmat('dirty_concrete', { tint: '#8f897d' }), 0, -0.71, -3.62, 800, 1.42, 0.24, 1)
  tslab(solid, yard, 0, -0.05, -3.74 - 200, 800, 0.1, 400, 2)
  tslab(solid, pmat('worn_asphalt', { tint: '#a7a49c' }), 0, -0.05, 7 + 200, 800, 0.1, 400, 3)
  for (const sx of [-1, 1]) {
    tslab(solid, yard, sx * (80 + 160), -0.05, 3.5, 320, 0.1, 7, 2)
    tslab(solid, pmat('dirty_concrete', { tint: '#8f897d' }), sx * (80 + 160), -0.6, -0.12, 320, 1.1, 0.24, 1)
  }
  // houses across both ends of the line close the view down the platform
  for (const sx of [-1, 1]) for (const zc of [-14, -7, 3.5, 10.5, 17.5]) {
    const h = shophouse(root, sx * (98 + rand(zc + 40) * 4), zc, 7, 6, 6 + rand(zc) * 2, zc + 120 + sx, 1)
    h.rotation.y = sx * PI / 2
  }
  // low-rise town beyond the tracks and behind the platform
  for (let i = -24; i < 24; i++) {
    shophouse(root, i * 9, -9, 7, 6, 6 + rand(i) * 2, i + 50, 1)
    shophouse(root, i * 9 + 4, 15, 7, 6, 6 + rand(i + 3) * 2, i + 80, -1)
  }
  cityRing(root, 0, 0, 120, 220, 40, 9, 8, 22)
  batch(solid)
  return { root, solid }
}

// ---------- the birthplace stone (2010; reconstruction from sources, not a survey) ----------
export function monument(p, x, z, ry = 0) {
  const g = group(p, x, 0, z)
  g.rotation.y = ry
  const base = tbox(g, pmat('granite_tile', { tint: '#8a8a8e' }), 0, 0.15, 0, 1.5, 0.3, 0.9, 0.6)
  const stone = tbox(g, pmat('granite_tile', { tint: '#5a5c64', rough: 0.4 }), 0, 0.95, 0, 1.15, 1.3, 0.32, 0.6)
  outline(stone, 0.01)
  // polished granite face with incised lettering: a photo of granite, darkened, then each line
  // cut in with a shadow above and a light edge below (G4-17)
  plate(g, basic('#ffffff', signTex('stone', 512, 576, (d, W, H) => {
    const ph = photos.granite_tile_diff
    if (ph) for (let y = 0; y < H; y += 256) for (let x = 0; x < W; x += 256) d.drawImage(ph, 0, 0, ph.width / 2, ph.height / 2, x, y, 256, 256)
    d.globalCompositeOperation = 'multiply'
    d.fillStyle = '#5b5e68'
    d.fillRect(0, 0, W, H)
    d.globalCompositeOperation = 'source-over'
    const gl = d.createLinearGradient(0, 0, W, H)
    gl.addColorStop(0, '#ffffff22'); gl.addColorStop(0.45, '#ffffff00'); gl.addColorStop(1, '#00000033')
    d.fillStyle = gl
    d.fillRect(0, 0, W, H)
    d.textAlign = 'center'
    const cut = (t, y, font) => {
      d.font = font
      d.fillStyle = '#16171c'; d.fillText(t, W / 2 - 1, y - 2)
      d.fillStyle = '#c9c4b8'; d.fillText(t, W / 2 + 1, y + 2)
      d.fillStyle = '#ece6d6'; d.fillText(t, W / 2, y)
    }
    cut('点字ブロック', 150, '900 66px "WenQuanYi Zen Hei", sans-serif')
    cut('発祥の地', 236, '900 66px "WenQuanYi Zen Hei", sans-serif')
    cut('ここから世界へ', 380, '700 36px "WenQuanYi Zen Hei", sans-serif')
    cut('ここから未来へ', 432, '700 36px "WenQuanYi Zen Hei", sans-serif')
  }), { transparent: false }), 0, 0.95, 0.165, 1.05, 1.18)
  // an early grey block set into the ground in front (described as original by one source)
  tiles(g, [{ x: 0, z: 0.75, kind: 'grey49' }], { top: 0.006 })
  return { g, face: V(0, 0.95, 0.17) }
}
