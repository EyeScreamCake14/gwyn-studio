// "The Yellow Bumps Under Your Feet": one factory per planned shot. Every pose, camera and
// effect is a function of the absolute frame F, so seeks and renders are deterministic.
import { sightline } from './continuity.js'
import {
  T, I, cam, F, t, PI, TAU, V, C, sin, cos, abs, min, max, floor, scene, fx,
  world, camera, screen, player, group, box, cyl, ball, plate, mesh, mat, basic, texture, cached, halo, shadow, batch, clamp, s, lerp, mix, rand,
} from './world.js'
import {
  K, YELLOW, GREY, GREY_DOME, RED, FONT, JFONT, day, room, tiles, glowFeatures, outline, g2d, platform, train, arrive, PLAT, CAST, crowdLook, caneOpt, soft, cane3D, shoe3D,
} from './kit.js'
import { japanCard, okayamaCard, japanRelief, worldRelief, worldGlobe, jp, wp, PLACES, japan as japanGeo } from './maps.js'
import { concourse, HALL, modernCar, pedSignal } from './sets-now.js'
const japanRingsData = japanGeo.rings
import { street60, shophouse, car60, interior, workbench, workshopProps, greyBlock, platform70, monument } from './sets60.js'
import { pmat, tbox, tplane, building, cityRing, mountains, metricBox } from './photo.js'

const actor = (key, scale = 0.75, res = 640) => {
  const show = player(key, scale, true, res)
  return (x, y, z, opt = {}) => show(x, y, z, { ...CAST[key], ...opt })
}
const head = (x, y, z, scale = 0.75, r = 26, name = 'face') => g2d(x, y + 1.78 * scale, z, r, name)
const pop = (a, b = a + 8) => {
  const u = clamp((F - a) / (b - a))
  return u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3 + 0.3 * sin(u * PI)
}
// hold `k` for frames [a, b) with a fade of n frames at each end
const span = (a, b, n = 8) => min(s(a, a + n), 1 - s(b - n, b))

// ---------- the modern platform: walkers ----------
// Commuters walk straight lines; feet are planted (stride matches distance walked).
const strideK = (scale) => 1 / (scale * 0.0076 * 21.65)
function walkers(specs, seed) {
  const people = specs.map((sp, i) => ({ ...sp, scale: sp.scale ?? 0.7 + rand(seed + i * 3) * 0.1, show: player('w' + seed + '_' + i, sp.scale ?? 0.7 + rand(seed + i * 3) * 0.1, true, sp.res ?? 512), j: sp.j ?? floor(rand(seed + i * 9) * 40) }))
  const fn = (f, keepOut) => {
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion)
    for (const p of people) {
      if (p.culled) continue
      const d = (p.v ?? 1.3) * (f - p.f0) / 30
      const x = p.x + cos(p.a) * d, z = p.z + sin(p.a) * d
      if (p.d1 !== undefined && d > p.d1) continue
      if (d < 0) continue
      if (keepOut && keepOut(x, z)) continue
      const dir = right.x * cos(p.a) + right.z * sin(p.a) >= 0 ? 1 : -1
      p.show(x, 0, z, { ...crowdLook(p.j), dir, walk: d * strideK(p.scale), look: dir * 0.25, em: p.j % 4 ? 'calm' : 'smile' })
    }
  }
  // drop, for the whole shot, anyone who would ever enter the keep-out zone (no one pops in or out)
  fn.cull = (f0, f1, pred) => {
    for (const p of people) for (let f = f0; f <= f1 && !p.culled; f++) {
      const d = (p.v ?? 1.3) * (f - p.f0) / 30
      if (d < 0 || (p.d1 !== undefined && d > p.d1)) continue
      if (pred(p.x + cos(p.a) * d, p.z + sin(p.a) * d, f)) p.culled = true
    }
    return people.filter((p) => !p.culled).length
  }
  return fn
}
// a busy platform: many walkers spread over time and space, deterministic
function busy(seed, n, area, f0, f1) {
  const specs = []
  for (let i = 0; i < n; i++) {
    const r = (k) => rand(seed * 17 + i * 13 + k)
    const back = r(1) < 0.5
    specs.push({ x: back ? area[1] : area[0], z: mix(area[2], area[3], r(2)), a: (back ? PI : 0) + (r(3) - 0.5) * 0.25, f0: mix(f0 - 900, f1, r(4)), v: 1.2 + r(5) * 0.35 })
  }
  return walkers(specs, seed)
}
const japanAt = (k, x = 26, y = 46) => japanCard(x, y, 150, 190, { lon: 137.2, lat: 37.6, w: 19 }, k, [[[140.2, 39.6], '', 0]], { title: 'JAPAN' })

// ---------- 1 · rush hour ----------
const CROSS = [
  // low-shot crossers: start point, heading and start frame chosen so each crosses the strip near the lens
  { x: -1.2, z: 2.7, a: -2.55, f0: 96 }, { x: -3.4, z: 0.35, a: 2.75, f0: 104 }, { x: 0.6, z: 2.5, a: -2.65, f0: 128 },
  { x: -4.8, z: 2.9, a: -2.5, f0: 150 }, { x: -0.8, z: 0.3, a: 2.6, f0: 166 }, { x: 0.8, z: 2.8, a: -2.55, f0: 190 },
  { x: -5.5, z: 0.4, a: 2.7, f0: 200 }, { x: 1.0, z: 0.25, a: 2.55, f0: 214 },
]
function rushHour() {
  day(0.0028)
  const pl = platform()
  const crowdA = busy(3, 96, [-26, 26, 1.6, 8.2], 0, 240)
  const crossers = walkers(CROSS.map((c) => ({ ...c, v: 1.35, res: 768, d1: 6 })), 7)
  const camAt = (f) => lerp([9, 2.9, 7.6], [3.6, 0.34, 1.62], s(0, 120, f))
  const kept = crowdA.cull(0, 237, (x, z, f) => {
    const c = camAt(f), a = s(0, 120, f)
    return (Math.hypot(x - c[0], z - c[2]) < 2.6 && x < c[0] + 0.6) || (a > 0.5 && x > -2.5 && x < 4.5 && z < 3.8)
  })
  return () => {
    const a = s(0, 120)
    camera(camAt(F), lerp([-6, 1.2, 2.4], [-4, 0.42, 0.95], a), mix(52, 50, a))
    crowdA(F)
    if (F > 90) crossers(F)
    fx.push(() => japanAt(span(36, 112, 10)))
    return [sightline(cam, 'strip', V(-1.5, 0.006, PLAT.stripA), 30, [pl.solid])]
  }
}

// ---------- 2 · the cane finds the strip ----------
// The traveller walks the line path at x = 1.5 toward edge A and stops with his feet on the dots.
const TX = 1.5
const travellerZ = (f) => mix(2.85, 1.0, s(238, 343, f) * 0.35 + clamp((f - 238) / 105) * 0.65)
function caneTip(f, z) {
  // tip ahead of the feet (metres): swept ahead while walking, drawn back onto the dots when he stops
  const ahead = mix(1.05, 0.18, s(318, 350, f))
  return z - ahead
}
function caneStop() {
  day(0.0028)
  const pl = platform()
  const tr = train(scene)
  const go = arrive(400, 500, 8.95, 26)
  const trav = actor('traveller', 0.74, 768)
  const crowdA = busy(5, 18, [-30, 30, 3.2, 8.4], 238, 505)
  return () => {
    const z = travellerZ(F), moving = F < 343
    const tipZ = caneTip(F, z)
    camera([mix(6.6, 5.9, s(300, 380)), 1.25, 2.9], [0, 0.85, 2.1 - 0.7 * s(238, 300) - 0.3 * s(300, 380)], 44)
    tr.at(go(F))
    tr.open(0)
    crowdA(F)
    // tip offset along the camera's right vector, in actor units
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion)
    const k = 0.74 * 0.0076
    const dz = (tipZ - z) * right.z
    const swing = moving ? 0.6 * sin(F * 0.21) : 0
    trav(TX, 0, z, { dir: 1, walk: moving ? (2.85 - z) * strideK(0.74) : 0, em: F > 343 ? 'calm' : 'calm', look: 0.15, down: 0.25, ...caneOpt(dz / k, -swing * 6) })
    const tipW = V(TX, 0.01, tipZ)
    return [head(TX, 0, z, 0.74, 26, 'traveller'), sightline(cam, 'traveller', V(TX, 1.0, z), 40, [pl.solid])]
  }
}

// ---------- 3 · dots and lines (macro) ----------
// Floor patch at the path junction: dot block at (1.5, 4.5), line blocks along -x... and +z.
function floorPatch() {
  day(0.0028)
  const pl = platform({ near: [-2, 5, 1.5, 4.5] })
  return pl
}
function language() {
  const pl = floorPatch()
  const cane = cane3D(scene)
  const sh = shoe3D(scene)
  const dots = glowFeatures(scene, pl.tiles, (key, q) => key === 'dot5:dot')
  const bars = glowFeatures(scene, pl.tiles, (key, [x, z]) => key === 'line4:barz' && x > 1.6 && x < 3.4 && abs(z - 3.0) < 0.2)
  return () => {
    const b = s(640, 676), push = s(505, 650)
    camera([mix(1.5, 2.9, b), mix(0.42 - 0.035 * push, 0.36, b), mix(3.75 - 0.09 * push, 3.5, b)], [mix(1.5, 2.6, b), 0.0, mix(3.0, 2.95, b)], 42)
    // cane taps the dot block, then the shoe steps on it
    const tap = abs(sin((F - 520) * 0.16))
    cane.position.set(mix(1.42, 2.7, b), 0.016 + (F < 640 ? 0.06 * (1 - tap) * (1 - s(560, 590)) : 0.04 * abs(sin(F * 0.2))), mix(2.92, 2.98, b))
    cane.rotation.set(0.25, 0, mix(-0.45, -0.3, b))
    const step = s(586, 606)
    sh.position.set(mix(1.05, 1.47, step), 0.011 + 0.05 * sin(step * PI), mix(2.95, 2.86, step))
    sh.visible = F < 650
    dots(span(581, 642, 6))
    bars(s(648, 664) * (1 - s(680, 684)))
    fx.push(() => {
      const k1 = span(584, 646, 8), k2 = span(650, 689, 8)
      if (k1 > 0) { I.fade(k1); I.label('STOP · TAKE CARE', 270, 660, 300, 30, '#ffd22e', 8, K); I.end() }
      if (k2 > 0) {
        I.fade(k2)
        I.label('GO THIS WAY', 270, 330, 300, 30, '#ffd22e', 8, K)
        I.path([200, 380, 330, 380, 330, 362, 372, 392, 330, 422, 330, 404, 200, 404], '#ffd22e', 5)
        I.end()
      }
    })
    return [g2d(mix(1.5, 2.6, b), 0.01, mix(3.0, 2.95, b), 30, 'dot block')]
  }
}

