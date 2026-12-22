// Shared sets, props and 2D overlays for "Why Japan's Traffic Lights Are Blue".
import {
  T,
  I,
  scene,
  cam,
  group,
  box,
  cyl,
  ball,
  beam,
  plate,
  batch,
  mat,
  basic,
  steel,
  texture,
  cached,
  halo,
  shadow,
  rand,
  clamp,
  mix,
  s,
  F,
  PI,
  sin,
  cos,
  V,
  C,
} from './world.js'
import { japan, aspect, pins } from './japan.js'
import { photo, pbox, ground, city, grid } from './photo.js'

// r3 photographed facades. Daytime mid-rise Tokyo; at dusk, lit office windows.
export const DAY = ['Facade018A', 'Facade019A', 'Facade020A', 'Facade022A', 'Facade024A', 'Facade025A', 'Facade006', 'Facade001']
export const NIGHT = ['Facade017', 'Facade007', 'Facade009', 'Facade017', 'Facade019A', 'Facade007', 'Facade009', 'Facade020A']
export const GLOW = { Facade017: 0.9, Facade007: 1.1, Facade009: 1.1 }
const NIGHT_SWAP = { Facade018A: 'Facade017', Facade022A: 'Facade007', Facade024A: 'Facade009', Facade025A: 'Facade007', Facade006: 'Facade009', Facade001: 'Facade017' }
// Blocks around the crossing: clear of the two roads, their pavements and the camera positions.
function streetBlocks() {
  return grid({
    x0: -420, x1: 420, z0: -420, z1: 420, step: 26, street: 9,
    facades: DAY,
    keep: (x, z, w, l) =>
      Math.abs(z) - l / 2 < 19 || (z < 0 && Math.abs(x) - w / 2 < 9) || (z > 0 && z - l / 2 < 46 && Math.abs(x) - w / 2 < 16),
    h: (x, z, r) => {
      const d = Math.hypot(x, z)
      return 10 + r * 26 + (rand(x * 1.3 + z * 0.17) > 0.88 ? 30 + r * 90 * Math.min(1, d / 160) : 0)
    },
  })
}

// One go colour for every modern Japanese lamp in the film (bluish green), one for the 1930 lamp.
export const GO = '#14d8c0',
  GREEN = '#35e35c',
  DEEPBLUE = '#2f62ff',
  YELLOW = '#ffd000',
  RED = '#ff3b30'
export const JP = '"IPAGothic", "Nunito Sans", sans-serif'

export function project(p) {
  const q = (p.isVector3 ? p.clone() : V(...p)).project(cam)
  return [(q.x + 1) * 270, (1 - q.y) * 480, q.z]
}
export const guardAt = (name, p, r, margin = 12) => {
  const [x, y, z] = project(p)
  return { name, x, y, z, r, margin }
}
const ctx = () => document.querySelector('#movie').getContext('2d')

// ---------- Text textures ----------
export function card(w, h, draw) {
  return texture(w, h, (d) => {
    d.textAlign = 'center'
    d.textBaseline = 'middle'
    draw(d, w, h)
  })
}
function windows(d, w, h, base, lit) {
  d.fillStyle = base
  d.fillRect(0, 0, w, h)
  for (let y = 18; y < h - 40; y += 46)
    for (let x = 14; x < w - 20; x += 40) {
      const on = rand(x * 7.1 + y * 3.3) > 0.55
      d.fillStyle = lit && on ? '#ffd98a' : on ? '#cfe6f2' : '#4d5f73'
      d.fillRect(x, y, 26, 30)
      d.fillStyle = '#00000022'
      d.fillRect(x, y + 26, 26, 4)
    }
  d.fillStyle = '#00000018'
  d.fillRect(0, h - 46, w, 46)
}

