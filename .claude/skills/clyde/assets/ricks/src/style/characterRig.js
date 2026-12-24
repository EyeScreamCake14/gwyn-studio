// The figure: drawn in 2D from one set of proportions, edged like a cutout, stood up in 3D as an upright card.
// Three planes per figure: the drawing, a front-arm plane (so a hand can close over a real 3D prop) and an
// invisible silhouette turned to face the sun, which throws a full-width shadow.
import * as T from 'three'
import { RIG, LINE, LIGHT } from './styleTokens.js'
import { figureEdge } from './toonOutlineShader.js'
import { breathe, blinking } from './animationCurves.js'

const UNIT = 256, // canvas px per head
  W = 4, HT = 5, FOOT = 0.35 // card size in heads, with room for a hat in the air; ground line above the card's lower edge

// ---- drawing helpers, in head units with y up ----
export const stroke = (c, color, width = LINE.figure) => {
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = c.lineJoin = 'round'
  c.stroke()
}
export const shade3 = (c, x0, x1, lit, mid, dark) => {
  const g = c.createLinearGradient(x0, 0, x1, -0.12)
  g.addColorStop(0, lit)
  g.addColorStop(0.36, mid)
  g.addColorStop(1, dark)
  return g
}
// Limb through its elbow or knee, always one smooth curve.
function limb(c, a, b, d, color, width) {
  c.beginPath()
  c.moveTo(...a)
  c.quadraticCurveTo(b[0] * 1.7 - (a[0] + d[0]) * 0.35, b[1] * 1.7 - (a[1] + d[1]) * 0.35, ...d)
  stroke(c, color, width)
}
// Two-bone reach. bend +1 puts the elbow to the right of a hanging arm, -1 to the left. A target out of reach is
// approached, never stretched to. A near target foreshortens the arm (it points at the viewer) instead of folding it.
export function elbow([ax, ay], [tx, ty], [upper, lower], bend) {
  const dx = tx - ax, dy = ty - ay, raw = Math.hypot(dx, dy) || 1e-6,
    near = Math.min(1, Math.max(0.35, (raw * 1.22) / (upper + lower))), u = upper * near, l = lower * near,
    d = Math.min(raw, (u + l) * 0.999), k = (u * u - l * l + d * d) / (2 * d), h = Math.sqrt(Math.max(0, u * u - k * k)),
    nx = dx / raw, ny = dy / raw
  return { joint: [ax + nx * k - ny * h * bend, ay + ny * k + nx * h * bend], hand: [ax + nx * d, ay + ny * d] }
}
export function headPath(c, seed = 0) {
  const { w, h } = RIG.head
  c.beginPath()
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2, r = 0.5 * (1 + 0.011 * Math.sin(2 * a + seed) + 0.008 * Math.sin(3 * a + seed * 2.3))
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * w, Math.sin(a) * r * h)
  }
  c.closePath()
}
function torsoPath(c) {
  const { w, top, bottom } = RIG.torso, t = w * 0.4, b = w * 0.52
  c.beginPath()
  c.moveTo(-t, top)
  c.bezierCurveTo(-t - 0.06, top - 0.4, -b, bottom + 0.55, -b, bottom + 0.26)
  c.bezierCurveTo(-b, bottom - 0.03, -b * 0.6, bottom, 0, bottom)
  c.bezierCurveTo(b * 0.6, bottom, b, bottom - 0.03, b, bottom + 0.26)
  c.bezierCurveTo(b, bottom + 0.55, t + 0.06, top - 0.4, t, top)
  c.closePath()
}

