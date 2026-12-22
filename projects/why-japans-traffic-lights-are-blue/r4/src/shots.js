// "Why Japan's Traffic Lights Are Blue": one factory per shot. Frames are absolute (30 fps) unless noted.
import { sightline, visibleTarget } from './continuity.js'

// GWYN 3.1 hands: one palette per character, kept on every pose in the shots where they point.
const HANDS = {
  old: { sleeve: '#c0462f', fold: '#7e2a1e', trim: null },
  kid: { sleeve: '#2f9a86', fold: '#1d6458', trim: null },
  host: { sleeve: '#c0462f', fold: '#7e2a1e', trim: null },
  chief: { sleeve: '#2c4f86', fold: '#1b3157', trim: '#e9b14e' },
}
// Resting wrist beside the hip, in the actor's own drawing units.
const REST = [46, -14]
// Blend two live targets while the arm swings between them (no visible cue during the swing).
const between = (a, b, k) => ({ name: 'swing', x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), r: mix(a.r, b.r, k), visible: true })
import {
  T,
  I,
  cam,
  F,
  t,
  PI,
  world,
  scene,
  camera,
  player,
  group,
  box,
  cyl,
  ball,
  beam,
  plate,
  halo,
  shadow,
  mat,
  steel,
  timber,
  basic,
  batch,
  texture,
  clamp,
  s,
  sin,
  cos,
  rand,
  lerp,
  mix,
  abs,
  fx,
  V,
} from './world.js'
import {
  GO,
  GREEN,
  DEEPBLUE,
  YELLOW,
  RED,
  signal,
  signal1930,
  street,
  card,
  tag,
  ring,
  badge,
  locator,
  tint,
  grainLines,
  project,
  guardAt,
  ctx,
  DAY,
  NIGHT,
  car,
} from './sets.js'
import { realWorld, cast, photo, pbox, ground, city, grid, terrain, fbm, water } from './photo.js'
// 1930s and 1940s Tokyo: brick, stone and early concrete offices.
const OLD = ['Facade018A', 'Facade020A', 'Facade021A', 'Facade019A']

// r4: the daytime street, brighter and warmer to sit with the drawn cast, clouds drifting slowly.
const STREET = { world: { exposure: 1.32, environment: 1.15, sunIntensity: 9 }, warm: 0.35, drift: 0.0004, fogColor: '#c6c4be' }
// Idle life: a slow breath (the drawing stretches from the feet) and small head turns.
const breathe = (show, ph = 0) => (show.o.scale.y = show.k * 512 * (1 + 0.012 * sin(F * 0.1 + ph)))
const idle = (ph, a = 0.18) => a * sin(F * 0.031 + ph) + 0.06 * sin(F * 0.083 + ph * 2)
const talk = (a, b, f = F) => (f >= a && f < b ? 0.45 + 0.4 * abs(sin(f * 0.9)) : 0)
const pop = (a, b, d = 6) => s(a, a + d) * (1 - s(b - d, b))
const LEO = [-0.55, 0.16, 4.25],
  HOST = [0.62, 0.16, 4.5]

// ---------- Opening and closing crossing ----------
function crossing(closing) {
  realWorld(false, 0.012, STREET)
  const { set, sig, sway } = street(false)
  const leo = cast('kid', 0.9),
    host = cast('host', 0.98)
  const a0 = closing ? 2872 : 0
  // r4: traffic passes while the light is red. Japan drives on the left: westbound in the near lane, eastbound far.
  const west = car(scene, 40, 1.8, PI, '#e8eef2', { roof: true }),
    east = car(scene, -40, -1.8, 0, '#2c5d9e', { roof: true })
  const drive = (c, x) => {
    c.position.x = x
    c.visible = Math.abs(x) < 34
  }
  return (u, f) => {
    const on = closing ? s(2923, 2927) : 0
    sig.set({ red: 1 - on, go: on })
    sway(F)
    if (!closing) {
      drive(west, 18 - 0.3 * (F - 20))
      drive(east, -20 + 0.3 * (F - 60))
    } else {
      drive(west, 9 - 0.32 * (F - 2872))
      drive(east, -99)
    }
    const push = closing ? s(2990, 3200) : s(0, 160)
    const p0 = [-1.2, 1.7, 12.2],
      p1 = closing ? [-0.5, 1.65, 10.9] : [-0.9, 1.65, 11.2]
    camera(lerp(p0, p1, push), lerp([0.4, 2.7, 0], [0.1, 2.45, 1.2], push), 50)
    let leoOpt = { pose: 'rest', em: 'calm', look: 0.4, down: 0 }
    let hostOpt = { j: 0, pose: 'rest', em: 'calm', look: -0.5 + idle(1.3, 0.14), talk: 0, dir: -1, tilt: 1.5 * sin(F * 0.05 + 2) }
    if (!closing) {
      hostOpt.talk = talk(3, 24)
      hostOpt.em = F < 40 ? 'smile' : 'calm'
      leoOpt = { pose: 'pockets', em: F < 30 ? 'calm' : 'smile', look: 0.6 + idle(0), down: F > 120 ? -0.4 : 0, tilt: 1.5 * sin(F * 0.045) }
    } else {
      hostOpt.em = F >= 2970 ? 'joy' : 'smile'
      hostOpt.talk = talk(3004, 3020)
      hostOpt.look = F >= 2960 ? -0.7 : 0.2
      hostOpt.down = F < 2960 ? -0.6 : 0
      const up = s(3045, 3060)
      leoOpt = {
        pose: F >= 3078 ? 'cheer' : 'pockets',
        em: F >= 3078 ? 'joy' : F >= 3045 ? 'smile' : 'calm',
        look: 0.3 + idle(0) * (1 - up),
        down: -1.1 * up,
        tilt: F >= 3100 ? 5 * sin((F - 3100) * 0.18) * (1 - s(3130, 3170)) : 1.5 * sin(F * 0.045),
        hop: F >= 3078 ? 10 * abs(sin((F - 3078) * 0.2)) * (1 - s(3090, 3120)) : 0,
      }
    }
    breathe(leo, 0)
    breathe(host, 2.1)
    leo(...LEO, leoOpt)
    host(...HOST, hostOpt)
    const k = closing ? 0 : pop(76, 150, 8)
    if (k) fx.push(() => locator('tokyo', 'TOKYO, JAPAN', k))
    if (closing) fx.push(() => ring(...project(sig.lamp('go')).slice(0, 2), 30, GO, pop(2925, 2975, 5)))
    return [
      guardAt('leo face', [LEO[0], 1.62, LEO[2]], 60),
      guardAt('host face', [HOST[0], 1.75, HOST[2]], 60),
      sightline(cam, 'go lamp', sig.front('go'), 20, [set]),
    ]
  }
}

