// Story 2 · group y1938: viaduct-cross, third-floor, building, platform-years, west-building, platform-last.
// 1938 Shibuya from src/ginza.js (build1938), the Tamaden Building, cars and the old platform from src/stock.js.
// Every timed event is tied to a word onset through wf(word, shot); nothing here prints a computed number.
import { sightline } from './continuity.js'
import { T, F, PI, scene, cam, camera, screen, clamp, s, sin, cos, fx, I } from './world.js'
import { realWorld } from './photoreal.js'
import { lerp, COL, wf, pchip, on, ease, snap, corner, card, guide, keyed, mixv, ss5, outC, trapz, HEAD, stance, plant, faceAt, proj, tagAt, tag2, arrow2, flipCounter } from './common.js'
import { build1938, linePoint, placeOnTrack, tramPath, jrTrack, groundAt, S } from './ginza.js'
import * as K from './stock.js'

const W = (word, shot, n) => wf(word, shot, n)
// clamp from world.js is 0..1 only; this one takes bounds.
const lim = (v, a, b) => Math.min(b, Math.max(a, v))
// Position and heading (rotation.y for a local +x forward) at distance d along a polyline of [x, y, z] points.
function along(pts, d) {
  let i = 0
  for (; i < pts.length - 2; i++) {
    const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2])
    if (d <= L) break
    d -= L
  }
  const a = pts[i],
    b = pts[i + 1],
    L = Math.hypot(b[0] - a[0], b[2] - a[2]),
    k = d / L
  return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], yaw: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) }
}
const reverse = (pts) => pts.slice().reverse()
// Ducking under the girders: hands clapped over the hat, shoulders forward.
const DUCK = { left: [-58, -140, -80, -96], right: [58, -140, 80, -96] }
// Feet held at world points (no sliding when the camera or the body moves): stance once, then plant every frame.
function planted(fig) {
  let feet = null
  return (P, dir) => {
    if (!feet) feet = stance(fig, P, dir)
    return plant(fig, P, dir, feet)
  }
}
// A plain projected guard on a world point (no blockers): the subject of a frame with no other guard.
const guardAt = (name, p, r = 30) => {
  const q = proj(...p)
  return { name, x: q.x, y: q.y, z: q.z, r }
}
// The onlooker's face as a tested sightline guard.
const faceGuard = (P, blockers, r = 26) => sightline(cam, 'figure', [P[0], P[1] + HEAD.face, P[2]], r, blockers)

// A world-anchored tag (ink label) kept inside the safe frame: x within the edges, y between 128 and 600.
function label(text, p, { dy = -28, dx = 0, size = 17, alpha = 1, fill = '#ffffff' } = {}) {
  const q = proj(...p)
  // The tag leaves with its anchor: it fades over the last 40 px before the anchor reaches a frame edge.
  alpha *= q.z > 1 ? 0 : lim(Math.min(q.x, 540 - q.x) / 40, 0, 1) * lim(Math.min(q.y - 60, 900 - q.y) / 40, 0, 1)
  if (alpha <= 0) return null
  const w = Math.min(330, text.length * size * 0.56 + 22),
    x = lim(q.x + dx, 24 + w / 2, 516 - w / 2),
    y = lim(q.y + dy, 140, 588)
  fx.push(() => {
    I.fade(alpha)
    I.label(text, x, y, w, size, fill, 5, COL.ink)
    I.end()
  })
  return { x, y }
}

