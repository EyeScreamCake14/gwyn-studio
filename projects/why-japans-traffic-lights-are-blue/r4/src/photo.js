// r4: the r3 photographic city, coast and interiors rebuilt on GWYN 3.2's physically based world (src/photoreal.js).
// Every texture and sky is a recorded world asset (assets/timing.json world.assets, checked by npm run check).
// UVs are in metres, so one material per texture tiles at its real-world size on any box.
import { T, scene, group, cached, rand, PI, player } from './world.js'
import { realWorld as physical, surface, water as sea, inked } from './photoreal.js'

// Real-world size of one texture tile, in metres.
export const TILE = {
  asphalt_02: 4, concrete_pavement: 3, brushed_concrete: 3, coast_sand_01: 3, leafy_grass: 2.5,
  aerial_grass_rock: 60, bark_brown_02: 1.2, plywood: 1.6, fine_grained_wood: 1.2, old_wood_floor: 2.5,
  beige_wall_001: 3, dark_paneled_wood: 2.4, brick_pavement_02: 2.5, metal_plate: 1.5,
  facade001: 24, facade006: 26, facade007: 34, facade009: 34, facade017: 21, facade018a: 14,
  facade019a: 16, facade020a: 16, facade021a: 34, facade022a: 26, facade024a: 28, facade025a: 28,
}
const DAY_SKY = 'kloofendal_48d_partly_cloudy_puresky',
  DUSK_SKY = 'belfast_sunset_puresky'
// Dusk scenes share one low sun just after sunset, behind the camera to the left like the day sun.
export const DUSK_SUN = { elevation: 2, azimuth: 252 }
let current = null

// Day or dusk world. fog is the haze density; shadow fits the sun's shadow box to the action.
export function realWorld(dusk = false, fog = 0.007, opt = {}) {
  current = physical({
    hdri: dusk ? DUSK_SKY : DAY_SKY,
    ...(dusk ? { sun: DUSK_SUN, exposure: 1.15 } : {}),
    fog: { density: fog, color: opt.fogColor ?? (dusk ? '#c99f8a' : '#b4bfcc') },
    shadow: { area: 40, center: [0, 0, 0], ...opt.shadow },
    ...opt.world,
  })
  // r4 street look: a warmer key light, and clouds that drift slowly across the sky panorama.
  if (opt.warm) current.sun.color.lerp(new T.Color('#ffc98a'), opt.warm)
  if (opt.drift) {
    const base = scene.backgroundRotation.y
    current.tick((f) => (scene.backgroundRotation.y = base + f * opt.drift))
  }
  // Solid set pieces cast and receive sun shadows; cards, glows and sprites do not.
  let done = false
  current.tick(() => {
    if (done) return
    done = true
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.shadowProxy) return
      const m = Array.isArray(o.material) ? o.material[0] : o.material
      if (!m || m.transparent || m.isMeshBasicMaterial || o.userData.noShadow) return
      o.receiveShadow = true
      if (o.castShadow === false && o.userData.castSet) return
      o.castShadow = !o.userData.noCast
    })
  })
  return current
}
// An inked performer grounded in the world: real sun shadow from the drawing plus a contact shadow.
export const cast = (id, scale = 1, ground = true, opt) => inked(player(id, scale, ground), opt)

const lower = (n) => n.toLowerCase()
// A physically based material from a recorded texture set. glow lights a night facade's own windows.
export function photo(n, opt = {}) {
  const id = lower(n),
    { tint = '#ffffff', normal = 0.8, glow = 0, tile = TILE[id] } = opt
  return cached('pmat:' + id + tint + normal + glow + tile, () => {
    const m = surface(id, { repeat: 1 / tile, tint, normalScale: normal })
    if (glow) {
      m.emissive = new T.Color('#ffe2b0')
      m.emissiveMap = m.map
      m.emissiveIntensity = glow
    }
    return m
  })
}
// Box with UVs in metres on every face (u along the face, v up the face).
function boxGeo(w, h, l) {
  return cached('pbox:' + [w, h, l].map((v) => v.toFixed(3)).join('x'), () => {
    const g = new T.BoxGeometry(w, h, l),
      uv = g.attributes.uv
    const size = [[l, h], [l, h], [w, l], [w, l], [w, h], [w, h]]
    for (let f = 0; f < 6; f++)
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k
        uv.setXY(i, uv.getX(i) * size[f][0], uv.getY(i) * size[f][1])
      }
    return g
  })
}
export function pbox(p, n, x, y, z, w, h, l, opt) {
  const o = new T.Mesh(boxGeo(w, h, l), typeof n === 'string' ? photo(n, opt) : n)
  o.position.set(x, y, z)
  p.add(o)
  return o
}
// Ground that runs far past the haze, so no edge ever reaches the frame. It receives shadows only.
export function ground(p, n, y = 0, opt = {}, size = 2400) {
  const g = cached('pground' + size, () => {
    const q = new T.PlaneGeometry(size, size)
    q.attributes.uv.array.forEach((v, i, a) => (a[i] = v * size))
    q.rotateX(-PI / 2)
    return q
  })
  const o = new T.Mesh(g, photo(n, opt))
  o.position.set(opt.x ?? 0, y, opt.z ?? 0)
  o.userData.noCast = true
  p.add(o)
  return o
}