// ---------- 4 · tenji blocks are not braille ----------
const BRAILLE = { s: [2, 3, 4], t: [2, 3, 4, 5], o: [1, 3, 5], p: [1, 2, 3, 4] }
function brailleCell(x, y, dots, k, r = 7) {
  // dots 1-2-3 down the left column, 4-5-6 down the right
  for (let n = 1; n <= 6; n++) {
    const cx = x + (n > 3 ? 20 : 0), cy = y + ((n - 1) % 3) * 20
    I.circle(cx, cy, r * (dots.includes(n) ? k : 0.45), dots.includes(n) ? '#ffffff' : '#ffffff44', dots.includes(n) ? 3 : 0)
  }
}
function nameShot() {
  const pl = floorPatch()
  return () => {
    const a = s(684, 845)
    camera([1.55 + 0.05 * a, mix(1.25, 1.05, a), 3.25], [1.5, 0, 3.0], 46, mix(0.1, 0, a))
    fx.push(() => {
      const k = s(694, 706)
      if (k > 0) {
        I.fade(k * (1 - s(780, 790)))
        I.box(90, 120, 360, 150, '#20192acc', 4, K, 18)
        I.label('点字ブロック', 270, 170, 320, 52, '#ffd22e', 8, K, 'WenQuanYi Zen Hei')
        I.label('tenji burokku', 270, 222, 260, 22, '#ffffff', 5, K)
        if (F > 740) { I.fade(s(740, 750)); I.label('tenji = braille', 270, 252, 240, 20, '#9fe0ff', 5, K); I.end() }
        I.end()
      }
      const k2 = s(790, 800)
      if (k2 > 0) {
        I.fade(k2)
        I.box(60, 110, 420, 190, '#20192acc', 4, K, 18)
        I.label('braille: S T O P', 270, 140, 300, 22, '#ffffff', 5, K)
        ;['s', 't', 'o', 'p'].forEach((ch, i) => brailleCell(150 + i * 70, 180, BRAILLE[ch], pop(796 + i * 6)))
        const n = s(816, 828)
        if (n > 0) { I.fade(n); I.label('≠ the block\u2019s dots', 270, 278, 300, 22, '#ffd22e', 6, K); I.end() }
        I.end()
      }
    })
    return [g2d(1.5, 0.01, 3.0, 30, 'dot block')]
  }
}

// ---------- 5 · who taught the floor to say stop? ----------
function question() {
  day(0.0028)
  const pl = platform({ near: [-14, 8, 0, 2] })
  const crowdA = busy(9, 14, [-30, 30, 2.2, 8.2], 838, 924)
  const camX = (f) => mix(6, 3.5, s(838, 924, f))
  // anyone who would come close to the lens on the near side is left out of the whole shot,
  // so nobody vanishes mid-frame (G1-02)
  crowdA.cull(838, 924, (x, z, f) => x > camX(f) - 3.4 && z < 4.2)
  return () => {
    const a = s(838, 924)
    camera([camX(F), 0.32, 1.45], [-6, 0.2, 1.0], 48)
    crowdA(F)
    // the question mark rises and grows in over 18 frames (G1-17)
    const k = s(880, 898)
    fx.push(() => {
      if (k > 0) { I.fade(k); I.label('?', 300, 520 - 70 * k, 120, 70 + 80 * k, '#ffd22e', 12, K); I.end() }
      // the colour drains toward the 1960s
      const d = s(900, 924)
      if (d > 0) {
        const c = I.ctx()
        c.save()
        c.globalCompositeOperation = 'saturation'
        c.fillStyle = `rgba(128,128,128,${0.8 * d})`
        c.fillRect(0, 0, 540, 960)
        c.restore()
      }
    })
    return [sightline(cam, 'strip', V(-3, 0.006, PLAT.stripA), 30, [pl.solid])]
  }
}

// ---------- period look and 2D props ----------
// A light warm film grade for the 1960s and 1970s, with a little grain.
function grade(k = 1, tint = 'rgba(255,220,180,0.10)') {
  fx.unshift(() => {
    const c = I.ctx()
    c.save()
    c.globalAlpha = k
    c.globalCompositeOperation = 'soft-light'
    c.fillStyle = tint
    c.fillRect(0, 0, 540, 960)
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 120; i++) {
      c.fillStyle = rand(i + F * 0.37) < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
      c.fillRect(rand(i * 3 + F) * 540, rand(i * 7 + F * 1.3) * 960, 2, 2)
    }
    c.restore()
  })
}
const heldCase = (c) => {
  I.box(-26, 4, 52, 36, '#5a3a24', 4, K, 5)
  I.box(-9, -4, 18, 10, null, 4, K, 3)
  I.line(-26, 18, 26, 18, '#3a2416', 2)
}
const heldBook = (c) => {
  I.box(-34, -30, 68, 50, '#f4efe2', 4, K, 3)
  I.line(0, -30, 0, 20, K, 3)
  for (let i = 0; i < 4; i++) { I.line(-28, -20 + i * 10, -6, -20 + i * 10, '#8a8a8a', 2); I.line(6, -20 + i * 10, 28, -20 + i * 10, '#8a8a8a', 2) }
}
const heldTrowel = (c) => {
  I.line(0, 0, 10, 18, '#6a4a30', 7)
  I.path([6, 16, 44, 28, 40, 40, 2, 26], '#b9bcc4', 3)
}
const heldWallet = (c) => {
  I.box(-22, -6, 44, 30, '#4a2e22', 4, K, 4)
  for (let i = 0; i < 3; i++) I.box(-18 + i * 4, -26 - i * 3, 40, 22, '#cfe0c8', 3, K, 2)
}
// under the workshop's warm lamps plain GREY read as beige (G2-07): a cooler tint reads neutral there
const COOL_GREY = '#a3b6cf', COOL_DOME = '#afc2db', COOL = { tint: COOL_DOME, body: COOL_GREY }
const nameTag = (k, name, role, y = 120) => {
  if (k <= 0) return
  I.fade(k)
  I.box(90, y - 34, 360, 84, '#20192acc', 4, K, 16)
  I.label(name, 270, y - 6, 330, 30, '#ffffff', 7, K)
  I.label(role, 270, y + 28, 330, 18, '#ffd22e', 5, K)
  I.end()
}
const dateTag = (k, text, x = 92, y = 64) => {
  if (k <= 0) return
  I.fade(k)
  I.box(x - 72, y - 24, 144, 48, '#f4efe2', 4, K, 10)
  I.label(text, x, y + 2, 130, 26, K, 0, K)
  I.end()
}

// ---------- 6 · it started on a road ----------
function roadShot() {
  const st = street60('1960s')
  const car = car60(scene, '#c9d8cc')
  const peds = walkers([{ x: -14, z: -7.4, a: 0, f0: 900, v: 1.1 }, { x: 10, z: -7.8, a: PI, f0: 880, v: 1.2 }, { x: -20, z: 7.9, a: 0, f0: 920, v: 1.0 }], 61)
  return () => {
    const a = s(924, 1000)
    camera([mix(9, 6.5, a), 0.55, 6.9], [-8, 0.9, mix(3.2, 2.6, a)], 50)
    const cx = 30 - (F - 900) * 13 / 30
    car.g.position.set(cx, 0, 3.0)
    car.g.rotation.y = PI
    car.spin(-cx)
    peds(F)
    grade()
    return [g2d(-4, 0.1, 6.05, 20, 'kerb')]
  }
}

// ---------- 7 · meet Seiichi Miyake ----------
function meetMiyake() {
  const st = street60('1960s')
  const miy = actor('miyake', 0.75, 768)
  const peds = walkers([{ x: 12, z: -7.4, a: PI, f0: 980, v: 1.1 }, { x: -18, z: -7.8, a: 0, f0: 990, v: 1.2 }], 71)
  const car = car60(scene, '#d9c7a6')
  return () => {
    const w = clamp((F - 1000) / 95)
    const x = mix(-6.5, -1.3, s(1000, 1092, F) * 0.3 + w * 0.7)
    const cx = mix(2.6, 1.9, s(1000, 1100))
    camera([x + cx + 1.0, 1.45, 9.3], [x - 0.2, 1.05, 7.3], 46)
    const walking = F < 1092
    miy(x, 0.14, 7.6, { dir: 1, walk: walking ? (x + 6.5) * strideK(0.75) : 0, em: F > 1092 ? 'smile' : 'calm', look: F > 1092 ? 0 : 0.5, hold: heldCase, right: [44, -10, 52, -44] })
    const cxx = -40 + (F - 1000) * 12 / 30
    car.g.position.set(cxx, 0, -3.0)
    car.spin(cxx)
    peds(F)
    grade()
    fx.push(() => {
      nameTag(span(1010, 1100, 10), 'SEIICHI MIYAKE', 'businessman · amateur inventor', 136)
      const k = span(1098, 1122, 6)
      japanCard(222, 20, 300, 170, { lon: 134.0, lat: 34.9, w: 6.2 }, k, [
        [PLACES.okayama, 'Okayama', pop(1100, 1110), 2],
        [PLACES.osaka, 'Osaka', 0.4 * k, 0],
        [PLACES.hiroshima, 'Hiroshima', 0.4 * k, 0],
      ])
    })
    return [head(x, 0.14, 7.6, 0.75, 26, 'miyake')]
  }
}

// ---------- 8 · the near-miss (illustrative staging) ----------
const carX = (f) => (f - 1205) * 14 / 30
function nearMissSet() {
  const st = street60('1960s')
  const car = car60(scene, '#7f9cb5')
  return { st, car }
}
function nearMiss() {
  const { car } = nearMissSet()
  const miy = actor('miyake', 0.75)
  const ped = actor('walker60', 0.74, 768)
  const peds = walkers([{ x: -16, z: 7.9, a: 0, f0: 1100, v: 1.1 }], 81)
  return () => {
    camera([mix(-3.6, -3.2, s(1122, 1262)), 1.15, 6.6], [0.4, 0.75, -5.6], 30)
    const step = s(1168, 1186), back = s(1208, 1222)
    const pz = mix(mix(-6.9, -5.75, step), -6.6, back)
    const py = pz < -6.0 ? 0.14 : 0
    ped(0.4, py, pz, { dir: 1, walk: step < 1 ? step * 0.6 * strideK(0.74) : 0, em: F > 1203 ? 'shock' : 'calm', look: 0.3, hop: F > 1203 && F < 1215 ? 8 : 0, ...caneOpt(150 - 60 * back, 0) })
    const x = carX(F)
    car.g.position.set(x, 0, -4.55)
    car.spin(x)
    peds(F)
    grade()
    fx.push(() => dateTag(span(1128, 1250, 8), '1960s'))
    // 1201-1209: the car passes in front of him on purpose; the plan leaves this window out of the sightline zone
    if (F >= 1201 && F < 1210) return [head(0.4, py, pz, 0.74, 22, 'pedestrian')]
    return [head(0.4, py, pz, 0.74, 22, 'pedestrian'), sightline(cam, 'pedestrian', V(0.4, py + 1.0, pz), 30, [car.g])]
  }
}
function shaken() {
  const { car } = nearMissSet()
  const miy = actor('miyake', 0.75, 1024)
  return () => {
    camera([mix(-1.75, -1.5, s(1262, 1294)), 1.5, 9.5], [0.95, 1.25, 7.7], 40)
    car.g.position.set(carX(F), 0, -4.55)
    miy(0.95, 0.14, 7.7, { dir: 1, em: F < 1276 ? 'shock' : 'worry', look: 0.5, hold: heldCase, right: [44, -10, 52, -44] })
    grade()
    return [head(0.95, 0.14, 7.7, 0.75, 40, 'miyake')]
  }
}

// ---------- 9 · his friend was losing his sight ----------
function friend() {
  const rm = interior({ floor: 'hinoki_planks', floorTint: '#d9b48a', wall: 'white_plaster_02', wallTint: '#efe6d6', view: 'garden', winX: -1.6, seed: 3 })
  const tableTop = tbox(rm.g, pmat('fine_grained_wood', { tint: '#8a5a3a' }), 0, 0.36, -1.2, 1.4, 0.05, 0.9, 1)
  outline(tableTop, 0.02)
  for (const a of [-1, 1]) for (const b of [-1, 1]) tbox(rm.g, pmat('fine_grained_wood', { tint: '#6a4a30' }), a * 0.6, 0.17, -1.2 + b * 0.35, 0.06, 0.34, 0.06, 1)
  const shelf = tbox(rm.g, pmat('fine_grained_wood', { tint: '#9a6a4a' }), 2.6, 0.9, -2.6, 1.2, 1.8, 0.35, 1)
  for (let i = 0; i < 14; i++) box(rm.g, ['#7a2a2a', '#2a4a6a', '#c9b26a', '#3a5a3a'][i % 4], 2.1 + (i % 7) * 0.14, 0.45 + floor(i / 7) * 0.62, -2.42, 0.1, 0.42, 0.25)
  const iwa = actor('iwahashi', 0.72, 1024)
  const miy = actor('miyake', 0.72)
  return () => {
    const a = s(1294, 1435)
    camera([mix(0.35, 0.1, a), 1.12, mix(4.9, 4.6, a)], [0.02, 0.86, -1.25], 46)
    const blur = s(1360, 1420)
    iwa(-0.75, 0, -1.25, { dir: 1, sit: true, em: F > 1350 ? 'worry' : 'calm', look: 0.5, down: 0.45, hold: heldBook, right: [84, -62, 66, -26], left: [52, -50, 4, -30], tilt: -4 + 6 * blur })
    miy(0.8, 0, -1.35, { dir: -1, sit: true, em: F > 1338 ? 'worry' : 'calm', look: -0.6 })
    fx.push(() => {
      nameTag(span(1340, 1430, 10), 'HIDEYUKI IWAHASHI', 'his friend', 120)
      const k = span(1362, 1435, 10)
      if (k > 0) {
        // what he sees: the page losing focus
        const c = I.ctx()
        I.fade(k)
        c.save()
        c.beginPath()
        c.arc(270, 245, 70, 0, TAU)
        c.fillStyle = '#f4efe2'
        c.fill()
        c.clip()
        c.filter = `blur(${(1 + 5 * blur).toFixed(2)}px)`
        for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
          c.fillStyle = '#3a3640'
          c.fillRect(205 + j * 27, 185 + i * 14, 19 - 7 * rand(i * 5 + j), 5)
        }
        c.restore()
        I.circle(270, 245, 70, null, 5)
        I.end()
      }
    })
    return [head(-0.75, 0, -1.25, 0.6, 24, 'iwahashi')]
  }
}