// ---- face ----
// Snap-swapped states. eye: ring, lid, arc or line. brow: [inner lift, outer lift]. mouth: see below.
export const EXPRESSIONS = {
  neutral: { eye: 'lid', brow: [0, 0], mouth: 'line' },
  smug_grin: { eye: 'lid', brow: [-0.02, 0.05], mouth: 'smirk' },
  wide_eyed_shock: { eye: 'ring', pupil: 0.03, brow: [0.07, -0.03], mouth: 'o' },
  happy_squint: { eye: 'arc', brow: [0.05, 0.03], mouth: 'grin' },
  delighted: { eye: 'ring', pupil: 0.046, brow: [0.07, 0.06], mouth: 'grin' },
  nervous_grimace: { eye: 'ring', pupil: 0.034, brow: [0.09, -0.01], mouth: 'grimace', sweat: true },
  angry_scowl: { eye: 'lid', brow: [-0.075, 0.05], mouth: 'frown' },
}
function brow(c, x, lift, P, side) {
  const { y, len, h } = RIG.brow, a = [x - (side * len) / 2, y + lift[0]], b = [x + (side * len) / 2, y + lift[1]],
    m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  c.beginPath()
  c.moveTo(...a)
  c.quadraticCurveTo(m[0], m[1] + h * 1.5, ...b)
  c.quadraticCurveTo(m[0], m[1] - h * 0.1, ...a)
  c.closePath()
  c.fillStyle = P.limb
  c.fill()
  stroke(c, P.limb, 0.018)
}
function eye(c, x, e, look, P) {
  const { y, r } = RIG.eye
  c.beginPath()
  if (e.eye === 'ring') {
    c.arc(x, y, r, 0, 7)
    c.fillStyle = '#ffffff'
    c.fill()
    stroke(c, P.limb, 0.027)
    c.beginPath()
    c.arc(x + look[0] * 0.05, y + look[1] * 0.05, e.pupil ?? 0.036, 0, 7)
    c.fillStyle = P.limb
    c.fill()
  } else if (e.eye === 'lid') {
    c.ellipse(x + look[0] * 0.035, y - 0.03, 0.05, 0.062, 0, 0, 7)
    c.fillStyle = P.limb
    c.fill()
    c.beginPath()
    c.moveTo(x - 0.105, y + 0.03)
    c.lineTo(x + 0.105, y + 0.035)
    stroke(c, P.limb, 0.032)
  } else if (e.eye === 'arc') {
    c.moveTo(x - 0.085, y - 0.025)
    c.quadraticCurveTo(x, y + 0.095, x + 0.085, y - 0.025)
    stroke(c, P.limb, 0.034)
  } else {
    c.moveTo(x - 0.09, y)
    c.quadraticCurveTo(x, y - 0.03, x + 0.09, y)
    stroke(c, P.limb, 0.032)
  }
}
function mouth(c, kind, P) {
  const y = RIG.mouth.y
  c.beginPath()
  if (kind === 'grin' || kind === 'grimace') {
    const w = kind === 'grin' ? 0.185 : 0.16
    if (kind === 'grin') {
      c.moveTo(-w, y + 0.055)
      c.quadraticCurveTo(0, y + 0.005, w, y + 0.06)
      c.quadraticCurveTo(0.03, y - 0.19, -w, y + 0.055)
    } else c.roundRect(-w, y - 0.055, w * 2, 0.115, 0.045)
    c.closePath()
    c.fillStyle = '#fffaf2'
    c.fill()
    c.save()
    c.clip()
    c.beginPath()
    for (let x = -2; x <= 2; x++) { c.moveTo(x * 0.068, y - 0.1); c.lineTo(x * 0.068, y + 0.1) }
    c.moveTo(-w, y - 0.004)
    c.lineTo(w, y - 0.004)
    stroke(c, P.limb, 0.013)
    c.restore()
    c.beginPath()
    if (kind === 'grin') {
      c.moveTo(-w, y + 0.055)
      c.quadraticCurveTo(0, y + 0.005, w, y + 0.06)
      c.quadraticCurveTo(0.03, y - 0.19, -w, y + 0.055)
    } else c.roundRect(-w, y - 0.055, w * 2, 0.115, 0.045)
    stroke(c, P.limb, 0.027)
  } else if (kind === 'o') {
    c.ellipse(0, y - 0.03, 0.06, 0.085, 0, 0, 7)
    c.fillStyle = '#5c2027'
    c.fill()
    stroke(c, P.limb, 0.026)
  } else {
    const d = { line: [0, 0], smirk: [-0.015, 0.065], frown: [-0.03, -0.03] }[kind]
    c.moveTo(-0.1, y + d[0])
    c.quadraticCurveTo(0.02, y + (kind === 'frown' ? 0.06 : -0.05), 0.11, y + d[1])
    stroke(c, P.limb, 0.03)
  }
}
function head(c, who, st, P) {
  headPath(c, who.seed)
  const g = c.createRadialGradient(-0.16, 0.17, 0.2, -0.08, 0.08, 0.68)
  g.addColorStop(0, '#fffdfa')
  g.addColorStop(0.5, P.skin)
  g.addColorStop(1, P.skinShade)
  c.fillStyle = g
  c.fill()
  stroke(c, P.ink)
  const e = EXPRESSIONS[st.face] ?? EXPRESSIONS.neutral, look = st.look ?? [0, 0]
  c.save()
  c.translate(look[0] * 0.09, look[1] * 0.03) // features slide toward the gaze; the head outline never turns
  who.beard?.(c, P, st)
  for (const s of [-1, 1]) {
    eye(c, s * RIG.eye.x, st.blink && e.eye !== 'arc' ? { eye: 'line' } : e, look, P)
    brow(c, s * RIG.eye.x * 1.04, e.brow, P, s)
  }
  mouth(c, st.mouth ?? e.mouth, P)
  who.moustache?.(c, P, st)
  if (st.sweat ?? e.sweat) {
    c.beginPath()
    c.moveTo(0.33, 0.33)
    c.bezierCurveTo(0.25, 0.18, 0.41, 0.18, 0.33, 0.33)
    c.fillStyle = '#9fd4f5'
    c.fill()
    stroke(c, '#33506e', 0.016)
  }
  c.restore()
  const [up, turn] = st.hat ?? [0, 0] // a hat can leave the head
  c.translate(0, up)
  c.rotate(turn * (Math.PI / 180))
  who.hat?.(c, P, st)
}

