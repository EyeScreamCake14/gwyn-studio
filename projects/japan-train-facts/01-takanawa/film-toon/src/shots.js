// The Railway on the Sea · shot factories. Sets come from takanawa.js; one sun and exposure for every cut.
// Every timed event is tied to a word onset from the approved take (src/words.js, built by tools/build_timing.py).
import { sightline } from './continuity.js'
import { T, F, PI, scene, cam, camera, screen, player, clamp, s, sin, cos, fx, I, particles } from './world.js'
// Scalar blend (world.js lerp blends arrays).
const lerp = (a, b, k) => a + (b - a) * k,
  abs = Math.abs
import { realWorld, water, inked } from './photoreal.js'
import * as K from './takanawa.js'
import { mapWorld, tag, dot, leader, furniture, gate, centre, LINE, FRAME, COL } from './map.js'
import MD from './map-data.js'
import WORDS from './words.js'

const guard = (name, x, y, z, r) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
}
// Frame of the n-th occurrence of a word (punctuation and case ignored), optionally within one shot.
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')
function wf(word, shot, n = 0) {
  const hits = WORDS.filter((w) => norm(w[0]) === norm(word) && (!shot || w[3] === shot))
  if (!hits[n]) throw Error('No word "' + word + '" in ' + shot)
  return hits[n][1]
}
// Ease in over d frames starting at frame a (global F).
const on = (a, d = 8) => clamp((F - a) / d)
const ease = (a, d = 8) => s(0, 1, on(a, d))
// Small corner tag, top-left, clear of the caption dock and the Shorts UI. Keyed by its text, so the same tag
// on both sides of a dissolve stays put while the other overlays fade (src/film.js).
function corner(text, alpha = 1) {
  const tag = () => {
    I.fade(alpha)
    I.label(text, 96, 118, text.length * 8.6 + 26, 15, '#ffffff', 5, COL.ink)
    I.end()
  }
  tag.key = 'corner ' + text
  fx.push(tag)
}
// A card in the upper third (white, ink outline), with an optional smaller source line below it.
function card(text, sub, alpha = 1, y = 170) {
  if (alpha <= 0) return
  fx.push(() => {
    I.fade(alpha)
    I.label(text, 270, y, Math.min(470, text.length * 11.5 + 34), 20, '#ffffff', 6, COL.ink)
    if (sub) I.label(sub, 270, y + 36, Math.min(470, sub.length * 8.2 + 26), 14, '#fff3d6', 5, COL.ink)
    I.end()
  })
}
// One figure for the whole film: the curious onlooker (the same coat and hat in 1872 and today).
const GUIDE = { j: 1 },
  ADULT = 0.74
// One hand style for every appearance: the same palette the pointing hand uses, so the hands never change between poses.
const HANDS = {}
function guide(contact = 0.38) {
  const f = inked(player('guide', ADULT, true, 2048), { contact })
  return Object.assign((x, y, z, o = {}, e) => f(x, y, z, { handPalette: HANDS, ...o }, e), f)
}
// Look and arm poses in actor units: [wristX, wristY, elbowX, elbowY].
const ARMS = {
  shrug: { left: [-74, -64, -60, -40], right: [74, -64, 60, -40] },
  pockets: { pose: 'pockets' },
  showoff: { pose: 'cheer' },
  peer: { left: [-30, -36, -50, -52], right: [30, -36, 50, -52] },
}

// The 1872 bay at Takanawa: embankment, No. 7 bridge, track, train, boat, shore road, houses and plateau.
function bay1872(opt = {}) {
  const set = realWorld({ shadow: { area: opt.shadowArea ?? 120, center: opt.shadowCenter ?? [0, 0, 0] } })
  water(scene, set, { level: K.TP.sea, size: 7000, color: '#2f4a46', tile: 9, waves: 0.7 })
  const emb = K.embankment(scene, { z0: -1300, z1: 1300 })
  K.track(scene, { z0: -1300, z1: 1300 })
  K.bridge(scene)
  K.piles(scene, { z0: -280, z1: 280 })
  K.telegraph(scene, { z0: -600, z1: 600 })
  const shore = K.shore(scene, { z0: -1700, z1: 1700 })
  K.okido(scene)
  K.daiba(scene)
  const train = K.train(scene)
  const boat = K.boat(scene)
  // Fishing boats moored side by side against the revetment (illustrative village detail), 7 m apart so no hull overlaps.
  const beached = [0, 1, 2].map((i) => {
    const b = K.boat(scene)
    b.position.set(K.EMB.shore + 1.55, -0.12, 0.5 + i * 7)
    b.rotation.set(0, PI / 2 + 0.04 * (i - 1), 0.03 * (i - 1))
    return b
  })
  // The boatman: inked, standing aft, working a sculling oar drawn as part of his own ink (contact by construction).
  const boatman = inked(player('boatman', ADULT * 0.96, false, 512), { contact: 0 })
  const blockers = [emb, shore]
  return { set, emb, shore, train, boat, beached, boatman, blockers }
}
// Arm array [wristX, wristY, elbowX, elbowY] that puts the ink-ball hand of one side on a card point (feet
// coordinates), with the elbow bowed down and out from the shoulder-wrist line.
const inkClock = {}
function armTo(side, [tx, ty], o) {
  // The rig's hand includes the breathing bob of this frame: set the ink clock first (as player() does).
  I.ink(inkClock, F)
  const sh = I.RIG.shoulders[side < 0 ? 0 : 1],
    sx = sh[0],
    sy = sh[1] - I.RIG.armShift
  const v = [tx * (o.dir ?? 1), ty + I.RIG.hip - I.RIG.armShift, 0, 0]
  for (let n = 0; n < 5; n++) {
    const dx = v[0] - sx,
      dy = v[1] - sy,
      len = Math.hypot(dx, dy) || 1
    let px = -dy / len,
      py = dx / len
    if (py < 0) (px = -px), (py = -py)
    v[2] = sx + dx / 2 + px * 0.22 * len + side * 4
    v[3] = sy + dy / 2 + py * 0.22 * len
    const [hx, hy] = I.RIG.hand(side, v, o)
    v[0] += (tx - hx) * (o.dir ?? 1)
    v[1] += ty - hy
  }
  return v
}
// The sculling oar (ro): a 3D shaft from the handle over the peg on the starboard stern quarter, down astern
// into the sea, with a blade under the surface and a ripple ring where it enters. Built once per set.
function oarRig(w) {
  if (w.oar) return w.oar
  const wood = new T.MeshStandardMaterial({ color: '#7b5a3c', roughness: 0.8 }),
    shaft = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 1, 10), wood),
    blade = new T.Mesh(new T.BoxGeometry(0.17, 1, 0.03), wood),
    ring = new T.Mesh(
      new T.RingGeometry(0.11, 0.17, 32),
      new T.MeshBasicMaterial({ color: '#eef8ff', transparent: true, opacity: 0.6, depthWrite: false }),
    ),
    ring2 = new T.Mesh(ring.geometry, ring.material.clone())
  for (const o of [shaft, blade]) {
    // Thin casters alias into blobs in the far shadow cascade, so the oar receives light but casts none.
    o.castShadow = false
    o.receiveShadow = true
    scene.add(o)
  }
  for (const r of [ring, ring2]) {
    r.rotation.x = -PI / 2
    r.renderOrder = 2
    scene.add(r)
  }
  return (w.oar = { shaft, blade, ring, ring2 })
}
const UP = new T.Vector3(0, 1, 0)
function stick(o, a, b) {
  const d = b.clone().sub(a)
  o.position.copy(a).add(b).multiplyScalar(0.5)
  o.quaternion.setFromUnitVectors(UP, d.clone().normalize())
  o.scale.set(1, d.length(), 1)
}
// The share of the boatman (feet to hat) in shadow: rays to the sun that meet a shadow-casting part of the wall
// or the No. 7 (its deck casts none in this world, so the hull and the water under it stay sunlit too).
const sunRay = new T.Raycaster()
function shadeOf(w, feet) {
  w.casters ??= [w.emb, scene.getObjectByName('No. 7 bridge')].filter(Boolean)
  const dir = scene.userData.photoreal.dir
  let hit = 0
  for (const h of [0.15, 0.55, 0.95, 1.3, 1.6]) {
    sunRay.set(new T.Vector3(feet.x, feet.y + h, feet.z), dir)
    sunRay.far = 60
    if (sunRay.intersectObjects(w.casters, true).some((i) => i.object.castShadow)) hit++
  }
  return hit / 5
}
// How far the hull reaches to -z from the boat's origin (negative) at heading h, over its planking.
function hullReach(w, h) {
  const p = w.boat.children[0].geometry.attributes.position
  let m = 0
  for (let i = 0; i < p.count; i++) m = Math.min(m, -p.getX(i) * sin(h) + p.getZ(i) * cos(h))
  return m
}
// Place the boat (bow along -x when heading in to the shore) and the boatman on it. Pass the shot's camera
// pose v when the boat is in view: the hands are put on the oar as this camera sees it.
function sail(w, x, z, heading = 0, f = F, v = null) {
  w.boat.position.set(x, 0, z)
  w.boat.rotation.set(0, heading, 0.02 * sin(f * 0.21))
  w.boat.updateMatrixWorld()
  const B = (lx, ly, lz) => w.boat.localToWorld(new T.Vector3(lx, ly, lz))
  // He stands on the stern deck, beside the oar.
  const aft = B(1.35, K.BOAT.deck, 0)
  const stroke = sin(f * 0.16)
  // The oar: the handle, aft of him on his left, sweeps athwartships (turning at each stroke end, where
  // sin(0.16 F) = ±1); the shaft crosses in front of him to the peg on the starboard quarter and runs astern
  // until it meets the sea.
  const handle = B(1.6, 1.12 + 0.03 * cos(f * 0.16), 0.22 + 0.13 * stroke),
    peg = B(2.42, 0.47, -0.5),
    along = peg.clone().sub(handle).normalize(),
    sea = K.TP.sea,
    tip = peg.clone().addScaledVector(along, (peg.y - sea) / -along.y),
    reach = tip.distanceTo(handle),
    on = (d) => handle.clone().addScaledVector(along, d)
  // The card plane: the camera this frame (v), or for a parked boat out of view a fixed view from astern.
  let C, R, U, N
  if (v) {
    camera(v.pos, v.at, v.fov, v.roll ?? 0)
    const e = cam.matrixWorld.elements
    C = cam.position.clone()
    R = new T.Vector3(e[0], e[1], e[2])
    U = new T.Vector3(e[4], e[5], e[6])
    N = new T.Vector3(-e[8], -e[9], -e[10])
  } else {
    N = B(-1, 0, 0).sub(w.boat.position).normalize()
    R = N.clone().cross(UP).normalize()
    U = R.clone().cross(N)
    C = aft.clone().addScaledVector(N, -30)
  }
  const k = w.boatman.k,
    card = (p) => {
      const t = N.dot(aft.clone().sub(C)) / N.dot(p.clone().sub(C)),
        o = C.clone().addScaledVector(p.clone().sub(C), t).sub(aft)
      return [o.dot(R) / k, -o.dot(U) / k]
    }
  // Two grips 0.46 m apart on the shaft. The part he holds is inked on his card, so both hands sit on it; from
  // the lower hand (or where the shaft comes out in front of his card) it is solid, down past the hull into
  // the water, so the stern and the sea hide and show it correctly.
  const grip = [0.05, 0.51],
    cross = N.dot(aft.clone().sub(handle)) / N.dot(along)
  let solid = grip[1] + 0.07
  if (cross > solid && cross < reach - 0.3) solid = cross
  const oar = oarRig(w)
  stick(oar.shaft, on(solid - 0.04), tip)
  stick(oar.blade, tip.clone().addScaledVector(along, -0.14), tip.clone().addScaledVector(along, 0.75))
  oar.blade.rotateY(0.6 * stroke)
  const swell = 0.5 + 0.5 * cos(f * 0.32)
  oar.ring.position.set(tip.x, sea + 0.012, tip.z)
  oar.ring.scale.setScalar(1 + 0.25 * swell)
  oar.ring2.position.set(tip.x, sea + 0.01, tip.z)
  oar.ring2.scale.setScalar(1.7 + 0.6 * (1 - swell))
  oar.ring2.material.opacity = 0.25 + 0.15 * swell
  const o = { j: 3, dir: 1, bend: 0.12 + 0.06 * stroke },
    top = card(on(grip[0])),
    low = card(on(grip[1])),
    left = armTo(-1, top, o),
    right = armTo(1, low, o),
    held0 = card(on(-0.07)),
    held1 = card(on(solid)),
    width = (2 * 0.032) / k
  // He is lit unless something that casts a shadow in this world (the wall, not the shadowless deck) shades him.
  w.boatman.o.material.color.setScalar(1 - 0.45 * shadeOf(w, aft))
  w.boatman(aft.x, aft.y, aft.z, { ...o, em: 'calm', left, right }, (q) => {
    q.save()
    q.lineCap = 'round'
    q.beginPath()
    q.moveTo(...held0)
    q.lineTo(...held1)
    q.strokeStyle = '#312426'
    q.lineWidth = width + 3
    q.stroke()
    q.strokeStyle = '#c07c45'
    q.lineWidth = width
    q.stroke()
    // The ink-ball hands over the shaft (the rig drew them under it).
    for (const [side, arm] of [[-1, left], [1, right]]) {
      const [hx, hy] = I.RIG.hand(side, arm, o)
      q.fillStyle = '#312426'
      q.beginPath()
      q.arc(hx, hy, 6.7, 0, 2 * PI)
      q.fill()
      q.fillStyle = '#3d2e33'
      q.beginPath()
      q.arc(hx, hy, 6.27, 0, 2 * PI)
      q.fill()
    }
    q.restore()
  })
  return aft
}