// ---------- Look up: red, yellow, then the go lamp ----------
function look() {
  realWorld(false, 0.012, STREET)
  const { set, sig, sway } = street(false)
  const leo = cast('kid', 0.9)
  return (u, f) => {
    // r4: one lamp per word. Red, then amber on "Yellow", then a clearly green go lamp on "green".
    const amber = s(227, 231),
      on = s(290, 294)
    sig.set({ red: 1 - amber, yellow: amber * (1 - on), go: on }, { go: GREEN })
    sway(F)
    breathe(leo, 0)
    const rev = F >= 362
    if (!rev) camera(lerp([-1.6, 0.55, 8.9], [-1.6, 0.6, 8.5], s(160, 362)), [-1.05, 3.6, -3.0], 60)
    else camera([-0.2, 1.55, 6.6], [-0.45, 1.55, 4.2], 44)
    const scan = F < 229 ? 0.45 : F < 257 ? 0.1 : -0.25
    const at = rev ? LEO : [-2.15, LEO[1], LEO[2]] // shifted left so the signal stays clear of his head
    leo(...at, {
      pose: rev ? 'hips' : 'pockets',
      em: rev ? 'worry' : F > 300 ? 'smile' : 'calm',
      look: rev ? 0 : scan,
      down: rev ? 0 : F > 290 ? -1.6 : -1.2,
      tilt: rev ? -6 : -4,
      sweat: rev ? s(372, 388) * 0.6 : 0,
    })
    const P = (k) => project(sig.lamp(k)).slice(0, 2)
    if (!rev) {
      fx.push(() => ring(...P('red'), 30, RED, pop(203, 229, 4)))
      fx.push(() => ring(...P('yellow'), 30, YELLOW, pop(229, 257, 4)))
      fx.push(() => ring(...P('go'), 30, GREEN, pop(291, 360, 5)))
      if (F >= 319 && F < 360) {
        const [x, y] = P('go')
        fx.push(() => I.label('?', x + 46, y - 34, 60, 54, '#fffef5', 8, '#20192a'))
      }
    }
    return rev
      ? [guardAt('leo face', [LEO[0], 1.62, LEO[2]], 90)]
      : [guardAt('leo face', [at[0], 1.62, at[2]], 50), sightline(cam, 'go lamp', sig.front('go'), 20, [set])]
  }
}

// ---------- The word: 青信号, then crane over the street grid ----------
function word() {
  realWorld(false, 0.009, { ...STREET, shadow: { area: 70, center: [0, 0, -4] } })
  const { set, sig, more, sway } = street(false, true)
  // r4: still plain green here; the blue-green tint arrives with the 1973 rule.
  for (const g of [sig, ...more]) g.set({ go: 1 }, { go: GREEN })
  return (u, f) => {
    sway(F)
    const a = s(575, 668)
    const close = [0.95, 4.5, 0.4],
      wide = [2, 26, 22]
    const drift = lerp(close, [0.85, 4.56, -0.25], s(392, 575))
    camera(lerp(drift, wide, a), lerp([0.95, 4.62, -3.55], [0, 0, -6], a), mix(40, 58, a) - 3 * s(392, 575) * (1 - a))
    const k = s(430, 440) * (1 - s(568, 578))
    fx.push(() => {
      tag(270, 225, '青信号', s(497, 504) ? 'ao shingō' : '', k, { w: 300, h: 150 })
      const b = pop(530, 572, 5)
      if (b > 0) {
        I.group(270, 380, 0.9 + 0.1 * b)
        const c = ctx()
        c.save()
        c.globalAlpha *= b
        I.label('青', -95, 0, 80, 74, '#fffef5', 9, '#20192a', 'IPAGothic', '700')
        I.label('ao', -95, 52, 80, 26, '#fffef5', 6, '#20192a')
        I.label('=', -18, 0, 40, 54, '#fffef5', 8, '#20192a')
        I.box(30, -32, 64, 64, '#2f62ff', 5, '#20192a', 14)
        I.label('blue', 62, 52, 90, 28, '#fffef5', 6, '#20192a')
        c.restore()
        I.end()
      }
      if (a > 0.6) for (const g of more) ring(...project(g.lamp('go')).slice(0, 2), 16, GREEN, s(612, 640))
    })
    return [a < 0.5 ? guardAt('go lamp', sig.lamp('go'), 40) : guardAt('crossing', [0, 0, 0], 40)]
  }
}

