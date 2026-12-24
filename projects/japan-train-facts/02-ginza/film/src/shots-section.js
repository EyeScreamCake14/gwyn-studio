// The Subway on the Third Floor · group 'section': the side cross-section looking north (Shibuya left, Omotesando
// right, vertical ×20 over a sea-level datum). section-wide (503-694), section-run (695-891), section-portal
// (892-949). One onlooker (guide(), the film's one figure), scaled to BOARD_H board units on the board; his feet
// are planted on the drawn ground (stance/plant, or the walk phase matched to the distance travelled), except the
// deliberate skid down the Miyamasu-zaka slope. The car runs right to left (west) in every shot.
import { T, canvas, cam, camera, screen, fx, clamp, F, PI, sin, cos, I } from './world.js'
import { sightline } from './continuity.js'
import { wf, ss5, outC, lerp, faceAt, stance, plant, guide, COL, trapz } from './common.js'
import { sectionWorld, northView, datumCentre, surfaceY, trackY, xOf, dOf, TUBE_END_D, TUBE } from './section.js'

// ---------- shared pieces ----------
// The onlooker on the board: the same guide() figure, sole to hat top BOARD_H board units (70-110 allowed).
const BOARD_H = 110,
  RIG_H = 322 // the rig's height in actor units, with the bowler
function boardGuide() {
  const fig = guide()
  const S = BOARD_H / (RIG_H * fig.k)
  fig.o.scale.multiplyScalar(S)
  fig.k *= S // board units per actor unit, for stance() and plant()
  for (const s of fig.shadows) s.scale.multiplyScalar(S)
  return fig
}
function showFig(fig, on) {
  fig.o.visible = on
  for (const s of fig.shadows) s.visible = on && s.material.opacity > 0
}
// Face radius in board units; the rig's hip (140) and head centre (118.6 above the hip) in actor units.
const FACE_R = BOARD_H * 0.16,
  HIP_A = 140,
  HEAD_A = 118.6
// The face centre for a pose: the torso turns about the hip by `bend` degrees (forward = the facing side), the hip
// sits `crouch` actor units low, `hop` lifts the whole figure.
function faceW(fig, P, dir, bend = 0, crouch = 0, hop = 0) {
  const r = (bend * PI) / 180
  return [P[0] + dir * HEAD_A * sin(r) * fig.k, P[1] + (HIP_A - crouch + hop + HEAD_A * cos(r)) * fig.k, P[2]]
}
const ez = (a, b, f = F) => ss5((f - a) / (b - a))
const lin = (a, b, f = F) => clamp((f - a) / (b - a))
// Northward camera from framing parameters: centre x, frame width (board units), datum height as a fraction of the
// frame from the top, tilt in degrees.
const nv = (cx, width, frac, tilt) => northView(cx, datumCentre(width, frac), width, 18, tilt)
// Frame-centre height for a frame whose top edge is board height `top`.
const cyTop = (top, width) => top - (width * 8) / 9
// Solid meshes for sightline rays (Line2 ink lines and depth-only masks are not solids).
function solids(...roots) {
  const out = []
  for (const r of roots)
    r?.traverse((o) => {
      if (o.isMesh && !o.isLineSegments2 && o.material?.colorWrite !== false) out.push(o)
    })
  return out
}
const xy = (p) => screen(p[0], p[1], p[2]).slice(0, 2)
// Face radius in virtual px at a world point.
function faceR(P) {
  const [, y0] = screen(P[0], P[1], P[2]),
    [, y1] = screen(P[0], P[1] + FACE_R, P[2])
  return Math.max(6, Math.abs(y0 - y1))
}
// A small cartoon puff (white balls with an ink rim) bursting from a virtual-frame point; k 0..1.
function puff2(x, y, k, size = 1, seed = 0) {
  if (k <= 0 || k >= 1) return
  fx.push((c) => {
    c.save()
    const n = 8,
      e = outC(k)
    c.globalAlpha *= 1 - clamp((k - 0.45) / 0.55)
    c.fillStyle = '#ffffff'
    c.strokeStyle = COL.ink
    c.lineWidth = 2.2
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + seed * 0.7 + 0.3,
        d = size * (5 + 24 * e) * (0.8 + 0.1 * ((i * 7 + seed * 3) % 5)),
        r = size * (7 + 6 * sin(PI * Math.min(1, k * 1.4))) * (0.75 + 0.083 * ((i * 3) % 4))
      c.beginPath()
      c.arc(x + cos(a) * d, y + sin(a) * d * 0.7, r, 0, 2 * PI)
      c.fill()
      c.stroke()
    }
    c.restore()
  })
}
// A low dust puff (a few warm-grey balls rolling back along the ground) for a stamp, a landing or a skid.
function dust(x, y, k, size = 1, side = 0) {
  if (k <= 0 || k >= 1) return
  fx.push((c) => {
    c.save()
    const e = outC(k)
    c.globalAlpha *= 0.9 * (1 - clamp((k - 0.3) / 0.7))
    c.fillStyle = '#efe4cf'
    c.strokeStyle = 'rgba(32,25,42,0.7)'
    c.lineWidth = 1.6
    for (let i = 0; i < 5; i++) {
      const s = side || (i % 2 ? 1 : -1),
        dx = s * size * (4 + 16 * e) * (0.6 + 0.2 * i),
        r = size * (4 + 3 * e) * (1 - 0.1 * i)
      c.beginPath()
      c.arc(x + dx, y - r * 0.6 - size * 6 * e * (i % 3) * 0.3, r, 0, 2 * PI)
      c.fill()
      c.stroke()
    }
    c.restore()
  })
}
// The walk: the rig's own stride scaled by `gain` (the extra goes in opt.feet) and the walk phase for a travelled
// distance, so a planted foot keeps its ground point (the rig moves a planted foot back 0.79·1.3 actor units per
// unit of walk·21.65). The body stands on the lower of the two feet's ground points and the other foot is lifted
// onto its own ground, so on a slope the legs bend instead of stretching. d is the body's chainage, dir the facing
// (-1 = west, screen left). Returns the walk phase, the foot offsets and the body's ground height `base`.
const STEP = 0.79 * 1.3
function walking(fig, ground, d, dist, gain, dir) {
  const walk = dist / fig.k / (STEP * 21.65 * gain)
  const ft = [-1, 1].map((a) => {
    const w = I.stride(walk * 21.65, a, false),
      fxl = w.x * STEP * gain // the foot's local x in actor units (forward = +x)
    return { w, g: ground(d - dir * fxl * fig.k) } // screen x of the foot is P.x + dir·fxl·k, and d = 654 - x
  })
  const base = Math.min(ft[0].g, ft[1].g)
  return { walk, base, feet: ft.map(({ w, g }) => [(gain - 1) * w.x * STEP, (gain - 1) * w.y * 0.7 * 1.3 - (g - base) / fig.k]) }
}
// Rig foot offsets for two world sole points (the a = -1 foot first).
const soles = (fig, P, dir, a, b) => plant(fig, P, dir, [a, b])
// An arm array [wristX, wristY, elbowX, elbowY] whose ink-ball hand lands on a target given in feet coordinates
// (actor units, +y down, x already mirrored by dir), for a torso bent `bend` degrees with the hip `crouch` low.
// Same maths as the rig's handAt (shoulder at [33, SHOULDER_Y], arm arrays shifted by ARM_DY, hand ball 8.25 out).
const SY = 0.78,
  SHOULDER_Y = 8 * (1 - SY) - SY * 76,
  ARM_DY = SHOULDER_Y + 76