// ---------- Modern Japanese horizontal signal: go, yellow, red from the left ----------
export function signal(parent, x, y, z, k = 1, face = 0) {
  const g = group(parent, x, y, z)
  g.rotation.y = face
  g.scale.setScalar(k)
  box(g, steel('#5d636c'), 0, 0, -0.08, 1.62, 0.56, 0.22)
  box(g, steel('#40454d'), 0, 0, -0.2, 1.5, 0.46, 0.06)
  const lamps = {}
  ;[
    ['go', -0.52, GO, '#1d3a38'],
    ['yellow', 0, YELLOW, '#3b3220'],
    ['red', 0.52, RED, '#3a1f1f'],
  ].forEach(([key, lx, on, off]) => {
    const m = mat(off, { emissive: new T.Color(on), emissiveIntensity: 0 })
    const lens = cyl(g, m, lx, 0, 0.04, 0.2, 0.05, 'z', 28)
    cyl(g, steel('#30343b'), lx, 0, 0.03, 0.235, 0.03, 'z', 28)
    const visor = cyl(g, steel('#4b5058'), lx, 0.12, 0.15, 0.24, 0.26, 'z', 20, 1)
    visor.scale.y = 0.26
    visor.scale.z = 0.07
    const glow = halo(g, lx, 0, 0.12, 0.95, on, 0, true)
    lamps[key] = { m, lens, glow, on, off, lx }
  })
  function set(state = {}, tint = {}) {
    for (const key of ['go', 'yellow', 'red']) {
      const L = lamps[key],
        v = clamp(state[key] ?? 0),
        col = tint[key] ?? L.on
      L.m.color.set(L.off).lerp(new T.Color(col), v * 0.85)
      L.m.emissive.set(col)
      L.m.emissiveIntensity = v * 1.35
      L.glow.material.color.set(col)
      L.glow.material.opacity = v * 0.82
    }
  }
  set({})
  g.lamp = (key) => lamps[key].lens.getWorldPosition(V())
  // A point just in front of the lens, along the signal's facing direction, for visibility tests.
  g.front = (key) => lamps[key].lens.localToWorld(V(0, 2.6, 0))
  g.set = set
  return g
}

// 1930: schematic American-style vertical three-lamp head on a centre pole (red top, green bottom).
export function signal1930(parent, x, z) {
  const g = group(parent, x, 0, z)
  const iron = steel('#2f3a2c')
  cyl(g, iron, 0, 1.6, 0, 0.11, 3.2)
  cyl(g, steel('#55603f'), 0, 0.08, 0, 0.42, 0.16)
  box(g, steel('#3c4a33'), 0, 3.75, 0, 0.62, 1.7, 0.56)
  cyl(g, iron, 0, 4.69, 0, 0.36, 0.14, 'y', 16, 1)
  const lamps = {}
  ;[
    ['red', 4.28, '#ff4a2c', '#3c1b16'],
    ['yellow', 3.75, '#ffc23a', '#3d3118'],
    ['go', 3.22, GREEN, '#1c3a20'],
  ].forEach(([key, ly, on, off]) => {
    const m = mat(off, { emissive: new T.Color(on), emissiveIntensity: 0 })
    const lens = cyl(g, m, 0, ly, 0.29, 0.19, 0.05, 'z', 24)
    const visor = cyl(g, iron, 0, ly + 0.1, 0.38, 0.22, 0.2, 'z', 16)
    visor.scale.y = 0.22
    visor.scale.z = 0.05
    const glow = halo(g, 0, ly, 0.38, 0.9, on, 0, true)
    lamps[key] = { m, lens, glow, on, off }
  })
  g.set = (state = {}) => {
    for (const key in lamps) {
      const L = lamps[key],
        v = clamp(state[key] ?? 0)
      L.m.color.set(L.off).lerp(new T.Color(L.on), v * 0.85)
      L.m.emissiveIntensity = v * 1.3
      L.glow.material.opacity = v * 0.8
    }
  }
  g.lamp = (key) => lamps[key].lens.getWorldPosition(V())
  g.set({})
  return g
}