// ---------- Old colour words: sky, sea, fresh leaves ----------
function colors() {
  // r3: thinner haze so the mountains round the bay read; the sea runs past the far plane into it.
  realWorld(false, 0.0021, { shadow: { area: 26, center: [1, 0, 4] } })
  const land = group()
  // The sea is one mesh to the horizon. Its target point is still world (3, -0.1, -8), as in r2.
  const seaMesh = water({ level: -0.1 })
  pbox(land, 'coast_sand_01', 0, -0.1, 4, 2400, 0.2, 10, { tint: '#f4e6cc' })
  // Grass bank rising to the right of the beach, and the tree's knoll.
  terrain(land, 'bank', {
    x0: 0, x1: 260, z0: -40, z1: 60, n: 150, tex: 'leafy_grass', tint: '#c9dcae', normal: 0.7,
    height: (x, z) => {
      const knoll = (0.61 * s(0.4, 3.2, x) - 0.06) * s(-1.5, 1.2, z),
        hills = Math.max(0, x - 9) * 0.32 * fbm(x * 0.03, z * 0.03) * s(-12, 6, z)
      return knoll + hills - 0.35 * (1 - s(-1.5, 1.2, z))
    },
  })
  // Mountains wrap the bay and leave open water straight ahead, where the elder points.
  terrain(land, 'range', {
    x0: -1600, x1: 1600, z0: -1350, z1: -260, n: 220, tint: '#b8c4a8', normal: 0.9,
    height: (x, z) => {
      // Open water only in a narrow mouth just right of centre; headlands close in on both sides.
      const gap = s(25, 120, Math.abs(x - 45)),
        near = s(-230, -360, z) * (1 - s(-1050, -1300, z))
      const ridge = fbm(x * 0.0045 + 7, z * 0.0045 - 3, 6)
      return (30 + 300 * ridge * ridge) * near * gap * (0.55 + 0.45 * s(-360, -700, z)) - 30
    },
  })
  const tree = group(scene, 2.7, 0.4, 2.6)
  cyl(tree, photo('bark_brown_02', { normal: 1 }), 0, 1.3, 0, 0.16, 2.6)
  const leaf = photo('leafy_grass', { tint: '#b7e08f', normal: 1 }),
    leafLit = photo('leafy_grass', { tint: '#e2f7b8', normal: 1 })
  const leaves = []
  for (let i = 0; i < 9; i++) {
    const L = ball(tree, leaf, (rand(i) - 0.5) * 2.2, 2.6 + rand(i * 3) * 1.2, (rand(i * 5) - 0.5) * 1.2, 0.75, 0.55, 0.75, 14)
    leaves.push(L)
  }
  ball(tree, leafLit, 0.2, 3.5, 0.5, 0.6, 0.45, 0.6, 14)
  const elder = cast('old', 0.95)
  return (u, f) => {
    const a = s(670, 1006)
    camera(lerp([0.2, 1.9, 11.2], [0.5, 2.0, 10.0], a), lerp([0.3, 3.4, 0], [0.6, 3.1, 0], a), 54)
    // Sky: he looks up. Sea: he points at the water. Leaves: he lowers the arm and looks up at the tree
    // (pointing that high would carry his sleeve across his own face).
    const seaT = visibleTarget(cam, 'sea', seaMesh, 22, [], [3, 8, 0])
    const down = F < 880 ? 0.2 : F < 902 ? -0.8 : mix(mix(-0.8, 0.35, s(902, 912)), -0.55, s(950, 962))
    elder(-0.15, 0.0, 6.6, { pose: 'point', pointAt: seaT, handId: 'elder-right', handPalette: HANDS.old, guide: [40, -44], lift: s(908, 920) * (1 - s(952, 966)), em: 'smile', look: 0.4, down, beard: true })
    const sky = project([-2.5, 9, -10]),
      sea = project([3, 0, -8]),
      leaf = project([2.7, 3.7, 2.6])
    fx.push(() => {
      // Ribbon: one word covering blue through green.
      const r = pop(805, 880, 8)
      if (r > 0) {
        const c = ctx()
        c.save()
        c.globalAlpha *= r
        const g = c.createLinearGradient(70, 0, 470, 0)
        g.addColorStop(0, '#1f4fd8')
        g.addColorStop(0.5, '#14b8c0')
        g.addColorStop(1, '#3fbf3a')
        const w = 400 * s(810, 860)
        I.box(70, 150, w, 54, g, 5, '#20192a', 14)
        I.label('BLUE', 115, 230, 90, 22, '#fffef5', 6, '#20192a')
        I.label('GREEN', 425, 230, 100, 22, '#fffef5', 6, '#20192a')
        I.label('青  ao', 270, 120, 200, 40, '#fffef5', 8, '#20192a', 'IPAGothic', '700')
        c.restore()
      }
      tag(sky[0], sky[1], '青', 'ao', pop(882, 1006, 6) * s(0, 1), { w: 96, h: 112, accent: '#3a7be0', eng: 'sky' })
      tag(sea[0], Math.min(sea[1], 560), '青', 'ao', pop(921, 1006, 6), { w: 96, h: 112, accent: '#2f7fc4', eng: 'sea' })
      tag(Math.min(leaf[0], 455), leaf[1] - 110, '青', 'ao', pop(958, 1006, 6), { w: 96, h: 112, accent: '#5fbf4a', eng: 'fresh leaves' })
    })
    return [guardAt('elder face', [-0.15, 1.7, 6.6], 50), seaT]
  }
}

