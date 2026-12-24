// Hero props for "The Sign That Nearly Started a War": the split-flap sign with its crank, and the duck.
import * as T from 'three'
import { paint, canvasTexture } from './toonOutlineShader.js'
import { solid } from './environmentLayers.js'

export const SIGN = { at: [-0.08, 0, 0.3], w: 1.86, h: 1.14, y: 1.58, depth: 0.3, crank: { x: 1.17, y: 1.62, z: -0.3, r: 0.24 } }
const CARD = { w: 0.53, h: 0.86, gap: 0.045 }

// All ten numerals live in one strip, so a flip only moves texture coordinates.
const numerals = () => canvasTexture(2560, 416, (c, w, h) => {
  const s = w / 10
  c.textAlign = 'center'
  for (let n = 0; n < 10; n++) {
    const x = n * s, g = c.createLinearGradient(0, 0, 0, h)
    for (const [o, k] of [[0, '#453f4b'], [0.49, '#332e39'], [0.5, '#3e3844'], [1, '#2c2832']]) g.addColorStop(o, k)
    c.fillStyle = g
    c.fillRect(x, 0, s, h)
    c.font = '800 368px Montserrat'
    c.fillStyle = '#fff3d6'
    c.save()
    c.translate(x + s / 2, h / 2)
    c.scale(Math.min(1, (s * 0.84) / c.measureText(String(n)).width), 1)
    c.fillText(String(n), 0, 131)
    c.restore()
    c.fillStyle = 'rgba(20,14,20,.95)' // the split
    c.fillRect(x, h / 2 - 4, s, 8)
  }
})
const plank = (P, seed) => canvasTexture(512, 128, (c, w, h) => {
  c.fillStyle = '#a86f3c'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 15; i++) {
    const y = ((i * 37 + seed * 53) % 128) + 0.5
    c.strokeStyle = i % 3 ? 'rgba(86,48,20,.28)' : 'rgba(255,214,150,.22)'
    c.lineWidth = 1.5 + (i % 4)
    c.beginPath()
    c.moveTo(0, y)
    c.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 6, w, y + 2)
    c.stroke()
  }
})

// One half of a numeral card. Upper halves hang above the hinge, lower halves below it.
function half(material, upper) {
  const geo = new T.PlaneGeometry(CARD.w, CARD.h / 2).translate(0, (upper ? 1 : -1) * CARD.h / 4, 0), m = new T.Mesh(geo, material), uv = geo.attributes.uv, u0 = [0, 1, 0, 1]
  m.userData = { outline: false, show(n) {
    if (m.userData.n === n) return
    m.userData.n = n
    for (let i = 0; i < 4; i++) uv.setX(i, (n + 0.012 + u0[i] * 0.976) / 10)
    uv.needsUpdate = true
  } }
  for (let i = 0; i < 4; i++) uv.setY(i, (upper ? 0.5 : 0) + (i < 2 ? 0.5 : 0))
  return m
}

