// Sets, props and helpers for "The Yellow Bumps Under Your Feet".
// Surfaces use CC0 photo textures (photo.js) at true scale. Tactile blocks follow the
// verified dimensions in story/research.md (F12–F14, F30–F32, F35).
import {
  T, I, scene, cam, F, t, PI, TAU, V, C, sin, cos, abs, min, max, floor,
  world, group, box, cyl, ball, plate, mesh, mat, basic, texture, cached, halo, shadow, batch, rand, clamp, s, mix, fx, screen, keep,
} from './world.js'
import { pmat, tbox, tslab, tplane, building, cityRing, mountains, tex, metricBox } from './photo.js'

export const K = '#20192a'
export const soft = (col, k = 0.45) => '#' + C(col).lerp(C('#ffffff'), k).getHexString()
export const YELLOW = '#ffd22e', RED = '#d8262d', CREAM = '#fff6e4'
// the 1967 blocks were plain grey concrete: a cool grey so warm light and grading keep it grey
export const GREY = '#d2d6dc', GREY_DOME = '#dfe3e8'
export const FONT = '"Nunito Sans", "WenQuanYi Zen Hei", sans-serif'
export const JFONT = '"WenQuanYi Zen Hei", "Noto Sans CJK JP", sans-serif'

// ---------- lighting ----------
// Morning daylight: warm low sun, cool sky fill, light haze.
export function day(fog = 0.0035, warm = 1) {
  world(false, fog)
  scene.fog.color = C('#b9cde3')
  scene.background = C('#8fb3dc')
  scene.children.forEach((o) => {
    if (o.isHemisphereLight) { o.intensity = 1.5; o.color = C('#eef5ff'); o.groundColor = C('#b8a690') }
    if (o.isDirectionalLight && o.intensity > 2) { o.color = C(warm ? '#ffe2b8' : '#fff4e6'); o.intensity = 2.4; o.position.set(40, 30, 35) }
  })
}
export function room(fog = 0.0) {
  world(true, 0.0001)
  scene.fog = null
  scene.getObjectByName('sky').visible = false
  scene.background = C('#2a1d2b')
  scene.children.forEach((o) => {
    if (o.isHemisphereLight) { o.intensity = 2.1; o.color = C('#fff4e6'); o.groundColor = C('#d2bca4') }
  })
  const warm = new T.PointLight('#ffd7a0', 22, 20, 1.4)
  warm.position.set(-2, 3.2, 3)
  scene.add(warm)
  return warm
}