function reachArm([tx, ty], dir, bend, crouch) {
  const r = (bend * PI) / 180,
    bx = tx * dir,
    by = ty + HIP_A - crouch,
    X = bx * cos(r) + by * sin(r),
    Y = -bx * sin(r) + by * cos(r),
    dx = X - 33,
    dy = Y - SHOULDER_Y,
    L = Math.hypot(dx, dy),
    ux = dx / L,
    uy = dy / L,
    Lw = Math.min(70, L - 8.25),
    w = [33 + ux * Lw, SHOULDER_Y + uy * Lw],
    m = [(33 + w[0]) / 2 + uy * 10, (SHOULDER_Y + w[1]) / 2 - ux * 10]
  return [w[0], w[1] - ARM_DY, m[0], m[1] - ARM_DY]
}
const REST_R = [43, -12, 51, -46],
  REST_L = [-40, -9, -48, -43]
const mixArm = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)

// ---------- the board's walking ground near the portal ----------
// The portal's small road deck (section.js: hTop = max(surface at the headwall + 4, mouth top + 14), deck 6 thick,
// from 17 units west to 26 east of the headwall) is the ground the onlooker crosses before he hops off its west edge.
const HX = xOf(TUBE_END_D),
  H_TOP = Math.max(surfaceY(TUBE_END_D) + 4, trackY(TUBE_END_D) + TUBE.inside + 14),
  DECK_TOP = H_TOP + 6,
  DECK_E = dOf(HX + 26),
  DECK_W = dOf(HX - 17)
const walkY = (d) => (d >= DECK_E && d <= DECK_W ? Math.max(surfaceY(d), DECK_TOP) : surfaceY(d))
// The ground under his feet while he hurries along: a long stride reaches past the deck's west edge before the hop,
// and the walk stands the body on the lower foot, so beyond the edge the deck top carries on (the forward foot swings
// out over the drop) instead of the whole figure sinking 80 units behind the headwall.
const runY = (d) => (d > DECK_W ? DECK_TOP : walkY(d))

// ---------- the car (section-run and section-portal share one timeline) ----------
// At rest under the stamp (nose at CAR0), it rolls on 'Head', eases up to speed over CAR_R frames, bursts out of
// the mouth's west face (d 995.5) on 'pops', then slows a little toward the end of the board.
const CAR0 = 355,
  CAR_R = 24
const CAR_T0 = wf('Head', 'section-run'),
  CAR_POP = wf('pops', 'section-portal'),
  CAR_POPD = 996,
  CAR_V = (CAR_POPD - CAR0) / (CAR_POP - CAR_T0 - CAR_R / 2),
  CAR_DEC = (CAR_V - 4) / 54