// ---------- 10 · the workshop: 49 domes ----------
function workshopSet() {
  const rm = interior({ floor: 'concrete_floor', floorTint: '#b3ada2', wall: 'japanese_cedar_planks', wallTint: '#c29c78', view: 'garden', winX: 1.8, seed: 5 })
  const bench = workbench(rm.g, 0, 0, -1.6)
  workshopProps(rm.g)
  // a stack of finished blocks by the wall
  for (let i = 0; i < 6; i++) greyBlock(rm.g, -1.9 + (i % 2) * 0.32, 0.06 * floor(i / 2), -2.5, 0, COOL)
  return { rm, bench }
}
function workshop() {
  const { rm, bench } = workshopSet()
  // the slab on the bench, its 49 domes grown one by one
  const slabG = group(scene, 0, 0.9, -1.55)
  // a plain white work lamp over the bench keeps the grey slab grey in the close-up
  const lamp = new T.PointLight('#eef3ff', 1.6, 1.6, 1.5)
  lamp.position.set(0, 1.55, -1.5)
  scene.add(lamp)
  tbox(slabG, pmat('dirty_concrete', { tint: COOL_GREY }), 0, 0.03, 0, 0.3, 0.06, 0.3, 0.6)
  const domeGeo = new T.SphereGeometry(0.0125, 12, 6, 0, TAU, 0, PI / 2).scale(1, 0.55, 1)
  const domes = new T.InstancedMesh(domeGeo, pmat('dirty_concrete', { tint: COOL_DOME }), 49)
  slabG.add(domes)
  // a mould frame around it
  for (const [x, z, w, d] of [[0, 0.17, 0.38, 0.04], [0, -0.17, 0.38, 0.04], [0.17, 0, 0.04, 0.3], [-0.17, 0, 0.04, 0.3]]) tbox(slabG, pmat('fine_grained_wood', { tint: '#a87a56' }), x, 0.04, z, w, 0.08, d, 1)
  // a floor slab for the shoe test
  const floorSlab = greyBlock(scene, 1.3, 0, 0.2, 0.1, COOL)
  const sh = shoe3D(scene, '#3a2e26')
  const sab = actor('saburo', 0.72, 768)
  const miy = actor('miyake', 0.75, 768)
  return () => {
    const n = floor(clamp((F - 1556) / 44) * 49)
    for (let i = 0; i < 49; i++) {
      const k = i < n ? 1 : i === n ? 0.5 : 0
      const m = new T.Matrix4().makeScale(1, max(0.001, k), 1).setPosition(-0.12 + (i % 7) * 0.04, 0.06, -0.12 + floor(i / 7) * 0.04)
      domes.setMatrixAt(i, m)
    }
    domes.instanceMatrix.needsUpdate = true
    sh.visible = F >= 1615 && F < 1660
    let guards
    if (F < 1540) {
      const a = s(1435, 1540)
      camera([mix(0.12, 0.08, a), 1.45, mix(4.25, 4.0, a)], [0.08, 0.95, -1.2], 50)
      sab(-0.7, 0, -1.0, { dir: 1, em: 'smile', look: 0.4, down: 0.3, hold: heldTrowel, right: [56, -20, 50, -50] })
      miy(0.85, 0, -0.95, { dir: -1, em: 'calm', look: -0.5, down: 0.3, pose: 'fold' })
      guards = [head(-0.7, 0, -1.0, 0.72, 22, 'saburo')]
    } else if (F < 1615) {
      camera([0.05, 1.36, -1.18], [0, 0.93, -1.56], 40)
      guards = [g2d(0, 0.95, -1.55, 40, 'slab')]
    } else if (F < 1660) {
      const st = s(1622, 1642)
      camera([2.0, 0.32, 0.95], [1.3, 0.02, 0.2], 44)
      sh.position.set(mix(0.95, 1.27, st), 0.066 + 0.07 * sin(st * PI), mix(0.42, 0.22, st))
      sh.rotation.y = -0.25
      guards = [g2d(1.3, 0.06, 0.2, 30, 'floor slab')]
    } else {
      camera([1.2, 1.42, 1.75], [0.72, 1.1, -0.95], 44)
      sab(-0.7, 0, -1.0, { dir: 1, em: 'calm', look: 0.6 })
      miy(0.85, 0, -0.95, { dir: -1, em: 'smile', look: -0.3, hold: heldWallet, right: [48, -40, 52, -60] })
      guards = [head(0.85, 0, -0.95, 0.75, 22, 'miyake')]
    }
    fx.push(() => {
      nameTag(span(1450, 1535, 10), 'SABURO MIYAKE', 'younger brother', 860)
      const k = span(1560, 1615, 6)
      if (k > 0) {
        I.fade(k)
        I.label(String(n), 270, 720, 160, 70, '#ffffff', 10, K)
        I.label('7 × 7 domes · grey concrete', 270, 780, 320, 20, '#ffd22e', 5, K)
        I.end()
      }
    })
    grade()
    return guards
  }
}

// ---------- 11 · the Okayama map (OpenStreetMap) ----------
function okayamaMap() {
  const st = street60('1967')
  return () => {
    const a = s(1704, 1793)
    camera([mix(-14, -10, a), mix(14, 9, a), mix(-10, -6, a)], [-3, 0, 6], 50)
    const z = s(1712, 1778)
    const view = { lon: mix(133.935, 133.9505, z), lat: mix(34.6675, 34.6689, z), km: mix(4.2, 1.5, z) }
    grade()
    fx.push(() => {
      const c = I.ctx()
      c.fillStyle = `rgba(20,16,30,${0.45 * (1 - s(1780, 1793))})`
      c.fillRect(0, 0, 540, 960)
      okayamaCard(40, 200, 460, 600, view, 1 - s(1782, 1793), { crossingK: pop(1714, 1726), distK: span(1720, 1772, 10) * s(1720, 1750), routeHi: F > 1736, crossDx: -70, schoolDx: -40 })
      dateTag(span(1708, 1793, 6), '18 March 1967', 270, 62)
    })
    return [g2d(0, 0, 6, 10, 'crossing')]
  }
}

// ---------- 12 · the first crossing, 1967 ----------
// Grey blocks run along the +z pavement to the crossing, then across its kerb.
const LAY = []
// one line along the pavement that turns at x = -1.65 and runs into the patch at the kerb
// (the connector used to sit one column off and one block short of the patch, G2-09)
for (let x = -14.85; x < -1.6; x += 0.3) LAY.push({ x, z: 7.6, kind: 'grey49' })
for (const z of [7.0, 7.3]) LAY.push({ x: -1.65, z, kind: 'grey49' })
for (let x = -1.65; x <= 1.66; x += 0.3) for (const z of [6.4, 6.7]) LAY.push({ x, z, kind: 'grey49' })
LAY.sort((a, b) => a.x - b.x || b.z - a.z)
function firstCrossing() {
  const st = street60('1967')
  const laid = tiles(scene, LAY, { top: 0.146, near: [-16, 3, 6, 8] })
  // reveal blocks in laying order by hiding the not-yet-laid ones under the pavement
  const order = LAY.map((b, i) => i)
  const cars = [car60(scene, '#c9d8cc'), car60(scene, '#8a3a34'), car60(scene, '#e6e0cc')]
  const sab = actor('saburo', 0.72), miy = actor('miyake', 0.75)
  const kids = [0, 1, 2].map((i) => player('kid' + i, 0.52, true, 512))
  // 1967 pupils in black school uniforms and peaked caps, so they never read as the present-day traveller (FW-12)
  const KID = (i) => ({ cap: 'school', hair: { color: '#1b1722', part: i * 10 - 10 }, suit: ['#16151b', '#2c2b35'], collar: true, j: i })
  return () => {
    // laying and the counter share one clock: the last block goes down as the count reaches 230,
    // just after "two hundred and thirty" (ends 1823)
    const lay = clamp((F - 1793) / 42)
    const n = floor(lay * LAY.length)
    // instanced slabs and features: move unlaid ones below ground
    setLaid(laid, n)
    let guards
    const front = LAY[min(n, LAY.length - 1)]
    if (F < 1915) {
      // time-lapse down the pavement: the line grows toward the lens and ends at the kerb,
      // where Saburo sets the last blocks while Miyake watches
      camera([mix(9.9, 9.3, s(1793, 1915)), 2.6, 7.4], [-5, 0, 6.8], 38)
      const end = n >= LAY.length - 6
      sab(0.9, 0.14, 6.15, { dir: 1, em: end ? 'joy' : 'smile', look: 0.2, down: 0.6, bend: end ? 26 : 16, hold: heldTrowel, right: [56, -10, 50, -40] })
      miy(-4.5, 0.14, 8.4, { dir: 1, em: end ? 'smile' : 'calm', look: 0.4, down: 0.3 })
      guards = [head(-4.5, 0.14, 8.4, 0.75, 20, 'miyake'), head(0.9, 0.14, 6.15, 0.72, 20, 'saburo')]
    } else {
      const kx = mix(-9, -2.3, s(1922, 2000))
      camera([kx + 4.2, 1.0, 9.1], [kx - 0.6, 0.5, 7.4], 44)
      kids.forEach((k, i) => {
        const x = kx - i * 0.85, walking = F < 2000
        k(x, 0.14, 7.6 + (i === 1 ? 0.35 : 0), { ...KID(i), dir: 1, walk: walking ? (x + 12) * strideK(0.52) : 0, em: i ? 'smile' : 'calm', look: 0.3, down: i === 0 ? 0.3 : 0, ...(i === 0 ? caneOpt(150, 0) : {}), ...(i === 2 ? { pose: 'point', tip: 20 } : {}) })
      })
      guards = [head(kx, 0.14, 7.6, 0.52, 16, 'pupil'), sightline(cam, 'pupil', V(kx, 0.6, 7.6), 20, [st.solid])]
    }
    cars.forEach((c, i) => {
      const dirn = i % 2 ? -1 : 1
      const x = dirn * (-60 + ((F * 13 / 30 + i * 37) % 120))
      c.g.position.set(x, 0, dirn > 0 ? -3.0 : 3.0)
      c.g.rotation.y = dirn > 0 ? 0 : PI
      c.spin(x)
    })
    grade()
    fx.push(() => {
      dateTag(span(1793, 1915, 8), '18 March 1967', 270, 62)
      const k = span(1800, 1915, 8)
      if (k > 0) {
        I.fade(k)
        const shown = Math.round(230 * lay)
        I.box(40, 700, 150, 90, '#20192acc', 4, K, 14)
        I.label(String(shown), 115, 734, 130, 42, '#ffffff', 8, K)
        I.label('blocks', 115, 772, 130, 18, '#ffd22e', 5, K)
        I.end()
      }
    })
    return guards
  }
}
// show only the first n laid blocks (and their raised features)
function setLaid(handle, n) {
  const keepSet = new Set(LAY.slice(0, n))
  for (const im of handle.group.children) {
    if (!im.isInstancedMesh) continue
    if (!im.userData.base) {
      im.userData.base = []
      for (let i = 0; i < im.count; i++) {
        const m = new T.Matrix4()
        im.getMatrixAt(i, m)
        im.userData.base.push(m)
      }
    }
  }
  // features carry their source tile in handle.feats; slabs follow LAY order
  const slabs = handle.group.children[0]
  LAY.forEach((b, i) => {
    const m = slabs.userData.base[i].clone()
    if (!keepSet.has(b)) m.elements[13] -= 1
    slabs.setMatrixAt(i, m)
  })
  slabs.instanceMatrix.needsUpdate = true
  for (const { mesh: im, pts } of Object.values(handle.feats)) {
    pts.forEach((p, i) => {
      const m = im.userData.base[i].clone()
      if (!keepSet.has(p[3])) m.elements[13] -= 1
      im.setMatrixAt(i, m)
    })
    im.instanceMatrix.needsUpdate = true
  }
}

