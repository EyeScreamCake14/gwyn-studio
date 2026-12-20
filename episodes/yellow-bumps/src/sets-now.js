// Present-day sets: a station concourse with tactile routes (F36), a modern car and a
// pedestrian signal for the Haraojima crossing today.
import { T, PI, V, C, sin, cos, abs, min, max, floor, scene, group, box, cyl, ball, plate, mat, basic, batch, rand } from './world.js'
import { pmat, tbox, building, cityRing } from './photo.js'
import { K, outline, tiles, signTex, day } from './kit.js'

// ---------- station concourse ----------
// x runs from the street entrance (x = -17, glass) to the stairs down to the platforms
// (x = 11.5..15.7, z = -2.2..2.2). Ticket gates stand across x = 0. Roof at 7.5 m.
// The yellow route: line blocks from the entrance along z = 0.7, a dot block before and after
// the wide gate, on to a row of dot blocks across the stair head (F36).
export const HALL = { x0: -17, x1: 17, z: 9, roof: 7.5, stairX: 11.5, stairW: 2.2, pathZ: 0.7 }
export const GATES = [-4, -3, -2, -1, 0, 1.4, 2.4, 3.4, 4.4]
export function concourse() {
  day(0.0012, 0)
  const root = group()
  const solid = group(root)
  const { x0, x1, z: Z, roof, stairX, stairW, pathZ } = HALL
  const floorM = pmat('terrazzo_tiles', { tint: '#e4ddd2', rough: 0.55, bump: 0.3 })
  // floor in pieces around the stairwell
  tbox(solid, floorM, (x0 + stairX) / 2, -0.05, 0, stairX - x0, 0.1, 2 * Z, 1.5)
  for (const sg of [-1, 1]) tbox(solid, floorM, (stairX + x1) / 2, -0.05, sg * (stairW + Z) / 2, x1 - stairX, 0.1, Z - stairW, 1.5)
  tbox(solid, floorM, (stairX + 4.2 + x1) / 2, -2.43, 0, x1 - stairX - 4.2, 0.1, 2 * stairW, 1.5)
  // stairs down: 14 treads of 0.3 m, risers of 0.17 m
  const stepM = pmat('granite_tile', { tint: '#b9b6b0' })
  for (let i = 0; i < 14; i++) tbox(solid, stepM, stairX + 0.15 + i * 0.3, -0.17 * (i + 1) + 0.085 - 0.05, 0, 0.3, 0.17 + 0.1, 2 * stairW, 1)
  for (const sg of [-1, 1]) {
    tbox(solid, pmat('dirty_concrete', { tint: '#a8a49c' }), stairX + 2.6, -1.3, sg * (stairW + 0.06), 5.2, 2.6, 0.12, 1)
    // rails along the stairwell
    box(solid, '#c9ccd2', stairX + 2.6, 1.0, sg * (stairW + 0.06), 5.2, 0.06, 0.06)
    box(solid, mat('#a7c4d6', { transparent: true, opacity: 0.35 }), stairX + 2.6, 0.5, sg * (stairW + 0.06), 5.2, 0.9, 0.02)
  }
  box(solid, '#c9ccd2', stairX + 2.4, 0.55 - 1.2, 0, 4.4, 0.05, 0.05)
  // walls, roof, columns
  const wallM = pmat('white_plaster_02', { tint: '#ece9e2' })
  for (const sg of [-1, 1]) tbox(solid, wallM, 0, roof / 2, sg * Z, x1 - x0, roof, 0.3, 2)
  // back wall with two passages to the platforms: each a short lit corridor with stairs going down.
  // (The wall pieces used to leave 0.8 m slots open to the sky beside each passage, G4-01.)
  for (const [zc, w] of [[0, 4.4], [-6.7, 4.6], [6.7, 4.6]]) tbox(solid, wallM, x1, roof / 2, zc, 0.3, roof, w, 2)
  const corrM = pmat('white_plaster_02', { tint: '#e6e2da' }), endM = mat('#f4efe2', { emissive: '#fff1d6', emissiveIntensity: 0.9 })
  for (const sg of [-1, 1]) {
    const zc = sg * 3.3
    tbox(solid, wallM, x1, roof / 2 + 1.6, zc, 0.3, roof - 3.2, 2.2, 2)
    tbox(solid, floorM, x1 + 1.2, -0.05, zc, 2.4, 0.1, 2.2, 1.5)
    for (let i = 0; i < 10; i++) tbox(solid, stepM, x1 + 2.55 + i * 0.3, -0.17 * (i + 1) + 0.085 - 0.05, zc, 0.3, 0.27, 2.2, 1)
    for (const e of [-1, 1]) tbox(solid, corrM, x1 + 3, 0.2, zc + e * 1.16, 6, 3.4, 0.12, 2)
    tbox(solid, corrM, x1 + 3, 3.25, zc, 6, 0.1, 2.44, 2)
    box(solid, endM, x1 + 5.9, 0.4, zc, 0.06, 3.4, 2.2)
    box(solid, mat('#fffaf0', { emissive: '#fff4dc', emissiveIntensity: 1.1 }), x1 + 1.5, 3.18, zc, 1.2, 0.03, 0.2)
  }
  const roofM = pmat('white_plaster_02', { tint: '#f4f2ec' }).clone()
  roofM.emissive = C('#e6e2d8')
  roofM.emissiveIntensity = 0.45
  tbox(solid, roofM, 0, roof + 0.05, 0, x1 - x0, 0.1, 2 * Z, 2)
  const lamp = mat('#fffaf0', { emissive: '#fff4dc', emissiveIntensity: 1.1 })
  for (let x = x0 + 2; x < x1; x += 4) for (const zz of [-5, 0, 5]) box(solid, lamp, x, roof - 0.02, zz, 2.4, 0.04, 0.3)
  for (let x = -12; x <= 12; x += 6) for (const sg of [-1, 1]) cyl(solid, pmat('white_plaster_02', { tint: '#dedad2' }), x, roof / 2, sg * 6.2, 0.35, roof)
  // ad panels and signs along the walls
  for (let x = -14; x <= 14; x += 4) for (const sg of [-1, 1]) {
    const k = ((x + 14) / 4 + (sg > 0 ? 1 : 0)) % 4
    plate(solid, basic('#ffffff', signTex('ad' + k, 256, 384, (d, w, h) => {
      d.fillStyle = ['#2c5d8f', '#d8563c', '#3d8f6a', '#e3b23c'][k]
      d.fillRect(0, 0, w, h)
      d.fillStyle = '#ffffff'
      d.fillRect(24, 40, w - 48, 14)
      d.fillRect(24, 70, w - 120, 10)
      d.beginPath()
      d.arc(w / 2, h * 0.62, 70, 0, 6.3)
      d.fillStyle = '#ffffff55'
      d.fill()
    })), x, 2.1, sg * (Z - 0.16), 1.5, 2.2).rotation.y = sg > 0 ? PI : 0
  }
  // overhead sign over the gates: pictograms only
  box(solid, '#2b2f3a', 0, 3.3, 0, 0.12, 0.6, 7)
  for (const sg of [-1, 1]) plate(solid, basic('#ffffff', signTex('gatesign', 512, 64, (d, w, h) => {
    d.fillStyle = '#1b2433'; d.fillRect(0, 0, w, h)
    d.fillStyle = '#ffd22e'; d.fillRect(16, 16, 32, 32)
    d.fillStyle = '#ffffff'
    for (let i = 0; i < 6; i++) d.fillRect(80 + i * 70, 22, 40, 20)
  })), sg * 0.065, 3.3, 0, 6.8, 0.52).rotation.y = sg * PI / 2
  // ticket gates: cabinets with a dark top and a lit arrow
  const cab = pmat('white_plaster_02', { tint: '#dfe3e8' })
  for (const gz of GATES) {
    const c = tbox(solid, cab, 0, 0.5, gz, 1.4, 1.0, 0.24, 1)
    outline(c, 0.01)
    box(solid, '#2a2d36', 0, 1.01, gz, 1.42, 0.03, 0.26)
    box(solid, mat('#46d17a', { emissive: '#46d17a', emissiveIntensity: 0.9 }), -0.68, 0.86, gz, 0.02, 0.1, 0.1)
  }
  // low glass partitions channel everyone through the gates
  const glass = mat('#a7c4d6', { transparent: true, opacity: 0.3 })
  for (const [za, zb] of [[-Z, -4.12], [4.52, Z]]) {
    box(solid, glass, 0, 0.55, (za + zb) / 2, 0.06, 1.1, zb - za)
    box(solid, '#c9ccd2', 0, 1.1, (za + zb) / 2, 0.08, 0.05, zb - za)
  }
  // the street entrance: glass doors with the city beyond
  for (let z = -Z + 1; z < Z; z += 2) {
    box(solid, '#4a5262', x0, roof / 2, z - 1, 0.12, roof, 0.1)
    box(solid, mat('#cfe0ee', { transparent: true, opacity: 0.18 }), x0, roof / 2, z, 0.04, roof, 2)
  }
  tbox(solid, pmat('large_grey_tiles', { tint: '#cfcac0' }), x0 - 15, -0.05, 0, 30, 0.1, 60, 1.2)
  for (let i = 0; i < 10; i++) building(root, x0 - 30 - rand(i) * 6, -24 + i * 6, 6, 9, 16 + rand(i * 3) * 30, i % 5, i + 120, 0.1)
  cityRing(root, 0, 0, 90, 200, 40, 9, 20, 70)
  // the yellow route
  const list = []
  for (let x = x0 + 1.15; x < -1.2; x += 0.3) list.push({ x, z: pathZ, kind: 'line4', rot: PI / 2 })
  list.push({ x: -1.05, z: pathZ, kind: 'dot5' })
  for (let x = -0.45; x <= 0.46; x += 0.3) list.push({ x, z: pathZ, kind: 'line4', rot: PI / 2 })
  list.push({ x: 1.05, z: pathZ, kind: 'dot5' })
  for (let x = 1.35; x < stairX - 0.75; x += 0.3) list.push({ x, z: pathZ, kind: 'line4', rot: PI / 2 })
  for (let z = -stairW + 0.15; z < stairW; z += 0.3) list.push({ x: stairX - 0.45, z, kind: 'dot5' })
  // branches from a junction at x = 8.25 to the two platform passages, each ending in dot blocks
  // at the head of its stairs (G4-05)
  const JX = 8.25
  const j = list.findIndex((q) => abs(q.x - JX) < 0.01 && abs(q.z - pathZ) < 0.01)
  list.splice(j, 1, { x: JX, z: pathZ, kind: 'dot5' })
  for (const sg of [-1, 1]) {
    for (let z = pathZ + sg * 0.3; sg * z < 3.3 - 0.15; z += sg * 0.3) list.push({ x: JX, z, kind: 'line4' })
    list.push({ x: JX, z: sg * 3.3, kind: 'dot5' })
    for (let x = JX + 0.3; x < x1 - 0.6; x += 0.3) list.push({ x, z: sg * 3.3, kind: 'line4', rot: PI / 2 })
    for (const dz of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) list.push({ x: x1 - 0.45, z: sg * 3.3 + dz, kind: 'dot5' })
  }
  const tl = tiles(root, list, { near: [-1e9, 1e9, -1e9, 1e9] })
  batch(solid)
  return { root, solid, tiles: tl, list }
}