// ---------- Modern Tokyo crossing: road along x, crosswalk along z, waiting pair on the near kerb ----------
export function street(dusk = false, extra = false) {
  const set = group(),
    road = group(set)
  // r3: asphalt everywhere under the city, so the road never ends in a wedge; it fades into the haze.
  ground(scene, 'asphalt_02', -0.02, { tint: '#d8d8dc' })
  pbox(road, 'asphalt_02', 0, -0.05, 0, 2400, 0.1, 7.2, { tint: '#c9c9cf' })
  for (let i = 0; i < 8; i++) box(road, '#f4f1ea', 0, 0.005, -3.15 + i * 0.9, 3.2, 0.02, 0.48)
  for (let i = -60; i < 60; i++) if (Math.abs(i) > 2) box(road, '#e8e2cf', i * 2.6, 0.004, 0, 1.3, 0.02, 0.12)
  for (let i = 2; i < 120; i++) box(road, '#e8e2cf', 0, 0.004, -6 - i * 2.6, 0.12, 0.02, 1.3)
  pbox(set, 'concrete_pavement', 0, 0.08, 6, 2400, 0.16, 5.6)
  for (const k of [-1, 1]) {
    pbox(set, 'concrete_pavement', k * 603.6, 0.08, -6.5, 1200, 0.16, 6.6)
    pbox(set, 'concrete_pavement', k * 6.1, 0.08, -606.5, 5, 0.16, 1200)
  }
  pbox(set, 'brushed_concrete', 0, 0.12, 3.25, 2400, 0.24, 0.18)
  for (let i = 0; i < 6; i++) box(set, '#e8c74a', -2.4 + i * 0.32, 0.165, 4.0, 0.26, 0.01, 0.26)
  // Building rows: behind the far kerb, and a near row framing the left, now photographed facades.
  const front = dusk ? NIGHT : DAY
  for (let i = -12; i <= 12; i++) {
    if (i === 0) continue
    const h = 9 + rand(i * 13.7) * 22,
      w = 3.6 + rand(i * 3.1) * 1.4,
      x = i * 4.4 + (i > 0 ? 1.6 : -1.6),
      f = front[(i + 12) % front.length]
    const b = pbox(set, photo(f, { normal: 0.5, glow: dusk && GLOW[f] ? GLOW[f] : 0, tint: dusk && !GLOW[f] ? '#8f8796' : '#ffffff' }), x, h / 2 - 0.1, -13 - rand(i) * 2, w, h, 6)
    b.name = 'building'
    if (rand(i * 5) > 0.5) box(set, i % 2 ? '#d1533d' : '#2f6f93', x, 2.4, -9.9 - rand(i) * 2, w * 0.9, 0.12, 0.9)
  }
  for (let i = 0; i < 9; i++) {
    const h = 8 + rand(i * 9.3) * 14,
      f = front[(i * 3) % front.length]
    pbox(set, photo(f, { normal: 0.5, glow: dusk && GLOW[f] ? GLOW[f] : 0, tint: dusk && !GLOW[f] ? '#8f8796' : '#ffffff' }), -9 - i * 4.6, h / 2 - 0.1, 12 + rand(i) * 2, 4.2, h, 6)
  }
  // The rest of Tokyo, block after block until the haze swallows it.
  city('street', streetBlocks(), dusk ? { swap: NIGHT_SWAP, glow: GLOW, tint: '#8f8796' } : {})
  // Vending machine and a shop awning on the near kerb.
  box(set, '#e14b3c', -5.6, 1.0, 7.6, 1.1, 1.85, 0.8)
  box(set, dusk ? '#fff4c2' : '#f7f7f0', -5.6, 1.15, 8.01, 0.9, 1.1, 0.02)
  box(set, '#2d7fb5', -8.8, 2.6, 7.4, 3.4, 0.14, 1.6)
  // Utility poles and wires along the far kerb.
  const pole = steel('#9a978f')
  const tops = []
  for (let i = -4; i <= 4; i++) {
    const x = i * 8 + 3
    cyl(set, pole, x, 4.1, -4.6, 0.13, 8.2)
    box(set, pole, x, 7.7, -4.6, 1.6, 0.1, 0.1)
    cyl(set, '#59626b', x + 0.35, 6.8, -4.6, 0.22, 0.6)
    tops.push(x)
  }
  // r4: the wires sway gently in the wind (frame-driven, so every render matches).
  const wires = []
  for (let i = 0; i < tops.length - 1; i++)
    for (const [dy, dz] of [
      [7.7, -0.6],
      [7.7, 0.6],
      [7.1, 0],
    ])
      for (let k = 0; k < 6; k++) {
        const seg = beam(set, '#252830', [0, 0, 0], [0, 0, 1], 0.025)
        seg.userData.noCast = true
        wires.push({ seg, x0: tops[i], x1: tops[i + 1], dy, dz, a: k / 6, b: (k + 1) / 6, ph: i * 1.7 + dz * 2 + dy })
      }
  const sway = (f) => {
    for (const w of wires) {
      const at = (q) => {
        const bow = 4 * q * (1 - q),
          wind = Math.sin(f * 0.045 + w.ph) * 0.16 + Math.sin(f * 0.11 + w.ph * 2.3) * 0.05
        return V(mix(w.x0, w.x1, q), w.dy - 0.5 * bow + wind * bow * 0.25, -4.6 + w.dz + wind * bow)
      }
      const A = at(w.a),
        d = at(w.b).sub(A)
      w.seg.position.copy(A).addScaledVector(d, 0.5)
      w.seg.scale.z = d.length()
      w.seg.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize())
    }
  }
  sway(0)
  // r4: Japanese street details in view of the crossing: vending machines and shop signs.
  vending(set, -4.6, -4.75, '#d8342a', dusk)
  vending(set, -5.55, -4.75, '#f2f4f6', dusk)
  for (const [x, z, w, text, col, ink] of SIGNS) shopSign(set, x, z, w, text, col, ink, dusk)
  for (const [x, z, text, col] of TATE) tateSign(set, x, z, text, col, dusk)
  neonStreet(set, dusk)
  // Signal on a mast at the far kerb, arm over the road, facing the waiting pair.
  const mast = steel('#a7a49c')
  cyl(set, mast, 3.0, 2.6, -4.0, 0.14, 5.2)
  beam(set, mast, [3.0, 4.9, -4.0], [0.4, 4.9, -3.6], 0.1)
  const sig = signal(set, 1.2, 4.62, -3.55)
  // Pedestrian signal on the far kerb.
  box(set, steel('#5d636c'), -2.7, 2.6, -3.75, 0.36, 0.7, 0.2)
  cyl(set, mast, -2.7, 1.2, -3.85, 0.07, 2.4)
  const more = []
  if (extra)
    for (const x of [-26, -13, 13, 26]) {
      cyl(set, mast, x + 1.8, 2.6, -4.0, 0.14, 5.2)
      beam(set, mast, [x + 1.8, 4.9, -4.0], [x - 0.6, 4.9, -3.6], 0.1)
      more.push(signal(set, x, 4.62, -3.55))
    }
  batch(road)
  return { set, sig, more, sway }
}

