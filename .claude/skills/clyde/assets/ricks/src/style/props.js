// Everything that stands on the bridge or is carried across it. The flap sign and the ducks are in signProps.js.
import * as T from 'three'
import { paint, canvasTexture } from './toonOutlineShader.js'
import { TAU, disc, line, rnd, wash } from './brush.js'
import { solid } from './environmentLayers.js'


const v2 = (list) => list.map((p) => new T.Vector2(...p))
const brass = (P) => paint({ lit: P.goldLit, mid: P.gold, shade: P.goldShade })
const tin = (P) => paint({ lit: '#f7fafd', mid: '#c3cbd8', shade: '#7b859a' })

// A toasting fork standing on its butt, 3.86 long. y = 0 is the ground end.
export function makeFork(P) {
  const g = new T.Group(), wood = paint({ lit: '#d9a748', mid: P.shaft, shade: '#6f4c1b' }), s = new T.Shape()
  solid(g, new T.CylinderGeometry(0.036, 0.036, 3, 10), wood, P, { at: [0, 1.5, 0], crease: false })
  solid(g, new T.SphereGeometry(0.06, 14, 10), wood, P, { at: [0, 0.05, 0], crease: false })
  solid(g, new T.CylinderGeometry(0.055, 0.066, 0.16, 14), brass(P), P, { at: [0, 2.98, 0] })
  s.moveTo(0.032, 0) // the head, drawn from the neck up its right side and back down its left
  s.bezierCurveTo(0.04, 0.2, 0.2, 0.1, 0.21, 0.32)
  for (const x of [0.17, 0, -0.17]) {
    s.lineTo(x + 0.036, 0.75)
    s.quadraticCurveTo(x + 0.03, 0.82, x, 0.82)
    s.quadraticCurveTo(x - 0.03, 0.82, x - 0.036, 0.75)
    if (x > -0.1) { s.lineTo(x - 0.042, 0.36); s.quadraticCurveTo(x - 0.085, 0.27, x - 0.128, 0.36) }
  }
  s.lineTo(-0.21, 0.32)
  s.bezierCurveTo(-0.2, 0.1, -0.04, 0.2, -0.032, 0)
  solid(g, new T.ExtrudeGeometry(s, { depth: 0.03, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 8 }), tin(P), P, { at: [0, 3.03, -0.015], crease: false })
  return g
}

// A round baking tray, seen from the inside. It faces +z with its centre at the origin. All of it is a little in front
// of the origin, so the arm of the man behind it never comes through when it leans.
export function makeTray(P) {
  const g = new T.Group(), r = 0.575, DENT = 0.72, // where the rim is knocked in, in radians from +x
    dent = (geo) => {
      const p = geo.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), k = 1 - 0.1 * Math.exp(-(((Math.atan2(y, x) - DENT) / 0.17) ** 2)) * (Math.hypot(x, y) / r) ** 4
        p.setXY(i, x * k, y * k)
      }
      geo.computeVertexNormals()
      return geo
    },
    face = canvasTexture(768, 768, (c, w) => {
      const n = rnd(4)
      c.scale(w / 2, w / 2)
      c.translate(1, 1)
      disc(c, 0, 0, 1, wash(c, -0.7, -0.7, 0.7, 0.7, '#8d97a9', '#b4bcc9', '#eef2f7')) // the wall: dark where it turns from the sun
      disc(c, 0, 0, 0.83, wash(c, -0.6, -0.6, 0.6, 0.7, '#e3e8ef', '#c6cdd8', '#aab3c2'), 'rgba(70,78,98,.75)', 0.014)
      c.save()
      c.clip()
      c.rotate(-0.6)
      for (const [x, d] of [[-0.42, 0.26], [-0.08, 0.09]]) { c.fillStyle = wash(c, x, 0, x + d, 0, 'rgba(255,255,255,.2)', 'rgba(255,255,255,.75)', 'rgba(255,255,255,.2)'); c.fillRect(x, -1, d, 2) }
      c.restore()
      for (const [x, y, from, long] of [[0.34, 0.36, 0.2, 3.6], [-0.42, 0.3, 1.4, 3], [0.14, -0.46, 3.3, 2.7], [-0.44, -0.36, 2.6, 2]]) { // baked on, around where the rolls sat
        for (let i = 0; i < 16; i++) { const a = from + (i / 15) * long, k = 0.17 + n() * 0.025; disc(c, x + Math.cos(a) * k * 1.1, y + Math.sin(a) * k, 0.014 + 0.026 * Math.sin((i / 15) * Math.PI) * (0.6 + n() * 0.6), 'rgba(126,72,38,.75)') }
        for (let i = 0; i < 4; i++) disc(c, x + n() * 0.5 - 0.25, y + n() * 0.5 - 0.25, 0.012 + n() * 0.014, 'rgba(126,72,38,.6)')
      }
      const [x, y] = [Math.cos(DENT) * 0.84, -Math.sin(DENT) * 0.84] // the dent runs a little way into the tray
      line(c, 'rgba(70,78,98,.8)', 0.022, [[x - 0.13, y - 0.1], [x - 0.09, y + 0.06], [x + 0.08, y + 0.15]])
      line(c, 'rgba(255,255,255,.85)', 0.02, [[x - 0.17, y - 0.08], [x - 0.13, y + 0.09], [x + 0.05, y + 0.19]])
    }),
    dish = new T.LatheGeometry(v2([[1, 0.12], [0.93, 0.08], [0.83, 0.05], [0.001, 0.05]].map(([x, y]) => [x * r, y])), 56).rotateX(Math.PI / 2),
    p = dish.attributes.position
  for (let i = 0; i < p.count; i++) dish.attributes.uv.setXY(i, p.getX(i) / r / 2 + 0.5, p.getY(i) / r / 2 + 0.5)
  solid(g, dent(dish), paint({ map: face, flat: true, side: T.DoubleSide }), null)
  solid(g, dent(new T.TorusGeometry(r * 0.985, 0.034, 10, 64)), tin(P), P, { at: [0, 0, 0.112], crease: false })
  for (const s of [-1, 1]) solid(g, new T.TorusGeometry(0.095, 0.022, 8, 16, Math.PI).rotateZ(-s * Math.PI / 2), tin(P), P, { at: [s * r, -0.02, 0.1], crease: false })
  return g
}