// ---------------------------------------------------------------- viaduct-cross
// Low on Meiji-dori under the steel spans: the car rumbles over right to left and the onlooker ducks. The camera
// pans left with the car, then dollies back south along the street and rises, so the street, its tram and the
// spans read together; it leads the car past the Toyoko store (the car enters its arch) and lands on the
// Yamanote tracks, where a period train runs out from under the station deck. One continuous move: every
// coordinate is a monotone cubic through the keys, so speed and turn rate never jump.
// Camera keys: [frame, position, bearing (degrees west of north), pitch (degrees), fov].
const VC_KEYS = [
  [950, [-5.45, 17.87, 13.8], -5, 8, 60],
  [968, [-5.3, 18.1, 14.6], 0, 8, 59],
  [977, [-3.4, 19.8, 21.5], 8, 0, 57],
  [988, [1.5, 26.5, 35], 18, -11, 54],
  [996, [5.2, 33.5, 44], 32, -15, 52],
  [1003, [2, 37.5, 51.5], 51, -13.5, 50],
  [1009, [-5.5, 39.5, 59.5], 65.5, -11, 47.5],
  [1019, [-15, 40.3, 66.5], 70.5, -9.3, 41],
  [1036, [-20, 40.7, 70], 72, -8.8, 36.5],
]
// A camera path through bearing keys: each coordinate, the bearing, pitch and fov on its own monotone cubic.
function bearingPath(keys) {
  const pc = (sel) => (f) => pchip(keys.map((k) => [k[0], sel(k)]), f, 0, 0)
  const X = pc((k) => k[1][0]),
    Y = pc((k) => k[1][1]),
    Z = pc((k) => k[1][2]),
    B = pc((k) => k[2]),
    Pt = pc((k) => k[3]),
    Fv = pc((k) => k[4])
  return (f) => {
    const pos = [X(f), Y(f), Z(f)],
      b = (B(f) * PI) / 180,
      p = (Pt(f) * PI) / 180
    return { pos, at: [pos[0] - Math.sin(b) * Math.cos(p) * 40, pos[1] + Math.sin(p) * 40, pos[2] - Math.cos(b) * Math.cos(p) * 40], fov: Fv(f) }
  }
}
// The station-north street's eastbound track, a curve at the junction, then Meiji-dori's southbound track.
const plen = (pts) => pts.slice(1).reduce((L, p, i) => L + Math.hypot(p[0] - pts[i][0], p[2] - pts[i][2]), 0)
function tramTurn() {
  const sn = tramPath('station-north', 1).slice().reverse(),
    md = tramPath('meiji', 0)
  // the junction vertex of Meiji-dori's track (its fifth point, at the station-north corner) and its distance
  const dJ = plen(md.slice(0, 5)),
    Ls = plen(sn),
    A = along(sn, Ls - 9).p,
    B = along(md, dJ + 9).p,
    C = [sn[sn.length - 1][0] * 0.5 + md[4][0] * 0.5, (A[1] + B[1]) / 2, sn[sn.length - 1][2] * 0.5 + md[4][2] * 0.5],
    head = [],
    curve = [],
    tail = []
  // the eastbound track up to A, then the curve, then Meiji-dori from B on
  let acc = 0
  for (let i = 0; i < sn.length - 1; i++) {
    head.push(sn[i])
    acc += Math.hypot(sn[i + 1][0] - sn[i][0], sn[i + 1][2] - sn[i][2])
    if (acc >= Ls - 9) break
  }
  head.push(A)
  for (let k = 1; k < 12; k++) {
    const t = k / 12,
      w = [(1 - t) ** 2, 2 * t * (1 - t), t * t]
    curve.push([0, 1, 2].map((i) => w[0] * A[i] + w[1] * C[i] + w[2] * B[i]))
  }
  tail.push(B)
  let dd = 0
  for (let i = 0; i < md.length - 1; i++) {
    dd += Math.hypot(md[i + 1][0] - md[i][0], md[i + 1][2] - md[i][2])
    if (dd > dJ + 9) tail.push(md[i + 1])
  }
  const pts = [...head, ...curve, ...tail]
  return { pts, mid: plen([...head, ...curve.slice(0, 6)]) }
}
function viaductCross() {
  const shot = 'viaduct-cross'
  realWorld()
  const set = build1938(scene)
  const car = K.car100(scene, { light: 1 })
  const tram = K.tram(scene)
  const jgr = K.periodTrain(scene, 4)
  const fig = guide()
  const feet = planted(fig)
  const wCar = W('carries', shot),
    wMeiji = W('Meiji-dori', shot),
    wYam = W('Yamanote', shot)
  const gx = -4,
    gz = 8,
    P = [gx, groundAt(gx, gz), gz]
  // The keys were set on this take ("carries" 965); shift them with the word if the take changes.
  const path = bearingPath(VC_KEYS.map(([f, ...r]) => [f + (wCar - 965), ...r]))
  // Tram: eastbound on the station-north street, it turns south into Meiji-dori from behind the corner houses on
  // "Meiji-dori" and runs down under the spans toward the camera (east track, keeping left).
  const tramLine = tramTurn()
  const dT = tramLine.mid
  return (u, d, sc, f) => {
    const guards = []
    // Car: about 18 m/s; its front booms over the onlooker on "carries" and enters the store's arch near "and".
    const sC = 196 + 0.6 * (F - wCar)
    placeOnTrack(car, sC, 0, 1)
    car.visible = sC < 236
    const tr = along(tramLine.pts, dT + 0.28 * (F - wMeiji + 2))
    tram.position.set(...tr.p)
    tram.rotation.set(0, tr.yaw, 0)
    // Period train: southbound on the Yamanote, its front running out from under the deck on "Yamanote".
    const zF = 37 + 0.33 * (F - wYam)
    jgr.position.set(...jrTrack(zF - 25.5, 0))
    jgr.rotation.set(0, -PI / 2, 0)
    const v = path(F)
    camera(v.pos, v.at, v.fov)
    // Onlooker: looks up right at the oncoming car, ducks as it booms over on "carries", then turns after it.
    const duck = ease(wCar - 2, 4) * (1 - ease(wCar + 12, 7))
    const dir = F < wCar + 9 ? 1 : -1
    const pose = {
      dir,
      em: faceAt([[wCar - 2, 'shock'], [wCar + 14, 'joy']], 'calm'),
      bend: 22 * duck,
      tilt: -10 * duck,
      ...(duck > 0.3 ? DUCK : {}),
    }
    pose.feet = feet(P, dir)
    fig(P[0], P[1], P[2], pose)
    const face = proj(P[0], P[1] + HEAD.face, P[2])
    // until he walks out of frame right (by the edge his face is a few pixels tall and past the captions)
    if (face.z < 1 && face.x < 490) guards.push(faceGuard(P, [set.viaduct], 22))
    const cp = car.position.toArray()
    cp[1] += 1.8
    const cq = proj(...cp)
    if (car.visible && cq.x > 50 && cq.x < 490) guards.push(sightline(cam, 'car', cp, 30, [set.town]))
    // Labels: on the street under the spans, then on the Yamanote tracks south of the deck.
    // (in on "over", so it reads before the swing west carries the street out of frame)
    label("today's Meiji-dori", [-6, groundAt(-6, -20) + 0.2, -20], { alpha: ease(wMeiji - 7, 4) * (1 - ease(wYam - 14, 6)), dy: -22 })
    label('Yamanote Line', jrTrack(40, 0), { alpha: ease(wYam - 1, 4), dy: -44, dx: 50 })
    const jq = jrTrack(40, 0),
      jp = proj(...jq)
    if (F >= wYam - 3 && jp.x > 40 && jp.x < 500) guards.push(sightline(cam, 'jr', jq, 24, [set.store, set.town]))
    // the tram, while it is on screen
    const tq = tram.localToWorld(new T.Vector3(0, 2.2, 0)).toArray(),
      tp = proj(...tq)
    if (F >= wMeiji - 2 && F <= wMeiji + 5 && tp.z < 1 && tp.y < 590 && tp.x > 30 && tp.x < 510) guards.push(sightline(cam, 'tram', tq, 22, [set.viaduct, set.town]))
    // mid-pan past the store: the aim point is the subject
    if (!guards.length) guards.push(guardAt('pan', v.at, 40))
    return guards
  }
}