// ---------- r4: a neon shopping street down the side road, after the user's reference photo ----------
// Built from scratch (no pixels from the photo): narrow shop buildings both sides of the road that runs
// away from the crossing, stacked vertical signs sticking out toward the viewer, lit shop fronts,
// rooftop billboards. Shop words only; colours from the reference's red, yellow, pink, blue and green.
const NEON_WORDS = ['居酒屋', 'カラオケ', 'ラーメン', '焼肉', '寿司', '薬局', '喫茶', 'ゲーム', '牛丼', '餃子', '酒場', '書店', '中華', 'うどん', '焼鳥', 'そば', 'カフェ', '百円', '靴', '眼鏡', '時計', '花屋', 'パン', '果物']
const NEON_COLS = [
  ['#e3242b', '#fff4d6'], ['#ffd21f', '#c4161c'], ['#ff4fa3', '#ffffff'], ['#1f6fd8', '#ffffff'], ['#23a95a', '#ffffff'],
  ['#ff8a1f', '#ffffff'], ['#ffffff', '#d4141b'], ['#8a2be2', '#fff27a'], ['#111a2e', '#ffd21f'], ['#00b3c7', '#ffffff'],
]
function neonStreet(set, dusk) {
  const front = dusk ? NIGHT : DAY
  // Neon cuts through the haze: signs skip the fog so their colours stay saturated down the street.
  const lit = (tex, k) => mat('#ffffff', { map: tex, emissive: new T.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: k, fog: false })
  const glowV = dusk ? 1.15 : 0.72,
    glowH = dusk ? 1.0 : 0.55
  let n = 0
  for (const side of [-1, 1]) {
    let z = -18.5 - (side > 0 ? 2.5 : 0)
    while (z > -170) {
      const i = n++,
        len = 5 + rand(i * 2.7) * 4,
        h = 9 + rand(i * 7.3) * 16 + (rand(i * 1.9) > 0.8 ? 14 : 0),
        f = front[i % front.length],
        x = side * 8.6,
        zc = z - len / 2
      pbox(set, photo(f, { normal: 0.5, glow: dusk && GLOW[f] ? GLOW[f] : 0, tint: dusk && !GLOW[f] ? '#8f8796' : '#ffffff' }), x + side * 3, h / 2 - 0.1, zc, 6, h, len - 0.15)
      // Lit shop front and a horizontal sign along the facade.
      const [c1, i1] = NEON_COLS[(i * 3) % NEON_COLS.length]
      box(set, lit(cached('front' + (i % 4), () => card(256, 128, (d, w, hh) => {
        d.fillStyle = '#ffe9b8'
        d.fillRect(0, 0, w, hh)
        for (let k = 0; k < 6; k++) {
          d.fillStyle = ['#e0b46a', '#f6d38c', '#c98f4a'][(k + i) % 3]
          d.fillRect(8 + k * 41, 70, 30, 46)
        }
        d.fillStyle = '#3a3330'
        for (let k = 1; k < 4; k++) d.fillRect(k * 64, 0, 4, hh)
      })), dusk ? 0.9 : 0.35), x - side * 0.03, 1.35, zc, 0.04, 2.3, len * 0.8)
      const word = NEON_WORDS[(i * 7) % NEON_WORDS.length]
      box(set, lit(signTex(word, c1, i1, 512, 128), glowH), x - side * 0.1, 3.1, zc, 0.14, 0.8, Math.min(len * 0.8, 3.6))
      // Vertical signs jutting out over the pavement, facing down the street toward the crossing.
      const count = 2 + Math.floor(rand(i * 4.1) * 3)
      for (let k = 0; k < count; k++) {
        const [col, ink] = NEON_COLS[(i * 5 + k * 3) % NEON_COLS.length],
          tall = 2.6 + rand(i * 3 + k) * 2.2,
          y = 4.4 + k * 3.3 + rand(i + k * 9) * 0.5,
          zk = zc + (k % 2 ? 1 : -1) * len * 0.22
        if (y + tall / 2 > h - 0.4) break
        const text = NEON_WORDS[(i * 11 + k * 5 + 3) % NEON_WORDS.length]
        const tex = signTex(text, col, ink, 128, 512, true)
        const panel = box(set, lit(tex, glowV), x - side * 0.78, y, zk, 1.3, tall, 0.16)
        panel.userData.noCast = true
        box(set, steel('#6b6f76'), x - side * 0.08, y + tall * 0.3, zk, 0.16, 0.06, 0.06)
        box(set, steel('#6b6f76'), x - side * 0.08, y - tall * 0.3, zk, 0.16, 0.06, 0.06)
      }
      // Now and then a big rooftop billboard facing the crossing.
      if (rand(i * 6.6) > 0.5) {
        const [col, ink] = NEON_COLS[(i * 7 + 1) % NEON_COLS.length]
        const text = NEON_WORDS[(i * 13 + 2) % NEON_WORDS.length]
        const bb = box(set, lit(signTex(text, col, ink, 512, 256), glowV), x + side * 2.6, h + 1.7, zc, 4.6, 2.6, 0.2)
        bb.userData.noCast = true
        box(set, steel('#55595f'), x + side * 2.6, h + 0.2, zc - 0.1, 3.6, 0.4, 0.1)
      }
      z -= len
    }
  }
}