// ---------- City: merged blocks out to the haze ----------
// Each building is four walls and a roof; walls are grouped by facade so a whole city is a few draw calls.
function quad(out, a, b, c, d, uw, vh) {
  const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(d, a)).normalize()
  for (const [p, u, v] of [[a, 0, 0], [b, uw, 0], [c, uw, vh], [a, 0, 0], [c, uw, vh], [d, 0, vh]]) {
    out.pos.push(p.x, p.y, p.z)
    out.nor.push(n.x, n.y, n.z)
    out.uv.push(u, v)
  }
}
function geo(o) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2))
  g.computeBoundingSphere()
  return g
}
// blocks: [{x, z, w, l, h, f}] with f a facade name.
export function city(key, blocks, opt = {}) {
  const g = group(scene)
  g.name = 'city'
  const built = cached('city:' + key, () => {
    const walls = {},
      roof = { pos: [], nor: [], uv: [] },
      V = (x, y, z) => new T.Vector3(x, y, z)
    for (const b of blocks) {
      const o = (walls[b.f] ??= { pos: [], nor: [], uv: [] })
      const x0 = b.x - b.w / 2,
        x1 = b.x + b.w / 2,
        z0 = b.z - b.l / 2,
        z1 = b.z + b.l / 2,
        h = b.h,
        y0 = b.y ?? -0.2
      quad(o, V(x0, y0, z1), V(x1, y0, z1), V(x1, h, z1), V(x0, h, z1), b.w, h - y0)
      quad(o, V(x1, y0, z1), V(x1, y0, z0), V(x1, h, z0), V(x1, h, z1), b.l, h - y0)
      quad(o, V(x1, y0, z0), V(x0, y0, z0), V(x0, h, z0), V(x1, h, z0), b.w, h - y0)
      quad(o, V(x0, y0, z0), V(x0, y0, z1), V(x0, h, z1), V(x0, h, z0), b.l, h - y0)
      quad(roof, V(x0, h, z1), V(x1, h, z1), V(x1, h, z0), V(x0, h, z0), b.w, b.l)
    }
    return { walls: Object.entries(walls).map(([f, o]) => [f, geo(o)]), roof: geo(roof) }
  })
  for (const [f0, q] of built.walls) {
    const f = opt.swap?.[f0] ?? f0,
      glow = opt.glow?.[f] ?? 0
    const m = new T.Mesh(q, photo(f, { normal: 0.5, tint: glow ? '#ffffff' : opt.tint ?? '#ffffff', glow }))
    m.name = 'city ' + f
    g.add(m)
  }
  const r = new T.Mesh(built.roof, photo('brushed_concrete', { normal: 0.3, tint: opt.roofTint ?? '#bdb8b0' }))
  r.name = 'city roofs'
  g.add(r)
  return g
}
// Fill a rectangle with blocks on a street grid, skipping a keep-out zone around the set.
export function grid({ x0, x1, z0, z1, step = 22, street = 8, keep = () => false, facades, h, seed = 1, min = 0.6 }) {
  const out = []
  for (let x = x0; x < x1; x += step)
    for (let z = z0; z < z1; z += step) {
      const q = rand(x * 0.37 + z * 1.91 + seed)
      const n = 1 + (q < 0.35 ? 0 : q < 0.8 ? 1 : 2)
      const bw = (step - street) / n
      for (let i = 0; i < n; i++) {
        const cx = x + street / 2 + bw * (i + 0.5),
          cz = z + step / 2
        const r = rand(cx * 3.1 + cz * 0.7 + seed)
        const w = bw * (0.86 + 0.14 * r),
          l = (step - street) * (min + (1 - min) * rand(cx + cz * 5.3 + seed))
        if (keep(cx, cz, w, l)) continue
        out.push({ x: cx, z: cz, w, l, h: h(cx, cz, r), f: facades[Math.floor(rand(cx * 9.7 + cz * 2.3 + seed) * facades.length)] })
      }
    }
  return out
}

// ---------- Nature: hills and mountains on a height field ----------
// height(x, z) returns metres. Terrain casts no sun shadow (its shadow would end at the shadow box edge).
export function terrain(p, key, { x0, x1, z0, z1, n = 160, height, tex = 'aerial_grass_rock', tint = '#ffffff', normal = 0.6 }) {
  const g = cached('terrain:' + key, () => {
    const q = new T.PlaneGeometry(x1 - x0, z1 - z0, n, n)
    q.rotateX(-PI / 2)
    q.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
    const pos = q.attributes.position,
      uv = q.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i)
      pos.setY(i, height(x, z))
      uv.setXY(i, x, -z)
    }
    q.computeVertexNormals()
    return q
  })
  const o = new T.Mesh(g, photo(tex, { tint, normal }))
  o.name = 'terrain ' + key
  o.userData.noCast = true
  p.add(o)
  return o
}
// Smooth value noise for ridgelines.
export function noise(x, z) {
  const xi = Math.floor(x),
    zi = Math.floor(z),
    fx = x - xi,
    fz = z - zi,
    e = (t) => t * t * (3 - 2 * t),
    h = (a, b) => rand(a * 57.31 + b * 131.7)
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1)
  return a + (b - a) * e(fx) + (c - a) * e(fz) + (a - b - c + d) * e(fx) * e(fz)
}
export const fbm = (x, z, o = 5) => {
  let v = 0, a = 0.5, f = 1
  for (let i = 0; i < o; i++) (v += a * noise(x * f, z * f)), (a *= 0.5), (f *= 2.03)
  return v
}
// The 3.2 reflective sea with frame-driven waves, sized to the horizon.
export function water(opt = {}) {
  if (!current) throw Error('Call realWorld() before water()')
  return sea(scene, current, { size: 5000, tile: 9, color: '#1b4a66', ...opt })
}