// ---------- 13 · then, silence ----------
const calTex = {}
const calendar = (y) => (calTex[y] ??= texture(256, 320, (d) => {
  d.fillStyle = '#f6f1e4'
  d.fillRect(0, 0, 256, 320)
  d.fillStyle = '#b8322c'
  d.fillRect(0, 0, 256, 70)
  d.fillStyle = '#ffffff'
  d.font = '900 54px "Nunito Sans"'
  d.textAlign = 'center'
  d.fillText(String(y), 128, 56)
  d.fillStyle = '#3a3640'
  for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) d.fillRect(16 + c * 33, 96 + r * 42, 20, 20)
}))
function silence() {
  const { rm } = workshopSet()
  scene.children.forEach((o) => { if (o.isPointLight) o.intensity *= 0.55; if (o.isHemisphereLight) o.intensity *= 0.7 })
  for (let i = 0; i < 48; i++) greyBlock(rm.g, -1.3 + (i % 3) * 0.32, 0.06 * floor(i / 6), -0.7 + (floor(i / 3) % 2) * 0.32, 0, COOL)
  for (let i = 0; i < 36; i++) greyBlock(rm.g, 0.75 + (i % 2) * 0.32, 0.06 * floor(i / 4), -0.45 + (floor(i / 2) % 2) * 0.32, 0.1, COOL)
  chair(rm.g, 0.1, -0.68, 0)
  const cal = plate(rm.g, basic('#ffffff', calendar(1967)), -1.35, 1.55, -2.94, 0.5, 0.62)
  const miy = actor('miyake', 0.75, 768)
  // a round money tin held open-side up so the empty inside shows (FW-18: the boxy tin read as a camera)
  const heldTin = (c) => {
    I.box(-17, -8, 34, 30, '#c3c8cf', 4, K, 6)
    I.box(-17, 2, 34, 9, '#c8372f', 0)
    I.line(-17, 2, 17, 2, K, 2)
    I.line(-17, 11, 17, 11, K, 2)
    I.oval(0, -8, 17, 7, '#d9dde2', 4)
    I.oval(0, -7, 13, 4.5, '#2b2830', 0)
  }
  return () => {
    const a = s(2008, 2168)
    camera([mix(1.3, 0.9, a), 1.5, mix(2.6, 2.0, a)], [-0.2, 1.1, -1.8], 48)
    // the years pass 1967 → 1970 and stop, so the next shot's 'In 1970' follows in order (FW-05)
    const year = 1967 + min(3, floor(clamp((F - 2040) / 90) * 4))
    cal.material.map = calendar(year)
    const shake = F > 2140 ? 4 * sin(F * 1.4) : 0
    miy(0.1, 0, -0.7, { dir: 1, sit: F < 2140, em: F > 2140 ? 'worry' : 'calm', look: 0.3, down: 0.4, ...(F > 2120 ? { hold: heldTin, right: [44 + shake, -40, 50, -60] } : { pose: 'fold' }) })
    grade(1, 'rgba(120,140,200,0.10)')
    fx.push(() => {
      const k = span(2148, 2168, 4)
      if (k > 0) { I.fade(k); I.label('¥ 0', 400, 360, 120, 34, '#ffffff', 8, K); I.end() }
    })
    return [head(0.1, 0, -0.7, 0.75, 22, 'miyake')]
  }
}

// ---------- 14 · Osaka, 1970 (archival sepia) ----------
function sepia(k = 1) {
  fx.unshift(() => {
    const c = I.ctx()
    c.save()
    c.globalAlpha = k
    c.filter = 'sepia(0.85) saturate(0.75) contrast(1.05)'
    c.drawImage(c.canvas, 0, 0, c.canvas.width, c.canvas.height, 0, 0, 540, 960)
    c.restore()
  })
}
function osakaMap() {
  const pl = platform70()
  const staff = actor('staff70', 0.72), off = actor('official70', 0.75)
  const heldPaper = (c) => { I.box(-22, -30, 44, 56, '#f6f1e4', 3, K, 2); for (let i = 0; i < 5; i++) I.line(-14, -20 + i * 9, 14, -20 + i * 9, '#7a7a7a', 2) }
  return () => {
    const a = s(2168, 2310)
    camera([mix(7.2, 6.6, a), 1.5, 5.0], [-2, 0.8, 1.6], 46)
    // the hand-over (G3-03): she raises the petition, he reaches, takes it and reads it
    const raise = s(2238, 2256), reach = s(2252, 2266), took = F >= 2266, back = s(2266, 2284), drop = s(2266, 2282)
    const sArm = [mix(44, 84, raise * (1 - drop)), mix(-14, -74, raise * (1 - drop)), mix(52, 62, raise), mix(-44, -66, raise)]
    const oArm = took ? [mix(86, 58, back), mix(-74, -92, back), mix(62, 40, back), mix(-66, -62, back)] : [mix(44, 86, reach), mix(-14, -74, reach), mix(52, 62, reach), mix(-44, -66, reach)]
    staff(1.3, 0, 3.2, { dir: 1, em: 'smile', look: 0.4, right: sArm, ...(took ? {} : { hold: heldPaper }) })
    off(2.4, 0, 2.6, { dir: -1, em: took ? 'smile' : 'calm', look: took ? -0.1 : -0.4, down: took ? 0.4 * back : 0, right: oArm, ...(took ? { hold: heldPaper } : {}) })
    sepia()
    fx.push(() => {
      const card = 1 - s(2240, 2262)
      const k = span(2168, 2310, 8)
      const z = s(2186, 2236)
      const x0 = mix(40, 300, 1 - card), y0 = mix(150, 60, 1 - card), w = mix(460, 210, 1 - card), h = mix(560, 256, 1 - card)
      japanCard(x0, y0, w, h, { lon: mix(134.8, 135.47, z), lat: mix(34.8, 34.63, z), w: mix(4.5, 0.9, z) }, k, [
        [PLACES.okayama, 'Okayama', 0.5 * (1 - z), 0],
        [PLACES.abikocho, z > 0.6 ? 'Abikochō Station' : 'Osaka', pop(2192, 2204), 0],
      ])
      dateTag(span(2172, 2300, 8), '1970', 76, 64)
    })
    return [head(2.4, 0, 2.6, 0.75, 22, 'official')]
  }
}
function osakaPlatform() {
  const pl = platform70()
  const row = []
  for (let x = -6; x < 6; x += 0.3) row.push({ x, z: 0.95, kind: 'grey49' })
  const laid = tiles(scene, row, { top: 0.006, near: [-7, 7, 0, 2] })
  const w1 = actor('worker70', 0.72), st = actor('staff70', 0.72)
  return () => {
    const a = s(2310, 2456)
    camera([mix(6.5, 6.0, a), 2.6, 2.2], [-3, 0, 1.0], 42)
    // the row is part-laid when we arrive; it grows away from the lens with the worker
    // walking ahead of it down the platform, then he kneels
    const front = 1.0 - 4.5 * clamp((F - 2310) / 110)
    laid.group.children.forEach((im) => (im.visible = true))
    laid.group.position.x = 0
    // reveal by clipping: hide slabs beyond the laying front
    laid.group.children.forEach((im) => (im.userData.front = front))
    clipLaid(laid, front, -1)
    const done = F >= 2420
    w1(front - 0.45, 0, 1.5, { dir: -1, em: done ? 'smile' : 'calm', walk: done ? 0 : (1 - front) * strideK(0.72), bend: done ? 24 : 6, down: 0.45, look: done ? 0.3 : -0.2, hold: heldTrowel, right: [56, -10, 50, -40] })
    st(-7.5, 0, 2.75, { dir: 1, em: 'smile', look: 0.4 })
    sepia()
    fx.push(() => {
      const k = span(2389, 2456, 8)
      if (k > 0) {
        I.fade(k)
        // on plain platform to the left of the strip, not over it (G3-06)
        I.box(14, 804, 322, 80, '#20192acc', 4, K, 14)
        I.label('reportedly JNR\u2019s first station', 175, 831, 300, 20, '#ffffff', 6, K)
        I.label('Abikochō, Osaka · 1970', 175, 862, 300, 17, '#ffd22e', 5, K)
        I.end()
      }
    })
    return [head(front - 0.45, 0, 1.5, 0.72, 18, 'worker')]
  }
}
function clipLaid(handle, front, sign = 1) {
  for (const im of handle.group.children) {
    if (!im.isInstancedMesh) continue
    if (!im.userData.base) {
      im.userData.base = []
      for (let i = 0; i < im.count; i++) { const m = new T.Matrix4(); im.getMatrixAt(i, m); im.userData.base.push(m) }
    }
    im.userData.base.forEach((b, i) => {
      const m = b.clone()
      if (sign * (b.elements[12] - front) > 0) m.elements[13] -= 1
      im.setMatrixAt(i, m)
    })
    im.instanceMatrix.needsUpdate = true
  }
}

// ---------- 15 · the blocks turn yellow ----------
function yellowShot() {
  day(0.003)
  // a light concrete pavement close in tone to the grey block, as real pavements were, so the
  // partial-sight test loses the grey block and keeps the yellow one (G3-07). One layer only:
  // a second slab 2 mm above the first could z-fight.
  tbox(scene, pmat('large_grey_tiles', { tint: '#e2dfd8' }), 0, -0.05, 0, 60, 0.1, 60, 1.2)
  // the street around the close-up, out of focus at this distance
  for (let i = 0; i < 16; i++) building(scene, -40 + i * 6, -30, 5, 6, 8 + rand(i) * 12, i % 5, i, 0.1)
  // stacked for the portrait frame: the 1967 grey block above, the c.1970 yellow block below
  const grey = tiles(scene, [{ x: 0, z: -0.17, kind: 'grey49' }], { top: 0.006 })
  const yel = tiles(scene, [{ x: 0, z: 0.17, kind: 'y36' }], { top: 0.006 })
  return () => {
    const a = s(2456, 2570)
    camera([0, mix(1.55, 1.42, a), 0.55], [0, 0, 0.0], 40)
    const m = s(2478, 2496)
    yel.group.scale.y = max(0.001, m)
    yel.group.visible = m > 0.01
    const blur = s(2520, 2534) * (1 - s(2562, 2570))
    if (blur > 0) {
      fx.unshift(() => {
        const c = I.ctx()
        c.save()
        c.filter = `blur(${(9 * blur).toFixed(1)}px) contrast(${(1 - 0.25 * blur).toFixed(3)})`
        c.drawImage(c.canvas, 0, 0, c.canvas.width, c.canvas.height, 0, 0, 540, 960)
        c.restore()
      })
    }
    fx.push(() => {
      const k = span(2462, 2520, 8)
      if (k > 0) {
        I.fade(k)
        const [gx, gy] = screen(-0.15, 0.006, -0.17)
        I.label('1967', gx - 72, gy - 18, 120, 30, '#ffffff', 7, K)
        I.label('grey', gx - 72, gy + 14, 120, 18, '#e0e0e0', 5, K)
        I.label('49 domes', gx - 72, gy + 36, 120, 18, '#e0e0e0', 5, K)
        if (m > 0.2) {
          const [yx, yy] = screen(0.15, 0.006, 0.17)
          I.fade(m)
          I.label('c. 1970', yx + 72, yy - 18, 130, 30, '#ffd22e', 7, K)
          I.label('yellow', yx + 72, yy + 14, 120, 18, '#ffd22e', 5, K)
          I.label('36 domes', yx + 72, yy + 36, 120, 18, '#ffd22e', 5, K)
          I.end()
        }
        I.end()
      }
      const kb = span(2526, 2570, 6)
      if (kb > 0) { I.fade(kb); I.label('with partial sight', 270, 150, 300, 24, '#ffffff', 6, K); I.end() }
    })
    return [g2d(0, 0.006, 0.17, 26, 'yellow block')]
  }
}

