import { solvePoint, drawHand, handPose, INK } from './hand2d.js'
import { styledCaption } from './captionStyle.js'
import { captionBounds } from './proof.js'
const { PI, sin, cos, abs, sqrt, pow, min, max, round, floor } = Math,
  T = 2 * PI,
  D = PI / 180
// Overlay ink (labels, legacy subtitles). The cast is drawn with CAST ink: actor() swaps K while it draws.
const OVERLAY = '#20192a'
let K = OVERLAY
const egg = '#fff8e7',
  gold = '#ffc653',
  white = '#fffef5',
  wine = '#942e32',
  aqua = '#14b7ad'
let c, t, F, u, P, shot
const clamp = (x) => min(1, max(0, x)),
  lerp = (a, b, k) => a + (b - a) * k,
  e = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  r = (a, b, x = F) => e((x - a) / (b - a)),
  pulse = (a, b, d = 6) => r(a, a + d) * (1 - r(b - d, b)),
  mod = (x, n) => ((x % n) + n) % n,
  rand = (x) => mod(sin(x * 94.193 + 71.327) * 15384.1622, 1)
function color(a, b, q) {
  return (
    'rgb(' +
    [1, 3, 5]
      .map((i) => round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), clamp(q))))
      .join(',') +
    ')'
  )
}
function group(x = 0, y = 0, s = 1, a = 0, sy = s) {
  c.save()
  c.translate(x, y)
  if (a) c.rotate(a * D)
  c.scale(s, sy)
}
function end() {
  c.restore()
}
function fade(o) {
  c.save()
  c.globalAlpha *= clamp(o)
}
function grad(g, cols) {
  cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v))
  return g
}
const lin = (x, y, X, Y, ...cols) => grad(c.createLinearGradient(x, y, X, Y), cols),
  v = (y, Y, ...cols) => lin(0, y, 0, Y, ...cols),
  h = (x, X, ...cols) => lin(x, 0, X, 0, ...cols)
