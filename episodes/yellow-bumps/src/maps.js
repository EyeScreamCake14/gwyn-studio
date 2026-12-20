// Real maps. Japan: Natural Earth 1:50m. World: Natural Earth 1:110m. Okayama: OpenStreetMap
// (present-day roads, ODbL). North is always up. Positions come from story/references.json.
import { T, I, PI, TAU, cos, sin, min, max, abs, clamp, mix, s, F, group, mesh, plate, basic, mat, halo, texture } from './world.js'
import { pmat, tbox } from './photo.js'
import japanData from './japan-data.js'
import { world as worldData, okayama, osaka } from './geo-data.js'
import { K, RED, YELLOW } from './kit.js'

export const japan = japanData
export const PLACES = {
  okayamaStation: [133.91783, 34.66541],
  crossing: [133.9524, 34.6695],
  monument: [133.95204, 34.66916],
  school: okayama.school,
  okayama: [133.92, 34.66],
  osaka: [135.50, 34.69],
  abikocho: osaka.abikocho,
  hiroshima: [132.46, 34.39],
  tokyo: [139.69, 35.69],
  london: [-0.13, 51.5],
  newYork: [-74.0, 40.71],
  seoul: [126.98, 37.57],
}

// ---------- 2D Japan card ----------
const lat0 = 36, lon0 = 137, kx = cos((lat0 * PI) / 180)
// view: {lon, lat, w (degrees of longitude across the card width)}
export function japanCard(x0, y0, w, h, view, k, pins = [], o = {}) {
  if (k <= 0) return
  const c = I.ctx()
  const sx = w / (view.w * kx)
  const P = ([lo, la]) => [x0 + w / 2 + (lo - view.lon) * kx * sx, y0 + h / 2 - (la - view.lat) * sx]
  I.fade(k)
  c.save()
  c.beginPath()
  c.roundRect(x0, y0, w, h, 16)
  c.fillStyle = '#2f6fb0'
  c.fill()
  c.clip()
  for (const pass of [0, 1]) {
    c.beginPath()
    for (const ring of japan.rings) ring.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p))))
    if (!pass) {
      c.fillStyle = '#f1dfb4'
      c.fill()
    } else {
      c.lineWidth = 1.6
      c.strokeStyle = K
      c.stroke()
    }
  }
  if (o.path) o.path(P, c)
  for (const [ll, label, kk = 1, side = 1] of pins) {
    if (kk <= 0) continue
    const [X, Y] = P(ll)
    I.circle(X, Y, 6 + 6 * (1 - min(1, kk)), RED, 3)
    if (label) I.label(label, side === 2 ? X : side ? X + side * 12 + (side > 0 ? 64 : -64) : X, side === 2 ? Y - 22 : side ? Y - 14 : Y + 22, 150, 17, '#ffffff', 5, K)
  }
  if (o.title) I.label(o.title, x0 + 52, y0 + 26, 90, 20, '#ffffff', 5, K)
  c.restore()
  c.beginPath()
  c.roundRect(x0, y0, w, h, 16)
  c.lineWidth = 5
  c.strokeStyle = K
  c.stroke()
  I.label('Map data: Natural Earth', x0 + w - 78, y0 + h - 12, 150, 12, '#ffffff', 3, K)
  I.end()
}

