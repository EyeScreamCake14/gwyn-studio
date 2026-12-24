// The Subway on the Third Floor · group 'now': today's set for station-now, platform-air, moved and valley-end.
// buildNow (src/ginza.js) with the 2020 station (stock.newStation) in its gap over Meiji-dori, one present-day sun,
// and the two track throats the station needs: the set's straight double track runs through the island platform, so
// it is hidden and laid again here, curving out from the old alignment into the station's two tracks at z ±7.4
// (stock notes), on deck strips with their own girders, bents and railings. West of the station only track 2 goes on
// (track 1 ends at the buffer, research.json pictureFacts (e)); it fans back into two tracks well short of the depot.
// Frames: ginza chainage s (metres from the portal toward the old terminus) and o (metres north of the old line).
import { T, scene } from './world.js'
import { realWorld } from './photoreal.js'
import * as G from './ginza.js'
import * as S from './stock.js'

const { min, max, abs, atan2, hypot, floor } = Math
const clamp01 = (k) => min(1, max(0, k))
const ss5 = (k) => ((k = clamp01(k)), k * k * k * (k * (k * 6 - 15) + 10))
// The station centre in the ginza frame: local x (east) = ST.s - s, local z (south) = ST.o - o.
export const ST = { s: G.LINE_LEN - S.NEW_S, o: -S.NEW_SIDE }
export const sOf = (x) => ST.s - x
// Track centre offsets through the throats.
export const oSouthE = (s) => -G.TRACK_O + 0.35 * ss5((s - 95) / 32) // joins track 1 (o -1.45) at s 127
export const oNorthE = (s) => G.TRACK_O + 11.55 * ss5((s - 60) / 67) // joins track 2 (o 13.35) at s 127
export const oNorthW = (s) => 13.35 - 11.55 * ss5((s - 263) / 72) // from track 2 at s 263 back to o 1.8 by s 335
export const oSouthW = (s) => G.TRACK_O - 2 * G.TRACK_O * ss5((s - 345) / 45) // turnout back to two tracks
const E0 = ST.s - 68, // 127: east end of the station's deck strips
  W0 = ST.s + 68 // 263: west end
// World point at chainage s on a track offset function.
const at = (s, oFn, extra = 0) => G.linePoint(s, oFn(s) + extra)
function samples(s0, s1, step = 1.5) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step))
  return Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n)
}
// yaw of the local +x axis along a world direction (Acc.box convention: +x maps to (cos, -sin)).
const yawOf = (dx, dz) => atan2(-dz, dx)

// Rails, third rail, guard boards and sleepers along a track centre o(s) from s0 to s1. outer: +1 puts the third rail
// on the north side (track 2), -1 on the south side (track 1), as in the set and the station.
function lay(acc, sl, s0, s1, oFn, outer, step = 1.5) {
  const ss = samples(s0, s1, step)
  for (let i = 0; i < ss.length - 1; i++) {
    const a = ss[i],
      b = ss[i + 1]
    const part = (off, y, h, w, target) => {
      const [x0, z0] = at(a, oFn, off),
        [x1, z1] = at(b, oFn, off),
        L = hypot(x1 - x0, z1 - z0) + 0.02
      target.box((x0 + x1) / 2, y, (z0 + z1) / 2, yawOf(x1 - x0, z1 - z0), L, h, w, 'sides')
    }
    for (const r of [-G.GAUGE / 2, G.GAUGE / 2]) part(r, G.RAIL_Y - 0.075, 0.15, 0.075, acc.rails)
    part(outer * (G.GAUGE / 2 + 0.62), G.RAIL_Y - 0.06, 0.1, 0.09, acc.third)
    part(outer * (G.GAUGE / 2 + 0.66), G.RAIL_Y + 0.13, 0.035, 0.34, acc.boards)
  }
  const n = floor((s1 - s0) / 0.65)
  for (let i = 0; i < n; i++) {
    const s = s0 + (i + 0.5) * 0.65,
      [x0, z0] = at(s - 0.3, oFn),
      [x1, z1] = at(s + 0.3, oFn),
      [x, z] = at(s, oFn)
    sl.push([x, z, yawOf(x1 - x0, z1 - z0)])
  }
}
function tracks(parent) {
  const m = G.materials(),
    g = new T.Group()
  g.name = 'now tracks'
  parent.add(g)
  const acc = { rails: new G.Acc(), third: new G.Acc(), boards: new G.Acc() },
    sl = []
  const straight = (o) => () => o
  // East of the station: both tracks from inside the tunnel through the throat.
  lay(acc, sl, -60, E0, oSouthE, -1, 3)
  lay(acc, sl, -60, E0, oNorthE, 1, 1.5)
  // West: track 2 only, back onto the old alignment; then the depot pair.
  lay(acc, sl, W0, 340, oNorthW, 1, 1.5)
  lay(acc, sl, 340, G.S.end - 2, straight(G.TRACK_O), 1, 3)
  lay(acc, sl, 345, 392, oSouthW, -1, 1.5)
  lay(acc, sl, 392, G.S.end - 2, straight(-G.TRACK_O), -1, 3)
  G.meshOf(g, acc.rails.geometry(), m.rail, 'rails')
  G.meshOf(g, acc.third.geometry(), m.steel, 'third rail')
  G.meshOf(g, acc.boards.geometry(), m.board, 'guard boards')
  const ins = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), m.sleeperNow, sl.length),
    mx = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    sc = new T.Vector3(0.22, 0.14, 2.3)
  sl.forEach(([x, z, yaw], i) => {
    q.setFromAxisAngle(up, yaw)
    mx.compose(new T.Vector3(x, G.RAIL_Y - 0.22, z), q, sc)
    ins.setMatrixAt(i, mx)
  })
  ins.castShadow = ins.receiveShadow = true
  ins.name = 'sleepers'
  g.add(ins)
  return g
}

