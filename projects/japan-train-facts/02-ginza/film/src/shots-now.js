// The Subway on the Third Floor · group 'now': station-now, platform-air, moved, valley-end (frames 1499-1633).
// One present-day set for all four (src/now-set.js: buildNow, the 2020 station in the viaduct's gap over Meiji-dori,
// the throat tracks into its two platform tracks at z ±7.4, one sun at elevation 35, azimuth 255). The onlooker
// stands at the east-end railing in platform-air and moved, and at the east end of the island in valley-end; the
// 1000 series stands on track 2 (north), its tail just short of the east end.
// Station local frame (newStation): x east along the platform, y up from the platform floor, z south.
import { F, PI, cam, camera, clamp, s as sm } from './world.js'
import { wf, corner, guide, GUIDE, ARMS, HEAD, mixv, ss5, cruise, creep, stance, plant, faceAt, proj, tagAt, chalk, ghost, guard, lerp, pchip } from './common.js'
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
const norm = (v) => {
  const l = Math.hypot(...v)
  return v.map((c) => c / l)
}
// Spherical blend of two unit directions.
function slerp(a, b, k) {
  const om = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1))
  if (om < 1e-5) return a
  return a.map((v, i) => (Math.sin((1 - k) * om) * v + Math.sin(k * om) * b[i]) / Math.sin(om))
}
function yawPitch(a, b, k) {
  const ya = Math.atan2(a[2], a[0]),
    yb = Math.atan2(b[2], b[0]),
    dy = Math.atan2(Math.sin(yb - ya), Math.cos(yb - ya)),
    y = ya + dy * k,
    p = Math.asin(a[1]) + (Math.asin(b[1]) - Math.asin(a[1])) * k
  return [Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y)]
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
// Inside the new station. The shot opens looking up at the white ribs overhead (inside the incoming dissolve, so the
// exterior roof carries into the interior ribs) and tilts down onto the onlooker at the east-end railing by 'up',
// 10 m behind him, while the tail of the lemon-yellow 1000 series glides in on track 2 on the left and stops (1540);
// the doors slide open on "the". On "air" he looks down over the railing and the camera cranes up past him (he
// leaves the frame on the right, above the caption band), out over the end railing and the open east end, and round
// the north-east corner into the air outside the north side, the view swinging left from east to west-south-west at
// a shallow pitch. It lands on the station's north flank (left), Meiji-dori far below coming out from under it and
// running to its junction with Miyamasu-zaka, and Miyamasu-zaka's traffic (right). The set's traffic is one static
// mesh: here it is hidden and the streets get moving cars and buses.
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
  const cars = [
    movingTraffic(
      w.extra,
      'miyamasu',
      [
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
  // Camera (station local, then to world): A, the opening tilt from the ribs down to him at the railing (inside the
  // dissolve, landed by 'up'), creeping forward 8 m behind him with the train gliding in on the left; then B, from
  // 'air', a crane up past his shoulder, out over the end railing and the open east end of the roof, and round the
  // north-east corner to the air outside the north side, the view swinging left (via north) from east to west-
  // south-west: it lands on the station's north flank and Meiji-dori, far below, coming out from under the station
  // and running off to its junction with Miyamasu-zaka, with traffic. The swing keeps a shallow pitch (never steeper
  // than about 24 degrees down), so no frame of it is blank ground.
  const D2 = Math.PI / 180,
    PK = [
      [1526, [47.5, 2.1, -5.0]],
      [1544, [49.5, 2.15, -5.0]], // the crane starts on 'air'
      [1548, [52.4, 3.1, -5.3]],
      [1551, [56.3, 4.4, -6.0]],
      [1555, [63.2, 6.5, -7.0]],
      [1559, [67.6, 9.4, -10.5]],
      [1564, [69.75, 11.75, -14.6]],
      [1567, [70.0, 12.0, -15.0]], // past the cut: the move is nearly at rest (0.2 m, 2 degrees a frame) on 1565
    ],
    // creep velocity in and out (m a frame) so the path's speed is continuous at both ends
    v0 = PK[1][1].map((v, i) => (v - PK[0][1][i]) / (PK[1][0] - PK[0][0])),
    v1 = PK[7][1].map((v, i) => (v - PK[6][1][i]) / (PK[7][0] - PK[6][0])),
    pathAt = (f) => [0, 1, 2].map((i) => pchip(PK.map(([n, p]) => [n, p[i]]), f, v0[i], v1[i])),
    // The view after the tilt: yaw (0 = east, -90 = north) and pitch in degrees. The yaw only turns back toward the
    // roof once the camera is clear of its north-east corner (3 m or more), so the roof never fills the frame.
    // the swing is spread as evenly as the 17 frames allow (about 15 degrees a frame at the most), with the lens
    // widened by up to 9 degrees while it is fastest, so the street does not strobe past
    YK = [[1544, 0], [1548, -5], [1551, -21], [1555, -74], [1559, -131], [1563, -169], [1566, -175.5], [1567, -175.8]],
    QK = [[1544, -6.8], [1548, -9], [1551, -19], [1553, -24], [1555, -21], [1559, -16], [1564, -15.5], [1567, -15.6]],
    onGround = (x, z, h) => {
      const q = l(x, 0, z)
      return [q[0], G.terrainAt(q[0], q[2]) + h, q[2]]
    },
    streetG = onGround(-5, -30, 1.2), // Meiji-dori between the station and its junction with Miyamasu-zaka
    rib = l(58.8, 9.0, -5.4),
    himL = [59.3, 1.455, -3.75],
    ribsL = [53, 8.6, -4.5], // the ribs right overhead, where the opening looks up
    stop = fThe - 1 // the train comes to rest and the doors start to open one frame ahead of 'the'
  // The view on him: straight down the platform (yaw 0), so he stands right of centre with the train's tail on the
  // left, pitched so his face lands at virtual y 430 (hands about 500, feet about 590: clear of the caption band).
  const toHim = (p, fov) => {
    const up = Math.atan((himL[1] - p[1]) / (himL[0] - p[0])) - Math.atan(((480 - 430) / 480) * Math.tan((fov * D2) / 2))
    return [Math.cos(up), Math.sin(up), 0]
  }
  const dirOf = (yaw, pitch) => [Math.cos(pitch * D2) * Math.cos(yaw * D2), Math.sin(pitch * D2), Math.cos(pitch * D2) * Math.sin(yaw * D2)]
  const feet = feetFrom(fig, P, { pos: l(...PK[1][1]), at: l(...PK[1][1].map((v, i) => v + 10 * toHim(PK[1][1], 50)[i])), fov: 50 }, -1)
  return () => {
    const pL = pathAt(F),
      fovA = 50,
      tilt = ss5((F - 1526) / 7),
      // the opening view (inside the dissolve): up at the white ribs overhead; it tilts down onto him by 'up'
      up = norm(ribsL.map((v, i) => v - pL[i])),
      dA = slerp(up, toHim(pL, fovA), tilt),
      // after the tilt: from the aim on him into the yaw and pitch keys (blended over 1544-1548 so the hand-off is smooth)
      dB = dirOf(pchip(YK, F, 0, -0.25), pchip(QK, F, 0, -0.07)),
      hand = ss5((F - fAir) / 4),
      dir = F < fAir ? dA : yawPitch(toHim(pL, fovA), dB, hand),
      fov = F < fAir ? lerp(54, fovA, tilt) : lerp(fovA, 56, ss5((F - fAir - 4) / 14)) + 9 * Math.sin(Math.PI * clamp((F - fAir - 6) / 13)) ** 2
    const pos = l(...pL),
      at = l(...pL.map((v, i) => v + 10 * dir[i]))
    camera(pos, at, fov)
    // The glide: the tail of the last car comes in past the platform end (beside him) as the tilt lands, and eases
    // to rest at stop (constant braking: about 2 m in the last 8 frames, in view from 1532).
    const tail = TAIL + 0.03 * Math.max(0, stop - F) ** 2
    trainAt(st, w.train, tail - TRAIN_LEN, -7.4)
    w.train.userData.setDoors(ss5((F - fThe + 1) / 6))
    for (const c of cars) c.update(F)
    corner(TAG, 1 - ss5((F - 1531) / 8))
    // He looks down over the railing two frames ahead of 'air', so the look reads for six frames (1542-1547) before
    // the crane, starting on 'air', carries him out of the right edge.
    const down = F >= fAir - 2
    pose(fig, P, feet, {
      dir: down ? 1 : -1,
      em: faceAt([[1526, 'calm'], [fUp, 'smile'], [fAir - 2, 'eyepop']]),
      down: down ? 0.9 : 0,
      look: down ? 0.35 : 0.5,
      bend: down ? 0.14 : 0,
    })
    // Guards follow the subject through the move: the ribs, the train's tail, his face, the parapet corner the camera
    // sweeps over, then the street; each only while it is on screen above the caption band. His face is the subject
    // up to 'air' + 2; after that the crane leaves him out of the right edge on purpose.
    const seen = (p) => {
        const q = proj(...p)
        return q.z < 1 && q.x > 20 && q.x < 520 && q.y > 110 && q.y < 590
      },
      out = [],
      face = [P[0], P[1] + HEAD.face, P[2]],
      tailP = l(Math.min(tail, 61) - 1.2, 1.2, -6.2)
    if (F < 1535 && seen(rib)) out.push(guard('ribs', ...rib, 30))
    if (F >= 1527 && F < fAir + 2 && seen(tailP)) out.push(sightline(cam, 'train', tailP, 24, w.blockers))
    if (F <= fAir + 2 && seen(face)) out.push(sightline(cam, 'figure', face, 26, w.blockers))
    if (seen(streetG)) out.push(sightline(cam, 'traffic', streetG, 40, w.blockers))
    // Mid-swoop (between his face leaving and the street arriving) the subject is the view itself: the frame centre.
    if (!out.length) out.push(guard('view', ...pos.map((v, i) => v + 3 * (at[i] - v)), 30))
    return out
  }
}

// ---------- moved (1566-1598, hard cut) ----------
// The reverse: from the air just beyond the east end, 14 m from the onlooker at the railing (between two of its
// posts, so none runs through him), on a long lens looking west down the whole island under the ribs. The card
// faces the camera, so 'behind him' is played as the reverse angle with his eyes turned into the picture. A slow
// creep in. On "moved" his eyes go up and left, to where the empty
// dashed outline of the old station (the stock oldPlatform's footprint, 100 m by 18.5 m with its eave and ridge, on
// the old alignment at OLD_S, in the air at platform height) flickers into place beyond the far end, tagged; he shrugs.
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
    shrug = fMoved + 14,
    // Camera and aim moved south with him (+0.65 m) so he keeps his place in the frame.
    p0 = l(73, 2.3, -3.95),
    p1 = l(72.2, 2.3, -3.97),
    at = l(-100, -11.9, 2.85)
  trainAt(st, w.train, TAIL - TRAIN_LEN, -7.4)
  w.train.userData.setDoors(1)
  const feet = feetFrom(fig, P, { pos: p0, at, fov: 19 }, -1)
  return () => {
    // A creep that eases out to rest on 1598, the frame the dissolve to valley-end holds.
    const t = 1 - (1 - clamp((F - 1566) / 32)) ** 2
    camera(mixv(p0, p1, t), at, creep(19, 32 * t, 0.0012))
    // Before "moved" he is still looking down to the right, toward the train; on "moved" his eyes go up and to the
    // left, where the outline of the old station appears (dir -1 mirrors the card, so look moves the eyes left);
    // for the shrug he turns back to the camera, deadpan, then smug.
    const glance = F >= fMoved,
      shrugK = F >= shrug && F < shrug + 12,
      after = F >= shrug
    pose(fig, P, feet, {
      dir: glance ? -1 : 1,
      em: faceAt([[1566, 'calm'], [fMoved, 'puzzled'], [shrug, 'deadpan'], [shrug + 8, 'smug']]),
      look: after ? 0.12 : glance ? 0.9 : 0.35,
      down: after ? 0 : glance ? -0.5 : 0.35,
      tilt: shrugK ? 0.06 : 0,
      ...(shrugK ? ARMS.shrug : {}),
    })
    // The outline: two gable ends joined at the corners, flickering in from fMoved + 1 and steady from fMoved + 9.
    const a = sm(fMoved + 1, fMoved + 9),
      near = OLD.near.map((p) => proj(...p)),
      far = OLD.far.map((p) => proj(...p))
    ghost(far, a)
    for (let i = 0; i < 5; i++) ghost([near[i], far[i]], a)
    ghost(near, a)
    tagAt('old station, 1938–2019', OLD.ridge, { alpha: ss5((F - fMoved - 3) / 3), dy: -8 })
    return [sightline(cam, 'figure', [P[0], P[1] + HEAD.face, P[2]], 26, w.blockers), guard('outline', ...OLD.mid, 30)]
  }
}

// ---------- valley-end (1599-1633, dissolve 5 in) ----------
// At the east end of the island, behind the onlooker (on the right), looking east along the level viaduct to the
// tunnel mouth in the Miyamasu-zaka hillside; a slow push at eye height. On "didn't" he turns to the hill and looks
// up at it, just after a thin chalk line has started tracing the real ground (GSI terrain, terrainAt)
// north of the line, rising from the valley to the hill over the portal. The viaduct stays level: the chalk is the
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
  // from the left edge of the frame (s 88, inside the frame on every frame of the push) up the hillside beside
  // the portal and on along the level top of the hill (s -40), so the line shows the slope and the crest above it.
  const prof = []
  for (let s = 88; s >= -40; s -= 4) {
    const [x, z] = G.linePoint(s, 11)
    prof.push([x, G.terrainAt(x, z) + 0.15, z])
  }
  const feet = feetFrom(fig, P, { pos: pA, at: aimFor(pA, MOUTH, fovA, 400), fov: fovA }, -1)
  return () => {
    const k = cruise((F - 1599) / 34, 0.3),
      pos = mixv(pA, pB, k),
      fov = lerp(fovA, fovB, k)
    camera(pos, aimFor(pos, MOUTH, fov, 400), fov)
    // The shot itself lands on "valley" (the cut is wf('valley')); a flip inside the dissolve would not read, so he
    // turns to the hill and looks up at it in one move on "didn't", after the chalk has started up the slope.
    const up = F >= fDidnt
    pose(fig, P, feet, {
      dir: up ? -1 : 1,
      em: faceAt([[1599, 'calm'], [fDidnt, 'smile']]),
      look: up ? 1 : 0.25,
      down: up ? -1 : 0.1,
      tilt: up ? -0.12 : 0,
      bend: up ? -0.05 : 0,
    })
    // Chalk: drawn up the slope from 2 frames before "didn't" over 14 frames, held to the end. Every sample stays in
    // the frame and above the caption band through the whole push (checked at 1605 and 1633), so no point drops out.
    const pts = prof.map((p) => proj(...p)).filter((q) => q.z < 1 && q.y < 592 && q.x > 4 && q.x < 536)
    chalk(pts, ss5((F - fDidnt + 2) / 14), 1, '#fffdf2', 4)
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