// ---------- 2D Okayama card (OpenStreetMap) ----------
const okx = cos((34.67 * PI) / 180)
// view: {lon, lat, km (width of the card in kilometres)}
export function okayamaCard(x0, y0, w, h, view, k, o = {}) {
  if (k <= 0) return
  const c = I.ctx()
  const pxPerDeg = w / (view.km / (111.32 * okx))
  const P = ([lo, la]) => [x0 + w / 2 + (lo - view.lon) * pxPerDeg, y0 + h / 2 - (la - view.lat) * pxPerDeg * (110.57 / (111.32 * okx))]
  const z = w / view.km // px per km
  I.fade(k)
  c.save()
  c.beginPath()
  c.roundRect(x0, y0, w, h, 16)
  c.fillStyle = '#f2eee4'
  c.fill()
  c.clip()
  const draw = (lines, col, wid, dash) => {
    c.strokeStyle = col
    c.lineWidth = wid
    c.setLineDash(dash ?? [])
    c.beginPath()
    for (const ln of lines) ln.p.forEach((pt, i) => (i ? c.lineTo(...P(pt)) : c.moveTo(...P(pt))))
    c.stroke()
  }
  c.lineCap = c.lineJoin = 'round'
  // water
  c.fillStyle = '#a9cbe8'
  for (const wtr of okayama.water) {
    c.beginPath()
    wtr.p.forEach((pt, i) => (i ? c.lineTo(...P(pt)) : c.moveTo(...P(pt))))
    c.fill()
  }
  draw(okayama.river, '#8dbbe3', max(2, z * 0.06))
  // school grounds
  c.beginPath()
  okayama.schoolOutline.forEach((pt, i) => (i ? c.lineTo(...P(pt)) : c.moveTo(...P(pt))))
  c.fillStyle = '#d9e8c8'
  c.fill()
  c.strokeStyle = '#7fa063'
  c.lineWidth = 1.5
  c.stroke()
  draw(okayama.tertiary, '#ffffff', max(1.2, z * 0.012))
  draw(okayama.secondary, '#fff3c4', max(1.8, z * 0.018))
  draw(okayama.primary, '#ffd98a', max(2.4, z * 0.024))
  const r250 = okayama.trunk.filter((l) => (l.ref ?? '').split(';').includes('250'))
  draw(okayama.trunk.filter((l) => !r250.includes(l)), '#f6a86a', max(3, z * 0.03))
  draw(r250, o.routeHi ? '#e3342f' : '#f6a86a', max(3.4, z * (o.routeHi ? 0.05 : 0.03)))
  draw(okayama.rail, '#4a4552', max(2, z * 0.02))
  draw(okayama.rail, '#ffffff', max(1, z * 0.01), [6, 6])
  c.setLineDash([])
  // the station building marker
  const [sx, sy] = P(PLACES.okayamaStation)
  I.box(sx - 10, sy - 10, 20, 20, '#4a4552', 3, K, 4)
  // labels stay inside the card: clamp the centre by an estimate of the text width
  // (labels whose anchor point lies off the card are skipped)
  const L = (txt, x, y, lw, size, ...r) => {
    if (x < x0 - 40 || x > x0 + w + 40 || y < y0 || y > y0 + h + 60) return
    const est = min(lw, txt.length * size * 0.56)
    I.label(txt, max(x0 + est / 2 + 10, min(x0 + w - est / 2 - 10, x)), y, lw, size, ...r)
  }
  if (o.labels !== false) {
    L('JR Okayama Station', sx, sy - 26, 190, 17, '#ffffff', 5, K)
    const [cx, cy] = P(PLACES.crossing)
    const [kx2, ky2] = P(PLACES.school)
    // the dashed distance line goes down first so every label sits on top of it (G2-16)
    if (o.distK > 0) {
      I.fade(o.distK)
      c.setLineDash([8, 8])
      c.strokeStyle = K
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(sx, sy)
      c.lineTo(sx + (cx - sx) * o.distK, sy + (cy - sy) * o.distK)
      c.stroke()
      c.setLineDash([])
      I.end()
    }
    L('School for the Blind', kx2 + (o.schoolDx ?? 0), ky2 + 40, 200, 15, '#ffffff', 5, K)
    if (o.crossingK > 0) {
      I.fade(o.crossingK)
      I.circle(cx, cy, 9 + 8 * (1 - o.crossingK), RED, 3.5)
      L('Haraojima crossing', cx + (o.crossDx ?? 0), cy + 28, 200, 18, '#ffffff', 5, K)
      L('then Route 2 · now Route 250', cx + (o.crossDx ?? 0), cy + 50, 230, 13, '#ffffff', 4, K)
      I.end()
    }
    if (o.distK > 0) {
      I.fade(o.distK)
      L('about 3 km', (sx + cx) / 2, (sy + cy) / 2 - 18, 120, 17, '#ffffff', 5, K)
      I.end()
    }
  }
  // scale bar on its own white tab, so a route line never runs through it (G2-16)
  const bar = z * (view.km > 3 ? 1 : 0.5)
  I.box(x0 + 8, y0 + h - 64, bar + 22, 42, '#ffffffee', 2, K, 8)
  I.box(x0 + 18, y0 + h - 34, bar, 8, K, 0, K, 0)
  I.label(view.km > 3 ? '1 km' : '500 m', x0 + 18 + bar / 2, y0 + h - 48, 80, 13, '#ffffff', 3, K)
  c.restore()
  c.beginPath()
  c.roundRect(x0, y0, w, h, 16)
  c.lineWidth = 5
  c.strokeStyle = K
  c.stroke()
  I.label('© OpenStreetMap contributors', x0 + w - 100, y0 + h - 12, 200, 12, '#ffffff', 3, K)
  I.label('N ↑', x0 + w - 26, y0 + 22, 40, 15, '#ffffff', 4, K)
  I.end()
  return P
}