// The opening view, matched exactly by gap-today's first frame.
// About 16 degrees off the No. 7 channel's line, so the view runs through the gap to the light beyond.
const FRAME0 = { pos: [38, 2.0, 9], at: [0, 2.6, -2], fov: 40 }
function causeway(view) {
  const w = bay1872()
  const fig = view === 'frame0' || view === 'gap' ? null : guide()
  const R = (x, y, z) => [x, y, z]
  // The onlooker's spot on the Tokaido, at the revetment edge opposite the No. 7.
  const SPOT = R(K.EMB.shore - 2.2, K.TP.road, 6)
  return (u, d, sc) => {
    let pos, at, fov
    let pose = { j: GUIDE.j, em: 'calm', dir: 1 }
    // Train: northbound (towards Tamachi, -z) at a crawl so a held frame still shows motion.
    w.train.position.z = (view === 'frame0' ? 4 : 14) - F * 0.12
    const guards = [],
      later = []
    if (view === 'frame0') {
      // Frame 0: low at the old waterline on the sea side; the boat slides toward the No. 7 gap.
      pos = FRAME0.pos
      at = FRAME0.at
      fov = FRAME0.fov
      // In from the right foreground, bow swinging onto the gap's line, reaching the mouth by the cut.
      const k = s(0, 1, u)
      sail(w, lerp(19, 11.2, k), lerp(-0.5, 0.4, k), lerp(-0.1, 0, k))
      corner('Reconstruction')
      // Only about 17 m of track is in view over the gap: aim the check at whichever coach is on that stretch.
      later.push(() => sightline(cam, 'train', [0, 4.6, clamp(w.train.position.z + 16, -9, 4)], 40, w.blockers))
    } else if (view === 'shore') {
      // 'The shore's right there': a telephoto push from over the water to the onlooker on the empty road.
      const k = s(0, 1, u)
      pos = [lerp(14, 6, k), 12, lerp(30, 24, k)]
      at = [SPOT[0], SPOT[1] + 1.2, SPOT[2]]
      fov = lerp(16, 9, k)
      sail(w, 11, 3, PI * 0.08)
      pose = { ...pose, dir: u < 0.45 ? -1 : 1, em: u < 0.45 ? 'calm' : 'joy' }
      corner('Reconstruction')
    } else if (view === 'shrug') {
      // Reverse from the shore, behind and beside the onlooker: the wall runs offshore, parallel to the land.
      pos = [-79.2, 4.9, 8]
      at = [0, 3, -2]
      fov = 50
      sail(w, lerp(8.5, 4.5, u), 0.2, PI * 0.02)
      const shrug = ease(wf('why', sc.shot) + 6, 10)
      pose = { ...pose, dir: 1, em: shrug > 0.5 ? 'worry' : 'calm', tilt: -0.12 * shrug, ...(shrug > 0.5 ? ARMS.shrug : {}) }
      corner('Reconstruction')
    } else if (view === 'first') {
      // Medium on the onlooker with the train behind: one gesture per guess, on its word.
      pos = [-79.6, 4.0, 10.5]
      at = [-66, 3.6, 4.0]
      fov = 34
      const g1 = F >= wf('shorter', sc.shot),
        g2 = F >= wf('cheaper', sc.shot),
        g3 = F >= wf('showing', sc.shot) - 4
      // 'Shorter?': eyes and finger on the wall line across the water (a live target, checked by the hand rig).
      const arms = g3 ? ARMS.showoff : g2 ? ARMS.pockets : g1 ? { pose: 'point', point: true } : {}
      pose = { ...pose, dir: g1 && !g2 ? 1 : -1, em: g3 ? 'smug' : g2 ? 'worry' : 'calm', tilt: 0, ...arms }
      sail(w, 30, 40, 0)
      corner('Reconstruction')
    } else if (view === 'close') {
      // 'And the locals?': low over the inner water, the onlooker above the beached boats, looking from them to the wall.
      pos = [-57, 3.0, 22]
      at = [-70.5, 2.6, 7]
      fov = 48
      sail(w, 40, 60, 0)
      pose = { ...pose, dir: u < 0.4 ? -1 : 1, em: 'calm', bend: u < 0.4 ? 0.12 : 0 }
      corner('Reconstruction')
    } else if (view === 'gap') {
      // Close on the No. 7: the frame-0 boat glides in under the flat railed deck, between the abutments.
      // On the gap's own line from the land side, so the boat is seen through the opening from the start.
      pos = [-24, 1.4, 2.6]
      at = [4, 1.9, -0.6]
      fov = 46
      // In at the sea mouth, under the deck, and out on the camera side before the cut.
      const aft = sail(w, lerp(9, -8, s(0, 1, u)), 0.15, 0)
      corner('Reconstruction')
      const lab = ease(wf('gaps', sc.shot), 8)
      fx.push(() => {
        const [x, y] = screen(0, K.TP.rail + 1.6, -1.5)
        I.fade(lab)
        I.label('No. 7 bridge (reconstruction)', x, y - 30, 250, 15, '#ffffff', 5, COL.ink)
        I.end()
      })
      card("Gaps left at local residents' request", 'Agency for Cultural Affairs', ease(wf('boats', sc.shot), 8))
      later.push(() => sightline(cam, 'boat', aft.toArray(), 30, w.blockers))
      later.push(() => guard('gap', 0, 2.2, 0, 24))
    }
    camera(pos, at, fov)
    if (fig) {
      if (pose.point) {
        // The wall line beyond the train, tested against the shore set; the hand check needs it visible.
        const wall = sightline(cam, 'wall', [0, 3.9, -26], 18, [w.shore])
        wall.visible = !wall.occludedBy
        guards.push(wall)
        pose = { ...pose, pointAt: wall }
      }
      fig(SPOT[0], SPOT[1], SPOT[2], pose)
      later.push(() => sightline(cam, 'figure', [SPOT[0], SPOT[1] + 1.2, SPOT[2]], 26, view === 'shore' ? w.blockers : [w.emb]))
    }
    return [...guards, ...later.map((g) => g())]
  }
}

// Locked top-down map. kind: shorelines, landholders, gate, offshore, okuma, reclamation. Captions sit at y 548.
const MAP_H = 3807,
  MAP_C = [0, (FRAME.z0 + FRAME.z1) / 2]
function mapShot(kind) {
  const m = mapWorld()
  const mPerPx = (2 * MAP_H * Math.tan((25 * PI) / 180)) / 960
  const north = LINE[0],
    south = LINE[LINE.length - 1]
  const SC = centre(MD.parcel_satsuma),
    MC = centre(MD.parcel_ministry)
  return (u, d, sc) => {
    camera([MAP_C[0], MAP_H, MAP_C[1] + 1], [MAP_C[0], 0, MAP_C[1]], 50)
    const shot = sc.shot
    const order = ['shorelines', 'landholders', 'gate', 'offshore', 'okuma', 'reclamation'].indexOf(kind)
    // The 1872 line: a faint ghost until it is drawn offshore on 'went to sea', full after.
    let drawn = order > 3 ? 1 : 0
    if (kind === 'offshore') drawn = s(0, 1, clamp((F - wf('tamachi', shot)) / (wf('sea', shot) + 10 - wf('tamachi', shot))))
    // The ghost stays at a constant faint opacity; the red line grows over it from 'Tamachi'.
    // The sea line takes the first 90 % of the draw; the dashed approach to the 1872 station grows after it.
    const HEAD = 0.9,
      lineK = order < 3 ? 0 : kind === 'offshore' ? clamp(drawn / HEAD) : 1,
      apK = order < 3 ? 0 : kind === 'offshore' ? clamp((drawn - HEAD) / (1 - HEAD)) : 1
    m.line.userData.grow(lineK)
    m.casing.userData.grow(lineK)
    m.line.material.opacity = order < 3 ? 0 : 1
    m.casing.material.opacity = order < 3 ? 0 : 1
    m.ghost.material.opacity = 0.28
    m.ghost.userData.casing.material.opacity = 0.25
    const cutIn = ease(sc.cut, 8),
      cutOut = 1 - cutIn
    m.approach.visible = apK > 0
    m.approach.userData.grow(apK)
    m.line.material.color.set(COL.line)
    if (kind === 'okuma') m.line.material.color.lerp(new T.Color('#ff8a5c'), 0.8 * sin(PI * clamp((F - wf('okuma', shot)) / 24)))
    // Today's tracks: a faint alignment reference, full on 'more tracks were laid'.
    m.trackLayer.material.opacity = kind === 'reclamation' ? lerp(0.35, 1, ease(wf('tracks', shot), 14)) : 0.35
    let k = 0
    if (kind === 'reclamation') {
      // Fill pushes the 1880s sea back to today's coast; the embankment sinks to a dashed outline on 'buried'.
      // The wipe front starts on the 1880s shore on 'reclaimed' and reaches the frame edge on 'laid' (ease-out).
      // Mask edge x = -1232 + 2464 k (src/map.js); x -800 is just west of the westmost old shore in frame.
      const t = clamp((F - wf('reclaimed', shot) + 2) / (wf('laid', shot) + 4 - wf('reclaimed', shot) + 2))
      k = 1 - (1 - t) ** 2
      m.fill(0.1753 + (0.9667 - 0.1753) * k)
      const sink = ease(wf('buried', shot), 16)
      m.line.material.opacity = 1 - sink
      m.casing.material.opacity = 1 - sink
      m.ghost.material.opacity = 0.28 * (1 - sink)
      m.ghost.userData.casing.material.opacity = 0.25 * (1 - sink)
      m.buried.visible = sink > 0
      m.buried.material.opacity = sink
    } else m.fill(0)
    // Landholder parcels, approximate: Satsuma at the Tamachi end, Ministry of War land at the Shinagawa end.
    let satA = order === 0 ? 0 : order >= 3 ? 0.55 : 1,
      milA = satA
    if (kind === 'landholders') {
      satA = ease(wf('satsuma', shot) - 2, 8)
      milA = ease(wf('ministry', shot) - 2, 8)
    }
    // Leaving the gate shot, the parcels dim over 8 frames rather than in one.
    if (kind === 'offshore') satA = milA = lerp(1, 0.55, cutIn)
    if (kind === 'reclamation') satA = milA = 0.55 * (1 - ease(wf('reclaimed', shot), 14))
    // On 'shore', the 1880s shoreline (the edge of the old shore road's strip) glows; it fades out after the cut.
    m.shoreGlow.material.opacity = kind === 'shorelines' ? 0.9 * ease(wf('shore', shot), 10) : kind === 'landholders' ? 0.9 * (1 - ease(sc.cut, 10)) : 0
    m.satsuma.material.opacity = satA
    m.ministry.material.opacity = milA
    if (order >= 1 && order <= 4) {
      // Labels sit clear of the 1872 line: Satsuma on the land side below Tamachi, the Ministry on the sea side.
      tag('Former Satsuma estate', [-341, -1301], { dy: 0, size: 16, fill: '#ffe3bd', alpha: satA })
      tag('Ministry of War land', [-161, 946], { dy: -20, size: 16, fill: '#dcefcf', alpha: milA })
    }
    if (order >= 1 && order <= 3) {
      const a = order === 3 ? cutOut : 1
      tag('approximate', [-341, -1238], { dy: 0, size: 12, alpha: satA * 0.9 * a })
      // Beside its label over the open sea, so nothing readable sits in the bottom quarter (Shorts title area).
      tag('approximate', [-161, 946], { dx: 126, dy: -20, size: 12, alpha: milA * 0.9 * a })
    }
    if (kind === 'landholders') tag('hard to acquire · Agency for Cultural Affairs', [160, -470], { size: 14, alpha: ease(wf('hard', shot), 8), width: 330 })
    if (kind === 'gate') tag('hard to acquire · Agency for Cultural Affairs', [160, -470], { size: 14, alpha: 1 - ease(sc.cut, 5), width: 330 })
    if (kind === 'gate' || kind === 'offshore') {
      // The gate and its source fade in at the cut and out after the next one, never in a single frame.
      const on = kind === 'gate' ? cutIn : cutOut,
        src = kind === 'gate' ? ease(Math.max(wf('according', shot), sc.cut + 4), 8) : cutOut
      gate(MC, kind === 'gate' ? s(0, 1, clamp((F - wf('refused', shot)) / 14)) : 1, on)
      tag('Refused to hand over the land, citing national defence', [120, -330], { size: 14, alpha: src, width: 380 })
      tag('Minato City Local History Museum', [120, -270], { size: 12, alpha: src, width: 250 })
    }
    if (kind === 'okuma') {
      const a = ease(wf('pioneer', shot) - 6, 8)
      tag('Inoue Masaru, railway pioneer', [300, -400], { size: 18, alpha: a, width: 290 })
      tag('(later recollection)', [300, -340], { size: 13, alpha: a, width: 160 })
      tag('Okuma Shigenobu', [300, -270], { size: 21, fill: '#ffe2a8', alpha: ease(wf('okuma', shot), 8), width: 210 })
    }
    furniture(1, mPerPx)
    const sh = MD.shore_1880s_gsi
    tag(kind === 'reclamation' ? 'Shore in the 1880s' : 'Shore on an 1880s survey map', sh[Math.floor(sh.length * 0.3)], { dx: 172, dy: 6, size: 18, alpha: kind === 'reclamation' ? 1 - k : 1 })
    tag('Shore today', MD.coastToday[0][Math.floor(MD.coastToday[0].length * 0.5)], { dx: -16, dy: 30, size: 18, fill: '#d8f0ff' })
    tag('Takanawa Gateway Sta. (today)', MD.stations['高輪ゲートウェイ'], { dx: 124, dy: 4, size: 15 })
    dot(MD.stations['高輪ゲートウェイ'], 4)
    tag('Tamachi', MD.stations['田町'], { dx: -58, dy: 0, size: 16 })
    dot(MD.stations['田町'], 4)
    tag('Shinagawa Sta. (today)', MD.stations['品川'], { dx: 124, dy: 0, size: 15 })
    dot(MD.stations['品川'], 4)
    const st = kind === 'offshore' ? ease(wf('shinagawa', shot), 8) : order > 3 ? 1 : 0
    if (st > 0) {
      // Up and right of its dot, clear of the bottom quarter where the Shorts title and channel name sit.
      tag('Shinagawa station, 1872', MD.shinagawa_station_1872, { dx: 112, dy: -36, size: 16, fill: '#ffd8cc', alpha: st })
      dot(MD.shinagawa_station_1872, 6, COL.line, st)
    }
    if (kind === 'offshore' || kind === 'okuma') {
      const a = kind === 'offshore' ? ease(wf('27', shot), 8) : cutOut
      tag('about 2.7 km', [560, -700], { size: 20, fill: '#ffe2a8', alpha: a, width: 150 })
      tag('of a roughly 29 km line', [560, -640], { size: 15, fill: '#ffe2a8', alpha: a, width: 210 })
    }
    // While the line is drawn, its head is marked above the captions so none can hide it; it runs on down the
    // dashed approach and fades into the 1872 station dot.
    if (kind === 'offshore' && drawn > 0 && drawn < 1) {
      const AP = MD.approach_to_shinagawa_station_1872,
        along = (pts, k) => {
          const i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))),
            f = k * (pts.length - 1) - i
          return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]
        }
      dot(apK > 0 ? along(AP, apK) : along(LINE, lineK), 6, COL.line, 1 - clamp((drawn - 0.97) / 0.03), true)
    }
    if (kind === 'reclamation') tag('time-lapse', [-560, -1250], { size: 18, fill: '#ffffff' })
    const out = [guard('line', north[0], 14, north[1], 6), guard('line south', south[0], 14, south[1], 6)]
    if (kind === 'reclamation') {
      out.push(sightline(cam, 'line', [north[0], 14, north[1]], 6, [m.seaLayer]))
      {
        const c = MD.coastToday[0][Math.floor(MD.coastToday[0].length * 0.5)]
        out.push(sightline(cam, 'shore', [c[0], 14, c[1]], 6, [m.seaLayer]))
      }
    }
    return out
  }
}

