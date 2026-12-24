// The Subway on the Third Floor · group 'hook' (frames 0-263): hook-portal, hook-locator, stairs-hint.
// December 1938 set (src/ginza.js build1938) with the stock Tamaden Building, a 100-type car and a city tram
// (src/stock.js). Camera and blocking maths for the portal oner live in src/hook-cam.js (checked in node).
import { T, F, PI, scene, cam, camera, screen, posedHands } from './world.js'
import { realWorld } from './photoreal.js'
import { sightline } from './continuity.js'
import { RIG } from './ink.js'
import * as G from './ginza.js'
import * as S from './stock.js'
import { wf, guide, faceAt, plant, onFace, mixv, ss5, trapz, ARMS, HANDS, stairsBubble, corner } from './common.js'
import { solvePoint, drawHand } from './hand2d.js'
import { stampCard, locatorInset } from './hook-inset.js'
import * as C from './hook-cam.js'

const SHOT = { portal: 'hook-portal', locator: 'hook-locator', stairs: 'stairs-hint' }
const { L } = C
const CARD = 'Shibuya, Tokyo · December 1938'
// The card rides at overlay y 120, in the clear sky above the car crossing the viaduct in hook-locator (at y 170 its
// text lay across the car's window band, review R-HE-06). The same y in both shots so it carries through the dissolve.
const CARD_Y = 120
const clamp01 = (k) => Math.min(1, Math.max(0, k))
const ramp = (f, a, b) => clamp01((f - a) / (b - a))
// The December 1938 set with the stock Tamaden Building in place of the set's stand-ins, a city tram waiting in its
// ground-floor bay, and the cream-and-green 100-type car (headlight on).
function set1938() {
  realWorld()
  const set = G.build1938(scene)
  set.tamaden.visible = false
  set.tamadenInterior.visible = false
  const tam = S.placeOnLine(S.tamaden(scene), S.TAMADEN_S, S.STREET_Y)
  const t1 = tam.userData.tram1F,
    tram = S.tram(tam)
  tram.position.set(t1.stop + 5.9, t1.y, t1.z)
  tram.rotation.y = PI
  const car = S.car100(scene, { light: 1 })
  return { set, tam, tram, car, blockers: [...set.blockers, tam] }
}
// Rig-space target for a count hand that sits exactly where a point toward screen point (gx, gy) would put it, so a
// point can turn into a count without a jump (same shoulder, same solver). dir is the figure's facing.
function countAtFor(fig, P, dir, gx, gy) {
  const [px, py] = screen(...P),
    r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(fig.k),
    unit = screen(P[0] + r.x, P[1] + r.y, P[2] + r.z)[0] - px
  return [((gx - px) / unit) * dir, (gy - py) / unit + RIG.hip - RIG.armShift]
}
const yawOf = (v) => Math.atan2(v.at[2] - v.pos[2], v.at[0] - v.pos[0])
// A thin light keyline round the counting hand (ball and fingers), drawn into the figure's card after it, with the
// arm and hand inked again on top so only the rim shows. On a phone the ink hand alone vanishes on the dark fence
// posts and ballast behind it in 57-62, so the second finger on 'floor?' had no visible cause (review R2-C7). The
// arm cannot reach the pale wall or the sky instead: at full stretch the fingertip rises only about 24 rig units
// above this target, and only beside the hat crown. width is in actor units; dir is the figure's facing.
const KEYLINE = '#fbf4e2'
function keyline(fig, P, dir, countAt, n, width) {
  return (q) => {
    const g = posedHands.at(-1)
    if (!g?.hand || !(width > 0)) return
    const p = solvePoint({
      shoulder: RIG.shoulders[1].slice(),
      target: [countAt[0], countAt[1] + RIG.armShift],
      scale: 0.55,
      lift: 1,
      mirror: false,
      open: 1,
    })
    if (Math.hypot(p.wrist[0] - g.hand.wrist[0], p.wrist[1] - g.hand.wrist[1]) > 1e-6) return
    p.count = n
    // The card's arm frame from the guard: its projected shoulder and wrist, back in card units at the feet.
    const [px, py] = screen(...P),
      r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(fig.k),
      unit = screen(P[0] + r.x, P[1] + r.y, P[2] + r.z)[0] - px
    const [S, W] = [0, 2].map((i) => [(g.hand.points[i][0] - px) / unit, (g.hand.points[i][1] - py) / unit])
    const [s0, w0] = [g.hand.shoulder, g.hand.wrist]
    const rot = Math.atan2(W[1] - S[1], dir * (W[0] - S[0])) - Math.atan2(w0[1] - s0[1], w0[0] - s0[0]),
      c = Math.cos(rot),
      s = Math.sin(rot)
    q.save()
    q.transform(dir * c, s, -dir * s, c, S[0] - dir * (s0[0] * c - s0[1] * s), S[1] - (s0[0] * s + s0[1] * c))
    const bare = { ...p, shoulder: null, elbow: null }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * PI
      q.save()
      q.translate(width * Math.cos(a), width * Math.sin(a))
      drawHand(q, bare, { ink: KEYLINE, hand: KEYLINE })
      q.restore()
    }
    drawHand(q, p, HANDS)
    q.restore()
  }
}