// ---------- 16 · the path spreads ----------
const CORRIDOR = [[133.92, 34.66], [134.69, 34.83], [135.19, 34.69], [135.5, 34.69], [135.76, 35.0], [136.25, 35.2], [136.9, 35.17], [137.73, 34.71], [138.38, 34.97], [139.15, 35.25], [139.64, 35.44], [139.69, 35.69]]
const inJapan = (lo, la) => {
  let inside = false
  for (const ring of japanRings()) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j]
      if (yi > la !== yj > la && lo < ((xj - xi) * (la - yi)) / (yj - yi) + xi) inside = !inside
    }
  }
  return inside
}
let _rings
const japanRings = () => _rings
function spread() {
  world(false, 0.002)
  scene.fog.color = C('#9cc0e8')
  const rel = japanRelief(scene)
  // sample the corridor every ~0.12 degrees
  const pts = []
  for (let i = 0; i + 1 < CORRIDOR.length; i++) {
    const [a, b] = [CORRIDOR[i], CORRIDOR[i + 1]]
    const n = max(1, floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12))
    for (let k = 0; k < n; k++) pts.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)])
  }
  pts.push(CORRIDOR.at(-1))
  const dotM = new T.MeshStandardMaterial({ color: YELLOW, emissive: YELLOW, emissiveIntensity: 0.6 })
  const path = new T.InstancedMesh(new T.SphereGeometry(0.06, 10, 6), dotM, pts.length)
  pts.forEach(([lo, la], i) => { const [x, z] = jp(lo, la); path.setMatrixAt(i, new T.Matrix4().setPosition(x, 0.16, z)) })
  scene.add(path)
  // country-wide dots, inside the coastline
  _rings = (await_rings())
  const spots = []
  for (let i = 0; spots.length < 160 && i < 4000; i++) {
    const lo = mix(129.5, 145.5, rand(i * 3.1)), la = mix(31, 45.4, rand(i * 7.7))
    if (inJapan(lo, la)) spots.push([lo, la])
  }
  const wide = new T.InstancedMesh(new T.SphereGeometry(0.07, 10, 6), dotM, spots.length)
  scene.add(wide)
  // platform marks on land only, and none under the Tokyo pin and label (G3-11)
  const marks = CORRIDOR.slice(0, -2).filter(([lo, la]) => inJapan(lo, la))
  const plats = new T.InstancedMesh(new T.BoxGeometry(0.22, 0.05, 0.07), dotM, marks.length)
  marks.forEach(([lo, la], i) => { const [x, z] = jp(lo, la); plats.setMatrixAt(i, new T.Matrix4().setPosition(x, 0.16, z)) })
  scene.add(plats)
  // these counts grow over time: three sizes an InstancedMesh's culling sphere from the instances alive at its
  // first render (only the Okayama dot), so the whole path would vanish once Okayama leaves the frame
  for (const im of [path, wide, plats]) im.frustumCulled = false
  return () => {
    const n = floor(clamp((F - 2578) / 50) * pts.length)
    path.count = max(1, n)
    // the marks stay once laid: the nationwide dots join them rather than replacing them (G3-10)
    plats.visible = F >= 2664
    const sk = s(2693, 2735)
    wide.count = max(1, floor(sk * spots.length))
    wide.visible = sk > 0
    spots.forEach(([lo, la], i) => { const [x, z] = jp(lo, la); wide.setMatrixAt(i, new T.Matrix4().makeScale(1, 1, 1).setPosition(x, 0.16, z)) })
    wide.instanceMatrix.needsUpdate = true
    const fly = s(2575, 2640), back = s(2680, 2735)
    // the last pull-back frames all four main islands (it used to crop Kyushu, G3-12)
    const o = jp(133.9, 34.6), tk = jp(139.7, 35.7), all = jp(136.9, 37.4)
    const tx = mix(mix(o[0], tk[0], fly), all[0], back), tz = mix(mix(o[1], tk[1], fly), all[1], back)
    camera([tx - 0.6 * (1 - back), mix(4.5, 30, back), tz + mix(4.2, 12, back)], [tx, 0, tz], 46)
    fx.push(() => {
      const [X, Y] = screen(...[tk[0], 0.2, tk[1]])
      const kt = span(2624, 2680, 6)
      if (kt > 0) { I.fade(kt); I.circle(X, Y, 10, RED, 3); I.label('Tokyo', X, Y + 30, 120, 20, '#ffffff', 5, K); I.end() }
      const [OX, OY] = screen(o[0], 0.2, o[1])
      const ko = span(2575, 2640, 6)
      if (ko > 0) { I.fade(ko); I.circle(OX, OY, 9, RED, 3); I.label('Okayama', OX, OY + 28, 120, 18, '#ffffff', 5, K); I.end() }
      I.label('Map data: Natural Earth · illustrative spread', 400, 944, 260, 12, '#ffffff', 3, K)
    })
    return [g2d(tx, 0, tz, 20, 'map')]
  }
}
function await_rings() {
  return japanRingsData
}

// ---------- 17 · Miyake died in 1982 ----------
function chair(p, x, z, ry = 0) {
  const g = group(p, x, 0, z)
  g.rotation.y = ry
  const wd = pmat('fine_grained_wood', { tint: '#8a5a3a' })
  tbox(g, wd, 0, 0.45, 0, 0.44, 0.04, 0.42, 1)
  for (const a of [-1, 1]) for (const b of [-1, 1]) tbox(g, wd, a * 0.19, 0.22, b * 0.18, 0.04, 0.45, 0.04, 1)
  tbox(g, wd, 0, 0.75, -0.19, 0.44, 0.5, 0.04, 1)
  return g
}
function miyakeDies() {
  const { rm } = workshopSet()
  scene.children.forEach((o) => { if (o.isPointLight) o.intensity *= 0.8 })
  // the chair stands clear of the bench's low shelf (they merged into one board, G3-13), with his
  // brown jacket draped over the backrest where the camera sees it (G3-14)
  // pushed back from the bench, facing it: the camera sees the jacket hanging on its back
  const ch = chair(rm.g, 0.75, -0.2, PI + 0.2)
  const cloth = pmat('grey_plaster', { tint: '#6b4a33', bump: 0.8 })
  const jacket = tbox(ch, cloth, 0, 0.72, -0.235, 0.46, 0.52, 0.04, 0.5)
  outline(jacket, 0.03)
  outline(tbox(ch, cloth, 0, 1.0, -0.19, 0.5, 0.06, 0.14, 0.5), 0.03)
  for (const a of [-1, 1]) outline(tbox(ch, cloth, a * 0.26, 0.66, -0.2, 0.07, 0.56, 0.08, 0.5), 0.04)
  box(ch, '#3a2618', 0, 0.72, -0.257, 0.012, 0.5, 0.004)
  // his 1967 grey block stays on the bench; the 2001 standard slides in beside it
  greyBlock(scene, -0.2, 0.9, -1.55, 0.2)
  const doc = group(scene, 0, 0.905, -1.5)
  plate(doc, basic('#ffffff', texture(256, 360, (d) => {
    d.fillStyle = '#fbf8f0'; d.fillRect(0, 0, 256, 360)
    d.fillStyle = '#20192a'; d.font = '900 30px "Nunito Sans"'; d.textAlign = 'center'
    d.fillText('JIS T 9251', 128, 56)
    d.font = '700 20px "Nunito Sans"'; d.fillText('2001', 128, 88)
    d.fillStyle = '#ffd22e'
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { d.beginPath(); d.arc(48 + i * 18, 150 + j * 18, 6, 0, 6.3); d.fill() }
    for (let i = 0; i < 4; i++) d.fillRect(150 + i * 20, 140, 9, 84)
    d.fillStyle = '#9a9a9a'; for (let i = 0; i < 6; i++) d.fillRect(30, 260 + i * 14, 196, 5)
  })), 0, 0, 0, 0.21, 0.297, true)
  return () => {
    const a = s(2743, 2946)
    const docIn = s(2806, 2828)
    doc.position.set(mix(0.6, 0.14, docIn), 0.905, -1.45)
    doc.visible = docIn > 0
    let guards
    if (F < 2806 || F > 2908) {
      camera([mix(2.3, 2.05, a), 1.3, mix(2.0, 1.75, a)], [0.55, 0.62, -0.55], 44)
      guards = [g2d(0.75, 0.7, -0.2, 30, 'chair')]
    } else {
      camera([-0.05, mix(2.1, 2.02, s(2806, 2908)), -0.62], [-0.05, 0.9, -1.5], 44)
      guards = [g2d(0.14, 0.9, -1.45, 30, 'standard'), g2d(-0.2, 0.96, -1.55, 26, '1967 block')]
    }
    grade(1, 'rgba(200,200,220,0.08)')
    fx.push(() => {
      dateTag(span(2750, 2806, 8), '1982', 270, 150)
      dateTag(span(2814, 2906, 8), '2001', 270, 150)
      const k = span(2830, 2906, 8)
      if (k > 0) { I.fade(k); I.label('a national standard', 270, 200, 300, 20, '#ffd22e', 5, K); I.end() }
    })
    return guards
  }
}

// ---------- placeholder for shots still to be built ----------
// ---------- 20 · platform falls (statistic, nobody is shown falling) ----------
// 75 small neutral figures fill in on "about seventy-five" (F52: MLIT 2021, ten-year average).
// a full standing person (head, body, arms, legs): the old head-and-cross glyph read as
// grave crosses, and the statistic is falls, not deaths (G3-17)
function figureIcon(x, y, col, r = 3.4) {
  I.circle(x, y - 10, r, col, 0)
  I.line(x, y - 5, x, y + 3, col, 3.6)
  I.line(x - 4.5, y - 3, x - 2, y + 2, col, 2.2)
  I.line(x + 4.5, y - 3, x + 2, y + 2, col, 2.2)
  I.line(x, y + 3, x - 3.2, y + 11, col, 2.4)
  I.line(x, y + 3, x + 3.2, y + 11, col, 2.4)
}
function falls() {
  day(0.0028)
  const pl = platform()
  const crowd = busy(11, 18, [-30, 30, 3.0, 8.2], 2946, 3155)
  return () => {
    const a = s(2946, 3155)
    const tx = mix(3.5, -2.5, a)
    camera([mix(7.5, 1.5, a), mix(3.7, 3.3, a), 3.1], [tx, -0.9, -0.6], 46)
    crowd(F)
    fx.push(() => {
      const k = span(2954, 3155, 10)
      if (k > 0) {
        I.fade(k)
        I.box(60, 92, 420, 70, '#20192acc', 4, K, 14)
        I.label('Government report · 2021', 270, 120, 380, 21, '#ffffff', 6, K)
        I.label('MLIT interim report, Japan', 270, 147, 380, 14, '#ffd22e', 4, K)
        I.end()
      }
      const k2 = span(3092, 3155, 8)
      if (k2 > 0) {
        I.fade(k2)
        I.box(60, 176, 420, 200, '#20192acc', 4, K, 14)
        const n = floor(75 * s(3095, 3127))
        for (let i = 0; i < 75; i++) figureIcon(110 + (i % 15) * 23, 208 + floor(i / 15) * 28, i < n ? '#ffffff' : '#ffffff30')
        I.label('about 75 falls a year', 270, 354, 380, 22, '#ffd22e', 6, K)
        I.end()
      }
    })
    return [g2d(tx, 0, 0, 12, 'platform edge')]
  }
}