// ---- whole figure ----
// st: { face, look:[x,y], blink, bob, tilt, lean, hat:[lift,degrees], back:{target,bend}, front:{target,bend}, feet:[[x,y],[x,y]], sweat }
// A hand with `held: true` stays on its target while the body leans and breathes. `over: true` draws the back arm over the head.
export function drawFigure(c, who, st, P) {
  const d = who.facing, feet = st.feet ?? [[-0.19, 0], [0.17, 0.03]], b = st.bob ?? 0
  c.save()
  c.translate(0, b)
  c.rotate(-(st.lean ?? 0) * (Math.PI / 180))
  who.cloak?.(c, P, d)
  c.restore()
  // Legs stay planted while the body breathes.
  const sole = LINE.leg / 2 + LINE.heavy[1] // half the stroke plus its heavy ink, so the floor never cuts the foot
  feet.forEach(([x, up], i) => {
    const y = up + sole
    const s = i ? 1 : -1, hip = [s * 0.1, RIG.torso.bottom + 0.12 + b]
    limb(c, hip, [s * 0.18 + x * 0.1, 0.66], [x, y], P.limb, LINE.leg)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + d * RIG.foot, y + 0.008)
    stroke(c, P.limb, LINE.leg)
  })
  c.save()
  c.translate(0, b)
  c.rotate(-(st.lean ?? 0) * (Math.PI / 180))
  torsoPath(c)
  const hw = RIG.torso.w / 2
  c.fillStyle = shade3(c, -hw, hw, ...who.torso(P))
  c.fill()
  c.save()
  c.clip()
  who.front?.(c, P, d)
  // The chin always throws a shadow on the chest.
  const chin = c.createRadialGradient(0.05, RIG.torso.top + 0.04, 0.12, 0.05, RIG.torso.top + 0.04, 0.46)
  chin.addColorStop(0, 'rgba(58,24,44,.5)')
  chin.addColorStop(0.7, 'rgba(58,24,44,.27)')
  chin.addColorStop(1, 'rgba(58,24,44,0)')
  c.fillStyle = chin
  c.fillRect(-1, 1.7, 2, 0.7)
  c.restore()
  torsoPath(c)
  stroke(c, P.ink)
  if (st.back && !st.back.over) arm(c, st.back, -d, P)
  who.skirt?.(c, P, d)
  c.save()
  c.translate(0, RIG.head.y)
  c.rotate(-(st.tilt ?? 0) * (Math.PI / 180))
  c.scale(RIG.head.skin, RIG.head.skin)
  head(c, who, st, P)
  c.restore()
  if (st.back?.over) arm(c, st.back, -d, P) // a hand at the face
  c.restore()
}
const shoulder = (side) => [side * 0.24, RIG.torso.top - 0.16]
const planted = (a, s) => {
  if (!a?.held) return a
  const r = ((s.lean ?? 0) * Math.PI) / 180, [x, y] = [a.target[0], a.target[1] - s.bob]
  return { ...a, target: [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)] }
}
function arm(c, a, side, P) {
  const s = shoulder(side), { joint, hand } = elbow(s, a.target, RIG.arm, a.bend ?? -side)
  limb(c, s, joint, hand, P.limb, LINE.arm)
  c.beginPath()
  c.arc(...hand, RIG.hand, 0, 7)
  c.fillStyle = P.limb
  c.fill()
}
const sheet = () => {
  const el = document.createElement('canvas')
  el.width = W * UNIT
  el.height = HT * UNIT
  return el
}
const inHeads = (el, draw) => {
  const c = el.getContext('2d')
  c.clearRect(0, 0, el.width, el.height)
  c.save()
  c.translate((W / 2) * UNIT, (HT - FOOT) * UNIT)
  c.scale(UNIT, -UNIT)
  draw(c)
  c.restore()
}
const cardMap = (el) => {
  const t = new T.CanvasTexture(el)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function createCharacter(who, P, { at = [0, 0, 0], armPlane = 0.2 } = {}) {
  const raw = sheet(), body = sheet(), over = sheet(), bodyMap = cardMap(body), overMap = cardMap(over),
    plane = new T.PlaneGeometry(W, HT).translate(0, HT / 2 - FOOT, 0),
    card = (map) => new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.05, toneMapped: false }),
    group = new T.Group(), main = new T.Mesh(plane, card(bodyMap)), front = new T.Mesh(plane, card(overMap)),
    caster = new T.Mesh(plane, new T.MeshBasicMaterial({ map: bodyMap, alphaTest: 0.5, side: T.DoubleSide, colorWrite: false, depthWrite: false }))
  front.position.z = armPlane
  caster.castShadow = true
  caster.rotation.y = T.MathUtils.degToRad(LIGHT.sun.shadowAzimuth)
  for (const m of [main, front, caster]) m.userData.outline = false
  group.add(main, front, caster)
  group.position.set(...at)
  return {
    group,
    // Call once per frame. Idle breathing and blinks are filled in unless the pose sets them.
    pose(f, st) {
      const idle = breathe(f, who.seed), s = { blink: blinking(f, who.seed), ...idle, ...st, tilt: (st.tilt ?? 0) + idle.tilt }
      s.front = planted(s.front, s)
      s.back = planted(s.back, s)
      inHeads(raw, (c) => drawFigure(c, who, s, P))
      figureEdge(raw, body, UNIT, P)
      inHeads(over, (c) => {
        if (!s.front) return
        c.translate(0, s.bob)
        c.rotate(-(s.lean ?? 0) * (Math.PI / 180))
        arm(c, s.front, who.facing, P)
      })
      bodyMap.needsUpdate = overMap.needsUpdate = true
    },
  }
}
