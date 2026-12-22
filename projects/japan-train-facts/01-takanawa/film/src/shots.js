// The Railway on the Sea · shot factories. Sets come from takanawa.js; one sun and exposure for every cut.
// Every timed event is tied to a word onset from the approved take (src/words.js, built by tools/build_timing.py).
import { sightline } from './continuity.js'
import { T, F, PI, scene, cam, camera, screen, player, clamp, s, sin, cos, fx, I } from './world.js'
// Scalar blend (world.js lerp blends arrays).
const lerp = (a, b, k) => a + (b - a) * k,
  abs = Math.abs
import { realWorld, water, inked } from './photoreal.js'
import * as K from './takanawa.js'
import { mapWorld, tag, dot, furniture, gate, centre, LINE, FRAME, COL } from './map.js'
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
// Small corner tag, top-left, clear of the caption dock and the Shorts UI.
function corner(text, alpha = 1) {
  fx.push(() => {
    I.fade(alpha)
    I.label(text, 96, 118, text.length * 8.6 + 26, 15, '#ffffff', 5, COL.ink)
    I.end()
  })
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
  const f = inked(player('guide', ADULT, true, 512), { contact })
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
// Place the boat (bow along -x when heading in to the shore) and the boatman on it.
function sail(w, x, z, heading = 0, f = F) {
  w.boat.position.set(x, 0, z)
  w.boat.rotation.set(0, heading, 0.02 * sin(f * 0.21))
  const aft = new T.Vector3(1.35, 0.42, 0).applyEuler(w.boat.rotation).add(w.boat.position)
  const stroke = sin(f * 0.16)
  // Under the No. 7 deck (x within ±2.6 on the gap line) the boatman is in shadow like the hull.
  const under = abs(aft.z) < K.EMB.gap ? clamp((3.4 - abs(aft.x)) / 0.8) : 0
  w.boatman.o.material.color.setScalar(1 - 0.45 * under)
  w.boatman(aft.x, aft.y, aft.z, {
    j: 3,
    em: 'calm',
    dir: 1,
    bend: 0.12 + 0.06 * stroke,
    left: [44 + 10 * stroke, -46, 10, -50],
    right: [52 + 10 * stroke, -40, 30, -60],
  }, (q) => {
    // The sculling oar (ro): from both hands down and aft into the water.
    q.save()
    q.lineCap = 'round'
    const hx = 48 + 10 * stroke,
      hy = -82 - 44
    q.strokeStyle = '#20192a'
    q.lineWidth = 9
    q.beginPath()
    q.moveTo(hx - 6, hy + 2)
    q.lineTo(hx + 150, hy + 170)
    q.stroke()
    q.strokeStyle = '#7b5a3c'
    q.lineWidth = 4.5
    q.stroke()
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
function siteNow(year, pit = K.NOW.pit) {
  const set = realWorld({ shadow: { area: 140, center: [0, 0, 0] } })
  K.groundNow(scene, pit)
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
export const shots = {
  'causeway-frame0': bay('frame0'),
  'shore-road-look': bay('shore'),
  'causeway-shrug': bay('shrug'),
  'first-guesses': bay('first'),
  'map-shorelines': () => mapShot('shorelines'),
  'map-landholders': () => mapShot('landholders'),
  'map-gate-closes': () => mapShot('gate'),
  'map-line-offshore': () => mapShot('offshore'),
  'okuma-card': () => mapShot('okuma'),
  'embankment-close': bay('close'),
  'boat-through-gap': bay('gap'),
  'map-reclamation': () => mapShot('reclamation'),
  'dig-2019': () => present('dig'),
  'excavation-overhead': () => present('overhead'),
  'excavation-plan-card': () => present('plan'),
  'gap-today': () => present('today'),
  'where-the-sea-was': () => present('sea'),
}