// A deck strip under a curving track: slab between o(s)+inner and o(s)+outer, two plate girders, portal bents at
// the given chainages (from the ground to the girders), and lattice railings on the open edges.
function strip(parent, s0, s1, oFn, opt) {
  const m = G.materials(),
    g = new T.Group()
  g.name = 'throat ' + s0 + '-' + s1
  parent.add(g)
  const slab = new G.Acc(),
    steel = new G.Acc(),
    feet = new G.Acc(),
    deckTop = G.PLATFORM_Y - 1.1 - 0.27,
    depth = 1.6,
    { inner, outer } = opt
  const ss = samples(s0, s1, 1.5)
  for (let i = 0; i < ss.length - 1; i++) {
    const a = ss[i],
      b = ss[i + 1],
      [ca, cb] = [at(a, oFn, (inner + outer) / 2), at(b, oFn, (inner + outer) / 2)],
      L = hypot(cb[0] - ca[0], cb[1] - ca[1]) + 0.03,
      yaw = yawOf(cb[0] - ca[0], cb[1] - ca[1])
    slab.box((ca[0] + cb[0]) / 2, deckTop - 0.15, (ca[1] + cb[1]) / 2, yaw, L, 0.3, outer - inner)
    for (const off of [inner + 0.45, outer - 0.45]) {
      const [x0, z0] = at(a, oFn, off),
        [x1, z1] = at(b, oFn, off)
      steel.box((x0 + x1) / 2, deckTop - 0.3 - depth / 2, (z0 + z1) / 2, yaw, L, depth, 0.32)
    }
  }
  for (const s of opt.bents ?? []) {
    const o = oFn(s),
      [cx, cz] = G.linePoint(s, o + (inner + outer) / 2),
      [ax, az] = at(s - 0.5, oFn),
      [bx, bz] = at(s + 0.5, oFn),
      yaw = yawOf(bx - ax, bz - az),
      capTop = deckTop - 0.3 - depth
    steel.box(cx, capTop - 0.4, cz, yaw, 0.7, 0.8, outer - inner)
    for (const off of [inner + 0.45, outer - 0.45]) {
      const [x, z] = G.linePoint(s, o + off),
        gy = G.terrainAt(x, z),
        h = capTop - 0.8 - gy + 0.3
      steel.box(x, gy - 0.3 + h / 2, z, yaw, 0.6, h, 0.6)
      feet.box(x, gy + 0.15, z, yaw, 1.3, 0.7, 1.3)
    }
  }
  G.meshOf(g, slab.geometry(), m.deckNow, 'throat deck')
  G.meshOf(g, steel.geometry(), m.steelNow, 'throat girders')
  G.meshOf(g, feet.geometry(), m.concreteNow, 'throat footings')
  return g
}

