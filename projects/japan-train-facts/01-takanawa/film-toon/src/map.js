// The Railway on the Sea · locked top-down map, Tamachi to Shinagawa. North up, metres from 35.635 N, 139.745 E.
// Layers: today's land and water (base), the 1880s sea (fades back for the reclamation), today's tracks,
// the 1872 line (grows offshore), soft landholder parcels, and labels drawn crisp in the 2D layer.
import { T, scene, fx, top, I, screen, F, s, clamp, sin, PI, min, max } from './world.js'
import { realWorld } from './photoreal.js'
import MD from './map-data.js'

export const FRAME = { x0: -1000, x1: 1000, z0: -1664, z1: 1886 }
const EXT = { x0: -1100, x1: 1100, z0: -1800, z1: 2000 },
  PX = 1, // canvas pixels per metre
  W = (EXT.x1 - EXT.x0) * PX,
  H = (EXT.z1 - EXT.z0) * PX
export const COL = {
  land: '#e8dfca',
  water: '#a7c7d4',
  sea: '#5b8fae',
  shore: '#1f4a63',
  track: '#6b6660',
  line: '#c93a2b',
  road: '#d4c19c',
  ink: '#20192a',
}
const cx = (x) => (x - EXT.x0) * PX,
  cy = (z) => (z - EXT.z0) * PX
function canvasTexture(draw) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const q = c.getContext('2d')
  q.lineJoin = q.lineCap = 'round'
  draw(q)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function poly(q, rings) {
  q.beginPath()
  for (const r of rings) r.forEach(([x, z], i) => (i ? q.lineTo(cx(x), cy(z)) : q.moveTo(cx(x), cy(z))))
  q.fill('evenodd')
}
function stroke(q, pts) {
  q.beginPath()
  pts.forEach(([x, z], i) => (i ? q.lineTo(cx(x), cy(z)) : q.moveTo(cx(x), cy(z))))
  q.stroke()
}
// Paper grain so the flat colours read as a printed map, not a vector screen.
function grain(q, alpha = 0.06) {
  const img = q.getImageData(0, 0, W, H),
    d = img.data
  let s = 1234567
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const n = ((s >> 8) & 255) / 255 - 0.5
    d[i] += n * 255 * alpha
    d[i + 1] += n * 255 * alpha
    d[i + 2] += n * 255 * alpha
  }
  q.putImageData(img, 0, 0)
}
function plane(tex, y, order, opt = {}) {
  const g = new T.PlaneGeometry(EXT.x1 - EXT.x0, EXT.z1 - EXT.z0)
  g.rotateX(-PI / 2)
  g.translate((EXT.x0 + EXT.x1) / 2, y, (EXT.z0 + EXT.z1) / 2)
  const m = new T.MeshBasicMaterial({ map: tex, transparent: opt.transparent ?? true, depthWrite: false, ...opt.material })
  const o = new T.Mesh(g, m)
  o.renderOrder = order
  o.userData.noAO = true
  scene.add(o)
  return o
}
// Ribbon along a polyline, flat on the map, with draw-range growth along its length.
function ribbon(pts, width, color, y, order, dash = 0) {
  const pos = [],
    idx = [],
    along = [0]
  for (let i = 1; i < pts.length; i++)
    along.push(along[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  pts.forEach(([x, z], i) => {
    const a = pts[max(0, i - 1)],
      b = pts[min(pts.length - 1, i + 1)],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1,
      nx = (-dz / l) * width * 0.5,
      nz = (dx / l) * width * 0.5
    pos.push(x + nx, y, z + nz, x - nx, y, z - nz)
  })
  for (let i = 0; i < pts.length - 1; i++) {
    if (dash && floor2((along[i] + along[i + 1]) / 2 / dash) % 2) continue
    const k = i * 2
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const m = new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false })
  const o = new T.Mesh(g, m)
  o.renderOrder = order
  o.userData.noAO = true
  o.userData.length = along[along.length - 1]
  o.userData.along = along
  // grow(k): show the first k of the line, in whole segments.
  o.userData.grow = (k) => {
    const L = k * o.userData.length
    let n = 0
    for (let i = 0; i < along.length - 1; i++) if (along[i + 1] <= L + 1e-6) n = i + 1
    g.setDrawRange(0, n * 6)
  }
  scene.add(o)
  return o
}
const floor2 = Math.floor
// Point-in-ring test, used to keep only the Takanawa Gateway footprint as the fixed reference.
function inside(ring, [x, z]) {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i],
      [xj, zj] = ring[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}
// Densify a polyline so ribbons and growth are smooth.
function dense(pts, step = 6) {
  const out = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1],
      [bx, bz] = pts[i],
      n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step))
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n])
  }
  return out
}
// The 1872 line from the north end (Honshiba, north of today's Tamachi) south to the first Shinagawa station.
export const LINE = (() => {
  let a = MD.embankment_1872_centreline.slice()
  if (a[0][1] > a[a.length - 1][1]) a.reverse()
  return dense(a)
})()

