// Sets, props and helpers for "Kentucky for Christmas". Surfaces use CC0 photo textures
// (photo.js); the bucket, statue and 1974 ad are stylized reconstructions of the user's references.
import {
  T, I, scene, cam, F, t, PI, TAU, V, C, sin, cos, abs, min, max, floor,
  world, group, box, cyl, ball, plate, mesh, mat, basic, texture, cached, halo, shadow, batch, rand, clamp, s, fx, screen,
} from './world.js'
import { pmat, tbox, tplane, building, cityRing, windowView, tex } from './photo.js'

import japanData from './japan-data.js'
// a plain module works in the renderer, in Node checks and in the bundled viewer
export const japan = japanData

const K = '#20192a'
export const soft = (col, k = 0.45) => '#' + C(col).lerp(C('#ffffff'), k).getHexString()
export const RED = '#d8262d', CREAM = '#fff6e4', TEAL = ['#139c93', '#3fd8c1']
export const FONT = '"Nunito Sans", "WenQuanYi Zen Hei", sans-serif'

// ---------- lighting ----------
export function night(fog = 0.03, tint = '#28316a') {
  world(true, fog)
  scene.fog.color = C('#1c2350')
  scene.background = C('#141a3c')
  const sky = scene.getObjectByName('sky')
  sky.material = sky.material.clone()
  sky.material.color = C(tint)
  scene.children.forEach((o) => {
    if (o.isHemisphereLight) { o.intensity = 1.05; o.color = C('#b9c4ff'); o.groundColor = C('#5a3b55') }
    if (o.isDirectionalLight) o.intensity *= 0.5
  })
  const warm = new T.PointLight('#ffb35a', 30, 18, 1.6)
  warm.position.set(-1, 3.2, -3)
  scene.add(warm)
  return warm
}
export function room(fog = 0.0) {
  world(true, 0.0001)
  scene.fog = null
  scene.getObjectByName('sky').visible = false
  scene.background = C('#2a1d2b')
  // warm bounce from the floor lights ceilings and walls like a lit room
  scene.children.forEach((o) => {
    if (o.isHemisphereLight) { o.intensity = 2.3; o.color = C('#fff4e6'); o.groundColor = C('#d2bca4') }
  })
  const warm = new T.PointLight('#ffd7a0', 26, 20, 1.4)
  warm.position.set(-2, 3.5, 3)
  scene.add(warm)
  return warm
}

// ---------- textures ----------
export const stripes = (n = 8, a = '#fffaf0', b = RED) =>
  cached('stripes' + n + a + b, () =>
    texture(256, 64, (d, w, h) => {
      for (let i = 0; i < n * 2; i++) {
        d.fillStyle = i % 2 ? a : b
        d.fillRect((i * w) / (n * 2), 0, w / (n * 2) + 1, h)
      }
    }),
  )
const paperTex = () =>
  cached('slip', () =>
    texture(256, 384, (d, w, h) => {
      d.fillStyle = CREAM
      d.fillRect(0, 0, w, h)
      d.fillStyle = RED
      d.fillRect(0, 0, w, 74)
      for (let i = 0; i < 6; i++) {
        d.fillStyle = '#fffaf0'
        d.fillRect(14 + i * 40, 18, 22, 38)
      }
      d.strokeStyle = '#8d8197'
      d.lineWidth = 7
      for (let i = 0; i < 6; i++) {
        d.beginPath()
        d.moveTo(26, 118 + i * 40)
        d.lineTo(i % 2 ? 160 : 228, 118 + i * 40)
        d.stroke()
      }
      d.fillStyle = '#20192a'
      for (let i = 0; i < 24; i++) d.fillRect(26 + i * 8.6, 352, i % 3 ? 4 : 6, 22)
      d.strokeStyle = '#20192a'
      d.lineWidth = 8
      d.strokeRect(4, 4, w - 8, h - 8)
    }),
  )