function carNose(f) {
  if (f <= CAR_T0) return CAR0
  const t = f - CAR_T0
  if (t < CAR_R) {
    const s = t / CAR_R
    return CAR0 + CAR_V * CAR_R * (s ** 3 - s ** 4 / 2)
  }
  if (f <= CAR_POP) return CAR0 + CAR_V * (CAR_R / 2 + t - CAR_R)
  const q = f - CAR_POP
  return CAR_POPD + CAR_V * q - (CAR_DEC * q * q) / 2
}
const carRock = (stamp, f = F) => (f >= stamp ? 0.065 * Math.exp(-(f - stamp) / 7) * sin((f - stamp) * 0.8) : 0)

// ---------- the onlooker's route near Omotesando and down the slope (section-run and section-portal) ----------
// He pops in over the car at d1 on 'Omotesando,', stands for the stamp, hurries west ahead of the rolling car
// (run0 → run1, the walk at a long stride), crosses the portal deck, hops off its west edge (run1 → land) and skids
// down on his heels to the slope foot (land → stop), where the car passes over his head.
const R = { d1: 300, run0: CAR_T0 - 2, run1: 868, dRun: 1000, land: 878, dLand: 1024, stop: 903, dStop: 1100 }
const RUN_V = (R.dRun - R.d1) / (R.run1 - R.run0 - 6)
function route(f) {
  if (f < R.run0) return { d: R.d1, mode: 'stand' }
  if (f < R.run1) {
    // A 12-frame ease up to RUN_V (distance lost: 6 frames' worth).
    const t = f - R.run0,
      s = Math.min(1, t / 12),
      dist = t < 12 ? RUN_V * 12 * (s ** 3 - s ** 4 / 2) : RUN_V * (t - 6)
    return { d: R.d1 + dist, mode: 'run', dist, gain: 2.4 }
  }
  if (f < R.land) {
    // Off the deck's west edge: a small kick up and a fall to the slope.
    const t = (f - R.run1) / (R.land - R.run1),
      d = lerp(R.dRun, R.dLand, t),
      y0 = walkY(R.dRun),
      y1 = surfaceY(R.dLand),
      y = lerp(y0, y1, t) + 34 * sin(PI * t) * (1 - t * 0.35)
    return { d, y, mode: 'hop', t }
  }
  if (f < R.stop) {
    // The skid: speeds up down the steep part, then friction brings him to rest at the slope foot.
    const t = (f - R.land) / (R.stop - R.land),
      k = t < 0.4 ? 0.62 * (t / 0.4) ** 2 * 0.645 : 0.4 + 0.6 * (1 - (1 - (t - 0.4) / 0.6) ** 2),
      d = lerp(R.dLand, R.dStop, Math.min(1, k))
    return { d, mode: 'skid', t }
  }
  return { d: R.dStop, mode: 'stand' }
}
// The skid on his heels: the front (downhill) foot carries the body, the rear foot rides higher up the slope with
// the knee bent, and he leans back with his arms out. lean 0..1 scales the lean as he comes to rest.
function skidPose(fig, d, dir, lean = 1) {
  const P = [xOf(d), walkY(d + 7), -10],
    front = [xOf(d + 7), walkY(d + 7), -10],
    rear = [xOf(d - 6), walkY(d - 6), -10]
  const pose = { j: 1, dir, bend: -21 * lean, em: 'yell', left: [-78, -96, -64, -62], right: [80, -100, 64, -66] }
  pose.feet = soles(fig, P, dir, rear, front)
  return { P, pose }
}
// Heel dust along the skid path, drawn by both shots that show it.
function skidDust() {
  for (let s = R.land + 3; s <= Math.min(F, R.stop - 4); s += 4) {
    const q = route(s),
      [hx, hy] = xy([xOf(q.d + 8), walkY(q.d + 8), -10])
    dust(hx, hy, (F - s) / 12, 0.9, 1)
  }
}

// The hard cut in from the edge-on map at 503. The map's last frame is its painted sky with no clouds over its
// earth block's cut face; the section's own sky is paler near the datum. A card just behind the board repaints the
// map's sky (colours sampled from the map's frame 502, trimmed by skyMat.color so they render at the map's levels),
// then fades out while the section's clouds fade in. Below the datum the section's own soil is already in place and
// matches the map's cut face (cutBand, map.js earthBlock), so the cut changes nothing but the line's style.
function cutMatch(sec) {
  // [height on the card, colour]; the card sits at z -2000, 1.24x farther than the board from the 503 camera, so
  // these heights are the map frame's row offsets from the horizon times 2.58 units per output pixel. The stops
  // from 413 down follow the map dome's softened horizon ramp (map.js SKY_SOFT), the paler last 70 rows of sky
  // (blue tops out at 255 in the last 15 rows, about 2 levels under the map's horizon blue).
  const STOPS = [
      [1700, '#93a1e7'],
      [1392, '#94a6e7'],
      [619, '#a0b4ee'],
      [413, '#a8b9f1'],
      [258, '#aebff4'],
      [155, '#b5c3f7'],
      [103, '#b9c8f8'],
      [72, '#bdccfa'],
      [46, '#c1d0fd'],
      [26, '#c5d3ff'],
      [13, '#c5d5ff'],
      [5, '#c8d8ff'],
      [0, '#c8d8ff'],
      [-26, '#c3d6fb'],
      [-155, '#cfd9f5'],
      [-412, '#e6dde4'],
      [-928, '#ffe9be'],
      [-1200, '#ffe9be'],
    ],
    top = 1700,
    bot = -1200
  const c = canvas(4, 1024),
    q = c.getContext('2d'),
    g = q.createLinearGradient(0, 0, 0, 1024)
  for (const [y, col] of STOPS) g.addColorStop((top - y) / (top - bot), col)
  q.fillStyle = g
  q.fillRect(0, 0, 4, 1024)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  const opts = { transparent: true, depthWrite: false, fog: false, toneMapped: false },
    skyMat = new T.MeshBasicMaterial({ map: tex, ...opts }),
    card = new T.Mesh(new T.PlaneGeometry(40000, top - bot), skyMat)
  // The card rendered about 6, 5 and 2 levels brighter than the map's sky (134,154,213 against 129,149,211 on row
  // 300): a linear gain of about (0.956, 0.968, 0.988)^2.2 per channel brings it onto the map's levels.
  skyMat.color.setRGB(0.906, 0.931, 0.974)
  card.position.set(120, (top + bot) / 2, -2000)
  card.renderOrder = -3
  sec.objects.root.add(card)
  const clouds = []
  sec.objects.root.traverse((o) => o.isMesh && o.renderOrder === -5 && o.position.z === -2200 && clouds.push(o))
  return (f) => {
    const k = 1 - ss5((f - 506) / 24)
    skyMat.opacity = k
    card.visible = k > 0
    for (const o of clouds) o.material.opacity = 1 - k
  }
}

