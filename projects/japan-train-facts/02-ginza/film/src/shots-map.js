// The Subway on the Third Floor · shots for group 'map': the wide real map (Omotesando to Shibuya) that tips on
// its side into the cross-section, and the close station map where the old terminus slides 130 m east.
// Every timed event is tied to a word onset (wf), leading it by 0-2 frames.
import { T, F, PI, clamp, s, fx, I, camera, cam, screen } from './world.js'
import { wideMap, stationMap, P, tag, dot, leader, pin, bracket, furniture, attribution, faceAlpha, COL as MAPCOL } from './map.js'
import { wf, ease, corner, guide, ARMS, faceAt, lerp, mixv, ss5, outC, trapz, snap, guard, stance, plant } from './common.js'

// ---------- small helpers ----------
const W = (w, n = 0) => wf(w, 'map', n),
  WS = (w, n = 0) => wf(w, 'station-map', n)
// Piecewise camera track over arrays of numbers: keys [frame, values[], easing of the segment that starts here]
// ('lin' creep, 'out' stop-dead reveal, 'in' accelerate away, anything else smootherstep).
function track(keys, f = F) {
  let i = 0
  while (i < keys.length - 1 && keys[i + 1][0] <= f) i++
  const a = keys[i],
    b = keys[i + 1]
  if (!b || f <= a[0]) return a[1].slice()
  const t = (f - a[0]) / (b[0] - a[0]),
    e = a[2],
    k = e === 'lin' ? t : e === 'out' ? outC(t) : e === 'in' ? t * t * t : typeof e === 'function' ? e(t) : ss5(t)
  return a[1].map((v, j) => v + (b[1][j] - v) * k)
}
const fade = (a, b, f = F) => clamp((f - a) / (b - a))

// ---------- the wide map: 'One stop back ... Now tip the map on its side.' ----------
// The onlooker is the film's one figure (guide(), the same coat and hat), scaled up into a game piece standing on
// the board: a cartoon conceit, about 220 map metres tall, so he reads at 1-2.4 m per output pixel.
const BIG = 122,
  FIG_H = 1.455 * BIG, // face centre above the soles (map metres)
  HEAD_R = 0.3 * BIG, // head radius (map metres)
  FACE_HIP = FIG_H - 140 * 0.74 * 0.0076 * BIG // face centre above the hip (the rig's hip is 140 actor units up)
