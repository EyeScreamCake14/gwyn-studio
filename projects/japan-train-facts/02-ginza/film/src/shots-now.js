// The Subway on the Third Floor · group 'now': station-now, platform-air, moved, valley-end (frames 1499-1633).
// One present-day set for all four (src/now-set.js: buildNow, the 2020 station in the viaduct's gap over Meiji-dori,
// the throat tracks into its two platform tracks at z ±7.4, one sun at elevation 35, azimuth 255). The onlooker
// stands at the east-end railing in platform-air and moved, and at the east end of the island in valley-end; the
// 1000 series stands on track 2 (north), its tail just short of the east end.
// Station local frame (newStation): x east along the platform, y up from the platform floor, z south.
import { F, PI, T, cam, camera, clamp, s as sm } from './world.js'
import { wf, corner, guide, GUIDE, HEAD, mixv, ss5, cruise, creep, stance, plant, faceAt, proj, tagAt, chalk, ghost, guard, lerp, pchip } from './common.js'
import { sightline } from './continuity.js'
import * as G from './ginza.js'
import { nowSet, L, trainAt, movingTraffic } from './now-set.js'

const D = PI / 180,
  TAG = 'New station from 3 January 2020',
  TRAIN_LEN = 95.8, // nose of the first car to the tail of the sixth (6 cars at 16 m, 15.6 m bodies)
  TAIL = 57.0, // where the tail of the train comes to rest (station local x), beside the onlooker at the east end
  // The onlooker at the east-end railing (x 60), on the track 2 side of the island, midway between two of the
  // railing's posts (z -4.5 and -3, every 1.5 m), so in the reverse (moved) no post runs down through him.
  RAILING = [59.3, 0, -3.75]

// Feet: world sole points from a reference camera (independent of render order), then held by plant().
function feetFrom(fig, P, ref, dir = 1) {
  camera(ref.pos, ref.at, ref.fov)
  return Object.assign(stance(fig, P, dir), { dir })
}
// The card is mirrored by dir, so when he turns the other way the same two soles swap feet: without the swap his
// legs cross (foot 0 drawn from the left hip to the right sole).
const pose = (fig, P, feet, o) =>
  fig(P[0], P[1], P[2], { j: GUIDE.j, ...o, feet: plant(fig, P, o.dir, o.dir === feet.dir ? feet : [feet[1], feet[0]]) })
// Aim below a target so it lands at virtual y (0-960) for a given lens, seen from pos.
function aimFor(pos, target, fov, y) {
  const dx = target[0] - pos[0],
    dz = target[2] - pos[2],
    h = Math.hypot(dx, dz),
    up = Math.atan((target[1] - pos[1]) / h),
    off = Math.atan(((480 - y) / 480) * Math.tan((fov * D) / 2))
  return [target[0], pos[1] + h * Math.tan(up - off), target[2]]
}
const bez3 = (a, b, c, d, t) => a.map((v, i) => (1 - t) ** 3 * v + 3 * t * (1 - t) ** 2 * b[i] + 3 * t * t * (1 - t) * c[i] + t ** 3 * d[i])
const bez = (a, m, b, t) => a.map((v, i) => (1 - t) ** 2 * v + 2 * t * (1 - t) * m[i] + t * t * b[i])

// ---------- station-now (1499-1525, dissolve 6 in from the station map) ----------
// Present-day exterior: the camera cranes down and round the M roof, from high in the north-west to low over the
// line west of the station, looking east along it: Meiji-dori crosses under the middle of the roof (left and right
// of it), the viaduct runs on east toward the hillside. The 31 white ribs pop up one by one from the near (west) end
// to the far end, 1502-1524. Framed so the whole roof sits above the caption band (near end at y 450-600).
const RIB0 = 1502,
  RIBS = 22.3
// setRibs(k) starts rib i (0 = west end) at k = 0.85 i / 31 and grows it over 0.15 in k.
export const ribPop = (i) => Math.floor(RIB0 + (RIBS * 0.85 * i) / 31) + 1
function stationNow() {
  const w = nowSet({ train: false, fill: false }),
    st = w.stn,
    orbit = (phi, el, R, at) => [at[0] + R * Math.cos(el) * Math.cos(phi), at[1] + R * Math.sin(el), at[2] + R * Math.cos(el) * Math.sin(phi)],
    a0 = L(st, -20, -22, 0),
    a1 = L(st, -10, -22, 0)
  return () => {
    const k = cruise((F - 1499) / 26, 0.4),
      at = mixv(a0, a1, k)
    camera(orbit(lerp(200, 180, k) * D, lerp(50, 33, k) * D, lerp(260, 236, k), at), at, 36)
    st.userData.setRibs(clamp((F - RIB0) / RIBS))
    corner(TAG)
    return [guard('station', ...L(st, 0, 4, 0), 60)]
  }
}