// ---------- 21 · one extra ridge (F32) ----------
function ridge() {
  day(0.0028)
  const pl = platform({ near: [-3, 4, -1, 3.5] })
  const bars = glowFeatures(scene, pl.tiles, (key, [x, z]) => key === 'edge:barx' && x > -1.4 && x < 1.9 && z < 2)
  return () => {
    const a = s(3155, 3289)
    camera([mix(0.72, 0.42, a), 0.46, 1.72], [mix(0.28, 0.12, a), 0, 0.98], 40)
    bars(s(3218, 3232))
    fx.push(() => {
      const k = span(3166, 3289, 8)
      if (k > 0) {
        I.fade(k)
        const [ax, ay] = screen(0.15, 0, 0.32)
        I.label('TRACK SIDE', max(110, min(430, ax)), max(120, ay - 8), 260, 24, '#ffffff', 7, K)
        const [bx, by] = screen(0.15, 0, 1.9)
        I.label('PLATFORM SIDE', max(130, min(410, bx)), min(900, by + 4), 300, 24, '#ffffff', 7, K)
        I.end()
      }
      const k2 = span(3224, 3289, 8)
      if (k2 > 0) {
        const [rx, ry] = screen(0.15, 0.005, 1.21)
        I.fade(k2)
        I.line(rx + 70, ry - 96, rx + 10, ry - 16, '#ffd22e', 5)
        I.label('ONE RIDGE', rx + 80, ry - 116, 200, 24, '#ffd22e', 7, K)
        I.end()
      }
    })
    return [g2d(mix(0.28, 0.12, a), 0.005, 1.21, 14, 'ridge')]
  }
}

// ---------- 22 · stations covered (F36, F38) ----------
// The route reveals from the entrance to the stair head, then its dot blocks glow.
function routeD(x, z) {
  // distance along the route: the main line, the stair-head dots, then the two branches from x = 8.25
  if (abs(z - HALL.pathZ) < 0.2 && x < HALL.stairX - 0.6) return x - HALL.x0
  if (abs(z) > 2.6 || (abs(x - 8.25) < 0.1 && abs(z - HALL.pathZ) >= 0.2)) return 8.25 - HALL.x0 + abs(z - HALL.pathZ) + max(0, x - 8.25)
  return HALL.stairX - HALL.x0 + abs(z - HALL.pathZ)
}
function revealBy(handle, keepFn) {
  for (const im of handle.group.children) {
    if (!im.isInstancedMesh) continue
    if (!im.userData.base) {
      im.userData.base = []
      for (let i = 0; i < im.count; i++) { const m = new T.Matrix4(); im.getMatrixAt(i, m); im.userData.base.push(m) }
    }
    im.userData.base.forEach((b, i) => {
      const m = b.clone()
      if (!keepFn(b.elements[12], b.elements[14])) m.elements[13] -= 1
      im.setMatrixAt(i, m)
    })
    im.instanceMatrix.needsUpdate = true
  }
}
// commuters walk lanes through the gates; those in the middle lanes go down the stairs
function hallCrowd(seed, n, f0, f1, nearX = -1e9) {
  // (the route's own lane at z = 0.7 is left clear so it reads)
  const lanes = [-3.5, -2.5, -1.5, -0.5, 1.9, 2.9, 3.9]
  const people = []
  for (let i = 0; i < n; i++) {
    const r = (k) => rand(seed * 31 + i * 7 + k)
    const lane = lanes[floor(r(1) * lanes.length)] + (r(2) - 0.5) * 0.14
    const out = r(3) < 0.6, stairs = abs(lane) < 2.2
    const far = stairs ? 15.6 : 18.2
    const scale = 0.7 + r(4) * 0.1
    const p = { lane, xa: out ? -19 : far, xb: out ? far : -19, f0: mix(f0 - 700, f1, r(5)), v: 1.25 + r(6) * 0.3, scale, j: floor(r(7) * 40), stairs }
    // leave out anyone who comes nearer the lens than nearX during the shot: a walker heading at
    // the high camera ended the shot as a giant cropped head under the caption (G4-04)
    let near = false
    for (let f = f0; f <= f1 && !near; f++) {
      const d = (p.v * (f - p.f0)) / 30
      if (d >= 0 && d <= abs(p.xb - p.xa) && p.xa + Math.sign(p.xb - p.xa) * d < nearX) near = true
    }
    if (near) continue
    p.show = player('h' + seed + '_' + i, scale, true, 512)
    people.push(p)
  }
  return (f) => {
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion)
    for (const p of people) {
      const d = (p.v * (f - p.f0)) / 30
      if (d < 0 || d > abs(p.xb - p.xa)) continue
      const sg = Math.sign(p.xb - p.xa), x = p.xa + sg * d
      if (abs(x - cam.position.x) < 2.5 && abs(p.lane - cam.position.z) < 2.5) continue
      const y = p.stairs && x > HALL.stairX ? -min(2.38, (x - HALL.stairX) * 0.567) : 0
      const dir = right.x * sg >= 0 ? 1 : -1
      p.show(x, y, p.lane, { ...crowdLook(p.j), dir, walk: d * strideK(p.scale), look: dir * 0.25, em: p.j % 4 ? 'calm' : 'smile' })
    }
  }
}
function coverage() {
  const hall = concourse()
  const crowd = hallCrowd(41, 34, 3289, 3425, -7.5)
  const dots = glowFeatures(scene, hall.tiles, (key) => key === 'dot5:dot')
  return () => {
    const a = s(3289, 3425)
    camera(lerp([-15.8, 6.8, 0.7], [-13.2, 4.2, 0.7], a), lerp([4, 0, 0.7], [3, 0.3, 0.7], a), 50)
    const front = mix(-1, 37, s(3293, 3352))
    revealBy(hall.tiles, (x, z) => routeD(x, z) < front)
    dots(span(3346, 3405, 8))
    crowd(F)
    fx.push(() => {
      const k = span(3316, 3425, 10)
      if (k > 0) {
        I.fade(k)
        I.box(60, 96, 420, 168, '#20192acc', 4, K, 16)
        I.label((94.7 * s(3326, 3356)).toFixed(1) + '%', 270, 150, 360, 62, '#ffd22e', 10, K)
        I.label('of stations with 3,000+ users a day', 270, 204, 390, 17, '#ffffff', 5, K)
        I.label('MLIT · end of FY2018 (March 2019)', 270, 234, 390, 14, '#ffffff', 4, K)
        I.end()
      }
    })
    return [g2d(0, 0.5, HALL.pathZ, 12, 'gates')]
  }
}

// ---------- 23 · around the world (F40, F41, F68, F73) ----------
// A Natural Earth globe: Japan glows on "began in Japan", then it turns west and samples rise
// over South Korea (yellow dot block, 300 mm), the UK (red blister paving at controlled
// crossings, 400 mm slab) and the US (truncated-dome detectable warning, 2 ft panel; yellow is
// common but federal rules ask only for contrast). Samples are at true relative size.
function sampleTile(kind) {
  const g = group(scene)
  const inner = group(g)
  if (kind === 'kor') {
    tiles(inner, [{ x: 0, z: 0, kind: 'dot5' }], { top: 0.04 })
    tbox(inner, pmat('concrete_floor', { tint: YELLOW }), 0, 0.015, 0, 0.296, 0.03, 0.296, 0.6)
  } else {
    const w = kind === 'gbr' ? 0.4 : 0.61, n = kind === 'gbr' ? 6 : 12
    const col = kind === 'gbr' ? '#c0453c' : '#f2c400'
    const slabM = kind === 'gbr' ? pmat('concrete_floor', { tint: col }) : new T.MeshStandardMaterial({ color: col, roughness: 0.55, emissive: col, emissiveIntensity: 0.15 })
    tbox(inner, slabM, 0, 0.02, 0, w, 0.04, w, 0.6)
    const geo = kind === 'gbr' ? new T.CylinderGeometry(0.0085, 0.0125, 0.005, 14) : new T.CylinderGeometry(0.009, 0.015, 0.005, 14)
    const fm = new T.MeshStandardMaterial({ color: col, roughness: 0.5, emissive: col, emissiveIntensity: 0.12 })
    const im = new T.InstancedMesh(geo, fm, n * n)
    const pitch = w / n
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) im.setMatrixAt(i * n + j, new T.Matrix4().setPosition(-w / 2 + pitch / 2 + i * pitch, 0.0425, -w / 2 + pitch / 2 + j * pitch))
    inner.add(im)
  }
  return g
}
const backdrop = () =>
  cached('globeSky', () => texture(64, 1024, (d, w, h) => {
    const gr = d.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, '#0d1430')
    gr.addColorStop(0.6, '#1b2a5c')
    gr.addColorStop(1, '#25386e')
    d.fillStyle = gr
    d.fillRect(0, 0, w, h)
  }))
// a flat 2D swatch of each country's tile for the comparison row
function swatch(kind, cx, cy, w) {
  const col = kind === 'gbr' ? '#c0453c' : kind === 'usa' ? '#f2c400' : YELLOW
  I.box(cx - w / 2, cy - w / 2, w, w, col, 3, K, 3)
  const n = kind === 'kor' ? 5 : kind === 'gbr' ? 6 : 7
  const p = w / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = cx - w / 2 + p / 2 + i * p, y = cy - w / 2 + p / 2 + j * p
    if (kind === 'gbr') I.box(x - p * 0.3, y - p * 0.3, p * 0.6, p * 0.6, '#d9645a', 1.5, '#7a2a24', 2)
    else I.circle(x, y, p * (kind === 'usa' ? 0.3 : 0.34), kind === 'usa' ? '#ffd84a' : '#ffe066', 1.5, '#8a6a00')
  }
}
function worldShot() {
  world(false, 0)
  scene.fog = null
  scene.getObjectByName('sky').visible = false
  scene.background = backdrop()
  scene.children.forEach((o) => { if (o.isDirectionalLight && o.intensity > 2) o.position.set(-3, 4, 6) })
  const gl = worldGlobe(scene, 'JPN')
  const S = [
    { kind: 'kor', lon: 127.8, lat: 36.4, name: 'South Korea', sub: 'yellow dot blocks', f: 3510 },
    { kind: 'gbr', lon: -1.6, lat: 52.6, name: 'United Kingdom', sub: 'red blister paving', f: 3550 },
    { kind: 'usa', lon: -98, lat: 39, name: 'United States', sub: 'truncated domes', f: 3590 },
  ].map((o) => ({ ...o, g: sampleTile(o.kind) }))
  const lonC = () => 138 + (128 - 138) * s(3488, 3512) + (5 - 128) * s(3518, 3554) + (-96 - 5) * s(3558, 3594) - 6 * s(3590, 3632)
  const latC = () => mix(36, 30, s(3470, 3512)) + (46 - 30) * s(3518, 3554) + (36 - 46) * s(3558, 3594)
  return () => {
    const D = mix(2.3 + 0.2 * s(3418, 3476), 4.9, s(3468, 3530)) + 0.15 * s(3590, 3632)
    // close on Japan, centred, then lift the globe to leave room for the labels and comparison row (G4-11)
    const cy = mix(0, -0.32, s(3468, 3530))
    camera([0, cy, D], [0, cy, 0], 40)
    gl.face(lonC(), latC())
    gl.glow(s(3431, 3446))
    const marks = []
    for (const o of S) {
      const p = gl.at(o.lon, o.lat, 1.0)
      const vis = clamp((p.z - 0.5) * 5)
      const k = pop(o.f, o.f + 10) * vis
      o.g.visible = k > 0.01
      const up = gl.at(o.lon, o.lat, 1.0).normalize()
      o.g.position.copy(p).addScaledVector(up, 0.16 * k)
      o.g.position.y += 0.06 * k
      o.g.rotation.set(0.95, 0, 0)
      o.g.scale.setScalar(1.05 * max(0.001, k))
      if (k > 0.05) marks.push([o, p, k])
    }
    fx.push(() => {
      const jp0 = gl.at(138.5, 36.5, 1.0)
      const kj = span(3438, 3500, 8) * clamp((jp0.z - 0.3) * 4)
      if (kj > 0) {
        const [x, y] = screen(jp0.x, jp0.y, jp0.z)
        I.fade(kj)
        // over the Pacific, south-east of the islands, not on them (G4-11)
        I.label('Japan · 1967', min(420, x + 110), y + 150, 220, 26, '#ffd22e', 7, K)
        I.end()
      }
      for (const [o, p, k] of marks) {
        const [x, y] = screen(p.x, p.y - 0.2, p.z)
        I.fade(min(1, k))
        I.label(o.name, max(110, min(430, x)), y + 18, 260, 22, '#ffffff', 6, K)
        I.label(o.sub, max(110, min(430, x)), y + 44, 260, 16, '#ffd22e', 5, K)
        I.end()
      }
      // a comparison row fills in as each sample appears, so the shot ends on all three side by side (G4-16)
      S.forEach((o, i) => {
        const k = pop(o.f, o.f + 10)
        if (k <= 0) return
        const cx = 100 + i * 170, cy = 742
        I.fade(min(1, k))
        I.box(cx - 74, cy - 58, 148, 112, '#ffffffee', 3, K, 10)
        swatch(o.kind, cx, cy - 14, 64)
        I.label({ kor: 'South Korea', gbr: 'United Kingdom', usa: 'United States' }[o.kind], cx, cy + 38, 140, 15, '#2a2630', 0, K)
        I.end()
      })
      const kc = span(3425, 3618, 6)
      I.fade(kc)
      I.label('Map data: Natural Earth', 450, 940, 170, 12, '#ffffff', 3, K)
      I.end()
    })
    return [g2d(0, -0.32, 0, 30, 'globe')]
  }
}