// ---------- tactile blocks ----------
// Tile kinds, in metres. Local x runs along the strip, local z across it.
//  dot5   modern JIS dot block: 300 mm, 5 × 5 truncated domes (12 mm top, 22 mm base, 5 mm high, 60 mm pitch)
//  line4  modern JIS line block: 300 mm, 4 bars (17 mm top, 27 mm base, 5 mm high, 270 mm long, 75 mm pitch) along local z
//  edge   platform-edge inner-line block: 300 × 400 mm, 5 × 5 dots on the track side (-z) and ONE bar
//         on the platform side (+z), its centre 90 mm from the nearest row of dots
//  grey49 1967 block: grey concrete, 300 mm, 7 × 7 hemispherical domes
//  y36    c.1970 block: yellow, 300 mm, 6 × 6 domes 35 mm across, 5 mm high
export const TILE = {
  dot5: { w: 0.3, d: 0.3 },
  line4: { w: 0.3, d: 0.3 },
  edge: { w: 0.3, d: 0.4 },
  grey49: { w: 0.3, d: 0.3 },
  y36: { w: 0.3, d: 0.3 },
}
export function features(kind) {
  const out = [] // [x, z, type, len?]
  if (kind === 'dot5') for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) out.push([-0.12 + i * 0.06, -0.12 + j * 0.06, 'dot'])
  if (kind === 'edge') {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) out.push([-0.12 + i * 0.06, -0.17 + j * 0.06, 'dot'])
    out.push([0, 0.07 + 0.09, 'barx'])
  }
  if (kind === 'line4') for (let i = 0; i < 4; i++) out.push([-0.1125 + i * 0.075, 0, 'barz'])
  if (kind === 'grey49') for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) out.push([-0.12 + i * 0.04, -0.12 + j * 0.04, 'dome49'])
  if (kind === 'y36') for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) out.push([-0.125 + i * 0.05, -0.125 + j * 0.05, 'dome36'])
  return out
}
const geo = {}
const G = (k, f) => geo[k] ?? (geo[k] = keep(f()))
function featureGeo(type) {
  if (type === 'dot') return G('dot', () => new T.CylinderGeometry(0.006, 0.011, 0.005, 10).translate(0, 0.0025, 0))
  if (type === 'barx') return G('barx', () => trapBar(0.27, 0.017, 0.027, 0.005, 'x'))
  if (type === 'barz') return G('barz', () => trapBar(0.27, 0.017, 0.027, 0.005, 'z'))
  if (type === 'dome49') return G('dome49', () => new T.SphereGeometry(0.0125, 12, 6, 0, TAU, 0, PI / 2).scale(1, 0.55, 1))
  if (type === 'dome36') return G('dome36', () => new T.SphereGeometry(0.0175, 12, 6, 0, TAU, 0, PI / 2).scale(1, 0.29, 1))
}
// A bar with sloped sides: top narrower than base, as in JIS T 9251.
function trapBar(len, top, base, h, axis) {
  const sh = new T.Shape()
  sh.moveTo(-base / 2, 0)
  sh.lineTo(base / 2, 0)
  sh.lineTo(top / 2, h)
  sh.lineTo(-top / 2, h)
  sh.closePath()
  const g = new T.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false })
  g.translate(0, 0, -len / 2)
  if (axis === 'x') g.rotateY(PI / 2)
  return g
}
const tileMats = {}
export function tileMat(kind, tint) {
  const col = tint ?? (kind === 'grey49' ? GREY : YELLOW)
  const k = kind + col
  return (tileMats[k] ??= keep(
    kind === 'grey49'
      ? pmat('dirty_concrete', { tint: col, rough: 1 })
      : (() => {
          const m = pmat('concrete_floor', { tint: col, rough: 0.8, bump: 0.6 }).clone()
          m.emissive = C(col)
          m.emissiveIntensity = 0.22
          return m
        })(),
  ))
}
const featMats = {}
export function featureMat(col) {
  // grey domes take the neutral concrete; yellow ones the warm one
  const grey = col === GREY_DOME
  return (featMats[col] ??= keep(new T.MeshStandardMaterial({ color: col, roughness: 0.72, map: tex(grey ? 'dirty_concrete' : 'concrete_floor'), normalMap: null, emissive: col, emissiveIntensity: grey ? 0.08 : 0.18 })))
}
// Lay tiles: list of {x, z, kind, rot}. Raised features are real geometry inside `near`
// (an [x0, x1, z0, z1] box) and are skipped elsewhere, where they are below a pixel.
// Returns handles so shots can light individual features.
export function tiles(p, list, o = {}) {
  const g = group(p)
  const top = o.top ?? 0.006,
    near = o.near ?? [-1e9, 1e9, -1e9, 1e9]
  const byKind = {}
  for (const tl of list) (byKind[tl.kind + '|' + (tl.tint ?? '')] ??= []).push(tl)
  const handles = { group: g, feats: {} }
  for (const [key, arr] of Object.entries(byKind)) {
    const [kind, tintS] = key.split('|'),
      tint = tintS || undefined
    const { w, d } = TILE[kind]
    const slab = new T.InstancedMesh(metricBox(w - 0.004, 0.02, d - 0.004, 0.6), tileMat(kind, tint), arr.length)
    arr.forEach((tl, i) => {
      const m = new T.Matrix4().makeRotationY(tl.rot ?? 0).setPosition(tl.x, top - 0.01, tl.z)
      slab.setMatrixAt(i, m)
    })
    g.add(slab)
    // raised features
    const fl = features(kind)
    const types = {}
    for (const tl of arr) {
      if (tl.x < near[0] || tl.x > near[1] || tl.z < near[2] || tl.z > near[3]) continue
      const c = cos(tl.rot ?? 0), sn = sin(tl.rot ?? 0)
      for (const [fx0, fz0, type] of fl) {
        const x = tl.x + fx0 * c + fz0 * sn,
          z = tl.z - fx0 * sn + fz0 * c
        ;(types[type] ??= []).push([x, z, tl.rot ?? 0, tl])
      }
    }
    for (const [type, pts] of Object.entries(types)) {
      const im = new T.InstancedMesh(featureGeo(type), featureMat(tint ?? (kind === 'grey49' ? GREY_DOME : YELLOW)), pts.length)
      pts.forEach(([x, z, r], i) => im.setMatrixAt(i, new T.Matrix4().makeRotationY(r).setPosition(x, top, z)))
      im.instanceColor = null
      g.add(im)
      handles.feats[kind + ':' + type] = { mesh: im, pts }
    }
  }
  return handles
}
// Glow overlay for chosen features (lit = 0..1): a second instanced copy, emissive, slightly larger.
export function glowFeatures(p, handle, filter, col = '#fff3a0') {
  const out = []
  const m = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: 0.5, transparent: true, opacity: 0 })
  for (const [key, { mesh: im, pts }] of Object.entries(handle.feats)) {
    const sel = pts.filter((q) => filter(key, q))
    if (!sel.length) continue
    const g2 = new T.InstancedMesh(im.geometry, m, sel.length)
    // widen the glow but never lengthen a bar: a 12% longer bar stuck out past the block edge (G1-16)
    const sc = key.endsWith('barz') ? V(1.12, 1.25, 1) : key.endsWith('barx') ? V(1, 1.25, 1.12) : V(1.12, 1.25, 1.12)
    sel.forEach(([x, z, r], i) => g2.setMatrixAt(i, new T.Matrix4().makeRotationY(r).scale(sc).setPosition(x, 0.0062, z)))
    p.add(g2)
    out.push(g2)
  }
  return (k) => {
    m.opacity = clamp(k)
    m.emissiveIntensity = 1.6 * clamp(k)
    out.forEach((o) => (o.visible = k > 0.001))
  }
}