// ---------------------------------------------------------------- the 1938 set with the stock Tamaden Building
// Set chainage s (metres from the portal) and side o (metres north of the line) to world [x, y, z].
const L = (s, o, y) => {
  const [x, z] = linePoint(s, o)
  return [x, y, z]
}
const STREET = 15.5
function set1938(opt = {}) {
  realWorld()
  const set = build1938(scene)
  // The stock Tamaden replaces the set's placeholder block and its platforms (same footprint: east face at
  // TAMADEN_S from LINE_B = set chainage 337.6 from the portal).
  set.tamaden.visible = false
  set.tamadenInterior.visible = false
  const tam = K.tamaden(scene, { street: STREET, cutaway: opt.cutaway ?? 0, lights: opt.lights ?? 0.6 })
  K.placeOnLine(tam, K.TAMADEN_S, STREET)
  return { set, tam }
}
// Tamaden local [x, y, z] (x east from the east face, y above the street, z south) to world.
const TL = (x, y, z) => {
  const [wx, wz] = K.linePoint(K.TAMADEN_S + x, z)
  return [wx, STREET + y, wz]
}

// ---------------------------------------------------------------- third-floor
// From the south, just outside the covered deck at platform height: the car rolls along the deck and stops with
// its front inside the Tamaden's 3rd-floor opening on "floor."; the onlooker on the platform counts 1-2-3.
function thirdFloor() {
  const shot = 'third-floor'
  const { set, tam } = set1938({ lights: 0.7 })
  const car = K.car100(scene, { light: 1 })
  const fig = guide()
  const feet = planted(fig)
  const wInto = W('into', shot),
    wThird = W('third', shot),
    wFloor = W('floor', shot),
    wOne = W('One', shot)
  // Seen from the east along the deck's south edge, just outside the parapet a little above platform height: the
  // Tamaden's east face ahead with its wide 3rd-floor opening under the 4th-floor shell (the rails run on west into
  // the dark hall), the covered deck on the right, the street 12 m below at the face's south corner (where the
  // arrow stands). He stands on the south platform between two roof columns; the car rolls past behind him
  // (right to left, away) and stops in the opening.
  const P = TL(35.4, K.PLATFORM_Y - STREET, 7.7)
  // Car: 0.55 m per frame on the deck, even braking over the last 20 frames to a stand on "floor."; front 3 m
  // inside the face (car centre 5 m east of it, set chainage 332.6).
  const sStop = 337.6 + 3 - 8,
    tStop = wFloor - 1,
    v0 = 0.55,
    tB = 20
  const sAt = (f) => sStop - brakeRun(f, tStop, v0, tB)
  return (u, d, sc, f) => {
    const guards = []
    placeOnTrack(car, sAt(F), 0, 1)
    // a slight push along the parapet line
    const v = keyed(
      [
        [1037, TL(46, 14.0, 13.4), TL(-4, 4.3, -2), 58, 'lin'],
        [1093, TL(44.6, 13.95, 13.2), TL(-4, 4.4, -2), 55.5],
      ],
      F,
    )
    camera(v.pos, v.at, v.fov)
    // Count 1-2-3 on "the third floor" (a tick each), a double nod after the stop, the hand down after "One".
    const wThe = W('the', shot)
    const lift = ease(wThe - 6, 5) * (1 - ease(wOne - 3, 8))
    const n = F < wThird - 1 ? 1 : F < wFloor - 2 ? 2 : 3
    const nod = F > wFloor + 2 && F < wFloor + 14 ? sin(((F - wFloor - 2) / 12) * 2 * PI) : 0
    const dir = -1
    const pose = {
      dir,
      pose: 'count',
      count: n,
      countHand: 'left',
      lift: 0.05 + 0.95 * lift,
      em: faceAt([[wThird - 1, 'joy']], 'calm'),
      tilt: 7 * Math.max(0, nod),
    }
    pose.feet = feet(P, dir)
    fig(P[0], P[1], P[2], pose)
    guards.push(faceGuard(P, [set.deck], 22))
    const fr = car.localToWorld(new T.Vector3(7.2, 1.9, 0)).toArray()
    const fq = proj(...fr)
    if (fq.x > 30 && fq.x < 510) guards.push(sightline(cam, 'car', fr, 24, []))
    // Arrow on the east face's south corner, just south of the deck: street to platform level. It draws while the
    // car rolls in; the two-line tag beside it reads from just before "into" to the cut (over 1.5 s).
    const a0 = proj(...TL(0.3, 0.4, 11.4)),
      a1 = proj(...TL(0.3, K.PLATFORM_Y - STREET, 11.4))
    arrow2(a0, a1, ease(wInto - 8, 8), 1, true)
    const tA = ease(wInto - 5, 4),
      tx = lim(Math.max(a0.x, a1.x) + 118, 150, 400),
      ty = lim((a0.y + a1.y) / 2, 200, 540)
    tag2('platform about 12 m', tx, ty - 11, { alpha: tA, size: 17 })
    tag2('above the street', tx, ty + 11, { alpha: tA, size: 17 })
    return guards
  }
}