const L = Math.log
// Fade a label as its anchor nears a frame edge, so labels never hang half off the frame.
function inside(q, m = 40) {
  if (!q || q.z > 1) return 0
  return clamp(Math.min(q.x - 10, 530 - q.x, q.y - 120, 610 - q.y) / m)
}
// The hard cut to the cross-section at 503: the map lands edge-on in the view EARTH.view at EARTH.mPerPx (camera
// level, the board's edge on the frame's centre row), and section-wide opens level on the datum framing
// EARTH.sectionWidth board units centred on x EARTH.sectionX (shots-section.js, CK[0]). The map's earth block
// (map.js earthBlock) paints its cut face to land on the section's soil pixel for pixel at that cut.
const EARTH = { view: [300, -150], mPerPx: 2.4, sectionX: 120, sectionWidth: 1500, depth: 1400 }
function mapShot() {
  const m = wideMap({ backdrop: 'sky', earth: EARTH })
  const fig = guide()
  fig.o.scale.multiplyScalar(BIG)
  fig.k *= BIG
  for (const sh of fig.shadows) sh.scale.multiplyScalar(BIG)
  const sprite = fig.o,
    contact = fig.shadows[0]
  // The map scene renders without post (a plain render, no cast-over pass): draw the card after the map's
  // transparent layers (render order up to 8.5) and keep its drawn colours (no tone mapping), as the cast-over pass
  // does in the other shots.
  sprite.renderOrder = 21
  contact.renderOrder = 20
  for (const o of [sprite, contact]) {
    o.material.toneMapped = false
    o.material.transparent = true
    o.material.needsUpdate = true
  }
  const contactBase = contact.material.opacity
  const FEET_Y = 6 // soles just above the line ribbons (4.6 m)
  // Word frames.
  const fOmote = W('Omotesando'),
    fHigh = W('high'),
    fGround = W('ground'),
    fShibuya = W('Shibuya'),
    fBottom = W('bottom'),
    fValley = W('valley'),
    fRivers = W('rivers'),
    fMeet = W('meet'),
    fTip = W('tip'),
    LANDED = 499, // the board is edge-on from here to the cut (502), level camera, edge line on y 480
    // He heaves on 'tip' and keeps pushing through the strain (470) as the board starts over; from RIDE0 he rides
    // it, thrown back and clutching his hat, and on 'side.' he leaves in a puff (first visible on PUFF: the pop cue).
    RIDE0 = W('on', 1) + 1, // 473 (the second 'on', in 'on its side'), after the strain (470)
    PUFF = W('side') // 481
  const OM = P.omotesando,
    SH = P.shibuya,
    HOME = [OM[0] + 62, OM[1] + 18]
  // Where his slide ends: on the line, just short of the old terminus, his left shoulder against the Shibuya pin.
  const kStop = 1 - 30 / m.line.length
  // Camera: [cx, cz, log m/px] for square-on views; the swing tips it from top-down to level, looking north.
  const C0 = [800, -590, L(0.72)], // close over Omotesando as the crane comes up out of the street
    C1 = [695, -509, L(1.6)], // the Omotesando end
    // The whole route (both ends and their labels inside the frame). Centred 40 m south of the builder's -200 so the
    // Shibuya pin and its label sit higher, clear of the caption band (the frame's south edge stays inside the board).
    C2 = [306, -160, L(2.3)],
    C3 = [30, -32, L(1.05)], // the valley (the tested [30, -60] moved 28 m south, for the same reason)
    C4 = [EARTH.view[0], EARTH.view[1], L(EARTH.mPerPx)] // the tip: the route across the frame, Shibuya left, Omotesando right
  const PAN0 = fGround + 4, // he turns to peer on 'ground.' (328); 5 frames on, the camera follows his look down-left
    PAN1 = fShibuya + 1,
    // The plan's push toward the valley on 'valley': it starts on the word (lead 2) as the valley glow comes up and
    // settles on 'rivers' (lead 2), as the rivers start to draw.
    PUSH0 = fValley - 2,
    PUSH1 = fRivers - 2
  const camKeys = [
    [264, C0, 'out'],
    [294, C1, 'lin'],
    [PAN0, [C1[0] - 12, C1[1] + 10, L(1.5)], null], // a slow push-in creep (0.15 % a frame) while he settles in
    [PAN1, C2, 'lin'],
    [PUSH0, [C2[0] - 6, C2[1] + 4, L(2.12)], null], // push-in creep (0.2 % a frame) while the line draws
    [PUSH1, C3, 'lin'],
    [fTip, [C3[0] - 3, C3[1] + 2, L(0.99)], null],
  ]
  // The rivers: the trickle (423) to the confluence (433, a frame before 'meet.'). Each thread's reach outside the
  // valley framing (C3, reached on 423 and then a slow creep) is laid unseen at the start: RIV_IN holds the fraction
  // of each thread's length at which it first enters that frame.
  const RIV0 = fRivers - 2,
    RIV_MEET = fMeet - 1,
    mpx3 = Math.exp(C3[2]),
    inC3 = ([x, z]) => Math.abs(x - C3[0]) <= 360 * mpx3 && Math.abs(z - C3[1]) <= 640 * mpx3,
    RIV_IN = ['shibuya', 'uda'].map((name) => {
      const t = m.rivers.threads[name].userData
      let k = 0
      while (k < 1 && !inC3(t.point(k))) k += 0.001
      return [name, Math.max(0, k - 0.002)]
    })
  return () => {
    // ----- camera -----
    const base = track(camKeys)
    let v,
      ks = 0
    if (F < fTip) v = m.view([base[0], base[1]], Math.exp(base[2]))
    else {
      // On 'tip': the swing (top-down to edge-on, landing at 502) with a pull back to the whole route that leads it
      // a little, so the near-top-down part stays inside the board and the route spans the frame by mid-swing.
      ks = trapz((F - fTip) / (LANDED - fTip), 0.3, 0.3)
      const kp = trapz((F - fTip) / (LANDED - 6 - fTip), 0.3, 0.4),
        c = mixv(base, C4, kp)
      v = m.swing([c[0], c[1]], Math.exp(c[2]), ks)
    }
    camera(v.pos, v.at, v.fov, v.roll ?? 0)
    // Through the swing: the attribution and 'today's streets' stay while the map is readable (faceAlpha's default);
    // the names and source tags clear first (full to about 68 degrees, frame 471, gone by 38 degrees, 481), with the
    // pins and the pencil (gone by about 37 degrees, 481), so nothing piles up on the board as it goes edge-on.
    const read = F < fTip ? 1 : faceAlpha(m),
      readL = F < fTip ? 1 : faceAlpha(m, 0.62, 0.93),
      readP = F < fTip ? 1 : faceAlpha(m, 0.6, 0.88)
    // ----- layers -----
    m.opacity('high', 0.92 * ease(fHigh - 2, 8))
    m.opacity('low', ease(fValley - 2, 7))
    // The rivers draw on 'rivers': each thread's reach above the frame edge is laid at once (unseen) on the trickle
    // (423), so the visible threads start drawing in at the edges on 424 and meet at the confluence on 433, a frame
    // before 'meet.' (434); the single river below the confluence then runs on to 437.
    const riv = clamp((F - RIV0) / (RIV_MEET - RIV0))
    m.opacity('rivers', F >= RIV0 ? 1 : 0)
    for (const [name, e] of RIV_IN) m.rivers.threads[name].userData.grow(e + (1 - e) * riv)
    m.rivers.threads.below.userData.grow(clamp((F - RIV_MEET) / 4))
    m.rivers.width(1)
    // The land beyond the board hazes in as the camera leaves top-down (before its far edge can enter the frame).
    m.haze(s(0.04, 0.18, ks))
    // The lines fade out near the board's far edges once the swing is under way (from 469; full by 474, before the
    // north edge enters the top of the frame on 476), so the top-down framings, which run within 300 m of the west
    // and east edges, keep every line to the edge.
    m.edges(s(0.14, 0.32, ks))
    // The line draws from 'Shibuya?' to 'bottom': dashed in the tunnel under Aoyama-dori, solid from the portal.
    const lk = s(0, 1, clamp((F - (fShibuya + 1)) / (fBottom - 4 - fShibuya)))
    m.line.progress(lk).width(lerp(1, 0.8, ease(PUSH0, PUSH1 - PUSH0)))
    // ----- overlays -----
    attribution(read, { y: 134, size: 12 })
    tag2("today's streets", 270, 156, read)
    furniture(1, { x: 112, y: 150, metres: 100 })
    const pinOm = (F - (fOmote - 6)) / 5,
      BUMP = fTip - 10,
      // the pin squashes again when he slides into it (1..1.7 is the pin's squash and settle)
      pinSh = F >= BUMP && F < BUMP + 5 ? 1 + 0.7 * ((F - BUMP + 1) / 5) : (F - (fShibuya - 7)) / 5
    const qOm = m.at(OM),
      qSh = m.at(SH)
    pin(OM, pinOm, { alpha: readP })
    if (pinOm >= 1) {
      const a = readL * inside(qOm, 60)
      tag('Omotesando', OM, { dx: -18, dy: -40, align: 'right', size: 21, alpha: a })
      tag('(1938: Aoyama Rokuchome)', OM, { dx: -18, dy: -17, align: 'right', size: 15, fill: '#fff3d6', alpha: a })
    }
    pin(SH, pinSh, { alpha: readP })
    // Centred under its pin: to the left it ran to the frame's left edge in the whole-route and valley framings, and
    // the line, the onlooker and the rivers take the space above and to the right.
    if (pinSh >= 1) tag('Shibuya', SH, { dx: 0, dy: 25, size: 21, alpha: readL * inside(qSh, 30) })
    // Pencil head while the line draws.
    if (lk > 0 && lk < 1) dot(m.line.point(lk), { r: 5, color: MAPCOL.orange, alpha: readP })
    // Road tags: Aoyama-dori from the Shibuya pin's landing (full on 355) while the dashed tunnel draws under it, held
    // 1.5 s until the push to the valley carries it off the right edge (about 399); Miyamasu-zaka where the line comes
    // out on the slope (full 383-430); both retire before he slides down past them.
    const road = { size: 15, fill: '#fff3d6', dy: 0 },
      roadsOff = 1 - ease(fMeet - 4, 6)
    tag('Aoyama-dori', P.aoyamaDori, { ...road, along: [P.miyamasuUe, P.omotesando], side: -17, alpha: readL * roadsOff * ease(fShibuya - 2, 4) * inside(m.at(P.aoyamaDori)) })
    tag('Miyamasu-zaka', P.miyamasuZaka, { ...road, along: [P.miyamasuShita, P.miyamasuUe], side: -15, alpha: readL * roadsOff * ease(fBottom - 6, 6) * inside(m.at(P.miyamasuZaka)) })
    // The rivers: schematic dashed threads (they run largely in culverts today), tagged beside the Shibuya River.
    if (F >= RIV0) {
      const RT = [-26, -368],
        a = readL * ease(fRivers - 4, 4) // full on 'rivers' (425) and held 1.5 s, to 471
      tag('rivers (schematic)', RT, { dx: 14, dy: -8, size: 15, align: 'left', fill: '#d8ecff', alpha: a })
      tag('Nikkenren, ACe 2015', RT, { dx: 14, dy: 15, size: 13, align: 'left', alpha: a })
    }
    // ----- the onlooker -----
    const out = []
    const P0 = actOnlooker(F, { fig, m, HOME, kStop, fOmote, fHigh, fGround, fShibuya, fMeet, fTip, RIDE0, PUFF })
    const alpha = P0.alpha
    sprite.material.opacity = alpha
    contact.material.opacity = contactBase * alpha
    // His exit on 'side.': a puff over his body (centred on his chest), anchored where he
    // stood; he is gone from its second frame.
    if (F >= PUFF && F < PUFF + 12) {
      const up = new T.Vector3(0, 1, 0).applyQuaternion(camQ()),
        b = m.world(P0.at, FEET_Y).addScaledVector(up, FIG_H * 0.65),
        [px, py] = screen(b.x, b.y, b.z)
      puff(px, py, (F - PUFF + 1) / 12, 1.6, 2)
    }
    // His face is guarded whenever he is meant to be seen: at Omotesando until the push to the valley carries him
    // off the right edge, and from his slide into the valley frame until the puff takes him on 'side.'.
    if (P0.at && alpha > 0.5) {
      // Face: the card faces the camera, so the face sits FIG_H above the soles along the camera's up.
      const up = new T.Vector3(0, 1, 0).applyQuaternion(camQ()),
        w = m.world(P0.at, FEET_Y),
        // The face swings forward and down with the lean (it sits FACE_HIP above the hip, about which he bends).
        rb = (P0.bend * PI) / 180,
        right = new T.Vector3(1, 0, 0).applyQuaternion(camQ()),
        fc = w.clone().addScaledVector(up, FIG_H - FACE_HIP * (1 - Math.cos(rb))).addScaledVector(right, P0.dir * FACE_HIP * Math.sin(rb)),
        r = HEAD_R / (m.scale(P0.at) * (720 / 540)),
        g = guard('face', fc.x, fc.y, fc.z, Math.max(8, r)),
        entering = F >= fMeet && F < fMeet + 12 && g.x + g.r > 528 // still coming in past the right edge
      // Guarded wherever the whole head is in frame (it is carried off the right edge by the push to the valley,
      // and comes back in past the right edge on his slide).
      const inFrame = g.x + g.r <= 528 && g.x - g.r >= 12 && g.y - g.r >= 12
      if (inFrame && !entering) out.push(g)
    }
    // The object of attention for each beat.
    if (F >= fOmote - 1 && F < PAN0) out.push(guard('omotesando pin', ...xyz(m, OM, 30), 18))
    // The Shibuya pin stays the subject through the push to the valley, until the confluence takes over on 'valley'.
    if (F >= fShibuya - 1 && F < fValley) out.push(guard('shibuya pin', ...xyz(m, SH, 30), 18))
    if (F >= fValley && F < fTip) out.push(guard('confluence', ...xyz(m, P.confluence, 3), 14))
    // Through the swing the board itself is the subject: the line's mid-point, and at the end the edge line.
    if (F >= fTip) out.push(guard('board', ...xyz(m, m.line.point(0.6), 3), 6))
    return out
  }
}
const camQ = () => cam.quaternion
const mixArm = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
// A small cartoon puff (white balls with an ink rim) bursting from a virtual-frame point, k 0..1: the same puff he
// leaves by in the cross-section (shots-section.js puff2).
function puff(x, y, k, size = 1, seed = 0) {
  if (k <= 0 || k >= 1) return
  fx.push((c) => {
    c.save()
    const n = 8,
      e = outC(k)
    c.globalAlpha *= 1 - clamp((k - 0.45) / 0.55)
    c.fillStyle = '#ffffff'
    c.strokeStyle = MAPCOL.ink
    c.lineWidth = 2.2
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + seed * 0.7 + 0.3,
        d = size * (5 + 24 * e) * (0.8 + 0.1 * ((i * 7 + seed * 3) % 5)),
        r = size * (7 + 6 * Math.sin(PI * Math.min(1, k * 1.4))) * (0.75 + 0.083 * ((i * 3) % 4))
      c.beginPath()
      c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, r, 0, 2 * PI)
      c.fill()
      c.stroke()
    }
    c.restore()
  })
}
const xyz = (m, p, lift) => {
  const w = m.world(p, lift)
  return [w.x, w.y, w.z]
}
function tag2(text, x, y, alpha = 1, size = 13) {
  if (alpha <= 0) return
  fx.push((c) => {
    I.fade(alpha)
    I.label(text, x, y, text.length * size * 0.6 + 20, size, '#ffffff', 4, MAPCOL.ink)
    I.end()
  })
}
// A two-handed push: both arms straight out ahead at shoulder height in the picture while the body leans B degrees
// into it. In the torso's turned frame that direction is tilted up by B. The near (right) arm reaches from its
// shoulder; the far (left) arm crosses the chest to put its hand just below the near one (two palms on). reach 0..1
// brings the arms up from bent (elbows low) to full stretch. Arm arrays are [wristX, wristY, elbowX, elbowY].
function pushArms(B, reach) {
  const r = (B * PI) / 180,
    u = [Math.cos(r), -Math.sin(r)],
    n = [Math.sin(r), Math.cos(r)],
    L = 48 + 24 * reach,
    bendE = 17 - 7 * reach,
    S = [33, -76],
    W = [S[0] + L * u[0], S[1] + L * u[1]],
    E = [S[0] + 0.5 * L * u[0] + n[0] * bendE, S[1] + 0.5 * L * u[1] + n[1] * bendE],
    S2 = [-32, -76],
    W2 = [W[0] - 6 * u[0] + 14 * n[0], W[1] - 6 * u[1] + 14 * n[1]],
    E2 = [(S2[0] + W2[0]) / 2 + n[0] * (bendE + 6), (S2[1] + W2[1]) / 2 + n[1] * (bendE + 6)]
  return { right: [W[0], W[1], E[0], E[1]], left: [W2[0], W2[1], E2[0], E2[1]] }
}
// The onlooker on the board: where he stands, his pose for this frame, and his opacity. Poses change on words.
function actOnlooker(f, o) {
  const { fig, m, HOME, kStop, fOmote, fHigh, fGround, fShibuya, fMeet, fTip, RIDE0, PUFF } = o
  const FEET_Y = 6
  // Slide: off frame he is carried along the line from Omotesando; he comes into the valley frame at about k 0.5
  // (436) and slides down Miyamasu-zaka on his heels, faster and faster, until the Shibuya pin stops him (BUMP).
  const S0 = fMeet - 2, // 432: leaves Omotesando (off frame)
    SIN = fMeet + 2, // 436: enters the valley frame
    BUMP = fTip - 10 // 448: stops dead against the pin
  let at,
    pose = { j: 1, dir: -1, em: 'calm' },
    alpha = 1
  if (f < S0) {
    at = HOME
    // Hands on hips at Omotesando; a glance at the pin as it lands; smug on 'high ground'; on 'ground.' he turns
    // down-left toward Shibuya and peers (leaning in) while the camera follows his look.
    const turn = fGround - 1 // 328, on 'ground.' (329)
    pose = {
      j: 1,
      dir: f < turn ? 1 : -1,
      em: faceAt([[264, 'calm'], [fOmote - 1, 'smile'], [fHigh - 1, 'smug'], [turn, 'puzzled'], [fShibuya, 'eyepop'], [fShibuya + 10, 'puzzled']]),
      ...(f < turn ? { pose: 'hips' } : ARMS.peer),
      look: f < fOmote - 1 ? 0 : f < turn ? -0.8 : -1,
      down: f < turn ? 0.3 : 0.6,
      bend: f < turn ? 0 : 14 * ss5((f - turn) / 5),
      tilt: f >= fHigh - 1 && f < turn ? -5 : 0,
    }
  } else if (f < BUMP) {
    const t = clamp((f - S0) / (BUMP - S0)),
      // k 0 -> 0.5 off frame (432-436), then 0.5 -> kStop accelerating (heels skidding down the slope)
      kin = (SIN - S0) / (BUMP - S0),
      k = t < kin ? 0.5 * (t / kin) : 0.5 + (kStop - 0.5) * (0.35 * ((t - kin) / (1 - kin)) + 0.65 * ((t - kin) / (1 - kin)) ** 2)
    at = m.line.point(k)
    // Heels first, leaning back against the slide, arms out for balance; the front foot reaches ahead.
    pose = { j: 1, dir: -1, em: 'eyepop', left: [-90, -74, -60, -82], right: [92, -96, 62, -88], bend: -18, look: -1, feet: [[0, 0], [10, -6]] }
  } else {
    at = m.line.point(kStop)
    // The bump (448): feet stop dead and the body lurches on and comes back (448-454). On 452 he spins round to
    // face east, up the line he slid down, and steps his back foot out (452-456) as both arms come up; the palms
    // land at full stretch on 457 and he heaves on 'tip' (458), leaning hard into it and straining, sweating, as
    // the board goes over.
    const lurch = Math.sin(PI * clamp((f - BUMP) / 6)) * (1 - clamp((f - BUMP) / 6)) * 22,
      turnAt = fTip - 6, // 452
      palms = fTip - 1 // 457
    if (f < turnAt) pose = { j: 1, dir: -1, em: 'eyepop', bend: lurch, look: -1, left: [-60, -40, -60, -60], right: [70, -50, 55, -66] }
    else {
      const reach = ss5((f - turnAt) / (palms - turnAt)),
        step = ss5((f - turnAt) / 4),
        heave = f >= fTip ? 5 * ss5((f - fTip) / 4) + 1.6 * Math.sin((f - fTip) * 0.95) * clamp((f - fTip) / 5) : 0,
        B = 8 + 28 * reach + heave,
        push = pushArms(B, reach),
        // He rides the board over: from RIDE0 the ground going over throws him back off his push (feet still where
        // they were planted), the near hand clamps his hat on and the far arm flails for balance, until the puff.
        rk = ss5((f - RIDE0) / 5),
        wob = Math.sin((f - RIDE0) * 0.9),
        rideR = [14, -140, 54, -101],
        rideL = [-92, -92 + 14 * wob, -64, -66 + 6 * wob]
      pose = {
        j: 1,
        dir: 1,
        em: faceAt([[turnAt, 'determined'], [RIDE0 + 1, 'eyepop'], [RIDE0 + 5, 'yell']]),
        right: mixArm(push.right, rideR, rk),
        left: mixArm(push.left, rideL, rk),
        bend: lerp(B, -22 + 3 * wob, rk),
        look: 1,
        down: lerp(0.25, -0.2, rk),
        feet: [[-34 * step, -10 * Math.sin(PI * step)], [0, 0]],
        sweat: f >= fTip + 2 ? clamp((f - fTip - 2) / 14) : 0,
      }
    }
    // Full strength until the puff covers him (PUFF, on 'side.'); gone from the puff's second frame.
    alpha = f <= PUFF ? 1 : 0
  }
  if (alpha > 0.001) {
    const w = m.world(at, FEET_Y)
    fig.o.visible = true
    fig(w.x, w.y, w.z, pose)
  } else fig.o.visible = false
  fig.shadows[0].visible = alpha > 0.001
  return { at, alpha, bend: pose.bend ?? 0, dir: pose.dir ?? 1 }
}