// ---------- hook-portal (0-89) ----------
// Oner. Frame 0: the car's nose is already out of the box portal and the camera already creeping, low over the
// south wall of the open cut behind the onlooker; push in as it bursts out; the car runs past behind him (a wipe
// across the frame) while the camera swings round the south side of him and cranes up; it settles looking west
// along the line, which runs on over the street into the Toyoko store at its third floor. He points at the car and
// follows it, then counts the floors on his fingers (one on 'third', two on 'floor?', three a beat later).
function hookPortal() {
  const w = set1938()
  const fig = guide()
  const P = C.manP(),
    face = C.faceP()
  const shot = SHOT.portal
  const subway = wf('subway', shot),
    train = wf('train', shot),
    heading = wf('heading', shot),
    third = wf('third', shot),
    floorW = wf('floor?', shot)
  const ticks = [third - 1, floorW - 1, floorW + 6]
  const DIR = -1
  const steps = [34, 42, 50, 58]
  const yawAt = (g) => yawOf(C.portalCam(g))
  return () => {
    const v = C.portalCam(F)
    camera(v.pos, v.at, v.fov)
    G.placeOnTrack(w.car, C.carS(F), 0, 1)
    // The watched point on the car: the frontmost body point in frame that sits clear to the left of his face (he
    // faces left), so his finger never crosses his face while the car runs past behind him.
    const [fx] = screen(...face)
    const counting = F >= ticks[0]
    let best = null,
      bx = Infinity
    for (let ds = C.CAR.half - 1; ds >= -C.CAR.half + 1; ds -= 0.35) {
      const p = C.carPoint(F, ds),
        [x, y, z] = screen(...p)
      if (z > 1 || x < 40 || x > 500 || y < 110 || y > 590) continue
      if (counting || x <= fx - 95) {
        best = p
        break
      }
      if (x < bx) (bx = x), (best = p)
    }
    best ??= C.carPoint(F)
    const carG = sightline(cam, 'car', best, 14, w.blockers)
    // Feet: re-planted in four short steps as the camera swings round him, so the stance stays square to it.
    const turn = C.turnSoles(F, fig.k, DIR, P, yawAt, steps),
      feet = plant(fig, P, DIR, turn.soles).map(([x, y], i) => [x, y - 9 * turn.lift[i]])
    // One finger goes up as the hand leaves the car (from 46) and arrives beside his head on 'third'.
    const rise = ticks[0] - 5
    const n = F >= ticks[2] ? 3 : F >= ticks[1] ? 2 : F >= rise ? 1 : 0
    let pose = {
      j: 1,
      dir: DIR,
      feet,
      em: faceAt([
        [0, 'calm'],
        [subway - 1, 'eyepop'],
        [train - 1, 'joy'],
        [heading - 1, 'smile'],
        [third - 1, 'puzzled'],
        [ticks[1] + 4, 'blink'],
        [ticks[1] + 6, 'puzzled'],
      ]),
      look: 0.7,
      down: F < 30 ? -0.45 : -0.3,
      tilt: -0.06,
    }
    if (!n) pose = { ...pose, pose: 'point', point: true, pointAt: carG }
    else {
      // The pointing hand rises into the count beside his head over six frames (same arm, no jump).
      const k = ss5(ramp(F, rise, ticks[0]))
      // The count hand goes up and out toward the store (screen left, where its tower is in frame from about 58),
      // so the second and third fingers count against the floors (review C7).
      const from = countAtFor(fig, P, DIR, carG.x, carG.y),
        to = [134, RIG.head - 62 - RIG.armShift]
      pose = { ...pose, pose: 'count', count: n, countHand: 'right', countAt: mixv(from, to, k), look: 0.9, down: -0.2 }
    }
    // The keyline grows as the hand rises out of the point into the count (full on 'third').
    const rim = n ? keyline(fig, P, DIR, pose.countAt, n, 2 * ss5(ramp(F, rise, ticks[0]))) : undefined
    fig(P[0], P[1], P[2], pose, rim)
    // The place-and-date card starts its stamp here so it lands on 'Shibuya' and carries through the dissolve.
    stampCard(CARD, wf('Shibuya,', SHOT.locator) - 1, 1, CARD_Y)
    return [carG, sightline(cam, 'face', face, 12, w.blockers)]
  }
}