// The rivals read it from the side and from behind, but the camera never goes there, so only the front has numerals.
export function flapSign(P) {
  const g = new T.Group(), wood = (seed, shade = '#8f7a78') => paint({ lit: '#fff3df', mid: '#f3e2cd', shade, map: plank(P, seed) }),
    { w, h, y, depth, crank: K } = SIGN, face = depth / 2, E = 0.075
  for (const x of [-0.66, 0.66]) {
    solid(g, new T.BoxGeometry(0.13, y - h / 2 + 0.05, 0.13), wood(2), P, { at: [x, (y - h / 2) / 2, 0] })
    solid(g, new T.BoxGeometry(0.2, 0.1, 0.86), wood(3), P, { at: [x, 0.05, 0] })
  }
  solid(g, new T.BoxGeometry(w - 0.04, h - 0.04, depth - 0.1), paint({ mid: '#2a2029', flat: true }), P, { at: [0, y, -0.03], crease: false })
  for (const s of [-1, 1]) {
    solid(g, new T.BoxGeometry(w, E, depth), wood(4 + s), P, { at: [0, y + s * (h / 2 - E / 2), 0] })
    solid(g, new T.BoxGeometry(E, h - E * 2, depth), wood(8 + s), P, { at: [s * (w / 2 - E / 2), y, 0] })
    for (const t of [-1, 1]) solid(g, new T.SphereGeometry(0.021, 10, 8), paint({ lit: P.goldLit, mid: P.gold, shade: P.goldShade }), null, { at: [s * (w / 2 - E / 2), y + t * (h / 2 - E / 2), face], cast: false })
  }
  const strip = paint({ map: numerals(), flat: true }), digits = [-1, 0, 1].map((i) => {
    const d = new T.Group(), flap = new T.Group(), top = half(strip, true), low = half(strip, false), front = half(strip, true), back = half(strip, false)
    back.geometry.rotateX(Math.PI) // reads upright once the flap has fallen
    flap.position.z = 0.012
    flap.add(front, back)
    d.add(top, low, flap)
    d.position.set(i * (CARD.w + CARD.gap), y, face - 0.045)
    g.add(d)
    return { top, low, front, back, flap }
  })
  // Side crank, turning in the plane of the picture so its circle reads.
  const iron = paint({ lit: '#f1f4f8', mid: '#c3cad4', shade: '#828a98' }), crank = new T.Group()
  solid(g, new T.BoxGeometry(0.16, 0.24, 0.26), wood(12), P, { at: [w / 2 + 0.07, K.y, K.z + 0.06] })
  solid(crank, new T.CylinderGeometry(0.052, 0.052, 0.12, 16).rotateX(Math.PI / 2), iron, P)
  solid(crank, new T.BoxGeometry(K.r + 0.05, 0.075, 0.035).translate(K.r / 2, 0, 0.045), iron, P)
  solid(crank, new T.CylinderGeometry(0.085, 0.075, 0.13, 16).rotateX(Math.PI / 2), paint({ lit: '#ff7a5c', mid: '#e0473a', shade: '#9c2a28' }), P, { at: [K.r, 0, 0.11] })
  crank.position.set(K.x, K.y, K.z)
  g.add(crank)
  return {
    group: g,
    // from and to are whole numbers; fall runs 0 (old number) to 1 (flap down). Only numerals that differ turn.
    show(from, to = from, fall = 1) {
      const [a, b] = [from, to].map((n) => String(n).padStart(3, '0'))
      digits.forEach((d, i) => {
        const p = a[i] === b[i] ? 1 : fall
        d.top.userData.show(+b[i])
        d.low.userData.show(+(p >= 1 ? b[i] : a[i]))
        d.front.userData.show(+a[i])
        d.back.userData.show(+b[i])
        d.flap.rotation.x = Math.min(1, p) * Math.PI
      })
    },
    turn(angle) { crank.rotation.z = angle },
    // World position of the handle, for the hand that holds it.
    handle(angle) { return [g.position.x + K.x + Math.cos(angle) * K.r, g.position.y + K.y + Math.sin(angle) * K.r, g.position.z + K.z + 0.11] },
  }
}