// The site today. 2019: a small trench near Shinagawa Station; 2020: the full excavation; 2026: the closed site.
// One light for all six present-day shots. The painted sky alone fills shade navy on the pale paving (and the
// tower shades the whole 2026 site in the morning), so the sky environment stays at the world's 1.0 and a warm
// sky-and-ground fill brings shade on paving and soil to a plum or warm grey at about half the lit value.
const SITE_FILL = { environment: 1.0, sky: '#ffe5d1', ground: '#8c7f98', intensity: 2.7 }
function siteNow(year, pit = K.NOW.pit, opt = {}) {
  const set = realWorld({ shadow: { area: 140, center: [0, 0, 0] }, environment: SITE_FILL.environment, ...opt })
  const fill = new T.HemisphereLight(SITE_FILL.sky, SITE_FILL.ground, SITE_FILL.intensity)
  fill.name = 'site fill'
  scene.add(fill)
  // The 2019 trench and the 2020 excavation are freshly dug, so their floor is damp darker silt; by 2026 it is dry.
  // In 2020 the pit sits in a works yard of darker slab; the 2019 plaza and the 2026 site are pale paving.
  K.groundNow(scene, pit, { damp: year < 2024, yard: year === 2020 })
  const rem = K.remains(scene, year === 2019 ? { gap: false, z0: pit.z0 + 0.5, z1: pit.z1 - 0.5 } : {})
  const hoard = K.hoarding(scene, { pit, open: year === 2020 ? 'none' : 'east' })
  K.city(scene, { year })
  K.towers(scene, { year })
  if (year < 2024) {
    K.crane(scene, 60, -80, 52, 0.6)
    K.crane(scene, 70, 140, 46, 2.4)
    K.crane(scene, -40, 260, 40, 4.0)
  }
  return { set, rem, hoard }
}
function present(view) {
  const SHIN = { x0: -2, x1: 14, z0: 588, z1: 608 }
  const year = view === 'dig' ? 2019 : view === 'overhead' || view === 'plan' ? 2020 : 2026
  const LONG = { x0: -16, x1: 17.6, z0: -150, z1: 150 },
    TODAY = { x0: -16, x1: 44, z0: -44, z1: 44 }
  const site = siteNow(year, view === 'dig' ? SHIN : view === 'overhead' || view === 'plan' ? LONG : TODAY)
  // The barrier stops either side of the onlooker's spot: an opening at the lip, so no rail crosses his face.
  if (view === 'dig') {
    K.barrier(scene, SHIN.x1 + K.NOW.slope + 0.25, SHIN.z0 + 1, 598.8)
    K.barrier(scene, SHIN.x1 + K.NOW.slope + 0.25, 602.0, SHIN.z1 - 1)
  }
  // Thin stick legs cast a thin shadow, so the closing hold gets a firmer contact shadow under the feet.
  const fig = view === 'dig' || view === 'today' ? guide() : view === 'sea' ? guide(0.62) : null
  const G = K.NOW.ground,
    FL = K.NOW.floor
  return (u, d, sc) => {
    const shot = sc.shot,
      guards = [],
      later = []
    let pos, at, fov
    if (view === 'dig') {
      // April 2019: the onlooker at the open edge of a trench near Shinagawa Station, peering at a run of stone.
      const P = [17.2, G, 600.5]
      pos = [22.6, G + 4.4, 605]
      at = [9.5, -0.6, 597.5]
      fov = 50
      const peer = ease(wf('uncovered', shot) - 10, 14)
      fig(P[0], P[1], P[2], { j: GUIDE.j, dir: -1, em: peer > 0.5 ? 'shock' : 'calm', bend: 0.34 * peer, ...(peer > 0.5 ? ARMS.peer : {}) })
      card('April 2019', 'near Shinagawa Station', ease(wf('april', shot), 8))
      corner('Illustration')
      later.push(() => sightline(cam, 'figure', [P[0], P[1] + 1.2, P[2]], 26, [site.hoard]))
      later.push(() => sightline(cam, 'stone', [8.6, 0.2, 597], 30, [site.hoard]))
    } else if (view === 'overhead' || view === 'plan') {
      // 2020: the long excavated wall, then the camera settles on the No. 7 gap.
      const settle = view === 'overhead' ? ease(wf('revealed', shot), 40) : 1
      pos = [lerp(70, 34, settle), lerp(75, 30, settle), lerp(110, 34, settle)]
      at = [-2, 0, lerp(-12, -2, settle)]
      fov = 44
      corner('Reconstruction')
      if (view === 'overhead') {
        card('2020 · full excavation', 'Minato City', ease(wf('full', shot), 8) * (1 - ease(wf('revealed', shot) + 10, 10)))
        fx.push(() => {
          const [x, y] = screen(-4, 3, 0)
          I.fade(ease(wf('bridge', shot), 8))
          I.label('No. 7 bridge', x, y - 70, 150, 17, '#ffffff', 5, COL.ink)
          I.end()
        })
      } else {
        fx.push(() => {
          const [x, y] = screen(-4, 3, 0)
          I.label('No. 7 bridge', x, y - 70, 150, 17, '#ffffff', 5, COL.ink)
        })
        card('Spring 2028 · planned', 'news report, Oct 2026', ease(wf('planned', shot), 8))
      }
      later.push(() => guard('gap', -1, 0, 0, 30))
    } else if (view === 'today') {
      // The dry gap at the frame-0 height and angle; the onlooker walks in along the boat's path.
      // Matched to frame 0 at the cut, then a slow push toward the gap mouth.
      // From the frame-0 view, a slow push round onto the gap's line so both dry abutments face each other.
      const push = s(0, 1, u)
      pos = [lerp(FRAME0.pos[0], 26, push), lerp(FRAME0.pos[1], 1.4, push), lerp(FRAME0.pos[2], 4, push)]
      at = [lerp(FRAME0.at[0], 0, push), lerp(FRAME0.at[1], 1.0, push), lerp(FRAME0.at[2], -1, push)]
      fov = 40
      const walk = clamp((F - wf('gap', shot) - 6) / 54)
      const P = [lerp(15, 8.2, walk), FL + 0.06, lerp(-1.6, 0.3, walk)]
      fig(P[0], P[1], P[2], { j: GUIDE.j, dir: -1, walk: walk < 1 ? F * 0.34 : 0, em: 'calm' })
      corner('Illustration')
      card('National historic site since 2021', 'Agency for Cultural Affairs', ease(wf('asked', shot), 8))
      later.push(() => sightline(cam, 'figure', [P[0], P[1] + 1.2, P[2]], 26, [site.rem, site.hoard]))
      later.push(() => sightline(cam, 'gap', [9.6, 0.3, 0], 24, [site.rem, site.hoard]))
    } else if (view === 'sea') {
      // Where the sea was: towers and filled land at ground level, no water in view. The camera settles in the pause.
      const settle = s(0, 1, clamp((F - wf('went', shot)) / (wf('and', shot) - wf('went', shot))))
      // A gentler tilt than the towers alone would want, so the onlooker stays above the Shorts title area.
      pos = [lerp(-2, 0, settle), G + 1.0, lerp(333, 330, settle)]
      at = [lerp(40, 50, settle), lerp(46, 48, settle), lerp(140, 120, settle)]
      fov = 60
      const P = [1.2, G, 318.5]
      const turn = F >= wf('land', shot, 1) - 6
      fig(P[0], P[1], P[2], { j: GUIDE.j, dir: turn ? 1 : -1, em: turn ? 'joy' : 'calm', tilt: turn ? -0.08 : 0 })
      corner('Illustration')
      later.push(() => sightline(cam, 'figure', [P[0], P[1] + 1.2, P[2]], 26, [site.hoard]))
    }
    camera(pos, at, fov)
    return [...guards, ...later.map((g) => g())]
  }
}

const bay = (view) => () => causeway(view)