// Lattice railing along an edge, in ~4 m panels (one shared material, one texture repeat a panel), with posts and a
// handrail, matching the 2026 viaduct railings. edge(s) gives the offset o of the railing line.
function railing(parent, s0, s1, edge, map, name) {
  const m = G.materials(),
    g = new T.Group()
  g.name = name
  parent.add(g)
  const tex = map.clone()
  tex.repeat.set(1, 1)
  tex.needsUpdate = true
  const lat = new T.MeshStandardMaterial({ color: '#dfe6ea', map: tex, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.6 }),
    deckY = G.RAIL_Y - 0.3,
    posts = new G.Acc(),
    n = Math.max(1, Math.round((s1 - s0) / 4)),
    unit = new T.PlaneGeometry(1, 1)
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n,
      b = s0 + ((s1 - s0) * (i + 1)) / n,
      [x0, z0] = G.linePoint(a, edge(a)),
      [x1, z1] = G.linePoint(b, edge(b)),
      L = hypot(x1 - x0, z1 - z0),
      yaw = yawOf(x1 - x0, z1 - z0),
      p = new T.Mesh(unit, lat)
    p.position.set((x0 + x1) / 2, deckY + 0.55, (z0 + z1) / 2)
    p.rotation.y = yaw
    p.scale.set(L, 1.0, 1)
    p.castShadow = true
    g.add(p)
    posts.box(x0, deckY + 0.55, z0, yaw, 0.08, 1.1, 0.08)
    if (i === n - 1) posts.box(x1, deckY + 0.55, z1, yaw, 0.08, 1.1, 0.08)
    posts.box((x0 + x1) / 2, deckY + 1.1, (z0 + z1) / 2, yaw, L + 0.04, 0.07, 0.1)
  }
  G.meshOf(g, posts.geometry(), m.steelNow, name + ' posts')
  return g
}

// The set's viaduct railings: the lattice planes and the post meshes of one viaduct group, sorted by side.
function railingsOf(viaduct) {
  const out = { lattice: { n: null, s: null }, posts: { n: null, s: null } }
  viaduct.traverse((o) => {
    if (!o.isMesh) return
    if (o.material?.map && o.material.alphaTest > 0 && o.geometry.type === 'PlaneGeometry') {
      const [, off] = G.lineCoords(o.position.x, o.position.z)
      out.lattice[off > 0 ? 'n' : 's'] = o
    } else if (o.name === 'railing posts') {
      o.geometry.computeBoundingBox()
      const c = o.geometry.boundingBox.getCenter(new T.Vector3()),
        [, off] = G.lineCoords(c.x, c.z)
      out.posts[off > 0 ? 'n' : 's'] = o
    }
  })
  return out
}

export function nowSet(opt = {}) {
  realWorld({ sun: { elevation: 35, azimuth: 255 } })
  const set = G.buildNow(scene)
  if (set.station2020) set.station2020.visible = false
  // The 2020 station in the viaduct's gap (s 145-245; its deck strips reach s 127-263).
  const stn = S.newStation(scene, { fill: opt.fill ?? true })
  S.placeOnLine(stn, S.NEW_S, G.PLATFORM_Y, S.NEW_SIDE)
  stn.updateMatrixWorld(true)
  // Track: the set's straight pair runs through the platform; lay the throats instead.
  set.track.visible = false
  const extra = new T.Group()
  extra.name = 'now throats'
  scene.add(extra)
  const trk = tracks(extra)
  // Deck strips for track 2 where it leaves the old 6 m deck: east from the abutment, west over the JR tracks.
  const sE = strip(extra, G.S.abutment, E0, oNorthE, { inner: -1.8, outer: 3.4, bents: [92, 108, 124] })
  const sW = strip(extra, W0, 332, oNorthW, { inner: -1.8, outer: 3.4, bents: [276, 290] })
  // Railings: the old ones stop where the station or a track takes over; new ones line the strips.
  const rE = railingsOf(set.viaduct),
    rW = railingsOf(set.viaductWest),
    map = rE.lattice.n.material.map
  for (const r of [rE, rW]) for (const k of ['n', 's']) (r.lattice[k].visible = false), (r.posts[k].visible = false)
  const c = (o) => () => o
  // East: south edge to the station's parapet; north edge from where track 2 has crossed it.
  railing(extra, G.S.abutment, E0, c(-3.62), map, 'east rail south')
  railing(extra, 88, E0, c(3.62), map, 'east rail north')
  railing(extra, G.S.abutment, E0, (s) => oNorthE(s) + 3.38, map, 'throat rail outer')
  railing(extra, 90, E0, (s) => oNorthE(s) - 1.78, map, 'throat rail inner')
  // West.
  railing(extra, W0, 428, c(-3.62), map, 'west rail south')
  railing(extra, W0, 300, c(3.62), map, 'west rail north')
  railing(extra, 334, 428, c(3.62), map, 'west rail north 2')
  railing(extra, W0, 332, (s) => oNorthW(s) + 3.38, map, 'throat rail outer W')
  railing(extra, W0, 300, (s) => oNorthW(s) - 1.78, map, 'throat rail inner W')
  const train = opt.train === false ? null : S.train(scene, 'car1000', 6)
  const blockers = [...set.blockers.filter((b) => b !== set.station2020), stn, extra]
  return { set, stn, train, blockers, extra, trk }
}