// A mallard-type dabbling duck, sitting. Faces +x; about half a head tall. y = 0 is its belly.
export function duck(P) {
  const g = new T.Group(), head = new T.Group(),
    ball = (parent, [x, y, z], [a, b, c], [lit, mid, shade], opt = {}) => {
      const m = solid(parent, new T.SphereGeometry(1, 28, 18).scale(a, b, c), paint({ lit, mid, shade }), opt.ink === false ? null : P, { at: [x, y, z], crease: false, cast: opt.cast })
      return m
    }
  const tan = ['#dfc6a0', '#c3a47c', '#8b6d57'], chest = ['#a8683f', '#8a4e2f', '#5a3024'], green = ['#6bb262', '#3d8a4a', '#235a3a'], bill = ['#ffd06a', '#f2a52e', '#b87420']
  const tail = solid(g, new T.ConeGeometry(0.075, 0.2, 12).scale(1, 1, 0.75), paint({ lit: '#fff8ea', mid: '#f0e4d2', shade: '#a99a98' }), P, { at: [-0.3, 0.2, 0], crease: false })
  tail.rotation.z = 1.05
  ball(g, [0, 0.145, 0], [0.285, 0.15, 0.17], tan)
  ball(g, [0.15, 0.17, 0], [0.145, 0.135, 0.15], chest)
  for (const s of [-1, 1]) ball(g, [-0.05, 0.175, s * 0.13], [0.19, 0.085, 0.055], ['#cbb08e', '#a88a69', '#6e5649'])
  ball(head, [0, 0, 0], [0.062, 0.12, 0.062], green, { ink: true })
  ball(head, [0, -0.045, 0], [0.072, 0.02, 0.072], ['#ffffff', '#f7f1e6', '#c9bfc2'], { ink: false })
  ball(head, [0.02, 0.135, 0], [0.112, 0.1, 0.098], green)
  ball(head, [0.145, 0.115, 0], [0.085, 0.026, 0.055], bill)
  for (const s of [-1, 1]) {
    ball(head, [0.055, 0.165, s * 0.082], [0.025, 0.028, 0.018], ['#ffffff', '#ffffff', '#ffffff'], { ink: false, cast: false })
    ball(head, [0.063, 0.167, s * 0.095], [0.014, 0.017, 0.012], [P.ink, P.ink, P.ink], { ink: false, cast: false })
  }
  head.position.set(0.2, 0.285, 0)
  g.add(head)
  // turn: head yaw in radians. nod: 0 to 1. wag: tail swing.
  g.userData.pose = ({ turn = 0, nod = 0, wag = 0 } = {}) => { head.rotation.set(0, turn, -nod * 0.5); tail.rotation.y = wag }
  return g
}

// Something overhead that is never seen, only its shadow. The outline lies flat, so the deck receives it undistorted.
export function duckShadow(toSun) {
  const g = new T.Group(), hidden = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }),
    flat = (pts, curve) => {
      const s = new T.Shape()
      s.moveTo(...pts[0])
      curve ? s.splineThru([...pts.slice(1), pts[0]].map((p) => new T.Vector2(...p))) : pts.slice(1).forEach((p) => s.lineTo(...p))
      const m = new T.Mesh(new T.ShapeGeometry(s, 10).rotateX(Math.PI / 2), hidden) // +y of the outline becomes +z, toward the camera
      m.castShadow = true
      m.userData.outline = false
      return m
    },
    body = flat([[0, 0.62], [0.055, 0.56], [0.06, 0.44], [0.05, 0.32], [0.13, 0.14], [0.13, -0.1], [0.06, -0.26], [0.11, -0.4], [-0.11, -0.4], [-0.06, -0.26], [-0.13, -0.1], [-0.13, 0.14], [-0.05, 0.32], [-0.06, 0.44], [-0.055, 0.56]], true),
    wings = [-1, 1].map((s) => flat([[s * 0.06, 0.2], [s * 0.34, 0.24], [s * 0.62, 0.06], [s * 0.74, -0.16], [s * 0.5, -0.1], [s * 0.3, -0.12], [s * 0.06, -0.1]], false))
  g.add(body, ...wings)
  const HEIGHT = 4
  return {
    group: g,
    // Puts the shadow's centre at (x, z) on the deck, heading by angle, wings opened by beat (0 to 1).
    cast(x, z, heading, beat, size = 1) {
      const k = HEIGHT / toSun.y
      g.position.set(x + toSun.x * k, HEIGHT, z + toSun.z * k)
      g.rotation.y = heading
      g.scale.setScalar(size)
      for (const w of wings) w.scale.x = 0.55 + 0.45 * beat
    },
  }
}