// ---------- Midori card, then the greengrocer ----------
function market() {
  realWorld(false, 0.01)
  const shop = group()
  // r4: large clean paving slabs instead of fine cobbles, which shimmered.
  ground(scene, 'concrete_pavement', 0, { tint: '#ece4d8', tile: 7, normal: 0.5 })
  pbox(shop, 'beige_wall_001', 0, 3, -2.4, 12, 6, 0.3, { tint: '#fff1dc' })
  // r4: a shop front above the awning: signboard, upper windows with sills, paper lanterns.
  box(shop, mat('#ffffff', { map: card(512, 128, (d, w, h) => {
    d.fillStyle = '#2e4a2f'
    d.fillRect(0, 0, w, h)
    d.strokeStyle = '#e9c46a'
    d.lineWidth = 8
    d.strokeRect(8, 8, w - 16, h - 16)
    d.fillStyle = '#fff6e0'
    d.font = '700 76px "IPAGothic"'
    d.fillText('八百屋', w / 2, h / 2 + 4)
  }) }), 0, 3.95, -2.2, 3.6, 0.9, 0.12)
  for (const x of [-3.6, 3.6]) {
    box(shop, steel('#5d4a3a'), x, 5.05, -2.22, 2.2, 1.3, 0.06)
    box(shop, mat('#8fb3c4', { roughness: 0.08, metalness: 0.2 }), x, 5.05, -2.18, 1.95, 1.08, 0.04)
    box(shop, steel('#5d4a3a'), x, 5.05, -2.15, 0.06, 1.08, 0.03)
    box(shop, mat('#d9d0c2'), x, 4.36, -2.12, 2.4, 0.08, 0.22)
  }
  box(shop, mat('#e8e6e0'), 1.4, 5.0, -2.05, 0.8, 0.5, 0.35)
  for (const x of [-2.9, 2.9]) {
    const lamp = cyl(shop, mat('#e8452f', { emissive: new T.Color('#ff7a3a'), emissiveIntensity: 0.25 }), x, 2.55, 1.55, 0.17, 0.42, 'y', 16)
    lamp.scale.x = lamp.scale.z = 0.17
    cyl(shop, mat('#2a2020'), x, 2.79, 1.55, 0.12, 0.05, 'y', 12)
  }
  // r3: the shop is one front in a street of them, with the city rising behind.
  for (let i = -6; i <= 6; i++) {
    if (i === 0) continue
    const h = 7 + rand(i * 4.1) * 9,
      x = i * 9
    pbox(scene, photo(OLD[(i + 6) % OLD.length], { normal: 0.5 }), x, h / 2 - 0.1, -6.4, 8.6, h, 8)
  }
  pbox(scene, photo('Facade020A', { normal: 0.5 }), 0, 11, -8.6, 12, 22, 12)
  city('market', grid({ x0: -360, x1: 360, z0: -380, z1: -16, step: 24, street: 8, facades: DAY, keep: (x, z, w, l) => z + l / 2 > -15, h: (x, z, r) => 12 + r * 28 + (rand(x + z * 3.7) > 0.9 ? 40 + r * 60 : 0) }))
  pbox(shop, 'fine_grained_wood', 0, 0.5, 0, 5.4, 1.0, 1.6, { tint: '#f0c9a0' })
  for (let i = 0; i < 9; i++) box(shop, i % 2 ? '#fffaf0' : '#2a8a5a', -2.4 + i * 0.6, 3.05, 0.5, 0.6, 0.08, 2.4)
  for (const x of [-2.6, 2.6]) cyl(shop, timber('#a4744e'), x, 1.6, 1.5, 0.07, 3.2)
  // Crates sit at x -1.2 / 0 / 1.2 so the apples and greens stay clear of Leo and the host (r2: B1, B2).
  const crate = (x) => box(shop, timber('#c98b55'), x, 1.12, 0.2, 1.1, 0.25, 1.1)
  ;[-1.2, 0, 1.2].forEach(crate)
  const applePile = group(scene)
  for (let i = 0; i < 7; i++) ball(applePile, '#9ed34a', -1.2 + ((i % 4) - 1.5) * 0.26, 1.38 + (i > 3) * 0.12, 0.2 + ((i % 2) - 0.5) * 0.35, 0.17, 0.16, 0.17, 14)
  const twig = group(shop, 0, 1.3, 0.2)
  for (let i = 0; i < 6; i++) {
    const L = ball(twig, '#b6e86a', (i - 2.5) * 0.18, 0.2 + rand(i) * 0.25, (rand(i * 3) - 0.5) * 0.4, 0.2, 0.06, 0.11, 10)
    L.rotation.z = (rand(i * 7) - 0.5) * 1.2
  }
  const greenPile = group(scene)
  for (let i = 0; i < 9; i++) ball(greenPile, i % 2 ? '#2f8f3a' : '#3fa94a', 1.2 + ((i % 3) - 1) * 0.3, 1.45 + rand(i) * 0.15, 0.2 + (rand(i * 2) - 0.5) * 0.5, 0.2, 0.3, 0.13, 12)
  batch(shop)
  const leo = cast('kid', 0.9),
    host = cast('host', 0.98)
  return (u, f) => {
    // r4: locked-off camera, so the paving cannot shimmer.
    camera([0, 2.25, 10.4], [0, 1.65, 0], 50)
    // Host points at the apples (ao-ringo); Leo points at the spring leaves (aoba), then the greens (aona).
    const appleT = visibleTarget(cam, 'apples', applePile.children[3], 18)
    const twigT = visibleTarget(cam, 'twig', twig.children[2], 18)
    const greenT = visibleTarget(cam, 'greens', greenPile.children[4], 18)
    const k = s(1322, 1334)
    const leoAim = F < 1322 ? twigT : F < 1334 ? between(twigT, greenT, k) : greenT
    leo(-1.45, 0, 3.1, { pose: 'point', pointAt: leoAim, handId: 'leo-right', handPalette: HANDS.kid, guide: REST, lift: s(1262, 1274), em: F > 1240 ? 'joy' : 'smile', look: 1, down: F < 1262 ? 0.5 : mix(0.2, 0.35, k) })
    host(1.6, 0, 3.1, { j: 0, pose: 'point', pointAt: appleT, handId: 'host-right', handPalette: HANDS.host, guide: REST, lift: s(1196, 1208) * (1 - s(1256, 1268)), em: 'smile', look: -1, down: F >= 1196 && F < 1268 ? 0.45 : 0.2, dir: -1 })
    const apple = project([-1.2, 1.5, 0.2]),
      twigp = project([0, 1.6, 0.2]),
      greens = project([1.2, 1.6, 0.2])
    fx.push(() => {
      const m = pop(1013, 1134, 8)
      tag(270, 250, '緑', 'midori', m, { w: 200, h: 150, accent: GREEN, eng: 'green, the later everyday word' })
      // r4: cards high in the frame, clear of Leo's cap and of the captions (dock at y 430).
      tag(apple[0] - 14, 262, '青りんご', 'ao-ringo', pop(1238, 1378, 6), { w: 150, h: 120, accent: '#9ed34a', eng: 'green apple' })
      tag(twigp[0], 128, '青葉', 'aoba', pop(1296, 1378, 6), { w: 130, h: 120, accent: '#b6e86a', eng: 'fresh leaves' })
      tag(greens[0] + 14, 262, '青菜', 'aona', pop(1360, 1384, 4), { w: 130, h: 120, accent: '#2f8f3a', eng: 'leafy greens' })
    })
    return [guardAt('leo face', [-1.45, 1.55, 3.1], 40), appleT, twigT, greenT]
  }
}