function glow(x, y, R, col = '#ffe489', a = 1) {
  fade(a)
  circle(
    x,
    y,
    R,
    grad(c.createRadialGradient(x, y, 0, x, y, R), [col + 'ff', col + '75', col + '21', col + '00']),
  )
  end()
}
function paint(fill, lw = 0, stroke = K) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (lw) {
    c.lineWidth = lw
    c.strokeStyle = stroke
    c.stroke()
  }
}
function path(arr, fill, lw = 0, stroke = K, close = true) {
  c.beginPath()
  c.moveTo(arr[0], arr[1])
  for (let i = 2; i < arr.length; i += 2) c.lineTo(arr[i], arr[i + 1])
  if (close) c.closePath()
  paint(fill, lw, stroke)
}
const line = (x, y, X, Y, co = K, w = 3) => path([x, y, X, Y], null, w, co, false)
const poly = (arr, co = K, w = 3) => path(arr, null, w, co, false)
function curve(x, y, X, Y, a, b, co = K, w = 3) {
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(X, Y, a, b)
  paint(null, w, co)
}
function box(x, y, w, H, f, l = 0, co = K, R = 0) {
  c.beginPath()
  if (R) c.roundRect(x, y, w, H, R)
  else c.rect(x, y, w, H)
  paint(f, l, co)
}
function oval(x, y, rx, ry, f, l = 0, co = K, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, rot * D, 0, T)
  paint(f, l, co)
}
const circle = (x, y, R, f, l = 0, s = K) => oval(x, y, R, R, f, l, s)
function label(
  txt,
  x,
  y,
  w,
  H,
  fill,
  st = 0,
  edge = K,
  font = typeof document === 'undefined' ? 'Heavy' : 'Nunito Sans',
  weight = '900',
) {
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = weight + ' ' + H + 'px "' + font + '"'
  if (st) {
    c.strokeStyle = edge
    c.lineWidth = st
    c.strokeText(txt, x, y, w)
  }
  c.fillStyle = fill
  c.fillText(txt, x, y, w)
  end()
}
function star(x, y, R, co = white, a = 0) {
  group(x, y, R, a)
  path([0, -1, 0.14, -0.13, 0.7, 0, 0.14, 0.13, 0, 1, -0.14, 0.13, -0.7, 0, -0.14, -0.13], co)
  end()
}
function sparks(x, y, k, N = 16, dir = 1) {
  if (k < 0 || k > 1) return
  group(x, y, dir, 0, 1)
  glow(0, 0, 72, '#ffad36', 0.8 * (1 - k))
  for (let j = 0; j < N; j++) {
    let a = rand(j + 70) * 3.5 - 2.45,
      b = 30 + rand(j * 214) * 126,
      q = k * (0.8 + 0.4 * rand(j * 57)),
      dx = b * cos(a),
      dy = b * sin(a),
      X = q * dx,
      Y = q * dy + 85 * q * q
    fade(1 - k * k)
    line(X, Y, X - dx * 0.15, Y - (dy + 170 * q) * 0.15, '#fa511b', 4)
    line(X, Y, X - dx * 0.12, Y - (dy + 170 * q) * 0.12, white, 1.8)
    end()
  }
  end()
}
function whoa(x, y, s = 1, a = 0, col = egg) {
  group(x, y, s, a)
  for (let i = -1; i <= 1; i++) {
    group(0, 0, 1, i * 24)
    path([-2, -14, -5, -43, 4, -43, 2, -14], col, 1.7)
    end()
  }
  end()
}
function steam(x, y, s = 1, side = 1) {
  group(x, y, s * side, 0, s)
  for (let i = 0; i < 4; i++) {
    let p = mod(t * 1.55 + i * 0.25, 1)
    fade((1 - p ** 4) * 0.96)
    group(12 + 97 * p, -72 * p ** 2 + sin(i * 10) * 9, 0.26 + p * 1.05)
    for (let o of [1, 0])
      for (let [X, Y, R] of [
        [0, 0, 25],
        [-20, 6, 14],
        [15, -12, 19],
        [24, 7, 16],
      ])
        circle(X, Y, R, '#fff9e8', o * 3.5)
    end()
    end()
  }
  end()
}
// ---------- The cast rig ----------
// Body plan in actor units (the card's 512-unit canvas; feet at the origin, +y down). D is the head-skin width.
// The figure keeps its old overall height (322 units with the bowler) and the head shrinks: about 3.2 D tall,
// chin to sole 2.06 D, a bean torso 0.84 D wide and 0.75 D tall (chin to hem), legs 1.31 D, ink 0.04 D at the
// sides of the head and 1.6x that at the chin, limbs 0.055 D, hands 0.125 D ink balls.
const HIP = 140,
  HEAD_S = 0.72,
  // Torso details and arm poses written for the old, taller torso are mapped onto the bean:
  // y_new = DY + SY * y_old (details), and arm arrays shift with the shoulders by ARM_DY.
  SY = 0.78,
  DY = 8 * (1 - SY),
  SHOULDER_Y = DY - SY * 76,
  ARM_DY = SHOULDER_Y + 76,
  HEAD_Y = -(322 - HIP - 88 * HEAD_S),
  ARM_W = 5.55,
  LEG_W = 5.5,
  STRIDE = 1.3