// The line on the cut. At 502 the edge-on map is a solid tan band (the map's board, rows 640.7-648 output) on the
// horizon, with its earth block's strata below; the section opens on the same picture: the soil block under the datum
// is already in place (enterLower 1) and the datum starts as the same tan band (the map board's 0.8-9.8 m under the
// paper, times 1.698 section units per map metre at the cut: see EARTH in shots-map.js). Over 506-514 the band thins
// up onto the datum and fades while the dashed ink datum fades in, as the ground rises.
const BAND = { top: -1.36, bottom: -16.64, color: '#f7d89e', fade: [506, 514] } // renders as the map's band, about 222,191,135
function cutBand(sec) {
  const g = new T.PlaneGeometry(5400, 1)
  g.translate(0, -0.5, 0) // top edge on y = 0, one unit tall: placed with position.y (top) and scale.y (height)
  const mat = new T.MeshBasicMaterial({ color: BAND.color, transparent: true, depthWrite: false, fog: false, toneMapped: false }),
    band = new T.Mesh(g, mat)
  band.position.z = 3 // in front of the strata (0.4) and the grain (1.4), just behind the datum line (4)
  band.renderOrder = 2
  band.userData.noAO = true
  sec.objects.root.add(band)
  // Returns the datum's opacity for frame f.
  return (f) => {
    const e = ss5((f - BAND.fade[0]) / (BAND.fade[1] - BAND.fade[0])),
      top = BAND.top * (1 - e),
      bottom = lerp(BAND.bottom, -2.6, e)
    band.position.y = top
    band.scale.y = Math.max(0.01, top - bottom)
    mat.opacity = 1 - e
    band.visible = e < 1
    return e
  }
}