// Build the map world. Returns handles the shot factories animate.
export function mapWorld() {
  const set = realWorld({ near: 20, far: 12000, fov: 50, post: { ao: 0, bloom: 0 }, shadow: { area: 10 } })
  scene.fog = null
  // Base: today's land, today's water (canals and the bay east of today's coast), Route 15 (the old Tokaido).
  const base = canvasTexture((q) => {
    q.fillStyle = COL.land
    q.fillRect(0, 0, W, H)
    q.fillStyle = COL.water
    for (const p of MD.waterToday) poly(q, p)
    for (const p of MD.water) poly(q, p)
    for (const p of MD.waterEast ?? []) poly(q, p)
    q.strokeStyle = COL.water
    q.lineWidth = 8
    for (const r of MD.rivers) stroke(q, r)
    q.strokeStyle = COL.road
    q.lineWidth = 14
    for (const r of MD.route15) stroke(q, r)
    for (const r of MD.route15East ?? []) stroke(q, r)
    grain(q, 0.05)
  })
  plane(base, 0, 1, { transparent: false })
  // Today's tracks: drawn under the old sea so the 1880s water hides them until the fill pushes it back.
  const tracks = canvasTexture((q) => {
    q.strokeStyle = COL.track
    for (const [k, ls] of Object.entries(MD.rails)) {
      if (/tunnel/.test(k)) continue
      q.lineWidth = /Shinkansen|Yamanote|Keihin|Tokaido|Yokosuka/.test(k) ? 4 : 3
      for (const l of ls) stroke(q, l)
    }
    q.lineWidth = 3
    for (const l of MD.railsEast ?? []) stroke(q, l)
  })
  const trackLayer = plane(tracks, 2, 2)
  // The 1880s sea with its shoreline, and an alpha mask that sweeps the water back from west to east.
  const sea = canvasTexture((q) => {
    q.fillStyle = COL.sea
    for (const p of MD.sea1880) poly(q, p)
    grain(q, 0.035)
    q.strokeStyle = COL.shore
    q.lineWidth = 7
    stroke(q, MD.shore_1880s_gsi)
  })
  const mask = (() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 4
    const q = c.getContext('2d'),
      g = q.createLinearGradient(0, 0, 1024, 0)
    // Left half transparent, right half opaque, with a soft 6 % edge in the middle.
    g.addColorStop(0, '#000')
    g.addColorStop(0.47, '#000')
    g.addColorStop(0.53, '#fff')
    g.addColorStop(1, '#fff')
    q.fillStyle = g
    q.fillRect(0, 0, 1024, 4)
    const t = new T.CanvasTexture(c)
    t.wrapS = T.ClampToEdgeWrapping
    return t
  })()
  mask.repeat.set(0.5, 1)
  const seaLayer = plane(sea, 4, 3, { material: { alphaMap: mask } })
  // Fill position: 0 = all 1880s sea shown, 1 = sea cleared up to the east edge (today's water stays on the base).
  // offset 0.53 keeps every sample white (sea shown); -0.03 makes every sample black (sea gone).
  const fill = (k) => mask.offset.set(0.53 - 0.56 * clamp(k), 0)
  fill(0)
  // Today's coast as a thin dark edge, shown from the start as the second labelled shoreline.
  const coastTex = canvasTexture((q) => {
    q.strokeStyle = '#2b5a73'
    q.lineWidth = 6
    q.setLineDash([22, 14])
    for (const c of MD.coastToday) stroke(q, c)
  })
  const coastLayer = plane(coastTex, 6, 4)
  const glowTex = canvasTexture((q) => {
    q.filter = 'blur(6px)'
    q.strokeStyle = 'rgba(255,214,107,0.95)'
    q.lineWidth = 30
    stroke(q, MD.shore_1880s_gsi)
    q.filter = 'none'
    q.strokeStyle = '#ffe9a8'
    q.lineWidth = 9
    stroke(q, MD.shore_1880s_gsi)
  })
  const shoreGlow = plane(glowTex, 5, 3.5)
  shoreGlow.material.opacity = 0
  // Takanawa Gateway station footprint: the fixed reference edge on every map shot.
  const stationTex = canvasTexture((q) => {
    q.fillStyle = 'rgba(32,25,42,0.32)'
    q.strokeStyle = COL.ink
    q.lineWidth = 5
    for (const h of MD.stationHulls.filter((h) => inside(h[0], MD.stations['高輪ゲートウェイ']))) {
      poly(q, h)
      q.beginPath()
      h[0].forEach(([x, z], i) => (i ? q.lineTo(cx(x), cy(z)) : q.moveTo(cx(x), cy(z))))
      q.closePath()
      q.stroke()
    }
  })
  plane(stationTex, 8, 5)
  // Landholder parcels: soft-edged, approximate (no surveyed boundaries exist), each on its own layer to fade in.
  const parcel = (ring, fill, edge) => {
    const tex = canvasTexture((q) => {
      q.filter = 'blur(10px)'
      q.fillStyle = fill
      poly(q, [ring])
      q.filter = 'none'
      q.strokeStyle = edge
      q.lineWidth = 5
      q.setLineDash([18, 12])
      q.beginPath()
      ring.forEach(([x, z], i) => (i ? q.lineTo(cx(x), cy(z)) : q.moveTo(cx(x), cy(z))))
      q.closePath()
      q.stroke()
      q.setLineDash([])
      q.globalCompositeOperation = 'destination-out'
      q.fillStyle = '#000'
      for (const p of MD.sea1880) poly(q, p)
      q.strokeStyle = '#000'
      q.lineWidth = 44
      stroke(q, LINE)
      stroke(q, MD.approach_to_shinagawa_station_1872)
      q.globalCompositeOperation = 'source-over'
    })
    const o = plane(tex, 7, 5)
    o.material.opacity = 0
    return o
  }
  const satsuma = parcel(MD.parcel_satsuma, 'rgba(214,140,46,0.62)', '#7a4a10'),
    ministry = parcel(MD.parcel_ministry, 'rgba(84,122,62,0.62)', '#2c4a22')
  // The 1872 line: a red ribbon with a pale casing, grown from the north end.
  // The faint ghost keeps the old pale casing, so it still reads against the dark shoreline stroke.
  const ghostCasing = ribbon(LINE, 30, '#fff8e8', 10.5, 6.4)
  ghostCasing.material.opacity = 0.25
  ghostCasing.userData.grow(1)
  const ghost = ribbon(LINE, 18, COL.line, 11, 6.5)
  ghost.material.opacity = 0.28
  ghost.userData.grow(1)
  ghost.userData.casing = ghostCasing
  const casing = ribbon(LINE, 30, '#fff8e8', 10, 6),
    line = ribbon(LINE, 18, COL.line, 12, 7),
    buried = ribbon(LINE, 18, COL.line, 12, 7, 36)
  buried.visible = false
  const approach = ribbon(dense(MD.approach_to_shinagawa_station_1872), 14, COL.line, 12, 7, 30)
  return { set, trackLayer, seaLayer, fill, coastLayer, shoreGlow, ghost, casing, line, buried, approach, mask, satsuma, ministry }
}