export function windowsTex(seed, lit = 0.6) {
  return cached('win' + seed + lit, () =>
    texture(256, 256, (d, w, h) => {
      d.fillStyle = '#38345a'
      d.fillRect(0, 0, w, h)
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < 5; x++) {
          const on = rand(seed * 31 + x * 7 + y * 13) < lit
          d.fillStyle = on ? ['#ffd88a', '#ffc070', '#ffe7b0'][(x + y) % 3] : '#232043'
          d.fillRect(14 + x * 48, 12 + y * 42, 30, 26)
        }
    }),
  )
}
export function iconTex(kind) {
  return cached('icon' + kind, () =>
    texture(256, 256, (d) => {
      I.ink(d, 0)
      d.fillStyle = kind === 'santa' ? '#2f6e5c' : '#f3e4c8'
      d.fillRect(0, 0, 256, 256)
      d.save()
      d.translate(128, kind === 'santa' ? 150 : 196)
      if (kind === 'santa') I.hat('santa')
      else drawBucket(d, 1.15)
      d.restore()
    }),
  )
}

// ---------- Colonel roundel and wordmark ----------
// A GWYN-inked reconstruction of the logo on the user's reference bucket: the Colonel's
// face (white hair, glasses, goatee, string tie) over a red apron, in a white disc.
export function roundel(c, r = 40) {
  c.save()
  c.scale(r / 40, r / 40)
  c.lineJoin = c.lineCap = 'round'
  const P = (pts, fill, w = 3) => {
    c.beginPath()
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
    if (fill) { c.fillStyle = fill; c.fill() }
    if (w) { c.lineWidth = w; c.strokeStyle = K; c.stroke() }
  }
  c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3; c.strokeStyle = K; c.stroke()
  c.save(); c.beginPath(); c.arc(0, 0, 38.5, 0, TAU); c.clip()
  P([[-34, 40], [-30, 20], [-14, 14], [14, 14], [30, 20], [34, 40]], RED, 2.5)        // apron
  P([[-10, 14], [0, 26], [10, 14]], '#ffffff', 2)                                       // shirt
  P([[-9, 17], [0, 21], [-9, 25]], K, 0); P([[9, 17], [0, 21], [9, 25]], K, 0)         // string tie
  c.beginPath(); c.ellipse(0, -6, 15, 18, 0, 0, TAU); c.fillStyle = '#fff4ea'; c.fill(); c.lineWidth = 2.5; c.stroke()
  P([[-16, -10], [-14, -24], [0, -28], [14, -24], [16, -10], [10, -18], [-10, -18]], '#ffffff', 2.5) // hair
  for (const a of [-1, 1]) { c.beginPath(); c.roundRect(a * 7 - 5.5, -10, 11, 8, 3); c.lineWidth = 2.6; c.stroke() }
  P([[-10, 2], [-4, 0], [0, 2], [4, 0], [10, 2], [6, 8], [0, 18], [-6, 8]], '#ffffff', 2.2) // moustache + goatee
  c.restore()
  c.restore()
}
export function wordmark(c, x, y, size, fill = RED) {
  c.save()
  c.font = 'italic 900 ' + size + 'px ' + FONT
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = size * 0.14
  c.strokeStyle = '#ffffff'
  c.strokeText('KFC', x, y)
  c.fillStyle = fill
  c.fillText('KFC', x, y)
  c.restore()
}
const bucketTex = () =>
  cached('bucketTex', () =>
    texture(1024, 256, (d, w, h) => {
      for (let i = 0; i < 36; i++) {
        d.fillStyle = i % 2 ? '#fffaf0' : RED
        d.fillRect((i * w) / 36, 0, w / 36 + 1, h)
      }
      // front panel at u = 0.5 (faces +z once the body is turned by PI)
      for (const u of [0.5]) {
        d.fillStyle = '#fffaf0'
        d.beginPath(); d.roundRect(u * w - 92, 20, 184, 216, 26); d.fill()
        d.save(); d.translate(u * w, 100); roundel(d, 62); d.restore()
        wordmark(d, u * w, 200, 52)
      }
    }),
  )
export const flagTex = () =>
  cached('hinomaru', () =>
    texture(96, 64, (d) => {
      d.fillStyle = '#ffffff'; d.fillRect(0, 0, 96, 64)
      d.fillStyle = '#bc002d'; d.beginPath(); d.arc(48, 32, 19, 0, TAU); d.fill()
      d.strokeStyle = K; d.lineWidth = 3; d.strokeRect(1.5, 1.5, 93, 61)
    }),
  )