// The two lantern posts and the string of flags between them. Its origin is the middle of the deck between the posts.
export function bunting(P) {
  const g = new T.Group(), iron = paint({ lit: '#7484ab', mid: P.pole, shade: '#252c40' }), swing = [], TOP = 2.86, // the highest point of each crook, where the string is tied
    rope = (x) => 5.62 + 0.58 * (x / TOP) ** 2,
    glass = canvasTexture(384, 96, (c, w, h) => {
      for (let i = 0; i < 6; i++) {
        const x = (i + 0.5) * w / 6, glow = c.createRadialGradient(x, h * 0.58, 2, x, h * 0.58, h * 0.62)
        ;['#fffdf0', '#ffe89a', '#ffbf4d'].forEach((v, k) => glow.addColorStop(k / 2, v))
        c.fillStyle = glow
        c.fillRect(x - w / 12, 0, w / 6, h)
      }
    })
  for (const s of [-1, 1]) {
    const own = s < 0 ? { lit: P.plumLit, mid: P.plum, shade: P.plumShade } : { lit: P.amberLit, mid: P.amber, shade: P.amberShade }, lamp = new T.Group(),
      path = new T.CatmullRomCurve3([[3.34, 0], [3.27, 2.2], [3.17, 4.2], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [TOP + 0.26 * Math.cos((i * Math.PI) / 6), 5.9 + 0.28 * Math.sin((i * Math.PI) / 6)]), [2.6, 5.76]].map(([x, y]) => new T.Vector3(s * x, y, 0)))
    solid(g, new T.TubeGeometry(path, 160, 0.052, 10), iron, P, { crease: false })
    solid(g, new T.CylinderGeometry(0.11, 0.17, 0.34, 8), iron, P, { at: [s * 3.34, 0.17, 0] })
    for (const [x, y] of [[3.325, 0.42], [3.13, 5.1]]) solid(g, new T.SphereGeometry(0.085, 14, 10), brass(P), P, { at: [s * x, y, 0], crease: false })
    solid(lamp, new T.TorusGeometry(0.055, 0.016, 8, 18), brass(P), P, { at: [0, -0.05, 0], crease: false })
    solid(lamp, new T.ConeGeometry(0.27, 0.2, 6), paint(own), P, { at: [0, -0.2, 0] })
    solid(lamp, new T.CylinderGeometry(0.2, 0.155, 0.36, 6), paint({ map: glass, flat: true }), P, { at: [0, -0.48, 0] })
    solid(lamp, new T.CylinderGeometry(0.19, 0.15, 0.07, 6), iron, P, { at: [0, -0.69, 0] })
    solid(lamp, new T.SphereGeometry(0.05, 12, 8), brass(P), P, { at: [0, -0.76, 0], crease: false })
    lamp.position.set(s * 2.6, 5.76, 0)
    g.add(lamp)
    swing.push([lamp, s])
  }
  solid(g, new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const x = (i / 7 - 1) * TOP; return new T.Vector3(x, rope(x), 0) })), 48, 0.016, 5), paint({ mid: P.ink, flat: true }), null)

  // Flags. Each hangs from the string by its top edge, and a slow wave runs down it to the point.
  const W = 0.38, H = 0.54, cloth = (color, trim) => paint({ lit: '#ffffff', mid: '#f0e8ec', shade: '#a88fa6', side: T.DoubleSide, map: canvasTexture(192, 256, (c, w, h) => {
    c.fillStyle = color
    c.fillRect(0, 0, w, h)
    c.fillStyle = trim
    c.fillRect(0, 0, w, h * 0.13)
    line(c, P.ink, 5, [[0, h * 0.13], [w, h * 0.13]])
    line(c, P.ink, 15, [[0, 0], [w, 0], [w / 2, h], [0, 0]])
  }) }), colors = { plum: cloth(P.plum, P.plumLit), amber: cloth(P.amber, P.amberLit), cream: cloth(P.cream, P.creamShade) }
  const flags = Array.from({ length: 11 }, (_, k) => {
    const i = k - 5, geo = new T.PlaneGeometry(1, 1, 4, 6), uv = geo.attributes.uv, grid = Array.from({ length: uv.count }, (_, n) => [uv.getX(n) - 0.5, 1 - uv.getY(n)])
    grid.forEach(([a, b], n) => uv.setX(n, 0.5 + a * (1 - b)))
    const m = solid(g, geo, i % 2 ? (i < 0 ? colors.plum : colors.amber) : colors.cream, null)
    m.frustumCulled = false
    return { geo, grid, i }
  })
  g.userData.tick = (f) => {
    const w = f * 0.11
    for (const [lamp, s] of swing) lamp.rotation.z = Math.sin(w + s) * 0.05
    for (const { geo, grid, i } of flags) {
      const x = i * 0.42, p = geo.attributes.position
      grid.forEach(([a, b], n) => {
        const k = w + i * 0.9 - b * 2.2, X = x + a * W * (1 - b)
        p.setXYZ(n, X + Math.sin(k) * 0.055 * b, rope(X) - b * H, Math.cos(k - a * (1 - b)) * 0.12 * b)
      })
      p.needsUpdate = true
      geo.computeVertexNormals()
    }
  }
  g.userData.tick(0)
  return g
}