// ---------- 1930, Hibiya ----------
function hibiya() {
  realWorld(true, 0.016, { shadow: { area: 50, center: [0, 0, 3] } })
  const town = group()
  ground(scene, 'asphalt_02', -0.02, { tint: '#b9b2a6' })
  pbox(town, 'brushed_concrete', 0, 0.06, 9, 2400, 0.12, 4)
  pbox(town, 'brushed_concrete', 0, 0.06, -9, 2400, 0.12, 4)
  // r3: early-Showa brick and stone offices (photographed facades), then the city to the haze.
  for (let i = -9; i <= 9; i++) {
    if (abs(i) < 1) continue
    const h = 12 + rand(i * 2.3) * 12
    pbox(town, photo(OLD[(i + 9) % OLD.length], { normal: 0.5 }), i * 7.4, h / 2 - 0.1, -15, 6.8, h, 8)
  }
  city('hibiya', grid({ x0: -300, x1: 300, z0: -300, z1: 300, step: 24, street: 8, facades: OLD, keep: (x, z, w, l) => Math.abs(z) - l / 2 < 22, h: (x, z, r) => 8 + r * 20 }))
  const sig = signal1930(scene, 0, 0)
  const crate = box(scene, mat('#ffffff', { map: card(256, 160, (d, w, h) => {
    d.fillStyle = '#c69a62'
    d.fillRect(0, 0, w, h)
    d.strokeStyle = '#7a5a34'
    d.lineWidth = 8
    d.strokeRect(6, 6, w - 12, h - 12)
    d.fillStyle = '#3a2614'
    d.font = '900 64px "Nunito Sans"'
    d.fillText('U.S.A.', w / 2, h / 2 + 4)
  }) }), 1.2, 0.35, 0.8, 0.9, 0.6, 0.7)
  const car = (x, z, dir) => {
    const g = group(scene, x, 0, z)
    g.rotation.y = dir
    box(g, steel('#1d1d22'), 0, 0.55, 0, 2.4, 0.55, 1.1)
    box(g, steel('#1d1d22'), -0.2, 1.05, 0, 1.2, 0.55, 1.0)
    box(g, '#a9c3cf', 0.42, 1.05, 0, 0.04, 0.4, 0.85)
    for (const [wx, wz] of [[-0.8, 0.55], [0.8, 0.55], [-0.8, -0.55], [0.8, -0.55]]) cyl(g, '#121214', wx, 0.32, wz, 0.32, 0.18, 'z', 16)
    return g
  }
  car(-6, 3.2, 0)
  car(7, -3.5, PI)
  const walker = cast('man', 0.92),
    walker2 = cast('lady', 0.92)
  return (u, f) => {
    const on = s(1494, 1500)
    const r = F < 1616 ? on : 1,
      y = F >= 1628 ? 1 : 0,
      g = F >= 1646 ? 1 : 0
    sig.set({ red: F < 1616 ? on : F < 1646 ? 1 : 0.35, yellow: y && F < 1646 ? 1 : y * 0.35, go: g })
    const a = s(1384, 1600)
    camera(lerp([5.5, 2.6, 13], [2.1, 2.9, 6.6], a), lerp([0, 2.4, 0], [0, 3.4, 0], a), 50)
    walker(-3.2, 0.12, 8.3, { j: 2, walk: F * 0.09, em: 'calm', look: 1 })
    walker2(-4.6 + (F - 1384) * 0.012, 0.12, 8.8, { j: 3, walk: F * 0.09, em: F > 1500 ? 'shock' : 'calm', look: 1, down: F > 1500 ? -0.8 : 0 })
    fx.push(() => {
      tint('#a77b4a', 0.78)
      tint('#ffe2b8', 0.12, 'multiply')
      grainLines(F)
      badge('1930', pop(1395, 1500, 8), 270, 140)
      locator('hibiya', 'HIBIYA, TOKYO', pop(1514, 1600, 8), 395, 190)
      const P = (k) => project(sig.lamp(k)).slice(0, 2)
      ring(...P('red'), 26, RED, pop(1614, 1630, 3))
      ring(...P('yellow'), 26, YELLOW, pop(1627, 1648, 3))
      ring(...P('go'), 26, GREEN, pop(1645, 1672, 3))
      const cp = project([1.2, 0.9, 0.8])
      ring(cp[0], cp[1], 54, '#ffd27a', pop(1585, 1616, 5))
    })
    return [guardAt('signal', [0, 3.75, 0.3], 40)]
  }
}

