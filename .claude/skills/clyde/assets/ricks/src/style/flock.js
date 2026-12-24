// The ducks behind the number: one that can land and eat, a river full of painted ones, and a wing across the lens.
// Everything here is a pure function of what it is told, so frames can render in any order.
import * as T from 'three'
import { paint, canvasTexture, figureEdge } from './toonOutlineShader.js'
import { solid } from './environmentLayers.js'
import { duck } from './signProps.js'
import { CAMERA, PALETTE } from './styleTokens.js'
import { rand } from '../world.js'

const { PI, sin, cos, max, min, hypot } = Math, lerp = T.MathUtils.lerp
// lit, mid, shade, as on the 3D duck. The speculum is the blue wing bar every mallard has.
const TAN = ['#dfc6a0', '#c3a47c', '#8b6d57'], CHEST = ['#a8683f', '#8a4e2f', '#5a3024'], GREEN = ['#6bb262', '#3d8a4a', '#235a3a'], BILL = ['#ffd06a', '#f2a52e', '#b87420'],
  WING = ['#cbb08e', '#a88a69', '#6e5649'], QUILL = ['#94775e', '#7a5f4e', '#5b453f'], CREAM = ['#fff8ea', '#f0e4d2', '#c9b8a8'], FOOT = ['#ffb45a', '#f28c2a', '#b85f1c'], BAR = '#4a72bd'

// ---- the duck that stops a war ----
const LEG = 0.13, SPAN = 0.6, THICK = 0.012, NS = 36, NC = 5, QUILLS = 6
// One spread wing, bent afresh for every pose. Its two skins never share a vertex, so Clyde's hull uses the live shape.
function spreadWing(P) {
  const geo = new T.BufferGeometry(), row = NC + 1, skin = (NS + 1) * row, uv = [], index = [], quad = (a, b, c, d) => index.push(a, b, c, b, d, c),
    map = canvasTexture(1024, 256, (c, w, h) => {
      for (const [x0, base, quill, edge] of [[0, WING[1], QUILL[1], '#e9d6b8'], [w / 2, CREAM[1], '#cdb99f', '#8b7567']]) {
        const W = w / 2
        c.fillStyle = base
        c.fillRect(x0, 0, W, h)
        c.fillStyle = quill
        c.fillRect(x0, h * 0.42, W, h)
        if (!x0) { c.fillStyle = '#fff6e4'; c.fillRect(W * 0.08, h * 0.4, W * 0.42, h * 0.36); c.fillStyle = BAR; c.fillRect(W * 0.1, h * 0.47, W * 0.38, h * 0.22) }
        c.strokeStyle = edge
        c.lineWidth = 7
        for (let i = 1; i < QUILLS; i++) { c.beginPath(); c.moveTo(x0 + (i / QUILLS) * W, h * 0.42); c.lineTo(x0 + (i / QUILLS) * W, h); c.stroke() }
      }
    })
  for (const under of [0, 1]) for (let i = 0; i <= NS; i++) for (let j = 0; j <= NC; j++) uv.push(0.002 + (i / NS) * 0.496 + under * 0.5, 1 - j / NC)
  for (let i = 0; i < NS; i++) {
    for (let j = 0; j < NC; j++) {
      const a = i * row + j
      quad(a, a + 1, a + row, a + row + 1)
      quad(skin + a, skin + a + row, skin + a + 1, skin + a + row + 1)
    }
    for (const j of [0, NC]) { const a = i * row + j, b = a + row; j ? quad(a, a + skin, b, b + skin) : quad(a, b, a + skin, b + skin) }
  }
  for (let j = 0; j < NC; j++) for (const i of [0, NS]) { const a = i * row + j; i ? quad(a, a + 1, a + skin, a + skin + 1) : quad(a, a + skin, a + 1, a + skin + 1) }
  geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(skin * 6), 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  // fold draws it in against the body, beat swings it: +1 over the back, -1 below the belly.
  geo.userData.bend = (fold, beat) => {
    const p = geo.attributes.position, long = SPAN * (1 - 0.72 * fold), sweep = 1.25 * fold
    let y = 0, z = 0
    for (let i = 0; i <= NS; i++) {
      const s = i / NS, a = 0.12 + beat * (1.15 - 0.55 * s) * (1 - fold), out = s ** 3 * 0.13,
        chord = 0.31 * Math.sqrt(max(0.02, 1 - s ** 5)), notch = 0.045 * s * (1 - Math.abs(sin(s * QUILLS * PI))) // a scallop per feather, deeper toward the tip
      if (i) { y += (sin(a) * long) / NS; z += (cos(a) * long) / NS }
      for (let j = 0; j <= NC; j++) {
        const x = 0.12 - out - (j / NC) * (chord - notch) * (1 - 0.35 * fold), X = x * cos(sweep) - z * sin(sweep), Z = x * sin(sweep) * 0.3 + z * cos(sweep), Y = y - (j / NC) * chord * 0.7 * fold, k = i * row + j // closing, it also tips down onto the flank
        p.setXYZ(k, X, Y + cos(a) * THICK, Z - sin(a) * THICK)
        p.setXYZ(k + skin, X, Y - cos(a) * THICK, Z + sin(a) * THICK)
      }
    }
    p.needsUpdate = true
    geo.computeVertexNormals()
  }
  geo.userData.bend(0, 0)
  return [geo, paint({ lit: '#fffaf0', mid: '#f3e8dc', shade: '#ac9696', map })]
}