// ---------- 24 · the birthplace stone today (F46–F48) ----------
// Reconstruction: inscription text verified, layout and stone shape not.
const MON = { x: 8.6, z: 8.8 }
function monumentShot() {
  const st = street60('today')
  const route = []
  for (let x = -14.85; x < -2.0; x += 0.3) route.push({ x, z: 7.6, kind: 'line4', rot: PI / 2 })
  for (let x = 14.85; x > 2.0; x -= 0.3) route.push({ x, z: 7.6, kind: 'line4', rot: PI / 2 })
  for (const x of [-1.95, 1.95]) {
    route.push({ x, z: 7.6, kind: 'dot5' })
    route.push({ x, z: 7.3, kind: 'line4' })
    route.push({ x, z: 7.0, kind: 'line4' })
  }
  for (let x = -1.65; x <= 1.66; x += 0.3) route.push({ x, z: 6.45, kind: 'dot5' })
  tiles(scene, route, { top: 0.146, near: [-4, 16, 6, 9] })
  const mon = monument(scene, MON.x, MON.z, PI / 2)
  mon.g.position.y = 0.14
  const sigs = [pedSignal(scene, 2.3, 6.2, PI), pedSignal(scene, -2.3, -6.2, 0)]
  const cars = [modernCar(scene, '#e8eaee'), modernCar(scene, '#3a3f4a'), modernCar(scene, '#b3283a'), modernCar(scene, '#c9ced6')]
  const walker = actor('walker60', 0.72)
  return () => {
    const a = s(3618, 3824)
    const ang = mix(0.8, 0.2, a), R = mix(6.2, 4.6, a)
    camera([MON.x + cos(ang) * R, 1.45, MON.z - sin(ang) * R], [MON.x - 0.35, 1.0, MON.z - 0.2], 40)
    const walk = (F % 300) < 160
    sigs.forEach((sg) => sg.set(walk))
    cars.forEach((c, i) => {
      const dirn = i % 2 ? -1 : 1
      const x = dirn * (-70 + ((F * 15 / 30 + i * 41) % 140))
      c.g.position.set(x, 0, dirn > 0 ? -3.0 : 3.0)
      c.g.rotation.y = dirn > 0 ? 0 : PI
      c.spin(x)
    })
    // a passer-by on the far pavement, walking along the yellow line
    const wx = mix(-16, -2.5, s(3618, 3824))
    walker(wx, 0.14, 8.25, { dir: -1, walk: (wx + 16) * strideK(0.72), em: 'calm', look: -0.2 })
    fx.push(() => {
      // underline each inscription line as it is read
      for (const [y, f0, f1] of [[0.761 + 0.14, 3737, 3780], [0.655 + 0.14, 3782, 3824]]) {
        const k = span(f0, f1 + 6, 6)
        if (k <= 0) continue
        const [x1, y1] = screen(MON.x + 0.18, y - 0.045, MON.z - 0.3)
        const [x2, y2] = screen(MON.x + 0.18, y - 0.045, MON.z + 0.3)
        I.fade(k)
        I.line(x1, y1, x1 + (x2 - x1) * s(f0, f0 + 16), y1 + (y2 - y1) * s(f0, f0 + 16), '#ffd22e', 6)
        I.end()
      }
      japanCard(24, 712, 150, 190, { lon: 137.2, lat: 37.6, w: 19 }, span(3626, 3740, 10), [[PLACES.okayama, 'Okayama', pop(3632, 3644), 0]], { title: 'JAPAN' })
      dateTag(span(3622, 3824, 8), 'Okayama · today', 270, 112)
    })
    return [g2d(MON.x + 0.17, 0.95 + 0.14, MON.z, 40, 'stone')]
  }
}