// ---------------------------------------------------------------- building
// The Tamaden Building with its south wall slid away: from the flat roof of a two-storey block across the yard,
// the onlooker in front of the camera. The view tilts up floor by floor with the lines: the city tram slides into
// 1F, a Tamagawa car (tagged "from 1939") rolls into 2F, the cream-and-green car rolls into 3F.
// Height of the town's roofs (or the ground) under a Tamaden-local point.
function roofAt(set, x, z) {
  const w = TL(x, 0, z),
    rc = new T.Raycaster(new T.Vector3(w[0], 150, w[2]), new T.Vector3(0, -1, 0))
  scene.updateMatrixWorld(true)
  const h = rc.intersectObjects([set.town, set.terrain], true)[0]
  return h ? h.point.y - STREET : 0
}
// A car standing in the Tamaden's local frame (parented to it): centre x, heading +1 east / -1 west.
function sit(obj, x, y, z, head) {
  obj.position.set(x, y, z)
  obj.rotation.set(0, head > 0 ? 0 : PI, 0)
}
// Distance covered by a stop: constant speed v, then even braking over the last tB frames to a stand at tStop.
function brakeRun(f, tStop, v, tB) {
  const t = f - tStop
  if (t >= 0) return 0
  if (t >= -tB) return (v / (2 * tB)) * t * t
  return (v * tB) / 2 - v * (t + tB)
}
function buildingShot() {
  const shot = 'building'
  const { set, tam } = set1938({ cutaway: 0, lights: 0 })
  const U = tam.userData
  const tram = K.tram(tam)
  const tg = K.tamagawa(tam)
  const car = K.car100(tam, { light: 1 })
  // The 2F terminal fittings (tracks, buffers, island platform, canopy) date from 1939: hidden until their tag.
  const f2 = U.floors.f2,
    keep2 = [f2.floor, f2.wall, K.paint('#f3eee3', 0.85)],
    fit2 = f2.group.children.filter((o) => !(o.isMesh && keep2.includes(o.material)) && !o.isLight)
  const fig = guide()
  const feet = planted(fig)
  const wThree = W('three', shot),
    wTrams = W('trams', shot),
    wAnother = W('another', shot),
    wSecond = W('second', shot),
    wSubway = W('subway', shot),
    wThirdP = W('third', shot)
  // The onlooker near the north edge of the flat roof of a two-storey block across the yard, at the right; the
  // camera floats at his eye level just off the roof's west side, 10 m behind him, so the cut-open building fills
  // the frame: the 1F tram over the roof edge, the 2F Tamagawa terminal on the left, 3F with its car above. It
  // tilts up a floor with each line, sinking a little so he holds his place, and pushes in slightly.
  const gx = -16.5,
    gz = 32,
    gy = roofAt(set, gx, gz),
    P = TL(gx, gy, gz)
  const KEYS = [
    // [frame, camera (Tamaden local; y above his roof), aim (Tamaden local), fov, ease]
    [1094, [-21.0, 3.0, 41.0], [-14.0, 5.5, 12], 68, 'lin'],
    [1148, [-20.97, 2.99, 40.97], [-14.0, 5.6, 12], 67.6],
    [1176, [-20.93, 2.98, 40.95], [-14.0, 5.7, 12], 67.3],
    // 2F: an arc east over the roof while panning west onto the Tamagawa terminal (he holds his place)
    [1194, [-17.0, 2.85, 41.5], [-21.5, 6.6, 12], 66.6],
    [1220, [-16.9, 2.83, 41.45], [-21.4, 6.7, 12], 66.3],
    // 3F: back west, panning east onto the subway car
    [1240, [-20.3, 2.6, 40.55], [-15.8, 7.6, 12], 65.6],
    [1262, [-20.27, 2.59, 40.5], [-15.75, 7.7, 12], 65.3],
  ].map(([f, c, t, fov, e]) => [f, TL(c[0], gy + c[1], c[2]), TL(...t), fov, e])
  // The 2F terminal fittings fade in with their tag (their materials are cloned so only they fade).
  for (const o of fit2) if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone()
  const fade2 = (a) => {
    for (const o of fit2) {
      o.visible = a > 0
      if (!o.isMesh) continue
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.transparent = a < 1
        m.opacity = a
        m.depthWrite = a >= 1
      }
    }
  }
  return (u, d, sc, f) => {
    const guards = []
    const v = keyed(KEYS, F)
    camera(v.pos, v.at, v.fov)
    // The south wall slides off west with a scrape during "building,".
    U.setCutaway(ss5((F - 1096) / 15))
    for (const k of ['f1', 'f2', 'f3', 'f4']) U.floors[k].light(0.85 * ease(1098, 12))
    // 1F tram: in through the east bay (hidden behind the red-roofed house across the yard), its front sliding out
    // from behind that roof on "trams", braking to the buffer (front at x -14) by "line".
    const xT = U.tram1F.stop + 5.7 + brakeRun(F, wTrams + 37, 0.5, 28)
    tram.visible = xT < 8
    sit(tram, xT, U.tram1F.y, U.tram1F.z, -1)
    // 2F Tamagawa car (south track): in from the west on "another line", to the buffer by "floor".
    const t2 = U.tracks2F[1]
    // (front just inside the left edge on "another", braking to the buffer by "floor,")
    const xG = t2.stop - 6 - brakeRun(F, wSecond + 15, 0.6, 24)
    tg.visible = F >= wAnother - 1
    fade2(ease(wAnother - 2, 5))
    sit(tg, xG, t2.y, t2.z, 1)
    // 3F subway car (south track): in from the east opening on "the subway", stopping on "third."
    const t3 = U.tracks3F[1]
    // (it runs in along the deck from the east, out of frame until its front clears the face at about "the")
    // front through the opening on "the" / "subway", a stand a little after "third."
    const xC = -8.5 + brakeRun(F, wThirdP + 10, 0.8, 22)
    sit(car, xC, t3.y, t3.z, -1)
    corner('Reconstruction')
    // Floor tags, each with its line.
    const tagF = (txt, k, a) => {
      if (a <= 0) return
      // a column of floor labels at the left edge, each at its floor's height on the cut face
      const q = proj(...TL(-27, (U.floors[k].y + U.floors[k].top) / 2, 12.2))
      tag2(txt, 38, lim(q.y, 150, 580), { size: 20, alpha: a })
    }
    tagF('1F', 'f1', ease(wTrams - 1, 6))
    tagF('2F', 'f2', ease(wAnother - 2, 4))
    tagF('3F', 'f3', ease(wSubway - 1, 6))
    const tgA = ease(wAnother - 2, 4)
    if (tgA > 0) {
      const q = proj(...TL(-19, t2.y + 4.2, t2.z))
      tag2('Tamagawa Line \u00b7 from 1939', lim(q.x, 230, 390), lim(q.y - 6, 150, 580), { size: 16, alpha: tgA })
    }
    // The onlooker: an open-hand sweep over the floors on "three railways", then the finger climbs 1F, 2F, 3F.
    const dir = -1
    const pose = { dir, em: faceAt([[wThree - 2, 'joy'], [wSubway - 1, 'smug']], 'calm') }
    if (F >= 1150 && F < 1260) {
      const T1 = TL(-10, 2.0, U.tram1F.z),
        T2 = TL(t2.stop - 1.0, t2.y + 1.8, t2.z),
        T3 = TL(-14, t3.y + 1.8, t3.z)
      const k2 = ss5((F - (wAnother - 1)) / 10),
        k3 = ss5((F - (wSubway - 2)) / 10)
      const tgt = sightline(cam, 'floor', mixv(mixv(T1, T2, k2), T3, k3), 34, [set.town])
      tgt.visible = !tgt.occludedBy
      guards.push(tgt)
      Object.assign(pose, { pose: 'point', pointAt: tgt, lift: 1, open: 1 })
    } else {
      // Arms in actor units [wristX, wristY, elbowX, elbowY]: low toward 1F, up past 3F, back to 1F.
      const REST = [26, 40, 30, -6],
        LOW = [102, -84, 58, -60],
        HIGH = [66, -166, 62, -104]
      const raise = ss5((F - (wThree - 6)) / 8),
        up = ss5((F - wThree) / 12),
        down = ss5((F - (wThree + 22)) / 14)
      pose.right = F < wThree ? mixv(REST, LOW, raise) : mixv(mixv(LOW, HIGH, up), LOW, down)
      if (F >= 1260) pose.right = [70, -150, 62, -96]
    }
    pose.feet = feet(P, dir)
    fig(P[0], P[1], P[2], pose)
    guards.push(faceGuard(P, [set.town], 24))
    return guards
  }
}