// ---------- the station map: 'Today's Ginza Line station sits about 130 metres east, right over Meiji-dori.' ----------
// Today's streets around Shibuya station, north up. The old terminus dot (on the old alignment, 130 m west of the
// 2020 platform) has the bracket drawn on '130'; on 'east' it lifts and slides east along the tracks, and on
// 'Meiji-dori' it lands on the road with a thunk as the road is named.
function stationShot() {
  const m = stationMap({ backdrop: 'sky' })
  const f130 = WS('130'),
    fEast = WS('east'),
    fMeiji = WS('Meiji-dori')
  const LIFT0 = fEast - 2, // 1463: the dot lifts off
    LAND = fMeiji - 2, // 1496: it lands over Meiji-dori
    MD_AT = [-9, -64] // a point on Meiji-dori's centre line, north of the 2020 station
  return () => {
    // Slow push from the tested close framing to the tested push framing (eased in under the dissolve).
    const k = trapz((F - 1410) / (1498 - 1410), 0.25, 0.2)
    const c = mixv([-61.5, 22.2, Math.log(0.5)], [-55, 18, Math.log(0.42)], k)
    const v = m.view([c[0], c[1]], Math.exp(c[2]))
    camera(v.pos, v.at, v.fov, v.roll)
    attribution(1, { y: 160, size: 12 })
    tag2("today's streets", 270, 182)
    furniture(1, { x: 486, y: 150 })
    // The bracket draws on '130' and stays: 'about 130 m east · Railway Gazette'.
    bracket(P.oldStation, P.newStation, 'about 130 m east · Railway Gazette', { off: -30, k: ss5(clamp((F - (f130 - 2)) / 12)), size: 16 })
    // The dot: lifted (a shadow under it) while it slides, dropping onto the map over the last 3 frames.
    const slide = ss5(clamp((F - LIFT0) / (LAND - 1 - LIFT0))),
      at = mixv(P.oldStation, P.newStation, slide),
      lift = F < LIFT0 ? 0 : F < LIFT0 + 3 ? (F - LIFT0) / 3 : F < LAND - 3 ? 1 : clamp((LAND - F) / 3),
      q = m.at(at)
    dot(P.oldStation, { r: 8, color: MAPCOL.old, alpha: F >= LIFT0 ? 0.4 : 0 })
    tag('old station', P.oldStation, { dx: 0, dy: 34, size: 16 })
    if (lift > 0)
      fx.push((cx) => {
        cx.save()
        cx.fillStyle = 'rgba(32,25,42,' + 0.28 * lift + ')'
        cx.beginPath()
        cx.ellipse(q.x + 3, q.y + 3, 10, 5, 0, 0, 2 * PI)
        cx.fill()
        cx.restore()
      })
    // Landing: a squash and a ring that spreads from the spot.
    const sq = F >= LAND && F < LAND + 4 ? 1 + 0.25 * Math.sin((PI * (F - LAND + 1)) / 4) : 1
    if (F >= LAND && F < LAND + 7) {
      const t = (F - LAND + 1) / 7
      fx.push((cx) => {
        cx.save()
        cx.globalAlpha *= 1 - t
        for (const [col, lw] of [[MAPCOL.ink, 5], ['#fff8e8', 2.6]]) {
          cx.strokeStyle = col
          cx.lineWidth = lw
          cx.beginPath()
          cx.arc(q.x, q.y, 13 + 20 * t, 0, 2 * PI)
          cx.stroke()
        }
        cx.restore()
      })
    }
    // It lands as today's station: red turns Ginza orange on the thunk.
    dot(at, { r: 9 * (1 + 0.12 * lift) * sq, color: F >= LAND ? MAPCOL.new : MAPCOL.old, lift: 3 + 14 * lift })
    // The road label: 'Meiji-dori' starts on the shot's last frame, too late for a label to be read, so the road is
    // named from the start (horizontal, beside the road, clear of the bracket) and pops as the dot lands on it.
    const pop = F >= LAND && F < LAND + 5 ? 1 + 0.22 * Math.sin((PI * (F - LAND + 1)) / 5) : 1
    tag('Meiji-dori', MD_AT, { dx: 14, dy: 0, align: 'left', size: 17 * pop, fill: F >= LAND ? '#ffe2a8' : '#fff3d6' })
    if (F >= fEast - 2) corner('New station from 3 January 2020')
    // Guards: the old dot until it leaves, then the moving dot; the road label anchor once named.
    const out = [guard('station dot', ...xyzS(m, at, 3 + 14 * lift), 12)]
    if (F < LIFT0) out.push(guard('old station', ...xyzS(m, P.oldStation, 3), 12))
    return out
  }
}
const xyzS = (m, p, lift) => {
  const w = m.world(p, lift)
  return [w.x, w.y, w.z]
}

export const shots = {
  map: mapShot,
  'station-map': stationShot,
}