// ---------- 3D relief maps ----------
// Japan relief on a sea plane (1 unit = 1 degree of latitude). Returns the projection.
export const jp = (lon, lat) => [(lon - lon0) * kx, -(lat - lat0)]
export function japanRelief(p) {
  const g = group(p)
  plate(g, basic('#2c6fb3'), 0, -0.02, 0, 400, 400, true)
  const land = pmat('painted_plaster_wall', { tint: '#ffe7b0', bump: 0.6 })
  for (const ring of japan.rings) {
    const shape = new T.Shape(ring.map(([lo, la]) => new T.Vector2((lo - lon0) * kx, la - lat0)))
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false })
    const m = mesh(geo, land, g)
    m.rotation.x = -PI / 2
    m.add(new T.LineSegments(new T.EdgesGeometry(geo, 30), new T.LineBasicMaterial({ color: '#3a2a3a' })))
  }
  return g
}
// World relief, plate carrée with longitude scaled by cos(35°) so Japan and Europe read naturally.
const wk = cos((35 * PI) / 180)
export const wp = (lon, lat) => [lon * wk, -lat]
export function worldRelief(p, highlight = {}) {
  const g = group(p)
  plate(g, basic('#2a68a8'), 0, -0.05, 0, 2000, 2000, true)
  const land = pmat('painted_plaster_wall', { tint: '#f1dfb4', bump: 0.5 })
  const meshes = {}
  for (const f of worldData) {
    if (f.r.length < 4) continue
    const shape = new T.Shape(f.r.map(([lo, la]) => new T.Vector2(lo * wk, la)))
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false })
    const m = mesh(geo, highlight[f.iso] ? highlight[f.iso] : land, g)
    m.rotation.x = -PI / 2
    m.add(new T.LineSegments(new T.EdgesGeometry(geo, 30), new T.LineBasicMaterial({ color: '#4a3a40' })))
    ;(meshes[f.iso] ??= []).push(m)
  }
  return { g, meshes }
}

// ---------- globe ----------
// Natural Earth 1:110m on a sphere of radius 1. lon/lat -> position on the unrotated sphere
// (three.js sphere UVs: u = 0 at lon -180 on -x). Turn it with face(lon, lat) so that point
// faces +z, where the camera sits.
export const globePoint = (lon, lat, r = 1) => {
  const L = (lon * PI) / 180, P = (lat * PI) / 180
  return [r * cos(L) * cos(P), r * sin(P), -r * sin(L) * cos(P)]
}
export function worldGlobe(p, glowIso = 'JPN') {
  const outer = group(p), inner = group(outer)
  const W = 4096, H = 2048
  const Pt = ([lo, la]) => [((lo + 180) / 360) * W, ((90 - la) / 180) * H]
  const ring = (d, r) => {
    d.beginPath()
    r.forEach((q, i) => (i ? d.lineTo(...Pt(q)) : d.moveTo(...Pt(q))))
    d.closePath()
  }
  const land = texture(W, H, (d) => {
    d.fillStyle = '#2a68a8'
    d.fillRect(0, 0, W, H)
    d.strokeStyle = '#ffffff22'
    d.lineWidth = 2
    for (let lo = -180; lo <= 180; lo += 30) { d.beginPath(); d.moveTo(...Pt([lo, 90])); d.lineTo(...Pt([lo, -90])); d.stroke() }
    for (let la = -60; la <= 60; la += 30) { d.beginPath(); d.moveTo(...Pt([-180, la])); d.lineTo(...Pt([180, la])); d.stroke() }
    d.fillStyle = '#f1dfb4'
    d.strokeStyle = '#4a3a40'
    d.lineWidth = 3
    for (const f of worldData) { ring(d, f.r); d.fill(); d.stroke() }
  })
  const glowT = texture(W, H, (d) => {
    d.fillStyle = '#000000'
    d.fillRect(0, 0, W, H)
    d.fillStyle = '#ffffff'
    d.strokeStyle = '#ffffff'
    d.lineWidth = 10
    for (const f of worldData) if (f.iso === glowIso) { ring(d, f.r); d.fill(); d.stroke() }
  })
  const sm = new T.MeshStandardMaterial({ map: land, roughness: 0.75, emissive: '#ffffff', emissiveMap: land, emissiveIntensity: 0.32 })
  const sphere = new T.Mesh(new T.SphereGeometry(1, 96, 64), sm)
  inner.add(sphere)
  const gm = new T.MeshBasicMaterial({ color: YELLOW, alphaMap: glowT, transparent: true, opacity: 0, depthWrite: false })
  const glow = new T.Mesh(new T.SphereGeometry(1.004, 96, 64), gm)
  inner.add(glow)
  // Arctic sea-ice cap: hides the texture pinch where every meridian meets at the pole (G4-15)
  const capM = new T.MeshStandardMaterial({ color: '#dce6ee', roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0.18 })
  inner.add(new T.Mesh(new T.SphereGeometry(1.002, 96, 6, 0, Math.PI * 2, 0, (9 / 180) * Math.PI), capM))
  // soft atmosphere rim
  halo(outer, 0, 0, -0.2, 3.1, '#9fd0ff', 0.35)
  return {
    g: outer,
    inner,
    // turn the globe so (lon, lat) faces +z
    face(lon, lat) {
      outer.rotation.set((lat * PI) / 180, 0, 0)
      inner.rotation.set(0, -(PI / 2 + (lon * PI) / 180), 0)
      outer.updateMatrixWorld(true)
    },
    glow(k) { gm.opacity = 0.85 * clamp(k) },
    // world position of a lon/lat point (after face) and its outward normal
    at(lon, lat, r = 1) {
      const v = new T.Vector3(...globePoint(lon, lat, r))
      return v.applyMatrix4(inner.matrixWorld)
    },
  }
}