// Station local [x, y, z] (y from the platform) to world.
export function L(stn, x, y, z) {
  return stn.localToWorld(new T.Vector3(x, y, z)).toArray()
}
// Put each car of a stock.train on track 1 or 2 of the station (local z +7.4 or -7.4), heading west (toward -x),
// with the leading car's nose at local x = head. Cars follow the straight platform track (the head stops well inside).
export function trainAt(stn, train, head, z = 7.4) {
  const cars = train.userData.cars
  cars.forEach((car, i) => {
    const cx = head + 8 + 16 * i,
      p = stn.localToWorld(new T.Vector3(cx, -1.1, z))
    car.position.copy(p)
    // stock cars face local +x; the leading car runs west (local -x): turn it round. The last car is already
    // turned round inside the train group, so it faces east (its tail lamps lead west).
    car.rotation.set(0, S.LINE_YAW + (i === cars.length - 1 ? 0 : Math.PI), 0)
  })
}

// Moving street traffic for one shot (the set's own traffic is one static mesh): cars and a bus driving along a
// street's lanes at steady speeds, placed by arc length from the street's first point. Each entry is
// [lane offset (m, + is left of the street's direction of drawing), start arc length (m), speed (m/s, + along the
// drawing direction), 'car' | 'bus', colour]. update(f) puts every vehicle at its place on frame f.
export function movingTraffic(parent, streetId, list, f0) {
  const st = G.STREETS.find((v) => v.id === streetId),
    g = new T.Group()
  g.name = 'moving traffic ' + streetId
  parent.add(g)
  const glassM = S.paint('#34404c', 0.3),
    wheelM = S.paint('#24262b', 0.8)
  const lanes = new Map()
  const laneOf = (o) => {
    if (!lanes.has(o)) {
      const pts = G.offsetLine(st.pts, o),
        acc = [0]
      for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
      lanes.set(o, { pts, acc })
    }
    return lanes.get(o)
  }
  const at = (lane, u) => {
    const { pts, acc } = lane
    let i = 0
    while (i < pts.length - 2 && acc[i + 1] < u) i++
    const t = (u - acc[i]) / (acc[i + 1] - acc[i]),
      x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
      z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t
    return [x, z, yawOf(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])]
  }
  const box = (p, m, x, y, z, w, h, l) => {
    const b = new T.Mesh(new T.BoxGeometry(w, h, l), m)
    b.position.set(x, y, z)
    b.castShadow = b.receiveShadow = true
    p.add(b)
    return b
  }
  const vs = list.map(([o, u0, v, kind, color]) => {
    const c = new T.Group(),
      body = S.paint(color, 0.45, 0.15)
    if (kind === 'bus') {
      box(c, body, 0, 0.35 + 1.4, 0, 10.5, 2.8, 2.5)
      box(c, glassM, 0, 2.15, 0, 9.9, 0.9, 2.54)
    } else {
      box(c, body, 0, 0.35 + 0.35, 0, 4.4, 0.7, 1.75)
      box(c, body, -0.3, 1.05 + 0.33, 0, 2.4, 0.66, 1.6)
      box(c, glassM, -0.3, 1.35, 0, 2.2, 0.48, 1.64)
    }
    const L = kind === 'bus' ? 10.5 : 4.4,
      W = kind === 'bus' ? 2.5 : 1.75
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(c, wheelM, sx * L * 0.33, 0.34, sz * W * 0.48, 0.68, 0.68, 0.22)
    g.add(c)
    return { c, lane: laneOf(o), u0, v }
  })
  const update = (f) => {
    for (const { c, lane, u0, v } of vs) {
      const u = u0 + (v * (f - f0)) / 30,
        [x, z, yaw] = at(lane, u)
      c.position.set(x, G.terrainAt(x, z), z)
      c.rotation.set(0, yaw + (v < 0 ? PI : 0), 0)
    }
  }
  update(f0)
  return { group: g, update }
}
const PI = Math.PI