// The Captain's cover: two crates. The lid is at y = 1.56, where things can be put down.
export function crates(P) {
  const g = new T.Group(), TONE = [P.woodLit, '#d3a068', '#c9955c'],
    grain = (c, y, w, h, tone, r) => {
      c.fillStyle = tone
      c.fillRect(0, y, w, h)
      for (let i = 0; i < 9; i++) { const q = y + r() * h; line(c, i % 3 ? 'rgba(104,60,28,.26)' : 'rgba(255,232,190,.4)', 2 + r() * 3, [[-9, q], [w * 0.35, q + r() * 10 - 5], [w * 0.7, q + r() * 10 - 5], [w + 9, q + 3]]) }
    },
    wood = (map) => paint({ lit: '#fffaf0', mid: '#f4e6d6', shade: '#93797a', map }),
    tones = TONE.map((tone, k) => wood(canvasTexture(512, 128, (c, w, h) => grain(c, 0, w, h, tone, rnd(k + 31))))),
    front = wood(canvasTexture(512, 384, (c, w) => { // three boards with one loaf stencilled across them
      const r = rnd(40)
      TONE.forEach((tone, k) => grain(c, k * 128, w, 128, tone, r))
      c.translate(w / 2, 186)
      c.fillStyle = P.plum
      c.beginPath()
      c.roundRect(-138, -92, 276, 190, [112, 112, 44, 44])
      c.fill()
      for (const x of [-66, 4, 74]) line(c, TONE[0], 19, [[x + 14, -56], [x - 18, 14]])
    })),
    hemp = { lit: '#f2d99f', mid: '#cfa96c', shade: '#86623a' },
    rope = paint({ ...hemp, map: canvasTexture(384, 64, (c, w, h) => { // the lines meet around the back, so the strands wind along the whole loop
      c.fillStyle = '#ffffff'
      c.fillRect(0, 0, w, h)
      for (let x = -48; x < w; x += 48) line(c, 'rgba(84,48,24,.8)', 9, [[x, 0], [x + 48, h]])
    }) }),
    crate = (w, h, d, loaf) => {
      const b = new T.Group(), t = 0.05, row = (h - t) / 3, high = row - 0.035,
        board = (geo, at, k) => solid(b, geo, tones[k] ?? front, P, { at })
      solid(b, new T.BoxGeometry(w - 0.09, h - 0.06, d - 0.09), paint({ mid: '#4a2c22', flat: true }), null, { at: [0, h / 2 - 0.02, 0] }) // the dark inside, between the boards
      for (let i = 0; i < 3; i++) {
        const y = row * (i + 0.5), geo = new T.BoxGeometry(w - 0.02, high, t), uv = geo.attributes.uv
        if (loaf) for (let n = 0; n < uv.count; n++) uv.setY(n, (i + uv.getY(n)) / 3)
        board(geo, [0, y, d / 2 - t / 2 - 0.02], loaf ? 3 : i)
        for (const s of [-1, 1]) board(new T.BoxGeometry(t, high, d - 0.1), [s * (w / 2 - t / 2), y, 0], i)
        board(new T.BoxGeometry(w + 0.02, t, d / 3 - 0.012), [0, h - t / 2, (i - 1) * (d / 3)], (i + 1) % 3)
      }
      for (const s of [-1, 1]) {
        board(new T.BoxGeometry(h - t, 0.11, 0.03).rotateZ(Math.PI / 2), [s * (w / 2 - 0.055), (h - t) / 2, d / 2 - 0.01], 1)
        solid(b, new T.TorusGeometry(0.13, 0.026, 8, 18, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).rotateZ(s * 0.8), rope, P, { at: [s * w / 2, h * 0.66, 0], crease: false })
        for (const z of [-0.13, 0.13]) solid(b, new T.SphereGeometry(0.039, 12, 8), paint(hemp), P, { at: [s * (w / 2 + 0.01), h * 0.66, z], crease: false })
      }
      g.add(b)
      return b
    }
  crate(1.14, 0.8, 0.8).position.z = 0.02
  const top = crate(0.98, 0.76, 0.66, true)
  top.position.set(0.02, 0.8, 0.09)
  top.rotation.y = -0.05
  return g
}