// The sitting duck with working wings, legs and neck. y = 0 is its belly, or its soles once the legs are out.
export function heroDuck(P) {
  const g = new T.Group(), all = new T.Group(), body = duck(P), [, , , ...rest] = body.children, head = rest.pop(), pads = rest,
    orange = paint({ lit: FOOT[0], mid: FOOT[1], shade: FOOT[2] }), up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), ankle = new T.Vector3(),
    // Stretches a unit-long mesh between two points.
    reach = (m, from, to) => { m.position.copy(from).lerp(to, 0.5); b.copy(to).sub(from); m.scale.y = b.length(); m.quaternion.setFromUnitVectors(up, b.normalize()) }
  g.add(all)
  all.add(body)
  const wings = [-1, 1].map((s) => {
    const m = solid(body, ...spreadWing(P), P, { at: [0.02, 0.23, s * 0.1], crease: false })
    m.scale.z = s
    m.frustumCulled = false // it outgrows the bounds it was built with
    return m
  })
  const web = new T.Shape([[-0.045, 0.012], [0.1, 0.082], [0.094, 0.036], [0.14, 0], [0.094, -0.036], [0.1, -0.082], [-0.045, -0.012]].map((p) => new T.Vector2(...p))),
    legs = [-1, 1].map((s) => ({
      s, shin: solid(all, new T.CylinderGeometry(0.021, 0.021, 1, 10), orange, P, { crease: false }),
      foot: solid(all, new T.ExtrudeGeometry(web, { depth: 0.024, bevelEnabled: false }).rotateX(-PI / 2).translate(0.045, 0, 0), orange, P, { crease: false }),
    })),
    neck = solid(body, new T.SphereGeometry(0.5, 20, 14).scale(0.17, 1.3, 0.17), paint({ lit: CHEST[0], mid: CHEST[1], shade: CHEST[2] }), P, { crease: false }),
    jaw = solid(head, new T.SphereGeometry(1, 20, 12).scale(0.075, 0.018, 0.048).translate(0.07, 0, 0), paint({ lit: '#f2a52e', mid: '#d98a22', shade: '#9a5c18' }), P, { at: [0.075, 0.104, 0], crease: false }),
    skull = head.children[2], home = head.position.clone()
  g.userData.pose = ({ fold = 1, beat = 0, legs: out = 0, turn = 0, nod = 0, peck = 0, chew = 0, wag = 0, squash = 0 } = {}) => {
    const air = out * (1 - fold) * (1 - squash), // still braking: chest up, toes up, feet thrown forward
      lift = LEG * out, pitch = 0.5 * air - 0.42 * peck
    all.scale.set(1 + 0.24 * squash, 1 - 0.4 * squash, 1 + 0.24 * squash)
    body.position.y = lift
    body.rotation.z = pitch
    body.userData.pose({ turn, nod, wag })
    // The bill comes down to the ground just ahead of the toes, wherever the body is.
    const s = peck * peck * (3 - 2 * peck), tx = 0.38, ty = 0.262 - lift
    head.position.set(lerp(home.x, tx * cos(pitch) + ty * sin(pitch), s), lerp(home.y, ty * cos(pitch) - tx * sin(pitch), s), 0)
    head.rotation.z -= pitch * (0.8 + 0.2 * s) + 1.75 * s
    neck.visible = peck > 0.02
    if (neck.visible) reach(neck, a.set(0.12, 0.17, 0), head.position)
    jaw.visible = chew > 0
    jaw.rotation.z = -0.45 * chew
    skull.scale.set(1, 1 + 0.06 * chew, 1 + 0.16 * chew)
    pads.forEach((m) => { m.visible = fold > 0.6 })
    wings.forEach((m) => { m.visible = fold < 0.9; if (m.visible) m.geometry.userData.bend(fold, beat) })
    for (const { s: side, shin, foot } of legs) {
      shin.visible = foot.visible = out > 0
      if (!out) continue
      foot.position.set(0.13 * air - 0.035 + side * 0.04, 0, side * 0.085) // the heel is the pivot, so it never sinks. One foot leads, so a side view shows two
      foot.rotation.set(0, -side * 0.35, 0.75 * air)
      foot.scale.setScalar(0.4 + 0.6 * out)
      reach(shin, a.set(side * 0.03, lift + 0.05, side * 0.07), ankle.set(foot.position.x + 0.025, 0.02, side * 0.085))
    }
  }
  g.userData.pose()
  return g
}