// ---------- shared 3D helpers ----------
export function outline(o, w = 0.035) {
  const hull = new T.Mesh(o.geometry, basic(K, null, { side: T.BackSide }))
  hull.scale.setScalar(1 + w)
  o.add(hull)
  return hull
}
export const g2d = (x, y, z, r, name) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
}
const signTexs = {}
// Simple sign face drawn on a canvas (text or pictogram callback).
export function signTex(key, w, h, draw) {
  return (signTexs[key] ??= keep(texture(w, h, draw)))
}

// ---------- modern station platform ----------
// Island platform, top at y = 0, edge A at z = 0 (track A beyond, z < 0), edge B at z = 9.
// The dot strip with its inner-line bar runs 0.85–1.25 m from each edge.
export const PLAT = { W: 9, stripA: 1.05, stripB: 9 - 1.05, trackA: -1.75, trackB: 10.75, len: 150 }
export function platform(o = {}) {
  const root = group()
  const solid = group(root)
  const W = PLAT.W, L = PLAT.len
  // floor and coping
  tslab(solid, pmat('large_grey_tiles', { tint: o.floorTint ?? '#d7d2c8', rough: 0.85, bump: 0.5 }), 0, -0.05, W / 2, L, 0.1, W - 0.6, 1.2)
  for (const ze of [0.15, W - 0.15]) tslab(solid, pmat('concrete_floor', { tint: '#c9c6be' }), 0, -0.05 + 0.002, ze, L, 0.1, 0.3, 1)
  // platform faces down to the track bed, with a dark refuge recess
  for (const [ze, sgn] of [[0, -1], [W, 1]]) {
    tslab(solid, pmat('dirty_concrete', { tint: '#9a978f' }), 0, -0.3, ze - sgn * 0.12, L, 0.5, 0.24, 1)
    box(solid, '#2a2830', 0, -0.85, ze - sgn * 0.6, L, 0.7, 0.2)
  }
  // tactile strips along both edges, with raised features only near the action
  const list = []
  for (let x = -L / 2 + 0.15; x < L / 2; x += 0.3) {
    list.push({ x, z: PLAT.stripA, kind: 'edge' })
    list.push({ x, z: PLAT.stripB, kind: 'edge', rot: PI })
  }
  // a line path from the stairs to a boarding point, ending in a dot block before the strip
  const path = o.path ?? { x0: 16, x1: 1.5, z: 3.0 }
  for (let x = path.x0; x > path.x1 + 0.15; x -= 0.3) list.push({ x, z: path.z, kind: 'line4', rot: PI / 2 })
  list.push({ x: path.x1, z: path.z, kind: 'dot5' })
  for (let z = path.z - 0.3; z > PLAT.stripA + 0.35; z -= 0.3) list.push({ x: path.x1, z, kind: 'line4' })
  const tl = tiles(root, list, { near: o.near ?? [-12, 18, -1, 4] })
  // tracks
  for (const tz of [PLAT.trackA, PLAT.trackB]) track(solid, tz, L + 500)
  // far platform beyond track A, so a view across the tracks finds another platform, not a void
  tslab(solid, pmat('large_grey_tiles', { tint: '#cfcac0' }), 0, -0.05, PLAT.trackA - 1.75 - 4, L, 0.1, 8, 1.2)
  tslab(solid, pmat('dirty_concrete', { tint: '#9a978f' }), 0, -0.6, PLAT.trackA - 1.75 - 0.15, L, 1.1, 0.3, 1)
  tiles(root, Array.from({ length: floor(L / 0.3) }, (_, i) => ({ x: -L / 2 + 0.15 + i * 0.3, z: PLAT.trackA - 1.75 - 0.95, kind: 'edge', rot: PI })), { near: [0, 0, 0, 0] })
  // canopies
  canopy(root, W / 2, W + 1.2, L)
  canopy(root, PLAT.trackA - 1.75 - 4, 9, L)
  // furniture: benches, a vending machine, pillars with posters
  for (let x = -40; x <= 40; x += 10) {
    const col = cyl(solid, pmat('white_plaster_02', { tint: '#e8e6e0' }), x, 1.9, W / 2, 0.22, 3.8)
    if (x % 20 === 0) {
      for (let k = 0; k < 4; k++) tbox(solid, pmat('fine_grained_wood', { tint: '#b98a5e' }), x + 3, 0.46, W / 2 + 1.12 + k * 0.12, 1.8, 0.035, 0.1, 1)
      const steel = new T.MeshStandardMaterial({ color: '#4a515c', metalness: 0.5, roughness: 0.4 })
      for (const dx of [-0.75, 0.75]) {
        box(solid, steel, x + 3 + dx, 0.22, W / 2 + 1.3, 0.05, 0.44, 0.05)
        box(solid, steel, x + 3 + dx, 0.43, W / 2 + 1.3, 0.05, 0.04, 0.48)
      }
    }
  }
  for (const x of [-25, 13, 35]) {
    const vm = box(solid, '#e9eef2', x, 0.92, W / 2 + 0.9, 1.0, 1.84, 0.75)
    plate(solid, basic('#ffffff', signTex('vend', 256, 512, (d, w, h) => {
      d.fillStyle = '#20355e'; d.fillRect(0, 0, w, h)
      for (let r = 0; r < 4; r++) for (let c2 = 0; c2 < 6; c2++) {
        d.fillStyle = ['#e44', '#fc3', '#3a9', '#39f', '#f80', '#eee'][(r * 5 + c2) % 6]
        d.fillRect(20 + c2 * 38, 30 + r * 70, 24, 46)
      }
      d.fillStyle = '#cfe6ff'; d.fillRect(20, 330, 216, 120)
    })), x, 1.1, W / 2 + 0.9 - 0.38, 0.9, 1.4)
  }
  // overhead signs: blank departure boards and pictogram signs, no real names
  for (let x = -30; x <= 30; x += 15) {
    const sg = box(solid, '#2b2f3a', x, 3.0, W / 2, 1.8, 0.42, 0.08)
    plate(solid, basic('#ffffff', signTex('board', 256, 64, (d, w, h) => {
      d.fillStyle = '#121520'; d.fillRect(0, 0, w, h)
      d.fillStyle = '#ffb02e'; for (let i = 0; i < 9; i++) d.fillRect(14 + i * 26, 18, 16, 10)
      d.fillStyle = '#7fe08a'; for (let i = 0; i < 6; i++) d.fillRect(14 + i * 26, 38, 16, 10)
    })), x, 3.0, W / 2 - 0.045, 1.7, 0.36)
  }
  // the city around the station
  for (let i = 0; i < 24; i++) {
    const x = -110 + i * 10 + rand(i) * 3
    building(root, x, -25 - rand(i + 3) * 3, 9, 12, 14 + rand(i * 5) * 30, i % 5, i, 0.12)
    building(root, x + 4, 32 + rand(i + 7) * 3, 9, 12, 14 + rand(i * 7) * 34, (i + 2) % 5, i + 40, 0.12)
  }
  for (const xe of [-120, 120]) for (let j = 0; j < 6; j++) building(root, xe + (rand(j) - 0.5) * 10, -20 + j * 12, 12, 10, 18 + rand(j * 3) * 30, j % 5, j + 70, 0.12)
  // the town at the platform ends, so the view down the platform closes on buildings, not sky
  for (const xe of [-96, 96]) for (let j = 0; j < 7; j++) building(root, xe + (rand(j + 9) - 0.5) * 6, -24 + j * 10, 9, 9, 14 + rand(j * 5 + 2) * 26, (j + 2) % 5, j + 90, 0.12)
  cityRing(root, 0, 4, 170, 320, 60, 5, 20, 80)
  // ground: the station sits in a paved town. Strips leave the two track cuttings open, and retaining
  // walls line the cuttings beyond the platform ends, so no view under the sets finds the sky dome.
  const lot = pmat('asphalt_02', { tint: '#9b9ca2', rough: 0.95 })
  const cutA0 = PLAT.trackA - 1.75, cutA1 = PLAT.trackA + 1.75, cutB0 = PLAT.trackB - 1.75, cutB1 = PLAT.trackB + 1.75
  tslab(solid, lot, 0, -0.07, (cutA0 - 600) / 2, 1400, 0.1, 600 + cutA0, 3)
  tslab(solid, lot, 0, -0.07, (cutB1 + 600) / 2, 1400, 0.1, 600 - cutB1, 3)
  for (const sx of [-1, 1]) {
    tslab(solid, lot, sx * (L / 2 + 325), -0.07, (cutA1 + cutB0) / 2, 650, 0.1, cutB0 - cutA1, 3)
    for (const zw of [cutA0, cutA1, cutB0, cutB1]) tslab(solid, pmat('dirty_concrete', { tint: '#9a978f' }), sx * (L / 2 + 325), -0.72, zw, 650, 1.3, 0.2, 1)
  }
  // boundary walls along the outer side of each cutting; a paved street runs between them and the town
  for (const zw of [cutA0 - 8.2, cutB1 + 0.3]) tslab(solid, pmat('grey_plaster', { tint: '#c4c0b8' }), 0, 0.6, zw, L + 400, 1.3, 0.25, 1)
  batch(solid)
  return { root, solid, tiles: tl, path }
}
function track(p, z, L) {
  const ballast = pmat('rocky_gravel', { tint: '#a39e96', bump: 1 })
  tslab(p, ballast, 0, -1.32, z, L, 0.2, 3.5, 1.2)
  const sleeper = pmat('concrete_floor', { tint: '#b7b4ac' })
  const n = floor(L / 0.6)
  const sl = new T.InstancedMesh(metricBox(0.22, 0.16, 2.0, 1), sleeper, n)
  for (let i = 0; i < n; i++) sl.setMatrixAt(i, new T.Matrix4().setPosition(-L / 2 + i * 0.6, -1.2, z))
  p.add(sl)
  const rail = new T.MeshStandardMaterial({ color: '#8a8580', metalness: 0.6, roughness: 0.38, map: tex('rusty_metal_02') })
  // rails in 25 m lengths: one 650 m box got wrong depth in the software renderer and its
  // pale head showed through the platform as a thin line across the strip (G1-20)
  for (const dz of [-0.5335, 0.5335])
    for (let x0 = -L / 2; x0 < L / 2; x0 += 25) {
      box(p, rail, x0 + 12.5, -1.13, z + dz, 25, 0.14, 0.07)
      box(p, '#d9d6d0', x0 + 12.5, -1.062, z + dz, 25, 0.012, 0.06)
    }
}
function canopy(p, zc, w, L) {
  tslab(p, pmat('corrugated_iron', { tint: '#c8ccd2', rough: 0.6 }), 0, 4.25, zc, L, 0.12, w, 1)
  const um = pmat('white_plaster_02', { tint: '#f2f1ec', bump: 0.2 }).clone()
  um.emissive = C('#e8e4da')
  um.emissiveIntensity = 0.55
  tslab(p, um, 0, 4.1, zc, L, 0.06, w, 1.5)
  const fascia = box(p, '#5b6472', 0, 4.15, zc - w / 2, L, 0.4, 0.06)
  box(p, '#5b6472', 0, 4.15, zc + w / 2, L, 0.4, 0.06)
  const lamp = mat('#fffaf0', { emissive: '#fff4dc', emissiveIntensity: 1 })
  for (const dz of [-w / 4, w / 4]) for (let x = -L / 2 + 2; x < L / 2; x += 4) box(p, lamp, x, 4.06, zc + dz, 1.2, 0.04, 0.12)
}