export const signTex = () =>
  cached('kfcsign', () =>
    texture(256, 256, (d) => {
      d.fillStyle = RED; d.fillRect(0, 0, 256, 256)
      d.save(); d.translate(128, 104); roundel(d, 78); d.restore()
      wordmark(d, 128, 214, 56, '#ffffff')
    }),
  )

// ---------- 2D inked props (held in an actor's hand, so they share its transform) ----------
export function drawBucket(c, k = 1, lid = true) {
  c.save()
  c.scale(k, k)
  c.lineJoin = 'round'
  // chicken pieces
  if (lid)
    for (let [x, y, r] of [[-30, -112, 22], [2, -120, 25], [32, -110, 21], [-12, -100, 20], [18, -98, 19]]) {
      c.beginPath()
      c.ellipse(x, y, r, r * 0.8, 0.3, 0, TAU)
      c.fillStyle = '#c9772c'
      c.fill()
      c.lineWidth = 3.5
      c.strokeStyle = K
      c.stroke()
      c.beginPath()
      c.ellipse(x - 5, y - 6, r * 0.45, r * 0.25, 0.3, 0, TAU)
      c.fillStyle = '#f0b25e'
      c.fill()
    }
  c.beginPath()
  c.moveTo(-58, -96)
  c.lineTo(58, -96)
  c.lineTo(44, 0)
  c.lineTo(-44, 0)
  c.closePath()
  c.save()
  c.clip()
  for (let i = -6; i < 6; i++) {
    c.fillStyle = i % 2 ? RED : '#fffaf0'
    c.beginPath()
    c.moveTo(i * 12, -96)
    c.lineTo(i * 12 + 12, -96)
    c.lineTo(i * 9.2 + 9.2, 0)
    c.lineTo(i * 9.2, 0)
    c.fill()
  }
  c.restore()
  c.lineWidth = 5
  c.strokeStyle = K
  c.stroke()
  c.beginPath()
  c.roundRect(-27, -86, 54, 74, 10)
  c.fillStyle = '#fffaf0'
  c.fill()
  c.save(); c.translate(0, -60); roundel(c, 20); c.restore()
  wordmark(c, 0, -26, 20)
  c.beginPath()
  c.roundRect(-62, -104, 124, 14, 6)
  c.fillStyle = '#fffaf0'
  c.fill()
  c.stroke()
  c.restore()
}
// Bucket hanging from the hand by its wire handle; the grip is the origin.
export const heldBucket = (k = 0.62) => (c) => {
  c.lineWidth = 3
  c.strokeStyle = K
  c.beginPath()
  c.moveTo(-34 * k * 1.6, 36)
  c.quadraticCurveTo(0, -10, 34 * k * 1.6, 36)
  c.stroke()
  c.save()
  c.translate(0, 36 + 104 * k)
  drawBucket(c, k)
  c.restore()
}
// Bucket presented on an open palm; the grip is the bucket's base.
export const raisedBucket = (k = 0.62) => (c) => drawBucket(c, k)
export const heldSlip = (c) => {
  c.save()
  c.rotate(-0.12)
  c.fillStyle = CREAM
  c.strokeStyle = K
  c.lineWidth = 3
  c.beginPath()
  c.rect(-14, -46, 30, 44)
  c.fill()
  c.stroke()
  c.fillStyle = RED
  c.fillRect(-12.5, -44.5, 27, 9)
  c.fillStyle = '#8d8197'
  for (let i = 0; i < 3; i++) c.fillRect(-9, -28 + i * 8, 20 - (i % 2) * 7, 3)
  c.restore()
}
export const heldMic = (c) => {
  c.fillStyle = '#3b3a48'
  c.strokeStyle = K
  c.lineWidth = 3
  c.beginPath()
  c.roundRect(-5, -36, 10, 40, 4)
  c.fill()
  c.stroke()
  c.beginPath()
  c.arc(0, -42, 11, 0, TAU)
  c.fillStyle = '#9aa0b2'
  c.fill()
  c.stroke()
}

