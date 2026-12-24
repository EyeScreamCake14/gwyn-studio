// Story 2 · group y1938: viaduct-cross, third-floor, building, platform-years, west-building, platform-last.
// 1938 Shibuya from src/ginza.js (build1938), the Tamaden Building, cars and the old platform from src/stock.js.
// Every timed event is tied to a word onset through wf(word, shot); nothing here prints a computed number.
import { sightline } from './continuity.js'
import { T, F, PI, scene, cam, camera, screen, clamp, s, sin, cos, fx, I } from './world.js'
import { realWorld, steadyShadows } from './photoreal.js'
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
  // The tag leaves with its anchor: it fades over the last 10 px before the anchor reaches a frame edge.
  alpha *= q.z > 1 ? 0 : lim(Math.min(q.x, 540 - q.x) / 10, 0, 1) * lim(Math.min(q.y - 60, 900 - q.y) / 40, 0, 1)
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
// Two set-ups, with a hard cut on "and" as the car goes into the Toyoko store's arch (no swing past the store).
// 1. Low on Meiji-dori's west pavement south of the steel spans, far enough back that the car's body stays clear of
//    the top of the frame: the car rumbles over right to left and the onlooker ducks; the camera then pans left with
//    it and eases back along the pavement, under the tram wires and north of the next trolley pole, with the street
//    and its tram in frame, until the car's front is inside the store's arch.
// 2. From the south-east at deck-roof height over the roofs south of the store: the covered deck carries the car
//    (right to left and away, the same run third-floor picks up) over the Yamanote tracks, and a period train runs out
//    from under the deck on "Yamanote"; a slow pan left with the car brings in the Tamaden's east face.
// Every coordinate is a monotone cubic through its set-up's keys, so speed and turn rate never jump inside a set-up.
// Camera keys: [frame, position, bearing (degrees west of north), pitch (degrees), fov].
const VC_KEYS = [
  [950, [-4.9, 18.1, 19.0], -5, 6.5, 62],
  [968, [-4.7, 18.15, 19.8], 0, 6.5, 62],
  // (low until he has left frame right, then up to see the car over the corner houses; the span wire is 4 m south)
  [982, [-4.3, 18.9, 22.0], 13, 5, 62.5],
  [1000, [-3.6, 22.4, 26.0], 27, 2, 63],
]
// (set-up 2, keyed on "and")
const VC_KEYS2 = [
  [1000, [-58, 37, 78], 46, -12.5, 36],
  [1036, [-59.5, 37, 77.5], 54, -12.3, 35],
]
// The car's run along the covered deck into the Tamaden's 3rd floor, shared by viaduct-cross (set-up 2) and
// third-floor so it is one run across the dissolve: 0.55 m per frame, even braking over the last 20 frames to a stand
// on "floor." with its front 3 m inside the east face (car centre 5 m east of it, set chainage 332.6).
const deckRun = (f) => 337.6 + 3 - 8 - brakeRun(f, W('floor', 'third-floor') - 1, 0.55, 20)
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
  // The stock Tamaden, as in third-floor, so set-up 2 and the dissolve show the same building.
  const { set } = set1938({ lights: 0.7 })
  const car = K.car100(scene, { light: 1 })
  const tram = K.tram(scene)
  const jgr = K.periodTrain(scene, 4)
  const fig = guide()
  const feet = planted(fig)
  const wCar = W('carries', shot),
    wMeiji = W('Meiji-dori', shot),
    wAnd = W('and', shot),
    wYam = W('Yamanote', shot)
  // He stands on the west pavement about 6 m in front of the camera, 12 m south of the spans.
  const gx = -3.0,
    gz = 12.9,
    P = [gx, groundAt(gx, gz), gz]
  // The keys were set on this take ("carries" 965, "and" 1000); shift them with the words if the take changes.
  const path = bearingPath(VC_KEYS.map(([f, ...r]) => [f + (wCar - 965), ...r]))
  const path2 = bearingPath(VC_KEYS2.map(([f, ...r]) => [f + (wAnd - 1000), ...r]))
  // Tram: eastbound on the station-north street, it turns south into Meiji-dori from behind the corner houses on
  // "Meiji-dori" and runs down under the spans toward the camera (east track, keeping left).
  const tramLine = tramTurn()
  const dT = tramLine.mid
  // The street label sits on the road just under the spans' north edge, west lane, where it stays in frame through
  // the pan and under the tram turning in behind it.
  const lp = [-9, groundAt(-9, -6) + 0.2, -6]
  return (u, d, sc, f) => {
    const guards = []
    // the cut: set-up 2 from "and"
    const two = F >= wAnd
    if (!two) {
      // Car: about 18 m/s; it is over the street, booming over the onlooker, on "carries", and its front is in the
      // store's arch a little before the cut.
      placeOnTrack(car, 200 + 0.6 * (F - wCar), 0, 1)
    } else placeOnTrack(car, deckRun(F), 0, 1)
    car.visible = true
    tram.visible = !two
    const tr = along(tramLine.pts, dT + 0.28 * (F - wMeiji + 2))
    tram.position.set(...tr.p)
    tram.rotation.set(0, tr.yaw, 0)
    // Period train: southbound on the Yamanote, its front clearing the deck's south fascia (z 38) on "Yamanote".
    const zF = 29.9 + 0.33 * (F - wYam)
    jgr.position.set(...jrTrack(zF - 25.5, 0))
    jgr.rotation.set(0, -PI / 2, 0)
    const v = two ? path2(F) : path(F)
    camera(v.pos, v.at, v.fov)
    if (!two) {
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
      // until he leaves frame right as the camera pans after the car
      if (face.z < 1 && face.x < 490) guards.push(faceGuard(P, [set.viaduct], 22))
      const cp = car.position.toArray()
      cp[1] += 1.8
      const cq = proj(...cp)
      // (it passes behind the corner houses' roofs for a few frames on its way to the arch; the street and its tram
      // carry those frames)
      const cg = cq.x > 50 && cq.x < 490 && cq.y > 40 && sightline(cam, 'car', cp, 30, [set.town])
      if (cg && !cg.occludedBy) guards.push(cg)
      // "today's Meiji-dori" from the end of the dissolve to the cut, on the street under the spans (just below the
      // road line, so the tram turning in behind it stays clear).
      label("today's Meiji-dori", lp, { alpha: ease(wCar - 8, 3), dy: -8, size: 28 })
      // the tram, while it turns in
      const tq = tram.localToWorld(new T.Vector3(0, 2.2, 0)).toArray(),
        tp = proj(...tq)
      if (F >= wMeiji - 2 && tp.z < 1 && tp.y < 590 && tp.x > 34 && tp.x < 494) guards.push(sightline(cam, 'tram', tq, 22, [set.viaduct, set.town]))
    } else {
      // The car's upper body over the parapet, between the platform roof's columns.
      const cp = car.localToWorld(new T.Vector3(0, 3.0, 0)).toArray(),
        cq = proj(...cp)
      if (cq.x > 40 && cq.x < 500) guards.push(sightline(cam, 'car', cp, 26, [set.store, set.town]))
      // "Yamanote Line" over the tracks just south of the deck, above the train's roof, from the cut through the
      // dissolve into third-floor.
      const jq = jrTrack(40, 0)
      label('Yamanote Line', [jq[0], 25.2, jq[2]], { alpha: ease(wAnd, 3), dy: -18, size: 28 })
      // the train's roof once its front is out from under the deck
      const rq = jrTrack(zF + 6, 0)
      rq[1] = 23.6
      if (F >= wYam + 2 && proj(...rq).x > 40) guards.push(sightline(cam, 'jr', rq, 22, [set.town]))
    }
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
  // Seen from the east along the deck's south edge, just outside the parapet under the roof's eave, a little above
  // platform height: the Tamaden's east face ahead with its wide 3rd-floor opening under the 4th-floor shell (the
  // rails run on west into the dark hall), the covered deck on the right, the street 12 m below at the face's south
  // corner (where the arrow stands). He stands near the camera end of the south platform, by the parapet, close
  // enough that his 1-2-3 count reads; the car runs on ahead of him (right to left, away) and stops in the opening.
  const P = TL(40.6, K.PLATFORM_Y - STREET, 8.0)
  return (u, d, sc, f) => {
    const guards = []
    // the same run as viaduct-cross's second set-up
    placeOnTrack(car, deckRun(F), 0, 1)
    // a slight push along the parapet line, panning a touch left so he drifts toward frame right for the cut to building
    const v = keyed(
      [
        [1037, TL(47.6, 14.2, 9.9), TL(-4, 3.8, 0), 61, 'lin'],
        [1093, TL(47.0, 14.15, 9.85), TL(-4, 3.9, 2.5), 59],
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
      tx = lim(Math.max(a0.x, a1.x) + 100, 150, 400),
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
  // The sun's cascades fitted to the shot's widest view (fov 68 at the opening) instead of each frame's: the
  // opening hold's slow zoom resized the shadow texels every frame and the shadow edge on the near block's
  // lower window flickered.
  steadyShadows(scene, 68)
  const U = tam.userData
  // (the trolley pole trails at 11 degrees, its tip just under the 1F ceiling: at the stock 30 degrees it rose to
  // 5.8 m, through the 2F floor, and once the tram parks west of the stock stop its end stood up out of that floor
  // in the 3F view)
  const tram = K.tram(tam, { poleAngle: 11 })
  const tg = K.tamagawa(tam)
  const car = K.car100(tam, { light: 1 })
  // The 2F terminal fittings (tracks, buffers, island platform, canopy) date from 1939: hidden until their tag.
  const f2 = U.floors.f2,
    keep2 = [f2.floor, f2.wall, K.paint('#f3eee3', 0.85)],
    fit2 = f2.group.children.filter((o) => !(o.isMesh && keep2.includes(o.material)) && !o.isLight)
  // 1F: the bay's layout is not recorded. The tram runs on past the stock buffer (x -14) and parks with its front
  // 7.5 m further west, so in the 3F view its west end shows over the sloping end of his roof's parapet between
  // the tree and him, and in the 2F view its windows show over the parapet left of his raised hand (at the stock
  // stop it stood behind him, a strip of windows). The buffer moves with it and the rails run on to it.
  const t1 = U.tram1F,
    park = t1.stop - 7.5,
    f1 = U.floors.f1.group
  for (const o of f1.children)
    if (o.isGroup && Math.abs(o.position.x - t1.stop) < 0.01 && Math.abs(o.position.z - t1.z) < 0.01) o.position.x = park
  K.track(f1, park - 0.4, t1.stop - 0.4, t1.z, t1.y, { embed: true })
  const t1z = t1.z + 1.1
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
  // the frame: the 2F Tamagawa terminal on the left, 3F with its car above. For 1F it drops west past the end of
  // his roof (from up there his parapet and the 2F slab leave only a strip of the tram), then climbs back for 2F
  // and 3F; he holds his place.
  const gx = -16.5,
    gz = 32,
    gy = roofAt(set, gx, gz),
    P = TL(gx, gy, gz)
  const KEYS = [
    // [frame, camera (Tamaden local; y above his roof), aim (Tamaden local), fov, ease]
    [1094, [-21.0, 3.0, 41.0], [-14.0, 5.5, 12], 68, 'lin'],
    [1118, [-20.987, 2.996, 40.987], [-14.0, 5.544, 12], 67.82],
    // 1F: down and west over the yard (8 m up, clear of the roofs below) until the line of sight passes west of
    // his roof's parapet and under the 2F slab: the whole tram bay reads, he stands at the right on his roof
    [1146, [-32.5, 1.8, 42.0], [0.6, 4.4, 8], 64.4, 'lin'],
    [1164, [-32.25, 1.82, 41.88], [0.43, 4.44, 8], 64.05],
    // 2F: back east over the yard while panning west onto the Tamagawa terminal (he holds his place)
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
    // the climb back to 2F arcs a metre higher in the middle, so his face and the tram stay clear of the end of
    // his roof's parapet as the camera crosses it
    const arc = (F - 1164) / 30
    if (arc > 0 && arc < 1) v.pos = [v.pos[0], v.pos[1] + Math.sin(PI * ss5(arc)), v.pos[2]]
    camera(v.pos, v.at, v.fov)
    // The south wall slides off west with a scrape during "building,".
    U.setCutaway(ss5((F - 1096) / 15))
    for (const k of ['f1', 'f2', 'f3', 'f4']) U.floors[k].light(0.85 * ease(1098, 12))
    // 1F tram: its front comes in through the east bay on "trams" (outside, the east wall hides it), runs through
    // the 1F view at 0.45 m a frame, then brakes gently over 30 frames to the moved buffer (front at park), a
    // stand about 1215 behind the parapet.
    const xT = park + 5.7 + brakeRun(F, wTrams + 48 + (t1.stop - park) / 0.45, 0.45, 30)
    tram.visible = xT < 8
    sit(tram, xT, t1.y, t1.z, -1)
    // 2F Tamagawa car (south track): in from the west on "another line", to the buffer by "floor".
    const t2 = U.tracks2F[1]
    // (front just inside the left edge on "another", braking to the buffer by "floor,")
    const xG = t2.stop - 6 - brakeRun(F, wSecond + 15, 0.6, 24)
    tg.visible = F >= wAnother - 1
    fade2(ease(wAnother - 2, 5))
    sit(tg, xG, t2.y, t2.z, 1)
    // 3F subway car (south track): in from the east opening on "the subway", stopping on "third."
    const t3 = U.tracks3F[1]
    // (it runs in along the deck from the east, out of frame until its nose crosses the right edge on "subway",
    // then brakes evenly over 31 frames to a stand a little after "third." (the squeal); hidden while the wide
    // 1F view could catch it out on the deck)
    const xC = -8.5 + brakeRun(F, wThirdP + 10, 0.5, 31)
    car.visible = F >= wSubway - 12
    sit(car, xC, t3.y, t3.z, -1)
    corner('Reconstruction')
    // Floor tags, each with its line.
    const tagF = (txt, k, a) => {
      if (a <= 0) return
      // a column of floor labels at the left edge, each at its floor's height on the cut face
      const q = proj(...TL(-27, (U.floors[k].y + U.floors[k].top) / 2, 12.2))
      let x = 38,
        y = lim(q.y, 150, 580)
      if (k === 'f1') {
        // in the low 1F view it stands on the 1F floor edge just below the tram's front, clear of the tram and of
        // his hand; as the camera climbs back for 2F it moves onto the tram's west end at its stand, centred 0.4 m
        // short of it (over the empty bay between the tree and the tram, below the slab's edge; the tram's nose
        // rolls in under its right part by 1212), which keeps the box at least 60 px (delivery size) left of his
        // raised fingertip all through "on the second floor,", and as the camera pans east for 3F it slides 5.6 m
        // along the tram, onto the windows just past the parapet's corner, so the tram's end stays in view between
        // the tree and the corner (never on the tree, below overlay y 584)
        const b = proj(...TL(-11, 0.1, 11.6)),
          j = ss5((F - 1164) / 30),
          d = lerp(-0.4, 5.2, ss5((F - 1220) / 20)),
          a = proj(...TL(park + d, 2.2, t1z))
        x = lerp(lim(b.x, 60, 480), a.x, j)
        y = lerp(lim(b.y - 12, 150, 570), Math.min(a.y + 3, 584), j)
      }
      tag2(txt, x, y, { size: 20, alpha: a })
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
      // 1F: the tram itself, a little behind its front (it rolls in through the bay as he points)
      const T1 = TL(lim(xT - 5.7 + 2.5, -10, -1.5), 2.0, U.tram1F.z),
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
// jumps at a cut. It starts at 1938, reaches 1954 as the West Building finishes growing, and lands on 2019 on
// "December".
function yearsAt(f) {
  const k = [
    [W('Trains', 'platform-years') + 6, 1938],
    [W('in', 'platform-years') + 2, 1941],
    [W('years', 'west-building') - 1, 1954],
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
// Passers-by blurred by the passing years: plain grey and dun figures (no hats, nothing teal or brown, so none of
// them reads as the onlooker) striding along the near platform edge in front of the standing car, each in one gap
// between its doors, a few at a time, after the dissolve and gone before the cut. Platform-local paths:
// [first frame, x from, x to, z, colour]; each lasts GHOST_LIFE frames.
const GHOST_LIFE = 8
const GHOSTS = [
  [1274, 3.5, 2.1, 3.8, '#5f646c'],
  [1277, -0.7, 0.4, 3.75, '#7a7064'],
  [1280, 2.1, 3.5, 3.85, '#56606d'],
  [1283, 0.4, -0.7, 3.8, '#857c70'],
  [1286, 3.5, 2.1, 3.75, '#6b7178'],
  [1289, -0.7, 0.4, 3.85, '#6e665b'],
  [1291, 2.1, 3.5, 3.8, '#7b8088'],
]
// One soft figure at a projected foot point and head top (virtual px), drawn as a short motion trail.
function passerBy(trail, col) {
  fx.push((c) => {
    c.save()
    c.filter = 'blur(1.2px)'
    c.fillStyle = col
    c.strokeStyle = col
    c.lineCap = 'round'
    for (const [ft, hd, a] of trail) {
      const h = ft.y - hd.y,
        at = (k) => [ft.x + (hd.x - ft.x) * k, ft.y - h * k]
      c.globalAlpha = a
      const [hx, hy] = at(0.93),
        [sx, sy] = at(0.8),
        [kx, ky] = at(0.36)
      c.beginPath()
      c.arc(hx, hy, h * 0.065, 0, 2 * PI)
      c.fill()
      // coat: shoulders to the knee, a little wider at the hem
      c.beginPath()
      c.moveTo(sx - h * 0.11, sy)
      c.lineTo(sx + h * 0.11, sy)
      c.lineTo(kx + h * 0.13, ky)
      c.lineTo(kx - h * 0.13, ky)
      c.closePath()
      c.fill()
      c.lineWidth = h * 0.045
      for (const e of [-0.05, 0.05]) {
        c.beginPath()
        c.moveTo(kx + h * e, ky)
        c.lineTo(ft.x + h * e * 1.4, ft.y)
        c.stroke()
      }
    }
    c.restore()
  })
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
    for (const [f0, xa, xb, z, col] of GHOSTS) {
      const t = (F - f0) / GHOST_LIFE
      if (t <= 0 || t >= 1) continue
      // a quick fade at each end; the trail reaches back along the path a fifth of its length
      const a = 0.6 * Math.min(1, (t * GHOST_LIFE) / 2, ((1 - t) * GHOST_LIFE) / 2),
        trail = []
      for (let i = 4; i >= 0; i--) {
        const x = xa + (xb - xa) * Math.max(0, t - i * 0.05)
        trail.push([proj(...PLp(x, 0, z)), proj(...PLp(x, 1.68, z)), a * (1 - i / 5)])
      }
      passerBy(trail, col)
    }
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
  // Every tube fitting and its pool of light on its own switch, by where it hangs (the banks' fill lights and the
  // paving glow still follow the banks): the far bank hangs out of frame left, so the first click takes the
  // farthest fittings in view with it.
  const fittings = []
  // (the tubes and pools hang straight off the platform group; the train is a group of its own)
  plat.children.forEach((o) => {
    if (!o.isMesh || o === tn) return
    const m = o.material
    if (m.isMeshBasicMaterial && m.blending === T.AdditiveBlending) fittings.push({ x: o.position.x, set: (on) => (m.opacity = on ? 0.45 : 0) })
    else if (m.isMeshStandardMaterial && m.emissiveIntensity > 1.5)
      fittings.push({ x: o.position.x, set: (on) => (m.emissiveIntensity = on ? 2.0 : 0, m.color.set(on ? '#ffffff' : '#c9cbc6')) })
  })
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
    // toward us: the far fittings in view (and the far bank's fill) on the first click, the next pair on the
    // second, the ones over the camera on the third, the two banks behind it on the last; the fills of the second
    // and third banks step down with the click before theirs, so no click takes most of the light at once
    const tOff = wToday - 8,
      by = (a) => F < tOff + a
    U.setLights([
      by(0) ? 1 : 0,
      by(0) ? 1 : by(4) ? 0.4 : 0,
      by(4) ? 1 : by(8) ? 0.5 : 0,
      by(12) ? 1 : 0,
      by(12) ? 1 : 0,
    ])
    for (const l of fittings) l.set(by(l.x <= -20 ? 0 : l.x <= -10 ? 4 : l.x <= 10 ? 8 : 12))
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
// West Building and grows storey by storey to its full height over the first 11 frames, while the counter creeps
// up to 1954; tag "from 1954" as it tops out. Then the counter races on over the finished building.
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
    // it grows from the cut to the counter's 1954 (a frame before "years"); a slow creep in from the south-east,
    // the aim rising with the building as it grows
    const g = ss5((F - 1301) / (wYears - 1 - 1301)),
      h = wb.userData.height(g)
    const pos = TL(44 - 3 * k, 21 + 0.12 * h, 74 - 2.5 * k),
      at = TL(-28, 1 + 0.66 * h, 0)
    camera(pos, at, 46 + 0.3 * (h - 19.6))
    const fo = ease(1301, 5)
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
    // (in over the last frames of the growth, full as it tops out with the counter on 1954: a second on screen)
    tag2('from 1954', lim(q.x, 90, 450), lim(q.y - 26, 268, 560), { size: 18, alpha: ease(wYears - 4, 3) })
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