// ---------------------------------------------------------------- the years counter
// One flip counter over platform-years, west-building and platform-last: one value per global frame, so it never
// jumps at a cut. It starts at 1938, passes 1954 as the West Building grows, and lands on 2019 on "December".
function yearsAt(f) {
  const k = [
    [W('Trains', 'platform-years') + 6, 1938],
    [W('in', 'platform-years') + 2, 1941],
    [W('years', 'west-building') - 4, 1954],
    [W('years', 'west-building') + 13, 1988],
    [W('until', 'west-building') - 2, 2014],
    [W('December', 'platform-last') - 1, 2019],
  ]
  return { year: Math.min(2019, pchip(k, f, 0, 0)), land: k[k.length - 1][0] }
}
function yearsCounter() {
  const { year, land } = yearsAt(F)
  // a short drop and settle as it lands (the clunk)
  const t = F - land,
    pop = t >= 0 && t < 8 ? 1 + 0.07 * Math.sin((t / 8) * PI) : 1
  flipCounter(year, 270, 196, ease(1263, 6), 0.92 * pop)
}

// ---------------------------------------------------------------- platform-years / platform-last
// The old 3rd-floor station (stock.oldPlatform), seen from the south platform looking north-east across the near
// track, the same set-up in both shots so the years pass on one spot. Platform-local (x east, y up from the
// platform surface, z south) to world:
const PLp = (x, y, z) => {
  const [wx, wz] = K.linePoint(K.OLD_S + x, z)
  return [wx, K.PLATFORM_Y + y, wz]
}
function platform(opt) {
  realWorld()
  const plat = K.oldPlatform(scene, opt)
  K.placeOnLine(plat, K.OLD_S, K.PLATFORM_Y)
  return plat
}
function platformYears() {
  const shot = 'platform-years'
  const plat = platform({ lights: 1, clock: [10, 40] })
  const U = plat.userData
  const car = K.car100(plat, { light: 1 })
  const tr = U.tracks[0] // north (far) track: the near platform and track lead the eye in
  const wIn = W('in', shot)
  return (u, d, sc, f) => {
    // from the back of the south platform looking west-north-west down the station; a slow drift west
    const k = (F - 1263) / (1300 - 1263)
    // (aimed a little down: the globe lamps stay above the counter's row and the car clear of the captions)
    camera(PLp(10.0 - 0.8 * k, 1.62, 8.6), PLp(-5.6 - 0.8 * k, -0.35, -4.4), 60)
    // the car rolls in from the east on the far track and stops on "in"
    const x = -6 + brakeRun(F, wIn - 1, 0.7, 22)
    sit(car, x, tr.y, tr.z, -1)
    corner('Reconstruction')
    yearsCounter()
    const fr = car.localToWorld(new T.Vector3(2, 2.0, 0)).toArray()
    return proj(...fr).x < 500 ? [sightline(cam, 'car', fr, 30, [])] : [guardAt('station', PLp(-10, 2.0, -6))]
  }
}
function platformLast() {
  const shot = 'platform-last'
  const plat = platform({ lights: 1, lamps: 'tube', clock: [0, 26] })
  const U = plat.userData
  const tr = U.tracks[0]
  const tn = K.train(plat, 'car1000', 6, { light: 1 })
  const fig = guide()
  const feet = planted(fig)
  const wDec = W('December', shot),
    wToday = W("Today's", shot)
  const P = PLp(5.2, 0, 5.7)
  // the last train is already pulling out east on the far track: its tail slides right toward us and away
  const tailX0 = -8.5,
    v0 = 0.3,
    acc = 0.005
  return (u, d, sc, f) => {
    const guards = []
    const k = (F - 1341) / (1409 - 1341)
    camera(PLp(10.0 - 0.5 * k, 1.62, 8.6), PLp(-5.6 - 0.5 * k, -0.35, -4.4), 60)
    const t = Math.max(0, F - 1341)
    const tail = tailX0 + v0 * t + 0.5 * acc * t * t
    tn.position.set(tail + tn.userData.length / 2, tr.y, tr.z)
    tn.visible = tail < 40
    // the lights go off bank by bank once the train has gone, one click every four frames, from the far (west) end
    // toward us; the two banks over and behind the camera go together on the last click, so every click shows
    const tOff = wToday - 8
    U.setLights([0, 1, 2, 3, 4].map((i) => (F < tOff + 4 * Math.min(i, 3) ? 1 : 0)))
    corner('Reconstruction')
    yearsCounter()
    card('27 December 2019 \u00b7 last day of service', null, ease(wDec - 1, 3) * (1 - ease(1401, 6)), 286)
    // the onlooker on the near platform waves the last train off
    const dir = -1
    const wave = ease(1351, 6) * (1 - ease(1390, 8)),
      sw = Math.sin(((F - 1351) / 9) * 2 * PI)
    const pose = { dir, em: faceAt([[1349, 'joy'], [wToday - 6, 'calm']], 'calm') }
    if (wave > 0.01) pose.right = mixv([26, 40, 30, -6], [78 + 16 * sw, -150, 70, -92], wave)
    pose.feet = feet(P, dir)
    fig(P[0], P[1], P[2], pose)
    guards.push(faceGuard(P, [], 24))
    return guards
  }
}
// ---------------------------------------------------------------- west-building
// Exterior insert over the roofs from the south-east: the 4-storey block dissolves into the refaced base of the
// West Building and grows storey by storey to its full height; tag "from 1954". The counter rolls on.
function westBuildingShot() {
  const shot = 'west-building'
  const { set, tam } = set1938({ lights: 0 })
  const wb = K.westBuilding(scene, { street: STREET, grow: 0 })
  K.placeOnLine(wb, K.TAMADEN_S, STREET)
  // the Tamaden shell sits a hair outside the new base and fades out over it (its own materials)
  tam.scale.setScalar(1.004)
  const fades = []
  tam.traverse((o) => {
    if (!o.isMesh) return
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone()
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) fades.push([m, m.opacity, m.transparent])
  })
  const wYears = W('years', shot)
  return (u, d, sc, f) => {
    const k = (F - 1301) / 39
    // a slow creep in from the south-east; the aim rises with the building as it grows
    const g = ss5((F - (wYears - 4)) / 22),
      h = wb.userData.height(g)
    const pos = TL(44 - 3 * k, 21 + 0.12 * h, 74 - 2.5 * k),
      at = TL(-28, 1 + 0.66 * h, 0)
    camera(pos, at, 46 + 0.3 * (h - 19.6))
    const fo = ease(1302, 8)
    for (const [m, o0, t0] of fades) {
      const tr = fo > 0 || t0
      if (m.transparent !== tr) (m.transparent = tr), (m.needsUpdate = true)
      m.opacity = o0 * (1 - fo)
      m.depthWrite = fo < 0.5
    }
    tam.visible = fo < 0.999
    wb.userData.setGrow(g)
    corner('Reconstruction')
    yearsCounter()
    // the tag rides the roof as it climbs, kept clear of the counter above it
    const q = proj(...TL(-30, h + 1.5, 0))
    // (in as the counter reaches 1954 and the new building starts to rise, not over the old Tamaden)
    tag2('from 1954', lim(q.x, 90, 450), lim(q.y - 26, 268, 560), { size: 18, alpha: ease(1304, 4) })
    return [sightline(cam, 'building', TL(-30, h * 0.8, 12), 30, [set.town])]
  }
}

export const shots = {
  'viaduct-cross': viaductCross,
  'third-floor': thirdFloor,
  building: buildingShot,
  'platform-years': platformYears,
  'west-building': westBuildingShot,
  'platform-last': platformLast,
}