// ---------- platform-air (1526-1565, dissolve 5 in) ----------
// Inside the new station. The shot opens on its level framing of the onlooker at the east-end railing, 10 m behind
// him down the platform (the incoming dissolve alone carries the exterior roof into the interior: no tilt inside it),
// creeping forward while the tail of the lemon-yellow 1000 series glides in on track 2 on the left and stops (1540);
// the doors slide open on "the". On "air" he leans over the rail toward the drop (left, north-east), hand on the
// rail, eyes down, and the camera cranes up past his shoulder (he leaves the frame on the right, above the caption
// band) to 7.4 m over the end of the platform, under the last bay of the roof, and tilts down about 30 degrees
// over the north-east corner: track 2's deck runs out under the lens to the end of the station's north wall and the
// lattice railing, and past that edge the ground drops away to Miyamasu-zaka, its buses and cars seen from above
// (it runs down to Meiji-dori at the station's north-west corner). The lens widens from 50 to 60 degrees on the way
// up. Landed on 1557 (one smooth speed profile from 1547, peak about 1.5 m and 2.9 degrees of yaw a frame), then a
// slow creep to the hard cut. The set's traffic is one static mesh: here it is hidden and the streets get moving
// cars and buses; the street trees on the near pavement in front of the cars, and the north glass screen, are taken
// out of this shot.
function platformAir() {
  const w = nowSet(),
    st = w.stn,
    fig = guide(),
    l = (x, y, z) => L(st, x, y, z),
    P = l(...RAILING),
    fUp = wf('up', 'platform-air'),
    fThe = wf('the', 'platform-air'),
    fAir = wf('air', 'platform-air')
  // The set's parked traffic is one static mesh; this shot looks down on the streets, so it gets moving cars instead:
  // Miyamasu-zaka down to its junction with Meiji-dori, Meiji-dori itself under the station, and the road beyond.
  w.set.traffic.visible = false
  // The station's north glass screen (one pane along the whole platform, z -10.65) shows as a pale sheet over the plaza
  // at the left edge of the end view: this shot gives it its own copy of the shared material and fades it out over
  // 1548-1552, while the crane carries the view out past the north side (before that it is behind the train). Other
  // shots build their own station with the shared material, untouched.
  const screenN = st.children.filter(
      (o) => o.isMesh && o.material?.transparent && o.material.depthWrite === false && Math.abs(o.position.z + 10.65) < 0.01,
    )[0],
    screenOp = screenN ? screenN.material.opacity : 0
  if (screenN) {
    // (cloned without the shared material's userData: that holds the CSM hook state of the shots that set it up,
    // which clone()'s JSON copy of userData would mangle; this shot's CSM sets the copy up afresh)
    const m = screenN.material,
      ud = m.userData
    m.userData = {}
    screenN.material = m.clone()
    m.userData = ud
  }
  // The near (south) pavement trees of Miyamasu-zaka stand right in front of the traffic in the end view: take the
  // ones in that sightline out of this shot (crowns and trunks within 3.2 m of each tree's station-local x, z).
  {
    const HIDE = [[92, -26], [82.5, -26.7], [74, -27.5]],
      m4 = new T.Matrix4(),
      v3 = new T.Vector3(),
      zero = new T.Matrix4().makeScale(0, 0, 0)
    w.set.root.traverse((o) => {
      if (!o.isInstancedMesh || o.parent?.name !== 'trees') return
      let hit = false
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4)
        const q = st.worldToLocal(v3.setFromMatrixPosition(m4))
        if (HIDE.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 3.2)) (o.setMatrixAt(i, zero), (hit = true))
      }
      if (hit) o.instanceMatrix.needsUpdate = true
    })
  }
  const cars = [
    movingTraffic(
      w.extra,
      'miyamasu',
      [
        // four more on the stretch the end view looks down on (local x 100-160, north-east of the station end)
        [-1.6, 204, 10, 'car', '#c03333'],
        [-1.6, 228, 9.5, 'car', '#4066b3'],
        [1.6, 236, -10, 'car', '#f2cc40'],
        [1.6, 258, -10.5, 'car', '#33383f'],
        [-1.6, 251, 9.5, 'bus', '#f4f5f6'],
        [-1.6, 289, 10, 'car', '#4066b3'],
        [-1.6, 306, 10.5, 'car', '#d9d9e0'],
        [-1.6, 327, 10, 'car', '#c03333'],
        [-1.6, 349, 9, 'car', '#f2cc40'],
        [1.6, 279, -11, 'car', '#f2f2f5'],
        [1.6, 300, -10.5, 'car', '#33383f'],
        [1.6, 322, -11, 'bus', '#f4f5f6'],
        [1.6, 352, -10, 'car', '#c03333'],
        [1.6, 372, -10.5, 'car', '#4066b3'],
      ],
      1526,
    ),
    movingTraffic(
      w.extra,
      'meiji',
      [
        [-6, 590, 11, 'car', '#f2f2f5'],
        [-2.8, 615, 12, 'bus', '#3d7fd0'],
        [-6, 640, 11, 'car', '#c03333'],
        [-2.8, 662, 12, 'car', '#d9d9e0'],
        [2.8, 610, -12, 'car', '#33383f'],
        [6, 632, -11, 'car', '#f2cc40'],
        [2.8, 655, -12, 'car', '#f2f2f5'],
        [6, 690, -11, 'bus', '#f4f5f6'],
      ],
      1526,
    ),
    movingTraffic(
      w.extra,
      'station-north',
      [
        [-1.6, 10, 9, 'car', '#f2f2f5'],
        [-1.6, 45, 9, 'car', '#4066b3'],
        [1.6, 28, -9, 'car', '#c03333'],
      ],
      1526,
    ),
  ]
  // Camera (station local, then to world): the level framing on him from the first frame, creeping forward behind
  // him with the train gliding in on the left. From 'the' (1541) the view turns left (yaw 0 to -29, where 0 = east
  // and -90 = north) while the camera runs on low past his left side, so he leaves the right edge with his face
  // still near y 440 (by 1547: the path and the yaw up to 1547 are the earlier move's); only then does it
  // crane up, under the roof's last bay (ceiling about 9 m here; the camera stays below 7.8 m and west of the last
  // rib at x 63), to 7.4 m over the end railing, the pitch easing from the aim on him to -29 and the lens from 50 to
  // 60 (landed on 1557). Then a creep to the cut. The end view keeps the last rib above the top edge.
  const D2 = Math.PI / 180,
    fMove = fThe,
    // the round 2 view keys' landing: it shapes yaw, pitch and lens up to 1547, and the pitch creep counts from it
    fLand = 1555,
    fUp2 = 1557, // the crane lands here
    // Up to 1547 the path is the earlier move's (its keys, with the old landing at 1557 shaping the slope there); the
    // crane from 1547 starts at that path's speed.
    PK0 = [
      [1526, [47.5, 2.1, -5.0]],
      [fMove, [49.6, 2.15, -5.0]], // the move starts on 'the', as the doors open
      [1547, [52.0, 2.7, -4.95]], // he is out of the frame: the crane up starts
      [1557, [60.0, 6.1, -4.7]],
    ],
    // creep velocity in (m a frame) so the path's speed is continuous at the start
    v0 = PK0[1][1].map((v, i) => (v - PK0[0][1][i]) / (PK0[1][0] - PK0[0][0])),
    vOld = PK0[3][1].map((v, i) => (v - PK0[2][1][i]) / (PK0[3][0] - PK0[2][0])),
    // pchip's slope at the 1547 key of the earlier path: the harmonic mean of the secants either side
    vMid = [0, 1, 2].map((i) => {
      const a = (PK0[2][1][i] - PK0[1][1][i]) / (PK0[2][0] - PK0[1][0]),
        b = (PK0[3][1][i] - PK0[2][1][i]) / (PK0[3][0] - PK0[2][0])
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    }),
    // A rate run over n frames (u = 0..1): the rate starts at r0 with acceleration a0 and arrives at r1 with
    // acceleration a1 (a frame squared), covering d; the rate is a quartic in u, and the function returns the
    // distance covered by u. Used from 1547 for the crane's arc length, the turn, the tilt and the lens.
    run = (r0, a0, r1, a1, d, n) => {
      const c1 = a0 * n,
        P = r1 - r0 - c1,
        Q = a1 * n - c1,
        R = d / n - r0 - c1 / 2,
        c4 = 30 * R - 15 * P + 2.5 * Q,
        c3 = Q - 2 * P - 2 * c4,
        c2 = P - c3 - c4
      return (u) => n * (r0 * u + (c1 * u * u) / 2 + (c2 * u ** 3) / 3 + (c3 * u ** 4) / 4 + (c4 * u ** 5) / 5)
    },
    // The crane, 1547 to fUp2: one cubic Bezier from the 1547 point (leaving along that path's velocity) up to 7.4 m
    // over the end of the platform, arriving along the creep direction, walked by arc length s(f). Its speed is one
    // smooth profile: the 1547 speed (0.55 m a frame) at the start, gathering at 0.4 m a frame squared to a single
    // peak near 1.5 m a frame about 1551-1552, and easing down to the creep (0.03 m a frame) at fUp2, where it goes on
    // along the end tangent to the cut. No keys in between, so no wobble. The creep ends on E65, the 1565 camera of
    // the round 2 move, so the last frame before the cut to 'moved' is unchanged.
    C0 = PK0[2][1],
    E65 = [61.19124, 7.49213, -4.9],
    vIn = Math.hypot(...vMid),
    tIn = vMid.map((v) => v / vIn),
    tOut = (() => {
      const d = [0.4, 0.19, 0],
        n = Math.hypot(...d)
      return d.map((v) => v / n)
    })(),
    CREEP = 0.03,
    CE = E65.map((v, i) => v - CREEP * (1565 - fUp2) * tOut[i]),
    NC = fUp2 - 1547,
    bz = [C0, C0.map((v, i) => v + 3.0 * tIn[i]), CE.map((v, i) => v - 2.6 * tOut[i]), CE],
    bzAt = (t) => [0, 1, 2].map((i) => (1 - t) ** 3 * bz[0][i] + 3 * t * (1 - t) ** 2 * bz[1][i] + 3 * t * t * (1 - t) * bz[2][i] + t ** 3 * bz[3][i]),
    // arc-length table (deterministic, 600 chords)
    ARC = (() => {
      const n = 600,
        out = [[0, 0]]
      let prev = bzAt(0),
        len = 0
      for (let k = 1; k <= n; k++) {
        const q = bzAt(k / n)
        len += Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2])
        out.push([len, k / n])
        prev = q
      }
      return out
    })(),
    SC = ARC[ARC.length - 1][0],
    // arc length walked by u = (f - 1547) / NC: from the 1547 speed, gathering at 0.4 m a frame squared, easing into
    // the creep at 0.15 m a frame squared
    sAt = run(vIn, 0.4, CREEP, -0.15, SC, NC),
    tOfS = (s) => {
      if (s >= SC) return 1
      let i = 1
      while (ARC[i][0] < s) i++
      const [l0, t0] = ARC[i - 1],
        [l1, t1] = ARC[i]
      return t0 + ((t1 - t0) * (s - l0)) / (l1 - l0)
    },
    pathAt = (f) => {
      if (f <= 1547) return [0, 1, 2].map((i) => pchip(PK0.map(([n, p]) => [n, p[i]]), f, v0[i], vOld[i]))
      if (f >= fUp2) return CE.map((v, i) => v + CREEP * (f - fUp2) * tOut[i])
      return bzAt(tOfS(sAt((f - 1547) / NC)))
    },
    // The view from 'the' to 1547 (as round 2): yaw on keys (the values of the earlier cruise easing to -24 over
    // 1540-1557, so his lean on 'air' holds in frame as before); pitch from the aim on him, blended over 10 frames
    // into a smootherstep to -29; lens 50 to 60 on the same smootherstep. From 1547 each of the three runs on from its
    // 1547 value and rate to the end view at fUp2 (see below). Then the heading holds (a pan would ride along with
    // the westbound bus and hide its motion) while the pitch creeps 0.1 degrees a frame (counted from fLand, as
    // before, so 1565 ends on -30) and the camera drifts on along the creep.
    END = [-29.2, -29],
    FOV = [50, 60],
    YAW = [
      [1540, 0], [1541, -0.041], [1542, -0.321], [1543, -1.026], [1544, -2.257], [1545, -4.0], [1546, -6.139], [1547, -8.471],
      [1548.8, -14.4], [1551.4, -24.0], [1553.3, -27.9], [fLand, END[0]],
    ],
    view0 = (f, pitchHim, pitch0) => {
      const yaw = pchip(YAW, f, 0, 0),
        pv = lerp(pitch0, END[1], ss5((f - fMove) / (fLand - fMove)))
      return [yaw, lerp(pitchHim, pv, ss5((f - fMove) / 10))]
    },
    fov0 = (f) => lerp(FOV[0], FOV[1], ss5((f - fMove) / (fLand - fMove))),
    onGround = (x, z, h) => {
      const q = l(x, 0, z)
      return [q[0], G.terrainAt(q[0], q[2]) + h, q[2]]
    },
    streetG = onGround(96, -33.2, 1.2), // Miyamasu-zaka north-east of the station end, in the upper middle of the end view
    himL = [59.3, 1.455, -3.75],
    stop = fThe - 1 // the train comes to rest and the doors start to open one frame ahead of 'the'
  // The view on him: straight down the platform (yaw 0), so he stands right of centre with the train's tail on the
  // left, pitched so his face lands at virtual y 430 (hands about 500, feet about 590: clear of the caption band).
  const toHim = (p, fov) => {
    const up = Math.atan((himL[1] - p[1]) / (himL[0] - p[0])) - Math.atan(((480 - 430) / 480) * Math.tan((fov * D2) / 2))
    return [Math.cos(up), Math.sin(up), 0]
  }
  const dirOf = (yaw, pitch) => [Math.cos(pitch * D2) * Math.cos(yaw * D2), Math.sin(pitch * D2), Math.cos(pitch * D2) * Math.sin(yaw * D2)]
  // (the feet's reference camera is the round 2 crane's 1549.7 key, kept so the planted soles do not move)
  const FREF = [56.2, 4.62, -4.93],
    feet = feetFrom(fig, P, { pos: l(...FREF), at: l(...FREF.map((v, i) => v + 10 * toHim(FREF, 50)[i])), fov: 50 }, -1)
  const pitchOf = (d) => Math.asin(d[1]) / D2,
    pitch0 = pitchOf(toHim(pathAt(fMove), 50))
  // From 1547 the turn, the tilt and the lens each run from their 1547 value and rate (taken just before 1547, so the
  // frames up to 1547 are unchanged) to the end view at fUp2, with the crane: the yaw rate levels off under 3
  // degrees a frame and eases out (arriving at 0.4 degrees a frame squared), the tilt slows from its 1547 rate into
  // the creep, the lens eases to 60. No keys in between.
  const view47 = (f) => view0(f, pitchOf(toHim(pathAt(f), 50)), pitch0),
    hD = 1e-3,
    V47 = view47(1547),
    Vh = view47(1547 - hD),
    F47 = fov0(1547),
    runYaw = run((V47[0] - Vh[0]) / hD, -0.1, 0, 0.4, END[0] - V47[0], NC),
    runPitch = run((V47[1] - Vh[1]) / hD, 0.1, -0.1, 0, END[1] - 0.1 * (fUp2 - fLand) - V47[1], NC),
    runFov = run((F47 - fov0(1547 - hD)) / hD, -0.05, 0, 0, FOV[1] - F47, NC),
    viewAt = (f, pitchHim) => {
      if (f <= 1547) return view0(f, pitchHim, pitch0)
      if (f >= fUp2) return [END[0], END[1] - 0.1 * (f - fLand)]
      const u = (f - 1547) / NC
      return [V47[0] + runYaw(u), V47[1] + runPitch(u)]
    },
    fovAt = (f) => (f <= 1547 ? fov0(f) : f >= fUp2 ? FOV[1] : F47 + runFov((f - 1547) / NC))
  // The street guard's blockers leave out the moving traffic: the cars are the subject there, not in its way.
  const still = [...w.blockers.filter((b) => b !== w.extra), ...w.extra.children.filter((c) => !cars.some((k) => k.group === c))]
  return () => {
    const pL = pathAt(F),
      fov = fovAt(F),
      him = toHim(pL, 50),
      v = viewAt(F, pitchOf(him)),
      dir = F < fMove ? him : dirOf(v[0], v[1])
    const pos = l(...pL),
      at = l(...pL.map((c, i) => c + 10 * dir[i]))
    camera(pos, at, fov)
    // The glide: the tail of the last car comes in past the platform end (beside him) from the first frame, and
    // eases to rest at stop (constant braking: about 2 m in the last 8 frames).
    const tail = TAIL + 0.03 * Math.max(0, stop - F) ** 2
    trainAt(st, w.train, tail - TRAIN_LEN, -7.4)
    w.train.userData.setDoors(ss5((F - fThe + 1) / 6))
    for (const c of cars) c.update(F)
    if (screenN) {
      const k = 1 - ss5((F - 1548) / 4)
      screenN.material.opacity = screenOp * k
      screenN.visible = k > 0
    }
    corner(TAG, 1 - ss5((F - 1531) / 8))
    // On "air" (landed a frame ahead) he leans over the rail toward the drop on his left (north-east, where the
    // camera turns), the near hand out on the rail top, head tipped, eyes down and left. bend and tilt are degrees;
    // the card is mirrored (dir -1), so a positive bend leans him to screen left and 'right' is the screen-left arm.
    const lean = ss5((F - (fAir - 4)) / 3)
    pose(fig, P, feet, {
      dir: -1,
      em: faceAt([[1526, 'calm'], [fUp, 'smile'], [fAir - 2, 'eyepop']]),
      look: lerp(0.5, 1, lean),
      down: lerp(0, 1, lean),
      bend: 13 * lean,
      tilt: 10 * lean,
      ...(lean > 0 ? { right: [lerp(43, 80, lean), lerp(-12, -76, lean), lerp(51, 57, lean), lerp(-46, -64, lean)] } : {}),
    })
    // Guards follow the subject through the move: the train's tail, his face, then the street; each only while it
    // is on screen above the caption band. His face is the subject up to 'air' + 2; after that the crane leaves him
    // out of the right edge on purpose.
    const seen = (p) => {
        const q = proj(...p)
        return q.z < 1 && q.x > 20 && q.x < 520 && q.y > 110 && q.y < 590
      },
      out = [],
      face = [P[0], P[1] + HEAD.face, P[2]],
      tailP = l(Math.min(tail, 61) - 1.2, 1.2, -6.2)
    if (F >= 1527 && F < fAir + 2 && seen(tailP)) out.push(sightline(cam, 'train', tailP, 24, w.blockers))
    if (F <= fAir + 2 && seen(face)) out.push(sightline(cam, 'figure', face, 26, w.blockers))
    // the street is the subject once the crane has carried the view out over the end (from 1552, when the point is
    // clear of the left edge)
    if (F >= 1552 && seen(streetG)) out.push(sightline(cam, 'traffic', streetG, 40, still))
    // Mid-crane (between his face leaving and the street arriving) the subject is the view itself: the frame centre.
    if (!out.length) out.push(guard('view', ...pos.map((v, i) => v + 3 * (at[i] - v)), 30))
    return out
  }
}