// Project a map point to the virtual 540 x 960 frame.
export const at = (p, y = 14) => {
  const [X, Y, Z] = screen(p[0], y, p[1])
  return { x: X, y: Y, z: Z }
}
// Map labels: white rounded tag with an ink outline, drawn in the 2D layer.
export function tag(text, p, { dx = 0, dy = -26, size = 17, fill = '#ffffff', alpha = 1, width } = {}) {
  if (alpha <= 0) return
  const q = at(p)
  fx.push(() => {
    I.fade(alpha)
    I.label(text, q.x + dx, q.y + dy, width ?? Math.min(300, text.length * size * 0.56 + 22), size, fill, 5, COL.ink)
    I.end()
  })
}
export function dot(p, r = 6, color = COL.ink, alpha = 1, over = false) {
  if (alpha <= 0) return
  const q = at(p)
  ;(over ? top : fx).push((c) => {
    c.save()
    c.globalAlpha *= alpha
    c.fillStyle = color
    c.strokeStyle = '#fff8e8'
    c.lineWidth = 3
    c.beginPath()
    c.arc(q.x, q.y, r, 0, 2 * PI)
    c.fill()
    c.stroke()
    c.restore()
  })
}
// A thin ink leader from the rim of a point's dot (radius r) out to its label end at (dx, dy) virtual px,
// over a pale casing so it reads on land, sea and track alike. Pushed before its label and dot, so both cover its ends.
export function leader(p, dx, dy, r = 6, alpha = 1) {
  if (alpha <= 0) return
  const q = at(p),
    L = Math.hypot(dx, dy),
    ux = dx / L,
    uy = dy / L
  fx.push((c) => {
    c.save()
    c.globalAlpha *= alpha
    c.lineCap = 'round'
    for (const [col, lw] of [
      ['#fff8e8', 3],
      [COL.ink, 1.15],
    ]) {
      c.strokeStyle = col
      c.lineWidth = lw
      c.beginPath()
      c.moveTo(q.x + ux * r, q.y + uy * r)
      c.lineTo(q.x + dx, q.y + dy)
      c.stroke()
    }
    c.restore()
  })
}
// Centre of a parcel ring.
export const centre = (ring) => [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
// An inked gate that swings shut (k 0 open, 1 shut) over a map point, drawn in the 2D layer.
export function gate(p, k, alpha = 1) {
  if (alpha <= 0) return
  const q = at(p)
  fx.push((c) => {
    c.save()
    c.globalAlpha *= alpha
    c.translate(q.x, q.y)
    c.lineCap = 'round'
    c.strokeStyle = COL.ink
    c.fillStyle = '#fff8e8'
    // posts
    for (const x of [-34, 34]) {
      c.lineWidth = 9
      c.beginPath()
      c.moveTo(x, 18)
      c.lineTo(x, -26)
      c.stroke()
      c.lineWidth = 4
      c.strokeStyle = '#fff8e8'
      c.beginPath()
      c.moveTo(x, 16)
      c.lineTo(x, -24)
      c.stroke()
      c.strokeStyle = COL.ink
    }
    // leaf hinged on the left post, swinging from open (pointing at the viewer) to shut across the opening
    const a = (1 - k) * 1.35
    c.save()
    c.translate(-34, -4)
    c.scale(Math.cos(a), 1)
    c.lineWidth = 4
    c.fillStyle = '#d9c7a1'
    c.beginPath()
    c.rect(0, -16, 68, 30)
    c.fill()
    c.stroke()
    c.beginPath()
    for (const x of [17, 34, 51]) {
      c.moveTo(x, -16)
      c.lineTo(x, 14)
    }
    c.moveTo(0, -16)
    c.lineTo(68, 14)
    c.stroke()
    c.restore()
    c.restore()
  })
}
// North arrow and scale bar, top-left, clear of the caption dock and the Shorts UI.
export function furniture(alpha = 1, mPerPx) {
  fx.push((c) => {
    c.save()
    c.globalAlpha *= alpha
    c.fillStyle = '#fff8e8'
    c.strokeStyle = COL.ink
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(52, 112)
    c.lineTo(64, 146)
    c.lineTo(52, 138)
    c.lineTo(40, 146)
    c.closePath()
    c.fill()
    c.stroke()
    c.restore()
    I.fade(alpha)
    I.label('N', 52, 98, 30, 16, '#ffffff', 4, COL.ink)
    const px = 500 / mPerPx
    c.save()
    c.globalAlpha *= alpha
    c.fillStyle = COL.ink
    c.fillRect(34, 172, px, 6)
    c.fillStyle = '#fff8e8'
    c.fillRect(34 + px / 2, 173, px / 2 - 1, 4)
    c.restore()
    I.label('500 m', 34 + px / 2, 194, 80, 13, '#ffffff', 4, COL.ink)
    I.end()
  })
}