// ---------- On paper vs the newspapers ----------
function paper() {
  realWorld(true, 0.01)
  const room = group()
  pbox(room, 'dark_paneled_wood', 0, 6, -3, 60, 24, 0.2, { tint: '#b09080' })
  ground(room, 'old_wood_floor', 0, { tint: '#c8a890' }, 200)
  pbox(room, 'fine_grained_wood', 0, 0.9, 0, 4.6, 0.12, 2.6, { tint: '#d9a77c' })
  for (const x of [-2.1, 2.1]) pbox(room, 'fine_grained_wood', x, 0.42, 0, 0.12, 0.84, 2.4, { tint: '#a87550' })
  batch(room)
  const doc = plate(scene, basic('#ffffff', card(512, 680, (d, w, h) => {
    d.fillStyle = '#f6ecd5'
    d.fillRect(0, 0, w, h)
    d.fillStyle = '#3a2a20'
    d.font = '700 54px IPAGothic'
    d.fillText('信号', w / 2, 80)
    d.fillRect(60, 120, w - 120, 4)
    d.font = '700 120px IPAGothic'
    d.fillText('緑信号', w / 2, 270)
    d.font = '900 44px "Nunito Sans"'
    d.fillText('midori shingō', w / 2, 380)
    d.fillText('GREEN SIGNAL', w / 2, 440)
    d.fillStyle = '#8a7a6a'
    for (let i = 0; i < 5; i++) d.fillRect(70, 510 + i * 30, w - 140 - (i % 2) * 90, 10)
  })), -0.65, 0.97, 0.15, 1.45, 1.93, true)
  doc.rotation.z = 0.06
  const stamp = plate(scene, basic('#ffffff', card(256, 256, (d, w, h) => {
    d.clearRect(0, 0, w, h)
    d.strokeStyle = '#d8342a'
    d.lineWidth = 14
    d.beginPath()
    d.arc(w / 2, h / 2, 104, 0, PI * 2)
    d.stroke()
    d.fillStyle = '#d8342a'
    d.font = '700 120px IPAGothic'
    d.fillText('緑', w / 2, h / 2 + 6)
  }), { transparent: true }), -0.2, 0.985, 0.55, 0.7, 0.7, true)
  const news = plate(scene, basic('#ffffff', card(560, 720, (d, w, h) => {
    d.fillStyle = '#eee7d6'
    d.fillRect(0, 0, w, h)
    d.fillStyle = '#1e1a18'
    d.font = '700 70px IPAGothic'
    d.fillText('新聞', w / 2, 70)
    d.fillRect(30, 120, w - 60, 6)
    d.font = '700 64px IPAGothic'
    d.fillText('信号機', w / 2, 190)
    ;[
      ['赤', '#d8342a'],
      ['黄', '#e0a420'],
      ['青', '#159f96'],
    ].forEach(([k, col], i) => {
      d.fillStyle = col
      d.beginPath()
      d.arc(130 + i * 150, 330, 58, 0, PI * 2)
      d.fill()
      d.fillStyle = '#fffaf0'
      d.font = '700 66px IPAGothic'
      d.fillText(k, 130 + i * 150, 334)
    })
    d.fillStyle = '#6a625a'
    for (let i = 0; i < 8; i++) d.fillRect(40 + (i % 2) * 250, 450 + Math.floor(i / 2) * 50, 220, 12)
  })), 0.3, 1.0, 0.15, 1.35, 1.75, true)
  const chief = cast('chief', 0.95)
  return (u, f) => {
    camera(lerp([-0.15, 3.7, 3.8], [-0.1, 3.45, 3.45], s(1672, 1960)), [-0.12, 0.95, 0.1], 52)
    const st = F < 1772 ? 0 : 1
    const drop = 1 - s(1766, 1774)
    stamp.visible = F >= 1760
    stamp.position.y = 0.985 + drop * 0.9
    stamp.material.opacity = st ? 1 : 0.7
    const n = s(1810, 1822)
    news.position.x = mix(4.2, 0.3, n)
    news.rotation.z = mix(-0.6, -0.08, n)
    // r2 (B3): he stands behind the desk, so any hand reaching toward the paper would be hidden by the desktop.
    // He keeps his arms at rest and the stamp carries the beat.
    chief(-1.0, 0.0, -1.6, { pose: 'rest', handPalette: HANDS.chief, em: F < 1815 ? 'stern' : 'shock', look: 0.6, down: 0.6 })
    fx.push(() => {
      // Circle centres on the newspaper texture (560 x 720 px) mapped through the plate's own transform.
      const P = (px) => project(news.localToWorld(V(px / 560 - 0.5, 0.5 - 330 / 720, 0.01))).slice(0, 2)
      ring(...P(130), 30, RED, pop(1893, 1916, 3))
      ring(...P(280), 30, YELLOW, pop(1915, 1940, 3))
      ring(...P(430), 30, GO, pop(1940, 1966, 3))
    })
    return [guardAt('document', [-0.65, 0.97, 0.15], 60)]
  }
}