export const RIG = Object.freeze({
  hip: HIP,
  head: HEAD_Y,
  headScale: HEAD_S,
  headR: 73 * HEAD_S,
  D: 140.4 * HEAD_S,
  shoulders: [
    [-32, SHOULDER_Y],
    [33, SHOULDER_Y],
  ],
  armShift: ARM_DY,
  arm: ARM_W,
  leg: LEG_W,
  sleeve: ARM_W / 2,
  // Face clearance for the hand checks: [x, y, r] relative to the hip, like the arm joints.
  face: [0, HEAD_Y, 73 * HEAD_S],
  // A point written in arm-array units (relative to the old hip) in feet coordinates, e.g. for a prop held
  // in a hand and drawn in player()'s extra callback. Ignores bob and bend, as the old -82 offset did.
  toFeet: (x, y) => [x, y + ARM_DY - HIP],
  // The centre of a resting ink-ball hand for an arm array, in feet coordinates, with the same bob, bend and
  // dir as actor(opt) at the current frame: use it to put a held prop (an oar, a rope) in the hand.
  hand: (side, v, opt) => handAt(side, v, opt),
})
// The expression set. Unknown names draw as calm.
export const FACES = Object.freeze([
  'calm',
  'smile',
  'joy',
  'laugh',
  'smug',
  'worry',
  'shock',
  'stern',
  'mad',
  'yell',
  'puzzled',
  'deadpan',
  'eyepop',
  'sheepish',
  'determined',
  'blink',
])
// Lightness shifts in CIELAB, for lit rims and shade bands on flat clothes.
const labCache = new Map()
function relight(hex, dL) {
  const key = hex + dL
  if (labCache.has(key)) return labCache.get(key)
  const lin = [1, 3, 5].map((i) => {
    const q = parseInt(hex.slice(i, i + 2), 16) / 255
    return q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4
  })
  const [R, G, B] = lin,
    f = (q) => (q > 216 / 24389 ? Math.cbrt(q) : ((24389 / 27) * q + 16) / 116),
    fx = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047),
    fy = f(0.2126 * R + 0.7152 * G + 0.0722 * B),
    fz = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883)
  const Ly = (116 * fy - 16 + dL + 16) / 116,
    inv = (q) => (q ** 3 > 216 / 24389 ? q ** 3 : (116 * q - 16) / (24389 / 27))
  // Keep a* and b*: move only L.
  const a = 500 * (fx - fy),
    b = 200 * (fy - fz)
  const X = inv(Ly + a / 500) * 0.95047,
    Y = inv(Ly),
    Z = inv(Ly - b / 200) * 1.08883
  const out =
    '#' +
    [
      3.2406 * X - 1.5372 * Y - 0.4986 * Z,
      -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
      0.0557 * X - 0.204 * Y + 1.057 * Z,
    ]
      .map((q) => {
        q = clamp(q)
        q = q <= 0.0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - 0.055
        return round(clamp(q) * 255)
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  labCache.set(key, out)
  return out
}
// A gradient with explicit stop positions: [[0, colour], [0.4, colour], ...].
function ramp(x, y, X, Y, stops) {
  const g = c.createLinearGradient(x, y, X, Y)
  for (const [k, col] of stops) g.addColorStop(k, col)
  return g
}
// The hats use the same attachment in close-ups, full figures and detached flight.
function hat(id, j = 0) {
  const w = 1.4 // ink weight, matched to the 0.04 D head outline after the head scale
  if (id === 'kid') {
    box(-66, -10, 132, 26, '#24426b', 4 * w, K, 12)
    oval(17, 6, 70, 12, '#193450', 4 * w, K, -3)
    oval(18, 2, 69, 9, '#628eb1', 2.5 * w, K, -3)
    oval(1, -11, 76, 30, v(-40, 20, '#87c7e3', '#3766a1', '#223458'), 4 * w)
    c.save()
    c.clip()
    for (let i = -8; i <= 8; i++) {
      let q = i * 10.2
      curve(i * 4, -42, 1.55 * q, -13, q, 23, '#fff7d8', 4.6)
    }
    oval(-17, -39, 59, 11, '#ffffff55')
    end()
    circle(-6, -40, 5, '#24416d', 2 * w)
    curve(-65, -21, -31, -47, 22, -36, '#fff4be', 2)
  } else if (id === 'chief') {
    box(-66, -36, 132, 51, '#252b44', 4 * w, K, 19)
    oval(0, -34, 75, 21, '#24517c', 4 * w)
    box(-65, -10, 129, 10, gold, 3 * w)
    oval(12, 6, 71, 11, K, 2 * w)
    circle(12, -22, 10, gold, 2 * w)
    star(12, -22, 9, egg)
  } else {
    let top = id === 'baron',
      dark = id === 'boss' || top,
      co = dark
        ? '#474058'
        : id === 'old'
          ? '#b94d3b'
          : ['#507871', '#cf7244', '#815d5e', '#727180', '#5d7b9e'][j % 5]
    oval(1, 3, 84, 12, K, 3 * w)
    oval(-2, 0, 82, 10, co, 3 * w)
    if (top) {
      path([-54, -1, -61, -83, 61, -83, 54, -1], h(-59, 58, '#21192c', '#564967', '#191626'), 4 * w)
      oval(0, -82, 61, 8, co, 3 * w)
      box(-54, -28, 108, 23, wine, 3 * w)
      line(-41, -69, -39, -36, '#c4aec3', 3)
    } else {
      box(-57, -49, 114, 53, h(-58, 58, K, co, co, '#211828'), 4 * w, K, [42, 42, 8, 8])
      box(-56, -14, 112, 15, id === 'boss' ? '#24213b' : '#603b38', 3 * w, K, 4)
      curve(-46, -24, -41, -45, -13, -43, '#ffefd9aa', 3)
    }
    curve(-68, 1, -28, 10, 49, 5, dark ? '#88788e' : '#f6c789', 2)
  }
}
// Skin: warm cream, a soft gradient (no bands) about 8 L* darker toward the shade edge, edging lilac-grey.
const SKIN = [
  [0, '#fcf2df'],
  [0.5, '#fbf0df'],
  [0.78, '#f1e8e0'],
  [1, '#dbd6da'],
]
// Head art is drawn at radius 73 and scaled by RIG.headScale. L is the light's side in these local units.
function head(id, em, opt, L = -1) {
  let {
    look = 0,
    down = 0,
    talk = 0,
    flush = 0,
    hatLift = 0,
    steamOn = false,
    off = false,
    j = 0,
    turn = 0,
    sweat = 0,
    beard = false,
  } = opt
  let kid = id === 'kid',
    boss = id === 'boss',
    ang = em === 'mad' || em === 'stern',
    shock = em === 'shock' || em === 'yell',
    joy = em === 'joy' || em === 'laugh',
    smirk = em === 'smug',
    worry = em === 'worry' || em === 'sheepish'
  // Outline 5.6 at the sides and 9 at the chin: a second ink disc 3.4 lower thickens only the lower rim.
  circle(0, 3.4, 75.8, K)
  circle(0, 0, 75.8, K)
  const R = 70.2
  circle(
    0,
    0,
    R,
    ramp(
      L * R,
      0,
      -L * R,
      0,
      SKIN.map(([k, col]) => [k, color(col, '#a649c0', flush * (0.75 + 0.25 * k))]),
    ),
  )
  if (kid || boss || id === 'baron' || beard) {
    let col = kid ? '#87462a' : boss || beard ? '#99858a' : '#30233b'
    for (let a of [-1, 1]) {
      group(0, 0, a, 0, 1)
      path([34, -50, 64, -36, 71, -22, 70, -9, 64, -13, 59, -4, 53, -22], col, 2.5)
      line(60, -27, 65, -19, kid ? '#db8449' : '#e3d1bc', 2)
      end()
    }
  }
  // Brim shadow and freckles.
  curve(-61, -30, 0, 1, 61, -30, '#4c2e411d', 13)
  group(look * 8, down * 7, 1, turn)
  if (kid) {
    for (let a of [-1, 1]) {
      oval(43 * a, 22, 12, 6, '#fa998599')
      for (let i = 0; i < 3; i++) circle((36 + i * 6) * a, 21 - (i % 2) * 4, 1.5, '#a94e3d')
    }
  }
  if (em === 'sheepish') for (let a of [-1, 1]) oval(43 * a, 21, 13, 6.5, '#f49a9a8c')
  // Idle blink (flat lids, as the blink face) for open-eyed faces that are not wide or angry.
  let idle = mod(t * 1.27 + 0.141 * j + ({ kid: 0.14, boss: 0.54, baron: 0.33 }[id] ?? 0.7), 4.45) < 0.1
  const open =
    ['calm', 'smile', 'joy', 'worry', 'puzzled', 'deadpan', 'determined'].includes(em) || !FACES.includes(em)
  const blinkNow = em === 'blink' || (idle && open)
  for (let a of [-1, 1]) {
    group(24 * a, 3)
    if (blinkNow) {
      line(-11, 4, 11, 4, K, 4.6)
    } else if (smirk) {
      curve(-11, 4, 0, 11, 11, 4, K, 4.5)
    } else if (em === 'laugh' || em === 'sheepish') {
      curve(-11, 5, 0, -9, 11, 5, K, 4.6)
    } else if (em === 'yell' || (em === 'mad' && talk > 0.7)) {
      poly([9 * a, -6, -6 * a, 2, 9 * a, 8], K, 5)
    } else if (em === 'eyepop') {
      oval(0, -2, 20, 23, white, 4)
      circle(look * 6, down * 6 - 2, 2.6, K)
    } else if (em === 'deadpan' || em === 'determined') {
      // Half-lid: the lower half of the dot under a lid line; the determined lid slopes down to the nose.
      const inner = em === 'determined' ? 2.5 : 0,
        lid = (x) => -1 + (inner * (-x * a)) / 12
      c.save()
      c.beginPath()
      c.moveTo(-13, lid(-13))
      c.lineTo(13, lid(13))
      c.lineTo(13, 16)
      c.lineTo(-13, 16)
      c.closePath()
      c.clip()
      oval(look * 4, down * 3 + 1, 8, 10.5, K)
      end()
      line(-12.5, lid(-12.5), 12.5, lid(12.5), K, 4.4)
    } else if (shock || em === 'worry') {
      oval(0, 0, 17, 19, white, 3.4)
      circle(look * 5, down * 6, 5, K)
    } else {
      oval(look * 4, down * 4, 7.6, ang ? 9 : 10.8, K)
      circle(look * 4 + 2, down * 4 - 4, 2.3, white)
    }
    // Brows: [height, inner drop]. Positive drop pulls the inner end down (cross); negative lifts it (worried).
    let brow = null
    if (em === 'puzzled') brow = a < 0 ? [-33, -5] : [-15, 5]
    else if (em === 'eyepop') brow = [-37, -3]
    else if (em === 'determined') brow = [-12, 13]
    else if (em === 'deadpan') brow = [-17, 0]
    else if (em === 'sheepish') brow = [-19, -8]
    else if (!smirk && em !== 'laugh')
      brow = [shock ? -25 : ang ? -12 : joy ? -18 : -19, ang ? 10 : worry ? -8 : 2]
    if (brow) {
      const [yy, sl] = brow
      curve(-12 * a, yy + sl * 0.55, -3 * a, yy - 3, 12 * a, yy - sl * 0.55, K, boss ? 6.6 : 5.2)
    }
    end()
  }
  if (id === 'baron' || beard) {
    for (let a of [-1, 1]) {
      group(0, 19, a, 0, 1)
      path([0, 0, 7, -4, 21, -1, 34, 5, 43, 1, 34, 13, 19, 14, 0, 7], beard ? '#b4a3a0' : '#3a2431', 2)
      end()
    }
  }
  let Y = beard || id === 'baron' ? 38 : 32
  if (shock || talk > 0.1) {
    let b = shock && !talk ? 10 : 9 + talk * 11,
      hh = shock && !talk ? 12 : 3 + talk * 12
    oval(0, Y, b, hh, '#522237', 3.6)
    oval(0, Y + hh * 0.55, b * 0.61, hh * 0.32, '#f67972')
    if (talk > 0.3) line(-b * 0.65, Y - hh * 0.6, b * 0.65, Y - hh * 0.6, egg, 3)
  } else if (joy) {
    c.beginPath()
    c.moveTo(-23, Y - 3)
    c.quadraticCurveTo(0, Y + 31, 23, Y - 4)
    c.closePath()
    paint(white, 3.7)
    line(-15, Y + 4, 15, Y + 4, '#b5a1aa', 1.3)
  } else if (em === 'mad') {
    box(-14, Y - 6, 28, 13, egg, 3.4, K, 5)
    for (let i = -1; i <= 1; i++) line(i * 7, Y - 5, i * 7, Y + 5, K, 1.8)
  } else if (em === 'puzzled') {
    // Small, pulled to one side.
    curve(3, Y + 1, 11, Y + 3, 19, Y - 3, K, 4.4)
  } else if (em === 'deadpan') {
    line(-12, Y + 1, 12, Y + 1, K, 4.4)
  } else if (em === 'eyepop') {
    line(-6, Y + 2, 6, Y + 2, K, 4.4)
  } else if (em === 'sheepish') {
    c.beginPath()
    c.moveTo(-15, Y + 1)
    c.quadraticCurveTo(-10, Y - 5, -5, Y + 1)
    c.quadraticCurveTo(0, Y + 7, 5, Y + 1)
    c.quadraticCurveTo(10, Y - 5, 15, Y + 1)
    paint(null, 4.2)
  } else if (em === 'determined') {
    curve(-12, Y + 2, 0, Y - 4, 12, Y + 2, K, 4.6)
  } else {
    let rise = ang || em === 'worry' ? -12 : smirk || em === 'smile' ? 13 : 0
    curve(-11, Y, 0, Y + rise, 12, Y - (smirk ? 6 : 0), K, 4.4)
  }
  if (id === 'baron') {
    circle(-24, 3, 21, null, 2.8, '#b67e32')
    curve(-44, 6, -70, 23, -51, 55, '#b67e32', 2)
  }
  end()
  if (sweat) {
    group(56, 4 + 29 * sweat, 1)
    path([0, -15, 9, 2, 8, 9, 2, 13, -4, 13, -10, 7, -9, 0], '#61dbfe', 3)
    circle(-4, 4, 3, white)
    end()
  }
  if (steamOn) for (let a of [-1, 1]) steam(a * 58, -12, 0.78, a)
  if (!off) {
    group(0, -37 - hatLift, 1, 2 - hatLift * 0.16)
    hat(id, j)
    end()
  }
}
// The jacket: a bean, flat fill with a narrow lit rim (+9 L) on the light side and a broad darker band on
// the shade side. L is the light's side in torso units.
function bean(col, L) {
  const W = 42.5
  c.beginPath()
  c.moveTo(0, -90)
  c.bezierCurveTo(22, -90, 37, -78, 39, -55)
  c.bezierCurveTo(41, -38, 43, -22, W, -10)
  c.bezierCurveTo(42, 2, 36, 8, 24, 8)
  c.lineTo(-24, 8)
  c.bezierCurveTo(-36, 8, -42, 2, -W, -10)
  c.bezierCurveTo(-43, -22, -41, -38, -39, -55)
  c.bezierCurveTo(-37, -78, -22, -90, 0, -90)
  c.closePath()
  const rim = relight(col, 9),
    band = relight(col, -12)
  paint(
    ramp(L * W, 0, -L * W, 0, [
      [0, rim],
      [0.075, rim],
      [0.13, col],
      [0.55, col],
      [0.64, band],
      [1, band],
    ]),
    4,
  )
}
// Jacket colours by j. j 1 is the onlooker's teal.
const JACKETS = ['#cc533d', '#12a394', '#d38138', '#745088', '#29698c']
// The cast's ink. Overlays drawn with this module keep their own ink (OVERLAY).
const CAST = '#312426',
  HAND = '#3d2e33'
// Arm arrays [wristX, wristY, elbowX, elbowY] are written for the old torso: move them with the shoulders.
const shift = (v) => v && [v[0], v[1] + ARM_DY, v[2], v[3] + ARM_DY]
function handAt(side, v, opt = {}) {
  const { dir = 1, bend = 0, j = 0, bob = 1, walk = 0, hop = 0, sit = false } = opt,
    scale = opt.handScale ?? 0.55
  const [x, y, ex, ey] = shift(v),
    a = Math.atan2(y - ey, x - ex),
    m = side < 0 ? -1 : 1,
    [lx, ly] = INK.rest
  const bx = x + scale * (lx * cos(a) - m * ly * sin(a)),
    by = y + scale * (lx * sin(a) + m * ly * cos(a))
  const cy = -(sit ? HIP * 0.55 : HIP) + sin(t * 3.8 + j) * 2 * bob + abs(sin(walk)) * 3 - hop,
    r = bend * D
  return [dir * (bx * cos(r) - by * sin(r)), cy + bx * sin(r) + by * cos(r)]
}
function actor(id, x, y, s, opt = {}) {
  const prev = K
  K = CAST
  try {
    return figure(id, x, y, s, opt)
  } finally {
    K = prev
  }
}
function figure(id, x, y, s, opt) {
  const {
    dir = 1,
    bend = 0,
    tilt = 0,
    em = 'calm',
    j = 0,
    walk = 0,
    sit = false,
    hop = 0,
    shadow = true,
    bob = 1,
    left,
    right,
    lift = 1,
    light = -1,
  } = opt
  // count: n on its own selects the count pose.
  const pose = opt.pose ?? (opt.count ? 'count' : 'rest')
  group(x, y, s * dir, 0, s)
  if (shadow && !sit) oval(2, 1, 58, 8, '#20152f58')
  const kid = id === 'kid',
    boss = id === 'boss',
    chief = id === 'chief',
    baron = id === 'baron'
  // The light's side in local units (the group is mirrored by dir).
  const Ls = (light < 0 ? -1 : 1) * (dir < 0 ? -1 : 1)
  let cy = -(sit ? HIP * 0.55 : HIP) + sin(t * 3.8 + j) * 2 * bob + abs(sin(walk)) * 3 - hop
  // Legs: thin curved ink lines from the hips, small shoes; the soles sit on the contact point.
  // opt.feet moves one foot on its own: [[dx, dy], [dx, dy]] in actor units for the a = -1 and a = +1 legs (before
  // the dir mirror), e.g. a scuff or a single step while the other foot stays planted. Omitted, nothing changes.
  for (let a of [-1, 1]) {
    const off = opt.feet?.[a < 0 ? 0 : 1] ?? [0, 0]
    let w = walk ? stride(walk * 21.65, a, false) : { x: 0, y: 0 },
      fx = (walk ? w.x * 0.79 * STRIDE : a * 19) + off[0],
      fy = w.y * 0.7 * STRIDE - hop + off[1],
      kx = fx * 0.6 + a * 5 + 3,
      ky = (cy + fy) * 0.5
    if (sit) {
      kx = a * 24 + 6
      ky = cy + 10
      fx = kx + sin(4 * t + j + a) * 12
      fy = cy + 72 + cos(4 * t + j + a) * 2
    }
    // Walking legs scissor from close-set hips (a side-on stride); standing legs hang from the bean's corners.
    c.beginPath()
    c.moveTo(a * (walk ? 5 : 14), cy)
    c.quadraticCurveTo(kx, ky, fx, fy - 3.5)
    paint(null, LEG_W)
    line(fx - 2, fy - 3.5, fx + 11, fy - 3.5, K, 7)
  }
  group(0, cy, 1, bend)
  let col = kid ? '#129e96' : boss ? '#e59a26' : baron ? '#844778' : chief ? '#244e79' : JACKETS[j % 5]
  bean(col, Ls)
  // Lapel line, shirt, tie and the older cast's trims, drawn in the old torso units and mapped onto the bean.
  group(0, DY, 1, 0, SY)
  if (!kid) {
    line(4, -77, 4, -13, relight(col, -24), 2.2)
    path([-22, -102, 26, -102, 4, -58], egg, 2.5)
    path([0, -89, 9, -89, 12, -73, 4, -60, -3, -73], K)
  } else {
    for (let a of [-1, 1]) {
      line(a * 30, -90, a * 26, -17, '#194558', 7)
      line(a * 30, -90, a * 26, -17, '#568292', 3)
      box(a * 26 - 4, -42, 9, 12, gold, 1.6, K, 1)
    }
    path([-28, -95, 29, -95, 28, -80, 10, -60, -21, -81], '#ed482e', 3)
    for (let i = 0; i < 4; i++) circle(i * 9 - 9, -74 - 3 * (i % 2), 2, white)
    path([-29, -89, -69, -85 + 5 * sin(t * 8), -59, -77, -66, -69 + 4 * cos(t * 7), -22, -80], '#e44729', 3)
  }
  if (boss || baron) {
    for (let i = 0; i <= 12; i++) circle(9 + i * 2.1, -25 + 10 * sin((i * PI) / 12) - i * 1.2, 2.2, gold, 1.2)
    line(25, -40, 38, -40, K, 3)
  }
  end()
  for (let i = 0; i < 3; i++) circle(7, DY + SY * (-50 + 15 * i), 3.1, egg, 1.6)
  let Lv = left || [-40, -9, -48, -43],
    Rv = right || [43, -12, 51, -46]
  if (pose === 'hips') {
    Lv = [-32, -31, -65, -43]
    Rv = [31, -29, 65, -45]
  }
  if (pose === 'fold') {
    Rv = [-29, -50, 50, -38]
    Lv = [36, -42, -48, -33]
  }
  if (pose === 'cheer') {
    Lv = [-89, -130, -68, -83]
    Rv = [88, -130, 67, -86]
  }
  if (pose === 'pockets') {
    Lv = [-21, -18, -53, -46]
    Rv = [23, -18, 54, -46]
  }
  if (walk) {
    Lv = [-39 + sin(walk) * 26, -12, -50, -44]
    Rv = [42 - sin(walk) * 26, -10, 52, -44]
  }
  if (pose === 'cane') {
    Rv = [63, -37, 60, -64]
    line(62, -38 + ARM_DY, 69, -cy - 1, K, 6)
    circle(63, -40 + ARM_DY, 10, gold, 3)
    Lv = [-36, -29, -60, -43]
  }
  Lv = shift(Lv)
  Rv = shift(Rv)
  // One hand style for every pose: ink-stick arms and dark ink-ball hands from hand2d.js. A handPalette
  // overrides the colours (or selects the old glove), and the same palette is used on both arms in every pose.
  const palette = opt.handPalette ?? {},
    scale = opt.handScale ?? 0.55
  const anchorOf = (side) => (side < 0 ? RIG.shoulders[0] : RIG.shoulders[1])
  function rest(side, v) {
    const [x, y, ex, ey] = v
    const hand = handPose({
      wrist: [x, y],
      angle: Math.atan2(y - ey, x - ex),
      scale,
      relaxed: true,
      mirror: side < 0,
    })
    drawHand(c, { ...hand, shoulder: anchorOf(side).slice(), elbow: [ex, ey] }, palette)
  }
  const rot = bend * D,
    toFoot = ([x, y]) => [dir * (x * cos(rot) - y * sin(rot)), cy + x * sin(rot) + y * cos(rot)]
  let pointing = null
  if (pose === 'point') {
    if (!opt.pointLocal) throw Error('Pass the visible pointAt guard to player after setting the camera')
    const [tx, ty] = opt.pointLocal,
      dx = tx * dir,
      dy = ty - cy
    const target = [dx * cos(rot) + dy * sin(rot), -dx * sin(rot) + dy * cos(rot)]
    const anchor = anchorOf(1).slice()
    const p = solvePoint({
      shoulder: anchor,
      target,
      scale,
      lift,
      guide: opt.guide && [opt.guide[0], opt.guide[1] + ARM_DY],
      clearance: opt.clearance ?? 0,
      open: opt.open ?? lift,
    })
    // Carry the exact drawing transform back into preflight, including mirror and bob.
    pointing = { p, anchor, toFoot, scale, palette }
    rest(-1, Lv)
    drawHand(c, p, palette)
  } else if (pose === 'count') {
    // Count on the fingers: one raised hand beside the head with 1, 2 or 3 ink fingers up. countAt is the
    // index tip in arm-array units; lift and open raise the arm and extend the fingers as for a point.
    const side = opt.countHand === 'left' ? -1 : 1,
      n = max(1, min(3, round(opt.count ?? 1)))
    const anchor = anchorOf(side).slice()
    const at = opt.countAt ? [opt.countAt[0], opt.countAt[1] + ARM_DY] : [side * 80, HEAD_Y - 12]
    const p = solvePoint({
      shoulder: anchor,
      target: at,
      scale,
      lift,
      mirror: side < 0,
      guide: opt.guide && [opt.guide[0], opt.guide[1] + ARM_DY],
      open: opt.open ?? lift,
    })
    p.count = n
    pointing = { p, anchor, toFoot, scale, palette }
    rest(-side, side < 0 ? Rv : Lv)
    drawHand(c, p, palette)
  } else {
    rest(-1, Lv)
    rest(1, Rv)
  }
  group(0, HEAD_Y, HEAD_S, tilt)
  head(id, em, opt, Ls)
  end()
  end()
  end()
  return pointing
}
export function stride(distance, side, running) {
  const cycle = running ? 198 : 136,
    stance = running ? 0.41 : 0.6
  const phase = (((distance / cycle + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1
  const swing = clamp((phase - stance) / (1 - stance))
  const x = phase < stance ? cycle * (stance / 2 - phase) : cycle * stance * (e(swing) - 0.5)
  const y = -(running ? 42 : 21) * Math.sin(Math.PI * swing) ** 2
  return { x, y, planted: phase < stance }
}
function subtitle(f) {
  let q = film.phrases.find((p) => f >= p.start && f < p.end)
  if (!q) return
  if (film.captionStyle) return styledCaption(c, film, q, f)
  let s = 1 - 0.063 * (1 - r(q.start, q.start + 2, f))
  if (film.proof) {
    const { x, y } = captionBounds(q, 370)
    group(x, y, s)
    label(q.text, 0, 3, 370, 38, K, 10, K)
    label(q.text, 0, 0, 370, 38, q.accent ? '#ffdf69' : white, 8, K)
    end()
    return
  }
  const scene = film.scenes.findLast((x) => x.cut <= f)
  group(270, q.y ?? scene.captionY ?? 695, s)
  label(q.text, 0, 4, 479, 41, K, 10, K)
  label(q.text, 0, 0, 479, 41, white, 9, K)
  end()
}

let film
export function ink(ctx, frame, script) {
  c = ctx
  t = frame / 30
  F = frame
  c.lineCap = c.lineJoin = 'round'
  if (script) film = script
}
export { actor, hat, star, group, end, fade, box, path, v, glow, sparks, subtitle, label, circle, line, whoa }
