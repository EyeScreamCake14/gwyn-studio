// The Railway on the Sea · shot factories. Sets come from takanawa.js; one sun and exposure for every cut.
import { sightline } from './continuity.js'
import { cam, T, F, t, PI, scene, camera, screen, player, group, batch, clamp, s, sin, cos, rand, lerp, abs } from './world.js'
import { realWorld, water, inked } from './photoreal.js'
import * as K from './takanawa.js'
import { mapWorld, tag, dot, furniture, at, gate, centre, LINE, FRAME, COL } from './map.js'
import MD from './map-data.js'
import { fx, I } from './world.js'

const guard = (name, x, y, z, r) => {
  const [X, Y, Z] = screen(x, y, z)
  return { name, x: X, y: Y, z: Z, r }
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
  return { set, emb, shore, train, boat }
}

function causeway(view) {
  const w = bay1872()
  const views = {
    // Frame 0: low, from the inner water strip, the shore to the left and the open bay beyond the wall.
    frame0: { pos: [17, 1.5, 30], at: [6, 3.2, -30], fov: 46 },
    // Along the shore road towards the No. 7, figure at the revetment.
    shore: { pos: [-75, 4.1, 26], at: [-8, 3.0, -4], fov: 46 },
    // Close on the sea face: stone courses, coping, piles and the bridge posts.
    close: { pos: [16, 1.2, 16], at: [3, 2.2, -2], fov: 42 },
    // Low over the inner water as the boat lines up with the gap.
    gap: { pos: [-22, 1.3, 7], at: [2, 1.6, -0.5], fov: 46 },
    A: { pos: [34, 2.6, 62], at: [-14, 3.2, -18], fov: 50 },
    B: { pos: [46, 4.5, 30], at: [-30, 4.5, -6], fov: 52 },
    C: { pos: [-48, 1.4, 150], at: [-30, 3.5, 0], fov: 46 },
    D: { pos: [26, 3.2, 40], at: [-40, 6, -40], fov: 56 },
    A2: { pos: [40, 7, 58], at: [-16, 3.5, -14], fov: 50 },
    A3: { pos: [52, 12, 70], at: [-20, 2.5, -14], fov: 48 },
    H: { pos: [-48, 2.4, 22], at: [-82, 6.5, -8], fov: 50 },
  }
  const v = views[view]
  return (u) => {
    // Train runs north (towards Tamachi, -z) at a walking-pace crawl for the held frame.
    w.train.position.z = (view === 'frame0' ? -40 : 14) - F * 0.12
    w.boat.position.set(view === 'gap' ? -12 + u * 10 : view === 'frame0' ? -22 + 4 * u : -24, 0, view === 'gap' || view === 'frame0' ? 0.3 : 1.2)
    w.boat.rotation.y = PI
    camera(v.pos, v.at, v.fov)
    return [guard('gap', 0, 1.2, 0, 40)]
  }
}

// Locked top-down map. kind: shorelines, landholders, gate, offshore, okuma, reclamation.
const MAP_H = 3807,
  MAP_C = [0, (FRAME.z0 + FRAME.z1) / 2]