// ---------- present-day street furniture ----------
export function modernCar(p, col = '#e8eaee') {
  const g = group(p)
  const paint = new T.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.35 })
  const body = box(g, paint, 0, 0.6, 0, 4.4, 0.7, 1.75)
  outline(body, 0.01)
  const cab = box(g, paint, -0.3, 1.15, 0, 2.4, 0.5, 1.6)
  outline(cab, 0.012)
  const glass = new T.MeshStandardMaterial({ color: '#1f2833', roughness: 0.08, metalness: 0.4, emissive: '#3a4b60', emissiveIntensity: 0.3 })
  box(g, glass, -0.3, 1.16, 0, 2.3, 0.44, 1.62)
  box(g, glass, -0.3, 1.16, 0, 2.42, 0.44, 1.5)
  const lamp = mat('#fffbe0', { emissive: '#fff4c0', emissiveIntensity: 0.9 })
  for (const sg of [-1, 1]) box(g, lamp, 2.2, 0.72, sg * 0.62, 0.04, 0.12, 0.36)
  for (const sg of [-1, 1]) box(g, mat('#c3242b', { emissive: '#c3242b', emissiveIntensity: 0.6 }), -2.2, 0.75, sg * 0.66, 0.04, 0.1, 0.3)
  const wheels = []
  for (const a of [-1.45, 1.45]) for (const sg of [-1, 1]) wheels.push(cyl(g, '#18171c', a, 0.33, sg * 0.8, 0.33, 0.24, 'z', 18))
  return { g, spin(d) { for (const w of wheels) w.rotation.y = d / 0.33 } }
}
// A pedestrian signal on a grey pole: red standing figure above, green walking figure below.
export function pedSignal(p, x, z, ry = 0) {
  const g = group(p, x, 0, z)
  g.rotation.y = ry
  cyl(g, pmat('concrete_floor', { tint: '#c9c6be' }), 0, 1.6, 0, 0.06, 3.2)
  const head = box(g, '#2a2d36', 0, 2.55, 0.14, 0.34, 0.74, 0.2)
  outline(head, 0.02)
  const face = (key, col, walking) => basic('#ffffff', signTex(key, 128, 128, (d, w, h) => {
    d.fillStyle = '#121318'; d.fillRect(0, 0, w, h)
    d.fillStyle = col
    d.beginPath(); d.arc(64, 30, 13, 0, 6.3); d.fill()
    d.fillRect(54, 46, 20, 38)
    d.lineWidth = 9; d.strokeStyle = col; d.lineCap = 'round'
    d.beginPath()
    if (walking) { d.moveTo(58, 84); d.lineTo(44, 112); d.moveTo(70, 84); d.lineTo(86, 110) } else { d.moveTo(58, 84); d.lineTo(56, 114); d.moveTo(70, 84); d.lineTo(72, 114) }
    d.stroke()
  }))
  const red = plate(g, face('sigR', '#ff4a3a', false), 0, 2.74, 0.245, 0.28, 0.28)
  const green = plate(g, face('sigG', '#3dffa0', true), 0, 2.38, 0.245, 0.28, 0.28)
  return {
    g,
    set(walk) {
      red.material.color = C(walk ? '#3a3a3a' : '#ffffff')
      green.material.color = C(walk ? '#ffffff' : '#3a3a3a')
    },
  }
}