// ───────────────────────── Cartoon remake (film-toon) ─────────────────────────
// 21 shots after the verified reference analysis: dissolves of 5–10 f, one hard-cut burst, a camera that is
// nearly always moving (eased moves of 26–40 f, push creep on every hold) and close reaction shots of the
// onlooker. The take, the facts, the map geometry and every card's text are unchanged.
const mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const ss5 = (k) => ((k = clamp(k)), k * k * k * (k * (k * 6 - 15) + 10))
const outC = (k) => 1 - (1 - clamp(k)) ** 3
// Smooth trapezoid: speed eases up over the first ramp a (a fraction of the move), holds, and eases down over the
// last ramp b (the plan's 9-11 f ease-in and ease-out), so a long move peaks lower than smootherstep's 1.875x.
function trapz(t, a, b = a) {
  t = clamp(t)
  const A = 1 - (a + b) / 2
  if (t < a) return (a * ((t / a) ** 3 - (t / a) ** 4 / 2)) / A
  if (t <= 1 - b) return (t - a / 2) / A
  const y = (1 - t) / b
  return 1 - (b * (y ** 3 - y ** 4 / 2)) / A
}
// A long move between two framings with a nearly even image speed: the distance to the aim shrinks on a power
// mean (p 0.2, close to geometric), and the aim, view direction and lens follow the distance, not the clock.
function glide(a, b, k, p = 0.2) {
  const L0 = a.pos.map((v, i) => v - a.at[i]),
    L1 = b.pos.map((v, i) => v - b.at[i]),
    D0 = Math.hypot(...L0),
    D1 = Math.hypot(...L1),
    D = ((1 - k) * D0 ** p + k * D1 ** p) ** (1 / p),
    g = (D0 - D) / (D0 - D1),
    u0 = L0.map((v) => v / D0),
    u1 = L1.map((v) => v / D1),
    om = Math.acos(Math.min(1, Math.max(-1, u0[0] * u1[0] + u0[1] * u1[1] + u0[2] * u1[2]))),
    dir = u0.map((v, i) => (Math.sin((1 - g) * om) * v + Math.sin(g * om) * u1[i]) / Math.sin(om)),
    at = mixv(a.at, b.at, g)
  return { pos: at.map((v, i) => v + D * dir[i]), at, fov: lerp(a.fov, b.fov, g), roll: 0 }
}
// Ease with a cruise: sine ramps over the first and last r of the move, constant speed between
// (peak speed 1/(1-r) of the mean, against 1.875 for smootherstep).
function cruise(t, r = 0.4) {
  t = clamp(t)
  const k = 1 / (1 - r)
  if (t < r) return k * (t / 2 - (r / (2 * PI)) * sin((PI * t) / r))
  if (t > 1 - r) return 1 - cruise(1 - t, r)
  return k * (t - r / 2)
}
// Camera keys [frame, pos, at, fov, easing, roll]. The easing names the segment that starts at that key:
// 'lin' for creep and tracking, 'out' for reveals that stop dead, anything else smootherstep.
function keyed(keys, f = F) {
  let i = 0
  while (i < keys.length - 1 && keys[i + 1][0] <= f) i++
  const a = keys[i],
    b = keys[i + 1]
  if (!b || f <= a[0]) return { pos: a[1], at: a[2], fov: a[3], roll: a[5] ?? 0 }
  const t = (f - a[0]) / (b[0] - a[0]),
    k = a[4] === 'lin' ? t : a[4] === 'out' ? outC(t) : ss5(t)
  return { pos: mixv(a[1], b[1], k), at: mixv(a[2], b[2], k), fov: lerp(a[3], b[3], k), roll: lerp(a[5] ?? 0, b[5] ?? 0, k) }
}
// Monotone cubic through [frame, value] keys (Fritsch-Carlson), with the end slopes given: a move whose speed
// is continuous at every key and never overshoots.
function pchip(keys, n, m0, m1) {
  const N = keys.length,
    d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0])),
    m = keys.map((_, i) => (i === 0 ? m0 : i === N - 1 ? m1 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))
  if (n <= keys[0][0]) return keys[0][1]
  let i = 0
  while (i < N - 2 && keys[i + 1][0] < n) i++
  if (n >= keys[N - 1][0]) return keys[N - 1][1] + m1 * (n - keys[N - 1][0])
  const h = keys[i + 1][0] - keys[i][0],
    t = (n - keys[i][0]) / h,
    t2 = t * t,
    t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1]
}
// Camera x through the No. 7 for gap-trip, frames after 1153 (the deck spans x = ±2.65 at TP +2.2 to +3.0).
// Solved for image speed: over the open water and while the abutments sweep out of frame it stays near
// 0.075 of the frame width a frame (about 0.54 v / (x - 4) for camera speed v in metres a frame); under the
// deck, where the sea and the boat fill most of the frame, it can run faster; it leaves the deck at about 1177.
const GAP_TRIP = [
  [0, 21.0],
  [2, 20.37],
  [4, 18.94],
  [6, 16.72],
  [8, 13.85],
  [10, 11.36],
  [12, 9.51],
  [14, 8.12],
  [16, 7.08],
  [17, 6.47],
  [18, 5.6],
  [19, 4.45],
  [20, 3.3],
  [21, 2.2],
  [22, 1.1],
  [23, 0.08],
  [24, -0.85],
  [25, -1.6],
  [26, -2.15],
  [27, -2.5],
  [28, -2.72],
]
// A push creep of rate per frame, by narrowing the lens: the same framing a little tighter.
const creep = (fov, frames, rate = 0.002) => fov / (1 + rate * frames)
// Snap a card or label on two frames before its word; it stays while its claim is on screen.
const snap = (frame) => (F >= frame - 2 ? 1 : 0)
// The restyled onlooker, measured on the rig: head-skin width and face-centre height above the feet (metres).
const HEAD = { d: 0.57, face: 1.455 }
// Frame the onlooker's face: frac is head height over frame height, faceY the face centre from the top.
// yaw is the direction from the figure to the camera (radians, 0 = +x, π/2 = +z); lift raises the camera.
function onFace(P, { frac = 0.25, fov = 36, yaw = 0, lift = 0, faceY = 0.42, dx = 0 } = {}) {
  const H = HEAD.d / frac,
    d = H / (2 * Math.tan((fov * PI) / 360)),
    fy = P[1] + HEAD.face,
    at = [P[0] - dx * Math.sin(yaw), fy - (0.5 - faceY) * H, P[2] + dx * Math.cos(yaw)]
  return { pos: [P[0] + d * cos(yaw), at[1] + lift, P[2] + d * sin(yaw)], at, fov }
}
const K_ = (f, v, ease) => [f, v.pos, v.at, v.fov, ease]
// Feet in world space for the inked rig. The card faces the camera, so its standing soles sit 19 actor units either
// side of the anchor along the camera's (horizontal) right: stance() gives those points for this frame's camera,
// [a = -1, a = +1]. plant() turns world sole points back into the rig's per-foot offsets (opt.feet), so a foot
// that is held at a world point never slides while the body or the camera moves. Call both after camera().
function stance(fig, P, dir) {
  const r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize().multiplyScalar(19 * dir * fig.k)
  return [-1, 1].map((a) => [P[0] + a * r.x, P[1], P[2] + a * r.z])
}
function plant(fig, P, dir, feet) {
  const [px, py] = screen(...P),
    r = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(fig.k),
    unit = screen(P[0] + r.x, P[1] + r.y, P[2] + r.z)[0] - px
  return feet.map((w, i) => {
    const [x, y] = screen(...w)
    return [((x - px) / unit) * dir - (i ? 19 : -19), (y - py) / unit]
  })
}
// One smooth camera coordinate through four keys (frames f0-f3): a monotone cubic through the first three that
// enters a little faster and only decelerates (no bump), then from f2 to f3 a smootherstep blend from the line
// leaving f2 to the closing creep line (velocity vD) through f3, so speed and acceleration are continuous at
// f2 and f3 and the move peaks mid-segment, then a linear creep after f3.
function settle(vals, frames, vD, f = F) {
  const hm = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b)),
    d = vals.slice(1).map((v, i) => (v - vals[i]) / (frames[i + 1] - frames[i])),
    vB = hm(d[1], d[2])
  if (f <= frames[2])
    return pchip(
      frames.slice(0, 3).map((n, i) => [n, vals[i]]),
      f,
      1.5 * d[0] - 0.5 * hm(d[0], d[1]),
      vB,
    )
  if (f >= frames[3]) return vals[3] + vD * (f - frames[3])
  const k = ss5((f - frames[2]) / (frames[3] - frames[2]))
  return (1 - k) * (vals[2] + vB * (f - frames[2])) + k * (vals[3] + vD * (f - frames[3]))
}
// A face changes in one frame on its word; the sweat drop is a recurring prop.
function faceAt(list, fallback = 'calm') {
  let em = fallback
  for (const [f, e] of list) if (F >= f) em = e
  return em
}
// Thought bubble beside the head with a plain pictogram (ruler, coin, little locomotive). Neutral: never crossed out.
function bubble(kind, x, y, scale = 1, alpha = 1) {
  if (alpha <= 0) return
  fx.push((c) => {
    c.save()
    c.globalAlpha *= alpha
    c.translate(x, y)
    c.scale(scale, scale)
    c.lineJoin = c.lineCap = 'round'
    c.fillStyle = '#ffffff'
    c.strokeStyle = '#312426'
    c.lineWidth = 4
    for (const [bx, by, r] of [[-46, 56, 7], [-30, 38, 11]]) {
      c.beginPath()
      c.arc(bx, by, r, 0, 2 * PI)
      c.fill()
      c.stroke()
    }
    c.beginPath()
    c.ellipse(16, -6, 62, 46, 0, 0, 2 * PI)
    c.fill()
    c.stroke()
    c.lineWidth = 3.5
    if (kind === 'ruler') {
      c.fillStyle = '#f2c94c'
      c.beginPath()
      c.rect(-26, -18, 84, 24)
      c.fill()
      c.stroke()
      for (let i = 0; i < 8; i++) {
        c.beginPath()
        c.moveTo(-18 + i * 10, -18)
        c.lineTo(-18 + i * 10, i % 2 ? -10 : -5)
        c.stroke()
      }
    } else if (kind === 'coin') {
      c.fillStyle = '#f2c94c'
      c.beginPath()
      c.arc(16, -6, 26, 0, 2 * PI)
      c.fill()
      c.stroke()
      c.beginPath()
      c.arc(16, -6, 16, 0, 2 * PI)
      c.stroke()
    } else {
      // A little locomotive with a sparkle.
      c.fillStyle = '#2f9e6e'
      c.beginPath()
      c.rect(-14, -22, 46, 26)
      c.rect(26, -36, 18, 40)
      c.fill()
      c.stroke()
      c.beginPath()
      c.rect(-6, -36, 8, 14)
      c.fill()
      c.stroke()
      c.fillStyle = '#312426'
      for (const wx of [-4, 14, 34]) {
        c.beginPath()
        c.arc(wx, 8, 7, 0, 2 * PI)
        c.fill()
      }
      c.fillStyle = '#ffe066'
      c.beginPath()
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 4 : 12,
          a = (i * PI) / 4
        c.lineTo(58 + r * Math.sin(a), -34 - r * Math.cos(a))
      }
      c.closePath()
      c.fill()
      c.stroke()
    }
    c.restore()
  })
}
// Upper-band source card for cutaways (y 150–300 of 960).
const upperCard = (text, sub, alpha) => card(text, sub, alpha, 158)

// Word frames used across shots (from src/words.js, the approved take).
const at_ = (word, n = 0) => wf(word, undefined, n)

// The train's place along the wall in the bay shots (the crane runs its own, faster clock).
const trainZ = (view, f) => (view === 'crane' ? 16 - 0.2 * (f - 899) : 5 - 0.16 * f)
// Visible causes for the early sound cues (assets/timing.json mix): spray where a wave meets the stone (splash 0
// and 940), a puff from the chimney (steam 8 and 968) and a short narrow jet from the brass column in front of the
// cab (whistle 34). Soft white particles, seeded so every render gives the same pixels, each fading in from nothing.
// A puff leaves the chimney where it was at that frame, so it stays in the air behind the moving train.
function cueFx(view) {
  const list = [],
    add = (o) => list.push(particles(scene, { kind: 'steam', ...o })),
    chimney = (f) => [0, K.TP.rail + 3.62, trainZ(view, f) - 2.96],
    // The whistle stands above the cab roof's front edge (roof top rail + 3.21, front edge at local z 1.7), so the jet
    // trails back OVER the roof as the train runs on; from the dome-side column under the overhang it streamed into the cab.
    column = (f) => [0.12, K.TP.rail + 3.4, trainZ(view, f) + 1.62],
    puff = (at, seed) =>
      add({ count: 12, seed, range: [at - 4, at + 1], life: 24, from: chimney, style: { size: 0.9, vy: 2.4, g: -2.2, spread: 0.5, edge: 0.22, rim: 0.45 } }),
    splash = (range, origin, seed, k = 1, foam = 28, spray = 18) => {
      // Droplets thrown up and falling back into the sea, over a patch of foam at the waterline (k scales it).
      add({ count: Math.round(24 * k), seed, range, life: spray, origin, style: { size: 0.6 * k, vy: 3.2 * Math.sqrt(k), g: -9.8, spread: 1.1 * k, edge: 0.2, rim: 0.4 } })
      add({ count: 8, seed: seed + 1, range: [range[0] + 2, range[1] + 3], life: foam, origin, style: { size: 1.1 * k, vy: 0.12, g: 0, spread: 0.6 * k, peak: 0.75, edge: 0.25, rim: 0.5 } })
    }
  if (view === 'hook') {
    // On the south abutment's foot, left in frame 0 and clear of the boat on the right: the slap has just
    // happened, so the spray is up on frame 0 itself.
    splash([-12, -2], [8.1, 0.05, 4.4], 11)
    puff(8, 12)
    // The whistle sounds for about 1.4 s from 34; the jet is up on 34 and stops as the dive closes on the deck.
    add({ count: 90, seed: 13, range: [31, 66], life: 12, from: column, style: { size: 0.5, vy: 3.5, g: -4, spread: 0.1, edge: 0.18, rim: 0.35 } })
  } else {
    // A wave on the outer row of piles between the caption and the right edge; the spray is up as the slap is
    // heard. The camera tracks the train, so the spray drifts back toward the caption after 942: it is short-lived
    // and gone by about 950, while still well to the right of the words.
    splash([935, 940], [13.6, 0.05, 13.1], 21, 1.1, 8, 10)
    puff(968, 22)
  }
  return (f) => list.forEach((p) => p.update(f))
}