// ---------- hook-locator (90-162) ----------
// Lower and closer: the onlooker in the street under the viaduct where it crosses the road now called Meiji-dori,
// the camera low in the road south of him, looking up past him at the girders; the next car crosses overhead
// right to left toward the station (into the store), slowing. The card stamps on 'Shibuya' with the locator inset.
const LOC = { s: 191.5, o: -16 }
// The car brakes gently toward the station (0.62 to 0.51 m a frame, about 1.4 m/s2; the old 0.0024 term braked at
// about 4 m/s2 and left the car frozen half across the frame under the dissolve). It clears frame left by 156.
const carOver = (f) => 166 + 0.62 * (f - 90) - 0.0008 * (f - 90) ** 2
function hookLocator() {
  const w = set1938()
  const fig = guide()
  const P = C.ground(LOC.s, LOC.o),
    face = [P[0], P[1] + C.FACE_H, P[2]]
  const shot = SHOT.locator
  const shibuya = wf('Shibuya,', shot),
    y1938 = wf('1938.', shot),
    since = wf('Since', shot)
  // Low in the road 5 m south of him (lens 0.75 m above the street), creeping in and up a little.
  const cam0 = L(192.5, -21, P[1] + 0.75),
    cam1 = L(192.3, -20.5, P[1] + 0.85)
  const DIRM = 1
  let soles = null
  return () => {
    const k = (F - 90) / 72
    const pos = mixv(cam0, cam1, k),
      fov = 62 - 1.5 * k
    const at = C.aimAt(pos, face, 290 - 4 * k, 540 - 8 * k, fov)
    camera(pos, at, fov)
    soles ??= C.solesFor(P, yawOf({ pos, at }), fig.k, DIRM)
    G.placeOnTrack(w.car, carOver(F), 0, 1)
    fig(P[0], P[1], P[2], {
      j: 1,
      dir: DIRM,
      feet: plant(fig, P, DIRM, soles),
      em: faceAt([[0, 'joy'], [shibuya + 16, 'smile'], [y1938 + 12, 'blink'], [y1938 + 14, 'smile'], [since - 1, 'puzzled']]),
      look: 0.35,
      down: -1,
      tilt: -0.1,
      ...ARMS.pockets,
    })
    // The card (stamped in the portal shot, landing on 'Shibuya') and the inset popping in beside it; both hold
    // through '1938.' and fade after it.
    const out = 1 - ramp(F, y1938 + 41, y1938 + 47)
    stampCard(CARD, shibuya - 1, out, CARD_Y)
    // The inset sits left of him over the viaduct underside and the street (overlay x 20-170, y 380-530), clear of the
    // car crossing overhead, of his face and of the caption band (review R-HE-06).
    locatorInset(20, 380, 150, ramp(F, shibuya + 4, shibuya + 10), out)
    const guards = [sightline(cam, 'face', face, 12, w.blockers)]
    // The car overhead is tracked while it is in frame and clear of the truss (the face is the subject).
    for (let ds = 6; ds >= -6; ds -= 1.5) {
      const cp = L(carOver(F) + ds, C.CAR.o, G.RAIL_Y + 3.1),
        [cx, cy, cz] = screen(...cp)
      if (cz > 1 || cx < 40 || cx > 500 || cy < 110 || cy > 590) continue
      const g = sightline(cam, 'car', cp, 14, w.blockers)
      if (!g.occludedBy) {
        guards.push(g)
        break
      }
    }
    return guards
  }
}