// ---- painted ducks ----
// A drawing is a list of parts. The first pass inks round all of them, the second fills them, so inner lines stay fine.
const dy = ([lit, mid, shade], lo, hi) => (c) => {
  const g = c.createLinearGradient(0, hi, 0, lo) // lit from above, so a mirrored duck is still lit correctly
  g.addColorStop(0.1, lit)
  g.addColorStop(0.45, mid)
  g.addColorStop(1, shade)
  return g
}
const oval = (x, y, rx, ry, col, rot = 0, bare = false) => {
  const path = new Path2D()
  path.ellipse(x, y, rx, ry, rot, 0, PI * 2)
  return { path, bare, fill: Array.isArray(col) ? dy(col, y - ry, y + ry) : () => col }
}
const shape = (pts, col, curve = true) => {
  const path = new Path2D(), n = pts.length, ys = pts.map((p) => p[1]), mid = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]
  path.moveTo(...(curve ? mid(0) : pts[0]))
  for (let i = 1; i <= n; i++) curve ? path.quadraticCurveTo(...pts[i % n], ...mid(i)) : path.lineTo(...pts[i % n])
  path.closePath()
  return { path, fill: Array.isArray(col) ? dy(col, min(...ys), max(...ys)) : () => col }
}
const turned = (parts, x, y, angle) => parts.map((p) => ({ ...p, m: new DOMMatrix().translate(x, y).rotate((angle * 180) / PI).translate(-x, -y).multiply(p.m ?? new DOMMatrix()) }))
function inked(c, P, parts, contour, inner) {
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = P.ink
  for (const pass of [0, 1]) for (const { path, fill, m, bare } of parts) {
    if (bare && !pass) continue
    c.save()
    if (m) c.transform(m.a, m.b, m.c, m.d, m.e, m.f)
    c.lineWidth = pass ? inner : contour * 2
    if (pass) { c.fillStyle = fill(c); c.fill(path) }
    if (!bare) c.stroke(path)
    c.restore()
  }
}
// One open wing from a shoulder: flight feathers fanned from trailing edge (angle a) to tip (angle b), then coverts.
function openWing(x, y, long, a, b, n = 6, under = false) {
  const parts = [], [quill, cover] = under ? [CREAM, TAN] : [QUILL, WING]
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), t = lerp(a, b, u), l = long * (0.62 + 0.38 * u), w = long * 0.13, X = x + cos(b) * long * 0.28 * u, Y = y + sin(b) * long * 0.28 * u
    parts.push(...turned([shape([[X, Y - w], [X + l * 0.75, Y - w], [X + l * 0.86, Y], [X + l * 0.75, Y + w], [X, Y + w]], quill)], X, Y, t))
  }
  if (!under) parts.push(...turned([{ ...shape([[x, y - long * 0.09], [x + long * 0.42, y - long * 0.09], [x + long * 0.42, y + long * 0.09], [x, y + long * 0.09]], BAR) }], x, y, lerp(a, b, 0.42)))
  parts.push(...turned([oval(x + long * 0.22, y, long * 0.31, long * 0.15, cover)], x, y, lerp(a, b, 0.78)))
  return parts
}
const eye = (x, y, r, lx = 0.3, ly = 0) => [oval(x, y, r, r * 1.1, '#ffffff', 0, true), oval(x + r * lx, y + r * ly, r * 0.56, r * 0.62, PALETTE.ink, 0, true)]
const web = (x, y, k, angle) => turned([shape([[x - 0.09, y - 0.016], [x + 0.02, y - 0.016], [x + 0.13 * k, y - 0.075 * k], [x + 0.115 * k, y - 0.03 * k], [x + 0.16 * k, y], [x + 0.115 * k, y + 0.03 * k], [x + 0.13 * k, y + 0.075 * k], [x + 0.02, y + 0.016], [x - 0.09, y + 0.016]], FOOT, false)], x, y, angle)
const headSide = (x, y, angle = 0) => turned([
  oval(x, y - 0.12, 0.062, 0.13, GREEN), oval(x, y - 0.175, 0.078, 0.024, '#ffffff', 0, true),
  shape([[x + 0.06, y + 0.045], [x + 0.17, y + 0.02], [x + 0.235, y - 0.015], [x + 0.16, y - 0.05], [x + 0.06, y - 0.05]], BILL),
  oval(x + 0.01, y, 0.118, 0.108, GREEN), ...eye(x + 0.05, y + 0.032, 0.034),
], x, y - 0.2, angle)
const trunk = () => [
  shape([[-0.2, 0.18], [-0.38, 0.33], [-0.4, 0.24], [-0.26, 0.06]], CREAM), oval(0, 0.12, 0.295, 0.155, TAN), oval(0.17, 0.145, 0.145, 0.14, CHEST),
]
const closed = () => [oval(-0.07, 0.17, 0.2, 0.088, WING, -0.06), { ...shape([[-0.22, 0.13], [-0.1, 0.105], [0, 0.115], [-0.1, 0.145]], BAR), bare: true }]
// Units as on the 3D duck. Faces right; y = 0 is the water line, or the belly in the air.
const DRAW = {
  float: () => [...trunk(), ...closed(), ...headSide(0.2, 0.42)],
  // Head thrown back, face to the viewer.
  up: () => [...trunk(), ...closed(), oval(0.17, 0.32, 0.062, 0.14, GREEN), oval(0.17, 0.26, 0.078, 0.024, '#ffffff', 0, true), oval(0.17, 0.475, 0.128, 0.122, GREEN),
    ...eye(0.115, 0.525, 0.043, 0.1, 0.35), ...eye(0.225, 0.525, 0.043, -0.1, 0.35), oval(0.17, 0.44, 0.075, 0.05, BILL), { ...oval(0.17, 0.434, 0.045, 0.016, '#8a3b1c'), bare: true }],
  // Bottoms up: the floating duck stood on its nose, chest under water, both feet paddling on the belly side.
  tail: () => [...web(-0.08, 0.42, 1.3, 2.1), shape([[0, 0.4], [0.04, 0.6], [0.2, 0.78], [0.25, 0.6], [0.2, 0.36]], CREAM), oval(0.01, 0.19, 0.215, 0.31, TAN, -0.18), oval(-0.03, -0.01, 0.2, 0.15, CHEST),
    oval(0.11, 0.25, 0.095, 0.2, WING, -0.2), { ...shape([[0.06, 0.16], [0.085, 0.27], [0.13, 0.36], [0.115, 0.22]], BAR), bare: true }, ...web(-0.14, 0.28, 1.3, 2.9)],
  // Brakes on: chest up, both feet out in front.
  glide: () => [...openWing(0.1, 0.24, 0.62, 2.0, 1.15, 6, true), ...turned([...trunk(), ...headSide(0.23, 0.42, -0.3)], 0, 0.1, 0.35), ...web(0.13, -0.02, 1, -0.15), ...web(0.05, -0.07, 1, -0.25), ...openWing(0.02, 0.24, 0.66, 3.35, 2.25)],
  flapUp: () => [...openWing(0.12, 0.26, 0.6, 1.9, 1.1, 6, true), ...turned([...trunk(), ...headSide(0.29, 0.36, -0.5)], 0, 0.1, 0.42), ...openWing(0, 0.24, 0.64, 2.9, 1.75)],
  flapDown: () => [...openWing(0.14, 0.16, 0.5, -1.7, -0.75, 6, true), ...turned([...trunk(), ...headSide(0.29, 0.36, -0.5)], 0, 0.1, 0.42), ...openWing(0.02, 0.24, 0.52, -2.95, -1.95)],
}
export const POSES = Object.keys(DRAW)
const WET = 3 // the first three sit in the water and carry a ripple and a reflection