function mapShot(kind) {
  const m = mapWorld()
  const mPerPx = (2 * MAP_H * Math.tan((25 * PI) / 180)) / 960
  const north = LINE[0],
    south = LINE[LINE.length - 1]
  return (u, local) => {
    camera([MAP_C[0], MAP_H, MAP_C[1] + 1], [MAP_C[0], 0, MAP_C[1]], 50)
    const order = ['shorelines', 'landholders', 'gate', 'offshore', 'okuma', 'reclamation'].indexOf(kind)
    // The 1872 line: a faint ghost until it is drawn offshore, full after.
    const drawn = kind === 'offshore' ? s(0.12, 0.8, u) : order > 3 ? 1 : 0
    m.line.userData.grow(order >= 3 ? drawn : 1)
    m.casing.userData.grow(order >= 3 ? drawn : 1)
    m.line.material.opacity = order < 3 ? 0.28 : 1
    m.casing.material.opacity = order < 3 ? 0.25 : 1
    m.approach.visible = order >= 3 && drawn > 0.98
    if (kind === 'okuma') m.line.material.color.set(COL.line).lerp(new T.Color('#ff7a52'), sin(PI * clamp((u - 0.35) / 0.3)) * 0.8)
    let k = 0
    if (kind === 'reclamation') {
      k = s(0.12, 0.72, u)
      m.fill(k)
      const sink = s(0.55, 0.85, u)
      m.line.material.opacity = 1 - sink
      m.casing.material.opacity = 1 - sink
      m.buried.visible = sink > 0
      m.buried.material.opacity = sink
    } else m.fill(0)
    // Landholder parcels: Satsuma at the Tamachi end, Ministry of War land at the Shinagawa end (approximate).
    const satA = order === 1 ? s(0.08, 0.22, u) : order === 0 ? 0 : order === 5 ? 1 - s(0.05, 0.3, u) : order >= 3 ? 0.55 : 1,
      milA = order === 1 ? s(0.42, 0.56, u) : order === 0 ? 0 : order === 5 ? 1 - s(0.05, 0.3, u) : order >= 3 ? 0.55 : 1
    m.satsuma.material.opacity = satA
    m.ministry.material.opacity = milA
    const SC = centre(MD.parcel_satsuma),
      MC = centre(MD.parcel_ministry)
    if (order >= 1 && order <= 4) {
      tag('Former Satsuma estate', SC, { dx: 10, dy: 62, size: 17, fill: '#ffe3bd', alpha: satA })
      tag('Ministry of War land', MC, { dx: 30, dy: -70, size: 17, fill: '#dcefcf', alpha: milA })
    }
    if (order === 1 || order === 2) {
      tag('approximate', SC, { dx: 10, dy: 86, size: 12, alpha: satA * 0.9 })
      tag('approximate', MC, { dx: 0, dy: 74, size: 12, alpha: milA * 0.9 })
    }
    if (order === 1) tag('hard to acquire · Agency for Cultural Affairs', [160, -380], { size: 14, alpha: s(0.62, 0.74, u), width: 330 })
    if (order === 2) {
      gate(MC, s(0.3, 0.62, u), 1)
      tag('Refused to hand over the land, citing national defence', [120, -330], { size: 14, alpha: s(0.08, 0.2, u), width: 380 })
      tag('Minato City Local History Museum', [120, -270], { size: 12, alpha: s(0.08, 0.2, u), width: 250 })
    }
    furniture(1, mPerPx)
    // Labels: shorelines first, then today's stations as the fixed reference.
    const sh = MD.shore_1880s_gsi
    tag(order === 5 ? 'Shore in the 1880s' : 'Shore on an 1880s survey map', sh[Math.floor(sh.length * 0.3)], { dx: 112, dy: 6, size: 18, alpha: order === 5 ? 1 - k : 1 })
    tag('Shore today', MD.coastToday[0][Math.floor(MD.coastToday[0].length * 0.5)], { dx: -16, dy: 30, size: 18, fill: '#d8f0ff' })
    tag('Takanawa Gateway Sta. (today)', MD.stations['高輪ゲートウェイ'], { dx: 118, dy: 4, size: 15 })
    dot(MD.stations['高輪ゲートウェイ'], 4)
    tag('Tamachi', MD.stations['田町'], { dx: -58, dy: 0, size: 16 })
    dot(MD.stations['田町'], 4)
    tag('Shinagawa', MD.stations['品川'], { dx: 66, dy: 0, size: 16 })
    dot(MD.stations['品川'], 4)
    if (order >= 3) {
      tag('Shinagawa station, 1872', MD.shinagawa_station_1872, { dx: 40, dy: 34, size: 16, fill: '#ffd8cc', alpha: s(0.7, 0.85, order === 3 ? u : 1) })
      dot(MD.shinagawa_station_1872, 6, COL.line, s(0.7, 0.85, order === 3 ? u : 1))
    }
    if (order === 3) tag('about 2.7 km of a roughly 29 km line', [330, -900], { dx: 0, dy: 0, size: 18, fill: '#ffe2a8', alpha: s(0.55, 0.7, u), width: 330 })
    if (order === 5) tag('time-lapse', [-560, -1250], { dx: 0, dy: 0, size: 18, fill: '#ffffff' })
    return [guard('line', north[0], 14, north[1], 6), guard('line south', south[0], 14, south[1], 6)]
  }
}

// The site today. year 2019: a small trench near Shinagawa Station; 2020: the full No. 7 excavation;
// 2026: the closed works site beside the towers.
function siteNow(year, pit = K.NOW.pit) {
  const set = realWorld({ shadow: { area: 140, center: [0, 0, 0] } })
  K.groundNow(scene, pit)
  K.remains(scene, year === 2019 ? { gap: false, z0: pit.z0 + 0.5, z1: pit.z1 - 0.5 } : {})
  K.hoarding(scene, { pit, open: year === 2020 ? 'none' : 'east' })
  K.city(scene, { year })
  K.towers(scene, { year })
  if (year < 2024) {
    K.crane(scene, 60, -80, 52, 0.6)
    K.crane(scene, 70, 140, 46, 2.4)
    K.crane(scene, -40, 260, 40, 4.0)
  }
  return set
}
function present(view) {
  const SHIN = { x0: -2, x1: 14, z0: 588, z1: 608 }
  const year = view === 'dig' ? 2019 : view === 'overhead' || view === 'plan' ? 2020 : 2026
  const LONG = { x0: -16, x1: 17.6, z0: -150, z1: 150 },
    TODAY = { x0: -16, x1: 17.6, z0: -44, z1: 44 }
  siteNow(year, view === 'dig' ? SHIN : view === 'overhead' || view === 'plan' ? LONG : TODAY)
  const views = {
    dig: { pos: [17.6, 5.3, 603], at: [7.5, 0.3, 597], fov: 50 },
    overhead: { pos: [70, 75, 110], at: [-2, 0, -12], fov: 44 },
    plan: { pos: [34, 30, 34], at: [-2, 0, -2], fov: 44 },
    today: { pos: [17, 1.5, 30], at: [6, 3.2, -30], fov: 46 },
    sea: { pos: [0, 5.1, 330], at: [50, 55, 120], fov: 60 },
  }
  const v = views[view]
  return (u) => {
    camera(v.pos, v.at, v.fov)
    return [guard('gap', 0, 0, 0, 30)]
  }
}

const bay = (view) => () => causeway(view)
export const shots = {
  'causeway-frame0': bay('frame0'),
  'shore-road-look': bay('shore'),
  'causeway-shrug': bay('A'),
  'first-guesses': bay('B'),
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