// ---------- moved (1566-1598, hard cut) ----------
// The reverse: from the air just beyond the east end, 14 m from the onlooker at the railing (between two of its
// posts, so none runs through him), on a long lens looking west down the whole island under the ribs. The card
// faces the camera, so 'behind him' is played as the reverse angle with his eyes turned into the picture. A slow
// creep in. From the cut (on "station", into "moved") the empty dashed outline of the old station (the stock
// oldPlatform's footprint, 100 m by 18.5 m with its eave and ridge, on the old alignment at OLD_S, in the air at
// platform height) flickers into place beyond the far end, tagged, and his eyes go up and left to it; he shrugs.
const OLD = (() => {
  const s0 = G.LINE_LEN - 25 - 50, // the stock oldPlatform: centre 25 m east of LINE_B, x0 -50 to x1 50
    s1 = G.LINE_LEN - 25 + 50,
    half = 9.25,
    y0 = G.PLATFORM_Y - 1.37,
    eave = G.PLATFORM_Y + 4.6,
    ridge = G.PLATFORM_Y + 6.9,
    at3 = (s, o, y) => {
      const [x, z] = G.linePoint(s, o)
      return [x, y, z]
    },
    gable = (s) => [at3(s, -half, y0), at3(s, half, y0), at3(s, half, eave), at3(s, 0, ridge), at3(s, -half, eave)]
  return { near: gable(s0), far: gable(s1), ridge: at3(s0, 0, ridge), mid: at3((s0 + s1) / 2, 0, (y0 + eave) / 2) }
})()
function moved() {
  const w = nowSet(),
    st = w.stn,
    fig = guide(),
    l = (x, y, z) => L(st, x, y, z),
    P = l(...RAILING),
    fMoved = wf('moved', 'moved'),
    fIn = 1566, // the cut
    shrug = fMoved + 14,
    // Camera and aim moved south with him (+0.65 m) so he keeps his place in the frame.
    p0 = l(73, 2.3, -3.95),
    p1 = l(72.2, 2.3, -3.97),
    at = l(-100, -11.9, 2.85)
  trainAt(st, w.train, TAIL - TRAIN_LEN, -7.4)
  w.train.userData.setDoors(1)
  // The shrug with the wrists higher than ARMS.shrug (a little above the stairs-hint SHRUG, whose values still left
  // the hand balls touching the rail here), so the open hands clear the top of the front handrail instead of sitting
  // behind it; still well above the caption band.
  const SHRUG = { left: [-77, -80, -60, -48], right: [77, -80, 60, -48] }
  const feet = feetFrom(fig, P, { pos: p0, at, fov: 19 }, -1)
  return () => {
    // A creep that eases out to rest on 1598, the frame the dissolve to valley-end holds.
    const t = 1 - (1 - clamp((F - 1566) / 32)) ** 2
    camera(mixv(p0, p1, t), at, creep(19, 32 * t, 0.0012))
    // On the cut he is still looking down to the right, toward the train; as the outline of the old station flickers
    // in (first clearly on fIn + 1) his eyes go up and to the left, to it (dir -1 mirrors the card, so look moves
    // the eyes left); for the shrug he turns back to the camera, deadpan, then smug.
    const glance = F >= fIn + 1,
      shrugK = F >= shrug && F < shrug + 12,
      after = F >= shrug
    pose(fig, P, feet, {
      dir: glance ? -1 : 1,
      em: faceAt([[fIn, 'calm'], [fIn + 1, 'puzzled'], [shrug, 'deadpan'], [shrug + 8, 'smug']]),
      look: after ? 0.12 : glance ? 0.9 : 0.35,
      down: after ? 0 : glance ? -0.5 : 0.35,
      tilt: shrugK ? 0.06 : 0,
      ...(shrugK ? SHRUG : {}),
    })
    // The outline: two gable ends joined at the corners, flickering in from the cut (alpha 0.12, 0.74 with the
    // flicker on 1566-1567) and steady from 1568; the tag is full from fIn + 2 and holds to the dissolve (1598), about
    // 1 s. The tag sits below the near ridge, right of it, over the red steel frame: clear of the two dark hanging
    // boards above (output y 145-230) and of the platform's G signs.
    const a = sm(fIn - 1, fIn + 2),
      near = OLD.near.map((p) => proj(...p)),
      far = OLD.far.map((p) => proj(...p))
    ghost(far, a)
    for (let i = 0; i < 5; i++) ghost([near[i], far[i]], a)
    ghost(near, a)
    tagAt('old station, 1938–2019', OLD.ridge, { alpha: ss5((F - fIn) / 2), dx: 150, dy: 64 })
    return [sightline(cam, 'figure', [P[0], P[1] + HEAD.face, P[2]], 26, w.blockers), guard('outline', ...OLD.mid, 30)]
  }
}