// Six poses across. Rows: facing right, facing left (its own drawing, so the white rim stays on the sun side), then
// the water marks for both.
const CELL = 384, UNIT = 256, LOW = 0.4375 // px, px per head, how far a card reaches below y = 0
function atlas(P) {
  const sheet = document.createElement('canvas'), out = sheet.getContext('2d'), pad = document.createElement('canvas'), edge = document.createElement('canvas'), c = pad.getContext('2d'), base = CELL - LOW * UNIT
  sheet.width = CELL * 6
  sheet.height = CELL * 3
  pad.width = pad.height = edge.width = edge.height = CELL
  POSES.forEach((pose, i) => [1, -1].forEach((s, row) => {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, CELL, CELL)
    c.setTransform(s * UNIT, 0, 0, -UNIT, CELL / 2, base)
    inked(c, P, DRAW[pose](), 0.026, 0.013)
    figureEdge(pad, edge, UNIT * 0.8, P)
    out.drawImage(edge, i * CELL, row * CELL)
    if (i >= WET) return
    // Marks: a reflection broken into wobbling strips that fade with depth, and two rings.
    const x0 = (i + row * WET) * CELL, y0 = CELL * 2, line = LOW * UNIT
    for (let y = 0; y < base; y += 2) {
      out.globalAlpha = 0.42 * max(0, 1 - y / (base * 0.62))
      out.drawImage(edge, 0, base - y - 2, CELL, 2, x0 + sin(y * 0.21) * (2 + y * 0.03), y0 + line + y, CELL, 2)
    }
    out.save()
    out.translate(x0 + CELL / 2, y0 + line)
    for (const [r, a, w] of [[0.36, 0.85, 7], [0.5, 0.45, 5]]) {
      out.globalAlpha = a
      out.strokeStyle = '#f4fbff'
      out.lineWidth = w
      out.beginPath()
      out.ellipse(0, 0, r * UNIT, r * UNIT * 0.3, 0, 0, PI * 2)
      out.stroke()
    }
    out.restore()
    out.globalAlpha = 1
  }))
  // Clear pixels keep their neighbours' colour. Otherwise smaller mip levels mix black into every edge.
  const { width: w, height: h } = sheet, bleed = document.createElement('canvas'), b = bleed.getContext('2d', { willReadFrequently: true })
  bleed.width = w
  bleed.height = h
  for (const r of [24, 12, 6, 3, 1]) for (let k = 0; k < 8; k++) b.drawImage(sheet, r * cos((k * PI) / 4), r * sin((k * PI) / 4))
  b.drawImage(sheet, 0, 0)
  const rgb = b.getImageData(0, 0, w, h).data, alpha = out.getImageData(0, 0, w, h).data
  for (let i = 3; i < alpha.length; i += 4) rgb[i] = alpha[i]
  const t = new T.DataTexture(new Uint8Array(rgb.buffer), w, h, T.RGBAFormat)
  Object.assign(t, { colorSpace: T.SRGBColorSpace, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
  return t
}
// The matrix is only a parcel: a 2D turn and scale, which way the duck faces, and where it is.
const CARD = /* glsl */ `varying vec2 vUv; varying float vUp; uniform vec2 left;
void main() {
  vUv = uv + left * instanceMatrix[0].z;
  vec2 o = mat2( instanceMatrix[0].xy, instanceMatrix[1].xy ) * position.xy;
  vUp = o.y;
  vec4 v = modelViewMatrix * vec4( instanceMatrix[3].xyz, 1.0 );
  #ifdef MARK
    // Slid along the line of sight onto the water, so whatever stands in the river still covers it. The margin lets
    // a duck bob up to 0.04 below the water's own height before the water hides its ripple.
    vec3 n = mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 );
    float level = dot( n, v.xyz ) + 0.05;
    v.xy += o;
    v.xyz *= level / dot( n, v.xyz );
  #else
    v.xy += o;
  #endif
  gl_Position = projectionMatrix * v;
}`
const CARD_INK = /* glsl */ `varying vec2 vUv; varying float vUp; uniform sampler2D map;
void main() {
  vec4 c = texture2D( map, vUv );
  #ifdef WET
    if ( vUp < 0.0 ) discard;
  #endif
  #ifndef MARK
    // Coverage instead of blending: smooth edges, real depth and no sorting.
    c.a = clamp( ( c.a - 0.5 ) / max( fwidth( c.a ), 1e-4 ) + 0.5, 0.0, 1.0 );
  #endif
  if ( c.a < 0.01 ) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`
export function createFlock(scene, P, capacity = 260) {
  const map = { value: atlas(P) }, ducks = Array(capacity).fill(null), m = new T.Matrix4(),
    layer = (i, row, defines, left, y) => {
      const geo = new T.PlaneGeometry(CELL / UNIT, CELL / UNIT).translate(0, y, 0), uv = geo.attributes.uv
      for (let k = 0; k < 4; k++) uv.setXY(k, (i + uv.getX(k)) / 6, (row + 1 - uv.getY(k)) / 3)
      const mark = !!defines.MARK, mesh = new T.InstancedMesh(geo, new T.ShaderMaterial({
        vertexShader: CARD, fragmentShader: CARD_INK, defines, uniforms: { map, left: { value: new T.Vector2(...left) } },
        side: T.DoubleSide, toneMapped: false, transparent: mark, depthWrite: !mark, alphaToCoverage: !mark,
      }), capacity)
      mesh.frustumCulled = false
      mesh.userData.outline = false
      scene.add(mesh)
      return mesh
    },
    half = CELL / UNIT / 2, layers = POSES.map((pose, i) => {
      const card = layer(i, 0, i < WET ? { WET: 1 } : {}, [0, 1 / 3], half - LOW), mark = i < WET && layer(i, 2, { MARK: 1 }, [0.5, 0], LOW - half)
      if (mark) {
        mark.instanceMatrix = card.instanceMatrix // one upload serves both
        mark.renderOrder = i / 10 - 0.9 // a fixed place. Three.js would sort by the bounds of the first frame it drew, and that differs between render chunks
      }
      return { pose, card, mark }
    })
  return {
    set(i, { x, y, z, pose, flip = false, scale = 1, tilt = 0 }) { ducks[i] = { x, y, z, pose, flip, scale, tilt } },
    hide(i) { ducks[i] = null },
    commit() {
      for (const { pose, card, mark } of layers) {
        let n = 0
        for (const d of ducks) if (d?.pose === pose) {
          const a = d.scale * cos(d.tilt), b = d.scale * sin(d.tilt)
          card.setMatrixAt(n++, m.set(a, -b, 0, d.x, b, a, 0, d.y, +d.flip, 0, 1, d.z, 0, 0, 0, 1))
        }
        for (const mesh of [card, mark]) if (mesh) { mesh.count = n; mesh.visible = n > 0 }
        card.instanceMatrix.needsUpdate = true
      }
    },
  }
}

const GAP = 0.78 // units between ducks
// Each new spot is the best of many tries, the one farthest from all the others. So any first few are well spread too.
export function spots(n, { x: [x0, x1], z: [z0, z1] }, seed = 0) {
  const out = []
  for (let i = 0; i < n; i++) {
    let best, far = -1
    for (let k = 0; k < 60; k++) {
      const p = [lerp(x0, x1, rand(seed * 17.3 + i * 61.7 + k * 1.37)), lerp(z0, z1, rand(seed * 29.9 + i * 43.1 + k * 2.71 + 500))],
        near = min(1e9, ...out.map((q) => hypot(p[0] - q[0], p[1] - q[1])))
      if (near > far) [best, far] = [p, near]
    }
    out.push(best)
  }
  // In a tight space some still touch: ease every close pair apart.
  for (let pass = 0; pass < 80; pass++) for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
    const p = out[i], q = out[j], dx = p[0] - q[0], dz = p[1] - q[1], d = hypot(dx, dz), push = (GAP - d) / 2 / (d || 1)
    if (push > 0) for (const [o, s] of [[p, push], [q, -push]]) { o[0] = min(x1, max(x0, o[0] + dx * s)); o[1] = min(z1, max(z0, o[1] + dz * s)) }
  }
  return out
}