// ---------- 3D props ----------
export function outline(o, w = 0.035) {
  const hull = new T.Mesh(o.geometry, basic(K, null, { side: T.BackSide }))
  hull.scale.setScalar(1 + w)
  o.add(hull)
  return hull
}
export function bucket3D(p, x, y, z, k = 1, flag = false) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  const body = mesh(new T.CylinderGeometry(0.36, 0.28, 0.62, 36, 1, true), mat('#ffffff', { map: bucketTex(), side: T.DoubleSide }), g, 0, 0.31, 0)
  body.rotation.y = PI
  if (flag) {
    cyl(g, '#d9b98a', 0.05, 0.95, 0.02, 0.008, 0.5)
    const f = plate(g, basic('#ffffff', flagTex(), { side: T.DoubleSide }), 0.15, 1.12, 0.02, 0.2, 0.135)
  }
  outline(body, 0.04)
  const base = cyl(g, '#fffaf0', 0, 0.01, 0, 0.28, 0.02)
  const rim = mesh(new T.TorusGeometry(0.36, 0.035, 8, 32), '#fffaf0', g, 0, 0.62, 0)
  rim.rotation.x = PI / 2
  outline(rim, 0.15)
  const fill = cyl(g, '#a8551f', 0, 0.6, 0, 0.34, 0.03)
  for (let i = 0; i < 9; i++) {
    const a = rand(i * 9 + 3) * TAU,
      r = i ? 0.1 + rand(i * 5) * 0.16 : 0
    const piece = ball(g, i % 2 ? '#d1822f' : '#bf6d26', cos(a) * r, 0.68 + rand(i) * 0.06, sin(a) * r, 0.13, 0.1, 0.09, 10)
    piece.rotation.set(rand(i * 2) * 3, rand(i * 3) * 3, 0)
  }
  shadow(g, 0, 0.005, 0, 1.05, 1.05, 0.55)
  return g
}
export function slip3D(p, x = 0, y = 0, z = 0, k = 1) {
  const g = group(p, x, y, z)
  const sheet = plate(g, basic('#ffffff', paperTex(), { side: T.DoubleSide }), 0, 0, 0, 0.2 * k, 0.3 * k)
  const edge = plate(g, basic(K, null, { side: T.DoubleSide }), 0, 0, -0.003, 0.214 * k, 0.314 * k)
  return g
}
// A simple inked hand: coat sleeve running down out of frame plus a mitten.
// The prop socket sits just above the fingers so a held slip rides with the hand.
export function hand3D(p, sleeve = TEAL[0], skin = '#ffe9d6') {
  const g = group(p)
  const arm = cyl(g, sleeve, 0, -0.62, -0.02, 0.11, 1.1)
  outline(arm, 0.06)
  const cuff = cyl(g, '#fffaf0', 0, -0.1, -0.02, 0.118, 0.07)
  const palm = ball(g, skin, 0, 0.0, 0, 0.11, 0.12, 0.07, 16)
  outline(palm, 0.08)
  const fingers = []
  for (let i = 0; i < 4; i++) {
    const f = ball(g, skin, -0.06 + i * 0.04, 0.09, 0.06, 0.028, 0.045, 0.03, 10)
    outline(f, 0.14)
    fingers.push(f)
  }
  const thumb = ball(g, skin, 0.1, 0.03, 0.04, 0.035, 0.06, 0.03, 10)
  outline(thumb, 0.12)
  const socket = group(g, 0, 0.08, 0.035)
  return { g, socket, fingers }
}
export function tree(p, x, y, z, k = 1, lit = 1) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  cyl(g, '#6b4430', 0, 0.2, 0, 0.08, 0.4)
  const green = mat('#2f7d5c')
  for (let i = 0; i < 3; i++) {
    const cone = mesh(new T.ConeGeometry(0.75 - i * 0.2, 0.8, 18), green, g, 0, 0.7 + i * 0.45, 0)
    outline(cone, 0.03)
  }
  const star = ball(g, mat('#ffd04a', { emissive: '#ffb020', emissiveIntensity: lit }), 0, 2.05, 0, 0.1, 0.1, 0.05, 8)
  const bulbs = []
  for (let i = 0; i < 16; i++) {
    const h = 0.45 + (i / 16) * 1.3,
      r = 0.75 - (h - 0.4) * 0.48,
      a = i * 2.4
    bulbs.push(ball(g, mat(['#ff5a4f', '#ffd04a', '#6fd3ff', '#ff8ad0'][i % 4], { emissive: ['#ff3a2f', '#ffb020', '#2fb3ff', '#ff4ab0'][i % 4], emissiveIntensity: lit }), cos(a) * r, h, sin(a) * r, 0.05))
  }
  return { g, bulbs }
}
export function table(p, x, y, z, w = 2.2, d = 1.3, cloth = '#f3e7d2') {
  const g = group(p, x, y, z)
  const top = tbox(g, pmat('grey_plaster', { tint: soft(cloth, 0.25), bump: 0.35 }), 0, 0.76, 0, w, 0.06, d, 1.2)
  outline(top, 0.02)
  const leg = pmat('fine_grained_wood', { tint: '#c08a6a' })
  for (let a of [-1, 1]) for (let b of [-1, 1]) cyl(g, leg, a * (w / 2 - 0.12), 0.38, b * (d / 2 - 0.12), 0.04, 0.76)
  return g
}
export function plateAt(p, x, y, z, r = 0.16) {
  const o = cyl(p, '#ffffff', x, y, z, r, 0.015, 'y', 24)
  outline(o, 0.05)
  return o
}
export function cake(p, x, y, z, k = 1) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  const sponge = cyl(g, '#fff4e8', 0, 0.09, 0, 0.18, 0.18, 'y', 24)
  outline(sponge, 0.05)
  cyl(g, '#ffd9a0', 0, 0.09, 0, 0.183, 0.03, 'y', 24)
  for (let i = 0; i < 6; i++) ball(g, '#e0283a', cos(i) * 0.12, 0.2, sin(i) * 0.12, 0.035)
  return g
}
// Street with a striped-awning chicken shop on the right-hand sidewalk. Photo asphalt and
// paving run 200 m ahead, both sides are lined with lit buildings, and a far city closes the view.
export function street(era = 'now') {
  const root = group()
  const solid = group(root)
  tbox(solid, pmat('asphalt_02', { tint: '#9aa0b0', rough: 0.55 }), 0, -0.05, -90, 60, 0.1, 220, 3)
  tbox(solid, pmat('concrete_pavement', { tint: '#c9cbd6' }), 2.5, 0.02, -90, 3.8, 0.1, 220, 2)
  tbox(solid, pmat('concrete_pavement', { tint: '#c9cbd6' }), -4.4, 0.02, -90, 2.8, 0.1, 220, 2)
  // kerbs
  tbox(solid, pmat('grey_plaster', { tint: '#b9bcc8' }), 0.55, 0.06, -90, 0.12, 0.12, 220, 1)
  tbox(solid, pmat('grey_plaster', { tint: '#b9bcc8' }), -2.95, 0.06, -90, 0.12, 0.12, 220, 1)
  // lane markings
  const paint = pmat('painted_plaster_wall', { tint: '#e8e8ee', bump: 0.3 })
  for (let i = 0; i < 24; i++) tbox(solid, paint, -1.2, 0.002, 6 - i * 9, 0.12, 0.006, 3, 1)
  // drifted snow at the kerbs
  const snowM = pmat('snow_02', { tint: '#e9eefc' })
  for (let i = 0; i < 30; i++) tbox(solid, snowM, 1.2 + rand(i) * 2.4, 0.075, 8 - rand(i + 40) * 30, 0.3 + rand(i * 3) * 0.6, 0.012, 0.2, 1)
  // shop
  const shop = group(root, 2.4, 0, -6)
  const front = tbox(shop, pmat('painted_plaster_wall', { tint: '#f3dcb6' }), 0, 2.5, 0, 6, 5, 3, 2)
  outline(front, 0.008)
  plate(shop, basic('#ffcf7a'), -0.6, 1.25, 1.51, 3.2, 1.9)
  plate(shop, basic('#7a3d28'), 2.0, 1.15, 1.51, 1.1, 2.3)
  plate(shop, basic('#ffe2a8'), 2.0, 1.2, 1.52, 0.8, 1.9)
  const aw = box(shop, mat('#ffffff', { map: stripes(10) }), 0, 2.75, 1.85, 6.2, 0.12, 1.0)
  aw.rotation.x = 0.35
  outline(aw, 0.02)
  const sign = plate(shop, basic('#ffffff', signTex()), 0, 3.85, 1.52, 1.2, 1.2)
  const glow = halo(shop, -0.6, 1.4, 1.9, 4.2, '#ffb75a', 0.55)
  // neighbours beside the shop, then both sides of the street into the distance
  building(root, 7.6, -6.5, 4, 4, 9, 0, 1, 0.5)
  building(root, -2.9 + 0.6, -6.5, 2.8, 4, 7.5, 1, 2, 0.5)
  for (let i = 0; i < 26; i++) {
    const z = -12 - i * 8,
      w = 7 + rand(i * 3) * 2
    building(root, 9.8 + rand(i) * 1.5, z, 7, w - 0.6, 8 + rand(i * 5) * 22, (i + 1) % 5, i, 0.4 + rand(i + 2) * 0.25)
    building(root, -10.2 - rand(i + 9) * 1.5, z + 3, 8, w - 0.6, 8 + rand(i * 7) * 26, (i + 3) % 5, i + 30, 0.4 + rand(i + 5) * 0.25)
  }
  // buildings beside the camera and behind it, so a reverse or wide view never finds an edge
  for (let i = 0; i < 4; i++) {
    building(root, 9.6, 2 + i * 8, 7, 7.4, 9 + rand(i) * 9, i % 5, 60 + i)
    building(root, -10.2, 2 + i * 8, 8, 7.4, 9 + rand(i + 3) * 12, (i + 2) % 5, 70 + i)
  }
  building(root, -1, -215, 40, 10, 34, 1, 80, 0.5)
  cityRing(root, 0, -60, 150, 260, 46, 11, 18, 70)
  // lamp posts (solid foreground blockers) with warm heads
  const lamps = group(root)
  for (let i = 0; i < 4; i++) {
    const z = 6 - i * 6
    const pole = cyl(lamps, '#2a2b3d', 3.95, 1.6, z, 0.06, 3.2)
    ball(lamps, mat('#ffe6a8', { emissive: '#ffc060', emissiveIntensity: 1 }), 3.95, 3.25, z, 0.16)
    halo(root, 3.95, 3.25, z, 1.6, '#ffc060', 0.5)
  }
  for (let i = 4; i < 30; i++) {
    const z = 6 - i * 6
    cyl(root, '#2a2b3d', 3.95, 1.6, z, 0.06, 3.2)
    ball(root, mat('#ffe6a8', { emissive: '#ffc060', emissiveIntensity: 1 }), 3.95, 3.25, z, 0.16)
    cyl(root, '#2a2b3d', -3.9, 1.6, z - 3, 0.06, 3.2)
    ball(root, mat('#ffe6a8', { emissive: '#ffc060', emissiveIntensity: 1 }), -3.9, 3.25, z - 3, 0.16)
  }
  // string lights across the street
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 18; i++) {
      const u = i / 17
      ball(root, mat(['#ff5a4f', '#ffd04a', '#6fd3ff'][i % 3], { emissive: ['#ff3a2f', '#ffb020', '#2fb3ff'][i % 3], emissiveIntensity: 1.2 }), -4 + u * 12, 4.6 - sin(u * PI) * 0.7, -3 - j * 7, 0.05)
    }
  batch(solid)
  return { root, solid, shop, lamps, door: V(4.4, 1.3, -4.4), sign }
}
// Interior room: photo floor and walls, a ceiling with downlights, and side walls, floor and
// ceiling that run forward past the camera, so no edge of the set is ever in view.
export function interior(wall = '#f1d8b8', floorCol = '#9b6b4b', w = 8, d = 7, hgt = 3.2, o = {}) {
  const g = group()
  const front = 14,
    len = d / 2 + front,
    mid = (front - d / 2) / 2
  const fm = pmat(o.floor ?? 'laminate_floor', { tint: soft(floorCol, o.floorSoft ?? 0.35), rough: 0.7 })
  tbox(g, fm, 0, -0.05, mid, w, 0.1, len, o.floorTile ?? 2)
  const wm = pmat(o.wall ?? 'painted_plaster_wall', { tint: wall, bump: 0.5 })
  const back = tbox(g, wm, 0, hgt / 2, -d / 2, w, hgt, 0.1, 2.5)
  const left = tbox(g, wm, -w / 2, hgt / 2, mid, 0.1, hgt, len, 2.5)
  const right = tbox(g, wm, w / 2, hgt / 2, mid, 0.1, hgt, len, 2.5)
  // skirting and cornice
  const trim = pmat('painted_plaster_wall', { tint: '#f4f1ea', bump: 0.2 })
  tbox(g, trim, 0, 0.06, -d / 2 + 0.06, w, 0.12, 0.03, 1)
  tbox(g, trim, 0, hgt - 0.05, -d / 2 + 0.06, w, 0.1, 0.02, 1)
  // ceiling with recessed lights
  tbox(g, pmat('painted_plaster_wall', { tint: o.ceiling ?? '#efece6', bump: 0.3 }), 0, hgt + 0.05, mid, w, 0.1, len, 3)
  const lamp = mat('#fff6dc', { emissive: '#ffe9b8', emissiveIntensity: 1 })
  for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 2.5)
    for (let z = -d / 2 + 1.2; z < front; z += 2.5) {
      cyl(g, lamp, x, hgt - 0.005, z, 0.09, 0.01, 'y', 16)
    }
  g.userData = { walls: [back, left, right], floor: g.children[0] }
  return g
}
export function snowWindow(p, x, y, z, w = 1.4, h = 1.1) {
  const g = group(p, x, y, z)
  plate(g, basic('#ffffff', windowView(1 + floor(x * 3 + z))), 0, 0, 0.006, w, h) // glass in front of the frame: no z-fighting
  const frame = box(g, '#ffffff', 0, 0, -0.02, w + 0.12, h + 0.12, 0.04)
  box(g, '#ffffff', 0, 0, 0.02, 0.05, h, 0.03)
  box(g, '#ffffff', 0, 0, 0.02, w, 0.05, 0.03)
  return g
}
// Deterministic screen-space snowfall drawn over the frame.
// Per-frame overlay hooks registered while a shot is built, run on every frame.
let hooks = []
export const resetHooks = () => (hooks = [])
export const runHooks = () => hooks.forEach((h) => h())
export function snow(n = 70, a = 0.9, wind = 0.3) {
  hooks.push(() => fx.push(() => {
    for (let i = 0; i < n; i++) {
      const sp = 22 + rand(i) * 40,
        x = (rand(i + 9) * 600 + t * wind * sp + 30 * sin(t * 0.8 + i)) % 600 - 30,
        y = (rand(i + 77) * 1000 + t * sp * 2.1) % 1000 - 20,
        r = 1.2 + rand(i * 3) * 3.2
      I.circle(x, y, r, `rgba(255,255,255,${a * (0.45 + rand(i * 7) * 0.55)})`)
    }
  }))
}
export function bubble(x, y, k, draw) {
  if (k <= 0) return
  I.group(x, y, k)
  I.circle(-58, 74, 8, '#ffffff', 3)
  I.circle(-40, 52, 12, '#ffffff', 3)
  I.oval(0, 0, 70, 50, '#ffffff', 4)
  draw()
  I.end()
}
export function turkey() {
  I.oval(0, 6, 36, 22, '#b5652a', 3.5)
  I.oval(-6, 0, 18, 9, '#e7a15a')
  for (let a of [-1, 1]) {
    I.line(a * 26, -6, a * 40, -22, K, 7)
    I.circle(a * 41, -23, 6, '#fffaf0', 3)
  }
}
export const cross = (k) => {
  if (k <= 0) return
  I.line(-40, -34, -40 + 80 * min(1, k * 2), -34 + 68 * min(1, k * 2), '#e3342f', 9)
  if (k > 0.5) I.line(40, -34, 40 - 80 * (k - 0.5) * 2, -34 + 68 * (k - 0.5) * 2, '#e3342f', 9)
}
export const g2d = (x, y, z, r, name) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
}
// Map projection shared by the 3D relief and the 2D locator.
export const lat0 = 36, lon0 = 137, kx = cos((lat0 * PI) / 180)
export const proj = (lon, lat) => [(lon - lon0) * kx, -(lat - lat0)]
export function relief(p) {
  const g = group(p)
  const sea = plate(g, basic('#2c6fb3'), 0, -0.02, 0, 60, 60, true)
  const land = pmat('painted_plaster_wall', { tint: '#ffe7b0', bump: 0.6 })
  for (const ring of japan.rings) {
    const shape = new T.Shape(ring.map(([lo, la]) => new T.Vector2((lo - lon0) * kx, (la - lat0))))
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false })
    const m = mesh(geo, land, g)
    m.rotation.x = -PI / 2
    const edge = new T.LineSegments(new T.EdgesGeometry(geo, 30), new T.LineBasicMaterial({ color: '#3a2a3a' }))
    m.add(edge)
  }
  return g
}
export function locator(x0, y0, w, pins, k = 1) {
  // pins: [[lon, lat, label]]
  if (k <= 0) return
  const lon = [128.5, 146.5], lat = [30.5, 46]
  const sx = w / ((lon[1] - lon[0]) * kx),
    hgt = (lat[1] - lat[0]) * sx
  I.fade(k)
  I.box(x0 - 8, y0 - 8, w + 16, hgt + 16, '#1d3d74ee', 4, K, 14)
  const c = I.ctx()
  for (const ring of japan.rings) {
    c.beginPath()
    ring.forEach(([lo, la], i) => {
      const X = x0 + (lo - lon[0]) * kx * sx,
        Y = y0 + (lat[1] - la) * sx
      i ? c.lineTo(X, Y) : c.moveTo(X, Y)
    })
    c.closePath()
    c.fillStyle = '#f1dfb4'
    c.fill()
    c.lineWidth = 1.4
    c.strokeStyle = K
    c.stroke()
  }
  for (const [lo, la, label, kk = 1] of pins) {
    if (kk <= 0) continue
    const X = x0 + (lo - lon[0]) * kx * sx,
      Y = y0 + (lat[1] - la) * sx
    I.circle(X, Y, 5 + 7 * (1 - kk), RED, 3)
    I.label(label, X - 6, Y + 22, 140, 17, '#ffffff', 5, K)
  }
  I.end()
}
// Japan silhouette (Natural Earth) drawn large in screen space, filled by a south-west to
// north-east sweep. Illustrative only: it marks no store locations.
export function japanSweep(cx, cy, w, k, alpha = 1) {
  if (alpha <= 0) return
  const lon = [128.5, 146.5], lat = [30.5, 46]
  const sx = w / ((lon[1] - lon[0]) * kx), hgt = (lat[1] - lat[0]) * sx
  const x0 = cx - w / 2, y0 = cy - hgt / 2
  const c = I.ctx()
  const P = ([lo, la]) => [x0 + (lo - lon[0]) * kx * sx, y0 + (lat[1] - la) * sx]
  c.save()
  c.globalAlpha *= alpha
  for (const pass of [0, 1]) {
    c.beginPath()
    for (const ring of japan.rings) ring.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p))))
    if (pass === 0) {
      c.fillStyle = '#f1dfb4'
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = K
      c.stroke()
    } else {
      c.save()
      c.clip()
      // sweep along the archipelago's long axis
      const r = (w + hgt) * k
      const g = c.createRadialGradient(x0 + 0.05 * w, y0 + hgt, 0, x0 + 0.05 * w, y0 + hgt, max(1, r))
      g.addColorStop(0, '#e3342fee')
      g.addColorStop(0.92, '#e3342fee')
      g.addColorStop(1, '#e3342f00')
      c.fillStyle = g
      c.fillRect(x0 - 20, y0 - 20, w + 40, hgt + 40)
      c.restore()
    }
  }
  c.restore()
}

export function mapCredit(x = 528, y = 950) {
  I.label('Map data: Natural Earth', x - 70, y, 150, 13, '#ffffff', 3, K)
}