// ---------- valley-end (1599-1633, dissolve 5 in) ----------
// At the east end of the island, behind the onlooker (on the right), looking east along the level viaduct to the
// tunnel mouth in the Miyamasu-zaka hillside; a slow push at eye height. The card always faces the lens, so he plays
// the look with the card turned to the hill (screen left): from "valley" his eyes are up and left on the hillside,
// head tipped toward it; on "didn't" he smiles and lifts the near arm toward the slope as a chalk line (about 6 px)
// traces the real ground (GSI terrain, terrainAt) north of the line, from the valley floor showing beyond the
// viaduct's north railing up the hillside to the crest over the portal. The viaduct stays level: the chalk is the
// ground, not the track. Frame 1633 is the loop frame: the mouth centre lands at virtual (270, 400), ~100 px wide.
export const MOUTH = [G.LINE_A[0], G.RAIL_Y - 0.9 + 2.7, G.LINE_A[1]]
function valleyEnd() {
  const w = nowSet(),
    st = w.stn,
    fig = guide(),
    l = (x, y, z) => L(st, x, y, z),
    P = l(59.5, 0, 3.65),
    fValley = wf('valley', 'valley-end'),
    fDidnt = wf("didn't", 'valley-end'),
    pA = l(48.6, 1.62, 2.5),
    pB = l(50.5, 1.62, 2.5),
    fovA = 34.4,
    fovB = 33.5
  trainAt(st, w.train, TAIL - TRAIN_LEN, -7.4)
  w.train.userData.setDoors(1)
  // The ground profile north of the line (11 m off it, clear of the deck), sampled on the GSI terrain every 4 m
  // from s 56, the first ground that shows above the viaduct's north railing (nearer samples, s 60-88, fall on the
  // deck and railings in front of it, so the line would start in mid-air), up the hillside beside the portal to the
  // crest at s 0 (the terrain levels off at 31.7 m there, and from this camera s 0 is the skyline), then along the
  // crest toward the line, every 2 m, to above the portal (o 0): slope, then the level hilltop, ending left of his
  // raised hand.
  const prof = []
  for (let s = 56; s >= 0; s -= 4) {
    const [x, z] = G.linePoint(s, 11)
    prof.push([x, G.terrainAt(x, z) + 0.15, z])
  }
  for (const o of [9, 7, 5, 3, 1, 0]) {
    const [x, z] = G.linePoint(0, o)
    prof.push([x, G.terrainAt(x, z) + 0.15, z])
  }
  const feet = feetFrom(fig, P, { pos: pA, at: aimFor(pA, MOUTH, fovA, 400), fov: fovA }, -1)
  return () => {
    const k = cruise((F - 1599) / 34, 0.3),
      pos = mixv(pA, pB, k),
      fov = lerp(fovA, fovB, k)
    camera(pos, aimFor(pos, MOUTH, fov, 400), fov)
    // The shot lands on "valley" (the cut is wf('valley')) with him already on the hill: card turned to it (dir -1
    // mirrors the card, so look moves the eyes left), eyes up, head tipped toward it. On "didn't" (the chalk has
    // started up the slope two frames before) he smiles, leans back a little and lifts the near arm toward the slope
    // ('right' is the screen-left arm when mirrored). bend and tilt are degrees.
    const up = F >= fDidnt,
      lift = ss5((F - fDidnt + 1) / 4)
    pose(fig, P, feet, {
      dir: -1,
      em: faceAt([[1599, 'calm'], [fDidnt, 'smile']]),
      look: 1.5,
      down: up ? -1.4 : -1.2,
      tilt: lerp(6, 9, lift),
      bend: -4 * lift,
      ...(lift > 0 ? { right: [lerp(43, 92, lift), lerp(-12, -118, lift), lerp(51, 70, lift), lerp(-46, -84, lift)] } : {}),
    })
    // Chalk: drawn up the slope from 2 frames before "didn't" over 14 frames, held to the end. Every sample stays in
    // the frame and above the caption band through the whole push, so no point drops out. A dark edge 1.5 px wide
    // each side (2 px on the 720 frame), drawn first under the same stroke, keeps the white line apart from the pale
    // bank and the tower facades behind it, as the captions' outline does.
    const pts = prof.map((p) => proj(...p)).filter((q) => q.z < 1 && q.y < 592 && q.x > 4 && q.x < 536),
      drawn = ss5((F - fDidnt + 2) / 14)
    chalk(pts, drawn, 1, '#211b28', 4.5 + 3)
    chalk(pts, drawn, 1, '#fffdf2', 4.5)
    return [
      sightline(cam, 'portal', MOUTH, 30, w.blockers),
      sightline(cam, 'figure', [P[0], P[1] + HEAD.face, P[2]], 26, w.blockers),
    ]
  }
}

export const shots = {
  'station-now': () => stationNow(),
  'platform-air': () => platformAir(),
  moved: () => moved(),
  'valley-end': () => valleyEnd(),
}