// ---------- 1947: the people win ----------
function law() {
  realWorld(true, 0.012)
  const plaza = group()
  ground(scene, 'concrete_pavement', 0, { tint: '#e3d9c8' })
  // r3: the plaza's stone hall, with the city behind it.
  pbox(scene, photo('Facade021A', { normal: 0.6, tint: '#f3e6cc' }), 0, 9 - 0.1, -19, 48, 18, 20)
  for (const k of [-1, 1]) pbox(scene, photo(OLD[k + 1], { normal: 0.5 }), k * 38, 7, -17, 24, 14, 16)
  city('law', grid({ x0: -320, x1: 320, z0: -340, z1: -34, step: 24, street: 8, facades: OLD, keep: (x, z, w, l) => z + l / 2 > -31, h: (x, z, r) => 10 + r * 22 }))
  pbox(plaza, 'dark_paneled_wood', 0, 0.6, 2.6, 1.4, 1.2, 0.9, { tint: '#c89878' })
  batch(plaza)
  const page = plate(scene, basic('#ffffff', card(512, 400, (d, w, h) => {
    d.fillStyle = '#f6ecd5'
    d.fillRect(0, 0, w, h)
    d.fillStyle = '#2a201a'
    d.font = '700 46px IPAGothic'
    d.fillText('道路交通取締法', w / 2, 60)
    d.font = '900 40px "Nunito Sans"'
    d.fillText('1947', w / 2, 116)
    d.fillRect(40, 146, w - 80, 4)
    d.font = '700 110px IPAGothic'
    d.fillText('緑', 150, 270)
    d.fillText('→', 300, 270)
  })), 0, 1.62, 2.75, 1.3, 1.02, true)
  page.rotation.x = -PI / 2 + 0.35
  const crowd = Array.from({ length: 6 }, (_, i) => cast(i % 2 ? 'man' : 'lady', 0.9))
  return (u, f) => {
    const down = s(2036, 2070)
    camera(lerp([0, 1.9, 6.6], [0, 2.75, 4.35], down), lerp([0, 1.6, -1.2], [0, 1.55, 2.75], down), 48)
    crowd.forEach((p, i) => {
      const x = -3.75 + i * 1.5,
        z = -1.2 - (i % 2) * 0.8
      p(x, 0, z, { j: i, pose: F < 2040 ? 'cheer' : 'rest', em: 'joy', hop: F < 2040 ? 16 * abs(sin(F * 0.22 + i)) : 0, look: rand(i) - 0.5 })
    })
    const pt = (x, y) => project([x, 1.62 + y * 0.343, 2.75 - y * 0.94])
    fx.push(() => {
      badge('1947', pop(2008, 2090, 8), 270, 78)
      const a = pt(-0.4, -0.18),
        b = pt(-0.14, -0.18)
      const k = s(2092, 2108)
      if (k > 0) {
        const c = ctx()
        c.save()
        c.lineWidth = 9
        c.strokeStyle = '#d8342a'
        c.beginPath()
        c.moveTo(a[0], a[1])
        c.lineTo(mix(a[0], b[0], k), mix(a[1], b[1], k))
        c.stroke()
        c.restore()
      }
      const st = s(2113, 2118)
      if (st > 0) {
        const q = pt(0.36, -0.18)
        I.group(q[0], q[1], 1.6 - 0.6 * st)
        const c = ctx()
        c.save()
        c.globalAlpha *= st
        I.circle(0, 0, 56, '#fffaf0', 8, '#159f96')
        I.label('青', 0, 4, 90, 76, '#159f96', 0, '#159f96', 'IPAGothic', '700')
        c.restore()
        I.end()
      }
    })
    return down < 0.5 ? [guardAt('crowd', [0, 1.6, -1.4], 60)] : [guardAt('page', [0, 1.62, 2.75], 60)]
  }
}

// ---------- A strange problem, and a hypothetical ----------
function problem() {
  realWorld(false, 0.012)
  const yard = group()
  ground(scene, 'asphalt_02', -0.02, { tint: '#d8d8dc' })
  pbox(yard, 'asphalt_02', 0, -0.05, 0, 2400, 0.1, 8, { tint: '#c9c9cf' })
  pbox(yard, 'concrete_pavement', 0, 0.08, -6, 2400, 0.16, 4)
  pbox(yard, 'concrete_pavement', 0, 0.08, 6, 2400, 0.16, 4)
  for (let i = -40; i <= 40; i++) box(yard, '#e8e2cf', i * 2.6, 0.004, 0, 1.3, 0.02, 0.12)
  batch(yard)
  // r3: the signal hangs in front of a street of offices, not in empty sky.
  city('problem', grid({ x0: -360, x1: 360, z0: -380, z1: 380, step: 24, street: 8, facades: DAY, keep: (x, z, w, l) => z + l / 2 > -13 && z - l / 2 < 24, h: (x, z, r) => 12 + r * 30 + (rand(x * 0.7 + z) > 0.9 ? 40 + r * 70 : 0) }))
  cyl(scene, steel('#a7a49c'), 2.2, 2.6, -4.2, 0.14, 5.2)
  beam(scene, steel('#a7a49c'), [2.2, 4.9, -4.2], [0, 4.9, -4.2], 0.1)
  const sig = signal(scene, 0, 4.62, -4.1)
  // r4: a real little car: wheels with hubs, raked windshield, head and tail lights.
  car(scene, -0.7, 1.0, 0, '#e8eef2')
  // An open cabin: seat back and a dark well, so the driver sits inside rather than on top.
  box(scene, mat('#3a2a24'), -1.32, 1.02, 1.0, 0.14, 0.44, 1.08)
  box(scene, mat('#24252a'), -0.75, 0.875, 1.0, 1.0, 0.01, 1.1)
  const driver = cast('man', 0.7, false)
  return (u, f) => {
    sig.set({ go: 1 }, { go: F >= 2390 ? DEEPBLUE : GREEN })
    const back = F >= 2326 ? 1 : 0 // planned internal cut to the car
    camera(lerp(lerp([-0.3, 4.5, -0.2], [-0.15, 4.55, -0.75], s(2168, 2326)), [0.9, 2.3, 5.8], back), lerp([-0.3, 4.6, -4.1], [-0.2, 2.2, -1.2], back), mix(42, 50, back))
    driver(-0.8, 0.52, 1.05, { j: 3, em: F > 2392 ? 'shock' : 'calm', look: 0.8, down: F > 2392 ? -0.9 : 0, sweat: F > 2400 ? 0.7 : 0, sit: true })
    const L = project(sig.lamp('go')).slice(0, 2)
    fx.push(() => {
      tag(L[0] + 40, L[1] - 150, '青?', 'ao?', pop(2240, 2326, 6), { w: 130, h: 116, accent: GREEN })
      ring(...L, 40, GREEN, pop(2290, 2326, 5))
      const w = pop(2330, 2450, 8)
      if (w > 0) badge('WHAT IF…', w, 270, 140)
      if (F > 2400) {
        const d = project([-0.8, 1.95, 1.05])
        I.label('?', d[0] + 40, d[1] - 30 + 4 * sin(F * 0.3), 60, 56, '#fffef5', 8, '#20192a')
        I.label('?', d[0] - 30, d[1] - 50 + 4 * cos(F * 0.3), 50, 44, '#fffef5', 7, '#20192a')
      }
    })
    return back < 0.55 ? [guardAt('go lamp', sig.lamp('go'), 45)] : [guardAt('driver', [-0.8, 1.52, 1.05], 40)]
  }
}