// ---------- the shots ----------
export const shots = {
  // 503-694: the ground rises out of the datum; eased push to the Omotesando plateau for '32.3' (he bends to the
  // tape case and lets the bob drop from the surface); he dashes west to the plateau edge as the camera trucks left
  // and widens on '14.7' (tape B clacks home); he teeters at the edge, leans over and peers down the drop, then
  // vanishes in a puff (he pops in again near Omotesando in section-run).
  'section-wide': () => {
    const sec = sectionWorld()
    const matchCut = cutMatch(sec),
      cutLine = cutBand(sec)
    const fig = boardGuide()
    const shot = 'section-wide'
    const W = {
      omote: wf('Omotesando:', shot),
      n32: wf('32.3', shot),
      above: wf('above', shot),
      sea: wf('sea', shot),
      shib: wf('Shibuya,', shot),
      n14: wf('14.7', shot),
      metres: wf('metres.', shot, 1), // the second 'metres' (672); the first is at 569
    }
    // Sightline solids: the surface props and the painted sky card (the only solid already up at 503).
    const blockers = solids(sec.objects.props, sec.objects.root.getObjectByName('section sky card'))
    // Camera keys [frame, cx, width, frac, tilt]: level on the datum at 503 (y 480 exactly), eased push onto the
    // plateau landing just after '32.3' with the Omotesando dot right of centre (so its label's leader slants), a
    // creep, the truck left and widen landing just after '14.7', a creep.
    // The push lands at width 1050 (not the tightest 1000) so the Omotesando label fits in the sky between the top
    // safe line and the onlooker's hat while he dashes west under it.
    const CK = [
      [503, 120, 1500, 0.5, 0],
      [547, 413, 1050, 0.62, 3],
      [592, 401, 1035, 0.62, 3],
      [W.n14 + 4, -20, 1560, 0.58, 3],
      [694, -20, 1530, 0.58, 3],
    ]
    function view(f) {
      let i = 0
      while (i < CK.length - 2 && CK[i + 1][0] <= f) i++
      const a = CK[i],
        b = CK[i + 1],
        t = clamp((f - a[0]) / (b[0] - a[0])),
        k = i % 2 === 0 ? ss5(t) : t // segments 0 and 2 are eased moves, 1 and 3 linear creeps
      return nv(...[1, 2, 3, 4].map((j) => lerp(a[j], b[j], k)))
    }
    const truckK = (f) => ss5((f - CK[2][0]) / (CK[3][0] - CK[2][0]))
    // The onlooker: pops in beside tape A (after the ground is up, before '32.3'), bends to the case and lets the bob
    // go; dashes west to the plateau edge (RUN0 → RUN1), teeters, peers down the drop on '14.7', vanishes at VAN.
    const D_POP = -21,
      POP = W.omote + 16,
      REACH = [W.n32 - 10, W.n32 - 3],
      UNREACH = [W.n32 + 1, W.n32 + 9],
      RUN0 = W.above + 4,
      RUN1 = W.n14 - 5,
      D_EDGE = 815,
      VAN = W.metres + 12,
      dir = -1
    // The reach: the hand on the bob's hook over the case (case top 16 units over the surface, hook 5 above),
    // torso bent 50°, hip 25 actor units low.
    const BEND_R = 50,
      CROUCH_R = 25
    const P0 = [xOf(D_POP), surfaceY(D_POP), -10],
      ARM_R = reachArm([(xOf(0) - P0[0]) / fig.k, -(surfaceY(0) + 19 - P0[1]) / fig.k], dir, BEND_R, CROUCH_R)
    return () => {
      matchCut(F)
      const v = view(F)
      camera(v.pos, v.at, v.fov)
      // Tape A: the case sits on the surface from the dot's entrance; the bob leaves it one frame before '32.3' and
      // falls (gravity) to the datum: clack at n32 + 12. Tape B (less than half as long) falls for 9 frames and
      // clacks home on '14.7'; it is released once the truck has brought its case well inside the frame.
      const tA = clamp((F - (W.n32 - 1)) / 13) ** 2,
        tB = clamp((F - (W.n14 - 9)) / 9) ** 2
      // The soil under the datum is in place from the cut (the map's earth block shows the same strata at 502); the
      // ground above the datum rises out of it on 'The ground at Omotesando'.
      sec.set({
        enter: ez(503, 524),
        enterLower: 1,
        datum: cutLine(F),
        track: 0,
        tapeA: F >= W.omote - 2 ? Math.max(1e-4, tA) : 0,
        tapeB: tB,
        dotA: lin(W.omote - 2, W.omote + 4),
        litA: lin(W.n32 - 1, W.n32 + 3),
        dotB: lin(W.shib - 2, W.shib + 4),
        litB: lin(W.n14 - 1, W.n14 + 3),
      })
      sec.objects.portal.visible = true // the 1938 box portal in the cutting (the mouth is dark without the track)
      // Tags: each ground level with its number (Omotesando up and left of its dot so the leader slants away from
      // the tape and the onlooker; Shibuya in the soil face right of tape B, clear of the plateau edge where he
      // stands); the two scale notes on the soil face left of tape A; 'sea level' on the datum.
      const notes = lin(518, 524),
        ax = sec.at(sec.points.tapeATop()).x,
        nx = Math.min(270, ax - 52 - 118)
      // The Omotesando label: centre y 168 during the push and the dash (its box clears the top safe line and the
      // onlooker's hat as he runs under it), easing to 120 px above its dot as the frame widens.
      if (F >= W.n32 - 2) {
        const qa = sec.at(sec.points.dotA())
        sec.tag('Ground level at Omotesando station: 32.3 m above sea level · Norimono News', { dx: -200, dy: lerp(168, qa.y - 120, truckK(F)) - qa.y })
      }
      if (F >= W.n14 - 2) sec.tag('Ground level at Shibuya station: 14.7 m', { dx: 170, dy: 50 })
      sec.tag('vertical scale exaggerated ×20', { alpha: notes, screen: [nx, 430] })
      sec.tag('profile shape: GSI elevation data', { alpha: notes, screen: [nx, 455] })
      if (F >= W.sea - 2) sec.tag('sea level', { sx: 270 })
      // The onlooker.
      const guards = []
      // A cartoon zip start after the wind-up (3-4 frames up to speed), so he crosses the Omotesando label's leader
      // in a frame or two instead of lingering on it, and a longer ease into the teeter at the edge.
      const runK = trapz((F - RUN0) / (RUN1 - RUN0), 0.07, 0.2),
        d = lerp(D_POP, D_EDGE, runK),
        visible = F >= POP && F <= VAN
      let P = sec.surfacePoint(d)
      showFig(fig, visible)
      if (visible) {
        let pose = { j: 1, dir, em: 'calm' },
          bend = 0,
          crouch = 0
        const em = faceAt([
          [POP, 'eyepop'],
          [POP + 6, 'calm'],
          [REACH[0], 'determined'],
          [W.n32 + 12, 'joy'],
          [W.n32 + 22, 'smug'],
          [RUN0 - 4, 'determined'],
          [W.n14, 'eyepop'],
          [W.metres, 'worry'],
        ])
        if (F > RUN0 && F < RUN1) {
          // The dash: a long stride with the walk phase matched to the distance, leaning into it.
          const w = walking(fig, surfaceY, d, d - D_POP, 3, dir)
          P = [P[0], w.base, P[2]]
          bend = 12 * ez(RUN0, RUN0 + 6) * (1 - ez(RUN1 - 6, RUN1))
          pose = { ...pose, walk: w.walk, feet: w.feet, bend, em }
        } else if (F <= RUN0) {
          // Bends to the case, the hand on the bob's hook; lets the bob go on '32.3' and straightens; eyes follow the
          // bob down; joy on the clack. A small wind-up (lean back) just before the dash.
          const reach = ez(...REACH) * (1 - ez(...UNREACH)),
            windup = sin(PI * lin(RUN0 - 6, RUN0 + 1))
          bend = BEND_R * reach - 7 * windup
          crouch = CROUCH_R * reach
          pose = {
            ...pose,
            bend,
            hop: -crouch,
            down: F >= W.n32 - 1 && F < W.n32 + 16 ? 1 : 0.4 * reach,
            em,
            right: reach > 0.02 ? mixArm(REST_R, ARM_R, reach) : windup > 0.02 ? mixArm(REST_R, [20, -6, 44, -40], windup) : undefined,
            left: windup > 0.02 ? mixArm(REST_L, [-20, -4, -42, -38], windup) : undefined,
          }
        } else {
          // At the edge: teeters (arms windmilling) as he stops, then leans over and peers down the drop on '14.7',
          // a hand at his brow.
          const tt = F - RUN1,
            teeter = clamp(1 - tt / 9),
            ph = tt * 1.15,
            peer = ez(W.n14 + 2, W.n14 + 10)
          bend = 9 * sin(tt * 0.95) * teeter + 26 * peer
          const winL = [-82 + 18 * cos(ph), -100 + 26 * sin(ph), -62, -72],
            winR = [84 + 18 * cos(ph + 2.2), -100 + 26 * sin(ph + 2.2), 64, -74],
            brow = [24, -118, 70, -70]
          pose = {
            ...pose,
            bend,
            down: peer,
            look: 0.3 * peer,
            em,
            left: teeter > 0.01 ? mixArm(REST_L, winL, teeter) : undefined,
            right: mixArm(mixArm(REST_R, winR, teeter), brow, peer),
          }
        }
        if (!pose.walk) {
          pose.feet = plant(fig, P, dir, stance(fig, P, dir))
          if (crouch) for (const f of pose.feet) f[1] -= crouch
        }
        fig(P[0], P[1], P[2], pose)
        const face = faceW(fig, P, dir, bend, crouch)
        guards.push(sightline(cam, 'onlooker', face, faceR(face), blockers))
      }
      // The pop in and the vanish: a cartoon puff over the body.
      {
        const [px, py] = xy([P[0], P[1] + BOARD_H * 0.45, P[2]])
        puff2(px, py, (F - POP + 2) / 12, 1.7)
        puff2(px, py, (F - VAN + 2) / 12, 1.3, 3)
      }
      // Sightlines on the tapes for the whole review window (503-690).
      const pa = sec.points.tapeATop()
      guards.push(sightline(cam, 'tapes', [pa[0], pa[1] - 30, pa[2]], 10, blockers))
      if (tB > 0) {
        const pb = sec.points.tapeBTop()
        guards.push(sightline(cam, 'tapes', [pb[0], pb[1] * 0.5, pb[2]], 10, blockers))
      }
      return guards
    }
  },

  // 695-891: closer on the plateau near Omotesando; he pops in over the car on 'Omotesando,'; the ground cuts away
  // to the tunnel on "tunnel's"; bracket and tag on '8'; he stamps on 'down' and the car rocks; on 'Head' the car
  // rolls west and the camera trucks with it at the same locked scale (the ground line drops down the slope in frame
  // on 'falls away'); the wedge opens; he hurries ahead of the car, hops off the portal deck and skids down the slope
  // on his heels.
  'section-run': () => {
    const sec = sectionWorld()
    const fig = boardGuide()
    const shot = 'section-run'
    const W = {
      omote: wf('Omotesando,', shot),
      tunnels: wf("tunnel's", shot),
      eight: wf('8', shot),
      down: wf('down.', shot),
      head: wf('Head', shot),
      beneath: wf('beneath', shot),
      track: wf('track,', shot),
    }
    const props = solids(sec.objects.props),
      blockers = solids(sec.objects.props, sec.objects.portal)
    // Locked framing: width 540 (one board unit per overlay px), frame top at board y 935, so his face on the
    // plateau sits near y 200 and his feet on the slope stay above the caption band; a slow push to width 540
    // before 'Head', then the scale is locked and the camera trucks left: one monotone cubic through keys that keep
    // the car and the onlooker framed, with continuous speed (peak about 9 px a frame).
    const LOCK = 540,
      CY = cyTop(935, LOCK),
      STAMP = W.down,
      POP = W.omote // he appears on the word (the puff starts one frame before)
    // Before 'Head': a slow eased push (590 -> 540) drifting a little west, so on 'Head' the onlooker and the car
    // sit left of centre with room ahead of them (screen x about 230) and the bracket still in frame on the right.
    const C0 = 486,
      C1 = 394,
      C2 = -350
    const pre = (f) => {
      const k = ez(695, W.head, f)
      return { cx: lerp(C0, C1, k), w: lerp(590, LOCK, k) }
    }
    // From 'Head' the scale is locked and the camera trucks west: its speed eases up with the car (smoothstep over
    // 22 frames, starting on the car's first frame, never ahead of it), cruises at VC (between the car's 6.7 and his
    // 9.1 units a frame, so the car drifts only gently right in frame), then eases down to VE as he hops and skids.
    const TF0 = W.head,
      TF1 = TF0 + 22,
      TD0 = 866,
      TD1 = 891,
      VE = 4.5,
      L1 = TF1 - TF0,
      L2 = TD1 - TD0,
      VC = (C1 - C2 - (L2 * VE) / 2) / (L1 / 2 + (TD0 - TF1) + L2 / 2),
      ramp = (q) => q ** 3 - q ** 4 / 2 // the integral of smoothstep
    function cxAt(f) {
      if (f <= TF0) return pre(f).cx
      if (f <= TF1) return C1 - VC * L1 * ramp((f - TF0) / L1)
      const x1 = C1 - (VC * L1) / 2
      if (f <= TD0) return x1 - VC * (f - TF1)
      const x2 = x1 - VC * (TD0 - TF1)
      if (f <= TD1) {
        const q = (f - TD0) / L2
        return x2 - L2 * (VC * q + (VE - VC) * ramp(q))
      }
      return C2 - VE * (f - TD1)
    }
    return () => {
      const p = pre(F),
        width = F <= W.head ? p.w : LOCK,
        v = northView(cxAt(F), CY, width, 18, 3)
      camera(v.pos, v.at, v.fov)
      const nose = carNose(F)
      sec.set({
        // The schematic line draws itself from the Omotesando end just before the ground cuts away along it (it is
        // not in the dissolve from the 1938 wide, which has no track).
        track: ez(W.tunnels - 6, W.tunnels + 6),
        tunnelReveal: ez(W.tunnels - 2, W.tunnels + 10),
        bracket: ez(W.eight - 9, W.eight + 1),
        wedge: ez(W.beneath - 2, W.track + 7),
        dotA: 1,
        litA: 0,
        car: { d: nose, rock: carRock(STAMP), light: 1 },
      })
      sec.objects.portal.visible = true
      sec.tag('vertical scale exaggerated ×20', { screen: [270, 140] })
      const trackTag = ez(W.tunnels, W.tunnels + 4) * (1 - ez(W.head, W.head + 8))
      if (trackTag > 0) sec.tag('track: schematic', { at: () => sec.trackPoint(150, 4), alpha: trackTag })
      const tunnelTag = (F >= W.eight - 2 ? 1 : 0) * (1 - ez(W.head + 13, W.head + 19))
      if (tunnelTag > 0) sec.tag('tunnel: about 8 m down', { alpha: tunnelTag, dx: -104 })
      // The onlooker (not here until he pops in on 'Omotesando,').
      const r = route(F),
        dir = -1,
        visible = F >= POP
      showFig(fig, visible)
      let P = [xOf(r.d), r.y ?? walkY(r.d), -10],
        bend = 0,
        hop = 0
      let pose = { j: 1, dir, em: 'calm' }
      if (r.mode === 'run') {
        const w = walking(fig, runY, r.d, r.dist, r.gain, dir)
        P = [P[0], w.base, P[2]]
        bend = 10 * ez(R.run0, R.run0 + 8)
        pose = { ...pose, walk: w.walk, feet: w.feet, bend, em: faceAt([[R.run0, 'eyepop'], [W.head + 8, 'determined']]) }
      } else if (r.mode === 'stand') {
        // Over the car: glances ahead, looks down as the ground cuts away, stamps on 'down' (the front foot up, then
        // down hard) and watches the car rock.
        const lift = F < STAMP ? ez(STAMP - 10, STAMP - 4) * (1 - ez(STAMP - 3, STAMP)) : 0,
          slam = F >= STAMP - 1 && F < STAMP + 3 ? 1 : 0
        const feet = stance(fig, P, dir)
        bend = -8 * lift + 10 * slam
        pose = {
          ...pose,
          down: F >= W.tunnels ? 0.9 * ez(W.tunnels, W.tunnels + 4) : 0,
          look: F < W.tunnels ? 0.7 * ez(POP + 8, POP + 14) * (1 - ez(W.tunnels - 6, W.tunnels)) : 0,
          bend,
          em: faceAt([[POP, 'eyepop'], [POP + 6, 'calm'], [W.tunnels + 2, 'eyepop'], [W.eight, 'determined'], [STAMP + 4, 'smug']]),
          left: lift > 0.02 ? [-58, -40 - 30 * lift, -60, -60] : undefined,
          right: lift > 0.02 ? [60, -44 - 30 * lift, 62, -62] : undefined,
        }
        pose.feet = plant(fig, P, dir, feet)
        // The front foot (a = +1, the west one) comes up knee-high and slams down on 'down'.
        pose.feet[1] = [pose.feet[1][0] + 14 * lift, pose.feet[1][1] - 72 * lift]
        const [fxp, fyp] = xy(feet[1])
        dust(fxp, fyp, (F - STAMP + 1) / 12, 1.3)
      } else if (r.mode === 'hop') {
        pose = { ...pose, em: 'shock', hatLift: 26 * sin(PI * r.t), left: [-70, -120, -60, -80], right: [72, -118, 62, -80] }
        // Legs tucked a little in the air.
        pose.feet = [[-6, -14 * sin(PI * r.t)], [10, -20 * sin(PI * r.t)]]
      } else if (r.mode === 'skid') {
        const s = skidPose(fig, r.d, dir)
        P = s.P
        pose = s.pose
        bend = pose.bend
      }
      if (visible) fig(P[0], P[1], P[2], pose)
      // In the air off the deck: no contact shadow floating under his feet (the rig puts it at the anchor).
      if (r.mode === 'hop') for (const s of fig.shadows) s.visible = false
      // The pop in.
      {
        const [px, py] = xy([P[0], P[1] + BOARD_H * 0.45, P[2]])
        puff2(px, py, (F - POP + 2) / 12, 1.5, 5)
      }
      // Landing dust and a trail of heel dust down the slope.
      if (F >= R.land - 1) {
        const [lx, ly] = xy([xOf(R.dLand + 8), surfaceY(R.dLand + 8), -10])
        dust(lx, ly, (F - R.land + 1) / 12, 1.4)
        skidDust()
      }
      const guards = []
      if (visible) {
        const face = faceW(fig, P, dir, bend, 0, hop)
        guards.push(sightline(cam, 'onlooker', face, faceR(face), props))
      } else guards.push(sightline(cam, 'pop spot', [xOf(R.d1), surfaceY(R.d1) + BOARD_H * 0.5, -10], 30, props)) // where he pops in on 'Omotesando,'
      // The car: a sightline at its centre (the cut-away is open from "tunnel's"; review 787-892).
      if (F >= W.tunnels + 6) guards.push(sightline(cam, 'car', sec.carPoint('centre'), 14, blockers))
      return guards
    }
  },

  // 892-949: hard cut closer on the portal; the car bursts out into blue sky on 'pops' (puff); 'tunnel ends'; he
  // skids to rest at the slope foot, glances ahead (west), then double-takes up at the car passing over his head;
  // small push and a tilt up.
  'section-portal': () => {
    const sec = sectionWorld()
    const fig = boardGuide()
    const shot = 'section-portal'
    const W = { pops: wf('pops', shot), out: wf('out', shot), open: wf('open', shot), air: wf('air.', shot) }
    const props = solids(sec.objects.props),
      blockers = solids(sec.objects.props, sec.objects.portal)
    const TAKE = W.out + 11 // the double take, as the car is right over him
    // Frame top at board y 695 for width 360 (the centre stays put through the push), so after the tilt up his feet
    // stay above the caption band.
    const CY = cyTop(695, 360)
    return () => {
      // Small push (360 → 344) from the cut; the tilt up raises the aim 26 units without moving the camera.
      const width = lerp(360, 344, lin(892, 949)),
        base = northView(lerp(-400, -410, lin(892, 949)), CY, width, 18, 3),
        up = 26 * ez(TAKE - 2, TAKE + 18)
      camera(base.pos, [base.at[0], base.at[1] + up, base.at[2]], base.fov)
      const nose = carNose(F)
      sec.set({
        track: 1,
        tunnelReveal: 1,
        wedge: 1,
        dotA: 1,
        car: { d: nose, light: 1 },
        puff: lin(W.pops - 1, W.pops + 17),
      })
      sec.objects.portal.visible = true
      sec.tag('vertical scale exaggerated ×20', { screen: [150, 140] })
      if (F >= W.pops - 2) sec.tag('tunnel ends', { dx: -70, dy: -8 })
      // The onlooker.
      const r = route(F),
        dir = -1
      let P = [xOf(r.d), walkY(r.d), -10],
        pose,
        bend = 0,
        hop = 0
      if (r.mode === 'skid') {
        const s = skidPose(fig, r.d, dir, 1 - lin(R.stop - 6, R.stop))
        P = s.P
        pose = s.pose
        bend = pose.bend
      } else {
        // At rest: glances ahead (west), then the double take: eyes up, head back, the hat pops.
        const take = ez(TAKE - 1, TAKE + 3)
        hop = F >= TAKE && F < TAKE + 7 ? 30 * sin((PI * (F - TAKE)) / 7) : 0
        pose = {
          j: 1,
          dir,
          look: F >= W.out - 1 && F < TAKE ? 1 : 0,
          down: -1 * take,
          tilt: -14 * take,
          hatLift: F >= TAKE ? 40 * sin(PI * clamp((F - TAKE) / 12)) : 0,
          hop,
          em: faceAt([[R.stop, 'blink'], [R.stop + 2, 'calm'], [W.out, 'deadpan'], [TAKE, 'eyepop'], [W.air - 1, 'shock']]),
        }
        pose.feet = plant(fig, P, dir, stance(fig, P, dir))
      }
      fig(P[0], P[1], P[2], pose)
      if (F >= R.stop - 1) {
        const [sx, sy] = xy([xOf(R.dStop + 4), surfaceY(R.dStop + 4), -10])
        dust(sx, sy, (F - R.stop + 1) / 12, 1.4, 1)
      }
      skidDust()
      const face = faceW(fig, P, dir, bend, 0, hop)
      const guards = [sightline(cam, 'onlooker', face, faceR(face), props)]
      // The car's sightline while it is in frame (it leaves frame left just before the dissolve to the viaduct).
      const cc = sec.carPoint('centre')
      if (screen(cc[0], cc[1], cc[2])[0] > 40) guards.push(sightline(cam, 'car', cc, 14, blockers))
      return guards
    }
  },
}
