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
    const o = { j: 3, dir: 1, bend: 0.12 + 0.06 * stroke },
      L = I.RIG.hand(-1, [44 + 10 * stroke, -46, 10, -50], o),
      R = I.RIG.hand(1, [52 + 10 * stroke, -40, 30, -60], o),
      hx = (L[0] + R[0]) / 2,
      hy = (L[1] + R[1]) / 2
    q.save()
    q.lineCap = 'round'
    q.strokeStyle = '#312426'
    q.lineWidth = 9
    q.beginPath()
    q.moveTo(hx - 14, hy - 15)
    q.lineTo(hx + 150, hy + 162)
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
function siteNow(year, pit = K.NOW.pit, opt = {}) {
  const set = realWorld({ shadow: { area: 140, center: [0, 0, 0] }, ...opt })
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

// ───────────────────────── Cartoon remake (film-toon) ─────────────────────────
// 21 shots after the verified reference analysis: dissolves of 5–10 f, one hard-cut burst, a camera that is
// nearly always moving (eased moves of 26–40 f, push creep on every hold) and close reaction shots of the
// onlooker. The take, the facts, the map geometry and every card's text are unchanged.
const mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const ss5 = (k) => ((k = clamp(k)), k * k * k * (k * (k * 6 - 15) + 10))
const outC = (k) => 1 - (1 - clamp(k)) ** 3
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
  return (u, d, sc) => {
    let v,
      pose = { j: GUIDE.j, em: 'calm', dir: 1 }
    const guards = [],
      later = []
    // The train crawls north on the wall; in the hook it crosses the No. 7 deck while the camera is close.
    w.train.position.z = 5 - 0.16 * F
    if (view === 'hook') {
      const close = { pos: [27, 1.5, 2.6], at: [0, 2.3, 0], fov: 44 },
        close2 = { pos: [27, 1.5, 1.4], at: [0, 2.3, -1.0], fov: 42 },
        wide = { pos: [58, 46, 84], at: [-36, 2, -10], fov: 46 },
        med = onFace(SPOT, { frac: 0.12, fov: 30, yaw: 0.5 })
      v = keyed([
        [0, FRAME0.pos, FRAME0.at, FRAME0.fov, 'lin'],
        [34, [FRAME0.pos[0], FRAME0.pos[1], FRAME0.pos[2] - 1.0], [FRAME0.at[0], FRAME0.at[1], FRAME0.at[2] - 1.0], creep(FRAME0.fov, 34, 0.001)],
        K_(66, close, 'lin'),
        K_(127, close2),
        [165, wide.pos, wide.at, wide.fov, 'lin'],
        [200, wide.pos, wide.at, creep(wide.fov, 35, 0.0012)],
        K_(231, med, 'lin'),
        [254, med.pos, med.at, creep(med.fov, 23, 0.002)],
      ])
      sail(w, lerp(19.5, 13, u), lerp(-0.6, 0.2, u), 0)
      pose = { ...pose, dir: F < 20 ? -1 : 1, em: faceAt([[0, 'calm'], [242, 'puzzled']]) }
      corner('Reconstruction')
      if (F <= 200) later.push(() => sightline(cam, 'train', [0, 4.6, clamp(w.train.position.z + 2, -40, 40)], 40, w.blockers))
      else if (F < 231) later.push(() => guard('shore road', v.at[0], v.at[1], v.at[2], 30))
    } else if (view === 'why') {
      // Solved so the onlooker sits left of centre and the No. 7 right of it: 13° apart settling to 8.6°.
      const a = { pos: [-80.4, 3.4, 9.0], at: [0, 2.2, -9.6], fov: 36 },
        b = { pos: [-80.6, 3.4, 8.15], at: [0, 2.4, -6.2], fov: 36 }
      v = keyed([K_(255, a, 'out'), K_(277, b, 'lin'), [290, b.pos, b.at, b.fov, 'lin'], [317, b.pos, b.at, creep(b.fov, 27, 0.003)]])
      // The boat noses up to the No. 7 abutment and touches it at 304 (the wood knock).
      sail(w, 6 + 6 * (1 - ss5((F - 255) / 49)), 0.2, 0)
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
      const frac = view === 'g1' ? 0.12 : view === 'g2' ? 0.2 : 0.29,
        fov = view === 'g1' ? 34 : view === 'g2' ? 32 : 30,
        base = onFace(SPOT, { frac, fov, yaw: GUESS_YAW, dx: view === 'g1' ? -0.5 : -0.25 }),
        n = sc.cut,
        end = sc.cut + (view === 'g1' ? 24 : view === 'g2' ? 30 : 31),
        rate = view === 'g1' ? 0.002 : view === 'g2' ? 0.0025 : 0.003
      if (view === 'g3') {
        const low = { ...base, at: [base.at[0], base.at[1] - 0.18, base.at[2]] }
        v = keyed([[n, base.pos, base.at, base.fov, 'lin'], [388, base.pos, base.at, creep(fov, 16, rate)], [400, low.pos, low.at, creep(fov, 28, rate), 'lin'], [end, low.pos, low.at, creep(fov, 31, rate)]])
      } else v = keyed([[n, base.pos, base.at, base.fov, 'lin'], [end, base.pos, base.at, creep(fov, end - n, rate)]])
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
      const a = onFace(SPOT, { frac: 0.2, fov: 34, yaw: 0.25, dx: 0.1, faceY: 0.47 }),
        b = onFace(SPOT, { frac: 0.2, fov: 34, yaw: 0.31, dx: 0.1, faceY: 0.47 })
      v = keyed([[556, a.pos, a.at, a.fov, 'lin'], [592, b.pos, b.at, creep(34, 36, 0.002)]])
      pose = { ...pose, dir: F < 559 ? -1 : 1, em: faceAt([[556, 'calm'], [562, 'worry']]), sweat: F >= 570 ? 1 : 0 }
      sail(w, 40, 60, 0)
      corner('Reconstruction')
      upperCard('hard to acquire', 'Agency for Cultural Affairs', snap(562))
    } else if (view === 'defence') {
      const a = onFace(SPOT, { frac: 0.24, fov: 38, yaw: 0.45, lift: -0.9, faceY: 0.5 }),
        b = onFace(SPOT, { frac: 0.27, fov: 38, yaw: 0.45, lift: -0.95, faceY: 0.5 })
      v = keyed([K_(727, a), [750, b.pos, b.at, b.fov, 'lin'], [774, b.pos, b.at, creep(38, 24, 0.0015)]])
      pose = { ...pose, em: faceAt([[727, 'deadpan'], [734, 'eyepop'], [749, 'shock'], [761, 'blink'], [763, 'deadpan']]) }
      sail(w, 40, 60, 0)
      corner('Reconstruction')
      upperCard('Refused to hand over the land, citing national defence', 'Minato City Local History Museum', 1)
    } else if (view === 'crane') {
      // From top-down and north-up (the map's angle) down to water level beside the train on the wall.
      w.train.position.z = 16 - 0.2 * (F - 899)
      const tz = w.train.position.z + 4,
        top = { pos: [0.4, 150, 1.2], at: [0, 0, 0], fov: 50 },
        low = { pos: [30, 3.1, tz + 15], at: [0, 3.6, tz - 2], fov: creep(44, Math.max(0, F - 936), 0.0015) },
        k = outC((F - 899) / (936 - 899))
      v = { pos: mixv(top.pos, low.pos, k), at: mixv(top.at, low.at, k), fov: lerp(top.fov, low.fov, k), roll: lerp(-0.4, 0, k) }
      sail(w, 40, 60, 0)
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
      const rock = F >= 1090 ? Math.exp(-(F - 1090) / 10) * sin((F - 1090) * 0.5) : 0
      const fb = w.beached[2]
      fb.position.set(-62 + 0.01 * (F - 1080), -0.12, 16)
      fb.rotation.set(0, 0.5, 0.02 * sin(F * 0.21) + 0.06 * rock)
      menders.forEach((m, i) => {
        const b = fb
        const mend = sin(F * 0.25 + i * 2)
        m(b.position.x + 0.2, b.position.y + 0.42, b.position.z, {
          j: 4 + i,
          em: 'calm',
          dir: i ? -1 : 1,
          bend: 0.35,
          left: [40 + 6 * mend, -30, 20, -50],
          right: [60 - 6 * mend, -34, 34, -52],
        }, (q) => {
          // A net strung between the two ink-ball hands and sagging below them.
          const o = { j: 4 + i, dir: i ? -1 : 1, bend: 0.35 },
            [ax, ay] = I.RIG.hand(-1, [40 + 6 * mend, -30, 20, -50], o),
            [bx, by] = I.RIG.hand(1, [60 - 6 * mend, -34, 34, -52], o),
            sag = 34
          q.save()
          q.strokeStyle = '#7a6a52'
          q.lineWidth = 2
          for (let k = 0; k <= 5; k++) {
            const y0 = (k / 5) * sag
            q.beginPath()
            q.moveTo(ax, ay + y0)
            q.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + y0 + 10, bx, by + y0)
            q.stroke()
          }
          for (let k = 0; k <= 6; k++) {
            const u = k / 6,
              x = ax + (bx - ax) * u,
              y = ay + (by - ay) * u + 10 * 4 * u * (1 - u)
            q.beginPath()
            q.moveTo(x, y)
            q.lineTo(x, y + sag)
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
        sea2 = { pos: [21, 1.5, 0.6], at: [0, 0.5, 0], fov: 46 },
        land = { pos: [-6, 1.6, 0.3], at: [-30, -1.2, 0], fov: 50 },
        land2 = { pos: [-7.5, 1.65, 0.3], at: [-31, -1.2, 0], fov: 50 }
      v = keyed([K_(1109, sea1, 'lin'), K_(1153, sea2), K_(1170, land, 'lin'), [1181, land2.pos, land2.at, creep(50, 11, 0.002)]])
      const aft = sail(w, 13 - 0.45 * (F - 1109), 0.15, 0)
      corner('Reconstruction')
      const lab = snap(1126) * (F < 1153 ? 1 : 0)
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
  return (u, d, sc) => {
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
    let satA = order >= 3 ? 0.55 : 1,
      milA = satA
    if (kind === 'A') {
      satA = snap(469)
      milA = snap(512)
    }
    if (kind === 'reclamation') satA = milA = 0.55 * (1 - ease(at_('reclaimed'), 14))
    m.shoreGlow.material.opacity = kind === 'A' ? 0.9 * snap(433) : 0
    m.satsuma.material.opacity = satA
    m.ministry.material.opacity = milA
    // Parcels stamp in: a 3-frame settle from 106 %.
    const stamp = (f0) => (F >= f0 - 2 && F < f0 + 1 ? 1.06 - 0.02 * (F - f0 + 2) : 1)
    m.satsuma.scale.setScalar(kind === 'A' ? stamp(469) : 1)
    m.ministry.scale.setScalar(kind === 'A' ? stamp(512) : 1)
    // Holder labels name the parcels while they are the subject; from the offshore line on the parcels stay, unlabelled.
    // Screen: Ministry parcel x 30-123, y 649-748; Shinagawa (today) dot (99, 662). Map captions dock at y 540.
    if (order <= 2) {
      tag('Former Satsuma estate', [-341, -1301], { dy: 0, size: 16, fill: '#ffe3bd', alpha: satA })
      tag('approximate', [-341, -1238], { dy: 0, size: 12, alpha: satA * 0.9 })
      tag('Ministry of War land', MC, { dx: 40, dy: -74, size: 16, fill: '#dcefcf', alpha: milA })
      tag('approximate', MC, { dx: 0, dy: 0, size: 12, alpha: milA * 0.9 })
    }
    if (kind === 'gate' || kind === 'offshore') {
      const src = kind === 'gate' ? 1 : F < sc.cut + 6 ? 1 : 0
      gate(MC, kind === 'gate' ? s(0, 1, clamp((F - at_('refused')) / 14)) : 1, kind === 'gate' ? 1 : 1)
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
      tag('Shinagawa station, 1872', MD.shinagawa_station_1872, { dx: 112, dy: -126, size: 16, fill: '#ffd8cc', alpha: st })
      dot(MD.shinagawa_station_1872, 6, COL.line, st)
    }
    if (kind === 'offshore' || kind === 'okuma') {
      const a = kind === 'offshore' ? snap(843) : F < sc.cut + 6 ? 1 : 0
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
  const site = siteNow(year, view === 'dig' ? SHIN : view === 'overhead' ? LONG : TODAY, view === 'dig' ? { environment: 1.9, shadow: { area: 80, center: [8, 0, 598] } } : view === 'overhead' ? {} : { environment: 1.9 })
  if (view === 'dig') {
    K.barrier(scene, SHIN.x1 + K.NOW.slope + 0.25, SHIN.z0 + 1, 598.8)
    K.barrier(scene, SHIN.x1 + K.NOW.slope + 0.25, 602.0, SHIN.z1 - 1)
  }
  const RIM = [TODAY.x0 - K.NOW.slope - 0.9, K.NOW.ground, 6]
  if (view === 'barrier') K.barrier(scene, TODAY.x0 - K.NOW.slope - 0.25, -6, 14)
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
  const pebble = new T.Mesh(new T.IcosahedronGeometry(0.06, 1), new T.MeshStandardMaterial({ color: '#b9a98d', roughness: 0.9 }))
  pebble.castShadow = true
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
        over = { pos: [16.4, 8.6, 604.2], at: [9.4, 0.6, 597.6], fov: 48 },
        stone = { pos: [13.6, 2.6, 600.4], at: [8.4, 0.0, 596.8], fov: 46 }
      v = keyed([
        [1304, towers.pos, towers.at, towers.fov, 'lin'],
        [1309, towers.pos, towers.at, creep(56, 5, 0.001), 'out'],
        K_(1350, full, 'lin'),
        [1408, full.pos, full.at, creep(48, 58, 0.0015)],
        // Up and over his head, then down into the trench onto the stone (never brushing past him).
        [1421, over.pos, over.at, over.fov],
        K_(1434, stone, 'lin'),
        [1460, stone.pos, stone.at, creep(46, 26, 0.002)],
      ])
      const peer = ease(at_('uncovered') - 6, 10)
      pose = { ...pose, dir: -1, em: faceAt([[1304, 'calm'], [1389, 'eyepop'], [1411, 'joy']]), bend: 0.3 * peer, ...(peer > 0.5 ? ARMS.peer : {}) }
      card('April 2019', 'near Shinagawa Station', snap(1309))
      corner('Illustration')
      // The pebble falls from the trench lip onto the stone at 1434.
      const t = clamp((F - 1424) / 10)
      pebble.visible = F >= 1424
      pebble.position.set(lerp(10.8, 8.7, t), lerp(2.2, 0.28, t * t), lerp(597.6, 597.1, t))
      if (F >= 1422) later.push(() => sightline(cam, 'stone', [8.6, 0.2, 597], 30, [site.hoard]))
      else if (F >= 1414) later.push(() => guard('trench', v.at[0], v.at[1], v.at[2], 30))
      else if (F < 1350) later.push(() => guard('towers', v.at[0], v.at[1], v.at[2], 40))
    } else if (view === 'overhead') {
      v = keyed([
        [1461, [60, 70, 62], [-2, 0, 42], 44, 'lin'],
        [1500, [60, 70, 30], [-2, 0, 10], 44, 'lin'],
        [1526, [57, 66, 26], [-2, 0, 7], creep(44, 26, 0.001)],
        [1551, [34, 30, 34], [-2, 0, -2], 44, 'lin'],
        [1584, [33.4, 29.5, 33.4], [-2, 0, -2], creep(44, 33, 0.0015)],
      ])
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
      const a = onFace(P, { frac: 0.24, fov: 50, yaw: 2.83, lift: 1.2, dx: 0.3, faceY: 0.32 }),
        b = onFace(P, { frac: 0.24, fov: 50, yaw: 2.95, lift: 1.2, dx: 0.3, faceY: 0.32 })
      v = keyed([[1585, a.pos, a.at, a.fov, 'lin'], [1664, b.pos, b.at, creep(50, 79, 0.0012)]])
      pose = { ...pose, dir: 1, em: faceAt([[1585, 'calm'], [1590, 'smile'], [1609, 'joy'], [1628, 'deadpan']]) }
      if (F >= 1655) P = [RIM[0] - 0.35 * ease(1655, 8), RIM[1], RIM[2]]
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
      // The scuffed pebble rolls a little way from his foot at 1719.
      const r = clamp((F - 1719) / 14)
      pebble.visible = true
      pebble.position.set(8.2 - 0.25 - 0.9 * outC(r), FL + 0.12, 0.6 + 0.2 * outC(r))
      corner('Illustration')
      card('National historic site since 2021', 'Agency for Cultural Affairs', snap(1683))
      later.push(() => sightline(cam, 'gap', [9.6, 0.3, 0], 24, [site.rem, site.hoard]))
    } else if (view === 'ground') {
      P = [1.2, G, 318.5]
      const a = onFace(P, { frac: 0.22, fov: 40, yaw: 1.3, lift: -0.55 }),
        b = { ...a, fov: creep(40, 111, 0.0015) },
        c = { pos: b.pos, at: [b.at[0], b.at[1] - 0.9, b.at[2]], fov: b.fov }
      v = keyed([[1740, a.pos, a.at, a.fov, 'lin'], K_(1851, b), K_(1870, c), K_(1872, c)])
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