// The Warden's cover: a storage jar, 1.2 tall and 0.86 wide, with a lid he can sit on.
export function jar(P) {
  const g = new T.Group(), clay = { lit: '#fff1e4', mid: '#f6e2d6', shade: '#96706e' },
    body = new T.SplineCurve(v2([[0.28, 0], [0.36, 0.13], [0.43, 0.38], [0.43, 0.62], [0.375, 0.84], [0.29, 0.97], [0.285, 1.03], [0.32, 1.09]])).getSpacedPoints(30),
    map = canvasTexture(1024, 512, (c, w, h) => {
      const r = rnd(9)
      c.fillStyle = P.clay
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 26; i++) { const y = r() * h, x = r() * w; line(c, i % 2 ? 'rgba(255,205,170,.22)' : 'rgba(110,44,26,.16)', 3 + r() * 5, [[x, y], [x + 90 + r() * 160, y + 2]]) } // marks of the wheel
      const y = h * 0.36, b = h * 0.2
      c.fillStyle = P.cream
      c.fillRect(0, y, w, b)
      for (let i = 0; i < 16; i++) { const x = (i + 0.5) * w / 16; c.fillStyle = i % 2 ? P.amber : P.navy; c.beginPath(); c.moveTo(x - 27, y + b - 12); c.lineTo(x, y + 14); c.lineTo(x + 27, y + b - 12); c.fill() }
      for (const q of [y, y + b]) line(c, P.ink, 5, [[-9, q], [w + 9, q]])
    })
  solid(g, new T.LatheGeometry(body, 48), paint({ ...clay, map }), P, { crease: false })
  const bare = paint({ lit: P.clayLit, mid: P.clay, shade: P.clayShade })
  solid(g, new T.CylinderGeometry(0.335, 0.35, 0.07, 48, 1, true), bare, P, { at: [0, 0.035, 0] }) // the foot. Its upright side keeps the ink above the floor
  for (const s of [-1, 1]) solid(g, new T.TorusGeometry(0.1, 0.032, 8, 18, Math.PI * 1.15).rotateZ((s < 0 ? 0.425 : -0.575) * Math.PI), bare, P, { at: [s * 0.33, 0.87, 0], crease: false })
  const top = canvasTexture(256, 256, (c, w) => {
    c.fillStyle = P.woodLit
    c.fillRect(0, 0, w, w)
    for (const y of [64, 128, 192]) line(c, 'rgba(90,50,24,.75)', 5, [[0, y], [w, y]])
  })
  solid(g, new T.CylinderGeometry(0.38, 0.38, 0.1, 40), paint({ lit: P.woodLit, mid: P.wood, shade: P.woodShade }), P, { at: [0, 1.14, 0] })
  solid(g, new T.CircleGeometry(0.372, 40).rotateX(-Math.PI / 2), paint({ map: top, flat: true }), null, { at: [0, 1.193, 0], cast: false })
  return g
}

