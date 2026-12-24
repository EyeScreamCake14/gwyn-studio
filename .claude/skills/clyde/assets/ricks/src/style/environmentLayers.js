// The four depth tiers. Stage props are real geometry with painted maps. The far world is painted cards at real
// depths, so a camera move produces true parallax.
import * as T from 'three'
import { LIGHT, LENS, PALETTE } from './styleTokens.js'
import { paint, ink, canvasTexture, sunLight } from './toonOutlineShader.js'
import { TAU, line, rnd, wash } from './brush.js'
import { buildFar } from './farWorld.js'
import { bunting, crates as crateStack, jar as clayJar } from './props.js'

export const solid = (parent, geometry, material, P, { at = [0, 0, 0], cast = true, receive = false, crease = true, angle } = {}) => {
  const m = new T.Mesh(geometry, material)
  m.position.set(...at)
  m.castShadow = cast
  m.receiveShadow = receive
  parent.add(m)
  return P ? ink(m, P.ink, { crease, angle }) : m
}

// ---- tier 1 and 2: the bridge ----
// Every map below takes the stretch of bridge it covers. A stone is seeded by its own row and column, so the maps for the
// hero set and for the wide view in bridge.js meet on the same stones.
export const DECK = { z0: -3.33, z1: 5.2 }, HIGH = 1.7
export const trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)) }
// Rounded stones in slightly wavy rows, lit from the top left of the canvas.
export function cobbles(c, [x0, x1, y0, y1], tones, edge, size = 1) {
  const W = 0.45 * size, H = 0.33 * size, gap = 0.02 * size,
    joint = (k, i) => (i + (k & 1) / 2 + rnd(k * 997 + i)() * 0.42) * W,
    row = (k, x) => (k + 0.5 + 0.17 * Math.sin((x * 1.1) / size + k * 0.35) + 0.1 * Math.sin((x * 2.3) / size - k * 0.5)) * H
  for (let k = Math.floor(y0 / H) - 1; k * H < y1 + H; k++)
    for (let i = Math.floor(x0 / W) - 2; i * W < x1; i++) {
      const a = joint(k, i), u = (joint(k, i + 1) - a) / 2 - gap, v = H / 2 - gap, x = a + u + gap, r = rnd(k * 997 + i + 5e5)
      c.save()
      c.translate(x, row(k, x))
      c.rotate((r() - 0.5) * 0.14)
      c.beginPath()
      c.roundRect(-u, -v, u * 2, v * 2, [0, 1, 2, 3].map(() => v * (0.6 + r() * 0.4)))
      for (const fill of [tones[Math.floor(r() * tones.length)], wash(c, -u * 0.5, -v, u * 0.5, v, 'rgba(255,252,240,.24)', 'rgba(255,252,240,0)', 'rgba(72,56,104,.2)')]) { c.fillStyle = fill; c.fill() }
      c.strokeStyle = edge
      c.lineWidth = 0.014 * size
      c.globalAlpha = 0.7
      c.stroke()
      c.globalAlpha = 1
      c.beginPath()
      c.ellipse(-u * 0.2, -v * 0.48, u * 0.5, v * 0.2, 0, 0, TAU)
      c.fillStyle = 'rgba(255,255,255,.26)'
      c.fill()
      c.restore()
    }
}
// Enamel diamonds in a cream band, n to each side of the middle: plum before it, marigold after.
// at(u, v) places the band on the canvas: u along it from the middle, in diamonds; v across it, -1 on the lit edge to 1.
export function harlequin(c, P, n, at) {
  const rail = (v) => Array.from({ length: n * 8 + 1 }, (_, i) => at(i / 4 - n, v)), fill = (pts, color) => { trace(c, pts); c.closePath(); c.fillStyle = color; c.fill() }
  fill([...rail(-1), ...rail(1).reverse()], P.creamShade)
  for (let i = -n; i < n; i++) {
    for (const v of [-1, 1]) fill([at(i - 0.38, v * 0.89), at(i + 0.38, v * 0.89), at(i, v * 0.16)], P.cream)
    const tone = i < 0 ? 'plum' : 'amber', cut = (k) => [at(i + 0.5 - k / 2, 0), at(i + 0.5, -k), at(i + 0.5 + k / 2, 0), at(i + 0.5, k)]
    fill(cut(1), P[tone + 'Shade'])
    c.strokeStyle = P.ink
    c.lineWidth = 0.02
    c.stroke()
    fill(cut(0.84), P[tone])
    line(c, P[tone + 'Lit'], 0.035, cut(0.66).slice(0, 3))
  }
  for (const v of [-1, 1]) line(c, P.ink, 0.024, rail(v))
}
export const deckMap = (P, x0, x1, px) => canvasTexture((x1 - x0) * px, (DECK.z1 - DECK.z0) * px, (c) => {
  const { z0, z1 } = DECK, wide = x1 - x0, mid = 2.4, half = 0.46, kerb = 0.1
  c.scale(px, px)
  c.translate(-x0, -z0)
  c.fillStyle = P.grout
  c.fillRect(x0, z0, wide, z1 - z0)
  cobbles(c, [x0, x1, z0, z1], P.paver, P.groutEdge)
  // The far end of the deck catches more light than the near end.
  c.globalCompositeOperation = 'soft-light'
  c.fillStyle = wash(c, 0, -2.2, 0, 3.2, 'rgba(255,246,222,.62)', 'rgba(255,246,222,.12)')
  c.fillRect(x0, z0, wide, z1 - z0)
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = P.cap
  c.fillRect(x0, mid - half - kerb, wide, (half + kerb) * 2)
  for (const s of [-1, 1]) line(c, P.groutEdge, 0.022, [[x0, mid + s * (half + kerb)], [x1, mid + s * (half + kerb)]])
  harlequin(c, P, 28, (u, v) => [u * 0.74, mid + v * half])
})
// Low blind arches that carry the coping. They are nearly square, so the chalk on the wall lands wholly on their smooth
// dark backs. The middle bay is narrower, so that one arch frames each rival.
export const wallMap = (P, x0, x1, px) => canvasTexture((x1 - x0) * px, HIGH * px, (c) => {
  c.scale(px, -px) // y up, foot at 0
  c.translate(-x0, -HIGH)
  c.fillStyle = P.wall
  c.fillRect(x0, 0, x1 - x0, HIGH)
  const ends = Array.from({ length: 9 }, (_, i) => 0.8 + 2.4 * i), stroke = (color, width) => { c.strokeStyle = color; c.lineWidth = width; c.stroke() }
  for (const [mid, half, seed] of [[0, 0.65, 1], ...ends.flatMap((x, i) => [[x + 1.2, 1.05, i + 2], [-x - 1.2, 1.05, i + 20]])]) {
    const r = rnd(seed), left = mid - half, niche = (grow) => {
      const w = half + grow, top = 1.63 + grow
      c.beginPath()
      c.moveTo(mid - w, 0.2)
      c.lineTo(mid - w, 1.2)
      c.bezierCurveTo(mid - w, top - 0.03, mid - w * 0.83, top, mid, top)
      c.bezierCurveTo(mid + w * 0.83, top, mid + w, top - 0.03, mid + w, 1.2)
      c.lineTo(mid + w, 0.2)
    }
    niche(0.1)
    c.fillStyle = P.paver[1]
    c.fill()
    stroke(P.wallLine, 0.022)
    niche(0.05)
    c.setLineDash([0.018, 0.27])
    stroke(P.wall, 0.1)
    c.setLineDash([])
    c.save()
    niche(0)
    c.clip()
    for (const fill of [P.wall, 'rgba(44,38,78,.3)']) { c.fillStyle = fill; c.fillRect(left, 0, half * 2, HIGH) }
    for (const [i, y] of [0.62, 0.3, 0.46].entries()) { // a few stones show through the plaster, low down and out of the chalk's way
      c.beginPath()
      c.roundRect(left + half * (0.2 + i * 0.6 + r() * 0.15), y + r() * 0.06, 0.2 + r() * 0.12, 0.14, 0.05)
      c.fillStyle = 'rgba(255,255,255,.07)'
      c.fill()
      stroke('rgba(52,54,88,.3)', 0.014)
    }
    for (const g of [wash(c, 0, HIGH, 0, 1.1, 'rgba(44,38,78,.5)', 'rgba(44,38,78,0)'), wash(c, left, 0, left + 0.3, 0, 'rgba(44,38,78,.45)', 'rgba(44,38,78,0)'), wash(c, mid + half, 0, mid + half - 0.1, 0, 'rgba(255,255,255,.2)', 'rgba(255,255,255,0)')]) {
      c.fillStyle = g
      c.fillRect(left, 0, half * 2, HIGH)
    }
    c.restore()
    niche(0)
    stroke(P.wallLine, 0.024)
  }
  for (const x of [...ends, ...ends.map((e) => -e)]) { // the capital two arches share
    c.beginPath()
    c.roundRect(x - 0.18, 1.12, 0.36, 0.1, 0.03)
    c.fillStyle = P.cap
    c.fill()
    stroke(P.wallLine, 0.022)
  }
  c.fillStyle = P.grout
  c.fillRect(x0, 0, x1 - x0, 0.2)
  line(c, P.wallLine, 0.022, [[x0, 0.2], [x1, 0.2]])
  c.fillStyle = wash(c, 0, HIGH, 0, 0, 'rgba(80,58,84,0)', 'rgba(80,58,84,.05)', 'rgba(80,58,84,.42)')
  c.fillRect(x0, 0, x1 - x0, HIGH)
})
// Tight contact darkening under anything that stands on the floor.
let blobMap
export function contact(parent, x, z, w, d = w * 0.5, a = LIGHT.contact) {
  blobMap ??= canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 6, 64, 64, 62)
    g.addColorStop(0, 'rgba(52,34,58,1)')
    g.addColorStop(0.55, 'rgba(52,34,58,.62)')
    g.addColorStop(1, 'rgba(52,34,58,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: blobMap, transparent: true, opacity: a, depthWrite: false, toneMapped: false }))
  m.position.set(x, 0.006, z)
  parent.add(m)
  return m
}