// ---------- stairs-hint (163-263) ----------
// MCU of the onlooker on the north pavement of lower Miyamasu-zaka (the street climbs east at about 5 % here, 40 m
// north of the line), with the frontage houses right behind him; the camera in the road looks north at him, so
// up-slope is screen right. (The south side here is the set's cleared lot, which read as an empty sand plain behind
// him.) The stairs bubble with the little car hopping up; it bursts on 'Hint:'; an eased pull back and tilt down to
// his feet on the slope (landing on 'ground.'); his downhill shoe skids; then a fast crane straight up.
const ROAD = (() => {
  const A = [119, -77],
    B = [55, -63],
    l = Math.hypot(B[0] - A[0], B[1] - A[1]),
    R = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], // down-slope, west
    N = [R[1], -R[0]] // south side (+z)
  const t = 0.5,
    c = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]
  return { R, N, man: [c[0] - N[0] * 5.2, c[1] - N[1] * 5.2] }
})()
function stairsHint() {
  const w = set1938()
  const fig = guide()
  const [mx, mz] = ROAD.man
  const P = [mx, G.groundAt(mx, mz), mz],
    face = [P[0], P[1] + C.FACE_H, P[2]]
  const shot = SHOT.stairs
  const take = wf('take', shot),
    stairs = wf('stairs?', shot),
    hint = wf('Hint:', shot),
    look = wf('look', shot),
    groundW = wf('ground.', shot)
  const hops = [stairs + 7, stairs + 13, stairs + 19, stairs + 25]
  // The camera faces north across the street from the south: up-slope (east) is screen right, down-slope left.
  const yaw = Math.atan2(ROAD.N[1], ROAD.N[0])
  // faceY 0.448 (was 0.47) frames him about 21 overlay px higher, so the shrug hands clear the caption band (C10).
  const mcu = onFace(P, { frac: 0.25, fov: 36, yaw, faceY: 0.448, dx: -0.1 })
  // The pull back arcs 34 degrees toward the down-slope (west) side, so the street recedes uphill on the right.
  const wide = onFace(P, { frac: 0.085, fov: 42, yaw: yaw + 0.6, faceY: 0.36, lift: 1.2 })
  const wideAt = [wide.at[0], P[1] + 0.55, wide.at[2]]
  const DIR = 1
  const base = C.solesFor(P, yaw + PI, fig.k, DIR)
  const down = ROAD.R // down-slope, west
  const skid = [groundW - 1, groundW + 4]
  // The shrug with the wrists a little higher than ARMS.shrug, so the hands stay above the caption band (y 600).
  const SHRUG = { left: [-76, -74, -60, -45], right: [76, -74, 60, -45] }
  return () => {
    // 163-214 MCU with a slow creep in; 214-244 eased pull back and tilt down to his feet; 244-252 creep on the
    // wide; 252-263 fast crane straight up, tilting down to look at the street from above (north up).
    const kb = ss5(ramp(F, hint - 1, groundW))
    let pos = mixv(mcu.pos, wide.pos, kb),
      at = mixv(mcu.at, wideAt, kb)
    let fov = 36 - 0.04 * Math.min(F - 163, 51) + (42 - 36 + 2) * kb
    pos = [pos[0], pos[1] + 0.006 * Math.max(0, F - groundW), pos[2]]
    const c = trapz(ramp(F, 251, 263), 0.35, 0.5)
    if (c > 0) {
      pos = [pos[0], pos[1] + 38 * c, pos[2]]
          const top = [P[0], P[1], P[2]]
      at = mixv(at, top, ss5(ramp(F, 251, 263)))
      fov += 8 * c
    }
    camera(pos, at, fov)
    // Feet: both planted; on 'ground.' the downhill shoe (west, screen left) skids 0.32 m and stays there.
    const sk = ramp(F, skid[0], skid[1]),
      slide = 0.32 * (1 - (1 - sk) ** 2)
    const sx = base[0][0] + down[0] * slide,
      sz = base[0][2] + down[1] * slide
    const soles = [[sx, G.groundAt(sx, sz), sz], base[1]]
    const scratch = F < stairs - 2
    const shrug = F >= hops[2] - 1 && F < hint + 4
    let pose = {
      j: 1,
      dir: DIR,
      feet: plant(fig, P, DIR, soles),
      em: faceAt([
        [0, 'puzzled'],
        [take - 1, 'worry'],
        [stairs - 1, 'puzzled'],
        [hops[1] - 1, 'smug'],
        [hops[2] - 1, 'deadpan'],
        [hint - 1, 'eyepop'],
        [hint + 6, 'puzzled'],
        [look - 1, 'calm'],
        [groundW - 1, 'shock'],
        [groundW + 8, 'sheepish'],
      ]),
      // On 'ground.' he looks down at his skidding downhill shoe (screen left), not at the camera (review C10).
      look: F < hint ? 0.5 : F >= groundW - 1 ? 0.1 - 0.65 * ramp(F, groundW - 1, groundW + 2) : 0.1,
      down: F >= groundW - 1 ? 0.9 + 1.2 * ramp(F, groundW - 1, groundW + 2) : F >= look - 1 ? 0.9 : F >= stairs ? -0.6 : -0.2,
      tilt: F >= look - 1 ? 0.08 : F >= hops[1] - 1 && F < hint ? -0.1 : 0,
    }
    if (scratch) {
      const s = Math.sin((F - 163) * 0.9) * 5
      pose = { ...pose, right: [44 + s, -166, 74, -112] }
    } else if (shrug) pose = { ...pose, ...SHRUG }
    else if (F >= groundW - 1 && F < groundW + 9) pose = { ...pose, left: [-70, -80, -58, -48], right: [72, -78, 58, -46] }
    fig(P[0], P[1], P[2], pose)
    // The thought bubble: pops in on 'stairs?', the car hops up a step on each beat, bursts on 'Hint:'.
    if (F >= stairs - 1 && F < hint + 2) {
      const [hx, hy] = screen(...face)
      let hop = 0
      hops.forEach((h, i) => {
        if (F >= h - 4) hop = i + ramp(F, h - 4, h)
      })
      const popIn = ramp(F, stairs - 1, stairs + 2)
      const burst = F >= hint - 1 ? (F - hint + 2) / 3 : 0
      const sc = (0.7 + 0.3 * popIn) * (1 + 0.45 * burst)
      stairsBubble(hx + 132, hy - 150, sc, 1 - burst, hop)
    }
    // The bubble is a joke: tagged Illustration for exactly its life, from the pop to the burst (review R-HE-05).
    if (F >= stairs - 1 && F < hint + 1) corner('Illustration', 1 - ramp(F, hint - 1, hint + 1))
    const guards = []
    const [, fy] = screen(...face)
    if (fy < 590 && fy > 105) guards.push(sightline(cam, 'face', face, 12, w.blockers))
    else guards.push(sightline(cam, 'feet', [P[0], P[1] + 0.1, P[2]], 12, w.blockers))
    return guards
  }
}

export const shots = {
  'hook-portal': hookPortal,
  'hook-locator': hookLocator,
  'stairs-hint': stairsHint,
}