// 1872 bay for the remake.
function bayRemake(view) {
  const w = bay1872()
  const fig = ['hook', 'why', 'g1', 'g2', 'g3', 'hard', 'defence', 'locals'].includes(view) ? guide() : null
  const SPOT = [K.EMB.shore - 2.2, K.TP.road, 6],
    // At the revetment edge above the moored boats, for 'And the locals?'.
    EDGE = [K.EMB.shore - 0.8, K.TP.road, 11.0],
    HERE = view === 'locals' ? EDGE : SPOT
  // Two generic boatmen mending a net in the beached boats (illustrative, not petitioning).
  const menders =
    view === 'locals'
      ? [inked(player('boatman', ADULT * 0.92, false, 512), { contact: 0 })]
      : null
  // The guesses are filmed down one axis from inland: the onlooker in front, the wall and train beyond.
  const GUESS_YAW = 2.6
  const cues = view === 'hook' || view === 'crane' ? cueFx(view) : null
  return (u, d, sc) => {
    let v,
      pose = { j: GUIDE.j, em: 'calm', dir: 1 }
    const guards = [],
      later = []
    // The train crawls north on the wall; in the hook it crosses the No. 7 deck while the camera is close.
    w.train.position.z = trainZ(view, F)
    cues?.(F)
    if (view === 'hook') {
      const close = { pos: [27, 1.5, 2.6], at: [0, 2.3, 0], fov: 44 },
        close2 = { pos: [27, 1.5, 1.4], at: [0, 2.3, -1.0], fov: 42 },
        wide = { pos: [58, 46, 84], at: [-36, 2, -10], fov: 46 },
        med = onFace(SPOT, { frac: 0.12, fov: 30, yaw: 0.5 })
      const keys = [
        [0, FRAME0.pos, FRAME0.at, FRAME0.fov, 'lin'],
        [34, [FRAME0.pos[0], FRAME0.pos[1], FRAME0.pos[2] - 1.0], [FRAME0.at[0], FRAME0.at[1], FRAME0.at[2] - 1.0], creep(FRAME0.fov, 34, 0.001)],
        K_(66, close, 'lin'),
        K_(127, close2),
        [165, wide.pos, wide.at, wide.fov, 'lin'],
        [200, wide.pos, wide.at, creep(wide.fov, 35, 0.0012)],
        K_(231, med, 'lin'),
        [254, med.pos, med.at, creep(med.fov, 23, 0.002)],
      ]
      // 190-231: the glide down across the water to the onlooker, 41 f with 10 f ease-in and ease-out and an
      // even image speed (peak about 0.08 W/f), landing on the same framing at 231 ('there.').
      v = F > 190 && F < 231 ? glide(keyed(keys, 190), med, trapz((F - 190) / 41, 10 / 41)) : keyed(keys)
      sail(w, lerp(19.5, 13, u), lerp(-0.6, 0.2, u), 0, F, v)
      pose = { ...pose, dir: F < 20 ? -1 : 1, em: faceAt([[0, 'calm'], [242, 'puzzled']]) }
      corner('Reconstruction')
      // The No. 7 deck stays in the sightline until the glide swings away from it to the shore.
      if (F < 194) later.push(() => sightline(cam, 'train', [0, 4.6, clamp(w.train.position.z + 2, -40, 40)], 40, w.blockers))
      else if (F < 231) later.push(() => guard('shore road', v.at[0], v.at[1], v.at[2], 30))
    } else if (view === 'why') {
      // Solved so the onlooker sits left of centre and the No. 7 right of it: 13° apart settling to 8.6°.
      const a = { pos: [-80.4, 3.4, 9.0], at: [0, 2.2, -9.6], fov: 36 },
        b = { pos: [-80.6, 3.4, 8.15], at: [0, 2.4, -6.2], fov: 36 }
      v = keyed([K_(255, a, 'out'), K_(277, b, 'lin'), [290, b.pos, b.at, b.fov, 'lin'], [317, b.pos, b.at, creep(b.fov, 27, 0.003)]])
      // The boat comes in through the channel, turns its bow toward the north abutment and drifts across onto
      // it: the bow shoulder knocks the channel face at 304 (the wood knock) while still moving, rebounds a
      // few centimetres and settles against the stone. Seen from inland, the drift is the sideways part.
      const hE = -0.35,
        gapZ = -K.EMB.gap + 0.005 - hullReach(w, hE),
        tz = clamp((F - 262) / 42),
        back = F > 304 && F < 313 ? 0.1 * sin((PI * (F - 304)) / 9) * Math.exp(-(F - 304) / 6) : 0,
        heading = hE * ss5((F - 255) / 45) + 0.3 * back
      sail(w, lerp(12, 6.4, ss5((F - 255) / 43)), lerp(0.2, gapZ, 0.3 * ss5(tz) + 0.7 * tz * tz * (2 - tz)) + back, heading, F, v)
      const shrug = F >= 290
      pose = {
        ...pose,
        dir: -1,
        em: faceAt([[255, 'puzzled'], [290, 'worry']]),
        tilt: F >= 277 && F < 290 ? -0.1 : shrug ? -0.12 : 0,
        sweat: F >= 298 ? 1 : 0,
        ...(shrug ? ARMS.shrug : {}),
      }
      corner('Reconstruction')
    } else if (view === 'g1' || view === 'g2' || view === 'g3') {
      // Through the burst a slow pan carries him toward the centre (about 1.5 px/f) on top of the push creep, so each
      // hold reads as moving. The close-up keeps the whole hat in frame with the face near 0.37 W, which also keeps
      // the jacket's button column well left of the caption (no stray colon beside 'off?').
      const frac = view === 'g1' ? 0.12 : view === 'g2' ? 0.2 : 0.29,
        fov = view === 'g1' ? 34 : view === 'g2' ? 32 : 30,
        faceY = view === 'g3' ? 0.44 : 0.42,
        base = onFace(SPOT, { frac, fov, yaw: GUESS_YAW, faceY, dx: view === 'g1' ? -0.5 : view === 'g2' ? -0.26 : -0.135 }),
        fin = onFace(SPOT, { frac, fov, yaw: GUESS_YAW, faceY, dx: view === 'g1' ? -0.34 : view === 'g2' ? -0.17 : -0.135 }),
        n = sc.cut,
        end = sc.cut + (view === 'g1' ? 24 : view === 'g2' ? 30 : 31),
        rate = view === 'g1' ? 0.0035 : 0.003
      if (view === 'g3') {
        // A slow tilt down through the shot with a short, quicker tilt past the chin (388-400, 0.11 m) on the swish
        // at 398; the creep runs straight through, so the camera never stops. The hat crown stays clear of the tag.
        const tilt = 0.11 * ss5((F - 388) / 12) + 0.0016 * (F - n)
        v = { pos: base.pos, at: [base.at[0], base.at[1] - tilt, base.at[2]], fov: creep(fov, F - n, rate), roll: 0 }
      } else v = keyed([[n, base.pos, base.at, base.fov, 'lin'], [end, fin.pos, fin.at, creep(fov, end - n, rate)]])
      camera(v.pos, v.at, v.fov, v.roll ?? 0)
      const count = view === 'g1' ? 1 : view === 'g2' ? 2 : 3
      pose = {
        ...pose,
        dir: -1,
        em:
          view === 'g1'
            ? 'puzzled'
            : view === 'g2'
              ? faceAt([[342, 'smug'], [352, 'blink'], [354, 'smug']])
              : faceAt([[372, 'smug'], [380, 'deadpan'], [386, 'blink'], [388, 'deadpan']]),
        count,
        countHand: 'left',
      }
      if (view === 'g1') {
        // 'Shorter?': eyes and an ink index finger on the wall line across the water (checked by the hand rig).
        const wall = sightline(cam, 'wall', [0, 3.9, -26], 18, [w.shore])
        wall.visible = !wall.occludedBy
        guards.push(wall)
        pose = { ...pose, dir: 1, pose: 'point', point: true, pointAt: wall }
      }
      sail(w, 30, 40, 0)
      corner('Reconstruction')
      later.push(() => {
        const [hx, hy] = screen(SPOT[0], SPOT[1] + HEAD.face + 0.1, SPOT[2])
        bubble(view === 'g1' ? 'ruler' : view === 'g2' ? 'coin' : 'loco', hx + (view === 'g1' ? 96 : view === 'g2' ? 128 : 150), hy - (view === 'g1' ? 92 : 128), view === 'g1' ? 0.9 : view === 'g2' ? 1.05 : 1.2)
      })
    } else if (view === 'hard') {
      // He stands right of centre and a little higher, so the jacket's button column sits above and right of the
      // caption, clear of every word (no 'hard:' or 'get.:').
      const a = onFace(SPOT, { frac: 0.2, fov: 34, yaw: 0.25, dx: 0.24, faceY: 0.41 }),
        b = onFace(SPOT, { frac: 0.2, fov: 34, yaw: 0.31, dx: 0.24, faceY: 0.41 })
      v = keyed([[556, a.pos, a.at, a.fov, 'lin'], [592, b.pos, b.at, creep(34, 36, 0.002)]])
      pose = { ...pose, dir: F < 559 ? -1 : 1, em: faceAt([[556, 'calm'], [562, 'worry']]), sweat: F >= 570 ? 1 : 0 }
      sail(w, 40, 60, 0)
      corner('Reconstruction')
      upperCard('hard to acquire', 'Agency for Cultural Affairs', snap(562))
    } else if (view === 'defence') {
      // An eased push (727-750) on top of a steady creep and a slow truck left (7 cm) that run through the whole
      // shot, so the camera never stops: about 1.5 px/f after the push. A truck, not a pan: the sun is almost in the
      // plane of this view, and turning the camera a degree would flip his lit side mid-shot.
      const push = ss5((F - 727) / 23),
        c = onFace(SPOT, { frac: lerp(0.24, 0.27, push), fov: 38, yaw: 0.45, lift: lerp(-0.9, -0.95, push), faceY: 0.5 }),
        tr = -0.07 * clamp((F - 727) / 47),
        side = [-tr * Math.sin(0.45), 0, tr * Math.cos(0.45)]
      v = { pos: c.pos.map((x, i) => x + side[i]), at: c.at.map((x, i) => x + side[i]), fov: creep(38, F - 727, 0.0025) }
      pose = { ...pose, em: faceAt([[727, 'deadpan'], [734, 'eyepop'], [749, 'shock'], [761, 'blink'], [763, 'deadpan']]) }
      sail(w, 40, 60, 0)
      corner('Reconstruction')
      upperCard('Refused to hand over the land, citing national defence', 'Minato City Local History Museum', 1)
    } else if (view === 'crane') {
      // From top-down and north-up (the map's angle) down to water level beside the train on the wall.
      const tz = w.train.position.z + 4,
        low = { pos: [30, 3.1, tz + 15], at: [0, 3.6, tz - 2], fov: creep(44, Math.max(0, F - 936), 0.0015) },
        L = low.pos.map((x, i) => x - low.at[i]),
        D1 = Math.hypot(...L),
        D0 = Math.hypot(0.4, 150, 1.2),
        // 899-947: eases in under the dissolve (10 f), cranes down at an even image speed (peak about 0.07 W/f) and
        // eases out (14 f) into the close view before the first deck-joint clack (954). The camera swings round on a
        // sphere about the aim, so the top-down view turns smoothly (no snap of the heading at the top), the roll is
        // gone before the horizon shows, and most of the descent happens while it is still high.
        k = trapz((F - 899) / 48, 10 / 48, 14 / 48),
        D = ((1 - k) * Math.sqrt(D0) + k * Math.sqrt(D1)) ** 2,
        g = (D0 - D) / (D0 - D1),
        th = lerp(Math.atan2(1.2, 0.4), Math.atan2(L[2], L[0]), k),
        ph = lerp(Math.asin(150 / D0), Math.asin(L[1] / D1), 1 - (1 - g) ** 1.5),
        // Aimed 22 m east of the line at the top, so the wall and train run down the left of the frame (where the
        // map's offshore line ran) and clear of the centred caption. The offset eases out in two stages: most of it
        // while the camera is high and slow (899-915), the rest after the crane's peak speed (915-931), so the
        // peak image speed barely rises and the path is the line-centred one from 931.
        east = 22 * (0.72 * (1 - ss5((F - 899) / 16)) + 0.28 * (1 - ss5((F - 915) / 16))),
        at = low.at.map((x, i) => x * g + (i === 0 ? east : 0))
      v = { pos: [at[0] + D * cos(ph) * cos(th), at[1] + D * sin(ph), at[2] + D * cos(ph) * sin(th)], at, fov: lerp(50, low.fov, g), roll: lerp(-0.4, 0, ss5(k / 0.65)) }
      // Parked well south-east, out of the top-down view (the aim starts east of the line) and behind the low camera.
      sail(w, 40, 150, 0)
      corner('Reconstruction')
      card('Inoue Masaru, railway pioneer', '(later recollection)', snap(948), 158)
      if (F >= 930) later.push(() => sightline(cam, 'train', [0, 4.6, w.train.position.z + 2], 40, w.blockers))
      else later.push(() => guard('wall', 0, 3, lerp(w.train.position.z - 30, v.at[2], k), 40))
    } else if (view === 'locals') {
      // High angle from inland: he is left of centre, a moored boat and its mender below and beyond him on the right.
      const a = onFace(EDGE, { frac: 0.13, fov: 44, yaw: 3.44, lift: 3.0, dx: -0.5, faceY: 0.34 }),
        b = onFace(EDGE, { frac: 0.13, fov: 44, yaw: 3.37, lift: 3.0, dx: -0.5, faceY: 0.34 })
      v = keyed([[1080, a.pos, a.at, a.fov, 'lin'], [1108, b.pos, b.at, creep(34, 28, 0.002)]])
      pose = { ...pose, dir: F < 1095 ? 1 : -1, em: faceAt([[1080, 'calm'], [1085, 'puzzled']]), bend: F < 1095 ? 0.1 : 0 }
      // A local fishing boat out on the inner water, its fisherman mending a net; a wave rocks it at 1092.
      // The wave rolls it about its keel, so the floorboards stay above the sea.
      const rock = F >= 1090 ? Math.exp(-(F - 1090) / 10) * sin((F - 1090) * 0.5) : 0
      const fb = w.beached[2]
      fb.position.set(-62 + 0.01 * (F - 1080), -0.12, 16)
      fb.rotation.order = 'YXZ'
      fb.rotation.set(0.03 * sin(F * 0.21) + 0.09 * rock, 0.5, 0.015 * sin(F * 0.17))
      fb.updateMatrixWorld()
      // Lighter, finer shadows for this high close view: the cascade is fitted to the near beach, the full
      // shadow on the sand is about half the sunlit sand, and it starts at his soles (the default bias spans
      // 0.16 m along the sun's rays over the cascades' depth, which left a gap under his feet).
      const csm = w.set.scene.userData.photoreal.csm
      if (csm && csm.maxFar !== 100) {
        csm.maxFar = 100
        for (const l of csm.lights) {
          l.shadow.intensity = 0.8
          l.shadow.normalBias = 0.012
          l.shadow.bias = -0.00003
        }
      }
      menders.forEach((m, i) => {
        const mend = sin(F * 0.25 + i * 2),
          feet = fb.localToWorld(new T.Vector3(0.18, K.BOAT.floor, 0.1)),
          o = { j: 4 + i, dir: i ? -1 : 1, bend: 0.35 },
          // Hands apart and level in front of the torso, working the net taut and slack.
          left = armTo(-1, [-48 + 5 * mend, -158 - 3 * mend], o),
          right = armTo(1, [52 - 5 * mend, -160 + 3 * mend], o)
        m(feet.x, feet.y, feet.z, { ...o, em: 'calm', left, right }, (q) => {
          // The net strung between the two ink-ball hands, sagging below them and draping down into the boat.
          const [ax, ay] = I.RIG.hand(-1, left, o),
            [bx, by] = I.RIG.hand(1, right, o),
            rows = 6,
            cols = 9,
            drop = 96,
            // Each row hangs a little deeper in the middle than the one above: a curtain from the head rope.
            P = (u, r) => {
              const spread = 1 + 0.45 * r,
                y0 = ay + (by - ay) * u + (18 + 26 * r) * 4 * u * (1 - u)
              return [(ax + bx) / 2 + ((ax - bx) / 2) * (1 - 2 * u) * spread, y0 + drop * r + 4 * r * sin(u * 7 + F * 0.2)]
            }
          q.save()
          q.lineCap = q.lineJoin = 'round'
          // A faint fill so the mesh reads as one net at phone size.
          q.fillStyle = 'rgba(110,92,66,0.34)'
          q.beginPath()
          for (let k = 0; k <= cols; k++) q.lineTo(...P(k / cols, 0))
          for (let k = cols; k >= 0; k--) q.lineTo(...P(k / cols, 1))
          q.fill()
          q.strokeStyle = '#4e3f2e'
          q.lineWidth = 2.6
          for (let r = 1; r <= rows; r++) {
            q.beginPath()
            for (let k = 0; k <= cols; k++) q.lineTo(...P(k / cols, r / rows))
            q.stroke()
          }
          for (let k = 0; k <= cols; k++) {
            q.beginPath()
            for (let r = 0; r <= rows; r++) q.lineTo(...P(k / cols, r / rows))
            q.stroke()
          }
          // The head rope between the hands, with cork floats.
          q.strokeStyle = '#312426'
          q.lineWidth = 4.5
          q.beginPath()
          for (let k = 0; k <= cols; k++) q.lineTo(...P(k / cols, 0))
          q.stroke()
          q.fillStyle = '#f2dcae'
          q.lineWidth = 2.5
          for (let k = 1; k < cols; k += 2) {
            const [x, y] = P(k / cols, 0)
            q.beginPath()
            q.ellipse(x, y, 6, 4.5, 0, 0, 2 * PI)
            q.fill()
            q.stroke()
          }
          q.restore()
        })
      })
      sail(w, 40, 60, 0)
      corner('Reconstruction')
    } else if (view === 'gap') {
      // The frame-0 boat is sculled in through the No. 7; the camera follows it through the gap.
      // Aimed low so the boat rides above the caption dock on both sides of the gap.
      const sea1 = { pos: [26, 1.5, 0.8], at: [0, 0.5, 0], fov: 46 },
        sea2 = { pos: [21, 1.5, 0.6], at: [0, 0.5, 0], fov: 46 }
      v = keyed([K_(1109, sea1, 'lin'), K_(1153, sea2)])
      // The trip through the gap, 1153-1181: one continuous push that leaves the sea-side creep at its own speed,
      // runs fastest over open water, eases while the deck comes overhead (so the image never whips) and settles
      // into a creep on the land side. Progress along the move also carries the aim down the boat's path and the
      // slight widening of the lens.
      if (F > 1153) {
        const x = pchip(GAP_TRIP, F - 1153, -(sea1.pos[0] - sea2.pos[0]) / 44, -0.12),
          end = GAP_TRIP[GAP_TRIP.length - 1][1],
          q = (sea2.pos[0] - x) / (sea2.pos[0] - end),
          to = { pos: [end, 1.62, 0.3], at: [end - 24, -1.2, 0], fov: 50 }
        v = { pos: [x, lerp(sea2.pos[1], to.pos[1], q), lerp(sea2.pos[2], to.pos[2], q)], at: mixv(sea2.at, to.at, q), fov: lerp(sea2.fov, to.fov, q) }
      }
      // The track's rail chairs over the span cast their shadows through the shadowless deck onto the open water
      // as two rows of dark blobs (1160-1166): in this view the chairs cast no shadow.
      if (!w.chairsQuiet) {
        scene.getObjectByName('track')?.traverse((o) => o.isInstancedMesh && (o.castShadow = false))
        w.chairsQuiet = true
      }
      const aft = sail(w, 13 - 0.45 * (F - 1109), 0.15, 0, F, v)
      corner('Reconstruction')
      // The label fades out (1143-1147) before the residents' card snaps in, so the two never stack.
      const lab = snap(1126) * (1 - ease(1143, 4))
      fx.push(() => {
        const [x, y] = screen(0, K.TP.rail + 1.6, -1.5)
        I.fade(lab)
        I.label('No. 7 bridge (reconstruction)', x, y - 30, 250, 15, '#ffffff', 5, COL.ink)
        I.end()
      })
      upperCard("Gaps left at local residents' request", 'Agency for Cultural Affairs', snap(1149))
      later.push(() => sightline(cam, 'boat', aft.toArray(), 30, w.blockers))
    }
    camera(v.pos, v.at, v.fov, v.roll ?? 0)
    if (fig) {
      fig(HERE[0], HERE[1], HERE[2], pose)
      if (view !== 'hook' || F >= 231)
        later.push(() => sightline(cam, 'figure', [HERE[0], HERE[1] + HEAD.face, HERE[2]], 26, view === 'hook' ? w.blockers : [w.emb]))
    }
    return [...guards, ...later.map((g) => g()).filter(Boolean)]
  }
}