// ---------- commuter train ----------
// Six 20 m cars on a track centred at z. Doors face +z. x is the front end.
export function train(p, z = PLAT.trackA, cars = 6) {
  const g = group(p, 0, 0, z)
  // beaded stainless sides from a photo of corrugated sheet (a flat grey box read as untextured, G1-18)
  const body = pmat('corrugated_iron', { tint: '#e4e8ee', rough: 0.42, bump: 0.5 }).clone()
  body.metalness = 0.3
  const doorsL = [], doorsR = []
  const glass = new T.MeshStandardMaterial({ color: '#2a3442', metalness: 0.2, roughness: 0.12, emissive: '#283244', emissiveIntensity: 0.5 })
  const stripe = basic('#2f7fd0')
  for (let c = 0; c < cars; c++) {
    const cx = -10 - c * 20.4
    const car = group(g, cx, 0, 0)
    const shell = tbox(car, body, 0, 0.85, 0, 20, 3.5, 2.95, 1.4)
    box(car, '#3b3f47', 0, -0.75, 0, 18, 0.5, 2.4)
    box(car, stripe, 0, 1.92, 1.476, 20, 0.16, 0.01)
    box(car, stripe, 0, 1.92, -1.476, 20, 0.16, 0.01)
    box(car, '#b9bec6', 0, 2.65, 0, 19.6, 0.12, 2.7)
    for (const dxc of [-7.65, -2.55, 2.55, 7.65]) {
      // dark door opening behind the leaves (revealed as they slide)
      box(car, mat('#3a3330', { emissive: '#ffe6bf', emissiveIntensity: 0.55 }), dxc, 0.95, 1.43, 1.3, 1.85, 0.06)
      const l = tbox(car, body, dxc - 0.33, 0.95, 1.49, 0.64, 1.85, 0.03, 1.4)
      const r = tbox(car, body, dxc + 0.33, 0.95, 1.49, 0.64, 1.85, 0.03, 1.4)
      box(car, '#4a4e56', dxc, 0.95, 1.512, 0.012, 1.85, 0.004)
      const wl = box(car, glass, dxc - 0.33, 1.3, 1.508, 0.36, 0.8, 0.01)
      const wr = box(car, glass, dxc + 0.33, 1.3, 1.508, 0.36, 0.8, 0.01)
      doorsL.push({ l, r, wl, wr, x: cx + dxc, x0l: dxc - 0.33, x0r: dxc + 0.33 })
    }
    for (const dxc of [-5.1, 0, 5.1]) box(car, glass, dxc, 1.35, 1.478, 2.2, 0.85, 0.01)
    for (const dxc of [-9.1, 9.1]) box(car, glass, dxc, 1.35, 1.478, 0.6, 0.85, 0.01)
    if (c === 0) {
      box(car, '#2a2e36', 10.02, 1.2, 0, 0.06, 1.6, 2.6)
      // front mask: split windscreen, lit destination and route boards, stripe, coupler
      box(car, '#c9ced6', 10.06, 1.2, 0, 0.04, 1.6, 0.1)
      box(car, mat('#140f0a', { emissive: '#ff9b2e', emissiveIntensity: 1.1 }), 10.06, 2.25, 0.35, 0.02, 0.24, 1.3)
      box(car, mat('#0d1016', { emissive: '#e8f2ff', emissiveIntensity: 0.9 }), 10.06, 2.25, -0.85, 0.02, 0.24, 0.42)
      box(car, stripe, 10.04, 1.92, 0, 0.02, 0.16, 2.9)
      box(car, '#2b2f36', 10.25, -0.32, 0, 0.45, 0.28, 0.5)
      for (const zz of [-0.65, 0.65]) box(car, '#15171c', 10.07, 0.72, zz, 0.01, 0.5, 0.012)
      const hl = mat('#fffbe8', { emissive: '#fff6d0', emissiveIntensity: 1.4 })
      ball(car, hl, 10.05, 0.25, -0.95, 0.12, 0.12, 0.06)
      ball(car, hl, 10.05, 0.25, 0.95, 0.12, 0.12, 0.06)
      halo(car, 10.4, 0.25, 0.95, 1.3, '#fff2c8', 0.7)
      halo(car, 10.4, 0.25, -0.95, 1.3, '#fff2c8', 0.7)
    }
  }
  return {
    g,
    doors: doorsL,
    at(x) { g.position.x = x },
    open(k) {
      const u = clamp(k)
      for (const d of doorsL) {
        d.l.position.x = d.wl.position.x = d.x0l - 0.64 * u
        d.r.position.x = d.wr.position.x = d.x0r + 0.64 * u
      }
    },
  }
}
// Arrival profile: the front reaches `stop` at frame f1 after constant deceleration from speed v0 (m/s).
export function arrive(f0, f1, stop, v0 = 18) {
  const T0 = (f1 - f0) / 30
  return (f) => {
    const tt = clamp((f - f0) / (f1 - f0)) * T0
    // x(t) = stop - (v0 T - v0 t + v0 t^2 / (2T)) ... decelerating to 0 at T
    const remain = v0 * (T0 - tt) ** 2 / (2 * T0)
    return stop - remain - (f < f0 ? (v0 * (f0 - f)) / 30 : 0)
  }
}