// ---------- r4 street details ----------
// Horizontal shop signs on the far row (front faces at about z −10) and vertical signs at building corners.
const SIGNS = [
  [-6.0, -9.9, 3.4, 'ラーメン', '#c8372d', '#fff6e8'],
  [6.0, -9.85, 3.6, 'コンビニ', '#2f7d4f', '#ffffff'],
  [10.5, -10.6, 3.2, '薬局', '#2b5fa8', '#ffffff'],
  [-10.6, -10.4, 3.4, 'カフェ', '#6b4a2f', '#fff1d8'],
  [-15.0, -10.8, 3.4, '本屋', '#e8e0cf', '#2a2a2a'],
  [15.0, -10.2, 3.4, '寿司', '#1f2a44', '#ffe6b0'],
]
const TATE = [
  [-3.9, -9.6, 'カラオケ', '#e6418a'],
  [3.9, -9.7, '居酒屋', '#d8342a'],
  [8.0, -10.2, '歯科', '#2f7fc4'],
]
function signTex(text, col, ink, w, h, vertical) {
  return cached('sign' + text + col + w + h, () =>
    card(w, h, (d) => {
      d.fillStyle = col
      d.fillRect(0, 0, w, h)
      d.strokeStyle = '#00000055'
      d.lineWidth = 10
      d.strokeRect(5, 5, w - 10, h - 10)
      d.fillStyle = ink
      if (vertical) {
        const n = [...text].length,
          sz = Math.min(w * 0.72, (h - 40) / n)
        d.font = '700 ' + sz + 'px ' + JP
        ;[...text].forEach((ch, i) => d.fillText(ch, w / 2, (h - n * sz) / 2 + sz * (i + 0.5)))
      } else {
        d.font = '700 ' + h * 0.62 + 'px ' + JP
        d.fillText(text, w / 2, h / 2 + 4, w - 30)
      }
    }),
  )
}
function shopSign(p, x, z, w, text, col, ink, dusk) {
  const m = mat('#ffffff', { map: signTex(text, col, ink, 512, 128), emissive: new T.Color('#ffffff'), emissiveMap: signTex(text, col, ink, 512, 128), emissiveIntensity: dusk ? 0.9 : 0.12 })
  box(p, m, x, 3.3, z, w, w / 4, 0.14)
}
function tateSign(p, x, z, text, col, dusk) {
  const m = mat('#ffffff', { map: signTex(text, col, '#ffffff', 128, 512, true), emissive: new T.Color('#ffffff'), emissiveMap: signTex(text, col, '#ffffff', 128, 512, true), emissiveIntensity: dusk ? 1 : 0.15 })
  box(p, m, x, 5.6, z, 0.75, 3, 0.16)
  box(p, steel('#6b6f76'), x, 5.6, z - 0.4, 0.06, 0.06, 0.8)
}
function vending(p, x, z, col, dusk) {
  box(p, col, x, 0.98, z, 0.9, 1.8, 0.75)
  const face = mat('#ffffff', {
    map: cached('vend' + col, () =>
      card(128, 256, (d, w, h) => {
        d.fillStyle = '#eef3f6'
        d.fillRect(0, 0, w, h)
        const cans = ['#d8342a', '#2f7fc4', '#f0b429', '#2f9a5a', '#8b5a2b', '#ffffff']
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 5; c++) {
            d.fillStyle = cans[(r * 5 + c * 2) % cans.length]
            d.fillRect(10 + c * 23, 14 + r * 42, 16, 30)
            d.fillStyle = '#222'
            d.fillRect(12 + c * 23, 47 + r * 42, 12, 4)
          }
        d.fillStyle = '#2a2a2a'
        d.fillRect(14, 150, 100, 36)
        d.fillStyle = '#9aa4ab'
        d.fillRect(20, 205, 88, 30)
      }),
    ),
    emissive: new T.Color('#ffffff'),
    emissiveIntensity: dusk ? 0.8 : 0.25,
  })
  face.emissiveMap = face.map
  box(p, face, x, 1.05, z + 0.38, 0.78, 1.5, 0.02)
}