// The map, locked north-up for every visit; events snap in on their words.
function mapRemake(kind) {
  const m = mapWorld()
  const mPerPx = (2 * MAP_H * Math.tan((25 * PI) / 180)) / 960
  const north = LINE[0],
    south = LINE[LINE.length - 1]
  const MC = centre(MD.parcel_ministry)
  const order = { A: 1, gate: 2, offshore: 3, okuma: 4, reclamation: 5 }[kind]
  return () => {
    camera([MAP_C[0], MAP_H, MAP_C[1] + 1], [MAP_C[0], 0, MAP_C[1]], 50)
    // The line is drawn from 'Tamachi' to the end of 'Shinagawa,', so it is whole before the number.
    let drawn = order > 3 ? 1 : 0
    if (kind === 'offshore') drawn = s(0, 1, clamp((F - 797) / (830 - 797)))
    const HEAD_ = 0.9,
      lineK = order < 3 ? 0 : kind === 'offshore' ? clamp(drawn / HEAD_) : 1,
      apK = order < 3 ? 0 : kind === 'offshore' ? clamp((drawn - HEAD_) / (1 - HEAD_)) : 1
    m.line.userData.grow(lineK)
    m.casing.userData.grow(lineK)
    m.line.material.opacity = order < 3 ? 0 : 1
    m.casing.material.opacity = order < 3 ? 0 : 1
    m.ghost.material.opacity = 0.28
    m.ghost.userData.casing.material.opacity = 0.25
    m.approach.visible = apK > 0
    m.approach.userData.grow(apK)
    m.line.material.color.set(COL.line)
    const pulse = (f0, len = 18) => sin(PI * clamp((F - f0) / len))
    if (kind === 'offshore') m.line.material.color.lerp(new T.Color('#ff8a5c'), 0.7 * pulse(892))
    if (kind === 'okuma') m.line.material.color.lerp(new T.Color('#ff8a5c'), 0.8 * Math.max(pulse(994), pulse(1011, 24), pulse(1040, 24)))
    // Today's tracks appear one by one on 'more tracks were laid'.
    m.trackLayer.material.opacity = kind === 'reclamation' ? (F >= 1240 ? 1 : F >= 1236 ? 0.8 : F >= 1232 ? 0.6 : 0.35) : 0.35
    let k = 0
    if (kind === 'reclamation') {
      const t = clamp((F - at_('reclaimed') + 2) / (at_('laid') + 4 - at_('reclaimed') + 2))
      k = 1 - (1 - t) ** 2
      m.fill(0.1753 + (0.9667 - 0.1753) * k)
      const sink = ease(at_('buried'), 16)
      m.line.material.opacity = 1 - sink
      m.casing.material.opacity = 1 - sink
      m.ghost.material.opacity = 0.28 * (1 - sink)
      m.ghost.userData.casing.material.opacity = 0.25 * (1 - sink)
      m.buried.visible = sink > 0
      m.buried.material.opacity = sink
    } else m.fill(0)
    // Back on the map after the defence close-up, the parcels, their labels and 'approximate' tags and the gate are
    // as the last map left them (parcels dimmed); they retire together on 'to' (810) while the line is drawn, before
    // 'Shinagawa station, 1872' pins in (817) and the approach line reaches the gate. Later maps leave them out.
    const retire = kind === 'offshore' ? 1 - ease(wf('to', 'map-offshore') - 2, 6) : order >= 3 ? 0 : 1
    let satA = order >= 3 ? 0.55 * retire : 1,
      milA = satA
    if (kind === 'A') {
      satA = snap(469)
      milA = snap(512)
    }
    m.shoreGlow.material.opacity = kind === 'A' ? 0.9 * snap(433) : 0
    m.satsuma.material.opacity = satA
    m.ministry.material.opacity = milA
    // Parcels stamp in: a 3-frame settle from 106 %.
    const stamp = (f0) => (F >= f0 - 2 && F < f0 + 1 ? 1.06 - 0.02 * (F - f0 + 2) : 1)
    m.satsuma.scale.setScalar(kind === 'A' ? stamp(469) : 1)
    m.ministry.scale.setScalar(kind === 'A' ? stamp(512) : 1)
    // Holder labels name the parcels while they are the subject; a parcel is never drawn without its 'approximate'.
    // Screen: Ministry parcel x 30-123, y 649-748; Shinagawa (today) dot (99, 662). Map captions dock at y 540.
    if (order <= 3) {
      // Text at full strength while its parcel shows (the offshore parcels are dimmed, their names are not).
      const satT = order === 3 ? retire : satA,
        milT = order === 3 ? retire : milA
      tag('Former Satsuma estate', [-341, -1301], { dy: 0, size: 16, fill: '#ffe3bd', alpha: satT })
      tag('approximate', [-341, -1238], { dy: 0, size: 12, alpha: satT * 0.9 })
      tag('Ministry of War land', MC, { dx: 40, dy: -74, size: 16, fill: '#dcefcf', alpha: milT })
      // With the gate on the parcel, its 'approximate' sits under the label (as the Satsuma pair), clear of the gate.
      tag('approximate', MC, { dx: order >= 2 ? -4 : 0, dy: order >= 2 ? -54 : 0, size: 12, alpha: milT * 0.9 })
    }
    if (kind === 'gate' || kind === 'offshore') {
      // The source card returns with the map and clears on 'from' (787) over 6 frames.
      const src = kind === 'gate' ? 1 : 1 - ease(at_('from') - 2, 6)
      gate(MC, kind === 'gate' ? s(0, 1, clamp((F - at_('refused')) / 14)) : 1, kind === 'gate' ? 1 : retire)
      tag('Refused to hand over the land, citing national defence', [120, -330], { size: 14, alpha: src, width: 380 })
      tag('Minato City Local History Museum', [120, -270], { size: 12, alpha: src, width: 250 })
    }
    if (kind === 'okuma') {
      tag('Inoue Masaru, railway pioneer', [300, -400], { size: 18, alpha: 1, width: 290 })
      tag('(later recollection)', [300, -340], { size: 13, alpha: 1, width: 160 })
      tag('Okuma Shigenobu', [300, -270], { size: 21, fill: '#ffe2a8', alpha: snap(1040), width: 210 })
    }
    furniture(1, mPerPx)
    const legends = kind === 'A' ? snap(409) : 1
    const sh = MD.shore_1880s_gsi
    tag(kind === 'reclamation' ? 'Shore in the 1880s' : 'Shore on an 1880s survey map', sh[Math.floor(sh.length * 0.3)], { dx: 172, dy: 6, size: 18, alpha: (kind === 'reclamation' ? 1 - k : 1) * legends })
    tag('Shore today', MD.coastToday[0][Math.floor(MD.coastToday[0].length * 0.5)], { dx: -16, dy: 30, size: 18, fill: '#d8f0ff', alpha: legends })
    tag('Takanawa Gateway Sta. (today)', MD.stations['高輪ゲートウェイ'], { dx: 124, dy: 4, size: 15 })
    dot(MD.stations['高輪ゲートウェイ'], 4)
    const tam = kind === 'offshore' ? snap(797) : 1
    tag('Tamachi', MD.stations['田町'], { dx: -58, dy: 0, size: 16, alpha: kind === 'offshore' || order > 3 ? tam : 1 })
    dot(MD.stations['田町'], kind === 'offshore' && F >= 795 && F < 799 ? 7 : 4)
    tag('Shinagawa Sta. (today)', MD.stations['品川'], { dx: 124, dy: 0, size: 15 })
    dot(MD.stations['品川'], 4)
    const st = kind === 'offshore' ? snap(817) : order > 3 ? 1 : 0
    if (st > 0) {
      // The 1872 station sits south of today's station, so its label stands just up and right of its own red dot
      // (below 'Shinagawa Sta. (today)', above the Shorts UI) with a short ink leader to the dot.
      leader(MD.shinagawa_station_1872, 24, -19, 6, st)
      tag('Shinagawa station, 1872', MD.shinagawa_station_1872, { dx: 122, dy: -22, size: 16, fill: '#ffd8cc', alpha: st })
      dot(MD.shinagawa_station_1872, 6, COL.line, st)
    }
    if (kind === 'offshore' || kind === 'okuma') {
      // The card belongs to the offshore map; the crane shot between the two maps does not carry it on.
      const a = kind === 'offshore' ? snap(843) : 0
      tag('about 2.7 km', [560, -700], { size: 20, fill: '#ffe2a8', alpha: a, width: 150 })
      tag('of a roughly 29 km line', [560, -640], { size: 15, fill: '#ffe2a8', alpha: a, width: 210 })
    }
    if (kind === 'offshore' && drawn > 0 && drawn < 1) {
      const AP = MD.approach_to_shinagawa_station_1872,
        along = (pts, k) => {
          const i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))),
            f = k * (pts.length - 1) - i
          return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]
        }
      dot(apK > 0 ? along(AP, apK) : along(LINE, lineK), 6, COL.line, 1 - clamp((drawn - 0.97) / 0.03), true)
    }
    if (kind === 'reclamation') tag('time-lapse', [-560, -1250], { size: 18, fill: '#ffffff' })
    const out = [guard('line', north[0], 14, north[1], 6), guard('line south', south[0], 14, south[1], 6)]
    if (kind === 'reclamation') {
      out.push(sightline(cam, 'line', [north[0], 14, north[1]], 6, [m.seaLayer]))
      const c = MD.coastToday[0][Math.floor(MD.coastToday[0].length * 0.5)]
      out.push(sightline(cam, 'shore', [c[0], 14, c[1]], 6, [m.seaLayer]))
    }
    return out
  }
}