// ---------- people ----------
export const CAST = {
  traveller: { off: true, hair: { color: '#17131c', part: 16 }, suit: ['#26365e', '#3c5290'], collar: true },
  miyake: { off: true, hair: { color: '#17131c', part: -18 }, suit: ['#6b4a33', '#906849'] },
  saburo: { off: true, hair: { color: '#1f1a22', part: 22 }, suit: ['#56677a', '#7a8ca3'], collar: false },
  iwahashi: { off: true, glasses: true, hair: { color: '#221c25', part: -8 }, suit: ['#2f5a4a', '#4b7d6a'] },
  walker60: { off: true, cap: 'old', hair: { color: '#2a2330' }, suit: ['#5c5450', '#7d736c'] },
  staff70: { off: true, hair: { color: '#1f1a22', long: true }, suit: ['#7a4a5a', '#9c6a7a'] },
  official70: { off: true, cap: 'chief', hair: { color: '#1f1a22' }, suit: ['#20304e', '#34497a'] },
  worker70: { off: true, cap: 'old', hair: { color: '#1f1a22' }, suit: ['#a8925e', '#c4ae78'], collar: true },
}
const LOOKS = [['#cc533d', '#e8735a'], ['#33796c', '#4fa392'], ['#d38138', '#f0a352'], ['#745088', '#9a74ad'], ['#29698c', '#4b8fb3'], ['#8a3f5c', '#b5607f'], ['#4a4f63', '#6a7090'], ['#9a8f7a', '#bdb29c']]
export const crowdLook = (j) => ({ off: true, hair: { color: ['#1b1722', '#3a2a20', '#5a3b2a', '#1b1722', '#9a9aa4', '#2a2023'][j % 6], long: j % 3 === 1 }, suit: LOOKS[j % LOOKS.length], j, collar: j % 2 === 0 })
// A white cane held in the right hand, its tip at (tx, ty) in actor ground units (ty = 0 on the floor).
export const caneOpt = (tx, ty = 0) => ({ cane: [tx, ty], right: [52, -14, 40, -46] })