// A small stylized car facing +x: body, open cabin with windshield, wheels with hubs, head and tail lights.
export function car(parent, x, z, dir = 0, paint = '#e8eef2', opt = {}) {
  const g = group(parent, x, 0, z)
  g.rotation.y = dir
  const body = steel(paint),
    dark = mat('#1c1d22'),
    glass = mat('#9cc6dc', { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55 }),
    chrome = steel('#c9ced4')
  box(g, body, 0, 0.62, 0, 2.6, 0.5, 1.3)
  box(g, body, 0.95, 0.86, 0, 0.7, 0.08, 1.24)
  if (opt.roof) {
    box(g, body, -0.15, 1.27, 0, 1.25, 0.08, 1.2)
    for (const [px, pz] of [[0.42, 0.56], [0.42, -0.56], [-0.72, 0.56], [-0.72, -0.56]]) box(g, body, px, 1.06, pz, 0.07, 0.42, 0.07)
    for (const pz of [0.6, -0.6]) box(g, glass, -0.15, 1.06, pz, 1.1, 0.36, 0.02)
  }
  // Windshield, raked back over the dashboard.
  const ws = box(g, glass, 0.5, 1.07, 0, 0.04, 0.46, 1.18)
  ws.rotation.z = 0.5
  box(g, dark, 0.32, 0.9, 0, 0.12, 0.05, 1.18)
  // Wheels: dark tyres with grey hubs on the outer faces.
  for (const [wx, wz] of [[-0.85, 0.6], [0.85, 0.6], [-0.85, -0.6], [0.85, -0.6]]) {
    cyl(g, dark, wx, 0.32, wz, 0.32, 0.24, 'z', 20)
    cyl(g, chrome, wx, 0.32, wz + Math.sign(wz) * 0.125, 0.16, 0.02, 'z', 16)
  }
  // Head and tail lights, bumpers.
  for (const lz of [0.42, -0.42]) {
    cyl(g, mat('#fff6d8', { emissive: new T.Color('#fff2cc'), emissiveIntensity: opt.lights ?? 0.6 }), 1.3, 0.7, lz, 0.11, 0.03, 'x', 16)
    box(g, mat('#c3261d', { emissive: new T.Color('#ff2a1a'), emissiveIntensity: 0.35 }), -1.3, 0.72, lz, 0.03, 0.12, 0.22)
  }
  box(g, chrome, 1.33, 0.45, 0, 0.08, 0.1, 1.26)
  box(g, chrome, -1.33, 0.45, 0, 0.08, 0.1, 1.26)
  box(g, dark, 1.31, 0.58, 0, 0.02, 0.16, 0.5)
  return g
}

