const { PI, sin, cos, abs, sqrt, pow, min, max, round, floor } = Math,
  T = 2 * PI,
  D = PI / 180
const K = '#20192a',
  egg = '#fff8e7',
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
  circle(x, y, R, grad(c.createRadialGradient(x, y, 0, x, y, R), [col + 'ff', col + '75', col + '21', col + '00']))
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
// The hats use the same attachment in close-ups, full figures and detached flight.
function hat(id, j = 0) {
  if (id === 'party') {
    path([-34, 4, 0, -96, 34, 4], ['#ffd04a', '#5ac8ff', '#ff8ad0', '#7ad37a'][j % 4], 4)
    for (let i = 1; i < 4; i++) line(-34 + i * 8.5, 4 - i * 25, 34 - i * 8.5, 4 - i * 25, '#ffffff', 5)
    circle(0, -98, 10, '#ff5a4f', 3)
    return
  }
  if (id === 'santa') {
    path([-60, 2, -36, -60, 10, -92, 62, -70, 70, -40, 52, 2], v(-90, 0, '#ff5a46', '#d8262d', '#a3171f'), 4)
    circle(70, -36, 15, '#fffdf4', 3.5)
    box(-70, -12, 140, 26, '#fffdf4', 4, K, 13)
    return
  }
  if (id === 'school') {
    // a 1960s student's peaked cap (gakubō): dark crown, flat top, black visor, gold badge
    box(-62, -34, 124, 40, '#1d1c24', 4, K, 10)
    oval(0, -34, 66, 12, '#2c2a36', 4)
    box(-62, -4, 124, 9, '#121118', 3)
    oval(14, 8, 70, 11, '#0d0c12', 3, K, -3)
    curve(-20, 6, 10, 12, 50, 8, '#5a5870', 2)
    circle(0, -17, 9, gold, 2)
    return
  }
  if (id === 'kid') {
    box(-66, -10, 132, 26, '#24426b', 4, K, 12)
    oval(17, 6, 70, 12, '#193450', 4, K, -3)
    oval(18, 2, 69, 9, '#628eb1', 2.5, K, -3)
    oval(1, -11, 76, 30, v(-40, 20, '#87c7e3', '#3766a1', '#223458'), 4)
    c.save()
    c.clip()
    for (let i = -8; i <= 8; i++) {
      let q = i * 10.2
      curve(i * 4, -42, 1.55 * q, -13, q, 23, '#fff7d8', 4.6)
    }
    oval(-17, -39, 59, 11, '#ffffff55')
    end()
    circle(-6, -40, 5, '#24416d', 2)
    curve(-65, -21, -31, -47, 22, -36, '#fff4be', 2)
  } else if (id === 'chief') {
    box(-66, -36, 132, 51, '#252b44', 4, K, 19)
    oval(0, -34, 75, 21, '#24517c', 4)
    box(-65, -10, 129, 10, gold, 3)
    oval(12, 6, 71, 11, K, 2)
    circle(12, -22, 10, gold, 2)
    star(12, -22, 9, egg)
  } else {
    let top = id === 'baron',
      dark = id === 'boss' || top,
      co = dark
        ? '#474058'
        : id === 'old'
          ? '#b94d3b'
          : ['#507871', '#cf7244', '#815d5e', '#727180', '#5d7b9e'][j % 5]
    oval(1, 3, 84, 12, K, 3)
    oval(-2, 0, 82, 10, co, 3)
    if (top) {
      path([-54, -1, -61, -83, 61, -83, 54, -1], h(-59, 58, '#21192c', '#564967', '#191626'), 4)
      oval(0, -82, 61, 8, co, 3)
      box(-54, -28, 108, 23, wine, 3)
      line(-41, -69, -39, -36, '#c4aec3', 3)
    } else {
      box(-57, -49, 114, 53, h(-58, 58, K, co, co, '#211828'), 4, K, [42, 42, 8, 8])
      box(-56, -14, 112, 15, id === 'boss' ? '#24213b' : '#603b38', 3, K, 4)
      curve(-46, -24, -41, -45, -13, -43, '#ffefd9aa', 3)
    }
    curve(-68, 1, -28, 10, 49, 5, dark ? '#88788e' : '#f6c789', 2)
  }
}
function head(id, em, opt) {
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
    hair = null,
    cap = null,
    beardColor = null,
    glasses = false,
    goatee = false,
  } = opt
  let kid = id === 'kid',
    boss = id === 'boss',
    ang = em === 'mad' || em === 'stern',
    shock = em === 'shock' || em === 'yell',
    joy = em === 'joy' || em === 'laugh',
    smirk = em === 'smug',
    worry = em === 'worry'
  let skin = color('#fffdf5', '#a649c0', flush)
  if (hair && hair.long) path([-74, -10, -80, 52, -52, 70, 52, 70, 80, 52, 74, -10], hair.color, 4)
  circle(0, 0, 73, v(-50, 72, skin, skin, color('#ead4ce', '#642f8a', flush)), 5)
  if (hair) {
    c.beginPath()
    c.moveTo(-74, 4)
    c.bezierCurveTo(-82, -78, 82, -88, 74, 4)
    c.bezierCurveTo(52, -30, hair.part ?? -10, -36, -20, -28)
    c.bezierCurveTo(-44, -26, -60, -12, -74, 4)
    paint(hair.color, 4)
    curve(-40, -58, -6, -70, 30, -60, '#ffffff40', 4)
  }
  if (kid || boss || id === 'baron' || beard) {
    let col = kid ? '#87462a' : beardColor || (boss || beard ? '#99858a' : '#30233b')
    for (let a of [-1, 1]) {
      group(0, 0, a, 0, 1)
      path([34, -50, 64, -36, 71, -22, 70, -9, 64, -13, 59, -4, 53, -22], col, 2.5)
      line(60, -27, 65, -19, kid ? '#db8449' : '#e3d1bc', 2)
      end()
    }
  }
  // Visor shadow and freckles.
  curve(-61, -30, 0, 1, 61, -30, '#4c2e411d', 13)
  group(look * 8, down * 7, 1, turn)
  if (kid) {
    for (let a of [-1, 1]) {
      oval(43 * a, 22, 12, 6, '#fa998599')
      for (let i = 0; i < 3; i++) circle((36 + i * 6) * a, 21 - (i % 2) * 4, 1.5, '#a94e3d')
    }
  }
  let blink = mod(t * 1.27 + 0.141 * j + ({ kid: 0.14, boss: 0.54, baron: 0.33 }[id] ?? 0.7), 4.45)
  for (let a of [-1, 1]) {
    group(24 * a, 3)
    if ((blink < 0.1 && !shock && !ang) || smirk || (joy && em === 'laugh')) {
      curve(-11, 4, 0, joy ? -9 : 11, 11, 4, K, 4.5)
    } else if (em === 'yell' || (em === 'mad' && talk > 0.7)) {
      poly([9 * a, -6, -6 * a, 2, 9 * a, 8], K, 5)
    } else {
      if (shock || worry) {
        oval(0, 0, 17, 19, white, 3.2)
        circle(look * 5, down * 6, 5, K)
      } else {
        oval(look * 4, down * 4, 7.3, ang ? 9 : 10.5, K)
        circle(look * 4 + 2, down * 4 - 4, 2.25, white)
      }
    }
    if (!smirk && em !== 'laugh') {
      let sl = ang ? 10 : worry ? -8 : 2,
        yy = shock ? -25 : ang ? -12 : joy ? -18 : -19
      curve(-12 * a, yy + sl * 0.55, -3 * a, yy - 3, 12 * a, yy - sl * 0.55, K, boss ? 6.6 : 5)
    }
    end()
  }
  if (id === 'baron' || beard) {
    for (let a of [-1, 1]) {
      group(0, 19, a, 0, 1)
      path([0, 0, 7, -4, 21, -1, 34, 5, 43, 1, 34, 13, 19, 14, 0, 7], beardColor || (beard ? '#b4a3a0' : '#3a2431'), 2)
      end()
    }
    if (beard === 'full') path([-46, 30, -40, 70, -14, 94, 0, 98, 14, 94, 40, 70, 46, 30, 22, 52, 0, 50, -22, 52], beardColor || '#f4f0ea', 3.5)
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
  } else {
    let rise = ang || worry ? -12 : smirk || em === 'smile' ? 13 : 0
    curve(-11, Y, 0, Y + rise, 12, Y - (smirk ? 6 : 0), K, 4.3)
  }
  if (id === 'baron') {
    circle(-24, 3, 21, null, 2.8, '#b67e32')
    curve(-44, 6, -70, 23, -51, 55, '#b67e32', 2)
  }
  end()
  if (goatee) {
    path([-20, 44, -14, 70, 0, 88, 14, 70, 20, 44, 8, 52, -8, 52], beardColor || '#f6f2ea', 3.5)
  }
  if (glasses) {
    for (let a of [-1, 1]) {
      c.beginPath()
      c.roundRect(24 * a - 17 + look * 8, -12 + down * 7, 34, 28, 9)
      c.lineWidth = 5.5
      c.strokeStyle = K
      c.stroke()
    }
    line(-7 + look * 8, 0 + down * 7, 7 + look * 8, 0 + down * 7, K, 5)
  }
  if (sweat) {
    group(55, 4 + 29 * sweat, 0.85)
    path([0, -15, 9, 2, 8, 9, 2, 13, -4, 13, -10, 7, -9, 0], '#61dbfe', 2.8)
    circle(-4, 4, 3, white)
    end()
  }
  if (steamOn) for (let a of [-1, 1]) steam(a * 58, -12, 0.78, a)
  if (!off) {
    group(0, -37 - hatLift, 1, 2 - hatLift * 0.16)
    hat(cap || id, j)
    end()
  }
}
function arm(x, y, X, Y, ex, ey, point = false) {
  poly([x, y, ex, ey, X, Y], K, 9)
  circle(X, Y, 7.4, K)
  if (point) line(X, Y, X + 17, Y - 5, K, 6)
}
function actor(id, x, y, s, opt = {}) {
  const {
    dir = 1,
    bend = 0,
    tilt = 0,
    em = 'calm',
    pose = 'rest',
    j = 0,
    walk = 0,
    sit = false,
    hop = 0,
    shadow = true,
    bob = 1,
    left,
    right,
    tip = 0,
    suit = null,
    trim = null,
    collar = true,
    hold = null,
    stringTie = false,
    cane = null,
  } = opt
  group(x, y, s * dir, 0, s)
  if (shadow && !sit) oval(2, 1, 58, 8, '#20152f58')
  const kid = id === 'kid',
    boss = id === 'boss',
    chief = id === 'chief',
    baron = id === 'baron'
  let cy = -82 + sin(t * 3.8 + j) * 2 * bob + abs(sin(walk)) * 3 - hop
  for (let a of [-1, 1]) {
    let w = walk ? stride(walk * 21.65, a, false) : { x: 0, y: 0 },
      fx = walk ? w.x * 0.79 : a * 21,
      fy = w.y * 0.7 - hop,
      kx = fx * 0.65 + a * 6 + 2,
      ky = cy * 0.55
    if (sit) {
      kx = a * 21
      ky = cy + 17
      fx = kx + sin(4 * t + j + a) * 12
      fy = cy + 74 + cos(4 * t + j + a) * 2
    }
    poly([a * 16, cy, kx, ky, fx, fy - 4], K, 8)
    line(fx - 2, fy - 3, fx + 12, fy - 3, K, 8)
  }
  group(0, cy, 1, bend)
  let col = kid
    ? '#129e96'
    : boss
      ? '#e59a26'
      : baron
        ? '#844778'
        : chief
          ? '#244e79'
          : ['#cc533d', '#33796c', '#d38138', '#745088', '#29698c'][j % 5]
  let bright = kid ? '#45e4c2' : boss ? '#ffe06c' : baron ? '#c77494' : chief ? '#447ca7' : col
  if (suit) {
    col = suit[0]
    bright = suit[1] ?? suit[0]
  }
  box(-42, -118, 84, 126, h(-45, 45, col, bright, col), 5, K, [34, 34, 20, 20])
  path([-42, -25, -19, -10, 36, -13, 40, 0, 27, 8, -28, 8, -40, 0], '#292036b0')
  line(4, -77, 4, -13, '#452739', 2)
  if (trim) {
    box(-42, -10, 84, 16, trim, 3, K, 6)
    box(-4, -118, 14, 124, trim, 3, K, 5)
    box(-42, -48, 84, 12, K, 2, K, 3)
    box(-6, -50, 18, 16, gold, 2.5, K, 3)
  } else if (!kid && collar) {
    path([-22, -102, 26, -102, 4, -58], egg, 2.5)
    path([0, -89, 9, -89, 12, -73, 4, -60, -3, -73], K)
  } else if (!kid) {
    path([-24, -116, 26, -116, 2, -96], egg, 2.5)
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
  if (!trim) for (let i = 0; i < 3; i++) circle(7, -50 + 15 * i, 3.1, egg, 1.4)
  if (stringTie) {
    path([-20, -104, 4, -96, -20, -86], K)
    path([28, -104, 4, -96, 28, -86], K)
    circle(4, -96, 5, K)
    line(1, -94, -4, -62, K, 2.5)
    line(7, -94, 12, -62, K, 2.5)
  }
  if (boss || baron) {
    for (let i = 0; i <= 12; i++) circle(9 + i * 2.1, -25 + 10 * sin((i * PI) / 12) - i * 1.2, 2.2, gold, 1.2)
    line(25, -40, 38, -40, K, 3)
  }
  let L = left || [-40, -9, -48, -43],
    R = right || [43, -12, 51, -46]
  if (pose === 'hips') {
    L = [-32, -31, -65, -43]
    R = [31, -29, 65, -45]
  }
  if (pose === 'fold') {
    R = [-29, -50, 50, -38]
    L = [36, -42, -48, -33]
  }
  if (pose === 'point') {
    L = [-36, -27, -58, -37]
    R = [112, -68 + tip, 76, -64]
  }
  if (pose === 'cheer') {
    L = [-89, -130, -68, -83]
    R = [88, -130, 67, -86]
  }
  if (pose === 'pockets') {
    L = [-21, -18, -53, -46]
    R = [23, -18, 54, -46]
  }
  if (walk) {
    L = [-39 + sin(walk) * 26, -12, -50, -44]
    R = [42 - sin(walk) * 26, -10, 52, -44]
  }
  if (pose === 'cane') {
    R = [63, -37, 60, -64]
    line(62, -38, 69, 83, K, 6)
    circle(63, -40, 10, gold, 3)
    L = [-36, -29, -60, -43]
  }
  if (cane) {
    // long white cane from the right hand to a tip given in ground units (0 = floor)
    const tx = cane[0], ty = -cy + cane[1], dx = tx - R[0], dy = ty - R[1], n = Math.hypot(dx, dy)
    line(R[0], R[1], tx, ty, K, 10)
    line(R[0] + (dx / n) * 16, R[1] + (dy / n) * 16, tx - (dx / n) * 4, ty - (dy / n) * 4, '#fbfbf6', 5.5)
    line(R[0], R[1], R[0] + (dx / n) * 16, R[1] + (dy / n) * 16, '#2b2733', 8)
    circle(tx, ty, 4.5, '#3a3540')
  }
  arm(-32, -76, ...L)
  arm(33, -76, ...R, pose === 'point')
  if (hold) {
    group(R[0], R[1])
    hold(c)
    end()
    circle(R[0], R[1], 7.4, K)
  }
  group(0, -152, 1, tilt)
  head(id, em, opt)
  end()
  end()
  end()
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
export function handPoint(opt = {}) {
  // Right-hand position in actor units, matching actor() pose rules.
  let R = opt.right || [43, -12, 51, -46]
  if (opt.pose === 'hips') R = [31, -29]
  if (opt.pose === 'fold') R = [-29, -50]
  if (opt.pose === 'point') R = [112, -68 + (opt.tip || 0)]
  if (opt.pose === 'cheer') R = [88, -130]
  if (opt.pose === 'pockets') R = [23, -18]
  return R
}
function subtitle(f) {
  let q = film.phrases.find((p) => f >= p.start && f < p.end)
  if (!q) return
  let s = 1 - 0.063 * (1 - r(q.start, q.start + 2, f))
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
export { actor, hat, star, group, end, box, path, v, glow, sparks, subtitle, label, circle, line, whoa, oval, curve, h, fade }
export const ctx = () => c