// The site today, remade: 2019 trench, 2020 excavation, the closed 2026 site, the filled land and the loop.
function presentRemake(view) {
  const SHIN = { x0: -2, x1: 14, z0: 588, z1: 608 }
  const LONG = { x0: -16, x1: 17.6, z0: -150, z1: 150 },
    TODAY = { x0: -16, x1: 44, z0: -44, z1: 44 }
  const year = view === 'dig' ? 2019 : view === 'overhead' ? 2020 : 2026
  const site = siteNow(year, view === 'dig' ? SHIN : view === 'overhead' ? LONG : TODAY, view === 'dig' ? { shadow: { area: 80, center: [8, 0, 598] } } : {})
  if (view === 'dig') {
    K.barrier(scene, SHIN.x1 + K.NOW.slope + 0.25, SHIN.z0 + 1, 598.8)
    K.barrier(scene, SHIN.x1 + K.NOW.slope + 0.25, 602.0, SHIN.z1 - 1)
  }
  const RIM = [TODAY.x0 - K.NOW.slope - 0.9, K.NOW.ground, 6]
  // Posts every 2 m at z = 4.5 and 6.5 either side of his spot (z 6), so through the lateral track no post passes
  // behind his legs (a post at z 6 sat between them and read as a third leg).
  if (view === 'barrier') K.barrier(scene, TODAY.x0 - K.NOW.slope - 0.25, -5.5, 14.5)
  const fig = ['dig', 'barrier', 'today', 'ground', 'loop'].includes(view) ? guide(view === 'ground' || view === 'loop' ? 0.62 : 0.38) : null
  const G = K.NOW.ground,
    FL = K.NOW.floor
  // A pebble that trickles onto the uncovered stone (dig) or that the onlooker scuffs (today).
  if (view === 'dig') {
    // A site work lamp over the trench (fill only, no shadow), so the uncovered stone reads in its shade.
    const lamp = new T.PointLight('#ffe6c4', 60, 16, 2)
    lamp.position.set(10.6, 2.8, 598.4)
    scene.add(lamp)
  }
  // In the trench the pebble is a dark grey-brown, a little darker than the stone it lands on, so it reads as a pebble.
  const pebble = new T.Mesh(new T.IcosahedronGeometry(0.06, 1), new T.MeshStandardMaterial({ color: view === 'dig' ? '#7d6e60' : '#b9a98d', roughness: 0.9 }))
  pebble.castShadow = true
  // In the trench it takes the trench wall's shade like the stone, and is a little larger so it reads on a phone.
  if (view === 'dig') {
    pebble.receiveShadow = true
    pebble.scale.setScalar(1.2)
  }
  pebble.visible = false
  scene.add(pebble)
  return (u, d, sc) => {
    const guards = [],
      later = []
    let v,
      P,
      pose = { j: GUIDE.j, em: 'calm', dir: 1 }
    if (view === 'dig') {
      P = [17.2, G, 600.5]
      const towers = { pos: [24, 6, 626], at: [-6, 52, 560], fov: 56 },
        // Aimed low enough that his feet stand clear above the caption band.
        full = { pos: [22.2, G + 1.7, 606.2], at: [16.4, G + 0.6, 599.6], fov: 48 },
        stone = { pos: [13.79, 2.93, 600.47], at: [8.86, 0.34, 596.38], fov: 46 }
      v = keyed([
        [1304, towers.pos, towers.at, towers.fov, 'lin'],
        [1309, towers.pos, towers.at, creep(56, 5, 0.001), 'out'],
        K_(1350, full, 'lin'),
        [1397, full.pos, full.at, creep(48, 47, 0.0015)],
        K_(1427, stone, 'lin'),
        [1460, stone.pos, stone.at, creep(46, 33, 0.002)],
      ])
      // On 'part' one smooth path (no stop) rises up and over his head, so he leaves straight down through the bottom of the frame
      // just right of the caption, then comes down into the trench onto the stone, settled by 1427 before the pebble falls.
      if (F > 1397 && F < 1427) {
        const bez = (p0, c1, c2, p3, t) => p0.map((q, i) => (1 - t) ** 3 * q + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * p3[i]),
          t = cruise((F - 1397) / 30, 0.48)
        v = {
          pos: bez(full.pos, [23.38, 11.62, 610.07], [19.48, 10.85, 598.92], stone.pos, t),
          at: bez(full.at, [13.35, 1.71, 596.47], [0.93, -2.03, 588.59], stone.at, t),
          fov: lerp(creep(48, 47, 0.0015), stone.fov, t),
        }
      }
      // The crane pans in a little to the left (8 degrees at most), so he rises right of the short '2019,' caption,
      // then drifts slowly back to the centre of the frame, settling as the rise begins.
      // The same small pan (1.6 degrees) keeps his hat clear of the 'part' caption as he passes beside it on the rise.
      const pan = ((8 * PI) / 180) * ss5((F - 1309) / 17) * (1 - ss5((F - 1330) / 70)) + ((1.6 * PI) / 180) * sin((PI * clamp((F - 1401) / 22))) ** 2
      if (pan) {
        const a = pan,
          dx = v.at[0] - v.pos[0],
          dz = v.at[2] - v.pos[2]
        v = { ...v, at: [v.pos[0] + cos(a) * dx + sin(a) * dz, v.at[1], v.pos[2] - sin(a) * dx + cos(a) * dz] }
      }
      // On the stone a slow sideways creep (about 0.0075 m/f, eased in over 8 frames) along the wall.
      if (F > 1427) {
        const q = F - 1427,
          o = 0.0075 * (q < 8 ? q / 2 - (8 / (2 * PI)) * sin((PI * q) / 8) : q - 4),
          side = [0.638 * o, 0, -0.769 * o]
        v = { ...v, pos: v.pos.map((w, i) => w + side[i]), at: v.at.map((w, i) => w + side[i]) }
      }
      const peer = ease(at_('uncovered') - 6, 10)
      pose = { ...pose, dir: -1, em: faceAt([[1304, 'calm'], [1389, 'eyepop'], [1411, 'joy']]), bend: 0.3 * peer, ...(peer > 0.5 ? ARMS.peer : {}) }
      card('April 2019', 'near Shinagawa Station', snap(1309))
      corner('Illustration')
      // The pebble sits on the stone-soil lip, left of the card, drops off it at 1425 and lands on the stone at 1434
      // (the clink), with one tiny bounce. It is 6 m from the work lamp, so the lamp lights it like the stone around it.
      {
        const k = 2.3 / 3.63, // the sea face: 1:1.58, from the lip (5.57, 1.5) down to the toe
          rest = (x) => 1.5 - k * (x - 5.57) + 0.072 / cos(Math.atan(k)),
          drop = (1434 - 1425) / 30,
          vx = (4.9 * drop) / k,
          t = drop * clamp((F - 1425) / (1434 - 1425)),
          b = clamp((F - 1434) / 4),
          x = 5.57 + vx * t + 0.06 * b
        pebble.visible = true
        pebble.position.set(x, F <= 1434 ? rest(5.57) - 4.9 * t * t : rest(x) + 0.03 * sin(PI * b), 595.5 + 0.02 * b)
        pebble.rotation.set(0, 0.4, -9 * t - 0.8 * b)
      }
      if (F >= 1422) later.push(() => sightline(cam, 'stone', [8.6, 0.2, 597], 30, [site.hoard]))
      else if (F >= 1414) later.push(() => guard('trench', v.at[0], v.at[1], v.at[2], 30))
      else if (F < 1350) later.push(() => guard('towers', v.at[0], v.at[1], v.at[2], 40))
    } else if (view === 'overhead') {
      // One smooth path through the same framings: the drift along the wall eases from the dissolve into the slow
      // creep at 1500 (no velocity step), creeps on with a little lens push, blends into the push down onto the
      // gap (fastest at 1538, the swish) and lands at 1551 on 'bridge' straight into the closing creep
      // (a slow descent and a lens creep of 0.0026 a frame, about 0.0019 W/f), with no dead stop at 1526 or 1551.
      const FR = [1461, 1500, 1526, 1551],
        KV = [
          [[60, 70, 62], [-2, 0, 42], 44],
          [[60, 70, 30], [-2, 0, 10], 44],
          [[57, 66, 26], [-2, 0, 7], creep(44, 26, 0.001)],
          [[34, 30, 34], [-2, 0, -2], 44],
        ],
        rest = [[-1.8 / 33, -1.45 / 33, -1.8 / 33], [0, 0, 0]],
        axis = (j, i) => settle(KV.map((k) => k[j][i]), FR, rest[j][i])
      v = { pos: [0, 1, 2].map((i) => axis(0, i)), at: [0, 1, 2].map((i) => axis(1, i)), fov: settle(KV.map((k) => k[2]), FR, -0.0026 * 44) }
      corner('Reconstruction')
      card('2020 · full excavation', 'Minato City', F >= 1461 && F < 1508 ? 1 : 0)
      const lab = snap(1551)
      fx.push(() => {
        const [x, y] = screen(-4, 3, 0)
        I.fade(lab)
        I.label('No. 7 bridge', x, y - 70, 150, 17, '#ffffff', 5, COL.ink)
        I.end()
      })
      later.push(() => (F >= 1551 ? guard('gap', -1, 0, 0, 30) : guard('wall', 0, 1, v.at[2], 40)))
    } else if (view === 'barrier') {
      P = RIM
      // From just inside the west fence: he stands at the barrier with the dry pit and the No. 7 beyond him.
      // A slow lateral track along the fence (he drifts from right of centre to the centre, the rails slide behind him),
      // easing out by 1664. Aimed low enough that his hat stays well below the Spring 2028 card.
      const a = onFace(P, { frac: 0.24, fov: 50, yaw: 2.44, lift: 1.2, dx: 0.4, faceY: 0.41 }),
        b = onFace(P, { frac: 0.24, fov: 50, yaw: 3.1, lift: 1.2, dx: 0, faceY: 0.41 }),
        // constant speed (the shot enters moving), then a quarter-sine ease-out over the last 30 %
        t = clamp((F - 1585) / 79),
        k = (t < 0.7 ? t : 0.7 + ((0.6 / PI) * sin(((t - 0.7) / 0.3) * (PI / 2)))) / (0.7 + 0.6 / PI)
      // As he steps 0.35 m toward the camera (1655-1664) the lens eases 10 % wider (in tan(fov/2)), so his shoes stay
      // clear of the bottom edge (the full step put them 3 px from it) and his hat moves down, away from the card. The
      // camera cannot back off: the site hoarding stands just behind it.
      const wide = 1 + 0.1 * ss5((F - 1655) / 10),
        lens = creep(50, Math.min(F, 1664) - 1585, 0.0012)
      v = { pos: mixv(a.pos, b.pos, k), at: mixv(a.at, b.at, k), fov: (2 * Math.atan(wide * Math.tan((lens * PI) / 360)) * 180) / PI }
      pose = { ...pose, dir: 1, em: faceAt([[1585, 'calm'], [1590, 'smile'], [1609, 'joy'], [1628, 'deadpan']]) }
      // The step back is one walked step toward the camera: the screen-left foot lifts at 1655 and plants 0.35 m
      // back at 1660, the body going back with it (weight onto the stepping foot), then the other foot lifts and
      // plants beside it by 1664. A foot that is down is held at its world point, so neither slides. (The card is
      // anchored at the body, and a foot nearer the camera than the anchor would sink below the ground, so the
      // body arrives as the first foot lands and the stepping foot runs ahead of it only by less than its lift.)
      if (F >= 1655) {
        const back = (t) => [RIM[0] - 0.35 * t, RIM[1], RIM[2]],
          swing = (a, n) => clamp((F - a) / n),
          lift = (a, n, h) => h * sin(PI * swing(a, n))
        P = back(s(1655, 1660))
        if (F < 1664)
          pose.feet = () =>
            stance(fig, back(0), 1).map((w, i) => {
              const [a, n, h] = i ? [1660, 4, 0.06] : [1655, 5, 0.07]
              return [w[0] - 0.35 * ss5(swing(a, n)), w[1] + lift(a, n, h), w[2]]
            })
      }
      card('Spring 2028 · planned', 'news report, Oct 2026', snap(1590))
      corner('Reconstruction')
    } else if (view === 'today') {
      const push = s(0, 1, u)
      v = {
        pos: [lerp(FRAME0.pos[0], 26, push), lerp(FRAME0.pos[1], 1.4, push), lerp(FRAME0.pos[2], 4, push)],
        at: [lerp(FRAME0.at[0], 0, push), lerp(FRAME0.at[1], 1.0, push), lerp(FRAME0.at[2], -1, push)],
        fov: 40,
      }
      const walk = clamp((F - 1673) / (1712 - 1673))
      P = [lerp(15, 8.2, walk), FL + 0.06, lerp(-1.6, 0.3, walk)]
      pose = {
        ...pose,
        dir: -1,
        walk: walk < 1 ? F * 0.34 : 0,
        em: faceAt([[1667, 'calm'], [1712, 'deadpan'], [1730, 'blink'], [1732, 'deadpan']]),
        bend: F >= 1712 && F < 1730 ? 0.12 : 0,
        ...(F >= 1735 ? ARMS.shrug : {}),
      }
      // The scuff, performed: his screen-left foot slides out along the ground toward the pebble over 1716-1719
      // (0.15 m across the frame and 0.9 m away from the camera, about 13 px left and 9 px up), its toe meets the
      // pebble on 1719 (the click) and it slides back by 1724 while the other foot stays planted. The pebble rolls on
      // from the touch, away from him and a little left, and rests by 1733 (the second click). It is 1.3x the old
      // size and lies 1.5 m behind and 0.32 m left of his feet, so through the walk-in it sits at least 8 px above the
      // caption ink and clear of the dot of 'is' (closer, it read as a second dot on the 'i').
      {
        const pf = s(0, 1, (1719 - 1667) / 72),
          fwd = new T.Vector3(
            lerp(FRAME0.at[0], 0, pf) - lerp(FRAME0.pos[0], 26, pf),
            0,
            lerp(FRAME0.at[2], -1, pf) - lerp(FRAME0.pos[2], 4, pf),
          ).normalize(),
          side = new T.Vector3(-fwd.z, 0, fwd.x),
          R = 0.078,
          toe = 14.5 * fig.k,
          reach = 0.32,
          deep = 1.5,
          // Placed from where he stops (walk = 1), so the pebble lies still on the floor while he walks in.
          STOP = [8.2, FL + 0.06, 0.3],
          spot = (lat, dep, y) => [STOP[0] + side.x * lat + fwd.x * dep, y, STOP[2] + side.z * lat + fwd.z * dep],
          rest = spot(-(reach + R + toe + 19 * fig.k), deep, FL + 0.92 * R),
          touch = spot(-(reach + 19 * fig.k), deep, STOP[1]),
          roll = new T.Vector3(-0.28 * side.x + 0.85 * fwd.x, 0, -0.28 * side.z + 0.85 * fwd.z),
          go = outC((F - 1719) / 14) * roll.length()
        roll.normalize()
        pebble.visible = true
        pebble.scale.setScalar(R / 0.06)
        pebble.position.set(rest[0] + roll.x * go, rest[1], rest[2] + roll.z * go)
        pebble.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0).cross(roll).normalize(), go / R)
        const g = F < 1719 ? s(1716, 1719) : 1 - s(1719, 1724)
        if (g > 0) pose.feet = () => stance(fig, P, -1).map((w, i) => (i ? mixv(w, touch, g) : w))
      }
      corner('Illustration')
      card('National historic site since 2021', 'Agency for Cultural Affairs', snap(1683))
      later.push(() => sightline(cam, 'gap', [9.6, 0.3, 0], 24, [site.rem, site.hoard]))
    } else if (view === 'ground') {
      P = [1.2, G, 318.5]
      // Through the hold a slow creep: push in, an arc round him (17 degrees) and a drift that moves him from just right
      // of centre to just left (lead room once he turns to face right at 1762), all at constant speed and easing out
      // over 1850-1872; on 'and then' a small slow tilt toward his feet (0.22 m at the aim, 1850-1872: up to speed by 1855, so his waist clears
      // the caption by 1858, and easing out over the last ten frames to rest at 1872) that keeps his
      // whole head and hat in frame and his hat crown clear below the 'Illustration' tag, so the shot has settled for the dissolve.
      const hold = clamp((F - 1740) / 132),
        arc = (hold < 110 / 132 ? hold : 110 / 132 + ((44 / PI) * sin(((hold * 132 - 110) / 22) * (PI / 2))) / 132) / ((110 + 44 / PI) / 132),
        a = onFace(P, { frac: 0.22, fov: 40, yaw: 1.3 + 0.3 * arc, lift: -0.55, dx: 0.07 - 0.19 * arc }),
        tilt = 0.22 * trapz((F - 1850) / 22, 5 / 22, 10 / 22)
      v = { pos: a.pos, at: [a.at[0], a.at[1] - tilt, a.at[2]], fov: creep(40, 111 * arc, 0.0015) }
      pose = {
        ...pose,
        dir: F >= 1762 ? 1 : -1,
        em: faceAt([[1740, 'determined'], [1762, 'puzzled'], [1810, 'worry'], [1829, 'smug'], [1851, 'eyepop']]),
        tilt: F >= 1851 ? 0.1 : 0,
      }
      corner('Illustration')
    } else if (view === 'loop') {
      // Close on him in the dry gap for the last line, then a pull-back that lands on the frame-0 key at 2010
      // and holds it, so the replay loops dry to wet.
      P = [8.2, FL + 0.06, 0.3]
      const close = onFace(P, { frac: 0.15, fov: 40, yaw: 0.22, faceY: 0.4 })
      v = keyed([
        [1873, close.pos, close.at, close.fov, 'lin'],
        [1905, close.pos, close.at, creep(40, 32, 0.002)],
        [2010, FRAME0.pos, FRAME0.at, FRAME0.fov, 'lin'],
        [2019, FRAME0.pos, FRAME0.at, FRAME0.fov],
      ])
      pose = { ...pose, dir: 1, em: faceAt([[1873, 'calm'], [1900, 'smile']]) }
      corner('Illustration')
      if (F >= 1925) later.push(() => sightline(cam, 'gap', [9.6, 0.3, 0], 24, [site.rem, site.hoard]))
    }
    camera(v.pos, v.at, v.fov)
    if (fig && P) {
      // World-space feet (a scuff, a step) become the rig's foot offsets for this frame's camera.
      if (typeof pose.feet === 'function') pose = { ...pose, feet: plant(fig, P, pose.dir, pose.feet()) }
      fig(P[0], P[1], P[2], pose)
      if (view === 'ground' && F >= 1858) later.push(() => sightline(cam, 'figure', [P[0], P[1] + 0.9, P[2]], 26, [site.hoard]))
      else if (view !== 'dig' || (F >= 1350 && F < 1414))
        later.push(() => sightline(cam, 'figure', [P[0], P[1] + HEAD.face, P[2]], 26, [site.hoard]))
    }
    return [...guards, ...later.map((g) => g())]
  }
}

export const shots = {
  'hook-oner': () => bayRemake('hook'),
  'why-reverse': () => bayRemake('why'),
  'guess-shorter': () => bayRemake('g1'),
  'guess-cheaper': () => bayRemake('g2'),
  'guess-showoff': () => bayRemake('g3'),
  'map-shore-holders': () => mapRemake('A'),
  'shore-hard': () => bayRemake('hard'),
  'map-refused': () => mapRemake('gate'),
  'defence-close': () => bayRemake('defence'),
  'map-offshore': () => mapRemake('offshore'),
  'train-crane': () => bayRemake('crane'),
  'map-okuma': () => mapRemake('okuma'),
  'locals-close': () => bayRemake('locals'),
  'gap-trip': () => bayRemake('gap'),
  'map-reclaim': () => mapRemake('reclamation'),
  'dig-2019': () => presentRemake('dig'),
  'excavation-overhead': () => presentRemake('overhead'),
  'barrier-planned': () => presentRemake('barrier'),
  'gap-today': () => presentRemake('today'),
  'filled-ground': () => presentRemake('ground'),
  'loop-end': () => presentRemake('loop'),
}