// ---------- 2D overlays (drawn in the 540 x 960 virtual frame, after the 3D render) ----------
export const over = (fn) => fn
export function tag(x, y, big, small, k = 1, opt = {}) {
  if (k <= 0) return
  const { w = 170, h = 128, col = '#fffaf0', ink = '#20192a', accent = GO, eng } = opt
  I.group(x, y, 0.6 + 0.4 * k, 0)
  const c = ctx()
  c.save()
  c.globalAlpha *= clamp(k * 1.4)
  I.box(-w / 2 + 5, -h / 2 + 7, w, h, '#20192a55', 0, '#000', 18)
  I.box(-w / 2, -h / 2, w, h, col, 5, ink, 18)
  I.box(-w / 2, h / 2 - 14, w, 14, accent, 0, ink, [0, 0, 18, 18])
  I.label(big, 0, small ? -14 : 0, w - 20, small ? 62 : 70, ink, 0, ink, 'IPAGothic', '700')
  if (small) I.label(small, 0, 34, w - 16, 25, ink, 0, ink)
  c.restore()
  if (eng) {
    I.label(eng, 0, h / 2 + 24, 240, 22, '#fffef5', 7, '#20192a')
  }
  I.end()
}
export function ring(x, y, r, col = '#fffef5', k = 1) {
  if (k <= 0) return
  const c = ctx()
  c.save()
  c.globalAlpha *= clamp(k)
  c.lineWidth = 7
  c.strokeStyle = '#20192a'
  c.beginPath()
  c.arc(x, y, r * (1.25 - 0.25 * clamp(k)), 0, PI * 2)
  c.stroke()
  c.lineWidth = 4
  c.strokeStyle = col
  c.stroke()
  c.restore()
}
export function badge(text, k = 1, x = 270, y = 150) {
  if (k <= 0) return
  I.group(x, y, 0.7 + 0.3 * k)
  const c = ctx()
  c.save()
  c.globalAlpha *= clamp(k * 1.5)
  I.box(-92, -38, 184, 76, '#ffbc60', 5, '#20192a', 38)
  I.label(text, 0, 3, 170, 52, '#20192a')
  c.restore()
  I.end()
}
// Locator: Natural Earth outline of Japan with one pin.
export function locator(pin, name, k, x = 395, y = 175, size = 230) {
  if (k <= 0) return
  const c = ctx(),
    w = size * aspect,
    h = size
  c.save()
  c.globalAlpha *= clamp(k * 1.6)
  I.group(x, y, 0.85 + 0.15 * k)
  I.box(-w / 2 - 14, -h / 2 - 14, w + 28, h + 52, '#13324fe6', 4, '#20192a', 16)
  for (const poly of japan) I.path(poly.flatMap(([u, v]) => [-w / 2 + u * w, -h / 2 + v * h]), '#f4ead2', 1.6, '#20192a')
  const [px, py] = pins[pin]
  const X = -w / 2 + px * w,
    Y = -h / 2 + py * h
  const bob = 1 - s(0, 1, k)
  I.circle(X, Y, 15 + 8 * sin(F * 0.25), '#ff5a3c44')
  I.path([X, Y, X - 9, Y - 20 - bob * 20, X + 9, Y - 20 - bob * 20], '#ff5a3c', 2.5)
  I.circle(X, Y - 24 - bob * 20, 10, '#ff5a3c', 3)
  I.circle(X, Y - 24 - bob * 20, 3.5, '#fffef5')
  I.label(name, 0, h / 2 + 18, w + 10, 24, '#fffef5', 0)
  I.end()
  c.restore()
}
export function tint(col, a, mode = 'color') {
  const c = ctx()
  c.save()
  c.globalCompositeOperation = mode
  c.globalAlpha = a
  c.fillStyle = col
  c.fillRect(0, 0, 540, 960)
  c.restore()
}
export function grainLines(seed) {
  const c = ctx()
  c.save()
  c.globalAlpha = 0.18
  c.strokeStyle = '#2b1d12'
  for (let i = 0; i < 3; i++) {
    const x = rand(seed * 3 + i) * 540
    c.lineWidth = 0.6 + rand(seed + i * 7)
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + rand(seed + i) * 6 - 3, 960)
    c.stroke()
  }
  c.restore()
}
export { ctx }