// ---------- 25–28 · back on the platform ----------
// The train that arrived in cane-stop is standing at the platform; its doors open at the end.
function stopped(tr) {
  tr.at(8.95)
  tr.open(0)
}
// the traveller as he stood at the end of cane-stop: on the dots, cane tip just ahead of his feet
// z: where he stands; tipZ: where the cane tip rests (0.82 = on the dots ahead of him, 1.21 = the ridge)
function standing(trav, opt = {}, z = 1.0, tipZ = 0.82) {
  const right = V(1, 0, 0).applyQuaternion(cam.quaternion)
  const k = 0.74 * 0.0076
  const dz = (tipZ - z) * right.z
  trav(TX, 0, z, { dir: 1, em: 'calm', look: 0.15, down: 0.25, ...caneOpt(dz / k, 0), ...opt })
}
// After finding the ridge he takes one step back behind it, onto the safe side, and waits there (G4-10)
const BEHIND = 1.5, RIDGE = 1.21
const stepBack = () => s(4066, 4096)
function returnShot() {
  day(0.0028)
  const pl = platform()
  const tr = train(scene)
  const crowdA = busy(23, 30, [-26, 26, 3.8, 8.2], 3824, 3913)
  // commuters cut diagonally across the strip in the mid-ground, away from him (G4-12)
  const XC = [-2.4, -3.3, -4.1, -5.0, -5.8, -6.9, -7.7, -8.8, -9.6]
  const crossers = walkers(XC.map((xc, i) => {
    const fc = 3830 + ((i * 37) % 80), a = PI - 0.35, dS = 0.6 / sin(0.35)
    return { x: xc - cos(a) * dS, z: 0.45, a, f0: fc - (dS / 1.3) * 30, v: 1.3, res: 640 }
  }), 29)
  crossers.cull(3824, 3913, (x, z) => Math.hypot(x - TX, z - 1.0) < 1.1 || x > TX - 0.8)
  const trav = actor('traveller', 0.74, 768)
  return () => {
    camera([5.6, 0.34, 1.62], [-4, 0.42, 0.95], 50)
    stopped(tr)
    crowdA(F, (x, z) => abs(x - cam.position.x) + abs(z - cam.position.z) < 2)
    crossers(F)
    standing(trav)
    return [sightline(cam, 'strip', V(-1.5, 0.006, PLAT.stripA), 30, [pl.solid]), head(TX, 0, 1.0, 0.74, 26, 'traveller')]
  }
}
function returnRidge() {
  day(0.0028)
  const pl = platform({ near: [-3, 6, -1, 4] })
  const tr = train(scene)
  const cane = cane3D(scene)
  // inked stick legs like the 2D rig's (a navy trouser cylinder did not match him, G1-15)
  const shoes = [shoe3D(scene, undefined, 1.2), shoe3D(scene, undefined, 1.2)]
  const dots = glowFeatures(scene, pl.tiles, (key, [x, z]) => key === 'edge:dot' && abs(x - 1.5) < 0.46 && z < 1.3)
  const bars = glowFeatures(scene, pl.tiles, (key, [x, z]) => key === 'edge:barx' && x > 0.3 && x < 2.7 && z < 1.4)
  const hand = V(1.3, 0.86, 1.32)
  return () => {
    const a = s(3913, 4055)
    camera([mix(2.8, 2.6, a), 0.62, mix(2.3, 2.2, a)], [1.4, 0.06, mix(1.0, 1.12, s(3986, 4024))], 42)
    stopped(tr)
    ;[1.38, 1.62].forEach((x, i) => {
      shoes[i].position.set(x, 0.0065, 1.02)
      shoes[i].rotation.set(0, PI / 2, 0)
    })
    // the tip rests on the dots, taps once, then sweeps back onto the single bar
    const sweep = s(3986, 4000)
    const tap = F > 3958 && F < 3972 ? 0.025 * sin(((F - 3958) / 14) * PI) : F > 3986 && F < 4000 ? 0.03 * sin(sweep * PI) : 0
    // the tip rests on the dots just right of his right shoe, where neither leg hides it from the
    // lens (G4-06), then sweeps back onto the single bar
    const tip = V(mix(1.76, 1.15, sweep), 0.0065 + tap, mix(0.92, RIDGE, sweep))
    cane.position.copy(tip)
    cane.quaternion.setFromUnitVectors(V(0, 1, 0), hand.clone().sub(tip).normalize())
    dots(span(3956, 3992, 6))
    bars(s(4000, 4010))
    fx.push(() => {
      const k1 = span(3958, 3992, 6)
      if (k1 > 0) {
        const [x, y] = screen(1.5, 0.01, 0.9)
        I.fade(k1)
        I.label('STOP', max(80, min(450, x + 130)), y + 20, 200, 30, '#ffd22e', 8, K)
        I.end()
      }
      const k2 = span(4004, 4055, 6)
      if (k2 > 0) {
        const [x, y] = screen(1.15, 0.01, 1.21)
        I.fade(k2)
        I.label('SAFE SIDE', max(100, min(440, x)), y + 64, 220, 30, '#ffd22e', 8, K)
        I.end()
      }
    })
    return [g2d(tip.x, tip.y, tip.z, 10, 'cane tip'), sightline(cam, 'cane', tip.clone(), 20, [pl.solid])]
  }
}
// three small memories rise above him on their words
function memory(i, k, cx, cy) {
  if (k <= 0) return
  const r = 66 * min(1, k)
  I.fade(min(1, k))
  I.circle(cx, cy, r, '#fff8e8', 4)
  if (i === 0) {
    // a car speeding past a figure with a cane
    I.box(cx - 52, cy - 4, 52, 20, '#8fb0c8', 3, K, 6)
    I.box(cx - 42, cy - 18, 30, 16, '#8fb0c8', 3, K, 5)
    I.circle(cx - 40, cy + 18, 6, K, 0)
    I.circle(cx - 12, cy + 18, 6, K, 0)
    for (const dy of [-8, 2, 12]) I.line(cx - 66, cy + dy, cx - 58, cy + dy, K, 2.5)
    I.circle(cx + 26, cy - 22, 8, '#ffffff', 3)
    I.line(cx + 26, cy - 14, cx + 26, cy + 12, K, 3.5)
    I.line(cx + 26, cy + 12, cx + 18, cy + 30, K, 3.5)
    I.line(cx + 26, cy + 12, cx + 34, cy + 30, K, 3.5)
    I.line(cx + 26, cy - 4, cx + 44, cy + 30, '#ffffff', 4)
    I.line(cx + 26, cy - 4, cx + 44, cy + 30, K, 1.5)
  } else if (i === 1) {
    // two brothers, one holding a block
    for (const [dx, col] of [[-18, '#906849'], [18, '#7a8ca3']]) {
      I.circle(cx + dx, cy - 22, 10, '#ffffff', 3)
      I.line(cx + dx, cy - 12, cx + dx, cy + 14, col, 6)
      I.line(cx + dx, cy + 14, cx + dx - 7, cy + 34, K, 3.5)
      I.line(cx + dx, cy + 14, cx + dx + 7, cy + 34, K, 3.5)
    }
    I.box(cx + 26, cy - 6, 18, 18, '#c8cbd0', 3, K, 2)
  } else {
    // the friend with glasses and a book
    I.circle(cx, cy - 22, 11, '#ffffff', 3)
    I.circle(cx - 4, cy - 23, 3.5, '#ffffff', 2)
    I.circle(cx + 5, cy - 23, 3.5, '#ffffff', 2)
    I.line(cx, cy - 11, cx, cy + 14, '#4b7d6a', 7)
    I.line(cx, cy + 14, cx - 7, cy + 34, K, 3.5)
    I.line(cx, cy + 14, cx + 7, cy + 34, K, 3.5)
    I.box(cx + 8, cy - 8, 20, 16, '#f4efe2', 3, K, 2)
    I.line(cx + 18, cy - 8, cx + 18, cy + 8, K, 2)
  }
  I.end()
}
function returnMessage() {
  day(0.0028)
  const pl = platform()
  const tr = train(scene)
  const trav = actor('traveller', 0.74, 768)
  // the crowd streams past along the platform side, clear of him (G4-07); at z ≥ 2.5 anyone near
  // the lens is already outside the frame, so no one needs a keep-out
  // Straight, level paths: busy()'s slight heading jitter drifted walkers across z into the lens.
  const specs = []
  for (let i = 0; i < 48; i++) {
    const r = (q) => rand(31 * 17 + i * 13 + q), back = r(1) < 0.5
    specs.push({ x: back ? 14 : -40, z: mix(2.5, 3.9, r(2)), a: back ? PI : 0, f0: mix(4055 - 900, 4311, r(4)), v: 1.2 + r(5) * 0.35 })
  }
  const crowd = walkers(specs, 31)
  // and, for the whole shot, drop anyone who would come into frame closer than 3.8 m
  crowd.cull(4055, 4311, (x, z, f) => {
    const cx = mix(6.4, 5.3, s(4055, 4240, f)), tz = mix(1.0, 1.25, s(4066, 4096, f))
    const fx = TX - cx, fz = tz - 1.4, n = Math.hypot(fx, fz)
    const depth = ((x - cx) * fx + (z - 1.4) * fz) / n, lat = abs((x - cx) * -fz + (z - 1.4) * fx) / n
    return depth > 0 && depth < 3.8 && lat < depth * 0.216 + 0.45
  })
  return () => {
    // the push-in stops early so his feet and the cane tip stay above the caption (G4-08)
    const a = s(4055, 4240), back = stepBack(), z = mix(1.0, BEHIND, back)
    camera([mix(6.4, 5.3, a), 1.2, 1.4], [TX, 0.95, mix(1.0, 1.25, back)], 42)
    stopped(tr)
    crowd(F)
    standing(trav, { em: F > 4140 ? 'smile' : 'calm', walk: (z - 1.0) * strideK(0.74) }, z, RIDGE)
    fx.push(() => {
      // the trail starts above his head, never across his hair (G4-08)
      const [hx, hy] = screen(TX, 1.78, z)
      const slots = [[110, 108, 4172], [270, 92, 4240], [430, 108, 4266]]
      const out = 1 - s(4296, 4311)
      slots.forEach(([x, y, f0], i) => {
        const k = pop(f0, f0 + 12) * out
        if (k <= 0) return
        // a dotted trail from his head
        I.fade(min(1, k) * 0.8)
        for (let j = 1; j <= 4; j++) I.circle(mix(hx, x, j / 5), mix(hy, y + 70, j / 5), 3 + j, '#fff8e8', 2)
        I.end()
        memory(i, k, x, y)
      })
    })
    return [head(TX, 0, z, 0.74, 26, 'traveller')]
  }
}
// Hollow out the first car around one door so the open doorway shows a lit interior, not a solid shell.
// Car-local axes: x along the car, z = +1.475 is the platform face, the shell spans y -0.9..2.6.
function trainInterior(tr, dx) {
  const car = tr.g.children[0]
  const shell = car.children[0]
  shell.visible = false
  const body = shell.material
  const x0 = -10, x1 = 10, h0 = -0.9, h1 = 2.6, zo = 1.475, a = dx - 2.4, b = dx + 2.4
  const slab = (m, xa, xb, ya, yb, za, zb) => box(car, m, (xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2, xb - xa, yb - ya, zb - za)
  // solid shell either side of the hollow section
  slab(body, x0, a, h0, h1, -zo, zo)
  slab(body, b, x1, h0, h1, -zo, zo)
  // the platform-side wall with the door hole (1.3 m × 1.85 m)
  slab(body, a, dx - 0.65, h0, h1, zo - 0.06, zo)
  slab(body, dx + 0.65, b, h0, h1, zo - 0.06, zo)
  slab(body, dx - 0.65, dx + 0.65, 1.875, h1, zo - 0.06, zo)
  slab(body, dx - 0.65, dx + 0.65, h0, 0.025, zo - 0.06, zo)
  // far wall, floor, ceiling and end bulkheads, seen from inside
  const wall = mat('#e7e3da', { emissive: '#3a352c', emissiveIntensity: 0.35 })
  slab(wall, a, b, h0, h1, -zo, -zo + 0.06)
  slab(wall, a - 0.02, a, h0, h1, -zo, zo)
  slab(wall, b, b + 0.02, h0, h1, -zo, zo)
  slab(body, a, b, h0, 0.02, -zo + 0.06, zo - 0.06)
  tbox(car, pmat('large_grey_tiles', { tint: '#8f9096' }), dx, 0.03, 0, b - a, 0.02, 2 * zo - 0.14, 0.6)
  slab(mat('#f3f1ea', { emissive: '#fff4dc', emissiveIntensity: 0.55 }), a, b, 2.2, h1, -zo + 0.06, zo - 0.06)
  for (const zz of [-0.55, 0.55]) slab(basic('#fffbea'), a + 0.2, b - 0.2, 2.17, 2.2, zz - 0.07, zz + 0.07)
  // far-side windows with the city beyond, longitudinal seats, grab poles and straps
  const pane = mat('#47566a', { emissive: '#6f86a6', emissiveIntensity: 0.5 })
  for (const wx of [dx - 1.55, dx + 1.55]) slab(pane, wx - 0.75, wx + 0.75, 0.95, 1.8, -zo + 0.06, -zo + 0.08)
  const seat = mat('#38589c'), seatBack = mat('#2f4a85')
  for (const [sa, sb] of [[a + 0.1, dx - 0.75], [dx + 0.75, b - 0.1]]) {
    slab(seat, sa, sb, 0.38, 0.5, -zo + 0.06, -zo + 0.56)
    slab(seatBack, sa, sb, 0.5, 0.95, -zo + 0.06, -zo + 0.18)
    slab(mat('#8a8f98'), sa, sb, 0.03, 0.38, -zo + 0.12, -zo + 0.5)
  }
  const steel = new T.MeshStandardMaterial({ color: '#d9dde3', metalness: 0.8, roughness: 0.25 })
  for (const px of [dx - 0.72, dx + 0.72]) cyl(car, steel, px, 1.1, zo - 0.35, 0.02, 2.2)
  cyl(car, steel, dx, 1.95, -0.2, 0.015, 4.6, 'x')
  for (let i = -6; i <= 6; i++) if (abs(i) > 1) {
    cyl(car, mat('#cfd3d8'), dx + i * 0.35, 1.84, -0.2, 0.006, 0.2)
    const ring = new T.Mesh(new T.TorusGeometry(0.05, 0.008, 6, 16), mat('#e9e2c8'))
    ring.position.set(dx + i * 0.35, 1.69, -0.2)
    car.add(ring)
  }
  // the old flat "opening" plate at this door is no longer needed
  for (const o of car.children) if (abs(o.position.x - dx) < 0.01 && abs(o.position.z - 1.43) < 0.01) o.visible = false
}
function doorsOpen() {
  day(0.0028)
  const pl = platform()
  const tr = train(scene)
  // the door in front of him: car 0, door at car-local x 2.55 (world x 1.5 when the front stops at 8.95)
  trainInterior(tr, 2.55)
  const trav = actor('traveller', 0.74, 768)
  const crowdA = busy(5, 18, [-30, 30, 3.2, 8.4], 4311, 4453)
  // warm light inside the car, plus a soft spill through the doorway onto the strip
  const inside = new T.PointLight('#fff1d8', 0, 7, 1.4)
  inside.position.set(TX, 1.9, -1.75)
  scene.add(inside)
  const spill = new T.PointLight('#ffe9c8', 0, 4, 1.8)
  spill.position.set(TX, 1.2, -0.5)
  scene.add(spill)
  return () => {
    // three-quarter view: him and the door in front of him both in frame
    // pulled back along the same three-quarter line so he (now behind the ridge) and the door both fit
    camera([6.0, 1.5, 4.6], [1.5, 0.9, 0.65], 44)
    tr.at(8.95)
    const k = s(4418, 4433)
    tr.open(k)
    inside.intensity = 2.5 + 3 * k
    spill.intensity = 2.2 * k
    crowdA(F)
    standing(trav, { em: F > 4436 ? 'smile' : 'calm', look: F > 4430 ? 0.05 : 0.15 }, BEHIND, RIDGE)
    return [head(TX, 0, BEHIND, 0.74, 26, 'traveller'), sightline(cam, 'traveller', V(TX, 1.0, BEHIND), 40, [pl.solid])]
  }
}

function todo(label) {
  return () => {
    day()
    tbox(scene, pmat('large_grey_tiles'), 0, -0.05, 0, 40, 0.1, 40, 1.2)
    return () => {
      camera([0, 1.6, 6], [0, 1, 0], 50)
      fx.push(() => I.label(label, 270, 480, 400, 40, '#ffffff', 8, K))
      return [g2d(0, 1, 0, 10, 'todo')]
    }
  }
}

const wrap = (factory) => () => {
  const update = factory()
  return (...a) => update(...a)
}
const ids = ['rush-hour', 'cane-stop', 'language', 'name', 'question', 'road', 'meet-miyake', 'near-miss', 'shaken', 'friend', 'workshop', 'okayama-map', 'first-crossing', 'silence', 'osaka-map', 'osaka-platform', 'yellow', 'spread', 'miyake-dies', 'falls', 'ridge', 'coverage', 'world', 'monument', 'return', 'return-ridge', 'return-message', 'doors-open']
const list = Object.fromEntries(ids.map((k) => [k, todo(k)]))
Object.assign(list, {
  'rush-hour': rushHour,
  'cane-stop': caneStop,
  language,
  name: nameShot,
  question,
  road: roadShot,
  'meet-miyake': meetMiyake,
  'near-miss': nearMiss,
  shaken,
  friend,
  workshop,
  'okayama-map': okayamaMap,
  'first-crossing': firstCrossing,
  silence,
  'osaka-map': osakaMap,
  'osaka-platform': osakaPlatform,
  yellow: yellowShot,
  spread,
  'miyake-dies': miyakeDies,
  falls,
  ridge,
  coverage,
  world: worldShot,
  monument: monumentShot,
  return: returnShot,
  'return-ridge': returnRidge,
  'return-message': returnMessage,
  'doors-open': doorsOpen,
})
export const shots = Object.fromEntries(Object.entries(list).map(([k, f]) => [k, wrap(f)]))