// A visitor on the wall, side on and looking left. pose({ grow, sway }): grow is 0 while it is tucked in its shell and 1
// when it is out, and may overshoot to about 1.45. sway waves the eyes about.
export function snail(P, shell) {
  const g = new T.Group(), all = new T.Group(), foot = new T.Group(), neck = new T.Group(), skin = paint({ lit: '#ffe9c6', mid: '#efc79b', shade: '#ab7a63' }), R = 0.27,
    ball = (parent, at, [a, b, c], material) => solid(parent, new T.SphereGeometry(1, 24, 16).scale(a, b, c), material, P, { at, crease: false }),
    curl = (t) => [0.35 + t * TAU * 2.15, 0.97 * (1 - t) ** 0.85], at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r],
    map = canvasTexture(384, 384, (c, w) => {
      const turn = Array.from({ length: 90 }, (_, i) => curl(i / 90))
      c.fillStyle = '#ffffff'
      c.fillRect(0, 0, w, w)
      c.scale(w / 2, w / 2)
      c.translate(1, 1)
      line(c, 'rgba(96,44,70,.2)', 0.17, turn.map(([a, r]) => at(a, Math.max(0, r - 0.09))))
      for (let i = 2; i < 44; i += 4) { const [a, r] = turn[i]; line(c, 'rgba(96,44,70,.28)', 0.035, [at(a, r * 0.94), at(a + 0.16, r * 0.62)]) }
      line(c, P.ink, 0.07, turn.map(([a, r]) => at(a, r)))
      c.rotate(0.5) // the mouth of the shell, where the neck comes out
      c.beginPath()
      c.ellipse(0.93, 0, 0.23, 0.4, 0, 0, TAU)
      for (const [color, width] of [[P.ink, 0.2], ['#fff3dc', 0.1]]) { c.strokeStyle = color; c.lineWidth = width; c.stroke() }
      c.fillStyle = '#5a3040'
      c.fill()
    }),
    dome = new T.SphereGeometry(1, 32, 24), p = dome.attributes.position
  for (let i = 0; i < p.count; i++) dome.attributes.uv.setXY(i, p.getX(i) / 2 + 0.5, p.getY(i) / 2 + 0.5)
  const house = solid(all, dome.scale(R, R, R * 0.62), paint({ ...shell, map }), P, { crease: false })
  ball(foot, [0.02, 0.05, 0], [0.42, 0.055, 0.12], skin)
  const throat = solid(neck, new T.CylinderGeometry(0.062, 0.085, 0.34, 14).translate(0, 0.17, 0), skin, P, { crease: false })
  throat.rotation.z = -0.5
  ball(neck, [0.18, 0.32, 0], [0.115, 0.1, 0.095], skin)
  const smile = solid(neck, new T.TorusGeometry(0.05, 0.01, 6, 12, 2).rotateZ(3.6), paint({ mid: P.ink, flat: true }), null, { at: [0.2, 0.32, -0.093], cast: false })
  smile.rotation.y = -0.35
  const eyes = [[0.12, 0.2], [0.23, -0.2]].map(([x, tilt]) => {
    const e = new T.Group()
    solid(e, new T.CylinderGeometry(0.016, 0.02, 0.19, 8).translate(0, 0.095, 0), skin, P, { crease: false })
    ball(e, [0, 0.21, 0], [0.056, 0.056, 0.05], paint({ lit: '#ffffff', mid: '#ffffff', shade: '#d9cfd8' }))
    solid(e, new T.SphereGeometry(0.029, 12, 8), paint({ mid: P.ink, flat: true }), null, { at: [0.018, 0.21, -0.036], cast: false })
    e.position.set(x, 0.39, 0)
    neck.add(e)
    return [e, tilt]
  })
  neck.position.y = 0.05
  all.add(foot, neck)
  all.rotation.y = Math.PI
  g.add(all)
  g.userData.pose = ({ grow = 1, sway = 0 } = {}) => {
    const k = Math.max(0.02, Math.min(1, grow))
    foot.visible = neck.visible = grow > 0.02
    foot.scale.set(k, k, 1)
    neck.position.x = 0.24 * k
    neck.scale.set(k, Math.max(0.02, grow), k)
    house.position.y = R + 0.05 * grow - 0.01 // it lifts its shell to come out
    house.rotation.z = 0.12 * (grow - 1)
    for (const [e, tilt] of eyes) e.rotation.z = tilt + sway * 2
  }
  g.userData.pose()
  return g
}