// crates is where the Captain's cover stands and jar is the Warden's, as [x, z]. The jar takes a size too, and its floor shadow does not follow it. Leave either out by passing nothing.
export function buildStage(scene, P, { crates, jar } = {}) {
  const ticks = [], put = (o, x, y, z) => (o.position.set(x, y, z), scene.add(o), o.userData.tick && ticks.push(o.userData.tick), o)
  const sun = sunLight()
  scene.add(sun, sun.target)
  const { z0, z1 } = DECK
  const floor = solid(scene, new T.PlaneGeometry(14, z1 - z0).rotateX(-Math.PI / 2), paint({ map: deckMap(P, -7, 7, 280), flat: true }), null, { at: [0, 0, (z0 + z1) / 2], cast: false, receive: true })
  floor.userData.outline = false
  solid(scene, new T.BoxGeometry(16, HIGH, 0.5), paint({ map: wallMap(P, -8, 8, 150), flat: true }), P, { at: [0, HIGH / 2, -3.58] })
  solid(scene, new T.BoxGeometry(16.2, 0.15, 0.68), paint({ mid: P.cap, top: P.capTop }), P, { at: [0, 1.775, -3.55], receive: true })
  put(bunting(P), 0, 0, -2.57)
  if (jar) put(clayJar(P), jar[0], 0, jar[1]).scale.setScalar(jar[2])
  if (crates) put(crateStack(P), crates[0], 0, crates[1])
  if (jar) contact(scene, jar[0], jar[1] + 0.04, 1.15, 0.8)
  if (crates) contact(scene, crates[0], crates[1] + 0.02, 1.42, 1.15)
  return (f) => ticks.forEach((t) => t(f))
}

// Clyde's release() frees the adopted scene's plain maps. This frees what it cannot see: the far world, the textures
// held in shader uniforms and the sun's shadow map. Without it every cut would leak them.
let drop
export function buildDiorama({ farSigma = LENS.farSigma, ...set } = {}) {
  drop?.()
  const P = PALETTE, scene = new T.Scene(), tick = buildStage(scene, P, set)
  scene.userData = { palette: P, far: buildFar(P), farSigma }
  drop = () => [scene, scene.userData.far].forEach((s) => s.traverse((o) => {
    for (const x of [o.geometry, o.material?.uniforms?.map?.value, o.material?.map, o.material, o.shadow]) x?.dispose?.()
  }))
  return { scene, P, tick }
}
