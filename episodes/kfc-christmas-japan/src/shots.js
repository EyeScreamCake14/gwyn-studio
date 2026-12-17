// "Kentucky for Christmas": one factory per planned shot. Every pose, camera and
// effect is a function of the absolute frame F, so seeks and renders are deterministic.
import { sightline } from './continuity.js'
import {
  T, I, cam, F, t, PI, TAU, V, C, sin, cos, abs, min, max, scene, fx,
  world, camera, screen, player, group, box, cyl, ball, plate, mesh, mat, basic, texture, cached, halo, shadow, batch, clamp, s, lerp, mix, rand,
} from './world.js'
import {
  night, room, street, interior, bucket3D, slip3D, hand3D, tree, table, plateAt, cake, snow, snowWindow, bubble, turkey, cross, g2d,
  heldBucket, raisedBucket, heldSlip, heldMic, relief, locator, proj, outline, stripes, RED, CREAM, TEAL, FONT, japan, iconTex, resetHooks, runHooks, japanSweep, roundel, wordmark, mapCredit, drawBucket,
} from './kit.js'
import { pmat, tbox, tplane, building, cityRing, mountains, pine, bokehStreet, curtain } from './photo.js'
import { soft } from './kit.js'

const K = '#20192a'
const HAIR = '#1b1722'
// Cast. Proportions and colours stay fixed across shots.
const CAST = {
  yui: { off: true, hair: { color: HAIR, long: true }, suit: TEAL, collar: false },
  partner: { off: true, hair: { color: '#2a2230' }, suit: ['#2f4f7a', '#4a74a8'] },
  kid: {},
  oka: { off: true, hair: { color: '#15121c', part: 20 }, suit: ['#c98a1e', '#f2c14a'] },
  okaOld: { off: true, hair: { color: '#a9a4b0', part: 20 }, suit: ['#c98a1e', '#f2c14a'] },
  okaSanta: { cap: 'santa', beard: 'full', beardColor: '#fffdf4', suit: ['#c8202a', '#ef4a3f'], trim: '#fffdf4' },
  statueSanta: { beard: true, goatee: true, glasses: true, beardColor: '#f6f2ea', hair: { color: '#f3efe6', part: 30 }, cap: 'santa', suit: ['#c8202a', '#ef4a3f'], trim: '#fffdf4', bob: 0 },
  guest: { cap: 'guest', hair: { color: '#9a6431' }, suit: ['#5d6f8f', '#7f93b5'], j: 2 },
  staff: { off: true, hair: { color: '#211a24' }, suit: ['#b8322c', '#e0503f'] },
  host: { off: true, hair: { color: '#3a2a20', long: true }, suit: ['#3d5fa8', '#5c82cc'] },
  // The Colonel statue: white hair, glasses, white moustache and goatee, black string tie, white suit.
  statue: { off: true, beard: true, goatee: true, glasses: true, beardColor: '#f6f2ea', hair: { color: '#f3efe6', part: 30 }, suit: ['#e3ded2', '#ffffff'], collar: false, stringTie: true, bob: 0 },
  gran: { off: true, hair: { color: '#b7b2bd' }, suit: ['#7d4f86', '#a874b0'] },
}
const crowdLook = (j) => ({ off: true, hair: { color: ['#1b1722', '#3a2a20', '#5a3b2a', '#1b1722', '#b7b2bd'][j % 5], long: j % 2 === 1 }, suit: [['#cc533d', '#e8735a'], ['#33796c', '#4fa392'], ['#d38138', '#f0a352'], ['#745088', '#9a74ad'], ['#29698c', '#4b8fb3'], ['#8a3f5c', '#b5607f']][j % 6], j })
const actor = (key, scale = 0.75) => {
  const show = player(key, scale)
  return (x, y, z, opt = {}) => show(x, y, z, { ...CAST[key], ...opt })
}
const head = (x, y, z, scale = 0.75, r = 26, name = 'face') => g2d(x, y + 1.78 * scale, z, r, name)
const pop = (a, b = a + 8) => {
  const u = clamp((F - a) / (b - a))
  return u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3 + 0.3 * sin(u * PI)
}
// ---------- 1 · street queue ----------
const STATUE = [0.3, 0.3, -4.3]
function streetSet(era, withStatue = true) {
  night(0.011)
  const st = street(era)
  snow(80, 0.85)
  const plinth = tbox(scene, pmat('concrete_floor', { tint: '#b9bccb' }), STATUE[0], 0.15, STATUE[2], 0.9, 0.3, 0.9, 1)
  outline(plinth, 0.02)
  if (withStatue) {
    const fig = actor('statueSanta', 0.78)
    st.statue = () => fig(STATUE[0], STATUE[1], STATUE[2], { em: 'smile', dir: 1, look: 0.4, left: [-66, -60, -58, -40] })
  }
  return st
}
function queue(n, z0 = -3.6, gap = 1.05, x0 = 2.0) {
  const people = []
  for (let i = 0; i < n; i++) people.push({ show: player('q' + i, 0.72 + rand(i * 7) * 0.06), x: x0 + (rand(i * 3) - 0.5) * 0.35, z: z0 + i * gap, j: i })
  return people
}
function streetQueue() {
  const st = streetSet()
  const people = queue(7)
  const yui = actor('yui', 0.74)
  return () => {
    const a = s(0, 100)
    camera(lerp([0.4, 1.0, 9.6], [0.9, 1.35, 6.4], a), lerp([2.6, 1.5, -4], [2.7, 1.7, -5.2], a), 50)
    people.forEach((p, i) => {
      if (i === 4) return
      p.show(p.x, 0.07, p.z, { ...crowdLook(p.j + 1), dir: -1, look: -0.3, em: i % 3 ? 'calm' : 'smile', tilt: 3 * sin(t * 1.3 + i) })
    })
    st.statue()
    const Y = people[4]
    yui(Y.x - 0.25, 0.07, Y.z, { dir: -1, em: 'smile', look: -0.5, hold: heldSlip, right: [44, -70, 56, -40] })
    fx.push(() => {
      locator(26, 46, 150, [[139.692, 35.69, 'TOKYO', s(26, 38)]], s(12, 24))
      if (F > 12) { I.fade(s(12, 24)); I.label('Natural Earth', 101, 234, 140, 12, '#ffffff', 3, K); I.end() }
    })
    const sign = st.sign.getWorldPosition(V())
    return [head(Y.x - 0.25, 0.07, Y.z, 0.74, 20, 'yui'), sightline(cam, 'shop', sign, 40, [st.lamps])]
  }
}
// ---------- 2 / 21 · close inserts of the slip ----------
function insertSet() {
  night(0.0)
  scene.fog = null
  scene.getObjectByName('sky').visible = false
  scene.background = C('#1a1d3e')
  // out-of-focus street behind the counter, larger than any view of it
  plate(scene, basic('#ffffff', bokehStreet(3), { fog: false }), 0, 0.6, -9, 16, 16)
  for (let i = 0; i < 10; i++)
    halo(scene, (rand(i) - 0.5) * 7, (rand(i + 5) - 0.3) * 6, -5 - rand(i + 9) * 3, 1.2 + rand(i * 2) * 1.6, ['#ffc060', '#ff6a5a', '#7ad0ff', '#ffe6a0'][i % 4], 0.3)
  const counter = tbox(scene, pmat('painted_plaster_wall', { tint: '#f6efe2', rough: 0.45, bump: 0.4 }), 0, -0.95, -0.2, 6, 0.1, 2, 0.8)
  box(scene, mat('#ffffff', { map: stripes(12) }), 0, -1.5, 0.79, 6, 1.0, 0.02)
}
function slipInsert() {
  insertSet()
  snow(40, 0.6)
  const yh = hand3D(scene)
  const slip = slip3D(yh.socket, 0, 0.2, 0, 1.3)
  return () => {
    const lift = s(112, 140)
    yh.g.position.set(0, mix(-0.9, -0.35, lift), 0.2)
    yh.g.rotation.set(0.05 * sin(t * 2), 0.15, -0.1 + 0.03 * sin(t * 1.3))
    camera([0, 0.0, mix(2.0, 1.7, s(112, 177))], [0, -0.1, 0], 40)
    const p = slip.getWorldPosition(V()).add(V(0, 0, 0.01))
    return [sightline(cam, 'slip', p, 50, [yh.g])]
  }
}
// ---------- 3 · counter reveal ----------
function shopInterior(era = 'now') {
  room()
  const old = era === '1970'
  const g = interior(old ? '#e9a65a' : '#f3e1c6', old ? '#7a5034' : '#c9b8a6', 9, 7, 3.4, { floor: old ? 'old_wooden_floor_01' : 'floor_tiles_02', floorTile: old ? 2 : 1.6, ceiling: old ? '#efe2c8' : '#f1efea' })
  // menu panels with simple food icons, no text
  for (let i = 0; i < 3; i++) {
    const pnl = box(g, old ? '#5b3424' : '#2d2a3d', -1.6 + i * 1.6, 2.5, -3.42, 1.4, 0.8, 0.04)
    plate(g, basic('#ffffff', cached('menu' + i, () => texture(256, 160, (d) => {
      d.fillStyle = old ? '#5b3424' : '#2d2a3d'
      d.fillRect(0, 0, 256, 160)
      I.ink(d, 0)
      d.fillStyle = '#ffd27a'
      for (let k = 0; k < 3; k++) { d.beginPath(); d.ellipse(60 + k * 68, 80, 26, 20, 0.4, 0, TAU); d.fill() }
    }))), -1.6 + i * 1.6, 2.5, -3.39, 1.3, 0.72)
  }
  const counter = group(g, 0, 0, -1.4)
  const top = tbox(counter, pmat('painted_plaster_wall', { tint: '#f6efe2', rough: 0.45, bump: 0.4 }), 0, 0.88, 0, 5, 0.08, 0.9, 0.8)
  outline(top, 0.01)
  box(counter, mat('#ffffff', { map: stripes(16) }), 0, 0.42, 0.45, 5, 0.84, 0.02)
  tbox(counter, pmat('fine_grained_wood', { tint: old ? '#e08a5a' : '#d8504a' }), 0, 0.42, 0, 5, 0.84, 0.88, 1)
  const register = box(counter, '#4a4f6b', 1.6, 1.1, 0, 0.5, 0.36, 0.4)
  outline(register, 0.04)
  return { g, counter }
}
function counterReveal() {
  const { g } = shopInterior()
  const staff = actor('staff', 0.72),
    yui = actor('yui', 0.74),
    q1 = player('q1', 0.73),
    q2 = player('q2', 0.75)
  return () => {
    const a = s(177, 236)
    camera(lerp([-1.2, 0.95, 6.2], [-0.5, 1.55, 5.4], a), lerp([-0.1, 1.2, -1.2], [-0.1, 1.45, -1.2], a), 50)
    const up = s(240, 252)
    staff(0.5, 0, -2.2, { dir: -1, em: up > 0.5 ? 'joy' : 'smile', hold: up > 0.02 ? raisedBucket(0.85) : null, right: [mix(40, 76, up), mix(-14, -96, up), 64, -60] })
    yui(-0.75, 0, 0.1, { dir: 1, em: F > 250 ? 'joy' : 'smile', look: 0.6, down: -0.4, hold: heldSlip, right: [44, -70, 56, -40] })
    q1(-1.9, 0, 1.3, { ...crowdLook(2), dir: 1, look: 0.4 })
    q2(-2.7, 0, 2.3, { ...crowdLook(3), dir: 1, look: 0.4 })
    const bubbleK = s(184, 192) * (1 - s(222, 228))
    const [bx, by] = screen(-0.75, 2.05, 0.1)
    fx.push(() => bubble(bx + 70, by - 40, bubbleK * 0.9, () => { turkey(); cross(s(206, 220)) }))
    return [head(-0.75, 0, 0.1, 0.74, 24, 'yui'), head(0.5, 0, -2.2, 0.72, 22, 'staff')]
  }
}
// ---------- 4 · calendar ----------
function calendarTex(month, first, days, ring = 0, hl = 25, title) {
  const cnv = document.createElement('canvas')
  cnv.width = 512
  cnv.height = 560
  const d = cnv.getContext('2d')
  const tex = new T.CanvasTexture(cnv)
  tex.colorSpace = T.SRGBColorSpace
  function draw(ring) {
    d.fillStyle = '#fffaf0'
    d.fillRect(0, 0, 512, 560)
    d.fillStyle = RED
    d.fillRect(0, 0, 512, 100)
    d.textAlign = 'center'
    d.textBaseline = 'middle'
    d.fillStyle = '#ffffff'
    d.font = '900 60px ' + FONT
    d.fillText(title, 256, 52)
    const wd = ['日', '月', '火', '水', '木', '金', '土']
    d.font = '900 30px ' + FONT
    wd.forEach((w, i) => {
      d.fillStyle = i === 0 ? RED : i === 6 ? '#2f63b8' : '#20192a'
      d.fillText(w, 40 + i * 72, 132)
    })
    d.font = '900 38px ' + FONT
    for (let n = 1; n <= days; n++) {
      const cell = first + n - 1,
        col = cell % 7,
        row = floor(cell / 7)
      d.fillStyle = col === 0 ? RED : col === 6 ? '#2f63b8' : '#20192a'
      d.fillText(String(n), 40 + col * 72, 186 + row * 70)
      if (n === hl && ring > 0) {
        d.strokeStyle = '#e3342f'
        d.lineWidth = 7
        d.beginPath()
        d.ellipse(40 + col * 72, 186 + row * 70, 32, 28, -0.3, -PI / 2, -PI / 2 + TAU * ring)
        d.stroke()
      }
    }
    tex.needsUpdate = true
  }
  draw(ring)
  return { tex, draw }
}
const floor = Math.floor
function calendar() {
  room()
  scene.background = C('#f2d9b8')
  const desk = tbox(scene, pmat('fine_grained_wood', { tint: '#d9a27a', rough: 0.6 }), 0, -0.05, 0, 12, 0.1, 8, 1.2)
  tbox(scene, pmat('beige_wall_001', { tint: '#fff0dc' }), 0, 3, -1.6, 14, 8, 0.1, 2)
  const cal = calendarTex(12, 2, 31, 0, 25, '12月  DECEMBER')
  const stand = group(scene, 0, 0, 0)
  const easel = box(stand, '#3a3550', 0, 0.55, -0.12, 1.25, 1.2, 0.08)
  easel.rotation.x = -0.25
  const page = plate(stand, basic('#ffffff', cal.tex), 0, 0.6, -0.06, 1.15, 1.26)
  page.rotation.x = -0.25
  cyl(scene, '#e3342f', 0.9, 0.04, 0.4, 0.04, 0.6, 'x')
  let last = -1
  return () => {
    const r = s(318, 342)
    if (abs(r - last) > 0.01) { cal.draw(r); last = r }
    // the 25 is in row 4 (cells start Tue 1 Dec 2026), col 5 (Fri)
    const u = (40 + 5 * 72) / 512 - 0.5,
      v = 0.5 - (186 + 3 * 70) / 560
    const target = [u * 1.15, 0.6 + v * 1.26 * cos(0.25), -0.06 - v * 1.26 * sin(0.25)]
    const a = s(280, 378) // still easing in when the cut lands at 360, so the shot never freezes
    camera(lerp([0, 0.9, 2.8], [target[0] * 0.3, 0.6, 1.9], a), lerp([0, 0.6, 0], [target[0] * 0.3, target[1] + 0.05, target[2]], a), 44)
    return [g2d(...target, 26, 'date')]
  }
}
// ---------- 5 · one in a hundred ----------
function hundred() {
  night(0.006)
  tbox(scene, pmat('concrete_pavement', { tint: '#b4b8c8' }), 0, -0.05, 0, 400, 0.1, 400, 2.5)
  cityRing(scene, 0, 0, 30, 70, 40, 5, 12, 45)
  cityRing(scene, 0, 0, 90, 180, 50, 9, 20, 80)
  const crowd = group()
  const cols = ['#7f86a8', '#6f7a99', '#8d8aa6', '#68708f', '#7b84a0', '#8a8fb0']
  let lit
  for (let r = 0; r < 10; r++)
    for (let c = 0; c < 10; c++) {
      const x = (c - 4.5) * 0.7 + (rand(r * 10 + c) - 0.5) * 0.15,
        z = (r - 4.5) * 0.7 + (rand(r * 13 + c) - 0.5) * 0.15
      if (r === 6 && c === 3) { lit = [x, z]; continue }
      cyl(crowd, cols[(r * 3 + c) % 6], x, 0.32, z, 0.13, 0.64)
      ball(crowd, '#fff4e6', x, 0.8, z, 0.15)
    }
  batch(crowd)
  const gold = mat('#ffd04a', { emissive: '#ffb020', emissiveIntensity: 0 })
  const bodyLit = cyl(scene, gold, lit[0], 0.32, lit[1], 0.13, 0.64)
  const headLit = ball(scene, '#fff4e6', lit[0], 0.8, lit[1], 0.15)
  outline(bodyLit, 0.12)
  const glow = halo(scene, lit[0], 0.7, lit[1], 3.6, '#ffd04a', 0)
  return () => {
    const on = s(372, 382)
    gold.emissiveIntensity = on * 1.2
    glow.material.opacity = on * 0.8
    headLit.position.y = 0.8 + 0.12 * on * abs(sin((F - 372) * 0.25)) * (F < 400)
    camera([mix(2.2, 1.6, s(360, 442)), 9.5, 9.5], [0, 0, 0.3], 50)
    return [g2d(lit[0], 0.8, lit[1], 18, 'one')]
  }
}
// ---------- home sets ----------
function home(era = 'now') {
  room()
  const old = era === '1970'
  const wall = old ? '#e8b57a' : era === '1995' ? '#cfe0d6' : '#f1e2cf'
  interior(wall, old ? '#7a5034' : '#a9805e', 8, 7, 3.2, { floor: old ? 'old_wooden_floor_01' : 'laminate_floor', wall: 'beige_wall_001' })
  snowWindow(scene, -1.6, 1.9, -3.43, 1.5, 1.0)
  return { wall }
}
function question() {
  home()
  const tr = tree(scene, 2.0, 0, -2.2, 0.9)
  table(scene, 0, 0, -0.6)
  const kid = actor('kid', 0.5),
    yui = actor('yui', 0.74)
  const b = bucket3D(scene, -0.3, 3, -0.45, 0.6, true)
  return () => {
    const land = s(470, 520)
    b.position.y = mix(3.2, 0.79, land * land)
    b.rotation.y = 0.6 * (1 - land)
    camera([mix(0.2, 0.0, s(442, 558)), 1.55, mix(5.6, 5.0, s(442, 558))], [0, 1.0, -0.9], 48)
    const shrug = s(456, 470)
    kid(0.45, 0, -1.6, { em: F > 520 ? 'joy' : 'worry', sit: false, left: [-70, mix(-30, -96, shrug), -58, -50], right: [70, mix(-30, -96, shrug), 58, -50], tilt: 8 * shrug })
    yui(-1.2, 0, -1.3, { dir: 1, em: 'smile', look: 0.5 })
    const [qx, qy] = screen(0.45, 1.6, -1.6)
    fx.push(() => {
      const k = s(450, 462) * (1 - s(536, 550))
      if (k > 0) I.label('?', qx + 52, qy - 30, 80, 92 * k, '#ffd04a', 12, K)
    })
    return [head(0.45, 0, -1.6, 0.5, 18, 'kid'), g2d(-0.3, 1.0, -0.45, 20, 'bucket')]
  }
}
// ---------- 7 · map ----------
function map1970() {
  world(false, 0.004)
  relief(scene)
  const [ox, oz] = proj(135.532, 34.809),
    [nx, nz] = proj(136.907, 35.182),
    [tx, tz] = proj(139.692, 35.69)
  const pinMat = mat(RED)
  const pins = [[ox, oz], [nx, nz]].map(([x, z]) => {
    const g = group(scene, x, 0.12, z)
    cyl(g, '#20192a', 0, 0.25, 0, 0.012, 0.5)
    const h = ball(g, pinMat, 0, 0.52, 0, 0.07)
    outline(h, 0.15)
    shadow(g, 0, 0.005, 0, 0.25, 0.25, 0.6)
    return g
  })
  return () => {
    const a = s(558, 640),
      b = s(700, 770)
    const drift = (F - 558) / 225
    const look = [mix(0.4, mix(ox, nx, 0.25), a) + (nx - ox) * 0.55 * b + 0.12 * drift, 0, mix(0.6, 1.0, a)]
    camera([look[0], mix(17, 4.4, a) - 0.35 * drift, look[2] + mix(9, 4.4, a) - 0.25 * drift], look, 48)
    const ka = s(645, 659),
      kb = s(741, 755)
    pins[0].scale.setScalar(max(0.001, ka))
    pins[0].position.y = 0.12 + 0.6 * (1 - ka)
    pins[1].scale.setScalar(max(0.001, kb))
    pins[1].position.y = 0.12 + 0.6 * (1 - kb)
    const O = screen(ox, 0.7, oz),
      N = screen(nx, 0.7, nz),
      Tk = screen(tx, 0.15, tz)
    fx.push(() => {
      if (ka > 0.5) I.label("OSAKA · EXPO '70", O[0], O[1] - 34, 300, 26, '#ffffff', 8, K)
      if (kb > 0.5) I.label('NAGOYA', N[0], N[1] - 34, 200, 26, '#ffffff', 8, K)
      const dash = s(700, 740)
      if (dash > 0) {
        const c = I.ctx()
        c.save()
        c.setLineDash([10, 9])
        c.lineWidth = 5
        c.strokeStyle = '#ffffff'
        c.beginPath()
        const P = screen(ox, 0.15, oz),
          Q = screen(nx, 0.15, nz)
        c.moveTo(P[0], P[1])
        c.quadraticCurveTo((P[0] + Q[0]) / 2, min(P[1], Q[1]) - 60, mix(P[0], Q[0], dash), mix(P[1], Q[1], dash) - 60 * sin(dash * PI) * 0.5)
        c.stroke()
        c.restore()
      }
      if (a < 0.6) I.label('TOKYO', Tk[0], Tk[1] - 20, 160, 22, '#ffffff', 7, K)
      mapCredit()
    })
    return ka > 0.5 ? [g2d(ox, 0.7, oz, 16, 'osaka'), ...(kb > 0.5 ? [g2d(nx, 0.7, nz, 16, 'nagoya')] : [])] : [g2d(0, 0, 0, 10, 'map')]
  }
}
// ---------- 8 · slow store, 1970 ----------
function slowStore() {
  shopInterior('1970')
  const oka = actor('oka', 0.72)
  for (let i = 0; i < 4; i++) {
    cyl(scene, '#c0612b', -1.8 + i * 1.2, 0.35, 0.2, 0.22, 0.06)
    cyl(scene, '#3a3550', -1.8 + i * 1.2, 0.18, 0.2, 0.04, 0.34)
  }
  const clock = group(scene, 2.6, 2.4, -3.38)
  const face = cyl(clock, '#fffaf0', 0, 0, 0, 0.32, 0.04, 'z', 32)
  outline(face, 0.05)
  const hand = box(clock, K, 0, 0.12, 0.04, 0.03, 0.24, 0.01)
  return () => {
    hand.parent.rotation.z = -F * 0.06
    camera([mix(-0.4, -0.1, s(783, 820)), 2.4, 4.4], [0.2, 1.15, -1.8], 46)
    oka(0.3, 0, -1.95, { em: 'worry', down: 0.6, look: 0.4, bend: -6, left: [-14, -70, -48, -50], tilt: -8 })
    return [head(0.3, 0, -1.95, 0.72, 22, 'okawara')]
  }
}
// ---------- 9 · Christmas 1970 ----------
function xmas1970() {
  home('1970')
  const low = group(scene, 0, 0, -0.8)
  const top = tbox(low, pmat('fine_grained_wood', { tint: '#e0a070' }), 0, 0.42, 0, 2.2, 0.08, 1.3, 1)
  outline(top, 0.02)
  for (let a of [-1, 1]) for (let b of [-1, 1]) cyl(low, '#6b3f26', a * 0.95, 0.2, b * 0.5, 0.05, 0.4)
  const bulbs = []
  for (let i = 0; i < 22; i++) {
    const u = i / 21
    bulbs.push(ball(scene, mat(['#ff5a4f', '#ffd04a', '#6fd3ff', '#7dff8a'][i % 4], { emissive: ['#ff3a2f', '#ffb020', '#2fb3ff', '#2fe060'][i % 4], emissiveIntensity: 0 }), -3.6 + u * 7.2, 2.75 - sin(u * PI * 3) * 0.12, -3.38, 0.06))
  }
  const ck = cake(scene, -0.6, 0.46, -0.8, 1.3)
  const centre = plateAt(scene, 0.15, 0.47, -0.8, 0.2)
  const spot = halo(scene, 0.15, 0.7, -0.8, 1.6, '#fff1c0', 0)
  const dad = actor('partner', 0.6),
    mom = actor('gran', 0.6),
    kid = actor('kid', 0.42)
  return () => {
    const on = s(864, 870)
    bulbs.forEach((b, i) => (b.material.emissiveIntensity = on * (0.7 + 0.5 * (((F >> 3) + i) % 2))))
    const ckk = pop(881, 893)
    ck.scale.setScalar(max(0.001, ckk * 1.3))
    spot.material.opacity = s(920, 935) * 0.55
    camera([mix(-0.7, 0.5, s(820, 975)), 1.6, 5.0], [mix(-0.3, 0.2, s(820, 975)), 0.8, -1.0], 48)
    dad(-1.25, 0, -1.4, { dir: 1, sit: false, em: 'smile', look: 0.5, suit: ['#7a5a3a', '#a07850'], hair: { color: '#1b1722' } })
    mom(1.3, 0, -1.4, { dir: -1, em: 'smile', look: -0.5, suit: ['#c06a4a', '#e08a64'], hair: { color: '#1b1722', long: true } })
    kid(0.3, 0, -1.9, { em: F > 930 ? 'worry' : 'joy', look: -0.2 })
    return [head(0.3, 0, -1.9, 0.42, 14, 'kid'), g2d(0.15, 0.5, -0.8, 14, 'plate')]
  }
}
// ---------- 10 · fork ----------
function fork() {
  night(0.004)
  snow(60, 0.8)
  tbox(scene, pmat('snow_02', { tint: '#dfe6fb' }), 0, -0.05, -60, 1400, 0.1, 1400, 4)
  mountains(scene, 0, -20, 430, 9, 120, 260, { depth: 260, haze: 0.0016, tile: 44, moon: 0.52 })
  mountains(scene, 0, -20, 200, 4, 30, 95, { depth: 160, haze: 0.0013, moon: 0.34 })
  for (let i = 0; i < 70; i++) {
    const a = rand(i * 3) * PI * 2,
      r = 9 + rand(i * 7) * 60,
      x = Math.cos(a) * r,
      z = -10 + Math.sin(a) * r
    if (abs(x) < 3.5 && z > -8) continue
    pine(scene, x, z, 0.8 + rand(i) * 0.9)
  }
  const path = pmat('asphalt_snow', { tint: '#c9cede' })
  const p0 = tbox(scene, path, 0, 0.01, 3, 1.6, 0.03, 8, 2)
  for (let a of [-1, 1]) {
    const b = tbox(scene, path, a * 2.2, 0.012, -4, 1.4, 0.03, 9, 2)
    b.rotation.y = a * 0.55
  }
  const post = group(scene, 0, 0, -0.4)
  const pole = cyl(post, '#6b4430', 0, 1.2, 0, 0.05, 2.4)
  outline(pole, 0.05)
  const arrows = [-1, 1].map((a, i) => {
    const g = group(post, 0, 1.75 - i * 0.55, 0)
    const board = box(g, '#f3e4c8', a * 0.55, 0, 0, 0.9, 0.46, 0.06)
    outline(board, 0.03)
    const tip = mesh(new T.CylinderGeometry(0.3, 0.3, 0.06, 3), '#f3e4c8', g, a * 1.08, 0, 0)
    tip.rotation.set(PI / 2, a > 0 ? PI / 2 : -PI / 2, 0)
    outline(tip, 0.05)
    const icon = plate(g, basic('#ffffff', iconTex(i ? 'santa' : 'bucket')), a * 0.5, 0, 0.035, 0.42, 0.42)
    return g
  })
  for (let i = 0; i < 6; i++) tree(scene, (rand(i) > 0.5 ? 1 : -1) * (4 + rand(i + 3) * 5), 0, -6 - rand(i * 5) * 10, 1 + rand(i) * 0.6, 0.3)
  return () => {
    const a = s(975, 1030)
    camera([0, mix(0.6, 1.7, a), mix(6.5, 4.4, a)], [0, mix(0.9, 1.45, a), -0.4], 50)
    arrows.forEach((g, i) => (g.rotation.y = 0.25 * sin((F - 995 - i * 4) * 0.3) * (1 - s(995, 1025)) * (F > 995)))
    return [g2d(-0.55, 1.75, -0.4, 22, 'left sign'), g2d(0.55, 1.2, -0.4, 22, 'right sign')]
  }
}
// ---------- 11 · KFC's version ----------
function kfcVersion() {
  shopInterior('1970')
  const guest = actor('guest', 0.84),
    staff = actor('staff', 0.7),
    clerk = player('sales', 0.72)
  return () => {
    const a = s(1037, 1290)
    camera(lerp([-0.9, 1.6, 6.2], [0.1, 1.7, 4.6], a), lerp([0.2, 1.35, -1.2], [0.8, 1.45, -1.8], a), 50)
    const sigh = s(1120, 1140) * (1 - s(1180, 1200))
    guest(-0.8, 0, 0.0, { dir: 1, em: F < 1180 ? 'worry' : 'smile', look: 0.4, bend: 6 * sigh, down: 0.3 * sigh, tilt: -6 * sigh })
    staff(0.4, 0, -2.2, { dir: -1, em: 'smile', look: -0.4 })
    const perk = s(1258, 1270)
    clerk(1.7, 0, -2.5, { off: true, hair: { color: '#5a3b2a' }, suit: ['#3d5fa8', '#5c82cc'], dir: -1, em: perk > 0.5 ? 'joy' : 'calm', look: -0.8, hop: 10 * perk * (1 - s(1278, 1290)), tilt: -6 * perk })
    const bk = s(1092, 1102) * (1 - s(1228, 1238))
    const [bx, by] = screen(-0.8, 2.25, 0)
    const [cx, cy] = screen(1.7, 1.9, -2.5)
    fx.push(() => {
      bubble(bx + 66, by - 46, bk * 0.9, () => { turkey(); cross(s(1140, 1166)) })
      if (perk > 0) { I.whoa(cx, cy - 20, 0.9 * perk); I.sparks(cx + 30, cy - 60, (F - 1266) / 20, 12) }
    })
    return F < 1180 ? [head(-0.8, 0, 0, 0.84, 24, 'customer'), head(1.7, 0, -2.5, 0.72, 18, 'staff')] : [head(1.7, 0, -2.5, 0.72, 18, 'staff')]
  }
}
// ---------- 12 · Okawara as Santa ----------
function okawaraSanta() {
  room()
  interior('#bfe3f0', '#d9b48a', 9, 7, 3.2, { floor: 'hinoki_planks', floorTile: 2.5 })
  for (let i = 0; i < 26; i++) {
    const u = i / 25
    box(scene, ['#ff5a4f', '#ffd04a', '#5ac8ff', '#7ad37a'][i % 4], -4 + u * 8, 2.7 - sin(u * PI * 2) * 0.18, -3.38, 0.22, 0.12, 0.04)
  }
  const tr = tree(scene, 2.9, 0, -2.6, 0.85)
  const santa = actor('okaSanta', 0.74)
  const kids = [0, 1, 2, 3, 4].map((i) => player('k' + i, 0.45))
  return () => {
    const walkX = mix(-3.2, -0.6, s(1290, 1420))
    camera([mix(-2.0, 0.3, s(1290, 1430)), 1.0, 5.6], [mix(-1.8, 0.3, s(1290, 1430)), 1.0, -1.0], 50)
    const w = (walkX + 3.2) / (0.74 * 0.0076 * 21.65)
    santa(walkX, 0, -0.6, { dir: 1, em: 'joy', walk: F < 1420 ? w : 0, hold: heldBucket(0.55), right: [46, -14, 54, -48] })
    const cheer = s(1440, 1452)
    kids.forEach((k, i) => {
      const x = 0.05 + i * 0.38,
        z = -1.4 + (i % 2) * 0.5
      k(x, 0, z, { ...crowdLook(i + 2), dir: -1, em: cheer > 0.5 || (F > 1380 && i % 2) ? 'joy' : 'smile', look: -0.8, pose: cheer > 0.5 && (i + (F >> 3)) % 3 ? 'cheer' : 'rest', hop: 14 * cheer * abs(sin(t * 7 + i)) })
    })
    return [head(walkX, 0, -0.6, 0.74, 22, 'okawara'), ...(F > 1365 ? [head(0.8, 0, -0.9, 0.45, 14, 'kids')] : [])]
  }
}
// ---------- 13 · the TV claim ----------
function tvClaim() {
  room()
  scene.background = C('#1c2246')
  const set = interior('#2c3f78', '#6a6480', 8, 6, 3.6, { floor: 'concrete_floor', wall: 'grey_plaster', ceiling: '#3a3d52' })
  for (let i = 0; i < 5; i++) box(scene, i % 2 ? '#e7b04a' : '#d8562f', -3 + i * 1.5, 1.8, -2.92, 1.1, 2.6, 0.05)
  cyl(scene, '#6b4430', -0.7, 0.3, -0.75, 0.3, 0.6)
  cyl(scene, '#6b4430', 0.7, 0.3, -0.75, 0.3, 0.6)
  const host = actor('host', 0.7),
    oka = actor('okaOld', 0.72)
  // foreground CRT
  const tv = group(scene, 1.35, 0, 2.2)
  const cab = tbox(tv, pmat('fine_grained_wood', { tint: '#c07a4a', rough: 0.5 }), 0, 0.75, 0, 1.15, 0.9, 0.8, 0.8)
  outline(cab, 0.02)
  cyl(tv, '#3a3550', -0.4, 0.15, 0, 0.04, 0.3)
  cyl(tv, '#3a3550', 0.4, 0.15, 0, 0.04, 0.3)
  const scrC = document.createElement('canvas')
  scrC.width = 160
  scrC.height = 120
  const sd = scrC.getContext('2d')
  const scrT = new T.CanvasTexture(scrC)
  const scr = plate(tv, basic('#ffffff', scrT), -0.08, 0.78, 0.405, 0.8, 0.62)
  return () => {
    const back = s(1688, 1712)
    camera(lerp([0, 1.5, 4.8], [0.5, 1.35, 6.6], back), lerp([0, 1.3, -0.6], [0.6, 1.05, 0.8], back), 50)
    const nod = F > 1600 && F < 1700 ? 5 * sin((F - 1600) * 0.35) : 0
    host(-0.7, 0.0, -0.55, { dir: 1, em: 'smile', look: 0.6, hold: heldMic, right: [70, -96, 58, -60] })
    oka(0.7, 0.0, -0.55, { dir: -1, em: F > 1640 ? 'smug' : 'smile', look: -0.6, tilt: nod })
    const stat = s(1700, 1706)
    const img = sd.createImageData(160, 120)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = rand(i * 0.37 + F * 13.1) * 255
      img.data[i] = mix(40, n, stat)
      img.data[i + 1] = mix(60, n, stat)
      img.data[i + 2] = mix(120, n, stat)
      img.data[i + 3] = 255
    }
    sd.putImageData(img, 0, 0)
    scrT.needsUpdate = true
    const [qx, qy] = screen(1.27, 0.78, 2.61)
    fx.push(() => {
      const k = s(1708, 1720)
      if (k > 0 && back > 0.95) I.label('?', qx, qy + 6, 90, 90 * k, '#ffd04a', 12, K)
    })
    return back > 0.97 ? [g2d(1.27, 0.78, 2.61, 30, 'tv'), head(0.7, 0, -0.55, 0.72, 14, 'okawara')] : [head(-0.7, 0, -0.55, 0.7, 20, 'host'), head(0.7, 0, -0.55, 0.72, 20, 'okawara')]
  }
}
// ---------- 14 / 15 · 1974 campaign and slogan ----------
// Reconstruction of the 1974 "Kentucky for Christmas" ad from the user's reference:
// a red Colonel logo square, the slogan, and a family in party hats around the bucket.
// Drawn in GWYN ink; the photograph itself is not reproduced.
function posterTex() {
  return cached('poster74', () =>
    texture(1024, 1280, (d, w, h) => {
      I.ink(d, 0)
      const bg = d.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, '#5a2b2a'); bg.addColorStop(1, '#2c1820')
      d.fillStyle = bg; d.fillRect(0, 0, w, h)
      for (let i = 0; i < 60; i++) {
        d.fillStyle = ['#ffd04a88', '#ff5a4f77', '#7ad0ff77'][i % 3]
        d.beginPath(); d.arc(560 + rand(i) * 440, 360 + rand(i + 9) * 520, 4 + rand(i * 3) * 7, 0, TAU); d.fill()
      }
      // red logo square, top left
      d.fillStyle = RED; d.fillRect(40, 40, 230, 260)
      d.save(); d.translate(155, 140); roundel(d, 82); d.restore()
      wordmark(d, 155, 262, 56, '#ffffff')
      // slogan, top right
      d.textAlign = 'center'; d.textBaseline = 'middle'
      d.font = '900 108px "WenQuanYi Zen Hei", ' + FONT
      d.lineJoin = 'round'
      for (const [txt, y] of [['クリスマスには', 120], ['ケンタッキー', 250]]) {
        d.lineWidth = 16; d.strokeStyle = '#20192a'; d.strokeText(txt, 640, y, 700)
        d.fillStyle = '#ffffff'; d.fillText(txt, 640, y, 700)
      }
      // family around the bucket
      d.save(); d.translate(0, 0)
      const fam = [
        ['ad-mom', 230, 1120, 1.25, { off: true, hair: { color: '#1b1722', long: true }, suit: ['#f3efe6', '#ffffff'], collar: false, em: 'joy', look: 0.5, dir: 1 }],
        ['ad-dad', 760, 1120, 1.35, { off: true, hair: { color: '#1b1722' }, suit: ['#6b6f7a', '#8a8f9a'], em: 'joy', look: -0.5, dir: -1 }],
        ['ad-girl', 120, 1230, 0.95, { cap: 'party', j: 0, hair: { color: '#1b1722', long: true }, suit: ['#c8202a', '#ef4a3f'], collar: false, em: 'laugh', look: 0.6, dir: 1 }],
        ['ad-boy', 900, 1230, 0.95, { cap: 'party', j: 1, hair: { color: '#1b1722' }, suit: ['#2f6e5c', '#4fa392'], collar: false, em: 'joy', look: -0.6, dir: -1 }],
      ]
      for (const [id, x, y, k, o] of fam) I.actor(id, x, y, k, { shadow: false, bob: 0, ...o })
      d.save(); d.translate(512, 1210); drawBucket(d, 2.1); d.restore()
      d.restore()
      d.lineWidth = 14; d.strokeStyle = '#fffaf0'; d.strokeRect(7, 7, w - 14, h - 14)
    }),
  )
}
function stage() {
  room()
  scene.background = C('#120e22')
  // a theatre stage: plank floor, velvet curtains on three sides and a dark fly tower above
  tbox(scene, pmat('dark_wooden_planks', { tint: '#a8949c', rough: 0.55 }), 0, -0.05, 0, 40, 0.1, 40, 2)
  curtain(scene, 0, -5, 32, 16)
  curtain(scene, -8.5, 2, 16, 16, PI / 2)
  curtain(scene, 8.5, 2, 16, 16, -PI / 2)
  tbox(scene, pmat('dark_wooden_planks', { tint: '#2a2230' }), 0, 16, 0, 40, 0.2, 40, 2)
  // stage lights on a pipe overhead
  cyl(scene, '#2a2b3d', 0, 7.2, -1.5, 0.05, 16, 'x')
  for (let i = 0; i < 7; i++) {
    const can = cyl(scene, '#20202a', -6 + i * 2, 6.9, -1.5, 0.16, 0.45, 'y', 14)
    can.rotation.x = 0.5
    ball(scene, mat('#fff1c0', { emissive: '#ffe2a0', emissiveIntensity: 1 }), -6 + i * 2, 6.75, -1.4, 0.12)
  }
  const ped = cyl(scene, '#f3e4c8', 0, 0.45, 0, 0.9, 0.9, 'y', 32)
  outline(ped, 0.02)
  cyl(scene, mat('#ffffff', { map: stripes(16) }), 0, 0.9, 0, 0.93, 0.06, 'y', 32)
  const beam = mesh(new T.ConeGeometry(1.6, 6, 32, 1, true), basic('#fff1c0', null, { transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide }), scene, 0, 3.4, 0)
  const b = bucket3D(scene, -0.25, 0.93, 0, 0.95)
  const bottle = group(scene, 0.45, 0.93, 0.05)
  const glass = cyl(bottle, '#3c7a3a', 0, 0.28, 0, 0.11, 0.56)
  outline(glass, 0.06)
  cyl(bottle, '#3c7a3a', 0, 0.66, 0, 0.04, 0.22)
  cyl(bottle, '#8a1f2a', 0, 0.79, 0, 0.045, 0.06)
  const lab = cyl(bottle, '#fffaf0', 0, 0.28, 0, 0.112, 0.18)
  const banner = plate(scene, basic('#ffffff', posterTex(), { side: T.DoubleSide }), 0, 3.15, -0.6, 2.0, 2.5)
  return { b, bottle, banner }
}
function campaign1974() {
  const { b, bottle, banner } = stage()
  return () => {
    const ang = mix(-0.7, 0.1, s(1776, 1900)) + 0.12 * clamp((F - 1880) / 140)
    const dolly = 0.4 * clamp((F - 1880) / 140)
    camera([sin(ang) * (6.6 - dolly), 2.3, cos(ang) * (6.6 - dolly)], [0, 2.15, 0], 50)
    const kb = s(1900, 1915),
      kw = s(1938, 1951),
      un = s(1985, 2008)
    b.position.y = 0.93 + 3.5 * (1 - kb) ** 2
    b.visible = F >= 1890
    bottle.position.y = 0.93 + 3.5 * (1 - kw) ** 2
    bottle.visible = F >= 1925
    banner.scale.set(2.0, max(0.001, 2.5 * un), 1)
    banner.position.y = 4.4 - 1.25 * un
    banner.visible = un > 0
    // "the idea goes nationwide": the country fills from south-west to north-east
    const vis = s(1790, 1802) * (1 - s(1890, 1902))
    fx.push(() => japanSweep(275, 380, 330, s(1858, 1898), vis))
    return [g2d(0, 1.2, 0, 30, 'pedestal')]
  }
}
function slogan() {
  const { banner } = stage()
  return () => {
    camera([0, mix(3.1, 3.55, s(2020, 2100)), mix(5.4, 4.3, s(2020, 2100))], [0, mix(3.0, 3.6, s(2020, 2100)), -0.6], 46)
    banner.scale.set(2.0, 2.5, 1)
    fx.push(() => {
      for (let i = 0; i < 60; i++) {
        const sp = 70 + rand(i) * 90,
          x = (rand(i + 3) * 560 + 20 * sin(t * 3 + i)) % 560,
          y = ((F - 2020) / 30) * sp + rand(i + 9) * -300 - 40
        if (y > 980) continue
        I.group(x, y, 1, (t * 300 + i * 40) % 360)
        I.box(-6, -3, 12, 6, ['#ffd04a', '#ff5a4f', '#ffffff', '#6fd3ff'][i % 4])
        I.end()
      }
    })
    return [g2d(0, 3.6, -0.6, 60, 'poster')]
  }
}
// ---------- 16 · carry home ----------
function carryHome() {
  night(0.008)
  snow(80, 0.85)
  // a snowy residential lane: photo snow and road, plaster houses with tiled roofs,
  // apartment blocks behind and the city beyond
  tbox(scene, pmat('snow_02', { tint: '#dfe6fb' }), 0, -0.06, -60, 400, 0.1, 300, 4)
  tbox(scene, pmat('asphalt_snow', { tint: '#b8bdd0' }), 0, 0.0, 0, 400, 0.04, 1.4, 2)
  const glow = mat('#ffd9a0', { emissive: '#ffc879', emissiveIntensity: 1 })
  const roofM = pmat('clay_roof_tiles', { tint: '#8d93a6' })
  for (let i = 0; i < 14; i++) {
    const x = -14 + i * 3.2,
      hx = x
    tbox(scene, pmat('painted_plaster_wall', { tint: ['#f0dcc2', '#d9e2ee', '#f0d0c8'][i % 3] }), hx, 1.3, -3.2, 2.6, 2.6, 2.2, 2)
    for (let k of [-0.6, 0.6]) {
      plate(scene, glow, hx + k, 1.55, -2.09, 0.62, 0.55)
      tbox(scene, pmat('fine_grained_wood', { tint: '#5a3a2a' }), hx + k, 1.55, -2.085, 0.04, 0.55, 0.02, 1)
    }
    const roof = mesh(new T.ConeGeometry(2.0, 1.0, 4), roofM, scene, hx, 3.1, -3.2)
    roof.rotation.y = PI / 4
    // fence and a gap between houses
    tbox(scene, pmat('grey_plaster', { tint: '#c8ccd8' }), hx, 0.4, -1.6, 3.0, 0.8, 0.12, 1)
  }
  for (let i = 0; i < 12; i++) building(scene, -20 + i * 7, -16 - rand(i) * 6, 6, 8, 10 + rand(i * 3) * 10, (i + 2) % 5, i + 20, 0.5)
  cityRing(scene, 0, -10, 70, 160, 40, 21, 15, 50, (x, z) => z > -30)
  const dad = actor('partner', 0.74)
  return () => {
    const x = mix(-4, 2.4, s(2125, 2235, F) * 0 + (F - 2125) / 110)
    camera([x + 0.3, 1.15, 4.8], [x + 0.6, 0.75, 0], 44)
    const w = (x + 4) / (0.74 * 0.0076 * 21.65)
    dad(x, 0.02, 0, { dir: 1, walk: w, em: 'smile', look: 0.5, hold: heldBucket(0.55), right: [46, -14, 54, -48] })
    return [head(x, 0.02, 0, 0.74, 22, 'father')]
  }
}
// ---------- 17 · the statue ----------
function statue() {
  const st = streetSet('now', false)
  const fig = actor('statue', 0.78)
  const [X, Y, Z] = STATUE
  return () => {
    camera([X + mix(-1.1, -0.85, s(2235, 2380)), 0.55, Z + mix(3.4, 2.8, s(2235, 2380))], [X, 1.55, Z], 46)
    const red = F >= 2336
    const drop = s(2322, 2338)
    const o = red
      ? { suit: ['#c8202a', '#ef4a3f'], trim: '#fffdf4', stringTie: false, cap: 'santa', off: false }
      : { cap: 'santa', off: drop <= 0, hatLift: 260 * (1 - drop) }
    fig(X, Y, Z, { em: 'smile', dir: 1, look: 0.4, left: [-66, -60, -58, -40], ...o })
    const [px, py] = screen(X, 1.6, Z)
    fx.push(() => {
      const k = clamp((F - 2333) / 14)
      if (k > 0 && k < 1)
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU
          I.fade(1 - k)
          I.circle(px + cos(a) * 90 * k, py + sin(a) * 120 * k, 26 * (1 - k * 0.5), '#ffffff', 3)
          I.end()
        }
    })
    return [head(X, Y, Z, 0.78, 26, 'statue')]
  }
}
// ---------- 18 · generations ----------
function generations() {
  room()
  const room3 = interior('#e8b57a', '#7a5034', 8, 7, 3.2, { floor: 'old_wooden_floor_01', wall: 'beige_wall_001' })
  const { walls, floor: floorMesh } = room3.userData
  snowWindow(scene, -1.6, 1.9, -3.43, 1.5, 1.0)
  table(scene, 0, 0, -0.6)
  const b = bucket3D(scene, 0, 0.79, -0.6, 0.7)
  const crt = tbox(scene, pmat('fine_grained_wood', { tint: '#c07a4a', rough: 0.5 }), 2.4, 0.9, -2.8, 0.8, 0.7, 0.6, 0.8)
  const flat = box(scene, '#20192a', 2.4, 1.3, -3.4, 1.4, 0.8, 0.05)
  const a1 = actor('partner', 0.62), a2 = actor('gran', 0.62), kidA = actor('kid', 0.42)
  const kid2 = player('g2kid', 0.42), kid3 = player('g3kid', 0.4)
  const eras = [
    { wall: pmat('beige_wall_001', { tint: soft('#e8b57a', 0.35) }), floor: pmat('old_wooden_floor_01', { tint: soft('#7a5034', 0.35), rough: 0.7 }) },
    { wall: pmat('beige_wall_001', { tint: soft('#cfe0d6', 0.35) }), floor: pmat('laminate_floor', { tint: soft('#a9805e', 0.35), rough: 0.7 }) },
    { wall: pmat('beige_wall_001', { tint: soft('#f1e2cf', 0.35) }), floor: pmat('laminate_floor', { tint: soft('#b8916c', 0.35), rough: 0.7 }) },
  ]
  return () => {
    const e = F < 2417 ? 0 : F < 2453 ? 1 : 2
    walls.forEach((w) => (w.material = eras[e].wall))
    floorMesh.material = eras[e].floor
    crt.visible = e < 2
    flat.visible = e === 2
    // same framing in every era so the change reads; a slow push keeps the shot alive
    const pz = (F - 2380) / 110
    camera([0, 1.7 - 0.1 * pz, 5.6 - 0.45 * pz], [0, 0.95, -1.0], 48)
    const childA = { off: true, hair: { color: e === 2 ? '#b7b2bd' : HAIR }, suit: ['#d38138', '#f0a352'] }
    if (e === 0) {
      a1(-1.15, 0, -1.4, { dir: 1, em: 'smile', look: 0.5, suit: ['#7a5a3a', '#a07850'], hair: { color: HAIR } })
      a2(1.15, 0, -1.4, { dir: -1, em: 'smile', look: -0.5, suit: ['#c06a4a', '#e08a64'], hair: { color: HAIR, long: true } })
      kidA(0.5, 0, -1.8, { ...childA, em: 'joy' })
    } else {
      a1(-1.15, 0, -1.4, { dir: 1, em: 'joy', look: 0.5, ...childA })
      a2(1.15, 0, -1.4, { dir: -1, em: 'smile', look: -0.5, suit: e === 1 ? ['#3d5fa8', '#5c82cc'] : ['#7d4f86', '#a874b0'], hair: { color: e === 2 ? '#b7b2bd' : '#3a2a20', long: true } })
      kid2(0.5, 0, -1.8, { ...crowdLook(e === 1 ? 4 : 1), em: 'joy' })
      if (e === 2) kid3(-0.45, 0, -1.7, { ...crowdLook(5), em: 'laugh' })
    }
    fx.push(() => {
      for (const c of [2417, 2453]) {
        const k = 1 - clamp(abs(F - c - 0.5) / 3)
        if (k > 0) { I.fade(k * 0.85); I.box(0, 0, 540, 960, '#fff6e4'); I.end() }
      }
    })
    return [g2d(0, 0.79, -0.6, 22, 'bucket'), head(-1.15, 0, -1.4, 0.62, 18, 'child A')]
  }
}
// ---------- 19 · October ----------
function october() {
  room()
  scene.background = C('#f2d9b8')
  tbox(scene, pmat('fine_grained_wood', { tint: '#d9a27a', rough: 0.6 }), 0, -0.05, 0, 12, 0.1, 8, 1.2)
  tbox(scene, pmat('beige_wall_001', { tint: '#fbe8d2' }), 0, 3, -1.4, 14, 8, 0.1, 2)
  const oct = calendarTex(10, 4, 31, 0, 0, '10月  OCTOBER')
  const sep = calendarTex(9, 2, 30, 0, 0, '9月  SEPTEMBER')
  const calG = group(scene, -0.3, 0.52, -0.75)
  calG.rotation.x = -0.2
  plate(calG, basic(K), 0, 0, -0.006, 0.93, 1.01)
  const back = plate(calG, basic('#ffffff', oct.tex), 0, 0, 0, 0.9, 0.98)
  const hinge = group(calG, 0, 0.49, 0.01)
  const flip = plate(hinge, basic('#ffffff', sep.tex, { side: T.DoubleSide }), 0, -0.49, 0, 0.9, 0.98)
  const sl = slip3D(scene, 0.12, 0.012, 0.42, 1.6) // near the lens, low in frame, so the caption sits between it and the calendar
  sl.rotation.x = -PI / 2
  sl.rotation.z = 0.15
  const yh = hand3D(scene)
  // A04 fix (A13): the pen is held at the fingertips with its nib on the slip, ahead of the hand,
  // and blue ink appears behind the nib, so the shot reads as writing.
  const penG = group(scene)
  const body = cyl(penG, '#2f63b8', 0, 0.2, 0, 0.016, 0.3)
  outline(body, 0.2)
  const grip = cyl(penG, '#1d2a44', 0, 0.075, 0, 0.0175, 0.06)
  const nib = mesh(new T.ConeGeometry(0.016, 0.05, 16), '#d8dde6', penG, 0, 0.025, 0)
  nib.rotation.x = PI
  outline(nib, 0.2)
  const cap = cyl(penG, '#f1f3f7', 0, 0.355, 0, 0.0165, 0.02)
  const clip = box(penG, '#c9ced8', 0.018, 0.3, 0, 0.006, 0.08, 0.012)
  const ink = []
  const N = 46
  const path = (t) => [-0.125 + 0.15 * t + 0.005 * sin(t * 31), 0.075 + 0.01 * sin(t * 47) * sin(t * 9 + 1) - 0.002 * t]
  for (let i = 0; i < N; i++) {
    const [ax, ay] = path(i / N),
      [bx, by] = path((i + 1) / N)
    const seg = plate(sl, basic('#1f3f8f'), (ax + bx) / 2, (ay + by) / 2, 0.002, Math.hypot(bx - ax, by - ay) + 0.003, 0.0055)
    seg.rotation.z = Math.atan2(by - ay, bx - ax)
    seg.visible = false
    ink.push(seg)
  }
  const tipW = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    pinch = new T.Vector3(),
    hx = new T.Vector3(),
    hy = new T.Vector3(),
    hz = new T.Vector3(),
    basisM = new T.Matrix4(),
    hdir = new T.Vector3()
  return () => {
    hinge.rotation.x = -PI * 0.95 * s(2493, 2510)
    flip.visible = hinge.rotation.x > -PI * 0.9
    const w = s(2514, 2572)
    const lift = (1 - s(2508, 2516)) * 0.05 + s(2572, 2580) * 0.03
    const [lx, ly] = path(w)
    tipW.set(lx, ly, 0.003)
    sl.localToWorld(tipW)
    tipW.y += lift
    ink.forEach((g, i) => (g.visible = i < w * N - 0.5))
    // pen leans back toward the camera and to the right, as a right hand holds it
    dir.set(0.42, 0.72, 0.55).normalize()
    penG.position.copy(tipW)
    penG.quaternion.setFromUnitVectors(up, dir)
    hdir.set(0.6, 0.22, 0.77).normalize()
    // fingers point down the barrel at the nib; palm and sleeve run back along the pen toward the lens
    hy.copy(hdir).negate()
    hz.copy(up).addScaledVector(hy, -up.dot(hy)).normalize()
    hx.crossVectors(hy, hz)
    yh.g.quaternion.setFromRotationMatrix(basisM.makeBasis(hx, hy, hz))
    pinch.copy(hdir).multiplyScalar(0.16).add(tipW)
    const off = new T.Vector3(0, 0.12, 0.0).applyQuaternion(yh.g.quaternion)
    yh.g.position.copy(pinch).sub(off)
    camera([0.08, mix(1.2, 1.05, s(2490, 2580)), mix(1.9, 1.65, s(2490, 2580))], [0.0, 0.3, -0.2], 48)
    return [g2d(0.12, 0.02, 0.42, 26, 'slip'), g2d(-0.3, 0.52, -0.75, 24, 'calendar')]
  }
}
// ---------- 20 · rush ----------
function rush() {
  const st = streetSet()
  const people = queue(11, -3.8, 0.85)
  const lone = player('lone', 0.74)
  return () => {
    camera([0.9, 1.35, 6.4], [2.7, 1.7, -5.2], 50)
    st.statue()
    const crowd = F >= 2650
    if (!crowd) lone(3.6, 0.07, -4.0, { ...crowdLook(3), dir: -1, look: -0.4 })
    people.forEach((p, i) => {
      if (i > 9) return
      const k = pop(2650 + i * 2, 2660 + i * 2)
      if (k > 0) p.show(p.x, 0.07, p.z, { ...crowdLook(p.j + 1), dir: -1, look: -0.3, em: i % 3 ? 'calm' : 'smile', hop: 30 * (1 - min(1, k)) * (k > 0) })
    })
    const sign = st.sign.getWorldPosition(V())
    return [sightline(cam, 'shop', sign, 40, [st.lamps])]
  }
}
// ---------- 21 · slip returns ----------
function slipReturn() {
  insertSet()
  snow(40, 0.6)
  const yh = hand3D(scene)
  const sh = hand3D(scene, '#b8322c')
  const slip = slip3D(scene, 0, 0, 0, 1.4)
  const b = bucket3D(scene, 2.2, -0.9, -0.5, 0.7)
  const P = V(), Q = V()
  return () => {
    const reach = s(2722, 2745)
    yh.g.position.set(mix(-0.35, -0.12, reach), mix(-0.9, -0.35, reach), 0.2)
    yh.g.rotation.set(0, 0.15, -0.25 * reach)
    const take = s(2748, 2766),
      away = s(2772, 2800)
    // Yui's slip, then the staff hand reaches in from the right (clear of the top caption) and pinches its top edge
    yh.g.updateMatrixWorld(true)
    yh.socket.getWorldPosition(P)
    const held = P.clone().add(V(0, 0.2, 0.012))
    sh.g.rotation.set(0, 0, PI * 0.62)
    sh.g.position.set(0, 0, 0)
    sh.g.updateMatrixWorld(true)
    sh.socket.getWorldPosition(Q)
    const grip = held.clone().add(V(0, 0.2, 0)).sub(Q)
    sh.g.position.set(mix(1.15, grip.x, take) + 1.2 * away, mix(0.3, grip.y, take) - 0.1 * away, 0.15)
    sh.g.updateMatrixWorld(true)
    // the slip rides on the hand that holds it: Yui until frame 2766, then the staff hand
    const yours = F < 2766
    if (yours) slip.position.copy(held)
    else slip.position.copy(sh.socket.getWorldPosition(Q)).add(V(0, -0.2, 0.012))
    slip.rotation.set(0, 0, -0.25 * reach * (1 - away))
    const slide = s(2790, 2825)
    b.position.x = mix(2.2, 0.22, slide)
    camera([0, 0.0, 1.9], [0, -0.1, 0], 40)
    return F < 2734 ? [g2d(0, 0, 0, 10, 'insert')] : F < 2772 ? [sightline(cam, 'slip', slip.position.clone().add(V(0, 0, 0.01)), 50, [yh.g, sh.g])] : F > 2822 ? [g2d(b.position.x, -0.5, -0.5, 30, 'bucket')] : [g2d(yh.g.position.x, yh.g.position.y, 0.2, 20, 'hand')]
  }
}
// ---------- 22 · final table ----------
function finalTable() {
  home()
  const tr = tree(scene, 2.1, 0, -2.3, 0.95)
  table(scene, 0, 0, -0.6)
  bucket3D(scene, 0, 0.79, -0.6, 0.7)
  plateAt(scene, -0.6, 0.8, -0.4)
  plateAt(scene, 0.6, 0.8, -0.4)
  cake(scene, -0.95, 0.8, -0.3, 1.0)
  const fridge = box(scene, '#e8eef6', -2.2, 1.0, -2.9, 0.9, 2.0, 0.8)
  outline(fridge, 0.01)
  const pinned = slip3D(scene, -2.2, 1.45, -2.49, 1.6)
  const yui = actor('yui', 0.74),
    partner = actor('partner', 0.76),
    kid = actor('kid', 0.48),
    gran = actor('gran', 0.66)
  return () => {
    const a = s(2850, 2971)
    camera([mix(0.2, -0.7, a), mix(1.5, 1.7, a), mix(4.2, 5.7, a)], [mix(0.05, -0.65, a), 1.05, -1.2], 50)
    yui(-1.25, 0, -1.25, { dir: 1, em: 'joy', look: 0.5 })
    partner(1.35, 0, -1.3, { dir: -1, em: 'smile', look: -0.5 })
    kid(0.6, 0, -1.75, { em: F > 2930 ? 'laugh' : 'joy', pose: F > 2950 ? 'cheer' : 'rest', hop: 10 * s(2950, 2960) * abs(sin(t * 6)) })
    gran(-0.5, 0, -2.0, { dir: 1, em: 'smile', look: 0.3 })
    return [head(0.6, 0, -1.75, 0.48, 16, 'kid'), g2d(0, 0.79, -0.6, 22, 'bucket'), ...(F > 2935 ? [g2d(-2.2, 1.45, -2.49, 10, 'pinned slip')] : [])]
  }
}
const wrap = (factory) => () => {
  resetHooks()
  const update = factory()
  return (...a) => {
    runHooks()
    return update(...a)
  }
}
const list = {
  'street-queue': streetQueue,
  'slip-insert': slipInsert,
  'counter-reveal': counterReveal,
  calendar,
  hundred,
  question,
  'map-1970': map1970,
  'slow-store': slowStore,
  'xmas-1970': xmas1970,
  fork,
  'kfc-version': kfcVersion,
  'okawara-santa': okawaraSanta,
  'tv-claim': tvClaim,
  'campaign-1974': campaign1974,
  slogan,
  'carry-home': carryHome,
  statue,
  generations,
  october,
  rush,
  'slip-return': slipReturn,
  'final-table': finalTable,
}
export const shots = Object.fromEntries(Object.entries(list).map(([k, f]) => [k, wrap(f)]))