// ---------- 1973: the bluest green allowed ----------
function dial() {
  realWorld(false, 0.01)
  const lab = group()
  pbox(lab, 'beige_wall_001', 0, 6, -2.5, 60, 24, 0.2, { tint: '#f2ece0' })
  ground(lab, 'brushed_concrete', 0, { tint: '#e8e4dc' }, 200)
  pbox(lab, 'plywood', 0, 0.9, 0, 4, 0.14, 1.8, { tint: '#f0d2b0' })
  for (const x of [-1.8, 1.8]) pbox(lab, 'metal_plate', x, 0.42, 0, 0.12, 0.84, 1.6)
  batch(lab)
  const sig = signal(scene, 0, 1.55, 0.2, 1.1)
  const g1 = new T.Color(GREEN),
    g2 = new T.Color(DEEPBLUE),
    edge = 0.42
  return (u, f) => {
    camera(lerp([-0.25, 2.1, 4.5], [0.2, 1.95, 3.75], s(2450, 2758)), [0, 1.55, 0], 46)
    const p = F < 2609 ? 0 : edge * s(2612, 2650)
    const col = '#' + g1.clone().lerp(g2, p).getHexString()
    sig.set({ go: 1 }, { go: col })
    fx.push(() => {
      badge('1973', pop(2458, 2560, 8), 270, 130)
      const k = s(2565, 2580)
      if (k <= 0) return
      const c = ctx()
      c.save()
      c.globalAlpha *= k
      const x0 = 70,
        x1 = 470,
        y = 610
      const g = c.createLinearGradient(x0, 0, x1, 0)
      g.addColorStop(0, GREEN)
      g.addColorStop(1, DEEPBLUE)
      I.box(x0, y - 26, x1 - x0, 52, g, 5, '#20192a', 12)
      const band = s(2645, 2660)
      if (band > 0) {
        c.globalAlpha = k * band
        I.box(x0 - 6, y - 36, (x1 - x0) * edge + 6, 72, null, 6, '#fffef5', 14)
        I.label('ALLOWED GREEN', x0 + ((x1 - x0) * edge) / 2, y - 56, 200, 22, '#fffef5', 6, '#20192a')
        c.globalAlpha = k
      }
      const kx = x0 + (x1 - x0) * p
      I.path([kx, y + 32, kx - 16, y + 58, kx + 16, y + 58], '#fffef5', 4)
      I.label('GREEN', x0 + 40, y + 84, 100, 22, '#fffef5', 6, '#20192a')
      I.label('BLUE', x1 - 36, y + 84, 90, 22, '#fffef5', 6, '#20192a')
      const ok1 = pop(2676, 2758, 5),
        ok2 = pop(2719, 2758, 5)
      if (ok1 > 0) {
        c.globalAlpha = k * ok1
        I.label('✓ green enough', 170, 735, 220, 26, '#9df0a8', 7, '#20192a')
      }
      if (ok2 > 0) {
        c.globalAlpha = k * ok2
        I.label('✓ blue enough: 青', 375, 770, 230, 26, '#9fe9ff', 7, '#20192a', 'IPAGothic', '700')
      }
      c.restore()
    })
    return [guardAt('lamp', sig.lamp('go'), 50)]
  }
}

// ---------- Dusk: crossings glowing blue-green ----------
function glow() {
  realWorld(true, 0.012)
  const { set, sig, more, sway } = street(true, true)
  for (const g of [sig, ...more]) g.set({ go: 1 })
  return (u, f) => {
    sway(F)
    const a = s(2758, 2872)
    camera(lerp([-14, 6.5, 11], [-5, 5.8, 9.5], a), lerp([3, 3.6, -4], [2.5, 3.8, -4], a), 54)
    fx.push(() => tint('#1a1f4a', 0.22, 'multiply'))
    return [guardAt('lamp', sig.lamp('go'), 20)]
  }
}

export const shots = {
  curb: () => crossing(false),
  look,
  word,
  colors,
  market,
  hibiya,
  paper,
  law,
  problem,
  dial,
  glow,
  return: () => crossing(true),
}