// ---- the wipe ----
// Units: the frame is 1.223 high and 0.688 wide. The duck flies along +x of its own card, which is then turned uphill.
const WIPE = { w: 3.9, h: 2.1, px: 400, climb: 0.92, travel: 2.6, near: 0.4 }
export function wingWipe(P) {
  const { w, h, px } = WIPE, sharp = document.createElement('canvas'), s = sharp.getContext('2d')
  sharp.width = w * px
  sharp.height = h * px
  s.setTransform(px, 0, 0, -px, (w / 2) * px, (h / 2) * px)
  const feather = (tip, y, long, half, col) => [shape([[tip + long, y - half], [tip + half, y - half], [tip - half * 0.4, y], [tip + half, y + half], [tip + long, y + half]], col)],
    // tip, how many, length, half width, colour, how far the row bows back, spread. Long quills first, small coverts last.
    rows = [[-1.5, 11, 1.9, 0.125, QUILL, 0.42, 0.88], [-0.62, 9, 1.0, 0.13, CREAM, 0.2, 0.86], [-0.52, 9, 1.0, 0.13, [BAR, BAR, '#33518f'], 0.2, 0.86], [-0.4, 9, 1.1, 0.13, CREAM, 0.2, 0.86], [-0.3, 9, 1.1, 0.13, WING, 0.2, 0.86],
      [0, 9, 1.0, 0.13, CREAM, 0.16, 0.86], [0.08, 9, 0.9, 0.13, TAN, 0.16, 0.86]],
    small = [[0.42, 8, 0.45, 0.12, WING, 0.12, 0.7], [0.68, 7, 0.35, 0.115, TAN, 0.1, 0.6], [0.9, 6, 0.25, 0.1, WING, 0.08, 0.48]],
    lay = ([tip, n, long, half, col, bow, spread]) => Array.from({ length: n }, (_, i) => { const v = (i / (n - 1)) * 2 - 1; return feather(tip + bow * v * v, v * spread, long, half, col) }).flat()
  inked(s, P, [
    ...headSide(0, 0).map((p) => ({ ...p, m: new DOMMatrix().translate(1.5, 0.02).rotate(-30).scale(1.5).multiply(p.m) })),
    ...rows.flatMap(lay), oval(0.92, 0, 0.42, 0.92, TAN), ...small.flatMap(lay),
  ], 0.016, 0.009)
  const map = canvasTexture(w * px, h * px, (c) => {
      // Motion streak: the mean of copies slid back along the flight, with a little of the crisp drawing on top.
      for (let i = 0; i < 40; i++) { c.globalAlpha = 1 / (i + 1); c.drawImage(sharp, -i * 0.005 * px, 0) }
      c.globalAlpha = 0.45
      c.drawImage(sharp, 0, 0)
    }),
    group = new T.Group(), card = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: true, toneMapped: false }))
  card.userData.outline = false
  card.renderOrder = 1000 // over everything, and it writes depth so the ink pass stays behind it
  card.frustumCulled = false
  group.add(card)
  group.matrixAutoUpdate = false
  return {
    group,
    place(t, cam) {
      const { climb, travel, near } = WIPE, along = (t - 0.5) * 2 * travel, k = (near * Math.tan((cam.getEffectiveFOV() * PI) / 360)) / Math.tan((CAMERA.fov * PI) / 360)
      group.visible = t > 0 && t < 1
      cam.updateMatrixWorld()
      group.matrix.copy(cam.matrixWorld)
      group.matrixWorldNeedsUpdate = true
      card.position.set(cos(climb) * along * k, sin(climb) * along * k, -near)
      card.rotation.z = climb + 0.7 * (t - 0.5)
      card.scale.setScalar(k)
    },
  }
}