// ---------- macro props ----------
// A white cane (about 1.2 m) whose tip is at the group origin, pointing up +y before rotation.
export function cane3D(p) {
  const g = group(p)
  const shaft = cyl(g, mat('#f7f7f2'), 0, 0.6, 0, 0.0095, 1.2, 'y', 12)
  outline(shaft, 0.25)
  cyl(g, '#2a2630', 0, 1.14, 0, 0.014, 0.2, 'y', 12)
  ball(g, '#3a3540', 0, 0.006, 0, 0.012, 0.012, 0.012, 10)
  return g
}
// A plain dark walking shoe, toe toward +x, sole at y = 0.
export function shoe3D(p, col = '#2b2f3c', leg = 0.9) {
  const g = group(p)
  // dark rubber sole no wider than the upper (a pale sole read as a plank, G2-17)
  const sole = box(g, '#3b3633', 0, 0.01, 0, 0.27, 0.02, 0.095)
  outline(sole, 0.03)
  const upper = ball(g, mat(col), -0.01, 0.045, 0, 0.14, 0.05, 0.052, 16)
  outline(upper, 0.04)
  const toe = ball(g, mat(col), 0.09, 0.03, 0, 0.06, 0.035, 0.05, 12)
  // an inked stick leg like the 2D rig's, rising out of frame
  const ankle = cyl(g, mat('#1d1a22'), -0.07, 0.05 + leg / 2, 0, 0.024, leg, 'y', 10)
  return g
}
